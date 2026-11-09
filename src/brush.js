// brush.js —— 毛筆的一筆：照楷書的寫法給十種筆各一個輪廓，畫布（render.js）與 SVG 圖示（ui.js）共用同一個形。
// 起筆：筆斜斜落下一頓（45 度的橢圓）；行筆：中段略細；轉折：提一下再頓，頓出一個肩；
// 收筆：橫是頓、豎是垂露（圓）、撇提鉤越寫越輕甩成尖、捺先重後輕成一個平平的捺腳。邊上帶一點抖，快筆的尾巴有飛白。
// 形是幾個多邊形的聯集（方向一致，nonzero 填色），所以半透明的墨不會在重疊處變深。
(function () {
  'use strict';
  const U = window.U;
  // 每一種筆由哪幾段組成：h 橫、v 豎、p 撇、n 捺、t 提、k 鉤；只有一段的筆（H S P N T）點多於兩個時走平滑曲線
  const PARTS = { H: ['h'], S: ['v'], P: ['p'], D: ['d'], N: ['n'], T: ['t'], G: ['v', 'k'], Z: ['h', 'v'], J: ['h', 'v', 'k'], W: ['h', 'p'],
    U: ['u', 'k'], X: ['p', 't'], L: ['v', 'h'] };   // v0.11 十三筆：豎彎鉤（彎過去再鉤）、撇折、豎折
  // 一段不只兩點的筆：豎彎鉤的「彎」是一段（上、角、右三點連成一條弧），鉤另一段；照點的序號切
  const SPLIT = { U: [[0, 2], [2, 3]] };
  // 每一段的寬（最粗處的幾成，t 是這一段走到幾成）、彎（弦長的幾成，正是前進方向的左手邊）、尾巴有沒有飛白
  const SEG = {
    h: { wt: (t) => 0.74 - 0.08 * Math.sin(Math.PI * t), bow: -0.03 },
    v: { wt: (t) => 0.78 - 0.08 * Math.sin(Math.PI * t), bow: 0.015 },
    p: { wt: (t) => 0.92 * Math.pow(1 - t, 0.8) + 0.035, bow: -0.1, dry: true },
    // 捺：由輕到重，到八成處最重（捺腳），然後平平送出——下緣直、上緣收得快，所以腳是平的不是葉子
    n: { wt: (t) => (t < 0.8 ? 0.14 + 0.94 * Math.pow(t / 0.8, 1.5) : 1.08), side: (t) => (t < 0.8 ? [1, 1] : [Math.pow(1 - (t - 0.8) / 0.2, 0.45), Math.pow(1 - (t - 0.8) / 0.2, 1.5)]), bow: 0.07, foot: true, dry: true },
    t: { wt: (t) => 0.98 * Math.pow(1 - t, 0.9) + 0.035, bow: 0.02, dry: true },
    k: { wt: (t) => 0.9 * Math.pow(1 - t, 1.05) + 0.03, bow: 0, dry: true },
    d: { wt: (t) => 0.28 + 0.9 * Math.pow(t, 0.9), bow: 0.08 },   // 點（米字格裡有方向的那種）：尖入、越按越重、圓收
    u: { wt: (t) => 0.78 - 0.14 * Math.sin(Math.PI * t), bow: 0 },   // 豎彎：下來、轉彎處略細、往右平送
  };
  const ROT = Math.PI / 4;   // 筆鋒斜落的角度（螢幕上左上到右下）

  function ellipse(cx, cy, rx, ry, rot, n) {
    const out = [], c = Math.cos(rot), s = Math.sin(rot);
    n = n || 18;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([cx + x * c - y * s, cy + x * s + y * c]); }
    return out;
  }
  function area(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  const orient = (P) => (area(P) < 0 ? P.reverse() : P);
  // 抖：幾個隨機值之間用餘弦內插，同一個 seed 每一幀都一樣
  function noise(seed, n) {
    const rnd = U.mulberry32(seed), v = Array.from({ length: n + 1 }, () => rnd() * 2 - 1);
    return (s) => { const x = U.clamp(s, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = (1 - Math.cos((x - i) * Math.PI)) / 2; return v[i] * (1 - f) + v[i + 1] * f; };
  }
  // 一段的中線：兩點時是帶彎的二次曲線（捺是三次：收尾轉平，送出捺腳）；多點時是穿過每一點的 Catmull-Rom
  function centerline(pts, bow, N, foot) {
    const out = [];
    if (pts.length === 2 && foot) {
      const [a, b] = pts, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, f = U.norm(dx / len + Math.sign(dx || 1) * 0.9, dy / len);
      const c1 = [a[0] + dx * 0.35 + nx * bow * len, a[1] + dy * 0.35 + ny * bow * len], c2 = [b[0] - f[0] * 0.32 * len, b[1] - f[1] * 0.32 * len];
      for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; out.push([0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * b[k])); }
      return out;
    }
    if (pts.length === 2) {
      const [a, b] = pts, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const cx = (a[0] + b[0]) / 2 + nx * 2 * bow * len, cy = (a[1] + b[1]) / 2 + ny * 2 * bow * len;
      for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1]]); }
      return out;
    }
    const m = pts.length - 1, per = Math.max(4, Math.ceil(N / m));
    for (let j = 0; j < m; j++) {
      const p0 = pts[Math.max(0, j - 1)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(m, j + 2)];
      for (let i = j ? 1 : 0; i <= per; i++) {
        const t = i / per, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
      }
    }
    return out;
  }
  // 豎彎的中線：直下、在角上圓圓地轉（二次曲線，控制點就是角）、再往右平送；不穿過角，免得 Catmull-Rom 在角下垂一塊
  function elbow([a, c, b]) {
    const l1 = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1e-6, l2 = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1e-6, r = 0.38 * Math.min(l1, l2);
    const A = [c[0] - (c[0] - a[0]) / l1 * r, c[1] - (c[1] - a[1]) / l1 * r], B = [c[0] + (b[0] - c[0]) / l2 * r, c[1] + (b[1] - c[1]) / l2 * r];
    const out = [];
    for (let i = 0; i < 10; i++) out.push([U.lerp(a[0], A[0], i / 10), U.lerp(a[1], A[1], i / 10)]);
    for (let i = 0; i < 12; i++) { const t = i / 12, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * c[0] + t * t * B[0], u * u * A[1] + 2 * u * t * c[1] + t * t * B[1]]); }
    for (let i = 0; i <= 10; i++) out.push([U.lerp(B[0], b[0], i / 10), U.lerp(B[1], b[1], i / 10)]);
    return out;
  }
  const cum = (C) => { const L = [0]; for (let i = 1; i < C.length; i++) L.push(L[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1])); return L; };

  const BRUSH = {
    PARTS, SEG,
    // 一筆的形：{ polys, dry, center }。pts 是筆形的關鍵點（像素或任何單位），w 是最粗處，prog 寫到哪裡（0–1）
    shape(code, pts, w, prog, seed) {
      prog = prog === undefined ? 1 : U.clamp(prog, 0.02, 1);
      seed = seed || code.charCodeAt(0) * 131;
      let parts = PARTS[code] || ['h'];
      // 一段的筆（H S P N T）不管有幾個點都是一段；折的筆點數要對得上段數，對不上就退成一段
      let segs;
      const sp = SPLIT[code];
      if (sp && pts.length === sp[sp.length - 1][1] + 1) segs = sp.map(([a, b]) => pts.slice(a, b + 1));
      else if (parts.length === 1 || pts.length !== parts.length + 1) { segs = [pts]; parts = [parts[0]]; }
      else segs = parts.map((_, i) => [pts[i], pts[i + 1]]);
      const lines = segs.map((s, i) => (parts[i] === 'u' && s.length === 3 ? elbow(s) : centerline(s, SEG[parts[i]].bow, s.length > 2 ? 30 : 22, SEG[parts[i]].foot)));
      const lens = lines.map(c => cum(c)), segLen = lens.map(L => L[L.length - 1] || 1e-6), total = segLen.reduce((a, b) => a + b, 0);
      const drawTo = prog * total, jl = noise(seed, 6), jr = noise(seed + 17, 6);
      const polys = [], dry = [], center = [];
      let acc = 0;
      for (let si = 0; si < segs.length; si++) {
        const C = lines[si], L = lens[si], sl = segLen[si], spec = SEG[parts[si]];
        if (acc >= drawTo) break;
        const left = [], right = [], mid = [];
        let tipHw = 0;
        for (let i = 0; i < C.length; i++) {
          if (acc + L[i] > drawTo + 1e-6 && i > 0) {   // 寫到一半：在 drawTo 那一點收住
            const f = (drawTo - acc - L[i - 1]) / ((L[i] - L[i - 1]) || 1), x = U.lerp(C[i - 1][0], C[i][0], f), y = U.lerp(C[i - 1][1], C[i][1], f);
            const t = (drawTo - acc) / sl, a = C[i - 1], b = C[i], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / dl, ny = (b[0] - a[0]) / dl;
            const hw = w * spec.wt(t) / 2, s = drawTo / total, sd = spec.side ? spec.side(t) : [1, 1];
            left.push([x + nx * hw * sd[0] * (1 + 0.06 * jl(s)), y + ny * hw * sd[0] * (1 + 0.06 * jl(s))]); right.push([x - nx * hw * sd[1] * (1 + 0.06 * jr(s)), y - ny * hw * sd[1] * (1 + 0.06 * jr(s))]); mid.push([x, y, hw]);
            tipHw = hw; break;
          }
          const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / dl, ny = (b[0] - a[0]) / dl;
          const t = L[i] / sl, s = (acc + L[i]) / total, hw = w * spec.wt(t) / 2, sd = spec.side ? spec.side(t) : [1, 1];
          left.push([C[i][0] + nx * hw * sd[0] * (1 + 0.06 * jl(s)), C[i][1] + ny * hw * sd[0] * (1 + 0.06 * jl(s))]);
          right.push([C[i][0] - nx * hw * sd[1] * (1 + 0.06 * jr(s)), C[i][1] - ny * hw * sd[1] * (1 + 0.06 * jr(s))]);
          mid.push([C[i][0], C[i][1], hw]);
        }
        if (left.length >= 2) polys.push(orient(left.concat(right.reverse())));
        if (tipHw > 0) polys.push(orient(ellipse(mid[mid.length - 1][0], mid[mid.length - 1][1], tipHw * 1.02, tipHw * 1.02, 0, 12)));   // 筆還在紙上：圓圓的筆尖
        for (const q of mid) center.push([q[0], q[1]]);
        // 飛白：快筆的後半段，兩道細細的紙色
        const rnd = U.mulberry32(seed + si * 7);
        const streak = (t0, t1, off) => { const S = mid.filter((q, i) => { const t = L[i] / sl; return t >= t0 && t <= t1; }); if (S.length < 3) return; const out = []; for (let i = 0; i < S.length; i++) { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; out.push([S[i][0] - (b[1] - a[1]) / dl * S[i][2] * off, S[i][1] + (b[0] - a[0]) / dl * S[i][2] * off]); } dry.push(out); };
        if (spec.dry && sl > 2.5 * w) { streak(0.45 + rnd() * 0.1, 0.92, 0.25 + rnd() * 0.25); streak(0.55 + rnd() * 0.1, 0.88, -(0.15 + rnd() * 0.3)); }
        else if (rnd() < 0.5) streak(0.3 + rnd() * 0.1, 0.62 + rnd() * 0.1, (rnd() < 0.5 ? 1 : -1) * (0.35 + rnd() * 0.2));
        acc += sl;
      }
      const P0 = lines[0][0], P1 = lines[0][1] || P0, u0 = U.norm(P1[0] - P0[0], P1[1] - P0[1]);
      // 起筆：斜落一頓（捺是尖尖地入筆，不頓）
      if (parts[0] !== 'n' && parts[0] !== 'd') { const big = parts[0] === 't' ? 1.1 : 1; polys.push(orient(ellipse(P0[0] + u0[0] * 0.14 * w + 0.04 * w, P0[1] + u0[1] * 0.14 * w + 0.05 * w, 0.47 * w * big, 0.37 * w * big, ROT))); }
      // 轉折：提一下再頓，往外頓出一個肩
      for (let si = 0; si < segs.length - 1; si++) {
        let at = 0; for (let j = 0; j <= si; j++) at += segLen[j];
        if (at > drawTo) break;
        const A = lines[si], B = lines[si + 1], c = A[A.length - 1], u1 = U.norm(c[0] - A[A.length - 2][0], c[1] - A[A.length - 2][1]), u2 = U.norm(B[1][0] - B[0][0], B[1][1] - B[0][1]);
        const o = U.norm(u1[0] - u2[0], u1[1] - u2[1]), nxt = parts[si + 1];
        const [off, rx, ry] = nxt === 'k' ? [0.04, 0.46, 0.4] : nxt === 'p' ? [0.08, 0.44, 0.37] : [0.1, 0.48, 0.39];
        polys.push(orient(ellipse(c[0] + o[0] * off * w, c[1] + o[1] * off * w, rx * w, ry * w, ROT)));
      }
      // 收筆：橫頓、豎垂露；撇捺提鉤已經收成尖
      if (prog >= 1) {
        const last = parts[parts.length - 1], C = lines[lines.length - 1], e = C[C.length - 1], d = C[C.length - 2], u = U.norm(e[0] - d[0], e[1] - d[1]);
        if (last === 'h') polys.push(orient(ellipse(e[0] - u[0] * 0.14 * w, e[1] - u[1] * 0.14 * w + 0.06 * w, 0.45 * w, 0.37 * w, ROT)));
        else if (last === 'd') polys.push(orient(ellipse(e[0] - u[0] * 0.28 * w, e[1] - u[1] * 0.28 * w, 0.6 * w, 0.52 * w, Math.atan2(u[1], u[0]), 14)));
        else if (last === 'v') polys.push(orient(ellipse(e[0] - u[0] * 0.22 * w, e[1] - u[1] * 0.22 * w, 0.4 * w, 0.38 * w, 0, 14)));
      }
      return { polys, dry, center };
    },
    // 畫布：一次填完（nonzero 聯集），再擦上飛白
    draw(ctx, code, pts, w, prog, rgb, alpha, seed, paper) {
      const sh = BRUSH.shape(code, pts, w, prog, seed);
      ctx.beginPath();
      for (const P of sh.polys) { ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.closePath(); }
      ctx.fillStyle = 'rgba(' + rgb + ',' + alpha + ')'; ctx.fill();
      if (paper && alpha > 0.25 && w > 6) {
        ctx.strokeStyle = 'rgba(' + paper + ',' + 0.4 * alpha + ')'; ctx.lineWidth = Math.max(0.6, w * 0.05); ctx.lineCap = 'round';
        for (const S of sh.dry) { ctx.beginPath(); S.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); }
      }
      return sh;
    },
    // SVG：輪廓的 path d（fill），與中線（給描紅動畫當遮罩用）
    svg(code, pts, w, seed) {
      const sh = BRUSH.shape(code, pts, w, 1, seed), f = (v) => v.toFixed(1);
      return { d: sh.polys.map(P => 'M' + P.map(q => f(q[0]) + ' ' + f(q[1])).join(' L') + 'Z').join(' '), c: 'M' + sh.center.map(q => f(q[0]) + ' ' + f(q[1])).join(' L') };
    },
  };
  window.BRUSH = BRUSH;
})();
