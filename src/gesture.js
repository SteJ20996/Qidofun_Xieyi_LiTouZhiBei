// gesture.js —— 觸控板寫字（v0.14）的辨識：在觸控板、滑鼠、繪圖板上寫一筆，認出它是十三筆裡的哪一筆。
// 只認「形」不認位置：瀏覽器讀不到手指在觸控板上的絕對位置，只看得到游標怎麼動，所以一筆寫在哪裡、寫多大都一樣。
// 做法：把一筆照長度切成 32 小段，每一小段的走向（角度）排成一串，跟十三筆的樣板用 DTW 對齊比走向差多少；
// 樣板裡的主幹不夠長（收筆手一垂不是折）、鉤太短（抬手的抖不是鉤）都加罰分；點與捺走向一樣，照長短分。
// 認我的手：照已知的筆（校準、改正）把人寫的一筆擬合成那一筆的樣板變體，鉤與點的門檻也照人調（learn、model）。
// 遊戲裡（src/hand.js）只在這一關開的筆裡挑（opt.only），教程、序章與寫到一半的字偏向該寫的那一筆（opt.prefer）。
// 這一份跟觸控板試寫頁（v0.13.26 之後的試作）同一個辨識器；合成的筆（十三筆、各種手）認對約九成七，見規格書 §2.59。
(function (root) {
  'use strict';
  const N = 32;            // 比對時一筆切成幾段
  const FINE = 64;         // 修頭尾時切得細一點
  const TRIM = 2;          // 頭尾最多修掉幾小段（64 段的 2 段約 3%）：按下、抬手時手指的抖
  const TRIM_PX = 4;       // 或是 4 點以內（短的筆，抖佔的比例大）
  const BAND = 0.5;        // DTW 可以伸縮多少（各段長短比例差很多也對得上）
  const MAIN_MIN = 0.14;   // 主幹至少佔這一筆的幾成
  const HOOK_MIN = 0.05;   // 鉤至少佔幾成
  const PEN = 250;         // 不夠長的罰分（度）
  const REJECT = 30;       // 平均差超過幾度就不認，不出筆
  const DOT_R = 0.45;      // 比最近幾筆的中位數短到這個比例以下、而且往右下，就是點
  const DOT_ANG = [-80, -20];   // 再平的短筆是短橫

  // 樣板：每段 [起角, 止角, 長的比例, 種類]；角度是數學的（向右 0、向上 90、向下 -90、向左 180）
  // 種類：m 主幹（至少 MAIN_MIN）、k 鉤（至少 HOOK_MIN）、b 彎（轉角的弧或捺腳，不要求長度）
  const TPL = {
    H: [[[2, 2, 1, 'm']], [[8, 8, 1, 'm']], [[-5, -5, 1, 'm']]],
    S: [[[-90, -90, 1, 'm']], [[-99, -99, 1, 'm']], [[-82, -82, 1, 'm']]],
    P: [[[-100, -150, 1, 'm']], [[-122, -165, 1, 'm']], [[-132, -132, 1, 'm']], [[-112, -126, 1, 'm']]],
    D: [[[-52, -52, 1, 'm']], [[-35, -70, 1, 'm']]],
    N: [[[-45, -45, 0.78, 'm'], [-45, -10, 0.22, 'b']], [[-47, -47, 1, 'm']], [[-36, -36, 1, 'm']]],
    T: [[[30, 30, 1, 'm']], [[45, 45, 1, 'm']]],
    G: [[[-90, -90, 0.84, 'm'], [145, 145, 0.16, 'k']], [[-92, -92, 0.86, 'm'], [176, 176, 0.14, 'k']]],
    Z: [[[3, 3, 0.5, 'm'], [-93, -93, 0.5, 'm']], [[3, 3, 0.4, 'm'], [-103, -103, 0.6, 'm']]],
    J: [[[3, 3, 0.45, 'm'], [-93, -93, 0.42, 'm'], [147, 147, 0.13, 'k']], [[3, 3, 0.4, 'm'], [-100, -100, 0.47, 'm'], [175, 175, 0.13, 'k']]],
    W: [[[3, 3, 0.45, 'm'], [-131, -131, 0.55, 'm']], [[3, 3, 0.42, 'm'], [-114, -150, 0.58, 'm']]],
    U: [[[-90, -90, 0.4, 'm'], [-90, 0, 0.12, 'b'], [0, 0, 0.35, 'm'], [86, 86, 0.13, 'k']], [[-91, -91, 0.45, 'm'], [1, 1, 0.42, 'm'], [72, 72, 0.13, 'k']]],
    X: [[[-120, -120, 0.5, 'm'], [17, 17, 0.5, 'm']], [[-108, -108, 0.5, 'm'], [30, 30, 0.5, 'm']]],
    L: [[[-90, -90, 0.5, 'm'], [0, 0, 0.5, 'm']], [[-93, -93, 0.56, 'm'], [3, 3, 0.44, 'm']]],
  };
  const CODES = Object.keys(TPL);
  const HOOKED = ['G', 'J', 'U'];   // 帶鉤的三筆：先另外找鉤，找到才在這三筆裡挑
  const PLAIN = CODES.filter((c) => !HOOKED.includes(c));
  const TURNS = ['Z', 'J', 'W', 'U', 'X', 'L'];   // 有折的筆
  const HOOK_F = [0.045, 0.35];     // 鉤佔這一筆的幾成
  const HOOK_DIR = [35, 200];       // 鉤往哪裡走：往上、往左（往下、往右的是折，不是鉤）
  const HOOK_BIAS = 10;             // 找到鉤時偏向帶鉤的筆幾度
  const PREFER_BIAS = 8;            // 該寫的那一筆（opt.prefer）差不到幾度就照它認
  const HOOK_FIRM = { turn: 70, f: 0.06 };   // 鉤轉過這麼多度、佔這一筆這麼多：寫明白的鉤，該寫的筆就算不帶鉤也不換
  // 找鉤的門檻分七級：f 鉤至少佔幾成、px 至少幾點長（再短的是抬手的抖）、turn 跟前一截至少轉幾度（豎彎鉤的鉤常是圓的，量起來五六十度）
  // keep：收筆不修尾巴（鉤很小的人，鉤只有一兩小段，修頭尾會把它當成抬手的抖修掉）
  // 預設第五級；認我的手時照這個人寫的筆在各級認對幾筆挑一級
  const HOOK_LEVELS = [
    { f: 0.025, px: 3, turn: 35, keep: true },
    { f: 0.035, px: 4, turn: 42, keep: true },
    { f: 0.025, px: 3, turn: 35 },
    { f: 0.035, px: 4, turn: 42 },
    { f: HOOK_F[0], px: 6, turn: 50 },
    { f: 0.06, px: 8, turn: 58 },
    { f: 0.08, px: 10, turn: 65 },
  ];
  const HOOK_DEF = 4;
  // 認我的手：收一筆當樣板之前的把關（度）。照著寫與寫字只收差不多像的；校準與改正是人說了算，放寬一點
  // margin：內建的樣板認這一筆，跟第二像的差不到這麼多度（或認錯了），才算這一筆需要照人調
  const LEARN = { max: 45, gap: 12, loose: { max: 60, gap: 25 }, dotLong: 0.8, margin: 6 };

  // 樣板取樣成 N 個走向，記每一個屬於第幾段
  function sampleSegs(segs) {
    const tot = segs.reduce((s, g) => s + g[2], 0), th = [], lab = [];
    for (let i = 0; i < N; i++) {
      let s = ((i + 0.5) / N) * tot, k = 0;
      while (k < segs.length - 1 && s > segs[k][2]) { s -= segs[k][2]; k++; }
      const g = segs[k], u = Math.min(1, s / g[2]);
      th.push(g[0] + (g[1] - g[0]) * u); lab.push(k);
    }
    return { th, lab, segs };
  }
  const SAMP = {};
  for (const c of CODES) SAMP[c] = TPL[c].map(sampleSegs);

  const adiff = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  const sdiff = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;   // 從 a 轉到 b 的有號角度
  const angOf = (dx, dy) => (Math.atan2(-dy, dx) * 180) / Math.PI;   // 螢幕 y 向下 → 數學角度
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function pathLen(P) { let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return L; }
  // 照長度等分成 n 段（n + 1 個點）
  function resample(P, n) {
    const L = pathLen(P), step = L / n, out = [[P[0][0], P[0][1]]];
    let acc = 0, i = 1, px = P[0][0], py = P[0][1];
    while (out.length < n + 1 && i < P.length) {
      const qx = P[i][0], qy = P[i][1], d = Math.hypot(qx - px, qy - py);
      if (d > 0 && acc + d >= step) {
        const u = (step - acc) / d; px += (qx - px) * u; py += (qy - py) * u; out.push([px, py]); acc = 0;
      } else { acc += d; px = qx; py = qy; i++; }
    }
    while (out.length < n + 1) out.push([P[P.length - 1][0], P[P.length - 1][1]]);
    return out;
  }
  // 位置先抹平一點：觸控板一次只動一兩個像素時，走向會跳
  function smooth(P) {
    if (P.length < 3) return P;
    const out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) out.push([(P[i - 1][0] + 2 * P[i][0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * P[i][1] + P[i + 1][1]) / 4]);
    out.push(P[P.length - 1]);
    return out;
  }
  function segAngles(Q) { const a = []; for (let i = 1; i < Q.length; i++) a.push(angOf(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); return a; }
  function meanAng(list) { let x = 0, y = 0; for (const a of list) { x += Math.cos((a * Math.PI) / 180); y += Math.sin((a * Math.PI) / 180); } return (Math.atan2(y, x) * 180) / Math.PI; }

  // 頭尾的小抖：最後（最前）兩小段以內、跟前面走向差 60 度以上的，修掉
  function trim(Q, keepTail) {
    let a = segAngles(Q);
    const seg = pathLen(Q) / a.length, cut = Math.max(TRIM, Math.floor(TRIM_PX / seg));
    const tail = () => { let r = 1; while (r < a.length && adiff(a[a.length - 1 - r], a[a.length - 1]) < 40) r++; return r; };
    const head = () => { let r = 1; while (r < a.length && adiff(a[r], a[0]) < 40) r++; return r; };
    let r = keepTail ? Infinity : tail();
    if (r <= cut && a.length > 12) {
      const before = meanAng(a.slice(a.length - r - 6, a.length - r)), mine = meanAng(a.slice(a.length - r));
      if (adiff(before, mine) >= 60) { Q = Q.slice(0, Q.length - r); a = segAngles(Q); }
    }
    r = head();
    if (r <= cut && a.length > 12) {
      const after = meanAng(a.slice(r, r + 6)), mine = meanAng(a.slice(0, r));
      if (adiff(after, mine) >= 60) Q = Q.slice(r);
    }
    return Q;
  }

  // DTW（對稱、斜走算兩倍），回傳平均差、每一段蓋到輸入的幾成的罰分，與每一段對到哪些輸入
  function dtw(a, T) {
    const n = a.length, m = T.th.length, w = Math.ceil(Math.max(n, m) * BAND), W = m + 1;
    const D = new Float64Array((n + 1) * W).fill(Infinity);
    D[0] = 0;
    for (let i = 1; i <= n; i++) {
      const mid = (i * m) / n, j0 = Math.max(1, Math.floor(mid) - w), j1 = Math.min(m, Math.ceil(mid) + w);
      for (let j = j0; j <= j1; j++) {
        const d = adiff(a[i - 1], T.th[j - 1]);
        D[i * W + j] = Math.min(D[(i - 1) * W + j - 1] + 2 * d, D[(i - 1) * W + j] + d, D[i * W + j - 1] + d);
      }
    }
    // 走回去，記每一段對到哪些輸入
    const hit = T.segs.map(() => new Set());
    let i = n, j = m;
    while (i > 0 && j > 0) {
      hit[T.lab[j - 1]].add(i - 1);
      const d = adiff(a[i - 1], T.th[j - 1]), here = D[i * W + j];
      if (Math.abs(D[(i - 1) * W + j - 1] + 2 * d - here) < 1e-6) { i--; j--; }
      else if (Math.abs(D[(i - 1) * W + j] + d - here) < 1e-6) i--;
      else j--;
    }
    let pen = 0;
    T.segs.forEach((g, k) => {
      const c = hit[k].size / n;
      if (g[3] === 'm') { const lo = Math.min(MAIN_MIN, 0.5 * g[2]); if (c < lo) pen += (lo - c) * PEN; }
      else if (g[3] === 'k' && c < HOOK_MIN) pen += (HOOK_MIN - c) * PEN;
    });
    return { cost: D[n * W + m] / (n + m), pen, hit };
  }

  // 找鉤：收筆前那一截（佔 HOOK_F、至少 th.px 點長）往上或往左走，跟它前面（隔開轉角的弧）轉了 th.turn 度以上
  function findHook(Q, th) {
    th = th || HOOK_LEVELS[HOOK_DEF];
    const a = segAngles(Q), n = a.length, seg = pathLen(Q) / n;
    let best = null;
    for (let s = n - 2; s >= Math.floor(n * (1 - HOOK_F[1])); s--) {
      const f = (n - s) / n, px = (n - s) * seg;
      if (f < th.f || px < th.px) continue;
      const tail = meanAng(a.slice(s)), pre = meanAng(a.slice(Math.max(0, s - 11), Math.max(1, s - 2)));
      const d = tail < -90 ? tail + 360 : tail;   // 往左下（-90 到 -180）算 180 以上
      if (d < HOOK_DIR[0] || d > HOOK_DIR[1]) continue;
      const turn = adiff(tail, pre);
      if (!best || turn > best.turn) best = { s, turn, dir: tail, f, px };
    }
    G._lastHook = best;
    return best && best.turn >= th.turn ? best : null;
  }

  // 一筆的前處理：去重、太短不認、抹平、等分、修頭尾
  function prep(pts, opt) {
    const P = [];
    for (const p of pts) { const q = P[P.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) P.push([p[0], p[1]]); }
    const len = P.length > 1 ? pathLen(P) : 0;
    if (P.length < 2 || len < (opt.minLen || 5)) return { tiny: true, len };
    const R = resample(smooth(P), FINE), Q = trim(R);
    const ch = [Q[Q.length - 1][0] - Q[0][0], Q[Q.length - 1][1] - Q[0][1]];
    let Qk = null;
    return { Q, len, ang: angOf(ch[0], ch[1]), get Qk() { return Qk || (Qk = trim(R, true)); } };
  }
  // 照找鉤的那一級找鉤；找到了，比對用的那一串就從同一份（修不修尾巴）切
  function hookOf(pr, L) {
    const src = L.keep ? pr.Qk : pr.Q, hook = findHook(src, L);
    return { hook, src: hook ? src : pr.Q };
  }
  // 一串走向（N 個，再抹平一次）
  function angs(R) { const a = segAngles(resample(R, N)); return a.map((v, i) => meanAng([a[Math.max(0, i - 1)], v, v, a[Math.min(a.length - 1, i + 1)]])); }
  // 一筆跟某一種筆的所有樣板（內建與這個人的）比，取最像的；mine：最像的是不是這個人的樣板
  function scoreOf(c, a, M) {
    let s = Infinity, mine = false;
    if (!(M && M.tpl[c] && M.tpl[c].only)) for (const T of SAMP[c]) { const r = dtw(a, T); s = Math.min(s, r.cost + r.pen); }
    if (M && M.tpl[c]) for (const T of M.tpl[c]) { const r = dtw(a, T), v = r.cost + r.pen; if (v < s) { s = v; mine = true; } }
    return { s, mine };
  }

  // 認一筆。pts：[[x, y], …]（螢幕座標，y 向下）
  // opt.ref：最近幾筆（不算點）長度的中位數，用來分點與捺；opt.mine：model() 做的這個人的樣板與門檻
  // opt.only：只在這幾筆裡挑（遊戲：這一關開的筆；一維只有五筆、十三筆只在通透與爐火純青的三四維）
  // opt.prefer：該寫的那幾筆（教程、序章的下一筆，寫到一半的字的下一筆）：挑中的不是它、可是它只差 opt.bias 度以內，就照它認；
  //   點與捺只差長短，長短比不在門檻上下兩成的灰色地帶就不換（寫得明明白白的捺不會被拉成點）
  function recognize(pts, opt) {
    opt = opt || {};
    const M = opt.mine || null;
    const pr = prep(pts, opt);
    if (pr.tiny) return { code: null, why: 'tiny', len: pr.len };
    const { len, ang } = pr;
    const lvl = opt.hookLevel != null ? opt.hookLevel : M ? M.lvl : HOOK_DEF;
    const { hook, src } = hookOf(pr, HOOK_LEVELS[lvl] || HOOK_LEVELS[HOOK_DEF]);
    const full = angs(src), plain = hook ? angs(src.slice(0, hook.s + 1)) : null;
    const mineOf = {}, open = (c) => !opt.only || opt.only.indexOf(c) >= 0;
    const one = (c, a) => { const r = scoreOf(c, a, M); return r; };
    const plainS = PLAIN.filter(open).map((c) => {
      const f = one(c, full), p = plain ? one(c, plain) : { s: Infinity };
      const r = p.s < f.s ? p : f; mineOf[c] = r.mine; return { c, s: r.s };
    }).sort((x, y) => x.s - y.s);
    const hookS = hook ? HOOKED.filter(open).map((c) => { const r = one(c, full); mineOf[c] = r.mine; return { c, s: r.s }; }).sort((x, y) => x.s - y.s) : [];
    const useHook = hookS.length > 0 && hookS[0].s <= REJECT && (!plainS.length || hookS[0].s <= plainS[0].s + HOOK_BIAS);
    const scores = useHook ? hookS.concat(plainS) : plainS.concat(hookS);   // 第一個就是挑中的；有鉤沒用上時帶鉤的排最後
    if (!scores.length) return { code: null, why: 'unclear', len, ang, scores };
    const ref = opt.ref || 110, ratio = len / ref;
    const dr = M ? M.dot.r : DOT_R, da = M ? [M.dot.a0, M.dot.a1] : DOT_ANG;
    let pick = scores[0];
    const shortDown = ratio < dr && ang >= da[0] && ang <= da[1];
    if (shortDown && !TURNS.includes(pick.c)) pick = scores.find((x) => x.c === 'D') || pick;   // 短、往右下：點（點的尾巴一抖不是鉤；有折的筆弦也往右下，不算）
    else if (pick.c === 'D' && !shortDown) pick = scores.find((x) => x.c !== 'D') || { c: 'D', s: Infinity };
    let lim = REJECT, pref = false;
    const want = opt.prefer && opt.prefer.length ? opt.prefer : null;
    if (want && want.indexOf(pick.c) < 0) {
      const B = opt.bias != null ? opt.bias : PREFER_BIAS;
      let best = null;
      for (const x of scores) if (want.indexOf(x.c) >= 0 && (!best || x.s < best.s)) best = x;
      const dn = best && ((best.c === 'D' && pick.c === 'N') || (best.c === 'N' && pick.c === 'D')), gray = ratio > dr * 0.8 && ratio < dr * 1.25;
      const dotOk = !best || best.c !== 'D' || dn || (TURNS.indexOf(pick.c) < 0 && ang >= da[0] - 15 && ang <= da[1] + 15);   // 換成點：弦要大致往右下
      // 找到鉤、也挑了帶鉤的筆，該寫的卻是不帶鉤的：鉤寫得明白（轉得夠、夠長）就不換；只是收筆帶的小撇才換，
      // 而且照整筆（連那一小撇）比，不照去掉鉤的那一截比（寫明白的豎鉤不會被拉成豎）
      const unhook = best && useHook && HOOKED.indexOf(pick.c) >= 0 && HOOKED.indexOf(best.c) < 0;
      const bs = unhook ? (hook.turn < HOOK_FIRM.turn || hook.f < HOOK_FIRM.f ? one(best.c, full).s : Infinity) : best ? best.s : Infinity;
      if (best && bs <= pick.s + B && bs <= REJECT + B / 2 && (!dn || gray) && dotOk) { pick = { c: best.c, s: bs }; pref = true; lim = REJECT + B / 2; }
    }
    const alt = scores.find((x) => x.c !== pick.c) || { c: null, s: Infinity };
    const out = { code: pick.c, score: pick.s, alt: alt.c, altScore: alt.s, len, ang, ratio, scores, mine: !!mineOf[pick.c], hook: hook && { turn: Math.round(hook.turn), f: +hook.f.toFixed(3), dir: Math.round(hook.dir) } };
    if (pref) out.pref = true;
    if (!(pick.s <= lim)) { out.code = null; out.why = 'unclear'; out.guess = pick.s < Infinity ? pick.c : null; }
    return out;
  }

  // 照已知的筆把這一筆擬合成那一筆的樣板變體：用最像的內建樣板對齊，每一段量這個人寫的角度（起、止）與長短
  function fitSegs(a, code, only) {
    let best = null;
    for (const T of only ? [only] : SAMP[code]) { const r = dtw(a, T), tot = r.cost + r.pen; if (!best || tot < best.tot) best = { tot, T, hit: r.hit }; }
    const T = best.T, cnt = best.hit.map((h) => h.size), sum = cnt.reduce((x, y) => x + y, 0) || 1, segs = [];
    for (let k = 0; k < T.segs.length; k++) {
      const g = T.segs[k], idx = [...best.hit[k]].sort((x, y) => x - y), v = idx.map((i) => a[i]);
      let a0 = g[0], a1 = g[1];
      if (g[3] !== 'b') {
        if (idx.length < (g[3] === 'k' ? 1 : 2)) return null;   // 這一段幾乎沒寫到：不收（鉤很小的人，鉤只有一小段）
        if (idx.length >= 6) {
          const t = Math.max(2, Math.floor(idx.length / 3));
          a0 = meanAng(v.slice(0, t)); a1 = meanAng(v.slice(-t));
          if (adiff(a0, a1) < 12) a0 = a1 = meanAng(v);
        } else a0 = a1 = meanAng(v);
      }
      segs.push([a0, a1, Math.max(0.02, cnt[k] / sum), g[3]]);
    }
    // 彎接上前後兩段；角度展開，免得 170 到 -170 走遠路
    for (let k = 0; k < segs.length; k++) if (segs[k][3] === 'b') { if (k > 0) segs[k][0] = segs[k - 1][1]; if (k < segs.length - 1) segs[k][1] = segs[k + 1][0]; }
    let prev = null;
    for (const g of segs) { if (prev != null) g[0] = prev + sdiff(prev, g[0]); g[1] = g[0] + sdiff(g[0], g[1]); prev = g[1]; }
    const tot = segs.reduce((s, g) => s + g[2], 0);
    return { segs: segs.map((g) => [g[0], g[1], g[2] / tot, g[3]]), tot: best.tot };
  }

  // 收一筆當這個人的樣板。code：這一筆該是哪一筆；opt.ref 同 recognize；opt.loose：校準、改正（人說了算，把關放寬）
  // 回傳 { ok, why, like, s }：s 是要存的樣本（c 哪一筆、v 樣板、hm 五級找鉤各找不找得到、r 長短比、g 弦的方向）
  function learn(pts, code, opt) {
    opt = opt || {};
    if (!TPL[code]) return { ok: false, why: 'code' };
    const pr = prep(pts, opt);
    if (pr.tiny) return { ok: false, why: 'tiny' };
    const { len, ang } = pr, ratio = len / (opt.ref || 110);
    // 各級找鉤時，內建樣板把這一筆認成什麼（model 照這一串挑一級）
    const lv = HOOK_LEVELS.map((_, i) => recognize(pts, { ref: opt.ref, minLen: opt.minLen, hookLevel: i }).code || '-').join('');
    let ph = hookOf(pr, HOOK_LEVELS[2]);
    if (!ph.hook) ph = hookOf(pr, HOOK_LEVELS[0]);
    const probe = ph.hook, Q = ph.src;
    const full = angs(Q), plain = probe ? angs(Q.slice(0, probe.s + 1)) : null;
    const cost = {}, seqOf = {};
    for (const c of CODES) {
      const f = scoreOf(c, full, null).s, p = !HOOKED.includes(c) && plain ? scoreOf(c, plain, null).s : Infinity;
      cost[c] = Math.min(f, p); seqOf[c] = p < f ? 'plain' : 'full';
    }
    let like = null, other = Infinity;
    for (const c of CODES) if (c !== code && cost[c] < other) { other = cost[c]; like = c; }
    const lim = opt.loose ? LEARN.loose : LEARN;
    const fail = (why) => ({ ok: false, why, like, cost: Math.round(cost[code]), other: Math.round(other) });
    if (code === 'D' && ratio > LEARN.dotLong) return fail('long');
    if (HOOKED.includes(code) && !probe) return fail('nohook');
    if (cost[code] > lim.max) return fail('far');
    if (cost[code] > other + lim.gap) return fail('like');
    const seq = seqOf[code] === 'plain' ? plain : full;
    if (!fitSegs(seq, code)) return fail('far');
    const base = recognize(pts, { ref: opt.ref, minLen: opt.minLen });
    const bad = base.code !== code || base.altScore - base.score < LEARN.margin;
    return { ok: true, like, bad, cost: Math.round(cost[code]), other: Math.round(other), s: { c: code, a: seq.map((v) => Math.round(v)), lv, r: Math.round(ratio * 100) / 100, g: Math.round(ang), b: bad ? 1 : 0 } };
  }

  // 一筆的幾個樣本 → 一個樣板：挑對這些樣本最像的內建樣板，每個樣本照它對齊，量角度與長短取平均，再往內建的拉回 1 - w
  function blend(code, list, opt) {
    let base = null;
    for (const T of SAMP[code]) { let tot = 0; for (const a of list) { const r = dtw(a, T); tot += r.cost + r.pen; } if (!base || tot < base.tot) base = { tot, T }; }
    const fits = list.map((a) => fitSegs(a, code, base.T)).filter(Boolean);
    if (!fits.length) return null;
    const k = fits.length, w = k / (k + opt.shrink), segs = [];
    base.T.segs.forEach((g, i) => {
      const one = (j) => { const vs = fits.map((f) => g[j] + sdiff(g[j], f.segs[i][j])); return vs.reduce((x, y) => x + y, 0) / k; };
      const fr = fits.reduce((x, f) => x + f.segs[i][2], 0) / k;
      segs.push([g[0] + w * (one(0) - g[0]), g[1] + w * (one(1) - g[1]), g[2] + w * (fr - g[2]), g[3]]);
    });
    for (let i = 0; i < segs.length; i++) if (segs[i][3] === 'b') { if (i > 0) segs[i][0] = segs[i - 1][1]; if (i < segs.length - 1) segs[i][1] = segs[i + 1][0]; }
    return segs;
  }
  // 這個人的樣本 → 樣板、找鉤的那一級、點的長短與方向
  // 只有內建樣板認不準（認錯或差一點）的那幾筆，才照這個人的全部樣本做一個樣板加進去：認得準的筆多一個樣板只會搶別的筆
  // opt.shrink：樣本少時往內建拉回多少（w = k / (k + shrink)；人跟人差約 8 度、同一個人每次差約 7 度，算來 0.75）
  // opt.replace：寫過兩次以上的筆，只用這個人的樣板；opt.all：認得準的筆也做（量對照用）
  function model(samples, opt) {
    opt = Object.assign({ shrink: 0.75, replace: false, all: false }, opt || {});
    const tpl = {}, right = HOOK_LEVELS.map(() => 0), by = {};
    let pos = 0, n = 0;
    const dots = [], naRs = [];
    for (const s of samples || []) {
      if (!s || !TPL[s.c] || !Array.isArray(s.a) || s.a.length !== N) continue;
      n++;
      (by[s.c] = by[s.c] || { a: [], bad: 0 }).a.push(s.a); if (s.b) by[s.c].bad++;
      if (typeof s.lv === 'string' && s.lv.length === HOOK_LEVELS.length) {
        if (HOOKED.includes(s.c)) pos++;
        for (let i = 0; i < HOOK_LEVELS.length; i++) if (s.lv[i] === s.c) right[i]++;
      }
      if (s.c === 'D' && typeof s.r === 'number') dots.push(s);
      if (s.c === 'N' && typeof s.r === 'number') naRs.push(s.r);
    }
    for (const c in by) {
      if (!by[c].bad && !opt.all) continue;
      const segs = blend(c, by[c].a, opt);
      if (segs) { tpl[c] = [sampleSegs(segs)]; if (opt.replace && by[c].a.length >= 2) tpl[c].only = true; }
    }
    // 找鉤的那一級：這個人寫的筆（帶鉤的與不帶鉤的）在哪一級認對的最多；比預設多認對一筆以上才換，一樣好就挑離預設近的
    // （合成的手各校準二十次：預設的手 18 次留在預設、2 次挑到隔壁那一級；鉤很小的手 16 次挑到不修尾巴的兩級）
    let lvl = HOOK_DEF;
    if (pos >= 2) {
      let bestV = right[HOOK_DEF] + 0.5;
      HOOK_LEVELS.forEach((L, i) => { const v = right[i] - 0.01 * Math.abs(i - HOOK_DEF); if (i !== HOOK_DEF && v > bestV) { bestV = v; lvl = i; } });
    }
    // 點：這個人的點比預設長，就放長到比他最長的點長兩成，可是要比他最短的捺短一截；方向照他的點放寬
    let r = DOT_R, a0 = DOT_ANG[0], a1 = DOT_ANG[1];
    if (dots.length) {
      const maxD = Math.max(...dots.map((s) => s.r));
      r = Math.max(DOT_R, maxD * 1.2);
      if (naRs.length) r = Math.min(r, Math.min(...naRs) * 0.85);
      r = clamp(r, 0.25, 0.65);
      const gs = dots.map((s) => s.g).filter((g) => typeof g === 'number');
      if (gs.length) { a0 = Math.max(-120, Math.min(a0, Math.min(...gs) - 12)); a1 = Math.min(-5, Math.max(a1, Math.max(...gs) + 12)); }
    }
    return { tpl, hook: HOOK_LEVELS[lvl], lvl, dot: { r: Math.round(r * 100) / 100, a0: Math.round(a0), a1: Math.round(a1) }, n };
  }

  const G = { _lastHook: null, recognize, learn, model, TPL, CODES, HOOKED, N, REJECT, DOT_R, DOT_ANG, HOOK_LEVELS, HOOK_DEF, LEARN, PREFER_BIAS, adiff, angOf, resample, pathLen };
  if (typeof module !== 'undefined' && module.exports) module.exports = G;
  root.GESTURE = G;
})(typeof window !== 'undefined' ? window : globalThis);
