// ui.js —— 開機、主迴圈、按鍵與十筆列、HUD（命墨維、十筆列、狀態、筆跡欄、字列）、序章面板、教程框、升維提示、成就、各個面板
// 英文版（v0.5）：每一句給人看的字都走 T(繁體, 英文)；選了英文時再加上字的拼音與字義（en.js）
// 日文版（v0.7）、越南文版（v0.12）：T(繁體, 英文, 日文, 越南文)；越南文的字義是漢越音與意思，字帖與習字另附一個常用漢越詞（wordHtml）
(function () {
  'use strict';
  const U = window.U, R = window.R, P = R.P;
  const $ = (id) => document.getElementById(id);
  const T = (zh, en, ja, vi) => EN.tr(zh, en, ja, vi);   // 四語（v0.7 日文、v0.12 越南文）：沒給就用英文
  // v0.13.11 手機直拿轉成橫的（src/rot.js）：畫面的寬高、一個東西在畫面上的框、手指的點都經 ROT 換算（沒轉時照原樣）
  const VW = () => ROT.W(), VH = () => ROT.H(), bcr = (el) => ROT.rect(el);
  // 外語版：字旁邊的拼音與字義（日文是音訓與意味）
  const meanHtml = (ch, cls) => { const m = EN.on && EN.meanOf(ch); return m ? '<span class="' + (cls || 'mean') + '" data-noconv>' + m[0] + (EN.ja ? '／' : ' · ') + m[1] + '</span>' : ''; };
  // 越南文版：用到這個字的常用漢越詞（R.MEAN_VI 的第三格），例如「大」的 đại học
  const wordHtml = (ch) => { const m = EN.vi && R.MEAN_VI[ch]; return m && m[2] ? '<span class="mean word" data-noconv lang="vi">“' + m[2] + '”</span>' : ''; };
  const sName = (c) => T(R.STROKES[c].name, R.STROKES[c].en, R.STROKES[c].ja, R.STROKES[c].vi);
  const seqNamesT = (seq) => EN.ja ? seq.split('').map(c => R.STROKES[c].ja).join('・') : EN.vi ? seq.split('').map(c => R.STROKES[c].vi).join(', ') : EN.on ? seq.split('').map(c => R.STROKES[c].en).join(', ') : R.seqNames(seq);
  const NUM = '〇一二三四五六七八九';
  function cn(n) {   // 1–99 的中文數字
    if (n < 10) return NUM[n];
    if (n < 20) return '十' + (n % 10 ? NUM[n % 10] : '');
    return NUM[Math.floor(n / 10)] + '十' + (n % 10 ? NUM[n % 10] : '');
  }
  const dimName = (d) => EN.ja ? R.DIMS[d].chapterJa + ' · ' + R.DIMS[d].ja : EN.vi ? R.DIMS[d].chapterVi + ' · ' + R.DIMS[d].vi : EN.on ? R.DIMS[d].chapterEn + ' · ' + R.DIMS[d].en : R.DIMS[d].chapter + ' · ' + R.DIMS[d].name + ' · ' + R.DIMS[d].place;
  function levelName(dim, page) {
    if (dim === 1 && R.LINE.arcs[page]) { const a = R.LINE.arcs[page]; return T('第' + cn(page + 1) + '段 · ' + a.name, 'Stretch ' + (page + 1) + ' · ' + a.en, '第' + cn(page + 1) + '段 · ' + a.ja, 'Đoạn ' + (page + 1) + ' · ' + a.vi); }   // v0.10 一維分三段
    if (dim === 2 && R.PAGES[page]) return T(R.PAGES[page].name, R.PAGES[page].en, R.PAGES[page].ja, R.PAGES[page].vi);
    if (dim === 3 && R.SPACE.CELLS[page]) { const c = R.SPACE.CELLS[page]; return T('第' + cn(page + 1) + '胞 · ' + c.name + ' · ' + c.nat, 'Cell ' + (page + 1) + ' · ' + c.pinyin + ' ' + c.name + ' · ' + c.en, '第' + cn(page + 1) + '胞 · ' + c.name + '（' + c.yomi + '）· ' + c.natJa, 'Ô ' + (page + 1) + ' · ' + c.name + ' ' + c.hv + ' · ' + c.natVi); }
    if (dim === 4) { const l = R.HYPER.levels[page] || R.HYPER.levels[0]; return T('第' + cn(page + 1) + '段 · ' + l.name + ' · ' + l.nat, 'Stretch ' + (page + 1) + ' · ' + l.en + ' · ' + l.natEn, '第' + cn(page + 1) + '段 · ' + l.ja + ' · ' + l.natJa, 'Đoạn ' + (page + 1) + ' · ' + l.vi + ' · ' + l.natVi); }   // v0.10 四維分三段
    return '';
  }
  // v0.14.5 開場的橫幅把這一串拆成兩行：[卷與章, 這一關的名字]；沒有關名的（序章）是 [卷, 章]。接起來跟原本一字不差
  function whereParts(loop, dim, page) {
    const lv = levelName(dim, page), sc = T('卷' + cn(loop + 1), 'Scroll ' + (loop + 1), '巻' + cn(loop + 1), 'Quyển ' + (loop + 1));
    return lv ? [sc + ' · ' + dimName(dim), lv] : [sc, dimName(dim)];
  }
  function where(loop, dim, page) { return whereParts(loop, dim, page).join(' · '); }
  // 一關的一句話（橫幅）：外語版從規則表拿那一語的句子
  function loreOf(info) {
    if (!EN.on) return info.lore;
    const k = EN.ja ? 'loreJa' : EN.vi ? 'loreVi' : 'loreEn';
    if (info.dim === 2 && R.PAGES[info.page]) return R.PAGES[info.page][k];
    if (info.dim === 3 && R.SPACE.CELLS[info.page]) return R.SPACE.CELLS[info.page][k];
    if (info.dim === 1 && R.LINE.arcs[info.page]) return R.LINE.arcs[info.page][k];
    if (info.dim === 4) return (R.HYPER.levels[info.page] || R.HYPER.levels[0])[k];
    return R.DIMS[info.dim][k];
  }
  // 一筆的圖示（SVG）：照 R.STROKES 的筆形、用 BRUSH 的毛筆輪廓畫，不靠字型，筆畫字元缺字也不怕
  const svgCache = {};
  function strokeSvg(code) {
    if (svgCache[code]) return svgCache[code];
    const st = R.STROKES[code];
    if (st.dot) return (svgCache[code] = '<svg class="sv" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.5 Q 16 8.5 17 15.5 Q 13.5 19 10.5 15 Q 9 11 8.5 6.5 Z" fill="currentColor"/></svg>');
    const b = BRUSH.svg(code, st.path.map(([a, c]) => [12 + a * 17, 12 + c * 17]), 4.6, 11);
    return (svgCache[code] = '<svg class="sv" viewBox="0 0 24 24" aria-hidden="true"><path d="' + b.d + '" fill="currentColor"/></svg>');
  }
  // 描紅：毛筆的輪廓，用一道沿中線寫過去的遮罩讓它「寫」出來
  let maskN = 0;
  function inkSvg(code, pts, w, cls, drawn, seed) {
    const b = BRUSH.svg(code, pts, w, seed);
    if (!drawn) return '<path class="' + cls + '" d="' + b.d + '" fill="currentColor"/>';
    const id = 'ink' + (++maskN);
    return '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><path class="drawn" pathLength="1" d="' + b.c + '" fill="none" stroke="#fff" stroke-width="' + (w * 2.6).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"/></mask><path class="' + cls + '" d="' + b.d + '" fill="currentColor" mask="url(#' + id + ')"/>';
  }
  // 一個字的筆順：每一筆一個圖示，底下是鍵號；寫對的前 k 筆亮紅。guide：引導用，寫過的是墨、該寫的那一筆亮紅、其餘黯淡
  function seqHtml(seq, k, guide) {
    k = k || 0;
    return '<span class="seq' + (guide ? ' guide' : '') + '">' + seq.split('').map((c, i) => '<i class="' + (guide ? (i < k ? 'done' : i === k ? 'cur' : 'todo') : i < k ? 'on' : '') + '" title="' + R.STROKES[c].key + '：' + sName(c) + '">' + strokeSvg(c) + '<b>' + R.STROKES[c].key + '</b></i>').join('') + '</span>';
  }

  const params = new URLSearchParams(location.search);
  const game = new Game();
  const render = new Renderer($('world'));
  TUTOR.attach(game);
  VIVID.attach(game, render);   // v0.13.24 畫面更生動（src/vivid.js）：只畫主畫面這一局
  const ui = { keysMan: null, keysLv: '', keysWrote: false, keysSig: '', panel: null, pauseOpen: false, look: false, lastSig: '', bufSig: '', cardSeen: {}, lessonSeen: {}, lessonDue: false, newMark: null, newSig: '', statSig: '', barSig: '', proSig: '', fitSig: '', sbBottom: 0, startSig: '', readyAt: {}, banLore: null, loreDue: null, loreSeen: {}, loreSig: '', loreCalm: 0, loreHold: 0, loreKey: '', loreSkip: '' };

  // ---------- 面板 ----------
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  function syncPause() { game.paused = (game.state === 'play' || game.state === 'ascend') && (!!ui.panel || ui.pauseOpen); if (game.paused) game.keys.clear(); }
  function openPanel(id) { if (ui.panel) show(ui.panel, false); ui.panel = id; show(id, true); syncPause();
    if (id === 'dimcard') { cardReset(); queueMicrotask(() => { if (ui.panel === 'dimcard') cardPages(); }); }   // 卡的內文（觸控那一段、這一關的字）接著才放進去：等這一輪做完再量（v0.13.8）
  }
  function closePanel() { if (ui.panel) show(ui.panel, false); ui.panel = null; syncPause(); }
  function setPause(on) {
    ui.pauseOpen = on && (game.state === 'play' || game.state === 'ascend');
    if (!ui.pauseOpen) { ui.look = false; render.orbit = null; }   // 繼續：繞開的鏡頭轉回選定的視角
    show('lookbar', ui.look); show('pause', ui.pauseOpen && !ui.look); $('pause-look').classList.toggle('hidden', !canOrbit()); syncPause();
    $('pause-teach').classList.toggle('hidden', !(ui.pauseOpen && game.state === 'play' && game.dim >= 1 && !game.tutor && game.run));   // 再看一次教學（v0.13.7）：序章本身就是教學、教程跑著時不給
    $('pause').classList.toggle('drill', !!game.drill);   // 起始頁的三維教程（v0.13.14）：沒有局可換難度、匯出，只留設定
    if (game.drill) ui.ppage = 'set';
    ui.diffPick = null; if (ui.pauseOpen) { renderPauseDiff(); syncSound(); syncMotion(); HAND.render(); $('pause-in-warn').classList.add('hidden'); pausePage(ui.ppage); }
  }
  // v0.13.12 暫停面板照《墨畫蒼生》v0.9.190 的「中卡分頁」：左欄選一頁（設定、難度、存檔），右邊只放那一頁。
  // 打開停在上次那一頁（只記在這一回開著的頁面裡，不寫存檔），第一次是設定
  function pausePage(k) {
    k = ['set', 'diff', 'save'].indexOf(k) >= 0 ? k : 'set'; ui.ppage = k;
    document.querySelectorAll('#pnav [data-pg]').forEach(b => { const on = b.dataset.pg === k; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    document.querySelectorAll('#pause .ppage').forEach(p => p.classList.toggle('on', p.dataset.pg === k));
  }
  // 聲音 開／關（v0.13.8）：亮著的是現在的狀態；N 鍵與這兩顆共用 SFX.set()，都記在 xieyi.zhan.mute
  // v0.13.12 起始頁右上角也有一個（照《墨畫蒼生》v0.9.137），同一個設定
  function syncSound() { const sg = document.querySelector('#start-sound .seg'); if (sg) sg.setAttribute('aria-label', T('聲音', 'Sound', '音', 'Âm thanh')); document.querySelectorAll('#pause-sound [data-sound], #start-sound [data-sound]').forEach(b => { const on = (b.dataset.sound === 'off') === SFX.muted; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
  document.querySelectorAll('#pause-sound [data-sound], #start-sound [data-sound]').forEach(b => b.addEventListener('click', () => { SFX.set(b.dataset.sound === 'off'); syncSound(); b.blur(); }));
  // 畫面動態 全開／少動（v0.13.24，src/motion.js）：亮著的是現在照哪一樣（沒選過照系統）；選了就記在 xieyi.zhan.motion
  function syncMotion() { const less = MOTION.less(); document.querySelectorAll('#pause-motion [data-motion]').forEach(b => { const on = (b.dataset.motion === 'less') === less; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
  document.querySelectorAll('#pause-motion [data-motion]').forEach(b => b.addEventListener('click', () => { MOTION.set(b.dataset.motion); syncMotion(); b.blur(); }));
  MOTION.onChange(syncMotion);
  // ---------- 繞著看（v0.9.5，使用者同意的折衷：打仗時 V 換三種視角；要自由看就暫停後繞著看，或打仗時按住拖曳偷看、放開彈回） ----------
  const canOrbit = () => game.dim >= 3 && !!game.p && !!game.space && (game.state === 'play' || game.state === 'ascend');
  // 暫停時收起面板看四周（遊戲照樣停著）：拖曳畫面或方向鍵轉，V 換視角，Esc 或「繼續」接著打，「回暫停」回到面板
  function lookAround(on) { ui.look = !!on && ui.pauseOpen && canOrbit(); show('lookbar', ui.look); show('pause', ui.pauseOpen && !ui.look); }

  function bestText(b) {
    if (!b.reach) return '';
    const loop = Math.floor(b.reach / 100), dim = Math.floor((b.reach % 100) / 10), page = b.reach % 10;
    return T('最遠：', 'Best: ', '最遠：', 'Xa nhất: ') + where(loop, dim, page) + (b.wins ? T(' · 卷終 ' + b.wins + ' 次', ' · finished ' + b.wins + '×', ' · 巻終 ' + b.wins + ' 回', ' · hết quyển ' + b.wins + ' lần') : '');
  }
  const diffName = (k) => T(R.DIFF[k].name, R.DIFF[k].en, R.DIFF[k].ja, R.DIFF[k].vi);
  // 狀態框的難度那一段：排了下一關換難度，電腦、平板寫「入門（下一關 通透）」。
  // v0.14.14 手機（使用者：「要的 一次改好」）：那一段一長，狀態框在鈕旁邊多折一行就壓到筆盤、只好排到鈕底下橫在紙的上方，紙一下縮兩成
  // （Pixel 9 越南文入門三維 13.71 → 10.96 點，§2.73）。手機上改寫短，有三種：0「入門 → 通透」（照暫停面板左欄）、1「入門 → …」、2「入門」（跟沒排一樣）；
  // 寫哪一種由 touch.js 照版面挑（statForm()）：挑最長、而紙與排法都跟寫「入門」時一樣的那一種（右上那排鈕可以跟著狀態框的寬左右挪，正上方的提示可以低一行）；
  // 排法不換就只能寫「入門」時，才准換排法（紙照舊一樣大、在一樣的地方）。
  // 兩個名字各包一個 .dn（inline-block）：放不下就整個換到下一行、不拆開（箭頭跟著後面那個名字）。
  // 不包的話「爐火純青」「物語」會斷成「爐火純」「青」（量到中日文 93 種），越南文的「Lô hỏa thuần thanh」斷成「Lô」「hỏa thuần thanh」。寫法 2 跟沒排一樣（v0.14.15 起沒排時也包，見下）
  // 越南文的名字另照音節兩兩連著（不斷行空白），箭頭黏著後面的名字：「Lô hỏa thuần thanh」比窄的狀態框（Moto G4、第三代 SE、iPhone 13 mini 的一二四維，117 點）寬，
  // 包起來也照樣在裡面換行，連著以後只在中間換成「Lô hỏa」「thuần thanh」（不連著會斷成「Lô hỏa thuần」「thanh」）。別的語言的名字沒有空白，照舊
  // v0.14.15 狀態框裡的名字不斷在字中間（使用者：「要的 一次改好」，§2.74）。原本手機開場的各語言 816 次裡，難度名字繁體斷成「爐火純」「青」75 次、
  // 日文「物」「語」12 次、越南文 196 次，地名斷成「第一」「段 · 起」「Chương」「1」，行首常是「·」。狀態框切成幾塊（statRows()）：地名照「 · 」切開的每一段
  // （卷、章、段、胞、關名……，「·」黏著前一段）、陣、敵的數、難度名字、「（下一關」、眼觀六路；每一塊包一個 .nw（white-space: nowrap），字跟原本一字不差、只差斷在哪裡。
  // 每一行（<br> 隔開）各挑一種寫法（statPick()）：
  //   3 每一塊整塊（有一塊比整行還寬，那一塊照 2 斷）
  //   2 英文、越南文的名字照字與字之間（空白）斷，可是數字黏著前一個字（Quyển 1、Cell 1）、漢字黏著它的讀音（Kūn 坤、坤 Khôn）、「·」黏著前一個字；
  //     越南文的難度名字、「(màn sau:」、眼觀六路照音節兩兩一片（Lô hỏa · thuần thanh，v0.14.14 的寫法）。中日文的 2 跟 3 一樣
  //   1 數（陣、敵、第幾步、幾／6）與「·」照原本斷（「敵」「1」、行首的「·」），名字照 2
  //   0 原本（v0.14.14）
  // 先照原本寫一次、量每一行折成幾行，再從 3 試起，挑折的行數跟原本一樣的最嚴那一級——狀態框不比原本多一行，紙、排法、鈕、提示就跟原本一模一樣。
  // 整塊會多一行的（電腦 900×540 越南文序章：「Mở đầu ·」「Không chiều ·」各占一行，紙一格 23.43 → 21.50 點）照 2、1、0 退。
  // touch.js 排版面、fitTop() 量的時候照原本的寫（statLoose()），排好了再照排好的寬挑
  const dn = (s) => '<span class="dn">' + s + '</span>';
  const pair = (s) => EN.vi ? s.split(' ').map((w, i) => (i ? (i % 2 ? '\u00a0' : ' ') : '') + w).join('') : s;
  // 原本（v0.14.14）的難度那一段：寫法 0 照這個寫，手機排了下一關的寫法 0、1 在 1、2 級照原樣放進去（兩個 .dn）
  const diffSeg = (k, nx, phone, form) => !nx ? diffName(k) : !phone ? diffName(k) + T('（下一關 ', ' (next: ', '（次の面 ', ' (màn sau: ') + diffName(nx) + T('）', ')', '）', ')') : form >= 2 ? diffName(k) : dn(pair(diffName(k))) + ' ' + dn('→' + (EN.vi ? '\u00a0' : ' ') + (form ? '…' : pair(diffName(nx))));
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // 一格存檔的一句話
  // 試玩（v0.13.6）：正面寫完的存檔寫「試玩寫完」；完整版走得更遠的存檔試玩接不上
  const demoTag = (s) => !Game.demo() ? '' : !Game.demoOk(s) ? T('（完整版的進度，試玩接不上）', ' (full-game progress; the demo can’t resume it)', '（製品版の進行。体験版では続けられない）', ' (tiến độ bản đầy đủ; bản thử không tiếp được)') : s.reward && s.dim === 2 ? T('（試玩寫完）', ' (demo complete)', '（体験版クリア）', ' (đã xong bản thử)') : '';
  const rewardTag = (s, long) => !s.reward || (Game.demo() && s.dim === 2) ? '' : long ? T('（待識字）', ' (choosing a reward)', '（識字待ち）', ' (đang chọn phần thưởng)') : T('（待識字）', ' (reward)', '（識字待ち）', ' (phần thưởng)');
  const contOk = (n) => { const s = Game.savedRun(n); return !!s && (!Game.demo() || Game.demoOk(s)); };
  function saveText(s) {
    return where(s.loop, s.dim, s.page) + rewardTag(s, true) + demoTag(s) + ' · ' + diffName(s.diff) + T(' · 識字 ' + s.learned.length + ' · 命 ' + Math.round(s.hp) + ' · 斃敵 ' + s.kills, ' · ' + s.learned.length + ' characters · HP ' + Math.round(s.hp) + ' · ' + s.kills + ' defeated', ' · 識字 ' + s.learned.length + ' · HP ' + Math.round(s.hp) + ' · 撃破 ' + s.kills, ' · ' + s.learned.length + ' chữ · máu ' + Math.round(s.hp) + ' · hạ ' + s.kills + ' địch');
  }
  // 存檔四格：點一格選它；有存檔的格子多「續」「匯出」「清」，空格「匯入」。第四格是無敵格，空了就自動補一個無敵的新局。
  // v0.13.12 照《墨畫蒼生》v0.9.190：四格收進「存檔」那一面（#savepanel），起始頁的選單只寫選著哪一格；那一格有存檔時選單頂上多一條「續卷」
  const slotName = (n) => n === Game.GOD_SLOT ? T('無敵格', 'the God slot', '無敵枠', 'ô Bất tử') : T('第' + cn(n) + '格', 'slot ' + n, cn(n) + '番目の枠', 'ô ' + n);
  function renderSlots() {
    Game.ensureGodSlot(game.diff);
    const box = $('slots'); box.innerHTML = '';
    let used = 0;
    for (let n = 1; n <= Game.SLOTS; n++) {
      const s = Game.savedRun(n), god = n === Game.GOD_SLOT;
      if (s && !(god && Game.godFresh(s))) used++;
      const d = document.createElement('div');
      d.className = 'slot save-card' + (n === game.slot ? ' on' : '') + (god ? ' god' : '') + (s ? '' : ' empty');
      d.dataset.slot = n;
      if (s) d.title = saveText(s) + (s.god ? T('（不扣血）', ' (no HP loss)', '（HP が減らない）', ' (không mất máu)') : '');   // 細節（識字、命、斃敵）放在滑過去的提示裡，格子上只寫到哪裡
      // v0.11.2 照《墨畫蒼生》：怎麼用寫進格子——空格「選這一格，落筆開新卷」，無敵格標它的規矩
      const rule = T('不扣血 · 不算成就', 'no HP lost · no achievements', 'HP 減らず · 実績なし', 'không mất máu · không tính thành tựu');
      const body = '<div class="save-body">' + (s ? where(s.loop, s.dim, s.page) + rewardTag(s) + demoTag(s) + ' · ' + diffName(s.diff) : T('空格', 'Empty', '空き', 'Ô trống') + '<span class="save-tip">' + T('選這一格，落筆開新卷。', 'Pick it; Begin starts a new scroll here.', '選んで「筆を下ろす」で新しい巻。', 'Chọn ô này; «Hạ bút» để mở quyển mới ở đây.') + '</span>') + '</div>';
      // v0.13.9 存檔匯出、匯入（src/xfer.js）：有存檔的多「匯出」；空格有「匯入」。無敵格不會空：還沒寫過的那一局當空格，有「匯入」（只收無敵格的局）
      const inBtn = '<button class="ghost small slot-in" title="' + T('讀進一份匯出的存檔', 'Load an exported save', '書き出したセーブを読み込む', 'Đọc một bản lưu đã xuất') + '">' + T('匯入', 'Import', '取り込む', 'Nhập') + '</button>';
      const outBtn = god && Game.godFresh(s) ? inBtn   // 無敵格還沒寫過：匯出沒東西帶，換成匯入（只收無敵格的局）
        : '<button class="ghost small slot-out" title="' + T('把這一格存成檔案', 'Save this slot as a file', 'この枠をファイルに保存', 'Lưu ô này thành tệp') + '">' + T('匯出', 'Export', '書き出す', 'Xuất') + '</button>';
      const btns = s ? '<div class="slot-btns">' + (contOk(n) ? '<button class="ghost small slot-go">' + T('續', 'Resume', '続き', 'Tiếp') + '</button>' : '') + outBtn + '<button class="ghost small slot-del">' + T('清', 'Clear', '消す', 'Xóa') + '</button></div>'
        : '<div class="slot-btns">' + inBtn + '</div>';
      d.innerHTML = '<div class="save-no">' + (god ? T('無敵', 'God', '無敵', 'Bất tử') + '<small>' + rule + '</small>' : T(cn(n), String(n), cn(n), String(n))) + '</div>' + body + btns;
      box.appendChild(d);
    }
    box.toggleAttribute('data-noconv', EN.on);   // 外語的格子不給簡體轉換碰
    $('saves-count').textContent = T(used + '／' + Game.SLOTS + ' 格有存檔', used + ' of ' + Game.SLOTS + ' slots in use', Game.SLOTS + ' 枠中 ' + used + ' 枠を使用中', used + '/' + Game.SLOTS + ' ô đã có bản lưu');
    // 選單：存檔那一條後面寫選著哪一格；那一格接得上就在頂上多一條「續卷」，底下一行寫到哪裡（點那一行也是續）
    const sv = Game.savedRun(game.slot), live = contOk(game.slot), god = game.slot === Game.GOD_SLOT;
    $('saves-n').textContent = slotName(game.slot);
    show('st-live', live);
    if (live) { const lb = $('st-live-body'); lb.textContent = slotName(game.slot) + ' · ' + saveText(sv) + (sv.god ? T('（不扣血）', ' (no HP loss)', '（HP が減らない）', ' (không mất máu)') : ''); lb.toggleAttribute('data-noconv', EN.on); }
    // 落筆旁邊一句：寫在第幾格；那一格已經有一局，落筆會蓋掉（照《墨畫蒼生》卡片底下那一句）
    const nh = $('new-hint'), over = !!sv && !(god && Game.godFresh(sv));
    nh.innerHTML = '<span class="nh-slot">' + esc(T('落筆寫在' + slotName(game.slot) + '。', 'Begin writes in ' + slotName(game.slot) + '.', '「筆を下ろす」は' + slotName(game.slot) + 'に書く。', '«Hạ bút» sẽ ghi vào ' + slotName(game.slot) + '.')) + '</span>' +
      (god ? ' ' + esc(T('無敵格不扣血、不算成就。', 'It loses no HP and earns no achievements.', '無敵枠は HP が減らず、実績も数えない。', 'Ô Bất tử không mất máu, không tính thành tựu.')) : '') +
      (over ? ' <span class="over">' + esc(T('那一格的存檔會被蓋掉。', 'The save in it will be overwritten.', 'その枠のセーブは上書きされる。', 'Bản lưu trong ô đó sẽ bị ghi đè.')) + '</span>' : '');
    nh.toggleAttribute('data-noconv', EN.on);
    syncCard();
  }
  // 「新的一局」那張卡（照《墨畫蒼生》#sd-card）：選著的格子有存檔時收著、點「新的一局」才攤開；沒有存檔時一開就攤著；手機橫拿一直攤著。
  // ui.card：null 照存檔自己定，true／false 是玩家點過的（換格、回到主頁就照存檔重來）
  const cardAuto = () => !contOk(game.slot) || phoneStart();
  function syncCard() {
    const on = phoneStart() || (ui.card == null ? cardAuto() : ui.card);
    $('st-card').classList.toggle('open', on); $('st-new').classList.toggle('on', on); $('st-new').setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  function openCard(on) { ui.card = on == null ? !$('st-card').classList.contains('open') : !!on; syncCard(); fitStart(); }
  function renderStart() {
    renderSlots();
    // 試玩（v0.13.6）：故事底下一枚小籤寫試玩到哪裡；四維樣板收起來
    const demo = Game.demo();
    show('demo-note', demo); show('btn-4d', !demo); syncHandItem();
    show('btn-t3', !demo && Game.drillOk()); show('btn-t4', !demo && Game.drill4Ok());   // v0.13.14 三維教程：到過三維以後一直在（試玩走不到三維）
    if (demo) { $('demo-note').textContent = T('試玩版 · 序章到第二章的正面', 'Demo · prologue to the front of chapter 2', '体験版 · 序章から第二章の表まで', 'Bản chơi thử · mở đầu đến mặt trước chương 2'); $('demo-note').toggleAttribute('data-noconv', EN.on); }
    $('best').textContent = bestText(Game.best()); $('best').toggleAttribute('data-noconv', EN.on);
    document.querySelector('#start .st-menu').setAttribute('aria-label', T('主選單', 'Main menu', 'メインメニュー', 'Menu chính'));
    $('st-card').setAttribute('aria-label', T('新的一局', 'New game', '新しく始める', 'Ván mới'));
    // 難度頁籤（v0.11.10 照《墨畫蒼生》；v0.13.12 照它 v0.9.190 直排在卡片左欄）：名字＋墨點（幾點＝多難）；說明先寫難度名再寫說明，開局的提醒橫過兩欄。指數不給玩家看（使用者定）
    const DROPS = { story: 0, easy: 1, normal: 2, hard: 3 };
    document.querySelectorAll('#start [data-diff]').forEach(x => { const on = x.dataset.diff === game.diff; x.classList.toggle('on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); x.innerHTML = '<b>' + diffName(x.dataset.diff) + '</b><i class="drops" data-n="' + DROPS[x.dataset.diff] + '"></i>'; x.toggleAttribute('data-noconv', EN.on); });
    const dd = $('diff-desc'), d = R.DIFF[game.diff]; dd.innerHTML = '<b class="dname">' + esc(diffName(game.diff)) + '</b>' + esc(T(d.desc, d.descEn, d.descJa, d.descVi)) +
      // v0.13.1（使用者照我的建議定）：手機上一隻拇指寫得慢，入門在新手手速這一帶很陡（§10 第 13 輪）；數值不動，只在觸控時提醒手慢先玩故事
      (TOUCH.on && game.diff === 'easy' ? '<span class="tnote">' + esc(T('在手機上寫得比較慢的話，建議先玩「' + diffName('story') + '」。', 'If you write slowly on a phone, start with ' + diffName('story') + '.', 'スマホでゆっくり書くなら、まず「' + diffName('story') + '」から。', 'Nếu viết chậm trên điện thoại, nên bắt đầu với «' + diffName('story') + '».')) + '</span>' : ''); dd.toggleAttribute('data-noconv', EN.on);
    const dh = $('diff-hint'); dh.innerHTML = startDiffHint(game.diff); dh.toggleAttribute('data-noconv', EN.on); dh.classList.toggle('hard', game.diff === 'hard');
    renderAchRow(); syncSound();
    fitStart();
  }
  // v0.13.12 起始頁照《墨畫蒼生》v0.9.190（src/look.js 的 fitStart）：照 1920×1080 設計，整面照視窗縮放（#start 的 --stz：
  // 高 ÷ 1080 與寬 ÷ 1920 取小的，夾在 0.8–1.8）；設計裡最小的字 17 點，縮到 0.8 還有 13.6。裝不下（多了續卷那幾行、外文長）
  // 再往下縮，最小 13 ÷ 17；再不行就讓那一面捲。手機橫拿的矮螢幕不縮放（縮了字會小於 13），左右兩欄，裝不下就一層一層收（fit1…fit9；v0.14.2 起卡與左欄各收各的）
  const FIT_STEPS = ['fit1', 'fit2', 'fit3', 'fit4', 'fit5', 'fit6', 'fit7', 'fit8', 'fit9', 'fit10', 'fitpush'];   // 手機：1 開局提醒、2 副題與最遠、3 故事、4 系列名與外文標題、5 續卷那一行只留一行、6 選單每一行矮一點（v0.13.15）、
  // 7 卡的標題與頁籤矮一點、8 落筆旁邊那句不另起一行、9 那句的「落筆寫在第幾格」（選單上「存檔」寫著；會蓋掉存檔的紅字留著）、
  // 10 最下一行（文字、聲音）排緊一點、兩排變一排（什麼都不收，所以兩邊壓到都先做）、push 都收了卡還壓到最下一行：讓卡把最下一行推下去（v0.14.2）
  const FIT_CARD = ['fit1', 'fit7', 'fit8', 'fit9'], FIT_LEFT = ['fit2', 'fit3', 'fit4', 'fit5', 'fit6'];   // v0.14.2 手機也分兩邊收：卡壓到最下一行收卡、左欄把最下一行擠出面板收左欄
  const PHONE_STACK = { vi: 202, en: 202, all: 180 };   // v0.14.2 手機：並排時難度說明那一欄窄過這麼多點，頁籤就排到上面（#start.dstack）；越南文、英文的說明同寬時行數多五成上下
  const DFIT_STEPS = ['dfit1', 'dfit2', 'dfit3'];   // 電腦縮到最小還裝不下：1 副題與最遠、2 故事、3 上下的空白（v0.14.1）
  const DFIT_LEFT = ['dfit4', 'dfit5'];   // v0.14.1 再裝不下、左欄撐高的：4 選單每一行矮一點與續卷底下只留一行、5 系列名與外文標題、標誌小一點
  const DFIT_CARD = ['dfit6', 'dfit7', 'dfit8'];   // v0.14.1 攤開的卡撐高的：6 卡的標題與頁籤矮一點、7「難度」兩個字、8 開局的提醒
  const phoneStart = () => document.documentElement.classList.contains('touch-land') && VH() <= 560;   // 手機橫拿的矮螢幕（v0.13.11 起照畫面的高，直拿轉橫也算）
  const narrowStart = () => !phoneStart() && (VW() < 900 || VH() < 540);   // 窄的視窗（電腦上拉窄、直的平板）：一欄、可以捲
  const overflows = (pn) => pn.scrollHeight > pn.clientHeight + 1;
  function fitStart() {
    const st = $('start'), pn = st.querySelector('.panel.title'), html = document.documentElement, mk = st.querySelector('.title-head .mark');
    st.classList.remove(...FIT_STEPS, ...DFIT_STEPS, ...DFIT_LEFT, ...DFIT_CARD, 'dstack');
    if (mk) { mk.style.height = ''; mk.style.display = ''; }
    if (pn) pn.style.removeProperty('--r5');
    const phone = phoneStart(), narrow = narrowStart();
    html.classList.toggle('st-phone', phone); html.classList.toggle('st-narrow', narrow);
    syncCard();
    if (!pn || !pn.getClientRects().length) return;
    if (phone || narrow) {
      st.style.setProperty('--stz', 1);
      if (!phone) return;
      // 手機：標誌照左欄剩下的寬縮（標題、寫意印以外的地方，最高 56 點）；窄到不足 30 點高就收起，不換到下一行
      const head = st.querySelector('.title-head'), tt = st.querySelector('.title-text');
      if (mk && head && tt) {
        const ts = getComputedStyle(tt), used = tt.offsetWidth + (parseFloat(ts.marginRight) || 0) + 10;
        const h = Math.floor(Math.min(56, (head.clientWidth - used) * 514 / 760));
        if (h < 30) mk.style.display = 'none'; else if (h < 56) mk.style.height = h + 'px';
      }
      // v0.14.2 難度說明那一欄太窄就改排：頁籤排成一兩列在上面、說明換到底下用卡的全寬（越南文的「Lô hỏa thuần thanh」把頁籤那一欄
      // 撐到 155 點，iPhone SE 第一代的說明只剩 89 點、一行三四個字）。照並排時那一欄多寬判斷，只看畫面與文字、不看選了哪個難度：換難度時頁籤不跳
      if ($('diff-desc').clientWidth < (PHONE_STACK[EN.lang] || PHONE_STACK.all)) st.classList.add('dstack');
      // 一層一層收。v0.14.2 起分兩邊：卡壓到最下一行（文字、聲音）就收卡；左欄把最下一行擠出面板就收左欄（收卡幫不了左欄、收左欄幫不了卡）。
      // 以前只看面板捲不捲：卡壓到最下一行時面板不捲、量不到，左欄撐高時又先收了卡上的開局提醒
      const card = $('st-card'), foot = st.querySelector('.footrow');
      const bottom = () => bcr(pn).top + pn.clientTop + pn.clientHeight - (parseFloat(getComputedStyle(pn).paddingBottom) || 0);
      const cardOver = () => bcr(card).bottom > bcr(foot).top + 1, leftOver = () => overflows(pn) && bcr(foot).bottom + pn.scrollTop > bottom() + 1;   // 面板捲過了也照捲之前量
      if (cardOver() || leftOver()) st.classList.add('fit10');   // 先把最下一行排緊（iPhone 13 mini 的英文差 10 點就排成兩排）
      for (let c = 0, l = 0; ; ) {
        if (cardOver() && c < FIT_CARD.length) st.classList.add(FIT_CARD[c++]);
        else if (leftOver() && l < FIT_LEFT.length) st.classList.add(FIT_LEFT[l++]);
        else break;
      }
      // 都收了卡還壓到最下一行（320 點高的手機）：撐高卡底下那一列，讓卡把最下一行推下去。面板要捲，但最下一行不再蓋住落筆
      if (cardOver()) {
        const rows = getComputedStyle(pn).gridTemplateRows.split(' ').map(parseFloat);
        pn.style.setProperty('--r5', Math.ceil((rows[4] || 0) + bcr(card).bottom - bcr(foot).top + 4) + 'px');
        st.classList.add('fitpush');
      }
      return;
    }
    let z = U.clamp(Math.min(VH() / 1080, VW() / 1920), 0.8, 1.8);
    st.style.setProperty('--stz', z);
    const kmin = 13 / 17;
    // 量了再縮：捲得動的高 ÷ 看得到的高（兩個都是縮放前的設計點數），一次算到位，再量一次補零頭
    for (let i = 0; i < 3 && overflows(pn) && z > kmin; i++) {
      z = Math.max(kmin, z * pn.clientHeight / pn.scrollHeight - 0.002);
      st.style.setProperty('--stz', z);
    }
    for (const c of DFIT_STEPS) { if (!overflows(pn)) break; st.classList.add(c); }
    // v0.14.1 還裝不下：卡攤開而且卡底比選單底低，是卡撐高的，收卡；不然收左欄（收左欄幫不了卡、收卡幫不了左欄）。那一邊收完了才收另一邊
    const card = $('st-card'), menu = st.querySelector('.st-menu');
    for (let l = 0, c = 0; overflows(pn) && (l < DFIT_LEFT.length || c < DFIT_CARD.length); ) {
      const cardTall = card.classList.contains('open') && bcr(card).bottom > bcr(menu).bottom + 1;
      if (c < DFIT_CARD.length && (cardTall || l >= DFIT_LEFT.length)) st.classList.add(DFIT_CARD[c++]);
      else st.classList.add(DFIT_LEFT[l++]);
    }
  }
  // 成就（v0.10 使用者：收成一顆鈕，點開才是清單）：起始頁只有「成就 n／15」，清單在 #achpanel。
  // 每一條一方小印（四個字照印章讀法右起直下，得了是朱印、沒得是虛線框）、怎麼得、什麼時候在哪個難度得的
  function renderAchRow() {
    const got = Game.achs(), N = R.ACH_ORDER.length, n = R.ACH_ORDER.filter(k => got[k]).length;
    $('ach-n').textContent = n + '／' + N;
    $('ach-count').textContent = T('得了 ' + n + '／' + N, n + ' of ' + N + ' earned', n + '／' + N + ' 獲得', 'Đã đạt ' + n + '/' + N);
    const day = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const box = $('achrow');
    box.innerHTML = R.ACH_ORDER.map(k => {
      const a = R.ACH[k], g = got[k];
      const meta = g ? T('得於 ', 'Earned ', '獲得 ', 'Đạt lúc ') + (g.t > 1e11 ? day(g.t) : '') + (g.diff && R.DIFF[g.diff] ? ' · ' + diffName(g.diff) : '') : T('還沒得', 'Not yet', 'まだ', 'Chưa đạt');
      return '<div class="ach' + (g ? ' on' : '') + '"><span class="aseal">' + k.split('').map(c => '<span>' + c + '</span>').join('') + '</span><div class="abody">' +
        '<b>' + T(k, a.en, a.ja, a.vi) + '</b><p>' + T(a.desc, a.descEn, a.descJa, a.descVi) + '</p><small>' + meta + '</small></div></div>';
    }).join('');
    box.toggleAttribute('data-noconv', EN.on);
  }

  // ---------- 難度（v0.10，使用者定：像《墨畫蒼生》一樣隨時可換，開局與換之前都提醒；全程爐火純青另有成就） ----------
  const achName = (n) => EN.vi ? '“' + R.ACH[n].vi + '”' : EN.on && !EN.ja ? '“' + R.ACH[n].en + '”' : '「' + T(n, R.ACH[n].en, R.ACH[n].ja) + '」';
  // 起始頁：照選著的難度說一句（開局的提醒）
  // v0.13.8：「暫停時可以換」包在 .hint-more 裡，手機橫拿的起始頁收起來（暫停面板自己會講）
  function startDiffHint(k) {
    const top = achName('入木三分'), mid = achName('登堂入室'), M = (s) => '<span class="hint-more">' + s + '</span>';
    if (k === 'hard') return T('全程爐火純青寫完一卷，得' + top + '，也得' + mid + '。' + M('難度在暫停時可以換，換了就不算全程。'),
      'Finish a whole scroll on Mastery and you earn ' + top + ', and ' + mid + ' with it.' + M(' You can change the difficulty while paused, but then it is no longer the whole scroll.'),
      '巻を通して達人で書き終えると' + top + '、あわせて' + mid + '。' + M('難易度は一時停止で変えられるが、変えると「通して」ではなくなる。'), 'Viết trọn một quyển ở mức Lô hỏa thuần thanh sẽ đạt ' + top + ', kèm luôn ' + mid + '.' + M(' Có thể đổi độ khó khi tạm dừng, nhưng đổi rồi thì không còn là “trọn quyển”.'));
    if (k === 'normal') return T('只在通透與爐火純青之間換著寫完一卷，得' + mid + '；全程爐火純青，另得' + top + '。' + M('難度在暫停時可以換。'),
      'Finish a scroll switching only between Advanced and Mastery and you earn ' + mid + '; all of it on Mastery earns ' + top + ' too.' + M(' You can change the difficulty while paused.'),
      '上級と達人だけで一巻を書き終えると' + mid + '。通して達人なら' + top + 'も。' + M('難易度は一時停止で変えられる。'), 'Viết xong một quyển chỉ đổi qua lại giữa Thông thấu và Lô hỏa thuần thanh sẽ đạt ' + mid + '; trọn quyển ở Lô hỏa thuần thanh thì đạt thêm ' + top + '.' + M(' Có thể đổi độ khó khi tạm dừng.'));
    return T(M('難度在暫停時可以換。') + '只用通透、爐火純青寫完一卷，得' + mid + '；全程爐火純青，另得' + top + '。',
      M('You can change the difficulty while paused. ') + 'Finish a scroll using only Advanced and Mastery to earn ' + mid + '; all of it on Mastery earns ' + top + ' too.',
      M('難易度は一時停止で変えられる。') + '上級と達人だけで一巻を書き終えると' + mid + '、通して達人なら' + top + 'も。', M('Có thể đổi độ khó khi tạm dừng. ') + 'Viết xong một quyển chỉ dùng Thông thấu và Lô hỏa thuần thanh sẽ đạt ' + mid + '; trọn quyển ở Lô hỏa thuần thanh thì đạt thêm ' + top + '.');
  }
  // 暫停面板（v0.10.1 使用者定：不在一關打到一半時換）：一排四鈕，點別的難度出兩條路——「下一關起換」（這一關照舊打完）、
  // 「現在換，重打這一關」；序章與一章寫完等升維時直接換。點回原本的難度＝取消排定的。會丟掉「全程」的那一下紅字說清楚
  const dN = (k) => T(R.DIFF[k].name, R.DIFF[k].en, R.DIFF[k].ja, R.DIFF[k].vi);
  function renderPauseDiff() {
    const r = game.run, box = $('pause-diff'), hint = $('pause-diff-hint'), pick = $('pause-diff-pick'); if (!r) return;
    box.innerHTML = '';   // v0.13.12 列名在左邊那一欄（.plab）
    for (const k of ['story', 'easy', 'normal', 'hard']) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.pdiff = k;
      b.className = 'ghost' + (k === r.diff ? ' on' : '') + (k === r.diffNext ? ' next' : '') + (ui.diffPick === k ? ' arm' : '');
      b.textContent = dN(k) + (k === r.diffNext ? T(' · 下一關', ' · next level', ' · 次の面', ' · màn sau') : '');
      b.toggleAttribute('data-noconv', EN.on);
      b.addEventListener('click', () => pauseDiff(k)); box.appendChild(b);
    }
    const k = ui.diffPick;
    pick.innerHTML = '';
    if (k) {
      const add = (id, label, cls, f) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = cls; b.textContent = label; b.toggleAttribute('data-noconv', EN.on); b.addEventListener('click', f); pick.appendChild(b); };
      if (game.diffNow()) add('pdiff-now', T('換成' + R.DIFF[k].name, 'Switch to ' + R.DIFF[k].en, R.DIFF[k].ja + 'に変える', 'Đổi sang ' + R.DIFF[k].vi), '', () => pauseDiffGo(k, 'now'));
      else {
        add('pdiff-next', T('下一關起換成' + R.DIFF[k].name, 'Switch to ' + R.DIFF[k].en + ' from the next level', '次の面から' + R.DIFF[k].ja + 'に', 'Đổi sang ' + R.DIFF[k].vi + ' từ màn sau'), '', () => pauseDiffGo(k, 'next'));
        add('pdiff-restart', T('現在換，重打這一關', 'Switch now and replay this level', '今すぐ変えて、この面をやり直す', 'Đổi ngay, chơi lại màn này'), 'ghost', () => pauseDiffGo(k, 'restart'));
      }
      add('pdiff-cancel', T('不換', 'Keep', '変えない', 'Giữ nguyên'), 'ghost', () => { ui.diffPick = null; renderPauseDiff(); });
    }
    pick.classList.toggle('hidden', !k);
    hint.innerHTML = pauseDiffHint(r, k); hint.toggleAttribute('data-noconv', EN.on);
    const pn = $('pnav-diff'); pn.textContent = dN(r.diff) + (r.diffNext && r.diffNext !== r.diff ? ' → ' + dN(r.diffNext) : ''); pn.toggleAttribute('data-noconv', EN.on);   // 左欄「難度」後面寫現在是哪一級（排定了下一關換就寫箭頭）
    hint.classList.toggle('warn', !!(k && lostBy(r, k).length));   // 紅的只有 .lose 那一句（會丟掉的成就），選項的說明照常
  }
  // 換成 k 會丟掉哪幾個（無敵格、跳關開的局本來就不算）
  function lostBy(r, k) {
    if (r.god || r.skip) return [];
    const out = [];
    if (r.hardOnly && k !== 'hard') out.push('入木三分');
    if (r.noEasy && (k === 'story' || k === 'easy')) out.push('登堂入室');
    return out;
  }
  function pauseDiffHint(r, k) {
    if (k) {
      const lost = lostBy(r, k), cur = dN(r.diff);
      const how = game.diffNow() ? T('現在就換成' + R.DIFF[k].name + '。', 'Switches to ' + R.DIFF[k].en + ' right away.', 'すぐに' + R.DIFF[k].ja + 'に変わる。', 'Đổi ngay sang ' + R.DIFF[k].vi + '.')
        : T('「下一關起」：這一關照' + cur + '打完，下一關開頭換成' + R.DIFF[k].name + '。「重打這一關」：現在換，這一關從頭打（命、墨、字回到這一關開頭的樣子）。',
          '“From the next level”: finish this level on ' + cur + '; ' + R.DIFF[k].en + ' starts with the next one. “Replay”: switch now and play this level again from its start (HP, ink and characters as they were then).',
          '「次の面から」：この面は' + cur + 'のまま、次の面の始めから' + R.DIFF[k].ja + '。「やり直す」：今すぐ変えて、この面を最初から（HP・墨・字はこの面の始めに戻る）。', '«Từ màn sau»: màn này chơi tiếp ở mức ' + cur + ', đầu màn sau mới đổi sang ' + R.DIFF[k].vi + '. «Chơi lại»: đổi ngay, màn này chơi lại từ đầu (máu, mực, chữ trở về như lúc đầu màn).');
      if (!lost.length) return how;
      return how + ' <span class="lose">' + T('換了，這一卷寫完就不得' + lost.map(achName).join('、') + '了（要' + (lost[0] === '入木三分' ? '全程爐火純青' : '沒用過故事與入門') + '才算）。',
        'Once it changes, finishing this scroll no longer earns ' + lost.map(achName).join(' or ') + ' (' + (lost[0] === '入木三分' ? 'it takes Mastery all the way' : 'it takes never using Story or Beginner') + ').',
        '変えると、この巻を書き終えても' + lost.map(achName).join('・') + 'はもう得られない（' + (lost[0] === '入木三分' ? '通して達人' : '物語と入門を使わない') + 'ことが条件）。', 'Đổi rồi thì viết xong quyển này cũng không còn đạt ' + lost.map(achName).join(' hay ') + ' nữa (' + (lost[0] === '入木三分' ? 'cần trọn quyển ở Lô hỏa thuần thanh' : 'cần không dùng Truyện và Nhập môn') + ').') + '</span>';
    }
    const note = T('換難度只換數值（敵的命與傷、數目、快慢、招字回得多快），不會在一關打到一半時生效：下一關起換，或重打這一關。',
      'Difficulty only changes the numbers (enemy HP and damage, how many, how fast, how quickly characters recharge), and never halfway through a level: either from the next level, or by replaying this one.',
      '難易度で変わるのは数値だけ（敵の HP と攻撃、数、速さ、技字の回復）。面の途中では変わらない：次の面からか、この面をやり直すか。', 'Độ khó chỉ đổi các con số (máu và sát thương của địch, số lượng, tốc độ, chữ chiêu hồi nhanh hay chậm), và không bao giờ đổi giữa chừng một màn: hoặc từ màn sau, hoặc chơi lại màn này.');
    const pend = r.diffNext ? T('已排定：下一關起換成' + R.DIFF[r.diffNext].name + '（點' + R.DIFF[r.diff].name + '取消）。', 'Scheduled: ' + R.DIFF[r.diffNext].en + ' from the next level (click ' + R.DIFF[r.diff].en + ' to cancel).', '予定：次の面から' + R.DIFF[r.diffNext].ja + '（' + R.DIFF[r.diff].ja + 'を押すと取り消し）。', 'Đã hẹn: từ màn sau đổi sang ' + R.DIFF[r.diffNext].vi + ' (nhấn ' + R.DIFF[r.diff].vi + ' để hủy).') + ' ' : '';
    if (r.god) return pend + T('無敵格：不算成就。', 'God slot: no achievements.', '無敵の枠：実績はつかない。', 'Ô bất tử: không tính thành tựu.') + ' ' + note;
    if (r.skip) return pend + T('這一局是跳關開的，寫完不算全程。', 'This run skipped ahead, so finishing it does not count as the whole scroll.', 'この局は途中から始めたので、通しには数えない。', 'Lượt chơi này bắt đầu giữa chừng, viết xong không tính là trọn quyển.') + ' ' + note;
    if (r.hardOnly) return pend + T('這一卷到現在都是爐火純青：寫完得' + achName('入木三分') + '與' + achName('登堂入室') + '。', 'This scroll has been on Mastery all the way: finish it for ' + achName('入木三分') + ' and ' + achName('登堂入室') + '.', 'この巻はここまでずっと達人：書き終えれば' + achName('入木三分') + 'と' + achName('登堂入室') + '。', 'Quyển này tới giờ toàn ở mức Lô hỏa thuần thanh: viết xong sẽ đạt ' + achName('入木三分') + ' và ' + achName('登堂入室') + '.') + ' ' + note;
    if (r.noEasy) return pend + T('這一卷沒用過故事與入門：寫完得' + achName('登堂入室') + '。', 'This scroll has never used Story or Beginner: finish it for ' + achName('登堂入室') + '.', 'この巻は故事も入門も使っていない：書き終えれば' + achName('登堂入室') + '。', 'Quyển này chưa từng dùng Truyện hay Nhập môn: viết xong sẽ đạt ' + achName('登堂入室') + '.') + ' ' + note;
    return pend + note;
  }
  function pauseDiff(k) {
    const r = game.run; if (!r) return;
    if (k === r.diff) { ui.diffPick = null; if (r.diffNext) game.setDiff(k); renderPauseDiff(); return; }   // 點回原本的：取消排定的
    ui.diffPick = ui.diffPick === k ? null : k; renderPauseDiff();
  }
  function pauseDiffGo(k, how) {
    ui.diffPick = null;
    if (how === 'restart') {   // 現在換、重打這一關：收起暫停，讀回這一關的開頭
      setPause(false); closePanel();
      game.setDiff(k, 'restart');
      ui.bufSig = ''; ui.lastSig = ''; ui.barSig = ''; ui.statSig = ''; renderBrush(); renderCopybook();
      toast(T('重打這一關 · ' + R.DIFF[k].name, 'Replaying this level · ' + R.DIFF[k].en, 'この面をやり直す · ' + R.DIFF[k].ja, 'Chơi lại màn này · ' + R.DIFF[k].vi), 'gold');
      return;
    }
    game.setDiff(k, how); ui.statSig = ''; renderPauseDiff();
  }
  function goHome() {
    setPause(false); closePanel();
    if (game.state === 'play' && !game.drill) { game.clearNow(); if (game.state === 'play') game.saveRun(game.homeSave()); }   // 起始頁的三維教程是練習，回主頁不存（v0.13.14）；寫完了、還在停那一息蓋印：照寫完存（v0.13.26）
    game.endDrill();
    game.state = 'start'; game.tutor = null; ui.card = null;
    ['hud', 'dead', 'win', 'reward', 'demoend', 'dimcard', 'prologue', 'aim'].forEach(id => show(id, false)); slipDrop(); $('slips').innerHTML = ''; $('lore').innerHTML = ''; tagClear(); holdLogo(); show('start', true);
    renderStart(); MARK.play();   // 回到主頁，標誌再寫一次（標題等它起筆一起砸）
  }
  // opts：{ prologue: 從序章開始, tutorial: 一維教程, dim: 直接從第幾章開始（四維樣板鈕） }
  function begin(cont, opts) {
    SFX.init(); game.endDrill();
    if (cont && !contOk(game.slot) && Game.savedRun(game.slot)) return;   // 試玩：完整版走得更遠的存檔接不上（v0.13.6）
    ['start', 'dead', 'win', 'demoend', 'dimcard'].forEach(id => show(id, false)); show('hud', true);
    ui.cardSeen = {}; ui.lessonSeen = {}; ui.lessonDue = false; if (ui.panel) show(ui.panel, false); ui.panel = null;   // v0.13.12 匯入後直接續卷：底下的存檔那一面也要收
    ui.statForm = null;   // v0.14.14 狀態框的難度那一段寫哪一種：新的一局、續卷都從頭量
    if (!cont) ui.newMark = null;   // v0.14.11 新的一局：上一局字表鈕上的「新」不帶過來（續卷照舊：這一關還沒點開就還亮著）
    if (cont) { if (!game.continueRun(game.slot)) game.newRun(game.diff); }
    else game.newRun(game.diff, opts || {});
    const jump = !Game.demo();   // 試玩不認跳關（網址 ?dim= ?page= ?learn=、四維樣板鈕）
    if (jump && params.get('learn') === 'all') game.run.learned = Object.keys(R.CHARS);
    // 直接從某一章開始：網址 ?dim= 不跳說明卡（測試用），四維樣板鈕要跳
    const dim = jump ? (opts && opts.dim) || parseInt(params.get('dim'), 10) : 0, pg = jump ? parseInt(params.get('page'), 10) : 0;
    if (!cont && (dim >= 2 || pg > 0 || (jump && params.get('learn') === 'all'))) game.run.skip = true;   // 跳關開的局寫完不算「全程」（入木三分、登堂入室）
    if (!cont && dim >= 1 && dim <= 4) { game.tutor = null; ui.cardSeen[dim] = opts && opts.dim ? false : params.get('card') !== '1'; game.enterDim(dim, { page: pg > 0 ? pg : 0, tutorial: false }); }
    ui.bufSig = ''; ui.lastSig = ''; ui.barSig = ''; ui.proSig = ''; buildStrokebar(); renderBrush(); renderCopybook();
  }

  // v0.13.14 起始頁的「三維教程」（使用者：「四維目前玩法和三維接近，玩家通過二維達到三維之後，系統應該保留無限次回訪三維教程功能」）：
  // 不動存檔格，在記憶體裡開一局，直接進三維第一個胞走第三章的教程；章卡、關卡說明、筆順教程都不跳；走完或跳過回主頁（game.js 的 drill3()）
  function drill3() {
    if (Game.demo() || !Game.drillOk()) return;
    SFX.init();
    ['start', 'dead', 'win', 'demoend', 'dimcard'].forEach(id => show(id, false)); show('hud', true);
    ui.cardSeen = { 3: true, 'L3.0': true }; ui.lessonSeen = {}; if (ui.panel) show(ui.panel, false); ui.panel = null;
    game.drill3(); ui.lessonDue = false;
    ui.bufSig = ''; ui.lastSig = ''; ui.barSig = ''; ui.proSig = ''; buildStrokebar(); renderBrush(); renderCopybook();
  }
  // v0.13.15 起始頁的「四維教程」：同一個做法，直接進四維（入）走第四章的教程
  function drill4() {
    if (Game.demo() || !Game.drill4Ok()) return;
    SFX.init();
    ['start', 'dead', 'win', 'demoend', 'dimcard'].forEach(id => show(id, false)); show('hud', true);
    ui.cardSeen = { 4: true, 'L4.0': true }; ui.lessonSeen = {}; if (ui.panel) show(ui.panel, false); ui.panel = null;
    game.drill4(); ui.lessonDue = false;
    ui.bufSig = ''; ui.lastSig = ''; ui.barSig = ''; ui.proSig = ''; buildStrokebar(); renderBrush(); renderCopybook();
  }
  game.on('drillEnd', () => setTimeout(() => { if (game.drill) goHome(); }, 0));   // 走完、跳過：回主頁（等 tutor.js 這一輪做完）

  // ---------- 十筆列 ----------
  function buildStrokebar() {
    const box = $('strokebar'); if (box.children.length) return;
    for (const code of R.STROKE_ALL) {   // v0.11：後面三鍵 I O P 只在十三筆開的時候顯示（syncStrokebar）
      const s = R.STROKES[code], b = document.createElement('button');
      b.className = 'sk' + (s.extra ? ' x hidden' : ''); b.dataset.code = code; b.type = 'button';
      b.innerHTML = '<span class="k">' + s.key + '</span>' + strokeSvg(code) + '<span class="n"></span>';
      // 觸控（v0.13）：手指一碰就寫（pointerdown），不等放開；跟在後面的那一下 click 不再寫第二次。滑鼠照舊是 click
      b.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'mouse') return; ev.preventDefault(); b.dataset.td = Date.now(); SFX.init(); game.stroke(code); });
      b.addEventListener('click', (ev) => { ev.preventDefault(); b.blur(); if (Date.now() - (+b.dataset.td || 0) < 1000) return; SFX.init(); game.stroke(code); });
      box.appendChild(b);
    }
    labelStrokebar();
  }
  // 十筆列的筆名：中文是「橫」，英文版是短名（horiz.、L-fall……）
  function labelStrokebar() {
    for (const b of $('strokebar').children) { const s = R.STROKES[b.dataset.code], n = b.querySelector('.n'); n.textContent = T(s.name, s.short, s.shortJa, s.shortVi).replace(/\.(?=\S)/g, '.\u200b'); n.toggleAttribute('data-noconv', EN.on); }   // v0.13.8：縮寫的點後面可以折行（ng.gập 在 13 點放不下一行）
    ui.barSig = '';
  }
  // 鎖（一維只開 1–5）、下一筆提示（一維與教程）、剛寫的那一筆閃一下。
  // 序章與教程是引導：只亮該按的那一鍵，其餘九鍵黯淡（guide），一步一步帶著寫
  // 該寫的那一筆：教程、序章、一維面前那個字、十三筆的教學寫「元」。筆列只亮它；觸控板寫字（v0.14）認不準時偏向它
  function nextStroke() {
    if (game.tutor && game.tutor.wait && game.tutor.wait.indexOf('stroke:') === 0) return game.tutor.wait.slice(7);
    if (game.dim === 0 && game.pro && PROLOGUE.step(game) && !game.pro.ok) { const st = PROLOGUE.step(game); return st.wait === 'key' ? st.code : st.wait === 'write' ? R.SEQ[st.ch][game.pro.k] : null; }
    if (game.dim === 1 && game.line && game.line.target) return game.line.target.seq[game.line.k] || null;
    if (game.tutor && game.tutor.wait === 'zheng' && game.dim >= 3 && game.tutor.step.vis && game.tutor.step.vis.ch) return R.SEQ[game.tutor.step.vis.ch][game.buf.length] || null;   // 十三筆的教學：寫「元」也只亮下一鍵
    return null;
  }
  function syncStrokebar() {
    const next = nextStroke();
    const guide = !!next && game.state === 'play' && (game.dim === 0 || !!game.tutor);
    const xon = game.extraOn();
    const sig = game.dim + '|' + next + '|' + game.state + '|' + guide + '|' + (game.pro ? game.pro.i + '.' + game.pro.k : '') + '|' + xon;
    if (sig === ui.barSig) return; ui.barSig = sig;
    $('strokebar').classList.toggle('guide', guide);
    $('strokebar').classList.toggle('x13', xon);
    for (const b of $('strokebar').children) {
      const c = b.dataset.code;
      if (R.STROKES[c].extra) b.classList.toggle('hidden', !xon);
      b.classList.toggle('lock', !game.strokeOpen(c));
      b.classList.toggle('next', c === next);
      const s = R.STROKES[c];
      b.title = T('鍵 ' + s.key + '：' + s.name + (game.strokeOpen(c) ? ' · ' + s.trait : ' · 到第二章才開'), 'Key ' + s.key + ': ' + s.en + ' (' + s.name + ', ' + s.pinyin + ')' + (game.strokeOpen(c) ? ' · ' + s.traitEn : ' · opens in chapter 2'), 'キー ' + s.key + '：' + s.ja + '（' + s.name + '）' + (game.strokeOpen(c) ? ' · ' + s.traitJa : ' · 第二章で開く'), 'Phím ' + s.key + ': nét ' + s.vi + ' (' + s.name + ')' + (game.strokeOpen(c) ? ' · ' + s.traitVi : ' · mở ở chương 2'));
    }
  }
  function flashKey(code, cls) {
    const b = $('strokebar').querySelector('[data-code="' + code + '"]'); if (!b) return;
    b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls);
    setTimeout(() => b.classList.remove(cls), 300);
  }

  // 橫幅（章名與一句話）。v0.14.5 墊一張紙籤、標題拆兩行：kick 是小字那一行（卷與章、轉場的名字），title 是這一關的名字。
  // 標題擠成一行，太長就縮字（「超正方體 · 第二胞 · 震 · 雷」原本會折成兩行壓到畫面）；縮到底還放不下才折成兩行
  // （v0.14.4 以前只縮不折：手機上英文第四章的標題縮到 24 點還有 1204 點寬，兩頭都跑出畫面）。擺在哪見 placeBanner()
  // 先藏著量（.settle：看不見、淡入停在頭上），等介面與人停了才出來，淡入淡出與亮多久照舊從出來那一刻算（bannerGo）
  // sh：轉場的橫幅帶著那一次轉場（game.shift），亮到轉場結束（v0.14.6）；開場的不帶，照舊 1.6 息
  function showBanner(title, lore, kick, sh) {
    const b = $('banner'), k = $('banner-kick');
    k.textContent = kick || ''; k.classList.toggle('hidden', !kick);
    $('banner-title').textContent = title; $('banner-lore').textContent = lore;
    for (const a of b.getAnimations()) a.cancel();
    b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden'); b.classList.add('settle');
    b.classList.remove('tight1', 'tight2', 'tight3', 'fold');
    for (const a of $('banner-lore').getAnimations()) a.cancel();   // v0.14.7 上一個轉場的橫幅收起的說明，放回來
    ui.banFit = ''; ui.banSig = ''; ui.banT0 = performance.now(); ui.banCalm = 0; ui.banShift = sh || null; ui.banTight = 0; ui.banAnim = null; ui.banOut = 0; ui.banFold = false;
    ui.banLore = null; ui.loreDue = null; ui.loreHold = 0; ui.loreCalm = 0;   // v0.14.8 換了下一個橫幅（下一關、轉場）：上一關還沒說出來的說明紙籤就不說了
    for (const d of $('lore').children) if (!d._gone) { d._gone = true; d.classList.add('out'); setTimeout(() => d.remove(), 600); }   // 還亮著的也收掉（轉場裡不在玩、不算時間，原本會一直亮到下一關）
    unplaceBanner(); placeBanner();
  }
  // v0.14.6 淡入淡出（原本是 CSS 的 1.6 息動畫，轉場要 1.8–7.0 息，大半的轉場裡橫幅早就淡掉了）：淡入 0.24 息、淡出 0.32 息，中間亮著。
  // 開場的一共 1.6 息，跟原本一樣；轉場的從出來那一刻亮到轉場走完，淡出剛好在轉場的最後 0.32 息。
  // 轉場照遊戲的時間走（每幀最多算 0.05 息：手機掉幀時轉場比牆上的鐘慢），所以轉場的橫幅每幀照 game.shift.t 對一次（syncBanner）
  const BAN_IN = 240, BAN_OUT = 320, BAN_PAGE = 1600;
  function bannerGo() {
    const b = $('banner'); b.classList.remove('settle');
    for (const a of b.getAnimations()) a.cancel();
    const sh = ui.banShift, live = !!sh && game.state === 'shift' && game.shift === sh;
    const D = live ? Math.max(BAN_IN + BAN_OUT + 160, (sh.T - sh.t) * 1000) : BAN_PAGE;
    const a = b.animate([{ opacity: 0, easing: 'ease' }, { opacity: 1, offset: BAN_IN / D, easing: 'ease' }, { opacity: 1, offset: 1 - BAN_OUT / D, easing: 'ease' }, { opacity: 0 }], { duration: D, fill: 'forwards' });
    ui.banAnim = a; ui.banOut = D - BAN_OUT; ui.banFrom = live ? sh.t : 0; if (!live) ui.banShift = null;
    if (!live && ui.banTight === 3 && ui.banLore && !ui.loreSeen[ui.banLore.key]) ui.loreDue = ui.banLore;   // v0.14.8 拿掉了說明：橫幅淡完收了改用小紙籤再說一次（loreSlip）
    a.finished.then(() => { if (ui.banAnim === a) b.classList.add('hidden'); }, () => {});   // 淡完就收（換了下一個橫幅的不管）
    // 藏著量的時候先出來的小紙籤（指著人的擺好就不再動）：被它蓋到的重擺一次，讓開它
    const bq = bannerBox(); if (bq) for (const d of [...$('slips').children]) { const q = rectOf(d); if (q && q.l < bq.r && q.r > bq.l && q.t < bq.b && q.b > bq.t) placeSlip(d); }
  }
  // 轉場的橫幅照轉場走了多久放（遊戲停著、掉幀時跟著慢）；轉場走完了、被加快淡掉（placeBanner）或被停住（冒煙測試量的時候）就不管
  function syncBanner() {
    const a = ui.banAnim, sh = ui.banShift;
    if (!a || !sh || game.state !== 'shift' || game.shift !== sh || a.playState !== 'running' || a.playbackRate !== 1) return;
    a.currentTime = Math.max(0, (sh.t - ui.banFrom) * 1000);
  }
  // v0.14.7 手機（觸控、畫面短邊不到 500 點；平板照舊，同主頁示範那一條）上，轉場的橫幅出來 1.6 息（跟開場的橫幅亮多久一樣）以後
  // 收起說明那一句、只留小字與大字，讓出底下的轉場（v0.14.6 亮到轉場結束以後，iPhone 13 上二維升三維只看得到正方體的底、三維升四維的「人」整段在橫幅後面）。
  // 照轉場走了多久算（同 syncBanner）；收起來 0.3 息（少動時一下就收）。收了也亮不到半息就淡的不收（一維換段、換胞這種兩息上下的轉場：收完馬上淡，白晃一下）。
  // 收的是高（連上面那 2 點的空），寬不變：橫幅照左上角擺，收了只是底邊往上，不左右跳。
  // 只有一種要挪：第一代 SE 這種 320 點高的手機，說明長的轉場（三維升四維、越南文的升維）出來時就找不到不壓介面的地方（高 221–302 點），
  // 收起以後擺在原處還壓著介面——收的那一刻就照收起以後的大小找好地方，一面收、一面滑過去（同 0.3 息）；之後不再重找（placeBanner），
  // 不然收的那 0.3 息每一幀大小都變、每一幀都重找，會連跳好幾下
  const BAN_FOLD = 1600, BAN_FOLD_HOLD = 500, BAN_FOLD_MS = 300;
  const banPhone = () => TOUCH.on && Math.min(VW(), VH()) < 500;
  function banRoom() { const cv = bcr($('world')), I = TOUCH.on ? render.inset : null; return { l: cv.left + (I ? I.l : 0) + 8, r: cv.left + (I ? render.w - I.r : VW()) - 8 }; }
  function foldBanner() {
    const b = $('banner'), sh = ui.banShift;
    if (ui.banFold || !sh || !ui.banAnim || game.state !== 'shift' || game.shift !== sh || b.classList.contains('settle') || !banPhone()) return;
    if (ui.banOut - BAN_FOLD < BAN_FOLD_HOLD || (sh.t - ui.banFrom) * 1000 < BAN_FOLD) return;
    ui.banFold = true;
    const lo = $('banner-lore'), mt = getComputedStyle(lo).marginTop, dur = MOTION.less() ? 0 : BAN_FOLD_MS;
    const q0 = bcr(b), hf = q0.height - lo.offsetHeight - (parseFloat(mt) || 0), G = BAN_GAP, hard = banHud();
    const qf = { l: q0.left - G, t: q0.top - G, r: q0.right + G, b: q0.top + hf + G };
    if (hard.some(o => overlap(qf, o) > 0)) {   // 收起以後擺在原處還壓著介面：找收起以後的地方（轉場的不躲人、不讓畫布上的小圖，同 placeBanner）
      const soft = BAN_SOFT.map(id => rectOf($(id))).filter(Boolean), to = banSearch(q0.width, hf, VH(), banRoom(), hard, null, null, soft);
      let hd = 0; for (const o of hard) hd += overlap({ l: q0.left, t: q0.top, r: q0.right, b: q0.top + hf }, o);
      if (to.hd < hd - 0.5) {
        const from = [b.style.left, b.style.top];
        b.style.left = Math.round(to.x) + 'px'; b.style.top = Math.round(to.top) + 'px';
        if (dur) b.animate([{ left: from[0], top: from[1] }, { left: b.style.left, top: b.style.top }], { duration: dur, easing: 'ease' });
      }
    }
    b.classList.add('fold');
    lo.animate([{ height: lo.offsetHeight + 'px', marginTop: mt, opacity: 1 }, { height: '0px', marginTop: '0px', opacity: 0 }], { duration: dur, easing: 'ease', fill: 'forwards' });
  }
  // 現在能寫字（在玩、沒暫停、沒開面板、沒在看四周、起始頁收著）：觸控板寫字的遊戲畫面（HAND 的 world.can）與 v0.14.8 的說明紙籤共用
  const canWrite = () => game.state === 'play' && !game.paused && !ui.panel && !ui.pauseOpen && !ui.look && !!game.p && $('start').classList.contains('hidden') && !XFER.isOpen();
  // v0.14.8 手機上開場的橫幅拿掉了說明（v0.14.7 第三級）：橫幅淡完收了、在玩了，改用一張小紙籤在人旁邊再說一次（使用者：「要的」）。
  // 一關一次（ui.loreSeen 只記在記憶體：同一次開著遊戲裡重來、續卷到同一關不再說）；橫幅收掉時這一關的教程開著就不說（一維第一段、三維坤、
  // 四維入第一次來，教程會教）；十三筆的教學不教這一關（哪一關都可能跳出來），等它教完再說；暫停、開著面板、看四周時等著；
  // 換了下一個橫幅（下一關、轉場）就不說了（showBanner）。
  // 擺在哪、多寬由 slipSpot 在整個畫面上試著挑，擺好就不動；人或敵走到它底下就淡下去（slipUnder），讓開了再濃回來。
  // 版面還在挪就先等（LORE_CALM 幀不動才擺）：第一陣出來時右上的狀態框多一行，觸控的版面重排，紙往下挪 44 點、人跟著挪 22 點——
  // 原本照挪之前擺，一百多毫秒後人就走進紙籤底下（Galaxy S9+ 三維）；擺好以後版面又挪了，照新的版面重擺（slipUnder，最多 LORE_MOVES 次）。
  // 跟別的字擠不下、或為了讓開別的字只好壓到要按的（第一代 SE 的三維四維：「這一關的新字」、塗的名籤、正上方「塗來了」佔住了人上面那一塊，
  // 底下又放不下）就先不出，等別的字散了再出（擋路的字變了才再試，最多等 LORE_HOLD）；別的字都散了還是擠
  // （版面本來就擠）就照最好的擺。可是最好的地方還壓到要按的、或紙籤有 LORE_CROWD（三成）以上壓在介面上，就不出了（第一代 SE 英文、越南文的四維：
  // 狀態框、命墨維、俯視圖、w 尺佔了紙籤五六成，還削到右上那排鈕或筆盤的邊）——蓋在介面上面的話，狀態框、命墨維被蓋住好幾息；擺到介面底下的話，
  // 字被介面蓋掉一半，都讀不了。狀態框、命墨維、字帖、小圖這些一直在的介面照舊排在它底下（說明紙籤亮幾息就收，它們收了照樣看得到）
  const LORE_CALM = 6, LORE_MOVES = 3, LORE_HOLD = 8000, LORE_CROWD = 0.3;
  const loreBad = (hard, crowd) => hard > 0 || crowd >= LORE_CROWD;
  const LORE_SIG = ['strokebar', 'tleft', 'tdash', '#topright .hudbtns', 'bossbar', 'copybook', 'world'];
  function loreSig() {   // 版面的樣子：紙那一塊、角上的小圖、要讓開的介面（狀態框不算：敵少一個字就寬窄一點，紙挪了 render.inset 會變；v0.14.13 紙多大另記，紙那一塊不變、紙也可能變大）
    const I = render.inset, M = render.mini; let s = (I ? [I.t, I.b, I.l, I.r, (I.T || 0) * R.H].map(Math.round).join(',') : '-') + '/' + (M ? [M.x, M.y, M.w, M.h].concat(render.miniPos || []).map(Math.round).join(',') : '-');   // v0.14.12 加上小圖這一幀擺在哪（紙的左上角那一種照它上面的介面擺，狀態框寬窄會挪動它）
    for (const sel of LORE_SIG) { const b = rectOf(sel[0] === '#' ? document.querySelector(sel) : $(sel)); s += '/' + (b ? [b.l, b.t, b.r, b.b].map(Math.round).join(',') : '-'); }
    return s;
  }
  // 畫面上現在有哪些別的字（紙籤、名籤與題字、正上方的提示）；沒有就是空字串
  const loreBusy = () => [...$('slips').children].filter(d => !d.classList.contains('out')).map(d => d.dataset.tip || '-').join(',') + (tagList.some(t => t.shown) ? '|' + tagList.filter(t => t.shown).map(t => t.kind).join(',') : '') + ($('toasts').children.length ? '|t' + $('toasts').children.length : '');
  function loreSlip() {
    const L = ui.loreDue; if (!L || !$('banner').classList.contains('hidden')) return;
    if (game.tutor) { if (game.tutor.kind !== 'x13') ui.loreDue = null; return; }
    if (!canWrite() || [...$('slips').children].some(d => d._wait)) return;   // 等著橫幅淡掉的紙籤（「這一關的新字」）這一幀才擺：先讓它擺好，說明紙籤再讓開它
    const sig = loreSig(); if (sig !== ui.loreSig) { ui.loreSig = sig; ui.loreCalm = 0; return; }
    if (++ui.loreCalm < LORE_CALM) return;
    const now = performance.now(), late = ui.loreHold && now - ui.loreHold >= LORE_HOLD, key = loreBusy();
    if (ui.loreHold && !late && key && key === ui.loreKey) return;   // 等著：擋路的字還是那幾條（變了才再試，試一次要在整個畫面上找一遍）
    ui.loreKey = key;
    const d = slip(L.text, 'you', 'lore', { spot: true }), bad = !!d && loreBad(d._hard, d._crowd);
    if (d && key && !late && (d._lap > 0 || bad)) { d.remove(); ui.loreHold = ui.loreHold || now; return; }   // 擠不下：這一幀擺出來量了就收回去，等別的字散了再擺
    if (bad) { d.remove(); ui.loreSkip = L.key; } else if (d) d._key = L.key;   // 別的字散了還是放不下（第一代 SE 英文、越南文的四維）：這一關不說了，同 v0.14.7
    ui.loreDue = null; ui.loreHold = 0; ui.loreSeen[L.key] = true;
  }
  // v0.14.5 橫幅擺在哪：照紙那一塊（觸控時是搖桿與筆盤中間那一塊）置中，從頂上往下找第一個不壓到介面、也不蓋住人的地方。
  // 介面（BAN_HUD）是命墨維、筆列、右上那一欄（關名與鈕）、塗的命條、教程框、序章面板、按鍵說明、印、筆跡欄與字帖、觸控的搖桿與筆盤；
  // 壓到介面最不行，其次是人，再其次是成就卡、看看四周的列、畫布上角的小圖（成就卡疊在橫幅上面、一下就收）；小紙籤與正上方的提示讓開橫幅，不算。
  // 正中放不下就往旁邊挪（越正中越好、越上面越好）。畫面、語言、介面、人在畫面上的位置變了才重量（hud() 每幀比一次）；出來以後擺好的地方
  // 還沒壓到介面與人就不動（不追著好位置跳），人走進來、介面長過來才挪開
  // 右上那一欄分開量狀態框與那排鈕：手機上狀態框排到鈕底下時，整欄的外框把鈕底下、狀態框左邊那一塊空的也框進去，橫幅就上不去了
  const BAN_HUD = ['bars', 'strokebar', 'status', 'bossbar', 'coach', 'prologue', 'keys', 'seal', 'brush', 'copybook', 'tleft', 'tdash'], BAN_SOFT = ['achpop', 'lookbar'];
  const banHud = () => BAN_HUD.map(id => rectOf($(id))).concat(rectOf(document.querySelector('#topright .hudbtns'))).filter(Boolean);
  const BAN_GAP = 11;   // 橫幅外圈 3 點的絹，再空 8 點
  // 開場頭幾幀介面還在挪（右上的狀態框換字、筆列讓位、三維四維的鏡頭往身後收，人在畫面上要走八十點）：照當下擺，出來以後還得跳一兩下。
  // 所以先藏著量，介面與人連著 BAN_CALM 幀沒挪（開打的關要等人畫出來）才出來，最多等 BAN_SETTLE 毫秒
  const BAN_CALM = 3, BAN_SETTLE = 600;
  function bannerOn() {   // 橫幅亮著（出來了、還沒收、淡出的動畫還沒跑完）
    const b = $('banner'); if (b.classList.contains('hidden') || b.classList.contains('settle')) return false;
    const a = b.getAnimations ? b.getAnimations()[0] : null;
    return !a || a.playState !== 'finished';
  }
  function bannerBox() { if (!bannerOn()) return null; const q = bcr($('banner')); return q.width > 0 ? { l: q.left - BAN_GAP, t: q.top - BAN_GAP, r: q.right + BAN_GAP, b: q.bottom + BAN_GAP } : null; }
  // 寬：電腦最寬 640、觸控 560，都不超過紙那一塊；標題照這個寬縮字（電腦到 28 點、觸控到 20 點），再放不下才折
  function fitBanner(room) {
    const b = $('banner'), t = $('banner-title'), maxW = Math.max(160, Math.min(TOUCH.on ? 560 : 640, room.r - room.l));
    b.style.maxWidth = Math.floor(maxW) + 'px';
    t.style.fontSize = ''; t.classList.remove('wrap');
    const cs = getComputedStyle(b), inner = maxW - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
    const floor = TOUCH.on ? 20 : 28;
    let fs = parseFloat(getComputedStyle(t).fontSize);
    while (t.scrollWidth > inner + 0.5 && fs > floor) { fs = Math.max(floor, fs - 2); t.style.fontSize = fs + 'px'; }
    if (t.scrollWidth > inner + 0.5) t.classList.add('wrap');
  }
  // v0.14.6 手機上照原樣找不到不壓介面、不蓋人的位置，就一級一級收（style.css 的 .tight1、.tight2）：1 大字 30 → 22 點；2 說明再收到 13 點、行距 1.35。
  // 只在先藏著量的時候試（出來以後大小不變），每次重量都從原樣試起；收到放得下就停。「放得下」看橫幅本身（不算外圈空的那幾點）：
  // 不壓到介面，蓋到人的不過人那一格的一成（擦到角不算）。收一級要有用才收：放得下了、少壓了介面、或少蓋人那一格的一半以上；
  // 不然照大的（收了也還整個蓋著，字白縮：320 點高的手機、英文越南文說明三行的開場是這樣，見規格書 §2.65）。
  // v0.14.7 3：手機上（banPhone）開場的收到 2 還蓋著人、壓著介面，就把說明那一句拿掉（大字照 2 的 22 點），一樣要有用才拿；
  // 平板與轉場的不拿（轉場的不躲人，手機上出來 1.6 息後另外收起說明，見 foldBanner）
  const BAN_TIGHT = ['', 'tight1', 'tight2', 'tight3'], BAN_YOU_OK = 0.1;
  function tightBanner(lv, room) {
    const b = $('banner'); BAN_TIGHT.forEach((c, i) => { if (c) b.classList.toggle(c, i === lv); });
    ui.banTight = lv; fitBanner(room);
  }
  // 在 room 裡找擺得最好的地方：越上面、越正中越好；壓到介面最不行，其次是人，再其次是 soft（成就卡、看看四周的列、畫布上的紙籤）。
  // 介面與人連外圈一起算（離它們遠一點）；v0.14.6 另外照橫幅本身蓋到人多少重重地加（外圈蓋滿以後原本就分不出蓋到人多少：
  // 手機上二維開場寧可整個蓋住人，也要讓開角上小圖伸進紙那一塊的九點），soft 只算橫幅本身（外圈碰到不算）
  function banSearch(w, h, H, room, hard, you, you0, soft) {   // 回傳擺在哪（x、top），與那裡壓到介面多少（hd）、蓋到人多少（yo），都不算外圈
    const G = BAN_GAP, cx = (room.l + room.r) / 2;
    let best = null;
    for (let dx = 0; dx <= 320; dx += 16) for (const s of dx ? [-1, 1] : [0]) {
      const x = U.clamp(cx - w / 2 + s * dx, room.l, Math.max(room.l, room.r - w));
      for (let top = 8; top <= Math.max(8, H - h - 8); top += 4) {
        const q = { l: x - G, t: top - G, r: x + w + G, b: top + h + G }, q0 = { l: x, t: top, r: x + w, b: top + h };
        let sc = top * 2 + Math.abs(x + w / 2 - cx) * 6;
        for (const o of hard) sc += 1000 * overlap(q, o);
        if (you) sc += 200 * overlap(q, you) + 2000 * overlap(q0, you0);
        for (const o of soft) sc += 30 * overlap(q0, o);
        if (!best || sc < best.sc) best = { sc, x, top };
      }
    }
    const q0 = { l: best.x, t: best.top, r: best.x + w, b: best.top + h };
    best.hd = 0; for (const o of hard) best.hd += overlap(q0, o);
    best.yo = you0 ? overlap(q0, you0) : 0;
    return best;
  }
  function placeBanner() {
    const b = $('banner'); if (b.classList.contains('hidden')) return;
    const W = VW(), H = VH(), cv = bcr($('world')), room = banRoom();   // 紙那一塊（觸控時是搖桿與筆盤中間）左右各留 8 點
    const fsig = W + 'x' + H + '|' + EN.lang + '|' + Math.round(room.l) + ',' + Math.round(room.r) + '|' + TOUCH.on + '|' + $('banner-title').textContent;
    if (ui.banFit !== fsig) { ui.banFit = fsig; fitBanner(room); }
    const hard = banHud();
    // 轉場的橫幅不躲人（v0.14.6 亮到轉場結束：轉場裡人跟著動畫走，躲的話橫幅會跟著跳；轉場時也動不了）
    const y = ui.banShift ? null : render.you;
    // 人畫出來以前擺的那一次不算數，畫出來再擺一次；人在畫面上挪了也再量一次
    const tail = '|' + (y ? Math.round((cv.left + y[0]) / 12) + ',' + Math.round((cv.top + y[1]) / 12) : '-') + '|' + hard.map(r => [r.l, r.t, r.r, r.b].map(Math.round).join(',')).join(';');
    const sig = fsig + '|' + b.offsetWidth + 'x' + b.offsetHeight + tail;
    const settle = b.classList.contains('settle'), late = settle && performance.now() - ui.banT0 > BAN_SETTLE;
    if (ui.banSig === sig) {
      if (settle && (late || (++ui.banCalm >= BAN_CALM && (y || game.state !== 'play')))) bannerGo();
      return;
    }
    ui.banSig = sig; ui.banCalm = 0;
    const you = y ? { l: cv.left + y[0] - y[2] - 8, t: cv.top + y[1] - y[2] - 8, r: cv.left + y[0] + y[2] + 8, b: cv.top + y[1] + y[2] + 8 } : null, G = BAN_GAP;
    const you0 = y ? { l: cv.left + y[0] - y[2], t: cv.top + y[1] - y[2], r: cv.left + y[0] + y[2], b: cv.top + y[1] + y[2] } : null;
    if (!settle && b.classList.contains('placed')) {   // 出來了：還沒壓到介面與人就不挪（藏著量的時候每次都重找）
      const q0 = bcr(b), q = { l: q0.left - G, t: q0.top - G, r: q0.right + G, b: q0.bottom + G };
      if (q0.right <= W && q0.left >= 0 && !hard.some(o => overlap(q, o) > 0) && !(you && overlap(q, you) > 0)) return;
      // 已經在淡出了：不跳到別處，淡快一點收掉。第一陣在開場 1.6 息出來，塗的命條、右上的狀態框這時候才長過來，
      // 照舊重找的話半透明的橫幅會在淡掉前跳一下（量過四十八種開場有八種，越南文四維第三段從頂上跳到畫面左下）
      const a = ui.banAnim;
      if (a && ui.banOut > 0 && a.currentTime >= ui.banOut) { if (a.playbackRate < 4) a.playbackRate = 4; return; }
      if (ui.banFold) return;   // v0.14.7 收起說明的那一刻就照收起以後的大小挪好了（foldBanner），之後不重找
    }
    // 小紙籤、正上方的提示不算：橫幅出來時它們會讓開（小紙籤擺不開就先藏著），算進來的話橫幅會為了讓「這一關的新字」那張一路退到畫面下半
    // 轉場時畫布上的小圖是轉場的一部分（莫比烏斯環摺成正方體時角上的小環正在淡掉），不讓（v0.14.6）
    const soft = BAN_SOFT.map(id => rectOf($(id))).filter(Boolean).concat(ui.banShift ? [] : (render.slipBox || []).map(q => ({ l: cv.left + q.l, t: cv.top + q.t, r: cv.left + q.r, b: cv.top + q.b })));
    const find = () => banSearch(b.offsetWidth, b.offsetHeight, H, room, hard, you, you0, soft);
    let best;
    if (settle && TOUCH.on) {   // 手機上先藏著量的時候：從原樣試起，放不下才收（BAN_TIGHT）
      if (ui.banTight) tightBanner(0, room);
      const area = you0 ? (you0.r - you0.l) * (you0.b - you0.t) : 0, tol = BAN_YOU_OK * area, fits = (r) => r.hd < 1 && r.yo <= tol;
      const better = (r, p) => r.hd < p.hd - 0.5 || (r.hd <= p.hd + 0.5 && ((r.yo <= tol && p.yo > tol) || p.yo - r.yo >= 0.5 * area));
      let pick = { lv: 0, r: find() };
      const top = banPhone() && !ui.banShift ? 3 : 2;   // v0.14.7 拿掉說明（3）只給手機上開場的
      for (let lv = 1; lv <= top && !fits(pick.r); lv++) { tightBanner(lv, room); const r = find(); if (better(r, pick.r)) pick = { lv, r }; }
      if (ui.banTight !== pick.lv) tightBanner(pick.lv, room);
      best = pick.r;
      ui.banSig = fsig + '|' + b.offsetWidth + 'x' + b.offsetHeight + tail;   // 收過以後的大小：下一幀量到的就是它，才數得到「沒挪」
    } else best = find();
    b.classList.add('placed');
    b.style.left = Math.round(best.x) + 'px'; b.style.top = Math.round(best.top) + 'px';
    if (late) bannerGo();
  }
  // 新的橫幅（showBanner）從頭量：清掉上一個橫幅擺的位置
  function unplaceBanner() { const b = $('banner'); b.classList.remove('placed'); b.style.left = ''; b.style.top = ''; }

  // ---------- 事件 ----------
  game.on('page', (info) => {
    const start = info.wave === 0 && (info.dim === 2 ? game.wave < 0 : info.dim === 1 ? game.line.wave < 0 : game.space.wave < 0);
    show('reward', false);   // 先收三選一：下面那張關卡說明卡一跳就 return，原本收不到，三選一蓋在說明卡上面、按鍵都像沒用（v0.13.5）
    if (start && info.dim >= 1) { const lk = info.loop + '.' + info.dim + '.' + info.page; if (!ui.lessonSeen[lk]) { ui.lessonSeen[lk] = true; ui.lessonDue = true; } }   // v0.13.4 這一關的筆順教程：等說明卡關了再跳
    if (start && !ui.cardSeen['L' + info.dim + '.' + info.page]) { ui.cardSeen['L' + info.dim + '.' + info.page] = true; if (showLevelCard(info.dim, info.page)) { mergeLesson(); return; } }   // 有說明卡的關：字併在卡裡，只停一次（v0.13.7）
    if (start) { const [kick, name] = whereParts(info.loop, info.dim, info.page); showBanner(name, loreOf(info), kick); ui.banLore = { key: info.dim + '.' + info.page, text: loreOf(info) }; }
    else if (info.dim !== 2 && info.wave > 0) toast(T('第' + cn(info.wave + 1) + '陣', 'Wave ' + (info.wave + 1), '第' + cn(info.wave + 1) + '陣', 'Đợt ' + (info.wave + 1)), 'dim');
    ui.lastSig = ''; ui.statSig = ''; renderCopybook();
  });
  game.on('toast', (o) => {
    tagToast(o.s, o.k, o.at);   // v0.13.10：帶 at 的貼在發生的地方，沒帶的照舊正上方
    // 小紙籤（v0.13.7）：第一次墨不夠、第一次寫了條還沒跑完的字（v0.13.13），指著那一條、那一列多說一句為什麼、怎麼辦
    if (/^墨不足，/.test(o.s)) tip('ink', T('墨不夠：招字要耗墨。墨會慢慢回來；正一個錯字不耗墨。', 'Not enough ink: spells cost ink. It refills over time, and correcting an enemy costs none.', '墨が足りない：技は墨を使う。墨は少しずつ戻る。誤字を正すのに墨はいらない。', 'Không đủ mực: chiêu tốn mực. Mực sẽ hồi dần; sửa đúng chữ địch thì không tốn mực.'), $('ink-bar'));
    else if (/」還沒回來，/.test(o.s)) tip('cool', T('寫過的字，字帖那一格會跑一條進度條，跑完才能再寫；斃敵讓它快一截。先寫別的字。', 'Once you write a character, its cell in the copybook runs a bar; you can write it again when the bar fills. Each kill speeds it up. Write another for now.', '書いた字は、字帖のその枠にバーが走る。満ちたらまた書ける。敵を倒すと早まる。いまは別の字を。', 'Chữ đã viết thì ô của nó trên hàng thiếp chạy một thanh; thanh đầy mới viết lại được. Mỗi lần hạ địch thanh chạy nhanh thêm. Tạm viết chữ khác.'), cbCell(o.at && o.at.ch) || $('copybook'));
  });
  game.on('scatter', () => { if (game.dim >= 2) tip('scatter', T('筆散了：寫不成這一關的字，筆就散掉。照筆順寫成字，筆才落實。', 'Your strokes scattered: they only land when they make one of this level’s characters. Write one in stroke order.', '画が散った：この関の字にならない画は散る。筆順どおり字に書き上げると、画が実になる。', 'Nét bút tan mất: nét chỉ thành thật khi viết thành một chữ của màn này. Hãy viết đúng thứ tự nét.'), 'you'); });
  game.on('solid', () => { if (game.dim >= 2) tip('solid', T('成字了：寫過的筆落實、打出去。字的筆越多，打得越重。', 'A character! Its strokes land for real and strike. The more strokes, the harder they hit.', '字になった：書いた画が実になって打ち出される。画が多い字ほど強い。', 'Thành chữ! Các nét đã viết thành thật và đánh ra. Chữ càng nhiều nét, đánh càng mạnh.'), 'you'); });
  game.on('ghostmiss', (n) => {   // v0.13.16 連著三筆只穿過影子、什麼都沒打到：說一次為什麼、怎麼辦（教程裡也說：那時正是該懂的時候）
    if (n < 3) return;
    const tc = window.TOUCH && TOUCH.on;
    tip('ghost', tc ? T('影子筆打不到：它在別的 w 上。寫它頭上的字（字飛得過去），或按「w−」「w＋」走到同一個 w 再打。', 'Strokes pass through a ghost: it is at another w. Write the character above it (characters fly across w), or tap w− / w+ to reach its w and strike.', '画は影を素通りする：別の w にいる。頭上の字を書く（字は w を越えて飛ぶ）か、「w−」「w＋」で同じ w まで行ってから打つ。', 'Nét đi xuyên qua bóng: nó ở w khác. Hãy viết chữ trên đầu nó (chữ bay qua được w), hoặc chạm «w−» / «w＋» tới cùng w rồi đánh.')
      : T('影子筆打不到：它在別的 w 上。寫它頭上的字（字飛得過去），或按 Y／U 走到同一個 w 再打。', 'Strokes pass through a ghost: it is at another w. Write the character above it (characters fly across w), or press Y / U to reach its w and strike.', '画は影を素通りする：別の w にいる。頭上の字を書く（字は w を越えて飛ぶ）か、Y／U で同じ w まで行ってから打つ。', 'Nét đi xuyên qua bóng: nó ở w khác. Hãy viết chữ trên đầu nó (chữ bay qua được w), hoặc nhấn Y / U tới cùng w rồi đánh.'), 'you');
  });
  game.on('buf', () => renderBrush());
  game.on('ready', (ch) => { ui.readyAt[ch] = performance.now(); ui.lastSig = ''; });   // v0.13.13 條跑完：那一格重畫時閃一下
  game.on('stroke', (c) => flashKey(c, 'hit'));
  game.on('locked', (c) => flashKey(c, 'deny'));
  game.on('cast', (ch) => { tagToast(T('成字 · ' + ch, 'Cast ' + EN.chEn(ch), '成字 · ' + EN.chEn(ch), 'Thành chữ ' + EN.chEn(ch)), 'gold', game.p ? { ev: [game.p.x, game.p.y, game.p.z] } : null, { seal: '成' }); renderBrush(); });   // 題字：在人寫下這個字的地方（v0.13.10）
  game.on('reward', (offers) => renderReward(offers));
  game.on('tutor', (v) => renderCoach(v));
  game.on('prologue', (v) => renderPrologue(v));
  // 成就卡一張一張跳（v0.10：卷終時可能一口氣得三、四個——心領神會、登堂入室、入木三分、周而復始——排隊，不互相蓋掉）
  const achQ = [];
  function achNext() {
    const n = achQ.shift(), a = $('achpop'); if (!n) { ui.achBusy = false; return; }
    ui.achBusy = true;
    $('achpop-name').textContent = n; $('achpop-desc').textContent = T(R.ACH[n].desc, R.ACH[n].en, R.ACH[n].ja, R.ACH[n].vi); $('achpop-en').textContent = T(R.ACH[n].en, R.ACH[n].descEn, R.ACH[n].descJa, R.ACH[n].descVi);
    a.classList.add('hidden'); void a.offsetWidth; a.classList.remove('hidden');
    SFX.win();
    clearTimeout(ui.achT); ui.achT = setTimeout(() => { a.classList.add('hidden'); setTimeout(achNext, 250); }, achQ.length ? 2600 : 3600);
  }
  game.on('ach', (n) => { achQ.push(n); if (!ui.achBusy) achNext(); renderAchRow(); });
  game.on('ascend', (o) => {
    $('ascend-title').textContent = dimName(o.from) + T(' · 寫完了', ' · complete', ' · 書き終えた', ' · xong');
    $('ascend-sub').textContent = T('升維 → ', 'Ascend → ', '次元を上げる → ', 'Thăng chiều → ') + dimName(o.to) + T(['', '：點拉成一條線', '：圈圍出紙，十種筆畫全開', '：紙摺成正方體，你在裡面', '：八胞合成超正方體，走進它的裡面'], ['', ': the point stretches into a line', ': the circle becomes a page; all ten strokes open', ': the page folds into a cube around you', ': the eight cells close into a tesseract'], ['', '：点が線に伸びる', '：輪が紙を囲み、十画がすべて開く', '：紙が立方体に折れ、あなたはその中に', '：八つの胞が超立方体に閉じ、その内側へ'], ['', ': điểm kéo thành đường', ': vòng tròn thành trang giấy, mở đủ mười nét', ': giấy gấp thành khối lập phương, bạn ở bên trong', ': tám ô khép thành siêu lập phương, bước vào bên trong'])[o.to];
    // v0.13.24 一維卷終：等圈接上、印蓋下去停一下才出升維卡（最多兩息；這中間照樣按空白鍵升維）
    ui.ascHold = window.VIVID && VIVID.holds(o) ? performance.now() + 2000 : 0;
    show('ascend', !ui.ascHold);
  });
  const SHIFT_TEXT = {
    arc: ['線捲起來', '一段寫完，線停在這個角度；下一段接著捲，三段捲成一圈。', 'The Line Curls', 'One stretch done: the line holds at this angle, and the next carries on. Three stretches make a full circle.', '線が巻く', '一段を書き終え、線はこの角度で止まる。次の段がまた巻き、三段で一つの輪になる。', 'Đường thẳng cuộn lại', 'Xong một đoạn: đường thẳng dừng ở góc này, đoạn sau cuộn tiếp; ba đoạn thành một vòng tròn.'],   // v0.10
    seg: ['往下一段', '一段寫完，往超正方體的更深處去。', 'Onward', 'One stretch done: on, deeper into the tesseract.', '次の段へ', '一段を書き終え、超立方体のさらに奥へ。', 'Sang đoạn sau', 'Xong một đoạn: đi sâu hơn vào siêu lập phương.'],   // v0.10
    flip: ['力透紙背', '一筆寫穿了紙：翻到背面，正面的字透過來，都是反的。', 'Through the Page', 'One stroke pierces the paper: on the back, the characters of the front show through, mirrored.', '紙背に透る', '一画が紙を書き抜いた：裏へめくると、表の字が透けて見える。みな鏡文字。', 'Lực thấu chỉ bối', 'Một nét viết xuyên tờ giấy: lật sang mặt sau, chữ ở mặt trước thấm qua, chữ nào cũng ngược.'],
    mobius: ['莫比烏斯環', '紙條扭半圈、頭尾接起來：正面與背面原來是同一面。', 'Möbius Strip', 'Twist the strip half a turn and join its ends: front and back were one side all along.', 'メビウスの帯', '帯を半回転ひねって端をつなぐ：表と裏はもともと同じ一つの面。', 'Dải Möbius', 'Vặn dải giấy nửa vòng rồi nối hai đầu: mặt trước và mặt sau vốn là một mặt.'],
    tess: ['超正方體', '這個正方體只是超正方體的八個胞之一。轉過四維，下一個胞翻到裡面來。', 'Tesseract', 'This cube is only one of the eight cells of a tesseract. Turn through the fourth dimension and the next cell rolls in.', '超立方体', 'この立方体は超立方体の八つの胞の一つにすぎない。四次元を回ると、次の胞が内側へめくれてくる。', 'Siêu lập phương', 'Khối lập phương này chỉ là một trong tám ô của siêu lập phương. Xoay qua chiều thứ tư, ô tiếp theo lật vào trong.'],
    cell: ['換一個胞', '在四維裡轉九十度：下一個胞翻到你所在的地方。', 'Next Cell', 'A 90-degree turn in 4D: the next cell rolls to where you stand.', '次の胞へ', '四次元で九十度回る：次の胞があなたの立つ場所へめくれてくる。', 'Sang ô khác', 'Xoay chín mươi độ trong bốn chiều: ô tiếp theo lật tới chỗ bạn đang đứng.'],
  };
  game.on('shift', (sh) => {
    show('ascend', false); show('reward', false);   // 選好了就收起三選一，讓人看見轉場（v0.13.5）
    const st = SHIFT_TEXT[sh.kind], e = EN.ja ? 4 : EN.vi ? 6 : EN.on ? 2 : 0;
    // v0.14.5 小字那一行是「升維」或轉場的名字，大字是要去的那一章、那一關（翻到紙背、莫比烏斯環只有一行）
    const lv = sh.kind === 'cell' || sh.kind === 'tess' ? levelName(3, sh.page) : sh.kind === 'arc' ? levelName(1, sh.page) : sh.kind === 'seg' ? levelName(4, sh.page) : '';
    const tx = sh.kind === 'dim' ? [dimName(sh.to), TOUCH.on && LORE_TOUCH[sh.to] ? T(...LORE_TOUCH[sh.to]) : T(R.DIMS[sh.to].lore, R.DIMS[sh.to].loreEn, R.DIMS[sh.to].loreJa, R.DIMS[sh.to].loreVi), T('升維', 'Ascend', '次元を上げる', 'Thăng chiều')] : [lv || st[e], st[e + 1], lv ? st[e] : ''];
    showBanner(tx[0], tx[1], tx[2], sh);   // v0.14.6 亮到轉場結束（原本是 1.6 息就淡掉，2.4 息或轉場走完才收）
  });
  game.on('page', () => renderKeys(game.dim));   // 換難度（下一關起）在關頭套用：十三筆開不開跟著變
  game.on('diff', () => { renderKeys(game.dim); ui.barSig = ''; });
  game.on('dim', (d) => {
    show('ascend', false); ui.barSig = ''; ui.lastSig = ''; ui.statSig = '';
    renderKeys(d);
    show('prologue', d === 0 && !!game.pro);
    $('btn-chars').classList.toggle('hidden', !(d >= 1));   // 字表（v0.13.4）：序章沒有
    if (d >= 2 && !ui.cardSeen[d]) { ui.cardSeen[d] = true; ui.cardSeen['L' + d + '.0'] = true; showDimCard(d); mergeLesson(true); }   // 章卡也帶著這一關的字（v0.13.7）
  });
  game.on('dead', (s) => {
    $('dead-text').textContent = T('「人」散成一撇一捺，落在紙上。寫到' + where(s.loop, s.dim, s.page) + '（' + s.diff + '），正字 ' + s.zheng + ' 個，斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，識字 ' + s.learned + ' 個，歷時 ' + s.time + ' 息。',
      '人 falls apart into a 丿 and a 乀 on the paper. You reached ' + where(s.loop, s.dim, s.page) + ' (' + diffEn(s.diff) + '): ' + s.zheng + ' corrected, ' + s.kills + ' defeated, ' + s.casts + ' spells cast, ' + s.learned + ' characters known, ' + s.time + ' s.',
      '「人」が左払いと右払いに散って、紙に落ちた。' + where(s.loop, s.dim, s.page) + '（' + diffEn(s.diff) + '）まで書いた：正字 ' + s.zheng + '、撃破 ' + s.kills + '、成字 ' + s.casts + ' 回、識字 ' + s.learned + '、' + s.time + ' 秒。', 'Chữ 人 vỡ thành một nét phẩy và một nét mác, rơi trên trang giấy. Bạn đã tới ' + where(s.loop, s.dim, s.page) + ' (' + diffEn(s.diff) + '): sửa đúng ' + s.zheng + ' chữ, hạ ' + s.kills + ' địch, thành chữ ' + s.casts + ' lần, biết ' + s.learned + ' chữ, trong ' + s.time + ' giây.');
    setTimeout(() => { if (game.state === 'dead') show('dead', true); }, 900);
    show('prologue', false);
  });
  game.on('win', (s) => {
    $('win-text').textContent = T('塗散了。一個點、一條線、一張紙與它的背面、一個莫比烏斯環、超正方體的八個胞與它的裡面，都寫完了——九九歸一，續卷又回到那一條線。卷' + cn(s.loop + 1) + '（' + s.diff + '）正字 ' + s.zheng + ' 個，斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，識字 ' + s.learned + ' 個，歷時 ' + s.time + ' 息。',
      '塗 is scattered. A point, a line, a page and its back, a Möbius strip, the eight cells of a tesseract and its inside: all written. 九九歸一, nine nines return to one: the next scroll starts again on the line. Scroll ' + (s.loop + 1) + ' (' + diffEn(s.diff) + '): ' + s.zheng + ' corrected, ' + s.kills + ' defeated, ' + s.casts + ' spells cast, ' + s.learned + ' characters known, ' + s.time + ' s.',
      '塗は散った。点、線、紙とその裏、メビウスの帯、超立方体の八つの胞とその内側——すべて書き終えた。九九帰一、次の巻はまたあの線から。巻' + cn(s.loop + 1) + '（' + diffEn(s.diff) + '）：正字 ' + s.zheng + '、撃破 ' + s.kills + '、成字 ' + s.casts + ' 回、識字 ' + s.learned + '、' + s.time + ' 秒。', '塗 đã tan. Một điểm, một đường, một trang giấy và mặt sau của nó, một dải Möbius, tám ô của siêu lập phương và bên trong nó: tất cả đã viết xong. Cửu cửu quy nhất: quyển sau lại bắt đầu từ đường thẳng ấy. Quyển ' + (s.loop + 1) + ' (' + diffEn(s.diff) + '): sửa đúng ' + s.zheng + ' chữ, hạ ' + s.kills + ' địch, thành chữ ' + s.casts + ' lần, biết ' + s.learned + ' chữ, trong ' + s.time + ' giây.');
    setTimeout(() => { if (game.state === 'win') show('win', true); }, 1200);
  });
  // 試玩寫完正面（v0.13.6）：結尾卡寫這一局的數，連到網站上這個語言的介紹頁
  const SITE_DIR = { en: 'en/', ja: 'ja/', vi: 'vi/' };
  game.on('demoend', (s) => {
    $('demoend-text').textContent = T('正面寫完了，試玩到這裡。翻過這一頁，墨就透到紙背——字全成了反字；再往後，紙條扭成莫比烏斯環、摺成正方體，最後你要走進超正方體的裡面。這一局（' + s.diff + '）正字 ' + s.zheng + ' 個，斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，歷時 ' + s.time + ' 息。',
      'The front of the page is written: that’s the end of the demo. Turn the page and the ink soaks through to the back, where every character is mirrored; after that the strip twists into a Möbius band, folds into a cube, and at last you walk inside a tesseract. This run (' + diffEn(s.diff) + '): ' + s.zheng + ' corrected, ' + s.kills + ' defeated, ' + s.casts + ' spells cast, ' + s.time + ' s.',
      '表を書き終えた。体験版はここまで。この紙をめくれば墨は紙背に透り、字はみな鏡文字になる。その先では紙がメビウスの帯にねじれ、立方体に折れ、最後は超立方体の内側へ歩いて入る。この一局（' + diffEn(s.diff) + '）：正字 ' + s.zheng + '、撃破 ' + s.kills + '、成字 ' + s.casts + ' 回、' + s.time + ' 秒。',
      'Đã viết xong mặt trước: bản chơi thử dừng ở đây. Lật trang này, mực thấm sang mặt sau — mọi chữ đều bị ngược; xa hơn nữa, dải giấy xoắn thành dải Möbius, gấp thành khối lập phương, và cuối cùng bạn bước vào bên trong siêu lập phương. Ván này (' + diffEn(s.diff) + '): sửa đúng ' + s.zheng + ' chữ, hạ ' + s.kills + ' địch, thành chữ ' + s.casts + ' lần, trong ' + s.time + ' giây.');
    $('demoend-text').toggleAttribute('data-noconv', EN.on);
    $('demoend-site').href = 'https://stejoy.com/' + (EN.on ? SITE_DIR[EN.lang] : window.I18N && I18N.hans ? 'zh-hans/' : '') + 'litouzhibei/';
    setTimeout(() => { if (game.state === 'demoend') show('demoend', true); }, 1200);
  });
  $('demoend-home').addEventListener('click', () => goHome());
  $('demoend-out').addEventListener('click', () => XFER.openExport(game.slot));   // v0.13.9：試玩寫完先存成檔案，完整版讀得進去
  // ---------- 再看一次教學（v0.13.7，使用者照《墨畫蒼生》暫停面板的「引路」要的「丁」）----------
  // 一維：在線上把教程（連按鍵那幾步）再走一遍，場上的敵先收起來、教完原樣放回（tutor.js 的 replay）；
  // 二維：再開這一關的說明卡（沒有說明卡的關開這一章的章卡），這一關的字併在卡裡；三維（v0.13.13）：第三章的教程；四維（v0.13.15）：第四章的教程
  function replayTeach() {
    if (game.state !== 'play' || game.dim < 1 || !game.run || game.tutor) return;
    if (game.dim === 1 || game.dim >= 3) { TUTOR.replay(game); return; }   // v0.13.13：三維再走一遍第三章的教程（先練走、再練寫）；v0.13.15 四維走第四章的
    ui.lessonDue = false;
    if (!showLevelCard(game.dim, game.run.page)) showDimCard(game.dim);
    mergeLesson(true);
  }
  $('pause-teach').addEventListener('click', () => { setPause(false); replayTeach(); });

  // summary 的難度是中文名（故事／入門／通透／爐火純青）：英文版換回英文
  const diffEn = (name) => { for (const k in R.DIFF) if (R.DIFF[k].name === name) return EN.ja ? R.DIFF[k].ja : EN.vi ? R.DIFF[k].vi : R.DIFF[k].en; return name; };
  function toast(s, k) {
    const box = $('toasts'), d = document.createElement('div');
    d.className = 'toast' + (k ? ' ' + k : ''); d.textContent = EN.msg(s); box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => d.remove(), 1800);
  }

  // ---------- 教程框 ----------
  // 第三章的教程講到的左手鍵：名字（觸控時換成搖桿的方向與「前」「後」）
  const MOVE_NAME = { Q: () => T('向前', 'forward', '前へ', 'tiến'), E: () => T('後退', 'back', '後ろへ', 'lùi'), W: () => T('上', 'up', '上', 'lên'), A: () => T('左', 'left', '左', 'trái'), S: () => T('下', 'down', '下', 'xuống'), D: () => T('右', 'right', '右', 'phải'), Y: () => T('w 小', 'w down', 'w 小', 'w nhỏ'), U: () => T('w 大', 'w up', 'w 大', 'w lớn') };   // Y、U：第四章的教程（v0.13.15）
  const MOVE_TOUCH = { Q: () => T('前', 'Fwd', '前', 'Tiến'), E: () => T('後', 'Back', '後', 'Lùi'), W: () => '▲', A: () => '◀', S: () => '▼', D: () => '▶', Y: () => 'w−', U: () => 'w＋' };
  function renderCoach(v) {
    if (!v) { show('coach', false); ui.barSig = ''; return; }
    show('coach', true);
    const st = TOUCH.on && v.step.touch ? Object.assign({}, v.step, v.step.touch) : v.step, vis = st.vis || {};   // 觸控：講到鍵盤的那幾步換觸控的說法（v0.13）
    const kd = game.tutor && game.tutor.kind;
    $('coach-step').textContent = (kd === 'x13' ? T('十三筆 ', 'Thirteen strokes ', '十三画 ', 'Mười ba nét ') : kd === 't3' ? T('第三章 ', 'Chapter 3 ', '第三章 ', 'Chương 3 ') : kd === 't4' ? T('第四章 ', 'Chapter 4 ', '第四章 ', 'Chương 4 ') : T('教程 ', 'Tutorial ', 'チュートリアル ', 'Hướng dẫn ')) + (v.i + 1) + '／' + v.n;
    $('coach-zh').textContent = st.zh; $('coach-en').textContent = EN.ja ? st.ja : EN.vi ? st.vi || st.en : st.en;
    let h = '';
    if (vis.glyph) h = '<span class="bigch">' + vis.glyph + '</span>';
    if (vis.bar) h = R.STROKE_ORDER.map((c, i) => '<span class="kc' + (i >= 5 ? ' lock' : '') + '"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>').join('');
    if (vis.extra) h = R.STROKE_EXTRA.map(c => '<span class="kc big"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span><span class="nm">' + sName(c) + '</span>').join('<span class="op">　</span>');
    if (vis.keys) { const c = vis.keys; h = '<span class="kc big"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span><span class="nm">' + sName(c) + '<small data-noconv>' + T('', R.STROKES[c].name + ' · ' + R.STROKES[c].pinyin, '', R.STROKES[c].name) + '</small></span>'; }
    if (vis.ch) h = (vis.turn ? '<span class="kc big"><b>' + (TOUCH.on ? '◀' : '←') + '</b></span><span class="op">→</span>' : '') + R.SEQ[vis.ch].split('').map(c => '<span class="kc big"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>').join('<span class="op">＋</span>') + '<span class="op">＝</span><span class="bigch">' + vis.ch + '</span>' + meanHtml(vis.ch) + (vis.wrong ? '<span class="dim small">' + T('（1 1 才是「二」；1 2 寫錯了）', '(1 1 makes 二; 1 2 is wrong)', '（1 1 が「二」。1 2 は間違い）', '(1 1 mới là 二; 1 2 là sai)') + '</span>' : '');
    // v0.13.13 第三章的教程：左手的鍵（觸控是搖桿的方向與「前」「後」）；兩個字並排
    if (vis.chs) h = vis.chs.map(c => '<span class="bigch sm">' + c + '</span>' + seqHtml(R.SEQ[c])).join('<span class="op">　</span>');
    if (vis.move) { const mv = [...vis.move].map(k => '<span class="kc big mv"><b>' + (TOUCH.on ? MOVE_TOUCH[k]() : k) + '</b><small>' + MOVE_NAME[k]() + '</small></span>').join('<span class="op">＋</span>'); h = vis.ch ? mv + '<span class="op">　</span>' + h : mv; }
    if (vis.both) h = '<span class="bigch sm">二</span>' + seqHtml(R.SEQ['二']) + '<span class="op">　</span><span class="bigch sm">卜</span>' + seqHtml(R.SEQ['卜']);
    $('coach-vis').innerHTML = h;
    // v0.14 觸控板寫字：要寫一筆、寫一個字的那幾步多一句（按鍵照舊）
    const tw = game.tutor && game.tutor.wait, hw = HAND.on && !!tw && (tw.indexOf('stroke:') === 0 || /^zheng/.test(tw)), chd = $('coach-hand');
    chd.classList.toggle('hidden', !hw);
    if (hw) { chd.textContent = tw.indexOf('stroke:') === 0 ? T('觸控板：照亮著的那一筆的樣子寫，也等於按了那一鍵。', 'Trackpad: drawing the lit stroke’s shape counts as pressing its key.', 'タッチパッド：光っている画の形を書いても、そのキーを押したことになる。', 'Bàn di chuột: vẽ hình nét đang sáng cũng như nhấn phím đó.') : T('觸控板：照筆順一筆一筆寫出每一筆的樣子，也算數。', 'Trackpad: drawing each stroke’s shape in order counts too.', 'タッチパッド：筆順どおりに一画ずつ形を書いても数える。', 'Bàn di chuột: vẽ hình từng nét theo thứ tự cũng được tính.'); chd.toggleAttribute('data-noconv', EN.on); }
    $('coach').querySelector('.coach-row').classList.toggle('hidden', !v.canNext);
    ui.barSig = '';
  }

  // 觸控（v0.13）：升維轉場那一句，三維、四維原本講到 Q、E（v0.13.13 起；以前是空白鍵、B）、V、Y、U
  const LORE_TOUCH = {
    3: ['紙沿著摺痕摺成一個正方體，你在裡面。按著「前」向前、「後」後退；「視角」換鏡頭（身後、高處、斜側）。它只是超正方體的八個胞之一。', 'The page folds into a cube with you inside, one of the eight cells of a tesseract. Hold Fwd or Back to move; View changes the camera (behind, above, side).', '紙が折り目に沿って立方体に折れ、あなたはその中にいる。「前」「後」を押して前後へ。「視点」でカメラを変える（背後・俯瞰・斜め）。この立方体は超立方体の八つの胞の一つにすぎない。', 'Giấy gấp theo nếp thành khối lập phương, bạn ở bên trong. Giữ «Tiến», «Lùi» để tiến lùi; «Góc nhìn» đổi máy quay (phía sau, trên cao, chếch bên). Khối này chỉ là một trong tám ô của siêu lập phương.'],
    4: ['八個胞合成超正方體，你走進它的裡面。多了一個方向 w：「w−」往 w 小、「w＋」往 w 大，「前」「後」照舊。你看得清的，只是你所在那一層的三維切面；別的 w 上的東西，只剩影子。', 'The eight cells close into a tesseract and you step inside. w− and w+ move along w; Fwd and Back work as before. What you see clearly is only the 3D slice at your own w; anything at another w is only a ghost.', '八つの胞が超立方体に閉じ、あなたはその内側へ入る。方向がもう一つ増える w：「w−」で w の小さいほうへ、「w＋」で大きいほうへ。「前」「後」はそのまま。はっきり見えるのは、いま居る層の三次元の切り口だけ。別の w にあるものは、影しか残らない。', 'Tám ô khép thành siêu lập phương, bạn bước vào bên trong. Có thêm một hướng w: «w−» về phía w nhỏ, «w+» về phía w lớn; «Tiến», «Lùi» vẫn như cũ. Thứ bạn thấy rõ chỉ là lát cắt ba chiều ở tầng w của bạn; những gì ở w khác chỉ còn là bóng.'],
  };
  // ---------- 說明卡裝不下就分頁（v0.13.8，照《墨畫蒼生》的 ASK_PG：字級不縮，照實際高度切頁；使用者：「跟著你的建議走」）----------
  // 一段話與它介紹的例字列算一塊、這一關的字算一塊，照畫面的高度一頁一頁裝。前幾頁是「下一頁 ▸」、頁數與「略過」，最後一頁才是「開始」；
  // 第二頁起不再重複章名與標題，留給內文。Enter／空白：下一頁，最後一頁是開始；← → 翻頁；Esc 略過。
  // 翻到最後一頁 0.3 息內按開始不算（PAGE_GUARD），免得連按把最後一頁跳過去。
  const PAGE_GUARD = 300;
  const card = { pages: null, i: 0, at: 0 };
  function cardReset() {
    const pn = document.querySelector('#dimcard .dimpanel');
    card.pages = null; card.i = 0; card.at = 0;
    if (pn) pn.classList.remove('later');
    for (const el of $('dimcard-body').children) el.classList.remove('pg-off');
    syncCardRow();
  }
  function cardPages(keep) {
    const pn = document.querySelector('#dimcard .dimpanel'), body = $('dimcard-body'); if (!pn) return;
    const at = keep && card.pages ? card.i : 0;
    cardReset(); pn.scrollTop = 0;
    if (pn.scrollHeight <= pn.clientHeight + 1) return;   // 一頁裝得下：照舊（量的是面板捲不捲；上下的外距會疊在一起，各自加總會多算）
    const blocks = [];
    for (const el of body.children) {
      if (!el.getClientRects().length) continue;   // 觸控藏起來的按鍵段落
      const prev = blocks[blocks.length - 1];
      if (prev && el.classList.contains('exrow') && prev.length === 1 && prev[0].tagName === 'P') prev.push(el);   // 例字列跟著介紹它的那一段
      else blocks.push([el]);
    }
    if (blocks.length < 2) return;
    // 一頁一頁擺上去量：再多放一塊就會捲，這一頁到此為止（第二頁起不重複章名與標題）。量的時候底下一行照中間頁的樣子（下一頁、頁數、略過）
    show('dimcard-next', true); show('dimcard-go', false); show('dimcard-skip', true); show('dimcard-pg', true); $('dimcard-pgn').textContent = '8／8';
    const fits = (i, j, later) => {
      const on = new Set(blocks.slice(i, j + 1).flat());
      for (const el of body.children) el.classList.toggle('pg-off', !on.has(el));
      pn.classList.toggle('later', later);
      return pn.scrollHeight <= pn.clientHeight + 1;
    };
    const pages = [];
    for (let i = 0; i < blocks.length;) {
      let j = i; while (j + 1 < blocks.length && fits(i, j + 1, pages.length > 0)) j++;
      pages.push(blocks.slice(i, j + 1).flat()); i = j + 1;
    }
    if (pages.length < 2) { cardReset(); return; }
    card.pages = pages; card.i = Math.min(at, pages.length - 1); cardShow();
  }
  function cardShow() {
    const pn = document.querySelector('#dimcard .dimpanel'), on = new Set(card.pages[card.i]);
    for (const el of $('dimcard-body').children) el.classList.toggle('pg-off', !on.has(el));
    pn.classList.toggle('later', card.i > 0); pn.scrollTop = 0;
    if (card.i === card.pages.length - 1) card.at = performance.now();
    syncCardRow();
  }
  function syncCardRow() {
    const P = card.pages, last = !P || card.i === P.length - 1;
    show('dimcard-next', !last); show('dimcard-go', last); show('dimcard-skip', !last); show('dimcard-pg', !!P);
    if (P) { $('dimcard-pgn').textContent = (card.i + 1) + '／' + P.length; $('dimcard-prev').disabled = card.i === 0; }
  }
  function cardFlip(d) { if (!card.pages) return; const i = Math.max(0, Math.min(card.pages.length - 1, card.i + d)); if (i !== card.i) { card.i = i; cardShow(); } }
  function cardStart() { if (card.pages && performance.now() - card.at < PAGE_GUARD) return; closePanel(); }
  function cardKey(c) {
    if (c === 'Escape') { closePanel(); return; }   // 略過
    if (c === 'ArrowLeft' || c === 'PageUp') { cardFlip(-1); return; }
    if (c === 'ArrowRight' || c === 'PageDown') { cardFlip(1); return; }
    if (c === 'Enter' || c === 'Space') { if (card.pages && card.i < card.pages.length - 1) cardFlip(1); else cardStart(); }
  }
  window.addEventListener('resize', () => { if (ui.panel === 'dimcard') cardPages(true); });
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (ui.panel === 'dimcard') cardPages(true); });   // 字型晚到：照新的字寬重切

  // ---------- 升維時的說明卡 ----------
  // 觸控（v0.13）：講按鍵的那一段（有 <kbd> 的段落）觸控時藏起來（style.css），開頭換成這一段
  const CARD_TOUCH = {
    2: ['走：左下的搖桿（也可以按住紙面拖）。寫：筆盤上 1 到 0，一按一筆。「閃」閃開一下。', 'Move: the stick at lower left (or press and drag on the page). Write: tap 1 to 0 on the pad, one tap per stroke. Dash: a quick dodge.', '移動：左下のスティック（紙面を押したままなぞってもいい）。書く：筆盤の 1 から 0、一回押すと一画。「回避」でかわす。', 'Đi: cần điều khiển ở góc dưới bên trái (hoặc giữ và kéo trên trang giấy). Viết: chạm 1 đến 0 trên bàn phím nét, mỗi lần chạm một nét. «Né»: lướt né.'],
    3: ['搖桿照舊<b>上下左右</b>；左手多了「前」「後」，按著就往前、往後走。右上的「視角」換鏡頭。', 'The stick still moves <b>up, down, left and right</b>; hold Fwd or Back at the left to move forward or back. The View button (top right) changes the camera.', 'スティックはこれまでどおり<b>上下左右</b>。左手の「前」「後」を押している間、前・後ろへ進む。右上の「視点」でカメラを変える。', 'Cần điều khiển vẫn là <b>lên, xuống, trái, phải</b>; giữ «Tiến» hoặc «Lùi» bên trái để tiến lùi. Nút «Góc nhìn» ở trên bên phải đổi máy quay.'],
    4: ['多了一個方向 <b>w</b>：左手的「w−」往 w 小、「w＋」往 w 大（紅、藍跟影子同色）；「前」「後」照舊，可以跟搖桿換著按。', 'One more direction, <b>w</b>: w− at the left moves toward smaller w, w+ toward larger w (red and blue, like the ghosts); Fwd and Back work as before.', '方向がもう一つ、<b>w</b>：左手の「w−」で w の小さいほうへ、「w＋」で大きいほうへ（赤と青は影と同じ色）。「前」「後」はこれまでどおり。', 'Thêm một hướng nữa, <b>w</b>: «w−» bên trái về phía w nhỏ, «w+» về phía w lớn (đỏ và xanh như bóng); «Tiến», «Lùi» vẫn như cũ.'],
  };
  function touchCard(d) {
    if (!TOUCH.on || !CARD_TOUCH[d]) return;
    const p = document.createElement('p'); p.className = 'tpara'; p.innerHTML = T(...CARD_TOUCH[d]); p.toggleAttribute('data-noconv', EN.on);
    const body = $('dimcard-body'), first = body.querySelector('p'); body.insertBefore(p, first || null);
    // 俯視圖、w 尺在觸控時不在右下（觸控時在左上）：拿掉「右下」
    for (const q of body.querySelectorAll('p')) for (const [a, b] of CARD_WHERE) if (q.innerHTML.indexOf(a) >= 0) q.innerHTML = q.innerHTML.replace(a, b);
  }
  const CARD_WHERE = [['右下角的俯視圖', '俯視圖'], ['右下的直尺是 w', '俯視圖旁的直尺是 w'], ['The top view at the lower right', 'The top view'], ['The ruler at the lower right is w', 'The ruler beside the top view is w'],
    ['右下の俯瞰図で', '俯瞰図で'], ['右下の物差しが w', '俯瞰図の横の物差しが w'], ['Hình nhìn từ trên ở góc dưới bên phải', 'Hình nhìn từ trên'], ['Cây thước ở góc dưới bên phải là trục w', 'Cây thước cạnh hình nhìn từ trên là trục w']];
  function showDimCard(d) {
    showDimCard0(d); touchCard(d);
  }
  function showDimCard0(d) {
    const ex = (ch) => '<span class="ex"><span class="bigch sm">' + ch + '</span>' + seqHtml(R.SEQ[ch]) + meanHtml(ch) + '</span>';
    if (EN.ja) { showDimCardJa(d, ex); openPanel('dimcard'); return; }
    if (EN.vi) { showDimCardVi(d, ex); openPanel('dimcard'); return; }
    if (EN.on) { showDimCardEn(d, ex); openPanel('dimcard'); return; }
    if (d === 2) {
      $('dimcard-kicker').textContent = '升維 · ' + dimName(2);
      $('dimcard-title').textContent = '線展開成一張紙 · 正面';
      $('dimcard-body').innerHTML =
        '<p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>／方向鍵：上下左右都能走了。<span class="en" data-noconv>Move up, down, left and right.</span></p>' +
        '<p>十種筆畫全開，多了五種：' + ['T', 'G', 'Z', 'J', 'W'].map(c => '<span class="kc"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>' + R.STROKES[c].name).join('　') + '<span class="en" data-noconv>Keys 6–0 open five more strokes.</span></p>' +
        '<p>每一筆以你為中心擺開，但先是虛影；寫成這一關字表裡的字，寫過的筆才落實、打那條線（或那一折）上的敵，字越多筆打得越重。<span class="en" data-noconv>Strokes start as shadows; finish a character from this level’s list and they land, harder for longer characters.</span></p>' +
        '<p>字要三筆起。你識得三個字，寫出來就是招（耗墨）。寫過一個字（招也好、錯字也好），字帖那一格會跑一條進度條，跑完才能再寫這個字；斃敵讓它快一截：</p><div class="exrow">' + R.START_CHARS.map(c => ex(c)).join('') + '</div>' +
        '<p>錯字頭上有它的筆順：寫出它的字，它就正了（不耗墨）。<span class="en" data-noconv>Write the character shown on an enemy to correct it.</span></p>' +
        '<p class="dim small">這一章三關：正面、背面（力透紙背）、莫比烏斯環（塗在這裡）。<span class="en" data-noconv>Three levels: front, back, and a Möbius strip.</span></p>';
    } else if (d === 4) {
      $('dimcard-kicker').textContent = '升維 · ' + dimName(4);
      $('dimcard-title').textContent = '八個胞合起來，你走進超正方體的裡面';
      $('dimcard-body').innerHTML = wDiagram() +
        '<p>多了一個方向 <b>w</b>：<kbd>Y</kbd> 往 w 小、<kbd>U</kbd> 往 w 大；<kbd>Q</kbd>／<kbd>E</kbd> 照舊是前後，可以一起按。<span class="en" data-noconv>Y and U move along w; Q and E still move forward and back.</span></p>' +
        '<p>你看得清的，只是你所在那一層的<b>三維切面</b>。別的 w 上的敵只剩<b>影子</b>（紅在 w 小、藍在 w 大）：筆打不到，寫它的字照樣飛得過去。<span class="en" data-noconv>Ghosts on other w: strokes miss them, writing still reaches.</span></p>' +
        '<p>沿 w 壓過來的降維：躲進<b>金色方盒子</b>。<span class="en" data-noconv>A sweep along w: hide in the gold box.</span></p>' +
        '<p class="dim small">第四章目前是樣板：一關三陣，塗在最後。右下的直尺是 w。</p>';
    } else {
      $('dimcard-kicker').textContent = '升維 · ' + dimName(3);
      $('dimcard-title').textContent = '紙立起來，你走進一個正方體';
      $('dimcard-body').innerHTML =
        '<p>方向鍵（<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>）照舊<b>上下左右</b>；<kbd>Q</kbd>向前，<kbd>E</kbd>後退（<kbd>空白</kbd>／<kbd>B</kbd> 也行）。<span class="en" data-noconv>Arrows/WASD: up, down, left, right. Q: forward. E: back.</span></p>' +
        '<p>筆只打<b>你這一張紙</b>（前後一格）上的敵：被紅圈圈著的就是。<span class="en" data-noconv>Strokes only hit enemies on your own sheet (circled in red).</span></p>' +
        '<p>遠處的敵身上是四、五筆的字：寫出來，字會飛過去正了它。<span class="en" data-noconv>Write a distant enemy’s character and it flies to correct it.</span></p><div class="exrow">' + ex('中') + ex('月') + ex('水') + '</div>' +
        '<p>右下角的俯視圖看得出誰在多深。這一章八關：先是這個正方體，之後……寫完再說。</p>';
    }
    openPanel('dimcard');
  }
  // 英文版的升維卡：同樣的內容，只寫英文
  function showDimCardEn(d, ex) {
    $('dimcard-kicker').textContent = 'Ascend · ' + dimName(d);
    const key = (c) => '<span class="kc"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>' + R.STROKES[c].en;
    if (d === 2) {
      $('dimcard-title').textContent = 'The circle becomes a page · the front';
      $('dimcard-body').innerHTML =
        '<p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrows: now you can move up, down, left and right.</p>' +
        '<p>All ten strokes are open, five more than before: ' + ['T', 'G', 'Z', 'J', 'W'].map(key).join(' · ') + '.</p>' +
        '<p>Each stroke spreads along its own shape, centered on you, but starts as a shadow: finish a character from this level’s list (the Chars button) and your strokes land, harder for characters with more strokes.</p>' +
        '<p>A character needs three strokes or more. You know three; writing one casts a spell (and costs ink). Once you write any character, its cell in the copybook runs a bar, and you can write it again when the bar fills; each kill speeds it up.</p><div class="exrow">' + R.START_CHARS.map(c => ex(c)).join('') + '</div>' +
        '<p>Wrong characters show their stroke order above them: write the character and it is corrected (no ink).</p>' +
        '<p class="dim small">Three levels: the front, the back (through the page), and a Möbius strip, where 塗 waits.</p>';
    } else if (d === 4) {
      $('dimcard-title').textContent = 'The eight cells close: you step inside the tesseract';
      $('dimcard-body').innerHTML = wDiagram() +
        '<p>One more direction, <b>w</b>: <kbd>Y</kbd> toward smaller w, <kbd>U</kbd> toward larger w. <kbd>Q</kbd>/<kbd>E</kbd> still move forward and back, and you can press both.</p>' +
        '<p>What you see clearly is only the <b>3D slice</b> at your own w. Enemies on other w are only <b>ghosts</b> (red below you, blue above): strokes miss them, but writing their character still reaches them.</p>' +
        '<p>When a sweep comes along w, hide in the <b>gold box</b>.</p>' +
        '<p class="dim small">Chapter 4 is a prototype: one level, three waves, 塗 at the end. The ruler at the lower right is w.</p>';
    } else {
      $('dimcard-title').textContent = 'The page folds into a cube around you';
      $('dimcard-body').innerHTML =
        '<p>WASD/arrows still move <b>up, down, left and right</b>; <kbd>Q</kbd> moves forward, <kbd>E</kbd> back (<kbd>Space</kbd>/<kbd>B</kbd> work too).</p>' +
        '<p>Strokes only hit enemies on <b>your own sheet</b> (one step in front or behind): they are circled in red.</p>' +
        '<p>Distant enemies carry four- and five-stroke characters: write one and it flies over to correct the enemy.</p><div class="exrow">' + ex('中') + ex('月') + ex('水') + '</div>' +
        '<p>The top view at the lower right shows how deep each enemy is. This chapter has eight levels: first this cube, and then… you will see.</p>';
    }
  }
  // 日文版的升維卡（v0.7）
  function showDimCardJa(d, ex) {
    $('dimcard-kicker').textContent = '次元を上げる · ' + dimName(d);
    const key = (c) => '<span class="kc"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>' + R.STROKES[c].ja;
    if (d === 2) {
      $('dimcard-title').textContent = '線が一枚の紙に広がる · 表';
      $('dimcard-body').innerHTML =
        '<p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>／矢印キー：上下左右に動けるようになった。</p>' +
        '<p>十画がすべて開き、五つ増えた：' + ['T', 'G', 'Z', 'J', 'W'].map(key).join('　') + '。</p>' +
        '<p>画はあなたを中心にその形のまま広がるが、書いたときは虚の影。この関の字表の字を書き上げると、書いた画が実になってその線の上の敵を打つ。画数が多い字ほど重い。</p>' +
        '<p>字は三画から。三つの字を知っている。書けば技になる（墨を使う）。書いた字は（技でも誤字でも）字帖のその枠にバーが走り、満ちるまで同じ字は書けない。敵を倒すと早まる：</p><div class="exrow">' + R.START_CHARS.map(c => ex(c)).join('') + '</div>' +
        '<p>誤字の頭にはその筆順がある：その字を書けば正される（墨は使わない）。</p>' +
        '<p class="dim small">この章は三つの面：表、裏（紙背に透る）、メビウスの帯（塗がいる）。</p>';
    } else if (d === 4) {
      $('dimcard-title').textContent = '八つの胞が閉じ、超立方体の内側へ';
      $('dimcard-body').innerHTML = wDiagram() +
        '<p>方向がもう一つ、<b>w</b>：<kbd>Y</kbd> で w の小さいほうへ、<kbd>U</kbd> で大きいほうへ。<kbd>Q</kbd>／<kbd>E</kbd> は前後のままで、同時に押せる。</p>' +
        '<p>はっきり見えるのは、いま居る層の<b>三次元の切り口</b>だけ。別の w にいる敵は<b>影</b>になる（赤は w の小さいほう、青は大きいほう）：画は届かないが、字を書けば飛んでいく。</p>' +
        '<p>w に沿って迫る次元下げ：<b>金色の箱</b>に入れ。</p>' +
        '<p class="dim small">第四章はまだ試作：一面三陣、最後に塗。右下の物差しが w。</p>';
    } else {
      $('dimcard-title').textContent = '紙が立ち上がり、立方体の中へ';
      $('dimcard-body').innerHTML =
        '<p>矢印キー（<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>）はこれまでどおり<b>上下左右</b>。<kbd>Q</kbd>で前へ、<kbd>E</kbd>で後ろへ（<kbd>スペース</kbd>／<kbd>B</kbd> でも可）。</p>' +
        '<p>画は<b>自分のいる紙</b>（前後一マス）の上の敵だけを打つ：赤い輪で囲まれたのがそれ。</p>' +
        '<p>遠くの敵は四画・五画の字を背負っている。書けば、字が飛んでいって正す。</p><div class="exrow">' + ex('中') + ex('月') + ex('水') + '</div>' +
        '<p>右下の俯瞰図で、誰がどの深さにいるかわかる。この章は八つの面：まずこの立方体、そのあとは……書き終えてから。</p>';
    }
  }
  // 越南文版的升維卡（v0.12）
  function showDimCardVi(d, ex) {
    $('dimcard-kicker').textContent = 'Thăng chiều · ' + dimName(d);
    const key = (c) => '<span class="kc"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>' + R.STROKES[c].vi;
    if (d === 2) {
      $('dimcard-title').textContent = 'Vòng tròn thành trang giấy · mặt trước';
      $('dimcard-body').innerHTML =
        '<p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / phím mũi tên: giờ đã đi được lên, xuống, trái, phải.</p>' +
        '<p>Mở đủ mười nét, thêm năm nét mới: ' + ['T', 'G', 'Z', 'J', 'W'].map(key).join(' · ') + '.</p>' +
        '<p>Mỗi nét tỏa ra theo đúng hình dáng của nó, lấy bạn làm tâm, nhưng lúc đầu chỉ là bóng: viết trọn một chữ trong bảng chữ của màn này thì các nét mới thành thật, đánh địch trên đường nét ấy; chữ càng nhiều nét đánh càng mạnh.</p>' +
        '<p>Chữ phải từ ba nét trở lên. Bạn biết ba chữ; viết ra là tung chiêu (tốn mực). Viết xong một chữ (chiêu hay chữ sai đều vậy), ô của nó trên hàng thiếp chạy một thanh; thanh đầy mới viết lại chữ đó được. Hạ địch thì thanh chạy nhanh thêm:</p><div class="exrow">' + R.START_CHARS.map(c => ex(c)).join('') + '</div>' +
        '<p>Trên đầu mỗi chữ sai có thứ tự nét của nó: viết đúng chữ ấy là sửa được nó (không tốn mực).</p>' +
        '<p class="dim small">Chương này có ba màn: mặt trước, mặt sau (lực thấu chỉ bối) và dải Möbius, nơi 塗 chờ.</p>';
    } else if (d === 4) {
      $('dimcard-title').textContent = 'Tám ô khép lại, bạn bước vào trong siêu lập phương';
      $('dimcard-body').innerHTML = wDiagram() +
        '<p>Thêm một hướng nữa, <b>w</b>: <kbd>Y</kbd> về phía w nhỏ, <kbd>U</kbd> về phía w lớn. <kbd>Q</kbd>/<kbd>E</kbd> vẫn là tiến lùi, nhấn cùng lúc cũng được.</p>' +
        '<p>Thứ bạn thấy rõ chỉ là <b>lát cắt ba chiều</b> ở đúng tầng w của bạn. Địch ở w khác chỉ còn là <b>bóng</b> (đỏ ở w nhỏ, xanh ở w lớn): nét không đánh tới, nhưng viết chữ của chúng thì chữ vẫn bay tới.</p>' +
        '<p>Khi đợt hạ chiều quét dọc theo w, hãy nấp vào <b>hộp vàng</b>.</p>' +
        '<p class="dim small">Chương 4 còn là bản thử: một màn ba đợt, 塗 ở cuối. Cây thước ở góc dưới bên phải là trục w.</p>';
    } else {
      $('dimcard-title').textContent = 'Trang giấy dựng lên, bạn bước vào khối lập phương';
      $('dimcard-body').innerHTML =
        '<p>Phím mũi tên (<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>) vẫn là <b>lên, xuống, trái, phải</b>; <kbd>Q</kbd> tiến, <kbd>E</kbd> lùi (<kbd>Space</kbd>/<kbd>B</kbd> cũng được).</p>' +
        '<p>Nét chỉ đánh địch trên <b>tờ giấy của bạn</b> (trước sau một ô): những con được khoanh đỏ.</p>' +
        '<p>Địch ở xa mang chữ bốn, năm nét: viết chữ ấy, chữ sẽ bay tới sửa đúng nó.</p><div class="exrow">' + ex('中') + ex('月') + ex('水') + '</div>' +
        '<p>Hình nhìn từ trên ở góc dưới bên phải cho thấy địch nào ở sâu bao nhiêu. Chương này có tám màn: trước hết là khối lập phương này, sau đó thì… viết xong rồi biết.</p>';
    }
  }
  // 四維說明卡的示意圖：一條 w 軸，中間是你這一片（筆打得到），兩邊是影子；底下是按鍵
  function wDiagram() {
    const ghost = (x, ch, col, lab) => '<circle cx="' + x + '" cy="52" r="20" fill="none" stroke="' + col + '" stroke-width="1.6" stroke-dasharray="4 4"/><text x="' + x + '" y="60" text-anchor="middle" font-size="24" fill="' + col + '" opacity=".75">' + ch + '</text><text x="' + x + '" y="92" text-anchor="middle" font-size="12" fill="' + col + '">' + lab + '</text>';
    return '<svg class="wdiag" viewBox="0 0 420 132" role="img" aria-label="' + T('w 軸示意', 'the w axis', 'w 軸の図', 'trục w') + '"' + (EN.on ? ' data-noconv' : '') + '>' +
      '<defs><linearGradient id="wg" x1="0" x2="1"><stop offset="0" stop-color="rgb(180,57,42)" stop-opacity=".45"/><stop offset="1" stop-color="rgb(74,111,143)" stop-opacity=".45"/></linearGradient></defs>' +
      '<rect x="20" y="104" width="380" height="6" rx="3" fill="url(#wg)"/><text x="20" y="126" font-size="12" fill="rgb(180,57,42)">' + T('w 小', 'smaller w', 'w 小', 'w nhỏ') + '</text><text x="400" y="126" text-anchor="end" font-size="12" fill="rgb(74,111,143)">' + T('w 大', 'larger w', 'w 大', 'w lớn') + '</text>' +
      '<rect x="178" y="18" width="64" height="92" rx="4" fill="rgba(180,57,42,.1)" stroke="rgba(180,57,42,.55)"/><text x="210" y="62" text-anchor="middle" font-size="28" fill="#1c1a17">人</text><text x="230" y="38" text-anchor="middle" font-size="15" fill="#34181a">中</text><text x="210" y="98" text-anchor="middle" font-size="11" fill="rgb(180,57,42)">' + T('你這一片', 'your slice', 'あなたの層', 'tầng của bạn') + '</text>' +
      ghost(70, '木', 'rgb(180,57,42)', T('w−3 · 影子', 'w−3 · ghost', 'w−3 · 影', 'w−3 · bóng')) + ghost(350, '月', 'rgb(74,111,143)', T('w+3 · 影子', 'w+3 · ghost', 'w+3 · 影', 'w+3 · bóng')) +
      '<text x="132" y="16" text-anchor="middle" font-size="13" fill="rgb(180,57,42)">' + (TOUCH.on ? 'w− ←' : 'Y ←') + '</text><text x="292" y="16" text-anchor="middle" font-size="13" fill="rgb(74,111,143)">' + (TOUCH.on ? '→ w＋' : '→ U') + '</text></svg>';
  }
  // 章裡新的一關：紙背、莫比烏斯環、超正方體的第二個胞（其餘的胞用橫幅的一句話就夠）
  function showLevelCard(dim, page) {
    const ex = (ch, m) => '<span class="ex"><span class="bigch sm' + (m ? ' mirror' : '') + '">' + ch + '</span>' + seqHtml(R.SEQ[ch]) + meanHtml(ch) + '</span>';
    let kicker = '', title = '', body = '';
    if (EN.ja) {
      if (dim === 2 && page === 1) {
        kicker = '第二章 · 第二面'; title = '裏：紙背に透る';
        body = '<p>表の墨が裏まで透けて、敵の字はみな<b>鏡文字</b>（左右が逆）。何の字か読み取って、ふだんどおり正しい字を書く。</p>' +
          '<div class="exrow">' + ex('口', true) + ex('子', true) + ex('刃', true) + '</div>' +
          '<p>ばらけた筆も逆になる：「丿」は裏では「＼」に見える。<b>右払い</b>（5）でないとその線に当たらない。「乀」は逆に左払い（3）で。</p>' +
          '<p class="dim small">裏では自分で読む：筆順のヒントは近く（六マス以内）でしか出ない。</p>';
      } else if (dim === 2 && page === 2) {
        kicker = '第二章 · 第三面'; title = 'メビウスの帯';
        body = '<p>帯を半回転ひねって端をつなぐ：<b>面も縁も一つだけ</b>。この面には左右の端がなく、画面があなたと一緒に巻く。</p>' +
          '<p>一方向に歩き続けると、一周（32 マス）で元の場所に戻るが<b>上下逆さま</b>。反対側から回ってくる敵の字も逆さま。右上の小さな輪が、あなたと塗の位置。</p>' +
          '<p class="dim small">塗は HP が半分を切ると次元を下げる：墨の線が上から下へ掃き、金色の隙間が一つだけ残る。隙間に逃げ込めばその一掃きは空振り、塗が自分で一層薄れる。塗が赤くなって墨を投げる構えのときがむき出しの時：そのとき打てば、ダメージ二倍。</p>';
      } else if (dim === 3 && page === 1) {
        kicker = '第三章 · 超立方体'; title = '八つの胞';
        body = '<p>さっきの立方体は、<b>超立方体</b>（四次元の立方体、正八胞体）の一つの胞だった。立方体が六つの正方形に囲まれるように、超立方体は八つの立方体に囲まれる。</p>' +
          '<p>残る七つの胞を一つずつ書いていく。胞は先天八卦の名をもち、それぞれに仕掛けがある：雷、水、山、風、火、沢（鏡）。いちばん外の乾（天）には塗：字の盾を書き消せばむき出しになり、ダメージ二倍。右下の超立方体の図が、今いる胞。</p>';
      } else return false;
    } else if (EN.vi) {
      if (dim === 2 && page === 1) {
        kicker = 'Chương 2 · Màn 2'; title = 'Mặt sau: lực thấu chỉ bối';
        body = '<p>Mực mặt trước thấm sang mặt sau, nên chữ trên mình địch đều bị <b>lật ngược</b> (trái phải đảo nhau). Đọc ra đó là chữ gì, rồi viết đúng chữ ấy như thường.</p>' +
          '<div class="exrow">' + ex('口', true) + ex('子', true) + ex('刃', true) + '</div>' +
          '<p>Nét rời cũng bị lật: 丿 ở mặt sau trông như “＼”, phải dùng <b>nét mác</b> (5) mới đánh trúng đường của nó; còn 乀 thì ngược lại, dùng nét phẩy (3).</p>' +
          '<p class="dim small">Ở mặt sau phải tự đọc chữ: gợi ý thứ tự nét chỉ hiện khi ở gần (trong vòng sáu ô).</p>';
      } else if (dim === 2 && page === 2) {
        kicker = 'Chương 2 · Màn 3'; title = 'Dải Möbius';
        body = '<p>Vặn dải giấy nửa vòng rồi nối hai đầu: <b>chỉ còn một mặt, một mép</b>. Màn này không có mép trái phải, màn hình cuộn theo bạn.</p>' +
          '<p>Cứ đi một hướng, hết một vòng (32 ô) bạn về chỗ cũ nhưng <b>lộn ngược</b>; địch vòng từ đầu kia tới, chữ cũng lộn ngược. Vòng nhỏ ở góc trên bên phải cho biết bạn và 塗 đang ở đâu.</p>' +
          '<p class="dim small">Khi máu còn dưới một nửa, 塗 sẽ hạ chiều: một vệt mực quét từ trên xuống, chỉ chừa một khe vàng. Nấp vào khe thì lượt quét ấy hụt, 塗 tự nhạt đi một lớp. Lúc 塗 đỏ lên lấy đà hất mực là lúc nó lộ ra: đánh lúc ấy, sát thương gấp đôi.</p>';
      } else if (dim === 3 && page === 1) {
        kicker = 'Chương 3 · Siêu lập phương'; title = 'Tám ô';
        body = '<p>Khối lập phương vừa rồi là một ô của <b>siêu lập phương</b> (khối lập phương bốn chiều). Siêu lập phương được bao bởi tám khối lập phương, cũng như khối lập phương được bao bởi sáu hình vuông.</p>' +
          '<p>Còn bảy ô nữa, viết lần lượt từng ô. Mỗi ô mang tên một quẻ trong Tiên thiên bát quái và có biến hóa riêng: sấm, nước, núi, gió, lửa, đầm (soi gương); ô ngoài cùng là Càn (trời), nơi 塗 chờ: viết phá khiên chữ là nó lộ ra, đánh lúc ấy sát thương gấp đôi. Hình siêu lập phương ở góc dưới bên phải cho biết bạn đang ở ô nào.</p>';
      } else return false;
    } else if (EN.on) {
      if (dim === 2 && page === 1) {
        kicker = 'Chapter 2 · Level 2'; title = 'The back: through the page';
        body = '<p>Ink from the front bleeds through, so every character on the enemies is <b>mirrored</b>. Read what it is and write the real character.</p>' +
          '<div class="exrow">' + ex('口', true) + ex('子', true) + ex('刃', true) + '</div>' +
          '<p>Stray strokes are mirrored too: a 丿 now lies like a ＼, so strike it with the <b>right-falling</b> stroke (5); a 乀 needs the left-falling stroke (3).</p>' +
          '<p class="dim small">On the back you read on your own: stroke hints appear only within six cells.</p>';
      } else if (dim === 2 && page === 2) {
        kicker = 'Chapter 2 · Level 3'; title = 'The Möbius strip';
        body = '<p>Twist a strip half a turn and join its ends: <b>one side, one edge</b>. There is no left or right border here; the view scrolls with you.</p>' +
          '<p>Walk one way and after one lap (32 cells) you are back where you started, but <b>upside down</b>; enemies coming around the loop look upside down too. The little ring at the upper right shows where you and 塗 are.</p>' +
          '<p class="dim small">Below half HP, 塗 sweeps: a line of ink crosses the strip from top to bottom, leaving one golden gap. Slip through the gap and the sweep is wasted: 塗 fades a layer. When 塗 turns red to wind up a fling, it is exposed: hits land for double damage.</p>';
      } else if (dim === 3 && page === 1) {
        kicker = 'Chapter 3 · The tesseract'; title = 'Eight cells';
        body = '<p>That cube was one cell of a <b>tesseract</b>, the four-dimensional cube, which is bounded by eight cubes the way a cube is bounded by six squares.</p>' +
          '<p>Seven cells to go. Each is named after one of the eight trigrams and has its own twist: thunder, water, mountain, wind, fire, lake (mirrored); the outermost, heaven, holds 塗: write away its shields and it is exposed, taking double damage. The tesseract map at the lower right shows where you are.</p>';
      } else return false;
    } else if (dim === 2 && page === 1) {
      kicker = '第二章 · 第二關'; title = '背面：力透紙背';
      body = '<p>正面的墨透到背面來，敵身上的字都是<b>反的</b>（左右相反）。讀出它是什麼字，照常寫正它。<span class="en" data-noconv>Enemies bleeding through from the front are mirror images. Read them and write the real character.</span></p>' +
        '<div class="exrow">' + ex('口', true) + ex('子', true) + ex('刃', true) + '</div>' +
        '<p>散筆也反了：「丿」在背面看起來是「＼」，要用<b>捺</b>（5）才打得到它那條線；「乀」反過來要用撇（3）。<span class="en" data-noconv>Stray strokes are mirrored too: a 丿 now lies like a 捺, so strike it with key 5.</span></p>' +
        '<p class="dim small">背面讀字靠自己：筆順提示只在近處（六格內）才出現。</p>';
    } else if (dim === 2 && page === 2) {
      kicker = '第二章 · 第三關'; title = '莫比烏斯環';
      body = '<p>紙條扭半圈、頭尾接起來：<b>只剩一面、一條邊</b>。這一關沒有左右的邊，畫面跟著你捲。<span class="en" data-noconv>A strip with a half twist: one side, one edge, no left or right border.</span></p>' +
        '<p>往一個方向一直走，走一圈（三十二格）會回到原處，但<b>上下顛倒</b>；從另一頭繞過來的敵，字也是倒的。右上角的小環標著你與塗在哪裡。<span class="en" data-noconv>Walk one lap and you return upside down; enemies coming around the loop appear flipped.</span></p>' +
        '<p class="dim small">塗命剩一半起會降維：一條墨線從上往下掃，只留一道金色缺口。躲進缺口，那一掃白費，塗自己淡一層。塗泛紅蓄勢要甩墨時是它露出來的時候：那時打它，傷加倍。</p>';
    } else if (dim === 3 && page === 1) {
      kicker = '第三章 · 超正方體'; title = '八個胞';
      body = '<p>剛才那個正方體，是<b>超正方體</b>（四維的正方體，正八胞體）的一個胞。超正方體由八個正方體圍成，就像正方體由六個正方形圍成。<span class="en" data-noconv>That cube was one cell of a tesseract, which is bounded by eight cubes the way a cube is bounded by six squares.</span></p>' +
        '<p>其餘七個胞一個一個寫過去。每個胞照先天八卦取名，各有變化：雷、水、山、風、火、澤（鏡像），最外面的乾（天）是塗：寫掉它的字盾，它就露出來了，那時打它傷加倍。右下角的超正方體標著你在哪一個胞。<span class="en" data-noconv>Seven more cells to go, each with its own twist. The tesseract map shows where you are.</span></p>';
    } else return false;
    $('dimcard-kicker').textContent = kicker; $('dimcard-title').textContent = title; $('dimcard-body').innerHTML = body;
    openPanel('dimcard');
    return true;
  }

  // ---------- 序章面板 ----------
  function svgPath(v, cls) {
    let h = v.fill ? '<path class="' + cls + '" d="' + v.d + '" fill="currentColor"/>' : '<path class="' + cls + '" pathLength="1" d="' + v.d + '" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>';
    if (v.dot) h += '<circle cx="' + v.dot[0] + '" cy="' + v.dot[1] + '" r="' + v.dot[2] + '" fill="currentColor"/>';
    return h;
  }
  // 「同一筆，不同樣子」（v0.13.4，使用者：這部分筆畫形狀需要優化，根據字典裡的案例）：從例字的字典字形（src/kai.js）取那一筆，
  // 整個例字淡淡的（.ghost）、那一筆實墨並照中線描出來；KAI 沒有那個字才用原本手畫的示意筆形
  function varSvg(it) {
    const K = window.KAI && window.KAI[it[2]], n = it[4];
    if (!K || !(n >= 0) || !K.d[n]) return '<svg class="pv sm" viewBox="0 0 100 100">' + svgPath(it[1], 'drawn') + '</svg>';
    return '<svg class="pv sm vk" viewBox="0 0 100 100"><g class="kai" transform="scale(.1)">' + K.d.map((d, i) => i === n ? '' : '<path class="ghost" d="' + d + '" fill="currentColor"/>').join('') + kaiInk(K.d[n], K.m[n], 'vk', true) + '</g></svg>';
  }
  // 一筆放大：起筆處一個圈、收筆處一個箭頭，看得出往哪裡寫
  function bigStroke(code, drawn) {
    const st = R.STROKES[code];
    if (st.dot) return '<svg class="pv" viewBox="0 0 100 100"><path class="' + (drawn ? 'drawn' : 'ghost') + '" d="' + PROLOGUE.V.shortD.d + '" fill="currentColor" transform="translate(-8,-6) scale(1.2)"/></svg>';
    const pts = st.path.map(([a, b]) => [50 + a * 76, 50 + b * 76]);
    const [ax, ay] = pts[pts.length - 2], [bx, by] = pts[pts.length - 1], ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    return '<svg class="pv" viewBox="0 0 100 100">' + inkSvg(code, pts, 15, 'ghost', false, 11) + (drawn ? inkSvg(code, pts, 15, 'inked', true, 11) : '') +
      '<circle class="start" cx="' + pts[0][0] + '" cy="' + pts[0][1] + '" r="5"/><path class="arrow" d="M0 -6 L12 0 L0 6 Z" transform="translate(' + bx + ',' + by + ') rotate(' + ang + ')"/></svg>';
  }
  // 米字格裡的字：寫好的筆是墨（剛寫的那一筆描出來），下一筆亮紅、一閃一閃，其餘淡淡的。
  // v0.13.2 起字形用 AnimCJK 的台灣楷書（src/kai.js：每一筆的輪廓 d 與中線 m，0–1000 的格子；Arphic Public License，習字面板有授權全文），
  // 剛寫的那一筆照它的中線描出來（遮罩跟原本一樣，粗筆沿中線走）；KAI 沒有的字照舊用 PROLOGUE.GLYPHS 的關鍵點畫毛筆
  function kaiInk(d, m, cls, drawn, at, dur) {
    if (!drawn) return '<path class="' + cls + '" d="' + d + '" fill="currentColor"/>';
    const P = m.split(' ').map(q => q.split(',').map(Number)), id = 'ink' + (++maskN), tm = at !== undefined ? ' style="animation-duration:' + dur + 's;animation-delay:' + at.toFixed(2) + 's;animation-fill-mode:both"' : '';
    if (P.length > 1) { const dx = P[1][0] - P[0][0], dy = P[1][1] - P[0][1], n = Math.hypot(dx, dy) || 1; P[0] = [Math.round(P[0][0] - dx / n * 40), Math.round(P[0][1] - dy / n * 40)]; }   // 起筆往回多拉一點，筆頭才不露白
    return '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000"><path class="drawn" pathLength="1" d="M' + P.map(q => q.join(' ')).join('L') + '" fill="none" stroke="#fff" stroke-width="180" stroke-linecap="round" stroke-linejoin="round"' + tm + '/></mask><path class="' + cls + '" d="' + d + '" fill="currentColor" mask="url(#' + id + ')"/>';
  }
  function gridChar(ch, k) {
    const G = PROLOGUE.GLYPHS[ch], K = window.KAI && window.KAI[ch]; if (!G && !K) return '';
    let h = '<svg class="pg" viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" class="grid"/><path class="grid" d="M2 2 L98 98 M98 2 L2 98 M50 2 L50 98 M2 50 L98 50"/>';
    if (K) return h + '<g class="kai" transform="scale(.1)">' + K.d.map((d, i) => kaiInk(d, K.m[i], i < k ? 'done' : i === k ? 'next' : 'todo', i === k - 1)).join('') + '</g></svg>';
    G.forEach((sk, i) => {
      const code = sk[0], pts = sk.slice(1).map(([a, b]) => [a * 100, b * 100]);
      const cls = i < k ? 'done' : i === k ? 'next' : 'todo';
      h += inkSvg(code, pts, code === 'D' ? 10 : 9.5, cls, i === k - 1, 7 + i * 13);
    });
    return h + '</svg>';
  }
  // 寫字的那幾步：旁邊放大該按的那一鍵（第幾筆、哪一鍵、筆名與英文）
  function nextKey(st, v) {
    const seq = R.SEQ[st.ch]; if (v.ok || !seq || v.k >= seq.length) return '';
    const c = seq[v.k], s = R.STROKES[c];
    if (EN.ja) return '<div class="pcol nextk" data-noconv><span class="dim small">' + (v.k + 1) + ' 画目／全 ' + seq.length + ' 画</span><span class="kc big lit"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><span class="nm">' + s.ja + '<small>' + s.name + ' · ' + s.en + '</small></span></div>';
    if (EN.vi) return '<div class="pcol nextk" data-noconv lang="vi"><span class="dim small">nét ' + (v.k + 1) + '/' + seq.length + '</span><span class="kc big lit"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><span class="nm">' + s.vi + '<small>' + s.name + '</small></span></div>';
    if (EN.on) return '<div class="pcol nextk" data-noconv><span class="dim small">stroke ' + (v.k + 1) + ' of ' + seq.length + '</span><span class="kc big lit"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><span class="nm">' + s.en + '<small>' + s.name + ' · ' + s.pinyin + '</small></span></div>';
    return '<div class="pcol nextk"><span class="dim small">第' + cn(v.k + 1) + '筆／共' + cn(seq.length) + '筆<small class="en" data-noconv>stroke ' + (v.k + 1) + ' of ' + seq.length + '</small></span><span class="kc big lit"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><span class="nm">' + s.name + '<small data-noconv>' + s.en + '</small></span></div>';
  }
  function renderPrologue(v) {
    if (!v) { show('prologue', false); ui.barSig = ''; return; }
    show('prologue', true);
    const st = v.step;
    $('pro-step').textContent = T('序章 ', 'Prologue ', '序章 ', 'Mở đầu ') + (v.i + 1) + '／' + v.n;
    $('pro-title').textContent = EN.ja
      ? (st.kind === 'stroke' ? '十画の形' : st.kind === 'variant' ? '同じ画、違う形 · ' + st.titleJa : st.kind === 'rule' ? '筆順 · ' + st.ruleJa : st.kind === 'try' ? '書いてみる · ' + st.ch + '（' + R.MEAN_JA[st.ch][1] + '）' : st.kind === 'write' ? '画を字に組む' : st.kind === 'one' ? '零次元を出る · 「一」を書く' : '零次元 · 点')
      : EN.vi
      ? (st.kind === 'stroke' ? 'Mười nét bút' : st.kind === 'variant' ? 'Một nét, nhiều dáng · ' + st.titleVi : st.kind === 'rule' ? 'Thứ tự nét · ' + st.ruleVi : st.kind === 'try' ? 'Viết thử · ' + st.ch + ' ' + R.MEAN_VI[st.ch][0] + ' – ' + R.MEAN_VI[st.ch][1] : st.kind === 'write' ? 'Ghép nét thành chữ' : st.kind === 'one' ? 'Rời không chiều · viết 一' : 'Không chiều · điểm')
      : EN.on
      ? (st.kind === 'stroke' ? 'The ten strokes' : st.kind === 'variant' ? 'One stroke, many shapes · ' + st.titleEn : st.kind === 'rule' ? 'Stroke order · ' + st.ruleEn : st.kind === 'try' ? 'Try a character · ' + st.ch + ' ' + R.MEAN[st.ch][1] : st.kind === 'write' ? 'Strokes into characters' : st.kind === 'one' ? 'Leaving 0D · write 一' : '0D · the point')
      : (st.kind === 'stroke' ? '十筆的樣子' : st.kind === 'variant' ? '同一筆，不同樣子 · ' + st.title : st.kind === 'rule' ? '筆順 · ' + st.rule : st.kind === 'write' || st.kind === 'try' ? '把筆合成字' : st.kind === 'one' ? '出零維 · 寫「一」' : '零維 · 點');
    $('pro-zh').textContent = st.zh; $('pro-en').textContent = EN.ja ? st.ja : EN.vi ? st.vi || st.en : st.en;
    let h = '';
    const key = (c) => '<span class="kc big' + (v.ok ? ' ok' : '') + '"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>';
    const exCh = (c) => '<span class="exch"><span class="bigch sm">' + c + '</span>' + meanHtml(c, 'mean tiny') + '</span>';
    if (st.kind === 'intro') h = '<span class="bigdot"></span>';
    else if (st.kind === 'stroke') h = bigStroke(st.code, v.ok) + '<div class="pcol">' + key(st.code) + '<span class="nm">' + sName(st.code) + '<small data-noconv>' + T('', R.STROKES[st.code].name + ' · ' + R.STROKES[st.code].pinyin, '', R.STROKES[st.code].name) + '</small></span><span class="exs">' + st.ex.split('').map(exCh).join('') + '</span></div>';
    else if (st.kind === 'variant') h = st.items.map((it, j) => '<div class="var">' + varSvg(it) + '<b>' + T(it[0], st.itemsEn[j][0], st.itemsJa[j][0], (st.itemsVi || st.itemsEn)[j][0]) + '</b>' + exCh(it[2]) + '<span class="dim small">' + T(it[3], st.itemsEn[j][1], st.itemsJa[j][1], (st.itemsVi || st.itemsEn)[j][1]) + '</span></div>').join('') + '<div class="pcol">' + key(st.code) + '<span class="dim small">' + T('都按 ', 'all key ', 'どれも ', 'đều là phím ') + R.STROKES[st.code].key + '</span></div>';
    else if (st.kind === 'one') h = '<div class="pcol"><span class="idiom">' + '九九歸'.split('').map(c => '<span class="bigch faint">' + c + '</span>').join('') + '</span><span class="dim small">' + T('九九歸一 · 歸根到底', 'jiǔ jiǔ guī yī', '九九帰一 · 根本に帰る', '九九歸一 · cửu cửu quy nhất') + '<small class="en" data-noconv>' + T('jiǔ jiǔ guī yī · nine nines return to one', 'nine nines return to one', 'きゅうきゅうきいつ', 'chín chín về một: mọi sự rốt cuộc quy về gốc') + '</small></span></div>' + gridChar(st.ch, v.k) + nextKey(st, v);
    else h = gridChar(st.ch, v.k) + '<div class="pcol"><span class="bigch">' + st.ch + '</span>' + meanHtml(st.ch) + seqHtml(R.SEQ[st.ch], v.k, true) + '</div>' + nextKey(st, v);
    $('pro-vis').innerHTML = h;
    const canNext = st.wait === 'next' || v.ok;
    $('pro-row').classList.toggle('hidden', !canNext);
    const nx = !v.ok && (st.wait === 'key' ? st.code : st.wait === 'write' ? R.SEQ[st.ch][v.k] : null);
    ui.proNext = nx || null;   // 引路的指線指著這一鍵（v0.13.7）
    $('pro-hint').textContent = st.wait === 'next' ? (TOUCH.on ? '' : 'Enter') : nx ? T('按亮著的那一鍵 · press the lit key: ', 'press the lit key: ', '光っているキーを押す：', 'nhấn phím đang sáng: ') + R.STROKES[nx].key : '';
    // v0.14 觸控板寫字：要寫一筆、寫一個字的那幾步多一句（按鍵照舊；上面那一列要寫的時候收著，所以另起一行）
    const ph = $('pro-hand'), hw = HAND.on && !!nx;
    ph.classList.toggle('hidden', !hw);
    if (hw) ph.textContent = st.wait === 'key' ? T('觸控板：照亮著的那一筆的樣子寫，也等於按了那一鍵。', 'Trackpad: drawing the lit stroke’s shape counts as pressing its key.', 'タッチパッド：光っている画の形を書いても、そのキーを押したことになる。', 'Bàn di chuột: vẽ hình nét đang sáng cũng như nhấn phím đó.')
      : T('觸控板：照筆順一筆一筆寫出每一筆的樣子，也算數。', 'Trackpad: drawing each stroke’s shape in order counts too.', 'タッチパッド：筆順どおりに一画ずつ形を書いても数える。', 'Bàn di chuột: vẽ hình từng nét theo thứ tự cũng được tính.');
    ph.toggleAttribute('data-noconv', EN.on);
    ui.barSig = '';
  }

  // 字形的授權全文（v0.13.2）：Arphic Public License 要原樣附著。單檔裡原樣內嵌在 #arphicpl，開發時照 data-src 讀 ARPHICPL.TXT
  function kaiLicense() {
    const pre = $('kai-lic-text'), src = $('arphicpl'), open = pre.classList.contains('hidden');
    pre.classList.toggle('hidden', !open); $('kai-lic').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open || pre.textContent) return;
    const txt = src ? src.textContent.trim() : '';
    if (txt) { pre.textContent = txt; return; }
    if (src && src.dataset.src) fetch(src.dataset.src).then(r => r.text()).then(t => { pre.textContent = t.trim(); }).catch(() => { pre.textContent = 'ARPHICPL.TXT'; });
  }
  $('kai-lic').addEventListener('click', kaiLicense);

  // ---------- 這一關寫得出的字（v0.13.4） ----------
  // 使用者：每一章每一關之前都跳出可以跳過的筆順教程（這一關寫得出的字）；戰鬥畫面多一顆鈕，列出本關寫得出的字，裡面一顆鈕播全部的筆順動畫。
  // 筆寫下去先是虛的，寫成這裡的任何一個字才落實（game.levelChars()）。每一關開頭自動跳出、一開就播；右上「字表」先列字，按「看筆順動畫」再播。
  const LESSON_KEY = 'xieyi.zhan.lesson';
  const lessonAuto = () => { try { return localStorage.getItem(LESSON_KEY) !== 'off'; } catch (e) { return true; } };
  const LESSON_STROKE = 0.42, LESSON_GAP = 0.12;   // 一筆描多久、筆與筆之間停多久（秒）
  // ---- 每關開頭只停一次（v0.13.7，使用者照《墨畫蒼生》的引路要的「甲」）----
  // 原本每一關開頭都跳筆順教程（一卷十七次），有說明卡的關（章卡、背面、莫比烏斯環、八胞）還先跳說明卡、再跳教程，連關兩個框。
  // 改成：有說明卡的關，這一關的字直接併在說明卡裡（mergeLesson）；沒有的關，新字有三個以上才跳筆順教程，一兩個新字只在「字表」旁浮一張小紙籤。
  // 教過的字記在 xieyi.zhan.taught（跟著人，不跟著局）；序章教過五個單筆、一維教程教過十人二卜，算教過
  const TAUGHT_KEY = 'xieyi.zhan.taught', NEW_MODAL = 3;
  function taught() {
    let a = []; try { a = JSON.parse(localStorage.getItem(TAUGHT_KEY) || '[]'); } catch (e) { /* 壞了當沒教過 */ }
    const t = new Set(Array.isArray(a) ? a : []);
    if (Game.hasAch('由點及線') || Game.tutorialDone()) for (const c of '一丨丿丶乀') t.add(c);
    if (Game.tutorialDone()) for (const c of '十人二卜') t.add(c);
    return t;
  }
  function teach(chars) {
    if (!chars || !chars.length || game.drill) return;
    let a = []; try { a = JSON.parse(localStorage.getItem(TAUGHT_KEY) || '[]'); } catch (e) { /* 重寫 */ }
    if (!Array.isArray(a)) a = [];
    let add = false; for (const c of chars) if (a.indexOf(c) < 0) { a.push(c); add = true; }
    if (add) try { localStorage.setItem(TAUGHT_KEY, JSON.stringify(a)); } catch (e) { /* 存不了：下次照樣教 */ }
  }
  function unteach(chars) {   // v0.14.9 「這一關的新字」那張紙籤收著、一次都沒出來就不在玩了：這幾個字當作沒教過，下次再說
    if (!chars || !chars.length || game.drill) return;
    let a = []; try { a = JSON.parse(localStorage.getItem(TAUGHT_KEY) || '[]'); } catch (e) { return; }
    if (!Array.isArray(a)) return;
    const b = a.filter(c => chars.indexOf(c) < 0); if (b.length === a.length) return;
    try { localStorage.setItem(TAUGHT_KEY, JSON.stringify(b)); } catch (e) { /* 存不了：照舊當教過 */ }
  }
  function newChars() { const t = taught(); return game.levelChars().filter(c => !t.has(c)); }
  // ---- v0.14.11 手機上不用紙籤說新字（使用者：「要的 但請一下子就修改好，不要老是返工」）----
  // 手機（觸控、畫面短邊不到 500 點，同 banPhone）上，「這一關的新字」不浮紙籤：右上「字表」鈕的右上角從畫面上緣垂下一枚朱色「新」（CSS 的 ::after，
  // 絕對定位、不佔位置：鈕列不變寬，狀態框、紙都不動），點開字表就收；字表裡這一關的新字排在前面、標「新」。字跟紙籤一樣在說的那一刻就算教過
  // （同一關再來、下一關都不再說，跟紙籤一樣），所以點不點開都不會越積越多、變成跳出筆順教程。電腦、平板照舊浮紙籤。
  // 網址 newslip=1：手機上照舊浮紙籤（冒煙測試量紙籤讓開介面那幾段用）
  const NEW_SLIP = params.get('newslip') === '1';
  const newByMark = () => banPhone() && !NEW_SLIP;
  const levelKey = () => (game.run ? game.slot + '|' + game.run.loop + '.' + game.dim + '.' + game.run.page : '');
  // 記下這一關開頭說過的新字（字表裡排前面、標「新」）；lit：字表鈕上亮「新」。這一關再說一次而沒有新字（說明卡「再看一次教學」）就留著原本記的
  function noteNew(chars, lit) {
    const key = levelKey(); if (!key) return;
    if (!chars.length && ui.newMark && ui.newMark.key === key) return;
    ui.newMark = { key, chars: chars.slice(), lit: !!lit && chars.length > 0 };
  }
  const lvNew = () => (ui.newMark && ui.newMark.key === levelKey() ? ui.newMark.chars : []);
  const newSet = () => new Set(newChars().concat(lvNew()));
  // 每幀：該亮就亮。只在玩的時候（升維、三選一、轉場、回到主頁、起始頁的教程都不亮），而且是記下的那一關；字照現在的語言
  function syncNewMark() {
    const m = ui.newMark, on = !!(m && m.lit && game.state === 'play' && !game.drill && game.dim >= 1 && m.key === levelKey());
    const w = on ? T('新', 'new', '新', 'mới') : '';
    if (ui.newSig === w) return;
    ui.newSig = w;
    const b = $('btn-chars');
    b.classList.toggle('hasnew', on); b.parentElement.classList.toggle('newon', on);   // newon：鈕列不裁掉垂出去的那一截
    if (on) b.dataset.newmark = w; else delete b.dataset.newmark;
  }
  // 沒有說明卡的關：新字三個以上才跳筆順教程；一兩個（或勾了不自動跳出）只浮一張小紙籤指著「字表」（v0.14.11 手機上改成字表鈕亮「新」）
  function levelLesson() {
    const nw = newChars(); if (!nw.length) return;
    if (nw.length >= NEW_MODAL && lessonAuto()) { noteNew(nw); openLesson('auto'); return; }
    teach(nw);
    if (newByMark()) { noteNew(nw, true); return; }
    noteNew(nw);
    const d = slip(T('這一關的新字：' + nw.join(' ') + '。右上「字表」看筆順。', 'New this level: ' + nw.join(' ') + '. See their stroke order under Chars, top right.', 'この関の新しい字：' + nw.join(' ') + '。右上の「字表」で筆順を。', 'Chữ mới ở màn này: ' + nw.join(' ') + '. Xem thứ tự nét ở «Bảng chữ» trên bên phải.'), $('btn-chars'), 'newchars');
    if (d) d._chars = nw;   // v0.14.9 一次都沒出來就收掉時，這幾個字還回去（unteach）
  }
  // 說明卡開著時，這一關的字併進卡裡（一開就描筆順）；force：暫停面板「再看一次教學」叫的
  function mergeLesson(force) {
    if ((!force && !ui.lessonDue) || ui.panel !== 'dimcard' || game.dim < 1 || !game.run) return;
    ui.lessonDue = false;
    const chars = game.levelChars(); if (!chars.length) return;
    noteNew(newChars());   // v0.14.11 記下這一關的新字：之後點開字表照樣排在前面、標「新」
    const nw = newSet(), play = !reduceMotion(), old = $('dimcard-body').querySelector('.cardchars');
    if (old) old.remove();
    const box = document.createElement('div'); box.className = 'cardchars';
    box.innerHTML = '<h3>' + T('這一關寫得出的字', 'Characters for this level', 'この関で書ける字', 'Chữ viết được ở màn này') + '<span class="dim small">' + T('寫成其中一個字，筆才落實', 'finish one and your strokes land', 'どれかを書き上げると画が実になる', 'viết xong một chữ thì nét mới thành thật') + '</span></h3>' +
      '<div class="lgrid mini">' + chars.map((ch, k) => lessonCard(ch, play, k, nw.has(ch)).html).join('') + '</div>';
    if (game.dim === 1) box.querySelector('h3 .dim').textContent = T('照面前那個敵的字寫', 'write the one in front of you', '目の前の敵の字を書く', 'viết chữ của địch trước mặt');
    box.toggleAttribute('data-noconv', EN.on);
    $('dimcard-body').appendChild(box);
    teach(chars);
    if (ui.newMark) ui.newMark.lit = false;   // v0.14.11 卡上看得到這一關的字、新字標著「新」（暫停面板「再看一次教學」再開的卡也是）：字表鈕上的「新」一起收掉
  }
  function lessonCard(ch, play, k, isNew) {
    const K = window.KAI && window.KAI[ch], seq = R.SEQ[ch] || '';
    let h = '<svg class="pg lg" viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" class="grid"/><path class="grid" d="M2 2 L98 98 M98 2 L2 98 M50 2 L50 98 M2 50 L98 50"/>', end = 0;
    if (K) {
      let t = 0.2 + (k % 8) * 0.1;   // 每張卡錯開一點起筆
      h += '<g class="kai" transform="scale(.1)">' + K.d.map((d, i) => { if (!play) return '<path class="done" d="' + d + '" fill="currentColor"/>'; const out = '<path class="todo" d="' + d + '" fill="currentColor"/>' + kaiInk(d, K.m[i], 'done', true, t, LESSON_STROKE); t += LESSON_STROKE + LESSON_GAP; return out; }).join('') + '</g>';
      end = t;
    } else h += '<text x="50" y="72" text-anchor="middle" font-size="64" class="done" fill="currentColor">' + ch + '</text>';
    h += '</svg>';
    const spell = game.dim === 2 && game.run && game.run.learned.indexOf(ch) >= 0;
    return { end, html: '<div class="lcard' + (spell ? ' spell' : '') + (isNew ? ' new' : '') + '" data-ch="' + ch + '">' + (isNew ? '<i class="lnew">' + T('新', 'new', '新', 'mới') + '</i>' : '') + h + '<div class="lc"><b>' + ch + '</b>' + (spell ? '<i class="ltag" data-noconv>' + T('招 · 耗墨 ' + R.cost(seq, game.boon('心正')), 'spell · ink ' + R.cost(seq, game.boon('心正')), '技 · 墨 ' + R.cost(seq, game.boon('心正')), 'chiêu · mực ' + R.cost(seq, game.boon('心正'))) + '</i>' : '') + '</div>' + meanHtml(ch, 'mean tiny') + seqHtml(seq, 0) + '</div>' };
  }
  let lessonMode = 'auto', lessonEndT = 0;
  function renderLesson(play) {
    const all = game.levelChars(), grid = $('lesson-grid'), nw = newSet();
    const chars = all.filter(c => nw.has(c)).concat(all.filter(c => !nw.has(c)));   // v0.14.11 這一關的新字排在前面
    let end = 0;
    grid.innerHTML = chars.map((ch, k) => { const c = lessonCard(ch, play, k, nw.has(ch)); end = Math.max(end, c.end); return c.html; }).join('');
    $('lesson-title').textContent = T('這一關寫得出的字', 'Characters for this level', 'この関で書ける字', 'Chữ viết được ở màn này');
    $('lesson-sub').textContent = game.run ? where(game.run.loop, game.dim, game.run.page) : '';
    $('lesson-lead').textContent = game.dim === 1
      ? T('照面前那個敵身上的字，一筆一筆寫對，就正了它。', 'Write the character on the enemy in front of you, stroke by stroke, to set it right.', '目の前の敵の字を一画ずつ正しく書けば、その敵を正せる。', 'Viết đúng từng nét chữ trên mình địch trước mặt là sửa được nó.')
      : T('筆寫下去先是虛的；寫成下面任何一個字，寫過的筆才落實、打出去，字越多筆打得越重。', 'Strokes start as shadows. Finish any character below and they land for real; the more strokes, the harder they hit.', '画は書いたときは虚。下のどれかの字を書き上げると、書いた画が実になって当たる。画数が多いほど重い。', 'Nét viết ra lúc đầu chỉ là bóng. Viết trọn bất kỳ chữ nào dưới đây thì các nét mới thành thật và đánh ra; chữ càng nhiều nét đánh càng mạnh.');
    const list = lessonMode === 'list';
    $('lesson-go').textContent = list ? T('回去', 'Back', '戻る', 'Quay lại') : play ? T('跳過', 'Skip', 'スキップ', 'Bỏ qua') : T('開打', 'Fight', '始める', 'Vào trận');
    $('lesson-play').textContent = play ? T('再播一次', 'Play again', 'もう一度', 'Xem lại') : T('看筆順動畫', 'Watch stroke order', '筆順アニメを見る', 'Xem thứ tự nét');
    $('lesson-off-t').textContent = T('之後每一關開頭不自動跳出（右上「字表」隨時看得到）', 'Don’t show this at the start of each level (the Chars button at the top right still opens it)', '次の関からは自動で出さない（右上の「字表」でいつでも見られる）', 'Không tự hiện ở đầu mỗi màn nữa (nút «Bảng chữ» ở trên bên phải vẫn mở được)');
    $('lesson-off').checked = !lessonAuto();
    ['lesson-title', 'lesson-sub', 'lesson-lead', 'lesson-go', 'lesson-play', 'lesson-off-t'].forEach(id => $(id).toggleAttribute('data-noconv', EN.on));
    clearTimeout(lessonEndT);
    if (play && !list && !reduceMotion()) lessonEndT = setTimeout(() => { if (ui.panel === 'lesson' && lessonMode === 'auto') $('lesson-go').textContent = T('開打', 'Fight', '始める', 'Vào trận'); }, end * 1000);
    else if (!list) $('lesson-go').textContent = T('開打', 'Fight', '始める', 'Vào trận');
  }
  const reduceMotion = () => MOTION.less();   // v0.13.24 暫停面板「畫面動態」選過就照選的（src/motion.js）
  function openLesson(mode) {
    if (!game.run || game.dim < 1) return;
    lessonMode = mode; renderLesson(mode === 'auto'); openPanel('lesson'); teach(game.levelChars());
    if (ui.newMark) ui.newMark.lit = false;   // v0.14.11 點開了：字表鈕上的「新」收掉
    $('lesson-off').closest('label').classList.toggle('hidden', mode === 'list');
  }
  $('lesson-go').addEventListener('click', () => closePanel());
  $('lesson-play').addEventListener('click', () => renderLesson(true));
  $('lesson-off').addEventListener('change', (e) => { try { localStorage.setItem(LESSON_KEY, e.target.checked ? 'off' : 'on'); } catch (err) { /* 存不了：照舊每關跳 */ } });
  $('btn-chars').addEventListener('click', () => { if (ui.panel === 'lesson') closePanel(); else openLesson('list'); });

  // ---------- 習字（v0.8） ----------
  // 字表只在換語言、第一次開時重畫；選到的字、寫過幾次每次都更新
  function renderPractice() {
    const v = PRACTICE.view(); if (!v) return;
    const list = $('prac-list');
    const lsig = EN.lang + (PRACTICE.extraOpen() ? '+x' : '');
    if (list.dataset.lang !== lsig || !list.children.length) {
      list.dataset.lang = lsig; list.innerHTML = '';
      for (const grp of PRACTICE.groups()) {
        const h = document.createElement('h3'); h.textContent = grp.x ? T('十三筆（I O P）', 'Thirteen strokes (I O P)', '十三画（I O P）', 'Mười ba nét (I O P)') : T(cn(grp.n) + '筆', grp.n + (grp.n > 1 ? ' strokes' : ' stroke'), grp.n + ' 画', grp.n + ' nét'); list.appendChild(h);
        const box = document.createElement('div'); box.className = 'pchars';
        for (const ch of grp.chars) { const b = document.createElement('button'); b.className = 'pch ghost'; b.dataset.ch = ch; b.innerHTML = '<span class="c">' + ch + '</span><span class="n"></span>'; box.appendChild(b); }
        list.appendChild(box);
      }
    }
    for (const b of list.querySelectorAll('.pch')) {
      const ch = b.dataset.ch, n = PRACTICE.count(ch), m = EN.on && EN.meanOf(ch);
      b.classList.toggle('on', ch === v.ch); b.classList.toggle('done', n > 0); b.querySelector('.n').textContent = n ? String(n) : '';
      b.title = (m ? ch + ' ' + m[0] + (EN.ja ? '／' : ' · ') + m[1] + (EN.vi && m[2] ? ' (' + m[2] + ')' : '') + ' · ' : ch + ' · ') + seqNamesT(R.SEQ[ch]) + (n ? T('（寫過 ' + n + ' 次）', ' (written ' + n + '×)', '（' + n + ' 回）', ' (đã viết ' + n + ' lần)') : '');
    }
    const seq = v.seq;
    let h = gridChar(v.ch, v.k) + '<div class="pcol"><span class="bigch">' + v.ch + '</span>' + meanHtml(v.ch) + wordHtml(v.ch) + seqHtml(seq, v.k, true) + '</div>';
    h += v.ok ? '<div class="pcol nextk"><span class="dim small">' + T('共' + cn(seq.length) + '筆', seq.length + ' strokes', '全 ' + seq.length + ' 画', seq.length + ' nét') + '</span><span class="okmark">' + T('正', '正', '正', '正') + '</span><span class="dim small">' + T('第 ' + v.count + ' 次', 'time ' + v.count, v.count + ' 回目', 'lần ' + v.count) + '</span></div>' : nextKey({ ch: v.ch }, v);
    $('prac-vis').innerHTML = h;
    $('prac-keys').className = 'pkeys' + (v.ok ? ' ok' : '');
    $('prac-keys').innerHTML = (PRACTICE.extraOpen() ? R.STROKE_ALL : R.STROKE_ORDER).map(c => { const s = R.STROKES[c]; return '<button class="pk' + (!v.ok && seq[v.k] === c ? ' next' : '') + '" data-code="' + c + '" title="' + s.key + '：' + sName(c) + '"><b>' + s.key + '</b>' + strokeSvg(c) + '<span' + (EN.on ? ' data-noconv' : '') + '>' + T(s.name, s.short, s.shortJa, s.shortVi) + '</span></button>'; }).join('');
    const hint = $('prac-hint');
    hint.className = v.ok ? 'ok' : v.wrong ? 'wrong' : '';
    hint.textContent = v.ok && TOUCH.on   // 觸控（v0.13）：沒有 Enter 與方向鍵，講底下那排鈕
      ? T('寫好了：「' + v.ch + '」第 ' + v.count + ' 次。「再寫一次」再寫，底下的 ← → 換一個字。', 'Done: ' + v.ch + ', time ' + v.count + '. Tap Write again, or the ← → buttons for another character.', '書けた：「' + v.ch + '」' + v.count + ' 回目。「もう一度」で書き直し、下の ← → で別の字。', 'Xong: ' + v.ch + ', lần ' + v.count + '. Chạm «Viết lại» để viết lại, nút ← → bên dưới để đổi chữ.')
      : v.ok
      ? T('寫好了：「' + v.ch + '」第 ' + v.count + ' 次。Enter 再寫一次，← → 換一個字。', 'Done: ' + v.ch + ', time ' + v.count + '. Enter to write it again, ← → for another character.', '書けた：「' + v.ch + '」' + v.count + ' 回目。Enter でもう一度、← → で別の字。', 'Xong: ' + v.ch + ', lần ' + v.count + '. Enter để viết lại, ← → để đổi chữ.')
      : v.wrong
      ? T('這是' + R.STROKES[v.wrong].name + '（' + R.STROKES[v.wrong].key + '）；「' + v.ch + '」的第' + cn(v.k + 1) + '筆是' + R.STROKES[seq[v.k]].name + '，按亮著的 ' + R.STROKES[seq[v.k]].key, 'That was ' + R.STROKES[v.wrong].en + ' (key ' + R.STROKES[v.wrong].key + '); stroke ' + (v.k + 1) + ' of ' + v.ch + ' is ' + R.STROKES[seq[v.k]].en + ': press the lit key ' + R.STROKES[seq[v.k]].key, 'それは' + R.STROKES[v.wrong].ja + '（' + R.STROKES[v.wrong].key + '）。「' + v.ch + '」の' + (v.k + 1) + '画目は' + R.STROKES[seq[v.k]].ja + '：光っている ' + R.STROKES[seq[v.k]].key + ' を押す', 'Đó là nét ' + R.STROKES[v.wrong].vi + ' (phím ' + R.STROKES[v.wrong].key + '); nét thứ ' + (v.k + 1) + ' của ' + v.ch + ' là nét ' + R.STROKES[seq[v.k]].vi + ': nhấn phím đang sáng ' + R.STROKES[seq[v.k]].key)
      : HAND.on   // v0.14 觸控板寫字
      ? T('照筆順按鍵，或在米字格上照亮著的那一筆的樣子寫；寫到第' + cn(v.k + 1) + '筆。', 'Press the keys in stroke order, or draw the lit stroke’s shape on the grid; stroke ' + (v.k + 1) + ' next.', '筆順どおりにキーを押すか、マス目に光っている画の形を書く。次は ' + (v.k + 1) + ' 画目。', 'Nhấn phím theo thứ tự nét, hoặc vẽ hình nét đang sáng lên ô chữ; tiếp theo là nét thứ ' + (v.k + 1) + '.')
      : T('照筆順按鍵，寫到第' + cn(v.k + 1) + '筆。', 'Press the keys in stroke order; stroke ' + (v.k + 1) + ' next.', '筆順どおりにキーを押す。次は ' + (v.k + 1) + ' 画目。', 'Nhấn phím theo thứ tự nét; tiếp theo là nét thứ ' + (v.k + 1) + '.');
    $('prac-count').textContent = T('寫過 ' + PRACTICE.total() + '／' + PRACTICE.ORDER.length + ' 個字', PRACTICE.total() + ' of ' + PRACTICE.ORDER.length + ' characters written', '書いた字 ' + PRACTICE.total() + '／' + PRACTICE.ORDER.length, 'Đã viết ' + PRACTICE.total() + '/' + PRACTICE.ORDER.length + ' chữ');   // 十筆的八十九字（臨池學書照它）
  }
  function openPractice(ch) { PRACTICE.open(ch); renderPractice(); openPanel('practice'); }

  // ---------- 筆跡欄、字列 ----------
  function renderBrush() {
    const sig = game.dim + '|' + EN.on + '|' + game.buf.join('');
    if (sig === ui.bufSig && $('brush').children.length) return;
    ui.bufSig = sig;
    const box = $('brush'); box.innerHTML = '';
    if (!game.buf.length) { const e = document.createElement('div'); e.className = 'sk empty' + (EN.lang === 'en' ? ' w' : ''); e.textContent = T('筆', 'ink', '筆', 'bút'); e.title = T('筆跡', 'your strokes', '筆跡', 'nét bút'); box.appendChild(e); }
    for (const c of game.buf) { const e = document.createElement('div'); e.className = 'sk'; e.innerHTML = strokeSvg(c); e.title = sName(c); box.appendChild(e); }
    const gb = document.createElement('div'); gb.className = 'gapbar'; gb.id = 'gapbar'; box.appendChild(gb);
    renderCopybook();
  }
  // 一維：左右最前面的字；二維：已識的招與眼前的錯字；三維：寫得到的敵
  function renderCopybook() {
    if (!game.run || !game.p) return;
    let cands = game.candidates();
    if (cands.length > 10) cands = cands.slice(0, 10);
    const ink = game.p.ink, xin = game.boon('心正');
    const sig = game.dim + '|' + EN.on + '|' + cands.map(c => c.ch + c.k + (c.facing ? 'f' : '') + (c.spell && ink < R.cost(c.seq, xin) ? 'p' : '') + (game.cdLeft(c.ch) > 0 ? 'c' : '')).join('');
    if (sig === ui.lastSig) { syncCool(); if (ui.bookFit !== bookKey()) fitBook(); return; }
    ui.lastSig = sig;
    const box = $('copybook'); box.innerHTML = '';
    box.classList.toggle('nokey', game.dim === 4);   // 四維只顯示字和筆順，不寫鍵號（v0.13.5 使用者定）
    if (game.dim === 1 && !cands.length) { box.innerHTML = '<span class="dim small">' + (game.tutor ? '' : T('左右沒有敵', 'No enemy on either side', '左右に敵がいない', 'Hai bên không có địch')) + '</span>'; return; }
    for (const c of cands) {
      const e = document.createElement('div');
      e.className = 'cb' + (c.k > 0 && c.k < c.seq.length ? ' live' : '') + (c.k === c.seq.length ? ' done' : '') + (c.spell && ink < R.cost(c.seq, xin) ? ' poor' : '') + (game.dim >= 2 ? ' cd' : '') + (game.cdLeft(c.ch) > 0 ? ' cooling' : '') + (performance.now() - (ui.readyAt[c.ch] || -1e9) < 500 ? ' ready' : '') + (c.foe && !c.spell ? ' foe' : '') + (c.side && !c.facing ? ' away' : '');
      const side = c.side ? '<span class="side">' + (c.side < 0 ? '←' : '→') + '</span>' : '';
      const mn = EN.on && EN.meanOf(c.ch);
      e.innerHTML = side + '<span class="c">' + c.ch + '</span>' + (mn ? '<span class="mean tiny" data-noconv>' + (EN.vi ? mn[0] : mn[1]) + '</span>' : '') + seqHtml(c.seq, c.k) + (game.dim >= 2 ? '<span class="cool"><i></i></span>' : '');   // v0.13.13 寫過的字：這一格的條跑完才能再寫
      e.dataset.ch = c.ch;
      e.title = c.spell ? T(R.CHARS[c.ch].desc + '（耗墨 ' + R.cost(c.seq, xin) + '；寫過要等這一格的條跑完）' + (c.foe ? '；眼前也有這個錯字' : ''), EN.chEn(c.ch) + ': ' + R.CHARS[c.ch].descEn + ' (costs ' + R.cost(c.seq, xin) + ' ink; once written, wait for this cell’s bar)' + (c.foe ? '; a wrong ' + c.ch + ' is also in reach' : ''), EN.chEn(c.ch) + '：' + R.CHARS[c.ch].descJa + '（墨 ' + R.cost(c.seq, xin) + '。書いたらこの枠のバーが満ちるまで待つ）' + (c.foe ? '。近くに同じ誤字もいる' : ''), EN.chEn(c.ch) + ': ' + R.CHARS[c.ch].descVi + ' (tốn ' + R.cost(c.seq, xin) + ' mực; viết xong phải chờ thanh của ô này đầy)' + (c.foe ? '; gần đây cũng có một chữ ' + c.ch + ' viết sai' : '')) : T('寫出這個字，就正了這個敵', 'Write ' + EN.chEn(c.ch) + ' to correct this enemy', EN.chEn(c.ch) + ' を書けば、この敵を正せる', 'Viết ' + EN.chEn(c.ch) + ' để sửa đúng con địch này');
      box.appendChild(e);
    }
    syncCool(); fitBook();
  }
  // v0.13.22 字帖擺不下一排時平均分排，不折成「九格加一格」：照樣式表的寬排出幾排，再找排得下同樣幾排的最窄寬，寫進 --cbw（#copybook.even）。
  // 量的是真的排出來幾排（每一格寬不一樣：外語的字義、筆順長短），不換算座標，縮放、轉向都不用管；只管電腦，觸控橫拿字帖是一排可捲
  const bookKey = () => VW() + 'x' + VH() + '|' + EN.lang;
  function fitBook() {
    const box = $('copybook');
    ui.bookFit = bookKey();
    box.classList.remove('even'); box.style.removeProperty('--cbw');
    const cells = [...box.children].filter(e => e.classList.contains('cb'));
    if (TOUCH.on || cells.length < 3 || !box.offsetParent) return;
    const rowsAt = () => new Set(cells.map(e => e.offsetTop)).size;
    const rows = rowsAt(); if (rows < 2) return;
    let lo = 0, hi = Math.ceil(parseFloat(getComputedStyle(box).maxWidth) || box.offsetWidth);
    box.classList.add('even'); box.style.setProperty('--cbw', hi + 'px');
    if (rowsAt() > rows) { box.classList.remove('even'); box.style.removeProperty('--cbw'); return; }   // 量不準就照舊
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; box.style.setProperty('--cbw', mid + 'px'); if (rowsAt() > rows) lo = mid; else hi = mid; }
    box.style.setProperty('--cbw', hi + 'px');
  }
  // v0.13.13 字帖每一格的進度條：每一幀照 game.cdLeft 畫（格子不重畫，只改寬）；跑完時那一格閃一下（game 送 'ready'）
  function syncCool() {
    const full = game.run && game.dim >= 2 ? game.cdFull() : 0;
    for (const e of $('copybook').children) {
      const ch = e.dataset && e.dataset.ch, i = ch && e.querySelector('.cool i'); if (!i) continue;
      const left = game.cdLeft(ch), on = left > 0 && full > 0;
      if (e.classList.contains('cooling') !== on) e.classList.toggle('cooling', on);
      if (on) i.style.width = (100 * U.clamp(1 - left / full, 0, 1)).toFixed(1) + '%';
    }
  }
  function renderReward(offers) {
    show('reward', true);
    $('reward-title').textContent = where(game.run.loop, game.dim, game.run.page) + T(' · 寫完', ' · cleared', ' · 書き終えた', ' · xong');
    $('reward-sub').innerHTML = T((game.dim >= 3 ? '悟一門筆法：' : '識一個字，或悟一門筆法：') + '三選一。點一張，或按 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>。', (game.dim >= 3 ? 'Learn a technique' : 'Learn a character or a technique') + ': pick one of three. Click a card or press <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>.', (game.dim >= 3 ? '筆法を一つ悟る：' : '字を一つ覚えるか、筆法を一つ悟る：') + '三つから一つ。札を押すか、<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>。', (game.dim >= 3 ? 'Ngộ một bút pháp' : 'Học một chữ, hoặc ngộ một bút pháp') + ': chọn một trong ba. Nhấn vào một thẻ hoặc nhấn <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>.');
    const box = $('reward-cards'); box.innerHTML = '';
    offers.forEach((o, i) => {
      const d = document.createElement('div'); d.className = 'card';
      if (o.kind === 'char') {
        const c = R.CHARS[o.ch], seq = R.SEQ[o.ch];
        d.innerHTML = '<span class="kind">' + T('識字', 'Character', '識字', 'Học chữ') + '</span><kbd class="key">' + (i + 1) + '</kbd><div class="big">' + o.ch + '</div>' + meanHtml(o.ch) + seqHtml(seq) + '<div class="seqn">' + seqNamesT(seq) + T(' · ' + seq.length + ' 筆 · 耗墨 ', ' · ' + seq.length + ' strokes · ink ', ' · ' + seq.length + ' 画 · 墨 ', ' · ' + seq.length + ' nét · mực ') + R.cost(seq, game.boon('心正')) + '</div><div class="desc">' + T(c.desc, c.descEn, c.descJa, c.descVi) + '</div>';
      } else {
        const b = R.BOONS[o.name], lv = game.boon(o.name);
        d.innerHTML = '<span class="kind">' + T('悟', 'Technique', '悟', 'Ngộ') + '</span><kbd class="key">' + (i + 1) + '</kbd><div class="big word">' + T(o.name, b.en, b.ja, b.vi) + '</div><div class="seqn">' + T('第 ' + (lv + 1) + '／' + b.max + ' 層', o.name + ' · level ' + (lv + 1) + ' of ' + b.max, '第 ' + (lv + 1) + '／' + b.max + ' 段', o.name + ' · tầng ' + (lv + 1) + '/' + b.max) + '</div><div class="desc">' + T(b.desc, b.descEn, b.descJa, b.descVi) + '</div>';
      }
      d.tabIndex = 0; d.setAttribute('role', 'button');
      d.addEventListener('click', () => game.choose(i));
      d.addEventListener('keydown', (ev) => { if (ev.code === 'Enter') { ev.stopPropagation(); game.choose(i); } });
      box.appendChild(d);
    });
  }
  function renderBook() {
    const box = $('book-list'); box.innerHTML = '';
    const learned = new Set(game.run ? game.run.learned : R.START_CHARS), xin = game.boon('心正');
    const sec = (title, en, ja, vi) => { const h = document.createElement('h3'); h.innerHTML = EN.on ? '<span data-noconv>' + T(title, en, ja, vi) + '</span>' : title + ' <span class="en small" data-noconv>' + en + '</span>'; box.appendChild(h); const g = document.createElement('div'); g.className = 'bookgrid'; box.appendChild(g); return g; };
    const item = (grid, ch, desc, cls) => { const m = EN.on && EN.meanOf(ch); const d = document.createElement('div'); d.className = 'bk' + (cls ? ' ' + cls : ''); d.innerHTML = '<div class="c">' + ch + '</div><div class="s">' + seqHtml(R.SEQ[ch]) + '</div><div class="d"' + (EN.on ? ' data-noconv' : '') + '>' + (m ? '<b>' + m[0] + '</b>' + (EN.ja ? '／' : ' · ') + m[1] + (EN.vi && m[2] ? ' · <i>' + m[2] + '</i>' : '') + '<br>' : '') + desc + '</div>'; grid.appendChild(d); };
    const g1 = sec('一維的字', 'The Line: 1–3 strokes', '線の字（1〜3 画）', 'Đường: chữ 1–3 nét');
    for (const ch of R.LINE.arcs.map(a => a.chars).join('')) item(g1, ch, seqNamesT(R.SEQ[ch]), '');   // 起一筆、承兩筆、合三筆（v0.10）
    const g2 = sec('二維的招', 'The Page: your spells (3+ strokes)', '面の技（3 画以上）', 'Mặt: chữ chiêu của bạn (từ 3 nét)');
    const all = Object.keys(R.CHARS).sort((a, b) => (learned.has(b) - learned.has(a)) || R.SEQ[a].length - R.SEQ[b].length);
    for (const ch of all) item(g2, ch, T(R.CHARS[ch].desc, R.CHARS[ch].descEn, R.CHARS[ch].descJa, R.CHARS[ch].descVi) + (learned.has(ch) ? T('（耗墨 ' + R.cost(R.SEQ[ch], xin) + '）', ' (ink ' + R.cost(R.SEQ[ch], xin) + ')', '（墨 ' + R.cost(R.SEQ[ch], xin) + '）', ' (mực ' + R.cost(R.SEQ[ch], xin) + ')') : T('（未識）', ' (not learned yet)', '（未習得）', ' (chưa học)')), learned.has(ch) ? '' : 'unknown');
    const g3 = sec('三維的字', 'The Solid: enemy characters (4–5 strokes)', '立体の字（敵の字、4〜5 画）', 'Khối: chữ trên mình địch (4–5 nét)');
    for (const ch of R.SPACE.chars4 + R.SPACE.chars5) item(g3, ch, seqNamesT(R.SEQ[ch]), '');
    if (game.extraOn() || Game.x13Done()) {   // v0.11 十三筆：教過以後才列（通透、爐火純青的三維、四維出這些字）
      const g4 = sec('三維的字 · 十三筆（I O P）', 'The Solid on Advanced and Mastery: with keys I O P', '立体の字 · 十三画（I O P、上級・達人）', 'Khối ở mức Thông thấu, Lô hỏa thuần thanh: thêm phím I O P');
      for (const ch of R.SPACE.chars4x + R.SPACE.chars5x) item(g4, ch, seqNamesT(R.SEQ[ch]) + (ch === '出' ? T('（照台灣筆順：先寫中豎）', ' (Taiwan order: middle stroke first)', '（台湾の筆順：中の縦から）', ' (thứ tự nét Đài Loan: sổ giữa viết trước)') : ''), '');
    }
  }
  // 筆陣圖的十筆：中文、英文、日文、越南文那四份各畫一次（.zh-only／.en-only／.ja-only／.vi-only 由 CSS 切換）
  function renderHelp() {
    // 觸控（v0.13）：最上面一段講觸控怎麼操作（只在觸控時露出來）
    const ht = $('help-touch'); ht.innerHTML = T('<b>觸控</b>：手機橫著拿。左下的搖桿走（一維、二維也可以按住紙面拖）；筆盤 1 到 0 一按一筆，十三筆時多 I、O、P；「閃」閃開一下。三維按著「前」「後」前後走，四維「w−」「w＋」沿 w 走。三維、四維拖紙面是偷看。暫停在右上。',
      '<b>Touch</b>: hold the phone sideways. The stick at lower left moves you (in 1D and 2D you can also press and drag on the page); tap 1–0 on the pad, one stroke per tap, plus I, O and P when thirteen strokes are open; Dash dodges. In 3D hold Fwd or Back; in 4D w− and w+ move along w. In 3D and 4D, dragging the page lets you peek around. Pause is at the top right.',
      '<b>タッチ</b>：スマホは横向きで持つ。左下のスティックで移動（一次元・二次元は紙面を押したままなぞってもいい）。筆盤の 1–0 を一回押すと一画、十三画のときは I・O・P も。「回避」でかわす。三次元は「前」「後」を押している間に前後へ、四次元は「w−」「w＋」で w に沿って動く。三次元・四次元で紙面をなぞると見回せる。一時停止は右上。',
      '<b>Cảm ứng</b>: cầm ngang điện thoại. Cần điều khiển ở góc dưới bên trái để đi (một và hai chiều cũng có thể giữ và kéo trên trang giấy); chạm 1–0 trên bàn phím nét, mỗi lần một nét, có thêm I, O, P khi mở mười ba nét; «Né» để lướt né. Ba chiều giữ «Tiến», «Lùi»; bốn chiều «w−», «w+» để đi theo w. Ở ba và bốn chiều, kéo trang giấy để nhìn quanh. Tạm dừng ở góc trên bên phải.');
    ht.toggleAttribute('data-noconv', EN.on);
    renderFoes();
    const [zh, en, jp, vn] = document.querySelectorAll('#help .help-strokes'), xs = Game.x13Done() ? '1' : '';
    if (zh.children.length && zh.dataset.x13 === xs) return;
    zh.dataset.x13 = xs;
    const ALL = xs ? R.STROKE_ALL : R.STROKE_ORDER;   // v0.11：教過十三筆以後，筆陣圖也列 I O P 三筆
    vn.innerHTML = '<div class="strokegrid">' + ALL.map(c => { const s = R.STROKES[c]; return '<div class="st"><span class="kc big"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><div><b>' + s.vi + '</b> <small class="dim">' + s.name + '</small><br><span class="small">' + s.howVi + '</span><br><span class="small">' + s.traitVi + '</span><br><span class="dim small">' + s.loreVi + '</span></div></div>'; }).join('') + '</div>';
    jp.innerHTML = '<div class="strokegrid">' + ALL.map(c => { const s = R.STROKES[c]; return '<div class="st"><span class="kc big"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><div><b>' + s.ja + '</b> <small class="dim">' + s.name + ' · ' + s.en + '</small><br><span class="small">' + s.howJa + '</span><br><span class="small">' + s.traitJa + '</span><br><span class="dim small">' + s.loreJa + '</span></div></div>'; }).join('') + '</div>';
    zh.innerHTML = '<div class="strokegrid">' + ALL.map(c => { const s = R.STROKES[c]; return '<div class="st"><span class="kc big"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><div><b>' + s.name + '</b> <small class="en" data-noconv>' + s.en + '</small><br><span class="small">' + s.trait + '</span><br><span class="dim small">' + s.lore + '</span></div></div>'; }).join('') + '</div>';
    en.innerHTML = '<div class="strokegrid">' + ALL.map(c => { const s = R.STROKES[c]; return '<div class="st"><span class="kc big"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><div><b>' + s.en + '</b> <small class="dim">' + s.name + ' · ' + s.pinyin + '</small><br><span class="small">' + s.how + '</span><br><span class="small">' + s.traitEn + '</span><br><span class="dim small">' + s.loreEn + '</span></div></div>'; }).join('') + '</div>';
  }
  // 見過的敵（v0.13.11，使用者要的）：初見的名籤一種只說一次，錯過了在這裡重讀。見過的照名籤原文列，沒見過的只寫在哪一章會遇到
  const MEET_ORDER = [['dot2', 2], ['line2', 2], ['glyph2', 2], ['boss2', 2], ['dot3', 3], ['float', 3], ['shoot', 3], ['shield', 3], ['ghost', 4]];
  function renderFoes() {
    const box = $('help-foes'); if (!box) return;
    const seen = tipsGet(), li = EN.ja ? 2 : EN.vi ? 3 : EN.on ? 1 : 0, dimName = (d) => d === 2 ? T('二維', '2D', '二次元', 'hai chiều') : d === 3 ? T('三維', '3D', '三次元', 'ba chiều') : T('四維', '4D', '四次元', 'bốn chiều');
    const n = MEET_ORDER.filter(([k]) => seen['meet:' + k]).length;
    box.innerHTML = '<h3>' + T('見過的敵', 'Enemies you have met', '出会った敵', 'Địch đã gặp') + ' <small class="dim">' + n + ' / ' + MEET_ORDER.length + '</small></h3>' +
      '<p class="dim small">' + T('第一次遇到時頭上那張名籤，都收在這裡。', 'The name tag that appears the first time you meet each one is kept here.', '初めて出会ったときに頭上に出た名札は、ここにまとめてある。', 'Tấm thẻ tên hiện trên đầu lần đầu gặp mỗi loại đều được giữ ở đây.') + '</p>' +
      '<div class="foegrid">' + MEET_ORDER.map(([k, d]) => {
        const m = MEET[k][li], on = !!seen['meet:' + k];
        return '<div class="fo' + (on ? '' : ' unseen') + '" data-k="' + k + '"><b>' + (on ? m[0] : '？') + '</b> <small class="dim">' + dimName(d) + '</small><br><span class="small' + (on ? '' : ' dim') + '">' + (on ? m[1] : T('還沒遇過。', 'Not met yet.', 'まだ出会っていない。', 'Chưa gặp.')) + '</span></div>';
      }).join('') + '</div>';
    box.toggleAttribute('data-noconv', EN.on);
  }
  function renderKeys(d) {
    renderKeys0(d);
    const kl = $('keys-list');
    if (d >= 3 && game.extraOn()) kl.innerHTML = kl.innerHTML.replace('<kbd>0</kbd>', '<kbd>0</kbd> <kbd>I</kbd><kbd>O</kbd><kbd>P</kbd>');   // v0.11 十三筆
    if (HAND.on) kl.innerHTML += ' · ' + (HAND.mode === 'slide'   // v0.14 觸控板寫字
      ? T('觸控板 滑著寫（<kbd>Esc</kbd> 放開游標）', 'trackpad: glide to write (<kbd>Esc</kbd> frees the pointer)', 'タッチパッド なぞって書く（<kbd>Esc</kbd> でカーソルを放す）', 'bàn di chuột: lướt để viết (<kbd>Esc</kbd> thả con trỏ)')
      : T('觸控板 按著寫', 'trackpad: press and drag to write', 'タッチパッド 押して書く', 'bàn di chuột: nhấn rồi kéo để viết') + (d >= 3 ? ' · ' + T('右鍵拖 偷看', 'right-drag: peek', '右ドラッグ 見回す', 'kéo chuột phải: ngó quanh') : ''));
    // v0.13.23 每一項包成一塊（.kv）：攤開的說明擱在紙左邊那條窄處時整項換行，不把「寫筆」拆成兩行
    const it = kl.innerHTML.split(' · '), cjk = !EN.on || EN.ja;   // 中文、日文：鍵與說明之間不斷行（英文、越南文照字間的空白斷）
    kl.innerHTML = it.map((x, i) => '<span class="kv">' + (cjk ? x.replace(/ (?![^<]*>)/g, '\u00a0') : x) + (i < it.length - 1 ? ' ·' : '') + '</span>').join(' ');
    ui.keysSig = '';
  }
  // v0.13.23 第二批第 9 項：按鍵說明收成一顆鈕（#keys-btn），點一下攤開（#keys.open）。序章、教程、每章第一關自己攤開
  // （三維多了 Q、E，四維多了 Y、U：鍵在那一章換了），每章第一關寫成第一個字（正了一個字、成字落實）就自己收起；點過就照點的，換一關放回自動
  function keysAuto() {
    if (game.dim === 0 || game.tutor) return true;
    return !!game.run && (game.run.page || 0) === 0 && !ui.keysWrote;
  }
  function syncKeys() {
    const lv = game.run ? game.run.loop + '.' + game.dim + '.' + (game.run.page || 0) : '';
    if (ui.keysLv !== lv) { ui.keysLv = lv; ui.keysMan = null; ui.keysWrote = false; }
    const open = ui.keysMan === null ? keysAuto() : ui.keysMan, sig = open + '|' + EN.lang;
    if (ui.keysSig === sig) return; ui.keysSig = sig;
    $('keys').classList.toggle('open', open);
    const b = $('keys-btn');
    b.textContent = T('按鍵說明', 'Keys', 'キー', 'Phím bấm') + (open ? ' ▾' : ' ▸');
    b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.toggleAttribute('data-noconv', EN.on);
  }
  $('keys-btn').addEventListener('click', (e) => { ui.keysMan = !$('keys').classList.contains('open'); ui.keysSig = ''; syncKeys(); e.currentTarget.blur(); });
  game.on('zheng', () => { ui.keysWrote = true; });
  game.on('solid', () => { ui.keysWrote = true; });
  function renderKeys0(d) {
    if (EN.ja) { $('keys-list').innerHTML = d === 0 ? '<kbd>1</kbd>–<kbd>0</kbd> 書く · <kbd>Enter</kbd> 次へ · <kbd>H</kbd> 遊び方 · <kbd>Esc</kbd> 一時停止'
      : d === 1 ? '<kbd>←</kbd><kbd>→</kbd> 向きと移動 · <kbd>1</kbd>–<kbd>5</kbd> 書く · <kbd>K</kbd> かわす · <kbd>Tab</kbd> 字帖 · <kbd>H</kbd> 遊び方'
      : d === 2 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移動 · <kbd>1</kbd>–<kbd>0</kbd> 書く · <kbd>J</kbd>＋方向 前の五画 · <kbd>K</kbd> かわす · <kbd>Tab</kbd> 字帖 · <kbd>H</kbd> 遊び方'
      : d === 3 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 上下左右 · <kbd>Q</kbd> 前へ · <kbd>E</kbd> 後ろへ · <kbd>1</kbd>–<kbd>0</kbd> 書く · <kbd>K</kbd> かわす · <kbd>V</kbd> 視点 · <kbd>Tab</kbd> 字帖'
      : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 上下左右 · <kbd>Q</kbd>／<kbd>E</kbd> 前後 · <kbd>Y</kbd>／<kbd>U</kbd> w 小／大 · <kbd>1</kbd>–<kbd>0</kbd> 書く · <kbd>K</kbd> かわす · <kbd>V</kbd> 視点'; return; }
    if (EN.vi) { $('keys-list').innerHTML = d === 0 ? '<kbd>1</kbd>–<kbd>0</kbd> viết · <kbd>Enter</kbd> tiếp · <kbd>H</kbd> cách chơi · <kbd>Esc</kbd> tạm dừng'
      : d === 1 ? '<kbd>←</kbd><kbd>→</kbd> quay và đi · <kbd>1</kbd>–<kbd>5</kbd> viết · <kbd>K</kbd> lướt né · <kbd>Tab</kbd> thiếp chữ · <kbd>H</kbd> cách chơi'
      : d === 2 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> đi · <kbd>1</kbd>–<kbd>0</kbd> viết · <kbd>J</kbd>+hướng năm nét đầu · <kbd>K</kbd> lướt né · <kbd>Tab</kbd> thiếp chữ · <kbd>H</kbd> cách chơi'
      : d === 3 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> lên/xuống/trái/phải · <kbd>Q</kbd> tiến · <kbd>E</kbd> lùi · <kbd>1</kbd>–<kbd>0</kbd> viết · <kbd>K</kbd> lướt né · <kbd>V</kbd> góc nhìn · <kbd>Tab</kbd> thiếp chữ'
      : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> lên/xuống/trái/phải · <kbd>Q</kbd>/<kbd>E</kbd> tiến/lùi · <kbd>Y</kbd>/<kbd>U</kbd> w nhỏ/lớn · <kbd>1</kbd>–<kbd>0</kbd> viết · <kbd>K</kbd> lướt né · <kbd>V</kbd> góc nhìn'; return; }
    if (EN.on) { $('keys-list').innerHTML = d === 0 ? '<kbd>1</kbd>–<kbd>0</kbd> write · <kbd>Enter</kbd> next · <kbd>H</kbd> help · <kbd>Esc</kbd> pause'
      : d === 1 ? '<kbd>←</kbd><kbd>→</kbd> turn and walk · <kbd>1</kbd>–<kbd>5</kbd> write · <kbd>K</kbd> dash · <kbd>Tab</kbd> copybook · <kbd>H</kbd> help'
      : d === 2 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>1</kbd>–<kbd>0</kbd> write · <kbd>J</kbd>+direction first five strokes · <kbd>K</kbd> dash · <kbd>Tab</kbd> copybook · <kbd>H</kbd> help'
      : d === 3 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> up/down/left/right · <kbd>Q</kbd> forward · <kbd>E</kbd> back · <kbd>1</kbd>–<kbd>0</kbd> write · <kbd>K</kbd> dash · <kbd>V</kbd> view · <kbd>Tab</kbd> copybook'
      : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> up/down/left/right · <kbd>Q</kbd>/<kbd>E</kbd> forward/back · <kbd>Y</kbd>/<kbd>U</kbd> smaller/larger w · <kbd>1</kbd>–<kbd>0</kbd> write · <kbd>K</kbd> dash · <kbd>V</kbd> view'; return; }
    $('keys-list').innerHTML = d === 0 ? '<kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>Enter</kbd> 繼續 · <kbd>H</kbd> 筆陣圖 · <kbd>Esc</kbd> 暫停'
      : d === 1 ? '<kbd>←</kbd><kbd>→</kbd> 轉向與走 · <kbd>1</kbd>–<kbd>5</kbd> 寫筆 · <kbd>K</kbd> 閃 · <kbd>Tab</kbd> 字帖 · <kbd>H</kbd> 筆陣圖'
      : d === 2 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 走 · <kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>J</kbd>＋方向 前五筆 · <kbd>K</kbd> 閃 · <kbd>Tab</kbd> 字帖 · <kbd>H</kbd> 筆陣圖'
        : d === 3 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 上下左右 · <kbd>Q</kbd> 向前 · <kbd>E</kbd> 後退 · <kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>K</kbd> 閃 · <kbd>V</kbd> 視角 · <kbd>Tab</kbd> 字帖'
        : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 上下左右 · <kbd>Q</kbd>／<kbd>E</kbd> 前後 · <kbd>Y</kbd>／<kbd>U</kbd> w 小／大 · <kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>K</kbd> 閃 · <kbd>V</kbd> 視角';
  }

  // ---------- 視角（三維、四維；v0.9.4） ----------
  // 身後 → 高處 → 斜側 → 身後；鏡頭約半秒轉過去（space.js 的 view()）。換了記在 xieyi.zhan.view
  const viewName = (v) => T(v.name, v.en, v.ja, v.vi);
  function cycleView() {
    const v = game.setView(game.view + 1); render.orbit = null;   // 換視角就從那個視角的正位看起
    toast(T('視角：' + v.name + ' · ' + v.tip, 'View: ' + v.en + ' · ' + v.tipEn, '視点：' + v.ja + ' · ' + v.tipJa, 'Góc nhìn: ' + v.vi + ' · ' + v.tipVi), 'dim');
    syncViewBtn();
  }
  function syncViewBtn() {
    if (render.orbit && !canOrbit()) { render.orbit = null; drag = null; }   // 轉場、三選一、回到主頁：繞開的鏡頭不留
    const b = $('btn-view'), on = game.dim >= 3 && !!game.p && game.state !== 'start';
    if (b.classList.contains('hidden') === on) b.classList.toggle('hidden', !on);
    if (on) setT(b, TOUCH.on && TOUCH.land ? T('視角', 'View', '視点', 'Góc nhìn') : T('視角 · ', 'View · ', '視点 · ', 'Góc nhìn · ') + viewName(R.VIEWS[game.view] || R.VIEWS[0]));   // 觸控橫拿：上面一排擠，只寫「視角」
  }

  // v0.13.8 頂上一排讓位：字放大到 13 點以後，長的語言（越南文、英文）右上的關名框會壓到頂上那排筆鍵、右上的鈕會壓到往下挪的筆鍵列。
  // 量實際的框：筆鍵列在頂上一排時，關名框照筆鍵列右邊剩的寬折行（右上的鈕在關名框底下，碰不到）；筆鍵列往下挪了（命墨條底下是空的），
  // 右上那一欄（關名框、鈕）有哪一塊伸進筆鍵列那一帶，筆鍵列整排往左讓；讓到左邊緣還不夠（窄的視窗），整排再往下挪到那一欄底下，紙也跟著往下讓（render.topMin）。
  // 只管電腦（觸控的排法在 touch.js）；hud() 在關名、筆鍵列、視角鈕、語言、視窗大小變了才叫它，字型載完重量一次
  // v0.13.23 第二批第 10 項：筆列、命墨維、右上那一欄、筆跡欄與字帖、印、按鍵說明放大了 z 倍（CSS 的 zoom）：量到的框是畫面上的點，
  // 寫回那幾塊的 --sbx／--sby／max-width 要除回它們自己的點數
  function fitTop() {
    fitHud();
    const sb = $('strokebar'), st = $('status'), hb = document.querySelector('#topright .hudbtns'), z = ui.hz || 1;
    if (!TOUCH.on) { statLoose(true); st.style.maxWidth = ''; }   // 觸控時狀態框多寬由 touch.js 定（三種排法挑紙最大的）；v0.14.15 量的時候照原本的寫（statLoose）
    sb.style.removeProperty('--sbx'); sb.style.removeProperty('--sby'); ui.sbBottom = 0;
    let topMin = 0;
    if (!TOUCH.on && game.p && game.state !== 'start' && sb.getClientRects().length) {
      let s = bcr(sb), dy0 = 0; const a = bcr(st), bl = $('bars'), b = bl.getClientRects().length ? bcr(bl) : null;
      // v0.13.23：電腦上筆列左緣壓到命墨維那張籤就先挪到籤底下（介面放大以後放不放得下看畫面高，不再寫死 1280、1360 寬以下才挪）
      if (VW() > 720 && b && b.height && s.left < b.right + 8 && s.top < b.bottom + 6) { dy0 = Math.ceil(b.bottom + 6 - s.top); sb.style.setProperty('--sby', (dy0 / z) + 'px'); s = bcr(sb); topMin = Math.ceil(s.bottom + 6); }
      ui.sbBottom = s.bottom;
      if (s.top <= a.top + 4) { if (a.height && a.left < s.right + 7.5) st.style.maxWidth = Math.max(160, Math.floor((a.right - s.right - 8) / z)) + 'px'; }
      else {
        const col = [a, hb && hb.getClientRects().length ? bcr(hb) : null].filter(r => r && r.height);
        const xr = Math.min(Infinity, ...col.filter(r => r.top < s.bottom && r.bottom > s.top).map(r => r.left));
        if (xr < s.right + 8) {
          const dx = Math.floor(Math.max(16 - s.left, xr - 8 - s.right)); sb.style.setProperty('--sbx', (dx / z) + 'px');
          if (xr < s.right + dx + 7.5) {   // 讓到左邊緣還壓著：往下挪到右上那一欄底下
            const dy = Math.ceil(Math.max(...col.filter(r => r.left < s.right + dx + 8).map(r => r.bottom)) + 6 - s.top);
            if (dy > 0) { sb.style.setProperty('--sby', ((dy0 + dy) / z) + 'px'); ui.sbBottom = s.bottom + dy; topMin = Math.ceil(ui.sbBottom + 6); }
          }
        }
      }
    }
    if ((render.topMin || 0) !== topMin) { render.topMin = topMin; render.layout(); }
    statLoose(false);   // v0.14.15 寬定了，照這個寬挑狀態框的寫法（寬高跟原本一樣），紙再照它排
    fitPaper();
  }
  // 介面放大幾倍（電腦、寬過 720：畫面高 ÷ 830，最多 1.15），字帖兩邊讓開左下的印與「按鍵說明」鈕（字帖在放大過的框裡，寬寫成它自己的點數）
  function fitHud() {
    const desk = !TOUCH.on && VW() > 720, z = desk ? U.clamp(VH() / 830, 1, 1.15) : 1;
    if (ui.hz !== z) { ui.hz = z; document.documentElement.style.setProperty('--hz', z.toFixed(4)); }
    syncKeys();
    const cb = $('copybook');
    if (!desk) { cb.style.removeProperty('--cbmax'); return; }
    const rr = Math.max(0, ...['seal', 'keys-btn'].map(id => $(id)).filter(el => el && el.getClientRects().length).map(el => bcr(el).right));
    cb.style.setProperty('--cbmax', Math.round(Math.max(608, Math.min(1048, (VW() - 2 * (rr + 12)) / z))) + 'px');
  }
  // 紙照量到的介面排（render.layoutHud）：中間那排的下緣、角上的籤、筆跡欄（一半壓在紙的下緣，原本就這樣）。觸控、窄的視窗照舊（touch.js、render.layout）。
  // 攤開的按鍵說明不算：它只在每章第一關攤著，算進去紙會在寫成第一個字時跳一下
  function fitPaper() {
    let M = null;
    if (!TOUCH.on && VW() > 720 && game.p && game.state !== 'start') {
      const box = (el) => { if (!el || el.classList.contains('hidden') || !el.getClientRects().length) return null; const r = bcr(el); return r.width && r.height ? r : null; };
      const sb = box($('strokebar')), br = box($('brush')), cb = box($('copybook')), corners = [];
      const add = (rs, edge) => { rs = rs.filter(Boolean); if (rs.length) corners.push({ l: Math.min(...rs.map(r => r.left)), t: Math.min(...rs.map(r => r.top)), r: Math.max(...rs.map(r => r.right)), b: Math.max(...rs.map(r => r.bottom)), edge }); };
      add([box($('bars'))], 'top'); add([box($('topright'))], 'top'); add([box($('seal')), box($('keys-btn'))], 'bottom');
      M = { top: sb ? sb.bottom : 72, bottom: br ? br.top + br.height / 2 : cb ? cb.top - 10 : VH() - 138, corners, cube: game.dim >= 3 };
    }
    const sig = M ? [M.top, M.bottom, M.cube].concat(...M.corners.map(c => [c.l, c.t, c.r, c.b, c.edge])).map(v => typeof v === 'number' ? Math.round(v) : v).join(',') : '';
    if (sig === ui.paperSig) return;
    ui.paperSig = sig; render.hudM = M; render.layout();
    // 按鍵說明攤開時擱在紙左邊那一條空處：寬到紙邊前 10 點為止（最窄 120、最寬 220 設計點；窄了就多折幾行，中文一項 120 點裝得下）
    const ks = $('keys').style;
    const sheet = render.ox - (game.dim === 2 && window.LOOK ? LOOK.MX * render.T : 0);   // 二維的紙比格子左右各多 0.9 格（look.js 的 lookSheet）
    if (M && game.dim > 0) ks.setProperty('--kw', Math.round(U.clamp((sheet - 10) / (ui.hz || 1) - 14, 120, 220)) + 'px'); else ks.removeProperty('--kw');   // 序章只有中間一格紙，不必讓
  }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { ui.fitSig = ''; ui.startSig = ''; ui.bookFit = ''; ui.statSig = ''; ui.statMemo = null; });   // v0.14.15 字寬變了：狀態框重挑寫法（記著的不算數）

  // ---------- HUD（每幀；只改有變的） ----------
  const setP = (el, v) => { const s = String(U.clamp(v, 0, 1).toFixed(4)); if (el._p !== s) { el._p = s; el.style.setProperty('--p', s); } };
  const setT = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } };
  // v0.14.14 狀態框（hud() 每幀叫；touch.js 換寫法時經 TOUCH 的 api.statForm 當場重寫、再量）
  // 手機上排了下一關換難度時，難度那一段有三種寫法（diffSeg）。statKey()：同一輪、同一關、同一對難度、同一種文字、同一個畫面大小才算同一回；
  // statForm()：這一回寫哪一種（沒排、不是手機、零維是 null）。同一回只往短的換、不換回長的（敵的數從 9 變 10 時才不會一長一短地跳；
  // 《墨畫蒼生》擺不下時的字級也是只降不升）；新的一局、續卷從頭量（begin()）
  const statKey = () => game.run && game.run.diffNext && game.dim > 0 && game.state !== 'start' && banPhone() ? [game.run.loop, game.dim, game.run.page, game.run.diff, game.run.diffNext, EN.lang, VW() + 'x' + VH()].join('|') : '';
  function statForm(f) {
    const k = statKey();
    if (f === undefined) return !k ? null : ui.statForm && ui.statForm.key === k ? ui.statForm.f : 0;
    ui.statForm = k ? { key: k, f } : null;
    syncStatus();
  }
  function syncStatus() {
    if (!game.p || game.state === 'start') return;
    let waves = 0, wave = 0, foes = 0;
    if (game.dim === 1 && game.line) { waves = game.line.waves.length; wave = game.line.wave; foes = game.foes.length; }
    else if (game.dim === 2 && game.run) { waves = R.PAGES[game.run.page].waves.length; wave = game.wave; foes = game.hostiles().length; }
    else if (game.dim >= 3 && game.space) { waves = game.space.def.waves.length; wave = game.space.wave; foes = game.foes.filter(e => e.live && e.kind !== 'shield').length; }
    // 三維：「眼觀六路」的進度——六個方向各走滿幾格（交手時才算）
    const six = game.dim === 3 && game.run.six && !Game.hasAch('眼觀六路') ? game.run.six.filter(v => v >= R.SIX.each).length : -1;
    const phone = banPhone(), sf = statForm(), form = sf === null ? 0 : sf, sig = game.run.loop + '|' + game.dim + '|' + game.run.page + '|' + wave + '|' + foes + '|' + game.run.diff + (game.run.diffNext || '') + '|' + (game.pro ? game.pro.i : '') + '|' + six + '|' + EN.on + '|' + phone + '|' + form;
    if (ui.statSig !== sig) {
      ui.statSig = sig;
      const dots = Array.from({ length: waves }, (_, i) => '<i' + (i <= wave ? ' class="on"' : '') + '>●</i>').join('');
      const D = R.DIMS[game.dim], lv = levelName(game.dim, game.run.page), here = T('卷' + cn(game.run.loop + 1) + ' · ' + D.chapter + ' · ' + (lv || D.name + ' · ' + D.place), 'Scroll ' + (game.run.loop + 1) + ' · ' + D.chapterEn + ' · ' + (lv || D.en), '巻' + cn(game.run.loop + 1) + ' · ' + D.chapterJa + ' · ' + (lv || D.ja), 'Quyển ' + (game.run.loop + 1) + ' · ' + D.chapterVi + ' · ' + (lv || D.vi));
      const nPro = game.pro && game.pro.steps ? game.pro.steps.length : PROLOGUE.STEPS.length;
      const step = game.pro && game.pro.i < nPro ? T('第 ' + (game.pro.i + 1) + '／' + nPro + ' 步', 'step ' + (game.pro.i + 1) + ' of ' + nPro, '第 ' + (game.pro.i + 1) + '／' + nPro + ' 歩', 'bước ' + (game.pro.i + 1) + '/' + nPro) : T('序章寫完', 'prologue done', '序章を終えた', 'xong phần mở đầu');
      const sixT = '<br><span class="dim small" title="' + T('上下左右前後六個方向，各在交手時走滿 ' + R.SIX.each + ' 格', 'Walk ' + R.SIX.each + ' cells in each of the six directions while fighting', '上下左右前後の六方向を、戦いながらそれぞれ ' + R.SIX.each + ' マス歩く', 'Đi đủ ' + R.SIX.each + ' ô theo mỗi hướng trong sáu hướng khi đang giao chiến') + '">';
      const wv = '<span class="waves">' + T('陣 ', 'wave ', '陣 ', 'đợt ') + dots + '</span>';
      // 原本（v0.14.14）的寫法：寫法 0，也是量的時候的那一份
      const P = statRows(here, game.dim === 0 ? step : null, wv, foes, six, phone, form);
      P.b = [here, game.dim === 0 ? step : wv + T(' · 敵 ', ' · enemies ', ' · 敵 ', ' · địch ') + foes + ' · ' + diffSeg(game.run.diff, game.run.diffNext, phone, form), six >= 0 ? T('眼觀六路 ', 'Eyes on Six Roads ', '六路を見る ', 'Nhãn quan lục lộ ') + six + '／6' : null];
      P.six = sixT; P.B = statHtml(P, [0, 0, 0]);
      const st = $('status');
      st.toggleAttribute('data-noconv', EN.on);
      ui.statP = P;
      ui.statLv = ui.statLoose ? (statSet(st, P.B), [0, 0, 0]) : statPick(st, P);
      ui.statWH = st.offsetWidth + 'x' + st.offsetHeight;
    }
  }
  // v0.14.15 狀態框分成幾塊（見上 diffSeg 前面那一段）。一塊是 { s 前面接的字（空白或沒有）, h 整塊（寫法 3）, p2 寫法 2 的幾片, p1 寫法 1 的幾片, raw 照原樣放 }；
  // 一片是 [前面接的字, html, 照原樣放（不包、照原本斷）]。名字（地名的每一段、難度名字、「（下一關」、眼觀六路）在寫法 2、1 只照外文的空白斷；
  // 數（陣、敵、序章的第幾步、眼觀六路的「幾／6」）與「·」在寫法 1 照原本斷
  const HAN = /[\u3400-\u9fff\uf900-\ufaff]/;
  const latin = () => EN.lang === 'en' || EN.lang === 'vi';
  // 照空白切成幾片（中日文不切）：數字、「·」黏著前一個字（Quyển 1、Cell 1、địch 1 ·），漢字黏著旁邊的字（Kūn 坤、坤 Khôn）；pairs：越南文照音節兩兩一片
  const cut = (t, pairs) => {
    if (!latin()) return [['', t]];
    const ws = t.split(' '), out = [];
    ws.forEach((x, i) => { if (i && (/^[\d·]/.test(x) || HAN.test(x) || HAN.test(ws[i - 1]) || (pairs && EN.vi && i % 2))) out[out.length - 1][1] += ' ' + x; else out.push([' ', x]); });
    return out;
  };
  // 一個名字，後面可能接著「·」（dot 是「·」前面接的字）：寫法 2「·」黏著最後一片，寫法 1「·」自己一片（照原本，可以在它前面換行）
  const named = (s, t, pairs, dot) => {
    const c = cut(t, pairs), p2 = c.map(x => x.slice()), p1 = c.map(x => x.slice());
    if (dot !== undefined) { p2[p2.length - 1][1] += dot + '·'; p1.push([dot, '·', true]); }
    return { s, h: t + (dot !== undefined ? dot + '·' : ''), p2, p1 };
  };
  // 一個數：寫法 3 整塊，寫法 2 外文照空白斷（數字、「·」黏著前一個字），寫法 1 照原本
  const counted = (s, h, t) => ({ s, h, p2: t === undefined ? [['', h]] : cut(t), p1: [['', h, true]] });
  function statRows(here, step, wv, foes, six, phone, form) {
    const a = here.split(/( ?· )/), loc = [];
    for (let i = 0; i < a.length; i += 2) loc.push(named(i ? ' ' : '', a[i], false, i + 1 < a.length ? (a[i + 1][0] === ' ' ? ' ' : '') : undefined));
    const rows = [loc];
    if (step !== null) rows.push([counted('', step, step)]);
    else {
      const k = game.run.diff, nx = game.run.diffNext, nk = diffName(k), fo = T('敵 ', 'enemies ', '敵 ', 'địch ') + foes + ' ·', r1 = [counted('', wv + ' ·'), counted(' ', fo, fo)];
      if (!nx || (phone && form >= 2)) r1.push(named(' ', nk, true));
      else if (!phone) {
        const lab = T('（下一關 ', ' (next: ', '（次の面 ', ' (màn sau: ');
        r1.push(named(' ', nk, true), named(lab[0] === ' ' ? ' ' : '', lab.trim(), true), named(' ', diffName(nx) + T('）', ')', '）', ')'), true));
      } else r1.push({ s: ' ', h: dn(pair(nk)) + ' ' + dn('→' + (EN.vi ? '\u00a0' : ' ') + (form ? '…' : pair(diffName(nx)))), raw: true });   // 手機排了下一關：原本（v0.14.14）的兩個 .dn
      rows.push(r1);
      // 眼觀六路：名字一塊、「幾／6」一塊。一行放不下時在兩塊之間換行（「Nhãn quan lục lộ」「0／6」），名字自己也放不下才照寫法 2 斷；
      // 初版名字連著數是一整塊，放不下就整塊照寫法 2 斷在名字中間（「Nhãn quan」「lục lộ 0／6」），原本就是名字一行、數一行的反而改壞了
      if (six >= 0) { const nm = T('眼觀六路', 'Eyes on Six Roads', '六路を見る', 'Nhãn quan lục lộ'), num = six + '／6'; rows.push([named('', nm, true), counted(' ', num, num)]); }
    }
    return { rows, step: step !== null };
  }
  // 每一行照它的寫法（lv[行]：3、2、1，0 是原本那一行）寫成 html；split：寫法 3 裡比整行還寬、照寫法 2 斷的那幾塊
  function statHtml(P, lv, split) {
    let n = 0;
    const nw = (t, i) => '<span class="nw"' + (i === undefined ? '' : ' data-u="' + i + '"') + '>' + t + '</span>';
    const ps = (a) => a.map(([sp, t, raw], j) => (j ? sp : '') + (raw ? t : nw(t))).join('');
    const row = (r) => P.rows[r].map((u, j) => { const i = n++, l = lv[r]; return (j ? u.s : '') + (u.raw ? u.h : l === 3 && !(split && split.has(i)) ? nw(u.h, i) : ps(l === 1 ? u.p1 : u.p2)); }).join('');
    const R0 = lv[0] ? row(0) : (n += P.rows[0].length, P.b[0]), R1 = lv[1] ? row(1) : (n += P.rows[1].length, P.b[1]);
    return '<b>' + R0 + '</b><br>' + (P.step ? '<span class="dim">' + R1 + '</span>' : R1 + (P.rows[2] ? P.six + (lv[2] ? row(2) : P.b[2]) + '</span>' : ''));
  }
  // 寫一次、量狀態框的寬高、每一行（<br> 隔開）折成幾行、每一行有沒有哪一片比整行還寬（white-space: nowrap 會伸出框外）
  // pd：狀態框左右的內距（一次挑寫法只讀一次）；回傳的 cw 是字能排多寬
  const statPad = (st, cs) => { cs = cs || getComputedStyle(st); return parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight); };
  function statPut(st, h, pd) { statSet(st, h); return statMeas(st, pd); }
  // 重寫狀態框：先放掉 statSeps 釘住的寬（v0.14.16），量的是字自己排出來的寬
  function statSet(st, h) { if (st.style.minWidth) st.style.minWidth = ''; ui.statPin = null; st.innerHTML = h; }
  function statMeas(st, pd) {   // 照現在框裡的字量（v0.14.16 拆出來：換行處的「·」藏起來、拿掉以後照樣量，不重寫）
    const q = st.getBoundingClientRect(), cw = st.clientWidth - (pd === undefined ? statPad(st) : pd);
    const ys = [[]], over = [[]], wk = document.createTreeWalker(st, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), rg = document.createRange(), rot = ROT.on();
    let nd;
    while ((nd = wk.nextNode())) {
      if (nd.nodeType === 1) { if (nd.tagName === 'BR') { if (!nd.classList.contains('sb')) { ys.push([]); over.push([]); } } else if (nd.classList.contains('nw') && nd.offsetWidth > cw + 0.5) over[over.length - 1].push(nd); continue; }
      if (!nd.data.trim()) continue;
      rg.selectNodeContents(nd);
      for (const z of rg.getClientRects()) if (z.width > 0 && z.height > 0) ys[ys.length - 1].push(rot ? innerWidth - z.right : z.top);   // 轉過的畫面：畫面的上緣是螢幕的右邊（ROT.rect）
    }
    const lines = ys.map(a => { a.sort((x, y) => x - y); let c = 0, last = -1e9; for (const y of a) if (y - last > 4) { c++; last = y; } return c; });
    return { w: q.width, h: q.height, lines, over, cw };
  }
  // 挑寫法：每一行照它自己挑，折的行數跟原本那一行一樣的最嚴那一級（3 → 2 → 1，都不行就照原本那一行）；
  //   3 每一塊整塊（有一塊比整行還寬，那一塊照 2 斷）；2 英文、越南文的名字照空白斷；1 數與「·」照原本斷（名字照 2）；0 原本
  // 一行一行挑（不是整個狀態框一起）：地名那一行得讓「·」到下一行開頭時，陣、敵、難度那一行照樣整塊。
  // 挑完整個量一次，寬高跟原本一點不差才用（差了就照原本寫）：狀態框沒折行時寬會差 0.06–0.09 點（.nw 一塊的寬照 1/64 點往上進位），那時本來就沒有字斷開。
  // 每一行挑到的記在 ui.statMemo：有一行折了，狀態框就是它能多寬（字比那一欄寬），這時每一行折幾行只看這一行的字與這個寬——
  // 同一行字、同一個寬、同一套字型挑出來的一定一樣，下一次直接用（打仗時多半只有敵的數那一行變了；地名那一行要退到寫法 1 的，原本每次要排五次）。
  // 照記的挑完照樣整個量一次比寬高。ui.statForce（測試用）指定一級就每一行都照那一級寫、不比、不記
  // 同一套字型：文字、簡繁、狀態框的字型與字級、觸控、轉向、畫面大小、縮放（ui.hz、devicePixelRatio）都一樣
  const statEnv = (cs) => [EN.lang, window.I18N && I18N.hans ? 1 : 0, cs.font, cs.letterSpacing, cs.wordSpacing, TOUCH.on ? 1 : 0, ROT.on() ? 1 : 0, VW() + 'x' + VH(), window.devicePixelRatio, ui.hz || 1].join(',');
  function statPick(st, P) {
    const f = ui.statForce, R = P.rows.length, all = (l) => Array.from({ length: 3 }, (_, r) => r < R ? l : 0), cs = getComputedStyle(st), pd = statPad(st, cs);
    if (f === 0) { statSet(st, P.B); return all(0); }
    if (f >= 1) { let r = statPut(st, statHtml(P, all(f)), pd); const sp = new Set(); if (f === 3) r.over.flat().forEach(e => { if (e.dataset.u) sp.add(+e.dataset.u); }); if (sp.size) statPut(st, statHtml(P, all(3), sp), pd); return all(f); }
    const ref = statPut(st, P.B, pd);
    ui.statSeps = null;
    if (ref.lines.every(n => n <= 1)) return all(0);   // 原本就沒折行：沒有字斷開，照原本（只排這一次；電腦、平板多半是這樣）
    const lv = all(3), done = all(0).map((_, r) => r >= R), sp = new Set(), base = [], keys = [], env = statEnv(cs);
    let memo = ui.statMemo; if (!memo || memo.size > 400) memo = ui.statMemo = new Map();
    for (let k = 0, n = 0; k < R; n += P.rows[k].length, k++) {
      base[k] = n; keys[k] = env + '|' + ref.cw.toFixed(3) + '|' + k + '|' + P.step + '|' + JSON.stringify(P.rows[k]) + '|' + P.b[k];
      const m = memo.get(keys[k]);
      if (m && m.ref === ref.lines[k]) { lv[k] = m.lv; m.sp.forEach(j => sp.add(n + j)); done[k] = true; }
    }
    let r = null, dirty = true;   // dirty：lv 改過、還沒照它量
    if (!done.every(Boolean)) {
      // 寫法 3：比整行還寬的那幾塊照 2 斷，再量一次（記著的行照記的寫）
      r = statPut(st, statHtml(P, lv, sp), pd); dirty = false;
      const sp0 = sp.size;
      r.over.forEach((a, k) => { if (!done[k]) a.forEach(e => { if (e.dataset.u) sp.add(+e.dataset.u); }); });
      if (sp.size > sp0) r = statPut(st, statHtml(P, lv, sp), pd);
      const fresh = done.map(d => !d);
      for (const next of [2, 1, 0]) {
        for (let k = 0; k < R; k++) if (!done[k]) { if (r.lines[k] === ref.lines[k] && !r.over[k].length) done[k] = true; else { lv[k] = next; dirty = true; } }
        if (done.every(Boolean)) break;
        if (next === 2) for (let k = 0; k < R; k++) if (!done[k] && !P.rows[k].some(u => u.p2 && u.p2.length > 1)) lv[k] = 1;   // 這一行沒有可以照空白斷的名字：寫法 2 跟 3 一樣，直接試 1
        if (next === 0) break;
        r = statPut(st, statHtml(P, lv, sp), pd); dirty = false;
      }
      fresh.forEach((y, k) => { if (y) memo.set(keys[k], { ref: ref.lines[k], lv: lv[k], sp: [...sp].filter(i => i >= base[k] && i < base[k] + P.rows[k].length).map(i => i - base[k]) }); });
    }
    const html = statHtml(P, lv, sp), fin = dirty ? statPut(st, html, pd) : r;   // 最後量的就是現在這一種，不必再排一次
    if (Math.abs(fin.w - ref.w) < 0.01 && Math.abs(fin.h - ref.h) < 0.01 && !fin.over.flat().length) { statSeps(st, ref, fin, html, pd); return lv; }
    statSet(st, P.B); statSeps(st, ref, ref, P.B, pd); return all(0);
  }
  // v0.14.16 換行處不畫「·」（§2.75，使用者：「要的 一次改好」）：換了行本身就分開了。挑好寫法（或照原本寫）以後，看每一個「·」在不在換行的地方——
  //   一行的開頭（前一個看得見的字在上一行）：藏起來（.sp.h，visibility: hidden：照樣佔它的位置，版面一點不動；狀態框靠右排，藏起來的那一點在左邊參差的那一側，看不出空）；
  //   一行的結尾（後一個看得見的字在下一行）：連它前面那個空白一起拿掉（.sp.x，display: none：只藏的話右邊齊的那一側會空一塊）。
  //     拿掉以後那一行短了一個「 ·」，原本只差不到這麼寬才換行的，下一行開頭的字就擠得上來——那它就不在換行的地方了。
  //     所以拿掉的同時在原處放一個換行（<br class="sb">，讓下一塊照舊在下一行開頭；那一行的字不再連著下一行，整個框最寬可以多寬就少了一截——
  //     別的行也不折的話框會變窄：所以框的寬釘在原本的寬，見下），整個量一次：每一行折的行數、寬高跟原本一點不差，
  //     拿掉的那一點前後的字還在不同行、藏起來的還在一行的開頭，都對才留。不對（沒見過）就從頭一個一個試：先只藏行首的，行尾的先只拿掉、再拿掉並換行；
  //     一行只有一塊的（「enemies 0 ·」），拿掉以後是它自己擠上前一行（前一行結尾的「·」也拿掉了）：前一行那一點也在原處換行。還是不行的照畫（ui.statSeps 記下幾個）。
  //   自己一行只有一個「·」的不動（藏了是空一行，拿掉少一行）。字一個不少（textContent 照舊），只是不畫；量版面的時候（statLoose）照原本寫，不經這裡
  const SEP = '·', SEP_Y = 6;   // 兩個字的中線差不到 6 點算同一行（「●」換了字型，中線高低差幾點）
  // 字畫在哪一行用到才量（一個字一個 Range 量很慢：只量「·」與它前後最近的字）
  const GLYPH = { get y() { if (this._y === undefined) this._y = this._m(this); return this._y; } };
  function statGlyphs(st) {   // 框裡每一個字（空白不算）：{ n 文字節點, i 第幾個, c 字, y 畫面上的中線（用到才量，沒畫出來是 null）, hid 藏起來, row 第幾行（<br> 隔開） }
    const out = [], wk = document.createTreeWalker(st, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), rg = document.createRange(), rot = ROT.on();
    const yOf = (g) => {
      rg.setStart(g.n, g.i); rg.setEnd(g.n, g.i + 1);
      for (const z of rg.getClientRects()) if (z.width > 0 && z.height > 0) return rot ? innerWidth - z.right + z.width / 2 : z.top + z.height / 2;   // 轉過的畫面：畫面的上緣是螢幕的右邊
      return null;
    };
    let nd, row = 0;
    while ((nd = wk.nextNode())) {
      if (nd.nodeType === 1) { if (nd.tagName === 'BR' && !nd.classList.contains('sb')) row++; continue; }
      const pe = nd.parentElement, hid = pe.classList.contains('sp') && pe.classList.contains('h');   // 藏起來（visibility: hidden）的只有行首的 .sp.h
      for (let i = 0; i < nd.data.length; i++) {
        const c = nd.data[i]; if (c === ' ' || c === '\u00a0') continue;
        const g = Object.create(GLYPH); g.n = nd; g.i = i; g.c = c; g.hid = hid; g.row = row; g._m = yOf; out.push(g);
      }
    }
    return out;
  }
  // 狀態框能多寬的條件（v0.14.16 釘住寬的時候每幀比）：觸控時 touch.js 給的最寬、電腦上 fitTop() 給的最寬（都寫在 #status 的 max-width）、排法、畫面大小、縮放、右上那一欄的寬
  const statPinSig = (st) => { const r = document.documentElement; return [st.style.maxWidth, r.classList.contains('tstack') ? 1 : 0, r.classList.contains('tbtn') ? 1 : 0, VW() + 'x' + VH(), ui.hz || 1, r.style.getPropertyValue('--tr')].join(','); };   // 只讀寫在元素上的：getComputedStyle 會逼瀏覽器重算整頁的樣式，hud() 每幀都比
  const sepNear = (G, k, d) => { for (let j = k + d; j >= 0 && j < G.length; j += d) { if (G[j].row !== G[k].row) return null; if (G[j].y !== null && !G[j].hid) return G[j]; } return null; };   // 同一行裡前後最近一個看得見的字
  function statSeps(st, ref, base, html, pd) {
    if (ui.statNoSeps) { ui.statSeps = null; return; }   // 測試用：照 v0.14.15 畫
    const G = statGlyphs(st), cand = [], S = ui.statSeps = { h: 0, x: 0, br: 0, keep: 0, lone: 0, pin: 0 };
    G.forEach((g, k) => {
      if (g.c !== SEP || g.y === null) return;
      const a = sepNear(G, k, -1), b = sepNear(G, k, 1), start = !!a && a.y < g.y - SEP_Y, end = !!b && b.y > g.y + SEP_Y;
      if (start && end) S.lone++; else if (start || end) cand.push({ g, k: start ? 'h' : 'x' });
    });
    if (!cand.length) return;
    const pin = Math.round(parseFloat(getComputedStyle(st).width) * 64) / 64 + 'px';   // 原本的寬：包起來以前量（版面剛量過，不必再排一次）
    for (let j = cand.length - 1; j >= 0; j--) {   // 包起來：從後面包起，同一個文字節點裡前面的位置才不會跑掉
      const c = cand[j], n = c.g.n, i = c.g.i, s = c.k === 'x' && i > 0 && (n.data[i - 1] === ' ' || n.data[i - 1] === '\u00a0') ? i - 1 : i, rg = document.createRange();
      rg.setStart(n, s); rg.setEnd(n, i + 1); c.el = document.createElement('span'); c.el.className = 'sp'; rg.surroundContents(c.el);
      for (const e of [c.el.previousSibling, c.el.nextSibling]) if (e && e.nodeType === 3 && !e.data) e.remove();   // 包的時候切出來的空文字節點（塊的最後一個才認得出來）
    }
    const set = (c, on) => {   // on：0 照畫、1 藏起來或拿掉、2 拿掉並在原處換行
      c.on = on; c.el.classList.toggle(c.k, !!on);
      if (on === 2 && !c.br) {   // 換行放在那一塊（.nw）外面：放在塊裡，塊跨兩行、量起來比整行還寬
        let at = c.el; while (at.parentElement !== st && at.parentElement.classList.contains('nw') && at === at.parentElement.lastChild) at = at.parentElement;
        c.br = document.createElement('br'); c.br.className = 'sb'; at.after(c.br);
      }
      else if (on !== 2 && c.br) { c.br.remove(); c.br = null; }
    };
    const good = () => {   // 整個量一次：行數、寬高跟原本一樣，每一個藏起來、拿掉的還在換行的地方
      const m = statMeas(st, pd);
      if (Math.abs(m.w - ref.w) >= 0.01 || Math.abs(m.h - ref.h) >= 0.01 || m.over.flat().length || m.lines.join() !== base.lines.join()) return false;
      const H = statGlyphs(st);
      return cand.every(c => {
        if (!c.on) return true;
        const k = H.findIndex(g => g.c === SEP && g.n.parentNode === c.el); if (k < 0) return false;
        const a = sepNear(H, k, -1), b = sepNear(H, k, 1);
        if (c.k === 'x') return H[k].y === null && !!a && !!b && b.y > a.y + SEP_Y;   // 拿掉的：前後兩個字在不同行
        return H[k].y !== null && !!a && a.y < H[k].y - SEP_Y && !!b && Math.abs(b.y - H[k].y) < SEP_Y;   // 藏起來的：在一行的開頭、後面還有字
      });
    };
    // 拿掉並換行，那一行就不再連著下一行，框最寬可以多寬就少了一截：別的行也不折的話，框會跟著變窄。
    // 所以在原處換行的時候把框的寬釘在原本的寬（min-width，照算出來的寬取到 1/64 點）。
    // 釘住的時候框不會跟著變窄：量版面的時候照原本寫（statLoose）、重寫框（statSet）都先放掉；框能多寬的條件（statPinSig）變了，hud() 也放掉、重挑
    // 先全部藏起來、拿掉並在原處換行、釘住寬：換行都在原處、框是原本的寬，畫出來跟只拿掉一模一樣，多半一次就成（只排一次版面）；
    // 釘住的寬用不到也留著（框照樣是原本的寬；試著放掉要多排一次）。不成（沒見過）才從頭一個一個試
    cand.forEach(c => set(c, c.k === 'x' ? 2 : 1));
    if (cand.some(c => c.k === 'x')) st.style.minWidth = pin;
    let ok = good();
    if (!ok) {   // 沒見過：放掉，從頭一個一個試
      st.style.minWidth = '';
      cand.forEach(c => set(c, 1));
      ok = good();   // 只拿掉、不換行、不釘
      if (!ok) {   // 先只藏行首的，再一個一個試行尾的（先只拿掉，再拿掉並換行）
        st.style.minWidth = pin;
        cand.forEach(c => { if (c.k === 'x') set(c, 0); });
        ok = good();
        if (!ok) cand.forEach(c => set(c, 0));
        else for (const c of cand) if (c.k === 'x') {
          set(c, 1); if (good()) continue;
          set(c, 2); if (good()) continue;
          // 這一行只有一塊（「enemies 0 ·」）：少了「 ·」它自己就擠得上前一行（前一行結尾的「·」已經拿掉了，「wave ●●」後面空出來）。
          // 前一行拿掉的那一點也在原處換行，這一塊就留在這一行
          const up = cand.filter(d => d !== c && d.k === 'x' && d.on === 1 && d.g.row === c.g.row);
          up.forEach(d => set(d, 2)); if (up.length && good()) continue;
          up.forEach(d => set(d, 1)); set(c, 0); ok = good();
        }
      }
      if (ok && st.style.minWidth) { st.style.minWidth = ''; if (!good()) st.style.minWidth = pin; }   // 用不到釘住的寬就放掉
    }
    if (!ok && !good()) { statSet(st, html); cand.forEach(c => { c.on = 0; }); }   // 包了一層就不一樣（沒見過）：放回原樣
    if (!ok || !cand.some(c => c.on)) st.style.minWidth = '';
    ui.statPin = st.style.minWidth ? statPinSig(st) : null; S.pin = ui.statPin ? 1 : 0;
    cand.forEach(c => { if (!c.on) S.keep++; else S[c.k]++; if (c.on === 2) S.br++; });
  }
  // 量版面的時候（touch.js 的 frame()、電腦的 fitTop()）照原本的寫，量完照排好的寬重挑
  function statLoose(on) { if (!!ui.statLoose === !!on) return; ui.statLoose = !!on; ui.statSig = ''; syncStatus(); }
  // 狀態框不是因為換字變大變小（別處改了它能多寬，量版面的 touch.js、fitTop() 以外）：下一幀照新的寬重挑。
  // 最多半息一次（萬一字型、簡體轉換每次都差一點，不至於每幀重挑）；太快的那一次排到半息後（ui.statDue，hud() 看）
  if (window.ResizeObserver) new ResizeObserver(() => {
    const st = $('status');
    if (ui.statWH && st.offsetWidth + 'x' + st.offsetHeight !== ui.statWH) ui.statDue = Math.max(performance.now(), (ui.statROt || 0) + 500);
  }).observe($('status'));
  // 測試用：照現在的寬，三級各寫一次量寬高與伸出框外的片，量完放回原樣
  function statProbe() {
    const st = $('status'), P = ui.statP; if (!P || !st.getClientRects().length) return null;
    const keep = st.innerHTML, pinW = st.style.minWidth, pinS = ui.statPin, m = (r) => ({ w: +r.w.toFixed(3), h: +r.h.toFixed(3), lines: r.lines, over: r.over.flat().map(e => e.textContent), t: st.textContent });
    const L = (l) => [l, l, l], out = { lv: ui.statLv, B: m(statPut(st, P.B)) };
    let r = statPut(st, statHtml(P, L(3))); out.W0 = m(r);
    const sp = new Set(); r.over.flat().forEach(e => { if (e.dataset.u) sp.add(+e.dataset.u); });
    if (sp.size) r = statPut(st, statHtml(P, L(3), sp));
    out.W = m(r); out.S = m(statPut(st, statHtml(P, L(2)))); out.N = m(statPut(st, statHtml(P, L(1))));
    st.innerHTML = keep; st.style.minWidth = pinW; ui.statPin = pinS;
    return out;
  }
  function hud() {
    if (game.state !== 'reward' && !$('reward').classList.contains('hidden')) show('reward', false);   // 不在三選一就不留著三選一（v0.13.5：它曾蓋住下一關的說明卡）
    const p = game.p; if (!p || game.state === 'start') return;
    setP($('hp-fill'), p.hp / p.hpMax); setT($('hp-num'), game.god() ? T('無敵', 'god', '無敵', 'bất tử') : Math.ceil(p.hp) + '／' + p.hpMax);   // 無敵格：命不會動，只寫「無敵」（數字擺不下）
    $('ink-bar').classList.toggle('hidden', game.dim <= 1);
    $('bars').classList.toggle('hidden', game.dim === 0);
    setP($('ink-fill'), p.ink / p.inkMax); setP($('jade-fill'), p.jade / p.inkMax);
    setT($('ink-num'), Math.floor(p.ink) + '／' + p.inkMax + (p.jade > 0 ? T(' 玉', ' jade ', ' 玉', ' ngọc ') + Math.ceil(p.jade) : ''));
    setP($('wei-fill'), p.wei / 100);
    const ready = game.state === 'ascend';
    $('wei-bar').classList.toggle('full', ready);
    setT($('wei-num'), ready ? T('可升維', 'Ascend!', '上げられる', 'Thăng chiều!') : Math.floor(p.wei) + '%');
    if (ui.statPin && ui.statPin !== statPinSig($('status'))) { $('status').style.minWidth = ''; ui.statPin = null; ui.statSig = ''; }   // v0.14.16 釘住了寬，框能多寬的條件變了：放掉、重挑
    if (ui.statDue && performance.now() >= ui.statDue) { ui.statDue = 0; ui.statROt = performance.now(); ui.statSig = ''; }   // v0.14.15 狀態框能多寬變了：重挑寫法
    syncStatus();
    const fsig = ui.statSig + '|' + ui.barSig + '|' + ($('btn-view')._t || '') + '|' + [...document.querySelectorAll('#topright .hudbtns > button')].map(x => x.classList.contains('hidden') ? 0 : 1).join('') + '|' + EN.lang + '|' + VW() + 'x' + VH() + '|' + TOUCH.on;
    if (ui.fitSig !== fsig) { ui.fitSig = fsig; fitTop(); }
    const b = game.boss;
    show('bossbar', !!b);
    if (b) { setP($('boss-fill'), b.hp / b.hpMax); $('bossbar').querySelector('b').textContent = bossLabel(b.shields ? b.shields.length : 0); }
    let top0 = Math.max(render.oy, (ui.sbBottom || 0) - 2), bar0 = top0;   // v0.13.8：筆鍵列往下挪、紙沒跟著挪時（三維十三鍵 1280–1359 寬），塗的命條與提示排在筆鍵列底下
    // v0.14.13 觸控橫拿：紙照畫出來的寬排，會升到狀態框旁邊（比 --tt 高）。正上方的提示跟紙那一塊一樣寬，照舊排在 --tt 底下；
    // 塗的命條只讓開它自己那麼寬上面的介面（寬照這隻塗出來以後最寬的那一次算：字盾破了字變短、條變窄，也不往上跳）。兩樣都不會比原本低
    if (TOUCH.on && TOUCH.land && render.inset) {
      top0 = Math.max(top0, TOUCH.tt || 0);
      if (b) {
        const q = bcr($('bossbar')), c = (q.left + q.right) / 2;
        if (ui.bossK !== render.inset) { ui.bossK = render.inset; ui.bossW = 0; }
        ui.bossW = Math.max(ui.bossW || 0, q.width);
        bar0 = Math.max(bar0, TOUCH.hudBottom(c - ui.bossW / 2, c + ui.bossW / 2) + 6);
      } else ui.bossW = 0;
    }
    let ttv = Math.round(b ? Math.max(top0 + 10, bar0 + 44) : top0 + 10);
    { const bn = $('banner'); if (!bn.classList.contains('hidden') && (bn.classList.contains('settle') || bannerOn())) { placeBanner(); syncBanner(); foldBanner(); } }   // v0.14.5 開場的橫幅：介面挪了才重擺（淡完了、等收的那一段不量）；v0.14.6 轉場的照轉場走了多久放；v0.14.7 手機上轉場的 1.6 息後收起說明
    loreSlip();   // v0.14.8 拿掉的開場說明：橫幅收了改用小紙籤再說一次
    // v0.14.5 正上方的提示碰得到橫幅就排在它底下（提示疊成好幾條時往下長，量現在有多高；左右錯開的不必讓）
    const bq = bannerBox();
    if (bq) { const tb = $('toasts'), th = Math.max(34, tb.offsetHeight), tq = tb.children.length ? bcr(tb) : null; if (bq.t < ttv + th && bq.b > ttv && (!tq || (tq.left < bq.r && tq.right > bq.l))) ttv = Math.round(bq.b); }
    const bt = Math.round(bar0 + 8) + 'px', tt = ttv + 'px';
    if ($('bossbar').style.top !== bt) $('bossbar').style.top = bt;
    if ($('toasts').style.top !== tt) $('toasts').style.top = tt;
    if (game.pro && $('prologue').classList.contains('hidden') === false && VW() >= 1100) { const pt = Math.round(render.sy(5.4)) + 'px'; if ($('prologue').style.top !== pt) $('prologue').style.top = pt; }
    if (game.tutor && VW() >= 1100) { const ct = Math.round(render.sy(R.LINE.y) + 1.1 * render.T) + 'px'; if ($('coach').style.top !== ct) $('coach').style.top = ct; }
    const gb = $('gapbar'); if (gb) setP(gb, game.dim <= 1 ? 0 : game.bufT / (P.gap + 0.15 * game.boon('心正')));
    syncStrokebar();
    syncKeys();
    syncViewBtn();
    syncNewMark();   // v0.14.11 手機上字表鈕的「新」
    renderCopybook();
    renderBrush();
    { const k = ui.fitSig + '|' + ui.lastSig + '|' + ui.bookFit + '|' + game.dim; if (ui.paperChk !== k) { ui.paperChk = k; fitPaper(); } }   // v0.13.23 字帖換了、折成兩排：紙照筆跡欄重排
    syncAim();
    if (game.dim === 0 && game.pro) render.room0 = room0();
    syncTags();
    if (game.state === 'play' && game.dim >= 1 && p.hp < 0.35 * p.hpMax && !game.god() && !game.tutor) tip('hp', game.dim === 1
      ? T('命不多了：別讓敵貼著你，先寫正最前面那一個。寫完這一段會回一些命。', 'HP is low: don’t let enemies reach you. Correct the one in front first. Clearing this stretch restores some HP.', 'HP が少ない：敵に張りつかれないよう、いちばん前の字から正す。この区間を書き終えると HP が少し戻る。', 'Máu đã thấp: đừng để địch áp sát, hãy sửa đúng con đứng đầu trước. Viết xong đoạn này sẽ hồi một ít máu.')
      : T('命不多了。有墨時，傷的六成由墨扛；寫完這一關會回一些命。', 'HP is low. While you have ink, it takes 60% of the damage; clearing this level restores some HP.', 'HP が少ない。墨があるうちは、ダメージの六割を墨が受ける。この関を書き終えると HP が少し戻る。', 'Máu đã thấp. Khi còn mực, mực gánh 60% sát thương; viết xong màn này sẽ hồi một ít máu.'), $('bars').querySelector('.hbar.hp'));
  }

  // ---------- 引路（v0.13.7，使用者照《墨畫蒼生》的引路要的「乙」）----------
  // 序章框、一維教程框、十三筆教學講到畫面上的某一處時，框畫一條墨線連過去，那一處圈一道朱色虛線；框若蓋到「人」就挪開。
  // 指哪裡：序章是亮著的那一鍵（ui.proNext）；教程照每一步的 aim（tutor.js）
  const keyEl = (c) => $('strokebar').querySelector('[data-code="' + c + '"]');
  function aimSpec() {
    if (ui.panel || ui.pauseOpen || game.state !== 'play') return null;
    if (game.pro && !$('prologue').classList.contains('hidden')) return ui.proNext && keyEl(ui.proNext) ? { box: $('prologue'), el: keyEl(ui.proNext) } : null;
    const tu = game.tutor, box = $('coach');
    if (!tu || !tu.step || !tu.step.aim || box.classList.contains('hidden')) return null;
    const a = tu.step.aim, cv = bcr($('world')), at = (q) => q ? { box, pt: [cv.left + q[0], cv.top + q[1], q[2]] } : null;
    if (a === 'player') return at(render.you);
    if (a === 'goal') { const o = tu.goal, q = o && render.proj(game, [o.x, o.y, o.z]); return q ? at([q[0], q[1], Math.max(14, o.r * q[2])]) : null; }   // v0.13.13 第三章的教程：要走去的金圈
    if (a === 'tfoe') { const f = game.foes.find(e => e.live && e.tut && !e.doomed && e.scr); return f ? at(f.scr) : null; }   // 練習的那一個敵
    // v0.13.15 第四章的教程：w 尺上的金線；太遠的那一個先指尺上的點，影子出來了改指影子
    if (a === 'wgoal') { const o = tu.goal, w = render.wr; return o && w && o.w !== undefined ? at([w.x + 21, w.at(o.w), 12]) : null; }
    if (a === 'wfoe') { const f = game.foes.find(e => e.live && e.tut && !e.doomed), w = render.wr; if (!f) return null; if (SPACE.seen(game, f) && f.scr && f.scrF >= render.frameN - 1) return at(f.scr); return w ? at([w.x + 28, w.at(f.w || 0), 10]) : null; }
    if (a === 'bar') return { box, el: $('strokebar') };
    if (a === 'wei') return { box, el: $('wei-bar') };
    if (a === 'extra') return { box, els: R.STROKE_EXTRA.map(keyEl).filter(Boolean) };
    if (a === 'front') { const f = game.line && LINE.front(game, game.line.face); return f && f.scr ? at(f.scr) : null; }
    if (a.key) return keyEl(a.key) ? { box, el: keyEl(a.key) } : null;
    if (a.foe) { const f = game.foes.find(e => e.live && e.t === a.foe && e.scr); return f ? at(a.up ? [f.scr[0], f.scr[1] - 1.05 * render.T, f.scr[2] * 0.9] : f.scr) : null; }
    if (a.cb) { const el = [...document.querySelectorAll('#copybook .cb')].find(x => { const c = x.querySelector('.c'); return c && c.textContent === a.cb; }); return el ? { box, el } : null; }
    return null;
  }
  // 框蓋到人就挪：先放回原位再量，蓋到了照人的上下哪一邊放得下擺過去
  function avoidYou(box) {
    if (!box || box.classList.contains('hidden')) return;
    if (box.dataset.av) { box.style.top = box.dataset.av0 || ''; box.style.bottom = ''; delete box.dataset.av; delete box.dataset.av0; }
    if (!render.you) return;
    const cv = bcr($('world')), x = cv.left + render.you[0], y = cv.top + render.you[1], r = render.you[2] + 14, b = bcr(box);
    if (x + r < b.left || x - r > b.right || y + r < b.top || y - r > b.bottom) return;
    const below = y + r + 10, above = y - r - 10 - b.height;
    box.dataset.av0 = box.style.top; box.dataset.av = '1';
    box.style.top = Math.round(below + b.height <= VH() - 8 ? below : Math.max(8, above)) + 'px'; box.style.bottom = 'auto';   // 釘在下面的面板（窄的視窗、平板）挪了上緣也要放開下緣，不然會撐滿
  }
  // 序章那一格紙能放多大（v0.13.23 毛氈）：點的上下各空幾格——上面讓開頂上的筆列、右上的鈕，下面讓開序章面板、筆跡欄；look.js 的 cell0() 照它定紙的大小、把寫的筆縮進紅框
  function room0() {
    const cv = bcr($('world')), T = render.T, cx = cv.left + render.sx(R.W / 2), cy = cv.top + render.sy(PROLOGUE.Y), half = 2.5 * T;
    let up = cy - cv.top, dn = cv.bottom - cy;
    for (const id of ['strokebar', 'topright', 'seal', 'keys', 'prologue', 'brush', 'copybook']) {
      const el = $(id); if (!el || el.classList.contains('hidden') || !el.getClientRects().length) continue;
      const r = bcr(el); if (!r.width || !r.height || r.right <= cx - half || r.left >= cx + half) continue;
      if (r.bottom <= cy) up = Math.min(up, cy - r.bottom); else if (r.top >= cy) dn = Math.min(dn, r.top - cy);
    }
    return Math.min(up - 4, dn - 8) / T;
  }
  function syncAim() {
    for (const id of ['coach', 'prologue']) avoidYou($(id));
    for (const d of $('slips').children) if ((d._anchor && d._anchor !== 'you') || d._wait) placeSlip(d);   // 指著人的擺好就不動；在等橫幅淡掉的每幀看一次
    for (const d of $('lore').children) slipUnder(d);   // v0.14.8 說明紙籤看底下有沒有人或敵、上面有沒有名籤
    const svg = $('aim'), sp = aimSpec();
    if (!sp) { if (!svg.classList.contains('hidden')) svg.classList.add('hidden'); return; }
    // 目標的框：介面元素照它的外框（I O P 三鍵合起來），畫布上的點照半徑
    let t;
    if (sp.pt) { const [x, y, r] = sp.pt, rr = Math.max(16, r + 8); t = { l: x - rr, t: y - rr, r: x + rr, b: y + rr, round: rr }; }
    else { const rs = (sp.els || [sp.el]).map(e => bcr(e)).filter(q => q.width > 0); if (!rs.length) { svg.classList.add('hidden'); return; }
      t = { l: Math.min(...rs.map(q => q.left)) - 5, t: Math.min(...rs.map(q => q.top)) - 5, r: Math.max(...rs.map(q => q.right)) + 5, b: Math.max(...rs.map(q => q.bottom)) + 5, round: 7 }; }
    const bx = bcr(sp.box), cx = (t.l + t.r) / 2, cy = (t.t + t.b) / 2;
    // 線從框上離目標最近的那一點起，到圈上離那一點最近的地方
    const sx = U.clamp(cx, bx.left + 10, bx.right - 10), sy = U.clamp(cy, bx.top, bx.bottom);
    const ex = U.clamp(sx, t.l, t.r), ey = U.clamp(sy, t.t, t.b);
    let dx = ex - sx, dy = ey - sy, len = Math.hypot(dx, dy);
    const ring = svg.querySelector('.aim-ring'), line = svg.querySelector('.aim-line'), dot = svg.querySelector('.aim-dot');
    ring.setAttribute('x', t.l.toFixed(1)); ring.setAttribute('y', t.t.toFixed(1)); ring.setAttribute('width', (t.r - t.l).toFixed(1)); ring.setAttribute('height', (t.b - t.t).toFixed(1));
    ring.setAttribute('rx', t.round.toFixed(1)); ring.setAttribute('ry', t.round.toFixed(1));
    if (len < 14 || (sx >= t.l && sx <= t.r && sy >= t.t && sy <= t.b)) { line.setAttribute('d', ''); dot.setAttribute('r', '0'); }
    else {   // 微微彎一點的墨線（往順時鐘那一側鼓），末端一個墨點
      const k = Math.min(28, len * 0.14), mx = (sx + ex) / 2 - dy / len * k, my = (sy + ey) / 2 + dx / len * k;
      line.setAttribute('d', 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1));
      dot.setAttribute('cx', ex.toFixed(1)); dot.setAttribute('cy', ey.toFixed(1)); dot.setAttribute('r', '3.2');
    }
    svg.classList.remove('hidden');
  }

  // ---------- 小紙籤（v0.13.7，使用者照《墨畫蒼生》的小紙籤要的「丙」）----------
  // 一件事第一次發生時，從那一處浮起一張小紙籤說一句（筆散了、成字落實、墨不夠、招字用完、命不多），同一件事只說一次（xieyi.zhan.tips，跟著人）。
  // 不擋遊戲、點不到（pointer-events: none），幾息後自己淡掉；開著面板時被面板蓋住
  const TIPS_KEY = 'xieyi.zhan.tips';
  const tipsGet = () => { try { const o = JSON.parse(localStorage.getItem(TIPS_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  function tip(id, text, anchor) {
    if (game.drill) return;   // 起始頁的三維教程什麼都不記（v0.13.14）：第一次的小紙籤留給真的那一局
    const o = tipsGet(); if (o[id]) return;
    o[id] = 1; try { localStorage.setItem(TIPS_KEY, JSON.stringify(o)); } catch (e) { /* 存不了：這一次照樣說 */ }
    slip(text, anchor, id);
  }
  function untip(id) {   // v0.14.9 第一次才說的小紙籤收著、一次都沒出來就不在玩了（讓開初見名籤時收起來，這一關就結束了）：當作沒說過，下次再說
    if (game.drill) return;
    const o = tipsGet(); if (!o[id]) return;
    delete o[id]; try { localStorage.setItem(TIPS_KEY, JSON.stringify(o)); } catch (e) { /* 存不了：照舊當說過 */ }
  }
  // 擺在 anchor 旁邊放得下的那一側；指著介面元素的每一幀跟著它重擺（剛開局時右上那排鈕還會往下挪），指著「人」的擺好就不動
  function placeSlip(d) {
    const anchor = d._anchor, el = anchor && anchor !== 'you' ? anchor : null;
    const w = d.offsetWidth, h = d.offsetHeight, W = VW(), H = VH();
    if (d._spot && !el) { const b = slipSpot(d); if (b) { d.style.left = Math.round(b.l) + 'px'; d.style.top = Math.round(b.t) + 'px'; d._lap = b.lap; d._hard = b.hard; d._crowd = b.crowd; return; } }   // v0.14.8 說明紙籤（_lap：壓到別的字多少，_hard：壓到要按的多少，_crowd：幾成壓在介面上）
    let r;
    if (!el) { const cv = bcr($('world')), y = render.you || [cv.width / 2, cv.height / 2, 20]; r = { left: cv.left + y[0] - y[2], right: cv.left + y[0] + y[2], top: cv.top + y[1] - y[2], bottom: cv.top + y[1] + y[2] }; }
    else r = bcr(el);
    const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    // v0.13.22 命墨維收進一張籤（#bars）：擺在那張籤的右邊、讓開它 3 點的絹圈，高度照舊對著那一條（照墨條擺的話 1920 寬時離籤邊只剩 4 點，兩圈絹疊在一起）
    const box = el && el.closest ? el.closest('#bars') : null, rb = box ? bcr(box) : r;
    let x, y;
    if (el && r.right < W * 0.35) { x = rb.right + 12; y = cy - h / 2; }                 // 左邊的命條、墨條：擺在右邊
    else if (el && r.bottom < H * 0.3) { x = Math.min(rb.right, W) - w; y = rb.bottom + 10; }   // 頂上的鈕：擺在底下（命墨維擺在整張底下：手機橫拿照墨條擺會蓋住下面的維條，v0.13.7 起就這樣）
    else { x = cx - w / 2; y = r.top - h - 14; if (y < 8) y = r.bottom + 14; }
    x = U.clamp(x, 8, W - w - 8);
    const sb = $('strokebar');   // v0.13.8：別蓋在筆鍵列上（往下挪了的筆鍵列、觸控的筆盤）：先試它底下，放不下試它上面
    if (game.state !== 'start' && sb.getClientRects().length) { const q = bcr(sb); if (x < q.right && x + w > q.left && y < q.bottom && y + h > q.top) { if (q.bottom + 10 + h <= H - 8) y = q.bottom + 10; else if (q.top - 10 - h >= 8) y = q.top - 10 - h; } }
    // v0.14.5 讓開開場的橫幅：指著人的先試人底下；其餘先試橫幅右邊（指著右上那排鈕的還在鈕底下）、左邊、底下、上面。
    // 同一張紙籤記住第一次讓開的那一塊，橫幅收了也不跳回去
    // 橫幅亮著時跟著它現在的位置讓（它開場頭一秒還會挪：人在畫面上挪了、右上那一欄往下長了），收了以後照最後讓開的那一塊。
    // 讓到的地方要整張在畫面裡、不碰橫幅、也不壓到介面（手機上讓到橫幅上面，會蓋住右上那排鈕）
    const cur = bannerBox(), bn = cur || d._ban, hit = (yy, xx) => bn && xx < bn.r && xx + w > bn.l && yy < bn.b && yy + h > bn.t;
    d._wait = false;
    const yp = d._yp && !(cur && hit(d._yp[1], d._yp[0])) ? d._yp : null;
    if (yp) [x, y] = yp;   // v0.14.9 讓開過初見名籤、v0.14.10 讓開過介面：照讓到的那一處，不跳回原處；v0.14.10 起橫幅亮著時也一樣（碰到橫幅才照下面先讓橫幅）
    else if (hit(y, x) && !cur && d._pick) [x, y] = d._pick;   // v0.14.8 橫幅收了：照收的那一刻挑好的位置，不再跟著人跳
    else if (hit(y, x)) {
      d._ban = bn;
      const cv = bcr($('world')), yo = render.you, me = yo ? { l: cv.left + yo[0] - yo[2], t: cv.top + yo[1] - yo[2], r: cv.left + yo[0] + yo[2], b: cv.top + yo[1] + yo[2] } : null;   // v0.14.8 也不蓋人（「這一關的新字」指著右上的「字表」，讓到橫幅底下時整張蓋在人身上）
      const hud = banHud().concat(me ? [me] : []), free = ([xx, yy]) => xx >= 8 && xx + w <= W - 8 && yy >= 8 && yy + h <= H - 8 && !hit(yy, xx) && !hud.some(o => xx < o.r + 4 && xx + w > o.l - 4 && yy < o.b + 4 && yy + h > o.t - 4);
      const cand = [!el ? [x, r.bottom + 14] : null, [bn.r, y], [bn.l - w, y], [x, bn.b], [x, bn.t - h]], spot = cand.find(c => c && free(c));
      if (spot) [x, y] = spot;
      else if (cur) d._wait = true;   // 哪裡都放不下（手機）：先藏著，等橫幅淡掉（第一次擺的 slip() 收起來晚一點再出，每幀重擺的先藏）
      else {   // v0.14.8 橫幅收了還是哪裡都不乾淨（手機）：指著介面的（「這一關的新字」）照說明紙籤的找法在整個畫面上找、對著它指的那一塊（slipSpot）；
        // 原本在原處、四個讓開的位置裡挑壓到介面與人最少的，五個都壓到東西時常挑蓋人（人那一塊小，蓋了算起來少）
        const b = el ? slipSpot(d, r) : null;
        if (b) [x, y] = [b.l, b.t];
        else {
          const bad = ([xx, yy]) => { const q = { l: U.clamp(xx, 8, W - w - 8), t: U.clamp(yy, 8, H - h - 8) }; q.r = q.l + w; q.b = q.t + h; let s0 = 0; for (const o of hud) s0 += overlap(q, o) * (o === me ? 10 : 4); return s0; };
          [x, y] = [[x, y]].concat(cand.filter(Boolean)).reduce((a, c) => bad(c) < bad(a) ? c : a);
        }
      }
      if (!cur) d._pick = [x, y];
    } else if (cur) d._ban = null;
    const L = Math.round(U.clamp(x, 8, W - w - 8)) + 'px', T0 = Math.round(U.clamp(y, 8, H - h - 8)) + 'px';
    if (d.style.left !== L) d.style.left = L; if (d.style.top !== T0) d.style.top = T0;
    const vis = d._wait || d._ytag || d._hhold ? 'hidden' : '';   // v0.14.9 _ytag：讓開初見名籤時找不到地方，先收著（slipYield 管出來與時間）；v0.14.10 _hhold：開場的介面還在挪，先藏著（slipHud 管出來與時間）
    if (d.style.visibility !== vis) {
      d.style.visibility = vis;
      if (d._wait) { clearTimeout(d._t1); clearTimeout(d._t2); d.classList.remove('out'); }   // 藏著的時候不算時間
      else if (d.isConnected && d._life) { d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; armSlip(d); d._hnew = true; }   // 出來了：重新滑進來，從頭算多久收（_hnew：v0.14.10 這一幀才露出來，壓到介面就馬上挪、不算次數）
    }
  }
  // anchor：介面元素、'you'（畫布上的「人」）
  // opt.spot（v0.14.8 說明紙籤）：擺在哪、多寬由 slipSpot 在整個畫面上試著挑；人還沒畫出來（照舊擺在人上面）時寬照紙那一塊放到 360 點
  function slip(text, anchor, id, opt) {
    const box = $(opt && opt.spot ? 'lore' : 'slips'); if (!box) return;   // 說明紙籤放在名籤底下那一層（#lore）
    const old = id && box.querySelector('[data-tip="' + id + '"]'); if (old) old.remove();
    const d = document.createElement('div'); d.className = 'slip'; if (id) d.dataset.tip = id; d.textContent = text; d.toggleAttribute('data-noconv', EN.on);
    if (opt && opt.spot) { const rm = banRoom(); d._spot = true; d.classList.add('lore'); d.style.maxWidth = Math.round(U.clamp(rm.r - rm.l - 16, 200, 360)) + 'px'; }
    box.appendChild(d);
    d._life = Math.max(4200, 2200 + text.length * (EN.on ? 45 : 110));
    d._anchor = anchor || 'you'; placeSlip(d);
    if (!d._spot) { slipYield(d, true); if (d._ytag) d._unseen = true; }   // v0.14.9 一出來就蓋到初見名籤：先讓開再浮出來（找不到地方就先收著；_unseen：還一次都沒出來）
    if (!d._spot) slipHud(d, true);   // v0.14.10 一出來就壓到介面：先換到不壓介面的地方再浮出來
    if (d._spot) { d._age = 0; d._read = 0; d._ts = 0; d._sig = loreSig(); d._moves = 0; }   // v0.14.8 說明紙籤自己算多久收（slipUnder：被蓋著、暫停的時候不算）；記下擺的時候版面的樣子
    else if (!d._wait && !d._ytag && !d._hhold) armSlip(d);   // v0.14.5 跟開場的橫幅擺不開（手機上哪裡都放不下）：先藏著，橫幅淡掉、出來了才開始算多久收（placeSlip）
    return d;
  }
  function armSlip(d, ms) {   // ms：v0.14.9 讓開初見名籤收起來以後再出來，照收起來時還剩多少接著算
    if (d._spot) return;
    clearTimeout(d._t1); clearTimeout(d._t2);
    const life = ms || d._life; d._armT = performance.now() - (d._life - life);   // _armT：照整段 life 往回推的起點（收起來時算還剩多少）
    d._t1 = setTimeout(() => d.classList.add('out'), life); d._t2 = setTimeout(() => d.remove(), life + 600);
  }
  // v0.14.8 說明紙籤擺在哪：這張要亮好幾息、擺好就不動，所以整個畫面每 LORE_STEP 點試一個位置、寬照 LORE_WS 幾種試（寬一點折的行少、矮一點，
  // 塞得進人上下那一條空處；窄一點高一點，塞得進人左右），挑扣分最少的：蓋到的面積乘上那樣東西多要緊，加上離人多遠（點 × 高 × LORE_FAR）、
  // 擺在人前面（朝向那一側）多一點（LORE_AHEAD，同 tagOrder 先試背對朝向的那一側）、離人的正中多遠一點點（LORE_MID，一樣空的話對齊人）。
  //   不能蓋（LORE_NEVER）：人、筆盤、搖桿與左手那幾顆鈕、閃、右上那排鈕、教程框、序章面板、按鍵說明、看看四周的列——蓋了就看不到自己、找不到要按的
  //   蓋一下還行（LORE_HUD）：命墨維、塗的命條、筆跡欄、成就卡 20，字帖、一維的提示列 10，右上的狀態框、角上的小圖（展開圖、俯視圖、w 尺）8，印 4
  //   別的字（「這一關的新字」紙籤、名籤與題字、正上方的提示）60：疊在一起兩張都讀不了；一維的線 6：敵沿著它來、頭上掛著筆順；人要走的那一側 3、敵 2.5、飄字 2
  // 原本照提示的四側（tagSpot）擺、寬固定到 360、介面一律算 100：Galaxy S9+ 一維第一段人底下明明空著一塊，360 寬折成四行、高出 15 點壓到筆跡欄，
  // 結果擺到人左邊、被畫面邊推回來蓋住人（淡成三成，讀不了）。第一代 SE 這種 320 點高的手機，英文、越南文的說明怎麼擺都會蓋到一點東西：
  // 照上面的輕重，蓋狀態框、小圖、字帖，不蓋人與要按的。左右不進瀏海（body 的左右留白比 16 點寬就是瀏海）。人還沒畫出來就照舊擺在人上面（placeSlip）
  // 蓋到人的身子中心、或人那一塊的四分之一以上（slipUnder 淡下去的條件）一律不行（LORE_BLOCK）：三四維的鏡頭跟著人，人在畫面上幾乎不動，
  // 蓋到了就一直淡著、讀不了（第一代 SE 四維的人在俯視圖底下，人上面又擠，原本寧可蓋人一角）；敵在底下的多扣 LORE_UNDER（敵會走開，扣少一點）
  const LORE_HUD = [['strokebar', 100], ['tleft', 100], ['tdash', 100], ['#topright .hudbtns', 100], ['coach', 100], ['prologue', 100], ['keys', 100], ['lookbar', 100],
    ['bars', 20], ['bossbar', 20], ['brush', 20], ['achpop', 20], ['copybook', 10], ['gapbar', 10], ['status', 8], ['seal', 4]];
  const LORE_NEVER = 100, LORE_MINI = 8, LORE_TEXT = 60, LORE_LINE = 6, LORE_FOE = 2.5, LORE_FAR = 0.4, LORE_AHEAD = 40, LORE_MID = 0.05, LORE_BLOCK = 1e7, LORE_UNDER = 1500;
  const LORE_STEP = 8, LORE_WS = [200, 240, 280, 320, 360, 400, 440];
  // anc：指著介面上的哪一塊（「這一關的新字」指著右上的字表鈕；照那一塊算遠近、寬不換），沒給就是說明紙籤（照人算、寬照 LORE_WS 試）
  function slipSpot(d, anc, extra, ws) {   // extra：v0.14.9 另外要讓開的 [框, 輕重]（讓開初見名籤時：名籤本身、它跟著敵會擺到的四側）；ws：v0.14.10 指著介面的也試這幾種寬（照原本的寬擺不下時）
    const cv = bcr($('world')), obs = tagObstacles(cv, d); if (!obs.you && !anc) return null;
    const A = anc ? { l: anc.left - 6, t: anc.top - 6, r: anc.right + 6, b: anc.bottom + 6 } : obs.you, W = VW(), H = VH(), f = anc ? null : faceScr(), ax = (A.l + A.r) / 2, ay = (A.t + A.b) / 2, T = render.T;
    const U0 = render.you ? [[cv.left + render.you[0], cv.top + render.you[1], render.you[2], LORE_BLOCK]] : [];   // 蓋了會淡下去的：人（身子的中心、半徑）、敵（中心、頭上連筆順那一塊）
    for (const e of game.foes || []) if (e.scr && e.scrB && e.scrF === render.frameN) U0.push([cv.left + e.scr[0], cv.top + e.scr[1], 0, LORE_UNDER, { l: cv.left + e.scrB[0], t: cv.top + e.scrB[1], r: cv.left + e.scrB[2], b: cv.top + e.scrB[3] }]);
    // 蓋到算數的：中心在紙籤裡，或那一塊的 LORE_COVER 以上在紙籤底下。框與門檻先算好（v0.14.10：原本每試一格都重算一次）
    const UB = U0.map(([px, py, pr, k, B0]) => { const B = B0 || { l: px - pr, t: py - pr, r: px + pr, b: py + pr }; return [px, py, k, B, LORE_COVER * Math.max(1, (B.r - B.l) * (B.b - B.t))]; });
    const L = [], text = [], hard = [], hud = [];   // text：別的字（紙籤、名籤題字、正上方的提示），hard：要按的（筆盤、搖桿、閃、右上那排鈕……），hud：一直在的介面（連角上的小圖）
    for (const o of obs) if (!o.id && !o.out) { L.push([o, o === obs.you ? LORE_NEVER : o.e ? LORE_FOE : o.slip ? LORE_TEXT : o.k]); if (o.slip) text.push(o); }   // 人、人要走的路、敵、飄字、別的紙籤（介面另照 LORE_HUD）
    for (const [sel, k] of LORE_HUD) { const b = rectOf(sel[0] === '#' ? document.querySelector(sel) : $(sel)); if (b) { L.push([b, k]); if (k >= LORE_NEVER) hard.push(b); if (sel !== 'achpop') hud.push(b); } }
    for (const q of render.slipBox || []) { const b = { l: cv.left + q.l, t: cv.top + q.t, r: cv.left + q.r, b: cv.top + q.b }; L.push([b, LORE_MINI]); hud.push(b); }
    for (const o of tagList) if (o.box && o.shown) { L.push([o.box, LORE_TEXT]); text.push(o.box); }
    for (const t of $('toasts').children) { const b = rectOf(t); if (b) { L.push([b, LORE_TEXT]); text.push(b); } }
    if (game.dim === 1 && game.line) for (let x = 0.75; x < R.W; x += 1.5) { const q = render.lineAt(x); L.push([{ l: cv.left + q[0] - 0.75 * T, t: cv.top + q[1] - 1.5 * T, r: cv.left + q[0] + 0.75 * T, b: cv.top + q[1] + 0.8 * T }, LORE_LINE]); }
    for (const o of extra || []) L.push(o);
    L.sort((a, c) => c[1] - a[1]);   // 要緊的先算：一壓到筆盤就比最好的差，後面不必算
    const n = L.length, ol = L.map(o => o[0].l), ot = L.map(o => o[0].t), or = L.map(o => o[0].r), ob = L.map(o => o[0].b), ok = L.map(o => o[1]);
    const bs = getComputedStyle(document.body), pl = parseFloat(bs.paddingLeft) || 0, pr = parseFloat(bs.paddingRight) || 0;
    const x0 = pl > 16 ? pl : 8, xr = W - (pr > 16 ? pr : 8);
    let best = null; const seen = {};
    for (const mw of ws || (anc ? [0] : LORE_WS)) {
      if (mw > xr - x0) break;
      if (mw) d.style.maxWidth = mw + 'px';
      const w = d.offsetWidth, h = d.offsetHeight;
      if (seen[w + 'x' + h]) continue; seen[w + 'x' + h] = 1;
      const x1 = xr - w, y1 = H - h - 8; if (x1 < x0 || y1 < 8) continue;
      const xs = [], ys = []; for (let x = x0; x < x1; x += LORE_STEP) xs.push(x); xs.push(x1); for (let y = 8; y < y1; y += LORE_STEP) ys.push(y); ys.push(y1);
      // v0.14.10 一列一列試：這一列上下碰不到的人、敵、介面先挑掉（一列只算一次，不必每一格都算），留下的照原本的次序加——
      // 挑掉的本來就加 0，所以結果跟一格一格全算一模一樣（改的時候跟原本的寫法在 14 種開場逐次比過 1320 次，連隨機的障礙與錨點），只是快。
      // 擠的手機上讓開介面、讓開初見名籤要照幾種寬各試一遍：原本 CPU 慢四倍時那一幀要算 60–90 毫秒
      for (const y of ys) {
        const yb = y + h, UR = [], IR = [], IY = [];
        for (const u of UB) { const B = u[3], vf = Math.max(0, Math.min(yb, B.b) - Math.max(y, B.t)); if ((u[1] >= y && u[1] <= yb) || vf !== 0) UR.push([u, vf]); }
        for (let i = 0; i < n; i++) { const iy = Math.min(yb, ob[i]) - Math.max(y, ot[i]); if (!(iy <= 0)) { IR.push(i); IY.push(iy); } }
        const m = IR.length;
        for (const x of xs) {
          const cx = x + w / 2 - ax, cy = y + h / 2 - ay, dd = Math.hypot(cx, cy) || 1;
          let s = Math.hypot(Math.max(0, A.l - x - w, x - A.r), Math.max(0, A.t - y - h, y - A.b)) * h * LORE_FAR + dd * h * LORE_MID + (f ? LORE_AHEAD * (1 + (cx * f[0] + cy * f[1]) / dd) : 0);
          if (best && s >= best.s) continue;
          let us = 0;
          for (const [u, vf] of UR) { const B = u[3]; if ((u[0] >= x && u[0] <= x + w && u[1] >= y && u[1] <= yb) || Math.max(0, Math.min(x + w, B.r) - Math.max(x, B.l)) * vf >= u[4]) us += u[2]; }
          s += us; if (best && s >= best.s) continue;
          for (let j = 0; j < m; j++) {
            const i = IR[j], ix = Math.min(x + w, or[i]) - Math.max(x, ol[i]); if (ix <= 0) continue;
            s += ix * IY[j] * ok[i]; if (best && s >= best.s) break;
          }
          if (!best || s < best.s) best = { s, x, y, w, h, mw };
        }
      }
    }
    if (!best) return null;
    if (best.mw) d.style.maxWidth = best.mw + 'px';
    const box = { l: best.x, t: best.y, r: best.x + best.w, b: best.y + best.h, s: best.s };   // s：扣了多少分（v0.14.10 照幾種寬各找一次時比哪一個好）
    box.lap = text.reduce((a, o) => a + overlap(box, o), 0);   // 壓到別的字多少、壓到要按的多少（loreSlip：別的字還在就先等它們散了再擺）
    box.hard = hard.reduce((a, o) => a + overlap(box, o), 0);
    box.crowd = Math.min(1, hud.reduce((a, o) => a + overlap(box, o), 0) / Math.max(1, best.w * best.h));   // 紙籤有幾成壓在介面上（loreSlip：三成以上就不出）
    return box;
  }
  // 擺好就不動（跟著人走字會晃、讀不了）。人或敵走到它底下，那一處開一個透光的洞（CSS mask，style.css 的 .slip.lore）：看得到人、敵與敵頭上的筆順，
  // 字的其餘部分照樣讀得到。洞加起來佔了紙籤三成以上（LORE_HOLE，三四個敵擠在底下）才整張淡下去（.under）、不算時間。
  // 名籤、題字蓋在它上面（#lore 在 #tags 底下）：蓋到的那一塊跟洞一起算
  // 原本一有人或敵走到底下（蓋到中心，或那一塊的四分之一以上）就整張淡到三成、不算時間：手機上紙籤佔了紙的兩三成，二維正面開打那幾息敵從四邊進來、
  // 往人這裡聚，iPhone 13 英文二維正面紙籤出來 3.6 息一直淡著、一息也沒讀到，第一代 SE、Galaxy S9+ 一樣，一維第三段停在人旁邊打人的敵也是。
  // 亮多久照提示的算法，可是只算看得清、在玩的時候（整張淡著、暫停、開著面板不算），最多等到四倍才收
  const LORE_COVER = 0.25, LORE_HOLE = 0.3, LORE_MAX = 4, LORE_PAD = 24;   // LORE_PAD：洞的座標從紙籤外 24 點起算（mask 照紙籤四周各大 24 點，框外的絹圈與影子才不被裁掉）
  // 危險的預兆壓在紙籤底下（四維「歸」那一段開打就有：沿 w 壓過來的降維、射過來的墨團）：小的（墨團、墨池；三四維的墨團、雷落下的那一圈）
  // 跟人與敵一樣開洞；要看清全貌才躲得開的（散筆衝之前畫的線、環、塗的降維；三四維降維的洞與金盒子）開洞也露不全，壓到了整張淡下去、不算時間
  // （out.danger）。三四維的火燒的是一整段深度、畫面上四周都看得到，不算
  function loreHoles(q) {   // 紙籤（畫面上的框）底下的人與敵：[中心 x, y, 橢圓的半寬, 半高]，敵照它那一塊（連頭上的筆順）圍一個橢圓
    const cv = bcr($('world')), y = render.you, out = [];
    const add = (cx, cy, rx, ry) => { if (cx + rx > q.l && cx - rx < q.r && cy + ry > q.t && cy - ry < q.b) out.push([cx, cy, rx, ry]); };
    const hit = (P, m) => { if (!P.length) return false; let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const [x, z] of P) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, z); b = Math.max(b, z); } return cv.left + r + m > q.l && cv.left + l - m < q.r && cv.top + b + m > q.t && cv.top + t - m < q.b; };
    if (y) add(cv.left + y[0], cv.top + y[1], y[2] * 1.2 + 10, y[2] * 1.2 + 10);
    for (const e of game.foes || []) { const B = e.scrB; if (B && e.scrF === render.frameN) add(cv.left + (B[0] + B[2]) / 2, cv.top + (B[1] + B[3]) / 2, (B[2] - B[0]) * 0.72 + 8, (B[3] - B[1]) * 0.72 + 8); }
    if (game.dim === 2) for (const h of game.hz || []) {
      if (h.kind === 'sweep') { out.danger = true; continue; }   // 塗的降維掃過整張紙，留的那一道縫在哪都可能
      if (h.kind === 'line') { const a = render.proj(game, [h.ax, h.ay]), b = render.proj(game, [h.bx, h.by]); if (a && b && hit([a, b], (h.w || 0.7) * a[2] / 2 + 6)) out.danger = true; continue; }
      const a = render.proj(game, [h.x, h.y]); if (!a) continue;
      if (h.kind === 'ring') { if (hit([a], h.R * a[2] + 6)) out.danger = true; continue; }
      const r = (h.r || 0.5) * a[2] + 8; add(cv.left + a[0], cv.top + a[1], r * 1.2, r * 1.2);   // 墨池、甩出來的墨團
    }
    const sp = game.dim >= 3 && game.space, cam = render.cam;
    if (sp && cam) {
      for (const o of sp.orbs || []) { const a = cam.proj(o.x, o.y, o.z); if (a) { const r = Math.max(4, o.r * a[2]) + 8; add(cv.left + a[0], cv.top + a[1], r * 1.2, r * 1.2); } }
      for (const b of sp.bolts || []) { const a = cam.proj(b.x, b.y, game.p.z); if (a) { const r = b.r * a[2] + 8; add(cv.left + a[0], cv.top + a[1], r * 1.2, r * 1.2); } }
      for (const s of sp.sheets || []) {
        if (s.passed || s.dead) continue;
        const P = []; for (const z of s.axis === 'w' ? [s.z0, s.z1] : [s.z]) { const Q = cam.rect(z, s.hole[0], s.hole[1], s.hole[2], s.hole[3]); if (Q) P.push(...Q); }
        if (hit(P, 8)) out.danger = true;
      }
    }
    return out;
  }
  function slipUnder(d) {
    const q = rectOf(d); if (!q) return;
    const holes = loreHoles(q);
    let a = 0; for (const [cx, cy, rx, ry] of holes) a += overlap(q, { l: cx - rx, t: cy - ry, r: cx + rx, b: cy + ry }) * Math.PI / 4;   // 洞佔了多少：照外接方框疊到的面積乘 π/4 估
    for (const t of tagList) if (t.shown && t.box && !t.lost) a += overlap(q, t.box);   // 疊在上面的名籤、題字
    const hit = holes.danger || a >= LORE_HOLE * Math.max(1, (q.r - q.l) * (q.b - q.t));
    // 橢圓裡面六成透明、到邊上漸漸不透明；幾個洞疊起來取交集（mask-composite: intersect）
    const m = holes.map(([cx, cy, rx, ry]) => 'radial-gradient(' + Math.round(rx) + 'px ' + Math.round(ry) + 'px at ' + Math.round(cx - q.l + LORE_PAD) + 'px ' + Math.round(cy - q.t + LORE_PAD) + 'px, transparent 60%, #000 100%)').join(', ');
    d._hs = holes;   // 測試看洞開在哪（畫面上的座標）
    if (d._mask !== m) { d._mask = m; d.style.maskImage = m; d.style.webkitMaskImage = m; d._holes = holes.length; }
    if (d.classList.contains('under') !== hit) d.classList.toggle('under', hit);
    const now = performance.now(), dt = d._ts ? Math.min(100, now - d._ts) : 0; d._ts = now;
    if (d._gone || !canWrite()) return;
    if (d._moves < LORE_MOVES) {   // 版面挪了（觸控的版面重排、塗的命條出來了）：照新的版面重擺，滑過去（.slip.lore 的 left、top 有過渡）
      const sig = loreSig();
      if (sig !== d._sig) {
        d._sig = sig; d._moves++; const b = slipSpot(d);
        if (b && loreBad(b.hard, b.crowd)) { d._gone = true; d.classList.add('out'); setTimeout(() => d.remove(), 600); ui.loreSkip = d._key || ui.loreSkip; return; }   // 挪過去也放不下：收了（不壓要按的、不留一張被介面蓋掉一半的）
        if (b) { d.style.left = Math.round(b.l) + 'px'; d.style.top = Math.round(b.t) + 'px'; d._crowd = b.crowd; d._hard = b.hard; }
      }
    }
    d._age += dt; if (!hit) d._read += dt;
    if (d._read >= d._life || d._age >= d._life * LORE_MAX) { d._gone = true; d.classList.add('out'); setTimeout(() => d.remove(), 600); }
  }

  // ---------- 提示分四種、貼在發生的地方（v0.13.10，提案第 8 項；使用者：「跟著你的建議走」）----------
  // 原本三十來處提示都擠在正上方（最多四條、1.8 息）：離事發處遠，蓋到從上緣來的敵，手機上四條疊起來連人都蓋住。現在遊戲送提示時帶 at：
  //   'you'                            小紙籤：人身旁（被壓成一張紙、不成字、筆滯、近處無敵、敵慢了、風向變了），跟著人
  //   { bar: 'ink' }／{ bar: 'cb', ch }  貼著那一條：墨條、字帖那一格（墨不足、招字用完），小尖角對著它
  //   { meet: e }                      名籤：敵頭上（合成的字、錯筆、塗來了、塗要降維了、字盾），跟著敵走，敵沒了就淡掉；初見也是名籤
  //   { ev: [x, y(, z)] }              題字：事發處（正字、文替你打、抹掉墨、成字、降維的洞），擱在那一處（環上、三四維每幀照鏡頭投影）
  // 沒帶 at 的（一維只有五筆、十三筆只在通透開、第幾陣、視角、聲音、難度）照舊在正上方。
  // 擺法：上下左右四個位置都試，照蓋到人（人朝向的那一側也算）、敵（連頭上的筆順）、飄字、介面、別的提示的面積挑最空的那一側；
  // 同一種只留一條（人身旁一條、每一條一條、每個敵一條、題字最多三條）；錨點投影不到（鏡頭後、畫面外、轉場中）就退回正上方
  const TAG_LIFE = { you: 1900, bar: 2400, meet: 2600, ev: 1800 }, TAG_EV_MAX = 3, TAG_WAIT = 350;
  const TAG_HUD = ['bars', 'strokebar', 'topright', 'bossbar', 'brush', 'copybook', 'gapbar', 'keys', 'tleft', 'tdash', 'coach', 'prologue', 'banner', 'achpop', 'lookbar'];
  const SIDES = { up: [0, -1], down: [0, 1], right: [1, 0], left: [-1, 0] };
  const tagList = [];
  const rectOf = (el) => { if (!el || el.classList.contains('hidden') || !el.getClientRects().length) return null; const q = bcr(el); return q.width > 0 && q.height > 0 ? { l: q.left, t: q.top, r: q.right, b: q.bottom } : null; };
  const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const cbCell = (ch) => [...document.querySelectorAll('#copybook .cb')].find(x => { const c = x.querySelector('.c'); return c && c.textContent === ch; });
  const tagKind = (at) => (at === 'you' ? 'you' : !at || typeof at !== 'object' ? '' : at.bar ? 'bar' : at.meet ? 'meet' : at.ev ? 'ev' : '');
  // 錨點這一幀在畫面上的外框；拿不到（這一幀沒畫到、在畫面外、轉場中）回 null
  function tagAnchor(at, cv) {
    const W = VW(), H = VH(), on = (b) => { const x = (b.l + b.r) / 2, y = (b.t + b.b) / 2; return x >= 0 && x <= W && y >= 0 && y <= H ? b : null; };
    if (at === 'you') { const y = render.you; return y ? on({ l: cv.left + y[0] - y[2], t: cv.top + y[1] - y[2], r: cv.left + y[0] + y[2], b: cv.top + y[1] + y[2] }) : null; }
    if (at.bar) return rectOf(at.bar === 'ink' ? $('ink-bar') : cbCell(at.ch) || $('copybook'));
    if (at.meet) { const e = at.meet, B = e.scrB; return B && e.scrF === render.frameN && e.live !== false ? on({ l: cv.left + B[0], t: cv.top + B[1], r: cv.left + B[2], b: cv.top + B[3] }) : null; }
    if (at.ev) { const q = render.proj(game, typeof at.ev === 'function' ? at.ev() : at.ev); if (!q) return null; const rr = Math.max(8, 0.3 * q[2]); return on({ l: cv.left + q[0] - rr, t: cv.top + q[1] - rr, r: cv.left + q[0] + rr, b: cv.top + q[1] + rr }); }
    return null;
  }
  // 人朝哪裡（畫面上的方向）：一維照線上的朝向，二維照 p.fx／p.fy，三四維照鏡頭投影
  function faceScr() {
    const p = game.p; if (!p || !render.you) return null;
    if (game.dim === 1) return game.line ? [game.line.face || 1, 0] : null;
    if (game.dim === 2) return p.fx || p.fy ? [p.fx || 0, p.fy || 0] : null;
    if (game.dim >= 3 && render.cam) { const a = render.cam.proj(p.x, p.y, p.z), b = render.cam.proj(p.x + (p.fx || 0), p.y + (p.fy || 0), p.z); if (a && b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return d > 1 ? [(b[0] - a[0]) / d, (b[1] - a[1]) / d] : null; } }
    return null;
  }
  // 要讓開的東西（每幀量一次，擺之前；o.e 是那個敵，名籤不必讓開自己掛著的那一個）
  function tagObstacles(cv, skip) {   // skip：v0.14.8 擺說明紙籤時不算它自己
    const obs = [], y = render.you, T = render.T;
    if (y) {
      const x0 = cv.left + y[0], y0 = cv.top + y[1], rr = y[2] + 6, f = faceScr(), u = y[2] / 0.65 || T;
      obs.you = { l: x0 - rr, t: y0 - rr, r: x0 + rr, b: y0 + rr, k: 10 }; obs.push(obs.you);
      if (f) { const x1 = x0 + f[0] * 2.5 * u, y1 = y0 + f[1] * 2.5 * u, m = 0.7 * u; obs.push({ l: Math.min(x0, x1) - m, t: Math.min(y0, y1) - m, r: Math.max(x0, x1) + m, b: Math.max(y0, y1) + m, k: 3, path: true }); }   // 人朝向的那一側：往前兩格半，是人要走的路
    }
    for (const e of game.foes || []) if (e.scrB && e.scrF === render.frameN) { const B = e.scrB; obs.push({ l: cv.left + B[0], t: cv.top + B[1], r: cv.left + B[2], b: cv.top + B[3], k: 1.5, e }); }
    for (const x of game.texts || []) {   // 畫布上飄的字（正、倍、斷、+5……）
      const q = render.proj(game, [x.x, x.y, x.z]); if (!q) continue;
      const s = Math.max(13, 0.55 * q[2]), w = s * Math.max(1, String(x.s).length) * 0.6 + 4, cx = cv.left + q[0], cy = cv.top + q[1];
      obs.push({ l: cx - w, t: cy - 0.8 * q[2] - s * 0.7, r: cx + w, b: cy + s * 0.7, k: 2 });
    }
    for (const id of TAG_HUD) { if (id === 'banner' && !bannerOn()) continue; const b = rectOf($(id)); if (b) { b.k = 4; b.id = id; obs.push(b); } }   // v0.14.5 橫幅淡掉了就不必讓（v0.14.6 起淡完就收，轉場的也亮到轉場結束；留著保險）
    // v0.14.8 說明紙籤亮得久、擺好就不動：名籤、題字把它當介面（k 4，擋著就推過它），能不疊就不疊（四邊都擠還是疊上去的，蓋在它上面：#lore 在 #tags 底下）；
    // 正在淡掉的（.out，0.55 息就沒了）記下來，擺說明紙籤時不讓
    for (const d of [...$('slips').children, ...$('lore').children]) { if (d._wait || d._ytag || d === skip) continue; const b = rectOf(d); if (b) { b.k = d._spot ? 4 : 3; b.slip = true; b.out = d.classList.contains('out'); obs.push(b); } }
    return obs;
  }
  function tagSpot(t, A, side, obs) {
    const w = t.w, h = t.h, gap = t.kind === 'ev' ? 4 : 9, cx = (A.l + A.r) / 2, cy = (A.t + A.b) / 2;
    let x = side === 'up' || side === 'down' ? cx - w / 2 : side === 'right' ? A.r + gap : A.l - gap - w;
    let y = side === 'left' || side === 'right' ? cy - h / 2 : side === 'up' ? A.t - gap - h : A.b + gap;
    // 這一側擋著介面（命墨維三條、筆鍵列、右上那一欄……）或人：沿同一個方向推過它（墨不足往下擺時跳過「維」那一條）
    const hard = (b) => obs.find(q => (q.k === 4 || q.k === 10) && overlap(b, q) > 0);
    for (let n = 0; n < 3; n++) {
      const o = hard({ l: x, t: y, r: x + w, b: y + h });
      if (!o) break;
      // v0.13.22 往上、往下擺撞到的東西，先試左右挪開（還對著錨點至少 16 點），讓得開就不跳過它：
      // 字帖平均分排以後，中間那幾格的貼條往上擺會撞到正上方的筆跡欄，原本一跳就跳到筆跡欄上面、離那一格六十幾點
      if (side === 'up' || side === 'down') {
        const lo = A.l - w + 16, hi = A.r - 16, xs = [o.l - gap - w, o.r + gap].filter(x1 => x1 >= lo && x1 <= hi && x1 >= 6 && x1 + w <= VW() - 6 && !hard({ l: x1, t: y, r: x1 + w, b: y + h }));
        if (xs.length) { x = xs.sort((a, c) => Math.abs(a - x) - Math.abs(c - x))[0]; break; }
      }
      if (side === 'down') y = o.b + gap; else if (side === 'up') y = o.t - gap - h; else if (side === 'right') x = o.r + gap; else x = o.l - gap - w;
    }
    x = U.clamp(x, 6, Math.max(6, VW() - w - 6)); y = U.clamp(y, 6, Math.max(6, VH() - h - 6));
    return { l: x, t: y, r: x + w, b: y + h };
  }
  function tagScore(t, b, A, obs) {
    const far = Math.hypot(Math.max(0, A.l - b.r, b.l - A.r), Math.max(0, A.t - b.b, b.t - A.b));
    let s = overlap(b, A) * (t.kind === 'you' ? 10 : 6) + far * t.h;   // 別蓋住指著的那一處；推得越遠越不好（遠一點的空處才比近處稍擠的好）
    for (const o of obs) if (!o.e || o.e !== t.at.meet) s += overlap(b, o) * o.k;
    for (const o of tagList) if (o !== t && o.box && o.shown) s += overlap(b, o.box) * 3;
    return s;
  }
  function tagOrder(t) {
    if (t.kind === 'bar') return ['right', 'down', 'up', 'left'];
    const f = t.kind === 'you' && faceScr();
    if (f) return Object.keys(SIDES).sort((a, c) => (SIDES[a][0] * f[0] + SIDES[a][1] * f[1]) - (SIDES[c][0] * f[0] + SIDES[c][1] * f[1]));   // 先試背對人朝向的那一側
    return ['up', 'down', 'right', 'left'];
  }
  function tagPlace(t, A, obs, now) {
    const order = tagOrder(t), you = obs.you, A0 = A;
    if (t.kind !== 'you' && you && overlap(A, you) > 0) A = { l: Math.min(A.l, you.l), t: Math.min(A.t, you.t), r: Math.max(A.r, you.r), b: Math.max(A.b, you.b) };   // 事發處就在人身上（成字、抹掉墨、貼身正了的字）：從人外面擺起
    let best = null;
    for (let i = 0; i < order.length; i++) { const b = tagSpot(t, A, order[i], obs), s = tagScore(t, b, A, obs) + i * 40; if (!best || s < best.s) best = { side: order[i], b, s }; }
    if (t.side && best.side !== t.side) {   // 換邊要明顯好很多才換（名籤跟著敵走時才不會上下跳），換過 0.4 息內不再換
      const i = order.indexOf(t.side), b = tagSpot(t, A, t.side, obs), s = tagScore(t, b, A, obs) + i * 40;
      if (now - t.sideT < 400 || s - best.s < 0.2 * t.w * t.h) best = { side: t.side, b, s };
    }
    if (best.side !== t.side) { t.side = best.side; t.sideT = now; t.d.dataset.side = best.side; }
    t.box = best.b;
    const d = t.d, L = Math.round(best.b.l) + 'px', T0 = Math.round(best.b.t) + 'px';
    if (d.style.left !== L) d.style.left = L;
    if (d.style.top !== T0) d.style.top = T0;
    if (t.kind === 'ev') {   // v0.13.12 題字：事發處畫一圈朱色虛線（照錨點，不是照擴到人身上以後的那一塊）
      const rx = Math.round((A0.l + A0.r) / 2 - best.b.l) + 'px', ry = Math.round((A0.t + A0.b) / 2 - best.b.t) + 'px', rr = Math.round(Math.max(16, (A0.r - A0.l) * 0.9)) + 'px';
      if (d.style.getPropertyValue('--rx') !== rx) d.style.setProperty('--rx', rx);
      if (d.style.getPropertyValue('--ry') !== ry) d.style.setProperty('--ry', ry);
      if (d.style.getPropertyValue('--rr') !== rr) d.style.setProperty('--rr', rr);
    }
    if (t.kind === 'meet' || t.kind === 'bar' || t.kind === 'ev') {   // 小尖角對著錨點
      const ax = Math.round(U.clamp((A.l + A.r) / 2 - best.b.l, 10, t.w - 10)) + 'px', ay = Math.round(U.clamp((A.t + A.b) / 2 - best.b.t, 8, t.h - 8)) + 'px';
      if (d.style.getPropertyValue('--ax') !== ax) d.style.setProperty('--ax', ax);
      if (d.style.getPropertyValue('--ay') !== ay) d.style.setProperty('--ay', ay);
    }
  }
  function tagDrop(t) { const i = tagList.indexOf(t); if (i >= 0) tagList.splice(i, 1); t.d.remove(); }
  function tagClear() { tagList.length = 0; $('tags').innerHTML = ''; }
  // 一條提示的一幀：拿得到錨點就擺；一開始拿不到就等一下（剛合成、剛出場的敵下一幀才畫到），等不到退回正上方；擺過以後錨點沒了就淡掉
  function tagStep(t, now, cv, obs) {
    const A = tagAnchor(t.at, cv);
    if (!A) {
      if (!t.shown) { if (t.kind !== 'meet' || now - t.t0 > TAG_WAIT) { tagDrop(t); if (!t.noTop) toast(t.s, t.k); } return; }   // 只有名籤等（剛合成、剛出場的敵下一幀才畫到）
      if (!t.lost) { t.lost = now; t.d.classList.add('lost'); }
      if (now - t.lost > 320) tagDrop(t);
      return;
    }
    if (t.lost) { t.lost = 0; t.d.classList.remove('lost'); }
    tagPlace(t, A, obs, now);
    if (!t.shown) { t.shown = true; t.born = now; t.d.classList.remove('wait'); t.d.classList.add('on'); }
    else if (now - t.born > t.life) tagDrop(t);
  }
  // 送一條：at 帶錨點就照那一種擺，不然照舊正上方。opt：head（名籤的名字，文字已經照語言給好）、life、noTop（等不到錨點就不說）
  function tagToast(s, k, at, opt) {
    const kind = tagKind(at);
    if (!kind || game.state !== 'play') { toast(s, k); return null; }
    opt = opt || {};
    for (const o of tagList.slice()) {   // 同一種只留一條
      if (o.kind !== kind) continue;
      if (kind === 'you' || (kind === 'bar' && o.at.bar === at.bar && o.at.ch === at.ch) || (kind === 'meet' && o.at.meet === at.meet) || (kind === 'ev' && o.s === s)) tagDrop(o);
    }
    if (kind === 'ev') { const evs = tagList.filter(o => o.kind === 'ev'); while (evs.length >= TAG_EV_MAX) tagDrop(evs.shift()); }
    const d = document.createElement('div');
    d.className = 'tag ' + kind + (k ? ' ' + k : '') + (opt.cls ? ' ' + opt.cls : '') + ' wait';
    const seal = kind === 'ev' ? (opt.seal || (/抹掉/.test(s) ? '抹' : /^\p{Script=Han}/u.test(s) ? s[0] : '')) : '';   // v0.13.12 題字照示意圖 E2：前面一方小朱印（正、文、抹、降、成），印永遠是漢字
    if (opt.head) { const b = document.createElement('b'); b.textContent = opt.head; d.appendChild(b); d.appendChild(document.createTextNode(s)); }
    else if (seal) { const i = document.createElement('i'); i.className = 'tseal'; i.setAttribute('aria-hidden', 'true'); i.textContent = seal; d.appendChild(i); d.appendChild(document.createTextNode(EN.msg(s))); }
    else d.textContent = EN.msg(s);
    d.toggleAttribute('data-noconv', EN.on);
    const life = opt.life || TAG_LIFE[kind];
    d.style.setProperty('--life', life + 'ms');
    $('tags').appendChild(d);
    const t = { d, kind, at, s, k, life, noTop: !!opt.noTop, t0: performance.now(), w: d.offsetWidth, h: d.offsetHeight, shown: false, side: '', sideT: 0, lost: 0, box: null };
    tagList.push(t);
    const cv = bcr($('world'));
    tagStep(t, t.t0, cv, tagObstacles(cv));   // 拿得到錨點就馬上擺好
    if (kind === 'bar' && t.shown) {   // v0.13.12 貼條說的那一條跟著閃紅框（照示意圖 E2）
      const el = at.bar === 'ink' ? $('ink-bar').querySelector('.track') : cbCell(at.ch) || $('copybook');
      if (el) { el.classList.remove('tflash'); void el.offsetWidth; el.classList.add('tflash'); clearTimeout(el._tflash); el._tflash = setTimeout(() => el.classList.remove('tflash'), life); }
    }
    return t;
  }
  // 初見（v0.13.10）：第一次遇到的敵種，頭上掛一張名籤說它會做什麼、怎麼對付；每種只說一次（跟著人，記在 xieyi.zhan.tips 的 meet:種類）。
  // 一維由教程教；三維的塗有「塗來了」那一句，不另說
  const MEET = {
    dot2: [['墨點', '抖著飄過來，咬一口就散。落實的筆掃得到它，斃了它才掉墨。'], ['Ink dot', 'It wobbles in, bites once and splatters. Strokes that land sweep it away; only a dot you strike down drops ink.'], ['墨点', 'ふらふら寄ってきて、一度かむと散る。実になった画で払える。倒したときだけ墨を落とす。'], ['Chấm mực', 'Lắc lư bay tới, cắn một phát rồi tan. Nét đã thành thật quét được nó; chỉ khi bạn hạ nó mới rơi mực.']],   // v0.13.18 咬一口就散
    line2: [['散筆', '只沿自己那條線衝；泛紅、畫出路線時，閃開那條線。'], ['Stray stroke', 'It charges only along its own line. When it turns red and marks its path, step off that line.'], ['散筆', '自分の線に沿ってだけ突っ込む。赤くなって道筋が見えたら、その線からよける。'], ['Nét lạc', 'Chỉ lao theo đường của chính nó. Khi nó đỏ lên và vẽ ra đường lao, hãy tránh khỏi đường đó.']],
    glyph2: [['錯字', '寫出它這個字就正了它，不耗墨。靠近時頭上有筆順。'], ['Wrong character', 'Write the character it shows to correct it — no ink needed. Up close, its stroke order appears above it.'], ['誤字', 'その字を書けば正せる。墨はいらない。近づくと頭上に筆順が出る。'], ['Chữ sai', 'Viết đúng chữ đó là sửa được nó, không tốn mực. Lại gần sẽ thấy thứ tự nét trên đầu nó.']],
    boss2: [['塗', '泛紅蓄勢、要甩墨時露出來，那時打它傷加倍。'], ['塗', 'When it glows red, winding up to fling ink, it is exposed: hits then do double damage.'], ['塗', '赤く溜めて墨を飛ばそうとする時に隙が出る。その時に打つとダメージ二倍。'], ['塗', 'Khi đỏ lên lấy đà hất mực là lúc nó hở ra: đánh lúc đó sát thương gấp đôi.']],
    dot3: [['墨點', '撲上來咬一口就散。到了你這一張紙上，筆才打得到：搶在它撲上來以前寫完一個字。'], ['Ink dot', 'It lunges in, bites once and splatters. Strokes hit it only once it is on your own sheet: finish a character before it reaches you.'], ['墨点', '飛びついて一度かむと散る。自分の紙の上に来て、はじめて画が当たる：飛びつかれる前に字を書き上げる。'], ['Chấm mực', 'Lao tới cắn một phát rồi tan. Phải tới tờ giấy của bạn thì nét mới đánh trúng: viết xong một chữ trước khi nó lao tới.']],
    float: [['浮字', '慢慢飄近。還在遠處就寫它身上的字，字會飛過去。'], ['Floating character', 'It drifts closer. While it is still far, write its character and the character flies to it.'], ['浮字', 'ゆっくり近づく。遠いうちにその字を書けば、字が飛んでいく。'], ['Chữ trôi', 'Từ từ trôi lại gần. Khi nó còn ở xa, viết chữ trên người nó, chữ sẽ bay tới.']],
    shoot: [['射墨字', '停在遠處射墨團。寫出它身上的五筆字，正了它。'], ['Ink shooter', 'It hangs back and fires ink balls. Write its five-stroke character to correct it.'], ['射墨字', '遠くにとどまって墨の玉を撃つ。その五画の字を書いて正す。'], ['Chữ bắn mực', 'Đứng xa bắn cục mực. Viết chữ năm nét trên người nó để sửa nó.']],
    shield: [['字盾', '圍著塗。寫掉每一面盾上的字，塗才露出來。'], ['Shield', 'It guards 塗. Write away the character on every shield and 塗 is exposed.'], ['字の盾', '塗を守っている。盾の字をすべて書き消すと、塗が姿を現す。'], ['Khiên chữ', 'Bao quanh 塗. Viết phá hết chữ trên từng tấm khiên thì 塗 mới lộ ra.']],
    ghost: [['影子', '在別的 w 上。筆打不到，寫它的字照樣飛得到。'], ['Ghost', 'It is on another w. Strokes miss it, but writing its character still reaches it.'], ['影', '別の w にいる。画は当たらないが、その字を書けば届く。'], ['Bóng', 'Nó ở tầng w khác. Nét không trúng, nhưng viết chữ của nó vẫn bay tới được.']],
  };
  function meetKind(e) {
    if (e.ally || e.spawnT > 0 || e.doomed) return '';
    if (game.dim === 2) return ['dot2', 'line2', 'glyph2', 'boss2'][e.d.dim] || '';
    if (game.dim < 3) return '';
    if (game.dim === 4 && e.kind !== 'boss' && Math.abs((e.w || 0) - (game.p.w || 0)) > R.HYPER.wSlice) return 'ghost';
    return e.kind === 'dot' ? 'dot3' : e.kind === 'float' || e.kind === 'shoot' || e.kind === 'shield' ? e.kind : '';
  }
  function meetFirst(now) {
    if (game.dim < 2 || game.tutor || game.pro || game.paused || ui.panel || ui.pauseOpen) return;
    if (!ui.meetSeen || now - ui.meetRead > 1000) { ui.meetSeen = tipsGet(); ui.meetRead = now; }   // 記過哪幾種：一息讀一次就好，不必每幀讀
    const seen = ui.meetSeen, W = VW(), H = VH(), cv = bcr($('world'));
    for (const e of game.foes || []) {
      if (!e.scrB || e.scrF !== render.frameN || tagList.some(t => t.at.meet === e)) continue;   // 已經掛著名籤（合成的字）的先不搶
      if (game.dim >= 3 && !SPACE.seen(game, e)) continue;   // 水氣裡只剩一團墨影的，看清了再說
      const kd = meetKind(e); if (!kd || seen['meet:' + kd]) continue;
      const x = cv.left + e.scr[0], y = cv.top + e.scr[1]; if (x < 40 || x > W - 40 || y < 40 || y > H - 40) continue;   // 剛從邊上進來的先別說，等它進到畫面裡
      const m = MEET[kd][EN.ja ? 2 : EN.vi ? 3 : EN.on ? 1 : 0];
      seen['meet:' + kd] = 1; try { localStorage.setItem(TIPS_KEY, JSON.stringify(seen)); } catch (err) { /* 存不了：這一次照樣說 */ }
      const t = tagToast(m[1], '', { meet: e }, { head: m[0], cls: 'first', life: Math.max(3800, 1800 + m[1].length * (EN.on ? 40 : 100)), noTop: true });
      if (t) t.first = true;
      return;
    }
  }
  function syncTags() {
    const now = performance.now();
    if (game.state !== 'play') { if (tagList.length) tagClear(); slipDrop(); return; }   // v0.14.9 讓開初見名籤時收著的小紙籤：關寫完了就不再出來（一次都沒出來的第一次提示，下次再說）
    if (tagList.length) {
      const cv = bcr($('world')), obs = tagObstacles(cv);
      for (const t of tagList.slice()) tagStep(t, now, cv, obs);
    }
    const firstOn = tagList.some(t => t.first);
    if (ui.meetOn && !firstOn) ui.meetT = now;   // 初見的名籤剛收：隔一會兒才說下一種
    ui.meetOn = firstOn;
    if (!firstOn && now - (ui.meetT || 0) >= 900) meetFirst(now);
    if ($('slips').children.length) { const F = firstTags(); for (const d of [...$('slips').children]) { slipYield(d, false, F); slipHud(d, false, F); } }   // v0.14.9 名籤這一幀擺好了：蓋到初見名籤的小紙籤讓開；v0.14.10 壓到介面的（介面長過來了）也換地方
  }
  // v0.14.9 小紙籤讓開初見名籤（使用者：「要的」——問的是讓「這一關的新字」紙籤也讓開敵的初見名籤）。
  // 初見名籤（第一次遇到某種敵，頭上那一張說它會做什麼、怎麼對付）要讀好幾息、跟著敵走；小紙籤原本蓋在它上面（#slips 在 #tags 上面一層），
  // 手機上「這一關的新字」常常蓋住名籤的一角到四分之一，蓋整段（v0.14.8 截圖：「墨點」那一張的後半句）。
  // 現在每一幀名籤擺好以後看一次：小紙籤疊到了初見名籤，就照 slipSpot 在整個畫面上另找一處——離初見名籤 YIELD_PAD 以上（YIELD_FIRST）、
  // 少碰它跟著敵會擺到的四側、少碰它跟著敵往人那裡去的那一路（YIELD_REACH）、不壓要按的、不蓋人、不壓別的字、不壓介面上讀的那幾塊（yieldTo），
  // 離它指的那一處（字表鈕、墨條、人）近一點——在那裡重新浮出來
  // （不滑過去：滑的那 0.3 息還蓋著名籤）；擺好就不跳回原處（_yp，指著介面的每一幀照它擺）。剛出來就疊到別的紙籤也照這樣讓（slipsBut）。
  // 找不到這樣的地方（手機上常常只剩右上的狀態框那一塊：第二版照擺，iPhone 13 英文二維正面把狀態框蓋掉四成三，「enemies 8 · Advanced」兩行讀不到）、
  // 或已經讓過 YIELD_MAX 次（名籤跟著敵又走過來），就先收起來（_ytag，不算時間），名籤走開 YIELD_BACK 以後原處再出來、
  // 時間照收起來時還剩多少接著算。說明紙籤（#lore）照舊在名籤底下、不讓（v0.14.8）；別的名籤、題字只亮一兩息，照舊由它們讓小紙籤。
  // 初版只避開名籤本身與四側：iPhone 13 英文二維正面，紙籤每次只挪 8 點（剛好不碰就停，字表鈕把它往回拉），墨點的名籤每幀往人那裡挪一點，
  // 0.4 息就又碰到，三次以後收起來，十息裡挪三次、收三次。所以名籤四周多留 YIELD_PAD、它往人那裡去的那一路也算（tagPath）
  const YIELD_MAX = 3, YIELD_EPS = 24, YIELD_BACK = 300, YIELD_FIRST = 100, YIELD_REACH = 20, YIELD_PAD = 32, YIELD_PATH = 5;
  const slipRect = (d) => { const l = parseFloat(d.style.left) || 0, t = parseFloat(d.style.top) || 0; return { l, t, r: l + d.offsetWidth, b: t + d.offsetHeight }; };   // 照擺的位置（浮起來的動畫還斜著也照這個）
  function slipAnc(d) {   // 小紙籤指的那一處（slipSpot 照它算遠近）：介面元素的外框，或人那一塊
    const a = d._anchor; if (a && a !== 'you' && a.isConnected) return bcr(a);
    const cv = bcr($('world')), y = render.you; return y ? { left: cv.left + y[0] - y[2], top: cv.top + y[1] - y[2], right: cv.left + y[0] + y[2], bottom: cv.top + y[1] + y[2] } : null;
  }
  function tagReach(t) {   // 名籤可能擺到的四側（tagSpot 推過介面以前的樣子）：跟著敵走，下一刻多半還在這幾處
    const A = tagAnchor(t.at, bcr($('world'))); if (!A) return [];
    const w = t.w, h = t.h, g = 9, cx = (A.l + A.r) / 2, cy = (A.t + A.b) / 2;
    return [{ l: cx - w / 2, t: A.t - g - h, r: cx + w / 2, b: A.t - g }, { l: cx - w / 2, t: A.b + g, r: cx + w / 2, b: A.b + g + h },
      { l: A.r + g, t: cy - h / 2, r: A.r + g + w, b: cy + h / 2 }, { l: A.l - g - w, t: cy - h / 2, r: A.l - g, b: cy + h / 2 }];
  }
  function tagPath(t) {   // 名籤跟著敵往人那裡去的那一路：從它現在的框到它掛在人頭上的框，取 YIELD_PATH 個框（四周各大 YIELD_PAD）
    const y = render.you, B = t.box; if (!y || !B) return [];
    const cv = bcr($('world')), bx = (B.l + B.r) / 2, by = (B.t + B.b) / 2, px = cv.left + y[0], py = cv.top + y[1] - y[2] - 9 - t.h / 2, out = [];
    for (let i = 1; i <= YIELD_PATH; i++) { const k = i / YIELD_PATH, cx = bx + (px - bx) * k, cy = by + (py - by) * k; out.push({ l: cx - t.w / 2 - YIELD_PAD, t: cy - t.h / 2 - YIELD_PAD, r: cx + t.w / 2 + YIELD_PAD, b: cy + t.h / 2 + YIELD_PAD }); }
    return out;
  }
  function coversYou(b) {   // 蓋到人的身子中心、或人那一塊的四分之一以上（同說明紙籤的 LORE_COVER）
    const y = render.you; if (!y) return false;
    const cv = bcr($('world')), px = cv.left + y[0], py = cv.top + y[1], r = y[2];
    return (px >= b.l && px <= b.r && py >= b.t && py <= b.b) || overlap(b, { l: px - r, t: py - r, r: px + r, b: py + r }) >= LORE_COVER * 4 * r * r;
  }
  function slipShow(d, on) {   // 收起來（不算時間）／出來（重新浮起來，照剩下的時間接著算）
    const vis = on ? '' : 'hidden'; if (d.style.visibility === vis) return;
    d.style.visibility = vis;
    if (!on) { clearTimeout(d._t1); clearTimeout(d._t2); d._rest = Math.max(1500, d._armT ? d._life - (performance.now() - d._armT) : d._life); }
    else { d._unseen = false; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; armSlip(d, d._rest); }
  }
  function slipDrop() {   // 收著的小紙籤不在玩了（這一關寫完、倒下、轉場、回到主頁）就收掉；一次都沒出來的第一次提示、新字當作沒說過，下次再說
    for (const d of [...$('slips').children]) if (d._ytag) {
      if (d._unseen) { if (d.dataset.tip) untip(d.dataset.tip); if (d._chars) unteach(d._chars); }
      d.remove();
    }
  }
  const firstTags = () => tagList.filter(t => t.first && t.shown && !t.lost && t.box);   // 這一幀擺著的初見名籤
  // 讓到哪裡（yieldTo）：照 slipSpot 在整個畫面上找，要不碰初見名籤、不蓋人、不壓別的字（別的紙籤、名籤、題字、正上方的提示）、不壓要按的、
  // 也不壓介面上讀的那幾塊（YIELD_SOFT：狀態框、命墨維、塗的命條、筆跡欄、成就卡、字帖、一維的提示列、印；角上的小圖照 render.slipBox）——每一塊都不過 YIELD_EPS。
  // 第三版照說明紙籤的 loreBad（紙籤三成以上壓在介面上才不行）：紙籤大、狀態框小，三成以下也能蓋掉狀態框一大塊
  // （Pixel 7 英文三維坤讓到狀態框左下，最多疊 3243 平方點；iPhone 15 Pro Max 越南文三維坎、第三代 SE 越南文二維正面各一局）。所以擺之前每一塊都量；
  // 搜的時候這幾塊、要按的、初見名籤本身、別的紙籤都算 YIELD_HARD（壓 1 平方點抵得上遠 40 幾點）：只照輕重搜，最好的那一處常常為了近一點擦到一角、擺之前一量又不能用，明明有乾淨的地方
  const YIELD_SOFT = LORE_HUD.filter(o => o[1] < LORE_NEVER).map(o => o[0]), YIELD_HARD = 1000;
  // 看得到的別的紙籤（小紙籤、說明紙籤）。小紙籤擺的時候（placeSlip）只讓筆鍵列與橫幅、不讓別的紙籤：
  // 收著等名籤走開的那幾息，後來的紙籤（命不多）照舊擺在它原處，它回來就疊在一起（第三版：Galaxy S9+ 二維正面三局，最多疊 5381 平方點）。
  // 所以收著的要出來、剛出來的，原處壓到別的紙籤也照上面另找一處；找不到就收著，等那一張淡掉（每 YIELD_BACK 再找一次）
  const slipsBut = (d) => [...$('slips').children, ...$('lore').children].filter(o => o !== d && !o._ytag && !o._wait && o.style.visibility !== 'hidden' && !o.classList.contains('out')).map(slipRect);
  function banSoon() {   // v0.14.10 開場的橫幅：亮著的，或還藏著在量擺在哪的（.settle：量到的地方多半就是它要出來的地方）
    const b = $('banner'); if (b.classList.contains('hidden')) return null;
    if (!b.classList.contains('settle')) return bannerBox();
    const q = bcr(b); return q.width > 0 ? { l: q.left - BAN_GAP, t: q.top - BAN_GAP, r: q.right + BAN_GAP, b: q.bottom + BAN_GAP } : null;
  }
  function bossAhead() {   // v0.14.10 這一關有塗、它還沒出來（二維莫比烏斯環、三維乾、四維歸：頭一陣就是塗，命條一開打就會出來）
    if (game.boss || game.state !== 'play') return false;
    const ws = game.dim === 2 ? (R.PAGES[game.run.page] || {}).waves : game.dim >= 3 && game.space && game.space.def ? game.space.def.waves : null;
    return !!ws && ws.some(w => w && (w.boss || w['塗']));
  }
  const bossLabel = (n) => T('塗', '塗 tú', '塗（ト）', '塗 (đồ)') + (n ? T(' · 盾 ', ' · shields ', ' · 盾 ', ' · khiên ') + n : '');   // 塗的命條上的字：塗、還有幾個字盾
  function bossGhost() {   // 塗的命條還藏著：照它出來時的樣子量一次擺在哪（每一幀都照紙擺好了 top，只是 display: none；字先換成它一出來的樣子：三四維帶著全部的字盾）
    const bb = $('bossbar'); if (!bb.classList.contains('hidden')) return null;
    const want = bossLabel(game.dim >= 3 ? SPACE.boss(game).shields : 0);
    if (bb._ghost !== want) { bb._ghost = want; bb.querySelector('b').textContent = want; }   // 記著換過了（簡體時字會被換成簡體，不要每次都比字）
    bb.style.visibility = 'hidden'; bb.classList.remove('hidden');
    const r = rectOf(bb);
    bb.classList.add('hidden'); bb.style.visibility = '';
    // v0.14.13 觸控橫拿：一出來會讓開它那麼寬上面的介面（hud() 的 bar0），照那樣往下挪
    if (r && TOUCH.on && TOUCH.land && render.inset) { const y = Math.round(Math.max(render.oy, TOUCH.hudBottom(r.l, r.r) + 6) + 8); if (y > r.t) { r.b += y - r.t; r.t = y; } }
    return r;
  }
  // v0.14.14 塗的命條橫跨哪一段（touch.js 試狀態框的寫法時，看命條上面的介面有沒有變低）：出來了照 hud() 記的最寬的那一次（字盾破了條變窄，也照最寬的）；
  // 一開打就要出來（bossAhead()）照 bossGhost() 量；這一關沒有塗就 null
  function bossSpan() {
    const bb = $('bossbar');
    if (!bb.classList.contains('hidden')) { const q = bcr(bb), c = (q.left + q.right) / 2, wd = Math.max(ui.bossW || 0, q.width); return wd > 0 ? [c - wd / 2, c + wd / 2] : null; }
    if (!bossAhead()) return null;
    const r = bossGhost(); return r ? [r.l, r.r] : null;
  }
  // 擺不乾淨的時候怎麼挑（spotFor 的輕重、slipHud 挑次好的）：要按的與開場的橫幅幾乎不能碰（HUD_NEVER_K），
  // 使用者點名的那三塊（狀態框、命墨維、塗的命條）重 3 倍，寫字時要看的（筆跡欄、字帖、一維的提示列）重 2 倍，其餘（角上的小圖、印、成就卡）1 倍——寧可壓角上的小圖一角
  // （第一代 SE 英文四維入：都算 1 倍時讓到底下，筆跡欄、字帖各蓋掉六成八）
  // 同一塊，壓到正中比壓到邊上要緊（字與數多半在中間；邊上是框與留白）：k 2 以上的每一塊另算一個芯（四邊各縮 HUD_CORE），再加一份同樣的輕重——
  // 這樣蓋掉整塊比擦過兩塊的邊還貴（第一代 SE 越南文四維歸：只照面積算，挑了左上、整張蓋住命墨維九成二）
  const HUD_W = { status: 3, bars: 3, bossbar: 3, brush: 2, copybook: 2, gapbar: 2 }, HUD_KEY_K = 3, HUD_NEVER_K = 100, HUD_CORE = 0.25;
  function hudRects() {   // v0.14.10 這一幀介面上讀的那幾塊（YIELD_SOFT，連角上的小圖；每一塊的 k 照 HUD_W）與要按的（LORE_HUD 裡 LORE_NEVER 那幾樣）的外框；core：那幾塊的芯；ban：開場的橫幅（也要讓開）
    const cv = bcr($('world')), soft = [], hard = [];
    for (const [sel, k] of LORE_HUD) { const r = rectOf(sel[0] === '#' ? document.querySelector(sel) : $(sel)); if (r) { r.k = HUD_W[sel] || 1; (k >= LORE_NEVER ? hard : soft).push(r); } }
    for (const q of render.slipBox || []) soft.push({ l: cv.left + q.l, t: cv.top + q.t, r: cv.left + q.r, b: cv.top + q.b, k: 1 });
    if (bossAhead()) { const r = bossGhost(); if (r) { r.k = HUD_W.bossbar; soft.push(r); } }   // 塗的命條馬上就出來：先讓開它要出來的地方（不然一出來就得跳）
    const core = soft.filter(r => r.k >= 2).map(r => { const w = (r.r - r.l) * HUD_CORE, h = (r.b - r.t) * HUD_CORE; return { l: r.l + w, t: r.t + h, r: r.r - w, b: r.b - h, k: r.k }; });
    return { soft, hard, core, ban: banSoon() };
  }
  const hudK = (H, r) => r.k || 1;
  const hudAll = (H) => H.soft.concat(H.hard, H.ban ? [H.ban] : []);
  function spotFor(d, F, H) {   // 照 slipSpot 在整個畫面上另找一處（讓開初見名籤、介面共用）：回傳 [乾淨的那一處（沒有就 null）, 找到的最好那一處]
    const anc = slipAnc(d); if (!anc) { d._ywhy = 'none'; return [null, null]; }
    const extra = [];
    for (const t of F) {
      const B = t.box; extra.push([{ l: B.l - YIELD_PAD, t: B.t - YIELD_PAD, r: B.r + YIELD_PAD, b: B.b + YIELD_PAD }, YIELD_FIRST], [B, YIELD_HARD]);
      for (const b of tagReach(t).concat(tagPath(t))) extra.push([b, YIELD_REACH]);
    }
    for (const r of H.soft.concat(H.core)) extra.push([r, YIELD_HARD * hudK(H, r)]);
    for (const r of H.hard.concat(H.ban ? [H.ban] : [])) extra.push([r, YIELD_HARD * HUD_NEVER_K]);   // 要按的、橫幅：擺不乾淨時也幾乎不碰（不然為了躲介面，反倒擦到鈕）
    for (const r of slipsBut(d)) extra.push([r, YIELD_HARD]);
    for (const o of tagList) if (o.box && o.shown) extra.push([o.box, YIELD_HARD]);   // 別的字（名籤、題字、正上方的提示）也照介面算：只照 slipSpot 的 LORE_TEXT（60）的話，擺不乾淨時最好的那一處常疊在名籤上（「塗來了」），又不能用
    for (const t of $('toasts').children) { const b = rectOf(t); if (b) extra.push([b, YIELD_HARD]); }
    const why = (b) => !b ? 'none' : F.some(t => overlap(b, t.box) > YIELD_EPS) ? 'tag' : coversYou(b) ? 'you' : b.lap > YIELD_EPS ? 'text' : b.hard > 0 ? 'hard' : H.ban && overlap(b, H.ban) > 0 ? 'ban' : H.soft.some(r => overlap(b, r) > YIELD_EPS) ? 'hud' : '';
    const mw0 = d.style.maxWidth;
    let b = slipSpot(d, anc, extra), w = why(b); if (b) b.mw = mw0;
    if (w) {   // v0.14.10 照原本的寬擺不下（手機上英文、越南文的「這一關的新字」三四行高）：再試幾種寬，窄一點高一點、寬一點矮一點；
      // 都不乾淨就挑扣分少的那一個（第一代 SE 英文四維：照原本的寬只擠得進左上、整張蓋住命墨維；窄成 200 點擠得進兩邊的鈕中間，只壓角上的小圖）
      const b2 = slipSpot(d, anc, extra, SLIP_WS), w2 = why(b2); if (b2) b2.mw = d.style.maxWidth;
      if (b2 && (!w2 || !b || b2.s < b.s)) { b = b2; w = w2; }
    }
    d.style.maxWidth = mw0;   // 寬在擺上去的那一下才換（pinSlip）：沒擺過去就照原本的寬
    d._ywhy = w;   // 測試看：上一回為什麼沒找到乾淨的
    return [w ? null : b, b];
  }
  const SLIP_WS = [200, 280, 320, 360, 400];
  function pinSlip(d, b, born) {   // 擺到那一處、不跳回原處（_yp：指著介面的每一幀照它擺）；不是剛出來的，在那裡重新浮起來（不滑過去）
    d._yp = [b.l, b.t]; if (b.mw !== undefined) d.style.maxWidth = b.mw;   // 寬：找到的那一處照哪一種寬
    d.style.left = Math.round(b.l) + 'px'; d.style.top = Math.round(b.t) + 'px';
    if (!born) { d.style.animation = 'none'; void d.offsetWidth; d.style.animation = ''; }
  }
  function yieldTo(d, F, born) {   // 另找一處：找到了就擺過去（born：剛出來，就在那裡浮起來）、回傳 true
    if ((d._yn || 0) >= YIELD_MAX) return false;
    const H = hudRects(), [b, best] = spotFor(d, F, H), pick = b || (keyOk(best, F, H) ? best : null); if (!pick) return false;
    d._yn = (d._yn || 0) + 1; pinSlip(d, pick, born);
    return true;
  }
  // v0.14.10 沒有全乾淨的地方時，退一步：不碰初見名籤、要按的、橫幅、別的字、人，不壓使用者點名的那三塊（HUD_W 重 3 倍的），
  // 別的介面（角上的小圖、筆跡欄、字帖、印）合起來壓不到紙籤的 YIELD_SOFT_MAX——這樣的地方也讓過去，不收起來
  // （「這一關的新字」讓開介面以後常擺到紙上，初見名籤跟著敵過來就疊上：手機上找不到全乾淨的地方，原本得收著等名籤走開，一收八、九息）
  const YIELD_SOFT_MAX = 0.25;
  function keyOk(b, F, H) {
    if (!b || b.hard || b.lap > YIELD_EPS || coversYou(b) || (H.ban && overlap(b, H.ban) > 0) || F.some(t => overlap(b, t.box) > YIELD_EPS)) return false;
    let soft = 0; for (const r of H.soft) { const a = overlap(b, r); if (r.k >= HUD_KEY_K ? a > YIELD_EPS : (soft += a, false)) return false; }
    return soft <= YIELD_SOFT_MAX * (b.r - b.l) * (b.b - b.t);
  }
  function slipYield(d, born, F) {
    if (d._spot || d._wait || !d.isConnected || d.classList.contains('out')) return;
    F = F || firstTags(); if (!F.length && !d._ytag && !born) return;   // 沒有初見名籤：不必量（不逼瀏覽器在這一幀重排版面）；剛出來的、收著的另看別的紙籤
    const now = performance.now(), q = slipRect(d), hitF = (b) => F.some(t => overlap(b, t.box) > YIELD_EPS), hitS = (b) => slipsBut(d).some(o => overlap(b, o) > YIELD_EPS);
    if (d._ytag) {   // 收著：名籤走開 YIELD_BACK 了就在原處出來；原處壓到別的紙籤就另找一處，找不到再等
      if (hitF(q)) { d._yclear = 0; return; }
      if (!d._yclear) { d._yclear = now; return; }
      if (now - d._yclear < YIELD_BACK) return;
      if (hitS(q)) { d._ysb = (d._ysb || 0) + 1; if (!yieldTo(d, F, false)) { d._yclear = now; return; } }   // _ysb：測試看，被別的紙籤擋著幾回
      d._ytag = false; d._yclear = 0; slipShow(d, true); return;
    }
    const onF = hitF(q); if (!onF && !(born && hitS(q))) return;
    if (onF) d._yhit = (d._yhit || 0) + 1; else d._ysb = (d._ysb || 0) + 1;   // 測試看：蓋到過初見名籤幾次
    if (yieldTo(d, F, born)) return;
    d._ytag = true; d._yclear = 0; d._yhid = (d._yhid || 0) + 1; slipShow(d, false);
  }

  // v0.14.10 小紙籤一擺就讓開介面（使用者：「好的要修」——問的是讓「這一關的新字」一開始就擺在不壓狀態框、命墨維和塗的命條的地方）。
  // 小紙籤原本照它指的那一處擺（指著右上的字表鈕就擺在鈕底下、靠右對齊；指著人就擺在人頭上），不看介面：手機上「這一關的新字」擺在鈕底下，
  // 常常壓到狀態框（第一代 SE 英文蓋掉五成一）、命墨維的右半、四維歸的塗的命條（iPhone 13 蓋掉六成五到七成七）。
  // 現在擺好的那一處壓到介面上讀的那幾塊（YIELD_SOFT，連角上的小圖）或要按的多過 YIELD_EPS，就照讓開初見名籤的找法另找一處（spotFor）；
  // 介面後來長過來（第一陣出來時狀態框多一行、塗的命條出來）也照樣再找。找不到乾淨的，挑壓得最少的那一處（不碰初見名籤、不蓋人、不壓別的字與要按的，
  // 壓到介面的比原處少才挪：還沒露面的少一點就挪、露了面的要少一半）——原則上不收著：介面一直在，收著就一直說不出來（只擺得到那三塊正中的例外，見下面 coreHit）。
  // 開場的橫幅還藏著在量擺在哪的那幾幀（.settle），介面也還在挪（狀態框照字寬縮放、觸控的版面重排）：這時出來的小紙籤先藏著（_hhold），
  // 等橫幅量好了（介面定了）才照那時的版面擺、浮出來——不然剛擺好的地方 0.1 息後就壓到挪過來的狀態框，又得跳一次（第一版 iPhone 13 四維歸）。最多藏 HUD_HOLD。
  // 之後每 HUD_POLL 看一次壓到沒有（不逼瀏覽器每一幀重排版面）、每 HUD_GAP 最多找一次；一張最多挪 HUD_MAX 次、找 HUD_TRY 次；
  // 上一回沒找到乾淨的，同一個版面不再找（版面變了、或擋路的是名籤、別的字、人才再找）
  const HUD_MAX = 3, HUD_TRY = 8, HUD_GAP = 300, HUD_POLL = 100, HUD_HALF = 0.5, HUD_HOLD = 1500, HUD_HOLD_BAN = 4000, HUD_CORE_MAX = 0.1;
  // 壓到使用者點名的那三塊的芯（正中那一塊，HUD_CORE）一成以上：這樣的地方不挑；還沒露面的，連原處也這樣就藏著等，
  // 等到 HUD_HOLD_BAN 還是哪裡都擺不開，這一關就不說了（第一次的提示當作沒說過、新字當作沒教過，下次再說）——
  // 寧可不說，也不要開打那幾息蓋住塗的命條或命墨維（第一代 SE 越南文四維歸：哪裡都擺不開，壓得最少的那一處蓋掉塗的命條六成七）
  const coreHit = (b, H) => H.core.some(r => r.k >= HUD_KEY_K && overlap(b, r) > HUD_CORE_MAX * (r.r - r.l) * (r.b - r.t));
  const hudCost = (b, H) => H.soft.concat(H.core).reduce((a, r) => a + overlap(b, r) * hudK(H, r), 0) + H.hard.concat(H.ban ? [H.ban] : []).reduce((a, r) => a + overlap(b, r) * HUD_NEVER_K, 0);   // 照上面的輕重算壓到多少（芯另算一份）
  // 1 倍的那幾塊（角上的小圖、印、成就卡）擦過邊不算壓到：蓋掉那一塊 HUD_MINOR 以上才另找——不然第一次墨不夠、命不多貼著命墨維那張籤，
  // 底下擦到展開圖小圖 8 點（小圖的一成不到），就被甩到畫面另一頭（iPhone 13 二維正面，離命墨維 233 點）。另找的時候照舊連這幾塊也讓開（spotFor）
  const HUD_MINOR = 0.2;
  const hudDirty = (b, H) => H.hard.concat(H.ban ? [H.ban] : []).some(r => overlap(b, r) > YIELD_EPS) || H.soft.some(r => { const a = overlap(b, r); return a > YIELD_EPS && (r.k > 1 || a > HUD_MINOR * (r.r - r.l) * (r.b - r.t)); });
  const hudSig = (H) => hudAll(H).map(r => [r.l, r.t, r.r, r.b].map(v => Math.round(v / 4)).join(',')).join('/');
  const banSettling = () => { const b = $('banner'); return !b.classList.contains('hidden') && b.classList.contains('settle'); };
  function slipHud(d, born, F) {
    if (d._ytag) { d._hhold = false; return; }   // 讓初見名籤收著的：出來由 slipYield 管
    if (d._spot || d._wait || !d.isConnected || d.classList.contains('out') || (!d._hhold && d.style.visibility === 'hidden')) return;
    const now = performance.now(), held = born || d._hhold, fresh = held || d._hnew;   // fresh：還沒讓人看到過（剛出來、藏著、剛從橫幅後面露出來的這一幀）——挪了看不到，不算次數、不等 HUD_GAP
    d._hnew = false;
    if (born) d._hb = now;
    if (held && banSettling() && now - d._hb < HUD_HOLD) { holdSlip(d); return; }
    const ban = bannerOn();
    if (!born && !fresh && now - (d._hC || 0) < HUD_POLL) return;
    if (d._hhold && ban === d._hban && now - (d._hC || 0) < HUD_POLL) return;   // 藏著的也每 HUD_POLL 看一次；橫幅一淡掉就馬上找（說明紙籤、名籤跟著就來佔地方）
    d._hC = now; d._hban = ban;
    const H = hudRects(), sig = hudSig(H);
    let q = slipRect(d), dirty = hudDirty(q, H);
    const again = sig !== d._hsig || (d._hmore && now - (d._hT || 0) >= HUD_GAP);   // 版面變了；或上一回擋路的是名籤、別的字、人（會走開）
    const may = fresh ? !d._hT || again : (d._hn || 0) < HUD_MAX && (d._hk || 0) < HUD_TRY && now - (d._hT || 0) >= HUD_GAP && (!d._hk || again);
    if (dirty && may) {
      d._hT = now; d._hsig = sig; if (!fresh) d._hk = (d._hk || 0) + 1;
      F = F || firstTags();
      const [b, best] = spotFor(d, F, H);
      d._hmore = !b && ['tag', 'text', 'you'].includes(d._ywhy);
      // 次好的那一處：不碰要按的、橫幅、別的字、人、初見名籤，壓到介面的比原處少——還沒露面的少一點就挪（看不到挪），露了面的要少一半才挪（挪了會跳）
      const ok = !(held && ban) && best && !best.hard && !(H.ban && overlap(best, H.ban) > 0) && best.lap <= YIELD_EPS && !coversYou(best) && !F.some(t => overlap(best, t.box) > YIELD_EPS) && !coreHit(best, H) && hudCost(best, H) < (fresh ? 1 : HUD_HALF) * hudCost(q, H);   // 藏著等橫幅的不挑次好的：等橫幅淡掉再找乾淨的
      const pick = b || (ok ? best : null);
      if (pick) { if (fresh) d._hp = (d._hp || 0) + 1; else d._hn = (d._hn || 0) + 1; d._hbad = !b; pinSlip(d, pick, fresh); q = slipRect(d); dirty = hudDirty(q, H); }   // _hp：還沒露面就挪好的、_hn：露面以後挪的（測試看）
      d._hpark = !pick && (d._hmore || coreHit(q, H));   // 擋路的是名籤、別的字、人（會走開），或原處壓到那三塊的芯：還沒露面的再藏一下等
    }
    if (!held) return;
    // 開場的橫幅亮著、哪裡都擺不乾淨（手機上）：先藏著，橫幅淡掉了再擺（同 v0.14.5 讓不開橫幅的）。橫幅淡掉了、次好的地方又被名籤、說明紙籤佔著：也藏著再等（最多到 HUD_HOLD_BAN）——
    // 不然就在原處露面（第一代 SE 英文四維歸：橫幅一淡掉，塗的名籤還在找位置，次好的那一處疊到它；照原處出來，狀態框蓋掉五成七、還壓到右上的鈕）
    if (dirty && (ban || d._hpark) && now - d._hb < HUD_HOLD_BAN) { holdSlip(d); return; }
    if (d._hhold && d._hpark && coreHit(q, H)) { slipGiveUp(d); return; }   // 等不到：這一關不說了
    if (d._hhold) {   // 介面定了、擺好了：浮出來，從這時起算多久收
      d._hhold = false; d.style.visibility = '';
      d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
      armSlip(d);
    }
  }
  function holdSlip(d) { if (!d._hhold) { d._hhold = true; d.style.visibility = 'hidden'; } }
  function slipGiveUp(d) {   // 一次都沒露面就收掉：第一次的提示當作沒說過、「這一關的新字」那幾個字當作沒教過（同 v0.14.9 收著時不在玩了）
    if (d.dataset.tip) untip(d.dataset.tip); if (d._chars) unteach(d._chars);
    clearTimeout(d._t1); clearTimeout(d._t2); d._hgone = true; d.remove();   // _hgone：測試看
    ui.slipGone = (ui.slipGone || 0) + 1;
  }

  // ---------- 按鍵 ----------
  const NO_REPEAT = /^(KeyJ|Digit[0-9]|Numpad[0-9]|KeyI|KeyO|KeyP|KeyK|ShiftLeft|ShiftRight)$/;
  window.addEventListener('keydown', (e) => {
    const c = e.code;
    if (XFER.isOpen()) { if (c === 'Escape') { e.preventDefault(); XFER.close(); } return; }   // v0.13.9 存檔匯出、匯入：鍵都給面板（文字框照常打字）
    if (c === 'Escape' && HAND.esc()) { e.preventDefault(); return; }   // v0.14 滑著寫鎖著游標：Esc 是放開游標（遊戲畫面上順便暫停）；剛放開的那一下 Esc 不再算
    if (ui.panel === 'handpanel') { if (c === 'Escape') { e.preventDefault(); closePanel(); } return; }   // v0.14 觸控板寫字：鍵都給面板（勾選、拉桿、Tab 照常），Esc 回去
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].indexOf(c) >= 0) e.preventDefault();
    if (e.target && e.target.tagName === 'INPUT') return;
    SFX.init();
    if (ui.panel === 'achpanel') { if (c === 'Escape' || c === 'Enter') closePanel(); return; }   // 成就清單：Esc／Enter 回去
    if (ui.panel === 'savepanel') { if (c === 'Escape' || c === 'Enter') { closePanel(); renderStart(); } return; }   // 存檔四格（v0.13.12）
    if (ui.panel === 'practice') {   // 習字：數字鍵寫筆、← → 換字、Enter 再寫、Esc 回去
      if (c === 'Escape') { closePanel(); return; }
      const code = ZHAN_INPUT.strokeFromKey(c);
      if (code && R.STROKES[code].extra && !PRACTICE.extraOpen()) return;   // 十三筆還沒教過：I O P 在習字裡不算
      if (code) { if (!e.repeat) pracStroke(code); return; }
      if (c === 'ArrowLeft' || c === 'ArrowUp') { PRACTICE.step(-1); renderPractice(); return; }
      if (c === 'ArrowRight' || c === 'ArrowDown') { PRACTICE.step(1); renderPractice(); return; }
      if (c === 'Enter' || c === 'Space') { if (PRACTICE.view().ok) { PRACTICE.again(); renderPractice(); } return; }
      return;
    }
    if (!$('start').classList.contains('hidden')) {
      if (c === 'Enter') { if (contOk(game.slot) || !Game.savedRun(game.slot)) begin(contOk(game.slot)); }   // 試玩：完整版的存檔不接、也不蓋掉（要開新局按落筆）
      else if (c === 'KeyH') { renderHelp(); openPanel('help'); }
      else if (c === 'Escape') { if (ui.panel) closePanel(); else if (contOk(game.slot) && !phoneStart() && $('st-card').classList.contains('open')) openCard(false); }   // v0.13.12：有存檔時 Esc 收起「新的一局」那張卡（照《墨畫蒼生》）
      return;
    }
    if (ui.panel === 'dimcard') { if (!e.repeat) cardKey(c); return; }   // 說明卡：翻頁、開始、略過（v0.13.8）
    if (ui.panel === 'lesson') { if (c === 'Enter' || c === 'Space' || c === 'Escape') closePanel(); return; }   // 這一關的字（v0.13.4）
    if (game.tutor && !ui.panel && !ui.pauseOpen && c === 'Enter') { TUTOR.advance(game); return; }
    if (game.state === 'reward' && !ui.panel) { if (/^Digit[1-3]$/.test(c)) game.choose(+c.slice(-1) - 1); else if (c === 'Tab') { renderBook(); openPanel('book'); } return; }
    if (game.state === 'demoend') { if (c === 'Enter' && !$('demoend').classList.contains('hidden')) goHome(); return; }   // 試玩寫完（v0.13.6）
    if (game.state === 'dead') { if (c === 'Enter' && !$('dead').classList.contains('hidden')) begin(false, { prologue: false, tutorial: false }); return; }
    if (game.state === 'win') { if (c === 'Enter' && !$('win').classList.contains('hidden')) { show('win', false); game.nextLoop(); } return; }
    if (c === 'Escape') { if (ui.panel) closePanel(); else setPause(!ui.pauseOpen); return; }
    if (c === 'KeyH') { if (ui.panel === 'help') closePanel(); else { renderHelp(); openPanel('help'); } return; }
    if (c === 'Tab') { if (ui.panel === 'book') closePanel(); else { renderBook(); openPanel('book'); } return; }
    if (c === 'KeyN') { toast(SFX.toggle() ? T('靜音', 'Muted', '消音', 'Đã tắt tiếng') : T('有聲', 'Sound on', '音あり', 'Có tiếng'), 'dim'); syncSound(); return; }
    if (c === 'KeyV') { if (!ui.panel && game.dim >= 3 && game.p) cycleView(); return; }   // 暫停時也能換，停下來繞著看
    if (ui.pauseOpen && !ui.panel && canOrbit() && /^Arrow/.test(c)) {   // 暫停時按方向鍵：收起面板、繞著看
      if (!ui.look) lookAround(true);
      const o = render.orbit || { yaw: 0, pitch: 0 }, s = R.ORBIT.step;
      SPACE.orbitTo(render, game, o.yaw + (c === 'ArrowRight' ? s : c === 'ArrowLeft' ? -s : 0), o.pitch + (c === 'ArrowDown' ? s : c === 'ArrowUp' ? -s : 0));
      return;
    }
    if (ui.panel || ui.pauseOpen) return;
    if (e.repeat && NO_REPEAT.test(c)) return;   // 按住不放不連寫：一筆一按
    game.keyDown(c);
  });
  window.addEventListener('keyup', (e) => game.keyUp(e.code));
  window.addEventListener('blur', () => { game.keys.clear(); if (game.state === 'play' && !ui.panel) setPause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'play' && !ui.panel) setPause(true); });
  // ---------- 觸控板寫字（v0.14，src/hand.js；使用者：「可以，加進遊戲吧」「算作平行的模式」）----------
  // 跟按鍵平行的一種寫法：在觸控板（滑鼠、繪圖筆）上照筆畫的樣子寫一筆，認出來就跟按了那一鍵一樣走 game.stroke()。
  // 寫的面三種：遊戲畫面、觸控板寫字面板的格子、習字的米字格。要在畫布原本的按下事件（偷看、觸控拖著走）之前掛上：
  // 按著寫的左鍵、滑著寫的點一下由它接走（stopImmediatePropagation），右鍵拖照舊偷看
  const handYou = () => { const y = render.you; if (!y || !game.p) return null; const r = bcr($('world')); return { x: r.left + y[0], y: r.top + y[1], r: y[2] }; };
  HAND.init({
    game, icon: strokeSvg, sName, extraOpen: () => PRACTICE.extraOpen(), openPanel, panel: () => ui.panel, changed: handChanged,
    world: {
      can: canWrite,
      next: nextStroke,
      pause: () => { if ((game.state === 'play' || game.state === 'ascend') && !ui.pauseOpen && !ui.panel) setPause(true); },
      tip: (id, text) => tip(id, text, 'you'),
      youAt: handYou,
      // 「點一下畫面」那一句：人頭上（太靠上就擺在人底下）；底邊對著這一點、左右置中
      labelAt: () => { const y = handYou(), W = VW(), H = VH(); let x = W / 2, t = H * 0.62; if (y) { x = y.x; t = y.y - y.r - 16; if (t < 64) t = y.y + y.r + 52; } return { x: U.clamp(x, Math.min(W / 2, 170), Math.max(W / 2, W - 170)), y: U.clamp(t, 48, H - 12) }; },
    },
    pad: { can: () => ui.panel === 'handpanel' && !XFER.isOpen() },
    prac: { can: () => ui.panel === 'practice' && !XFER.isOpen(), view: () => PRACTICE.view(), stroke: (code) => { if (R.STROKES[code].extra && !PRACTICE.extraOpen()) return; pracStroke(code); }, miss: pracMiss },
  });
  // 寫法變了、觸控板寫字開了或關了：按鍵說明、起始頁那一項後面的小字、序章與教程框、習字的提示跟著換
  function handChanged() {
    renderKeys(game.dim); ui.barSig = ''; syncHandItem();
    if (game.pro && !$('prologue').classList.contains('hidden')) renderPrologue(PROLOGUE.view(game));
    if (game.tutor && game.tutor.step) renderCoach(TUTOR.view(game));
    if (ui.panel === 'practice') renderPractice();
  }
  // 起始頁「觸控板寫字」：後面小字寫現在的寫法（選了按鍵不寫）；觸控螢幕不給（那邊有筆盤）
  function syncHandItem() {
    const n = $('hand-n'), t = HAND.on ? HAND.modeName(HAND.mode) : '';
    if (n.textContent !== t) n.textContent = t;
    n.toggleAttribute('data-noconv', EN.on); show('btn-hand', !TOUCH.on);
  }
  // 習字：觸控板寫的這一筆沒認出來（不算寫錯，照舊停在這一筆）
  function pracMiss() {
    const v = PRACTICE.view(); if (!v || v.ok) return;
    const s = R.STROKES[v.seq[v.k]], h = $('prac-hint'); h.className = 'wrong';
    h.textContent = T('這一筆沒認出來：照亮著的那一筆的樣子再寫一次（第' + cn(v.k + 1) + '筆是' + s.name + '）。', 'That stroke wasn’t recognized: draw the lit stroke’s shape again (stroke ' + (v.k + 1) + ' is ' + s.en + ').', 'この画は読み取れなかった：光っている画の形でもう一度（' + (v.k + 1) + ' 画目は' + s.ja + '）。', 'Không nhận ra nét này: vẽ lại theo hình nét đang sáng (nét ' + (v.k + 1) + ' là ' + s.vi + ').');
  }
  const cv = $('world');
  // 紙上點、拖都不寫筆（v0.7.1；v0.14 起選了觸控板寫字時，左鍵按著拖、滑著寫是寫筆，由上面的 HAND 先接走）。三維、四維在畫面上拖曳是繞著看（v0.9.5）：打仗時是偷看，放開就彈回；暫停後「看看四周」時停在拖到的角度。
  // 往右拖，場景跟著往右轉（鏡頭繞到左邊）；往下拖，鏡頭升高、從上往下看
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    SFX.init();
    if (TOUCH.canvasDown(e)) return;   // 觸控（v0.13）：直式、一維二維按住紙面拖就是走（三維四維的橫式照舊是偷看）
    if (!canOrbit() || ui.panel || (ui.pauseOpen && !ui.look)) return;
    const o = render.orbit || { yaw: 0, pitch: 0 };
    const q = ROT.pt(e.clientX, e.clientY); drag = { id: e.pointerId, x: q.x, y: q.y, yaw: o.yaw, pitch: o.pitch, mx: 0, my: 0 };
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 舊瀏覽器 */ }
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!canOrbit()) { drag = null; render.orbit = null; return; }
    let q;
    if (document.pointerLockElement === cv) { drag.mx += e.movementX || 0; drag.my += e.movementY || 0; q = { x: drag.x + drag.mx, y: drag.y + drag.my }; }   // v0.14 滑著寫鎖著游標（右鍵拖偷看）：游標不動，照手指動了多少
    else q = ROT.pt(e.clientX, e.clientY);
    SPACE.orbitTo(render, game, drag.yaw + (q.x - drag.x) / VW() * R.ORBIT.dragYaw, drag.pitch + (q.y - drag.y) / VH() * R.ORBIT.dragPitch);
  });
  const endDrag = (e) => { if (!drag || (e && e.pointerId !== drag.id)) return; drag = null; if (!ui.look) render.orbit = null; };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- 按鈕 ----------
  $('btn-new').addEventListener('click', () => begin(false));
  $('btn-cont').addEventListener('click', () => begin(true));
  $('slots').addEventListener('click', (e) => {
    const card = e.target.closest('.slot'); if (!card) return;
    const n = parseInt(card.dataset.slot, 10); if (n !== game.slot) ui.card = null;   // 換了格：卡片照那一格有沒有存檔重來
    game.setSlot(n);
    if (e.target.closest('.slot-go')) { closePanel(); begin(true); return; }
    if (e.target.closest('.slot-out')) { renderStart(); XFER.openExport(n); return; }   // v0.13.9
    if (e.target.closest('.slot-in')) { renderStart(); XFER.openImport(n); return; }
    if (e.target.closest('.slot-del')) { game.clearRun(); ui.card = null; }   // 無敵格清掉會由 renderSlots 補一個新的
    renderStart();
  });
  // v0.13.12 起始頁的選單（照《墨畫蒼生》v0.9.190）：新的一局攤開／收起卡片；存檔四格在 #savepanel；續卷那一條旁邊的匯出、底下那一行
  $('st-new').addEventListener('click', () => openCard());
  const openSaves = () => { renderSlots(); openPanel('savepanel'); };
  $('btn-saves').addEventListener('click', openSaves);
  $('saves-close').addEventListener('click', () => { closePanel(); renderStart(); });
  $('st-live-out').addEventListener('click', () => XFER.openExport(game.slot));
  $('st-live-body').addEventListener('click', () => begin(true));
  $('btn-pro').addEventListener('click', () => begin(false, { prologue: true }));
  $('btn-4d').addEventListener('click', () => begin(false, { prologue: false, dim: 4 }));
  $('btn-hand').addEventListener('click', () => HAND.open());   // v0.14 觸控板寫字
  $('pause-handpad').addEventListener('click', (e) => { e.currentTarget.blur(); HAND.open(); });
  $('hand-close').addEventListener('click', closePanel);
  $('btn-t3').addEventListener('click', () => drill3());
  $('btn-t4').addEventListener('click', () => drill4());
  $('pro-skip').addEventListener('click', () => PROLOGUE.skip(game));
  $('pro-next').addEventListener('click', () => PROLOGUE.advance(game));
  $('btn-help').addEventListener('click', () => { renderHelp(); openPanel('help'); });
  $('btn-practice').addEventListener('click', () => openPractice());
  $('btn-ach').addEventListener('click', () => { renderAchRow(); openPanel('achpanel'); });
  $('ach-close').addEventListener('click', () => closePanel());
  $('prac-close').addEventListener('click', closePanel);
  $('prac-again').addEventListener('click', () => { PRACTICE.again(); renderPractice(); });
  $('prac-prev').addEventListener('click', () => { PRACTICE.step(-1); renderPractice(); });
  $('prac-next').addEventListener('click', () => { PRACTICE.step(1); renderPractice(); });
  $('prac-list').addEventListener('click', (ev) => { const b = ev.target.closest('.pch'); if (b) { PRACTICE.pick(b.dataset.ch); renderPractice(); } });
  $('prac-keys').addEventListener('click', (ev) => { const b = ev.target.closest('.pk'); if (b) { SFX.init(); pracStroke(b.dataset.code); b.blur(); } });
  // 習字寫一筆；寫完一個字時看看是不是每個字都寫過了（臨池學書）
  function pracStroke(code) { if (PRACTICE.stroke(code) === 'done' && PRACTICE.all()) game.award('臨池學書', true); renderPractice(); }
  $('help-close').addEventListener('click', closePanel);
  $('book-close').addEventListener('click', closePanel);
  $('dimcard-go').addEventListener('click', cardStart);
  $('dimcard-next').addEventListener('click', () => cardFlip(1)); $('dimcard-prev').addEventListener('click', () => cardFlip(-1)); $('dimcard-skip').addEventListener('click', closePanel);
  $('btn-book').addEventListener('click', () => { renderBook(); openPanel('book'); });
  $('btn-pause').addEventListener('click', () => setPause(true));
  $('btn-view').addEventListener('click', (e) => { cycleView(); e.currentTarget.blur(); });   // blur：免得之後按空白鍵（Q 以外另一個向前的鍵）又按到這顆鈕
  $('pause-resume').addEventListener('click', () => setPause(false));
  $('pnav').addEventListener('click', (e) => { const b = e.target.closest('[data-pg]'); if (b) pausePage(b.dataset.pg); });
  $('pause-look').addEventListener('click', () => lookAround(true));
  $('look-back').addEventListener('click', () => lookAround(false));
  $('look-go').addEventListener('click', () => setPause(false));
  $('pause-help').addEventListener('click', () => { renderHelp(); openPanel('help'); });
  $('pause-home').addEventListener('click', goHome);
  // v0.13.9 存檔匯出、匯入（src/xfer.js）。暫停時匯出的是現在回到主頁會留下的那一份（game.homeRun()），只算不寫
  $('pause-out').addEventListener('click', () => XFER.openExport(game.slot, game.homeRun()));
  // v0.13.12 照示意圖，暫停面板也能匯入：讀進還空著的一般格（不動這一局、不換格）；三格都滿了就說要先回主頁清一格
  const freeSlot = () => { for (let n = 1; n <= Game.SLOTS; n++) if (n !== Game.GOD_SLOT && n !== game.slot && !Game.savedRun(n)) return n; return 0; };
  $('pause-in').addEventListener('click', () => {
    const n = freeSlot();
    if (n) { XFER.openImport(n); return; }
    const w = $('pause-in-warn'); w.classList.remove('hidden'); w.textContent = T('一般的三格都有存檔了：回到主頁清掉一格，再匯入。', 'All three ordinary slots hold saves: go home and clear one, then import.', 'ふつうの三枠はどれもセーブがある。ホームで一つ消してから取り込もう。', 'Cả ba ô thường đều đã có bản lưu: về trang chính xóa một ô rồi hãy nhập.'); w.toggleAttribute('data-noconv', EN.on);
  });
  // v0.13.11 回饋（提案第 11 項）：起始頁、暫停面板、試玩寫完那一張各一顆
  $('btn-say').addEventListener('click', () => { renderStart(); XFER.openSay($('btn-say')); });
  $('pause-say').addEventListener('click', () => XFER.openSay($('pause-say')));
  $('demoend-say').addEventListener('click', () => XFER.openSay($('demoend-say')));
  // 回饋的文末：版號、完整版或試玩、到哪裡、難度、語言、鍵盤或觸控、畫面多大
  function sayCtx() {
    const lang = EN.vi ? 'Tiếng Việt' : EN.ja ? '日本語' : EN.on ? 'English' : window.I18N && I18N.hans ? '简体' : '繁體';
    const s = game.state !== 'start' && game.run ? game.homeRun() : null;
    const input = window.TOUCH && TOUCH.on ? T('觸控', 'touch', 'タッチ', 'cảm ứng') + (document.documentElement.classList.contains('rot') ? T('（直拿轉橫）', ' (portrait, turned)', '（縦持ちを横に）', ' (dọc, xoay ngang)') : '') : T('鍵盤', 'keyboard', 'キーボード', 'bàn phím');
    const tl = window.TUTOR && TUTOR.logText ? TUTOR.logText() : '';   // v0.13.16 這一次開著遊戲時走過的教程：每一步幾秒（只在記憶體裡，送出時才附）
    return '（' + ['力透紙背 v' + R.VERSION + (Game.demo() ? T(' 試玩', ' demo', ' 体験版', ' bản thử') : ''), s ? saveText(s) : T('起始頁', 'start page', 'タイトル画面', 'trang chính'), lang, input, VW() + '×' + VH()].join(' · ') + '）' + (tl ? '\n' + tl : '');
  }
  XFER.init({
    sayCtx,
    saveText,
    imported(n) { if (game.state !== 'start') return; game.setSlot(n); renderStart(); },   // 暫停時匯入：這一局照舊打、照舊存在原來那一格
    canResume: (n) => game.state === 'start' && contOk(n),
    resume(n) { game.setSlot(n); begin(true); },
  });
  $('dead-again').addEventListener('click', () => begin(false, { prologue: false, tutorial: false }));
  $('dead-home').addEventListener('click', goHome);
  $('win-next').addEventListener('click', () => { show('win', false); game.nextLoop(); });
  $('win-home').addEventListener('click', goHome);
  $('coach-next').addEventListener('click', () => TUTOR.advance(game));
  $('coach-skip').addEventListener('click', () => TUTOR.skip(game));
  $('ascend-go').addEventListener('click', () => game.ascendGo());
  document.querySelectorAll('#start [data-diff]').forEach(b => b.addEventListener('click', () => { game.diff = b.dataset.diff; renderStart(); }));

  // 換語言（英文 ↔ 中文）：動態畫的東西都重畫一次
  EN.onChange(() => {
    renderStart(); labelStrokebar(); renderKeys(game.dim);
    ui.statSig = ''; ui.lastSig = ''; ui.bufSig = ''; ui.barSig = '';
    if (game.p) { renderBrush(); renderCopybook(); }
    if (game.pro && !$('prologue').classList.contains('hidden')) renderPrologue(PROLOGUE.view(game));
    if (game.tutor && game.tutor.step) renderCoach(TUTOR.view(game));
    if (ui.panel === 'book') renderBook();
    if (ui.panel === 'practice') renderPractice();
    if (ui.pauseOpen) renderPauseDiff();
    TOUCH.label();
  });

  // ---------- 觸控（v0.13，src/touch.js） ----------
  TOUCH.init({ game, render, T, canOrbit, toast: (s, k) => toast(s, k), blocked: () => !!ui.panel || ui.pauseOpen || game.paused, changed: () => { if (game.state === 'start') renderStart(); }, pause: () => { if ((game.state === 'play' || game.state === 'ascend') && !ui.pauseOpen && !ui.panel) setPause(true); }, statKey, statForm, statSync: syncStatus, bossSpan, statLoose });   // pause：直拿時暫停（v0.13.3）；statKey、statForm、statSync、bossSpan：手機上狀態框的難度那一段挑寫法（v0.14.14）

  // ---------- 主迴圈 ----------
  let last = performance.now();
  // 一幀出錯不能讓整個遊戲停住（v0.10）：錯誤照樣記在主控台（測試看得到），下一幀照排
  let frameErrs = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    try {
      game.update(dt);
      // v0.11.3：起始頁露著時，背後換成示範局（src/attract.js）；那時主畫面被蓋住，不畫
      const demo = ATTRACT.frame(dt, game.state === 'start' && !$('start').classList.contains('hidden'));
      TOUCH.frame();   // 觸控：橫直、章、十三筆變了就重排，量紙能放多大
      HAND.frame();    // v0.14 觸控板寫字：寫的面不能寫了就收掉寫到一半的一筆、放開游標；又能寫了就鎖回去
      if (game.state === 'start') { const sig = VW() + 'x' + VH() + '|' + document.documentElement.className + '|' + EN.lang; if (ui.startSig !== sig) { ui.startSig = sig; fitStart(); } }
      // v0.13.4 這一關開頭的筆順教程：說明卡、教程框以外沒有別的面板時才跳（勾了「不自動跳出」就只記下、不跳）
      if (ui.lessonDue && !ui.panel && !ui.pauseOpen && !game.tutor && game.state === 'play' && game.dim >= 1 && game.run) { ui.lessonDue = false; levelLesson(); }   // v0.13.7：教程（一維、十三筆）跑著時先不跳；只有新字才跳
      if (!demo) render.draw(game);
      hud();
      VIVID.hud(dt);   // v0.13.24 命墨塗的條扣掉的那一截
      if (ui.ascHold && (game.state !== 'ascend' || VIVID.settled() || performance.now() > ui.ascHold)) { if (game.state === 'ascend') show('ascend', true); ui.ascHold = 0; }
    }
    catch (e) { if (frameErrs++ < 5) console.error(e); }
    finally { requestAnimationFrame(frame); }
  }
  // ---------- 標題（v0.8.1） ----------
  // 每個字的 data-g 是墨暈與紙背反字用的（::after／::before 的 content）；簡體轉換改了字就跟著改。
  // v0.11.8 進場（使用者：字整個一個一個砸到介面上，節奏同標誌裡「力」的三筆與最後的「人」，最後再來橫著的一筆）：
  // 四個字照標誌的四個時刻著地（MARK.hits()：上面那一小段、右邊大弧連底下一鉤、撇各自寫完，「人」著地）。
  // 「人」原本在撇寫完後 0.05 息就落，三拍之後擠成一團；改成隔一拍（前三拍的平均）再落，四拍一樣長
  const SLAM_HIT = 0.34 * 0.55;   // 砸下的動畫（logo-slam .34 息）在第 55% 著地
  function logoBeat() {
    const T = MARK.T, h = MARK.hits(), beat = (T.end2 - h[0]) / 2;
    T.land = T.end2 + beat - 0.34 * 0.6;
    return MARK.hits();
  }
  // v0.12.3：標題等標誌真的起筆才開始砸（MARK.onstart(t0)），兩邊同一個時鐘。停著的時候每個動畫都停在第一格（style.css 的 .title-text.hold），
  // 字、橫掃、印都還沒出來；放開時把標題裡每個動畫（連 ::before／::after）的起點設成 t0——只拿掉 .hold 的話，
  // 動畫要等下一幀才起跑，開頁時那一幀常被別的工作拖住，量過會晚 0.2 息上下。萬一標誌一直沒動，一息半後照樣放
  let holdT = 0;
  function holdLogo() {
    const tt = document.querySelector('#start .title-text'); if (!tt) return;
    tt.classList.add('hold'); clearTimeout(holdT); holdT = setTimeout(() => releaseLogo(), 1500);
  }
  function releaseLogo(t0) {
    clearTimeout(holdT); const tt = document.querySelector('#start .title-text'); if (!tt) return;
    tt.classList.remove('hold');
    if (typeof t0 === 'number' && tt.getAnimations) for (const a of tt.getAnimations({ subtree: true })) { try { a.startTime = t0; } catch (e) { /* 舊瀏覽器：照 CSS 自己起跑 */ } }
  }
  function initLogo() {
    const h1 = document.querySelector('#start h1.logo'); if (!h1) return;
    holdLogo(); MARK.onstart = releaseLogo;
    const spans = [...h1.querySelectorAll(':scope > span')];
    const sync = () => spans.forEach(s => { const t = s.firstChild && s.firstChild.nodeValue; if (t && s.dataset.g !== t) s.dataset.g = t; });
    sync(); new MutationObserver(sync).observe(h1, { subtree: true, characterData: true, childList: true });
    const hits = logoBeat();
    spans.forEach((s, i) => s.style.setProperty('--d', (hits[Math.min(i, 3)] - SLAM_HIT).toFixed(3) + 's'));
    h1.parentElement.style.setProperty('--fin', (hits[3] + 0.12).toFixed(3) + 's');   // 四個字都落定：橫掃、一震、蓋印照它
    hits.forEach((t, i) => h1.parentElement.style.setProperty('--h' + (i + 1), t.toFixed(3) + 's'));   // 每個字著地，整塊標題震一小下（v0.11.9）
    const NS = 'http://www.w3.org/2000/svg', f = (v) => v.toFixed(1);
    // 身後橫掃一筆：用遊戲自己的毛筆（BRUSH）寫一個大大的橫，頭實尾虛（飛白）
    const sh = BRUSH.shape('H', [[40, 132], [968, 92]], 96, 1, 2024);
    const d = sh.polys.map(P => 'M' + P.map(q => f(q[0]) + ' ' + f(q[1])).join(' L') + 'Z').join(' ');
    const dry = sh.dry.map(S => 'M' + S.map(q => f(q[0]) + ' ' + f(q[1])).join(' L')).join(' ');
    const sw = document.createElementNS(NS, 'svg');
    sw.setAttribute('class', 'sweep'); sw.setAttribute('viewBox', '0 0 1000 200'); sw.setAttribute('preserveAspectRatio', 'none'); sw.setAttribute('aria-hidden', 'true');
    sw.innerHTML = '<defs><linearGradient id="sweep-g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="sweep-m" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="200"><rect width="1000" height="200" fill="url(#sweep-g)"/></mask></defs>' +
      '<g fill="rgba(28,26,23,.15)"><path d="' + d + '" filter="url(#f-dry)"/><path d="' + d + '" mask="url(#sweep-m)"/></g>' +
      '<path d="' + dry + '" fill="none" stroke="rgba(239,229,207,.9)" stroke-width="3.2" stroke-linecap="round"/>';
    h1.appendChild(sw);   // 放在最後：「力」仍是第一個子元素（span:first-child 是硃砂色）
    // 「力」落下濺出的硃砂：大點帶一道往外甩的尾巴，小點散在外圍（座標以「力」的字框 0–100 為準）
    const DROPS = [[-8, 96, 5.2], [-21, 86, 2.6], [-2, 112, 2], [-26, 104, 1.4], [-14, 70, 1.1], [112, 30, 3.4], [124, 18, 1.5], [104, 100, 2.2], [118, 92, 1.1]];
    const C = [48, 54];
    const sp = document.createElementNS(NS, 'svg');
    sp.setAttribute('class', 'splat'); sp.setAttribute('viewBox', '-38 -38 176 176'); sp.setAttribute('aria-hidden', 'true');
    sp.innerHTML = DROPS.map(([x, y, r], i) => {
      const a = Math.atan2(y - C[1], x - C[0]) * 180 / Math.PI;
      return '<g style="--i:' + i + '" fill="#b4392a" opacity="' + (r > 2 ? .85 : .7) + '"><circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>' +
        (r > 1.5 ? '<path d="M' + f(x) + ' ' + f(y - r * .55) + ' L' + f(x - r * 3.4) + ' ' + f(y) + ' L' + f(x) + ' ' + f(y + r * .55) + 'Z" transform="rotate(' + f(a + 180) + ' ' + f(x) + ' ' + f(y) + ')"/>' : '') + '</g>';
    }).join('');
    spans[0].appendChild(sp);
  }
  initLogo();
  MARK.mount(document.querySelector('#start .mark')); MARK.play();
  renderStart();
  buildStrokebar();
  if (params.get('diff') && R.DIFF[params.get('diff')]) game.diff = params.get('diff');
  if (params.get('autostart') === '1') begin(false, { prologue: params.get('pro') === '1', tutorial: params.get('tut') === '1' });
  requestAnimationFrame(frame);

  window.ZHAN = { game, render, R, ui: { openPanel, closePanel, nextStroke, sayCtx, setPause, pausePage, openCard, openSaves, goHome, begin, drill3, drill4, renderBook, toast, cn, where, strokeSvg, levelName, gridChar, renderPractice, openPractice, replayTeach, newChars, tip, slip, aimSpec, tagToast, tagClear, showDimCard, statProbe, statForce: (lv) => { ui.statForce = lv; ui.statSig = ''; }, state: ui }, TUTOR_N: TUTOR.STEPS.length };
})();
