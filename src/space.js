// space.js —— 三維：正方體與超正方體的八個胞。每一關是一個正方體（x、y、z 各 14 格，y 往下）；鏡頭在人後面，望向深處。
// 上下左右（方向鍵、WASD）在紙面上走，Q 向前、E 後退（空白、B 也行）。筆只打「你這一張紙」（前後 slice 以內）上的敵；
// 寫出敵身上的字，字飛過去把它正了。第一個正方體寫完，才看出它是超正方體的一個胞；其餘七個胞照先天八卦，各有各的變化：
// 雷（落雷）、水（水氣看不遠、走得慢）、山（兩道帶洞的牆）、風（把人吹偏）、火（一段深度燒起來）、澤（鏡像）、天（塗與四面字盾）。
// 四維（第四章樣板）也在這裡：每個東西多一個 w；畫面是你那個 w 的三維截面，別的 w 上的敵畫成影子；Y／U 走 w。
(function () {
  'use strict';
  const U = window.U, R = window.R, S = R.SPACE, H = R.HYPER;
  const X = S.X, Y = S.Y, Z = S.Z;
  const hyper = (g) => g.dim === 4;
  const dw = (g, e) => (hyper(g) ? (e.w || 0) - (g.p.w || 0) : 0);   // 與人在 w 上差多遠
  const dist4 = (g, e) => Math.hypot(e.x - g.p.x, e.y - g.p.y, e.z - g.p.z, dw(g, e));
  const INK = '28,26,23', FOE = '52,24,20', RED = '180,57,42', GOLD = '196,150,52', WATER = '74,111,143';
  const pick = (s) => s[Math.floor(Math.random() * s.length)];
  const NEAR = 0.6, VIEW_KEYS = ['yaw', 'pitch', 'dist', 'zoom', 'follow', 'ahead', 'followZ', 'cz'];   // 鏡頭前這麼近的不畫；視角慢慢換的那幾個數
  const tracePoly = (ctx, q) => { ctx.beginPath(); for (let i = 0; i < q.length; i++) i ? ctx.lineTo(q[i][0], q[i][1]) : ctx.moveTo(q[i][0], q[i][1]); ctx.closePath(); };

  // ---------- 超正方體（正八胞體） ----------
  // 十六個頂點 (±1, ±1, ±1, ±1)、三十二條稜、八個胞（某一軸固定為 ±1 的那八個頂點）。
  // 鏡頭看的方向是 w：w = −1 的胞投影成裡面的小正方體，w = +1 的是外面的大正方體，其餘六個是夾在中間的斜台。
  // 換胞時把超正方體在「那一軸與 w」的平面上轉 90 度，讓下一個胞轉到裡面（你所在的位置）——四維的人就是這樣翻過去的。
  const AX = { x: 0, y: 1, z: 2, w: 3 };
  const TESS = {
    V: [], E: [],
    init() {
      for (let i = 0; i < 16; i++) TESS.V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
      for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) { const j = i ^ (1 << b); if (j > i) TESS.E.push([i, j, b]); }
    },
    I() { return [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]; },
    // 平面上一堆點的凸包（單調鏈），填胞用
    hull(pts) {
      const P = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lo = [], up = [];
      for (const q of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
      for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
      return lo.slice(0, -1).concat(up.slice(0, -1));
    },
    mul(A, B) { const C = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) C[i][j] += A[i][k] * B[k][j]; return C; },
    rot(b, th) { const M = TESS.I(), c = Math.cos(th), s = Math.sin(th); M[b][b] = c; M[b][3] = -s; M[3][b] = s; M[3][3] = c; return M; },   // 在 (b, w) 平面上轉
    apply(M, v) { return [0, 1, 2, 3].map(i => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2] + M[i][3] * v[3]); },
    // 從胞 i−1 翻到胞 i：哪一個平面、轉多少
    step(M, def) {
      const a = AX[def.cell[0]], v = TESS.apply(M, [0, 1, 2, 3].map(k => (k === a ? def.cell[1] : 0)));
      let b = 0; for (let k = 0; k < 3; k++) if (Math.abs(v[k]) > Math.abs(v[b])) b = k;
      return { b, th: -Math.sign(v[b]) * Math.PI / 2 };
    },
    // 寫到第 i 個胞時超正方體的朝向（從坤起一步一步翻過來）
    orient(i) {
      let M = TESS.I();
      for (let j = 1; j <= i; j++) { const st = TESS.step(M, S.CELLS[j]); M = TESS.mul(TESS.rot(st.b, st.th), M).map(r => r.map(x => Math.round(x))); }
      return M;
    },
    // 畫：四維 → 三維（w 方向的透視）→ 二維；cur 是你所在的胞（紅），done 是寫完的（金），可以標上卦名
    draw(r, ctx, cx, cy, size, M, o) {
      o = o || {};
      const spin = o.spin || 0, tilt = 0.42, cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
      const proj = (v) => {
        const q = TESS.apply(M, v), k4 = 2.6 / (2.6 - q[3]);
        let x = q[0] * k4, y = q[1] * k4, z = q[2] * k4;
        [x, z] = [x * cs + z * sn, -x * sn + z * cs];
        [y, z] = [y * ct - z * st, y * st + z * ct];
        const k3 = 6 / (6 + z);
        return [cx + x * k3 * size, cy + y * k3 * size, z];
      };
      const P = TESS.V.map(proj), al = o.alpha === undefined ? 1 : o.alpha, rv = o.reveal === undefined ? 1 : o.reveal;   // reveal：其餘的稜慢慢浮現
      const inCell = (e, c) => { const a = AX[c.cell[0]]; return e[2] !== a && TESS.V[e[0]][a] === c.cell[1]; };
      const cur = o.cur !== undefined ? S.CELLS[o.cur] : null, done = (o.done || []).map(i => S.CELLS[i]);
      ctx.lineCap = 'round';
      // fill：寫完的胞填一層淡金（所在的胞淡紅）；八個都填滿，超正方體就合起來了
      if (o.fill) for (const c of done.concat(cur ? [cur] : [])) {
        const a = AX[c.cell[0]], h = TESS.hull(P.filter((_, i) => TESS.V[i][a] === c.cell[1]));
        ctx.fillStyle = 'rgba(' + (c === cur ? RED : GOLD) + ',' + (c === cur ? 0.1 : o.fillA || 0.13) * al + ')';
        ctx.beginPath(); h.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill();
      }
      for (const e of TESS.E) {
        const a = P[e[0]], b = P[e[1]], isCur = cur && inCell(e, cur), isDone = done.some(c => inCell(e, c));
        ctx.strokeStyle = isCur ? 'rgba(' + RED + ',' + 0.95 * al + ')' : isDone ? 'rgba(' + GOLD + ',' + 0.7 * al + ')' : 'rgba(' + INK + ',' + 0.32 * al * rv + ')';
        ctx.lineWidth = isCur ? U.clamp(size * 0.035, 2, 5) : U.clamp(size * 0.016, 1, 3);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      for (const v of P) { ctx.fillStyle = 'rgba(' + INK + ',' + 0.5 * al * rv + ')'; ctx.beginPath(); ctx.arc(v[0], v[1], U.clamp(size * 0.025, 1.2, 4), 0, 7); ctx.fill(); }
      if (o.labels) for (let i = 0; i < S.CELLS.length; i++) {
        const c = S.CELLS[i], a = AX[c.cell[0]], q = proj(a === 3 && c.cell[1] > 0 ? [0, -1.15, 0, 1] : [0, 1, 2, 3].map(k => (k === a ? c.cell[1] : 0)));   // 外面那個胞的中心投影到正中，跟裡面的重疊：標在它的頂面
        const on = o.cur === i, dn = (o.done || []).indexOf(i) >= 0;
        r.glyph(ctx, c.name, q[0], q[1], Math.max(13, size * (on ? 0.32 : 0.2)), 'rgba(' + (on ? RED : dn ? GOLD : INK) + ',' + (on ? 1 : 0.55 * rv) * al + ')');
      }
    },
  };
  TESS.init();

  const SPACE = {
    TESS,
    def(g) { const i = g.space ? g.space.i : (g.run ? g.run.page : 0); return hyper(g) ? H.levels[i] || H.levels[0] : S.CELLS[i] || S.CELLS[0]; },   // 四維 v0.10 分三段
    boss(g) { return hyper(g) ? H.boss : S.boss; },
    start(g, i) {
      const p = g.p, def = hyper(g) ? H.levels[i] || H.levels[0] : S.CELLS[i];
      p.x = X / 2; p.y = Y / 2; p.z = S.startZ; p.w = hyper(g) ? H.N / 2 : 0; p.fx = 1; p.fy = 0;
      g.space = { i, def, wave: -1, introT: 1.6, queue: [], spawnT: 0, orbs: [], sheets: [], bolts: [], fires: [], boltT: 2.2, fireT: 2.4, wind: [0, 0], windT: 0, done: false };
      // v0.13.4 這一關寫得出的字先挑好一小組（四筆五個、五筆四個；十三筆開時各多兩個帶 I O P 的）：關頭的筆順教程與「字表」照這一組教，
      // 敵身上的字也只從這一組出。寫成其中任何一個，寫過的虛筆才落實（使用者：玩家不能只靠單筆禦敵）
      const take = (pool, n) => { const a = [...pool]; for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); const t = a[k]; a[k] = a[j]; a[j] = t; } return a.slice(0, n).join(''); };
      const sp = g.space, xo = g.extraOn && g.extraOn();
      sp.p4 = take(S.chars4, 5); sp.p5 = take(S.chars5, 4); sp.p4x = xo ? take(S.chars4x, 2) : ''; sp.p5x = xo ? take(S.chars5x, 2) : '';
      sp.chars = [...sp.p4, ...sp.p4x, ...sp.p5, ...sp.p5x];
      g.tessM = TESS.orient(Math.min(i, S.CELLS.length - 1));
      g.emit('page', SPACE.info(g));
    },
    info(g) { const sp = g.space, d = sp.def; return { loop: g.run.loop, dim: g.dim, page: sp.i, name: d.name + ' · ' + d.nat, lore: d.lore, waves: d.waves.length, wave: Math.max(0, sp.wave), boss: !!d.boss }; },
    // 換胞的轉場：記下從哪個朝向、在哪個平面上轉多少
    roll(g, i) { const M = TESS.orient(i - 1), st = TESS.step(M, S.CELLS[i]); g.tess = { from: M, b: st.b, th: st.th, to: i }; },

    // ---------- 出生 ----------
    spawn(g, kind, o) {
      o = o || {};
      const p = g.p, base = S[kind === 'shield' ? 'float' : kind] || {}, mul = g.foeMul('hp');
      const ch = o.ch || (kind === 'dot' ? '丶' : '');
      const e = {
        id: g.nextId++, kind, t: ch, seq: R.SEQ[ch] || '', x: o.x !== undefined ? o.x : U.rand(1.5, X - 1.5), y: o.y !== undefined ? o.y : U.rand(1.5, Y - 1.5),
        z: o.z !== undefined ? o.z : U.clamp(p.z + U.rand(6, 10), p.z + 3, Z - 0.6), r: base.r || 0.6, hp: (base.hp || 30) * mul, hpMax: (base.hp || 30) * mul, live: true,
        spawnT: o.form !== undefined ? o.form : 0.8, flash: 0, touchCd: 0, cd: U.rand(1, 2.5), kx: 0, ky: 0, slowT: 0, stunT: 0, rootT: 0, fearT: 0,
        d: { dim: kind === 'dot' ? 0 : kind === 'boss' ? 3 : 2, ink: 0 }, wob: Math.random() * 10,
        w: o.w !== undefined ? o.w : hyper(g) ? U.clamp(p.w + (Math.random() < 0.5 ? -1 : 1) * U.rand(1.5, 5.5), 0.5, H.N - 0.5) : 0,   // 四維：多半出生在別的 w 上
      };
      if (kind === 'boss') {
        const B = SPACE.boss(g);
        Object.assign(e, { t: '塗', seq: '', x: X / 2, y: Y / 2, z: Math.min(Z - 1.5, p.z + 9), w: hyper(g) ? U.clamp(p.w + 3, 0.5, H.N - 0.5) : 0, r: 1.6, hp: B.hp * mul, hpMax: B.hp * mul, shields: [], exposedT: 0, atkT: 2.5, spawnCd: B.spawn, sweepT: 6, spin: 0 });
        g.boss = e;
        g.foes.push(e);
        for (let i = 0; i < B.shields; i++) SPACE.addShield(g, e);
        return e;
      }
      if (o.still) e.still = true;   // v0.13.13 第三章的教程：站著不動的練習靶
      if (o.wNear) e.wNear = o.wNear;   // v0.13.16 第四章教程「太遠的字」：前後上下左右不動，只沿 w 靠過來，離你這一層還有 wNear 格就停（一直是影子）
      if (o.tut) e.tut = true;
      g.foes.push(e);
      return e;
    },
    addShield(g, b) {
      const s = SPACE.spawn(g, 'shield', { ch: SPACE.pickChar(g, S.chars5), x: b.x, y: b.y, z: b.z, w: b.w, form: 0.4 });
      s.boss = b; s.ang = Math.random() * Math.PI * 2; s.hp = s.hpMax = 1e9; s.r = 0.6;
      s.wOff = hyper(g) ? [-3, 3, 0, -1.5, 1.5][b.shields.length % 5] : 0;   // 四維：字盾散在不同的 w 上
      b.shields.push(s);
      return s;
    },
    pickChar(g, pool) {   // 同時在場的字不重複，免得一筆同時正兩個
      // v0.11 十三筆：通透、爐火純青的三維、四維，三成的字換成帶 I O P 筆的字（四筆、五筆各有一池）
      const sp = g.space, four = pool === S.chars4, five = pool === S.chars5;
      const base = four && sp && sp.p4 ? sp.p4 : five && sp && sp.p5 ? sp.p5 : pool;   // v0.13.4 只從這一關挑好的那一組出
      let use = base;
      if (g.extraOn && g.extraOn()) { const x = four ? (sp && sp.p4x) || S.chars4x : five ? (sp && sp.p5x) || S.chars5x : ''; if (x && Math.random() < R.EXTRA.share) use = x; }
      // v0.13.22 挑的那一池的字都在場上了，換另一池挑：十三筆那一池每關只有兩個字，四維三面字盾都抽到它時第三面一定重複（通透 2.4%、三維乾四面 8.3%），
      // 字帖的條又擋著重複的那一面、要等條跑完（冒煙測試抓到）；兩池都用完才照舊重複
      const used = new Set(g.foes.filter(f => f.live).map(f => f.t)), free = (q) => [...q].filter(c => !used.has(c));
      const f = free(use), alt = use === base ? [] : free(base);
      return f.length ? pick(f) : alt.length ? pick(alt) : pick(use);
    },

    // ---------- 每幀 ----------
    update(g, dt) {
      const sp = g.space, def = sp.def, p = g.p;
      // 人：上下左右照舊，Q 向前、E 後退；水裡走得慢，風把人吹偏，山的牆擋住前後
      const t3 = !!(g.tutor && (g.tutor.kind === 't3' || g.tutor.kind === 't4'));   // v0.13.13 第三章的教程：練走的時候這一關的水、風、山、雷火先停（再看一次時也是；v0.13.15 第四章的教程也是）
      const [ix, iy] = g.inputDir(), iz = g.inputDepth(), iw = g.inputW(), slow = t3 ? 1 : def.slow || 1, z0 = p.z, x0 = p.x, y0 = p.y;
      if (ix || iy) { const n = U.norm(ix, iy); p.fx = n[0]; p.fy = n[1]; }
      if (p.dashT > 0) { p.dashT -= dt; p.x += p.dashDir[0] * S.dashSpd * dt; p.y += p.dashDir[1] * S.dashSpd * dt; p.z += p.dashDir[2] * S.dashSpd * dt; if (hyper(g)) p.w += (p.dashDir[3] || 0) * S.dashSpd * dt; }
      else if (p.flatT <= 0) {
        if (ix || iy) { const n = U.norm(ix, iy); p.x += n[0] * S.speed * slow * dt; p.y += n[1] * S.speed * slow * dt; }
        p.z += iz * S.depthSpeed * slow * dt;
        if (hyper(g)) p.w += iw * H.wSpeed * dt;
      }
      if (hyper(g)) p.w = U.clamp(p.w, 0, H.N);
      if (def.wind && !t3) { p.x += sp.wind[0] * dt; p.y += sp.wind[1] * dt; }
      if (def.walls && !t3) for (const w of def.walls) if ((z0 - w.z) * (p.z - w.z) < 0 || Math.abs(p.z - w.z) < 0.3) {
        if (!SPACE.inHole(p, w.hole)) p.z = z0 < w.z ? Math.min(p.z, w.z - 0.3) : Math.max(p.z, w.z + 0.3);
      }
      p.x = U.clamp(p.x, p.r, X - p.r); p.y = U.clamp(p.y, p.r, Y - p.r); p.z = U.clamp(p.z, 0, Z - 2);
      // 眼觀六路：三維裡交手的時候，上下左右前後六個方向各走了多少
      if (g.dim === 3 && sp.wave >= 0 && !g.tutor && g.foes.some(e => e.live)) {
        const six = g.run.six || (g.run.six = [0, 0, 0, 0, 0, 0]), d = [p.x - x0, p.y - y0, p.z - z0];
        for (let k = 0; k < 3; k++) six[k * 2 + (d[k] >= 0 ? 0 : 1)] += Math.abs(d[k]);
        if (six.every(v => v >= R.SIX.each)) g.award('眼觀六路');
      }
      g.slowT = Math.max(0, g.slowT - dt);
      const fdt = dt * (g.slowT > 0 ? g.slowK : 1);
      for (const e of g.foes.slice()) if (e.live) SPACE.foe(g, e, fdt, dt);
      SPACE.orbs(g, fdt);
      SPACE.sheets(g, fdt);
      if (!t3) SPACE.twists(g, fdt);
      SPACE.flies(g, dt);
      if (g.state !== 'play') return;
      // 出陣（教程跑著時不出陣、不算這一關寫完：十三筆在關頭教，第三章的教程「再看一次」時打到一半也會叫）
      if (g.tutor) return;
      if (sp.introT > 0) { sp.introT -= dt; if (sp.introT <= 0) SPACE.nextWave(g); return; }   // 教十三筆的時候這一關還沒開打
      if (sp.queue.length) {
        sp.spawnT -= dt;
        if (sp.spawnT <= 0) { const q = sp.queue.shift(); SPACE.spawn(g, q.kind, { ch: q.kind === 'dot' ? '丶' : SPACE.pickChar(g, q.pool) }); sp.spawnT = q.kind === 'dot' ? 0.35 : S.spawnGap; }
      } else if (sp.wave < def.waves.length - 1) {
        if (g.foes.filter(e => e.live).length <= 2) sp.introT = 1.0;
      } else if (!sp.done && !g.boss && !g.foes.some(e => e.live)) SPACE.settle(g);
      if (sp.done) { sp.doneT -= dt; if (sp.doneT <= 0) SPACE.go(g); return; }   // v0.13.26 寫完了：停一息、蓋印，再轉場（胞、段、章都一樣）
      // 維：這一章寫到哪裡（八個胞；四維樣板只有一關）
      let k = (sp.wave + 0.5) / def.waves.length;
      if (g.boss) { const b = g.boss, B = SPACE.boss(g); k = (def.waves.length - 1 + (B.shields - b.shields.length) / (B.shields + 1) * 0.5 + (1 - b.hp / b.hpMax) * 0.5) / def.waves.length; if (!hyper(g)) k = k * def.waves.length; }
      p.wei = Math.min(99, Math.max(p.wei, (sp.i + Math.min(1, k)) / (hyper(g) ? H.levels.length : S.CELLS.length) * 100));
    },
    // v0.13.26 一胞、一段寫完（使用者：每一處都蓋印）：最後一個敵倒下，停 S.settle 息、在你這一張紙上蓋印（vivid.js），再轉場——同二維一關寫完那一息。
    // 這一息仗已經打完：射出來的墨在空中散掉（四維別的 w 上的不冒墨花）、降維撤掉、雷與火不再落（同塗倒下那一刻），人不挨打（game.invuln）；
    // 走、寫照舊（寫了也打不到什麼）。下一關開頭墨補滿、字帖的條歸零，這一息帶不過去
    settle(g) {
      const sp = g.space, p = g.p; sp.done = true; sp.doneT = S.settle;
      for (const o of sp.orbs) if (!hyper(g) || Math.abs((o.w || 0) - p.w) <= H.wSlice) g.parts.push({ x: o.x, y: o.y, z: o.z, vx: 0, vy: -1, t: 0, life: 0.4, s: 0.2, k: 'ink' });
      sp.orbs = []; sp.sheets = []; sp.bolts = []; sp.fires = [];
    },
    go(g) { if (hyper(g)) g.hyperClear(); else g.cellClear(); },
    nextWave(g) {
      const sp = g.space, w = sp.def.waves[++sp.wave], cnt = g.foeMul('count');
      sp.queue = [];
      if (w.boss) { const b = SPACE.spawn(g, 'boss'); g.emit('toast', { s: hyper(g) ? '塗來了：字盾散在不同的 w 上，看影子寫掉它們' : '塗來了：先寫掉它的四面字盾', k: 'red', at: { meet: b } }); }
      else {
        for (let i = 0; i < Math.round((w.float || 0) * cnt); i++) sp.queue.push({ kind: 'float', pool: S.chars4 });
        for (let i = 0; i < Math.round((w.shoot || 0) * cnt); i++) sp.queue.push({ kind: 'shoot', pool: S.chars5 });
        for (let i = 0; i < Math.round((w.dots || 0) * cnt); i++) sp.queue.push({ kind: 'dot' });
        U.shuffle(sp.queue);
        sp.spawnT = 0.2;
      }
      g.emit('page', SPACE.info(g));
    },

    foe(g, e, fdt, dt) {
      const p = g.p, K = g.foeMul('spd');
      e.flash = Math.max(0, e.flash - dt);
      if (e.spawnT > 0) { e.spawnT -= fdt; return; }
      if (e.doomed) return;
      e.slowT = Math.max(0, e.slowT - fdt); e.stunT = Math.max(0, e.stunT - fdt); e.rootT = Math.max(0, e.rootT - fdt);
      e.touchCd = Math.max(0, e.touchCd - fdt); e.cd = Math.max(0, e.cd - fdt);
      e.x += e.kx * fdt; e.y += e.ky * fdt; const dk = Math.exp(-8 * fdt); e.kx *= dk; e.ky *= dk;
      const slow = (e.slowT > 0 ? 0.6 : 1) * K, frozen = e.stunT > 0 || e.rootT > 0;
      if (e.kind === 'float' || e.kind === 'dot') {
        const B = S[e.kind], d3 = dist4(g, e);
        if (!frozen && (!e.still || e.wNear) && hyper(g)) { const ww = dw(g, e); if (!e.wNear || Math.abs(ww) > e.wNear) e.w -= Math.sign(ww) * Math.min(H[e.kind].wspd * slow, Math.abs(ww) * 2) * fdt; }   // 四維：也沿 w 靠過來（教程的靶不動，連 w 也不動：v0.13.15；v0.13.16 wNear 的只沿 w 靠過來）
        if (!frozen && !e.still && d3 > 0.9) {
          const wob = e.kind === 'dot' ? Math.sin(g.t * 3 + e.wob) * 0.8 : 0;
          const [nx, ny] = U.norm(p.x - e.x + wob, p.y - e.y - wob);
          const side = (B.side || B.spd) * slow, fwd = B.spd * slow;
          e.x += nx * Math.min(side, Math.hypot(p.x - e.x, p.y - e.y) * 2) * fdt; e.y += ny * Math.min(side, Math.hypot(p.x - e.x, p.y - e.y) * 2) * fdt;
          e.z += Math.sign(p.z - e.z) * Math.min(fwd, Math.abs(p.z - e.z) * 2) * fdt;
        }
        if (d3 < e.r + p.r + 0.25 && e.touchCd <= 0) { if (g.hurt(B.touch, e.kind)) { e.touchCd = B.touchCd; if (e.kind === 'dot') SPACE.splat(g, e); } }   // v0.13.17 墨點咬一口就散
      } else if (e.kind === 'shoot') {
        const B = S.shoot, fog = g.space.def.fog, want = Math.min(Z - 0.8, p.z + (fog ? fog - 1.2 : 8));   // 水氣裡停在看得見的地方，不然寫不到它
        if (!frozen) {
          e.z += U.clamp(want - e.z, -1, 1) * B.spd * slow * fdt;
          const a = g.t * 0.5 + e.wob, tx = U.clamp(p.x + Math.cos(a) * 4, 1, X - 1), ty = U.clamp(p.y + Math.sin(a) * 3, 1, Y - 1);
          e.x += (tx - e.x) * 0.6 * fdt; e.y += (ty - e.y) * 0.6 * fdt;
        }
        if (!frozen && hyper(g)) e.w += U.clamp((p.w + Math.sin(g.t * 0.4 + e.wob) * 2.5) - e.w, -1, 1) * 0.6 * fdt;
        if (e.cd <= 0 && !frozen) { e.cd = B.every / K; SPACE.fire(g, e, p.x, p.y, p.z, B.orb, B.dmg); }
      } else if (e.kind === 'shield') {
        const b = e.boss; if (!b || !b.live) { e.live = false; g.dropFoe(e); return; }
        e.ang += fdt * 0.9;   // 繞著塗轉
        const i = b.shields.indexOf(e), n = Math.max(3, b.shields.length);
        e.x = b.x + Math.cos(e.ang + i * Math.PI * 2 / n) * 3.8; e.y = b.y + Math.sin(e.ang + i * Math.PI * 2 / n) * 2.8; e.z = b.z - 0.8; e.w = U.clamp(b.w + (e.wOff || 0), 0, H.N);
      } else if (e.kind === 'boss') SPACE.bossAct(g, e, fdt, frozen);
      e.x = U.clamp(e.x, 0.3, X - 0.3); e.y = U.clamp(e.y, 0.3, Y - 0.3); e.z = U.clamp(e.z, 0, Z); if (hyper(g)) e.w = U.clamp(e.w, 0, H.N);
    },
    bossAct(g, b, fdt, frozen) {
      const p = g.p, B = SPACE.boss(g), K = g.foeMul('spd');
      b.spin += fdt;
      const exposed = b.shields.length === 0;
      // 走：有盾時遠遠地繞；盾掉光了就壓過來，讓你打得到
      const wantZ = exposed ? p.z + 1.2 : Math.min(Z - 1, p.z + 9), wantX = exposed ? p.x : X / 2 + Math.sin(b.spin * 0.4) * 3.5, wantY = exposed ? p.y : Y / 2 + Math.cos(b.spin * 0.5) * 2.5;
      if (!frozen) { b.z += U.clamp(wantZ - b.z, -1, 1) * (exposed ? 2.2 : 1.2) * fdt; b.x += (wantX - b.x) * 0.5 * fdt; b.y += (wantY - b.y) * 0.5 * fdt; }
      if (!frozen && hyper(g)) {   // 四維：露出來時在 w 上慢慢晃，要追著它對齊 w 才打得到
        const wantW = exposed ? p.w + Math.sin(b.spin * 0.7) * 2.2 : U.clamp(p.w + 3 * Math.sin(b.spin * 0.3), 1, H.N - 1);
        b.w += U.clamp(wantW - b.w, -1, 1) * 1.2 * fdt;
      }
      if (exposed) {
        b.exposedT += fdt;
        if (b.exposedT > B.regrow) { b.exposedT = 0; SPACE.addShield(g, b); g.emit('toast', { s: '塗又長出一個字盾', k: 'red', at: { meet: b } }); }
        if (dist4(g, b) < b.r + p.r && b.touchCd <= 0) { if (g.hurt(10, 'boss')) b.touchCd = 1.2; }
      }
      b.atkT -= fdt;
      if (b.atkT <= 0) {   // 甩墨：幾團墨朝人飛
        b.atkT = B.every / K;
        for (let i = 0; i < B.volley; i++) SPACE.fire(g, b, p.x + U.rand(-2.5, 2.5), p.y + U.rand(-2, 2), p.z, 6, 10, p.w);
        SFX.fling();
      }
      if (!exposed) b.spawnCd -= fdt;   // 盾掉光的那段時間不召喚：專心打它
      if (b.spawnCd <= 0) { b.spawnCd = B.spawn; if (g.foes.filter(f => f.kind === 'float').length < 3) for (let i = 0; i < B.spawnN; i++) SPACE.spawn(g, 'float', { ch: SPACE.pickChar(g, S.chars4), x: U.clamp(b.x + U.rand(-3, 3), 1, X - 1), y: U.clamp(b.y + U.rand(-2, 2), 1, Y - 1), z: b.z - 1 }); }
      b.sweepT -= fdt;
      if (b.sweepT <= 0) {
        b.sweepT = B.sweep / K;
        const h = B.hole, x0 = U.rand(0.5, X - h - 0.5), y0 = U.rand(0.5, Y - h - 0.5);
        if (hyper(g)) {   // 四維的降維：一整個三維的體沿 w 壓過來，只留一個方盒子形的洞（x、y、z 都要對準）
          const z0 = U.clamp(p.z - h / 2 + U.rand(-1, 1), 0, Z - 2 - h), from = p.w < H.N / 2 ? H.N + 0.5 : -0.5;
          g.space.sheets.push({ axis: 'w', w: from, dir: from > p.w ? -1 : 1, speed: B.sweepSpd, hole: [x0, y0, x0 + h, y0 + h], z0, z1: z0 + h, warn: 1.6, dmg: 30, hit: false });
          g.emit('toast', { s: '降維：一整個立體沿 w 壓過來，躲進金色的方盒子', k: 'red', at: { ev: [x0 + h / 2, y0 + h / 2, z0 + h / 2] } });   // 題字：貼在那個方盒子上（v0.13.10）
        } else {   // 降維：一整張紙壓過來，只留一個洞
          const s = { z: b.z - 1, speed: B.sweepSpd, hole: [x0, y0, x0 + h, y0 + h], warn: 1.4, dmg: 30, hit: false };
          g.space.sheets.push(s);
          g.emit('toast', { s: '降維：一整張紙壓過來，躲進那個洞', k: 'red', at: { ev: () => (s.dead || s.z < g.p.z ? null : [x0 + h / 2, y0 + h / 2, s.z]) } });   // 題字：貼在那個洞上，跟著紙壓過來
        }
        SFX.sweep();
      }
    },
    fire(g, from, tx, ty, tz, spd, dmg, tw) {
      const dww = hyper(g) ? (tw !== undefined ? tw : g.p.w) - (from.w || 0) : 0, dx = tx - from.x, dy = ty - from.y, dz = tz - from.z, l = Math.hypot(dx, dy, dz, dww) || 1;
      g.space.orbs.push({ x: from.x, y: from.y, z: from.z - 0.5, w: from.w || 0, vx: dx / l * spd, vy: dy / l * spd, vz: dz / l * spd, vw: dww / l * spd, r: 0.35, dmg, life: 7 });
    },
    inHole(p, h) { return p.x > h[0] + p.r * 0.5 && p.x < h[2] - p.r * 0.5 && p.y > h[1] + p.r * 0.5 && p.y < h[3] - p.r * 0.5; },
    orbs(g, dt) {
      const p = g.p, sp = g.space, walls = sp.def.walls || [];
      for (const o of sp.orbs) {
        const z0 = o.z;
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.w += (o.vw || 0) * dt; o.life -= dt;
        for (const w of walls) if ((z0 - w.z) * (o.z - w.z) <= 0 && !SPACE.inHole({ x: o.x, y: o.y, r: 0 }, w.hole)) o.dead = true;   // 山擋住了
        if (o.dead) continue;
        if (p.noT > 0 && dist4(g, o) < 1.3) o.dead = true;
        else if (dist4(g, o) < o.r + p.r && g.hurt(o.dmg, 'orb')) o.dead = true;
        if (o.life <= 0 || o.z < p.z - 6 || o.z < -1) o.dead = true;
      }
      sp.orbs = sp.orbs.filter(o => !o.dead);
    },
    sheets(g, dt) {
      const p = g.p, sp = g.space;
      for (const s of sp.sheets) {
        if (s.warn > 0) { s.warn -= dt; continue; }
        if (s.axis === 'w') {   // 四維：沿 w 壓過來的立體
          const w0 = s.w; s.w += s.dir * s.speed * dt;
          if (!s.hit && (w0 - p.w) * (s.w - p.w) <= 0) {
            const inBox = SPACE.inHole(p, s.hole) && p.z > s.z0 && p.z < s.z1;
            s.inBox = inBox;   // 第四章的教程看這個（v0.13.15）
            if (!inBox && g.hurt(s.dmg, 'sweep')) s.hit = true;
            if (inBox) g.text('過', p.x, p.y - 1, 'gold', p.z);
            s.passed = true;
          }
          if (s.w < -1 || s.w > H.N + 1) s.dead = true;
          continue;
        }
        const z0 = s.z; s.z -= s.speed * dt;
        if (!s.hit && z0 >= p.z && s.z < p.z) {   // 紙壓過人的那一刻：在洞裡就沒事
          const inHole = SPACE.inHole(p, s.hole);
          if (!inHole && g.hurt(s.dmg, 'sweep')) s.hit = true;
          if (inHole) g.text('過', p.x, p.y - 1, 'gold', p.z);
        }
        if (s.z < p.z - 9) s.dead = true;
      }
      sp.sheets = sp.sheets.filter(s => !s.dead);
    },
    // 各個胞的變化：雷、風、火
    twists(g, dt) {
      const p = g.p, sp = g.space, def = sp.def, K = g.foeMul('spd'), fighting = sp.wave >= 0 && g.foes.some(e => e.live);
      if (def.thunder) {
        const T = def.thunder;
        sp.boltT -= dt;
        if (sp.boltT <= 0 && fighting) { sp.boltT = T.every / K; sp.bolts.push({ x: U.clamp(p.x + U.rand(-1.2, 1.2), 1, X - 1), y: U.clamp(p.y + U.rand(-1.2, 1.2), 1, Y - 1), r: T.r, warn: T.warn, t: 0 }); }
        for (const b of sp.bolts) {
          if (b.warn > 0) { b.warn -= dt; if (b.warn <= 0) { b.t = 0; SFX.boom(); if (U.dist(p.x, p.y, b.x, b.y) < b.r + p.r * 0.5) g.hurt(T.dmg, 'thunder'); g.shake = Math.max(g.shake, 0.25); } continue; }
          b.t += dt; if (b.t > 0.35) b.dead = true;
        }
        sp.bolts = sp.bolts.filter(b => !b.dead);
      }
      if (def.wind) {
        sp.windT -= dt;
        if (sp.windT <= 0) { sp.windT = def.wind.every; const a = Math.random() * Math.PI * 2; sp.wind = [Math.cos(a) * def.wind.spd, Math.sin(a) * def.wind.spd]; if (fighting) g.emit('toast', { s: '風向變了', k: 'dim', at: 'you' }); }
      }
      if (def.fire) {
        const F = def.fire;
        sp.fireT -= dt;
        if (sp.fireT <= 0 && fighting) { sp.fireT = F.every / K; const z0 = U.clamp(p.z - F.len / 2 + U.rand(-1, 1), 0, Z - 2 - F.len); sp.fires.push({ z0, z1: z0 + F.len, warn: F.warn, t: 0, tick: 0 }); }
        for (const f of sp.fires) {
          if (f.warn > 0) { f.warn -= dt; continue; }
          f.t += dt; f.tick -= dt;
          if (f.tick <= 0) { f.tick = 0.25; if (p.z >= f.z0 && p.z <= f.z1) g.hurt(F.dps * 0.25, 'fire'); }
          if (f.t > F.burn) f.dead = true;
        }
        sp.fires = sp.fires.filter(f => !f.dead);
      }
    },

    // ---------- 寫 ----------
    // 筆打得到：同一張紙（z）；四維還要同一個 w
    inSlice(g, e) { const p = g.p; return Math.abs(e.z - p.z) <= S.slice + (e.kind === 'boss' ? 1.2 : e.r * 0.5) && (!hyper(g) || Math.abs(dw(g, e)) <= H.wSlice + (e.kind === 'boss' ? 0.6 : 0)); },
    mirrored(g) { return !!(g.space && g.space.def.twist === 'mirror'); },
    // v0.13.4 筆先是虛的（使用者：寫完這一關允許的字以前，筆是虛線虛影）：寫下去只留一道虛影、不傷敵，記下寫在哪一層（z、w）；
    // 寫成這一關字表裡的字（game.tryCommit），這幾筆才在原處落實、各打一次（SPACE.solid）。飛墨照舊一筆就掃得掉（使用者選的：虛筆照樣擋飛墨）
    stroke(g, code) {
      const p = g.p, s = R.STROKES[code], m = SPACE.mirrored(g);   // 澤：一切左右相反，筆也是
      let pts = null, mark;
      if (s.dot) {
        const cx = p.x + (m ? -p.fx : p.fx) * s.reach, cy = p.y + p.fy * s.reach;
        mark = { code, x: cx, y: cy, z: p.z, fx: m ? -p.fx : p.fx, fy: p.fy, r: s.r, t: 0, life: Infinity, seed: 1, ghost: true };
      } else {
        pts = window.ZHAN_INPUT.strokePts(code, p.x, p.y, g.strokeLen(code));
        if (m) pts = pts.map(([x, y]) => [2 * p.x - x, y]);
        mark = { code, pts, z: p.z, t: 0, life: Infinity, seed: (Math.random() * 1e9) | 0, ghost: true };
      }
      g.marks.push(mark);
      // 筆也掃得掉你這張紙上的飛墨
      for (const o of g.space.orbs) if (Math.abs(o.z - p.z) <= 1.2 && (pts ? window.ZHAN_INPUT.polyDist(o.x, o.y, pts) <= 0.7 : U.dist(o.x, o.y, p.x + p.fx, p.y + p.fy) <= 1)) { o.dead = true; g.parts.push({ x: o.x, y: o.y, z: o.z, vx: 0, vy: -1, t: 0, life: 0.4, s: 0.2, k: 'ink' }); }
      g.space.orbs = g.space.orbs.filter(o => !o.dead);
      g.pushBuf(code, { code, mark, w: p.w || 0 });
    },
    // 成字：這一筆在寫下的那一層（z、w）落實，打那一筆線上（或那一點）現在的敵
    solid(g, pe, k) {
      const s = R.STROKES[pe.code], dmg = g.strokeDmg(pe.code) * (k || 1), mk = pe.mark;
      const at = (e) => e.live && !e.doomed && e.spawnT <= 0 && e.kind !== 'shield' && !(e.kind === 'boss' && e.shields.length) &&
        Math.abs(e.z - mk.z) <= S.slice + (e.kind === 'boss' ? 1.2 : e.r * 0.5) && (!hyper(g) || Math.abs((e.w || 0) - pe.w) <= H.wSlice + (e.kind === 'boss' ? 0.6 : 0));
      const on = (e) => s.dot ? U.dist(e.x, e.y, mk.x, mk.y) <= s.r + e.r : window.ZHAN_INPUT.polyDist(e.x, e.y, mk.pts) <= R.STROKE_W / 2 + e.r;
      const opt = s.dot ? { code: pe.code, stagger: s.stagger } : { code: pe.code, slow: s.slow, push: s.push, big: s.big, stun: s.stun, pull: s.pull };
      // v0.13.16 筆穿過影子：同一張紙上、筆也畫過它，只是不在同一個 w（看得到影子）。只穿過影子、什麼都沒打到的筆連著三筆，ui 說一次「影子筆打不到」
      const ghost = (e) => hyper(g) && e.live && !e.doomed && e.spawnT <= 0 && e.kind !== 'shield' && !(e.kind === 'boss' && e.shields.length) && Math.abs(e.z - mk.z) <= S.slice + (e.kind === 'boss' ? 1.2 : e.r * 0.5) && SPACE.seen(g, e);
      let hit = false, thru = false;
      for (const e of g.foes.slice()) { if (at(e)) { if (on(e)) { g.hitFoe(e, dmg, opt); hit = true; } } else if (ghost(e) && on(e)) thru = true; }
      if (hit) g.ghostMiss = 0; else if (thru) { g.ghostMiss = (g.ghostMiss || 0) + 1; g.emit('ghostmiss', g.ghostMiss); }
      mk.ghost = false; mk.t = 0; mk.life = 0.9;
    },
    hittable(g, e) { return e.live && !e.doomed && e.spawnT <= 0 && e.kind !== 'shield' && !(e.kind === 'boss' && e.shields.length) && SPACE.inSlice(g, e); },
    // 看得清的距離（水氣裡只有幾格）
    seen(g, e) { const f = g.space && g.space.def.fog; return (!f || e.z - g.p.z <= f) && (!hyper(g) || Math.abs(dw(g, e)) <= H.ghost); },   // 四維：w 太遠連影子都沒有
    // 寫得到的字：你前面（或就在你這張紙上）、看得清、成形了的、身上有兩筆以上的字
    targets(g) {
      const p = g.p;
      return g.foes.filter(e => e.live && !e.doomed && e.spawnT <= 0 && e.seq && e.seq.length >= 2 && e.z >= p.z - 1.5 && SPACE.seen(g, e) && dist4(g, e) <= S.matchRange);
    },
    zheng(g, e) {
      const p = g.p;
      e.doomed = true;
      g.flies.push({ ch: e.t, ax: p.x, ay: p.y, az: p.z, bx: e.x, by: e.y, bz: e.z, t: 0, T: Math.min(0.5, 0.1 + dist4(g, e) * 0.02), target: e, d3: true });
    },
    flies(g, dt) {
      for (const f of g.flies) {
        if (!f.d3 || f.done || f.t < f.T) continue;
        f.done = true;
        const e = f.target; if (!e.live) continue;
        e.doomed = false;
        g.text('正', e.x, e.y - 1, 'gold', e.z);
        g.killFoe(e);
      }
    },
    // v0.13.17 墨點咬一口就散：撲上來傷你一下就濺開。不算你斃的（不推字帖的條、不記斃敵）。
    // 以前貼著你一直咬：筆在寫下的地方落實，手慢、又照教程邊走邊寫的人寫完一個字時，筆落在幾息前站的地方，打不到貼身的那一點（§2.49）
    splat(g, e) {
      if (!e.live) return;
      e.live = false; g.dropFoe(e);
      for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2, s = U.rand(1.5, 4); g.parts.push({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: U.rand(0.3, 0.6), s: U.rand(0.05, 0.14), k: 'ink' }); }
    },
    shatter(g, e) {
      if (e.kind === 'shield' && e.boss) {
        const b = e.boss; b.shields = b.shields.filter(s => s !== e);
        if (!b.shields.length) { b.exposedT = 0; g.emit('toast', { s: '字盾全破：塗露出來了，用筆打它，傷加倍', k: 'gold', at: { meet: b } }); }
      }
      const n = e.kind === 'boss' ? 36 : 8;
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = U.rand(1, 6); g.parts.push({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: U.rand(0.4, 0.9), s: U.rand(0.06, 0.2), k: 'ink' }); }
      for (const c of (e.seq || 'HSPN')) { const a = Math.random() * Math.PI * 2, s = U.rand(2, 5); g.parts.push({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: U.rand(0.6, 1.0), s: 0.5, k: 'stroke', code: c, rot: U.rand(-0.4, 0.4) }); }
      if (e.kind === 'boss') {
        for (const o of g.foes.slice()) if (o.live) { o.live = false; g.dropFoe(o); }
        g.space.orbs = []; g.space.sheets = []; g.space.bolts = []; g.space.fires = [];
        g.shake = Math.max(g.shake, 1);
      }
    },

    // ---------- 畫 ----------
    // 視角（R.VIEWS，v0.9.4 使用者要的）：身後（原本的）、高處、斜側。這一幀的鏡頭往選定的視角慢慢過去（約半秒，換視角、轉場結束都不會跳）。
    // back 給了（升維時從很遠推近，像推軌變焦，紙面大小不變、深度慢慢出來）就是身後、離人 back 格
    view(r, g, back) {
      const V = R.VIEWS, now = performance.now() / 1000;
      if (back) { r.vcam = Object.assign({}, V[0], { dist: back, t: now }); return r.vcam; }
      let want = V[g.view] || V[0];
      // 繞著看（R.ORBIT，ui.js 寫進 r.orbit）：角度加在選定的視角上；繞得越開，取景越往 wide 退
      const o = r.orbit;
      if (o && (o.yaw || o.pitch)) {
        const O = R.ORBIT, t = U.clamp(Math.max(Math.abs(o.yaw), Math.abs(o.pitch)) / O.widen, 0, 1), w = {};
        for (const key of VIEW_KEYS) w[key] = O.wide[key] === undefined ? want[key] : U.lerp(want[key], O.wide[key], t);
        w.yaw = want.yaw + o.yaw; w.pitch = want.pitch + o.pitch; want = w;
      }
      if (!r.vcam) r.vcam = Object.assign({}, want, { t: now });
      const k = r.still ? 1 : 1 - Math.exp(-U.clamp(now - r.vcam.t, 0, 0.1) * 7);
      for (const key of VIEW_KEYS) r.vcam[key] += (want[key] - r.vcam[key]) * k;
      r.vcam.t = now;
      return r.vcam;
    },
    // 繞著看：把偏移設成 (yaw, pitch)，夾成加上選定視角後還在 R.ORBIT 的範圍裡；回傳夾過的偏移
    orbitTo(r, g, yaw, pitch) {
      const O = R.ORBIT, v = R.VIEWS[g.view] || R.VIEWS[0];
      r.orbit = { yaw: U.clamp(v.yaw + yaw, O.yaw[0], O.yaw[1]) - v.yaw, pitch: U.clamp(v.pitch + pitch, O.pitch[0], O.pitch[1]) - v.pitch };
      return r.orbit;
    },
    // 鏡頭：望著注視點 L，從 L 往後退 dist 格；yaw 繞 y 轉、pitch 往下看。身後（yaw = pitch = 0）就是 v0.9.3 的鏡頭，一個數都沒變。
    // proj → [螢幕 x, 螢幕 y, 一格幾 px, 深度]；seg／poly／rect／ring 先把鏡頭前 NEAR 以內的部分裁掉（斜著看時正方體有一部分在鏡頭後面）
    camera(r, g, back) {
      const p = g.p, T = r.T, v = SPACE.view(r, g, back);
      const L = [U.lerp(X / 2, p.x, v.follow), U.lerp(Y / 2, p.y, v.follow), U.lerp(v.cz, (p.z || 0) + v.ahead, v.followZ)];
      const cyw = Math.cos(v.yaw), syw = Math.sin(v.yaw), cp = Math.cos(v.pitch), spt = Math.sin(v.pitch);
      const F = [syw * cp, spt, cyw * cp], Rt = [cyw, 0, -syw], D = [-syw * spt, cp, -cyw * spt];   // 前、螢幕右、螢幕下（y 往下）
      const C = [L[0] - F[0] * v.dist, L[1] - F[1] * v.dist, L[2] - F[2] * v.dist], f = T * v.zoom * v.dist;
      const cx = r.sx(R.W / 2), cy = r.sy(R.H / 2);
      const cam = { x: C[0], y: C[1], z: C[2], tilt: Math.abs(v.yaw) > 1e-3 || Math.abs(v.pitch) > 1e-3 };
      const dep = cam.dep = (x, y, z) => (x - C[0]) * F[0] + (y - C[1]) * F[1] + (z - C[2]) * F[2];
      cam.proj = (x, y, z) => { const dx = x - C[0], dy = y - C[1], dz = z - C[2], d = dx * F[0] + dy * F[1] + dz * F[2]; if (d < 0.25) return null; const k = f / d; return [cx + (dx * Rt[0] + dz * Rt[2]) * k, cy + (dx * D[0] + dy * D[1] + dz * D[2]) * k, k, d]; };
      const cut = (a, b, da, db) => { const t = (NEAR - da) / (db - da); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
      cam.seg = (a, b) => {
        const da = dep(a[0], a[1], a[2]), db = dep(b[0], b[1], b[2]); if (da < NEAR && db < NEAR) return null;
        if (da < NEAR) a = cut(a, b, da, db); else if (db < NEAR) b = cut(b, a, db, da);
        return [cam.proj(a[0], a[1], a[2]), cam.proj(b[0], b[1], b[2])];
      };
      cam.poly = (pts) => {   // 一塊平面（頂點照順序）：只留鏡頭前的部分
        const out = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length], da = dep(a[0], a[1], a[2]), db = dep(b[0], b[1], b[2]);
          if (da >= NEAR) out.push(a);
          if ((da >= NEAR) !== (db >= NEAR)) out.push(cut(a, b, da, db));
        }
        return out.length >= 3 ? out.map(q => cam.proj(q[0], q[1], q[2])) : null;
      };
      cam.rect = (z, x0, y0, x1, y1) => cam.poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]);   // 深度 z 上的長方形
      cam.floor = (x0, z0, x1, z1) => cam.poly([[x0, Y, z0], [x1, Y, z0], [x1, Y, z1], [x0, Y, z1]]);       // 地上（y = Y）的長方形
      cam.ring = (x, y, z, rad, flat) => {   // 一個圓：flat 平躺在高度 y 上（影子），不然立在深度 z 上（雷）
        const pts = [];
        for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, c = Math.cos(a) * rad, s = Math.sin(a) * rad; pts.push(flat ? [x + c, y, z + s] : [x + c, y + s, z]); }
        return cam.poly(pts);
      };
      return cam;
    },
    draw(r, g, opt) {
      const ctx = r.ctx, p = g.p, cam = SPACE.camera(r, g, opt && opt.back), P = cam.proj, sp = g.space || { orbs: [], sheets: [], bolts: [], fires: [], wind: [0, 0], def: SPACE.def(g) }, def = sp.def;
      r.cam = cam;   // v0.13.10：題字貼在事發處，照這一幀的鏡頭投影（render.proj）
      const fogD = def.fog || 0, now = performance.now() / 1000;
      const fog = (z) => U.clamp(1 - (z - p.z) / (fogD || Z * 1.2), fogD ? 0.03 : 0.12, 1);
      const line = (s, col, w) => { if (!s) return; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); };
      const shape = (q) => tracePoly(ctx, q);
      if (fogD) { ctx.fillStyle = 'rgba(' + WATER + ',0.07)'; ctx.fillRect(0, 0, r.w, r.h); }
      // 一疊紙：每 3.5 格深一張，越遠越淡；你這一張有米字格
      const zNear = Math.max(0, cam.z + 0.6);   // 身後：鏡頭前 NEAR 那一層（斜著看時不用它，改用 seg／poly 裁）
      for (let z = Z; z >= 0; z -= 3.5) {
        if (Math.abs(z - p.z) < 0.5) continue;
        const q = cam.rect(z, 0, 0, X, Y); if (!q) continue;
        const al = 0.22 * fog(z) * (z < p.z ? 0.5 : 1);
        ctx.strokeStyle = 'rgba(' + RED + ',' + al + ')'; ctx.lineWidth = 1; shape(q); ctx.stroke();
      }
      // 正方體的稜：遠的那一面實線，四條通往深處的稜。四維時稜的顏色跟著你的 w 變（w 小偏紅、w 大偏藍），走 w 時看得出來
      const EDGE = hyper(g) ? SPACE.wTint(p.w / H.N) : RED;
      { const q = cam.rect(Z, 0, 0, X, Y); if (q) { ctx.strokeStyle = 'rgba(' + EDGE + ',' + 0.5 * fog(Z) + ')'; ctx.lineWidth = 1.5; shape(q); ctx.stroke(); } }
      for (const [x, y] of [[0, 0], [X, 0], [X, Y], [0, Y]]) line(cam.seg([x, y, 0], [x, y, Z]), 'rgba(' + EDGE + ',0.45)', 1.4);
      for (let x = 0; x <= X; x += 2) line(cam.seg([x, Y, 0], [x, Y, Z]), 'rgba(' + INK + ',0.08)', 1);
      for (let z = 0; z <= Z; z += 2) line(cam.seg([0, Y, z], [X, Y, z]), 'rgba(' + INK + ',' + 0.1 * fog(z) + ')', 1);
      // 火：燒起來的那一段深度（斜著看時另畫地上那一條與四條稜，看得出它在哪一段深度）
      for (const f of sp.fires) {
        const q0 = cam.rect(cam.tilt ? f.z0 : Math.max(f.z0, zNear), 0, 0, X, Y), q1 = cam.rect(f.z1, 0, 0, X, Y); if (!q1 || (!q0 && !cam.tilt)) continue;
        const warn = f.warn > 0, al = warn ? 0.18 + 0.12 * Math.sin(now * 14) : 0.22;
        ctx.fillStyle = 'rgba(217,89,60,' + al * 0.5 + ')'; shape(q1); ctx.fill();
        if (cam.tilt) { const fl = cam.floor(0, f.z0, X, f.z1); if (fl) { ctx.fillStyle = 'rgba(217,89,60,' + al + ')'; shape(fl); ctx.fill(); } }
        ctx.strokeStyle = 'rgba(' + RED + ',' + (warn ? 0.6 : 0.85) + ')'; ctx.lineWidth = warn ? 1.5 : 2.5; if (warn) ctx.setLineDash([8, 6]);
        if (q0) { shape(q0); ctx.stroke(); } shape(q1); ctx.stroke();
        if (cam.tilt) for (const [x, y] of [[0, 0], [X, 0], [X, Y], [0, Y]]) { const s = cam.seg([x, y, f.z0], [x, y, f.z1]); if (s) { ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); } }
        ctx.setLineDash([]);
        if (!warn) for (let i = 0; i < 5; i++) { const zz = U.lerp(f.z0, f.z1, (i + 0.5) / 5), q = P(1 + ((i * 3.7 + now) % (X - 2)), Y - 0.6, zz); if (q) r.glyph(ctx, '火', q[0], q[1] - Math.abs(Math.sin(now * 6 + i)) * 4, 0.8 * q[2], 'rgba(' + RED + ',0.7)'); }
      }
      // 你這一張紙
      {
        const z = p.z, q = cam.rect(z, 0, 0, X, Y);
        if (q) {
          ctx.fillStyle = 'rgba(255,250,238,0.38)'; shape(q); ctx.fill();
          ctx.strokeStyle = 'rgba(' + RED + ',0.07)'; ctx.lineWidth = 1; ctx.beginPath();
          for (let i = 2; i < X; i += 2) { const s = cam.seg([i, 0, z], [i, Y, z]); if (s) { ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); } }
          for (let j = 2; j < Y; j += 2) { const s = cam.seg([0, j, z], [X, j, z]); if (s) { ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); } }
          ctx.stroke();
          ctx.strokeStyle = 'rgba(' + RED + ',0.6)'; ctx.lineWidth = 2; shape(q); ctx.stroke();
        }
      }
      if (opt && opt.empty) { SPACE.drawPlayer(r, g, cam); return; }
      // 山：兩道帶洞的牆
      for (const w of def.walls || []) SPACE.drawWall(r, w, cam, fog);
      // 降維的紙：洞是金的（四維的降維另畫：一個金色的方盒子）
      for (const s of sp.sheets) if (s.axis === 'w') SPACE.drawWSweep(r, g, s, cam); else SPACE.drawSheet(r, s, cam, fog);
      if (SPACE.under) SPACE.under(r, g, cam);   // v0.13.25 vivid.js：紙上的墨斑、正過的字落定、落款——畫在敵、筆順提示、人底下
      // 由遠而近畫：敵、飛墨、人、筆（照離鏡頭多深排；身後看就是照 z 排）
      const items = [], D = cam.dep;
      for (const e of g.foes) if (e.live) items.push({ z: D(e.x, e.y, e.z), f: () => SPACE.drawFoe(r, g, e, cam, fog) });
      for (const o of sp.orbs) items.push({ z: D(o.x, o.y, o.z), f: () => { const q = P(o.x, o.y, o.z); if (!q) return; const ow = hyper(g) ? (o.w || 0) - p.w : 0; if (Math.abs(ow) > H.wSlice) { ctx.fillStyle = 'rgba(' + (ow < 0 ? RED : WATER) + ',' + Math.max(0.08, 0.4 - Math.abs(ow) * 0.05) + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(2, o.r * q[2]), 0, 7); ctx.fill(); return; } ctx.fillStyle = 'rgba(' + FOE + ',0.85)'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(2, o.r * q[2]), 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(' + RED + ',0.35)'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(3, o.r * q[2] * 1.5), 0, 7); ctx.fill(); } });
      items.push({ z: D(p.x, p.y, p.z) + 0.01, f: () => SPACE.drawPlayer(r, g, cam) });
      const goal = g.tutor && g.tutor.goal; if (goal) items.push({ z: D(goal.x, goal.y, goal.z), f: () => SPACE.drawGoal(r, g, goal, cam) });
      for (const m of g.marks) if (m.z !== undefined) items.push({ z: D(p.x, p.y, m.z) - 0.02, f: () => SPACE.drawMark(r, m, cam) });
      for (const fl of g.flies) if (fl.d3) { const k = Math.min(1, fl.t / fl.T); items.push({ z: D(U.lerp(fl.ax, fl.bx, k), U.lerp(fl.ay, fl.by, k), U.lerp(fl.az, fl.bz, k)), f: () => { const k = Math.min(1, fl.t / fl.T), q = P(U.lerp(fl.ax, fl.bx, k), U.lerp(fl.ay, fl.by, k), U.lerp(fl.az, fl.bz, k)); if (q) r.glyph(ctx, fl.ch, q[0], q[1], 1.3 * q[2], 'rgba(' + INK + ',0.9)'); } }); }
      for (const x of g.parts) if (x.z !== undefined) items.push({ z: D(x.x, x.y, x.z), f: () => { const q = P(x.x, x.y, x.z); if (!q) return; const k = 1 - x.t / x.life; if (x.k === 'stroke') { ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(x.rot * x.t * 6); r.strokeAt(ctx, x.code, 0, 0, 0.8 * q[2] * k, 0.2 * q[2], FOE, 0.7 * k, 0); ctx.restore(); } else { ctx.fillStyle = 'rgba(' + INK + ',' + 0.7 * k + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1, x.s * q[2] * k), 0, 7); ctx.fill(); } } });
      for (const x of g.texts) if (x.z !== undefined) items.push({ z: D(x.x, x.y, x.z), f: () => { const q = P(x.x, x.y, x.z); if (!q) return; const k = x.t / x.life; r.glyph(ctx, EN.word(x.s), q[0], q[1] - k * 0.8 * q[2], Math.max(13, 0.55 * q[2]), 'rgba(' + (x.k === 'gold' ? GOLD : x.k === 'red' ? RED : INK) + ',' + (1 - k) + ')'); } });
      items.sort((a, b) => b.z - a.z);
      for (const it of items) it.f();
      // 雷：紅圈圈住的那一柱，落下時一道直貫前後的墨
      // 斜著看時圈是立在那一層的圓（投影成橢圓），另在地上畫一條紅帶：看得出那一柱的左右在哪
      for (const b of sp.bolts) {
        const zA = cam.tilt ? p.z : Math.max(p.z, zNear), s = cam.seg([b.x, b.y, zA], [b.x, b.y, Z]); if (!s) continue;
        const [a, c] = s;
        if (b.warn > 0) {
          ctx.strokeStyle = 'rgba(' + RED + ',' + (0.5 + 0.3 * Math.sin(now * 16)) + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
          if (cam.tilt) {
            const fl = cam.floor(b.x - b.r, zA, b.x + b.r, Z); if (fl) { ctx.fillStyle = 'rgba(' + RED + ',0.12)'; shape(fl); ctx.fill(); }
            for (const q of [cam.ring(b.x, b.y, zA, b.r), cam.ring(b.x, b.y, Z, b.r)]) if (q) { shape(q); ctx.stroke(); }
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
          } else { ctx.beginPath(); ctx.arc(a[0], a[1], b.r * a[2], 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(c[0], c[1], b.r * c[2], 0, 7); ctx.stroke(); }
          ctx.setLineDash([]);
        } else { const k = 1 - b.t / 0.35; ctx.strokeStyle = 'rgba(' + FOE + ',' + 0.8 * k + ')'; ctx.lineWidth = Math.max(3, b.r * a[2] * 0.8); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
      }
      // 風：幾道斜斜的細線
      if (def.wind && (sp.wind[0] || sp.wind[1])) {
        const [wx, wy] = U.norm(sp.wind[0], sp.wind[1]);
        ctx.strokeStyle = 'rgba(' + INK + ',0.13)'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 18; i++) {
          const ph = (now * 0.9 + i * 0.137) % 1, sx = ((i * 97) % 100) / 100 * r.w, sy = ((i * 53) % 100) / 100 * r.h;
          const x0 = sx + wx * (ph - 0.5) * 260, y0 = sy + wy * (ph - 0.5) * 260;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + wx * 40, y0 + wy * 40); ctx.stroke();
        }
      }
      if (SPACE.over) SPACE.over(r, g, cam);   // v0.13.25 vivid.js：飛在空中的墨點（小地圖底下）
      if (!r.bare) SPACE.minimap(r, g);   // 主頁背景的示範局不畫小地圖（v0.11.3）
    },
    // 一個立起來的字：背面幾層深色，正面一層；地上一道影子、一條垂線（看得出它在哪個深度）
    slab(r, cam, ch, x, y, z, size, rgb, al, thick, mirror) {
      const ctx = r.ctx, P = cam.proj, f = P(x, y, z); if (!f) return null;
      const b = P(x, y, z + (thick || 0.35));
      const sh = P(x, Y, z), ring = cam.tilt && cam.ring(x, Y, z, size * 0.45, true);   // 斜著看：影子是地上的一個圓
      if (sh) { ctx.fillStyle = 'rgba(' + INK + ',' + (ring ? 0.2 : 0.12) * al + ')'; if (ring) tracePoly(ctx, ring); else { ctx.beginPath(); ctx.ellipse(sh[0], sh[1], size * 0.45 * sh[2], size * 0.1 * sh[2], 0, 0, 7); } ctx.fill(); ctx.strokeStyle = 'rgba(' + INK + ',' + 0.12 * al + ')'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(f[0], f[1] + size * 0.45 * f[2]); ctx.lineTo(sh[0], sh[1]); ctx.stroke(); ctx.setLineDash([]); }
      const gl = (X0, Y0, s, col) => (mirror ? r.glyphM(ctx, ch, X0, Y0, s, col, -1, 1) : r.glyph(ctx, ch, X0, Y0, s, col));
      const body = r.slabBody; if (body) { ctx.save(); body(ctx, f); }   // v0.13.25 vivid.js：敵的身體（呼吸、蓄勢、挨打）只動字身，地上的影子與垂線不跟著晃
      if (b) for (let i = 3; i >= 1; i--) { const k = i / 3, X0 = U.lerp(f[0], b[0], k), Y0 = U.lerp(f[1], b[1], k), s = U.lerp(f[2], b[2], k); gl(X0, Y0, size * s, 'rgba(' + rgb + ',' + 0.22 * al + ')'); }
      gl(f[0], f[1], size * f[2], 'rgba(' + rgb + ',' + al + ')');
      if (body) ctx.restore();
      return f;
    },
    drawFoe(r, g, e, cam, fog) {
      const ctx = r.ctx, p = g.p, P = cam.proj, mir = SPACE.mirrored(g);
      const form = e.spawnT > 0 ? 1 - Math.min(1, e.spawnT / 0.8) : 1, al = (e.flash > 0 ? 0.45 : 0.95) * form * (0.35 + 0.65 * fog(e.z)) * (e.doomed ? 0.4 : 1);
      const ew = dw(g, e);
      if (hyper(g) && Math.abs(ew) > H.wSlice) { SPACE.drawGhost(r, g, e, cam, ew, form); return; }   // 四維：別的 w 上，只看得到影子
      if (e.kind === 'dot') { const q = P(e.x, e.y, e.z); if (!q) return; r.pin(e, q[0], q[1], Math.max(4, e.r * q[2] * 1.25)); r.dotBrush(ctx, q[0], q[1], 1, 1, e.r * q[2] * 1.1, FOE, al); return; }
      if (!SPACE.seen(g, e)) {   // 水氣裡看不清：只剩一團墨影
        const q = P(e.x, e.y, e.z); if (!q) return;
        r.pin(e, q[0], q[1], 0.9 * q[2]);
        ctx.fillStyle = 'rgba(' + FOE + ',' + 0.12 * form + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], 0.9 * q[2], 0, 7); ctx.fill(); return;
      }
      const size = e.kind === 'boss' ? 3.6 : e.kind === 'shield' ? 1.5 : 1.8;
      if (e.kind === 'boss') { const q = P(e.x, e.y, e.z); if (q) r.scribble(ctx, q[0], q[1], e.r * q[2] * 1.3, performance.now() / 1000, e.id); }
      const f = SPACE.slab(r, cam, e.t, e.x, e.y, e.z, size, e.kind === 'shield' ? '120,40,30' : FOE, al, e.kind === 'boss' ? 0.8 : 0.35, mir);
      if (!f) return;
      const hinted = e.seq && e.seq.length >= 2 && e.spawnT <= 0 && !e.doomed && e.z >= p.z - 1.5;
      r.pin(e, f[0], f[1], size * 0.62 * f[2], hinted ? [f[0], f[1] - size * 0.62 * f[2] - 4, Math.max(12, 0.4 * f[2]), e.seq.length, g.dim === 4] : null);   // v0.13.10 名籤、提示讓位用
      // 在你這張紙上（筆打得到）：一圈紅
      if (SPACE.inSlice(g, e) && e.kind !== 'shield' && !(e.kind === 'boss' && e.shields.length)) { ctx.strokeStyle = 'rgba(' + RED + ',0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(f[0], f[1], size * 0.62 * f[2], size * 0.62 * f[2], 0, 0, 7); ctx.stroke(); }
      if (e.kind === 'boss' && !e.shields.length) { const w = 3 * f[2]; ctx.fillStyle = 'rgba(' + INK + ',0.2)'; ctx.fillRect(f[0] - w / 2, f[1] + size * 0.55 * f[2], w, 4); ctx.fillStyle = 'rgba(' + RED + ',0.9)'; ctx.fillRect(f[0] - w / 2, f[1] + size * 0.55 * f[2], w * e.hp / e.hpMax, 4); }
      // 字上方：筆順提示，寫對的亮紅；三維底下寫鍵號，四維只畫筆（v0.13.5 使用者定）
      if (hinted) r.hint(ctx, e.seq, f[0], f[1] - size * 0.62 * f[2] - 4, Math.max(12, 0.4 * f[2]), g.hintK(e), Math.max(0.6, fog(e.z)), g.dim === 4);
    },
    // 四維的影子：別的 w 上的敵，w 小偏紅、w 大偏藍，越遠越淡；身上的字照樣看得到、寫得到
    wTint(k) { k = U.clamp(k, 0, 1); return [Math.round(180 + (74 - 180) * k), Math.round(57 + (111 - 57) * k), Math.round(42 + (143 - 42) * k)].join(','); },
    drawGhost(r, g, e, cam, ew, form) {
      const ctx = r.ctx, q = cam.proj(e.x, e.y, e.z); if (!q) return;
      if (Math.abs(ew) > H.ghost) return;
      const col = ew < 0 ? RED : WATER, al = form * U.clamp(0.75 - Math.abs(ew) / H.ghost * 0.6, 0.12, 0.7);
      if (e.kind === 'dot') { r.pin(e, q[0], q[1], Math.max(4, e.r * q[2] * 1.25)); ctx.fillStyle = 'rgba(' + col + ',' + al * 0.7 + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(2, e.r * q[2]), 0, 7); ctx.fill(); return; }
      const size = (e.kind === 'boss' ? 3.6 : e.kind === 'shield' ? 1.5 : 1.8) * q[2];
      r.pin(e, q[0], q[1], size * 0.6, e.seq && e.seq.length >= 2 && e.spawnT <= 0 && !e.doomed && e.z >= g.p.z - 1.5 ? [q[0], q[1] - size * 0.62 - 4, Math.max(12, 0.4 * q[2]), e.seq.length, true] : null);   // v0.13.10
      ctx.strokeStyle = 'rgba(' + col + ',' + al * 0.6 + ')'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(q[0], q[1], size * 0.6, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      const body = r.slabBody; if (body) { ctx.save(); body(ctx, q); }   // v0.13.25 vivid.js：影子要出手前照樣壓低發抖（它射的墨照樣沿 w 飛過來）；虛線圈、w 標記、筆順提示不動
      r.glyph(ctx, e.t, q[0], q[1], size, 'rgba(' + col + ',' + al + ')');
      if (body) ctx.restore();
      r.glyph(ctx, 'w' + (ew > 0 ? '+' : '−') + Math.abs(ew).toFixed(0), q[0] + size * 0.62, q[1] + size * 0.5, Math.max(13, 0.32 * q[2]), 'rgba(' + col + ',' + Math.min(1, al + 0.2) + ')');
      if (e.seq && e.seq.length >= 2 && e.spawnT <= 0 && !e.doomed && e.z >= g.p.z - 1.5) r.hint(r.ctx, e.seq, q[0], q[1] - size * 0.62 - 4, Math.max(12, 0.4 * q[2]), g.hintK(e), 0.65, true);
    },
    // 四維的降維：一整個立體沿 w 壓過來；離你的 w 越近，紅得越濃；那個金色方盒子（x、y、z 都要對準）是唯一的洞
    drawWSweep(r, g, s, cam) {
      const ctx = r.ctx, P = cam.proj, p = g.p, d = Math.abs(s.w - p.w), k = U.clamp(1 - d / 7, 0, 1), now = performance.now() / 1000;
      if (s.passed) return;
      const A = cam.rect(cam.tilt ? p.z : Math.max(p.z, cam.z + 0.8), 0, 0, X, Y);
      if (A) { ctx.fillStyle = 'rgba(' + FOE + ',' + (s.warn > 0 ? 0.05 + 0.04 * Math.sin(now * 12) : 0.06 + 0.22 * k) + ')'; tracePoly(ctx, A); ctx.fill(); }
      const [x0, y0, x1, y1] = s.hole, c = [];
      for (const z of [s.z0, s.z1]) for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) c.push([x, y, z]);
      ctx.strokeStyle = 'rgba(' + GOLD + ',' + (0.6 + 0.4 * k) + ')'; ctx.lineWidth = 2 + 2 * k; if (s.warn > 0) ctx.setLineDash([8, 6]);
      ctx.beginPath();
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) { const e = cam.seg(c[a], c[b]); if (e) { ctx.moveTo(e[0][0], e[0][1]); ctx.lineTo(e[1][0], e[1][1]); } }
      ctx.stroke(); ctx.setLineDash([]);
      const c0 = cam.dep(x0, y0, s.z0) >= NEAR && P(x0, y0, s.z0);
      if (c0) r.glyph(ctx, EN.tr('w 降維 · 差 ', 'w sweep · Δ ', 'w 次元下げ · 差 ', 'hạ chiều theo w · Δ ') + d.toFixed(1), c0[0] + 40, c0[1] - 12, 13, 'rgba(' + RED + ',0.9)');
    },
    // v0.13.13 第三章的教程：要走去的金圈。那一張紙畫一道金色虛框（你的紙是紅框：兩框疊在一起就是前後對準了），圈立在那一層、慢慢呼吸
    drawGoal(r, g, o, cam) {
      if (o.wOnly || o.box) return;   // v0.13.15 第四章：只在 w 上的金線畫在 w 尺上；躲降維的金盒子由降維自己畫
      const ctx = r.ctx, now = g.t || 0, q = cam.rect(o.z, 0, 0, X, Y);
      if (q) { ctx.strokeStyle = 'rgba(' + GOLD + ',0.75)'; ctx.lineWidth = 2; ctx.setLineDash([9, 7]); tracePoly(ctx, q); ctx.stroke(); ctx.setLineDash([]); }
      const c = cam.proj(o.x, o.y, o.z); if (!c) return;
      const ring = cam.ring(o.x, o.y, o.z, o.r);
      ctx.fillStyle = 'rgba(' + GOLD + ',0.16)'; ctx.strokeStyle = 'rgba(' + GOLD + ',' + (0.7 + 0.25 * Math.sin(now * 5)) + ')'; ctx.lineWidth = 3;
      if (ring) { tracePoly(ctx, ring); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(c[0], c[1], Math.max(8, o.r * c[2]), 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = 'rgba(' + GOLD + ',0.9)'; ctx.beginPath(); ctx.arc(c[0], c[1], Math.max(3, 0.1 * c[2]), 0, 7); ctx.fill();
      if (o.zw && hyper(g)) { const ow = o.w - g.p.w; if (Math.abs(ow) >= 0.6) r.glyph(ctx, 'w' + (ow > 0 ? '+' : '−') + Math.abs(ow).toFixed(0), c[0] + Math.max(12, o.r * c[2]) + 14, c[1], 13, 'rgba(' + (ow < 0 ? RED : WATER) + ',0.95)'); }   // 金圈也在別的 w 上：差幾格、往哪邊（紅是 w 小、藍是 w 大）
    },
    drawPlayer(r, g, cam) {
      const p = g.p, al = p.iframe > 0 && p.dashT <= 0 ? 0.55 : 1, col = p.hurtT > 0 ? RED : INK;
      const f = SPACE.slab(r, cam, '人', p.x, p.y, p.z, 1.3, col, al, 0.3, SPACE.mirrored(g));
      if (f) r.you = [f[0], f[1], 0.65 * f[2]];   // 引路、小紙籤用（v0.13.7）
      if (f) {
        const q = cam.proj(p.x + p.fx * 0.62, p.y + p.fy * 0.62, p.z) || f;   // 朝向的紅點（身後看跟以前一樣是 f 加 0.62 格）
        r.ctx.fillStyle = 'rgba(' + RED + ',0.85)'; r.ctx.beginPath(); r.ctx.arc(q[0], q[1], Math.max(2.5, 0.08 * f[2]), 0, 7); r.ctx.fill();
        if (p.noT > 0) { r.ctx.strokeStyle = 'rgba(' + INK + ',0.6)'; r.ctx.lineWidth = 3; r.ctx.beginPath(); r.ctx.arc(f[0], f[1], 0.95 * f[2], 0, 7); r.ctx.stroke(); }
      }
    },
    drawMark(r, m, cam) {
      const ctx = r.ctx;
      if (m.ghost || m.fall) {   // v0.13.4 虛筆：淡淡的虛影加一條虛線；寫不成字的往下掉、淡掉
        const k = m.fall ? Math.min(1, m.t / m.life) : 0, dy = m.fall ? 1.4 * k * k : 0, a = m.fall ? 0.34 * (1 - k) : 0.34, P = (x, y, z) => cam.proj(x, y + dy, z);
        if (m.pts) { const q = m.pts.map(([x, y]) => P(x, y, m.z)); if (q.some(v => !v)) return; r.brushPoly(ctx, m.code, q.map(v => [v[0], v[1]]), R.STROKE_W * q[0][2], 1, INK, a, m.seed); r.ghostLine(ctx, q.map(v => [v[0], v[1]]), a * 2); }
        else { const q = P(m.x, m.y, m.z); if (q) { r.dotBrush(ctx, q[0], q[1], m.fx, m.fy, m.r * q[2] * 0.8, INK, a); r.ghostRing(ctx, q[0], q[1], m.r * q[2], a * 2); } }
        return;
      }
      const P = cam.proj, fade = m.t < 0.15 ? 0.9 : 0.9 * Math.max(0, 1 - (m.t - 0.15) / (m.life - 0.15)), prog = Math.min(1, m.t / 0.08);
      if (m.pts) { const q = m.pts.map(([x, y]) => P(x, y, m.z)); if (q.some(v => !v)) return; r.brushPoly(ctx, m.code, q.map(v => [v[0], v[1]]), R.STROKE_W * q[0][2], prog, INK, fade, m.seed); }
      else { const q = P(m.x, m.y, m.z); if (q) r.dotBrush(ctx, q[0], q[1], m.fx, m.fy, m.r * q[2] * 0.8, INK, fade); }
    },
    // 一張帶洞的紙（牆、降維）：外框與洞都照鏡頭投影成四邊形，鏡頭後面的部分裁掉；回傳 [外框, 洞]
    holed(r, z, hole, cam, fill, edge) {
      const ctx = r.ctx, [x0, y0, x1, y1] = hole, A = cam.rect(z, 0, 0, X, Y), Hh = cam.rect(z, x0, y0, x1, y1);
      if (!A || !Hh) return null;
      ctx.fillStyle = fill; tracePoly(ctx, A); for (let i = Hh.length - 1; i >= 0; i--) i === Hh.length - 1 ? ctx.moveTo(Hh[i][0], Hh[i][1]) : ctx.lineTo(Hh[i][0], Hh[i][1]); ctx.closePath(); ctx.fill('evenodd');
      ctx.strokeStyle = edge; ctx.lineWidth = 3; tracePoly(ctx, Hh); ctx.stroke();
      return [A, Hh];
    },
    drawWall(r, w, cam, fog) {
      const q = SPACE.holed(r, w.z, w.hole, cam, 'rgba(96,88,72,' + 0.32 * fog(w.z) + ')', 'rgba(' + GOLD + ',0.8)');
      if (q) { r.ctx.strokeStyle = 'rgba(' + INK + ',0.45)'; r.ctx.lineWidth = 1.5; tracePoly(r.ctx, q[0]); r.ctx.stroke(); }
    },
    drawSheet(r, s, cam, fog) {
      const ctx = r.ctx, z = s.z, now = performance.now() / 1000;
      if (s.warn > 0) {
        const A = cam.rect(z, 0, 0, X, Y), Hh = cam.rect(z, s.hole[0], s.hole[1], s.hole[2], s.hole[3]); if (!A || !Hh) return;
        ctx.strokeStyle = 'rgba(' + RED + ',' + (0.4 + 0.3 * Math.sin(now * 14)) + ')'; ctx.lineWidth = 2; ctx.setLineDash([10, 6]); tracePoly(ctx, A); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(' + GOLD + ',0.95)'; ctx.lineWidth = 3; tracePoly(ctx, Hh); ctx.stroke();
        return;
      }
      const q = SPACE.holed(r, z, s.hole, cam, 'rgba(' + FOE + ',' + 0.5 * fog(z) + ')', 'rgba(' + GOLD + ',0.95)');
      if (q) { ctx.fillStyle = 'rgba(' + GOLD + ',0.12)'; tracePoly(ctx, q[1]); ctx.fill(); }
    },
    // 右下角：俯視圖（橫是寬，直是深；紅帶是你這張紙）＋ 超正方體（你在哪個胞）
    // w 尺：直的一條，上是 w 大、下是 w 小；紅帶是你（筆打得到的那一段 w），點是敵，金線是正壓過來的降維
    wRuler(r, g, x, y, h) {
      const ctx = r.ctx, p = g.p, N = R.HYPER.N, Wy = (w) => y + h - 14 - (w / N) * (h - 28), sp = g.space;
      r.slip(ctx, x, y, 42, h);   // v0.13.22 紙籤的框
      const gr = ctx.createLinearGradient(0, Wy(0), 0, Wy(N)); gr.addColorStop(0, 'rgba(' + RED + ',0.35)'); gr.addColorStop(1, 'rgba(' + WATER + ',0.35)');
      ctx.fillStyle = gr; ctx.fillRect(x + 18, Wy(N), 6, Wy(0) - Wy(N));
      r.glyph(ctx, 'w', x + 21, y + 7, 13, 'rgba(' + INK + ',0.7)');
      if (!(window.TOUCH && TOUCH.on)) { r.glyph(ctx, 'U', x + 6, y + 19, 13, 'rgba(' + WATER + ',0.85)'); r.glyph(ctx, 'Y', x + 6, y + h - 21, 13, 'rgba(' + RED + ',0.85)'); }   // 哪一鍵往哪一頭（觸控是左手的 w−、w＋ 鈕，不寫鍵名）
      ctx.fillStyle = 'rgba(' + RED + ',0.35)'; ctx.fillRect(x + 4, Wy(p.w + R.HYPER.wSlice), 34, Math.max(3, Wy(p.w - R.HYPER.wSlice) - Wy(p.w + R.HYPER.wSlice)));
      if (sp) for (const s of sp.sheets) if (s.axis === 'w') { ctx.strokeStyle = 'rgba(' + GOLD + ',0.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 2, Wy(s.w)); ctx.lineTo(x + 40, Wy(s.w)); ctx.stroke(); }
      const tg = g.tutor && g.tutor.goal; if (tg && tg.w !== undefined) { const yy = Wy(tg.w), k = 0.7 + 0.3 * Math.sin((g.t || 0) * 5); ctx.strokeStyle = 'rgba(' + GOLD + ',' + k + ')'; ctx.lineWidth = 3; ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(x + 1, yy); ctx.lineTo(x + 41, yy); ctx.stroke(); ctx.setLineDash([]); }   // v0.13.15 第四章的教程：要走到的那一層
      for (const e of g.foes) if (e.live && e.tut && g.tutor && !e.doomed) { ctx.strokeStyle = 'rgba(' + GOLD + ',0.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 28, Wy(e.w || 0), 7, 0, 7); ctx.stroke(); }   // 練習的敵：尺上圈起來
      r.wr = { x, y, h, at: Wy };   // 引路指 w 尺用
      for (const e of g.foes) if (e.live) { ctx.fillStyle = e.kind === 'boss' ? 'rgba(' + FOE + ',0.95)' : e.kind === 'shield' ? 'rgba(120,40,30,0.85)' : 'rgba(' + FOE + ',0.7)'; ctx.beginPath(); ctx.arc(x + (e.kind === 'boss' ? 12 : e.kind === 'dot' ? 32 : 28), Wy(e.w || 0), e.kind === 'boss' ? 4.5 : e.kind === 'dot' ? 1.8 : 2.8, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(' + RED + ',1)'; ctx.beginPath(); ctx.moveTo(x + 2, Wy(p.w)); ctx.lineTo(x + 10, Wy(p.w) - 5); ctx.lineTo(x + 10, Wy(p.w) + 5); ctx.closePath(); ctx.fill();
      const wv = p.w.toFixed(1); r.glyph(ctx, EN.vi ? wv.replace('.', ',') : wv, x + 21, y + h - 7, 13, 'rgba(' + INK + ',0.7)');
    },
    // v0.14.13 俯視圖那一張紙籤多大（四維連左邊的 w 尺）：W 圖多寬（高一樣）、bw 紙籤多寬、wr w 尺佔多寬、w／h 整塊多寬多高（不連框外 3 點的絹圈）。
    // 觸控時照 touch.js 給的那一塊（mini）縮；minimap() 照它畫，touch.js 的 place() 照它算紙左上角那一種擺在哪（紙變大時不碰它）
    miniSize(r, g, mini) {
      const wr = hyper(g) ? 54 : 0, tl = EN.tr('俯視', 'top view', '俯瞰', 'nhìn từ trên'), tw = Math.ceil(r.textW(r.ctx, tl, 13)) + 10;
      const W = mini ? Math.max(56, Math.min(92, mini.h - 28, mini.w - 8 - wr)) : 92, bw = Math.max(W + 8, tw);
      return { W, bw, wr, tl, tw, w: bw + wr, h: W + 24 };
    },
    minimap(r, g) {
      const ctx = r.ctx, p = g.p, z = SPACE.miniSize(r, g, r.mini), wr = z.wr, tl = z.tl, tw = z.tw;
      let W = z.W, H = z.W, x0 = r.w - W - 18, y0 = Math.max(200, r.h - H - 170);
      if (r.mini) {   // 觸控（v0.13）：放到 touch.js 給的那一塊，四維連左邊的 w 尺一起算；地方小就縮
        const bw = z.bw, m = r.miniAt(bw + wr, H + 24, 0, 0); x0 = m[0] + wr + (bw - W) / 2; y0 = m[1] + 18;
      }
      const bw = Math.max(W + 8, tw), bx = Math.min(x0 + W / 2 - bw / 2, r.w - bw - 4);   // 標題 13 點（v0.13.8），比圖寬就撐開框
      const XX = (x) => x0 + x / X * W, ZZ = (z) => y0 + H - z / Z * H, sp = g.space;
      r.slip(ctx, bx, y0 - 18, bw, H + 24);   // v0.13.22 紙籤的框；圖本身照舊一道墨線
      ctx.strokeStyle = 'rgba(' + INK + ',0.4)'; ctx.lineWidth = 1; ctx.strokeRect(x0, y0, W, H);
      r.glyph(ctx, tl, bx + bw / 2, y0 - 9, 13, 'rgba(' + INK + ',0.55)');
      ctx.fillStyle = 'rgba(' + RED + ',0.25)'; ctx.fillRect(x0, ZZ(p.z + S.slice), W, Math.max(2, (2 * S.slice) / Z * H));
      if (sp) {
        for (const w of sp.def.walls || []) { ctx.strokeStyle = 'rgba(96,88,72,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, ZZ(w.z)); ctx.lineTo(XX(w.hole[0]), ZZ(w.z)); ctx.moveTo(XX(w.hole[2]), ZZ(w.z)); ctx.lineTo(x0 + W, ZZ(w.z)); ctx.stroke(); }
        for (const f of sp.fires) { ctx.fillStyle = 'rgba(217,89,60,' + (f.warn > 0 ? 0.18 : 0.35) + ')'; ctx.fillRect(x0, ZZ(f.z1), W, (f.z1 - f.z0) / Z * H); }
        for (const s of sp.sheets) { ctx.strokeStyle = 'rgba(' + FOE + ',0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, ZZ(s.z)); ctx.lineTo(x0 + W, ZZ(s.z)); ctx.stroke(); }
      }
      for (const e of g.foes) if (e.live && SPACE.seen(g, e)) { ctx.fillStyle = e.kind === 'boss' ? 'rgba(' + FOE + ',0.9)' : e.kind === 'shield' ? 'rgba(120,40,30,0.8)' : 'rgba(' + FOE + ',0.7)'; ctx.beginPath(); ctx.arc(XX(e.x), ZZ(e.z), e.kind === 'boss' ? 5 : e.kind === 'dot' ? 1.6 : 2.6, 0, 7); ctx.fill(); }
      { const o = g.tutor && g.tutor.goal; if (o && !o.wOnly) { ctx.strokeStyle = 'rgba(' + GOLD + ',0.95)'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(x0, ZZ(o.z)); ctx.lineTo(x0 + W, ZZ(o.z)); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(XX(o.x), ZZ(o.z), 4, 0, 7); ctx.stroke(); } }   // v0.13.13 第三章的教程：金圈在哪一層
      ctx.fillStyle = 'rgba(' + RED + ',1)'; ctx.beginPath(); ctx.arc(XX(p.x), ZZ(p.z), 3.5, 0, 7); ctx.fill();
      if (hyper(g)) { SPACE.wRuler(r, g, bx - 50, y0 - 18, H + 24); return; }
      // 超正方體：寫過一個胞以後才出現；寫完的胞填上金色（觸控時上面擺不下就不畫，第幾胞右上的狀態框有寫）
      const i = sp ? sp.i : 0;
      if (i > 0 || (g.state === 'shift' && g.shift && g.shift.kind !== 'dim')) {
        const ty = y0 - 92, done = Array.from({ length: i }, (_, k) => k);
        const tt = EN.tr('超正方體 · 第' + (i + 1) + '胞', 'tesseract · cell ' + (i + 1), '超立方体 · 第' + (i + 1) + '胞', 'siêu lập phương · ô ' + (i + 1));
        const tb = Math.max(W + 8, Math.ceil(r.textW(ctx, tt, 13)) + 10), tx = Math.min(x0 + W / 2 - tb / 2, r.w - tb - 4);
        if (r.mini && !r.miniFree(tx, ty - 20, tb, 88)) return;   // v0.14.12 照 render.miniFree：觸控時擺不下（高過那一塊、或碰到紙左上角那幾欄上面的介面）就不畫，第幾胞右上的狀態框有寫
        r.slip(ctx, tx, ty - 20, tb, 88);
        r.glyph(ctx, tt, tx + tb / 2, ty - 8, 13, 'rgba(' + INK + ',0.55)');
        TESS.draw(r, ctx, x0 + W / 2, ty + 32, 19, g.tessM || TESS.orient(Math.min(i, S.CELLS.length - 1)), { cur: i, done, spin: performance.now() / 4000, fill: true });
      }
    },
  };
  window.SPACE = SPACE;
})();
