// touch.js —— 手機觸控（v0.13）。使用者：「優化手機版本遊戲介面，適合玩家用手機玩，上方（或者左右）羅列十至十三個筆畫按鍵」，
// 看過三種示意圖後照我的建議定：
//   橫式「左手走、右手寫」：左下搖桿（三維多「前」「後」、四維多「w−」「w＋」），右下筆盤照電話撥號排（1–9、0；十三筆時 I O P 一欄在左），
//     筆盤右下角一顆「閃」；上方一排是命墨維與關名。
//   v0.13 原本另有直式「筆盤在下」；v0.13.3 使用者：「這個遊戲也是默認橫屏，不考慮縱屏」——直拿時整面蓋上「把手機橫過來」（#trotate），
//   遊戲中轉成直的就暫停（轉回來是暫停面板，按繼續接著打）。一維、二維在紙上按住拖照樣是走。
// 筆盤就是原本的十筆列（#strokebar）換個排法，鎖、下一筆、引導、閃一下都照舊；這裡只管搖桿、按鈕、拖紙面，以及量出紙能放多大（render.inset）。
// 只在觸控螢幕（hover: none 且 pointer: coarse）開；網址 ?touch=1／?touch=0 強制開關（測試用）。鍵盤照舊能用。
(function () {
  'use strict';
  // v0.13.8 搖桿照《墨畫蒼生》v0.9.182 改（使用者：「跟著你的建議走」；量法與前後的數在規格書 §2.40）。原本中心固定在圈的正中、拇指底下看不見，
  // 按下去離中心過死區（0.28 × 鈕能走的半徑）就當場走；方向是兩軸各過 0.38 才算，邊界沒有緩衝，拇指順著弧推時直走斜走來回跳。改成：
  //   ① 按下那一點當中心（浮動）：按下不走，從那一點拖過死區才走；拖到 FOLLOW 外，中心跟著拇指挪——往回扳一下就換向，拇指慢慢滑偏也不會亂走。
  //   ② 方向照扇區：正四方各 54°、斜四方各 36°（CARD＝27°），換向要多過 HYST（6°）。
  //   ③ 死區照點數算：起步要拖過 max(DZ_MIN, DEAD × 半徑)，停下要退回它的 DZ_OFF 倍以內；半徑是圈的半徑，不足 R_MIN 照 R_MIN。
  //   拖紙面走（一維、二維）同一套，圈跟著中心挪。
  const DEAD = 0.28, DZ_MIN = 10, DZ_OFF = 0.6, FOLLOW = 0.62, R_MIN = 40, CARD = Math.PI * 27 / 180, HYST = Math.PI * 6 / 180, TAU = Math.PI * 2;
  const DIRK = ['TLeft', 'TRight', 'TUp', 'TDown'];   // game.js 的 DIRS 認這四個
  // v0.14.13 紙跟旁邊的框（命墨維、狀態框、右上的鈕）左右至少留 GAP 點（同電腦的 layoutHud；二維紙上的紅框在格子外 5 點）；
  // 命墨維與狀態框的字會跟著打仗變寬變窄（命 100 → 99 → 9 窄 10 點，敵的數多一位寬約 8 點），排的時候這兩個多留 GAP_TXT：
  // 打到一半它們變寬 12 點以內，紙還離它們 GAP 點以上，就不必重排（frame() 的 keep）
  const GAP = 8, GAP_TXT = 12;
  // v0.14.13 狀態框換排法要值得：跟原本的規則（v0.14.12）挑的不是同一種排法時，紙要大 SWITCH（2%）以上才換。
  // 只大一點點就換，狀態框跳到鈕底下（或跳回旁邊）、--tt 也可能往下：量到 Pixel 7 繁體四維入門、Galaxy Z Flip 7 越南文四維排了下一關難度，紙只大 0.4%
  const SWITCH = 0.02;
  // 角上的小圖擺不進左欄（左欄放了前後、w 鈕，命墨維底下到搖桿不到 80 點）時，改放在紙那一塊的左上角：給它這麼大一塊（render.miniAt 的 corner，三四維的俯視圖照它縮）
  const CORNER = { w: 156, h: 104 };
  const SEC = [['TRight'], ['TRight', 'TDown'], ['TDown'], ['TLeft', 'TDown'], ['TLeft'], ['TLeft', 'TUp'], ['TUp'], ['TRight', 'TUp']];   // 扇區 0 東、1 東南、2 南……（畫面的 y 往下）
  // 角度 → 扇區：正四方各佔 ±CARD，其餘是斜的
  function sector8(a) {
    const q = ((a % TAU) + TAU) % TAU, ci = Math.round(q / (Math.PI / 2)), c = ci % 4, off = q - ci * Math.PI / 2;
    return Math.abs(off) <= CARD ? c * 2 : (c * 2 + (off > 0 ? 1 : -1) + 8) % 8;
  }
  // 推的方向 → 扇區；上一個扇區 prev 還沒出它的範圍多過 HYST 就照舊（《墨畫蒼生》的 U.dir8，死區另外算）
  function dir8(x, y, prev) {
    const a = Math.atan2(y, x);
    if (prev !== null && prev !== undefined) { let d = Math.abs(a - prev * Math.PI / 4) % TAU; if (d > Math.PI) d = TAU - d; if (d < (prev % 2 ? Math.PI / 4 - CARD : CARD) + HYST) return prev; }
    return sector8(a);
  }
  const params = new URLSearchParams(location.search);
  const forced = params.get('touch');
  const mq = window.matchMedia ? matchMedia('(hover: none) and (pointer: coarse)') : null;
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;

  const TOUCH = {
    on: false, land: false, api: null, sig: '', sk: '', pre: null, preCtx: '', joy: null, float: null,
    K: { DEAD, DZ_MIN, DZ_OFF, FOLLOW, R_MIN, CARD, HYST }, sector8, dir8,
    // 一根手指的一步（搖桿與拖紙面共用）：s = { ox, oy 中心, r 圈的半徑, sec 上一個扇區 }，手指在 (x, y)。
    // 中心照 FOLLOW 跟著拇指，算出這一下的扇區記回 s.sec；回離中心多遠（鈕照這個擺，最遠到 FOLLOW）
    step(s, x, y) {
      const re = Math.max(R_MIN, s.r), fol = re * FOLLOW, on = Math.max(DZ_MIN, re * DEAD);
      let dx = x - s.ox, dy = y - s.oy, len = Math.hypot(dx, dy);
      if (len > fol) { const k = (len - fol) / len; s.ox += dx * k; s.oy += dy * k; dx = x - s.ox; dy = y - s.oy; len = fol; }
      s.sec = len < (s.sec === null || s.sec === undefined ? on : on * DZ_OFF) ? null : dir8(dx, dy, s.sec);
      return { dx, dy };
    },
    // 扇區 → 要按著哪幾個方向
    keysOf(sec) { return sec === null || sec === undefined ? [] : SEC[sec].slice(); },
    // 把搖桿的方向接到遊戲：要按的按下去、不要的放開（遊戲停著時 keyDown 不收，下一次推動再補）
    want(list) {
      const g = TOUCH.api && TOUCH.api.game; if (!g) return;
      TOUCH.cur = list;
      for (const k of DIRK) { const on = list.indexOf(k) >= 0, has = g.keys.has(k); if (on && !has) g.keyDown(k); else if (!on && has) g.keyUp(k); }
    },
    // 搖桿的鈕：離中心多遠就擺多遠（step() 已經夾在 FOLLOW 裡）
    knob(el, dx, dy) { el.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)'; },
    setOn(on) {
      TOUCH.on = !!on;
      root.classList.toggle('touch', TOUCH.on);
      if (!TOUCH.on) { root.classList.remove('touch-land', 'touch-port', 'tstack', 'tbtn'); if ($('status')) $('status').style.maxWidth = ''; TOUCH.release(); if (TOUCH.api) { TOUCH.api.render.inset = null; TOUCH.api.render.mini = null; TOUCH.api.render.layout(); } }
      TOUCH.sig = '';
      if (TOUCH.api && TOUCH.api.changed) TOUCH.api.changed();
    },
    // 放開一切：搖桿、拖紙面、按著的鈕
    release() {
      if (TOUCH.joy) { TOUCH.joy = null; const k = document.querySelector('#tjoy .knob'); if (k) k.style.transform = ''; }
      if (TOUCH.float) { TOUCH.float = null; const f = $('tfloat'); if (f) f.classList.add('hidden'); }
      TOUCH.want([]);
      document.querySelectorAll('#tleft .tb.on, #tdash.on').forEach(b => { b.classList.remove('on'); if (TOUCH.api && b.dataset.key) TOUCH.api.game.keyUp(b.dataset.key); });
    },
    // api：{ game, render, canOrbit(), blocked(), toast(text, cls), T(zh, en, ja, vi), changed()（開關一變，起始頁重畫：入門的手機提醒）, pause()（直拿時暫停，v0.13.3） }
    init(api) {
      TOUCH.api = api;
      const hud = $('hud');
      // 左手：搖桿＋前後＋w；右下的「閃」；拖紙面時浮出來的圈
      const left = document.createElement('div'); left.id = 'tleft'; left.setAttribute('aria-hidden', 'true');
      left.innerHTML = '<div class="trow tw"><button class="tb w0" data-key="KeyY" type="button">w−</button><button class="tb w1" data-key="KeyU" type="button">w＋</button></div>' +
        '<div class="trow tz"><button class="tb" data-key="KeyQ" type="button" data-zh="前"></button><button class="tb" data-key="KeyE" type="button" data-zh="後"></button></div>' +
        '<div id="tjoy"><div class="ring"></div><div class="knob"></div></div>';
      hud.appendChild(left);
      const dash = document.createElement('button'); dash.id = 'tdash'; dash.type = 'button'; dash.dataset.key = 'KeyK'; dash.setAttribute('aria-hidden', 'true'); hud.appendChild(dash);
      const fl = document.createElement('div'); fl.id = 'tfloat'; fl.className = 'hidden'; fl.innerHTML = '<div class="knob"></div>'; hud.appendChild(fl);
      // 直拿時蓋在最上面的那一面（v0.13.3）：一支手機從直的轉成橫的
      const rot = document.createElement('div'); rot.id = 'trotate'; rot.setAttribute('role', 'alert');
      rot.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 14a46 46 0 0 1 42 27" fill="none" stroke="rgba(180,57,42,.7)" stroke-width="3" stroke-linecap="round"/><path d="M98 32l5 10-11 1" fill="none" stroke="rgba(180,57,42,.7)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<g class="ph"><rect x="40" y="26" width="40" height="70" rx="7" fill="#fffaf0" stroke="currentColor" stroke-width="3"/><rect x="45" y="34" width="30" height="50" rx="2" fill="rgba(180,57,42,.14)"/><circle cx="60" cy="89" r="2.6" fill="currentColor"/></g></svg><b></b><span></span><small></small>';   // small：鎖了直向的話先解開（v0.13.8）
      document.body.appendChild(rot);
      TOUCH.label();
      // 按著才算的鈕（前、後、w−、w＋）與一按就走的「閃」
      const hold = (b) => {
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
          if (window.SFX) SFX.init();
          b.classList.add('on'); api.game.keyDown(b.dataset.key);
          if (b.dataset.key === 'KeyK') { api.game.keyUp('KeyK'); setTimeout(() => b.classList.remove('on'), 140); }
        });
        const up = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); api.game.keyUp(b.dataset.key); };
        if (b.dataset.key !== 'KeyK') { b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up); }
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      };
      left.querySelectorAll('.tb').forEach(hold); hold(dash);
      // 搖桿：按在圈上（圈外一點也算）就抓住這根手指，按下那一點當中心、按下不走（v0.13.8），放開回中間
      const joy = $('tjoy');
      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault(); if (window.SFX) SFX.init();
        const ring = joy.querySelector('.ring'), q = ROT.pt(e.clientX, e.clientY);   // v0.13.11 直拿轉橫：手指的點換成畫面上的點，推的方向才對
        TOUCH.joy = { id: e.pointerId, ox: q.x, oy: q.y, r: ring.offsetWidth / 2, sec: null };
        try { joy.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
        joy.querySelector('.knob').style.transform = ''; TOUCH.want([]);
      });
      joy.addEventListener('pointermove', (e) => TOUCH.joyMove(e));
      const joyUp = (e) => { if (!TOUCH.joy || e.pointerId !== TOUCH.joy.id) return; TOUCH.joy = null; joy.querySelector('.knob').style.transform = ''; TOUCH.want([]); };
      joy.addEventListener('pointerup', joyUp); joy.addEventListener('pointercancel', joyUp); joy.addEventListener('lostpointercapture', joyUp);
      // 拖紙面：手指按下的地方就是搖桿的中心；中心跟著拇指挪時圈也跟著挪
      window.addEventListener('pointermove', (e) => {
        const f = TOUCH.float; if (!f || e.pointerId !== f.id) return;
        const q = ROT.pt(e.clientX, e.clientY), d = TOUCH.step(f, q.x, q.y);
        fl.style.left = f.ox.toFixed(1) + 'px'; fl.style.top = f.oy.toFixed(1) + 'px';
        TOUCH.knob(fl.querySelector('.knob'), d.dx, d.dy); TOUCH.want(TOUCH.keysOf(f.sec));
      });
      const flUp = (e) => { const f = TOUCH.float; if (!f || e.pointerId !== f.id) return; TOUCH.float = null; fl.classList.add('hidden'); TOUCH.want([]); };
      window.addEventListener('pointerup', flUp); window.addEventListener('pointercancel', flUp);
      // 開關：媒體查詢一變就跟著變（接上、拔掉滑鼠），網址指定的不變
      TOUCH.setOn(forced === '1' ? true : forced === '0' ? false : !!(mq && mq.matches));
      if (mq && !forced) { const ch = () => TOUCH.setOn(mq.matches); if (mq.addEventListener) mq.addEventListener('change', ch); else if (mq.addListener) mq.addListener(ch); }
      window.addEventListener('blur', () => TOUCH.release());
    },
    joyMove(e) {
      const j = TOUCH.joy; if (!j || e.pointerId !== j.id) return;
      const q = ROT.pt(e.clientX, e.clientY), d = TOUCH.step(j, q.x, q.y);
      TOUCH.knob(document.querySelector('#tjoy .knob'), d.dx, d.dy); TOUCH.want(TOUCH.keysOf(j.sec));
    },
    // 紙上按下去：一維、二維拿來走就接手，回 true；三維、四維照舊是偷看（ui.js 的 drag）
    canvasDown(e) {
      if (!TOUCH.on || e.pointerType === 'mouse') return false;
      const api = TOUCH.api, g = api.game;
      if (g.state !== 'play' || api.blocked() || !g.p || g.dim === 0) return false;
      if (!TOUCH.land || api.canOrbit()) return false;
      const fl = $('tfloat');
      const q = ROT.pt(e.clientX, e.clientY);
      fl.style.left = q.x + 'px'; fl.style.top = q.y + 'px'; fl.querySelector('.knob').style.transform = ''; fl.classList.remove('hidden');
      TOUCH.float = { id: e.pointerId, ox: q.x, oy: q.y, r: (fl.offsetWidth || 112) / 2, sec: null };
      return true;
    },
    // v0.14.13 x0 到 x1 這一段上面的介面（命墨維、狀態框、右上的鈕）最低到哪裡：塗的命條只讓開它自己那麼寬上面的（ui.js）；沒有就 0
    hudBottom(x0, x1) {
      const r = (el) => el && !el.classList.contains('hidden') && el.offsetParent !== null ? ROT.rect(el) : null;
      return Math.max(0, ...[$('bars'), $('status'), document.querySelector('#topright .hudbtns')].map(r).filter(q => q && q.right > x0 + 1 && q.left < x1 - 1).map(q => q.bottom));
    },
    // 鈕上的字跟著語言（前、後、閃）
    label() {
      const T = TOUCH.api.T;
      document.querySelectorAll('#tleft .tz .tb').forEach((b, i) => { b.textContent = i ? T('後', 'Back', '後', 'Lùi') : T('前', 'Fwd', '前', 'Tiến'); b.toggleAttribute('data-noconv', EN.on); });
      const d = $('tdash'); d.textContent = T('閃', 'Dash', '回避', 'Né'); d.toggleAttribute('data-noconv', EN.on);
      const r = $('trotate');
      if (r) { r.querySelector('b').textContent = T('把手機橫過來', 'Turn your phone sideways', 'スマホを横向きに', 'Hãy xoay ngang điện thoại'); r.querySelector('span').textContent = T('這個遊戲橫著玩：左手走，右手寫。', 'This game is played in landscape: left thumb walks, right thumb writes.', 'このゲームは横画面で遊ぶ：左手で歩き、右手で書く。', 'Trò chơi này chơi màn hình ngang: tay trái đi, tay phải viết.'); r.toggleAttribute('data-noconv', EN.on); r.querySelector('small').textContent = T('轉了沒反應的話，手機可能鎖了直向：先從控制中心（Android 是快速設定）解開。', 'Nothing happens? Your phone may be locked to portrait: unlock rotation in Control Center (Quick Settings on Android).', '回しても変わらないときは、画面の向きがロックされているかも：コントロールセンター（Android はクイック設定）で解除を。', 'Xoay mà không đổi? Có thể điện thoại đang khóa xoay dọc: hãy mở khóa xoay trong Trung tâm điều khiển (Android: Cài đặt nhanh).'); }
      TOUCH.sig = '';
    },
    // 每一幀看一次：橫直、章、十三筆、畫面大小變了，就重排、重量紙能放多大（直拿只蓋板子、不排）
    frame() {
      if (!TOUCH.on || !TOUCH.api) return;
      if ((TOUCH.joy || TOUCH.float) && TOUCH.cur && TOUCH.cur.length) TOUCH.want(TOUCH.cur);   // 暫停、開面板會清掉按著的方向；手指還按著，接著打時補回來
      const api = TOUCH.api, g = api.game, r = api.render, w = ROT.W(), h = ROT.H();   // v0.13.11：畫面的寬高（直拿轉橫時是螢幕的高寬）
      // 遊戲中從橫的轉成直的（畫面跟著轉成橫的）：手換了拿法，先停下來（同 v0.13.3 直拿時暫停），按繼續接著打
      if (TOUCH.flips !== ROT.flips) { const was = TOUCH.flips; TOUCH.flips = ROT.flips; if (was !== undefined && ROT.on()) { TOUCH.release(); if (api.pause) api.pause(); } }
      const land = w > h, bar = $('strokebar'), x13 = bar.classList.contains('x13'), bot = $('bottom');
      // 直拿（v0.13.3）：蓋上「把手機橫過來」；手指全放開，打到一半就暫停，紙不重排（轉回來再量）
      if (!land) {
        if (TOUCH.land || !root.classList.contains('touch-port')) { root.classList.add('touch-port'); root.classList.remove('touch-land'); TOUCH.land = false; TOUCH.sig = ''; TOUCH.release(); }
        if (api.pause) api.pause();
        return;
      }
      root.classList.remove('touch-port');
      const hgt = (id) => { const e = $(id); return e ? Math.round(e.offsetHeight / 6) + ',' + Math.round(e.offsetWidth / 12) : ''; };   // 狀態框、筆跡欄一長大就重量
      // v0.14.13 分兩段記：ctx 是版面（畫面、章、關的狀態、語言、筆跡欄、左欄、筆盤），後面是字會跟著打仗變的命墨維、右上那一欄、狀態框自己（排到鈕底下時它變寬不一定撐寬那一欄）。
      // 只有後面那段變了（命掉了、敵的數一變、眼觀六路那一行、排了下一關的難度），紙照下面 keep 那一條：原本的紙還碰不到介面就不動
      const ctx = [w, h, land, g.dim, x13, g.state, EN.lang, hgt('bottom'), hgt('tleft'), hgt('strokebar')].join('|');
      const sig = ctx + '|' + hgt('bars') + '|' + hgt('topright') + '|' + hgt('status') + '|' + (api.statKey ? api.statKey() : '');   // v0.14.14 排了、取消了下一關的難度：當場挑狀態框的寫法
      if (sig === TOUCH.sig) return;
      const keep = TOUCH.ctx === ctx && g.dim !== 0;
      TOUCH.sig = sig; TOUCH.ctx = ctx; TOUCH.land = land;
      root.classList.add('touch-land'); root.classList.toggle('tx13', x13);
      root.dataset.tdim = g.dim;
      if (g.state === 'start') { r.inset = null; r.mini = null; TOUCH.kept = null; r.layout(); return; }
      // v0.14.15 量的時候狀態框照原本的寫（名字可能斷在字中間）：排法、紙都跟原本一模一樣；排好了（最後）再照這個寬挑不斷的寫法（ui.js 的 statPick()：寬高跟原本一樣才換）
      if (api.statLoose) api.statLoose(true);
      // 量：版面先照新的 class 排好，再讀各塊的位置
      const rect = (el) => el && !el.classList.contains('hidden') && el.offsetParent !== null ? ROT.rect(el) : null;
      // 橫拿：右上那一排（鈕＋狀態框）不能伸到命墨條上，太長就讓狀態框折行
      const br = rect($('bars')), tr = $('topright'), st = $('status'), btns = tr.querySelector('.hudbtns'), cap = br ? Math.max(200, w - br.right - 16) : 0;
      tr.style.maxWidth = cap ? cap + 'px' : '';
      // v0.14.12 鈕列比那一欄寬（越南文三維、四維在第一代 SE 上：四顆鈕 302 點、那一欄 293 點）：狀態框在鈕旁邊時鈕伸到命墨維的數字上，排到鈕底下時鈕字又折成兩行。
      // 照鈕本來的寬量（甲：鈕不縮），放不下就一定把每顆鈕左右的留白收窄（html.tbtn，8 → 5 點），字不換；放得下時收不收照下面的排法挑
      let tight = false;
      if (btns && st) { root.classList.remove('tbtn', 'tstack'); st.style.maxWidth = ''; const q = rect(btns); tight = !!(cap && q && q.right - q.left > cap + 0.5); root.classList.toggle('tbtn', tight); }
      const L = rect($('tleft')), P = rect(bar);
      const l = L ? L.right + 8 : 12, rr = P ? w - P.left + 8 : 12, b = Math.max(10, h - (rect(bot) ? rect(bot).top : h) + 6);
      // 紙的上緣只看橫向疊在紙那一塊（l 到 w − rr）上的東西：狀態框整個在筆盤那一欄上面，就不必把紙往下推
      const topOver = (x0, x1) => Math.max(0, ...[$('bars'), st, btns].map(rect).filter(q => q && q.right > x0 + 1 && q.left < x1 - 1).map(q => q.bottom)) + 6;
      const lap = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top));
      // v0.14.13 紙的大小照真正畫出來的紙算（使用者：「要的 一次改好」）。原本命墨維、狀態框、右上的鈕只要橫向碰到紙那一塊（l 到 w − rr），就把紙推到它底下；
      // 可是紙被高度限住時比那一塊窄（置中、兩邊空著），三維、四維又只畫中間那一塊正方形（R.H 見方，電腦的 layoutHud 同一條）——
      // Pixel 9 越南文「入門」三維，狀態框從 577 點起、紙的右緣只到 444 點，碰不到也照樣把紙推到它底下，紙小了兩成。
      // 改成照紙的寬算哪些框擋著紙：二維、一維 24 格，三維、四維中間 14 格，置中在那一塊的中線，左右各留 GAP 點（命墨維、狀態框的字會變，多留 GAP_TXT）；
      // 紙越大越寬、碰到的框越多、上緣越低，挑放得下的最大的那一個。只看原本那一塊碰得到的框，所以紙只會比原本大、只會往上挪。
      // 零維照舊（只畫中間一格米字格，序章面板照 --tt 往下長，room0() 量空處）。
      // 回 { T 紙一格幾點, t 紙那一塊的上緣, tIn 原本的上緣（整塊）, Tin 原本的紙（同 render.layout：一格不到 8 點墊到 8、那一塊不到 60 點照 60 算） }
      const W0 = Math.max(60, w - l - rr), cx = l + W0 / 2, half = (g.dim >= 3 ? R.H : R.W) / 2;
      // 角上的小圖放左上：命墨維底下、搖桿上面；四維左手多一排 w 鈕擺不下（不到 80 點：三維俯視圖最小那一格 56 點加上 13 點的標題，v0.13.8），就放進紙那一塊的左上角
      const mt = topOver(8, Math.max(9, l - 6)), colH = (L ? L.top : h) - mt - 6, corner = colH < 80;
      // v0.14.13 紙左上角那一種小圖會擺在哪（照 render.miniAt 的 corner：靠左 l + 4，上緣讓開它那幾欄上面的介面再空 10 點；連框外 3 點的絹圈）：
      // 三維、四維是俯視圖（四維連左邊的 w 尺，SPACE.miniSize），二維是莫比烏斯小環與展開圖（擺在同一處，取大的 150×96），一維、零維沒有。
      // 紙變大時也不碰它——量到紙升上去、變寬以後，Galaxy S9+、iPhone 11 Pro 三維中間那一塊的左上多被它蓋掉一條（最多 4.8%）
      const cornerBox = () => {
        if (!corner || g.dim < 2) return null;
        const z = g.dim >= 3 && window.SPACE ? SPACE.miniSize(r, g, CORNER) : { w: 150, h: 96 }, x0 = l + 4;
        const y0 = Math.max(8, ...[$('bars'), st, btns].map(rect).filter(q => q && q.right > x0 + 1 && q.left < x0 + z.w - 1).map(q => q.bottom + 10));
        return { left: x0 - 3, top: y0 - 3, right: x0 + z.w + 3, bottom: y0 + z.h + 3 };
      };
      const place = () => {
        const qs = [[$('bars'), GAP + GAP_TXT], [st, GAP + GAP_TXT], [btns, GAP]].map(([e, gp]) => [rect(e), gp]).filter(([q]) => q && q.right > l + 1 && q.left < w - rr - 1);
        const tIn = Math.max(0, ...qs.map(([q]) => q.bottom)) + 6, Tin = Math.max(8, Math.min(W0 / R.W, Math.max(60, h - b - tIn) / R.H)), old = { T: Tin, t: tIn, tIn, Tin };
        if (g.dim === 0) return old;
        // 紙左上角的小圖也算一個框（不算進原本的上緣）：紙寬到碰到它，就得整個在它底下
        const mb = cornerBox(), thr = (mb ? [...qs, [mb, GAP]] : qs).map(([q, gp]) => [q, (Math.max(q.left - cx, cx - q.right) - gp) / half]);   // T 大過它，紙（連左右留的空）就碰到這個框
        const topAt = (T) => Math.max(0, ...thr.filter(([, k]) => k < T - 1e-6).map(([q]) => q.bottom)) + 6;
        let T = 0;
        for (const Tc of [W0 / R.W, ...thr.map(([, k]) => k).filter(k => k > 0 && k < W0 / R.W)]) T = Math.max(T, Math.min(Tc, (h - b - topAt(Tc)) / R.H));
        if (T < Tin + 1e-6) return old;   // 不比原本大（擠到一格不到 8 點也是）：照原本的，紙照舊從所有框底下起
        return { T, t: topAt(T), tIn, Tin };
      };
      // v0.13.8：字放大到 13 點後，外文的狀態框擠在鈕旁邊會折成細長一條（越南文三維折到七行、壓到筆盤，紙縮成一格不到 10 點）。
      // 三種排法各量一次，挑紙的上緣最高的，而且狀態框不壓到筆盤：
      //   甲 狀態框在鈕旁邊（原本的）；乙 狀態框收窄到筆盤那一欄，整個在筆盤上面；丙 狀態框排到鈕底下、撐滿那一欄；丁 排到鈕底下、收窄到筆盤那一欄
      // v0.14.12 四種都壓到筆盤時，原本留第一種（甲），第一代 SE 越南文三維正是最差的那一種：狀態框擠成 18 點寬的一條、伸出畫面 170 點、蓋住 3 6 9 那一欄。
      // 改成挑壓得最少的：狀態框疊在筆盤（連上緣那 4 點）上的面積，加上伸出畫面的面積；一樣少再挑紙的上緣高的。
      // 鈕放得下時，四種再各試一次收窄鈕的留白（鈕窄 24 點，狀態框在鈕旁邊就寬 24 點、少折一兩行）：越南文三維在 Pixel 9、Galaxy Z Flip 7 上，
      // 鈕不收時四種都壓到筆盤、只好排到鈕底下、紙小兩成；收了狀態框在鈕旁邊放得下、紙不變。一樣好就不收（照舊的樣子）
      // v0.14.13 每一種排法照 place() 量紙多大：不壓筆盤的先、紙大的先（一格多 0.01 點以上）；一樣大再挑原本的上緣（tIn，--tt：正上方的提示、教程框、序章面板照它）高的，
      // 再一樣才比紙那一塊的上緣（原本只比上緣；紙被寬度限住時每一種都一樣大，照舊挑原本挑的那一種，提示才不會跟著往下）。
      // 挑出來的跟原本的規則挑的不是同一種時，另要紙大 SWITCH 以上才換（迴圈後面那一行）
      const better = (a, c) => a.T > c.T + 0.01 || (a.T > c.T - 0.01 && (a.tIn < c.tIn - 1 || (a.tIn <= c.tIn + 1 && a.t < c.t - 1)));
      const pick = (a, c) => !c || (a.ok ? !c.ok || better(a, c) : !c.ok && (a.cost < c.cost - 1 || (a.cost <= c.cost + 1 && better(a, c))));
      const evalArr = (tb, stack, sw) => {
        root.classList.toggle('tbtn', tb); root.classList.toggle('tstack', stack); st.style.maxWidth = sw;
        const q = rect(st), pl = place(), ok = !q || !P || q.bottom + 4 <= P.top;
        const cost = ok ? 0 : lap(q, { left: P.left, top: P.top - 4, right: P.right, bottom: P.bottom }) + (q.right - q.left) * Math.max(0, q.bottom - h) + (q.bottom - q.top) * Math.max(0, -q.left);
        return { tb, stack, sw, T: pl.T, t: pl.t, tIn: pl.tIn, Tin: pl.Tin, ok, cost };
      };
      // 原本（v0.14.12）怎麼挑：不壓筆盤的先、壓得少的先，再挑原本的上緣高的
      const pickOld = (a, c) => !c || (a.ok ? !c.ok || a.tIn < c.tIn - 1 : !c.ok && (a.cost < c.cost - 1 || (a.cost <= c.cost + 1 && a.tIn < c.tIn - 1)));
      // 挑一種排法（狀態框照它現在的字量），套上它的 class，回傳它
      const choose = () => {
        let best = null, old = null;
        const col = Math.max(120, rr - 14) + 'px';
        for (const tb of tight ? [true] : [false, true]) for (const [stack, sw] of [[false, ''], [false, col], [true, ''], [true, col]]) { const c = evalArr(tb, stack, sw); if (pick(c, best)) best = c; if (pickOld(c, old)) old = c; }
        // 原本挑的那一種，紙照新的量法也可能變大（old.T）；換別種要比它再大 SWITCH 以上（都壓到筆盤時兩邊壓得一樣少，SWITCH 照樣算）
        if (best !== old && best.T < old.T * (1 + SWITCH)) best = old;
        // v0.14.13 keep：版面沒變、只有字跟著打仗變的那幾塊變了（命掉了、敵的數一變、眼觀六路那一行、排了下一關的難度）——
        // 紙卡在命墨維或狀態框旁邊時照字寬重算，命一掉、敵的數一變紙就跟著縮放（三維整個鏡頭跟著拉近拉遠）。所以原本那一種排法、原本的紙（K）只要
        //   還碰不到介面（左右照舊留 GAP；排的時候多留的 GAP_TXT 就是給這時候用的）、不比新挑的更壓筆盤、不比原本的規則（v0.14.12）現在排出來的紙小，
        //   紙跟新挑的一樣大時原本的上緣也不比它低，
        // 就留著：打到一半紙只在被介面碰到時縮、只在原本的規則也會變大時（狀態框少了一行）變大
        const K = keep ? TOUCH.kept : null;
        if (K && (K.tb || !tight) && K.T >= old.Tin - 0.01) {
          const c = Object.assign(evalArr(K.tb, K.stack, K.sw), { T: K.T, t: K.t }), kx = half * K.T;
          const clear = [...[$('bars'), st, btns].map(rect), cornerBox()].every(q => !q || q.right <= l + 1 || q.left >= w - rr - 1 || q.bottom + 6 <= K.t + 0.5 || Math.max(q.left - cx, cx - q.right) - GAP >= kx - 1e-6);
          if (clear && (c.ok || (!best.ok && c.cost <= best.cost + 1)) && (Math.abs(best.T - K.T) > 0.01 || c.tIn <= best.tIn + 1)) best = c;
        }
        root.classList.toggle('tbtn', best.tb); root.classList.toggle('tstack', best.stack); st.style.maxWidth = best.sw;
        return best;
      };
      let best = null;
      // v0.14.14 排了、取消了、換了一對難度（api.statKey() 變了）：先回到排之前的排法再挑（版面沒換過才回：TOUCH.preCtx）——
      // 為了寫全才換了排法的（下面那一條），取消了狀態框照舊回原處；換一對難度也從原本的排法量起。同一回裡（敵的數一變）照舊留著現在的排法，不來回跳
      const sk = api.statKey ? api.statKey() : '';
      if (sk !== TOUCH.sk) {
        if (TOUCH.pre && TOUCH.preCtx === ctx) TOUCH.kept = TOUCH.pre;
        TOUCH.pre = sk ? TOUCH.kept : null; TOUCH.preCtx = ctx; TOUCH.sk = sk;
      }
      if (st && btns) {
        // v0.14.14 手機上排了下一關換難度（使用者：「要的 一次改好」）：狀態框的難度那一段有三種寫法——0「入門 → 通透」、1「入門 → …」、2「入門」（跟沒排一樣）。
        // 原本照電腦寫「入門（下一關 通透）」，狀態框多折一行就壓到筆盤、排到鈕底下，紙一下縮兩成；只寫成「入門 → 通透」，英文、越南文在幾台手機上照樣縮（§2.73）。
        // 三種各排一次，挑最長、而版面跟寫「入門」時一樣的那一種（same）：
        //   紙一樣大、在一樣的地方；排法（鈕收不收、在鈕旁邊或底下、收不收窄）一樣；不多壓筆盤、不多伸出畫面；
        //   角上的小圖、塗的命條（api.bossSpan()）上面的介面不變低；右上那排鈕照舊在頂上那一行；--tt 最多低一行（狀態框的行高）。
        //   狀態框在鈕旁邊時，它一寬鈕就跟著往左挪（敵的數多一位時本來就這樣）；第一版連這樣也不准，iPhone 13 繁簡日二維就只能寫「入門」，
        //   可是那裡原本寫「入門（下一關 通透）」紙也不縮，反而看不到排了什麼。
        //   --tt 低一行：狀態框橫跨紙那一塊時，它多一行，正上方的提示、教程框、成就卡跟著往下讓（只准 --tt 不動的話，Pixel 9 英文三維也只能寫「入門」）。
        // 排法不換就只能寫「入門」時（iPhone 13、Pixel 9 英文二維：鈕離命墨維只空 3、8 點，狀態框一寬鈕就壓到命墨維），才准換排法（near：其餘照舊），
        // 多半是狀態框收窄到筆盤那一欄、多折幾行。寫得出「入門 → …」就不換：不為了寫全讓狀態框換個樣子。排難度是在暫停面板裡，回到遊戲時已經排好了。
        // 同一回只往短的換（ui.js 的 statForm()）；取消了、換了一對難度，從排之前的排法重挑（上面 TOUCH.pre 那一條）
        const f0 = api.statForm ? api.statForm() : null;
        // 沒排（或剛取消）：先照現在的難度把狀態框的字寫好再量——hud() 在這之後才寫，剛取消的那一幀狀態框還是排了的字，會照那個長度挑排法
        if (f0 === null) { if (api.statSync) api.statSync(); best = choose(); TOUCH.form = null; }
        else {
          const lh = parseFloat(getComputedStyle(st).lineHeight) || 16;
          const snap = (c) => { const mb = cornerBox(), sp = api.bossSpan ? api.bossSpan() : null, bq = rect(btns); return { c, mb: mb ? mb.top : -1, mt: topOver(8, Math.max(9, l - 6)), hb: sp ? TOUCH.hudBottom(sp[0], sp[1]) : -1, by: bq ? bq.top : -1 }; };
          const near = (a, z) => Math.abs(a.c.T - z.c.T) <= 0.01 && Math.abs(a.c.t - z.c.t) <= 0.5 && (a.c.ok || !z.c.ok) && a.c.cost <= z.c.cost + 1 &&
            Math.abs(a.mb - z.mb) <= 0.5 && Math.abs(a.mt - z.mt) <= 0.5 && Math.abs(a.hb - z.hb) <= 0.5 && Math.abs(a.by - z.by) <= 0.5 && a.c.tIn <= z.c.tIn + lh + 0.5;
          const same = (a, z) => near(a, z) && a.c.tb === z.c.tb && a.c.stack === z.c.stack && a.c.sw === z.c.sw;
          api.statForm(2); const s2 = snap(best = choose());
          let f = 2, at = 2, alt = null;
          for (const c of [0, 1]) {
            if (c < f0) continue;
            api.statForm(at = c); const sc = snap(choose());
            if (same(sc, s2)) { f = c; best = sc.c; break; }
            if (!alt && near(sc, s2)) alt = { c, sc };
          }
          if (f === 2 && alt) {
            if (at !== alt.c) { api.statForm(at = alt.c); const sc = snap(choose()); alt = near(sc, s2) ? { c: alt.c, sc } : null; }
            if (alt) { f = alt.c; best = alt.sc.c; }
          }
          if (f === 2 && at !== 2) { api.statForm(2); best = choose(); }
          TOUCH.form = f;
        }
      }
      TOUCH.kept = best && g.dim !== 0 ? best : null;
      const pl = best || place(), top = pl.tIn;   // top：原本的上緣（--tt）；紙照 pl.t、pl.T 排
      TOUCH.tt = top;
      {
        // 值一樣就留著同一個物件（ui.js 的塗的命條照它認「同一個版面」）
        const ni = { t: pl.t, b, l, r: rr, T: pl.T };
        if (!r.inset || ['t', 'b', 'l', 'r', 'T'].some(k => !(Math.abs(r.inset[k] - ni[k]) < 1e-6))) r.inset = ni;
        // v0.14.12 紙的左上角那一種靠左擺、上緣照它自己那幾欄上面的介面（render.miniAt 的 corner、over）
        const over = [$('bars'), st, btns].map(rect).filter(Boolean).map(q => ({ l: q.left, r: q.right, b: q.bottom }));
        r.mini = !corner ? { x: 8, y: mt, w: Math.max(96, l - 14), h: colH } : { x: l + 4, y: 8, w: CORNER.w, h: CORNER.h, corner: true, over };
        root.style.setProperty('--tl', l + 'px'); root.style.setProperty('--tr', rr + 'px');
      }
      root.style.setProperty('--tt', top + 'px');
      r.layout();
      if (api.statLoose) api.statLoose(false);
    },
  };
  window.TOUCH = TOUCH;
})();
