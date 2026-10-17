// 冒煙測試：無頭瀏覽器裡跑一遍核心玩法（五筆、成字、墨甲、升維、各招、敵、合字、塗、翻頁、識字、存讀檔、繁簡），截圖並檢查報錯。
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

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
const checks = [];
const ok = (name, cond, info) => checks.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : ''));
const merge = (arr) => { for (const c of arr) checks.push(c); };

// 每段測試在頁面裡跑；共用的小工具先掛上去
const HELPERS = `
  window.T = (function () {
    const g = ZHAN.game, R = ZHAN.R, checks = [];
    const ok = (name, cond, info) => checks.push((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : ''));
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (cond, ms) => { const t0 = performance.now(); while (!cond() && performance.now() - t0 < (ms || 6000)) await sleep(30); return cond(); };
    const quiet = () => { g.introT = 1e9; g.foes = []; g.hz = []; g.sp = g.sp.filter(s => s.kind === 'timer'); g.drops = []; g.boss = null; const p = g.p; p.x = R.W / 2; p.y = R.H / 2; p.fx = 1; p.fy = 0; p.hp = p.hpMax; p.ink = p.inkMax; p.wei = 0; p.ascT = 0; p.ascIn = 0; p.iframe = 0; p.noT = 0; p.jade = 0; p.leap = null; p.rush = null; p.dashT = 0; p.dashCd = 0; p.flatT = 0; p.freeT = 0; g.buf = []; g.bufT = 0; g.slowT = 0; g.tried = 0; g.keys.clear(); };
    const put = (t, x, y) => { const e = FOES.spawn(g, t, x, y, {}); e.spawnT = 0; return e; };
    const S = (code) => { g.p.strokeCd = 0; g.stroke(code); };
    const casts = []; g.on('cast', (c) => casts.push(c));
    const toasts = []; g.on('toast', (o) => toasts.push(o.s));
    return { g, R, checks, ok, sleep, until, quiet, put, S, casts, toasts };
  })();`;
async function run(name, fn, arg) {
  try { const r = await page.evaluate(fn, arg); merge(r); }
  catch (e) { checks.push('FAIL ' + name + ' threw: ' + e.message.split('\n')[0]); }
}

// ============ A. 起始頁 ============
await page.goto(base, { waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN && window.ZHAN.game, null, { timeout: 15000 });
await page.evaluate(() => { localStorage.clear(); });
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN, null, { timeout: 15000 });
await page.waitForTimeout(800);
await page.screenshot({ path: out + '/01-start.png' });
merge(await page.evaluate(() => {
  const c = [], ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  const R = ZHAN.R;
  ok('start page shows the title and series line', document.querySelector('#start h1').textContent === '升維之戰' && /寫意.*第三部/.test(document.querySelector('#start .series').textContent));
  ok('no saved run on a clean slate: continue hidden', document.getElementById('btn-cont').classList.contains('hidden'));
  ok('rules: 22 characters, all stroke orders unique and only 五筆', Object.keys(R.CHARS).length === 22 && new Set(Object.values(R.CHARS).map(c => c.seq)).size === 22 && Object.values(R.CHARS).every(c => /^[HSPND]+$/.test(c.seq)));
  ok('MOE stroke orders spot-check (火 點撇撇捺, 上 豎橫橫, 木 橫豎撇捺, 不 橫撇豎點, 川 撇豎豎)', R.CHARS['火'].seq === 'DPPN' && R.CHARS['上'].seq === 'SHH' && R.CHARS['木'].seq === 'HSPN' && R.CHARS['不'].seq === 'HPSD' && R.CHARS['川'].seq === 'PSS');
  ok('every character has an implemented effect', Object.values(R.CHARS).every(c => typeof FX[c.fx] === 'function'));
  ok('start with 十 人 大', R.START_CHARS.join('') === '十人大');
  ok('five pages, the last is 塗', R.PAGES.length === 5 && R.PAGES[4].boss === '塗');
  const I = ZHAN_INPUT;
  ok('keyboard direction → stroke: none 點, ←→ 橫, ↑↓ 豎, ↙↗ 撇, ↘↖ 捺',
    I.strokeFromDir(0, 0) === 'D' && I.strokeFromDir(1, 0) === 'H' && I.strokeFromDir(-1, 0) === 'H' && I.strokeFromDir(0, 1) === 'S' && I.strokeFromDir(0, -1) === 'S' &&
    I.strokeFromDir(-1, 1) === 'P' && I.strokeFromDir(1, -1) === 'P' && I.strokeFromDir(1, 1) === 'N' && I.strokeFromDir(-1, -1) === 'N');
  ok('mouse drag → stroke by axis only', I.strokeFromDrag(5, 3) === 'D' && I.strokeFromDrag(100, 8) === 'H' && I.strokeFromDrag(-100, 8) === 'H' && I.strokeFromDrag(4, 90) === 'S' && I.strokeFromDrag(-60, 60) === 'P' && I.strokeFromDrag(60, -60) === 'P' && I.strokeFromDrag(60, 60) === 'N' && I.strokeFromDrag(-60, -60) === 'N');
  return c;
}));
// 繁簡切換
await page.click('[data-lang="hans"]');
await page.waitForTimeout(200);
const hansTitle = await page.evaluate(() => document.querySelector('#start h1').textContent);
await page.screenshot({ path: out + '/02-start-hans.png' });
await page.click('[data-lang="hant"]');
await page.waitForTimeout(200);
const hantTitle = await page.evaluate(() => document.querySelector('#start h1').textContent);
ok('language toggle: 升维之战 in simplified, back to 升維之戰', hansTitle === '升维之战' && hantTitle === '升維之戰', [hansTitle, hantTitle]);

// ============ B. 落筆：一局開始 ============
await page.click('#btn-new');
await page.waitForFunction(() => ZHAN.game.state === 'play', null, { timeout: 5000 });
await page.evaluate(HELPERS);
merge(await page.evaluate(() => {
  const { g, ok } = T, c = T.checks;
  ok('new run: page 0, three characters, full 命 and 墨', g.run.page === 0 && g.run.learned.length === 3 && g.p.hp === 100 && g.p.ink === 60);
  ok('HUD shown, start hidden', !document.getElementById('hud').classList.contains('hidden') && document.getElementById('start').classList.contains('hidden'));
  ok('banner names the page', /卷一 · 第一頁 · 點/.test(document.getElementById('banner-title').textContent), document.getElementById('banner-title').textContent);
  ok('copybook row lists the three characters', document.querySelectorAll('#copybook .cb').length === 3);
  ok('a run is saved at the page start', !!JSON.parse(localStorage.getItem('xieyi.zhan.run')));
  return c.splice(0);
}));
await page.waitForFunction(() => ZHAN.game.wave >= 0, null, { timeout: 5000 });
ok('the first wave of 墨點 arrives after the banner', await page.evaluate(() => ZHAN.game.foes.filter(e => e.t === '丶').length >= 5));

// ============ C. 五筆 ============
await run('strokes', async () => {
  const { g, R, ok, quiet, put } = T;
  const S = (c) => { g.buf = []; T.S(c); };   // 這一段只測單筆：每筆之前清掉筆跡，免得湊成字
  const hit = (e) => !e.live || e.hp < e.hpMax;
  quiet();
  const p = g.p;
  let e = put('丶', p.x + 1.8, p.y); S('H'); ok('橫 hits a dot on your row', hit(e));
  e = put('丶', p.x - 1.8, p.y); S('H'); ok('橫 reaches the left side too', hit(e));
  e = put('丶', p.x, p.y + 1.4); S('H'); ok('橫 misses a dot below you', e.live && e.hp === e.hpMax);
  S('S'); ok('豎 hits the dot below', hit(e));
  e = put('丶', p.x + 1.0, p.y - 1.0); S('P'); ok('撇 (↙↗ axis) hits up-right', hit(e));
  e = put('丶', p.x - 1.0, p.y - 1.0); S('N'); ok('捺 (↘↖ axis) hits up-left', hit(e));
  e = put('丶', p.x + 1.0, p.y - 1.0); S('N'); ok('捺 misses up-right', e.live && e.hp === e.hpMax);
  quiet();
  e = put('丶', p.x + 1.05, p.y); S('D'); ok('點 lands in front (facing right), one 點 is enough for a dot', !e.live);
  e = put('丶', p.x - 1.05, p.y); S('D'); ok('點 does not hit behind', e.live && e.hp === e.hpMax);
  quiet();
  // 性質
  let f = put('一', p.x, p.y + 1.5); f.hp = f.hpMax = 1000; S('S'); ok('豎 纏: slows the hit', f.slowT > 0);
  f = put('一', p.x + 1.2, p.y + 1.2); f.hp = f.hpMax = 1000; S('N'); ok('捺 推: knocks back', Math.hypot(f.kx, f.ky) > 5, [f.kx, f.ky]);
  quiet();
  const a = put('十', p.x + 1.3, p.y - 1.3); a.hp = a.hpMax = 1000; S('P'); const b = put('十', p.x + 1.5, p.y); b.hp = b.hpMax = 1000; S('H');
  ok('撇 斷: 1.5× against 錯字', Math.abs((1000 - a.hp) - 1.5 * (1000 - b.hp)) < 0.01, [1000 - a.hp, 1000 - b.hp]);
  quiet();
  const w = put('十', p.x + 1.05, p.y); w.hp = w.hpMax = 1000; w.st = 'wind'; w.stT = 0.8;
  g.hz.push({ kind: 'line', side: 'foe', owner: w, ax: 0, ay: w.y, bx: R.W, by: w.y, w: 0.7, warn: 0.8, t: 0, life: 0.15, dmg: 14, hit: new Set() });
  S('D'); ok('點 重: interrupts a wind-up and erases its pending ink', w.st === 'rest' && !g.hz.some(h => h.owner === w));
  quiet();
  g.run.boons['筆力'] = 1; const z = put('十', p.x + 1.8, p.y); z.hp = z.hpMax = 1000; S('H'); ok('筆力 +20% stroke damage', Math.abs(1000 - z.hp - 12) < 0.01, 1000 - z.hp); g.run.boons = {};
  quiet();
  const sp = put('丶', p.x + 1.8, p.y); sp.spawnT = 0.5; S('H'); ok('a foe still forming cannot be hit', sp.live && sp.hp === sp.hpMax);
  return T.checks.splice(0);
});

// ============ D. 成字 ============
await run('chars', async () => {
  const { g, R, ok, quiet, S, casts, sleep, until, toasts } = T;
  quiet(); casts.length = 0;
  const p = g.p;
  S('H'); S('S'); ok('橫豎 → 十 at once (nothing longer starts with it)', casts[0] === '十' && g.buf.length === 0, casts);
  ok('十 costs 8 墨', Math.abs(p.ink - 52) < 0.01, p.ink);
  ok('維 grows by 7 per stroke', p.wei === 14, p.wei);
  quiet(); casts.length = 0;
  S('P'); S('N'); ok('撇捺 → 人 leaves a decoy', casts[0] === '人' && !!g.decoy());
  quiet(); casts.length = 0;
  S('H'); S('P'); S('N'); ok('橫撇捺 → 大, not 人', casts.join('') === '大', casts);
  quiet(); casts.length = 0;
  S('D'); S('H'); S('S'); ok('a stray stroke before is fine: 點橫豎 → 十', casts.join('') === '十', casts);
  quiet(); casts.length = 0;
  S('H'); S('H'); S('H'); g.tryCommit(true); ok('三 is not cast before it is learned', casts.length === 0);
  g.run.learned.push('太', '三');
  quiet(); casts.length = 0;
  S('H'); S('P'); S('N'); ok('with 太 known, 橫撇捺 waits for the brush to lift', casts.length === 0 && g.buf.length === 3);
  await until(() => casts.length > 0, 2000); ok('…and becomes 大 after the pause', casts.join('') === '大', casts);
  quiet(); casts.length = 0;
  S('H'); S('P'); S('N'); S('D'); ok('橫撇捺點 → 太', casts.join('') === '太', casts);
  quiet(); casts.length = 0;
  S('H'); S('H'); S('H'); ok('橫橫橫 → 三 once learned', casts.join('') === '三', casts);
  g.run.learned.push('王', '土');
  quiet(); casts.length = 0;
  S('H'); S('H'); S('H'); ok('with 王 known too, 三 still comes at once (its last two strokes are not 王 in progress)', casts.join('') === '三', casts);
  quiet(); casts.length = 0;
  S('H'); S('S'); ok('with 土 known, 橫豎 waits', casts.length === 0); S('H'); g.tryCommit(true); ok('…橫豎橫 → 土', casts.join('') === '土', casts);
  quiet(); casts.length = 0;
  S('H'); S('H'); S('S'); S('H'); ok('橫橫豎橫 → 王', casts.join('') === '王', casts);
  quiet(); casts.length = 0; p.ink = 5;
  S('H'); S('S'); g.tryCommit(true); ok('not enough 墨: the character fizzles and costs nothing', casts.length === 0 && p.ink === 5 && toasts.some(s => /墨不足/.test(s)));
  quiet(); casts.length = 0; toasts.length = 0;
  S('H'); S('P'); g.tryCommit(true); ok('half-written 大 says 不成字', toasts.some(s => s === '不成字'));
  g.run.learned = ['十', '人', '大'];
  quiet(); toasts.length = 0;
  S('H'); S('H'); g.tryCommit(true); ok('plain strokes with no character in progress stay quiet', !toasts.some(s => s === '不成字'), toasts);
  // 心正、一氣呵成
  quiet(); casts.length = 0; g.run.boons['心正'] = 1;
  S('H'); S('S'); ok('心正: one 墨 less per stroke (十 costs 6)', Math.abs(p.ink - 54) < 0.01, p.ink);
  quiet(); g.run.boons = { '一氣呵成': 1 }; casts.length = 0;
  S('H'); S('S'); const after1 = p.ink; S('H'); S('S'); const after2 = p.ink; S('H'); S('S');
  ok('一氣呵成: the second character within three breaths is free, the third is not', after1 === 52 && after2 === 52 && Math.abs(p.ink - 44) < 0.01, [after1, after2, p.ink]);
  g.run.boons = {};
  return T.checks.splice(0);
});

// ============ E. 墨甲、閃、升維 ============
await run('armor', async () => {
  const { g, R, ok, quiet, put, sleep, until } = T;
  quiet();
  const p = g.p;
  g.hurt(10); ok('墨者鍪甲也: with 墨, 6 of 10 damage goes to the ink', Math.abs(p.hp - 96) < 0.01 && Math.abs(p.ink - 54) < 0.01, [p.hp, p.ink]);
  quiet(); p.ink = 0; g.hurt(10); ok('no 墨, full damage', Math.abs(p.hp - 90) < 0.01);
  quiet(); p.jade = 40; p.jadeT = 8; g.hurt(10); ok('玉甲 takes damage before the ink', p.jade === 30 && p.hp === 100 && p.ink === 60);
  quiet(); p.ink = 10; p.inkWait = 0; await sleep(500); ok('墨 regenerates', p.ink > 11, p.ink);
  quiet(); const x0 = p.x; g.dash(); ok('閃 gives i-frames', p.iframe > 0 && g.hurt(10) === false);
  await until(() => p.dashT <= 0, 1000); ok('閃 moves about three cells along facing', p.x - x0 > 2, p.x - x0);
  quiet(); ok('升維 needs a full 維', g.ascend() === false);
  p.wei = 100; ok('升維 with a full 維', g.ascend() === true && p.ascT > 0);
  ok('升維: nothing hurts you', g.hurt(50) === false && p.hp === p.hpMax);
  const e = put('十', p.x + 1.8, p.y); e.hp = e.hpMax = 1000; T.S('H');
  ok('升維: strokes hit twice as hard', Math.abs(1000 - e.hp - 20) < 0.01, 1000 - e.hp);
  ok('升維: characters are free', (() => { const i = p.ink; T.S('H'); T.S('S'); return p.ink === i; })());
  p.ascT = 0.05; const before = e.hp; e.stunT = 0;
  await until(() => p.ascT === 0 && e.hp < before - 50, 2000);
  ok('落回紙上：降維一擊 hits around you', e.hp <= before - 60 + 0.01, before - e.hp);
  return T.checks.splice(0);
});
await page.evaluate(() => { const g = ZHAN.game; T.quiet(); g.p.wei = 100; g.ascend(); T.put('十', g.p.x + 3, g.p.y - 2); T.put('丿', g.p.x - 4, g.p.y + 1); T.S('H'); });
await page.waitForTimeout(500);
await page.screenshot({ path: out + '/03-ascend.png' });

// ============ F. 各招 ============
await run('fx', async () => {
  const { g, R, ok, quiet, put, sleep, until } = T;
  const p = g.p, big = (t, x, y) => { const e = put(t, x, y); e.hp = e.hpMax = 1000; return e; };
  const cast = (ch) => { p.ink = p.inkMax; return g.cast(ch); };
  g.run.learned = Object.keys(R.CHARS);
  quiet(); let a = big('十', p.x + 5, p.y), b = big('十', p.x, p.y - 5), c = big('十', p.x + 3, p.y + 3); cast('十');
  ok('十: whole row and column, not the diagonal', a.hp < 1000 && b.hp < 1000 && c.hp === 1000);
  quiet(); a = big('十', p.x + 2.5, p.y); cast('大'); ok('大: ring hits and pushes', a.hp === 1000 - 32 && Math.hypot(a.kx, a.ky) > 5);
  quiet(); a = big('十', p.x + 4, p.y); cast('太'); ok('太: wider ring', a.hp === 1000 - 52);
  quiet(); cast('三'); ok('三: three shots', g.sp.filter(s => s.kind === 'shot').length === 3);
  quiet(); cast('土'); ok('土: a wall in front', g.sp.some(s => s.kind === 'wall'));
  quiet(); const x0 = p.x; cast('上'); await until(() => !p.leap, 1500); ok('上: leap 4.5 forward', Math.abs(p.x - x0 - 4.5) < 0.01, p.x - x0);
  quiet(); a = big('十', p.x + 1.6, p.y); cast('下'); ok('下: heavy smash in front, stuns', a.hp === 1000 - 45 && a.stunT > 0);
  quiet(); cast('卜'); ok('卜: enemy time slows', g.slowT > 0 && g.slowK === 0.4);
  quiet(); cast('川'); ok('川: a wide wave', g.sp.some(s => s.kind === 'shot' && s.look === 'water'));
  quiet(); cast('千'); ok('千: sixteen needles', g.sp.filter(s => s.kind === 'shot' && s.look === 'needle').length === 16);
  quiet(); a = big('十', p.x + 3, p.y); b = big('十', p.x - 6, p.y); cast('天'); ok('天: strikes the nearest in range only', a.hp === 1000 - 40 && b.hp === 1000 - 40);
  quiet(); a = big('一', p.x + 2, p.y); cast('木'); ok('木: roots nearby foes', a.rootT > 0);
  quiet(); cast('火'); ok('火: fire field', g.sp.some(s => s.kind === 'fire'));
  quiet(); a = big('人', p.x + 3, p.y); cast('文'); ok('文: the nearest 錯字 is written right and fights for you', a.ally && a.allyT > 0 && g.hostiles().indexOf(a) < 0);
  quiet(); a = big('丶', p.x + 2, p.y); cast('文'); ok('文 with no 錯字 nearby: dots and strokes are stunned', a.stunT > 0 && !a.ally);
  quiet(); cast('不'); ok('不: invulnerable', p.noT > 0 && g.hurt(30) === false);
  quiet(); a = big('人', p.x + 2, p.y); cast('王'); ok('王: fear and stun', a.fearT > 0 && a.stunT > 0);
  quiet(); const x1 = p.x; a = big('十', p.x + 2.5, p.y + 0.2); cast('牛'); await until(() => !p.rush, 1500); ok('牛: charge five and hit on the way', Math.abs(p.x - x1 - 5) < 0.01 && a.hp === 1000 - 30, [p.x - x1, 1000 - a.hp]);
  quiet(); a = big('十', p.x + 2, p.y + 0.3); b = big('十', p.x - 2, p.y); cast('斤'); ok('斤: cleaves in front only', a.hp === 1000 - 60 && b.hp === 1000);
  quiet(); p.hp = 50; cast('本'); ok('本: heals 30', p.hp === 80);
  quiet(); g.hz.push({ kind: 'pool', side: 'foe', x: 3, y: 3, r: 1.3, warn: 0, t: 0, life: 5, dmg: 2, tick: 0, hit: new Set() }); p.hp = 50; cast('平'); ok('平: wipes the enemy ink and heals 10', g.hz.length === 0 && p.hp === 60);
  quiet(); cast('玉'); ok('玉: a jade shield', p.jade === 40 && p.jadeT > 0);
  quiet(); cast('人'); const d = g.decoy(); a = big('丶', d.x + 3, d.y); a.hp = a.hpMax = 1000;
  ok('人: foes near the decoy chase it, not you', FOES.target(g, a).decoy === d);
  g.run.learned = ['十', '人', '大'];
  return T.checks.splice(0);
});

// ============ G. 敵 ============
await run('foes', async () => {
  const { g, R, ok, quiet, put, sleep, until } = T;
  const p = g.p;
  quiet(); g.run.page = 1;
  let e = put('一', p.x + 6, p.y); e.cd = 0; const y0 = e.y;
  await until(() => e.st === 'charge' || !e.live || p.hp < p.hpMax, 4000);
  ok('散筆 一 on your row winds up and charges along its line', e.st === 'charge' || p.hp < p.hpMax, e.st);
  ok('…without leaving its row', Math.abs(e.y - y0) < 0.6, e.y - y0);
  quiet(); g.run.page = 1;
  e = put('丨', p.x + 5, p.y + 4); e.cd = 0; await sleep(400);
  ok('散筆 丨 off your column does not charge yet', e.st !== 'charge' && e.st !== 'wind', e.st);
  // 合字
  quiet(); g.run.page = 1; let a = put('一', 4, 4), b = put('丨', 4.6, 4.2); a.stunT = b.stunT = 0; await sleep(1800);
  ok('no merging on page 線', !g.foes.some(f => f.t === '十'));
  quiet(); g.run.page = 2; a = put('一', 4, 4); b = put('丨', 4.6, 4.2);
  await until(() => g.foes.some(f => f.t === '十'), 4000);
  ok('page 合: 一 and 丨 merge into 十', g.foes.some(f => f.t === '十'));
  quiet(); g.run.page = 2; a = put('丿', 4, 10); b = put('乀', 4.6, 10.2);
  await until(() => a.merge, 3000); g.hitFoe(a, 1, {});
  ok('a hit breaks the merge', !a.merge && !b.merge);
  quiet(); g.run.page = 2; a = put('丿', 4, 10); b = put('乀', 4.6, 10.2);
  await until(() => g.foes.some(f => f.t === '人'), 4000); ok('丿 and 乀 merge into 人', g.foes.some(f => f.t === '人'));
  // 錯字的招
  quiet(); g.run.page = 3; e = put('十', p.x + 4.5, p.y + 0.1); e.cd = 0;
  await until(() => g.hz.some(h => h.kind === 'line'), 3000); ok('錯字 十 marks its row and column before striking', g.hz.filter(h => h.kind === 'line' && h.owner === e).length === 2);
  quiet(); e = put('大', p.x + 3, p.y); e.cd = 0;
  await until(() => g.hz.some(h => h.kind === 'ring'), 3000); ok('錯字 大 marks a ring', g.hz.some(h => h.kind === 'ring'));
  quiet(); e = put('人', p.x + 2.2, p.y); e.cd = 0;
  await until(() => e.st === 'lunge' || p.hp < p.hpMax, 3000); ok('錯字 人 lunges', e.st === 'lunge' || p.hp < p.hpMax, e.st);
  // 碰到就傷、墨點
  quiet(); e = put('丶', p.x + 0.3, p.y); await until(() => p.hp < p.hpMax, 2000); ok('a 墨點 touching you hurts', p.hp < p.hpMax);
  // 土牆擋散筆
  quiet(); g.run.page = 1; g.run.learned.push('土'); p.fx = 1; p.fy = 0; p.ink = 60; g.cast('土');
  e = put('一', p.x + 7, p.y); e.cd = 0; e.hp = e.hpMax = 1000;
  await until(() => e.stunT > 0 || p.hp < p.hpMax, 5000); ok('a 散筆 charging into 土 is stunned', e.stunT > 0 && p.hp === p.hpMax, [e.stunT, p.hp]);
  g.run.learned = ['十', '人', '大'];
  // 正字之後替人打
  quiet(); g.run.page = 3; const ally = put('人', p.x + 1, p.y); ally.ally = true; ally.allyT = 10; ally.cd = 0;
  const foe = put('丶', p.x + 2.4, p.y); foe.hp = foe.hpMax = 1000; foe.stunT = 100;
  await until(() => foe.hp < 1000, 4000); ok('an ally 人 attacks enemies', foe.hp < 1000);
  // 掉墨
  quiet(); p.ink = 10; e = put('丶', p.x + 1.5, p.y); g.hitFoe(e, 100, {});
  ok('a dead foe drops ink', g.drops.length > 0);
  await until(() => g.drops.length === 0, 3000); ok('ink drops are drawn to you and collected', p.ink >= 13 - 0.01, p.ink);
  return T.checks.splice(0);
});

// ============ H. 塗 ============
await run('boss', async () => {
  const { g, R, ok, quiet, put, sleep, until } = T;
  const p = g.p;
  quiet(); g.startPage(4); g.introT = 0.05;
  await until(() => g.boss && g.boss.spawnT <= 0, 4000);
  const B = g.boss;
  ok('page 5 brings 塗', !!B && B.t === '塗');
  await until(() => g.hz.length > 0 || g.foes.length > 1, 6000);
  ok('塗 attacks (墨池, 甩墨, 散筆 or 墨點)', g.hz.length > 0 || g.foes.length > 1);
  B.hp = B.hpMax * 0.45; B.sweepT = 0.1;
  await until(() => g.hz.some(h => h.kind === 'sweep'), 4000);
  const sw = g.hz.find(h => h.kind === 'sweep');
  ok('below half: 降維 sweep with a gap', !!sw && sw.gap[1] - sw.gap[0] > 3);
  // 缺口裡不傷，缺口外傷
  g.hz = []; p.hp = p.hpMax; p.ink = 0; p.iframe = 0;
  g.hz.push({ kind: 'sweep', side: 'foe', axis: 'h', pos: p.y - 1, speed: 6, gap: [p.x - 1.5, p.x + 1.5], dmg: 30, warn: 0, t: 0, hit: new Set() });
  await until(() => !g.hz.some(h => h.kind === 'sweep'), 4000); ok('standing in the gap: unharmed', p.hp === p.hpMax, p.hp);
  g.hz = []; p.hp = p.hpMax; p.flatT = 0;
  g.hz.push({ kind: 'sweep', side: 'foe', axis: 'h', pos: p.y - 1, speed: 6, gap: [0, 1], dmg: 30, warn: 0, t: 0, hit: new Set() });
  await until(() => p.hp < p.hpMax, 3000); ok('outside the gap: flattened', p.hp < p.hpMax && p.flatT > 0, p.hp);
  return T.checks.splice(0);
});
await page.evaluate(() => { const g = ZHAN.game, p = g.p; g.hz = []; p.flatT = 0; p.hp = p.hpMax; g.hz.push({ kind: 'sweep', side: 'foe', axis: 'h', pos: 4, speed: 0.1, gap: [9, 12.2], dmg: 30, warn: 0, t: 0, hit: new Set() }); g.hz.push({ kind: 'pool', side: 'foe', x: 6, y: 9, r: 1.3, warn: 0, t: 0, life: 5, dmg: 2, tick: 0, hit: new Set(), seed: 3 }); });
await page.waitForTimeout(300);
await page.screenshot({ path: out + '/04-boss.png' });
await run('boss-kill', async () => {
  const { g, ok, until } = T;
  g.hz = []; g.p.hp = g.p.hpMax;
  T.put('丶', 3, 3); g.hitFoe(g.boss, 1e7, {});
  ok('塗 dies and the dots and strokes on the page go with it', !g.boss && g.hostiles().length === 0);
  await until(() => g.state === 'win', 4000);
  ok('the last page cleared: 卷終', g.state === 'win');
  await until(() => !document.getElementById('win').classList.contains('hidden'), 3000);
  ok('卷終 panel shows', !document.getElementById('win').classList.contains('hidden'));
  ok('the save now points at the next 卷', (() => { const s = JSON.parse(localStorage.getItem('xieyi.zhan.run')); return s && s.loop === 1 && s.page === 0; })());
  return T.checks.splice(0);
});
await page.screenshot({ path: out + '/05-win.png' });
await page.click('#win-next');
merge(await page.evaluate(() => { const g = ZHAN.game; return [(g.state === 'play' && g.run.loop === 1 && g.run.page === 0 ? 'PASS ' : 'FAIL ') + '續卷: 卷二 starts with enemies stronger', (g.foeMul('hp') > 1.3 ? 'PASS ' : 'FAIL ') + '續卷 scales enemy 命 ' + g.foeMul('hp')]; }));

// ============ I. 翻頁與識字 ============
await page.evaluate(() => { localStorage.removeItem('xieyi.zhan.run'); ZHAN.game.newRun('normal'); });
await page.evaluate(HELPERS);
await run('pages', async () => {
  const { g, R, ok, sleep, until } = T;
  g.introT = 0.05;
  const killAll = () => { for (const e of g.foes.slice()) { e.spawnT = 0; g.hitFoe(e, 1e6, {}); } };
  for (let i = 0; i < 60 && g.state === 'play'; i++) { killAll(); await sleep(120); }
  ok('clearing every wave of page 1 ends in the 三選一', g.state === 'reward' && g.offers && g.offers.length === 3, g.state);
  ok('reward panel shows three cards', document.querySelectorAll('#reward-cards .card').length === 3);
  ok('first offers: two characters and one 悟', g.offers.filter(o => o.kind === 'char').length === 2 && g.offers.filter(o => o.kind === 'boon').length === 1, g.offers);
  ok('first-page offers are tier-1 characters', g.offers.filter(o => o.kind === 'char').every(o => R.CHARS[o.ch].tier === 1));
  const s1 = JSON.parse(localStorage.getItem('xieyi.zhan.run'));
  ok('closing during the 三選一 is remembered', s1.reward === true && s1.page === 0);
  return T.checks.splice(0);
});
await page.screenshot({ path: out + '/06-reward.png' });
await page.keyboard.press('Digit1');
await page.waitForTimeout(200);
merge(await page.evaluate(() => {
  const g = ZHAN.game, s = JSON.parse(localStorage.getItem('xieyi.zhan.run')), c = [];
  const ok = (n, v, i) => c.push((v ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? ' ' + JSON.stringify(i) : ''));
  ok('choosing with 1 goes to page 2', g.state === 'play' && g.run.page === 1);
  ok('the pick is kept (a fourth character or a 悟)', g.run.learned.length === 4 || Object.keys(g.run.boons).length === 1);
  ok('the save is at page 2', s.page === 1 && s.reward === false);
  return c;
}));

// ============ J. 暫停、字帖、筆陣圖、按鍵、滑鼠 ============
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
const t1 = await page.evaluate(() => ZHAN.game.t);
await page.waitForTimeout(400);
const t2 = await page.evaluate(() => ZHAN.game.t);
ok('Esc pauses: the clock stands still', t1 === t2 && await page.evaluate(() => ZHAN.game.paused));
await page.keyboard.press('Escape');
await page.waitForTimeout(150);
ok('Esc again resumes', !(await page.evaluate(() => ZHAN.game.paused)));
await page.keyboard.press('KeyB');
await page.waitForTimeout(150);
ok('B opens 字帖 with all 22 characters, the unknown ones faded', await page.evaluate(() => !document.getElementById('book').classList.contains('hidden') && document.querySelectorAll('#book-list .bk').length === 22 && document.querySelectorAll('#book-list .bk.unknown').length === 22 - ZHAN.game.run.learned.length));
await page.screenshot({ path: out + '/07-book.png' });
await page.keyboard.press('Escape');
await page.keyboard.press('KeyH');
await page.waitForTimeout(150);
ok('H opens 筆陣圖 with the five strokes', await page.evaluate(() => !document.getElementById('help').classList.contains('hidden') && document.querySelectorAll('#help-strokes li').length === 5));
await page.screenshot({ path: out + '/08-help.png' });
await page.keyboard.press('Escape');
await page.evaluate(() => { T.quiet(); });
await page.keyboard.down('KeyW'); await page.keyboard.press('KeyJ'); await page.keyboard.up('KeyW');
await page.waitForTimeout(80);
ok('W + J writes 豎', await page.evaluate(() => ZHAN.game.marks.length > 0 && ZHAN.game.marks[ZHAN.game.marks.length - 1].code === 'S'));
await page.waitForTimeout(250);
await page.keyboard.press('Digit3');
await page.waitForTimeout(80);
ok('3 writes 撇', await page.evaluate(() => ZHAN.game.marks[ZHAN.game.marks.length - 1].code === 'P'));
await page.waitForTimeout(250);
await page.mouse.move(400, 400); await page.mouse.down(); await page.mouse.move(470, 405); await page.mouse.move(540, 410); await page.mouse.up();
await page.waitForTimeout(80);
ok('dragging sideways on the paper writes 橫', await page.evaluate(() => ZHAN.game.marks[ZHAN.game.marks.length - 1].code === 'H'));
await page.waitForTimeout(250);
await page.mouse.click(600, 300);
await page.waitForTimeout(80);
ok('a click writes 點', await page.evaluate(() => ZHAN.game.marks[ZHAN.game.marks.length - 1].code === 'D'));

// ============ K. 存檔：重新整理後續卷 ============
const before = await page.evaluate(() => ({ page: ZHAN.game.run.page, learned: ZHAN.game.run.learned.join(''), boons: JSON.stringify(ZHAN.game.run.boons) }));
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.ZHAN, null, { timeout: 15000 });
ok('after a reload the start page offers 續卷', await page.evaluate(() => !document.getElementById('btn-cont').classList.contains('hidden') && /第二頁/.test(document.getElementById('cont-body').textContent)));
await page.click('#btn-cont');
await page.waitForTimeout(200);
const after = await page.evaluate(() => ({ page: ZHAN.game.run.page, learned: ZHAN.game.run.learned.join(''), boons: JSON.stringify(ZHAN.game.run.boons) }));
ok('續卷 restores the page, characters and 悟', JSON.stringify(before) === JSON.stringify(after), [before, after]);

// ============ L. 簡體（遊戲中） ============
await page.evaluate(() => { ZHAN.ui.setPause(true); });
await page.click('#pause-lang');
await page.waitForTimeout(200);
ok('simplified in play: the HUD seal and status convert', await page.evaluate(() => document.getElementById('seal').textContent === '升维之战' && /卷一/.test(document.getElementById('status').textContent) && /页/.test(document.getElementById('status').textContent)));
await page.screenshot({ path: out + '/09-hans-pause.png' });
await page.click('#pause-lang');
await page.click('#pause-resume');

// ============ M. 降維（死） ============
await page.evaluate(HELPERS);
await run('death', async () => {
  const { g, ok, until, quiet } = T;
  quiet(); g.p.ink = 0; g.hurt(1e6);
  ok('命 to zero: 降維', g.state === 'dead');
  await until(() => !document.getElementById('dead').classList.contains('hidden'), 3000);
  ok('降維 panel shows', !document.getElementById('dead').classList.contains('hidden'));
  ok('the run save is cleared, the best record kept', !localStorage.getItem('xieyi.zhan.run') && JSON.parse(localStorage.getItem('xieyi.zhan.best')).pages >= 2);
  return T.checks.splice(0);
});
await page.screenshot({ path: out + '/10-dead.png' });
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
ok('Enter on 降維 starts a new run', await page.evaluate(() => ZHAN.game.state === 'play' && ZHAN.game.run.page === 0 && ZHAN.game.run.learned.length === 3));

// ============ N. 一段真的打（不作弊）：一頁跑幾秒，看有沒有報錯 ============
await page.evaluate(() => { const g = ZHAN.game; g.introT = 0.05; });
for (let i = 0; i < 24; i++) {
  const k = ['KeyA', 'KeyD', 'KeyW', 'KeyS'][i % 4];
  await page.keyboard.down(k); await page.keyboard.press('KeyJ'); await page.waitForTimeout(160); await page.keyboard.up(k);
  if (i % 6 === 5) await page.keyboard.press('KeyK');
}
await page.screenshot({ path: out + '/11-fight.png' });
ok('a few seconds of real fighting: still playing or properly dead', await page.evaluate(() => ['play', 'dead', 'reward'].indexOf(ZHAN.game.state) >= 0));

// 窄螢幕
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.screenshot({ path: out + '/12-phone.png' });
ok('phone width: no horizontal page scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

ok('no page errors', errors.length === 0, errors.slice(0, 5));
await browser.close();
const fails = checks.filter(c => c.startsWith('FAIL'));
console.log(checks.join('\n'));
console.log('\n' + (checks.length - fails.length) + ' / ' + checks.length + ' passed');
if (errors.length) console.log(errors.join('\n'));
process.exit(fails.length ? 1 : 0);
