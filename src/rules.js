// rules.js —— 規則表：紙、五筆、字（成字的招）、敵、合字、頁、悟、難度
// 筆順一律照教育部《常用國字標準字體筆順》（台灣）；本作只有五筆（橫豎撇捺點），沒有折與鉤，
// 所以只收不帶折鉤、而且筆順彼此不重複的字（見 docs/SPEC.md §3）。
(function () {
  'use strict';
  const R = {};
  const S2 = Math.SQRT1_2;

  R.VERSION = '0.1';
  R.W = 24; R.H = 14;   // 一張紙：寬 24 格、高 14 格

  // ---------- 五筆 ----------
  // 代號：H 橫、S 豎、P 撇、N 捺、D 點。u 是運筆的方向（橫由左而右、豎由上而下、撇由右上往左下、捺由左上往右下），
  // 筆畫以「人」為中點、沿 u 擺開；點是落在面前的一記。lore 取自衛夫人《筆陣圖》，trait 是這一筆在本作的性質。
  R.STROKES = {
    H: { ch: '一', name: '橫', u: [1, 0], len: 3.8, dmg: 10, lore: '如千里陣雲，隱隱然其實有形', trait: '長：五筆裡伸得最遠' },
    S: { ch: '丨', name: '豎', u: [0, 1], len: 3.0, dmg: 10, slow: 1.2, lore: '如萬歲枯藤', trait: '纏：中者一息二慢四成' },
    P: { ch: '丿', name: '撇', u: [-S2, S2], len: 3.0, dmg: 10, big: 1.5, lore: '如陸斷犀象', trait: '斷：打成字的敵與塗傷一倍半' },
    N: { ch: '乀', name: '捺', u: [S2, S2], len: 3.0, dmg: 10, push: 1.4, lore: '如崩浪雷奔', trait: '推：中者退一格半' },
    D: { ch: '丶', name: '點', reach: 1.05, r: 0.72, dmg: 16, stagger: 0.5, lore: '如高峰墜石，磕磕然實如崩也', trait: '重：傷最重，打斷蓄勢' },
  };
  R.STROKE_ORDER = ['H', 'S', 'P', 'D', 'N'];   // 數字鍵 1–5（前四個照手機筆畫輸入法：1 橫 2 豎 3 撇 4 點；5 是捺）
  R.STROKE_W = 0.8;   // 筆的粗細（判定用的寬）

  // ---------- 字 ----------
  // seq：筆順（上面的代號）；tier：一、二、三等（大略照筆畫數，識字時早出現的多是一等）；
  // fx：招式（game.js 的 FX 表）；其餘是那一招的數值。desc 給字帖與識字卡。
  R.CHARS = {
    '十': { seq: 'HS', tier: 1, fx: 'cross', dmg: 26, len: 7, desc: '橫豎兩道長墨，貫穿你所在的這一行與這一列' },
    '人': { seq: 'PN', tier: 1, fx: 'decoy', hp: 40, t: 4, dmg: 20, r: 1.6, desc: '留下一個墨寫的「人」引開敵，四息後或被打散時炸開' },
    '大': { seq: 'HPN', tier: 1, fx: 'ring', r: 3.2, dmg: 32, push: 1.6, desc: '以你為中心盪開一圈墨，推開身旁的敵' },
    '三': { seq: 'HHH', tier: 1, fx: 'waves', dmg: 22, speed: 12, range: 9, desc: '三道橫墨朝面前飛出，穿透一路上的敵' },
    '土': { seq: 'HSH', tier: 1, fx: 'wall', len: 4, t: 8, dmg: 10, desc: '面前築一道土牆八息，擋敵、擋墨；衝撞上來的筆暈一息半' },
    '上': { seq: 'SHH', tier: 1, fx: 'leap', dist: 4.5, dmg: 18, r: 1.3, desc: '朝面前一躍四格半，空中不受傷，落地震傷身旁的敵' },
    '下': { seq: 'HSD', tier: 1, fx: 'smash', reach: 1.6, r: 1.5, dmg: 45, stun: 1, desc: '面前重重一擊，傷重、暈一息' },
    '卜': { seq: 'SD', tier: 1, fx: 'slowtime', t: 2.5, k: 0.4, desc: '灼骨問天：兩息半內敵只剩四成快' },
    '川': { seq: 'PSS', tier: 1, fx: 'surge', dmg: 16, speed: 9, range: 8, push: 3.5, desc: '面前湧出一道寬水，把敵沖退三格半' },
    '千': { seq: 'PHS', tier: 1, fx: 'needles', n: 16, dmg: 12, speed: 13, range: 7, desc: '十六根墨針向四面八方射出' },
    '太': { seq: 'HPND', tier: 2, fx: 'ring', r: 4.6, dmg: 52, push: 2.2, desc: '大上加一點：更大更重的一圈墨' },
    '天': { seq: 'HHPN', tier: 2, fx: 'bolt', n: 4, dmg: 40, range: 9, desc: '天降四道直墨，打最近的四個敵' },
    '木': { seq: 'HSPN', tier: 2, fx: 'root', r: 3.2, dmg: 12, t: 2.5, desc: '紮根：身旁三格的敵定住兩息半' },
    '火': { seq: 'DPPN', tier: 2, fx: 'fire', r: 2.4, dps: 14, t: 4, desc: '腳下燒起一片火，四息，每息傷十四' },
    '文': { seq: 'DHPN', tier: 2, fx: 'convert', range: 7, t: 10, r: 3.5, stun: 2, desc: '正字：把最近的錯字寫正，替你打十息；身旁沒有錯字就讓近身的筆與點愣兩息' },
    '不': { seq: 'HPSD', tier: 2, fx: 'negate', t: 2.5, desc: '兩息半內什麼都傷不了你，碰到你的墨一律抹掉' },
    '王': { seq: 'HHSH', tier: 2, fx: 'fear', r: 5, dmg: 10, t: 3, stun: 1.5, desc: '王威：五格內的敵掉頭逃三息，成字的敵另暈一息半' },
    '牛': { seq: 'PHHS', tier: 2, fx: 'charge', dist: 5, dmg: 30, desc: '朝面前衝五格，不受傷，撞飛一路上的敵' },
    '斤': { seq: 'PPHS', tier: 2, fx: 'cleave', range: 2.8, half: 55, dmg: 60, desc: '斧斤：面前一大片劈下去，傷六十' },
    '本': { seq: 'HSPNH', tier: 3, fx: 'heal', n: 30, desc: '歸本：命回三十' },
    '平': { seq: 'HDPHS', tier: 3, fx: 'calm', n: 10, desc: '平定：抹掉紙上所有敵的墨（蓄勢、墨池、飛墨），命回十' },
    '玉': { seq: 'HHSHD', tier: 3, fx: 'jade', n: 40, t: 8, desc: '王上加一點：一層四十的玉甲，八息，先於墨甲受傷' },
  };
  R.START_CHARS = ['十', '人', '大'];

  // ---------- 敵 ----------
  // dim：維數（0 點、1 筆、2 字、3 塗）。hp、spd（格／息）、r（半徑）、touch（碰到的傷）、dmg（招的傷）、ink（死後掉的墨）、wei（升維的進度）
  R.FOES = {
    '丶': { dim: 0, name: '墨點', hp: 14, spd: 3.0, r: 0.3, touch: 6, ink: 3, wei: 1 },
    '一': { dim: 1, name: '散筆', axis: 'H', hp: 36, spd: 1.3, r: 0.45, dmg: 14, charge: 11, ink: 5, wei: 2 },
    '丨': { dim: 1, name: '散筆', axis: 'S', hp: 36, spd: 1.3, r: 0.45, dmg: 14, charge: 11, ink: 5, wei: 2 },
    '丿': { dim: 1, name: '散筆', axis: 'P', hp: 36, spd: 1.3, r: 0.45, dmg: 14, charge: 11, ink: 5, wei: 2 },
    '乀': { dim: 1, name: '散筆', axis: 'N', hp: 36, spd: 1.3, r: 0.45, dmg: 14, charge: 11, ink: 5, wei: 2 },
    '十': { dim: 2, name: '錯字', hp: 110, spd: 1.1, r: 0.62, touch: 6, dmg: 14, cd: 2.8, ink: 10, wei: 5, act: 'cross' },
    '人': { dim: 2, name: '錯字', hp: 80, spd: 3.3, r: 0.56, touch: 6, dmg: 13, cd: 1.3, ink: 9, wei: 5, act: 'lunge' },
    '大': { dim: 2, name: '錯字', hp: 180, spd: 1.4, r: 0.72, touch: 8, dmg: 16, cd: 3.4, ink: 14, wei: 7, act: 'ring' },
    '塗': { dim: 3, name: '塗', hp: 1800, spd: 0.8, r: 1.5, touch: 10, ink: 0, wei: 0, act: 'boss' },
  };
  // 兩個敵碰在一起、湊得成字就合（敵的升維）：鍵是兩個字照 Unicode 排好接起來
  R.MERGE = { '一丨': '十', '丿乀': '人', '一人': '大' };
  R.mergeKey = (a, b) => (a < b ? a + b : b + a);
  R.MERGE_R = 1.0;      // 兩個敵中心相距這麼近就開始合
  R.MERGE_T = 1.4;      // 合要這麼多息；途中被打一下就散
  R.MERGE_CAP = 2;      // 同時最多兩對在合

  // ---------- 卷與頁 ----------
  // 一卷五頁；每頁幾陣，一陣清到剩兩個（或過了廿五息）就來下一陣。最後一頁是塗。
  R.PAGES = [
    { name: '點', lore: '先是墨點：塗灑下來的，不成筆，也不成字。', waves: [{ '丶': 8 }, { '丶': 10 }, { '丶': 12 }, { '丶': 14 }] },
    { name: '線', lore: '散筆只會沿著自己那一條線衝：別站在它的線上。', waves: [{ '丶': 6, '一': 2 }, { '丶': 6, '丨': 2, '一': 1 }, { '丶': 8, '丿': 1, '乀': 1, '一': 1, '丨': 1 }, { '丶': 8, '一': 2, '丨': 2 }] },
    { name: '合', lore: '筆與筆碰在一起，會合成錯字：在它們合起來之前打散。', waves: [{ '一': 2, '丨': 2, '丶': 6 }, { '丿': 2, '乀': 2, '丶': 6 }, { '一': 2, '丨': 2, '丿': 1, '乀': 1, '丶': 8 }, { '一': 2, '丨': 1, '丿': 2, '乀': 2, '丶': 8 }] },
    { name: '字', lore: '錯字有了結構，就有了謀略。', waves: [{ '十': 1, '丶': 8, '一': 1 }, { '人': 2, '丿': 1, '乀': 1, '丶': 8 }, { '大': 1, '人': 1, '十': 1, '丶': 10 }, { '十': 2, '人': 2, '一': 1, '丨': 1, '丶': 10 }] },
    { name: '塗', lore: '一團不成字的墨。它要把紙上的一切抹回筆畫與墨點。', boss: '塗', waves: [{ '塗': 1 }] },
  ];
  R.WAVE_LEFT = 3;      // 剩這麼多個敵就來下一陣
  R.WAVE_MAX_T = 25;    // 一陣最多等這麼久
  R.LOOP = { hp: 0.35, dmg: 0.2, count: 0.25 };   // 續卷：每多一卷，敵的命、傷、數目各加這麼多

  // ---------- 悟（識字以外的獎賞） ----------
  R.BOONS = {
    '筆力': { max: 5, desc: '五筆的傷害 +20%' },
    '墨池': { max: 4, desc: '墨的上限 +20' },
    '研墨': { max: 3, desc: '墨回得快三成' },
    '心正': { max: 2, desc: '心正則筆正：提筆前的空檔寬 0.15 息，成字每筆少耗一墨' },
    '骨力': { max: 4, desc: '命的上限 +20，並回 20' },
    '飛白': { max: 1, desc: '閃身時拖出一道飛白，掃過的敵傷 12；閃的空檔少三成' },
    '藏鋒': { max: 2, desc: '點的傷害加五成' },
    '力透紙背': { max: 2, desc: '五筆長兩成' },
    '一氣呵成': { max: 1, desc: '成字後三息內再成一個字，不耗墨' },
  };

  // ---------- 人 ----------
  R.P = {
    hp: 100, ink: 60, speed: 5, r: 0.38,
    dashT: 0.16, dashSpd: 17, dashIframe: 0.24, dashCd: 0.7,
    strokeCd: 0.2,        // 兩筆之間至少隔這麼久
    gap: 0.55,            // 提筆：停筆這麼久就算寫完一個字
    bufMax: 6,            // 筆跡最多記六筆
    inkRegen: 6, inkDelay: 1.2,   // 墨每息回 6；挨打或成字後先停 1.2 息
    inkArmor: 0.6,        // 墨者鍪甲也：有墨時，傷的六成由墨扛
    inkPerStroke: 4,      // 成字每筆耗四墨
    weiMax: 100, weiPerStroke: 7, ascendT: 6,
    ascendSlow: 0.5, ascendDmg: 2, ascendLen: 1.5,   // 升維：敵只剩一半快、筆傷兩倍、筆長一倍半、成字不耗墨
    landR: 4, landDmg: 60, landStun: 1,               // 落回紙上的降維一擊
    clearHeal: 15,        // 每清一頁回命
    bossHeal: 30,         // 見塗之前多回
  };

  // ---------- 難度 ----------
  R.DIFF = {
    easy: { name: '簡單', foeHp: 0.8, foeDmg: 0.7, count: 0.85, inkRegen: 1.2, desc: '敵的命八成、傷七成；墨回得快兩成。' },
    normal: { name: '一般', foeHp: 1, foeDmg: 1, count: 1, inkRegen: 1, desc: '照筆陣圖寫。' },
    hard: { name: '困難', foeHp: 1.3, foeDmg: 1.4, count: 1.25, inkRegen: 0.9, desc: '敵的命多三成、傷多四成、數目多兩成五；墨回得慢一成。' },
  };

  // ---------- 自我檢查：筆順不能重複，敵的合字要合得出來 ----------
  const seen = {};
  for (const ch in R.CHARS) {
    const s = R.CHARS[ch].seq;
    if (seen[s]) throw new Error('筆順重複：' + ch + ' 與 ' + seen[s]);
    if (!/^[HSPND]+$/.test(s)) throw new Error('筆順只能用 HSPND：' + ch);
    seen[s] = ch;
  }
  for (const k in R.MERGE) if (!R.FOES[R.MERGE[k]]) throw new Error('合字不存在：' + k);

  R.seqText = (seq) => seq.split('').map(c => R.STROKES[c].ch).join('');
  R.seqNames = (seq) => seq.split('').map(c => R.STROKES[c].name).join('、');
  R.cost = (seq, xin) => seq.length * Math.max(1, R.P.inkPerStroke - (xin || 0));
  (typeof window !== 'undefined' ? window : globalThis).R = R;
})();
