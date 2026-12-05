// xfer.js —— 存檔匯出、匯入（v0.13.9，提案第 10 項，照《墨畫蒼生》v0.9.3 的 Xfer）
// 試玩在 stejoy.com、完整版在 claude.ai，兩個網域的瀏覽器存檔互相看不到；換電腦、換瀏覽器也一樣會丟。
// 起始頁每一格有存檔的加「匯出」、空格加「匯入」，暫停面板與試玩寫完那一張也能匯出。
// 檔案是 JSON（Game.packXfer）：這一格的局＋跟著人的紀錄（成就、最遠、教過的字、習字次數）。讀檔前照 Game.parseXfer 查：比這一版新的不讀、欄位不合的不讀。
// 存成檔案：在 claude.ai 的 Artifact 裡框不能自己下載，要經 downloads 能力（發佈時 capabilities: {downloads: true}）；
// 別的地方（網站、本機）用下載連結；都不行就給一段文字複製。讀檔用選檔（<input type=file>）或貼上文字，兩邊都不需要能力。
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  let api = null;
  const T = (zh, en, ja, vi) => EN.tr(zh, en, ja, vi);
  const cn = (n) => '零一二三四五六七八九'[n] || String(n);
  // 第幾格的說法
  const slotName = (n) => n === Game.GOD_SLOT ? T('無敵格', 'the God slot', '無敵の枠', 'ô Bất tử') : T('第' + cn(n) + '格', 'slot ' + n, cn(n) + 'の枠', 'ô ' + n);

  // ---- downloads 能力：開面板時就先問好，按「存成檔案」時直接在那一下裡存（一個小檔有機會免確認） ----
  let dlP = null, dl;   // dl：undefined 還沒回、null 這裡用不了、其餘是能力本身
  function prepDl() {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') { dl = null; return; }   // 不在 claude.ai 的框裡（網站、本機開的檔）
    if (!dlP) dlP = Promise.resolve().then(() => c.use('downloads')).then((ns) => { dl = ns || null; return dl; }, () => { dl = null; return null; });
  }
  // 'saved' 存好了／'link' 下載連結（看不到結果）／'declined' 沒存／'busy' 前一個還開著／'host' 這個 App 存不了／'none' 這裡存不了
  async function saveFile(name, text) {
    const c = window.claude;
    if (c && typeof c.use === 'function') {
      prepDl();
      const ns = dl !== undefined ? dl : await dlP;
      if (!ns) return 'none';
      try { await ns.save({ filename: name, data: text }); return 'saved'; }
      catch (e) { const k = e && e.code; return k === 'declined' ? 'declined' : k === 'rate_limited' ? 'busy' : k === 'host_unavailable' ? 'host' : 'none'; }
    }
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      return 'link';
    } catch (e) { return 'none'; }
  }
  function fileName(n) {
    const d = new Date(), p = (v) => String(v).padStart(2, '0'), at = d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
    const god = n === Game.GOD_SLOT, demo = Game.demo();
    const name = EN.on && !EN.ja
      ? 'ThroughThePage-' + (demo ? 'demo-' : '') + (god ? 'god' : 'slot' + n) + '-' + at + '.json'
      : '力透紙背-' + (demo ? T('試玩', 'demo', '体験版', 'demo') + '-' : '') + (EN.ja ? (god ? '無敵の枠' : cn(n) + 'の枠') : god ? '無敵格' : '第' + cn(n) + '格') + '-' + at + '.json';
    return window.I18N && I18N.t ? I18N.t(name) : name;   // 簡體時檔名也是簡體
  }

  // ---- 面板 ----
  function isOpen() { return !$('xfer').classList.contains('hidden'); }
  function show(title, text, help) {
    const box = $('xfer');
    box.toggleAttribute('data-noconv', EN.on);   // 外語的字不給簡體轉換碰（存檔的原文另外標 data-noconv，一律不轉）
    $('xfer-title').textContent = title; $('xfer-text').textContent = text; $('xfer-help').textContent = help || '';
    note(''); $('xfer-btns').innerHTML = '';
    const a = $('xfer-area'); a.value = ''; a.classList.add('hidden'); a.readOnly = false; a.placeholder = ''; a.oninput = null;
    box.classList.remove('hidden');
  }
  function close() { $('xfer').classList.add('hidden'); $('xfer-file').value = ''; if (api && api.closed) api.closed(); }
  function note(t, ok) { const n = $('xfer-note'); n.textContent = t; n.classList.toggle('ok', !!ok); }
  function btn(label, fn, ghost) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (ghost) b.className = 'ghost';
    b.addEventListener('click', () => fn(b)); $('xfer-btns').appendChild(b); return b;
  }
  function area(text, readOnly, placeholder) {
    const a = $('xfer-area'); a.classList.remove('hidden'); a.value = text; a.readOnly = !!readOnly; a.placeholder = placeholder || ''; return a;
  }
  const touch = () => !!(window.TOUCH && TOUCH.on);
  function focusFirst() { if (touch()) return; const b = $('xfer-btns').querySelector('button'); if (b) b.focus(); }
  // 複製：先試剪貼簿（要在按的那一下裡叫），不行就全選讓人自己複製
  function copy() {
    const a = $('xfer-area'); a.focus(); a.select(); try { a.setSelectionRange(0, a.value.length); } catch (e) { /* 舊瀏覽器 */ }
    const done = () => note(T('已經複製了。貼到記事本存起來，或貼進另一邊的「匯入」。', 'Copied. Paste it into a text file to keep, or into “Import” on the other side.', 'コピーした。メモ帳に貼って保存するか、移り先の「取り込む」に貼り付けよう。', 'Đã sao chép. Dán vào một tệp văn bản để giữ, hoặc dán vào «Nhập» ở bên kia.'), true);
    const stuck = () => note(touch() ? T('自動複製不了：文字已經全選，長按選「拷貝」。', 'Couldn’t copy automatically: the text is selected — press and hold, then choose Copy.', '自動でコピーできなかった：文章は全選択してある。長押しして「コピー」を選ぼう。', 'Không tự sao chép được: chữ đã được chọn hết — nhấn giữ rồi chọn «Sao chép».')
      : T('自動複製不了：文字已經全選，按 Ctrl+C（Mac 是 ⌘C）複製。', 'Couldn’t copy automatically: the text is selected — press Ctrl+C (⌘C on a Mac).', '自動でコピーできなかった：文章は全選択してあるので、Ctrl+C（Mac は ⌘C）でコピーしよう。', 'Không tự sao chép được: chữ đã được chọn hết — nhấn Ctrl+C (trên Mac là ⌘C).'));
    const legacy = () => { let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } if (ok) done(); else stuck(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(a.value).then(done, legacy); else legacy();
  }

  // 一份存檔的一句話：到哪裡、難度、識字、命（ui.js 的 saveText），無敵格的、試玩存的另外標
  function summary(s, demo) {
    return api.saveText(s) + (s.god ? T('（無敵格：不扣血）', ' (God slot: no HP loss)', '（無敵の枠：HP が減らない）', ' (ô Bất tử: không mất máu)') : '') + (demo ? T('（試玩存的）', ' (saved in the demo)', '（体験版で保存）', ' (lưu ở bản thử)') : '');
  }
  // 讀不進來的原因
  function why(r) {
    if (r.why === 'json') return T('看不懂這段文字，不是存檔。', 'This text can’t be understood; it isn’t a save.', 'この文章は読み取れない。セーブではない。', 'Không đọc được đoạn chữ này; đây không phải bản lưu.');
    if (r.why === 'other') return T('這不是《力透紙背》的存檔。', 'This isn’t a save from Through the Page.', 'これは《力透紙背》のセーブではない。', 'Đây không phải bản lưu của «Lực Thấu Chỉ Bối».');
    if (r.why === 'newer') return T('這份存檔是比這裡新的版本' + (r.ver ? '（v' + r.ver + '）' : '') + '存的，這裡讀不了，免得把它弄壞。請在新版讀。', 'This save was made by a newer version' + (r.ver ? ' (v' + r.ver + ')' : '') + ', so it isn’t read here, to keep it from breaking. Load it in the newer version.', 'このセーブはここより新しい版' + (r.ver ? '（v' + r.ver + '）' : '') + 'で保存されたもので、壊さないようにここでは読まない。新しい版で読もう。', 'Bản lưu này do phiên bản mới hơn' + (r.ver ? ' (v' + r.ver + ')' : '') + ' tạo ra nên không đọc ở đây, kẻo làm hỏng nó. Hãy mở ở phiên bản mới.');
    return T('這份存檔讀不出來：裡面的進度不完整，或被改過。', 'This save can’t be read: the progress in it is incomplete or has been altered.', 'このセーブは読めない。中の進行が欠けているか、書き換えられている。', 'Không đọc được bản lưu này: tiến độ bên trong không đầy đủ hoặc đã bị sửa.');
  }
  // 第 n 格有東西擋著嗎：有存檔就是；無敵格還沒寫過的新局不算（v0.13.9）
  const taken = (n) => { const c = Game.savedRun(n); return !!c && !(n === Game.GOD_SLOT && Game.godFresh(c)); };
  // 讀得進第 n 格嗎（讀得進回空字串）
  function refuse(s, n) {
    if (s.god && n !== Game.GOD_SLOT) return T('這是無敵格的局（不扣血、不算成就），讀不進一般的格子。', 'This is a God-slot game (no HP loss, no achievements); it can’t go into an ordinary slot.', 'これは無敵の枠の局（HP が減らず、実績もない）で、ふつうの枠には読み込めない。', 'Đây là ván của ô Bất tử (không mất máu, không tính thành tựu); không nhập vào ô thường được.');
    if (Game.demo() && !Game.demoOk(s)) return T('這是完整版走得更遠的進度，試玩讀不了。請在完整版讀。', 'This is full-game progress beyond the demo; the demo can’t read it. Load it in the full game.', 'これは体験版より先へ進んだ製品版の進行で、体験版では読めない。製品版で読もう。', 'Đây là tiến độ bản đầy đủ đi xa hơn bản thử; bản thử không đọc được. Hãy mở ở bản đầy đủ.');
    if (!s.god && n === Game.GOD_SLOT) return T('這不是無敵格的局，請讀進一般的空格。', 'This isn’t a God-slot game; import it into an ordinary empty slot.', 'これは無敵の枠の局ではない。ふつうの空き枠に取り込もう。', 'Đây không phải ván của ô Bất tử; hãy nhập vào một ô thường còn trống.');
    if (taken(n)) return T(slotName(n) + '已經有存檔了。先清掉，再匯入。', 'There’s already a save in ' + slotName(n) + '. Clear it first, then import.', slotName(n) + 'にはもうセーブがある。消してから取り込もう。', slotName(n) + ' đã có bản lưu. Xóa trước rồi hãy nhập.');
    return '';
  }

  // ---- 匯出：n 是第幾格；save 給了就匯出它（暫停面板：現在回到主頁會留下的那一份），沒給就讀那一格 ----
  function openExport(n, save) {
    const s = save || Game.savedRun(n); if (!s) return false;
    prepDl();
    const text = Game.packXfer(n, s), name = fileName(n);
    show(T('匯出存檔 · ' + slotName(n), 'Export save · ' + slotName(n), 'セーブを書き出す · ' + slotName(n), 'Xuất dữ liệu lưu · ' + slotName(n)), summary(s),
      T('檔案裡是這一格的局，連同成就、最遠、教過的字與習字次數。換電腦、換瀏覽器，或把網站上試玩的進度帶到完整版：在那一邊的起始頁點空格的「匯入」，選這個檔案。',
        'The file holds this slot’s game, plus your achievements, best reach, taught characters and practice counts. To move to another computer or browser — or carry the web demo’s progress into the full game — click “Import” on an empty slot on that side’s title screen and choose this file.',
        'ファイルにはこの枠の局と、実績・最遠・教わった字・習字の回数が入っている。別のパソコンやブラウザへ、あるいはサイトの体験版の進み具合を製品版へ移すには、移り先のタイトル画面で空き枠の「取り込む」を押し、このファイルを選ぶ。',
        'Tệp chứa ván của ô này, cùng thành tựu, chặng xa nhất, các chữ đã học và số lần luyện chữ. Muốn chuyển sang máy hay trình duyệt khác — hoặc mang tiến độ bản thử trên web sang bản đầy đủ — ở màn hình đầu bên kia bấm «Nhập» trên một ô trống rồi chọn tệp này.'));
    btn(T('存成檔案', 'Save as file', 'ファイルに保存', 'Lưu thành tệp'), async (b) => {
      b.disabled = true; note(T('準備檔案……', 'Preparing the file…', 'ファイルを用意しています……', 'Đang chuẩn bị tệp…'), true);
      const r = await saveFile(name, text); b.disabled = false;
      if (r === 'saved') note(T('存好了：', 'Saved: ', '保存した：', 'Đã lưu: ') + name, true);
      else if (r === 'link') note(T('下載了：' + name + '。找不到檔案的話，改按「複製文字」。', 'Downloaded: ' + name + '. If you can’t find the file, press “Copy text” instead.', 'ダウンロードした：' + name + '。ファイルが見つからなければ「文章をコピー」を押そう。', 'Đã tải xuống: ' + name + '. Nếu không thấy tệp, hãy bấm «Sao chép chữ».'), true);
      else if (r === 'declined') note(T('沒有存。要存的話再按一次「存成檔案」。', 'Not saved. Press “Save as file” again to save it.', '保存しなかった。保存するならもう一度「ファイルに保存」を押そう。', 'Chưa lưu. Bấm «Lưu thành tệp» lần nữa nếu muốn lưu.'));
      else if (r === 'busy') note(T('前一個存檔的視窗還開著，等一下再按。', 'The previous save window is still open; wait a moment and press again.', '前の保存ウィンドウがまだ開いている。少し待ってからもう一度押そう。', 'Cửa sổ lưu trước vẫn đang mở; đợi một chút rồi bấm lại.'));
      else {
        area(text, true);
        note(r === 'host' ? T('這個 App 存不了檔案：按「複製文字」，或在瀏覽器、電腦上打開再存。', 'This app can’t save files: press “Copy text”, or open the game in a browser or on a computer to save it.', 'このアプリではファイルを保存できない。「文章をコピー」を押すか、ブラウザやパソコンで開いて保存しよう。', 'Ứng dụng này không lưu được tệp: bấm «Sao chép chữ», hoặc mở trò chơi trên trình duyệt hay máy tính để lưu.')
          : T('這裡不能直接存成檔案，改用下面這段文字：按「複製文字」，貼到記事本存起來，或貼進另一邊的「匯入」。', 'Files can’t be saved here, so use the text below: press “Copy text” and paste it into a text file, or into “Import” on the other side.', 'ここでは直接ファイルに保存できないので、下の文章を使おう：「文章をコピー」を押してメモ帳に貼るか、移り先の「取り込む」に貼り付けよう。', 'Ở đây không lưu tệp trực tiếp được, hãy dùng đoạn chữ bên dưới: bấm «Sao chép chữ» rồi dán vào một tệp văn bản, hoặc vào «Nhập» ở bên kia.'));
      }
    });
    btn(T('複製文字', 'Copy text', '文章をコピー', 'Sao chép chữ'), () => { area(text, true); copy(); }, true);
    btn(T('關閉', 'Close', '閉じる', 'Đóng'), close, true);
    focusFirst();
    return true;
  }

  // ---- 匯入：只讀進空格（v0.13.9 照提案：空格加「匯入」；要蓋掉先「清」）。無敵格的局只進無敵格（還沒寫過的那一局當空格） ----
  function openImport(n) {
    if (taken(n)) return false;
    show(T('匯入存檔 · 讀進' + slotName(n), 'Import save · into ' + slotName(n), 'セーブを取り込む · ' + slotName(n) + 'へ', 'Nhập dữ liệu lưu · vào ' + slotName(n)),
      T('選一個匯出的存檔檔案，或把存檔的文字貼在下面。', 'Choose an exported save file, or paste the save’s text below.', '書き出したセーブのファイルを選ぶか、セーブの文章を下に貼り付けよう。', 'Chọn một tệp bản lưu đã xuất, hoặc dán chữ của bản lưu vào bên dưới.'),
      T('讀進來的是那一格的局；成就、最遠、教過的字與習字次數跟這裡的併在一起，只加不減。比這一版新的存檔不讀。', 'You get that slot’s game; achievements, best reach, taught characters and practice counts merge with the ones here — added, never removed. Saves from a newer version aren’t read.', '読み込むのはその枠の局。実績・最遠・教わった字・習字の回数はここのものと合わせる（増えるだけで減らない）。この版より新しいセーブは読まない。', 'Bạn nhận ván của ô đó; thành tựu, chặng xa nhất, các chữ đã học và số lần luyện chữ gộp với dữ liệu ở đây — chỉ thêm, không bớt. Bản lưu từ phiên bản mới hơn sẽ không đọc.'));
    const a = area('', false, T('把存檔的文字貼在這裡', 'Paste the save text here', 'ここにセーブの文章を貼り付ける', 'Dán chữ của bản lưu vào đây'));
    // 讀到檔案或貼上文字：先說這一份是什麼，按「讀進」才寫
    const peek = (src) => {
      const r = Game.parseXfer(a.value);
      if (r.why) { if (src) note(why(r)); else note(''); return; }
      const bad = refuse(r.save, n); if (bad) { note(bad); return; }
      note(T('這一份：', 'This save: ', 'このセーブ：', 'Bản này: ') + summary(r.save, r.demo) + T('。按「讀進' + slotName(n) + '」。', '. Press “Import into ' + slotName(n) + '”.', '。「' + slotName(n) + 'へ取り込む」を押そう。', '. Bấm «Nhập vào ' + slotName(n) + '».'), true);
    };
    a.oninput = () => peek(false);
    const file = $('xfer-file'); file.value = '';
    file.onchange = () => {
      const f = file.files && file.files[0]; if (!f) return;
      if (f.size > 1e6) { note(T('這個檔案太大，不是存檔。', 'This file is too large to be a save.', 'このファイルは大きすぎる。セーブではない。', 'Tệp này quá lớn, không phải bản lưu.')); file.value = ''; return; }
      const rd = new FileReader();
      rd.onload = () => { a.value = String(rd.result || ''); peek(true); file.value = ''; };
      rd.onerror = () => { note(T('這個檔案讀不出來。', 'This file can’t be read.', 'このファイルは読めない。', 'Không đọc được tệp này.')); file.value = ''; };
      rd.readAsText(f);
    };
    btn(T('選檔案', 'Choose file', 'ファイルを選ぶ', 'Chọn tệp'), () => file.click(), true);
    btn(T('讀進' + slotName(n), 'Import into ' + slotName(n), slotName(n) + 'へ取り込む', 'Nhập vào ' + slotName(n)), () => {
      const r = Game.parseXfer(a.value);
      if (r.why) { note(a.value.trim() ? why(r) : T('先選檔案，或把文字貼上。', 'Choose a file or paste the text first.', '先にファイルを選ぶか、文章を貼り付けよう。', 'Hãy chọn tệp hoặc dán chữ trước.')); return; }
      const bad = refuse(r.save, n); if (bad) { note(bad); return; }
      const gain = Game.importRun(n, r.save, r.me);
      if (gain < 0) { note(T('瀏覽器存不進去（空間不夠，或是私密視窗）。', 'The browser couldn’t store it (out of space, or a private window).', 'ブラウザに保存できなかった（容量不足か、プライベートウィンドウ）。', 'Trình duyệt không lưu được (hết chỗ, hoặc đang ở cửa sổ riêng tư).')); return; }
      if (api.imported) api.imported(n);
      // 讀好了：說讀進了什麼，給「續卷」直接接著寫
      show(T('匯入存檔 · 讀進' + slotName(n), 'Import save · into ' + slotName(n), 'セーブを取り込む · ' + slotName(n) + 'へ', 'Nhập dữ liệu lưu · vào ' + slotName(n)),
        T('讀進' + slotName(n) + '了：', 'Imported into ' + slotName(n) + ': ', slotName(n) + 'に取り込んだ：', 'Đã nhập vào ' + slotName(n) + ': ') + summary(r.save, r.demo),
        gain > 0 ? T('另外補上 ' + gain + ' 個這裡還沒有的成就。', 'Also added ' + gain + (gain > 1 ? ' achievements' : ' achievement') + ' you didn’t have here.', 'ここにまだなかった実績を ' + gain + ' 個補った。', 'Đã thêm ' + gain + ' thành tựu mà ở đây chưa có.') : '');
      if (api.canResume(n)) btn(T('續卷', 'Continue', '続き', 'Viết tiếp'), () => { close(); api.resume(n); });
      btn(T('關閉', 'Close', '閉じる', 'Đóng'), close, true);
      focusFirst();
    });
    btn(T('關閉', 'Close', '閉じる', 'Đóng'), close, true);
    if (!touch()) a.focus();   // 電腦上直接 Ctrl+V 貼；手機上不叫出鍵盤
    return true;
  }

  // api：{ saveText(s), imported(n), canResume(n), resume(n), closed() }（ui.js 給）
  function init(a) {
    api = a;
    $('xfer').addEventListener('keydown', (e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
  }
  window.XFER = { init, isOpen, close, openExport, openImport, saveFile, refuse, why, fileName };
})();
