// rot.js —— 手機直拿時整頁轉成橫的（v0.13.11，介面提案第 9 項；照《墨畫蒼生》v0.9.131 的 html.rot）
// v0.13.3 使用者定「這個遊戲也是默認橫屏，不考慮縱屏」，直拿時原本整面蓋上「把手機橫過來」；手機鎖了直向的話，轉過來畫面也不轉，
// 玩家只能停在那一面。這一版改成：觸控螢幕直拿時把整頁轉 90°（html.rot），畫面照舊是橫的，不管有沒有鎖直向，把手機橫過來就能玩。
// 轉的方向跟《墨畫蒼生》一樣：畫面的上緣在螢幕右邊（手機往左轉、右緣朝上拿）。
//
// 轉了以後螢幕與畫面的座標不一樣了，所有量位置、擺東西的地方都經這裡換算：
//   ROT.size()／W()／H() 畫面（轉過去以後）的寬高；ROT.pt(x, y) 螢幕上的點（手指的 clientX、clientY）→ 畫面上的點；
//   ROT.rect(el) 一個東西在畫面上的框（getBoundingClientRect 量的是螢幕上的，轉過去要換回來）。沒轉時三者照原樣。
// 樣式不必另寫一份：轉的那一刻把樣式表裡的媒體查詢寬高對調（螢幕的寬是畫面的高）、vw 與 vh 對調、瀏海與底下橫條的安全邊距照轉過的邊換
// （畫面的上緣是螢幕的右邊……），轉回來照原樣放回。之後新寫的樣式照平常寫就好。
// 網址帶 norot=1 不轉（測試直拿那一面用，跟《墨畫蒼生》同一個參數）；touch=1／0 跟 touch.js 一樣強制觸控開關。
(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  const forced = params.get('touch'), noRot = params.get('norot') === '1';
  const mq = window.matchMedia ? matchMedia('(hover: none) and (pointer: coarse)') : null;
  const root = document.documentElement;
  const touchy = () => forced === '1' || (forced !== '0' && !!(mq && mq.matches));
  const want = () => !noRot && touchy() && innerHeight > innerWidth;

  // ---- 樣式表的改寫：媒體查詢、vw／vh、安全邊距 ----
  const EDGE = { top: 'right', right: 'bottom', bottom: 'left', left: 'top' };   // 畫面的哪一邊 → 螢幕的哪一邊
  const rotVal = (v) => v.replace(/(\d)([dsl]?)v([wh])\b/g, (m, d, p, a) => d + p + 'v' + (a === 'w' ? 'h' : 'w'))
    .replace(/safe-area-inset-(top|right|bottom|left)/g, (m, e) => 'safe-area-inset-' + EDGE[e]);
  const rotMedia = (t) => t.replace(/\b(min-|max-)?(width|height)\b/g, (m, p, a) => (p || '') + (a === 'width' ? 'height' : 'width'))
    .replace(/\b(portrait|landscape)\b/g, (m) => m === 'portrait' ? 'landscape' : 'portrait');
  let saved = null;   // 轉著時改過的：[規則, 'm', 原本的媒體查詢] 或 [樣式, 屬性, 原本的值, 優先]
  function walk(rules, out) {
    for (const r of rules) {
      if (r.media && r.cssRules) { const t = r.media.mediaText, n = rotMedia(t); if (n !== t) { out.push([r, 'm', t]); r.media.mediaText = n; } }
      if (r.style) {
        const st = r.style;
        for (let i = 0; i < st.length; i++) {
          const p = st[i], v = st.getPropertyValue(p); if (!/v[wh]\b|safe-area-inset/.test(v)) continue;
          const n = rotVal(v); if (n === v) continue;
          const pr = st.getPropertyPriority(p); out.push([st, p, v, pr]); st.setProperty(p, n, pr);
        }
      }
      if (r.cssRules) walk(r.cssRules, out);
    }
  }
  function sheets(on) {
    if (on && !saved) {
      saved = [];
      for (const sh of document.styleSheets) { let rs = null; try { rs = sh.cssRules; } catch (e) { rs = null; } if (rs) walk(rs, saved); }   // 別處載來的（字型）讀不到，也不必改
    } else if (!on && saved) {
      for (let i = saved.length - 1; i >= 0; i--) { const s = saved[i]; if (s[1] === 'm') s[0].media.mediaText = s[2]; else s[0].setProperty(s[1], s[2], s[3]); }
      saved = null;
    }
  }

  const ROT = {
    on: () => root.classList.contains('rot'),
    W: () => ROT.on() ? innerHeight : innerWidth,
    H: () => ROT.on() ? innerWidth : innerHeight,
    size: () => [ROT.W(), ROT.H()],
    // 螢幕上的點 → 畫面上的點（畫面 (x, y) 在螢幕上是 (螢幕寬 − y, x)）
    pt(x, y) { return ROT.on() ? { x: y, y: innerWidth - x } : { x, y }; },
    // 一個東西在畫面上的框
    rect(el) {
      const b = el.getBoundingClientRect(); if (!ROT.on()) return b;
      const W = innerWidth, l = b.top, t = W - b.right;
      return { left: l, top: t, right: b.bottom, bottom: W - b.left, width: b.height, height: b.width, x: l, y: t };
    },
    // 看該不該轉；轉的狀態變了回 true（ui.js、touch.js 照這個重排；遊戲中轉成直的照 v0.13.3 先暫停）
    check() {
      const on = want(), was = ROT.on();
      if (on) { root.style.setProperty('--rw', innerHeight + 'px'); root.style.setProperty('--rh', innerWidth + 'px'); }
      if (on === was) return false;
      if (on) { sheets(true); root.classList.add('rot'); } else { root.classList.remove('rot'); sheets(false); root.style.removeProperty('--rw'); root.style.removeProperty('--rh'); }
      ROT.flips++;
      return true;
    },
    flips: 0, rotVal, rotMedia,
  };
  window.ROT = ROT;
  ROT.check();
  const f = () => { if (ROT.check()) window.dispatchEvent(new Event('resize')); };
  window.addEventListener('resize', f); window.addEventListener('orientationchange', f);
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f); }
})();
