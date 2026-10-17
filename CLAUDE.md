# 升維之戰 · 專案約定

標題《升維之戰》（使用者給的工作標題，**尚未定死**），起始頁第一行「紙者陣也 · 筆者刀矟」，標語「點畫為兵 · 結字成陣」。**本作是「寫意」遊戲系列第三部**（第一部《山海有形》生存沙盒、第二部《人間塵世》模擬經營）；「寫意」是系列名。內部識別名不跟標題走，改了舊存檔讀不到，不要動：存檔鍵 `xieyi.zhan.run`／`xieyi.zhan.best`／`xieyi.zhan.diff`，語言沿用系列共用的 `xieyi.lang`，單檔 `dist/xieyi-zhan.html`，除錯把手 `window.ZHAN`，分支 `claude/xieyi-zhan`。

以筆順為招式的漢字戰鬥遊戲：五筆（橫豎撇捺點）以「人」為中點沿軸擺開，打那條線上的敵；照教育部標準筆順寫成字就出招；墨是甲也是彈藥（墨者鍪甲也）；維滿了升維。敵依維數分墨點、散筆、錯字、塗；散筆從第三頁起會合成錯字；塗命剩一半起會降維（掃線留缺口）。一卷五頁，每頁後識字或悟三選一。純瀏覽器單頁，零依賴；預設繁體，可切簡體（只在顯示那一層轉）。

## 語言
- 遊戲文案、程式註解、README、規格書、回覆一律繁體中文（台灣用語）。程式裡只寫繁體；簡體由 `src/i18n.js` 顯示時轉，畫布上新加的字要過 `render.js` 的 `L()`。`src/i18n.js`、`src/hans.js`、`scripts/gen-hans.py` 與《山海有形》同一份。
- 筆順照教育部《常用國字標準字體筆順》。加字之前用 g0v `zh-stroke-data`（`https://raw.githubusercontent.com/g0v/zh-stroke-data/master/json/<碼位小寫十六進位>.json`，看每一筆 `track` 的起訖）逐筆核對；只收五筆寫得出、而且筆順不跟已收的字重複的字（`src/rules.js` 載入時會檢查重複）。理由與已排除的字見 `docs/SPEC.md` §2.3。

## 每次更新後必做
1. `python3 -m http.server 8123` 後跑 `NODE_PATH=$(npm root -g) node scripts/smoke.mjs`，全部 PASS、零報錯才算完成。
2. 動到數值或敵的行為時跑 `NODE_PATH=$(npm root -g) node scripts/autoplay.mjs 6 normal`（必要時 `hard`、`easy`），結果記進 `docs/SPEC.md` §9。
3. 動到 `src/rules.js` 時跑 `node scripts/spec-tables.mjs` 重產規格書的資料表，並對照改寫規格書裡相關的段落。
4. `python3 scripts/build-single.py` 產出 `dist/xieyi-zhan.html`，發佈到同一個 Artifact（網址見下），不要另開新的。
5. 回覆裡用這個格式附上入口，網址獨立成行：

   **遊戲入口（點開即玩）：** https://claude.ai/artifact/5x8dpSHKi9PAfxHkLKxAMe

6. 提交、推到分支 `claude/xieyi-zhan`。要不要開 PR、合進 `main`，照使用者的意思。

## 位置
- 規則表 `src/rules.js`：`R.W`／`R.H`（紙 24×14）、`R.STROKES`（五筆：`u` 軸、`len`、`dmg`、`slow`／`big`／`push`／`stagger`）、`R.STROKE_ORDER`（1–5 鍵）、`R.CHARS`（字：`seq` 筆順 HSPND、`tier`、`fx`、數值、`desc`）、`R.START_CHARS`、`R.FOES`（`dim` 維數）、`R.MERGE`／`MERGE_R`／`MERGE_T`／`MERGE_CAP`、`R.PAGES`、`WAVE_LEFT`／`WAVE_MAX_T`、`R.LOOP`、`R.BOONS`、`R.P`（人的常數）、`R.DIFF`、`R.cost()`。
- `src/game.js`：`strokeFromDir()`／`strokeFromDrag()`（輸入對應）、`Game.stroke()`（判定）、`tryCommit()`（提筆成字，最長字尾＋「寫下去也不會變」）、`cast()`、`hurt()`（玉甲→墨甲→命）、`dash()`、`ascend()`／`land()`、`updateHazards()`（敵的墨：line、ring、pool、blob、sweep，`side` 為 `ally` 的打敵）、`updateSpells()`（shot、wall、fire、decoy、timer）、`nextWave()`／`updatePage()`／`pageClear()`／`makeOffers()`／`choose()`、`saveRun()`／`continueRun()`；招式表 `FX`。
- `src/foes.js`：`FOES.spawn()`、`target()`（分身九格、正字追敵）、`dot()`／`line()`／`glyph()`／`boss()`／`bossAct()`、`interrupt()`、合字 `canMerge()`（第三頁起）／`mateOf()`／`checkMerges()`／`mergeStep()`／`cancelMerge()`、`separate()`、`shatter()`。
- `src/render.js`：`brush()`（橫豎撇捺的筆形）、`dotBrush()`、`sheet()`（米字格）、升維時 `lift` 縱向壓扁與字的厚度、紙外裁掉。
- `src/ui.js`：按鍵（按住不連寫）、滑鼠拖筆、HUD、筆跡欄 `renderBrush()`、字帖列 `renderCopybook()`、三選一、字帖、筆陣圖、`window.ZHAN`。
- 測試：`scripts/smoke.mjs`（開頭掛 `window.T` 小工具：`quiet()` 清場並凍結出陣、`put()` 擺一個成形的敵、`S()` 寫一筆）；`scripts/autoplay.mjs`（機器人快轉跑整卷）。
