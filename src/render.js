// render.js —— 水墨渲染：宣紙、米字格、十筆的筆觸、字、敵的墨、一維的線、升維的轉場（三維的畫法在 space.js）
(function () {
  'use strict';
  const U = window.U, R = window.R;
  const FONT = '"LXGW WenKai TC", "BiauKai", "DFKai-SB", "標楷體", "Kaiti TC", "Kaiti SC", "STKaiti", "KaiTi", "Noto Serif TC", "Noto Serif SC", "Noto Serif CJK TC", "PingFang TC", serif';
  const L = (s) => (window.I18N ? window.I18N.t(s) : s);   // 畫布上的字：選了簡體就轉
  const INK = '28,26,23', FOE = '52,24,20', RED = '180,57,42', GOLD = '196,150,52', PAPER = '239,229,207';
  const gauss = (t, c, w) => Math.exp(-((t - c) / w) * ((t - c) / w));

  class Renderer {
    constructor(canvas) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      this.paper = this.makePaper();
      this.still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);   // 少動：不晃畫面
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth; this.h = window.innerHeight;
      this.cv.width = Math.floor(this.w * this.dpr); this.cv.height = Math.floor(this.h * this.dpr);
      this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px';
      this.pattern = null; this.layout();
    }
    // 紙放在畫面中間；上面留給狀態、下面留給筆跡欄與字帖
    layout() {
      const top = this.w < 720 ? 214 : this.w < 1100 ? 150 : 96, bottom = this.w < 720 ? 150 : 138, side = 16;   // 十筆列在頂上一排擺不下時另起一排，紙往下挪
      this.T = Math.max(14, Math.min((this.w - side * 2) / R.W, (this.h - top - bottom) / R.H));
      this.ox = (this.w - R.W * this.T) / 2; this.oy = top + Math.max(0, (this.h - top - bottom - R.H * this.T) / 2);
    }
    sx(x) { return this.ox + x * this.T; }
    sy(y) { return this.oy + y * this.T; }
    // 螢幕座標 → 紙上的格（測試與滑鼠用）
    toWorld(px, py) { return [(px - this.ox) / this.T, (py - this.oy) / this.T]; }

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
    // 一筆：a→b 是運筆的方向（螢幕像素），w 是最粗處，prog 寫到哪裡（0–1）。
    // 橫豎：起筆頓、中段略細、收筆再頓；撇：由重到輕、往左甩出；捺：由輕到重、收在一個平平的波磔。
    brush(ctx, code, ax, ay, bx, by, w, prog, rgb, alpha, seed) {
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
      const N = 18, top = [], bot = [], end = Math.max(0.02, Math.min(1, prog));
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * end;
        let wt, bow;
        if (code === 'H' || code === 'S') { wt = 0.6 + 0.55 * gauss(t, 0.04, 0.08) + 0.42 * gauss(t, 0.95, 0.07); bow = (code === 'H' ? -0.035 : 0.02) * len * Math.sin(Math.PI * t); }
        else if (code === 'P') { wt = Math.max(0.06, 1.12 - 1.05 * Math.pow(t, 1.1)) + 0.3 * gauss(t, 0.03, 0.06); bow = 0.09 * len * Math.sin(Math.PI * t * 0.9); }
        else { wt = 0.22 + 1.05 * Math.pow(t, 1.6) - (t > 0.9 ? (t - 0.9) * 6 : 0); bow = -0.05 * len * Math.sin(Math.PI * t); }
        const px = ax + dx * t + nx * bow, py = ay + dy * t + ny * bow, hw = (w * wt) / 2;
        top.push([px + nx * hw, py + ny * hw]); bot.push([px - nx * hw, py - ny * hw]);
      }
      ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
      for (const q of top) ctx.lineTo(q[0], q[1]);
      for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
      ctx.closePath();
      ctx.fillStyle = 'rgba(' + rgb + ',' + alpha + ')'; ctx.fill();
      // 飛白：幾道細細的紙色，像乾筆擦過
      if (seed && alpha > 0.25) {
        const rnd = U.mulberry32(seed);
        ctx.strokeStyle = 'rgba(' + PAPER + ',' + (0.35 * alpha) + ')'; ctx.lineWidth = Math.max(0.6, w * 0.05);
        for (let k = 0; k < 3; k++) {
          const off = (rnd() - 0.5) * w * 0.55, t0 = 0.25 + rnd() * 0.3, t1 = Math.min(end, t0 + 0.25 + rnd() * 0.3);
          if (t1 <= t0) continue;
          ctx.beginPath(); ctx.moveTo(ax + dx * t0 + nx * off, ay + dy * t0 + ny * off); ctx.lineTo(ax + dx * t1 + nx * off, ay + dy * t1 + ny * off); ctx.stroke();
        }
      }
    }
    // 點：一顆墨，尖朝來的方向
    dotBrush(ctx, x, y, fx, fy, r, rgb, alpha) {
      const a = Math.atan2(fy, fx);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI * 0.25);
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
    // 筆的代號 → 以 (x, y) 為中點、長 len 像素的一筆
    strokeAt(ctx, code, x, y, len, w, rgb, alpha, seed, prog) {
      const s = R.STROKES[code];
      if (s.dot) { this.dotBrush(ctx, x, y, 1, 1, w * 0.9, rgb, alpha); return; }
      this.brushPoly(ctx, code, s.path.map(([a, b]) => [x + a * len, y + b * len]), w, prog === undefined ? 1 : prog, rgb, alpha, seed);
    }
    // 折線的一筆（提、豎鉤、橫折、橫折鉤、橫撇；兩點的橫豎撇捺交給 brush）：起筆頓、轉折處再頓一下、鉤與撇收成尖
    brushPoly(ctx, code, pts, w, prog, rgb, alpha, seed) {
      if (pts.length === 2 && code !== 'T') { this.brush(ctx, code, pts[0][0], pts[0][1], pts[1][0], pts[1][1], w, prog, rgb, alpha, seed); return; }
      const Ls = [0]; for (let i = 1; i < pts.length; i++) Ls.push(Ls[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const tot = Ls[Ls.length - 1] || 1, end = Math.max(0.02, Math.min(1, prog)) * tot, N = 32, segs = pts.length - 1;
      const sharp = code === 'G' || code === 'J' || code === 'W';
      const top = [], bot = [];
      for (let i = 0; i <= N; i++) {
        const d = end * i / N; let j = 0; while (j < segs - 1 && d > Ls[j + 1]) j++;
        const a = pts[j], b = pts[j + 1], sl = (Ls[j + 1] - Ls[j]) || 1, t = (d - Ls[j]) / sl;
        const ux = (b[0] - a[0]) / sl, uy = (b[1] - a[1]) / sl, nx = -uy, ny = ux, tt = d / tot;
        let wt;
        if (code === 'T') wt = Math.max(0.08, 1.15 - 1.05 * tt);
        else {
          wt = 0.62 + 0.5 * gauss(tt, 0.03, 0.06);
          for (let k = 1; k < segs; k++) wt += 0.32 * gauss(d, Ls[k], tot * 0.05);
          if (sharp && j === segs - 1) wt *= Math.max(0.1, 1 - 0.9 * t);
          else if (!sharp) wt += 0.35 * gauss(tt, 0.96, 0.05);
        }
        const px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, hw = (w * wt) / 2;
        top.push([px + nx * hw, py + ny * hw]); bot.push([px - nx * hw, py - ny * hw]);
      }
      ctx.fillStyle = 'rgba(' + rgb + ',' + alpha + ')';
      ctx.beginPath(); ctx.moveTo(top[0][0], top[0][1]);
      for (const q of top) ctx.lineTo(q[0], q[1]);
      for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
      ctx.closePath(); ctx.fill();
      for (let k = 1; k < segs; k++) if (Ls[k] < end) { ctx.beginPath(); ctx.arc(pts[k][0], pts[k][1], w * 0.42, 0, 7); ctx.fill(); }   // 轉折處補圓
    }
    // 小小的一筆（提示、圖示用）：細線，不做筆鋒
    miniStroke(ctx, code, cx, cy, s, rgb, alpha) {
      const st = R.STROKES[code];
      if (st.dot) { this.dotBrush(ctx, cx, cy, 1, 1, s * 0.2, rgb, alpha); return; }
      ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha + ')'; ctx.lineWidth = Math.max(1.4, s * 0.13); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); st.path.forEach(([a, b], i) => { const X = cx + a * s * 0.82, Y = cy + b * s * 0.82; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke();
    }
    // 敵頭上的筆順提示：一排小筆，底下是鍵號；寫對的亮紅
    hint(ctx, seq, x, y, s, k, alpha) {
      const n = seq.length, gap = s * 0.28, w = n * s + (n - 1) * gap, x0 = x - w / 2, al = alpha === undefined ? 1 : alpha;
      ctx.fillStyle = 'rgba(' + PAPER + ',' + 0.82 * al + ')'; ctx.fillRect(x0 - 4, y - s - 3, w + 8, s * 1.75 + 6);
      for (let i = 0; i < n; i++) {
        const cx = x0 + i * (s + gap) + s / 2, cy = y - s / 2, on = i < k;
        this.miniStroke(ctx, seq[i], cx, cy, s * 0.9, on ? RED : INK, (on ? 1 : 0.85) * al);
        ctx.font = Math.round(s * 0.62) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(' + (on ? RED : INK) + ',' + 0.7 * al + ')'; ctx.fillText(R.STROKES[seq[i]].key, cx, y + s * 0.42);
      }
    }

    // ---------- 一幀 ----------
    draw(g) {
      const ctx = this.ctx, now = performance.now() / 1000;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (!this.pattern) this.pattern = ctx.createPattern(this.paper, 'repeat');
      ctx.fillStyle = this.pattern; ctx.fillRect(0, 0, this.w, this.h);
      ctx.fillStyle = 'rgba(90,70,40,0.07)'; ctx.fillRect(0, 0, this.w, this.h);   // 桌面比紙暗一點
      const p = g.p;
      if (!p) return;
      ctx.save();
      if (g.shake > 0 && !this.still) ctx.translate((Math.random() - 0.5) * g.shake * 14, (Math.random() - 0.5) * g.shake * 14);
      if (g.state === 'shift' && g.shift) this.drawShift(ctx, g, now);
      else if (g.dim === 1) this.drawLine(ctx, g, now);
      else if (g.dim === 3) SPACE.draw(this, g);
      else this.draw2D(ctx, g, now);
      ctx.restore();
      // 滑鼠拖出的一筆：先畫一道淡墨，放開才寫
      if (g.drag) {
        const d = g.drag, code = window.ZHAN_INPUT.strokeFromDrag(d.x - d.sx, d.y - d.sy);
        ctx.strokeStyle = 'rgba(' + INK + ',0.25)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(d.sx, d.sy); ctx.lineTo(d.x, d.y); ctx.stroke();
        this.miniStroke(ctx, code, d.x + 18, d.y - 18, 22, RED, 0.85);
      }
      // 教程：指著「人」
      if (g.tutor && g.tutor.point === 'player' && g.dim === 1) {
        const x = this.sx(p.x), y = this.sy(p.y) - 1.1 * this.T, b = Math.sin(now * 5) * 4;
        ctx.fillStyle = 'rgba(' + RED + ',0.9)'; ctx.beginPath(); ctx.moveTo(x, y + b); ctx.lineTo(x - 9, y - 14 + b); ctx.lineTo(x + 9, y - 14 + b); ctx.closePath(); ctx.fill();
        this.glyph(ctx, '你 · You', x, y - 28 + b, 18, 'rgba(' + RED + ',0.95)');
      }
      if (p.hurtT > 0) { ctx.fillStyle = 'rgba(' + RED + ',' + (p.hurtT * 0.5) + ')'; ctx.fillRect(0, 0, this.w, 6); ctx.fillRect(0, this.h - 6, this.w, 6); ctx.fillRect(0, 0, 6, this.h); ctx.fillRect(this.w - 6, 0, 6, this.h); }
    }
    draw2D(ctx, g, now) {
      const T = this.T;
      this.sheet(ctx);
      const m = 0.4 * T; ctx.beginPath(); ctx.rect(this.ox - m, this.oy - m, R.W * T + 2 * m, R.H * T + 2 * m); ctx.clip();
      this.hazardsUnder(ctx, g);
      this.spells(ctx, g, now);
      this.inkMarks(ctx, g);
      this.dropsDraw(ctx, g, now);
      this.foesDraw(ctx, g, now);
      this.shots(ctx, g);
      this.hazardsOver(ctx, g, now);
      this.playerDraw(ctx, g, now);
      this.fxDraw(ctx, g);
    }

    // ---------- 一維：一條線 ----------
    drawLine(ctx, g, now) {
      const T = this.T, p = g.p, L = g.line, y = this.sy(R.LINE.y);
      ctx.save(); ctx.globalAlpha = 0.28; this.sheet(ctx); ctx.restore();   // 紙還沒展開：淡淡的
      this.worldLine(ctx, y, 0.8);
      if (!L) return;
      const fl = LINE.front(g, -1), fr = LINE.front(g, 1);
      for (const e of g.foes) {
        const x = this.sx(e.x), form = e.spawnT > 0 ? 1 - Math.min(1, e.spawnT / R.LINE.form) : 1;
        const front = e === fl || e === fr, facing = front && Math.sign(e.x - p.x) === L.face;
        const al = (e.flash > 0 ? 0.5 : 0.95) * form;
        if (e.seq.length === 1) this.strokeAt(ctx, e.seq, x, y - 0.05 * T, 1.0 * T, 0.3 * T, FOE, al, e.id * 7 + 1);
        else this.glyph(ctx, e.t, x, y - 0.05 * T, 1.25 * T, 'rgba(' + FOE + ',' + al + ')');
        if (front && e.spawnT <= 0) {
          this.hint(ctx, e.seq, x, y - 1.05 * T, Math.max(12, 0.42 * T), facing ? L.k : 0, facing ? 1 : 0.5);
          if (facing) { ctx.strokeStyle = 'rgba(' + RED + ',0.75)'; ctx.lineWidth = 2; ctx.strokeRect(x - 0.7 * T, y - 0.72 * T, 1.4 * T, 1.44 * T); }
        }
      }
      for (const m of g.marks) { if (m.t < 0) continue; const fade = 0.85 * Math.max(0, 1 - m.t / m.life), prog = Math.min(1, m.t / 0.08); if (m.pts) this.brushPoly(ctx, m.code, m.pts.map(([a, b]) => [this.sx(a), this.sy(b)]), 0.32 * T, prog, INK, fade, m.seed); else this.dotBrush(ctx, this.sx(m.x), this.sy(m.y), m.fx, m.fy, m.r * T, INK, fade); }
      // 人與面向
      const x = this.sx(p.x), halo = ctx.createRadialGradient(x, y, 0, x, y, 0.8 * T);
      halo.addColorStop(0, 'rgba(255,250,238,0.9)'); halo.addColorStop(1, 'rgba(255,250,238,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 0.8 * T, 0, 7); ctx.fill();
      this.glyph(ctx, '人', x, y - 0.05 * T, 1.3 * T, 'rgba(' + (p.hurtT > 0 ? RED : INK) + ',1)');
      const ax = x + L.face * 0.78 * T;
      ctx.fillStyle = 'rgba(' + RED + ',0.9)'; ctx.beginPath(); ctx.moveTo(ax + L.face * 9, y); ctx.lineTo(ax, y - 6); ctx.lineTo(ax, y + 6); ctx.closePath(); ctx.fill();
      if (L.stall > 0) this.glyph(ctx, '滯', x, y - 1.05 * T, 0.5 * T, 'rgba(' + RED + ',0.8)');
      this.fxDraw(ctx, g);
    }

    // 一維的那一條線：筆直，兩頭微微收
    worldLine(ctx, y, alpha) {
      const T = this.T, x0 = this.sx(0.1), x1 = this.sx(R.W - 0.1), w = 0.15 * T;
      ctx.fillStyle = 'rgba(' + INK + ',' + alpha + ')'; ctx.beginPath();
      ctx.moveTo(x0, y - w * 0.25); ctx.quadraticCurveTo(x0 + T, y - w * 0.6, x0 + 2 * T, y - w / 2); ctx.lineTo(x1 - 2 * T, y - w / 2); ctx.quadraticCurveTo(x1 - T, y - w * 0.55, x1, y - w * 0.15);
      ctx.lineTo(x1, y + w * 0.2); ctx.quadraticCurveTo(x1 - T, y + w * 0.55, x1 - 2 * T, y + w / 2); ctx.lineTo(x0 + 2 * T, y + w / 2); ctx.quadraticCurveTo(x0 + T, y + w * 0.6, x0, y + w * 0.25);
      ctx.closePath(); ctx.fill();
    }

    // ---------- 升維的轉場 ----------
    drawShift(ctx, g, now) {
      const sh = g.shift, k = U.smooth(sh.t / sh.T), T = this.T, cx = this.sx(R.W / 2), cy = this.sy(R.LINE.y);
      if (sh.to === 2) {   // 線展開成紙
        ctx.save(); ctx.translate(cx, cy); ctx.scale(1, Math.max(0.02, k)); ctx.translate(-cx, -cy); this.sheet(ctx); ctx.restore();
        this.worldLine(ctx, cy, 0.8 * (1 - k));
        this.glyph(ctx, '人', this.sx(g.p.x), this.sy(g.p.y), 1.3 * T, 'rgba(' + INK + ',1)');
      } else {             // 紙立起來，鏡頭往後推：深度出來了
        SPACE.draw(this, g, { back: U.lerp(90, R.SPACE.camBack, k), empty: true });
      }
    }

    // 紙：淺一點的宣紙、雙線的邊、米字格
    sheet(ctx) {
      const T = this.T, x0 = this.ox, y0 = this.oy, W = R.W * T, H = R.H * T;
      ctx.fillStyle = 'rgba(255,250,238,0.55)'; ctx.fillRect(x0, y0, W, H);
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
          const horiz = h.axis === 'h', span = horiz ? R.W : R.H;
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
            if (horiz) { ctx.moveTo(this.sx(0), this.sy(0.2)); ctx.lineTo(this.sx(R.W), this.sy(0.2)); } else { ctx.moveTo(this.sx(0.2), this.sy(0)); ctx.lineTo(this.sx(0.2), this.sy(R.H)); }
            ctx.stroke(); ctx.setLineDash([]);
          } else {
            seg(0, h.gap[0], h.pos, 0.75 * T, FOE, 0.9); seg(h.gap[1], span, h.pos, 0.75 * T, FOE, 0.9);
            ctx.fillStyle = 'rgba(' + FOE + ',0.06)';   // 掃過的地方留一層淡墨
            if (horiz) ctx.fillRect(this.sx(0), this.sy(0), R.W * T, Math.max(0, h.pos) * T); else ctx.fillRect(this.sx(0), this.sy(0), Math.max(0, h.pos) * T, R.H * T);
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
    // 人寫下的筆，留在紙上慢慢淡掉
    inkMarks(ctx, g) {
      const T = this.T;
      for (const m of g.marks) {
        if (m.t < 0) continue;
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
          const k = 1 - Math.min(1, e.spawnT / 0.8);
          ctx.fillStyle = 'rgba(' + FOE + ',' + 0.15 * (0.3 + k) + ')'; ctx.beginPath(); ctx.arc(x, y, (0.2 + 0.6 * k) * e.r * T * 2, 0, 7); ctx.fill();
          continue;
        }
        const ally = e.ally, rgb = ally ? INK : FOE;
        let al = e.flash > 0 ? 0.45 : 0.92;
        if (e.stunT > 0) al *= 0.7;
        const windup = e.st === 'wind';
        if (d.dim === 0) {
          this.dotBrush(ctx, x, y, 1, 1, e.r * T * 1.1, rgb, al);
          ctx.strokeStyle = 'rgba(' + RED + ',0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, e.r * T * 1.25, 0, 7); ctx.stroke();
        } else if (d.dim === 1) {
          if (windup) {   // 蓄勢：沿著它那條線畫出要衝的路
            const u = e.u, L0 = 10;
            ctx.strokeStyle = 'rgba(' + RED + ',' + (0.35 + 0.35 * Math.sin(now * 24)) + ')'; ctx.lineWidth = 0.6 * T; ctx.lineCap = 'butt';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + u[0] * e.dir * L0 * T, y + u[1] * e.dir * L0 * T); ctx.stroke();
          }
          if (e.st === 'charge') for (let i = 1; i <= 3; i++) this.strokeAt(ctx, d.axis, x - e.u[0] * e.dir * i * 0.35 * T, y - e.u[1] * e.dir * i * 0.35 * T, 1.4 * T, 0.32 * T, rgb, 0.15, 0);
          this.strokeAt(ctx, d.axis, x, y, 1.4 * T, 0.34 * T, windup ? RED : rgb, al, e.id * 7 + 1);
        } else {
          const size = (d.dim === 3 ? 3.2 : e.t === '大' ? 1.65 : 1.45) * T;
          if (d.dim === 3) this.scribble(ctx, x, y, e.r * T * 1.25, now, e.id);
          this.glyph(ctx, e.t, x, y, size, windup ? 'rgba(' + RED + ',' + al + ')' : 'rgba(' + rgb + ',' + al + ')');
          if (!ally && d.dim === 2) {   // 錯字：一道塗改的紅
            ctx.strokeStyle = 'rgba(' + RED + ',0.45)'; ctx.lineWidth = 2; ctx.beginPath();
            ctx.moveTo(x - size * 0.42, y + size * 0.1); ctx.quadraticCurveTo(x, y - size * 0.25, x + size * 0.42, y - size * 0.05); ctx.stroke();
          }
          if (!ally && d.dim === 2 && U.dist(e.x, e.y, p.x, p.y) <= R.MATCH_R && R.SEQ[e.t]) this.hint(ctx, R.SEQ[e.t], x, y - size * 0.62 - 4, Math.max(10, 0.36 * T), g.hintK(e), 0.95);   // 寫得到它：頭上一排筆順
          if (ally) {
            ctx.strokeStyle = 'rgba(' + GOLD + ',0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, size * 0.58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, e.allyT / 10)); ctx.stroke();
          }
        }
        if (e.rootT > 0) { ctx.strokeStyle = 'rgba(70,90,50,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + e.r * T * 0.8, e.r * T * 1.1, e.r * T * 0.35, 0, 0, 7); ctx.stroke(); }
        if (e.fearT > 0) this.glyph(ctx, '懼', x, y - (e.r + 0.45) * T, 0.45 * T, 'rgba(' + RED + ',0.7)');
        if (e.stunT > 0.05) this.glyph(ctx, '暈', x, y - (e.r + 0.45) * T, 0.45 * T, 'rgba(' + INK + ',0.6)');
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
    playerDraw(ctx, g, now) {
      const p = g.p, T = this.T;
      let x = this.sx(p.x), y = this.sy(p.y), hop = 0;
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
      // 墨再濃，人也要看得清：底下一圈紙色，字描一道邊加粗
      { const halo = ctx.createRadialGradient(x, y, 0, x, y, 0.8 * T); halo.addColorStop(0, 'rgba(255,250,238,0.85)'); halo.addColorStop(1, 'rgba(255,250,238,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 0.8 * T, 0, 7); ctx.fill(); }
      const col = p.hurtT > 0 ? 'rgba(' + RED + ',' + al + ')' : 'rgba(' + INK + ',' + al + ')';
      ctx.lineWidth = Math.max(1, 0.04 * T); ctx.strokeStyle = col; ctx.lineJoin = 'round';
      ctx.font = Math.round(size) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeText(L('人'), x, y + size * 0.04);
      this.glyph(ctx, '人', x, y, size, col);
      ctx.restore();
      // 筆尖：朝面向的方向一點硃砂
      ctx.fillStyle = 'rgba(' + RED + ',0.85)'; ctx.beginPath(); ctx.arc(x + p.fx * 0.62 * T, y + p.fy * 0.62 * T, Math.max(2.5, 0.08 * T), 0, 7); ctx.fill();
      if (p.noT > 0) {
        ctx.strokeStyle = 'rgba(' + INK + ',' + (0.5 + 0.2 * Math.sin(now * 12)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 0.95 * T, 0, 7); ctx.stroke();
        this.glyph(ctx, '不', x, y - 1.15 * T, 0.5 * T, 'rgba(' + INK + ',0.8)');
      }
      if (p.jade > 0) { ctx.strokeStyle = 'rgba(90,150,120,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 0.85 * T, 0, Math.PI * 2 * Math.min(1, p.jade / 40)); ctx.stroke(); }
    }

    fxDraw(ctx, g) {
      const T = this.T;
      for (const b of g.blooms) {
        const k = b.t / b.life, s = (2.3 + 0.6 * k) * T;
        ctx.save(); ctx.shadowColor = 'rgba(' + INK + ',0.5)'; ctx.shadowBlur = 10;
        this.glyph(ctx, b.ch, this.sx(b.x), this.sy(b.y) - 1.2 * T, s, 'rgba(' + INK + ',' + 0.85 * (1 - k) + ')');
        ctx.restore();
      }
      for (const f of g.flies) {
        if (f.d3) continue;
        const k = Math.min(1, f.t / f.T), al = f.t > f.T ? Math.max(0, 1 - (f.t - f.T) / 0.15) : 1;
        this.glyph(ctx, f.ch, this.sx(U.lerp(f.ax, f.bx, k)), this.sy(U.lerp(f.ay, f.by, k)), 1.3 * T * (1 + 0.3 * k), 'rgba(' + INK + ',' + 0.9 * al + ')');
      }
      for (const x of g.parts) {
        if (x.z !== undefined) continue;
        const k = 1 - x.t / x.life;
        if (x.k === 'stroke') { ctx.save(); ctx.translate(this.sx(x.x), this.sy(x.y)); ctx.rotate(x.rot * x.t * 6); this.strokeAt(ctx, x.code, 0, 0, 0.8 * T * k, 0.2 * T, FOE, 0.7 * k, 0); ctx.restore(); }
        else { ctx.fillStyle = 'rgba(' + INK + ',' + 0.7 * k + ')'; ctx.beginPath(); ctx.arc(this.sx(x.x), this.sy(x.y), x.s * T * k, 0, 7); ctx.fill(); }
      }
      for (const x of g.texts) {
        if (x.z !== undefined) continue;
        const k = x.t / x.life, col = x.k === 'gold' ? GOLD : x.k === 'red' ? RED : x.k === 'green' ? '60,120,80' : INK;
        this.glyph(ctx, x.s, this.sx(x.x), this.sy(x.y) - k * 0.8 * T, 0.55 * T, 'rgba(' + col + ',' + (1 - k) + ')');
      }
    }
  }
  window.Renderer = Renderer;
})();
