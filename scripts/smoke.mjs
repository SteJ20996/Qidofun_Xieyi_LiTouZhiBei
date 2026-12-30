// 冒煙測試：無頭瀏覽器裡跑一遍核心玩法（序章、一維教程、一維、二維的十筆與成字正字、紙背、莫比烏斯環、三維八胞、塗、成就、存讀檔、繁簡），截圖並檢查報錯。
// 用法：先 `python3 -m http.server 8123`，再 `NODE_PATH=$(npm root -g) node scripts/smoke.mjs [url] [outdir]`
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const { chromium } = pw;

const base = (process.argv[2] || 'http://127.0.0.1:8123/index.html').replace(/\?.*$/, '');
const out = process.argv[3] || 'shots';
fs.mkdirSync(out, { recursive: true });

// v0.13.12 起始頁的「新的一局」平常收成一張卡、存檔四格在「存檔」那一面、暫停面板分頁：測試要點的東西若收著，先把那一塊打開再點
// （只是讓它露出來，測的東西不變；收合本身另有專門的測試）
const REACH = (sel) => {
  const el = typeof sel === 'string' && document.querySelector(sel); if (!el || !window.ZHAN || !ZHAN.ui.openCard) return;
  const ui = ZHAN.ui, sp = document.getElementById('savepanel');
  if (el.closest('#savepanel')) { if (sp.classList.contains('hidden')) ui.openSaves(); return; }
  if (el.closest('#start') && ui.state.panel === 'savepanel') ui.closePanel();
  if (el.closest('#st-card') && !document.getElementById('st-card').classList.contains('open')) ui.openCard(true);
  const pg = el.closest('#pause .ppage'); if (pg && !pg.classList.contains('on')) ui.pausePage(pg.id.replace('ppg-', ''));
};
const reach = (p) => { const c = p.click.bind(p); p.click = async (sel, o) => { await p.evaluate(REACH, sel).catch(() => {}); return c(sel, o); }; return p; };
const browser = await chromium.launch();
const page = reach(await browser.newPage({ viewport: { width: 1280, height: 720 } }));
await page.addInitScript(() => { try { if (!sessionStorage.getItem('smoke.lesson')) localStorage.setItem('xieyi.zhan.lesson', 'off'); if (!sessionStorage.getItem('smoke.tut3')) localStorage.setItem('xieyi.zhan.tut3', '1'); if (!sessionStorage.getItem('smoke.tut4')) localStorage.setItem('xieyi.zhan.tut4', '1'); } catch (e) {} });   // v0.13.4 每一關開頭的筆順教程：測試裡先關掉（專門測它的那一段再打開）
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
const checks = [];
const ok = (name, cond, info) => checks.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : ''));
const merge = (arr) => { for (const c of arr) checks.push(c); };
const shot = (name) => page.screenshot({ path: out + '/' + name + '.png' });

// 每段測試在頁面裡跑；共用的小工具先掛上去
const HELPERS = `
  window.T = (function () {
    const g = ZHAN.game, R = ZHAN.R, checks = [];
    const ok = (name, cond, info) => checks.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : ''));
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (cond, ms) => { const t0 = performance.now(); while (!cond() && performance.now() - t0 < (ms || 6000)) await sleep(30); return cond(); };
    const reset = () => { const p = g.p; g.foes = []; g.hz = []; g.sp = g.sp.filter(s => s.kind === 'timer'); g.drops = []; g.boss = null; g.buf = []; g.pend = []; g.fork = null; g.marks = g.marks.filter(m => !m.ghost); g.bufT = 0; g.slowT = 0; g.tried = 0; g.keys.clear(); g.queued = null; g.flies = []; g.cool = {};   // v0.13.13 冷卻也清：每一項測試從字帖全亮開始
      p.hp = p.hpMax; p.ink = g.dim >= 2 ? p.inkMax : 0; p.iframe = 0; p.noT = 0; p.jade = 0; p.leap = null; p.rush = null; p.dashT = 0; p.dashCd = 0; p.flatT = 0; p.freeT = 0; p.strokeCd = 0; p.fx = 1; p.fy = 0; };
    // 二維：清場、凍結出陣（page：第幾關）
    const quiet = (pg) => { if (g.dim !== 2 || (pg !== undefined && g.run.page !== pg)) { g.dim = 2; g.run.dim = 2; g.startPage(pg || 0); } ZHAN.ui.closePanel(); g.state = 'play'; g.introT = 1e9; reset(); g.p.x = R.W / 2; g.p.y = R.H / 2; };
    // 一維：清場、凍結出陣
    const quietLine = () => { if (g.dim !== 1) g.enterDim(1, { tutorial: false }); g.tutor = null; g.state = 'play'; g.line.introT = 1e9; g.line.queue = []; g.line.stall = 0; g.line.k = 0; g.line.target = null; g.line.face = 1; reset(); g.p.x = R.W / 2; };
    // 三維：清場、凍結出陣（cell：第幾個胞）
    const quietSpace = (cell) => { if (g.dim !== 3 || (cell !== undefined && g.space.i !== cell)) { g.dim = 3; g.run.dim = 3; g.enterLevel(cell || 0); } ZHAN.ui.closePanel(); g.state = 'play'; g.space.introT = 1e9; g.space.queue = []; g.space.orbs = []; g.space.sheets = []; g.space.bolts = []; g.space.fires = []; g.space.wind = [0, 0]; g.space.windT = 1e9; g.space.boltT = 1e9; g.space.fireT = 1e9; g.space.done = false; reset(); g.p.x = R.SPACE.X / 2; g.p.y = R.SPACE.Y / 2; g.p.z = 3; };
    // 四維：清場、凍結出陣，人在 w 的正中
    const quietHyper = () => { if (g.dim !== 4) { g.dim = 4; g.run.dim = 4; g.run.page = 0; g.enterLevel(0); } ZHAN.ui.closePanel(); g.state = 'play'; g.space.introT = 1e9; g.space.queue = []; g.space.orbs = []; g.space.sheets = []; g.space.boltT = 1e9; g.space.fireT = 1e9; g.space.done = false; reset(); g.p.x = R.SPACE.X / 2; g.p.y = R.SPACE.Y / 2; g.p.z = 3; g.p.w = R.HYPER.N / 2; };
    const put = (t, x, y) => { const e = FOES.spawn(g, t, x, y, {}); e.spawnT = 0; return e; };
    const S = (code) => { g.p.strokeCd = 0; g.stroke(code); };
    // v0.13.4 筆先是虛的：測筆的形狀與效果時，寫一筆再直接落實（不加成字的倍數）
    const land = () => { for (const pe of g.pend.splice(0)) { if (g.dim >= 3) SPACE.solid(g, pe, 1); else g.solid2D(pe, 1); } g.buf = []; };
    const S1 = (code) => { const tc = g.tryCommit; g.tryCommit = () => {}; g.buf = []; g.pend = []; S(code); g.tryCommit = tc; land(); };   // 寫一筆、不管成不成字，直接落實
    const casts = []; g.on('cast', (c) => casts.push(c));
    const zh = []; g.on('zheng', (c) => zh.push(c));
    const toasts = []; g.on('toast', (o) => toasts.push(o.s));
    const achs = []; g.on('ach', (n) => achs.push(n));
    return { g, R, land, S1, checks, ok, sleep, until, quiet, quietLine, quietSpace, quietHyper, put, S, casts, zh, toasts, achs };
  })();`;
async function run(name, fn, arg) {
  try { const r = await page.evaluate(fn, arg); merge(r); }
  catch (e) { checks.push('FAIL ' + name + ' threw: ' + e.message.split('\n')[0]); }
}

try {
// ============ A. 起始頁與規則 ============
await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 });
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('xieyi.zhan.x13', '1'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); });   // v0.11：當成教過十三筆的老手（十三筆的教學另外測）
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN, null, { timeout: 15000 });
await page.waitForTimeout(800);
await shot('01-start');
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const R = ZHAN.R, I = ZHAN_INPUT, TS = SPACE.TESS;
  ok('start page: 力透紙背 / Through the Page, series, no rare 矟, an English line', [...document.querySelectorAll('#start h1 > span')].map(s => s.firstChild.nodeValue).join('') === '力透紙背' && /Through the Page/.test(document.querySelector('#start .entitle').textContent) && /寫意.*第二部/.test(document.querySelector('#start .series').textContent) && !/矟/.test(document.getElementById('start').textContent) && /You are 人/.test(document.querySelector('#start p.en:not(.entitle)').textContent));
  ok('no saved run on a clean slate: continue hidden (v0.13.12: the whole 續卷 line in the menu)', document.getElementById('st-live').classList.contains('hidden'));
  ok('fourteen achievements (v0.10.1: 筆走龍蛇 shelved in archive/), all still locked', document.querySelectorAll('#achrow .ach').length === 14 && R.ACH_ORDER.join() === '由點及線,由線及面,一字不差,力透紙背,表裡如一,由面及體,毫髮無傷,眼觀六路,耳聽八方,心領神會,登堂入室,入木三分,周而復始,臨池學書' && !document.querySelector('#achrow .ach.on'));
  ok('the old 八胞歸一 is read as 耳聽八方', R.ACH_OLD['八胞歸一'] === '耳聽八方');
  ok('v0.11.12: chapter 4 says what you see is your own 3D slice (not a projection), in all three languages', R.DIMS[4].lore.includes('三維切面') && /3D slice/.test(R.DIMS[4].loreEn) && R.DIMS[4].loreJa.includes('三次元の切り口') && !/投影/.test(R.DIMS[4].lore));
  ok('第四章 (4D) is a prototype level with a 四維樣板 button on the start page', R.DIMS[4].chapter === '第四章' && R.HYPER.levels.length === 3 && R.HYPER.ghost > R.HYPER.wSlice && !!document.getElementById('btn-4d'));
  ok('brush: every stroke is a calligraphic outline (head, body, turns, tail; no NaN)', R.STROKE_ORDER.filter(c => !R.STROKES[c].dot).every(c => { const sh = BRUSH.shape(c, R.STROKES[c].path.map(([a, b]) => [a * 100, b * 100]), 20, 1, 3); return sh.polys.length >= (BRUSH.PARTS[c].length > 1 ? 4 : 1) && sh.polys.every(P => P.length > 3 && P.every(q => isFinite(q[0]) && isFinite(q[1]))); }) && BRUSH.shape('H', [[0, 0], [100, 0]], 20).polys.length === 3);
  ok('brush: stroke icons are filled brush shapes, not polylines', ['H', 'Z', 'J', 'N'].every(c => { const h = ZHAN.ui.strokeSvg(c); return /fill="currentColor"/.test(h) && !/polyline/.test(h); }));
  ok('the cube net (one row of four, one above and below) fits on the page', (() => { const N = ZHAN.render.NET(); return N.x0 >= 0 && N.x0 + 4 * N.s <= R.W + 1e-9 && 3 * N.s <= R.H + 1e-9; })());
  ok('difficulty index: 爐火純青 100, 通透 60–70, 入門 25 (v0.13.11; v0.13.4 was 30), 故事 2 (v0.13.15, was 3; enemy speed ×0.45 since v0.11.1)', R.diffIndex('hard') === 100 && R.diffIndex('normal') >= 60 && R.diffIndex('normal') <= 70 && R.diffIndex('easy') === 25 && R.diffIndex('story') === 2 && R.DIFF.story.spd === 0.45, [R.diffIndex('story'), R.diffIndex('easy'), R.diffIndex('normal')]);
  ok('the four difficulty buttons show the names, and no index number anywhere a player looks', ['story', 'easy', 'normal', 'hard'].every(k => { const b = document.querySelector('[data-diff="' + k + '"]'); return b.textContent.trim() === R.DIFF[k].name && !/\d/.test(R.DIFF[k].desc) && !/Index/.test(R.DIFF[k].descEn); }) && R.DIFF.story.name === '故事' && R.DIFF.easy.name === '入門' && R.DIFF.normal.name === '通透' && R.DIFF.hard.name === '爐火純青');
  ok('chapters: prologue + 1D one level + 2D three (front, back, Möbius) + 3D eight cells', R.DIMS[0].chapter === '序章' && R.PAGES.length === 3 && R.PAGES[1].mirror && R.PAGES[2].mobius && R.SPACE.CELLS.length === 8);
  const C = R.SPACE.CELLS, key = (c) => c.cell[0] + c.cell[1];
  ok('the eight cells are the eight cells of a tesseract (±x ±y ±z ±w, each once)', new Set(C.map(key)).size === 8);
  ok('each next cell shares a face with the last (different axes)', C.every((c, i) => i === 0 || c.cell[0] !== C[i - 1].cell[0]));
  ok('opposite cells are the 先天八卦 opposite pairs (乾坤 震巽 坎離 艮兌)', ['乾坤', '震巽', '坎離', '艮兌'].every(pr => { const a = C.find(c => c.name === pr[0]), b = C.find(c => c.name === pr[1]); return a.cell[0] === b.cell[0] && a.cell[1] === -b.cell[1]; }));
  ok('rolling the tesseract brings each cell in turn to the inner (−w) position', C.every((c, i) => { const M = TS.orient(i), v = TS.apply(M, [0, 1, 2, 3].map(k => (k === 'xyzw'.indexOf(c.cell[0]) ? c.cell[1] : 0))); return Math.abs(v[3] + 1) < 1e-9; }));
  ok('ten strokes on keys 1–0', R.STROKE_ORDER.length === 10 && R.STROKE_ORDER.map(k => R.STROKES[k].key).join('') === '1234567890');
  ok('number keys map to strokes (1 橫 … 6 提 … 0 橫撇)', I.strokeFromKey('Digit1') === 'H' && I.strokeFromKey('Digit4') === 'D' && I.strokeFromKey('Digit6') === 'T' && I.strokeFromKey('Digit9') === 'J' && I.strokeFromKey('Digit0') === 'W' && I.strokeFromKey('Numpad0') === 'W');
  const notSame = R.WRITABLE.filter(ch => window.I18N.toHans(ch) !== ch);
  ok('every character the player writes is 繁簡一體 (the same in simplified)', notSame.length === 0, notSame);
  const proChars = [...new Set(PROLOGUE.STEPS.flatMap(s => (s.ex || '').split('').concat(s.ch ? [s.ch] : [], (s.items || []).map(it => it[2]))))];
  ok('every example character in the prologue is 繁簡一體 too', proChars.every(ch => window.I18N.toHans(ch) === ch), proChars.filter(ch => window.I18N.toHans(ch) !== ch));
  ok('the prologue writes only characters with a known stroke order and a drawing', PROLOGUE.STEPS.filter(s => s.ch).every(s => R.SEQ[s.ch] && PROLOGUE.GLYPHS[s.ch] && PROLOGUE.GLYPHS[s.ch].map(k => k[0]).join('') === R.SEQ[s.ch]));
  ok('2D spells: three strokes or more, all stroke orders unique', Object.keys(R.CHARS).every(c => R.SEQ[c].length >= 3) && new Set(Object.keys(R.CHARS).map(c => R.SEQ[c])).size === Object.keys(R.CHARS).length);
  ok('MOE stroke orders spot-check (火 上 木 口 寸 子 永 打)', R.SEQ['火'] === 'DPPN' && R.SEQ['上'] === 'SHH' && R.SEQ['木'] === 'HSPN' && R.SEQ['口'] === 'SZH' && R.SEQ['寸'] === 'HGD' && R.SEQ['子'] === 'WGH' && R.SEQ['永'] === 'DJWPN' && R.SEQ['打'] === 'HGTHG');
  ok('characters whose stroke order differs across the strait are left out (示 日 田 目 之 小)', ['示', '日', '田', '目', '之', '小'].every(c => !R.SEQ[c]));
  ok('1D uses only the first five strokes; 起 one-stroke, 承 two-stroke, 合 three-stroke characters, no character shared between stretches (v0.10.1)', R.LINE.arcs.every((a, i) => a.waves.every(w => [...w.chars].every(c => R.SEQ[c].length === i + 1 && [...R.SEQ[c]].every(k => R.BASIC.indexOf(k) >= 0)))) && new Set(R.LINE.arcs.map(a => a.chars).join('')).size === R.LINE.arcs.map(a => a.chars).join('').length && R.LINE.arcs[2].chars.length >= 6, R.LINE.arcs.map(a => a.chars));
  ok('every spell has an effect', Object.keys(R.CHARS).every(c => typeof FX[R.CHARS[c].fx] === 'function'));
  ok('no mouse-drag input any more (v0.7.1): strokes come from keys only', !I.strokeFromDrag && typeof ZHAN.game.dragStart !== 'function' && typeof ZHAN.game.dragEnd !== 'function');
  return c;
}));
await page.click('[data-lang="hans"]');
await page.waitForTimeout(200);
const hansTitle = await page.evaluate(() => [...document.querySelectorAll('#start h1 > span')].map(s => s.firstChild.nodeValue).join(''));
await shot('02-start-hans');
await page.click('[data-lang="hant"]');
await page.waitForTimeout(200);
ok('language toggle: 力透纸背 ↔ 力透紙背', hansTitle === '力透纸背' && await page.evaluate(() => [...document.querySelectorAll('#start h1 > span')].map(s => s.firstChild.nodeValue).join('')) === '力透紙背', hansTitle);

// ============ A2. 主頁背景：三份實機示範（v0.11.3；v0.11.4 由中心切三個 120° 的扇形、慢慢順時鐘轉；v0.11.5 切割線照草圖彎成漩渦、六十息一圈） ============
await page.waitForTimeout(1800);
await shot('01b-start-attract');
ok('start page background (v0.11.3; v0.13.12 shown at 0.5 on the right of the paper): three parts of the game itself behind the panel — 線 (1D), 面 (2D), 體 (3D) — each its own invincible demo run, the real game still on the start page', await page.evaluate(() => {
  const cv = document.getElementById('attract'), ink = document.getElementById('attract-ink'), Ls = ATTRACT.lanes || [];
  return ATTRACT.on && cv.classList.contains('on') && ink.classList.contains('on') && Math.abs(+getComputedStyle(cv).opacity - 0.5) < 0.02 && getComputedStyle(ink).pointerEvents === 'none' && document.getElementById('start').classList.contains('attract') && Ls.length === 3 && Ls.map(L => L.g.dim).join() === '1,2,3' && new Set(Ls.map(L => L.g)).size === 3 && Ls.every(L => L.g !== ZHAN.game && L.g.run.god && L.g.state === 'play') && ZHAN.game.state === 'start' && cv.getBoundingClientRect().width === innerWidth && getComputedStyle(cv).pointerEvents === 'none';
}));
{ const r = await page.evaluate(() => {
  const A = ATTRACT, TAU = Math.PI * 2, wrap = (d) => ((d % TAU) + TAU) % TAU, near = (a, b) => Math.abs(a - b) < 1e-6;
  const third = [0, 1, 2].every(k => near(wrap(A.lanes[k].a - A.lanes[(k + 1) % 3].a), TAU / 3));   // 線、面、體照逆時鐘排，各 120°
  const lines = A.divs.length === 3 && [0, 1, 2].every(k => near(wrap(A.laneAngle(k) - A.divAngle(k)), TAU / 6));   // 第 k 道線夾在第 k、k + 1 份之間
  const swirl = A.TWIST > 0.3 && [0, 1, 2].every(k => { const q = A.armPt(A.divAngle(k), innerHeight); return near(wrap(Math.atan2(q[1] - A.cy, q[0] - A.cx) - A.divAngle(k)), A.TWIST); }) && A.SPIN === 60;   // 線往外順時鐘彎（離中心一個畫面高偏 TWIST），六十息一圈
  let cover = true; for (let i = 0; i < 60; i++) { const x = Math.random() * innerWidth, y = Math.random() * innerHeight; if ([0, 1, 2].filter(k => A.inLane(k, x, y)).length !== 1) cover = false; }
  const focus = A.lanes.every(L => A.inLane(L.k, L.fx, L.fy));   // 每份的紙心在自己那一份裡（露在面板外那一塊的重心）
  const cut = A.cutPanel([0, 0, innerWidth, innerHeight]).every(q => q[2] <= A.pn.l + 4 || q[0] >= A.pn.r - 4 || q[3] <= A.pn.t + 4 || q[1] >= A.pn.b - 4);   // 面板底下不畫
  A.frame(1 / 30, true); const r0 = A.rot, T0 = A.T; A.T += 10; A.frame(1 / 30, true);   // 先走一步讓 rot 對上 T（戰鬥畫面不是每幀都重算），再量十息轉了多少
  const turned = Math.abs(wrap(A.rot - r0) - (10 + 1 / 30) / A.SPIN * TAU) < 1e-3 && A.lanes.every(L => near(wrap(L.a - A.laneAngle(L.k)), 0));   // 角度變大＝畫面上順時鐘
  A.T = T0 + 1 / 30;
  const sizes = A.lanes.every(L => L.r.cv.width === Math.round(innerWidth * A.k)) && A.cv.width === Math.round(innerWidth * A.k);
  const res = { third, lines, swirl, cover, focus, cut, turned, sizes };
  return Object.values(res).every(Boolean) ? true : JSON.stringify(res);
}); ok('…split from the centre into three 120° parts by three ink lines that write themselves outward and swirl clockwise like the user\'s sketch; the split turns clockwise once a minute (the pictures stay upright, each part\'s paper follows it); nothing is drawn under the panel', r === true, r); }
{
  const before = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
  await page.waitForTimeout(1500);
  ok('…it writes nothing (saves, best, achievements, difficulty) and makes no sound; the click goes to the panel, not the canvas', await page.evaluate((before) => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])) === before && SFX.muted === false && ATTRACT.lanes.every(L => L.g.run.time > 0) && document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('.panel') !== null, before));
}
{ const r = await page.evaluate(() => {
  const res = [];
  for (const L of ATTRACT.lanes) L.d.scenes.forEach((s, i) => {
    ATTRACT.scene(L, i); const g = L.g, n0 = L.strokes;
    for (let k = 0; k < 240; k++) ATTRACT.step(L, 1 / 30);
    res.push(g.dim === s.dim && g.run.page === s.page && g.state === 'play' && g.p.hp === g.p.hpMax && L.strokes > n0 ? 1 : [s.dim, s.page, g.dim, g.run.page, g.state, L.strokes - n0].join('/'));
  });
  return res.every(r => r === 1) && ATTRACT.errs === 0 ? true : res.filter(r => r !== 1).join(' ') || 'errs ' + ATTRACT.errs;
}); ok('…every scene of every lane plays without an error and the robot writes in it (the line\'s three stretches; front, back, Möbius; fire, thunder, 4D, 乾 with 塗)', r === true, r); }
ok('…each part changes scene on its own clock: a part that runs out fades and moves on, the two lines on either side of it swell and a ripple runs out along them (the third line stays still)', await page.evaluate(() => {
  ATTRACT.divs.forEach(D => { D.pulse = 0; });
  const L = ATTRACT.lanes[1], i0 = L.i; L.t = L.len - 0.2; ATTRACT.frame(1 / 30, true);
  const fading = ATTRACT.fadeOf(L) < 0.3, other = ATTRACT.lanes[0].i;
  L.t = L.len; ATTRACT.frame(1 / 30, true);
  const D = ATTRACT.divs;
  return fading && L.i === (i0 + 1) % L.d.scenes.length && ATTRACT.lanes[0].i === other && [D[0], D[1]].every(d => d.pulse > 0.5 && d.wave < 0.2) && D[2].pulse < 0.5;
}));

// ============ B. 序章（第一次落筆） ============
await page.click('#btn-new');
await page.waitForFunction(() => ZHAN.game.state === 'play' && ZHAN.game.dim === 0, null, { timeout: 5000 });
await page.evaluate(HELPERS);
await page.waitForTimeout(300);
await shot('03-prologue');
merge(await page.evaluate(() => {
  const { g, ok } = T;
  ok('a first game starts in the prologue (零維), panel showing', g.dim === 0 && !!g.pro && !document.getElementById('prologue').classList.contains('hidden'));
  ok('…and the background demo stops once a game starts', !ATTRACT.on && !document.getElementById('attract').classList.contains('on') && !document.getElementById('attract-ink').classList.contains('on') && !document.getElementById('start').classList.contains('attract'));
  ok('prologue: all ten keys open (I O P hidden), no bars, nothing can hurt you', [...document.querySelectorAll('#strokebar .sk:not(.x)')].every(b => !b.classList.contains('lock')) && [...document.querySelectorAll('#strokebar .sk.x')].every(b => b.classList.contains('hidden')) && document.getElementById('bars').classList.contains('hidden') && g.hurt(50) === false);
  return T.checks.splice(0);
}));
await page.keyboard.press('Enter'); await page.waitForTimeout(250);
ok('Enter leaves the intro: step 2 is the 橫 (1)', await page.evaluate(() => PROLOGUE.step(T.g).code === 'H'));
await page.keyboard.press('Digit2'); await page.waitForTimeout(250);
ok('the wrong key on a stroke step only explains, does not advance', await page.evaluate(() => PROLOGUE.step(T.g).code === 'H' && T.toasts.some(s => /這一步要橫/.test(s))));
await page.keyboard.press('Digit1');
await page.waitForFunction(() => T.g.pro.ok || PROLOGUE.step(T.g).code === 'S', null, { timeout: 3000 }).catch(() => {});
await shot('04-prologue-stroke');
ok('the right key draws the stroke from the point', await page.evaluate(() => (T.g.pro.ok || PROLOGUE.step(T.g).code === 'S') && T.g.marks.some(m => m.code === 'H')));
await page.waitForFunction(() => PROLOGUE.step(T.g).code === 'S', null, { timeout: 3000 }).catch(() => {});
ok('…then moves on by itself to 豎 (2)', await page.evaluate(() => PROLOGUE.step(T.g).code === 'S'));
await run('prologue', async () => {
  const { g, ok, S, sleep, until, toasts, achs } = T;
  const goto = (pred) => { while (g.pro && !pred(PROLOGUE.step(g))) PROLOGUE.next(g); };
  goto(s => s.kind === 'variant' && s.code === 'P');
  ok('variant steps show the stroke shapes with example characters (豎撇 in 川)', document.querySelectorAll('#pro-vis .var').length === 3 && /豎撇/.test(document.getElementById('pro-vis').textContent) && /川/.test(document.getElementById('pro-vis').textContent));
  ok('v0.13.4 each variant is drawn from the dictionary glyph of its example: the whole character faint, that one stroke inked and traced (川: 3 strokes, the first inked)', [...document.querySelectorAll('#pro-vis .var svg.vk')].length === 3 && (() => { const sv = document.querySelectorAll('#pro-vis .var svg.vk')[2]; return sv.querySelectorAll('path.ghost').length === 2 && sv.querySelectorAll('path.vk').length === 1 && sv.querySelector('mask path.drawn') && sv.querySelector('path.vk').getAttribute('d') === KAI['川'].d[0]; })());
  S('P'); ok('…and wait for that stroke’s key', g.pro.ok);
  goto(s => s.kind === 'rule' && s.ch === '十');
  ok('rule steps draw the character in a 米字格', !!document.querySelector('#pro-vis svg.pg'));
  const lit = () => [...document.querySelectorAll('#strokebar .sk.next')].map(b => b.dataset.code).join('');
  await sleep(80);
  ok('guided: only the next stroke’s key is lit, the other nine dim', document.getElementById('strokebar').classList.contains('guide') && lit() === 'H');
  S('S'); ok('writing 十 starting with 豎: told which key is lit, nothing to start over', g.pro.k === 0 && toasts.some(s => /第1筆是橫/.test(s) && /亮著/.test(s)));
  S('H'); await sleep(80); ok('…after 1, the light moves to 2 and the stroke row marks the current stroke', g.pro.k === 1 && lit() === 'S' && !!document.querySelector('#pro-vis .seq.guide i.cur') && /press the lit key: 2/.test(document.getElementById('pro-hint').textContent));
  S('P'); ok('a wrong key in the middle keeps what you wrote (序章是教)', g.pro.k === 1);
  S('S'); ok('先橫後豎: 1 then 2 writes 十', g.pro.ok && T.zh.indexOf('十') >= 0);
  goto(s => s.ch === '上');
  S('S'); S('H'); S('H'); ok('the exception 上: 2 1 1', g.pro.ok);
  goto(s => s.ch === '永');
  for (const c of 'DJWPN') S(c);
  ok('永 written with 4 9 0 3 5', g.pro.ok);
  await until(() => PROLOGUE.step(g) && PROLOGUE.step(g).kind === 'one', 3000);
  ok('the last step: complete the idiom 九九歸一 by writing 一', PROLOGUE.step(g).ch === '一' && /九九歸/.test(document.getElementById('pro-vis').textContent) && /九九歸一/.test(document.getElementById('pro-zh').textContent));
  S('H');
  await until(() => g.state === 'shift' || g.dim === 1, 3000);
  ok('prologue done: achievement 由點及線, and the point stretches into a line by itself', (g.state === 'shift' && g.shift.to === 1 || g.dim === 1) && achs.indexOf('由點及線') >= 0 && !!Game.achs()['由點及線']);
  ok('the achievement card pops up', !document.getElementById('achpop').classList.contains('hidden') && /由點及線/.test(document.getElementById('achpop-name').textContent));
  return T.checks.splice(0);
});
await shot('05-prologue-done');
await page.waitForTimeout(500);
await shot('06-shift01');
await page.waitForFunction(() => ZHAN.game.dim === 1 && ZHAN.game.state === 'play', null, { timeout: 5000 });
await page.waitForTimeout(300);

// ============ C. 一維的教程（序章寫過了：不再教按鍵） ============
merge(await page.evaluate(() => {
  const { g, ok } = T;
  ok('第一章 starts with the line tutorial', g.dim === 1 && !!g.tutor && !document.getElementById('coach').classList.contains('hidden'));
  ok('after the prologue the tutorial skips the key lessons', g.tutor.steps.every(s => !s.basics) && g.tutor.steps.length < TUTOR.STEPS.length);
  ok('tutorial step 1: 人 is you (Chinese and English)', /人/.test(document.getElementById('coach-zh').textContent) && /is you/.test(document.getElementById('coach-en').textContent));
  ok('stroke bar: 1–5 open, 6–0 locked in 一維 (I O P hidden)', [...document.querySelectorAll('#strokebar .sk:not(.x)')].map(b => b.classList.contains('lock') ? 0 : 1).join('') === '1111100000' && [...document.querySelectorAll('#strokebar .sk.x')].every(b => b.classList.contains('hidden')));
  ok('ink bar hidden in 一維', document.getElementById('ink-bar').classList.contains('hidden'));
  return T.checks.splice(0);
}));
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
ok('the next tutorial step puts a 十 on the right', await page.evaluate(() => T.g.tutor.step.id === 'shi' && T.g.foes.some(e => e.t === '十' && e.x > T.g.p.x)));
// 等「十」寫出來（成形）再按：機器忙時畫面慢、成形也慢，按早了筆落空（以前偶爾因此失敗）
await page.waitForFunction(() => T.g.foes.some(e => e.t === '十' && e.spawnT <= 0), null, { timeout: 4000 }).catch(() => {});
await page.keyboard.press('Digit1'); await page.waitForTimeout(400); await page.keyboard.press('Digit2'); await page.waitForTimeout(900);
ok('writing 1 then 2 corrects 十 (正字)', await page.evaluate(() => T.zh.filter(c => c === '十').length >= 2 && T.g.tutor.step.id === 'ren'), await page.evaluate(() => [T.zh, T.g.line.k, T.g.line.stall, T.g.line.queued, T.g.tutor && T.g.tutor.step.id, T.g.foes.map(e => e.t + '@' + e.x.toFixed(1) + '/' + e.spawnT.toFixed(2)), T.g.p.x, T.g.line.face, T.toasts.slice(-3)]));
await page.keyboard.press('Digit3'); await page.waitForTimeout(260);
ok('facing right, 撇 does nothing to the 人 on the left', await page.evaluate(() => T.g.foes.some(e => e.t === '人') && T.g.line.k === 0));
await page.waitForFunction(() => T.g.foes.some(e => e.t === '人' && e.spawnT <= 0), null, { timeout: 4000 }).catch(() => {});   // 同上：等「人」成形
await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(150);
await page.keyboard.press('Digit3'); await page.waitForTimeout(400); await page.keyboard.press('Digit5'); await page.waitForTimeout(900);
ok('← turns left; 3 then 5 corrects 人', await page.evaluate(() => T.zh.indexOf('人') >= 0 && T.g.tutor.step.id === 'rule'));
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
await page.evaluate(async () => {   // 左右各一個：照它們的字寫
  const { g, S, sleep } = T;
  for (let n = 0; n < 2 && g.tutor; n++) {
    await T.until(() => g.foes.some(e => e.spawnT <= 0), 3000);
    const e = g.foes.find(f => f.spawnT <= 0); LINE.turn(g, Math.sign(e.x - g.p.x));
    for (const c of e.seq) { S(c); await sleep(60); }
    await sleep(200);
  }
});
await page.waitForTimeout(700);
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
merge(await page.evaluate(() => {
  const { g, ok } = T;
  ok('tutorial finished: remembered, coach hidden, the waves begin', !g.tutor && localStorage.getItem('xieyi.zhan.tut') === '1' && document.getElementById('coach').classList.contains('hidden') && g.line.introT > 0 && g.line.introT < 2);
  return T.checks.splice(0);
}));

// ============ D. 一維 ============
await run('line', async () => {
  const { g, R, ok, quietLine, S, sleep, until, toasts } = T;
  quietLine();
  const p = g.p, L = g.line;
  const a = LINE.spawnOne(g, '十', 1, { x: p.x + 3, form: 0, still: true }), b = LINE.spawnOne(g, '人', 1, { x: p.x + 5, form: 0, still: true });
  ok('only the front enemy on the facing side is the target', LINE.front(g, 1) === a);
  S('P'); ok('a wrong stroke: back to the start, a stall, the enemy lunges', L.k === 0 && L.stall > 0 && a.x < p.x + 3 && toasts.some(s => /錯筆/.test(s)));
  S('H'); ok('a stroke during the stall is held (筆滯), not lost', L.k === 0 && L.queued === 'H' && toasts.some(s => s === '筆滯'));
  await until(() => L.stall <= 0 && L.k === 1, 2000);
  ok('…and lands by itself when the stall ends: 十 is one stroke in', L.k === 1 && L.queued === null, [L.k, L.stall]);
  S('S');
  ok('the right strokes in order: 十 is corrected', !a.live && T.zh.indexOf('十') >= 0);
  ok('the next one in the queue becomes the target', LINE.front(g, 1) === b);
  quietLine();
  const c = LINE.spawnOne(g, '二', -1, { x: p.x - 3, form: 0, still: true });
  S('H'); S('H'); ok('facing right, the 二 on the left is untouched', c.live);
  LINE.turn(g, -1); S('H'); S('H'); ok('turn left and write it: corrected', !c.live);
  quietLine();
  S('T'); ok('keys 6–0 are locked in 一維', toasts.some(s => /升維後才開/.test(s)));
  quietLine();
  const f1 = LINE.spawnOne(g, '一', 1, { x: p.x + 6, form: 0, spd: 1 }), f2 = LINE.spawnOne(g, '丨', 1, { x: p.x + 6.3, form: 0, spd: 3 });
  await sleep(1500);
  ok('enemies on a line queue up: the fast one stays behind', f2.x - f1.x >= R.LINE.gap - 0.01, [f1.x, f2.x]);
  await until(() => p.hp < p.hpMax, 6000);
  ok('the front enemy hurts you when it reaches you', p.hp < p.hpMax);
  ok('no ink armor in 一維: the full hit lands', Math.abs(p.hpMax - p.hp - R.LINE.hit * g.foeMul('dmg')) < 0.01 || p.hp <= p.hpMax - R.LINE.hit, p.hp);
  ok('you cannot walk through an enemy', p.x <= f1.x - R.LINE.stop + 0.01);
  const r = ZHAN.render, k0 = L.killed;
  ok('第一章 has three stretches (起承合), two waves each, 120° apiece', R.LINE.arcs.map(a => a.name).join('') === '起承合' && R.LINE.arcs.every(a => a.waves.length === 2) && R.LINE.arcs.map(a => a.deg).join() === '120,240,360' && L.arc === 0);
  L.killed = Math.round(L.total / 2); ok('the line curls as you clear it: half of 起 is a sixth of a circle (60°)', Math.abs(r.curlTarget(g) - 1 / 6) < 0.03, r.curlTarget(g));
  L.arc = 1; L.killed = L.total; ok('…all of 承 done: two thirds (240°)', Math.abs(r.curlTarget(g) - 2 / 3) < 0.01); L.arc = 0;
  const a0 = r.lineAt(0, 1), a1 = r.lineAt(R.W, 1), am = r.lineAt(R.W / 2, 1);
  ok('…and fully cleared, its two ends meet: a closed circle (the page will come from inside it)', Math.hypot(a0[0] - a1[0], a0[1] - a1[1]) < 1 && Math.abs(am[0] - a0[0]) < 1 && am[1] > a0[1]);
  L.killed = k0;
  return T.checks.splice(0);
});
await page.evaluate(() => { T.quietLine(); const g = T.g; LINE.spawnOne(g, '人', 1, { x: g.p.x + 3.5, form: 0, still: true }); LINE.spawnOne(g, '十', 1, { x: g.p.x + 5, form: 0, still: true }); LINE.spawnOne(g, '丿', -1, { x: g.p.x - 4, form: 0, still: true }); T.S('P'); });
await page.waitForTimeout(250);
await shot('07-line');
await run('ascend12', async () => {
  const { g, ok, quietLine, until, achs } = T;
  quietLine();
  const wrong0 = g.run.lineWrong;
  // 起寫完：轉場（線停在 120°），進承、存檔記第二段；承寫完進合；合寫完才升維（v0.10）
  const clearArc = () => { g.line.wave = g.line.waves.length - 1; g.line.queue = []; g.line.introT = 0; g.line.done = false; g.foes = []; };
  clearArc(); await until(() => g.state === 'shift', 2000);
  ok('起 cleared: a stretch transition (arc), not the ascent', g.state === 'shift' && g.shift.kind === 'arc' && g.shift.page === 1 && JSON.parse(localStorage.getItem('xieyi.zhan.run')).page === 1);
  ok('…the line holds at 120° through the transition', Math.abs(ZHAN.render.curlTarget(g) - 1 / 3) < 0.01);
  await until(() => g.state === 'play' && g.line && g.line.arc === 1, 4000);
  ok('…then 承 starts: stretch 2, the curl carries on from 120°, banner names it', g.line.arc === 1 && g.run.page === 1 && Math.abs(ZHAN.render.curlTarget(g) - 1 / 3) < 0.01 && /承/.test(document.getElementById('banner') ? document.getElementById('banner').textContent : '承'));
  quietLine(); clearArc(); await until(() => g.state === 'play' && g.line && g.line.arc === 2, 6000);
  ok('承 cleared: on to 合 (stretch 3)', g.line.arc === 2 && JSON.parse(localStorage.getItem('xieyi.zhan.run')).page === 2);
  quietLine(); clearArc();
  await until(() => g.state === 'ascend', 3000);
  const held = document.getElementById('ascend').classList.contains('hidden');
  ok('第一章 cleared: 維 full, achievement 由線及面, waiting to ascend', g.state === 'ascend' && g.p.wei === 100 && achs.indexOf('由線及面') >= 0);
  await until(() => !document.getElementById('ascend').classList.contains('hidden'), 2600);
  ok('v0.13.24 落款: the ring closes, the seal 由線及面 lands at its lower right, then the ascend card comes (held till then, at most 2 s)', held && !!VIVID.seal && VIVID.seal.ch === '由線及面' && VIVID.seal.x1 >= 9 && !document.getElementById('ascend').classList.contains('hidden'));
  ok('the save now points at 二維', JSON.parse(localStorage.getItem('xieyi.zhan.run')).dim === 2);
  ok('wrong strokes on the line were counted, so no 一字不差 this time', wrong0 > 0 && achs.indexOf('一字不差') < 0 && !Game.achs()['一字不差'], wrong0);
  return T.checks.splice(0);
});
await page.keyboard.press('Space');
await page.waitForTimeout(900);
await shot('08-shift12');
await page.waitForFunction(() => ZHAN.game.dim === 2 && ZHAN.game.state === 'play', null, { timeout: 5000 });
await page.waitForTimeout(300);
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  ok('Space ascends: 二維 (正面) with an explanation card (game paused)', ZHAN.game.dim === 2 && ZHAN.game.run.page === 0 && !document.getElementById('dimcard').classList.contains('hidden') && ZHAN.game.paused);
  ok('二維 opens all ten strokes and the ink bar (I O P still hidden)', [...document.querySelectorAll('#strokebar .sk:not(.x)')].every(b => !b.classList.contains('lock')) && [...document.querySelectorAll('#strokebar .sk.x')].every(b => b.classList.contains('hidden')) && !document.getElementById('ink-bar').classList.contains('hidden'));
  ok('the 維 bar starts the new chapter from zero (it used to stick at 99%)', ZHAN.game.p.wei < 5 && !/99/.test(document.getElementById('wei-num').textContent), [ZHAN.game.p.wei, document.getElementById('wei-num').textContent]);
  return c;
}));
await page.keyboard.press('Enter');
await page.waitForTimeout(200);

// ============ E. 二維：十筆 ============
await page.evaluate(HELPERS);
await run('strokes2d', async () => {
  const { g, R, ok, quiet, put, sleep } = T;
  const S = (c) => T.S1(c);   // v0.13.4 寫一筆、直接落實：只測筆的形狀與效果
  quiet(0);
  const p = g.p, hit = (e) => !e.live || e.hp < e.hpMax;
  let e = put('丶', p.x + 1.8, p.y); S('H'); ok('橫 hits on your row', hit(e));
  e = put('丶', p.x, p.y + 1.4); S('S'); ok('豎 hits the column', hit(e));
  e = put('丶', p.x + 1.0, p.y - 1.0); S('P'); ok('撇 hits up-right', hit(e));
  quiet(0); e = put('丶', p.x - 1.0, p.y - 1.0); S('N'); ok('捺 hits up-left', hit(e));
  quiet(0); e = put('丶', p.x + 1.05, p.y); S('D'); ok('點 lands in front', !e.live);
  quiet(0); let f = put('十', p.x + 1.0, p.y - 1.0); f.hp = f.hpMax = 1000; S('T'); ok('提 (6) stuns', f.stunT > 0 && Math.abs(1000 - f.hp - 9) < 1e-6, 1000 - f.hp);
  ok('提 is quick: half the stroke wait', Math.abs(g.p.strokeCd - R.P.strokeCd * 0.5) < 0.001);
  quiet(0); f = put('十', p.x + 1.26, p.y + 0.6); f.hp = f.hpMax = 1000; S('Z'); ok('橫折 (8) hits the corner side and hits hard (15)', Math.abs(1000 - f.hp - 15) < 1e-6, 1000 - f.hp);
  quiet(0); f = put('十', p.x, p.y + 1.2); f.hp = f.hpMax = 1000; f.stunT = 5; const d0 = Math.hypot(f.x - p.x, f.y - p.y); S('G');
  await sleep(300); ok('豎鉤 (7) pulls toward you', Math.hypot(f.x - p.x, f.y - p.y) < d0 && f.hp < 1000);
  quiet(0); f = put('十', p.x - 1.2, p.y - 1.2); f.hp = f.hpMax = 1000; S('J'); ok('橫折鉤 (9) hits along its top', f.hp < 1000);
  quiet(0); f = put('十', p.x - 0.6, p.y + 0.6); f.hp = f.hpMax = 1000; S('W'); ok('橫撇 (0) sweeps down-left', f.hp < 1000);
  quiet(0); f = put('一', p.x, p.y + 1.5); f.hp = f.hpMax = 1000; S('S'); ok('豎 纏: slows', f.slowT > 0);
  quiet(0); f = put('一', p.x + 1.2, p.y + 1.2); f.hp = f.hpMax = 1000; S('N'); ok('捺 推: knocks back', Math.hypot(f.kx, f.ky) > 5);
  return T.checks.splice(0);
});
// ============ v0.13.4 虛筆：寫成這一關字表裡的字，筆才落實（使用者：玩家不能只靠單筆禦敵） ============
await run('ghost', async () => {
  const { g, R, ok, quiet, quietSpace, put, sleep } = T;
  quiet(0); const p = g.p;
  let e = put('丶', p.x + 1.8, p.y); e.hp = e.hpMax = 1000; T.S('H');
  const gm = g.marks[g.marks.length - 1];
  ok('v0.13.4 a lone stroke is a ghost: it leaves a faint mark and does not hurt', e.hp === 1000 && gm.ghost && g.pend.length === 1 && g.buf.join('') === 'H');
  T.S('S');   // 十：一、丨
  g.tryCommit(true);
  ok('…finish a character of this level (十 = 1 2) and those strokes land where they were written: the enemy on the 橫 is hit, the marks turn solid', e.hp < 1000 && !gm.ghost && !g.pend.length && !g.buf.length);
  const d3 = 1000 - e.hp;
  ok('…a landed stroke hits 1 + 0.25 × (strokes in the character) times as hard: 十 (2 strokes) is 1.5×', Math.abs(d3 - R.STROKES.H.dmg * 1.5) < 1e-6, d3);
  quiet(0); e = put('丶', p.x + 1.8, p.y); e.hp = e.hpMax = 1000; g.marks = [];
  T.S('T');   // 提：這一關沒有哪個字以提開頭
  ok('v0.13.4 a stroke that cannot start any character of this level falls away at once (no harm, nothing kept)', e.hp === 1000 && !g.buf.length && !g.pend.length && g.marks.length === 1 && g.marks[0].fall && !g.marks[0].ghost);
  quiet(0); e = put('丶', p.x + 1.8, p.y); e.hp = e.hpMax = 1000; g.marks = [];
  T.S('H'); T.S('H'); T.S('S'); T.S('T');   // 干（1 1 2）寫好，再一筆接不上：先提筆成字，提是下一個字的第一筆（這裡接不成，就掉）
  ok('v0.13.4 a finished character followed by a stroke that cannot extend it is formed first (干 lands); the extra stroke falls', e.hp < 1000 && !g.buf.length && g.marks.filter(m => m.fall).length === 1);
  {   // v0.13.17 故事、入門多等 extWait 的字（十 還接得成 土）：接著寫一筆接不上的，照樣先提筆成字。以前 extWait 擋住成字、十整個散掉，手慢的人寫完「王」（還接得成「玉」）接著寫永遠成不了
    const was0 = g.run.diff; g.run.diff = 'story';
    quiet(0); e = put('丶', p.x + 1.8, p.y); e.hp = e.hpMax = 1000; g.marks = [];
    T.S('H'); T.S('S'); T.S('P');   // 十，接著是「人」的撇（接不成土）
    ok('v0.13.17 Story/Beginner: a finished character that could still grow (十 → 土) is formed at once when the next stroke cannot extend it; that stroke starts the next character', e.hp < 1000 && g.buf.join('') === 'P' && g.pend.length === 1 && !g.marks.some(m => m.fall), { hp: e.hp, buf: g.buf.join(''), fall: g.marks.filter(m => m.fall).length });
    g.bufWait = 99; g.tryCommit(true); g.run.diff = was0;
  }
  {   // v0.13.18 二維的墨點也咬一口就散（照三維 v0.13.17）：不算你斃的、不掉墨、不推字帖的條；斃了它照舊掉墨
    quiet(0); g.marks = []; p.ink = 0; p.jade = 0; p.hp = p.hpMax; p.iframe = 0;
    const k0 = g.run.kills, dr0 = g.drops.length, bite = put('丶', p.x + 0.3, p.y); bite.hp = bite.hpMax = 1e9;
    await T.until(() => p.hp < p.hpMax, 1500); const hp1 = p.hp; await sleep(2200);
    ok('v0.13.18 a 2D ink dot bites once and splatters: one bite, gone, not your kill, no ink dropped', hp1 < p.hpMax && p.hp === hp1 && !bite.live && g.foes.indexOf(bite) < 0 && g.run.kills === k0 && g.drops.length === dr0, [p.hpMax, hp1, p.hp, bite.live, g.run.kills - k0, g.drops.length - dr0]);
    quiet(0); const dr1 = g.drops.length, kd = put('丶', p.x + 3, p.y); kd.stunT = 1e9; g.killFoe(kd);
    ok('…a dot you strike down still drops its ink', g.drops.length > dr1, g.drops.length - dr1);
  }
  const want2 = new Set([...g.run.learned, ...'十人大土口寸干刃子巾夕']);
  ok('v0.13.4 the 2D character list: your spells plus the chapter’s eleven wrong characters', g.levelChars().length === want2.size && g.levelChars().every(c => want2.has(c)), g.levelChars().join(''));
  // 故事、入門寫錯寬容（使用者選乙）：寫到一半、接不上的那一筆只散它自己，前面的留著
  quiet(0); e = put('丶', p.x + 1.8, p.y); e.hp = e.hpMax = 1000; g.marks = [];
  const was = g.run.diff; g.run.diff = 'easy';
  T.S('H'); T.S('T');
  const kept = g.buf.join('') === 'H' && g.pend.length === 1 && g.fork && g.fork.code === 'T';
  T.S('S'); g.bufWait = 99; g.tryCommit(true);   // 入門寫好的字還接得成更長的字（十 → 土）會多等一下：這裡直接提筆
  ok('v0.13.4 Story and Beginner forgive a wrong stroke: it waits aside, the next stroke continues the 橫 (1 then 2 still makes 十) and the wrong one falls away', kept && e.hp < 1000 && !g.buf.length && !g.fork && g.marks.filter(m => m.fall).length === 1, { kept, hp: e.hp });
  quiet(0); g.marks = []; g.run.diff = 'easy';
  T.S('S'); T.S('P'); T.S('N');   // 寫了一豎（口、巾的開頭），改寫「人」：撇接不上豎，先擱著；捺跟它接得成「人」→ 舊的那一豎散掉，人照寫
  g.bufWait = 99; g.tryCommit(true);
  ok('…and if the next stroke goes with the one set aside (changing your mind: 撇 then 捺 = 人), the old stroke falls and the new character is written with nothing lost', !g.buf.length && !g.fork && g.marks.filter(m => m.fall).length === 1 && g.marks.filter(m => !m.fall && !m.ghost).length === 2);
  {   // v0.13.20 擱著的那一筆也可能是新字的第二筆：殘下一橫一豎（木的開頭）再寫「斤」，頭一撇被木接走、第二撇擱著；下一筆跟「撇撇」接得成斤 → 那一撇跟著帶過去。以前全散、又殘下一橫一豎，斤永遠寫不成
    quietSpace(0); g.run.diff = 'easy'; g.space.chars = ['木', '斤']; g.marks = [];
    T.S('H'); T.S('S'); T.S('P'); T.S('P');
    const fk = g.fork && g.fork.code === 'P' && g.buf.join('') === 'HSP';
    T.S('H');
    const mid = g.buf.join('') === 'PPH' && g.pend.length === 3 && !g.fork && g.marks.filter(m => m.fall).length === 2;
    T.S('S');
    ok('v0.13.20 Story and Beginner: a new character that starts inside leftover strokes still gets written (橫豎 left over, then 斤: the first 撇 is carried over, the 橫豎 fall)', fk && mid && g.cdLeft('斤') > 0 && !g.buf.length, { fk, mid, cd: g.cdLeft('斤'), buf: g.buf.join(''), fork: g.fork });
    g.cool = {}; g.marks = []; g.buf = []; g.pend = []; g.fork = null;
    T.S('H'); T.S('S'); T.S('P'); T.S('D'); T.S('N');   // 寫木寫錯一筆（點），再補捺：照舊只散那一點，木照寫
    ok('…a plain slip is still forgiven the old way (木 with a stray 點: the 點 falls, 木 is written)', g.cdLeft('木') > 0 && g.marks.filter(m => m.fall).length === 1, { cd: g.cdLeft('木'), fall: g.marks.filter(m => m.fall).length, buf: g.buf.join('') });
    // v0.13.21 下一筆同時接得上前面的、也接得上擱著的：兩種讀法都留著，等下一筆（§2.53）
    g.space.chars = ['方', '牛']; g.cool = {}; g.marks = []; g.buf = []; g.pend = []; g.fork = null;
    T.S('P'); T.S('D'); T.S('H');   // 殘下一撇（牛的開頭），寫「方」：點擱著，橫來了「撇橫」「點橫」都接得上
    const two = g.buf.join('') === 'PH' && g.rival() && g.rival().join('') === 'DH' && !g.marks.some(m => m.fall);
    T.S('J');   // 橫折鉤只接得上「點橫」：改照方，那一撇散掉
    const took = g.buf.join('') === 'DHJ' && !g.fork && g.marks.filter(m => m.fall).length === 1;
    T.S('P');
    ok('v0.13.21 Story and Beginner: when the next stroke fits both the strokes before and the one set aside, both readings stay until a stroke decides (撇 left over, then 方: 點 waits, 橫 fits 撇橫 and 點橫, 橫折鉤 picks 方 and the 撇 falls)', two && took && g.cdLeft('方') > 0 && !g.buf.length, { two, took, cd: g.cdLeft('方'), buf: g.buf.join('') });
    g.cool = {}; g.marks = []; g.buf = []; g.pend = []; g.fork = null;
    T.S('P'); T.S('D'); T.S('H'); T.S('H'); T.S('S');   // 寫「牛」寫錯一筆（點）：點橫也接得成方的開頭，可是下一橫只接得上撇橫
    ok('…and a plain slip still goes the old way when the next stroke decides it (牛 with a stray 點: 橫 fits both, the second 橫 only fits 牛, the 點 falls, 牛 is written)', g.cdLeft('牛') > 0 && g.cdLeft('方') === 0 && g.marks.filter(m => m.fall).length === 1, { cd: g.cdLeft('牛'), fall: g.marks.filter(m => m.fall).length });
    g.space.chars = ['左', '牛']; g.cool = {}; g.marks = []; g.buf = []; g.pend = []; g.fork = null;
    T.S('H'); T.S('P'); T.S('H'); T.S('H'); T.S('S');   // 殘下一橫，寫「牛」：撇橫接成「左」的開頭，第二橫擱著，豎讓「橫撇橫豎」（左）與「撇橫橫豎」（牛）都活著
    const pair = g.buf.join('') === 'HPHS' && g.rival() && g.rival().join('') === 'PHHS';
    g.tryCommit(true); const waited = g.cdLeft('牛') === 0 && g.buf.length === 4;   // 入門停了筆多等一個空檔（跟寫好的字還接得成更長的字一樣）
    g.tryCommit(true);
    ok('…and when the pen stops and only the other reading is a whole character, it is written after the same extra wait (橫 left over, then 牛: 左 is still half-written, 牛 is whole)', pair && waited && g.cdLeft('牛') > 0 && g.cdLeft('左') === 0 && !g.buf.length && !g.fork, { pair, waited, cd: g.cdLeft('牛'), buf: g.buf.join('') });
    g.cool = {}; g.marks = []; g.buf = []; g.pend = []; g.fork = null;
    T.S('H'); T.S('P'); T.S('H'); T.S('H'); T.S('S'); T.S('P');   // 不停筆接著寫下一個字：下一筆兩種都接不上，牛先成字、這一撇是下一個字的第一筆
    ok('…and without stopping, the next stroke that fits neither writes 牛 first and starts the next character', g.cdLeft('牛') > 0 && g.buf.join('') === 'P', { cd: g.cdLeft('牛'), buf: g.buf.join('') });
    // 另一種讀法丟掉照常讀法前面兩筆以上：下一筆兩種都接不上時不搶先成字，照常的接著擱下一筆（殘下撇點橫，寫「本」：頭兩筆被讀成「干」，以前「干」先成字、「本」永遠寫不成）
    g.space.chars = ['合', '干', '本']; g.cool = {}; g.marks = []; g.buf = []; g.pend = []; g.fork = null;
    T.S('P'); T.S('N'); T.S('H'); T.S('H'); T.S('S');
    const wide = g.buf.join('') === 'PNHS' && g.rival() && g.rival().join('') === 'HHS';
    T.S('P'); T.S('N'); T.S('H'); g.tryCommit(true); g.tryCommit(true);
    ok('…and when the other reading would throw away two or more strokes of the usual one, it does not jump ahead on a stroke that fits neither (撇 捺 橫 left over, then 本: its first two strokes read as 干, but 本 is written)', wide && g.cdLeft('本') > 0 && g.cdLeft('干') === 0, { wide, rv: g.rival() && g.rival().join(''), cdBen: g.cdLeft('本'), cdGan: g.cdLeft('干'), buf: g.buf.join('') });
    quiet(0);
  }
  g.run.diff = 'normal'; quiet(0); g.marks = [];
  T.S('H'); T.S('T');
  ok('…on Advanced a wrong stroke breaks the character: both strokes fall', !g.buf.length && g.marks.filter(m => m.fall).length === 2);
  g.run.diff = was;
  // 三維：這一關挑好的一組字，敵身上的字只從這一組出；虛筆照樣掃掉飛墨
  quietSpace(0);
  const sp = g.space;
  ok('v0.13.4 3D: each level picks its own small set (five 4-stroke, four 5-stroke) and enemies only carry those', sp.p4.length === 5 && sp.p5.length === 4 && sp.chars.length === 9 + (g.extraOn() ? 4 : 0) && g.levelChars().length === sp.chars.length && [...Array(30)].every(() => sp.chars.indexOf(SPACE.pickChar(g, R.SPACE.chars4)) >= 0 && sp.chars.indexOf(SPACE.pickChar(g, R.SPACE.chars5)) >= 0));
  const orb = { x: p.x + 1, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, t: 0 }; sp.orbs.push(orb); g.buf = []; g.pend = [];
  T.S('H');
  ok('v0.13.4 3D: a ghost stroke still sweeps ink orbs off your sheet (only blocks, does not hurt)', sp.orbs.indexOf(orb) < 0 && g.pend.length <= 1);
  return T.checks.splice(0);
});
await page.evaluate(() => { T.quiet(0); const g = T.g; for (const c of ['H', 'Z', 'G', 'J', 'W']) T.S(c); T.put('口', g.p.x + 5, g.p.y - 3); T.put('寸', g.p.x - 6, g.p.y + 2); });
await page.waitForTimeout(400);
await shot('09-2d-front');

// ============ F. 二維：成字與正字 ============
await run('chars2d', async () => {
  const { g, R, ok, quiet, put, S, casts, zh, until, toasts } = T;
  quiet(0); casts.length = 0;
  const p = g.p;
  S('S'); S('Z'); S('H'); ok('2 8 1 → 口: four walls around you', casts[0] === '口' && g.sp.filter(s => s.kind === 'wall' && s.look === 'box').length === 4);
  ok('口 costs 12 ink (four per stroke)', Math.abs(p.ink - (p.inkMax - 12)) < 0.01, p.ink);
  quiet(0); casts.length = 0; let e = put('十', p.x + 4, p.y); e.hp = e.hpMax = 1000;
  S('H'); S('G'); S('D'); ok('1 7 4 → 寸: the nearest enemy takes 70', casts[0] === '寸' && Math.abs(1000 - e.hp - 70) < 1e-6, 1000 - e.hp);
  quiet(0); casts.length = 0; S('S'); S('Z'); await T.sleep(1200); S('H'); ok('a pause in the middle of 口 (1.2 s) keeps the strokes: 口 still forms', casts.join('') === '口', casts);
  quiet(0); casts.length = 0; S('S'); S('Z'); await until(() => !g.buf.length, 5000); ok('…but a half-written character is dropped after about three seconds', g.buf.length === 0 && casts.length === 0);
  quiet(0); casts.length = 0; S('H'); S('P'); S('N'); ok('1 3 5 → 大', casts.join('') === '大');
  g.run.learned.push('太', '干', '王', '玉');
  quiet(0); casts.length = 0; S('H'); S('P'); S('N'); ok('with 太 known, 大 waits for the brush to lift', casts.length === 0);
  await until(() => casts.length > 0, 2000); ok('…and comes after the pause', casts.join('') === '大');
  quiet(0); casts.length = 0; S('H'); S('P'); S('N'); S('D'); ok('1 3 5 4 → 太', casts.join('') === '太');
  quiet(0); casts.length = 0; S('H'); S('H'); S('S'); S('H'); S('D'); ok('1 1 2 1 4 → 玉 (干 and 王 are on the way, not cast)', casts.join('') === '玉', casts);
  g.run.learned = R.START_CHARS.slice();
  quiet(0); casts.length = 0; p.ink = 5; S('S'); S('Z'); S('H'); ok('not enough ink: fizzles, costs nothing', casts.length === 0 && p.ink === 5 && toasts.some(s => /墨不足/.test(s)));
  quiet(0); zh.length = 0; e = put('刃', p.x + 5, p.y + 3);
  S('J'); S('P'); S('D'); ok('9 3 4 → 刃 corrects the 刃 enemy, free of ink', !e.live && zh.indexOf('刃') >= 0 && p.ink === p.inkMax);
  quiet(0); zh.length = 0; e = put('子', p.x + 11.5, p.y);
  S('W'); S('G'); S('H'); g.tryCommit(true); ok('a 錯字 too far away is not corrected', e.live);
  quiet(0); zh.length = 0; casts.length = 0; e = put('大', p.x + 4, p.y + 4);
  S('H'); S('P'); S('N'); ok('大 is a spell you know and the 大 enemy is near: both happen', !e.live && casts.indexOf('大') >= 0 && zh.indexOf('大') >= 0);
  g.run.learned = Object.keys(R.CHARS);
  quiet(0); p.ink = 20; g.cast('才'); ok('才 costs 12 and gives 30 ink', Math.abs(p.ink - 38) < 0.01, p.ink);
  quiet(0); e = put('十', p.x + 4, p.y); e.hp = e.hpMax = 1000; g.cast('合'); ok('合 pulls and stuns', e.stunT > 0 && Math.hypot(e.kx, e.ky) > 5);
  quiet(0); g.cast('子'); ok('子 leaves a decoy', !!g.decoy() && g.decoy().ch === '子');
  quiet(0); g.cast('夕'); ok('夕 slows enemy time', g.slowT > 0);
  quiet(0); g.cast('干'); ok('干: a short shield', p.noT > 0 && g.hurt(10) === false);
  quiet(0); g.hz.push({ kind: 'pool', side: 'foe', x: 3, y: 3, r: 1.3, warn: 0, t: 0, life: 5, dmg: 2, tick: 0, hit: new Set() }); g.cast('巾'); ok('巾 wipes enemy ink', g.hz.length === 0);
  quiet(0); e = put('十', p.x + 3, p.y); e.hp = e.hpMax = 1000; let f = put('十', p.x - 6, p.y); f.hp = f.hpMax = 1000; g.cast('中'); ok('中 strikes the nearest', e.hp < 1000 && f.hp < 1000);
  quiet(0); e = put('十', p.x + 2, p.y + 0.3); e.hp = e.hpMax = 1000; g.cast('刃'); ok('刃 cleaves in front', Math.abs(1000 - e.hp - 48) < 1e-6);
  g.run.learned = R.START_CHARS.slice();
  return T.checks.splice(0);
});

// ============ F2. 畫面更生動（v0.13.24，src/vivid.js、src/motion.js）：只畫、不動規則 ============
await run('vivid', async () => {
  const { g, R, ok, quiet, put, S, until, sleep, casts, zh } = T, V = VIVID, rd = ZHAN.render, p = g.p, cv = document.getElementById('world');
  MOTION.set('full');
  ok('v0.13.24 VIVID hangs on the main game only (the start-page demo games are other Game objects)', V.g === g && V.rd === rd && !rd.bare);
  // 乙 成字：招字照楷書的中線一筆一筆寫出來，原本的浮字讓給它，寫完交給 look.js 留在紙上
  quiet(0); casts.length = 0; V.reset(); S('H'); S('P'); S('N'); await until(() => casts.length > 0, 2000);   // 大 還接得成 太：停一下才成字
  const w = V.fx.find(f => f.k === 'write');
  ok('v0.13.24 乙 a cast character is written out stroke by stroke (大, three strokes)', casts[0] === '大' && !!w && w.ch === '大' && w.n === 3);
  const K = rd.keepList(g), b = g.blooms[g.blooms.length - 1];
  ok('…the plain floating 成字 glyph gives way to it (marked as kept, so look.js does not lay a second one)', !!b && K.seen.has(b));
  await until(() => w.kept, 3000);
  ok('…then soaks into the paper: look.js keeps one 大 at that slant', K.list.some(o => o.k === 'cast' && o.ch === '大' && o.rot === w.rot));
  // 甲 落筆：落實的筆暈開一層、收筆甩出墨點落成斑；打中的敵往打的方向濺
  ok('v0.13.24 甲 a stroke that lands spreads a halo and flicks droplets that dry into stains', V.stains.some(s => s.k === 'halo') && (V.fx.some(f => f.k === 'drop') || V.stains.some(s => s.k === 'dot')));
  quiet(0); V.reset(); let e = put('十', p.x + 3, p.y); e.hp = e.hpMax = 1000; g.hitFoe(e, 30, {});
  ok('v0.13.24 甲 a hit splashes droplets in the enemy colour, 丁 and the enemy recoils', !!e._vh && e._vh.dx > 0 && V.fx.filter(f => f.k === 'drop' && f.kind === 'foe').length >= 4);
  // 丁 敵有身體：出手前壓低
  quiet(0); e = put('寸', p.x + 4, p.y); e.st = 'wind'; e.stT = 99; e.cd = 99; await sleep(450);
  ok('v0.13.24 丁 an enemy winding up crouches (wider, lower)', !!e._vf && !!e._vf.X && e._vf.X.sy < 0.95 && e._vf.X.sx > 1.03, e._vf && e._vf.X);
  // 丙 正字：字落定、朱圈照筆勢圈上去，畫完才留在紙上
  quiet(0); zh.length = 0; V.reset(); e = put('刃', p.x + 5, p.y + 3); S('J'); S('P'); S('D');
  const z = V.fx.find(f => f.k === 'zheng');
  ok('v0.13.24 丙 a corrected 錯字 lands and gets a red circle', zh[0] === '刃' && !!z && z.ch === '刃' && !e.live);
  await until(() => z.kept, 3000);
  ok('…and stays on the paper with that circle', rd.keepList(g).list.some(o => o.k === 'zheng' && o.ch === '刃' && o.a0 === z.a0));
  // 戊 落款：一關寫完，紙的右下角蓋上這一章的印
  quiet(0); V.reset(); g.pageDone = true; await until(() => !!V.seal, 1500);
  ok('v0.13.24 戊 a page cleared stamps the chapter seal 由面及體 at the paper\'s lower right', !!V.seal && V.seal.ch === '由面及體' && V.seal.wx > rd.camX + R.W * 0.8 && V.seal.wy > R.H * 0.8);
  g.pageDone = false; await sleep(80);
  ok('…and it goes when the page goes on', !V.seal);
  // 莫比烏斯環：墨斑照 proj 換到人這一份，上下顛倒（跟敵一樣）
  quiet(2); V.reset(); await sleep(60);
  V.stains.push({ k: 'dot', x: p.x + 12, y: 3, r: 0.1, rgb: '28,26,23', w: [1, 1, 1, 1, 1, 1], t0: performance.now() / 1000, life: 9 });
  p.x -= 8; await sleep(60);
  const q = rd.proj(g, [V.stains[0].x, V.stains[0].y]);
  ok('v0.13.24 on the Möbius strip a stain half a loop away is drawn on your side, upside down', !!q && Math.abs(q[1] - rd.sy(R.H - 3)) < 1 && V.stains.length === 1, q);
  // 少動：不放大、不抖、墨點不飛；印與墨斑照留
  quiet(0); V.reset(); MOTION.set('less');
  ok('v0.13.24 Reduced motion: stored as xieyi.zhan.motion, html.less-motion, the renderer goes still', localStorage.getItem('xieyi.zhan.motion') === 'less' && document.documentElement.classList.contains('less-motion') && rd.still === true);
  casts.length = 0; S('H'); S('P'); S('N'); await until(() => casts.length > 0, 2000); await sleep(80);
  ok('…a cast does not zoom the page, and the flicked ink lands at once (no flying drops)', cv.style.transform === '' && !V.fx.some(f => f.k === 'drop') && V.stains.some(s => s.k === 'dot'));
  g.pageDone = true; await until(() => !!V.seal, 1500); ok('…the seal is still stamped', !!V.seal); g.pageDone = false;
  const sk = document.querySelector('#strokebar .sk'); sk.classList.add('hit'); await sleep(30);
  const fade = getComputedStyle(sk, '::after').animationName; sk.classList.remove('hit');
  MOTION.set('full'); sk.classList.add('hit'); await sleep(30);
  const drop = getComputedStyle(sk, '::after').animationName; sk.classList.remove('hit');
  ok('v0.13.24 庚 a pressed stroke key drops ink into its cell (reduced motion: it just fades)', drop === 'sk-drop' && fade === 'sk-fade', [drop, fade]);
  MOTION.set(''); ok('…unset again, it follows the system', localStorage.getItem('xieyi.zhan.motion') === null && MOTION.pref() === '' && !document.documentElement.classList.contains('less-motion'));
  // 庚 命條：扣掉的那一截停一下再退
  quiet(0); await sleep(120); p.hp = p.hpMax * 0.5; await sleep(150);
  const lag = document.getElementById('hp-lag'), a1 = +lag.style.opacity, l1 = parseFloat(lag.style.getPropertyValue('--lag'));
  await until(() => lag.style.opacity === '0', 2500);
  ok('v0.13.24 庚 the life bar keeps the lost part pale for a moment, then lets it go', a1 === 1 && l1 > 0.9 && lag.style.opacity === '0', [a1, l1]);
  quiet(0); V.reset();
  return T.checks.splice(0);
});
// 暫停面板「畫面動態」：四語、按了就換、存著
merge(await page.evaluate(async () => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const row = document.getElementById('pause-motion'), bs = [...row.querySelectorAll('[data-motion]')];
  ok('v0.13.24 pause panel: 畫面動態 row with 全開 and 少動, labelled in four languages', bs.length === 2 && [row.querySelector('.plab'), ...bs, row.querySelector('.pnote')].every(el => el && el.dataset.en && el.dataset.ja && el.dataset.vi));
  ZHAN.ui.setPause(true); ZHAN.ui.pausePage('set'); bs[1].click(); await new Promise(r => setTimeout(r, 60));
  const a = MOTION.less() && bs[1].classList.contains('on') && localStorage.getItem('xieyi.zhan.motion') === 'less';
  bs[0].click(); await new Promise(r => setTimeout(r, 60));
  const b = !MOTION.less() && bs[0].classList.contains('on') && localStorage.getItem('xieyi.zhan.motion') === 'full';
  MOTION.set(''); ZHAN.ui.setPause(false);
  ok('…clicking switches it and remembers the choice', a && b);
  return c;
}));

// ============ G. 二維：敵、合字、紙背、莫比烏斯環、塗 ============
await run('foes2d', async () => {
  const { g, R, ok, quiet, put, until, sleep, S, achs } = T;
  const p = g.p;
  quiet(0);
  let e = put('一', p.x + 6, p.y); e.cd = 0; const y0 = e.y;
  await until(() => e.st === 'charge' || p.hp < p.hpMax, 4000);
  ok('散筆 一 on your row charges along its line', e.st === 'charge' || p.hp < p.hpMax);
  ok('…without leaving its row', Math.abs(e.y - y0) < 0.6);
  quiet(0); g.wave = 0; put('一', 4, 4); put('丨', 4.6, 4.2); await sleep(1800);
  ok('no merging in the first waves of the front', !g.foes.some(f => f.t === '十'));
  quiet(0); g.wave = 2; put('一', 4, 4); put('丨', 4.6, 4.2);
  await until(() => g.foes.some(f => f.t === '十'), 4000); ok('from the third wave: 一 + 丨 merge into 十', g.foes.some(f => f.t === '十'));
  quiet(0); g.wave = 2; put('一', 4, 10); put('十', 4.7, 10.1);
  await until(() => g.foes.some(f => f.t === '土'), 4000); ok('一 + 十 merge into 土 (three strokes)', g.foes.some(f => f.t === '土'));
  quiet(0); e = put('口', p.x + 3, p.y); e.cd = 0;
  await until(() => g.hz.some(h => h.kind === 'ring'), 3000); ok('錯字 口 rings', g.hz.some(h => h.kind === 'ring'));
  quiet(0); e = put('寸', p.x + 2.2, p.y); e.cd = 0;
  await until(() => e.st === 'lunge' || p.hp < p.hpMax, 3000); ok('錯字 寸 lunges', e.st === 'lunge' || p.hp < p.hpMax);
  // 紙背
  quiet(0); for (const c of 'HSPN') S(c);
  ok('strokes written on the front are kept to bleed through', g.trace.length >= 4);
  quiet(1);
  ok('the back is mirrored', g.mirror && !g.mob);
  e = put('丿', p.x + 3, p.y);
  ok('on the back a stray 丿 lies like 捺 (its axis is mirrored)', e.mirror && e.u[0] > 0 && e.u[1] > 0);
  e = put('口', p.x + 3, p.y);
  ok('錯字 on the back are mirror images', e.mirror === true);
  // 莫比烏斯環的轉場（v0.8.4）：扭成環、鏡頭降到「人」站的環面、攤成這一關的紙；最後一幀就是這一關的畫面
  {
    quiet(1); g.levelShift('mobius', 2);
    ok('Möbius transition: twist into a ring, then descend to the surface (5.8 s)', g.state === 'shift' && g.shift.kind === 'mobius' && g.shift.T >= 5);
    const cv = ZHAN.render.cv, c2 = cv.getContext('2d'), snap = () => c2.getImageData(0, 0, cv.width, cv.height).data, fr = [];
    const diff = (A, B) => { let s = 0, n = 0; for (let i = 0; i < A.length; i += 16) { s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); n += 3; } return s / n; };
    g.update = () => {}; let err = null;
    try { for (const t of [0.5, 2.8, 3.4, 3.9, 4.4, 4.9, g.shift.T - 0.01]) { g.shift.t = t; ZHAN.render.draw(g); fr.push(snap()); } } catch (x) { err = x.message; }
    delete g.update; g.shift.t = g.shift.T; g.afterShift(); g.foes = []; g.boss = null; g.introT = 99; ZHAN.render.draw(g);
    const lvl = snap(), d0 = err ? 0 : diff(fr[1], lvl), d1 = err ? 99 : diff(fr[fr.length - 1], lvl);   // fr[1]：剛扭成環
    ok('…the ring looks nothing like the page, the last frame is the page itself (same paper, 人, little ring)', !err && g.mob && d0 > 5 && d1 < 1, [err, d0.toFixed(2), d1.toFixed(2)]);
  }
  // 莫比烏斯環
  quiet(2);
  ok('the Möbius level has no left or right edge', g.mob && (g.clampX(-5, 0) === -5));
  g.keys.add('KeyD'); await sleep(2500); g.keys.delete('KeyD');
  ok('walking right goes past the paper’s width', p.x > R.W, p.x);
  const far = put('十', p.x + 20, 3); far.cd = 1e9; far.st = 'rest'; far.stT = 1e9; g.wrapAll();
  ok('an enemy more than half a lap away is seen from the other side: one lap back, upside down', Math.abs(far.x - (p.x + 20 - R.MOBIUS.L)) < 1e-6 && Math.abs(far.y - (R.H - 3)) < 1e-6 && far.flip === true);
  quiet(2); g.introT = 0.05;
  await until(() => g.boss && g.boss.spawnT <= 0, 4000);
  const B = g.boss; ok('塗 waits on the Möbius strip', !!B && B.t === '塗');
  B.hp = B.hpMax * 0.45; B.sweepT = 0.1;
  await until(() => g.hz.some(h => h.kind === 'sweep'), 4000); ok('below half: 降維 sweep with a gap, only across the strip', g.hz.some(h => h.kind === 'sweep') && g.hz.filter(h => h.kind === 'sweep').every(h => h.axis === 'h'));
  g.hz = []; p.hp = p.hpMax; p.ink = 0; p.iframe = 0;
  g.hz.push({ kind: 'sweep', side: 'foe', axis: 'h', pos: p.y - 1, speed: 6, gap: [p.x - 1.5, p.x + 1.5], dmg: 30, warn: 0, t: 0, hit: new Set() });
  await until(() => !g.hz.some(h => h.kind === 'sweep'), 4000); ok('in the gap: unharmed', p.hp === p.hpMax);
  {   // v0.13.19 白掃一遍：躲過的降維讓塗淡一層（R.FOES['塗'].sweepCost）；挨了那一掃不算；最少留 1（最後一下留給人）；同一次甩墨最多中一團
    const sw = (a, b) => ({ kind: 'sweep', side: 'foe', axis: 'h', pos: p.y - 1, speed: 6, gap: [p.x + a, p.x + b], dmg: 30, warn: 0, t: 0, hit: new Set(), by: B, cost: B.d.sweepCost });
    const gone = () => until(() => !g.hz.some(h => h.kind === 'sweep'), 4000);
    g.hz = []; B.atkT = 1e9; B.sweepT = 1e9; B.hp = B.hpMax * 0.45; B.phase = 2; const h0 = B.hp, n0 = T.toasts.length;
    g.hz.push(sw(-1.5, 1.5)); await gone();
    ok('v0.13.19 a dodged sweep (you in the gap) costs 塗 3% of its HP, with a 題字 the first time', B.d.sweepCost === 0.03 && Math.abs(h0 - B.hp - B.hpMax * 0.03) < 0.01 && T.toasts.slice(n0).some(s => /^白掃一遍/.test(s)) && g.texts.some(t => t.s === '淡'), [h0, B.hp]);
    const h1 = B.hp; p.hp = p.hpMax; p.iframe = 0; g.hz.push(sw(5, 8)); await gone();
    ok('…a sweep that hits you costs 塗 nothing', B.hp === h1 && p.hp < p.hpMax, [h1, B.hp, p.hp]);
    B.phase = 3; B.hp = 1.5; p.hp = p.hpMax; g.hz.push(sw(-1.5, 1.5)); await gone();
    ok('…never below 1 HP: the last blow is yours', B.hp === 1 && B.live && g.boss === B, B.hp);
    let nb = 0; const hurt0 = g.hurt; g.hurt = function (d, k) { const r = hurt0.call(this, d, k); if (r && k === 'blob') nb++; return r; };
    g.hz = []; p.x = B.x; p.y = B.y; p.iframe = 0; p.hp = p.hpMax; B.touchCd = 1e9; B.flingA = 0; FOES.bossAct(g, B, 'fling'); await sleep(400); delete g.hurt;
    ok('…one fling hits you at most once, even standing inside 塗 (all six used to land in the same frame)', nb === 1 && g.hz.filter(h => h.kind === 'blob').length >= 4, [nb, g.hz.filter(h => h.kind === 'blob').length]);
  }
  g.hz = []; for (const f of g.foes.slice()) if (f !== B) { f.live = false; g.dropFoe(f); }
  g.hitFoe(B, 1e7, {});
  await until(() => g.state === 'ascend', 4000);
  ok('塗 dies → 第二章 cleared → achievement 由面及體 → waiting for 三維', g.state === 'ascend' && achs.indexOf('由面及體') >= 0 && JSON.parse(localStorage.getItem('xieyi.zhan.run')).dim === 3);
  return T.checks.splice(0);
});
// 環打完 → 正方體（v0.8.5）：鏡頭升起看到環、從接縫剪開、分六格、撕兩格排成展開圖、摺成正方體；第一幀就是剛打完的那一張
merge(await page.evaluate(() => {
  const { g, ok } = T, cv = ZHAN.render.cv, c2 = cv.getContext('2d'), snap = () => c2.getImageData(0, 0, cv.width, cv.height).data;
  const diff = (A, B) => { let s = 0, n = 0; for (let i = 0; i < A.length; i += 16) { s += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); n += 3; } return s / n; };
  g.foes = []; g.hz = []; g.sp = []; g.drops = []; g.marks = []; g.flies = []; g.texts = []; g.boss = null; g.shake = 0; if (g.fx) g.fx = [];
  g.update = () => {}; ZHAN.render.draw(g); const A = snap(), px = g.p.x;
  g.ascendGo(); let err = null, B = null, mid = null;
  try { for (const t of [0, 0.5, 1.2, 1.7, 2.2, 2.6, 4.0, g.shift.T - 0.01]) { g.shift.t = t; ZHAN.render.draw(g); if (t === 0) B = snap(); if (t === 2.6) mid = snap(); } } catch (x) { err = x.message; }
  const T0 = g.shift.T, d0 = err ? 99 : diff(A, B), d1 = err ? 0 : diff(A, mid);
  g.state = 'ascend'; g.shift = null; delete g.update;   // 退回去，下面照舊按空白鍵
  ok('ring → cube: the first frame is the Möbius page just cleared (人 at x=' + px.toFixed(1) + '), then the ring is cut, torn into six squares and folded (7 s)', !err && T0 >= 6 && d0 < 2 && d1 > 5, [err, T0, d0.toFixed(2), d1.toFixed(2)]);
  return T.checks.splice(0);
}));
await page.keyboard.press('Space');
await page.waitForTimeout(1000);
await shot('10-shift23');
await page.waitForFunction(() => ZHAN.game.dim === 3 && ZHAN.game.state === 'play', null, { timeout: 9000 });
await page.waitForTimeout(200);
ok('三維 opens with its explanation card', await page.evaluate(() => !document.getElementById('dimcard').classList.contains('hidden')));
await page.keyboard.press('Enter');
await page.waitForTimeout(200);

// ============ H. 三維：正方體與八胞 ============
await page.evaluate(HELPERS);
await run('space', async () => {
  const { g, R, ok, quietSpace, S, sleep, until, zh } = T;
  const SS = R.SPACE;
  quietSpace(0);
  const p = g.p;
  g.keyDown('Space'); await sleep(400); g.keyUp('Space');
  ok('Space moves forward (deeper)', p.z > 3.5, p.z);
  const z1 = p.z; g.keyDown('KeyB'); await sleep(400); g.keyUp('KeyB');
  ok('B moves back', p.z < z1 - 0.5, p.z);
  { const z2 = p.z; g.keyDown('KeyQ'); await sleep(400); g.keyUp('KeyQ'); const z3 = p.z; g.keyDown('KeyE'); await sleep(400); g.keyUp('KeyE');
    ok('v0.13.13 Q moves forward, E moves back (Space/B still work)', z3 > z2 + 0.5 && p.z < z3 - 0.5, { z2, z3, z: p.z }); }
  { g.keyDown('KeyQ'); g.keyDown('KeyE'); ok('v0.13.13 Q and E together cancel out', g.inputDepth() === 0); g.keyUp('KeyQ'); g.keyUp('KeyE'); }
  const x0 = p.x, y0 = p.y; g.keyDown('KeyD'); g.keyDown('KeyW'); await sleep(300); g.keyUp('KeyD'); g.keyUp('KeyW');
  ok('WASD still move up/down/left/right on the page', p.x > x0 + 0.5 && p.y < y0 - 0.5);
  quietSpace(0);
  const near = SPACE.spawn(g, 'float', { ch: '中', x: p.x + 1.5, y: p.y, z: p.z + 0.4, form: 0 }), far = SPACE.spawn(g, 'float', { ch: '月', x: p.x + 1.5, y: p.y, z: p.z + 6, form: 0 });
  near.hp = near.hpMax = 1000; far.hp = far.hpMax = 1000;
  S('H'); T.land(); ok('a stroke hits the enemy on your sheet', near.hp < 1000);
  ok('…but not the one six cells deeper', far.hp === 1000);
  g.buf = []; S('P'); S('J'); S('H'); S('H');
  await until(() => !far.live, 2000);
  ok('3 9 1 1 → 月: the character flies to the deep 月 and corrects it', !far.live && zh.indexOf('月') >= 0);
  quietSpace(0);
  const behind = SPACE.spawn(g, 'float', { ch: '王', x: p.x, y: p.y, z: p.z - 2.5, form: 0 }); behind.hp = behind.hpMax = 1000;
  S('H'); S('H'); S('S'); S('H'); g.tryCommit(true); await sleep(400);
  ok('an enemy behind you cannot be written', behind.live);
  quietSpace(0); g.space.orbs.push({ x: p.x, y: p.y, z: p.z + 3, vx: 0, vy: 0, vz: -6, r: 0.35, dmg: 10, life: 3 });
  await until(() => p.hp < p.hpMax, 2000); ok('an ink orb hurts', p.hp < p.hpMax);
  quietSpace(0); g.space.orbs.push({ x: p.x + 1, y: p.y, z: p.z + 0.5, vx: 0, vy: 0, vz: 0, r: 0.35, dmg: 10, life: 3 }); S('H');
  ok('a stroke erases an orb on your sheet', g.space.orbs.length === 0);
  // 第一個胞寫完：停一息、蓋印（v0.13.26），再看出超正方體
  quietSpace(0); g.space.wave = g.space.def.waves.length - 1; g.space.introT = 0; g.space.done = false;
  g.space.orbs.push({ x: p.x, y: p.y, z: p.z + 3, vx: 0, vy: 0, vz: -2, r: 0.35, dmg: 10, life: 5 });
  await until(() => g.space.done, 1500); const tDone = performance.now(); await sleep(300);
  { const hp0 = p.hp, hit = g.hurt(10, 'test'), s0 = VIVID.seal;
    ok('v0.13.26 the cube cleared: it stays on this cell for a breath — 耳聽八方 stamped at a lower corner of your sheet, the ink in flight gone, nothing can hurt you', g.state === 'play' && g.space.done && !!s0 && s0.ch === '耳聽八方' && s0.wz === p.z && s0.wy > SS.Y * 0.8 && g.space.orbs.length === 0 && hit === false && p.hp === hp0, [g.state, s0 && s0.ch, g.space.orbs.length, hit]); }
  await until(() => g.state === 'shift', 2500); const held = (performance.now() - tDone) / 1000;
  ok('the cube cleared: after that breath the tesseract is revealed (a 4D roll to the next cell)', g.state === 'shift' && g.shift.kind === 'tess' && g.shift.page === 1 && held > 0.85 && held < 2.2, held);
  await until(() => g.state === 'play' && g.space && g.space.i === 1, 7000);
  ok('…and the second cell 震 begins', g.space.i === 1 && g.space.def.name === '震');
  // 雷
  quietSpace(1); g.space.bolts.push({ x: p.x, y: p.y, r: 1.5, warn: 0.05, t: 0 });
  await until(() => p.hp < p.hpMax, 1500); ok('震: lightning strikes the whole column you stand in', p.hp < p.hpMax);
  // v0.13.26 寫完震：停一息蓋印；紅圈裡還沒落的雷不落了；接著三選一（三維寫完第二、四、六個胞悟一門筆法）攤在印上面，印照舊在紙上
  quietSpace(1); g.space.wave = g.space.def.waves.length - 1; g.space.introT = 0; g.space.bolts.push({ x: p.x, y: p.y, r: 1.5, warn: 0.5, t: 0 });
  await until(() => g.space.done, 1500); const hpB = p.hp; await sleep(700);
  ok('v0.13.26 寫完震: the red-circled bolt that was still to fall never falls', g.space.bolts.length === 0 && p.hp === hpB);
  await until(() => g.state === 'reward', 2000); await sleep(100);
  ok('…after the breath the 三選一 opens over the page, and the seal stays on your sheet beneath it', g.state === 'reward' && !!VIVID.seal && VIVID.seal.ch === '耳聽八方' && !document.getElementById('reward').classList.contains('hidden'));
  g.offers = null; g.run.reward = false; document.getElementById('reward').classList.add('hidden');
  // 水
  quietSpace(2); const deep = SPACE.spawn(g, 'float', { ch: '中', x: p.x, y: p.y, z: p.z + 8, form: 0 }), close = SPACE.spawn(g, 'float', { ch: '月', x: p.x, y: p.y, z: p.z + 4, form: 0 });
  ok('坎: in the mist you cannot read (or write) far characters', SPACE.targets(g).indexOf(deep) < 0 && SPACE.targets(g).indexOf(close) >= 0);
  // 山
  quietSpace(3); const W1 = SS.CELLS[3].walls[0]; p.z = W1.z - 1; p.x = 12; p.y = 1;
  g.keyDown('Space'); await sleep(600); g.keyUp('Space');
  ok('艮: a wall stops you outside its hole', p.z < W1.z);
  p.x = (W1.hole[0] + W1.hole[2]) / 2; p.y = (W1.hole[1] + W1.hole[3]) / 2;
  g.keyDown('Space'); await sleep(600); g.keyUp('Space');
  ok('…and lets you through the hole', p.z > W1.z, p.z);
  // 風
  quietSpace(4); g.space.wind = [2.4, 0]; const wx = p.x; await sleep(500);
  ok('巽: the wind pushes you', p.x > wx + 0.6);
  // 火
  quietSpace(5); g.space.fires.push({ z0: p.z - 1, z1: p.z + 2, warn: 0, t: 0, tick: 0 });
  await until(() => p.hp < p.hpMax, 1500); ok('離: standing in a burning stretch of depth hurts', p.hp < p.hpMax);
  // 澤
  quietSpace(6); const dot = SPACE.spawn(g, 'dot', { x: p.x - 1, y: p.y - 1, z: p.z, form: 0 }); dot.hp = dot.hpMax = 1000; S('P'); T.land();
  ok('兌: the mirror cell turns 撇 into the other diagonal', dot.hp < 1000);
  // v0.13.17 墨點咬一口就散（不算你斃的）：以前貼著一直咬
  quietSpace(0); p.ink = 0; p.jade = 0; p.hp = p.hpMax; const k0 = g.run.kills, bite = SPACE.spawn(g, 'dot', { x: p.x + 0.3, y: p.y, z: p.z, form: 0 }); bite.spawnT = 0; bite.hp = bite.hpMax = 1e9;
  await until(() => p.hp < p.hpMax, 1500); const hp1 = p.hp; await sleep(2200);
  ok('v0.13.17 a 3D ink dot bites once and splatters: one bite, gone, not counted as your kill', hp1 < p.hpMax && p.hp === hp1 && !bite.live && g.foes.indexOf(bite) < 0 && g.run.kills === k0, [p.hpMax, hp1, p.hp, bite.live, g.run.kills - k0]);
  // 眼觀六路：交手時六個方向各走滿
  quietSpace(0); g.space.wave = 0; SPACE.spawn(g, 'float', { ch: '中', x: 2, y: 2, z: 12, form: 0 }).hp = 1e9;
  g.run.six = [R.SIX.each - 0.05, R.SIX.each, R.SIX.each, R.SIX.each, R.SIX.each, R.SIX.each]; p.x = 5;
  ok('眼觀六路 not yet: one direction is short', !Game.hasAch('眼觀六路'));
  g.keyDown('KeyD'); await sleep(250); g.keyUp('KeyD');
  ok('…walk right while fighting and all six are full: 眼觀六路', Game.hasAch('眼觀六路'));
  // v0.13.25 畫面更生動也做三維（使用者：「三維四維也照這樣做」）：照鏡頭投影，只畫、不動規則
  { const V = VIVID, rd = ZHAN.render;
    quietSpace(0); V.reset(); MOTION.set('full');
    const e = SPACE.spawn(g, 'float', { ch: '中', x: p.x + 1.5, y: p.y, z: p.z, form: 0 }); e.hp = e.hpMax = 1000; e.still = true;
    S('H'); T.land();
    ok('v0.13.25 甲 3D: a landed stroke spreads a halo on its own sheet (z), the hit enemy splashes its colour there and recoils', V.stains.some(s => s.k === 'halo' && s.z === p.z) && V.fx.filter(f => f.k === 'drop' && f.kind === 'foe' && f.z === e.z).length >= 4 && !!e._vh);
    await until(() => !V.fx.some(f => f.k === 'drop'), 1500);
    ok('…the drops land as stains on that sheet', V.stains.some(s => s.k === 'dot') && V.stains.filter(s => s.k === 'dot').every(s => s.z === p.z));
    quietSpace(0); V.reset(); zh.length = 0;
    const far = SPACE.spawn(g, 'float', { ch: '月', x: p.x - 2, y: p.y - 1, z: p.z + 6, form: 0 }); far.still = true; g.zheng(far);
    const zf = V.fx.find(f => f.k === 'zheng');
    ok('v0.13.25 丙 3D: a corrected character lands where it flew (that enemy, six sheets deeper)', !!zf && zf.d3 && zf.ch === '月' && zf.z === far.z && zh[0] === '月');
    await until(() => zf.arr !== undefined, 1500); const arrived = zf.arr !== undefined;
    await until(() => V.fx.indexOf(zf) < 0, 2500);
    ok('…gets its red circle and goes (3D keeps nothing on the paper)', arrived && V.fx.indexOf(zf) < 0 && rd.keepList(g).list.length === 0);
    quietSpace(0); V.reset();
    const sh = SPACE.spawn(g, 'shoot', { ch: '天', x: p.x + 2, y: p.y - 1, z: p.z + 4, form: 0 }); sh.hp = sh.hpMax = 1e9;
    const keep = setInterval(() => { sh.cd = 0.2; }, 15); await sleep(420);
    const hd = [], H0 = rd.hint; rd.hint = function (ctx) { hd.push(ctx.getTransform().d); return H0.apply(this, arguments); }; await sleep(90); delete rd.hint;
    clearInterval(keep); const X = sh._vf && sh._vf.X;
    ok('v0.13.25 丁 3D: a shooter about to fire crouches (wider, lower)', !!X && X.sy < 0.95 && X.sx > 1.03, X);
    ok('…only its body: the stroke hint above it is drawn square, and the hook is off again', hd.length > 0 && hd.every(d => Math.abs(d - rd.dpr) < 1e-6) && !rd.slabBody, hd.slice(0, 3));
    // 預兆要跟真的出手對得上：射墨的敵被定住就不射（不抖）；塗被定住照樣甩墨、降維（space.js 的 bossAct 不看 frozen），照樣抖
    const bs = SPACE.spawn(g, 'boss', {}); bs.spawnT = 0; bs.hp = bs.hpMax = 1e9; bs.x = p.x + 3; bs.y = p.y; bs.z = p.z + 6; for (const s of bs.shields) s.spawnT = 0;
    const keep2 = setInterval(() => { sh.cd = 0.2; sh.stunT = 0.5; bs.atkT = 0.2; bs.sweepT = 5; bs.stunT = 0.5; }, 15); await sleep(450); clearInterval(keep2);
    const Xs = sh._vf && sh._vf.X, Xb = bs._vf && bs._vf.X;
    ok('…a stunned shooter cannot fire, so it does not crouch; 塗 still flings when stunned, so it still crouches', (!Xs || Xs.sy > 0.95) && !!Xb && Xb.sy < 0.95, [Xs && Xs.sy, Xb && Xb.sy]);
    quietSpace(0); V.reset(); MOTION.set('less');
    const e2 = SPACE.spawn(g, 'float', { ch: '中', x: p.x + 1.5, y: p.y, z: p.z, form: 0 }); e2.hp = e2.hpMax = 1000; e2.still = true; S('H'); T.land();
    const flew = V.fx.some(f => f.k === 'drop'), dots = V.stains.filter(s => s.k === 'dot').length; await sleep(450);
    ok('v0.13.25 Reduced motion in 3D: no flying drops (the ink lands at once), no breathing once the hit is over', !flew && dots > 0 && !!e2._vf && e2._vf.X === null);
    MOTION.set(''); quietSpace(0); V.reset(); }
  // 乾：塗與四面字盾
  quietSpace(7); g.space.introT = 0.01;
  await until(() => g.boss, 3000);
  const B = g.boss; B.atkT = 1e9; B.sweepT = 1e9; B.spawnCd = 1e9;
  await until(() => B.shields.every(s => s.spawnT <= 0) && B.spawnT <= 0, 3000);
  ok('乾: 塗 has four character shields', B.shields.length === 4);
  B.z = p.z + 0.5; B.x = p.x + 1; B.y = p.y; const hp0 = B.hp; g.buf = []; S('H');
  ok('while shielded, 塗 cannot be hurt', B.hp === hp0);
  for (const s of B.shields.slice()) { g.buf = []; for (const c of s.seq) S(c); g.tryCommit(true); await sleep(80); }
  await until(() => B.shields.length === 0, 3000);
  ok('writing each shield’s character breaks it', B.shields.length === 0);
  B.z = p.z + 0.5; B.x = p.x + 1; B.y = p.y; g.buf = []; g.pend = []; S('H'); T.land();
  ok('shields down: strokes hurt 塗', B.hp < hp0);
  g.hitFoe(B, 1e7, {});
  { const asc = document.getElementById('ascend');   // v0.13.26 戊：塗倒下先停一息蓋印，再升維；升維卡不用再等印
    await until(() => g.space.done, 2000); await sleep(300); const s = VIVID.seal;
    ok('v0.13.26 戊 乾 cleared: a breath before the ascent, 耳聽八方 is stamped at a lower corner of your sheet (no ascend card yet)', g.state === 'play' && !!s && s.ch === '耳聽八方' && s.wy > SS.Y * 0.8 && (s.wx > SS.X * 0.8 || s.wx < SS.X * 0.2) && s.wz === p.z && asc.classList.contains('hidden'), s && [s.wx, s.wy, s.wz]);
    await until(() => g.state === 'ascend', 4000); await until(() => !asc.classList.contains('hidden'), 400);
    ok('…then the same seal stays for the ascent, and the ascend card shows at once (the seal was already down)', g.state === 'ascend' && VIVID.seal === s && VIVID.settled() && !asc.classList.contains('hidden')); }
  await until(() => g.state === 'win', 4000);
  await until(() => g.state === 'ascend', 4000);
  ok('塗 falls in the last cell: 三維寫完, achievement 耳聽八方, waiting to ascend', g.state === 'ascend' && !!Game.achs()['耳聽八方']);
  ok('the save points at 第四章', (() => { const s = JSON.parse(localStorage.getItem('xieyi.zhan.run')); return s.loop === 0 && s.dim === 4; })());
  return T.checks.splice(0);
});
await shot('12b-ascend34');

// ============ H2. 四維（樣板） ============
await run('hyper', async () => {
  const { g, R, ok, sleep, until, zh, S } = T, H = R.HYPER;
  g.ascendGo();
  ok('Space: the eight cells close into a tesseract (shift to 四維)', g.state === 'shift' && g.shift.to === 4);
  await until(() => g.state === 'play' && g.dim === 4, 7000);
  ok('第四章 begins inside the hypersolid, at the middle of w, with its card', g.dim === 4 && Math.abs(g.p.w - H.N / 2) < 0.01 && !document.getElementById('dimcard').classList.contains('hidden') && /Y/.test(document.getElementById('dimcard-body').textContent) && /U/.test(document.getElementById('dimcard-body').textContent));
  T.quietHyper();
  // v0.13.14 暫停面板「再看一次教學」在四維連看兩次、每次教完場上與 w 原樣放回；末句說回到這一關。v0.13.15 起四維是第四章的教程（從 w 正中練起）
  { g.p.w = 3; const a = SPACE.spawn(g, 'float', { ch: '中', x: 4, y: 5, z: 8, w: g.p.w, form: 0 }), keep = [g.p.x, g.p.z, g.p.w]; let n = 0, tx = '';
    for (let k = 0; k < 2; k++) {
      ZHAN.ui.replayTeach(); await sleep(40);
      if (g.tutor && g.tutor.kind === 't4' && g.tutor.replay && !g.foes.length && g.p.w === H.N / 2) n++;
      if (k) { while (g.tutor && g.tutor.step.id !== 't4go') TUTOR.next(g); await sleep(40); tx = document.getElementById('coach-zh').textContent; TUTOR.advance(g); } else TUTOR.skip(g);
      await sleep(40);
      if (!g.tutor && g.foes.length === 1 && g.foes[0] === a && g.p.x === keep[0] && g.p.z === keep[1] && g.p.w === keep[2]) n++;
    }
    ok('v0.13.15 4D: pause → 再看一次教學 is the chapter-4 tutorial (from the middle of w), as many times as you like; each time the field and your w come back, and it ends “back to the level”', n === 4 && /回到這一關接著打/.test(tx) && /w 尺/.test(tx), [n, tx]);
    T.quietHyper(); }
  const p = g.p, z0 = p.z, w0 = p.w;
  g.keyDown('KeyU'); await sleep(400); g.keyUp('KeyU');
  ok('U moves toward larger w, not forward', p.w > w0 + 0.8 && Math.abs(p.z - z0) < 0.01, [p.w, p.z]);
  const w1 = p.w; g.keyDown('KeyY'); await sleep(300); g.keyUp('KeyY');
  ok('…and Y toward smaller w', p.w < w1 - 0.5, p.w);
  const z1 = p.z, w2 = p.w; g.keyDown('Space'); g.keyDown('KeyU'); await sleep(300); g.keyUp('Space'); g.keyUp('KeyU');
  ok('Space and U together: forward and along w at once', p.z > z1 + 0.5 && p.w > w2 + 0.5);
  T.quietSpace(0); const zq = g.p.z; g.keyDown('KeyU'); await sleep(200); g.keyUp('KeyU');
  ok('in 三維, Y and U do nothing', g.p.w === 0 && Math.abs(g.p.z - zq) < 0.01);
  // 筆順提示（v0.13.5 使用者：四維只顯示字和筆畫順序）：記下這一幀每個 hint() 有沒有寫鍵號
  const hints = () => { const r = ZHAN.render, h0 = r.hint, got = []; r.hint = function (...a) { got.push(!!a[7]); return h0.apply(this, a); }; try { r.draw(g); } finally { r.hint = h0; } return got; };
  { const e3 = SPACE.spawn(g, 'float', { ch: '中', x: g.p.x, y: g.p.y, z: g.p.z + 2.5, form: 0 }); e3.spawnT = 0; const h3 = hints(); ok('in 三維 the stroke hint over a character still carries the key numbers', h3.length > 0 && h3.every(b => !b), h3); await sleep(150); ok('…and so does the 字帖 row', [...document.querySelectorAll('#copybook .cb .seq i b')].some(b => getComputedStyle(b).display !== 'none')); }
  T.quietHyper();
  T.quietHyper();
  const same = SPACE.spawn(g, 'float', { ch: '中', x: p.x + 1.5, y: p.y, z: p.z + 0.4, w: p.w, form: 0 }), other = SPACE.spawn(g, 'float', { ch: '月', x: p.x - 1.5, y: p.y, z: p.z + 0.4, w: p.w + 3, form: 0 });
  same.hp = same.hpMax = 1000; other.hp = other.hpMax = 1000;
  { same.spawnT = 0; other.spawnT = 0; const h4 = hints(); ok('in 四維 the hint shows only the strokes in order, no key numbers (on your w and on a ghost)', h4.length >= 2 && h4.every(b => b), h4); }
  await sleep(150);
  ok('…and the 字帖 row at the bottom shows each character and its strokes without the key numbers', (() => { const bs = [...document.querySelectorAll('#copybook .cb .seq i b')]; return document.querySelectorAll('#copybook .cb .seq i .sv').length > 0 && bs.length > 0 && bs.every(b => getComputedStyle(b).display === 'none'); })());
  S('H'); T.land(); ok('a stroke hits the enemy on your sheet and your w', same.hp < 1000);
  ok('…but not one three steps away in w (only its ghost is here)', other.hp === 1000);
  ok('the ghost is in sight and can be written', SPACE.seen(g, other) && SPACE.targets(g).indexOf(other) >= 0);
  g.buf = []; S('P'); S('J'); S('H'); S('H');
  await until(() => !other.live, 2000);
  ok('writing 月 reaches across w and corrects it', !other.live && zh.indexOf('月') >= 0);
  const far = SPACE.spawn(g, 'float', { ch: '木', x: p.x, y: p.y, z: p.z + 3, w: Math.min(H.N, p.w + H.ghost + 1), form: 0 });
  ok('beyond the ghost range in w nothing is seen', !SPACE.seen(g, far) || Math.abs(far.w - p.w) <= H.ghost);
  { T.quietHyper(); const gh = SPACE.spawn(g, 'float', { ch: '木', x: p.x + 1.5, y: p.y, z: p.z + 0.4, w: p.w + 3, form: 0 }); gh.spawnT = 0; gh.hp = gh.hpMax = 1000; gh.still = true;
    try { const tp = JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}'); delete tp.ghost; localStorage.setItem('xieyi.zhan.tips', JSON.stringify(tp)); } catch (e) {}
    document.querySelectorAll('#slips .slip').forEach(d => d.remove()); g.ghostMiss = 0;
    for (let i = 0; i < 2; i++) { g.buf = []; g.pend = []; S('H'); T.land(); }
    const early = !!document.querySelector('#slips .slip[data-tip="ghost"]');
    g.buf = []; g.pend = []; S('H'); T.land(); await sleep(50);
    const sl = document.querySelector('#slips .slip[data-tip="ghost"]');
    ok('v0.13.16 strokes that only pass through a ghost: on the third in a row a slip says why (another w) and what to do (write it, or Y/U)', gh.hp === 1000 && g.ghostMiss === 3 && !early && !!sl && /w/.test(sl.textContent) && /Y/.test(sl.textContent), [g.ghostMiss, early, sl && sl.textContent]);
    const same2 = SPACE.spawn(g, 'float', { ch: '中', x: p.x + 1.5, y: p.y, z: p.z + 0.4, w: p.w, form: 0 }); same2.spawnT = 0; same2.hp = same2.hpMax = 1000; same2.still = true;
    g.buf = []; g.pend = []; S('H'); T.land();
    ok('…a stroke that hits something resets the count; the slip is said only once (remembered)', g.ghostMiss === 0 && same2.hp < 1000 && !!JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}').ghost); }
  { T.quietHyper(); const rd = ZHAN.render;   // v0.13.25 影子平常不呼吸（跟這一層的敵分得開），要出手前照樣壓低發抖：它射的墨照樣沿 w 飛過來
    const gs = SPACE.spawn(g, 'shoot', { ch: '天', x: p.x + 2, y: p.y - 1, z: p.z + 4, w: p.w + 3, form: 0 }); gs.spawnT = 0; gs.hp = gs.hpMax = 1e9;
    let iv = setInterval(() => { gs.w = p.w + 3; gs.cd = 5; }, 15); await sleep(300);
    const calm = gs._vf && gs._vf.n === rd.frameN ? gs._vf.X : 'stale';
    clearInterval(iv); iv = setInterval(() => { gs.w = p.w + 3; gs.cd = 0.2; }, 15); await sleep(420); clearInterval(iv);
    const Xg = gs._vf && gs._vf.X;
    ok('v0.13.25 丁 4D: a ghost on another w does not breathe, but crouches before it fires (its ink still flies across w at you)', calm === null && !!Xg && Xg.sy < 0.95 && Xg.sx > 1.03, [calm, Xg && Xg.sy]); }
  T.quietHyper();
  g.space.sheets.push({ axis: 'w', w: p.w + 0.6, dir: -1, speed: 4, hole: [p.x - 1.5, p.y - 1.5, p.x + 1.5, p.y + 1.5], z0: p.z - 1.5, z1: p.z + 1.5, warn: 0, dmg: 30, hit: false });
  await sleep(600); ok('a sweep along w passes you by inside the gold box', p.hp === p.hpMax);
  T.quietHyper();
  g.space.sheets.push({ axis: 'w', w: p.w + 0.6, dir: -1, speed: 4, hole: [0, 0, 2, 2], z0: 0, z1: 2, warn: 0, dmg: 30, hit: false });
  await until(() => p.hp < p.hpMax, 1500); ok('…and hurts you outside it', p.hp < p.hpMax);
  // 四維分三段（v0.10）：入寫完 → 轉場 → 遊、存檔記第二段
  T.quietHyper(); g.space.wave = g.space.def.waves.length - 1; g.space.queue = []; g.space.introT = 0; g.space.done = false; g.foes = [];
  await until(() => g.space.done, 1500); await sleep(300);
  ok('v0.13.26 四維 stretch 入 cleared: a breath on this stretch first, 心領神會 stamped on your sheet', g.state === 'play' && !!VIVID.seal && VIVID.seal.ch === '心領神會' && VIVID.seal.wz === g.p.z);
  await until(() => g.state === 'shift', 2500);
  ok('四維 stretch 入 cleared: a stretch transition (seg) to 遊, saved as stretch 2', g.state === 'shift' && g.shift.kind === 'seg' && g.shift.page === 1 && JSON.parse(localStorage.getItem('xieyi.zhan.run')).page === 1 && R.HYPER.levels.map(l => l.name).join('') === '入遊歸');
  await until(() => g.state === 'play' && g.space && g.space.i === 1, 4000);
  ok('…遊 starts: shooters spread across w, the 維 bar past a third', g.space.i === 1 && g.space.def.waves.some(w => w.shoot) && g.p.wei >= 33, g.p.wei);
  g.enterLevel(R.HYPER.levels.length - 1); T.quietHyper(); g.space.wave = -1; g.space.introT = 0.01;   // 歸：第一陣就是塗
  await until(() => g.boss, 3000);
  const B = g.boss; B.atkT = 1e9; B.sweepT = 1e9; B.spawnCd = 1e9;
  await until(() => B.shields.every(s => s.spawnT <= 0) && B.spawnT <= 0, 3000);
  await sleep(100);
  ok('塗 in 四維: its shields sit at different w', new Set(B.shields.map(s => Math.round(s.w))).size >= 2, B.shields.map(s => s.w));
  for (const s of B.shields.slice()) { g.buf = []; for (const c of s.seq) S(c); g.tryCommit(true); await sleep(80); }
  await until(() => B.shields.length === 0, 3000);
  ok('writing each shield’s character breaks it, whatever its w', B.shields.length === 0);
  g.hitFoe(B, 1e7, {});
  await until(() => g.space.done, 2000); await sleep(300); const s4 = VIVID.seal;
  ok('v0.13.26 戊 卷終: 心領神會 is stamped in the breath before 卷終 (still play)', g.state === 'play' && !!s4 && s4.ch === '心領神會' && s4.wy > R.SPACE.Y * 0.8);
  await until(() => g.state === 'win', 4000);
  ok('塗 falls in the hypersolid: 卷終, achievement 心領神會', g.state === 'win' && !!Game.achs()['心領神會']);
  await until(() => !!VIVID.seal && VIVID.settled(), 1500);
  ok('v0.13.25 戊 卷終: 心領神會 is stamped on your sheet before the 卷終 card shows (it waits 1.2 s anyway)', VIVID.seal === s4 && VIVID.seal.ch === '心領神會' && document.getElementById('win').classList.contains('hidden'));
  ok('卷終 on 通透 all the way (never 故事 or 入門): 登堂入室, but not 入木三分 and not yet 周而復始', g.run.diff === 'normal' && g.run.noEasy && !g.run.hardOnly && !!Game.achs()['登堂入室'] && !Game.achs()['入木三分'] && !Game.achs()['周而復始']);
  ok('九九歸一: the save points at the next 卷, back on the line', (() => { const s = JSON.parse(localStorage.getItem('xieyi.zhan.run')); return s.loop === 1 && s.dim === 1; })() && /九九歸一/.test(document.getElementById('win-text').textContent));
  return T.checks.splice(0);
});
await page.waitForTimeout(1300);
await shot('13-win');
await page.click('#win-next');
merge(await page.evaluate(() => { const g = ZHAN.game; return [(g.state === 'play' && g.run.loop === 1 && g.dim === 1 && !g.tutor ? 'PASS ' : 'FAIL ') + '續卷: 卷二 starts back on the line, no tutorial', (g.foeMul('hp') > 1.3 && g.foeMul('spd') > g.D().spd ? 'PASS ' : 'FAIL ') + '續卷 scales the enemies']; }));

// 三維的畫面（實際跑一會）
await page.goto(base + '?autostart=1&dim=3', { waitUntil: 'load' });
await page.waitForFunction(() => ZHAN.game.dim === 3, null, { timeout: 5000 });
await page.waitForTimeout(4200);
await page.keyboard.down('Space'); await page.waitForTimeout(400); await page.keyboard.up('Space');
await page.keyboard.press('Digit1');
await page.waitForTimeout(150);
await shot('12-space');

// 視角（v0.9.4）：身後就是原本的鏡頭；V／右上的鈕依序換到高處、斜側；換了記下來；每種視角、每種東西都畫得出來
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const g = ZHAN.game, r = ZHAN.render, R = ZHAN.R, S = R.SPACE, p = g.p, U = window.U;
  const cam = SPACE.camera(r, g), cx = U.lerp(S.X / 2, p.x, 0.55), cy = U.lerp(S.Y / 2, p.y, 0.55), cz = p.z - S.camBack, f = r.T * S.camBack;
  const old = (x, y, z) => { const k = f / (z - cz); return [r.sx(R.W / 2) + (x - cx) * k, r.sy(R.H / 2) + (y - cy) * k]; };
  const pts = [[0, 0, 14], [14, 14, 14], [3, 11, p.z + 2], [p.x, p.y, p.z]], diff = Math.max(...pts.map(q => { const a = cam.proj(...q), b = old(...q); return Math.hypot(a[0] - b[0], a[1] - b[1]); }));
  ok('view 身後 is the old camera, to the pixel', g.view === 0 && !cam.tilt && diff < 1e-6, diff);
  ok('the view button shows in 三維 and names the view', !document.getElementById('btn-view').classList.contains('hidden') && /視角 · 身後/.test(document.getElementById('btn-view').textContent));
  return c;
}));
await page.keyboard.press('KeyV');
await page.waitForTimeout(900);
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const g = ZHAN.game, r = ZHAN.render, R = ZHAN.R, V = R.VIEWS[1];
  ok('V: 高處, saved as xieyi.zhan.view, said in a toast, on the button', g.view === 1 && localStorage.getItem('xieyi.zhan.view') === '1' && [...document.querySelectorAll('#toasts .toast')].some(t => /視角：高處/.test(t.textContent)) && /高處/.test(document.getElementById('btn-view').textContent));
  ok('the camera swings over in about half a second', Math.abs(r.vcam.pitch - V.pitch) < 0.01 && Math.abs(r.vcam.dist - V.dist) < 0.05, [r.vcam.pitch, r.vcam.dist]);
  return c;
}));
await page.click('#btn-view');
await page.waitForTimeout(900);
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const g = ZHAN.game, r = ZHAN.render, R = ZHAN.R, S = R.SPACE, sp = g.space, p = g.p;
  ok('the button: 斜側', g.view === 2 && /斜側/.test(document.getElementById('btn-view').textContent) && Math.abs(r.vcam.yaw - R.VIEWS[2].yaw) < 0.01);
  // 每種視角、每一關的東西（牆、降維、雷、火、飛墨）都畫得出來，你與最深處都在畫面裡
  const keep = { orbs: sp.orbs, sheets: sp.sheets, bolts: sp.bolts, fires: sp.fires, def: sp.def }, errs = [], inView = [];
  sp.def = S.CELLS[3];   // 山：兩道牆
  sp.sheets = [{ z: p.z + 4, speed: 0, hole: [2, 2, 6, 6], warn: 1, dmg: 0 }, { z: p.z + 6, speed: 0, hole: [5, 5, 9, 9], warn: 0, dmg: 0 }];
  sp.bolts = [{ x: 4, y: 4, r: 1.5, warn: 0.5, t: 0 }, { x: 9, y: 9, r: 1.5, warn: 0, t: 0.1 }];
  sp.fires = [{ z0: p.z - 1, z1: p.z + 2, warn: 0.5, t: 0, tick: 0 }, { z0: 9, z1: 12, warn: 0, t: 0, tick: 0 }];
  sp.orbs = [{ x: p.x, y: p.y, z: p.z + 3, vx: 0, vy: 0, vz: 0, r: 0.35, dmg: 0, life: 9 }];
  for (let v = 0; v < R.VIEWS.length; v++) for (const [px, py, pz] of [[7, 7, 1.5], [1, 1, 0], [13, 13, 12], [13, 1, 6]]) {
    g.view = v; r.vcam = null; Object.assign(p, { x: px, y: py, z: pz });
    try { SPACE.draw(r, g); } catch (e) { errs.push(v + ':' + e.message); }
    const cam = SPACE.camera(r, g), me = cam.proj(px, py, pz), far = cam.proj(7, 7, 14), x0 = r.sx(0), x1 = r.sx(R.W), y0 = r.sy(0) - r.T, y1 = r.sy(R.H) + r.T;
    if (!me || me[0] < x0 || me[0] > x1 || me[1] < y0 || me[1] > y1 || !far || far[0] < x0 || far[0] > x1 || far[1] < y0 || far[1] > y1) inView.push([v, px, py, pz]);
  }
  Object.assign(sp, keep); g.setView(0); r.vcam = null; Object.assign(p, { x: 7, y: 7, z: 3 });
  ok('every view draws walls, sweeps, thunder, fire and ink without an error', errs.length === 0, errs);
  ok('in every view you and the far wall stay on the page, wherever you stand', inView.length === 0, inView);
  return c;
}));
await page.keyboard.press('KeyV'); await page.keyboard.press('KeyV'); await page.keyboard.press('KeyV');
ok('V three times comes back round to 身後', await page.evaluate(() => ZHAN.game.view === 0 && localStorage.getItem('xieyi.zhan.view') === '0'));

// 繞著看（v0.9.5）：打仗時拖曳是偷看、放開彈回；暫停後方向鍵或「看看四周」停著繞著看；角度有界；每個角度都畫得出、看得到
{
  const vp = page.viewportSize(), cx = vp.width / 2, cy = vp.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + vp.width * 0.25, cy + vp.height * 0.2, { steps: 4 });
  await page.waitForTimeout(500);
  const mid = await page.evaluate(() => [ZHAN.render.orbit && ZHAN.render.orbit.yaw, ZHAN.render.orbit && ZHAN.render.orbit.pitch, ZHAN.render.vcam.yaw]);
  ok('dragging on the page during play peeks: the camera swings round (right drag = yaw up, down drag = higher)', mid[0] > 0.5 && mid[1] > 0.25 && mid[2] > 0.3, mid);
  await page.mouse.up(); await page.waitForTimeout(900);
  ok('…and springs back to the chosen view when you let go', await page.evaluate(() => !ZHAN.render.orbit && Math.abs(ZHAN.render.vcam.yaw) < 0.02 && Math.abs(ZHAN.render.vcam.pitch) < 0.02 && ZHAN.game.state === 'play' && !ZHAN.game.paused));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  ok('paused in 三維: the pause panel has a Look around button', await page.evaluate(() => ZHAN.game.paused && !document.getElementById('pause').classList.contains('hidden') && !document.getElementById('pause-look').classList.contains('hidden')));
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
  ok('an arrow key while paused hides the panel and turns the camera; the game stays paused', await page.evaluate(() => ZHAN.game.paused && document.getElementById('pause').classList.contains('hidden') && !document.getElementById('lookbar').classList.contains('hidden') && Math.abs(ZHAN.render.orbit.yaw - ZHAN.R.ORBIT.step) < 1e-9 && Math.abs(ZHAN.render.orbit.pitch - ZHAN.R.ORBIT.step) < 1e-9));
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx - vp.width * 0.2, cy, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(200);
  ok('looking around while paused, a drag stays where you leave it', await page.evaluate(() => ZHAN.game.paused && ZHAN.render.orbit && ZHAN.render.orbit.yaw < -0.2));
  await page.click('#look-back'); await page.waitForTimeout(100);
  ok('回暫停 brings the pause panel back', await page.evaluate(() => !document.getElementById('pause').classList.contains('hidden') && document.getElementById('lookbar').classList.contains('hidden') && ZHAN.game.paused));
  await page.click('#pause-look'); await page.waitForTimeout(100);
  await page.keyboard.press('Escape'); await page.waitForTimeout(900);
  ok('Esc while looking around resumes, and the camera turns back to the chosen view', await page.evaluate(() => !ZHAN.game.paused && ZHAN.game.state === 'play' && document.getElementById('lookbar').classList.contains('hidden') && document.getElementById('pause').classList.contains('hidden') && !ZHAN.render.orbit && Math.abs(ZHAN.render.vcam.yaw) < 0.02));
  merge(await page.evaluate(() => {
    const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
    const g = ZHAN.game, r = ZHAN.render, R = ZHAN.R, O = R.ORBIT, p = g.p, keep = [p.x, p.y, p.z];
    const o = SPACE.orbitTo(r, g, 9, 9), o2 = SPACE.orbitTo(r, g, -9, -9);
    ok('orbiting is bounded: never round to the back of the paper, never from far below', Math.abs(o.yaw - O.yaw[1]) < 1e-9 && Math.abs(o.pitch - O.pitch[1]) < 1e-9 && Math.abs(o2.yaw - O.yaw[0]) < 1e-9 && Math.abs(o2.pitch - O.pitch[0]) < 1e-9);
    const errs = [], out = [];
    for (let v = 0; v < R.VIEWS.length; v++) for (const [oy, op] of [[9, 9], [-9, 9], [9, -9], [-9, -9], [0, 9], [0.3, 0.2]]) for (const [px, py, pz] of [[7, 7, 1.5], [1, 1, 0], [13, 13, 12], [13, 1, 6]]) {
      g.view = v; SPACE.orbitTo(r, g, oy, op); r.vcam = null; Object.assign(p, { x: px, y: py, z: pz });
      try { SPACE.draw(r, g); } catch (e) { errs.push(e.message); }
      const cam = SPACE.camera(r, g), me = cam.proj(px, py, pz), far = cam.proj(7, 7, 14), x0 = r.sx(0) - r.T, x1 = r.sx(R.W) + r.T, y0 = r.sy(0) - 2 * r.T, y1 = r.sy(R.H) + 2 * r.T;
      if (!me || me[0] < x0 || me[0] > x1 || me[1] < y0 || me[1] > y1 || !far || far[0] < x0 || far[0] > x1 || far[1] < y0 || far[1] > y1) out.push([v, oy, op, px, py, pz]);
    }
    r.orbit = null; g.setView(0); r.vcam = null; Object.assign(p, { x: keep[0], y: keep[1], z: keep[2] });
    ok('at every bound of every view, everything still draws', errs.length === 0, errs.slice(0, 3));
    ok('…and you and the far wall stay in sight', out.length === 0, out.slice(0, 4));
    return c;
  }));
}

// ============ H3. 十三筆（v0.11：I O P，通透、爐火純青的三維、四維） ============
await page.evaluate(HELPERS);
await run('thirteen', async () => {
  const { g, R, ok, sleep, until, zh, S, toasts, quietSpace } = T;
  const SS = R.SPACE, inp = window.ZHAN_INPUT;
  ok('thirteen strokes: keys 1–0 then I O P; 豎彎鉤、撇折、豎折', R.STROKE_ALL.map(k => R.STROKES[k].key).join('') === '1234567890IOP' && R.STROKE_EXTRA.map(k => R.STROKES[k].name).join('') === '豎彎鉤撇折豎折' && inp.strokeFromKey('KeyI') === 'U' && inp.strokeFromKey('KeyO') === 'X' && inp.strokeFromKey('KeyP') === 'L');
  ok('13 characters need them: four-stroke floaters and five-stroke shots/shields, each stroke used, none in the ten-stroke pools', R.EXTRA_CHARS.length === 13 && [...SS.chars4x].every(c => R.SEQ[c].length === 4) && [...SS.chars5x].every(c => R.SEQ[c].length === 5) && R.STROKE_EXTRA.every(k => R.EXTRA_CHARS.some(c => R.SEQ[c].indexOf(k) >= 0)) && ![...SS.chars4 + SS.chars5 + Object.keys(R.CHARS).join('')].some(c => /[UXL]/.test(R.SEQ[c])));
  ok('every one of them is the same in Traditional and Simplified', R.EXTRA_CHARS.every(c => window.I18N.toHans(c) === c));
  const BR = window.BRUSH;
  ok('the three strokes draw as brush outlines (豎彎鉤 bends round, no NaN)', R.STROKE_EXTRA.every(c => { const sh = BR.shape(c, R.STROKES[c].path.map(([a, b]) => [50 + a * 70, 50 + b * 70]), 9, 1, 3); return sh.polys.length >= 3 && sh.polys.every(P => P.every(q => isFinite(q[0]) && isFinite(q[1]))); }));
  // 開不開：通透、爐火純青的三維、四維才開
  const was = g.run.diff;
  g.run.diff = 'normal'; g.diff = 'normal'; quietSpace(0); g.tutor = null;
  ok('Advanced, 3D: I O P are open', g.extraOn() && R.STROKE_EXTRA.every(c => g.strokeOpen(c)));
  g.marks = []; S('U'); ok('…and I writes a 豎彎鉤', g.marks.some(m => m.code === 'U'));
  await sleep(120);
  ok('the stroke bar shows I O P after the ten', [...document.querySelectorAll('#strokebar .sk.x')].length === 3 && [...document.querySelectorAll('#strokebar .sk.x')].every(b => !b.classList.contains('hidden')));
  g.run.diff = 'easy'; g.diff = 'easy'; ZHAN.ui.barSig = '';
  toasts.length = 0; g.buf = []; g.p.strokeCd = 0; S('U');
  ok('Beginner, 3D: closed; pressing I only says so', !g.extraOn() && g.buf.length === 0 && toasts.indexOf('這三筆只在通透、爐火純青開') >= 0);
  await sleep(120);
  ok('…and the stroke bar hides them', [...document.querySelectorAll('#strokebar .sk.x')].every(b => b.classList.contains('hidden')));
  g.run.diff = 'hard'; g.diff = 'hard';
  ok('Mastery, 3D: open', g.extraOn());
  g.dim = 2; ok('Mastery, 2D: closed', !g.extraOn()); g.dim = 3;
  // 字池：開了三成換成十三筆的字；沒開一個都不出
  const share = R.EXTRA.share; R.EXTRA.share = 1;
  const a = [...Array(20)].map(() => SPACE.pickChar(g, SS.chars4)).join(''), b = [...Array(20)].map(() => SPACE.pickChar(g, SS.chars5)).join('');
  // v0.13.22 十三筆那一池的字都在場上了就換另一池挑：四面字盾都抽十三筆那一池（三成換成十成），字照樣不重複（以前第三面起一定重複，字帖的條又擋著它）
  const sp0 = g.space, keepF = g.foes, keepX = sp0.p5x, x2 = SS.chars5x.slice(0, 2); g.foes = []; sp0.p5x = x2;   // 這一關的十三筆五筆字只有兩個（照 SPACE.start）
  const four = [...Array(4)].map(() => { const ch = SPACE.pickChar(g, SS.chars5); g.foes.push({ live: true, t: ch }); return ch; }); g.foes = keepF; sp0.p5x = keepX;
  g.run.diff = 'story'; g.diff = 'story';
  const c = [...Array(40)].map(() => SPACE.pickChar(g, SS.chars4) + SPACE.pickChar(g, SS.chars5)).join('');
  R.EXTRA.share = share;
  ok('pools: on Mastery the 4-/5-stroke pools draw from chars4x/chars5x; on Story never', [...a].every(ch => SS.chars4x.indexOf(ch) >= 0) && [...b].every(ch => SS.chars5x.indexOf(ch) >= 0) && ![...c].some(ch => R.EXTRA_CHARS.indexOf(ch) >= 0));
  ok('share is three in ten', R.EXTRA.share === 0.3);
  ok('v0.13.22 four shields drawn while the 13-stroke pool is all on the field still carry four different characters', new Set(four).size === 4 && four.slice(0, 2).every(c => x2.indexOf(c) >= 0) && four.slice(2).every(c => sp0.p5.indexOf(c) >= 0), four);
  // 寫一個帶十三筆的字：元＝1 1 3 I
  g.run.diff = 'normal'; g.diff = 'normal'; quietSpace(0); g.tutor = null;
  const p = g.p, e = SPACE.spawn(g, 'float', { ch: '元', x: p.x + 1.5, y: p.y, z: p.z + 5, form: 0 });
  g.buf = []; S('H'); S('H'); S('P'); S('U');
  await until(() => !e.live, 2000);
  ok('1 1 3 I → 元: the character flies to the 元 enemy and corrects it', !e.live && zh.indexOf('元') >= 0);
  const f = SPACE.spawn(g, 'float', { ch: '出', x: p.x + 1.5, y: p.y, z: p.z + 5, form: 0 });
  g.buf = []; S('S'); S('L'); S('S'); S('L'); S('S');
  await until(() => !f.live, 2000);
  ok('2 P 2 P 2 → 出 (Taiwan order: the middle stroke first)', !f.live && zh.indexOf('出') >= 0);
  quietSpace(0);
  const q = SPACE.spawn(g, 'float', { ch: '中', x: p.x + 0.4, y: p.y + 1.25, z: p.z, form: 0 }); q.hp = q.hpMax = 1000;
  T.S1('L'); ok('豎折 hits the enemy along its foot on your sheet', q.hp < 1000);
  // 教學：沒教過的人第一次在通透進三維，這一關開打前先教
  localStorage.removeItem('xieyi.zhan.x13');
  g.dim = 3; g.run.dim = 3; g.enterLevel(0);
  await sleep(150);
  ok('first time on Advanced in 3D: the thirteen-stroke lesson starts and holds the level', g.tutor && g.tutor.kind === 'x13' && g.space.introT > 0 && g.space.wave === -1 && !document.getElementById('coach').classList.contains('hidden') && /十三筆/.test(document.getElementById('coach-step').textContent));
  const intro0 = g.space.introT; await sleep(300);
  ok('…the waves wait while it teaches', g.space.introT === intro0 && g.space.wave === -1);
  TUTOR.advance(g); await sleep(50);
  ok('…then asks for I, and only I is lit', g.tutor.wait === 'stroke:U' && document.querySelector('#strokebar.guide .sk.next') && document.querySelector('#strokebar .sk.next').dataset.code === 'U');
  g.p.strokeCd = 0; S('U'); await sleep(350); g.p.strokeCd = 0; S('X'); await sleep(350); g.p.strokeCd = 0; S('L'); await sleep(350);
  ok('…I, O, P, then a 元 to write', g.tutor && g.tutor.wait === 'zheng' && g.foes.some(e => e.t === '元'));
  await until(() => g.foes.some(e => e.t === '元' && e.spawnT <= 0), 2000);
  g.buf = []; for (const k of 'HHPU') { g.p.strokeCd = 0; S(k); }
  await until(() => g.tutor && g.tutor.wait === 'next', 3000);
  TUTOR.advance(g); await sleep(80);
  ok('lesson done: remembered in xieyi.zhan.x13, coach hidden, the level begins', !g.tutor && localStorage.getItem('xieyi.zhan.x13') === '1' && document.getElementById('coach').classList.contains('hidden'));
  await until(() => g.space.wave >= 0, 3000);
  ok('…and the first wave comes', g.space.wave >= 0);
  g.enterLevel(1); await sleep(50);
  ok('…and it is not taught again', !g.tutor);
  localStorage.removeItem('xieyi.zhan.x13'); g.run.diff = 'easy'; g.diff = 'easy'; g.enterLevel(0); await sleep(50);
  ok('Beginner never gets the lesson', !g.tutor);
  localStorage.setItem('xieyi.zhan.x13', '1'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1');
  g.run.diff = was; g.diff = was; quietSpace(0);
  return T.checks.splice(0);
});
// v0.13.13 第三章的教程（使用者：「第三章單獨出一個可選跳過的教程段，讓玩家先做出移動動作，再慢慢嘗試另一隻手打字，多幾個練習」）
await run('tut3', async () => {
  const { g, R, ok, sleep, until, quietSpace, toasts } = T;
  const was = g.run.diff; g.run.diff = 'easy'; g.diff = 'easy';
  localStorage.removeItem('xieyi.zhan.tut3');
  g.tutor = null; g.dim = 3; g.run.dim = 3; g.enterLevel(0); ZHAN.ui.closePanel(); g.state = 'play'; await sleep(150);
  const coach = () => document.getElementById('coach-zh').textContent, vis = () => document.getElementById('coach-vis').textContent, id = () => g.tutor && g.tutor.step && g.tutor.step.id;
  ok('v0.13.13 first time in the first 3D cell: the chapter-3 tutorial starts and holds the level', g.tutor && g.tutor.kind === 't3' && g.space.wave === -1 && !document.getElementById('coach').classList.contains('hidden') && /第三章/.test(document.getElementById('coach-step').textContent) && g.tutor.steps.length >= 10, [g.tutor && g.tutor.kind]);
  const i0 = g.space.introT; await sleep(300);
  ok('…no waves while it teaches, and no hurt (safe)', g.space.introT === i0 && g.space.wave === -1 && !g.foes.length && g.invuln());
  TUTOR.advance(g); await sleep(60);
  const o1 = g.tutor.goal, z0 = g.p.z;
  ok('…then: hold Q to walk forward into a gold ring', id() === 't3q' && g.tutor.wait === 'reach' && o1 && o1.z > z0 + 3 && /Q/.test(vis()) && /Q/.test(coach()), [id(), o1, z0]);
  const walk = async (keys, ms) => { for (const k of keys) g.keyDown(k); const at = id(); await until(() => g.tutor && g.tutor.wait !== 'reach', ms || 3000); for (const k of keys) g.keyUp(k); await until(() => id() !== at, 1500); };
  await walk(['KeyQ']);
  ok('…reaching it (the depth lined up) moves on to E: back', id() === 't3e' && g.p.z > z0 + 3 && g.tutor.goal.z < g.p.z - 2, [id(), g.p.z]);
  await walk(['KeyE']);
  ok('…then A and W together: a diagonal on the page', id() === 't3aw' && g.tutor.goal.x < g.p.x && g.tutor.goal.y < g.p.y, [id()]);
  await walk(['KeyA', 'KeyW']);
  ok('…then D, S and Q at once: holding the three straight through reaches the ring', id() === 't3mix', [id()]);
  await walk(['KeyD', 'KeyS', 'KeyQ']);
  ok('…which hands over to the right hand: a still enemy ahead', id() === 't3w1' && g.foes.some(e => e.live && e.tut && e.still && e.z > g.p.z), [id(), g.foes.map(e => [e.t, e.z])]);
  const write = async (ch) => { for (const c of R.SEQ[ch]) { g.p.strokeCd = 0; g.stroke(c); await sleep(20); } g.tryCommit(true); };
  const live = () => g.foes.filter(e => e.live && !e.doomed && e.tut);
  let f = live()[0]; await until(() => f.spawnT <= 0, 2000);
  ok('…its character is shown in the coach with its keys lit one by one', vis().indexOf(f.t) >= 0 && !!document.querySelector('#strokebar.guide .sk.next'));
  await write(f.t); await until(() => id() === 't3w2', 3000);
  ok('…writing it moves on to two more, and the coach explains the copybook bar', id() === 't3w2' && live().length === 2 && /進度條/.test(coach()), [id(), live().length]);
  { const [a, b] = live(); await until(() => a.spawnT <= 0, 2000); await write(a.t); await sleep(60); g.killFoe(b); }   // 第二個被筆直接打倒（字沒飛）：照樣算
  await until(() => id() === 't3b', 3000);
  ok('…an enemy knocked down by the strokes themselves (no character flying to it) counts too', id() === 't3b', [id()]);
  f = live()[0];
  ok('…one behind you: it cannot be written yet', id() === 't3b' && f && f.z < g.p.z - 1.5 && SPACE.targets(g).indexOf(f) < 0, [id(), f && f.z, g.p.z]);
  g.keyDown('KeyE'); await until(() => SPACE.targets(g).indexOf(f) >= 0, 3000); g.keyUp('KeyE');
  ok('…holding E backs past it and then it can be', SPACE.targets(g).indexOf(f) >= 0);
  await write(f.t); await until(() => id() === 't3m', 3000);
  f = live()[0]; await until(() => f.spawnT <= 0, 2000); toasts.length = 0;
  await write(f.t); await until(() => toasts.indexOf('要邊走邊寫：左手按著走，右手同時寫') >= 0 && live().length === 1, 3000);   // 字飛到、敵倒下那一刻才說（v0.13.13 照倒下的算）
  ok('…on the move: writing it standing still does not count, it says so, and another comes', id() === 't3m' && toasts.indexOf('要邊走邊寫：左手按著走，右手同時寫') >= 0 && live().length === 1, [id(), toasts, live().length]);
  f = live()[0]; await until(() => f.spawnT <= 0, 2000);
  g.keyDown(g.p.x > R.SPACE.X / 2 ? 'KeyA' : 'KeyD'); await sleep(450); await write(f.t); g.keyUp('KeyA'); g.keyUp('KeyD');
  await until(() => id() === 't3m2', 3000);
  ok('…writing it while walking counts', id() === 't3m2' && live().length === 2, [id(), g.tutor && g.tutor.moved]);
  ok('…the keyboard steps all have a touch wording, and every step four languages', TUTOR.T3.filter(s => /Q|E|WASD|1 到 0/.test(s.zh)).every(s => s.touch && s.touch.ja && s.touch.vi) && TUTOR.T3.every(s => s.en && s.ja && s.vi));
  document.getElementById('coach-skip').click(); await sleep(80);
  ok('skipping ends it: remembered in xieyi.zhan.tut3, coach hidden, the practice enemies gone', !g.tutor && localStorage.getItem('xieyi.zhan.tut3') === '1' && document.getElementById('coach').classList.contains('hidden') && !g.foes.some(e => e.tut));
  await until(() => g.space.wave >= 0, 4000);
  ok('…and the level begins', g.space.wave >= 0);
  g.enterLevel(0); await sleep(50);
  ok('…and it is not taught again', !g.tutor);
  localStorage.removeItem('xieyi.zhan.tut3'); g.enterLevel(1); await sleep(50);
  ok('…only the first cell starts it', !g.tutor);
  localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1');
  // 再看一次教學：三維打到一半，場上的東西收起來，教完放回
  quietSpace(0); const a = SPACE.spawn(g, 'float', { ch: '中', x: 4, y: 5, z: 8, form: 0 }); g.p.x = 3; g.p.y = 4; g.p.z = 5; g.cool = { '中': 2 };
  ZHAN.ui.replayTeach(); await sleep(60);
  ok('pause → 再看一次教學 in 3D replays it: the field is put away and you start in the middle', g.tutor && g.tutor.kind === 't3' && g.tutor.replay && g.foes.length === 0 && g.p.z === R.SPACE.startZ && !g.cdLeft('中'));
  TUTOR.skip(g); await sleep(30);
  ok('…skipping puts everything back where it was', !g.tutor && g.foes.length === 1 && g.foes[0] === a && g.p.x === 3 && g.p.z === 5 && g.cdLeft('中') > 0);
  // 主頁背後的示範局不教
  localStorage.removeItem('xieyi.zhan.tut3');
  const g2 = new Game(); let t2 = 'x'; Game.sandbox(() => { g2.newRun('easy', { prologue: false, tutorial: false }); g2.enterDim(3); t2 = g2.tutor; });
  ok('the attract demo (sandbox) never starts it', !t2 && localStorage.getItem('xieyi.zhan.tut3') === null);
  localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1');
  g.run.diff = was; g.diff = was; quietSpace(0);
  return T.checks.splice(0);
});
// v0.13.15 第四章的教程（使用者：「四維練習也要補」）：w 上走、影子、太遠的、前後與 w 一起走、沿 w 的降維、邊走邊寫
await run('tut4', async () => {
  const { g, R, ok, sleep, until, toasts } = T;
  const was = g.run.diff; g.run.diff = 'easy'; g.diff = 'easy';
  localStorage.removeItem('xieyi.zhan.tut4');
  g.tutor = null; g.dim = 4; g.run.dim = 4; g.enterLevel(0); ZHAN.ui.closePanel(); g.state = 'play'; await sleep(150);
  const coach = () => document.getElementById('coach-zh').textContent, vis = () => document.getElementById('coach-vis').textContent, id = () => g.tutor && g.tutor.step && g.tutor.step.id;
  const live = () => g.foes.filter(e => e.live && !e.doomed && e.tut), N = R.HYPER.N;
  ok('v0.13.15 first time in 4D (入): the chapter-4 tutorial starts and holds the level, from the middle of w', g.tutor && g.tutor.kind === 't4' && g.space.wave === -1 && !document.getElementById('coach').classList.contains('hidden') && /第四章/.test(document.getElementById('coach-step').textContent) && g.p.w === N / 2 && g.invuln() && g.tutor.steps.length >= 9, [g.tutor && g.tutor.kind, g.p.w]);
  TUTOR.advance(g); await sleep(60);
  let o = g.tutor.goal;
  ok('…then: hold U up the w ruler to a gold line; the coach shows the key and what it does', id() === 't4u' && o && o.wOnly && Math.abs(o.w - (g.p.w + 4)) < 0.01 && /U/.test(vis()) && /w 大/.test(vis()), [id(), o]);
  ok('…the guide line points at that gold line on the w ruler', (() => { const a = ZHAN.ui.aimSpec(); return !!(a && a.pt && ZHAN.render.wr && Math.abs(a.pt[1] - document.getElementById('world').getBoundingClientRect().top - ZHAN.render.wr.at(o.w)) < 2); })());
  const walk = async (keys, ms) => { for (const k of keys) g.keyDown(k); const at = id(); await until(() => g.tutor && g.tutor.wait !== 'reach', ms || 4000); for (const k of keys) g.keyUp(k); await until(() => id() !== at, 1500); };
  await walk(['KeyU']);
  ok('…reaching it moves on to Y: down past the middle', id() === 't4y' && g.tutor.goal.w < g.p.w - 8 && /Y/.test(vis()), [id(), g.p.w]);
  await walk(['KeyY']);
  const write = async (ch) => { for (const c of R.SEQ[ch]) { g.p.strokeCd = 0; g.stroke(c); await sleep(20); } g.tryCommit(true); };
  let f = live()[0]; await until(() => f && f.spawnT <= 0, 2000);
  const w0 = f.w; await sleep(300);
  ok('…then a ghost: at another w — seen, writable, but strokes cannot hit it — and it stays put on w', id() === 't4g' && f.still && Math.abs(f.w - g.p.w) > R.HYPER.wSlice && SPACE.seen(g, f) && !SPACE.hittable(g, f) && SPACE.targets(g).indexOf(f) >= 0 && f.w === w0, [id(), f.w, g.p.w]);
  await write(f.t); await until(() => id() === 't4far', 3000);
  f = live()[0];
  ok('…writing it counts; then one too far along w: no ghost and nothing to write, but its dot on the w ruler is ringed and pointed at', id() === 't4far' && f && Math.abs(f.w - g.p.w) > R.HYPER.ghost && !SPACE.seen(g, f) && SPACE.targets(g).indexOf(f) < 0 && !!(ZHAN.ui.aimSpec() || {}).pt, [id(), f && f.w, g.p.w]);
  { const d0 = Math.abs(f.w - g.p.w), x0 = f.x, z0 = f.z; await sleep(700); const d1 = Math.abs(f.w - g.p.w);
    ok('v0.13.16 …and like a real one it drifts toward you along w (only along w) while you stand still', d1 < d0 - 0.1 && f.x === x0 && f.z === z0, [d0, d1]);
    const wk = f.w; f.w = g.p.w + Math.sign(wk - g.p.w) * 2.6; await sleep(500);
    ok('…but it stops just short of your slice, so it stays a ghost', Math.abs(f.w - g.p.w) >= 2.49 && !SPACE.hittable(g, f), [f.w, g.p.w]); f.w = wk; }
  { const k = f.w > g.p.w ? 'KeyU' : 'KeyY'; g.keyDown(k); await until(() => SPACE.targets(g).indexOf(f) >= 0, 4000); g.keyUp(k); }
  ok('…walking toward it along w brings its ghost back, and now it can be written', SPACE.seen(g, f) && SPACE.targets(g).indexOf(f) >= 0);
  await until(() => f.spawnT <= 0, 2000); await write(f.t); await until(() => id() === 't4qy', 3000);
  o = g.tutor.goal;
  ok('…then Q and Y together: a gold ring ahead and at smaller w', id() === 't4qy' && o.zw && o.z > g.p.z + 3 && o.w < g.p.w - 3 && /Q/.test(vis()) && /Y/.test(vis()), [id(), o, g.p.z, g.p.w]);
  await walk(['KeyQ', 'KeyY']);
  ok('…holding both straight through reaches it', id() === 't4s', [id(), g.p.z, g.p.w, o]);
  const s1 = g.tutor.sheet; toasts.length = 0;
  ok('…then a sweep along w: the gold box, the sweep line on the w ruler (no hurt while it teaches)', !!s1 && s1.axis === 'w' && s1.tut && g.space.sheets.indexOf(s1) >= 0 && g.tutor.goal.box && !SPACE.inHole(g.p, s1.hole), [!!s1]);
  await until(() => toasts.indexOf('沒躲進金盒子：再來一次') >= 0, 9000);
  const hp0 = g.p.hp;
  ok('…standing outside when it passes: it says so, no hurt, and another one comes', toasts.indexOf('沒躲進金盒子：再來一次') >= 0 && id() === 't4s' && g.p.hp === hp0, [toasts]);
  await until(() => g.tutor.sheet && g.tutor.sheet !== s1, 3000);
  { const b = g.tutor.goal, keys = ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyQ', 'KeyE'];
    for (let i = 0; i < 400 && id() === 't4s'; i++) { const p = g.p, want = [b.x - p.x < -0.3 ? 'KeyA' : b.x - p.x > 0.3 ? 'KeyD' : '', b.y - p.y < -0.3 ? 'KeyW' : b.y - p.y > 0.3 ? 'KeyS' : '', b.z - p.z > 0.3 ? 'KeyQ' : b.z - p.z < -0.3 ? 'KeyE' : '']; for (const k of keys) if (want.indexOf(k) >= 0) g.keyDown(k); else g.keyUp(k); await sleep(25); }
    for (const k of keys) g.keyUp(k); }
  ok('…standing in the gold box when it passes moves on', id() === 't4m', [id()]);
  await until(() => live().length === 2, 1500);
  ok('…last: two at once, one at your w and one a ghost, and it wants you on the move', id() === 't4m' && live().length === 2 && live().some(e => Math.abs(e.w - g.p.w) > R.HYPER.wSlice) && g.tutor.step.move);
  g.tutor.moved = 0; g.keyDown('KeyU'); await sleep(450); g.keyUp('KeyU');
  ok('…walking along w counts as walking', g.tutor.moved > 1.5, [g.tutor.moved]);
  ok('…every step in four languages, and the steps naming Y, U or Q have a touch wording (w−, w＋, 前)', TUTOR.T4.every(s => s.en && s.ja && s.vi) && TUTOR.T4.filter(s => /[YUQ]/.test(s.zh)).every(s => s.touch && s.touch.ja && s.touch.vi && !/[YUQ]/.test(s.touch.zh.replace(/w/g, ''))) && TUTOR.T4_END.drill.vi && TUTOR.T4_END.replay.ja);
  { const L = TUTOR.log[TUTOR.log.length - 1], st = (id) => L && L.steps.find(c => c.id === id);
    ok('v0.13.16 the tutorial log (memory only): this run of the chapter-4 tutorial, each step so far with its seconds, the missed sweep and the ghost strokes counted', !!L && L.kind === 't4' && L.how === 'first' && st('t4u') && st('t4u').s > 0 && st('t4s') && st('t4s').miss >= 1 && L.cur && L.cur.id === 't4m', [L && L.steps.map(c => c.id + ':' + (c.s || 0).toFixed(1) + (c.miss ? 'm' + c.miss : ''))]);
    ok('…nothing of it goes into localStorage', !Object.keys(localStorage).some(k => /t4u|t4far|教程紀錄/.test(localStorage.getItem(k) || ''))); }
  document.getElementById('coach-skip').click(); await sleep(80);
  ok('skipping ends it: remembered in xieyi.zhan.tut4, coach hidden, the practice enemies and sweep gone', !g.tutor && localStorage.getItem('xieyi.zhan.tut4') === '1' && document.getElementById('coach').classList.contains('hidden') && !g.foes.some(e => e.tut) && !g.space.sheets.some(s => s.tut));
  { const L = TUTOR.log[TUTOR.log.length - 1], t = TUTOR.logText(), c = ZHAN.ui.sayCtx();
    ok('…the log says where it was skipped (the last three runs, newest last), and the feedback text carries it at the end (sayCtx)', L.end === 't4m' && /^教程紀錄：/.test(t) && /(：|；)第四章（跳過於 t4m）t4a [0-9.]+ 秒、/.test(t) && /t4s [0-9.]+ 秒（沒躲進1）/.test(t) && TUTOR.log.length <= 3 && c.endsWith(t) && c.indexOf('\n教程紀錄') > 0, [t, c.slice(-80)]); }
  await until(() => g.space.wave >= 0, 4000);
  ok('…and the level begins', g.space.wave >= 0);
  g.enterLevel(0); await sleep(50);
  ok('…and it is not taught again', !g.tutor);
  localStorage.removeItem('xieyi.zhan.tut4'); g.enterLevel(1); await sleep(50);
  ok('…only the first part (入) starts it', !g.tutor);
  // 通透、爐火純青還沒教過十三筆：第四章的教程走完接著教那三筆
  localStorage.removeItem('xieyi.zhan.x13'); g.run.diff = 'normal'; g.diff = 'normal'; g.enterLevel(0); await sleep(50);
  const k1 = g.tutor && g.tutor.kind; TUTOR.skip(g); await sleep(30);
  ok('…on Advanced without the thirteen strokes taught, the chapter-4 tutorial comes first and the three strokes right after', k1 === 't4' && g.tutor && g.tutor.kind === 'x13', [k1, g.tutor && g.tutor.kind]);
  TUTOR.skip(g); await sleep(30);
  localStorage.removeItem('xieyi.zhan.tut4');
  const g2 = new Game(); let t2 = 'x'; Game.sandbox(() => { g2.newRun('easy', { prologue: false, tutorial: false }); g2.enterDim(4); t2 = g2.tutor; });
  ok('the attract demo (sandbox) never starts it', !t2 && localStorage.getItem('xieyi.zhan.tut4') === null);
  ok('export carries it (me.tut4) and import adds it', (() => { localStorage.setItem('xieyi.zhan.tut4', '1'); const a = Game.meOut().tut4 === true; localStorage.removeItem('xieyi.zhan.tut4'); Game.meIn({ tut4: true }); return a && localStorage.getItem('xieyi.zhan.tut4') === '1'; })());
  localStorage.setItem('xieyi.zhan.x13', '1'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1');
  g.run.diff = was; g.diff = was; T.quietSpace(0);
  return T.checks.splice(0);
});
// P 不再暫停（給了豎折）；Esc 照舊
await page.evaluate(() => { const g = ZHAN.game; g.run.diff = 'normal'; g.diff = 'normal'; T.quietSpace(0); g.tutor = null; g.buf = []; g.marks = []; });
await page.keyboard.press('KeyP'); await page.waitForTimeout(150);
ok('P no longer pauses: in 3D on Advanced it writes 豎折', await page.evaluate(() => !ZHAN.game.paused && document.getElementById('pause').classList.contains('hidden') && ZHAN.game.marks.some(m => m.code === 'L')));
await page.keyboard.press('Escape'); await page.waitForTimeout(150);
ok('…Esc still pauses', await page.evaluate(() => ZHAN.game.paused));
await page.keyboard.press('Escape'); await page.waitForTimeout(150);
ok('the copybook lists the thirteen-stroke characters once taught', await page.evaluate(() => { ZHAN.ui.renderBook(); const book = document.getElementById('book-list').textContent; return /十三筆/.test(book) && [...ZHAN.R.EXTRA_CHARS].every(c => book.indexOf(c) >= 0); }));
await page.keyboard.press('KeyH'); await page.waitForTimeout(200);
ok('筆陣圖 shows thirteen strokes', await page.evaluate(() => { const n = document.querySelectorAll('#help .help-strokes')[0].querySelectorAll('.st').length; ZHAN.ui.closePanel(); return n === 13; }));
await shot('13b-thirteen');

// ============ I. 二維的關與識字、力透紙背、存讀檔 ============
await page.goto(base + '?autostart=1&dim=2', { waitUntil: 'load' });
await page.waitForFunction(() => ZHAN.game.dim === 2 && ZHAN.game.state === 'play', null, { timeout: 5000 });
await page.keyboard.press('KeyV');
ok('in 二維 there is no view button and V does nothing', await page.evaluate(() => ZHAN.game.view === 0 && document.getElementById('btn-view').classList.contains('hidden')));
{ const vp = page.viewportSize(); await page.mouse.move(vp.width / 2, vp.height / 2); await page.mouse.down(); await page.mouse.move(vp.width * 0.8, vp.height * 0.7, { steps: 3 }); await page.mouse.up(); }
ok('…and a drag on the page does not turn anything (and writes no stroke)', await page.evaluate(() => !ZHAN.render.orbit && ZHAN.game.marks.length === 0));
await page.evaluate(HELPERS);
await run('pages', async () => {
  const { g, R, ok, sleep } = T;
  ZHAN.ui.closePanel(); g.introT = 0.05;
  const killAll = () => { for (const e of g.foes.slice()) { e.spawnT = 0; g.hitFoe(e, 1e6, {}); } };
  for (let i = 0; i < 80 && g.state === 'play'; i++) { killAll(); await sleep(120); }
  ok('clearing the front ends in the 三選一', g.state === 'reward' && g.offers.length === 3, g.state);
  ok('offers after the front: characters up to tier 2 and a 悟', g.offers.filter(o => o.kind === 'char').every(o => R.CHARS[o.ch].tier <= 2) && g.offers.some(o => o.kind === 'boon'));
  ok('reward cards show stroke icons with key numbers', document.querySelectorAll('#reward-cards .card .seq i').length >= 3);
  return T.checks.splice(0);
});
await shot('14-reward');
await page.keyboard.press('Digit1');
await page.waitForTimeout(400);
ok('choosing plays 力透紙背: the page flips (achievement)', await page.evaluate(() => ZHAN.game.state === 'shift' && ZHAN.game.shift.kind === 'flip' && !!Game.achs()['力透紙背']));
ok('…and the 三選一 is put away at once, so the flip shows (v0.13.5)', await page.evaluate(() => document.getElementById('reward').classList.contains('hidden')));
await page.waitForTimeout(700);
await shot('15-flip');
await page.waitForFunction(() => ZHAN.game.state === 'play' && ZHAN.game.run.page === 1, null, { timeout: 6000 });
await page.waitForTimeout(300);
ok('…onto the back: a card explains the mirrored characters', await page.evaluate(() => !document.getElementById('dimcard').classList.contains('hidden') && /反/.test(document.getElementById('dimcard-body').textContent)));
ok('…and that card is on top, not under an old 三選一 (v0.13.5: keys looked dead)', await page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!e && !!e.closest('#dimcard') && document.getElementById('reward').classList.contains('hidden'); }));
await page.keyboard.press('Enter');
await page.waitForTimeout(1800);
await shot('16-back');
await page.keyboard.press('Tab');
await page.waitForTimeout(150);
ok('Tab opens 字帖 in three sections (line / page / solid; a fourth for the thirteen strokes once taught)', await page.evaluate(() => !document.getElementById('book').classList.contains('hidden') && document.querySelectorAll('#book-list h3').length === (localStorage.getItem('xieyi.zhan.x13') ? 4 : 3) && document.querySelectorAll('#book-list .bk').length > 40));
await shot('17-book');
await page.keyboard.press('Escape');
await page.keyboard.press('KeyH');
await page.waitForTimeout(150);
ok('H opens 筆陣圖 with the ten strokes and the chapters', await page.evaluate(() => !document.getElementById('help').classList.contains('hidden') && document.querySelectorAll('#help .zh-only .help-strokes .st').length === (localStorage.getItem('xieyi.zhan.x13') ? 13 : 10) && /莫比烏斯環/.test(document.getElementById('help').textContent) && /八卦/.test(document.getElementById('help').textContent)));
await shot('18-help');
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
const t1 = await page.evaluate(() => ZHAN.game.t); await page.waitForTimeout(300);
ok('Esc pauses', t1 === await page.evaluate(() => ZHAN.game.t) && await page.evaluate(() => ZHAN.game.paused));
await page.keyboard.press('Escape');
await page.evaluate(() => { T.quiet(1); ZHAN.game.p.strokeCd = 0; });
await page.keyboard.press('Digit8');
await page.waitForTimeout(80);
ok('key 8 writes 橫折', await page.evaluate(() => { const m = ZHAN.game.marks; return m.length && m[m.length - 1].code === 'Z'; }));
await page.waitForTimeout(250);
await page.click('#strokebar .sk[data-code="J"]');
await page.waitForTimeout(80);
ok('clicking a stroke on the top bar writes it', await page.evaluate(() => { const m = ZHAN.game.marks; return m[m.length - 1].code === 'J'; }));
await page.waitForTimeout(250);
await page.mouse.move(400, 400); await page.mouse.down(); await page.mouse.move(470, 405); await page.mouse.move(540, 410); await page.mouse.up();
await page.waitForTimeout(80);
ok('dragging sideways on the paper writes nothing (v0.7.1)', await page.evaluate(() => { const m = ZHAN.game.marks; return m[m.length - 1].code === 'J' && !ZHAN.game.drag; }));
const before = await page.evaluate(() => ({ dim: ZHAN.game.dim, page: ZHAN.game.run.page, learned: ZHAN.game.run.learned.join('') }));
await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN, null, { timeout: 15000 });
ok('after a reload the start page offers 續卷 on the back of the page (slot 1): the 續卷 line in the menu says where, and so does slot 1 in the 存檔 panel', await page.evaluate(() => { const c = document.querySelector('#slots .slot[data-slot="1"] .save-body'), l = document.getElementById('st-live'), b = document.getElementById('st-live-body').textContent; return !l.classList.contains('hidden') && getComputedStyle(l).display !== 'none' && /第一格/.test(b) && /第二章/.test(b) && /背面/.test(b) && /第二章/.test(c.textContent) && /背面/.test(c.textContent); }));
ok('earned achievements: the start page shows only a count on the 成就 button; the list (red seals) is in its panel', await page.evaluate(() => document.querySelectorAll('#achrow .ach.on').length >= 4 && new RegExp('^' + document.querySelectorAll('#achrow .ach.on').length + '／14$').test(document.getElementById('ach-n').textContent) && !document.querySelector('#start #achrow')));
await page.click('#btn-cont');
await page.waitForTimeout(300);
await page.keyboard.press('Enter');
await page.waitForTimeout(100);
const after = await page.evaluate(() => ({ dim: ZHAN.game.dim, page: ZHAN.game.run.page, learned: ZHAN.game.run.learned.join('') }));
ok('續卷 restores the chapter, level and characters', JSON.stringify(before) === JSON.stringify(after), [before, after]);
merge(await page.evaluate(() => {
  const c = [], G = window.Game;
  const m = G.migrate({ v: 1, diff: 'hard', loop: 0, page: 3, learned: ['十', '人', '大', '天', '火'], boons: { '筆力': 1 }, kills: 9, casts: 3, time: 50, hp: 70, seen: [] });
  c.push((m && m.v === 3 && m.dim === 2 && m.page === 0 && m.learned.indexOf('天') >= 0 && m.learned.indexOf('十') < 0 && m.learned.indexOf('口') >= 0 ? 'PASS ' : 'FAIL ') + 'a v0.1 save is read as 二維 (front), keeping characters that still exist');
  const m2 = G.migrate({ v: 2, diff: 'normal', loop: 0, dim: 2, page: 3, learned: ['大', '口', '寸'], boons: {}, kills: 1, casts: 0, zheng: 0, time: 1, hp: 50, seen: [] }), m3 = G.migrate({ v: 2, diff: 'normal', loop: 0, dim: 3, page: 0, learned: ['大'], boons: {}, hp: 50, seen: [] });
  c.push((m2.v === 3 && m2.dim === 2 && m2.page === 2 && m3.dim === 3 && m3.page === 0 ? 'PASS ' : 'FAIL ') + 'a v0.2 save maps its four pages to three levels (塗 → the Möbius strip)');
  return c;
}));

// ============ J. 遊戲中切簡體、降維（死） ============
await page.evaluate(() => { ZHAN.ui.setPause(true); });
await page.click('#pause-lang');
await page.waitForTimeout(200);
ok('simplified in play: the seal and the status convert', await page.evaluate(() => document.getElementById('seal').textContent === '力透纸背' && /阵/.test(document.getElementById('status').textContent)));
await shot('19-hans');
await page.click('#pause-lang');
await page.click('#pause-resume');
await page.evaluate(HELPERS);
await run('death', async () => {
  const { g, ok, until, quiet } = T;
  quiet(1); g.p.ink = 0; g.hurt(1e6);
  ok('命 to zero: 降維', g.state === 'dead');
  await until(() => !document.getElementById('dead').classList.contains('hidden'), 3000);
  ok('the run save is cleared, the best record kept', !localStorage.getItem('xieyi.zhan.run') && JSON.parse(localStorage.getItem('xieyi.zhan.best')).reach >= 20);
  return T.checks.splice(0);
});
await shot('20-dead');
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
ok('Enter on 降維 starts again in 一維, no prologue, tutorial already learned', await page.evaluate(() => ZHAN.game.state === 'play' && ZHAN.game.dim === 1 && !ZHAN.game.tutor));

// ============ K. 實打一陣（一維，不作弊） ============
await page.evaluate(() => { ZHAN.game.line.introT = 0.05; });
for (let i = 0; i < 40; i++) {
  await page.evaluate(() => { const g = ZHAN.game; if (g.dim !== 1 || g.state !== 'play') return; const L = g.line; const l = LINE.front(g, -1), r = LINE.front(g, 1); const t = [l, r].filter(Boolean).sort((a, b) => Math.abs(a.x - g.p.x) - Math.abs(b.x - g.p.x))[0]; if (t && Math.sign(t.x - g.p.x) !== L.face) LINE.turn(g, Math.sign(t.x - g.p.x)); });
  const k = await page.evaluate(() => { const g = ZHAN.game, L = g.line; if (!L || !L.target) return null; return ZHAN.R.STROKES[L.target.seq[L.k]].key; });
  if (k) await page.keyboard.press('Digit' + k);
  await page.waitForTimeout(220);
}
await shot('21-fight');
ok('forty real keypresses on the line: playing, no errors', await page.evaluate(() => ['play', 'dead', 'ascend'].indexOf(ZHAN.game.state) >= 0 && ZHAN.game.run.zheng > 0));

// ============ L. 跳過序章（還沒寫過的人） ============
await page.evaluate(() => { localStorage.removeItem('xieyi.zhan.ach'); localStorage.removeItem('xieyi.zhan.tut'); ZHAN.ui.goHome(); });
await page.click('#btn-pro');
await page.waitForTimeout(300);
await page.click('#pro-skip');
await page.waitForTimeout(300);
ok('跳過序章: straight to 第一章, no achievement, and the line tutorial teaches the keys', await page.evaluate(() => ZHAN.game.dim === 1 && !Game.achs()['由點及線'] && ZHAN.game.tutor && ZHAN.game.tutor.steps.some(s => s.basics)));

ok('an old save with 八胞歸一 counts as 耳聽八方', await page.evaluate(() => { localStorage.setItem('xieyi.zhan.ach', JSON.stringify({ '八胞歸一': { t: 1 } })); const r = !!Game.achs()['耳聽八方'] && Game.hasAch('耳聽八方'); localStorage.removeItem('xieyi.zhan.ach'); return r; }));
await page.evaluate(() => { ZHAN.ui.goHome(); });
await page.click('#btn-4d');
await page.waitForTimeout(400);
ok('四維樣板 on the start page drops you into 第四章 with its card', await page.evaluate(() => ZHAN.game.dim === 4 && ZHAN.game.state === 'play' && !document.getElementById('dimcard').classList.contains('hidden')));
await page.keyboard.press('Enter');
await page.waitForTimeout(1200);
await shot('21b-4d');

// ============ M. 英文版 ============
await page.evaluate(() => { ZHAN.ui.goHome(); });
await page.click('[data-enlang]');
await page.waitForTimeout(300);
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const R = ZHAN.R;
  ok('English: chosen from the start page, saved as xieyi.lang = en', EN.on && localStorage.getItem('xieyi.lang') === 'en' && document.documentElement.classList.contains('lang-en') && document.querySelector('[data-enlang]').classList.contains('on') && !document.querySelector('[data-lang].on'));
  ok('English start page: buttons, difficulty and achievements in English', document.getElementById('btn-new').textContent === 'Begin' && /Beginner/.test(document.querySelector('[data-diff="easy"]').textContent) && /Story/.test(document.querySelector('[data-diff="story"]').textContent) && /Mastery/.test(document.querySelector('[data-diff="hard"]').textContent) && /Eyes on Six Roads/.test(document.getElementById('achrow').textContent) && !/[落筆序章]/.test(document.getElementById('btn-new').textContent + document.getElementById('btn-pro').textContent));
  ok('every character has a pinyin and an English meaning; every spell an English description', Object.keys(R.SEQ).every(ch => R.MEAN[ch] && R.MEAN[ch][0] && R.MEAN[ch][1]) && Object.keys(R.CHARS).every(ch => R.CHARS[ch].descEn));
  ok('every stroke has an English short name, pinyin, how-to and trait', R.STROKE_ORDER.every(k => { const s = R.STROKES[k]; return s.short && s.pinyin && s.how && s.traitEn && s.loreEn; }));
  ok('the stroke bar shows English names (all thirteen; I O P show only when open)', [...document.querySelectorAll('#strokebar .sk .n')].map(n => n.textContent).join(',') === R.STROKE_ALL.map(k => R.STROKES[k].short).join(','));
  const toasts = ['這三筆只在通透、爐火純青開', '不成字', '正字 · 大', '墨不足，「火」寫不成', '「大」還沒回來，等那一格的條跑完', '被壓成一張紙', '寸 · 近處無敵', '夕 · 敵慢了', '文 · 十 替你打', '巾 · 抹掉 3 處墨', '塗要降維了：找那道缺口', '塗急了：橫豎都會掃', '合 · 十', '筆滯', '錯筆：「十」是 橫、豎（1 2）', '塗來了：先寫掉它的四面字盾', '塗來了：字盾散在不同的 w 上，看影子寫掉它們', '塗又長出一個字盾', '降維：一整個立體沿 w 壓過來，躲進金色的方盒子', '降維：一整張紙壓過來，躲進那個洞', '風向變了', '字盾全破：塗露出來了，用筆打它，傷加倍', '一維只有五筆：提要升維後才開', '要邊走邊寫：左手按著走，右手同時寫'];
  const bad = toasts.filter(t => EN.msg(t) === t);
  ok('every in-game message has an English version', bad.length === 0, bad);
  ok('floating words are English (正 → fixed, 墨 +5 → ink +5)', EN.word('正') === 'fixed' && EN.word('墨 +5') === 'ink +5' && EN.word('過') === 'safe');
  return c;
}));
await page.click('#btn-help');
await page.waitForTimeout(200);
ok('English help: the English page shows (and sits above the start page), with ten English strokes', await page.evaluate(() => getComputedStyle(document.querySelector('#help .en-only')).display !== 'none' && getComputedStyle(document.querySelector('#help .zh-only')).display === 'none' && document.querySelectorAll('#help .en-only .help-strokes .st').length === (localStorage.getItem('xieyi.zhan.x13') ? 13 : 10) && /horizontal turn/.test(document.getElementById('help').textContent) && document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('.overlay').id === 'help'));
await page.keyboard.press('Escape');
await page.click('#btn-pro');
await page.waitForTimeout(400);
await run('english-prologue', async () => {
  const { g, ok, S, sleep } = T, R = ZHAN.R;
  ok('English prologue: six more practice characters (大 天 火 中 王 子), each drawn in the grid and explained', g.pro.steps.length === PROLOGUE.STEPS.length + 6 && g.pro.steps.filter(s => s.kind === 'try').map(s => s.ch).join('') === '大天火中王子' && g.pro.steps.filter(s => s.kind === 'try').every(s => PROLOGUE.GLYPHS[s.ch] && PROLOGUE.GLYPHS[s.ch].length === R.SEQ[s.ch].length && R.MEAN[s.ch] && /means/.test(s.en)));
  ok('…the panel speaks English: step text, title, stroke names', getComputedStyle(document.getElementById('pro-zh')).display === 'none' && /Zero dimensions/.test(document.getElementById('pro-en').textContent) && /Prologue 1/.test(document.getElementById('pro-step').textContent));
  while (g.pro && !(PROLOGUE.step(g).kind === 'try' && PROLOGUE.step(g).ch === '大')) PROLOGUE.next(g);
  await sleep(60);
  ok('a practice step shows the meaning and the lit key', /big/.test(document.getElementById('pro-vis').textContent) && /Try a character/.test(document.getElementById('pro-title').textContent) && [...document.querySelectorAll('#strokebar .sk.next')].map(b => b.dataset.code).join('') === 'H');
  S('H'); S('P'); S('N');
  ok('writing 大 with 1 3 5 completes the practice', g.pro.ok);
  return T.checks.splice(0);
});
await page.evaluate(() => { PROLOGUE.skip(ZHAN.game); ZHAN.game.tutor = null; ZHAN.ui.closePanel(); });
await page.waitForTimeout(400);
ok('English HUD: status line and stroke-bar titles in English', await page.evaluate(() => /Scroll 1 · Chapter 1/.test(document.getElementById('status').textContent) && /Key 1: horizontal/.test(document.querySelector('#strokebar .sk').title) && /enemies/.test(document.getElementById('status').textContent)));
await page.evaluate(() => { ZHAN.ui.setPause(true); });
await page.click('#pause-en');
await page.waitForTimeout(200);
ok('pause panel: back to Chinese restores the Chinese page and saves hant', await page.evaluate(() => !EN.on && localStorage.getItem('xieyi.lang') === 'hant' && document.getElementById('pause-resume').textContent === '繼續' && document.getElementById('btn-new').textContent === '落筆' && /卷一/.test(document.getElementById('status').textContent)));
await page.evaluate(() => { ZHAN.ui.setPause(false); ZHAN.ui.goHome(); });
await page.click('[data-lang="hans"]'); await page.waitForTimeout(150);
await page.click('[data-enlang]'); await page.waitForTimeout(150);
ok('简体 → English: simplified is switched off first (English text, no 简 conversion left over)', await page.evaluate(() => EN.on && !I18N.hans && document.getElementById('btn-new').textContent === 'Begin' && localStorage.getItem('xieyi.lang') === 'en'));
await page.click('[data-lang="hant"]'); await page.waitForTimeout(150);
ok('English → 繁體: back to Traditional Chinese', await page.evaluate(() => !EN.on && !I18N.hans && document.getElementById('btn-new').textContent === '落筆' && localStorage.getItem('xieyi.lang') === 'hant'));

// v0.13.26 寫完一關、還在停那一息（蓋印）時回主頁：照寫完存——二維存到三選一、三維存到下一個胞（回過命），續卷從那裡接
await page.evaluate(() => { ZHAN.ui.begin(false, { dim: 2 }); ZHAN.ui.closePanel(); });
await page.waitForTimeout(300);
await page.evaluate(HELPERS);
await run('settle-home', async () => {
  const { g, ok, until, sleep, quiet, quietSpace } = T;
  g.tutor = null; quiet(0); g.wave = R.PAGES[0].waves.length - 1; g.introT = 0; g.pageDone = false;
  await until(() => g.pageDone, 1500); ZHAN.ui.goHome();
  const s2 = JSON.parse(localStorage.getItem(Game.runKey(g.slot)));
  ok('v0.13.26 going home in the breath after a 2D page is cleared saves it as cleared (next time the 三選一 comes first)', g.state === 'start' && s2.dim === 2 && s2.page === 0 && s2.reward === true, s2 && [s2.dim, s2.page, s2.reward]);
  ZHAN.ui.begin(false, { dim: 3 }); ZHAN.ui.closePanel(); g.tutor = null;
  quietSpace(2); g.p.hp = 40; g.space.wave = g.space.def.waves.length - 1; g.space.introT = 0;
  await until(() => g.space.done, 1500); ZHAN.ui.goHome();
  const s3 = JSON.parse(localStorage.getItem(Game.runKey(g.slot)));
  ok('…and in 3D: 坎 cleared, home within the breath: saved at the next cell 艮, the clear heal included', g.state === 'start' && s3.dim === 3 && s3.page === 3 && s3.hp > 40 && !s3.reward, s3 && [s3.dim, s3.page, s3.hp, s3.reward]);
  ZHAN.ui.begin(true); ZHAN.ui.closePanel(); await sleep(200);
  ok('…續卷 picks up at 艮', g.state === 'play' && g.dim === 3 && g.space && g.space.i === 3, [g.state, g.dim, g.space && g.space.i]);
  ZHAN.ui.goHome();
  return T.checks.splice(0);
});

// ============ N. 存檔四格、無敵格、塗露出來傷加倍（v0.6） ============
await page.evaluate(() => { for (const k of ['xieyi.zhan.run', 'xieyi.zhan.run2', 'xieyi.zhan.run3', 'xieyi.zhan.run4', 'xieyi.zhan.slot']) localStorage.removeItem(k); ZHAN.ui.goHome(); });
await page.waitForTimeout(200);
await shot('23-slots');
ok('back on the start page (回主頁), the background demo plays again', await page.evaluate(() => ATTRACT.on && document.getElementById('attract').classList.contains('on')));
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const cards = document.querySelectorAll('#slots .slot');
  ok('four save slots on the start page; slot 1 selected and empty; slot 4 holds a ready-made invincible save', cards.length === 4 && cards[0].classList.contains('on') && /空/.test(cards[0].textContent) && JSON.parse(localStorage.getItem('xieyi.zhan.run4')).god === true && /無敵/.test(cards[3].textContent) && !localStorage.getItem('xieyi.zhan.run'));
  return c;
}));
await page.click('#slots .slot[data-slot="2"]'); await page.waitForTimeout(100);
await page.click('#btn-new'); await page.waitForTimeout(400);
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const g = ZHAN.game;
  ok('a new scroll in slot 2 saves to xieyi.zhan.run2, remembers the slot, and leaves slot 1 empty', g.slot === 2 && !!localStorage.getItem('xieyi.zhan.run2') && !localStorage.getItem('xieyi.zhan.run') && localStorage.getItem('xieyi.zhan.slot') === '2' && !g.god());
  ZHAN.ui.goHome(); return c;
}));
await page.waitForTimeout(200);
await page.click('#slots .slot[data-slot="4"] .slot-go'); await page.waitForTimeout(500);
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const g = ZHAN.game, p = g.p; g.tutor = null; g.state = 'play';
  const hp0 = p.hp, r = g.hurt(40, 'test');
  ok('slot 4 resumes as an invincible run: a hit registers but takes no HP, and the HUD says 無敵', g.slot === 4 && g.god() && r === true && p.hp === hp0 && /無敵/.test(document.getElementById('hp-num').textContent), [p.hp, hp0]);
  const before = JSON.stringify(Game.achs()), best = JSON.stringify(Game.best());
  ok('an invincible run earns no achievement and no best record', g.award('心領神會') === false && JSON.stringify(Game.achs()) === before && (g.recordBest(), JSON.stringify(Game.best()) === best));
  ZHAN.ui.goHome(); return c;
}));
await page.waitForTimeout(200);
await page.click('#slots .slot[data-slot="4"] .slot-del'); await page.waitForTimeout(150);
ok('clearing slot 4 gives it a fresh invincible save', await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('xieyi.zhan.run4')); return !!s && s.god === true && s.dim === 1 && s.kills === 0; }));
await page.click('#slots .slot[data-slot="1"]'); await page.waitForTimeout(100);
await page.click('#btn-new'); await page.waitForTimeout(400);
await page.evaluate(HELPERS);
await run('exposed', async () => {
  const { g, R, ok, quiet, quietSpace, quietLine, put } = T;
  const S = (c) => T.S1(c);   // v0.13.4 寫一筆、直接落實
  quiet(2); const p = g.p;
  const b = put('塗', p.x + 1.8, p.y); b.hp = b.hpMax = 5000; b.flingT = 0; g.texts = [];
  S('H'); const d1 = 5000 - b.hp;
  b.flingT = 0.5; S('H'); const d2 = 5000 - b.hp - d1;
  ok('二維: a stroke on 塗 while it winds up a fling (泛紅) does double damage and floats 倍', d1 > 0 && Math.abs(d2 - R.EXPOSED * d1) < 1e-6 && g.texts.some(t => t.s === '倍'), [d1, d2]);
  quietSpace(7); SPACE.spawn(g, 'boss'); const bb = g.boss; bb.hp = bb.hpMax = 5000; bb.spawnT = 0;
  g.hitFoe(bb, 10, {}); const e1 = 5000 - bb.hp;
  for (const s of bb.shields.slice()) { s.live = false; g.dropFoe(s); } bb.shields = [];
  g.hitFoe(bb, 10, {}); const e2 = 5000 - bb.hp - e1;
  ok('三維: 塗 takes normal damage behind its shields and double once they are all gone', e1 === 10 && e2 === 10 * R.EXPOSED, [e1, e2]);
  ok('R.EXPOSED stays out of the difficulty index', R.diffIndex('hard') === 100 && R.diffIndex('normal') >= 60 && R.diffIndex('normal') <= 70);
  // 字帖每一格的冷卻（v0.13.13，取代 v0.6 的每字十次；使用者：「每寫完一個，當前字都有一個進度條，進度條跑完了才能寫同一個字」「進度條速度和難度相關」）
  quiet(0); T.casts.length = 0; T.toasts.length = 0;
  ok('v0.13.13 every known character starts ready (no bar), and the HUD never shows the difficulty index', g.run.learned.every(c => g.cdLeft(c) === 0) && document.getElementById('status').textContent.indexOf(R.DIFF[g.run.diff].name + ' ' + R.diffIndex(g.run.diff)) < 0);
  T.S('H'); T.S('P'); T.S('N');
  ok('v0.13.13 casting 大 starts its bar at this difficulty’s length (R.DIFF.cd)', T.casts.join('') === '大' && g.cdFull() === R.DIFF[g.run.diff].cd && Math.abs(g.cdLeft('大') - g.cdFull()) < 0.1, [T.casts, g.cdLeft('大'), g.cdFull()]);
  g.p.ink = g.p.inkMax; g.buf = []; T.casts.length = 0; const ink0 = g.p.ink;
  T.S('H'); T.S('P'); T.S('N');
  ok('v0.13.13 while 大’s bar runs it does not cast, costs no ink, and says so', T.casts.length === 0 && g.p.ink === ink0 && T.toasts.some(s => s === '「大」還沒回來，等那一格的條跑完'), [T.casts, g.p.ink, ink0]);
  await T.sleep(200);   // 字帖列每一幀照冷卻重畫
  const cb = [...document.querySelectorAll('#copybook .cb')].find(e => e.querySelector('.c') && e.querySelector('.c').textContent === '大'), bar = cb && cb.querySelector('.cool i');
  ok('v0.13.13 its copybook cell is marked cooling and shows a bar that has run part of the way', !!cb && cb.classList.contains('cooling') && cb.classList.contains('cd') && getComputedStyle(cb.querySelector('.cool')).display !== 'none' && parseFloat(bar.style.width) >= 0 && parseFloat(bar.style.width) < 100, [cb && cb.className, bar && bar.style.width]);
  const left0 = g.cdLeft('大'), e = put('丶', g.p.x + 3, g.p.y); e.spawnT = 0; g.killFoe(e);
  ok('v0.13.13 a kill runs every bar forward by R.CD.kill of its length', !e.live && Math.abs(left0 - g.cdLeft('大') - R.CD.kill * g.cdFull()) < 0.02, [left0, g.cdLeft('大')]);
  g.update(g.cdLeft('大') + 0.05);
  await T.sleep(120);
  const cb2 = [...document.querySelectorAll('#copybook .cb')].find(e => e.querySelector('.c') && e.querySelector('.c').textContent === '大');   // 跑完時字帖整列重畫（'ready' 讓那一格閃一下），要重新找那一格
  ok('v0.13.13 when the bar is full the character is back and the cell lights up again', g.cdLeft('大') === 0 && !!cb2 && !cb2.classList.contains('cooling') && cb2.classList.contains('ready'), [g.cdLeft('大'), cb2 && cb2.className]);
  g.buf = []; T.casts.length = 0; T.S('H'); T.S('P'); T.S('N');
  ok('…and it casts again', T.casts.join('') === '大', T.casts);
  ok('v0.13.13 the bars are longer on harder difficulties (story < easy < normal < hard)', R.DIFF.story.cd < R.DIFF.easy.cd && R.DIFF.easy.cd < R.DIFF.normal.cd && R.DIFF.normal.cd < R.DIFF.hard.cd && !('useRegen' in R.DIFF.hard) && !R.USE);
  quietSpace(0); const f3 = SPACE.spawn(g, 'float', { ch: '中', x: g.p.x + 1, y: g.p.y, z: g.p.z + 4, form: 0 }); f3.spawnT = 0;
  for (const c of R.SEQ['中']) T.S(c);
  ok('v0.13.13 3D too: writing an enemy’s character starts that character’s bar', f3.doomed && g.cdLeft('中') > 0, [f3.doomed, g.cdLeft('中')]);
  quietLine(); g.cdStart('十');
  ok('v0.13.13 the Line (1D) has no bars', g.cdLeft('十') === 0);
  return T.checks.splice(0);
});

// ============ O. 日文版（v0.7） ============
await page.evaluate(() => { ZHAN.ui.goHome(); });
await page.click('[data-enlang="ja"]');
await page.waitForTimeout(300);
await shot('24-ja-start');
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const R = ZHAN.R;
  ok('日文: chosen from the start page, saved as xieyi.lang = ja; EN.on and EN.ja both true', EN.on && EN.ja && EN.lang === 'ja' && localStorage.getItem('xieyi.lang') === 'ja' && document.documentElement.classList.contains('lang-ja') && !document.documentElement.classList.contains('lang-en') && document.querySelector('[data-enlang="ja"]').classList.contains('on') && !document.querySelector('[data-enlang="en"]').classList.contains('on'));
  ok('日文 start page: buttons, difficulty names, lore in Japanese (no English button text left)', document.getElementById('btn-new').textContent === '筆を下ろす' && /物語/.test(document.querySelector('[data-diff="story"]').textContent) && /入門/.test(document.querySelector('[data-diff="easy"]').textContent) && /上級/.test(document.querySelector('[data-diff="normal"]').textContent) && /達人/.test(document.querySelector('[data-diff="hard"]').textContent) && getComputedStyle(document.querySelector('#start .lore.ja-only')).display !== 'none' && getComputedStyle(document.querySelector('#start p.en:not(.entitle)')).display === 'none' && /王・玉・主/.test(document.querySelector('#start .lore.ja-only').textContent) && !/Begin|Prologue/.test(document.getElementById('btn-new').textContent + document.getElementById('btn-pro').textContent));
  ok('every data-en element also carries data-ja; every data-en-title a data-ja-title', [...document.querySelectorAll('[data-en]')].every(e => e.hasAttribute('data-ja')) && [...document.querySelectorAll('[data-en-title]')].every(e => e.hasAttribute('data-ja-title')));
  ok('every writable character has a Japanese reading and meaning; every spell a Japanese description', Object.keys(R.SEQ).every(ch => R.MEAN_JA[ch] && R.MEAN_JA[ch][0] && R.MEAN_JA[ch][1]) && Object.keys(R.CHARS).every(ch => R.CHARS[ch].descJa) && EN.meanOf('大')[1] === R.MEAN_JA['大'][1]);
  ok('every stroke has a Japanese name, short name, how-to, trait and lore; the stroke bar shows them', R.STROKE_ALL.every(k => { const s = R.STROKES[k]; return s.ja && s.shortJa && s.howJa && s.traitJa && s.loreJa; }) && [...document.querySelectorAll('#strokebar .sk .n')].map(n => n.textContent).join(',') === R.STROKE_ALL.map(k => R.STROKES[k].shortJa).join(','));
  ok('chapters, pages, cells, boons, achievements and difficulties all carry Japanese', Object.values(R.DIMS).every(d => d.chapterJa && d.ja && d.loreJa) && R.PAGES.every(p => p.ja && p.loreJa) && R.SPACE.CELLS.every(c => c.yomi && c.natJa && c.loreJa) && Object.values(R.BOONS).every(b => b.ja && b.descJa) && R.ACH_ORDER.every(a => R.ACH[a].ja && R.ACH[a].descJa) && Object.values(R.DIFF).every(d => d.ja && d.descJa));
  const toasts = ['這三筆只在通透、爐火純青開', '不成字', '正字 · 大', '墨不足，「火」寫不成', '「大」還沒回來，等那一格的條跑完', '被壓成一張紙', '寸 · 近處無敵', '夕 · 敵慢了', '文 · 十 替你打', '巾 · 抹掉 3 處墨', '塗要降維了：找那道缺口', '塗急了：橫豎都會掃', '合 · 十', '筆滯', '錯筆：「十」是 橫、豎（1 2）', '塗來了：先寫掉它的四面字盾', '塗來了：字盾散在不同的 w 上，看影子寫掉它們', '塗又長出一個字盾', '降維：一整個立體沿 w 壓過來，躲進金色的方盒子', '降維：一整張紙壓過來，躲進那個洞', '風向變了', '字盾全破：塗露出來了，用筆打它，傷加倍', '一維只有五筆：提要升維後才開', '要邊走邊寫：左手按著走，右手同時寫'];
  const bad = toasts.filter(t => { const m = EN.msg(t); return m === t || /[A-Za-z]{4,}/.test(m.replace(/w/g, '')); });
  ok('every in-game message has a Japanese version (not the English fallback)', bad.length === 0, bad);
  ok('floating words are Japanese (正 → 正, 斷 → 断, 過 → 通, 墨 +5 stays)', EN.word('正') === '正' && EN.word('斷') === '断' && EN.word('過') === '通' && EN.word('墨 +5') === '墨 +5' && EN.word('倍') === '倍');
  ok('EN.tr falls back to English only when no Japanese is given', EN.tr('甲', 'a', 'あ') === 'あ' && EN.tr('甲', 'a') === 'a');
  return c;
}));
await page.click('#btn-help');
await page.waitForTimeout(200);
ok('日文 help: the Japanese page shows with ten Japanese strokes and the 王玉主 note; English and Chinese pages hidden', await page.evaluate(() => getComputedStyle(document.querySelector('#help .ja-only')).display !== 'none' && getComputedStyle(document.querySelector('#help .en-only')).display === 'none' && getComputedStyle(document.querySelector('#help .zh-only')).display === 'none' && document.querySelectorAll('#help .ja-only .help-strokes .st').length === (localStorage.getItem('xieyi.zhan.x13') ? 13 : 10) && /横折れはね/.test(document.getElementById('help').textContent) && /王・玉・主/.test(document.querySelector('#help .ja-only').textContent)));
await page.keyboard.press('Escape');
await page.click('#btn-pro');
await page.waitForTimeout(400);
await run('japanese-prologue', async () => {
  const { g, ok, S, sleep } = T, R = ZHAN.R;
  ok('日文 prologue: six practice characters (大 火 中 王 玉 主), each drawn in the grid; every step has Japanese text', g.pro.steps === PROLOGUE.STEPS_JA && g.pro.steps.length === PROLOGUE.STEPS.length + 6 && g.pro.steps.filter(s => s.kind === 'try').map(s => s.ch).join('') === '大火中王玉主' && g.pro.steps.filter(s => s.kind === 'try').every(s => PROLOGUE.GLYPHS[s.ch] && PROLOGUE.GLYPHS[s.ch].length === R.SEQ[s.ch].length && R.MEAN_JA[s.ch]) && g.pro.steps.every(s => typeof s.ja === 'string' && s.ja.length > 0));
  ok('王・玉・主 steps say the Japanese order differs and the game follows the Chinese one', ['王', '玉', '主'].every(ch => { const s = g.pro.steps.find(t => t.kind === 'try' && t.ch === ch); return /日本/.test(s.ja) && /中国語の筆順/.test(s.ja); }) && ['大', '火', '中'].every(ch => /日本の筆順と同じ/.test(g.pro.steps.find(t => t.kind === 'try' && t.ch === ch).ja)));
  ok('…the panel speaks Japanese: step text, title, status line', getComputedStyle(document.getElementById('pro-zh')).display === 'none' && /零次元/.test(document.getElementById('pro-en').textContent) && /序章 1/.test(document.getElementById('pro-step').textContent) && /巻一 · 序章/.test(document.getElementById('status').textContent));
  while (g.pro && !(PROLOGUE.step(g).kind === 'try' && PROLOGUE.step(g).ch === '王')) PROLOGUE.next(g);
  await sleep(60);
  ok('the 王 step shows the reading and the lit key 1', /オウ/.test(document.getElementById('pro-vis').textContent) && /書いてみる/.test(document.getElementById('pro-title').textContent) && [...document.querySelectorAll('#strokebar .sk.next')].map(b => b.dataset.code).join('') === 'H');
  T.toasts.length = 0; S('S');
  ok('a wrong stroke on 王 toasts in Japanese', T.toasts.some(t => /「王」の1画目は横画/.test(EN.msg(t))), T.toasts);
  S('H'); S('H'); S('S'); S('H');
  ok('writing 王 with 1 1 2 1 (Chinese order) completes the practice', g.pro.ok);
  return T.checks.splice(0);
});
await page.evaluate(() => { PROLOGUE.skip(ZHAN.game); ZHAN.game.tutor = null; ZHAN.ui.closePanel(); });
await page.waitForTimeout(400);
ok('日文 HUD: status line and stroke-bar titles in Japanese', await page.evaluate(() => /巻一 · 第一章/.test(document.getElementById('status').textContent) && /キー 1/.test(document.querySelector('#strokebar .sk').title) && /敵/.test(document.getElementById('status').textContent) && !/Scroll|Chapter/.test(document.getElementById('status').textContent)));
await page.evaluate(() => { const g = ZHAN.game; g.hurt = () => false; g.enterDim(2, { tutorial: false }); });
await page.waitForTimeout(400);
ok('日文 ascend card: Japanese title and three starting characters with readings', await page.evaluate(() => !document.getElementById('dimcard').classList.contains('hidden') && /次元を上げる/.test(document.getElementById('dimcard').textContent) && /線が一枚の紙に広がる/.test(document.getElementById('dimcard').textContent) && /ダイ・おお-きい/.test(document.getElementById('dimcard').textContent) && !/Ascend|Chapter/.test(document.getElementById('dimcard').textContent)));
for (let k = 0; k < 6 && await page.evaluate(() => !document.getElementById('dimcard').classList.contains('hidden')); k++) { await page.keyboard.press('Enter'); await page.waitForTimeout(450); }   // v0.13.8 說明卡裝不下就分頁：一次 Enter 翻一頁，最後一頁才開打
await page.waitForTimeout(200);
await page.keyboard.press('Tab');
await page.waitForTimeout(200);
ok('日文 字帖: readings and meanings in Japanese, three sections (four once the thirteen strokes are taught)', await page.evaluate(() => !document.getElementById('book').classList.contains('hidden') && document.querySelectorAll('#book-list h3').length === (localStorage.getItem('xieyi.zhan.x13') ? 4 : 3) && /コウ・くち/.test(document.getElementById('book-list').textContent) && /王・玉・主/.test(document.getElementById('book').textContent)));
await page.keyboard.press('Escape');
await page.evaluate(() => { ZHAN.ui.setPause(true); });
await page.waitForTimeout(100);
ok('日文 pause panel: Japanese buttons, with English and 中文 as the other two languages', await page.evaluate(() => document.getElementById('pause-resume').textContent === '続ける' && document.getElementById('pause-en').textContent === 'English' && document.getElementById('pause-ja').textContent === '中文' && getComputedStyle(document.getElementById('pause-lang')).display === 'none'));
await page.click('#pause-en'); await page.waitForTimeout(200);
ok('pause: 日本語 → English switches straight to English (xieyi.lang = en)', await page.evaluate(() => EN.lang === 'en' && !EN.ja && localStorage.getItem('xieyi.lang') === 'en' && document.getElementById('pause-resume').textContent === 'Resume' && /Scroll 1/.test(document.getElementById('status').textContent)));
await page.click('#pause-ja'); await page.waitForTimeout(200);
ok('pause: English → 日本語 and back again', await page.evaluate(() => EN.ja && localStorage.getItem('xieyi.lang') === 'ja' && document.getElementById('pause-resume').textContent === '続ける'));
await page.click('#pause-ja'); await page.waitForTimeout(200);
ok('pause: 中文 restores the Chinese page and saves hant', await page.evaluate(() => !EN.on && localStorage.getItem('xieyi.lang') === 'hant' && document.getElementById('pause-resume').textContent === '繼續' && /卷一/.test(document.getElementById('status').textContent)));
await page.evaluate(() => { ZHAN.ui.setPause(false); ZHAN.ui.goHome(); });
await page.click('[data-lang="hans"]'); await page.waitForTimeout(150);
await page.click('[data-enlang="ja"]'); await page.waitForTimeout(150);
ok('简体 → 日本語: simplified is switched off first', await page.evaluate(() => EN.ja && !I18N.hans && document.getElementById('btn-new').textContent === '筆を下ろす' && localStorage.getItem('xieyi.lang') === 'ja'));
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 });
ok('日本語 survives a reload', await page.evaluate(() => EN.ja && document.getElementById('btn-new').textContent === '筆を下ろす' && document.querySelector('[data-enlang="ja"]').classList.contains('on')));
await page.click('[data-lang="hant"]'); await page.waitForTimeout(150);
ok('日本語 → 繁體: back to Traditional Chinese', await page.evaluate(() => !EN.on && !I18N.hans && document.getElementById('btn-new').textContent === '落筆' && localStorage.getItem('xieyi.lang') === 'hant'));

// ============ P. 習字模式（v0.8） ============
await page.evaluate(() => { ZHAN.ui.goHome(); localStorage.removeItem('xieyi.zhan.copy'); PRACTICE.reset(); });
await page.waitForTimeout(150);
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const R = ZHAN.R;
  const bad = R.WRITABLE.filter(ch => !PROLOGUE.GLYPHS[ch] || PROLOGUE.GLYPHS[ch].map(s => s[0]).join('') !== R.SEQ[ch] || !PROLOGUE.GLYPHS[ch].every(s => s.length >= 3 && s.slice(1).every(([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1)));
  ok('every writable character (89 + 13 for the thirteen strokes) has a grid glyph whose strokes match its stroke order and stay inside the grid', R.WRITABLE10.length === 89 && R.WRITABLE.length === 102 && bad.length === 0, bad);
  // v0.13.2 米字格的字形改用 AnimCJK 的台灣楷書（src/kai.js，Arphic Public License）：每個寫得出的字、序章的每個字都要有，筆數跟筆順一樣、點都在格子裡
  const K = window.KAI || {}, kbad = [...new Set([...R.WRITABLE, ...Object.keys(PROLOGUE.GLYPHS)])].filter(ch => { const k = K[ch]; return !k || k.d.length !== R.SEQ[ch].length || k.m.length !== R.SEQ[ch].length || !k.m.every(m => m.split(' ').length >= 2 && m.split(' ').every(q => q.split(',').every(n => +n >= 0 && +n <= 1000))) || !k.d.every(d => /^M[\d,]+[CQLZ]/.test(d) && (d.match(/-?\d+/g) || []).every(n => +n >= 0 && +n <= 1000)); });
  ok('v0.13.2 every writable and prologue character (102) has an AnimCJK Kai outline and median per stroke, matching its stroke order, inside the grid (v0.13.4: plus the prologue variant examples 林 是 地 不)', Object.keys(K).length === 105 && ['林', '是', '地', '不'].every(c => K[c]) && kbad.length === 0, kbad);
  // v0.12.1 米字格字形照教育部標準字體重量（使用者：「盡量使用規範字形」）：「五」的豎從上橫往左下斜、一直到底橫；橫折的橫從豎的左邊起、折下來往內收
  const W5 = PROLOGUE.GLYPHS['五'], S5 = W5[1], Z5 = W5[2], H5 = W5[3];
  ok('v0.12.1 standard glyph forms: 五\'s vertical slants down-left to the bottom stroke, and its turn starts left of the vertical and comes back in', S5[0] === 'S' && S5[2][0] < S5[1][0] - 0.08 && S5[2][1] > H5[1][1] - 0.08 && Z5[0] === 'Z' && Z5[1][0] < S5[1][0] - 0.1 && Z5[3][0] < Z5[2][0], W5);
  const G = PRACTICE.groups();
  ok('practice list: the 89 characters in seven stroke-count groups, then the thirteen-stroke group once taught', PRACTICE.ORDER.length === 89 && new Set(PRACTICE.ORDER).size === 89 && G.map(g => g.n).join(',') === '1,2,3,4,5,6,7,13' && G.slice(0, 7).every(g => g.chars.every(ch => R.SEQ[ch].length === g.n)) && G[7].x && G[7].chars.join('') === R.EXTRA_CHARS.join(''));
  localStorage.removeItem('xieyi.zhan.x13');
  ok('…before the thirteen strokes are taught, practice lists only the 89 and will not open their characters', PRACTICE.groups().length === 7 && (PRACTICE.pick('元'), (PRACTICE.view() || {}).ch !== '元'));
  localStorage.setItem('xieyi.zhan.x13', '1'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1');
  return c;
}));
const runBefore = await page.evaluate(() => localStorage.getItem('xieyi.zhan.run'));
await page.click('#btn-practice'); await page.waitForTimeout(300);
await shot('25-practice');
ok('習字 opens from the start page and sits above it: 89 + 13 character buttons, 一 selected, nothing written, no run started', await page.evaluate(() => ZHAN.game.state === 'start' && !document.getElementById('practice').classList.contains('hidden') && document.querySelectorAll('#prac-list .pch').length === 102 && document.querySelector('#prac-list .pch.on').dataset.ch === '一' && document.querySelectorAll('#prac-vis .pg path.next').length === 1 && document.querySelectorAll('#prac-vis .pg path.done').length === 0 && document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('.overlay').id === 'practice' && /0／89/.test(document.getElementById('prac-count').textContent)));
await page.click('#prac-list .pch[data-ch="永"]'); await page.waitForTimeout(100);
await page.keyboard.press('Digit3'); await page.waitForTimeout(100);
ok('a wrong key on 永 stays at stroke 1, says which key is lit, and only key 4 is lit', await page.evaluate(() => { const v = PRACTICE.view(); return v.ch === '永' && v.k === 0 && v.wrong === 'P' && document.getElementById('prac-hint').classList.contains('wrong') && /按亮著的 4/.test(document.getElementById('prac-hint').textContent) && document.querySelectorAll('#prac-keys .pk.next').length === 1 && document.querySelector('#prac-keys .pk.next').dataset.code === 'D' && document.querySelectorAll('#prac-vis .pg path.done').length === 0; }));
for (const k of ['Digit4', 'Digit9', 'Digit0', 'Digit3']) { await page.keyboard.press(k); await page.waitForTimeout(60); }
ok('v0.13.2 the practice grid draws 永 from the AnimCJK outlines; the stroke just written is traced along its median', await page.evaluate(() => { const g = document.querySelector('#prac-vis .pg g.kai'); return !!g && g.querySelectorAll(':scope > path').length === 5 && g.querySelectorAll('mask path.drawn').length === 1 && g.querySelector('path[mask]').classList.contains('done') && !document.querySelector('#prac-vis .pg > path:not(.grid)'); }));
ok('four right keys: four strokes inked in the grid, stroke 5 (捺, key 5) lit', await page.evaluate(() => { const v = PRACTICE.view(); return v.k === 4 && !v.ok && !v.wrong && document.querySelectorAll('#prac-vis .pg path.done').length === 4 && document.querySelector('#prac-keys .pk.next').dataset.code === 'N' && !document.getElementById('prac-hint').classList.contains('wrong'); }));
await page.keyboard.press('Digit5'); await page.waitForTimeout(100);
ok('the last key finishes 永: 正, count 1, saved in xieyi.zhan.copy, the list marks it, no key lit', await page.evaluate(() => { const v = PRACTICE.view(); return v.ok && v.count === 1 && JSON.parse(localStorage.getItem('xieyi.zhan.copy'))['永'] === 1 && document.querySelector('#prac-list .pch[data-ch="永"]').classList.contains('done') && document.querySelector('#prac-list .pch[data-ch="永"] .n').textContent === '1' && /1／89/.test(document.getElementById('prac-count').textContent) && document.querySelectorAll('#prac-keys .pk.next').length === 0 && document.querySelector('#prac-vis .okmark') !== null; }));
ok('v0.13.2 practice credits the grid glyphs (AnimCJK, Arphic Public License); the license text stays folded', await page.evaluate(() => /AnimCJK/.test(document.querySelector('#practice .kai-credit').textContent) && /文鼎/.test(document.querySelector('#practice .kai-credit').textContent) && document.getElementById('kai-lic-text').classList.contains('hidden')));
await page.click('#kai-lic'); await page.waitForTimeout(250);
ok('…the license button unfolds the full Arphic Public License, unaltered; again folds it', await page.evaluate(() => { const t = document.getElementById('kai-lic-text'); return !t.classList.contains('hidden') && /^ARPHIC PUBLIC LICENSE\s+Copyright \(C\) 1999 Arphic Technology/.test(t.textContent) && /8\. DAMAGES WAIVER/.test(t.textContent) && document.getElementById('kai-lic').getAttribute('aria-expanded') === 'true'; }) && (await page.click('#kai-lic'), await page.waitForTimeout(60), await page.evaluate(() => document.getElementById('kai-lic-text').classList.contains('hidden'))));
await page.keyboard.press('Digit1'); await page.waitForTimeout(60);
ok('keys after 正 change nothing', await page.evaluate(() => { const v = PRACTICE.view(); return v.ok && v.k === 5 && v.count === 1; }));
await page.keyboard.press('Enter'); await page.waitForTimeout(80);
ok('Enter starts 永 again from stroke 1, keeping the count', await page.evaluate(() => { const v = PRACTICE.view(); return v.ch === '永' && v.k === 0 && !v.ok && v.count === 1; }));
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(60);
ok('→ moves to the next character in the list (可), ← comes back', await page.evaluate(() => PRACTICE.view().ch === '可' && document.querySelector('#prac-list .pch.on').dataset.ch === '可') && (await page.keyboard.press('ArrowLeft'), await page.waitForTimeout(60), await page.evaluate(() => PRACTICE.view().ch === '永')));
await page.click('#prac-next'); await page.waitForTimeout(60);
await page.click('#prac-keys .pk[data-code="H"]'); await page.waitForTimeout(60);
ok('the panel buttons work too: → then clicking key 1 writes 可\'s first stroke', await page.evaluate(() => PRACTICE.view().ch === '可' && PRACTICE.view().k === 1));
await page.keyboard.press('Escape'); await page.waitForTimeout(100);
ok('Esc closes 習字; still on the start page, the run save untouched', await page.evaluate((before) => document.getElementById('practice').classList.contains('hidden') && ZHAN.game.state === 'start' && localStorage.getItem('xieyi.zhan.run') === before, runBefore));
await page.click('[data-enlang="ja"]'); await page.waitForTimeout(150);
await page.click('#btn-practice'); await page.waitForTimeout(200);
ok('v0.13.2 the glyph credit in Japanese', await page.evaluate(() => /マス目の字形/.test(document.querySelector('#practice .kai-credit').textContent) && document.getElementById('kai-lic').textContent === 'Arphic Public License'));
ok('習字 in Japanese: title, count, hint and key names; reopening keeps 可 at stroke 2', await page.evaluate(() => document.querySelector('#practice h2').textContent === '習字' && /書いた字 1／89/.test(document.getElementById('prac-count').textContent) && /次は 2 画目/.test(document.getElementById('prac-hint').textContent) && PRACTICE.view().ch === '可' && PRACTICE.view().k === 1 && document.querySelector('#prac-keys .pk span').textContent === '横' && document.getElementById('btn-practice').textContent === '習字'));
await page.keyboard.press('Escape');
await page.click('[data-enlang="en"]'); await page.waitForTimeout(150);
await page.click('#btn-practice'); await page.waitForTimeout(200);
ok('v0.13.2 the glyph credit in English', await page.evaluate(() => /^Grid glyphs: Taiwan kaishu forms from AnimCJK/.test(document.querySelector('#practice .kai-credit').textContent)));
ok('Practice in English: title, count, hint, key names, readings', await page.evaluate(() => document.querySelector('#practice h2').textContent === 'Practice' && /1 of 89 characters written/.test(document.getElementById('prac-count').textContent) && /stroke 2 next/.test(document.getElementById('prac-hint').textContent) && document.querySelector('#prac-keys .pk span').textContent === 'horiz.' && /kě/.test(document.getElementById('prac-vis').textContent) && document.getElementById('btn-practice').textContent === 'Practice'));
await page.keyboard.press('Escape');
await page.click('[data-lang="hant"]'); await page.waitForTimeout(150);
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 });
ok('practice counts survive a reload', await page.evaluate(() => PRACTICE.count('永') === 1 && PRACTICE.total() === 1));

// ============ P2. 難度可換、成就（v0.10） ============
await page.evaluate(HELPERS);
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const R = ZHAN.R;
  {   // v0.11.10 難度照《墨畫蒼生》的頁籤：墨點是多難、選著的那一頁跟說明框連成一塊、說明框先寫難度名
    // v0.13.12 頁籤直排在「新的一局」那張卡的左邊，說明在右邊（左邊一道線隔開），開局的提醒橫過兩欄
    ZHAN.ui.openCard(true);
    const tabs = [...document.querySelectorAll('#start .difftabrow button.tab')], drops = tabs.map(b => b.querySelector('.drops').dataset.n).join();
    document.querySelector('#start [data-diff="normal"]').click();
    const on = tabs.filter(b => b.classList.contains('on')), pane = document.querySelector('#start .diffpane'), name = document.querySelector('#diff-desc .dname');
    const tr = on[0].getBoundingClientRect(), pr = pane.getBoundingClientRect();
    const r = { four: tabs.length === 4, drops: drops === '0,1,2,3', one: on.length === 1 && on[0].dataset.diff === 'normal' && on[0].getAttribute('aria-selected') === 'true', joined: tr.width > 0 && tr.right <= pr.left + 1 && pr.left - tr.right < 24 && tr.top >= pr.top - 1 && tr.bottom <= pr.bottom + 1, name: !!name && name.textContent === '通透', hintIn: document.querySelector('#start .difftabs').contains(document.getElementById('diff-hint')) && document.getElementById('diff-hint').getBoundingClientRect().top >= pr.bottom - 1 };
    ok('difficulty (v0.11.10, like 墨畫蒼生): four tabs with ink drops for how hard (hollow, one, two, three), the picked tab beside the pane, which names it first; the start-of-scroll hint under both (v0.13.12: tabs stacked on the 新的一局 card)', Object.values(r).every(Boolean), r);
  }
  document.querySelector('[data-diff="hard"]').click();
  ok('start page, 爐火純青 picked: the hint says a whole scroll on it earns 入木三分 and 登堂入室, and that difficulty can change while paused', /全程爐火純青/.test(document.getElementById('diff-hint').textContent) && /入木三分/.test(document.getElementById('diff-hint').textContent) && /登堂入室/.test(document.getElementById('diff-hint').textContent) && /暫停/.test(document.getElementById('diff-hint').textContent));
  document.querySelector('[data-diff="easy"]').click();
  ok('…入門 picked: the hint still names both achievements', /登堂入室/.test(document.getElementById('diff-hint').textContent) && /入木三分/.test(document.getElementById('diff-hint').textContent));
  const m = (d) => Game.migrate({ v: 3, diff: d, loop: 0, dim: 2, page: 1, learned: [], boons: {}, kills: 0, casts: 0, zheng: 0, time: 0, hp: 100, seen: [] });
  ok('old saves (difficulty could not change before v0.10) get the flags from their difficulty', m('hard').hardOnly && m('hard').noEasy && !m('normal').hardOnly && m('normal').noEasy && !m('easy').noEasy && !m('story').noEasy);
  return c;
}));
await page.evaluate(() => { ZHAN.game.setSlot(2); document.querySelector('[data-diff="hard"]').click(); });
await page.click('#btn-new'); await page.waitForTimeout(300);
ok('a new run on 爐火純青 starts with both flags set', await page.evaluate(() => { const r = ZHAN.game.run; return r.diff === 'hard' && r.hardOnly === true && r.noEasy === true && !r.skip; }));
await page.evaluate(() => { const g = ZHAN.game; g.tutor = null; ZHAN.ui.closePanel(); if (g.pro) g.enterDim(1, { tutorial: false }); g.state = 'play'; });
await page.click('#btn-pause'); await page.waitForTimeout(150);
ok('pause panel: a row of four difficulty buttons, 爐火純青 marked, a hint that this scroll is still all 爐火純青 and that difficulty never changes halfway through a level', await page.evaluate(() => { const b = [...document.querySelectorAll('#pause-diff button')], h = document.getElementById('pause-diff-hint').textContent; return b.length === 4 && b.filter(x => x.classList.contains('on')).map(x => x.dataset.pdiff).join() === 'hard' && /入木三分/.test(h) && /不會在一關打到一半時生效/.test(h) && document.getElementById('pause-diff-pick').classList.contains('hidden'); }));
ok('v0.13.12 pause panel (after 《墨畫蒼生》’s middle card with pages): a left rail — 暫停, 繼續, the pages 設定 難度 存檔, then 筆陣圖 再看一次教學 回到主頁 — and the picked page on the right; 難度 names the difficulty in the rail; 設定 holds 文字 聲音 畫面動態 寫法 回饋 rows (畫面動態 since v0.13.24, 寫法 since v0.14); 匯出 and 匯入 side by side on 存檔; Esc 回到遊戲 in the page header', await page.evaluate(() => {
  const rail = document.getElementById('prail'), ra = rail.getBoundingClientRect(), nav = [...document.querySelectorAll('#pnav [data-pg]')].map(b => b.dataset.pg).join();
  const order = [...rail.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.id || b.dataset.pg).join();
  const pg = (k) => { ZHAN.ui.pausePage(k); const on = [...document.querySelectorAll('#pause .ppage')].filter(e => e.classList.contains('on')); return on.length === 1 && on[0].id === 'ppg-' + k && document.querySelector('#pnav [data-pg="' + k + '"]').classList.contains('on') && on[0].getBoundingClientRect().left >= ra.right - 1; };
  const a = pg('set'), labs = [...document.querySelectorAll('#ppg-set .prow .plab')].map(e => e.textContent).join(), esc = /Esc/.test(document.querySelector('#ppg-set .ph').textContent);
  const b = pg('diff') && document.querySelectorAll('#pause-diff button').length === 4 && /通透|爐火純青|入門|故事/.test(document.getElementById('pnav-diff').textContent);
  const c = pg('save'), o = document.getElementById('pause-out').getBoundingClientRect(), n = document.getElementById('pause-in').getBoundingClientRect();
  ZHAN.ui.pausePage('diff');
  return nav === 'set,diff,save' && /^pause-resume,set,diff,save,.*pause-help,pause-teach,pause-home$/.test(order) && a && labs === '文字,聲音,畫面動態,寫法,回饋' && esc && b && c && Math.abs(o.top - n.top) < 3 && n.left > o.right;
}));
await page.click('#pause-diff button[data-pdiff="normal"]'); await page.waitForTimeout(80);
await shot('26-pause-diff');
ok('clicking 通透 offers two ways (from the next level / switch now and replay this level) and a red warning that 入木三分 is lost; nothing changed yet', await page.evaluate(() => { const b = document.querySelector('#pause-diff button[data-pdiff="normal"]'), h = document.getElementById('pause-diff-hint'); return b.classList.contains('arm') && !document.getElementById('pause-diff-pick').classList.contains('hidden') && /下一關起換成通透/.test(document.getElementById('pdiff-next').textContent) && /重打這一關/.test(document.getElementById('pdiff-restart').textContent) && !!document.getElementById('pdiff-cancel') && h.classList.contains('warn') && /入木三分/.test(h.querySelector('.lose').textContent) && getComputedStyle(h).color !== getComputedStyle(h.querySelector('.lose')).color && !/登堂入室了/.test(h.textContent) && ZHAN.game.run.diff === 'hard'; }));
await page.click('#pdiff-next'); await page.waitForTimeout(80);
ok('"from the next level": this level stays 爐火純青 (flags untouched), 通透 is scheduled — in the save too, dashed on its button, named in the status line', await page.evaluate(() => { const g = ZHAN.game, r = g.run, s = JSON.parse(localStorage.getItem('xieyi.zhan.run2')); return r.diff === 'hard' && r.diffNext === 'normal' && r.hardOnly && g.D() === ZHAN.R.DIFF.hard && s.diffNext === 'normal' && s.diff === 'hard' && document.querySelector('#pause-diff button[data-pdiff="normal"]').classList.contains('next') && /已排定/.test(document.getElementById('pause-diff-hint').textContent); }));
await page.click('#pause-diff button[data-pdiff="hard"]'); await page.waitForTimeout(80);
ok('clicking the current difficulty cancels what was scheduled; nothing lost', await page.evaluate(() => { const r = ZHAN.game.run, s = JSON.parse(localStorage.getItem('xieyi.zhan.run2')); return !r.diffNext && !s.diffNext && r.diff === 'hard' && r.hardOnly && r.noEasy; }));
await page.click('#pause-diff button[data-pdiff="normal"]'); await page.click('#pdiff-next'); await page.waitForTimeout(80);
await page.click('#pause-resume');
await run('diff-next', async () => {
  const { g, ok, until } = T;
  ok('…the status line names the scheduled difficulty', /下一關/.test(document.getElementById('status').textContent));
  g.line.wave = g.line.waves.length - 1; g.line.queue = []; g.line.introT = 0; g.line.done = false; g.foes = [];
  await until(() => g.state === 'play' && g.line && g.line.arc === 1, 6000);
  ok('…the next level (承) starts on 通透: applied at its start, so 爐火純青 "all the way" is gone (still never 故事/入門)', g.line.arc === 1 && g.run.diff === 'normal' && !g.run.diffNext && !g.run.hardOnly && g.run.noEasy && g.D() === ZHAN.R.DIFF.normal && JSON.parse(localStorage.getItem('xieyi.zhan.run2')).diff === 'normal');
  return T.checks.splice(0);
});
await page.evaluate(() => { const g = ZHAN.game; g.p.hp = 40; g.run.kills += 5; });
const hpStart = await page.evaluate(() => JSON.parse(localStorage.getItem('xieyi.zhan.run2')).hp);
await page.click('#btn-pause'); await page.waitForTimeout(100);
await page.click('#pause-diff button[data-pdiff="easy"]'); await page.waitForTimeout(80);
ok('clicking 入門 warns that 登堂入室 would be lost', await page.evaluate(() => { const h = document.getElementById('pause-diff-hint'); return h.classList.contains('warn') && /登堂入室/.test(h.querySelector('.lose').textContent); }));
await page.click('#pdiff-restart'); await page.waitForTimeout(300);
ok('"switch now and replay this level": the pause closes, 入門 now, and 承 starts over from its beginning (HP and kills as they were then)', await page.evaluate((hp0) => { const g = ZHAN.game; return document.getElementById('pause').classList.contains('hidden') && g.state === 'play' && g.dim === 1 && g.line.arc === 1 && g.run.diff === 'easy' && !g.run.noEasy && g.D() === ZHAN.R.DIFF.easy && Math.abs(g.p.hp - hp0) < 1e-6 && g.p.hp > 40; }, hpStart));
await page.evaluate(() => { ZHAN.game.state = 'ascend'; });
await page.click('#btn-pause'); await page.waitForTimeout(100);
await page.click('#pause-diff button[data-pdiff="hard"]'); await page.waitForTimeout(80);
ok('while waiting to ascend (the next chapter has not started) there is just one way: switch now', await page.evaluate(() => !!document.getElementById('pdiff-now') && !document.getElementById('pdiff-restart') && !document.getElementById('pdiff-next')));
await page.click('#pdiff-now'); await page.waitForTimeout(80);
ok('…switched at once: back to 爐火純青, but "all the way" stays lost', await page.evaluate(() => { const r = ZHAN.game.run; return r.diff === 'hard' && !r.hardOnly && !r.noEasy; }));
await page.evaluate(() => { ZHAN.game.state = 'play'; });
await page.click('#pause-resume');
await run('v010-ach', async () => {
  const { g, R, ok, sleep, until, quiet, quietLine, achs } = T;
  const drop = (...n) => { const a = JSON.parse(localStorage.getItem('xieyi.zhan.ach') || '{}'); for (const k of n) delete a[k]; localStorage.setItem('xieyi.zhan.ach', JSON.stringify(a)); };
  // 卷終：全程爐火純青兩個一起得（包含關係）；跳關的局不算；第二卷寫完得周而復始
  drop('入木三分', '登堂入室', '周而復始');
  g.run.hardOnly = true; g.run.noEasy = true; g.run.diff = 'hard'; g.run.skip = false; g.run.loop = 0; g.state = 'play'; g.win();
  ok('卷終 with the whole scroll on 爐火純青: 入木三分 and 登堂入室 together (inclusion), not 周而復始 on the first scroll', !!Game.achs()['入木三分'] && !!Game.achs()['登堂入室'] && !Game.achs()['周而復始'] && achs.indexOf('入木三分') >= 0);
  drop('入木三分', '登堂入室'); g.run.skip = true; g.state = 'play'; g.win();
  ok('a run that skipped ahead (4D button, ?dim=) earns neither', !Game.achs()['入木三分'] && !Game.achs()['登堂入室']);
  g.run.skip = false; g.run.loop = 1; g.state = 'play'; g.win();
  ok('卷終 of the second scroll: 周而復始', !!Game.achs()['周而復始']);
  await sleep(200);
  ok('several achievements at once queue up in the pop-up, one after another (not all at once)', !document.getElementById('achpop').classList.contains('hidden') && document.getElementById('achpop-name').textContent === '入木三分');
  g.run.loop = 0; ZHAN.ui.closePanel(); document.getElementById('win').classList.add('hidden');
  // 一字不差：一維的錯筆照算（教程裡的不算）
  g.enterDim(1, { tutorial: false }); quietLine();
  ok('一字不差: entering 起 resets the wrong-stroke count', g.run.lineWrong === 0);
  g.foes = []; const f = LINE.spawnOne(g, '十', 1, { x: g.p.x + 4, form: 0, still: true }); g.line.face = 1;
  T.S(f.seq[0] === 'H' ? 'S' : 'H');
  ok('…a wrong stroke on the line counts', g.run.lineWrong === 1, g.run.lineWrong);
  g.tutor = { step: {} }; g.line.stall = 0; T.S(f.seq[0] === 'H' ? 'S' : 'H'); g.tutor = null;
  ok('…but not during the tutorial', g.run.lineWrong === 1, g.run.lineWrong);
  drop('一字不差'); g.run.lineWrong = 0; g.state = 'play'; g.dim = 1; g.dimClear();
  ok('…clearing the line with no wrong stroke: 一字不差', !!Game.achs()['一字不差']);
  // 毫髮無傷：第二章起一關沒挨打
  drop('毫髮無傷'); quiet(0); g.hurt(3); g.pageClear();
  ok('毫髮無傷: a page cleared after a hit does not count', !Game.achs()['毫髮無傷'] && g.lvHit);
  quiet(0); g.startPage(0); g.state = 'play'; g.introT = 1e9; g.pageClear();
  ok('…a page cleared without a hit does', !!Game.achs()['毫髮無傷']);
  ZHAN.ui.closePanel(); document.getElementById('reward').classList.add('hidden');
  // 表裡如一：莫比烏斯環上往同一個方向走滿兩圈
  drop('表裡如一'); quiet(2); g.lvMob = false; g.p.x = R.MOBIUS.L / 2 + 1.5 * R.MOBIUS.L; await sleep(120);
  ok('表裡如一: one and a half rounds of the Möbius strip is not enough', !Game.achs()['表裡如一']);
  g.p.x = R.MOBIUS.L / 2 - 2 * R.MOBIUS.L - 0.2; await sleep(120);
  ok('…two full rounds (either way) is', !!Game.achs()['表裡如一']);
  return T.checks.splice(0);
});
// 臨池學書：習字把字庫每個字寫過一遍
await page.evaluate(() => { ZHAN.ui.goHome(); const a = JSON.parse(localStorage.getItem('xieyi.zhan.ach') || '{}'); delete a['臨池學書']; localStorage.setItem('xieyi.zhan.ach', JSON.stringify(a));
  const R = ZHAN.R, last = PRACTICE.ORDER[PRACTICE.ORDER.length - 1];
  for (const ch of PRACTICE.ORDER) if (ch !== last && !PRACTICE.count(ch)) { PRACTICE.pick(ch); for (const c of R.SEQ[ch]) PRACTICE.stroke(c); }
  PRACTICE.pick(last); });
await page.click('#btn-practice'); await page.waitForTimeout(150);
ok('臨池學書: all but the last character written, not yet earned', await page.evaluate(() => !PRACTICE.all() && !Game.achs()['臨池學書'] && PRACTICE.total() === PRACTICE.ORDER.length - 1));
for (const k of await page.evaluate(() => { const ch = PRACTICE.view().ch; return ZHAN.R.SEQ[ch].split('').map(c => ZHAN.R.STROKES[c].key); })) { await page.keyboard.press(String(k)); await page.waitForTimeout(30); }
await page.waitForTimeout(200);
ok('…writing the last one in 習字 earns it, outside any run (its pop-up waits in line behind the others)', await page.evaluate(() => PRACTICE.all() && !!Game.achs()['臨池學書'] && T.achs.indexOf('臨池學書') >= 0 && !document.getElementById('achpop').classList.contains('hidden')));
await page.keyboard.press('Escape'); await page.waitForTimeout(150);
await shot('27-achrow');
await page.click('#btn-ach'); await page.waitForTimeout(150);
await shot('27-achlist');
ok('the 成就 button opens the list: fourteen entries, each a little seal, a name, how to earn it, and when/at what difficulty if earned', await page.evaluate(() => { const items = [...document.querySelectorAll('#achpanel #achrow .ach')], on = items.filter(x => x.classList.contains('on')); return !document.getElementById('achpanel').classList.contains('hidden') && items.length === 14 && on.length >= 7 && items.every(x => x.querySelector('.aseal').children.length === 4 && x.querySelector('.abody b') && x.querySelector('.abody p').textContent.length > 4) && on.every(x => /得於/.test(x.querySelector('small').textContent)) && /得了 \d+／14/.test(document.getElementById('ach-count').textContent); }));
await page.keyboard.press('Escape'); await page.waitForTimeout(100);
ok('…Esc closes it, back on the start page', await page.evaluate(() => document.getElementById('achpanel').classList.contains('hidden') && ZHAN.game.state === 'start'));
// v0.13.12 起始頁照《墨畫蒼生》v0.9.190：左邊一張紙（字標、故事、一直排的選單），右邊露出三相戰鬥示範；
// 「新的一局」攤開一張卡（難度頁籤直排、說明、落筆）；最下一行文字與聲音；回饋泡泡在右上
await page.evaluate(() => ZHAN.ui.openCard(true)); await page.waitForTimeout(400);   // 朱色短槓淡入 0.2 息
ok('start page (v0.13.12, after 《墨畫蒼生》 v0.9.190): a paper on the left holds the logo, the story and one vertical menu — 續卷 (only with a save), 新的一局, 存檔, 序章 習字, 筆陣圖 成就, 三維教程 四維教程 (v0.13.14, v0.13.15), 四維樣板 觸控板寫字 (v0.14) — the picked item marked by a short red bar; 新的一局 opens a card with the four difficulties as vertical tabs and 落筆 a brush stroke; 文字 and 聲音 on the bottom row; 回饋 a bubble at the top right; the battle demo shows on the right', await page.evaluate(() => {
  const items = [...document.querySelectorAll('#start .st-menu .st-item')], ids = items.map(b => b.id).join();
  const cover = document.getElementById('st-cover').getBoundingClientRect(), menu = document.querySelector('#start .st-menu').getBoundingClientRect(), logo = document.querySelector('#start h1.logo').getBoundingClientRect();
  const card = document.getElementById('st-card').getBoundingClientRect(), tabs = [...document.querySelectorAll('#st-card .difftabrow .tab')].map(b => b.getBoundingClientRect());
  const cs = getComputedStyle(document.getElementById('btn-new')), mask = cs.maskImage || cs.webkitMaskImage || 'none';
  const nw = document.getElementById('st-new'), bar = getComputedStyle(nw, '::before'), red = bar.backgroundColor.match(/\d+/g).map(Number);
  const say = document.getElementById('btn-say'), sr = say.getBoundingClientRect(), foot = document.querySelector('#start .footrow');
  const at = document.getElementById('attract'), A = window.ATTRACT;
  return ids === 'btn-cont,st-new,btn-saves,btn-pro,btn-practice,btn-help,btn-ach,btn-t3,btn-t4,btn-4d,btn-hand'
    && cover.left <= 1 && menu.right <= cover.right + 1 && logo.right <= cover.right && logo.top < menu.top
    && card.left >= cover.right - 40 && tabs.length === 4 && tabs.every((r, i) => !i || (r.top >= tabs[i - 1].bottom - 1 && Math.abs(r.left - tabs[0].left) < 2))
    && /url/.test(mask) && nw.classList.contains('on') && nw.getAttribute('aria-expanded') === 'true' && +bar.opacity > .9 && red[0] > red[1] + 80
    && say.classList.contains('bubble') && sr.top < 80 && innerWidth - sr.right < 100 && !!foot.querySelector('.langseg.seg') && !!foot.querySelector('#start-sound .seg')
    && at.classList.contains('on') && !!A && A.on;
}));
// v0.13.14 起始頁的「三維教程」（使用者：「四維目前玩法和三維接近，玩家通過二維達到三維之後，系統應該保留無限次回訪三維教程功能」）
{
  const snap = () => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]])); });
  const keep = await page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  ok('v0.13.14 3D tutorial on the start page: hidden on a clean slate and after only a 4D-prototype run; shown once chapter 3 is reached through 2D — the chapter-3 tutorial walked or skipped, 由面及體 earned, or a slot holding a run in 3D', await page.evaluate(() => {
    const run = (o) => JSON.stringify(Object.assign({ v: 3, diff: 'normal', loop: 0, dim: 1, page: 0, learned: ['大'], boons: {}, kills: 0, casts: 0, zheng: 0, time: 0, hp: 100, seen: [] }, o));
    const vis = () => { ZHAN.ui.goHome(); const b = document.getElementById('btn-t3'); return !b.classList.contains('hidden') && b.getBoundingClientRect().height > 0; };
    localStorage.clear(); const a = !vis() && !Game.drillOk();
    localStorage.setItem('xieyi.zhan.run2', run({ dim: 4, skip: true })); const b = !vis();
    localStorage.clear(); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); const c = vis();
    localStorage.clear(); localStorage.setItem('xieyi.zhan.ach', JSON.stringify({ 由面及體: { t: 1, diff: 'normal' } })); const d = vis();
    localStorage.clear(); localStorage.setItem('xieyi.zhan.run3', run({ dim: 3, page: 2 })); const e = vis();
    return a && b && c && d && e ? true : [a, b, c, d, e];
  }));
  await page.evaluate((o) => { localStorage.clear(); for (const k in o) localStorage.setItem(k, o[k]); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); ZHAN.game.setSlot(1); ZHAN.ui.goHome(); }, keep);
  const s0 = await snap();
  await page.click('#btn-t3'); await page.waitForTimeout(500);
  ok('…clicking it walks the chapter-3 tutorial right away, in 3D, in a run held only in memory: no chapter card, no level card, no lesson', await page.evaluate(() => { const g = ZHAN.game, hid = (id) => document.getElementById(id).classList.contains('hidden'); return g.drill && g.dim === 3 && g.state === 'play' && g.tutor && g.tutor.kind === 't3' && g.tutor.drill && g.tutor.i === 0 && hid('start') && hid('dimcard') && hid('lesson') && !hid('coach') && !ZHAN.ui.state.panel; }));
  await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  await page.keyboard.down('KeyQ'); await page.waitForFunction(() => ZHAN.game.tutor && ZHAN.game.tutor.step.id === 't3e', null, { timeout: 4000 }).catch(() => {}); await page.keyboard.up('KeyQ');
  ok('…it is the real drill: Q walks into the gold ring and E comes next; walking earns nothing (眼觀六路 stays out of reach)', await page.evaluate(() => ZHAN.game.tutor && ZHAN.game.tutor.step.id === 't3e' && ZHAN.game.award('眼觀六路') === false));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('…Esc pauses with only 設定 to pick: no difficulty or saves in a drill', await page.evaluate(() => { const p = document.getElementById('pause'), on = (k) => document.querySelector('#pnav [data-pg="' + k + '"]').getBoundingClientRect().height > 0; return !p.classList.contains('hidden') && p.classList.contains('drill') && on('set') && !on('diff') && !on('save') && document.querySelector('#pause .ppage.on').dataset.pg === 'set' && document.getElementById('pause-teach').classList.contains('hidden'); }));
  await page.click('#pause-home'); await page.waitForTimeout(400);
  ok('…回到主頁 leaves it: back on the start page and nothing written (saves, best, achievements, difficulty, tips, taught)', await page.evaluate(() => ZHAN.game.state === 'start' && !ZHAN.game.drill && !document.getElementById('start').classList.contains('hidden')) && (await snap()) === s0);
  await page.click('#btn-t3'); await page.waitForTimeout(400); await page.click('#coach-skip'); await page.waitForTimeout(300);
  ok('…open it again — as often as you like: 跳過教程 goes home, nothing written', await page.evaluate(() => ZHAN.game.state === 'start' && !ZHAN.game.drill && !document.getElementById('start').classList.contains('hidden') && !document.getElementById('btn-t3').classList.contains('hidden')) && (await snap()) === s0);
  await page.click('#btn-t3'); await page.waitForTimeout(400);
  await page.evaluate(() => { const g = ZHAN.game; while (g.tutor && g.tutor.step.id !== 't3go') TUTOR.next(g); }); await page.waitForTimeout(100);
  const endTx = await page.evaluate(() => document.getElementById('coach-zh').textContent);
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  ok('…walked to the end it says this drill is not saved and points back to 三維教程; Enter goes home; still nothing written, and 續卷 is where it was', /這一趟不寫存檔/.test(endTx) && /三維教程/.test(endTx) && !/這一關開打/.test(endTx) && await page.evaluate(() => ZHAN.game.state === 'start' && !ZHAN.game.drill) && (await snap()) === s0, [endTx]);
  const names = [];
  for (const lang of ['en', 'ja', 'vi', 'hant']) { await page.click(lang === 'hant' ? '[data-lang="hant"]' : '[data-enlang="' + lang + '"]'); await page.waitForTimeout(150); names.push(await page.evaluate(() => document.getElementById('btn-t3').textContent.trim())); }
  ok('…its name in four languages', names.join('|') === '3D tutorial|三次元の練習|Hướng dẫn 3 chiều|三維教程', names);
  // v0.13.15 起始頁的「四維教程」：同一個做法，到過四維以後才出現
  ok('v0.13.15 4D tutorial on the start page: hidden on a clean slate, after only a 4D-prototype run, and with only the 3D one unlocked; shown once chapter 4 is reached — the chapter-4 tutorial walked or skipped, 耳聽八方 earned, or a slot holding a run in 4D', await page.evaluate(() => {
    const run = (o) => JSON.stringify(Object.assign({ v: 3, diff: 'normal', loop: 0, dim: 1, page: 0, learned: ['大'], boons: {}, kills: 0, casts: 0, zheng: 0, time: 0, hp: 100, seen: [] }, o));
    const vis = () => { ZHAN.ui.goHome(); const b = document.getElementById('btn-t4'); return !b.classList.contains('hidden') && b.getBoundingClientRect().height > 0; };
    const row = () => document.querySelector('#start .st-drills').getBoundingClientRect().height;
    localStorage.clear(); const a = !vis() && !Game.drill4Ok() && row() === 0;
    localStorage.setItem('xieyi.zhan.run2', run({ dim: 4, skip: true })); const b = !vis();
    localStorage.clear(); localStorage.setItem('xieyi.zhan.tut3', '1'); const c = !vis() && row() > 0;
    localStorage.clear(); localStorage.setItem('xieyi.zhan.tut4', '1'); const d = vis();
    localStorage.clear(); localStorage.setItem('xieyi.zhan.ach', JSON.stringify({ 耳聽八方: { t: 1, diff: 'normal' } })); const e = vis();
    localStorage.clear(); localStorage.setItem('xieyi.zhan.run3', run({ dim: 4, page: 1 })); const f = vis();
    return a && b && c && d && e && f ? true : [a, b, c, d, e, f];
  }));
  await page.evaluate((o) => { localStorage.clear(); for (const k in o) localStorage.setItem(k, o[k]); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); ZHAN.game.setSlot(1); ZHAN.ui.goHome(); }, keep);
  const s1 = await snap();
  await page.click('#btn-t4'); await page.waitForTimeout(500);
  ok('…clicking it walks the chapter-4 tutorial right away, in 4D at the middle of w, in a run held only in memory: no chapter card, no level card, no lesson', await page.evaluate(() => { const g = ZHAN.game, hid = (id) => document.getElementById(id).classList.contains('hidden'); return g.drill && g.dim === 4 && g.state === 'play' && g.tutor && g.tutor.kind === 't4' && g.tutor.drill && g.tutor.step.id === 't4a' && g.p.w === R.HYPER.N / 2 && hid('dimcard') && hid('lesson') && hid('start') && !hid('coach'); }));
  await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  await page.keyboard.down('KeyU'); await page.waitForFunction(() => ZHAN.game.tutor && ZHAN.game.tutor.step.id === 't4y', null, { timeout: 4000 }).catch(() => {}); await page.keyboard.up('KeyU');
  ok('…it is the real drill: U walks up to the gold line and Y comes next', await page.evaluate(() => ZHAN.game.tutor && ZHAN.game.tutor.step.id === 't4y'));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('…Esc pauses with only 設定 to pick', await page.evaluate(() => { const p = document.getElementById('pause'), on = (k) => document.querySelector('#pnav [data-pg="' + k + '"]').getBoundingClientRect().height > 0; return !p.classList.contains('hidden') && p.classList.contains('drill') && on('set') && !on('diff') && !on('save'); }));
  await page.click('#pause-home'); await page.waitForTimeout(400);
  ok('…回到主頁 leaves it with nothing written', await page.evaluate(() => ZHAN.game.state === 'start' && !ZHAN.game.drill) && (await snap()) === s1);
  await page.click('#btn-t4'); await page.waitForTimeout(400); await page.click('#coach-skip'); await page.waitForTimeout(300);
  ok('…open it again: 跳過教程 goes home, nothing written', await page.evaluate(() => ZHAN.game.state === 'start' && !ZHAN.game.drill && !document.getElementById('btn-t4').classList.contains('hidden')) && (await snap()) === s1);
  await page.click('#btn-t4'); await page.waitForTimeout(400);
  await page.evaluate(() => { const g = ZHAN.game; while (g.tutor && g.tutor.step.id !== 't4go') TUTOR.next(g); }); await page.waitForTimeout(100);
  const end4 = await page.evaluate(() => document.getElementById('coach-zh').textContent);
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  ok('…walked to the end it says this drill is not saved and points back to 四維教程; Enter goes home; still nothing written', /這一趟不寫存檔/.test(end4) && /四維教程/.test(end4) && !/這一關開打/.test(end4) && await page.evaluate(() => ZHAN.game.state === 'start' && !ZHAN.game.drill) && (await snap()) === s1, [end4]);
  const names4 = [], fit = [];
  for (const lang of ['en', 'ja', 'vi', 'hant']) { await page.click(lang === 'hant' ? '[data-lang="hant"]' : '[data-enlang="' + lang + '"]'); await page.waitForTimeout(150); names4.push(await page.evaluate(() => document.getElementById('btn-t4').textContent.trim())); fit.push(await page.evaluate(() => { const c = document.getElementById('st-cover').getBoundingClientRect(), a = document.getElementById('btn-t3').getBoundingClientRect(), b = document.getElementById('btn-t4').getBoundingClientRect(); return b.right <= c.right && Math.abs(a.top - b.top) < 2 && b.left >= a.right; })); }
  ok('…its name in four languages, side by side with 三維教程 inside the paper in each', names4.join('|') === '4D tutorial|四次元の練習|Hướng dẫn 4 chiều|四維教程' && fit.every(Boolean), [names4, fit]);
}
ok('v0.13.12 新的一局 folds: with a save in the picked slot the card starts folded (續卷 is the way in); 新的一局 opens it, again closes it, Esc closes it; with the picked slot empty it starts open', await page.evaluate(() => {
  const cardOpen = () => document.getElementById('st-card').classList.contains('open') && getComputedStyle(document.getElementById('st-card')).display !== 'none';
  const k = (c) => document.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: c, bubbles: true }));
  const sv = localStorage.getItem('xieyi.zhan.run' + (ZHAN.game.slot === 1 ? '' : ZHAN.game.slot));
  if (!sv) localStorage.setItem('xieyi.zhan.run', JSON.stringify(Object.assign({}, JSON.parse(localStorage.getItem('xieyi.zhan.run4')), { god: false, dim: 2, page: 0 })));
  ZHAN.game.setSlot(sv ? ZHAN.game.slot : 1); ZHAN.ui.goHome();
  const a = !cardOpen() && !document.getElementById('st-live').classList.contains('hidden');
  document.getElementById('st-new').click(); const b = cardOpen();
  document.getElementById('st-new').click(); const c = !cardOpen();
  document.getElementById('st-new').click(); k('Escape'); const d = !cardOpen() && ZHAN.game.state === 'start';
  const freeN = [1, 2, 3].find(n => !Game.savedRun(n)); let e = true;
  if (freeN) { ZHAN.game.setSlot(freeN); ZHAN.ui.goHome(); e = cardOpen() && document.getElementById('st-live').classList.contains('hidden'); ZHAN.game.setSlot(sv ? ZHAN.game.slot : 1); }
  if (!sv) localStorage.removeItem('xieyi.zhan.run');
  ZHAN.ui.goHome();
  return a && b && c && d && e;
}));
ok('v0.13.12 存檔 opens the four slots in a panel of their own (n／4 used); the menu item names the picked slot; Esc closes it back to the start page', await page.evaluate(() => {
  document.getElementById('btn-saves').click();
  const sp = document.getElementById('savepanel'), a = !sp.classList.contains('hidden') && sp.querySelectorAll('#slots .slot').length === 4 && /\d／4/.test(document.getElementById('saves-count').textContent) && /第.格|無敵格/.test(document.getElementById('saves-n').textContent);
  document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
  return a && sp.classList.contains('hidden') && ZHAN.game.state === 'start';
}));
ok('v0.13.12 start page sound switch (bottom row): 關 mutes (the same setting as the pause row and N), 開 turns it back on', await page.evaluate(() => {
  const off = document.querySelector('#start-sound [data-sound="off"]'), on = document.querySelector('#start-sound [data-sound="on"]');
  off.click(); const a = SFX.muted && off.classList.contains('on') && !on.classList.contains('on') && localStorage.getItem('xieyi.zhan.mute') === '1';
  on.click(); return a && !SFX.muted && on.classList.contains('on');
}));
ok('Chinese start page shows no English: the English intro and the English title are hidden, no English in the button tooltips', await page.evaluate(() => [...document.querySelectorAll('#start p.en, #start .entitle')].every(e => getComputedStyle(e).display === 'none') && ![...document.querySelectorAll('#start [title]')].some(e => /[A-Za-z]{4,}/.test(e.title)) && ![...document.querySelectorAll('#start button')].filter(b => !b.closest('.langrow')).some(b => /[A-Za-z]{3,}/.test(b.textContent))));

// ============ Q. 標題（v0.8.1） ============
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const h1 = document.querySelector('#start h1.logo'), spans = [...h1.querySelectorAll(':scope > span')];
  const sweep = h1.querySelector('svg.sweep'), splat = spans[0].querySelector('svg.splat');
  ok('logo: four characters, still read as 力透紙背; each carries its own glyph for the bleed and the see-through ghost', spans.length === 4 && spans.map(s => s.firstChild.nodeValue).join('') === '力透紙背' && spans.map(s => s.dataset.g).join('') === '力透紙背');
  ok('logo: 力 is cinnabar and larger, the title is bold, every character is inked through #f-ink', getComputedStyle(spans[0]).color === 'rgb(180, 57, 42)' && parseFloat(getComputedStyle(spans[0]).fontSize) > parseFloat(getComputedStyle(spans[1]).fontSize) && getComputedStyle(h1).fontWeight === '700' && spans.every(s => /f-ink/.test(getComputedStyle(s).filter)));
  {   // v0.11.8 四個字整字砸下來，照標誌的四個時刻著地：上面那一小段、右邊大弧連底下一鉤、撇各自寫完，「人」著地；橫掃那一筆最後
    const sec = (v) => parseFloat(v) || 0, hits = MARK.hits(), land = spans.map(s => sec(getComputedStyle(s).animationDelay) + 0.34 * 0.55);
    const synced = land.every((t, i) => Math.abs(t - hits[i]) < 0.01), even = Math.max(...[1, 2, 3].map(i => hits[i] - hits[i - 1])) - Math.min(...[1, 2, 3].map(i => hits[i] - hits[i - 1])) < 0.1;
    const r = { synced, order: hits.every((t, i) => i === 0 || t > hits[i - 1]), even, slam: spans.every(s => getComputedStyle(s).animationName === 'logo-slam'), sweepLast: sec(getComputedStyle(sweep).animationDelay) > hits[3], seal: sec(getComputedStyle(document.querySelector('#start .xieyi-seal')).animationDelay) > hits[3], noWriter: !document.querySelector('#start h1.logo svg.ti') };
    ok('logo (v0.11.8): each character slams down whole, landing on the mark\'s beats — its three strokes (the top piece, the arc and hook, the 撇) and the 人 — then the horizontal sweep last', Object.values(r).every(Boolean), Object.assign(r, { hits: hits.map(t => +t.toFixed(2)) }));
  }
  ok('logo: the sweep is the game\'s own brush (no NaN) with dry-brush streaks, and 力 has its splatter', !!sweep && /^M[\d.\- LMZ]+$/.test(sweep.querySelector('path').getAttribute('d')) && sweep.querySelectorAll('path').length === 3 && !!splat && splat.querySelectorAll('g').length >= 8);
  ok('logo and seal filters exist; the seal (v0.10 recut): only its red ground goes through #f-stamp, the bold characters through #f-carve, nothing punched through the whole face', ['f-ink', 'f-bleed', 'f-dry', 'f-stamp', 'f-carve'].every(id => document.getElementById(id) && document.getElementById(id).tagName === 'filter') && /f-stamp/.test(getComputedStyle(document.getElementById('seal'), '::before').filter) && getComputedStyle(document.getElementById('seal')).filter === 'none' && [...document.querySelectorAll('#seal span')].every(s => /f-carve/.test(getComputedStyle(s).filter)) && getComputedStyle(document.getElementById('seal')).fontWeight === '700');
  return c;
}));
await page.evaluate(() => MARK.ready);
ok('mark: drawn on a canvas (760×514) with the 人 on top, right of the title and clear of every header line', await page.evaluate(() => {
  const m = document.querySelector('#start .mark'), cv = m.querySelector('canvas.rib'), ren = m.querySelector('img.ren'), r = m.getBoundingClientRect();
  const hit = (e) => { const q = e.getBoundingClientRect(); return !(q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom); };
  return MARK.mounted && m.getAttribute('aria-hidden') === 'true' && !!cv && cv.width === 760 && cv.height === 514 && !!ren && ren.complete && ren.naturalWidth === 760 && [...document.querySelectorAll('#start .series, #start h1.logo, #start .entitle, #start .title-subs .sub')].every(e => !hit(e)) && r.left > document.querySelector('#start h1.logo').getBoundingClientRect().right;
}));
await page.waitForFunction(() => getComputedStyle(document.querySelector('#start .xieyi-seal')).opacity === '1' && !document.querySelector('#start .xieyi-seal').getAnimations().some(x => x.playState === 'running'), null, { timeout: 8000 }).catch(() => {});   // v0.11.7 起印在標題落定、掃完才蓋（v0.11.8 約 3.6 息，v0.12.3 約 3.25 息）
ok('寫意 seal (v0.11.6, like 墨畫蒼生): the same seal as in 墨畫蒼生\'s wordmark (red ground, 寫意 in the bold face), stamped at the lower right of the title, left of the mark', await page.evaluate(() => {
  const s = document.querySelector('#start .xieyi-seal'), r = s.getBoundingClientRect(), h = document.querySelector('#start h1.logo').getBoundingClientRect(), m = document.querySelector('#start .mark').getBoundingClientRect();
  const chars = [...s.querySelectorAll('[data-char]')].map(e => e.dataset.char).join('');
  return chars === '寫意' && s.querySelector('g').getAttribute('fill') === '#b4392a' && s.getAttribute('aria-hidden') === 'true' && r.left >= h.right - 2 && r.right <= m.left && r.bottom <= h.bottom + 2 && r.top >= h.top + h.height * 0.3 && r.height > 20 && getComputedStyle(s).opacity === '1';
}));
// v0.12.3 開場不空等：標誌起筆前只停 0.1 息（原本 0.45 息是 v0.8.3 等標題落下，v0.11.8 起是標題跟著標誌，成了一段空白）；
// 標題等標誌真的起筆才開始砸，每個動畫的起點就是標誌起筆的那一刻（MARK.onstart(t0)），兩邊同一個時鐘
ok('title (v0.12.3): no dead air at the start — the mark lands its brush after 0.1 s, the first character lands within half a second, and every title animation starts on the mark\'s own clock', await page.evaluate(() => {
  const tt = document.querySelector('#start .title-text'), st = tt.getAnimations({ subtree: true }).map(a => a.startTime);
  return MARK.T.delay <= 0.15 && MARK.hits()[0] < 0.5 && !tt.classList.contains('hold') && st.length > 10 && st.every(v => v !== null && Math.abs(v - st[0]) < 0.5);
}));
ok('title (v0.12.3): back on the start page the title waits (paused on its first frame) until the mark starts again, then starts at exactly that moment', await page.evaluate(async () => {
  const tt = document.querySelector('#start .title-text'), f = MARK.onstart, raf = () => new Promise(r => requestAnimationFrame(r));
  let t0 = null, heldBefore = null;
  MARK.onstart = (t) => { heldBefore = tt.classList.contains('hold') && tt.getAnimations({ subtree: true }).filter(a => a.animationName === 'logo-slam').every(a => a.playState === 'paused'); t0 = t; f(t); };
  document.getElementById('start').classList.add('hidden'); void tt.offsetWidth;
  ZHAN.ui.goHome(); await MARK.ready; await raf(); await raf();
  MARK.onstart = f;
  const an = tt.getAnimations({ subtree: true }), slam = an.filter(a => a.animationName === 'logo-slam');
  return typeof t0 === 'number' && heldBefore === true && !tt.classList.contains('hold') && slam.length === 4 && an.every(a => Math.abs(a.startTime - t0) < 0.5);
}));
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const T = MARK.T; MARK.stop();
  const at = (s) => { MARK.at(s); return MARK.coverage(); };
  const z = at(0), m1 = at(T.delay + T.s1 * 0.5), e1 = at(T.end1 + 0.01), m2 = at(T.start2 + T.s2 * 0.5), e2 = at(T.end2 + 0.05);
  const r = (o) => [+o.s1.toFixed(3), +o.s2.toFixed(3)];
  ok('mark in 力 order: nothing before the brush lands; stroke 1 (橫折鉤) half way while stroke 2 waits', z.s1 === 0 && z.s2 === 0 && m1.s1 > 0.15 && m1.s1 < 0.9 && m1.s2 === 0, [r(z), r(m1)]);
  ok('…stroke 1 written in full before stroke 2 (撇) starts; then 撇 half way; at the end both whole', e1.s1 > 0.999 && e1.s2 === 0 && m2.s1 > 0.999 && m2.s2 > 0.1 && m2.s2 < 0.95 && e2.s1 > 0.999 && e2.s2 > 0.999, [r(e1), r(m2), r(e2)]);
  let mono = true, prev = { s1: 0, s2: 0 };
  for (let s = 0; s <= T.end2 + 0.1; s += 0.05) { const v = at(s); if (v.s1 + 1e-9 < prev.s1 || v.s2 + 1e-9 < prev.s2) mono = false; prev = v; }
  ok('no backtracking: what is written stays written, every 0.05 s, in both strokes', mono);
  const C = (s, lo, hi) => MARK.centroid(s, lo, hi).map(v => +v.toFixed(2));
  const s1a = C(1, 0, 0.05), s1b = C(1, 0.15, 0.2), s1c = C(1, 0.45, 0.5), s1z = C(1, 0.95, 1), s2a = C(2, 0, 0.05), s2z = C(2, 0.95, 1);
  ok('stroke paths: 橫 from top-middle to the right, 折 down the right side, 鉤 out to the bottom-left; 撇 from the top peak to the bottom-left tail', s1a[1] < 0.3 && s1b[0] > s1a[0] && s1c[0] > 0.8 && s1c[1] > 0.4 && s1z[0] < 0.2 && s1z[1] > 0.8 && s2a[1] < 0.15 && s2a[0] > 0.6 && s2z[0] < 0.1 && s2z[1] > 0.85, { s1a, s1b, s1c, s1z, s2a, s2z });
  at(T.land - 0.02); const before = document.querySelector('#start .mark .ren').classList.contains('land');
  at(T.land + 0.01); const after = document.querySelector('#start .mark .ren').classList.contains('land');
  ok('the 人 lands only after both strokes are written', !before && after);
  at(T.land + 1);
  return c;
}));
await page.click('[data-lang="hans"]'); await page.waitForTimeout(200);
ok('logo in 简体: 纸 in the text and in the bleed glyph alike', await page.evaluate(() => document.querySelector('#start h1.logo').textContent === '力透纸背' && [...document.querySelectorAll('#start h1.logo > span')].map(s => s.dataset.g).join('') === '力透纸背'));
await page.click('[data-lang="hant"]'); await page.waitForTimeout(150);

// ============ P. 越南文版（v0.12） ============
await page.evaluate(() => { ZHAN.ui.goHome(); });
await page.click('[data-enlang="vi"]');
await page.waitForTimeout(300);
await shot('24b-vi-start');
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const R = ZHAN.R, VN = /[ăâđêôơưàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/i;
  ok('越南文: chosen from the start page, saved as xieyi.lang = vi; EN.on and EN.vi true, EN.ja false', EN.on && EN.vi && !EN.ja && EN.lang === 'vi' && localStorage.getItem('xieyi.lang') === 'vi' && document.documentElement.classList.contains('lang-vi') && !document.documentElement.classList.contains('lang-en') && !document.documentElement.classList.contains('lang-ja') && document.documentElement.lang === 'vi' && document.querySelector('[data-enlang="vi"]').classList.contains('on') && !document.querySelector('[data-enlang="en"]').classList.contains('on'));
  ok('越南文 start page: buttons, difficulty names (Truyện, Nhập môn, Thông thấu, Lô hỏa thuần thanh), the Vietnamese story and the Hán Việt title', document.getElementById('btn-new').textContent === 'Hạ bút' && /Truyện/.test(document.querySelector('[data-diff="story"]').textContent) && /Nhập môn/.test(document.querySelector('[data-diff="easy"]').textContent) && /Thông thấu/.test(document.querySelector('[data-diff="normal"]').textContent) && /Lô hỏa thuần thanh/.test(document.querySelector('[data-diff="hard"]').textContent) && getComputedStyle(document.querySelector('#start .lore.vi-only')).display !== 'none' && getComputedStyle(document.querySelector('#start .lore.zh-only')).display === 'none' && getComputedStyle(document.querySelector('#start p.en:not(.entitle)')).display === 'none' && getComputedStyle(document.querySelector('#start .entitle.vi-only')).display !== 'none' && getComputedStyle(document.querySelector('#start .entitle.en-only')).display === 'none' && /Hán Việt/.test(document.querySelector('#start .lore.vi-only').textContent));
  ok('every data-en element also carries data-vi; every data-en-title a data-vi-title; all shown text is Vietnamese', [...document.querySelectorAll('[data-en]')].every(e => e.hasAttribute('data-vi')) && [...document.querySelectorAll('[data-en-title]')].every(e => e.hasAttribute('data-vi-title')) && document.getElementById('btn-pro').textContent === 'Mở đầu' && document.querySelector('#start .series').textContent === 'Loạt trò chơi «Tả ý» · Phần 2');
  ok('every writable character has a Hán Việt reading, a Vietnamese meaning and a word slot; chEn gives 大 (đại – to, lớn)', Object.keys(R.SEQ).every(ch => R.MEAN_VI[ch] && R.MEAN_VI[ch][0] && R.MEAN_VI[ch][1] && typeof R.MEAN_VI[ch][2] === 'string') && Object.keys(R.CHARS).every(ch => R.CHARS[ch].descVi) && EN.meanOf('大')[0] === 'đại' && EN.chEn('大') === '大 (đại – to, lớn)' && R.MEAN_VI['永'][0] === 'vĩnh' && R.MEAN_VI['主'][0] === 'chủ');
  ok('every stroke has a Vietnamese name (ngang, sổ, phẩy, chấm, mác, hất…), short name, how-to, trait and lore; the stroke bar shows them', R.STROKE_ALL.every(k => { const s = R.STROKES[k]; return s.vi && s.shortVi && s.howVi && s.traitVi && s.loreVi; }) && R.STROKE_ORDER.map(k => R.STROKES[k].vi).slice(0, 6).join(',') === 'ngang,sổ,phẩy,chấm,mác,hất' && [...document.querySelectorAll('#strokebar .sk .n')].map(n => n.textContent.replace(/\u200b/g, '')).join(',') === R.STROKE_ALL.map(k => R.STROKES[k].shortVi).join(','));
  ok('chapters, pages, cells (Khôn Chấn Khảm Cấn Tốn Ly Đoài Càn), boons, achievements, difficulties, stretches and views all carry Vietnamese', Object.values(R.DIMS).every(d => d.chapterVi && d.vi && d.loreVi) && R.PAGES.every(p => p.vi && p.loreVi) && R.SPACE.CELLS.map(c => c.hv).join(' ') === 'Khôn Chấn Khảm Cấn Tốn Ly Đoài Càn' && Object.values(R.BOONS).every(b => b.vi && b.descVi) && R.ACH_ORDER.every(a => R.ACH[a].vi && R.ACH[a].descVi) && Object.values(R.DIFF).every(d => d.vi && d.descVi) && R.LINE.arcs.map(a => a.vi).join(' ') === 'Khởi Thừa Hợp' && R.HYPER.levels.every(l => l.vi && l.loreVi) && R.VIEWS.every(v => v.vi && v.tipVi));
  const toasts = ['這三筆只在通透、爐火純青開', '不成字', '正字 · 大', '墨不足，「火」寫不成', '「大」還沒回來，等那一格的條跑完', '被壓成一張紙', '寸 · 近處無敵', '夕 · 敵慢了', '文 · 十 替你打', '巾 · 抹掉 3 處墨', '塗要降維了：找那道缺口', '塗急了：橫豎都會掃', '合 · 十', '筆滯', '錯筆：「十」是 橫、豎（1 2）', '塗來了：先寫掉它的四面字盾', '塗來了：字盾散在不同的 w 上，看影子寫掉它們', '塗又長出一個字盾', '降維：一整個立體沿 w 壓過來，躲進金色的方盒子', '降維：一整張紙壓過來，躲進那個洞', '風向變了', '字盾全破：塗露出來了，用筆打它，傷加倍', '一維只有五筆：豎鉤要升維後才開', '要邊走邊寫：左手按著走，右手同時寫'];
  const bad = toasts.filter(t => { const m = EN.msg(t); return m === t || !VN.test(m); });
  ok('every in-game message has a Vietnamese version (not the English fallback)', bad.length === 0, bad.map(t => [t, EN.msg(t)]));
  ok('floating words are Vietnamese (正 → đúng, 過 → qua, 墨 +5 → mực +5)', EN.word('正') === 'đúng' && EN.word('過') === 'qua' && EN.word('墨 +5') === 'mực +5' && EN.word('倍') === 'x2');
  ok('EN.tr: the fourth argument is Vietnamese; without it, English', EN.tr('甲', 'a', 'あ', 'ă') === 'ă' && EN.tr('甲', 'a', 'あ') === 'a');
  return c;
}));
await page.click('#btn-help');
await page.waitForTimeout(200);
ok('越南文 help: the Vietnamese page shows with Vietnamese stroke names, Hán Việt and khởi thừa chuyển hợp; the other three pages hidden', await page.evaluate(() => getComputedStyle(document.querySelector('#help .vi-only')).display !== 'none' && ['en-only', 'ja-only', 'zh-only'].every(k => getComputedStyle(document.querySelector('#help .' + k)).display === 'none') && document.querySelectorAll('#help .vi-only .help-strokes .st').length === (localStorage.getItem('xieyi.zhan.x13') ? 13 : 10) && /ngang gập móc/.test(document.querySelector('#help .vi-only').textContent) && /Hán Việt/.test(document.querySelector('#help .vi-only').textContent) && /khởi, thừa, chuyển, hợp/.test(document.querySelector('#help .vi-only').textContent)));
await page.keyboard.press('Escape');
await page.click('#btn-pro');
await page.waitForTimeout(400);
await run('vietnamese-prologue', async () => {
  const { g, ok, S, sleep } = T, R = ZHAN.R;
  ok('越南文 prologue: six practice characters (大 天 文 中 王 火), each drawn in the grid; every step has Vietnamese text', g.pro.steps === PROLOGUE.STEPS_VI && g.pro.steps.length === PROLOGUE.STEPS.length + 6 && g.pro.steps.filter(s => s.kind === 'try').map(s => s.ch).join('') === '大天文中王火' && g.pro.steps.filter(s => s.kind === 'try').every(s => PROLOGUE.GLYPHS[s.ch] && PROLOGUE.GLYPHS[s.ch].length === R.SEQ[s.ch].length && R.MEAN_VI[s.ch]) && g.pro.steps.every(s => typeof s.vi === 'string' && s.vi.length > 0));
  ok('the six try steps tie each character to something Vietnamese (Đại Việt, Văn Miếu, Trung thu, Hùng Vương, ngũ hành)', ['Đại Việt', 'Văn Miếu', 'Trung thu', 'Hùng Vương', 'ngũ hành'].every(w => g.pro.steps.some(s => s.kind === 'try' && s.vi.indexOf(w) >= 0)));
  ok('…the panel speaks Vietnamese: step text, title, status line', getComputedStyle(document.getElementById('pro-zh')).display === 'none' && /Không chiều/.test(document.getElementById('pro-en').textContent) && /Mở đầu 1/.test(document.getElementById('pro-step').textContent) && /Quyển 1 · Mở đầu/.test(document.getElementById('status').textContent));
  while (g.pro && !(PROLOGUE.step(g).kind === 'try' && PROLOGUE.step(g).ch === '王')) PROLOGUE.next(g);
  await sleep(60);
  ok('the 王 step shows vương and the lit key 1', /vương/.test(document.getElementById('pro-vis').textContent) && /Viết thử/.test(document.getElementById('pro-title').textContent) && [...document.querySelectorAll('#strokebar .sk.next')].map(b => b.dataset.code).join('') === 'H');
  T.toasts.length = 0; S('S');
  ok('a wrong stroke on 王 toasts in Vietnamese', T.toasts.some(t => /Nét thứ 1 của 王 là nét ngang/.test(EN.msg(t))), T.toasts);
  S('H'); S('H'); S('S'); S('H');
  ok('writing 王 with 1 1 2 1 completes the practice', g.pro.ok);
  return T.checks.splice(0);
});
await page.evaluate(() => { PROLOGUE.skip(ZHAN.game); ZHAN.game.tutor = null; ZHAN.ui.closePanel(); });
await page.waitForTimeout(400);
ok('越南文 HUD: status line and stroke-bar titles in Vietnamese', await page.evaluate(() => /Quyển 1 · Chương 1/.test(document.getElementById('status').textContent) && /Phím 1: nét ngang/.test(document.querySelector('#strokebar .sk').title) && /địch/.test(document.getElementById('status').textContent) && !/Scroll|Chapter/.test(document.getElementById('status').textContent)));
await page.evaluate(() => { const g = ZHAN.game; g.hurt = () => false; g.enterDim(2, { tutorial: false }); });
await page.waitForTimeout(400);
ok('越南文 ascend card: Vietnamese title and three starting characters with Hán Việt readings', await page.evaluate(() => !document.getElementById('dimcard').classList.contains('hidden') && /Thăng chiều/.test(document.getElementById('dimcard').textContent) && /Vòng tròn thành trang giấy/.test(document.getElementById('dimcard').textContent) && /đại · to, lớn/.test(document.getElementById('dimcard').textContent) && !/Ascend|Chapter/.test(document.getElementById('dimcard').textContent)));
for (let k = 0; k < 6 && await page.evaluate(() => !document.getElementById('dimcard').classList.contains('hidden')); k++) { await page.keyboard.press('Enter'); await page.waitForTimeout(450); }   // v0.13.8 說明卡裝不下就分頁：一次 Enter 翻一頁，最後一頁才開打
await page.waitForTimeout(200);
await page.keyboard.press('Tab');
await page.waitForTimeout(200);
ok('越南文 thiếp chữ: Hán Việt, meaning and a familiar word (口 khẩu · miệng · nhân khẩu)', await page.evaluate(() => !document.getElementById('book').classList.contains('hidden') && document.querySelectorAll('#book-list h3').length === (localStorage.getItem('xieyi.zhan.x13') ? 4 : 3) && /khẩu · miệng · nhân khẩu/.test(document.getElementById('book-list').textContent) && /Mặt: chữ chiêu/.test(document.getElementById('book-list').textContent)));
await page.keyboard.press('Escape');
await page.evaluate(() => { ZHAN.ui.setPause(true); });
await page.waitForTimeout(100);
ok('越南文 pause panel: Vietnamese buttons, with English, 日本語 and 中文 as the others', await page.evaluate(() => document.getElementById('pause-resume').textContent === 'Tiếp tục' && document.getElementById('pause-en').textContent === 'English' && document.getElementById('pause-ja').textContent === '日本語' && document.getElementById('pause-vi').textContent === '中文' && getComputedStyle(document.getElementById('pause-lang')).display === 'none'));
await page.click('#pause-ja'); await page.waitForTimeout(200);
ok('pause: Tiếng Việt → 日本語 switches straight across', await page.evaluate(() => EN.ja && !EN.vi && localStorage.getItem('xieyi.lang') === 'ja' && document.getElementById('pause-resume').textContent === '続ける' && document.getElementById('pause-vi').textContent === 'Tiếng Việt'));
await page.click('#pause-vi'); await page.waitForTimeout(200);
ok('pause: 日本語 → Tiếng Việt and back again', await page.evaluate(() => EN.vi && localStorage.getItem('xieyi.lang') === 'vi' && document.getElementById('pause-resume').textContent === 'Tiếp tục' && /Quyển 1/.test(document.getElementById('status').textContent)));
await page.click('#pause-vi'); await page.waitForTimeout(200);
ok('pause: 中文 from Vietnamese restores the Chinese page and saves hant', await page.evaluate(() => !EN.on && localStorage.getItem('xieyi.lang') === 'hant' && document.getElementById('pause-resume').textContent === '繼續' && /卷一/.test(document.getElementById('status').textContent)));
await page.evaluate(() => { ZHAN.ui.setPause(false); ZHAN.ui.goHome(); });
await page.click('[data-enlang="vi"]'); await page.waitForTimeout(150);
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 });
ok('Tiếng Việt survives a reload', await page.evaluate(() => EN.vi && document.getElementById('btn-new').textContent === 'Hạ bút' && document.querySelector('[data-enlang="vi"]').classList.contains('on')));
await page.click('#btn-practice'); await page.waitForTimeout(200);
ok('v0.13.2 the glyph credit in Vietnamese', await page.evaluate(() => /^Mẫu chữ trong ô/.test(document.querySelector('#practice .kai-credit').textContent)));
ok('Luyện chữ in Vietnamese: title, count, key names and the familiar word under the character', await page.evaluate(() => document.querySelector('#practice h2').textContent === 'Luyện chữ' && /Đã viết \d+\/89 chữ/.test(document.getElementById('prac-count').textContent) && /ngang/.test(document.getElementById('prac-keys').textContent) && (!ZHAN.R.MEAN_VI[document.querySelector('#prac-list .pch.on').dataset.ch][2] || document.querySelector('#prac-vis .mean.word'))));
await page.keyboard.press('Escape'); await page.waitForTimeout(100);
await page.click('[data-lang="hant"]'); await page.waitForTimeout(150);
ok('Tiếng Việt → 繁體: back to Traditional Chinese', await page.evaluate(() => !EN.on && !I18N.hans && document.getElementById('btn-new').textContent === '落筆' && localStorage.getItem('xieyi.lang') === 'hant'));

// 起始頁的版面（v0.13.12 照《墨畫蒼生》v0.9.190）：左欄由上而下字標、兩句副題、故事、選單，「新的一局」的卡在右邊；
// 1280×720、四格都有存檔（續卷也在）時，四種文字不管卡收著還是攤開都不用捲，續卷、選單每一項、落筆、最下一行、回饋都在畫面裡
await page.evaluate(() => {
  const god = JSON.parse(localStorage.getItem('xieyi.zhan.run4'));
  ['xieyi.zhan.run', 'xieyi.zhan.run2', 'xieyi.zhan.run3'].forEach((k) => localStorage.setItem(k, JSON.stringify(Object.assign({}, god, { god: false, dim: 2, page: 1, diff: 'hard' }))));
  ZHAN.game.setSlot(1); ZHAN.ui.goHome();
});
for (const lang of ['en', 'ja', 'vi', 'hant']) {   // v0.12 加越南文
  await page.click(lang === 'hant' ? '[data-lang="hant"]' : '[data-enlang="' + lang + '"]'); await page.waitForTimeout(250);
  if (lang === 'hant') await shot('28-start-720');
  const fit = () => page.evaluate(() => {
    const pn = document.querySelector('#start .panel'), inView = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; };
    return [pn.scrollHeight <= pn.clientHeight + 1, ['st-live', 'btn-say'].every(id => inView(document.getElementById(id))) && [...document.querySelectorAll('#start .st-menu .st-item')].every(inView) && inView(document.querySelector('#start .footrow')),
      document.getElementById('st-card').classList.contains('open') ? inView(document.getElementById('btn-new')) && inView(document.getElementById('diff-hint')) : true, pn.scrollHeight, pn.clientHeight];
  });
  const shut = await fit(); await page.evaluate(() => ZHAN.ui.openCard(true)); await page.waitForTimeout(120);
  if (lang === 'hant') await shot('28-start-720-card');
  const open = await fit(); await page.evaluate(() => ZHAN.ui.openCard(false));
  ok('start page (' + lang + ', 1280×720, four saves): nothing to scroll with 新的一局 folded or open; 續卷, every menu item, 落筆, the bottom row and 回饋 all on screen', shut.slice(0, 3).every(Boolean) && open.slice(0, 3).every(Boolean), { shut, open });
}
ok('start page layout: down the left column the title (with the mark beside it), the two taglines on one row, the story, the menu; the 新的一局 card to the right of that column', await page.evaluate(() => {
  ZHAN.ui.openCard(true);
  const t = document.querySelector('#start .title-text').getBoundingClientRect(), m = document.querySelector('#start .mark').getBoundingClientRect();
  const subs = [...document.querySelectorAll('#start .title-subs .sub')].map(e => e.getBoundingClientRect()), lore = document.querySelector('#start .lore.zh-only').getBoundingClientRect(), menu = document.querySelector('#start .st-menu').getBoundingClientRect(), card = document.getElementById('st-card').getBoundingClientRect();
  const r = m.left > t.right - 1 && Math.abs((m.top + m.bottom) / 2 - (t.top + t.bottom) / 2) < 60 && subs.length === 2 && Math.abs(subs[0].top - subs[1].top) < 4 && subs[0].top >= Math.max(t.bottom, m.bottom) - 4 && lore.top >= subs[0].bottom - 1 && menu.top >= lore.bottom - 1 && card.left > Math.max(lore.right, menu.right);
  ZHAN.ui.openCard(false); return r;
}));
ok('save slots say how to use them: an empty one says pick it and Begin; the invincible one says no HP lost, no achievements (the line above the slots is gone)', await page.evaluate(() => {
  localStorage.removeItem('xieyi.zhan.run2'); ZHAN.ui.goHome();
  const c = document.querySelectorAll('#slots .slot');
  return /空格/.test(c[1].textContent) && /選這一格，落筆開新卷/.test(c[1].querySelector('.save-tip').textContent) && /不扣血 · 不算成就/.test(c[3].querySelector('.save-no small').textContent) && !document.querySelector('#start .slotrow');
}));
await page.evaluate(() => { ['xieyi.zhan.run', 'xieyi.zhan.run3'].forEach((k) => localStorage.removeItem(k)); ZHAN.ui.goHome(); });

// 窄螢幕
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await shot('22-phone');
ok('phone width: no background demo (the panel fills the screen)', await page.evaluate(() => !ATTRACT.on && getComputedStyle(document.getElementById('attract')).display === 'none' && getComputedStyle(document.getElementById('attract-ink')).display === 'none'));
ok('phone width: no horizontal page scroll; the stroke bar fits', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.getElementById('strokebar').getBoundingClientRect().right <= window.innerWidth));
ok('phone width: the mark sits above the title inside the panel', await page.evaluate(() => { const m = document.querySelector('#start .mark').getBoundingClientRect(), s = document.querySelector('#start .series').getBoundingClientRect(), p = document.querySelector('#start .panel').getBoundingClientRect(); return m.bottom <= s.top + 1 && m.left >= p.left && m.right <= p.right && m.width > 150; }));
ok('phone width: the logo shrinks to fit the start panel', await page.evaluate(() => { const r = document.querySelector('#start h1.logo').getBoundingClientRect(), p = document.querySelector('#start .panel').getBoundingClientRect(); return parseFloat(getComputedStyle(document.querySelector('#start h1.logo')).fontSize) <= 52 && r.right <= p.right; }));

// ============ v0.13.4 這一關寫得出的字：每一關開頭的筆順教程、右上「字表」 ============
await page.evaluate(() => { sessionStorage.setItem('smoke.lesson', '1'); localStorage.setItem('xieyi.zhan.lesson', 'on'); localStorage.removeItem('xieyi.zhan.taught'); });   // v0.13.7：只有新字才跳，前面的測試已把字記成教過
await page.goto(base + '?autostart=1&dim=2&diff=normal'); await page.waitForTimeout(900);
await page.evaluate(() => { if (!document.getElementById('dimcard').classList.contains('hidden')) ZHAN.ui.closePanel(); });
await page.waitForTimeout(500);
ok('v0.13.4 a level start pops up this level’s characters with their stroke order animating; the game waits', await page.evaluate(() => {
  const g = ZHAN.game, cards = document.querySelectorAll('#lesson .lcard'), masks = document.querySelectorAll('#lesson mask path.drawn');
  const strokes = g.levelChars().reduce((n, c) => n + ZHAN.R.SEQ[c].length, 0);
  return !document.getElementById('lesson').classList.contains('hidden') && cards.length === g.levelChars().length && masks.length === strokes && g.paused && /跳過|開打/.test(document.getElementById('lesson-go').textContent);
}));
await page.click('#lesson-go'); await page.waitForTimeout(150);
ok('…skip closes it and the fight goes on', await page.evaluate(() => document.getElementById('lesson').classList.contains('hidden') && !ZHAN.game.paused));
ok('v0.13.4 the 字表 button sits at the top right from chapter 1 on', await page.evaluate(() => !document.getElementById('btn-chars').classList.contains('hidden')));
await page.click('#btn-chars'); await page.waitForTimeout(150);
ok('…it lists this level’s characters (still, no animation) with a button to watch the stroke order', await page.evaluate(() => !document.getElementById('lesson').classList.contains('hidden') && document.querySelectorAll('#lesson .lcard').length === ZHAN.game.levelChars().length && !document.querySelector('#lesson mask') && /看筆順動畫/.test(document.getElementById('lesson-play').textContent) && document.getElementById('lesson-off').closest('label').classList.contains('hidden')));
await page.click('#lesson-play'); await page.waitForTimeout(100);
ok('…which plays every character’s strokes in order', await page.evaluate(() => document.querySelectorAll('#lesson mask path.drawn').length === ZHAN.game.levelChars().reduce((n, c) => n + ZHAN.R.SEQ[c].length, 0) && /回去/.test(document.getElementById('lesson-go').textContent)));
await page.keyboard.press('Escape'); await page.waitForTimeout(100);
await page.evaluate(() => { document.getElementById('lesson-off').checked = true; document.getElementById('lesson-off').dispatchEvent(new Event('change')); });
ok('v0.13.4 ticking “don’t show this at each level” is remembered', await page.evaluate(() => localStorage.getItem('xieyi.zhan.lesson') === 'off'));

// ============ v0.13.7 教學流程（使用者照《墨畫蒼生》的引路要的甲乙丙丁）============
// 甲：說明卡帶著這一關的字，只停一次；沒有說明卡的關，新字三個以上才跳，一兩個只浮小紙籤；都教過就不跳
await page.setViewportSize({ width: 1280, height: 720 });   // 這一段照電腦版量（前面窄螢幕那幾項把視窗改成手機寬度）；結尾換回去
await page.evaluate(() => { localStorage.setItem('xieyi.zhan.lesson', 'on'); localStorage.removeItem('xieyi.zhan.taught'); localStorage.removeItem('xieyi.zhan.tips'); });
await page.goto(base + '?autostart=1&card=1&dim=2&diff=normal'); await page.waitForTimeout(1200);
ok('v0.13.7 甲: the chapter card carries this level’s characters (stroke order drawing, new ones tagged), so the level opens with one stop', await page.evaluate(() => {
  const g = ZHAN.game, cards = document.querySelectorAll('#dimcard .cardchars .lcard');
  return ZHAN.ui.state.panel === 'dimcard' && cards.length === g.levelChars().length && document.querySelectorAll('#dimcard .cardchars .lcard.new').length === cards.length && document.querySelectorAll('#dimcard .cardchars mask path.drawn').length > 0 && g.paused;
}));
ok('…and at 1280×720 the card’s Start button stays on screen', await page.evaluate(() => { const b = document.getElementById('dimcard-go').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }));
await page.keyboard.press('Enter'); await page.waitForTimeout(900);
ok('…closing it starts the fight: no second frame with the same characters', await page.evaluate(() => ZHAN.ui.state.panel === null && !ZHAN.game.paused && document.getElementById('lesson').classList.contains('hidden')));
await page.goto(base + '?autostart=1&dim=2&diff=normal'); await page.waitForTimeout(1500);
ok('v0.13.7 甲: a level whose characters were all shown before opens straight into the fight', await page.evaluate(() => ZHAN.ui.state.panel === null && ZHAN.ui.newChars().length === 0));
await page.evaluate(() => { const a = ['二', '十', '卜', '人']; localStorage.setItem('xieyi.zhan.taught', JSON.stringify(a)); });
await page.goto(base + '?autostart=1&dim=1&page=1&diff=normal'); await page.waitForTimeout(2400);
ok('v0.13.7 甲: only one or two new characters (八 入): no popup, a slip by the 字表 button names them', await page.evaluate(() => {
  const s = document.querySelector('#slips .slip[data-tip="newchars"]'), b = document.getElementById('btn-chars').getBoundingClientRect(), r = s && s.getBoundingClientRect();
  const apart = r.left >= b.right || r.right <= b.left || r.top >= b.bottom || r.bottom <= b.top, near = Math.max(r.left - b.right, b.left - r.right, r.top - b.bottom, b.top - r.bottom) < 30;
  return ZHAN.ui.state.panel === null && !!s && /八/.test(s.textContent) && /入/.test(s.textContent) && apart && near && getComputedStyle(s).pointerEvents === 'none';
}), await page.evaluate(() => { const s = document.querySelector('#slips .slip[data-tip="newchars"]'); return { panel: ZHAN.ui.state.panel, nw: ZHAN.ui.newChars(), lv: ZHAN.game.levelChars(), slips: [...document.querySelectorAll('#slips .slip')].map(x => x.dataset.tip), r: s && s.getBoundingClientRect().top, b: document.getElementById('btn-chars').getBoundingClientRect().bottom, dim: ZHAN.game.dim, page: ZHAN.game.run && ZHAN.game.run.page, tut: !!ZHAN.game.tutor, lang: localStorage.getItem('xieyi.lang') }; }));
await page.evaluate(() => localStorage.removeItem('xieyi.zhan.taught'));
await page.goto(base + '?autostart=1&dim=1&page=2&diff=normal'); await page.waitForTimeout(2400);
ok('…three or more new characters still pop the stroke-order lesson, new ones tagged', await page.evaluate(() => ZHAN.ui.state.panel === 'lesson' && document.querySelectorAll('#lesson .lcard.new').length >= 3));
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
// 丁＋乙：一維暫停面板「再看一次教學」：教程在線上再走一遍，框指著它講的那一處，教完敵原樣放回
await page.evaluate(() => { const g = ZHAN.game; g.line.introT = 0.01; });
await page.waitForTimeout(2500);
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
const lineBefore = await page.evaluate(() => { const L = ZHAN.game.line; L.spawnT = Math.max(L.spawnT, 30); if (L.introT > 0) L.introT = 30; return { ids: ZHAN.game.foes.map(e => e.id).sort().join(','), killed: L.killed, wave: L.wave }; });   // 停著才記，並讓這一陣先不出新的敵（不然教完那 0.3 息裡剛好又出一個，比對就不準）
ok('v0.13.7 丁: the pause panel offers “Teach me again” on the Line', await page.evaluate(() => !document.getElementById('pause-teach').classList.contains('hidden')));
await page.click('#pause-teach'); await page.waitForTimeout(500);
ok('…it walks the tutorial again on the Line (key steps included), the enemies set aside', await page.evaluate(() => { const g = ZHAN.game; return !!g.tutor && g.tutor.step.id === 'you' && g.tutor.steps.length === ZHAN.TUTOR_N && !g.foes.length && !document.getElementById('coach').classList.contains('hidden'); }), await page.evaluate(() => ZHAN.game.tutor && ZHAN.game.tutor.steps.length));
const aimYou = await page.evaluate(() => { const svg = document.getElementById('aim'), ring = svg.querySelector('.aim-ring'), cv = document.getElementById('world').getBoundingClientRect(), y = ZHAN.render.you;
  const x = +ring.getAttribute('x'), yy = +ring.getAttribute('y'), w = +ring.getAttribute('width'), h = +ring.getAttribute('height');
  return { shown: !svg.classList.contains('hidden'), around: y && cv.left + y[0] > x && cv.left + y[0] < x + w && cv.top + y[1] > yy && cv.top + y[1] < yy + h, line: (svg.querySelector('.aim-line').getAttribute('d') || '').length > 0 }; });
ok('v0.13.7 乙: “this is you”: a dashed red ring around 人 and an ink line from the box to it', aimYou.shown && aimYou.around && aimYou.line, aimYou);
ok('…the box does not cover 人', await page.evaluate(() => { const b = document.getElementById('coach').getBoundingClientRect(), cv = document.getElementById('world').getBoundingClientRect(), y = ZHAN.render.you; const x = cv.left + y[0], yy = cv.top + y[1]; return !(x > b.left && x < b.right && yy > b.top && yy < b.bottom); }));
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
ok('…“the bar at the top”: the ring goes round the stroke bar', await page.evaluate(() => { const ring = document.querySelector('#aim .aim-ring'), r = document.getElementById('strokebar').getBoundingClientRect(); return !document.getElementById('aim').classList.contains('hidden') && Math.abs(+ring.getAttribute('x') - (r.left - 5)) < 2 && Math.abs(+ring.getAttribute('width') - (r.width + 10)) < 2; }));
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
ok('…“press 1”: the ring is on key 1', await page.evaluate(() => { const ring = document.querySelector('#aim .aim-ring'), r = document.querySelector('#strokebar [data-code="H"]').getBoundingClientRect(); return Math.abs(+ring.getAttribute('x') - (r.left - 5)) < 2 && Math.abs(+ring.getAttribute('y') - (r.top - 5)) < 2; }));
await page.click('#coach-skip'); await page.waitForTimeout(300);
ok('…skipping it puts the same enemies back and the stretch’s progress where it was', await page.evaluate((b) => { const g = ZHAN.game; return !g.tutor && g.foes.map(e => e.id).sort().join(',') === b.ids && g.line.killed === b.killed && g.line.wave === b.wave && document.getElementById("aim").classList.contains("hidden"); }, lineBefore));
// 丙：第一次筆散掉、第一次墨不夠，從那一處浮起小紙籤，只說一次
await page.goto(base + '?autostart=1&dim=2&diff=normal'); await page.waitForTimeout(1200);
await page.evaluate(HELPERS);
await page.evaluate(() => { localStorage.removeItem('xieyi.zhan.tips'); T.quiet(0); ZHAN.game.p.strokeCd = 0; });
await page.keyboard.press('Digit6'); await page.waitForTimeout(2600);
ok('v0.13.7 丙: the first time strokes scatter, a slip rises by 人 saying why (once, remembered)', await page.evaluate(() => { const s = document.querySelector('#slips .slip[data-tip="scatter"]'), y = ZHAN.render.you, cv = document.getElementById('world').getBoundingClientRect(); if (!s || !y) return false; const r = s.getBoundingClientRect(); return /散/.test(s.textContent) && r.bottom <= cv.top + y[1] && Math.abs((r.left + r.right) / 2 - (cv.left + y[0])) < 200 && JSON.parse(localStorage.getItem('xieyi.zhan.tips')).scatter === 1; }));
await page.evaluate(() => { document.getElementById('slips').innerHTML = ''; ZHAN.game.p.strokeCd = 0; }); await page.keyboard.press('Digit6'); await page.waitForTimeout(2600);
ok('…the second time it stays quiet', await page.evaluate(() => !document.querySelector('#slips .slip[data-tip="scatter"]')));
await page.evaluate(() => { const g = ZHAN.game; g.p.ink = 0; g.emit('toast', { s: '墨不足，「大」寫不成', k: 'red' }); });
await page.waitForTimeout(200);
// v0.13.22 命墨維收進一張籤：小紙籤改擺在那張籤的右邊（讓開它 3 點的絹圈）、被筆鍵列擋住照舊擺到它底下；改量那張籤——離它 6–30 點、一處都不蓋（墨條往上挪了 8 點，離墨條那一行 27 → 35 點）
ok('…first time ink runs short: the slip sits right by the ink bar without covering it (v0.13.22: by the slip holding 命墨維, covering none of it)', await page.evaluate(() => { const s = document.querySelector('#slips .slip[data-tip="ink"]'), b = document.getElementById('bars').getBoundingClientRect(); if (!s) return false; const r = s.getBoundingClientRect(); const apart = r.left >= b.right || r.right <= b.left || r.top >= b.bottom || r.bottom <= b.top; const gap = Math.max(r.left - b.right, b.left - r.right, r.top - b.bottom, b.top - r.bottom); return apart && gap >= 6 && gap < 30 && /墨/.test(s.textContent); }), await page.evaluate(() => ({ tips: localStorage.getItem('xieyi.zhan.tips'), slips: [...document.querySelectorAll('#slips .slip')].map(x => x.dataset.tip + ':' + x.style.left + ',' + x.style.top), ink: document.getElementById('ink-bar').getBoundingClientRect().right, bars: (q => [q.left, q.top, q.right, q.bottom].map(Math.round))(document.getElementById('bars').getBoundingClientRect()), panel: ZHAN.ui.state.panel })));
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
await page.click('#pause-teach'); await page.waitForTimeout(500);
ok('v0.13.7 丁: from 2D on, “Teach me again” reopens this level’s card with its characters, and the game waits', await page.evaluate(() => ZHAN.ui.state.panel === 'dimcard' && document.querySelectorAll('#dimcard .cardchars .lcard').length === ZHAN.game.levelChars().length && ZHAN.game.paused));
await page.keyboard.press('Enter'); await page.waitForTimeout(200);
// 乙：序章的框指著亮著的那一鍵
await page.goto(base + '?autostart=1&pro=1'); await page.waitForTimeout(900);
for (let i = 0; i < 3 && await page.evaluate(() => { const g = ZHAN.game; return g.pro && g.pro.steps[g.pro.i].wait === 'next'; }); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(250); }
ok('v0.13.7 乙: in the prologue the ring is on the lit key and an ink line joins it to the panel; no “teach me again” there', await page.evaluate(() => { const k = ZHAN.ui.state.proNext, el = k && document.querySelector('#strokebar [data-code="' + k + '"]'), ring = document.querySelector('#aim .aim-ring'); if (!el) return false; const r = el.getBoundingClientRect(); return !document.getElementById('aim').classList.contains('hidden') && Math.abs(+ring.getAttribute('x') - (r.left - 5)) < 2 && (document.querySelector('#aim .aim-line').getAttribute('d') || '').length > 0; }), await page.evaluate(() => ({ pro: !!ZHAN.game.pro, step: ZHAN.game.pro && ZHAN.game.pro.i, next: ZHAN.ui.state.proNext, panel: ZHAN.ui.state.panel, pause: ZHAN.ui.state.pauseOpen, aimHidden: document.getElementById('aim').classList.contains('hidden'), proHidden: document.getElementById('prologue').classList.contains('hidden'), state: ZHAN.game.state })));
await page.keyboard.press('Escape'); await page.waitForTimeout(150);
ok('…and no “teach me again” in the prologue (it is the lesson)', await page.evaluate(() => document.getElementById('pause-teach').classList.contains('hidden')));
await page.keyboard.press('Escape'); await page.waitForTimeout(100);
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => { sessionStorage.removeItem('smoke.lesson'); localStorage.setItem('xieyi.zhan.lesson', 'off'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); });

// ============ R. 觸控（v0.13，src/touch.js）：橫拿左手搖桿、右手撥號式筆盤；v0.13.3 起直拿只蓋一面「把手機橫過來」 ============
ok('touch (v0.13): a desktop page (mouse, keyboard) shows no stick, no pad, no Dash; the stroke bar stays a row on top', await page.evaluate(() => !document.documentElement.classList.contains('touch') && getComputedStyle(document.getElementById('tleft')).display === 'none' && getComputedStyle(document.getElementById('tdash')).display === 'none' && !TOUCH.on));
{
  const devs = pw.devices;
  async function touchPage(dev, q, lang) {
    const ctx = await browser.newContext({ ...devs[dev], locale: 'zh-TW' }), p = reach(await ctx.newPage()), errs = [];
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    if (lang) await p.addInitScript((l) => localStorage.setItem('xieyi.lang', l), lang);
    await p.addInitScript(() => { localStorage.setItem('xieyi.zhan.lesson', 'off'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); });
    await p.addInitScript(() => { window.__toasts = []; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.textContent) window.__toasts.push(n.textContent); }).observe(document, { childList: true, subtree: true }); });
    await p.goto(base + q, { waitUntil: 'load' }); await p.waitForTimeout(1200);
    await p.evaluate(() => { const g = ZHAN.game; g.tutor = null; ZHAN.ui.closePanel(); document.getElementById('coach').classList.add('hidden'); g.foes = []; g.hz = []; if (g.space) g.space.introT = 1e9; if (g.line) { g.line.introT = 1e9; g.line.queue = []; } g.introT = 1e9; g.spawnT = 1e9; g.waveT = 1e9; if (g.p) g.p.hp = g.p.hpMax; });
    await p.waitForTimeout(250);
    const cdp = await ctx.newCDPSession(p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: q[2] !== undefined ? q[2] : i })) });
    const at = (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
    return { ctx, p, errs, touch, at };
  }
  const box = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  // ---- 橫拿，二維 ----
  let t = await touchPage('iPhone 13 landscape', '?autostart=1&dim=2');
  ok('touch landscape: html.touch-land; the pad is a phone keypad at lower right (1 2 3 / 4 5 6 / 7 8 9 / 0 under 8), every key at least 44 px, Dash in the corner, the stick at lower left', await t.p.evaluate((bx) => {
    const box = eval(bx), ks = [...document.querySelectorAll('#strokebar .sk:not(.hidden)')].map(k => k.getBoundingClientRect()), W = innerWidth, H = innerHeight;
    const k = (n) => ks[n - 1], cx = (r) => r.left + r.width / 2, d = box('#tdash'), j = box('#tjoy');
    return document.documentElement.classList.contains('touch-land') && ks.length === 10 && ks.every(r => r.width >= 44 && r.height >= 44 && r.right <= W && r.bottom <= H) &&
      Math.abs(k(1).top - k(3).top) < 1 && Math.abs(cx(k(1)) - cx(k(4))) < 1 && k(4).top > k(1).bottom && Math.abs(cx(ks[9]) - cx(k(8))) < 1 && ks[9].top > k(8).bottom &&
      d.r > k(9).left && d.t > k(9).bottom && d.r <= W && d.b <= H && j.l < 40 && j.b > H - 40 && j.w >= 110;
  }, box.toString()));
  ok('touch landscape: the page sits between the stick and the pad (no overlap), still big (cell ≥ 14 px); no sideways scroll', await t.p.evaluate((bx) => {
    const box = eval(bx), r = ZHAN.render, pad = box('#strokebar'), j = box('#tleft'), right = r.ox + 24 * r.T;
    return r.T >= 14 && r.ox >= j.r - 1 && right <= pad.l + 1 && document.documentElement.scrollWidth <= innerWidth;
  }, box.toString()), await t.p.evaluate(() => ({ T: ZHAN.render.T, inset: ZHAN.render.inset })));
  let j = await t.at('#tjoy'); const x0 = await t.p.evaluate(() => ZHAN.game.p.x);
  await t.touch('touchStart', [[j[0], j[1]]]); await t.touch('touchMove', [[j[0] + 40, j[1] + 2]]); await t.p.waitForTimeout(450);
  const mv = await t.p.evaluate(() => ({ x: ZHAN.game.p.x, keys: [...ZHAN.game.keys] })); await t.touch('touchEnd', []); await t.p.waitForTimeout(80);
  ok('touch: pushing the stick right holds a right direction and the 人 walks right; letting go stops', mv.keys.join() === 'TRight' && mv.x > x0 + 0.5 && await t.p.evaluate(() => ZHAN.game.keys.size === 0), { x0, mv });
  const k1 = await t.at('#strokebar .sk[data-code="H"]');
  await t.p.evaluate(() => { ZHAN.game.buf.length = 0; }); await t.touch('touchStart', [[k1[0], k1[1]]]); await t.touch('touchEnd', []); await t.p.waitForTimeout(120);
  ok('touch: a tap on 1 writes exactly one 橫 on touch-down (the click that follows does not write a second)', await t.p.evaluate(() => ZHAN.game.buf.join('') === 'H'));
  await t.p.evaluate(() => { ZHAN.game.buf.length = 0; });
  await t.touch('touchStart', [[j[0], j[1], 1]]); await t.touch('touchMove', [[j[0] - 40, j[1], 1]]); await t.touch('touchStart', [[j[0] - 40, j[1], 1], [k1[0], k1[1], 2]]); await t.touch('touchMove', [[j[0] - 41, j[1], 1]]); await t.p.waitForTimeout(60);
  const two = await t.p.evaluate(() => ({ keys: [...ZHAN.game.keys], buf: ZHAN.game.buf.join('') })); await t.touch('touchEnd', []);
  ok('touch: two thumbs at once — the stick held left while the other thumb writes', two.keys.join() === 'TLeft' && two.buf === 'H', two);
  await t.p.waitForTimeout(400); const d = await t.at('#tdash'); await t.touch('touchStart', [[d[0], d[1]]]); await t.touch('touchEnd', []);
  ok('touch: Dash dashes', await t.p.evaluate(() => ZHAN.game.p.dashT > 0 || ZHAN.game.p.dashCd > 0));
  await t.p.evaluate(() => { ZHAN.game.state = 'ascend'; ZHAN.ui.closePanel(); });
  ok('touch: keyboard hints (Enter, Space) are hidden; the chapter card swaps its key paragraph for a touch one', await t.p.evaluate(() => {
    ZHAN.game.state = 'play'; const hints = [...document.querySelectorAll('.khint')]; ZHAN.ui.openPanel('dimcard');
    return hints.length >= 3 && hints.every(e => getComputedStyle(e).display === 'none');
  }));
  ok('touch: no page errors (landscape 2D)', t.errs.length === 0, t.errs.slice(0, 3));
  await t.ctx.close();
  // ---- 橫拿，三維、十三筆 ----
  t = await touchPage('iPhone 13 landscape', '?autostart=1&dim=3&diff=hard');
  ok('touch landscape 3D (Mastery): 13 keys, I O P a column left of the digits, Fwd and Back above the stick, the top view fits above them', await t.p.evaluate((bx) => {
    const box = eval(bx), ks = [...document.querySelectorAll('#strokebar .sk:not(.hidden)')], I = ks[10].getBoundingClientRect(), one = ks[0].getBoundingClientRect(), P = ks[12].getBoundingClientRect(), seven = ks[6].getBoundingClientRect();
    const fw = box('#tleft .tz'), m = ZHAN.render.mini;
    return ks.length === 13 && I.right <= one.left && Math.abs(I.top - one.top) < 1 && Math.abs(P.top - seven.top) < 1 && getComputedStyle(document.querySelector('#tleft .tz')).display !== 'none' && fw.b <= box('#tjoy').t + 1 && !!m && m.y + m.h <= fw.t + 1;
  }, box.toString()));
  const z0 = await t.p.evaluate(() => ZHAN.game.p.z), fwd = await t.at('#tleft .tz .tb[data-key="KeyQ"]');
  await t.touch('touchStart', [[fwd[0], fwd[1]]]); await t.p.waitForTimeout(450); const held = await t.p.evaluate(() => ({ z: ZHAN.game.p.z, sp: ZHAN.game.keys.has('KeyQ') })); await t.touch('touchEnd', []); await t.p.waitForTimeout(80);
  ok('touch 3D: holding Fwd moves forward, letting go stops', held.sp && held.z > z0 + 0.3 && await t.p.evaluate(() => !ZHAN.game.keys.has('KeyQ')), { z0, held });
  const mid = await t.p.evaluate(() => [ZHAN.render.ox + 12 * ZHAN.render.T, ZHAN.render.oy + 5 * ZHAN.render.T]);
  await t.touch('touchStart', [[mid[0], mid[1]]]); await t.touch('touchMove', [[mid[0] + 70, mid[1]]]); const pk = await t.p.evaluate(() => ({ o: !!ZHAN.render.orbit, n: ZHAN.game.keys.size })); await t.touch('touchEnd', []);
  ok('touch landscape 3D: dragging the page peeks around (it does not walk)', pk.o && pk.n === 0, pk);
  ok('touch: no page errors (landscape 3D)', t.errs.length === 0, t.errs.slice(0, 3));
  await t.ctx.close();
  // ---- 橫拿，四維，越南文：上面一排不壓到命墨條；按著 w＋ 往 w 大走 ----
  t = await touchPage('iPhone 13 landscape', '?autostart=1&dim=4&diff=hard', 'vi');
  ok('touch landscape 4D (Vietnamese): w− and w+ show; the top-right row does not run into the bars; holding w+ moves toward larger w', await (async () => {
    const lay = await t.p.evaluate((bx) => { const box = eval(bx), b = box('#bars'), tr = box('#topright'); return getComputedStyle(document.querySelector('#tleft .tw')).display !== 'none' && tr.l >= b.r - 1 && document.documentElement.scrollWidth <= innerWidth; }, box.toString());
    const w0 = await t.p.evaluate(() => ZHAN.game.p.w), wu = await t.at('#tleft .tw .w1');
    await t.touch('touchStart', [[wu[0], wu[1]]]); await t.p.waitForTimeout(400); const w1 = await t.p.evaluate(() => ZHAN.game.p.w); await t.touch('touchEnd', []);
    return lay && w1 > w0 + 0.2;
  })());
  ok('touch: no page errors (landscape 4D)', t.errs.length === 0, t.errs.slice(0, 3));
  await t.ctx.close();
  // ---- 橫拿二維：按住紙面拖就是走（v0.13 原本是直拿的做法，橫拿的一維、二維也一樣） ----
  t = await touchPage('iPhone 13 landscape', '?autostart=1&dim=2');
  const y0 = await t.p.evaluate(() => ZHAN.game.p.y), pc = await t.p.evaluate(() => [ZHAN.render.ox + 12 * ZHAN.render.T, ZHAN.render.oy + 7 * ZHAN.render.T]);
  await t.touch('touchStart', [[pc[0], pc[1]]]); await t.touch('touchMove', [[pc[0], pc[1] + 40]]); await t.p.waitForTimeout(450);
  const dn = await t.p.evaluate(() => ({ y: ZHAN.game.p.y, keys: [...ZHAN.game.keys], ring: !document.getElementById('tfloat').classList.contains('hidden') })); await t.touch('touchEnd', []); await t.p.waitForTimeout(80);
  ok('touch landscape 2D: press and drag on the page walks that way, a ring shows where the thumb landed; letting go stops', dn.keys.join() === 'TDown' && dn.y > y0 + 0.5 && dn.ring && await t.p.evaluate(() => ZHAN.game.keys.size === 0), dn);
  ok('touch: no page errors (drag on the page)', t.errs.length === 0, t.errs.slice(0, 3));
  await t.ctx.close();
  // ---- 直拿（v0.13.3，使用者：「這個遊戲也是默認橫屏，不考慮縱屏」）：整面蓋上「把手機橫過來」，打到一半就暫停；v0.13.11 起只在 norot=1 時這樣 ----
  t = await touchPage('iPhone 13', '?autostart=1&dim=2&norot=1');   // v0.13.11 起直拿自動轉成橫的（Y 段）；norot=1 不轉時照舊是這一面
  await t.p.waitForTimeout(250);
  ok('v0.13.3 touch portrait: a full-screen "turn your phone sideways" cover sits on top of everything, and the game pauses', await t.p.evaluate(() => {
    const r = document.getElementById('trotate'), hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return document.documentElement.classList.contains('touch-port') && !document.documentElement.classList.contains('touch-land') && getComputedStyle(r).display !== 'none' && !!hit && !!hit.closest('#trotate') &&
      /把手機橫過來/.test(r.textContent) && ZHAN.game.paused && !document.getElementById('pause').classList.contains('hidden');
  }));
  await t.p.setViewportSize({ width: 750, height: 342 }); await t.p.waitForTimeout(300);
  ok('…turned sideways: the cover goes, the pause panel waits for Resume; Resume plays on', await t.p.evaluate(() => getComputedStyle(document.getElementById('trotate')).display === 'none' && document.documentElement.classList.contains('touch-land') && ZHAN.game.paused && !document.getElementById('pause').classList.contains('hidden')) &&
    (await t.p.click('#pause-resume'), await t.p.waitForTimeout(150), await t.p.evaluate(() => !ZHAN.game.paused && ZHAN.game.state === 'play')));
  ok('touch: no page errors (portrait cover)', t.errs.length === 0, t.errs.slice(0, 3));
  await t.ctx.close();
  t = await touchPage('iPhone 13', '?norot=1', 'en');
  ok('v0.13.3 touch portrait start page: the cover is up too, in the page language', await t.p.evaluate(() => getComputedStyle(document.getElementById('trotate')).display !== 'none' && /Turn your phone sideways/.test(document.getElementById('trotate').textContent)));
  await t.ctx.close();
  // ---- 手機橫拿、矮螢幕（v0.13.3）：起始頁兩欄、落筆不用捲；習字的米字格與鍵同一屏；序章不用捲 ----
  t = await touchPage('iPhone 13 landscape', '');
  await t.p.waitForTimeout(400);
  ok('v0.13.3 phone landscape start page: two columns (v0.13.12: title, story and menu left; the 新的一局 card, always open, right); Begin is on screen without scrolling', await t.p.evaluate(() => {
    const h = document.querySelector('#start .title-head').getBoundingClientRect(), mn = document.querySelector('#start .st-menu').getBoundingClientRect(), cd = document.getElementById('st-card'), sr = cd.getBoundingClientRect(), b = document.getElementById('btn-new').getBoundingClientRect();
    return document.documentElement.classList.contains('st-phone') && cd.classList.contains('open') && Math.max(h.right, mn.right) <= sr.left + 1 && Math.abs(h.top - sr.top) < 30 && b.top >= 0 && b.bottom <= innerHeight && b.height > 0;
  }));
  await t.p.evaluate(() => ZHAN.ui.openPractice()); await t.p.waitForTimeout(300);
  ok('v0.13.3 phone landscape practice: the list sits left; the grid and every key are on screen at once', await t.p.evaluate(() => {
    const on = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; };
    return on('#prac-vis .pg') && [...document.querySelectorAll('#prac-keys .pk')].every(k => { const r = k.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }) && document.querySelector('.plist').getBoundingClientRect().right <= document.querySelector('#prac-vis').getBoundingClientRect().left;
  }));
  await t.ctx.close();
  t = await touchPage('iPhone 13 landscape', '?autostart=1&pro=1');
  const proFit = [];
  for (let i = 0; i < 29; i++) {
    proFit.push(await t.p.evaluate(() => { const e = document.getElementById('prologue'); return e.classList.contains('hidden') ? 0 : e.scrollHeight - e.clientHeight; }));
    if (await t.p.evaluate(() => ZHAN.game.dim !== 0 || ZHAN.game.pro.i >= 28)) break;
    await t.p.evaluate(() => { const g = ZHAN.game, st = g.pro.steps[g.pro.i]; if (st.wait === 'write' && st.ch) { for (const c of ZHAN.R.SEQ[st.ch]) PROLOGUE.stroke(g, c); } else if (st.wait === 'key') PROLOGUE.stroke(g, st.code); PROLOGUE.next(g); });
    await t.p.waitForTimeout(60);
  }
  ok('v0.13.3 phone landscape prologue: every step fits its panel without scrolling', proFit.length >= 28 && proFit.every(v => v <= 2), proFit);
  await t.ctx.close();
  // ---- 手機起始頁：不跑背景示範 ----
  t = await touchPage('iPhone 13 landscape', '');
  ok('touch: a phone held sideways (wider than 720) does not run the three background demos', await t.p.evaluate(() => !ATTRACT.on));
  ok('touch (v0.13.1): on a phone, picking Beginner adds a note to start with Story if you write slowly; other levels have no note', await t.p.evaluate(() => {
    const pick = (k) => { document.querySelector('#start [data-diff="' + k + '"]').click(); const n = document.querySelector('#diff-desc .tnote'); return n ? n.textContent : ''; };
    const e = pick('easy'), n = pick('normal'), s = pick('story');
    return /故事/.test(e) && /手機/.test(e) && !n && !s;
  }));
  await t.ctx.close();
}
ok('touch (v0.13.1): on a desktop the Beginner description has no phone note', await page.evaluate(() => { const was = ZHAN.game.diff; document.querySelector('#start [data-diff="easy"]').click(); const none = !document.querySelector('#diff-desc .tnote'); document.querySelector('#start [data-diff="' + was + '"]').click(); return none; }));

// ============ U. v0.13.8 介面（使用者看了提案頁：「嗯跟著你的建議走」；照《墨畫蒼生》v0.9.181–v0.9.186）============
// 字級不小於 13 點、說明卡裝不下就分頁、搖桿浮動中心＋扇區＋遲滯、暫停面板的聲音開關、上面那一排不相壓、手機橫拿的起始頁一屏放得下
{
  const devs8 = pw.devices;
  const INIT8 = (l) => { try { localStorage.setItem('xieyi.lang', l); localStorage.setItem('xieyi.zhan.lesson', 'off'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); localStorage.setItem('xieyi.zhan.x13', '1'); localStorage.setItem('xieyi.zhan.tips', JSON.stringify({ scatter: 1, solid: 1, ink: 1, spent: 1, hp: 1 })); } catch (e) {} };
  // v0.14.11 九種初見都記成見過：量小紙籤自己擺在哪的那幾條用（初見名籤跟著隨機出生的敵、擺在哪不一定，小紙籤又照 v0.14.9 讓開它，碰巧擋在那裡就量到讓開以後的位置；讓開名籤另有 v0.14.9、v0.14.10 那兩段量）
  const MEETS8 = () => { const f = () => { try { const t = JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}'); for (const k of ['dot2', 'line2', 'glyph2', 'boss2', 'dot3', 'float', 'shoot', 'shield', 'ghost']) t['meet:' + k] = 1; localStorage.setItem('xieyi.zhan.tips', JSON.stringify(t)); } catch (e) {} }; window.__meets8 = f; f(); };   // 頁面裡之後重設 tips 時叫 window.__meets8() 再記一次
  const SAVES8 = (god) => { const s = { v: 3, diff: 'hard', loop: 0, dim: 2, page: 1, learned: ['大', '口', '寸'], boons: {}, kills: 3, casts: 1, zheng: 2, time: 100, hp: 100, seen: [], uses: {} }; for (const k of ['xieyi.zhan.run', 'xieyi.zhan.run2', 'xieyi.zhan.run3']) localStorage.setItem(k, JSON.stringify(s)); if (god) localStorage.setItem('xieyi.zhan.run4', JSON.stringify(Object.assign({}, s, { god: true }))); };
  async function page8(opts, lang, q, extra) {   // extra：INIT8 後面另跑的初始化（例如 MEETS8）
    const ctx = await browser.newContext(Object.assign({ locale: 'zh-TW' }, opts)), p = reach(await ctx.newPage()), errs = [];
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.addInitScript(INIT8, lang); if (extra) await p.addInitScript(extra);
    await p.goto(base + (q || ''), { waitUntil: 'load' }); await p.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 });
    return { ctx, p, errs };
  }
  // ---- 字級：計算字級 × 祖先的 transform 與 zoom（量畫面上的實際大小）；畫面上給人讀的字都不小於 13 點 ----
  const SMALL = () => {
    const scaleOf = (el) => { let k = 1; for (let q = el; q && q.nodeType === 1; q = q.parentElement) { const cs = getComputedStyle(q), z = parseFloat(cs.zoom); if (z && isFinite(z)) k *= z; if (cs.transform && cs.transform !== 'none') { const m = new DOMMatrixReadOnly(cs.transform); k *= Math.hypot(m.c, m.d) || 1; } } return k; };
    const faded = (el) => { for (let q = el; q && q.nodeType === 1; q = q.parentElement) if (+getComputedStyle(q).opacity === 0) return true; return false; };
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('svg') && el.tagName !== 'svg') continue;
      let own = ''; for (const n of el.childNodes) if (n.nodeType === 3) own += n.textContent;
      if (!own.replace(/[\s​]+/g, '')) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || !el.getClientRects().length) continue;
      const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || faded(el)) continue;
      const px = parseFloat(cs.fontSize) * scaleOf(el);
      if (px < 12.95) out.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + [...el.classList].slice(0, 2).join('.')) + ' ' + px.toFixed(1) + ' ' + own.trim().slice(0, 14));
    }
    return out;
  };
  async function fontScreens(opts, lang, tag, desk) {
    const t = await page8(opts, lang), p = t.p, bad = [];
    const rec = async (name) => { for (const s of await p.evaluate(SMALL)) bad.push(tag + '/' + lang + '/' + name + ': ' + s); };
    const go = async (q) => { await p.goto(base + q, { waitUntil: 'load' }); await p.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 }); };
    await p.evaluate(SAVES8, true); await go(''); await p.waitForTimeout(3400); await rec('start');
    await p.evaluate(() => XFER.openExport(1)); await p.waitForTimeout(150); await rec('export');   // v0.13.9 匯出、匯入的面板
    await p.evaluate(() => { XFER.close(); localStorage.removeItem('xieyi.zhan.run3'); XFER.openImport(3); }); await p.waitForTimeout(150); await rec('import'); await p.evaluate(() => XFER.close());
    await go('?autostart=1&dim=2&diff=normal'); await p.waitForTimeout(1300); await p.evaluate(() => { ZHAN.ui.closePanel(); ZHAN.game.introT = 0.01; }); await p.waitForTimeout(1600); await rec('hud2d');
    await p.evaluate(() => ZHAN.ui.setPause(true)); await p.waitForTimeout(300); await rec('pause'); await p.evaluate(() => ZHAN.ui.setPause(false)); await p.waitForTimeout(150);
    await p.evaluate(() => ZHAN.ui.replayTeach()); await p.waitForTimeout(500); await rec('card'); await p.evaluate(() => ZHAN.ui.closePanel());
    if (desk) {
      await p.evaluate(() => ZHAN.ui.openPanel('help')); await p.waitForTimeout(300); await rec('help'); await p.evaluate(() => ZHAN.ui.closePanel());
      await go('?autostart=1&dim=3&diff=hard'); await p.waitForTimeout(1300); await p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); ZHAN.game.space.introT = 0.01; }); await p.waitForTimeout(2200); await rec('hud3d');
    }
    await t.ctx.close();
    return { bad, errs: t.errs };
  }
  const small = [], ferrs = [];
  for (const lang of ['hant', 'hans', 'en', 'ja', 'vi']) { const r = await fontScreens({ viewport: { width: 1280, height: 720 } }, lang, 'desk', true); small.push(...r.bad); ferrs.push(...r.errs); }
  for (const lang of ['hant', 'en', 'vi']) { const r = await fontScreens(devs8['iPhone 13 landscape'], lang, 'phone', false); small.push(...r.bad); ferrs.push(...r.errs); }
  { const r = await fontScreens({ viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true }, 'hant', 'tablet', false); small.push(...r.bad); ferrs.push(...r.errs); }
  ok('v0.13.8 type size: every piece of text on screen is 13 px or more as drawn (font size × the transforms and zoom above it): start page, the export and import panels (v0.13.9), 2D, pause, chapter card, help, 3D on a 1280×720 desktop in 繁 简 English 日本語 Tiếng Việt; start, export, import, 2D, pause, card on a phone (繁, en, vi) and a tablet', small.length === 0, small.slice(0, 8));
  ok('v0.13.8 type size: no page errors while measuring', ferrs.length === 0, ferrs.slice(0, 3));
  // ---- v0.14.1 矮的電腦視窗（使用者：「順手把越南文主頁要捲的那個也修掉」）：四格都有存檔、三四維教程都開，900×540 到 1366×600
  //      五種文字、新的一局的卡收著攤開都不用捲，選單、最下一行、回饋、落筆、開局的提醒都在畫面裡，字照舊不小於 13 點；
  //      說明那一欄不再擠成一兩個字寬（越南文 900 寬原本 22 點）；放得下的不多收一步（1280×720 最多 dfit2，跟 v0.14 一樣） ----
  {
    const t = await page8({ viewport: { width: 900, height: 540 } }, 'hant'), p = t.p, bad = [], tiny = [], wide = [], used = {};
    await p.evaluate(() => localStorage.setItem('xieyi.zhan.hand', JSON.stringify({ mode: 'press' }))); await p.evaluate(SAVES8, true);
    await p.goto(base, { waitUntil: 'load' }); await p.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 }); await p.waitForTimeout(3400);
    const look = () => p.evaluate(() => {
      const st = document.getElementById('start'), pn = st.querySelector('.panel'), card = document.getElementById('st-card'), open = card.classList.contains('open');
      const inView = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 0.5 && r.left >= 0 && r.right <= innerWidth + 0.5; };
      const need = [...st.querySelectorAll('.st-menu .st-item:not(.hidden)'), st.querySelector('.footrow'), document.getElementById('btn-say'), ...(open ? ['btn-new', 'diff-hint', 'diff-desc'].map(id => document.getElementById(id)) : [])];
      return { s: pn.scrollHeight - pn.clientHeight, miss: need.filter(e => !inView(e)).map(e => e.id || e.className.split(' ')[0]), fit: [...st.classList].filter(c => /^dfit/.test(c)).join('+') || '-', desc: open ? document.getElementById('diff-desc').clientWidth : 999 };
    });
    for (const [w, h] of [[900, 540], [960, 540], [1024, 576], [1100, 600], [1280, 540], [1366, 600], [1280, 720]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300);
      for (const lang of ['hant', 'hans', 'en', 'ja', 'vi']) {
        await p.click(lang === 'hant' || lang === 'hans' ? '#start [data-lang="' + lang + '"]' : '#start [data-enlang="' + lang + '"]'); await p.waitForTimeout(250);
        for (const open of [false, true]) {
          await p.evaluate((o) => ZHAN.ui.openCard(o), open); await p.waitForTimeout(160);
          const r = await look(), k = w + '×' + h + ' ' + lang + (open ? ' open' : ' shut');
          if (r.s > 1 || r.miss.length) bad.push(k + ' ' + JSON.stringify(r));
          if (r.desc < 190) wide.push(k + ' description ' + r.desc);
          if (w === 1280 && h === 720 && /dfit[3-9]/.test(r.fit)) bad.push(k + ' extra steps at 1280×720: ' + r.fit);
          used[r.fit] = (used[r.fit] || 0) + 1;
          for (const x of await p.evaluate(SMALL)) tiny.push(k + ': ' + x);
        }
      }
    }
    await p.evaluate(() => ZHAN.ui.openCard(false));
    ok('v0.14.1 short desktop windows (900×540 … 1366×600, four saves, both tutorials): nothing to scroll in 繁 简 English 日本語 Tiếng Việt with 新的一局 folded or open; every menu item, the bottom row, 回饋, 落筆 and the difficulty hint on screen; 1280×720 takes no step past dfit2 (as in v0.14)', bad.length === 0, { bad: bad.slice(0, 6), used });
    ok('…the difficulty description keeps at least 190 points of width (the long Vietnamese tab name used to leave it 22), and every word is still 13 pt or more', wide.length === 0 && tiny.length === 0, { wide: wide.slice(0, 6), tiny: tiny.slice(0, 6) });
    ok('…no page errors', t.errs.length === 0, t.errs.slice(0, 3));
    await t.ctx.close();
  }
  // ---- 畫布上筆順提示的鍵號：電腦不小於 13 點；觸控不寫鍵號（只有筆形與筆順） ----
  ok('v0.13.8 canvas stroke-order hint: the key digits under the strokes are drawn at 13 px or more even for small hints on a desktop; with touch on, no digits at all', await page.evaluate(() => {
    const c = document.createElement('canvas').getContext('2d'), seen = [], ft = c.fillText.bind(c);
    c.fillText = (s, x, y) => { seen.push([String(s), parseFloat(c.font)]); return ft(s, x, y); };
    const seq = ZHAN.R.SEQ['大'], keys = [...seq].map(k => ZHAN.R.STROKES[k].key), was = TOUCH.on;
    TOUCH.on = false; ZHAN.render.hint(c, seq, 100, 100, 12, 0, 1); const desk = seen.splice(0);
    TOUCH.on = true; ZHAN.render.hint(c, seq, 100, 100, 12, 0, 1); const touch = seen.splice(0); TOUCH.on = was;
    return desk.length === keys.length && desk.every((d, i) => d[0] === keys[i] && d[1] >= 13) && touch.length === 0;
  }));
  // ---- 畫布上的字（角上小圖的標題、w 尺、接縫、狀態字、飄字）：src 裡 glyph(…) 寫死的字級不小於 13，跟著格子縮的有 Math.max(13, …) 墊底 ----
  {
    const tiny = [], dir = new URL('../src/', import.meta.url);
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) fs.readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((ln, i) => {
      for (const m of ln.matchAll(/\bglyphM?\(/g)) {
        let d = 0, k = m.index + m[0].length - 1, q = null, cur = '', args = [];
        for (let j = k; j < ln.length; j++) {
          const c = ln[j];
          if (q) { cur += c; if (c === q) q = null; continue; }
          if (c === "'" || c === '"' || c === '`') { q = c; cur += c; continue; }
          if ('([{'.includes(c)) { d++; if (d === 1) continue; }
          if (')]}'.includes(c)) { d--; if (d === 0) { args.push(cur.trim()); break; } }
          if (c === ',' && d === 1) { args.push(cur.trim()); cur = ''; } else cur += c;
        }
        const size = args[4] || '', lit = /^\d+(\.\d+)?$/.test(size) ? +size : null, floor = /^Math\.max\((\d+)/.exec(size);
        if ((lit !== null && lit < 13) || (floor && +floor[1] < 13)) tiny.push(f + ':' + (i + 1) + ' ' + size);
      }
    });
    ok('v0.13.8 canvas labels: no glyph() in src draws at a fixed size under 13 px or floors a scaled size under 13 (corner maps, w ruler, seam, status and floating words)', tiny.length === 0, tiny);
  }
  // ---- 上面那一排（命墨條、筆列、狀態框、右上的鈕）不相壓：電腦各種寬、四種外語 ----
  const clash = [];
  for (const [w, h, lang, q] of [[900, 700, 'en', 'dim=3&diff=hard'], [1100, 700, 'vi', 'dim=3&diff=hard'], [1280, 720, 'ja', 'dim=3&diff=hard'], [1280, 720, 'en', 'dim=2'], [1366, 768, 'vi', 'dim=3&diff=hard'], [1366, 768, 'vi', 'dim=2'], [760, 640, 'hant', 'dim=2']]) {
    const t = await page8({ viewport: { width: w, height: h } }, lang, '?autostart=1&' + q);
    await t.p.waitForTimeout(1100); await t.p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); }); await t.p.waitForTimeout(400);
    const r = await t.p.evaluate(() => {
      const rect = (e) => e && e.getClientRects().length && !e.classList.contains('hidden') ? e.getBoundingClientRect() : null;
      const hit = (a, b) => a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const sb = rect(document.getElementById('strokebar')), others = [['bars', rect(document.getElementById('bars'))], ['status', rect(document.getElementById('status'))], ...[...document.querySelectorAll('#topright .hudbtns > button')].map(b => ['btn', rect(b)])];
      const keys = [...document.querySelectorAll('#strokebar .sk')].map(rect).filter(Boolean);
      const out = others.filter(o => o[1] && keys.some(k => hit(k, o[1]))).map(o => o[0]);
      if (ZHAN.game.dim === 2 && ZHAN.render.oy < sb.bottom - 1) out.push('paper under the bar');
      if (document.documentElement.scrollWidth > innerWidth) out.push('page wider than the window');
      return out;
    });
    if (r.length) clash.push(w + 'x' + h + ' ' + lang + ' ' + q + ': ' + r.join(','));
    await t.ctx.close();
  }
  ok('v0.13.8 top row: the stroke bar never overlaps the HP/ink bars, the status box or the buttons at top right (900–1366 wide, en ja vi 繁, 2D and 3D with the 13 strokes); the page starts below it', clash.length === 0, clash);
  // ---- v0.13.23 第二批：介面照畫面高放大（畫面高 ÷ 830，1 到 1.15）、筆列一條、印章在左下、按鍵說明收成一顆鈕、紙照量到的介面排 ----
  {
    const bad = [];
    for (const [w, h, lang, q] of [[1920, 1080, 'hant', 'dim=2&page=0&diff=normal'], [1920, 1080, 'en', 'dim=3&diff=hard'], [1440, 900, 'ja', 'dim=2&page=0&diff=normal'], [1280, 720, 'vi', 'dim=2&page=0&diff=normal'], [1280, 720, 'hant', 'dim=3&diff=hard'], [1280, 1024, 'hant', 'dim=4&diff=normal'], [1100, 700, 'en', 'dim=1']]) {
      const t = await page8({ viewport: { width: w, height: h } }, lang, '?autostart=1&' + q);
      await t.p.waitForTimeout(1100); await t.p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); }); await t.p.waitForTimeout(500);
      const r = await t.p.evaluate(() => {
        const rect = (id) => { const e = document.getElementById(id); return e && e.getClientRects().length && !e.classList.contains('hidden') ? e.getBoundingClientRect() : null; };
        const hit = (a, b) => a && b && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        const g = ZHAN.game, rd = ZHAN.render, R = ZHAN.R, W = innerWidth, H = innerHeight, out = [];
        const hz = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hz')), want = Math.min(1.15, Math.max(1, H / 830));
        if (Math.abs(hz - want) > 0.001) out.push('zoom ' + hz + ' (want ' + want.toFixed(4) + ')');
        const seal = rect('seal'), kb = rect('keys-btn'), sb = rect('strokebar');
        if (!seal || seal.left > 40 || H - seal.bottom > 40) out.push('seal not at lower left');
        if (!kb || kb.bottom > seal.top + 1 || kb.left > 40) out.push('no key-help button above the seal');
        const ks = [...document.querySelectorAll('#strokebar .sk:not(.hidden)')].map(k => k.getBoundingClientRect());
        if (ks.some((k, i) => i && k.left - ks[i - 1].right > 1.5)) out.push('gaps between stroke keys');
        if (getComputedStyle(document.getElementById('strokebar')).backgroundColor === 'rgba(0, 0, 0, 0)') out.push('stroke bar has no slip');
        // 紙：二維整張、三維四維只要正中那一塊正方形；一維只有中間那條線
        const T = rd.T, PW = g.dim >= 3 ? R.H : R.W, x0 = rd.ox + (R.W - PW) / 2 * T, paper = { left: x0, right: x0 + PW * T, top: rd.oy, bottom: rd.oy + R.H * T };
        if (g.dim >= 2) for (const id of ['bars', 'topright', 'seal', 'keys-btn']) if (hit(rect(id), paper)) out.push(id + ' on the paper');
        if (g.dim >= 2 && sb && paper.top < sb.bottom - 1) out.push('paper under the stroke bar');
        // 每章第一關：按鍵說明自己攤開，攤開的那張擱在紙左邊那一條空處（紙兩旁空出 160 點以上時）
        const open = document.getElementById('keys').classList.contains('open'), kl = rect('keys-list');
        if (g.dim >= 1 && (g.run.page || 0) === 0 && !open) out.push('key help closed in the first level');
        // 二維的紙比格子左右各多 LOOK.MX 格、上下各多 LOOK.MY 格（v0.13.23 毛氈的紙，連紙邊）；紙左邊空得下最窄的一張（120 設計點）才查
        const sheet = { left: paper.left - LOOK.MX * T, right: paper.right + LOOK.MX * T, top: paper.top - LOOK.MY * T, bottom: paper.bottom + LOOK.MY * T };
        if (open && kl && g.dim === 2 && (sheet.left - 10) / (hz || 1) - 14 >= 120 && hit(kl, sheet)) out.push('open key help on the paper sheet');
        return { out, T: +T.toFixed(1), hz };
      });
      if (r.out.length || t.errs.length) bad.push(w + 'x' + h + ' ' + lang + ' ' + q + ': ' + r.out.concat(t.errs.slice(0, 2)).join(', ') + ' (T ' + r.T + ')');
      await t.ctx.close();
    }
    ok('v0.13.23 second batch: the HUD scales with the window height (÷ 830, 1 to 1.15); the stroke keys are one slip with no gaps; the seal sits at lower left with the key-help button above it; the bars, top right, seal and button never sit on the paper (3D and 4D: on the central square); the paper starts below the stroke bar; in a chapter’s first level the key help opens by itself and, opened, keeps off the paper (1100–1920 wide, 繁 en ja vi, 1D to 4D)', bad.length === 0, bad);
  }
  {
    const t = await page8({ viewport: { width: 1280, height: 720 } }, 'hant', '?autostart=1&dim=2&page=0&diff=normal');
    await t.p.waitForTimeout(1100); await t.p.evaluate(() => ZHAN.ui.closePanel()); await t.p.waitForTimeout(200);
    const st = () => t.p.evaluate(() => ({ open: document.getElementById('keys').classList.contains('open'), label: document.getElementById('keys-btn').textContent.trim(), aria: document.getElementById('keys-btn').getAttribute('aria-expanded') }));
    const first = await st();
    await t.p.evaluate(() => ZHAN.game.emit('solid', {})); await t.p.waitForTimeout(150);
    const wrote = await st();
    await t.p.click('#keys-btn'); await t.p.waitForTimeout(100);
    const clicked = await st();
    await t.p.evaluate(() => ZHAN.game.emit('zheng', {})); await t.p.waitForTimeout(150);
    const kept = await st();
    await t.p.evaluate(() => { const g = ZHAN.game; g.startPage(1); g.state = 'play'; ZHAN.ui.closePanel(); }); await t.p.waitForTimeout(200);
    const next = await st();
    const langs = [];
    for (const [l, want] of [['en', 'Keys'], ['ja', 'キー'], ['vi', 'Phím bấm'], ['hant', '按鍵說明']]) { await t.p.evaluate((l) => EN.set(l === 'hant' ? '' : l), l); await t.p.waitForTimeout(120); const s = await st(); langs.push(s.label.startsWith(want) ? '' : l + ':' + s.label); }
    ok('v0.13.23 key help: one button (按鍵說明／Keys／キー／Phím bấm) above the seal; open by itself in a chapter’s first level and folds away once you write the first character; a click opens it again and it stays open; the next level starts folded', first.open && first.aria === 'true' && /▾$/.test(first.label) && !wrote.open && /▸$/.test(wrote.label) && clicked.open && kept.open && !next.open && langs.join('') === '', { first, wrote, clicked, kept, next, langs });
    const narrow = await page8({ viewport: { width: 700, height: 600 } }, 'hant', '?autostart=1&dim=2&page=0&diff=normal');
    await narrow.p.waitForTimeout(1100); await narrow.p.evaluate(() => ZHAN.ui.closePanel()); await narrow.p.waitForTimeout(200);
    const nr = await narrow.p.evaluate(() => { const s = document.getElementById('seal').getBoundingClientRect(), k = document.getElementById('keys'); return { sealTop: Math.round(s.top), keys: getComputedStyle(k).display, hz: getComputedStyle(document.documentElement).getPropertyValue('--hz') }; });
    ok('…700 wide keeps the old layout: the seal at top left, no key help, no zoom', nr.sealTop < 40 && nr.keys === 'none' && parseFloat(nr.hz || '1') === 1, nr);
    ok('v0.13.23 key help: no page errors', t.errs.length === 0 && narrow.errs.length === 0, t.errs.concat(narrow.errs).slice(0, 3));
    await narrow.ctx.close(); await t.ctx.close();
  }
  // ---- v0.13.23 序章那一格紙（毛氈上只剩這一格）：照點上下的空處放大（電腦 2.4 格、手機照面板縮小），寫的筆照點縮進紅框——寫一筆，紙外的畫面一點都不變；
  //      紙夾在頂上的筆列與序章面板之間；平板橫拿的序章面板釘在下面往上長，不再從頂撐到底、蓋住那個點 ----
  {
    const bad = [], seen = [], errs = [];
    for (const [name, dev] of [['1280×720', { viewport: { width: 1280, height: 720 } }], ['iPad Mini', pw.devices['iPad Mini landscape']], ['iPhone 13', pw.devices['iPhone 13 landscape']]]) {
      const t = await page8(dev, 'hant', '?autostart=1&pro=1&diff=normal');
      await t.p.waitForTimeout(1200);
      const r = await t.p.evaluate(() => new Promise(res => {
        const g = ZHAN.game; while (g.pro && g.pro.i < 9) PROLOGUE.next(g); g.pro.auto = 0;   // 第十步：橫折鉤（最寬的幾筆之一）
        setTimeout(() => {
          const rd = ZHAN.render, cv = document.getElementById('world'), x = cv.getContext('2d'), d = rd.dpr, T = rd.T, cx = rd.sx(R.W / 2), cy = rd.sy(PROLOGUE.Y), s = rd._c0 * T;
          const grab = () => x.getImageData(0, 0, cv.width, cv.height).data, a = grab();
          PROLOGUE.stroke(g, g.pro.steps[g.pro.i].code);
          setTimeout(() => {
            const b = grab(), W = cv.width, H = cv.height, lim = 0.82 * s + 0.15 * T;   // 會動的只有寫的那一筆（與點的光暈）：都要在紅框裡（多 0.15 格給筆邊的反鋸齒）
            let out = 0, inside = 0;
            for (let py = 0; py < H; py += 2) for (let px = 0; px < W; px += 2) {
              const i = (py * W + px) * 4; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) < 24) continue;
              if (Math.abs(px / d - cx) <= lim && Math.abs(py / d - cy) <= lim) inside++; else out++;
            }
            const pr = document.getElementById('prologue').getBoundingClientRect(), sb = document.getElementById('strokebar').getBoundingClientRect(), c = cv.getBoundingClientRect();
            res({ c0: +rd._c0.toFixed(2), inside, out, sqTop: Math.round(c.top + cy - s), sqBot: Math.round(c.top + cy + s), panelTop: Math.round(pr.top), panelH: Math.round(pr.height), vh: innerHeight, barBot: Math.round(sb.bottom), barOver: sb.left < c.left + cx + s && sb.right > c.left + cx - s });
          }, 250);
        }, 1000);
      }));
      seen.push(name + ' ' + JSON.stringify(r));
      if (!r.inside) bad.push(name + ': the stroke drew nothing');
      if (r.out) bad.push(name + ': ' + r.out + ' pixels changed outside the red frame');
      if (r.sqBot > r.panelTop) bad.push(name + ': the paper runs under the prologue panel');
      if (r.barOver && r.sqTop < r.barBot) bad.push(name + ': the paper runs under the stroke bar');
      if (r.panelH > 0.7 * r.vh) bad.push(name + ': the prologue panel fills the screen');
      if (name === '1280×720' && r.c0 < 2.3) bad.push(name + ': the paper did not grow');
      errs.push(...t.errs); await t.ctx.close();
    }
    ok('v0.13.23 prologue: the 0D paper grows to the room around the point (2.4 cells on a 1280 window, smaller on a phone), sits between the stroke bar and the prologue panel, and a stroke written there stays inside its red frame (no pixel changes outside it); on a tablet held sideways the prologue panel is pinned at the bottom instead of filling the screen (1280×720, iPad Mini, iPhone 13)', bad.length === 0, bad.length ? bad.concat(seen) : seen);
    ok('v0.13.23 prologue paper: no page errors', errs.length === 0, errs.slice(0, 3));
  }
  // ---- v0.13.23 紙燈籠的光存成一張圖，鏡頭動時整張平移：站著不動一秒半，畫了幾十幀，光最多重畫一兩次（不是每幀重算漸層） ----
  {
    const t = await page8({ viewport: { width: 1280, height: 720 } }, 'hant', '?autostart=1&dim=3&page=1&diff=normal');
    await t.p.waitForTimeout(1500);
    const r = await t.p.evaluate(() => new Promise(res => {
      if (ZHAN.ui.closePanel) ZHAN.ui.closePanel();
      setTimeout(() => {
        const n0 = LOOK.regen, f0 = ZHAN.render.frameN;
        setTimeout(() => res({ regen: LOOK.regen - n0, frames: ZHAN.render.frameN - f0, dim: ZHAN.game.dim, state: ZHAN.game.state }), 1500);
      }, 300);
    }));
    ok('v0.13.23 lantern: the 3D light is drawn once and slid with the camera — standing still for 1.5 s draws dozens of frames but redraws the light at most twice', r.dim === 3 && r.frames >= 20 && r.regen <= 2, r);
    ok('v0.13.23 lantern: no page errors', t.errs.length === 0, t.errs.slice(0, 3));
    await t.ctx.close();
  }
  // ---- 說明卡裝不下就分頁（手機橫拿英文、越南文；電腦一頁裝得下照舊） ----
  {
    const t = await page8(devs8['iPhone 13 landscape'], 'vi', '?autostart=1&dim=2&page=0&diff=normal');
    await t.p.waitForTimeout(1300); await t.p.evaluate(() => { ZHAN.ui.closePanel(); ZHAN.ui.replayTeach(); }); await t.p.waitForTimeout(150);
    const st = () => t.p.evaluate(() => { const pn = document.querySelector('#dimcard .panel'), vis = (id) => !document.getElementById(id).classList.contains('hidden'), r = pn.getBoundingClientRect();
      return { open: ZHAN.ui.state.panel === 'dimcard', over: pn.scrollHeight - pn.clientHeight, inView: r.top >= 0 && r.bottom <= innerHeight, next: vis('dimcard-next'), go: vis('dimcard-go'), skip: vis('dimcard-skip'), pgn: document.getElementById('dimcard-pgn').textContent, title: getComputedStyle(document.getElementById('dimcard-title')).display !== 'none' }; });
    const pages = [await st()];
    for (let i = 0; i < 8 && pages[pages.length - 1].next; i++) { await t.p.keyboard.press('Enter'); await t.p.waitForTimeout(60); pages.push(await st()); }
    const first = pages[0], last = pages[pages.length - 1];
    ok('v0.13.8 chapter card on a phone (Vietnamese): too long for the screen, so it pages — page 1 of n with 下一頁 and 略過, Enter turns the page, the last page has Start; no page scrolls and every page is on screen', pages.length >= 2 && first.next && first.skip && !first.go && first.title && /^1／\d$/.test(first.pgn) && last.go && !last.next && pages.every(x => x.open && x.over <= 1 && x.inView) && !pages[1].title, pages);
    await t.p.keyboard.press('Enter'); await t.p.waitForTimeout(40);
    const held = await t.p.evaluate(() => ZHAN.ui.state.panel === 'dimcard');
    await t.p.waitForTimeout(350); await t.p.keyboard.press('Enter'); await t.p.waitForTimeout(60);
    ok('…on the last page an Enter within 0.3 s of arriving does not start (no skipping the last page by mashing); a later Enter does', held && await t.p.evaluate(() => ZHAN.ui.state.panel !== 'dimcard'));
    await t.p.evaluate(() => ZHAN.ui.replayTeach()); await t.p.waitForTimeout(100); await t.p.keyboard.press('ArrowRight'); await t.p.waitForTimeout(40);
    const turned = await t.p.evaluate(() => document.getElementById('dimcard-pgn').textContent);
    await t.p.keyboard.press('ArrowLeft'); await t.p.waitForTimeout(40); await t.p.keyboard.press('Escape'); await t.p.waitForTimeout(60);
    ok('…← → turn pages, Esc (略過) closes from any page', /^2／/.test(turned) && await t.p.evaluate(() => ZHAN.ui.state.panel !== 'dimcard' && ZHAN.game.state === 'play'), turned);
    ok('chapter card paging: no page errors', t.errs.length === 0, t.errs.slice(0, 3));
    await t.ctx.close();
  }
  {   // 各開一個乾淨的分頁量（共用的 page 這時可能還是別的語言）
    const one = {};
    for (const lang of ['hant', 'hans', 'en']) {
      const t = await page8({ viewport: { width: 1280, height: 720 } }, lang, '?autostart=1&dim=2');
      await t.p.waitForTimeout(800);
      one[lang] = await t.p.evaluate(async () => {
        ZHAN.ui.closePanel(); ZHAN.ui.replayTeach(); await new Promise(r => setTimeout(r, 150));
        const pn = document.querySelector('#dimcard .panel') || document.getElementById('dimcard');
        return { open: ZHAN.ui.state.panel === 'dimcard', paged: !document.getElementById('dimcard-pg').classList.contains('hidden'), go: !document.getElementById('dimcard-go').classList.contains('hidden'), over: pn.scrollHeight - pn.clientHeight };
      });
      await t.ctx.close();
    }
    ok('v0.13.8 chapter card on a 1280×720 desktop fits on one page as before in 繁 简 (no page count, Start shows)', ['hant', 'hans'].every(l => one[l].open && !one[l].paged && one[l].go && one[l].over <= 1), one);
    ok('…in English it was already taller than the screen in v0.13.7 (it scrolled): now it is paged and nothing scrolls', one.en.open && one.en.paged && !one.en.go && one.en.over <= 1, one.en);
  }
  // ---- 搖桿（照《墨畫蒼生》v0.9.182）：扇區、遲滯、浮動中心、跟著拇指 ----
  ok('v0.13.8 stick sectors: straight directions get ±27°, diagonals the 36° between; a held direction keeps until the thumb is 6° past its edge', await page.evaluate(() => {
    const d = (deg) => deg * Math.PI / 180, S = (deg) => TOUCH.sector8(d(deg)), D = (deg, prev) => TOUCH.dir8(Math.cos(d(deg)), Math.sin(d(deg)), prev);
    return S(0) === 0 && S(26) === 0 && S(28) === 1 && S(45) === 1 && S(90) === 2 && S(180) === 4 && S(-90) === 6 && S(-28) === 7 &&
      D(30, 0) === 0 && D(34, 0) === 1 && D(24, 1) === 1 && D(20, 1) === 0 && D(30, null) === 1;
  }));
  ok('v0.13.8 stick: pressing down does not move; the dead zone is in points (10 or 0.28 of the ring), and letting it back inside 0.6 of that stops; past 0.62 of the ring the centre follows the thumb, so a flick back turns at once', await page.evaluate(() => {
    const s = { ox: 100, oy: 100, r: 56, sec: null }, keys = (x, y) => { TOUCH.step(s, x, y); return TOUCH.keysOf(s.sec).join(); };
    const a = keys(100, 100), b = keys(110, 100), c = keys(118, 100), dd = keys(106, 100);
    const far = keys(300, 100), cx = s.ox, back = keys(cx - 20, 100);
    return a === '' && b === '' && c === 'TRight' && dd === '' && far === 'TRight' && cx > 250 && back === 'TLeft';
  }));
  {
    const t = await page8(devs8['iPhone 13 landscape'], 'hant', '?autostart=1&dim=2&diff=normal');
    await t.p.waitForTimeout(1200); await t.p.evaluate(() => { ZHAN.ui.closePanel(); const g = ZHAN.game; g.tutor = null; g.foes = []; g.introT = 1e9; }); await t.p.waitForTimeout(200);
    const cdp = await t.ctx.newCDPSession(t.p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
    const ring = await t.p.evaluate(() => { const r = document.querySelector('#tjoy .ring').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; });
    const x0 = ring[0] + ring[2] * 0.4, y0 = ring[1];   // 按在圈心右邊四成半徑的地方：舊的會當場往右走
    await touch('touchStart', [[x0, y0]]); await t.p.waitForTimeout(120);
    const down = await t.p.evaluate(() => [...ZHAN.game.keys].join());
    await touch('touchMove', [[x0, y0 - 30]]); await t.p.waitForTimeout(120);
    const up = await t.p.evaluate(() => [...ZHAN.game.keys].join());
    await touch('touchEnd', []); await t.p.waitForTimeout(80);
    ok('v0.13.8 stick on a phone: a thumb landing off-centre does not walk; pushing up from where it landed walks up only; letting go stops', down === '' && up === 'TUp' && await t.p.evaluate(() => ZHAN.game.keys.size === 0), { down, up });
    ok('stick: no page errors', t.errs.length === 0, t.errs.slice(0, 3));
    await t.ctx.close();
  }
  // ---- 聲音開關（暫停面板；N 鍵共用）：記在 xieyi.zhan.mute，下次打開照舊 ----
  {
    const t = await page8({ viewport: { width: 1280, height: 720 } }, 'en', '?autostart=1&dim=2');
    await t.p.waitForTimeout(1000); await t.p.evaluate(() => { ZHAN.ui.closePanel(); ZHAN.ui.setPause(true); }); await t.p.waitForTimeout(200);
    const row = await t.p.evaluate(() => { const r = document.getElementById('pause-sound'); return getComputedStyle(r).display !== 'none' && /Sound/.test(r.textContent) && r.querySelector('[data-sound="on"]').classList.contains('on') && !SFX.muted; });
    await t.p.click('#pause-sound [data-sound="off"]'); await t.p.waitForTimeout(80);
    const off = await t.p.evaluate(() => SFX.muted && localStorage.getItem('xieyi.zhan.mute') === '1' && document.querySelector('#pause-sound [data-sound="off"]').classList.contains('on'));
    await t.p.reload({ waitUntil: 'load' }); await t.p.waitForFunction(() => window.ZHAN && window.ZHAN.game); await t.p.waitForTimeout(800);
    await t.p.evaluate(() => { ZHAN.ui.closePanel(); ZHAN.ui.setPause(true); }); await t.p.waitForTimeout(150);
    const kept = await t.p.evaluate(() => SFX.muted && document.querySelector('#pause-sound [data-sound="off"]').classList.contains('on'));
    await t.p.click('#pause-sound [data-sound="on"]'); await t.p.waitForTimeout(60);
    const on = await t.p.evaluate(() => !SFX.muted && localStorage.getItem('xieyi.zhan.mute') === '0');
    await t.p.evaluate(() => ZHAN.ui.setPause(false)); await t.p.keyboard.press('KeyN'); await t.p.waitForTimeout(60);
    const n = await t.p.evaluate(() => SFX.muted && localStorage.getItem('xieyi.zhan.mute') === '1');
    ok('v0.13.8 sound: the pause panel has a Sound On/Off row; Off mutes and is remembered after a reload (xieyi.zhan.mute); On brings it back; N toggles the same setting', row && off && kept && on && n, { row, off, kept, on, n });
    ok('sound: no page errors', t.errs.length === 0, t.errs.slice(0, 3));
    await t.ctx.close();
  }
  // ---- 面板的框（v0.13.22 起是絹裱：8 點絹色的邊、外面 4 點絹圈（box-shadow，不佔位）、裡頭一道墨線，不再用 border-image）、字帖讓出左下的按鍵說明、字帖擺不下一排時平均分排 ----
  const cbHit = [];
  for (const [w, h] of [[1280, 720], [1100, 700]]) {
    const t = await page8({ viewport: { width: w, height: h } }, 'en', '?autostart=1&dim=2&diff=normal');
    await t.p.waitForTimeout(1200); await t.p.evaluate(() => { ZHAN.ui.closePanel(); ZHAN.game.introT = 0.01; }); await t.p.waitForTimeout(800);
    const r = await t.p.evaluate(() => {
      // v0.13.23 #keys 是按鍵說明鈕加攤開的那一張：量畫出來的兩塊（連 4 點絹圈），鈕旁邊空著的那一角不算
      const ks = ['keys-btn', 'keys-list'].map(id => document.getElementById(id)).filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { left: r.left - 4, top: r.top - 4, right: r.right + 4, bottom: r.bottom + 4 }; });
      const cbs = [...document.querySelectorAll('#copybook .cb')].map(e => e.getBoundingClientRect());
      const cs = getComputedStyle(document.querySelector('#pause .panel'));
      return { n: cbs.length, keys: ks.length > 0, hit: cbs.filter(c => ks.some(k => c.left < k.right && c.right > k.left && c.top < k.bottom && c.bottom > k.top)).length, frame: cs.borderImageSource === 'none' && parseFloat(cs.borderTopWidth) >= 8 && cs.borderTopColor === 'rgb(200, 205, 189)' && /^rgb\(200, 205, 189\) 0px 0px 0px 4px/.test(cs.boxShadow) };
    });
    if (!r.frame || !r.keys || r.n < 3 || r.hit) cbHit.push(w + 'x' + h + ' ' + JSON.stringify(r));
    // v0.13.22 字帖十格擺不下一排：每排差不到一格（不折成「九格加一格」），而且還是讓得開左下的按鍵說明
    const b = await t.p.evaluate(() => new Promise(res => {
      const g = ZHAN.game; g.run.learned = Object.keys(R.CHARS).slice(0, 12); g.foes.length = 0;
      setTimeout(() => {
        const box = document.getElementById('copybook'), cells = [...box.querySelectorAll('.cb')], rows = {};
        const ks = ['keys-btn', 'keys-list'].map(id => document.getElementById(id)).filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { left: r.left - 4, top: r.top - 4, right: r.right + 4, bottom: r.bottom + 4 }; });
        for (const c of cells) { const q = c.getBoundingClientRect(), y = Math.round(q.top); rows[y] = (rows[y] || 0) + 1; }
        const n = Object.values(rows);
        res({ n: cells.length, rows: n, ok: cells.length === 10 && (n.length === 1 || Math.max(...n) - Math.min(...n) <= 1), hit: cells.filter(c => { const q = c.getBoundingClientRect(); return ks.some(k => q.left < k.right && q.right > k.left && q.top < k.bottom && q.bottom > k.top); }).length });
      }, 400);
    }));
    if (!b.ok || b.hit) cbHit.push(w + 'x' + h + ' book ' + JSON.stringify(b));
    await t.ctx.close();
  }
  ok('v0.13.8／v0.13.22 panels wear the silk mount (8px silk border plus a 4px silk ring, no border-image); the copybook keeps clear of the key list at lower left, and ten cells that do not fit one row split into rows that differ by at most one (1280 and 1100 wide)', cbHit.length === 0, cbHit);
  // ---- v0.13.22 第一次墨不夠、命不多的小紙籤讓開命墨維那張籤：1920 寬（照墨條擺的話離籤邊只剩 4 點，兩圈 3 點的絹疊在一起）、手機橫拿（照墨條擺會蓋住下面的維條，v0.13.7 起就這樣） ----
  const tipHit = [];
  for (const [dev, q] of [[{ viewport: { width: 1920, height: 1080 } }, '?autostart=1&dim=2&diff=normal'], [pw.devices['iPhone 13 landscape'], '?autostart=1&dim=2&diff=normal&touch=1']]) {
    const t = await page8(dev, 'hant', q, MEETS8);   // v0.14.11 初見名籤碰巧擋在命墨維旁邊時，小紙籤照 v0.14.9 讓開它，量到的就不是它自己擺的地方（全跑時 158 點）
    await t.p.waitForTimeout(1200); await t.p.evaluate(() => { ZHAN.ui.closePanel(); ZHAN.game.introT = 0.01; }); await t.p.waitForTimeout(600);
    for (const kind of ['ink', 'hp']) {
      await t.p.evaluate((kind) => { const g = ZHAN.game; localStorage.setItem('xieyi.zhan.tips', '{}'); window.__meets8(); ZHAN.ui.state.meetSeen = null; ZHAN.ui.tagClear(); document.getElementById('slips').innerHTML = ''; if (kind === 'ink') { g.p.ink = 0; g.emit('toast', { s: '墨不足，「大」寫不成', k: 'red' }); } else g.p.hp = g.p.hpMax * 0.2; }, kind);
      await t.p.waitForTimeout(400);
      const r = await t.p.evaluate((kind) => {
        const s = document.querySelector('#slips .slip[data-tip="' + kind + '"]'); if (!s) return { kind, none: true };
        const q = s.getBoundingClientRect(), b = document.getElementById('bars').getBoundingClientRect(), sb = document.getElementById('strokebar').getBoundingClientRect();
        const over = (x) => q.left < x.right && q.right > x.left && q.top < x.bottom && q.bottom > x.top;
        return { kind, gap: Math.round(Math.max(q.left - b.right, b.left - q.right, q.top - b.bottom, b.top - q.bottom)), keys: over(sb) };
      }, kind);
      if (r.none || r.gap < 6 || r.gap >= 30 || r.keys) tipHit.push((dev.viewport && dev.viewport.width === 1920 ? '1920' : 'phone') + ' ' + JSON.stringify(r));
    }
    if (t.errs.length) tipHit.push(...t.errs.slice(0, 2));
    await t.ctx.close();
  }
  ok('v0.13.22 the first ink-short and low-HP slips sit beside the slip holding 命墨維 with room for both silk rings (6–30px), covering none of it nor the stroke keys, at 1920 wide and on a phone held sideways', tipHit.length === 0, tipHit);
  // ---- 手機橫拿的起始頁：四格都有存檔，五種文字都不用捲（裝不下就一層一層收）；v0.13.12 左欄字標與選單、右欄「新的一局」的卡一直攤開 ----
  const fit = [];
  for (const dev of ['iPhone 13 landscape', 'Pixel 9 landscape', 'iPhone 13 Mini landscape']) for (const lang of ['hant', 'hans', 'en', 'ja', 'vi']) {
    const t = await page8(devs8[dev], lang); await t.p.evaluate(SAVES8, true); await t.p.reload({ waitUntil: 'load' }); await t.p.waitForFunction(() => window.ZHAN && window.ZHAN.game); await t.p.waitForTimeout(1600);
    const r = await t.p.evaluate(() => {
      const pn = document.querySelector('#start .panel'), inView = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1; };
      const card = document.getElementById('st-card').getBoundingClientRect(), mk = document.querySelector('#start .title-head .mark'), tt = document.querySelector('#start .title-text').getBoundingClientRect();
      return { scroll: pn.scrollHeight - pn.clientHeight, keys: ['btn-new', 'st-live', 'btn-say'].every(id => inView(document.getElementById(id))) && [...document.querySelectorAll('#start .st-menu .st-item:not(.hidden)')].every(inView) && document.getElementById('btn-hand').classList.contains('hidden') && inView(document.querySelector('#start .langseg')) && inView(document.querySelector('#start-sound')),
        title: tt.right <= card.left + 1 && (getComputedStyle(mk).display === 'none' || mk.getBoundingClientRect().right <= card.left + 1), live: /1|一/.test(document.getElementById('st-live-body').textContent),
        fit: [...document.getElementById('start').classList].filter(c => /^fit/.test(c)).join('+') };
    });
    if (r.scroll > 1 || !r.keys || !r.title || !r.live) fit.push(dev + ' ' + lang + ' ' + JSON.stringify(r));
    await t.ctx.close();
  }
  ok('v0.13.8 phone landscape start page (four saves): fits without scrolling in 繁 简 English 日本語 Tiếng Việt on iPhone 13, Pixel 9 (756×308) and iPhone 13 mini; Begin, 續卷 with where slot 1 is up to, every menu item, the languages, the sound switch and 回饋 are on screen (觸控板寫字 stays hidden on a touch screen, v0.14); the title stays left of the card (v0.13.12)', fit.length === 0, fit);
  // ---- v0.14.2 手機橫拿：難度說明那一欄太窄（越南文、英文窄過 202 點，其他窄過 180 點）就把頁籤排到上面、說明用卡的全寬；換難度時頁籤不跳；
  //      卡不壓最下一行（文字、聲音）、蓋不到落筆；640 點寬以上不用捲（iPhone SE 第一代 568×320 都收了還裝不下：卡把最下一行推下去、面板捲）。直拿轉橫的 iPhone 13 也量 ----
  const dsk = [];
  for (const dev of ['iPhone SE landscape', 'Moto G4 landscape', 'iPhone SE (3rd gen) landscape', 'iPhone 13 Mini landscape', 'iPhone 13 landscape', 'Pixel 9 landscape', 'iPhone 13']) for (const lang of ['hant', 'en', 'vi']) {
    const t = await page8(devs8[dev], lang); await t.p.evaluate(SAVES8, true); await t.p.reload({ waitUntil: 'load' }); await t.p.waitForFunction(() => window.ZHAN && window.ZHAN.game); await t.p.waitForTimeout(900);
    const stacks = new Set(), tiny = dev === 'iPhone SE landscape';
    for (const k of ['story', 'easy', 'normal', 'hard']) {
      await t.p.evaluate((k) => document.querySelector('#start [data-diff="' + k + '"]').click(), k); await t.p.waitForTimeout(120);
      const r = await t.p.evaluate(() => {
        const st = document.getElementById('start'), pn = st.querySelector('.panel'), card = ROT.rect(document.getElementById('st-card')), foot = ROT.rect(st.querySelector('.footrow')), nb = ROT.rect(document.getElementById('btn-new'));
        const cover = Math.max(0, Math.min(nb.bottom, foot.bottom) - Math.max(nb.top, foot.top)) * Math.max(0, Math.min(nb.right, foot.right) - Math.max(nb.left, foot.left));
        return { desc: document.getElementById('diff-desc').clientWidth, stack: st.classList.contains('dstack'), over: Math.round(card.bottom - foot.top), cover: Math.round(cover), scroll: pn.scrollHeight - pn.clientHeight,
          phone: document.documentElement.classList.contains('st-phone'), fit: [...st.classList].filter(c => /^fit/.test(c)).join('+') };
      });
      stacks.add(r.stack);
      if (!r.phone || r.desc < (lang === 'vi' || lang === 'en' ? 202 : 180) || r.over > 1 || r.cover > 0 || (!tiny && r.scroll > 1)) dsk.push(dev + ' ' + lang + ' ' + k + ' ' + JSON.stringify(r));
    }
    if (stacks.size > 1) dsk.push(dev + ' ' + lang + ': the tabs moved when another difficulty was picked');
    const small = await t.p.evaluate(SMALL); if (small.length) dsk.push(dev + ' ' + lang + ' small: ' + small.slice(0, 3).join(' | '));
    if (t.errs.length) dsk.push(...t.errs.slice(0, 2));
    await t.ctx.close();
  }
  ok('v0.14.2 phone start page (held sideways, and an iPhone 13 held upright turned sideways): the difficulty description is never squeezed (Tiếng Việt and English at least 202 wide, others at least 180; when the tabs beside it leave less, they go above it and it takes the card’s width; picking another difficulty does not move them); the card never runs under the language and sound row nor covers 落筆; nothing scrolls from 640 wide up (a 568×320 iPhone SE: the card pushes the row down and the page scrolls instead); no text under 13 pt; 繁 English Tiếng Việt, four saves', dsk.length === 0, dsk);
  // ---- v0.14.3 外文說明的引號（使用者：「要，把外文說明的引號改成窄的」）：英文、越南文用 --ui 的字，彎引號 ‘ ’ “ ” 借本機的拉丁襯線字型（"Zhan Quotes"，只管 U+2018–201F），
  //      不再是思源宋體 TC 的一整個字寬；別的字一個都不換字型、行不變高（借來的字上下高固定成 1、0.25 em、行距 0）；中文照全形、日文照思源宋體 JP（本來就窄）、都不載它。這台機器有 Liberation Serif、DejaVu Serif（換了機器沒有，就照舊寬、這一條會失敗） ----
  {
    const OLDUI = '"Noto Serif TC", "Noto Serif CJK TC", "PingFang TC", "Microsoft JhengHei", "WenQuanYi Zen Hei", serif', qb = [], seen = {};
    for (const lang of ['hant', 'hans', 'en', 'ja', 'vi']) {
      const t = await page8({ viewport: { width: 1280, height: 720 } }, lang); await t.p.waitForTimeout(600);
      await t.p.evaluate(() => XFER.openSay(document.getElementById('btn-say'))); await t.p.waitForTimeout(500);
      const r = await t.p.evaluate(async (OLDUI) => {
        await document.fonts.ready;
        const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;white-space:pre;font:400 20px var(--ui)'; document.body.appendChild(box);
        const w = (s, wt, fam) => { box.style.fontWeight = wt; box.style.fontFamily = fam || 'var(--ui)'; box.textContent = s; return box.getBoundingClientRect(); };
        const plain = 'Đại Việt — Write the stroke. 1,5 giây (Đã lưu) 大字';   // 不放「…」：v0.14.4 起它也借拉丁字型（下一段量）
        for (const wt of [400, 700]) { w(plain + '‘’“”', wt); w(plain, wt, OLDUI); }
        await document.fonts.ready; await new Promise(r => setTimeout(r, 300));
        const em = {}; for (const wt of [400, 700]) em[wt] = ['‘', '’', '“', '”', 'a'].map(c => +(w(c, wt).width / 20).toFixed(2));
        const same = [400, 700].every(wt => Math.abs(w(plain, wt).width - w(plain, wt, OLDUI).width) < 0.01);
        const S = '“Write” it — don’t ‘lift’ the pen; “Đại” is not back yet.', line = w(S, 400).height - w(S, 400, OLDUI).height;   // 一行：不變高
        box.style.whiteSpace = 'normal'; box.style.width = '260px';
        const wrap = w(S, 400).height - w(S, 400, OLDUI).height;   // 折成幾行：只會少、不會多
        box.remove();
        const on = []; const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n; (n = tw.nextNode());) {
          const el = n.parentElement; if (!el || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
          const re = /[‘’“”]/g, fs = parseFloat(getComputedStyle(el).fontSize); let m;
          while ((m = re.exec(n.textContent))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + 1); const b = rg.getBoundingClientRect(); if (b.width) on.push(+(b.width / fs).toFixed(2)); }
        }
        const faces = [], caps = []; document.fonts.forEach(f => { if (f.family.replace(/"/g, '') === 'Zhan Quotes') { faces.push(f.status); caps.push([f.ascentOverride, f.descentOverride, f.lineGapOverride].join(' ')); } });
        XFER.close();
        return { lang: document.documentElement.lang, hans: document.documentElement.classList.contains('hans'), em, same, line: +line.toFixed(2), wrap: +wrap.toFixed(2), on, faces, caps };
      }, OLDUI);
      seen[lang] = { em: r.em[400].join(' ') + ' / ' + r.em[700].join(' '), onScreen: r.on.length, widest: r.on.length ? Math.max(...r.on) : 0, faces: r.faces.join(' ') };
      const latin = lang === 'en' || lang === 'vi', narrow = (e) => e[0] <= 0.45 && e[1] <= 0.45 && e[2] <= 0.6 && e[3] <= 0.6;
      if (latin && !(narrow(r.em[400]) && narrow(r.em[700]))) qb.push(lang + ': quotes still wide ' + JSON.stringify(r.em));
      if (latin && (!r.on.length || Math.max(...r.on) > 0.6)) qb.push(lang + ': quotes on screen ' + JSON.stringify(r.on));
      if (latin && !r.faces.includes('loaded')) qb.push(lang + ': "Zhan Quotes" never loaded ' + r.faces);
      if (r.caps.length !== 2 || r.caps.some(c => c !== '100% 25% 0%')) qb.push(lang + ': the quote font must fix its ascent, descent and line gap at 100% 25% 0% ' + JSON.stringify(r.caps));   // 借到比思源宋體高的字也不撐高 line-height: normal 的行
      if (!latin && r.faces.some(s => s !== 'unloaded')) qb.push(lang + ': "Zhan Quotes" was used ' + r.faces);
      if ((lang === 'hant' || lang === 'hans') && !(r.em[400].slice(0, 4).every(x => x >= 0.95) && r.em[700].slice(0, 4).every(x => x >= 0.95))) qb.push(lang + ': Chinese quotes are no longer full width ' + JSON.stringify(r.em));
      if (lang === 'ja' && !narrow(r.em[400])) qb.push('ja: quotes wide ' + JSON.stringify(r.em));
      if (lang === 'hans' && !r.hans) qb.push('hans: not simplified');
      if ((latin || lang === 'hant') && !r.same) qb.push(lang + ': a letter other than the quotes changed width');   // 简体、日文本來就是別的字型堆疊，不比
      if (latin && (Math.abs(r.line) > 0.5 || r.wrap > 0.5)) qb.push(lang + ': a line with quotes got taller (' + r.line + ') or wrapped into more lines (' + r.wrap + ')');
      if (t.errs.length) qb.push(...t.errs.slice(0, 2));
      await t.ctx.close();
    }
    ok('v0.14.3 quotes in English and Tiếng Việt are narrow: ‘ ’ under 0.45 em and “ ” under 0.6 em (they were 1 em, the width of a Chinese character, in Noto Serif TC), regular and bold, also every quote on the 回饋 panel; nothing else changes width, a line keeps its height (the quote font’s ascent, descent and line gap are fixed at 100% 25% 0%, below Noto Serif TC’s) and wraps into no more lines; 繁 简 keep full-width quotes and 日本語 keeps Noto Serif JP’s, neither loading the quote font; no page errors', qb.length === 0, qb.length ? qb.slice(0, 6) : seen);
  }
  // ---- v0.14.4 外文的省略號（使用者：「是的」——問的是英文、越南文的「…」要不要也改成跟句點一樣貼著基線）：霞鶩文楷一律、思源宋體 TC 跟在漢字後面時（越南文筆陣圖的「乃…」），
  //      照中文的慣例把三個點畫在字高中間（思源宋體 TC 跟在字母後面時本來就換成貼著基線、約 0.9 em 寬的西文寫法）；
  //      英文、越南文的 --ui 與 --font 最前面放 "Zhan Ellipsis"（只管 U+2026、借本機的拉丁襯線字型），不管前面是字母還是漢字，三個點都跟句點一樣高。每一處用哪一套字照 CDP 的 getPlatformFontsForNode，
  //      點多高拿那一套字在畫布上量：兩套字型 × 粗細 × 跟在字母、漢字後面，三維的章卡（介面字型）、一維第三段的橫幅（霞鶩文楷）、越南文筆陣圖那一句。中文、日文的「……」照置中、不載它；
  //      頁面上有「…」的外文字都排在它後面；行不變高、字不變寬；兩組外文字型堆疊就是中文那兩組前面加上借來的字；畫布不經過這一套，畫字的檔裡外文字串不准有「…」 ----
  {
    const LATIN = /^(Georgia|Times New Roman|Times|Noto Serif|Tinos|Liberation Serif|DejaVu Serif|FreeSerif)$/;   // CDP 報的是字型檔裡的名字
    const eb = [], seen = {}, base0 = {};
    const cdpOf = async (t) => { const c = await t.ctx.newCDPSession(t.p); await c.send('DOM.enable'); await c.send('CSS.enable'); return c; };
    // id 那個 span 裡只有一個「…」：哪一套字畫的、三個點的上緣與句點的上緣（em，拿那一套字在畫布上量）
    const dots = async (t, cdp, id) => {
      await t.p.evaluate(() => new Promise(r => { void document.body.offsetHeight; requestAnimationFrame(() => requestAnimationFrame(r)); }));
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 }), q = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#' + id });
      let f = { fonts: [] };
      for (let k = 0; k < 6 && q.nodeId && !f.fonts.length; k++) { if (k) await t.p.waitForTimeout(150); f = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: q.nodeId }); }
      const font = f.fonts.map(x => x.familyName).join(', ');
      const ink = LATIN.test(font) ? await t.p.evaluate(([id, fam]) => {
        const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(document.getElementById(id)).fontWeight + ' 100px "' + fam + '"';
        const e = c.measureText('…'), d = c.measureText('.'); return { top: +(e.actualBoundingBoxAscent / 100).toFixed(3), dot: +(d.actualBoundingBoxAscent / 100).toFixed(3) };
      }, [id, font]) : null;
      return { font, ink };
    };
    const onBase = (r) => LATIN.test(r.font) && r.ink && Math.abs(r.ink.top - r.ink.dot) <= 0.03;
    // 把 root 底下第一個含「…」的字（看得到的）包進 id 的 span
    const wrap = (t, rootSel, id) => t.p.evaluate(([rootSel, id]) => {
      const root = document.querySelector(rootSel), tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw.nextNode());) {
        if (!n.textContent.includes('…') || !n.parentElement.getClientRects().length) continue;
        const rest = n.splitText(n.textContent.indexOf('…')); rest.splitText(1);
        const s = document.createElement('span'); s.id = id; rest.parentNode.insertBefore(s, rest); s.appendChild(rest); return true;
      }
      return false;
    }, [rootSel, id]);
    for (const lang of ['hant', 'hans', 'en', 'ja', 'vi']) {
      const latin = lang === 'en' || lang === 'vi', t = await page8({ viewport: { width: 1280, height: 720 } }, lang); await t.p.waitForTimeout(600);
      const cdp = await cdpOf(t);
      const r = await t.p.evaluate(async () => {
        await document.fonts.ready;
        const b = document.createElement('div'); b.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none;white-space:pre';
        b.innerHTML = ['ui', 'font'].map(v => [400, 700].map(wt => '<div style="font:' + wt + ' 20px var(--' + v + ')">and then<span id="ell-' + v + '-' + wt + '">…</span> you, 乃<span id="ell-' + v + '-' + wt + '-h">…</span> tùy</div>').join('')).join('');
        document.body.appendChild(b);
        const root = getComputedStyle(document.documentElement), ui = root.getPropertyValue('--ui').trim(), font = root.getPropertyValue('--font').trim();
        // 同一行用改前的堆疊（拿掉借來的字）比：別的字一點不變寬、行不變高（行高 normal）；借來的「…」是 1 em，
        // 思源宋體 TC 在英文、越南文（lang 不是中文）裡跟在字母後面的是約 0.9 em 寬的西文寫法：每個「…」寬出不到 0.2 em
        const one = document.createElement('div'); one.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none;white-space:pre;font-size:20px'; document.body.appendChild(one);
        const old = (s) => s.replace(/"Zhan (Quotes|Ellipsis)",\s*/g, ''), S = 'Đang chuẩn bị tệp… and then… you', S0 = S.replace(/…/g, '');
        const hw = (fam, s) => { one.style.fontFamily = fam; one.textContent = s; const q = one.getBoundingClientRect(); return [q.width, q.height]; };
        for (const fam of [ui, old(ui), font, old(font)]) hw(fam, S);
        await document.fonts.ready; await new Promise(r => setTimeout(r, 300));
        const W = [ui, old(ui), font, old(font)].map(fam => [hw(fam, S), hw(fam, S0)[0]]);   // [[寬, 高], 拿掉「…」的寬]
        one.remove();
        const pair = (a, b) => [a, b].map(x => +x.toFixed(3));
        return { ui, font, dw: pair(W[0][1] - W[1][1], W[2][1] - W[3][1]), dh: pair(W[0][0][1] - W[1][0][1], W[2][0][1] - W[3][0][1]),
          de: pair(((W[0][0][0] - W[0][1]) - (W[1][0][0] - W[1][1])) / 40, ((W[2][0][0] - W[2][1]) - (W[3][0][0] - W[3][1])) / 40) };
      });
      if (lang === 'hant') { base0.ui = r.ui; base0.font = r.font; }
      const box = {}; for (const v of ['ui', 'font']) for (const wt of [400, 700]) for (const h of ['', '-h']) box[v + wt + h] = await dots(t, cdp, 'ell-' + v + '-' + wt + h);
      seen[lang] = Object.entries(box).map(([k, x]) => k + ':' + x.font + (x.ink ? ' ' + x.ink.top + '/' + x.ink.dot : '')).join(' · ') + ' · each … ' + r.de.join('/') + ' em wider';
      if (latin) {
        for (const [k, x] of Object.entries(box)) if (!onBase(x)) eb.push(lang + ' ' + k + ': … not on the baseline ' + JSON.stringify(x));
        if (r.ui !== '"Zhan Quotes", "Zhan Ellipsis", ' + base0.ui) eb.push(lang + ': --ui is not 繁’s with the borrowed fonts in front: ' + r.ui);
        if (r.font !== '"Zhan Ellipsis", ' + base0.font) eb.push(lang + ': --font is not 繁’s with "Zhan Ellipsis" in front: ' + r.font);
        if (r.dw.some(x => Math.abs(x) > 0.01) || r.dh.some(x => Math.abs(x) > 0.5) || r.de.some(x => x < -0.05 || x > 0.2)) eb.push(lang + ': a line with … changed: letters ' + r.dw + ' px, height ' + r.dh + ' px, each … ' + r.de + ' em');
        // 頁面上每一句有「…」的外文（先填好橫幅、存檔面板的說明、三維的章卡）：字型堆疊都是 "Zhan Ellipsis" 打頭（引號那組在前面也行）
        const fam = await t.p.evaluate((lang) => {
          const R = ZHAN.R; document.getElementById('banner-lore').textContent = R.LINE.arcs[2][lang === 'vi' ? 'loreVi' : 'loreEn'];
          document.getElementById('xfer-note').textContent = lang === 'vi' ? 'Đang chuẩn bị tệp…' : 'Preparing the file…';
          ZHAN.ui.showDimCard(3);
          const bad = [], tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n0 = 0;
          for (let n; (n = tw.nextNode());) {
            const el = n.parentElement; if (!n.textContent.includes('…') || !/[A-Za-zÀ-ỹ]/.test(n.textContent) || el.closest('.zh-only, .ja-only, script, style')) continue;
            n0++; const f = getComputedStyle(el).fontFamily; if (!/^("Zhan Quotes",\s*)?"Zhan Ellipsis"/.test(f)) bad.push((el.id || el.className) + ': ' + f.slice(0, 40));
          }
          return { n: n0, bad };
        }, lang);
        if (fam.n < (lang === 'vi' ? 5 : 3) || fam.bad.length) eb.push(lang + ': ' + fam.n + ' lines with …, not led by "Zhan Ellipsis": ' + JSON.stringify(fam.bad));
        // 三維的章卡（真的那一張；裝不下分頁就翻到那一頁）
        let found = false;
        for (let k = 0; k < 6 && !(found = await wrap(t, '#dimcard-body', 'ell-card')); k++) { await t.p.evaluate(() => { const b = document.getElementById('dimcard-next'); if (b && !b.classList.contains('hidden')) b.click(); }); await t.p.waitForTimeout(200); }
        const card = found ? await dots(t, cdp, 'ell-card') : null;
        if (!card || !onBase(card)) eb.push(lang + ' 3D card: ' + JSON.stringify(card));
        await t.p.evaluate(() => ZHAN.ui.closePanel());
        if (lang === 'vi') {   // 筆陣圖裡十三筆以外的那一句
          await t.p.evaluate(() => document.getElementById('btn-help').click()); await t.p.waitForTimeout(400);
          const help = (await wrap(t, '#help .vi-only', 'ell-help')) ? await dots(t, cdp, 'ell-help') : null;
          if (!help || !onBase(help)) eb.push('vi help: ' + JSON.stringify(help));
        }
        const faces = await t.p.evaluate(() => { const o = []; document.fonts.forEach(f => { if (f.family.replace(/"/g, '') === 'Zhan Ellipsis') o.push(f.status + ' ' + [f.ascentOverride, f.descentOverride, f.lineGapOverride].join(' ')); }); return o; });
        if (faces.length !== 2 || !faces.some(s => s.startsWith('loaded')) || faces.some(s => !s.endsWith('100% 25% 0%'))) eb.push(lang + ': "Zhan Ellipsis" faces ' + JSON.stringify(faces));
      } else {
        for (const [k, x] of Object.entries(box)) if (!x.font || LATIN.test(x.font)) eb.push(lang + ' ' + k + ': … should stay in a Chinese or Japanese font ' + JSON.stringify(x));
        if (/Zhan Ellipsis/.test(r.ui + r.font)) eb.push(lang + ': uses "Zhan Ellipsis"');
        if (lang === 'hant' && (r.dw.some(x => x) || r.dh.some(x => x) || r.de.some(x => x))) eb.push('hant: control line changed ' + r.dw + ' ' + r.dh + ' ' + r.de);
        const st = await t.p.evaluate(() => { const o = []; document.fonts.forEach(f => { if (f.family.replace(/"/g, '') === 'Zhan Ellipsis') o.push(f.status); }); return o; });
        if (st.some(s => s !== 'unloaded')) eb.push(lang + ': "Zhan Ellipsis" was loaded ' + st);
      }
      if (t.errs.length) eb.push(...t.errs.slice(0, 2));
      await t.ctx.close();
    }
    // 一維第三段開打時的橫幅（霞鶩文楷）：真的跳到那一段、等它出來
    for (const lang of ['en', 'vi']) {
      const t = await page8({ viewport: { width: 1280, height: 720 } }, lang, '?autostart=1&dim=1&page=2&diff=normal'), cdp = await cdpOf(t);
      let found = false; for (let k = 0; k < 30 && !(found = await wrap(t, '#banner-lore', 'ell-banner')); k++) await t.p.waitForTimeout(100);
      const ban = found ? await dots(t, cdp, 'ell-banner') : null;
      if (!ban || !onBase(ban)) eb.push(lang + ' banner: ' + JSON.stringify(ban)); else seen[lang + ' banner'] = ban.font + ' ' + ban.ink.top + '/' + ban.ink.dot;
      if (t.errs.length) eb.push(...t.errs.slice(0, 2));
      await t.ctx.close();
    }
    // 畫布上的字不經過這一套：畫字的檔（render、look、vivid、attract）裡帶拉丁字母的字串不准有「…」；飄字的英文、越南文也不准
    const dir = new URL('../src/', import.meta.url);
    for (const f of ['render.js', 'look.js', 'vivid.js', 'attract.js']) fs.readFileSync(new URL(f, dir), 'utf8').split('\n').forEach((ln, i) => {
      let q = null, cur = '';
      for (let j = 0; j < ln.length; j++) {
        const c = ln[j];
        if (q) { cur += c; if (c === '\\') { cur += ln[++j] || ''; continue; } if (c === q) { if (cur.includes('…') && /[A-Za-zÀ-ỹ]/.test(cur)) eb.push(f + ':' + (i + 1) + ' canvas string with …: ' + cur.slice(0, 60)); q = null; } continue; }
        if (c === '/' && ln[j + 1] === '/') break;
        if (c === "'" || c === '"' || c === '`') { q = c; cur = c; }
      }
    });
    fs.readFileSync(new URL('en.js', dir), 'utf8').split('\n').forEach((ln, i) => { if (/^\s*(en|vi): \{ '正'/.test(ln) && ln.includes('…')) eb.push('en.js:' + (i + 1) + ' a floating word (drawn on the canvas) has …'); });
    ok('v0.14.4 the ellipsis in English and Tiếng Việt sits on the baseline like a period: “…” is drawn by a borrowed Latin serif ("Zhan Ellipsis", only U+2026) in both the interface font and 霞鶩文楷, regular and bold, after a letter or a Han character, on the real 3D chapter card, the third Line stretch’s banner and the 越南文 筆陣圖 (霞鶩文楷 always, and Noto Serif TC after a Han character such as 乃…, put its dots mid-height, 0.32–0.44 em up; after a letter Noto Serif TC already drew a 0.9 em Western one on the baseline); every foreign line with … is led by it; no other letter changes width and no line changes height (each … in the interface font is under 0.2 em wider: the borrowed one is 1 em); both foreign font stacks are 繁’s with the borrowed fonts in front; 繁 简 日本語 keep their centred “……” and never load it; no … in Latin strings drawn on the canvas; no page errors', eb.length === 0, eb.length ? eb.slice(0, 6) : seen);
  }
  // ---- v0.14.5 開場的橫幅墊一張紙籤、擺到不壓介面的地方（使用者：「要的」——問的是給橫幅墊一張跟其他介面一樣的紙籤，並讓小紙籤和右上那排鈕避開它）：
  //      原本只是浮在畫面上的字（字影），零維、一維與轉場時底下是深色毛氈，對比只有 1.0–1.9 : 1；擺在正中 42% 高，英文一維壓到右上那排鈕、
  //      「這一關的新字」那張小紙籤壓到標題，三四維壓到人，手機上英文第四章的標題兩頭跑出畫面。
  //      量：電腦 1280×720 × 繁英越、iPhone 13 橫拿 × 繁英 × 一維第一與第三段、二維正面、三維第一與第三胞、四維入、升維（一到二）、三維換胞：
  //      自己的紙籤底（不透明九成以上）、三行字對紙籤的對比（底下是黑的最壞情形）不低於 4.5、字不小於 13 點、字不出紙籤、整張在畫面裡；
  //      不壓到命墨維、筆列、右上那一欄、塗的命條、按鍵說明、印、筆跡欄與字帖、搖桿、筆盤；看得到的小紙籤、正上方的提示不壓到它；
  //      開場的兩行接起來就是原本那一行（卷 · 章 · 關）；電腦上不蓋住人（三維開場鏡頭還在往身後收，人在畫面上往下走，要跟著重量）；
  //      出來以後不再跳（乾與第四章的歸：第一陣在淡出時才出來、塗的命條長過來，淡快一點收掉）。
  //      手機上指著人、指著鈕的小紙籤擺不開就先收著（指著鈕的每幀重擺、先藏），橫幅淡掉以後才出來 ----
  {
    const eb = [], seen = {};
    const CHECK = (o) => {
      const W = innerWidth, H = innerHeight, err = [];
      const box = (el) => { if (!el || el.classList.contains('hidden') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return null; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
      const ov = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      const ban = document.getElementById('banner'), bb = box(ban);
      if (!bb) return { err: ['banner not shown'] };
      const bg = getComputedStyle(ban).backgroundColor.match(/[\d.]+/g).map(Number), a = bg.length > 3 ? bg[3] : 1, back = bg.slice(0, 3).map(v => v * a);
      if (a < 0.9) err.push('slip alpha ' + a);
      const out = {};
      for (const id of ['banner-kick', 'banner-title', 'banner-lore']) {
        const el = document.getElementById(id); if (el.classList.contains('hidden') || !el.textContent) continue;
        const c = getComputedStyle(el).color.match(/[\d.]+/g).map(Number).slice(0, 3), x = lum(c), y = lum(back), cr = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), fs = parseFloat(getComputedStyle(el).fontSize);
        if (cr < 4.5) err.push(id + ' contrast ' + cr.toFixed(2)); if (fs < 12.95) err.push(id + ' ' + fs + 'px');
        const rg = document.createRange(); rg.selectNodeContents(el); for (const r of rg.getClientRects()) if (r.width > 1 && (r.left < bb.l - 0.5 || r.right > bb.r + 0.5)) { err.push(id + ' text out of the slip'); break; }
        out[id.slice(7)] = +cr.toFixed(1) + '@' + fs;
      }
      if (bb.l < 0 || bb.t < 0 || bb.r > W || bb.b > H) err.push('off screen ' + [bb.l, bb.t, bb.r, bb.b].map(Math.round));
      // 右上那一欄分開量狀態框與那排鈕（整欄的外框框進了鈕底下、狀態框旁邊那一塊空的）
      for (const el of ['bars', 'strokebar', 'status', 'bossbar', 'coach', 'prologue', 'keys', 'seal', 'brush', 'copybook', 'tleft', 'tdash'].map(id => document.getElementById(id)).concat(document.querySelector('#topright .hudbtns'))) { const q = box(el); if (q && ov(bb, q) > 0) err.push('over ' + (el.id ? '#' + el.id : '.hudbtns') + ' ' + Math.round(ov(bb, q))); }
      for (const d of document.querySelectorAll('#slips .slip, #toasts .toast')) { const q = box(d); if (q && ov(bb, q) > 0) err.push('under ' + d.className + ' ' + d.textContent.slice(0, 16)); }
      if (o.you) { const y = ZHAN.render.you, cv = document.getElementById('world').getBoundingClientRect(); if (y && ov(bb, { l: cv.left + y[0] - y[2], t: cv.top + y[1] - y[2], r: cv.left + y[0] + y[2], b: cv.top + y[1] + y[2] }) > 0) err.push('over the player'); }
      if (o.start) { const g = ZHAN.game, k = document.getElementById('banner-kick').textContent, t = document.getElementById('banner-title').textContent, w = ZHAN.ui.where(g.run.loop, g.dim, g.run.page); if (k + ' · ' + t !== w) err.push('kick+title «' + k + ' · ' + t + '» ≠ «' + w + '»'); }
      return { err, out, box: [bb.l, bb.t, bb.r, bb.b].map(Math.round).join(',') };
    };
    const SHIFT = (act) => { const g = ZHAN.game; document.getElementById('banner').classList.add('hidden'); ZHAN.ui.closePanel(); if (act === 'dim') { g.state = 'ascend'; g.ascendGo(); } else g.levelShift(act, act === 'cell' ? 3 : 1); };
    const FREEZE = () => { const b = document.getElementById('banner'); for (const a of b.getAnimations()) { a.pause(); a.currentTime = 800; } };   // v0.14.6 起淡完才收（a.finished），停住動畫就一直亮著
    const SC = [['1d-p0', 'dim=1&page=0'], ['1d-p2', 'dim=1&page=2'], ['2d-p0', 'dim=2&page=0'], ['3d-p0', 'dim=3&page=0'], ['3d-p2', 'dim=3&page=2'], ['4d-p0', 'dim=4&page=0'], ['sh-dim12', 'dim=1&page=2', 'dim'], ['sh-cell', 'dim=3&page=2', 'cell']];
    for (const [dk, opts, langs, sc] of [['desk', { viewport: { width: 1280, height: 720 } }, ['hant', 'en', 'vi'], SC], ['phone', devs8['iPhone 13 landscape'], ['hant', 'en'], SC.filter(x => /1d-p2|2d-p0|3d-p2|4d-p0|sh-cell/.test(x[0]))]]) for (const lang of langs) {
      const t = await page8(opts, lang, '?autostart=1&diff=normal&dim=1&page=0');
      for (const [name, q, act] of sc) {
        await t.p.goto(base + '?autostart=1&diff=normal&' + q, { waitUntil: 'load' }); await t.p.waitForFunction(() => window.ZHAN && ZHAN.game && ZHAN.game.p, null, { timeout: 15000 });
        if (act) { await t.p.waitForTimeout(400); await t.p.evaluate(SHIFT, act); }
        const shown = await t.p.waitForFunction(() => { const b = document.getElementById('banner').classList; return !b.contains('hidden') && !b.contains('settle'); }, null, { timeout: 8000 }).then(() => true, () => false);
        if (!shown) { eb.push(dk + ' ' + lang + ' ' + name + ' banner never shown'); continue; }
        await t.p.evaluate(FREEZE); await t.p.waitForTimeout(act ? 700 : 600);
        const r = await t.p.evaluate(CHECK, { start: !act, you: dk === 'desk' && !act });
        if (r.err.length) eb.push(dk + ' ' + lang + ' ' + name + ' [' + r.box + '] ' + r.err.join('; ')); else seen[dk + ' ' + lang + ' ' + name] = r.box + ' ' + JSON.stringify(r.out);
      }
      if (dk === 'desk') {   // 出來以後不再跳：乾（塗）與第四章的歸，第一陣在橫幅淡出時才出來、塗的命條長到它那裡——淡快一點收掉，不跳到別處
        await t.p.addInitScript(() => { window.__banMv = []; window.__banDone = false; window.__banRate = 0; const hook = () => { const bn = document.getElementById('banner'); if (!bn) return setTimeout(hook, 20); let was = false, last = ''; new MutationObserver(() => { const c = bn.classList, on = !c.contains('hidden') && !c.contains('settle'); if (on && !was) { last = bn.style.left + ',' + bn.style.top; const a = bn.getAnimations()[0]; if (a) a.finished.then(() => { window.__banRate = a.playbackRate; }, () => {}); } if (was && !on) window.__banDone = true; was = on; if (!on) return; const pos = bn.style.left + ',' + bn.style.top; if (pos !== last) { window.__banMv.push(last + ' → ' + pos); last = pos; } }).observe(bn, { attributes: true, attributeFilter: ['class', 'style'] }); }; hook(); });
        for (const q of ['dim=3&page=7', 'dim=4&page=2']) {
          await t.p.goto(base + '?autostart=1&diff=normal&' + q, { waitUntil: 'load' });
          const done = await t.p.waitForFunction(() => window.__banDone, null, { timeout: 8000 }).then(() => true, () => false);
          const [mv, rate, boss] = await t.p.evaluate(() => [window.__banMv, window.__banRate, !!(window.ZHAN && ZHAN.game.boss)]);
          if (!done) eb.push('desk ' + lang + ' ' + q + ' banner never came and went');
          else if (mv.length) eb.push('desk ' + lang + ' ' + q + ' banner jumped after it was shown: ' + mv.join(', '));
          else seen['desk ' + lang + ' ' + q + ' stays'] = 'fade ×' + rate + (boss ? ' · 塗 up' : '');
        }
      }
      if (dk === 'phone') {   // 手機上擺不開的小紙籤：橫幅亮著時不壓它，淡掉以後出來
        await t.p.goto(base + '?autostart=1&diff=normal&dim=2&page=0', { waitUntil: 'load' }); await t.p.waitForFunction(() => window.ZHAN && ZHAN.game && ZHAN.game.p && !document.getElementById('banner').classList.contains('hidden') && !document.getElementById('banner').classList.contains('settle'), null, { timeout: 15000 });
        await t.p.waitForTimeout(100);
        await t.p.evaluate(() => { ZHAN.ui.slip('v0.14.5 smoke · you', 'you', 'smoke-you'); ZHAN.ui.slip('v0.14.5 smoke · btn', document.getElementById('btn-chars'), 'smoke-btn'); });
        const r1 = [];
        for (let k = 0; k < 6; k++) { await t.p.waitForTimeout(150); r1.push(await t.p.evaluate(CHECK, {})); }
        const bad = r1.filter(r => r.err.length);
        if (bad.length) eb.push('phone ' + lang + ' slips while the banner is up: ' + bad[0].err.join('; '));
        const back = await t.p.waitForFunction(() => { const v = (id) => { const d = document.querySelector('#slips [data-tip="' + id + '"]'); return d && getComputedStyle(d).visibility !== 'hidden' && d.getBoundingClientRect().width > 0; }; return document.getElementById('banner').classList.contains('hidden') && v('smoke-you') && v('smoke-btn'); }, null, { timeout: 4000 }).then(() => true, () => false);
        if (!back) eb.push('phone ' + lang + ' the slips held back by the banner never came out');
      }
      if (t.errs.length) eb.push(dk + ' ' + lang + ' ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    ok('v0.14.5 the opening banner sits on a paper slip like the rest of the HUD and out of its way: its own slip ground (≥ 90 % opaque), kick, title and lore at ≥ 4.5 : 1 on it even over black (was 1.0–1.9 : 1 on the felt) and ≥ 13 px, text inside the slip, wholly on screen; it covers no HUD piece (bars, stroke row, status box, top-right buttons, boss bar, coach, prologue, keys, seal, brush row, copybook, joystick, dial) and no visible small slip or top toast covers it; kick + “ · ” + title is the old one-line where(); on the desktop it never covers the player, re-measured while the 3D camera settles, and once shown it never jumps (乾 and 4D 歸, where the boss bar grows in while it fades: it fades faster instead); on the phone a slip that cannot fit beside it waits and comes out after it fades — desktop 1280×720 繁 English Tiếng Việt and iPhone 13 landscape 繁 English, Line stretches 1 and 3, the plane’s front, cells 1 and 3, 4D 入, ascending 1→2 and a cell change; no page errors', eb.length === 0, eb.length ? eb.slice(0, 8) : seen);
  }
  // ---- v0.14.6 轉場的橫幅亮到轉場結束、手機上蓋到人就收小（使用者：「要的」——問的是讓轉場的橫幅亮到轉場結束，
  //      手機上橫幅會蓋到人時把大字從 30 點收到 22 點、擺到人上面）：
  //      轉場的橫幅原本是 CSS 的 1.6 息動畫，轉場 1.8–7.0 息（莫比烏斯環 5.8、摺成正方體 7.0），大半的轉場裡早就淡掉了；
  //      現在照轉場走了多久放（遊戲每幀最多算 0.05 息，手機掉幀時轉場比牆上的鐘慢）：快走完還亮著、走完就收，遊戲半速時也一樣；開場的照舊 1.6 息。
  //      手機（iPhone 13 橫拿 × 繁英越 × 一維第一段、二維正面、三維第三胞、四維入）：字都不小於 13 點、出來以後大小不變；
  //      收了就有用（讓開了人、或少蓋人一半以上：不會字縮了還整個蓋著）；繁體四種都不蓋人（v0.14.5 二維正面、四維入整個蓋住）；一維第三段照原樣（30 點）就放得下，不收 ----
  {
    const eb = [], seen = {};
    {   // 電腦：轉場的亮到最後、開場的照舊
      const t = await page8({ viewport: { width: 1280, height: 720 } }, 'hant', '?autostart=1&diff=normal&dim=2&page=1');
      await t.p.waitForFunction(() => window.ZHAN && ZHAN.game && ZHAN.game.p, null, { timeout: 15000 }); await t.p.waitForTimeout(400);
      const OP = () => { const b = document.getElementById('banner'), g = ZHAN.game; return { hid: b.classList.contains('hidden'), set: b.classList.contains('settle'), op: +getComputedStyle(b).opacity, st: g.state, t: g.shift ? g.shift.t : 0, T: g.shift ? g.shift.T : 0, ti: document.getElementById('banner-title').textContent }; };
      for (const [kind, slow] of [['mobius', 1], ['arc', 0.5]]) {
        if (kind === 'arc') { await t.p.goto(base + '?autostart=1&diff=normal&dim=1&page=0', { waitUntil: 'load' }); await t.p.waitForFunction(() => window.ZHAN && ZHAN.game && ZHAN.game.p, null, { timeout: 15000 }); await t.p.waitForTimeout(400); }
        const ti = await t.p.evaluate(([kind, slow]) => {
          const g = ZHAN.game; document.getElementById('banner').classList.add('hidden'); ZHAN.ui.closePanel();
          if (slow !== 1) { const u = g.update.bind(g); g.update = (dt) => u(g.state === 'shift' ? dt * slow : dt); }   // 遊戲半速（像手機掉幀）
          g.levelShift(kind, kind === 'mobius' ? 2 : 1); return g.shift.T;
        }, [kind, slow]);
        // 轉場剩 0.5 息時還亮著（原本 1.6 息就淡完了：莫比烏斯環剩 4.2 息、半速的一維剩 2 息）
        await t.p.waitForFunction(() => { const g = ZHAN.game; return g.state !== 'shift' || g.shift.t >= g.shift.T - 0.5; }, null, { timeout: 20000, polling: 16 });
        const late = await t.p.evaluate(OP);
        if (late.st !== 'shift' || late.hid || late.set || late.op < 0.95) eb.push(kind + ' ×' + slow + ' at T−0.5: ' + JSON.stringify(late));
        // 走完：轉場的橫幅收了（換成這一關的開場橫幅也算）
        await t.p.waitForFunction(() => ZHAN.game.state !== 'shift', null, { timeout: 20000, polling: 16 });
        const end = await t.p.evaluate(OP);
        if (end.ti === late.ti && !end.hid && end.op > 0.1 && !(kind === 'arc')) eb.push(kind + ' ×' + slow + ' still up after the shift: ' + JSON.stringify(end));
        if (kind === 'arc') { const r = await t.p.evaluate(() => { const b = document.getElementById('banner'); return { kick: document.getElementById('banner-kick').textContent, op: +getComputedStyle(b).opacity }; }); if (/線捲起來|The Line Curls/.test(r.kick) && r.op > 0.1) eb.push('arc ×' + slow + ' the shift banner outlived the shift: ' + JSON.stringify(r)); }
        seen[kind + ' ×' + slow] = 'T ' + ti + ' · at T−0.5 op ' + late.op.toFixed(2) + ' · after: ' + (end.hid ? 'hidden' : end.ti + ' ' + end.op.toFixed(2));
      }
      // 開場的照舊：1.6 息淡完、收掉
      await t.p.goto(base + '?autostart=1&diff=normal&dim=2&page=0', { waitUntil: 'load' });
      await t.p.waitForFunction(() => { const c = document.getElementById('banner').classList; return window.ZHAN && !c.contains('hidden') && !c.contains('settle'); }, null, { timeout: 15000 });
      const t0 = Date.now(); await t.p.waitForTimeout(900); const mid = await t.p.evaluate(OP);
      const gone = await t.p.waitForFunction(() => document.getElementById('banner').classList.contains('hidden'), null, { timeout: 4000, polling: 16 }).then(() => Date.now() - t0, () => -1);
      if (mid.op < 0.95 || gone < 0 || gone > 2000) eb.push('opening banner: at 0.9 s op ' + mid.op + ', hidden after ' + gone + ' ms');
      seen['opening'] = 'op ' + mid.op.toFixed(2) + ' at 0.9 s, hidden ' + gone + ' ms after it showed';
      if (t.errs.length) eb.push('desk ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    for (const lang of ['hant', 'en', 'vi']) {   // 手機：收小
      const t = await page8(devs8['iPhone 13 landscape'], lang, '?autostart=1&diff=normal&dim=1&page=0');
      for (const q of ['dim=1&page=0', 'dim=1&page=2', 'dim=2&page=0', 'dim=3&page=2', 'dim=4&page=0']) {
        await t.p.goto(base + '?autostart=1&diff=normal&' + q, { waitUntil: 'load' });
        const ok1 = await t.p.waitForFunction(() => { const c = document.getElementById('banner').classList; return window.ZHAN && !c.contains('hidden') && !c.contains('settle'); }, null, { timeout: 15000 }).then(() => true, () => false);
        if (!ok1) { eb.push('phone ' + lang + ' ' + q + ' banner never shown'); continue; }
        const sizes = new Set();
        for (let k = 0; k < 5; k++) { sizes.add(await t.p.evaluate(() => { const r = document.getElementById('banner').getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); })); await t.p.waitForTimeout(90); }
        await t.p.evaluate(() => { for (const a of document.getElementById('banner').getAnimations()) { a.pause(); a.currentTime = 800; } });
        const r = await t.p.evaluate(() => {
          const $ = (id) => document.getElementById(id), b = $('banner').getBoundingClientRect(), y = ZHAN.render.you, cv = $('world').getBoundingClientRect();
          const fs = (id) => parseFloat(getComputedStyle($(id)).fontSize);
          const you = y ? { l: cv.left + y[0] - y[2], t: cv.top + y[1] - y[2], r: cv.left + y[0] + y[2], b: cv.top + y[1] + y[2] } : null;
          const ov = you ? Math.max(0, Math.min(b.right, you.r) - Math.max(b.left, you.l)) * Math.max(0, Math.min(b.bottom, you.b) - Math.max(b.top, you.t)) : 0;
          return { lv: ZHAN.ui.state.banTight, cover: you ? ov / ((you.r - you.l) * (you.b - you.t)) : 0, kick: fs('banner-kick'), title: fs('banner-title'), lore: fs('banner-lore') };
        });
        const tag = 'phone ' + lang + ' ' + q.replace('dim=', 'd').replace('&page=', 'p');
        if (Math.min(r.kick, r.title, r.lore) < 12.95) eb.push(tag + ' text below 13 px ' + JSON.stringify(r));
        if (sizes.size > 1) eb.push(tag + ' resized after it was shown: ' + [...sizes].join(' → '));
        if (r.lv > 0 && r.cover > 0.5) eb.push(tag + ' shrank to level ' + r.lv + ' and still covers ' + Math.round(r.cover * 100) + '% of the player');   // 收一級至少要少蓋人一半
        if (lang === 'hant' && r.cover > 0.1) eb.push(tag + ' covers ' + Math.round(r.cover * 100) + '% of the player');
        if (lang === 'hant' && q === 'dim=1&page=2' && r.lv !== 0) eb.push(tag + ' shrank although the full size fits (level ' + r.lv + ')');
        if (lang === 'hant' && (q === 'dim=2&page=0' || q === 'dim=4&page=0') && r.lv === 0) eb.push(tag + ' did not shrink (it covers the player at full size)');
        seen[tag] = 'lv' + r.lv + ' ' + r.title + '/' + r.lore + 'px · covers ' + Math.round(r.cover * 100) + '%';
      }
      if (t.errs.length) eb.push('phone ' + lang + ' ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    ok('v0.14.6 a transition banner stays up until the transition ends and the phone banner shrinks to clear the player: the Möbius strip (5.8 s) and a Line stretch at half game speed (as on a phone dropping frames) are still fully up 0.5 s before the end and gone once it ends (they faded at 1.6 s before); the opening banner still fades within 1.6 s; on iPhone 13 landscape (繁 English Tiếng Việt, Line 1 and 3, the plane’s front, cell 3, 4D 入) every line stays ≥ 13 px, the banner never resizes once shown, it only shrinks (title 30 → 22 px, then the sentence 14 → 13 px) when that clears the player or uncovers at least half of it, 繁 never covers the player (it covered the front and 4D 入 whole), and the Line’s third stretch keeps its full size; no page errors', eb.length === 0, eb.length ? eb.slice(0, 8) : seen);
  }
  // ---- v0.14.7 手機上轉場的橫幅出來 1.6 息後收起說明、收小以後還蓋著人的開場拿掉說明（使用者：「12都要」——問的是：
  //      一、手機上轉場的橫幅，要不要在出來約 1.6 息後收起說明那一句、只留上面兩行，把底下的動畫讓出來；
  //      二、手機上收小以後還蓋著人的開場，要不要乾脆把說明那一句拿掉）：
  //      iPhone 13 橫拿 × 繁 英：三維升四維（3.6 息）與進莫比烏斯環（5.8 息）出來 1 息時說明還在、2.3 息時收起來了（.fold、說明沒有高），
  //      上緣、左右、寬都不動，只矮了說明那麼多；小字大字還在、不小於 13 點；剩 0.5 息時還全亮；
  //      收了也亮不到半息就淡的不收（一維換段 1.8 息、換胞 2.2 息）；收過以後下一個轉場的說明放回來；少動時一下就收；
  //      電腦 1280×720 與平板（iPad Mini 橫拿）不收；第一代 iPhone SE 越南文三維升四維（出來時高 302 點、壓著介面）收的時候一路滑到不壓介面的地方、
  //      滑完不再動；開場：iPhone 13 英文二維正面、越南文四維入收到第三級——說明拿掉、大字 22 點（長的照寬縮到 20 點）、不蓋人、不壓介面、
  //      出來以後大小不變；繁體二維正面收到第一、二級就放得下，說明照舊；iPad Mini 英文二維正面照原樣 ----
  {
    const eb = [], seen = {}, r1 = (v) => Math.round(v);
    const ST = () => {
      const $ = (id) => document.getElementById(id), b = $('banner'), g = ZHAN.game, r = b.getBoundingClientRect(), fs = (id) => parseFloat(getComputedStyle($(id)).fontSize), hh = (id) => $(id).getBoundingClientRect().height;
      const box = (el) => { if (!el || el.classList.contains('hidden') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return null; const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0 ? q : null; };
      const ov = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top));
      let hd = 0; for (const el of ['bars', 'strokebar', 'status', 'bossbar', 'coach', 'prologue', 'keys', 'seal', 'brush', 'copybook', 'tleft', 'tdash'].map(id => $(id)).concat(document.querySelector('#topright .hudbtns'))) { const q = box(el); if (q) hd += ov(r, q); }
      return { t: g.shift ? g.shift.t : -1, T: g.shift ? g.shift.T : 0, st: g.state, hid: b.classList.contains('hidden'), set: b.classList.contains('settle'), fold: b.classList.contains('fold'), op: +getComputedStyle(b).opacity,
        top: r.top, l: r.left, w: r.width, h: r.height, lore: hh('banner-lore'), kickH: hh('banner-kick'), titleH: hh('banner-title'), kick: fs('banner-kick'), title: fs('banner-title'), lv: ZHAN.ui.state.banTight, hd };
    };
    const go = async (p, q, how) => {   // 開到那一關，收掉開場的橫幅，開轉場；回傳轉場多長
      await p.goto(base + '?autostart=1&diff=normal&' + q, { waitUntil: 'load' });
      await p.waitForFunction(() => window.ZHAN && ZHAN.game && ZHAN.game.p, null, { timeout: 15000 }); await p.waitForTimeout(400);
      return p.evaluate((how) => { const g = ZHAN.game; document.getElementById('banner').classList.add('hidden'); ZHAN.ui.closePanel(); if (how === 'dim') { g.boss = null; g.state = 'ascend'; g.ascendGo(); } else g.levelShift(how[0], how[1]); return g.shift.T; }, how);
    };
    const at = (p, x) => p.waitForFunction((x) => { const g = ZHAN.game; return g.state !== 'shift' || g.shift.t >= x; }, x, { timeout: 20000, polling: 16 }).then(() => p.evaluate(ST));
    for (const lang of ['hant', 'en']) {   // 手機：轉場的收起說明
      const t = await page8(devs8['iPhone 13 landscape'], lang, '?autostart=1&diff=normal&dim=1&page=0');
      for (const [k, q, how] of [['dim34', 'dim=3&page=7', 'dim'], ['mobius', 'dim=2&page=1', ['mobius', 2]]]) {
        const T = await go(t.p, q, how), a = await at(t.p, 1.0), b = await at(t.p, 2.3), c = await at(t.p, T - 0.5), tag = 'phone ' + lang + ' ' + k;
        if (a.st !== 'shift' || a.hid || a.set || a.fold || a.lore < 10) eb.push(tag + ' at 1 s: ' + JSON.stringify(a));
        if (b.st !== 'shift' || !b.fold || b.lore > 0.5) eb.push(tag + ' not folded at 2.3 s: ' + JSON.stringify(b));
        if (Math.abs(b.top - a.top) > 1 || Math.abs(b.l - a.l) > 1 || Math.abs(b.w - a.w) > 1) eb.push(tag + ' moved when folding: ' + JSON.stringify([a, b]));
        if (Math.abs(b.h - (a.h - a.lore - 2)) > 2) eb.push(tag + ' the fold took out ' + r1(a.h - b.h) + ' px, the sentence is ' + r1(a.lore) + ' + 2');
        if ((a.kickH > 0 && b.kickH < 5) || b.titleH < 10 || Math.min(b.kick, b.title) < 12.95) eb.push(tag + ' kick or title lost after the fold: ' + JSON.stringify(b));   // 翻到紙背、莫比烏斯環沒有小字那一行
        if (c.st !== 'shift' || c.hid || c.op < 0.95 || !c.fold) eb.push(tag + ' at T−0.5: ' + JSON.stringify(c));
        seen[tag] = 'h ' + r1(a.h) + ' → ' + r1(b.h) + ' (sentence ' + r1(a.lore) + ' → ' + r1(b.lore) + '), top ' + r1(a.top) + ' → ' + r1(b.top) + ', op ' + c.op.toFixed(2) + ' at T−0.5';
      }
      {   // 收過以後，下一個轉場的說明放回來
        await go(t.p, 'dim=2&page=1', ['mobius', 2]); const b = await at(t.p, 2.3);
        await t.p.evaluate(() => ZHAN.game.levelShift('mobius', 2)); const n = await at(t.p, 0.6);
        if (!b.fold || n.fold || n.lore < 10 || n.hid || n.set) eb.push('phone ' + lang + ' the next banner kept the folded sentence: ' + JSON.stringify([b, n]));
        seen['phone ' + lang + ' next'] = 'sentence ' + r1(b.lore) + ' → ' + r1(n.lore);
      }
      if (lang === 'hant') {
        for (const [k, q, how] of [['arc', 'dim=1&page=0', ['arc', 1]], ['cell', 'dim=3&page=1', ['cell', 2]]]) {   // 收了也亮不到半息就淡的不收
          const T = await go(t.p, q, how), c = await at(t.p, T - 0.3), tag = 'phone ' + lang + ' ' + k;
          if (c.st !== 'shift' || c.fold || c.lore < 10) eb.push(tag + ' (' + T + ' s) folded or gone at T−0.3: ' + JSON.stringify(c));
          seen[tag] = 'not folded (sentence ' + r1(c.lore) + ' at T−0.3)';
        }
        await t.p.evaluate(() => MOTION.set('less'));   // 少動：一下就收
        await go(t.p, 'dim=3&page=7', 'dim');
        const f = await t.p.waitForFunction(() => document.getElementById('banner').classList.contains('fold'), null, { timeout: 20000, polling: 16 }).then(() => t.p.evaluate(ST), () => null);
        if (!f || f.lore > 0.5) eb.push('phone reduced motion: the sentence did not fold at once ' + JSON.stringify(f));
        seen['phone reduced motion'] = f ? 'sentence ' + r1(f.lore) + ' at the first folded frame (t ' + f.t.toFixed(2) + ')' : 'never folded';
        await t.p.evaluate(() => MOTION.set(''));
      }
      if (t.errs.length) eb.push('phone ' + lang + ' ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    for (const [dk, opts] of [['desk', { viewport: { width: 1280, height: 720 } }], ['iPad Mini', devs8['iPad Mini landscape']]]) {   // 電腦、平板不收
      const t = await page8(opts, 'hant', '?autostart=1&diff=normal&dim=1&page=0');
      const T = await go(t.p, 'dim=3&page=7', 'dim'), c = await at(t.p, T - 0.5);
      if (c.st !== 'shift' || c.fold || c.lore < 10 || c.op < 0.95) eb.push(dk + ' dim34 folded or faded: ' + JSON.stringify(c));
      seen[dk + ' dim34'] = 'not folded (sentence ' + r1(c.lore) + ', op ' + c.op.toFixed(2) + ' at T−0.5)';
      if (t.errs.length) eb.push(dk + ' ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    {   // 第一代 SE：出來時就壓著介面，收的時候一路滑到不壓的地方，滑完不再動
      const t = await page8(devs8['iPhone SE landscape'], 'vi', '?autostart=1&diff=normal&dim=1&page=0');
      await go(t.p, 'dim=3&page=7', 'dim');
      await t.p.evaluate(() => { window.__tops = []; const b = document.getElementById('banner'); const f = () => { const g = ZHAN.game; if (g.state !== 'shift') return; const r = b.getBoundingClientRect(); if (r.height > 0) window.__tops.push([g.shift.t, r.top, r.left]); requestAnimationFrame(f); }; requestAnimationFrame(f); });
      const a = await at(t.p, 1.0), b = await at(t.p, 2.6);
      const tops = await t.p.evaluate(() => window.__tops.filter(x => x[0] >= 1.0 && x[0] <= 2.6));
      const dirs = new Set(); let last = null; for (let i = 1; i < tops.length; i++) { const d = tops[i][1] - tops[i - 1][1]; if (Math.abs(d) > 0.5) { dirs.add(Math.sign(d)); last = tops[i][0]; } }
      const lefts = new Set(tops.map(x => Math.round(x[2])));
      if (!b.fold || a.hd < 1 || b.hd > a.hd - 1) eb.push('SE vi dim34 did not clear the HUD when folding: ' + r1(a.hd) + ' → ' + r1(b.hd));
      if (dirs.size > 1 || lefts.size > 1) eb.push('SE vi dim34 jumped while folding: ' + tops.map(x => x[0].toFixed(2) + '@' + r1(x[1])).join(' '));
      if (last !== null && last > 1.6 + 0.12 + 0.5) eb.push('SE vi dim34 still moving at ' + last.toFixed(2) + ' s');
      seen['SE vi dim34'] = 'top ' + r1(a.top) + ' → ' + r1(b.top) + ', h ' + r1(a.h) + ' → ' + r1(b.h) + ', HUD ' + r1(a.hd) + ' → ' + r1(b.hd) + ' px², last move at ' + (last === null ? '-' : last.toFixed(2)) + ' s';
      if (t.errs.length) eb.push('SE ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    // 開場：收到第二級還蓋著人才拿掉說明
    const OPEN = () => {
      const $ = (id) => document.getElementById(id), b = $('banner').getBoundingClientRect(), y = ZHAN.render.you, cv = $('world').getBoundingClientRect(), lo = $('banner-lore');
      const you = y ? { left: cv.left + y[0] - y[2], top: cv.top + y[1] - y[2], right: cv.left + y[0] + y[2], bottom: cv.top + y[1] + y[2] } : null;
      const ov = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top));
      const box = (el) => { if (!el || el.classList.contains('hidden') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return null; const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0 ? q : null; };
      let hd = 0; for (const el of ['bars', 'strokebar', 'status', 'bossbar', 'coach', 'prologue', 'keys', 'seal', 'brush', 'copybook', 'tleft', 'tdash'].map(id => $(id)).concat(document.querySelector('#topright .hudbtns'))) { const q = box(el); if (q) hd += ov(b, q); }
      return { lv: ZHAN.ui.state.banTight, lore: lo.getClientRects().length > 0, cover: you ? ov(b, you) / ((you.right - you.left) * (you.bottom - you.top)) : 0, hd, kick: parseFloat(getComputedStyle($('banner-kick')).fontSize), title: parseFloat(getComputedStyle($('banner-title')).fontSize) };
    };
    for (const [dn, lang, q, want] of [['iPhone 13 landscape', 'en', 'dim=2&page=0', 3], ['iPhone 13 landscape', 'vi', 'dim=4&page=0', 3], ['iPhone 13 landscape', 'hant', 'dim=2&page=0', -3], ['iPad Mini landscape', 'en', 'dim=2&page=0', 0]]) {
      const t = await page8(devs8[dn], lang, '?autostart=1&diff=normal&' + q), tag = dn.replace(' landscape', '') + ' ' + lang + ' ' + q.replace('dim=', 'd').replace('&page=', 'p');
      const shown = await t.p.waitForFunction(() => { const c = document.getElementById('banner').classList; return window.ZHAN && !c.contains('hidden') && !c.contains('settle'); }, null, { timeout: 15000 }).then(() => true, () => false);
      if (!shown) { eb.push(tag + ' banner never shown'); await t.ctx.close(); continue; }
      const sizes = new Set();
      for (let k = 0; k < 5; k++) { sizes.add(await t.p.evaluate(() => { const r = document.getElementById('banner').getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); })); await t.p.waitForTimeout(90); }
      await t.p.evaluate(() => { for (const a of document.getElementById('banner').getAnimations()) { a.pause(); a.currentTime = 800; } });
      const r = await t.p.evaluate(OPEN);
      if (sizes.size > 1) eb.push(tag + ' resized after it was shown: ' + [...sizes].join(' → '));
      if (want === 3 && (r.lv !== 3 || r.lore || r.cover > 0.1 || r.hd > 0 || r.kick < 12.95 || r.title < 19.95 || r.title > 22.05)) eb.push(tag + ' should drop the sentence and clear the player: ' + JSON.stringify(r));
      if (want === -3 && (r.lv === 3 || r.lv === 0 || !r.lore || r.cover > 0.1)) eb.push(tag + ' should shrink to level 1–2 and keep the sentence: ' + JSON.stringify(r));
      if (want === 0 && (r.lv !== 0 || !r.lore)) eb.push(tag + ' (tablet) shrank: ' + JSON.stringify(r));
      seen[tag] = 'lv' + r.lv + (r.lore ? '' : ' no sentence') + ' · title ' + r.title + 'px · covers ' + Math.round(r.cover * 100) + '%';
      if (t.errs.length) eb.push(tag + ' ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    ok('v0.14.7 on phones a transition banner folds its sentence away 1.6 s after it shows and an opening banner that still covers the player after shrinking drops its sentence: on iPhone 13 landscape (繁 English) ascending 3→4 and entering the Möbius strip still show the sentence at 1 s and have folded it by 2.3 s (class fold, no height), the top, left and width stay put and only the sentence’s height (+2 px) goes, kick and title stay ≥ 13 px, and it is still fully up 0.5 s before the end; a Line stretch (1.8 s) and a cell change (2.2 s) never fold; the next banner gets its sentence back; reduced motion folds at once; desktop 1280×720 and iPad Mini do not fold; on the first iPhone SE the Vietnamese 3→4 banner (302 px tall, over the HUD when it showed) slides once, in one direction, to a spot clear of the HUD as it folds and then stays; openings: iPhone 13 English plane front and Vietnamese 4D 入 drop the sentence (level 3), title 20–22 px, clear of the player and the HUD, never resizing once shown; 繁 plane front fits at level 1–2 with its sentence; iPad Mini English plane front keeps the full size; no page errors', eb.length === 0, eb.length ? eb.slice(0, 8) : seen);
  }
  // ---- v0.14.8 手機上拿掉的開場說明，橫幅收了以後改用一張小紙籤在人旁邊再說一次（使用者：「要的」——問的是：
  //      手機上被拿掉的開場說明，要不要等橫幅淡掉以後，改用一張小紙籤在人旁邊再說一次？只在手機上、而且只在拿掉的時候才出）：
  //      iPhone 13 橫拿英文二維正面（第三級）：橫幅收了出一張說明紙籤（別的字擋路時最多等 LORE_HOLD），字就是橫幅拿掉的那一句、13 點、
  //      寬不過 440、整張在畫面裡、不壓要按的、不蓋人，擺好不動（版面挪了才照新的版面重擺）；人走到它底下，那一處開一個透光的洞、
  //      整張不淡、照樣算時間；十六個敵擠在底下（洞佔了三成以上）才整張淡下去、不算時間，散了就濃回來、敵的洞也沒了；暫停不算時間，算夠了就收；
  //      同一次開著遊戲再進同一關不再說；「這一關的新字」讓開橫幅時不蓋人（v0.14.11 起手機上照網址 newslip=1 才有這張紙籤，平常沒有、字表鈕亮「新」）；繁體二維正面（說明留在橫幅上）、電腦、平板都不出；
  //      十三筆的教學開著時等它教完才出；第四章的教程開著時（四維入第一次來，教程會教）不說；
  //      第一代 SE 英文四維歸怎麼擺都削到要按的、或三成以上壓在介面上：不出 ----
  {
    const eb = [], seen = {}, r1 = (v) => Math.round(v);
    const SL = () => {
      const $ = (id) => document.getElementById(id), d = document.querySelector('#lore .slip.lore'); if (!d) return null;
      const box = (el) => { if (!el || el.classList.contains('hidden') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return null; const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0 ? q : null; };
      const ov = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left)) * Math.max(0, Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top));
      const q = d.getBoundingClientRect(), y = ZHAN.render.you, cv = $('world').getBoundingClientRect(), cs = getComputedStyle(d);
      const you = y ? { left: cv.left + y[0] - y[2], top: cv.top + y[1] - y[2], right: cv.left + y[0] + y[2], bottom: cv.top + y[1] + y[2] } : null;
      let hard = 0, soft = 0;   // 要按的（筆盤、搖桿、閃、右上那排鈕、教程框、序章面板、按鍵說明）一點都不能壓；別的介面只記下來
      for (const el of ['strokebar', 'tleft', 'tdash', 'coach', 'prologue', 'keys'].map(id => $(id)).concat(document.querySelector('#topright .hudbtns'))) { const b = box(el); if (b) hard += ov(q, b); }
      for (const el of ['bars', 'status', 'bossbar', 'seal', 'brush', 'copybook'].map(id => $(id))) { const b = box(el); if (b) soft += ov(q, b); }
      return { text: d.textContent, l: q.left, t: q.top, w: q.width, h: q.height, fs: parseFloat(cs.fontSize), op: +cs.opacity, under: d.classList.contains('under'), mask: cs.maskImage,
        hs: (d._hs || []).map(o => o.map(Math.round)), moves: d._moves, sx: y ? cv.left + y[0] : null, sy: y ? cv.top + y[1] : null,
        inView: q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, hard, soft, yo: you ? ov(q, you) : -1, life: d._life, read: d._read, age: d._age };
    };
    const shownB = (p) => p.waitForFunction(() => { const c = document.getElementById('banner').classList; return !c.contains('hidden') && !c.contains('settle'); }, null, { timeout: 15000, polling: 16 }).then(() => true, () => false);
    const hiddenB = (p) => p.waitForFunction(() => document.getElementById('banner').classList.contains('hidden'), null, { timeout: 15000, polling: 16 }).then(() => true, () => false);
    const loreIn = (p, ms) => p.waitForFunction(() => !!document.querySelector('#lore .slip.lore'), null, { timeout: ms, polling: 16 }).then(() => true, () => false);
    {
      const t = await page8(devs8['iPhone 13 landscape'], 'en', '?autostart=1&diff=normal&dim=2&page=0'), p = t.p;
      // 「這一關的新字」（指著右上的字表）讓開橫幅時不蓋人：開場到說明紙籤出來以後兩息，每一幀看一次（第一陣出來時版面還會挪）
      await p.evaluate(() => { window.__nc = []; let t1 = 0; const f = () => { const n = document.querySelector('#slips .slip[data-tip="newchars"]'), y = ZHAN.render.you, cv = document.getElementById('world').getBoundingClientRect(); if (n && y && n.style.visibility !== 'hidden' && !n.classList.contains('out')) { const q = n.getBoundingClientRect(); window.__nc.push(Math.round(Math.max(0, Math.min(q.right, cv.left + y[0] + y[2]) - Math.max(q.left, cv.left + y[0] - y[2])) * Math.max(0, Math.min(q.bottom, cv.top + y[1] + y[2]) - Math.max(q.top, cv.top + y[1] - y[2])))); } if (!t1 && document.querySelector('#lore .slip.lore')) t1 = performance.now(); if ((!t1 || performance.now() - t1 < 2000) && window.__nc.length < 4000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      if (!await shownB(p)) eb.push('en d2p0 banner never shown');
      const b0 = await p.evaluate(() => ({ lv: ZHAN.ui.state.banTight, lore: document.getElementById('banner-lore').textContent }));
      if (b0.lv !== 3) eb.push('en d2p0 banner not at level 3: ' + b0.lv);
      await hiddenB(p); const t0 = Date.now(), got = await loreIn(p, 11000), dt = Date.now() - t0;
      if (got) await p.waitForTimeout(450);   // 浮起來的那 0.38 息還斜著、往下錯開：滑完再量
      const a = got ? await p.evaluate(SL) : null;
      if (!got || dt > 9500) eb.push('en d2p0 lore slip ' + (got ? 'late: ' + dt + ' ms' : 'missing'));
      await p.waitForTimeout(1600);
      const nc = await p.evaluate(() => window.__nc);
      // v0.14.11 起手機上的新字改由字表鈕上的「新」說：這一關從頭到說明紙籤出來以後兩息都沒有「這一關的新字」紙籤（說明紙籤因此不必等它）
      const mk = await p.evaluate(() => document.getElementById('btn-chars').classList.contains('hasnew'));
      if (nc.length || !mk) eb.push('v0.14.11 phones: ' + (nc.length ? 'a new-characters slip showed for ' + nc.length + ' frames' : 'no mark on Chars'));
      seen['newchars'] = (nc.length ? nc.length + ' frames of slip' : 'no slip') + ', mark on Chars ' + mk;
      if (a) {
        if (a.text !== b0.lore || !a.text) eb.push('en d2p0 lore slip text is not the dropped sentence: ' + JSON.stringify([a.text, b0.lore]));
        if (a.fs < 12.95 || a.w > 441 || !a.inView || a.hard > 0 || a.yo > 0) eb.push('en d2p0 lore slip size or place: ' + JSON.stringify(a));
        if (a.life !== Math.max(4200, 2200 + a.text.length * 45)) eb.push('en d2p0 lore slip life ' + a.life);
        const a2 = await p.evaluate(SL);
        if (!a2 || ((Math.abs(a2.l - a.l) > 0.5 || Math.abs(a2.t - a.t) > 0.5) && a2.moves === a.moves)) eb.push('en d2p0 lore slip moved without a layout change: ' + JSON.stringify([a, a2]));
        // 說明紙籤在名籤、題字底下那一層（#lore 跟 #tags 同一層、排在它前面），別的小紙籤照舊蓋在名籤上面
        const lay = await p.evaluate(() => { const $ = (id) => document.getElementById(id), z = (id) => +getComputedStyle($(id)).zIndex;
          return { inLore: !!document.querySelector('#lore .slip.lore') && !document.querySelector('#slips .slip.lore'), lore: z('lore'), tags: z('tags'), slips: z('slips'), before: !!($('lore').compareDocumentPosition($('tags')) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
        if (!lay.inLore || lay.lore > lay.tags || (lay.lore === lay.tags && !lay.before) || lay.slips <= lay.tags) eb.push('lore slip should sit under the tags, other slips above them: ' + JSON.stringify(lay));
        seen['en d2p0'] = r1(a.w) + '×' + r1(a.h) + ' at ' + r1(a.l) + ',' + r1(a.t) + ', ' + dt + ' ms after the banner, ' + a.fs + ' px, life ' + a.life + ' ms, soft HUD ' + r1(a.soft) + ' px²';
        await p.evaluate(() => { const g = ZHAN.game; g.foes = []; g.hz = []; g.introT = 1e9; });   // 清場、不再出陣：只看人與自己擺的敵
        const mv = await p.evaluate(() => { const g = ZHAN.game, R = ZHAN.render, q = document.querySelector('#lore .slip.lore').getBoundingClientRect(), cv = document.getElementById('world').getBoundingClientRect();
          window.__was = [g.p.x, g.p.y]; const [x, y] = R.toWorld((q.left + q.right) / 2 - cv.left, (q.top + q.bottom) / 2 - cv.top);
          g.p.x = Math.min(Math.max(x, 0.6), ZHAN.R.W - 0.6); g.p.y = Math.min(Math.max(y, 0.6), ZHAN.R.H - 0.6); return [g.p.x, g.p.y]; });
        await p.waitForTimeout(200);
        const u0 = await p.evaluate(SL); await p.waitForTimeout(1000); const u1 = await p.evaluate(SL);
        const inside = u1 && u1.sx >= u1.l && u1.sx <= u1.l + u1.w && u1.sy >= u1.t && u1.sy <= u1.t + u1.h;
        const hole = u1 && u1.hs.find(o => Math.abs(o[0] - u1.sx) <= 1.5 && Math.abs(o[1] - u1.sy) <= 1.5);
        if (!inside) eb.push('could not put the player under the lore slip: ' + JSON.stringify(mv));
        else if (!hole || u1.mask === 'none' || u1.under || u1.op < 0.9 || u1.read - u0.read < 700) eb.push('the player under the lore slip should open a hole there, keep it unfaded and keep counting: ' + JSON.stringify([u0, u1]));
        seen['player under'] = (hole ? 'hole ' + hole[2] + '×' + hole[3] + ' px at the player' : 'no hole') + ', op ' + (u1 ? u1.op.toFixed(2) : '-') + ', read +' + (u1 ? r1(u1.read - u0.read) : '-') + ' ms in 1 s';
        await p.evaluate(() => { const g = ZHAN.game; g.p.x = window.__was[0]; g.p.y = window.__was[1]; });
        // 十六個不動的墨點擠在紙籤底下（四乘四）：洞佔了三成以上，整張淡下去、不算時間（九個在 200 點寬的紙籤底下只佔 29%）
        await p.evaluate(() => { const g = ZHAN.game, R = ZHAN.render, q = document.querySelector('#lore .slip.lore').getBoundingClientRect(), cv = document.getElementById('world').getBoundingClientRect();
          for (let i = 0; i < 16; i++) { const [x, y] = R.toWorld(q.left + q.width * (i % 4 + 0.5) / 4 - cv.left, q.top + q.height * (Math.floor(i / 4) + 0.5) / 4 - cv.top);
            const e = FOES.spawn(g, '丶', Math.min(Math.max(x, 0.6), ZHAN.R.W - 0.6), Math.min(Math.max(y, 0.6), ZHAN.R.H - 0.6), {}); e.spawnT = 0; e.stunT = 1e9; } });
        await p.waitForTimeout(250); const f0 = await p.evaluate(SL); await p.waitForTimeout(800); const f1 = await p.evaluate(SL);
        if (!f1 || !f1.under || f1.op > 0.45 || f1.read - f0.read > 60 || f1.age - f0.age < 500) eb.push('sixteen foes under the lore slip should fade it and stop the clock: ' + JSON.stringify([f0, f1]));
        seen['crowded'] = (f1 ? f1.hs.length + ' holes, op ' + f1.op.toFixed(2) + ', read +' + r1(f1.read - f0.read) + ' / age +' + r1(f1.age - f0.age) : '-') + ' ms in 0.8 s';
        await p.evaluate(() => { ZHAN.game.foes = []; });
        await p.waitForTimeout(500); const u2 = await p.evaluate(SL);
        const left = u2 ? u2.hs.filter(o => Math.abs(o[0] - u2.sx) > 1.5 || Math.abs(o[1] - u2.sy) > 1.5) : null;   // 人站在紙籤旁邊時，人那一個洞會削到紙籤的邊：只看敵的洞
        if (!u2 || u2.under || u2.op < 0.9 || left.length) eb.push('lore slip did not come back once the foes were gone: ' + JSON.stringify(u2));
        await p.evaluate(() => ZHAN.ui.setPause(true)); const s0 = await p.evaluate(SL); await p.waitForTimeout(500); const s1 = await p.evaluate(SL); await p.evaluate(() => ZHAN.ui.setPause(false));
        if (!s1 || s1.age - s0.age > 60) eb.push('lore slip aged while paused: ' + (s1 ? r1(s1.age - s0.age) : 'gone'));
        await p.evaluate(() => { const d = document.querySelector('#lore .slip.lore'); d._life = d._read + 150; });
        const gone = await p.waitForFunction(() => !document.querySelector('#lore .slip.lore'), null, { timeout: 2500 }).then(() => true, () => false);
        if (!gone) eb.push('lore slip did not leave once its time was read');
        await p.evaluate(() => ZHAN.game.startPage(0));   // 同一次開著遊戲再進同一關
        await shownB(p); const lv2 = await p.evaluate(() => ZHAN.ui.state.banTight); await hiddenB(p);
        const again = await loreIn(p, 1500);
        if (lv2 !== 3 || again) eb.push('same level again: level ' + lv2 + (again ? ', said again' : ''));
        seen['again'] = 'lv' + lv2 + (again ? ' said again' : ', not said again');
      }
      if (t.errs.length) eb.push('en d2p0 ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    {   // 「這一關的新字」讓開橫幅時不蓋人：v0.14.11 起手機上照網址 newslip=1 才有這張紙籤（指著介面的第一次提示走同一條路），開場到說明紙籤出來以後兩息，每一幀看一次
      // 初見名籤記成見過：量的是讓開橫幅。名籤碰巧出在人頭上那一帶時，紙籤照 v0.14.9 讓到離人 1 點的地方、從 12 點下面浮上來，浮的那 0.13 息擦過人的頭（全跑時 127 平方點；§2.70 缺口 8）
      const t = await page8(devs8['iPhone 13 landscape'], 'en', '?autostart=1&diff=normal&dim=2&page=0&newslip=1', MEETS8), p = t.p;
      await p.evaluate(() => { window.__nc = []; let t1 = 0; const f = () => { const n = document.querySelector('#slips .slip[data-tip="newchars"]'), y = ZHAN.render.you, cv = document.getElementById('world').getBoundingClientRect(); if (n && y && n.style.visibility !== 'hidden' && !n.classList.contains('out')) { const q = n.getBoundingClientRect(); window.__nc.push(Math.round(Math.max(0, Math.min(q.right, cv.left + y[0] + y[2]) - Math.max(q.left, cv.left + y[0] - y[2])) * Math.max(0, Math.min(q.bottom, cv.top + y[1] + y[2]) - Math.max(q.top, cv.top + y[1] - y[2])))); } if (!t1 && document.querySelector('#lore .slip.lore')) t1 = performance.now(); if ((!t1 || performance.now() - t1 < 2000) && window.__nc.length < 4000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await shownB(p); await hiddenB(p); await loreIn(p, 11000); await p.waitForTimeout(2050);
      const nc = await p.evaluate(() => window.__nc), mk = await p.evaluate(() => document.getElementById('btn-chars').classList.contains('hasnew'));
      if (!nc.length || nc.some(v => v > 0) || mk) eb.push('newslip=1: newchars slip ' + (nc.length ? 'covered the player: max ' + Math.max(...nc) + ' px²' : 'never seen') + (mk ? ', and the mark lit too' : ''));
      seen['newchars (newslip=1)'] = nc.length + ' frames, max over the player ' + (nc.length ? Math.max(...nc) : '-') + ' px²';
      if (t.errs.length) eb.push('newslip ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    for (const [k, opts, lang] of [['iPhone 13 hant', devs8['iPhone 13 landscape'], 'hant'], ['desk en', { viewport: { width: 1280, height: 720 } }, 'en'], ['iPad Mini en', devs8['iPad Mini landscape'], 'en']]) {   // 說明還在橫幅上、電腦、平板：不出
      const t = await page8(opts, lang, '?autostart=1&diff=normal&dim=2&page=0');
      await shownB(t.p); const lv = await t.p.evaluate(() => ZHAN.ui.state.banTight); await hiddenB(t.p);
      const got = await loreIn(t.p, 1500);
      if (got || lv === 3) eb.push(k + ' got a lore slip (level ' + lv + ')');
      seen[k] = 'lv' + lv + (got ? ', slip!' : ', no slip');
      if (t.errs.length) eb.push(k + ' ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    {   // 第一代 SE（320 點高）英文四維歸：怎麼擺都削到要按的、或紙籤三成以上壓在介面上（狀態框、命墨維、俯視圖、w 尺）——不出，記在 loreSkip
      const t = await page8(devs8['iPhone SE landscape'], 'en', '?autostart=1&diff=normal&dim=4&page=2'), p = t.p;
      await shownB(p); const lv = await p.evaluate(() => ZHAN.ui.state.banTight); await hiddenB(p);
      const r = await p.waitForFunction(() => document.querySelector('#lore .slip.lore') ? 'slip' : ZHAN.ui.state.loreSkip, null, { timeout: 11000, polling: 50 }).then(h => h.jsonValue(), () => 'timeout');
      if (lv !== 3 || r !== '4.2') eb.push('SE en 4D 歸 (no room): level ' + lv + ', got ' + r);
      seen['SE en 4D 歸'] = 'lv' + lv + ', ' + (r === '4.2' ? 'not shown (no room)' : r);
      if (t.errs.length) eb.push('SE en d4p2 ' + t.errs.slice(0, 2).join(' / '));
      await t.ctx.close();
    }
    for (const [unset, want] of [['x13', 'after'], ['tut4', 'never']]) {   // 教程開著：十三筆的教學等它教完才出；第四章的教程（四維入第一次來）不說
      const ctx = await browser.newContext(Object.assign({ locale: 'zh-TW' }, devs8['iPhone 13 landscape'])), p = await ctx.newPage(), errs = [];
      p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
      await p.addInitScript((un) => { try { localStorage.setItem('xieyi.lang', 'en'); localStorage.setItem('xieyi.zhan.lesson', 'off'); for (const k of ['tut3', 'tut4', 'x13']) if (k !== un) localStorage.setItem('xieyi.zhan.' + k, '1'); } catch (e) {} }, unset);
      await p.goto(base + '?autostart=1&diff=normal&dim=4&page=0', { waitUntil: 'load' }); await p.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 });
      await shownB(p); const s0 = await p.evaluate(() => ({ lv: ZHAN.ui.state.banTight, kind: ZHAN.game.tutor && ZHAN.game.tutor.kind })); await hiddenB(p);
      const early = await loreIn(p, 900);
      await p.evaluate(() => { if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); });
      const late = await loreIn(p, 11000);
      if (late && unset === 'x13') {   // 還亮著就到了下一段：下一個橫幅一出來就收掉它（轉場裡不在玩、不算時間，原本會一直亮到下一段）
        await p.evaluate(() => ZHAN.game.enterLevel(1));
        const gone = await p.waitForFunction(() => !document.querySelector('#lore .slip.lore'), null, { timeout: 1200 }).then(() => true, () => false);
        if (!gone) eb.push('4D: the next banner did not clear the lore slip still showing');
        seen['next banner'] = gone ? 'cleared the old slip' : 'old slip stayed';
      }
      if (s0.lv !== 3 || early || late !== (want === 'after')) eb.push('4D 入 with ' + unset + ' unset: ' + JSON.stringify(s0) + ' slip during ' + early + ', after skipping ' + late);
      seen['tutor ' + s0.kind] = (early ? 'slip during' : 'no slip during') + ', ' + (late ? 'slip after skipping' : 'no slip after skipping');
      if (errs.length) eb.push(unset + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    ok('v0.14.8 on phones an opening banner that dropped its sentence says it again on a slip beside the player once the banner is gone: on iPhone 13 landscape the English plane front (level 3) gets a slip after the banner hides (waiting at most LORE_HOLD while other text is in the way), with exactly the dropped sentence, 13 px, ≤ 440 px wide, on screen, clear of the controls and the player, and it only moves when the layout changes; the player under it opens a see-through hole there while the slip stays unfaded and keeps counting; sixteen foes crowding under it (holes over 30%) fade it and stop the clock, and it comes back with no foe holes once they are gone; pause does not count, and it leaves once its time is read; the same level again in the same session does not repeat it; since v0.14.11 phones show no “New this level” slip (the Chars button carries the mark instead), and with newslip=1 that slip never covers the player while dodging the banner; 繁 plane front (sentence kept on the banner), desktop 1280×720 and iPad Mini get none; with the 13-stroke lesson on, the slip waits until the lesson ends, and the next banner clears it while it still shows; it sits in its own layer under the name tags (#lore before #tags) while other slips stay above them; with the chapter-4 tutorial on (it teaches 4D 入) it is dropped; on the 320-pt-high first-gen SE the English 4D 歸 has no spot clear of the controls with under 30% of the slip on the interface, so it is not shown (loreSkip names the level); no page errors', eb.length === 0, eb.length ? eb.slice(0, 8) : seen);
  }
  // ---- v0.14.9 小紙籤讓開初見名籤（使用者：「要的」——問的是：下一版要不要先修第 6 點，讓「這一關的新字」紙籤也讓開敵的初見名籤？）：
  //      iPhone 13 橫拿英文、電腦 1280×720 繁體，二維正面清場，在一個定住的墨點頭上掛初見名籤：
  //      甲 指著介面元素的小紙籤（照「這一關的新字」那樣）一出來就疊在初見名籤上——當場另找一處（不碰名籤、不壓要按的、不蓋人、整張在畫面裡），
  //         之後每一幀照那一處擺、不跳回原處；乙 指著人的小紙籤後來被初見名籤疊到——下一幀就讓開；丙 疊到的是一般的名籤——不讓；
  //      丁（iPhone 13）讓滿三次還疊著——先收起來：收著的時候不算時間、不淡掉，名籤走開 0.3 息以後在原處出來，照收起來時剩下的時間接著算、算完照常淡掉；
  //      戊（iPhone 13）第一次才說的小紙籤一出來就疊在名籤上、哪裡都擺不下——一出來就收著；收著的時候這一關結束了（不在玩）——收掉、不帶到下一關，
  //         一次都沒出來，當作沒說過；看得見的小紙籤照舊留著；己（iPhone 13）「這一關的新字」那張一出來就收著、還沒出來就回到主頁——那幾個字當作沒教過 ----
  {
    const eb = [], seen = {};
    const GEO = (id) => {   // 這張小紙籤擺在哪、看不看得見、讓了幾次、收著沒有；跟初見名籤、別的名籤、要按的、人各疊多少（照擺的位置量，浮起來的動畫還斜著也一樣）
      const $ = (x) => document.getElementById(x), d = document.querySelector('#slips .slip[data-tip="' + id + '"]'); if (!d) return null;
      const box = (el) => { if (!el || el.classList.contains('hidden') || !el.getClientRects().length) return null; const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0 ? { l: q.left, t: q.top, r: q.right, b: q.bottom } : null; };
      const ov = (a, c) => Math.max(0, Math.min(a.r, c.r) - Math.max(a.l, c.l)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.t, c.t));
      const l = parseFloat(d.style.left) || 0, t = parseFloat(d.style.top) || 0, q = { l, t, r: l + d.offsetWidth, b: t + d.offsetHeight };
      let first = 0, tag = 0, hard = 0, text = 0, hud = 0;
      for (const el of document.querySelectorAll('#tags .tag.on')) { const tl = parseFloat(el.style.left) || 0, tt = parseFloat(el.style.top) || 0, a = ov(q, { l: tl, t: tt, r: tl + el.offsetWidth, b: tt + el.offsetHeight }); if (el.classList.contains('first')) first += a; else tag += a; }
      for (const el of ['strokebar', 'tleft', 'tdash', 'coach', 'prologue', 'keys', 'lookbar'].map($).concat(document.querySelector('#topright .hudbtns'))) { const b = box(el); if (b) { hard += ov(q, b); hud += ov(q, b); } }
      let soft = 0;   // v0.14.9 第四版：介面上讀的那幾塊（同 ui.js 的 YIELD_SOFT）與角上的小圖，每一塊疊多少，取最多的
      for (const el of ['bars', 'bossbar', 'brush', 'copybook', 'gapbar', 'status', 'seal'].map($)) { const b = box(el); if (b) { const a = ov(q, b); hud += a; soft = Math.max(soft, a); } }   // 一直在的介面（同 slipSpot 的 LORE_HUD）
      { const cv0 = $('world').getBoundingClientRect(); for (const m of ZHAN.render.slipBox || []) soft = Math.max(soft, ov(q, { l: cv0.left + m.l, t: cv0.top + m.t, r: cv0.left + m.r, b: cv0.top + m.b })); }
      for (const el of document.querySelectorAll('#slips .slip, #lore .slip, #toasts > *')) { if (el === d || el.classList.contains('out') || el.style.visibility === 'hidden') continue; const b = box(el); if (b) text += ov(q, b); }   // 別的字
      const y = ZHAN.render.you, cv = $('world').getBoundingClientRect(); let you = 0, mid = false;
      if (y) { const px = cv.left + y[0], py = cv.top + y[1]; you = ov(q, { l: px - y[2], t: py - y[2], r: px + y[2], b: py + y[2] }) / Math.max(1, 4 * y[2] * y[2]); mid = px >= q.l && px <= q.r && py >= q.t && py <= q.b; }
      return { l, t, w: q.r - q.l, h: q.b - q.t, vis: d.style.visibility || 'visible', out: d.classList.contains('out'), yn: d._yn || 0, yp: d._yp ? d._yp.map(Math.round) : null, ytag: !!d._ytag, rest: d._rest, life: d._life,
        first: Math.round(first), tag: Math.round(tag), hard: Math.round(hard), text: Math.round(text), soft: Math.round(soft), crowd: +(hud / Math.max(1, (q.r - q.l) * (q.b - q.t))).toFixed(3), you: +you.toFixed(3), mid, inView: q.l >= 0 && q.t >= 0 && q.r <= innerWidth && q.b <= innerHeight };
    };
    const frames = (p, n) => p.evaluate((n) => new Promise(res => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const clean = (g) => !!g && g.first <= 24 && g.hard === 0 && g.text <= 24 && g.soft <= 24 && g.you < 0.25 && !g.mid && g.inView && g.vis !== 'hidden' && !g.ytag;   // 讓到的地方：不碰初見名籤、不壓要按的、不壓別的字、不壓介面上讀的那幾塊（狀態框……）、不蓋人
    for (const [dn, opts, lang, full] of [['iPhone 13', devs8['iPhone 13 landscape'], 'en', true], ['desk 1280', { viewport: { width: 1280, height: 720 } }, 'hant', false]]) {
      const { ctx, p, errs } = await page8(opts, lang, '?autostart=1&diff=normal&dim=2&page=0');
      const ready = await p.waitForFunction(() => ZHAN.game.state === 'play' && !ZHAN.game.tutor && document.getElementById('banner').classList.contains('hidden'), null, { timeout: 15000, polling: 50 }).then(() => true, () => false);
      if (!ready) { eb.push(dn + ': never got to play with the banner gone'); await ctx.close(); continue; }
      // 清場、不再出陣、每種敵都算見過（遊戲不自己掛初見名籤），收掉場上的提示與小紙籤；一個定住的墨點擺在人左邊三成紙寬
      await p.evaluate(() => {
        const g = ZHAN.game; g.foes = []; g.hz = []; g.introT = 1e9; ZHAN.ui.tagClear(); document.getElementById('slips').innerHTML = '';
        document.getElementById('lore').innerHTML = ''; ZHAN.ui.state.loreDue = null;   // 手機上拿掉的開場說明（v0.14.8 的說明紙籤）也收掉、不再出來：這一段量的是讓開，場上要空
        const o = JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}'); for (const k of ['dot2', 'line2', 'glyph2', 'boss2', 'dot3', 'float', 'shoot', 'shield', 'ghost']) o['meet:' + k] = 1;
        localStorage.setItem('xieyi.zhan.tips', JSON.stringify(o)); ZHAN.ui.state.meetSeen = null;
        const e = FOES.spawn(g, '丶', Math.max(1.5, g.p.x - ZHAN.R.W * 0.3), Math.min(Math.max(g.p.y, 3), ZHAN.R.H - 2), {}); e.spawnT = 0; e.stunT = 1e9; window.__foe = e;
        ZHAN.render.netMini = () => {};   // v0.14.10 起小紙籤壓到角上的小圖會自己讓開：這一段量的是讓開初見名籤，收起展開圖的小圖（手機上墨點的名籤正好擺在它上面）
        const a = document.createElement('div'); a.id = '__anc'; a.style.cssText = 'position:fixed;left:0;top:0;width:10px;height:10px;pointer-events:none'; document.body.appendChild(a);
        window.__first = (life, plain) => {   // 在墨點頭上掛一張名籤（plain：一般的名籤），回傳它擺好的框
          ZHAN.ui.tagClear();
          const t = ZHAN.ui.tagToast(plain ? 'A plain tag that only shows for a moment.' : 'It wobbles in, bites once and splatters.', '', { meet: window.__foe }, { head: plain ? 'Tag' : 'Ink dot', cls: plain ? '' : 'first', life, noTop: true });
          if (!t || !t.box) return null; if (!plain) t.first = true; return { l: t.box.l, t: t.box.t, r: t.box.r, b: t.box.b };
        };
        window.__onto = (d, B) => { d.style.left = Math.round((B.l + B.r) / 2 - d.offsetWidth / 2) + 'px'; d.style.top = Math.round((B.t + B.b) / 2 - d.offsetHeight / 2) + 'px'; };
        window.__bornOn = (text, id, B) => {   // 照甲的擺法：先量多大，再把錨點挪到照 placeSlip 會剛好擺在 B 正中的地方；回傳一出來會疊多少（讓之前）
          const anc = document.getElementById('__anc'), W = innerWidth, cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2;
          anc.style.left = '0px'; anc.style.top = (innerHeight - 20) + 'px';
          let d = ZHAN.ui.slip(text, anc, id); const w = d.offsetWidth, h = d.offsetHeight; d.remove();
          if (cx - w / 2 - 12 < W * 0.35) { anc.style.left = Math.round(cx - w / 2 - 22) + 'px'; anc.style.top = Math.round(cy - 5) + 'px'; }
          else { anc.style.left = Math.round(cx - 5) + 'px'; anc.style.top = Math.round(cy + h / 2 + 14) + 'px'; }
          const q = { l: cx - w / 2, t: cy - h / 2, r: cx + w / 2, b: cy + h / 2 }, would = Math.max(0, Math.min(q.r, B.r) - Math.max(q.l, B.l)) * Math.max(0, Math.min(q.b, B.b) - Math.max(q.t, B.t));
          d = ZHAN.ui.slip(text, anc, id); return { would: Math.round(would), yn: d._yn || 0, ysb: d._ysb || 0, ytag: !!d._ytag };
        };
      });
      await frames(p, 3);
      // 甲：指著介面元素的小紙籤一出來就疊在初見名籤正中（先擺在別處量它多大，再把錨點挪到照 placeSlip 的擺法會剛好擺在名籤正中的地方）
      const A = await p.evaluate(() => {
        const B = window.__first(20000); if (!B) return { err: 'no tag box' };
        const text = 'New this level: 大 口 寸. See their stroke order under Chars, top right.', anc = document.getElementById('__anc'), W = innerWidth, cx = (B.l + B.r) / 2, cy = (B.t + B.b) / 2;
        anc.style.left = '0px'; anc.style.top = (innerHeight - 20) + 'px';
        let d = ZHAN.ui.slip(text, anc, 'ytestA'); const w = d.offsetWidth, h = d.offsetHeight; d.remove();
        let want;
        if (cx - w / 2 - 12 < W * 0.35) { anc.style.left = Math.round(cx - w / 2 - 22) + 'px'; anc.style.top = Math.round(cy - 5) + 'px'; want = [cx - w / 2, cy - h / 2]; }   // 錨點在左三成半：擺在錨點右邊
        else { anc.style.left = Math.round(cx - 5) + 'px'; anc.style.top = Math.round(cy + h / 2 + 14) + 'px'; want = [cx - w / 2, cy - h / 2]; }                          // 其餘：擺在錨點上面
        const q = { l: want[0], t: want[1], r: want[0] + w, b: want[1] + h }, would = Math.max(0, Math.min(q.r, B.r) - Math.max(q.l, B.l)) * Math.max(0, Math.min(q.b, B.b) - Math.max(q.t, B.t));
        d = ZHAN.ui.slip(text, anc, 'ytestA');
        return { B, would: Math.round(would), yn: d._yn || 0, ytag: !!d._ytag, l: d.style.left, t: d.style.top };
      });
      if (A.err || A.would < 0.25 * (A.B.r - A.B.l) * (A.B.b - A.B.t)) eb.push(dn + ' A setup: ' + JSON.stringify(A));
      const a0 = await p.evaluate(GEO, 'ytestA');
      await frames(p, 6);
      const a1 = await p.evaluate(GEO, 'ytestA');
      if (A.yn !== 1 || !clean(a0) || !clean(a1) || !a0.yp || a1.l !== a0.l || a1.t !== a0.t) eb.push(dn + ' A (born on a first tag): ' + JSON.stringify({ A, a0, a1 }));
      seen[dn + ' A'] = A.would + ' px² would have covered the tag; moved to ' + (a1 ? a1.l + ',' + a1.t : '-') + ', stayed after 6 frames';
      // 乙：指著人的小紙籤擺好以後，初見名籤（新掛上去的，0.4 息內不換邊）疊上來——下一幀讓開
      const Bq = await p.evaluate(() => { const B = window.__first(20000); if (!B) return { err: 'no tag box' }; const d = ZHAN.ui.slip('Strokes scattered: they did not make a character on this level.', 'you', 'ytestB'); const yn0 = d._yn || 0; window.__onto(d, B); return { B, yn0 }; });
      await frames(p, 3);
      const b1 = await p.evaluate(GEO, 'ytestB');
      if (Bq.err || !b1 || b1.yn !== Bq.yn0 + 1 || !clean(b1)) eb.push(dn + ' B (a first tag lands on a slip): ' + JSON.stringify({ Bq, b1 }));
      seen[dn + ' B'] = b1 ? 'yielded ' + (b1.yn - Bq.yn0) + '× to ' + b1.l + ',' + b1.t + ', first-tag overlap ' + b1.first + ' px²' : '-';
      // 丙：一般的名籤疊上來——不讓（不動、不收）
      const Cq = await p.evaluate(() => { const B = window.__first(20000, true); if (!B) return { err: 'no tag box' }; const d = document.querySelector('#slips .slip[data-tip="ytestB"]'); window.__onto(d, B); return { yn0: d._yn || 0, l: d.style.left, t: d.style.top }; });
      await frames(p, 4);
      const c1 = await p.evaluate(GEO, 'ytestB');
      if (Cq.err || !c1 || c1.yn !== Cq.yn0 || c1.l !== parseFloat(Cq.l) || c1.t !== parseFloat(Cq.t) || c1.vis === 'hidden') eb.push(dn + ' C (a plain tag should not move it): ' + JSON.stringify({ Cq, c1 }));
      if (full) {
        // 丁：讓滿三次還疊著——收起來、不算時間；名籤走開 0.3 息以後原處出來，照剩下的時間接著算
        const Dq = await p.evaluate(() => { const B = window.__first(30000); if (!B) return { err: 'no tag box' }; const d = document.querySelector('#slips .slip[data-tip="ytestB"]'); d._yn = 3; window.__onto(d, B); return { B }; });
        await frames(p, 3);
        const d1 = await p.evaluate(GEO, 'ytestB');
        if (Dq.err || !d1 || !d1.ytag || d1.vis !== 'hidden' || !(d1.rest >= 1500 && d1.rest <= d1.life)) eb.push(dn + ' D hide: ' + JSON.stringify({ Dq, d1 }));
        await p.waitForTimeout((d1 && d1.rest || 3000) + 900);   // 比收起來時剩下的時間還久：收著的時候不淡掉
        const d2 = await p.evaluate(GEO, 'ytestB');
        if (!d2 || d2.out || d2.vis !== 'hidden') eb.push(dn + ' D while hidden it should neither fade nor leave: ' + JSON.stringify(d2));
        const tClear = Date.now(); await p.evaluate(() => ZHAN.ui.tagClear());
        await p.waitForTimeout(80); const d3 = await p.evaluate(GEO, 'ytestB');
        await p.waitForFunction(() => { const d = document.querySelector('#slips .slip[data-tip="ytestB"]'); return !d || d.style.visibility !== 'hidden'; }, null, { timeout: 3000, polling: 16 }).catch(() => {});
        const tShow = Date.now(), dtBack = tShow - tClear, d4 = await p.evaluate(GEO, 'ytestB');
        if (!d3 || d3.vis !== 'hidden' || !d4 || d4.vis === 'hidden' || d4.ytag || d4.out || d4.l !== d1.l || d4.t !== d1.t || dtBack < 280 || dtBack > 900) eb.push(dn + ' D comes back in place 0.3 s after the tag leaves: ' + JSON.stringify({ d3, d4, dtBack }));
        await p.waitForTimeout(Math.max(0, d1.rest - 600 - (Date.now() - tShow)));
        const d5 = await p.evaluate(GEO, 'ytestB');
        await p.waitForTimeout(1600);
        const d6 = await p.evaluate(GEO, 'ytestB');
        if (!d5 || d5.out || d6) eb.push(dn + ' D after coming back it should last what it had left, then fade: ' + JSON.stringify({ d5, d6 }));
        seen[dn + ' D'] = d1 ? 'hidden with ' + Math.round(d1.rest) + ' ms left, still there after ' + Math.round(d1.rest + 900) + ' ms hidden, back in place ' + dtBack + ' ms after the tag left, gone ' + (d6 ? 'late' : 'on time') : '-';
        // 庚：收著等名籤走開的時候，後來的小紙籤擺到它原處——它回來時不疊上去，另找一處出來（第三版：Galaxy S9+ 二維正面「命不多」與「這一關的新字」疊在一起）
        await p.evaluate(() => { const B = window.__first(30000); const g = ZHAN.ui.slip('Strokes scattered: they did not make a character on this level.', 'you', 'ytestG'); g._yn = 3; window.__onto(g, B); });
        await frames(p, 3);
        const g1 = await p.evaluate(GEO, 'ytestG');
        await p.evaluate(() => {
          const g = document.querySelector('#slips .slip[data-tip="ytestG"]'); g._yn = 0;   // 回來的時候還讓得了
          const h = ZHAN.ui.slip('Ink is short: every written character costs ink.', 'you', 'ytestH'); h.style.left = g.style.left; h.style.top = g.style.top;
          ZHAN.ui.tagClear();
        });
        await p.waitForFunction(() => { const d = document.querySelector('#slips .slip[data-tip="ytestG"]'); return !d || d.style.visibility !== 'hidden'; }, null, { timeout: 3000, polling: 16 }).catch(() => {});
        const g2 = await p.evaluate(GEO, 'ytestG'), h2 = await p.evaluate(GEO, 'ytestH');
        if (!g1 || !g1.ytag || g1.vis !== 'hidden' || !clean(g2) || !g2.yp || (g2.l === g1.l && g2.t === g1.t) || !h2 || h2.vis === 'hidden' || h2.l !== g1.l || h2.t !== g1.t) eb.push(dn + ' G a hidden slip coming back onto a later slip moves elsewhere: ' + JSON.stringify({ g1, g2, h2 }));
        seen[dn + ' G'] = g2 ? 'came back at ' + g2.l + ',' + g2.t + ' instead of ' + (g1 ? g1.l + ',' + g1.t : '-') + ' (taken by a later slip), text overlap ' + g2.text + ' px²' : '-';
        // 辛：剛出來就疊在別的小紙籤上——當場另找一處（後來的讓先來的）
        const Iq = await p.evaluate(() => { const g = document.querySelector('#slips .slip[data-tip="ytestG"]'), l = parseFloat(g.style.left), t = parseFloat(g.style.top); return window.__bornOn('Ink is short again: every written character costs ink.', 'ytestI', { l, t, r: l + g.offsetWidth, b: t + g.offsetHeight }); });
        const i1 = await p.evaluate(GEO, 'ytestI'), gi = await p.evaluate(GEO, 'ytestG');
        if (Iq.would < 2000 || Iq.yn !== 1 || Iq.ytag || !clean(i1) || !gi || gi.l !== g2.l || gi.t !== g2.t || gi.vis === 'hidden') eb.push(dn + ' I a slip born on another slip moves elsewhere: ' + JSON.stringify({ Iq, i1, gi }));
        seen[dn + ' I'] = Iq.would + ' px² would have covered the earlier slip; moved to ' + (i1 ? i1.l + ',' + i1.t : '-');
        // 戊：第一次才說的小紙籤（命不多）一出來就疊在初見名籤上、比畫面還高哪裡都擺不下——一出來就收著；收著的時候這一關結束了——收掉，
        //     一次都沒出來，所以當作沒說過（下次再說）；看得見的小紙籤照舊留著
        const Eq = await p.evaluate(() => {
          const B = window.__first(30000); if (!B) return { err: 'no tag box' };
          const o = JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}'); delete o.hp; localStorage.setItem('xieyi.zhan.tips', JSON.stringify(o));
          const anc = document.getElementById('__anc'); anc.style.left = Math.round((B.l + B.r) / 2 - 5) + 'px'; anc.style.top = Math.round((B.t + B.b) / 2 - 5) + 'px';
          ZHAN.ui.tip('hp', 'Life is low. '.repeat(200), anc);
          const d = document.querySelector('#slips .slip[data-tip="hp"]');
          return { born: d ? { ytag: !!d._ytag, vis: d.style.visibility, unseen: !!d._unseen } : null, said: !!JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}').hp };
        });
        await frames(p, 3);
        const e1 = await p.evaluate(GEO, 'hp');
        await p.evaluate(() => { ZHAN.ui.tagClear(); ZHAN.ui.slip('A visible slip stays.', 'you', 'ytestF'); window.__st = ZHAN.game.state; ZHAN.game.state = 'reward'; });   // 同一下：收著的那張還來不及出來
        await frames(p, 3);
        const e2 = await p.evaluate(() => ({ hid: !!document.querySelector('#slips .slip[data-tip="hp"]'), vis: !!document.querySelector('#slips .slip[data-tip="ytestF"]'), said: !!JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}').hp }));
        await p.evaluate(() => { ZHAN.game.state = window.__st; });
        if (Eq.err || !Eq.born || !Eq.born.ytag || Eq.born.vis !== 'hidden' || !Eq.said || !e1 || !e1.ytag || e2.hid || !e2.vis || e2.said) eb.push(dn + ' E leaving play should drop the hidden slip only, and an unseen first-time tip is not counted as said: ' + JSON.stringify({ Eq, e1, e2 }));
        seen[dn + ' E'] = 'unseen tip ' + (e2.hid ? 'kept' : 'dropped') + (e2.said ? ' but counted as said' : ' and not counted as said') + ', visible slip ' + (e2.vis ? 'kept' : 'dropped');
        // 己：「這一關的新字」那張一出來就收著（擺不下），還沒出來就回到主頁——收掉，那幾個字當作沒教過（下次再說），別的字照舊算教過
        const Fq = await p.evaluate(() => {
          const B = window.__first(30000); if (!B) return { err: 'no tag box' };
          localStorage.setItem('xieyi.zhan.taught', JSON.stringify(['人', '大', '口', '寸']));
          const anc = document.getElementById('__anc'); anc.style.left = Math.round((B.l + B.r) / 2 - 5) + 'px'; anc.style.top = Math.round((B.t + B.b) / 2 - 5) + 'px';
          const d = ZHAN.ui.slip('New this level: 口 寸. '.repeat(160), anc, 'newchars'); d._chars = ['口', '寸'];
          return { ytag: !!d._ytag, unseen: !!d._unseen };
        });
        await frames(p, 2);
        await p.evaluate(() => ZHAN.ui.goHome());
        await frames(p, 2);
        const f1 = await p.evaluate(() => ({ state: ZHAN.game.state, slips: document.getElementById('slips').children.length, taught: JSON.parse(localStorage.getItem('xieyi.zhan.taught') || '[]') }));
        if (Fq.err || !Fq.ytag || !Fq.unseen || f1.state !== 'start' || f1.slips || f1.taught.join('') !== '人大') eb.push(dn + ' F going home drops the unseen new-characters slip and gives its characters back: ' + JSON.stringify({ Fq, f1 }));
        seen[dn + ' F'] = 'taught after going home: ' + f1.taught.join('');
      }
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    ok('v0.14.9 a slip moves out of the way of a first-meet name tag: on iPhone 13 landscape (English) and desktop 1280×720 (繁), with a stunned ink dot wearing a first-meet tag, a slip anchored to an element that is born right on the tag floats up elsewhere at once (clear of the tag, the controls, other text, the HUD that is read such as the status box and the bars, and the player, on screen) and stays there every frame; a slip beside the player that a first-meet tag lands on moves the next frame; a plain name tag landing on it does not move it; on iPhone 13, after three moves it hides instead, does not count time or fade while hidden, comes back in place 0.3 s after the tag leaves and then lasts what it had left; if a later slip took its place meanwhile, it comes back somewhere clean instead; a slip born on top of another slip moves off it at once; a first-time tip born on the tag with nowhere to go starts hidden, and when play stops (the level ends) it is dropped and not counted as said, while a visible slip stays; an unseen new-characters slip dropped by going home gives its characters back (not taught), the others stay taught; no page errors', eb.length === 0, eb.length ? eb.slice(0, 8) : seen);
  }
  // ---- v0.14.10 小紙籤一擺就讓開介面（使用者：「好的要修」——問的是：下一版要不要修第 2 點，讓「這一關的新字」一開始就擺在不壓狀態框、命墨維和塗的命條的地方？）：
  //      甲 第一代 SE 橫拿英文四維入（改前那張整局壓著狀態框五成七、命墨維兩成二，還擦到右上那排鈕）：畫面小，哪裡都有東西，「這一關的新字」一露面就不壓狀態框、命墨維、塗的命條
  //         （每一塊不過 24 平方點）、不壓要按的、不壓別的字、不蓋人、整張在畫面裡（角上的小圖可以壓一角），是露面以前就挪好的（原處壓到介面）；露面以後 1.5 息裡不再挪；
  //      乙 iPhone 13 橫拿繁體四維歸（改前塗的命條一出來就被蓋掉七成七）：命條出來以前就讓開它要出來的地方——命條出來以後不疊、也沒挪；
  //      丙 電腦 1280×720 繁體二維正面：原處乾淨就照原處，不挪；
  //      丁 電腦：指著人的小紙籤擺好以後，狀態框挪過來疊在它正中——0.5 息內換到不壓介面的地方，之後不跳回去；
  //      戊 電腦：狀態框放大蓋滿畫面（哪裡都不乾淨）——小紙籤照舊看得見、不收起來、不來回跳、也不一直找；
  //      己 第一代 SE 越南文四維歸：擺得下的地方都壓到塗的命條、狀態框或命墨維的正中——「這一關的新字」一次都沒露面就收掉，那幾個字當作沒教過（下次再說）
  //      （v0.14.11 起手機上的新字改由字表鈕上的「新」說，甲乙己的網址帶 newslip=1，照舊拿「這一關的新字」紙籤量讓開介面：別的第一次提示在手機上照舊是小紙籤） ----
  {
    const eb = [], seen = {};
    const G10 = (id) => {   // 這張小紙籤擺在哪、露面了沒有、露面以前與以後各挪了幾次；跟介面上讀的每一塊各疊多少、跟要按的、別的字、人各疊多少
      const $ = (x) => document.getElementById(x), d = document.querySelector('#slips .slip[data-tip="' + id + '"]'); if (!d) return null;
      const box = (el) => { if (!el || el.classList.contains('hidden') || !el.getClientRects().length) return null; const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0 ? { l: q.left, t: q.top, r: q.right, b: q.bottom } : null; };
      const ov = (a, c) => Math.max(0, Math.min(a.r, c.r) - Math.max(a.l, c.l)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.t, c.t));
      const l = parseFloat(d.style.left) || 0, t = parseFloat(d.style.top) || 0, q = { l, t, r: l + d.offsetWidth, b: t + d.offsetHeight }, soft = {};
      for (const k of ['bars', 'bossbar', 'brush', 'copybook', 'gapbar', 'status', 'seal']) { const b = box($(k)), a = b ? ov(q, b) : 0; if (a) soft[k] = Math.round(a); }
      const cv = $('world').getBoundingClientRect();
      (ZHAN.render.slipBox || []).forEach((m, i) => { const a = ov(q, { l: cv.left + m.l, t: cv.top + m.t, r: cv.left + m.r, b: cv.top + m.b }); if (a) soft['mini' + i] = Math.round(a); });
      let hard = 0, text = 0;
      for (const el of ['strokebar', 'tleft', 'tdash', 'coach', 'prologue', 'keys', 'lookbar'].map($).concat(document.querySelector('#topright .hudbtns'))) { const b = box(el); if (b) hard += ov(q, b); }
      for (const el of document.querySelectorAll('#slips .slip, #lore .slip, #toasts > *')) { if (el === d || el.classList.contains('out') || el.style.visibility === 'hidden') continue; const b = box(el); if (b) text += ov(q, b); }
      const y = ZHAN.render.you; let you = 0, mid = false;
      if (y) { const px = cv.left + y[0], py = cv.top + y[1]; you = ov(q, { l: px - y[2], t: py - y[2], r: px + y[2], b: py + y[2] }) / Math.max(1, 4 * y[2] * y[2]); mid = px >= q.l && px <= q.r && py >= q.t && py <= q.b; }
      return { l, t, w: q.r - q.l, h: q.b - q.t, shown: d.style.visibility !== 'hidden' && !d._hhold && !d._wait && !d._ytag && !d.classList.contains('out'), ytag: !!d._ytag, out: d.classList.contains('out'),
        hp: d._hp || 0, hn: d._hn || 0, hk: d._hk || 0, yn: d._yn || 0, yp: d._yp ? d._yp.map(Math.round) : null,
        soft, softMax: Math.max(0, ...Object.values(soft)), hard: Math.round(hard), text: Math.round(text), you: +you.toFixed(3), mid, inView: q.l >= 0 && q.t >= 0 && q.r <= innerWidth && q.b <= innerHeight };
    };
    const clean = (g) => !!g && g.shown && g.softMax <= 24 && g.hard === 0 && g.text <= 24 && g.you < 0.25 && !g.mid && g.inView;
    const keyClean = (g) => !!g && g.shown && ['status', 'bars', 'bossbar'].every(k => (g.soft[k] || 0) <= 24) && g.hard === 0 && g.text <= 24 && g.you < 0.25 && !g.mid && g.inView;   // 第一代 SE 沒有全乾淨的地方：使用者點名的三塊、要按的、別的字、人一樣不碰（角上的小圖可以壓一角）
    const seenAll = (p) => p.evaluate(() => {   // 每種敵都算見過：不掛初見名籤（這一段量的是讓開介面，不要被 v0.14.9 的讓開初見名籤收起來）
      const o = JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}'); for (const k of ['dot2', 'line2', 'glyph2', 'boss2', 'dot3', 'float', 'shoot', 'shield', 'ghost']) o['meet:' + k] = 1;
      localStorage.setItem('xieyi.zhan.tips', JSON.stringify(o)); ZHAN.ui.state.meetSeen = null;
    });
    const shownNew = (p) => p.waitForFunction(() => { const d = document.querySelector('#slips .slip[data-tip="newchars"]'); return !!d && d.style.visibility !== 'hidden' && !d._hhold && !d._wait && !d._ytag && !d.classList.contains('out'); }, null, { timeout: 15000, polling: 'raf' }).then(() => true, () => false);
    const frames10 = (p, n) => p.evaluate((n) => new Promise(res => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    // 甲
    {
      const dn = 'iPhone SE en 4D', { ctx, p, errs } = await page8(devs8['iPhone SE landscape'], 'en', '?autostart=1&diff=normal&dim=4&page=0&newslip=1');
      await seenAll(p);
      if (!await shownNew(p)) eb.push(dn + ': the new-characters slip never showed');
      else {
        const a0 = await p.evaluate(G10, 'newchars'), track = [];
        for (let i = 0; i < 15; i++) { await p.waitForTimeout(100); const g = await p.evaluate(G10, 'newchars'); if (!g || !g.shown) break; track.push(g); }
        const moved = track.filter(g => g.l !== a0.l || g.t !== a0.t), dirty = track.filter(g => !keyClean(g));
        if (!keyClean(a0) || a0.hp < 1 || a0.hn || moved.length || dirty.length || track.length < 10) eb.push(dn + ' A: ' + JSON.stringify({ a0, n: track.length, moved: moved.slice(0, 2), dirty: dirty.slice(0, 2) }));
        seen[dn] = 'shown at ' + a0.l + ',' + a0.t + ' after ' + a0.hp + ' move(s) while hidden, overlap ' + JSON.stringify(a0.soft) + ' px², unmoved for ' + track.length * 100 + ' ms';
      }
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    // 乙
    {
      const dn = 'iPhone 13 繁 4D 歸', { ctx, p, errs } = await page8(devs8['iPhone 13 landscape'], 'hant', '?autostart=1&diff=normal&dim=4&page=2&newslip=1');
      await seenAll(p);
      if (!await shownNew(p)) eb.push(dn + ': the new-characters slip never showed');
      else {
        const b0 = await p.evaluate(G10, 'newchars'), up0 = await p.evaluate(() => !document.getElementById('bossbar').classList.contains('hidden'));
        const up = await p.waitForFunction(() => !document.getElementById('bossbar').classList.contains('hidden'), null, { timeout: 15000, polling: 'raf' }).then(() => true, () => false);
        await p.waitForTimeout(200);
        const b1 = await p.evaluate(G10, 'newchars');
        if (up0 || !up || !clean(b0) || !clean(b1) || (b1.soft.bossbar || 0) > 24 || b1.l !== b0.l || b1.t !== b0.t || b1.hn) eb.push(dn + ' B: ' + JSON.stringify({ up0, up, b0, b1 }));
        seen[dn] = 'placed at ' + b0.l + ',' + b0.t + ' before the boss bar came; boss-bar overlap after ' + (b1 ? b1.soft.bossbar || 0 : '-') + ' px², moves after showing ' + (b1 ? b1.hn : '-');
      }
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    // 己
    {
      // v0.14.12 原本用越南文：右上那排鈕收窄留白、不再折成兩行以後，越南文四維歸有了乾淨的地方（§2.71）。英文四維歸 v0.14.11、v0.14.12 都擺不開，改用它
      const dn = 'iPhone SE en 4D 歸', { ctx, p, errs } = await page8(devs8['iPhone SE landscape'], 'en', '?autostart=1&diff=normal&dim=4&page=2&newslip=1');
      await seenAll(p);
      const born = await p.waitForFunction(() => { const d = document.querySelector('#slips .slip[data-tip="newchars"]'); return d && d._chars ? d._chars.slice() : false; }, null, { timeout: 15000, polling: 'raf' }).then(h => h.jsonValue(), () => null);
      const st = born && await p.evaluate(() => new Promise(res => {   // 照它 6 息：露面過幾幀、還在不在、收掉了幾張、教過的字
        const t0 = performance.now(); let shown = 0;
        const f = () => {
          const d = document.querySelector('#slips .slip[data-tip="newchars"]');
          if (d && d.style.visibility !== 'hidden' && !d._hhold && !d._wait && !d._ytag && !d.classList.contains('out')) shown++;
          if (performance.now() - t0 > 6000) return res({ shown, there: !!d, gone: ZHAN.ui.state.slipGone || 0, taught: JSON.parse(localStorage.getItem('xieyi.zhan.taught') || '[]') });
          requestAnimationFrame(f);
        };
        f();
      }));
      if (!born || !st || st.shown || st.there || st.gone < 1 || born.some(c => st.taught.indexOf(c) >= 0)) eb.push(dn + ' F (nowhere clear of the three): ' + JSON.stringify({ born, st }));
      seen[dn + ' F'] = born && st ? 'never shown, dropped (' + st.gone + '), ' + born.length + ' character(s) handed back for next time' : '-';
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    // 丙、丁、戊
    {
      const dn = 'desk 1280 繁', { ctx, p, errs } = await page8({ viewport: { width: 1280, height: 720 } }, 'hant', '?autostart=1&diff=normal&dim=2&page=0');
      await seenAll(p);
      if (!await shownNew(p)) eb.push(dn + ': the new-characters slip never showed');
      else {
        const c0 = await p.evaluate(G10, 'newchars'); await p.waitForTimeout(600); const c1 = await p.evaluate(G10, 'newchars');
        if (!clean(c0) || c0.hp || c0.hn || c0.yp || !c1 || c1.l !== c0.l || c1.t !== c0.t || c1.hn) eb.push(dn + ' C (a clean spot stays put): ' + JSON.stringify({ c0, c1 }));
        seen[dn + ' C'] = 'stayed at ' + c0.l + ',' + c0.t;
      }
      await p.evaluate(() => {   // 清場、不再出陣、收掉提示與紙籤
        const g = ZHAN.game; g.foes = []; g.hz = []; g.introT = 1e9; ZHAN.ui.tagClear();
        document.getElementById('slips').innerHTML = ''; document.getElementById('lore').innerHTML = ''; ZHAN.ui.state.loreDue = null;
        ZHAN.ui.slip('筆散了：這幾筆在這一關寫不成字，散掉了，不耗墨。', 'you', 'htestD');
      });
      await frames10(p, 4);
      const d0 = await p.evaluate(G10, 'htestD');
      await p.evaluate(() => {   // 把狀態框挪過來，正中疊在這張紙籤正中（translate：不動它在右上那一欄裡的位置，紙照舊）
        const st = document.getElementById('status'), d = document.querySelector('#slips .slip[data-tip="htestD"]'), S = st.getBoundingClientRect(), k = S.width / st.offsetWidth || 1;
        const l = parseFloat(d.style.left), t = parseFloat(d.style.top);
        st.style.translate = Math.round((l + d.offsetWidth / 2 - (S.left + S.right) / 2) / k) + 'px ' + Math.round((t + d.offsetHeight / 2 - (S.top + S.bottom) / 2) / k) + 'px'; window.__tD = performance.now();
      });
      const dt = await p.waitForFunction(() => { const d = document.querySelector('#slips .slip[data-tip="htestD"]'); return d && d._hn >= 1 ? Math.round(performance.now() - window.__tD) : false; }, null, { timeout: 3000, polling: 'raf' }).then(h => h.jsonValue(), () => null);
      const d1 = await p.evaluate(G10, 'htestD'); await p.waitForTimeout(700); const d2 = await p.evaluate(G10, 'htestD');
      if (!d0 || !d0.shown || dt === null || dt > 500 || !clean(d1) || (d1.l === d0.l && d1.t === d0.t) || !d2 || d2.l !== d1.l || d2.t !== d1.t || !clean(d2)) eb.push(dn + ' D (the status box moves onto a slip): ' + JSON.stringify({ d0, dt, d1, d2 }));
      seen[dn + ' D'] = 'moved ' + dt + ' ms after the status box came onto it, from ' + (d0 ? d0.l + ',' + d0.t : '-') + ' to ' + (d1 ? d1.l + ',' + d1.t : '-') + ', stayed';
      await p.evaluate(() => {   // 狀態框放回去；另一張指著人的紙籤擺好以後，狀態框從右上角放大四十倍蓋滿畫面
        const st = document.getElementById('status'); st.style.translate = ''; document.getElementById('slips').innerHTML = '';
        ZHAN.ui.slip('墨不夠了：每寫成一個字都要耗墨，墨會慢慢回來。這張紙籤長一點，亮久一點。', 'you', 'htestE');
      });
      await frames10(p, 4);
      const e0 = await p.evaluate(G10, 'htestE');
      await p.evaluate(() => { const st = document.getElementById('status'); st.style.transformOrigin = '50% 50%'; st.style.scale = '60'; });
      const track = [];
      for (let i = 0; i < 12; i++) { await p.waitForTimeout(100); track.push(await p.evaluate(G10, 'htestE')); }
      const full = await p.evaluate(() => { const S = document.getElementById('status').getBoundingClientRect(); return S.left <= 0 && S.top <= 0 && S.right >= innerWidth && S.bottom >= innerHeight; });
      await p.evaluate(() => { const st = document.getElementById('status'); st.style.scale = ''; st.style.transformOrigin = ''; });
      const bad = track.filter(g => !g || !g.shown || g.ytag || g.l !== e0.l || g.t !== e0.t || g.hn !== e0.hn);
      if (!e0 || !e0.shown || !full || bad.length || track[track.length - 1].hk - e0.hk > 1 || !(track[track.length - 1].soft.status > 1000)) eb.push(dn + ' E (nowhere clean): ' + JSON.stringify({ e0, full, bad: bad.slice(0, 2), last: track[track.length - 1] }));
      seen[dn + ' E'] = 'with the status box over everything it stayed visible at ' + (e0 ? e0.l + ',' + e0.t : '-') + ', searched ' + (track[track.length - 1].hk - (e0 ? e0.hk : 0)) + '×';
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    ok('v0.14.10 a slip is placed clear of the HUD from the start: on the first-gen iPhone SE landscape (English, 4D), where nowhere is fully clear, the new-characters slip shows up already moved off its old spot under the Chars button, clear of the status box, the bars and the boss bar (each ≤ 24 px²), the controls, other text and the player, fully on screen (a corner minimap may be partly covered), and stays put for 1.5 s; on iPhone 13 landscape (繁, 4D 歸) it is placed clear of where the boss bar will appear before the bar comes, so it neither covers nor moves when it does; on desktop 1280×720 a clean spot stays put; a slip beside the player that the status box is moved onto moves clear within 0.5 s and does not jump back; with the status box scaled over the whole screen the slip stays visible where it is and does not keep searching; on the first-gen iPhone SE in English (4D 歸; Vietnamese used to be the case, but since v0.14.12 its button row no longer wraps and a clean spot opens up), where every spot that fits covers the middle of the boss bar, the status box or the bars, the slip is dropped without ever showing and its characters are handed back to be taught next time; no page errors', eb.length === 0, eb.length ? eb.slice(0, 8) : seen);
  }
  // ---- v0.14.11 手機上不用紙籤說新字（使用者：「要的 但請一下子就修改好，不要老是返工」——問的是：手機上不再用紙籤說新字，改在右上「字表」鈕上加一個「新」字的小記號，
  //      點開就是這一關的新字）：
  //      甲 iPhone 13 橫拿 × 繁英日越、第一代 SE 繁越，一維承（教過十人二卜，新字八入）、第一代 SE 越南文三維坤：一關從頭到尾沒有「這一關的新字」紙籤；
  //         字表鈕亮「新」（字跟字表裡的「新」一樣、四語各自的字），13 點，從畫面上緣垂到鈕上（上緣在畫面裡、停在鈕上的字上面、整枚在鈕的左右之間）；
  //         亮著、收掉、再亮，鈕列、狀態框、紙都不動；那幾個字在說的那一刻就算教過；點字表：打開字表、新字排在最前面、標著「新」（13 點），記號收掉、關上以後不再亮；
  //         同一關重新載入不再亮、也不出紙籤；
  //      乙 iPhone 13 繁體：亮著時換成英文，記號跟著換成 new；少動時沒有動畫，全開時有；
  //      丙 iPhone 13 繁體：沒點開就換到下一關（合）：記號換成這一關的新字；回到主頁不亮；續卷回到同一關照舊亮；
  //      丁 新字三個以上、筆順教程照舊自動跳出（手機）：跳出來的那一面新字排前面，關上以後不亮記號，再點字表新字照樣排前面、標「新」；
  //      戊 網址 newslip=1：手機上照舊出紙籤、不亮記號；電腦 1280×720、iPad Mini 照舊出紙籤、不亮記號，點開字表新字排前面、標「新」；
  //      己 iPhone 13 繁體二維正面（網址跳關、沒有章卡）亮著時，暫停面板「再看一次教學」再開的卡上新字標著「新」，記號一起收掉 ----
  {
    const eb = [], seen = {}, W11 = { hant: '新', en: 'new', ja: '新', vi: 'mới' };
    // 新開一頁：照 INIT8，再設教過的字（同一頁重新載入不再設）、勾不勾筆順教程自動跳出，從第一幀起數「這一關的新字」紙籤出現過幾幀
    async function page11(opts, lang, q, extra) {
      const ctx = await browser.newContext(Object.assign({ locale: 'zh-TW' }, opts)), p = await ctx.newPage(), errs = [];
      p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
      await p.addInitScript(INIT8, lang);
      await p.addInitScript((x) => {
        try { if (!sessionStorage.getItem('t11')) { sessionStorage.setItem('t11', '1'); localStorage.setItem('xieyi.zhan.taught', JSON.stringify(x.taught)); if (x.lesson) localStorage.setItem('xieyi.zhan.lesson', x.lesson); } } catch (e) {}
        window.__nc = 0; const f = () => { if (document.querySelector('#slips .slip[data-tip="newchars"]')) window.__nc++; requestAnimationFrame(f); }; requestAnimationFrame(f);
      }, Object.assign({ taught: ['十', '人', '二', '卜'] }, extra || {}));
      await p.goto(base + q, { waitUntil: 'load' });
      await p.waitForFunction(() => window.ZHAN && ZHAN.game && ZHAN.game.state === 'play', null, { timeout: 15000 });
      return { ctx, p, errs };
    }
    const frames11 = (p, n) => p.evaluate((n) => new Promise(res => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    // 記號的樣子：有沒有亮、字、字級、垂下來那一枚的框（::after 絕對定位在鈕的內框裡）、鈕上的字的字身上緣
    const NM = () => {
      const b = document.getElementById('btn-chars'), cs = getComputedStyle(b, '::after'), r = b.getBoundingClientRect(), on = b.classList.contains('hasnew') && cs.content !== 'none';
      const rg = document.createRange(); rg.selectNodeContents(b); const tx = rg.getBoundingClientRect(), bfs = parseFloat(getComputedStyle(b).fontSize);
      const bs = getComputedStyle(b), bl = parseFloat(bs.borderLeftWidth) || 0, br = parseFloat(bs.borderRightWidth) || 0, bt = parseFloat(bs.borderTopWidth) || 0, px = (k) => parseFloat(cs[k]) || 0;
      const w = px('width') + px('paddingLeft') + px('paddingRight'), h = px('height') + px('paddingTop') + px('paddingBottom');   // ::after 是 content-box（* 的 border-box 管不到偽元素）
      const right = r.right - br - px('right'), top = r.top + bt + px('top');
      return { on, content: cs.content, fs: parseFloat(cs.fontSize), anim: cs.animationName, tab: { l: +(right - w).toFixed(1), t: +top.toFixed(1), r: +right.toFixed(1), b: +(top + h).toFixed(1) },
        btn: { l: r.left + bl, t: r.top, r: r.right, b: r.bottom }, emTop: +(tx.top + (tx.height - bfs) / 2).toFixed(1), vw: innerWidth };
    };
    const tabOk = (m, word) => m && m.on && m.content === JSON.stringify(word) && m.fs >= 12.95 && m.tab.t >= -0.5 && m.tab.b <= m.emTop + 0.5 && m.tab.l >= m.btn.l - 0.5 && m.tab.r <= m.btn.r + 0.5 && m.tab.r <= m.vw;
    // 版面：紙、鈕列、狀態框、排法
    const LAY = () => { const R = ZHAN.render, q = (el) => { const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(v => Math.round(v)).join(','); };
      return [R.T.toFixed(3), Math.round(R.ox), Math.round(R.oy), document.documentElement.classList.contains('tstack'), q(document.querySelector('#topright .hudbtns')), q(document.getElementById('status')), q(document.getElementById('strokebar'))].join(' | '); };
    const relayout = (p) => p.evaluate(() => { if (window.TOUCH) TOUCH.sig = ''; });
    // 甲
    for (const [dev, lang, q] of [['iPhone 13 landscape', 'hant', 'dim=1&page=1'], ['iPhone 13 landscape', 'en', 'dim=1&page=1'], ['iPhone 13 landscape', 'ja', 'dim=1&page=1'], ['iPhone 13 landscape', 'vi', 'dim=1&page=1'],
                                  ['iPhone SE landscape', 'hant', 'dim=1&page=1'], ['iPhone SE landscape', 'vi', 'dim=1&page=1'], ['iPhone SE landscape', 'vi', 'dim=3&page=0']]) {
      const dn = dev.replace(' landscape', '') + ' ' + lang + ' ' + q, { ctx, p, errs } = await page11(devs8[dev], lang, '?autostart=1&diff=normal&' + q);
      const lit = await p.waitForFunction(() => document.getElementById('btn-chars').classList.contains('hasnew'), null, { timeout: 8000, polling: 'raf' }).then(() => true, () => false);
      await p.waitForTimeout(1800);   // 垂下來、晃完；開場那幾幀介面還在挪
      const m0 = await p.evaluate(NM), want = await p.evaluate(() => ZHAN.game.levelChars().filter(c => ['十', '人', '二', '卜'].indexOf(c) < 0));
      const rec = await p.evaluate(() => ZHAN.ui.state.newMark), taught = await p.evaluate(() => JSON.parse(localStorage.getItem('xieyi.zhan.taught') || '[]'));
      if (!lit || !tabOk(m0, W11[lang])) eb.push(dn + ' A the mark: ' + JSON.stringify({ lit, m0 }));
      if (!rec || rec.chars.join('') !== want.join('') || want.some(c => taught.indexOf(c) < 0)) eb.push(dn + ' A recorded/taught: ' + JSON.stringify({ rec, want, taught }));
      // 亮著、收掉、再亮：版面一樣
      let L1, L0, L2, m1, m2;
      for (let k = 0; k < 2; k++) {   // 狀態框剛好在這時多一行（第一陣出來）也會換排法：不一樣就整組再量一次，真的是記號挪的會兩次都不一樣
        await relayout(p); await frames11(p, 3); L1 = await p.evaluate(LAY);
        await p.evaluate(() => { ZHAN.ui.state.newMark.lit = false; }); await frames11(p, 2); await relayout(p); await frames11(p, 3); L0 = await p.evaluate(LAY); m1 = await p.evaluate(NM);
        await p.evaluate(() => { ZHAN.ui.state.newMark.lit = true; }); await frames11(p, 2); await relayout(p); await frames11(p, 3); L2 = await p.evaluate(LAY); m2 = await p.evaluate(NM);
        if (L0 === L1 && L2 === L1) break;
      }
      if (L0 !== L1 || L2 !== L1 || m1.on || !m2.on) eb.push(dn + ' A the layout moves with the mark: ' + JSON.stringify({ L1, L0, L2, off: m1.on, on: m2.on }));
      // 點字表
      if (q === 'dim=1&page=1') {
        await p.click('#btn-chars'); await p.waitForTimeout(250);
        const op = await p.evaluate(() => ({ panel: ZHAN.ui.state.panel, has: document.getElementById('btn-chars').classList.contains('hasnew'), cards: [...document.querySelectorAll('#lesson .lcard')].map(c => ({ ch: c.dataset.ch, isNew: c.classList.contains('new'), tag: (c.querySelector('.lnew') || {}).textContent || '', fs: c.querySelector('.lnew') ? parseFloat(getComputedStyle(c.querySelector('.lnew')).fontSize) : 0 })) }));
        const head = op.cards.slice(0, want.length);
        if (op.panel !== 'lesson' || op.has || head.map(c => c.ch).join('') !== want.join('') || head.some(c => !c.isNew || c.tag !== W11[lang] || c.fs < 12.95) || op.cards.slice(want.length).some(c => c.isNew)) eb.push(dn + ' A opening Chars: ' + JSON.stringify(op));
        await p.click('#lesson-go'); await p.waitForTimeout(400);
        const cl = await p.evaluate(NM); if (cl.on) eb.push(dn + ' A the mark came back after closing Chars');
        await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.ZHAN && ZHAN.game && ZHAN.game.state === 'play', null, { timeout: 15000 }); await p.waitForTimeout(1500);
        const rl = await p.evaluate(() => ({ on: document.getElementById('btn-chars').classList.contains('hasnew'), nc: window.__nc }));
        if (rl.on || rl.nc) eb.push(dn + ' A reloading the same level: ' + JSON.stringify(rl));
      }
      const nc = await p.evaluate(() => window.__nc);
      if (nc) eb.push(dn + ' A a new-characters slip showed on a phone (' + nc + ' frames)');
      seen[dn] = 'mark ' + JSON.stringify(m0.content) + ' ' + m0.fs + ' px at ' + m0.tab.l + ',' + m0.tab.t + '–' + m0.tab.r + ',' + m0.tab.b + ' (label from ' + m0.emTop + '), layout unchanged ' + (L0 === L1 && L2 === L1);
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    // 乙、丙
    {
      const dn = 'iPhone 13 hant', { ctx, p, errs } = await page11(devs8['iPhone 13 landscape'], 'hant', '?autostart=1&diff=normal&dim=1&page=1');
      await p.waitForFunction(() => document.getElementById('btn-chars').classList.contains('hasnew'), null, { timeout: 8000, polling: 'raf' }).catch(() => {});
      await p.evaluate(() => EN.set('en')); await frames11(p, 3); const e1 = await p.evaluate(NM);
      await p.evaluate(() => EN.set('')); await frames11(p, 3); const e2 = await p.evaluate(NM);
      if (!tabOk(e1, 'new') || !tabOk(e2, '新')) eb.push(dn + ' B switching language: ' + JSON.stringify({ e1, e2 }));
      const mo = {};
      for (const k of ['less', 'full']) { await p.evaluate((k) => { MOTION.set(k); const m = ZHAN.ui.state.newMark; m.lit = false; }, k); await frames11(p, 2); await p.evaluate(() => { ZHAN.ui.state.newMark.lit = true; }); await frames11(p, 2); mo[k] = (await p.evaluate(NM)).anim; }
      await p.evaluate(() => MOTION.set(''));
      if (mo.less !== 'none' || mo.full !== 'newmark') eb.push(dn + ' B motion: ' + JSON.stringify(mo));
      // 丙：沒點開就換到下一關
      const t0 = await p.evaluate(() => JSON.parse(localStorage.getItem('xieyi.zhan.taught') || '[]'));
      await p.evaluate(() => ZHAN.game.enterLevel(2, {}));
      const lit2 = await p.waitForFunction(() => { const m = ZHAN.ui.state.newMark; return m && /\.1\.2$/.test(m.key) && document.getElementById('btn-chars').classList.contains('hasnew'); }, null, { timeout: 8000, polling: 'raf' }).then(() => true, () => false);
      const c2 = await p.evaluate((t0) => ({ rec: ZHAN.ui.state.newMark, want: ZHAN.game.levelChars().filter(c => t0.indexOf(c) < 0) }), t0);
      if (!lit2 || !c2.rec || c2.rec.chars.join('') !== c2.want.join('')) eb.push(dn + ' C next level: ' + JSON.stringify({ lit2, c2 }));
      await p.evaluate(() => ZHAN.ui.goHome()); await frames11(p, 3);
      const h = await p.evaluate(() => ({ state: ZHAN.game.state, vis: (() => { const b = document.getElementById('btn-chars'); return b.classList.contains('hasnew') && !!b.offsetParent; })() }));
      await p.evaluate(() => ZHAN.ui.begin(true)); await p.waitForTimeout(600);
      const back = await p.evaluate(() => ({ key: ZHAN.ui.state.newMark && ZHAN.ui.state.newMark.key, page: ZHAN.game.run.page, dim: ZHAN.game.dim, on: document.getElementById('btn-chars').classList.contains('hasnew'), nc: window.__nc }));
      if (h.state !== 'start' || h.vis || !back.on || back.dim !== 1 || back.page !== 2 || back.nc) eb.push(dn + ' C home and back: ' + JSON.stringify({ h, back }));
      seen[dn + ' B/C'] = 'en ' + e1.content + ', motion ' + JSON.stringify(mo) + ', next level ' + (c2.rec ? c2.rec.chars.join('') : '-') + ', after going home and back ' + (back.on ? 'still lit' : 'off');
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    // 丁：新字三個以上、筆順教程照舊自動跳出
    {
      const dn = 'iPhone 13 hant auto lesson', { ctx, p, errs } = await page11(devs8['iPhone 13 landscape'], 'hant', '?autostart=1&diff=normal&dim=1&page=2', { lesson: 'on' });
      const up = await p.waitForFunction(() => ZHAN.ui.state.panel === 'lesson', null, { timeout: 8000, polling: 'raf' }).then(() => true, () => false);
      const want = await p.evaluate(() => ZHAN.ui.state.newMark ? ZHAN.ui.state.newMark.chars : null);
      const a1 = await p.evaluate(() => [...document.querySelectorAll('#lesson .lcard')].map(c => c.dataset.ch + (c.classList.contains('new') ? '*' : '')).join(' '));
      await p.click('#lesson-go'); await p.waitForTimeout(500);
      const m = await p.evaluate(NM);
      await p.click('#btn-chars'); await p.waitForTimeout(250);
      const a2 = await p.evaluate(() => [...document.querySelectorAll('#lesson .lcard')].map(c => c.dataset.ch + (c.classList.contains('new') ? '*' : '')).join(' '));
      const exp = want ? want.map(c => c + '*').join(' ') : '?';
      if (!up || !want || want.length < 3 || !a1.startsWith(exp) || !a2.startsWith(exp) || m.on || a1.split(' ').filter(s => s.endsWith('*')).length !== want.length) eb.push(dn + ' D: ' + JSON.stringify({ up, want, a1, a2, on: m.on }));
      seen[dn] = 'popped up with ' + a1 + '; no mark after; Chars again ' + a2;
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    // 己
    {
      const dn = 'iPhone 13 hant 2D replay', { ctx, p, errs } = await page11(devs8['iPhone 13 landscape'], 'hant', '?autostart=1&diff=normal&dim=2&page=0');
      const lit = await p.waitForFunction(() => document.getElementById('btn-chars').classList.contains('hasnew'), null, { timeout: 8000, polling: 'raf' }).then(() => true, () => false);
      const want = await p.evaluate(() => ZHAN.ui.state.newMark ? ZHAN.ui.state.newMark.chars.join('') : '');
      await p.evaluate(() => ZHAN.ui.replayTeach()); await p.waitForTimeout(300);
      const c = await p.evaluate(() => ({ panel: ZHAN.ui.state.panel, tagged: [...document.querySelectorAll('#dimcard .cardchars .lcard.new')].map(e => e.dataset.ch).join(''), on: document.getElementById('btn-chars').classList.contains('hasnew') }));
      if (!lit || !want || c.panel !== 'dimcard' || c.tagged.split('').sort().join('') !== want.split('').sort().join('') || c.on) eb.push(dn + ': ' + JSON.stringify({ lit, want, c }));
      seen[dn] = 'card tags ' + c.tagged + ', mark ' + (c.on ? 'still on' : 'off');
      if (errs.length) eb.push(dn + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    // 戊
    for (const [nm, opts, q] of [['iPhone 13 newslip=1', devs8['iPhone 13 landscape'], '&newslip=1'], ['desk 1280', { viewport: { width: 1280, height: 720 } }, ''], ['iPad Mini', devs8['iPad Mini landscape'], '']]) {
      const { ctx, p, errs } = await page11(opts, 'hant', '?autostart=1&diff=normal&dim=1&page=1' + q);
      const got = await p.waitForFunction(() => window.__nc > 0, null, { timeout: 8000, polling: 'raf' }).then(() => true, () => false);
      await p.waitForTimeout(500);
      const m = await p.evaluate(NM);
      await p.evaluate(() => document.getElementById('btn-chars').click()); await p.waitForTimeout(250);
      const a = await p.evaluate(() => [...document.querySelectorAll('#lesson .lcard')].map(c => c.dataset.ch + (c.classList.contains('new') ? '*' : '')).join(' '));
      if (!got || m.on || !a.startsWith('八* 入*') || (a.match(/\*/g) || []).length !== 2) eb.push(nm + ' E: ' + JSON.stringify({ got, on: m.on, a }));
      seen[nm] = (got ? 'slip' : 'NO slip') + ', mark ' + (m.on ? 'ON' : 'off') + ', Chars ' + a;
      if (errs.length) eb.push(nm + ' ' + errs.slice(0, 2).join(' / '));
      await ctx.close();
    }
    ok('v0.14.11 on phones new characters are announced by a 「新」 hanging on the Chars button instead of a slip: on iPhone 13 landscape (繁 English 日本語 Tiếng Việt) and the first-gen iPhone SE (繁, Vietnamese, 1D and 3D) no new-characters slip ever shows; the Chars button carries 新 / new / 新 / mới at 13 px, hanging from the top edge of the screen onto the button without reaching its label and without moving the button bar, the status box or the paper (lit, unlit, lit again); the characters count as taught as soon as it shows; tapping Chars opens the list with the new ones first, tagged in the same word at 13 px, and the mark goes away for good (also after reloading the same level); it follows a language switch, has no animation under reduced motion; moving on to the next level unopened re-marks with that level’s new characters, it hides on the home page and comes back when the run continues at the same level; with three or more new characters the auto lesson still pops up (new ones first) and leaves no mark; with newslip=1, on a desktop and on an iPad Mini the slip is still used and the list still puts the new ones first; a card reopened from the pause panel shows the new ones tagged and clears the mark', eb.length === 0, eb.length ? eb.slice(0, 6) : seen);
  }
  // v0.13.12 暫停面板在手機橫拿照《墨畫蒼生》的中卡分頁：左欄（暫停、繼續、設定、難度、存檔、看看四周…回到主頁）、右邊是選著的那一頁；每一頁、每種文字都不用捲
  const pz = [];
  for (const dev of ['iPhone 13 landscape', 'iPhone 13 Mini landscape', 'Pixel 9 landscape']) for (const lang of ['hant', 'en', 'ja', 'vi']) {
    const t = await page8(devs8[dev], lang, '?autostart=1&dim=2&page=0&diff=normal'); await t.p.waitForTimeout(900);
    await t.p.evaluate(() => { ZHAN.ui.closePanel(); ZHAN.ui.setPause(true); }); await t.p.waitForTimeout(250);
    for (const pg of ['set', 'diff', 'save']) {
      const r = await t.p.evaluate((pg) => {
        ZHAN.ui.pausePage(pg);
        const rail = document.getElementById('prail'), on = document.querySelector('#pause .ppage.on'), a = rail.getBoundingClientRect(), b = on.getBoundingClientRect();
        return { pg: on.id, rail: rail.scrollHeight - rail.clientHeight, page: on.scrollHeight - on.clientHeight, cols: a.right <= b.left + 1 && Math.abs(a.top - b.top) < 4, inView: b.bottom <= innerHeight + 1 && a.bottom <= innerHeight + 1 };
      }, pg);
      if (r.pg !== 'ppg-' + pg || r.rail > 1 || r.page > 1 || !r.cols || !r.inView) pz.push(dev + ' ' + lang + ' ' + JSON.stringify(r));
    }
    await t.ctx.close();
  }
  ok('v0.13.12 phone landscape pause panel (after 《墨畫蒼生》: a left rail and the picked page on the right): 設定, 難度 and 存檔 each fit without scrolling in 繁 English 日本語 Tiếng Việt on iPhone 13, iPhone 13 mini and Pixel 9', pz.length === 0, pz);
  {
    const t = await page8(devs8['iPhone 13 landscape'], 'en'); await t.p.evaluate(SAVES8, false); await t.p.reload({ waitUntil: 'load' }); await t.p.waitForFunction(() => window.ZHAN && window.ZHAN.game); await t.p.waitForTimeout(900);
    await t.p.click('#btn-saves'); await t.p.waitForTimeout(200);
    const rowOk = await t.p.evaluate(() => { const pn = document.querySelector('#savepanel .panel'), s = [...document.querySelectorAll('#slots .slot')].map(e => e.getBoundingClientRect()), top = document.elementFromPoint(s[1].left + s[1].width / 2, s[1].top + 8); return s.length === 4 && s.every(r => Math.abs(r.top - s[0].top) < 2 && r.bottom <= innerHeight) && pn.scrollHeight <= pn.clientHeight + 1 && !!top && !!top.closest('#savepanel'); });
    await t.p.click('#slots .slot[data-slot="2"]', { position: { x: 14, y: 12 } }); await t.p.waitForTimeout(150);
    const picked = await t.p.evaluate(() => ZHAN.game.slot === 2 && document.querySelector('#slots .slot[data-slot="2"]').classList.contains('on') && /slot 2/.test(document.getElementById('st-live-body').textContent) && /slot 2/.test(document.getElementById('saves-n').textContent));
    await t.p.click('#slots .slot[data-slot="2"] .slot-del'); await t.p.waitForTimeout(150);
    const cleared = await t.p.evaluate(() => !localStorage.getItem('xieyi.zhan.run2') && !document.querySelector('#slots .slot[data-slot="2"] .slot-go') && document.getElementById('st-live').classList.contains('hidden'));
    await t.p.click('#slots .slot[data-slot="1"]', { position: { x: 14, y: 12 } }); await t.p.waitForTimeout(150); await t.p.click('#slots .slot[data-slot="1"] .slot-go'); await t.p.waitForTimeout(600);
    const resumed = await t.p.evaluate(() => ZHAN.game.slot === 1 && ZHAN.game.state !== 'start' && ZHAN.game.dim === 2 && document.getElementById('savepanel').classList.contains('hidden'));
    ok('v0.13.12 phone start page: 存檔 opens the four slots in one row over the start page, nothing to scroll; tapping a cell picks it (the menu’s 續卷 line and the 存檔 item follow), Clear clears it, Resume plays it', rowOk && picked && cleared && resumed, { rowOk, picked, cleared, resumed });
    ok('phone start page: no page errors', t.errs.length === 0, t.errs.slice(0, 3));
    await t.ctx.close();
  }
  // ---- 手機橫拿的右上狀態框：四種排法挑紙最大的；不壓筆盤；疊在紙那一塊上的東西都在紙的上緣以上；頭目條一行、在紙那一塊裡 ----
  {
    const bad = [], Ts = [], errs = [];
    for (const [lang, q] of [['hant', 'dim=2'], ['vi', 'dim=2'], ['hant', 'dim=3&diff=hard'], ['vi', 'dim=3&diff=hard'], ['en', 'dim=3&diff=hard'], ['ja', 'dim=4'], ['vi', 'dim=3&page=7&diff=hard'], ['hant', 'dim=2&page=2']]) {
      const t = await page8(devs8['iPhone 13 landscape'], lang, '?autostart=1&touch=1&' + q);
      // v0.14.2 只在還沒開打時才縮短倒數：乾、歸只有一陣，等了 1.2 息倒數只剩 0.15 息上下，機器一忙那一陣已經開打，再設就跑過最後一陣（space.js 的 nextWave 讀不到陣）
      await t.p.waitForTimeout(1200); await t.p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); ZHAN.game.introT = 0.01; if (ZHAN.game.space && ZHAN.game.space.wave < 0) ZHAN.game.space.introT = 0.01; }); await t.p.waitForTimeout(1500);
      const r = await t.p.evaluate(() => {
        const R = (id) => { const e = typeof id === 'string' ? document.querySelector(id) : id; return e && !e.classList.contains('hidden') && e.getClientRects().length ? e.getBoundingClientRect() : null; };
        const ins = ZHAN.render.inset, x0 = ins.l, x1 = innerWidth - ins.r, out = [], st = R('#status'), pad = R('#strokebar'), bb = R('#bossbar');
        if (st && pad && st.bottom + 3 > pad.top && st.right > pad.left) out.push('status on the pad');
        for (const s of ['#bars', '#status', '#topright .hudbtns']) { const q = R(s); if (q && q.right > x0 + 1 && q.left < x1 - 1 && q.bottom > ins.t + 0.5) out.push(s + ' over the paper'); }
        if (ZHAN.game.boss && bb && (bb.left < x0 - 1 || bb.right > x1 + 1 || bb.height > 30 || (st && bb.top < st.bottom && bb.right > st.left))) out.push('boss bar');
        return { out, T: +ZHAN.render.T.toFixed(1) };
      });
      if (r.out.length) bad.push(lang + ' ' + q + ': ' + r.out.join(', '));
      Ts.push(r.T); errs.push(...t.errs); await t.ctx.close();
    }
    ok('v0.13.8 phone (iPhone 13 landscape) top right: the status box never sits on the stroke pad, nothing over the paper area reaches below its top edge, the boss bar is one line inside the paper area — 繁 English 日本語 Tiếng Việt, 2D, 3D with the 13 strokes, 4D, the Möbius and 乾 boss fights', bad.length === 0, bad);
    ok('…and the paper is not smaller than in v0.13.7 (a cell 16 px or more in every case; v0.13.7 was 12.2–16.4)', Ts.every(x => x >= 16), Ts);
    ok('…no page errors', errs.length === 0, errs.slice(0, 3));
  }
  // ---- v0.14.12 小手機的右上那一欄（§2.71）：四種排法都壓到筆盤時挑壓得最少的（原本留第一種：第一代 SE 越南文三維狀態框擠成 18 點寬一條、伸出畫面）；
  //      鈕列比那一欄寬就把每顆鈕左右的留白收窄（鈕字不換、不折行、不壓命墨維），鈕放得下時收窄也當另外四種排法一起比（越南文三維在 Pixel 9 上收了紙才不必變小）；
  //      狀態框疊到筆盤時不擋鍵；角上的小圖放進紙的左上角時靠左、貼著它上面的介面 ----
  {
    const bad = [], seen = [], errs = [];
    // [裝置, 文字, 網址, 下一關換難度（狀態框第二行最長的時候）, 紙一格至少幾點（v0.14.11 量到的；排了下一關換難度的不比：那時紙可以小）]
    const CASES = [
      ['iPhone SE landscape', 'vi', 'dim=3&diff=hard', false, 8.54], ['iPhone SE landscape', 'vi', 'dim=3&diff=hard', true], ['iPhone SE landscape', 'vi', 'dim=3&page=7&diff=hard', false, 8.54],
      ['iPhone SE landscape', 'vi', 'dim=4&diff=hard', false, 8.54], ['iPhone SE landscape', 'en', 'dim=3&diff=hard', true], ['iPhone SE landscape', 'ja', 'dim=4&page=1&diff=hard', true],
      ['Galaxy S9+ landscape', 'vi', 'dim=3&diff=hard', false, 11.81], ['Galaxy S9+ landscape', 'vi', 'dim=3&diff=hard', true], ['Pixel 9 landscape', 'vi', 'dim=3&diff=hard', false, 13.71],
      ['Galaxy Z Flip 7 landscape', 'vi', 'dim=3&diff=hard', false, 13.71], ['Galaxy Z Flip 7 landscape', 'vi', 'dim=3&diff=hard', true],
      ['Pixel 5 landscape', 'vi', 'dim=3&diff=hard', false, 12.64], ['Pixel 5 landscape', 'en', 'dim=3&diff=hard', true], ['Pixel 5 landscape', 'vi', 'dim=4&diff=hard', true],
      ['iPhone 13 landscape', 'hant', 'dim=3&diff=hard', false, 16.12], ['iPhone 13 landscape', 'vi', 'dim=3&diff=hard', true]];
    const M12 = () => {
      const $ = (id) => document.getElementById(id), root = document.documentElement;
      const R = (el) => el && !el.classList.contains('hidden') && el.offsetParent !== null ? ROT.rect(el) : null;
      const ov = (a, b) => a && b ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0;
      const st = $('status'), btns = document.querySelector('#topright .hudbtns'), P = R($('strokebar')), bars = R($('bars')), W = ROT.W(), H = ROT.H();
      // 排法各量一次（同 touch.js）：鈕不收窄、收窄各四種（鈕本來就放不下那一欄時只有收窄的四種）；疊在筆盤（連上緣 4 點）上的面積＋伸出畫面的面積
      const save = [root.classList.contains('tbtn'), root.classList.contains('tstack'), st.style.maxWidth], rr = W - P.left + 8, col = Math.max(120, rr - 14) + 'px', cap = parseFloat($('topright').style.maxWidth) || 0, arr = [];
      // v0.14.15 狀態框照原本的寫再量（touch.js 排版面時也照原本的寫，statLoose）：現在的字是照這個寬挑好的整塊，換到別的寬折法不一樣
      const keepH = st.innerHTML, PB = ZHAN.ui.state.statP && ZHAN.ui.state.statP.B; if (PB) st.innerHTML = PB;
      root.classList.remove('tbtn', 'tstack'); st.style.maxWidth = '';
      const forced = !!(cap && R(btns).width > cap + 0.5);
      for (const tb of forced ? [true] : [false, true]) for (const [stack, sw] of [[false, ''], [false, col], [true, ''], [true, col]]) {
        root.classList.toggle('tbtn', tb); root.classList.toggle('tstack', stack); st.style.maxWidth = sw;
        const q = R(st), ok = q.bottom + 4 <= P.top;
        arr.push({ tb, stack, sw, ok, cost: ok ? 0 : ov(q, { left: P.left, top: P.top - 4, right: P.right, bottom: P.bottom }) + q.width * Math.max(0, q.bottom - H) + q.height * Math.max(0, -q.left) });
      }
      root.classList.toggle('tbtn', save[0]); root.classList.toggle('tstack', save[1]); st.style.maxWidth = save[2];
      if (PB) st.innerHTML = keepH;
      const q = R(st), b = R(btns), pick = arr.findIndex(a => a.tb === save[0] && a.stack === save[1] && a.sw === save[2]);
      const bs = [...btns.querySelectorAll('button')].filter(x => !x.classList.contains('hidden'));
      // 筆盤的每一顆鍵：鍵心與上緣往下 4 點（左、中、右）都點得到那一顆（狀態框疊上來也不擋）
      const keys = [...document.querySelectorAll('#strokebar .sk')].filter(k => k.offsetParent !== null).map(k => { const r = ROT.rect(k), at = (x, y) => { const p = document.elementFromPoint(x, y); return !!p && k.contains(p); }; return at(r.left + r.width / 2, r.top + r.height / 2) && at(r.left + r.width / 2, r.top + 4) && at(r.left + 6, r.top + 4) && at(r.right - 6, r.top + 4); });
      const rd = ZHAN.render, mini = rd.mini, sb = (rd.slipBox || []).slice(), hud = [bars, q, b].filter(Boolean);
      let miniBad = '';
      if (mini && mini.corner && sb.length) {
        // 小圖的框（畫在畫布上的紙籤，連外面 3 點的絹圈）：不疊介面；上緣不比它那幾欄上面的介面再低 2 點以上（各留 10 點）；靠紙的左緣
        const top = Math.min(...sb.map(z => z.t)), x0 = Math.min(...sb.map(z => z.l)), x1 = Math.max(...sb.map(z => z.r));
        const need = Math.max(8 - 3, ...hud.filter(h => h.right > x0 + 4 && h.left < x1 - 4).map(h => h.bottom + 10 - 3));
        if (sb.some(z => hud.some(h => ov({ left: z.l, top: z.t, right: z.r, bottom: z.b }, h) > 0))) miniBad = 'minimap on the HUD';
        else if (top > need + 2) miniBad = 'minimap lower than it needs (' + Math.round(top) + ' > ' + Math.round(need) + ')';
        if (x0 > mini.x + 4) miniBad += ' minimap not at the left (' + Math.round(x0) + ' vs ' + Math.round(mini.x) + ')';   // 三維：框連絹圈從 mini.x − 3 起；四維：最左是 w 尺，從 mini.x + 1 起。v0.14.11 靠右擺時在 mini.x + 12 以後
      }
      return { pick, arr, stW: Math.round(q.width), padOv: ov(q, P), out: Math.round(Math.max(0, q.bottom - H) + Math.max(0, -q.left) + Math.max(0, q.right - W)), btnBars: ov(b, bars), bh: Math.round(Math.max(...bs.map(x => x.getBoundingClientRect().height))), labels: bs.map(x => x.textContent).join('|'), tbtn: save[0], forced, keysOk: keys.every(Boolean), nkeys: keys.length, miniBad, T: +rd.T.toFixed(3) };
    };
    const LAB = { vi: 'Góc nhìn|Bảng chữ|Thiếp chữ|Tạm dừng', en: 'View|Chars|Copybook|Pause', ja: '視点|字表|字帖|一時停止', hant: '視角|字表|字帖|暫停' };
    for (const [dev, lang, q, next, minT] of CASES) {
      const t = await page8(devs8[dev], lang, '?autostart=1&touch=1&' + q);
      await t.p.waitForTimeout(1200); await t.p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); });
      if (next) await t.p.evaluate(() => { ZHAN.game.run.diffNext = ZHAN.game.run.diff === 'hard' ? 'normal' : 'hard'; });
      await t.p.waitForTimeout(900);
      const r = await t.p.evaluate(M12), name = dev.replace(' landscape', '') + ' ' + lang + ' ' + q + (next ? ' (next)' : ''), out = [];
      const best = Math.min(...r.arr.map(a => a.cost)), anyOk = r.arr.some(a => a.ok), pk = r.arr[r.pick];
      if (!pk) out.push('arrangement not found');
      else if (anyOk ? !pk.ok : pk.cost > best + 1) out.push('picked ' + r.pick + ' (cost ' + pk.cost + ', best ' + best + ')');
      if (r.out > 0) out.push('status off the screen by ' + r.out);
      if (r.stW < 120) out.push('status squeezed to ' + r.stW);
      if (r.btnBars > 0) out.push('buttons over the bars ' + r.btnBars);
      if (r.bh > 32) out.push('a button label wraps (' + r.bh + ')');
      if (r.labels !== LAB[lang]) out.push('labels ' + r.labels);
      if (!r.keysOk || r.nkeys < 13) out.push('stroke keys blocked (' + r.nkeys + ')');
      if (r.miniBad) out.push(r.miniBad);
      if (minT && r.T < minT - 0.01) out.push('paper smaller than v0.14.11 (' + r.T + ' < ' + minT + ')');
      if (out.length) bad.push(name + ': ' + out.join(', '));
      seen.push(name + ' ' + ['甲', '乙', '丙', '丁'][r.pick % 4] + (r.tbtn ? (r.forced ? ' tight(forced)' : ' tight') : '') + ' pad ' + r.padOv + ' T ' + r.T);
      errs.push(...t.errs); await t.ctx.close();
    }
    ok('v0.14.12 small phones, top right column: when all four status arrangements touch the stroke pad the one touching it least is kept (was: the first one, a status squeezed to an 18 px strip running off the screen on the first-gen SE in Vietnamese 3D); a button row wider than the column gets narrower side padding instead of overlapping the HP/ink/dim bars or wrapping its labels (labels unchanged), and narrower padding is also tried when it lets the status fit (Vietnamese 3D on the Pixel 9 keeps its paper size); keys under an overlapping status still take taps; a minimap moved into the paper’s top-left corner sits at the left, tucked under whatever HUD is above it; at level start the paper is never smaller than in v0.14.11 — first-gen SE, Galaxy S9+, Pixel 9, Galaxy Z Flip 7, Pixel 5 and iPhone 13 in Vietnamese, English, Japanese and 繁體, 3D and 4D, with and without a scheduled difficulty change', bad.length === 0, bad.length ? bad : seen);
    ok('…no page errors', errs.length === 0, errs.slice(0, 3));
  }
  // ---- v0.14.13 紙的上緣照真正畫出來的紙量（§2.72，使用者：「要的 一次改好」）：命墨維、狀態框、右上的鈕只在橫向碰到畫出來的紙（一二維 24 格、三四維中間 14 格，
  //      左右留 8 點）時才把紙推到它底下，紙只會比原本（v0.14.12）大、只會往上挪；零維照舊；紙被寬度限住、每一種排法一樣大時照舊挑原本那一種（--tt 不變）；
  //      狀態框換別的排法要紙大 2% 以上；塗的命條只讓開它自己那麼寬上面的介面、不壓介面；正上方的提示照舊排在 --tt 底下；打到一半命掉了、狀態框寬一點，紙不跟著縮放 ----
  {
    const bad = [], seen = [], errs = [];
    // [裝置, 文字, 網址, 下一關換難度, 等塗出來, 紙一格至少幾點（v0.14.13 量到的；v0.14.12 寫在後面）]
    const CASES = [
      ['Pixel 9 landscape', 'vi', 'dim=3&diff=easy', false, false, 13.7],   // 使用者那一台：v0.14.12 是 11.19
      ['Pixel 9 landscape', 'vi', 'dim=3&diff=easy', true, false],
      ['Pixel 9 landscape', 'vi', 'dim=4&page=2&diff=easy', false, true],
      ['iPhone 13 landscape', 'en', 'dim=2&page=2&diff=hard', false, true],
      ['iPhone 13 landscape', 'en', 'dim=1&diff=hard', false, false],
      ['iPhone SE landscape', 'hant', 'dim=3&diff=easy', true, false],      // 寬度限住：每一種排法一樣大，照舊挑原本那一種
      ['iPhone SE landscape', 'vi', 'dim=3&page=7&diff=hard', false, true],
      ['Galaxy S9+ landscape', 'ja', 'dim=3&diff=hard', false, false],
      ['iPad Mini landscape', 'hant', 'dim=3&diff=hard', false, false],
      ['iPhone 13 landscape', 'hant', 'pro=1', false, false],
      // 角上的小圖擺在紙的左上角（左欄放不下）：紙變大會碰到它的，照原本的大小（Galaxy S9+ 英文入門：不讓的話一格 14.42、左邊被它蓋掉一條）
      ['Galaxy S9+ landscape', 'en', 'dim=3&diff=easy', false, false],
      ['iPhone 11 Pro landscape', 'vi', 'dim=3&page=3&diff=hard', false, false],
      ['iPhone 11 Pro landscape', 'en', 'dim=3&page=7&diff=easy', true, true, 14.9],   // 碰不到小圖的照樣變大（v0.14.12 是 12.41）
      // 換排法要紙大 2% 以上：Pixel 7 繁體三維換到鈕底下也只跟原本那一種一樣大（不換排法也大 4.7%），四維只大 0.4%（狀態框照舊在鈕旁邊）；Galaxy Z Flip 7 越南文四維排了下一關難度照舊排在鈕底下（--tt 不往下）
      ['Pixel 7 landscape', 'hant', 'dim=3&diff=easy', false, false, 18.2],
      ['Pixel 7 landscape', 'hant', 'dim=4&diff=easy', false, false],
      ['Galaxy Z Flip 7 landscape', 'vi', 'dim=4&diff=easy', true, false]];
    const M13 = () => {
      const $ = (id) => document.getElementById(id), root = document.documentElement, rd = ZHAN.render, g = ZHAN.game, I = rd.inset;
      const R = (el) => el && !el.classList.contains('hidden') && el.offsetParent !== null ? ROT.rect(el) : null;
      const ov = (a, b) => a && b ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0;
      const st = $('status'), btns = document.querySelector('#topright .hudbtns'), P = R($('strokebar')), W = ROT.W(), H = ROT.H();
      // 原本（v0.14.12）的規則照現在的介面再挑一次：排法各量一次，不壓筆盤的先、壓得少的先、上緣（橫向碰到紙那一塊 l 到 W − r 的框，最低的底 + 6）高的先；紙 = 那一塊放得下的最大
      const l = I.l, rr = I.r, b = I.b, W0 = Math.max(60, W - l - rr), cap = parseFloat($('topright').style.maxWidth) || 0;
      const tOf = () => Math.max(0, ...[$('bars'), st, btns].map(R).filter(q => q && q.right > l + 1 && q.left < W - rr - 1).map(q => q.bottom)) + 6;
      const save = [root.classList.contains('tbtn'), root.classList.contains('tstack'), st.style.maxWidth], col = Math.max(120, rr - 14) + 'px';
      // v0.14.15 狀態框照原本的寫再量（同上 M12）
      const keepH = st.innerHTML, PB = ZHAN.ui.state.statP && ZHAN.ui.state.statP.B; if (PB) st.innerHTML = PB;
      root.classList.remove('tbtn', 'tstack'); st.style.maxWidth = '';
      const forced = !!(cap && R(btns).width > cap + 0.5);
      let old = null;
      for (const tb of forced ? [true] : [false, true]) for (const [stack, sw] of [[false, ''], [false, col], [true, ''], [true, col]]) {
        root.classList.toggle('tbtn', tb); root.classList.toggle('tstack', stack); st.style.maxWidth = sw;
        const q = R(st), ok = !q || !P || q.bottom + 4 <= P.top, t = tOf();
        const cost = ok ? 0 : ov(q, { left: P.left, top: P.top - 4, right: P.right, bottom: P.bottom }) + q.width * Math.max(0, q.bottom - H) + q.height * Math.max(0, -q.left);
        if (!old || (ok ? !old.ok || t < old.t - 1 : !old.ok && (cost < old.cost - 1 || (cost <= old.cost + 1 && t < old.t - 1)))) old = { ok, cost, t, st: q && [q.left, q.top, q.right, q.bottom] };
      }
      root.classList.toggle('tbtn', save[0]); root.classList.toggle('tstack', save[1]); st.style.maxWidth = save[2];
      if (PB) st.innerHTML = keepH;
      const Hold = Math.max(60, H - old.t - b), Told = Math.max(8, Math.min(W0 / 24, Hold / 14)), oyOld = old.t + Math.max(0, (Hold - 14 * Told) / 2);
      // 畫出來的紙：一二維 24 格、三四維中間 14 格（零維只量大小）；命墨維、狀態框、右上的鈕橫向碰到它（左右各留 8 點）就要整個在紙上緣再上面 6 點
      const half = (g.dim >= 3 ? 14 : 24) / 2, cx = rd.ox + 12 * rd.T, x0 = cx - half * rd.T - 8, x1 = cx + half * rd.T + 8;
      const hud = [['bars', R($('bars'))], ['status', R(st)], ['buttons', R(btns)]].filter(([, q]) => q);
      const touch = g.dim === 0 ? [] : hud.filter(([, q]) => q.right > x0 && q.left < x1 && q.bottom + 6 > rd.oy + 0.5).map(([n, q]) => n + ' ' + Math.round(q.bottom + 6 - rd.oy));
      const bb = R($('bossbar')), bossHud = bb ? hud.reduce((s, [, q]) => s + ov(bb, q), 0) : 0;
      // 紙左上角那一種小圖（連框外 3 點的絹圈）：紙比原本大時，橫向離它不到 8 點又疊在它的高度上，就算碰到
      const M = rd.mini, mp = rd.miniPos, mz = M && M.corner && mp ? (g.dim >= 3 ? SPACE.miniSize(rd, g, M) : { w: 150, h: 96 }) : null;
      const mb = mz ? { left: mp[0] - 3, top: mp[1] - 3, right: mp[0] + mz.w + 3, bottom: mp[1] + mz.h + 3 } : null;
      const miniHit = !!(mb && g.dim >= 2 && mb.right + 8 > x0 + 8 && mb.left < x1 - 8 && mb.bottom > rd.oy + 0.5);
      const tt = parseFloat(getComputedStyle(root).getPropertyValue('--tt')), toastTop = parseFloat($('toasts').style.top) || 0;
      // 狀態框跟原本的規則排的不在同一處（排法換了；只是收窄留白、收窄寬度而狀態框本來就比那一欄窄的，位置一樣不算）
      const sq = R(st), stMoved = !!(old.st && sq && [sq.left, sq.top, sq.right, sq.bottom].some((v, i) => Math.abs(v - old.st[i]) > 1));
      return { T: +rd.T.toFixed(3), oy: +rd.oy.toFixed(1), Told: +Told.toFixed(3), oyOld: +oyOld.toFixed(1), touch, boss: !!bb, bossHud: Math.round(bossHud), tt, ttOld: old.t, toastTop, dim: g.dim, corner: !!mb, miniHit, stMoved };
    };
    const check = (name, r, minT, out) => {
      if (r.T < r.Told - 0.01) out.push('paper smaller than the v0.14.12 rule (' + r.T + ' < ' + r.Told + ')');
      if (r.oy > r.oyOld + 0.5) out.push('paper lower than the v0.14.12 rule (' + r.oy + ' > ' + r.oyOld + ')');
      if (r.dim === 0 && (Math.abs(r.T - r.Told) > 0.01 || Math.abs(r.oy - r.oyOld) > 0.5)) out.push('0D changed (' + r.T + ' vs ' + r.Told + ', oy ' + r.oy + ' vs ' + r.oyOld + ')');
      if (r.touch.length) out.push('HUD over the paper: ' + r.touch.join(', '));
      if (r.bossHud > 0) out.push('boss bar over the HUD ' + r.bossHud);
      if (r.toastTop < r.tt + 9.5) out.push('toasts above --tt (' + r.toastTop + ' < ' + r.tt + ' + 10)');
      if (r.T <= r.Told + 0.01 && r.tt > r.ttOld + 1) out.push('--tt lower without a bigger paper (' + r.tt + ' > ' + r.ttOld + ')');
      if (minT && r.T < minT - 0.01) out.push('paper smaller than measured for v0.14.13 (' + r.T + ' < ' + minT + ')');
      if (r.T > r.Told + 0.01 && r.miniHit) out.push('a bigger paper reaches the corner minimap');
      if (r.stMoved && r.T < r.Told * 1.02 - 0.01) out.push('the status moved for a paper less than 2% bigger (' + r.Told + ' → ' + r.T + ')');
      seen.push(name + ' T ' + r.Told + ' → ' + r.T + ' oy ' + r.oyOld + ' → ' + r.oy + (r.boss ? ' boss' : '') + (r.corner ? ' corner' : ''));
    };
    for (const [dev, lang, q, next, boss, minT] of CASES) {
      const t = await page8(devs8[dev], lang, '?autostart=1&touch=1&' + q), name = dev.replace(' landscape', '') + ' ' + lang + ' ' + q + (next ? ' (next)' : ''), out = [];
      await t.p.waitForTimeout(1200); await t.p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); });
      if (next) await t.p.evaluate(() => { ZHAN.game.run.diffNext = ZHAN.game.run.diff === 'hard' ? 'normal' : 'hard'; });
      if (boss) { try { await t.p.waitForFunction(() => ZHAN.game.boss && !document.getElementById('bossbar').classList.contains('hidden'), null, { timeout: 15000 }); } catch (e) { out.push('no boss bar in 15 s'); } }
      await t.p.waitForTimeout(900);
      check(name, await t.p.evaluate(M13), minT, out);
      if (out.length) bad.push(name + ': ' + out.join(', '));
      errs.push(...t.errs); await t.ctx.close();
    }
    ok('v0.14.13 the paper’s top follows the paper actually drawn: the HP/ink/dim bars, the status and the top-right buttons push the paper down only where they are beside the paper itself (24 cells in 1D and 2D, the middle 14 cells in 3D and 4D, 8 px clear); the paper is never smaller or lower than the v0.14.12 rule would make it with the same HUD; no HUD box sits over it; a paper that grows keeps 8 px from the corner minimap (Galaxy S9+ in English and iPhone 11 Pro in Vietnamese, 3D, stay as they were; iPhone 11 Pro in English, Qian, grows to 14.9); 0D unchanged; with every arrangement equally big the old choice (and --tt) stays; another status arrangement only for a paper at least 2% bigger (Pixel 7 in Chinese grows 4.7% in 3D where it was, and keeps its place in 4D for 0.4%; Galaxy Z Flip 7 in Vietnamese 4D with a scheduled difficulty change keeps it); the boss bar clears the HUD; toasts stay under --tt — Pixel 9 in Vietnamese on Beginner, 3D, is 13.7 px a cell again (11.19 in v0.14.12); iPhone 13, first-gen SE, Galaxy S9+, iPhone 11 Pro, iPad Mini in four languages, 0D to 4D, with a scheduled difficulty change and with the boss bar', bad.length === 0, bad.length ? bad : seen);
    // 打到一半：命掉了（命墨維窄 10 點）、狀態框寬 4 點、10 點，紙不動；寬 40 點碰到紙就重排，退回去紙不比原本小；排了下一關的難度再取消，紙回到原本大小
    const bad2 = [], seen2 = [];
    for (const [dev, lang, q] of [['Pixel 9 landscape', 'vi', 'dim=2&diff=easy'], ['Pixel 9 landscape', 'vi', 'dim=3&diff=easy'], ['iPhone SE (3rd gen) landscape', 'vi', 'dim=4&diff=easy']]) {
      const t = await page8(devs8[dev], lang, '?autostart=1&touch=1&' + q), name = dev.replace(' landscape', '') + ' ' + lang + ' ' + q;
      await t.p.waitForTimeout(1200); await t.p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); ZHAN.ui.setPause(true); });
      const step = (fn) => t.p.evaluate(async (fn) => {
        const g = ZHAN.game, st = document.getElementById('status'), two = () => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
        (new Function('g', 'st', fn))(g, st); await two(); TOUCH.sig = ''; await two(); await two();
        return +ZHAN.render.T.toFixed(3);
      }, fn);
      const T0 = await step(''), Ts = [];
      for (const fn of ['g.p.hp = (g.p.hpMax || 100) * 0.99;', 'g.p.hp = (g.p.hpMax || 100) * 0.09;', 'g.p.hp = g.p.hpMax || 100;', 'st.style.paddingLeft = "12px";', 'st.style.paddingLeft = "18px";']) Ts.push(await step(fn));
      const out = [];
      if (Ts.some(T => Math.abs(T - T0) > 0.001)) out.push('paper changed with HP or a slightly wider status: ' + T0 + ' → ' + Ts.join(' '));
      const wide = await step('st.style.paddingLeft = "48px";'), r1 = await t.p.evaluate(M13);
      if (r1.touch.length) out.push('status 40 px wider sits over the paper: ' + r1.touch.join(', '));
      const back = await step('st.style.paddingLeft = "";'), r2 = await t.p.evaluate(M13);
      if (r2.T < r2.Told - 0.01) out.push('after the status narrows back the paper is smaller than the v0.14.12 rule (' + r2.T + ' < ' + r2.Told + ')');
      const nx = await step('g.run.diffNext = g.run.diff === "hard" ? "normal" : "hard";'), r3 = await t.p.evaluate(M13);
      if (r3.touch.length || r3.T < r3.Told - 0.01) out.push('scheduled difficulty: ' + (r3.touch.join(', ') || r3.T + ' < ' + r3.Told));
      const off = await step('g.run.diffNext = null; st.style.paddingLeft = "";'), r4 = await t.p.evaluate(M13);
      if (r4.T < r4.Told - 0.01 || r4.touch.length) out.push('after cancelling: ' + (r4.touch.join(', ') || r4.T + ' < ' + r4.Told));
      if (out.length) bad2.push(name + ': ' + out.join(', '));
      seen2.push(name + ' ' + T0 + ' (hp, +4, +10) ' + Ts.join('/') + ' +40 ' + wide + ' back ' + back + ' next ' + nx + ' off ' + off);
      errs.push(...t.errs); await t.ctx.close();
    }
    ok('v0.14.13 mid-level the paper holds still: HP changes (the bars 10 px narrower or wider) and a status 4 or 10 px wider leave it as it is; a status 40 px wider never sits over it; once the status narrows back, or a scheduled difficulty change is cancelled, it is no smaller than the v0.14.12 rule — Pixel 9 in Vietnamese 2D and 3D, third-gen SE in Vietnamese 4D', bad2.length === 0, bad2.length ? bad2 : seen2);
    ok('…no page errors', errs.length === 0, errs.slice(0, 3));
  }
  // ---- v0.14.14 手機上狀態框的下一關難度寫短（§2.73，使用者：「要的 一次改好」）：排了下一關換難度，電腦、平板照舊寫「入門（下一關 通透）」；
  //      手機寫「入門 → 通透」「入門 → …」「入門」裡最長、而版面跟沒排一樣的那一種：紙一樣大、在一樣的地方，狀態框的排法一樣（右上那排鈕不換一行，狀態框在鈕旁邊時鈕跟著它的寬左右挪）、不多壓筆盤，
  //      角上的小圖、塗的命條不挪，--tt 最多低一行（正上方的提示照舊在狀態框底下）；排法不換就只能寫「入門」時才准換排法（紙照舊）；兩個名字不拆開（越南文的名字照音節兩兩連著，比狀態框寬的只在中間換行）；
  //      同一回只往短的換、換了一對難度從頭量；取消了照舊（換過排法的也回原處）；從暫停面板真的排也一樣 ----
  {
    const bad = [], seen = [], errs = [];
    const DESK = { viewport: { width: 1280, height: 720 } };
    // [裝置, 文字, 網址, 現在的難度, 下一關的難度, 該寫哪一種（0 箭頭加名字、1 箭頭加刪節號、2 只寫現在的；電腦平板 'long'；null 不查）, 該不該換排法（null 不查）, 現在的名字該不該在中間換行]
    const CASES = [
      ['iPhone 13 landscape', 'hant', 'dim=2', 'easy', 'normal', 0, false],
      ['iPhone 13 landscape', 'hans', 'dim=2', 'easy', 'normal', 0, false],
      ['iPhone 13 landscape', 'en', 'dim=2', 'easy', 'normal', 0, true],    // 狀態框在鈕旁邊，鈕離命墨維只空 3 點：排法不換連「 → …」都寫不下，換成收窄到筆盤那一欄、寫全
      ['iPhone 13 landscape', 'ja', 'dim=2', 'easy', 'normal', 0, false],
      ['iPhone 13 landscape', 'vi', 'dim=2', 'easy', 'normal', 0, false],
      ['iPhone 13 landscape', 'hant', 'dim=3', 'hard', 'story', 1, false],  // 收窄到筆盤那一欄就寫得全，可是排法不換寫得下「爐火純青 → …」：不為了寫全換排法
      ['Pixel 9 landscape', 'vi', 'dim=3', 'easy', 'story', 0, false],      // 使用者那一台：原本一排就縮成一格 10.96 點
      ['Pixel 9 landscape', 'vi', 'dim=3', 'easy', 'hard', 1, false],       // 「Lô hỏa thuần thanh」放不下：寫成「Nhập môn → …」
      ['Pixel 9 landscape', 'en', 'dim=3', 'easy', 'normal', 0, false],     // 狀態框在鈕旁邊多一行（底下還空一行），--tt 跟著往下
      ['Galaxy S9+ landscape', 'en', 'dim=4', 'story', 'easy', 0, true],    // 狀態框底下只空十四點，排法不換連「 → …」都放不下：換排法寫全
      ['iPhone SE landscape', 'vi', 'dim=4', 'normal', 'story', 2, false],   // 換了排法也放不下：只寫「Thông thấu」
      ['iPhone SE landscape', 'en', 'dim=1&page=1', 'story', 'easy', 2, false],
      ['Moto G4 landscape', 'vi', 'dim=1&page=0', 'hard', 'story', 0, false, true],   // 狀態框 117 點寬，「Lô hỏa thuần thanh」比它寬：只在中間換成「Lô hỏa」「thuần thanh」（第八欄：該換行）
      ['Galaxy S9+ landscape', 'vi', 'dim=2&page=2', 'hard', 'normal', null, null],   // 塗的命條出來了：命條上面的介面不變低
      ['iPad Mini landscape', 'hant', 'dim=3', 'easy', 'normal', 'long', false],
      ['iPad Mini landscape', 'vi', 'dim=3', 'easy', 'hard', 'long', false],
      ['desktop', 'hant', 'dim=2', 'easy', 'normal', 'long', false],
      ['desktop', 'hans', 'dim=2', 'easy', 'normal', 'long', false],
      ['desktop', 'en', 'dim=3', 'easy', 'normal', 'long', false],
      ['desktop', 'ja', 'dim=2', 'easy', 'hard', 'long', false],
      ['desktop', 'vi', 'dim=4', 'normal', 'story', 'long', false]];
    const M14 = () => {
      const $ = (id) => document.getElementById(id), root = document.documentElement, rd = ZHAN.render, g = ZHAN.game, R = ZHAN.R, I = rd.inset;
      const Rc = (el) => el && !el.classList.contains('hidden') && el.offsetParent !== null ? ROT.rect(el) : null;
      const st = $('status'), P = Rc($('strokebar')), q = Rc(st), bb = Rc($('bossbar')), W = ROT.W(), H = ROT.H();
      const lap = q && P && TOUCH.on ? Math.max(0, Math.min(q.right, P.right) - Math.max(q.left, P.left)) * Math.max(0, Math.min(q.bottom, P.bottom) - Math.max(q.top, P.top - 4)) : 0;
      const nm = (k) => !k ? '' : EN.lang === 'en' ? R.DIFF[k].en : EN.lang === 'ja' ? R.DIFF[k].ja : EN.lang === 'vi' ? R.DIFF[k].vi : I18N.t(R.DIFF[k].name);
      const A = nm(g.run.diff), B = nm(g.run.diffNext);
      const long = !B ? A : A + (EN.lang === 'en' ? ' (next: ' + B + ')' : EN.lang === 'ja' ? '（次の面 ' + B + '）' : EN.lang === 'vi' ? ' (màn sau: ' + B + ')' : I18N.t('（下一關 ') + B + '）');
      // 第二行（陣、敵、難度）：照原本的 <br> 分行、連 v0.14.16 換行處不畫的「·」一起讀（那一版在換行的地方另放 <br class="sb">、innerText 也不帶拿掉的「·」）
      const rowsOf = () => { const out = [''], wk = document.createTreeWalker(st, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; while ((n = wk.nextNode())) { if (n.nodeType === 1) { if (n.tagName === 'BR' && !n.classList.contains('sb')) out.push(''); continue; } out[out.length - 1] += n.data; } return out.map(x => x.replace(/\s+/g, ' ').trim()); };
      const row = rowsOf()[1] || '', seg = row.slice(row.lastIndexOf(' · ') + 3);
      const tt = parseFloat(getComputedStyle(root).getPropertyValue('--tt')) || 0, toastTop = parseFloat($('toasts').style.top) || 0;
      // 狀態框橫跨紙那一塊（l 到 W − r）時，--tt 要在它底下（教程框、正上方的提示、成就卡照 --tt 擺）
      const over = !!(q && I && q.right > I.l + 1 && q.left < W - I.r - 1);
      const ff = getComputedStyle(st).fontFamily;
      const hb = Rc(document.querySelector('#topright .hudbtns'));
      // 名字斷在幾行（照字在狀態框裡最後一次出現的地方量；包在 .dn 裡的照那一個框量；越南文的不斷行空白當空白）
      const lines = (name) => { if (!name) return 0; const it = document.createNodeIterator(st, NodeFilter.SHOW_TEXT); let n, hit = null; while ((n = it.nextNode())) { const i = n.data.replace(/\u00a0/g, ' ').lastIndexOf(name); if (i >= 0) hit = [n, i]; } if (!hit) return -1; const rg = document.createRange(); rg.setStart(hit[0], hit[1]); rg.setEnd(hit[0], hit[1] + name.length); return new Set([...rg.getClientRects()].filter(z => z.width > 0.5).map(z => Math.round(z.top))).size; };
      // 不准斷開的最小單位：越南文照音節兩兩一組（「Lô hỏa」「thuần thanh」），別的語言整個名字；回傳最多斷在幾行
      const atoms = (name) => !name ? 0 : Math.max(...(EN.lang === 'vi' ? name.split(' ').reduce((a, w, i) => { if (i % 2) a[a.length - 1] += ' ' + w; else a.push(w); return a; }, []) : [name]).map(lines));
      return { T: +rd.T.toFixed(3), t: I ? +I.t.toFixed(1) : null, oy: +rd.oy.toFixed(1), tt, toastTop, stack: root.classList.contains('tstack'), tbtn: root.classList.contains('tbtn'), sw: st.style.maxWidth,
        btn: hb ? [Math.round(hb.left * 2) / 2, Math.round(hb.top * 2) / 2, Math.round(hb.width * 2) / 2] : null,
        lap: Math.round(lap), mini: rd.miniPos ? [...rd.miniPos].slice(0, 2).map(v => Math.round(v * 2) / 2) : null, boss: bb ? Math.round(bb.top * 2) / 2 : null,
        A, B, long, seg, form: window.TOUCH && TOUCH.on ? TOUCH.form : null, bottom: q ? q.bottom : 0, over, lh: parseFloat(getComputedStyle(st).lineHeight) || 16,
        off: q ? Math.round(Math.max(0, q.right - W) + Math.max(0, q.bottom - H) + Math.max(0, -q.left)) : 0, nlA: lines(A), nlB: lines(B), pA: atoms(A), pB: atoms(B), dn: st.querySelectorAll('.dn').length, ell: ff.split(',').map(s => s.trim().replace(/"/g, '')).indexOf('Zhan Ellipsis'), lang: EN.lang };
    };
    const frames = (p, n) => p.evaluate((n) => new Promise(res => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n || 8);
    const formOf = (r) => r.seg === r.A ? 2 : r.seg === r.A + ' → …' ? 1 : r.seg === r.A + ' → ' + r.B ? 0 : r.seg === r.long ? 'long' : 'other: ' + r.seg;
    // relax：true 該換排法（照舊不准紙動、不多壓筆盤、小圖與命條不挪、鈕照舊在頂上那一行）；false 排法不准換
    const same = (a, b, out, tag, relax) => {
      if (Math.abs(a.T - b.T) > 0.001 || Math.abs((a.t || 0) - (b.t || 0)) > 0.5 || Math.abs(a.oy - b.oy) > 0.5) out.push(tag + ' paper moved (' + a.T + '@' + a.oy + ' → ' + b.T + '@' + b.oy + ')');
      const moved = a.stack !== b.stack || a.tbtn !== b.tbtn || a.sw !== b.sw;
      if (relax === false && moved) out.push(tag + ' status arrangement changed');
      if (relax === true && !moved) out.push(tag + ' status kept its arrangement (expected the fallback)');
      if (b.lap > a.lap + 1) out.push(tag + ' status over the stroke pad (' + a.lap + ' → ' + b.lap + ')');
      if (b.off > a.off + 1) out.push(tag + ' status off the screen (' + a.off + ' → ' + b.off + ')');
      if (JSON.stringify(a.mini) !== JSON.stringify(b.mini)) out.push(tag + ' corner minimap moved ' + JSON.stringify(a.mini) + ' → ' + JSON.stringify(b.mini));
      if (a.boss !== b.boss) out.push(tag + ' boss bar moved ' + a.boss + ' → ' + b.boss);
      if (!a.btn !== !b.btn || (a.btn && a.btn[1] !== b.btn[1])) out.push(tag + ' top-right buttons changed row ' + JSON.stringify(a.btn) + ' → ' + JSON.stringify(b.btn));
      if (!moved && a.btn && b.btn && a.btn[2] !== b.btn[2]) out.push(tag + ' top-right buttons changed width ' + JSON.stringify(a.btn) + ' → ' + JSON.stringify(b.btn));
      if (!moved && a.stack && JSON.stringify(a.btn) !== JSON.stringify(b.btn)) out.push(tag + ' top-right buttons moved with the status under them ' + JSON.stringify(a.btn) + ' → ' + JSON.stringify(b.btn));
      if (b.tt > a.tt + b.lh + 0.5) out.push(tag + ' --tt more than a line lower (' + a.tt + ' → ' + b.tt + ')');
    };
    for (const [dev, lang, q, X, Y, want, relax, wrap] of CASES) {
      const phone = dev !== 'desktop';
      const t = await page8(phone ? devs8[dev] : DESK, lang, '?autostart=1' + (phone ? '&touch=1' : '') + '&diff=' + X + '&' + q), name = dev.replace(' landscape', '') + ' ' + lang + ' ' + q + ' ' + X + '→' + Y, out = [];
      await t.p.waitForTimeout(1200);
      await t.p.evaluate(() => { ZHAN.ui.closePanel(); const g = ZHAN.game; if (g.tutor) TUTOR.skip(g); if (g.dim === 3 && g.run && !g.run.six) g.run.six = [0, 0, 0, 0, 0, 0]; });
      if (/page=2/.test(q) && /dim=2/.test(q)) { try { await t.p.waitForFunction(() => ZHAN.game.boss && !document.getElementById('bossbar').classList.contains('hidden'), null, { timeout: 15000 }); } catch (e) { out.push('no boss bar in 15 s'); } }
      await t.p.evaluate(() => ZHAN.ui.setPause(true)); await frames(t.p, 12);
      const a = await t.p.evaluate(M14);
      await t.p.evaluate((y) => { ZHAN.game.run.diffNext = y; }, Y); await frames(t.p);
      const b = await t.p.evaluate(M14);
      await t.p.evaluate(() => { ZHAN.game.run.diffNext = null; }); await frames(t.p);
      const c = await t.p.evaluate(M14);
      const f = formOf(b);
      if (formOf(a) !== 2) out.push('before scheduling the segment is not the plain name: ' + a.seg);
      if (phone && want !== 'long' ? f !== b.form : f !== 'long' || b.form !== null) out.push('wrote ' + JSON.stringify(b.seg) + ' (form ' + f + ', TOUCH.form ' + b.form + ')');
      if (want !== null && f !== want) out.push('expected form ' + want + ', got ' + f + ' ' + JSON.stringify(b.seg));
      if (phone && want !== 'long') same(a, b, out, 'scheduled:', relax);
      if (phone && (f === 0 || f === 1) && (b.pA !== 1 || b.pB > 1 || b.dn !== 2)) out.push('a name split across lines or not wrapped (' + b.nlA + ', ' + b.nlB + ' lines; ' + b.pA + ', ' + b.pB + ' for the least part; ' + b.dn + ' .dn)');
      if (wrap && b.nlA !== 2) out.push('expected the name wider than the status to wrap in the middle (' + b.nlA + ' lines)');
      if (b.over && b.tt < b.bottom - 0.5) out.push('--tt above the status that spans the paper (' + b.tt + ' < ' + b.bottom + ')');
      if (b.toastTop < b.tt + 9.5) out.push('toasts above --tt');
      if (f === 1 && (b.lang === 'en' || b.lang === 'vi') && !(b.ell >= 0 && b.ell <= 1)) out.push('the ellipsis is not drawn by Zhan Ellipsis (' + b.ell + ')');
      if (formOf(c) !== 2) out.push('after cancelling the segment is ' + c.seg);
      same(a, c, out, 'cancelled:', false);
      seen.push(name + ' → ' + JSON.stringify(b.seg) + ' T ' + a.T + (b.tt !== a.tt ? ' --tt ' + a.tt + '→' + b.tt : '') + (a.stack !== b.stack || a.tbtn !== b.tbtn || a.sw !== b.sw ? ' (re-laid out)' : ''));
      if (out.length) bad.push(name + ': ' + out.join(', '));
      errs.push(...t.errs); await t.ctx.close();
    }
    ok('v0.14.14 a scheduled difficulty change on a phone writes the longest of “Beginner → Advanced”, “Beginner → …” and “Beginner” that leaves the layout as it was: the paper keeps its size and place, the status its arrangement (the top-right buttons keep their row and width, and only slide sideways with a status beside them), no more of the status over the stroke pad or off the screen, the corner minimap and the boss bar stay, --tt at most a line lower (toasts follow); only where that leaves nothing but “Beginner” may the status take another arrangement, everything else as before (iPhone 13 and Galaxy S9+ in English write it in full with the status narrowed; iPhone 13 in Chinese 3D keeps its arrangement with “爐火純青 → …”; first-gen SE in Vietnamese 4D and in English 1D stay plain); neither name is split (Moto G4 in Vietnamese 1D: “Lô hỏa thuần thanh”, wider than the status, breaks only in the middle); Pixel 9 in Vietnamese 3D keeps 13.7 px a cell (10.96 with the long form); desktop and iPad Mini keep “Beginner (next: Advanced)” in five scripts; cancelling restores the plain name and the layout, a re-laid-out status included', bad.length === 0, bad.length ? bad : seen);
    // 同一回只往短的換：寫成「入門 → …」以後，就算「入門 → 通透」放得下也不換回去；換一對難度從頭量
    {
      const t = await page8(devs8['iPhone 13 landscape'], 'hant', '?autostart=1&touch=1&diff=easy&dim=2'), out = [];
      await t.p.waitForTimeout(1200); await t.p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); ZHAN.ui.setPause(true); });
      await t.p.evaluate(() => { ZHAN.game.run.diffNext = 'normal'; }); await frames(t.p);
      const r0 = await t.p.evaluate(M14);
      await t.p.evaluate(() => { ZHAN.ui.state.statForm.f = 1; TOUCH.sig = ''; ZHAN.ui.state.statSig = ''; }); await frames(t.p);
      const r1 = await t.p.evaluate(M14);
      await t.p.evaluate(() => { ZHAN.game.run.diffNext = 'hard'; }); await frames(t.p);
      const r2 = await t.p.evaluate(M14);
      if (formOf(r0) !== 0) out.push('first pick ' + r0.seg);
      if (formOf(r1) !== 1 || r1.form !== 1) out.push('went back to a longer form: ' + r1.seg);
      if (formOf(r2) !== 0 || r2.form !== 0) out.push('a new pair did not start over: ' + r2.seg);
      ok('v0.14.14 …within one level and one pair it only gets shorter (“入門 → …” stays even where “入門 → 通透” would fit); another pair starts over', out.length === 0, out.length ? out : [r0.seg, r1.seg, r2.seg]);
      errs.push(...t.errs); await t.ctx.close();
    }
    // 真的從暫停面板排：Pixel 9 越南文入門三維，排「下一關起換成爐火純青」→「Nhập môn → …」、紙不動；點回入門取消 → 照舊
    {
      const t = await page8(devs8['Pixel 9 landscape'], 'vi', '?autostart=1&touch=1&diff=easy&dim=3'), p = t.p, out = [];
      await p.waitForTimeout(1200); await p.evaluate(() => { ZHAN.ui.closePanel(); const g = ZHAN.game; if (g.tutor) TUTOR.skip(g); if (!g.run.six) g.run.six = [0, 0, 0, 0, 0, 0]; });
      await frames(p, 12);
      const a = await p.evaluate(M14);
      await p.click('#btn-pause'); await p.waitForTimeout(300);
      await p.click('#pnav [data-pg="diff"]'); await p.waitForTimeout(200);
      await p.click('#pause-diff button[data-pdiff="hard"]'); await p.waitForTimeout(200);
      await p.click('#pdiff-next'); await frames(p);
      const b = await p.evaluate(M14);
      await p.click('#pause-diff button[data-pdiff="easy"]'); await frames(p);
      const c = await p.evaluate(M14), dn = await p.evaluate(() => ZHAN.game.run.diffNext);
      if (formOf(b) !== 1) out.push('scheduled: ' + b.seg);
      same(a, b, out, 'scheduled:', false);
      if (b.T < 13.7) out.push('paper ' + b.T);
      if (dn !== null || formOf(c) !== 2) out.push('cancelled: ' + dn + ' ' + c.seg);
      same(a, c, out, 'cancelled:', false);
      ok('v0.14.14 …scheduling from the pause panel for real (Pixel 9, Vietnamese, Beginner, 3D: “Đổi sang Lô hỏa thuần thanh từ màn sau”) writes “Nhập môn → …” and the paper stays 13.7 px a cell; clicking Beginner again cancels it and restores the plain name', out.length === 0, out.length ? out : [a.T, b.seg, c.seg]);
      errs.push(...t.errs); await t.ctx.close();
    }
    ok('…no page errors', errs.length === 0, errs.slice(0, 3));
  }
  // ---- v0.14.15 狀態框裡的名字不斷在字中間（§2.74，使用者：「要的 一次改好」）：狀態框切成幾塊（地名照「 · 」切開的每一段、陣、敵的數、難度名字、「（下一關」、眼觀六路），
  //      每一行各挑一種寫法（3 每一塊整塊、2 外文照空白斷、1 數與「·」照原本斷、0 原本），挑折的行數跟原本一樣的最嚴那一級，整個寬高跟原本一點不差才用：
  //      紙、排法、右上的鈕、--tt 跟照原本寫（statForce(0)）一模一樣，字一字不差；原本斷在字中間的名字不斷；擺不下的照原本（第一代 SE 英文莫比烏斯環「Chapter」「2」：不斷就多一行）；
  //      電腦 900×540 越南文序章的紙照舊一格 23.43 點（地名一段一段整塊會多一行）；別處改了狀態框多寬，半息內照新的寬重挑。
  //      比的是兩次整個重排（TOUCH.sig、TOUCH.ctx、fitSig 都清掉）：開場那一刻手機右上那一欄的寬有時差幾點、整個重排以後才對（v0.14.14 也一樣，字型晚到；紙不受影響），開場那一刻只查字與伸出框外 ----
  {
    const bad = [], seen = [], errs = [];
    // [裝置（電腦寫 'desk 寬x高'；'iPhone 13' 是直拿、轉成橫的）, 文字, 網址, 現在的難度, 下一關的難度, 原本斷開、這一版不准斷的字, 照原本寫（擺不下或不折行）, 紙一格幾點, 原本有一行從「·」起、這一版沒有,
    //  這一版要整塊的字（原本不一定斷：眼觀六路的名字原本就在一行的，不准改成斷開）]
    const CASES = [
      ['iPhone SE landscape', 'hant', 'dim=1&page=0', 'hard', null, ['爐火純青'], false, 0, true],   // 原本「爐火純」「青」、「第一段」後面換行、下一行從「· 起」起
      ['iPhone SE landscape', 'hans', 'dim=1&page=0', 'hard', null, ['炉火纯青']],   // 簡體在顯示那一層轉
      ['iPhone SE (3rd gen) landscape', 'ja', 'dim=3&page=0', 'normal', null, ['坤（こん）']],
      ['Galaxy S9+ landscape', 'hant', 'dim=4&page=0', 'normal', null, ['樣板']],
      ['iPhone SE landscape', 'hant', 'dim=3&page=0', 'story', null, ['第一胞', '故事']],
      ['iPhone SE landscape', 'ja', 'dim=2&page=2', 'story', null, ['メビウスの帯']],
      ['iPhone SE landscape', 'hant', 'dim=2&page=2', 'hard', 'story', ['莫比烏斯環']],   // 排了下一關（難度那一段是 v0.14.14 的寫法）
      ['Moto G4 landscape', 'vi', 'dim=3&page=0', 'easy', null, ['0／6'], false, 0, false, ['Nhãn quan lục lộ']],   // 原本「Nhãn quan lục lộ 0／」「6」：數整塊、名字也整塊（在兩塊之間換行）
      // 原本就是「Nhãn quan lục lộ」「0／6」：照舊，名字不准斷成「Nhãn quan」「lục lộ 0／6」（初版眼觀六路名字連著數是一整塊，放不下就斷在名字中間）；地名的「Chương 3」不斷
      ['iPhone 13 landscape', 'vi', 'dim=3&page=0', 'easy', null, [], false, 0, false, ['Nhãn quan lục lộ', '0／6', 'Chương 3']],
      ['iPhone 13', 'hant', 'dim=1&page=0', 'hard', null, ['爐火純青'], false, 0, true],   // 直拿轉橫
      ['iPhone SE landscape', 'en', 'dim=2&page=2', 'easy', null, [], true],
      ['desk 900x540', 'vi', 'pro=1', 'easy', null, [], true, 23.429],
      ['desk 1280x720', 'ja', 'dim=1&page=0', 'story', 'hard', [], true]];
    // 狀態框每一行（畫面上的一行）的字、版面（紙、排法、鈕、--tt）、伸出框外的塊
    const M15 = () => {
      const $ = (id) => document.getElementById(id), root = document.documentElement, rd = ZHAN.render, st = $('status'), rot = ROT.on();
      const lines = [], it = document.createNodeIterator(st, NodeFilter.SHOW_TEXT); let n;
      while ((n = it.nextNode())) for (let i = 0; i < n.data.length; i++) {
        const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1);
        const z = [...rg.getClientRects()].find(z => z.width > 0 && z.height > 0); if (!z) continue;
        if (getComputedStyle(n.parentElement).visibility === 'hidden') continue;   // v0.14.16 換行處藏起來的「·」（照樣佔位置、不畫）
        const y = rot ? innerWidth - z.right + z.width / 2 : z.top + z.height / 2;   // 轉過的畫面：畫面的上緣是螢幕的右邊
        let L = lines.find(l => Math.abs(l.y - y) < 5); if (!L) lines.push(L = { y, s: '' }); L.s += n.data[i];
      }
      lines.sort((a, b) => a.y - b.y);
      const cs = getComputedStyle(st), cw = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const R4 = (b) => b ? [b.left, b.top, b.right, b.bottom].map(v => Math.round(v * 100) / 100) : null, Rc = (el) => el && el.offsetParent !== null && !el.classList.contains('hidden') ? ROT.rect(el) : null;
      return { lv: ZHAN.ui.state.statLv, seps: ZHAN.ui.state.statSeps, rows: lines.map(l => l.s.replace(/\u00a0/g, ' ').trim()), txt: st.textContent, st: R4(Rc(st)), btn: R4(Rc(document.querySelector('#topright .hudbtns'))),
        T: +rd.T.toFixed(3), ox: +rd.ox.toFixed(2), oy: +rd.oy.toFixed(2), t: rd.inset ? +rd.inset.t.toFixed(2) : null, tt: getComputedStyle(root).getPropertyValue('--tt'),
        stack: root.classList.contains('tstack'), tbtn: root.classList.contains('tbtn'), sw: st.style.maxWidth, over: [...st.querySelectorAll('.nw')].filter(e => e.offsetWidth > cw + 0.5).map(e => e.textContent) };
    };
    const frames = (p, n) => p.evaluate((n) => new Promise(res => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n || 8);
    const LAY = ['st', 'btn', 'T', 'ox', 'oy', 't', 'tt', 'stack', 'tbtn', 'sw'];
    const differ = (x, y) => LAY.filter(k => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map(k => k + ' ' + JSON.stringify(x[k]) + ' vs ' + JSON.stringify(y[k]));
    const cut = (r, w) => r.txt.replace(/\u00a0/g, ' ').includes(w) && !r.rows.some(x => x.includes(w));   // 這幾個字在狀態框裡、可是不在同一行
    const bare = (rows) => rows.map(x => x.replace(/^· ?/, '').replace(/ ?·$/, ''));   // 一行頭尾的「·」拿掉（v0.14.16 換行處不畫）
    // 整個重排一次（f：照哪一級寫，undefined 照挑的）；mem：'cold' 記著的全丟掉，'row1' 只丟第二行（陣、敵、難度）記著的——打仗時敵的數一變就是這樣
    const fresh = (p, f, mem) => p.evaluate(([f, mem]) => {
      if (f !== null) ZHAN.ui.statForce(f);
      const m = ZHAN.ui.state.statMemo;
      if (mem === 'cold') ZHAN.ui.state.statMemo = null; else if (mem === 'row1' && m) for (const k of [...m.keys()]) if (k.split('|')[2] === '1') m.delete(k);
      TOUCH.sig = ''; TOUCH.ctx = ''; ZHAN.ui.state.fitSig = '';
    }, [f, mem]);
    for (const [dev, lang, q, X, Y, names, orig, T0, dot, keep] of CASES) {
      const desk = dev.startsWith('desk '), wh = desk ? dev.slice(5).split('x').map(Number) : null;
      const t = await page8(desk ? { viewport: { width: wh[0], height: wh[1] } } : devs8[dev], lang, '?autostart=1' + (desk ? '' : '&touch=1') + '&diff=' + X + '&' + q), p = t.p, out = [];
      const name = dev.replace(' landscape', '') + ' ' + lang + ' ' + q + ' ' + X + (Y ? '→' + Y : '');
      await p.waitForTimeout(1200);
      await p.evaluate(() => { ZHAN.ui.closePanel(); const g = ZHAN.game; if (g.tutor) TUTOR.skip(g); if (g.dim === 3 && g.run && !g.run.six) g.run.six = [0, 0, 0, 0, 0, 0]; });
      if (Y) await p.evaluate((y) => { ZHAN.game.run.diffNext = y; }, Y);
      await p.evaluate(() => ZHAN.ui.setPause(true)); await frames(p, 12);
      const a = await p.evaluate(M15);   // 開場那一刻
      await fresh(p, 0); await frames(p, 10);   // 照原本寫，整個重排
      const b = await p.evaluate(M15);
      await fresh(p, undefined); await frames(p, 10);   // 照挑的，整個重排
      const c = await p.evaluate(M15);
      await fresh(p, null, 'cold'); await frames(p, 10);   // 再整個重排一次，記著的寫法全丟掉
      const d = await p.evaluate(M15);
      await fresh(p, null, 'row1'); await frames(p, 10);   // 再一次，只有第二行重挑（第一、三行照記的）
      const e = await p.evaluate(M15);
      if (!b.lv || b.lv.join('') !== '000') out.push('statForce(0) did not write the original (' + JSON.stringify(b.lv) + ')');
      const d1 = differ(c, b); if (d1.length) out.push('layout differs from the original: ' + d1.join('; '));
      if (c.txt !== b.txt || a.txt !== b.txt) out.push('text differs from the original: ' + JSON.stringify(c.txt) + ' vs ' + JSON.stringify(b.txt));
      const d2 = differ(c, d); if (d2.length || JSON.stringify(c.rows) !== JSON.stringify(d.rows) || JSON.stringify(c.lv) !== JSON.stringify(d.lv)) out.push('laid out again without the remembered picks it changed: ' + d2.join('; ') + ' ' + JSON.stringify(c.lv) + ' ' + JSON.stringify(d.lv) + ' ' + JSON.stringify(d.rows));
      const d3 = differ(e, d); if (d3.length || JSON.stringify(e.rows) !== JSON.stringify(d.rows) || JSON.stringify(e.lv) !== JSON.stringify(d.lv)) out.push('picking only the second line again it changed: ' + d3.join('; ') + ' ' + JSON.stringify(e.lv) + ' ' + JSON.stringify(e.rows));
      if (a.over.length || c.over.length) out.push('a block sticks out of the status: ' + JSON.stringify(a.over.concat(c.over)));
      for (const w of names) { if (cut(c, w)) out.push(JSON.stringify(w) + ' split'); if (!cut(b, w)) out.push(JSON.stringify(w) + ' was not split in the original either (the case tests nothing)'); }
      for (const w of keep || []) { if (!c.txt.replace(/\u00a0/g, ' ').includes(w)) out.push(JSON.stringify(w) + ' is not in the status'); else if (cut(c, w)) out.push(JSON.stringify(w) + ' split (it should stay on one line)'); }
      if (dot && (c.rows.some(x => x.startsWith('·')) || !b.rows.some(x => x.startsWith('·')))) out.push('a line still starts with “·” (or none did in the original): ' + JSON.stringify(c.rows));
      if (orig && JSON.stringify(bare(c.rows)) !== JSON.stringify(bare(b.rows))) out.push('expected the original lines ' + JSON.stringify(b.rows) + ', got ' + JSON.stringify(c.rows));
      if (T0 && Math.abs(c.T - T0) > 0.001) out.push('paper ' + c.T + ' (expected ' + T0 + ')');
      seen.push(name + ' ' + JSON.stringify(c.lv) + ' ' + JSON.stringify(b.rows) + ' → ' + JSON.stringify(c.rows));
      if (out.length) bad.push(name + ': ' + out.join(', '));
      errs.push(...t.errs); await t.ctx.close();
    }
    ok('v0.14.15 the status no longer splits a name mid-word: each line picks the strictest of four ways that wraps to as many lines as before (blocks whole, foreign names at spaces, counts and “·” as before, the original), and only if the whole box keeps its width and height to 0.01 px — so the paper, the arrangement, the top-right buttons and --tt match a status written the original way (statForce(0)) exactly, and the text is the same to the letter; “爐火純青” (and no line starting with “·”), “炉火纯青”, “坤（こん）”, “樣板”, “第一胞”, “故事”, “メビウスの帯”, “莫比烏斯環” and Vietnamese “0／6” stay whole on first-gen SE, third-gen SE, Galaxy S9+, Moto G4 and a rotated iPhone 13; the Vietnamese “Eyes on Six Roads” name stays on one line with “0／6” under it (Moto G4, iPhone 13, where it never broke, with “Chương 3” whole too); where keeping a name whole takes another line it stays as before (first-gen SE English “Chapter” “2”); 900×540 Vietnamese prologue keeps 23.43 px a cell; laid out again it stays the same, also with the remembered picks thrown away or with only the second line picked afresh; no block sticks out of the box', bad.length === 0, bad.length ? bad : seen);
    // 別處改了狀態框能多寬（不是 touch.js、fitTop() 排的）：狀態框一變大小，半息內照新的寬重挑，寬高照舊跟照原本寫一樣
    {
      const t = await page8({ viewport: { width: 1280, height: 720 } }, 'hant', '?autostart=1&diff=hard&dim=2&page=0'), p = t.p, out = [];
      await p.waitForTimeout(1200);
      await p.evaluate(() => { ZHAN.ui.closePanel(); const g = ZHAN.game; if (g.tutor) TUTOR.skip(g); ZHAN.ui.setPause(true); });
      await frames(p, 12);
      const a = await p.evaluate(M15);
      await p.evaluate(() => { document.getElementById('status').style.maxWidth = '110px'; });
      await p.waitForTimeout(800);
      const b = await p.evaluate(M15);
      await p.evaluate(() => ZHAN.ui.statForce(0)); await frames(p, 6);
      const c = await p.evaluate(M15);
      await p.evaluate(() => ZHAN.ui.statForce(undefined)); await frames(p, 6);
      if (a.rows.length > 2) out.push('the wide status already wraps: ' + JSON.stringify(a.rows));
      if (JSON.stringify(b.lv) === JSON.stringify(a.lv) || b.lv.join('') === '000') out.push('not picked again at the new width: ' + JSON.stringify(a.lv) + ' → ' + JSON.stringify(b.lv));
      if (JSON.stringify(b.st) !== JSON.stringify(c.st) || b.txt !== c.txt) out.push('the re-picked status is not the size of the original at 110 px: ' + JSON.stringify(b.st) + ' vs ' + JSON.stringify(c.st));
      if (b.over.length) out.push('a block sticks out: ' + JSON.stringify(b.over));
      for (const w of ['第二章', '正面', '爐火純青']) { if (cut(b, w)) out.push(JSON.stringify(w) + ' split at 110 px'); if (!cut(c, w)) out.push(JSON.stringify(w) + ' was not split in the original at 110 px either'); }
      ok('v0.14.15 …narrowed from elsewhere (110 px on a 1280×720 desktop, Chinese 2D), the status is picked again within 0.8 s at the new width, the size of a status written the original way, with “第二章”, “正面”, “爐火純青” whole', out.length === 0, out.length ? out : [a.rows, b.lv, b.rows, c.rows]);
      errs.push(...t.errs); await t.ctx.close();
    }
    // ---- v0.14.16 換行處不畫「·」（§2.75，使用者：「要的 一次改好」）：一行開頭的藏起來（照樣佔位置）、一行結尾的連前面的空白拿掉；
    //      拿掉以後下一行開頭的字擠得上來的（原本差不到一個「 ·」寬才換行），拿掉並在原處換行（<br class="sb">）。狀態框的框、紙、排法、鈕、--tt
    //      跟照原本寫（statForce(0)）一模一樣，字一字不差（textContent），每一行還是斷在同一處（跟照 v0.14.15 畫（statNoSeps）比，只差頭尾的「·」）----
    {
      const bad = [], seen = [], kinds = { h: 0, x: 0, br: 0, pin: 0 };
      // [裝置, 文字, 網址, 現在的難度, 下一關的難度, 至少要有的（h 行首藏、x 行尾拿掉、br 拿掉並換行、pin 框的寬釘在原本的寬）, 開場等幾毫秒才停（預設 1200）]
      const C16 = [
        ['iPhone 13 landscape', 'hant', 'dim=1&page=0', 'hard', null, ['x', 'br']],   // 「卷一 · 第一章 ·」「第一段 · 起」：拿掉「第一段」就擠得上來，在原處換行
        ['Moto G4 landscape', 'vi', 'dim=4&page=1', 'easy', null, ['x', 'br']],   // 「Đoạn 2 · Dạo ·」「bản thử」
        ['Moto G4 landscape', 'ja', 'dim=3&page=1', 'story', null, ['h']],   // 「巻一 · 第三章 · 第二胞」「· 震（しん）· 雷」
        ['Moto G4 landscape', 'hant', 'dim=3&page=1', 'normal', null, ['x', 'br', 'pin']],   // 「卷一 · 第三章 · 第二胞 · 震 ·」「雷」：拿掉並換行，框最寬可以多寬就少了一截，釘住原本的寬
        ['iPhone SE landscape', 'en', 'dim=3&page=3', 'story', null, ['x', 'br', 'pin']],   // 「Scroll 1 · Chapter 3 · Cell 4 · Gèn 艮 ·」「Mountain」
        ['iPhone 13 landscape', 'en', 'dim=1&page=1', 'normal', null, ['x', 'h']],   // 「Scroll 1 · Chapter 1 ·」「Stretch 2 ·」……「· Advanced」
        ['iPhone SE landscape', 'en', 'dim=2&page=2', 'easy', null, ['x']],   // 地名照原本（「Chapter」「2」），陣、敵那一行拿掉
        ['iPhone SE landscape', 'hans', 'dim=1&page=0', 'hard', null, ['x']],   // 簡體在顯示那一層轉（拆開的文字節點照樣轉）
        ['iPhone 13', 'hant', 'dim=1&page=0', 'hard', null, ['x']],   // 直拿轉橫
        ['Pixel 9 landscape', 'vi', 'dim=3&page=0', 'easy', 'hard', []],   // 排了下一關（手機的兩個 .dn）
        ['iPhone 11 Pro landscape', 'vi', 'dim=2&page=0', 'hard', null, ['x', 'br'], 700],   // 「đợt ●●●●● ·」「địch 0 ·」「Lô hỏa thuần thanh」：拿掉「địch 0」後面那一點，「địch 0」自己就擠上前一行——前一行那一點也在原處換行（敵還沒出來時：700 毫秒就停）
        ['desk 900x540', 'vi', 'pro=1', 'easy', null, []]];
      for (const [dev, lang, q, X, Y, need, wait] of C16) {
        const desk = dev.startsWith('desk '), wh = desk ? dev.slice(5).split('x').map(Number) : null;
        const t = await page8(desk ? { viewport: { width: wh[0], height: wh[1] } } : devs8[dev], lang, '?autostart=1' + (desk ? '' : '&touch=1') + '&diff=' + X + '&' + q), p = t.p, out = [];
        const name = dev.replace(' landscape', '') + ' ' + lang + ' ' + q + ' ' + X + (Y ? '→' + Y : '');
        await p.waitForTimeout(wait || 1200);
        await p.evaluate(() => { ZHAN.ui.closePanel(); const g = ZHAN.game; if (g.tutor) TUTOR.skip(g); if (g.dim === 3 && g.run && !g.run.six) g.run.six = [0, 0, 0, 0, 0, 0]; });
        if (Y) await p.evaluate((y) => { ZHAN.game.run.diffNext = y; }, Y);
        await p.evaluate(() => ZHAN.ui.setPause(true)); await frames(p, 12);
        await fresh(p, 0); await frames(p, 10); const b = await p.evaluate(M15);   // 照原本寫
        await p.evaluate(() => { ZHAN.ui.state.statNoSeps = true; }); await fresh(p, undefined); await frames(p, 10); const v = await p.evaluate(M15);   // 照 v0.14.15 畫（先設、再整個重排）
        await p.evaluate(() => { ZHAN.ui.state.statNoSeps = false; }); await fresh(p, null); await frames(p, 10); const c = await p.evaluate(M15);   // 這一版
        await fresh(p, null, 'row1'); await frames(p, 10); const e = await p.evaluate(M15);   // 只有第二行重挑（打仗時敵的數一變就是這樣）
        const html = await p.evaluate(() => document.getElementById('status').innerHTML);
        const d1 = differ(c, b); if (d1.length) out.push('layout differs from the original: ' + d1.join('; '));
        const d2 = differ(c, v); if (d2.length) out.push('layout differs from v0.14.15: ' + d2.join('; '));
        if (c.txt !== b.txt || c.txt !== v.txt) out.push('text differs: ' + JSON.stringify(c.txt) + ' vs ' + JSON.stringify(b.txt));
        if (JSON.stringify(c.lv) !== JSON.stringify(v.lv)) out.push('picked another way: ' + JSON.stringify(c.lv) + ' vs ' + JSON.stringify(v.lv));
        if (JSON.stringify(c.rows) !== JSON.stringify(bare(v.rows))) out.push('lines are not v0.14.15’s minus the dots at the breaks: ' + JSON.stringify(v.rows) + ' → ' + JSON.stringify(c.rows));
        if (c.rows.some(x => x.startsWith('·') || x.endsWith('·'))) out.push('a line still starts or ends with “·”: ' + JSON.stringify(c.rows));
        const d3 = differ(e, c); if (d3.length || JSON.stringify(e.rows) !== JSON.stringify(c.rows)) out.push('picking only the second line again it changed: ' + d3.join('; ') + ' ' + JSON.stringify(e.rows));
        if (c.over.length) out.push('a block sticks out: ' + JSON.stringify(c.over));
        const sp = c.seps || { h: 0, x: 0, br: 0, keep: 0 };
        for (const k of need) if (!sp[k]) out.push('expected some “' + k + '” here: ' + JSON.stringify(sp) + ' ' + JSON.stringify(v.rows));
        if (sp.keep) out.push(sp.keep + ' dot(s) at a break kept (removing them moved the box): ' + JSON.stringify(c.rows));
        // 框的寬釘住的：釘的就是原本的寬（照 1/64 點）；框能多寬的條件變了（別處收窄 30 點）就放掉、照新的寬重挑，放回去又跟原本一樣
        const pin = await p.evaluate(() => document.getElementById('status').style.minWidth);
        if (!!pin !== !!sp.pin) out.push('pinned width ' + JSON.stringify(pin) + ' but counted ' + sp.pin);
        if (pin && Math.abs(parseFloat(pin) - (b.st[2] - b.st[0])) > 0.02) out.push('pinned at ' + pin + ', the original box is ' + (b.st[2] - b.st[0]).toFixed(3) + ' wide');
        if (pin) {
          const sw0 = await p.evaluate(() => document.getElementById('status').style.maxWidth);
          await p.evaluate((w) => { document.getElementById('status').style.maxWidth = w + 'px'; }, parseFloat(pin) - 30); await frames(p, 4);
          const n = await p.evaluate(() => { const st = document.getElementById('status'); return { pin: st.style.minWidth, w: ROT.rect(st).width, mw: parseFloat(st.style.maxWidth) }; });
          if (n.w > n.mw + 0.5 || (n.pin && parseFloat(n.pin) > n.mw + 0.5)) out.push('still pinned after the status was narrowed from elsewhere: ' + JSON.stringify(n));
          await p.evaluate((w) => { document.getElementById('status').style.maxWidth = w; }, sw0); await frames(p, 4); await p.waitForTimeout(600); await frames(p, 4);
          const r = await p.evaluate(M15), d4 = differ(r, c);
          if (d4.length || JSON.stringify(r.rows) !== JSON.stringify(c.rows)) out.push('not back to the same after the width came back: ' + d4.join('; ') + ' ' + JSON.stringify(r.rows));
        }
        if (lang === 'hans' && !/炉火纯青/.test(c.txt)) out.push('not converted to simplified: ' + JSON.stringify(c.txt));
        if ((html.match(/<br class="sb">/g) || []).length !== (sp.br || 0)) out.push('line breaks put in (' + (html.match(/<br class="sb">/g) || []).length + ') are not the ones counted (' + (sp.br || 0) + ')');
        for (const k of ['h', 'x', 'br', 'pin']) kinds[k] += sp[k] || 0;
        seen.push(name + ' ' + JSON.stringify(sp) + ' ' + JSON.stringify(v.rows) + ' → ' + JSON.stringify(c.rows));
        if (out.length) bad.push(name + ': ' + out.join(', '));
        errs.push(...t.errs); await t.ctx.close();
      }
      ok('v0.14.16 no “·” is drawn where the status breaks a line: one starting a line is hidden (it keeps its place, so nothing moves; the box is right-aligned), one ending a line goes with the space before it, and where the next block would then fit up there the line breaks there instead (the box then keeps its width pinned, let go once it may get narrower); the box, the paper, the arrangement, the top-right buttons and --tt match a status written the original way and v0.14.15 exactly, the text is the same to the letter, every line breaks where v0.14.15 did (minus the dots at the breaks), picking the second line again keeps it, simplified text still converts — Chinese, Vietnamese, Japanese and English on iPhone 13, Moto G4, first-gen SE, a rotated iPhone 13, Pixel 9 (with the next level scheduled) and a 900×540 desktop; where taking a dot away lets the lone block on that line (“địch 0”) climb onto the line before, whose dot is gone too, that dot breaks the line in its place as well (iPhone 11 Pro, Vietnamese 2D)', bad.length === 0 && kinds.h > 0 && kinds.x > 0 && kinds.br > 0 && kinds.pin > 0, bad.length ? bad : seen);
      // 別處改了狀態框能多寬：照新的寬重挑以後，換行處照樣不畫「·」，大小跟照原本寫一樣
      {
        const t = await page8({ viewport: { width: 1280, height: 720 } }, 'hant', '?autostart=1&diff=hard&dim=2&page=0'), p = t.p, out = [];
        await p.waitForTimeout(1200);
        await p.evaluate(() => { ZHAN.ui.closePanel(); const g = ZHAN.game; if (g.tutor) TUTOR.skip(g); ZHAN.ui.setPause(true); });
        await frames(p, 12);
        await p.evaluate(() => { document.getElementById('status').style.maxWidth = '110px'; });
        await p.waitForTimeout(800);
        const a = await p.evaluate(M15);
        await p.evaluate(() => ZHAN.ui.statForce(0)); await frames(p, 6);
        const o = await p.evaluate(M15);
        await p.evaluate(() => ZHAN.ui.statForce(undefined)); await frames(p, 6);
        if (a.rows.some(x => x.startsWith('·') || x.endsWith('·'))) out.push('a line starts or ends with “·” at 110 px: ' + JSON.stringify(a.rows));
        if (!o.rows.some(x => x.startsWith('·') || x.endsWith('·'))) out.push('the original at 110 px has no dot at a break either (the case tests nothing): ' + JSON.stringify(o.rows));
        if (JSON.stringify(a.st) !== JSON.stringify(o.st) || a.txt !== o.txt) out.push('not the size of the original at 110 px: ' + JSON.stringify(a.st) + ' vs ' + JSON.stringify(o.st));
        ok('v0.14.16 …narrowed from elsewhere (110 px on a 1280×720 desktop, Chinese 2D), picked again at the new width with no “·” at a break, the size of a status written the original way', out.length === 0, out.length ? out : [a.rows, o.rows]);
        errs.push(...t.errs); await t.ctx.close();
      }
    }
    ok('…no page errors', errs.length === 0, errs.slice(0, 3));
  }
}

// ============ S. 試玩版（v0.13.6；使用者：放到網頁上，到二維第一關結束）：src/demo.js、build-single.py --demo ============
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'zh-TW' }), d = reach(await ctx.newPage()), derr = [];
  d.on('pageerror', e => derr.push(e.message)); d.on('console', m => { if (m.type() === 'error') derr.push(m.text()); });
  await d.addInitScript(() => { try { localStorage.setItem('xieyi.zhan.lesson', 'off'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); } catch (e) {} });
  await d.goto(base + '?demo=1&dim=3', { waitUntil: 'load' });
  await d.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 }); await d.waitForTimeout(500);
  ok('demo: the start page carries a 試玩 note and hides the 4D prototype link (and the 3D and 4D tutorials, v0.13.14, v0.13.15)', await d.evaluate(() => Game.demo() && !document.getElementById('demo-note').classList.contains('hidden') && /試玩/.test(document.getElementById('demo-note').textContent) && document.getElementById('btn-4d').classList.contains('hidden') && document.getElementById('btn-t3').classList.contains('hidden') && document.getElementById('btn-t4').classList.contains('hidden')));   // v0.13.14 三維教程、v0.13.15 四維教程：試玩走不到
  await d.click('#btn-new'); await d.waitForTimeout(400);
  ok('demo: ?dim=3 in the address is ignored (no jumping past the demo)', await d.evaluate(() => ZHAN.game.dim <= 1 && !ZHAN.game.run.skip), await d.evaluate(() => ZHAN.game.dim));
  await d.evaluate(() => { const g = ZHAN.game; g.tutor = null; g.enterDim(2, { page: 0, tutorial: false }); ZHAN.ui.closePanel(); g.introT = 0.05; });
  for (let i = 0; i < 80 && await d.evaluate(() => ZHAN.game.state === 'play'); i++) { await d.evaluate(() => { const g = ZHAN.game; ZHAN.ui.closePanel(); for (const e of g.foes.slice()) { e.spawnT = 0; g.hitFoe(e, 1e6, {}); } }); await d.waitForTimeout(120); }
  ok('demo: clearing the front ends the demo instead of the 三選一 (saved like the full game: front cleared, reward pending)', await d.evaluate(() => { const g = ZHAN.game, sv = JSON.parse(localStorage.getItem('xieyi.zhan.run')); return g.state === 'demoend' && !g.offers && document.getElementById('reward').classList.contains('hidden') && sv.dim === 2 && sv.page === 0 && sv.reward === true; }), await d.evaluate(() => ZHAN.game.state));
  await d.waitForTimeout(1400);
  ok('…the 待續 card shows on top, with this run’s numbers and a link to the game’s page', await d.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!e && !!e.closest('#demoend') && /試玩到這裡/.test(document.getElementById('demoend-text').textContent) && /正字 \d+/.test(document.getElementById('demoend-text').textContent) && document.getElementById('demoend-site').href === 'https://stejoy.com/litouzhibei/'; }));
  await d.keyboard.press('Digit1'); await d.waitForTimeout(150);
  ok('…keys 1–3 do nothing there (no 三選一 behind it)', await d.evaluate(() => ZHAN.game.state === 'demoend' && ZHAN.game.run.page === 0));
  await d.keyboard.press('Enter'); await d.waitForTimeout(400);
  ok('…Enter goes home; the slot says the demo is done and can still be resumed', await d.evaluate(() => !document.getElementById('start').classList.contains('hidden') && /試玩寫完/.test(document.querySelector('#slots .slot[data-slot="1"]').textContent) && !document.getElementById('st-live').classList.contains('hidden')));
  await d.click('#btn-cont'); await d.waitForTimeout(400);
  ok('…resuming that save lands on the 待續 card again, not the 三選一', await d.evaluate(() => ZHAN.game.state === 'demoend' && document.getElementById('reward').classList.contains('hidden')));
  await d.waitForTimeout(1300); await d.keyboard.press('Enter'); await d.waitForTimeout(300);
  await d.evaluate(() => { const s = JSON.parse(localStorage.getItem('xieyi.zhan.run')); localStorage.setItem('xieyi.zhan.run2', JSON.stringify(Object.assign({}, s, { dim: 3, page: 2, reward: false }))); ZHAN.game.setSlot(2); ZHAN.ui.goHome(); });
  await d.keyboard.press('Enter'); await d.waitForTimeout(300);
  ok('demo: a full-game save that went further cannot be resumed (no 續, Enter does nothing, the save stays)', await d.evaluate(() => { const c = document.querySelector('#slots .slot[data-slot="2"]'); return !c.querySelector('.slot-go') && /試玩接不上/.test(c.textContent) && document.getElementById('st-live').classList.contains('hidden') && !document.getElementById('start').classList.contains('hidden') && JSON.parse(localStorage.getItem('xieyi.zhan.run2')).dim === 3; }));
  // 1280×720、四格都有存檔時四種文字都不用捲（多了試玩那枚小籤）
  await d.evaluate(() => { const s = JSON.parse(localStorage.getItem('xieyi.zhan.run')); ['xieyi.zhan.run2', 'xieyi.zhan.run3'].forEach(k => localStorage.setItem(k, JSON.stringify(Object.assign({}, s, { dim: 1, page: 2, reward: false })))); ZHAN.game.setSlot(1); ZHAN.ui.goHome(); });
  const dfit = [];
  for (const lang of ['en', 'ja', 'vi', 'hant']) {
    await d.click(lang === 'hant' ? '[data-lang="hant"]' : '[data-enlang="' + lang + '"]'); await d.waitForTimeout(250);
    dfit.push(await d.evaluate(() => { const pn = document.querySelector('#start .panel'), r = document.getElementById('demo-note').getBoundingClientRect(), b = document.getElementById('btn-new').getBoundingClientRect(); return pn.scrollHeight <= pn.clientHeight + 1 && r.height > 0 && r.bottom <= innerHeight && b.bottom <= innerHeight; }));
  }
  ok('demo: start page at 1280×720 with four saves fits without scrolling in en, ja, vi and 繁體 (the 試玩 note on screen)', dfit.every(Boolean), dfit);
  await d.goto(base + '?demo=1&lang=ja', { waitUntil: 'load' });
  await d.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 }); await d.waitForTimeout(500);
  ok('?lang=ja (from the site’s Japanese page) opens in Japanese, remembers it, and drops lang from the address but keeps demo', await d.evaluate(() => EN.lang === 'ja' && localStorage.getItem('xieyi.lang') === 'ja' && !/lang=/.test(location.search) && /demo=1/.test(location.search) && /体験版/.test(document.getElementById('demo-note').textContent)));
  await d.goto(base + '?lang=hans', { waitUntil: 'load' });
  await d.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 }); await d.waitForTimeout(500);
  ok('?lang=hans opens in 简体; without demo=1 it is the full game (4D prototype link back)', await d.evaluate(() => I18N.hans && !EN.on && !Game.demo() && !document.getElementById('btn-4d').classList.contains('hidden') && !document.getElementById('btn-t3').classList.contains('hidden') && document.getElementById('demo-note').classList.contains('hidden')));
  ok('demo: no page errors', derr.length === 0, derr.slice(0, 5));
  await ctx.close();
}

// ============ W. 存檔匯出、匯入（v0.13.9，提案第 10 項：試玩在 stejoy.com、完整版在 claude.ai，兩邊的瀏覽器存檔互相看不到）：src/xfer.js、Game.packXfer／parseXfer／cleanRun／meIn ============
{
  // 中文檔名：LANG=C 時 Chromium 會把非 ASCII 的下載檔名改成 download（玩家的系統都是 UTF-8），這一段另開一個 UTF-8 的瀏覽器
  const xb = await chromium.launch({ env: Object.assign({}, process.env, { LANG: 'C.UTF-8' }) }), xerr = [];
  const RUN = { v: 3, diff: 'hard', loop: 0, dim: 2, page: 1, learned: ['大', '口', '寸'], boons: {}, kills: 3, casts: 1, zheng: 2, time: 100, hp: 87.5, seen: [], uses: {} };
  // claude.ai 的 downloads 能力（模擬）：__dl 決定 save 怎麼回；__dlNull 時 use('downloads') 回 null
  const CLAUDE = () => { window.__dl = 'ok'; window.claude = { use: async (n) => (n !== 'downloads' || window.__dlNull ? null : { save: async (o) => { if (window.__dl !== 'ok') { const e = new Error(window.__dl); e.code = window.__dl; throw e; } window.__saved = o; return { status: 'saved' }; } }) }; };
  async function xpage(lang, q, o) {
    o = o || {};
    const ctx = await xb.newContext(Object.assign({ viewport: { width: 1280, height: 720 }, locale: 'zh-TW', acceptDownloads: true }, o.ctx || {})), p = reach(await ctx.newPage());
    p.on('pageerror', (e) => xerr.push(lang + ' pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') xerr.push(lang + ' console: ' + m.text()); });
    await p.addInitScript(([l, run, seed]) => { try { if (sessionStorage.getItem('x.init')) return; sessionStorage.setItem('x.init', '1'); localStorage.clear(); localStorage.setItem('xieyi.lang', l); localStorage.setItem('xieyi.zhan.lesson', 'off'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1');
      if (seed) { localStorage.setItem('xieyi.zhan.run', JSON.stringify(run)); localStorage.setItem('xieyi.zhan.ach', JSON.stringify({ '由點及線': { t: 1, diff: 'hard' } })); localStorage.setItem('xieyi.zhan.taught', JSON.stringify(['大'])); localStorage.setItem('xieyi.zhan.copy', JSON.stringify({ '大': 2 })); } } catch (e) {} }, [lang, RUN, o.seed !== false]);
    if (o.claude) await p.addInitScript(CLAUDE);
    if (o.claudeNull) await p.addInitScript(() => { window.__dlNull = true; });
    await p.goto(base + (q || ''), { waitUntil: 'load' }); await p.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 }); await p.waitForTimeout(400);
    return { ctx, p };
  }
  const slotBtns = (p) => p.evaluate(() => [1, 2, 3, 4].map(n => [...document.querySelectorAll('#slots .slot[data-slot="' + n + '"] .slot-btns button')].map(b => b.textContent).join('|')));
  const xstate = (p) => p.evaluate(() => ({ open: XFER.isOpen(), title: document.getElementById('xfer-title').textContent, text: document.getElementById('xfer-text').textContent, help: document.getElementById('xfer-help').textContent, note: document.getElementById('xfer-note').textContent,
    btns: [...document.querySelectorAll('#xfer-btns button')].map(b => b.textContent).join('|'), area: document.getElementById('xfer-area').classList.contains('hidden') ? null : document.getElementById('xfer-area').value, ro: document.getElementById('xfer-area').readOnly, state: ZHAN.game.state }));
  const xbtn = async (p, label) => { await p.evaluate((l) => { const b = [...document.querySelectorAll('#xfer-btns button')].find(x => x.textContent === l); if (!b) throw new Error('no button ' + l); b.click(); }, label); await p.waitForTimeout(150); };

  // ---- 起始頁的鈕：有存檔「續 匯出 清」、空格「匯入」、無敵格還沒寫過「續 匯入 清」 ----
  const { ctx, p } = await xpage('hant');
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  ok('v0.13.9 save export/import: slots with a save have 續 匯出 清, empty slots have 匯入, the untouched God slot has 匯入 in place of 匯出', JSON.stringify(await slotBtns(p)) === JSON.stringify(['續|匯出|清', '匯入', '匯入', '續|匯入|清']), await slotBtns(p));
  // ---- 匯出：面板、鍵盤不漏到遊戲、Enter 按的是「存成檔案」、下載的檔 ----
  await p.click('#slots .slot[data-slot="1"] .slot-out'); await p.waitForTimeout(250);
  let x = await xstate(p);
  ok('…匯出 opens 「匯出存檔 · 第一格」 with what is in the slot and three buttons (存成檔案 first, focused)', x.open && x.title === '匯出存檔 · 第一格' && /^卷一 · 第二章/.test(x.text) && x.btns === '存成檔案|複製文字|關閉' && await p.evaluate(() => document.activeElement && document.activeElement.textContent === '存成檔案'), x);
  await p.keyboard.press('Digit1'); await p.keyboard.press('KeyN'); await p.waitForTimeout(100);
  ok('…keys do not reach the game while it is open (1 and N do nothing; still on the start page)', await p.evaluate(() => XFER.isOpen() && ZHAN.game.state === 'start' && !document.getElementById('start').classList.contains('hidden')));
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 6000 }).catch(() => null), p.keyboard.press('Enter')]);
  const fname = dl ? dl.suggestedFilename() : '', ftext = dl ? fs.readFileSync(await dl.path(), 'utf8') : '{}', fobj = JSON.parse(ftext);
  ok('…Enter saves the file (the focused button), not a new game: 力透紙背-第一格-日期-時分.json', !!dl && /^力透紙背-第一格-\d{8}-\d{4}\.json$/.test(fname) && await p.evaluate(() => ZHAN.game.state === 'start'), fname);
  const ver = await p.evaluate(() => R.VERSION);
  ok('…the file: kind xieyi-zhan-save, this version, slot 1, not the demo, the slot’s game as stored, and the person’s records (achievements, taught characters, practice counts)', fobj.kind === 'xieyi-zhan-save' && fobj.ver === ver && fobj.slot === 1 && fobj.demo === false && fobj.save && fobj.save.dim === 2 && fobj.save.page === 1 && fobj.save.hp === 87.5 && fobj.save.learned.join('') === '大口寸' && fobj.me && fobj.me.ach['由點及線'] && fobj.me.taught.join('') === '大' && fobj.me.copy['大'] === 2, Object.keys(fobj));
  x = await xstate(p);
  ok('…and the panel says it downloaded, by name', /^下載了：力透紙背-第一格-/.test(x.note), x.note);
  await xbtn(p, '複製文字'); await p.waitForTimeout(150);
  x = await xstate(p);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok('…複製文字 shows the same text read-only (data-noconv, never turned into 简体) and puts it on the clipboard', x.area === ftext && x.ro && clip === ftext && /^已經複製了/.test(x.note) && await p.evaluate(() => document.getElementById('xfer-area').hasAttribute('data-noconv')), x.note);
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  ok('…Esc closes it; the start page stays', await p.evaluate(() => !XFER.isOpen() && ZHAN.game.state === 'start' && !document.getElementById('start').classList.contains('hidden')));

  // ---- 匯入：貼上文字（多一個成就、教過的字、習字次數、說過的紙籤，局走到三維第三個胞） ----
  const pack2 = JSON.parse(ftext);
  Object.assign(pack2.save, { dim: 3, page: 2 }); pack2.me.ach['一字不差'] = { t: 5, diff: 'hard' }; pack2.me.ach['由點及線'] = { t: 9, diff: 'easy' }; pack2.me.taught = ['大', '口']; pack2.me.copy = { '大': 1, '口': 4 }; pack2.me.tips = { scatter: 1 };
  const text2 = JSON.stringify(pack2);
  await p.click('#slots .slot[data-slot="2"] .slot-in'); await p.waitForTimeout(250);
  x = await xstate(p);
  ok('…匯入 on an empty slot opens 「匯入存檔 · 讀進第二格」 with a box to paste into (focused on a computer) and 選檔案 讀進第二格 關閉', x.open && x.title === '匯入存檔 · 讀進第二格' && x.area === '' && !x.ro && x.btns === '選檔案|讀進第二格|關閉' && await p.evaluate(() => document.activeElement && document.activeElement.id === 'xfer-area'), x);
  await xbtn(p, '讀進第二格');
  ok('…讀進 with nothing in the box asks for a file or text first', /^先選檔案/.test((await xstate(p)).note), (await xstate(p)).note);
  await p.fill('#xfer-area', text2); await p.waitForTimeout(150);
  x = await xstate(p);
  ok('…pasting says what the save is before anything is written', /^這一份：卷一 · 第三章/.test(x.note) && /按「讀進第二格」/.test(x.note) && await p.evaluate(() => localStorage.getItem('xieyi.zhan.run2') === null), x.note);
  await xbtn(p, '讀進第二格'); await p.waitForTimeout(150);
  x = await xstate(p);
  const st2 = await p.evaluate(() => ({ run: JSON.parse(localStorage.getItem('xieyi.zhan.run2')), ach: JSON.parse(localStorage.getItem('xieyi.zhan.ach')), taught: JSON.parse(localStorage.getItem('xieyi.zhan.taught')), copy: JSON.parse(localStorage.getItem('xieyi.zhan.copy')), tips: JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}'), prac: PRACTICE.count('口'), slot: ZHAN.game.slot }));
  ok('…讀進第二格 writes the game into slot 2 and selects it; the panel says what came in, that 1 achievement was added, and offers 續卷', st2.run && st2.run.dim === 3 && st2.run.page === 2 && st2.run.hp === 87.5 && st2.slot === 2 && /^讀進第二格了：卷一 · 第三章/.test(x.text) && x.help === '另外補上 1 個這裡還沒有的成就。' && x.btns === '續卷|關閉', x);
  ok('…the person’s records merge and never go down: the missing achievement added (the one already here keeps its date), taught characters joined, practice counts take the larger, the 小紙籤 said', st2.ach['一字不差'] && st2.ach['由點及線'].t === 1 && st2.taught.join('') === '大口' && st2.copy['大'] === 2 && st2.copy['口'] === 4 && st2.prac === 4 && st2.tips.scatter === 1, st2);
  await xbtn(p, '續卷'); await p.waitForTimeout(900);
  ok('…續卷 goes straight into the imported game (三維, the third cell), and the 存檔 panel under it closes too (v0.13.12)', await p.evaluate(() => !XFER.isOpen() && document.getElementById('savepanel').classList.contains('hidden') && ZHAN.ui.state.panel !== 'savepanel' && ZHAN.game.dim === 3 && ZHAN.game.run.page === 2 && ZHAN.game.slot === 2), await p.evaluate(() => [ZHAN.game.state, ZHAN.game.dim, ZHAN.game.run && ZHAN.game.run.page]));
  await p.evaluate(() => { ZHAN.ui.closePanel(); if (ZHAN.game.tutor) TUTOR.skip(ZHAN.game); ZHAN.ui.goHome(); ZHAN.game.setSlot(1); ZHAN.ui.goHome(); }); await p.waitForTimeout(250);   // 先回主頁（存的是第二格）再選第一格

  // ---- 匯入：選檔案；太大的檔 ----
  await p.click('#slots .slot[data-slot="3"] .slot-in'); await p.waitForTimeout(200);
  await p.setInputFiles('#xfer-file', { name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(ftext) }); await p.waitForTimeout(300);
  x = await xstate(p);
  ok('…選檔案 reads the file into the box and says what it is', x.area === ftext && /^這一份：卷一 · 第二章/.test(x.note), x.note);
  await p.setInputFiles('#xfer-file', { name: 'big.json', mimeType: 'application/json', buffer: Buffer.alloc(1100000, 32) }); await p.waitForTimeout(200);
  ok('…a file over 1 MB is turned away without reading it', /太大/.test((await xstate(p)).note), (await xstate(p)).note);
  await xbtn(p, '讀進第三格'); await p.waitForTimeout(100);
  ok('…and the file read before it still goes in', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('xieyi.zhan.run3')); return !!s && s.dim === 2 && s.page === 1; }));
  await xbtn(p, '關閉');

  // ---- 讀不進的：不是 JSON、別的遊戲、比這一版新、欄位不合、塞字串、無敵格的局進一般格、一般的局進無敵格；舊版存檔照 Game.migrate 換新 ----
  const bad = [];
  const tryIn = async (n, text) => { await p.evaluate((n) => { XFER.close(); localStorage.removeItem(Game.runKey(n)); if (n === 4) Game.ensureGodSlot('normal'); XFER.openImport(n); }, n); await p.fill('#xfer-area', text); await p.waitForTimeout(60); const peek = (await xstate(p)).note; await xbtn(p, n === 4 ? '讀進無敵格' : '讀進第三格'); const r = await xstate(p); return { peek, note: r.note, help: r.help, stored: await p.evaluate((n) => JSON.parse(localStorage.getItem(Game.runKey(n))), n) }; };
  const cases = [
    ['not JSON', 3, 'hello 存檔', /^看不懂這段文字/],
    ['a 墨畫蒼生 save', 3, JSON.stringify({ kind: 'xieyi-save', ver: 'v0.10.1', data: {} }), /^這不是《力透紙背》的存檔/],
    ['a newer version (wrapped)', 3, JSON.stringify(Object.assign({}, fobj, { ver: '0.99.0' })), /新的版本（v0\.99\.0）/],
    ['a newer save format (v: 4)', 3, JSON.stringify(Object.assign({}, RUN, { v: 4 })), /新的版本/],
    ['markup in a field', 3, JSON.stringify(Object.assign({}, RUN, { loop: '<img src=x onerror="window.__x=1">' })), /^這份存檔讀不出來/],
    ['a page past the chapter', 3, JSON.stringify(Object.assign({}, RUN, { page: 7 })), /^這份存檔讀不出來/],
    ['characters the game does not have', 3, JSON.stringify(Object.assign({}, RUN, { learned: ['龍'] })), /^這份存檔讀不出來/],
    ['a God-slot game into an ordinary slot', 3, JSON.stringify(Object.assign({}, RUN, { god: true })), /^這是無敵格的局/],
    ['an ordinary game into the God slot', 4, JSON.stringify(RUN), /^這不是無敵格的局/],
  ];
  for (const [name, n, text, re] of cases) { const r = await tryIn(n, text); const kept = n === 4 ? !!r.stored && r.stored.god && r.stored.dim === 1 && !(r.stored.kills > 0) : r.stored === null; if (!(re.test(r.note) && kept)) bad.push(name + ': ' + r.note); }
  ok('…turned away, with the reason, and nothing written: not JSON, a 墨畫蒼生 save, a newer version, the v: 4 format, markup in a field, a page past the chapter, unknown characters, a God-slot game into an ordinary slot, an ordinary game into the God slot', bad.length === 0, bad);
  ok('…markup in a file never reaches the page', await p.evaluate(() => window.__x === undefined && !document.querySelector('#xfer img')));
  let r = await tryIn(3, JSON.stringify(RUN));
  ok('…a bare game (what localStorage holds, no wrapper) is read', !!r.stored && r.stored.dim === 2 && r.stored.page === 1 && r.help === '', r.note);
  r = await tryIn(3, JSON.stringify({ v: 2, diff: 'normal', loop: 0, dim: 2, page: 3, learned: ['大', '口', '寸'], boons: {}, kills: 1, casts: 0, zheng: 0, time: 5, hp: 100, seen: [] }));
  ok('…an old v2 save is updated the way Game.migrate does it (二維 page 3 → the Möbius page)', !!r.stored && r.stored.v === 3 && r.stored.page === 2 && r.stored.noEasy === true, r.stored);
  r = await tryIn(4, JSON.stringify(Object.assign({}, RUN, { god: true, kills: 9 })));
  ok('…a God-slot game goes into the untouched God slot; after that the God slot has 匯出 again', !!r.stored && r.stored.god && r.stored.kills === 9 && (await p.evaluate(() => { XFER.close(); ZHAN.ui.goHome(); return [...document.querySelectorAll('#slots .slot[data-slot="4"] .slot-btns button')].map(b => b.textContent).join('|'); })) === '續|匯出|清', r.note);
  ok('…a slot that has a save has no 匯入 (XFER.openImport refuses; 「已經有存檔了。先清掉，再匯入」)', await p.evaluate(() => !XFER.openImport(1) && /^第一格已經有存檔了/.test(XFER.refuse({ v: 3 }, 1))));

  // ---- 暫停面板的「匯出存檔」：匯出現在回到主頁會留下的那一份，不寫進存檔；Esc 只關它、暫停面板還在 ----
  await p.evaluate(() => { XFER.close(); ZHAN.game.setSlot(1); ZHAN.ui.goHome(); }); await p.waitForTimeout(150);
  await p.click('#btn-cont'); await p.waitForTimeout(900);
  await p.evaluate(() => { ZHAN.ui.closePanel(); ZHAN.game.introT = 0.01; }); await p.waitForTimeout(400);
  await p.evaluate(() => { ZHAN.game.p.hp = 61.25; ZHAN.ui.setPause(true); }); await p.waitForTimeout(200);
  const before = await p.evaluate(() => localStorage.getItem('xieyi.zhan.run'));
  await p.click('#pause-out'); await p.waitForTimeout(200);
  x = await xstate(p);
  const onTop = await p.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!e && !!e.closest('#xfer'); });
  const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 6000 }).catch(() => null), xbtn(p, '存成檔案')]);
  const f2 = dl2 ? JSON.parse(fs.readFileSync(await dl2.path(), 'utf8')) : {};
  ok('pause: 匯出存檔 opens over the pause panel; the file is what going home would keep (this level’s start, the HP now) and nothing is written to the save', x.open && onTop && x.title === '匯出存檔 · 第一格' && f2.save && f2.save.hp === 61.25 && f2.save.dim === 2 && f2.save.page === 1 && await p.evaluate(() => localStorage.getItem('xieyi.zhan.run')) === before, [x.title, onTop, f2.save && [f2.save.hp, f2.save.dim, f2.save.page]]);
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  ok('…Esc closes only the export panel; the game stays paused with the pause panel up', await p.evaluate(() => !XFER.isOpen() && ZHAN.ui.state.pauseOpen && !document.getElementById('pause').classList.contains('hidden') && ZHAN.game.state === 'play'));
  {   // v0.13.12 暫停面板的「匯入存檔」：讀進第一個空著的一般格（不是這一局那格、不是無敵格）；都滿了就在原地說
    const freeN = await p.evaluate(() => { for (let n = 1; n <= Game.SLOTS; n++) if (n !== Game.GOD_SLOT && n !== ZHAN.game.slot && !Game.savedRun(n)) return n; return 0; });
    await p.click('#pause-in'); await p.waitForTimeout(200);
    const xi = await xstate(p), warn = await p.evaluate(() => { const w = document.getElementById('pause-in-warn'); return !w.classList.contains('hidden') && /三格都有存檔/.test(w.textContent); });
    ok('v0.13.12 pause: 匯入存檔 opens the import panel for the first empty ordinary slot (not this game\'s, not the God slot); with none free it says so in place', freeN ? xi.open && xi.title === '匯入存檔 · 讀進第' + '一二三'[freeN - 1] + '格' : warn && !xi.open, [freeN, xi.title, warn]);
    if (xi.open) { await p.keyboard.press('Escape'); await p.waitForTimeout(120); }
    await p.evaluate(() => { for (let n = 2; n <= 3; n++) if (n !== ZHAN.game.slot && !localStorage.getItem('xieyi.zhan.run' + n)) localStorage.setItem('xieyi.zhan.run' + n, localStorage.getItem('xieyi.zhan.run')); });
    await p.click('#pause-in'); await p.waitForTimeout(200);
    const full = await p.evaluate(() => { const w = document.getElementById('pause-in-warn'); return !XFER.isOpen() && !w.classList.contains('hidden') && /三格都有存檔/.test(w.textContent) && ZHAN.ui.state.pauseOpen; });
    ok('…with all three ordinary slots taken it says so beside the button, nothing opens, the pause panel stays', full);
  }
  await ctx.close();

  // ---- 在 claude.ai 的框裡：經 downloads 能力存（模擬）；使用者沒存、這個 App 存不了、能力沒有 → 給一段文字複製 ----
  {
    const { ctx, p } = await xpage('hant', '', { claude: true });
    await p.click('#slots .slot[data-slot="1"] .slot-out'); await p.waitForTimeout(250);
    let fired = false; p.on('download', () => { fired = true; });
    await xbtn(p, '存成檔案'); await p.waitForTimeout(150);
    let x = await xstate(p); const saved = await p.evaluate(() => window.__saved && { name: window.__saved.filename, kind: JSON.parse(window.__saved.data).kind });
    ok('in claude.ai (downloads capability, mocked): 存成檔案 goes through claude.use("downloads").save with the file name and the JSON; no download link of its own; 「存好了」', !fired && !!saved && /^力透紙背-第一格-/.test(saved.name) && saved.kind === 'xieyi-zhan-save' && /^存好了：力透紙背-第一格-/.test(x.note) && x.area === null, [x.note, saved]);
    await p.evaluate(() => { window.__dl = 'declined'; }); await xbtn(p, '存成檔案'); await p.waitForTimeout(150); x = await xstate(p);
    const dec = /^沒有存/.test(x.note) && x.area === null;
    await p.evaluate(() => { window.__dl = 'rate_limited'; }); await xbtn(p, '存成檔案'); await p.waitForTimeout(150); x = await xstate(p);
    const busy = /^前一個存檔的視窗還開著/.test(x.note);
    await p.evaluate(() => { window.__dl = 'host_unavailable'; }); await xbtn(p, '存成檔案'); await p.waitForTimeout(150); x = await xstate(p);
    const host = /App 存不了/.test(x.note) && !!x.area && JSON.parse(x.area).kind === 'xieyi-zhan-save';
    ok('…declined says it did not save (ask again by pressing again); rate_limited says wait; host_unavailable shows the text to copy instead', dec && busy && host, x.note);
    await ctx.close();
  }
  {
    const { ctx, p } = await xpage('hant', '', { claude: true, claudeNull: true });
    await p.click('#slots .slot[data-slot="1"] .slot-out'); await p.waitForTimeout(250);
    await xbtn(p, '存成檔案'); await p.waitForTimeout(200);
    const x = await xstate(p);
    ok('…claude.use("downloads") returns null (not granted / not offered): the text is shown to copy, with what to do with it', /^這裡不能直接存成檔案/.test(x.note) && !!x.area && JSON.parse(x.area).save.dim === 2, x.note);
    await ctx.close();
  }

  // ---- 四種外語：面板、檔名、格子上的鈕；英文越南文不漏中文、外語不給簡體轉換碰 ----
  const langs = [];
  for (const [lang, title, inBtn, name] of [['en', 'Export save · slot 1', 'Import', /^ThroughThePage-slot1-\d{8}-\d{4}\.json$/], ['ja', 'セーブを書き出す · 一の枠', '取り込む', /^力透紙背-一の枠-\d{8}-\d{4}\.json$/], ['vi', 'Xuất dữ liệu lưu · ô 1', 'Nhập', /^ThroughThePage-slot1-\d{8}-\d{4}\.json$/], ['hans', '汇出存档 · 第一格', '汇入', /^力透纸背-第一格-\d{8}-\d{4}\.json$/]]) {
    const { ctx, p } = await xpage(lang);
    const b2 = (await slotBtns(p))[1];
    await p.click('#slots .slot[data-slot="1"] .slot-out'); await p.waitForTimeout(250);
    const x = await xstate(p), fn = await p.evaluate(() => XFER.fileName(1)), nc = await p.evaluate(() => document.getElementById('xfer').hasAttribute('data-noconv'));
    const all = [x.title, x.text, x.help, x.btns].join(' ');
    await p.evaluate(() => { XFER.close(); XFER.openImport(2); }); await p.waitForTimeout(150);
    const y = await xstate(p), allI = [y.title, y.text, y.help, y.btns].join(' ');
    const fine = x.title === title && b2 === inBtn && name.test(fn) && nc === (lang !== 'hans') && ((lang !== 'en' && lang !== 'vi') || !/[㐀-鿿]/.test(all + allI));
    if (!fine) langs.push({ lang, title: x.title, b2, fn, nc, leak: (all + allI).match(/[㐀-鿿]+/g) });
    await ctx.close();
  }
  ok('…English, 日本語, Tiếng Việt and 简体: the panel, the file name and the slot buttons are in that language (no Chinese left in English or Vietnamese; foreign text marked data-noconv)', langs.length === 0, langs);

  // ---- 試玩：寫完那一張「匯出存檔」→ 完整版讀進空格 → 續卷就是三選一；試玩讀不了完整版走得更遠的局 ----
  {
    const { ctx, p } = await xpage('hant', '?demo=1', { seed: false });
    await p.click('#btn-new'); await p.waitForTimeout(400);
    await p.evaluate(() => { const g = ZHAN.game; g.tutor = null; g.enterDim(2, { page: 0, tutorial: false }); ZHAN.ui.closePanel(); g.introT = 0.05; });
    for (let i = 0; i < 80 && await p.evaluate(() => ZHAN.game.state === 'play'); i++) { await p.evaluate(() => { const g = ZHAN.game; ZHAN.ui.closePanel(); for (const e of g.foes.slice()) { e.spawnT = 0; g.hitFoe(e, 1e6, {}); } }); await p.waitForTimeout(120); }
    await p.waitForTimeout(1400);
    await p.click('#demoend-out'); await p.waitForTimeout(200);
    const top = await p.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!e && !!e.closest('#xfer'); });
    const [dl3] = await Promise.all([p.waitForEvent('download', { timeout: 6000 }).catch(() => null), xbtn(p, '存成檔案')]);
    const dname = dl3 ? dl3.suggestedFilename() : '', dtext = dl3 ? fs.readFileSync(await dl3.path(), 'utf8') : '{}', dobj = JSON.parse(dtext);
    ok('demo: the 待續 card has 匯出存檔; the file is named 力透紙背-試玩-… and is marked demo, with the front cleared and the 三選一 pending', top && /^力透紙背-試玩-第一格-/.test(dname) && dobj.demo === true && dobj.save.dim === 2 && dobj.save.page === 0 && dobj.save.reward === true, dname);
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    ok('…Esc closes it back to the 待續 card (Enter under it did not go home)', await p.evaluate(() => !XFER.isOpen() && ZHAN.game.state === 'demoend' && !document.getElementById('demoend').classList.contains('hidden')));
    const far = JSON.stringify(Object.assign({}, RUN, { dim: 3, page: 2 }));
    await p.evaluate(() => { ZHAN.ui.goHome(); XFER.openImport(2); }); await p.fill('#xfer-area', far); await p.waitForTimeout(80); await xbtn(p, '讀進第二格');
    ok('…the demo turns away a full-game save that went past the demo', /^這是完整版走得更遠的進度/.test((await xstate(p)).note) && await p.evaluate(() => localStorage.getItem('xieyi.zhan.run2') === null), (await xstate(p)).note);
    await ctx.close();
    const f = await xpage('hant', '', { seed: false });
    await f.p.click('#slots .slot[data-slot="1"] .slot-in'); await f.p.waitForTimeout(200);
    await f.p.setInputFiles('#xfer-file', { name: dname || 'd.json', mimeType: 'application/json', buffer: Buffer.from(dtext) }); await f.p.waitForTimeout(300);
    const peek = (await xstate(f.p)).note;
    await xbtn(f.p, '讀進第一格'); await xbtn(f.p, '續卷'); await f.p.waitForTimeout(1400);
    ok('…the full game reads it (「試玩存的」) and 續卷 lands on the 三選一 — the demo’s progress carries over', /^這一份：卷一 · 第二章 · 二維 · 面 · 正面（待識字）.*（試玩存的）/.test(peek) && await f.p.evaluate(() => ZHAN.game.state === 'reward' && !!ZHAN.game.offers && !document.getElementById('reward').classList.contains('hidden')), [peek, await f.p.evaluate(() => ZHAN.game.state)]);
    await f.ctx.close();
  }

  // ---- 手機橫拿與矮的視窗：倒下、卷終、試玩待續三張卡放得下，鈕都在卡裡（v0.13.9 收緊；試玩卡多了一顆） ----
  const cards = [];
  for (const [dev, opts] of [['iPhone SE', pw.devices['iPhone SE landscape']], ['iPhone 13', pw.devices['iPhone 13 landscape']], ['1024×540', { viewport: { width: 1024, height: 540 } }]]) for (const lang of ['hant', 'en', 'vi']) for (const demo of [false, true]) {
    const { ctx, p } = await xpage(lang, '?' + (demo ? 'demo=1&' : '') + 'autostart=1&dim=2&diff=normal', { seed: false, ctx: Object.assign({ locale: 'zh-TW' }, opts) });
    await p.waitForTimeout(500);
    for (const c of demo ? ['demoend'] : ['dead', 'win']) {
      await p.evaluate((c) => { const g = ZHAN.game; ZHAN.ui.closePanel(); g.state = c; g.emit(c, g.summary()); }, c); await p.waitForTimeout(1400);
      const m = await p.evaluate((c) => { const pn = document.querySelector('#' + c + ' .panel'), P = pn.getBoundingClientRect(); const out = [...pn.querySelectorAll('button, a.btnlink')].filter(b => { const q = b.getBoundingClientRect(); return !(q.top >= P.top - 1 && q.bottom <= P.bottom + 1 && q.bottom <= innerHeight + 1 && q.right <= innerWidth + 1); }).map(b => b.textContent); return { scroll: pn.scrollHeight - pn.clientHeight, out }; }, c);
      if (m.scroll > 1 || m.out.length) cards.push(dev + '/' + lang + '/' + c + ' ' + JSON.stringify(m));
      await p.evaluate((c) => document.getElementById(c).classList.add('hidden'), c);
    }
    await ctx.close();
  }
  ok('v0.13.9 the 降維, 卷終 and 待續 cards fit without scrolling and keep their buttons on screen on an iPhone SE and iPhone 13 held sideways and a 1024×540 window (繁, English, Tiếng Việt)', cards.length === 0, cards);
  ok('v0.13.9 save export/import: no page errors', xerr.length === 0, xerr.slice(0, 5));
  await xb.close();
}

// ============ X. 提示分四種、貼在發生的地方（v0.13.10，提案第 8 項）：ui.js 的 tagToast／syncTags／meetFirst、render.pin／proj ============
// 小紙籤（人身旁，背對人朝向的那一側）、貼條（墨條、字帖那一格）、名籤（敵頭上；第一次遇到的敵種多一張初見）、題字（事發處）；
// 同一種只留一條、題字最多三條；三四維的位置從投影算，落在鏡頭後面就退回正上方；莫比烏斯環換份；不是發生在某一處的照舊在正上方。
{
  const terr = [];
  const TAGKIT = `window.TK = (function () {
    const cv = () => document.getElementById('world').getBoundingClientRect();
    const vis = () => [...document.querySelectorAll('#tags .tag')].filter(d => !d.classList.contains('wait') && !d.classList.contains('lost')).map(d => { const r = d.getBoundingClientRect(), b = d.querySelector('b'); return { cls: d.className, text: d.textContent, noconv: d.hasAttribute('data-noconv'), l: r.left, t: r.top, r: r.right, b: r.bottom, fs: Math.min(parseFloat(getComputedStyle(d).fontSize), b ? parseFloat(getComputedStyle(b).fontSize) : 99) }; });
    const top = () => [...document.querySelectorAll('#toasts .toast')].map(d => d.textContent);
    const gap = (a, c) => Math.hypot(Math.max(0, c.l - a.r, a.l - c.r), Math.max(0, c.t - a.b, a.t - c.b));
    const near = (a, x, y) => Math.hypot(Math.max(a.l - x, 0, x - a.r), Math.max(a.t - y, 0, y - a.b));
    const inter = (a, c) => Math.max(0, Math.min(a.r, c.r) - Math.max(a.l, c.l)) * Math.max(0, Math.min(a.b, c.b) - Math.max(a.t, c.t));
    const you = (m) => { const y = ZHAN.render.you, c = cv(), rr = y && y[2] + (m || 0); return y && { l: c.left + y[0] - rr, t: c.top + y[1] - rr, r: c.left + y[0] + rr, b: c.top + y[1] + rr, x: c.left + y[0], y: c.top + y[1] }; };
    const foe = (e) => { const B = e.scrB, c = cv(); return B && { l: c.left + B[0], t: c.top + B[1], r: c.left + B[2], b: c.top + B[3] }; };
    const around = (b) => { const y = you(6); return b && y && inter(b, y) > 0 ? { l: Math.min(b.l, y.l), t: Math.min(b.t, y.t), r: Math.max(b.r, y.r), b: Math.max(b.b, y.b) } : b; };   // 敵貼著人：名籤從人外面擺起（同 tagPlace）
    const at = (pt) => { const q = ZHAN.render.proj(ZHAN.game, pt), c = cv(); return q && [c.left + q[0], c.top + q[1]]; };
    const el = (id) => { const q = document.getElementById(id).getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; };
    const clear = () => { ZHAN.ui.tagClear(); document.getElementById('toasts').innerHTML = ''; document.getElementById('slips').innerHTML = ''; };
    const frames = (n) => new Promise(r => { let k = 0; const f = () => (++k >= (n || 2) ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const fonts = [], note = () => { for (const t of vis()) fonts.push(t.fs); };
    const tips = (o) => { localStorage.setItem('xieyi.zhan.tips', JSON.stringify(Object.assign({ ink: 1, spent: 1, scatter: 1, solid: 1, low: 1, hp: 1 }, o || {}))); ZHAN.ui.state.meetSeen = null; };
    return { cv, vis, top, gap, near, inter, you, foe, around, at, el, clear, frames, fonts, note, tips };
  })();`;
  async function tpage(dev, lang) {
    const ctx = await browser.newContext(Object.assign({ locale: 'zh-TW' }, dev === 'phone' ? pw.devices['iPhone 13 landscape'] : { viewport: { width: 1280, height: 720 } })), p = reach(await ctx.newPage());
    p.on('pageerror', (e) => terr.push(dev + '/' + lang + ' pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') terr.push(dev + '/' + lang + ' console: ' + m.text()); });
    await p.addInitScript((l) => { try { if (sessionStorage.getItem('t.init')) return; sessionStorage.setItem('t.init', '1'); localStorage.clear(); localStorage.setItem('xieyi.lang', l); localStorage.setItem('xieyi.zhan.lesson', 'off'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); } catch (e) {} }, lang);
    await p.goto(base + '?autostart=1&dim=2&diff=normal' + (dev === 'phone' ? '&touch=1' : ''), { waitUntil: 'load' });
    await p.waitForFunction(() => window.ZHAN && window.ZHAN.game && window.ZHAN.game.state === 'play', null, { timeout: 15000 }); await p.waitForTimeout(500);
    await p.evaluate(HELPERS); await p.evaluate(TAGKIT);
    await p.evaluate(() => { ZHAN.ui.closePanel(); document.getElementById('banner').classList.add('hidden'); });
    return { ctx, p };
  }
  // ---- 二維：初見、小紙籤、題字、名籤、貼條、題字最多三條、莫比烏斯環 ----
  const TAG2D = async (dev) => {
    const { g, R, quiet, put, S, sleep, ok, checks } = window.T, K = window.TK, P = dev + ': v0.13.10 ';
    K.tips(); quiet(0); K.clear();
    const d1 = put('丶', g.p.x + 4, g.p.y - 3); d1.stunT = 1e9;
    await sleep(1300);
    let v = K.vis(); K.note();
    const f1 = v.find(t => /\bfirst\b/.test(t.cls)), b1 = K.around(K.foe(d1));
    ok(P + 'first meeting: the first ink dot gets a name tag (墨點 + what it does) beside it, not covering it', f1 && /tag meet/.test(f1.cls) && /^墨點/.test(f1.text) && K.gap(f1, b1) < 24 && K.inter(f1, K.foe(d1)) === 0, [f1, b1]);
    ok(P + '…remembered as meet:dot2 in xieyi.zhan.tips', JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}')['meet:dot2'] === 1);
    K.clear(); const d2 = put('丶', g.p.x - 4, g.p.y + 2); d2.stunT = 1e9;
    await sleep(1500);
    ok(P + '…a second ink dot gets no name tag', !K.vis().some(t => /墨點/.test(t.text)), K.vis());
    K.tips({ 'meet:dot2': 1, 'meet:line2': 1, 'meet:glyph2': 1, 'meet:boss2': 1 }); quiet(0); K.clear(); g.slowT = 1e9; g.slowK = 0.0001;
    // 小紙籤：背對人朝向的那一側；同一種只留一條
    const bad = () => { g.buf = []; g.pend = []; S('H'); g.tried = 2; g.bufWait = 99; g.tryCommit(true); };
    g.p.fx = 1; g.p.fy = 0; bad(); await K.frames(3);
    let y = K.you(), s1 = K.vis().filter(t => /tag you/.test(t.cls)); K.note();
    ok(P + '小紙籤: 不成字 is a slip by 人 on the side 人 is not facing (facing right → left), not covering 人', s1.length === 1 && /不成字/.test(s1[0].text) && (s1[0].l + s1[0].r) / 2 < y.x && K.inter(s1[0], y) === 0 && K.gap(s1[0], y) < 24, [s1, y]);
    g.p.fx = -1; bad(); await K.frames(3);
    y = K.you(); s1 = K.vis().filter(t => /tag you/.test(t.cls));
    ok(P + '…facing left → the slip goes right; still only one slip', s1.length === 1 && (s1[0].l + s1[0].r) / 2 > y.x && K.inter(s1[0], y) === 0, [s1, y]);
    // 題字：正字寫在那個字正了的地方
    K.clear(); g.p.fx = 1;
    const e1 = put('口', g.p.x + 4.2, g.p.y - 2.6); e1.stunT = 1e9; await K.frames(2);
    const pz = K.at([e1.x, e1.y]); g.zheng(e1); await K.frames(3);
    v = K.vis(); K.note(); y = K.you();
    const ev1 = v.find(t => /tag ev/.test(t.cls) && /正字/.test(t.text));
    ok(P + '題字: 正字 · 口 is written where 口 was corrected (within 40 px), not on 人', ev1 && K.near(ev1, pz[0], pz[1]) < 40 && K.inter(ev1, y) === 0, [ev1, pz]);
    // 名籤：合成的字
    K.clear();
    const a = put('一', g.p.x - 5, g.p.y + 3), c = put('丨', g.p.x - 4.6, g.p.y + 3); a.merge = { o: c, T: 0.001, into: '十' }; c.merge = { o: a, T: 0.001, into: '十' };
    FOES.mergeStep(g, a.id < c.id ? a : c, 0.01);
    const n = g.foes.find(e => e.t === '十'); if (n) { n.stunT = 1e9; n.hp = n.hpMax = 1e6; }
    await K.frames(4);
    v = K.vis(); K.note();
    const m1 = v.find(t => /tag meet/.test(t.cls) && /合/.test(t.text)), nb = n && K.foe(n);
    ok(P + '名籤: 合 · 十 hangs beside the merged 十 (within 24 px) without covering it', m1 && nb && K.gap(m1, K.around(nb)) < 24 && K.inter(m1, nb) === 0, [m1, nb]);
    // 貼條：墨不足貼著墨條；「口」還沒回來（v0.13.13 冷卻；原本是用盡了）貼著字帖那一格
    K.clear(); g.foes = [];
    g.p.ink = 0; g.p.freeT = 0; g.cast('大'); await K.frames(3);
    v = K.vis(); K.note();
    const ib = K.el('ink-bar'), sb = K.el('strokebar'), bk = v.filter(t => /tag bar/.test(t.cls));
    ok(P + '貼條: 墨不足 sits against the ink bar (within 40 px: below it, it hops over the 維 bar), not over it or the stroke keys', bk.length === 1 && /墨不足/.test(bk[0].text) && K.gap(bk[0], ib) < 40 && K.inter(bk[0], ib) === 0 && K.inter(bk[0], sb) === 0, [bk, ib]);
    g.cast('大'); await K.frames(2);
    ok(P + '…the same bar keeps one tag', K.vis().filter(t => /tag bar/.test(t.cls)).length === 1, K.vis());
    g.p.ink = g.p.inkMax; g.cool = { '口': 3 }; g.buf = []; g.pend = []; for (const c of R.SEQ['口']) { g.p.strokeCd = 0; g.stroke(c); } g.tryCommit(true); g.cool = {}; await K.frames(3);
    v = K.vis(); K.note();
    const cell = [...document.querySelectorAll('#copybook .cb')].find(x => { const q = x.querySelector('.c'); return q && q.textContent === '口'; }), cq = cell && cell.getBoundingClientRect(), cb = cq && { l: cq.left, t: cq.top, r: cq.right, b: cq.bottom };
    const sp = v.find(t => /tag bar/.test(t.cls) && /還沒回來/.test(t.text));
    ok(P + '貼條: 「口」還沒回來 sits against 口 in the copybook (within 30 px), not over it', sp && cb && K.gap(sp, cb) < 30 && K.inter(sp, cb) === 0, [sp, cb]);
    // 題字最多三條；同一句只留一條
    K.clear();
    for (let i = 0; i < 5; i++) g.emit('toast', { s: '正字 · ' + '大口寸十人'[i], k: 'gold', at: { ev: [3 + i * 4, 3] } });
    g.emit('toast', { s: '正字 · 人', k: 'gold', at: { ev: [19, 3] } }); await K.frames(2);
    v = K.vis().filter(t => /tag ev/.test(t.cls));
    ok(P + '題字: at most three at once; the same line only once', v.length === 3 && v.filter(t => /人/.test(t.text)).length === 1, v.map(t => t.text));
    // 莫比烏斯環：半圈外的事發處換到這一份、上下顛倒
    quiet(2); K.clear(); g.foes = []; g.p.x = 5; g.p.y = 4; await K.frames(3);
    const L = R.MOBIUS.L, q = ZHAN.render.proj(g, [g.p.x + L - 3, 5]), want = [ZHAN.render.sx(g.p.x - 3), ZHAN.render.sy(R.H - 5)];
    ok(P + 'Möbius: a point half a loop away is placed on this copy, upside down', q && Math.abs(q[0] - want[0]) < 0.5 && Math.abs(q[1] - want[1]) < 0.5, { q, want });
    g.emit('toast', { s: '正字 · 口', k: 'gold', at: { ev: [g.p.x + L - 3, 5] } }); await K.frames(3);
    const mp = K.at([g.p.x + L - 3, 5]); v = K.vis(); K.note();
    const ev2 = v.find(t => /tag ev/.test(t.cls));
    ok(P + '…the 題字 sits by that copy (within 40 px)', ev2 && mp && K.near(ev2, mp[0], mp[1]) < 40, [ev2, mp]);
    return checks.splice(0);
  };
  // ---- 一維：一維只有五筆留在正上方；錯筆掛在面前那個字旁邊；筆滯在人身旁 ----
  const TAG1D = async (dev) => {
    const { g, quietLine, S, ok, checks } = window.T, K = window.TK, P = dev + ': v0.13.10 ';
    quietLine(); K.clear(); document.getElementById('banner').classList.add('hidden');
    S('T'); await K.frames(2);
    ok(P + 'stays at the top: 一維只有五筆 (not something that happens at one spot) is a top toast, not a tag', K.top().some(s => /一維只有五筆/.test(s)) && !K.vis().some(t => /一維只有五筆/.test(t.text)), K.top());
    K.clear();
    const A1 = LINE.spawnOne(g, '十', 1, { x: g.p.x + 3, form: 0, still: true }); await K.frames(3);
    S('P'); S('H'); await K.frames(3);
    const v = K.vis(); K.note();
    const ab = K.foe(A1), cuo = v.find(t => /錯筆/.test(t.text)), zhi = v.find(t => /筆滯/.test(t.text));
    ok(P + '名籤 (1D): 錯筆 hangs by the enemy in front (within 30 px), not covering it or its stroke order', cuo && /tag meet/.test(cuo.cls) && ab && K.gap(cuo, K.around(ab)) < 30 && K.inter(cuo, ab) === 0, [cuo, ab]);
    ok(P + '小紙籤 (1D): 筆滯 is a slip by 人', zhi && /tag you/.test(zhi.cls) && K.gap(zhi, K.you()) < 24, zhi);
    return checks.splice(0);
  };
  // ---- 三維：初見等教學收了才說；題字照投影；鏡頭後面退回正上方；塗的名籤；降維的題字寫在洞上、紙過了就收 ----
  const TAG3D = async (dev) => {
    const { g, quietSpace, sleep, ok, checks } = window.T, K = window.TK, P = dev + ': v0.13.10 ';
    K.tips(); quietSpace(0); K.clear(); document.getElementById('banner').classList.add('hidden');
    const tut = !!g.tutor;
    let f = SPACE.spawn(g, 'float', { ch: '中', x: g.p.x + 3, y: g.p.y - 2, z: g.p.z + 7 }); f.spawnT = 0; f.stunT = 1e9;
    await sleep(1300);
    ok(P + 'first meeting waits while a lesson is on screen (the 十三筆 lesson)', tut && !K.vis().some(t => /first/.test(t.cls)), { tut, v: K.vis() });
    TUTOR.skip(g); g.state = 'play'; ZHAN.ui.closePanel();
    f = SPACE.spawn(g, 'float', { ch: '中', x: g.p.x + 3, y: g.p.y - 2, z: g.p.z + 7 }); f.spawnT = 0; f.stunT = 1e9;
    await sleep(1500);
    let v = K.vis(); K.note();
    const ft = v.find(t => /first/.test(t.cls) && /^浮字/.test(t.text));
    ok(P + '…then the floating character gets its 浮字 name tag, beside it', ft && K.gap(ft, K.around(K.foe(f))) < 24, [ft, K.foe(f)]);
    K.tips({ 'meet:dot3': 1, 'meet:float': 1, 'meet:shoot': 1, 'meet:shield': 1, 'meet:ghost': 1 }); quietSpace(0); g.foes = []; K.clear();
    const F3 = SPACE.spawn(g, 'float', { ch: '中', x: g.p.x + 3, y: g.p.y - 2, z: g.p.z + 7 }); F3.spawnT = 0; await K.frames(3);
    const f3 = K.at([F3.x, F3.y, F3.z]); g.zheng(F3); await K.frames(3);
    v = K.vis(); K.note();
    const z3 = v.find(t => /正字/.test(t.text));
    ok(P + '題字 (3D): 正字 is placed through the camera projection, by where the character was (within 50 px)', z3 && /tag ev/.test(z3.cls) && f3 && K.near(z3, f3[0], f3[1]) < 50, [z3, f3]);
    K.clear(); g.emit('toast', { s: '正字 · 中', k: 'gold', at: { ev: [g.p.x, g.p.y, g.p.z - 30] } }); await K.frames(2);
    ok(P + 'an event behind the camera falls back to the top', K.top().some(s => /正字 · 中/.test(s)) && !K.vis().some(t => /正字 · 中/.test(t.text)), K.top());
    K.clear(); const B3 = SPACE.spawn(g, 'boss'); B3.spawnT = 0; g.emit('toast', { s: '塗來了：先寫掉它的四面字盾', k: 'red', at: { meet: B3 } }); await sleep(250);
    v = K.vis(); K.note();
    const bt = v.find(t => /塗來了/.test(t.text)), bb = K.foe(B3);
    ok(P + '名籤 (3D): 塗來了 hangs on 塗 (within 30 px)', bt && /tag meet/.test(bt.cls) && bb && K.gap(bt, K.around(bb)) < 30, [bt, bb]);
    K.clear(); g.foes = [];
    const h = 3, x0 = 2, y0 = 2, SH = { z: g.p.z + 6, speed: 0, hole: [x0, y0, x0 + h, y0 + h], warn: 99, dmg: 0, hit: false }; g.space.sheets.push(SH);
    g.emit('toast', { s: '降維：一整張紙壓過來，躲進那個洞', k: 'red', at: { ev: () => (SH.dead || SH.z < g.p.z ? null : [x0 + h / 2, y0 + h / 2, SH.z]) } }); await K.frames(3);
    v = K.vis(); K.note();
    const hp = K.at([x0 + h / 2, y0 + h / 2, SH.z]), sw = v.find(t => /降維/.test(t.text));
    ok(P + '題字 (3D): the 降維 warning is written on the hole (within 50 px)', sw && /tag ev/.test(sw.cls) && hp && K.near(sw, hp[0], hp[1]) < 50, [sw, hp]);
    SH.z = g.p.z - 2; await sleep(500);
    ok(P + '…once the sheet has passed, the warning goes', !K.vis().some(t => /降維/.test(t.text)), K.vis());
    g.space.sheets = [];
    return checks.splice(0);
  };
  // ---- 四維：影子（別的 w 上）的初見；字級；回主頁收乾淨 ----
  const TAG4D = async (dev) => {
    const { g, quietHyper, sleep, ok, checks } = window.T, K = window.TK, P = dev + ': v0.13.10 ';
    K.tips({ 'meet:dot3': 1, 'meet:float': 1, 'meet:shoot': 1, 'meet:shield': 1 }); quietHyper(); TUTOR.skip(g); g.state = 'play'; g.foes = []; K.clear(); document.getElementById('banner').classList.add('hidden');
    await sleep(1000);
    const e = SPACE.spawn(g, 'float', { ch: '中', x: g.p.x + 2, y: g.p.y - 1, z: g.p.z + 5 }); e.spawnT = 0; e.w = g.p.w + 3; e.stunT = 1e9;
    await sleep(1300);
    const v = K.vis(); K.note();
    const gt = v.find(t => /first/.test(t.cls) && /^影子/.test(t.text)), gb = K.foe(e);
    ok(P + 'first meeting (4D): a ghost on another w gets the 影子 name tag, beside it, not covering it', gt && gb && K.gap(gt, K.around(gb)) < 24 && K.inter(gt, gb) === 0, [gt, gb]);
    ok(P + 'every tag measured is at least 13 px', K.fonts.length >= 12 && Math.min(...K.fonts) >= 13, { n: K.fonts.length, min: Math.min(...K.fonts) });
    ZHAN.ui.goHome(); await sleep(200);
    ok(P + 'going home clears the tags', document.getElementById('tags').children.length === 0);
    return checks.splice(0);
  };
  for (const dev of ['desk', 'phone']) {
    const { ctx, p } = await tpage(dev, 'hant');
    for (const [nm, fn] of [['2D', TAG2D], ['1D', TAG1D], ['3D', TAG3D], ['4D', TAG4D]]) {
      try { merge(await p.evaluate(fn, dev)); } catch (e) { checks.push('FAIL v0.13.10 tags ' + dev + ' ' + nm + ' threw: ' + e.message.split('\n')[0]); }
    }
    if (dev === 'desk') await p.screenshot({ path: out + '/tags-desk.png' });
    await ctx.close();
  }
  // ---- 三種外語：初見與小紙籤照語言寫、不給簡體轉換碰 ----
  for (const [lang, head, slip] of [['en', 'Ink dot', 'Not a character'], ['ja', '墨点', '字になりません'], ['vi', 'Chấm mực', 'Chưa thành chữ']]) {
    const { ctx, p } = await tpage('desk', lang);
    try {
      merge(await p.evaluate(async ([lang, head, slip]) => {
        const { g, quiet, put, sleep, ok, checks } = window.T, K = window.TK;
        K.tips(); quiet(0); K.clear();
        const d = put('丶', g.p.x + 4, g.p.y - 3); d.stunT = 1e9; await sleep(1300);
        const f = K.vis().find(t => /first/.test(t.cls));
        ok(lang + ': v0.13.10 first meeting is written in this language (' + head + ' …) and kept away from the 简体 converter', f && f.text.startsWith(head) && f.noconv && (lang === 'ja' || !/[㐀-鿿]/.test(f.text)), f);
        K.clear(); g.emit('toast', { s: '不成字', k: 'dim', at: 'you' }); await K.frames(2);
        const s = K.vis().find(t => /tag you/.test(t.cls));
        ok(lang + ': v0.13.10 the slips are translated too (不成字 → ' + slip + ')', s && s.text === slip && s.noconv, s);
        return checks.splice(0);
      }, [lang, head, slip]));
    } catch (e) { checks.push('FAIL v0.13.10 tags ' + lang + ' threw: ' + e.message.split('\n')[0]); }
    await ctx.close();
  }
  ok('v0.13.10 tags: no page errors', terr.length === 0, terr.slice(0, 5));
}

// ============ Y. v0.13.11：手機直拿自動轉成橫的（提案第 9 項，src/rot.js）、回饋鈕（提案第 11 項，XFER.openSay）、筆陣圖「見過的敵」、難度再降一級 ============
{
  const yerr = [];
  const dev = pw.devices;
  async function ypage(device, q, lang, init) {
    const ctx = await browser.newContext({ ...device, locale: 'zh-TW' }), p = reach(await ctx.newPage());
    p.on('pageerror', (e) => yerr.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') yerr.push('console: ' + m.text()); });
    await p.addInitScript((l) => { localStorage.setItem('xieyi.zhan.lesson', 'off'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); if (l) localStorage.setItem('xieyi.lang', l); }, lang || '');
    if (init) await p.addInitScript(init);
    await p.goto(base + q, { waitUntil: 'load' }); await p.waitForTimeout(1200);
    if (/autostart/.test(q)) { await p.evaluate(() => { const g = ZHAN.game; g.tutor = null; ZHAN.ui.closePanel(); document.getElementById('coach').classList.add('hidden'); g.foes = []; g.hz = []; if (g.space) g.space.introT = 1e9; if (g.line) g.line.spawnT = 1e9; if (g.page) g.page.spawnT = 1e9; if (g.paused) ZHAN.game.paused = false; }); await p.waitForTimeout(250); }
    const cdp = await ctx.newCDPSession(p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
    return { ctx, p, touch };
  }
  const iph = dev['iPhone 13'];
  // ---- 起始頁：直拿就轉成橫的，排法跟手機橫拿一樣（左右兩欄），落筆不用捲 ----
  let t = await ypage(iph, '');
  ok('v0.13.11 portrait phone: the whole page turns sideways (html.rot) instead of the "turn your phone" cover; the view is the screen turned 90°', await t.p.evaluate(() => {
    const h = document.documentElement, m = getComputedStyle(document.body).transform, [w, hh] = ROT.size();
    return h.classList.contains('rot') && h.classList.contains('touch-land') && !h.classList.contains('touch-port') && getComputedStyle(document.getElementById('trotate')).display === 'none' &&
      w === innerHeight && hh === innerWidth && m === 'matrix(0, 1, -1, 0, ' + innerWidth + ', 0)';
  }));
  ok('…the start page lays out like a phone held sideways: two columns (v0.13.12: the menu left of the 新的一局 card), Begin on screen without scrolling', await t.p.evaluate(() => {
    const sl = ROT.rect(document.querySelector('#start .st-menu')), sr = ROT.rect(document.getElementById('st-card')), b = document.getElementById('btn-new').getBoundingClientRect();
    return document.documentElement.classList.contains('st-phone') && sl.right <= sr.left + 2 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight;
  }));
  ok('…the style sheets turned with it: width and height swapped in media queries, vw and vh swapped, safe-area edges follow the turn', await t.p.evaluate(() => {
    const all = []; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (r.media) all.push(r.media.mediaText); } catch (e) { /* 跨網域 */ } }
    return all.some(x => /max-width: 560px/.test(x)) && !all.some(x => /max-height: 560px/.test(x)) && ROT.rotVal('calc(100vw - 2px)') === 'calc(100vh - 2px)' && ROT.rotVal('env(safe-area-inset-top)') === 'env(safe-area-inset-right)' && ROT.rotMedia('(max-width: 720px)') === '(max-height: 720px)';
  }));
  await t.ctx.close();
  // ---- 二維：紙照畫面排；搖桿在螢幕上往右推是畫面的上；小紙籤貼在人旁邊 ----
  t = await ypage(iph, '?autostart=1&dim=2');
  const g2 = await t.p.evaluate(() => { const r = document.querySelector('#tjoy .ring').getBoundingClientRect(); return { w: ZHAN.render.w, h: ZHAN.render.h, iw: innerWidth, ih: innerHeight, joy: [r.left + r.width / 2, r.top + r.height / 2], y0: ZHAN.game.p.y, x0: ZHAN.game.p.x }; });
  ok('v0.13.11 portrait 2D: the page is laid out for the turned view (render is screen-height wide)', g2.w === g2.ih && g2.h === g2.iw, g2);
  await t.touch('touchStart', [g2.joy]); await t.touch('touchMove', [[g2.joy[0] + 20, g2.joy[1]]]); await t.touch('touchMove', [[g2.joy[0] + 45, g2.joy[1]]]); await t.p.waitForTimeout(350);
  const up = await t.p.evaluate(() => ({ k: [...ZHAN.game.keys], y: ZHAN.game.p.y }));
  await t.touch('touchMove', [[g2.joy[0], g2.joy[1] + 45]]); await t.touch('touchMove', [[g2.joy[0] - 4, g2.joy[1] + 50]]); await t.p.waitForTimeout(150);
  const rt = await t.p.evaluate(() => [...ZHAN.game.keys]); await t.touch('touchEnd', []); await t.p.waitForTimeout(80);
  ok('…the stick follows the view: pushing toward the top of the turned view (the screen\'s right) walks up; toward its right (the screen\'s bottom) walks right', up.k.join() === 'TUp' && up.y < g2.y0 - 0.3 && rt.join() === 'TRight' && await t.p.evaluate(() => ZHAN.game.keys.size === 0), [up, rt]);
  // 拖紙面走（一維、二維）：在螢幕上往下拖是畫面的右
  const pc = await t.p.evaluate(() => { const c = ROT.rect(document.getElementById('world')), q = [c.left + ZHAN.render.ox + 12 * ZHAN.render.T, c.top + ZHAN.render.oy + 7 * ZHAN.render.T]; return [innerWidth - q[1], q[0]]; });
  await t.touch('touchStart', [pc]); await t.touch('touchMove', [[pc[0], pc[1] + 40]]); await t.p.waitForTimeout(200);
  const fl = await t.p.evaluate(() => ({ k: [...ZHAN.game.keys], ring: (() => { const r = ROT.rect(document.querySelector('#tfloat')); return [r.left + r.width / 2, r.top + r.height / 2]; })() }));
  await t.touch('touchEnd', []); await t.p.waitForTimeout(80);
  const pq = await t.p.evaluate((pc) => ROT.pt(pc[0], pc[1]), pc);
  ok('…dragging on the page walks too, and the ring shows under the thumb in the turned view', fl.k.join() === 'TRight' && Math.hypot(fl.ring[0] - pq.x, fl.ring[1] - pq.y) < 14, [fl, pq]);
  await t.p.evaluate(() => { ZHAN.ui.tagClear(); ZHAN.game.emit('toast', { s: '不成字', k: 'dim', at: 'you' }); }); await t.p.waitForTimeout(300);
  ok('…slips sit beside 人 in the turned view, inside the screen', await t.p.evaluate(() => {
    const d = document.querySelector('#tags .tag.you'); if (!d) return false;
    const r = ROT.rect(d), c = ROT.rect(document.getElementById('world')), y = ZHAN.render.you, x = c.left + y[0], yy = c.top + y[1], [W, H] = ROT.size(), s = d.getBoundingClientRect();
    return Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - yy, 0, yy - r.bottom)) < 60 && r.left >= 0 && r.right <= W && r.top >= 0 && r.bottom <= H && s.left >= 0 && s.right <= innerWidth && s.top >= 0 && s.bottom <= innerHeight;
  }));
  // 轉成真的橫拿：不轉了，樣式放回原樣；再轉回直的：畫面跟著轉、遊戲先停
  await t.p.setViewportSize({ width: iph.viewport.height, height: iph.viewport.width }); await t.p.waitForTimeout(400);
  ok('…held sideways for real: the turn comes off, the style sheets go back, nothing pauses', await t.p.evaluate(() => {
    const all = []; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (r.media) all.push(r.media.mediaText); } catch (e) { /* 跨網域 */ } }
    return !document.documentElement.classList.contains('rot') && getComputedStyle(document.body).transform === 'none' && all.some(x => /max-height: 560px/.test(x)) && ZHAN.render.w === innerWidth && !ZHAN.game.paused;
  }));
  await t.p.setViewportSize(iph.viewport); await t.p.waitForTimeout(400);
  ok('…turned back upright mid-game: the page turns again and the game waits on the pause panel (as v0.13.3 did); Resume plays on', await t.p.evaluate(() => document.documentElement.classList.contains('rot') && ZHAN.game.paused && !document.getElementById('pause').classList.contains('hidden') && ZHAN.render.w === innerHeight) &&
    (await t.p.evaluate(() => { const b = document.getElementById('pause-resume').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }).then(async (c) => { await t.touch('touchStart', [c]); await t.touch('touchEnd', []); await t.p.waitForTimeout(200); return t.p.evaluate(() => !ZHAN.game.paused && ZHAN.game.state === 'play'); })));
  await t.ctx.close();
  // ---- 三維：拖畫面偷看照畫面的方向轉 ----
  t = await ypage(iph, '?autostart=1&dim=3');
  const cv3 = await t.p.evaluate(() => { const r = document.getElementById('world').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await t.touch('touchStart', [cv3]); await t.touch('touchMove', [[cv3[0], cv3[1] + 30]]); await t.touch('touchMove', [[cv3[0], cv3[1] + 70]]); await t.p.waitForTimeout(150);
  const orb = await t.p.evaluate(() => ZHAN.render.orbit && { yaw: ZHAN.render.orbit.yaw, pitch: ZHAN.render.orbit.pitch, sgn: Math.sign(R.ORBIT.dragYaw) });
  await t.touch('touchEnd', []);
  ok('v0.13.11 portrait 3D: dragging toward the turned view\'s right peeks the same way as dragging right on a phone held sideways', !!orb && Math.sign(orb.yaw) === orb.sgn && Math.abs(orb.pitch) < Math.abs(orb.yaw), orb);
  await t.ctx.close();
  // ---- 平板直拿也一樣轉（主頁示範照畫面的寬高跑） ----
  t = await ypage({ viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }, '');
  ok('v0.13.11 portrait tablet: turned too; the start-page background demo runs on the turned view', await t.p.evaluate(() => document.documentElement.classList.contains('rot') && ROT.W() === 1180 && window.ATTRACT && ATTRACT.allowed() && document.documentElement.scrollWidth <= innerWidth));
  await t.ctx.close();
  // ---- 電腦不轉 ----
  t = await ypage({ viewport: { width: 900, height: 1100 } }, '');
  ok('v0.13.11 a tall desktop window is not turned (only touch screens are)', await t.p.evaluate(() => !document.documentElement.classList.contains('rot') && ROT.W() === innerWidth));
  await t.ctx.close();

  // ---- 回饋（提案第 11 項）：起始頁、暫停面板、試玩寫完那一張各一顆；寫信寄到網站的回饋信箱、文末附上版號與在哪裡 ----
  t = await ypage({ viewport: { width: 1280, height: 720 } }, '');
  ok('v0.13.11 feedback: a Feedback link on the start page opens a box with three questions; Comment stays hidden away from claude.ai', await t.p.evaluate(() => {
    document.getElementById('btn-say').click();
    const btns = [...document.querySelectorAll('#xfer-btns button')];
    return !document.getElementById('xfer').classList.contains('hidden') && document.getElementById('xfer-title').textContent === '回饋' && /卡在哪裡/.test(document.getElementById('xfer-area').value) &&
      btns.map(b => b.textContent).join() === '留言,寫信,複製,存成檔案,關閉' && btns[0].classList.contains('hidden');
  }));
  ok('…Email opens a mail to the site\'s feedback address, subject with the version, the body ending in where you are, language and input', await t.p.evaluate(() => {
    document.getElementById('xfer-area').value = '一、卡在塗。';
    let href = ''; const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { href = this.href; };
    [...document.querySelectorAll('#xfer-btns button')].find(b => b.textContent === '寫信').click(); HTMLAnchorElement.prototype.click = o;
    const u = decodeURIComponent(href), body = document.getElementById('xfer-area').value;
    return u.startsWith('mailto:' + XFER.SAY_MAIL + '?subject=') && XFER.SAY_MAIL === 'hello@stejoy.com' && u.indexOf('v' + R.VERSION) > 0 && /一、卡在塗。\n\n（力透紙背 v[\d.]+ · 起始頁 · 繁體 · 鍵盤 · 1280×720）$/.test(body);
  }));
  ok('…pressing Copy again does not add the line twice', await t.p.evaluate(async () => { [...document.querySelectorAll('#xfer-btns button')].find(b => b.textContent === '複製').click(); await new Promise(r => setTimeout(r, 50)); const v = document.getElementById('xfer-area').value; return v.split('（力透紙背').length === 2; }));
  for (const [lang, title, q] of [['en', 'Feedback', /^1\. Where did you get stuck/], ['ja', 'ご意見', /^一、詰まったところ/], ['vi', 'Góp ý', /^1\. Bạn bị kẹt ở đâu/]]) {
    ok('…in ' + lang + ': ' + title, await t.p.evaluate(([lang, title, q]) => { EN.set(lang); XFER.close(); document.getElementById('btn-say').click(); return document.getElementById('xfer-title').textContent === title && new RegExp(q).test(document.getElementById('xfer-area').value) && document.getElementById('xfer').hasAttribute('data-noconv'); }, [lang, title, q.source]));
  }
  await t.p.evaluate(() => { XFER.close(); EN.set(''); });
  await t.ctx.close();
  // 在 claude.ai 上：comments 能力只開留言框，按「留言」先複製、再開框
  t = await ypage({ viewport: { width: 1280, height: 720 } }, '?autostart=1&dim=2', '', () => { window.claude = { use: async (n) => n === 'comments' ? { openComposer: async (o) => { window.__cm = o; return { opened: true }; } } : null }; });
  await t.p.keyboard.press('Escape'); await t.p.waitForTimeout(200);
  ok('v0.13.11 feedback in a game: Feedback sits on the pause panel; the context names the level and difficulty', await t.p.evaluate(async () => {
    const b = document.getElementById('pause-say'); if (!b.getClientRects().length) return false; b.click(); await new Promise(r => setTimeout(r, 120));
    return !document.getElementById('xfer').classList.contains('hidden');
  }));
  ok('…on claude.ai (comments granted) Comment shows, copies the text and opens the comment box at the button', await t.p.evaluate(async () => {
    const c = [...document.querySelectorAll('#xfer-btns button')].find(b => b.textContent === '留言'); if (!c || c.classList.contains('hidden')) return false;
    c.click(); await new Promise(r => setTimeout(r, 200));
    return !!window.__cm && window.__cm.element === document.getElementById('pause-say') && /第二章/.test(document.getElementById('xfer-area').value) && /通透|入門|故事|爐火純青/.test(document.getElementById('xfer-area').value);
  }));
  await t.ctx.close();
  ok('v0.13.11 feedback: the demo\'s "to be continued" card has Feedback too', await (async () => { const h = await (await fetch(base)).text(); return /id="demoend-say"/.test(h) && /id="btn-say"/.test(h) && /id="pause-say"/.test(h); })());

  // ---- 筆陣圖「見過的敵」：初見的名籤錯過了在這裡重讀；沒見過的只寫在哪一章 ----
  t = await ypage({ viewport: { width: 1280, height: 720 } }, '', '', () => localStorage.setItem('xieyi.zhan.tips', JSON.stringify({ 'meet:dot2': 1, 'meet:ghost': 1 })));
  for (const [lang, head, n0] of [['', '見過的敵', '墨點'], ['en', 'Enemies you have met', 'Ink dot'], ['ja', '出会った敵', '墨点'], ['vi', 'Địch đã gặp', 'Chấm mực']]) {
    ok('v0.13.11 How to play lists the enemies met (' + (lang || 'zh') + '): 2 / 9, met ones with their first-meeting text, the rest only by chapter', await t.p.evaluate(([lang, head, n0]) => {
      EN.set(lang); document.getElementById('btn-help').click();
      const b = document.getElementById('help-foes'), fo = [...b.querySelectorAll('.fo')], seen = fo.filter(f => !f.classList.contains('unseen'));
      const fs = [...b.querySelectorAll('*')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize));
      const ok = b.getClientRects().length && b.querySelector('h3').textContent.startsWith(head) && /2 \/ 9/.test(b.querySelector('h3').textContent) && fo.length === 9 && seen.length === 2 &&
        seen[0].querySelector('b').textContent === n0 && seen[0].dataset.k === 'dot2' && seen[1].dataset.k === 'ghost' && fo.filter(f => f.classList.contains('unseen')).every(f => f.querySelector('b').textContent === '？') && Math.min(...fs) >= 13 && (!lang || b.hasAttribute('data-noconv'));
      ZHAN.ui.closePanel(); return ok;
    }, [lang, head, n0]));
  }
  await t.p.evaluate(() => EN.set(''));
  await t.ctx.close();
  // ---- 難度（使用者：入門 30 → 25、故事 4 → 3；v0.13.15「起始難度 2/100」故事 3 → 2）：說明照新的數寫 ----
  t = await ypage({ viewport: { width: 1280, height: 720 } }, '');
  ok('v0.13.11 difficulty: Beginner 25; v0.13.15 Story 2 (HP ×0.35, damage ×0.3); the descriptions say the new numbers in all four languages', await t.p.evaluate(() => R.diffIndex('easy') === 25 && R.diffIndex('story') === 2 &&
    /命七成、傷七成/.test(R.DIFF.easy.desc) && /70% HP, deal 70%/.test(R.DIFF.easy.descEn) && /七割、ダメージ七割/.test(R.DIFF.easy.descJa) && /70% máu, 70%/.test(R.DIFF.easy.descVi) &&
    /命三成五、傷三成、/.test(R.DIFF.story.desc) && /35% HP, deal 30%/.test(R.DIFF.story.descEn) && /三割五分、ダメージ三割、/.test(R.DIFF.story.descJa) && /35% máu, 30%/.test(R.DIFF.story.descVi)));
  await t.ctx.close();
  ok('v0.13.11: no page errors (portrait turn, feedback, enemies met)', yerr.length === 0, yerr.slice(0, 5));
}

// ============ Z. 觸控板寫字（v0.14，src/gesture.js、src/hand.js）：跟按鍵平行的一種寫法（使用者：「可以，加進遊戲吧」「算作平行的模式」）============
// 按著寫：按住拖、放開就收；滑著寫：點一下畫面鎖住游標、滑一下就是一筆。數字鍵照樣能寫；觸控螢幕不開（那邊有筆盤）
{
  const zerr = [];
  async function zpage(q, store, init, ctxOpt) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'zh-TW', ...(ctxOpt || {}) }), p = reach(await ctx.newPage());
    p.on('pageerror', (e) => zerr.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') zerr.push('console: ' + m.text()); });
    await p.addInitScript((st) => { localStorage.setItem('xieyi.zhan.lesson', 'off'); localStorage.setItem('xieyi.zhan.tut3', '1'); localStorage.setItem('xieyi.zhan.tut4', '1'); for (const k in st) localStorage.setItem(k, st[k]); }, store || {});
    if (init) await p.addInitScript(init);
    await p.goto(base + q, { waitUntil: 'load' });
    await p.waitForFunction(() => window.ZHAN && window.HAND && (!/autostart/.test(location.search) || (ZHAN.game.state === 'play' && ZHAN.game.p)));
    await p.waitForTimeout(500);
    return { ctx, p };
  }
  // 每一筆照它的樣子拖（畫面座標；h 是半個大小）
  const SHAPE = {
    H: (x, y, h) => [[x - h, y + 4], [x - h / 2, y + 2], [x, y], [x + h / 2, y - 2], [x + h, y - 4]],
    S: (x, y, h) => [[x, y - h], [x, y - h / 2], [x, y], [x, y + h / 2], [x, y + h]],
    P: (x, y, h) => [[x + h * 0.5, y - h], [x + h * 0.3, y - h * 0.4], [x, y + h * 0.1], [x - h * 0.4, y + h * 0.5], [x - h * 0.8, y + h * 0.75]],
    N: (x, y, h) => [[x - h * 0.7, y - h * 0.7], [x - h * 0.3, y - h * 0.3], [x, y], [x + h * 0.4, y + h * 0.4], [x + h * 0.8, y + h * 0.6]],
    T: (x, y, h) => [[x - h * 0.5, y + h * 0.4], [x - h * 0.2, y + h * 0.15], [x + h * 0.1, y - h * 0.1], [x + h * 0.5, y - h * 0.4]],
    G: (x, y, h) => [[x, y - h], [x, y - h / 2], [x, y], [x, y + h * 0.6], [x, y + h * 0.75], [x - h * 0.25, y + h * 0.55], [x - h * 0.35, y + h * 0.45]],
    Z: (x, y, h) => [[x - h, y - h * 0.6], [x - h * 0.3, y - h * 0.6], [x + h * 0.5, y - h * 0.6], [x + h * 0.55, y - h * 0.1], [x + h * 0.55, y + h * 0.5]],
    J: (x, y, h) => [[x - h, y - h * 0.6], [x, y - h * 0.6], [x + h * 0.5, y - h * 0.6], [x + h * 0.55, y], [x + h * 0.55, y + h * 0.6], [x + h * 0.3, y + h * 0.45], [x + h * 0.2, y + h * 0.35]],
    W: (x, y, h) => [[x - h * 0.4, y - h * 0.6], [x + h * 0.4, y - h * 0.6], [x + h * 0.1, y - h * 0.1], [x - h * 0.3, y + h * 0.4], [x - h * 0.7, y + h * 0.7]],
  };
  async function draw(p, c, x, y, h, opt) {
    if (c === 'D') { await p.mouse.click(x, y, opt); await p.waitForTimeout(150); return; }
    const pts = SHAPE[c](x, y, h || 70);
    await p.mouse.move(pts[0][0], pts[0][1]); await p.mouse.down(opt);
    for (const [a, b] of pts.slice(1)) { await p.mouse.move(a, b, { steps: 5 }); await p.waitForTimeout(10); }
    await p.mouse.up(opt); await p.waitForTimeout(280);
  }
  // 遊戲畫面上沒被蓋住的一點（四周 90 點內點得到的都是 #world）
  const FREE = () => {
    const W = innerWidth, H = innerHeight, cv = document.getElementById('world'), at = (x, y) => document.elementFromPoint(x, y) === cv;
    for (let y = 170; y < H - 130; y += 30) for (let x = 150; x < W - 150; x += 30) if ([[-90, -90], [90, -90], [-90, 90], [90, 90], [0, 0]].every(([dx, dy]) => at(x + dx, y + dy))) return [x, y];
    return null;
  };
  const LISTEN = () => { window.__s = []; ZHAN.game.on('stroke', (c) => window.__s.push(c)); };
  // 面板裡看得見的字都不小於 13 點（樣式字級×上層的 zoom）
  const MIN13 = (sel) => {
    const zoom = (e) => { let z = 1; for (let a = e; a; a = a.parentElement) z *= parseFloat(getComputedStyle(a).zoom) || 1; return z; };
    const els = [...document.querySelectorAll(sel + ' *')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
    return els.length ? Math.min(...els.map(e => parseFloat(getComputedStyle(e).fontSize) * zoom(e))) : 0;
  };

  // ---- 起始頁：「觸控板寫字」在選單裡；沒選過是按鍵；面板四語、字不小於 13 點；選了按鍵也能在格子裡試寫 ----
  let z = await zpage('');
  ok('v0.14 trackpad writing: the title menu has "Trackpad writing" beside the 4D prototype; nothing chosen = Keys, nothing stored', await z.p.evaluate(() => {
    const b = document.getElementById('btn-hand');
    return !!b && b.getClientRects().length > 0 && b.closest('.st-pair') === document.getElementById('btn-4d').closest('.st-pair') && HAND.mode === 'key' && !HAND.on && document.getElementById('hand-n').textContent === '' && localStorage.getItem('xieyi.zhan.hand') === null;
  }));
  for (const [lang, title, keys, press, slide] of [['', '觸控板寫字', '按鍵', '按著寫', '滑著寫'], ['en', 'Trackpad writing', 'Keys', 'Press & drag', 'Glide'], ['ja', 'タッチパッドで書く', 'キー', '押して書く', 'なぞって書く'], ['vi', 'Viết bằng bàn di chuột', 'Phím', 'Nhấn rồi kéo', 'Lướt']]) {
    ok('v0.14 the trackpad panel in ' + (lang || 'zh') + ': title, the three ways to write, both tabs; every word at least 13 pt', await z.p.evaluate(([lang, title, keys, press, slide, MIN]) => {
      EN.set(lang); document.getElementById('btn-hand').click();
      const min13 = new Function('return (' + MIN + ')')()('#handpanel');
      const seg = [...document.querySelectorAll('#handpanel .hset [data-hmode]')].map(b => b.textContent);
      const r = ZHAN.ui.state.panel === 'handpanel' && document.getElementById('hand-title').textContent === title && seg.join('|') === [keys, press, slide].join('|') && document.querySelector('#handpanel [data-hmode="key"]').classList.contains('on') &&
        document.querySelectorAll('#handpanel button[data-htab]').length === 2 && document.getElementById('hand-res').textContent.trim().length > 0 && min13 >= 13;
      ZHAN.ui.closePanel(); return r || [ZHAN.ui.state.panel, document.getElementById('hand-title').textContent, seg, min13];
    }, [lang, title, keys, press, slide, MIN13.toString()]) === true);
  }
  // v0.14 選單那一列（四維樣板、觸控板寫字、後面小字寫現在的寫法）四種文字、三種寫法都擱在紙裡、不換行；日文、越南文的項目名縮成「タッチパッド」「Bàn di chuột」才放得下（面板標題照舊寫全）
  {
    const zw = await zpage(''), over = [];
    for (const [w, h] of [[1280, 720], [1920, 1080]]) {
      await zw.p.setViewportSize({ width: w, height: h });
      for (const lang of ['', 'en', 'ja', 'vi']) for (const m of ['key', 'press', 'slide']) {
        await zw.p.evaluate(([lang, m]) => { EN.set(lang); HAND.set('mode', m); }, [lang, m]);
        await zw.p.waitForTimeout(160);
        const r = await zw.p.evaluate(() => {
          const c = document.getElementById('st-cover').getBoundingClientRect(), hb = document.getElementById('btn-hand'), q = hb.getBoundingClientRect(), fd = document.getElementById('btn-4d').getBoundingClientRect();
          return { gap: Math.round(c.right - q.right), row: Math.abs(q.top - fd.top) < 4, n: document.getElementById('hand-n').textContent, name: hb.querySelector('span').textContent };
        });
        if (r.gap < 4 || !r.row || (m !== 'key') !== !!r.n || (lang === 'vi' && r.name !== 'Bàn di chuột') || (lang === 'ja' && r.name !== 'タッチパッド')) over.push(w + 'x' + h + ' ' + (lang || 'zh') + ' ' + m + ' ' + JSON.stringify(r));
      }
    }
    await zw.ctx.close();
    ok('v0.14 the menu row (4D prototype, Trackpad writing and the chosen way after it) stays on one line inside the paper in all four scripts and all three ways, at 1280×720 and 1920×1080; the item reads "タッチパッド" in Japanese and "Bàn di chuột" in Vietnamese (the panel titles stay whole)', over.length === 0, over);
  }
  await z.p.evaluate(() => EN.set(''));
  await z.p.click('#btn-hand');
  let pb = await (await z.p.$('#hand-pad')).boundingBox();
  await draw(z.p, 'H', pb.x + pb.width / 2, pb.y + pb.height / 2, 80);
  ok('…with Keys chosen, the box still reads a stroke as "press & drag" (try before choosing): a horizontal drag is 橫, key 1', await z.p.evaluate(() => HAND.last && HAND.last.code === 'H' && HAND.last.sf === 'pad' && /橫/.test(document.getElementById('hand-res').textContent) && /1/.test(document.getElementById('hand-res').textContent)));
  await draw(z.p, 'G', pb.x + pb.width / 2, pb.y + pb.height / 2, 80);
  ok('…a straight drop with a flick back up-left is 豎鉤 (G)', await z.p.evaluate(() => HAND.last && HAND.last.code === 'G'), await z.p.evaluate(() => HAND.last && HAND.last.code));
  await z.p.click('#handpanel [data-hmode="press"]');
  ok('…choosing Press & drag stores it (xieyi.zhan.hand) and the title menu names it', await z.p.evaluate(() => { const o = JSON.parse(localStorage.getItem('xieyi.zhan.hand') || '{}'); return HAND.mode === 'press' && HAND.on && o.mode === 'press' && document.querySelector('#handpanel [data-hmode="press"]').classList.contains('on'); }));
  // 認我的手：一輪要寫的筆；寫了一筆往下一筆
  await z.p.click('#handpanel button[data-htab="mine"]'); await z.p.click('#hand-mine-go'); await z.p.waitForTimeout(150);
  const q0 = await z.p.textContent('#hand-mine-q');
  const want0 = await z.p.evaluate(() => HAND._.PAD.cal && HAND._.PAD.cal.run && HAND._.PAD.cal.q[HAND._.PAD.cal.i][0]);
  pb = await (await z.p.$('#hand-pad')).boundingBox();
  await draw(z.p, want0, pb.x + pb.width / 2, pb.y + pb.height / 2, 80);
  ok('…"Learn my hand" runs a round (hooked strokes three times, the rest twice) and moves on after each stroke', await z.p.evaluate(([q0]) => { const C = HAND._.PAD.cal; return /1／\d+|1\/\d+/.test(q0) && C && C.run && C.i === 1 && C.q.length === R.STROKE_ORDER.length * 2 + R.STROKE_ORDER.filter(c => GESTURE.HOOKED.indexOf(c) >= 0).length; }, [q0]), [q0, want0]);
  await z.p.keyboard.press('Escape'); await z.p.waitForTimeout(150);
  ok('…Esc closes the panel; the menu item now reads 按著寫', await z.p.evaluate(() => ZHAN.ui.state.panel !== 'handpanel' && document.getElementById('hand-n').textContent === '按著寫'));
  await z.ctx.close();

  // ---- 按鍵（沒選觸控板）：在紙上拖不寫、什麼都不存 ----
  z = await zpage('?autostart=1&dim=2');
  await z.p.evaluate(HELPERS); await z.p.evaluate(() => { T.quiet(0); }); await z.p.evaluate(LISTEN);
  let f = await z.p.evaluate(FREE);
  await draw(z.p, 'H', f[0], f[1]); await draw(z.p, 'D', f[0], f[1] + 40);
  ok('v0.14 with Keys (the default), dragging or clicking on the paper writes nothing and stores nothing', await z.p.evaluate(() => window.__s.length === 0 && !HAND.last && localStorage.getItem('xieyi.zhan.hand') === null && !document.documentElement.classList.contains('hand-press')), await z.p.evaluate(() => window.__s));
  await z.ctx.close();

  // ---- 按著寫：二維寫一筆、點一下是點、數字鍵照樣能寫、暫停時不寫；三維右鍵拖是偷看、左鍵拖寫 ----
  const PRESS = { 'xieyi.zhan.hand': JSON.stringify({ mode: 'press' }) };
  z = await zpage('?autostart=1&dim=2', PRESS);
  await z.p.evaluate(HELPERS); await z.p.evaluate(() => { T.quiet(0); }); await z.p.evaluate(LISTEN);
  f = await z.p.evaluate(FREE);
  await draw(z.p, 'H', f[0], f[1]);
  await draw(z.p, 'D', f[0], f[1] + 50);
  await z.p.keyboard.press('Digit2'); await z.p.waitForTimeout(250);
  ok('v0.14 press & drag in a game: a horizontal drag on the paper is 橫, a tap is 點, and the number keys still write (one way to write beside the other)', await z.p.evaluate(() => window.__s.join('') === 'HDS'), await z.p.evaluate(() => window.__s));
  ok('…the key guide says how (觸控板 按著寫; CJK keeps it on one line) and the cursor is a crosshair on the paper', await z.p.evaluate(() => /觸控板\s按著寫/.test(document.getElementById('keys-list').textContent) && document.documentElement.classList.contains('hand-press') && getComputedStyle(document.getElementById('world')).cursor === 'crosshair'));
  ok('…the trail is drawn on its own layer (#hand-ink) above the paper, and does not catch the mouse', await z.p.evaluate(() => { const c = document.getElementById('hand-ink'); return !!c && getComputedStyle(c).pointerEvents === 'none' && getComputedStyle(c).position === 'fixed'; }));
  // 認不出的一筆：不出筆、跳一張小紙籤（只跳一次）
  await z.p.evaluate(() => { window.__s = []; });
  await z.p.mouse.move(f[0] - 60, f[1] - 40); await z.p.mouse.down();
  for (const [a, b] of [[f[0] + 60, f[1] - 40], [f[0] + 60, f[1] + 40], [f[0] - 60, f[1] + 40], [f[0] - 60, f[1] - 40], [f[0] + 50, f[1] - 30]]) { await z.p.mouse.move(a, b, { steps: 6 }); await z.p.waitForTimeout(10); }
  await z.p.mouse.up(); await z.p.waitForTimeout(300);
  ok('…a scribble that is no stroke writes nothing (not a wrong key) and a slip tip says so once', await z.p.evaluate(() => window.__s.length === 0 && HAND.last && HAND.last.code === null && /沒認出來/.test(document.getElementById('slips').textContent) && JSON.parse(localStorage.getItem('xieyi.zhan.tips') || '{}')['hand-miss']), await z.p.evaluate(() => [window.__s, HAND.last && HAND.last.code, document.getElementById('slips').textContent.slice(0, 40)]));
  await z.p.keyboard.press('Escape'); await z.p.waitForTimeout(200);
  ok('…the pause panel has Writing: Keys / Press & drag / Glide with the current one lit, and a button to the try-and-learn panel', await z.p.evaluate(() => { ZHAN.ui.pausePage('set'); const r = document.getElementById('pause-hand'); return ZHAN.ui.state.pauseOpen && r.getClientRects().length > 0 && r.querySelector('[data-hmode="press"]').classList.contains('on') && !!document.getElementById('pause-handpad'); }));
  await z.p.evaluate(() => { window.__s = []; });
  await draw(z.p, 'H', 300, 300);
  ok('…while paused, a drag writes nothing', await z.p.evaluate(() => window.__s.length === 0));
  await z.p.click('#pause-hand [data-hmode="key"]');
  ok('…switching to Keys on the pause panel turns it off at once (stored, the key guide drops the line)', await z.p.evaluate(() => !HAND.on && JSON.parse(localStorage.getItem('xieyi.zhan.hand')).mode === 'key' && !/觸控板/.test(document.getElementById('keys-list').textContent)));
  await z.p.click('#pause-hand [data-hmode="press"]');
  await z.p.keyboard.press('Escape'); await z.p.waitForTimeout(200);
  await z.ctx.close();

  z = await zpage('?autostart=1&dim=3', PRESS);
  await z.p.evaluate(HELPERS); await z.p.evaluate(() => { T.quietSpace(0); window.__orb = 0; const r = ZHAN.render; const f = () => { if (r.orbit) window.__orb = Math.max(window.__orb, Math.abs(r.orbit.yaw)); requestAnimationFrame(f); }; f(); }); await z.p.evaluate(LISTEN);
  f = await z.p.evaluate(FREE);
  await draw(z.p, 'H', f[0], f[1], 70, { button: 'right' });
  ok('v0.14 3D with press & drag: a right-button drag peeks around (as the left button did before) and writes nothing', await z.p.evaluate(() => window.__orb > 0.05 && window.__s.length === 0), await z.p.evaluate(() => [window.__orb, window.__s]));
  await z.p.waitForTimeout(400);
  await draw(z.p, 'S', f[0], f[1]);
  ok('…a left-button drag down writes 豎', await z.p.evaluate(() => window.__s.join('') === 'S'), await z.p.evaluate(() => window.__s));
  ok('…the key guide adds "right-drag: peek"', await z.p.evaluate(() => /右鍵拖\s偷看/.test(document.getElementById('keys-list').textContent)));
  await z.ctx.close();

  // ---- 序章、一維教程、習字：該寫的那一筆照它的樣子寫就算；提示多一句（四語） ----
  for (const [lang, re] of [['', /^觸控板：/], ['en', /^Trackpad: /], ['ja', /^タッチパッド：/], ['vi', /^Bàn di chuột: /]]) {
    z = await zpage('?autostart=1&pro=1', { ...PRESS, ...(lang ? { 'xieyi.lang': lang } : {}) });
    for (let n = 0; n < 4 && (await z.p.evaluate(() => { const s = PROLOGUE.step(ZHAN.game); return s && s.wait === 'next'; })); n++) { await z.p.keyboard.press('Enter'); await z.p.waitForTimeout(200); }
    const st = await z.p.evaluate(() => { const s = PROLOGUE.step(ZHAN.game), h = document.getElementById('pro-hand'); return { i: ZHAN.game.pro.i, wait: s.wait, code: s.code, next: ZHAN.ui.nextStroke(), hand: h.classList.contains('hidden') ? '' : h.textContent, fs: parseFloat(getComputedStyle(h).fontSize) }; });
    f = await z.p.evaluate(FREE);
    await draw(z.p, st.next, f[0], f[1]);
    ok('v0.14 prologue (' + (lang || 'zh') + '): the step that wants a key says the trackpad counts too (13 pt), and drawing the lit stroke passes the step', await z.p.evaluate(([i0]) => ZHAN.game.pro.ok === true && ZHAN.game.pro.i === i0, [st.i]) && st.wait === 'key' && re.test(st.hand) && st.fs >= 13, st);
    await z.ctx.close();
  }
  z = await zpage('?autostart=1&tut=1', PRESS);
  for (let n = 0; n < 8 && !(await z.p.evaluate(() => ZHAN.game.tutor && /^stroke:/.test(ZHAN.game.tutor.wait || ''))); n++) { await z.p.keyboard.press('Enter'); await z.p.waitForTimeout(250); }
  const tw = await z.p.evaluate(() => { const t = ZHAN.game.tutor, h = document.getElementById('coach-hand'); return { i: t.i, wait: t.wait, next: ZHAN.ui.nextStroke(), hand: h.classList.contains('hidden') ? '' : h.textContent }; });
  f = await z.p.evaluate(FREE);
  await draw(z.p, tw.next, f[0], f[1]);
  ok('v0.14 the chapter 1 tutorial: the stroke step adds a trackpad line, and drawing the lit stroke moves the lesson on', await z.p.evaluate(([i0]) => ZHAN.game.tutor && ZHAN.game.tutor.i > i0, [tw.i]) && /^觸控板：/.test(tw.hand), tw);
  await z.ctx.close();
  z = await zpage('', PRESS);
  await z.p.click('#btn-practice'); await z.p.waitForTimeout(250);
  const pv0 = await z.p.evaluate(() => { const v = PRACTICE.view(); return { ch: v.ch, k: v.k, want: v.seq[v.k], hint: document.getElementById('prac-hint').textContent, lab: document.getElementById('prac-handlab').textContent }; });
  const pg = await (await z.p.$('#prac-vis .pg')).boundingBox();
  await draw(z.p, pv0.want, pg.x + pg.width / 2, pg.y + pg.height / 2, Math.min(70, pg.width / 3));
  ok('v0.14 practice: the hint says you can draw in the grid; drawing the lit stroke there writes it', await z.p.evaluate(([k0]) => { const v = PRACTICE.view(); return v.k > k0 || v.ok; }, [pv0.k]) && /米字格/.test(pv0.hint), pv0);
  await z.ctx.close();

  // ---- 滑著寫：點一下鎖住游標（第一下不寫）、滑一下是一筆、點一下是點、右鍵滑不寫；Esc 放開游標並暫停（瀏覽器多送的那一下 Esc 不算）；開面板自己放開、關了自己鎖回去 ----
  const LOCK = () => {
    const fire = (t) => document.dispatchEvent(new Event(t));
    window.__lock = { el: null, calls: [] };
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => window.__lock.el });
    Element.prototype.requestPointerLock = function (opt) {
      const raw = !!(opt && opt.unadjustedMovement); window.__lock.calls.push(raw ? 'raw' : 'plain');
      if (raw) return Promise.reject(new DOMException('no raw', 'NotSupportedError'));
      const el = this; return new Promise((res) => setTimeout(() => { window.__lock.el = el; fire('pointerlockchange'); res(); }, 5));
    };
    document.exitPointerLock = () => { window.__lock.el = null; setTimeout(() => fire('pointerlockchange'), 0); };
  };
  z = await zpage('?autostart=1&dim=2', { 'xieyi.zhan.hand': JSON.stringify({ mode: 'slide' }) }, LOCK);
  await z.p.evaluate(HELPERS); await z.p.evaluate(() => { T.quiet(0); }); await z.p.evaluate(LISTEN);
  const lab = () => z.p.evaluate(() => { const l = document.getElementById('hand-lab'); return l.classList.contains('hidden') ? '' : l.textContent; });
  ok('v0.14 glide: before the pointer is locked, a label over the player says to click the paper', /點一下畫面/.test(await lab()), await lab());
  f = await z.p.evaluate(FREE);
  await z.p.mouse.click(f[0], f[1]); await z.p.waitForTimeout(80);
  ok('…the first click only locks the pointer (asks for raw movement first, falls back to plain) and writes nothing', await z.p.evaluate(() => HAND.locked === 'world' && window.__lock.calls.join(',') === 'raw,plain' && window.__s.length === 0), await z.p.evaluate(() => [HAND.locked, window.__lock.calls, window.__s]));
  await z.p.evaluate(() => { for (let i = 0; i < 12; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: 9, movementY: -0.5, bubbles: true })); });
  await z.p.waitForTimeout(340);
  await z.p.mouse.down(); await z.p.mouse.up(); await z.p.waitForTimeout(80);
  await z.p.mouse.down({ button: 'right' });
  await z.p.evaluate(() => { for (let i = 0; i < 10; i++) document.dispatchEvent(new MouseEvent('mousemove', { movementX: 9, movementY: 0, buttons: 2, bubbles: true })); });
  await z.p.mouse.up({ button: 'right' }); await z.p.waitForTimeout(300);
  ok('…a glide to the right is 橫 (it ends when the finger stops), a tap is 點, a right-button glide writes nothing', await z.p.evaluate(() => window.__s.join('') === 'HD'), await z.p.evaluate(() => window.__s));
  await z.p.evaluate(() => document.exitPointerLock()); await z.p.waitForTimeout(40);
  await z.p.keyboard.press('Escape'); await z.p.waitForTimeout(60);
  ok('…Esc (the browser frees the pointer) pauses the game, and the Esc the browser passes on as well does not close the pause again', await z.p.evaluate(() => ZHAN.ui.state.pauseOpen && !HAND.locked));
  await z.p.waitForTimeout(400); await z.p.keyboard.press('Escape'); await z.p.waitForTimeout(80);
  ok('…a later Esc resumes; freed by the player it does not lock again by itself (click the paper)', await z.p.evaluate(() => !ZHAN.ui.state.pauseOpen && !HAND.locked) && /點一下畫面/.test(await lab()));
  await z.p.mouse.click(f[0], f[1]); await z.p.waitForTimeout(80);
  await z.p.keyboard.press('Tab'); await z.p.waitForTimeout(80);
  const bookOpen = await z.p.evaluate(() => [ZHAN.ui.state.panel, HAND.locked]);
  await z.p.keyboard.press('Tab'); await z.p.waitForTimeout(150);
  ok('…opening the copybook (Tab) frees the pointer; closing it locks again by itself', bookOpen[0] === 'book' && bookOpen[1] === null && await z.p.evaluate(() => ZHAN.ui.state.panel === null && HAND.locked === 'world'), [bookOpen, await z.p.evaluate(() => [ZHAN.ui.state.panel, HAND.locked])]);
  await z.p.keyboard.press('Escape'); await z.p.waitForTimeout(80);
  ok('…Esc while still locked frees it and pauses; the key guide says Esc frees the pointer', await z.p.evaluate(() => ZHAN.ui.state.pauseOpen && !HAND.locked && /滑著寫（Esc\s放開游標）/.test(document.getElementById('keys-list').textContent)));
  await z.ctx.close();

  // ---- 觸控螢幕：不開（那邊有筆盤），存著的設定也不算 ----
  z = await zpage('?touch=1', PRESS);
  ok('v0.14 on a touch screen the trackpad writing is off: no menu item, no Writing row on the pause panel, a stored choice is ignored', await z.p.evaluate(() => TOUCH.on && !HAND.on && HAND.mode === 'key' && !document.getElementById('btn-hand').getClientRects().length && getComputedStyle(document.getElementById('pause-hand')).display === 'none'));
  await z.ctx.close();
  ok('v0.14 trackpad writing: no page errors', zerr.length === 0, zerr.slice(0, 5));
}

} catch (e) { checks.push('FAIL harness stopped: ' + e.message.split('\n')[0]); }
ok('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
const fails = checks.filter(c => c.startsWith('FAIL'));
console.log(checks.join('\n'));
console.log('\n' + (checks.length - fails.length) + ' / ' + checks.length + ' passed');
if (errors.length) console.log(errors.join('\n'));
process.exit(fails.length ? 1 : 0);
