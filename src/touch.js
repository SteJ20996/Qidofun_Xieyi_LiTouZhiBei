// touch.js —— 手機觸控（v0.13）。使用者：「優化手機版本遊戲介面，適合玩家用手機玩，上方（或者左右）羅列十至十三個筆畫按鍵」，
// 看過三種示意圖後照我的建議定：
//   橫式「左手走、右手寫」：左下搖桿（三維多「前」「後」、四維多「w−」「w＋」），右下筆盤照電話撥號排（1–9、0；十三筆時 I O P 一欄在左），
//     筆盤右下角一顆「閃」；上方一排是命墨維與關名。
//   直式「筆盤在下」：兩排五鍵（十三筆時 I O P 一排在上），按住紙面拖著走；紙比較小，第二章起提示一次「橫過來玩」，但照樣能玩。
// 筆盤就是原本的十筆列（#strokebar）換個排法，鎖、下一筆、引導、閃一下都照舊；這裡只管搖桿、按鈕、拖紙面，以及量出紙能放多大（render.inset）。
// 只在觸控螢幕（hover: none 且 pointer: coarse）開；網址 ?touch=1／?touch=0 強制開關（測試用）。鍵盤照舊能用。
(function () {
  'use strict';
  const DEAD = 0.28;   // 搖桿推不到半徑的這麼多成，算沒推
  const AXIS = 0.38;   // 八方向：往右的成分過這個值才算往右（約 67.5° 一格，斜的兩軸都算）
  const DIRK = ['TLeft', 'TRight', 'TUp', 'TDown'];   // game.js 的 DIRS 認這四個
  const params = new URLSearchParams(location.search);
  const forced = params.get('touch');
  const mq = window.matchMedia ? matchMedia('(hover: none) and (pointer: coarse)') : null;
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;

  const TOUCH = {
    on: false, land: false, api: null, sig: '', joy: null, float: null, hinted: false,
    // 推往 (dx, dy)、半徑 rad：回這一下要按著哪幾個方向
    dirs(dx, dy, rad) {
      const l = Math.hypot(dx, dy); if (l < DEAD * rad) return [];
      const c = dx / l, s = dy / l, out = [];
      if (c > AXIS) out.push('TRight'); else if (c < -AXIS) out.push('TLeft');
      if (s > AXIS) out.push('TDown'); else if (s < -AXIS) out.push('TUp');
      return out;
    },
    // 把搖桿的方向接到遊戲：要按的按下去、不要的放開（遊戲停著時 keyDown 不收，下一次推動再補）
    want(list) {
      const g = TOUCH.api && TOUCH.api.game; if (!g) return;
      TOUCH.cur = list;
      for (const k of DIRK) { const on = list.indexOf(k) >= 0, has = g.keys.has(k); if (on && !has) g.keyDown(k); else if (!on && has) g.keyUp(k); }
    },
    // 搖桿的鈕跟著手指（夾在圈裡）
    knob(el, dx, dy, rad) {
      const l = Math.hypot(dx, dy), k = l > rad ? rad / l : 1;
      el.style.transform = 'translate(' + (dx * k).toFixed(1) + 'px,' + (dy * k).toFixed(1) + 'px)';
    },
    setOn(on) {
      TOUCH.on = !!on;
      root.classList.toggle('touch', TOUCH.on);
      if (!TOUCH.on) { root.classList.remove('touch-land', 'touch-port'); TOUCH.release(); if (TOUCH.api) { TOUCH.api.render.inset = null; TOUCH.api.render.mini = null; TOUCH.api.render.layout(); } }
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
    // api：{ game, render, canOrbit(), blocked(), toast(text, cls), T(zh, en, ja, vi), changed()（開關一變，起始頁重畫：入門的手機提醒） }
    init(api) {
      TOUCH.api = api;
      const hud = $('hud');
      // 左手：搖桿＋前後＋w；右下的「閃」；直式拖紙面時浮出來的圈
      const left = document.createElement('div'); left.id = 'tleft'; left.setAttribute('aria-hidden', 'true');
      left.innerHTML = '<div class="trow tw"><button class="tb w0" data-key="KeyY" type="button">w−</button><button class="tb w1" data-key="KeyU" type="button">w＋</button></div>' +
        '<div class="trow tz"><button class="tb" data-key="Space" type="button" data-zh="前"></button><button class="tb" data-key="KeyB" type="button" data-zh="後"></button></div>' +
        '<div id="tjoy"><div class="ring"></div><div class="knob"></div></div>';
      hud.appendChild(left);
      const dash = document.createElement('button'); dash.id = 'tdash'; dash.type = 'button'; dash.dataset.key = 'KeyK'; dash.setAttribute('aria-hidden', 'true'); hud.appendChild(dash);
      const fl = document.createElement('div'); fl.id = 'tfloat'; fl.className = 'hidden'; fl.innerHTML = '<div class="knob"></div>'; hud.appendChild(fl);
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
      // 搖桿：按在圈上（圈外一點也算）就抓住這根手指，放開回中間
      const joy = $('tjoy');
      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault(); if (window.SFX) SFX.init();
        const r = joy.getBoundingClientRect();
        TOUCH.joy = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, rad: r.width * 0.36 };
        try { joy.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
        TOUCH.joyMove(e);
      });
      joy.addEventListener('pointermove', (e) => TOUCH.joyMove(e));
      const joyUp = (e) => { if (!TOUCH.joy || e.pointerId !== TOUCH.joy.id) return; TOUCH.joy = null; joy.querySelector('.knob').style.transform = ''; TOUCH.want([]); };
      joy.addEventListener('pointerup', joyUp); joy.addEventListener('pointercancel', joyUp); joy.addEventListener('lostpointercapture', joyUp);
      // 拖紙面：手指按下的地方就是搖桿的中心
      window.addEventListener('pointermove', (e) => {
        const f = TOUCH.float; if (!f || e.pointerId !== f.id) return;
        const dx = e.clientX - f.x, dy = e.clientY - f.y;
        TOUCH.knob(fl.querySelector('.knob'), dx, dy, f.rad); TOUCH.want(TOUCH.dirs(dx, dy, f.rad));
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
      const dx = e.clientX - j.cx, dy = e.clientY - j.cy;
      TOUCH.knob(document.querySelector('#tjoy .knob'), dx, dy, j.rad); TOUCH.want(TOUCH.dirs(dx, dy, j.rad));
    },
    // 紙上按下去：要拿來走（直式；橫式的一維、二維）就接手，回 true；三維、四維的橫式照舊是偷看（ui.js 的 drag）
    canvasDown(e) {
      if (!TOUCH.on || e.pointerType === 'mouse') return false;
      const api = TOUCH.api, g = api.game;
      if (g.state !== 'play' || api.blocked() || !g.p || g.dim === 0) return false;
      if (TOUCH.land && api.canOrbit()) return false;
      const rad = 46;
      TOUCH.float = { id: e.pointerId, x: e.clientX, y: e.clientY, rad };
      const fl = $('tfloat'); fl.style.left = e.clientX + 'px'; fl.style.top = e.clientY + 'px'; fl.querySelector('.knob').style.transform = ''; fl.classList.remove('hidden');
      return true;
    },
    // 鈕上的字跟著語言（前、後、閃）
    label() {
      const T = TOUCH.api.T;
      document.querySelectorAll('#tleft .tz .tb').forEach((b, i) => { b.textContent = i ? T('後', 'Back', '後', 'Lùi') : T('前', 'Fwd', '前', 'Tiến'); b.toggleAttribute('data-noconv', EN.on); });
      const d = $('tdash'); d.textContent = T('閃', 'Dash', '回避', 'Né'); d.toggleAttribute('data-noconv', EN.on);
      TOUCH.sig = '';
    },
    // 每一幀看一次：橫直、章、十三筆、畫面大小變了，就重排、重量紙能放多大
    frame() {
      if (!TOUCH.on || !TOUCH.api) return;
      if ((TOUCH.joy || TOUCH.float) && TOUCH.cur && TOUCH.cur.length) TOUCH.want(TOUCH.cur);   // 暫停、開面板會清掉按著的方向；手指還按著，接著打時補回來
      const api = TOUCH.api, g = api.game, r = api.render, w = innerWidth, h = innerHeight;
      const land = w > h, bar = $('strokebar'), x13 = bar.classList.contains('x13'), bot = $('bottom');
      const hgt = (id) => { const e = $(id); return e ? Math.round(e.offsetHeight / 6) + ',' + Math.round(e.offsetWidth / 12) : ''; };   // 狀態框、筆跡欄一長大就重量
      const sig = [w, h, land, g.dim, x13, g.state, EN.lang, hgt('bottom'), hgt('topright'), hgt('bars'), hgt('tleft')].join('|');
      if (sig === TOUCH.sig) return;
      TOUCH.sig = sig; TOUCH.land = land;
      root.classList.toggle('touch-land', land); root.classList.toggle('touch-port', !land); root.classList.toggle('tx13', x13);
      root.dataset.tdim = g.dim;
      if (g.state === 'start') { r.inset = null; r.mini = null; r.layout(); return; }
      // 量：版面先照新的 class 排好，再讀各塊的位置
      const rect = (el) => el && !el.classList.contains('hidden') && el.offsetParent !== null ? el.getBoundingClientRect() : null;
      // 橫拿：右上那一排（鈕＋狀態框）不能伸到命墨條上，太長就讓狀態框折行
      const br = land ? rect($('bars')) : null; $('topright').style.maxWidth = br ? Math.max(200, w - br.right - 16) + 'px' : '';
      const top = Math.max(...['bars', 'topright'].map(id => { const q = rect($(id)); return q ? q.bottom : 0; }), 0) + 6;
      if (land) {
        const L = rect($('tleft')), P = rect(bar);
        const l = L ? L.right + 8 : 12, rr = P ? w - P.left + 8 : 12, b = Math.max(10, h - (rect(bot) ? rect(bot).top : h) + 6);
        r.inset = { t: top, b, l, r: rr };
        // 角上的小圖放左上：命墨維底下、搖桿上面；四維左手多一排 w 鈕擺不下，就放進紙的左上角
        const colH = (L ? L.top : h) - top - 6;
        r.mini = colH >= 84 ? { x: 8, y: top, w: Math.max(96, l - 14), h: colH } : { x: l + 4, y: top + 4, w: 156, h: 104 };
        root.style.setProperty('--tl', l + 'px'); root.style.setProperty('--tr', rr + 'px');
      } else {
        const tops = [bot, bar, $('tdash'), ...document.querySelectorAll('#tleft .trow')].map(rect).filter(Boolean).map(q => q.top);
        const b = h - Math.min(h, ...tops) + 6;
        r.inset = { t: top, b, l: 8, r: 8 };
        r.mini = { x: w - 160, y: Math.max(top, h - b - 104), w: 152, h: 100 };
        root.style.setProperty('--tl', '8px'); root.style.setProperty('--tr', '8px');
      }
      root.style.setProperty('--tt', top + 'px');
      r.layout();
      // 直式：第二章起提示一次橫過來玩（不強制，使用者定）
      if (!land && g.dim >= 2 && g.state === 'play' && !TOUCH.hinted) {
        TOUCH.hinted = true;
        api.toast(api.T('橫過來玩，紙比較大', 'Turn your phone sideways for a bigger page', '横向きにすると紙が大きくなる', 'Xoay ngang điện thoại để trang giấy to hơn'), 'gold');
      }
    },
  };
  window.TOUCH = TOUCH;
})();
