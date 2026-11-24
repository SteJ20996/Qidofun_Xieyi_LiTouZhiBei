// 序章與習字米字格的字形（v0.13.2；使用者：網站的試寫換成網路上優秀的字形之後，「要換」——遊戲也換）：
// 從 AnimCJK（https://github.com/parsimonhi/animCJK）抽出遊戲寫得出的字，換到米字格的座標，寫成 src/kai.js（window.KAI）。
// AnimCJK 的 graphicsZhHant.txt 是台灣用字（字形與筆順照教育部《常用國字標準字體筆順學習網》整理），
// 衍生自文鼎 AR PL KaitiM Big5／GB 楷書與 Make Me a Hanzi，每個字一筆一個輪廓（strokes）與一條中線（medians），授權是 Arphic Public License：
// 全文 ARPHICPL.TXT 原樣附在庫的根目錄、單檔裡原樣內嵌（scripts/build-single.py），改過的檔（src/kai.js）檔頭要寫明怎麼改、哪天改。
// 台灣那一份沒有的字從簡體那一份 graphicsZhHans.txt 拿（乀允幻幼：這幾個字兩岸字形、筆順一樣，遊戲收字時就核過）。
// 用法：先下載兩個檔（不放進庫裡，五百多萬位元組）
//   curl -O https://raw.githubusercontent.com/parsimonhi/animCJK/master/graphicsZhHant.txt
//   curl -O https://raw.githubusercontent.com/parsimonhi/animCJK/master/graphicsZhHans.txt
// 再 node scripts/kai-glyphs.mjs graphicsZhHant.txt graphicsZhHans.txt；加字（R.WRITABLE、PROLOGUE.GLYPHS）後重跑。
// 筆數要跟 R.SEQ 一樣，不一樣就停下來（筆順核對的方法見規格書 §2.3、§2.33）。
import fs from 'node:fs';
import vm from 'node:vm';

const [hantFile, hansFile] = process.argv.slice(2);
if (!hantFile || !hansFile) { console.error('用法：node scripts/kai-glyphs.mjs graphicsZhHant.txt graphicsZhHans.txt'); process.exit(1); }
const ctx = { console, Math, JSON, Map, Set, Array, Object, String, Number };
ctx.window = ctx; ctx.document = { addEventListener() {}, documentElement: { classList: { toggle() {}, add() {}, remove() {} } } };
ctx.EN = { tr: (a) => a, on: false, ja: false };
vm.createContext(ctx);
for (const f of ['util.js', 'rules.js', 'brush.js', 'prologue.js']) vm.runInContext(fs.readFileSync('src/' + f, 'utf8'), ctx, { filename: f });
const { R, PROLOGUE } = ctx;

const read = (f) => { const m = new Map(); for (const line of fs.readFileSync(f, 'utf8').split('\n')) { if (!line.trim()) continue; const o = JSON.parse(line); m.set(o.character, o); } return m; };
const hant = read(hantFile), hans = read(hansFile);
const DATE = '2026-11-24';   // 2026-11-21 第一版；11-24 多收序章變體的例字   // 改了下面的換算就改這一天（授權要寫明哪天改的）
// 1024 見方、y 朝上、基線 900 → 米字格 0–1000、y 朝下（畫的時候再縮成 0–100）
const pt = (x, y) => Math.round(x * 1000 / 1024) + ',' + Math.round((900 - y) * 1000 / 1024);
const path = (d) => d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => pt(+x, +y));
// 序章「同一筆，不同樣子」的例字（v0.13.4：三、中、上、人、千、川、主、不、林、大、是、土、地）只拿來看，有的不在字表裡（林、是、地、不）：
// 這些沒有 R.SEQ 可對，改查那一步指定的第幾筆在不在
const SHOW = new Map();
for (const st of PROLOGUE.STEPS) if (st.kind === 'variant') for (const it of st.items) SHOW.set(it[2], Math.max(SHOW.get(it[2]) || 0, it[4]));
const want = [...new Set([...Object.keys(PROLOGUE.GLYPHS), ...R.WRITABLE, ...SHOW.keys()])];
const out = {}, fromHans = [], missing = [];
for (const ch of want) {
  const g = hant.get(ch) || hans.get(ch); if (!g) { missing.push(ch); continue; }
  if (R.SEQ[ch]) { if (g.strokes.length !== R.SEQ[ch].length || g.medians.length !== R.SEQ[ch].length) throw new Error('AnimCJK 筆數跟筆順不合：' + ch + ' ' + g.strokes.length + '／' + R.SEQ[ch].length); }
  else if (!(SHOW.get(ch) < g.strokes.length)) throw new Error('序章的例字沒有第 ' + (SHOW.get(ch) + 1) + ' 筆：' + ch);
  if (!hant.has(ch)) fromHans.push(ch);
  out[ch] = { d: g.strokes.map(path), m: g.medians.map(M => M.map(([x, y]) => pt(x, y)).join(' ')) };
}
const NOTICE = [
  'Grid glyphs for the prologue and practice of 力透紙背 (Through the Page): one outline (d) and one median (m) per stroke, in a 1000 x 1000 box, y down.',
  'Source: AnimCJK, https://github.com/parsimonhi/animCJK - graphicsZhHant.txt (Taiwan forms); graphicsZhHans.txt for characters it lacks (' + (fromHans.join('') || 'none') + '),',
  'which is derived from the fonts "AR PL KaitiM Big5" and "AR PL KaitiM GB" (Copyright (C) 1999 Arphic Technology Co., Ltd.) and from Make Me a Hanzi.',
  'This file is a modified copy of that data and is licensed under the ARPHIC PUBLIC LICENSE; the license text is ARPHICPL.TXT at the root of this repository',
  '(also embedded verbatim in the single-file build, and shown in the game: Practice > Arphic Public License).',
  'You may copy, modify and redistribute this file under that license. It comes with NO WARRANTY.',
  'Changed on ' + DATE + ' by scripts/kai-glyphs.mjs: kept only the ' + Object.keys(out).length + ' characters the game can write or shows as examples;',
  'moved every point from the 1024 y-up box to this box (x\' = round(x * 1000 / 1024), y\' = round((900 - y) * 1000 / 1024));',
  'wrote each median as a list of "x,y" points. No outline or median was otherwise edited.',
];
const js = NOTICE.map(l => '// ' + l).join('\n') + '\n// 由 scripts/kai-glyphs.mjs 產生，不要手改\nwindow.KAI = ' + JSON.stringify(out) + ';\n';
fs.writeFileSync('src/kai.js', js);
console.log('src/kai.js', Object.keys(out).length, 'chars', (js.length / 1024).toFixed(1) + ' KB', 'from zhHans:', fromHans.join('') || '-', missing.length ? 'missing: ' + missing.join('') : '');
