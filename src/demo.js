// 試玩版與網址帶語言（v0.13.6；使用者：「單獨做一個試玩版，放到網頁上去……到二維第一關結束」）。
// 這個檔最先載入：en.js、i18n.js 一載入就讀 xieyi.lang，語言要在它們之前寫好。
// - 試玩：build-single.py --demo 在所有程式之前寫 window.ZHAN_DEMO = true；開發時網址 ?demo=1 也行。
//   試玩只到第二章的正面：序章、第一章（一維三段）、第二章正面，正面寫完不出三選一，換成「試玩到此」（game.js 的 demoEnd()）。
// - 網址 ?lang=hant／hans／en／ja／vi：從網站各語言的介紹頁連過來時，照那一頁的語言開。寫進 xieyi.lang（之後在遊戲裡換照樣記得），
//   寫完把這個參數從網址拿掉，重新整理才不會又蓋回去。
(function () {
  'use strict';
  let q = null; try { q = new URLSearchParams(location.search); } catch (e) { return; }
  if (q.get('demo') === '1') window.ZHAN_DEMO = true;
  const l = q.get('lang');
  if (!/^(hant|hans|en|ja|vi)$/.test(l || '')) return;
  try { localStorage.setItem('xieyi.lang', l); } catch (e) { /* 存不了：照預設的繁體 */ }
  try { q.delete('lang'); const s = q.toString(); history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) { /* 改不了網址也無妨 */ }
})();
