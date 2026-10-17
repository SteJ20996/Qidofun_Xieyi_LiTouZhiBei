// space.js —— 三維：紙立了起來，人走進紙裡。x 寬 24、y 高 14（往下）、z 深 40；鏡頭在人後面，望向深處。
// 上下左右（方向鍵、WASD）照舊在紙面上走，空白鍵向前、B 後退。筆只打「你這一張紙」（前後 slice 以內）上的敵；
// 寫出敵身上的字，字飛過去把它正了。塗在三維有字盾：一個盾一個字，寫掉三個盾它才露出來；它的降維變成一整張紙壓過來，只留一個洞。
(function () {
  'use strict';
  const U = window.U, R = window.R, S = R.SPACE;
  const INK = '28,26,23', FOE = '52,24,20', RED = '180,57,42', GOLD = '196,150,52';
  const pick = (s) => s[Math.floor(Math.random() * s.length)];

  const SPACE = {
    start(g) {
      const p = g.p; p.z = S.startZ;   // 紙面上的位置沿用二維
      p.x = U.clamp(p.x, 1, R.W - 1); p.y = U.clamp(p.y, 1, R.H - 1);
      g.space = { wave: -1, introT: 1.6, queue: [], spawnT: 0, orbs: [], sheets: [], done: false };
      g.emit('page', SPACE.info(g));
    },
    info(g) { return { loop: g.run.loop, dim: 3, page: 0, name: R.DIMS[3].place, lore: R.DIMS[3].lore, waves: S.waves.length, wave: Math.max(0, g.space.wave) }; },

    // ---------- 出生 ----------
    spawn(g, kind, o) {
      o = o || {};
      const p = g.p, base = S[kind === 'shield' ? 'float' : kind] || {}, mul = g.foeMul('hp');
      const ch = o.ch || (kind === 'dot' ? '丶' : '');
      const e = {
        id: g.nextId++, kind, t: ch, seq: R.SEQ[ch] || '', x: o.x !== undefined ? o.x : U.rand(2, R.W - 2), y: o.y !== undefined ? o.y : U.rand(2, R.H - 2),
        z: o.z !== undefined ? o.z : Math.min(S.D - 1, p.z + U.rand(13, 19)), r: base.r || 0.6, hp: (base.hp || 30) * mul, hpMax: (base.hp || 30) * mul, live: true,
        spawnT: o.form !== undefined ? o.form : 0.8, flash: 0, touchCd: 0, cd: U.rand(1, 2.5), kx: 0, ky: 0, slowT: 0, stunT: 0, rootT: 0, fearT: 0,
        d: { dim: kind === 'dot' ? 0 : kind === 'boss' ? 3 : 2, ink: 0 }, wob: Math.random() * 10,
      };
      if (kind === 'boss') {
        Object.assign(e, { t: '塗', seq: '', x: R.W / 2, y: 6, z: Math.min(S.D - 2, p.z + 16), r: 1.6, hp: S.boss.hp * mul, hpMax: S.boss.hp * mul, shields: [], exposedT: 0, atkT: 2.5, spawnCd: S.boss.spawn, sweepT: 6, spin: 0 });
        g.boss = e;
        g.foes.push(e);
        for (let i = 0; i < S.boss.shields; i++) SPACE.addShield(g, e);
        return e;
      }
      g.foes.push(e);
      return e;
    },
    addShield(g, b) {
      const used = new Set(g.foes.filter(f => f.live).map(f => f.t));
      let ch = pick(S.boss.shieldChars); for (let i = 0; i < 12 && used.has(ch); i++) ch = pick(S.boss.shieldChars);
      const s = SPACE.spawn(g, 'shield', { ch, x: b.x, y: b.y, z: b.z, form: 0.4 });
      s.boss = b; s.ang = Math.random() * Math.PI * 2; s.hp = s.hpMax = 1e9; s.r = 0.6;
      b.shields.push(s);
      return s;
    },
    pickChar(g, pool) {   // 同時在場的字不重複，免得一筆同時正兩個
      const used = new Set(g.foes.filter(f => f.live).map(f => f.t));
      let ch = pick(pool); for (let i = 0; i < 16 && used.has(ch); i++) ch = pick(pool);
      return ch;
    },

    // ---------- 每幀 ----------
    update(g, dt) {
      const sp = g.space, p = g.p;
      // 人：上下左右照舊，空白鍵向前、B 後退
      const [ix, iy] = g.inputDir(), iz = g.inputDepth();
      if (ix || iy) { const n = U.norm(ix, iy); p.fx = n[0]; p.fy = n[1]; }
      if (p.dashT > 0) { p.dashT -= dt; p.x += p.dashDir[0] * S.dashSpd * dt; p.y += p.dashDir[1] * S.dashSpd * dt; p.z += p.dashDir[2] * S.dashSpd * dt; }
      else if (p.flatT <= 0) {
        if (ix || iy) { const n = U.norm(ix, iy); p.x += n[0] * S.speed * dt; p.y += n[1] * S.speed * dt; }
        p.z += iz * S.depthSpeed * dt;
      }
      p.x = U.clamp(p.x, p.r, R.W - p.r); p.y = U.clamp(p.y, p.r, R.H - p.r); p.z = U.clamp(p.z, 0, S.D - 2);
      g.slowT = Math.max(0, g.slowT - dt);
      const fdt = dt * (g.slowT > 0 ? g.slowK : 1);
      for (const e of g.foes.slice()) if (e.live) SPACE.foe(g, e, fdt, dt);
      SPACE.orbs(g, fdt);
      SPACE.sheets(g, fdt);
      SPACE.flies(g, dt);
      if (g.state !== 'play') return;
      // 出陣
      if (sp.introT > 0) { sp.introT -= dt; if (sp.introT <= 0) SPACE.nextWave(g); return; }
      if (sp.queue.length) {
        sp.spawnT -= dt;
        if (sp.spawnT <= 0) { const q = sp.queue.shift(); SPACE.spawn(g, q.kind, { ch: q.kind === 'dot' ? '丶' : SPACE.pickChar(g, q.pool) }); sp.spawnT = q.kind === 'dot' ? 0.35 : S.spawnGap; }
      } else if (sp.wave < S.waves.length - 1) {
        if (g.foes.filter(e => e.live).length <= 2) sp.introT = 1.0;
      } else if (!g.boss && !sp.done && sp.wave === S.waves.length - 1) { sp.done = true; g.dimClear(); return; }
      // 維：寫到哪裡
      let k = (sp.wave + 0.5) / S.waves.length;
      if (g.boss) { const b = g.boss; k = (S.waves.length - 1 + (S.boss.shields - b.shields.length) / (S.boss.shields + 1) * 0.5 + (1 - b.hp / b.hpMax) * 0.5) / S.waves.length; }
      p.wei = Math.min(99, Math.max(p.wei, k * 100));
    },
    nextWave(g) {
      const sp = g.space, w = S.waves[++sp.wave], cnt = g.foeMul('count');
      sp.queue = [];
      if (w.boss) { SPACE.spawn(g, 'boss'); g.emit('toast', { s: '塗來了：先寫掉它的字盾', k: 'red' }); }
      else {
        for (let i = 0; i < Math.round((w.float || 0) * cnt); i++) sp.queue.push({ kind: 'float', pool: w.chars });
        for (let i = 0; i < Math.round((w.shoot || 0) * cnt); i++) sp.queue.push({ kind: 'shoot', pool: w.shootChars });
        for (let i = 0; i < Math.round((w.dots || 0) * cnt); i++) sp.queue.push({ kind: 'dot' });
        U.shuffle(sp.queue);
        sp.spawnT = 0.2;
      }
      g.emit('page', SPACE.info(g));
    },

    foe(g, e, fdt, dt) {
      const p = g.p;
      e.flash = Math.max(0, e.flash - dt);
      if (e.spawnT > 0) { e.spawnT -= fdt; return; }
      if (e.doomed) return;
      e.slowT = Math.max(0, e.slowT - fdt); e.stunT = Math.max(0, e.stunT - fdt); e.rootT = Math.max(0, e.rootT - fdt);
      e.touchCd = Math.max(0, e.touchCd - fdt); e.cd = Math.max(0, e.cd - fdt);
      e.x += e.kx * fdt; e.y += e.ky * fdt; const dk = Math.exp(-8 * fdt); e.kx *= dk; e.ky *= dk;
      const slow = e.slowT > 0 ? 0.6 : 1, frozen = e.stunT > 0 || e.rootT > 0;
      if (e.kind === 'float' || e.kind === 'dot') {
        const B = S[e.kind], d3 = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
        if (!frozen && d3 > 0.9) {
          const wob = e.kind === 'dot' ? Math.sin(g.t * 3 + e.wob) * 0.8 : 0;
          const [nx, ny] = U.norm(p.x - e.x + wob, p.y - e.y - wob);
          const side = (B.side || B.spd) * slow, fwd = B.spd * slow;
          e.x += nx * Math.min(side, Math.hypot(p.x - e.x, p.y - e.y) * 2) * fdt; e.y += ny * Math.min(side, Math.hypot(p.x - e.x, p.y - e.y) * 2) * fdt;
          e.z += Math.sign(p.z - e.z) * Math.min(fwd, Math.abs(p.z - e.z) * 2) * fdt;
        }
        if (d3 < e.r + p.r + 0.25 && e.touchCd <= 0) { if (g.hurt(B.touch, e.kind)) e.touchCd = B.touchCd; }
      } else if (e.kind === 'shoot') {
        const B = S.shoot, want = p.z + 11;
        if (!frozen) {
          e.z += U.clamp(want - e.z, -1, 1) * B.spd * slow * fdt;
          const a = g.t * 0.5 + e.wob, tx = U.clamp(p.x + Math.cos(a) * 5, 1, R.W - 1), ty = U.clamp(p.y + Math.sin(a) * 3, 1, R.H - 1);
          e.x += (tx - e.x) * 0.6 * fdt; e.y += (ty - e.y) * 0.6 * fdt;
        }
        if (e.cd <= 0 && !frozen) { e.cd = B.every; SPACE.fire(g, e, p.x, p.y, p.z, B.orb, B.dmg); }
      } else if (e.kind === 'shield') {
        const b = e.boss; if (!b || !b.live) { e.live = false; g.dropFoe(e); return; }
        e.ang += fdt * 0.9;   // 繞著塗轉
        const i = b.shields.indexOf(e);
        e.x = b.x + Math.cos(e.ang + i * 2.1) * 2.8; e.y = b.y + Math.sin(e.ang + i * 2.1) * 1.9; e.z = b.z - 0.8;
      } else if (e.kind === 'boss') SPACE.bossAct(g, e, fdt, frozen);
      e.x = U.clamp(e.x, 0.3, R.W - 0.3); e.y = U.clamp(e.y, 0.3, R.H - 0.3); e.z = U.clamp(e.z, 0, S.D);
    },
    bossAct(g, b, fdt, frozen) {
      const p = g.p, B = S.boss;
      b.spin += fdt;
      const exposed = b.shields.length === 0;
      // 走：有盾時遠遠地繞；盾掉光了就壓過來，讓你打得到
      const wantZ = exposed ? p.z + 1.2 : p.z + 14, wantX = exposed ? p.x : R.W / 2 + Math.sin(b.spin * 0.4) * 6, wantY = exposed ? p.y : 6 + Math.cos(b.spin * 0.5) * 2;
      if (!frozen) { b.z += U.clamp(wantZ - b.z, -1, 1) * (exposed ? 2.2 : 1.2) * fdt; b.x += (wantX - b.x) * 0.5 * fdt; b.y += (wantY - b.y) * 0.5 * fdt; }
      if (exposed) {
        b.exposedT += fdt;
        if (b.exposedT > B.regrow) { b.exposedT = 0; SPACE.addShield(g, b); g.emit('toast', { s: '塗又長出一個字盾', k: 'red' }); }
        if (Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) < b.r + p.r && b.touchCd <= 0) { if (g.hurt(10, 'boss')) b.touchCd = 1.2; }
      }
      b.atkT -= fdt;
      if (b.atkT <= 0) {   // 甩墨：幾團墨朝人飛
        b.atkT = B.every;
        for (let i = 0; i < B.volley; i++) SPACE.fire(g, b, p.x + U.rand(-2.5, 2.5), p.y + U.rand(-2, 2), p.z, 6, 10);
        SFX.fling();
      }
      if (!exposed) b.spawnCd -= fdt;   // 盾掉光的那段時間不召喚：專心打它
      if (b.spawnCd <= 0) { b.spawnCd = B.spawn; if (g.foes.filter(f => f.kind === 'float').length < 3) for (let i = 0; i < B.spawnN; i++) SPACE.spawn(g, 'float', { ch: SPACE.pickChar(g, S.waves[0].chars), x: U.clamp(b.x + U.rand(-3, 3), 1, R.W - 1), y: U.clamp(b.y + U.rand(-2, 2), 1, R.H - 1), z: b.z - 1 }); }
      b.sweepT -= fdt;
      if (b.sweepT <= 0) {   // 降維：一整張紙壓過來，只留一個洞
        b.sweepT = B.sweep;
        const h = B.hole, x0 = U.rand(0.5, R.W - h - 0.5), y0 = U.rand(0.5, R.H - h - 0.5);
        g.space.sheets.push({ z: b.z - 1, speed: B.sweepSpd, hole: [x0, y0, x0 + h, y0 + h], warn: 1.4, dmg: 30, hit: false });
        g.emit('toast', { s: '降維：一整張紙壓過來，躲進那個洞', k: 'red' });
        SFX.sweep();
      }
    },
    fire(g, from, tx, ty, tz, spd, dmg) {
      const dx = tx - from.x, dy = ty - from.y, dz = tz - from.z, l = Math.hypot(dx, dy, dz) || 1;
      g.space.orbs.push({ x: from.x, y: from.y, z: from.z - 0.5, vx: dx / l * spd, vy: dy / l * spd, vz: dz / l * spd, r: 0.35, dmg, life: 7 });
    },
    orbs(g, dt) {
      const p = g.p, sp = g.space;
      for (const o of sp.orbs) {
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.life -= dt;
        if (p.noT > 0 && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 1.3) o.dead = true;
        else if (Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < o.r + p.r && g.hurt(o.dmg, 'orb')) o.dead = true;
        if (o.life <= 0 || o.z < p.z - 6) o.dead = true;
      }
      sp.orbs = sp.orbs.filter(o => !o.dead);
    },
    sheets(g, dt) {
      const p = g.p, sp = g.space;
      for (const s of sp.sheets) {
        if (s.warn > 0) { s.warn -= dt; continue; }
        const z0 = s.z; s.z -= s.speed * dt;
        if (!s.hit && z0 >= p.z && s.z < p.z) {   // 紙壓過人的那一刻：在洞裡就沒事
          const [x0, y0, x1, y1] = s.hole, inHole = p.x > x0 + p.r * 0.5 && p.x < x1 - p.r * 0.5 && p.y > y0 + p.r * 0.5 && p.y < y1 - p.r * 0.5;
          if (!inHole && g.hurt(s.dmg, 'sweep')) s.hit = true;
          if (inHole) g.text('過', p.x, p.y - 1, 'gold', p.z);
        }
        if (s.z < p.z - 9) s.dead = true;
      }
      sp.sheets = sp.sheets.filter(s => !s.dead);
    },

    // ---------- 寫 ----------
    inSlice(g, e) { const p = g.p; return Math.abs(e.z - p.z) <= S.slice + (e.kind === 'boss' ? 1.2 : e.r * 0.5); },
    stroke(g, code) {
      const p = g.p, s = R.STROKES[code], dmg = g.strokeDmg(code);
      let pts = null;
      if (s.dot) {
        const cx = p.x + p.fx * s.reach, cy = p.y + p.fy * s.reach;
        for (const e of g.foes.slice()) if (SPACE.hittable(g, e) && U.dist(e.x, e.y, cx, cy) <= s.r + e.r) g.hitFoe(e, dmg, { code, stagger: s.stagger });
        g.marks.push({ code, x: cx, y: cy, z: p.z, fx: p.fx, fy: p.fy, r: s.r, t: 0, life: 0.9, seed: 1 });
      } else {
        pts = window.ZHAN_INPUT.strokePts(code, p.x, p.y, g.strokeLen(code));
        for (const e of g.foes.slice()) if (SPACE.hittable(g, e) && window.ZHAN_INPUT.polyDist(e.x, e.y, pts) <= R.STROKE_W / 2 + e.r) g.hitFoe(e, dmg, { code, slow: s.slow, push: s.push, big: s.big, stun: s.stun, pull: s.pull });
        g.marks.push({ code, pts, z: p.z, t: 0, life: 0.9, seed: (Math.random() * 1e9) | 0 });
      }
      // 筆也掃得掉你這張紙上的飛墨
      for (const o of g.space.orbs) if (Math.abs(o.z - p.z) <= 1.2 && (pts ? window.ZHAN_INPUT.polyDist(o.x, o.y, pts) <= 0.7 : U.dist(o.x, o.y, p.x + p.fx, p.y + p.fy) <= 1)) { o.dead = true; g.parts.push({ x: o.x, y: o.y, z: o.z, vx: 0, vy: -1, t: 0, life: 0.4, s: 0.2, k: 'ink' }); }
      g.space.orbs = g.space.orbs.filter(o => !o.dead);
      g.pushBuf(code);
    },
    hittable(g, e) { return e.live && !e.doomed && e.spawnT <= 0 && e.kind !== 'shield' && !(e.kind === 'boss' && e.shields.length) && SPACE.inSlice(g, e); },
    // 寫得到的字：你前面（或就在你這張紙上）、成形了的、身上有兩筆以上的字
    targets(g) {
      const p = g.p;
      return g.foes.filter(e => e.live && !e.doomed && e.spawnT <= 0 && e.seq && e.seq.length >= 2 && e.z >= p.z - 1.5 && Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) <= S.matchRange);
    },
    zheng(g, e) {
      const p = g.p;
      e.doomed = true;
      g.flies.push({ ch: e.t, ax: p.x, ay: p.y, az: p.z, bx: e.x, by: e.y, bz: e.z, t: 0, T: Math.min(0.45, 0.1 + Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) * 0.012), target: e, d3: true });
    },
    flies(g, dt) {
      for (const f of g.flies) {
        if (!f.d3 || f.done || f.t < f.T) continue;
        f.done = true;
        const e = f.target; if (!e.live) continue;
        e.doomed = false;
        g.text('正', e.x, e.y - 1, 'gold', e.z);
        g.killFoe(e);
      }
    },
    shatter(g, e) {
      if (e.kind === 'shield' && e.boss) {
        const b = e.boss; b.shields = b.shields.filter(s => s !== e);
        if (!b.shields.length) { b.exposedT = 0; g.emit('toast', { s: '字盾全破：塗露出來了，用筆打它', k: 'gold' }); }
      }
      const n = e.kind === 'boss' ? 36 : 8;
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = U.rand(1, 6); g.parts.push({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: U.rand(0.4, 0.9), s: U.rand(0.06, 0.2), k: 'ink' }); }
      for (const c of (e.seq || 'HSPN')) { const a = Math.random() * Math.PI * 2, s = U.rand(2, 5); g.parts.push({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: U.rand(0.6, 1.0), s: 0.5, k: 'stroke', code: c, rot: U.rand(-0.4, 0.4) }); }
      if (e.kind === 'boss') {
        for (const o of g.foes.slice()) if (o.live) { o.live = false; g.dropFoe(o); }
        g.space.orbs = []; g.space.sheets = [];
        g.shake = Math.max(g.shake, 1);
      }
    },

    // ---------- 畫 ----------
    // back：鏡頭在人後面多遠（升維時從很遠推近，像推軌變焦，紙面大小不變、深度慢慢出來）
    camera(r, g, back) {
      const p = g.p, T = r.T;
      back = back || S.camBack;
      const cam = { x: U.lerp(R.W / 2, p.x, 0.55), y: U.lerp(R.H / 2, p.y, 0.55), z: (p.z || 0) - back }, f = T * back;
      const cx = r.sx(R.W / 2), cy = r.sy(R.H / 2);
      cam.proj = (x, y, z) => { const d = z - cam.z; if (d < 0.25) return null; const k = f / d; return [cx + (x - cam.x) * k, cy + (y - cam.y) * k, k, d]; };
      return cam;
    },
    draw(r, g, opt) {
      const ctx = r.ctx, p = g.p, cam = SPACE.camera(r, g, opt && opt.back), P = cam.proj, sp = g.space || { orbs: [], sheets: [] };
      const fog = (z) => U.clamp(1 - (z - p.z) / (S.D * 0.9), 0.08, 1);
      const line = (a, b, col, w) => { if (!a || !b) return; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
      // 一疊紙：每四格深一張，越遠越淡；你這一張有米字格
      const zNear = Math.max(0, cam.z + 0.6);
      for (let z = Math.ceil(S.D / 4) * 4; z >= 0; z -= 4) {
        if (z < zNear || Math.abs(z - p.z) < 0.5) continue;
        const a = P(0, 0, z), b = P(R.W, 0, z), c = P(R.W, R.H, z), d = P(0, R.H, z); if (!a || !c) continue;
        const al = 0.22 * fog(z) * (z < p.z ? 0.5 : 1);
        ctx.strokeStyle = 'rgba(' + RED + ',' + al + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.stroke();
      }
      // 盒子的四條稜，與地上的格
      for (const [x, y] of [[0, 0], [R.W, 0], [R.W, R.H], [0, R.H]]) line(P(x, y, zNear), P(x, y, S.D), 'rgba(' + RED + ',0.35)', 1.2);
      for (let x = 0; x <= R.W; x += 2) line(P(x, R.H, zNear), P(x, R.H, S.D), 'rgba(' + INK + ',0.08)', 1);
      for (let z = Math.ceil(zNear / 2) * 2; z <= S.D; z += 2) line(P(0, R.H, z), P(R.W, R.H, z), 'rgba(' + INK + ',' + 0.1 * fog(z) + ')', 1);
      // 你這一張紙
      {
        const z = p.z, a = P(0, 0, z), c = P(R.W, R.H, z);
        if (a && c) {
          ctx.fillStyle = 'rgba(255,250,238,0.38)'; ctx.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]);
          ctx.strokeStyle = 'rgba(' + RED + ',0.07)'; ctx.lineWidth = 1; ctx.beginPath();
          for (let i = 2; i < R.W; i += 2) { const u = P(i, 0, z), v = P(i, R.H, z); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); }
          for (let j = 2; j < R.H; j += 2) { const u = P(0, j, z), v = P(R.W, j, z); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); }
          ctx.stroke();
          ctx.strokeStyle = 'rgba(' + RED + ',0.6)'; ctx.lineWidth = 2; ctx.strokeRect(a[0], a[1], c[0] - a[0], c[1] - a[1]);
        }
      }
      if (opt && opt.empty) { SPACE.drawPlayer(r, g, cam); return; }
      // 降維的紙：洞是金的
      for (const s of sp.sheets) SPACE.drawSheet(r, s, cam, fog);
      // 由遠而近畫：敵、飛墨、人、筆
      const items = [];
      for (const e of g.foes) if (e.live) items.push({ z: e.z, f: () => SPACE.drawFoe(r, g, e, cam, fog) });
      for (const o of sp.orbs) items.push({ z: o.z, f: () => { const q = P(o.x, o.y, o.z); if (!q) return; ctx.fillStyle = 'rgba(' + FOE + ',0.85)'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(2, o.r * q[2]), 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(' + RED + ',0.35)'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(3, o.r * q[2] * 1.5), 0, 7); ctx.fill(); } });
      items.push({ z: p.z + 0.01, f: () => SPACE.drawPlayer(r, g, cam) });
      for (const m of g.marks) if (m.z !== undefined) items.push({ z: m.z - 0.02, f: () => SPACE.drawMark(r, m, cam) });
      for (const fl of g.flies) if (fl.d3) items.push({ z: U.lerp(fl.az, fl.bz, Math.min(1, fl.t / fl.T)), f: () => { const k = Math.min(1, fl.t / fl.T), q = P(U.lerp(fl.ax, fl.bx, k), U.lerp(fl.ay, fl.by, k), U.lerp(fl.az, fl.bz, k)); if (q) r.glyph(ctx, fl.ch, q[0], q[1], 1.3 * q[2], 'rgba(' + INK + ',0.9)'); } });
      for (const x of g.parts) if (x.z !== undefined) items.push({ z: x.z, f: () => { const q = P(x.x, x.y, x.z); if (!q) return; const k = 1 - x.t / x.life; if (x.k === 'stroke') { ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(x.rot * x.t * 6); r.strokeAt(ctx, x.code, 0, 0, 0.8 * q[2] * k, 0.2 * q[2], FOE, 0.7 * k, 0); ctx.restore(); } else { ctx.fillStyle = 'rgba(' + INK + ',' + 0.7 * k + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1, x.s * q[2] * k), 0, 7); ctx.fill(); } } });
      for (const x of g.texts) if (x.z !== undefined) items.push({ z: x.z, f: () => { const q = P(x.x, x.y, x.z); if (!q) return; const k = x.t / x.life; r.glyph(ctx, x.s, q[0], q[1] - k * 0.8 * q[2], 0.55 * q[2], 'rgba(' + (x.k === 'gold' ? GOLD : x.k === 'red' ? RED : INK) + ',' + (1 - k) + ')'); } });
      items.sort((a, b) => b.z - a.z);
      for (const it of items) it.f();
      SPACE.minimap(r, g);
    },
    // 一個立起來的字：背面幾層深色，正面一層；地上一道影子、一條垂線（看得出它在哪個深度）
    slab(r, cam, ch, x, y, z, size, rgb, al, thick) {
      const ctx = r.ctx, P = cam.proj, f = P(x, y, z); if (!f) return null;
      const b = P(x, y, z + (thick || 0.35));
      const sh = P(x, R.H, z);
      if (sh) { ctx.fillStyle = 'rgba(' + INK + ',' + 0.12 * al + ')'; ctx.beginPath(); ctx.ellipse(sh[0], sh[1], size * 0.45 * sh[2], size * 0.1 * sh[2], 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(' + INK + ',' + 0.12 * al + ')'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f[0], f[1] + size * 0.45 * f[2]); ctx.lineTo(sh[0], sh[1]); ctx.stroke(); ctx.setLineDash([]); }
      if (b) for (let i = 3; i >= 1; i--) { const k = i / 3, X = U.lerp(f[0], b[0], k), Y = U.lerp(f[1], b[1], k), s = U.lerp(f[2], b[2], k); r.glyph(ctx, ch, X, Y, size * s, 'rgba(' + rgb + ',' + 0.22 * al + ')'); }
      r.glyph(ctx, ch, f[0], f[1], size * f[2], 'rgba(' + rgb + ',' + al + ')');
      return f;
    },
    drawFoe(r, g, e, cam, fog) {
      const ctx = r.ctx, p = g.p, P = cam.proj;
      const form = e.spawnT > 0 ? 1 - Math.min(1, e.spawnT / 0.8) : 1, al = (e.flash > 0 ? 0.45 : 0.95) * form * (0.35 + 0.65 * fog(e.z)) * (e.doomed ? 0.4 : 1);
      if (e.kind === 'dot') { const q = P(e.x, e.y, e.z); if (!q) return; r.dotBrush(ctx, q[0], q[1], 1, 1, e.r * q[2] * 1.1, FOE, al); return; }
      const size = e.kind === 'boss' ? 3.6 : e.kind === 'shield' ? 1.5 : 1.8;
      if (e.kind === 'boss') { const q = P(e.x, e.y, e.z); if (q) r.scribble(ctx, q[0], q[1], e.r * q[2] * 1.3, performance.now() / 1000, e.id); }
      const f = SPACE.slab(r, cam, e.t, e.x, e.y, e.z, size, e.kind === 'shield' ? '120,40,30' : FOE, al, e.kind === 'boss' ? 0.8 : 0.35);
      if (!f) return;
      // 在你這張紙上（筆打得到）：一圈紅
      if (SPACE.inSlice(g, e) && e.kind !== 'shield' && !(e.kind === 'boss' && e.shields.length)) { ctx.strokeStyle = 'rgba(' + RED + ',0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(f[0], f[1], size * 0.62 * f[2], size * 0.62 * f[2], 0, 0, 7); ctx.stroke(); }
      if (e.kind === 'boss' && !e.shields.length) { const w = 3 * f[2]; ctx.fillStyle = 'rgba(' + INK + ',0.2)'; ctx.fillRect(f[0] - w / 2, f[1] + size * 0.55 * f[2], w, 4); ctx.fillStyle = 'rgba(' + RED + ',0.9)'; ctx.fillRect(f[0] - w / 2, f[1] + size * 0.55 * f[2], w * e.hp / e.hpMax, 4); }
      // 字上方：筆順提示（鍵號），寫對的亮紅
      if (e.seq && e.seq.length >= 2 && e.spawnT <= 0 && !e.doomed && e.z >= p.z - 1.5) r.hint(ctx, e.seq, f[0], f[1] - size * 0.62 * f[2] - 4, Math.max(12, 0.4 * f[2]), g.hintK(e), Math.max(0.6, fog(e.z)));
    },
    drawPlayer(r, g, cam) {
      const p = g.p, al = p.iframe > 0 && p.dashT <= 0 ? 0.55 : 1, col = p.hurtT > 0 ? RED : INK;
      const f = SPACE.slab(r, cam, '人', p.x, p.y, p.z, 1.3, col, al, 0.3);
      if (f) {
        r.ctx.fillStyle = 'rgba(' + RED + ',0.85)'; r.ctx.beginPath(); r.ctx.arc(f[0] + p.fx * 0.62 * f[2], f[1] + p.fy * 0.62 * f[2], Math.max(2.5, 0.08 * f[2]), 0, 7); r.ctx.fill();
        if (p.noT > 0) { r.ctx.strokeStyle = 'rgba(' + INK + ',0.6)'; r.ctx.lineWidth = 3; r.ctx.beginPath(); r.ctx.arc(f[0], f[1], 0.95 * f[2], 0, 7); r.ctx.stroke(); }
      }
    },
    drawMark(r, m, cam) {
      const ctx = r.ctx, P = cam.proj, fade = m.t < 0.15 ? 0.9 : 0.9 * Math.max(0, 1 - (m.t - 0.15) / (m.life - 0.15)), prog = Math.min(1, m.t / 0.08);
      if (m.pts) { const q = m.pts.map(([x, y]) => P(x, y, m.z)); if (q.some(v => !v)) return; r.brushPoly(ctx, m.code, q.map(v => [v[0], v[1]]), R.STROKE_W * q[0][2], prog, INK, fade, m.seed); }
      else { const q = P(m.x, m.y, m.z); if (q) r.dotBrush(ctx, q[0], q[1], m.fx, m.fy, m.r * q[2] * 0.8, INK, fade); }
    },
    drawSheet(r, s, cam, fog) {
      const ctx = r.ctx, P = cam.proj, z = s.z, [x0, y0, x1, y1] = s.hole;
      const c = (x, y) => P(x, y, z); const A = c(0, 0), B = c(R.W, R.H), H0 = c(x0, y0), H1 = c(x1, y1);
      if (!A || !B || !H0 || !H1) return;
      const now = performance.now() / 1000;
      if (s.warn > 0) {
        ctx.strokeStyle = 'rgba(' + RED + ',' + (0.4 + 0.3 * Math.sin(now * 14)) + ')'; ctx.lineWidth = 2; ctx.setLineDash([10, 6]); ctx.strokeRect(A[0], A[1], B[0] - A[0], B[1] - A[1]); ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(' + FOE + ',' + 0.5 * fog(z) + ')';
        ctx.beginPath(); ctx.rect(A[0], A[1], B[0] - A[0], B[1] - A[1]); ctx.rect(H1[0], H0[1], H0[0] - H1[0], H1[1] - H0[1]); ctx.fill('evenodd');
      }
      ctx.strokeStyle = 'rgba(' + GOLD + ',0.95)'; ctx.lineWidth = 3; ctx.strokeRect(H0[0], H0[1], H1[0] - H0[0], H1[1] - H0[1]);
      ctx.fillStyle = 'rgba(' + GOLD + ',0.12)'; ctx.fillRect(H0[0], H0[1], H1[0] - H0[0], H1[1] - H0[1]);
    },
    // 右下角的俯視圖：橫是紙的寬，直是深；紅線是你這張紙
    minimap(r, g) {
      const ctx = r.ctx, p = g.p, W = 92, H = Math.round(W * S.D / R.W * 0.6), x0 = r.w - W - 18, y0 = Math.max(110, r.h - H - 170);
      const X = (x) => x0 + x / R.W * W, Z = (z) => y0 + H - z / S.D * H;
      ctx.fillStyle = 'rgba(239,229,207,0.82)'; ctx.fillRect(x0 - 4, y0 - 18, W + 8, H + 24);
      ctx.strokeStyle = 'rgba(' + INK + ',0.4)'; ctx.lineWidth = 1; ctx.strokeRect(x0, y0, W, H);
      r.glyph(ctx, '俯視', x0 + W / 2, y0 - 9, 11, 'rgba(' + INK + ',0.55)');
      ctx.fillStyle = 'rgba(' + RED + ',0.25)'; ctx.fillRect(x0, Z(p.z + S.slice), W, Math.max(2, (2 * S.slice) / S.D * H));
      for (const s of (g.space ? g.space.sheets : [])) { ctx.strokeStyle = 'rgba(' + FOE + ',0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, Z(s.z)); ctx.lineTo(x0 + W, Z(s.z)); ctx.stroke(); }
      for (const e of g.foes) if (e.live) { ctx.fillStyle = e.kind === 'boss' ? 'rgba(' + FOE + ',0.9)' : e.kind === 'shield' ? 'rgba(120,40,30,0.8)' : 'rgba(' + FOE + ',0.7)'; ctx.beginPath(); ctx.arc(X(e.x), Z(e.z), e.kind === 'boss' ? 5 : e.kind === 'dot' ? 1.6 : 2.6, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(' + RED + ',1)'; ctx.beginPath(); ctx.arc(X(p.x), Z(p.z), 3.5, 0, 7); ctx.fill();
    },
  };
  window.SPACE = SPACE;
})();
