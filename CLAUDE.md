# 升維之戰 · 專案約定

標題《升維之戰》（使用者給的工作標題，**尚未定死**，候選見 `docs/SPEC.md` §2.11），起始頁副標「紙為陣 · 筆為兵 · 墨為甲」，標語「由線而面 · 由面而立」。**本作是「寫意」遊戲系列第三部**（第一部《山海有形》生存沙盒、第二部《人間塵世》模擬經營）；「寫意」是系列名。內部識別名不跟標題走，改了舊存檔讀不到，不要動：存檔鍵 `xieyi.zhan.run`（`v: 2`，含 `dim`）／`xieyi.zhan.best`／`xieyi.zhan.diff`／`xieyi.zhan.tut`，語言沿用系列共用的 `xieyi.lang`，單檔 `dist/xieyi-zhan.html`，除錯把手 `window.ZHAN`，分支 `claude/xieyi-zhan`。

以筆順為招式的漢字戰鬥遊戲。鍵 1–0 是十種筆畫（橫豎撇點捺提、豎鉤、橫折、橫折鉤、橫撇），畫在頂上。一卷分三維：**一維**一條線，敵從左右來，只開 1–5，照面前那個敵的筆順寫（一兩筆）就正了它，寫錯從頭寫；**二維**一張紙，十筆全開，每一筆以人為中心沿筆形打敵，寫出識得的字（三筆起）出招、耗墨，寫出近處錯字的字就正了它；四頁（筆、合、字、塗），每頁後識字或悟三選一；**三維**紙立起來，方向鍵上下左右、空白向前、B 後退，筆只打自己這張紙，寫出遠處敵身上的字（四、五筆）字就飛過去；塗有三面字盾。每一維寫完維滿，按空白鍵升維。墨是甲也是彈藥（二維起）。第一局自動進教程（中英並列）。純瀏覽器單頁，零依賴；預設繁體，可切簡體（只在顯示那一層轉）。

## 語言
- 遊戲文案、程式註解、README、規格書、回覆一律繁體中文（台灣用語）。程式裡只寫繁體；簡體由 `src/i18n.js` 顯示時轉，畫布上新加的字要過 `render.js` 的 `L()`。英文對照只放在教程、升維卡、筆陣圖，加 `data-noconv`。`src/i18n.js`、`src/hans.js`、`scripts/gen-hans.py` 與《山海有形》同一份。
- **玩家寫來禦敵的字一律繁簡一體、而且兩岸筆順相同**（使用者定，跟顯示語言無關）。筆順照教育部《常用國字標準字體筆順》。加字之前用 g0v `zh-stroke-data`（`https://raw.githubusercontent.com/g0v/zh-stroke-data/master/json/<碼位小寫十六進位>.json`，看每一筆 `track` 的起訖與轉折）逐筆核對，並確認大陸規範的筆順與筆形一樣；只收十筆寫得出的字。招字三筆起、筆順不重複，一維的字只用前五筆、兩筆以內（`src/rules.js` 載入時會檢查）。已排除的字與理由見 `docs/SPEC.md` §2.3（日田目白示之小……）。
- 畫面上加了新字，跑 `python3 scripts/font-check.py`：霞鶩文楷 TC 沒有的字會退回系統字型、歪出那一行（「矟」就是這樣，§2.12）。

## 每次更新後必做
1. `python3 -m http.server 8123` 後跑 `NODE_PATH=$(npm root -g) node scripts/smoke.mjs`，全部 PASS、零報錯才算完成。
2. 動到數值或敵的行為時跑 `NODE_PATH=$(npm root -g) node scripts/autoplay.mjs 6 normal`（必要時 `hard`、`easy`，以及新手速度 `6 easy 0.5 0.1`；參數 `[局數] [難度] [每筆幾息] [寫錯機率] [從第幾維起] [url]`），結果記進 `docs/SPEC.md` §9。
3. 動到 `src/rules.js` 時跑 `node scripts/spec-tables.mjs` 重產規格書的資料表，並對照改寫規格書裡相關的段落。
4. `python3 scripts/build-single.py` 產出 `dist/xieyi-zhan.html`，發佈到同一個 Artifact（網址見下），不要另開新的。
5. 回覆裡用這個格式附上入口，網址獨立成行：

   **遊戲入口（點開即玩）：** https://claude.ai/artifact/5x8dpSHKi9PAfxHkLKxAMe

6. 提交、推到分支 `claude/xieyi-zhan`。要不要開 PR、合進 `main`，照使用者的意思。

## 位置
- 規則表 `src/rules.js`：`R.W`／`R.H`（紙 24×14）、`R.STROKES`（十筆：`key`、`path` 筆形、`u` 軸、`len`、`dmg`、`slow`／`big`／`push`／`stagger`／`stun`／`pull`）、`R.STROKE_ORDER`（鍵 1–0）、`R.BASIC`（一維的五筆）、`R.DIMS`、`R.SEQ`（筆順字典，代號 HSPDNTGZJW）、`R.CHARS`（二維的招：`tier`、`fx`、數值、`desc`）、`R.START_CHARS`、`R.MATCH_R`、`R.LINE`（一維）、`R.FOES`（二維的敵，`dim` 維數）、`R.MERGE`／`MERGE_R`／`MERGE_T`／`MERGE_CAP`、`R.PAGES`、`WAVE_LEFT`／`WAVE_MAX_T`、`R.SPACE`（三維）、`R.LOOP`、`R.BOONS`、`R.P`（人的常數，含 `gap` 提筆、`hold` 寫一半最多等多久）、`R.DIFF`、`R.WRITABLE`、`R.cost()`。
- `src/game.js`：狀態機 `start|play|reward|ascend|shift|dead|win`；`enterDim()`／`dimClear()`／`ascendGo()`；`strokeFromKey()`／`strokeFromDir()`／`strokeFromDrag()`、`strokePts()`、`polyDist()`（輸入與判定，掛在 `window.ZHAN_INPUT`）；`stroke()`（分給 LINE／SPACE／二維）、`matchTable()`、`tryCommit()`（最長字尾＋「寫下去也不會變」＋`hold`）、`zheng()`、`cast()`、`hurt()`（玉甲→墨甲→命；教程中不受傷）、`dash()`、`updateHazards()`、`updateSpells()`、`startPage()`／`nextWave()`／`updatePage()`／`pageClear()`／`makeOffers()`／`choose()`、`saveRun()`／`continueRun()`／`Game.migrate()`（v0.1 存檔）、`Game.tutorialDone()`；招式表 `FX`。
- `src/line.js`：`LINE.start()`、`spawnOne()`、`front()`（面向那一邊最前面的）、`turn()`、`update()`（排隊、撞、出陣）、`stroke()`（錯筆重寫、前衝）、`zheng()`、`candidates()`。
- `src/space.js`：`SPACE.start()`、`spawn()`（float／shoot／dot／boss／shield）、`addShield()`、`pickChar()`、`update()`、`foe()`、`bossAct()`、`fire()`／`orbs()`、`sheets()`（降維的紙與洞）、`inSlice()`／`hittable()`／`targets()`、`stroke()`、`zheng()`／`flies()`、`shatter()`、`camera()`／`draw()`／`minimap()`。
- `src/tutor.js`：`TUTOR.STEPS`（十二步，`zh`／`en`／`vis`／`wait`）、`start()`／`next()`／`advance()`／`event()`／`finish()`／`skip()`。
- `src/foes.js`：二維的敵：`FOES.spawn()`、`target()`、`dot()`／`line()`／`glyph()`／`boss()`／`bossAct()`、`interrupt()`、合字 `canMerge()`（二維第二頁起）／`mateOf()`／`checkMerges()`／`mergeStep()`／`cancelMerge()`、`separate()`、`shatter()`。
- `src/render.js`：`brushPoly()`（十筆的筆形）、`miniStroke()`／`hint()`（敵頭上的筆順與按鍵）、`sheet()`（米字格）、`drawLine()`（一維）、`drawShift()`（升維過場）、`draw2D()`；三維呼叫 `SPACE.draw()`。
- `src/ui.js`：按鍵（按住不連寫）、滑鼠拖筆、十筆列 `buildStrokebar()`／`syncStrokebar()`、HUD、教程框 `renderCoach()`、升維卡 `showDimCard()`、筆跡欄 `renderBrush()`、字帖列 `renderCopybook()`、三選一、字帖 `renderBook()`、筆陣圖 `renderHelp()`、網址參數、`window.ZHAN`。
- 測試：`scripts/smoke.mjs`（開頭掛 `window.T` 小工具：`quiet()`／`quietLine()`／`quietSpace()` 清場並凍結出陣、`put()` 擺一個成形的敵、`S()` 寫一筆）；`scripts/autoplay.mjs`（機器人快轉跑整卷）；`scripts/font-check.py`。
