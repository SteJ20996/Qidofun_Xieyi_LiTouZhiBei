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
const tables = {
  strokes: table(['鍵', '筆', '名', '長（格）', '傷', '性質', '筆陣圖'],
    R.STROKE_ORDER.map((k, i) => { const s = R.STROKES[k]; return [String(i + 1), s.ch, s.name, s.len ? String(s.len) : '面前 ' + s.reach + '、半徑 ' + s.r, String(s.dmg), s.trait, s.lore]; })),
  chars: table(['字', '筆順', '筆', '耗墨', '等', '招', '說明'],
    Object.keys(R.CHARS).sort((a, b) => R.CHARS[a].tier - R.CHARS[b].tier || R.CHARS[a].seq.length - R.CHARS[b].seq.length)
      .map(ch => { const c = R.CHARS[ch]; return [ch + (R.START_CHARS.includes(ch) ? '（起手）' : ''), R.seqText(c.seq) + '（' + R.seqNames(c.seq) + '）', String(c.seq.length), String(R.cost(c.seq)), String(c.tier), '`' + c.fx + '`', c.desc]; })),
  foes: table(['字', '名', '維', '命', '快', '半徑', '碰傷', '招傷', '掉墨', '維進度'],
    Object.keys(R.FOES).map(t => { const d = R.FOES[t]; return [t, d.name, String(d.dim), String(d.hp), String(d.spd), String(d.r), String(d.touch || '—'), String(d.dmg || '—'), String(d.ink), String(d.wei)]; })),
  merge: table(['兩個敵', '合成'], Object.keys(R.MERGE).map(k => [k.split('').join(' ＋ '), R.MERGE[k]])),
  pages: table(['頁', '名', '陣（每陣的敵）'],
    R.PAGES.map((p, i) => [String(i + 1), p.name, p.waves.map(w => Object.keys(w).map(t => t + '×' + w[t]).join(' ')).join('　／　')])),
  boons: table(['悟', '最多', '效果'], Object.keys(R.BOONS).map(n => [n, String(R.BOONS[n].max), R.BOONS[n].desc])),
  diff: table(['難度', '敵命', '敵傷', '敵數', '墨回'], Object.keys(R.DIFF).map(k => { const d = R.DIFF[k]; return [d.name, '×' + d.foeHp, '×' + d.foeDmg, '×' + d.count, '×' + d.inkRegen]; })),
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
console.log('docs/SPEC.md：重產了 ' + Object.keys(tables).join('、'));
