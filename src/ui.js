// ui.js —— 開機、主迴圈、按鍵與滑鼠、HUD（命墨維、十筆列、狀態、筆跡欄、字列）、序章面板、教程框、升維提示、成就、各個面板
(function () {
  'use strict';
  const U = window.U, R = window.R, P = R.P;
  const $ = (id) => document.getElementById(id);
  const NUM = '〇一二三四五六七八九';
  function cn(n) {   // 1–99 的中文數字
    if (n < 10) return NUM[n];
    if (n < 20) return '十' + (n % 10 ? NUM[n % 10] : '');
    return NUM[Math.floor(n / 10)] + '十' + (n % 10 ? NUM[n % 10] : '');
  }
  const dimName = (d) => R.DIMS[d].chapter + ' · ' + R.DIMS[d].name + ' · ' + R.DIMS[d].place;
  function levelName(dim, page) {
    if (dim === 2 && R.PAGES[page]) return R.PAGES[page].name;
    if (dim === 3 && R.SPACE.CELLS[page]) { const c = R.SPACE.CELLS[page]; return '第' + cn(page + 1) + '胞 · ' + c.name + ' · ' + c.nat; }
    if (dim === 4) return R.HYPER.level.name + ' · ' + R.HYPER.level.nat;
    return '';
  }
  function where(loop, dim, page) {
    const lv = levelName(dim, page);
    return '卷' + cn(loop + 1) + ' · ' + dimName(dim) + (lv ? ' · ' + lv : '');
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
    return '<span class="seq' + (guide ? ' guide' : '') + '">' + seq.split('').map((c, i) => '<i class="' + (guide ? (i < k ? 'done' : i === k ? 'cur' : 'todo') : i < k ? 'on' : '') + '" title="' + R.STROKES[c].key + '：' + R.STROKES[c].name + '">' + strokeSvg(c) + '<b>' + R.STROKES[c].key + '</b></i>').join('') + '</span>';
  }

  const params = new URLSearchParams(location.search);
  const game = new Game();
  const render = new Renderer($('world'));
  TUTOR.attach(game);
  const ui = { panel: null, pauseOpen: false, lastSig: '', bufSig: '', cardSeen: {}, statSig: '', barSig: '', proSig: '' };

  // ---------- 面板 ----------
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  function syncPause() { game.paused = (game.state === 'play' || game.state === 'ascend') && (!!ui.panel || ui.pauseOpen); if (game.paused) game.keys.clear(); }
  function openPanel(id) { if (ui.panel) show(ui.panel, false); ui.panel = id; show(id, true); syncPause(); }
  function closePanel() { if (ui.panel) show(ui.panel, false); ui.panel = null; syncPause(); }
  function setPause(on) { ui.pauseOpen = on && (game.state === 'play' || game.state === 'ascend'); show('pause', ui.pauseOpen); syncPause(); }

  function bestText(b) {
    if (!b.reach) return '';
    const loop = Math.floor(b.reach / 100), dim = Math.floor((b.reach % 100) / 10), page = b.reach % 10;
    return '最遠：' + where(loop, dim, page) + (b.wins ? ' · 卷終 ' + b.wins + ' 次' : '');
  }
  function renderStart() {
    const s = Game.savedRun();
    show('cont-card', !!s); show('btn-cont', !!s);
    if (s) $('cont-body').textContent = where(s.loop, s.dim, s.page) + (s.reward ? '（待識字）' : '') + ' · ' + R.DIFF[s.diff].name + ' · 識字 ' + s.learned.length + ' · 命 ' + Math.round(s.hp) + ' · 斃敵 ' + s.kills;
    $('best').textContent = bestText(Game.best());
    document.querySelectorAll('[data-diff]').forEach(x => { x.classList.toggle('on', x.dataset.diff === game.diff); x.innerHTML = R.DIFF[x.dataset.diff].name + ' <small>' + R.diffIndex(x.dataset.diff) + '</small>'; });
    $('diff-desc').textContent = R.DIFF[game.diff].desc;
    renderAchRow();
  }
  // 成就：五顆印，得了的是紅印，沒得的是虛線框
  function renderAchRow() {
    const got = Game.achs();
    $('achrow').innerHTML = '<span class="dim small">成就</span>' + R.ACH_ORDER.map(n => '<span class="ach' + (got[n] ? ' on' : '') + '" title="' + R.ACH[n].desc + ' · ' + R.ACH[n].en + '">' + n + '</span>').join('');
  }
  function goHome() {
    setPause(false); closePanel();
    if (game.state === 'play') game.saveRun(game.dim === 2 ? {} : { page: 0 });
    game.state = 'start'; game.tutor = null;
    ['hud', 'dead', 'win', 'reward', 'dimcard', 'prologue'].forEach(id => show(id, false)); show('start', true);
    renderStart();
  }
  // opts：{ prologue: 從序章開始, tutorial: 一維教程, dim: 直接從第幾章開始（四維樣板鈕） }
  function begin(cont, opts) {
    SFX.init();
    ['start', 'dead', 'win', 'dimcard'].forEach(id => show(id, false)); show('hud', true);
    ui.cardSeen = {}; ui.panel = null;
    if (cont) { if (!game.continueRun()) game.newRun(game.diff); }
    else game.newRun(game.diff, opts || {});
    if (params.get('learn') === 'all') game.run.learned = Object.keys(R.CHARS);
    // 直接從某一章開始：網址 ?dim= 不跳說明卡（測試用），四維樣板鈕要跳
    const dim = (opts && opts.dim) || parseInt(params.get('dim'), 10), pg = parseInt(params.get('page'), 10);
    if (!cont && dim >= 1 && dim <= 4) { game.tutor = null; ui.cardSeen[dim] = opts && opts.dim ? false : params.get('card') !== '1'; game.enterDim(dim, { page: pg > 0 ? pg : 0, tutorial: false }); }
    ui.bufSig = ''; ui.lastSig = ''; ui.barSig = ''; ui.proSig = ''; buildStrokebar(); renderBrush(); renderCopybook();
  }

  // ---------- 十筆列 ----------
  function buildStrokebar() {
    const box = $('strokebar'); if (box.children.length) return;
    for (const code of R.STROKE_ORDER) {
      const s = R.STROKES[code], b = document.createElement('button');
      b.className = 'sk'; b.dataset.code = code; b.type = 'button';
      b.innerHTML = '<span class="k">' + s.key + '</span>' + strokeSvg(code) + '<span class="n">' + s.name + '</span>';
      b.title = '鍵 ' + s.key + '：' + s.name + '（' + s.en + '）· ' + s.trait;
      b.addEventListener('click', (ev) => { ev.preventDefault(); SFX.init(); game.stroke(code); b.blur(); });
      box.appendChild(b);
    }
  }
  // 鎖（一維只開 1–5）、下一筆提示（一維與教程）、剛寫的那一筆閃一下。
  // 序章與教程是引導：只亮該按的那一鍵，其餘九鍵黯淡（guide），一步一步帶著寫
  function syncStrokebar() {
    let next = null;
    if (game.tutor && game.tutor.wait && game.tutor.wait.indexOf('stroke:') === 0) next = game.tutor.wait.slice(7);
    else if (game.dim === 0 && game.pro && PROLOGUE.step(game) && !game.pro.ok) { const st = PROLOGUE.step(game); next = st.wait === 'key' ? st.code : st.wait === 'write' ? R.SEQ[st.ch][game.pro.k] : null; }
    else if (game.dim === 1 && game.line && game.line.target) next = game.line.target.seq[game.line.k] || null;
    const guide = !!next && game.state === 'play' && (game.dim === 0 || !!game.tutor);
    const sig = game.dim + '|' + next + '|' + game.state + '|' + guide + '|' + (game.pro ? game.pro.i + '.' + game.pro.k : '');
    if (sig === ui.barSig) return; ui.barSig = sig;
    $('strokebar').classList.toggle('guide', guide);
    for (const b of $('strokebar').children) {
      const c = b.dataset.code;
      b.classList.toggle('lock', !game.strokeOpen(c));
      b.classList.toggle('next', c === next);
      b.title = '鍵 ' + R.STROKES[c].key + '：' + R.STROKES[c].name + '（' + R.STROKES[c].en + '）' + (game.strokeOpen(c) ? ' · ' + R.STROKES[c].trait : ' · 到第二章才開');
    }
  }
  function flashKey(code, cls) {
    const b = $('strokebar').querySelector('[data-code="' + code + '"]'); if (!b) return;
    b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls);
    setTimeout(() => b.classList.remove(cls), 300);
  }

  // ---------- 事件 ----------
  game.on('page', (info) => {
    const start = info.wave === 0 && (info.dim === 2 ? game.wave < 0 : info.dim === 1 ? game.line.wave < 0 : game.space.wave < 0);
    if (start && !ui.cardSeen['L' + info.dim + '.' + info.page]) { ui.cardSeen['L' + info.dim + '.' + info.page] = true; if (showLevelCard(info.dim, info.page)) return; }
    if (start) {
      $('banner-title').textContent = where(info.loop, info.dim, info.page);
      $('banner-lore').textContent = info.lore;
      const b = $('banner'); b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden');
      clearTimeout(ui.bannerT); ui.bannerT = setTimeout(() => b.classList.add('hidden'), 1700);
    } else if (info.dim !== 2 && info.wave > 0) toast('第' + cn(info.wave + 1) + '陣', 'dim');
    show('reward', false);
    ui.lastSig = ''; ui.statSig = ''; renderCopybook();
  });
  game.on('toast', (o) => toast(o.s, o.k));
  game.on('buf', () => renderBrush());
  game.on('stroke', (c) => flashKey(c, 'hit'));
  game.on('locked', (c) => flashKey(c, 'deny'));
  game.on('cast', (ch) => { toast('成字 · ' + ch, 'gold'); renderBrush(); });
  game.on('reward', (offers) => renderReward(offers));
  game.on('tutor', (v) => renderCoach(v));
  game.on('prologue', (v) => renderPrologue(v));
  game.on('ach', (n) => {
    $('achpop-name').textContent = n; $('achpop-desc').textContent = R.ACH[n].desc; $('achpop-en').textContent = R.ACH[n].en;
    const a = $('achpop'); a.classList.add('hidden'); void a.offsetWidth; a.classList.remove('hidden');
    clearTimeout(ui.achT); ui.achT = setTimeout(() => a.classList.add('hidden'), 3600);
    SFX.win();
  });
  game.on('ascend', (o) => {
    $('ascend-title').textContent = dimName(o.from) + ' · 寫完了';
    $('ascend-sub').textContent = '升維 → ' + dimName(o.to) + ['', '：點拉成一條線', '：十種筆畫全開', '：紙立起來，走進一個正方體'][o.to];
    show('ascend', true);
  });
  const SHIFT_TEXT = {
    flip: ['力透紙背', '一筆寫穿了紙：翻到背面，正面的字透過來，都是反的。'],
    mobius: ['莫比烏斯環', '紙條扭半圈、頭尾接起來：正面與背面原來是同一面。'],
    tess: ['超正方體', '這個正方體只是超正方體的八個胞之一。轉過四維，下一個胞翻到裡面來。'],
    cell: ['換一個胞', '在四維裡轉九十度：下一個胞翻到你所在的地方。'],
  };
  game.on('shift', (sh) => {
    show('ascend', false);
    const tx = sh.kind === 'dim' ? ['升維 · ' + dimName(sh.to), R.DIMS[sh.to].lore] : [SHIFT_TEXT[sh.kind][0] + (sh.kind === 'cell' || sh.kind === 'tess' ? ' · ' + levelName(3, sh.page) : ''), SHIFT_TEXT[sh.kind][1]];
    $('banner-title').textContent = tx[0];
    $('banner-lore').textContent = tx[1];
    const b = $('banner'); b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden');
    clearTimeout(ui.bannerT); ui.bannerT = setTimeout(() => b.classList.add('hidden'), Math.max(2400, sh.T * 1000));
  });
  game.on('dim', (d) => {
    show('ascend', false); ui.barSig = ''; ui.lastSig = ''; ui.statSig = '';
    renderKeys(d);
    show('prologue', d === 0 && !!game.pro);
    if (d >= 2 && !ui.cardSeen[d]) { ui.cardSeen[d] = true; ui.cardSeen['L' + d + '.0'] = true; showDimCard(d); }
  });
  game.on('dead', (s) => {
    $('dead-text').textContent = '「人」散成一撇一捺，落在紙上。寫到' + where(s.loop, s.dim, s.page) + '（' + s.diff + '），正字 ' + s.zheng + ' 個，斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，識字 ' + s.learned + ' 個，歷時 ' + s.time + ' 息。';
    setTimeout(() => { if (game.state === 'dead') show('dead', true); }, 900);
    show('prologue', false);
  });
  game.on('win', (s) => {
    $('win-text').textContent = '塗散了。一個點、一條線、一張紙與它的背面、一個莫比烏斯環、超正方體的八個胞與它的裡面，都寫完了——九九歸一，續卷又回到那一條線。卷' + cn(s.loop + 1) + '（' + s.diff + '）正字 ' + s.zheng + ' 個，斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，識字 ' + s.learned + ' 個，歷時 ' + s.time + ' 息。';
    setTimeout(() => { if (game.state === 'win') show('win', true); }, 1200);
  });

  function toast(s, k) {
    const box = $('toasts'), d = document.createElement('div');
    d.className = 'toast' + (k ? ' ' + k : ''); d.textContent = s; box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => d.remove(), 1800);
  }

  // ---------- 教程框 ----------
  function renderCoach(v) {
    if (!v) { show('coach', false); ui.barSig = ''; return; }
    show('coach', true);
    const st = v.step, vis = st.vis || {};
    $('coach-step').textContent = '教程 ' + (v.i + 1) + '／' + v.n;
    $('coach-zh').textContent = st.zh; $('coach-en').textContent = st.en;
    let h = '';
    if (vis.glyph) h = '<span class="bigch">' + vis.glyph + '</span>';
    if (vis.bar) h = R.STROKE_ORDER.map((c, i) => '<span class="kc' + (i >= 5 ? ' lock' : '') + '"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>').join('');
    if (vis.keys) { const c = vis.keys; h = '<span class="kc big"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span><span class="nm">' + R.STROKES[c].name + '<small data-noconv>' + R.STROKES[c].en + '</small></span>'; }
    if (vis.ch) h = (vis.turn ? '<span class="kc big"><b>←</b></span><span class="op">→</span>' : '') + R.SEQ[vis.ch].split('').map(c => '<span class="kc big"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>').join('<span class="op">＋</span>') + '<span class="op">＝</span><span class="bigch">' + vis.ch + '</span>' + (vis.wrong ? '<span class="dim small">（1 1 才是「二」；1 2 寫錯了）</span>' : '');
    if (vis.both) h = '<span class="bigch sm">二</span>' + seqHtml(R.SEQ['二']) + '<span class="op">　</span><span class="bigch sm">卜</span>' + seqHtml(R.SEQ['卜']);
    $('coach-vis').innerHTML = h;
    $('coach').querySelector('.coach-row').classList.toggle('hidden', !v.canNext);
    ui.barSig = '';
  }

  // ---------- 升維時的說明卡 ----------
  function showDimCard(d) {
    const ex = (ch) => '<span class="ex"><span class="bigch sm">' + ch + '</span>' + seqHtml(R.SEQ[ch]) + '</span>';
    if (d === 2) {
      $('dimcard-kicker').textContent = '升維 · ' + dimName(2);
      $('dimcard-title').textContent = '線展開成一張紙 · 正面';
      $('dimcard-body').innerHTML =
        '<p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>／方向鍵：上下左右都能走了。<span class="en" data-noconv>Move up, down, left and right.</span></p>' +
        '<p>十種筆畫全開，多了五種：' + ['T', 'G', 'Z', 'J', 'W'].map(c => '<span class="kc"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>' + R.STROKES[c].name).join('　') + '<span class="en" data-noconv>Keys 6–0 open five more strokes.</span></p>' +
        '<p>每一筆以你為中心擺開，打那條線（或那一折）上的敵。<span class="en" data-noconv>Each stroke strikes along its own shape, centered on you.</span></p>' +
        '<p>字要三筆起。你識得三個字，寫出來就是招（耗墨）：</p><div class="exrow">' + R.START_CHARS.map(c => ex(c)).join('') + '</div>' +
        '<p>錯字頭上有它的筆順：寫出它的字，它就正了（不耗墨）。<span class="en" data-noconv>Write the character shown on an enemy to correct it.</span></p>' +
        '<p class="dim small">這一章三關：正面、背面（力透紙背）、莫比烏斯環（塗在這裡）。<span class="en" data-noconv>Three levels: front, back, and a Möbius strip.</span></p>';
    } else if (d === 4) {
      $('dimcard-kicker').textContent = '升維 · ' + dimName(4);
      $('dimcard-title').textContent = '八個胞合起來，你走進超正方體的裡面';
      $('dimcard-body').innerHTML = wDiagram() +
        '<p>多了一個方向 <b>w</b>：<kbd>Y</kbd> 往 w 小、<kbd>U</kbd> 往 w 大；<kbd>空白</kbd>／<kbd>B</kbd> 照舊是前後，可以一起按。<span class="en" data-noconv>Y and U move along w; Space and B still move forward and back.</span></p>' +
        '<p>別的 w 上的敵只剩<b>影子</b>（紅在 w 小、藍在 w 大）：筆打不到，寫它的字照樣飛得過去。<span class="en" data-noconv>Ghosts on other w: strokes miss them, writing still reaches.</span></p>' +
        '<p>沿 w 壓過來的降維：躲進<b>金色方盒子</b>。<span class="en" data-noconv>A sweep along w: hide in the gold box.</span></p>' +
        '<p class="dim small">第四章目前是樣板：一關三陣，塗在最後。右下的直尺是 w。</p>';
    } else {
      $('dimcard-kicker').textContent = '升維 · ' + dimName(3);
      $('dimcard-title').textContent = '紙立起來，你走進一個正方體';
      $('dimcard-body').innerHTML =
        '<p>方向鍵（<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>）照舊<b>上下左右</b>；<kbd>空白</kbd>向前，<kbd>B</kbd>後退。<span class="en" data-noconv>Arrows/WASD: up, down, left, right. Space: forward. B: back.</span></p>' +
        '<p>筆只打<b>你這一張紙</b>（前後一格）上的敵：被紅圈圈著的就是。<span class="en" data-noconv>Strokes only hit enemies on your own sheet (circled in red).</span></p>' +
        '<p>遠處的敵身上是四、五筆的字：寫出來，字會飛過去正了它。<span class="en" data-noconv>Write a distant enemy’s character and it flies to correct it.</span></p><div class="exrow">' + ex('中') + ex('月') + ex('水') + '</div>' +
        '<p>右下角的俯視圖看得出誰在多深。這一章八關：先是這個正方體，之後……寫完再說。</p>';
    }
    openPanel('dimcard');
  }
  // 四維說明卡的示意圖：一條 w 軸，中間是你這一片（筆打得到），兩邊是影子；底下是按鍵
  function wDiagram() {
    const ghost = (x, ch, col, lab) => '<circle cx="' + x + '" cy="52" r="20" fill="none" stroke="' + col + '" stroke-width="1.6" stroke-dasharray="4 4"/><text x="' + x + '" y="60" text-anchor="middle" font-size="24" fill="' + col + '" opacity=".75">' + ch + '</text><text x="' + x + '" y="92" text-anchor="middle" font-size="12" fill="' + col + '">' + lab + '</text>';
    return '<svg class="wdiag" viewBox="0 0 420 132" role="img" aria-label="w 軸示意">' +
      '<defs><linearGradient id="wg" x1="0" x2="1"><stop offset="0" stop-color="rgb(180,57,42)" stop-opacity=".45"/><stop offset="1" stop-color="rgb(74,111,143)" stop-opacity=".45"/></linearGradient></defs>' +
      '<rect x="20" y="104" width="380" height="6" rx="3" fill="url(#wg)"/><text x="20" y="126" font-size="12" fill="rgb(180,57,42)">w 小</text><text x="400" y="126" text-anchor="end" font-size="12" fill="rgb(74,111,143)">w 大</text>' +
      '<rect x="178" y="18" width="64" height="92" rx="4" fill="rgba(180,57,42,.1)" stroke="rgba(180,57,42,.55)"/><text x="210" y="62" text-anchor="middle" font-size="28" fill="#1c1a17">人</text><text x="230" y="38" text-anchor="middle" font-size="15" fill="#34181a">中</text><text x="210" y="98" text-anchor="middle" font-size="11" fill="rgb(180,57,42)">你這一片</text>' +
      ghost(70, '木', 'rgb(180,57,42)', 'w−3 · 影子') + ghost(350, '月', 'rgb(74,111,143)', 'w+3 · 影子') +
      '<text x="132" y="16" text-anchor="middle" font-size="13" fill="rgb(180,57,42)">Y ←</text><text x="292" y="16" text-anchor="middle" font-size="13" fill="rgb(74,111,143)">→ U</text></svg>';
  }
  // 章裡新的一關：紙背、莫比烏斯環、超正方體的第二個胞（其餘的胞用橫幅的一句話就夠）
  function showLevelCard(dim, page) {
    const ex = (ch, m) => '<span class="ex"><span class="bigch sm' + (m ? ' mirror' : '') + '">' + ch + '</span>' + seqHtml(R.SEQ[ch]) + '</span>';
    let kicker = '', title = '', body = '';
    if (dim === 2 && page === 1) {
      kicker = '第二章 · 第二關'; title = '背面：力透紙背';
      body = '<p>正面的墨透到背面來，敵身上的字都是<b>反的</b>（左右相反）。讀出它是什麼字，照常寫正它。<span class="en" data-noconv>Enemies bleeding through from the front are mirror images. Read them and write the real character.</span></p>' +
        '<div class="exrow">' + ex('口', true) + ex('子', true) + ex('刃', true) + '</div>' +
        '<p>散筆也反了：「丿」在背面看起來是「＼」，要用<b>捺</b>（5）才打得到它那條線；「乀」反過來要用撇（3）。<span class="en" data-noconv>Stray strokes are mirrored too: a 丿 now lies like a 捺, so strike it with key 5.</span></p>' +
        '<p class="dim small">背面讀字靠自己：筆順提示只在近處（六格內）才出現。</p>';
    } else if (dim === 2 && page === 2) {
      kicker = '第二章 · 第三關'; title = '莫比烏斯環';
      body = '<p>紙條扭半圈、頭尾接起來：<b>只剩一面、一條邊</b>。這一關沒有左右的邊，畫面跟著你捲。<span class="en" data-noconv>A strip with a half twist: one side, one edge, no left or right border.</span></p>' +
        '<p>往一個方向一直走，走一圈（三十二格）會回到原處，但<b>上下顛倒</b>；從另一頭繞過來的敵，字也是倒的。右上角的小環標著你與塗在哪裡。<span class="en" data-noconv>Walk one lap and you return upside down; enemies coming around the loop appear flipped.</span></p>' +
        '<p class="dim small">塗命剩一半起會降維：一條墨線從上往下掃，只留一道金色缺口。</p>';
    } else if (dim === 3 && page === 1) {
      kicker = '第三章 · 超正方體'; title = '八個胞';
      body = '<p>剛才那個正方體，是<b>超正方體</b>（四維的正方體，正八胞體）的一個胞。超正方體由八個正方體圍成，就像正方體由六個正方形圍成。<span class="en" data-noconv>That cube was one cell of a tesseract, which is bounded by eight cubes the way a cube is bounded by six squares.</span></p>' +
        '<p>其餘七個胞一個一個寫過去。每個胞照先天八卦取名，各有變化：雷、水、山、風、火、澤（鏡像），最外面的乾（天）是塗。右下角的超正方體標著你在哪一個胞。<span class="en" data-noconv>Seven more cells to go, each with its own twist. The tesseract map shows where you are.</span></p>';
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
  // 一筆放大：起筆處一個圈、收筆處一個箭頭，看得出往哪裡寫
  function bigStroke(code, drawn) {
    const st = R.STROKES[code];
    if (st.dot) return '<svg class="pv" viewBox="0 0 100 100"><path class="' + (drawn ? 'drawn' : 'ghost') + '" d="' + PROLOGUE.V.shortD.d + '" fill="currentColor" transform="translate(-8,-6) scale(1.2)"/></svg>';
    const pts = st.path.map(([a, b]) => [50 + a * 76, 50 + b * 76]);
    const [ax, ay] = pts[pts.length - 2], [bx, by] = pts[pts.length - 1], ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    return '<svg class="pv" viewBox="0 0 100 100">' + inkSvg(code, pts, 15, 'ghost', false, 11) + (drawn ? inkSvg(code, pts, 15, 'inked', true, 11) : '') +
      '<circle class="start" cx="' + pts[0][0] + '" cy="' + pts[0][1] + '" r="5"/><path class="arrow" d="M0 -6 L12 0 L0 6 Z" transform="translate(' + bx + ',' + by + ') rotate(' + ang + ')"/></svg>';
  }
  // 米字格裡的字：寫好的筆是墨（剛寫的那一筆描出來），下一筆亮紅、一閃一閃，其餘淡淡的
  function gridChar(ch, k) {
    const G = PROLOGUE.GLYPHS[ch]; if (!G) return '';
    let h = '<svg class="pg" viewBox="0 0 100 100"><rect x="2" y="2" width="96" height="96" class="grid"/><path class="grid" d="M2 2 L98 98 M98 2 L2 98 M50 2 L50 98 M2 50 L98 50"/>';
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
    return '<div class="pcol nextk"><span class="dim small">第' + cn(v.k + 1) + '筆／共' + cn(seq.length) + '筆<small class="en" data-noconv>stroke ' + (v.k + 1) + ' of ' + seq.length + '</small></span><span class="kc big lit"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><span class="nm">' + s.name + '<small data-noconv>' + s.en + '</small></span></div>';
  }
  function renderPrologue(v) {
    if (!v) { show('prologue', false); ui.barSig = ''; return; }
    show('prologue', true);
    const st = v.step;
    $('pro-step').textContent = '序章 ' + (v.i + 1) + '／' + v.n;
    $('pro-title').textContent = st.kind === 'stroke' ? '十筆的樣子' : st.kind === 'variant' ? '同一筆，不同樣子 · ' + st.title : st.kind === 'rule' ? '筆順 · ' + st.rule : st.kind === 'write' ? '把筆合成字' : st.kind === 'one' ? '出零維 · 寫「一」' : '零維 · 點';
    $('pro-zh').textContent = st.zh; $('pro-en').textContent = st.en;
    let h = '';
    const key = (c) => '<span class="kc big' + (v.ok ? ' ok' : '') + '"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>';
    if (st.kind === 'intro') h = '<span class="bigdot"></span>';
    else if (st.kind === 'stroke') h = bigStroke(st.code, v.ok) + '<div class="pcol">' + key(st.code) + '<span class="nm">' + R.STROKES[st.code].name + '<small data-noconv>' + R.STROKES[st.code].en + '</small></span><span class="exs">' + st.ex.split('').map(c => '<span class="bigch sm">' + c + '</span>').join('') + '</span></div>';
    else if (st.kind === 'variant') h = st.items.map(it => '<div class="var"><svg class="pv sm" viewBox="0 0 100 100">' + svgPath(it[1], 'drawn') + '</svg><b>' + it[0] + '</b><span class="bigch sm">' + it[2] + '</span><span class="dim small">' + it[3] + '</span></div>').join('') + '<div class="pcol">' + key(st.code) + '<span class="dim small">都按 ' + R.STROKES[st.code].key + '</span></div>';
    else if (st.kind === 'one') h = '<div class="pcol"><span class="idiom">' + '九九歸'.split('').map(c => '<span class="bigch faint">' + c + '</span>').join('') + '</span><span class="dim small">九九歸一 · 歸根到底<small class="en" data-noconv>jiǔ jiǔ guī yī · nine nines return to one</small></span></div>' + gridChar(st.ch, v.k) + nextKey(st, v);
    else h = gridChar(st.ch, v.k) + '<div class="pcol"><span class="bigch">' + st.ch + '</span>' + seqHtml(R.SEQ[st.ch], v.k, true) + '</div>' + nextKey(st, v);
    $('pro-vis').innerHTML = h;
    const canNext = st.wait === 'next' || v.ok;
    $('pro-row').classList.toggle('hidden', !canNext);
    const nx = !v.ok && (st.wait === 'key' ? st.code : st.wait === 'write' ? R.SEQ[st.ch][v.k] : null);
    $('pro-hint').textContent = st.wait === 'next' ? 'Enter' : nx ? '按亮著的那一鍵 · press the lit key: ' + R.STROKES[nx].key : '';
    ui.barSig = '';
  }

  // ---------- 筆跡欄、字列 ----------
  function renderBrush() {
    const sig = game.dim + '|' + game.buf.join('');
    if (sig === ui.bufSig && $('brush').children.length) return;
    ui.bufSig = sig;
    const box = $('brush'); box.innerHTML = '';
    if (!game.buf.length) { const e = document.createElement('div'); e.className = 'sk empty'; e.textContent = '筆'; box.appendChild(e); }
    for (const c of game.buf) { const e = document.createElement('div'); e.className = 'sk'; e.innerHTML = strokeSvg(c); e.title = R.STROKES[c].name; box.appendChild(e); }
    const gb = document.createElement('div'); gb.className = 'gapbar'; gb.id = 'gapbar'; box.appendChild(gb);
    renderCopybook();
  }
  // 一維：左右最前面的字；二維：已識的招與眼前的錯字；三維：寫得到的敵
  function renderCopybook() {
    if (!game.run || !game.p) return;
    let cands = game.candidates();
    if (cands.length > 10) cands = cands.slice(0, 10);
    const ink = game.p.ink, xin = game.boon('心正');
    const sig = game.dim + '|' + cands.map(c => c.ch + c.k + (c.facing ? 'f' : '') + (c.spell && ink < R.cost(c.seq, xin) ? 'p' : '')).join('');
    if (sig === ui.lastSig) return;
    ui.lastSig = sig;
    const box = $('copybook'); box.innerHTML = '';
    if (game.dim === 1 && !cands.length) { box.innerHTML = '<span class="dim small">' + (game.tutor ? '' : '左右沒有敵') + '</span>'; return; }
    for (const c of cands) {
      const e = document.createElement('div');
      e.className = 'cb' + (c.k > 0 && c.k < c.seq.length ? ' live' : '') + (c.k === c.seq.length ? ' done' : '') + (c.spell && ink < R.cost(c.seq, xin) ? ' poor' : '') + (c.foe && !c.spell ? ' foe' : '') + (c.side && !c.facing ? ' away' : '');
      const side = c.side ? '<span class="side">' + (c.side < 0 ? '←' : '→') + '</span>' : '';
      e.innerHTML = side + '<span class="c">' + c.ch + '</span>' + seqHtml(c.seq, c.k);
      e.title = c.spell ? R.CHARS[c.ch].desc + '（耗墨 ' + R.cost(c.seq, xin) + '）' + (c.foe ? '；眼前也有這個錯字' : '') : '寫出這個字，就正了這個敵';
      box.appendChild(e);
    }
  }
  function renderReward(offers) {
    show('reward', true);
    $('reward-title').textContent = where(game.run.loop, game.dim, game.run.page) + ' · 寫完';
    $('reward-sub').innerHTML = (game.dim >= 3 ? '悟一門筆法：' : '識一個字，或悟一門筆法：') + '三選一。點一張，或按 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>。';
    const box = $('reward-cards'); box.innerHTML = '';
    offers.forEach((o, i) => {
      const d = document.createElement('div'); d.className = 'card';
      if (o.kind === 'char') {
        const c = R.CHARS[o.ch], seq = R.SEQ[o.ch];
        d.innerHTML = '<span class="kind">識字</span><kbd class="key">' + (i + 1) + '</kbd><div class="big">' + o.ch + '</div>' + seqHtml(seq) + '<div class="seqn">' + R.seqNames(seq) + ' · ' + seq.length + ' 筆 · 耗墨 ' + R.cost(seq, game.boon('心正')) + '</div><div class="desc">' + c.desc + '</div>';
      } else {
        const b = R.BOONS[o.name], lv = game.boon(o.name);
        d.innerHTML = '<span class="kind">悟</span><kbd class="key">' + (i + 1) + '</kbd><div class="big word">' + o.name + '</div><div class="seqn">第 ' + (lv + 1) + '／' + b.max + ' 層</div><div class="desc">' + b.desc + '</div>';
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
    const sec = (title, en) => { const h = document.createElement('h3'); h.innerHTML = title + ' <span class="en small" data-noconv>' + en + '</span>'; box.appendChild(h); const g = document.createElement('div'); g.className = 'bookgrid'; box.appendChild(g); return g; };
    const item = (grid, ch, desc, cls) => { const d = document.createElement('div'); d.className = 'bk' + (cls ? ' ' + cls : ''); d.innerHTML = '<div class="c">' + ch + '</div><div class="s">' + seqHtml(R.SEQ[ch]) + '</div><div class="d">' + desc + '</div>'; grid.appendChild(d); };
    const g1 = sec('一維的字', 'The Line: 1–2 strokes');
    for (const ch of ['一', '丨', '丿', '丶', '乀', '二', '十', '人', '八', '入', '卜']) item(g1, ch, R.seqNames(R.SEQ[ch]), '');
    const g2 = sec('二維的招', 'The Page: your spells (3+ strokes)');
    const all = Object.keys(R.CHARS).sort((a, b) => (learned.has(b) - learned.has(a)) || R.SEQ[a].length - R.SEQ[b].length);
    for (const ch of all) item(g2, ch, R.CHARS[ch].desc + (learned.has(ch) ? '（耗墨 ' + R.cost(R.SEQ[ch], xin) + '）' : '（未識）'), learned.has(ch) ? '' : 'unknown');
    const g3 = sec('三維的字', 'The Solid: enemy characters (4–5 strokes)');
    for (const ch of R.SPACE.chars4 + R.SPACE.chars5) item(g3, ch, R.seqNames(R.SEQ[ch]), '');
  }
  function renderHelp() {
    const box = $('help-strokes'); if (box.children.length) return;
    box.innerHTML = '<div class="strokegrid">' + R.STROKE_ORDER.map(c => { const s = R.STROKES[c]; return '<div class="st"><span class="kc big"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><div><b>' + s.name + '</b> <small class="en" data-noconv>' + s.en + '</small><br><span class="small">' + s.trait + '</span><br><span class="dim small">' + s.lore + '</span></div></div>'; }).join('') + '</div>';
  }
  function renderKeys(d) {
    $('keys').innerHTML = d === 0 ? '<kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>Enter</kbd> 繼續 · <kbd>H</kbd> 筆陣圖 · <kbd>Esc</kbd> 暫停'
      : d === 1 ? '<kbd>←</kbd><kbd>→</kbd> 轉向與走 · <kbd>1</kbd>–<kbd>5</kbd> 寫筆 · <kbd>K</kbd> 閃 · <kbd>Tab</kbd> 字帖 · <kbd>H</kbd> 筆陣圖'
      : d === 2 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 走 · <kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>J</kbd>＋方向 前五筆 · <kbd>K</kbd> 閃 · <kbd>Tab</kbd> 字帖 · <kbd>H</kbd> 筆陣圖'
        : d === 3 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 上下左右 · <kbd>空白</kbd> 向前 · <kbd>B</kbd> 後退 · <kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>K</kbd> 閃 · <kbd>Tab</kbd> 字帖'
        : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 上下左右 · <kbd>空白</kbd>／<kbd>B</kbd> 前後 · <kbd>Y</kbd>／<kbd>U</kbd> w 小／大 · <kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>K</kbd> 閃';
  }

  // ---------- HUD（每幀；只改有變的） ----------
  const setP = (el, v) => { const s = String(U.clamp(v, 0, 1).toFixed(4)); if (el._p !== s) { el._p = s; el.style.setProperty('--p', s); } };
  const setT = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } };
  function hud() {
    const p = game.p; if (!p || game.state === 'start') return;
    setP($('hp-fill'), p.hp / p.hpMax); setT($('hp-num'), Math.ceil(p.hp) + '／' + p.hpMax);
    $('ink-bar').classList.toggle('hidden', game.dim <= 1);
    $('bars').classList.toggle('hidden', game.dim === 0);
    setP($('ink-fill'), p.ink / p.inkMax); setP($('jade-fill'), p.jade / p.inkMax);
    setT($('ink-num'), Math.floor(p.ink) + '／' + p.inkMax + (p.jade > 0 ? ' 玉' + Math.ceil(p.jade) : ''));
    setP($('wei-fill'), p.wei / 100);
    const ready = game.state === 'ascend';
    $('wei-bar').classList.toggle('full', ready);
    setT($('wei-num'), ready ? '可升維' : Math.floor(p.wei) + '%');
    // 狀態
    let waves = 0, wave = 0, foes = 0;
    if (game.dim === 1 && game.line) { waves = game.line.waves.length; wave = game.line.wave; foes = game.foes.length; }
    else if (game.dim === 2 && game.run) { waves = R.PAGES[game.run.page].waves.length; wave = game.wave; foes = game.hostiles().length; }
    else if (game.dim >= 3 && game.space) { waves = game.space.def.waves.length; wave = game.space.wave; foes = game.foes.filter(e => e.live && e.kind !== 'shield').length; }
    // 三維：「眼觀六路」的進度——六個方向各走滿幾格（交手時才算）
    const six = game.dim === 3 && game.run.six && !Game.hasAch('眼觀六路') ? game.run.six.filter(v => v >= R.SIX.each).length : -1;
    const sig = game.run.loop + '|' + game.dim + '|' + game.run.page + '|' + wave + '|' + foes + '|' + game.run.diff + '|' + (game.pro ? game.pro.i : '') + '|' + six;
    if (ui.statSig !== sig) {
      ui.statSig = sig;
      const dots = Array.from({ length: waves }, (_, i) => '<i' + (i <= wave ? ' class="on"' : '') + '>●</i>').join('');
      const lv = levelName(game.dim, game.run.page), here = '卷' + cn(game.run.loop + 1) + ' · ' + R.DIMS[game.dim].chapter + ' · ' + (lv || R.DIMS[game.dim].name + ' · ' + R.DIMS[game.dim].place);
      $('status').innerHTML = '<b>' + here + '</b><br>' + (game.dim === 0 ? '<span class="dim">' + (game.pro && game.pro.i < PROLOGUE.STEPS.length ? '第 ' + (game.pro.i + 1) + '／' + PROLOGUE.STEPS.length + ' 步' : '序章寫完') + '</span>' : '<span class="waves">陣 ' + dots + '</span> · 敵 ' + foes + ' · ' + R.DIFF[game.run.diff].name + ' ' + R.diffIndex(game.run.diff) + (six >= 0 ? '<br><span class="dim small" title="上下左右前後六個方向，各在交手時走滿 ' + R.SIX.each + ' 格">眼觀六路 ' + six + '／6</span>' : ''));
    }
    const b = game.boss;
    show('bossbar', !!b);
    if (b) { setP($('boss-fill'), b.hp / b.hpMax); $('bossbar').querySelector('b').textContent = b.shields && b.shields.length ? '塗 · 盾 ' + b.shields.length : '塗'; }
    const bt = Math.round(render.oy + 8) + 'px', tt = Math.round(render.oy + (b ? 44 : 10)) + 'px';
    if ($('bossbar').style.top !== bt) $('bossbar').style.top = bt;
    if ($('toasts').style.top !== tt) $('toasts').style.top = tt;
    if (game.pro && $('prologue').classList.contains('hidden') === false && window.innerWidth >= 1100) { const pt = Math.round(render.sy(5.4)) + 'px'; if ($('prologue').style.top !== pt) $('prologue').style.top = pt; }
    if (game.tutor && window.innerWidth >= 1100) { const ct = Math.round(render.sy(R.LINE.y) + 1.1 * render.T) + 'px'; if ($('coach').style.top !== ct) $('coach').style.top = ct; }
    const gb = $('gapbar'); if (gb) setP(gb, game.dim <= 1 ? 0 : game.bufT / (P.gap + 0.15 * game.boon('心正')));
    syncStrokebar();
    renderCopybook();
    renderBrush();
  }

  // ---------- 按鍵 ----------
  const NO_REPEAT = /^(KeyJ|Digit[0-9]|Numpad[0-9]|KeyK|ShiftLeft|ShiftRight)$/;
  window.addEventListener('keydown', (e) => {
    const c = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].indexOf(c) >= 0) e.preventDefault();
    if (e.target && e.target.tagName === 'INPUT') return;
    SFX.init();
    if (!$('start').classList.contains('hidden')) {
      if (c === 'Enter') begin(!!Game.savedRun());
      else if (c === 'KeyH') { renderHelp(); openPanel('help'); } else if (c === 'Escape') closePanel();
      return;
    }
    if (ui.panel === 'dimcard') { if (c === 'Enter' || c === 'Space' || c === 'Escape') closePanel(); return; }
    if (game.tutor && !ui.panel && !ui.pauseOpen && c === 'Enter') { TUTOR.advance(game); return; }
    if (game.state === 'reward' && !ui.panel) { if (/^Digit[1-3]$/.test(c)) game.choose(+c.slice(-1) - 1); else if (c === 'Tab') { renderBook(); openPanel('book'); } return; }
    if (game.state === 'dead') { if (c === 'Enter' && !$('dead').classList.contains('hidden')) begin(false, { prologue: false, tutorial: false }); return; }
    if (game.state === 'win') { if (c === 'Enter' && !$('win').classList.contains('hidden')) { show('win', false); game.nextLoop(); } return; }
    if (c === 'Escape') { if (ui.panel) closePanel(); else setPause(!ui.pauseOpen); return; }
    if (c === 'KeyP') { if (!ui.panel) setPause(!ui.pauseOpen); return; }
    if (c === 'KeyH') { if (ui.panel === 'help') closePanel(); else { renderHelp(); openPanel('help'); } return; }
    if (c === 'Tab') { if (ui.panel === 'book') closePanel(); else { renderBook(); openPanel('book'); } return; }
    if (c === 'KeyN') { toast(SFX.toggle() ? '靜音' : '有聲', 'dim'); return; }
    if (ui.panel || ui.pauseOpen) return;
    if (e.repeat && NO_REPEAT.test(c)) return;   // 按住不放不連寫：一筆一按
    game.keyDown(c);
  });
  window.addEventListener('keyup', (e) => game.keyUp(e.code));
  window.addEventListener('blur', () => { game.keys.clear(); if (game.state === 'play' && !ui.panel) setPause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'play' && !ui.panel) setPause(true); });
  const cv = $('world');
  cv.addEventListener('pointerdown', (e) => { SFX.init(); game.dragStart(e.clientX, e.clientY); });
  window.addEventListener('pointermove', (e) => game.dragMove(e.clientX, e.clientY));
  window.addEventListener('pointerup', (e) => game.dragEnd(e.clientX, e.clientY));
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- 按鈕 ----------
  $('btn-new').addEventListener('click', () => begin(false));
  $('btn-cont').addEventListener('click', () => begin(true));
  $('cont-card').addEventListener('click', () => begin(true));
  $('btn-pro').addEventListener('click', () => begin(false, { prologue: true }));
  $('btn-4d').addEventListener('click', () => begin(false, { prologue: false, dim: 4 }));
  $('pro-skip').addEventListener('click', () => PROLOGUE.skip(game));
  $('pro-next').addEventListener('click', () => PROLOGUE.advance(game));
  $('btn-help').addEventListener('click', () => { renderHelp(); openPanel('help'); });
  $('help-close').addEventListener('click', closePanel);
  $('book-close').addEventListener('click', closePanel);
  $('dimcard-go').addEventListener('click', closePanel);
  $('btn-book').addEventListener('click', () => { renderBook(); openPanel('book'); });
  $('btn-pause').addEventListener('click', () => setPause(true));
  $('pause-resume').addEventListener('click', () => setPause(false));
  $('pause-help').addEventListener('click', () => { renderHelp(); openPanel('help'); });
  $('pause-home').addEventListener('click', goHome);
  $('dead-again').addEventListener('click', () => begin(false, { prologue: false, tutorial: false }));
  $('dead-home').addEventListener('click', goHome);
  $('win-next').addEventListener('click', () => { show('win', false); game.nextLoop(); });
  $('win-home').addEventListener('click', goHome);
  $('coach-next').addEventListener('click', () => TUTOR.advance(game));
  $('coach-skip').addEventListener('click', () => TUTOR.skip(game));
  $('ascend-go').addEventListener('click', () => game.ascendGo());
  document.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => { game.diff = b.dataset.diff; renderStart(); }));

  // ---------- 主迴圈 ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    game.update(dt);
    render.draw(game);
    hud();
    requestAnimationFrame(frame);
  }
  renderStart();
  buildStrokebar();
  if (params.get('diff') && R.DIFF[params.get('diff')]) game.diff = params.get('diff');
  if (params.get('autostart') === '1') begin(false, { prologue: params.get('pro') === '1', tutorial: params.get('tut') === '1' });
  requestAnimationFrame(frame);

  window.ZHAN = { game, render, R, ui: { openPanel, closePanel, setPause, goHome, begin, renderBook, toast, cn, where, strokeSvg, levelName } };
})();
