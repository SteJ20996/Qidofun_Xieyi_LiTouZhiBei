// attract.js —— 主頁背景：三格實機示範（v0.11.3）
// 使用者：「主頁的背景可以增加一個循環的實機動畫，要淡一點」，接著「畫面切成三等份，切割線做得生動一些，三個畫面分別演示不同維度的戰鬥場景」。
// 不是錄影，是遊戲自己在跑：三局 Game、三個 Renderer（各畫在自己那張看不見的畫布上），機器人照筆順對打（打法同 scripts/autoplay.mjs），
// 再淡淡地貼進 #attract 的三格。三格照標語「由點及線 · 由線及面 · 由面及體」排：左「線」（一維三段輪著）、中「面」（正面、紙背、莫比烏斯環）、
// 右「體」（三維的胞與四維輪著）；每格各自換幕、錯開時間，換幕時淡出淡入。
// 切割線是兩道手寫的墨線：起始頁一露出來就從上往下寫出來，之後緩緩蜿蜒、粗細起伏、帶飛白與墨暈；旁邊那格換幕時墨一脹、一道波沿線傳下去、濺幾點墨，偶爾有墨順著往下流。
// 全在 Game.sandbox() 裡跑：不寫存檔、最遠、成就、難度、視角，不出聲；無敵、入門難度（不碰十三筆的教學）、沒有教程。
// 只在起始頁露著時跑（開局、回到遊戲就停）；窄螢幕（手機上面板蓋滿畫面）與「少動」不跑。
(function () {
  'use strict';
  const U = window.U, R = window.R;
  const LANES = [
    { start: 0, ph: 0, scenes: [{ dim: 1, page: 0, t: 18 }, { dim: 1, page: 1, t: 18 }, { dim: 1, page: 2, t: 18 }] },
    { start: 6, ph: 2, scenes: [{ dim: 2, page: 0, t: 18 }, { dim: 2, page: 1, t: 18 }, { dim: 2, page: 2, t: 20 }] },
    { start: 12, ph: 4, scenes: [{ dim: 3, page: 5, t: 18 }, { dim: 3, page: 1, t: 18 }, { dim: 4, page: 1, t: 18 }, { dim: 3, page: 7, t: 20 }] },
  ];
  const ALPHA = 0.26;   // 戰鬥畫面多淡
  const LINE_A = 0.5;   // 切割線多濃（比畫面濃一點，看得出是三格）
  const FADE = 0.8;     // 換幕時淡出淡入各幾息
  const GAP = 0.32;     // 機器人每筆隔幾息（像人寫的速度）
  const INK = '28,26,23', CINNABAR = '180,57,42', PAPER = '239,229,207';

  // 一格的 Renderer：一倍解析度，畫在自己那張畫布上；紙照高度縮放，紙的中心對準這一格的焦點（box.cx）
  class Back extends window.Renderer {
    constructor(lane) { Back.next = lane; super(document.createElement('canvas')); this.lane = lane; }
    get bare() { return true; }   // 不畫角上的小地圖、展開圖、環
    resize() {
      const b = (this.lane || Back.next).box || { w: 300, h: 300, cx: 150 };
      this.dpr = 1; this.w = b.w; this.h = b.h; this.cv.width = b.w; this.cv.height = b.h;
      this.pattern = null; this.layout();
    }
    layout() {
      const b = (this.lane || Back.next).box || { w: 300, h: 300, cx: 150 };
      this.T = Math.max(14, this.h / R.H * 0.78); this.ox = b.cx - R.W / 2 * this.T; this.oy = (this.h - R.H * this.T) / 2;
    }
  }

  const A = { lanes: null, cv: null, ctx: null, box: null, on: false, errs: 0, T: 0, n: 0, W: 0, H: 0, sl: 0, div: [], divs: [], pl: 0, pr: 0 };
  const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  A.allowed = () => A.errs < 3 && window.innerWidth > 720 && !still();
  A.LANES = LANES; A.FADE = FADE;

  function setup() {
    A.cv = document.getElementById('attract'); A.box = document.getElementById('start');
    if (!A.cv || !window.Game) return false;
    A.ctx = A.cv.getContext('2d');
    A.lanes = LANES.map((d, k) => {
      const L = { k, d, i: -1, t: 0, len: 1, ph: d.ph, strokes: 0, B: { plan: [], wait: 0 }, box: null };
      L.g = new Game(); L.g.on('stroke', () => { L.strokes++; });
      return L;
    });
    A.divs = [0, 1].map(k => ({ k, seed: 41 + k * 17, pulse: 0, drops: [], dropT: 1 + k }));
    layout();
    A.lanes.forEach(L => { L.r = new Back(L); });
    return true;
  }
  // 量版面：三等份、兩道切割線（上端往右、下端往左斜一點）；左右兩格的焦點對準面板外露出來的那一段
  function layout() {
    const W = window.innerWidth, H = window.innerHeight, pn = document.querySelector('#start .panel');
    const pr = pn ? pn.getBoundingClientRect() : { left: W / 2, right: W / 2 };
    A.W = W; A.H = H; A.sl = Math.round(W * 0.025); A.div = [W / 3, 2 * W / 3]; A.pl = pr.left; A.pr = pr.right;
    A.cv.width = W; A.cv.height = H; A.cv.style.width = W + 'px'; A.cv.style.height = H + 'px';
    A.lanes.forEach((L, i) => {
      const a = i === 0 ? 0 : A.div[i - 1] - A.sl - 4, b = i === 2 ? W : A.div[i] + A.sl + 4, x = Math.floor(a), w = Math.ceil(b - a);
      let cx = (a + b) / 2;
      if (i === 0 && pr.left > 140) cx = Math.min(cx, pr.left / 2);
      if (i === 2 && W - pr.right > 140) cx = Math.max(cx, (pr.right + W) / 2);
      L.box = { x, w, h: H, cx: cx - x };
      if (L.r) L.r.resize();
    });
  }
  // 第 k 道切割線在高度 y 的 x
  const divX = (k, y) => A.div[k] + A.sl * (0.5 - y / A.H);

  // 一格換到第 i 幕：開一局新的，跳到那一章那一關
  A.scene = function (L, i, first) {
    const g = L.g, s = L.d.scenes[i];
    L.i = i; L.t = 0; L.len = s.t + (first ? L.d.start : 0); L.B = { plan: [], wait: 0 }; L.r.orbit = null; L.r.vcam = null;
    Game.sandbox(() => {
      g.newRun('easy', { prologue: false, tutorial: false });
      g.run.god = true; g.view = 0; g.tutor = null;
      if (s.dim !== 1 || s.page) g.enterDim(s.dim, { page: s.page, tutorial: false });
    });
  };
  function next(L) {
    A.scene(L, (L.i + 1) % L.d.scenes.length);
    for (const D of A.divs) if (D.k === L.k || D.k === L.k - 1) { D.pulse = 1; D.wave = -0.1; for (let n = 0; n < 3; n++) drop(D, true); }   // 旁邊那格換幕：墨一脹、一道波沿線傳下去、濺幾點
  }
  // 一格往前走 dt 息（在 sandbox 裡），再畫到它自己的畫布上
  A.step = function (L, dt) {
    const g = L.g;
    L.t += dt;
    if (L.t >= L.len) { next(L); return; }
    if (g.state === 'ascend' || g.state === 'win' || g.state === 'dead') L.len = Math.min(L.len, L.t + FADE);   // 這一章寫完了：這一幕到頭
    g.paused = false;
    Game.sandbox(() => {
      if (g.state === 'reward') g.choose(0);   // 三選一：挑第一張
      g.update(dt);
      L.B.wait -= dt;
      if (g.state === 'play') { if (g.dim === 1) bot1(g, L.B); else if (g.dim === 2) bot2(g, L.B); else bot3(g, L.B); }
    });
    // 三維、四維：鏡頭慢慢左右擺、俯仰一點，看得出是個空間
    if (g.dim >= 3 && g.space && g.state === 'play') SPACE.orbitTo(L.r, g, 0.34 * Math.sin(L.t * 0.24 + L.ph), 0.1 + 0.08 * Math.sin(L.t * 0.17 + L.ph));
    L.r.draw(g);
  };
  const fadeOf = (L) => U.clamp(L.t / FADE, 0, 1) * U.clamp((L.len - L.t) / FADE, 0, 1);
  A.fadeOf = fadeOf;

  // ---------- 畫：三格、兩道切割線、濺墨、每格上頭一行字 ----------
  function paint(dt) {
    const c = A.ctx, W = A.W, H = A.H;
    c.clearRect(0, 0, W, H);
    A.lanes.forEach((L, i) => {
      const xl = (y) => (i === 0 ? 0 : divX(i - 1, y)), xr = (y) => (i === 2 ? W : divX(i, y));
      c.save(); c.beginPath(); c.moveTo(xl(0), 0); c.lineTo(xr(0), 0); c.lineTo(xr(H), H); c.lineTo(xl(H), H); c.closePath(); c.clip();
      c.globalAlpha = ALPHA * fadeOf(L); c.drawImage(L.r.cv, L.box.x, 0);
      c.restore();
      label(c, L);
    });
    for (const D of A.divs) divider(c, D, dt);
  }
  // 每格上頭寫它是哪一維（面板上面露出來的那一條），換幕時跟著淡
  function label(c, L) {
    const g = L.g; if (!g.run) return;
    const d = R.DIMS[g.dim], s = EN.tr(d.name + ' · ' + d.place, d.en.replace(/ \(prototype\)/, ''), d.ja.replace(/（試作）/, ''));
    const x = L.box.x + L.box.cx, y = Math.max(26, Math.min(44, A.H * 0.05)), a = 0.42 * fadeOf(L);
    if (a <= 0.01) return;
    c.save(); c.font = '18px "LXGW WenKai TC", "Noto Serif TC", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(' + INK + ',' + a + ')'; c.fillText(window.I18N ? I18N.t(s) : s, x, y);
    c.restore();
  }
  // 切割線：一道手寫的墨線。從上往下寫出來；中線緩緩蜿蜒（兩道慢慢挪動的波），粗細有提按（起筆頓、中段起伏、收筆收細），
  // 後半段帶飛白，外面一圈淡淡的墨暈；旁邊那格換幕時墨一脹，並有一道波從上往下沿線傳過去
  function divider(c, D, dt) {
    const H = A.H, k = D.k, T = A.T;
    const wr = U.clamp((T - 0.3 - k * 0.35) / 1.1, 0, 1), prog = 1 - Math.pow(1 - wr, 3);
    if (prog <= 0) return;
    D.wave = D.wave === undefined ? 9 : D.wave + dt / 0.9;   // 換幕的那道波走到哪（0 上、1 下）
    const y0 = -H * 0.02, y1 = H * 1.02, N = 72, w0 = Math.max(9, A.W * 0.0085) * (1 + 0.3 * D.pulse * D.pulse);
    const cen = [], wid = [];
    for (let n = 0; n <= N; n++) {
      const u = n / N; if (u > prog) break;
      const y = y0 + (y1 - y0) * u;
      const bump = Math.exp(-Math.pow(u - D.wave, 2) / 0.004) * 14 * (k ? -1 : 1);
      const x = divX(k, y) + 6 * Math.sin(u * 7.8 + T * 0.55 + k * 2.3) + 2.6 * Math.sin(u * 19 - T * 0.9 + k) + bump;
      const press = 1 + 0.16 * Math.sin(u * 23 + D.seed) + 0.1 * Math.sin(u * 61 + D.seed * 2) + 0.08 * Math.sin(T * 0.8 + u * 9);
      const head = u < 0.05 ? 1 + 0.5 * (1 - u / 0.05) : 1, tail = u > 0.8 ? 1 - 0.4 * (u - 0.8) / 0.2 : 1;
      cen.push([x, y]); wid.push(w0 * press * head * tail);
    }
    if (cen.length < 2) return;
    const ribbon = (scale) => {
      const Lp = [], Rp = [];
      for (let n = 0; n < cen.length; n++) {
        const a = cen[Math.max(0, n - 1)], b = cen[Math.min(cen.length - 1, n + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l, h = wid[n] * scale / 2;
        Lp.push([cen[n][0] + nx * h, cen[n][1] + ny * h]); Rp.push([cen[n][0] - nx * h, cen[n][1] - ny * h]);
      }
      c.beginPath(); c.moveTo(Lp[0][0], Lp[0][1]);
      for (const q of Lp) c.lineTo(q[0], q[1]);
      const e = cen[cen.length - 1]; c.quadraticCurveTo(e[0] + (e[0] - cen[cen.length - 2][0]) * 2, e[1] + 4, Rp[Rp.length - 1][0], Rp[Rp.length - 1][1]);   // 筆尖圓收
      for (let n = Rp.length - 1; n >= 0; n--) c.lineTo(Rp[n][0], Rp[n][1]);
      c.closePath();
    };
    c.fillStyle = 'rgba(' + INK + ',' + (0.05 + 0.06 * D.pulse) + ')'; ribbon(2.2); c.fill();   // 墨暈
    c.fillStyle = 'rgba(' + INK + ',' + LINE_A + ')'; ribbon(1); c.fill();
    // 飛白：後半段幾道斷斷續續的紙色細絲
    c.strokeStyle = 'rgba(' + PAPER + ',0.75)'; c.lineCap = 'round';
    for (const off of [-0.22, 0.12, 0.3]) {
      c.lineWidth = Math.max(0.8, w0 * 0.07); c.beginPath(); let pen = false;
      for (let n = Math.floor(cen.length * 0.5); n < cen.length; n++) {
        const u = n / N, on = Math.sin(u * 90 + off * 40 + D.seed) > -0.2 && u > 0.55;
        const a = cen[Math.max(0, n - 1)], b = cen[Math.min(cen.length - 1, n + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const x = cen[n][0] - (b[1] - a[1]) / l * wid[n] * off, y = cen[n][1] + (b[0] - a[0]) / l * wid[n] * off;
        if (on) { if (pen) c.lineTo(x, y); else { c.moveTo(x, y); pen = true; } } else pen = false;
      }
      c.stroke();
    }
    D.pulse = Math.max(0, D.pulse - dt * 1.2);
    if (prog >= 1) { D.dropT -= dt; if (D.dropT <= 0) { drop(D, false); D.dropT = U.rand(1.4, 3.2); } }
    // 濺墨與流下來的墨
    D.drops = D.drops.filter(p => (p.t += dt) < p.life);
    for (const p of D.drops) {
      const a = p.a * U.clamp((p.life - p.t) / 1.2, 0, 1), y = p.y, x = divX(k, y) + p.dx;
      if (p.drip) {   // 順著往下流：一道越拉越長的墨，底下一顆墨珠
        const len = p.len * (1 - Math.pow(1 - U.clamp(p.t / 2.2, 0, 1), 2));
        c.strokeStyle = 'rgba(' + INK + ',' + a + ')'; c.lineCap = 'round'; c.lineWidth = p.r;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 1.5, y + len * 0.5, x + 0.8, y + len); c.stroke();
        c.fillStyle = 'rgba(' + INK + ',' + a + ')'; c.beginPath(); c.arc(x + 0.8, y + len, p.r * 1.1, 0, Math.PI * 2); c.fill();
      } else {   // 一點墨：先彈開、再定住，旁邊幾顆小的
        const s = Math.min(1, p.t / 0.18), r = p.r * (s < 1 ? 0.3 + 0.9 * s : 1);
        c.fillStyle = 'rgba(' + (p.red ? CINNABAR : INK) + ',' + a + ')'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        for (const q of p.sat) { c.beginPath(); c.arc(x + q[0] * s, y + q[1] * s, q[2], 0, Math.PI * 2); c.fill(); }
      }
    }
  }
  // 濺一點墨（burst：換幕時濺在面板上下露出來的那一段）；三成是順著往下流的墨
  function drop(D, burst) {
    const H = A.H, top = Math.max(40, Math.min(120, H * 0.16));
    const y = burst || Math.random() < 0.7 ? (Math.random() < 0.5 ? U.rand(10, top) : U.rand(H - top, H - 10)) : U.rand(10, H - 10);
    if (!burst && Math.random() < 0.35) { D.drops.push({ drip: true, y, dx: U.rand(-2, 2), r: U.rand(2.2, 3.4), len: U.rand(30, 90), a: 0.5, t: 0, life: U.rand(4.5, 6.5) }); return; }
    const side = Math.random() < 0.5 ? -1 : 1, r = U.rand(2, burst ? 6.5 : 5);
    const sat = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, () => [side * U.rand(4, 16), U.rand(-10, 10), U.rand(0.8, 1.8)]);
    D.drops.push({ y, dx: side * U.rand(12, 40), r, sat, a: U.rand(0.38, 0.6), red: Math.random() < 0.14, t: 0, life: U.rand(3.5, 6) });
  }

  // 主迴圈每一幀叫它（ui.js 的 frame）：show＝起始頁露著
  A.frame = function (dt, show) {
    const want = show && A.allowed();
    if (!want) { if (A.on) { A.on = false; A.cv.classList.remove('on'); A.box.classList.remove('attract'); } return false; }
    if (!A.lanes && !setup()) return false;
    if (!A.on) {
      A.on = true; A.box.classList.add('attract'); A.cv.classList.add('on'); A.T = 0; layout();
      A.lanes.forEach(L => A.scene(L, (L.i + 1) % L.d.scenes.length, L.i < 0));
      A.divs.forEach(D => { D.drops = []; D.pulse = 0; });
    }
    try {
      A.T += dt;
      if (A.W !== window.innerWidth || A.H !== window.innerHeight || (++A.n % 30 === 0 && panelMoved())) layout();
      for (const L of A.lanes) A.step(L, dt);
      paint(dt);
    } catch (e) { if (A.errs++ < 3) console.error(e); }
    return A.on;
  };
  function panelMoved() { const pn = document.querySelector('#start .panel'); if (!pn) return false; const r = pn.getBoundingClientRect(); return Math.abs(r.left - A.pl) > 2 || Math.abs(r.right - A.pr) > 2; }

  // ---------- 機器人（scripts/autoplay.mjs 的打法，不寫錯） ----------
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function write(g, B, code) { g.stroke(code); B.wait = GAP * U.rand(0.8, 1.25); }
  function keys(g, dx, dy) {
    ['KeyA', 'KeyD', 'KeyW', 'KeyS'].forEach(k => g.keys.delete(k));
    if (dx > 0.3) g.keys.add('KeyD'); else if (dx < -0.3) g.keys.add('KeyA');
    if (dy > 0.3) g.keys.add('KeyS'); else if (dy < -0.3) g.keys.add('KeyW');
  }
  function hits(g, code) {
    const p = g.p, s = R.STROKES[code]; let n = 0;
    const pts = s.dot ? null : ZHAN_INPUT.strokePts(code, p.x, p.y, g.strokeLen(code));
    for (const e of g.hostiles()) {
      if (e.spawnT > 0) continue;
      if (s.dot) { if (near(e, { x: p.x + p.fx * s.reach, y: p.y + p.fy * s.reach }) <= s.r + e.r) n++; }
      else if (ZHAN_INPUT.polyDist(e.x, e.y, pts) <= R.STROKE_W / 2 + e.r) n++;
    }
    return n;
  }
  // 一維：面向較近的那一邊，照最前面那個字的筆順寫
  function bot1(g, B) {
    const p = g.p, L = g.line, t = [LINE.front(g, -1), LINE.front(g, 1)].filter(Boolean).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (!t) return;
    if (Math.sign(t.x - p.x) !== L.face && !L.k) LINE.turn(g, Math.sign(t.x - p.x));
    if (B.wait > 0 || L.stall > 0 || p.strokeCd > 0 || !L.target) return;
    write(g, B, L.target.seq[L.k]);
  }
  // 二維：靠近最近的敵；眼前有錯字就寫它的字，一群圍上來寫大，否則挑打得到最多敵的那一筆，都打不到就隨手寫一筆
  function bot2(g, B) {
    const p = g.p, foes = g.hostiles().filter(e => e.spawnT <= 0);
    let dx = 0, dy = 0, nearest = null, nd = 1e9;
    for (const e of foes) { const d = near(p, e); if (d < nd) { nd = d; nearest = e; } }
    if (nearest) {
      const ux = (nearest.x - p.x) / (nd || 1), uy = (nearest.y - p.y) / (nd || 1), want = nearest.d.dim === 3 ? 2.6 : 1.4;
      if (nd < want - 0.5) { dx -= ux; dy -= uy; } else if (nd > want + 1.2) { dx += ux; dy += uy; }
    }
    if (!g.mob) { if (p.x < 1.5) dx += 0.8; if (p.x > R.W - 1.5) dx -= 0.8; }
    if (p.y < 1.5) dy += 0.8; if (p.y > R.H - 1.5) dy -= 0.8;
    keys(g, dx, dy);
    if (B.wait > 0 || p.strokeCd > 0) return;
    if (B.plan.length) { write(g, B, B.plan.shift()); return; }
    const wrong = foes.filter(e => e.d.dim === 2 && R.SEQ[e.t] && near(e, p) <= 7).sort((a, b) => near(a, p) - near(b, p))[0];
    if (wrong && !g.buf.length) { B.plan = R.SEQ[wrong.t].split(''); write(g, B, B.plan.shift()); return; }
    const seq = R.SEQ['大'];
    if (foes.filter(e => near(e, p) < 3.4).length >= 3 && p.ink >= R.cost(seq, g.boon('心正')) + 16 && g.uses('大') >= 1 && !g.buf.length) { B.plan = seq.split(''); write(g, B, B.plan.shift()); return; }
    let best = null, bs = 0;
    for (const c of ['H', 'S', 'P', 'N', 'D', 'Z', 'W']) { const s = hits(g, c); if (s > bs) { bs = s; best = c; } }
    if (best) { g.stroke(best); B.wait = GAP * 0.6; }
    else if (foes.length && nd < 6) { g.stroke(['H', 'S', 'P', 'N'][Math.floor(Math.random() * 4)]); B.wait = GAP * 2; }
  }
  // 三維、四維：靠近墨點與露出來的塗、對齊深度（四維另對齊 w）用筆打；遠處的敵寫它身上的字
  function bot3(g, B) {
    const p = g.p, sp = g.space, hy = g.dim === 4;
    const live = g.foes.filter(e => e.live && e.spawnT <= 0 && !e.doomed);
    const melee = live.filter(e => e.kind === 'dot' || (e.kind === 'boss' && !e.shields.length)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z))[0];
    let dx = 0, dy = 0, dz = 0, dw = 0;
    if (melee) { dz = U.clamp(melee.z - p.z, -1, 1); if (hy) dw = U.clamp((melee.w || 0) - p.w, -1, 1); const d = Math.hypot(melee.x - p.x, melee.y - p.y); if (d > 1.6) { dx += (melee.x - p.x) / d; dy += (melee.y - p.y) / d; } }
    else if (!SPACE.targets(g).length && live.some(e => !SPACE.seen(g, e))) dz = 1;
    for (const e of live) if (e.kind === 'float' && Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < 2.2) dz -= 1;
    if (sp.def.walls && Math.abs(dz) > 0.3) for (const w of sp.def.walls) if ((w.z - p.z) * dz > 0 && Math.abs(w.z - p.z) < 1.5 && !SPACE.inHole(p, w.hole)) { dx = U.clamp((w.hole[0] + w.hole[2]) / 2 - p.x, -1, 1) * 2; dy = U.clamp((w.hole[1] + w.hole[3]) / 2 - p.y, -1, 1) * 2; }
    keys(g, dx, dy);
    ['Space', 'KeyB', 'KeyY', 'KeyU'].forEach(k => g.keys.delete(k));
    if (hy && Math.abs(dw) > 0.4) g.keys.add(dw > 0 ? 'KeyU' : 'KeyY');
    if (dz > 0.3) g.keys.add('Space'); else if (dz < -0.3) g.keys.add('KeyB');
    if (B.wait > 0 || p.strokeCd > 0) return;
    if (B.plan.length) { write(g, B, B.plan.shift()); return; }
    const hit = () => { g.stroke(['H', 'S', 'Z', 'W'][Math.floor(Math.random() * 4)]); B.wait = GAP * 0.6; };
    if (g.boss && !g.boss.shields.length && SPACE.hittable(g, g.boss)) { hit(); return; }
    const ts = SPACE.targets(g).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z));
    if (ts.length && !g.buf.length) { B.plan = ts[0].seq.split(''); write(g, B, B.plan.shift()); return; }
    if (live.some(e => SPACE.hittable(g, e))) hit();
  }

  window.ATTRACT = A;
})();
