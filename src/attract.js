// attract.js —— 主頁背景：三份實機示範（v0.11.3；v0.11.4 改成由中心切三個 120° 的扇形、慢慢順時鐘轉；v0.11.5 切割線照草圖彎成漩渦、六十息一圈）
// 使用者：「主頁的背景可以增加一個循環的實機動畫，要淡一點」，接著「畫面切成三等份，切割線做得生動一些，三個畫面分別演示不同維度的戰鬥場景」，
// 再補一句：「三等份是由中心點向外切成三個區域，每邊 120 度，這個切割還隨著時間慢慢順時鐘方向轉動，每個份裡面內容不變」；
// v0.11.5 使用者手畫一張草圖（三道線從中心出去、各自往順時鐘方向彎到畫面邊，像風車）：「我想改成這樣的」「而且正好 60 秒轉一圈」。
// 不是錄影，是遊戲自己在跑：三局 Game、三個 Renderer（各畫在自己那張看不見、跟畫面一樣大的畫布上），機器人照筆順對打（打法同 scripts/autoplay.mjs），
// 再淡淡地貼進 #attract 的三份。三份是「線」（一維三段輪著）、「面」（正面、紙背、莫比烏斯環）、「體」（三維的胞與四維輪著）；
// 照逆時鐘排、整個順時鐘轉，所以畫面上同一處先後經過的是線、面、體——由線及面、由面及體。每份各自換幕、錯開時間，換幕時淡出淡入。
// 字永遠正著：轉的是切割，不是畫面；每份的紙心跟著扇形露在面板外的那一塊（的重心）慢慢挪。
// 切割線是三道從中心往外、照漩渦（阿基米德螺線）順時鐘彎出去的手寫墨線：起始頁一露出來就由中心往外寫出來，之後緩緩蜿蜒、粗細起伏、帶飛白與墨暈；旁邊那份換幕時墨一脹、一道波沿線往外傳、
// 濺幾點墨，偶爾有墨順著往下流（濺在紙上的墨留在原地，線轉走了它還在、慢慢淡掉）。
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
  // 戰鬥畫面多淡在 style.css（#attract.on 的 opacity，0.26）
  const LINE_A = 0.5;   // 切割線多濃（畫在另一張畫布 #attract-ink 上，比畫面濃一點，看得出是三份）
  const FADE = 0.8;     // 換幕時淡出淡入各幾息
  const GAP = 0.32;     // 機器人每筆隔幾息（像人寫的速度）
  const SPIN = 60;      // 轉一圈幾息（順時鐘；v0.11.5 使用者定：正好六十息一圈，一息六度）
  const TWIST = 0.6;    // 切割線往外走時順時鐘彎多少：離中心每一個畫面高，角度多偏 0.6 弧度（約 34°）——照使用者手畫的草圖（v0.11.5）
  const ROT0 = Math.PI; // 一開始「線」那一份朝左，「面」在右下、「體」在右上
  const PIX = 2.4e6;    // 一張畫布最多幾個像素（4K 螢幕降解析度畫，免得四張畫布吃太多記憶體）
  const STEP = 1 / 40;  // 戰鬥畫面多久換一張（60 Hz 的螢幕上是每兩幀一張；墨線照樣每幀畫）
  const TAU = Math.PI * 2, SIXTH = TAU / 6, THIRD = TAU / 3;
  const INK = '28,26,23', CINNABAR = '180,57,42', PAPER = '239,229,207';

  // 一份的 Renderer：畫在自己那張看不見、跟畫面一樣大的畫布上（太大就降解析度）；紙照高度縮放，紙心對準這一份的焦點。
  // 只畫這一份的外接長方形、扣掉面板那一塊（幾個長方形的裁切最省；扇形的斜邊留到貼上 #attract 時才裁）
  class Back extends window.Renderer {
    constructor(lane) { super(document.createElement('canvas')); this.lane = lane; }
    get bare() { return true; }   // 不畫角上的小地圖、展開圖、環
    resize() {
      const k = A.k || 1;
      this.dpr = k; this.w = A.W || 300; this.h = A.H || 300; this.cv.width = Math.max(1, Math.round(this.w * k)); this.cv.height = Math.max(1, Math.round(this.h * k));
      this.pattern = null; this.layout();
    }
    layout() { this.T = Math.max(14, this.h / R.H * 0.78); this.focus(this.fx === undefined ? this.w / 2 : this.fx, this.fy === undefined ? this.h / 2 : this.fy); }
    focus(x, y) { this.fx = x; this.fy = y; this.ox = x - R.W / 2 * this.T; this.oy = y - R.H / 2 * this.T; }
    draw(g) {
      const c = this.ctx, L = this.lane;
      c.save(); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (L && L.rects) { c.beginPath(); for (const q of L.rects) c.rect(q[0], q[1], q[2] - q[0], q[3] - q[1]); c.clip(); }
      super.draw(g);
      c.restore();
    }
  }

  const A = { lanes: null, cv: null, ctx: null, ink: null, ictx: null, box: null, on: false, errs: 0, T: 0, acc: 0, n: 0, W: 0, H: 0, cx: 0, cy: 0, k: 1, rot: ROT0, pn: null, divs: [] };
  const still = () => (window.MOTION ? MOTION.less() : !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches));   // v0.13.24 照暫停面板「畫面動態」
  A.allowed = () => A.errs < 3 && ROT.W() > 720 && !still() && !(window.TOUCH && TOUCH.on && Math.min(ROT.W(), ROT.H()) < 500);   // v0.13：手機橫過來也寬過 720，但三局示範太吃電，不跑（平板照跑）
  A.LANES = LANES; A.FADE = FADE; A.SPIN = SPIN;

  function setup() {
    A.cv = document.getElementById('attract'); A.ink = document.getElementById('attract-ink'); A.box = document.getElementById('start');
    if (!A.cv || !A.ink || !window.Game) return false;
    A.ctx = A.cv.getContext('2d'); A.ictx = A.ink.getContext('2d');
    A.lanes = LANES.map((d, k) => {
      const L = { k, d, i: -1, t: 0, len: 1, ph: d.ph, strokes: 0, B: { plan: [], wait: 0 }, a: 0 };
      L.g = new Game(); L.g.on('stroke', () => { L.strokes++; });
      return L;
    });
    A.divs = [0, 1, 2].map(k => ({ k, seed: 41 + k * 17, pulse: 0, drops: [], dropT: 1 + k * 0.8 }));
    layout();
    A.lanes.forEach(L => { L.r = new Back(L); });
    geom(0);
    return true;
  }
  // 量版面：畫面中心、面板佔的那一塊、畫布大小
  function layout() {
    const W = ROT.W(), H = ROT.H(), pn = cover();
    const b = pn ? ROT.rect(pn) : { left: W / 2, right: W / 2, top: H / 2, bottom: H / 2 };
    // v0.13.12 起始頁照《墨畫蒼生》：左邊一層紙寫字（#st-cover 是紙不透的那一塊），示範只露在右邊；漩渦的中心挪到露出來那一塊的正中
    const side = pn && b.left <= 1 && b.right < W - 40;
    A.W = W; A.H = H; A.cx = side ? (b.right + W) / 2 : W / 2; A.cy = H / 2; A.k = Math.min(1, Math.sqrt(PIX / (W * H)));
    A.pn = { l: b.left, t: b.top, r: b.right, b: b.bottom };
    for (const cv of [A.cv, A.ink]) { cv.width = Math.round(W * A.k); cv.height = Math.round(H * A.k); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    A.lanes.forEach(L => { L.fx = undefined; if (L.r) L.r.resize(); });
  }
  // 第 k 份的中線朝哪（照逆時鐘排：線、面、體），第 k 道切割線朝哪（夾在第 k 份與第 k + 1 份之間）
  const laneAngle = (k) => A.rot - k * THIRD;
  const divAngle = (k) => A.rot - SIXTH - k * THIRD;
  A.laneAngle = laneAngle; A.divAngle = divAngle;
  // 漩渦：從中心朝 a 出發的線，離中心 r 時角度多偏 twistAt(r)（順時鐘，阿基米德螺線）。三道線與三份的中線都照同一個偏法，
  // 所以每一圈半徑上三份仍各佔 120°，三份一樣大
  const twistAt = (r) => TWIST * r / (A.H || 1);
  const armPt = (a, r) => { const t = a + twistAt(r); return [A.cx + Math.cos(t) * r, A.cy + Math.sin(t) * r]; };
  // 線上離中心 r 那一點的走向（單位向量）與法向
  const armDir = (a, r) => { const p = armPt(a, Math.max(0, r - 1)), q = armPt(a, r + 1), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  // 沿著漩渦線往外走，走多遠就出了 inside 圈的範圍（每次六點，再對半找兩回）
  function armTo(a, inside) {
    const max = Math.hypot(A.W, A.H); let r = 0;
    while (r < max) { const q = armPt(a, r + 6); if (!inside(q[0], q[1])) break; r += 6; }
    let lo = r, hi = r + 6;
    for (let i = 0; i < 3; i++) { const m = (lo + hi) / 2, q = armPt(a, m); if (inside(q[0], q[1])) lo = m; else hi = m; }
    return lo;
  }
  const onScreen = (m) => (x, y) => x >= -m && x <= A.W + m && y >= -m && y <= A.H + m;
  const inPanel = (x, y) => { const P = A.pn; return P && x > P.l && x < P.r && y > P.t && y < P.b; };
  const wrapA = (d) => { d %= TAU; if (d > Math.PI) d -= TAU; if (d <= -Math.PI) d += TAU; return d; };
  A.inLane = (k, x, y) => Math.abs(wrapA(Math.atan2(y - A.cy, x - A.cx) - twistAt(Math.hypot(x - A.cx, y - A.cy)) - laneAngle(k))) <= SIXTH + 1e-6;
  A.armPt = armPt; A.TWIST = TWIST;
  // 一份的範圍：沿一邊的漩渦線走出去、在畫面外繞一段弧、再沿另一邊的線走回中心（畫面外的部分畫布自己會切掉）
  function lanePoly(a) {
    const R = Math.hypot(A.W, A.H) / 2 + 40, N = 40, M = 16, pts = [];
    for (let i = 0; i <= N; i++) pts.push(armPt(a - SIXTH, R * i / N));
    for (let i = 1; i < M; i++) { const t = a - SIXTH + THIRD * i / M + twistAt(R); pts.push([A.cx + Math.cos(t) * R, A.cy + Math.sin(t) * R]); }
    for (let i = N; i >= 0; i--) pts.push(armPt(a + SIXTH, R * i / N));
    return pts;
  }
  // 一個長方形扣掉面板（面板是不透明的紙，底下不必畫）：剩上、下、左、右至多四塊
  function cutPanel(b) {
    const P = A.pn, [x0, y0, x1, y1] = b; if (!P) return [b];
    const px0 = Math.ceil(P.l) + 3, py0 = Math.ceil(P.t) + 3, px1 = Math.floor(P.r) - 3, py1 = Math.floor(P.b) - 3;
    if (px1 - px0 < 8 || py1 - py0 < 8 || px0 >= x1 || px1 <= x0 || py0 >= y1 || py1 <= y0) return [b];
    const ya = Math.max(y0, py0), yb = Math.min(y1, py1), out = [];
    if (py0 > y0) out.push([x0, y0, x1, py0]);
    if (py1 < y1) out.push([x0, py1, x1, y1]);
    if (px0 > x0) out.push([x0, ya, px0, yb]);
    if (px1 < x1) out.push([px1, ya, x1, yb]);
    return out.filter(q => q[2] > q[0] && q[3] > q[1]);
  }
  A.cutPanel = cutPanel;
  // 裁成第 L 份
  function clipLane(c, L) { const P = L.poly; c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]); c.closePath(); c.clip(); }
  // 這一份露在面板外的那一塊的重心；漩渦形的一份不一定是凸的，重心落到別份去時，改取這一份裡離重心最近的點；
  // 整份都被面板蓋住就取中線出畫面前一點
  function focusOf(L) {
    const NX = 32, NY = 18, pts = []; let sx = 0, sy = 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = (i + 0.5) / NX * A.W, y = (j + 0.5) / NY * A.H;
      if (inPanel(x, y) || !A.inLane(L.k, x, y)) continue;
      sx += x; sy += y; pts.push([x, y]);
    }
    if (pts.length) {
      const c = [sx / pts.length, sy / pts.length];
      if (A.inLane(L.k, c[0], c[1])) return c;
      let best = pts[0], bd = 1e18;
      for (const q of pts) { const d = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2; if (d < bd) { bd = d; best = q; } }
      return best;
    }
    return armPt(L.a, armTo(L.a, onScreen(0)) * 0.85);
  }
  // 每一幀：轉多少、每份朝哪、紙心挪到哪（挪得慢一點，免得重心一跳一跳）
  function geom(dt) {
    A.rot = ROT0 + A.T / SPIN * TAU;
    for (const L of A.lanes) {
      L.a = laneAngle(L.k); L.poly = lanePoly(L.a);
      const xs = L.poly.map(q => q[0]), ys = L.poly.map(q => q[1]);
      L.bb = [Math.max(0, Math.floor(Math.min(...xs)) - 2), Math.max(0, Math.floor(Math.min(...ys)) - 2), Math.min(A.W, Math.ceil(Math.max(...xs)) + 2), Math.min(A.H, Math.ceil(Math.max(...ys)) + 2)];
      L.rects = cutPanel(L.bb);
      const [tx, ty] = focusOf(L);
      if (L.fx === undefined || !(dt > 0)) { L.fx = tx; L.fy = ty; }
      else { const q = Math.min(1, dt * 2.5); L.fx += (tx - L.fx) * q; L.fy += (ty - L.fy) * q; }
      if (L.r) L.r.focus(L.fx, L.fy);
    }
  }

  // 一份換到第 i 幕：開一局新的，跳到那一章那一關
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
    for (const D of A.divs) if (D.k === L.k || D.k === (L.k + 2) % 3) { D.pulse = 1; D.wave = -0.1; for (let n = 0; n < 3; n++) drop(D, true); }   // 夾著這一份的兩道線：墨一脹、一道波沿線往外傳、濺幾點
  }
  // 一份往前走 dt 息（在 sandbox 裡），再畫到它自己的畫布上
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

  // ---------- 畫 ----------
  // 三份的戰鬥畫面貼進 #attract：各裁成自己的扇形，換幕時跟著淡（整張的濃淡在 style.css）
  function compose() {
    const c = A.ctx;
    c.setTransform(A.k, 0, 0, A.k, 0, 0); c.clearRect(0, 0, A.W, A.H);
    for (const L of A.lanes) {
      const f = fadeOf(L); if (f <= 0.002) continue;
      c.save(); clipLane(c, L); c.globalAlpha = f; c.drawImage(L.r.cv, 0, 0, A.W, A.H); c.restore();
    }
  }
  // #attract-ink：三道切割線、濺墨、每份一行字
  function paint(dt) {
    const c = A.ictx;
    c.setTransform(A.k, 0, 0, A.k, 0, 0); c.clearRect(0, 0, A.W, A.H);
    for (const L of A.lanes) label(c, L);
    for (const D of A.divs) divider(c, D, dt);
  }
  // 每份寫它是哪一維：寫在這一份的中線（也照漩渦彎）上、靠畫面邊的地方，跟著轉；字是正的，換幕時跟著淡
  function label(c, L) {
    const g = L.g; if (!g.run) return;
    const [x, y] = armPt(L.a, armTo(L.a, (px, py) => px >= 70 && px <= A.W - 70 && py >= 30 && py <= A.H - 30)), a = 0.42 * fadeOf(L);
    if (a <= 0.01 || inPanel(x, y)) return;
    const d = R.DIMS[g.dim], s = EN.tr(d.name + ' · ' + d.place, d.en.replace(/ \(prototype\)/, ''), d.ja.replace(/（試作）/, ''), d.vi.replace(/ \(bản thử\)/, ''));
    c.save(); c.font = '18px "LXGW WenKai TC", "Noto Serif TC", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(' + INK + ',' + a + ')'; c.fillText(window.I18N ? I18N.t(s) : s, x, y);
    c.restore();
  }
  // 切割線：從中心往外、照漩渦順時鐘彎出去的一道手寫墨線。由中心往外寫出來；中線緩緩蜿蜒（兩道慢慢挪動的波，靠中心收攏，三道線交在一點），粗細有提按，
  // 收筆收細、後半段帶飛白，外面一圈淡淡的墨暈；旁邊那份換幕時墨一脹，並有一道波從中心沿線往外傳
  function divider(c, D, dt) {
    const k = D.k, T = A.T, H = A.H, a = divAngle(k);
    const wr = U.clamp((T - 0.3 - k * 0.35) / 1.1, 0, 1), prog = 1 - Math.pow(1 - wr, 3);
    if (prog <= 0) return;
    D.wave = D.wave === undefined ? 9 : D.wave + dt / 0.9;   // 換幕的那道波走到哪（0 中心、1 畫面邊）
    const s1 = armTo(a, onScreen(24)) + 6, N = 90, w0 = Math.max(9, A.W * 0.0085) * (1 + 0.3 * D.pulse * D.pulse);
    const cen = [], wid = [];
    for (let n = 0; n <= N; n++) {
      const u = n / N; if (u > prog) break;
      const s = s1 * u, v = s / H, ramp = U.clamp(s / 120, 0, 1);
      const bump = Math.exp(-Math.pow(u - D.wave, 2) / 0.004) * 14 * (k === 1 ? -1 : 1);
      const off = ramp * (6 * Math.sin(v * 7.8 + T * 0.55 + k * 2.3) + 2.6 * Math.sin(v * 19 - T * 0.9 + k)) + bump;
      const press = 1 + 0.16 * Math.sin(v * 23 + D.seed) + 0.1 * Math.sin(v * 61 + D.seed * 2) + 0.08 * Math.sin(T * 0.8 + v * 9);
      const head = u < 0.05 ? 1 + 0.5 * (1 - u / 0.05) : 1, tail = u > 0.8 ? 1 - 0.4 * (u - 0.8) / 0.2 : 1;
      const p = armPt(a, s), dir = armDir(a, s);
      cen.push([p[0] - dir[1] * off, p[1] + dir[0] * off]); wid.push(w0 * press * head * tail);
    }
    if (cen.length < 2) return;
    const ribbon = (scale) => {
      const Lp = [], Rp = [];
      for (let n = 0; n < cen.length; n++) {
        const p = cen[Math.max(0, n - 1)], q = cen[Math.min(cen.length - 1, n + 1)], tx = q[0] - p[0], ty = q[1] - p[1], l = Math.hypot(tx, ty) || 1, mx = -ty / l, my = tx / l, h = wid[n] * scale / 2;
        Lp.push([cen[n][0] + mx * h, cen[n][1] + my * h]); Rp.push([cen[n][0] - mx * h, cen[n][1] - my * h]);
      }
      c.beginPath(); c.moveTo(Lp[0][0], Lp[0][1]);
      for (const q of Lp) c.lineTo(q[0], q[1]);
      const e = cen[cen.length - 1], f = cen[cen.length - 2]; c.quadraticCurveTo(e[0] + (e[0] - f[0]) * 2, e[1] + (e[1] - f[1]) * 2, Rp[Rp.length - 1][0], Rp[Rp.length - 1][1]);   // 筆尖圓收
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
        const p = cen[Math.max(0, n - 1)], q = cen[Math.min(cen.length - 1, n + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const x = cen[n][0] - (q[1] - p[1]) / l * wid[n] * off, y = cen[n][1] + (q[0] - p[0]) / l * wid[n] * off;
        if (on) { if (pen) c.lineTo(x, y); else { c.moveTo(x, y); pen = true; } } else pen = false;
      }
      c.stroke();
    }
    D.pulse = Math.max(0, D.pulse - dt * 1.2);
    if (prog >= 1) { D.dropT -= dt; if (D.dropT <= 0) { drop(D, false); D.dropT = U.rand(1.6, 3.6); } }
    // 濺墨與流下來的墨：濺在紙上就留在原地，線轉走了它還在、慢慢淡掉
    D.drops = D.drops.filter(p => (p.t += dt) < p.life);
    for (const p of D.drops) {
      const al = p.a * U.clamp((p.life - p.t) / 1.2, 0, 1), x = p.x, y = p.y;
      if (p.drip) {   // 順著往下流：一道越拉越長的墨，底下一顆墨珠
        const len = p.len * (1 - Math.pow(1 - U.clamp(p.t / 2.2, 0, 1), 2));
        c.strokeStyle = 'rgba(' + INK + ',' + al + ')'; c.lineCap = 'round'; c.lineWidth = p.r;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 1.5, y + len * 0.5, x + 0.8, y + len); c.stroke();
        c.fillStyle = 'rgba(' + INK + ',' + al + ')'; c.beginPath(); c.arc(x + 0.8, y + len, p.r * 1.1, 0, Math.PI * 2); c.fill();
      } else {   // 一點墨：先彈開、再定住，旁邊幾顆小的
        const s = Math.min(1, p.t / 0.18), r = p.r * (s < 1 ? 0.3 + 0.9 * s : 1);
        c.fillStyle = 'rgba(' + (p.red ? CINNABAR : INK) + ',' + al + ')'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        for (const q of p.sat) { c.beginPath(); c.arc(x + q[0] * s, y + q[1] * s, q[2], 0, Math.PI * 2); c.fill(); }
      }
    }
  }
  // 濺一點墨：落在這道線露在面板外的那一段旁邊（找幾回都在面板底下就不濺）；平常三成五是順著往下流的墨
  function drop(D, burst) {
    const a = divAngle(D.k), s1 = armTo(a, onScreen(-10));
    let s = -1;
    for (let i = 0; i < 8 && s < 0; i++) { const t = U.rand(0, s1), q = armPt(a, t); if (!inPanel(q[0], q[1]) && !inPanel(q[0] + 14, q[1]) && !inPanel(q[0] - 14, q[1])) s = t; }
    if (s < 0) return;
    const [bx, by] = armPt(a, s), [ux, uy] = armDir(a, s), nx = -uy, ny = ux;
    if (!burst && Math.random() < 0.35) { const j = U.rand(-2, 2); D.drops.push({ drip: true, x: bx + nx * j, y: by + ny * j, r: U.rand(2.2, 3.4), len: U.rand(30, 90), a: 0.5, t: 0, life: U.rand(4.5, 6.5) }); return; }
    const side = Math.random() < 0.5 ? -1 : 1, d = side * U.rand(12, 40), r = U.rand(2, burst ? 6.5 : 5);
    const sat = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, () => { const o = side * U.rand(4, 16), l = U.rand(-10, 10); return [nx * o + ux * l, ny * o + uy * l, U.rand(0.8, 1.8)]; });
    D.drops.push({ x: bx + nx * d, y: by + ny * d, r, sat, a: U.rand(0.38, 0.6), red: Math.random() < 0.14, t: 0, life: U.rand(3.5, 6) });
  }

  // 主迴圈每一幀叫它（ui.js 的 frame）：show＝起始頁露著
  A.frame = function (dt, show) {
    const want = show && A.allowed();
    if (!want) { if (A.on) { A.on = false; A.cv.classList.remove('on'); A.ink.classList.remove('on'); A.box.classList.remove('attract'); } return false; }
    if (!A.lanes && !setup()) return false;
    if (!A.on) {
      A.on = true; A.box.classList.add('attract'); A.cv.classList.add('on'); A.ink.classList.add('on'); A.T = 0; A.acc = STEP; layout(); geom(0);
      A.lanes.forEach(L => A.scene(L, (L.i + 1) % L.d.scenes.length, L.i < 0));
      A.divs.forEach(D => { D.drops = []; D.pulse = 0; });
    }
    try {
      A.T += dt; A.acc += dt;
      if (A.W !== ROT.W() || A.H !== ROT.H() || (++A.n % 30 === 0 && panelMoved())) { layout(); A.acc = Math.max(A.acc, STEP); }
      if (A.acc >= STEP) {   // 戰鬥畫面：攢夠一格時間才走一步、畫一張（墨線照樣每幀畫）
        const d = Math.min(A.acc, 0.1); A.acc = 0;
        geom(d);
        for (const L of A.lanes) A.step(L, d);
        compose();
      }
      paint(dt);
    } catch (e) { if (A.errs++ < 3) console.error(e); }
    return A.on;
  };
  // 示範蓋不到的那一塊：v0.13.12 起是左邊那層紙（#st-cover）；舊版面（沒有它）照舊是置中的面板
  const cover = () => document.getElementById('st-cover') || document.querySelector('#start .panel');
  function panelMoved() {
    const pn = cover(), P = A.pn; if (!pn || !P) return false;
    const r = ROT.rect(pn);
    return Math.abs(r.left - P.l) > 2 || Math.abs(r.right - P.r) > 2 || Math.abs(r.top - P.t) > 2 || Math.abs(r.bottom - P.b) > 2;
  }

  // ---------- 機器人（scripts/autoplay.mjs 的打法，不寫錯） ----------
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // v0.13.4 筆跡是一個寫好的字、下一個字的第一筆會把它接成更長的字時，先停一下（等它提筆成字）
  function nextOk(g, seq) { if (!g.buf.length) return true; const b = g.buf.join(''), t = g.matchTable(); return !t.has(b) || ![...t.keys()].some(k => k.length > b.length && k.startsWith(b + seq[0])); }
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
    const wrong = foes.filter(e => e.d.dim === 2 && R.SEQ[e.t] && near(e, p) <= 7 && g.cdLeft(e.t) <= 0).sort((a, b) => near(a, p) - near(b, p))[0];
    if (wrong && !g.buf.length) { B.plan = R.SEQ[wrong.t].split(''); write(g, B, B.plan.shift()); return; }
    const seq = R.SEQ['大'];
    if (foes.filter(e => near(e, p) < 3.4).length >= 3 && p.ink >= R.cost(seq, g.boon('心正')) + 16 && g.cdLeft('大') <= 0 && !g.buf.length) { B.plan = seq.split(''); write(g, B, B.plan.shift()); return; }
    // v0.13.4 筆寫成字才落實：挑這一關字表裡（不是招、不耗墨）照現在的位置寫下去打得最多的字，整個字寫出來
    let best = null, bs = 0;
    for (const ch of g.levelChars()) { if (g.run.learned.indexOf(ch) >= 0 || g.cdLeft(ch) > 0) continue; let s = 0; for (const c of R.SEQ[ch]) s += hits(g, c); if (s > bs) { bs = s; best = ch; } }
    if (!best && foes.length && nd < 6) { const cs = g.levelChars().filter(c => g.run.learned.indexOf(c) < 0 && g.cdLeft(c) <= 0); best = cs[Math.floor(Math.random() * cs.length)]; }
    if (best && nextOk(g, R.SEQ[best])) { B.plan = R.SEQ[best].split(''); write(g, B, B.plan.shift()); }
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
    ['KeyQ', 'KeyE', 'Space', 'KeyB', 'KeyY', 'KeyU'].forEach(k => g.keys.delete(k));
    if (hy && Math.abs(dw) > 0.4) g.keys.add(dw > 0 ? 'KeyU' : 'KeyY');
    if (dz > 0.3) g.keys.add('KeyQ'); else if (dz < -0.3) g.keys.add('KeyE');
    if (B.wait > 0 || p.strokeCd > 0) return;
    if (B.plan.length) { write(g, B, B.plan.shift()); return; }
    const hit = () => { const cs = g.levelChars().filter(c => g.cdLeft(c) <= 0); if (!cs.length) return; const ch = cs[Math.floor(Math.random() * cs.length)]; if (!nextOk(g, R.SEQ[ch])) return; B.plan = R.SEQ[ch].split(''); write(g, B, B.plan.shift()); };   // v0.13.4 寫成字筆才落實
    if (g.boss && !g.boss.shields.length && SPACE.hittable(g, g.boss)) { hit(); return; }
    const ts = SPACE.targets(g).filter(e => g.cdLeft(e.t) <= 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z));
    if (ts.length && !g.buf.length) { B.plan = ts[0].seq.split(''); write(g, B, B.plan.shift()); return; }
    if (live.some(e => SPACE.hittable(g, e))) hit();
  }

  window.ATTRACT = A;
})();
