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

  // v0.13.13 第三章的教程（使用者：「遊戲進入第三章難度飛昇……第三章單獨出一個可選跳過的教程段，讓玩家先做出移動動作，再慢慢嘗試另一隻手打字，多幾個練習」）：
  // 第一次進三維（第一個胞）這一關開打前走一遍，可以跳過；教過記 xieyi.zhan.tut3。暫停面板「再看一次教學」在三維、四維也是這一套（場上的東西先收起來，教完原樣放回）。
  // 先練走（金圈：Q 向前、E 後退、WASD 斜走、三個方向一起），再練右手（站著寫一個、寫兩個），最後邊走邊寫（身後的要先退過它、衝過來的要讓開、前後各一）。
  // wait：'reach' 走進金圈（go 是從這一步開頭人站的地方挪幾格：x、y、z；zOnly 只看前後對準了沒有；斜走那兩步照斜走的快慢擺，一起按住剛好穿過圈心；一開始人在正中、startZ，再看一次時先放回這裡）；move：寫成的那一刻之前要走過一格半，不然不算、再來一個
  const SX = R.SPACE.X, SY = R.SPACE.Y, SZ = R.SPACE.Z, HN = R.HYPER.N;
  const pick3 = (g, k) => { const a = (g.space && g.space.p4) || R.SPACE.chars4; return a[k % a.length]; };
  const foe3 = (g, k, o) => { const p = g.p, e = SPACE.spawn(g, 'float', { ch: pick3(g, k), x: U.clamp(p.x + (o.dx || 0), 1.5, SX - 1.5), y: U.clamp(p.y + (o.dy || 0), 1.5, SY - 1.5), z: U.clamp(p.z + o.dz, 0.4, SZ - 0.6), w: o.w !== undefined ? o.w : U.clamp((p.w || 0) + (o.dw || 0), 0.4, HN - 0.4), form: 0.35, still: !!o.still, wNear: o.wNear, tut: true }); if (g.tutor && g.tutor.mine) g.tutor.mine.push(e); return e; };   // 記在這一步的名下：倒了（正字或筆打）才算數
  const T3 = [
    { id: 't3a', zh: '第三章起，敵從上下左右前後六個方向來。先練一下手：左手走、右手寫。不想練，按「跳過教程」。', en: 'From Chapter 3 on, enemies come from six directions: up, down, left, right, front and back. Warm up first: left hand moves, right hand writes. To skip it, press Skip tutorial.', ja: '第三章からは、敵が上下左右前後の六方向から来る。まず手ならし：左手で歩き、右手で書く。練習しないなら「チュートリアルを飛ばす」。', vi: 'Từ chương 3, địch tới từ sáu hướng: trên, dưới, trái, phải, trước, sau. Khởi động tay trước đã: tay trái đi, tay phải viết. Không muốn tập thì nhấn «Bỏ qua hướng dẫn».', vis: { glyph: '體' }, wait: 'next' },
    { id: 't3q', zh: '左手放在 WASD 上。W 的左邊是 Q：向前。按住 Q，走進前面那個金圈。金色虛框是它那一張紙，紅框是你的：兩框疊在一起，前後就對準了。', en: 'Left hand on WASD. Q, left of W, moves forward. Hold Q and walk into the gold ring ahead. The dashed gold frame is its sheet, the red frame is yours: when they line up, you are at the right depth.', ja: '左手を WASD に。W の左の Q が前進。Q を押したまま、前の金の輪へ入る。金の点線の枠が輪のある紙、赤い枠が自分の紙：二つが重なれば前後がそろう。', vi: 'Đặt tay trái lên WASD. Q ở bên trái W là tiến. Giữ Q, đi vào vòng vàng phía trước. Khung vàng nét đứt là trang của vòng, khung đỏ là của bạn: hai khung trùng nhau là đúng độ sâu.', vis: { move: 'Q' }, wait: 'reach', go: [1.8, -1.2, 4.5], zOnly: true },
    { id: 't3e', zh: 'W 的右邊是 E：後退。按住 E，退進後面那個金圈。', en: 'E, right of W, moves back. Hold E and back into the gold ring behind you.', ja: 'W の右の E が後退。E を押したまま、後ろの金の輪へ下がる。', vi: 'E ở bên phải W là lùi. Giữ E, lùi vào vòng vàng phía sau.', vis: { move: 'E' }, wait: 'reach', go: [1.8, -1.2, -3], zOnly: true },
    { id: 't3aw', zh: 'WASD 照舊是上下左右。同時按住 A 和 W，斜著走到左上的金圈。', en: 'WASD still move up, down, left and right. Hold A and W together to go diagonally to the gold ring at the upper left.', ja: 'WASD はこれまでどおり上下左右。A と W を同時に押して、左上の金の輪へ斜めに進む。', vi: 'WASD vẫn là lên, xuống, trái, phải. Giữ cùng lúc A và W để đi chéo tới vòng vàng phía trên bên trái.', vis: { move: 'AW' }, wait: 'reach', go: [-2.5, -2.5, 0] },
    { id: 't3mix', zh: '三個方向也能一起走：D、S、Q 一起按住，走進右下前方的金圈。', en: 'Three directions at once: hold D, S and Q together to reach the gold ring down, right and ahead.', ja: '三方向も同時に：D・S・Q をいっしょに押して、右下の前方の金の輪へ。', vi: 'Ba hướng một lúc cũng được: giữ cùng lúc D, S, Q để tới vòng vàng phía dưới bên phải, phía trước.', vis: { move: 'DSQ' }, wait: 'reach', go: [3.5, 3.5, 5] },
    { id: 't3w1', zh: '換右手：手指放到 1 到 0。站著別動，照前面那個字頭上的筆順寫它。寫成了，字就飛過去正了它。', en: 'Now the right hand: fingers on 1 to 0. Stand still and write the character ahead, following the stroke order above it. Once written, the character flies over and corrects it.', ja: '今度は右手：指を 1〜0 に。立ち止まったまま、前の字の頭上にある筆順どおりに書く。書き上がれば字が飛んでいって正す。', vi: 'Giờ tới tay phải: đặt ngón lên 1 đến 0. Đứng yên, viết chữ phía trước theo thứ tự nét trên đầu nó. Viết xong, chữ bay tới và sửa đúng nó.', wait: 'zheng',
      setup(g) { const e = foe3(g, 0, { dx: 1.2, dy: -0.8, dz: 5, still: true }); this.vis = { ch: e.t }; } },
    { id: 't3w2', zh: '再寫兩個。寫完一個字，底下字帖那一格會跑一條進度條，跑完才能再寫同一個字。', en: 'Two more. After you write a character, its copybook cell below runs a bar; you can write that character again once the bar is full.', ja: 'もう二つ。字を書くと、下の字帖のその枠にバーが走る。満ちるまで同じ字は書けない。', vi: 'Thêm hai chữ nữa. Viết xong một chữ, ô của nó trong thiếp chữ bên dưới sẽ chạy một thanh; thanh đầy mới viết lại được chữ đó.', wait: 'zheng2',
      setup(g) { const a = foe3(g, 1, { dx: -2, dy: -1, dz: 4.5, still: true }), b = foe3(g, 2, { dx: 2, dy: 0.5, dz: 6, still: true }); this.vis = { chs: [a.t, b.t] }; } },
    { id: 't3b', zh: '這一個在你身後：身後的字寫不到。左手按住 E 退過它，它到了你前面，右手就寫得到。', en: 'This one is behind you, and you cannot write enemies behind you. Hold E to back past it; once it is in front, write it.', ja: 'これは後ろにいる：後ろの字は書けない。E で後ろへ下がって追い越し、前に来たら右手で書く。', vi: 'Con này ở sau lưng bạn: chữ ở sau lưng thì không viết tới. Giữ E lùi qua nó; khi nó ở phía trước, tay phải viết được.', wait: 'zheng',
      setup(g) { const e = foe3(g, 3, { dx: -1, dy: 1, dz: -3, still: true }); this.vis = { ch: e.t, move: 'E' }; } },
    { id: 't3m', zh: '這一個會衝過來。左手按住 A 或 D 往旁邊讓，右手同時寫它的字：邊走邊寫。', en: 'This one charges at you. Hold A or D to sidestep while your right hand writes it: write on the move.', ja: 'これは突っ込んでくる。左手で A か D を押して横へよけながら、右手で書く：歩きながら書く。', vi: 'Con này lao tới. Tay trái giữ A hoặc D né sang bên, tay phải đồng thời viết chữ của nó: vừa đi vừa viết.', wait: 'zheng', move: true,
      setup(g) { const e = foe3(g, 4, { dx: 0.5, dz: 7 }); this.vis = { ch: e.t, move: 'AD' }; } },
    { id: 't3m2', zh: '最後一個練習：前後各來一個，一直逼近。左手別停、右手一直寫，兩個都寫掉。', en: 'Last drill: one from the front, one from behind, both closing in. Keep the left hand moving and the right hand writing until both are gone.', ja: '最後の練習：前と後ろから一体ずつ迫ってくる。左手は止めず、右手は書き続けて、二つとも片づける。', vi: 'Bài tập cuối: một con phía trước, một con phía sau, cứ áp sát dần. Tay trái đừng dừng, tay phải cứ viết, xử lý cả hai.', wait: 'zheng2', move: true,
      setup(g) { const a = foe3(g, 0, { dx: 2.5, dy: -1, dz: 6.5 }), b = foe3(g, 1, { dx: -2.5, dy: 1, dz: -3.5 }); this.vis = { chs: [a.t, b.t] }; } },
    { id: 't3go', zh: '練完了。真打起來別站著不動：左手一直走、右手一直寫。這一關開打。', en: 'Warm-up done. In a real fight, never stand still: keep moving with the left hand and writing with the right. The level begins.', ja: '練習おしまい。本番では立ち止まらない：左手は歩き続け、右手は書き続ける。この関が始まる。', vi: 'Khởi động xong. Khi đánh thật đừng đứng yên: tay trái cứ đi, tay phải cứ viết. Màn này bắt đầu.', vis: { glyph: '體' }, wait: 'next' },
  ];
  for (const s of T3) if (!s.zh || !s.en || !s.ja || !s.vi) throw new Error('第三章的教程缺四語：' + s.id);
  for (const s of T3) s.aim = s.go ? 'goal' : s.id === 't3a' ? 'player' : s.wait === 'next' ? null : 'tfoe';
  // 最後一步的末句看是怎麼開的（v0.13.14）：第一次進坤是「這一關開打」；暫停面板再看一次是回到這一關；起始頁的三維教程是回主頁
  const T3_END = {
    replay: { zh: '練完了。真打起來別站著不動：左手一直走、右手一直寫。回到這一關接著打。', en: 'Warm-up done. In a real fight, never stand still: keep moving with the left hand and writing with the right. Back to the level.', ja: '練習おしまい。本番では立ち止まらない：左手は歩き続け、右手は書き続ける。この関に戻って続ける。', vi: 'Khởi động xong. Khi đánh thật đừng đứng yên: tay trái cứ đi, tay phải cứ viết. Quay lại màn này đánh tiếp.' },
    drill: { zh: '練完了。真打起來別站著不動：左手一直走、右手一直寫。這一趟不寫存檔；想再練，主頁的「三維教程」隨時開得了。', en: 'Warm-up done. In a real fight, never stand still: keep moving with the left hand and writing with the right. Nothing from this drill is saved; open 3D tutorial on the start page whenever you want another round.', ja: '練習おしまい。本番では立ち止まらない：左手は歩き続け、右手は書き続ける。この練習はセーブに残らない。また練習したければ、トップの「三次元の練習」からいつでも。', vi: 'Khởi động xong. Khi đánh thật đừng đứng yên: tay trái cứ đi, tay phải cứ viết. Lượt tập này không được lưu; muốn tập nữa thì mở «Hướng dẫn 3 chiều» ở trang chính bất cứ lúc nào.' },
  };
  for (const k in T3_END) if (!['zh', 'en', 'ja', 'vi'].every(l => T3_END[k][l])) throw new Error('第三章的教程末句缺四語：' + k);
  // 走得不夠就寫成了：那一個不算，再來一個
  const NOMOVE = '要邊走邊寫：左手按著走，右手同時寫';

  // v0.13.15 第四章的教程（使用者：「四維練習也要補」）：第一次進四維（入那一段，四維樣板鈕開的也算）開打前走一遍，可以跳過；教過記 xieyi.zhan.tut4。
  // 先練 w 上走（Y、U，w 尺上的金線），再練影子（筆打不到、字寫得到）、太遠連影子都沒有的（看 w 尺、先走過去）、前後與 w 一起走、躲沿 w 的降維，最後邊走邊寫。
  // go 照第三章；gw 是 w 上挪幾格（從這一步開頭人站的 w 算），wOnly 只看 w、zw 看前後與 w；sweep 是躲降維（tutor.sheet 壓過時人在金盒子裡才算）
  const T4 = [
    { id: 't4a', zh: '第四章多一個方向：w。你看得清的，只是你所在那一層的三維切面；別的 w 上的東西只剩影子，紅影在 w 小那邊、藍影在 w 大那邊。先練一下：Y 往 w 小、U 往 w 大。不想練，按「跳過教程」。', en: 'Chapter 4 adds one more direction: w. What you see clearly is only the 3D slice at your own w; anything at another w is just a ghost, red toward smaller w, blue toward larger w. Warm up first: Y moves toward smaller w, U toward larger w. To skip it, press Skip tutorial.', ja: '第四章では方向がもう一つ増える：w。はっきり見えるのは、自分のいる w の三次元の切り口だけ。ほかの w にあるものは影だけで、赤い影は w の小さい側、青い影は大きい側。まず手ならし：Y で w を小さく、U で大きく。練習しないなら「チュートリアルを飛ばす」。', vi: 'Chương 4 có thêm một hướng: w. Thứ bạn thấy rõ chỉ là lát cắt ba chiều ở đúng w của bạn; những gì ở w khác chỉ còn là bóng: bóng đỏ ở phía w nhỏ, bóng xanh ở phía w lớn. Khởi động trước đã: Y đi về phía w nhỏ, U về phía w lớn. Không muốn tập thì nhấn «Bỏ qua hướng dẫn».', vis: { move: 'YU' }, wait: 'next' },
    { id: 't4u', zh: '俯視圖左邊那一條是 w 尺：紅帶是你，上面 w 大、下面 w 小。按住 U，往 w 大走到尺上的金線。', en: 'The strip left of the top view is the w ruler: the red band is you, larger w above, smaller w below. Hold U and move toward larger w until you reach the gold line on it.', ja: '俯瞰図の左の縦の帯が w 尺：赤い帯が自分、上が w 大、下が w 小。U を押したまま、w の大きい側へ、尺の金の線まで進む。', vi: 'Dải dọc bên trái hình nhìn từ trên là thước w: dải đỏ là bạn, trên là w lớn, dưới là w nhỏ. Giữ U, đi về phía w lớn tới vạch vàng trên thước.', vis: { move: 'U' }, wait: 'reach', gw: 4, wOnly: true },
    { id: 't4y', zh: '按住 Y，往 w 小走，走到下面那道金線。', en: 'Hold Y and move toward smaller w, down to the gold line.', ja: 'Y を押したまま、w の小さい側へ、下の金の線まで進む。', vi: 'Giữ Y, đi về phía w nhỏ, xuống tới vạch vàng.', vis: { move: 'Y' }, wait: 'reach', gw: -9, wOnly: true },
    { id: 't4g', zh: '前面那個淡淡的字是影子：它不在你這一層的 w 上（旁邊寫著差幾格）。筆打不到影子，但字寫得到：照它頭上的筆順寫，字照樣飛過去正了它。', en: 'The faint character ahead is a ghost: it is not at your w (the label beside it says how far). Strokes cannot hit a ghost, but you can still write it: follow the stroke order above it, and the character flies over and corrects it.', ja: '前の淡い字は影：自分と同じ w にいない（横に何目離れているか書いてある）。画は影に当たらないが、字は書ける：頭上の筆順どおりに書けば、字は飛んでいって正す。', vi: 'Chữ mờ phía trước là bóng: nó không ở cùng w với bạn (bên cạnh ghi cách mấy ô). Nét không đánh trúng bóng, nhưng chữ thì viết được: viết theo thứ tự nét trên đầu nó, chữ vẫn bay tới và sửa đúng nó.', wait: 'zheng',
      setup(g) { const p = g.p, e = foe3(g, 0, { dx: 1.2, dy: -0.8, dz: 5, dw: p.w + 3 <= HN - 0.5 ? 3 : -3, still: true }); this.vis = { ch: e.t }; } },
    { id: 't4far', zh: 'w 尺上金圈圈著的那一點也是一個字，畫面上卻看不到：它在 w 上離你超過七格，連影子都沒有，也寫不到。敵會沿 w 慢慢靠過來（看尺上那一點在動）：站著等它的影子浮出來也行，按 Y 或 U 迎過去更快。影子出來了就寫它。', en: 'The dot circled in gold on the w ruler is a character too, yet you cannot see it: it is more than 7 away along w, so it has no ghost and cannot be written. Enemies drift toward you along w (watch the dot move on the ruler): you can wait for its ghost to surface, or press Y or U to meet it sooner. Once its ghost shows, write it.', ja: 'w 尺の上で金の輪に囲まれた点も一つの字だが、画面には見えない：w で七目より離れていると影すら出ず、書けない。敵は w に沿ってゆっくり近づいてくる（尺の上の点が動いている）：影が浮かぶのを待ってもいいし、Y か U で迎えに行けばもっと早い。影が出たら書く。', vi: 'Chấm được khoanh vàng trên thước w cũng là một chữ, nhưng trên màn hình không thấy: nó cách bạn hơn 7 ô theo w nên không có cả bóng, cũng không viết tới được. Địch sẽ từ từ trôi lại gần theo w (chấm trên thước đang dịch chuyển): đứng chờ bóng nó hiện ra cũng được, nhấn Y hoặc U đi đón thì nhanh hơn. Bóng hiện ra thì viết.', wait: 'zheng',
      setup(g) { const p = g.p, e = foe3(g, 1, { dx: -1.5, dy: 0.5, dz: 6, w: p.w <= HN / 2 ? HN - 0.4 : 0.4, still: true, wNear: 2.5 }); this.vis = { ch: e.t, move: e.w > p.w ? 'U' : 'Y' }; } },   // v0.13.16 跟真打一樣沿 w 靠過來（快慢照這個難度），停在影子的距離
    { id: 't4qy', zh: 'Q、E 是前後，可以跟 Y、U 一起按。同時按住 Q 和 Y：往前、往 w 小，走進金圈。金框對準你的紅框，w 尺上對準金線。', en: 'Q and E (forward, back) work together with Y and U. Hold Q and Y at once to go forward and toward smaller w into the gold ring: gold frame on your red frame, and your band on the gold line of the w ruler.', ja: 'Q・E（前後）は Y・U といっしょに押せる。Q と Y を同時に押して、前へ、w の小さい側へ進み、金の輪に入る：金の枠を自分の赤い枠に、w 尺は金の線に合わせる。', vi: 'Q, E (tiến, lùi) nhấn cùng Y, U được. Giữ cùng lúc Q và Y để tiến lên và về phía w nhỏ, vào vòng vàng: khung vàng trùng khung đỏ của bạn, trên thước w thì trùng vạch vàng.', vis: { move: 'QY' }, wait: 'reach', go: [1.8, -1.2, 4.5], gw: -4.05, zw: true },
    { id: 't4s', zh: '沿 w 也有降維：一整個立體從 w 的一頭壓過來（w 尺上那道金線）。只有那個金色方盒子是空的：上下左右前後都對準，走進去，等它壓過。', en: 'Sweeps come along w too: a whole solid presses in from one end of w (the gold line on the w ruler). Only the gold box is empty: line up left-right, up-down and front-back, step inside and let it pass.', ja: 'w に沿った次元下げもある：立体がまるごと w の端から押し寄せる（w 尺の金の線）。空いているのは金色の箱だけ：上下左右前後を合わせて中に入り、通り過ぎるのを待つ。', vi: 'Theo w cũng có hạ chiều: cả một khối ba chiều ép tới từ một đầu của w (vạch vàng trên thước w). Chỉ có chiếc hộp vàng là trống: canh đúng trên dưới, trái phải, trước sau, bước vào và chờ nó ép qua.', vis: { glyph: '過' }, wait: 'sweep',
      setup(g) {
        const p = g.p, h = 4, cx = U.clamp(p.x + (p.x < SX / 2 ? 3 : -3), h / 2 + 0.6, SX - h / 2 - 0.6), cy = U.clamp(p.y + (p.y < SY / 2 ? 2 : -2), h / 2 + 0.6, SY - h / 2 - 0.6), z0 = U.clamp(p.z + 1, 0, SZ - 2 - h), from = p.w < HN / 2 ? -0.5 : HN + 0.5;   // 練習的從近的那一頭來（等得短）
        const s = { axis: 'w', w: from, dir: from > p.w ? -1 : 1, speed: 2.5, hole: [cx - h / 2, cy - h / 2, cx + h / 2, cy + h / 2], z0, z1: z0 + h, warn: 3, dmg: 0, hit: false, tut: true };
        g.space.sheets.push(s); g.tutor.sheet = s; g.tutor.goal = { x: cx, y: cy, z: z0 + h / 2, r: h / 2, box: true }; SFX.sweep();
      } },
    { id: 't4m', zh: '最後一個練習：兩個字一起逼近，一個在你這一層、一個是影子。左手別停（前後、上下左右、w 都算走），右手一直寫，兩個都寫掉。', en: 'Last drill: two characters close in, one at your w and one a ghost. Keep the left hand moving (forward-back, up-down, left-right and w all count) and the right hand writing until both are gone.', ja: '最後の練習：二つの字が迫ってくる。一つは自分の w に、一つは影。左手は止めず（前後・上下左右・w どれでも歩いたうちに入る）、右手は書き続けて、二つとも片づける。', vi: 'Bài tập cuối: hai chữ cùng áp sát, một con ở cùng w với bạn, một con là bóng. Tay trái đừng dừng (trước sau, trên dưới, trái phải hay w đều tính là đi), tay phải cứ viết, xử lý cả hai.', wait: 'zheng2', move: true,
      setup(g) { const p = g.p, a = foe3(g, 2, { dx: 2.5, dy: -1, dz: 6.5 }), b = foe3(g, 3, { dx: -2.5, dy: 1, dz: 5, dw: p.w + 3 <= HN - 0.5 ? 3 : -3 }); this.vis = { chs: [a.t, b.t] }; } },
    { id: 't4go', zh: '練完了。記得：淡淡的是影子，字照樣寫得到；w 尺上的點離得太遠，就先走過去。這一關開打。', en: 'Warm-up done. Remember: a faint character is a ghost, and you can still write it; if a dot on the w ruler is too far, go to it first. The level begins.', ja: '練習おしまい。覚えておく：淡い字は影で、字は書ける。w 尺の点が遠すぎたら、まずそちらへ。この関が始まる。', vi: 'Khởi động xong. Nhớ nhé: chữ mờ là bóng, vẫn viết tới được; chấm trên thước w mà quá xa thì đi tới đó trước. Màn này bắt đầu.', vis: { glyph: '會' }, wait: 'next' },
  ];
  for (const s of T4) if (!s.zh || !s.en || !s.ja || !s.vi) throw new Error('第四章的教程缺四語：' + s.id);
  for (const s of T4) s.aim = s.wOnly ? 'wgoal' : s.id === 't4far' ? 'wfoe' : s.go || s.wait === 'sweep' ? 'goal' : s.id === 't4a' ? 'player' : s.wait === 'next' ? null : 'tfoe';
  const T4_END = {
    replay: { zh: '練完了。記得：淡淡的是影子，字照樣寫得到；w 尺上的點離得太遠，就先走過去。回到這一關接著打。', en: 'Warm-up done. Remember: a faint character is a ghost, and you can still write it; if a dot on the w ruler is too far, go to it first. Back to the level.', ja: '練習おしまい。覚えておく：淡い字は影で、字は書ける。w 尺の点が遠すぎたら、まずそちらへ。この関に戻って続ける。', vi: 'Khởi động xong. Nhớ nhé: chữ mờ là bóng, vẫn viết tới được; chấm trên thước w mà quá xa thì đi tới đó trước. Quay lại màn này đánh tiếp.' },
    drill: { zh: '練完了。記得：淡淡的是影子，字照樣寫得到；w 尺上的點離得太遠，就先走過去。這一趟不寫存檔；想再練，主頁的「四維教程」隨時開得了。', en: 'Warm-up done. Remember: a faint character is a ghost, and you can still write it; if a dot on the w ruler is too far, go to it first. Nothing from this drill is saved; open 4D tutorial on the start page whenever you want another round.', ja: '練習おしまい。覚えておく：淡い字は影で、字は書ける。w 尺の点が遠すぎたら、まずそちらへ。この練習はセーブに残らない。また練習したければ、トップの「四次元の練習」からいつでも。', vi: 'Khởi động xong. Nhớ nhé: chữ mờ là bóng, vẫn viết tới được; chấm trên thước w mà quá xa thì đi tới đó trước. Lượt tập này không được lưu; muốn tập nữa thì mở «Hướng dẫn 4 chiều» ở trang chính bất cứ lúc nào.' },
  };
  for (const k in T4_END) if (!['zh', 'en', 'ja', 'vi'].every(l => T4_END[k][l])) throw new Error('第四章的教程末句缺四語：' + k);
  // 降維壓過時沒在金盒子裡：再來一次
  const SWEEP_MISS = '沒躲進金盒子：再來一次';

  // 觸控（v0.13）：講到鍵盤的幾步，觸控時換這一份（src/touch.js 開著時 ui.js 的 renderCoach 用 s.touch）
  const TOUCH_TXT = {
    bar: { zh: '筆盤上是十種筆畫：1 到 0，一按一筆。一維只開前五種。', en: 'The pad holds the ten strokes: 1 to 0, one tap per stroke. On the Line, only 1–5 are open.', ja: '筆盤に十種の画：1 から 0、一回押すと一画。線では前の五つだけが開く。', vi: 'Bàn phím nét có mười nét bút: 1 đến 0, chạm một lần là một nét. Trên Đường chỉ mở năm nét đầu.' },
    ren: { zh: '敵也會從左邊來。把搖桿往左推（或在紙上往左拖）轉向左邊，再寫「人」：3（丿）、5（乀）。', en: 'Enemies come from the left too. Push the stick left (or drag left on the page) to face left, then write 人: 3, then 5.', ja: '敵は左からも来る。スティックを左へ倒して（紙面を左へなぞってもいい）左を向き、「人」を書く：3（丿）、5（乀）。', vi: 'Địch cũng tới từ bên trái. Đẩy cần sang trái (hoặc kéo sang trái trên trang giấy) để quay sang trái, rồi viết 人: 3 (丿), 5 (乀).' },
    go: { zh: '學會了。寫滿這一條線，維就滿了，按「升維」：到二維，十種筆畫全開。', en: 'Done. Clear the Line to fill 維, then tap Ascend to reach 2D, where all ten strokes open.', ja: '覚えた。この線を書き切れば次元が満ちる。「次元を上げる」を押して二次元へ：十画がすべて開く。', vi: 'Học xong rồi. Viết hết đường thẳng này thì thanh Chiều đầy, chạm «Thăng chiều» để lên hai chiều: mở đủ mười nét.' },
    t3a: { zh: '第三章起，敵從上下左右前後六個方向來。先練一下手：左手推搖桿、按「前」「後」，右手按筆盤。不想練，按「跳過教程」。', en: 'From Chapter 3 on, enemies come from six directions: up, down, left, right, front and back. Warm up first: the left thumb works the stick and Fwd/Back, the right thumb taps the pad. To skip it, tap Skip tutorial.', ja: '第三章からは、敵が上下左右前後の六方向から来る。まず手ならし：左手でスティックと「前」「後」、右手で筆盤。練習しないなら「チュートリアルを飛ばす」。', vi: 'Từ chương 3, địch tới từ sáu hướng: trên, dưới, trái, phải, trước, sau. Khởi động tay trước đã: tay trái đẩy cần và giữ «Tiến», «Lùi», tay phải chạm bàn phím nét. Không muốn tập thì chạm «Bỏ qua hướng dẫn».' },
    t3q: { zh: '左手按住「前」：向前。走進前面那個金圈。金色虛框是它那一張紙，紅框是你的：兩框疊在一起，前後就對準了。', en: 'Hold Fwd with the left thumb to move forward into the gold ring ahead. The dashed gold frame is its sheet, the red frame is yours: when they line up, you are at the right depth.', ja: '左手で「前」を押したまま、前の金の輪へ入る。金の点線の枠が輪のある紙、赤い枠が自分の紙：二つが重なれば前後がそろう。', vi: 'Tay trái giữ «Tiến» để đi vào vòng vàng phía trước. Khung vàng nét đứt là trang của vòng, khung đỏ là của bạn: hai khung trùng nhau là đúng độ sâu.' },
    t3e: { zh: '按住「後」：後退，退進後面那個金圈。', en: 'Hold Back to back into the gold ring behind you.', ja: '「後」を押したまま、後ろの金の輪へ下がる。', vi: 'Giữ «Lùi» để lùi vào vòng vàng phía sau.' },
    t3aw: { zh: '搖桿照舊是上下左右。把搖桿往左上推，斜著走到左上的金圈。', en: 'The stick still moves up, down, left and right. Push it up and left to reach the gold ring at the upper left.', ja: 'スティックはこれまでどおり上下左右。左上へ倒して、左上の金の輪へ斜めに進む。', vi: 'Cần vẫn là lên, xuống, trái, phải. Đẩy cần lên chéo bên trái để tới vòng vàng phía trên bên trái.' },
    t3mix: { zh: '搖桿往右下推、同時按住「前」，走進右下前方的金圈。', en: 'Push the stick down and right while holding Fwd to reach the gold ring down, right and ahead.', ja: 'スティックを右下へ倒しながら「前」を押して、右下の前方の金の輪へ。', vi: 'Đẩy cần xuống chéo bên phải, đồng thời giữ «Tiến», để tới vòng vàng phía dưới bên phải, phía trước.' },
    t3w1: { zh: '換右手：筆盤。站著別動，照前面那個字頭上的筆順寫它。寫成了，字就飛過去正了它。', en: 'Now the right thumb on the pad. Stand still and write the character ahead, following the stroke order above it. Once written, it flies over and corrects it.', ja: '今度は右手で筆盤。立ち止まったまま、前の字の頭上にある筆順どおりに書く。書き上がれば字が飛んでいって正す。', vi: 'Giờ tới tay phải trên bàn phím nét. Đứng yên, viết chữ phía trước theo thứ tự nét trên đầu nó. Viết xong, chữ bay tới và sửa đúng nó.' },
    t3b: { zh: '這一個在你身後：身後的字寫不到。按住「後」退過它，它到了你前面，右手就寫得到。', en: 'This one is behind you, and you cannot write enemies behind you. Hold Back to pass it; once it is in front, write it.', ja: 'これは後ろにいる：後ろの字は書けない。「後」で下がって追い越し、前に来たら右手で書く。', vi: 'Con này ở sau lưng bạn: chữ ở sau lưng thì không viết tới. Giữ «Lùi» lùi qua nó; khi nó ở phía trước, tay phải viết được.' },
    t3m: { zh: '這一個會衝過來。左手把搖桿往旁邊推、讓開，右手同時寫它的字：邊走邊寫。', en: 'This one charges at you. Push the stick sideways to step aside while your right thumb writes it: write on the move.', ja: 'これは突っ込んでくる。左手でスティックを横へ倒してよけながら、右手で書く：歩きながら書く。', vi: 'Con này lao tới. Tay trái đẩy cần sang bên để né, tay phải đồng thời viết chữ của nó: vừa đi vừa viết.' },
    t4a: { zh: '第四章多一個方向：w。你看得清的，只是你所在那一層的三維切面；別的 w 上的東西只剩影子，紅影在 w 小那邊、藍影在 w 大那邊。先練一下：「w−」往 w 小、「w＋」往 w 大。不想練，按「跳過教程」。', en: 'Chapter 4 adds one more direction: w. What you see clearly is only the 3D slice at your own w; anything at another w is just a ghost, red toward smaller w, blue toward larger w. Warm up first: w− moves toward smaller w, w+ toward larger w. To skip it, tap Skip tutorial.', ja: '第四章では方向がもう一つ増える：w。はっきり見えるのは、自分のいる w の三次元の切り口だけ。ほかの w にあるものは影だけで、赤い影は w の小さい側、青い影は大きい側。まず手ならし：「w−」で w を小さく、「w＋」で大きく。練習しないなら「チュートリアルを飛ばす」。', vi: 'Chương 4 có thêm một hướng: w. Thứ bạn thấy rõ chỉ là lát cắt ba chiều ở đúng w của bạn; những gì ở w khác chỉ còn là bóng: bóng đỏ ở phía w nhỏ, bóng xanh ở phía w lớn. Khởi động trước đã: «w−» đi về phía w nhỏ, «w＋» về phía w lớn. Không muốn tập thì chạm «Bỏ qua hướng dẫn».' },
    t4u: { zh: '俯視圖左邊那一條是 w 尺：紅帶是你，上面 w 大、下面 w 小。按住「w＋」，往 w 大走到尺上的金線。', en: 'The strip left of the top view is the w ruler: the red band is you, larger w above, smaller w below. Hold w+ and move toward larger w until you reach the gold line on it.', ja: '俯瞰図の左の縦の帯が w 尺：赤い帯が自分、上が w 大、下が w 小。「w＋」を押したまま、w の大きい側へ、尺の金の線まで進む。', vi: 'Dải dọc bên trái hình nhìn từ trên là thước w: dải đỏ là bạn, trên là w lớn, dưới là w nhỏ. Giữ «w＋», đi về phía w lớn tới vạch vàng trên thước.' },
    t4y: { zh: '按住「w−」，往 w 小走，走到下面那道金線。', en: 'Hold w− and move toward smaller w, down to the gold line.', ja: '「w−」を押したまま、w の小さい側へ、下の金の線まで進む。', vi: 'Giữ «w−», đi về phía w nhỏ, xuống tới vạch vàng.' },
    t4far: { zh: 'w 尺上金圈圈著的那一點也是一個字，畫面上卻看不到：它在 w 上離你超過七格，連影子都沒有，也寫不到。敵會沿 w 慢慢靠過來（看尺上那一點在動）：站著等它的影子浮出來也行，按「w−」或「w＋」迎過去更快。影子出來了就寫它。', en: 'The dot circled in gold on the w ruler is a character too, yet you cannot see it: it is more than 7 away along w, so it has no ghost and cannot be written. Enemies drift toward you along w (watch the dot move on the ruler): you can wait for its ghost to surface, or tap w− or w+ to meet it sooner. Once its ghost shows, write it.', ja: 'w 尺の上で金の輪に囲まれた点も一つの字だが、画面には見えない：w で七目より離れていると影すら出ず、書けない。敵は w に沿ってゆっくり近づいてくる（尺の上の点が動いている）：影が浮かぶのを待ってもいいし、「w−」か「w＋」で迎えに行けばもっと早い。影が出たら書く。', vi: 'Chấm được khoanh vàng trên thước w cũng là một chữ, nhưng trên màn hình không thấy: nó cách bạn hơn 7 ô theo w nên không có cả bóng, cũng không viết tới được. Địch sẽ từ từ trôi lại gần theo w (chấm trên thước đang dịch chuyển): đứng chờ bóng nó hiện ra cũng được, chạm «w−» hoặc «w＋» đi đón thì nhanh hơn. Bóng hiện ra thì viết.' },
    t4qy: { zh: '「前」「後」跟「w−」「w＋」可以一起用（分開按也行）：按「前」、再按「w−」，走進金圈。金框對準你的紅框，w 尺上對準金線。', en: 'Fwd/Back and w−/w+ work together (one after the other is fine too): use Fwd and w− to reach the gold ring. Gold frame on your red frame, and your band on the gold line of the w ruler.', ja: '「前」「後」と「w−」「w＋」はいっしょに使える（順に押してもいい）：「前」と「w−」で金の輪に入る。金の枠を自分の赤い枠に、w 尺は金の線に合わせる。', vi: '«Tiến», «Lùi» dùng cùng «w−», «w＋» được (nhấn lần lượt cũng được): dùng «Tiến» và «w−» để vào vòng vàng. Khung vàng trùng khung đỏ của bạn, trên thước w thì trùng vạch vàng.' },
    x0: { zh: '通透、爐火純青從三維起，筆盤多三筆：I、O、P（紅框那三顆）。', en: 'On Advanced and Mastery, from 3D on, the pad gains three strokes: I, O and P (the three red-edged keys).', ja: '上級と達人では、三次元から筆盤に画が三つ増える：I・O・P（赤い枠の三つ）。', vi: 'Ở mức Thông thấu và Lô hỏa thuần thanh, từ ba chiều trở đi bàn phím nét có thêm ba nét: I, O, P (ba phím viền đỏ).' },
  };
  for (const s of STEPS.concat(X_STEPS, T3, T4)) if (TOUCH_TXT[s.id]) s.touch = TOUCH_TXT[s.id];
  for (const id in TOUCH_TXT) if (!['zh', 'en', 'ja', 'vi'].every(k => TOUCH_TXT[id][k])) throw new Error('觸控的教程缺四語：' + id);

  const SP = (T) => T.kind === 't3' || T.kind === 't4';   // 三維、四維的教程（第三章、第四章）：共用走金圈、數倒下的練習敵
  // v0.13.16 教程紀錄（使用者同意的「教程只有機器人走過」第 b 項）：只在記憶體裡，不存檔、不送出；玩家自己按「回饋」時才附在文末（ui.js 的 sayCtx() 讀 logText()）。
  // 記哪一套教程、怎麼開的（第一次、重看、主頁練習）、每一步花幾秒（遊戲的鐘，暫停不算）、重來幾次（沒躲進金盒子、沒邊走邊寫）、筆穿過影子幾次、走完或在哪一步跳過；最多最近三趟
  const LOG = [], LOG_MAX = 3;
  const logOf = (g) => g.tutor && g.tutor.log;
  function logClose(g) { const L = logOf(g); if (!L || !L.cur) return; L.cur.s = Math.max(0, (g.t || 0) - L.cur.t0); L.cur = null; }
  function logAdd(g, k) { const L = logOf(g), c = L && L.cur; if (c) c[k] = (c[k] || 0) + 1; }
  function logText() {
    if (!LOG.length) return '';
    const T = (zh, en, ja, vi) => EN.tr(zh, en, ja, vi);
    const kind = { line: T('第一章', 'Ch.1', '第一章', 'Chương 1'), x13: T('十三筆', '13 strokes', '十三画', '13 nét'), t3: T('第三章', 'Ch.3', '第三章', 'Chương 3'), t4: T('第四章', 'Ch.4', '第四章', 'Chương 4') };
    const how = { first: '', replay: T('重看', 'replay', '見直し', 'xem lại'), drill: T('主頁練習', 'drill', '練習', 'luyện tập') };
    const sec = T(' 秒', 's', '秒', 's'), sep = EN.on && !EN.ja ? ', ' : '、';
    const extra = { ghost: T('筆穿影', ' ghost', '・影', ' bóng'), miss: T('沒躲進', ' miss', '・外れ', ' trượt'), nomove: T('沒邊走', ' still', '・止まり', ' đứng') };
    const runs = LOG.map((L) => {
      const st = L.steps.map((c) => { const s = c === L.cur ? 0 : c.s; let t = c.id + ' ' + (EN.vi ? (Math.round(s * 10) / 10).toString().replace('.', ',') : Math.round(s * 10) / 10) + sec; for (const k of ['ghost', 'miss', 'nomove']) if (c[k]) t += (EN.on ? '' : '（') + extra[k] + c[k] + (EN.on ? '' : '）'); return t; });
      const end = L.end === 'done' ? T('走完', 'done', '完了', 'xong') : L.end ? T('跳過於 ', 'skipped at ', '飛ばした：', 'bỏ qua tại ') + L.end : T('沒走完', 'unfinished', '途中まで', 'chưa xong');
      return kind[L.kind] + (how[L.how] ? '·' + how[L.how] : '') + '（' + end + '）' + st.join(sep);
    });
    return T('教程紀錄：', 'Tutorial log: ', 'チュートリアル記録：', 'Nhật ký hướng dẫn: ') + runs.join(EN.on && !EN.ja ? ' | ' : '；');
  }
  const TUTOR = {
    STEPS, X_STEPS, T3, T3_END, NOMOVE, T4, T4_END, SWEEP_MISS, logText, log: LOG,
    attach(g) {
      g.on('stroke', (c) => TUTOR.event(g, 'stroke', c));
      g.on('zheng', (c) => TUTOR.event(g, 'zheng', c));
      g.on('ghostmiss', () => logAdd(g, 'ghost'));   // v0.13.16 教程紀錄：筆穿過影子
    },
    start(g) { const steps = Game.hasAch('由點及線') ? STEPS.filter(s => !s.basics) : STEPS; g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps }; TUTOR.next(g); },
    // 暫停面板「再看一次教學」（v0.13.7，使用者要的「丁」）：一維打到一半再走一遍，連按鍵那幾步也教。
    // 場上的敵與筆先收起來（線在教的時候本來就不出陣、不倒數），教完或跳過原樣放回；不像開局那樣清場、跳下一陣
    replay(g) {
      if (g.dim === 4) return TUTOR.replay4(g);   // v0.13.15 四維：第四章的教程
      if (g.dim >= 3) return TUTOR.replay3(g);
      if (g.dim !== 1 || !g.line || g.tutor) return false;
      const stash = { foes: g.foes, buf: g.buf, pend: g.pend, killed: g.line.killed };
      g.foes = []; g.buf = []; g.pend = []; g.line.k = 0; g.line.target = null;
      g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps: STEPS, replay: stash }; TUTOR.next(g);
      return true;
    },
    // v0.13.13 第三章的教程
    start3(g, drill) { g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps: T3, kind: 't3', moved: 0, drill: !!drill }; TUTOR.next(g); },   // drill：起始頁的三維教程（v0.13.14），走完或跳過回主頁
    // 三維、四維打到一半再走一遍：場上的敵、塗、飛墨、降維、雷火與寫到一半的筆先收起來，人放回正中，教完原樣放回
    replay3(g, four) {
      if (g.dim < 3 || !g.space || g.tutor || g.state !== 'play') return false;
      const sp = g.space, p = g.p;
      const stash = { foes: g.foes, boss: g.boss, buf: g.buf, pend: g.pend, cool: g.cool, orbs: sp.orbs, sheets: sp.sheets, bolts: sp.bolts, fires: sp.fires, pos: [p.x, p.y, p.z, p.w] };
      g.foes = []; g.boss = null; g.buf = []; g.pend = []; g.cool = {}; sp.orbs = []; sp.sheets = []; sp.bolts = []; sp.fires = [];
      p.x = SX / 2; p.y = SY / 2; p.z = R.SPACE.startZ; p.dashT = 0; p.leap = null; p.rush = null;
      if (four) p.w = HN / 2;   // 第四章的教程從 w 正中練起（w 上的金線照這裡擺）
      g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps: four ? T4 : T3, kind: four ? 't4' : 't3', moved: 0, replay: stash }; TUTOR.next(g);
      return true;
    },
    // v0.13.15 第四章的教程：第一次進四維開打前（drill：起始頁的四維教程）；打到一半再看一次照第三章那樣收起、放回
    start4(g, drill) { g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps: T4, kind: 't4', moved: 0, drill: !!drill }; TUTOR.next(g); },
    replay4(g) { return g.dim === 4 ? TUTOR.replay3(g, true) : false; },
    startX(g) { g.tutor = { i: -1, safe: true, point: null, wait: null, count: 0, steps: X_STEPS, kind: 'x13' }; TUTOR.next(g); },
    next(g) {
      const T = g.tutor; if (!T) return;
      logClose(g);
      if (!T.log) { T.log = { kind: T.kind || 'line', how: T.drill ? 'drill' : T.replay ? 'replay' : 'first', steps: [], cur: null, end: '' }; LOG.push(T.log); if (LOG.length > LOG_MAX) LOG.shift(); }
      T.i++; T.count = 0;
      const st = T.steps[T.i];
      if (!st) { T.log.end = 'done'; TUTOR.finish(g); return; }
      T.log.cur = { id: st.id || String(T.i), t0: g.t || 0, s: 0 }; T.log.steps.push(T.log.cur);
      T.step = st; T.point = st.point || null; T.wait = st.wait;
      const p = g.p, go = st.go;
      T.goal = go && p ? { x: U.clamp(p.x + go[0], 1.5, SX - 1.5), y: U.clamp(p.y + go[1], 1.5, SY - 1.5), z: U.clamp(p.z + go[2], 0.6, SZ - 2.4), r: 0.9, zOnly: !!st.zOnly } : null; T.moved = 0; T.mv = null; T.mine = []; T.sheet = null; T.again = 0;
      if (p && st.gw !== undefined) {   // 第四章：w 上的金線（wOnly 只看 w；zw 前後與 w 都要對上）
        const w = U.clamp(p.w + st.gw, 0.5, HN - 0.5);
        T.goal = st.wOnly ? { w, wOnly: true } : Object.assign(T.goal || { x: p.x, y: p.y, z: p.z, r: 0.9 }, { w, zw: !!st.zw });
      }
      if (SP(T)) { g.cool = {}; g.foes = g.foes.filter(e => !e.tut || e.doomed || !e.live); }   // 練習的字一個接一個：每一步開頭冷卻歸零；上一步多擺的練習敵收掉
      if (st.setup) st.setup(g);
      g.emit('tutor', TUTOR.view(g));
    },
    view(g) {
      const T = g.tutor; if (!T || !T.step) return null;
      const E = T.kind === 't3' && T.step.id === 't3go' ? T3_END : T.kind === 't4' && T.step.id === 't4go' ? T4_END : null, end = E && (T.drill ? E.drill : T.replay ? E.replay : null);
      return { i: T.i, n: T.steps.length, step: end ? Object.assign({}, T.step, end) : T.step, canNext: T.wait === 'next' };
    },
    advance(g) { if (g.tutor && g.tutor.wait === 'next') { SFX.learn(); TUTOR.next(g); } },
    event(g, kind, v) {
      const T = g.tutor; if (!T || !T.wait) return;
      if (kind === 'stroke' && T.wait === 'stroke:' + v) { setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 250); T.wait = null; }
      if (SP(T)) return;   // 第三、四章的教程不聽「正字」：退過身後那一個時它就在你這張紙上，筆先落實就打倒了它、字不用飛，照樣算（update 看練習的敵倒了沒）
      if (kind === 'zheng' && T.wait === 'zheng') { T.wait = null; setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 500); }
      if (kind === 'zheng' && T.wait === 'zheng2' && ++T.count >= 2) { T.wait = null; setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 500); }
    },
    update(g, dt) {
      // 練習用的敵若被擠掉（例如錯筆衝到身邊），這一步還是要有敵可寫
      const T = g.tutor; if (!T || !T.step) return;
      if (SP(T) && g.p) {   // 走了多遠（邊走邊寫的那幾步要看；四維連 w 上走的也算）；走進金圈就下一步
        const p = g.p, pw = T.kind === 't4' ? p.w || 0 : 0, m = T.mv || (T.mv = [p.x, p.y, p.z, pw]);
        T.moved += Math.hypot(p.x - m[0], p.y - m[1], p.z - m[2], pw - m[3]); T.mv = [p.x, p.y, p.z, pw];
        const o = T.goal;
        if (o && T.wait === 'reach' && (o.wOnly ? Math.abs(p.w - o.w) < 0.45 : o.zw ? Math.abs(p.z - o.z) < 0.6 && Math.abs(p.w - o.w) < 0.6 : o.zOnly ? Math.abs(p.z - o.z) < 0.45 : Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) < o.r)) {   // 前後那兩步只看深度（圈擺在旁邊，免得身後看時被「人」擋住）
          T.wait = null; T.goal = null; SFX.learn(); g.emit('tutorReach', o);
          setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 350);
        }
      }
      if (T.wait === 'sweep' && T.sheet && T.sheet.passed) {   // 第四章：沿 w 的降維壓過了。人在金盒子裡就下一步，不然再壓一次
        const ok = !!T.sheet.inBox; T.sheet = null; T.goal = null;
        if (ok) { T.wait = null; SFX.learn(); setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 600); return; }
        g.emit('toast', { s: SWEEP_MISS, k: 'red', at: 'you' }); T.again = 1.2; logAdd(g, 'miss');
      }
      if (T.wait === 'sweep' && !T.sheet && T.again > 0 && (T.again -= dt || 1 / 60) <= 0 && T.step.setup) T.step.setup(g);
      if (SP(T) && (T.wait === 'zheng' || T.wait === 'zheng2')) {   // 這一步擺的練習敵：正了（字在飛）或被筆打倒都算一個；邊走邊寫的那幾步，倒下前沒走夠一格半不算，再來一個
        for (const e of T.mine || []) {
          if (e.counted || (e.live && !e.doomed)) continue;
          e.counted = true;
          if (T.step.move && T.moved < 1.5) { g.emit('toast', { s: NOMOVE, k: 'red', at: 'you' }); logAdd(g, 'nomove'); }
          else T.count++;
          T.moved = 0;
        }
        if (T.count >= (T.wait === 'zheng2' ? 2 : 1)) { T.wait = null; setTimeout(() => { if (g.tutor === T) TUTOR.next(g); }, 500); return; }
      }
      const none = SP(T) ? !g.foes.some(e => e.live && !e.doomed) : !g.foes.length;   // 三維、四維：正了的字還在飛，不等它到
      if ((T.wait === 'zheng' || T.wait === 'zheng2') && none && T.step.setup) { if (SP(T)) g.cool = {}; T.step.setup(g); }   // 再擺一個：第三章的練習字照舊是同一個，冷卻歸零免得乾等
    },
    finish(g) {
      logClose(g);   // v0.13.16 教程紀錄：收掉最後一步
      const rp = g.tutor && g.tutor.replay;
      if (g.tutor && g.tutor.drill) {   // 起始頁的三維教程（v0.13.14）：走完或跳過都回主頁，什麼都不記（ui.js 收 'drillEnd'）
        g.tutor = null; g.foes = []; g.buf = []; g.pend = []; g.cool = {};
        g.emit('tutor', null); g.emit('drillEnd'); return;
      }
      if (rp && SP(g.tutor)) {   // 第三、四章的教程再看一次：原樣放回（人、敵、塗、飛墨、冷卻）
        const sp = g.space, p = g.p;
        g.tutor = null; if (g.scatter && g.pend) g.scatter(g.pend);
        g.foes = rp.foes; g.boss = rp.boss; g.buf = rp.buf || []; g.pend = rp.pend || []; g.cool = rp.cool || {};
        if (sp) { sp.orbs = rp.orbs; sp.sheets = rp.sheets; sp.bolts = rp.bolts; sp.fires = rp.fires; }
        [p.x, p.y, p.z, p.w] = rp.pos; p.dashT = 0;
        g.emit('buf'); g.emit('tutor', null); return;
      }
      if (rp) {   // 再看一次：教完原樣放回（不改「教過了」、不清場、不重排這一陣）
        g.tutor = null; if (g.scatter && g.pend) g.scatter(g.pend);
        g.foes = rp.foes; g.buf = rp.buf || []; g.pend = rp.pend || []; if (g.line) { g.line.k = 0; g.line.target = null; g.line.killed = rp.killed; }   // 教的時候正的字不算這一段的進度
        g.emit('buf'); g.emit('tutor', null); return;
      }
      const x13 = g.tutor && g.tutor.kind === 'x13', t3 = g.tutor && SP(g.tutor);
      if (t3) {   // 第三章的教程走完（或跳過）：記下來、清掉練習的敵，這一關照舊開打；通透、爐火純青還沒教過十三筆的，接著教
        if (g.tutor.kind === 't4') Game.setTut4Done(); else Game.setTut3Done();
        if (g.space) g.space.sheets = g.space.sheets.filter(s => !s.tut);   // 練習的降維收掉
        g.tutor = null; g.foes = []; if (g.scatter && g.pend) g.scatter(g.pend); g.buf = []; g.pend = []; g.cool = {};
        if (g.space) g.space.introT = Math.max(g.space.introT, 1.0);
        if (g.extraOn && g.extraOn() && !Game.x13Done()) { TUTOR.startX(g); return; }
        g.emit('buf'); g.emit('tutor', null); return;
      }
      if (x13) Game.setX13Done(); else Game.setTutorialDone();
      g.tutor = null; g.foes = []; if (g.scatter && g.pend) g.scatter(g.pend); g.buf = []; g.pend = [];
      if (g.line) { g.line.introT = 1.2; g.line.k = 0; g.line.target = null; }
      g.emit('tutor', null);
    },
    skip(g) { if (!g.tutor) return; const L = g.tutor.log; if (L && L.cur && !L.end) L.end = L.cur.id; TUTOR.finish(g); },   // v0.13.16 教程紀錄：在哪一步跳過
  };
  window.TUTOR = TUTOR;
})();
