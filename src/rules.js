// rules.js —— 規則表：紙、十筆、三維、字（筆順字典、成字的招）、敵、合字、頁、悟、難度
// 筆順一律照教育部《常用國字標準字體筆順》（台灣），並只收「繁簡一體」、而且兩岸筆順與筆畫名稱都一樣的字：
// 玩家寫來禦敵的字跟顯示語言（繁、簡）無關，誰來寫都是同一個字、同一個筆順（見 docs/SPEC.md §2.3）。
(function () {
  'use strict';
  const R = {};

  R.VERSION = '0.2';
  R.W = 24; R.H = 14;   // 一張紙：寬 24 格、高 14 格（三維時是紙的寬高，深另算）

  // ---------- 十筆 ----------
  // 代號 → 鍵 1–0。path 是以「人」為中點、長度為 1 的筆形（照運筆的方向寫：橫由左而右、豎由上而下……），乘上 len 擺到紙上。
  // 前五筆的性質取自衛夫人《筆陣圖》；後五筆取自「永字八法」與王羲之「屈折者殺戮也」。
  R.STROKES = {
    H: { key: '1', name: '橫', en: 'horizontal', path: [[-0.5, 0], [0.5, 0]], len: 3.8, dmg: 10, lore: '如千里陣雲（筆陣圖）', trait: '長：伸得最遠' },
    S: { key: '2', name: '豎', en: 'vertical', path: [[0, -0.5], [0, 0.5]], len: 3.0, dmg: 10, slow: 1.2, lore: '如萬歲枯藤（筆陣圖）', trait: '纏：中者一息二慢四成' },
    P: { key: '3', name: '撇', en: 'left-falling', path: [[0.354, -0.354], [-0.354, 0.354]], len: 3.0, dmg: 10, big: 1.5, lore: '如陸斷犀象（筆陣圖）', trait: '斷：打成字的敵與塗傷一倍半' },
    D: { key: '4', name: '點', en: 'dot', dot: true, reach: 1.05, r: 0.72, dmg: 16, stagger: 0.5, lore: '如高峰墜石（筆陣圖）', trait: '重：傷最重，打斷蓄勢' },
    N: { key: '5', name: '捺', en: 'right-falling', path: [[-0.354, -0.354], [0.354, 0.354]], len: 3.0, dmg: 10, push: 1.4, lore: '如崩浪雷奔（筆陣圖）', trait: '推：中者退一格半' },
    T: { key: '6', name: '提', en: 'rising', path: [[-0.354, 0.354], [0.354, -0.354]], len: 2.6, dmg: 9, stun: 0.5, quick: 0.5, lore: '策（永字八法）', trait: '挑：寫得快，中者愣半息' },
    G: { key: '7', name: '豎鉤', en: 'vertical hook', path: [[0, -0.5], [0, 0.42], [-0.2, 0.28]], len: 3.0, dmg: 11, pull: 1.2, lore: '趯（永字八法）', trait: '鉤：把中者拉近' },
    Z: { key: '8', name: '橫折', en: 'horizontal turn', path: [[-0.45, -0.4], [0.42, -0.4], [0.42, 0.45]], len: 3.0, dmg: 15, lore: '屈折者殺戮也（王羲之）', trait: '折：傷一倍半' },
    J: { key: '9', name: '橫折鉤', en: 'turn and hook', path: [[-0.45, -0.4], [0.42, -0.4], [0.42, 0.4], [0.22, 0.27]], len: 3.0, dmg: 13, pull: 1, lore: '如勁弩筋節（筆陣圖）', trait: '折而鉤：重，又拉近' },
    W: { key: '0', name: '橫撇', en: 'horizontal then falling', path: [[-0.45, -0.4], [0.38, -0.4], [-0.38, 0.45]], len: 3.0, dmg: 11, push: 1.2, lore: '掠（永字八法）', trait: '掠：掃開' },
  };
  // 每一筆的大方向（頭到尾）：二維的散筆沿這條軸衝
  for (const k in R.STROKES) { const p = R.STROKES[k].path; if (p) { const dx = p[p.length - 1][0] - p[0][0], dy = p[p.length - 1][1] - p[0][1], l = Math.hypot(dx, dy); R.STROKES[k].u = [dx / l, dy / l]; } }
  R.STROKE_ORDER = ['H', 'S', 'P', 'D', 'N', 'T', 'G', 'Z', 'J', 'W'];   // 鍵 1–0（前四個照手機筆畫輸入法：1 橫 2 豎 3 撇 4 點）
  R.BASIC = ['H', 'S', 'P', 'D', 'N'];                                     // 一維只開這五筆
  R.STROKE_W = 0.8;   // 筆的粗細（判定用的寬）

  // ---------- 三維 ----------
  R.DIMS = {
    1: { name: '一維', place: '線', en: '1D · The Line', strokes: 5, lore: '世界只有一條線。敵從左右兩頭來，擋在最前面的那一個，就是你要寫的字。', loreEn: 'The world is a single line. Write the character of the enemy in front.' },
    2: { name: '二維', place: '面', en: '2D · The Page', strokes: 10, lore: '線展開成一張紙：上下左右都能走了，十種筆畫全開。', loreEn: 'The line unfolds into a page. Ten strokes are open.' },
    3: { name: '三維', place: '體', en: '3D · The Space', strokes: 10, lore: '紙立了起來，你走進紙裡。空白鍵向前，B 後退。', loreEn: 'The page stands up. Space moves forward, B moves back.' },
  };

  // ---------- 筆順字典：玩家寫得出的每一個字 ----------
  // 用 g0v zh-stroke-data（依教育部標準字體）逐字核對過；都是繁簡一體、兩岸筆順相同的字。
  R.SEQ = {
    // 一維：單筆與兩筆（只用前五筆）
    '一': 'H', '丨': 'S', '丿': 'P', '丶': 'D', '乀': 'N',
    '二': 'HH', '十': 'HS', '人': 'PN', '八': 'PN', '入': 'PN', '卜': 'SD',
    // 二維：三筆起，十筆全開
    '口': 'SZH', '寸': 'HGD', '才': 'HGP', '干': 'HHS', '于': 'HHG', '刃': 'JPD', '子': 'WGH', '夕': 'PWD', '久': 'PWN',
    '巾': 'SJS', '尸': 'ZHP', '工': 'HSH', '土': 'HSH', '大': 'HPN', '三': 'HHH', '上': 'SHH', '下': 'HSD', '千': 'PHS', '川': 'PSS',
    // 四、五筆
    '中': 'SZHS', '月': 'PJHH', '水': 'GWPN', '手': 'PHHG', '方': 'DHJP', '尺': 'ZHPN', '木': 'HSPN', '火': 'DPPN', '王': 'HHSH',
    '天': 'HHPN', '文': 'DHPN', '不': 'HPSD', '牛': 'PHHS', '太': 'HPND', '斤': 'PPHS',
    '永': 'DJWPN', '可': 'HSZHG', '用': 'PJHHS', '古': 'HSSZH', '石': 'HPSZH', '打': 'HGTHG', '本': 'HSPNH', '平': 'HDPHS', '玉': 'HHSHD', '主': 'DHHSH', '半': 'DPHHS',
  };
  R.seq = (ch) => R.SEQ[ch] || '';

  // ---------- 二維：成字的招 ----------
  // 字要三筆起（使用者定：二維的字要難一點）；筆順彼此不重複。fx 是 game.js 的 FX 表。
  R.CHARS = {
    '大': { tier: 1, fx: 'ring', r: 3.2, dmg: 32, push: 1.6, desc: '以你為中心盪開一圈墨，推開身旁的敵' },
    '口': { tier: 1, fx: 'box', half: 1.7, t: 5, desc: '四面圍起一個口，五息內擋敵、擋墨' },
    '寸': { tier: 1, fx: 'pierce', range: 8, dmg: 70, desc: '寸勁：最近的一個敵傷七十' },
    '三': { tier: 1, fx: 'waves', dmg: 22, speed: 12, range: 9, desc: '三道橫墨朝面前飛出，穿透一路上的敵' },
    '土': { tier: 1, fx: 'wall', len: 4, t: 8, dmg: 10, desc: '面前築一道土牆八息，擋敵、擋墨；衝撞上來的筆暈一息半' },
    '上': { tier: 1, fx: 'leap', dist: 4.5, dmg: 18, r: 1.3, desc: '朝面前一躍四格半，空中不受傷，落地震傷身旁的敵' },
    '下': { tier: 1, fx: 'smash', reach: 1.6, r: 1.5, dmg: 45, stun: 1, desc: '面前重重一擊，傷重、暈一息' },
    '千': { tier: 1, fx: 'needles', n: 16, dmg: 12, speed: 13, range: 7, desc: '十六根墨針向四面八方射出' },
    '川': { tier: 1, fx: 'surge', dmg: 16, speed: 9, range: 8, push: 3.5, desc: '面前湧出一道寬水，把敵沖退三格半' },
    '才': { tier: 1, fx: 'ink', n: 30, desc: '才思：墨回三十' },
    '干': { tier: 1, fx: 'negate', t: 1.5, desc: '干（盾）：一息半內什麼都傷不了你' },
    '于': { tier: 1, fx: 'pull', r: 5, stun: 0.8, desc: '把五格內的敵拉到身邊，暈一下：接一個大' },
    '刃': { tier: 1, fx: 'cleave', range: 2.6, half: 50, dmg: 48, desc: '刃：面前一片劈下去，傷四十八' },
    '子': { tier: 1, fx: 'decoy', hp: 40, t: 4, dmg: 20, r: 1.6, desc: '留下一個墨寫的「子」引開敵，四息後或被打散時炸開' },
    '夕': { tier: 1, fx: 'slowtime', t: 2.5, k: 0.4, desc: '暮色：兩息半內敵只剩四成快' },
    '久': { tier: 1, fx: 'heal', n: 15, desc: '持久：命回十五' },
    '巾': { tier: 1, fx: 'calm', n: 0, desc: '巾拭墨：抹掉紙上所有敵的墨（蓄勢、墨池、飛墨）' },
    '中': { tier: 2, fx: 'bolt', n: 3, dmg: 40, range: 9, desc: '中的：最近的三個敵各傷四十' },
    '太': { tier: 2, fx: 'ring', r: 4.6, dmg: 52, push: 2.2, desc: '大上加一點：更大更重的一圈墨' },
    '天': { tier: 2, fx: 'bolt', n: 4, dmg: 40, range: 9, desc: '天降四道直墨，打最近的四個敵' },
    '木': { tier: 2, fx: 'root', r: 3.2, dmg: 12, t: 2.5, desc: '紮根：身旁三格的敵定住兩息半' },
    '火': { tier: 2, fx: 'fire', r: 2.4, dps: 14, t: 4, desc: '腳下燒起一片火，四息，每息傷十四' },
    '文': { tier: 2, fx: 'convert', range: 7, t: 10, r: 3.5, stun: 2, desc: '把最近的錯字寫正，替你打十息；身旁沒有錯字就讓近身的筆與點愣兩息' },
    '不': { tier: 2, fx: 'negate', t: 2.5, desc: '兩息半內什麼都傷不了你，碰到你的墨一律抹掉' },
    '王': { tier: 2, fx: 'fear', r: 5, dmg: 10, t: 3, stun: 1.5, desc: '王威：五格內的敵掉頭逃三息，成字的敵另暈一息半' },
    '牛': { tier: 2, fx: 'charge', dist: 5, dmg: 30, desc: '朝面前衝五格，不受傷，撞飛一路上的敵' },
    '斤': { tier: 2, fx: 'cleave', range: 2.8, half: 55, dmg: 60, desc: '斧斤：面前一大片劈下去，傷六十' },
    '本': { tier: 3, fx: 'heal', n: 30, desc: '歸本：命回三十' },
    '平': { tier: 3, fx: 'calm', n: 10, desc: '平定：抹掉紙上所有敵的墨，命回十' },
    '玉': { tier: 3, fx: 'jade', n: 40, t: 8, desc: '王上加一點：一層四十的玉甲，八息，先於墨甲受傷' },
  };
  R.START_CHARS = ['大', '口', '寸'];
  R.MATCH_R = 10;     // 二維：這麼近的錯字，寫出它的字就「正」了它

  // ---------- 一維 ----------
  // 敵沿著線從兩頭來，誰也越不過誰；只有最前面那一個寫得到。寫錯一筆就從頭寫，空檔 stall 息，面前的敵往前衝 surge 格。
  R.LINE = {
    y: 7, stop: 0.8, gap: 0.95, hit: 6, hitCd: 1.3, speed: 4, stall: 0.45, surge: 0.6, form: 0.5,
    waves: [
      { chars: '一丨丿丶乀', n: 8, sides: 'R', every: 1.7, spd: [0.9, 1.2] },
      { chars: '一丨丿丶乀二十', n: 10, sides: 'LR', every: 1.5, spd: [1.0, 1.3] },
      { chars: '二十人八入卜', n: 12, sides: 'LR', every: 1.3, spd: [1.1, 1.5] },
      { chars: '一丨丿丶乀二十人八入卜', n: 14, sides: 'LR', every: 1.05, spd: [1.2, 1.7] },
    ],
  };

  // ---------- 二維：敵 ----------
  // dim：維數（0 點、1 筆、2 字、3 塗）。hp、spd（格／息）、r、touch（碰到的傷）、dmg（招的傷）、ink（死後掉的墨）
  R.FOES = {
    '丶': { dim: 0, name: '墨點', hp: 14, spd: 3.0, r: 0.3, touch: 6, ink: 3 },
    '一': { dim: 1, name: '散筆', axis: 'H', hp: 36, spd: 1.3, r: 0.45, dmg: 14, charge: 11, ink: 5 },
    '丨': { dim: 1, name: '散筆', axis: 'S', hp: 36, spd: 1.3, r: 0.45, dmg: 14, charge: 11, ink: 5 },
    '丿': { dim: 1, name: '散筆', axis: 'P', hp: 36, spd: 1.3, r: 0.45, dmg: 14, charge: 11, ink: 5 },
    '乀': { dim: 1, name: '散筆', axis: 'N', hp: 36, spd: 1.3, r: 0.45, dmg: 14, charge: 11, ink: 5 },
    '十': { dim: 2, name: '錯字', hp: 110, spd: 1.1, r: 0.62, touch: 6, dmg: 14, cd: 2.8, ink: 10, act: 'cross' },
    '人': { dim: 2, name: '錯字', hp: 80, spd: 3.3, r: 0.56, touch: 6, dmg: 13, cd: 1.3, ink: 9, act: 'lunge' },
    '大': { dim: 2, name: '錯字', hp: 180, spd: 1.4, r: 0.72, touch: 8, dmg: 16, cd: 3.4, ink: 14, act: 'ring' },
    '土': { dim: 2, name: '錯字', hp: 130, spd: 1.1, r: 0.66, touch: 6, dmg: 14, cd: 2.8, ink: 12, act: 'cross' },
    '口': { dim: 2, name: '錯字', hp: 150, spd: 1.3, r: 0.66, touch: 8, dmg: 15, cd: 3.4, ink: 12, act: 'ring' },
    '寸': { dim: 2, name: '錯字', hp: 90, spd: 3.2, r: 0.56, touch: 6, dmg: 13, cd: 1.3, ink: 10, act: 'lunge' },
    '干': { dim: 2, name: '錯字', hp: 120, spd: 1.1, r: 0.62, touch: 6, dmg: 14, cd: 2.8, ink: 11, act: 'cross' },
    '刃': { dim: 2, name: '錯字', hp: 90, spd: 3.4, r: 0.56, touch: 6, dmg: 14, cd: 1.2, ink: 10, act: 'lunge' },
    '子': { dim: 2, name: '錯字', hp: 90, spd: 3.2, r: 0.56, touch: 6, dmg: 13, cd: 1.3, ink: 10, act: 'lunge' },
    '巾': { dim: 2, name: '錯字', hp: 120, spd: 1.1, r: 0.62, touch: 6, dmg: 14, cd: 2.8, ink: 11, act: 'cross' },
    '夕': { dim: 2, name: '錯字', hp: 150, spd: 1.3, r: 0.66, touch: 8, dmg: 15, cd: 3.4, ink: 12, act: 'ring' },
    '塗': { dim: 3, name: '塗', hp: 1300, spd: 0.8, r: 1.5, touch: 10, ink: 0, act: 'boss' },
  };
  // 兩個敵碰在一起、湊得成字就合（敵的升維）：鍵是兩個字照 Unicode 排好接起來
  R.MERGE = { '一丨': '十', '丿乀': '人', '一人': '大', '一十': '土' };
  R.mergeKey = (a, b) => (a < b ? a + b : b + a);
  R.MERGE_R = 1.0; R.MERGE_T = 1.4; R.MERGE_CAP = 2;

  // ---------- 二維：頁 ----------
  R.PAGES = [
    { name: '筆', lore: '散筆只會沿著自己那一條線衝：別站在它的線上。', waves: [{ '丶': 6, '一': 2 }, { '丶': 6, '丨': 2, '一': 1 }, { '丶': 8, '丿': 1, '乀': 1, '一': 1, '丨': 1 }] },
    { name: '合', lore: '筆與筆碰在一起，會合成錯字：在它們合起來之前打散，或寫出它的字把它正過來。', waves: [{ '一': 2, '丨': 2, '丶': 6 }, { '丿': 2, '乀': 2, '丶': 6 }, { '一': 2, '丨': 2, '丿': 1, '乀': 1, '丶': 8 }] },
    { name: '字', lore: '錯字有了結構，就有了謀略。寫出錯字身上的字，它就正了。', waves: [{ '口': 1, '寸': 1, '丶': 8 }, { '干': 1, '刃': 1, '子': 1, '丶': 8 }, { '巾': 1, '夕': 1, '大': 1, '丶': 10, '一': 1, '丨': 1 }] },
    { name: '塗', lore: '一團不成字的墨。它要把紙上的一切抹回筆畫與墨點。', boss: '塗', waves: [{ '塗': 1 }] },
  ];
  R.WAVE_LEFT = 3; R.WAVE_MAX_T = 25;

  // ---------- 三維 ----------
  // 紙立起來：x 寬 24、y 高 14（y 往下）、z 深 40。人在自己那一張紙上寫筆，只打前後 slice 以內的敵；寫出敵身上的字，字飛過去正了它。
  R.SPACE = {
    D: 40, camBack: 8, speed: 5, depthSpeed: 5, slice: 1.0, startZ: 4,
    dashSpd: 17, matchRange: 34,
    waves: [
      { float: 6, dots: 4, chars: '中月水手方尺木火王天文不牛太斤' },
      { float: 6, shoot: 2, dots: 6, chars: '中月水手方尺木火王天文不牛太斤', shootChars: '永可用古石打本平玉主半' },
      { boss: true },
    ],
    float: { hp: 30, spd: 1.1, side: 1.0, r: 0.55, touch: 6, touchCd: 1.6 },
    shoot: { hp: 40, spd: 1.2, r: 0.6, every: 3.4, orb: 7, dmg: 10 },
    dot: { hp: 14, spd: 2.4, r: 0.3, touch: 5, touchCd: 1.3 },
    spawnGap: 1.8,       // 兩個字之間隔這麼久出場（墨點 0.35 息）
    boss: { hp: 360, shields: 3, shieldChars: '永可用古石打本平玉主半', every: 4.2, volley: 4, spawn: 10, spawnN: 1, sweep: 13, sweepSpd: 7, hole: 4, regrow: 14 },
  };

  R.LOOP = { hp: 0.35, dmg: 0.2, count: 0.25 };   // 續卷：每多一卷，敵的命、傷、數目各加這麼多

  // ---------- 悟 ----------
  R.BOONS = {
    '筆力': { max: 5, desc: '十筆的傷害 +20%' },
    '墨池': { max: 4, desc: '墨的上限 +20' },
    '研墨': { max: 3, desc: '墨回得快三成' },
    '心正': { max: 2, desc: '心正則筆正：提筆前的空檔寬 0.15 息，成字每筆少耗一墨' },
    '骨力': { max: 4, desc: '命的上限 +20，並回 20' },
    '飛白': { max: 1, desc: '閃身時拖出一道飛白，掃過的敵傷 12；閃的空檔少三成' },
    '藏鋒': { max: 2, desc: '點的傷害加五成' },
    '長鋒': { max: 2, desc: '筆長兩成' },
    '一氣呵成': { max: 1, desc: '成字後三息內再成一個字，不耗墨' },
  };

  // ---------- 人 ----------
  R.P = {
    hp: 100, ink: 60, speed: 5, r: 0.38,
    dashT: 0.16, dashSpd: 17, dashIframe: 0.24, dashCd: 0.7,
    strokeCd: 0.2, gap: 0.55, hold: 3, bufMax: 6,   // gap：寫完一個字停這麼久就成字；hold：寫到一半停下來，筆跡最多留這麼久
    inkRegen: 6, inkDelay: 1.2, inkArmor: 0.6, inkPerStroke: 4,
    clearHeal: 15, bossHeal: 30, ascendHeal: 999,   // 升維：命回滿
  };

  R.DIFF = {
    easy: { name: '簡單', foeHp: 0.7, foeDmg: 0.6, count: 0.85, inkRegen: 1.3, line: 0.85, heal: 2, desc: '敵的命七成、傷六成；一維的敵慢一成五；墨回得快三成；每頁寫完回的命加倍。' },
    normal: { name: '一般', foeHp: 1, foeDmg: 1, count: 1, inkRegen: 1, line: 1, heal: 1, desc: '照筆陣圖寫。' },
    hard: { name: '困難', foeHp: 1.3, foeDmg: 1.4, count: 1.25, inkRegen: 0.9, line: 1.2, heal: 1, desc: '敵的命多三成、傷多四成、數目多兩成五；一維的敵快兩成；墨回得慢一成。' },
  };

  // ---------- 自我檢查 ----------
  for (const ch in R.SEQ) if (!/^[HSPDNTGZJW]+$/.test(R.SEQ[ch])) throw new Error('筆順只能用十筆：' + ch);
  const seen = {};
  for (const ch in R.CHARS) {
    const s = R.SEQ[ch];
    if (!s) throw new Error('招字沒有筆順：' + ch);
    if (s.length < 3) throw new Error('二維的字要三筆起：' + ch);
    if (seen[s]) throw new Error('筆順重複：' + ch + ' 與 ' + seen[s]);
    seen[s] = ch;
  }
  for (const w of R.LINE.waves) for (const c of w.chars) if (!R.SEQ[c] || R.SEQ[c].length > 2 || [...R.SEQ[c]].some(k => R.BASIC.indexOf(k) < 0)) throw new Error('一維只寫前五筆、兩筆以內：' + c);
  for (const k in R.MERGE) if (!R.FOES[R.MERGE[k]]) throw new Error('合字不存在：' + k);
  for (const t in R.FOES) if (R.FOES[t].dim === 2 && !R.SEQ[t]) throw new Error('錯字要寫得出：' + t);
  for (const s of [R.SPACE.waves[0].chars, R.SPACE.waves[1].chars, R.SPACE.waves[1].shootChars, R.SPACE.boss.shieldChars]) for (const c of s) if (!R.SEQ[c]) throw new Error('三維的字要寫得出：' + c);

  R.seqNames = (seq) => seq.split('').map(c => R.STROKES[c].name).join('、');
  R.seqKeys = (seq) => seq.split('').map(c => R.STROKES[c].key).join(' ');
  R.cost = (seq, xin) => seq.length * Math.max(1, R.P.inkPerStroke - (xin || 0));
  // 玩家寫得出、拿來禦敵的所有字（測試檢查繁簡一體用）
  R.WRITABLE = Object.keys(R.SEQ);
  (typeof window !== 'undefined' ? window : globalThis).R = R;
})();
