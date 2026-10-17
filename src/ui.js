// ui.js —— 開機、主迴圈、按鍵與滑鼠、HUD（命墨維、狀態、筆跡欄、字帖列）、各個面板
(function () {
  'use strict';
  const U = window.U, R = window.R, P = R.P;
  const $ = (id) => document.getElementById(id);
  const NUM = '〇一二三四五六七八九';
  // 1–99 的中文數字（卷一、第十二頁）
  function cn(n) {
    if (n < 10) return NUM[n];
    if (n < 20) return '十' + (n % 10 ? NUM[n % 10] : '');
    return NUM[Math.floor(n / 10)] + '十' + (n % 10 ? NUM[n % 10] : '');
  }
  const pageTitle = (loop, page) => '卷' + cn(loop + 1) + ' · 第' + cn(page + 1) + '頁 · ' + R.PAGES[page].name;
  const seqHtml = (seq, k) => seq.split('').map((c, i) => '<i' + (i < k ? ' class="on"' : '') + '>' + R.STROKES[c].ch + '</i>').join('');

  const params = new URLSearchParams(location.search);
  const game = new Game();
  const render = new Renderer($('world'));
  const ui = { panel: null, lastSig: '', bufSig: '', toastN: 0 };

  // ---------- 面板 ----------
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  function syncPause() { game.paused = game.state === 'play' && (!!ui.panel || ui.pauseOpen); if (game.paused) game.keys.clear(); }
  function openPanel(id) { if (ui.panel) show(ui.panel, false); ui.panel = id; show(id, true); syncPause(); }
  function closePanel() { if (ui.panel) show(ui.panel, false); ui.panel = null; syncPause(); }
  function setPause(on) { ui.pauseOpen = on && game.state === 'play'; show('pause', ui.pauseOpen); syncPause(); }

  function renderStart() {
    const s = Game.savedRun();
    show('cont-card', !!s); show('btn-cont', !!s);
    if (s) $('cont-body').textContent = pageTitle(s.loop, s.page) + (s.reward ? '（待識字）' : '') + ' · ' + R.DIFF[s.diff].name + ' · 識字 ' + s.learned.length + ' · 命 ' + Math.round(s.hp) + ' · 斃敵 ' + s.kills;
    const b = Game.best();
    $('best').textContent = b.pages ? '最遠寫到第 ' + b.pages + ' 頁' + (b.wins ? ' · 卷終 ' + b.wins + ' 次' : '') : '';
    document.querySelectorAll('[data-diff]').forEach(x => x.classList.toggle('on', x.dataset.diff === game.diff));
    $('diff-desc').textContent = R.DIFF[game.diff].desc;
  }
  function goHome() {
    setPause(false); closePanel();
    if (game.state === 'play') game.saveRun();
    game.state = 'start'; show('hud', false); show('dead', false); show('win', false); show('reward', false); show('start', true);
    renderStart();
  }
  function begin(cont) {
    SFX.init();
    show('start', false); show('dead', false); show('win', false); show('hud', true);
    if (cont) { if (!game.continueRun()) game.newRun(); } else game.newRun(game.diff);
    if (params.get('learn') === 'all') { game.run.learned = Object.keys(R.CHARS); }
    const pg = parseInt(params.get('page'), 10);
    if (!cont && pg > 0 && pg < R.PAGES.length) game.startPage(pg);
    ui.bufSig = ''; renderCopybook(); renderBrush();
  }

  // ---------- 事件 ----------
  game.on('page', (info) => {
    if (info.wave === 0 && game.wave < 0) {
      $('banner-title').textContent = pageTitle(info.loop, info.page);
      $('banner-lore').textContent = info.lore;
      const b = $('banner'); b.classList.add('hidden'); void b.offsetWidth; b.classList.remove('hidden');
      clearTimeout(ui.bannerT); ui.bannerT = setTimeout(() => b.classList.add('hidden'), 1700);
    }
    show('reward', false);
    ui.lastSig = ''; renderCopybook();
  });
  game.on('toast', (o) => toast(o.s, o.k));
  game.on('buf', () => renderBrush());
  game.on('cast', (ch) => { toast('成字 · ' + ch, 'gold'); renderBrush(); });
  game.on('reward', (offers) => renderReward(offers));
  game.on('dead', (s) => {
    $('dead-text').textContent = '「人」散成一撇一捺，落在紙上。寫到' + pageTitle(s.loop, s.page) + '（' + s.diff + '），斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，識字 ' + s.learned + ' 個，歷時 ' + s.time + ' 息。';
    setTimeout(() => { if (game.state === 'dead') show('dead', true); }, 900);
  });
  game.on('win', (s) => {
    $('win-text').textContent = '塗散了，紙上的筆畫與墨點跟著化開。卷' + cn(s.loop + 1) + '寫完（' + s.diff + '）：斃敵 ' + s.kills + '，成字 ' + s.casts + ' 回，識字 ' + s.learned + ' 個，歷時 ' + s.time + ' 息。';
    setTimeout(() => { if (game.state === 'win') show('win', true); }, 1200);
  });

  function toast(s, k) {
    const box = $('toasts'), d = document.createElement('div');
    d.className = 'toast' + (k ? ' ' + k : ''); d.textContent = s; box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => d.remove(), 1800);
  }

  // 筆跡欄：寫了的筆，加一條紅線倒數提筆
  function renderBrush() {
    const sig = game.buf.join('');
    if (sig === ui.bufSig && $('brush').children.length) return;
    ui.bufSig = sig;
    const box = $('brush'); box.innerHTML = '';
    if (!game.buf.length) { const e = document.createElement('div'); e.className = 'sk empty'; e.textContent = '筆'; box.appendChild(e); }
    for (const c of game.buf) { const e = document.createElement('div'); e.className = 'sk'; e.textContent = R.STROKES[c].ch; e.title = R.STROKES[c].name; box.appendChild(e); }
    const gb = document.createElement('div'); gb.className = 'gapbar'; gb.id = 'gapbar'; box.appendChild(gb);
    renderCopybook();
  }
  // 字帖列：已識的字，照目前的筆跡亮起寫對的筆；墨不夠的字淡下去
  function renderCopybook() {
    if (!game.run) return;
    const cands = game.candidates(), ink = game.p ? game.p.ink : 0, xin = game.boon('心正');
    const sig = cands.map(c => c.ch + c.k).join('') + '|' + cands.map(c => (ink >= R.cost(c.seq, xin) ? 1 : 0)).join('');
    if (sig === ui.lastSig) return;
    ui.lastSig = sig;
    const box = $('copybook'); box.innerHTML = '';
    for (const c of cands) {
      const e = document.createElement('div');
      e.className = 'cb' + (c.k > 0 && c.k < c.seq.length ? ' live' : '') + (c.k === c.seq.length ? ' done' : '') + (ink < R.cost(c.seq, xin) && game.p.ascT <= 0 ? ' poor' : '');
      e.innerHTML = '<span class="c">' + c.ch + '</span><span class="s">' + seqHtml(c.seq, c.k) + '</span>';
      e.title = R.CHARS[c.ch].desc + '（耗墨 ' + R.cost(c.seq, xin) + '）';
      box.appendChild(e);
    }
  }
  function renderReward(offers) {
    show('reward', true);
    $('reward-title').textContent = pageTitle(game.run.loop, game.run.page) + ' · 寫完';
    const box = $('reward-cards'); box.innerHTML = '';
    offers.forEach((o, i) => {
      const d = document.createElement('div'); d.className = 'card';
      if (o.kind === 'char') {
        const c = R.CHARS[o.ch];
        d.innerHTML = '<span class="kind">識字</span><kbd class="key">' + (i + 1) + '</kbd><div class="big">' + o.ch + '</div><div class="seq">' + R.seqText(c.seq) + '</div><div class="seqn">' + R.seqNames(c.seq) + ' · ' + c.seq.length + ' 筆 · 耗墨 ' + R.cost(c.seq, game.boon('心正')) + '</div><div class="desc">' + c.desc + '</div>';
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
    const all = Object.keys(R.CHARS).sort((a, b) => (learned.has(b) - learned.has(a)) || R.CHARS[a].seq.length - R.CHARS[b].seq.length);
    for (const ch of all) {
      const c = R.CHARS[ch], known = learned.has(ch), d = document.createElement('div');
      d.className = 'bk' + (known ? '' : ' unknown');
      d.innerHTML = '<div class="c">' + ch + '</div><div class="s">' + R.seqText(c.seq) + '<small>' + R.seqNames(c.seq) + (known ? ' · 耗墨 ' + R.cost(c.seq, xin) : ' · 未識') + '</small></div><div class="d">' + c.desc + '</div>';
      box.appendChild(d);
    }
  }
  function renderHelp() {
    const ul = $('help-strokes'); if (ul.children.length) return;
    for (const k of R.STROKE_ORDER) {
      const s = R.STROKES[k], li = document.createElement('li');
      li.innerHTML = '<b>' + s.ch + '</b> ' + s.name + '（' + s.lore + '）：' + s.trait;
      ul.appendChild(li);
    }
  }

  // ---------- HUD（每幀；只改有變的） ----------
  const setP = (el, v) => { const s = String(U.clamp(v, 0, 1).toFixed(4)); if (el._p !== s) { el._p = s; el.style.setProperty('--p', s); } };
  const setT = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } };
  function hud() {
    const p = game.p; if (!p || game.state === 'start') return;
    setP($('hp-fill'), p.hp / p.hpMax); setT($('hp-num'), Math.ceil(p.hp) + '／' + p.hpMax);
    setP($('ink-fill'), p.ink / p.inkMax); setP($('jade-fill'), p.jade / p.inkMax);
    setT($('ink-num'), Math.floor(p.ink) + '／' + p.inkMax + (p.jade > 0 ? ' 玉' + Math.ceil(p.jade) : ''));
    setP($('wei-fill'), p.wei / P.weiMax);
    const full = p.wei >= P.weiMax && p.ascT <= 0;
    $('wei-bar').classList.toggle('full', full);
    setT($('wei-num'), p.ascT > 0 ? '立 ' + p.ascT.toFixed(1) : full ? '空白鍵 升維' : Math.floor(p.wei) + '%');
    const pg = R.PAGES[game.run.page], waves = pg.waves.map((_, i) => '<i' + (i <= game.wave ? ' class="on"' : '') + '>●</i>').join('');
    const sig = game.run.loop + '|' + game.run.page + '|' + game.wave + '|' + game.hostiles().length + '|' + game.run.diff;
    if (ui.statSig !== sig) { ui.statSig = sig; $('status').innerHTML = '<b>' + pageTitle(game.run.loop, game.run.page) + '</b><br><span class="waves">陣 ' + waves + '</span> · 敵 ' + game.hostiles().length + ' · ' + R.DIFF[game.run.diff].name; }
    show('bossbar', !!game.boss);
    if (game.boss) setP($('boss-fill'), game.boss.hp / game.boss.hpMax);
    // 塗的命條與提示都貼著紙的上緣（紙的位置隨視窗變）
    const bt = Math.round(render.oy + 8) + 'px', tt = Math.round(render.oy + (game.boss ? 44 : 10)) + 'px';
    if ($('bossbar').style.top !== bt) $('bossbar').style.top = bt;
    if ($('toasts').style.top !== tt) $('toasts').style.top = tt;
    const gb = $('gapbar'); if (gb) setP(gb, game.bufT / (P.gap + 0.15 * game.boon('心正')));
    renderCopybook();
  }

  // ---------- 按鍵 ----------
  const STROKE_KEYS = /^(KeyJ|Digit[1-5]|Numpad[1-5]|KeyK|ShiftLeft|ShiftRight|Space|KeyL)$/;
  window.addEventListener('keydown', (e) => {
    const c = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].indexOf(c) >= 0) e.preventDefault();
    if (e.target && e.target.tagName === 'INPUT') return;
    SFX.init();
    if (!$('start').classList.contains('hidden')) { if (c === 'Enter') begin(!!Game.savedRun()); else if (c === 'KeyH') { renderHelp(); openPanel('help'); } else if (c === 'Escape') closePanel(); return; }
    if (game.state === 'reward' && !ui.panel) { if (/^Digit[1-3]$/.test(c)) game.choose(+c.slice(-1) - 1); else if (c === 'KeyB' || c === 'Tab') { renderBook(); openPanel('book'); } return; }
    if (game.state === 'dead') { if (c === 'Enter' && !$('dead').classList.contains('hidden')) begin(false); return; }
    if (game.state === 'win') { if (c === 'Enter' && !$('win').classList.contains('hidden')) { show('win', false); game.nextLoop(); } return; }
    if (c === 'Escape') { if (ui.panel) closePanel(); else setPause(!ui.pauseOpen); return; }
    if (c === 'KeyP') { if (!ui.panel) setPause(!ui.pauseOpen); return; }
    if (c === 'KeyH') { if (ui.panel === 'help') closePanel(); else { renderHelp(); openPanel('help'); } return; }
    if (c === 'KeyB' || c === 'Tab') { if (ui.panel === 'book') closePanel(); else { renderBook(); openPanel('book'); } return; }
    if (c === 'KeyN') { toast(SFX.toggle() ? '靜音' : '有聲', 'dim'); return; }
    if (e.repeat && STROKE_KEYS.test(c)) return;   // 按住不放不連寫：一筆一按
    game.keyDown(c);
  });
  window.addEventListener('keyup', (e) => game.keyUp(e.code));
  window.addEventListener('blur', () => { game.keys.clear(); if (game.state === 'play' && !ui.panel) setPause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'play' && !ui.panel) setPause(true); });
  // 滑鼠／觸控板：在紙上拖一筆（左右鍵不分）
  const cv = $('world');
  cv.addEventListener('pointerdown', (e) => { SFX.init(); game.dragStart(e.clientX, e.clientY); });
  window.addEventListener('pointermove', (e) => game.dragMove(e.clientX, e.clientY));
  window.addEventListener('pointerup', (e) => game.dragEnd(e.clientX, e.clientY));
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- 按鈕 ----------
  $('btn-new').addEventListener('click', () => begin(false));
  $('btn-cont').addEventListener('click', () => begin(true));
  $('cont-card').addEventListener('click', () => begin(true));
  $('btn-help').addEventListener('click', () => { renderHelp(); openPanel('help'); });
  $('help-close').addEventListener('click', closePanel);
  $('book-close').addEventListener('click', closePanel);
  $('btn-book').addEventListener('click', () => { renderBook(); openPanel('book'); });
  $('btn-pause').addEventListener('click', () => setPause(true));
  $('pause-resume').addEventListener('click', () => setPause(false));
  $('pause-help').addEventListener('click', () => { renderHelp(); openPanel('help'); });
  $('pause-home').addEventListener('click', goHome);
  $('dead-again').addEventListener('click', () => begin(false));
  $('dead-home').addEventListener('click', goHome);
  $('win-next').addEventListener('click', () => { show('win', false); game.nextLoop(); });
  $('win-home').addEventListener('click', goHome);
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
  if (params.get('diff') && R.DIFF[params.get('diff')]) game.diff = params.get('diff');
  if (params.get('autostart') === '1') begin(false);
  requestAnimationFrame(frame);

  window.ZHAN = { game, render, R, ui: { openPanel, closePanel, setPause, goHome, begin, renderBook, toast, cn, pageTitle } };
})();
