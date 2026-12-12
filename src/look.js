// look.js —— 畫風（v0.13.23，使用者看了提案頁回「跟著你的建議走」，SPEC §2.55）：
// 書法毛氈上鋪一張宣紙（留邊、紙影、鎮紙「紙為陣」「筆為兵」）；敵是濕墨（墨暈）；人立在紙上（有影子）；
// 寫成的字與正過的字留在紙上（淡墨，最近十六個正過的字畫朱圈）；一維是一條紙條、零維是一格米字格；
// 三維、四維是點著燈的紙燈籠（八胞各一種淡彩，四維照 w 由暖轉冷）。
// 只換畫法：規則、位置、數值一個都不動。主頁背景的示範（bare）照舊是 render.js 原本的宣紙。
// 接法：render.js 的 ground()（底）、youShadow()（人的影子）換掉，其餘包一層、照舊叫原本的。
(function () {
  'use strict';
  const U = window.U, R = window.R, RP = window.Renderer.prototype, SP = window.SPACE;
  const FONT = '"LXGW WenKai TC", "BiauKai", "DFKai-SB", "標楷體", "Kaiti TC", "Kaiti SC", "STKaiti", "KaiTi", "Noto Serif TC", "Noto Serif SC", "Noto Serif CJK TC", "PingFang TC", serif';
  const L = (s) => (window.I18N ? window.I18N.t(s) : s);
  const FOE = '52,24,20', RED = '180,57,42', DRY = '74,62,50', DARK = '26,28,25';
  const ORIG = {};
  const LOOK = window.LOOK = { regen: 0, MX: 0.9, MY: 0.5 };   // regen：燈籠的光重畫了幾次（冒煙測試看它不每幀重畫）；MX／MY：二維的紙比格子左右、上下多出幾格（ui.js 照它讓開按鍵說明）
  // 序章那一格紙（v0.13.23）：半邊最小、最大幾格；序章寫的每一筆從點長出去，半邊約 2.31 格（R.STROKE_W×1.4 的筆寬算進去），縮進紅框裡
  const C0 = { min: 1.2, max: 2.4, ink: 2.31 };

  const rnd0 = (seed) => U.mulberry32(seed);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // 圖塊上的一筆要能接縫：靠邊的另畫一份在對邊
  const wrap = (S, x, y, pad, f) => { for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) { if ((dx && Math.abs(x + dx - S / 2) > S / 2 + pad) || (dy && Math.abs(y + dy - S / 2) > S / 2 + pad)) continue; f(x + dx, y + dy); } };
  // ---------- 毛氈：墨綠帶灰，細毛 ----------
  function feltTile() {
    const S = 256, c = mk(S, S), x = c.getContext('2d'), r = rnd0(11);
    x.fillStyle = '#2c2f2a'; x.fillRect(0, 0, S, S);
    const img = x.getImageData(0, 0, S, S), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9; }
    x.putImageData(img, 0, 0);
    for (let i = 0; i < 2200; i++) {
      const ax = r() * S, ay = r() * S, a = r() * Math.PI * 2, l = 2 + r() * 7, light = r() < 0.45;
      x.strokeStyle = light ? 'rgba(235,240,225,' + (0.025 + r() * 0.045) + ')' : 'rgba(0,0,0,' + (0.05 + r() * 0.09) + ')';
      x.lineWidth = 0.5 + r() * 0.6;
      wrap(S, ax, ay, l, (px, py) => { x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 0.9) * l * 0.5, py + Math.sin(a + 0.9) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); });
    }
    return c;
  }
  // ---------- 宣紙：細紋、雲紋、長纖維、樹皮的小斑 ----------
  function paperTile(back) {
    const S = 512, c = mk(S, S), x = c.getContext('2d'), r = rnd0(back ? 23 : 17);
    x.fillStyle = back ? '#ebdec3' : '#f7f0e0'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 70; i++) {   // 雲紋：大片淡淡的濃淡
      const cx = r() * S, cy = r() * S, rr = 30 + r() * 90, dark = r() < 0.6, al = 0.013 + r() * 0.022;
      wrap(S, cx, cy, rr, (px, py) => { const gr = x.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, dark ? 'rgba(150,118,70,' + al + ')' : 'rgba(255,255,250,' + al * 1.6 + ')'); gr.addColorStop(1, 'rgba(150,118,70,0)'); x.fillStyle = gr; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); });
    }
    const img = x.getImageData(0, 0, S, S), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 10; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8; }
    x.putImageData(img, 0, 0);
    for (let i = 0; i < 260; i++) {   // 長纖維
      const ax = r() * S, ay = r() * S, a = r() * Math.PI * 2, l = 14 + r() * 60, bend = (r() - 0.5) * 1.2;
      x.strokeStyle = 'rgba(128,100,62,' + (0.05 + r() * 0.07) + ')'; x.lineWidth = 0.5 + r() * 0.7;
      wrap(S, ax, ay, l, (px, py) => { x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + bend) * l * 0.5, py + Math.sin(a + bend) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); });
    }
    for (let i = 0; i < 90; i++) {   // 樹皮的小斑
      const ax = r() * S, ay = r() * S, s = 0.5 + r() * 1.3;
      x.fillStyle = 'rgba(86,64,38,' + (0.12 + r() * 0.18) + ')'; x.beginPath(); x.ellipse(ax, ay, s * (1 + r()), s, r() * 3, 0, 7); x.fill();
    }
    return c;
  }
  // 燈籠紙的纖維：紙紋裡比平均暗的地方才留下（一般疊法就像 multiply 那樣只壓暗、不洗白）
  function fiberTile() {
    const src = tile('front'), S = src.width, c = mk(S, S), x = c.getContext('2d');
    const d = src.getContext('2d').getImageData(0, 0, S, S).data, out = x.createImageData(S, S), o = out.data;
    let mean = 0; for (let i = 0; i < d.length; i += 4) mean += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    mean /= d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2], k = Math.max(0, Math.min(0.2, (mean - l) / mean * 0.4));
      o[i] = 70; o[i + 1] = 52; o[i + 2] = 32; o[i + 3] = Math.round(k * 255);
    }
    x.putImageData(out, 0, 0);
    return c;
  }
  const TILES = {};
  const tile = (k) => TILES[k] || (TILES[k] = k === 'felt' ? feltTile() : k === 'fiber' ? fiberTile() : paperTile(k === 'back'));
  const pat = (ctx, k) => ctx.createPattern(tile(k), 'repeat');

  // ---------- 整張畫面的底：毛氈＋燈光（紙的中間亮、四角暗） ----------
  RP.lookFelt = function () {
    const key = [this.w, this.h, this.dpr, Math.round(this.ox), Math.round(this.oy), Math.round(this.T)].join('|');
    if (this._feltKey === key) return this._feltCv;
    const c = this._feltCv || (this._feltCv = mk(1, 1));
    c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr);
    const x = c.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.fillStyle = pat(x, 'felt'); x.fillRect(0, 0, this.w, this.h);
    const cx = this.ox + R.W * this.T / 2, cy = this.oy + R.H * this.T / 2, far = Math.hypot(Math.max(cx, this.w - cx), Math.max(cy, this.h - cy));
    const gr = x.createRadialGradient(cx, cy - this.h * 0.08, far * 0.15, cx, cy, far * 1.05);
    gr.addColorStop(0, 'rgba(255,236,200,0.10)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.38)');
    x.fillStyle = gr; x.fillRect(0, 0, this.w, this.h);
    x.fillStyle = 'rgba(90,70,40,0.07)'; x.fillRect(0, 0, this.w, this.h);   // render.js 的 draw() 每幀蓋的那一層，烤進來
    const p = this.ctx.createPattern(c, 'no-repeat');
    if (p && p.setTransform && window.DOMMatrix) p.setTransform(new DOMMatrix().scale(1 / this.dpr));
    this._feltPat = p; this._feltKey = key;
    return c;
  };

  // 紙邊：毛邊（照種子抖一點）
  function deckle(x, x0, y0, w, h, seed, amp) {
    const r = rnd0(seed), pts = [], step = 9;
    const edge = (ax, ay, bx, by) => { const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / step)); for (let i = 0; i < n; i++) { const k = i / n, j = (r() - 0.5) * amp * 2; const nx = -(by - ay), ny = bx - ax, l = Math.hypot(nx, ny) || 1; pts.push([ax + (bx - ax) * k + nx / l * j, ay + (by - ay) * k + ny / l * j]); } };
    edge(x0, y0, x0 + w, y0); edge(x0 + w, y0, x0 + w, y0 + h); edge(x0 + w, y0 + h, x0, y0 + h); edge(x0, y0 + h, x0, y0);
    x.beginPath(); pts.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath();
  }
  // 米字格：每兩格一個大格，實線框、虛線十字與對角（朱色印的練字紙）
  function grid(x, x0, y0, W, H, T, al) {
    x.strokeStyle = 'rgba(' + RED + ',' + 0.17 * al + ')'; x.lineWidth = 1; x.beginPath();
    for (let i = 2; i < R.W; i += 2) { x.moveTo(x0 + i * T, y0); x.lineTo(x0 + i * T, y0 + H); }
    for (let j = 2; j < R.H; j += 2) { x.moveTo(x0, y0 + j * T); x.lineTo(x0 + W, y0 + j * T); }
    x.stroke();
    x.setLineDash([3, 5]); x.strokeStyle = 'rgba(' + RED + ',' + 0.085 * al + ')'; x.beginPath();
    for (let i = 0; i < R.W; i += 2) for (let j = 0; j < R.H; j += 2) {
      const a = x0 + i * T, b = y0 + j * T;
      x.moveTo(a, b); x.lineTo(a + 2 * T, b + 2 * T); x.moveTo(a + 2 * T, b); x.lineTo(a, b + 2 * T);
      x.moveTo(a + T, b); x.lineTo(a + T, b + 2 * T); x.moveTo(a, b + T); x.lineTo(a + 2 * T, b + T);
    }
    x.stroke(); x.setLineDash([]);
  }
  // 鎮紙：紫檀，刻字填石綠。字跟主頁的「寫意」印一樣：每種語言都是這三個漢字，也不轉簡體（使用者定）
  function weight(x, cx, cy, w, h, text, T, dpr) {
    x.save();
    x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 0.35 * T * dpr; x.shadowOffsetX = 0.05 * T * dpr; x.shadowOffsetY = 0.1 * T * dpr;
    const rr = Math.min(w * 0.3, 6), x0 = cx - w / 2, y0 = cy - h / 2;
    const path = () => { x.beginPath(); x.moveTo(x0 + rr, y0); x.lineTo(x0 + w - rr, y0); x.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + rr); x.lineTo(x0 + w, y0 + h - rr); x.quadraticCurveTo(x0 + w, y0 + h, x0 + w - rr, y0 + h); x.lineTo(x0 + rr, y0 + h); x.quadraticCurveTo(x0, y0 + h, x0, y0 + h - rr); x.lineTo(x0, y0 + rr); x.quadraticCurveTo(x0, y0, x0 + rr, y0); x.closePath(); };
    path(); x.fillStyle = '#2b1712'; x.fill(); x.restore();
    x.save(); path(); x.clip();
    const gr = x.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, '#2a1611'); gr.addColorStop(0.35, '#4c2a1d'); gr.addColorStop(0.62, '#3a2016'); gr.addColorStop(1, '#1e0f0b');
    x.fillStyle = gr; x.fillRect(x0, y0, w, h);
    const r = rnd0(Math.round(cx * 7 + cy));
    for (let i = 0; i < 9; i++) { const xx = x0 + w * (0.12 + r() * 0.76); x.strokeStyle = 'rgba(15,6,4,' + (0.18 + r() * 0.2) + ')'; x.lineWidth = 0.6 + r(); x.beginPath(); x.moveTo(xx, y0); x.bezierCurveTo(xx + (r() - 0.5) * w * 0.4, y0 + h * 0.3, xx + (r() - 0.5) * w * 0.4, y0 + h * 0.7, xx + (r() - 0.5) * w * 0.2, y0 + h); x.stroke(); }
    x.strokeStyle = 'rgba(255,214,180,0.16)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(x0 + 2, y0 + rr); x.lineTo(x0 + 2, y0 + h - rr); x.stroke();
    x.restore();
    const fs = Math.max(13, Math.min(w * 0.72, 0.36 * T)), n = text.length, gap = fs * 1.18, top = cy - (n - 1) * gap / 2;
    x.font = Math.round(fs) + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillText(text[i], cx + 0.6, top + i * gap + 1);
      x.fillStyle = 'rgba(150,190,160,0.85)'; x.fillText(text[i], cx, top + i * gap);
    }
  }

  // ---------- 二維的紙（正面、背面）：存成一張跟畫面一樣大的透明畫布，每幀貼一次 ----------
  RP.lookSheet = function (back) {
    const T = this.T, key = [this.w, this.h, this.dpr, T, this.ox, this.oy, back ? 1 : 0, !!(window.TOUCH && TOUCH.on)].join('|');
    if (this._sheetKey === key) return this._sheetCv;
    const c = this._sheetCv || (this._sheetCv = mk(1, 1));
    c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr);
    const x = c.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const x0 = this.ox, y0 = this.oy, W = R.W * T, H = R.H * T, mx = LOOK.MX * T, my = LOOK.MY * T;
    const px = x0 - mx, py = y0 - my, pw = W + 2 * mx, ph = H + 2 * my;
    x.save(); x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = Math.max(10, 0.55 * T) * this.dpr; x.shadowOffsetY = Math.max(4, 0.14 * T) * this.dpr;
    deckle(x, px, py, pw, ph, back ? 9 : 5, 1.3); x.fillStyle = back ? '#e6d8bb' : '#f4ecdc'; x.fill(); x.restore();
    x.save(); deckle(x, px, py, pw, ph, back ? 9 : 5, 1.3); x.clip();
    x.fillStyle = pat(x, back ? 'back' : 'front'); x.fillRect(px - 2, py - 2, pw + 4, ph + 4);
    const lg = x.createLinearGradient(px, py, px + pw, py + ph); lg.addColorStop(0, 'rgba(255,252,240,0.16)'); lg.addColorStop(0.5, 'rgba(255,252,240,0)'); lg.addColorStop(1, 'rgba(90,64,30,0.07)');
    x.fillStyle = lg; x.fillRect(px, py, pw, ph);
    x.strokeStyle = 'rgba(140,108,62,0.16)'; x.lineWidth = 5; deckle(x, px, py, pw, ph, back ? 9 : 5, 1.3); x.stroke();   // 紙邊吃了一點手汗，略深
    x.restore();
    grid(x, x0, y0, W, H, T, back ? 0.9 : 1);
    x.strokeStyle = 'rgba(' + RED + ',0.62)'; x.lineWidth = 2.5; x.strokeRect(x0 - 5, y0 - 5, W + 10, H + 10);
    x.lineWidth = 1; x.strokeRect(x0 - 1, y0 - 1, W + 2, H + 2);
    this._sheetKey = key;
    return c;
  };
  // 鎮紙：壓在紙的左右兩邊（觸控與擺不下時不放）；存成另一張，紙在翻、在淡出時不畫
  RP.lookWeights = function () {
    const T = this.T, key = [this.w, this.h, this.dpr, T, this.ox, this.oy, !!(window.TOUCH && TOUCH.on)].join('|');
    if (this._wtKey === key) return this._wtCv;
    const c = this._wtCv || (this._wtCv = mk(1, 1));
    c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr);
    const x = c.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const y0 = this.oy, H = R.H * T, mx = 0.9 * T, my = 0.5 * T, px = this.ox - mx, pw = R.W * T + 2 * mx, ph = H + 2 * my;
    const room = px - 6, ww = Math.max(14, 0.46 * T), wh = Math.min(7 * T, ph * 0.62);
    this._wtOn = !(window.TOUCH && TOUCH.on) && room > ww * 0.6;
    if (this._wtOn) {
      weight(x, px + ww * 0.32, y0 + H / 2, ww, wh, '紙為陣', T, this.dpr);
      weight(x, px + pw - ww * 0.32, y0 + H / 2, ww, wh, '筆為兵', T, this.dpr);
    }
    this._wtKey = key;
    return c;
  };
  RP.blit = function (ctx, c) { ctx.drawImage(c, 0, 0, this.w, this.h); };

  // ---------- 敵：濕墨的暈（字的模糊影子存成小圖） ----------
  RP.haloSprite = function (ch, size) {
    const C = this._halo || (this._halo = new Map()), key = ch + '|' + Math.round(size) + '|' + this.dpr;
    let s = C.get(key);
    if (s) return s;
    if (C.size > 200) C.clear();
    const pad = Math.ceil(size * 0.32), S = Math.ceil(size + pad * 2), dpr = this.dpr, c = mk(S * dpr, S * dpr), x = c.getContext('2d');
    x.scale(dpr, dpr); x.font = Math.round(size) + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(' + FOE + ',1)'; x.shadowBlur = size * 0.11 * dpr; x.shadowOffsetX = 10000 * dpr; x.fillStyle = '#000';
    x.fillText(L(ch), S / 2 - 10000, S / 2 + size * 0.04); x.fillText(L(ch), S / 2 - 10000, S / 2 + size * 0.04);
    s = { c, S }; C.set(key, s);
    return s;
  };
  function soak(ctx, x, y, r, al) {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + FOE + ',' + 0.11 * al + ')'); gr.addColorStop(0.6, 'rgba(' + FOE + ',' + 0.04 * al + ')'); gr.addColorStop(1, 'rgba(' + FOE + ',0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  RP.foeHalos = function (ctx, g) {
    const T = this.T;
    for (const e of g.foes) {
      if (e.spawnT > 0 || e.ally) continue;
      const x = this.sx(e.x), y = this.sy(e.y), d = e.d;
      if (d.dim === 0) { soak(ctx, x, y, e.r * T * 2.4, 1); continue; }
      if (d.dim === 1) { soak(ctx, x, y, 0.95 * T, 1); continue; }
      const size = (d.dim === 3 ? 3.2 : e.t === '大' ? 1.65 : 1.45) * T;
      soak(ctx, x, y, size * 0.85, d.dim === 3 ? 1.6 : 1);
      const h = this.haloSprite(e.t, size);
      ctx.save(); ctx.globalAlpha = (e.flash > 0 ? 0.3 : 0.6); ctx.translate(x, y); ctx.scale(e.mirror ? -1 : 1, e.flip ? -1 : 1); ctx.drawImage(h.c, -h.S / 2, -h.S / 2, h.S, h.S); ctx.restore();
    }
  };

  // ---------- 寫成的字、正過的字留在紙上 ----------
  RP.keepList = function (g) {
    const key = [g.dim, g.run ? g.run.page : -1, g.space ? g.space.i : -1, g.run ? g.run.diff : ''].join('|');
    if (!this._keep || this._keep.key !== key) this._keep = { key, list: [], seen: new WeakSet(), ver: 0 };
    return this._keep;
  };
  RP.keepCollect = function (g) {
    const K = this.keepList(g);
    for (const b of g.blooms) if (!K.seen.has(b) && b.t / b.life >= 0.5) { K.seen.add(b); K.list.push({ ch: b.ch, x: b.x, y: b.y - 1.2, k: 'cast', rot: (Math.random() - 0.5) * 0.12 }); K.ver++; }
    for (const f of g.flies) if (!f.d3 && !K.seen.has(f) && f.t >= f.T) { K.seen.add(f); K.list.push({ ch: f.ch, x: f.bx, y: f.by, k: 'zheng', a0: Math.random() * 6.28 }); K.ver++; }
    if (K.list.length > 90) { K.list.splice(0, K.list.length - 90); K.ver++; }
    return K;
  };
  function zhuQuan(x, cx, cy, r, a0, lw, al) {   // 朱圈：一筆圈，起筆重、收筆留個口
    x.save(); x.lineCap = 'round';
    const n = 40;
    for (let i = 0; i < n; i++) {
      const k0 = i / n, k1 = (i + 1) / n, sweep = Math.PI * 1.86, a = a0 + sweep * k0, b = a0 + sweep * k1;
      const rr0 = r * (0.97 + 0.07 * k0), rr1 = r * (0.97 + 0.07 * k1), w = lw * (1.25 - 0.55 * k0);
      x.strokeStyle = 'rgba(' + RED + ',' + al * (1 - 0.25 * k0) + ')'; x.lineWidth = w;
      x.beginPath(); x.moveTo(cx + Math.cos(a) * rr0, cy + Math.sin(a) * rr0); x.lineTo(cx + Math.cos(b) * rr1, cy + Math.sin(b) * rr1); x.stroke();
    }
    x.restore();
  }
  RP.keepDraw = function (ctx, g) {
    if (g.mob) return;   // 環上的鏡頭會捲：試做先不留
    if (this._bgFlat >= 0) return;   // 已經合在底圖裡
    this.blit(ctx, this.keepCanvas(g));
  };
  RP.keepCanvas = function (g) {
    const K = this.keepCollect(g), T = this.T;
    const key = [K.key, K.ver, this.w, this.h, this.dpr, T, this.ox, this.oy].join('|');
    if (this._keepKey !== key) {
      const c = this._keepCv || (this._keepCv = mk(1, 1));
      c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr);
      const x = c.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      const dpr = this.dpr, nz = K.list.filter(it => it.k === 'zheng').length;
      // 吃進紙裡的墨：一層模糊的影子＋一層很淡的實字（畫布的 filter 在 Safari 不一定有，用影子的作法）
      const soakText = (ch, X, Y, size, rot, al) => {
        x.save(); x.translate(X, Y); x.rotate(rot || 0); x.font = Math.round(size) + 'px ' + FONT;
        x.shadowColor = 'rgba(' + DRY + ',' + al + ')'; x.shadowBlur = size * 0.035 * dpr; x.shadowOffsetX = 10000 * dpr; x.fillStyle = '#000';
        const cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);   // 影子往右挪 10000 點（畫面的方向），字就畫在轉過的座標裡、往回挪同樣的量
        x.fillText(L(ch), -10000 * cr, 10000 * sr + size * 0.04);
        x.shadowColor = 'transparent'; x.fillStyle = 'rgba(' + DRY + ',' + al * 0.45 + ')'; x.fillText(L(ch), 0, size * 0.04);
        x.restore();
      };
      let zi = 0;
      for (const it of K.list) {
        const X = this.sx(it.x), Y = this.sy(it.y);
        if (it.k === 'cast') soakText(it.ch, X, Y, 2.4 * T, it.rot, 0.075);
        else {
          const fresh = zi++ >= nz - 16;
          soakText(it.ch, X, Y, 1.3 * T, 0, fresh ? 0.09 : 0.06);
          if (fresh) zhuQuan(x, X, Y, 0.66 * T, it.a0, Math.max(2, 0.06 * T), 0.3);
        }
      }
      this._keepKey = key;
    }
    return this._keepCv;
  };

  // ---------- 底圖：案、紙、鎮紙、寫過的字合成一張（不會動的東西一幀只貼一次） ----------
  // 二維平放、不在轉場、畫面沒在震時才把紙合進來；其餘只有案（紙照舊由 sheet() 畫）
  RP.lookBg = function (g) {
    const flat2 = !!g.p && g.dim === 2 && !g.mob && g.state !== 'shift' && !(g.shake > 0 && !this.still);
    const felt = this.lookFelt();
    this._bgMob = false;
    if (!flat2 && g.mob && g.state !== 'shift' && !!g.p) {   // 環：紙條的影子不動，烤進底圖
      const key = [this._feltKey, this.T, this.oy, 'mob'].join('|');
      if (this._bgKey !== key) {
        const c = this._bgCv || (this._bgCv = mk(1, 1));
        c.width = felt.width; c.height = felt.height;
        const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(felt, 0, 0);
        x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.bandShadow(x);
        this._bgKey = key;
      }
      this._bgFlat = -1; this._bgMob = true;
      return this._bgCv;
    }
    if (!flat2) { this._bgFlat = -1; return felt; }
    const back = g.mirror ? 1 : 0, K = this.keepCollect(g);
    const key = [this._feltKey, this.T, this.ox, this.oy, back, K.key, K.ver, !!(window.TOUCH && TOUCH.on)].join('|');
    if (this._bgKey !== key) {
      const c = this._bgCv || (this._bgCv = mk(1, 1));
      c.width = felt.width; c.height = felt.height;
      const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(felt, 0, 0); x.drawImage(this.lookSheet(back), 0, 0);
      const w = this.lookWeights(); if (this._wtOn) x.drawImage(w, 0, 0);
      x.drawImage(this.keepCanvas(g), 0, 0);
      this._bgKey = key;
    }
    this._bgFlat = back;
    return this._bgCv;
  };

  // ---------- 一維：一條紙條（照捲的程度存一張） ----------
  RP.ribbon = function (ctx, g, cOver, xa, xb) {
    const T = this.T, c = cOver === undefined ? (this.curl || 0) : cOver, hw = 1.05 * T, A = xa === undefined ? -0.2 : xa, B = xb === undefined ? R.W + 0.2 : xb;
    const key = [c.toFixed(4), A.toFixed(3), B.toFixed(3), this.w, this.h, this.dpr, T, this.ox, this.oy].join('|');
    if (this._ribKey !== key) {
      const cv = this._ribCv || (this._ribCv = mk(1, 1));
      cv.width = Math.round(this.w * this.dpr); cv.height = Math.round(this.h * this.dpr);
      const x = cv.getContext('2d'); x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const N = 160, up = [], dn = [], e1 = [], e2 = [], r = rnd0(31);
      for (let i = 0; i <= N; i++) {
        const xx = A + (B - A) * i / N, [pX, pY, phi] = this.lineAt(xx, c), nx = -Math.sin(phi), ny = -Math.cos(phi), j = (r() - 0.5) * 1.6;
        up.push([pX + nx * (hw + j), pY + ny * (hw + j)]); dn.push([pX - nx * (hw - j), pY - ny * (hw - j)]);
        e1.push([pX + nx * (hw - 0.16 * T), pY + ny * (hw - 0.16 * T)]); e2.push([pX - nx * (hw - 0.16 * T), pY - ny * (hw - 0.16 * T)]);
      }
      const path = () => { x.beginPath(); up.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); for (let i = dn.length - 1; i >= 0; i--) x.lineTo(dn[i][0], dn[i][1]); x.closePath(); };
      x.save(); x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = Math.max(10, 0.5 * T) * this.dpr; x.shadowOffsetY = Math.max(4, 0.13 * T) * this.dpr; path(); x.fillStyle = '#f4ecdc'; x.fill(); x.restore();
      x.save(); path(); x.clip(); x.fillStyle = pat(x, 'front'); x.fillRect(0, 0, this.w, this.h); x.restore();
      x.strokeStyle = 'rgba(' + RED + ',0.5)'; x.lineWidth = 1.2;
      for (const E of [e1, e2]) { x.beginPath(); E.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.stroke(); }
      if (c > 0.5 && c < 0.999) {
        const th = 2 * Math.PI * c, Rr = R.W * T / th, cx = this.sx(R.W / 2), cy = this.lineAt(R.W / 2, c)[1] - Rr, a0 = Math.PI / 2 + th / 2, a1 = Math.PI / 2 - th / 2 + 2 * Math.PI;
        x.strokeStyle = 'rgba(244,236,220,0.30)'; x.lineWidth = 1.5; x.setLineDash([6, 8]);
        for (const rr of [Rr - hw, Rr + hw]) { x.beginPath(); x.arc(cx, cy, Math.max(4, rr), a0, a1); x.stroke(); }
        x.setLineDash([]);
      }
      this._ribKey = key;
    }
    this.blit(ctx, this._ribCv);
  };
  // 零維：一格米字格。大小照點上下的空處（v0.13.23：ui.js 的 room0() 量好寫進 this.room0，讓開頂上的筆列與序章面板），換步驟時面板變高變矮就慢慢跟著縮放；回傳半邊幾格
  RP.cell0 = function (ctx, g) {
    const want = U.clamp(this.room0 === undefined ? 1.6 : this.room0, C0.min, C0.max), t = performance.now() / 1000, dt = this._c0t ? Math.min(0.1, t - this._c0t) : 1;
    this._c0t = t; this._c0 = this._c0 === undefined ? want : this._c0 + (want - this._c0) * Math.min(1, dt * 6);
    const T = this.T, cx = this.sx(R.W / 2), cy = this.sy(window.PROLOGUE ? PROLOGUE.Y : R.H / 2), s = this._c0 * T;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 0.5 * T * this.dpr; ctx.shadowOffsetY = 0.12 * T * this.dpr;
    deckle(ctx, cx - s, cy - s, 2 * s, 2 * s, 3, 1.1); ctx.fillStyle = '#f4ecdc'; ctx.fill(); ctx.restore();
    ctx.save(); deckle(ctx, cx - s, cy - s, 2 * s, 2 * s, 3, 1.1); ctx.clip(); ctx.fillStyle = pat(ctx, 'front'); ctx.fillRect(cx - s - 2, cy - s - 2, 2 * s + 4, 2 * s + 4); ctx.restore();
    const a = s * 0.82;
    ctx.strokeStyle = 'rgba(' + RED + ',0.55)'; ctx.lineWidth = 1.6; ctx.strokeRect(cx - a, cy - a, 2 * a, 2 * a);
    ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(' + RED + ',0.25)'; ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(cx - a, cy - a); ctx.lineTo(cx + a, cy + a); ctx.moveTo(cx + a, cy - a); ctx.lineTo(cx - a, cy + a); ctx.moveTo(cx, cy - a); ctx.lineTo(cx, cy + a); ctx.moveTo(cx - a, cy); ctx.lineTo(cx + a, cy);
    ctx.stroke(); ctx.setLineDash([]);
    return this._c0;
  };

  // ---------- 底：遊戲裡換成毛氈（二維平放時連紙、鎮紙、留在紙上的字一起貼） ----------
  ORIG.ground = RP.ground;
  RP.ground = function (ctx, g) {
    if (this.bare) { this._bgFlat = -1; return ORIG.ground.call(this, ctx, g); }
    this.blit(ctx, this.lookBg(g));
  };
  // 人的影子：紙色的光暈之後、字之前，往右下落一道軟影；躍起來影子離得遠、淡一點
  RP.youShadow = function (ctx, x, y, size, up, al) {
    if (this.bare) return;
    const T = this.T, h = this.haloSprite('人', size), dx = 0.09 * T + up * 0.12, dy = 0.14 * T + up * 0.45;
    ctx.save(); ctx.globalAlpha = 0.42 * al * (1 - Math.min(0.6, up / T)); ctx.drawImage(h.c, x + dx - h.S / 2, y + dy - h.S / 2, h.S, h.S); ctx.restore();
  };
  ORIG.sheet = RP.sheet;
  RP.sheet = function (ctx, back) {
    if (this.bare) return ORIG.sheet.call(this, ctx, back);
    if (this._noSheet || ctx.globalAlpha <= 0.31) return;
    const m = ctx.getTransform(), flat = Math.abs(m.a - this.dpr) < 1e-3 && Math.abs(m.d - this.dpr) < 1e-3 && !m.b && !m.c;
    if (this._bgFlat === (back ? 1 : 0) && flat && ctx.globalAlpha > 0.95 && !(this._g && this._g.state === 'shift')) return;   // 已經合在底圖裡
    this.blit(ctx, this.lookSheet(back));
    if (flat && ctx.globalAlpha > 0.95 && !(this._g && this._g.state === 'shift')) { const w = this.lookWeights(); if (this._wtOn) this.blit(ctx, w); }
  };
  // 環的紙條：上下兩道影子（橫過整個畫面的長條，影子只有上下兩條漸層）
  RP.bandShadow = function (ctx) {
    const T = this.T, y0 = this.oy, H = R.H * T, b = 0.55 * T, oy = 0.14 * T;
    const sh = (a, b2, top) => { const gr = ctx.createLinearGradient(0, a, 0, b2); gr.addColorStop(0, 'rgba(0,0,0,' + (top ? 0 : 0.42) + ')'); gr.addColorStop(1, 'rgba(0,0,0,' + (top ? 0.3 : 0) + ')'); ctx.fillStyle = gr; ctx.fillRect(-20, Math.min(a, b2), this.w + 40, Math.abs(b2 - a)); };
    sh(y0 + oy - b, y0 + oy, true); sh(y0 + H, y0 + H + oy + b, false);
  };
  // 兩頭沒入暗處：淡出的漸層存成一張圖，每幀只照原尺寸貼兩頭那兩塊
  RP.bandFades = function (ctx) {
    const T = this.T, y0 = this.oy, H = R.H * T, dpr = this.dpr, L0 = this.ox, R0 = this.ox + R.W * T;
    const key = [this.w, this.h, dpr, T, this.ox, this.oy].join('|');
    if (this._fadeKey !== key) {
      const c = this._fadeCv || (this._fadeCv = mk(1, 1));
      c.width = Math.round(this.w * dpr); c.height = Math.round(this.h * dpr);
      const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fade = (x0, x1) => { const gr = x.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, 'rgba(' + DARK + ',0.92)'); gr.addColorStop(1, 'rgba(' + DARK + ',0)'); x.fillStyle = gr; x.fillRect(Math.min(x0, x1), y0 - 4, Math.abs(x1 - x0), H + 8); };
      this._fadeBox = [];
      if (L0 > 30) { fade(0, L0 - 0.2 * T); this._fadeBox.push([0, L0 - 0.2 * T]); }
      if (this.w - R0 > 30) { fade(this.w, R0 + 0.2 * T); this._fadeBox.push([R0 + 0.2 * T, this.w]); }
      this._fadeKey = key;
    }
    const m = ctx.getTransform();
    if (Math.abs(m.a - dpr) > 1e-3 || Math.abs(m.d - dpr) > 1e-3 || m.b || m.c) { this.blit(ctx, this._fadeCv); return; }   // 轉場裡縮放過：整張貼
    const Y0 = Math.max(0, Math.floor((y0 - 4) * dpr)), Y1 = Math.min(this._fadeCv.height, Math.ceil((y0 + H + 4) * dpr));
    for (const [a, b] of this._fadeBox) {
      const X0 = Math.max(0, Math.floor(a * dpr)), X1 = Math.min(this._fadeCv.width, Math.ceil(b * dpr));
      if (X1 > X0 && Y1 > Y0) ctx.drawImage(this._fadeCv, X0, Y0, X1 - X0, Y1 - Y0, X0 / dpr, Y0 / dpr, (X1 - X0) / dpr, (Y1 - Y0) / dpr);
    }
  };
  ORIG.band = RP.band;
  RP.band = function (ctx, g, now) {
    if (!this.bare) {   // 環：一條橫過畫面的長紙條，兩頭沒入暗處
      const T = this.T, y0 = this.oy, H = R.H * T;
      if (!this._bgMob) this.bandShadow(ctx);   // 平常烤在底圖裡；轉場時自己畫
      { // 紙紋跟著鏡頭捲；只平移整數個裝置像素（不內插，最省）。紙紋本身不透明，底下不必先鋪色
        const pp = this._bandPat || (this._bandPat = ctx.createPattern(tile('front'), 'repeat')), tx = Math.round(-this.camX * T * this.dpr) / this.dpr;
        pp.setTransform(new DOMMatrix().translate(tx, 0)); ctx.fillStyle = pp; ctx.fillRect(-20, y0, this.w + 40, H); }
      this.bandFades(ctx);
    }
    return ORIG.band.call(this, ctx, g, now);
  };
  ORIG.foesDraw = RP.foesDraw;
  RP.foesDraw = function (ctx, g, now) {
    if (!this.bare && g.dim === 2) this.foeHalos(ctx, g);
    return ORIG.foesDraw.call(this, ctx, g, now);
  };
  ORIG.hazardsUnder = RP.hazardsUnder;
  RP.hazardsUnder = function (ctx, g) {
    if (!this.bare) this.keepDraw(ctx, g);
    return ORIG.hazardsUnder.call(this, ctx, g);
  };
  ORIG.drawLine = RP.drawLine;
  RP.drawLine = function (ctx, g, now) {
    if (this.bare) return ORIG.drawLine.call(this, ctx, g, now);
    this.curlStep(g, now);
    this.ribbon(ctx, g);
    this._noSheet = true;
    try { return ORIG.drawLine.call(this, ctx, g, now); } finally { this._noSheet = false; }
  };
  ORIG.shiftOne = RP.shiftOne;
  RP.shiftOne = function (ctx, g, u, now) {
    if (!this.bare) {
      const wk = U.smooth(U.clamp((u - 0.3) / 0.55, 0, 1)), tipX = U.lerp(0.1, R.W - 0.1, wk);
      if (wk < 0.6) { ctx.save(); ctx.globalAlpha = 1 - wk / 0.6; this.cell0(ctx, g); ctx.restore(); }
      if (wk > 0) this.ribbon(ctx, g, 0, -0.2, Math.max(0.6, tipX + 0.4));
    }
    return ORIG.shiftOne.call(this, ctx, g, u, now);
  };
  ORIG.shiftDisc = RP.shiftDisc;
  RP.shiftDisc = function (ctx, g, u, now) {
    if (!this.bare) {
      const mk = U.smooth(U.clamp((u - 0.4) / 0.5, 0, 1));
      if (mk < 1) { ctx.save(); ctx.globalAlpha = 1 - mk; this.ribbon(ctx, g, 1); ctx.restore(); }
    }
    return ORIG.shiftDisc.call(this, ctx, g, u, now);
  };
  ORIG.shiftTess = RP.shiftTess;
  RP.shiftTess = function (ctx, g, u, now, reveal) {
    if (!this.bare) {   // 超正方體浮在一圈燈光裡：線與卦名是墨色的，案上看不見
      const cx = this.w / 2, cy = this.h / 2, rr = Math.max(this.w, this.h) * 0.62, gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      gr.addColorStop(0, 'rgba(250,243,226,0.96)'); gr.addColorStop(0.55, 'rgba(244,234,212,0.88)'); gr.addColorStop(1, 'rgba(244,234,212,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, this.w, this.h);
    }
    return ORIG.shiftTess.call(this, ctx, g, u, now, reveal);
  };
  ORIG.drawPoint = RP.drawPoint;
  RP.drawPoint = function (ctx, g, now) {
    if (this.bare) return ORIG.drawPoint.call(this, ctx, g, now);
    const s0 = this.cell0(ctx, g);
    // 寫下的每一筆照點縮放，整筆落在紅框裡（紙外那一截在毛氈上只剩一團灰）
    const k = U.clamp((0.82 * s0 - 0.12) / C0.ink, 0.35, 1), cx = this.sx(R.W / 2), cy = this.sy(PROLOGUE.Y), im = this.inkMarks;
    this._noSheet = true;
    this.inkMarks = function (c, gg) { c.save(); c.translate(cx, cy); c.scale(k, k); c.translate(-cx, -cy); try { return im.call(this, c, gg); } finally { c.restore(); } };
    try { return ORIG.drawPoint.call(this, ctx, g, now); } finally { this._noSheet = false; delete this.inkMarks; }
  };

  // ---------- 三維、四維：紙燈籠 ----------
  const TINT = { 坤: [201, 164, 106], 震: [142, 124, 176], 坎: [104, 140, 178], 艮: [138, 154, 106], 巽: [118, 172, 150], 離: [222, 120, 80], 兌: [104, 176, 176], 乾: [216, 180, 90] };
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgb = (c, a) => 'rgba(' + c.join(',') + ',' + a + ')';
  function hsl(h, sa, l) {   // → [r, g, b]
    const C = (1 - Math.abs(2 * l - 1)) * sa, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = l - C / 2;
    const [a, b, d] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
    return [a, b, d].map(v => Math.round((v + m) * 255));
  }
  function lanternGlow(r, c, far, lit, mid, deep) {
    const M = 40, dpr = r.dpr, Lg = lanternGlow.s || (lanternGlow.s = { cv: mk(1, 1) });
    const key = [r.w, r.h, dpr, lit.join(','), mid.join(','), deep.join(',')].join('|');
    if (Lg.key !== key || Math.abs(c[0] - Lg.c[0]) > M - 4 || Math.abs(c[1] - Lg.c[1]) > M - 4 || Math.abs(far - Lg.far) > far * 0.06) {
      const cv = Lg.cv, W = r.w + 2 * M, H = r.h + 2 * M;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, M * dpr, M * dpr);
      const rr = far * 1.02, gr = x.createRadialGradient(c[0], c[1], far * 0.04, c[0], c[1], rr);
      gr.addColorStop(0, rgb(lit, 1)); gr.addColorStop(0.38, rgb(mix(lit, mid, 0.55), 1)); gr.addColorStop(0.72, rgb(mid, 1)); gr.addColorStop(1, rgb(deep, 1));
      x.fillStyle = gr; x.fillRect(-M, -M, W, H);
      const fp = x.createPattern(tile('fiber'), 'repeat'); fp.setTransform(new DOMMatrix().translate(c[0], c[1]));
      x.fillStyle = fp; x.fillRect(-M, -M, W, H);
      Lg.c = [c[0], c[1]]; Lg.far = far; Lg.key = key; Lg.pat = r.ctx.createPattern(cv, 'repeat'); LOOK.regen++;
    }
    // 只平移整數個裝置像素：畫布照原尺寸貼上，不用內插
    const tx = Math.round((c[0] - Lg.c[0] - M) * dpr), ty = Math.round((c[1] - Lg.c[1] - M) * dpr);
    Lg.pat.setTransform(new DOMMatrix().translate(tx / dpr, ty / dpr).scale(1 / dpr));
    return Lg.pat;
  }
  function lantern(r, g, opt) {
    const ctx = r.ctx, S = R.SPACE, X = S.X, Y = S.Y, Z = S.Z, cam = SP.camera(r, g, opt && opt.back), def = SP.def(g);
    let tint = TINT[def.name] || [210, 190, 150];
    if (g.dim === 4) {   // 四維：w 小是暖紅、w 大是藍，中間照色相走（經過紫），不混成灰
      const k = U.clamp((g.p.w || 0) / R.HYPER.N, 0, 1), h = (15 - 165 * k + 360) % 360;
      tint = hsl(h, 0.42, 0.58);
    }
    const paper = [252, 247, 234], lit = mix(paper, tint, 0.08), mid = mix(paper, tint, 0.34), deep = mix(tint, [60, 42, 30], 0.28);
    const c = cam.proj(X / 2, Y / 2, Z) || [r.w / 2, r.h / 2, r.T], far = Math.hypot(Math.max(c[0], r.w - c[0]), Math.max(c[1], r.h - c[1]));
    // 燈光與紙纖維：存成一張比畫面大一圈的圖，鏡頭動時整張平移（只平移、不縮放，最省），中心挪超過一圈或顏色變了才重畫。
    // 纖維跟著燈的中心走（像糊在燈籠上），重畫時才不會跳
    const glow = lanternGlow(r, c, far, lit, mid, deep);
    const faces = [
      { pts: [[0, 0, Z], [X, 0, Z], [X, Y, Z], [0, Y, Z]], inside: () => cam.z < Z, shade: 'rgba(255,252,240,0.16)' },
      { pts: [[0, 0, 0], [0, 0, Z], [0, Y, Z], [0, Y, 0]], inside: () => cam.x > 0, shade: 'rgba(40,28,16,0.03)' },
      { pts: [[X, 0, 0], [X, Y, 0], [X, Y, Z], [X, 0, Z]], inside: () => cam.x < X, shade: 'rgba(40,28,16,0.05)' },
      { pts: [[0, 0, 0], [X, 0, 0], [X, 0, Z], [0, 0, Z]], inside: () => cam.y > 0, shade: 'rgba(40,28,16,0.07)' },
      { pts: [[0, Y, 0], [0, Y, Z], [X, Y, Z], [X, Y, 0]], inside: () => cam.y < Y, shade: 'rgba(40,28,16,0.13)' },
    ];
    // 看得見的幾面合成一個形狀填一次燈光（共用的邊在裡面，不會有接縫），各面的明暗再一面一面蓋
    const vis = [];
    for (const f of faces) { if (!f.inside()) continue; const q = cam.poly(f.pts); if (q) vis.push([f, q]); }
    const poly = (q) => { q.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]))); ctx.closePath(); };
    ctx.beginPath(); for (const [, q] of vis) poly(q); ctx.fillStyle = glow; ctx.fill('nonzero');
    for (const [f, q] of vis) { ctx.beginPath(); poly(q); ctx.fillStyle = f.shade; ctx.fill(); }
    // 竹篾：四條長稜、每一疊紙的框（燈籠的骨）
    const seg = (a, b, w, col) => { const s = cam.seg(a, b); if (!s) return; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); };
    ctx.lineCap = 'round';
    for (const [x0, y0] of [[0, 0], [X, 0], [X, Y], [0, Y]]) seg([x0, y0, 0], [x0, y0, Z], Math.max(3, 0.09 * r.T), 'rgba(52,36,22,0.55)');
    for (let z = Z; z >= 0; z -= 3.5) {
      const k = 1 - z / Z, col = 'rgba(52,36,22,' + (0.18 + 0.22 * k) + ')', w = Math.max(1.5, 0.05 * r.T * (0.6 + k));
      seg([0, 0, z], [X, 0, z], w, col); seg([X, 0, z], [X, Y, z], w, col); seg([X, Y, z], [0, Y, z], w, col); seg([0, Y, z], [0, 0, z], w, col);
    }
    ctx.lineCap = 'butt';
  }
  ORIG.spaceDraw = SP.draw;
  SP.draw = function (r, g, opt) {
    if (!r.bare) lantern(r, g, opt);
    return ORIG.spaceDraw.call(this, r, g, opt);
  };
  ORIG.drawFoe = SP.drawFoe;
  SP.drawFoe = function (r, g, e, cam, fog) {
    if (!r.bare && e.live && e.spawnT <= 0 && e.kind !== 'dot' && SP.seen(g, e)) {
      const ew = g.dim === 4 ? (e.w || 0) - (g.p.w || 0) : 0;
      if (Math.abs(ew) <= R.HYPER.wSlice || g.dim !== 4) {
        const q = cam.proj(e.x, e.y, e.z);
        if (q) { const size = (e.kind === 'boss' ? 3.6 : e.kind === 'shield' ? 1.5 : 1.8) * q[2]; soak(r.ctx, q[0], q[1], size * 0.8, 0.9); }
      }
    }
    return ORIG.drawFoe.call(this, r, g, e, cam, fog);
  };
})();
