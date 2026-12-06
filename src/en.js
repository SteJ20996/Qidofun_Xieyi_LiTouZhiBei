// en.js —— 外語層：英文（v0.5）、日文（v0.7）與越南文（v0.12）。玩家寫的字與筆順完全不變，只有「說明」換語言。
// 選了外語時 <html> 加 lang-en／lang-ja／lang-vi：標了 data-en（日文 data-ja、越南文 data-vi；沒有就用英文）的元素換掉（原文記在 data-zh），
// .zh-only／.en-only／.ja-only／.vi-only 由 CSS 切換；程式裡的字用 EN.tr(繁體, 英文, 日文, 越南文)（沒給日文或越南文就用英文）；
// 遊戲送出的提示（toast）與畫面上飄的一兩個字，集中在這裡的對照表翻（EN.msg、EN.word）。
// 選擇存在系列共用的 xieyi.lang，值是 'en'、'ja' 或 'vi'。i18n.js（與《山海有形》同一份）只認 'hans'，其餘一律當繁體，所以它不必改；
// 繁簡切換仍歸它管：按「繁體」「简体」時這裡先退出外語，再由 i18n.js 轉字。
// EN.on：選了任何一種外語（舊名，v0.5 只有英文時取的）；EN.ja：選了日文；EN.vi：選了越南文。
// 越南文版（v0.12）：越南人讀漢字用漢越音（âm Hán Việt），很多越南語詞本來就是漢越詞，所以字義給「漢越音 – 越南語意思」，
// 字帖與習字另給一個用到這個字的常用漢越詞（R.MEAN_VI 的第三格）；筆畫照越南學中文的叫法（ngang、sổ、phẩy、chấm、mác、hất、móc、gập）。
(function () {
  'use strict';
  const KEY = 'xieyi.lang';
  let saved = null; try { saved = localStorage.getItem(KEY); } catch (e) { /* ignore */ }

  const R = () => window.R;
  const ja = () => EN.lang === 'ja';
  const vi = () => EN.lang === 'vi';
  // 一個字在外語裡怎麼說：英文「大 (dà, big)」、日文「大（ダイ・おお-きい／大きい）」、越南文「大 (đại – to, lớn)」
  const meanOf = (ch) => ja() ? (R().MEAN_JA && R().MEAN_JA[ch]) : vi() ? (R().MEAN_VI && R().MEAN_VI[ch]) : (R().MEAN && R().MEAN[ch]);
  const chEn = (ch) => { const m = meanOf(ch); return !m ? ch : ja() ? ch + '（' + m[0] + '／' + m[1] + '）' : vi() ? ch + ' (' + m[0] + ' – ' + m[1] + ')' : ch + ' (' + m[0] + ', ' + m[1] + ')'; };
  const sN = (c) => ja() ? R().STROKES[c].ja : vi() ? R().STROKES[c].vi : R().STROKES[c].en;
  const strokeEn = (name) => { const S = R().STROKES; for (const k in S) if (S[k].name === name) return ja() ? S[k].ja + '（' + S[k].key + '）' : vi() ? 'nét ' + S[k].vi + ' (phím ' + S[k].key + ')' : S[k].en + ' (key ' + S[k].key + ')'; return name; };
  const seqEn = (ch) => { const s = R().SEQ[ch] || '', keys = s.split('').map(c => R().STROKES[c].key).join(' '), names = s.split('').map(sN); return ja() ? keys + '（' + names.join('・') + '）' : keys + ' (' + names.join(', ') + ')'; };

  // 遊戲送出的提示：照中文的句型對到外語（改了中文的提示，記得來這裡改；smoke 測試會抓沒對到的）
  const MSG = {
    en: [
      [/^一維只有五筆：(.+)要升維後才開$/, (m) => 'The Line has only five strokes: ' + strokeEn(m[1]) + ' opens after you ascend'],
      [/^這三筆只在通透、爐火純青開$/, () => 'These three strokes (I O P) open only on Advanced and Mastery'],
      [/^不成字$/, () => 'Not a character'],
      [/^正字 · (.+)$/, (m) => 'Corrected · ' + chEn(m[1])],
      [/^墨不足，「(.+)」寫不成$/, (m) => 'Not enough ink for ' + chEn(m[1])],
      [/^「(.+)」還沒回來，等那一格的條跑完$/, (m) => chEn(m[1]) + ' isn’t back yet: wait for its bar to fill'],
      [/^要邊走邊寫：左手按著走，右手同時寫$/, () => 'Write on the move: keep walking with the left hand while the right hand writes'],
      [/^沒躲進金盒子：再來一次$/, () => 'You were not inside the gold box. Once more'],
      [/^被壓成一張紙$/, () => 'Flattened into a sheet of paper'],
      [/^(.) · 近處無敵$/, (m) => m[1] + ' · no enemy nearby'],
      [/^(.) · 敵慢了$/, (m) => m[1] + ' · enemies slowed'],
      [/^文 · (.+) 替你打$/, (m) => '文 · ' + m[1] + ' fights for you'],
      [/^(.) · 抹掉 (\d+) 處墨$/, (m) => m[1] + ' · wiped ' + m[2] + ' ink'],
      [/^塗要降維了：找那道缺口$/, () => '塗 is about to sweep: find the gap'],
      [/^塗急了：橫豎都會掃$/, () => '塗 is desperate: it sweeps both ways'],
      [/^白掃一遍：塗自己淡了一層$/, () => 'A wasted sweep: 塗 fades a layer'],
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
    ],
    ja: [
      [/^一維只有五筆：(.+)要升維後才開$/, (m) => '線には五画しかない：' + strokeEn(m[1]) + 'は次元を上げてから'],
      [/^這三筆只在通透、爐火純青開$/, () => 'この三つの画（I O P）は上級と達人だけ'],
      [/^不成字$/, () => '字になりません'],
      [/^正字 · (.+)$/, (m) => '正字 · ' + chEn(m[1])],
      [/^墨不足，「(.+)」寫不成$/, (m) => '墨が足りない：「' + m[1] + '」は書けません'],
      [/^「(.+)」還沒回來，等那一格的條跑完$/, (m) => '「' + m[1] + '」はまだ戻らない：その枠のバーが満ちるまで待って'],
      [/^要邊走邊寫：左手按著走，右手同時寫$/, () => '歩きながら書く：左手で歩きつつ、右手で書く'],
      [/^沒躲進金盒子：再來一次$/, () => '金の箱に入れなかった：もう一度'],
      [/^被壓成一張紙$/, () => '紙のように押しつぶされた'],
      [/^(.) · 近處無敵$/, (m) => m[1] + ' · 近くに敵がいない'],
      [/^(.) · 敵慢了$/, (m) => m[1] + ' · 敵が遅くなった'],
      [/^文 · (.+) 替你打$/, (m) => '文 · ' + m[1] + ' が味方になった'],
      [/^(.) · 抹掉 (\d+) 處墨$/, (m) => m[1] + ' · 墨を ' + m[2] + ' か所消した'],
      [/^塗要降維了：找那道缺口$/, () => '塗が次元を下げる：隙間を探せ'],
      [/^塗急了：橫豎都會掃$/, () => '塗が焦っている：縦にも横にも掃く'],
      [/^白掃一遍：塗自己淡了一層$/, () => '空振りの一掃き：塗が自分で一層薄れた'],
      [/^合 · (.+)$/, (m) => '合体 · ' + chEn(m[1])],
      [/^筆滯$/, () => '筆が止まった'],
      [/^錯筆：「(.+)」是 .+$/, (m) => '筆順違い：「' + m[1] + '」は ' + seqEn(m[1])],
      [/^塗來了：字盾散在不同的 w 上，看影子寫掉它們$/, () => '塗が来た：字の盾は別々の w にある。影を見て書き消せ'],
      [/^塗來了：先寫掉它的四面字盾$/, () => '塗が来た：まず四面の字の盾を書き消せ'],
      [/^塗又長出一個字盾$/, () => '塗に字の盾がまた生えた'],
      [/^降維：一整個立體沿 w 壓過來，躲進金色的方盒子$/, () => '次元下げ：立体が w に沿って迫る。金色の箱に入れ'],
      [/^降維：一整張紙壓過來，躲進那個洞$/, () => '次元下げ：紙が迫ってくる。穴をくぐれ'],
      [/^風向變了$/, () => '風向きが変わった'],
      [/^字盾全破：塗露出來了，用筆打它，傷加倍$/, () => '盾が全部割れた：塗がむき出しだ。筆で打て、ダメージ二倍'],
    ],
    // 越南文（v0.12）：升維 thăng chiều、降維 hạ chiều（照「thăng cấp」的說法）；塗照英文版留漢字
    vi: [
      [/^一維只有五筆：(.+)要升維後才開$/, (m) => 'Đường thẳng chỉ có năm nét: ' + strokeEn(m[1]) + ' mở ra sau khi thăng chiều'],
      [/^這三筆只在通透、爐火純青開$/, () => 'Ba nét này (I O P) chỉ mở ở mức Thông thấu và Lô hỏa thuần thanh'],
      [/^不成字$/, () => 'Chưa thành chữ'],
      [/^正字 · (.+)$/, (m) => 'Sửa đúng · ' + chEn(m[1])],
      [/^墨不足，「(.+)」寫不成$/, (m) => 'Không đủ mực để viết ' + chEn(m[1])],
      [/^「(.+)」還沒回來，等那一格的條跑完$/, (m) => chEn(m[1]) + ' chưa hồi: chờ thanh của ô đó đầy'],
      [/^要邊走邊寫：左手按著走，右手同時寫$/, () => 'Phải vừa đi vừa viết: tay trái giữ để đi, tay phải đồng thời viết'],
      [/^沒躲進金盒子：再來一次$/, () => 'Chưa vào được hộp vàng: thử lại lần nữa'],
      [/^被壓成一張紙$/, () => 'Bị ép dẹt thành một tờ giấy'],
      [/^(.) · 近處無敵$/, (m) => m[1] + ' · không có địch ở gần'],
      [/^(.) · 敵慢了$/, (m) => m[1] + ' · địch chậm lại'],
      [/^文 · (.+) 替你打$/, (m) => '文 · ' + m[1] + ' đánh giúp bạn'],
      [/^(.) · 抹掉 (\d+) 處墨$/, (m) => m[1] + ' · xóa ' + m[2] + ' vết mực'],
      [/^塗要降維了：找那道缺口$/, () => '塗 sắp hạ chiều: tìm khe hở'],
      [/^塗急了：橫豎都會掃$/, () => '塗 nổi nóng: quét cả ngang lẫn dọc'],
      [/^白掃一遍：塗自己淡了一層$/, () => 'Quét hụt một lượt: 塗 tự nhạt đi một lớp'],
      [/^合 · (.+)$/, (m) => 'Các nét hợp thành ' + chEn(m[1])],
      [/^筆滯$/, () => 'Bút bị khựng'],
      [/^錯筆：「(.+)」是 .+$/, (m) => 'Sai nét: ' + m[1] + ' là ' + seqEn(m[1])],
      [/^塗來了：字盾散在不同的 w 上，看影子寫掉它們$/, () => '塗 đã tới: khiên chữ rải trên nhiều tầng w. Nhìn bóng mà viết phá chúng'],
      [/^塗來了：先寫掉它的四面字盾$/, () => '塗 đã tới: trước hết hãy viết phá bốn tấm khiên chữ của nó'],
      [/^塗又長出一個字盾$/, () => '塗 lại mọc thêm một tấm khiên chữ'],
      [/^降維：一整個立體沿 w 壓過來，躲進金色的方盒子$/, () => 'Hạ chiều: cả một khối ép tới dọc theo w, hãy nấp vào hộp vàng'],
      [/^降維：一整張紙壓過來，躲進那個洞$/, () => 'Hạ chiều: cả một tờ giấy ép tới, hãy chui qua cái lỗ'],
      [/^風向變了$/, () => 'Gió đã đổi hướng'],
      [/^字盾全破：塗露出來了，用筆打它，傷加倍$/, () => 'Khiên vỡ hết: 塗 lộ ra rồi, đánh bằng nét bút, sát thương gấp đôi'],
    ],
  };
  // 畫面上飄的一兩個字
  const WORDS = {
    en: { '正': 'fixed', '斷': 'break', '歸': 'gone', '暈': 'stun', '合': 'merge', '散': 'scatter', '撞': 'hit', '過': 'safe', '滯': 'stall', '懼': 'fear', '倍': 'x2', '淡': 'fade' },
    ja: { '正': '正', '斷': '断', '歸': '帰', '暈': '眩', '合': '合', '散': '散', '撞': '衝', '過': '通', '滯': '滞', '懼': '怖', '倍': '倍', '淡': '淡' },
    vi: { '正': 'đúng', '斷': 'đứt', '歸': 'tan', '暈': 'choáng', '合': 'hợp', '散': 'tán', '撞': 'húc', '過': 'qua', '滯': 'khựng', '懼': 'sợ', '倍': 'x2', '淡': 'nhạt' },
  };

  const EN = {
    lang: saved === 'en' || saved === 'ja' || saved === 'vi' ? saved : '',
    get on() { return this.lang !== ''; },
    get ja() { return this.lang === 'ja'; },
    get vi() { return this.lang === 'vi'; },
    ready: false, listeners: [],
    // 四語：日文、越南文沒給就用英文（做到一半的地方先退回英文，總比退回中文好）
    tr(zh, en, jp, vn) { return this.lang === 'ja' ? (jp !== undefined ? jp : en) : this.lang === 'vi' ? (vn !== undefined ? vn : en) : this.lang === 'en' ? en : zh; },
    chEn, seqEn, meanOf,
    msg(s) { if (!this.on || typeof s !== 'string') return s; for (const [re, f] of MSG[this.lang] || MSG.en) { const m = s.match(re); if (m) return f(m); } return s; },
    known(s) { return MSG.en.some(([re]) => re.test(s)); },
    word(s) { if (!this.on || typeof s !== 'string') return s; const W = WORDS[this.lang] || WORDS.en; if (W[s]) return W[s]; const m = s.match(/^墨 \+(\d+)$/); return m ? (this.ja ? '墨 +' + m[1] : this.vi ? 'mực +' + m[1] : 'ink +' + m[1]) : s; },
    // set('en')／set('ja')／set('vi')／set('')；舊的 set(true／false) 仍當英文開關
    set(lang) {
      lang = lang === true ? 'en' : lang === 'en' || lang === 'ja' || lang === 'vi' ? lang : '';
      if (lang && window.I18N && I18N.hans) I18N.set('hant');   // 先轉回繁體，記下的原文才是繁體
      try { if (lang) localStorage.setItem(KEY, lang); else if (/^(en|ja|vi)$/.test(localStorage.getItem(KEY))) localStorage.setItem(KEY, 'hant'); } catch (e) { /* ignore */ }
      if (lang === this.lang && this.ready) { this.sync(); return; }
      this.lang = lang; this.apply();
    },
    toggle() { this.set(this.on ? '' : 'en'); },
    apply() {
      this.ready = true;
      const html = document.documentElement;
      for (const l of ['en', 'ja', 'vi']) html.classList.toggle('lang-' + l, this.lang === l);
      html.lang = this.on ? this.lang : window.I18N && I18N.hans ? 'zh-CN' : 'zh-TW';
      const k = this.lang;   // data-ja／data-vi 沒給就用 data-en
      document.querySelectorAll('[data-en]').forEach(el => {
        if (this.on) { if (el.dataset.zh === undefined) el.dataset.zh = el.innerHTML; el.innerHTML = el.dataset[k] !== undefined ? el.dataset[k] : el.dataset.en; }
        else if (el.dataset.zh !== undefined) el.innerHTML = el.dataset.zh;
      });
      document.querySelectorAll('[data-en-title]').forEach(el => {
        if (this.on) { if (el.dataset.zhTitle === undefined) el.dataset.zhTitle = el.title; el.title = el.dataset[k + 'Title'] !== undefined ? el.dataset[k + 'Title'] : el.dataset.enTitle; }
        else if (el.dataset.zhTitle !== undefined) el.title = el.dataset.zhTitle;
      });
      this.sync();
      for (const f of this.listeners) { try { f(this.lang); } catch (e) { console.error(e); } }
    },
    // 選項的樣子：外語時只亮那一顆外語鈕；暫停面板的兩顆各寫要切去的那一種
    sync() {
      document.querySelectorAll('[data-enlang]').forEach(b => b.classList.toggle('on', this.on && (b.dataset.enlang || 'en') === this.lang));
      if (this.on) document.querySelectorAll('[data-lang]').forEach(b => b.classList.remove('on'));
      const p = document.getElementById('pause-en'); if (p) p.textContent = this.lang === 'en' ? '中文' : 'English';
      const q = document.getElementById('pause-ja'); if (q) q.textContent = this.lang === 'ja' ? '中文' : '日本語';
      const r = document.getElementById('pause-vi'); if (r) r.textContent = this.lang === 'vi' ? '中文' : 'Tiếng Việt';
    },
    onChange(f) { this.listeners.push(f); },
  };
  window.EN = EN;

  // en.js 比 i18n.js 先載入，所以這個監聽先跑：按繁體／简体（或暫停面板的繁簡鈕）時先退出外語，i18n.js 接著轉字
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-lang], [data-enlang], #pause-lang, #pause-en, #pause-ja, #pause-vi'); if (!b) return;
    if (b.hasAttribute('data-enlang')) EN.set(b.dataset.enlang || 'en');
    else if (b.id === 'pause-en') EN.set(EN.lang === 'en' ? '' : 'en');
    else if (b.id === 'pause-ja') EN.set(EN.lang === 'ja' ? '' : 'ja');
    else if (b.id === 'pause-vi') EN.set(EN.lang === 'vi' ? '' : 'vi');
    else EN.set('');
  });
  // 靜態的字等所有程式載完再換（ui.js 先用 EN.on 畫好動態的部分，換完再請它重畫一次）
  const init = () => { if (EN.on) EN.apply(); else { EN.ready = true; EN.sync(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
})();
