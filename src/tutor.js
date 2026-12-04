// tutor.js —— 一維的教程：在那條線上一步一步教。「人」是什麼、1 到 0 各是哪一筆、筆怎麼照筆順組成字、怎麼轉向。
// 寫過序章（得了「由點及線」）就跳過講按鍵的那幾步（basics），只教一維怎麼打。
// 每一步中英並列（中文跟著繁簡設定轉；英文給不讀中文的人），能做的事一律用按鍵與筆形圖示示範，不靠讀懂長句。
(function () {
  'use strict';
  const R = window.R;

  // wait：'next'（按繼續）、'stroke:X'（寫那一筆）、'zheng'（正一個字）、'zheng2'（正兩個字）
  const STEPS = [
    { id: 'you', point: 'player', zh: '這個字是「人」：就是你。', en: 'This character, 人 (rén, "person"), is you.', vis: { glyph: '人' }, wait: 'next' },
    { id: 'bar', basics: true, zh: '畫面上方是十種筆畫：鍵盤 1 到 0，一個鍵寫一種。一維只開前五種。', en: 'The bar at the top shows ten strokes: keys 1 to 0, one stroke per key. On the Line, only 1–5 are open.', vis: { bar: true }, wait: 'next' },
    { id: 'k1', basics: true, zh: '按 1：寫一筆「橫」。', en: 'Press 1: a horizontal stroke (橫).', vis: { keys: 'H' }, wait: 'stroke:H' },
    { id: 'k2', basics: true, zh: '按 2：豎。', en: 'Press 2: vertical (豎).', vis: { keys: 'S' }, wait: 'stroke:S' },
    { id: 'k3', basics: true, zh: '按 3：撇。', en: 'Press 3: left-falling (撇).', vis: { keys: 'P' }, wait: 'stroke:P' },
    { id: 'k4', basics: true, zh: '按 4：點。', en: 'Press 4: dot (點).', vis: { keys: 'D' }, wait: 'stroke:D' },
    { id: 'k5', basics: true, zh: '按 5：捺。', en: 'Press 5: right-falling (捺).', vis: { keys: 'N' }, wait: 'stroke:N' },
    { id: 'shi', zh: '筆照順序寫在一起，就成了字。右邊來了一個「十」：先按 1（一），再按 2（丨）。', en: 'Strokes in the right order make a character. 十 (ten) is on your right: press 1, then 2.', vis: { ch: '十' }, wait: 'zheng',
      setup(g) { LINE.turn(g, 1); LINE.spawnOne(g, '十', 1, { x: Math.min(R.W - 1, g.p.x + 5.5), still: true, form: 0.3 }); } },
    { id: 'ren', zh: '敵也會從左邊來。先按 ← 轉向左邊，再寫「人」：3（丿）、5（乀）。', en: 'Enemies come from the left too. Press ← to face left, then write 人: 3, then 5.', vis: { turn: -1, ch: '人' }, wait: 'zheng',
      setup(g) { LINE.spawnOne(g, '人', -1, { x: Math.max(1, g.p.x - 5.5), still: true, form: 0.3 }); } },
    { id: 'rule', zh: '一維只寫得到「面向那一邊、擋在最前面」的那一個字。寫錯一筆就得從頭寫，它還會往前一衝。', en: 'You can only write the enemy in front, on the side you face. A wrong stroke resets the character, and the enemy lunges.', vis: { ch: '二', wrong: true }, wait: 'next' },
    { id: 'both', zh: '左右各來一個，自己轉向、自己寫。頭上的小字是它的筆順與按鍵。', en: 'One from each side. Turn and write them. The marks above each enemy show its strokes and keys.', vis: { both: true }, wait: 'zheng2',
      setup(g) { LINE.spawnOne(g, '二', -1, { spd: 0.5, form: 0.4 }); LINE.spawnOne(g, '卜', 1, { spd: 0.5, form: 0.4 }); } },
    { id: 'go', zh: '學會了。寫滿這一條線，維就滿了，按空白鍵升維：到二維，十種筆畫全開。', en: 'Done. Clear the Line to fill 維, then press Space to ascend to 2D, where all ten strokes open.', vis: { glyph: '維' }, wait: 'next' },
  ];

  // 引路（v0.13.7，使用者照《墨畫蒼生》的引路要的「乙」）：這一步講的是畫面上哪一處，教程框畫一條墨線連過去、朱色虛線圈住那一處（ui.js 的 aimSpec()／syncAim()）。
  // 'player' 人；'bar' 上面的筆列；{ key } 那一鍵（有 vis.keys 的步自己認）；{ foe: 字, up } 線上那一個敵（up：指它頭上的筆順）；'wei' 維那一條；'extra' I O P 三鍵；{ cb: 字 } 底下字帖列的那個字
  const AIM = { you: 'player', bar: 'bar', shi: { foe: '十' }, ren: { foe: '人' }, rule: 'front', both: { foe: '卜', up: true }, go: 'wei', x0: 'extra', xch: { cb: '元' } };
  // 日文版（v0.7）：每一步一句日文
  const JA = {
    you: 'この字は「人」：あなた自身です。', bar: '画面の上に十種の画：キーボードの 1 から 0、一つのキーが一つの画。線では前の五つだけが開く。',
    k1: '1 を押す：横画。', k2: '2 を押す：縦画。', k3: '3 を押す：左払い。', k4: '4 を押す：点。', k5: '5 を押す：右払い。',
    shi: '画を順に書くと字になる。右に「十」が来た：1（一）、次に 2（丨）。', ren: '敵は左からも来る。まず ← で左を向き、「人」を書く：3（丿）、5（乀）。',
    rule: '線では「向いている側のいちばん前」の字しか書けない。一画間違えると最初からやり直しで、敵が突っ込んでくる。',
    both: '左右から一体ずつ。自分で向きを変えて書く。頭の上の小さな字がその筆順とキー。', go: '覚えた。この線を書き切れば次元が満ちる。スペースで次元を上げて二次元へ：十画がすべて開く。',
  };
  for (const s of STEPS) { if (!JA[s.id]) throw new Error('日文版教程缺一步：' + s.id); s.ja = JA[s.id]; }
  // 越南文版（v0.12）：每一步一句越南文
  const VI = {
    you: 'Chữ này là 人 (nhân – người): chính là bạn.', bar: 'Phía trên màn hình là mười nét bút: phím 1 đến 0 trên bàn phím, mỗi phím một nét. Trên Đường chỉ mở năm nét đầu.',
    k1: 'Nhấn 1: viết một nét ngang.', k2: 'Nhấn 2: nét sổ.', k3: 'Nhấn 3: nét phẩy.', k4: 'Nhấn 4: nét chấm.', k5: 'Nhấn 5: nét mác.',
    shi: 'Viết các nét theo đúng thứ tự là thành chữ. Bên phải có chữ 十 (thập – mười): nhấn 1 (一), rồi 2 (丨).', ren: 'Địch cũng tới từ bên trái. Nhấn ← để quay sang trái, rồi viết 人: 3 (丿), 5 (乀).',
    rule: 'Trên Đường, chỉ viết được chữ của con địch đứng đầu ở phía bạn đang hướng tới. Sai một nét là phải viết lại từ đầu, và nó sẽ lao tới.',
    both: 'Mỗi bên một con. Tự quay đầu, tự viết. Mấy dấu nhỏ trên đầu địch là thứ tự nét và phím của nó.', go: 'Học xong rồi. Viết hết đường thẳng này thì thanh Chiều đầy, nhấn Space để thăng chiều lên hai chiều: mở đủ mười nét.',
  };
  for (const s of STEPS) { if (!VI[s.id]) throw new Error('越南文版教程缺一步：' + s.id); s.vi = VI[s.id]; }

  // v0.11 十三筆：通透、爐火純青第一次進三維（或在三維、四維換到這兩級）時，這一關開打前先教 I O P 三筆，再寫一個用到它的字
  const X_STEPS = [
    { id: 'x0', zh: '通透、爐火純青從三維起，鍵盤多三筆：I、O、P。（暫停只剩 Esc。）', en: 'On Advanced and Mastery, from 3D on, three more strokes open: I, O and P. (Pause is now Esc only.)', ja: '上級と達人では、三次元から画が三つ増える：I・O・P。（一時停止は Esc だけになる。）', vi: 'Ở mức Thông thấu và Lô hỏa thuần thanh, từ ba chiều trở đi có thêm ba nét: I, O, P. (Tạm dừng giờ chỉ còn Esc.)', vis: { extra: true }, wait: 'next' },
    { id: 'xi', zh: '按 I：豎彎鉤，直下、轉彎、往上一鉤。', en: 'Press I: vertical bend hook. Down, round the corner, flick up.', ja: 'I を押す：縦曲がりはね。下ろして、角を曲げ、上へはねる。', vi: 'Nhấn I: sổ cong móc. Sổ xuống, uốn tròn ở góc, rồi móc lên.', vis: { keys: 'U' }, wait: 'stroke:U' },
    { id: 'xo', zh: '按 O：撇折，往左下撇、再折往右上。', en: 'Press O: left-falling turn. Fall to the lower left, then turn up to the right.', ja: 'O を押す：左払い折れ。左下へ払い、折り返して右上へ。', vi: 'Nhấn O: phẩy gập. Phẩy xuống dưới bên trái, rồi gập lại hất lên bên phải.', vis: { keys: 'X' }, wait: 'stroke:X' },
    { id: 'xp', zh: '按 P：豎折，直下、在角上一頓、往右。', en: 'Press P: vertical turn. Down, stop at the corner, then right.', ja: 'P を押す：縦折れ。下ろして、角で止め、右へ。', vi: 'Nhấn P: sổ gập. Sổ xuống, dừng ở góc, rồi kéo sang phải.', vis: { keys: 'L' }, wait: 'stroke:L' },
    { id: 'xch', zh: '敵身上會出現用到這三筆的字。前面來了一個「元」：照筆順寫它。', en: 'Enemies will carry characters that need these strokes. 元 (origin) is ahead: write it in order.', ja: 'この三つの画を使う字を持った敵が出てくる。前に「元」が来た：筆順どおりに書く。', vi: 'Sẽ có địch mang những chữ cần ba nét này. Phía trước có chữ 元 (nguyên – đầu, như trong “Nguyên Đán”): viết theo đúng thứ tự nét.', vis: { ch: '元' }, wait: 'zheng',
      setup(g) { const p = g.p; SPACE.spawn(g, 'float', { ch: '元', x: Math.min(R.SPACE.X - 1, p.x + 3.5), y: Math.max(1, p.y - 1.5), z: p.z + 5, w: p.w || 0, form: 0.3 }); } },
    { id: 'xgo', zh: '其餘照舊。這一關開打。', en: 'Everything else is as before. The level begins.', ja: 'ほかはこれまでどおり。この関が始まる。', vi: 'Mọi thứ khác vẫn như cũ. Màn này bắt đầu.', vis: { extra: true }, wait: 'next' },
  ];
  for (const s of X_STEPS) if (!s.zh || !s.en || !s.ja || !s.vi) throw new Error('十三筆的教程缺四語：' + s.id);
  for (const s of STEPS.concat(X_STEPS)) { if (AIM[s.id]) s.aim = AIM[s.id]; else if (s.vis && s.vis.keys) s.aim = { key: s.vis.keys }; }

  // 觸控（v0.13）：講到鍵盤的幾步，觸控時換這一份（src/touch.js 開著時 ui.js 的 renderCoach 用 s.touch）
  const TOUCH_TXT = {
    bar: { zh: '筆盤上是十種筆畫：1 到 0，一按一筆。一維只開前五種。', en: 'The pad holds the ten strokes: 1 to 0, one tap per stroke. On the Line, only 1–5 are open.', ja: '筆盤に十種の画：1 から 0、一回押すと一画。線では前の五つだけが開く。', vi: 'Bàn phím nét có mười nét bút: 1 đến 0, chạm một lần là một nét. Trên Đường chỉ mở năm nét đầu.' },
    ren: { zh: '敵也會從左邊來。把搖桿往左推（或在紙上往左拖）轉向左邊，再寫「人」：3（丿）、5（乀）。', en: 'Enemies come from the left too. Push the stick left (or drag left on the page) to face left, then write 人: 3, then 5.', ja: '敵は左からも来る。スティックを左へ倒して（紙面を左へなぞってもいい）左を向き、「人」を書く：3（丿）、5（乀）。', vi: 'Địch cũng tới từ bên trái. Đẩy cần sang trái (hoặc kéo sang trái trên trang giấy) để quay sang trái, rồi viết 人: 3 (丿), 5 (乀).' },
    go: { zh: '學會了。寫滿這一條線，維就滿了，按「升維」：到二維，十種筆畫全開。', en: 'Done. Clear the Line to fill 維, then tap Ascend to reach 2D, where all ten strokes open.', ja: '覚えた。この線を書き切れば次元が満ちる。「次元を上げる」を押して二次元へ：十画がすべて開く。', vi: 'Học xong rồi. Viết hết đường thẳng này thì thanh Chiều đầy, chạm «Thăng chiều» để lên hai chiều: mở đủ mười nét.' },
    x0: { zh: '通透、爐火純青從三維起，筆盤多三筆：I、O、P（紅框那三顆）。', en: 'On Advanced and Mastery, from 3D on, the pad gains three strokes: I, O and P (the three red-edged keys).', ja: '上級と達人では、三次元から筆盤に画が三つ増える：I・O・P（赤い枠の三つ）。', vi: 'Ở mức Thông thấu và Lô hỏa thuần thanh, từ ba chiều trở đi bàn phím nét có thêm ba nét: I, O, P (ba phím viền đỏ).' },
  };
  for (const s of STEPS.concat(X_STEPS)) if (TOUCH_TXT[s.id]) s.touch = TOUCH_TXT[s.id];
  for (const id in TOUCH_TXT) if (!['zh', 'en', 'ja', 'vi'].every(k => TOUCH_TXT[id][k])) throw new Error('觸控的教程缺四語：' + id);

  const TUTOR = {
    STEPS, X_STEPS,
    attach(g) {
      g.on('stroke', (c) => TUTOR.event(g, 'stroke', c));
      g.on('zheng', (c) => TUTOR.event(g, 'zheng', c));
    },
    start(g) { const steps = Game.hasAch('由點及線') ? STEPS.filter(s => !s.basics) : STEPS; g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps }; TUTOR.next(g); },
    // 暫停面板「再看一次教學」（v0.13.7，使用者要的「丁」）：一維打到一半再走一遍，連按鍵那幾步也教。
    // 場上的敵與筆先收起來（線在教的時候本來就不出陣、不倒數），教完或跳過原樣放回；不像開局那樣清場、跳下一陣
    replay(g) {
      if (g.dim !== 1 || !g.line || g.tutor) return false;
      const stash = { foes: g.foes, buf: g.buf, pend: g.pend, killed: g.line.killed };
      g.foes = []; g.buf = []; g.pend = []; g.line.k = 0; g.line.target = null;
      g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps: STEPS, replay: stash }; TUTOR.next(g);
      return true;
    },
    startX(g) { g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps: X_STEPS, kind: 'x13' }; TUTOR.next(g); },
    next(g) {
      const T = g.tutor; if (!T) return;
      T.i++; T.count = 0;
      const st = T.steps[T.i];
      if (!st) { TUTOR.finish(g); return; }
      T.step = st; T.point = st.point || null; T.wait = st.wait;
      if (st.setup) st.setup(g);
      g.emit('tutor', TUTOR.view(g));
    },
    view(g) { const T = g.tutor; if (!T || !T.step) return null; return { i: T.i, n: T.steps.length, step: T.step, canNext: T.wait === 'next' }; },
    advance(g) { if (g.tutor && g.tutor.wait === 'next') { SFX.learn(); TUTOR.next(g); } },
    event(g, kind, v) {
      const T = g.tutor; if (!T || !T.wait) return;
      if (kind === 'stroke' && T.wait === 'stroke:' + v) { setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 250); T.wait = null; }
      if (kind === 'zheng' && T.wait === 'zheng') { T.wait = null; setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 500); }
      if (kind === 'zheng' && T.wait === 'zheng2' && ++T.count >= 2) { T.wait = null; setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 500); }
    },
    update(g) {
      // 練習用的敵若被擠掉（例如錯筆衝到身邊），這一步還是要有敵可寫
      const T = g.tutor; if (!T || !T.step) return;
      if ((T.wait === 'zheng' || T.wait === 'zheng2') && !g.foes.length && T.step.setup) T.step.setup(g);
    },
    finish(g) {
      const rp = g.tutor && g.tutor.replay;
      if (rp) {   // 再看一次：教完原樣放回（不改「教過了」、不清場、不重排這一陣）
        g.tutor = null; if (g.scatter && g.pend) g.scatter(g.pend);
        g.foes = rp.foes; g.buf = rp.buf || []; g.pend = rp.pend || []; if (g.line) { g.line.k = 0; g.line.target = null; g.line.killed = rp.killed; }   // 教的時候正的字不算這一段的進度
        g.emit('buf'); g.emit('tutor', null); return;
      }
      const x13 = g.tutor && g.tutor.kind === 'x13';
      if (x13) Game.setX13Done(); else Game.setTutorialDone();
      g.tutor = null; g.foes = []; if (g.scatter && g.pend) g.scatter(g.pend); g.buf = []; g.pend = [];
      if (g.line) { g.line.introT = 1.2; g.line.k = 0; g.line.target = null; }
      g.emit('tutor', null);
    },
    skip(g) { if (g.tutor) TUTOR.finish(g); },
  };
  window.TUTOR = TUTOR;
})();
