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
ctx.window = ctx;
for (const f of ['src/util.js', 'src/rules.js', 'src/prologue.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const R = ctx.R, PRO = ctx.PROLOGUE;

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
  if (S.chars4.includes(ch)) u.push('三維浮字'); if (S.chars5.includes(ch)) u.push('三維射墨・字盾');
  if (S.chars4x.includes(ch)) u.push('三維浮字（十三筆）'); if (S.chars5x.includes(ch)) u.push('三維射墨・字盾（十三筆）');
  if (PRO.STEPS.some(st => st.ch === ch)) u.push('序章');
  return u.join('、') || '—';
};

const tables = {
  strokes: table(['鍵', '代號', '名', '英', '長（格）', '傷', '性質', '出處'],
    R.STROKE_ALL.map(k => { const s = R.STROKES[k]; return [s.key, k, s.name, s.en, s.dot ? '面前 ' + s.reach + '、半徑 ' + s.r : String(s.len), String(s.dmg), s.trait, s.lore]; })),
  seq: table(['字', '筆數', '筆順（鍵）', '用在', '英文版：拼音 · 字義', '日文版：読み · 意味'],
    Object.keys(R.SEQ).map(ch => [ch, String(R.SEQ[ch].length), seqCell(R.SEQ[ch]), uses(ch), R.meanText(ch), R.MEAN_JA[ch][0] + ' · ' + R.MEAN_JA[ch][1]])),
  strokes_en: table(['鍵', '名', '英文名（十筆列上）', '拼音', '怎麼寫', '性質', '出處'],
    R.STROKE_ALL.map(k => { const s = R.STROKES[k]; return [s.key, s.name, s.en + '（' + s.short + '）', s.pinyin, s.how, s.traitEn, s.loreEn]; })),
  strokes_ja: table(['鍵', '名', '日文名（十筆列上）', '怎麼寫', '性質', '出處'],
    R.STROKE_ALL.map(k => { const s = R.STROKES[k]; return [s.key, s.name, s.ja + '（' + s.shortJa + '）', s.howJa, s.traitJa, s.loreJa]; })),
  try_ja: table(['步', '字', '読み · 意味', '筆順（鍵）', '日本的筆順', '說明（日文）'],
    PRO.STEPS_JA.map((st, i) => [st, i]).filter(([st]) => st.kind === 'try').map(([st, i]) => [String(i + 1), st.ch, R.MEAN_JA[st.ch][0] + ' · ' + R.MEAN_JA[st.ch][1], R.seqKeys(R.SEQ[st.ch]), /日本の筆順と同じ/.test(st.ja) ? '相同' : '**不同**', st.ja])),
  try_en: table(['步', '字', '拼音 · 字義', '筆順（鍵）', '說明（英文）'],
    PRO.STEPS_EN.map((st, i) => [st, i]).filter(([st]) => st.kind === 'try').map(([st, i]) => [String(i + 1), st.ch, R.meanText(st.ch), R.seqKeys(R.SEQ[st.ch]), st.en])),
  line: table(['段', '陣', '敵（字）', '數', '從哪邊來', '每隔（息）', '快（格／息）'],
    R.LINE.arcs.reduce((a, arc, j) => a.concat(arc.waves.map((w, i) => [i ? '' : (j + 1) + ' · ' + arc.name + '（' + arc.en + '，捲到 ' + arc.deg + '°）', String(i + 1), w.chars.split('').join(' '), String(w.n), w.sides === 'R' ? '右' : '左右', String(w.every), w.spd.join('–')])), [])),
  hyper: table(['段', '名', '陣（浮字／射墨／墨點）'],
    R.HYPER.levels.map((l, i) => [String(i + 1), l.name + '（' + l.en + '）', l.waves.map(w => w.boss ? '塗' : (w.float || 0) + '／' + (w.shoot || 0) + '／' + (w.dots || 0)).join('　')])),
  chars: table(['字', '筆順（鍵）', '筆', '耗墨', '等', '招', '說明'],
    Object.keys(R.CHARS).sort((a, b) => R.CHARS[a].tier - R.CHARS[b].tier || R.SEQ[a].length - R.SEQ[b].length)
      .map(ch => { const c = R.CHARS[ch]; return [ch + (R.START_CHARS.includes(ch) ? '（起手）' : ''), seqCell(R.SEQ[ch]), String(R.SEQ[ch].length), String(R.cost(R.SEQ[ch])), String(c.tier), '`' + c.fx + '`', c.desc]; })),
  foes: table(['字', '名', '維', '命', '快', '半徑', '碰傷', '招傷', '掉墨'],
    Object.keys(R.FOES).map(t => { const d = R.FOES[t]; return [t, d.name, String(d.dim), String(d.hp), String(d.spd), String(d.r), String(d.touch || '—'), String(d.dmg || '—'), String(d.ink)]; })),
  merge: table(['兩個敵', '合成'], Object.keys(R.MERGE).map(k => [k.split('').join(' ＋ '), R.MERGE[k]])),
  pages: table(['關', '名', '紙', '陣（每陣的敵）'],
    R.PAGES.map((p, i) => [String(i + 1), p.name + '（' + p.en + '）', p.mirror ? '背面：敵左右相反' : p.mobius ? '莫比烏斯環：一圈 ' + R.MOBIUS.L + ' 格' : '正面', p.waves.map(counts).join('　／　')])),
  cells: table(['胞', '卦', '在超正方體', '變化', '參數', '陣（浮字／射墨／墨點）'],
    R.SPACE.CELLS.map((c, i) => [String(i + 1), c.name + ' · ' + c.nat, (c.cell[1] > 0 ? '+' : '−') + c.cell[0], c.twist || '—',
      c.thunder ? '每 ' + c.thunder.every + ' 息一雷，半徑 ' + c.thunder.r + '，傷 ' + c.thunder.dmg : c.fog ? '看得清 ' + c.fog + ' 格，走 ×' + c.slow : c.walls ? c.walls.map(w => 'z=' + w.z + ' 洞 ' + w.hole.join(',')).join('；') : c.wind ? '風 ' + c.wind.spd + ' 格／息，' + c.wind.every + ' 息一變' : c.fire ? '每 ' + c.fire.every + ' 息燒 ' + c.fire.len + ' 格深，每息 ' + c.fire.dps : c.twist === 'mirror' ? '字與筆左右相反' : c.boss ? '塗 ' + R.SPACE.boss.hp + ' 命、' + R.SPACE.boss.shields + ' 面字盾' : '—',
      c.waves.map(w => w.boss ? '塗' : (w.float || 0) + '／' + (w.shoot || 0) + '／' + (w.dots || 0)).join('　')])),
  spacefoes: table(['敵', '常數'],
    ['float', 'shoot', 'dot', 'boss'].map(k => [k, Object.keys(R.SPACE[k]).filter(f => typeof R.SPACE[k][f] !== 'string').map(f => '`' + f + '` ' + R.SPACE[k][f]).join('、')])),
  ach: table(['成就', '英', '怎麼得', '英文說明'], R.ACH_ORDER.map(n => [n, R.ACH[n].en, R.ACH[n].desc, R.ACH[n].descEn])),
  prologue: table(['步', '教什麼', '要按'], PRO.STEPS.map((st, i) => [String(i + 1),
    st.kind === 'intro' ? '零維：一個點' : st.kind === 'stroke' ? '十筆：' + R.STROKES[st.code].name + '（例：' + st.ex.split('').join(' ') + '）' : st.kind === 'variant' ? '變體：' + st.title + '（' + st.items.map(it => it[0] + '・' + it[2]).join('、') + '）' : st.kind === 'rule' ? '筆順：' + st.rule + '（' + st.ch + '）' : st.kind === 'one' ? '出零維：補上「九九歸一」的「一」，點拉成線' : '合字：' + st.ch,
    st.wait === 'next' ? 'Enter' : st.wait === 'key' ? R.STROKES[st.code].key : R.seqKeys(R.SEQ[st.ch])])),
  boons: table(['悟', '英', '最多', '效果'], Object.keys(R.BOONS).map(n => [n, R.BOONS[n].en, String(R.BOONS[n].max), R.BOONS[n].desc])),
  diff: table(['難度', '敵命', '敵傷', '敵數', '敵快', '墨回', '回命', '字帖的條', '傷害壓力', '難度指數'], Object.keys(R.DIFF).map(k => { const d = R.DIFF[k]; return [d.name, '×' + d.foeHp, '×' + d.foeDmg, '×' + d.count, '×' + d.spd, '×' + d.inkRegen, '×' + d.heal, d.cd + ' 息', R.pressure(d).toFixed(3), String(R.diffIndex(k))]; })),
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
