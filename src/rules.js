// rules.js —— 規則表：紙、十筆、五章（零維序章、一維、二維、三維、四維樣板）、字（筆順字典、成字的招）、敵、合字、關、八胞、四維、成就、悟、難度
// 筆順一律照教育部《常用國字標準字體筆順》（台灣），並只收「繁簡一體」、而且兩岸筆順與筆畫名稱都一樣的字：
// 玩家寫來禦敵的字跟顯示語言（繁、簡）無關，誰來寫都是同一個字、同一個筆順（見 docs/SPEC.md §2.3）。
(function () {
  'use strict';
  const R = {};

  R.VERSION = '0.13.26';
  R.TITLE = '力透紙背'; R.TITLE_EN = 'Through the Page';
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
    // v0.11 十三筆（使用者要的：I O P 多三筆，只在通透、爐火純青的三維、四維開）。字照「繁簡一體優先」挑，見規格書 §2.28
    U: { key: 'I', name: '豎彎鉤', en: 'vertical bend hook', extra: true, path: [[-0.4, -0.5], [-0.4, 0.34], [0.44, 0.34], [0.46, 0.08]], len: 3.0, dmg: 12, pull: 1, slow: 1, lore: '如百鈞弩發（筆陣圖「乙」）', trait: '兜：拉近，又纏它一息' },
    X: { key: 'O', name: '撇折', en: 'left-falling turn', extra: true, path: [[0.12, -0.5], [-0.34, 0.3], [0.46, 0.06]], len: 3.0, dmg: 13, big: 1.3, stun: 0.3, lore: '無往不收（米芾）', trait: '折返：打成字的敵傷多三成，中者愣一下' },
    L: { key: 'P', name: '豎折', en: 'vertical turn', extra: true, path: [[-0.4, -0.48], [-0.4, 0.42], [0.46, 0.42]], len: 3.0, dmg: 15, push: 1, lore: '無垂不縮（米芾）', trait: '折：傷一倍半，推開一格' },
  };
  // 英文版（v0.5）：十筆列上的短名、拼音、怎麼寫、性質與出處
  const STROKE_EN = {
    H: ['horiz.', 'héng', 'Left to right, almost level, rising a little.', 'Long: reaches the farthest', '"Like a thousand miles of banked clouds" (Bizhen Tu)'],
    S: ['vert.', 'shù', 'Top to bottom, straight down.', 'Entangle: slows the enemy hit by 40% for 1.2 s', '"Like a ten-thousand-year-old withered vine" (Bizhen Tu)'],
    P: ['L-fall', 'piě', 'From upper right, sweep down to the left and lift off.', 'Sever: 1.5× damage to character enemies and to 塗', '"Like cutting through rhinoceros and elephant on land" (Bizhen Tu)'],
    D: ['dot', 'diǎn', 'A short press, like a drop of ink.', 'Heavy: the hardest hit; breaks a wind-up', '"Like a rock falling from a high peak" (Bizhen Tu)'],
    N: ['R-fall', 'nà', 'From upper left down to the right, pressing harder, then ease out flat.', 'Push: knocks the enemy back 1.5 cells', '"Like crashing waves and rolling thunder" (Bizhen Tu)'],
    T: ['rise', 'tí', 'A quick flick from lower left to upper right.', 'Flick: quick to write; stuns the enemy hit for 0.5 s', '"The whip" (策) of the Eight Principles of 永'],
    G: ['v-hook', 'shù gōu', 'Straight down, then flick up to the left.', 'Hook: pulls the enemy toward you', '"The leap" (趯) of the Eight Principles of 永'],
    Z: ['turn', 'héng zhé', 'Across, pause at the corner, then straight down.', 'Turn: 1.5× damage', '"A bend and a turn are a kill" (Wang Xizhi)'],
    J: ['t-hook', 'héng zhé gōu', 'Across, down, then hook to the left.', 'Turn and hook: heavy, and pulls the enemy in', '"Like the sinews and joints of a strong crossbow" (Bizhen Tu)'],
    W: ['h-fall', 'héng piě', 'A short horizontal, then sweep down to the left.', 'Sweep: pushes enemies aside', '"The sweep" (掠) of the Eight Principles of 永'],
    U: ['bend-hk', 'shù wān gōu', 'Straight down, round the corner to the right, then flick up.', 'Scoop: pulls the enemy in and entangles it for 1 s', '"Like a crossbow of a hundred jun let loose" (Bizhen Tu, on 乙)'],
    X: ['L-turn', 'piě zhé', 'Fall down to the left, then turn and rise to the right.', 'Double back: 30% more damage to character enemies; stuns briefly', '"Nothing goes out without coming back" (Mi Fu)'],
    L: ['v-turn', 'shù zhé', 'Straight down, stop at the corner, then across to the right.', 'Turn: 1.5× damage, and pushes back one cell', '"Nothing hangs down without drawing back" (Mi Fu)'],
  };
  for (const k in STROKE_EN) { const [short, pinyin, how, traitEn, loreEn] = STROKE_EN[k]; Object.assign(R.STROKES[k], { short, pinyin, how, traitEn, loreEn }); }
  // 每一筆的大方向（頭到尾）：二維的散筆沿這條軸衝
  for (const k in R.STROKES) { const p = R.STROKES[k].path; if (p) { const dx = p[p.length - 1][0] - p[0][0], dy = p[p.length - 1][1] - p[0][1], l = Math.hypot(dx, dy); R.STROKES[k].u = [dx / l, dy / l]; } }
  R.STROKE_ORDER = ['H', 'S', 'P', 'D', 'N', 'T', 'G', 'Z', 'J', 'W'];   // 鍵 1–0（前四個照手機筆畫輸入法：1 橫 2 豎 3 撇 4 點）
  R.BASIC = ['H', 'S', 'P', 'D', 'N'];                                     // 一維只開這五筆
  // v0.11 十三筆：I 豎彎鉤、O 撇折、P 豎折。只在通透、爐火純青的三維、四維開；敵身上帶這三筆的字占三成（share）
  R.STROKE_EXTRA = ['U', 'X', 'L'];
  R.STROKE_ALL = R.STROKE_ORDER.concat(R.STROKE_EXTRA);
  R.EXTRA = { diffs: ['normal', 'hard'], dim: 3, share: 0.3 };
  R.STROKE_W = 0.8;   // 筆的粗細（判定用的寬）

  // ---------- 五章：零維（序章）、一維、二維、三維、四維（樣板） ----------
  // 每一章寫到後來，世界自己合起來，圍出下一維：點寫成「一」就是線；線首尾相連成圈，圈圍出一面；紙摺成正方體，圍出一個體；八個胞合成超正方體，圍出四維。
  R.DIMS = {   // chapterEn：英文版的章名（v0.5）
    0: { name: '零維', place: '點', chapter: '序章', chapterEn: 'Prologue', en: '0D · The Point', strokes: 10, lore: '只有一個點。先認得十種筆畫的樣子，再學怎麼照筆順把筆寫成字；最後寫下一個「一」，點就拉成了線。', loreEn: 'Only a point. Learn the ten strokes and their order; write 一 and the point becomes a line.' },
    1: { name: '一維', place: '線', chapter: '第一章', chapterEn: 'Chapter 1', en: '1D · The Line', strokes: 5, lore: '世界只有一條線。敵從左右兩頭來，擋在最前面的那一個，就是你要寫的字。寫著寫著，線會彎起來、首尾相連。', loreEn: 'The world is a single line. Write the character of the enemy in front. As you go, the line curls until its ends meet.' },
    2: { name: '二維', place: '面', chapter: '第二章', chapterEn: 'Chapter 2', en: '2D · The Page', strokes: 10, lore: '圈圍出一張紙：上下左右都能走了，十種筆畫全開。紙有正面、背面，還有只剩一面的莫比烏斯環；紙上慢慢浮出摺痕。', loreEn: 'The closed circle becomes a page: front, back and a Möbius strip. Fold lines slowly appear.' },
    3: { name: '三維', place: '體', chapter: '第三章', chapterEn: 'Chapter 3', en: '3D · The Solid', strokes: 10, lore: '紙沿著摺痕摺成一個正方體，你在裡面。Q 向前、E 後退（空白、B 也行）；V 換視角（身後、高處、斜側）。它只是超正方體的八個胞之一。', loreEn: 'The page folds into a cube with you inside, one of the eight cells of a tesseract. Q: forward. E: back (Space and B work too). V: change view (behind, above, side).' },
    4: { name: '四維', place: '超體', chapter: '第四章', chapterEn: 'Chapter 4', en: '4D · The Hypersolid (prototype)', strokes: 10, lore: '八個胞合成超正方體，你走進它的裡面。多了一個方向 w：Y 往 w 小、U 往 w 大，Q 與 E 照舊是前後。你看得清的，只是你所在那一層的三維切面；別的 w 上的東西，只剩影子。', loreEn: 'The eight cells close into a tesseract and you step inside. Y and U move along w; Q and E are still forward and back. What you see clearly is only the 3D slice at your own w; anything at another w is only a ghost.' },
  };
  // 成就：寫完一章、穿過紙背、三維裡六個方向走得熟就得一個；記在 xieyi.zhan.ach
  // 三維的兩個（眼觀六路、耳聽八方）是使用者定的；四維樣板的「心領神會」接著眼、耳往下走：四維看不見也聽不到，只能用心推。
  R.ACH = {
    '由點及線': { en: 'From Point to Line', desc: '寫完序章：寫「永」熟悉漢字，補上「九九歸一」的「一」，點拉成了線', descEn: 'Finish the prologue: write 永 to meet the characters, complete 九九歸一 with 一, and the point becomes a line' },
    '由線及面': { en: 'From Line to Plane', desc: '寫完第一章：線首尾相連成圈，圍出一面', descEn: 'Finish chapter 1: the line closes into a circle that encloses a plane' },
    '力透紙背': { en: 'Through the Page', desc: '寫穿紙的正面，到了背面', descEn: 'Write through the front of the page to its back' },
    '由面及體': { en: 'From Plane to Solid', desc: '在莫比烏斯環上打散塗，寫完第二章：紙摺成正方體', descEn: 'Defeat 塗 on the Möbius strip and finish chapter 2: the page folds into a cube' },
    '眼觀六路': { en: 'Eyes on Six Roads', desc: '三維裡上下左右前後六個方向，各在交手時走滿 25 格', descEn: 'In 3D, walk 25 cells in each of the six directions while fighting' },
    '耳聽八方': { en: 'Ears to Eight Quarters', desc: '寫完超正方體的八個胞，寫完第三章', descEn: 'Clear all eight cells of the tesseract: finish chapter 3' },
    '心領神會': { en: 'Grasped by the Mind', desc: '寫完第四章（四維樣板）：看不見的那一維，用心推出來', descEn: 'Finish chapter 4 (the 4D prototype): the direction you cannot see, grasped by the mind' },
    // v0.10 加的（使用者要「十幾個就夠」；難度的兩個是使用者定的，全程爐火純青兩個一起得）。
    // 第十五個「筆走龍蛇」（拚手速）v0.10.1 收進 archive/ach-fast/（使用者：先存進庫裡，把兩款遊戲做好做精）
    '一字不差': { en: 'Not a Stroke Astray', desc: '第一章三段（起、承、合）一筆也沒寫錯', descEn: 'Write all three stretches of chapter 1 (Opening, Development, Closing) without a single wrong stroke' },
    '表裡如一': { en: 'One Side Only', desc: '在莫比烏斯環上往同一個方向走滿兩圈：表就是裡，走回原來那一面', descEn: 'Walk the Möbius strip round twice in one direction: front is back, and you come back to the side you started on' },
    '毫髮無傷': { en: 'Not a Hair Harmed', desc: '第二章起，有一關從頭到尾沒挨一下', descEn: 'From chapter 2 on, clear a level without taking a single hit' },
    '登堂入室': { en: 'Up the Hall, Into the Room', desc: '只在通透與爐火純青之間換著寫完一卷（沒用過故事、入門）', descEn: 'Finish a scroll using only Advanced and Mastery (never Story or Beginner)' },
    '入木三分': { en: 'Deep into the Wood', desc: '全程爐火純青寫完一卷（一起得「登堂入室」）', descEn: 'Finish a whole scroll on Mastery (earns Up the Hall, Into the Room as well)' },
    '周而復始': { en: 'Round Again', desc: '寫完第二卷：九九歸一，又從線起', descEn: 'Finish a second scroll: the nines return to one, and it starts again from the line' },
    '臨池學書': { en: 'Ink in the Pond', desc: '習字模式裡，字庫的每一個字都寫過一遍', descEn: 'In Practice, write every character in the book at least once' },
  };
  R.ACH_ORDER = ['由點及線', '由線及面', '一字不差', '力透紙背', '表裡如一', '由面及體', '毫髮無傷', '眼觀六路', '耳聽八方', '心領神會', '登堂入室', '入木三分', '周而復始', '臨池學書'];
  R.ACH_OLD = { '八胞歸一': '耳聽八方' };   // v0.3 的名字
  R.SIX = { each: 25 };   // 眼觀六路：六個方向各走滿幾格（有敵在場時才算）

  // ---------- 筆順字典：玩家寫得出的每一個字 ----------
  // 用 g0v zh-stroke-data（依教育部標準字體）逐字核對過；都是繁簡一體、兩岸筆順相同的字。
  R.SEQ = {
    // 一維：單筆、兩筆，最後一段三筆（只用前五筆）
    '一': 'H', '丨': 'S', '丿': 'P', '丶': 'D', '乀': 'N',
    '二': 'HH', '十': 'HS', '人': 'PN', '八': 'PN', '入': 'PN', '卜': 'SD',
    // 二維：三筆起，十筆全開
    '口': 'SZH', '寸': 'HGD', '才': 'HGP', '干': 'HHS', '刃': 'JPD', '子': 'WGH', '夕': 'PWD', '久': 'PWN',
    '巾': 'SJS', '工': 'HSH', '土': 'HSH', '大': 'HPN', '三': 'HHH', '上': 'SHH', '下': 'HSD', '千': 'PHS', '川': 'PSS',
    // 四、五筆
    '中': 'SZHS', '月': 'PJHH', '水': 'GWPN', '手': 'PHHG', '方': 'DHJP', '尺': 'ZHPN', '木': 'HSPN', '火': 'DPPN', '王': 'HHSH',
    '天': 'HHPN', '文': 'DHPN', '不': 'HPSD', '牛': 'PHHS', '太': 'HPND', '斤': 'PPHS',
    '永': 'DJWPN', '可': 'HSZHG', '用': 'PJHHS', '古': 'HSSZH', '石': 'HPSZH', '打': 'HGTHG', '本': 'HSPNH', '平': 'HDPHS', '玉': 'HHSHD', '主': 'DHHSH', '半': 'DPHHS',
    // v0.9 加的 35 個（使用者給的繁簡一樣的字裡挑、十筆寫得出；台灣 g0v、大陸 hanzi-writer 兩邊的筆順逐筆核過，見規格書 §2.3）
    '五': 'HSZH', '六': 'DHPD', '左': 'HPHSH', '多': 'PWDPWD', '足': 'SZHSHPN', '耳': 'HSSHHT', '羊': 'DPHHHS', '米': 'DPHSPD', '豆': 'HSZHDPH',
    '力': 'JP', '又': 'WN', '井': 'HHPS', '片': 'PSHZ', '友': 'HPWN', '分': 'PNJP', '父': 'PDPN', '正': 'HSHSH', '史': 'SZHPN',
    '立': 'DHDPH', '冬': 'PWNDD', '末': 'HHSPN', '生': 'PHHSH', '同': 'SJHSZH', '名': 'PWDSZH', '合': 'PNHSZH', '竹': 'PHSPHG', '交': 'DHPDPN',
    '冰': 'DTGWPN', '羽': 'JDTJDT', '村': 'HSPDHGD', '辛': 'DHDPHHS', '坐': 'PDPDHSH', '赤': 'HSHPGPD', '血': 'PSZSSH', '丁': 'HG',
    // v0.11 十三筆的字（U 豎彎鉤、X 撇折、L 豎折）：只在通透、爐火純青的三維、四維出現。台灣 g0v、大陸 hanzi-writer、日本 KanjiVG 逐筆核過；
    // 「出」兩岸筆順不同（台灣、日本先寫中豎），照「繁簡一體優先」收、照台灣筆順（規格書 §2.28）
    '毛': 'PHHU', '元': 'HHPU', '尤': 'HPUD', '巴': 'ZSHU', '公': 'PNXD', '允': 'XDPU', '幻': 'XXDJ',
    '兄': 'SZHPU', '他': 'PSJSU', '去': 'HSHXD', '幼': 'XXDJP', '世': 'HSSHL', '出': 'SLSLS',
  };
  R.seq = (ch) => R.SEQ[ch] || '';
  // 英文版（v0.5）：每個字的拼音與字義（只給看：寫的字、筆順都不變）。單筆的「字」是筆畫本身的名字。
  R.MEAN = {
    '一': ['yī', 'one'], '丨': ['shù', 'a vertical stroke'], '丿': ['piě', 'a left-falling stroke'], '丶': ['diǎn', 'a dot'], '乀': ['nà', 'a right-falling stroke'],
    '二': ['èr', 'two'], '十': ['shí', 'ten'], '人': ['rén', 'person'], '八': ['bā', 'eight'], '入': ['rù', 'enter'], '卜': ['bǔ', 'divine, foretell'],
    '口': ['kǒu', 'mouth'], '寸': ['cùn', 'inch'], '才': ['cái', 'talent'], '干': ['gān', 'shield'], '刃': ['rèn', 'blade'], '子': ['zǐ', 'child'],
    '夕': ['xī', 'dusk, evening'], '久': ['jiǔ', 'long-lasting'], '巾': ['jīn', 'cloth, towel'], '工': ['gōng', 'work'], '土': ['tǔ', 'earth, soil'],
    '大': ['dà', 'big'], '三': ['sān', 'three'], '上': ['shàng', 'up, above'], '下': ['xià', 'down, below'], '千': ['qiān', 'thousand'], '川': ['chuān', 'river'],
    '中': ['zhōng', 'middle'], '月': ['yuè', 'moon, month'], '水': ['shuǐ', 'water'], '手': ['shǒu', 'hand'], '方': ['fāng', 'square, direction'], '尺': ['chǐ', 'ruler (a foot)'],
    '木': ['mù', 'tree, wood'], '火': ['huǒ', 'fire'], '王': ['wáng', 'king'], '天': ['tiān', 'sky, heaven'], '文': ['wén', 'writing, culture'], '不': ['bù', 'not'],
    '牛': ['niú', 'ox'], '太': ['tài', 'great, too'], '斤': ['jīn', 'axe; a unit of weight'],
    '永': ['yǒng', 'eternal'], '可': ['kě', 'can, may'], '用': ['yòng', 'use'], '古': ['gǔ', 'ancient'], '石': ['shí', 'stone'], '打': ['dǎ', 'strike, hit'],
    '本': ['běn', 'root, origin'], '平': ['píng', 'flat, calm'], '玉': ['yù', 'jade'], '主': ['zhǔ', 'master, host'], '半': ['bàn', 'half'],
    '五': ['wǔ', 'five'], '六': ['liù', 'six'], '左': ['zuǒ', 'left'], '多': ['duō', 'many, much'], '足': ['zú', 'foot; enough'], '耳': ['ěr', 'ear'],
    '羊': ['yáng', 'sheep, goat'], '米': ['mǐ', 'rice'], '豆': ['dòu', 'bean'], '力': ['lì', 'strength, force'], '又': ['yòu', 'again'], '井': ['jǐng', 'a well'],
    '片': ['piàn', 'a slice, a flat piece'], '友': ['yǒu', 'friend'], '分': ['fēn', 'divide; a minute'], '父': ['fù', 'father'], '正': ['zhèng', 'upright, correct'], '史': ['shǐ', 'history'],
    '立': ['lì', 'stand'], '冬': ['dōng', 'winter'], '末': ['mò', 'tip, end'], '生': ['shēng', 'life; be born'], '同': ['tóng', 'same, together'], '名': ['míng', 'name'],
    '合': ['hé', 'combine, join'], '竹': ['zhú', 'bamboo'], '交': ['jiāo', 'cross; hand over'], '冰': ['bīng', 'ice'], '羽': ['yǔ', 'feather'], '村': ['cūn', 'village'],
    '辛': ['xīn', 'bitter; toil'], '坐': ['zuò', 'sit'], '赤': ['chì', 'red; bare'], '血': ['xuè', 'blood'], '丁': ['dīng', 'a nail; a grown man'],
    // v0.11 十三筆的字
    '毛': ['máo', 'hair, fur'], '元': ['yuán', 'origin; first'], '尤': ['yóu', 'especially; outstanding'], '巴': ['bā', 'cling to; long for'],
    '公': ['gōng', 'public; fair'], '允': ['yǔn', 'permit, consent'], '幻': ['huàn', 'illusion'], '兄': ['xiōng', 'elder brother'],
    '他': ['tā', 'he; other'], '去': ['qù', 'go away, leave'], '幼': ['yòu', 'young'], '世': ['shì', 'world; generation'], '出': ['chū', 'go out'],
    // 只給看的字：塗、序章的「九九歸」與例字
    '塗': ['tú', 'smear, scrawl'], '九': ['jiǔ', 'nine'], '歸': ['guī', 'return'], '林': ['lín', 'woods'], '地': ['dì', 'ground'], '是': ['shì', 'is'],
  };
  R.mean = (ch) => R.MEAN[ch] || null;
  R.meanText = (ch) => { const m = R.MEAN[ch]; return m ? m[0] + ' · ' + m[1] : ''; };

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
    '合': { tier: 1, fx: 'pull', r: 5, stun: 0.8, desc: '合：把五格內的敵聚到身邊，暈一下：接一個大' },   // v0.9 原本是「于」（「在」的意思是簡體用法，繁體寫「於」）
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
  // 英文版（v0.5）：招的說明
  const CHAR_EN = {
    '大': 'A ring of ink bursts out around you and pushes nearby enemies away',
    '口': 'A box closes around you for 5 s, blocking enemies and ink',
    '寸': 'Inch-force: 70 damage to the nearest enemy',
    '三': 'Three horizontal bolts fly forward, piercing everything in line',
    '土': 'An earth wall rises in front of you for 8 s, blocking enemies and ink; strokes that charge into it are stunned 1.5 s',
    '上': 'Leap 4.5 cells forward: untouchable in the air, the landing hurts enemies around you',
    '下': 'A heavy blow in front of you: big damage and a 1 s stun',
    '千': 'Sixteen ink needles fire in every direction',
    '川': 'A wide wave surges forward and washes enemies back 3.5 cells',
    '才': 'Talent: recover 30 ink',
    '干': 'Shield: nothing can hurt you for 1.5 s',
    '合': 'Gather: pull enemies within 5 cells to you and stun them; follow up with 大',
    '刃': 'Blade: cleave the area in front of you for 48 damage',
    '子': 'Leave an ink 子 (child) as a decoy; it bursts after 4 s or when broken',
    '夕': 'Dusk: enemies move at 40% speed for 2.5 s',
    '久': 'Endurance: recover 15 HP',
    '巾': 'Wipe: erase all enemy ink on the page (wind-ups, pools, flung ink)',
    '中': 'Bullseye: 40 damage to each of the three nearest enemies',
    '太': '大 plus a dot: a bigger, heavier ring of ink',
    '天': 'Four bolts fall from the sky on the four nearest enemies',
    '木': 'Take root: enemies within 3 cells are held for 2.5 s',
    '火': 'Fire burns at your feet for 4 s, 14 damage per second',
    '文': 'Correct the nearest wrong character and it fights for you for 10 s; with none nearby, close strokes and dots are stunned 2 s',
    '不': 'Nothing can hurt you for 2.5 s; ink that touches you is wiped away',
    '王': 'Royal awe: enemies within 5 cells flee for 3 s; character enemies are also stunned 1.5 s',
    '牛': 'Charge 5 cells forward, untouchable, knocking enemies aside',
    '斤': 'Axe: cleave a wide area in front of you for 60 damage',
    '本': 'Back to the root: recover 30 HP',
    '平': 'Pacify: erase all enemy ink on the page and recover 10 HP',
    '玉': '王 plus a dot: 40 points of jade armor for 8 s, taken before ink',
  };
  for (const ch in CHAR_EN) R.CHARS[ch].descEn = CHAR_EN[ch];
  R.START_CHARS = ['大', '口', '寸'];
  R.MATCH_R = 10;     // 二維：這麼近的錯字，寫出它的字就「正」了它

  // ---------- 一維 ----------
  // 敵沿著線從兩頭來，誰也越不過誰；只有最前面那一個寫得到。寫錯一筆就從頭寫，空檔 stall 息，面前的敵往前衝 surge 格。
  R.LINE = {
    y: 7, stop: 0.8, gap: 0.95, hit: 6, hitCd: 1.3, speed: 4, stall: 0.45, surge: 0.6, form: 0.5,
    // 分三段（v0.10，使用者要的：每章的關太少；線捲成圈的那個閉環分三段，每段 120°）：起只從右邊來、一筆的字；
    // 承兩頭來、兩筆的字；合多一筆、三筆的字（使用者：每段不同的字，最後一段多一筆），圈裡隱約出現紙面（替二維鋪墊）。
    // 每段兩陣，段與段之間線停在那個角度轉場、存一次檔。v0.9.5 以前一章四陣 44 個字，現在六陣 50 個
    arcs: [
      { name: '起', en: 'Opening', ja: '起', deg: 120,
        lore: '線的頭一段：敵只從右邊來，都是一筆的字。照筆順寫，寫完線捲起三分之一。', loreEn: 'The first stretch of the line: enemies come only from the right, each a single stroke. Write them in order; when they are gone, the line curls a third of the way round.', loreJa: '線の最初の一段：敵は右からだけ、どれも一画の字。筆順どおりに書けば、線が三分の一まで巻く。',
        waves: [
          { chars: '一丨丿', n: 6, sides: 'R', every: 1.8, spd: [0.9, 1.15] },
          { chars: '一丨丿丶乀', n: 8, sides: 'R', every: 1.65, spd: [0.95, 1.2] },
        ] },
      { name: '承', en: 'Development', ja: '承', deg: 240,
        lore: '第二段：敵從兩頭來，都是兩筆的字（二、十、人、八、入、卜）。左右轉身，別讓背後那一個貼上來。', loreEn: 'The second stretch: enemies come from both ends, every one a two-stroke character (二 十 人 八 入 卜). Turn left and right, and don’t let the one behind you close in.', loreJa: '二段目：敵は両端から来て、どれも二画の字（二・十・人・八・入・卜）。左右に向きを変え、背後の敵を寄せつけない。',
        waves: [
          { chars: '二十卜', n: 8, sides: 'LR', every: 1.6, spd: [0.95, 1.25] },
          { chars: '二十人八入卜', n: 10, sides: 'LR', every: 1.45, spd: [1.0, 1.35] },
        ] },
      // 合：多一筆，三筆的字（v0.10 使用者：「一維每個階段不同的字，最後一個階段增加一點筆畫多一個的字」）。
      // 只用 1–5 鍵寫得出的三筆字就這九個，都已核過筆順；大、土、三、上、下、千、川到了第二章是招，先在線上寫過
      { name: '合', en: 'Closing', ja: '合', deg: 360,
        lore: '第三段：多一筆，都是三筆的字（大、土、三、下……），其中好幾個到了第二章就是你的招。正完最後一個，線首尾相接，圈出一張紙。', loreEn: 'The third stretch: one stroke more, every one a three-stroke character (大 土 三 下 …); several become your spells in chapter 2. Correct the last one and the line meets itself, enclosing a page.', loreJa: '三段目：一画ふえて、どれも三画の字（大・土・三・下……）。そのいくつかは第二章であなたの技になる。最後の一字を正せば、線の端と端がつながり、一枚の紙を囲む。',
        waves: [
          { chars: '三土下大上', n: 8, sides: 'LR', every: 2.2, spd: [0.85, 1.15] },
          { chars: '干工土大三上下千川', n: 9, sides: 'LR', every: 2.0, spd: [0.9, 1.2] },
        ] },
    ],
  };
  R.LINE.waves = R.LINE.arcs.reduce((a, x) => a.concat(x.waves), []);   // 一章全部的陣（檢查、規格書的表用）

  // ---------- 二維：敵 ----------
  // dim：維數（0 點、1 筆、2 字、3 塗）。hp、spd（格／息）、r、touch（碰到的傷）、dmg（招的傷）、ink（死後掉的墨）
  R.FOES = {
    '丶': { dim: 0, name: '墨點', hp: 14, spd: 3.0, r: 0.3, touch: 6, ink: 3 },   // v0.13.18 咬一口就散（foes.js 的 update）；斃了才掉墨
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
    '塗': { dim: 3, name: '塗', hp: 560, spd: 0.8, r: 1.5, touch: 10, ink: 0, act: 'boss', fling: 6, dots: 4, dotCap: 12, sweepCost: 0.03 },   // v0.13.19 sweepCost：躲過一次降維（那一掃沒打到人），塗自己淡一層、掉命上限的這麼多，最少留 1（最後一下留給人）：死在這裡的不是挨得重，是仗拖得長（§2.51）   // v0.13.16 灑墨點 6 → 4、場上滿 16 → 12 就不灑：莫比烏斯環上掉的命多半來自它灑的墨點（§10 第 20 輪），傷改從看得到前兆的甩墨、降維、墨池來   // v0.13.4 一千 → 五百六：筆要寫成字才落實，出手慢了，塗打得太久（§10 第 14 輪）
  };
  // 兩個敵碰在一起、湊得成字就合（敵的升維）：鍵是兩個字照 Unicode 排好接起來
  R.MERGE = { '一丨': '十', '丿乀': '人', '一人': '大', '一十': '土' };
  R.mergeKey = (a, b) => (a < b ? a + b : b + a);
  R.MERGE_R = 1.0; R.MERGE_T = 1.4; R.MERGE_CAP = 2;

  // ---------- 二維：三關（正面、背面、莫比烏斯環） ----------
  // mirror：紙背，敵都是透過來的反字（左右相反），撇看起來像捺；mobius：紙條扭半圈頭尾相接，往一個方向走 L 格回到原處、上下顛倒
  R.PAGES = [
    { name: '正面', en: 'Front', lore: '紙的正面。散筆只沿自己那一條線衝；第三陣起，筆碰在一起會合成錯字。', loreEn: 'The front of the page. Stray strokes charge only along their own line; from the third wave, strokes that touch merge into wrong characters.', waves: [{ '丶': 6, '一': 2 }, { '丶': 6, '丨': 2, '一': 1 }, { '一': 2, '丨': 2, '丶': 6 }, { '丿': 2, '乀': 2, '丶': 6, '口': 1 }, { '一': 2, '丨': 2, '丿': 1, '乀': 1, '丶': 8, '寸': 1 }] },
    { name: '背面', en: 'Back', mirror: true, lore: '力透紙背：正面的墨透了過來，字都是反的；丿看起來成了捺，要用捺打它。', loreEn: 'Through the page: ink from the front bleeds through, so every character is mirrored. A 丿 now lies like a 捺: strike it with the right-falling stroke.', waves: [{ '口': 1, '寸': 1, '丶': 6, '丿': 1 }, { '干': 1, '刃': 1, '丶': 6, '乀': 2 }, { '巾': 1, '夕': 1, '子': 1, '丶': 8, '一': 1 }, { '口': 1, '大': 1, '土': 1, '丶': 8, '丿': 1, '乀': 1 }] },
    { name: '莫比烏斯環', en: 'Möbius Strip', mobius: true, boss: '塗', lore: '紙條扭半圈、頭尾接起來：只剩一面、一條邊。往一個方向一直走，會回到原處，上下顛倒。', loreEn: 'A strip with a half twist, its ends joined: one side, one edge. Keep walking one way and you come back upside down.', waves: [{ '塗': 1 }] },
  ];
  R.MOBIUS = { L: 32 };   // 環的一圈有多長（格）；走兩圈才回到原來的正反
  R.WAVE_LEFT = 3; R.WAVE_MAX_T = 25;

  // ---------- 三維：正方體與超正方體的八個胞 ----------
  // 每一關是一個正方體（x、y、z 各 14 格，y 往下）。人在自己那一張紙上寫筆，只打前後 slice 以內的敵；寫出敵身上的字，字飛過去正了它。
  // 第一個正方體寫完，才看出它是超正方體（正八胞體）的一個胞；其餘七個胞一個一個寫過去。
  // 八個胞照先天八卦取名：相對的胞（±x、±y、±z、±w）正是八卦相對的四組——天地定位，山澤通氣，雷風相薄，水火不相射（《說卦傳》）。
  R.SPACE = {
    X: 14, Y: 14, Z: 14, camBack: 8, speed: 5, depthSpeed: 5, slice: 1.0, startZ: 1.5,
    dashSpd: 17, matchRange: 30,
    chars4: '中月水手方尺木火王天文不牛太斤五六井片友分父', chars5: '永可用古石打本平玉主半左正史立冬末生',   // v0.9 各加七個新字
    chars4x: '毛元尤巴公允幻', chars5x: '兄他去幼世出',   // v0.11 十三筆的字：通透、爐火純青的三維、四維，三成的敵帶這些字（R.EXTRA.share）
    float: { hp: 30, spd: 1.1, side: 1.0, r: 0.55, touch: 6, touchCd: 1.6 },
    shoot: { hp: 40, spd: 1.2, r: 0.6, every: 3.4, orb: 7, dmg: 10 },
    dot: { hp: 14, spd: 2.0, r: 0.3, touch: 4, touchCd: 1.5 },   // v0.13.17 起咬一口就散（space.js 的 splat()），touchCd 用不到了（留著給舊的說明與資料表）
    spawnGap: 1.8,       // 兩個字之間隔這麼久出場（墨點 0.35 息）
    settle: 1.0,         // v0.13.26 一胞、一段寫完：最後一個敵倒下以後停這麼久（蓋印）再轉場，同二維一關寫完那一息
    boss: { hp: 420, shields: 4, every: 4.0, volley: 3, spawn: 10, spawnN: 1, sweep: 12, sweepSpd: 7, hole: 4, regrow: 14 },
    // 八個胞：照走的順序（相鄰的胞共用一個面，所以每一步都走得過去）。cell：在超正方體裡是哪一個（軸與正負）
    CELLS: [
      { name: '坤', nat: '地', cell: ['w', -1], en: 'Earth', pinyin: 'Kūn', lore: '一個正方體。前後左右上下，都寫得到。', loreEn: 'A cube. Forward, back, left, right, up and down: all within reach.', waves: [{ float: 4, dots: 3 }, { float: 5, dots: 4 }] },
      { name: '震', nat: '雷', cell: ['x', -1], en: 'Thunder', pinyin: 'Zhèn', twist: 'thunder', lore: '雷：紅圈圈住的那一柱，一息後落雷，貫穿前後。往旁邊走開。', loreEn: 'Thunder: the red-circled column is struck a second later, front to back. Step aside.', thunder: { every: 2.6, r: 1.5, warn: 1.0, dmg: 12 }, waves: [{ float: 4, shoot: 1, dots: 3 }, { float: 4, shoot: 2, dots: 4 }] },
      { name: '坎', nat: '水', cell: ['y', -1], en: 'Water', pinyin: 'Kǎn', twist: 'fog', lore: '水：水氣裡六格以外看不清，人也走得慢。', loreEn: 'Water: beyond six cells the mist hides everything, and you move slowly.', fog: 6.5, slow: 0.75, waves: [{ float: 5, dots: 4 }, { float: 4, shoot: 2, dots: 5 }] },
      { name: '艮', nat: '山', cell: ['z', -1], en: 'Mountain', pinyin: 'Gèn', twist: 'mountain', lore: '山：兩道牆隔開前後，只能從洞裡穿過去；射來的墨也被牆擋住。', loreEn: 'Mountain: two walls divide the depth; pass only through their holes. They stop flung ink too.', walls: [{ z: 5, hole: [2, 7, 6, 11] }, { z: 9.5, hole: [8, 2, 12, 6] }], waves: [{ float: 4, shoot: 2, dots: 4 }, { float: 5, shoot: 2, dots: 5 }] },
      { name: '巽', nat: '風', cell: ['x', 1], en: 'Wind', pinyin: 'Xùn', twist: 'wind', lore: '風：一陣一陣把你往一邊吹，風向會變。', loreEn: 'Wind: gusts push you sideways, and the wind changes direction.', wind: { spd: 2.4, every: 5 }, waves: [{ float: 5, shoot: 1, dots: 5 }, { float: 5, shoot: 2, dots: 6 }] },
      { name: '離', nat: '火', cell: ['y', 1], en: 'Fire', pinyin: 'Lí', twist: 'fire', lore: '火：一段深度燒起來（先紅一息）：按 Q 或 E 往前後躲開。', loreEn: 'Fire: a stretch of depth catches fire (red for a second first): use Q or E to step out of it.', fire: { every: 3.0, len: 3, warn: 1.2, burn: 3.2, dps: 9 }, waves: [{ float: 5, shoot: 2, dots: 5 }, { float: 6, shoot: 2, dots: 6 }] },
      { name: '兌', nat: '澤', cell: ['z', 1], en: 'Lake', pinyin: 'Duì', twist: 'mirror', lore: '澤：水面如鏡，一切左右相反。字是反的；你的撇打的是捺的那條線。', loreEn: 'Lake: the water is a mirror and left and right are reversed. Characters are mirrored; your 撇 strikes along the 捺 line.', waves: [{ float: 5, shoot: 2, dots: 5 }, { float: 6, shoot: 3, dots: 6 }] },
      { name: '乾', nat: '天', cell: ['w', 1], en: 'Heaven', pinyin: 'Qián', twist: 'boss', boss: true, lore: '天：最外面那個胞。塗在這裡，四面字盾。', loreEn: 'Heaven: the outermost cell. 塗 waits here behind four character shields.', waves: [{ boss: true }] },
    ],
    rewardAfter: [1, 3, 5],   // 寫完第二、四、六個胞後悟一門筆法（三維不出字）
  };

  // ---------- 四維（樣板） ----------
  // 超正方體的內部：x、y、z、w 各 14 格。畫面是你所在那個 w 的三維截面（就是一個正方體）；別的 w 上的敵畫成影子（偏紅是 w 小、偏藍是 w 大）。
  // 筆只打你這一張紙、而且同一個 w 上的敵（|Δz| ≤ 1、|Δw| ≤ wSlice）；寫字搆得到任何 w。Y／U 走 w（v0.4 第一版是按住 Q 加空白／B，使用者嫌鍵太多太遠）。
  R.HYPER = {
    N: 14, wSlice: 1.0, wSpeed: 4.5, ghost: 7,
    float: { wspd: 0.8 }, dot: { wspd: 1.6 },
    // 分三段（v0.10，跟一維的起承合首尾呼應；使用者之後另想四維的方案，這是暫定）：入（在 w 上走熟）、遊（射墨的字散在別的 w）、歸（塗與沿 w 的降維）
    levels: [
      { name: '入', nat: '樣板', en: 'Entry', natEn: 'prototype', ja: '入', natJa: '試作', twist: '4d',
        lore: '超正方體的裡面。紅影在 w 小的那邊（按 Y 過去）、藍影在 w 大的那邊（按 U 過去）：先在 w 上走熟。', loreEn: 'Inside the tesseract. Red ghosts are toward smaller w (press Y), blue ghosts toward larger w (press U): first get used to walking along w.', loreJa: '超立方体の内側。赤い影は w の小さいほう（Y で行く）、青い影は w の大きいほう（U で行く）：まず w の上を歩き慣れる。',
        waves: [{ float: 3, dots: 3 }, { float: 4, dots: 3 }] },
      { name: '遊', nat: '樣板', en: 'Roaming', natEn: 'prototype', ja: '遊', natJa: '試作', twist: '4d',
        lore: '射墨的字散在不同的 w 上：筆打不到影子，看影子寫它的字，字照樣飛得過去。', loreEn: 'Ink-throwers are spread across w. Strokes miss a ghost, but write its character from its shadow and the character still flies to it.', loreJa: '墨を飛ばす字が別々の w に散らばる。画は影に届かないが、影を見て字を書けば、字は飛んでいく。',
        waves: [{ float: 3, shoot: 2, dots: 3 }, { float: 4, shoot: 2, dots: 4 }] },
      { name: '歸', nat: '樣板', en: 'Return', natEn: 'prototype', ja: '帰', natJa: '試作', twist: '4d',
        lore: '塗在這裡：字盾散在不同的 w 上；沿 w 壓過來的降維，躲進金色方盒子。寫完就九九歸一。', loreEn: '塗 is here, its shields spread across w; when the sweep comes along w, hide in the gold box. Finish, and nine nines return to one.', loreJa: '塗はここに：字の盾は別々の w に散る。w に沿って押し寄せる次元下げは、金色の箱に隠れる。書き終えれば九九帰一。',
        waves: [{ boss: true }] },
    ],
    boss: { hp: 300, shields: 3, every: 4.4, volley: 3, spawn: 12, spawnN: 1, sweep: 13, sweepSpd: 4, hole: 5, regrow: 14 },
  };

  // ---------- 視角（三維、四維；v0.9.4，使用者要的：只能從身後看，很多攻擊不好躲） ----------
  // 鏡頭望著注視點、往後退 dist 格：yaw 往旁邊轉（負的是從右後方看）、pitch 往下看多少（弧度）、zoom 注視點那一層一格是幾倍 T、
  // follow 注視點在紙面上跟人多緊（0 停在正中、1 就在人身上）、ahead 注視點在人前面幾格、followZ 深度上跟人多緊（不跟時停在 cz）。
  // 身後就是 v0.9.3 以前的鏡頭，一個數都沒動。V 鍵或右上的「視角」鈕依序換，記在 xieyi.zhan.view。
  // 取景：人在正方體裡的哪裡，人後一格到最深處的範圍，以紙面半寬、半高為 1：高處最多寬 0.88、高 1.18，斜側寬 0.68、高 1.23
  // （人走到最邊上時，正方體近處的角伸進上下的介面一點；鏡頭拉遠，透視淡一點，近處才不會撐爆。見 docs/SPEC.md §2.26）
  R.VIEWS = [
    { key: 'back', name: '身後', en: 'Behind', ja: '背後', tip: '從身後平看：上下左右最清楚', tipEn: 'From behind, level: up, down, left and right are clearest', tipJa: '背後から水平に：上下左右がいちばん見やすい',
      yaw: 0, pitch: 0, dist: 8, zoom: 1, follow: 0.55, ahead: 0, followZ: 1, cz: 0 },
    { key: 'high', name: '高處', en: 'Above', ja: '俯瞰', tip: '從高處往下斜看：前後拉開成上下，飛墨、火、雷離你多遠一眼看得出', tipEn: 'From above: depth opens up into up and down, so you can see how far ink, fire and lightning are', tipJa: '上から斜めに：前後が上下に開き、飛ぶ墨・火・雷との距離がひと目でわかる',
      yaw: 0, pitch: 0.7, dist: 24, zoom: 0.7, follow: 0.3, ahead: 3, followZ: 0.5, cz: 7.7 },
    { key: 'side', name: '斜側', en: 'Side', ja: '斜め', tip: '從右後方斜看：前後拉開成左右，看得出誰在你這一張紙上', tipEn: 'From the back right: depth opens up into left and right, so you can see who is on your sheet', tipJa: '右後ろから斜めに：前後が左右に開き、自分の紙の上に誰がいるかわかる',
      yaw: -0.8, pitch: 0.3, dist: 40, zoom: 0.64, follow: 0.25, ahead: 2.5, followZ: 0.4, cz: 7.7 },
  ];

  // 繞著看（v0.9.5，使用者同意的折衷）：打仗時視角用 V 換三種，手不必離開鍵盤；要自由看就暫停、按「看看四周」或方向鍵，
  // 停著拖曳畫面繞著看；打仗中也可以在畫面上按住拖曳偷看一眼，放開就彈回。偏移加在選定的視角上：
  // 拖過整個畫面寬轉 yaw 2.4 弧度、高轉 pitch 1.6；方向鍵一下 0.15。總角度夾在 yaw ±1.45（不轉到紙的背面，筆跡才不會反過來）、
  // pitch −0.15–1.3（略低於平看到幾乎正上方）。繞得越開（偏到 widen 弧度就全退），鏡頭往 wide 的取景退，近處的角才不會撐爆
  R.ORBIT = { yaw: [-1.45, 1.45], pitch: [-0.15, 1.3], dragYaw: 2.4, dragPitch: 1.6, step: 0.15, widen: 0.5, wide: { dist: 40, zoom: 0.62, follow: 0.25, ahead: 2.5, followZ: 0.4, cz: 7.7 } };

  R.LOOP = { hp: 0.35, dmg: 0.2, count: 0.25, spd: 0.08 };   // 續卷：每多一卷，敵的命、傷、數目、快各加這麼多

  // ---------- 悟 ----------
  R.BOONS = {
    '筆力': { max: 5, desc: '十筆的傷害 +20%', en: 'Brush Force', descEn: '+20% damage for all ten strokes' },
    '墨池': { max: 4, desc: '墨的上限 +20', en: 'Ink Well', descEn: '+20 maximum ink' },
    '研墨': { max: 3, desc: '墨回得快三成', en: 'Grinding Ink', descEn: 'Ink recovers 30% faster' },
    '心正': { max: 2, desc: '心正則筆正：提筆前的空檔寬 0.15 息，成字每筆少耗一墨', en: 'Upright Heart', descEn: '"An upright heart makes an upright brush": 0.15 s longer pause before a character is cast, and each stroke of a spell costs 1 less ink' },
    '骨力': { max: 4, desc: '命的上限 +20，並回 20', en: 'Bone Strength', descEn: '+20 maximum HP, and recover 20' },
    '飛白': { max: 1, desc: '閃身時拖出一道飛白，掃過的敵傷 12；閃的空檔少三成', en: 'Flying White', descEn: 'A dash leaves a dry-brush streak that deals 12 damage; dash cooldown 30% shorter' },
    '藏鋒': { max: 2, desc: '點的傷害加五成', en: 'Hidden Tip', descEn: '+50% dot damage' },
    '長鋒': { max: 2, desc: '筆長兩成', en: 'Long Tip', descEn: 'Strokes reach 20% farther' },
    '一氣呵成': { max: 1, desc: '成字後三息內再成一個字，不耗墨', en: 'In One Breath', descEn: 'A character cast within 3 s of the last one costs no ink' },
  };

  // ---------- 人 ----------
  R.P = {
    hp: 100, ink: 60, speed: 5, r: 0.38,
    dashT: 0.16, dashSpd: 17, dashIframe: 0.24, dashCd: 0.7,
    strokeCd: 0.2, gap: 0.55, hold: 1.65, bufMax: 6,   // gap：寫完一個字停這麼久就成字；hold：寫到一半停下來，筆跡最多留這麼久（v0.13.4 筆先是虛的，殘筆留太久會把下一個字劫走：3 → 1.65 息，故事、入門照 extWait 多留）
    inkRegen: 6, inkDelay: 1.2, inkArmor: 0.6, inkPerStroke: 4,
    clearHeal: 15, bossHeal: 40, ascendHeal: 999,   // 見塗之前多回一些；升維：命回滿
  };

  // 難度：敵的命、傷、數目、快，與人的墨回、回命。
  // 難度指數＝「傷害壓力」：同一雙手，要打的總量 × 挨打的頻率 ÷ 自己回得多快 —— 命 × 傷 × 數目 × 快 ÷（墨回 × 回命），以困難為 100。
  // 通透 68、入門 38，約是每筆 0.18、0.28、0.5 息三種手速的倒數比（5.6 : 3.6 : 2）：三種人在各自的難度下吃的苦頭差不多（docs/SPEC.md §2.13、§10）。
  // v0.6 改名（使用者定）：簡單 → 入門、一般 → 深造（v0.11.11 使用者改成「通透」，呼應「力透紙背」的透）、困難 → 爐火純青，另加「故事」（約爐火純青的 18%，只為看完一卷）。鍵名不動，舊存檔讀得到。
  // 指數（R.diffIndex）只給開發與測試看，使用者要玩家看不到：按鈕、說明、狀態列都不寫。cd：字帖那一格的進度條跑完要幾息（v0.13.13，§2.45）。
  R.DIFF = {
    // 故事：v0.6 是 18，v0.10.2 使用者要「再降一些，大概是 8/100」——命 0.7→0.5、傷 0.55→0.4、數 0.9→0.85、快 0.88→0.85，指數 8；
    // v0.10.3 使用者定「敵人速度 x0.6」：快 0.85→0.6（走得慢，出招與一維出陣的間隔也跟著拉長），壓力 0.102，指數 6
    // v0.13.11 使用者要再降一級：故事 4 → 3（命 0.5→0.4、傷 0.4→0.35；快 0.45 是使用者定的不動）、入門 30 → 25（命 0.78→0.7、傷 0.75→0.7）
    story: { name: '故事', foeHp: 0.35, foeDmg: 0.3, count: 0.85, spd: 0.45, inkRegen: 1, heal: 1, cd: 2, extWait: 2, solid: 0.3, mercy: true, desc: '只為把一卷看完。敵的命三成五、傷三成、數目八成五、快慢四成五。寫錯一筆只散那一筆，前面寫對的留著。', en: 'Story', descEn: 'Just to see the scroll through. Enemies have 35% HP, deal 30% damage, come 15% less often and move at 45% speed. A wrong stroke falls away on its own; the strokes before it stay.' },
    easy: { name: '入門', foeHp: 0.7, foeDmg: 0.7, count: 0.93, spd: 0.95, inkRegen: 1, heal: 1, cd: 2.5, extWait: 1, solid: 0.6, mercy: true, desc: '給一筆要想半秒的人。敵的命七成、傷七成、數目九成三、快慢九成五。寫錯一筆只散那一筆，前面寫對的留著。', en: 'Beginner', descEn: 'For someone who needs half a second per stroke. Enemies have 70% HP, deal 70% damage, come 93% as many and move at 95% speed. A wrong stroke falls away on its own; the strokes before it stay.' },
    normal: { name: '通透', foeHp: 1.07, foeDmg: 1.05, count: 1, spd: 1.03, inkRegen: 1, heal: 1, cd: 3, desc: '照筆陣圖寫。', en: 'Advanced', descEn: 'For a steady hand.' },
    hard: { name: '爐火純青', foeHp: 1.15, foeDmg: 1.25, count: 1.1, spd: 1.08, inkRegen: 1, heal: 1, cd: 3.5, desc: '敵的命多一成五、傷多兩成五、數目多一成、快近一成。', en: 'Mastery', descEn: 'Enemies have 15% more HP, deal 25% more damage, come 10% more often and move almost 10% faster.' },
  };
  // 寫過的字要等（v0.13.13，使用者：「從第二章開始，下方每個可以寫的字，每寫完一個，當前字都有一個進度條，進度條跑完了才能寫同一個字」
  // 「進度條速度和難度相關」）：二維起字帖那一列的每個字（招、錯字、三維四維敵身上的字、這一關字表裡的字）寫成一次，那一格的條從空跑到滿，
  // 要 R.DIFF 的 cd 息（故事 2、入門 2.5、通透 3、爐火純青 3.5，難度越高越慢；第一版 2.5／3.5／4.5／6 在莫比烏斯環的塗擋住連著出招，§10 第 18 輪）；沒跑完寫成的那幾筆散掉。斃敵讓每一條往前跑 kill 條長
  // （v0.6 使用者說的「擊敗敵人時能回一點」留著）。取代 v0.6 的「每字十次」（R.USE，§2.21）：一格只一個指標，免得十次與冷卻兩套一起卡人。
  R.CD = { kill: 0.25 };
  // 塗露出來時（三維：字盾全破；二維：甩墨前泛紅蓄勢的那一下）打在它身上的傷乘這個數。v0.6 平衡走的路：讓手速在頭目戰也算數——
  // 露出來的那段時間裡寫得快的人打得多（§10）。不進難度指數：指數算的是敵給人的壓力，這是人給敵的。
  R.EXPOSED = 2;
  // v0.13.4 成字才落實（使用者：玩家不能只靠單筆禦敵）：筆先是虛的，寫成這一關字表裡的字，這幾筆才在原處落實；
  // 每一筆的威力乘 1 + per × 字的筆數（三筆字 1.75 倍、四筆 2 倍、五筆 2.25 倍）：補回要寫完整個字才出手的慢，也讓多筆的字值得寫
  R.SOLID = { per: 0.25 };   // R.DIFF 的 mercy（故事、入門，v0.13.4 使用者選乙）：寫到一半、新的一筆接不上，只散那一筆，前面寫對的留著。寫好的字還接得成更長的字時多等幾個空檔再落實：R.DIFF 的 extWait（故事 2、入門 1，手慢的才寫得出「十」後面的「土」；通透、爐火純青 0，接著寫的人不用等）
  R.pressure = (d) => d.foeHp * d.foeDmg * d.count * d.spd / (d.inkRegen * d.heal);
  R.diffIndex = (k) => Math.round(100 * R.pressure(R.DIFF[k]) / R.pressure(R.DIFF.hard));

  // ---------- 日文版（v0.7） ----------
  // 日本也寫漢字、也有書道，所以日文版不只翻介面：字義給音讀・訓讀，筆畫用日本書道的叫法（横画、縦画、左払い、右払い、点、はね、折れ）。
  // 筆順照舊是教育部標準（使用者定：全部照台灣筆順，只在說明裡註明）。對《筆順指導の手びき》（KanjiVG）核過 56 字：
  // 順序不同的只有王（日本 横→縦→横→横；這裡 横→横→縦→横）與含王的玉、主；方、文的第一筆日本寫成短豎，仍按 4；子、月、手只是筆型的叫法不同。
  const STROKE_JA = {   // 名、十筆列的短名、怎麼寫、性質、出處
    H: ['横画', '横', '左から右へ、ほぼ水平に、少し右上がりに。', '長い：いちばん遠くまで届く', '「千里の陣雲のごとし」（筆陣図）'],
    S: ['縦画', '縦', '上から下へ、まっすぐ下ろす。', '絡む：当てた敵は 1.2 秒のあいだ四割遅くなる', '「万歳の枯藤のごとし」（筆陣図）'],
    P: ['左払い', '左払', '右上から左下へ払い、筆を抜く。', '断つ：字の敵と塗に 1.5 倍', '「陸に犀象を断つがごとし」（筆陣図）'],
    D: ['点', '点', '短く押さえて、すぐ離す。墨の一滴。', '重い：いちばん強い一打。溜めを断ち切る', '「高峰の墜石のごとし」（筆陣図）'],
    N: ['右払い', '右払', '左上から右下へ、だんだん強く押さえ、平らに送り出す。', '押す：当てた敵は 1.5 マス退く', '「崩浪雷奔のごとし」（筆陣図）'],
    T: ['はね上げ', 'はね', '左下から右上へ、短く速く跳ね上げる。', '跳ね：速く書ける。当てた敵は 0.5 秒ひるむ', '永字八法の「策」'],
    G: ['縦はね', '縦はね', 'まっすぐ下ろし、下で左上へはねる。', '鉤：当てた敵を引き寄せる', '永字八法の「趯」'],
    Z: ['横折れ', '折れ', '横に引き、角で止めて、縦に下ろす。', '折れ：1.5 倍', '「屈折は殺戮なり」（王羲之）'],
    J: ['横折れはね', '折はね', '横に引き、下ろして、左上へはねる。', '折れて鉤：重く、しかも引き寄せる', '「勁弩の筋節のごとし」（筆陣図）'],
    W: ['横払い', '横払', '短い横から、左下へ払う。', '掠める：敵を払いのける', '永字八法の「掠」'],
    U: ['縦曲がりはね', '曲はね', 'まっすぐ下ろし、角を丸く右へ曲げ、最後に上へはねる。', 'すくう：敵を引き寄せ、一秒絡める', '「百鈞の弩の発するがごとし」（筆陣図「乙」）'],
    X: ['左払い折れ', '払折', '左下へ払い、折り返して右上へ上げる。', '折り返し：字の敵に三割増し。当てた敵は一瞬ひるむ', '「往くとして収めざるなし」（米芾）'],
    L: ['縦折れ', '縦折', 'まっすぐ下ろし、角で止めて、右へ引く。', '折れ：1.5 倍、一マス押し返す', '「垂るるとして縮めざるなし」（米芾）'],
  };
  for (const k in STROKE_JA) { const [ja, shortJa, howJa, traitJa, loreJa] = STROKE_JA[k]; Object.assign(R.STROKES[k], { ja, shortJa, howJa, traitJa, loreJa }); }
  const DIMS_JA = {
    0: ['序章', '零次元 · 点', '点が一つあるだけ。まず十種の画の形を覚え、次に筆順どおりに画を字へ組む。最後に「一」を書くと、点が線に伸びる。'],
    1: ['第一章', '一次元 · 線', '世界は一本の線。敵は左右から来る。いちばん前の敵の字を書く。書いているうちに線は曲がり、端と端がつながる。'],
    2: ['第二章', '二次元 · 面', '輪が紙を囲む：上下左右に動け、十画がすべて開く。紙には表と裏、そして片面しかないメビウスの帯。紙に折り目がにじみ出る。'],
    3: ['第三章', '三次元 · 立体', '紙が折り目に沿って立方体に折れ、あなたはその中にいる。Q で前へ、E で後ろへ（スペースと B でも可）。V で視点を変える（背後・俯瞰・斜め）。この立方体は超立方体の八つの胞の一つにすぎない。'],
    4: ['第四章', '四次元 · 超立体（試作）', '八つの胞が超立方体に閉じ、あなたはその内側へ入る。方向がもう一つ増える w：Y で w の小さいほうへ、U で大きいほうへ。Q と E は前後のまま。はっきり見えるのは、いま居る層の三次元の切り口だけ。別の w にあるものは、影しか残らない。'],
  };
  for (const d in DIMS_JA) { const [chapterJa, ja, loreJa] = DIMS_JA[d]; Object.assign(R.DIMS[d], { chapterJa, ja, loreJa }); }
  const ACH_JA = {
    '由點及線': ['点から線へ', '序章を書き終える：「永」で漢字に慣れ、「九九帰一」の「一」を書き足し、点が線に伸びた'],
    '由線及面': ['線から面へ', '第一章を書き終える：線の端と端がつながって輪になり、面を囲んだ'],
    '力透紙背': ['紙背に透る', '紙の表を書き抜いて、裏に達した'],
    '由面及體': ['面から立体へ', 'メビウスの帯の上で塗を散らし、第二章を書き終える：紙が立方体に折れた'],
    '眼觀六路': ['六路を見る', '三次元で上下左右前後の六方向を、戦いながらそれぞれ 25 マス歩いた'],
    '耳聽八方': ['八方を聴く', '超立方体の八つの胞をすべて書き終える：第三章を終えた'],
    '心領神會': ['心で会得', '第四章（四次元の試作）を書き終える：見えない次元を、心で推し量った'],
    '一字不差': ['一字違わず', '第一章の三段（起・承・合）を一画も書き損じずに書き終える'],
    '表裡如一': ['表裏一体', 'メビウスの帯を同じ向きに二周歩く：表が裏で、元の面に戻ってくる'],
    '毫髮無傷': ['毛ほどの傷もなく', '第二章以降のどれか一面を、一度も攻撃を受けずに書き終える'],
    '登堂入室': ['堂に升り室に入る', '上級と達人だけで一巻を書き終える（物語・入門を使わない）'],
    '入木三分': ['入木三分', '通して達人で一巻を書き終える（「堂に升り室に入る」もあわせて得る）'],
    '周而復始': ['周りて復た始まる', '二巻目を書き終える：九九は一に帰り、また線から'],
    '臨池學書': ['池に臨んで書を学ぶ', '習字で、字帖のどの字も一度は書く'],
  };
  for (const n in ACH_JA) { const [ja, descJa] = ACH_JA[n]; Object.assign(R.ACH[n], { ja, descJa }); }
  // 字義：音読み・訓読み（音はカタカナ、訓はひらがな、送り仮名は -）と意味。単画の「字」は画の名前。
  R.MEAN_JA = {
    '一': ['イチ・ひと', '一つ'], '丨': ['コン', '縦の画'], '丿': ['ヘツ', '左払いの画'], '丶': ['チュ', '点'], '乀': ['フツ', '右払いの画'],
    '二': ['ニ・ふた', '二つ'], '十': ['ジュウ・とお', '十'], '人': ['ジン・ひと', '人'], '八': ['ハチ・や', '八つ'], '入': ['ニュウ・い-る', '入る'], '卜': ['ボク', '占い'],
    '口': ['コウ・くち', '口'], '寸': ['スン', '寸（長さの単位）'], '才': ['サイ', '才能'], '干': ['カン・ほ-す', '盾・干す'], '刃': ['ジン・は', '刃'], '子': ['シ・こ', '子ども'],
    '夕': ['セキ・ゆう', '夕方'], '久': ['キュウ・ひさ-しい', '久しい'], '巾': ['キン', '布'], '工': ['コウ', '仕事・工作'], '土': ['ド・つち', '土'],
    '大': ['ダイ・おお-きい', '大きい'], '三': ['サン・み', '三つ'], '上': ['ジョウ・うえ', '上'], '下': ['カ・した', '下'], '千': ['セン・ち', '千'], '川': ['セン・かわ', '川'],
    '中': ['チュウ・なか', '中'], '月': ['ゲツ・つき', '月'], '水': ['スイ・みず', '水'], '手': ['シュ・て', '手'], '方': ['ホウ・かた', '方向・四角'], '尺': ['シャク', 'ものさし（尺）'],
    '木': ['モク・き', '木'], '火': ['カ・ひ', '火'], '王': ['オウ', '王'], '天': ['テン・あめ', '天・空'], '文': ['ブン・ふみ', '文・文字'], '不': ['フ', '〜ない'],
    '牛': ['ギュウ・うし', '牛'], '太': ['タイ・ふと-い', '太い・とても'], '斤': ['キン', '斧・重さの単位'],
    '永': ['エイ・なが-い', '永い'], '可': ['カ', 'できる・よい'], '用': ['ヨウ・もち-いる', '用いる'], '古': ['コ・ふる-い', '古い'], '石': ['セキ・いし', '石'], '打': ['ダ・う-つ', '打つ'],
    '本': ['ホン・もと', '根本・本'], '平': ['ヘイ・たい-ら', '平ら'], '玉': ['ギョク・たま', '玉'], '主': ['シュ・ぬし', '主・あるじ'], '半': ['ハン・なか-ば', '半分'],
    '五': ['ゴ・いつ-つ', '五'], '六': ['ロク・む-っつ', '六'], '左': ['サ・ひだり', '左'], '多': ['タ・おお-い', '多い'], '足': ['ソク・あし', '足・足りる'],
    '耳': ['ジ・みみ', '耳'], '羊': ['ヨウ・ひつじ', '羊'], '米': ['ベイ・こめ', '米'], '豆': ['トウ・まめ', '豆'], '力': ['リョク・ちから', '力'],
    '又': ['ユウ・また', 'また・さらに'], '井': ['セイ・い', '井戸'], '片': ['ヘン・かた', 'かけら・薄いもの'], '友': ['ユウ・とも', '友'], '分': ['ブン・わ-ける', '分ける・分'],
    '父': ['フ・ちち', '父'], '正': ['セイ・ただ-しい', '正しい'], '史': ['シ', '歴史'], '立': ['リツ・た-つ', '立つ'], '冬': ['トウ・ふゆ', '冬'],
    '末': ['マツ・すえ', '末・先端'], '生': ['セイ・い-きる', '生きる・生まれる'], '同': ['ドウ・おな-じ', '同じ'], '名': ['メイ・な', '名前'], '合': ['ゴウ・あ-う', '合う・合わせる'],
    '竹': ['チク・たけ', '竹'], '交': ['コウ・まじ-わる', '交わる・交える'], '冰': ['ヒョウ・こおり', '氷（「冰」は中国語の字形）'], '羽': ['ウ・はね', '羽'], '村': ['ソン・むら', '村'],
    '辛': ['シン・から-い', '辛い・つらい'], '坐': ['ザ・すわ-る', '座る（「坐」はもとの字）'], '赤': ['セキ・あか', '赤'], '血': ['ケツ・ち', '血'], '丁': ['テイ・チョウ', '釘・成人の男子'],
    // v0.11 十三筆の字
    '毛': ['モウ・け', '毛'], '元': ['ゲン・ガン・もと', '元・はじめ'], '尤': ['ユウ・もっと-も', 'とりわけ・すぐれる'], '巴': ['ハ・ともえ', 'しがみつく・待ち望む'],
    '公': ['コウ・おおやけ', 'おおやけ・公平'], '允': ['イン', '許す・まこと'], '幻': ['ゲン・まぼろし', '幻'], '兄': ['ケイ・キョウ・あに', '兄'],
    '他': ['タ・ほか', 'ほか・彼'], '去': ['キョ・コ・さ-る', '去る'], '幼': ['ヨウ・おさな-い', '幼い'], '世': ['セイ・セ・よ', '世・世代'], '出': ['シュツ・で-る', '出る・出す'],
    '塗': ['ト・ぬ-る', '塗る・なすりつける'], '九': ['キュウ・ここの', '九つ'], '歸': ['キ・かえ-る', '帰る（帰の旧字）'], '林': ['リン・はやし', '林'], '地': ['チ', '地面'], '是': ['ゼ', 'これ・正しい'],
  };
  const CHAR_JA = {
    '大': 'あなたを中心に墨の輪が広がり、近くの敵を押しのける',
    '口': '四方を口で囲み、5 秒のあいだ敵と墨を防ぐ',
    '寸': '寸勁：いちばん近い敵に 70 ダメージ',
    '三': '三本の横の墨が前へ飛び、進路の敵を貫く',
    '土': '前に土の壁を 8 秒築き、敵と墨を防ぐ。突っ込んできた筆は 1.5 秒気絶',
    '上': '前へ 4.5 マス跳ぶ。空中では傷つかず、着地で周りの敵を傷つける',
    '下': '前に重い一撃：大ダメージと 1 秒の気絶',
    '千': '十六本の墨の針を四方八方へ放つ',
    '川': '前に幅広い水が湧き、敵を 3.5 マス押し流す',
    '才': '才思：墨を 30 回復',
    '干': '干（盾）：1.5 秒のあいだ何にも傷つけられない',
    '合': '合：5 マス以内の敵を引き寄せて気絶させる：続けて大を',
    '刃': '刃：前方を切り下ろし、48 ダメージ',
    '子': '墨で書いた「子」を囮に残す。4 秒後か、壊されたときに弾ける',
    '夕': '夕暮れ：2.5 秒のあいだ敵の速さが四割に',
    '久': '持久：HP を 15 回復',
    '巾': '巾で墨を拭う：紙の上の敵の墨（溜め・墨だまり・飛ぶ墨）をすべて消す',
    '中': '的中：いちばん近い三体の敵に各 40 ダメージ',
    '太': '大に点を足す：もっと大きく重い墨の輪',
    '天': '天から四本の縦の墨が落ち、近い四体の敵を打つ',
    '木': '根を張る：周り 3 マスの敵を 2.5 秒固定',
    '火': '足元に火が 4 秒燃える。毎秒 14 ダメージ',
    '文': 'いちばん近い誤字を正し、10 秒のあいだ味方にする。近くに誤字がなければ、近くの筆と点を 2 秒ひるませる',
    '不': '2.5 秒のあいだ何にも傷つけられない。触れた墨は消える',
    '王': '王威：5 マス以内の敵が 3 秒逃げる。字の敵はさらに 1.5 秒気絶',
    '牛': '前へ 5 マス突進。傷つかず、進路の敵を跳ね飛ばす',
    '斤': '斧斤：前方を広く切り下ろし、60 ダメージ',
    '本': '本に帰る：HP を 30 回復',
    '平': '平定：紙の上の敵の墨をすべて消し、HP を 10 回復',
    '玉': '王に点を足す：40 の玉の鎧を 8 秒。墨より先に受ける',
  };
  for (const ch in CHAR_JA) R.CHARS[ch].descJa = CHAR_JA[ch];
  const PAGES_JA = [
    ['表', '紙の表。ばらけた筆は自分の線に沿ってしか突っ込まない。第三陣からは、触れ合った筆が誤字に合体する。'],
    ['裏', '紙背に透る：表の墨が透けて、字はみな鏡文字。丿が右払いに見える——右払いで打て。'],
    ['メビウスの帯', '帯を半回転ひねって端をつなぐ：面も縁も一つだけ。一方向に歩き続けると、上下逆さまになって元の場所に戻る。'],
  ];
  R.PAGES.forEach((p, i) => { const [ja, loreJa] = PAGES_JA[i]; Object.assign(p, { ja, loreJa }); });
  const CELLS_JA = [   // 卦名の読み、自然、一言
    ['こん', '地', '一つの立方体。前後左右上下、どこへでも書ける。'],
    ['しん', '雷', '雷：赤い輪で囲まれた柱に一秒後、前から後ろまで雷が落ちる。横へよけろ。'],
    ['かん', '水', '水：水気の中では六マス先が見えず、歩みも遅い。'],
    ['ごん', '山', '山：二枚の壁が奥行きを仕切る。穴からしか通れず、飛んでくる墨も壁が止める。'],
    ['そん', '風', '風：突風が横へ押し流す。風向きは変わる。'],
    ['り', '火', '火：ある奥行きが燃え上がる（まず一秒赤くなる）。Q か E で前後へ逃げろ。'],
    ['だ', '沢', '沢：水面は鏡、左右がすべて逆。字は鏡文字、あなたの左払いは右払いの線を打つ。'],
    ['けん', '天', '天：いちばん外の胞。塗がここに、四面の字の盾とともに待つ。'],
  ];
  R.SPACE.CELLS.forEach((c, i) => { const [yomi, natJa, loreJa] = CELLS_JA[i]; Object.assign(c, { yomi, natJa, loreJa }); });
  const BOONS_JA = {
    '筆力': ['筆力', '十画のダメージ +20%'], '墨池': ['墨池', '墨の上限 +20'], '研墨': ['研墨', '墨の回復が三割速い'],
    '心正': ['心正', '心正しければ筆正し：字が決まる前の間が 0.15 秒長く、字の一画ごとに墨を 1 節約'],
    '骨力': ['骨力', 'HP の上限 +20、さらに 20 回復'], '飛白': ['飛白', '身をかわすとき飛白の跡を引き、掃いた敵に 12 ダメージ。かわしの間が三割短い'],
    '藏鋒': ['蔵鋒', '点のダメージ +50%'], '長鋒': ['長鋒', '画が二割長い'], '一氣呵成': ['一気呵成', '字を決めて 3 秒以内にもう一字決めると、墨を使わない'],
  };
  for (const n in BOONS_JA) { const [ja, descJa] = BOONS_JA[n]; Object.assign(R.BOONS[n], { ja, descJa }); }
  const DIFF_JA = {
    story: ['物語', '巻を最後まで見るためだけに。敵の HP 三割五分、ダメージ三割、数八割五分、速さ四割五分。間違えた一画だけが散り、その前の画は残る。'],
    easy: ['入門', '一画に半秒かかる人へ。敵の HP 七割、ダメージ七割、数九割三分、速さ九割五分。間違えた一画だけが散り、その前の画は残る。'],
    normal: ['上級', '筆陣図のとおりに書く人へ。'],
    hard: ['達人', '敵の HP 一割五分増、ダメージ二割五分増、数一割増、速さ一割近く増。'],
  };
  for (const k in DIFF_JA) { const [ja, descJa] = DIFF_JA[k]; Object.assign(R.DIFF[k], { ja, descJa }); }

  // ---------- 越南文版（v0.12） ----------
  // 越南人讀漢字用漢越音（âm Hán Việt），很多越南語詞本來就是漢越詞，所以越南文版不只翻介面：字義給「漢越音 – 越南語意思」，
  // 再附一個用到這個字的常用漢越詞（第三格，沒有恰當的就留空）；筆畫照越南學中文的叫法（ngang 橫、sổ 豎、phẩy 撇、chấm 點、mác 捺、hất 提、móc 鉤、gập 折）；
  // 《筆陣圖》、永字八法的句子給漢越讀法再加越南語解釋；成就、難度、悟盡量用越南語裡本來就用的漢越成語（lô hỏa thuần thanh、nhập mộc tam phân……）。
  // 漢越音對過 hvdic（Thiều Chửu、Trần Văn Chánh 等字典）與 Unihan 的 kVietnamese；越南的小數點是逗號（1,5 giây）。
  const STROKE_VI = {   // 名、十筆列的短名、怎麼寫、性質、出處
    H: ['ngang', 'ngang', 'Từ trái sang phải, gần như nằm ngang, hơi chếch lên.', 'Dài: vươn xa nhất', '“Như thiên lý trận vân” – như mây trận nghìn dặm (Bút trận đồ)'],
    S: ['sổ', 'sổ', 'Từ trên xuống dưới, thẳng một mạch.', 'Quấn: địch trúng nét chậm 40% trong 1,2 giây', '“Như vạn tuế khô đằng” – như dây leo khô vạn năm (Bút trận đồ)'],
    P: ['phẩy', 'phẩy', 'Từ trên bên phải xuống dưới bên trái, nhẹ dần rồi hất bút ra.', 'Chém: gấp rưỡi sát thương lên địch là chữ và lên 塗', '“Như lục đoạn tê tượng” – như chém đứt tê giác, voi trên cạn (Bút trận đồ)'],
    D: ['chấm', 'chấm', 'Ấn một cái rồi nhấc, như một giọt mực rơi.', 'Nặng: đòn mạnh nhất, cắt ngang thế vận lực', '“Như cao phong trụy thạch” – như đá rơi từ đỉnh núi cao (Bút trận đồ)'],
    N: ['mác', 'mác', 'Từ trên bên trái xuống dưới bên phải, đè bút nặng dần, dừng một nhịp rồi đưa ra phẳng.', 'Đẩy: địch trúng nét lùi 1,5 ô', '“Như băng lãng lôi bôn” – như sóng đổ sấm rền (Bút trận đồ)'],
    T: ['hất', 'hất', 'Từ dưới bên trái hất lên trên bên phải, ngắn và nhanh.', 'Hất: viết nhanh; địch trúng nét khựng 0,5 giây', 'Nét “sách” (策, roi) trong Vĩnh tự bát pháp'],
    G: ['sổ móc', 'sổ móc', 'Sổ thẳng xuống, tới đáy hất móc lên bên trái.', 'Móc: kéo địch trúng nét lại gần', 'Nét “địch” (趯, nhảy) trong Vĩnh tự bát pháp'],
    Z: ['ngang gập', 'ng.gập', 'Viết ngang, dừng ở góc rồi gập xuống thành sổ.', 'Gập: gấp rưỡi sát thương', '“Khuất chiết giả, sát lục dã” – gập gãy là sát phạt (Vương Hy Chi)'],
    J: ['ngang gập móc', 'gập móc', 'Viết ngang, gập xuống, tới đáy móc sang trái.', 'Gập rồi móc: nặng, lại kéo địch lại gần', '“Như kính nỗ cân tiết” – như gân khớp của nỏ cứng (Bút trận đồ)'],
    W: ['ngang phẩy', 'ng.phẩy', 'Một nét ngang ngắn, rồi gập lại phẩy xuống dưới bên trái.', 'Lướt: gạt địch sang bên', 'Nét “lược” (掠, lướt) trong Vĩnh tự bát pháp'],
    U: ['sổ cong móc', 'cong móc', 'Sổ thẳng xuống, uốn tròn ở góc sang phải, cuối cùng hất móc lên.', 'Vơ: kéo địch lại gần và quấn nó 1 giây', '“Như bách quân nỗ phát” – như nỏ trăm quân bật dây (Bút trận đồ, nét “乙”)'],
    X: ['phẩy gập', 'phẩy gập', 'Phẩy xuống dưới bên trái, rồi gập lại hất lên bên phải.', 'Quay lại: địch là chữ chịu thêm 30% sát thương; địch trúng nét khựng một chút', '“Vô vãng bất thu” – không nét đi nào không thu về (Mễ Phất)'],
    L: ['sổ gập', 'sổ gập', 'Sổ thẳng xuống, dừng ở góc, rồi kéo ngang sang phải.', 'Gập: gấp rưỡi sát thương, đẩy lùi một ô', '“Vô thùy bất súc” – không nét buông nào không co lại (Mễ Phất)'],
  };
  for (const k in STROKE_VI) { const [vi, shortVi, howVi, traitVi, loreVi] = STROKE_VI[k]; Object.assign(R.STROKES[k], { vi, shortVi, howVi, traitVi, loreVi }); }
  const DIMS_VI = {
    0: ['Mở đầu', 'Không chiều · Điểm', 'Chỉ có một điểm. Trước hết học dáng của mười nét, rồi ghép nét thành chữ theo đúng thứ tự. Cuối cùng viết chữ 一, điểm kéo dài thành đường.'],
    1: ['Chương 1', 'Một chiều · Đường', 'Thế giới là một đường thẳng, địch tới từ trái và phải. Viết chữ của con địch đứng đầu. Viết dần, đường thẳng cuộn lại cho tới khi hai đầu chạm nhau.'],
    2: ['Chương 2', 'Hai chiều · Mặt', 'Vòng tròn bao lấy trang giấy: đi được lên xuống trái phải, mở đủ mười nét. Giấy có mặt trước, mặt sau, và dải Möbius chỉ có một mặt. Nếp gấp dần hiện lên trên giấy.'],
    3: ['Chương 3', 'Ba chiều · Khối', 'Giấy gấp theo nếp thành khối lập phương, bạn ở bên trong. Q tiến, E lùi (Space, B cũng được); V đổi góc nhìn (phía sau, trên cao, chếch bên). Khối này chỉ là một trong tám ô của siêu lập phương.'],
    4: ['Chương 4', 'Bốn chiều · Siêu khối (bản thử)', 'Tám ô khép thành siêu lập phương, bạn bước vào bên trong. Có thêm một hướng w: Y về phía w nhỏ, U về phía w lớn; Q và E vẫn là tiến lùi. Thứ bạn thấy rõ chỉ là lát cắt ba chiều ở tầng w của bạn; những gì ở w khác chỉ còn là bóng.'],
  };
  for (const d in DIMS_VI) { const [chapterVi, vi, loreVi] = DIMS_VI[d]; Object.assign(R.DIMS[d], { chapterVi, vi, loreVi }); }
  const ACH_VI = {
    '由點及線': ['Từ điểm thành đường', 'Viết xong phần mở đầu: viết chữ 永 để làm quen chữ Hán, điền chữ 一 vào “cửu cửu quy nhất”, điểm kéo thành đường'],
    '由線及面': ['Từ đường thành mặt', 'Viết xong chương 1: đường thẳng khép đầu đuôi thành vòng, bao lấy một mặt'],
    '一字不差': ['Không sai một nét', 'Viết xong ba đoạn của chương 1 (Khởi, Thừa, Hợp) mà không sai nét nào'],
    '力透紙背': ['Lực thấu chỉ bối', 'Viết xuyên mặt trước tờ giấy, tới mặt sau'],
    '表裡如一': ['Biểu lý như nhất', 'Đi trên dải Möbius đủ hai vòng theo cùng một hướng: mặt trong chính là mặt ngoài, bạn trở về mặt ban đầu'],
    '由面及體': ['Từ mặt thành khối', 'Đánh tan 塗 trên dải Möbius, viết xong chương 2: tờ giấy gấp thành khối lập phương'],
    '毫髮無傷': ['Không mảy may sứt mẻ', 'Từ chương 2 trở đi, qua trọn một màn mà không trúng đòn nào'],
    '眼觀六路': ['Nhãn quan lục lộ', 'Trong ba chiều, đi đủ 25 ô theo mỗi hướng trong sáu hướng (lên, xuống, trái, phải, tiến, lùi) khi đang giao chiến'],
    '耳聽八方': ['Nhĩ thính bát phương', 'Viết xong tám ô của siêu lập phương: hết chương 3'],
    '心領神會': ['Tâm lĩnh thần hội', 'Viết xong chương 4 (bản thử bốn chiều): chiều không nhìn thấy, lấy tâm mà suy ra'],
    '登堂入室': ['Đăng đường nhập thất', 'Viết xong một quyển chỉ dùng Thông thấu và Lô hỏa thuần thanh (không dùng Truyện hay Nhập môn)'],
    '入木三分': ['Nhập mộc tam phân', 'Viết trọn một quyển ở mức Lô hỏa thuần thanh (đạt luôn cả “Đăng đường nhập thất”)'],
    '周而復始': ['Chu nhi phục thủy', 'Viết xong quyển thứ hai: cửu cửu quy nhất, rồi lại bắt đầu từ đường thẳng'],
    '臨池學書': ['Lâm trì học thư', 'Trong Luyện chữ, viết mỗi chữ trong thiếp ít nhất một lần (như thư pháp gia Trương Chi đời Hán luyện chữ bên ao đến đen cả nước ao)'],
  };
  for (const n in ACH_VI) { const [vi, descVi] = ACH_VI[n]; Object.assign(R.ACH[n], { vi, descVi }); }
  // 字義：[漢越音, 越南語意思, 用到這個字的常用漢越詞（沒有恰當的留空）]。單筆的「字」是筆名。
  R.MEAN_VI = {
    '一': ['nhất', 'một', 'thống nhất'], '丨': ['cổn', 'nét sổ', ''], '丿': ['phiệt', 'nét phẩy', ''], '丶': ['chủ', 'nét chấm', ''], '乀': ['phất', 'nét mác', ''],
    '二': ['nhị', 'hai', 'độc nhất vô nhị'], '十': ['thập', 'mười', 'thập tự'], '人': ['nhân', 'người', 'nhân dân'], '八': ['bát', 'tám', 'bát quái'], '入': ['nhập', 'vào', 'nhập môn'], '卜': ['bốc', 'bói', 'bốc quẻ'],
    '口': ['khẩu', 'miệng', 'nhân khẩu'], '寸': ['thốn', 'tấc (đơn vị đo)', ''], '才': ['tài', 'tài năng', 'thiên tài'], '干': ['can', 'cái khiên; can dự', 'can thiệp'], '刃': ['nhận', 'lưỡi dao', ''], '子': ['tử', 'con', 'quân tử'],
    '夕': ['tịch', 'chiều tối', 'Thất tịch'], '久': ['cửu', 'lâu', 'vĩnh cửu'], '巾': ['cân', 'khăn', ''], '工': ['công', 'việc; thợ', 'công nhân'], '土': ['thổ', 'đất', 'thổ địa'],
    '大': ['đại', 'to, lớn', 'đại học'], '三': ['tam', 'ba', 'tam giác'], '上': ['thượng', 'trên', 'thượng nguồn'], '下': ['hạ', 'dưới', 'thiên hạ'], '千': ['thiên', 'nghìn', 'thiên niên kỷ'], '川': ['xuyên', 'sông', 'sơn xuyên'],
    '中': ['trung', 'giữa', 'Trung thu'], '月': ['nguyệt', 'trăng; tháng', 'nguyệt thực'], '水': ['thủy', 'nước', 'thủy triều'], '手': ['thủ', 'tay', 'thủ công'], '方': ['phương', 'vuông; hướng', 'phương hướng'], '尺': ['xích', 'thước (đơn vị đo)', ''],
    '木': ['mộc', 'cây, gỗ', 'thợ mộc'], '火': ['hỏa', 'lửa', 'hỏa hoạn'], '王': ['vương', 'vua', 'Hùng Vương'], '天': ['thiên', 'trời', 'thiên nhiên'], '文': ['văn', 'chữ; văn chương', 'Văn Miếu'], '不': ['bất', 'không', 'bất tử'],
    '牛': ['ngưu', 'trâu, bò', 'Ngưu Lang'], '太': ['thái', 'rất; to lớn', 'thái dương'], '斤': ['cân', 'cái rìu; cân (đơn vị nặng)', ''],
    '永': ['vĩnh', 'mãi mãi', 'vĩnh viễn'], '可': ['khả', 'có thể', 'khả năng'], '用': ['dụng', 'dùng', 'sử dụng'], '古': ['cổ', 'xưa', 'cổ tích'], '石': ['thạch', 'đá', 'hóa thạch'], '打': ['đả', 'đánh', 'đả kích'],
    '本': ['bản', 'gốc', 'căn bản'], '平': ['bình', 'phẳng; yên', 'hòa bình'], '玉': ['ngọc', 'ngọc', 'Ngọc Hoàng'], '主': ['chủ', 'chủ', 'dân chủ'], '半': ['bán', 'nửa', 'bán đảo'],
    '五': ['ngũ', 'năm', 'ngũ hành'], '六': ['lục', 'sáu', 'lục bát'], '左': ['tả', 'trái', 'tả hữu'], '多': ['đa', 'nhiều', 'đa số'], '足': ['túc', 'chân; đủ', 'sung túc'],
    '耳': ['nhĩ', 'tai', 'mộc nhĩ'], '羊': ['dương', 'dê, cừu', 'sơn dương'], '米': ['mễ', 'gạo', ''], '豆': ['đậu', 'đậu', 'đậu phụ'], '力': ['lực', 'sức', 'nỗ lực'],
    '又': ['hựu', 'lại', ''], '井': ['tỉnh', 'giếng', ''], '片': ['phiến', 'mảnh, tấm', 'phiến đá'], '友': ['hữu', 'bạn', 'bằng hữu'], '分': ['phân', 'chia; phút', 'phân chia'],
    '父': ['phụ', 'cha', 'phụ huynh'], '正': ['chính', 'ngay thẳng, đúng', 'chính xác'], '史': ['sử', 'sử, lịch sử', 'sử sách'], '立': ['lập', 'đứng; dựng', 'độc lập'], '冬': ['đông', 'mùa đông', 'Đông chí'],
    '末': ['mạt', 'ngọn; cuối', 'mạt hạng'], '生': ['sinh', 'sống; sinh ra', 'sinh nhật'], '同': ['đồng', 'cùng', 'đồng ý'], '名': ['danh', 'tên', 'danh sách'], '合': ['hợp', 'hợp lại', 'hợp tác'],
    '竹': ['trúc', 'tre, trúc', 'Trúc Lâm'], '交': ['giao', 'giao nhau; trao', 'giao thông'], '冰': ['băng', 'băng, nước đá', 'băng tuyết'], '羽': ['vũ', 'lông chim', 'lông vũ'], '村': ['thôn', 'làng', 'nông thôn'],
    '辛': ['tân', 'cay; vất vả', 'tân khổ'], '坐': ['tọa', 'ngồi', 'tọa thiền'], '赤': ['xích', 'đỏ', 'xích đạo'], '血': ['huyết', 'máu', 'huyết áp'], '丁': ['đinh', 'cái đinh; trai tráng', 'tráng đinh'],
    // v0.11 十三筆的字
    '毛': ['mao', 'lông', 'mao mạch'], '元': ['nguyên', 'đầu; gốc', 'Nguyên Đán'], '尤': ['vưu', 'đặc biệt; hơn hẳn', 'vưu vật'], '巴': ['ba', 'bám; mong ngóng', 'Ba Lê'],
    '公': ['công', 'chung; công bằng', 'công bằng'], '允': ['doãn', 'cho phép, ưng thuận', ''], '幻': ['huyễn, ảo', 'không thật', 'ảo thuật'], '兄': ['huynh', 'anh', 'huynh đệ'],
    '他': ['tha', 'người khác; anh ấy', 'vị tha'], '去': ['khứ', 'đi; đã qua', 'quá khứ'], '幼': ['ấu', 'nhỏ, non', 'ấu thơ'], '世': ['thế', 'đời; thế gian', 'thế giới'], '出': ['xuất', 'ra', 'xuất khẩu'],
    '塗': ['đồ', 'bôi, trát', 'hồ đồ'], '九': ['cửu', 'chín', 'cửu chương'], '歸': ['quy', 'về', 'hồi quy'], '林': ['lâm', 'rừng', 'lâm nghiệp'], '地': ['địa', 'đất', 'địa lý'], '是': ['thị', 'là; đúng', 'thị phi'],
  };
  const CHAR_VI = {
    '大': 'Một vòng mực bung ra quanh bạn, đẩy địch ở gần ra xa',
    '口': 'Một khung chữ khẩu bao quanh bạn 5 giây, chặn địch và mực',
    '寸': 'Thốn kình: 70 sát thương lên con địch gần nhất',
    '三': 'Ba vệt mực ngang bay về phía trước, xuyên qua mọi thứ trên đường',
    '土': 'Dựng một bức tường đất phía trước 8 giây, chặn địch và mực; nét nào lao vào bị choáng 1,5 giây',
    '上': 'Nhảy lên phía trước 4,5 ô: trên không không bị thương, khi đáp xuống gây thương cho địch xung quanh',
    '下': 'Một đòn nặng phía trước: sát thương lớn và choáng 1 giây',
    '千': 'Mười sáu mũi kim mực bắn ra tám hướng',
    '川': 'Một con sóng rộng dâng về phía trước, cuốn địch lùi 3,5 ô',
    '才': 'Tài tứ: hồi 30 mực',
    '干': 'Khiên (can): trong 1,5 giây không gì làm bạn bị thương',
    '合': 'Hợp: kéo địch trong vòng 5 ô lại gần và làm choáng; tiếp ngay bằng 大',
    '刃': 'Lưỡi dao: chém xuống phía trước, 48 sát thương',
    '子': 'Để lại một chữ 子 bằng mực làm mồi nhử; nổ sau 4 giây hoặc khi bị phá',
    '夕': 'Hoàng hôn: địch chỉ còn 40% tốc độ trong 2,5 giây',
    '久': 'Trì cửu: hồi 15 máu',
    '巾': 'Lau bằng khăn: xóa mọi vết mực của địch trên giấy (thế vận lực, vũng mực, mực bay)',
    '中': 'Trúng đích: 40 sát thương lên mỗi con trong ba con địch gần nhất',
    '太': '大 thêm một chấm: vòng mực to hơn, nặng hơn',
    '天': 'Bốn vệt mực dọc từ trời rơi xuống bốn con địch gần nhất',
    '木': 'Bám rễ: địch trong vòng 3 ô bị giữ chặt 2,5 giây',
    '火': 'Lửa cháy dưới chân bạn 4 giây, mỗi giây 14 sát thương',
    '文': 'Sửa đúng chữ sai gần nhất, nó đánh giúp bạn 10 giây; nếu gần đó không có chữ sai, các nét và chấm ở gần bị choáng 2 giây',
    '不': 'Trong 2,5 giây không gì làm bạn bị thương; mực chạm vào bạn đều bị xóa',
    '王': 'Uy vương: địch trong vòng 5 ô bỏ chạy 3 giây; địch là chữ còn bị choáng thêm 1,5 giây',
    '牛': 'Lao tới 5 ô, không bị thương, húc văng địch sang hai bên',
    '斤': 'Rìu: chém rộng phía trước, 60 sát thương',
    '本': 'Về gốc: hồi 30 máu',
    '平': 'Bình định: xóa mọi vết mực của địch trên giấy và hồi 10 máu',
    '玉': '王 thêm một chấm: giáp ngọc 40 điểm trong 8 giây, đỡ đòn trước cả mực',
  };
  for (const ch in CHAR_VI) R.CHARS[ch].descVi = CHAR_VI[ch];
  const PAGES_VI = [
    ['Mặt trước', 'Mặt trước tờ giấy. Nét rời chỉ lao theo đường của chính nó; từ đợt thứ ba, các nét chạm nhau sẽ hợp thành chữ sai.'],
    ['Mặt sau', 'Lực thấu chỉ bối: mực mặt trước thấm qua, chữ nào cũng bị lật trái phải. 丿 nằm như nét mác — hãy đánh nó bằng nét mác.'],
    ['Dải Möbius', 'Vặn dải giấy nửa vòng rồi nối hai đầu: chỉ còn một mặt, một mép. Cứ đi một hướng, bạn sẽ về chỗ cũ nhưng lộn ngược.'],
  ];
  R.PAGES.forEach((p, i) => { const [vi, loreVi] = PAGES_VI[i]; Object.assign(p, { vi, loreVi }); });
  const CELLS_VI = [   // 卦名的漢越音、自然、一句話（越南人從風水、易經就認得 Khôn Chấn Khảm Cấn Tốn Ly Đoài Càn）
    ['Khôn', 'Đất', 'Một khối lập phương. Tiến, lùi, trái, phải, lên, xuống: đâu cũng viết tới.'],
    ['Chấn', 'Sấm', 'Sấm: cột bị khoanh đỏ sẽ bị sét đánh xuyên từ trước ra sau sau một giây. Tránh sang bên.'],
    ['Khảm', 'Nước', 'Nước: trong hơi nước không thấy gì quá sáu ô, và bạn đi chậm lại.'],
    ['Cấn', 'Núi', 'Núi: hai bức vách chia chiều sâu; chỉ qua được ở chỗ có lỗ. Vách cũng chặn cả mực bay.'],
    ['Tốn', 'Gió', 'Gió: từng cơn gió đẩy bạn sang ngang, và gió đổi hướng.'],
    ['Ly', 'Lửa', 'Lửa: một tầng sâu bốc cháy (đỏ lên một giây trước): nhấn Q hoặc E để thoát ra.'],
    ['Đoài', 'Đầm', 'Đầm: mặt nước là tấm gương, trái phải đảo ngược. Chữ bị lật; nét phẩy của bạn đánh theo đường nét mác.'],
    ['Càn', 'Trời', 'Trời: ô ngoài cùng. 塗 chờ ở đây sau bốn tấm khiên chữ.'],
  ];
  R.SPACE.CELLS.forEach((c, i) => { const [hv, natVi, loreVi] = CELLS_VI[i]; Object.assign(c, { hv, natVi, loreVi }); });
  const BOONS_VI = {   // 書法的漢越術語：bút lực、phi bạch、tàng phong……越南書法（thư pháp）本來就這麼叫
    '筆力': ['Bút lực', 'Sát thương của mười nét +20%'], '墨池': ['Mặc trì', 'Giới hạn mực +20'], '研墨': ['Nghiên mặc', 'Mực hồi nhanh hơn 30%'],
    '心正': ['Tâm chính', '“Tâm chính thì bút chính”: khoảng nghỉ trước khi thành chữ dài thêm 0,15 giây, mỗi nét của chữ chiêu tốn ít đi 1 mực'],
    '骨力': ['Cốt lực', 'Giới hạn máu +20, và hồi 20'], '飛白': ['Phi bạch', 'Khi lướt né để lại vệt phi bạch, địch bị quét trúng chịu 12 sát thương; thời gian chờ lướt ngắn hơn 30%'],
    '藏鋒': ['Tàng phong', 'Sát thương nét chấm +50%'], '長鋒': ['Trường phong', 'Nét dài thêm 20%'], '一氣呵成': ['Nhất khí a thành', 'Thành chữ trong vòng 3 giây sau chữ trước thì không tốn mực'],
  };
  for (const n in BOONS_VI) { const [vi, descVi] = BOONS_VI[n]; Object.assign(R.BOONS[n], { vi, descVi }); }
  const DIFF_VI = {
    story: ['Truyện', 'Chỉ để đọc hết một quyển. Địch còn 35% máu, 30% sát thương, ít hơn 15% và chỉ nhanh bằng 45%. Viết sai một nét thì chỉ nét đó rơi đi, các nét trước vẫn giữ.'],
    easy: ['Nhập môn', 'Cho người cần nửa giây cho mỗi nét. Địch còn 70% máu, 70% sát thương, số lượng 93% và tốc độ bằng 95%. Viết sai một nét thì chỉ nét đó rơi đi, các nét trước vẫn giữ.'],
    normal: ['Thông thấu', 'Cho bàn tay đã vững.'],
    hard: ['Lô hỏa thuần thanh', 'Địch thêm 15% máu, thêm 25% sát thương, đông hơn 10% và nhanh hơn gần 10%.'],
  };
  for (const k in DIFF_VI) { const [vi, descVi] = DIFF_VI[k]; Object.assign(R.DIFF[k], { vi, descVi }); }
  // 一維三段：起承合是越南文學課本裡「khởi, thừa, chuyển, hợp」的前三個
  const ARCS_VI = [
    ['Khởi', 'Đoạn đầu của đường thẳng: địch chỉ tới từ bên phải, toàn chữ một nét. Viết theo thứ tự; hết địch, đường thẳng cuộn được một phần ba vòng.'],
    ['Thừa', 'Đoạn thứ hai: địch tới từ hai đầu, toàn chữ hai nét (二 十 人 八 入 卜). Quay trái quay phải, đừng để con sau lưng áp sát.'],
    ['Hợp', 'Đoạn thứ ba: thêm một nét, toàn chữ ba nét (大 土 三 下 …), nhiều chữ trong đó sẽ thành chiêu của bạn ở chương 2. Sửa đúng con cuối cùng, đường thẳng khép đầu đuôi, bao ra một trang giấy.'],
  ];
  R.LINE.arcs.forEach((a, i) => { const [vi, loreVi] = ARCS_VI[i]; Object.assign(a, { vi, loreVi }); });
  const HYPER_VI = [
    ['Vào', 'Bên trong siêu lập phương. Bóng đỏ ở phía w nhỏ (nhấn Y), bóng xanh ở phía w lớn (nhấn U): trước hết hãy đi cho quen theo w.'],
    ['Dạo', 'Những kẻ phun mực rải khắp các tầng w. Nét không đánh trúng bóng, nhưng nhìn bóng mà viết chữ của nó thì chữ vẫn bay tới.'],
    ['Về', '塗 ở đây, khiên chữ rải trên các tầng w; khi đợt hạ chiều quét dọc theo w, hãy nấp vào hộp vàng. Viết xong là cửu cửu quy nhất.'],
  ];
  R.HYPER.levels.forEach((l, i) => { const [vi, loreVi] = HYPER_VI[i]; Object.assign(l, { vi, natVi: 'bản thử', loreVi }); });
  const VIEWS_VI = {
    back: ['Phía sau', 'Nhìn ngang từ phía sau: lên, xuống, trái, phải rõ nhất'],
    high: ['Trên cao', 'Nhìn chếch xuống từ trên cao: chiều sâu tách thành trên dưới, mực bay, lửa, sét cách bạn bao xa nhìn là thấy'],
    side: ['Chếch bên', 'Nhìn chếch từ phía sau bên phải: chiều sâu tách thành trái phải, thấy ngay ai đang ở trên tờ giấy của bạn'],
  };
  for (const v of R.VIEWS) { const [vi, tipVi] = VIEWS_VI[v.key]; Object.assign(v, { vi, tipVi }); }

  // ---------- 自我檢查 ----------
  for (const ch in R.SEQ) if (!R.MEAN[ch]) throw new Error('英文版缺字義：' + ch);
  for (const ch in R.SEQ) if (!R.MEAN_JA[ch]) throw new Error('日文版缺字義：' + ch);
  for (const ch in R.CHARS) if (!R.CHARS[ch].descJa) throw new Error('日文版缺招的說明：' + ch);
  // 越南文版（v0.12）：每一樣都要有越南文
  for (const ch in R.SEQ) if (!R.MEAN_VI[ch] || R.MEAN_VI[ch].length !== 3) throw new Error('越南文版缺字義（漢越音、意思、詞）：' + ch);
  for (const ch in R.CHARS) if (!R.CHARS[ch].descVi) throw new Error('越南文版缺招的說明：' + ch);
  for (const k of R.STROKE_ALL) if (!R.STROKES[k].vi || !R.STROKES[k].shortVi || !R.STROKES[k].howVi || !R.STROKES[k].traitVi || !R.STROKES[k].loreVi) throw new Error('越南文版缺筆畫：' + k);
  for (const d in R.DIMS) if (!R.DIMS[d].chapterVi || !R.DIMS[d].vi || !R.DIMS[d].loreVi) throw new Error('越南文版缺章：' + d);
  for (const n in R.ACH) if (!R.ACH[n].vi || !R.ACH[n].descVi) throw new Error('越南文版缺成就：' + n);
  for (const k in R.DIFF) if (!R.DIFF[k].vi || !R.DIFF[k].descVi) throw new Error('越南文版缺難度：' + k);
  for (const n in R.BOONS) if (!R.BOONS[n].vi || !R.BOONS[n].descVi) throw new Error('越南文版缺悟：' + n);
  for (const p of R.PAGES) if (!p.vi || !p.loreVi) throw new Error('越南文版缺二維的關：' + p.name);
  for (const c of R.SPACE.CELLS) if (!c.hv || !c.natVi || !c.loreVi) throw new Error('越南文版缺胞：' + c.name);
  for (const a of [...R.LINE.arcs, ...R.HYPER.levels]) if (!a.vi || !a.loreVi) throw new Error('越南文版缺一維或四維的段：' + a.name);
  for (const v of R.VIEWS) if (!v.vi || !v.tipVi) throw new Error('越南文版缺視角：' + v.name);
  for (const k of R.STROKE_ALL) if (!R.STROKES[k].ja || !R.STROKES[k].shortJa || !R.STROKES[k].howJa || !R.STROKES[k].traitJa || !R.STROKES[k].loreJa) throw new Error('日文版缺筆畫：' + k);
  for (const k of R.STROKE_ALL) if (!R.STROKES[k].short || !R.STROKES[k].pinyin || !R.STROKES[k].how || !R.STROKES[k].traitEn || !R.STROKES[k].loreEn) throw new Error('英文版缺筆畫：' + k);
  if (R.STROKE_ALL.map(k => R.STROKES[k].key).join('') !== '1234567890IOP' || R.STROKE_EXTRA.some(k => !R.STROKES[k].extra)) throw new Error('十三筆的鍵：1–0 與 I O P');
  for (const ch in R.CHARS) if (!R.CHARS[ch].descEn) throw new Error('英文版缺招的說明：' + ch);
  for (const ch in R.SEQ) if (!/^[HSPDNTGZJWUXL]+$/.test(R.SEQ[ch])) throw new Error('筆順只能用十三筆：' + ch);
  for (const v of R.VIEWS) if (!v.en || !v.ja || !v.tipEn || !v.tipJa) throw new Error('視角缺英文或日文：' + v.name);
  for (const a of R.LINE.arcs) if (!a.en || !a.ja || !a.loreEn || !a.loreJa || !a.waves.length) throw new Error('一維的段缺英文或日文：' + a.name);
  for (const l of R.HYPER.levels) if (!l.en || !l.ja || !l.natJa || !l.loreEn || !l.loreJa || !l.waves.length) throw new Error('四維的段缺英文或日文：' + l.name);
  if (R.VIEWS[0].yaw || R.VIEWS[0].pitch || R.VIEWS[0].dist !== R.SPACE.camBack || R.VIEWS[0].zoom !== 1) throw new Error('第一個視角要是原本的身後鏡頭');
  const seen = {};
  for (const ch in R.CHARS) {
    const s = R.SEQ[ch];
    if (!s) throw new Error('招字沒有筆順：' + ch);
    if (s.length < 3) throw new Error('二維的字要三筆起：' + ch);
    if (seen[s]) throw new Error('筆順重複：' + ch + ' 與 ' + seen[s]);
    seen[s] = ch;
  }
  // 一維只寫前五筆；起是一筆、承是兩筆、合是三筆，每段的字不重複（v0.10 使用者定）
  R.LINE.arcs.forEach((a, i) => { const set = new Set(); for (const w of a.waves) for (const c of w.chars) { set.add(c); if (!R.SEQ[c] || R.SEQ[c].length !== i + 1 || [...R.SEQ[c]].some(k => R.BASIC.indexOf(k) < 0)) throw new Error('一維第' + (i + 1) + '段只寫前五筆、' + (i + 1) + '筆的字：' + c); } a.chars = [...set].join(''); });
  for (const k in R.MERGE) if (!R.FOES[R.MERGE[k]]) throw new Error('合字不存在：' + k);
  for (const t in R.FOES) if (R.FOES[t].dim === 2 && !R.SEQ[t]) throw new Error('錯字要寫得出：' + t);
  for (const c of R.SPACE.chars4 + R.SPACE.chars5) if (!R.SEQ[c]) throw new Error('三維的字要寫得出：' + c);
  for (const n of R.ACH_ORDER) if (!R.ACH[n] || !R.ACH[n].en || !R.ACH[n].descEn || !R.ACH[n].ja || !R.ACH[n].descJa) throw new Error('成就沒有說明（三語）：' + n);
  if (Object.keys(R.ACH).length !== R.ACH_ORDER.length) throw new Error('成就沒排進 R.ACH_ORDER');
  for (const c of R.SPACE.chars4 + R.SPACE.chars4x) if (!R.SEQ[c] || R.SEQ[c].length !== 4) throw new Error('三維的浮字要四筆：' + c);
  for (const c of R.SPACE.chars5 + R.SPACE.chars5x) if (!R.SEQ[c] || R.SEQ[c].length !== 5) throw new Error('三維的射墨字與字盾要五筆：' + c);
  // 十三筆：帶 I O P 筆的字只放進 chars4x／chars5x（通透、爐火純青的三維、四維才出），別處一個都不能用
  const usesX = (c) => [...R.SEQ[c]].some(k => R.STROKE_EXTRA.indexOf(k) >= 0);
  R.EXTRA_CHARS = Object.keys(R.SEQ).filter(usesX);
  if (R.EXTRA_CHARS.join('') !== R.SPACE.chars4x + R.SPACE.chars5x || [...R.SPACE.chars4x + R.SPACE.chars5x].some(c => !usesX(c))) throw new Error('十三筆的字要剛好是 chars4x＋chars5x');
  for (const c of R.SPACE.chars4 + R.SPACE.chars5 + Object.keys(R.CHARS).join('')) if (usesX(c)) throw new Error('十筆的字池不能有十三筆的字：' + c);
  for (const k of R.STROKE_EXTRA) if (!R.EXTRA_CHARS.some(c => R.SEQ[c].indexOf(k) >= 0)) throw new Error('十三筆的每一筆都要有字用到：' + k);
  { const x = {}; for (const c of R.EXTRA_CHARS) { if (x[R.SEQ[c]]) throw new Error('十三筆的字筆順重複：' + c + ' 與 ' + x[R.SEQ[c]]); x[R.SEQ[c]] = c; } }

  R.seqNames = (seq) => seq.split('').map(c => R.STROKES[c].name).join('、');
  R.seqKeys = (seq) => seq.split('').map(c => R.STROKES[c].key).join(' ');
  R.cost = (seq, xin) => seq.length * Math.max(1, R.P.inkPerStroke - (xin || 0));
  // 玩家寫得出、拿來禦敵的所有字（測試檢查繁簡一體用）；十筆寫得出的字（習字的八十九字）另外是 R.WRITABLE10
  R.WRITABLE = Object.keys(R.SEQ);
  R.WRITABLE10 = R.WRITABLE.filter(c => !usesX(c));
  (typeof window !== 'undefined' ? window : globalThis).R = R;
})();
