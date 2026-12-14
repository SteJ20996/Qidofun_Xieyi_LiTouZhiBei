// hand.js —— 觸控板寫字（v0.14）：在觸控板、滑鼠、繪圖筆上寫一筆，認出來就等於按了那一鍵
// 使用者：「玩家在電腦連接的觸控板上寫筆畫，也能正確識別出筆畫樣貌並等同於按鍵攻擊？」看過試寫頁以後：「可以，加進遊戲吧」「算作平行的模式」——
// 跟按鍵平行的一種寫法：選了觸控板，數字鍵照樣能寫；成就、最遠、存檔照舊算，不另記一份。觸控螢幕（手機、平板）不開，那邊有筆盤（touch.js）。
// 兩種寫法：
//   按著寫（press）：按住觸控板（滑鼠左鍵、繪圖筆）拖著寫，放開就收；「停筆就收」開著時，按著停一下也收、接著動就是下一筆。點一下是「點」。
//     三維、四維原本左鍵拖是偷看（v0.9.5），按著寫時改用右鍵拖。
//   滑著寫（slide）：點一下畫面鎖住游標（Pointer Lock），之後手指滑一下就是一筆、停一下就收；點一下觸控板是「點」。Esc 放開游標並暫停。
//     開了面板、暫停、換關時這裡自己放開游標，回到能寫的時候（剛按過鍵、點過的那一刻）再鎖回去；使用者自己按 Esc 放開的，等他點一下畫面才鎖。
// 寫的面三種：遊戲畫面（#world）、觸控板寫字面板的格子（#hand-pad：試寫、認我的手）、習字的米字格（#prac-vis）。
// 辨識在 gesture.js：遊戲畫面只在這一關開的筆裡挑；教程、序章、一維面前那個字的下一筆、習字該寫的那一筆偏向它（BIAS.guide），
// 二維起寫到一半的字的下一筆也偏一點（BIAS.cont：玩家可能是要另起一個字）。認不出的筆不出（不等於按錯鍵），第一次跳一張小紙籤。
// 設定與「認我的手」的樣本存在 xieyi.zhan.hand：只在這台電腦、這個瀏覽器（觸控板與滑鼠寫起來不一樣），不跟存檔匯出。
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEY = 'xieyi.zhan.hand';
  const MODES = ['key', 'press', 'slide'];
  const TAP_MS = 350;       // 按下到放開這麼快、又幾乎沒動，就是點了一下
  const TAP_MOVE = 8;       // 滑著寫：按著的時候手指動了這麼多點以內，還算點了一下
  const MIN_LEN = 6;        // 比這短的不算一筆（手指的抖）
  const PER = 4;            // 認我的手：一種寫法、一筆最多記幾個樣子（多了丟最舊的）
  const ESC_MS = 320;       // 使用者按 Esc 放開游標以後這麼久之內的 Esc 不再算（有的瀏覽器放開游標以後還把那一下 Esc 送給網頁）
  const LOCK_GAP = 300;     // 兩次要求鎖游標至少隔多久（連點兩下只要一次）
  const GAP = [100, 320];   // 停多久算寫完（毫秒）的範圍
  const BIAS = { guide: 8, cont: 4 };   // 偏向該寫的那一筆幾度：教程、序章、一維、習字；二維起寫到一半的字
  const FADE = { ok: 260, no: 720, keep: 120 };   // 筆跡淡掉要多久；少動時不淡、停 keep 就收
  const INK = '180,57,42', GREY = '111,101,83', HALO = '246,239,223';
  // 每一筆怎麼寫（中文；英文、日文、越南文照 R.STROKES 的 how、howJa、howVi）
  const HOW = {
    H: '由左往右，平平寫過去（微微往右上）。', S: '由上往下，直直寫下來。', P: '由右上往左下，越寫越輕，甩出去。',
    D: '點一下就是點；或短短往右下一按就收。', N: '由左上往右下，越寫越重，平平送出去。', T: '由左下往右上，短而快地挑上去。',
    G: '先豎下來，到底往左上一挑。', Z: '先橫，到右邊折下來成豎。', J: '先橫、折下來，到底再往左上一鉤。',
    W: '先短短一橫，折回來往左下撇出去。', U: '先豎下來，圓圓轉往右，到頭往上一鉤。', X: '先往左下撇，折回來往右上提。', L: '先豎下來，到底折往右。',
  };
  const S = { mode: 'key', gap: 160, idle: true, tap: true, refs: { press: [], slide: [] }, mine: { press: [], slide: [] } };
  const MODEL = { press: null, slide: null };
  const SURF = {};
  let A = null;   // ui.js 給的（init）
  let cur = null, press = null, idleT = 0, tapDown = null, lastTap = null, tapDrag = 0, vpos = [0, 0];
  let lockSf = null, lockAsk = -1e9, lockVia = '', lockErrs = 0, lockMsg = '', lockAuto = false, unlockAt = 0, selfOff = false, userOffAt = -1e9;
  let relock = false, relockT = 0, wasCan = false;
  const trails = [];
  let cv = null, ctx = null, dpr = 1, raf = 0;
  const T = (zh, en, ja, vi) => EN.tr(zh, en, ja, vi);
  const off = () => !!(window.TOUCH && TOUCH.on);   // 觸控螢幕：不開（筆盤）
  const H = {
    get on() { return !off() && S.mode !== 'key'; },
    get mode() { return off() ? 'key' : S.mode; },
    get S() { return S; },
    get locked() { return lockSf; },
    last: null,   // 最後一筆（測試、回饋用）：{ code, rec, src, sf, tap }
    tapDrag: () => tapDrag,
  };
  window.HAND = H;
  // 這一面現在照哪一種寫（'' 就是不寫）：觸控螢幕不寫；選了按鍵時，只有觸控板寫字面板的格子照「按著寫」試
  const modeOf = (sf) => (off() || !sf ? '' : S.mode !== 'key' ? S.mode : sf.name === 'pad' ? 'press' : '');

  // ---------- 設定與樣本 ----------
  const okSample = (s) => s && typeof s.c === 'string' && GESTURE.TPL[s.c] && Array.isArray(s.a) && s.a.length === GESTURE.N && s.a.every(v => Number.isFinite(v));
  function load() {
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { o = null; }
    if (o && typeof o === 'object') {
      if (MODES.indexOf(o.mode) >= 0) S.mode = o.mode;
      if (typeof o.gap === 'number' && o.gap >= GAP[0] && o.gap <= GAP[1]) S.gap = Math.round(o.gap);
      if (typeof o.idle === 'boolean') S.idle = o.idle;
      if (typeof o.tap === 'boolean') S.tap = o.tap;
      for (const m of ['press', 'slide']) {
        if (o.refs && Array.isArray(o.refs[m])) S.refs[m] = o.refs[m].filter(v => typeof v === 'number' && v > 0 && v < 6000).slice(-20);
        if (o.mine && Array.isArray(o.mine[m])) S.mine[m] = o.mine[m].filter(okSample).slice(-R.STROKE_ALL.length * PER);
      }
    }
    remodel('press'); remodel('slide');
  }
  let saveT = 0;
  function save() { clearTimeout(saveT); saveT = 0; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 存不了：這一回照樣用 */ } }
  function saveSoon() { if (!saveT) saveT = setTimeout(save, 800); }
  function remodel(m) { MODEL[m] = S.mine[m].length ? GESTURE.model(S.mine[m]) : null; }
  function addSample(m, s) {
    const a = S.mine[m]; a.push(s);
    const same = a.filter(x => x.c === s.c);
    while (same.length > PER) a.splice(a.indexOf(same.shift()), 1);
    remodel(m); save();
  }
  const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  // 最近幾筆（不算點）長度的中位數：分點與捺用。按著寫的游標走多遠跟畫面大小有關，滑著寫的照手指動多少
  function refOf(src) {
    const a = S.refs[src] || [];
    if (a.length >= 3) return U.clamp(median(a.slice(-9)), 30, 6000);
    return src === 'press' ? 120 : 140;
  }
  const modeName = (m) => m === 'press' ? T('按著寫', 'Press & drag', '押して書く', 'Nhấn rồi kéo') : m === 'slide' ? T('滑著寫', 'Glide', 'なぞって書く', 'Lướt') : T('按鍵', 'Keys', 'キー', 'Phím');
  H.modeName = modeName;
  const howOf = (c) => { const s = R.STROKES[c]; return T(HOW[c], s.how, s.howJa, s.howVi); };
  function set(k, v) {
    if (k === 'mode') {
      if (MODES.indexOf(v) < 0 || v === S.mode) return;
      cancel(); release(); relock = false; tapDrag = 0; lockMsg = ''; lockErrs = 0;
      if (PAD.cal && PAD.cal.run) { PAD.cal.run = false; PAD.cal.msg = T('換了寫法：按著寫與滑著寫分開記，按「開始」照新的寫法寫一輪。', 'Writing mode changed: press and glide are kept separately. Press Start for a round in the new mode.', '書き方を変えた：「押して書く」と「なぞって書く」は別々に覚える。「始める」で新しい書き方を一周。', 'Đã đổi cách viết: "Nhấn rồi kéo" và "Lướt" được nhớ riêng. Bấm Bắt đầu để viết một vòng theo cách mới.'); }
      PAD.fix = null;
      S.mode = v;
    } else if (k === 'gap') S.gap = U.clamp(Math.round(+v || 160), GAP[0], GAP[1]);
    else if (k === 'idle') S.idle = !!v;
    else if (k === 'tap') { S.tap = !!v; tapDrag = 0; }
    else return;
    save(); sync(); renderPanel(); if (A && A.changed) A.changed();
  }
  H.set = set;

  // ---------- 寫的面 ----------
  // el：收 pointer 事件、滑著寫時鎖游標的元素；can()：現在能不能寫；ctx()：辨識的 only、prefer、bias；
  // put(code, st)：寫成一筆（code 是 null 就是沒認出）；box()：滑著寫的筆跡畫在哪一塊（畫面座標）；w：按著寫的筆跡多粗
  function surface(name, def) {
    const sf = Object.assign({ name, w: 6 }, def); SURF[name] = sf;
    const el = sf.el;
    el.addEventListener('pointerdown', (e) => down(sf, e));
    el.addEventListener('pointermove', (e) => move(sf, e));
    el.addEventListener('pointerup', (e) => up(sf, e, false));
    el.addEventListener('pointercancel', (e) => up(sf, e, true));
    return sf;
  }
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  function pt(e) { const q = ROT.pt(e.clientX, e.clientY); return [q.x, q.y, performance.now()]; }
  function down(sf, e) {
    const m = modeOf(sf);
    if (!m || !sf.can()) return;
    if (window.SFX) SFX.init();
    if (m === 'slide') {
      if (e.pointerType === 'touch') return;   // 觸控螢幕的筆電：滑著寫沒有意思，手指按住拖照遊戲原本的（不寫）
      if (lockSf !== sf.name) { if (e.button === 0) { stop(e); lockOn(sf.name, false); } return; }   // 第一下只鎖游標、不寫
      if (e.button !== 0) return;
      stop(e);
      if (cur) finish('tap');   // 寫到一半點了一下：先收掉那一筆
      tapDown = { t: performance.now(), moved: 0, sf: sf.name };
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;   // 右鍵、中鍵：不寫（三維、四維右鍵拖是偷看）
    stop(e);
    try { sf.el.setPointerCapture(e.pointerId); } catch (err) { /* 有的瀏覽器不給 */ }
    press = { id: e.pointerId, sf: sf.name };
    begin(sf.name, 'press', pt(e), true);
  }
  function move(sf, e) {
    if (!press || press.id !== e.pointerId || press.sf !== sf.name || modeOf(sf) !== 'press') return;
    if (!sf.can()) { cancel(); return; }
    const list = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    for (const ev of list.length ? list : [e]) { const p = pt(ev); if (!cur) begin(sf.name, 'press', p, false); else add(p); }
    if (S.idle) armIdle();
  }
  function up(sf, e, cancelled) {
    if (modeOf(sf) === 'slide') {
      const td = tapDown; tapDown = null;
      if (cancelled || !td || td.sf !== sf.name || lockSf !== sf.name || !S.tap || performance.now() - td.t >= TAP_MS || td.moved >= TAP_MOVE) return;
      if (cur && GESTURE.pathLen(cur.pts) < TAP_MOVE) { clearTimeout(idleT); dropCur(); }   // 按的時候手指帶的一點點動，不算一筆
      tapDot(sf.name, 'slide', null, td.t);
      return;
    }
    if (!press || e.pointerId !== press.id) return;
    press = null;
    if (cancelled) { cancel(); return; }
    finish('up');
  }
  // 滑著寫：鎖住游標以後只讀手指動了多少；停 S.gap 毫秒就算寫完一筆
  document.addEventListener('mousemove', (e) => {
    if (!lockSf || S.mode !== 'slide' || !H.on) return;
    if (e.buttons & 6) return;   // 按著右鍵（或中鍵）拖：遊戲畫面上是偷看（ui.js），不寫
    const dx = e.movementX || 0, dy = e.movementY || 0;
    if ((!dx && !dy) || Math.abs(dx) > 500 || Math.abs(dy) > 500) return;   // 有的瀏覽器剛鎖住時送一下很大的跳動
    if (tapDown) tapDown.moved += Math.abs(dx) + Math.abs(dy);
    const sf = SURF[lockSf]; if (!sf || !sf.can()) return;
    const t = performance.now();
    if (!cur) { vpos = [0, 0]; begin(lockSf, 'slide', [0, 0, t], false); }
    vpos = [vpos[0] + dx, vpos[1] + dy]; add([vpos[0], vpos[1], t]);
    armIdle();
  });

  // ---------- 一筆的開始與結束 ----------
  function begin(sfn, src, p, isDown) {
    const sf = SURF[sfn];
    cur = { sf: sfn, src, pts: [p], t0: p[2], down: !!isDown, box: src === 'slide' && sf.box ? sf.box() : null, w: sf.w };
    kick();
  }
  function add(p) { const q = cur.pts[cur.pts.length - 1]; if (q[0] === p[0] && q[1] === p[1]) { q[2] = p[2]; return; } cur.pts.push(p); kick(); }
  function armIdle() { clearTimeout(idleT); idleT = setTimeout(() => finish('idle'), S.gap); }
  function dropCur() { cur = null; kick(); }
  function cancel() { clearTimeout(idleT); press = null; tapDown = null; if (cur) dropCur(); }
  function finish(why) {
    clearTimeout(idleT);
    const c = cur; cur = null;
    if (!c) return;
    const sf = SURF[c.sf], now = performance.now();
    if (!sf || !modeOf(sf) || !sf.can()) { kick(); return; }
    const ref = refOf(c.src), rec = GESTURE.recognize(c.pts, Object.assign({ ref, minLen: MIN_LEN, mine: MODEL[c.src] }, sf.ctx ? sf.ctx() : null));
    if (rec.why === 'tiny') {
      if (why === 'up' && c.down && S.tap && now - c.t0 < TAP_MS) { tapDot(c.sf, c.src, c.pts[0], c.t0); return; }   // 按下放開、幾乎沒動：點了一下
      kick(); return;
    }
    if (rec.code && rec.code !== 'D') { const a = S.refs[c.src]; a.push(Math.round(rec.len)); if (a.length > 20) a.shift(); saveSoon(); }
    // 點兩下再拖（Windows 觸控板的拖曳）：第一下被當成點了。連著兩次就跳一張小紙籤，說可以關掉「點一下算點」
    if (c.down && lastTap && c.t0 - lastTap.t < 400 && lastTap.at && Math.hypot(c.pts[0][0] - lastTap.at[0], c.pts[0][1] - lastTap.at[1]) <= 3) { tapDrag++; if (tapDrag >= 2 && sf.tapDrag) sf.tapDrag(); }
    lastTap = null;
    trailEnd(c, rec.code);
    H.last = { code: rec.code, rec, src: c.src, sf: c.sf, why };
    sf.put(rec.code, { src: c.src, rec, pts: c.pts, ref, why });
  }
  // 點了一下觸控板就是「點」（按著寫照點的地方畫，滑著寫畫在那一塊的正中）
  function tapDot(sfn, src, at, t0) {
    const sf = SURF[sfn]; if (!sf || !sf.can()) { kick(); return; }
    const t = performance.now();
    lastTap = { t, at: at ? [at[0], at[1]] : null };
    trails.push({ dot: true, at: at || null, box: !at && sf.box ? sf.box() : null, w: sf.w, end: t, ok: true });
    H.last = { code: 'D', tap: true, src, sf: sfn };
    sf.put('D', { src, tap: true, at, ref: refOf(src), t0 });
    kick();
  }

  // ---------- 游標鎖（滑著寫） ----------
  // 每一次請求自己看成敗：先要不加速的位移（unadjustedMovement），不支援再要一般的；失敗了不放棄，下次點一下再要。
  // auto：回到能寫的時候自己鎖回去，失敗了不說（照舊等人點一下）
  // 送出了請求就回 true（已經鎖著、剛要過就不再要）
  function lockOn(sfn, auto) {
    const sf = SURF[sfn], t = performance.now();
    if (!sf || (lockSf === sfn && document.pointerLockElement === sf.el) || t - lockAsk < LOCK_GAP) return false;
    lockAsk = t; lockAuto = !!auto; if (!auto) lockMsg = '';
    const el = sf.el, ok = () => { lockErrs = 0; lockMsg = ''; sync(); };
    const fail = () => { if (document.pointerLockElement === el || lockAuto) { sync(); return; } lockFail(); };
    const plain = () => {
      let q = null;
      try { q = el.requestPointerLock(); } catch (err) { fail(); return; }
      if (q && q.then) { lockVia = 'promise'; q.then(ok, fail); } else lockVia = 'event';
    };
    let p = null;
    try { p = el.requestPointerLock({ unadjustedMovement: true }); } catch (err) { plain(); return true; }
    if (p && p.then) { lockVia = 'promise'; p.then(ok, (err) => { if (err && err.name === 'NotSupportedError') plain(); else fail(); }); }
    else lockVia = 'event';
    sync();
    return true;
  }
  function lockFail() {
    if (lockSf) return;
    lockErrs++;
    lockMsg = performance.now() - unlockAt < 1600
      ? T('剛放開游標，瀏覽器要隔一下才肯再鎖：再點一次。', 'The pointer was just freed; the browser needs a moment. Click again.', 'カーソルを放したばかりで、ブラウザが少し待たせている。もう一度クリック。', 'Con trỏ vừa được thả; trình duyệt cần một chút. Nhấp lại.')
      : lockErrs >= 3 ? T('這裡好像鎖不住游標。可以再點一次試試，或改用「按著寫」。', 'The pointer can’t seem to be locked here. Click again, or switch to “Press & drag”.', 'ここではカーソルを固定できないようだ。もう一度クリックするか、「押して書く」に変える。', 'Ở đây có vẻ không khóa được con trỏ. Nhấp lại, hoặc đổi sang “Nhấn rồi kéo”.')
      : T('沒鎖住游標，再點一次。', 'The pointer didn’t lock; click again.', 'カーソルが固定されなかった。もう一度クリック。', 'Con trỏ chưa khóa; nhấp lại.');
    sync();
  }
  function release() {
    if (!lockSf || !document.pointerLockElement) return;
    selfOff = true;
    try { document.exitPointerLock(); } catch (e) { selfOff = false; }
  }
  document.addEventListener('pointerlockchange', () => {
    const el = document.pointerLockElement, was = lockSf;
    lockSf = el ? (Object.keys(SURF).find(k => SURF[k].el === el) || null) : null;
    if (was && !lockSf) {
      unlockAt = performance.now(); tapDown = null;
      if (cur && cur.src === 'slide') finish('unlock');
      if (selfOff) { if (was === 'world') relock = true; }   // 這裡自己放開的（開了面板、暫停、換關）：回到能寫的時候鎖回去
      else { userOffAt = unlockAt; relock = false; const sf = SURF[was]; if (sf && sf.userOff) sf.userOff(); }   // 使用者按 Esc、切到別的視窗
      selfOff = false;
    }
    if (lockSf) { lockErrs = 0; lockMsg = ''; }
    sync();
  });
  // 回 promise 的瀏覽器照 promise 判斷（不加速那一次失敗也會發這個事件，不能當成鎖不住）；不回 promise 的才聽事件
  document.addEventListener('pointerlockerror', () => { if (lockVia === 'event' && !lockAuto) lockFail(); });
  // ui.js 收到 Esc 先問這裡：還鎖著就是放開游標（遊戲畫面上順便暫停）；剛被放開的那一下 Esc 不再算
  H.esc = function () {
    if (lockSf && document.pointerLockElement) {
      const sf = SURF[lockSf]; release(); selfOff = false; relock = false; userOffAt = performance.now();
      if (sf && sf.userOff) sf.userOff();
      return true;
    }
    return performance.now() - userOffAt < ESC_MS;
  };
  // 每一幀（ui.js 的 frame）：寫的面不能寫了就收掉寫到一半的一筆、放開游標；遊戲畫面又能寫了就試著鎖回去
  H.frame = function () {
    if (!A) return;
    const c = cur && SURF[cur.sf], p = press && SURF[press.sf];
    if ((c && (!modeOf(c) || !c.can())) || (p && (!modeOf(p) || !p.can()))) cancel();
    if (lockSf && (S.mode !== 'slide' || !modeOf(SURF[lockSf]) || !SURF[lockSf].can())) release();
    const w = SURF.world, can = !!w && H.on && w.can();
    if (can && S.mode === 'slide' && !lockSf && relock) {
      if (!wasCan) relockT = performance.now();
      const ua = navigator.userActivation;
      if (performance.now() - relockT > 1000 || (ua && !ua.isActive)) relock = false;   // 沒有剛按過鍵、點過（瀏覽器不肯鎖）、或等太久：等人點一下畫面
      else if (lockOn('world', true)) relock = false;   // 剛要過鎖（連著兩下）就下一幀再試
    }
    wasCan = can;
    sync();
  };

  // ---------- 提示：滑著寫要先點一下 ----------
  let labSig = '', k0 = null;
  function sync() {
    if (!A) return;
    const html = document.documentElement, on = H.on;
    html.classList.toggle('hand-press', on && S.mode === 'press');
    html.classList.toggle('hand-slide', on && S.mode === 'slide');
    html.classList.toggle('hand-locked', !!lockSf);
    const w = SURF.world, lab = $('hand-lab');
    const show = on && S.mode === 'slide' && !!w && w.can() && lockSf !== 'world';
    const txt = show ? (lockMsg || T('點一下畫面，接著滑著寫', 'Click the screen, then glide to write', '画面をクリックしてから、なぞって書く', 'Nhấp vào màn hình, rồi lướt để viết')) : '';
    const sig = show + '|' + txt;
    if (sig !== labSig) { labSig = sig; lab.classList.toggle('hidden', !show); lab.textContent = txt; lab.toggleAttribute('data-noconv', EN.on); }
    if (show) { const p = A.labelAt(); lab.style.left = Math.round(p.x) + 'px'; lab.style.top = Math.round(p.y) + 'px'; }
    // 面板與習字：滑著寫還沒鎖住時，格子上寫一句；鎖住了說 Esc 放開（鎖著時點不到面板上的鈕）
    for (const k of ['pad', 'prac']) {
      const sf = SURF[k]; if (!sf || !sf.lab) continue;
      const el = sf.lab(), need = on && S.mode === 'slide' && sf.can(), held = lockSf === k;
      if (!el) continue;
      const t = !need ? '' : held ? T('滑著寫 · Esc 放開游標', 'Gliding · Esc frees the pointer', 'なぞって書く・Esc でカーソルを放す', 'Đang lướt · Esc thả con trỏ')
        : (lockMsg || T('點一下格子，接著滑著寫', 'Click the box, then glide to write', '枠をクリックしてから、なぞって書く', 'Nhấp vào ô, rồi lướt để viết'));
      if (el.textContent !== t) el.textContent = t;
      el.classList.toggle('hidden', !need); el.classList.toggle('bot', held); el.toggleAttribute('data-noconv', EN.on);
    }
    if (k0 !== on) { k0 = on; if (A.changed) A.changed(); }
  }
  H.sync = sync;

  // ---------- 筆跡（#hand-ink：蓋在畫面與面板上，點不到） ----------
  function size() {
    const W = ROT.W(), Hh = ROT.H(), d = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(Hh * d)) { cv.width = Math.round(W * d); cv.height = Math.round(Hh * d); }
    dpr = d;
  }
  function kick() { if (!raf && cv) raf = requestAnimationFrame(paint); }
  // 滑著寫的筆沒有位置：照大小縮進那一塊的正中（時間照留，墨跡照快慢粗細）
  function fitBox(P, b) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const k = Math.min(1, (b.s * 0.74) / Math.max(x1 - x0, y1 - y0, 1)), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    return P.map(p => [b.x + b.s / 2 + (p[0] - mx) * k, b.y + b.s / 2 + (p[1] - my) * k, p[2]]);
  }
  const shown = (c) => c.box ? fitBox(c.pts, c.box) : c.pts;
  function trailEnd(c, code) { trails.push({ pts: shown(c), box: c.box, w: c.w, end: performance.now(), ok: !!code }); kick(); }
  // 寫的當下：墨跡照快慢粗細（慢處粗、快處細）；外面一圈紙色，深色毛氈上也看得見
  function ink(P, a, rgb, w0) {
    if (P.length < 2) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(' + HALO + ',' + (0.7 * a).toFixed(3) + ')'; ctx.lineWidth = w0 + 5;
    ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    ctx.strokeStyle = 'rgba(' + rgb + ',' + (0.92 * a).toFixed(3) + ')';
    let w = w0;
    for (let i = 1; i < P.length; i++) {
      const p = P[i - 1], q = P[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]), dt = Math.max(4, (q[2] || 0) - (p[2] || 0));
      w += (w0 * U.clamp(1.4 - (d / dt) * 0.55, 0.5, 1.4) - w) * 0.3;
      ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
  }
  function paper(b, a) {
    ctx.fillStyle = 'rgba(246,239,223,' + (0.86 * a).toFixed(3) + ')'; ctx.strokeStyle = 'rgba(28,26,23,' + (0.3 * a).toFixed(3) + ')'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(b.x + 0.5, b.y + 0.5, b.s - 1, b.s - 1); ctx.fill(); ctx.stroke();
  }
  function paint() {
    raf = 0; if (!cv) return;
    size();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const now = performance.now(), less = window.MOTION && MOTION.less();
    for (let i = trails.length - 1; i >= 0; i--) { const t = trails[i], life = less ? FADE.keep : t.ok ? FADE.ok : FADE.no; if (now - t.end > life) trails.splice(i, 1); }
    for (const t of trails) {
      const life = less ? FADE.keep : t.ok ? FADE.ok : FADE.no, a = less ? 1 : 1 - (now - t.end) / life;
      if (t.box && t.box.paper) paper(t.box, a);
      if (t.dot) {
        const p = t.at || (t.box ? [t.box.x + t.box.s / 2, t.box.y + t.box.s / 2] : null);
        if (p) { ctx.fillStyle = 'rgba(' + HALO + ',' + (0.7 * a).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(p[0], p[1], t.w + 3.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(' + INK + ',' + (0.92 * a).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(p[0], p[1], t.w, 0, Math.PI * 2); ctx.fill(); }
      } else ink(t.pts, a, t.ok ? INK : GREY, t.w);
    }
    if (cur && cur.pts.length > 1) { if (cur.box && cur.box.paper) paper(cur.box, 1); ink(shown(cur), 1, INK, cur.w); }
    if (cur || trails.length) kick();
  }

  // ---------- 觸控板寫字面板：試寫、認我的手 ----------
  const PAD = { tab: 'try', res: null, fix: null, cal: null, item: null };
  const padMode = () => (S.mode === 'slide' ? 'slide' : 'press');   // 選了按鍵也能在格子裡試：照按著寫
  const padCodes = () => (A && A.extraOpen() ? R.STROKE_ALL : R.STROKE_ORDER).slice();
  const nm = (c) => A.sName(c);
  const keyOf = (c) => R.STROKES[c].key;
  function calQueue() { const q = []; for (const c of padCodes()) { const k = GESTURE.HOOKED.indexOf(c) >= 0 ? 3 : 2; for (let i = 1; i <= k; i++) q.push([c, i, k]); } return q; }
  function padStroke(code, st) {
    PAD.item = { code, t: performance.now() };
    if (PAD.tab === 'mine' && PAD.cal && PAD.cal.run) calStroke(code, st);
    else { PAD.res = { code, st }; PAD.fix = st.pts && !st.tap ? { st, fixed: null, msg: '', sample: null } : null; renderTry(); }
    padDraw();
  }
  function renderTry() {
    const r = PAD.res, el = $('hand-res');
    if (!el) return;
    if (!r) el.innerHTML = '<span class="dim">' + T('在左邊的格子裡寫一筆。', 'Write a stroke in the box on the left.', '左の枠に一画書いてみて。', 'Viết một nét vào ô bên trái.') + '</span>';
    else {
      const code = (PAD.fix && PAD.fix.fixed) || r.code, rec = r.st.rec;
      if (code) {
        const k = keyOf(code), mine = rec && rec.mine && !(PAD.fix && PAD.fix.fixed);
        el.innerHTML = '<span class="hbig">' + A.icon(code) + '<b>' + nm(code) + '</b><kbd>' + k + '</kbd></span><span class="small">'
          + (r.st.tap ? T('點了一下，就是「點」。', 'A tap is a dot.', 'タップは「点」。', 'Chạm là nét chấm.') : T('在遊戲裡等於按了 ' + k + '。', 'In the game this is the same as pressing ' + k + '.', 'ゲームでは ' + k + ' キーと同じ。', 'Trong game giống như nhấn ' + k + '.'))
          + (mine ? T('（照你的手認的）', ' (read with your hand)', '（あなたの書き方で読んだ）', ' (đọc theo tay bạn)') : '')
          + (rec && rec.alt && rec.altScore - rec.score < 6 && !(PAD.fix && PAD.fix.fixed) ? T('也有點像「' + nm(rec.alt) + '」。', ' It also looks a bit like ' + nm(rec.alt) + '.', '「' + nm(rec.alt) + '」にも少し似ている。', ' Cũng hơi giống ' + nm(rec.alt) + '.') : '') + '</span>';
      } else {
        const g = rec && rec.guess;
        el.innerHTML = '<span class="hbig"><b>' + T('沒認出這一筆', 'Not recognized', '読み取れなかった', 'Không nhận ra') + '</b></span><span class="small">'
          + (g ? T('最像「' + nm(g) + '」，可是差得太多；遊戲裡這一筆不出。', 'Closest to ' + nm(g) + ', but too far off; in the game this stroke would not count.', '「' + nm(g) + '」に一番近いが、離れすぎ。ゲームではこの画は出ない。', 'Gần nhất là ' + nm(g) + ' nhưng lệch quá nhiều; trong game nét này không tính.')
            : T('遊戲裡這一筆不出。', 'In the game this stroke would not count.', 'ゲームではこの画は出ない。', 'Trong game nét này không tính.')) + '</span>';
      }
    }
    el.toggleAttribute('data-noconv', EN.on);
    renderFix();
  }
  function renderFix() {
    const box = $('hand-fix'), f = PAD.fix; if (!box) return;
    box.classList.toggle('hidden', !f);
    if (!f) return;
    const on = f.fixed || f.st.rec && f.st.rec.code;
    $('hand-fixrow').innerHTML = padCodes().map(c => '<button type="button" class="ghost hfk' + (c === on ? ' on' : '') + '" data-c="' + c + '" aria-pressed="' + (c === on) + '" title="' + nm(c) + '" aria-label="' + T('其實是' + nm(c), 'It was ' + nm(c), '本当は' + nm(c), 'Thật ra là ' + nm(c)) + '">' + A.icon(c) + '<b>' + keyOf(c) + '</b></button>').join('');
    $('hand-fixmsg').textContent = f.msg; box.toggleAttribute('data-noconv', EN.on);
  }
  // 試寫認錯了：點對的那一筆，照那一筆記下這個人這樣寫（人說了算，把關放寬）；再點別的換掉上一次記的
  function fixTo(c) {
    const f = PAD.fix; if (!f || !GESTURE.TPL[c] || c === (f.fixed || (f.st.rec && f.st.rec.code))) return;
    const st = f.st, m = st.src, L = GESTURE.learn(st.pts, c, { ref: st.ref, minLen: MIN_LEN, loose: true });
    if (!L.ok) {
      f.msg = L.why === 'nohook' ? T('沒看到鉤，不像「' + nm(c) + '」，沒有記。', 'No hook seen; it doesn’t look like ' + nm(c) + ', so it wasn’t learned.', 'はねが見えない。「' + nm(c) + '」らしくないので覚えなかった。', 'Không thấy móc; không giống ' + nm(c) + ' nên chưa học.')
        : L.why === 'long' ? T('這一筆太長，不像點，沒有記。', 'Too long for a dot, so it wasn’t learned.', '長すぎて点らしくない。覚えなかった。', 'Nét quá dài, không giống chấm nên chưa học.')
        : T('這一筆跟「' + nm(c) + '」差太多，沒有記。', 'Too different from ' + nm(c) + ', so it wasn’t learned.', '「' + nm(c) + '」と違いすぎる。覚えなかった。', 'Khác ' + nm(c) + ' quá nhiều nên chưa học.');
      renderFix(); return;
    }
    if (f.sample) { const a = S.mine[m], i = a.indexOf(f.sample); if (i >= 0) a.splice(i, 1); }
    L.s.b = 1; addSample(m, L.s);
    f.fixed = c; f.sample = L.s; f.msg = T('記住了：你這樣寫是「' + nm(c) + '」。', 'Got it: this is how you write ' + nm(c) + '.', '覚えた：あなたのこの書き方は「' + nm(c) + '」。', 'Đã nhớ: bạn viết ' + nm(c) + ' như thế này.');
    PAD.item = { code: c, t: performance.now() };
    renderTry(); renderMine(); padDraw();
  }
  // 認我的手：照順序每一筆寫兩次（帶鉤的三次：鉤多大要多看幾次），照寫法分開記
  function calStart() {
    PAD.cal = { run: true, q: calQueue(), i: 0, tries: 0, msg: '', got: 0, adj: 0, done: false, src: padMode() };
    PAD.item = null; renderMine(); padDraw();
  }
  function calStroke(code, st) {
    const C = PAD.cal, want = C.q[C.i][0];
    if (st.src !== C.src) return;
    if (st.tap) {
      if (want === 'D') { C.msg = T('點一下也算點。', 'A tap counts as a dot.', 'タップも「点」になる。', 'Chạm cũng tính là chấm.'); PAD.item = { code: 'D', t: performance.now() }; calNext(); }
      else { C.msg = T('「' + nm(want) + '」要寫出形來，點一下只算點。', nm(want) + ' needs its shape; a tap only makes a dot.', '「' + nm(want) + '」は形を書いて。タップは「点」だけ。', nm(want) + ' cần viết ra hình; chạm chỉ là chấm.'); renderMine(); }
      return;
    }
    const L = GESTURE.learn(st.pts, want, { ref: st.ref, minLen: MIN_LEN, loose: true });
    if (L.ok) {
      addSample(C.src, L.s); C.got++; if (L.s.b) C.adj++;
      PAD.item = { code: want, t: performance.now() };
      C.msg = !L.s.b ? T('記住了。', 'Got it.', '覚えた。', 'Đã nhớ.')
        : code === want ? T('記住了。這一筆原本差一點認錯，之後照你的寫法認。', 'Got it. This one was nearly misread; from now on it follows your hand.', '覚えた。この画は危うく読み違えるところだった。これからはあなたの書き方で読む。', 'Đã nhớ. Nét này suýt bị đọc sai; từ giờ đọc theo tay bạn.')
        : code ? T('記住了。這一筆原本會認成「' + nm(code) + '」，之後照你的寫法認。', 'Got it. This one used to read as ' + nm(code) + '; from now on it follows your hand.', '覚えた。この画は前は「' + nm(code) + '」と読まれていた。これからはあなたの書き方で読む。', 'Đã nhớ. Nét này trước bị đọc thành ' + nm(code) + '; từ giờ đọc theo tay bạn.')
        : T('記住了。這一筆原本認不出，之後照你的寫法認。', 'Got it. This one wasn’t recognized before; from now on it follows your hand.', '覚えた。この画は前は読み取れなかった。これからはあなたの書き方で読む。', 'Đã nhớ. Nét này trước không nhận ra; từ giờ đọc theo tay bạn.');
      calNext(); return;
    }
    C.tries++;
    C.msg = L.why === 'long' ? T('點要短一點：短短往右下一按，或點一下就好。', 'Make the dot shorter: a short press down-right, or just tap.', '点は短く：右下へ短く押すか、タップするだけ。', 'Chấm ngắn thôi: nhấn ngắn xuống phải, hoặc chỉ chạm.')
      : L.why === 'nohook' ? (want === 'U' ? T('沒看到鉤：轉往右以後，到頭往上挑一下。', 'No hook seen: after turning right, flick up at the end.', 'はねが見えない：右へ曲がったあと、最後に上へはねる。', 'Không thấy móc: sau khi rẽ phải, cuối nét hất lên.') : T('沒看到鉤：寫到底往左上挑一下。', 'No hook seen: flick up to the left at the end.', 'はねが見えない：最後に左上へはねる。', 'Không thấy móc: cuối nét hất lên bên trái.'))
      : L.why === 'like' && L.like ? T('這一筆比較像「' + nm(L.like) + '」。照朱點起筆，再寫一次「' + nm(want) + '」。', 'This looks more like ' + nm(L.like) + '. Start at the red dot and write ' + nm(want) + ' again.', 'これは「' + nm(L.like) + '」に近い。朱の点から書き始めて、もう一度「' + nm(want) + '」。', 'Nét này giống ' + nm(L.like) + ' hơn. Bắt đầu từ chấm đỏ và viết lại ' + nm(want) + '.')
      : T('這一筆跟「' + nm(want) + '」差太多，照朱點起筆再寫一次。', 'Too different from ' + nm(want) + '; start at the red dot and try again.', '「' + nm(want) + '」と違いすぎる。朱の点から書き直して。', 'Khác ' + nm(want) + ' quá nhiều; bắt đầu từ chấm đỏ và viết lại.');
    if (C.tries >= 3) C.msg += T('寫不出來可以先跳過。', ' You can skip it for now.', '書けなければ飛ばしてもいい。', ' Không viết được thì bỏ qua cũng được.');
    renderMine();
  }
  function calNext() {
    const C = PAD.cal; C.i++; C.tries = 0;
    if (C.i >= C.q.length) { C.run = false; C.done = true; }
    renderMine(); padDraw();
  }
  function mineSummary(m) {
    const M = MODEL[m], n = S.mine[m].length;
    if (!n || !M) return T('「' + modeName(m) + '」還沒記你的手。', '“' + modeName(m) + '” hasn’t learned your hand yet.', '「' + modeName(m) + '」はまだあなたの書き方を覚えていない。', '“' + modeName(m) + '” chưa học tay bạn.');
    const adj = Object.keys(M.tpl).map(nm), sep = EN.on && !EN.ja ? ', ' : '、';
    return T('「' + modeName(m) + '」記了 ' + n + ' 筆。', '“' + modeName(m) + '” has learned ' + n + ' strokes. ', '「' + modeName(m) + '」は ' + n + ' 画を覚えた。', '“' + modeName(m) + '” đã học ' + n + ' nét. ')
      + (adj.length ? T('照你的手調了：' + adj.join(sep) + '。', 'Adjusted to your hand: ' + adj.join(sep) + '.', 'あなたに合わせて調整：' + adj.join(sep) + '。', 'Đã chỉnh theo tay bạn: ' + adj.join(sep) + '.')
        : T('每一筆原本就認得準，不用另外調。', 'Every stroke already reads well; nothing to adjust.', 'どの画もそのまま読める。調整なし。', 'Nét nào cũng đọc tốt; không cần chỉnh.'));
  }
  function renderMine() {
    if (!$('hand-mine-go')) return;
    const m = padMode(), C = PAD.cal, n = calQueue().length, run = !!(C && C.run);
    $('hand-mine-intro').textContent = T('照順序把每一筆寫兩次（帶鉤的三次），量你寫的角度、長短與鉤的大小，只調原本認不準的那幾筆。按著寫與滑著寫分開記，現在記的是「' + modeName(m) + '」。',
      'Write each stroke twice in order (hooked ones three times). It measures your angles, lengths and hooks, and only adjusts the strokes it would misread. Press and glide are kept separately; this round is for “' + modeName(m) + '”.',
      '順番に各画を二回（はねのある画は三回）書く。角度・長さ・はねの大きさを測り、読み違えそうな画だけを調整する。「押して書く」と「なぞって書く」は別々に覚える。今は「' + modeName(m) + '」。',
      'Viết mỗi nét hai lần theo thứ tự (nét có móc ba lần). Nó đo góc, độ dài và móc của bạn, chỉ chỉnh những nét dễ đọc sai. “Nhấn rồi kéo” và “Lướt” được nhớ riêng; lần này là “' + modeName(m) + '”.');
    $('hand-mine-go').textContent = run ? T('重來', 'Restart', 'やり直す', 'Làm lại') : S.mine[m].length ? T('再寫一輪（' + n + ' 筆）', 'Another round (' + n + ' strokes)', 'もう一周（' + n + ' 画）', 'Thêm một vòng (' + n + ' nét)') : T('開始（' + n + ' 筆）', 'Start (' + n + ' strokes)', '始める（' + n + ' 画）', 'Bắt đầu (' + n + ' nét)');
    $('hand-mine-skip').classList.toggle('hidden', !run);
    $('hand-mine-skip').textContent = T('跳過這一筆', 'Skip this stroke', 'この画を飛ばす', 'Bỏ qua nét này');
    const q = $('hand-mine-q');
    if (run) {
      const [w, k, of] = C.q[C.i];
      q.innerHTML = '<div class="hqcard">' + A.icon(w) + '<div><div class="small dim">' + T('第 ' + (C.i + 1) + '／' + C.q.length + ' 筆 · 第 ' + k + '／' + of + ' 次', 'Stroke ' + (C.i + 1) + '/' + C.q.length + ' · try ' + k + '/' + of, (C.i + 1) + '／' + C.q.length + ' 画目・' + k + '／' + of + ' 回目', 'Nét ' + (C.i + 1) + '/' + C.q.length + ' · lần ' + k + '/' + of) + '</div><div class="hqname">' + T('寫：', 'Write: ', '書く：', 'Viết: ') + nm(w) + ' <kbd>' + keyOf(w) + '</kbd></div><div class="small">' + howOf(w) + '</div></div></div>';
    } else q.innerHTML = '';
    $('hand-mine-msg').textContent = C ? (C.msg || (C.done ? T('寫完一輪，記了 ' + C.got + ' 筆' + (C.adj ? '，其中 ' + C.adj + ' 筆原本認不準' : '') + '。到「試寫」試試看。', 'Round done: ' + C.got + ' strokes learned' + (C.adj ? ', ' + C.adj + ' of them misread before' : '') + '. Try them in “Try”.', '一周終わり：' + C.got + ' 画を覚えた' + (C.adj ? '（うち ' + C.adj + ' 画は前は読み違えていた）' : '') + '。「試し書き」で試して。', 'Xong một vòng: đã học ' + C.got + ' nét' + (C.adj ? ', ' + C.adj + ' nét trước đó bị đọc sai' : '') + '. Thử ở “Viết thử”.') : '')) : '';
    const M = MODEL[m];
    $('hand-mine-grid').innerHTML = padCodes().map(c => { const k = S.mine[m].filter(x => x.c === c).length, adj = M && M.tpl[c]; return '<span class="hm' + (adj ? ' adj' : '') + (run && C.q[C.i][0] === c ? ' cur' : '') + '" title="' + nm(c) + (adj ? T('：照你的手調了', ': adjusted to your hand', '：あなたに合わせて調整', ': đã chỉnh theo tay bạn') : '') + '">' + A.icon(c) + '<span class="k">' + (k ? '●'.repeat(k) : '—') + '</span></span>'; }).join('');
    $('hand-mine-stat').textContent = mineSummary(m);
    $('hand-mine-clear').classList.toggle('hidden', !S.mine[m].length);
    if (!clearArm) $('hand-mine-clear').textContent = T('清掉這個寫法記的', 'Forget this mode’s samples', 'この書き方の記録を消す', 'Xóa mẫu của cách viết này');
    for (const id of ['hand-mine-q', 'hand-mine-msg', 'hand-mine-grid', 'hand-mine-stat', 'hand-mine-intro']) $(id).toggleAttribute('data-noconv', EN.on);
  }
  let clearArm = 0;
  function clearMine() {
    const b = $('hand-mine-clear');
    if (!clearArm) { b.textContent = T('再按一次清掉', 'Press again to forget', 'もう一度押すと消す', 'Bấm lần nữa để xóa'); b.classList.add('arm'); clearArm = setTimeout(() => { clearArm = 0; b.classList.remove('arm'); renderMine(); }, 3000); return; }
    clearTimeout(clearArm); clearArm = 0; b.classList.remove('arm');
    const m = padMode(); S.mine[m] = []; remodel(m); save();
    if (PAD.cal) PAD.cal.run = false;
    PAD.cal = { run: false, q: [], i: 0, tries: 0, msg: T('清掉了「' + modeName(m) + '」記的，回到內建的樣板。', 'Cleared “' + modeName(m) + '”; back to the built-in shapes.', '「' + modeName(m) + '」の記録を消した。組み込みの形に戻る。', 'Đã xóa “' + modeName(m) + '”; quay về mẫu có sẵn.'), got: 0, adj: 0, done: false, src: m };
    renderMine(); padDraw();
  }
  // 格子：紙、米字格、認我的手要寫的那一筆（淡墨＋朱點是起筆）、剛寫的那一筆（遊戲的毛筆筆形，寫進去）
  let padSize = 0;
  function padGeo() { const c = $('hand-pad'), s = c.clientWidth || 300, pad = Math.max(12, s * 0.05); return { c, s, x: pad, y: pad, g: s - pad * 2 }; }
  function canonPts(code, G) {
    const s = G.g * 0.56, cx = G.x + G.g / 2, cy = G.y + G.g / 2;
    if (code === 'D') { const h = s * 0.12; return { P: [[cx - h, cy - h * 1.1], [cx + h, cy + h * 1.1]], w: s * 0.2 }; }
    const T0 = R.STROKES[code].path; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of T0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    return { P: T0.map(([x, y]) => [cx + (x - mx) * s, cy + (y - my) * s]), w: s * 0.1 };
  }
  function padDraw() {
    const G = padGeo(), c = G.c; if (!c || !c.clientWidth) return;
    const d = Math.min(2, window.devicePixelRatio || 1), px = Math.round(G.s * d);
    if (c.width !== px || c.height !== px) { c.width = px; c.height = px; }
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
    x.fillStyle = '#f7f1e3'; x.fillRect(0, 0, G.s, G.s);
    x.lineWidth = 1.6; x.strokeStyle = 'rgba(180,57,42,.55)'; x.setLineDash([]); x.strokeRect(G.x, G.y, G.g, G.g);
    x.lineWidth = 1; x.strokeStyle = 'rgba(180,57,42,.26)'; x.setLineDash([6, 6]);
    x.beginPath(); x.moveTo(G.x + G.g / 2, G.y); x.lineTo(G.x + G.g / 2, G.y + G.g); x.moveTo(G.x, G.y + G.g / 2); x.lineTo(G.x + G.g, G.y + G.g / 2);
    x.moveTo(G.x, G.y); x.lineTo(G.x + G.g, G.y + G.g); x.moveTo(G.x + G.g, G.y); x.lineTo(G.x, G.y + G.g); x.stroke(); x.setLineDash([]);
    const C = PAD.cal;
    if (PAD.tab === 'mine' && C && C.run) {
      const q = canonPts(C.q[C.i][0], G);
      BRUSH.draw(x, C.q[C.i][0], q.P, q.w, 1, '28,26,23', 0.1, 11);
      x.fillStyle = 'rgba(180,57,42,.6)'; x.beginPath(); x.arc(q.P[0][0], q.P[0][1], Math.max(4, G.g * 0.016), 0, Math.PI * 2); x.fill();
    }
    const it = PAD.item;
    if (it && it.code) {
      const age = performance.now() - it.t, pr = window.MOTION && MOTION.less() ? 1 : U.clamp(age / 150, 0, 1), q = canonPts(it.code, G);
      BRUSH.draw(x, it.code, q.P, q.w, 1 - Math.pow(1 - pr, 3), '28,26,23', 0.9, 5, '247,241,227');
      if (pr < 1) requestAnimationFrame(padDraw);
    }
  }
  function padTab(t) {
    if (t !== 'try' && t !== 'mine') return;
    if (PAD.cal && PAD.cal.run && t !== 'mine') { PAD.cal.run = false; PAD.cal.msg = T('停了，按「開始」重寫一輪。', 'Stopped. Press Start for a new round.', '止めた。「始める」でもう一周。', 'Đã dừng. Bấm Bắt đầu để viết vòng mới.'); }
    cancel(); PAD.tab = t; PAD.item = null; renderPanel();
  }
  // 面板整個重畫：寫法、說明、選項、頁籤
  function renderPanel() {
    if (!$('handpanel')) return;
    const m = S.mode;
    document.querySelectorAll('[data-hmode]').forEach(b => { const on = b.dataset.hmode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    const note = $('hand-note');
    note.textContent = m === 'press' ? T('按住觸控板（或滑鼠左鍵、繪圖筆）拖著寫，放開就寫完一筆；點一下就是「點」。數字鍵照樣能寫。三維、四維要拖著偷看，改用右鍵拖。', 'Hold the trackpad (or the left mouse button, or a pen) and drag to write; let go to finish a stroke. A single tap is a dot. Number keys still work. In 3D and 4D, peek around with a right-button drag instead.', 'タッチパッド（またはマウスの左ボタン、ペン）を押したままドラッグして書き、離すと一画。軽く押すだけで「点」。数字キーもそのまま使える。三次元・四次元で見回すときは右ボタンでドラッグ。', 'Giữ bàn di chuột (hoặc chuột trái, bút) rồi kéo để viết, nhả ra là xong một nét. Chạm một cái là nét chấm. Phím số vẫn dùng được. Ở 3 và 4 chiều, muốn ngó quanh thì kéo bằng chuột phải.')
      : m === 'slide' ? T('點一下畫面鎖住游標，之後手指在觸控板上滑一下就是一筆、停一下就收；點一下觸控板就是「點」。Esc 放開游標並暫停。數字鍵照樣能寫。', 'Click the screen once to lock the pointer; then each glide of your finger on the trackpad is one stroke, and a short pause finishes it. A tap is a dot. Esc frees the pointer and pauses. Number keys still work.', '画面を一度クリックするとカーソルが固定され、指でタッチパッドをなぞるたびに一画、少し止めると確定。タップは「点」。Esc でカーソルを放して一時停止。数字キーもそのまま使える。', 'Nhấp vào màn hình một lần để khóa con trỏ; sau đó mỗi lần lướt ngón tay trên bàn di chuột là một nét, dừng một chút là xong. Chạm là nét chấm. Esc thả con trỏ và tạm dừng. Phím số vẫn dùng được.')
      : T('只用按鍵寫：1–0 是十筆（十三筆另有 I O P）。左邊的格子照樣能試寫、認手（照「按著寫」）。', 'Keys only: 1–0 are the ten strokes (I O P add three more). You can still try writing and teach your hand in the box (as “Press & drag”).', 'キーだけで書く：1〜0 が十画（十三画では I O P も）。左の枠では試し書きと書き方の登録ができる（「押して書く」として）。', 'Chỉ dùng phím: 1–0 là mười nét (thêm I O P cho mười ba nét). Ô bên trái vẫn viết thử và học tay được (theo “Nhấn rồi kéo”).');
    note.toggleAttribute('data-noconv', EN.on);
    $('hand-idle').checked = S.idle; $('hand-tap').checked = S.tap; $('hand-gap').value = S.gap;
    $('hand-gap-out').textContent = T(S.gap + ' 毫秒', S.gap + ' ms', S.gap + ' ミリ秒', S.gap + ' ms');
    $('hand-idle-row').classList.toggle('hidden', m === 'slide');
    $('hand-gap-row').classList.toggle('hidden', m === 'press' && !S.idle);
    $('hand-taphint').classList.toggle('hidden', !(S.tap && tapDrag >= 2 && m === 'press'));
    document.querySelectorAll('#handpanel [data-htab]').forEach(el => {
      const on = el.dataset.htab === PAD.tab;
      if (el.tagName === 'BUTTON') { el.classList.toggle('on', on); el.setAttribute('aria-selected', on ? 'true' : 'false'); }
      else el.classList.toggle('hidden', !on);
    });
    $('hand-stat').textContent = mineSummary(padMode()); $('hand-stat').toggleAttribute('data-noconv', EN.on);
    renderTry(); renderMine(); padDraw(); sync();
  }
  H.open = function () { if (!A) return; PAD.item = null; if (PAD.cal) PAD.cal.run = false; A.openPanel('handpanel'); renderPanel(); requestAnimationFrame(padDraw); };
  H.render = renderPanel;

  // ---------- 遊戲接上來（ui.js） ----------
  // api：game、icon、sName、extraOpen、openPanel、changed、
  //   world：{ can, next, pause, tip, youAt, labelAt }（遊戲畫面）、prac：{ can, view, stroke, miss }（習字）、pad：{ can }（這一面）
  H.init = function (api) {
    A = api; load();
    cv = $('hand-ink'); ctx = cv.getContext('2d');
    addEventListener('resize', () => { kick(); padDraw(); });
    A.labelAt = api.world.labelAt;
    const game = api.game;
    surface('world', {
      el: $('world'), w: 6,
      can: api.world.can,
      // 只在這一關開的筆裡挑；有該寫的那一筆（教程、序章、一維面前的字）就偏向它，二維起偏向寫到一半的字的下一筆
      ctx() {
        const only = R.STROKE_ALL.filter(c => game.strokeOpen(c)), n = api.world.next();
        if (n && only.indexOf(n) >= 0) return { only, prefer: [n], bias: BIAS.guide };
        const pre = [];
        if (game.dim >= 2) for (const c of game.candidates()) if (c.k > 0 && c.k < c.seq.length) { const x = c.seq[c.k]; if (pre.indexOf(x) < 0 && only.indexOf(x) >= 0) pre.push(x); }
        return { only, prefer: pre, bias: BIAS.cont };
      },
      put(code) {
        if (code) { game.stroke(code); return; }
        api.world.tip('hand-miss', T('這一筆沒認出來，沒有出筆。照筆列上那一筆的樣子寫；常認錯的話，到主頁的「觸控板寫字」寫一輪「認我的手」。', 'That stroke wasn’t recognized, so nothing was written. Copy the shape on the stroke bar; if it keeps misreading you, do a round of “Learn my hand” in Trackpad writing on the title screen.', 'この画は読み取れず、出なかった。画の列の形をまねて書く。よく読み違えるなら、タイトル画面の「タッチパッドで書く」で「私の書き方を覚える」を一周。', 'Nét này không nhận ra nên không viết được. Viết theo hình trên thanh nét; nếu hay đọc sai, vào “Viết bằng bàn di chuột” ở màn hình chính làm một vòng “Học nét tay tôi”.'));
      },
      // 滑著寫的筆跡：人頭上一小塊紙（擺不下就擺在人底下）
      box() {
        const s = 120, W = ROT.W(), Hh = ROT.H(), y = api.world.youAt();
        let bx, by;
        if (y) { bx = y.x - s / 2; by = y.y - y.r - 18 - s; if (by < 70) by = y.y + y.r + 18; }
        else { bx = W / 2 - s / 2; by = Hh - s - 170; }
        return { x: U.clamp(bx, 8, W - s - 8), y: U.clamp(by, 8, Hh - s - 8), s, paper: true };
      },
      userOff() { if (api.world.can()) api.world.pause(); },   // 使用者按 Esc 放開游標：暫停（跟按鍵的 Esc 一樣）
      tapDrag() { api.world.tip('hand-tapdrag', T('好像是「點兩下再拖」在寫，第一下被當成了點。可以到主頁的「觸控板寫字」把「點一下算點」關掉。', 'It looks like you write with tap-then-drag, so the first tap became a dot. You can turn off “Tap = dot” in Trackpad writing on the title screen.', '「タップしてからドラッグ」で書いているようで、最初のタップが点になった。タイトル画面の「タッチパッドで書く」で「タップで点」を切れる。', 'Hình như bạn viết bằng chạm rồi kéo, nên cú chạm đầu thành chấm. Có thể tắt “Chạm là chấm” trong “Viết bằng bàn di chuột” ở màn hình chính.')); },
    });
    surface('pad', {
      el: $('hand-pad'), w: 7,
      can: api.pad.can,
      ctx: () => ({ only: padCodes() }),
      put: padStroke,
      box() { const r = ROT.rect($('hand-pad')); return { x: r.left, y: r.top, s: Math.min(r.width, r.height) }; },
      lab: () => $('hand-padlab'),
      tapDrag() { renderPanel(); },
    });
    surface('prac', {
      el: $('prac-vis'), w: 7,
      can: api.prac.can,
      ctx() { const v = api.prac.view(), only = (api.extraOpen() ? R.STROKE_ALL : R.STROKE_ORDER).slice(); return v && !v.ok && v.seq[v.k] ? { only, prefer: [v.seq[v.k]], bias: BIAS.guide } : { only }; },
      put(code) { if (code) api.prac.stroke(code); else api.prac.miss(); },
      box() { const g = $('prac-vis').querySelector('.pg') || $('prac-vis'), r = ROT.rect(g); return { x: r.left, y: r.top, s: Math.min(r.width, r.height) }; },
      lab: () => $('prac-handlab'),
    });
    // 面板上的鈕
    document.querySelectorAll('[data-hmode]').forEach(b => b.addEventListener('click', () => { set('mode', b.dataset.hmode); b.blur(); }));
    $('hand-idle').addEventListener('change', (e) => set('idle', e.target.checked));
    $('hand-tap').addEventListener('change', (e) => set('tap', e.target.checked));
    $('hand-gap').addEventListener('input', (e) => { S.gap = U.clamp(+e.target.value, GAP[0], GAP[1]); $('hand-gap-out').textContent = T(S.gap + ' 毫秒', S.gap + ' ms', S.gap + ' ミリ秒', S.gap + ' ms'); saveSoon(); });
    document.querySelectorAll('#handpanel button[data-htab]').forEach(b => b.addEventListener('click', () => padTab(b.dataset.htab)));
    $('hand-fixrow').addEventListener('click', (e) => { const b = e.target.closest('button[data-c]'); if (b) fixTo(b.dataset.c); });
    $('hand-mine-go').addEventListener('click', calStart);
    $('hand-mine-skip').addEventListener('click', () => { const C = PAD.cal; if (!C || !C.run) return; C.msg = T('跳過了「' + nm(C.q[C.i][0]) + '」。', 'Skipped ' + nm(C.q[C.i][0]) + '.', '「' + nm(C.q[C.i][0]) + '」を飛ばした。', 'Đã bỏ qua ' + nm(C.q[C.i][0]) + '.'); PAD.item = null; calNext(); });
    $('hand-mine-clear').addEventListener('click', clearMine);
    if (window.EN && EN.onChange) EN.onChange(() => { if (A && A.panel() === 'handpanel') renderPanel(); labSig = ''; sync(); });
    sync();
  };
  // 測試用
  H._ = { SURF, PAD, MODEL, finish, tapDot, refOf, lockOn, release, get cur() { return cur; }, trails, BIAS };
})();
