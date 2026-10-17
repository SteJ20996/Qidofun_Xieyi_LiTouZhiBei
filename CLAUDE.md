# 力透紙背 · 專案約定

標題《力透紙背》／*Through the Page*（使用者在 v0.3 選定；v0.2 以前叫《升維之戰》），起始頁副標「紙為陣 · 筆為兵 · 墨為甲」，標語「由點及線 · 由線及面 · 由面及體」。**本作是「寫意」遊戲系列第三部**（第一部《山海有形》生存沙盒、第二部《人間塵世》模擬經營）；「寫意」是系列名。內部識別名不跟標題走，改了舊存檔讀不到，不要動：存檔鍵 `xieyi.zhan.run`（`v: 3`，含 `dim`、`page`）／`xieyi.zhan.best`／`xieyi.zhan.diff`／`xieyi.zhan.tut`／`xieyi.zhan.ach`（成就），語言沿用系列共用的 `xieyi.lang`，單檔 `dist/xieyi-zhan.html`，除錯把手 `window.ZHAN`，分支 `claude/xieyi-zhan`。

以筆順為招式的漢字戰鬥遊戲。鍵 1–0 是十種筆畫（橫豎撇點捺提、豎鉤、橫折、橫折鉤、橫撇），畫在頂上，筆形是 `src/brush.js` 照楷書運筆畫的毛筆輪廓（使用者要「模仿人寫的，不是機器筆畫」）。一卷是序章與四章、十四關：**序章**（零維，一個點，可跳過）教十筆的樣子、同一筆的不同樣子、筆順規則，只亮該按的那一鍵、其餘黯淡（使用者要的一步步高亮引導；序章寫錯不從頭），寫「永」熟悉漢字，最後補上成語「九九歸一」的「一」（使用者先說「永一」，後來提議改九九歸一），寫完得「由點及線」、點自己拉成線；**第一章**（一維，一關）一條線，敵從左右來，只開 1–5，照面前那個敵的筆順寫就正了它，線隨進度捲起來、寫完首尾相接成圈，得「由線及面」；**第二章**（二維，三關）正面、背面（力透紙背：敵是反字，散筆的軸左右相反）、莫比烏斯環（沒有左右的邊，半圈外的東西換到另一份、上下顛倒；塗在這裡），十筆全開，寫出識得的字（三筆起）出招、耗墨，寫出近處錯字的字就正了它，得「力透紙背」「由面及體」；**第三章**（三維，八關）正方體，然後是超正方體其餘七個胞（照先天八卦：坤、震雷、坎水、艮山、巽風、離火、兌澤鏡像、乾天＝塗與四面字盾），方向鍵上下左右、空白向前、B 後退，筆只打自己這張紙，寫出遠處敵身上的字（四、五筆）字就飛過去，六個方向走熟得「眼觀六路」、寫完得「耳聽八方」（兩個都是使用者定的；舊名「八胞歸一」讀成耳聽八方）；**第四章**（四維，樣板，一關）八胞合成超正方體、你在裡面，按住 Q 時空白／B 改走 w（使用者說「w 換一個鍵」），別的 w 上的敵是影子（紅 w 小、藍 w 大）、筆打不到但字寫得到，沿 w 的降維躲進金色方盒子，得「心領神會」，卷終九九歸一、續卷回到線。每一章結尾都替下一章鋪墊（使用者：「由此往復做鋪墊」）：寫一、圈圍成紙、紙沿展開圖的摺痕摺成正方體、八胞合一。一章寫完按空白鍵升維（序章寫完自己升）；章裡換關自動轉場。墨是甲也是彈藥（二維起）。難度以傷害壓力算：困難 100、一般 68、簡單 38（v0.4 困難敵命 ×1.15、一般 ×1.07；困難＋高手的過關率仍明顯落後，見 `docs/SPEC.md` §10）。純瀏覽器單頁，零依賴；預設繁體，可切簡體（只在顯示那一層轉）。

## 語言
- 遊戲文案、程式註解、README、規格書、回覆一律繁體中文（台灣用語）。程式裡只寫繁體；簡體由 `src/i18n.js` 顯示時轉，畫布上新加的字要過 `render.js` 的 `L()`。英文對照只放在序章、教程、說明卡、筆陣圖、成就，加 `data-noconv`。`src/i18n.js`、`src/hans.js`、`scripts/gen-hans.py` 與《山海有形》同一份。
- **玩家寫來禦敵的字一律繁簡一體、而且兩岸筆順相同**（使用者定，跟顯示語言無關）；序章只拿來看的例字也挑繁簡一體的。筆順照教育部《常用國字標準字體筆順》。加字之前用 g0v `zh-stroke-data`（`https://raw.githubusercontent.com/g0v/zh-stroke-data/master/json/<碼位小寫十六進位>.json`，看每一筆 `track` 的起訖與轉折）逐筆核對，並確認大陸規範的筆順與筆形一樣；只收十筆寫得出的字。招字三筆起、筆順不重複，一維的字只用前五筆、兩筆以內，三維與四維的浮字四筆、射墨字與字盾五筆（`src/rules.js` 載入時會檢查）。序章面板上只給看、不給寫的「九九歸」不受繁簡一體的限制（只寫得了「一」：「九」要橫折彎鉤，「歸」簡體作「归」）。已排除的字與理由見 `docs/SPEC.md` §2.3（日田目白示之小……）。g0v 的資料只拿來核對，不放進遊戲（序章米字格的字形是自己畫的簡化）。
- 畫面上加了新字，跑 `python3 scripts/font-check.py`：霞鶩文楷 TC 沒有的字會退回系統字型、歪出那一行（「矟」就是這樣，§2.15）。

## 每次更新後必做
1. `python3 -m http.server 8123` 後跑 `NODE_PATH=$(npm root -g) node scripts/smoke.mjs`，全部 PASS、零報錯才算完成。
2. 動到數值或敵的行為時跑 `NODE_PATH=$(npm root -g) node scripts/autoplay.mjs`：三種難度各配它的手速——`6 easy 0.5 0.1`、`6 normal`、`6 hard 0.18 0.02`（參數 `[局數] [難度] [每筆幾息] [寫錯機率] [從第幾章起] [url]`；`GOD=1` 不死、量難度指數；`SRC=1` 看傷從哪裡來），結果記進 `docs/SPEC.md` §10。三組要大致齊平；動到難度乘數時 `R.diffIndex` 要留在使用者給的範圍（一般 60–70、簡單 35–40，測試會檢查）。
3. 動到 `src/rules.js` 或 `src/prologue.js` 時跑 `node scripts/spec-tables.mjs` 重產規格書的資料表，並對照改寫規格書裡相關的段落。
4. `python3 scripts/build-single.py` 產出 `dist/xieyi-zhan.html`，發佈到同一個 Artifact（網址見下），不要另開新的。（單檔沒有 charset，本機用 http.server 開會亂碼；本機驗單檔用 `--page` 產出的 `dist/index.html`。）
5. 回覆裡用這個格式附上入口，網址獨立成行：

   **遊戲入口（點開即玩）：** https://claude.ai/artifact/5x8dpSHKi9PAfxHkLKxAMe

6. 提交、推到分支 `claude/xieyi-zhan`。要不要開 PR、合進 `main`，照使用者的意思。

## 位置
- 筆形 `src/brush.js`：`BRUSH.PARTS`（每筆由哪幾段：h 橫 v 豎 p 撇 n 捺 t 提 k 鉤 d 點）、`BRUSH.SEG`（每段的寬、彎、捺腳 `foot`、飛白）、`shape(code, pts, w, prog, seed)` → `{ polys, dry, center }`、`draw()`（畫布）、`svg()`（SVG 的輪廓與中線）。
- 規則表 `src/rules.js`：`R.TITLE`、`R.VERSION`、`R.W`／`R.H`（紙 24×14）、`R.STROKES`（十筆：`key`、`path` 筆形、`u` 軸、`len`、`dmg`、性質）、`R.STROKE_ORDER`（鍵 1–0）、`R.BASIC`（一維的五筆）、`R.DIMS`（0–4：章名、地名、說明）、`R.ACH`／`R.ACH_ORDER`（七個成就）／`R.ACH_OLD`（舊名對照）、`R.SIX`（眼觀六路）、`R.SEQ`（筆順字典，代號 HSPDNTGZJW）、`R.CHARS`（二維的招）、`R.START_CHARS`、`R.MATCH_R`、`R.LINE`（一維）、`R.FOES`（二維的敵；塗的 `fling`）、`R.MERGE`、`R.PAGES`（二維三關：`mirror`、`mobius`）、`R.MOBIUS.L`、`R.SPACE`（三維：`X`／`Y`／`Z` 正方體、`chars4`／`chars5`、敵、`boss`、`CELLS` 八胞：`name`、`nat`、`cell` 軸與正負、`twist` 與參數、`waves`；`rewardAfter`）、`R.HYPER`（四維樣板：`N`、`wSlice`、`wSpeed`、`ghost`、`level`、`boss`）、`R.LOOP`、`R.BOONS`、`R.P`（人的常數）、`R.DIFF`（`foeHp`／`foeDmg`／`count`／`spd`／`inkRegen`／`heal`）、`R.pressure()`／`R.diffIndex()`、`R.WRITABLE`、`R.cost()`。
- `src/game.js`：狀態機 `start|play|reward|ascend|shift|dead|win`；`dim` 0–4；`inputDepth()`／`inputW()`（四維按住 Q）；`newRun(diff, { prologue, tutorial })`、`enterDim()`／`enterLevel()`／`dimClear()`／`ascendGo()`／`levelShift(kind, page)`（flip、mobius、tess、cell）／`afterShift()`／`cellClear()`；`mob`／`mirror`（這一關是不是環、紙背）、`clampX()`、`wrapAll()`（環上換份）、`trace`（正面寫過的筆，給背面透墨）；`award()`／`Game.achs()`／`Game.hasAch()`；輸入 `strokeFromKey()` 等（`window.ZHAN_INPUT`）；`stroke()`、`matchTable()`、`tryCommit()`、`zheng()`、`cast()`、`hurt()`、`dash()`、`updateHazards()`、`updateSpells()`、`startPage()`／`nextWave()`／`updatePage()`／`pageClear()`／`makeOffers()`（三維只出悟）／`choose()`、`saveRun()`／`continueRun()`／`Game.migrate()`（v1、v2 → v3）；招式表 `FX`。
- `src/prologue.js`：`PROLOGUE.STEPS`（二十九步：`kind` intro／stroke／variant／rule／write／one，`wait` next／key／write；`one` 是最後補上九九歸一的「一」，寫完 `finish()` 直接升維）、`GLYPHS`（米字格示意字形）、`V`（變體筆形）、`Y`（點的位置）、`start()`／`next()`／`advance()`／`stroke()`／`update()`／`candidates()`／`finish()`／`skip()`。
- `src/line.js`：`LINE.start()`、`spawnOne()`、`front()`、`turn()`、`update()`、`stroke()`、`zheng()`、`candidates()`。
- `src/space.js`（三維與四維）：`hyper(g)`、`dw()`／`dist4()`（w 的差與四維距離）、`SPACE.TESS`（`V`／`E` 頂點與稜、`hull()`、`rot()`、`step()`、`orient(i)`、`draw()`，`fill` 填寫完的胞）、`wTint()`／`drawGhost()`（影子）／`drawWSweep()`（沿 w 的降維）／`wRuler()`（w 尺）、`start(g, i)`、`roll()`、`spawn()`、`addShield()`、`pickChar()`、`update()`（含牆、風、水裡走得慢）、`foe()`、`bossAct()`、`fire()`／`orbs()`、`sheets()`、`twists()`（雷、風、火）、`inSlice()`／`hittable()`／`mirrored()`／`seen()`／`targets()`、`stroke()`、`zheng()`／`flies()`、`shatter()`、`camera()`／`draw()`／`drawWall()`／`minimap()`。
- `src/tutor.js`：`TUTOR.STEPS`（`basics` 是教按鍵的那幾步，寫過序章就跳過）、`start()`／`next()`／`advance()`／`event()`／`finish()`／`skip()`。
- `src/foes.js`：二維的敵：`FOES.spawn()`（紙背 `mirror`、環上出生在兩側）、`target()`、`dot()`／`line()`／`glyph()`／`boss()`（甩墨先蓄勢 `flingT`）／`bossAct()`、`interrupt()`、合字 `canMerge()`（正面第三陣起）等、`separate()`、`shatter()`。
- `src/render.js`：`camX`（環上鏡頭捲動）、`glyphM()`（鏡像的字）、`drawPoint()`（零維）、`drawLine()`（`curl`／`curlTarget()`／`lineAt()`／`curledLine()`：線隨進度捲成圈）、`draw2D()`（`NET()`／`netCreases()`：展開圖的摺痕）、`shiftOne()`／`shiftDisc()`／`shiftFold()`／`shiftHyper()`（升維的四個轉場）、`fillCached()`（筆形存成 Path2D）、`bleed()`（紙背透墨）、`band()`／`mobiusMesh()`／`mobiusMini()`（莫比烏斯環）、`drawShift()`／`shiftFlip()`／`shiftMobius()`／`shiftTess()`、`brushPoly()`、`hint()`、`sheet(ctx, back)`。
- `src/ui.js`：按鍵、滑鼠、十筆列（`syncStrokebar()`：序章與教程加 `guide`，只亮下一鍵）、HUD（三維的眼觀六路進度）、`strokeSvg()`／`inkSvg()`（毛筆輪廓的 SVG、描紅遮罩）、序章面板 `renderPrologue()`（`nextKey()`、`seqHtml(seq, k, guide)`）、四維樣板鈕 `btn-4d`、教程框、升維卡 `showDimCard()`、關卡卡 `showLevelCard()`、成就 `renderAchRow()` 與跳出卡、筆跡欄、字帖列、三選一、字帖、筆陣圖、網址參數、`window.ZHAN`。
- 測試：`scripts/smoke.mjs`（開頭掛 `window.T` 小工具：`quiet(關)`／`quietLine()`／`quietSpace(胞)`／`quietHyper()` 清場並凍結出陣、`put()` 擺一個成形的敵、`S()` 寫一筆、`achs` 收成就）；`scripts/autoplay.mjs`（機器人快轉跑整卷，含第四章；`[從第幾章起]` 給 4 就單打四維）；`scripts/font-check.py`。
