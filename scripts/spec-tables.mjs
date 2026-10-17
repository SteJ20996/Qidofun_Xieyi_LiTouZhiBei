// 從規則表（src/rules.js）產生規格書的資料表，寫進 docs/SPEC.md 裡 <!-- tables:名 --> 與 <!-- /tables:名 --> 之間。
// 動到 src/rules.js 就跑一次：`node scripts/spec-tables.mjs`
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['src/util.js', 'src/rules.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const R = ctx.R;

const row = (cells) => '| ' + cells.join(' | ') + ' |';
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
const seqCell = (seq) => R.seqKeys(seq) + '（' + R.seqNames(seq) + '）';
const counts = (o) => Object.keys(o).map(t => t + '×' + o[t]).join(' ');
// 字典裡每個字用在哪裡
const uses = (ch) => {
  const u = [];
  if (R.LINE.waves.some(w => w.chars.includes(ch))) u.push('一維');
  if (R.CHARS[ch]) u.push('二維招');
  if (R.FOES[ch] && R.FOES[ch].dim === 2) u.push('二維錯字');
  const S = R.SPACE;
  if (S.waves.some(w => (w.chars || '').includes(ch) || (w.shootChars || '').includes(ch)) || S.boss.shieldChars.includes(ch)) u.push('三維');
  return u.join('、') || '—';
};

const tables = {
  strokes: table(['鍵', '代號', '名', '英', '長（格）', '傷', '性質', '出處'],
    R.STROKE_ORDER.map(k => { const s = R.STROKES[k]; return [s.key, k, s.name, s.en, s.dot ? '面前 ' + s.reach + '、半徑 ' + s.r : String(s.len), String(s.dmg), s.trait, s.lore]; })),
  seq: table(['字', '筆數', '筆順（鍵）', '用在'],
    Object.keys(R.SEQ).map(ch => [ch, String(R.SEQ[ch].length), seqCell(R.SEQ[ch]), uses(ch)])),
  line: table(['陣', '敵（字）', '數', '從哪邊來', '每隔（息）', '快（格／息）'],
    R.LINE.waves.map((w, i) => [String(i + 1), w.chars.split('').join(' '), String(w.n), w.sides === 'R' ? '右' : '左右', String(w.every), w.spd.join('–')])),
  chars: table(['字', '筆順（鍵）', '筆', '耗墨', '等', '招', '說明'],
    Object.keys(R.CHARS).sort((a, b) => R.CHARS[a].tier - R.CHARS[b].tier || R.SEQ[a].length - R.SEQ[b].length)
      .map(ch => { const c = R.CHARS[ch]; return [ch + (R.START_CHARS.includes(ch) ? '（起手）' : ''), seqCell(R.SEQ[ch]), String(R.SEQ[ch].length), String(R.cost(R.SEQ[ch])), String(c.tier), '`' + c.fx + '`', c.desc]; })),
  foes: table(['字', '名', '維', '命', '快', '半徑', '碰傷', '招傷', '掉墨'],
    Object.keys(R.FOES).map(t => { const d = R.FOES[t]; return [t, d.name, String(d.dim), String(d.hp), String(d.spd), String(d.r), String(d.touch || '—'), String(d.dmg || '—'), String(d.ink)]; })),
  merge: table(['兩個敵', '合成'], Object.keys(R.MERGE).map(k => [k.split('').join(' ＋ '), R.MERGE[k]])),
  pages: table(['頁', '名', '陣（每陣的敵）'],
    R.PAGES.map((p, i) => [String(i + 1), p.name, p.waves.map(counts).join('　／　')])),
  space: table(['陣', '浮字', '射墨的字', '墨點', '字從哪裡挑'],
    R.SPACE.waves.map((w, i) => w.boss
      ? [String(i + 1), '塗（' + R.SPACE.boss.shields + ' 面字盾）', '—', '—', '盾：' + R.SPACE.boss.shieldChars.split('').join(' ')]
      : [String(i + 1), String(w.float || 0), String(w.shoot || 0), String(w.dots || 0), '浮：' + w.chars.split('').join(' ') + (w.shootChars ? '；射：' + w.shootChars.split('').join(' ') : '')])),
  spacefoes: table(['敵', '常數'],
    ['float', 'shoot', 'dot', 'boss'].map(k => [k, Object.keys(R.SPACE[k]).filter(f => typeof R.SPACE[k][f] !== 'string').map(f => '`' + f + '` ' + R.SPACE[k][f]).join('、')])),
  boons: table(['悟', '最多', '效果'], Object.keys(R.BOONS).map(n => [n, String(R.BOONS[n].max), R.BOONS[n].desc])),
  diff: table(['難度', '敵命', '敵傷', '敵數', '墨回', '一維的敵快', '寫完一頁回命'], Object.keys(R.DIFF).map(k => { const d = R.DIFF[k]; return [d.name, '×' + d.foeHp, '×' + d.foeDmg, '×' + d.count, '×' + d.inkRegen, '×' + d.line, '×' + d.heal]; })),
  player: table(['常數', '值'], Object.keys(R.P).map(k => ['`' + k + '`', String(R.P[k])])),
};

const file = path.join(root, 'docs/SPEC.md');
let md = fs.readFileSync(file, 'utf8');
for (const [name, t] of Object.entries(tables)) {
  const re = new RegExp('<!-- tables:' + name + ' -->[\\s\\S]*?<!-- /tables:' + name + ' -->');
  if (!re.test(md)) { console.error('SPEC.md 少了標記 tables:' + name); process.exitCode = 1; continue; }
  md = md.replace(re, '<!-- tables:' + name + ' -->\n' + t + '\n<!-- /tables:' + name + ' -->');
}
fs.writeFileSync(file, md);
