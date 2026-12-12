// game.js —— 主迴圈、五章的流程（點 → 線 → 面 → 體 → 超體）與章裡的關、輸入、人、十筆、提筆成字與正字、墨甲、二維的關與陣、識字、成就、存檔
// 序章在 prologue.js、一維在 line.js、三維與四維在 space.js；二維（紙面：正面、背面、莫比烏斯環）的戰鬥在這裡與 foes.js。
(function () {
  'use strict';
  const U = window.U, R = window.R, P = R.P;
  const RUN_KEY = 'xieyi.zhan.run', BEST_KEY = 'xieyi.zhan.best', DIFF_KEY = 'xieyi.zhan.diff', TUT_KEY = 'xieyi.zhan.tut', ACH_KEY = 'xieyi.zhan.ach';
  const TUT3_KEY = 'xieyi.zhan.tut3';   // v0.13.13：走過第三章的教程（先練走、再練另一隻手寫字）
  const TUT4_KEY = 'xieyi.zhan.tut4';   // v0.13.15：走過第四章的教程（w 上走、影子、太遠的、沿 w 的降維）
  const X13_KEY = 'xieyi.zhan.x13';   // v0.11：教過十三筆（通透、爐火純青第一次進三維）；教過以後筆陣圖、字帖、習字才列出那三筆與它們的字
  // 存檔四格（v0.6）：第一格沿用 xieyi.zhan.run（舊存檔不動），第二到四格是 xieyi.zhan.run2／3／4；選到哪一格記在 xieyi.zhan.slot。
  // 第四格是「無敵」格：裡面的局不扣血（給使用者自己試玩用），不算成就、不記最遠。
  const SLOT_KEY = 'xieyi.zhan.slot', SLOTS = 4, GOD_SLOT = 4;
  const VIEW_KEY = 'xieyi.zhan.view';   // 三維、四維的視角（R.VIEWS 第幾個；v0.9.4）
  // v0.11.3：主頁背後的示範局（src/attract.js）在 Game.sandbox() 裡跑——那段時間什麼都不寫（存檔、最遠、成就、難度、視角）、不出聲
  let quiet = 0;
  // v0.13.14 起始頁的「三維教程」（game.drill3()）：那一趟練習照樣出聲，但除了視角什麼都不寫（存檔、最遠、成就、難度、教過了沒有）
  let hush = 0;
  const muted = (k) => quiet || (hush && k !== VIEW_KEY);
  const store = {
    get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { if (muted(k)) return; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 私密視窗存不了也照玩 */ } },
    del(k) { if (muted(k)) return; try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  // 方向鍵（含 WASD）
  const DIRS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
    TUp: [0, -1], TDown: [0, 1], TLeft: [-1, 0], TRight: [1, 0] };   // T 開頭的是觸控的搖桿（v0.13，src/touch.js），跟方向鍵分開記，放開搖桿不會把按著的方向鍵也放掉
  // 按住的方向 → 這一筆寫什麼（J 鍵用；只管前五筆）：沒按是點；左右是橫；上下是豎；↙↗ 是撇；↘↖ 是捺
  function strokeFromDir(ix, iy) {
    if (!ix && !iy) return 'D';
    if (!iy) return 'H';
    if (!ix) return 'S';
    return ix * iy < 0 ? 'P' : 'N';
  }
  // v0.7.1 拿掉了滑鼠拖筆（使用者：從點拖出去就寫得出筆，「只能打數字按鍵」）；筆只從數字鍵、十筆列、J＋方向來
  // 數字鍵 → 筆：1–9 是前九筆，0 是第十筆；I O P 是十三筆多的三筆（v0.11，開不開由 strokeOpen 管）
  const EXTRA_KEYS = { KeyI: 0, KeyO: 1, KeyP: 2 };
  function strokeFromKey(code) {
    if (EXTRA_KEYS[code] !== undefined) return R.STROKE_EXTRA[EXTRA_KEYS[code]];
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(code); if (!m) return null;
    const n = +m[1]; return R.STROKE_ORDER[n === 0 ? 9 : n - 1];
  }
  // 一筆擺到紙上：以 (x, y) 為中點，照筆形乘上長度
  function strokePts(code, x, y, len) { return R.STROKES[code].path.map(([a, b]) => [x + a * len, y + b * len]); }
  function polyDist(px, py, pts) { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, U.segDist(px, py, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return d; }

  class Game {
    constructor() {
      this.state = 'start';     // start | play | reward | ascend（一章寫完，等你升維）| shift（轉場：升維、翻到紙背、扭成環、換一個胞）| dead | win | demoend（試玩寫完正面，v0.13.6）
      this.paused = false;
      this.keys = new Set();
      this.diff = store.get(DIFF_KEY) || 'normal';
      this.slot = U.clamp(parseInt(store.get(SLOT_KEY), 10) || 1, 1, SLOTS);
      this.view = U.clamp(parseInt(store.get(VIEW_KEY), 10) || 0, 0, R.VIEWS.length - 1);
      this.listeners = {};
      this.drill = false;   // 起始頁的三維教程（v0.13.14）
      this.reset();
    }
    // ---------- 存檔格 ----------
    static sandbox(fn) { quiet++; const m = SFX.muted; SFX.muted = true; try { return fn(); } finally { quiet--; SFX.muted = m; } }
    static get SLOTS() { return SLOTS; }
    static get GOD_SLOT() { return GOD_SLOT; }
    static runKey(slot) { return slot > 1 ? RUN_KEY + slot : RUN_KEY; }
    setSlot(n) { this.slot = U.clamp(n | 0, 1, SLOTS); store.set(SLOT_KEY, this.slot); }
    // 視角：身後、高處、斜側（只是鏡頭，不動規則）；換了記下來，下次開也是這個
    setView(i) { this.view = ((i % R.VIEWS.length) + R.VIEWS.length) % R.VIEWS.length; store.set(VIEW_KEY, this.view); return R.VIEWS[this.view]; }
    // 無敵格的底：第一章起、通透難度、不扣血。格子空了（打輸、清掉、沒玩過）就補一個，隨時有得玩
    static godRun(diff) { return { v: 3, diff: diff || 'normal', loop: 0, dim: 1, page: 0, learned: R.START_CHARS.slice(), boons: {}, kills: 0, casts: 0, zheng: 0, time: 0, hp: P.hp, seen: [], god: true }; }
    static ensureGodSlot(diff) { const k = Game.runKey(GOD_SLOT); if (!store.get(k)) store.set(k, Game.godRun(diff)); }
    // v0.13.9 無敵格永遠有存檔；還沒寫過（剛補上的新局：沒斃敵、沒走時間）就當空格，給「匯入」讀別處的無敵格局
    static godFresh(s) { return !!s && s.god === true && s.loop === 0 && !(s.time > 0) && !(s.kills > 0); }
    god() { return !!(this.run && this.run.god); }
    on(ev, f) { (this.listeners[ev] = this.listeners[ev] || []).push(f); }
    emit(ev, a) { for (const f of this.listeners[ev] || []) { try { f(a); } catch (e) { console.error(e); } } }

    reset() {
      this.p = null; this.run = null; this.dim = 1; this.shift = null; this.tutor = null;
      this.foes = []; this.hz = []; this.sp = []; this.marks = []; this.blooms = []; this.parts = []; this.drops = []; this.texts = []; this.flies = [];
      this.buf = []; this.pend = []; this.fork = null; this.bufT = 0; this.queued = null; this.tried = 0; this.cool = {};
      this.t = 0; this.shake = 0; this.hitStop = 0; this.slowT = 0; this.slowK = 1;
      this.wave = -1; this.waveT = 0; this.pageT = 0; this.pageDone = false; this.introT = 0;
      this.mergeTick = 0; this.nextId = 1;
      this.boss = null; this.line = null; this.space = null; this.pro = null;
    }

    // ---------- 一局 ----------
    // opts.prologue：從序章（零維）開始；沒給就看序章寫過沒有。opts.tutorial：一維的教程
    newRun(diff, opts) {
      opts = opts || {};
      this.diff = diff || this.diff; store.set(DIFF_KEY, this.diff);
      this.reset(); this.keys.clear();
      this.run = { v: 3, diff: this.diff, loop: 0, dim: 1, page: 0, learned: R.START_CHARS.slice(), boons: {}, kills: 0, casts: 0, zheng: 0, time: 0, hp: P.hp, seen: [] };
      Game.diffFlags(this.run);   // 全程爐火純青、沒用過故事與入門（v0.10）：開局照選的難度定，換難度時只會變假
      if (this.slot === GOD_SLOT) this.run.god = true;   // 無敵格裡開的新局也是無敵
      this.makePlayer();
      const pro = opts.prologue !== undefined ? opts.prologue : !Game.hasAch('由點及線');
      const tut = opts.tutorial !== undefined ? opts.tutorial : !Game.tutorialDone();
      this.enterDim(pro ? 0 : 1, { tutorial: tut });
    }
    // v0.13.14 起始頁的「三維教程」：開一局只在記憶體裡的練習，直接進三維第一個胞走第三章的教程，走完或跳過回主頁（ui.js 收 'drillEnd'）。
    // 這一趟什麼都不寫（hush）：存檔格、最遠、成就、難度、教過了沒有都不動；回主頁時 endDrill() 收掉。走幾次都行
    // v0.13.15 起始頁的「四維教程」同一個做法：直接進四維（入那一段）走第四章的教程
    drill3() { this.drillGo(3); }
    drill4() { this.drillGo(4); }
    drillGo(d) {
      if (this.drill) this.endDrill();
      hush++; this.drill = true;
      this.newRun(this.diff, { prologue: false, tutorial: false });
      this.run.skip = true;
      this.tutor = null; this.enterDim(d, { page: 0, tutorial: false });
      this.tutor = null; if (d === 4) TUTOR.start4(this, true); else TUTOR.start3(this, true);   // 沒走過的進這一關時已經起了一份正式的：換成練習的那一份
    }
    endDrill() { if (!this.drill) return; this.drill = false; hush = Math.max(0, hush - 1); }
    continueRun(slot) {
      if (slot) this.setSlot(slot);
      let s = store.get(Game.runKey(this.slot)); if (!s) return false;
      s = Game.migrate(s); if (!s) return false;
      this.diff = s.diff; this.reset();
      this.run = s; delete s.uses;   // v0.13.13 起沒有次數（換成每一格的進度條，不存檔）：舊存檔的 uses 丟掉
      this.makePlayer(); this.p.hp = Math.min(this.p.hpMax, s.hp);
      if (s.reward && s.dim >= 2) { this.dim = s.dim; this.p.ink = this.p.inkMax; if (s.dim >= 3) this.p.z = R.SPACE.startZ; this.showReward(); }
      else this.enterDim(s.dim, { page: s.page, tutorial: false });
      return true;
    }
    // 舊存檔：v0.1 只有二維 → 二維第一關；v0.2 的二維四頁 → 三關（筆、合 → 正面，字 → 背面，塗 → 莫比烏斯環），三維 → 第一個胞
    // v0.10 以前一局的難度換不了，所以舊存檔照它的難度補上兩個旗子就是實情
    static migrate(s) { const o = Game.migrateOld(s); return o ? Game.diffFlags(o) : null; }
    static diffFlags(o) {
      if (o.hardOnly === undefined) o.hardOnly = o.diff === 'hard';
      if (o.noEasy === undefined) o.noEasy = o.diff === 'hard' || o.diff === 'normal';
      return o;
    }
    static migrateOld(s) {
      if (!s) return null;
      if (s.v === 3) return s;
      if (s.v === 2) {
        const o = Object.assign({}, s, { v: 3 });
        if (s.dim === 2) o.page = s.page >= 3 ? 2 : s.page >= 2 ? 1 : 0;
        if (s.dim === 3) o.page = 0;
        o.reward = false;
        return o;
      }
      if (s.v !== 1) return null;
      const learned = R.START_CHARS.slice();
      for (const c of s.learned || []) if (R.CHARS[c] && learned.indexOf(c) < 0) learned.push(c);
      return { v: 3, diff: s.diff || 'normal', loop: s.loop || 0, dim: 2, page: 0, learned, boons: s.boons || {}, kills: s.kills || 0, casts: s.casts || 0, zheng: 0, time: s.time || 0, hp: s.hp || P.hp, seen: s.seen || [] };
    }
    static savedRun(slot) { return Game.migrate(store.get(Game.runKey(slot || 1))); }
    // ---------- 存檔匯出、匯入（v0.13.9，提案第 10 項：試玩在 stejoy.com、完整版在 claude.ai，兩邊的瀏覽器存檔互相看不到） ----------
    // 一份檔：這一格的局（save）＋跟著人的紀錄（me：成就、最遠、教過的字、說過的小紙籤、習字次數、教過十三筆）。介面在 src/xfer.js
    static verNewer(v) {   // 存它的那一版比這一版新：新版的欄位、字、關這裡不認得，不讀
      const a = String(v || '').split('.').map(n => parseInt(n, 10) || 0), b = R.VERSION.split('.').map(n => parseInt(n, 10) || 0);
      for (let i = 0; i < Math.max(a.length, b.length); i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); }
      return false;
    }
    // 讀進來的局：照舊格式換新（migrate），再一欄一欄查型別與範圍，只留認得的欄。不合就回 null（檔案是別人給的，不能讓它把字串塞進畫面）
    static cleanRun(s) {
      if (!s || typeof s !== 'object' || Array.isArray(s) || (typeof s.v === 'number' && s.v > 3)) return null;
      let o = null; try { o = Game.migrate(JSON.parse(JSON.stringify(s))); } catch (e) { o = null; }
      if (!o) return null;
      const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, num = (v, lo, hi) => typeof v === 'number' && isFinite(v) && v >= lo && v <= hi;
      const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), has = (t, k) => Object.prototype.hasOwnProperty.call(t, k);
      const pages = [1, R.LINE.arcs.length, R.PAGES.length, R.SPACE.CELLS.length, R.HYPER.levels.length];
      if (!has(R.DIFF, o.diff) || !int(o.loop, 0, 999) || !int(o.dim, 0, 4) || !int(o.page, 0, pages[o.dim] - 1) || !num(o.hp, 0.0001, 1e4)) return null;
      const learned = Array.isArray(o.learned) ? o.learned.filter((c, i, a) => typeof c === 'string' && has(R.CHARS, c) && a.indexOf(c) === i) : null;
      if (!learned || !learned.length) return null;
      const out = { v: 3, diff: o.diff, loop: o.loop, dim: o.dim, page: o.page, learned, boons: {}, seen: [], hp: U.r4(o.hp) };
      for (const k of ['kills', 'casts', 'zheng', 'time', 'lineWrong']) out[k] = num(o[k], 0, 1e9) ? o[k] : 0;
      if (obj(o.boons)) for (const k in o.boons) if (has(R.BOONS, k) && int(o.boons[k], 0, R.BOONS[k].max)) out.boons[k] = o.boons[k];
      if (Array.isArray(o.seen)) out.seen = o.seen.filter((c, i, a) => typeof c === 'string' && has(R.SEQ, c) && a.indexOf(c) === i);
      if (Array.isArray(o.six) && o.six.length === 6 && o.six.every(v => num(v, 0, 1e6))) out.six = o.six.slice();
      for (const k of ['god', 'hardOnly', 'noEasy', 'skip', 'reward']) if (o[k] === true || o[k] === false) out[k] = o[k];
      if (has(R.DIFF, o.diffNext)) out.diffNext = o.diffNext;
      if (out.reward && out.dim !== 2 && out.dim !== 3) out.reward = false;   // 三選一只在二維、三維
      return out;
    }
    // 跟著人的紀錄：匯出時抄一份，匯入時只加不減（成就沒得過的補上、最遠取大、教過的字與小紙籤取聯集、習字次數取大）
    static meOut() {
      const g = (k) => store.get(k);
      return { ach: g(ACH_KEY) || {}, best: g(BEST_KEY) || {}, tut: !!g(TUT_KEY), tut3: !!g(TUT3_KEY), tut4: !!g(TUT4_KEY), x13: !!g(X13_KEY), taught: g('xieyi.zhan.taught') || [], tips: g('xieyi.zhan.tips') || {}, copy: g('xieyi.zhan.copy') || {} };
    }
    static meIn(me) {   // 回：這一次多了幾個成就
      const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), has = (t, k) => Object.prototype.hasOwnProperty.call(t, k);
      if (!obj(me)) return 0;
      let gain = 0;
      if (obj(me.ach)) {
        const a = Game.achs(); let add = false;
        for (const k0 in me.ach) {
          const k = has(R.ACH_OLD, k0) ? R.ACH_OLD[k0] : k0, v = me.ach[k0];
          if (!has(R.ACH, k) || a[k] || !obj(v)) continue;
          a[k] = { t: typeof v.t === 'number' && isFinite(v.t) ? v.t : Date.now(), diff: has(R.DIFF, v.diff) ? v.diff : 'normal' }; add = true; gain++;
        }
        if (add) store.set(ACH_KEY, a);
      }
      if (obj(me.best)) {
        const b = Game.best(), int = (v, hi) => Number.isInteger(v) && v >= 0 && v <= hi;
        for (const [k, hi] of [['reach', 99999], ['wins', 1e6], ['loop', 999]]) if (int(me.best[k], hi) && me.best[k] > (b[k] || 0)) b[k] = me.best[k];
        store.set(BEST_KEY, b);
      }
      if (me.tut === true) store.set(TUT_KEY, 1);
      if (me.x13 === true) store.set(X13_KEY, 1);
      if (me.tut3 === true) store.set(TUT3_KEY, 1);
      if (me.tut4 === true) store.set(TUT4_KEY, 1);
      if (Array.isArray(me.taught)) {
        const t = store.get('xieyi.zhan.taught'), a = Array.isArray(t) ? t : [];
        for (const c of me.taught) if (typeof c === 'string' && /^[\u3400-\u9fff]$/.test(c) && a.indexOf(c) < 0) a.push(c);
        store.set('xieyi.zhan.taught', a);
      }
      if (obj(me.tips)) {
        const t = store.get('xieyi.zhan.tips'), o = obj(t) ? t : {};
        for (const k in me.tips) if (/^[a-z]{1,16}$/.test(k) && me.tips[k]) o[k] = 1;
        store.set('xieyi.zhan.tips', o);
      }
      if (obj(me.copy)) {
        const t = store.get('xieyi.zhan.copy'), o = obj(t) ? t : {};
        for (const c in me.copy) if (has(R.SEQ, c) && Number.isInteger(me.copy[c]) && me.copy[c] > 0 && me.copy[c] <= 1e6 && me.copy[c] > (o[c] || 0)) o[c] = me.copy[c];
        store.set('xieyi.zhan.copy', o);
        if (window.PRACTICE && PRACTICE.reload) PRACTICE.reload();
      }
      return gain;
    }
    // 檔案的原文 → { save, me, ver, demo } 或 { why: 'json'|'other'|'newer'|'shape' }（說法在 xfer.js）
    // 認兩種：匯出的檔（kind: xieyi-zhan-save），或直接從瀏覽器存檔抄出來的那一格（只有局）
    static parseXfer(text) {
      let o = null; try { o = JSON.parse(String(text || '').trim()); } catch (e) { return { why: 'json' }; }
      if (!o || typeof o !== 'object' || Array.isArray(o)) return { why: 'json' };
      if (o.kind === 'xieyi-save') return { why: 'other' };   // 《墨畫蒼生》的存檔
      const wrap = o.kind === 'xieyi-zhan-save', s = wrap ? o.save : o, ver = wrap && typeof o.ver === 'string' ? o.ver.slice(0, 20) : '';
      if (wrap && Game.verNewer(ver)) return { why: 'newer', ver };
      if (s && typeof s === 'object' && typeof s.v === 'number' && s.v > 3) return { why: 'newer', ver };
      if (!wrap && o.kind !== undefined) return { why: 'other' };
      const save = Game.cleanRun(s); if (!save) return { why: 'shape' };
      return { save, me: wrap ? o.me : null, ver, demo: wrap && o.demo === true };
    }
    static packXfer(slot, save) {   // 匯出的檔（原文）
      return JSON.stringify({ kind: 'xieyi-zhan-save', game: R.TITLE, ver: R.VERSION, demo: Game.demo(), slot, at: new Date().toISOString(), save, me: Game.meOut() });
    }
    static importRun(slot, save, me) {   // 寫進第 slot 格（ui 先查過是空格、不是無敵格）；回多了幾個成就，寫不進去回 -1
      try { localStorage.setItem(Game.runKey(slot), JSON.stringify(save)); } catch (e) { return -1; }
      return Game.meIn(me);
    }
    static best() { return store.get(BEST_KEY) || { reach: 0, wins: 0, loop: 0 }; }
    static tutorialDone() { return !!store.get(TUT_KEY); }
    static setTutorialDone() { store.set(TUT_KEY, 1); }
    static x13Done() { return !!store.get(X13_KEY); }
    static setX13Done() { store.set(X13_KEY, 1); }
    static tut3Done() { return !!store.get(TUT3_KEY); }
    // v0.13.14 起始頁的「三維教程」開不開（使用者：「玩家通過二維達到三維之後，系統應該保留無限次回訪三維教程功能」）：
    // 走過（或跳過）第三章的教程、寫完二維得過「由面及體」、或哪一格有一局（不是跳關開的）寫到了三維以後。四維樣板鈕開的局不算（沒有經過二維）
    static drillOk() {
      if (Game.tut3Done() || Game.hasAch('由面及體')) return true;
      for (let n = 1; n <= SLOTS; n++) { const s = Game.savedRun(n); if (s && s.dim >= 3 && !s.skip) return true; }
      return false;
    }
    static setTut3Done() { store.set(TUT3_KEY, 1); }
    static tut4Done() { return !!store.get(TUT4_KEY); }
    static setTut4Done() { store.set(TUT4_KEY, 1); }
    // v0.13.15 起始頁的「四維教程」：走過（或跳過）第四章的教程、寫完三維得過「耳聽八方」、或哪一格有一局（不是跳關開的）寫到了四維
    static drill4Ok() {
      if (Game.tut4Done() || Game.hasAch('耳聽八方')) return true;
      for (let n = 1; n <= SLOTS; n++) { const s = Game.savedRun(n); if (s && s.dim >= 4 && !s.skip) return true; }
      return false;
    }
    static achs() {   // v0.3 的「八胞歸一」改叫「耳聽八方」
      const a = store.get(ACH_KEY) || {};
      for (const o in R.ACH_OLD) if (a[o] && !a[R.ACH_OLD[o]]) a[R.ACH_OLD[o]] = a[o];
      return a;
    }
    static hasAch(n) { return !!Game.achs()[n]; }
    // 得一個成就（得過就不再報）
    award(n, any) {
      if (this.drill) return false;   // 起始頁的三維教程是練習：走了六個方向也不得眼觀六路（v0.13.14）
      if (this.god() && !any) return false;   // 無敵格不算成就（習字不在局裡，any 就不看格子）
      const a = Game.achs(); if (a[n] || !R.ACH[n]) return false;
      a[n] = { t: Date.now(), diff: this.run ? this.run.diff : this.diff }; store.set(ACH_KEY, a);
      this.emit('ach', n);
      return true;
    }
    // 換難度（v0.10，使用者定：像《墨畫蒼生》一樣可以換，開局與換之前都提醒）。v0.10.1 使用者定：不在一關打到一半時生效——
    //   'next'    這一關照舊打完，下一關開頭才照新難度（記在 run.diffNext，存檔帶著；enterLevel 時套用）
    //   'restart' 現在換，這一關從頭重打（讀回這一關開頭的存檔：命、墨、字、次數都回到那時）
    //   'now'     序章（沒有敵）與一章寫完等升維時（下一章還沒開始），直接換
    // 換成爐火純青以外的，這一卷就不再是「全程爐火純青」；換成故事或入門，也不再是「沒用過故事與入門」——兩個旗子只會由真變假，
    // 而且是真的換了才掉（排了「下一關起」又取消，旗子不動）
    setDiff(k, how) {
      const r = this.run; if (!r || !R.DIFF[k]) return false;
      if (k === r.diff) { if (!r.diffNext) return false; r.diffNext = null; this.patchSave({ diffNext: null }); this.emit('diff', k); return true; }   // 點回原本的：取消排定的
      if (how === 'next') { r.diffNext = k; this.patchSave({ diffNext: k }); this.emit('diff', k); return true; }
      this.applyDiff(k);
      if (how === 'restart') this.continueRun(this.slot);
      this.emit('diff', k);
      return true;
    }
    applyDiff(k) {
      const r = this.run;
      r.diff = k; r.diffNext = null; this.diff = k; store.set(DIFF_KEY, k);
      if (k !== 'hard') r.hardOnly = false;
      if (k === 'story' || k === 'easy') r.noEasy = false;
      this.patchSave({ diff: k, diffNext: null, hardOnly: r.hardOnly, noEasy: r.noEasy });   // 位置不動：重打就是讀回這一關的開頭
    }
    patchSave(o) { const key = Game.runKey(this.slot), sv = store.get(key); if (sv) store.set(key, Object.assign(sv, o)); }
    // 能不能「直接換」：序章沒有敵；一章寫完等升維時，下一章還沒開始
    diffNow() { return this.dim === 0 || this.state === 'ascend'; }
    // 回到主頁、換難度時記下的位置：這一關的開頭（序章從頭）。v0.10 以前三維、四維記成第一個胞，是 v0.3 加胞時留下的漏洞
    homeSave() { return this.dim === 0 ? { page: 0 } : { reward: false }; }
    // 最後一個敵倒下、還在停那一息（蓋印）時回主頁：先照寫完算（回命、成就、存到下一關），不然下次又從這一關開頭打（v0.13.26；二維那一息本來也是）
    clearNow() {
      if (this.state !== 'play') return;
      if (this.dim === 2 && this.pageDone) this.pageClear();
      else if (this.dim >= 3 && this.space && this.space.done) SPACE.go(this);
    }
    saveRun(over) { if (this.run) { this.run.hp = U.r4(this.p.hp); store.set(Game.runKey(this.slot), Object.assign({}, this.run, over || {})); } }
    // 現在回到主頁會留在這一格的那一份（暫停面板的「匯出存檔」用，v0.13.9）：打著的時候照 goHome 的寫法，只算不寫；等升維時已經存好了
    homeRun() { return this.state === 'play' && this.run && this.p ? Object.assign({}, this.run, { hp: U.r4(this.p.hp) }, this.homeSave()) : Game.savedRun(this.slot); }
    clearRun() { store.del(Game.runKey(this.slot)); }
    // 最遠：卷 × 100 ＋ 維 × 10 ＋ 關
    reachNo() { return this.run.loop * 100 + this.dim * 10 + (this.dim >= 2 ? this.run.page : 0); }
    recordBest() {
      if (this.god() || this.drill) return Game.best();   // 無敵格、起始頁的三維教程不記最遠
      const b = Game.best(), n = this.reachNo();
      if (n > (b.reach || 0)) b.reach = n;
      if (this.run.loop > (b.loop || 0)) b.loop = this.run.loop;
      store.set(BEST_KEY, b); return b;
    }
    boon(n) { return (this.run && this.run.boons[n]) || 0; }
    // 寫過的字要等（v0.13.13，R.CD、R.DIFF 的 cd）：二維起寫成一個字，那個字的條從空跑到滿才能再寫。只記在這一關（換關、續卷都清空，不存檔）
    cdFull() { return this.D().cd; }
    cdLeft(ch) { return (this.cool && this.cool[ch]) || 0; }
    cdStart(ch) { if (this.dim >= 2 && ch) this.cool[ch] = this.cdFull(); }
    cdRun(dt) {   // 每一條往前跑 dt 息；跑完的那一格閃一下（ui 收 'ready'）
      for (const ch in this.cool) { this.cool[ch] -= dt; if (this.cool[ch] <= 1e-9) { delete this.cool[ch]; this.emit('ready', ch); } }
    }
    D() { return R.DIFF[this.run ? this.run.diff : this.diff]; }
    foeMul(kind) {
      const d = this.D(), L = this.run ? this.run.loop : 0;
      if (kind === 'hp') return d.foeHp * (1 + R.LOOP.hp * L);
      if (kind === 'dmg') return d.foeDmg * (1 + R.LOOP.dmg * L);
      if (kind === 'spd') return d.spd * (1 + R.LOOP.spd * L);
      return d.count * (1 + R.LOOP.count * L);
    }

    makePlayer() {
      const b = (n) => this.boon(n);
      const hpMax = P.hp + 20 * b('骨力'), inkMax = P.ink + 20 * b('墨池');
      this.p = {
        x: R.W / 2, y: R.H / 2, z: 0, r: P.r, hp: hpMax, hpMax, ink: 0, inkMax, jade: 0, jadeT: 0, wei: 0,
        fx: 1, fy: 0, dashT: 0, dashCd: 0, dashDir: [1, 0, 0], iframe: 0, inkWait: 0, strokeCd: 0,
        noT: 0, leap: null, rush: null, flatT: 0, hurtT: 0, freeT: 0, trail: null,
      };
    }

    // ---------- 四章的流程 ----------
    // 進一章：零維序章、一維一關、二維三關、三維八個胞
    enterDim(d, opts) {
      opts = opts || {};
      this.keys.clear();   // 換一章，按著的鍵意思都變了（一維的左右是轉向，三維的 Q、空白是向前）
      this.dim = d; this.run.dim = d;
      this.p.wei = 0;   // 新的一章從零算（寫完上一章時維是滿的，不歸零的話二維起會一直卡在 99%）
      this.pro = null; this.line = null; this.space = null;
      if (d === 2 && !(opts.page > 0)) this.trace = [];
      this.enterLevel(opts.page || 0, opts);
      this.emit('dim', d);
    }
    // 進這一章的第幾關
    enterLevel(i, opts) {
      opts = opts || {};
      const d = this.dim;
      this.foes = []; this.hz = []; this.sp = []; this.drops = []; this.marks = []; this.flies = []; this.buf = []; this.pend = []; this.fork = null; this.bufT = 0; this.queued = null; this.cool = {};
      this.boss = null; this.shift = null; this.slowT = 0; this.lvHit = false;
      if (this.run.diffNext) this.applyDiff(this.run.diffNext);   // 排了「下一關起」換難度：這一關開頭套用
      if (d === 1 && i === 0) this.run.lineWrong = 0;   // 一字不差：從起那一段算起
      const p = this.p; p.wei = d >= 2 ? p.wei : 0; p.flatT = 0; p.leap = null; p.rush = null; p.dashT = 0; p.trail = null;
      if (d <= 1) p.ink = 0;   // 序章與一維沒有墨：只靠寫對
      this.run.page = i;
      if (d === 0) { PROLOGUE.start(this); this.state = 'play'; this.saveRun({ dim: 0, page: 0 }); }
      else if (d === 1) { LINE.start(this, opts); this.state = 'play'; this.saveRun({ dim: 1, page: i }); }
      else if (d === 2) this.startPage(i);
      else {
        p.ink = p.inkMax; SPACE.start(this, i); this.state = 'play'; this.saveRun({ dim: d, page: i, reward: false });
        // v0.13.13 第三章的教程：第一次進三維（第一個胞）這一關開打前，先練走、再練另一隻手寫字（可略過；主頁背後的示範局不教）。十三筆的教學排在它後面（tutor.js 的 finish）
        if (d === 3 && i === 0 && !quiet && !Game.tut3Done() && !this.tutor) TUTOR.start3(this);
        else if (d === 4 && i === 0 && !quiet && !Game.tut4Done() && !this.tutor) TUTOR.start4(this);   // v0.13.15 第四章的教程：第一次進四維（入），四維樣板鈕開的局也教
        else if (this.extraOn() && !Game.x13Done() && !this.tutor) TUTOR.startX(this);   // 十三筆：第一次在通透、爐火純青進三維（或換到這兩級），先教那三筆
      }
    }
    // 這一章寫完了：得成就、維滿，等你按空白鍵升維（三維寫完就是卷終）
    dimClear() {
      if (this.state !== 'play') return;
      const p = this.p;
      p.wei = 100; p.hp = Math.min(p.hpMax, p.hp + P.ascendHeal);
      this.award(['由點及線', '由線及面', '由面及體', '耳聽八方', '心領神會'][this.dim]);
      if (this.dim === 1 && !this.run.lineWrong) this.award('一字不差');   // 三段一筆也沒錯（教程裡的不算）
      this.recordBest();
      if (this.dim >= 4) { this.win(); return; }
      this.state = 'ascend';
      this.saveRun({ dim: this.dim + 1, page: 0, reward: false });   // 這時關掉，下次從下一章開始
      this.emit('ascend', { from: this.dim, to: this.dim + 1 });
      SFX.clear();
    }
    ascendGo() {
      if (this.state !== 'ascend') return false;
      this.state = 'shift'; this.shift = { kind: 'dim', from: this.dim, to: this.dim + 1, t: 0, T: [1.8, 2.8, 7.0, 3.6][this.dim] };   // 寫一、圈圍成紙、環剪開撕格再摺成正方體（v0.8.5 多 2.6 息；v0.9.2 人浮出紙面再多 0.6 息）、八胞合成超正方體
      this.keys.clear();
      SFX.ascend();
      this.emit('shift', this.shift);
      return true;
    }
    // 章裡換關的轉場：flip（力透紙背，翻到紙背）、mobius（紙條扭成環）、tess（看出正方體是超正方體的一個胞）、cell（換一個胞）、
    // arc（一維換一段：線停在 120°、240°，v0.10）、seg（四維換一段，v0.10）
    levelShift(kind, page) {
      const T = { flip: 3.2, mobius: 5.8, tess: 4.6, cell: 2.2, arc: 1.8, seg: 2.0 }[kind] || 2;   // mobius：紙背拉長、扭成環、降到環面（v0.8.4、v0.8.5）
      this.state = 'shift'; this.shift = { kind, from: this.dim, to: this.dim, page, t: 0, T };
      this.keys.clear();
      if (kind === 'flip') this.award('力透紙背');
      if (kind === 'tess' || kind === 'cell') SPACE.roll(this, page);
      SFX.ascend();
      this.emit('shift', this.shift);
    }
    afterShift() {
      const sh = this.shift;
      if (sh.kind === 'dim') this.enterDim(sh.to, { tutorial: sh.to === 1 && !Game.tutorialDone() });   // 寫完序章進一維：還沒學過就教
      else { this.enterLevel(sh.page); this.emit('level', { dim: this.dim, page: sh.page }); }
    }
    // 一維：一段寫完（v0.10 分三段：起、承、合，各 120°）。最後一段寫完就是這一章寫完
    arcClear() {
      if (this.state !== 'play') return;
      const i = this.run.page, last = i >= R.LINE.arcs.length - 1;
      if (last) { this.dimClear(); return; }
      const p = this.p; p.hp = Math.min(p.hpMax, p.hp + P.clearHeal * (this.D().heal || 1));
      p.wei = Math.max(p.wei, (i + 1) / R.LINE.arcs.length * 100);
      this.recordBest(); SFX.clear();
      this.saveRun({ dim: 1, page: i + 1 });
      this.levelShift('arc', i + 1);
    }
    // 四維：一段寫完（v0.10 分三段：入、遊、歸）。最後一段是塗，寫完就是卷終
    hyperClear() {
      if (this.state !== 'play') return;
      this.unhurt();
      const i = this.run.page, last = i >= R.HYPER.levels.length - 1;
      if (last) { this.dimClear(); return; }
      const p = this.p, hk = this.D().heal || 1;
      p.hp = Math.min(p.hpMax, p.hp + P.clearHeal * hk);
      if (i + 1 === R.HYPER.levels.length - 1) p.hp = Math.min(p.hpMax, p.hp + P.bossHeal * hk);   // 見塗之前多回一些
      p.wei = Math.max(p.wei, (i + 1) / R.HYPER.levels.length * 100);
      this.recordBest(); SFX.clear();
      this.saveRun({ dim: 4, page: i + 1, reward: false });
      this.levelShift('seg', i + 1);
    }
    // 三維：一個胞寫完
    cellClear() {
      if (this.state !== 'play') return;
      this.unhurt();
      const i = this.run.page, last = i >= R.SPACE.CELLS.length - 1;
      if (last) { this.dimClear(); return; }
      const p = this.p, hk = this.D().heal || 1;
      p.hp = Math.min(p.hpMax, p.hp + P.clearHeal * hk);
      if (i + 1 === R.SPACE.CELLS.length - 1) p.hp = Math.min(p.hpMax, p.hp + P.bossHeal * hk);
      this.recordBest();
      SFX.clear();
      if (R.SPACE.rewardAfter.indexOf(i) >= 0) { this.run.reward = true; this.saveRun({ dim: 3, page: i, reward: true }); this.showReward(); }
      else { this.saveRun({ dim: 3, page: i + 1, reward: false }); this.levelShift(i === 0 ? 'tess' : 'cell', i + 1); }
    }

    // ---------- 二維：關 ----------
    startPage(i) {
      this.run.page = i;
      this.foes = []; this.hz = []; this.sp = []; this.drops = []; this.scatter((this.pend || []).concat(this.fork ? [this.fork.pe] : [])); this.buf = []; this.pend = []; this.fork = null; this.bufT = 0; this.boss = null;
      this.wave = -1; this.waveT = 0; this.pageT = 0; this.pageDone = false; this.introT = 1.6; this.lvHit = false;
      const p = this.p; p.x = this.mob ? R.MOBIUS.L / 2 : R.W / 2; p.y = R.H / 2; p.ink = p.inkMax;   // 環上從紙條正中起：接縫在環的正後方，進環時看不到它被剪開（v0.9.2）
      this.state = 'play'; this.saveRun({ dim: 2, page: i, reward: false });
      this.emit('page', this.pageInfo());
    }
    pageInfo() {
      const pg = R.PAGES[this.run.page];
      return { loop: this.run.loop, dim: 2, page: this.run.page, name: pg.name, lore: pg.lore, waves: pg.waves.length, wave: Math.max(0, this.wave), boss: !!pg.boss };
    }
    get mob() { return this.dim === 2 && !!this.run && !!R.PAGES[this.run.page] && !!R.PAGES[this.run.page].mobius; }       // 莫比烏斯環
    get mirror() { return this.dim === 2 && !!this.run && !!R.PAGES[this.run.page] && !!R.PAGES[this.run.page].mirror; }   // 紙背
    hostiles() { return this.foes.filter(e => !e.ally && e.live); }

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
      // 維：這一章寫到哪裡（塗那一關照塗剩多少命）
      const n = R.PAGES.length;
      let k = (this.run.page + (this.wave + 1) / pg.waves.length) / n;
      if (pg.boss) k = (this.run.page + (this.boss ? 1 - this.boss.hp / this.boss.hpMax : this.wave >= 0 ? 1 : 0)) / n;
      this.p.wei = Math.min(99, Math.max(this.p.wei, k * 100));
    }
    // 毫髮無傷：第二章起，一關從頭到尾沒挨一下（關寫完的那一刻看）
    unhurt() { if (this.dim >= 2 && !this.lvHit) this.award('毫髮無傷'); }
    pageClear() {
      if (this.state !== 'play') return;
      this.unhurt();
      const p = this.p, last = this.run.page === R.PAGES.length - 1;
      if (last) { this.dimClear(); return; }
      const hk = this.D().heal || 1;
      p.hp = Math.min(p.hpMax, p.hp + P.clearHeal * hk);
      this.recordBest();
      if (this.run.page + 1 === R.PAGES.length - 1) p.hp = Math.min(p.hpMax, p.hp + P.bossHeal * hk);
      this.run.reward = true; this.saveRun({ reward: true });   // 停在三選一時關掉，下次讀進來先選（三張重抽）
      this.showReward();
      SFX.clear();
    }
    showReward() {
      if (Game.demo() && this.dim === 2) { this.demoEnd(); return; }   // 試玩只到正面（v0.13.6）：寫完不出三選一
      this.offers = this.makeOffers();
      this.state = 'reward';
      this.emit('reward', this.offers);
    }
    // 試玩（v0.13.6）：src/demo.js 的 window.ZHAN_DEMO。試玩到第二章正面寫完為止；存檔照完整版的格式（正面寫完、待識字），
    // 完整版讀進來就是那張三選一，接著翻到紙背
    static demo() { return !!window.ZHAN_DEMO && !quiet; }   // 主頁背景的示範局（sandbox）照完整版跑，三選一照挑
    static demoOk(s) { return !s || s.dim < 2 || (s.dim === 2 && s.page === 0); }   // 試玩讀得了的存檔：序章、一維、二維正面
    demoEnd() {
      this.state = 'demoend'; this.keys.clear(); this.offers = null;
      this.emit('demoend', this.summary());
    }
    // 三選一：二維多半是兩個字一個悟；三維只出悟（三維用不到招）
    makeOffers() {
      const learned = new Set(this.run.learned), pg = this.run.page;
      if (this.dim >= 3) return U.shuffle(Object.keys(R.BOONS).filter(n => this.boon(n) < R.BOONS[n].max)).slice(0, 3).map(name => ({ kind: 'boon', name }));
      const maxTier = pg < 1 ? 2 : 3;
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
      const next = this.run.page + 1;
      this.saveRun({ page: next, reward: false });
      if (this.dim === 3) this.levelShift(this.run.page === 0 ? 'tess' : 'cell', next);
      else this.levelShift(next === 1 ? 'flip' : 'mobius', next);
    }
    win() {
      this.state = 'win';
      // 全程爐火純青寫完一卷，得「入木三分」，也就得「登堂入室」（包含關係，使用者定）；從四維樣板鈕、網址跳關開的局不算全程
      if (!this.run.skip) {
        if (this.run.hardOnly && this.run.diff === 'hard') this.award('入木三分');
        if (this.run.noEasy && (this.run.diff === 'hard' || this.run.diff === 'normal')) this.award('登堂入室');
      }
      if (this.run.loop >= 1) this.award('周而復始');   // 第二卷寫完
      if (!this.god()) { const b = Game.best(); b.wins = (b.wins || 0) + 1; store.set(BEST_KEY, b); }
      store.set(Game.runKey(this.slot), Object.assign({}, this.run, { dim: 1, page: 0, loop: this.run.loop + 1, reward: false, hp: this.p.hpMax }));   // 讀檔就是下一卷（不再寫序章）
      this.emit('win', this.summary());
      SFX.win();
    }
    nextLoop() {
      if (this.state !== 'win') return;
      this.run.loop++; this.p.hp = this.p.hpMax;
      this.enterDim(1, { tutorial: false });
    }
    die() {
      if (this.state !== 'play') return;
      this.state = 'dead'; this.recordBest(); this.clearRun();
      this.emit('dead', this.summary());
      SFX.die();
    }
    summary() {
      const r = this.run;
      return { loop: r.loop, dim: this.dim, page: r.page, kills: r.kills, casts: r.casts, zheng: r.zheng || 0, learned: r.learned.length, time: Math.round(r.time), diff: R.DIFF[r.diff].name, best: Game.best() };
    }

    after(T, f) { this.sp.push({ kind: 'timer', t: 0, T, f }); }

    // ---------- 輸入 ----------
    inputDir() {
      let ix = 0, iy = 0;
      for (const k of this.keys) { const d = DIRS[k]; if (d) { ix += d[0]; iy += d[1]; } }
      return [U.clamp(ix, -1, 1), U.clamp(iy, -1, 1)];
    }
    // 三維：Q 向前、E 後退（v0.13.13 使用者建議：左手 WASD 旁邊就按得到；空白、B 照舊也行）；
    // 四維另有一對鍵走 w：Y 往 w 小（紅影那邊）、U 往 w 大（藍影那邊），可以跟前後一起按
    inputDepth() { const k = this.keys; return (k.has('KeyQ') || k.has('Space') ? 1 : 0) - (k.has('KeyE') || k.has('KeyB') ? 1 : 0); }
    inputW() { if (this.dim !== 4) return 0; return (this.keys.has('KeyU') ? 1 : 0) - (this.keys.has('KeyY') ? 1 : 0); }
    keyDown(code) {
      if (this.state === 'ascend' && (code === 'Space' || code === 'Enter' || code === 'KeyL')) { this.ascendGo(); return; }
      if (this.state !== 'play' || this.paused) return;
      if (this.dim === 0) { const k0 = strokeFromKey(code); if (k0) this.stroke(k0); else if (code === 'Enter' || code === 'Space') PROLOGUE.advance(this); return; }
      if (DIRS[code]) { this.keys.add(code); if (this.dim === 1) LINE.turn(this, DIRS[code][0]); return; }
      if (this.dim >= 3 && (code === 'KeyQ' || code === 'KeyE' || code === 'Space' || code === 'KeyB' || (this.dim === 4 && (code === 'KeyY' || code === 'KeyU')))) { this.keys.add(code); return; }
      const k = strokeFromKey(code);
      if (k) { this.stroke(k); return; }
      if (code === 'KeyJ') { const [ix, iy] = this.inputDir(); this.stroke(strokeFromDir(ix, iy)); }
      else if (code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') this.dash();
    }
    keyUp(code) { this.keys.delete(code); }
    // v0.11 十三筆：I O P 三筆只在通透、爐火純青的三維、四維開（使用者要的）
    extraOn() { return this.dim >= R.EXTRA.dim && R.EXTRA.diffs.indexOf(this.run ? this.run.diff : this.diff) >= 0; }
    strokeOpen(code) { if (R.STROKES[code].extra) return this.extraOn(); return this.dim !== 1 || R.BASIC.indexOf(code) >= 0; }

    // ---------- 十筆 ----------
    strokeLen(code) { return (R.STROKES[code].len || 0) * (1 + 0.2 * this.boon('長鋒')); }
    strokeDmg(code) { let d = R.STROKES[code].dmg * (1 + 0.2 * this.boon('筆力')); if (code === 'D') d *= 1 + 0.5 * this.boon('藏鋒'); return d; }
    stroke(code) {
      const p = this.p; if (!p || this.state !== 'play' || this.paused || p.flatT > 0) return;
      if (!this.strokeOpen(code)) {
        if (R.STROKES[code].extra) { if (this.dim >= R.EXTRA.dim) this.emit('toast', { s: '這三筆只在通透、爐火純青開', k: 'dim' }); return; }   // 三維以前按 I O P 什麼都不做
        this.emit('toast', { s: '一維只有五筆：' + R.STROKES[code].name + '要升維後才開', k: 'dim' }); this.emit('locked', code); return;
      }
      if (p.strokeCd > 0) { this.queued = code; return; }
      const s = R.STROKES[code];
      p.strokeCd = P.strokeCd * (s.quick || 1);
      SFX.stroke(code);
      if (this.dim === 0) PROLOGUE.stroke(this, code);
      else if (this.dim === 1) LINE.stroke(this, code);
      else if (this.dim >= 3) SPACE.stroke(this, code);
      else this.stroke2D(code);
      this.emit('stroke', code);
    }
    // 二維：每一筆以人為中點擺開。v0.13.4 起筆先是虛的（使用者：玩家不能只靠單筆禦敵，寫完允許的字以前筆是虛線虛影）：
    // 寫下去只留一道虛影、不傷敵；寫成這一關字表裡的字（tryCommit），這幾筆才在原處落實、打那一條（或那一折）線上的敵（solid2D）
    stroke2D(code) {
      const p = this.p, s = R.STROKES[code];
      let mark;
      if (s.dot) mark = { code, x: p.x + p.fx * s.reach, y: p.y + p.fy * s.reach, fx: p.fx, fy: p.fy, r: s.r };
      else mark = { code, pts: strokePts(code, p.x, p.y, this.strokeLen(code)) };
      mark.t = 0; mark.life = Infinity; mark.ghost = true; mark.seed = (Math.random() * 1e9) | 0;
      this.marks.push(mark);
      this.pushBuf(code, { code, mark });
    }
    solid2D(pe, k) {
      const s = R.STROKES[pe.code], dmg = this.strokeDmg(pe.code) * (k || 1), m = pe.mark, code = pe.code;
      if (s.dot) { for (const e of this.foes.slice()) if (!e.ally && e.live && U.dist(e.x, e.y, m.x, m.y) <= s.r + e.r) this.hitFoe(e, dmg, { code, stagger: s.stagger }); }
      else for (const e of this.foes.slice()) { if (e.ally || !e.live) continue; if (polyDist(e.x, e.y, m.pts) <= R.STROKE_W / 2 + e.r) this.hitFoe(e, dmg, { code, slow: s.slow, push: s.push, big: s.big, stun: s.stun, pull: s.pull }); }
      m.ghost = false; m.t = 0; m.life = 1.1;
      // 正面寫下（落實）的筆，到了背面會透過來（反的）
      if (this.run.page === 0 && this.trace) { this.trace.push({ code, pts: m.pts, x: m.x, y: m.y, fx: m.fx, fy: m.fy, r: m.r, seed: m.seed }); if (this.trace.length > 90) this.trace.shift(); }
    }
    // 成字：這幾筆落實；寫不成字的筆散掉（往下掉、淡掉，不傷敵）
    solidify(list) { const k = 1 + (this.D().solid || R.SOLID.per) * list.length;   // 威力乘 1 + per × 筆數（入門 0.6、故事 0.3，其餘 0.25）
      for (const pe of list) { if (this.dim >= 3) SPACE.solid(this, pe, k); else this.solid2D(pe, k); }
      if (list.length && this.state === 'play') this.emit('solid', list.length); }   // 第一次落實時跳小紙籤（v0.13.7，ui.js 的 tip）
    scatter(list) { let n = 0; for (const pe of list) if (pe && pe.mark && pe.mark.ghost) { pe.mark.ghost = false; pe.mark.fall = true; pe.mark.t = 0; pe.mark.life = 0.5; n++; }
      if (n && this.state === 'play' && !this.tutor) this.emit('scatter', n); }   // 第一次筆散掉時跳小紙籤（v0.13.7）
    // 這一關寫得出的字（v0.13.4）：關頭的筆順教程、「字表」、成字都照這一份。一維是這一段的字；二維是學過的招加上整章的十一個錯字（使用者：「該章節允許的漢字」）；
    // 三維、四維是這一關挑好的那一組（space.js 的 start）
    levelChars() {
      if (!this.run) return [];
      const out = [], add = (c) => { if (R.SEQ[c] && out.indexOf(c) < 0) out.push(c); };
      if (this.dim === 1) for (const c of (R.LINE.arcs[this.run.page] || R.LINE.arcs[0]).chars) add(c);
      else if (this.dim === 2) {
        for (const c of this.run.learned) add(c);
        for (const t in R.FOES) if (R.FOES[t].dim === 2) add(t);   // 整章的錯字都算（塗那一關沒有錯字，也要有字可寫）
      } else if (this.dim >= 3 && this.space && this.space.chars) for (const c of this.space.chars) add(c);
      return out;
    }
    // v0.13.21 寬容的兩種讀法（§2.53）：擱著的那一筆（fork）有了 at 就是「兩種都還活著」——
    // 照常的讀法是 buf（擱著的那一筆算寫錯）；另一種是 buf[from..at) ＋擱著的那一筆＋buf[at..)（擱著的那一筆是新字的一筆，前面殘的散掉）。
    // 兩種讀法共用 buf 尾巴那幾筆，只有擱著的那一筆是另一種讀法獨有的
    rival() { const f = this.fork; return f && f.at !== undefined ? this.buf.slice(f.from, f.at).concat([f.code], this.buf.slice(f.at)) : null; }
    dropRival() { if (this.fork) this.scatter([this.fork.pe]); this.fork = null; }
    takeRival() {   // 改照另一種讀法：buf[from] 以前的筆散掉，擱著的那一筆插回它的位置
      const f = this.fork, off = this.buf.length - this.pend.length, a = Math.max(0, f.from - off), c = Math.max(0, f.at - off);
      this.scatter(this.pend.slice(0, a));
      this.buf = this.rival(); this.pend = this.pend.slice(a, c).concat([f.pe], this.pend.slice(c)); this.fork = null;
    }
    pushBuf(code, pe) {
      // v0.13.21 兩種讀法都還活著：這一筆兩種都接得上 → 照舊兩種都留著；只有一種接得上 → 留那一種（照常的已經寫成字就先成它）；
      // 都接不上 → 另一種已經寫成字、照常的還沒、而且另一種最多只丟掉照常的頭一筆，才成那一個字，不然照常的
      let both = false;
      if (this.rival()) {
        const tab = this.matchTable(), keys = [...tab.keys()], live = (x) => keys.some(k => k.startsWith(x)), m = this.buf.join(''), r = this.rival().join('');
        const mc = live(m + code), rc = live(r + code);
        if (mc && rc) both = true;
        else if (rc && !tab.has(m)) this.takeRival();
        else if (mc) this.dropRival();
        // 「最多丟一筆」：另一種讀法丟掉的筆越多，越不像是人要寫的。二維的字表有兩三筆的短字（干十人），殘筆最後一橫＋「本」的頭兩筆會被讀成「干」，
        // 丟掉照常讀法前面兩筆；這時照舊散掉另一種、讓照常的接著擱下一筆（v0.13.20 帶筆的規矩照舊救得回「本」），不然「本」永遠寫不成（§2.53）
        else if (tab.has(r) && !tab.has(m) && this.fork.from <= 1) this.takeRival();
        else this.dropRival();   // 照常的那一種已經寫成字（例如還接得成更長的字、在等）：照提筆成字，先成它（寫錯一筆的「月」接著寫下一個字，不會被另一種讀法搶走）
      }
      // 剛好寫成一個字、這一筆又接不下去：提筆成字，這一筆是下一個字的第一筆（v0.13.4，網站試寫同一個規矩；原本要停一下才成字，接著寫就丟了）
      // v0.13.17 `now`：這個字還接得成更長的字（王 → 玉）時，故事、入門的 extWait 會擋住成字，這一筆接上去整個字就散了（手慢的人寫完「王」接著寫，「王」永遠成不了，§2.49）
      if (!both && this.dim >= 2 && this.buf.length) { const t = this.matchTable(), b = this.buf.join(''); if (t.has(b) && ![...t.keys()].some(k => k.length > b.length && k.startsWith(b + code))) this.tryCommit(true, true); }
      // v0.13.4 故事、入門寫錯寬容（R.DIFF 的 mercy，使用者選乙）：寫到一半的筆還接得成字、新的這一筆接不上，這一筆先擱著（fork，還是虛影）、
      // 看下一筆：接得上前面的 → 擱著的那一筆是寫錯，散掉，前面寫對的留著；跟擱著的那一筆接得成字 → 是要寫別的字，前面的散掉、從擱著的那一筆接著寫。
      // 寫錯、換字都不吞筆
      if (!both && this.dim >= 2 && pe && this.D().mercy && this.buf.length) {
        const keys = [...this.matchTable().keys()], b = this.buf.join(''), live = (x) => keys.some(k => k.startsWith(x));
        // 前面最後幾筆＋擱著的＋這一筆接得成字的開頭，取最長的（v0.13.20）
        const carry = (f) => { for (let i = this.buf.length - 1; i >= 0; i--) if (live(b.slice(b.length - i) + f.code + code)) return i; return -1; };
        if (!keys.includes(b) && live(b)) {
          if (live(b + code)) {
            // v0.13.21 接得上前面的、可是擱著的那一筆也跟這一筆接得成字的開頭：分不出是寫錯一筆還是換字，兩種都留著，等下一筆
            // （殘下一撇再寫「方」：點擱著，橫來了「撇橫」「點橫」都接得上；以前點當寫錯散掉，「方」寫不成、寫到最後一撇又殘下一撇，§2.53）
            if (this.fork) { const j = carry(this.fork); if (j >= 0 && this.pend.length === this.buf.length) { this.fork.from = this.buf.length - j; this.fork.at = this.buf.length; } else this.dropRival(); }
          }
          else if (!this.fork) { this.fork = { code, pe }; this.bufT = P.gap + 0.15 * this.boon('心正'); this.bufWait = 0; this.emit('buf'); return; }   // 擱著的時候兩邊都還活著：停筆計時重算（下一筆一定會決定往哪接，不會一直掛著）
          else {
            // 跟擱著的那一筆接得成字 → 換字。v0.13.20 擱著的那一筆也可能是新字的第二筆：前面最後幾筆＋擱著的＋這一筆接得成字的開頭，那幾筆跟著帶過去（取最長的）。
            // 殘下一橫一豎（「木」的開頭）再寫「斤」：頭一撇被「木」接走、第二撇擱著，以前下一筆一來全散、又殘下一橫一豎，「斤」永遠寫不成（§2.52）
            const f = this.fork, j = carry(f);
            if (j >= 0) { const keep = Math.min(j, this.pend.length); this.scatter(this.pend.splice(0, this.pend.length - keep)); this.buf = this.buf.slice(this.buf.length - j).concat([f.code]); this.pend.push(f.pe); this.fork = null; }
            else { this.scatter(this.pend.splice(0).concat([f.pe])); this.buf = []; this.fork = null; }
          }
        }
      }
      this.buf.push(code); if (pe) this.pend.push(pe);
      if (this.buf.length > P.bufMax) {
        this.buf.shift(); if (this.pend.length > this.buf.length) this.scatter(this.pend.splice(0, this.pend.length - this.buf.length));
        if (this.rival()) { if (this.fork.from > 0) { this.fork.from--; this.fork.at--; } else this.dropRival(); }   // 另一種讀法的第一筆被擠掉了就不算
      }
      this.bufT = P.gap + 0.15 * this.boon('心正'); this.bufWait = 0;
      for (const c of this.candidates()) if (c.k > this.tried) this.tried = c.k;
      this.tryCommit(false);
      this.emit('buf');
    }

    // ---------- 提筆：成字與正字 ----------
    // 寫得出的字有兩種：已識的招字（二維），與眼前敵身上的字（二維的錯字、三維的敵）。寫出敵身上的字，就「正」了它。
    matchTable() {
      const m = new Map(), add = (seq, k, v) => { if (!m.has(seq)) m.set(seq, { spell: null, foes: [], ch: null }); const o = m.get(seq); if (k === 'spell') o.spell = v; else if (k === 'char') o.ch = o.ch || v; else o.foes.push(v); };
      if (this.dim === 2) {
        for (const c of this.run.learned) add(R.SEQ[c], 'spell', c);
        const p = this.p;
        for (const e of this.foes) if (!e.ally && e.live && e.spawnT <= 0 && e.d.dim === 2 && R.SEQ[e.t] && U.dist(e.x, e.y, p.x, p.y) <= R.MATCH_R) add(R.SEQ[e.t], 'foe', e);
      } else if (this.dim >= 3) for (const e of SPACE.targets(this)) add(e.seq, 'foe', e);
      // v0.13.4 這一關字表裡的字：寫成了，寫過的筆就落實（不一定有敵帶著它、也不一定是招）
      if (this.dim >= 2) for (const c of this.levelChars()) add(R.SEQ[c], 'char', c);
      return m;
    }
    // 某個敵身上的字，目前的筆跡寫到第幾筆了（畫在敵頭上的筆順提示用）
    hintK(e) {
      if (this.dim === 1) return this.line && e === this.line.target ? this.line.k : 0;
      const b = this.buf.join(''), s = e.seq || R.SEQ[e.t] || '';
      for (let i = Math.min(b.length, s.length); i > 0; i--) if (b.endsWith(s.slice(0, i))) return i;
      return 0;
    }
    candidates() {   // 給筆跡欄：寫得出的字裡，哪些跟目前的筆跡對得上、寫到第幾筆
      if (this.dim === 0) return PROLOGUE.candidates(this);
      if (this.dim === 1) return LINE.candidates(this);
      const out = [], b = this.buf.join(''), seen = new Set();
      for (const [seq, o] of this.matchTable()) {
        let k = 0;
        for (let i = Math.min(b.length, seq.length); i > 0; i--) if (b.endsWith(seq.slice(0, i))) { k = i; break; }
        const ch = o.spell || (o.foes[0] && o.foes[0].t) || o.ch;
        if (seen.has(ch)) continue; seen.add(ch);
        out.push({ ch, seq, k, spell: !!o.spell, foe: o.foes.length > 0 });
      }
      return out;
    }
    tryCommit(final, now) {   // now：下一筆已經寫下、確定接不成更長的字，不再等 extWait（v0.13.17）
      if (!this.buf.length || this.dim <= 1) return;
      const table = this.matchTable(), keys = [...table.keys()];
      // v0.13.21 兩種讀法都還活著（§2.53）：死了的那一種先收掉；停了筆、另一種寫成了字而照常的還沒，
      // 跟「寫好的字還接得成更長的字」一樣，手慢的難度多等 extWait 個空檔再改照另一種成字（手慢的人寫到一半停一下，不會被另一種搶先）
      if (this.rival()) {
        const lv = (x) => keys.some(k => k.startsWith(x)), m = this.buf.join(''), r = this.rival().join('');
        if (!lv(r)) this.dropRival();
        else if (!lv(m)) this.takeRival();
        else if (final && table.has(r) && !table.has(m)) {
          const ext = (this.D().extWait || 0) * P.gap;
          if (!now && (this.bufWait || 0) < ext - 1e-6) { this.bufWait = (this.bufWait || 0) + P.gap; this.bufT = P.gap; return; }
          this.takeRival();
        }
      }
      // v0.13.4 再也接不成字的筆先散掉：最前面那幾筆，後面怎麼寫都成不了這一關的哪一個字
      let i0 = 0; const b0 = this.buf.join('');
      while (i0 < b0.length && !keys.some(k => k.startsWith(b0.slice(i0)))) i0++;
      if (i0 > 0) { this.scatter(this.pend.splice(0, Math.min(i0, this.pend.length))); this.buf.splice(0, i0); if (!this.buf.length) { if (this.fork) { this.scatter([this.fork.pe]); this.fork = null; } this.bufT = 0; this.tried = 0; this.emit('buf'); return; } }
      const b = this.buf.join('');
      let best = null, alive = false;
      for (let i = 0; i < b.length && !best; i++) if (table.has(b.slice(i))) best = b.slice(i);
      // 還在寫的字：只看不短於 best 的字尾（寫完「三」，後兩筆不算「王」的開頭）
      for (let i = 0; i <= b.length - (best ? best.length : 1) && !alive; i++) {
        const suf = b.slice(i);
        for (const k of keys) if (k.length > suf.length && k.startsWith(suf)) { alive = true; break; }
      }
      if (!final && alive) return;
      // 寫到一半停下來想：還沒有成字、但寫下去還成得了字，就再等（最多 P.hold 息），不把寫了的筆丟掉
      if (final && !best && alive && (this.bufWait || 0) < P.hold + (this.D().extWait || 0) * P.gap) { this.bufWait = (this.bufWait || 0) + P.gap; this.bufT = P.gap; return; }
      // v0.13.4 寫好的字還接得成更長的字（十 → 土）：手慢的難度多等幾個空檔再落實（R.DIFF 的 extWait：故事 2、入門 1），才寫得出長的那個；
      // 通透、爐火純青照舊停一下就成字（接著寫下一個字的人不用等）
      const ext = (this.D().extWait || 0) * P.gap;
      if (final && best && alive && ext > 0 && !now && (this.bufWait || 0) < ext - 1e-6) { this.bufWait = (this.bufWait || 0) + P.gap; this.bufT = P.gap; return; }
      const bo = best && table.get(best), bch = bo && (bo.spell || bo.ch || (bo.foes[0] && bo.foes[0].t));
      if (best && this.cdLeft(bch) > 0) {   // v0.13.13 這個字的條還沒跑完：寫成的幾筆散掉，指著字帖那一格說
        this.scatter(this.pend.splice(0));
        this.emit('toast', { s: '「' + bch + '」還沒回來，等那一格的條跑完', k: 'red', at: { bar: 'cb', ch: bch } }); SFX.fizzle();
      } else if (best) {
        const o = table.get(best), n = Math.min(best.length, this.pend.length);
        const used = this.pend.splice(this.pend.length - n, n);
        this.scatter(this.pend.splice(0));
        const p = this.p, d = (e) => (e.z !== undefined && this.dim >= 3 ? Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z, (e.w || 0) - (p.w || 0)) : U.dist(e.x, e.y, p.x, p.y));
        const foes = o.foes.slice().sort((a, c) => d(a) - d(c));
        this.solidify(used);   // 先落實：這幾筆在原處各打一次
        const tg = foes.find(e => e.live && !e.doomed);
        if (tg) this.zheng(tg);
        if (o.spell) this.cast(o.spell);
        this.cdStart(bch);   // 落實、正字、出招都算完了才起跑：斃了眼前的敵也不會把剛寫的這一條推前
        this.emit('formed', o.ch || o.spell || (foes[0] && foes[0].t));
      } else { this.scatter(this.pend.splice(0)); if (final && this.tried >= 2) this.emit('toast', { s: '不成字', k: 'dim', at: 'you' }); }
      if (this.fork) { this.scatter([this.fork.pe]); this.fork = null; }
      this.buf = []; this.pend = []; this.bufT = 0; this.tried = 0; this.emit('buf');
    }
    // 正字：寫出敵身上的字，那個字就飛過去把它寫正（不耗墨）
    zheng(e) {
      const p = this.p;
      this.run.zheng = (this.run.zheng || 0) + 1;
      if (this.dim >= 3) { SPACE.zheng(this, e); }
      else {
        this.flies.push({ ch: e.t, ax: p.x, ay: p.y, bx: e.x, by: e.y, t: 0, T: 0.18 });
        this.text('正', e.x, e.y - e.r - 0.3, 'gold');
        if (e.merge) FOES.cancelMerge(this, e);
        FOES.interrupt(this, e);
        this.killFoe(e);
      }
      SFX.zheng();
      this.emit('zheng', e.t);
      this.emit('toast', { s: '正字 · ' + e.t, k: 'gold', at: { ev: [e.x, e.y, e.z] } });   // 題字：正了的那一處（v0.13.10）
    }

    // ---------- 成字（二維的招） ----------
    cast(ch) {
      const p = this.p, c = R.CHARS[ch], seq = R.SEQ[ch];
      const free = p.freeT > 0;
      const cost = free ? 0 : R.cost(seq, this.boon('心正'));
      if (p.ink < cost) { this.emit('toast', { s: '墨不足，「' + ch + '」寫不成', k: 'red', at: { bar: 'ink' } }); SFX.fizzle(); return false; }
      p.ink -= cost; p.inkWait = Math.max(p.inkWait, P.inkDelay * 0.5);
      if (free) p.freeT = 0;
      else if (this.boon('一氣呵成') && cost > 0) p.freeT = 3;
      this.run.casts++;
      if (this.run.seen.indexOf(ch) < 0) this.run.seen.push(ch);
      this.blooms.push({ ch, x: p.x, y: p.y, t: 0, life: 0.9 });
      FX[c.fx].call(this, c, ch);
      SFX.cast(seq.length);
      this.emit('cast', ch);
      return true;
    }

    // ---------- 閃 ----------
    dash() {
      const p = this.p; if (!p || this.dim === 0 || p.dashCd > 0 || p.leap || p.rush || p.flatT > 0) return;
      const [ix, iy] = this.inputDir();
      if (this.dim === 1) { const dx = ix || -this.line.face; p.dashDir = [Math.sign(dx), 0, 0]; }
      else if (this.dim >= 3) { const iz = this.inputDepth(), iw = this.inputW(); const n = ix || iy || iz || iw ? (() => { const l = Math.hypot(ix, iy, iz, iw); return [ix / l, iy / l, iz / l, iw / l]; })() : [0, 0, -1, 0]; p.dashDir = n; }
      else { const d = ix || iy ? U.norm(ix, iy) : [p.fx, p.fy]; p.dashDir = [d[0], d[1], 0]; }
      p.dashT = P.dashT; p.iframe = Math.max(p.iframe, P.dashIframe);
      p.dashCd = P.dashCd * (this.boon('飛白') ? 0.7 : 1);
      if (this.boon('飛白') && this.dim === 2) p.trail = { ax: p.x, ay: p.y };
      SFX.dash();
    }

    // ---------- 傷 ----------
    hitFoe(e, dmg, o) {
      if (!e.live || e.ally || e.spawnT > 0) return;
      o = o || {};
      if (o.big && e.d.dim >= 2) dmg *= o.big;
      // 塗露出來時傷加倍（R.EXPOSED）：三維是字盾全破，二維是甩墨前泛紅蓄勢的那一下。一露出來就飄一次「倍」
      if (e.d.dim === 3 && (e.shields ? !e.shields.length : e.flingT > 0)) { dmg *= R.EXPOSED; if (!(e.dblAt > this.t - 1.5)) { e.dblAt = this.t; this.text('倍', e.x, e.y - e.r - 0.3, 'gold', e.z); } }
      e.hp -= dmg; e.flash = 0.12;
      if (e.merge) FOES.cancelMerge(this, e);
      const boss = e.d.dim === 3;
      if (o.stagger && e.st === 'wind' && !boss) { FOES.interrupt(this, e); e.st = 'rest'; e.stT = 0.6; this.text('斷', e.x, e.y - e.r - 0.2); }
      if (o.slow) e.slowT = Math.max(e.slowT, o.slow);
      if (o.stun) e.stunT = Math.max(e.stunT, boss ? 0.2 : o.stun);
      if (o.push || o.pull) {
        let [nx, ny] = o.dir || U.norm(e.x - this.p.x, e.y - this.p.y), k = (boss ? 0.1 : 1) * (o.push || 0) * 8;
        if (o.pull) { const d = U.dist(e.x, e.y, this.p.x, this.p.y); k = -(boss ? 0.1 : 1) * Math.min(o.pull, Math.max(0, d - 1)) * 8; }
        e.kx += nx * k; e.ky += ny * k;
      }
      for (let i = 0; i < 3; i++) this.parts.push({ x: e.x, y: e.y, z: e.z, vx: U.rand(-3, 3), vy: U.rand(-3, 3), t: 0, life: U.rand(0.3, 0.6), s: U.rand(0.06, 0.14), k: 'ink' });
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
        if (this.dim >= 2) this.cdRun(R.CD.kill * this.cdFull());   // 斃敵：每一條往前跑一截（R.CD.kill 條長）
        if (this.dim === 2) for (let n = e.d.ink; n > 0;) { const v = Math.min(3, n); n -= v; this.drops.push({ x: e.x + U.rand(-0.4, 0.4), y: e.y + U.rand(-0.4, 0.4), v, t: 0 }); }
      }
      if (this.dim === 2) FOES.shatter(this, e); else if (this.dim >= 3) SPACE.shatter(this, e);
      SFX.kill(e.d.dim || 0);
      if (e === this.boss) { this.boss = null; this.hz = this.hz.filter(h => h.side !== 'foe'); }
    }
    dropFoe(e) { const i = this.foes.indexOf(e); if (i >= 0) this.foes.splice(i, 1); }
    discHit(x, y, r, dmg, o) { for (const e of this.foes.slice()) if (!e.ally && e.live && U.dist(e.x, e.y, x, y) <= r + e.r) this.hitFoe(e, dmg, Object.assign({}, o)); }
    invuln() { const p = this.p; return p.iframe > 0 || p.noT > 0 || !!p.leap || !!p.rush || !!(this.tutor && this.tutor.safe) || !!(this.dim >= 3 && this.space && this.space.done); }   // 三四維寫完、停那一息蓋印時（v0.13.26）
    hurt(dmg, src) {
      const p = this.p; if (this.state !== 'play' || this.dim === 0 || this.invuln()) return false;
      this.lvHit = true;   // 毫髮無傷：這一關挨過了
      if (this.god()) {   // 無敵格：挨打的樣子照舊（閃紅、晃、被壓扁），命、玉、墨都不扣
        p.hurtT = 0.25; this.shake = Math.max(this.shake, 0.18); SFX.hurt();
        if (src === 'sweep') { p.flatT = 0.6; this.emit('toast', { s: '被壓成一張紙', k: 'red', at: 'you' }); }
        return true;
      }
      dmg *= this.foeMul('dmg');
      if (p.jade > 0) { const a = Math.min(p.jade, dmg); p.jade -= a; dmg -= a; }
      if (dmg > 0 && p.ink > 0 && this.dim >= 2) { const a = Math.min(p.ink, dmg * P.inkArmor); p.ink -= a; dmg -= a; }
      p.hp = U.r4(p.hp - dmg); p.hurtT = 0.25; p.inkWait = P.inkDelay;
      this.shake = Math.max(this.shake, 0.18);
      SFX.hurt();
      if (src === 'sweep') { p.flatT = 0.6; this.emit('toast', { s: '被壓成一張紙', k: 'red', at: 'you' }); }
      if (p.hp <= 0) { p.hp = 0; this.die(); }
      return true;
    }
    text(s, x, y, k, z) { this.texts.push({ s, x, y, z, t: 0, life: 0.9, k: k || '' }); }

    // ---------- 每幀 ----------
    update(dt) {
      if (this.paused) return;
      if (this.state === 'shift') {
        this.shift.t += dt; this.decor(dt);
        if (this.shift.t >= this.shift.T) this.afterShift();
        return;
      }
      if (this.state !== 'play') { if (this.state === 'ascend' || this.state === 'reward' || this.state === 'demoend') this.decor(dt); return; }
      if (this.hitStop > 0) { this.hitStop -= dt; this.decor(dt); return; }
      this.t += dt; this.run.time += dt;
      if (this.tutor) TUTOR.update(this, dt);
      this.tick(dt);
      if (this.dim === 0) PROLOGUE.update(this, dt);
      else if (this.dim === 1) LINE.update(this, dt);
      else if (this.dim >= 3) SPACE.update(this, dt);
      else this.update2D(dt);
      this.decor(dt);
    }
    // 三維共用的計時：筆的空檔、提筆、閃、墨
    tick(dt) {
      const p = this.p;
      p.strokeCd = Math.max(0, p.strokeCd - dt);
      if (p.strokeCd <= 0 && this.queued) { const q = this.queued; this.queued = null; this.stroke(q); }
      if (this.bufT > 0) { this.bufT -= dt; if (this.bufT <= 0) this.tryCommit(true); }
      p.dashCd = Math.max(0, p.dashCd - dt); p.iframe = Math.max(0, p.iframe - dt); p.hurtT = Math.max(0, p.hurtT - dt);
      p.noT = Math.max(0, p.noT - dt); p.flatT = Math.max(0, p.flatT - dt); p.freeT = Math.max(0, p.freeT - dt);
      if (p.jadeT > 0) { p.jadeT -= dt; if (p.jadeT <= 0) p.jade = 0; }
      p.inkWait = Math.max(0, p.inkWait - dt);
      if (this.dim >= 2 && p.inkWait <= 0 && p.ink < p.inkMax) p.ink = Math.min(p.inkMax, p.ink + P.inkRegen * this.D().inkRegen * (1 + 0.3 * this.boon('研墨')) * dt);
      if (this.dim >= 2) this.cdRun(dt);   // 寫過的字：條跑多快看難度（R.DIFF 的 cd）
    }
    update2D(dt) {
      this.move2D(dt);
      if (this.state !== 'play') return;
      this.slowT = Math.max(0, this.slowT - dt);
      const fdt = dt * (this.slowT > 0 ? this.slowK : 1);
      for (const e of this.foes.slice()) if (e.live) FOES.update(this, e, fdt, dt);
      if (this.mob) {
        this.wrapAll();
        // 表裡如一：人走在展開的紙條上，x 不設限，離起點（L/2）走滿兩圈就回到原來那一面
        if (!this.lvMob && Math.abs(this.p.x - R.MOBIUS.L / 2) >= 2 * R.MOBIUS.L) { this.lvMob = true; this.award('表裡如一'); }
      }
      FOES.separate(this);
      this.mergeTick -= dt; if (this.mergeTick <= 0) { this.mergeTick = 0.4; FOES.checkMerges(this); }
      this.updateHazards(fdt);
      this.updateSpells(dt);
      this.updateDrops(dt);
      if (this.state !== 'play') return;
      this.updatePage(dt);
    }
    decor(dt) {
      this.shake = Math.max(0, this.shake - dt);
      for (const m of this.marks) { m.t += dt; if (m.ghost && m.t > 30) { m.ghost = false; m.fall = true; m.t = 0; m.life = 0.5; } }   // 虛筆最多留半分鐘（保險：筆跡被別處清掉時不會一直掛著）
      this.marks = this.marks.filter(m => m.t < m.life);
      for (const b of this.blooms) b.t += dt; this.blooms = this.blooms.filter(b => b.t < b.life);
      for (const f of this.flies) f.t += dt; this.flies = this.flies.filter(f => f.t < f.T + 0.15);
      for (const x of this.parts) { x.t += dt; x.x += x.vx * dt; x.y += x.vy * dt; x.vx *= 0.92; x.vy *= 0.92; } this.parts = this.parts.filter(x => x.t < x.life);
      for (const x of this.texts) x.t += dt; this.texts = this.texts.filter(x => x.t < x.life);
    }

    // 二維：走、躍、衝、閃
    move2D(dt) {
      const p = this.p;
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
        const n = U.norm(ix, iy); vx = n[0] * P.speed; vy = n[1] * P.speed;
      }
      p.x += vx * dt; p.y += vy * dt;
      this.clampBody(p);
      if (p.trail && p.dashT <= 0) {   // 飛白：閃完了，沿路掃一遍
        const T = p.trail; p.trail = null;
        for (const e of this.foes.slice()) if (!e.ally && e.live && U.segDist(e.x, e.y, T.ax, T.ay, p.x, p.y) <= 0.5 + e.r) this.hitFoe(e, 12, {});
        this.marks.push({ code: 'feibai', ax: T.ax, ay: T.ay, bx: p.x, by: p.y, t: 0, life: 1.2, seed: (Math.random() * 1e9) | 0 });
      }
    }
    clampX(x, m) { return this.mob ? x : U.clamp(x, m, R.W - m); }   // 莫比烏斯環沒有左右的邊
    clampBody(b) {
      if (!this.mob) b.x = U.clamp(b.x, b.r, R.W - b.r);   // 莫比烏斯環沒有左右的邊
      b.y = U.clamp(b.y, b.r, R.H - b.r);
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

    // ---------- 二維：敵的墨（蓄勢、墨池、飛墨、降維） ----------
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
          if ((!this.mob && (h.x < -1 || h.x > R.W + 1)) || h.y < -1 || h.y > R.H + 1 || h.range <= 0) h.dead = true;
          if (!h.dead && !(h.vol && h.vol.hit) && U.dist(h.x, h.y, p.x, p.y) <= h.r + p.r && this.hurt(h.dmg, 'blob')) { h.dead = true; if (h.vol) h.vol.hit = true; }   // 同一次甩的墨最多中一團（v0.13.19）
        } else if (h.kind === 'sweep') {
          h.pos += h.speed * dt;
          const along = h.axis === 'h' ? p.x : p.y, across = h.axis === 'h' ? p.y : p.x;
          const inGap = along >= h.gap[0] && along <= h.gap[1];
          if (!h.hit.has('p') && Math.abs(across - h.pos) < 0.35 + p.r && !inGap) { if (this.hurt(h.dmg, 'sweep')) h.hit.add('p'); }
          if (h.pos > (h.axis === 'h' ? R.H : h.end || R.W) + 0.5) { h.dead = true; if (h.cost && !h.hit.has('p')) this.sweepFade(h); }
        }
        if (h.life !== undefined && h.kind !== 'sweep' && h.kind !== 'blob' && h.t >= h.life) h.dead = true;
      }
      this.hz = this.hz.filter(h => !h.dead);
    }

    // v0.13.19 塗白掃一遍：降維那一掃沒打到人（躲進缺口、或閃過去），掃過整條紙的墨是從它身上來的，它自己淡一層（R.FOES['塗'].sweepCost）。
    // 最少留 1：最後一下留給人。死在莫比烏斯環上的不是挨得比較重（每息掉的命跟活下來的一樣），是仗拖得太長（docs/SPEC.md §2.51）
    sweepFade(h) {
      const b = h.by; if (!b || !b.live || b !== this.boss || this.state !== 'play' || b.hp <= 1) return;
      b.hp = Math.max(1, U.r4(b.hp - b.hpMax * h.cost)); b.flash = 0.25;
      this.text('淡', b.x, b.y - b.r - 0.3, 'gold');
      if (!b.fadeTold) { b.fadeTold = true; this.emit('toast', { s: '白掃一遍：塗自己淡了一層', k: 'gold', at: { ev: [b.x, b.y] } }); }
    }

    // ---------- 二維：人放出去的東西（飛墨、土牆、分身、火）與延時 ----------
    updateSpells(dt) {
      for (const s of this.sp) {
        s.t = (s.t || 0) + dt;
        if (s.kind === 'timer') { if (s.t >= s.T) s.dead = true; continue; }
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
          if (s.range <= 0 || (!this.mob && (s.x < -1 || s.x > R.W + 1)) || s.y < -1 || s.y > R.H + 1) s.dead = true;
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

    // ---------- 莫比烏斯環 ----------
    // 環剪開是一條 L × H 的紙條，(x, y) 與 (x + L, H − y) 是同一點。人走在「展開」的紙條上（x 不設限）；
    // 別的東西一律記在離人最近的那一份上：離人超過半圈，就換到另一份——平移一圈、上下翻過來（字也跟著倒過來）。
    wrapAll() {
      const L = R.MOBIUS.L, half = L / 2 + 0.5, px = this.p.x;
      const flipY = (o) => {
        if (o.y !== undefined) o.y = R.H - o.y;
        for (const k of ['vy', 'ky']) if (o[k] !== undefined) o[k] = -o[k];
        for (const k of ['u', 'lv']) if (o[k]) o[k] = [o[k][0], -o[k][1]];
        o.flip = !o.flip;
      };
      const wrap = (o) => {
        const cx = o.ax !== undefined && o.x === undefined ? (o.ax + o.bx) / 2 : o.x;
        if (cx === undefined) return;
        const k = cx - px > half ? -1 : cx - px < -half ? 1 : 0; if (!k) return;
        if (o.x !== undefined) o.x += k * L;
        if (o.ax !== undefined) { o.ax += k * L; o.bx += k * L; o.ay = R.H - o.ay; o.by = R.H - o.by; }
        flipY(o);
      };
      for (const e of this.foes) wrap(e);
      for (const h of this.hz) if (h.kind !== 'sweep') wrap(h);
      for (const x of this.sp) if (x.kind !== 'timer') wrap(x);
      for (const d of this.drops) wrap(d);
    }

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

  // ---------- 字的招式（二維） ----------
  const near = (g, range) => g.hostiles().filter(e => e.spawnT <= 0 && U.dist(e.x, e.y, g.p.x, g.p.y) <= range).sort((a, b) => U.dist(a.x, a.y, g.p.x, g.p.y) - U.dist(b.x, b.y, g.p.x, g.p.y));
  const FX = {
    decoy(c, ch) {
      const p = this.p;
      for (const s of this.sp) if (s.kind === 'decoy') s.T = 0;   // 同時只有一個分身
      this.sp.push({ kind: 'decoy', ch, x: p.x, y: p.y, r: c.r, hp: c.hp, T: c.t, dmg: c.dmg, t: 0 });
    },
    ring(c) {
      const p = this.p;
      this.discHit(p.x, p.y, c.r, c.dmg, { push: c.push });
      this.marks.push({ code: 'ring', x: p.x, y: p.y, r: c.r, t: 0, life: 0.7, seed: 4 });
      this.shake = Math.max(this.shake, 0.2);
    },
    box(c) {   // 口：四面圍起來
      const p = this.p, h = c.half, x0 = this.clampX(p.x - h, 0), x1 = this.clampX(p.x + h, 0), y0 = U.clamp(p.y - h, 0, R.H), y1 = U.clamp(p.y + h, 0, R.H);
      for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) this.sp.push({ kind: 'wall', look: 'box', ax, ay, bx, by, T: c.t, stun: 1.2, dmg: 8, t: 0 });
      for (const e of this.foes) if (!e.ally) for (const s of this.sp) if (s.kind === 'wall') this.pushOut(e, s);
    },
    pierce(c) {   // 寸：最近的一個
      const e = near(this, c.range)[0];
      if (!e) { this.emit('toast', { s: '寸 · 近處無敵', k: 'dim', at: 'you' }); return; }
      this.marks.push({ code: 'feibai', ax: this.p.x, ay: this.p.y, bx: e.x, by: e.y, t: 0, life: 0.6, seed: e.id });
      this.hitFoe(e, c.dmg, { stagger: 1 }); this.hitStop = 0.05;
    },
    ink(c) { const p = this.p; p.ink = Math.min(p.inkMax, p.ink + c.n); this.text('墨 +' + c.n, p.x, p.y - 0.8); },
    pull(c) {   // 合（v0.9 以前是于）：拉到身邊
      const p = this.p;
      for (const e of this.foes) if (!e.ally && e.live && e.spawnT <= 0 && U.dist(e.x, e.y, p.x, p.y) <= c.r + e.r) {
        const d = U.dist(e.x, e.y, p.x, p.y), [nx, ny] = U.norm(p.x - e.x, p.y - e.y), k = Math.max(0, d - 1.3) * 8 * (e.d.dim === 3 ? 0.1 : 1);
        e.kx += nx * k; e.ky += ny * k; e.stunT = Math.max(e.stunT, e.d.dim === 3 ? 0.2 : c.stun); FOES.interrupt(this, e);
      }
      this.marks.push({ code: 'ring', x: p.x, y: p.y, r: c.r, t: 0, life: 0.6, seed: 13, soft: true });
    },
    waves(c) {
      const p = this.p, [fx, fy] = [p.fx, p.fy], px = -fy, py = fx;
      for (const o of [-0.9, 0, 0.9]) this.sp.push({ kind: 'shot', look: 'H', x: p.x + px * o + fx * 0.6, y: p.y + py * o + fy * 0.6, vx: fx * c.speed, vy: fy * c.speed, spd: c.speed, range: c.range, half: 0.5, w: 0.5, dmg: c.dmg, hit: new Set() });
    },
    wall(c) {
      const p = this.p, [fx, fy] = [p.fx, p.fy], px = -fy, py = fx, cx = p.x + fx * 1.6, cy = p.y + fy * 1.6, h = c.len / 2;
      this.sp.push({ kind: 'wall', ax: this.clampX(cx - px * h, 0), ay: U.clamp(cy - py * h, 0, R.H), bx: this.clampX(cx + px * h, 0), by: U.clamp(cy + py * h, 0, R.H), T: c.t, stun: 1.5, dmg: c.dmg, t: 0 });
      for (const e of this.foes) if (!e.ally) for (const s of this.sp) if (s.kind === 'wall') this.pushOut(e, s);
    },
    leap(c) {
      const p = this.p, bx = this.clampX(p.x + p.fx * c.dist, p.r), by = U.clamp(p.y + p.fy * c.dist, p.r, R.H - p.r);
      p.leap = { t: 0, T: 0.35, ax: p.x, ay: p.y, bx, by, r: c.r, dmg: c.dmg };
    },
    smash(c) {
      const p = this.p, x = p.x + p.fx * c.reach, y = p.y + p.fy * c.reach;
      this.discHit(x, y, c.r, c.dmg, { stun: c.stun });
      this.marks.push({ code: 'D', x, y, fx: p.fx, fy: p.fy, r: c.r, t: 0, life: 1.4, seed: 5 });
      this.shake = Math.max(this.shake, 0.25); this.hitStop = 0.05;
    },
    slowtime(c, ch) { this.slowT = c.t; this.slowK = c.k; this.emit('toast', { s: ch + ' · 敵慢了', k: 'dim', at: 'you' }); },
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
    bolt(c, ch) {
      const ts = near(this, c.range).slice(0, c.n);
      for (const e of ts) { this.marks.push({ code: 'S', pts: [[e.x, -0.5], [e.x, e.y]], t: 0, life: 1.0, seed: e.id, big: 1.3 }); this.hitFoe(e, c.dmg, {}); }
      if (!ts.length) this.emit('toast', { s: ch + ' · 近處無敵', k: 'dim', at: 'you' });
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
      const ts = near(this, c.range).filter(e => e.d.dim === 2);
      if (ts.length) {
        const e = ts[0]; FOES.interrupt(this, e); if (e.merge) FOES.cancelMerge(this, e);
        e.ally = true; e.allyT = c.t; e.st = 'idle'; e.stT = 0; e.cd = 0.5; e.hp = e.hpMax;
        this.text('正', e.x, e.y - e.r - 0.3, 'gold'); this.emit('toast', { s: '文 · ' + e.t + ' 替你打', k: 'gold', at: { ev: [e.x, e.y] } });
      } else {
        for (const e of this.foes) if (!e.ally && e.live && e.d.dim < 2 && U.dist(e.x, e.y, p.x, p.y) <= c.r + e.r) { e.stunT = Math.max(e.stunT, c.stun); FOES.interrupt(this, e); }
        this.marks.push({ code: 'ring', x: p.x, y: p.y, r: c.r, t: 0, life: 0.6, seed: 7, soft: true });
      }
    },
    negate(c) { this.p.noT = Math.max(this.p.noT, c.t); },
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
      const p = this.p, bx = this.clampX(p.x + p.fx * c.dist, p.r), by = U.clamp(p.y + p.fy * c.dist, p.r, R.H - p.r);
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
    calm(c, ch) {
      const p = this.p, n = this.hz.filter(h => h.side !== 'ally').length;
      for (const h of this.hz) if (h.side !== 'ally' && h.kind !== 'sweep') h.dead = true;
      for (const e of this.foes) FOES.interrupt(this, e);
      this.hz = this.hz.filter(h => !h.dead);
      if (c.n) { p.hp = Math.min(p.hpMax, p.hp + c.n); this.text('+' + c.n, p.x, p.y - 0.8, 'green'); }
      this.emit('toast', { s: ch + ' · 抹掉 ' + n + ' 處墨', k: 'dim', at: { ev: [p.x, p.y] } });
    },
    jade(c) { const p = this.p; p.jade = c.n; p.jadeT = c.t; },
  };

  window.Game = Game;
  window.FX = FX;
  window.ZHAN_INPUT = { strokeFromDir, strokeFromKey, strokePts, polyDist };
})();
