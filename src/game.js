// game.js —— 主迴圈、輸入、人、五筆、成字、墨甲、升維、頁與陣、識字、存檔
(function () {
  'use strict';
  const U = window.U, R = window.R, P = R.P;
  const RUN_KEY = 'xieyi.zhan.run', BEST_KEY = 'xieyi.zhan.best', DIFF_KEY = 'xieyi.zhan.diff';
  const store = {
    get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 私密視窗存不了也照玩 */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  // 方向鍵（含 WASD）
  const DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  // 按住的方向 → 這一筆寫什麼：沒按是點；左右是橫；上下是豎；↙↗ 是撇；↘↖ 是捺
  function strokeFromDir(ix, iy) {
    if (!ix && !iy) return 'D';
    if (!iy) return 'H';
    if (!ix) return 'S';
    return ix * iy < 0 ? 'P' : 'N';
  }
  // 滑鼠拖出的一筆：只看軸，不看正反（往左拖的橫也是橫）
  function strokeFromDrag(dx, dy) {
    if (Math.hypot(dx, dy) < 14) return 'D';
    let a = Math.atan2(dy, dx) * 180 / Math.PI; a = ((a % 180) + 180) % 180;
    if (a < 22.5 || a >= 157.5) return 'H';
    if (a < 67.5) return 'N';
    if (a < 112.5) return 'S';
    return 'P';
  }

  class Game {
    constructor() {
      this.state = 'start';     // start | play | reward | dead | win
      this.paused = false;
      this.keys = new Set();
      this.diff = store.get(DIFF_KEY) || 'normal';
      this.listeners = {};
      this.reset();
    }
    on(ev, f) { (this.listeners[ev] = this.listeners[ev] || []).push(f); }
    emit(ev, a) { for (const f of this.listeners[ev] || []) { try { f(a); } catch (e) { console.error(e); } } }

    reset() {
      this.p = null; this.run = null;
      this.foes = []; this.hz = []; this.sp = []; this.marks = []; this.blooms = []; this.parts = []; this.drops = []; this.texts = [];
      this.buf = []; this.bufT = 0; this.queued = null; this.tried = 0;
      this.t = 0; this.shake = 0; this.hitStop = 0; this.slowT = 0; this.slowK = 1;
      this.wave = -1; this.waveT = 0; this.pageT = 0; this.pageDone = false; this.introT = 0;
      this.mergeTick = 0; this.nextId = 1; this.drag = null;
      this.boss = null; this.sweepWarned = false;
    }

    // ---------- 一局 ----------
    newRun(diff) {
      this.diff = diff || this.diff; store.set(DIFF_KEY, this.diff);
      this.reset();
      this.run = { v: 1, diff: this.diff, loop: 0, page: 0, learned: R.START_CHARS.slice(), boons: {}, kills: 0, casts: 0, time: 0, hp: P.hp, seen: [] };
      this.makePlayer();
      this.startPage(0);
    }
    continueRun() {
      const s = store.get(RUN_KEY); if (!s || s.v !== 1) return false;
      this.diff = s.diff; this.reset();
      this.run = s; this.makePlayer(); this.p.hp = Math.min(this.p.hpMax, s.hp);
      if (s.reward) this.showReward(); else this.startPage(s.page);
      return true;
    }
    static savedRun() { const s = store.get(RUN_KEY); return s && s.v === 1 ? s : null; }
    static best() { return store.get(BEST_KEY) || { pages: 0, wins: 0, loop: 0 }; }
    saveRun() { if (this.run) { this.run.hp = U.r4(this.p.hp); store.set(RUN_KEY, this.run); } }
    clearRun() { store.del(RUN_KEY); }
    recordBest() {
      const b = Game.best(), reached = this.run.loop * R.PAGES.length + this.run.page + 1;
      if (reached > b.pages) b.pages = reached;
      if (this.run.loop > b.loop) b.loop = this.run.loop;
      store.set(BEST_KEY, b); return b;
    }
    boon(n) { return (this.run && this.run.boons[n]) || 0; }
    D() { return R.DIFF[this.run ? this.run.diff : this.diff]; }
    // 敵的倍率：難度 × 續卷
    foeMul(kind) {
      const d = this.D(), L = this.run ? this.run.loop : 0;
      if (kind === 'hp') return d.foeHp * (1 + R.LOOP.hp * L);
      if (kind === 'dmg') return d.foeDmg * (1 + R.LOOP.dmg * L);
      return d.count * (1 + R.LOOP.count * L);
    }

    makePlayer() {
      const b = (n) => this.boon(n);
      const hpMax = P.hp + 20 * b('骨力'), inkMax = P.ink + 20 * b('墨池');
      this.p = {
        x: R.W / 2, y: R.H / 2, r: P.r, hp: hpMax, hpMax, ink: inkMax, inkMax, jade: 0, jadeT: 0, wei: 0,
        fx: 1, fy: 0, mx: 0, my: 0, dashT: 0, dashCd: 0, dashDir: [1, 0], iframe: 0, inkWait: 0, strokeCd: 0,
        ascT: 0, ascIn: 0, noT: 0, leap: null, rush: null, flatT: 0, hurtT: 0, freeT: 0, trail: null,
      };
    }

    startPage(i) {
      this.run.page = i;
      this.foes = []; this.hz = []; this.sp = []; this.drops = []; this.buf = []; this.bufT = 0; this.boss = null; this.sweepWarned = false;
      this.wave = -1; this.waveT = 0; this.pageT = 0; this.pageDone = false; this.introT = 1.6;
      const p = this.p; p.x = R.W / 2; p.y = R.H / 2; p.ink = p.inkMax;
      this.state = 'play'; this.saveRun();
      this.emit('page', this.pageInfo());
    }
    pageInfo() {
      const pg = R.PAGES[this.run.page];
      return { loop: this.run.loop, page: this.run.page, name: pg.name, lore: pg.lore, waves: pg.waves.length, wave: Math.max(0, this.wave), boss: !!pg.boss };
    }
    hostiles() { return this.foes.filter(e => !e.ally); }

    nextWave() {
      const pg = R.PAGES[this.run.page];
      this.wave++; this.waveT = 0;
      const w = pg.waves[this.wave], cnt = this.foeMul('count');
      for (const t in w) {
        const n = t === '塗' ? 1 : Math.max(1, Math.round(w[t] * cnt));
        for (let i = 0; i < n; i++) FOES.spawn(this, t, null, null, { delay: i * 0.12 });
      }
      this.emit('page', this.pageInfo());
    }

    updatePage(dt) {
      if (this.introT > 0) { this.introT -= dt; if (this.introT <= 0) this.nextWave(); return; }
      const pg = R.PAGES[this.run.page];
      this.waveT += dt; this.pageT += dt;
      const left = this.hostiles().length;
      if (this.wave < pg.waves.length - 1) {
        if (left <= R.WAVE_LEFT || this.waveT > R.WAVE_MAX_T) this.nextWave();
      } else if (left === 0 && !this.pageDone) {
        this.pageDone = true;
        this.after(1.0, () => this.pageClear());
      }
    }
    pageClear() {
      if (this.state !== 'play') return;
      const p = this.p, last = this.run.page === R.PAGES.length - 1;
      p.hp = Math.min(p.hpMax, p.hp + P.clearHeal);
      this.recordBest();
      if (last) { this.win(); return; }
      if (this.run.page + 1 === R.PAGES.length - 1) p.hp = Math.min(p.hpMax, p.hp + P.bossHeal);
      this.run.reward = true; this.saveRun();   // 停在三選一時關掉，下次讀進來先選（三張重抽）
      this.showReward();
      SFX.clear();
    }
    showReward() {
      this.offers = this.makeOffers();
      this.state = 'reward';
      this.emit('reward', this.offers);
    }
    // 三選一：多半是兩個字一個悟；沒字可識了就全是悟
    makeOffers() {
      const learned = new Set(this.run.learned), pg = this.run.page;
      const maxTier = pg < 1 ? 1 : pg < 2 ? 2 : 3;
      let pool = Object.keys(R.CHARS).filter(c => !learned.has(c) && R.CHARS[c].tier <= maxTier);
      if (pool.length < 2) pool = Object.keys(R.CHARS).filter(c => !learned.has(c));
      U.shuffle(pool);
      const boons = U.shuffle(Object.keys(R.BOONS).filter(n => this.boon(n) < R.BOONS[n].max));
      const out = [];
      for (const c of pool.slice(0, 2)) out.push({ kind: 'char', ch: c });
      while (out.length < 3 && boons.length) out.push({ kind: 'boon', name: boons.shift() });
      while (out.length < 3 && pool.length > out.filter(o => o.kind === 'char').length) out.push({ kind: 'char', ch: pool[out.length] });
      return out;
    }
    choose(i) {
      if (this.state !== 'reward' || !this.offers || !this.offers[i]) return;
      const o = this.offers[i], p = this.p;
      if (o.kind === 'char') this.run.learned.push(o.ch);
      else {
        this.run.boons[o.name] = this.boon(o.name) + 1;
        if (o.name === '骨力') { p.hpMax += 20; p.hp = Math.min(p.hpMax, p.hp + 20); }
        if (o.name === '墨池') { p.inkMax += 20; }
      }
      this.offers = null; this.run.reward = false;
      SFX.learn();
      this.startPage(this.run.page + 1);
    }
    win() {
      this.state = 'win';
      const b = Game.best(); b.wins = (b.wins || 0) + 1; store.set(BEST_KEY, b);
      store.set(RUN_KEY, Object.assign({}, this.run, { page: 0, loop: this.run.loop + 1, reward: false, hp: this.p.hpMax }));   // 讀檔就是下一卷
      this.emit('win', this.summary());
      SFX.win();
    }
    nextLoop() {
      if (this.state !== 'win') return;
      this.run.loop++; this.p.hp = this.p.hpMax;
      this.startPage(0);
    }
    die() {
      if (this.state !== 'play') return;
      this.state = 'dead'; this.recordBest(); this.clearRun();
      this.emit('dead', this.summary());
      SFX.die();
    }
    summary() {
      const r = this.run;
      return { loop: r.loop, page: r.page, pageName: R.PAGES[r.page].name, kills: r.kills, casts: r.casts, learned: r.learned.length, time: Math.round(r.time), diff: R.DIFF[r.diff].name, best: Game.best() };
    }

    // 延後做一件事（遊戲時間）
    after(T, f) { this.sp.push({ kind: 'timer', t: 0, T, f }); }

    // ---------- 輸入 ----------
    inputDir() {
      let ix = 0, iy = 0;
      for (const k of this.keys) { const d = DIRS[k]; if (d) { ix += d[0]; iy += d[1]; } }
      return [U.clamp(ix, -1, 1), U.clamp(iy, -1, 1)];
    }
    keyDown(code) {
      if (this.state !== 'play' || this.paused) return;
      if (DIRS[code]) { this.keys.add(code); return; }
      if (code === 'KeyJ') { const [ix, iy] = this.inputDir(); this.stroke(strokeFromDir(ix, iy)); }
      else if (/^Digit[1-5]$/.test(code) || /^Numpad[1-5]$/.test(code)) this.stroke(R.STROKE_ORDER[+code.slice(-1) - 1]);
      else if (code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') this.dash();
      else if (code === 'Space' || code === 'KeyL') this.ascend();
    }
    keyUp(code) { this.keys.delete(code); }
    dragStart(sx, sy) { if (this.state === 'play' && !this.paused) this.drag = { sx, sy, x: sx, y: sy }; }
    dragMove(sx, sy) { if (this.drag) { this.drag.x = sx; this.drag.y = sy; } }
    dragEnd(sx, sy) {
      const d = this.drag; this.drag = null;
      if (!d || this.state !== 'play' || this.paused) return;
      this.stroke(strokeFromDrag(sx - d.sx, sy - d.sy));
    }

    // ---------- 五筆 ----------
    strokeLen(code) { return R.STROKES[code].len * (1 + 0.2 * this.boon('力透紙背')) * (this.p.ascT > 0 ? P.ascendLen : 1); }
    stroke(code) {
      const p = this.p; if (!p || p.flatT > 0) return;
      if (p.strokeCd > 0) { this.queued = code; return; }
      const s = R.STROKES[code];
      p.strokeCd = P.strokeCd;
      const asc = p.ascT > 0 ? P.ascendDmg : 1;
      let dmg = s.dmg * (1 + 0.2 * this.boon('筆力')) * asc;
      if (code === 'D') dmg *= 1 + 0.5 * this.boon('藏鋒');
      let mark;
      if (code === 'D') {
        const cx = p.x + p.fx * s.reach, cy = p.y + p.fy * s.reach, r = s.r * (p.ascT > 0 ? 1.3 : 1);
        for (const e of this.foes.slice()) if (!e.ally && e.live && U.dist(e.x, e.y, cx, cy) <= r + e.r) this.hitFoe(e, dmg, { code, stagger: s.stagger });
        mark = { code, x: cx, y: cy, fx: p.fx, fy: p.fy, r, life: 1.1 };
      } else {
        const L = this.strokeLen(code) / 2, ax = p.x - s.u[0] * L, ay = p.y - s.u[1] * L, bx = p.x + s.u[0] * L, by = p.y + s.u[1] * L;
        for (const e of this.foes.slice()) {
          if (e.ally || !e.live) continue;
          if (U.segDist(e.x, e.y, ax, ay, bx, by) <= R.STROKE_W / 2 + e.r) this.hitFoe(e, dmg, { code, slow: s.slow, push: s.push, big: s.big });
        }
        mark = { code, ax, ay, bx, by, life: 1.1 };
      }
      mark.t = 0; mark.seed = (Math.random() * 1e9) | 0; mark.asc = p.ascT > 0;
      this.marks.push(mark);
      SFX.stroke(code);
      // 筆跡：記下來，等提筆
      this.buf.push(code); if (this.buf.length > P.bufMax) this.buf.shift();
      this.bufT = P.gap + 0.15 * this.boon('心正');
      for (const c of this.candidates()) if (c.k > this.tried) this.tried = c.k;
      this.tryCommit(false);
      this.emit('buf');
    }
    // 提筆：照筆跡找字。final 為真是停筆停夠了；否則只在「寫下去也不會變成別的字」時才當場成字。
    // 找法：筆跡的每個字尾裡，取最長、而且是已識之字的那一個；所以前面多寫的一兩筆不礙事。
    learnedSeqs() { const m = new Map(); for (const c of this.run.learned) m.set(R.CHARS[c].seq, c); return m; }
    candidates() {   // 給筆跡欄：已識的字裡，哪些跟目前的筆跡對得上、寫到第幾筆
      const out = [], b = this.buf.join('');
      for (const c of this.run.learned) {
        const s = R.CHARS[c].seq; let k = 0;
        for (let i = Math.min(b.length, s.length); i > 0; i--) if (b.endsWith(s.slice(0, i))) { k = i; break; }
        out.push({ ch: c, seq: s, k });
      }
      return out;
    }
    tryCommit(final) {
      if (!this.buf.length) return;
      const seqs = this.learnedSeqs(), b = this.buf.join('');
      let best = null, alive = false;
      for (let i = 0; i < b.length && !best; i++) if (seqs.has(b.slice(i))) best = b.slice(i);
      // 還在寫的字：只看不短於 best 的字尾（比 best 短的，前面那幾筆反正會丟掉；例如寫完「三」，後兩筆不算「王」的開頭）
      for (let i = 0; i <= b.length - (best ? best.length : 1) && !alive; i++) {
        const suf = b.slice(i);
        for (const s of seqs.keys()) if (s.length > suf.length && s.startsWith(suf)) { alive = true; break; }
      }
      if (!final && alive) return;
      if (best) this.cast(seqs.get(best));
      else if (final && this.tried >= 2) this.emit('toast', { s: '不成字', k: 'dim' });
      this.buf = []; this.bufT = 0; this.tried = 0; this.emit('buf');
    }

    // ---------- 成字 ----------
    cast(ch) {
      const p = this.p, c = R.CHARS[ch];
      const free = p.ascT > 0 || p.freeT > 0;
      const cost = free ? 0 : R.cost(c.seq, this.boon('心正'));
      if (p.ink < cost) { this.emit('toast', { s: '墨不足，「' + ch + '」寫不成', k: 'red' }); SFX.fizzle(); return false; }
      p.ink -= cost; p.inkWait = Math.max(p.inkWait, P.inkDelay * 0.5);
      if (p.freeT > 0 && p.ascT <= 0) p.freeT = 0;
      else if (this.boon('一氣呵成') && cost > 0) p.freeT = 3;
      if (p.ascT <= 0) p.wei = Math.min(P.weiMax, p.wei + c.seq.length * P.weiPerStroke);
      this.run.casts++;
      if (this.run.seen.indexOf(ch) < 0) this.run.seen.push(ch);
      this.blooms.push({ ch, x: p.x, y: p.y, t: 0, life: 0.9 });
      FX[c.fx].call(this, c, ch);
      SFX.cast(c.seq.length);
      this.emit('cast', ch);
      return true;
    }

    // ---------- 閃、升維 ----------
    dash() {
      const p = this.p; if (!p || p.dashCd > 0 || p.leap || p.rush || p.flatT > 0) return;
      const [ix, iy] = this.inputDir();
      const d = ix || iy ? U.norm(ix, iy) : [p.fx, p.fy];
      p.dashT = P.dashT; p.dashDir = d; p.iframe = Math.max(p.iframe, P.dashIframe);
      p.dashCd = P.dashCd * (this.boon('飛白') ? 0.7 : 1);
      if (this.boon('飛白')) p.trail = { ax: p.x, ay: p.y, hit: new Set() };
      SFX.dash();
    }
    ascend() {
      const p = this.p; if (!p || p.ascT > 0 || p.wei < P.weiMax) return false;
      p.ascT = P.ascendT; p.ascIn = 0;
      this.emit('toast', { s: '升維 · 立', k: 'gold' });
      this.shake = Math.max(this.shake, 0.3);
      SFX.ascend();
      return true;
    }
    land() {   // 升維結束：落回紙上，降維一擊
      const p = this.p;
      this.discHit(p.x, p.y, P.landR, P.landDmg * (1 + 0.2 * this.boon('筆力')), { stun: P.landStun, push: 2 });
      this.marks.push({ code: 'ring', x: p.x, y: p.y, r: P.landR, t: 0, life: 0.8, seed: 1 });
      this.shake = Math.max(this.shake, 0.6); this.hitStop = 0.08;
      this.emit('toast', { s: '降維一擊', k: 'gold' });
      SFX.land();
    }

    // ---------- 傷 ----------
    hitFoe(e, dmg, o) {
      if (!e.live || e.ally || e.spawnT > 0) return;
      o = o || {};
      if (o.big && e.d.dim >= 2) dmg *= o.big;
      e.hp -= dmg; e.flash = 0.12;
      if (e.merge) FOES.cancelMerge(this, e);
      const boss = e.d.dim === 3;
      if (o.stagger && e.st === 'wind' && !boss) { FOES.interrupt(this, e); e.st = 'rest'; e.stT = 0.6; this.text('斷', e.x, e.y - e.r - 0.2); }
      if (o.slow) e.slowT = Math.max(e.slowT, o.slow);
      if (o.stun) e.stunT = Math.max(e.stunT, boss ? 0.2 : o.stun);
      if (o.push) {
        const [nx, ny] = o.dir || U.norm(e.x - this.p.x, e.y - this.p.y), k = (boss ? 0.1 : 1) * o.push * 8;
        e.kx += nx * k; e.ky += ny * k;
      }
      for (let i = 0; i < 3; i++) this.parts.push({ x: e.x, y: e.y, vx: U.rand(-3, 3), vy: U.rand(-3, 3), t: 0, life: U.rand(0.3, 0.6), s: U.rand(0.06, 0.14), k: 'ink' });
      if (dmg >= 30) this.hitStop = Math.max(this.hitStop, 0.04);
      if (e.hp <= 0) this.killFoe(e);
      else SFX.hit(e.d.dim);
    }
    killFoe(e) {
      if (!e.live) return;
      e.live = false; e.hp = 0;
      this.dropFoe(e);
      if (e.merge) FOES.cancelMerge(this, e);
      if (!e.ally) {
        this.run.kills++;
        const ink = e.d.ink;
        for (let n = ink; n > 0;) { const v = Math.min(3, n); n -= v; this.drops.push({ x: e.x + U.rand(-0.4, 0.4), y: e.y + U.rand(-0.4, 0.4), v, t: 0 }); }
        if (this.p.ascT <= 0) this.p.wei = Math.min(P.weiMax, this.p.wei + e.d.wei);
      }
      FOES.shatter(this, e);
      SFX.kill(e.d.dim);
      if (e === this.boss) { this.boss = null; this.hz = this.hz.filter(h => h.side !== 'foe'); }
    }
    dropFoe(e) { const i = this.foes.indexOf(e); if (i >= 0) this.foes.splice(i, 1); }
    // 圓形範圍打敵
    discHit(x, y, r, dmg, o) { for (const e of this.foes.slice()) if (!e.ally && e.live && U.dist(e.x, e.y, x, y) <= r + e.r) this.hitFoe(e, dmg, Object.assign({}, o)); }
    invuln() { const p = this.p; return p.iframe > 0 || p.ascT > 0 || p.noT > 0 || !!p.leap || !!p.rush; }
    hurt(dmg, src) {
      const p = this.p; if (this.state !== 'play' || this.invuln()) return false;
      dmg *= this.foeMul('dmg');
      if (p.jade > 0) { const a = Math.min(p.jade, dmg); p.jade -= a; dmg -= a; }
      if (dmg > 0 && p.ink > 0) { const a = Math.min(p.ink, dmg * P.inkArmor); p.ink -= a; dmg -= a; }
      p.hp = U.r4(p.hp - dmg); p.hurtT = 0.25; p.inkWait = P.inkDelay;
      this.shake = Math.max(this.shake, 0.18);
      SFX.hurt();
      if (src === 'sweep') { p.flatT = 0.6; this.emit('toast', { s: '被壓成一張紙', k: 'red' }); }
      if (p.hp <= 0) { p.hp = 0; this.die(); }
      return true;
    }
    text(s, x, y, k) { this.texts.push({ s, x, y, t: 0, life: 0.9, k: k || '' }); }

    // ---------- 每幀 ----------
    update(dt) {
      if (this.state !== 'play' || this.paused) return;
      if (this.hitStop > 0) { this.hitStop -= dt; this.decor(dt); return; }
      this.t += dt; this.run.time += dt;
      const p = this.p;
      this.updatePlayer(dt);
      if (this.state !== 'play') return;
      // 敵的時間：卜讓它們慢，人升維時它們也慢
      this.slowT = Math.max(0, this.slowT - dt);
      const fk = (this.slowT > 0 ? this.slowK : 1) * (p.ascT > 0 ? P.ascendSlow : 1), fdt = dt * fk;
      for (const e of this.foes.slice()) if (e.live) FOES.update(this, e, fdt, dt);
      FOES.separate(this);
      this.mergeTick -= dt; if (this.mergeTick <= 0) { this.mergeTick = 0.4; FOES.checkMerges(this); }
      this.updateHazards(fdt);
      this.updateSpells(dt);
      this.updateDrops(dt);
      if (this.state !== 'play') return;
      this.updatePage(dt);
      this.decor(dt);
    }
    decor(dt) {
      this.shake = Math.max(0, this.shake - dt);
      for (const m of this.marks) m.t += dt; this.marks = this.marks.filter(m => m.t < m.life);
      for (const b of this.blooms) b.t += dt; this.blooms = this.blooms.filter(b => b.t < b.life);
      for (const x of this.parts) { x.t += dt; x.x += x.vx * dt; x.y += x.vy * dt; x.vx *= 0.92; x.vy *= 0.92; } this.parts = this.parts.filter(x => x.t < x.life);
      for (const x of this.texts) x.t += dt; this.texts = this.texts.filter(x => x.t < x.life);
    }

    updatePlayer(dt) {
      const p = this.p;
      p.strokeCd = Math.max(0, p.strokeCd - dt);
      if (p.strokeCd <= 0 && this.queued) { const q = this.queued; this.queued = null; this.stroke(q); }
      if (this.bufT > 0) { this.bufT -= dt; if (this.bufT <= 0) this.tryCommit(true); }
      p.dashCd = Math.max(0, p.dashCd - dt); p.iframe = Math.max(0, p.iframe - dt); p.hurtT = Math.max(0, p.hurtT - dt);
      p.noT = Math.max(0, p.noT - dt); p.flatT = Math.max(0, p.flatT - dt); p.freeT = Math.max(0, p.freeT - dt);
      if (p.jadeT > 0) { p.jadeT -= dt; if (p.jadeT <= 0) p.jade = 0; }
      // 升維：起落各 0.4 息；維條隨之退
      if (p.ascT > 0) {
        p.ascIn = Math.min(1, p.ascIn + dt / 0.4);
        p.ascT -= dt; p.wei = Math.max(0, P.weiMax * p.ascT / P.ascendT);
        if (p.ascT <= 0) { p.ascT = 0; p.wei = 0; this.land(); }
      } else p.ascIn = Math.max(0, p.ascIn - dt / 0.4);
      // 墨
      p.inkWait = Math.max(0, p.inkWait - dt);
      if (p.inkWait <= 0 && p.ink < p.inkMax) p.ink = Math.min(p.inkMax, p.ink + P.inkRegen * this.D().inkRegen * (1 + 0.3 * this.boon('研墨')) * dt);
      // 走
      const [ix, iy] = this.inputDir();
      if (ix || iy) { const n = U.norm(ix, iy); p.fx = n[0]; p.fy = n[1]; }
      let vx = 0, vy = 0;
      if (p.leap) {
        const L = p.leap; L.t += dt; const k = Math.min(1, L.t / L.T);
        p.x = U.lerp(L.ax, L.bx, k); p.y = U.lerp(L.ay, L.by, k);
        if (k >= 1) { p.leap = null; this.discHit(p.x, p.y, L.r, L.dmg, { push: 1 }); this.marks.push({ code: 'ring', x: p.x, y: p.y, r: L.r, t: 0, life: 0.5, seed: 2 }); SFX.land(); }
      } else if (p.rush) {
        const Rr = p.rush; Rr.t += dt; const k = Math.min(1, Rr.t / Rr.T);
        p.x = U.lerp(Rr.ax, Rr.bx, k); p.y = U.lerp(Rr.ay, Rr.by, k);
        for (const e of this.foes.slice()) if (!e.ally && e.live && !Rr.hit.has(e.id) && U.dist(e.x, e.y, p.x, p.y) <= 0.6 + e.r) {
          Rr.hit.add(e.id); const side = (e.x - p.x) * -Rr.dy + (e.y - p.y) * Rr.dx >= 0 ? 1 : -1;
          this.hitFoe(e, Rr.dmg, { push: 1.6, dir: [-Rr.dy * side, Rr.dx * side] });
        }
        if (k >= 1) p.rush = null;
      } else if (p.dashT > 0) {
        p.dashT -= dt; vx = p.dashDir[0] * P.dashSpd; vy = p.dashDir[1] * P.dashSpd;
      } else if (p.flatT <= 0 && (ix || iy)) {
        const n = U.norm(ix, iy), sp = P.speed * (p.ascT > 0 ? 1.15 : 1);
        vx = n[0] * sp; vy = n[1] * sp;
      }
      p.x += vx * dt; p.y += vy * dt;
      this.clampBody(p);
      if (p.trail) {   // 飛白：閃完了，沿路掃一遍
        if (p.dashT <= 0) {
          const T = p.trail; p.trail = null;
          for (const e of this.foes.slice()) if (!e.ally && e.live && U.segDist(e.x, e.y, T.ax, T.ay, p.x, p.y) <= 0.5 + e.r) this.hitFoe(e, 12, {});
          this.marks.push({ code: 'feibai', ax: T.ax, ay: T.ay, bx: p.x, by: p.y, t: 0, life: 1.2, seed: (Math.random() * 1e9) | 0 });
        }
      }
    }
    // 不出紙、不穿土牆
    clampBody(b) {
      b.x = U.clamp(b.x, b.r, R.W - b.r); b.y = U.clamp(b.y, b.r, R.H - b.r);
      for (const s of this.sp) if (s.kind === 'wall') this.pushOut(b, s);
    }
    pushOut(b, s) {
      const d = U.segDist(b.x, b.y, s.ax, s.ay, s.bx, s.by), min = b.r + 0.3;
      if (d >= min) return false;
      const dx = s.bx - s.ax, dy = s.by - s.ay, l2 = dx * dx + dy * dy;
      const t = U.clamp(((b.x - s.ax) * dx + (b.y - s.ay) * dy) / l2, 0, 1), cx = s.ax + dx * t, cy = s.ay + dy * t;
      let [nx, ny] = U.norm(b.x - cx, b.y - cy); if (!d) { nx = -dy; ny = dx; [nx, ny] = U.norm(nx, ny); }
      b.x = cx + nx * min; b.y = cy + ny * min; return true;
    }

    // ---------- 敵的墨（蓄勢、墨池、飛墨、降維） ----------
    updateHazards(dt) {
      const p = this.p;
      for (const h of this.hz) {
        if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { h.live = true; if (h.boom) SFX.boom(); } continue; }
        h.t += dt;
        const vs = h.side === 'ally' ? this.hostiles() : null;   // 正字替你放的墨，打的是敵
        const touch = (fn) => {
          if (vs) { for (const e of vs) if (e.live && !h.hit.has(e.id) && fn(e.x, e.y, e.r)) { h.hit.add(e.id); this.hitFoe(e, h.dmg, {}); } }
          else if (!h.hit.has('p') && fn(p.x, p.y, p.r)) { if (this.hurt(h.dmg, h.kind)) h.hit.add('p'); }
        };
        if (h.kind === 'line') touch((x, y, r) => U.segDist(x, y, h.ax, h.ay, h.bx, h.by) <= h.w / 2 + r);
        else if (h.kind === 'ring') {
          const rr = U.lerp(0.4, h.R, Math.min(1, h.t / h.life));
          touch((x, y, r) => Math.abs(U.dist(x, y, h.x, h.y) - rr) <= h.w / 2 + r);
        } else if (h.kind === 'pool') {
          h.tick -= dt;
          if (h.tick <= 0) { h.tick = 0.25; h.hit.clear(); touch((x, y, r) => U.dist(x, y, h.x, h.y) <= h.r + r * 0.5); }
        } else if (h.kind === 'blob') {
          h.x += h.vx * dt; h.y += h.vy * dt; h.range -= Math.hypot(h.vx, h.vy) * dt;
          if (p.noT > 0 && U.dist(h.x, h.y, p.x, p.y) < 1.3) { h.dead = true; continue; }   // 不：碰到的墨抹掉
          for (const s of this.sp) if (s.kind === 'wall' && U.segDist(h.x, h.y, s.ax, s.ay, s.bx, s.by) < h.r + 0.3) h.dead = true;
          if (h.x < -1 || h.y < -1 || h.x > R.W + 1 || h.y > R.H + 1 || h.range <= 0) h.dead = true;
          if (!h.dead && U.dist(h.x, h.y, p.x, p.y) <= h.r + p.r && this.hurt(h.dmg, 'blob')) h.dead = true;
        } else if (h.kind === 'sweep') {
          h.pos += h.speed * dt;
          const along = h.axis === 'h' ? p.x : p.y, across = h.axis === 'h' ? p.y : p.x;
          const inGap = along >= h.gap[0] && along <= h.gap[1];
          if (!h.hit.has('p') && Math.abs(across - h.pos) < 0.35 + p.r && !inGap) { if (this.hurt(h.dmg, 'sweep')) h.hit.add('p'); }
          if (h.pos > (h.axis === 'h' ? R.H : R.W) + 0.5) h.dead = true;
        }
        if (h.life !== undefined && h.kind !== 'sweep' && h.kind !== 'blob' && h.t >= h.life) h.dead = true;
      }
      this.hz = this.hz.filter(h => !h.dead);
    }

    // ---------- 人放出去的東西（飛墨、土牆、分身、火） ----------
    updateSpells(dt) {
      for (const s of this.sp) {
        s.t = (s.t || 0) + dt;
        if (s.kind === 'timer') { if (s.t >= s.T) { s.dead = true; } continue; }
        if (s.kind === 'shot') {
          s.x += s.vx * dt; s.y += s.vy * dt; s.range -= s.spd * dt;
          const [px, py] = [-s.vy / s.spd, s.vx / s.spd], ax = s.x - px * s.half, ay = s.y - py * s.half, bx = s.x + px * s.half, by = s.y + py * s.half;
          for (const e of this.foes.slice()) {
            if (e.ally || !e.live || s.hit.has(e.id)) continue;
            if (U.segDist(e.x, e.y, ax, ay, bx, by) <= s.w / 2 + e.r) {
              s.hit.add(e.id); this.hitFoe(e, s.dmg, s.push ? { push: s.push, dir: [s.vx / s.spd, s.vy / s.spd] } : {});
              if (s.pierce !== undefined && --s.pierce < 0) { s.dead = true; break; }
            }
          }
          for (const w of this.sp) if (w.kind === 'wall' && U.segDist(s.x, s.y, w.ax, w.ay, w.bx, w.by) < 0.3) s.dead = true;
          if (s.range <= 0 || s.x < -1 || s.y < -1 || s.x > R.W + 1 || s.y > R.H + 1) s.dead = true;
        } else if (s.kind === 'wall' || s.kind === 'fire') {
          if (s.kind === 'fire') {
            s.tick -= dt;
            if (s.tick <= 0) { s.tick = 0.25; for (const e of this.foes.slice()) if (!e.ally && e.live && U.dist(e.x, e.y, s.x, s.y) <= s.r + e.r * 0.5) this.hitFoe(e, s.dps * 0.25, {}); }
          }
          if (s.t >= s.T) s.dead = true;
        } else if (s.kind === 'decoy') {
          if (s.t >= s.T || s.hp <= 0) {
            s.dead = true; this.discHit(s.x, s.y, s.r, s.dmg, { push: 1 });
            this.marks.push({ code: 'ring', x: s.x, y: s.y, r: s.r, t: 0, life: 0.5, seed: 3 }); SFX.boom();
          }
        }
      }
      for (const s of this.sp) if (s.kind === 'timer' && s.dead && s.f) { const f = s.f; s.f = null; f(); }
      this.sp = this.sp.filter(s => !s.dead);
    }
    decoy() { return this.sp.find(s => s.kind === 'decoy' && !s.dead) || null; }

    updateDrops(dt) {
      const p = this.p;
      for (const d of this.drops) {
        d.t += dt;
        const dd = U.dist(d.x, d.y, p.x, p.y);
        if (dd < 2.2 || d.t > 6) { const [nx, ny] = U.norm(p.x - d.x, p.y - d.y), sp = 6 + 10 * d.t; d.x += nx * sp * dt; d.y += ny * sp * dt; }
        if (dd < p.r + 0.25) { d.dead = true; p.ink = Math.min(p.inkMax, p.ink + d.v); SFX.drop(); }
      }
      this.drops = this.drops.filter(d => !d.dead);
    }
  }

  // ---------- 字的招式 ----------
  // this 是 game；c 是 R.CHARS 的那一條
  const FX = {
    cross(c) {
      const p = this.p, L = c.len;
      const ok = (e) => (Math.abs(e.y - p.y) <= 0.5 + e.r && Math.abs(e.x - p.x) <= L) || (Math.abs(e.x - p.x) <= 0.5 + e.r && Math.abs(e.y - p.y) <= L);
      for (const e of this.foes.slice()) if (!e.ally && e.live && ok(e)) this.hitFoe(e, c.dmg, {});
      this.marks.push({ code: 'H', ax: p.x - L, ay: p.y, bx: p.x + L, by: p.y, t: 0, life: 0.8, seed: 11, big: 1 });
      this.marks.push({ code: 'S', ax: p.x, ay: p.y - L, bx: p.x, by: p.y + L, t: -0.06, life: 0.8, seed: 12, big: 1 });
    },
    decoy(c) {
      const p = this.p;
      for (const s of this.sp) if (s.kind === 'decoy') s.T = 0;   // 同時只有一個分身
      this.sp.push({ kind: 'decoy', x: p.x, y: p.y, r: c.r, hp: c.hp, T: c.t, dmg: c.dmg, t: 0 });
    },
    ring(c) {
      const p = this.p;
      this.discHit(p.x, p.y, c.r, c.dmg, { push: c.push });
      this.marks.push({ code: 'ring', x: p.x, y: p.y, r: c.r, t: 0, life: 0.7, seed: 4 });
      this.shake = Math.max(this.shake, 0.2);
    },
    waves(c) {
      const p = this.p, [fx, fy] = [p.fx, p.fy], px = -fy, py = fx;
      for (const o of [-0.9, 0, 0.9]) this.sp.push({ kind: 'shot', look: 'H', x: p.x + px * o + fx * 0.6, y: p.y + py * o + fy * 0.6, vx: fx * c.speed, vy: fy * c.speed, spd: c.speed, range: c.range, half: 0.5, w: 0.5, dmg: c.dmg, hit: new Set() });
    },
    wall(c) {
      const p = this.p, [fx, fy] = [p.fx, p.fy], px = -fy, py = fx, cx = p.x + fx * 1.6, cy = p.y + fy * 1.6, h = c.len / 2;
      this.sp.push({ kind: 'wall', ax: U.clamp(cx - px * h, 0, R.W), ay: U.clamp(cy - py * h, 0, R.H), bx: U.clamp(cx + px * h, 0, R.W), by: U.clamp(cy + py * h, 0, R.H), T: c.t, stun: 1.5, dmg: c.dmg, t: 0 });
      for (const e of this.foes) if (!e.ally) for (const s of this.sp) if (s.kind === 'wall') this.pushOut(e, s);
    },
    leap(c) {
      const p = this.p, bx = U.clamp(p.x + p.fx * c.dist, p.r, R.W - p.r), by = U.clamp(p.y + p.fy * c.dist, p.r, R.H - p.r);
      p.leap = { t: 0, T: 0.35, ax: p.x, ay: p.y, bx, by, r: c.r, dmg: c.dmg };
    },
    smash(c) {
      const p = this.p, x = p.x + p.fx * c.reach, y = p.y + p.fy * c.reach;
      this.discHit(x, y, c.r, c.dmg, { stun: c.stun });
      this.marks.push({ code: 'D', x, y, fx: p.fx, fy: p.fy, r: c.r, t: 0, life: 1.4, seed: 5 });
      this.shake = Math.max(this.shake, 0.25); this.hitStop = 0.05;
    },
    slowtime(c) { this.slowT = c.t; this.slowK = c.k; this.emit('toast', { s: '卜 · 敵慢了', k: 'dim' }); },
    surge(c) {
      const p = this.p;
      this.sp.push({ kind: 'shot', look: 'water', x: p.x + p.fx * 0.6, y: p.y + p.fy * 0.6, vx: p.fx * c.speed, vy: p.fy * c.speed, spd: c.speed, range: c.range, half: 1.6, w: 0.8, dmg: c.dmg, push: c.push, hit: new Set() });
    },
    needles(c) {
      const p = this.p, a0 = Math.random() * Math.PI;
      for (let i = 0; i < c.n; i++) {
        const a = a0 + i * Math.PI * 2 / c.n, fx = Math.cos(a), fy = Math.sin(a);
        this.sp.push({ kind: 'shot', look: 'needle', x: p.x + fx * 0.5, y: p.y + fy * 0.5, vx: fx * c.speed, vy: fy * c.speed, spd: c.speed, range: c.range, half: 0.05, w: 0.3, dmg: c.dmg, pierce: 0, hit: new Set() });
      }
    },
    bolt(c) {
      const p = this.p;
      const ts = this.hostiles().filter(e => e.live && U.dist(e.x, e.y, p.x, p.y) <= c.range).sort((a, b) => U.dist(a.x, a.y, p.x, p.y) - U.dist(b.x, b.y, p.x, p.y)).slice(0, c.n);
      for (const e of ts) { this.marks.push({ code: 'S', ax: e.x, ay: -0.5, bx: e.x, by: e.y, t: 0, life: 1.0, seed: e.id, big: 1.3 }); this.hitFoe(e, c.dmg, {}); }
      if (!ts.length) this.emit('toast', { s: '天 · 近處無敵', k: 'dim' });
    },
    root(c) {
      const p = this.p;
      for (const e of this.foes.slice()) if (!e.ally && e.live && U.dist(e.x, e.y, p.x, p.y) <= c.r + e.r) {
        e.rootT = Math.max(e.rootT, e.d.dim === 3 ? 0.3 : c.t); this.hitFoe(e, c.dmg, {});
        if (e.live) this.marks.push({ code: 'root', ax: p.x, ay: p.y, bx: e.x, by: e.y, t: 0, life: c.t, seed: e.id });
      }
      this.marks.push({ code: 'ring', x: p.x, y: p.y, r: c.r, t: 0, life: 0.6, seed: 6, soft: true });
    },
    fire(c) { const p = this.p; this.sp.push({ kind: 'fire', x: p.x, y: p.y, r: c.r, dps: c.dps, T: c.t, tick: 0, t: 0 }); },
    convert(c) {
      const p = this.p;
      const ts = this.hostiles().filter(e => e.live && e.d.dim === 2 && U.dist(e.x, e.y, p.x, p.y) <= c.range).sort((a, b) => U.dist(a.x, a.y, p.x, p.y) - U.dist(b.x, b.y, p.x, p.y));
      if (ts.length) {
        const e = ts[0]; FOES.interrupt(this, e); if (e.merge) FOES.cancelMerge(this, e);
        e.ally = true; e.allyT = c.t; e.st = 'idle'; e.stT = 0; e.cd = 0.5; e.hp = e.hpMax;
        this.text('正', e.x, e.y - e.r - 0.3, 'gold'); this.emit('toast', { s: '正字 · ' + e.t + ' 替你打', k: 'gold' });
      } else {
        for (const e of this.foes) if (!e.ally && e.live && e.d.dim < 2 && U.dist(e.x, e.y, p.x, p.y) <= c.r + e.r) { e.stunT = Math.max(e.stunT, c.stun); FOES.interrupt(this, e); }
        this.marks.push({ code: 'ring', x: p.x, y: p.y, r: c.r, t: 0, life: 0.6, seed: 7, soft: true });
      }
    },
    negate(c) { this.p.noT = c.t; },
    fear(c) {
      const p = this.p;
      for (const e of this.foes.slice()) if (!e.ally && e.live && U.dist(e.x, e.y, p.x, p.y) <= c.r + e.r) {
        if (e.d.dim < 3) { e.fearT = Math.max(e.fearT, c.t); FOES.interrupt(this, e); if (e.st === 'wind' || e.st === 'charge') { e.st = 'rest'; e.stT = 0.3; } }
        if (e.d.dim === 2) e.stunT = Math.max(e.stunT, c.stun);
        this.hitFoe(e, c.dmg, {});
      }
      this.marks.push({ code: 'ring', x: p.x, y: p.y, r: c.r, t: 0, life: 0.7, seed: 8, soft: true });
    },
    charge(c) {
      const p = this.p, bx = U.clamp(p.x + p.fx * c.dist, p.r, R.W - p.r), by = U.clamp(p.y + p.fy * c.dist, p.r, R.H - p.r);
      p.rush = { t: 0, T: 0.3, ax: p.x, ay: p.y, bx, by, dx: p.fx, dy: p.fy, dmg: c.dmg, hit: new Set() };
      this.marks.push({ code: 'feibai', ax: p.x, ay: p.y, bx, by, t: 0, life: 1, seed: 9 });
    },
    cleave(c) {
      const p = this.p, a0 = Math.atan2(p.fy, p.fx), half = c.half * Math.PI / 180;
      for (const e of this.foes.slice()) {
        if (e.ally || !e.live) continue;
        const d = U.dist(e.x, e.y, p.x, p.y);
        if (d <= c.range + e.r && (d < 0.6 || Math.abs(U.angDiff(Math.atan2(e.y - p.y, e.x - p.x), a0)) <= half)) this.hitFoe(e, c.dmg, { push: 1 });
      }
      this.marks.push({ code: 'arc', x: p.x, y: p.y, r: c.range, a0, half, t: 0, life: 0.8, seed: 10 });
      this.shake = Math.max(this.shake, 0.22); this.hitStop = 0.05;
    },
    heal(c) { const p = this.p; p.hp = Math.min(p.hpMax, p.hp + c.n); this.text('+' + c.n, p.x, p.y - 0.8, 'green'); },
    calm(c) {
      const p = this.p, n = this.hz.filter(h => h.side !== 'ally').length;
      for (const h of this.hz) if (h.side !== 'ally' && h.kind !== 'sweep') h.dead = true;
      for (const e of this.foes) FOES.interrupt(this, e);
      this.hz = this.hz.filter(h => !h.dead);
      p.hp = Math.min(p.hpMax, p.hp + c.n); this.text('+' + c.n, p.x, p.y - 0.8, 'green');
      this.emit('toast', { s: '平 · 抹掉 ' + n + ' 處墨', k: 'dim' });
    },
    jade(c) { const p = this.p; p.jade = c.n; p.jadeT = c.t; },
  };

  window.Game = Game;
  window.FX = FX;
  window.ZHAN_INPUT = { strokeFromDir, strokeFromDrag };
})();
