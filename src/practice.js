// practice.js —— 習字模式（v0.8，使用者要的「除了遊戲模式，主頁多一個習字模式」）：不打仗、不扣血，只寫字。
// 挑一個字，照筆順按 1–0，米字格裡一筆一筆寫出來（跟序章試寫同一套：寫錯停在那一筆，亮著的鍵才是）。寫過幾次記在 xieyi.zhan.copy。
(function () {
  const KEY = 'xieyi.zhan.copy';
  const S = { ch: null, k: 0, ok: false, wrong: null, count: null };
  function load() { if (S.count) return S.count; try { S.count = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { S.count = {}; } return S.count; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S.count)); } catch (e) { /* 存不了就算了 */ } }
  // 字表：照筆數分組（一筆到五筆），同筆數照字典的順序；← → 換字照這個順序走
  function groups() {
    const g = {};
    for (const ch of R.WRITABLE) { const n = R.SEQ[ch].length; (g[n] = g[n] || []).push(ch); }
    return Object.keys(g).map(Number).sort((a, b) => a - b).map(n => ({ n, chars: g[n] }));
  }
  const ORDER = groups().reduce((a, g) => a.concat(g.chars), []);

  const PRACTICE = {
    KEY, ORDER, groups,
    count(ch) { return load()[ch] || 0; },
    all() { const c = load(); return ORDER.every(ch => c[ch] > 0); },   // 臨池學書：字庫每個字都寫過
    total() { const c = load(); return R.WRITABLE.filter(ch => c[ch] > 0).length; },
    open(ch) { if (ch) PRACTICE.pick(ch); else if (!S.ch) PRACTICE.pick(ORDER[0]); },   // 再開面板接著上次寫到的那一筆
    pick(ch) { if (!R.SEQ[ch]) return; S.ch = ch; S.k = 0; S.ok = false; S.wrong = null; },
    again() { PRACTICE.pick(S.ch); },
    step(dir) { const i = ORDER.indexOf(S.ch); PRACTICE.pick(ORDER[(i + dir + ORDER.length) % ORDER.length]); },
    view() { return S.ch ? { ch: S.ch, k: S.k, ok: S.ok, wrong: S.wrong, seq: R.SEQ[S.ch], count: PRACTICE.count(S.ch) } : null; },
    // 寫一筆：對了往下走，寫完記一次；錯了停在這一筆
    stroke(code) {
      if (!S.ch || !R.STROKES[code]) return null;
      if (S.ok) return 'done';
      const seq = R.SEQ[S.ch];
      if (code !== seq[S.k]) { S.wrong = code; SFX.fizzle(); return 'wrong'; }
      S.k++; S.wrong = null; SFX.stroke(code);
      if (S.k < seq.length) return 'ok';
      S.ok = true; load(); S.count[S.ch] = (S.count[S.ch] || 0) + 1; save(); SFX.zheng();
      return 'done';
    },
    reset() { S.count = {}; save(); },
  };
  window.PRACTICE = PRACTICE;
})();
