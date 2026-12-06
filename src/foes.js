// foes.js —— 二維（紙面）的敵：墨點、散筆（只沿自己那條線衝）、錯字、塗（頭目）；合字；文正過來之後替人打
// 紙背（mirror）：散筆的軸左右相反（丿看起來是捺）；莫比烏斯環（mob）：沒有左右的邊，出生在人的兩側。
(function () {
  'use strict';
  const U = window.U, R = window.R;

  function axisU(a) { return R.STROKES[a].u; }

  const FOES = {
    spawn(g, t, x, y, o) {
      o = o || {};
      const d = R.FOES[t], p = g.p;
      if (x === null || x === undefined) {
        if (d.dim === 3) { x = g.mob ? p.x + 9 : R.W / 2; y = 2.4; }
        else if (g.mob) { x = p.x + (Math.random() < 0.5 ? -1 : 1) * U.rand(9, 14); y = U.rand(1, R.H - 1); }
        else {
          let best = null;
          for (let i = 0; i < 24; i++) {
            const side = Math.floor(Math.random() * 4), m = 0.9;
            const cx = side === 0 ? m : side === 1 ? R.W - m : U.rand(m, R.W - m);
            const cy = side === 2 ? m : side === 3 ? R.H - m : U.rand(m, R.H - m);
            best = [cx, cy];
            if (U.dist(cx, cy, p.x, p.y) >= 6) break;
          }
          [x, y] = best;
        }
      }
      const hp = d.hp * g.foeMul('hp');
      const e = {
        id: g.nextId++, t, d, x, y, r: d.r, hp, hpMax: hp, live: true,
        spawnT: (o.merged ? 0.35 : 0.8) + (o.delay || 0), st: 'idle', stT: 0, cd: U.rand(0.6, 1.6),
        slowT: 0, rootT: 0, stunT: 0, fearT: 0, kx: 0, ky: 0, flash: 0, touchCd: 0,
        ally: false, allyT: 0, merge: null, mate: 0, wob: Math.random() * 10, dir: 1, traveled: 0,
      };
      if (d.dim === 1) { e.u = axisU(d.axis); if (g.mirror) { e.u = [-e.u[0], e.u[1]]; e.mirror = true; } }
      else if (g.mirror) e.mirror = true;
      if (d.dim === 3) { e.atkT = 2.2; e.atkI = 0; e.sweepT = 4; e.phase = 1; g.boss = e; }
      g.foes.push(e);
      return e;
    },

    // 敵追誰：分身在九格內就追分身；正字了的敵追最近的敵
    target(g, e) {
      const p = g.p;
      if (e.ally) {
        let best = null, bd = 1e9;
        for (const o of g.foes) if (!o.ally && o.live && o.spawnT <= 0) { const dd = U.dist(o.x, o.y, e.x, e.y); if (dd < bd) { bd = dd; best = o; } }
        return best ? { x: best.x, y: best.y, r: best.r, foe: best } : { x: p.x, y: p.y, r: p.r, idle: true };
      }
      const dc = g.decoy();
      if (dc && U.dist(dc.x, dc.y, e.x, e.y) < 9) return { x: dc.x, y: dc.y, r: 0.4, decoy: dc };
      return { x: p.x, y: p.y, r: p.r, player: true };
    },
    // 碰到目標：人就傷人，分身就扣分身，敵就打敵
    strike(g, e, tg, dmg) {
      if (tg.player) return g.hurt(dmg, e.t);
      if (tg.decoy) { tg.decoy.hp -= dmg * g.foeMul('dmg'); return true; }
      if (tg.foe) { g.hitFoe(tg.foe, dmg * 1.5, {}); return true; }
      return false;
    },

    update(g, e, fdt, dt) {
      if (e.spawnT > 0) { e.spawnT -= fdt; return; }
      const d = e.d;
      e.flash = Math.max(0, e.flash - dt);
      e.slowT = Math.max(0, e.slowT - fdt); e.rootT = Math.max(0, e.rootT - fdt); e.stunT = Math.max(0, e.stunT - fdt); e.fearT = Math.max(0, e.fearT - fdt);
      e.touchCd = Math.max(0, e.touchCd - fdt); e.cd = Math.max(0, e.cd - fdt);
      if (e.ally) { e.allyT -= dt; if (e.allyT <= 0) { g.text('歸', e.x, e.y - e.r - 0.2, 'gold'); e.live = false; g.dropFoe(e); FOES.shatter(g, e); return; } }
      // 被推
      e.x += e.kx * fdt; e.y += e.ky * fdt;
      const decay = Math.exp(-8 * fdt); e.kx *= decay; e.ky *= decay;
      if (e.merge) { FOES.mergeStep(g, e, fdt); FOES.bound(g, e); return; }
      if (e.stunT > 0) { if (e.st === 'wind' || e.st === 'charge' || e.st === 'lunge') { FOES.interrupt(g, e); e.st = 'rest'; e.stT = 0.4; } FOES.bound(g, e); return; }
      const tg = FOES.target(g, e), K = g.foeMul('spd');
      const spd = d.spd * K * (e.slowT > 0 ? 0.6 : 1);
      let mx = 0, my = 0;
      if (e.fearT > 0 && !e.ally) { [mx, my] = U.norm(e.x - g.p.x, e.y - g.p.y); }
      else if (d.dim === 0) [mx, my] = FOES.dot(g, e, tg);
      else if (d.dim === 1) [mx, my] = FOES.line(g, e, tg, fdt);
      else if (d.dim === 2) [mx, my] = FOES.glyph(g, e, tg, fdt);
      else [mx, my] = FOES.boss(g, e, tg, fdt);
      if (e.rootT > 0) { mx = 0; my = 0; }
      const fast = e.st === 'charge' ? d.charge * K : e.st === 'lunge' ? 9 * K : spd;
      e.x += mx * fast * fdt; e.y += my * fast * fdt;
      FOES.bound(g, e);
      // 碰到人（或分身）就傷；衝與撲另算，在各自的狀態裡
      if (!e.ally && d.touch && e.touchCd <= 0 && e.st !== 'charge' && e.st !== 'lunge' && U.dist(e.x, e.y, tg.x, tg.y) < e.r + tg.r) {
        if (FOES.strike(g, e, tg, d.touch)) {
          e.touchCd = 1;
          if (d.dim === 0) { e.live = false; g.dropFoe(e); FOES.shatter(g, e); }   // v0.13.18 墨點咬一口就散：不算你斃的、不掉墨、不推字帖的條（三維 v0.13.17 的 SPACE.splat 同一條）
        }
      }
    },
    // 不出紙、碰土牆；散筆衝進土牆就暈
    bound(g, e) {
      const m = e.r * 0.6;
      if (e.st === 'charge' && (e.y < m || e.y > R.H - m || (!g.mob && (e.x < m || e.x > R.W - m)))) { e.st = 'rest'; e.stT = 0.9; }
      if (!g.mob) e.x = U.clamp(e.x, m, R.W - m);
      e.y = U.clamp(e.y, m, R.H - m);
      for (const s of g.sp) if (s.kind === 'wall' && g.pushOut(e, s) && e.st === 'charge') {
        e.st = 'rest'; e.stT = 0.6; e.stunT = s.stun; g.hitFoe(e, s.dmg, {}); g.text('暈', e.x, e.y - 0.6);
      }
    },

    // 零維：墨點，抖著往目標飄
    dot(g, e, tg) {
      const [nx, ny] = U.norm(tg.x - e.x, tg.y - e.y), a = Math.sin(g.t * 3 + e.wob) * 0.6;
      return [nx * Math.cos(a) - ny * Math.sin(a), nx * Math.sin(a) + ny * Math.cos(a)];
    },

    // 一維：散筆。平常橫著挪自己那條線去對準目標；對準了就蓄勢、沿線直衝
    line(g, e, tg, fdt) {
      const u = e.u, n = [-u[1], u[0]], dx = tg.x - e.x, dy = tg.y - e.y;
      const along = dx * u[0] + dy * u[1], perp = dx * n[0] + dy * n[1];
      if (e.st === 'wind') { e.stT -= fdt; if (e.stT <= 0) { e.st = 'charge'; e.stT = 1.0; e.traveled = 0; } return [0, 0]; }
      if (e.st === 'charge') {
        e.stT -= fdt; e.traveled += e.d.charge * fdt;
        if (U.dist(e.x, e.y, tg.x, tg.y) < e.r + tg.r + 0.1) { FOES.strike(g, e, tg, e.d.dmg); e.st = 'rest'; e.stT = 0.9; return [0, 0]; }
        if (e.stT <= 0 || e.traveled > 10) { e.st = 'rest'; e.stT = 0.9; }
        return [u[0] * e.dir, u[1] * e.dir];
      }
      if (e.st === 'rest') { e.stT -= fdt; if (e.stT <= 0) { e.st = 'idle'; e.cd = 0.6; } return [0, 0]; }
      // 想合字的散筆：附近有湊得成字的同伴就靠過去
      const mate = FOES.mateOf(g, e);
      if (mate) { const [mx, my] = U.norm(mate.x - e.x, mate.y - e.y); return [mx * 0.7, my * 0.7]; }
      if (Math.abs(perp) < 0.55 && Math.abs(along) < 9 && e.cd <= 0) { e.st = 'wind'; e.stT = 0.5; e.dir = Math.sign(along) || 1; return [0, 0]; }
      const vp = Math.sign(perp) * Math.min(1, Math.abs(perp) * 1.5);
      const va = Math.abs(along) > 4 ? Math.sign(along) * 0.45 : Math.abs(along) < 2.5 ? -Math.sign(along) * 0.35 : 0;
      return [n[0] * vp + u[0] * va, n[1] * vp + u[1] * va];
    },

    // 二維：錯字（正字之後也用同一套，只是打的是敵）
    glyph(g, e, tg, fdt) {
      const d = e.d, dist = U.dist(e.x, e.y, tg.x, tg.y), [nx, ny] = U.norm(tg.x - e.x, tg.y - e.y);
      const side = e.ally ? 'ally' : 'foe';
      if (e.ally && tg.idle) return dist > 2 ? [nx * 0.8, ny * 0.8] : [0, 0];
      if (e.st === 'rest') { e.stT -= fdt; if (e.stT <= 0) e.st = 'idle'; return [0, 0]; }
      if (d.act === 'cross') {
        if (e.st === 'wind') { e.stT -= fdt; if (e.stT <= 0) { e.st = 'rest'; e.stT = 0.3; } return [0, 0]; }
        if (e.cd <= 0 && dist < 11) {
          e.st = 'wind'; e.stT = 0.8; e.cd = d.cd / g.foeMul('spd');
          const x0 = g.mob ? e.x - 13 : 0, x1 = g.mob ? e.x + 13 : R.W;
          g.hz.push({ kind: 'line', side, owner: e, ax: x0, ay: e.y, bx: x1, by: e.y, w: 0.7, warn: 0.8, t: 0, life: 0.15, dmg: d.dmg, hit: new Set(), boom: true });
          g.hz.push({ kind: 'line', side, owner: e, ax: e.x, ay: 0, bx: e.x, by: R.H, w: 0.7, warn: 0.8, t: 0, life: 0.15, dmg: d.dmg, hit: new Set() });
          return [0, 0];
        }
        const want = 4.5;   // 保持距離
        return dist > want + 0.6 ? [nx, ny] : dist < want - 0.6 ? [-nx, -ny] : [-ny * 0.4, nx * 0.4];
      }
      if (d.act === 'lunge') {
        if (e.st === 'wind') { e.stT -= fdt; if (e.stT <= 0) { e.st = 'lunge'; e.stT = 0.32; e.hitDone = false; } return [0, 0]; }
        if (e.st === 'lunge') {
          e.stT -= fdt;
          if (!e.hitDone && dist < e.r + tg.r + 0.15) { e.hitDone = true; FOES.strike(g, e, tg, d.dmg); }
          if (e.stT <= 0) { e.st = 'rest'; e.stT = 0.5; }
          return e.lv;
        }
        if (e.cd <= 0 && dist < 2.6) { e.st = 'wind'; e.stT = 0.35; e.cd = d.cd / g.foeMul('spd'); e.lv = [nx, ny]; return [0, 0]; }
        return [nx, ny];
      }
      if (d.act === 'ring') {
        if (e.st === 'wind') { e.stT -= fdt; if (e.stT <= 0) { e.st = 'rest'; e.stT = 0.5; } return [0, 0]; }
        if (e.cd <= 0 && dist < 5) {
          e.st = 'wind'; e.stT = 0.8; e.cd = d.cd / g.foeMul('spd');
          g.hz.push({ kind: 'ring', side, owner: e, x: e.x, y: e.y, R: 4, w: 0.7, warn: 0.8, t: 0, life: 0.55, dmg: d.dmg, hit: new Set(), boom: true });
          return [0, 0];
        }
        return dist > 2.2 ? [nx, ny] : [0, 0];
      }
      return [nx, ny];
    },

    // 三維之下的頭目：塗。三段：一半命以上照常；一半以下會「降維」——一條墨線掃過整張紙，只留一道缺口；四分之一以下橫豎交替
    boss(g, e, tg, fdt) {
      const p = g.p, frac = e.hp / e.hpMax;
      const ph = frac > 0.5 ? 1 : frac > 0.25 ? 2 : 3;
      if (ph !== e.phase) { e.phase = ph; e.sweepT = Math.min(e.sweepT, 2.5); g.emit('toast', { s: ph === 2 ? '塗要降維了：找那道缺口' : '塗急了：橫豎都會掃', k: 'red', at: { meet: e } }); }
      e.atkT -= fdt;
      if (e.atkT <= 0) {
        e.atkT = (ph === 1 ? 2.6 : 2.1) / g.foeMul('spd');
        const cyc = ['smear', 'fling', 'spawn', 'smear', 'dots', 'fling'], act = cyc[e.atkI++ % cyc.length];
        if (act === 'fling') { e.flingT = 0.6; e.flingA = Math.random() * Math.PI; }   // 甩墨先蓄勢：塗泛紅、畫出要飛的方向，看得到就閃得掉
        else FOES.bossAct(g, e, act);
      }
      if (e.flingT > 0) { e.flingT -= fdt; if (e.flingT <= 0) FOES.bossAct(g, e, 'fling'); }
      if (ph >= 2) {
        e.sweepT -= fdt;
        if (e.sweepT <= 0) {
          const vert = !g.mob && ph === 3 && (e.sweeps = (e.sweeps || 0) + 1) % 2 === 0;   // 環上只有橫掃（沒有左右的邊可以從頭掃到尾）
          e.sweepT = (ph === 3 ? 9 : 11) / g.foeMul('spd');
          const span = vert ? R.H : R.W, gw = 3.2, g0 = g.mob ? p.x + U.rand(-8, 5) : U.rand(0.5, span - gw - 0.5);
          g.hz.push({ kind: 'sweep', side: 'foe', axis: vert ? 'v' : 'h', pos: -0.4, speed: vert ? R.W / 4.5 : R.H / 3.4, gap: [g0, g0 + gw], dmg: 30, warn: 1.4, t: 0, hit: new Set(), boom: true, by: e, cost: e.d.sweepCost || 0 });   // by／cost：躲過了，塗自己淡一層（v0.13.19，game.js 的 updateHazards）
          SFX.sweep();
        }
      }
      // 走：繞到離人五格的地方，慢慢地
      const [ax, ay] = U.norm(e.x - p.x, e.y - p.y), wx = p.x + ax * 5, wy = p.y + ay * 5;
      const dd = U.dist(e.x, e.y, wx, wy);
      return dd > 0.5 ? U.norm(wx - e.x, wy - e.y) : [0, 0];
    },
    bossAct(g, e, act) {
      const p = g.p, side = 'foe';
      if (act === 'smear') {   // 塗抹：三團墨池，先在地上畫出紅圈
        const spots = [[p.x, p.y]];
        for (let i = 0; i < 2; i++) spots.push([g.clampX(p.x + U.rand(-3, 3), 1), U.clamp(p.y + U.rand(-3, 3), 1, R.H - 1)]);
        for (const [x, y] of spots) g.hz.push({ kind: 'pool', side, x, y, r: 1.3, warn: 1.0, t: 0, life: 5, dmg: 9 * 0.25, tick: 0, hit: new Set(), seed: (Math.random() * 1e9) | 0 });
      } else if (act === 'fling') {   // 甩墨：幾團墨（fling）朝四面飛
        const a0 = e.flingA !== undefined ? e.flingA : Math.random() * Math.PI, n = e.d.fling || 8, vol = { hit: false };   // vol：同一次甩的墨最多中一團（v0.13.19：貼著塗時幾團同一幀打中，紅線看得到也閃不掉）
        for (let i = 0; i < n; i++) { const a = a0 + i * Math.PI * 2 / n; g.hz.push({ kind: 'blob', side, x: e.x, y: e.y, vx: Math.cos(a) * 5.5, vy: Math.sin(a) * 5.5, r: 0.35, range: 16, dmg: 10, warn: 0, t: 0, hit: new Set(), vol }); }
        SFX.fling();
      } else if (act === 'spawn') {
        if (g.hostiles().length < 14) for (let i = 0; i < 3; i++) { const a = Math.random() * Math.PI * 2; FOES.spawn(g, U.pick(['一', '丨', '丿', '乀']), g.clampX(e.x + Math.cos(a) * 2.2, 1), U.clamp(e.y + Math.sin(a) * 2.2, 1, R.H - 1), { merged: true }); }
      } else if (act === 'dots') {
        const nd = e.d.dots || 6;   // v0.13.16 灑幾個、場上滿幾個就不灑（R.FOES 的 dots、dotCap）
        if (g.hostiles().length < (e.d.dotCap || 16)) for (let i = 0; i < nd; i++) { const a = i * Math.PI * 2 / nd; FOES.spawn(g, '丶', g.clampX(e.x + Math.cos(a) * 1.8, 1), U.clamp(e.y + Math.sin(a) * 1.8, 1, R.H - 1), { merged: true }); }
      }
    },

    // 打斷：還沒落下的蓄勢一筆勾銷
    interrupt(g, e) { g.hz = g.hz.filter(h => !(h.owner === e && h.warn > 0)); if (e.st === 'wind') { e.st = 'rest'; e.stT = 0.4; } },

    // ---------- 合字 ----------
    canMerge(g) { return g.run && g.dim === 2 && (g.run.page >= 1 || g.wave >= 2 || g.run.loop > 0); },   // 正面第三陣起才合（續卷每一陣都合）
    mateOf(g, e) {   // 附近四格內湊得成字的同伴
      if (!FOES.canMerge(g) || e.ally || e.merge) return null;
      let best = null, bd = 4;
      for (const o of g.foes) {
        if (o === e || o.ally || o.merge || !o.live || o.spawnT > 0 || !R.MERGE[R.mergeKey(e.t, o.t)]) continue;
        const dd = U.dist(o.x, o.y, e.x, e.y); if (dd < bd) { bd = dd; best = o; }
      }
      return best;
    },
    checkMerges(g) {
      if (!FOES.canMerge(g)) return;
      let active = g.foes.filter(e => e.merge).length / 2;
      const fs = g.foes.filter(e => !e.ally && !e.merge && e.live && e.spawnT <= 0 && e.d.dim <= 2 && e.st !== 'charge' && e.st !== 'lunge' && e.stunT <= 0);
      for (let i = 0; i < fs.length && active < R.MERGE_CAP; i++) for (let j = i + 1; j < fs.length; j++) {
        const a = fs[i], b = fs[j]; if (a.merge || b.merge) continue;
        const into = R.MERGE[R.mergeKey(a.t, b.t)];
        if (!into || U.dist(a.x, a.y, b.x, b.y) > R.MERGE_R + a.r + b.r - 0.6) continue;
        FOES.interrupt(g, a); FOES.interrupt(g, b);
        a.merge = { o: b, T: R.MERGE_T, into }; b.merge = { o: a, T: R.MERGE_T, into };
        a.st = b.st = 'idle'; active++;
        SFX.merging();
        break;
      }
    },
    mergeStep(g, e, fdt) {
      const m = e.merge, o = m.o;
      if (!o.live || !o.merge) { e.merge = null; return; }
      const mx = (e.x + o.x) / 2, my = (e.y + o.y) / 2, [nx, ny] = U.norm(mx - e.x, my - e.y);
      e.x += nx * 0.8 * fdt; e.y += ny * 0.8 * fdt;
      m.T -= fdt;
      if (m.T <= 0 && e.id < o.id) {
        for (const x of [e, o]) { x.live = false; g.dropFoe(x); }
        const n = FOES.spawn(g, m.into, mx, my, { merged: true });
        g.emit('toast', { s: '合 · ' + m.into, k: 'red', at: { meet: n } });   // 名籤：掛在合成的那個字頭上（v0.13.10）
        g.text('合', n.x, n.y - 0.8, 'red');
        SFX.merged();
      }
    },
    cancelMerge(g, e) {
      const m = e.merge; if (!m) return;
      e.merge = null; e.st = 'rest'; e.stT = 0.5;
      if (m.o && m.o.merge) { m.o.merge = null; m.o.st = 'rest'; m.o.stT = 0.5; }
      g.text('散', e.x, e.y - 0.6);
    },

    // 敵與敵互相擠開（塗重，擠不太動）
    separate(g) {
      const fs = g.foes;
      for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
        const a = fs[i], b = fs[j]; if (a.spawnT > 0 || b.spawnT > 0) continue;
        if (a.merge && a.merge.o === b) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = (a.r + b.r) * 0.9;
        if (d >= min || d === 0) continue;
        const push = (min - d) / 2, nx = dx / d, ny = dy / d;
        const wa = a.d.dim === 3 ? 0.1 : b.d.dim === 3 ? 1.9 : 1, wb = 2 - wa;
        a.x -= nx * push * wa; a.y -= ny * push * wa; b.x += nx * push * wb; b.y += ny * push * wb;
      }
    },

    // 散掉：字碎成它的筆畫，筆與點化成墨
    shatter(g, e) {
      const seq = e.d.dim === 2 ? R.SEQ[e.t] : e.d.dim === 1 ? e.d.axis : e.d.dim === 3 ? 'HSPNDHSPND' : '';
      for (const c of seq) { const a = Math.random() * Math.PI * 2, s = U.rand(2, 5); g.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: U.rand(0.6, 1.0), s: 0.5, k: 'stroke', code: c, rot: U.rand(-0.4, 0.4) }); }
      const n = e.d.dim === 3 ? 30 : 6 + e.d.dim * 3;
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = U.rand(1, 6); g.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: U.rand(0.4, 0.9), s: U.rand(0.05, 0.18), k: 'ink' }); }
      if (e.d.dim === 3) {   // 塗散了，紙上剩下的筆與點一起化開
        for (const o of g.foes.slice()) if (!o.ally && o.live) { o.live = false; g.dropFoe(o); FOES.shatter(g, o); }
        g.shake = Math.max(g.shake, 1.0);
      }
    },
  };
  window.FOES = FOES;
})();
