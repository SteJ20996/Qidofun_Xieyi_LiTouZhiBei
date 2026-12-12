// motion.js —— 畫面動態：全開／少動（v0.13.24，跟「更生動」那一版一起加的設定；照 WCAG 2.3.3 與 Xbox 無障礙準則 XAG 117）
// 沒選過就跟系統的「減少動態」（prefers-reduced-motion）；暫停面板選過就照選的，記在 xieyi.zhan.motion（'full'／'less'，沒選過不存）。
// 程式裡問「要不要少動」一律經 MOTION.less()。樣式表照舊寫 @media (prefers-reduced-motion: reduce|no-preference)，選過時這裡把那幾條
// 媒體查詢改成一定成立（all）或一定不成立（not all），所以樣式表不必另寫一份。
// rot.js 直拿轉橫時會把媒體查詢的寬高對調（同一條可能兩邊都改，例如「寬 720 以下或少動就不跑主頁示範」）：這裡記下每一條沒轉、沒改過的原文，
// 照設定換、再照 ROT 轉著沒有對調；rot.js 轉過去、轉回來都會送 resize，這裡跟著重套一次。
(function () {
  'use strict';
  const KEY = 'xieyi.zhan.motion';
  const mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const sys = () => !!(mq && mq.matches);
  const read = () => { try { const v = localStorage.getItem(KEY); return v === 'full' || v === 'less' ? v : ''; } catch (e) { return ''; } };
  const RX = /\(\s*prefers-reduced-motion\s*:\s*(reduce|no-preference)\s*\)/gi;
  const root = document.documentElement;
  let pref = read(), rules = null, seen = 0;
  const subs = [];

  // 樣式表裡寫到 prefers-reduced-motion 的媒體規則；BASE 記每一條沒轉、沒改過的原文（rotMedia 對調兩次就回到原樣）。
  // 之後才加進來的樣式表再收一次：收過的照舊用記下的原文（它現在的字可能已經被這裡改成 all 了）
  const BASE = new WeakMap();
  function walk(list, out, rot) {
    for (const r of list) {
      if (r.media && r.cssRules) {
        if (!BASE.has(r)) { const t = r.media.mediaText; if (/prefers-reduced-motion/i.test(t)) BASE.set(r, rot ? ROT.rotMedia(t) : t); }
        if (BASE.has(r)) out.push(r);
      }
      if (r.cssRules) walk(r.cssRules, out, rot);
    }
  }
  function collect() {
    const out = [], rot = !!(window.ROT && ROT.on() && ROT.rotMedia);
    for (const sh of document.styleSheets) { let rs = null; try { rs = sh.cssRules; } catch (e) { rs = null; } if (rs) walk(rs, out, rot); }   // 別處載來的（字型）讀不到，也不必改
    rules = out; seen = document.styleSheets.length;
  }
  function apply() {
    if (!rules || document.styleSheets.length !== seen) collect();
    const rot = !!(window.ROT && ROT.on() && ROT.rotMedia);
    for (const r of rules) {
      let t = BASE.get(r);
      if (pref) t = t.replace(RX, (m, k) => ((k.toLowerCase() === 'reduce') === (pref === 'less') ? 'all' : 'not all'));
      if (rot) t = ROT.rotMedia(t);
      if (r.media.mediaText !== t) { try { r.media.mediaText = t; } catch (e) { /* 改不了就照系統 */ } }
    }
    root.classList.toggle('less-motion', M.less());
  }
  function fire() { for (const f of subs) { try { f(M.less()); } catch (e) { console.error(e); } } }

  const M = {
    KEY,
    less: () => pref === 'less' || (pref !== 'full' && sys()),
    pref: () => pref,   // ''：沒選過，跟系統
    sys,
    set(v) {
      v = v === 'full' || v === 'less' ? v : '';
      try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* 存不了照樣換，只是下次不記得 */ }
      const was = M.less(); pref = v; apply(); if (M.less() !== was) fire();
    },
    onChange(f) { subs.push(f); },
    apply,
  };
  window.MOTION = M;
  apply();
  // 系統設定變了（沒選過時跟著變）；rot.js 轉過去轉回來會送 resize
  if (mq) { const f = () => { apply(); if (!pref) fire(); }; if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f); }
  window.addEventListener('resize', apply);
  // 別的分頁改了設定
  window.addEventListener('storage', (e) => { if (e.key !== KEY) return; const was = M.less(); pref = read(); apply(); if (M.less() !== was) fire(); });
})();
