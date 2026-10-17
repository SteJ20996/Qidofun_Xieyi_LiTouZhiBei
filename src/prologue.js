// prologue.js —— 序章 · 零維 · 點：世界只有一個點。教十種筆畫的樣子（從哪裡起筆、往哪裡收）、同一筆的不同樣子、
// 筆順的大規則與例外，把筆合成字、寫一個「永」熟悉漢字；最後補上成語「九九歸一」的「一」——點拉長成一條線，得成就「由點及線」，進第一章。可以跳過。
// 每一步只亮該按的那一鍵（十筆列與筆順列），其餘黯淡；寫錯不必從頭，停在那一筆再按。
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
    { kind: 'variant', code: 'H', wait: 'key', title: '橫：有長有短', items: [['長橫', V.longH, '三', '最後一橫'], ['短橫', V.shortH, '三', '中間一橫']], zh: '「三」的三橫：第一橫短、中間最短、最後一橫最長。長短不同，按的都是 1。', en: 'The three horizontals of 三: short, shortest, longest. All of them are key 1.' },
    { kind: 'variant', code: 'S', wait: 'key', title: '豎：收筆有尖有圓', items: [['懸針', V.needle, '中', '中間那一豎'], ['垂露', V.dew, '上', '那一豎']], zh: '收成尖的豎叫「懸針」，像「中」中間那一豎；收筆頓住、圓圓的叫「垂露」，像「上」那一豎。都按 2。', en: 'A vertical can end sharp ("hanging needle", as in 中) or blunt ("dewdrop", as in 上). Both are key 2.' },
    { kind: 'variant', code: 'P', wait: 'key', title: '撇：斜、平、豎', items: [['斜撇', V.slantP, '人', '第一筆'], ['平撇', V.flatP, '千', '第一筆'], ['豎撇', V.vertP, '川', '第一筆']], zh: '撇有斜撇（人）、平撇（「千」的第一筆，很平）、豎撇（「川」「月」的第一筆：先直直下來再往左撇）。豎撇在標準字體裡另有名字，這個遊戲把三種都算撇，按 3。', en: 'Left-falling strokes can be slanted (人), flat (first stroke of 千) or vertical-then-falling (first stroke of 川 and 月). The last one has its own name in the standard; this game counts all three as key 3.' },
    { kind: 'variant', code: 'D', wait: 'key', title: '點：長短、方向、讓位', items: [['短點', V.shortD, '主', '第一筆'], ['長點', V.longD, '不', '最後一筆'], ['捺變點', V.shortD, '林', '左邊「木」的最後一筆']], zh: '點有長有短：「主」上面是短點，「不」最後一筆是長點。還有一種：「木」單獨寫時最後一筆是捺，放到「林」的左邊就縮成一點，讓位給右邊。都按 4。', en: 'Dots vary: a short dot on top of 主, a long dot ending 不. And when 木 sits on the left of 林, its final right-falling stroke shrinks into a dot to make room. All key 4.' },
    { kind: 'variant', code: 'N', wait: 'key', title: '捺：斜與平', items: [['斜捺', V.slantN, '大', '最後一筆'], ['平捺', V.flatN, '是', '最後一筆']], zh: '捺有斜捺（「人」「大」），也有平捺：「是」的最後一筆平平地拖出去。都按 5。', en: 'Right-falling strokes can be slanted (人, 大) or flat (the last stroke of 是). Both key 5.' },
    { kind: 'variant', code: 'T', wait: 'key', title: '提：橫到了左邊會變提', items: [['橫', V.horiz, '土', '最後一筆'], ['提', V.rise, '地', '左邊「土」的最後一筆']], zh: '一個字縮到左邊當偏旁，最後一橫常變成提：「土」單獨寫是橫，到了「地」的左邊就往右上挑。「打」左邊（提手旁）的第三筆也是提。按 6。', en: 'When a character shrinks into a left-side component, its last horizontal often becomes a rising stroke: 土 ends with a horizontal, but inside 地 it rises. The third stroke of 打 is a rise too. Key 6.' },
    // 筆順的大規則，與例外
    { kind: 'rule', ch: '十', wait: 'write', rule: '先橫後豎', zh: '筆順規則一：先橫後豎。寫「十」。', en: 'Rule 1: horizontal before vertical. Write 十.' },
    { kind: 'rule', ch: '人', wait: 'write', rule: '先撇後捺', zh: '規則二：先撇後捺。寫「人」——這個字就是你。', en: 'Rule 2: left-falling before right-falling. Write 人, the character that is you.' },
    { kind: 'rule', ch: '三', wait: 'write', rule: '從上到下', zh: '規則三：從上到下。寫「三」。', en: 'Rule 3: top to bottom. Write 三.' },
    { kind: 'rule', ch: '川', wait: 'write', rule: '從左到右', zh: '規則四：從左到右。寫「川」。', en: 'Rule 4: left to right. Write 川.' },
    { kind: 'rule', ch: '月', wait: 'write', rule: '先外後內', zh: '規則五：先外後內——先寫框，再寫裡面。寫「月」。', en: 'Rule 5: outside before inside. Write 月.' },
    { kind: 'rule', ch: '口', wait: 'write', rule: '先外後內再封口', zh: '規則六：四面圍起來的框，裡面寫完才封口——「口」底下那一橫最後寫。', en: 'Rule 6: a closed frame is sealed last; the bottom of 口 comes last.' },
    { kind: 'rule', ch: '水', wait: 'write', rule: '先中間後兩邊', zh: '規則七：左右對稱的字先寫中間，再寫兩邊。寫「水」。', en: 'Rule 7: middle before the two sides. Write 水.' },
    { kind: 'rule', ch: '上', wait: 'write', rule: '例外', zh: '規則是大方向，不是鐵律：「上」先寫豎，再寫兩橫。所以遊戲裡每個字都標著筆順與按鍵，照著寫就對。', en: 'Rules are tendencies, not laws: 上 starts with the vertical. That is why every character in the game shows its strokes and keys.' },
    // 把筆合成字
    { kind: 'write', ch: '木', wait: 'write', zh: '把筆合起來：橫、豎、撇、捺，就是「木」。', en: 'Put strokes together: horizontal, vertical, left-falling, right-falling make 木 (tree).' },
    { kind: 'write', ch: '本', wait: 'write', zh: '字可以再加筆：「木」底下添一短橫，就是「本」（根本）。', en: 'Characters grow by adding strokes: 木 plus a short horizontal at the root is 本 (root).' },
    { kind: 'write', ch: '永', wait: 'write', zh: '「永字八法」：相傳一個「永」字藏著書法的八種筆法。今天算五筆，古人把橫折鉤、橫撇再拆開，就是八個動作。寫一個「永」。', en: '"Eight principles of 永": this character is said to hold the eight basic brush techniques. Today it counts as five strokes; split the turns apart and you get eight motions. Write 永.' },
    // 出零維：寫永熟悉漢字，補上「九九歸一」的一進入下一章（「九」的第二筆是橫折彎鉤、「歸」簡體作「归」，都不在十筆與繁簡一體之內，只看不寫）
    { kind: 'one', ch: '一', wait: 'write', zh: '最後一筆：補上成語「九九歸一」的「一」。這原是算盤上的口訣，算來算去又回到原處，比喻歸根到底。點拉長了就是線；走完四個維度，也會回到這一條線。', en: 'One last stroke: complete the idiom 九九歸一, "nine nines return to one", an old abacus rhyme: however far you count, you come back to where you began. Write 一 (one). The point stretches into a line, and after four dimensions you will return to this line.' },
  ];

  const PROLOGUE = {
    STEPS, GLYPHS, V,
    Y: 2.7,   // 那個點在紙的上方，底下留給說明
    start(g) { g.pro = { i: -1, k: 0, t: 0, auto: 0, done: false }; g.p.x = R.W / 2; g.p.y = PROLOGUE.Y; PROLOGUE.next(g); },
    step(g) { return g.pro && STEPS[g.pro.i]; },
    next(g) {
      const P = g.pro; if (!P) return;
      P.i++; P.k = 0; P.t = 0; P.auto = 0; P.ok = false;
      if (P.i >= STEPS.length) { PROLOGUE.finish(g); return; }
      g.buf = []; g.emit('buf');
      g.emit('prologue', PROLOGUE.view(g));
    },
    view(g) { const P = g.pro; if (!P || !STEPS[P.i]) return null; return { i: P.i, n: STEPS.length, step: STEPS[P.i], k: P.k, ok: P.ok }; },
    advance(g) { const st = PROLOGUE.step(g); if (st && (st.wait === 'next' || g.pro.ok)) { SFX.learn(); PROLOGUE.next(g); } },
    // 在序章裡寫一筆：從那個點長出來；照這一步要的對不對
    stroke(g, code) {
      const P = g.pro, st = PROLOGUE.step(g); if (!P || !st) return;
      const s = R.STROKES[code];
      g.marks.push(s.dot ? { code, x: R.W / 2 + 0.5, y: PROLOGUE.Y + 0.5, fx: 1, fy: 1, r: 0.8, t: 0, life: 1.6, seed: 1 } : { code, pts: s.path.map(([a, b]) => [R.W / 2 + a * 4, PROLOGUE.Y + b * 4]), t: 0, life: 1.6, seed: (Math.random() * 1e9) | 0, big: 1.4 });
      if (P.ok) return;
      if (st.wait === 'key') {
        if (code === st.code) { P.ok = true; P.auto = 0.9; g.emit('prologue', PROLOGUE.view(g)); }
        else g.emit('toast', { s: '這是' + s.name + '（' + s.key + '）；這一步要' + R.STROKES[st.code].name + '（' + R.STROKES[st.code].key + '）', k: 'dim' });
      } else if (st.wait === 'write') {
        const seq = R.SEQ[st.ch];
        if (code === seq[P.k]) {
          P.k++; g.buf = seq.slice(0, P.k).split(''); g.emit('buf');
          if (P.k >= seq.length) { P.ok = true; P.auto = st.kind === 'one' ? 0.5 : 1.3; SFX.zheng(); g.emit('zheng', st.ch); }
        } else {   // 序章是教，寫錯不必從頭：停在這一筆，亮著的那一鍵才是
          g.emit('toast', { s: '「' + st.ch + '」的第' + (P.k + 1) + '筆是' + R.STROKES[seq[P.k]].name + '，按亮著的 ' + R.STROKES[seq[P.k]].key, k: 'red' });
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
