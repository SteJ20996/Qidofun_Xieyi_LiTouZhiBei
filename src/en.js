// en.js —— 英文版（v0.5）：介面、說明、筆畫與字義的英文，給不讀中文的人。玩家寫的字與筆順完全不變，只有「說明」換成英文。
// 選了英文時 <html> 加 lang-en：標了 data-en 的元素換成它的英文（原文記在 data-zh），.zh-only／.en-only 由 CSS 切換；
// 程式裡的字用 EN.tr(繁體, 英文)；遊戲送出的提示（toast）與畫面上飄的一兩個字，集中在這裡的對照表翻（EN.msg、EN.word）。
// 選擇存在系列共用的 xieyi.lang，值是 'en'。i18n.js（與《山海有形》同一份）只認 'hans'，其餘一律當繁體，所以它不必改；
// 繁簡切換仍歸它管：按「繁體」「简体」時這裡先退出英文，再由 i18n.js 轉字。
(function () {
  'use strict';
  const KEY = 'xieyi.lang';
  let saved = null; try { saved = localStorage.getItem(KEY); } catch (e) { /* ignore */ }

  const R = () => window.R;
  // 一個字在英文裡怎麼說：字本身＋拼音與字義
  const chEn = (ch) => { const m = R().MEAN && R().MEAN[ch]; return m ? ch + ' (' + m[0] + ', ' + m[1] + ')' : ch; };
  const strokeEn = (name) => { const S = R().STROKES; for (const k in S) if (S[k].name === name) return S[k].en + ' (key ' + S[k].key + ')'; return name; };
  const seqEn = (ch) => { const s = R().SEQ[ch] || ''; return s.split('').map(c => R().STROKES[c].key).join(' ') + ' (' + s.split('').map(c => R().STROKES[c].en).join(', ') + ')'; };

  // 遊戲送出的提示：照中文的句型對到英文（改了中文的提示，記得來這裡改；smoke 測試會抓沒對到的）
  const MSG = [
    [/^一維只有五筆：(.+)要升維後才開$/, (m) => 'The Line has only five strokes: ' + strokeEn(m[1]) + ' opens after you ascend'],
    [/^不成字$/, () => 'Not a character'],
    [/^正字 · (.+)$/, (m) => 'Corrected · ' + chEn(m[1])],
    [/^墨不足，「(.+)」寫不成$/, (m) => 'Not enough ink for ' + chEn(m[1])],
    [/^「(.+)」用盡了，等它回來$/, (m) => chEn(m[1]) + ' is used up: wait for it to come back'],
    [/^被壓成一張紙$/, () => 'Flattened into a sheet of paper'],
    [/^(.) · 近處無敵$/, (m) => m[1] + ' · no enemy nearby'],
    [/^(.) · 敵慢了$/, (m) => m[1] + ' · enemies slowed'],
    [/^文 · (.+) 替你打$/, (m) => '文 · ' + m[1] + ' fights for you'],
    [/^(.) · 抹掉 (\d+) 處墨$/, (m) => m[1] + ' · wiped ' + m[2] + ' ink'],
    [/^塗要降維了：找那道缺口$/, () => '塗 is about to sweep: find the gap'],
    [/^塗急了：橫豎都會掃$/, () => '塗 is desperate: it sweeps both ways'],
    [/^合 · (.+)$/, (m) => 'Strokes merged into ' + chEn(m[1])],
    [/^筆滯$/, () => 'Brush stalled'],
    [/^錯筆：「(.+)」是 .+$/, (m) => 'Wrong stroke: ' + m[1] + ' is ' + seqEn(m[1])],
    [/^塗來了：字盾散在不同的 w 上，看影子寫掉它們$/, () => '塗 is here: its shields are spread across w. Read the ghosts and write them'],
    [/^塗來了：先寫掉它的四面字盾$/, () => '塗 is here: write away its four shields first'],
    [/^塗又長出一個字盾$/, () => '塗 grew another shield'],
    [/^降維：一整個立體沿 w 壓過來，躲進金色的方盒子$/, () => 'A sweep along w: get inside the gold box'],
    [/^降維：一整張紙壓過來，躲進那個洞$/, () => 'A sheet sweeps in: get through the hole'],
    [/^風向變了$/, () => 'The wind changed'],
    [/^字盾全破：塗露出來了，用筆打它，傷加倍$/, () => 'Shields broken: 塗 is exposed, strike it for double damage'],
  ];
  // 畫面上飄的一兩個字
  const WORDS = { '正': 'fixed', '斷': 'break', '歸': 'gone', '暈': 'stun', '合': 'merge', '散': 'scatter', '撞': 'hit', '過': 'safe', '滯': 'stall', '懼': 'fear', '倍': 'x2' };

  const EN = {
    on: saved === 'en', ready: false, listeners: [],
    tr(zh, en) { return this.on ? en : zh; },
    chEn, seqEn,
    msg(s) { if (!this.on || typeof s !== 'string') return s; for (const [re, f] of MSG) { const m = s.match(re); if (m) return f(m); } return s; },
    known(s) { return MSG.some(([re]) => re.test(s)); },
    word(s) { if (!this.on || typeof s !== 'string') return s; if (WORDS[s]) return WORDS[s]; const m = s.match(/^墨 \+(\d+)$/); return m ? 'ink +' + m[1] : s; },
    set(on) {
      on = !!on;
      if (on && window.I18N && I18N.hans) I18N.set('hant');   // 先轉回繁體，記下的原文才是繁體
      try { if (on) localStorage.setItem(KEY, 'en'); else if (localStorage.getItem(KEY) === 'en') localStorage.setItem(KEY, 'hant'); } catch (e) { /* ignore */ }
      if (on === this.on && this.ready) { this.sync(); return; }
      this.on = on; this.apply();
    },
    toggle() { this.set(!this.on); },
    apply() {
      this.ready = true;
      const html = document.documentElement;
      html.classList.toggle('lang-en', this.on);
      html.lang = this.on ? 'en' : window.I18N && I18N.hans ? 'zh-CN' : 'zh-TW';
      document.querySelectorAll('[data-en]').forEach(el => {
        if (this.on) { if (el.dataset.zh === undefined) el.dataset.zh = el.innerHTML; el.innerHTML = el.dataset.en; }
        else if (el.dataset.zh !== undefined) el.innerHTML = el.dataset.zh;
      });
      document.querySelectorAll('[data-en-title]').forEach(el => {
        if (this.on) { if (el.dataset.zhTitle === undefined) el.dataset.zhTitle = el.title; el.title = el.dataset.enTitle; }
        else if (el.dataset.zhTitle !== undefined) el.title = el.dataset.zhTitle;
      });
      this.sync();
      for (const f of this.listeners) { try { f(this.on); } catch (e) { console.error(e); } }
    },
    // 選項的樣子：英文時三顆鈕只亮 English；暫停面板的那顆寫要切去的那一種
    sync() {
      document.querySelectorAll('[data-enlang]').forEach(b => b.classList.toggle('on', this.on));
      if (this.on) document.querySelectorAll('[data-lang]').forEach(b => b.classList.remove('on'));
      const p = document.getElementById('pause-en'); if (p) p.textContent = this.on ? '中文' : 'English';
    },
    onChange(f) { this.listeners.push(f); },
  };
  window.EN = EN;

  // en.js 比 i18n.js 先載入，所以這個監聽先跑：按繁體／简体（或暫停面板的繁簡鈕）時先退出英文，i18n.js 接著轉字
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-lang], [data-enlang], #pause-lang, #pause-en'); if (!b) return;
    if (b.hasAttribute('data-enlang')) EN.set(true);
    else if (b.id === 'pause-en') EN.toggle();
    else EN.set(false);
  });
  // 靜態的字等所有程式載完再換（ui.js 先用 EN.on 畫好動態的部分，換完再請它重畫一次）
  const init = () => { if (EN.on) EN.apply(); else { EN.ready = true; EN.sync(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
})();
