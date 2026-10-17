// ui.js —— 開機、主迴圈、按鍵與滑鼠、HUD（命墨維、十筆列、狀態、筆跡欄、字列）、教程框、升維提示、各個面板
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
  const dimName = (d) => R.DIMS[d].name + ' · ' + R.DIMS[d].place;
  function where(loop, dim, page) {
    let s = '卷' + cn(loop + 1) + ' · ' + dimName(dim);
    if (dim === 2) s += ' · 第' + cn(page + 1) + '頁 · ' + R.PAGES[page].name;
    return s;
  }
  // 一筆的圖示（SVG）：照 R.STROKES 的筆形畫，不靠字型，筆畫字元缺字也不怕
  function strokeSvg(code) {
    const st = R.STROKES[code];
    if (st.dot) return '<svg class="sv" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.5 Q 16 8.5 17 15.5 Q 13.5 19 10.5 15 Q 9 11 8.5 6.5 Z" fill="currentColor"/></svg>';
    const pts = st.path.map(([a, b]) => (12 + a * 17).toFixed(1) + ',' + (12 + b * 17).toFixed(1)).join(' ');
    return '<svg class="sv" viewBox="0 0 24 24" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  // 一個字的筆順：每一筆一個圖示，底下是鍵號；寫對的前 k 筆亮紅
  function seqHtml(seq, k) {
    return '<span class="seq">' + seq.split('').map((c, i) => '<i class="' + (i < (k || 0) ? 'on' : '') + '" title="' + R.STROKES[c].key + '：' + R.STROKES[c].name + '">' + strokeSvg(c) + '<b>' + R.STROKES[c].key + '</b></i>').join('') + '</span>';
  }

  const params = new URLSearchParams(location.search);
  const game = new Game();
  const render = new Renderer($('world'));
  TUTOR.attach(game);
  const ui = { panel: null, pauseOpen: false, lastSig: '', bufSig: '', cardSeen: {}, statSig: '', barSig: '' };

  // ---------- 面板 ----------
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  function syncPause() { game.paused = (game.state === 'play' || game.state === 'ascend') && (!!ui.panel || ui.pauseOpen); if (game.paused) game.keys.clear(); }
  function openPanel(id) { if (ui.panel) show(ui.panel, false); ui.panel = id; show(id, true); syncPause(); }
  function closePanel() { if (ui.panel) show(ui.panel, false); ui.panel = null; syncPause(); }
  function setPause(on) { ui.pauseOpen = on && (game.state === 'play' || game.state === 'ascend'); show('pause', ui.pauseOpen); syncPause(); }

  function bestText(b) {
    if (!b.reach) return '';
    const loop = Math.floor(b.reach / 100), dim = Math.floor((b.reach % 100) / 10), page = b.reach % 10;
    return '最遠：' + where(loop, dim || 1, page) + (b.wins ? ' · 卷終 ' + b.wins + ' 次' : '');
  }
  function renderStart() {
    const s = Game.savedRun();
    show('cont-card', !!s); show('btn-cont', !!s);
    if (s) $('cont-body').textContent = where(s.loop, s.dim, s.page) + (s.reward ? '（待識字）' : '') + ' · ' + R.DIFF[s.diff].name + ' · 識字 ' + s.learned.length + ' · 命 ' + Math.round(s.hp) + ' · 斃敵 ' + s.kills;
    $('best').textContent = bestText(Game.best());
    document.querySelectorAll('[data-diff]').forEach(x => x.classList.toggle('on', x.dataset.diff === game.diff));
    $('diff-desc').textContent = R.DIFF[game.diff].desc;
  }
  function goHome() {
    setPause(false); closePanel();
    if (game.state === 'play') game.saveRun(game.dim === 2 ? {} : { page: 0 });
    game.state = 'start'; game.tutor = null;
    ['hud', 'dead', 'win', 'reward', 'dimcard'].forEach(id => show(id, false)); show('start', true);
    renderStart();
  }
  function begin(cont, tut) {
    SFX.init();
    ['start', 'dead', 'win', 'dimcard'].forEach(id => show(id, false)); show('hud', true);
    ui.cardSeen = {}; ui.panel = null;
    if (cont) { if (!game.continueRun()) game.newRun(game.diff); }
    else game.newRun(game.diff, tut === undefined ? undefined : { tutorial: tut });
    if (params.get('learn') === 'all') game.run.learned = Object.keys(R.CHARS);
    const dim = parseInt(params.get('dim'), 10), pg = parseInt(params.get('page'), 10);
    if (!cont && (dim === 2 || dim === 3)) { game.tutor = null; ui.cardSeen[dim] = params.get('card') !== '1'; game.enterDim(dim, { page: pg > 0 ? pg : 0 }); }
    else if (!cont && pg > 0) { game.tutor = null; game.enterDim(2, { page: pg }); }
    ui.bufSig = ''; ui.lastSig = ''; ui.barSig = ''; buildStrokebar(); renderBrush(); renderCopybook();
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
  // 鎖（一維只開 1–5）、下一筆提示（一維與教程）、剛寫的那一筆閃一下
  function syncStrokebar() {
    let next = null;
    if (game.tutor && game.tutor.wait && game.tutor.wait.indexOf('stroke:') === 0) next = game.tutor.wait.slice(7);
    else if (game.dim === 1 && game.line && game.line.target) next = game.line.target.seq[game.line.k] || null;
    const sig = game.dim + '|' + next + '|' + game.state;
    if (sig === ui.barSig) return; ui.barSig = sig;
    for (const b of $('strokebar').children) {
      const c = b.dataset.code;
      b.classList.toggle('lock', !game.strokeOpen(c));
      b.classList.toggle('next', c === next);
      b.title = '鍵 ' + R.STROKES[c].key + '：' + R.STROKES[c].name + '（' + R.STROKES[c].en + '）' + (game.strokeOpen(c) ? ' · ' + R.STROKES[c].trait : ' · 升維後開放');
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
  game.on('ascend', (o) => {
    $('ascend-title').textContent = dimName(o.from) + ' · 寫完了';
    $('ascend-sub').textContent = '升維 → ' + dimName(o.to) + (o.to === 2 ? '：十種筆畫全開' : '：紙立起來，走進紙裡');
    show('ascend', true);
  });
  game.on('shift', (sh) => {
    show('ascend', false);
    $('banner-title').textContent = '升維 · ' + dimName(sh.to);
    $('banner-lore').textContent = R.DIMS[sh.to].lore;
    const b = $('banner'); b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden');
    clearTimeout(ui.bannerT); ui.bannerT = setTimeout(() => b.classList.add('hidden'), 2400);
  });
  game.on('dim', (d) => {
    show('ascend', false); ui.barSig = ''; ui.lastSig = ''; ui.statSig = '';
    renderKeys(d);
    if (d >= 2 && !ui.cardSeen[d]) { ui.cardSeen[d] = true; showDimCard(d); }
  });
  game.on('dead', (s) => {
    $('dead-text').textContent = '「人」散成一撇一捺，落在紙上。寫到' + where(s.loop, s.dim, s.page) + '（' + s.diff + '），正字 ' + s.zheng + ' 個，斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，識字 ' + s.learned + ' 個，歷時 ' + s.time + ' 息。';
    setTimeout(() => { if (game.state === 'dead') show('dead', true); }, 900);
  });
  game.on('win', (s) => {
    $('win-text').textContent = '塗散了。一條線、一張紙、一個空間，都寫完了：卷' + cn(s.loop + 1) + '（' + s.diff + '）正字 ' + s.zheng + ' 個，斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，識字 ' + s.learned + ' 個，歷時 ' + s.time + ' 息。';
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
      $('dimcard-title').textContent = '線展開成一張紙';
      $('dimcard-body').innerHTML =
        '<p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>／方向鍵：上下左右都能走了。<span class="en" data-noconv>Move up, down, left and right.</span></p>' +
        '<p>十種筆畫全開，多了五種：' + ['T', 'G', 'Z', 'J', 'W'].map(c => '<span class="kc"><b>' + R.STROKES[c].key + '</b>' + strokeSvg(c) + '</span>' + R.STROKES[c].name).join('　') + '<span class="en" data-noconv>Keys 6–0 open five more strokes.</span></p>' +
        '<p>每一筆以你為中心擺開，打那條線（或那一折）上的敵。<span class="en" data-noconv>Each stroke strikes along its own shape, centered on you.</span></p>' +
        '<p>字要三筆起。你識得三個字，寫出來就是招（耗墨）：</p><div class="exrow">' + R.START_CHARS.map(c => ex(c)).join('') + '</div>' +
        '<p>錯字頭上有它的筆順：寫出它的字，它就正了（不耗墨）。<span class="en" data-noconv>Write the character shown on an enemy to correct it.</span></p>';
    } else {
      $('dimcard-kicker').textContent = '升維 · ' + dimName(3);
      $('dimcard-title').textContent = '紙立起來，你走進紙裡';
      $('dimcard-body').innerHTML =
        '<p>方向鍵（<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>）照舊<b>上下左右</b>；<kbd>空白</kbd>向前，<kbd>B</kbd>後退。<span class="en" data-noconv>Arrows/WASD: up, down, left, right. Space: forward. B: back.</span></p>' +
        '<p>筆只打<b>你這一張紙</b>（前後一格）上的敵：被紅圈圈著的就是。<span class="en" data-noconv>Strokes only hit enemies on your own sheet (circled in red).</span></p>' +
        '<p>遠處的敵身上是四、五筆的字：寫出來，字會飛過去正了它。<span class="en" data-noconv>Write a distant enemy’s character and it flies to correct it.</span></p><div class="exrow">' + ex('中') + ex('月') + ex('水') + '</div>' +
        '<p>右下角的俯視圖看得出誰在多深。塗有字盾：寫掉三個盾，它才露出來。它的降維是一整張紙壓過來，躲進那個金色的洞。</p>';
    }
    openPanel('dimcard');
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
    $('reward-title').textContent = where(game.run.loop, 2, game.run.page) + ' · 寫完';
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
    const g3 = sec('三維的字', 'The Space: enemy characters');
    const s3 = new Set([...R.SPACE.waves[0].chars, ...R.SPACE.waves[1].shootChars]);
    for (const ch of s3) item(g3, ch, R.seqNames(R.SEQ[ch]), '');
  }
  function renderHelp() {
    const box = $('help-strokes'); if (box.children.length) return;
    box.innerHTML = '<div class="strokegrid">' + R.STROKE_ORDER.map(c => { const s = R.STROKES[c]; return '<div class="st"><span class="kc big"><b>' + s.key + '</b>' + strokeSvg(c) + '</span><div><b>' + s.name + '</b> <small class="en" data-noconv>' + s.en + '</small><br><span class="small">' + s.trait + '</span><br><span class="dim small">' + s.lore + '</span></div></div>'; }).join('') + '</div>';
  }
  function renderKeys(d) {
    $('keys').innerHTML = d === 1 ? '<kbd>←</kbd><kbd>→</kbd> 轉向與走 · <kbd>1</kbd>–<kbd>5</kbd> 寫筆 · <kbd>K</kbd> 閃 · <kbd>Tab</kbd> 字帖 · <kbd>H</kbd> 筆陣圖'
      : d === 2 ? '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 走 · <kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>J</kbd>＋方向 前五筆 · <kbd>K</kbd> 閃 · <kbd>Tab</kbd> 字帖 · <kbd>H</kbd> 筆陣圖'
        : '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 上下左右 · <kbd>空白</kbd> 向前 · <kbd>B</kbd> 後退 · <kbd>1</kbd>–<kbd>0</kbd> 寫筆 · <kbd>K</kbd> 閃 · <kbd>Tab</kbd> 字帖';
  }

  // ---------- HUD（每幀；只改有變的） ----------
  const setP = (el, v) => { const s = String(U.clamp(v, 0, 1).toFixed(4)); if (el._p !== s) { el._p = s; el.style.setProperty('--p', s); } };
  const setT = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } };
  function hud() {
    const p = game.p; if (!p || game.state === 'start') return;
    setP($('hp-fill'), p.hp / p.hpMax); setT($('hp-num'), Math.ceil(p.hp) + '／' + p.hpMax);
    $('ink-bar').classList.toggle('hidden', game.dim === 1);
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
    else if (game.dim === 3 && game.space) { waves = R.SPACE.waves.length; wave = game.space.wave; foes = game.foes.filter(e => e.live && e.kind !== 'shield').length; }
    const sig = game.run.loop + '|' + game.dim + '|' + game.run.page + '|' + wave + '|' + foes + '|' + game.run.diff;
    if (ui.statSig !== sig) {
      ui.statSig = sig;
      const dots = Array.from({ length: waves }, (_, i) => '<i' + (i <= wave ? ' class="on"' : '') + '>●</i>').join('');
      $('status').innerHTML = '<b>' + where(game.run.loop, game.dim, game.run.page) + '</b><br><span class="waves">陣 ' + dots + '</span> · 敵 ' + foes + ' · ' + R.DIFF[game.run.diff].name;
    }
    const b = game.boss;
    show('bossbar', !!b);
    if (b) { setP($('boss-fill'), b.hp / b.hpMax); $('bossbar').querySelector('b').textContent = b.shields && b.shields.length ? '塗 · 盾 ' + b.shields.length : '塗'; }
    const bt = Math.round(render.oy + 8) + 'px', tt = Math.round(render.oy + (b ? 44 : 10)) + 'px';
    if ($('bossbar').style.top !== bt) $('bossbar').style.top = bt;
    if ($('toasts').style.top !== tt) $('toasts').style.top = tt;
    if (game.tutor && window.innerWidth >= 1100) { const ct = Math.round(render.sy(R.LINE.y) + 1.1 * render.T) + 'px'; if ($('coach').style.top !== ct) $('coach').style.top = ct; }
    const gb = $('gapbar'); if (gb) setP(gb, game.dim === 1 ? 0 : game.bufT / (P.gap + 0.15 * game.boon('心正')));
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
    if (game.state === 'dead') { if (c === 'Enter' && !$('dead').classList.contains('hidden')) begin(false, false); return; }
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
  $('btn-tut').addEventListener('click', () => begin(false, true));
  $('btn-help').addEventListener('click', () => { renderHelp(); openPanel('help'); });
  $('help-close').addEventListener('click', closePanel);
  $('book-close').addEventListener('click', closePanel);
  $('dimcard-go').addEventListener('click', closePanel);
  $('btn-book').addEventListener('click', () => { renderBook(); openPanel('book'); });
  $('btn-pause').addEventListener('click', () => setPause(true));
  $('pause-resume').addEventListener('click', () => setPause(false));
  $('pause-help').addEventListener('click', () => { renderHelp(); openPanel('help'); });
  $('pause-home').addEventListener('click', goHome);
  $('dead-again').addEventListener('click', () => begin(false, false));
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
  if (params.get('autostart') === '1') begin(false, params.get('tut') === '1');
  requestAnimationFrame(frame);

  window.ZHAN = { game, render, R, ui: { openPanel, closePanel, setPause, goHome, begin, renderBook, toast, cn, where, strokeSvg } };
})();
