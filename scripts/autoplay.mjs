// 自動對打：一個照規則打的簡單機器人，快轉跑完整卷，量每頁花多久、掉多少命、死在哪裡。調數值時用。
// 機器人只會：躲紅線紅圈墨池飛墨、離開散筆的線、找降維的缺口、挑打得到最多敵的那一筆、墨多時寫大（識了太就寫太）、維滿就升維。
// 它不會走位引怪，也不會刻意寫別的字，所以量出來的是「笨拙但不亂來的人」大概的處境。
// 用法：先 `python3 -m http.server 8123`，再 `NODE_PATH=$(npm root -g) node scripts/autoplay.mjs [局數] [難度] [url]`
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }

const runs = parseInt(process.argv[2] || '4', 10), diff = process.argv[3] || 'normal';
const url = (process.argv[4] || 'http://127.0.0.1:8123/index.html').replace(/\?.*$/, '');
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN, null, { timeout: 15000 });

const result = await page.evaluate(async ({ runs, diff }) => {
  const g = ZHAN.game, R = ZHAN.R, U = window.U, out = [];
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function choose() {   // 識字：愛挑範圍大的
    const pref = ['太', '天', '千', '火', '不', '十', '大', '三', '王', '斤', '本', '玉'];
    let best = 0, bs = -1;
    g.offers.forEach((o, i) => { const s = o.kind === 'char' ? 10 - Math.max(-1, pref.indexOf(o.ch)) * 0 + (pref.indexOf(o.ch) >= 0 ? 20 - pref.indexOf(o.ch) : 5) : (o.name === '骨力' || o.name === '墨池' ? 12 : 6); if (s > bs) { bs = s; best = i; } });
    g.choose(best);
  }
  function hits(code) {
    const p = g.p, s = R.STROKES[code]; let n = 0;
    for (const e of g.hostiles()) {
      if (e.spawnT > 0) continue;
      const w = e.d.dim >= 2 ? 2 : 1;
      if (code === 'D') { if (near(e, { x: p.x + p.fx * s.reach, y: p.y + p.fy * s.reach }) <= s.r + e.r) n += w; }
      else { const L = g.strokeLen(code) / 2; if (U.segDist(e.x, e.y, p.x - s.u[0] * L, p.y - s.u[1] * L, p.x + s.u[0] * L, p.y + s.u[1] * L) <= R.STROKE_W / 2 + e.r) n += w; }
    }
    return n;
  }
  function bot(B) {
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
      else if (h.kind === 'sweep') {
        const along = h.axis === 'h' ? p.x : p.y, c = (h.gap[0] + h.gap[1]) / 2;
        if (Math.abs(along - c) > 0.9) { if (h.axis === 'h') dx += Math.sign(c - p.x) * 3; else dy += Math.sign(c - p.y) * 3; danger = true; }
      }
    }
    for (const e of foes) if (e.d.dim === 1 && (e.st === 'wind' || e.st === 'charge')) {
      const n = [-e.u[1], e.u[0]], perp = (p.x - e.x) * n[0] + (p.y - e.y) * n[1];
      if (Math.abs(perp) < 1.1) { dx += n[0] * Math.sign(perp || 1) * 2; dy += n[1] * Math.sign(perp || 1) * 2; danger = true; }
    }
    let nearest = null, nd = 1e9;
    for (const e of foes) { const d = near(p, e); if (d < nd) { nd = d; nearest = e; } }
    if (!danger && nearest) {   // 打得到就站住，打不到就逼近
      const ux = (nearest.x - p.x) / (nd || 1), uy = (nearest.y - p.y) / (nd || 1), want = nearest.d.dim === 3 ? 2.6 : 1.4;
      const reach = ['H', 'S', 'P', 'N', 'D'].some(c => hits(c) > 0);
      if (nd < want - 0.5) { dx -= ux; dy -= uy; } else if (!reach || nd > want + 1.2) { dx += ux; dy += uy; }
    }
    // 離牆遠一點
    if (p.x < 1.5) dx += 0.8; if (p.x > R.W - 1.5) dx -= 0.8; if (p.y < 1.5) dy += 0.8; if (p.y > R.H - 1.5) dy -= 0.8;
    g.keys.clear();
    if (dx > 0.3) g.keys.add('KeyD'); else if (dx < -0.3) g.keys.add('KeyA');
    if (dy > 0.3) g.keys.add('KeyS'); else if (dy < -0.3) g.keys.add('KeyW');
    if (danger && p.dashCd <= 0 && Math.random() < 0.08) g.dash();
    if (p.wei >= R.P.weiMax && (g.boss || foes.length >= 5)) g.ascend();
    if (p.strokeCd > 0) return;
    if (B.plan.length) { g.stroke(B.plan.shift()); return; }
    const big = g.run.learned.indexOf('太') >= 0 ? 'HPND' : 'HPN', cost = R.cost(big, g.boon('心正'));
    const close = foes.filter(e => near(e, p) < 3.4).length;
    if (close >= 3 && p.ink >= cost + 16 && !g.buf.length) { B.plan = big.split(''); return; }
    let best = null, bs = 0;
    for (const c of ['H', 'S', 'P', 'N', 'D']) { const s = hits(c); if (s > bs) { bs = s; best = c; } }
    if (best) g.stroke(best);
  }
  // 量實際受的傷：命掉多少、墨甲扛多少（翻頁回的命不算）
  let hurtHp = 0, hurtInk = 0;
  const hurt0 = g.hurt.bind(g);
  g.hurt = (d, src) => { const h = g.p.hp, k = g.p.ink, r = hurt0(d, src); hurtHp += Math.max(0, h - g.p.hp); hurtInk += Math.max(0, k - g.p.ink); return r; };
  for (let r = 0; r < runs; r++) {
    localStorage.removeItem('xieyi.zhan.run');
    g.newRun(diff);
    const B = { plan: [] }, pages = [];
    let pt = 0, steps = 0, loopT = 0; hurtHp = 0; hurtInk = 0;
    const mark = () => { const o = { t: Math.round(pt), hp: Math.round(hurtHp), ink: Math.round(hurtInk) }; pt = 0; hurtHp = 0; hurtInk = 0; return o; };
    while (steps < 60 * 60 * 25) {   // 每局最多遊戲時間廿五分鐘
      if (g.state === 'reward') { pages.push(Object.assign({ page: g.run.page }, mark())); choose(); continue; }
      if (g.state === 'win' || g.state === 'dead') { pages.push(Object.assign({ page: g.run.page }, mark())); break; }
      g.paused = false;
      for (let i = 0; i < 4; i++) { g.update(1 / 60); steps++; pt += 1 / 60; }
      bot(B);
      if (++loopT % 400 === 0) await new Promise((res) => setTimeout(res, 0));
    }
    out.push({ result: g.state === 'win' ? 'win' : g.state === 'dead' ? 'dead@' + (g.run.page + 1) : 'timeout@' + (g.run.page + 1), time: Math.round(g.run.time), kills: g.run.kills, casts: g.run.casts, learned: g.run.learned.join(''), pages });
  }
  g.state = 'start';
  return out;
}, { runs, diff });

for (const r of result) {
  console.log(r.result.padEnd(9), 'time', String(r.time).padStart(4), 's  kills', String(r.kills).padStart(3), ' casts', String(r.casts).padStart(3), ' learned', r.learned);
  console.log('          pages:', r.pages.map(p => '頁' + (p.page + 1) + ' ' + p.t + 's 命−' + p.hp + ' 甲−' + p.ink).join(' · '));
}
const wins = result.filter(r => r.result === 'win').length;
console.log(`\n${diff}: ${wins}/${result.length} cleared` + (errors.length ? '\nerrors: ' + errors.join(' | ') : ''));
await browser.close();
