// line.js —— 一維：世界只有一條線。敵從左右兩頭沿線而來，誰也越不過誰；人面向哪一邊，就只寫得到那一邊最前面的那一個。
// 寫法：照那個字的筆順一筆一筆寫（只開 1–5），寫完那個字就飛過去把它「正」了；寫錯一筆就從頭寫，面前的敵還往前一衝。
// v0.10 分三段（R.LINE.arcs：起、承、合，各 120°）：一段寫完，線捲到那個角度、轉場、存檔，下一段接著捲。
(function () {
  'use strict';
  const U = window.U, R = window.R;
  const C = R.LINE;

  const LINE = {
    start(g, opts) {
      const p = g.p; p.x = R.W / 2; p.y = C.y; p.z = 0; p.fx = 1; p.fy = 0;
      const arc = U.clamp(g.run.page | 0, 0, C.arcs.length - 1), waves = C.arcs[arc].waves.map(w => LINE.build(g, w));
      g.line = { arc, face: 1, wave: -1, waves, queue: [], spawnT: 0, introT: 1.6, total: waves.reduce((s, w) => s + w.length, 0), killed: 0, stall: 0, queued: null, target: null, k: 0 };
      if (opts && opts.tutorial && window.TUTOR) TUTOR.start(g);
      g.emit('page', LINE.info(g));
    },
    // 一陣：幾個字、從哪邊來、多快（難度與續卷加乘）
    build(g, w) {
      const n = Math.max(1, Math.round(w.n * g.foeMul('count'))), k = g.foeMul('spd'), out = [];
      for (let i = 0; i < n; i++) out.push({ ch: w.chars[Math.floor(Math.random() * w.chars.length)], side: w.sides === 'R' ? 1 : (Math.random() < 0.5 ? -1 : 1), spd: U.rand(w.spd[0], w.spd[1]) * k, every: w.every / Math.sqrt(k) });
      return out;
    },
    info(g) { const L = g.line, A = C.arcs[L.arc]; return { loop: g.run.loop, dim: 1, page: L.arc, name: A.name, lore: A.lore, waves: L.waves.length, wave: Math.max(0, L.wave) }; },
    // 線捲了幾成（0 到 1，一整圈）：前幾段已經捲好的，加上這一段正了幾成
    curl(g) { const L = g.line; if (!L) return 0; return U.clamp((L.arc + (L.done ? 1 : L.killed / Math.max(1, L.total))) / C.arcs.length, 0, 1); },

    spawnOne(g, ch, side, o) {
      o = o || {};
      const e = {
        id: g.nextId++, t: ch, seq: R.SEQ[ch], x: o.x !== undefined ? o.x : side < 0 ? 0.4 : R.W - 0.4, y: C.y, side, spd: o.spd || 1, r: 0.42,
        spawnT: o.form !== undefined ? o.form : C.form, live: true, hitT: 0.5, flash: 0, d: { dim: R.SEQ[ch].length > 1 ? 2 : 1 }, still: !!o.still,
      };
      g.foes.push(e);
      return e;
    },
    // 那一邊最前面、已經成形的那一個
    front(g, side) {
      const p = g.p; let best = null, bd = 1e9;
      for (const e of g.foes) { if (!e.live || Math.sign(e.x - p.x) !== side) continue; const d = Math.abs(e.x - p.x); if (d < bd) { bd = d; best = e; } }
      return best && best.spawnT <= 0 ? best : null;
    },
    turn(g, dx) { if (dx && g.line) { g.line.face = Math.sign(dx); g.p.fx = g.line.face; g.emit('turn', g.line.face); } },

    update(g, dt) {
      const L = g.line, p = g.p;
      const stalled = L.stall > 0; L.stall = Math.max(0, L.stall - dt);
      // 筆滯時按的那一筆記著，滯一過就落下去（原本直接丟掉：手快的人寫錯一筆後，下一筆被滯吃掉、再下一筆又成了錯筆，會一直轉不出來）
      if (stalled && L.stall <= 0 && L.queued) { const q = L.queued; L.queued = null; LINE.stroke(g, q); }
      // 人：沿線走（越不過敵），面向最後按的方向
      const [ix] = g.inputDir();
      if (ix) LINE.turn(g, ix);
      let vx = p.flatT > 0 ? 0 : ix * C.speed;
      if (p.dashT > 0) { p.dashT -= dt; vx = p.dashDir[0] * R.P.dashSpd * 0.6; }
      p.x += vx * dt;
      const lf = LINE.nearest(g, -1), rf = LINE.nearest(g, 1);
      p.x = U.clamp(p.x, Math.max(0.6, lf ? lf.x + C.stop : 0), Math.min(R.W - 0.6, rf ? rf.x - C.stop : R.W));
      // 敵：排隊往人走，前一個擋著後一個
      for (const side of [-1, 1]) {
        const row = g.foes.filter(e => e.live && Math.sign(e.x - p.x) === side).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
        let limit = p.x + side * C.stop;
        for (const e of row) {
          e.flash = Math.max(0, e.flash - dt);
          if (e.spawnT > 0) e.spawnT -= dt;
          else if (!e.still) {
            const nx = e.x - side * e.spd * dt;
            e.x = side < 0 ? Math.min(nx, limit) : Math.max(nx, limit);
          }
          if (side < 0 ? e.x > limit : e.x < limit) e.x = limit;
          // 貼到人了就打
          if (limit === p.x + side * C.stop && Math.abs(e.x - limit) < 0.05 && e.spawnT <= 0) {
            e.hitT -= dt;
            if (e.hitT <= 0) { e.hitT = C.hitCd; if (g.hurt(C.hit, 'line')) g.text('撞', p.x, p.y - 0.9, 'red'); }
          } else e.hitT = Math.max(e.hitT, 0.4);
          limit = e.x + side * C.gap;
        }
      }
      // 目標換了（死了、換邊、換了一個更近的）：筆跡清掉
      const t = LINE.front(g, L.face);
      if (t !== L.target) { L.target = t; L.k = 0; if (g.buf.length) { g.buf = []; g.emit('buf'); } }
      // 出陣
      if (g.tutor) return;
      if (L.introT > 0) { L.introT -= dt; if (L.introT <= 0) LINE.nextWave(g); return; }
      if (L.queue.length) {
        L.spawnT -= dt;
        if (L.spawnT <= 0) {
          const s = L.queue[0], end = s.side < 0 ? 0.4 : R.W - 0.4;
          if (!g.foes.some(e => Math.abs(e.x - end) < C.gap + 0.2)) { L.queue.shift(); LINE.spawnOne(g, s.ch, s.side, { spd: s.spd }); L.spawnT = s.every; }
        }
      } else if (L.wave < L.waves.length - 1) {
        if (g.foes.length <= 2) L.introT = 1.0;   // 剩兩個就準備下一陣
      } else if (!g.foes.length && !L.done) { L.done = true; g.arcClear(); return; }   // 這一段寫完：轉到下一段，三段都寫完就升維
      p.wei = Math.min(99, LINE.curl(g) * 100);
    },
    nextWave(g) {
      const L = g.line;
      L.wave++;
      L.queue = L.waves[L.wave].slice();
      L.spawnT = 0.3;
      g.emit('page', LINE.info(g));
    },
    nearest(g, side) {
      const p = g.p; let best = null, bd = 1e9;
      for (const e of g.foes) { if (!e.live || Math.sign(e.x - p.x) !== side) continue; const d = Math.abs(e.x - p.x); if (d < bd) { bd = d; best = e; } }
      return best;
    },

    stroke(g, code) {
      const L = g.line, p = g.p;
      g.marks.push({ code, pts: R.STROKES[code].dot ? null : window.ZHAN_INPUT.strokePts(code, p.x + L.face * 1.0, p.y, 1.2), x: p.x + L.face * 0.9, y: p.y, fx: L.face, fy: 0, r: 0.35, t: 0, life: 0.6, seed: (Math.random() * 1e9) | 0, small: true });
      if (L.stall > 0) { L.queued = code; g.emit('toast', { s: '筆滯', k: 'dim', at: 'you' }); return; }   // 記下來，滯一過就寫（update）
      const t = LINE.front(g, L.face);
      if (!t) { L.k = 0; if (g.buf.length) { g.buf = []; g.emit('buf'); } return; }
      if (L.target !== t) { L.target = t; L.k = 0; }
      if (t.seq[L.k] === code) {
        L.k++; t.flash = 0.1;
        g.buf = t.seq.slice(0, L.k).split('');
        if (L.k >= t.seq.length) LINE.zheng(g, t);
        g.emit('buf');
      } else {
        // 錯筆：從頭寫，面前的敵往前一衝
        L.k = 0; g.buf = []; L.stall = C.stall;
        const lim = p.x + Math.sign(t.x - p.x) * C.stop;
        t.x = Math.sign(t.x - p.x) < 0 ? Math.min(t.x + C.surge, lim) : Math.max(t.x - C.surge, lim);
        g.emit('toast', { s: '錯筆：「' + t.t + '」是 ' + R.seqNames(t.seq) + '（' + R.seqKeys(t.seq) + '）', k: 'red', at: { meet: t } });
        if (!g.tutor) g.run.lineWrong = (g.run.lineWrong || 0) + 1;   // 一字不差：教程裡寫錯的不算
        g.emit('wrong', t.t); g.emit('buf');
        SFX.fizzle();
      }
    },
    zheng(g, t) {
      const L = g.line, p = g.p;
      t.live = false; g.dropFoe(t);
      L.killed++; L.k = 0; g.buf = [];
      g.run.kills++; g.run.zheng = (g.run.zheng || 0) + 1;
      g.flies.push({ ch: t.t, ax: p.x, ay: p.y, bx: t.x, by: t.y, t: 0, T: 0.14 });
      g.text('正', t.x, t.y - 1.0, 'gold');
      for (const c of t.seq) { const a = Math.random() * Math.PI * 2, s = U.rand(2, 4.5); g.parts.push({ x: t.x, y: t.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, t: 0, life: U.rand(0.5, 0.9), s: 0.5, k: 'stroke', code: c, rot: U.rand(-0.4, 0.4) }); }
      for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2, s = U.rand(1, 4); g.parts.push({ x: t.x, y: t.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: U.rand(0.3, 0.7), s: U.rand(0.05, 0.14), k: 'ink' }); }
      SFX.zheng();
      g.emit('zheng', t.t);
    },
    // 筆跡欄：左右兩邊最前面的字
    candidates(g) {
      const L = g.line, out = [];
      for (const side of [-1, 1]) {
        const e = LINE.front(g, side); if (!e) continue;
        out.push({ ch: e.t, seq: e.seq, k: side === L.face && e === L.target ? L.k : 0, side, facing: side === L.face, foe: true });
      }
      return out;
    },
  };
  window.LINE = LINE;
})();
