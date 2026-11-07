# 筆走龍蛇（封存的成就）

v0.10 加的第十五個成就，v0.10.1 收進這裡、不放在遊戲裡。使用者的話：「筆走龍蛇這個遊戲暫時先存進庫裡，我們先把目前兩款遊戲做好做精。」

**這是什麼**：四息內寫成三個三筆以上的字就得（二維的成招、二維到四維的正字都算；一維的正字走 `line.js` 自己的 `zheng()`，不算）。量的是手速。

**為什麼先收起來**（v0.10 規格書 §2.27 記下的缺口）：門檻（四息三字）是估的，沒有真人量過；「大」這種會等提筆的字要多等一下，同樣的手速寫不同的字，難易差很多。要拿它回來，先找人試幾局，看門檻落在哪裡才不會是「只有機器人拿得到」或「隨手就拿到」。

**存檔不用動**：玩家在 v0.10 得過的「筆走龍蛇」仍記在 `xieyi.zhan.ach` 裡，只是清單不列它（清單照 `R.ACH_ORDER` 列，`award()` 遇到 `R.ACH` 沒有的名字直接不給）。放回來以後，得過的人自然又看得到。

## 放回來的步驟

1. `src/rules.js`：`R.ACH` 加回

   ```js
   '筆走龍蛇': { en: 'Dragons and Snakes', desc: '四息內寫成三個三筆以上的字（成招、正字都算）', descEn: 'Write three characters of three strokes or more within four seconds (casts and corrections both count)' },
   ```

   `R.ACH_ORDER` 照 v0.10 的位置放在「毫髮無傷」之後、「眼觀六路」之前；`R.ACH_ORDER` 下面加回

   ```js
   R.ACH_FAST = { n: 3, t: 4, min: 3 };   // 筆走龍蛇：t 息內寫成 n 個 min 筆以上的字
   ```

   `ACH_JA` 加回

   ```js
   '筆走龍蛇': ['竜蛇の筆', '四秒のうちに三画以上の字を三つ書く（技でも正すのでも）'],
   ```

2. `src/game.js`：`zheng(e)` 裡 `SFX.zheng();` 的下一行、`cast(ch)` 裡 `SFX.cast(seq.length);` 的下一行各加 `this.quick(e.t);`／`this.quick(ch);`，並加回這個方法：

   ```js
   // 筆走龍蛇：R.ACH_FAST.t 息內寫成 R.ACH_FAST.n 個 min 筆以上的字（成招、正字都算；一維的正字不經過這裡）
   quick(ch) {
     const F = R.ACH_FAST, seq = R.SEQ[ch]; if (!seq || seq.length < F.min) return;
     const q = this.quickT = (this.quickT || []).filter(t => this.t - t <= F.t); q.push(this.t);
     if (q.length >= F.n) this.award('筆走龍蛇');
   }
   ```

   v0.10.1 起一維最後一段（合）是三筆的字；要讓它也算，`src/line.js` 的 `zheng()` 裡加 `g.quick(t.t);`。

3. `scripts/smoke.mjs`：成就數量那條改回十五個（`R.ACH_ORDER` 的字串照新的順序），`v010-ach` 那一段加回

   ```js
   // 筆走龍蛇：四息內三個三筆以上的字
   drop('筆走龍蛇'); quiet(0); g.quickT = [];
   g.quick('二'); g.quick('十'); g.quick('人');
   ok('筆走龍蛇: two-stroke characters do not count', !Game.achs()['筆走龍蛇']);
   g.quick('大'); g.t += 3; g.quick('口'); g.t += 2; g.quick('寸');
   ok('…three three-stroke characters spread over five seconds do not either', !Game.achs()['筆走龍蛇']);
   g.t += 1; g.quick('才');
   ok('…but three within four seconds do', !!Game.achs()['筆走龍蛇']);
   ```

4. 跑 `node scripts/spec-tables.mjs`（§11 的成就表）、冒煙測試；`docs/SPEC.md` §2.27、§11 與 `CLAUDE.md` 裡的成就數一起改。
