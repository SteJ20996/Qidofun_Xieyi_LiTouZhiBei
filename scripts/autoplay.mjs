// 自動對打：一個照規則打的機器人，快轉跑完整卷（一維 → 二維三關 → 三維八胞 → 四維樣板；序章不打），量每一關花多久、掉多少命、死在哪裡。調數值時用。
// 機器人寫字的速度像人：每筆隔 gap 息，每筆有 err 的機會寫錯（預設 0.28 息、4%）。
//   一維：面向較近的那一邊，照最前面那個字的筆順寫。
//   二維：躲紅線紅圈墨池飛墨、離開散筆的線、找降維的缺口；眼前有錯字就寫它的字（正字），否則挑打得到最多敵的那一筆；墨多時寫大（識了太就寫太）。
//   三維：躲飛墨、落雷、火；鑽降維紙與山的洞；寫最近那個敵的字；墨點與露出來的塗就對齊深度用筆打。
//   四維：同三維；要打墨點或塗時用 Y／U 對齊 w（可以同時前後走）；沿 w 壓過來的降維就躲進金色方盒子；沒有寫得到的字就走向最近那一個（v0.13.16，只在四維：w 上太遠先沿 w 走、在身後就退）。
// 用法：先 `python3 -m http.server 8123`，再 `NODE_PATH=$(npm root -g) node scripts/autoplay.mjs [局數] [難度] [每筆幾息] [寫錯機率] [從第幾維起] [url]`
// 環境變數 GOD=1：不死，每次挨打後命補滿，只記「該掉多少命」——拿來量難度指數（同一雙手在三種難度下各挨多少傷）。
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }

const runs = parseInt(process.argv[2] || '4', 10), diff = process.argv[3] || 'normal';
const gap = parseFloat(process.argv[4] || '0.28'), err = parseFloat(process.argv[5] || '0.04');
const startDim = parseInt(process.argv[6] || '1', 10);
const url = (process.argv[7] || 'http://127.0.0.1:8123/index.html').replace(/\?.*$/, '');
const god = process.env.GOD === '1';
const cdOver = process.env.CD ? parseFloat(process.env.CD) : null, killOver = process.env.CDKILL ? parseFloat(process.env.CDKILL) : null;   // v0.13.13 調字帖的條：CD=幾息 蓋掉這個難度的條長、CDKILL=斃敵推前幾成
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN, null, { timeout: 15000 });

const result = await page.evaluate(async ({ runs, diff, gap, err, startDim, god, cdOver, killOver }) => {
  const g = ZHAN.game, R = ZHAN.R, U = window.U, out = [];
  if (cdOver !== null) R.DIFF[diff].cd = cdOver;
  if (killOver !== null) R.CD.kill = killOver;
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const B = { plan: [], wait: 0 };
  const ready = (ch) => g.cdLeft(ch) <= (R.SEQ[ch] ? R.SEQ[ch].length : 1) * gap * 0.9;   // v0.13.13 條在寫完以前會跑完就先動筆（手慢的人寫一個字的時間比條還長）
  function write(code) {   // 照人的速度寫一筆，偶爾寫錯
    const want = code;
    if (Math.random() < err) { const others = (g.dim === 1 ? R.BASIC : g.extraOn() ? R.STROKE_ALL : R.STROKE_ORDER).filter(c => c !== code); code = others[Math.floor(Math.random() * others.length)]; if (g.dim >= 2) { if (g.D().mercy) B.plan.unshift(want); else B.plan = []; } }   // v0.13.4 二維起寫錯一筆：故事、入門只散那一筆，補寫對的那一筆；其餘難度這個字作廢、重寫（人也會）。一維照舊寫完（一維寫錯就從頭）
    g.stroke(code); B.wait = gap * U.rand(0.8, 1.25);
  }
  function choose() {
    const pref = ['太', '天', '中', '千', '火', '不', '干', '大', '三', '王', '斤', '刃', '本', '玉', '才'];
    let best = 0, bs = -1;
    g.offers.forEach((o, i) => { const s = o.kind === 'char' ? (pref.indexOf(o.ch) >= 0 ? 30 - pref.indexOf(o.ch) : 5) : (o.name === '骨力' || o.name === '墨池' ? 12 : 6); if (s > bs) { bs = s; best = i; } });
    g.choose(best);
  }
  // v0.13.4 接著寫下一個字行不行：筆跡是一個寫好的字、下一個字的第一筆會把它接成更長的字時，先停一下（等它提筆成字），跟人一樣
  // 寫到一半（寫錯過）留下的殘筆：先模擬接著寫這個字會怎樣——殘筆會跟它湊成別的字（例如殘下一橫，再寫「土」就先成了「干」），
  // 就先停下來等殘筆散掉（人寫錯也會停一下）；湊不成的殘筆會自己散掉，照寫
  function nextOk(seq) {
    if (!g.buf.length) return true;
    const t = g.matchTable(), keys = [...t.keys()], b = g.buf.join('');
    if (t.has(b)) return !keys.some(k => k.length > b.length && k.startsWith(b + seq[0]));
    let cur = b;
    for (let i = 0; i < seq.length; i++) {
      cur += seq[i];
      while (cur && !keys.some(k => k.startsWith(cur))) cur = cur.slice(1);
      if (i < seq.length - 1 && t.has(cur) && !keys.some(k => k.length > cur.length && k.startsWith(cur))) return false;   // 還沒寫完就先成了別的字
    }
    return cur === seq;
  }
  function hits(code) {
    const p = g.p, s = R.STROKES[code]; let n = 0;
    const pts = s.dot ? null : ZHAN_INPUT.strokePts(code, p.x, p.y, g.strokeLen(code));
    for (const e of g.hostiles()) {
      if (e.spawnT > 0) continue;
      const w = e.d.dim >= 2 ? 2 : 1;
      if (s.dot) { if (near(e, { x: p.x + p.fx * s.reach, y: p.y + p.fy * s.reach }) <= s.r + e.r) n += w; }
      else if (ZHAN_INPUT.polyDist(e.x, e.y, pts) <= R.STROKE_W / 2 + e.r) n += w;
    }
    return n;
  }
  function keys(dx, dy) {
    g.keys.delete('KeyA'); g.keys.delete('KeyD'); g.keys.delete('KeyW'); g.keys.delete('KeyS');
    if (dx > 0.3) g.keys.add('KeyD'); else if (dx < -0.3) g.keys.add('KeyA');
    if (dy > 0.3) g.keys.add('KeyS'); else if (dy < -0.3) g.keys.add('KeyW');
  }
  // ---------- 一維 ----------
  function bot1() {
    const p = g.p, L = g.line, l = LINE.front(g, -1), r = LINE.front(g, 1);
    const t = [l, r].filter(Boolean).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (!t) { B.plan = []; return; }
    if (Math.sign(t.x - p.x) !== L.face && !L.k) LINE.turn(g, Math.sign(t.x - p.x));
    if (B.wait > 0 || L.stall > 0 || p.strokeCd > 0) return;
    const tgt = L.target; if (!tgt) return;
    write(tgt.seq[L.k]);
  }
  // ---------- 二維 ----------
  function bot2() {
    const p = g.p, foes = g.hostiles().filter(e => e.spawnT <= 0);
    let dx = 0, dy = 0, danger = false;
    for (const h of g.hz) {
      if (h.side === 'ally') continue;
      if (h.kind === 'line') {
        if (h.ay === h.by && Math.abs(p.y - h.ay) < 1.3) { dy += p.y <= h.ay ? -2 : 2; danger = true; }
        if (h.ax === h.bx && Math.abs(p.x - h.ax) < 1.3) { dx += p.x <= h.ax ? -2 : 2; danger = true; }
      } else if (h.kind === 'ring') { const d = near(p, h); if (d < h.R + 1.2) { dx += (p.x - h.x) / (d || 1) * 2; dy += (p.y - h.y) / (d || 1) * 2; danger = true; } }
      else if (h.kind === 'pool') { const d = near(p, h); if (d < h.r + 1) { dx += (p.x - h.x) / (d || 1) * 2; dy += (p.y - h.y) / (d || 1) * 2; danger = true; } }
      else if (h.kind === 'blob') { const d = near(p, h); if (d < 2) { const sp = Math.hypot(h.vx, h.vy) || 1; dx += -h.vy / sp; dy += h.vx / sp; danger = true; } }
      else if (h.kind === 'sweep') { const along = h.axis === 'h' ? p.x : p.y, c = (h.gap[0] + h.gap[1]) / 2; if (Math.abs(along - c) > 0.9) { if (h.axis === 'h') dx += Math.sign(c - p.x) * 3; else dy += Math.sign(c - p.y) * 3; danger = true; } }
    }
    if (g.boss && g.boss.flingT > 0) {   // 塗要甩墨：站到兩道之間，或閃
      const b = g.boss, n = b.d.fling || 8, a = Math.atan2(p.y - b.y, p.x - b.x), step = Math.PI * 2 / n;
      const k = Math.round((a - b.flingA) / step), off = U.angDiff(a, b.flingA + k * step), dd = near(p, b);
      if (dd < 7 && Math.abs(off) * dd < 0.9) { const s = off >= 0 ? 1 : -1; dx += -Math.sin(a) * s * 3; dy += Math.cos(a) * s * 3; danger = true; if (p.dashCd <= 0 && b.flingT < 0.25) g.dash(); }
    }
    for (const e of foes) if (e.d.dim === 1 && (e.st === 'wind' || e.st === 'charge')) { const n = [-e.u[1], e.u[0]], perp = (p.x - e.x) * n[0] + (p.y - e.y) * n[1]; if (Math.abs(perp) < 1.1) { dx += n[0] * Math.sign(perp || 1) * 2; dy += n[1] * Math.sign(perp || 1) * 2; danger = true; } }
    let nearest = null, nd = 1e9;
    for (const e of foes) { const d = near(p, e); if (d < nd) { nd = d; nearest = e; } }
    if (!danger && nearest) {
      const ux = (nearest.x - p.x) / (nd || 1), uy = (nearest.y - p.y) / (nd || 1), want = nearest.d.dim === 3 ? 2.6 : 1.4;
      const reach = ['H', 'S', 'P', 'N', 'D'].some(c => hits(c) > 0);
      if (nd < want - 0.5) { dx -= ux; dy -= uy; } else if (!reach || nd > want + 1.2) { dx += ux; dy += uy; }
    }
    if (!g.mob) { if (p.x < 1.5) dx += 0.8; if (p.x > R.W - 1.5) dx -= 0.8; }
    if (p.y < 1.5) dy += 0.8; if (p.y > R.H - 1.5) dy -= 0.8;
    keys(dx, dy);
    if (danger && p.dashCd <= 0 && Math.random() < 0.08) g.dash();
    if (B.wait > 0 || p.strokeCd > 0) return;
    if (B.plan.length) { write(B.plan.shift()); return; }
    // 正字：眼前的錯字
    const wrong = foes.filter(e => e.d.dim === 2 && R.SEQ[e.t] && near(e, p) <= 7 && ready(e.t)).sort((a, b) => near(a, p) - near(b, p))[0];
    if (wrong && nextOk(R.SEQ[wrong.t])) { B.plan = R.SEQ[wrong.t].split(''); write(B.plan.shift()); return; }
    const big = g.run.learned.indexOf('太') >= 0 ? '太' : '大', seq = R.SEQ[big];
    const close = foes.filter(e => near(e, p) < 3.4).length;
    if (close >= 3 && p.ink >= R.cost(seq, g.boon('心正')) + 16 && ready(big) && !g.buf.length) { B.plan = seq.split(''); write(B.plan.shift()); return; }   // 條還沒跑完就不寫（v0.13.13；v0.6 是次數用完）
    // v0.13.4 筆寫成字才落實：挑這一關字表裡（不是招、不耗墨）照現在的位置寫下去打得最多的字，整個字照人的速度寫出來（會寫錯）
    let best = null, bs = 0;
    // 挑期望打出最多的字：打到幾個 ×（1 ＋ 加成 × 筆數）× 每筆都寫對的機率 ÷ 筆數（寫得越長越容易錯、也越慢；手慢錯多的人會挑短的）
    const per = g.D().solid || R.SOLID.per;
    for (const ch of g.levelChars()) { if (g.run.learned.indexOf(ch) >= 0 || !ready(ch)) continue; const n = R.SEQ[ch].length; let s = 0; for (const c of R.SEQ[ch]) s += hits(c); s = s * (1 + per * n) * Math.pow(1 - err, n) / n; if (s > bs) { bs = s; best = ch; } }
    if (best && nextOk(R.SEQ[best])) { B.plan = R.SEQ[best].split(''); write(B.plan.shift()); }
  }
  // ---------- 三維 ----------
  function bot3() {
    const p = g.p, sp = g.space, S = R.SPACE, def = sp.def;
    let dx = 0, dy = 0, dz = 0, danger = false;
    for (const o of sp.orbs) { const dz0 = o.z - p.z; if (dz0 > -1 && dz0 < 4 && Math.hypot(o.x - p.x, o.y - p.y) < 1.4) { dx += Math.sign(p.x - o.x || 1) * 2; dy += Math.sign(p.y - o.y || 1); danger = true; } }
    for (const s of sp.sheets) { if (s.z - p.z < 8 && s.z > p.z - 1) { const cx = (s.hole[0] + s.hole[2]) / 2, cy = (s.hole[1] + s.hole[3]) / 2; dx += U.clamp(cx - p.x, -2, 2) * 2; dy += U.clamp(cy - p.y, -2, 2) * 2; danger = true; } }
    for (const b of sp.bolts) if (b.warn > 0 && Math.hypot(b.x - p.x, b.y - p.y) < b.r + 0.8) { const [nx, ny] = U.norm(p.x - b.x || 0.1, p.y - b.y); dx += nx * 3; dy += ny * 3; danger = true; }
    // 四維：沿 w 壓過來的降維——走進金色方盒子（x、y、z 都要對準）
    const hy = g.dim === 4; let dw = 0;
    if (hy) for (const s of sp.sheets) if (s.axis === 'w' && !s.passed && Math.abs(s.w - p.w) < 9) { const cx = (s.hole[0] + s.hole[2]) / 2, cy = (s.hole[1] + s.hole[3]) / 2, cz = (s.z0 + s.z1) / 2; dx += U.clamp(cx - p.x, -2, 2) * 2; dy += U.clamp(cy - p.y, -2, 2) * 2; dz = U.clamp(cz - p.z, -1, 1); danger = true; }
    let fireDz = 0;
    for (const f of sp.fires) if (p.z > f.z0 - 0.6 && p.z < f.z1 + 0.6) { fireDz = (p.z - f.z0 < f.z1 - p.z && f.z0 > 0.8) || f.z1 > S.Z - 2.5 ? -1 : 1; danger = true; }
    const live = g.foes.filter(e => e.live && e.spawnT <= 0 && !e.doomed);
    const melee = live.filter(e => e.kind === 'dot' || (e.kind === 'boss' && !e.shields.length)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z))[0];
    if (!danger && melee) { dz = U.clamp(melee.z - p.z, -1, 1); if (hy) dw = U.clamp((melee.w || 0) - p.w, -1, 1); const d = Math.hypot(melee.x - p.x, melee.y - p.y); if (d > 1.6) { dx += (melee.x - p.x) / d; dy += (melee.y - p.y) / d; } }
    if (!danger && !melee && !SPACE.targets(g).length) {   // 沒有寫得到的字
      // v0.13.16 四維：走向最近那一個——w 上太遠先沿 w 對過去（w 尺上畫著每個敵的 w，人看得到）、在身後就退。v0.13.15 以前只會往前走，
      // 敵在 w 上太遠就頂著牆空走幾十秒到幾分鐘、被墨點磨死。三維照舊（只在水氣裡看不見時往前走）：三維也走過去的話，慢手的機器人會自己撞進墨點堆
      const d4 = (e) => Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z, (e.w || 0) - p.w);
      const o = hy && live.filter(e => e.seq && e.seq.length >= 2).sort((a, b) => d4(a) - d4(b))[0];
      if (o && Math.abs((o.w || 0) - p.w) > R.HYPER.ghost - 1.5) dw = Math.sign((o.w || 0) - p.w);
      else if (o && o.z < p.z - 1.5) dz = -1;
      else if (live.some(e => !SPACE.seen(g, e))) dz = 1;   // 水氣裡看不見：往前走
    }
    if (fireDz) dz = fireDz;
    // 山：要穿牆就先走到洞口
    if (def.walls && Math.abs(dz) > 0.3) for (const w of def.walls) if ((w.z - p.z) * dz > 0 && Math.abs(w.z - p.z) < 1.5 && !SPACE.inHole(p, w.hole)) { const hx = (w.hole[0] + w.hole[2]) / 2, hy = (w.hole[1] + w.hole[3]) / 2; dx = U.clamp(hx - p.x, -1, 1) * 2; dy = U.clamp(hy - p.y, -1, 1) * 2; }
    // 有敵貼太近就往後退一點；風吹偏了就往回走
    for (const e of live) if (e.kind === 'float' && Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < 2.2 && !fireDz) { dz -= 1; }
    if (def.wind && !danger) { dx -= sp.wind[0] * 0.3; dy -= sp.wind[1] * 0.3; }
    keys(dx, dy);
    g.keys.delete('KeyQ'); g.keys.delete('KeyE'); g.keys.delete('Space'); g.keys.delete('KeyB'); g.keys.delete('KeyY'); g.keys.delete('KeyU');
    if (hy && Math.abs(dw) > 0.4) g.keys.add(dw > 0 ? 'KeyU' : 'KeyY');   // 對齊 w：Y／U 跟前後各走各的
    if (dz > 0.3) g.keys.add('KeyQ'); else if (dz < -0.3) g.keys.add('KeyE');
    if (B.wait > 0 || p.strokeCd > 0) return;
    if (B.plan.length) { write(B.plan.shift()); return; }
    const melee4 = () => { const cs = g.levelChars().filter(ready); if (!cs.length) return; const ch = cs[Math.floor(Math.random() * cs.length)]; if (!nextOk(R.SEQ[ch])) return; B.plan = R.SEQ[ch].split(''); write(B.plan.shift()); };   // v0.13.4 寫成字筆才落實
    if (g.boss && !g.boss.shields.length && SPACE.hittable(g, g.boss)) { melee4(); return; }   // 塗露出來了：先打它
    const ts = SPACE.targets(g).filter(e => ready(e.t)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z));
    if (ts.length && nextOk(ts[0].seq)) { B.plan = ts[0].seq.split(''); write(B.plan.shift()); return; }
    const inSlice = live.filter(e => SPACE.hittable(g, e));
    if (inSlice.length) melee4();
  }

  for (let r = 0; r < runs; r++) {
    localStorage.removeItem('xieyi.zhan.run');
    localStorage.setItem('xieyi.zhan.x13', '1'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1');   // v0.11：機器人當成教過十三筆（不然通透、爐火純青進三維先停在教學）；v0.13.13、v0.13.15 也當成走過第三、四章的教程
    g.newRun(diff, { prologue: false, tutorial: false });
    if (startDim > 1) g.enterDim(startDim, { tutorial: false });
    const dims = []; let dt0 = 0, hurtHp = 0, steps = 0, loopT = 0;
    let total = 0;
    let src = {};
    const hurt0 = g.hurt.bind(g); g.hurt = (d, s) => { const h = g.p.hp, res = hurt0(d, s); const lost = Math.max(0, h - g.p.hp); hurtHp += lost; total += lost; src[s] = (src[s] || 0) + lost; if (god) g.p.hp = g.p.hpMax; return res; };
    const mark = () => { dims.push({ dim: g.dim, page: g.dim >= 2 ? g.run.page : -1, t: Math.round(dt0), hp: Math.round(hurtHp), src: Object.entries(src).map(([k, v]) => k + Math.round(v)).join(' ') }); dt0 = 0; hurtHp = 0; src = {}; };
    while (steps < 60 * 60 * 40) {
      if (g.state === 'reward') { mark(); choose(); continue; }
      if (g.state === 'ascend') { mark(); g.ascendGo(); continue; }
      if (g.state === 'shift') { if (dt0 > 0.5) mark(); g.paused = false; g.update(1 / 30); continue; }
      if (g.state === 'win' || g.state === 'dead') { mark(); break; }
      g.paused = false;
      for (let i = 0; i < 4; i++) { g.update(1 / 60); steps++; dt0 += 1 / 60; B.wait -= 1 / 60; }
      if (g.state !== 'play') continue;
      if (g.dim === 1) bot1(); else if (g.dim === 2) bot2(); else bot3();
      if (++loopT % 300 === 0) await new Promise((res) => setTimeout(res, 0));
    }
    g.hurt = hurt0; B.plan = [];
    out.push({ result: g.state === 'win' ? 'win' : g.state === 'dead' ? 'dead@' + g.dim + (g.dim >= 2 ? '.' + (g.run.page + 1) : '') : 'timeout@' + g.dim + '.' + (g.run.page + 1), time: Math.round(g.run.time), zheng: g.run.zheng, kills: g.run.kills, casts: g.run.casts, dims, total: Math.round(total), bossLeft: g.state === 'dead' && g.boss ? Math.round(100 * g.boss.hp / g.boss.hpMax) + '%' + (g.boss.shields && g.boss.shields.length ? '盾' + g.boss.shields.length : '') : '' });
  }
  g.state = 'start';
  return out;
}, { runs, diff, gap, err, startDim, god, cdOver, killOver });

for (const r of result) {
  console.log(r.result.padEnd(10), 'time', String(r.time).padStart(4), 's  正字', String(r.zheng).padStart(3), ' 斃敵', String(r.kills).padStart(3), ' 成字', String(r.casts).padStart(3), ' 共掉命', r.total, r.bossLeft ? '（死時塗剩 ' + r.bossLeft + '）' : '');
  console.log('           ', r.dims.map(d => ['', '一維', '二維', '三維', '四維'][d.dim] + (d.page >= 0 ? '·' + (d.page + 1) : '') + ' ' + d.t + 's −' + d.hp + (process.env.SRC === '1' && d.src ? '[' + d.src + ']' : '')).join(' · '));
}
const wins = result.filter(r => r.result === 'win').length;
const avg = Math.round(result.reduce((s, r) => s + r.total, 0) / result.length);
console.log(`\n${diff}（每筆 ${gap} 息、寫錯 ${err * 100}%${god ? '、不死' : ''}）: ${wins}/${result.length} 寫完一卷 · 平均共掉命 ${avg}` + (errors.length ? '\nerrors: ' + errors.join(' | ') : ''));
await browser.close();
