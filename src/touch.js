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
    on: false, land: false, api: null, sig: '', joy: null, float: null,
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
      const sig = [w, h, land, g.dim, x13, g.state, EN.lang, hgt('bottom'), hgt('topright'), hgt('bars'), hgt('tleft'), hgt('strokebar')].join('|');
      if (sig === TOUCH.sig) return;
      TOUCH.sig = sig; TOUCH.land = land;
      root.classList.add('touch-land'); root.classList.toggle('tx13', x13);
      root.dataset.tdim = g.dim;
      if (g.state === 'start') { r.inset = null; r.mini = null; r.layout(); return; }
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
      // v0.13.8：字放大到 13 點後，外文的狀態框擠在鈕旁邊會折成細長一條（越南文三維折到七行、壓到筆盤，紙縮成一格不到 10 點）。
      // 三種排法各量一次，挑紙的上緣最高的，而且狀態框不壓到筆盤：
      //   甲 狀態框在鈕旁邊（原本的）；乙 狀態框收窄到筆盤那一欄，整個在筆盤上面；丙 狀態框排到鈕底下、撐滿那一欄；丁 排到鈕底下、收窄到筆盤那一欄
      // v0.14.12 四種都壓到筆盤時，原本留第一種（甲），第一代 SE 越南文三維正是最差的那一種：狀態框擠成 18 點寬的一條、伸出畫面 170 點、蓋住 3 6 9 那一欄。
      // 改成挑壓得最少的：狀態框疊在筆盤（連上緣那 4 點）上的面積，加上伸出畫面的面積；一樣少再挑紙的上緣高的。
      // 鈕放得下時，四種再各試一次收窄鈕的留白（鈕窄 24 點，狀態框在鈕旁邊就寬 24 點、少折一兩行）：越南文三維在 Pixel 9、Galaxy Z Flip 7 上，
      // 鈕不收時四種都壓到筆盤、只好排到鈕底下、紙小兩成；收了狀態框在鈕旁邊放得下、紙不變。一樣好就不收（照舊的樣子）
      let best = null;
      if (st && btns) {
        const col = Math.max(120, rr - 14) + 'px';
        for (const tb of tight ? [true] : [false, true]) for (const [stack, sw] of [[false, ''], [false, col], [true, ''], [true, col]]) {
          root.classList.toggle('tbtn', tb); root.classList.toggle('tstack', stack); st.style.maxWidth = sw;
          const q = rect(st), t = topOver(l, w - rr), ok = !q || !P || q.bottom + 4 <= P.top;
          const cost = ok ? 0 : lap(q, { left: P.left, top: P.top - 4, right: P.right, bottom: P.bottom }) + (q.right - q.left) * Math.max(0, q.bottom - h) + (q.bottom - q.top) * Math.max(0, -q.left);
          if (!best || (ok ? !best.ok || t < best.t - 1 : !best.ok && (cost < best.cost - 1 || (cost <= best.cost + 1 && t < best.t - 1)))) best = { tb, stack, sw, t, ok, cost };
        }
        root.classList.toggle('tbtn', best.tb); root.classList.toggle('tstack', best.stack); st.style.maxWidth = best.sw;
      }
      const top = topOver(l, w - rr);
      {
        r.inset = { t: top, b, l, r: rr };
        // 角上的小圖放左上：命墨維底下、搖桿上面；四維左手多一排 w 鈕擺不下，就放進紙的左上角
        // 80：三維俯視圖最小那一格（56）加上 13 點的標題（v0.13.8）
        const mt = topOver(8, Math.max(9, l - 6)), colH = (L ? L.top : h) - mt - 6;
        // v0.14.12 紙的左上角那一種靠左擺、上緣照它自己那幾欄上面的介面（render.miniAt 的 corner、over）
        const over = [$('bars'), st, btns].map(rect).filter(Boolean).map(q => ({ l: q.left, r: q.right, b: q.bottom }));
        r.mini = colH >= 80 ? { x: 8, y: mt, w: Math.max(96, l - 14), h: colH } : { x: l + 4, y: 8, w: 156, h: 104, corner: true, over };
        root.style.setProperty('--tl', l + 'px'); root.style.setProperty('--tr', rr + 'px');
      }
      root.style.setProperty('--tt', top + 'px');
      r.layout();
    },
  };
  window.TOUCH = TOUCH;
})();
