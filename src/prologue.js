// prologue.js —— 序章 · 零維 · 點：世界只有一個點。教十種筆畫的樣子（從哪裡起筆、往哪裡收）、同一筆的不同樣子、
// 筆順的大規則與例外，把筆合成字、寫一個「永」熟悉漢字；最後補上成語「九九歸一」的「一」——點拉長成一條線，得成就「由點及線」，進第一章。可以跳過。
// 每一步只亮該按的那一鍵（十筆列與筆順列），其餘黯淡；寫錯不必從頭，停在那一筆再按。
// 英文版（v0.5）：在「本」之後多六關試寫（大天火中王子），每個字附拼音、字義與好記的說法；變體與規則的步驟另有英文的名字。
// 例字一律繁簡一體；筆形與筆順照教育部標準字體（用 g0v zh-stroke-data 的軌跡核對過，資料本身不放進遊戲）。
(function () {
  'use strict';
  const R = window.R;

  // 示意的字形：每一筆 [代號, 點, 點…]，座標 0–1（自己畫的簡化，不是字型）。寫對一筆，米字格裡就畫上那一筆。
  const GLYPHS = {
    '一': [['H', [0.1, 0.5], [0.9, 0.47]]],
    '十': [['H', [0.15, 0.45], [0.85, 0.42]], ['S', [0.5, 0.1], [0.5, 0.9]]],
    '人': [['P', [0.48, 0.15], [0.42, 0.45], [0.12, 0.82]], ['N', [0.45, 0.45], [0.66, 0.7], [0.9, 0.79]]],
    '三': [['H', [0.28, 0.25], [0.7, 0.22]], ['H', [0.33, 0.5], [0.64, 0.47]], ['H', [0.12, 0.78], [0.88, 0.74]]],
    '川': [['P', [0.3, 0.15], [0.3, 0.5], [0.14, 0.8]], ['S', [0.52, 0.2], [0.52, 0.72]], ['S', [0.76, 0.1], [0.76, 0.88]]],
    '月': [['P', [0.38, 0.12], [0.38, 0.55], [0.18, 0.86]], ['J', [0.4, 0.13], [0.74, 0.12], [0.72, 0.86], [0.6, 0.77]], ['H', [0.4, 0.36], [0.71, 0.34]], ['H', [0.4, 0.56], [0.71, 0.54]]],
    '口': [['S', [0.25, 0.26], [0.27, 0.74]], ['Z', [0.26, 0.28], [0.75, 0.25], [0.72, 0.72]], ['H', [0.28, 0.69], [0.72, 0.68]]],
    '水': [['G', [0.5, 0.08], [0.5, 0.88], [0.38, 0.78]], ['W', [0.12, 0.38], [0.38, 0.32], [0.1, 0.75]], ['P', [0.78, 0.25], [0.55, 0.45]], ['N', [0.54, 0.45], [0.72, 0.66], [0.92, 0.72]]],
    '上': [['S', [0.45, 0.15], [0.45, 0.72]], ['H', [0.48, 0.42], [0.72, 0.4]], ['H', [0.1, 0.78], [0.9, 0.75]]],
    '木': [['H', [0.15, 0.35], [0.85, 0.32]], ['S', [0.5, 0.08], [0.5, 0.92]], ['P', [0.48, 0.36], [0.1, 0.75]], ['N', [0.52, 0.38], [0.72, 0.62], [0.92, 0.7]]],
    '本': [['H', [0.15, 0.33], [0.85, 0.3]], ['S', [0.5, 0.08], [0.5, 0.92]], ['P', [0.48, 0.34], [0.1, 0.7]], ['N', [0.52, 0.34], [0.72, 0.6], [0.92, 0.66]], ['H', [0.3, 0.71], [0.7, 0.69]]],
    // 英文版多寫的六個字
    '大': [['H', [0.15, 0.38], [0.85, 0.35]], ['P', [0.5, 0.1], [0.48, 0.4], [0.12, 0.86]], ['N', [0.5, 0.42], [0.7, 0.68], [0.9, 0.82]]],
    '天': [['H', [0.28, 0.2], [0.72, 0.18]], ['H', [0.15, 0.42], [0.85, 0.39]], ['P', [0.5, 0.2], [0.48, 0.45], [0.12, 0.86]], ['N', [0.5, 0.47], [0.7, 0.7], [0.9, 0.82]]],
    '火': [['D', [0.22, 0.3], [0.32, 0.45]], ['P', [0.8, 0.25], [0.66, 0.45]], ['P', [0.5, 0.1], [0.48, 0.5], [0.12, 0.88]], ['N', [0.5, 0.52], [0.7, 0.74], [0.9, 0.84]]],
    '中': [['S', [0.22, 0.3], [0.24, 0.66]], ['Z', [0.23, 0.31], [0.78, 0.29], [0.76, 0.64]], ['H', [0.25, 0.62], [0.75, 0.61]], ['S', [0.5, 0.06], [0.5, 0.95]]],
    '王': [['H', [0.2, 0.2], [0.8, 0.18]], ['H', [0.25, 0.5], [0.75, 0.48]], ['S', [0.5, 0.19], [0.5, 0.8]], ['H', [0.12, 0.82], [0.88, 0.79]]],
    '子': [['W', [0.25, 0.14], [0.74, 0.12], [0.48, 0.34]], ['G', [0.5, 0.34], [0.5, 0.88], [0.38, 0.8]], ['H', [0.12, 0.52], [0.88, 0.49]]],
    // 日文版多寫的兩個字（王上加點、點下加王；筆順照台灣）
    '玉': [['H', [0.2, 0.22], [0.8, 0.2]], ['H', [0.25, 0.5], [0.75, 0.48]], ['S', [0.5, 0.21], [0.5, 0.8]], ['H', [0.12, 0.82], [0.88, 0.79]], ['D', [0.58, 0.58], [0.68, 0.7]]],
    '主': [['D', [0.46, 0.06], [0.54, 0.16]], ['H', [0.2, 0.3], [0.8, 0.28]], ['H', [0.25, 0.55], [0.75, 0.53]], ['S', [0.5, 0.29], [0.5, 0.82]], ['H', [0.12, 0.85], [0.88, 0.82]]],
    // 習字模式（v0.8）：其餘的字也都畫上，字表裡每個字都有米字格的樣子
    '丨': [['S', [0.5, 0.1], [0.5, 0.9]]],
    '丿': [['P', [0.62, 0.1], [0.52, 0.45], [0.22, 0.88]]],
    '丶': [['D', [0.42, 0.35], [0.58, 0.6]]],
    '乀': [['N', [0.2, 0.2], [0.55, 0.55], [0.85, 0.78]]],
    '二': [['H', [0.25, 0.3], [0.75, 0.28]], ['H', [0.1, 0.72], [0.9, 0.69]]],
    '八': [['P', [0.42, 0.22], [0.36, 0.5], [0.12, 0.84]], ['N', [0.55, 0.22], [0.7, 0.55], [0.9, 0.84]]],
    '入': [['P', [0.46, 0.2], [0.4, 0.48], [0.12, 0.82]], ['N', [0.36, 0.14], [0.62, 0.48], [0.9, 0.84]]],
    '卜': [['S', [0.42, 0.1], [0.42, 0.9]], ['D', [0.47, 0.42], [0.66, 0.6]]],
    '寸': [['H', [0.12, 0.32], [0.88, 0.29]], ['G', [0.62, 0.1], [0.62, 0.86], [0.48, 0.78]], ['D', [0.3, 0.5], [0.42, 0.64]]],
    '才': [['H', [0.12, 0.3], [0.88, 0.27]], ['G', [0.6, 0.1], [0.6, 0.88], [0.46, 0.8]], ['P', [0.56, 0.34], [0.45, 0.55], [0.18, 0.8]]],
    '干': [['H', [0.25, 0.22], [0.75, 0.2]], ['H', [0.1, 0.5], [0.9, 0.47]], ['S', [0.5, 0.2], [0.5, 0.9]]],
    '于': [['H', [0.25, 0.22], [0.75, 0.2]], ['H', [0.1, 0.5], [0.9, 0.47]], ['G', [0.55, 0.2], [0.55, 0.88], [0.4, 0.8]]],
    '刃': [['J', [0.2, 0.2], [0.78, 0.18], [0.72, 0.86], [0.6, 0.78]], ['P', [0.52, 0.22], [0.42, 0.5], [0.12, 0.86]], ['D', [0.32, 0.42], [0.45, 0.56]]],
    '夕': [['P', [0.5, 0.1], [0.4, 0.35], [0.15, 0.6]], ['W', [0.32, 0.33], [0.74, 0.3], [0.25, 0.9]], ['D', [0.42, 0.48], [0.56, 0.66]]],
    '久': [['P', [0.5, 0.1], [0.38, 0.35], [0.15, 0.55]], ['W', [0.3, 0.32], [0.68, 0.3], [0.2, 0.9]], ['N', [0.45, 0.48], [0.68, 0.7], [0.9, 0.88]]],
    '巾': [['S', [0.22, 0.25], [0.22, 0.78]], ['J', [0.23, 0.26], [0.78, 0.24], [0.76, 0.8], [0.64, 0.72]], ['S', [0.5, 0.08], [0.5, 0.92]]],
    '尸': [['Z', [0.22, 0.18], [0.78, 0.16], [0.76, 0.5]], ['H', [0.24, 0.48], [0.75, 0.46]], ['P', [0.24, 0.2], [0.22, 0.55], [0.06, 0.9]]],
    '工': [['H', [0.2, 0.25], [0.8, 0.23]], ['S', [0.5, 0.24], [0.5, 0.76]], ['H', [0.1, 0.78], [0.9, 0.75]]],
    '土': [['H', [0.2, 0.38], [0.8, 0.35]], ['S', [0.5, 0.1], [0.5, 0.8]], ['H', [0.1, 0.82], [0.9, 0.79]]],
    '下': [['H', [0.1, 0.2], [0.9, 0.18]], ['S', [0.5, 0.19], [0.5, 0.9]], ['D', [0.55, 0.45], [0.7, 0.6]]],
    '千': [['P', [0.72, 0.1], [0.55, 0.2], [0.3, 0.26]], ['H', [0.12, 0.45], [0.88, 0.42]], ['S', [0.5, 0.26], [0.5, 0.92]]],
    '手': [['P', [0.72, 0.08], [0.55, 0.16], [0.3, 0.22]], ['H', [0.2, 0.36], [0.8, 0.33]], ['H', [0.12, 0.58], [0.88, 0.55]], ['G', [0.55, 0.33], [0.55, 0.9], [0.4, 0.82]]],
    '方': [['D', [0.46, 0.06], [0.54, 0.18]], ['H', [0.12, 0.3], [0.88, 0.27]], ['J', [0.42, 0.42], [0.76, 0.4], [0.66, 0.88], [0.54, 0.8]], ['P', [0.44, 0.42], [0.36, 0.62], [0.1, 0.88]]],
    '尺': [['Z', [0.22, 0.14], [0.76, 0.12], [0.74, 0.44]], ['H', [0.24, 0.44], [0.74, 0.42]], ['P', [0.25, 0.16], [0.22, 0.5], [0.06, 0.9]], ['N', [0.38, 0.5], [0.65, 0.72], [0.92, 0.88]]],
    '文': [['D', [0.46, 0.06], [0.54, 0.18]], ['H', [0.12, 0.3], [0.88, 0.27]], ['P', [0.68, 0.32], [0.5, 0.58], [0.12, 0.9]], ['N', [0.34, 0.4], [0.62, 0.68], [0.9, 0.9]]],
    '不': [['H', [0.1, 0.2], [0.9, 0.18]], ['P', [0.6, 0.2], [0.45, 0.45], [0.1, 0.7]], ['S', [0.5, 0.32], [0.5, 0.92]], ['D', [0.58, 0.5], [0.78, 0.68]]],
    '牛': [['P', [0.42, 0.08], [0.36, 0.2], [0.24, 0.3]], ['H', [0.22, 0.34], [0.78, 0.31]], ['H', [0.1, 0.58], [0.9, 0.55]], ['S', [0.52, 0.1], [0.52, 0.92]]],
    '太': [['H', [0.12, 0.35], [0.88, 0.32]], ['P', [0.5, 0.1], [0.47, 0.4], [0.1, 0.86]], ['N', [0.5, 0.42], [0.7, 0.66], [0.92, 0.82]], ['D', [0.46, 0.62], [0.58, 0.78]]],
    '斤': [['P', [0.6, 0.08], [0.45, 0.18], [0.2, 0.26]], ['P', [0.3, 0.26], [0.28, 0.55], [0.1, 0.9]], ['H', [0.32, 0.48], [0.88, 0.45]], ['S', [0.66, 0.47], [0.66, 0.92]]],
    '可': [['H', [0.1, 0.18], [0.9, 0.16]], ['S', [0.25, 0.38], [0.26, 0.72]], ['Z', [0.26, 0.39], [0.56, 0.37], [0.55, 0.7]], ['H', [0.27, 0.68], [0.55, 0.67]], ['G', [0.74, 0.17], [0.74, 0.9], [0.6, 0.82]]],
    '用': [['P', [0.26, 0.1], [0.25, 0.5], [0.12, 0.88]], ['J', [0.27, 0.12], [0.76, 0.1], [0.74, 0.88], [0.62, 0.8]], ['H', [0.27, 0.36], [0.74, 0.34]], ['H', [0.27, 0.6], [0.74, 0.58]], ['S', [0.5, 0.12], [0.5, 0.88]]],
    '古': [['H', [0.1, 0.2], [0.9, 0.18]], ['S', [0.5, 0.08], [0.5, 0.46]], ['S', [0.25, 0.5], [0.26, 0.86]], ['Z', [0.26, 0.51], [0.75, 0.49], [0.73, 0.85]], ['H', [0.27, 0.83], [0.73, 0.82]]],
    '石': [['H', [0.1, 0.2], [0.9, 0.18]], ['P', [0.48, 0.2], [0.35, 0.4], [0.08, 0.7]], ['S', [0.3, 0.5], [0.31, 0.86]], ['Z', [0.31, 0.51], [0.78, 0.49], [0.76, 0.85]], ['H', [0.32, 0.83], [0.76, 0.82]]],
    '打': [['H', [0.08, 0.32], [0.38, 0.3]], ['G', [0.24, 0.1], [0.24, 0.88], [0.12, 0.8]], ['T', [0.1, 0.68], [0.4, 0.52]], ['H', [0.5, 0.2], [0.92, 0.18]], ['G', [0.74, 0.19], [0.74, 0.9], [0.6, 0.82]]],
    '平': [['H', [0.2, 0.2], [0.8, 0.18]], ['D', [0.3, 0.32], [0.4, 0.48]], ['P', [0.7, 0.3], [0.64, 0.42], [0.56, 0.5]], ['H', [0.1, 0.56], [0.9, 0.53]], ['S', [0.5, 0.2], [0.5, 0.92]]],
    '半': [['D', [0.3, 0.1], [0.4, 0.28]], ['P', [0.7, 0.1], [0.65, 0.2], [0.58, 0.3]], ['H', [0.2, 0.4], [0.8, 0.37]], ['H', [0.1, 0.62], [0.9, 0.59]], ['S', [0.5, 0.12], [0.5, 0.92]]],
    '永': [['D', [0.42, 0.07], [0.52, 0.17]], ['J', [0.32, 0.3], [0.52, 0.26], [0.5, 0.88], [0.36, 0.78]], ['W', [0.1, 0.48], [0.36, 0.4], [0.08, 0.76]], ['P', [0.76, 0.28], [0.52, 0.46]], ['N', [0.52, 0.46], [0.72, 0.68], [0.9, 0.74]]],
  };

  // 變體的示意筆形（SVG path，viewBox 0 0 100 100）：fill 為真的是填色的形，否則是一道筆
  const V = {
    longH: { d: 'M12 52 L88 48' }, shortH: { d: 'M36 51 L64 49' },
    needle: { d: 'M45 8 L55 8 L53 70 L50 94 L47 70 Z', fill: true }, dew: { d: 'M50 8 L50 78', dot: [50, 82, 7] },
    slantP: { d: 'M72 12 Q58 55 18 88' }, flatP: { d: 'M78 34 Q52 46 20 54' }, vertP: { d: 'M52 8 L52 50 Q50 76 20 90' },
    shortD: { d: 'M42 38 Q60 44 60 60 Q52 68 46 58 Q42 50 42 38 Z', fill: true }, longD: { d: 'M30 30 Q62 44 74 70 Q64 78 56 68 Q44 50 30 30 Z', fill: true },
    slantN: { d: 'M24 14 Q48 48 70 74 Q80 82 92 82' }, flatN: { d: 'M10 50 Q40 58 64 66 Q78 70 94 68' },
    rise: { d: 'M22 76 L80 36' }, horiz: { d: 'M16 52 L84 50' },
  };

  // wait：next（按 Enter／空白）、key（按那一筆的鍵）、write（照筆順寫出那個字）
  const STEPS = [
    { kind: 'intro', wait: 'next', zh: '零維：世界只有一個點。點是一切筆畫的開頭——落筆是一個點，點拉長了就是線。接下來十步，每一步按一個鍵，看那一筆從哪裡起筆、往哪裡收。', en: 'Zero dimensions: the world is a single point. Every stroke begins as a point; drag it and it becomes a line. In the next ten steps, press one key each and watch where the stroke starts and ends.' },
    { kind: 'stroke', code: 'H', wait: 'key', ex: '一三十', zh: '1 · 橫：由左往右，平平寫過去（微微往右上）。', en: '1 · Horizontal: left to right, almost level.' },
    { kind: 'stroke', code: 'S', wait: 'key', ex: '十中川', zh: '2 · 豎：由上往下，直直寫下來。', en: '2 · Vertical: top to bottom.' },
    { kind: 'stroke', code: 'P', wait: 'key', ex: '人八千', zh: '3 · 撇：由右上往左下，越寫越輕，甩出去。', en: '3 · Left-falling: upper right to lower left, lifting off.' },
    { kind: 'stroke', code: 'D', wait: 'key', ex: '主文下', zh: '4 · 點：一頓就收，像一滴墨落在紙上。', en: '4 · Dot: a short press, like a drop of ink.' },
    { kind: 'stroke', code: 'N', wait: 'key', ex: '人大木', zh: '5 · 捺：由左上往右下，越寫越重，一頓之後平平送出去。', en: '5 · Right-falling: upper left to lower right, pressing harder, then easing out.' },
    { kind: 'stroke', code: 'T', wait: 'key', ex: '打', zh: '6 · 提：由左下往右上，短而快地挑上去（「打」的第三筆）。', en: '6 · Rising: a quick flick from lower left to upper right (the third stroke of 打).' },
    { kind: 'stroke', code: 'G', wait: 'key', ex: '寸才水', zh: '7 · 豎鉤：先豎下來，到底往左上一挑。', en: '7 · Vertical hook: down, then flick up-left at the bottom.' },
    { kind: 'stroke', code: 'Z', wait: 'key', ex: '口中', zh: '8 · 橫折：先橫，到右邊一頓，折下來成豎。', en: '8 · Horizontal turn: across, pause, then turn down.' },
    { kind: 'stroke', code: 'J', wait: 'key', ex: '月用方', zh: '9 · 橫折鉤：先橫、折下來，到底再往左上一鉤。', en: '9 · Turn and hook: across, down, then hook to the left.' },
    { kind: 'stroke', code: 'W', wait: 'key', ex: '水夕久', zh: '0 · 橫撇：先短短一橫，折回來往左下撇出去。', en: '0 · Horizontal-then-falling: a short horizontal, then sweep down-left.' },
    // 同一筆，不同樣子
    { kind: 'variant', code: 'H', wait: 'key', title: '橫：有長有短', titleEn: 'horizontal, long and short', items: [['長橫', V.longH, '三', '最後一橫'], ['短橫', V.shortH, '三', '中間一橫']], itemsEn: [['long', 'the last stroke'], ['short', 'the middle stroke']], zh: '「三」的三橫：第一橫短、中間最短、最後一橫最長。長短不同，按的都是 1。', en: 'The three horizontals of 三: short, shortest, longest. All of them are key 1.' },
    { kind: 'variant', code: 'S', wait: 'key', title: '豎：收筆有尖有圓', titleEn: 'vertical, sharp or round end', items: [['懸針', V.needle, '中', '中間那一豎'], ['垂露', V.dew, '上', '那一豎']], itemsEn: [['hanging needle', 'the middle vertical'], ['dewdrop', 'the vertical']], zh: '收成尖的豎叫「懸針」，像「中」中間那一豎；收筆頓住、圓圓的叫「垂露」，像「上」那一豎。都按 2。', en: 'A vertical can end sharp ("hanging needle", as in 中) or blunt ("dewdrop", as in 上). Both are key 2.' },
    { kind: 'variant', code: 'P', wait: 'key', title: '撇：斜、平、豎', titleEn: 'left-falling, slanted, flat, vertical', items: [['斜撇', V.slantP, '人', '第一筆'], ['平撇', V.flatP, '千', '第一筆'], ['豎撇', V.vertP, '川', '第一筆']], itemsEn: [['slanted', 'first stroke'], ['flat', 'first stroke'], ['vertical', 'first stroke']], zh: '撇有斜撇（人）、平撇（「千」的第一筆，很平）、豎撇（「川」「月」的第一筆：先直直下來再往左撇）。豎撇在標準字體裡另有名字，這個遊戲把三種都算撇，按 3。', en: 'Left-falling strokes can be slanted (人), flat (first stroke of 千) or vertical-then-falling (first stroke of 川 and 月). The last one has its own name in the standard; this game counts all three as key 3.' },
    { kind: 'variant', code: 'D', wait: 'key', title: '點：長短、方向、讓位', titleEn: 'dot, long, short and making room', items: [['短點', V.shortD, '主', '第一筆'], ['長點', V.longD, '不', '最後一筆'], ['捺變點', V.shortD, '林', '左邊「木」的最後一筆']], itemsEn: [['short dot', 'first stroke'], ['long dot', 'last stroke'], ['捺 shrinks to a dot', 'last stroke of the left 木']], zh: '點有長有短：「主」上面是短點，「不」最後一筆是長點。還有一種：「木」單獨寫時最後一筆是捺，放到「林」的左邊就縮成一點，讓位給右邊。都按 4。', en: 'Dots vary: a short dot on top of 主, a long dot ending 不. And when 木 sits on the left of 林, its final right-falling stroke shrinks into a dot to make room. All key 4.' },
    { kind: 'variant', code: 'N', wait: 'key', title: '捺：斜與平', titleEn: 'right-falling, slanted and flat', items: [['斜捺', V.slantN, '大', '最後一筆'], ['平捺', V.flatN, '是', '最後一筆']], itemsEn: [['slanted', 'last stroke'], ['flat', 'last stroke']], zh: '捺有斜捺（「人」「大」），也有平捺：「是」的最後一筆平平地拖出去。都按 5。', en: 'Right-falling strokes can be slanted (人, 大) or flat (the last stroke of 是). Both key 5.' },
    { kind: 'variant', code: 'T', wait: 'key', title: '提：橫到了左邊會變提', titleEn: 'a horizontal on the left becomes a rise', items: [['橫', V.horiz, '土', '最後一筆'], ['提', V.rise, '地', '左邊「土」的最後一筆']], itemsEn: [['horizontal', 'last stroke'], ['rising', 'last stroke of the left 土']], zh: '一個字縮到左邊當偏旁，最後一橫常變成提：「土」單獨寫是橫，到了「地」的左邊就往右上挑。「打」左邊（提手旁）的第三筆也是提。按 6。', en: 'When a character shrinks into a left-side component, its last horizontal often becomes a rising stroke: 土 ends with a horizontal, but inside 地 it rises. The third stroke of 打 is a rise too. Key 6.' },
    // 筆順的大規則，與例外
    { kind: 'rule', ch: '十', wait: 'write', rule: '先橫後豎', ruleEn: 'horizontal before vertical', zh: '筆順規則一：先橫後豎。寫「十」。', en: 'Rule 1: horizontal before vertical. Write 十.' },
    { kind: 'rule', ch: '人', wait: 'write', rule: '先撇後捺', ruleEn: 'left-falling before right-falling', zh: '規則二：先撇後捺。寫「人」——這個字就是你。', en: 'Rule 2: left-falling before right-falling. Write 人, the character that is you.' },
    { kind: 'rule', ch: '三', wait: 'write', rule: '從上到下', ruleEn: 'top to bottom', zh: '規則三：從上到下。寫「三」。', en: 'Rule 3: top to bottom. Write 三.' },
    { kind: 'rule', ch: '川', wait: 'write', rule: '從左到右', ruleEn: 'left to right', zh: '規則四：從左到右。寫「川」。', en: 'Rule 4: left to right. Write 川.' },
    { kind: 'rule', ch: '月', wait: 'write', rule: '先外後內', ruleEn: 'outside before inside', zh: '規則五：先外後內——先寫框，再寫裡面。寫「月」。', en: 'Rule 5: outside before inside. Write 月.' },
    { kind: 'rule', ch: '口', wait: 'write', rule: '先外後內再封口', ruleEn: 'close the frame last', zh: '規則六：四面圍起來的框，裡面寫完才封口——「口」底下那一橫最後寫。', en: 'Rule 6: a closed frame is sealed last; the bottom of 口 comes last.' },
    { kind: 'rule', ch: '水', wait: 'write', rule: '先中間後兩邊', ruleEn: 'middle before the sides', zh: '規則七：左右對稱的字先寫中間，再寫兩邊。寫「水」。', en: 'Rule 7: middle before the two sides. Write 水.' },
    { kind: 'rule', ch: '上', wait: 'write', rule: '例外', ruleEn: 'an exception', zh: '規則是大方向，不是鐵律：「上」先寫豎，再寫兩橫。所以遊戲裡每個字都標著筆順與按鍵，照著寫就對。', en: 'Rules are tendencies, not laws: 上 starts with the vertical. That is why every character in the game shows its strokes and keys.' },
    // 把筆合成字
    { kind: 'write', ch: '木', wait: 'write', zh: '把筆合起來：橫、豎、撇、捺，就是「木」。', en: 'Put strokes together: horizontal, vertical, left-falling, right-falling make 木 (tree).' },
    { kind: 'write', ch: '本', wait: 'write', zh: '字可以再加筆：「木」底下添一短橫，就是「本」（根本）。', en: 'Characters grow by adding strokes: 木 plus a short horizontal at the root is 本 (root).' },
    { kind: 'write', ch: '永', wait: 'write', zh: '「永字八法」：相傳一個「永」字藏著書法的八種筆法。今天算五筆，古人把橫折鉤、橫撇再拆開，就是八個動作。寫一個「永」。', en: '"Eight principles of 永": this character is said to hold the eight basic brush techniques. Today it counts as five strokes; split the turns apart and you get eight motions. Write 永.' },
    // 出零維：寫永熟悉漢字，補上「九九歸一」的一進入下一章（「九」的第二筆是橫折彎鉤、「歸」簡體作「归」，都不在十筆與繁簡一體之內，只看不寫）
    { kind: 'one', ch: '一', wait: 'write', zh: '最後一筆：補上成語「九九歸一」的「一」。這原是算盤上的口訣，算來算去又回到原處，比喻歸根到底。點拉長了就是線；走完四個維度，也會回到這一條線。', en: 'One last stroke: complete the idiom 九九歸一, "nine nines return to one", an old abacus rhyme: however far you count, you come back to where you began. Write 一 (one). The point stretches into a line, and after four dimensions you will return to this line.' },
  ];

  // 英文版多的六關：試寫幾個常見的字，每個附拼音、字義與好記的說法（字源有疑的只說「好記」，不說成定論）
  const TRY = [
    { kind: 'try', ch: '大', wait: 'write', zh: '試寫：大。一個人張開雙臂：先寫那一橫（雙臂），再寫撇和捺（身體與兩腿）。', en: 'Try it: 大 (dà) means big. It began as a picture of a person with arms spread wide: write the horizontal (the arms) first, then 丿 and 乀 (the body and legs).' },
    { kind: 'try', ch: '天', wait: 'write', zh: '試寫：天。大的上面再加一橫：人頭上的那一片，就是天。先寫上面那一橫。', en: '天 (tiān) means sky or heaven. To remember it, think of one more line above 大: what is over a person\'s head. Both horizontals first, top one first, then 丿 and 乀.' },
    { kind: 'try', ch: '火', wait: 'write', zh: '試寫：火。最早畫的是火焰：先兩點火星（點、短撇），再寫火焰的撇和捺。', en: '火 (huǒ) means fire. It began as a picture of flames: two sparks first (a dot, then the short left-falling stroke on the right), then the flame, 丿 and 乀.' },
    { kind: 'try', ch: '中', wait: 'write', zh: '試寫：中。好記的說法：一豎穿過一個口的正中。先寫口（左邊一豎、上面帶右邊一折、底下封口），最後一豎穿過去。', en: '中 (zhōng) means middle. To remember it, think of a line through the middle of a box. Write the box first (left side, then the top and right in one turning stroke, then the bottom), and the long vertical last.' },
    { kind: 'try', ch: '王', wait: 'write', zh: '試寫：王。三橫一豎。《說文》引的舊說：三橫是天、地、人，把三者連起來的是王。最上一橫、中間一橫、那一豎，最下一橫最後寫。', en: '王 (wáng) means king. Three horizontals joined by one vertical; an old explanation quoted in the Shuowen dictionary reads the lines as heaven, humankind and earth, joined by the king. Top line, middle line, the vertical, and the bottom line last.' },
    { kind: 'try', ch: '子', wait: 'write', zh: '試寫：子。最早畫的是一個伸著雙臂的嬰孩：先寫一橫折下來的橫撇，再寫帶鉤的身子，最後是雙臂那一橫。', en: '子 (zǐ) means child. It began as a picture of a baby holding out its arms: first the short horizontal that turns down (key 0), then the hooked body (key 7), then the arms (key 1).' },
  ];
  const iBen = STEPS.findIndex(s => s.ch === '本');
  const STEPS_EN = STEPS.slice(0, iBen + 1).concat(TRY, STEPS.slice(iBen + 1));

  // 日文版（v0.7）：二十九步各一句日文（照 kind:code／ch 對上）；變體的標題與項目、規則名另給
  const JA = {
    'intro:': '零次元：世界は点が一つあるだけ。点はあらゆる画の始まり——筆を下ろせば点、点を引けば線。これから十歩、一歩ごとにキーを一つ押して、その画がどこから始まり、どこで止まるかを見よう。',
    'stroke:H': '1 · 横画：左から右へ、ほぼ水平に（少し右上がり）。', 'stroke:S': '2 · 縦画：上から下へ、まっすぐ。', 'stroke:P': '3 · 左払い：右上から左下へ、だんだん軽く、払い抜く。',
    'stroke:D': '4 · 点：短く押さえてすぐ離す。紙に落ちた墨の一滴。', 'stroke:N': '5 · 右払い：左上から右下へ、だんだん強く、止めてから平らに送り出す。', 'stroke:T': '6 · はね上げ：左下から右上へ、短く速く跳ね上げる（「打」の三画目）。',
    'stroke:G': '7 · 縦はね：縦に下ろし、下で左上へはねる。', 'stroke:Z': '8 · 横折れ：横に引き、右端で止めて、折れて縦に下ろす。', 'stroke:J': '9 · 横折れはね：横に引いて折れ、下で左上へはねる。', 'stroke:W': '0 · 横払い：短い横から折り返して、左下へ払う。',
    'variant:H': ['横画：長短', [['長い', '最後の画'], ['短い', '真ん中の画']], '「三」の三本の横：一本目は短く、真ん中がいちばん短く、最後がいちばん長い。長さは違っても、押すのはみな 1。'],
    'variant:S': ['縦画：とめとはらい', [['懸針', '真ん中の縦'], ['垂露', 'その縦']], '先を尖らせて抜く縦を「懸針」という（「中」の真ん中の縦）。止めて丸く収める縦は「垂露」（「上」の縦）。どちらも 2。'],
    'variant:P': ['左払い：斜め・平ら・縦', [['斜め', '一画目'], ['平ら', '一画目'], ['縦から', '一画目']], '左払いには斜め（人）、平ら（「千」の一画目）、縦から払う形（「川」「月」の一画目：まっすぐ下ろしてから左へ払う）がある。標準の字体では最後のものに別の名があるが、この遊びでは三つとも左払い、3 を押す。'],
    'variant:D': ['点：長短・向き・譲り', [['短い点', '一画目'], ['長い点', '最後の画'], ['払いが点に', '左の「木」の最後の画']], '点にも長短がある：「主」の上は短い点、「不」の最後は長い点。もう一つ：「木」を一字で書くと最後は右払いだが、「林」の左に置くと点に縮んで右に場所を譲る。どれも 4。'],
    'variant:N': ['右払い：斜めと平ら', [['斜め', '最後の画'], ['平ら', '最後の画']], '右払いには斜め（「人」「大」）と平らなもの（「是」の最後の画は平らに引く）がある。どちらも 5。'],
    'variant:T': ['はね上げ：左に来た横ははねる', [['横画', '最後の画'], ['はね上げ', '左の「土」の最後の画']], '字が左の偏に縮むと、最後の横はよく跳ね上げに変わる：「土」は一字なら横だが、「地」の左では右上へ跳ねる。「打」の左（手偏）の三画目もはね上げ。6 を押す。'],
    'rule:十': ['横が先、縦が後', '筆順の規則その一：横が先、縦が後。「十」を書こう。'], 'rule:人': ['左払いが先、右払いが後', '規則その二：左払いが先、右払いが後。「人」を書こう——この字があなただ。'],
    'rule:三': ['上から下へ', '規則その三：上から下へ。「三」を書こう。'], 'rule:川': ['左から右へ', '規則その四：左から右へ。「川」を書こう。'],
    'rule:月': ['外が先、中が後', '規則その五：外が先、中が後——まず囲みを書き、それから中身。「月」を書こう。'], 'rule:口': ['囲みは最後に閉じる', '規則その六：四方を囲む枠は、中を書き終えてから閉じる——「口」の下の横は最後。'],
    'rule:水': ['真ん中が先、両側が後', '規則その七：左右対称の字は真ん中を先に、両側を後に。「水」を書こう。'], 'rule:上': ['例外', '規則は大筋であって鉄則ではない：「上」は縦が先、横二本が後。だからこの遊びでは、どの字にも筆順とキーが示してある。そのとおりに書けばよい。'],
    'write:木': '画を組む：横・縦・左払い・右払いで「木」。', 'write:本': '字は画を足して育つ：「木」の根元に短い横を添えると「本」（根本）。',
    'write:永': '「永字八法」：一つの「永」の字に、書の八つの筆法が隠れているという。今は五画と数えるが、折れとはねを分ければ八つの動きになる。「永」を書こう。',
    'one:一': '最後の一画：成語「九九帰一」の「一」を書き足す。もとは算盤の口訣——数え続けても元に戻る、根本に帰るというたとえ。点を引けば線になる。四つの次元を巡っても、この線に戻ってくる。',
  };
  for (const s of STEPS) {
    const j = JA[s.kind + ':' + (s.code || s.ch || '')]; if (j === undefined) throw new Error('日文版序章缺一步：' + s.kind + (s.code || s.ch || ''));
    if (s.kind === 'variant') { s.titleJa = j[0]; s.itemsJa = j[1]; s.ja = j[2]; } else if (s.kind === 'rule') { s.ruleJa = j[0]; s.ja = j[1]; } else s.ja = j;
  }
  // 日文版多的六關：日本人本來就認得這些字，所以重點放在「這裡的筆順跟日本一不一樣」——王、玉、主在日本是先豎後橫（§2.22），這個遊戲照中文的筆順寫，說明裡註明。
  const TRY_JA = [
    { kind: 'try', ch: '大', wait: 'write', zh: TRY[0].zh, en: TRY[0].en, ja: '大（ダイ・おお-きい）。人が両腕を広げた姿から：まず横（腕）、それから左払いと右払い（体と両脚）。日本の筆順と同じ。' },
    { kind: 'try', ch: '火', wait: 'write', zh: TRY[2].zh, en: TRY[2].en, ja: '火（カ・ひ）。炎の形から：まず二つの火の粉（点、右の短い左払い）、それから炎の左払いと右払い。日本の筆順と同じ。' },
    { kind: 'try', ch: '中', wait: 'write', zh: TRY[3].zh, en: TRY[3].en, ja: '中（チュウ・なか）。口の真ん中を縦が貫く：まず口（左の縦、上から右への折れ、下を閉じる）、最後に縦。日本の筆順と同じ。' },
    { kind: 'try', ch: '王', wait: 'write', zh: TRY[4].zh, en: TRY[4].en, ja: '王（オウ）。ここが日本と違う：日本の筆順は 横→縦→横→横 だが、この遊びは中国語の筆順で書く——上の横、真ん中の横、縦、最後に下の横。' },
    { kind: 'try', ch: '玉', wait: 'write', zh: '試寫：玉。王加一點：三橫一豎照中文的筆順（橫、橫、豎、橫），最後一點。', en: '玉 (yù) means jade: 王 plus a dot. Write 王 in the Chinese order (horizontal, horizontal, vertical, horizontal), then the dot.', ja: '玉（ギョク・たま）。王に点を一つ。王は中国語の筆順（横・横・縦・横）で、そのあと点。日本の筆順（横・縦・横・横・点）とは違う。' },
    { kind: 'try', ch: '主', wait: 'write', zh: '試寫：主。點下一個王：先點，再照中文的筆順寫王（橫、橫、豎、橫）。', en: '主 (zhǔ) means master: a dot over 王. The dot first, then 王 in the Chinese order (horizontal, horizontal, vertical, horizontal).', ja: '主（シュ・ぬし）。点の下に王。点、それから王を中国語の筆順で：横・横・縦・横。日本の筆順（点・横・縦・横・横）とは違う。' },
  ];
  const STEPS_JA = STEPS.slice(0, iBen + 1).concat(TRY_JA, STEPS.slice(iBen + 1));
  const list = (g) => (g.pro && g.pro.steps) || STEPS;

  const PROLOGUE = {
    STEPS, STEPS_EN, STEPS_JA, TRY, TRY_JA, GLYPHS, V,
    Y: 2.7,   // 那個點在紙的上方，底下留給說明
    // 開始時就決定走哪一份：英文版、日文版各多六關（中途換語言不改步數）
    start(g) { g.pro = { i: -1, k: 0, t: 0, auto: 0, done: false, steps: window.EN && EN.ja ? STEPS_JA : window.EN && EN.on ? STEPS_EN : STEPS }; g.p.x = R.W / 2; g.p.y = PROLOGUE.Y; PROLOGUE.next(g); },
    step(g) { return g.pro && list(g)[g.pro.i]; },
    next(g) {
      const P = g.pro; if (!P) return;
      P.i++; P.k = 0; P.t = 0; P.auto = 0; P.ok = false;
      if (P.i >= list(g).length) { PROLOGUE.finish(g); return; }
      g.buf = []; g.emit('buf');
      g.emit('prologue', PROLOGUE.view(g));
    },
    view(g) { const P = g.pro, L = list(g); if (!P || !L[P.i]) return null; return { i: P.i, n: L.length, step: L[P.i], k: P.k, ok: P.ok }; },
    advance(g) { const st = PROLOGUE.step(g); if (st && (st.wait === 'next' || g.pro.ok)) { SFX.learn(); PROLOGUE.next(g); } },
    // 在序章裡寫一筆：從那個點長出來；照這一步要的對不對
    stroke(g, code) {
      const P = g.pro, st = PROLOGUE.step(g); if (!P || !st) return;
      const s = R.STROKES[code];
      g.marks.push(s.dot ? { code, x: R.W / 2 + 0.5, y: PROLOGUE.Y + 0.5, fx: 1, fy: 1, r: 0.8, t: 0, life: 1.6, seed: 1 } : { code, pts: s.path.map(([a, b]) => [R.W / 2 + a * 4, PROLOGUE.Y + b * 4]), t: 0, life: 1.6, seed: (Math.random() * 1e9) | 0, big: 1.4 });
      if (P.ok) return;
      if (st.wait === 'key') {
        if (code === st.code) { P.ok = true; P.auto = 0.9; g.emit('prologue', PROLOGUE.view(g)); }
        else g.emit('toast', { s: EN.tr('這是' + s.name + '（' + s.key + '）；這一步要' + R.STROKES[st.code].name + '（' + R.STROKES[st.code].key + '）', 'That was ' + s.en + ' (key ' + s.key + '); this step needs ' + R.STROKES[st.code].en + ' (key ' + R.STROKES[st.code].key + ')', 'それは' + s.ja + '（' + s.key + '）。この歩は' + R.STROKES[st.code].ja + '（' + R.STROKES[st.code].key + '）'), k: 'dim' });
      } else if (st.wait === 'write') {
        const seq = R.SEQ[st.ch];
        if (code === seq[P.k]) {
          P.k++; g.buf = seq.slice(0, P.k).split(''); g.emit('buf');
          if (P.k >= seq.length) { P.ok = true; P.auto = st.kind === 'one' ? 0.5 : 1.3; SFX.zheng(); g.emit('zheng', st.ch); }
        } else {   // 序章是教，寫錯不必從頭：停在這一筆，亮著的那一鍵才是
          g.emit('toast', { s: EN.tr('「' + st.ch + '」的第' + (P.k + 1) + '筆是' + R.STROKES[seq[P.k]].name + '，按亮著的 ' + R.STROKES[seq[P.k]].key, 'Stroke ' + (P.k + 1) + ' of ' + st.ch + ' is ' + R.STROKES[seq[P.k]].en + ': press the lit key ' + R.STROKES[seq[P.k]].key, '「' + st.ch + '」の' + (P.k + 1) + '画目は' + R.STROKES[seq[P.k]].ja + '：光っている ' + R.STROKES[seq[P.k]].key + ' を押す'), k: 'red' });
          g.emit('locked', seq[P.k]); SFX.fizzle();
        }
        g.emit('prologue', PROLOGUE.view(g));
      }
    },
    update(g, dt) {
      const P = g.pro; if (!P) return;
      P.t += dt;
      if (P.auto > 0) { P.auto -= dt; if (P.auto <= 0) PROLOGUE.next(g); }
    },
    candidates(g) {
      const st = PROLOGUE.step(g); if (!st || st.wait !== 'write') return [];
      const seq = R.SEQ[st.ch];
      return [{ ch: st.ch, seq, k: g.pro.k, foe: true }];
    },
    // 寫完「一」：得「由點及線」，點直接拉成線（不必再按空白鍵）
    finish(g) { g.pro.done = true; g.buf = []; g.emit('buf'); g.emit('prologue', null); g.dimClear(); g.ascendGo(); },
    // 跳過：不得成就，直接進第一章
    skip(g) { if (!g.pro) return; g.pro = null; g.emit('prologue', null); g.enterDim(1, { tutorial: !Game.tutorialDone() }); },
  };
  window.PROLOGUE = PROLOGUE;
})();
