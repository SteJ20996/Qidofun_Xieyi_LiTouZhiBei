// render.js —— 水墨渲染：宣紙、米字格、十筆的筆觸、字、敵的墨、零維的點、一維的線、二維的紙（正面、背面、莫比烏斯環）、
// 各種轉場（點拉成線、線展開成紙、力透紙背、紙條扭成環、紙立起來、超正方體翻胞）；三維的畫法在 space.js。
(function () {
  'use strict';
  const U = window.U, R = window.R;
  const FONT = '"LXGW WenKai TC", "BiauKai", "DFKai-SB", "標楷體", "Kaiti TC", "Kaiti SC", "STKaiti", "KaiTi", "Noto Serif TC", "Noto Serif SC", "Noto Serif CJK TC", "PingFang TC", serif';
  const L = (s) => (window.I18N ? window.I18N.t(s) : s);   // 畫布上的字：選了簡體就轉
  const INK = '28,26,23', FOE = '52,24,20', RED = '180,57,42', GOLD = '196,150,52', PAPER = '239,229,207';
  const NUM_CN = '〇一二三四五六七八九';
  const NET_ORDER = ['F', 'R', 'K', 'L', 'T', 'B'];   // 展開圖點亮的順序：正面前右、背面後左、環頂底（v0.10）

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d'); this.camX = 0;
      this.paper = this.makePaper();
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
    get still() { return !!(window.MOTION ? MOTION.less() : window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }   // 少動：不晃畫面（v0.13.24 起照暫停面板「畫面動態」，src/motion.js）
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = ROT.W(); this.h = ROT.H();   // v0.13.11 直拿轉橫：畫面的寬高（src/rot.js）
      this.cv.width = Math.floor(this.w * this.dpr); this.cv.height = Math.floor(this.h * this.dpr);
      this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px';
      this.pattern = null; this.layout();
    }
    // 紙放在畫面中間；上面留給狀態、下面留給筆跡欄與字帖。
    // 觸控（v0.13）：src/touch.js 量好搖桿、筆盤、上下兩排佔掉的邊（this.inset = { t, b, l, r }），紙放進剩下的那一塊
    // v0.14.13 另帶 T：紙一格最多幾點（紙升到狀態框旁邊時，再大就寬到碰到它；touch.js 的 place()）
    layout() {
      const I = this.inset;
      if (I) {
        const W = Math.max(60, this.w - I.l - I.r), H = Math.max(60, this.h - I.t - I.b);
        this.T = Math.max(8, Math.min(W / R.W, H / R.H, I.T || Infinity));
        this.ox = I.l + (W - R.W * this.T) / 2; this.oy = I.t + Math.max(0, (H - R.H * this.T) / 2);
        return;
      }
      if (this.hudM && !this.bare) { this.layoutHud(this.hudM); return; }
      const top = Math.max(this.w < 720 ? 214 : this.w < 1280 ? 150 : 96, this.topMin || 0), bottom = this.w < 720 ? 150 : 138, side = 16;   // 十筆列在頂上一排擺不下時另起一排，紙往下挪（v0.13.8：1280 以下，跟 style.css 的斷點一起；窄的視窗筆鍵列再往下讓時，ui.js 的 fitTop() 給 topMin）
      this.T = Math.max(14, Math.min((this.w - side * 2) / R.W, (this.h - top - bottom) / R.H));
      this.ox = (this.w - R.W * this.T) / 2; this.oy = top + Math.max(0, (this.h - top - bottom - R.H * this.T) / 2);
    }
    // v0.13.23 第二批第 10 項（電腦，寬過 720）：紙照 ui.js 量到的介面排（M = { top, bottom, corners: [{ l, t, r, b, edge }], cube }，都是畫面上的點）。
    // 中間那排（筆列）一定讓；角上的籤（命墨維、右上那一欄、左下的印與按鍵說明）擺得到紙旁邊就擺旁邊，擺不到才讓（上面的往下讓、下面的往上讓），
    // 每一種讓法都試，挑紙最大的。三維、四維畫的是中間那一塊正方形（R.H 見方），角上的籤擺在它旁邊就好。塗的命條照紙擺、不算（算進去會跟紙互相推）
    layoutHud(M) {
      const w = this.w, h = this.h, side = 16, gap = 10, PW = M.cube ? R.H : R.W, n = M.corners.length;
      let best = null;
      for (let m = 0; m < 1 << n; m++) {
        let top = Math.max(60, M.top + gap), bottom = Math.max(40, h - M.bottom);
        const beside = [];
        M.corners.forEach((c, i) => { if (m & (1 << i)) { if (c.edge === 'top') top = Math.max(top, c.b + gap); else bottom = Math.max(bottom, h - c.t + gap); } else beside.push(c); });
        let T = Math.min((w - side * 2) / R.W, (h - top - bottom) / R.H);
        for (const c of beside) {
          const y0 = top + Math.max(0, (h - top - bottom - R.H * T) / 2), y1 = y0 + R.H * T;
          if (c.b <= y0 || c.t >= y1) continue;   // 上下碰不到紙
          T = Math.min(T, c.l + c.r < w ? (w - 2 * (c.r + 8)) / PW : (2 * c.l - w - 16) / PW);
        }
        T = Math.max(14, T);
        if (!best || T > best.T + 1e-6) best = { T, top, bottom };
      }
      this.T = best.T;
      this.ox = (w - R.W * this.T) / 2; this.oy = best.top + Math.max(0, (h - best.top - best.bottom - R.H * this.T) / 2);
    }
    // v0.13.22 角上小圖的框：跟介面的紙籤同一套（紙色底、0.3 的墨線、框外一圈 3 點的絹、往下淡淡的影），style.css 的 --slip／--sline／--silk
    slip(ctx, x, y, w, h) {
      if (this.slipBox) this.slipBox.push({ l: x - 3, t: y - 3, r: x + w + 3, b: y + h + 3 });
      ctx.save(); ctx.shadowColor = 'rgba(60,45,20,0.12)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
      ctx.fillStyle = 'rgba(200,205,189,0.55)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6); ctx.restore();
      ctx.fillStyle = 'rgba(246,239,223,0.93)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(' + INK + ',0.3)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
    // 角上的小圖（展開圖、莫比烏斯小環、三維俯視圖）放哪：平常是右邊；觸控時右邊是筆盤，改放 touch.js 給的那一塊（this.mini = { x, y, w, h }）
    // v0.14.12 左邊那一欄擺不下、放進紙的左上角時（touch.js 給 corner）：靠左擺，上緣照這塊小圖自己那幾欄上面的介面（over：命墨維、狀態框、右上的鈕，各留 10 點），
    // 不照整張紙的上緣——狀態框排到鈕底下、伸進紙的右上角時紙往下挪，小圖原本跟著往下、蓋住更多三維的畫面（第一代 SE 越南文三維從三成九到五成三）
    miniAt(W, H, x0, y0) {
      const m = this.mini; if (!m) return [x0, y0];
      if (m.corner) return (this.miniPos = [m.x, Math.max(m.y, ...(m.over || []).filter(q => q.r > m.x + 1 && q.l < m.x + W - 1).map(q => q.b + 10))]);
      return (this.miniPos = [m.x + Math.max(0, m.w - W), m.y + Math.min(Math.max(0, m.h - H), Math.max(0, y0 - m.y))]);
    }
    // 小圖上面另疊一張（三維第二胞起的超正方體）擺得下嗎：不高過那一塊的上緣；紙的左上角那一種另外不碰它那幾欄上面的介面（v0.14.12）
    miniFree(x, y, w, h) {
      const m = this.mini; if (!m) return true;
      if (y < m.y) return false;
      return !m.corner || !(m.over || []).some(q => q.r > x + 1 && q.l < x + w - 1 && q.b + 10 > y);
    }
    sx(x) { return this.ox + (x - this.camX) * this.T; }   // camX：莫比烏斯環上鏡頭跟著人左右捲
    sy(y) { return this.oy + y * this.T; }
    // 敵這一幀畫在畫布的哪裡（v0.13.7 起 e.scr 給引路指；v0.13.10 提示貼在事發處：e.scrF 是哪一幀畫的，不是這一幀就是沒畫到——死了、在鏡頭後；
    // e.scrB 是連頭上筆順提示的外框 [左, 上, 右, 下]，名籤擺在它上面、別的提示讓開它）。hint：[提示中心 x, 底線 y, 一格 s, 筆數, 只畫筆]，照 hint() 的尺寸算
    pin(e, x, y, r, hint) {
      e.scr = [x, y, r]; e.scrF = this.frameN;
      let l = x - r, t = y - r, rr = x + r, b = y + r;
      if (hint) {
        const [hx, hy, s, n, bare0] = hint, bare = bare0 || (window.TOUCH && TOUCH.on), w = n * s + (n - 1) * s * 0.28, fs = Math.max(13, Math.round(s * 0.62));
        l = Math.min(l, hx - w / 2 - 4); rr = Math.max(rr, hx + w / 2 + 4); t = Math.min(t, hy - s - 3); b = Math.max(b, hy - s - 3 + (bare ? s + 6 : s + fs + 7));
      }
      e.scrB = [l, t, rr, b];
    }
    // 紙上（三維、四維是空間裡）的一點 → 這一幀畫布上的 [x, y, 一格幾點]（v0.13.10 題字貼在事發處用）。
    // 莫比烏斯環照 wrapAll 的規矩換到人這一份（半圈外的換到另一份、上下顛倒）；轉場中、零維、一維、落在鏡頭後面回 null
    proj(g, pt) {
      if (!pt || !g || !g.p || g.state === 'shift') return null;
      if (g.dim >= 3) return this.cam ? this.cam.proj(pt[0], pt[1], pt[2] !== undefined ? pt[2] : g.p.z || 0) : null;
      if (g.dim !== 2) return null;
      let x = pt[0], y = pt[1];
      if (g.mob) {
        const L = R.MOBIUS.L, half = L / 2 + 0.5;
        for (let i = 0; i < 4 && x - g.p.x > half; i++) { x -= L; y = R.H - y; }
        for (let i = 0; i < 4 && x - g.p.x < -half; i++) { x += L; y = R.H - y; }
      }
      return [this.sx(x), this.sy(y), this.T];
    }
    // 螢幕座標 → 紙上的格（測試與滑鼠用）
    toWorld(px, py) { return [(px - this.ox) / this.T + this.camX, (py - this.oy) / this.T]; }

    makePaper() {
      const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d');
      x.fillStyle = '#efe5cf'; x.fillRect(0, 0, S, S);
      const img = x.getImageData(0, 0, S, S), d = img.data, rnd = U.mulberry32(7);
      for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8; }
      x.putImageData(img, 0, 0);
      x.strokeStyle = 'rgba(120, 95, 60, 0.07)'; x.lineWidth = 1;
      for (let i = 0; i < 160; i++) {
        const ax = rnd() * S, ay = rnd() * S, a = rnd() * Math.PI * 2, l = 10 + rnd() * 40;
        x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(ax + Math.cos(a + 0.5) * l * 0.5, ay + Math.sin(a + 0.5) * l * 0.5, ax + Math.cos(a) * l, ay + Math.sin(a) * l); x.stroke();
      }
      return c;
    }

    // ---------- 筆觸 ----------
    // 一筆的形交給 BRUSH（brush.js，照楷書：起筆斜落一頓、行筆略細、折處頓肩、收筆頓／垂露／出鋒，邊上帶抖、快筆有飛白）。
    // a→b 是運筆的方向（螢幕像素），w 是最粗處，prog 寫到哪裡（0–1）
    brush(ctx, code, ax, ay, bx, by, w, prog, rgb, alpha, seed) { BRUSH.draw(ctx, code, [[ax, ay], [bx, by]], w, prog, rgb, alpha, seed, PAPER); }
    // 點：一顆墨，尖朝來的方向（預設從左上落筆、往右下按）
    dotBrush(ctx, x, y, fx, fy, r, rgb, alpha) {
      const a = Math.atan2(fy, fx);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(-r * 1.3, -r * 0.2);
      ctx.quadraticCurveTo(-r * 0.2, -r * 1.1, r * 0.8, -r * 0.3);
      ctx.quadraticCurveTo(r * 1.2, r * 0.6, r * 0.1, r * 0.9);
      ctx.quadraticCurveTo(-r * 0.8, r * 0.7, -r * 1.3, -r * 0.2);
      ctx.fillStyle = 'rgba(' + rgb + ',' + alpha + ')'; ctx.fill(); ctx.restore();
    }
    glyph(ctx, ch, x, y, size, color) {
      ctx.font = Math.round(size) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = color; ctx.fillText(L(ch), x, y + size * 0.04);
    }
    // 這幾個字用 glyph 畫出來多寬（v0.13.8：角上小圖的標題放大到 13 點，框照字寬撐開）
    textW(ctx, ch, size) { ctx.font = Math.round(size) + 'px ' + FONT; return ctx.measureText(L(ch)).width; }
    // 鏡像的字：mx = −1 左右相反（紙背、澤），my = −1 上下顛倒（莫比烏斯環的另一份）
    glyphM(ctx, ch, x, y, size, color, mx, my) {
      if (mx === 1 && my === 1) { this.glyph(ctx, ch, x, y, size, color); return; }
      ctx.save(); ctx.translate(x, y); ctx.scale(mx, my); this.glyph(ctx, ch, 0, 0, size, color); ctx.restore();
    }
    // 筆的代號 → 以 (x, y) 為中點、長 len 像素的一筆。寫完的筆形不變，存成 Path2D 重複用（散筆每幀都畫）
    strokeAt(ctx, code, x, y, len, w, rgb, alpha, seed, prog) {
      const s = R.STROKES[code];
      if (s.dot) { this.dotBrush(ctx, x, y, 1, 1, w * 0.9, rgb, alpha); return; }
      if (prog !== undefined && prog < 1) { this.brushPoly(ctx, code, s.path.map(([a, b]) => [x + a * len, y + b * len]), w, prog, rgb, alpha, seed); return; }
      const key = code + '|' + Math.round(len) + '|' + Math.round(w * 2) + '|' + (seed || 0);
      this.fillCached(ctx, key, () => BRUSH.shape(code, s.path.map(([a, b]) => [a * len, b * len]), w, 1, seed).polys, x, y, rgb, alpha);
    }
    fillCached(ctx, key, make, x, y, rgb, alpha) {
      const C = this.pathCache || (this.pathCache = new Map());
      let P = C.get(key);
      if (!P) {
        if (C.size > 600) C.clear();
        P = new Path2D(); for (const poly of make()) { P.moveTo(poly[0][0], poly[0][1]); for (let i = 1; i < poly.length; i++) P.lineTo(poly[i][0], poly[i][1]); P.closePath(); }
        C.set(key, P);
      }
      ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(' + rgb + ',' + alpha + ')'; ctx.fill(P); ctx.restore();
    }
    // 折線的一筆（任意點）：照筆的代號畫
    brushPoly(ctx, code, pts, w, prog, rgb, alpha, seed) { BRUSH.draw(ctx, code, pts, w, prog, rgb, alpha, seed, PAPER); }
    // 小小的一筆（提示、圖示用）：一樣是毛筆的形，只是細一些
    miniStroke(ctx, code, cx, cy, s, rgb, alpha) {
      const st = R.STROKES[code];
      if (st.dot) { this.dotBrush(ctx, cx, cy, 1, 1, s * 0.2, rgb, alpha); return; }
      this.fillCached(ctx, 'm' + code + '|' + Math.round(s * 2), () => BRUSH.shape(code, st.path.map(([a, b]) => [a * s * 0.82, b * s * 0.82]), Math.max(2.4, s * 0.26), 1, 11).polys, cx, cy, rgb, alpha);
    }
    // 敵頭上的筆順提示：一排小筆，底下是鍵號；寫對的亮紅。bare：只畫筆、不寫鍵號（四維，v0.13.5 使用者：只顯示字和筆畫順序）
    // v0.13.8：鍵號不小於 13 點（照《墨畫蒼生》的字級規矩）；觸控一律 bare——筆盤上就有筆形，提示裡的鍵號用不上
    hint(ctx, seq, x, y, s, k, alpha, bare) {
      if (window.TOUCH && TOUCH.on) bare = true;
      const n = seq.length, gap = s * 0.28, w = n * s + (n - 1) * gap, x0 = x - w / 2, al = alpha === undefined ? 1 : alpha;
      const fs = Math.max(13, Math.round(s * 0.62)), hh = bare ? s + 6 : s + fs + 7;
      if (this.onFelt(this._g)) this.label(ctx, x0 - 4, y - s - 3, w + 8, hh, al * 3);   // v0.13.23 落在毛氈上：籤不透，淡的提示是淡的筆在白籤上、不是一塊灰
      else { ctx.fillStyle = 'rgba(' + PAPER + ',' + 0.82 * al + ')'; ctx.fillRect(x0 - 4, y - s - 3, w + 8, hh); }
      for (let i = 0; i < n; i++) {
        const cx = x0 + i * (s + gap) + s / 2, cy = y - s / 2, on = i < k;
        this.miniStroke(ctx, seq[i], cx, cy, s * 0.9, on ? RED : INK, (on ? 1 : 0.85) * al);
        if (bare) continue;
        ctx.font = fs + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(' + (on ? RED : INK) + ',' + 0.7 * al + ')'; ctx.fillText(R.STROKES[seq[i]].key, cx, y + 2 + fs / 2);
      }
    }

    // ---------- 一幀 ----------
    draw(g) {
      const ctx = this.ctx, now = performance.now() / 1000;
      this.you = null;   // 這一幀「人」畫在畫布的哪裡（v0.13.7：引路的指線、小紙籤、教學框避開人；一維的敵另記在 e.scr）
      this.frameN = (this.frameN || 0) + 1; this.cam = null;   // v0.13.10：第幾幀（敵的 e.scrF 對得上才算這一幀畫到）、三四維這一幀的鏡頭（SPACE.draw 填）
      this.slipBox = [];   // v0.14.5 這一幀畫在畫布上的紙籤（角上的小圖、w 尺）：開場的橫幅擺的時候讓開它們（ui.js 的 placeBanner）
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this._g = g;   // 這一幀畫的是哪一局（v0.13.23：底、提示要看是幾維）
      this.ground(ctx, g);
      const p = g.p;
      if (!p) return;
      this.camX = g.mob && !(g.state === 'shift') ? p.x - R.W / 2 : 0;
      ctx.save();
      if (g.shake > 0 && !this.still) ctx.translate((Math.random() - 0.5) * g.shake * 14, (Math.random() - 0.5) * g.shake * 14);
      if (g.state === 'shift' && g.shift) this.drawShift(ctx, g, now);
      else if (g.dim === 0) this.drawPoint(ctx, g, now);
      else if (g.dim === 1) this.drawLine(ctx, g, now);
      else if (g.dim >= 3) SPACE.draw(this, g);
      else this.draw2D(ctx, g, now);
      ctx.restore();
      // 教程：指著「人」
      if (g.tutor && g.tutor.point === 'player' && g.dim === 1) {
        const q = this.lineAt(p.x), x = q[0], y = q[1] - 1.1 * this.T, b = Math.sin(now * 5) * 4;
        ctx.fillStyle = 'rgba(' + RED + ',0.9)'; ctx.beginPath(); ctx.moveTo(x, y + b); ctx.lineTo(x - 9, y - 14 + b); ctx.lineTo(x + 9, y - 14 + b); ctx.closePath(); ctx.fill();
        const yt = EN.tr('你 · You', 'You', 'あなた', 'Bạn');
        if (this.onFelt(g)) { const w = this.textW(ctx, yt, 18) + 16; this.label(ctx, x - w / 2, y - 41 + b, w, 26); }   // v0.13.23 紙條上面是深色毛氈：墊一張籤
        this.glyph(ctx, yt, x, y - 28 + b, 18, 'rgba(' + RED + ',0.95)');
      }
      if (p.hurtT > 0) { ctx.fillStyle = 'rgba(' + RED + ',' + (p.hurtT * 0.5) + ')'; ctx.fillRect(0, 0, this.w, 6); ctx.fillRect(0, this.h - 6, this.w, 6); ctx.fillRect(0, 0, 6, this.h); ctx.fillRect(this.w - 6, 0, 6, this.h); }
    }
    // 整張畫面的底：一張宣紙、比紙暗一點的桌面。v0.13.23 起遊戲裡由 src/look.js 換成毛氈與燈光（主頁背景的示範 bare 照這裡）
    ground(ctx, g) {
      if (!this.pattern) this.pattern = ctx.createPattern(this.paper, 'repeat');
      ctx.fillStyle = this.pattern; ctx.fillRect(0, 0, this.w, this.h);
      ctx.fillStyle = 'rgba(90,70,40,0.07)'; ctx.fillRect(0, 0, this.w, this.h);   // 桌面比紙暗一點
    }
    // 畫在毛氈上的字墊一張不透的籤（v0.13.23：一維的筆順提示、換段的副題、指著人的那一句……；淡進淡出時籤比字先到齊）
    label(ctx, x, y, w, h, al) {
      const a = Math.min(1, al === undefined ? 1 : al);
      ctx.fillStyle = 'rgba(250,244,230,' + 0.96 * a + ')'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(43,33,24,' + 0.22 * a + ')'; ctx.lineWidth = 1; ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    }
    // 這一處的底是不是毛氈（v0.13.23）：一維、零維、三四維都是，二維的字都裁在紙裡；主頁背景的示範（bare）沒有毛氈
    onFelt(g) { return !this.bare && !!window.LOOK && !!g && g.dim !== 2; }
    // 可能落在毛氈上的字（一維紙條外的滯、飄字）：先描一圈紙色的邊再寫，紙上氈上都看得清（v0.13.23）
    glyphLit(ctx, ch, x, y, size, color, a) {
      if (this.onFelt(this._g)) {
        ctx.save(); ctx.font = Math.round(size) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, 0.2 * size); ctx.strokeStyle = 'rgba(250,244,230,' + 0.92 * (a === undefined ? 1 : a) + ')'; ctx.strokeText(L(ch), x, y + size * 0.04); ctx.restore();
      }
      this.glyph(ctx, ch, x, y, size, color);
    }
    draw2D(ctx, g, now) {
      const T = this.T;
      if (g.mob) this.band(ctx, g, now); else { this.sheet(ctx, g.mirror); this.netCreases(ctx, g); }
      const m = 0.4 * T; ctx.save(); ctx.beginPath(); ctx.rect(this.ox - m, this.oy - m, R.W * T + 2 * m, R.H * T + 2 * m); ctx.clip();
      if (g.mirror) this.bleed(ctx, g, 1);
      this.hazardsUnder(ctx, g);
      this.spells(ctx, g, now);
      this.inkMarks(ctx, g);
      this.dropsDraw(ctx, g, now);
      this.foesDraw(ctx, g, now);
      this.shots(ctx, g);
      this.hazardsOver(ctx, g, now);
      this.playerDraw(ctx, g, now);
      this.fxDraw(ctx, g);
      ctx.restore();
      if (!this.bare) { if (g.mob) this.mobiusMini(ctx, g, now); this.netMini(ctx, g); }   // bare：主頁背景的示範局（src/attract.js）不畫角上的小圖
    }
    // 展開圖六格，三關各點亮兩格（v0.10，使用者同意的：關數不加，但看得出這一章走到哪）：正面亮前、右，背面亮後、左，
    // 莫比烏斯環亮頂、底——正是摺正方體前，從紙條尾巴撕下來補到上下的那兩格。一關打到一半亮第一格，打完亮第二格
    netLit(g) {
      if (!g.run || g.dim !== 2) return 0;
      const n = (R.PAGES[g.run.page] || { waves: [1] }).waves.length, f = g.pageDone || g.state === 'reward' ? 1 : U.clamp(g.wave / n, 0, 1);
      return Math.min(6, Math.floor((g.run.page + f) * 2 + 1e-6));
    }
    netMini(ctx, g) {
      const lit = this.netLit(g), s = 15, tl = EN.tr('展開圖 ' + lit + '／6', 'net ' + lit + '/6', '展開図 ' + lit + '／6', 'khai triển ' + lit + '/6');
      const W = Math.max(4 * s + 26, Math.ceil(this.textW(ctx, tl, 13)) + 14), H = 3 * s + 37, [x0, y0] = this.miniAt(W, H, this.w - W - 16, Math.max(this.oy + 120, this.h - H - 170));
      this.slip(ctx, x0, y0, W, H);
      this.glyph(ctx, tl, x0 + W / 2, y0 + 12, 13, 'rgba(' + INK + ',0.6)');
      const N = this.NET(), bx = x0 + (W - 4 * s) / 2, by = y0 + 25;
      NET_ORDER.forEach((k, i) => {
        const [qx, qy] = N.sq[k], x = bx + (qx - N.x0) / N.s * s, y = by + qy / N.s * s, on = i < lit;
        ctx.fillStyle = on ? 'rgba(' + GOLD + ',0.55)' : 'rgba(255,250,238,0.6)'; ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = on ? 'rgba(' + GOLD + ',0.95)' : 'rgba(' + RED + ',0.35)'; ctx.lineWidth = on ? 1.5 : 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
      });
    }
    // 紙背：正面寫過的筆透過來，左右相反、淡淡的。整份筆跡先畫在另一張畫布上，再以一個固定的淡度疊上來：
    // 筆再多、再重疊，透過來也只有這麼深（原本一筆一筆各疊一成，正面寫得多的地方會透成一團黑，把敵和人都蓋掉）
    bleed(ctx, g, alpha) {
      const T = this.T, tr = g.trace && g.trace.length ? g.trace : null; if (!tr) return;
      const key = [tr.length, this.w, this.h, this.dpr, T, this.ox, this.oy].join('|');
      if (this.bleedKey !== key) {
        const c = this.bleedCv || (this.bleedCv = document.createElement('canvas'));
        c.width = Math.floor(this.w * this.dpr); c.height = Math.floor(this.h * this.dpr);
        const bc = c.getContext('2d'); bc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        bc.translate(this.sx(R.W / 2), 0); bc.scale(-1, 1); bc.translate(-this.sx(R.W / 2), 0);
        for (const m of tr) {
          if (m.pts) this.brushPoly(bc, m.code, m.pts.map(([a, b]) => [this.sx(a), this.sy(b)]), R.STROKE_W * T, 1, '90,80,70', 0.85, m.seed);
          else this.dotBrush(bc, this.sx(m.x), this.sy(m.y), m.fx, m.fy, m.r * T * 0.8, '90,80,70', 0.85);
        }
        this.bleedKey = key;
      }
      ctx.save(); ctx.globalAlpha = 0.16 * alpha; ctx.drawImage(this.bleedCv, 0, 0, this.w, this.h); ctx.restore();
    }

    // ---------- 零維：一個點 ----------
    drawPoint(ctx, g, now) {
      const T = this.T, cx = this.sx(R.W / 2), cy = this.sy(PROLOGUE.Y);
      this.you = [cx, cy, 0.5 * T];
      ctx.save(); ctx.globalAlpha = 0.22; this.sheet(ctx); ctx.restore();
      this.inkMarks(ctx, g);
      const r = (0.32 + 0.05 * Math.sin(now * 3)) * T;
      const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 4); halo.addColorStop(0, 'rgba(' + INK + ',0.12)'); halo.addColorStop(1, 'rgba(' + INK + ',0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, r * 4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(' + INK + ',0.95)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
      this.fxDraw(ctx, g);
    }

    // ---------- 一維：一條線 ----------
    // 線隨進度慢慢捲起來：線長不變、彎成弧，正完最後一個字時首尾相接成一個圈——圈圍出了面，為二維鋪墊。
    // 字像摩天輪的廂一樣保持正立（讀得清楚），只有位置跟著弧走。
    curlTarget(g) { const L = g.line; if (!L) return 0; return g.state === 'ascend' ? 1 : LINE.curl(g); }   // v0.10：三段各 120°（LINE.curl）
    curlStep(g, now) {
      const tg = this.curlTarget(g), dt = this._curlNow ? Math.min(0.1, now - this._curlNow) : 0; this._curlNow = now;
      if (!g.line || g.line.wave < 0 && !g.line.killed) this.curl = tg; else this.curl = (this.curl || 0) + (tg - (this.curl || 0)) * Math.min(1, dt * 2.2);
      return this.curl;
    }
    // 線上 x 那一點在畫面上的位置與切線角 φ（c：捲了幾成，1 是一整圈）
    lineAt(x, c) {
      const T = this.T, y0 = this.sy(R.LINE.y), cx = this.sx(R.W / 2);
      if (c === undefined) c = this.curl || 0;
      if (c < 0.002) return [this.sx(x), y0, 0];
      const th = 2 * Math.PI * c, Rr = R.W * T / th, ext = Rr * (1 - Math.cos(Math.min(th / 2, Math.PI))), yb = y0 + ext / 2, phi = (x - R.W / 2) * T / Rr;
      return [cx + Rr * Math.sin(phi), yb - Rr * (1 - Math.cos(phi)), phi];
    }
    // 捲著的線：兩頭收尖；還沒接上的那一段用淡淡的虛線預告（首尾會在那裡相接）
    curledLine(ctx, alpha, c) {
      const T = this.T, w = 0.15 * T, N = 120, up = [], dn = [];
      if (c > 2 / 3 && c < 0.999) {   // 第三段「合」：圈裡隱約出現紙面，替二維鋪墊（v0.10）
        const th = 2 * Math.PI * c, Rr = R.W * T / th, k = U.smooth(U.clamp((c - 2 / 3) * 3, 0, 1)), ccy = this.lineAt(R.W / 2, c)[1] - Rr;
        ctx.fillStyle = 'rgba(255,250,238,' + 0.4 * k * alpha + ')'; ctx.beginPath(); ctx.arc(this.sx(R.W / 2), ccy, Rr * 0.97, 0, 7); ctx.fill();
      }
      for (let i = 0; i <= N; i++) {
        const x = 0.1 + (R.W - 0.2) * i / N, [px, py, phi] = this.lineAt(x, c), e = Math.min(i, N - i) / N, wi = w * (e < 0.08 ? 0.35 + 0.65 * e / 0.08 : 1) / 2;
        const nx = -Math.sin(phi), ny = -Math.cos(phi);
        up.push([px + nx * wi, py + ny * wi]); dn.push([px - nx * wi, py - ny * wi]);
      }
      ctx.fillStyle = 'rgba(' + INK + ',' + alpha + ')'; ctx.beginPath();
      up.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); for (let i = dn.length - 1; i >= 0; i--) ctx.lineTo(dn[i][0], dn[i][1]);
      ctx.closePath(); ctx.fill();
      if (c > 0.5 && c < 0.999) {
        const th = 2 * Math.PI * c, Rr = R.W * T / th, cy = this.lineAt(R.W / 2, c)[1] - Rr;   // 圓心在弧最低點正上方 Rr
        ctx.strokeStyle = 'rgba(' + INK + ',' + 0.22 * alpha + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.arc(this.sx(R.W / 2), cy, Rr, Math.PI / 2 + th / 2, Math.PI / 2 - th / 2 + 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    drawLine(ctx, g, now) {
      const T = this.T, p = g.p, L = g.line, y0 = this.sy(R.LINE.y), c = this.curlStep(g, now);
      ctx.save(); ctx.globalAlpha = 0.28; this.sheet(ctx); ctx.restore();   // 紙還沒展開：淡淡的
      if (c < 0.002) this.worldLine(ctx, y0, 0.8); else this.curledLine(ctx, 0.8, c);
      if (!L) return;
      const fl = LINE.front(g, -1), fr = LINE.front(g, 1);
      for (const e of g.foes) {
        const [x, y] = this.lineAt(e.x), form = e.spawnT > 0 ? 1 - Math.min(1, e.spawnT / R.LINE.form) : 1;
        const front = e === fl || e === fr, facing = front && Math.sign(e.x - p.x) === L.face;
        this.pin(e, x, y - 0.05 * T, 0.65 * T, front && e.spawnT <= 0 ? [x, y - 1.05 * T, Math.max(12, 0.42 * T), e.seq.length] : null);   // 引路指著它用（v0.13.7）、名籤擺在頭上（v0.13.10）
        const al = (e.flash > 0 ? 0.5 : 0.95) * form;
        if (e.seq.length === 1) this.strokeAt(ctx, e.seq, x, y - 0.05 * T, 1.0 * T, 0.3 * T, FOE, al, e.id * 7 + 1);
        else this.glyph(ctx, e.t, x, y - 0.05 * T, 1.25 * T, 'rgba(' + FOE + ',' + al + ')');
        if (front && e.spawnT <= 0) {
          this.hint(ctx, e.seq, x, y - 1.05 * T, Math.max(12, 0.42 * T), facing ? L.k : 0, facing ? 1 : 0.5);
          if (facing) { ctx.strokeStyle = 'rgba(' + RED + ',0.75)'; ctx.lineWidth = 2; ctx.strokeRect(x - 0.7 * T, y - 0.72 * T, 1.4 * T, 1.44 * T); }
        }
      }
      // 寫的筆畫在人的位置：整筆跟著人搬到弧上
      const [x, y, phi] = this.lineAt(p.x), mx = x - this.sx(p.x), my = y - y0;
      ctx.save(); ctx.translate(mx, my);
      for (const m of g.marks) { if (m.t < 0) continue; const fade = 0.85 * Math.max(0, 1 - m.t / m.life), prog = Math.min(1, m.t / 0.08); if (m.pts) this.brushPoly(ctx, m.code, m.pts.map(([a, b]) => [this.sx(a), this.sy(b)]), 0.32 * T, prog, INK, fade, m.seed); else this.dotBrush(ctx, this.sx(m.x), this.sy(m.y), m.fx, m.fy, m.r * T, INK, fade); }
      ctx.restore();
      // 人與面向（箭頭順著弧的切線）
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 0.8 * T);
      halo.addColorStop(0, 'rgba(255,250,238,0.9)'); halo.addColorStop(1, 'rgba(255,250,238,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 0.8 * T, 0, 7); ctx.fill();
      this.glyph(ctx, '人', x, y - 0.05 * T, 1.3 * T, 'rgba(' + (p.hurtT > 0 ? RED : INK) + ',1)');
      this.you = [x, y - 0.05 * T, 0.65 * T];
      const tx = Math.cos(phi) * L.face, ty = -Math.sin(phi) * L.face, nx = -Math.sin(phi), ny = -Math.cos(phi), ax = x + tx * 0.78 * T, ay = y + ty * 0.78 * T;
      ctx.fillStyle = 'rgba(' + RED + ',0.9)'; ctx.beginPath(); ctx.moveTo(ax + tx * 9, ay + ty * 9); ctx.lineTo(ax + nx * 6, ay + ny * 6); ctx.lineTo(ax - nx * 6, ay - ny * 6); ctx.closePath(); ctx.fill();
      if (L.stall > 0) this.glyphLit(ctx, EN.word('滯'), x, y - 1.05 * T, Math.max(13, 0.5 * T), 'rgba(' + RED + ',0.8)');
      this.fxDraw(ctx, g, (a, b) => { const q = this.lineAt(a); return [q[0], q[1] + (b - R.LINE.y) * T]; });
    }

    // 一維的那一條線：筆直，兩頭微微收
    worldLine(ctx, y, alpha) {
      const T = this.T, x0 = this.sx(0.1), x1 = this.sx(R.W - 0.1), w = 0.15 * T;
      ctx.fillStyle = 'rgba(' + INK + ',' + alpha + ')'; ctx.beginPath();
      ctx.moveTo(x0, y - w * 0.25); ctx.quadraticCurveTo(x0 + T, y - w * 0.6, x0 + 2 * T, y - w / 2); ctx.lineTo(x1 - 2 * T, y - w / 2); ctx.quadraticCurveTo(x1 - T, y - w * 0.55, x1, y - w * 0.15);
      ctx.lineTo(x1, y + w * 0.2); ctx.quadraticCurveTo(x1 - T, y + w * 0.55, x1 - 2 * T, y + w / 2); ctx.lineTo(x0 + 2 * T, y + w / 2); ctx.quadraticCurveTo(x0 + T, y + w * 0.6, x0, y + w * 0.25);
      ctx.closePath(); ctx.fill();
    }

    // ---------- 轉場 ----------
    drawShift(ctx, g, now) {
      const sh = g.shift, k = U.smooth(sh.t / sh.T), T = this.T, cx = this.sx(R.W / 2), cy = this.sy(R.LINE.y);
      if (sh.kind === 'flip') { this.shiftFlip(ctx, g, sh.t / sh.T, now); return; }
      if (sh.kind === 'mobius') { this.shiftMobius(ctx, g, sh.t / sh.T, now); return; }
      if (sh.kind === 'tess' || sh.kind === 'cell') { this.shiftTess(ctx, g, sh.t / sh.T, now, sh.kind === 'tess'); return; }
      if (sh.kind === 'arc' || sh.kind === 'seg') { this.shiftStep(ctx, g, sh, now); return; }
      if (sh.to === 1) this.shiftOne(ctx, g, sh.t / sh.T, now);
      else if (sh.to === 2) this.shiftDisc(ctx, g, sh.t / sh.T, now);
      else if (sh.to === 3) this.shiftFold(ctx, g, sh.t / sh.T, now);
      else this.shiftHyper(ctx, g, sh.t / sh.T, now);
    }
    // 一維換一段（線停在 120°、240°，接著捲）與四維換一段（v0.10）：場面照舊，正中一塊紙寫下一段的名字，淡進淡出。
    // 大字一律是漢字（起承合、入遊歸），外語版的意思寫在底下那一行
    shiftStep(ctx, g, sh, now) {
      const arc = sh.kind === 'arc', T = this.T, u = sh.t / sh.T, al = U.smooth(U.clamp(u / 0.25, 0, 1)) * U.smooth(U.clamp((1 - u) / 0.3, 0, 1));
      if (arc) this.drawLine(ctx, g, now); else SPACE.draw(this, g);
      const lv = arc ? R.LINE.arcs[sh.page] : R.HYPER.levels[sh.page]; if (!lv || al <= 0.01) return;
      const cx = this.sx(R.W / 2), cy = this.sy(R.H / 2) - 0.6 * T, n = sh.page + 1;
      const sub = arc ? EN.tr('第' + NUM_CN[n] + '段 · 線已捲到 ' + R.LINE.arcs[sh.page - 1].deg + '°', 'Stretch ' + n + ' · ' + lv.en + ' · the line has curled ' + R.LINE.arcs[sh.page - 1].deg + '°', '第' + NUM_CN[n] + '段 · 線は ' + R.LINE.arcs[sh.page - 1].deg + '° まで巻いた', 'Đoạn ' + n + ' · ' + lv.vi + ' · đường thẳng đã cuộn ' + R.LINE.arcs[sh.page - 1].deg + '°')
        : EN.tr('第四章 · 第' + NUM_CN[n] + '段', 'Chapter 4 · stretch ' + n + ' · ' + lv.en, '第四章 · 第' + NUM_CN[n] + '段', 'Chương 4 · đoạn ' + n + ' · ' + lv.vi);
      // 大字放在橫幅（標題與說明）上面，不跟它疊在一起
      const gy = cy - 4.3 * T - 0.3 * T * (1 - al), g0 = ctx.createRadialGradient(cx, gy, 0, cx, gy, 2.4 * T);
      g0.addColorStop(0, 'rgba(' + PAPER + ',' + 0.9 * al + ')'); g0.addColorStop(0.7, 'rgba(' + PAPER + ',' + 0.55 * al + ')'); g0.addColorStop(1, 'rgba(' + PAPER + ',0)');
      ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(cx, gy, 2.4 * T, 0, 7); ctx.fill();
      this.glyph(ctx, EN.ja ? lv.ja : lv.name, cx, gy, 2.8 * T, 'rgba(' + INK + ',' + 0.9 * al + ')');
      const fs = Math.max(13, 0.48 * T), sy = cy + 2.0 * T;
      if (this.onFelt(g)) { const w = this.textW(ctx, sub, fs) + fs * 1.6, h = fs * 1.9; this.label(ctx, cx - w / 2, sy - h / 2, w, h, al); }   // v0.13.23 紅字的副題落在紙條底下的毛氈上
      this.glyph(ctx, sub, cx, sy, fs, 'rgba(' + RED + ',' + 0.9 * al + ')');
    }
    // 零維 → 一維：寫「一」。點落到左邊起筆，一筆由左往右寫過去，筆尖就是那個點
    shiftOne(ctx, g, u, now) {
      const T = this.T, cx = this.sx(R.W / 2), cy = this.sy(R.LINE.y), x0 = this.sx(0.1), x1 = this.sx(R.W - 0.1);
      ctx.save(); ctx.globalAlpha = 0.22; this.sheet(ctx); ctx.restore();
      const dk = U.smooth(U.clamp(u / 0.3, 0, 1)), wk = U.smooth(U.clamp((u - 0.3) / 0.55, 0, 1));
      const tip = wk > 0 ? U.lerp(x0, x1, wk) : U.lerp(cx, x0, dk), ty = wk > 0 ? cy : U.lerp(this.sy(PROLOGUE.Y), cy, dk);
      if (wk > 0) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, tip, this.h); ctx.clip(); this.worldLine(ctx, cy, 0.85); ctx.restore(); }
      if (wk < 1) { ctx.fillStyle = 'rgba(' + INK + ',0.95)'; ctx.beginPath(); ctx.arc(tip, ty, (wk > 0 ? 0.2 : 0.35) * T, 0, 7); ctx.fill(); }
      this.glyph(ctx, '一', cx, this.sy(PROLOGUE.Y), 1.6 * T, 'rgba(' + RED + ',' + 0.5 * (1 - U.clamp((u - 0.1) / 0.4, 0, 1)) + ')');
      this.glyph(ctx, '人', cx, cy, 1.3 * T, 'rgba(' + INK + ',' + U.clamp((u - 0.85) / 0.15, 0, 1) + ')');
    }
    // 一維 → 二維：首尾相接的圈圍出一塊面——墨從圈裡漲滿成圓，圓再攤成一張紙
    shiftDisc(ctx, g, u, now) {
      const T = this.T, cx = this.sx(R.W / 2), y0 = this.sy(R.LINE.y), Rc = R.W * T / (2 * Math.PI);
      const fk = U.smooth(U.clamp(u / 0.4, 0, 1)), mk = U.smooth(U.clamp((u - 0.4) / 0.5, 0, 1));
      const w = U.lerp(2 * Rc, R.W * T, mk), h = U.lerp(2 * Rc, R.H * T, mk), rr = U.lerp(Rc, 0, mk), ccy = U.lerp(y0, this.sy(R.H / 2), mk);
      ctx.save(); ctx.globalAlpha = 0.28 * (1 - mk); this.sheet(ctx); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.roundRect(cx - w / 2, ccy - h / 2, w, h, rr); ctx.clip();
      ctx.globalAlpha = Math.max(fk, mk); this.sheet(ctx); ctx.globalAlpha = 1;
      if (mk < 1) { const gr = ctx.createRadialGradient(cx, ccy, 0, cx, ccy, Math.max(w, h) / 2); gr.addColorStop(0, 'rgba(' + INK + ',0)'); gr.addColorStop(Math.max(0.01, 1 - fk), 'rgba(' + INK + ',0)'); gr.addColorStop(1, 'rgba(' + INK + ',' + 0.25 * (1 - mk) + ')'); ctx.fillStyle = gr; ctx.fillRect(cx - w / 2, ccy - h / 2, w, h); }
      ctx.restore();
      ctx.strokeStyle = 'rgba(' + INK + ',' + 0.85 * (1 - mk) + ')'; ctx.lineWidth = 0.15 * T; ctx.beginPath(); ctx.roundRect(cx - w / 2, ccy - h / 2, w, h, rr); ctx.stroke();
      const px = U.lerp(this.lineAt(g.p.x, 1)[0], this.sx(g.p.x), mk), py = U.lerp(this.lineAt(g.p.x, 1)[1], this.sy(g.p.y), mk);
      this.glyph(ctx, '人', px, py, 1.3 * T, 'rgba(' + INK + ',1)');
    }
    // 二維的紙上隱隱有正方體的展開圖（一字排四格、上下各一格，格邊 H/3）：正面淡、背面濃，摺起來就是第三章
    NET() { const s = R.H / 3, x0 = R.W / 2 - 1.5 * s; return { s, x0, sq: { L: [x0, s], F: [x0 + s, s], R: [x0 + 2 * s, s], K: [x0 + 3 * s, s], T: [x0 + s, 0], B: [x0 + s, 2 * s] } }; }
    netCreases(ctx, g) {
      if (g.mob || !g.run) return;
      const n = (R.PAGES[g.run.page] || { waves: [1] }).waves.length, k = U.clamp((g.run.page + (g.pageDone ? 1 : U.clamp(g.wave / n, 0, 1))) / 2, 0, 1);
      if (k <= 0.02) return;
      const N = this.NET(), s = N.s, mx = g.mirror ? (x) => R.W - x : (x) => x, P = (x, y) => [this.sx(mx(x)), this.sy(y)];
      ctx.save(); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(' + RED + ',' + (0.05 + 0.2 * k) + ')';
      const out = [[N.x0 + s, 0], [N.x0 + 2 * s, 0], [N.x0 + 2 * s, s], [N.x0 + 4 * s, s], [N.x0 + 4 * s, 2 * s], [N.x0 + 2 * s, 2 * s], [N.x0 + 2 * s, 3 * s], [N.x0 + s, 3 * s], [N.x0 + s, 2 * s], [N.x0, 2 * s], [N.x0, s], [N.x0 + s, s]];
      ctx.beginPath(); out.forEach((q, i) => { const a = P(q[0], q[1]); i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1]); }); ctx.closePath(); ctx.stroke();
      ctx.setLineDash([6, 6]); ctx.beginPath();
      for (const [a, b] of [[[N.x0 + s, s], [N.x0 + s, 2 * s]], [[N.x0 + 2 * s, s], [N.x0 + 2 * s, 2 * s]], [[N.x0 + 3 * s, s], [N.x0 + 3 * s, 2 * s]], [[N.x0 + s, s], [N.x0 + 2 * s, s]], [[N.x0 + s, 2 * s], [N.x0 + 2 * s, 2 * s]]]) { const A = P(a[0], a[1]), B = P(b[0], b[1]); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); }
      ctx.stroke(); ctx.setLineDash([]);
      // 點亮了的格子：淡淡的金（v0.10）
      const lit = this.netLit(g);
      NET_ORDER.slice(0, lit).forEach((key) => {
        const [qx, qy] = N.sq[key], a = P(qx, qy), b = P(qx + s, qy + s);
        ctx.fillStyle = 'rgba(' + GOLD + ',0.08)'; ctx.fillRect(Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), b[1] - a[1]);
        ctx.strokeStyle = 'rgba(' + GOLD + ',0.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(Math.min(a[0], b[0]) + 1, a[1] + 1, Math.abs(b[0] - a[0]) - 2, b[1] - a[1] - 2);
      });
      ctx.restore();
    }
    // 二維 → 三維：照紙上的摺痕剪下展開圖，四面往你這邊摺起來成牆，最後一格蓋上來；你穿過那一格（又一次力透紙背）進到正方體裡
    // 莫比烏斯環打完 → 正方體的前半段（v0.8.5，使用者要的：「紙張截斷開，撕兩個小正方形形成六個正方形組合成正方體」）：
    // 鏡頭從環面升起、看得到整個環 → 從接縫剪開、攤平成一條紙條 → 紙條分成六格 → 尾巴兩格撕下來，貼到第二格的上下，排成展開圖 → 接著照原本的摺法摺成正方體。
    // 一條繞一圈的紙條正好是正方體的四個側面，多出來的兩格當頂與底。
    foldIntro(ctx, g, s, now) {
      const T = this.T, L = R.MOBIUS.L, p = g.p, N = this.NET(), sq = N.s, cx = this.sx(R.W / 2), cy = this.sy(R.H / 2);
      const xm = ((p.x % (2 * L)) + 2 * L) % (2 * L), flip = xm >= L, at = flip ? xm - L : xm, my = flip ? R.H - p.y : p.y;   // 人在環上的哪裡；第奇數圈上下顛倒
      const rise = U.clamp(s / 0.8, 0, 1);                                // 鏡頭升起
      const open = U.smooth(U.clamp((s - 0.95) / 0.6, 0, 1));             // 剪開、攤平
      const cut = U.clamp((s - 0.75) / 0.15, 0, 1) * (1 - U.clamp((s - 1.05) / 0.25, 0, 1));
      const cells = U.smooth(U.clamp((s - 1.55) / 0.3, 0, 1));            // 分成六格
      const tear = U.smooth(U.clamp((s - 1.85) / 0.25, 0, 1)), fly = U.smooth(U.clamp((s - 2.05) / 0.55, 0, 1));   // 撕開、排成展開圖
      const F0 = Math.min(R.W, R.H * 1.6) * T * 0.36 * 4 / 3, Fs = 6 * sq * T / 3.2, wS = 3.2 / 12;   // 攤平成六格長、一格寬
      // 人在攤平的紙條上的位置（畫面座標）
      const manFlat = [cx + (at - L / 2) * 0.1 * Fs, cy - (flip ? -1 : 1) * (1 - 2 * my / R.H) * wS * Fs];
      if (cells < 1) {
        if (open <= 0) {
          if (s < 0.4) {   // 剛打完的這一關（同一個畫面）淡掉，換成環面；「人」由環面那一個畫（同一個位置）
            const k = 1 - U.smooth(s / 0.4), c0 = this.camX; this.camX = p.x - R.W / 2;
            ctx.save(); ctx.globalAlpha = k; this.band(ctx, g, now); this.mobiusMini(ctx, g, now); ctx.restore();
            this.camX = c0;
          }
          this.mobRig(ctx, { dive: 1 - rise, at, flip, alpha: U.smooth(Math.min(1, s / 0.4)), man: { x: at, y: my, a: 1, big: U.smooth(rise) * 0.8, min: 0.75 * T } });
        } else {   // 剪開：照扭成環的路倒回去（接縫就在紙條頭尾），同時擺正、縮成六格長一格寬
          this.mobiusMesh(ctx, cx, cy, U.lerp(F0, Fs, open) * 0.75, 1 - open, {
            spin: 0.4 * Math.sin(1.9) * (1 - open), tilt: 0.5 * (1 - open), wf: U.lerp(0.32, wS, open), flat: open, flipV: flip, alpha: 1 - cells,
            man: open < 1 ? { x: at, y: my, a: 1 - open, big: 0.8 * (1 - open), min: 0.75 * T } : null, cut,
          });
        }
      }
      if (open >= 1 || cells > 0) {
        // 六格：0–3 留著當四個側面（左、前、右、後），4、5 撕下來當頂與底
        const X0 = R.W / 2 - 3 * sq, dst = [N.sq.L, N.sq.F, N.sq.R, N.sq.K, N.sq.T, N.sq.B];
        const jag = (x, y0, y1, k) => { const n = 7, pts = []; for (let j = 0; j <= n; j++) pts.push([x + (j % 2 ? 0.16 : -0.16) * k * sq, y0 + (y1 - y0) * j / n]); return pts; };
        for (let i = 0; i < 6; i++) {
          const start = [X0 + i * sq + (i >= 4 ? tear * 0.35 * sq * (i - 3) : 0), sq], end = dst[i];
          let x = U.lerp(start[0], end[0], fly), y = U.lerp(start[1], end[1], fly), rot = 0;
          if (i >= 4) { y -= Math.sin(Math.PI * fly) * 0.8 * sq * (i === 4 ? 1 : -0.6); rot = Math.sin(Math.PI * fly) * (i === 4 ? -0.5 : 0.45); }   // 撕下來的兩格飛過去、轉一下
          const k = (i === 3 || i === 4 || i === 5) ? tear * (1 - fly) : 0;   // 撕開的邊是毛的，貼好了就直了
          const left = i >= 4 && k > 0 ? jag(x, y + sq, y, k) : [[x, y + sq], [x, y]], right = (i === 3 || i === 4) && k > 0 ? jag(x + sq, y, y + sq, k) : [[x + sq, y], [x + sq, y + sq]];
          const poly = [...left, ...right];
          const ccx = this.sx(x + sq / 2), ccy = this.sy(y + sq / 2);
          ctx.save(); ctx.translate(ccx, ccy); ctx.rotate(rot); ctx.translate(-ccx, -ccy);
          ctx.globalAlpha = Math.max(cells, open >= 1 ? 1 : 0);
          if (i >= 4 && fly > 0 && fly < 1) { ctx.fillStyle = 'rgba(' + INK + ',0.08)'; ctx.fillRect(this.sx(x) + 6, this.sy(y) + 8, sq * T, sq * T); }   // 拿起來的影子
          ctx.fillStyle = i === 1 ? 'rgba(250,244,230,0.97)' : 'rgba(243,235,215,0.95)'; ctx.strokeStyle = 'rgba(' + INK + ',0.75)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); poly.forEach(([a, b], j) => j ? ctx.lineTo(this.sx(a), this.sy(b)) : ctx.moveTo(this.sx(a), this.sy(b))); ctx.closePath(); ctx.fill();
          ctx.globalAlpha *= U.lerp(0.35, 1, cells); ctx.stroke();
          ctx.restore();
        }
        // 人走到第二格（前面那一格）的中間，變回遊戲裡的大小
        const fc = [this.sx(N.sq.F[0] + sq / 2), this.sy(N.sq.F[1] + sq / 2)], w2 = U.smooth(U.clamp((s - 1.55) / 1.05, 0, 1));
        const m0 = [manFlat[0], manFlat[1]], m1 = [this.sx(X0 + 1.5 * sq), cy];
        const mp = w2 < 0.5 ? [U.lerp(m0[0], m1[0], w2 * 2), U.lerp(m0[1], m1[1], w2 * 2)] : [U.lerp(m1[0], fc[0], (w2 - 0.5) * 2), U.lerp(m1[1], fc[1], (w2 - 0.5) * 2)];
        this.glyph(ctx, '人', mp[0], mp[1], U.lerp(1.3 * 2 * wS * Fs / R.H, 1.3 * T, w2), 'rgba(' + INK + ',0.9)');
      }
    }
    shiftFold(ctx, g, u, now) {
      const P = g.mob ? 2.6 : 0, st = u * g.shift.T;   // 從莫比烏斯環來：前 2.6 息剪環、撕格、排成展開圖（foldIntro）
      if (st < P) { this.foldIntro(ctx, g, st, now); return; }
      u = (st - P) / (g.shift.T - P);
      const T = this.T, N = this.NET(), s = N.s, cx = this.sx(R.W / 2), cy = this.sy(R.H / 2);
      // v0.9.2：人先浮出紙面（0.06–0.34），四面再摺（0.24–0.6）、蓋上（0.6–0.78），鏡頭鑽進去（0.78–1）
      const cut = U.smooth(U.clamp(u / 0.14, 0, 1)), a = U.smooth(U.clamp((u - 0.24) / 0.36, 0, 1)) * Math.PI / 2, b = U.smooth(U.clamp((u - 0.6) / 0.18, 0, 1)) * Math.PI / 2;
      const dive = U.smooth(U.clamp((u - 0.78) / 0.22, 0, 1)), turn = Math.sin(Math.PI * U.clamp((u - 0.1) / 0.72, 0, 1));
      if (dive > 0.55) {   // 鏡頭鑽進正方體：人已經在三維的起點（第三章開頭 SPACE.start 放的地方），這裡先借來畫，免得用二維的座標畫歪
        const p = g.p, keep = [p.x, p.y, p.z]; p.x = R.SPACE.X / 2; p.y = R.SPACE.Y / 2; p.z = R.SPACE.startZ;
        SPACE.draw(this, g, { back: U.lerp(40, R.SPACE.camBack, U.clamp((dive - 0.55) / 0.45, 0, 1)), empty: true });
        [p.x, p.y, p.z] = keep;
        if (dive >= 1) return; ctx.save(); ctx.globalAlpha = 1 - (dive - 0.55) / 0.45;
      }
      else { ctx.save(); ctx.globalAlpha = P ? 0 : 0.3 * (1 - cut); if (!P) this.sheet(ctx); ctx.globalAlpha = 1; }   // 從環來的沒有那張紙：展開圖是紙條撕出來的
      const zoom = 1 + 0.75 * Math.sin(Math.PI * U.clamp((u - 0.02) / 0.52, 0, 1));   // 人浮出紙面時鏡頭推近看它，四面摺起時再拉回來（v0.9.2）
      ctx.translate(cx, cy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
      const yaw = 0.55 * turn, pitch = -0.32 * turn, D = U.lerp(5 * s, 1.08 * s, dive);
      // 以 F 的中心為原點、紙面 z = 0、往你這邊是 −z；四面繞 F 的邊轉 a，最後一格（K）先繞 R 的外邊轉 b、再跟著 R 轉
      const rot = (u0, z0, ang) => [u0 * Math.cos(ang) + z0 * Math.sin(ang), -u0 * Math.sin(ang) + z0 * Math.cos(ang)];
      const fx = N.x0 + 1.5 * s, fy = 1.5 * s;
      const view = (X, Y, Z) => {   // 正方體空間裡的一點 → 畫面
        let zc = Z + s / 2; [X, zc] = [X * Math.cos(yaw) + zc * Math.sin(yaw), -X * Math.sin(yaw) + zc * Math.cos(yaw)]; [Y, zc] = [Y * Math.cos(pitch) - zc * Math.sin(pitch), Y * Math.sin(pitch) + zc * Math.cos(pitch)]; Z = zc - s / 2;
        const k = D / Math.max(0.05, Z + D);
        return [cx + X * T * k, cy + Y * T * k, Z, k];
      };
      const fold = (face, x, y) => {
        let X = x - fx, Y = y - fy, Z = 0;
        if (face === 'L') { const [uu, zz] = rot(-(X + s / 2), 0, a); X = -s / 2 - uu; Z = zz; }
        else if (face === 'R' || face === 'K') {
          let uu = X - s / 2, zz = 0;
          if (face === 'K') { const [u2, z2] = rot(uu - s, 0, b); uu = s + u2; zz = z2; }
          [uu, zz] = rot(uu, zz, a); X = s / 2 + uu; Z = zz;
        } else if (face === 'T') { const [uu, zz] = rot(-(Y + s / 2), 0, a); Y = -s / 2 - uu; Z = zz; }
        else if (face === 'B') { const [uu, zz] = rot(Y - s / 2, 0, a); Y = s / 2 + uu; Z = zz; }
        // 整個轉一點角度看得出立體；轉軸穿過正方體中心 (0, 0, −s/2)
        return view(X, Y, Z);
      };
      const faces = Object.keys(N.sq).map(f => {
        const [x0, y0] = N.sq[f], q = [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s]].map(([x, y]) => fold(f, x, y));
        return { f, q, z: q.reduce((t, v) => t + v[2], 0) / 4 };
      }).sort((A, B) => B.z - A.z);
      // 「人」脫離紙面、步入正方體（v0.9.1，使用者要的）：四面摺起來時，人從前面那一格（F，紙面 z = 0）浮起、站起來，
      // 紙上的墨印慢慢淡掉、背後留一團影子；接著一步一步往你這邊（−z）走進正方體裡，站到等一下鏡頭鑽進來的那一頭——第三章開頭人站的地方。
      // 蓋子合上時隔著紙看得到它（力透紙背）；鏡頭鑽進去時大小、位置跟三維裡的人對上
      const lift = U.smooth(U.clamp((u - 0.06) / 0.28, 0, 1)), walk = U.smooth(U.clamp((u - 0.36) / 0.4, 0, 1));
      const step = walk > 0 && walk < 1 ? Math.abs(Math.sin(walk * Math.PI * 5)) : 0;   // 走路一顛一顛
      const man = view(0, -0.05 * s * step, -s * (0.42 * lift + 0.4 * walk));
      const pop = 1 + 0.3 * Math.sin(Math.PI * Math.min(1, lift)) * (1 - walk) + 0.12 * lift * (1 - walk);   // 浮起來時大一點，走進去時收回
      const mSize = 1.3 * T * U.lerp(man[3] * pop, 1, U.clamp(dive / 0.55, 0, 1)) * (1 + 0.04 * step);
      const stand = 0.25 + 0.75 * U.smooth(U.clamp(lift * 1.25, 0, 1));   // 從平躺在紙上（扁）站起來
      const drawMan = (al) => {
        if (al <= 0.01 || lift <= 0) return;
        const y = man[1] - 0.04 * s * T * step;
        ctx.save(); ctx.translate(man[0], y + mSize * 0.5); ctx.scale(1, stand); ctx.translate(-man[0], -(y + mSize * 0.5));
        this.glyph(ctx, '人', man[0], y, mSize * 1.16, 'rgba(250,244,230,' + 0.85 * al + ')');   // 紙色的邊：跟紙面分開
        this.glyph(ctx, '人', man[0], y, mSize, 'rgba(' + INK + ',' + al + ')');
        ctx.restore();
      };
      const order = faces.map(F => ({ z: F.z, F })); order.push({ z: man[2], man: true }); order.sort((A, B) => B.z - A.z);
      for (const it of order) {
        if (it.man) { drawMan(0.92); continue; }
        const F = it.F, back = F.f === 'K' && b > Math.PI / 4;   // 蓋上來的那一格，你看到的是它的背面
        ctx.fillStyle = back ? 'rgba(226,214,186,0.97)' : F.f === 'F' ? 'rgba(250,244,230,0.97)' : 'rgba(243,235,215,0.95)';
        ctx.strokeStyle = 'rgba(' + INK + ',0.75)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); F.q.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (F.f === 'F') {
          const c0 = F.q.reduce((t, v) => [t[0] + v[0] / 4, t[1] + v[1] / 4], [0, 0]), kF = view(0, 0, 0)[3];
          if (lift < 1) this.glyph(ctx, '人', c0[0], c0[1], 1.3 * T * kF, 'rgba(' + INK + ',' + 0.9 * (1 - lift) + ')');   // 紙上的墨印
          if (lift > 0) {   // 紙上的影子：人浮得越高，影子越往右下偏、越糊、越淡（一看就知道人離開紙面了）
            const h = lift * (1 + 0.6 * walk), sh = [c0[0] + 0.55 * h * T * kF, c0[1] + 0.75 * h * T * kF];
            ctx.save(); ctx.filter = 'blur(' + (1.5 + 5 * h).toFixed(1) + 'px)';
            this.glyph(ctx, '人', sh[0], sh[1], 1.3 * T * kF * (1 + 0.15 * h), 'rgba(' + INK + ',' + 0.45 * lift * (1 - 0.55 * walk) + ')');
            ctx.restore();
          }
        }
      }
      if (b > Math.PI / 4) drawMan(0.42 * U.clamp((b - Math.PI / 4) / (Math.PI / 8), 0, 1));   // 蓋上了：隔著紙看得到裡面的人
      ctx.restore();
    }
    // 三維 → 四維：八個胞都寫完、填滿了，超正方體合起來；它在四維裡轉著漲大，直到你在它的裡面
    shiftHyper(ctx, g, u, now) {
      const T = this.T, cx = this.sx(R.W / 2), cy = this.sy(R.H / 2), TS = SPACE.TESS;
      const grow = U.smooth(U.clamp((u - 0.35) / 0.55, 0, 1)), fade = U.clamp((u - 0.7) / 0.3, 0, 1);
      if (fade > 0) SPACE.draw(this, g, { back: U.lerp(60, R.SPACE.camBack, fade), empty: true });
      const M = TS.mul(TS.rot(0, u * Math.PI * 0.9), TS.rot(2, u * Math.PI * 0.4));
      const size = Math.min(R.W, R.H) * T * U.lerp(0.22, 1.6, grow);
      // 八層半透明的金會疊起來：每一層要很淡，漲大時再淡一些，不然整個畫面都是金色
      TS.draw(this, ctx, cx, cy, size, M, { done: R.SPACE.CELLS.map((_, i) => i), spin: 0.5 + now * 0.2, fill: true, fillA: 0.035 * (1 - grow) + 0.006, alpha: (1 - fade) * (1 - 0.45 * grow), labels: grow < 0.3 });
    }
    // 力透紙背：一筆重墨壓下去、透過紙；紙翻過來，背面看得到正面透過來的反字
    shiftFlip(ctx, g, u, now) {
      const T = this.T, cx = this.sx(R.W / 2), cy = this.sy(R.H / 2), f = U.clamp((u - 0.32) / 0.46, 0, 1), sx = Math.cos(Math.PI * U.smooth(f));
      ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.abs(sx) < 0.02 ? 0.02 : sx, 1 - 0.06 * Math.sin(Math.PI * f)); ctx.translate(-cx, -cy);
      const back = sx < 0;
      this.sheet(ctx, back);
      // 正面寫過的筆（翻過來時，負的縮放自然讓它左右相反）
      for (const m of g.trace || []) {
        const al = back ? 0.12 + 0.1 * (1 - f) : 0.5;
        if (m.pts) this.brushPoly(ctx, m.code, m.pts.map(([a, b]) => [this.sx(a), this.sy(b)]), R.STROKE_W * T, 1, back ? '90,80,70' : INK, al, m.seed);
        else this.dotBrush(ctx, this.sx(m.x), this.sy(m.y), m.fx, m.fy, m.r * T * 0.8, back ? '90,80,70' : INK, al);
      }
      // 一筆重墨：先落下，再暈開、透過去
      const drop = U.clamp(u / 0.3, 0, 1), rr = (0.6 + 5 * U.smooth(drop)) * T;
      if (!back || u > 0.78) {
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
        const a = back ? 0.35 * (1 - U.clamp((u - 0.78) / 0.22, 0, 1) * 0.6) : 0.75;
        gr.addColorStop(0, 'rgba(' + INK + ',' + a + ')'); gr.addColorStop(0.55, 'rgba(' + INK + ',' + a * 0.5 + ')'); gr.addColorStop(1, 'rgba(' + INK + ',0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 7); ctx.fill();
      }
      if (!back && drop < 1) this.brush(ctx, 'S', cx, cy - (1 - drop) * 4 * T, cx, cy + 0.6 * T, 0.9 * T, 1, INK, 0.9, 77);
      ctx.restore();
      if (u > 0.82) this.glyph(ctx, '人', cx, cy, 1.3 * T, 'rgba(' + INK + ',' + U.clamp((u - 0.82) / 0.18, 0, 1) + ')');
    }
    // 莫比烏斯環的鏡頭（進環 shiftMobius 與離開環 foldIntro 共用）。
    // e：紙背拉長成紙條（0 是這一關的紙那麼大、1 是一整條）；form：扭成環；dive：鏡頭降到環面（1 是攤成這一關的紙，照 at 這一點攤）；
    // at：鏡頭對著紙條上哪一點（環上的格，0–L）；flip：人在第奇數圈（畫面上下顛倒）；man：{ x, y, a, big }「人」在紙條上的哪裡
    mobRig(ctx, q) {
      const T = this.T, cx = this.sx(R.W / 2), cy = this.sy(R.H / 2), L = R.MOBIUS.L;
      const e = q.e === undefined ? 1 : q.e, es = U.smooth(e), form = q.form === undefined ? 1 : q.form, dive = q.dive || 0, d = U.smooth(dive);
      const phiA = 2 * Math.PI * q.at / L - Math.PI;
      // 鏡頭：正面看著那一點的放大倍率 F，降下去時先推近再回到這一關的大小；越近透視越強（D 越小）。F1：紙寬 R.W 格剛好是紙的寬
      const F0 = Math.min(R.W, R.H * 1.6) * T * 0.36 * 4 / 3, F1 = R.W * T / 2.4, bump = Math.sin(Math.PI * Math.min(1, d / 0.92));
      const F = e < 1 ? U.lerp(F1, F0, es) : U.lerp(F0, F1, d) * (1 + 0.8 * Math.pow(bump, 1.4)), D = U.lerp(4, 1.8, 0.85 * bump);
      const t = d > 0 ? 1 - U.smooth(U.clamp((dive - 0.35) / 0.65, 0, 1)) : form;
      const lvl = 1 - U.smooth(U.clamp(dive / 0.35, 0, 1));   // 攤平（dive 0.35 起）之前鏡頭先放平、轉正：環前面那片紙擋住正後方的接縫，剪開時看不到（v0.9.2）
      this.mobiusMesh(ctx, cx, cy, F * (D - 1) / D, t, {
        spin: 0.4 * Math.sin(1.9 * form) * lvl, ringSpin: -phiA * d, tilt: 0.5 * es * lvl, D,
        c: d > 0 ? phiA : 0, wf: e < 1 ? U.lerp(R.H * 1.6 / L, 0.32, es) : U.lerp(0.32, R.H * 1.6 / L, d),   // 攤平：一圈 L 格是 3.2 寬，紙高 R.H 格
        span: e < 1 ? U.lerp(R.W, L, es) : L, flipV: !!q.flip,
        grid: U.clamp((dive - 0.15) / 0.4, 0, 1), edge: U.clamp((dive - 0.2) / 0.5, 0, 1), flat: e < 1 ? 1 - es : d, alpha: q.alpha === undefined ? 1 : q.alpha,
        fillA: U.lerp(0.92, 0.995, 1 - lvl),   // 放平時紙不透明：後面交叉的邊不要透出來
        keep: d > 0 ? [q.at, R.W / 2, U.clamp((dive - 0.45) / 0.4, 0, 1)] : null,   // 攤平時，畫面外那一截紙先淡掉
        man: q.man, clip: q.clip,
      });
    }
    // 紙背打完：這張紙拉長成一條紙條（人走到落點）、扭半圈、頭尾接起來成莫比烏斯環（v0.8.5，使用者要「紙張應該有個變長然後組合成莫比烏斯環」）。
    // 環合起來以後「人」站在環面上；鏡頭轉向「人」、徐徐降到環面，環面在腳下攤平、撐開，就是這一關的紙（一圈 L 格，畫面看得到 R.W 格），
    // 大環縮成右上角的小環，接著打（v0.8.4，使用者要的）
    shiftMobius(ctx, g, u, now) {
      const T = this.T, s = u * g.shift.T, L = R.MOBIUS.L, p = g.p;
      const e = U.clamp(s / 1.0, 0, 1);                                   // 紙背拉長成紙條
      const form = U.smooth(U.clamp((s - 1.0) / 2.0, 0, 1));             // 扭成環
      const dive = U.clamp((s - 3.3) / 1.8, 0, 1), d = U.smooth(dive);   // 鏡頭降到環面
      const land = U.smooth(U.clamp((s - 5.0) / 0.7, 0, 1));             // 接到這一關的畫面
      const walk = U.smooth(U.clamp((s - 0.4) / 2.4, 0, 1));             // 人從紙背上站的地方走到落點
      const man = { x: L / 2, y: R.H / 2 };                                // 下一關「人」站的地方（startPage：環上放在紙條正中，v0.9.2）
      // 紙背：剛打完的那一張；紙條長出來時淡掉（留一點紙的影子）
      ctx.save(); ctx.globalAlpha = U.lerp(1, 0.25, U.smooth(Math.min(1, s / 0.45))) * (1 - form); this.sheet(ctx, true); ctx.restore();
      this.mobRig(ctx, {
        e, form, dive, at: man.x, alpha: (1 - land) * U.smooth(Math.min(1, s / 0.3)),
        man: { x: U.lerp(p.x + (L - R.W) / 2, man.x, walk), y: U.lerp(p.y, man.y, walk), a: 1 - land, big: form * (1 - d), min: 0.75 * T },   // 紙背的 x 0–R.W 是紙條中間那一段
        clip: land > 0 ? [this.ox, this.oy, R.W * T, R.H * T, land] : null,
      });
      if (land > 0) {   // 這一關的紙、「人」、小環淡進來（幾何上跟攤平的環面疊得剛好；鏡頭照這一關：人在畫面正中）
        const c0 = this.camX; this.camX = man.x - R.W / 2;
        ctx.save(); ctx.globalAlpha = land; this.band(ctx, g, now);
        this.youUnder(ctx, this.sx(man.x), this.sy(man.y), 1.3 * T, 0, 1);
        this.glyph(ctx, '人', this.sx(man.x), this.sy(man.y), 1.3 * T, 'rgba(' + INK + ',1)');
        this.mobiusMini(ctx, { p: man, boss: null }, now);
        if (!this.bare) this.netMini(ctx, g);   // v0.13.23 展開圖也一起淡進來：小圖擱在深色毛氈上，少了它最後一幀就不是這一關
        ctx.restore(); this.camX = c0;
      }
    }
    // 超正方體：轉 90 度，下一個胞翻到裡面來；reveal：第一次，從那個正方體長出整個超正方體
    shiftTess(ctx, g, u, now, reveal) {
      const T = this.T, cx = this.sx(R.W / 2), cy = this.sy(R.H / 2), ts = g.tess, TS = SPACE.TESS;
      if (!ts) return;
      const k = U.smooth(U.clamp((u - (reveal ? 0.35 : 0.1)) / (reveal ? 0.55 : 0.8), 0, 1));
      const M = TS.mul(TS.rot(ts.b, ts.th * k), ts.from);
      const done = Array.from({ length: ts.to }, (_, i) => i);
      const size = Math.min(R.W, R.H) * T * 0.2 * (reveal ? U.lerp(0.7, 1, U.smooth(Math.min(1, u / 0.35))) : 1);
      TS.draw(this, ctx, cx, cy, size, M, { cur: k > 0.5 ? ts.to : ts.to - 1, done: k > 0.5 ? done : done.slice(0, -1), spin: 0.5 + now * 0.15, labels: true, reveal: reveal ? U.clamp(u / 0.35, 0, 1) : 1 });
    }
    // 莫比烏斯環的網格：t = 0 是攤平的紙條，t = 1 是扭了半圈、頭尾相接的環。dots：[{x, y, col, r}]（展開紙條上的座標）
    // 環上的點：φ 走一圈（2π）回到同一處，但寬的方向 n 反過來——(x + L, y) 與 (x, H − y) 是同一點
    mobiusMesh(ctx, cx, cy, size, t, o) {
      o = o || {};
      const L = R.MOBIUS.L, w = 0.32, Rm = 1, spin = o.spin || 0, tilt = o.tilt === undefined ? 0.5 : o.tilt, D = o.D || 4;
      // ringSpin：只轉環（攤平的紙條不跟著轉），把環上某一點轉到正面；c：攤平時以哪一點為中心；wf：攤平時紙條半寬
      const rs = o.ringSpin || 0, c = o.c || 0, wf = o.wf || w, cr = Math.cos(rs), sr = Math.sin(rs), fv = o.flipV ? -1 : 1;
      const span = o.span || L, ph0 = -Math.PI * span / L;   // span：只畫紙條中間這麼長（格）——紙背拉長成紙條時用
      const xOf = (phi) => (phi + Math.PI) / (2 * Math.PI) * L;   // 紙條上的 x（環上的格，0–L）
      const pt = (phi, v) => {
        v *= fv;
        const rh = [Math.sin(phi), 0, Math.cos(phi)];
        const n = [Math.sin(phi / 2) * rh[0], Math.cos(phi / 2), Math.sin(phi / 2) * rh[2]];
        let m = [Rm * rh[0] + v * w * n[0], v * w * n[1], Rm * rh[2] + v * w * n[2]];
        if (rs) m = [m[0] * cr + m[2] * sr, m[1], -m[0] * sr + m[2] * cr];
        const f = [(phi - c) / Math.PI * 1.6, v * wf, Rm];
        let x = U.lerp(f[0], m[0], t), y = U.lerp(f[1], m[1], t), z = U.lerp(f[2], m[2], t);
        [x, z] = [x * Math.cos(spin) + z * Math.sin(spin), -x * Math.sin(spin) + z * Math.cos(spin)];
        [y, z] = [y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)];
        const k = D / Math.max(0.12, D - z);
        return [cx + x * k * size, cy - y * k * size, z];
      };
      const N = 64, quads = [], grid = o.grid || 0, edge = o.edge || 0, flat = o.flat || 0;
      const HV = [];   // 紙上的橫格線（y = 2, 4, … 的那幾條），換成寬的方向 v
      if (grid > 0) for (let j = 2; j < R.H; j += 2) HV.push(1 - 2 * j / R.H);
      const col = (x) => { const k = 0.5 + 0.5 * Math.cos(Math.PI * x / L); return [Math.round(180 * k + 60 * (1 - k)), Math.round(57 * k + 100 * (1 - k)), Math.round(42 * k + 150 * (1 - k))]; };
      const mix = (a, b, k) => a.map((v, i) => Math.round(U.lerp(v, b[i], k))).join(',');
      for (let i = 0; i < N; i++) {
        const a = ph0 + (i / N) * -2 * ph0, b = ph0 + ((i + 1) / N) * -2 * ph0;
        const q = [pt(a, -1), pt(b, -1), pt(b, 1), pt(a, 1)];
        quads.push({ q, z: (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4, i, a, b, xa: xOf(a), xb: xOf(b) });
      }
      quads.sort((A, B) => A.z - B.z);
      const al0 = o.alpha === undefined ? 1 : o.alpha, al = al0;
      if (o.clip) {   // 落地時，紙外頭那一截淡掉：剪到紙的範圍（最後一個數是剪多少）
        const [X, Y, W, H, k] = o.clip, m = (1 - k) * Math.max(this.w, this.h);
        ctx.save(); ctx.beginPath(); ctx.rect(X - m, Y - m, W + 2 * m, H + 2 * m); ctx.clip();
      }
      for (const Q of quads) {
        const q = Q.q, xm = (Q.xa + Q.xb) / 2, sh = U.lerp(0.82 + 0.18 * Math.cos(xm / L * Math.PI * 2), 1, flat);
        let al = al0;
        if (o.keep) { const dx = ((xm - o.keep[0] + 1.5 * L) % L) - L / 2; if (Math.abs(dx) > o.keep[1]) al *= 1 - o.keep[2]; if (al <= 0.01) continue; }   // keep：[中心, 半寬, 淡多少]，環上會繞
        ctx.fillStyle = 'rgba(' + Math.round(250 * sh) + ',' + Math.round(242 * sh) + ',' + Math.round(222 * sh) + ',' + (o.fillA || 0.92) * al + ')';
        ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (let j = 1; j < 4; j++) ctx.lineTo(q[j][0], q[j][1]); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(' + RED + ',' + 0.12 * al * (1 - grid) + ')'; ctx.lineWidth = 1; ctx.stroke();
        if (grid > 0) {   // 紙上的格子：每 2 格一條（直的落在第 4 格的接縫上，橫的照寬的方向）
          ctx.strokeStyle = 'rgba(' + RED + ',' + 0.16 * grid * al + ')'; ctx.lineWidth = 1; ctx.beginPath();
          const xg = 2 * Math.ceil(Q.xa / 2 - 1e-9);   // 這一格裡有沒有落在偶數格上的直線
          if (xg > 0.01 && xg < Q.xb - 1e-9) { const ph = 2 * Math.PI * xg / L - Math.PI, A = pt(ph, -1), B = pt(ph, 1); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); }
          for (const v of HV) { const A = pt(Q.a, v), B = pt(Q.b, v); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); }
          ctx.stroke();
          if (Q.i === 0 && span >= L) {   // 接縫：紙條頭尾黏起來的那一道（遊戲裡金色虛線「接」）
            ctx.strokeStyle = 'rgba(' + GOLD + ',' + 0.5 * grid * al + ')'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[3][0], q[3][1]); ctx.stroke(); ctx.setLineDash([]);
          }
        }
        // 上下兩條邊：本來是墨線，降到環面時換成遊戲裡那兩條會變色的邊（上邊 col(x)、下邊 col(x + L)；第奇數圈 flipV 翻過來剛好也對）
        const ink = [28, 26, 23];
        ctx.lineWidth = U.lerp(1.6, 4, edge);
        ctx.strokeStyle = 'rgba(' + mix(ink, col(xm + L), edge) + ',' + U.lerp(0.75, 0.8, edge) * al + ')';
        ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(' + mix(ink, col(xm), edge) + ',' + U.lerp(0.75, 0.8, edge) * al + ')';
        ctx.beginPath(); ctx.moveTo(q[2][0], q[2][1]); ctx.lineTo(q[3][0], q[3][1]); ctx.stroke();
      }
      if (o.clip) ctx.restore();
      for (const d of o.dots || []) {
        const phi = 2 * Math.PI * d.x / L - Math.PI, v = (0.5 - d.y / R.H) * 2, q = pt(phi, v);
        ctx.fillStyle = 'rgba(' + d.col + ',1)'; ctx.beginPath(); ctx.arc(q[0], q[1], d.r || 3.5, 0, 7); ctx.fill();
      }
      if (o.cut > 0) {   // 剪開：接縫上一道墨（接縫在紙條頭尾，φ = ±π）
        const A = pt(Math.PI - 1e-4, -1.35), B = pt(Math.PI - 1e-4, 1.35);
        ctx.strokeStyle = 'rgba(' + INK + ',' + 0.9 * o.cut + ')'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.lineCap = 'butt';
      }
      if (o.man && o.man.a > 0) {   // 站在環面上的「人」：大小跟著環面在那裡的寬（攤平時正好是遊戲裡的大小）；x、y 是紙條上的格
        const mphi = 2 * Math.PI * o.man.x / L - Math.PI, mv = 1 - 2 * o.man.y / R.H;
        const top = pt(mphi, 1), bot = pt(mphi, -1), at = pt(mphi, mv);
        const unit = Math.max(o.man.min || 0, Math.hypot(top[0] - bot[0], top[1] - bot[1]) / R.H), big = o.man.big || 0;   // min：紙條窄的時候人也別縮成一點
        if (big > 0) {   // 環上看「人」太小：先放大一點、底下一個紅點（跟小環上的你一樣），降下去時收回遊戲裡的大小
          ctx.fillStyle = 'rgba(' + RED + ',' + 0.85 * big * o.man.a + ')'; ctx.beginPath(); ctx.ellipse(at[0], at[1] + 1.3 * unit * (1 + big) * 0.42, 5 + 3 * big, 2.2 + big, 0, 0, 7); ctx.fill();
        }
        this.glyph(ctx, '人', at[0], at[1], 1.3 * unit * (1 + big), 'rgba(' + INK + ',' + o.man.a + ')');
      }
    }
    // 莫比烏斯環上，右上角畫一個小環：你（紅）與塗（墨）在環上的哪裡
    mobiusMini(ctx, g, now) {
      const W = 150, H = 96, [x0, y0] = this.miniAt(W, H, this.w - W - 16, Math.max(108, this.oy - 4));
      this.slip(ctx, x0, y0, W, H);
      this.glyph(ctx, EN.tr('莫比烏斯環', 'Möbius strip', 'メビウスの帯', 'Dải Möbius'), x0 + W / 2, y0 + 12, 13, 'rgba(' + INK + ',0.6)');
      const dots = [];
      if (g.boss) dots.push({ x: g.boss.x, y: g.boss.y, col: FOE, r: 4 });
      dots.push({ x: g.p.x, y: g.p.y, col: RED, r: 3.5 });
      this.mobiusMesh(ctx, x0 + W / 2, y0 + H / 2 + 8, 40, 1, { spin: 0.35, alpha: 0.95, dots });
    }
    // 莫比烏斯環：一條沒有左右邊的紙帶，鏡頭跟著人捲；上下兩條邊其實是同一條（走一圈，上邊就成了下邊）
    band(ctx, g, now) {
      const T = this.T, x0 = this.ox, y0 = this.oy, W = R.W * T, H = R.H * T, L = R.MOBIUS.L, c0 = this.camX;
      ctx.fillStyle = 'rgba(255,250,238,0.55)'; ctx.fillRect(x0, y0, W, H);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, W, H); ctx.clip();
      ctx.strokeStyle = 'rgba(' + RED + ',0.10)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = Math.ceil(c0 / 2) * 2; i < c0 + R.W + 2; i += 2) { ctx.moveTo(this.sx(i), y0); ctx.lineTo(this.sx(i), y0 + H); }
      for (let j = 2; j < R.H; j += 2) { ctx.moveTo(x0, y0 + j * T); ctx.lineTo(x0 + W, y0 + j * T); }
      ctx.stroke();
      // 接縫：紙條頭尾黏起來的那一道
      for (let k = Math.ceil((c0 - 1) / L); k * L < c0 + R.W + 1; k++) {
        const X = this.sx(k * L);
        ctx.strokeStyle = 'rgba(' + GOLD + ',0.5)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X, y0); ctx.lineTo(X, y0 + H); ctx.stroke(); ctx.setLineDash([]);
        this.glyph(ctx, EN.tr('接', 'seam', '継ぎ目', 'mối nối'), X + 10, y0 + 12, 13, 'rgba(' + GOLD + ',0.8)');
      }
      ctx.restore();
      // 上下兩條邊：顏色沿著環慢慢變，走一圈（L 格）上邊的顏色正好變成下邊的
      const col = (x) => { const c = 0.5 + 0.5 * Math.cos(Math.PI * x / L); return [Math.round(180 * c + 60 * (1 - c)), Math.round(57 * c + 100 * (1 - c)), Math.round(42 * c + 150 * (1 - c))]; };
      for (let x = Math.floor(c0); x < c0 + R.W; x += 0.5) {
        const A = this.sx(Math.max(x, c0)), B = this.sx(Math.min(x + 0.5, c0 + R.W));
        const top = col(x), bot = col(x + L);
        ctx.strokeStyle = 'rgba(' + top.join(',') + ',0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(A, y0 - 3); ctx.lineTo(B, y0 - 3); ctx.stroke();
        ctx.strokeStyle = 'rgba(' + bot.join(',') + ',0.8)'; ctx.beginPath(); ctx.moveTo(A, y0 + H + 3); ctx.lineTo(B, y0 + H + 3); ctx.stroke();
      }
    }

    // 紙：淺一點的宣紙、雙線的邊、米字格；back：紙背，顏色深一點
    sheet(ctx, back) {
      const T = this.T, x0 = this.ox, y0 = this.oy, W = R.W * T, H = R.H * T;
      ctx.fillStyle = back ? 'rgba(232,220,196,0.75)' : 'rgba(255,250,238,0.55)'; ctx.fillRect(x0, y0, W, H);
      ctx.strokeStyle = 'rgba(' + RED + ',0.10)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 2; i < R.W; i += 2) { ctx.moveTo(x0 + i * T, y0); ctx.lineTo(x0 + i * T, y0 + H); }
      for (let j = 2; j < R.H; j += 2) { ctx.moveTo(x0, y0 + j * T); ctx.lineTo(x0 + W, y0 + j * T); }
      ctx.stroke();
      ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(' + RED + ',0.06)'; ctx.beginPath();
      for (let i = 0; i < R.W; i += 2) for (let j = 0; j < R.H; j += 2) {
        ctx.moveTo(x0 + i * T, y0 + j * T); ctx.lineTo(x0 + (i + 2) * T, y0 + (j + 2) * T);
        ctx.moveTo(x0 + (i + 2) * T, y0 + j * T); ctx.lineTo(x0 + i * T, y0 + (j + 2) * T);
      }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(' + RED + ',0.55)'; ctx.lineWidth = 2.5; ctx.strokeRect(x0 - 5, y0 - 5, W + 10, H + 10);
      ctx.lineWidth = 1; ctx.strokeRect(x0 - 1, y0 - 1, W + 2, H + 2);
    }

    // 敵的墨：底下的（墨池、蓄勢的紅線）
    hazardsUnder(ctx, g) {
      const T = this.T, t = performance.now() / 1000;
      for (const h of g.hz) {
        const ally = h.side === 'ally', warnC = ally ? GOLD : RED;
        if (h.kind === 'pool') {
          if (h.warn > 0) { ctx.strokeStyle = 'rgba(' + warnC + ',' + (0.5 + 0.3 * Math.sin(t * 14)) + ')'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(this.sx(h.x), this.sy(h.y), h.r * T, 0, 7); ctx.stroke(); ctx.setLineDash([]); continue; }
          const fade = Math.min(1, (h.life - h.t) / 0.6), rnd = U.mulberry32(h.seed || 1);
          ctx.fillStyle = 'rgba(' + FOE + ',' + (0.55 * fade) + ')'; ctx.beginPath();
          for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2, rr = h.r * T * (0.85 + 0.25 * rnd()); const X = this.sx(h.x) + Math.cos(a) * rr, Y = this.sy(h.y) + Math.sin(a) * rr; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(' + RED + ',' + (0.35 * fade) + ')'; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
    }
    // 敵的墨：上面的（線、圈、飛墨、降維的掃線）
    hazardsOver(ctx, g, now) {
      const T = this.T;
      for (const h of g.hz) {
        const ally = h.side === 'ally', warnC = ally ? GOLD : RED, rgb = ally ? INK : FOE;
        const pulse = 0.45 + 0.35 * Math.sin(now * 16);
        if (h.kind === 'line') {
          if (h.warn > 0) { ctx.strokeStyle = 'rgba(' + warnC + ',' + pulse + ')'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(this.sx(h.ax), this.sy(h.ay)); ctx.lineTo(this.sx(h.bx), this.sy(h.by)); ctx.stroke(); ctx.setLineDash([]); }
          else this.brush(ctx, h.ay === h.by ? 'H' : 'S', this.sx(h.ax), this.sy(h.ay), this.sx(h.bx), this.sy(h.by), h.w * T, 1, rgb, 0.8 * (1 - h.t / h.life), 21);
        } else if (h.kind === 'ring') {
          if (h.warn > 0) { ctx.strokeStyle = 'rgba(' + warnC + ',' + pulse + ')'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(this.sx(h.x), this.sy(h.y), h.R * T, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
          else { const rr = U.lerp(0.4, h.R, Math.min(1, h.t / h.life)); ctx.strokeStyle = 'rgba(' + rgb + ',' + 0.75 * (1 - h.t / h.life * 0.6) + ')'; ctx.lineWidth = h.w * T; ctx.beginPath(); ctx.arc(this.sx(h.x), this.sy(h.y), rr * T, 0, 7); ctx.stroke(); }
        } else if (h.kind === 'blob') {
          ctx.fillStyle = 'rgba(' + FOE + ',0.85)'; ctx.beginPath(); ctx.arc(this.sx(h.x), this.sy(h.y), h.r * T, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(' + FOE + ',0.25)'; ctx.beginPath(); ctx.arc(this.sx(h.x - h.vx * 0.06), this.sy(h.y - h.vy * 0.06), h.r * T * 0.8, 0, 7); ctx.fill();
        } else if (h.kind === 'sweep') {
          const horiz = h.axis === 'h', x0 = this.camX - 1, span = horiz ? this.camX + R.W + 1 : R.H;
          const seg = (a0, a1, pos, wpx, col, al) => {
            if (a1 <= a0) return;
            if (horiz) this.brush(ctx, 'H', this.sx(a0), this.sy(pos), this.sx(a1), this.sy(pos), wpx, 1, col, al, 31);
            else this.brush(ctx, 'S', this.sx(pos), this.sy(a0), this.sx(pos), this.sy(a1), wpx, 1, col, al, 31);
          };
          // 缺口：一道金框，提示從這裡過
          ctx.fillStyle = 'rgba(' + GOLD + ',' + (h.warn > 0 ? 0.18 + 0.1 * Math.sin(now * 10) : 0.12) + ')';
          if (horiz) ctx.fillRect(this.sx(h.gap[0]), this.sy(0), (h.gap[1] - h.gap[0]) * T, R.H * T);
          else ctx.fillRect(this.sx(0), this.sy(h.gap[0]), R.W * T, (h.gap[1] - h.gap[0]) * T);
          if (h.warn > 0) {
            ctx.strokeStyle = 'rgba(' + RED + ',' + pulse + ')'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.beginPath();
            if (horiz) { ctx.moveTo(this.sx(x0), this.sy(0.2)); ctx.lineTo(this.sx(span), this.sy(0.2)); } else { ctx.moveTo(this.sx(0.2), this.sy(0)); ctx.lineTo(this.sx(0.2), this.sy(R.H)); }
            ctx.stroke(); ctx.setLineDash([]);
          } else {
            const a0 = horiz ? x0 : 0;
            seg(a0, h.gap[0], h.pos, 0.75 * T, FOE, 0.9); seg(h.gap[1], span, h.pos, 0.75 * T, FOE, 0.9);
            ctx.fillStyle = 'rgba(' + FOE + ',0.06)';   // 掃過的地方留一層淡墨
            if (horiz) ctx.fillRect(this.ox, this.sy(0), R.W * T, Math.max(0, h.pos) * T); else ctx.fillRect(this.sx(0), this.sy(0), Math.max(0, h.pos) * T, R.H * T);
          }
        }
      }
    }

    spells(ctx, g, now) {
      const T = this.T;
      for (const s of g.sp) {
        if (s.kind === 'wall') {
          const fade = Math.min(1, (s.T - s.t) / 0.5);
          if (s.look === 'box') { this.brush(ctx, 'H', this.sx(s.ax), this.sy(s.ay), this.sx(s.bx), this.sy(s.by), 0.4 * T, 1, INK, 0.8 * fade, 43); continue; }
          this.brush(ctx, 'H', this.sx(s.ax), this.sy(s.ay), this.sx(s.bx), this.sy(s.by), 0.55 * T, 1, '110,80,48', 0.85 * fade, 41);
          const n = Math.max(2, Math.round(U.dist(s.ax, s.ay, s.bx, s.by)));
          for (let i = 0; i <= n; i++) { const k = i / n; this.glyph(ctx, '土', this.sx(U.lerp(s.ax, s.bx, k)), this.sy(U.lerp(s.ay, s.by, k)), 0.75 * T, 'rgba(70,48,28,' + 0.8 * fade + ')'); }
        } else if (s.kind === 'fire') {
          const fade = Math.min(1, (s.T - s.t) / 0.5);
          const gr = ctx.createRadialGradient(this.sx(s.x), this.sy(s.y), 0, this.sx(s.x), this.sy(s.y), s.r * T);
          gr.addColorStop(0, 'rgba(217,89,60,' + 0.35 * fade + ')'); gr.addColorStop(1, 'rgba(217,89,60,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(this.sx(s.x), this.sy(s.y), s.r * T, 0, 7); ctx.fill();
          for (let i = 0; i < 6; i++) { const a = i * 1.05 + now * 0.7, rr = s.r * 0.55 * (0.6 + 0.4 * Math.sin(now * 5 + i)); this.glyph(ctx, '火', this.sx(s.x + Math.cos(a) * rr), this.sy(s.y + Math.sin(a) * rr) - Math.sin(now * 8 + i) * 3, 0.7 * T, 'rgba(180,57,42,' + 0.7 * fade + ')'); }
        } else if (s.kind === 'decoy') {
          const fade = Math.min(1, (s.T - s.t) / 0.4);
          this.glyph(ctx, s.ch || '子', this.sx(s.x), this.sy(s.y), 1.25 * T, 'rgba(' + INK + ',' + 0.45 * fade + ')');
          ctx.strokeStyle = 'rgba(' + INK + ',0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(this.sx(s.x), this.sy(s.y), 0.75 * T, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - s.t / s.T)); ctx.stroke();
        }
      }
    }
    shots(ctx, g) {
      const T = this.T;
      for (const s of g.sp) {
        if (s.kind !== 'shot') continue;
        const ux = s.vx / s.spd, uy = s.vy / s.spd, px = -uy, py = ux;
        if (s.look === 'needle') { ctx.strokeStyle = 'rgba(' + INK + ',0.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(this.sx(s.x - ux * 0.35), this.sy(s.y - uy * 0.35)); ctx.lineTo(this.sx(s.x + ux * 0.2), this.sy(s.y + uy * 0.2)); ctx.stroke(); continue; }
        const rgb = s.look === 'water' ? '74,111,143' : INK, h = s.half;
        this.brush(ctx, 'H', this.sx(s.x - px * h), this.sy(s.y - py * h), this.sx(s.x + px * h), this.sy(s.y + py * h), (s.look === 'water' ? 0.5 : 0.3) * T, 1, rgb, 0.8, 51);
        if (s.look === 'water') this.glyph(ctx, '川', this.sx(s.x - ux * 0.5), this.sy(s.y - uy * 0.5), 0.8 * T, 'rgba(74,111,143,0.45)');
      }
    }
    // v0.13.4 虛筆：還沒寫成字的筆是一道淡淡的虛影，中線一條虛線（三維、四維也用這兩個）
    ghostLine(ctx, q, a) {
      if (q.length < 2) return;
      ctx.save(); ctx.setLineDash([6, 5]); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(' + INK + ',' + Math.min(0.8, a) + ')'; ctx.lineWidth = 1.6;
      ctx.beginPath(); q.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.restore();
    }
    ghostRing(ctx, x, y, r, a) { ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(' + INK + ',' + Math.min(0.8, a) + ')'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, Math.max(4, r), 0, 7); ctx.stroke(); ctx.restore(); }
    // 人寫下的筆，留在紙上慢慢淡掉
    inkMarks(ctx, g) {
      const T = this.T;
      for (const m of g.marks) {
        if (m.t < 0) continue;
        if (m.ghost || m.fall) {   // 虛筆（v0.13.4）：寫成字才落實；寫不成字的往下掉、淡掉
          const k = m.fall ? Math.min(1, m.t / m.life) : 0, dy = m.fall ? 1.4 * k * k * T : 0, a = m.fall ? 0.34 * (1 - k) : 0.34;
          if (m.pts) { const q = m.pts.map(([a0, b0]) => [this.sx(a0), this.sy(b0) + dy]); this.brushPoly(ctx, m.code, q, R.STROKE_W * T, 1, INK, a, m.seed); this.ghostLine(ctx, q, a * 2); }
          else if (m.code === 'D') { this.dotBrush(ctx, this.sx(m.x), this.sy(m.y) + dy, m.fx, m.fy, m.r * T * 0.8, INK, a); this.ghostRing(ctx, this.sx(m.x), this.sy(m.y) + dy, m.r * T, a * 2); }
          continue;
        }
        const top = m.big ? 0.6 : 0.9, prog = Math.min(1, m.t / 0.08), fade = m.t < 0.2 ? top : top * Math.max(0, 1 - (m.t - 0.2) / (m.life - 0.2));
        const rgb = INK, wbase = R.STROKE_W * T * (m.big || 1);
        if (m.pts) this.brushPoly(ctx, m.code, m.pts.map(([a, b]) => [this.sx(a), this.sy(b)]), wbase, prog, rgb, fade, m.seed);
        else if (m.code === 'D') this.dotBrush(ctx, this.sx(m.x), this.sy(m.y), m.fx, m.fy, m.r * T * 0.8, rgb, fade);
        else if (m.code === 'ring') {
          const rr = m.r * T * U.smooth(Math.min(1, m.t / 0.25));
          ctx.strokeStyle = 'rgba(' + rgb + ',' + fade * (m.soft ? 0.35 : 0.6) + ')'; ctx.lineWidth = Math.max(2, 0.35 * T * (1 - m.t / m.life));
          ctx.beginPath(); ctx.arc(this.sx(m.x), this.sy(m.y), rr, 0, 7); ctx.stroke();
        } else if (m.code === 'arc') {
          ctx.fillStyle = 'rgba(' + rgb + ',' + fade * 0.5 + ')'; ctx.beginPath(); ctx.moveTo(this.sx(m.x), this.sy(m.y));
          ctx.arc(this.sx(m.x), this.sy(m.y), m.r * T, m.a0 - m.half, m.a0 + m.half); ctx.closePath(); ctx.fill();
        } else if (m.code === 'root') {
          ctx.strokeStyle = 'rgba(70,90,50,' + fade * 0.7 + ')'; ctx.lineWidth = 2.5; ctx.beginPath();
          for (let i = 0; i <= 10; i++) { const k = i / 10, w = Math.sin(k * 9 + m.seed) * 0.15 * T; const X = this.sx(U.lerp(m.ax, m.bx, k)) + w, Y = this.sy(U.lerp(m.ay, m.by, k)) - w; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
          ctx.stroke();
        } else if (m.code === 'feibai') {
          const rnd = U.mulberry32(m.seed || 5), dx = m.bx - m.ax, dy = m.by - m.ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
          ctx.lineCap = 'round';
          for (let i = 0; i < 7; i++) {
            const off = (i - 3) * 0.07, t0 = rnd() * 0.25, t1 = 0.7 + rnd() * 0.3;
            ctx.strokeStyle = 'rgba(' + INK + ',' + fade * (0.25 + 0.35 * rnd()) + ')'; ctx.lineWidth = 1.5 + rnd() * 2;
            ctx.beginPath(); ctx.moveTo(this.sx(m.ax + dx * t0 + nx * off), this.sy(m.ay + dy * t0 + ny * off)); ctx.lineTo(this.sx(m.ax + dx * t1 + nx * off), this.sy(m.ay + dy * t1 + ny * off)); ctx.stroke();
          }
        } else this.brush(ctx, m.code, this.sx(m.ax), this.sy(m.ay), this.sx(m.bx), this.sy(m.by), wbase, prog, rgb, fade, m.seed);
      }
    }
    dropsDraw(ctx, g, now) {
      const T = this.T;
      for (const d of g.drops) {
        const r = (0.11 + 0.03 * d.v) * T, y = this.sy(d.y) - Math.abs(Math.sin(now * 4 + d.x)) * 3;
        ctx.fillStyle = 'rgba(' + INK + ',0.85)'; ctx.beginPath(); ctx.arc(this.sx(d.x), y, r, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.arc(this.sx(d.x) - r * 0.3, y - r * 0.3, r * 0.3, 0, 7); ctx.fill();
      }
    }

    // ---------- 敵 ----------
    foesDraw(ctx, g, now) {
      const T = this.T, p = g.p;
      // 合字：兩個敵之間一道紅線，中間浮出要合成的那個字
      for (const e of g.foes) if (e.merge && e.id < e.merge.o.id) {
        const o = e.merge.o, k = 1 - e.merge.T / R.MERGE_T;
        ctx.strokeStyle = 'rgba(' + RED + ',' + (0.4 + 0.4 * Math.sin(now * 20)) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(this.sx(e.x), this.sy(e.y)); ctx.lineTo(this.sx(o.x), this.sy(o.y)); ctx.stroke();
        this.glyph(ctx, e.merge.into, this.sx((e.x + o.x) / 2), this.sy((e.y + o.y) / 2), (0.8 + 0.8 * k) * T, 'rgba(' + RED + ',' + (0.15 + 0.5 * k) + ')');
      }
      for (const e of g.foes) {
        const x = this.sx(e.x), y = this.sy(e.y), d = e.d;
        if (e.spawnT > 0) {   // 還沒成形：一滴墨慢慢暈開
          this.pin(e, x, y, e.r * T * 1.2);
          const k = 1 - Math.min(1, e.spawnT / 0.8);
          ctx.fillStyle = 'rgba(' + FOE + ',' + 0.15 * (0.3 + k) + ')'; ctx.beginPath(); ctx.arc(x, y, (0.2 + 0.6 * k) * e.r * T * 2, 0, 7); ctx.fill();
          continue;
        }
        const ally = e.ally, rgb = ally ? INK : FOE;
        let al = e.flash > 0 ? 0.45 : 0.92;
        if (e.stunT > 0) al *= 0.7;
        { const dd = U.dist(e.x, e.y, p.x, p.y); if (d.dim < 3 && dd < 1.1) al *= 0.35 + 0.65 * dd / 1.1; }   // 疊到人身上的敵淡下去，人才看得見
        const windup = e.st === 'wind';
        { const sz = d.dim === 3 ? 3.2 : e.t === '大' ? 1.65 : 1.45, hs = Math.max(10, 0.36 * T);   // v0.13.10 記下這一幀畫在哪（連頭上的筆順提示）
          this.pin(e, x, y, d.dim === 0 ? e.r * T * 1.25 : d.dim === 1 ? 0.8 * T : sz * T / 2,
            !ally && d.dim === 2 && U.dist(e.x, e.y, p.x, p.y) <= (g.mirror ? 6 : R.MATCH_R) && R.SEQ[e.t] ? [x, y - sz * T * 0.62 - 4, hs, R.SEQ[e.t].length] : null); }
        if (d.dim === 0) {
          this.dotBrush(ctx, x, y, 1, 1, e.r * T * 1.1, rgb, al);
          ctx.strokeStyle = 'rgba(' + RED + ',0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, e.r * T * 1.25, 0, 7); ctx.stroke();
        } else if (d.dim === 1) {
          if (windup) {   // 蓄勢：沿著它那條線畫出要衝的路
            const u = e.u, L0 = 10;
            ctx.strokeStyle = 'rgba(' + RED + ',' + (0.35 + 0.35 * Math.sin(now * 24)) + ')'; ctx.lineWidth = 0.6 * T; ctx.lineCap = 'butt';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + u[0] * e.dir * L0 * T, y + u[1] * e.dir * L0 * T); ctx.stroke();
          }
          const mx = e.mirror ? -1 : 1, my = e.flip ? -1 : 1;   // 紙背左右相反、環的另一份上下顛倒：筆形跟著翻（軸早已翻好）
          if (e.st === 'charge') for (let i = 1; i <= 3; i++) { const X0 = x - e.u[0] * e.dir * i * 0.35 * T, Y0 = y - e.u[1] * e.dir * i * 0.35 * T; ctx.save(); ctx.translate(X0, Y0); ctx.scale(mx, my); this.strokeAt(ctx, d.axis, 0, 0, 1.4 * T, 0.32 * T, rgb, 0.15, 0); ctx.restore(); }
          ctx.save(); ctx.translate(x, y); ctx.scale(mx, my); this.strokeAt(ctx, d.axis, 0, 0, 1.4 * T, 0.34 * T, windup ? RED : rgb, al, e.id * 7 + 1); ctx.restore();
        } else {
          const size = (d.dim === 3 ? 3.2 : e.t === '大' ? 1.65 : 1.45) * T;
          if (d.dim === 3) this.scribble(ctx, x, y, e.r * T * 1.25, now, e.id);
          if (d.dim === 3 && e.flingT > 0) {   // 甩墨的蓄勢：幾道紅虛線（照 fling 的團數），墨會沿著飛
            const n = d.fling || 8, a0 = e.flingA || 0;
            ctx.strokeStyle = 'rgba(' + RED + ',' + (0.4 + 0.3 * Math.sin(now * 20)) + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath();
            for (let i = 0; i < n; i++) { const a = a0 + i * Math.PI * 2 / n; ctx.moveTo(x + Math.cos(a) * e.r * T, y + Math.sin(a) * e.r * T); ctx.lineTo(x + Math.cos(a) * 6 * T, y + Math.sin(a) * 6 * T); }
            ctx.stroke(); ctx.setLineDash([]);
          }
          this.glyphM(ctx, e.t, x, y, size, windup || e.flingT > 0 ? 'rgba(' + RED + ',' + al + ')' : 'rgba(' + rgb + ',' + al + ')', e.mirror ? -1 : 1, e.flip ? -1 : 1);
          if (!ally && d.dim === 2) {   // 錯字：一道塗改的紅
            ctx.strokeStyle = 'rgba(' + RED + ',0.45)'; ctx.lineWidth = 2; ctx.beginPath();
            ctx.moveTo(x - size * 0.42, y + size * 0.1); ctx.quadraticCurveTo(x, y - size * 0.25, x + size * 0.42, y - size * 0.05); ctx.stroke();
          }
          if (!ally && d.dim === 2 && U.dist(e.x, e.y, p.x, p.y) <= (g.mirror ? 6 : R.MATCH_R) && R.SEQ[e.t]) this.hint(ctx, R.SEQ[e.t], x, y - size * 0.62 - 4, Math.max(10, 0.36 * T), g.hintK(e), 0.95);   // 寫得到它：頭上一排筆順
          if (ally) {
            ctx.strokeStyle = 'rgba(' + GOLD + ',0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, size * 0.58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, e.allyT / 10)); ctx.stroke();
          }
        }
        if (e.rootT > 0) { ctx.strokeStyle = 'rgba(70,90,50,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + e.r * T * 0.8, e.r * T * 1.1, e.r * T * 0.35, 0, 0, 7); ctx.stroke(); }
        if (e.fearT > 0) this.glyph(ctx, EN.word('懼'), x, y - (e.r + 0.45) * T, Math.max(13, 0.45 * T), 'rgba(' + RED + ',0.7)');
        if (e.stunT > 0.05) this.glyph(ctx, EN.word('暈'), x, y - (e.r + 0.45) * T, Math.max(13, 0.45 * T), 'rgba(' + INK + ',0.6)');
        // 命：打過才顯示（塗的命在畫面上方另畫）
        if (d.dim >= 1 && d.dim < 3 && e.hp < e.hpMax) {
          const bw = Math.max(0.9, e.r * 2) * T, by = y + (e.r + 0.28) * T;
          ctx.fillStyle = 'rgba(' + INK + ',0.15)'; ctx.fillRect(x - bw / 2, by, bw, 3);
          ctx.fillStyle = ally ? 'rgba(' + GOLD + ',0.9)' : 'rgba(' + RED + ',0.85)'; ctx.fillRect(x - bw / 2, by, bw * Math.max(0, e.hp / e.hpMax), 3);
        }
      }
    }
    // 塗身邊亂繞的墨線
    scribble(ctx, x, y, r, now, seed) {
      const rnd = U.mulberry32(seed * 13 + Math.floor(now * 6));
      ctx.strokeStyle = 'rgba(' + FOE + ',0.35)'; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath(); let a = rnd() * 7;
        ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        for (let j = 0; j < 4; j++) { a += 0.6 + rnd() * 0.9; const rr = r * (0.7 + 0.6 * rnd()); ctx.quadraticCurveTo(x + Math.cos(a - 0.4) * rr * 1.3, y + Math.sin(a - 0.4) * rr * 1.3, x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        ctx.stroke();
      }
    }

    // ---------- 人 ----------
    youShadow() { /* src/look.js 換掉；主頁背景的示範不畫 */ }
    // 「人」底下那一圈紙色的光暈與影（v0.13.23 抽出來：莫比烏斯環轉場的最後一幀照這一關畫得一模一樣）
    youUnder(ctx, x, y, size, up, al) {
      const T = this.T, halo = ctx.createRadialGradient(x, y, 0, x, y, 0.9 * T); halo.addColorStop(0, 'rgba(255,250,238,0.95)'); halo.addColorStop(0.55, 'rgba(255,250,238,0.9)'); halo.addColorStop(1, 'rgba(255,250,238,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 0.9 * T, 0, 7); ctx.fill();
      this.youShadow(ctx, x, y, size, up, al);   // v0.13.23 人立在紙上：src/look.js 往右下落一道軟影（敵是平的墨）
    }
    playerDraw(ctx, g, now) {
      const p = g.p, T = this.T;
      let x = this.sx(p.x), y = this.sy(p.y), hop = 0;
      this.you = [x, y, 0.65 * T];
      if (p.leap) hop = Math.sin(Math.PI * Math.min(1, p.leap.t / p.leap.T)) * 1.1 * T;
      const up = hop;
      // 影子：躍起來才看得出
      if (up > 1) { ctx.fillStyle = 'rgba(' + INK + ',0.12)'; ctx.beginPath(); ctx.ellipse(x, y + 0.35 * T, 0.5 * T, 0.16 * T, 0, 0, 7); ctx.fill(); }
      y -= up;
      const size = 1.3 * T;
      let al = p.iframe > 0 && p.dashT <= 0 ? 0.55 : 1;
      if (p.hurtT > 0 && Math.floor(now * 30) % 2) al = 0.5;
      ctx.save();
      if (p.flatT > 0) { ctx.translate(x, y + size * 0.3); ctx.scale(1.3, 0.3); ctx.translate(-x, -(y + size * 0.3)); }
      if (p.dashT > 0) for (let i = 1; i <= 3; i++) this.glyph(ctx, '人', x - p.dashDir[0] * i * 0.4 * T, y - p.dashDir[1] * i * 0.4 * T, size, 'rgba(' + INK + ',0.12)');
      // 墨再濃，人也要看得清：底下一塊紙色（中間實、往外淡），字先描一道紙色的寬邊，再描墨邊加粗
      this.youUnder(ctx, x, y, size, up, al);
      const col = p.hurtT > 0 ? 'rgba(' + RED + ',' + al + ')' : 'rgba(' + INK + ',' + al + ')';
      ctx.font = Math.round(size) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, 0.16 * T); ctx.strokeStyle = 'rgba(255,250,238,0.95)'; ctx.strokeText(L('人'), x, y + size * 0.04);
      ctx.lineWidth = Math.max(1, 0.04 * T); ctx.strokeStyle = col; ctx.strokeText(L('人'), x, y + size * 0.04);
      this.glyph(ctx, '人', x, y, size, col);
      ctx.restore();
      // 筆尖：朝面向的方向一點硃砂
      ctx.fillStyle = 'rgba(' + RED + ',0.85)'; ctx.beginPath(); ctx.arc(x + p.fx * 0.62 * T, y + p.fy * 0.62 * T, Math.max(2.5, 0.08 * T), 0, 7); ctx.fill();
      if (p.noT > 0) {
        ctx.strokeStyle = 'rgba(' + INK + ',' + (0.5 + 0.2 * Math.sin(now * 12)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 0.95 * T, 0, 7); ctx.stroke();
        this.glyph(ctx, '不', x, y - 1.15 * T, Math.max(13, 0.5 * T), 'rgba(' + INK + ',0.8)');
      }
      if (p.jade > 0) { ctx.strokeStyle = 'rgba(90,150,120,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 0.85 * T, 0, Math.PI * 2 * Math.min(1, p.jade / 40)); ctx.stroke(); }
    }

    // map：世界座標 → 畫面座標（預設平的紙；一維捲成弧時另給）
    fxDraw(ctx, g, map) {
      const T = this.T, M = map || ((a, b) => [this.sx(a), this.sy(b)]);
      for (const b of g.blooms) {
        const k = b.t / b.life, s = (2.3 + 0.6 * k) * T, q = M(b.x, b.y);
        ctx.save(); ctx.shadowColor = 'rgba(' + INK + ',0.5)'; ctx.shadowBlur = 10;
        this.glyph(ctx, b.ch, q[0], q[1] - 1.2 * T, s, 'rgba(' + INK + ',' + 0.85 * (1 - k) + ')');
        ctx.restore();
      }
      for (const f of g.flies) {
        if (f.d3) continue;
        const k = Math.min(1, f.t / f.T), al = f.t > f.T ? Math.max(0, 1 - (f.t - f.T) / 0.15) : 1, q = M(U.lerp(f.ax, f.bx, k), U.lerp(f.ay, f.by, k));
        this.glyph(ctx, f.ch, q[0], q[1], 1.3 * T * (1 + 0.3 * k), 'rgba(' + INK + ',' + 0.9 * al + ')');
      }
      for (const x of g.parts) {
        if (x.z !== undefined) continue;
        const k = 1 - x.t / x.life, q = M(x.x, x.y);
        if (x.k === 'stroke') { ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(x.rot * x.t * 6); this.strokeAt(ctx, x.code, 0, 0, 0.8 * T * k, 0.2 * T, FOE, 0.7 * k, 0); ctx.restore(); }
        else { ctx.fillStyle = 'rgba(' + INK + ',' + 0.7 * k + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], x.s * T * k, 0, 7); ctx.fill(); }
      }
      for (const x of g.texts) {
        if (x.z !== undefined) continue;
        const k = x.t / x.life, col = x.k === 'gold' ? GOLD : x.k === 'red' ? RED : x.k === 'green' ? '60,120,80' : INK, q = M(x.x, x.y);
        this.glyphLit(ctx, EN.word(x.s), q[0], q[1] - k * 0.8 * T, Math.max(13, 0.55 * T), 'rgba(' + col + ',' + (1 - k) + ')', 1 - k);
      }
    }
  }
  window.Renderer = Renderer;
})();
