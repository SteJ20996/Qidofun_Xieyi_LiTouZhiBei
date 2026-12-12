// vivid.js —— 畫面更生動（v0.13.24；v0.13.25 三維、四維；使用者：「介面要不嘗試做得更生動一些……不可照抄」，看過試作與提案頁回「你的建議確實不錯 就按照這個來」）
// 規則、數值、位置都不動，只多畫幾樣「動起來的那一刻」。v0.13.24 先做一維、二維；v0.13.25 三維、四維照鏡頭投影也做（使用者：「三維四維也照這樣做」）：
//   甲 落筆：成字落實的每一筆往外暈一層墨、收筆甩出墨點，落在紙上成斑、慢慢乾；打中的敵往打的方向濺墨。
//      三四維：暈與墨斑落在寫下那一筆的那一層紙（z）上，照鏡頭投影；跟筆一樣不分 w。
//   乙 成字：寫成的招字照台灣楷書的筆順與中線（kai.js）一筆一筆寫出來，寫完墨在紙裡化開一圈，再吃進紙裡（交給 look.js 留在紙上）。
//      試作裡寫完那一頓（0.12 息慢下來）沒搬：會動到手感，要的話得四種難度各跑十八局再上。三四維沒有招，不加。
//   丙 正字：正過的字落定，一筆朱圈照著筆勢圈上去，再吃進紙裡；濺幾點墨。三四維落在字飛到的那一處（不分 w，寫影子身上的字也是），不留在紙上（同一維）。
//   丁 敵有身體（二維、三四維）：字會呼吸；出手前壓低、發抖（顏色說怎麼打，動作說什麼時候打）；衝出去時拉長；挨打往後一頓、壓扁。
//      一維的敵只排隊往前走、沒有蓄勢，不加。三四維只動字身（SPACE.slab 與 drawGhost 的 slabBody）：地上的影子與垂線、紅圈、筆順提示都不跟著動；
//      射墨的敵射之前、塗甩墨與降維之前壓低發抖（預兆跟真的出手對得上：被定住不射的不抖）；墨點不加；
//      四維別的 w 上的影子不呼吸、沒有挨打那一頓，可是它射的墨照樣沿 w 飛過來，所以要出手時照樣壓低發抖。
//   戊 落款：寫完一關或一章，紙的右下角蓋一方朱印；每章刻那一章要悟的（一維「由線及面」、二維「由面及體」、三維「耳聽八方」、四維「心領神會」）。
//      二維每一關寫完都蓋；一維蓋在捲成圈的紙條右下；三維每個胞、四維每一段寫完都蓋在你這一張紙的右下（人站在那一帶就換左下；
//      v0.13.26 起，使用者：「嗯可以」——最後一個敵倒下先停一息再轉場，同二維一關寫完那一息，space.js 的 settle()）。
//      一維的升維卡等印蓋下去才出（ui.js 的 ascHold）；三維寫完乾、四維卷終時印在停的那一息裡已經蓋好。印文跟鎮紙一樣，各語言都留中文、不過 L()。
//      蓋在紙上：畫在墨的那一層，人站在印上面。
//   乙、丙寫出來的字與朱圈也畫在墨的那一層（paperFx；三四維是 SPACE.under）：敵、筆順提示、人照舊畫在上面——提案說好效果不蓋住字與筆順提示。
//   庚 介面：命、墨、塗的條扣掉時留一截淡色，停一下再退；按下的筆鍵是一滴墨落在格裡暈開（樣式在 style.css）。
//   試作的「紙上的風」（案上的細毛飄）沒搬。
// 少動（src/motion.js：暫停面板「畫面動態」，沒選過跟系統）：不放大、不晃、不抖、不呼吸、墨點不飛（直接落成斑）、
// 字與朱圈一下就是寫好的樣子、印不往下壓、條不往回縮（淡掉）；墨斑、朱圈、落款照畫，因為它們不會動。
// 只畫主畫面那一局（ui.js 叫 VIVID.attach(game, render)）；主頁背景的示範局（attract.js，render.bare）不加。
(function () {
  'use strict';
  const U = window.U, R = window.R, RP = window.Renderer.prototype, GP = window.Game.prototype, SP = window.SPACE;
  const INK = '28,26,23', FOE = '52,24,20', RED = '180,57,42', PAPER = '250,244,230';
  const FONT = '"LXGW WenKai TC", "BiauKai", "DFKai-SB", "標楷體", "Kaiti TC", "Kaiti SC", "STKaiti", "KaiTi", "Noto Serif TC", "Noto Serif SC", "Noto Serif CJK TC", "PingFang TC", serif';
  const SEAL = { 1: '由線及面', 2: '由面及體', 3: '耳聽八方', 4: '心領神會' };   // 每章一方：dimClear 給的那一個悟（三維、四維 v0.13.25 刻）
  const V = window.VIVID = {
    on: true, item: { land: true, form: true, zheng: true, body: true, seal: true, ui: true },   // 測試逐項開關用
    fx: [], stains: [], seal: null, key: '', punch: null, g: null, rd: null, SEAL,
  };
  const on = (k) => V.on && V.item[k];
  const mv = () => !(window.MOTION && MOTION.less());   // 會動的那幾樣（放大、抖、呼吸、往後一頓、墨點飛、一筆一筆寫、印壓下來）
  const now = () => performance.now() / 1000;
  const ease = (a) => 1 - (1 - a) * (1 - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const main = (g) => !!g && g === V.g;
  const mainR = (r) => !!r && r === V.rd && !r.bare;

  // ---------- 形狀：不規則的墨團、墨圈（每個效果生一次，之後照著畫） ----------
  function wobble(n, amp) { const h = []; for (let i = 0; i < 4; i++) h.push([rnd(0, 6.28), rnd(-amp, amp) / (i + 1)]); const out = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; let r = 1; for (let j = 0; j < h.length; j++) r += h[j][1] * Math.sin((j + 2) * a + h[j][0]); out.push(r); } return out; }
  function blobPath(ctx, X, Y, r, w) { const n = w.length; ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = (i % n) / n * Math.PI * 2, rr = r * w[i % n]; const x = X + Math.cos(a) * rr, y = Y + Math.sin(a) * rr; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); }

  // ---------- 用中線一筆一筆描出楷書（kai.js：AnimCJK 的台灣楷書，1000 見方、y 朝下） ----------
  const KC = {};
  function kaiOf(ch) {
    if (KC[ch] !== undefined) return KC[ch];
    const K = window.KAI && window.KAI[ch];
    if (!K) return (KC[ch] = null);
    return (KC[ch] = K.d.map((d, i) => {
      const pts = String(K.m[i]).trim().split(/\s+/).map(s => s.split(',').map(Number));
      let len = 0; for (let j = 1; j < pts.length; j++) len += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      return { p: new Path2D(d), m: pts, len: Math.max(1, len) };
    }));
  }
  let off = null;
  function kaiDraw(rd, ctx, ch, X, Y, size, prog, rgb, al, rot) {   // prog：每一筆寫到幾成（0–1）
    const K = kaiOf(ch);
    if (!K) { ctx.save(); ctx.translate(X, Y); if (rot) ctx.rotate(rot); ctx.globalAlpha *= clamp(Math.max(...prog), 0, 1); rd.glyph(ctx, ch, 0, 0, size, 'rgba(' + rgb + ',' + al + ')'); ctx.restore(); return; }
    const s = size / 1000, dpr = rd.dpr || 1, px = Math.ceil(size * dpr) + 4;
    for (let i = 0; i < K.length; i++) {
      const k = prog[i]; if (!(k > 0)) continue;
      if (k >= 1) {
        ctx.save(); ctx.translate(X, Y); if (rot) ctx.rotate(rot); ctx.translate(-size / 2, -size / 2); ctx.scale(s, s);
        ctx.fillStyle = 'rgba(' + rgb + ',' + al + ')'; ctx.fill(K[i].p); ctx.restore(); continue;
      }
      // 寫到一半：在小畫布上沿中線描一道粗線當遮罩，只留下輪廓裡被描到的那一截
      if (!off) off = document.createElement('canvas');
      if (off.width !== px || off.height !== px) { off.width = px; off.height = px; }
      const o = off.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, px, px);
      o.setTransform(s * dpr, 0, 0, s * dpr, 2, 2);
      o.globalCompositeOperation = 'source-over'; o.lineCap = 'round'; o.lineJoin = 'round'; o.lineWidth = 170; o.strokeStyle = '#000';
      o.setLineDash([K[i].len * k + 1, K[i].len + 400]);
      const m = K[i].m; o.beginPath(); o.moveTo(m[0][0], m[0][1]); for (let j = 1; j < m.length; j++) o.lineTo(m[j][0], m[j][1]); o.stroke(); o.setLineDash([]);
      o.globalCompositeOperation = 'source-in'; o.fillStyle = 'rgba(' + rgb + ',' + al + ')'; o.fill(K[i].p); o.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.translate(X, Y); if (rot) ctx.rotate(rot); ctx.drawImage(off, -size / 2 - 2 / dpr, -size / 2 - 2 / dpr, px / dpr, px / dpr); ctx.restore();
    }
  }

  // ---------- 朱圈：一筆圈，起筆重、收筆輕、留個口（同 look.js 留在紙上的那種，這裡多了「畫到幾成」） ----------
  function zhuArc(ctx, cx, cy, r, a0, lw, al, prog) {
    ctx.save(); ctx.lineCap = 'round';
    const n = 40, m = Math.max(1, Math.ceil(n * prog));
    for (let i = 0; i < m; i++) {
      const k0 = i / n, k1 = Math.min(prog, (i + 1) / n), sweep = Math.PI * 1.86, a = a0 + sweep * k0, b = a0 + sweep * k1;
      const rr0 = r * (0.97 + 0.07 * k0), rr1 = r * (0.97 + 0.07 * k1), w = lw * (1.25 - 0.55 * k0);
      ctx.strokeStyle = 'rgba(' + RED + ',' + al * (1 - 0.25 * k0) + ')'; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * rr0, cy + Math.sin(a) * rr0); ctx.lineTo(cx + Math.cos(b) * rr1, cy + Math.sin(b) * rr1); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- 換關、倒下就清掉 ----------
  function keyOf(g) { return [g.dim, g.run ? g.run.page : -1, g.space ? g.space.i : -1, g.state === 'dead' ? 'd' : ''].join('|'); }
  function resetIfNew(g) { const k = keyOf(g); if (V.key !== k) { V.key = k; V.fx.length = 0; V.stains.length = 0; V.seal = null; V.punch = null; } }

  // 打一下：整張畫面往那一點放大一點點再回來（只放大，不露出畫布的邊）。觸控的畫面拿在手上，幅度六成
  function punch(X, Y, amp) {
    if (!mv()) return;
    if (window.TOUCH && TOUCH.on) amp *= 0.6;
    if (!V.punch || V.punch.amp * Math.exp(-(now() - V.punch.t0) / 0.05) < amp) V.punch = { X, Y, amp, t0: now() };
  }

  // ---------- 甲 落筆：落實的筆往外暈一層、收筆甩出墨點；打中的敵往打的方向濺 ----------
  // 紙上的墨：k 'dot' 墨點落在紙上（濕的時候邊上暈一圈、慢慢乾淡）；k 'halo' 落實的那一筆往外暈開一層（畫在筆底下）。
  // 三四維多記一個 z：落在哪一層紙上（筆寫在哪一層，暈就在哪一層；墨點落在甩出去的那一層）
  function stain(x, y, r, rgb, life, z) { V.stains.push({ k: 'dot', x, y, z, r, rgb: rgb || INK, w: wobble(14, 0.12), t0: now(), life: life || rnd(2.6, 4.2) }); if (V.stains.length > 80) V.stains.shift(); }
  function halo(pe) { const m = pe.mark; V.stains.push({ k: 'halo', code: pe.code, pts: m.pts ? m.pts.map(q => q.slice()) : null, x: m.x, y: m.y, z: m.z, fx: m.fx, fy: m.fy, r: m.r, seed: m.seed, t0: now(), life: 1.5 }); }
  // 甩出去的墨點：飛 0.16–0.3 息落成斑（一維不留斑）；少動時不飛，直接落在會落的地方
  function droplets(g, x, y, dx, dy, n, spread, sp, kind, z) {
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(dy, dx) + rnd(-spread, spread), v = rnd(sp[0], sp[1]), vx = Math.cos(a) * v, vy = Math.sin(a) * v, r = rnd(0.05, 0.11);
      if (!mv()) { if (g.dim >= 2) stain(x + vx / 9, y + vy / 9, r * 1.25, kind === 'foe' ? FOE : INK, rnd(2.4, 3.8), z); continue; }
      V.fx.push({ k: 'drop', x, y, z, vx, vy, t0: now(), fly: rnd(0.16, 0.3), r, kind: kind || 'ink' });
    }
  }
  // 一筆落實：墨吃進紙裡（筆的四周暈開）、收筆甩出去，整張畫面往人那裡放大一點點。二維、三四維共用
  function landFx(g, pe) {
    const m = pe.mark, s = R.STROKES[pe.code] || {};
    halo(pe);
    if (s.dot || !m.pts) droplets(g, m.x, m.y, m.fx || 1, m.fy || 0, 2 + ((Math.random() * 2) | 0), 0.7, [3, 6], null, m.z);
    else {
      const P = m.pts, end = P[P.length - 1], y0 = P[Math.max(0, P.length - 2)];
      droplets(g, end[0], end[1], end[0] - y0[0], end[1] - y0[1], 2 + ((Math.random() * 3) | 0), 0.3, [4, 9], null, m.z);   // 收筆甩出去
    }
    const q = V.rd && V.rd.proj(g, [g.p.x, g.p.y, m.z]); if (q) punch(q[0], q[1], 0.006);
  }
  const OS = GP.solid2D;
  GP.solid2D = function (pe, k) {
    const r = OS.call(this, pe, k);
    if (main(this) && on('land') && this.dim === 2 && pe && pe.mark) landFx(this, pe);
    return r;
  };
  // 三四維：筆在寫下的那一層（z）落實（space.js 的 SPACE.solid）
  const OSS = SP.solid;
  SP.solid = function (g, pe, k) {
    const r = OSS.apply(this, arguments);
    if (main(g) && on('land') && g.dim >= 3 && pe && pe.mark) landFx(g, pe);
    return r;
  };
  const OH = GP.hitFoe;
  GP.hitFoe = function (e, dmg, o) {
    const live = e && e.live && !e.ally && !(e.spawnT > 0);
    const r = OH.call(this, e, dmg, o);
    if (main(this) && live && this.dim >= 2) {
      const p = this.p, [dx, dy] = (o && o.dir) || U.norm(e.x - p.x, e.y - p.y);
      if (on('body')) e._vh = { t: now(), dx, dy, k: clamp(dmg / 30, 0.6, 1.6) };
      if (on('land')) { droplets(this, e.x, e.y, dx, dy, 4 + Math.min(4, (dmg / 12) | 0), 0.55, [3, 8], 'foe', e.z); const q = V.rd && V.rd.proj(this, [e.x, e.y, e.z]); if (q && dmg >= 20) punch(q[0], q[1], 0.008); }
    }
    return r;
  };

  // ---------- 乙 成字、丙 正字（attach 時掛上） ----------
  const keep = (g) => (window.LOOK && V.rd && V.rd.keepList ? V.rd.keepList(g) : null);
  function onCast(ch) {
    const g = V.g; if (!on('form') || g.dim !== 2) return;
    const p = g.p, n = (R.SEQ[ch] || '').length || 3, b = g.blooms[g.blooms.length - 1];
    const K = keep(g); if (K && b && b.ch === ch) K.seen.add(b);   // 原本的浮字與留在紙上的那一個都改由這裡寫
    V.fx.push({ k: 'write', ch, x: p.x, y: p.y - 1.2, t0: now(), W: Math.min(0.46, 0.06 * n + 0.12), n, rot: rnd(-0.05, 0.05), kept: false, ring: wobble(48, 0.1) });
    const q = V.rd && V.rd.proj(g, [p.x, p.y]); if (q) punch(q[0], q[1], 0.012);
  }
  function onZheng(ch) {
    const g = V.g; if (g.dim < 1 || !on('zheng')) return;
    const f = g.flies[g.flies.length - 1]; if (!f || f.ch !== ch) return;
    if (f.d3 || g.dim >= 3) {   // 三四維：字飛到遠處那個敵身上（space.js 的 SPACE.zheng），落在那一處；不留在紙上
      if (f.d3 && g.dim >= 3) V.fx.push({ k: 'zheng', ch, x: f.bx, y: f.by, z: f.bz, t0: now(), T: f.T, a0: rnd(0, 6.28), kept: true, fly: f, d3: true });
      return;
    }
    if (g.dim === 2) { const K = keep(g); if (K) K.seen.add(f); }   // 留在紙上的字等朱圈畫完才交給 look.js
    V.fx.push({ k: 'zheng', ch, x: f.bx, y: f.by, t0: now(), T: f.T, a0: rnd(0, 6.28), kept: g.dim !== 2, fly: f });
  }

  // ---------- 紙上的墨斑、寫出來的字、正過的字、印（二維）：都畫在墨的那一層——敵、筆順提示、人照舊畫在上面 ----------
  // 提案說好「任何效果都不准蓋住字與筆順提示」：寫出來的字是墨滲進紙裡，本來就在紙上
  const OI = RP.inkMarks;
  RP.inkMarks = function (ctx, g) {
    const mine = mainR(this) && main(g) && g.dim === 2 && V.on;
    if (mine) { resetIfNew(g); drawStains(this, ctx, g, 'halo'); }   // 暈在筆底下
    const r = OI.apply(this, arguments);
    if (mine) { drawStains(this, ctx, g, 'dot'); paperFx(this, ctx, g, null); if (on('seal')) seal2(this, ctx, g); }
    return r;
  };
  // 寫出來的字（乙）、正過的字落定與朱圈（丙）：照紙上的座標畫（一維照線捲的樣子，M 是 fxDraw 用的同一個換算）
  function paperFx(rd, ctx, g, M) {
    M = M || ((a, b) => [rd.sx(a), rd.sy(b)]);
    const t = now();
    for (let i = V.fx.length - 1; i >= 0; i--) {
      const f = V.fx[i], a = t - f.t0;
      if (f.k === 'write') { if (drawWrite(rd, ctx, g, f, a, M)) V.fx.splice(i, 1); }
      else if (f.k === 'zheng') { if (drawZheng(rd, ctx, g, f, a, M)) V.fx.splice(i, 1); }
    }
  }
  // 一維：線畫完、敵還沒畫之前（剛開始還沒捲時畫的是直線 worldLine，捲了以後是 curledLine，見下面落款那一段）
  const OWL = RP.worldLine;
  const line1 = (rd) => (a, b) => { const q = rd.lineAt(a); return [q[0], q[1] + (b - R.LINE.y) * rd.T]; };
  RP.worldLine = function (ctx) {
    const r = OWL.apply(this, arguments), g = V.g;
    if (mainR(this) && main(g) && g.dim === 1 && V.on) { resetIfNew(g); paperFx(this, ctx, g, line1(this)); }
    return r;
  };
  // 莫比烏斯環：墨點照 proj 換到人這一份（半圈外的換到另一份、上下顛倒），跟敵一樣；暈跟著它底下那一筆（筆畫照原樣畫在原處，不換份）。
  // 三四維（cam 給了）：照這一幀的鏡頭投影到它那一層（z），大小照那一層的遠近
  function drawStains(rd, ctx, g, kind, cam) {
    const t = now(), T = rd.T, still = !mv();
    for (let i = V.stains.length - 1; i >= 0; i--) {
      const s = V.stains[i]; if (s.k !== kind) continue;
      const a = t - s.t0; if (a > s.life) { V.stains.splice(i, 1); continue; }
      if (kind === 'halo') {
        const k = still ? 1 : ease(clamp(a / 0.3, 0, 1)), al = 0.17 * (1 - clamp((a - 0.3) / (s.life - 0.3), 0, 1));
        if (cam) {
          if (s.pts) { const q = s.pts.map(([x, y]) => cam.proj(x, y, s.z)); if (q.some(v => !v)) continue; rd.brushPoly(ctx, s.code, q.map(v => [v[0], v[1]]), R.STROKE_W * q[0][2] * (1.2 + 0.5 * k), 1, INK, al, s.seed); }
          else { const q = cam.proj(s.x, s.y, s.z); if (q) rd.dotBrush(ctx, q[0], q[1], s.fx, s.fy, s.r * q[2] * (0.9 + 0.45 * k), INK, al); }
        } else if (s.pts) rd.brushPoly(ctx, s.code, s.pts.map(([x, y]) => [rd.sx(x), rd.sy(y)]), R.STROKE_W * T * (1.2 + 0.5 * k), 1, INK, al, s.seed);
        else rd.dotBrush(ctx, rd.sx(s.x), rd.sy(s.y), s.fx, s.fy, s.r * T * (0.9 + 0.45 * k), INK, al);
        continue;
      }
      const q = cam ? cam.proj(s.x, s.y, s.z) : rd.proj(g, [s.x, s.y]); if (!q) continue;
      const wet = Math.max(0, 1 - a / 0.7), dry = 1 - clamp((a - s.life * 0.5) / (s.life * 0.5), 0, 1), r = s.r * (cam ? q[2] : T);
      if (wet > 0) { ctx.fillStyle = 'rgba(' + s.rgb + ',' + 0.13 * wet * dry + ')'; blobPath(ctx, q[0], q[1], r * (still ? 1.5 : 1.35 + 0.45 * (1 - wet)), s.w); ctx.fill(); }   // 還濕：邊上暈一圈
      ctx.fillStyle = 'rgba(' + s.rgb + ',' + (0.34 + 0.46 * wet) * dry + ')'; blobPath(ctx, q[0], q[1], r, s.w); ctx.fill();
    }
  }

  // ---------- 一幀：飛在空中的墨點畫在最上面（fxDraw 之後）；字與朱圈落在紙上，見 paperFx ----------
  const OF = RP.fxDraw;
  RP.fxDraw = function (ctx, g, map) {
    if (!mainR(this) || !main(g) || !V.on || (g.dim !== 1 && g.dim !== 2)) return OF.apply(this, arguments);
    resetIfNew(g);
    // 原本的「成字」浮字由這裡一筆一筆寫出來代替；正過的字飛到了以後由這裡落定
    const bl = g.blooms, fl = g.flies, mineF = new Set(V.fx.filter(f => f.k === 'zheng').map(f => f.fly));
    if (on('form') && g.dim === 2) g.blooms = [];
    if (mineF.size) g.flies = fl.filter(f => !(mineF.has(f) && f.t >= f.T));
    try { OF.apply(this, arguments); } finally { g.blooms = bl; g.flies = fl; }
    const T = this.T, M = map || ((a, b) => [this.sx(a), this.sy(b)]), t = now();
    for (let i = V.fx.length - 1; i >= 0; i--) {
      const f = V.fx[i], a = t - f.t0;
      if (f.k === 'drop') {
        if (a >= f.fly) { if (g.dim === 2) stain(f.x + f.vx / 9, f.y + f.vy / 9, f.r * 1.25, f.kind === 'foe' ? FOE : INK, rnd(2.4, 3.8)); V.fx.splice(i, 1); continue; }
        const k = 1 - Math.exp(-9 * a), q = M(f.x + f.vx / 9 * k, f.y + f.vy / 9 * k);
        dropAt(ctx, f, q[0], q[1], T, a);
      }
    }
  };
  // 飛著的一點墨：順著飛的方向拉長一點（T 是這一點所在那一層一格多少點）
  function dropAt(ctx, f, X, Y, T, a) {
    const sp = Math.hypot(f.vx, f.vy) * Math.exp(-9 * a);
    ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.atan2(f.vy, f.vx)); ctx.fillStyle = 'rgba(' + (f.kind === 'foe' ? FOE : INK) + ',0.85)';
    ctx.beginPath(); ctx.ellipse(0, 0, f.r * T * (1 + 0.25 * sp), f.r * T * 0.8, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  function drawWrite(rd, ctx, g, f, a, M) {
    const T = rd.T, q = M(f.x, f.y), size = 2.4 * T, W = f.W, n = f.n, per = W / n, still = !mv();
    // 墨在紙裡化開一圈：寫完那一刻從字的中心往外吃（少動不畫：它是往外擴的）
    const ra = a - W * 0.85;
    if (!still && ra > 0 && ra < 0.9) {
      const k = 1 - Math.exp(-ra / 0.16), rr = (0.6 + 2.2 * k) * T, al = 0.32 * (1 - ra / 0.9);
      ctx.save(); ctx.lineJoin = 'round';
      blobPath(ctx, q[0], q[1], rr, f.ring); ctx.fillStyle = 'rgba(' + INK + ',' + al * 0.18 + ')'; ctx.fill();
      ctx.strokeStyle = 'rgba(' + INK + ',' + al + ')'; ctx.lineWidth = Math.max(1, (0.2 - 0.17 * k) * T); ctx.stroke();
      ctx.restore();
    }
    const prog = []; for (let i = 0; i < n; i++) prog.push(still ? 1 : clamp((a - i * per) / (per * 1.25), 0, 1));
    const hold = W + 0.16, soak = 0.6, al = a < hold ? 0.92 : 0.92 * Math.max(0, 1 - (a - hold) / soak);
    if (!f.kept && a > hold) {   // 交給 look.js：紙上留一個淡淡的大字（照這裡的斜度）
      f.kept = true;
      const K = keep(g); if (K && !g.mob) { K.list.push({ ch: f.ch, x: f.x, y: f.y, k: 'cast', rot: f.rot }); K.ver++; }
    }
    if (al <= 0) return true;
    const soaking = a > hold;
    if (soaking) { ctx.save(); ctx.shadowColor = 'rgba(' + INK + ',' + 0.5 * al + ')'; ctx.shadowBlur = 6 + 14 * (a - hold) / soak; }
    kaiDraw(rd, ctx, f.ch, q[0], q[1], size * (soaking && !still ? 1 + 0.04 * (a - hold) / soak : 1), prog, INK, al, f.rot);
    if (soaking) ctx.restore();
    return false;
  }
  function drawZheng(rd, ctx, g, f, a, M) {
    if (f.arr === undefined) {   // 字飛到了才開始（飛的那一段照遊戲原本的畫法）
      const fl = f.fly; if (fl && fl.t < fl.T && g.flies.indexOf(fl) >= 0) return false;
      f.arr = now();
    }
    const T = rd.T, q = M(f.x, f.y), b = now() - f.arr, still = !mv();
    const r0 = 0.66 * T, lw = Math.max(2, 0.06 * T), draw = still ? 1 : clamp(b / 0.3, 0, 1), fade = clamp((b - 0.55) / 0.55, 0, 1);
    if (!f.splash) { f.splash = true; if (on('land')) droplets(g, f.x, f.y, 0, -1, 6, Math.PI, [2, 4.5]); punch(q[0], q[1], 0.01); }
    // 字落定：一壓（1.15 → 1），再淡成紙上的小字
    const land = still ? 1 : clamp(b / 0.1, 0, 1), sz = 1.3 * T * (1 + 0.3 * (1 - fade)) * (1 + 0.15 * (1 - ease(land)));
    rd.glyph(ctx, f.ch, q[0], q[1], sz, 'rgba(' + INK + ',' + (0.9 * (1 - fade) + 0.1 * fade) + ')');
    zhuArc(ctx, q[0], q[1], r0, f.a0, lw, 0.85 * (1 - fade) + 0.3 * fade, ease(draw));
    if (fade >= 1) {
      if (!f.kept) { f.kept = true; const K = keep(g); if (K && !g.mob) { K.list.push({ ch: f.ch, x: f.x, y: f.y, k: 'zheng', a0: f.a0 }); K.ver++; } }
      return true;
    }
    return false;
  }

  // ---------- 三四維（v0.13.25）：space.js 畫完牆與降維、還沒畫敵之前叫 SPACE.under（紙上的墨、正過的字落定、落款），
  // 畫完雷與風、小地圖之前叫 SPACE.over（飛在空中的墨點）。正過的字飛到了以後由這裡落定，原本停在那裡的那一個先收起來 ----------
  const OSD = SP.draw;
  SP.draw = function (r, g, opt) {
    if (!mainR(r) || !main(g) || !V.on || g.dim < 3) return OSD.apply(this, arguments);
    resetIfNew(g);
    const fl = g.flies, mineF = new Set(V.fx.filter(f => f.k === 'zheng' && f.d3).map(f => f.fly));
    if (mineF.size) g.flies = fl.filter(f => !(mineF.has(f) && f.t >= f.T));
    try { return OSD.apply(this, arguments); } finally { g.flies = fl; }
  };
  SP.under = function (r, g, cam) {
    if (!mainR(r) || !main(g) || !V.on || g.dim < 3 || !cam) return;
    const ctx = r.ctx;
    drawStains(r, ctx, g, 'halo', cam); drawStains(r, ctx, g, 'dot', cam);
    for (let i = V.fx.length - 1; i >= 0; i--) { const f = V.fx[i]; if (f.k === 'zheng' && f.d3 && drawZheng3(r, ctx, g, f, cam)) V.fx.splice(i, 1); }
    if (on('seal')) seal3(r, ctx, g, cam);
  };
  SP.over = function (r, g, cam) {
    if (!mainR(r) || !main(g) || !V.on || g.dim < 3 || !cam) return;
    const ctx = r.ctx, t = now();
    for (let i = V.fx.length - 1; i >= 0; i--) {
      const f = V.fx[i]; if (f.k !== 'drop') continue;
      const a = t - f.t0;
      if (a >= f.fly) { stain(f.x + f.vx / 9, f.y + f.vy / 9, f.r * 1.25, f.kind === 'foe' ? FOE : INK, rnd(2.4, 3.8), f.z); V.fx.splice(i, 1); continue; }
      const k = 1 - Math.exp(-9 * a), q = cam.proj(f.x + f.vx / 9 * k, f.y + f.vy / 9 * k, f.z);
      if (q) dropAt(ctx, f, q[0], q[1], q[2], a);
    }
  };
  // 正過的字落定（三四維）：照二維的樣子（一壓、朱圈照筆勢圈上去、淡掉），大小接著飛到那一處的字
  function drawZheng3(rd, ctx, g, f, cam) {
    if (f.arr === undefined) {   // 字飛到了才開始
      const fl = f.fly; if (fl && fl.t < fl.T && g.flies.indexOf(fl) >= 0) return false;
      f.arr = now();
    }
    const b = now() - f.arr, still = !mv(), fade = clamp((b - 0.55) / 0.55, 0, 1), q = cam.proj(f.x, f.y, f.z);
    if (!f.splash) { f.splash = true; if (on('land')) droplets(g, f.x, f.y, 0, -1, 6, Math.PI, [2, 4.5], null, f.z); if (q) punch(q[0], q[1], 0.01); }
    if (fade >= 1) return true;
    if (!q) return false;   // 落在鏡頭後面：照樣算時間，只是不畫
    // 三維的飛字一路都是 1.3 格（space.js），二維的飛到時已經長到 1.69 格（render.js）；T 照 1.3／1.69 縮，下面照二維的式子算：
    // 落定從飛的字的 1.15 倍壓回飛的字那麼大、淡掉時縮到 1 格，朱圈與粗細跟字的比例同二維（不縮的話，飛到那一幀字一下大五成）
    const T = q[2] / 1.3, r0 = 0.66 * T, lw = Math.max(2, 0.06 * T), draw = still ? 1 : clamp(b / 0.3, 0, 1);
    const land = still ? 1 : clamp(b / 0.1, 0, 1), sz = 1.3 * T * (1 + 0.3 * (1 - fade)) * (1 + 0.15 * (1 - ease(land)));
    rd.glyph(ctx, f.ch, q[0], q[1], sz, 'rgba(' + INK + ',' + (0.9 * (1 - fade) + 0.1 * fade) + ')');
    zhuArc(ctx, q[0], q[1], r0, f.a0, lw, 0.85 * (1 - fade) + 0.3 * fade, ease(draw));
    return false;
  }

  // ---------- 丁 敵有身體（二維）：每個敵畫之前（render.pin）換一次座標；墨暈跟著身體走，頭上的筆順不跟著變形 ----------
  function bodyR(rd, e) { const d = e.d || {}, T = rd.T; return d.dim === 0 ? e.r * T * 1.25 : d.dim === 1 ? 0.8 * T : (d.dim === 3 ? 3.2 : e.t === '大' ? 1.65 : 1.45) * T / 2; }
  function bodyXf(rd, e, x, y) {
    if (e.spawnT > 0) return null;
    if (e._vf && e._vf.n === rd.frameN) return e._vf.X;   // 墨暈與字同一幀用同一個
    const t = now(), T = rd.T, d = e.d || {}, moving = mv(), r = bodyR(rd, e);
    if (x === undefined) { x = rd.sx(e.x); y = rd.sy(e.y); }
    let sx = 1, sy = 1, dx = 0, dy = 0, ay = y, th = 0, st = 1, sn = 1;
    if (moving) { const br = 1 + (d.dim === 3 ? 0.012 : 0.022) * Math.sin(t * 2.3 + (e.id || 0) * 1.7); sx *= br; sy *= br; }   // 呼吸
    if (e.st === 'wind' || e.flingT > 0) {   // 出手前：壓低、發抖
      if (!e._vw) e._vw = t; const q = ease(clamp((t - e._vw) / 0.3, 0, 1));
      sx *= 1 + 0.09 * q; sy *= 1 - 0.13 * q; ay = y + r * 0.85; if (moving) dx += Math.sin(t * 71) * 1.1 * q;
    } else e._vw = 0;
    if (e.st === 'lunge' && e.lv) { th = Math.atan2(e.lv[1], e.lv[0]); st = 1.16; sn = 0.88; }   // 衝出去：順著衝的方向拉長
    else if (e.st === 'charge' && e.u) { const s = e.dir || 1; th = Math.atan2(e.u[1] * s, e.u[0] * s); st = 1.12; sn = 0.9; }
    if (e._vh) {   // 挨打：往後一頓、壓扁
      const a = t - e._vh.t;
      if (a < 0.3) { const f = Math.exp(-a / 0.06) * e._vh.k; if (moving) { dx += e._vh.dx * 0.2 * T * f; dy += e._vh.dy * 0.2 * T * f; } const s2 = 1 - 0.13 * Math.exp(-a / 0.08); sx *= 2 - s2; sy *= s2; }
      else e._vh = null;
    }
    const X = (sx !== 1 || sy !== 1 || dx || dy || th) ? { x, y, ay, sx, sy, dx, dy, th, st, sn } : null;
    e._vf = { n: rd.frameN, X };
    return X;
  }
  function applyXf(ctx, X) {
    ctx.translate(X.dx, X.dy);
    ctx.translate(X.x, X.ay); ctx.scale(X.sx, X.sy); ctx.translate(-X.x, -X.ay);
    if (X.th) { ctx.translate(X.x, X.y); ctx.rotate(X.th); ctx.scale(X.st, X.sn); ctx.rotate(-X.th); ctx.translate(-X.x, -X.y); }
  }
  const OFD = RP.foesDraw;
  RP.foesDraw = function (ctx, g, nw) {
    if (!mainR(this) || !main(g) || !on('body') || g.dim !== 2) return OFD.apply(this, arguments);
    this._vB = { ctx, saved: false, base: null };
    try { return OFD.apply(this, arguments); } finally { if (this._vB.saved) ctx.restore(); this._vB = null; }
  };
  const OFH = RP.foeHalos;
  if (OFH) RP.foeHalos = function (ctx, g) {
    if (!this._vB) return OFH.apply(this, arguments);
    for (const e of g.foes) {
      const X = bodyXf(this, e);
      if (X) { ctx.save(); applyXf(ctx, X); OFH.call(this, ctx, { foes: [e] }); ctx.restore(); } else OFH.call(this, ctx, { foes: [e] });
    }
  };
  const OP = RP.pin;
  RP.pin = function (e, x, y) {
    const B = this._vB;
    if (B) {
      const ctx = B.ctx; if (B.saved) { ctx.restore(); B.saved = false; }
      const X = bodyXf(this, e, x, y);
      if (X) { B.base = ctx.getTransform(); ctx.save(); B.saved = true; applyXf(ctx, X); }
    }
    return OP.apply(this, arguments);
  };
  const OHN = RP.hint;
  RP.hint = function (ctx) {
    const B = this._vB;
    if (B && B.saved && B.base) { ctx.save(); ctx.setTransform(B.base); try { return OHN.apply(this, arguments); } finally { ctx.restore(); } }
    return OHN.apply(this, arguments);
  };
  // 三四維（v0.13.25）：只動字身。space.js 的 SPACE.slab 畫完地上的影子與垂線、要畫字之前叫 render.slabBody（這裡畫那一個敵時才掛上）；
  // 紅圈、塗的命條、筆順提示畫在字之後，不跟著動。射墨的敵射之前（cd 剩 0.3 息）、塗甩墨與降維之前壓低發抖；正過的不抖。
  // 預兆要跟真的出手對得上：射墨的敵被定住（stunT、rootT）就不射，所以不抖；塗被定住照樣甩墨、降維（space.js 的 bossAct 不看 frozen），所以照樣抖。
  // 四維別的 w 上的影子（ghost）：不呼吸（跟你這一層的敵分得開）、筆打不到所以沒有挨打那一頓；可是影子射的墨照樣沿 w 飛過來打得到你
  // （space.js 的 fire 帶 w 的速度、orbs 照四維距離算），所以要出手時照樣壓低發抖——射墨的敵在你的 w 上下晃，多半時候是影子
  function bodyXf3(e, cam, ghost) {
    if (e.spawnT > 0 || e.kind === 'dot') return null;
    const f = cam.proj(e.x, e.y, e.z); if (!f) return null;
    const t = now(), moving = mv(), boss = e.kind === 'boss', r = (boss ? 3.6 : e.kind === 'shield' ? 1.5 : 1.8) * 0.5 * f[2], x = f[0], y = f[1];
    let sx = 1, sy = 1, dx = 0, dy = 0, ay = y;
    if (moving && !ghost) { const br = 1 + (boss ? 0.012 : 0.022) * Math.sin(t * 2.3 + (e.id || 0) * 1.7); sx *= br; sy *= br; }   // 呼吸
    const held = e.doomed || (!boss && (e.stunT > 0 || e.rootT > 0));
    if (!held && ((e.kind === 'shoot' && e.cd < 0.3) || (boss && (e.atkT < 0.3 || e.sweepT < 0.3)))) {   // 出手前：壓低、發抖
      if (!e._vw) e._vw = t; const q = ease(clamp((t - e._vw) / 0.3, 0, 1));
      sx *= 1 + 0.09 * q; sy *= 1 - 0.13 * q; ay = y + r * 0.85; if (moving) dx += Math.sin(t * 71) * 1.1 * q;
    } else e._vw = 0;
    if (e._vh && !ghost) {   // 挨打：往打的方向一頓（照那一層投影）、壓扁
      const a = t - e._vh.t;
      if (a < 0.3) {
        const k = Math.exp(-a / 0.06) * e._vh.k;
        if (moving) { const q = cam.proj(e.x + e._vh.dx * 0.2, e.y + e._vh.dy * 0.2, e.z); if (q) { dx += (q[0] - x) * k; dy += (q[1] - y) * k; } }
        const s2 = 1 - 0.13 * Math.exp(-a / 0.08); sx *= 2 - s2; sy *= s2;
      } else e._vh = null;
    }
    return (sx !== 1 || sy !== 1 || dx || dy) ? { x, y, ay, sx, sy, dx, dy, th: 0 } : null;
  }
  const OSF = SP.drawFoe;
  SP.drawFoe = function (r, g, e, cam, fog) {
    if (!mainR(r) || !main(g) || !on('body') || g.dim < 3 || !e.live) return OSF.apply(this, arguments);
    const ghost = g.dim === 4 && Math.abs((e.w || 0) - (g.p.w || 0)) > R.HYPER.wSlice;   // 同 space.js 的 drawFoe：別的 w 上只畫影子（drawGhost 也叫 slabBody）
    const X = bodyXf3(e, cam, ghost); e._vf = { n: r.frameN, X };   // 記下這一幀（測試看得到；二維也記在這裡）
    if (!X) return OSF.apply(this, arguments);
    r.slabBody = (ctx) => applyXf(ctx, X);
    try { return OSF.apply(this, arguments); } finally { r.slabBody = null; }
  };

  // ---------- 底：打一下時整張畫面往那一點放大一點點 ----------
  // 用 CSS 縮放整張畫布（交給瀏覽器合成，不重畫）：在畫布裡縮放的話，那 0.3 息每一幀整張底圖都要重新取樣，一維量到一幀多 10 毫秒
  const OG = RP.ground;
  RP.ground = function (ctx, g) {
    if (mainR(this) && this.cv) {
      let s = 1;
      if (V.punch) { const a = now() - V.punch.t0; if (a > 0.3 || !mv() || !main(g)) V.punch = null; else s = 1 + V.punch.amp * Math.exp(-a / 0.05); }
      if (s - 1 < 0.0004) s = 1;   // 邊上挪不到半點就停
      const tf = s === 1 ? '' : 'scale(' + s.toFixed(4) + ')', st = this.cv.style;
      if (st.transform !== tf) { if (tf) st.transformOrigin = Math.round(V.punch.X) + 'px ' + Math.round(V.punch.Y) + 'px'; st.transform = tf; }
    }
    return OG.apply(this, arguments);
  };

  // ---------- 戊 落款 ----------
  function sealShape() {
    const pts = [], n = 36; for (let i = 0; i < n; i++) pts.push(rnd(-0.02, 0.02));
    const specks = []; for (let i = 0; i < 26; i++) specks.push([rnd(-0.46, 0.46), rnd(-0.46, 0.46), rnd(0.008, 0.03)]);
    return { pts, specks, rot: rnd(-0.07, -0.02) };
  }
  // 這一刻該不該有印：二維一關最後一個敵倒下（pageDone）到三選一、試玩的待續、整章寫完等升維；一維三段寫完等升維；
  // 三維、四維一胞、一段最後一個敵倒下、停那一息（space.done，v0.13.26）到三選一（三維寫完第二、四、六個胞悟一門筆法）、等升維、卷終
  function sealDue(g) {
    const st = g.state;
    if (g.dim === 2) return (st === 'play' && g.pageDone) || st === 'reward' || st === 'demoend' || st === 'ascend';
    if (g.dim === 1) return st === 'ascend';
    if (g.dim >= 3) return (st === 'play' && !!g.space && g.space.done && !g.tutor) || st === 'reward' || st === (g.dim === 3 ? 'ascend' : 'win');   // 停那一息時又點了「再看一次教學」：教的時候不蓋
    return false;
  }
  // 二維：紙的右下角。環上照蓋下去那一刻的鏡頭記下在紙條的哪一格，之後跟著紙條捲、走過半圈換到另一份就上下顛倒（跟敵一樣）
  function seal2(rd, ctx, g) {
    if (!sealDue(g) || !SEAL[g.dim]) { V.seal = null; return; }
    if (!V.seal) V.seal = { t0: now() + 0.12, sh: sealShape(), ch: SEAL[g.dim], wx: rd.camX + R.W - 1.55, wy: R.H - 1.5 };
    let x = V.seal.wx, y = V.seal.wy, flip = false;
    if (g.mob && g.p) {
      const L = R.MOBIUS.L, half = L / 2 + 0.5;
      for (let i = 0; i < 4 && x - g.p.x > half; i++) { x -= L; y = R.H - y; flip = !flip; }
      for (let i = 0; i < 4 && x - g.p.x < -half; i++) { x += L; y = R.H - y; flip = !flip; }
    }
    sealDraw(rd, ctx, rd.sx(x), rd.sy(y), Math.max(32, 1.9 * rd.T), V.seal.sh.rot, flip);
  }
  // 一維：捲成圈的紙條右下（跟二維一樣是右下角；線上 x = 15 在圈上是四點半的方向），印心壓在線上、四角留在紙條裡。
  // 人多半站在圈底（x = 12）；人站在右下那一帶時換到左下（x = 9）。圈的上半升維卡會蓋住，不放那裡。人照舊站在印上面
  const OCL = RP.curledLine;
  RP.curledLine = function (ctx, alpha, c) {
    const r = OCL.apply(this, arguments);
    const g = V.g;
    if (mainR(this) && main(g) && g.dim === 1 && V.on) { resetIfNew(g); paperFx(this, ctx, g, line1(this)); }   // 寫出來的字、正過的字：紙條上，敵與筆順提示畫在上面
    if (mainR(this) && main(g) && g.dim === 1 && on('seal') && V.on) {
      if (!sealDue(g)) V.seal = null;
      else if (V.seal || c >= 0.99) {   // 圈接上了才蓋
        if (!V.seal) { const px = g.p ? g.p.x : R.W / 2; V.seal = { t0: now() + 0.12, sh: sealShape(), ch: SEAL[1], x1: Math.abs(px - 15) < 1.8 ? 9 : 15 }; }
        const T = this.T, S = clamp(1.25 * T, 32, 64), q = this.lineAt(V.seal.x1, c);
        sealDraw(this, ctx, q[0], q[1], S, V.seal.sh.rot * 0.6, false);
      }
    }
    return r;
  };
  // 三維、四維（每個胞、每一段寫完；v0.13.25 只在寫完乾、卷終）：你這一張紙的右下角（人站在那一帶就換左下）。蓋下去那一刻記下在哪一層，之後走開了印照舊在那一張紙上。
  // 三四維的字都是正對著鏡頭立著畫的，印也一樣（斜著看時不壓扁：印文照舊不小於 13 點）；小地圖在畫面右下的外面，碰不到
  function seal3(rd, ctx, g, cam) {
    if (!sealDue(g) || !SEAL[g.dim]) { V.seal = null; return; }
    if (!V.seal) {
      const p = g.p, S3 = R.SPACE, rx = S3.X - 1.6, ry = S3.Y - 1.6, near = Math.abs(p.x - rx) < 2.6 && Math.abs(p.y - ry) < 2.6;
      V.seal = { t0: now() + 0.12, sh: sealShape(), ch: SEAL[g.dim], wx: near ? 1.6 : rx, wy: ry, wz: p.z };
    }
    const q = cam.proj(V.seal.wx, V.seal.wy, V.seal.wz); if (!q) return;
    sealDraw(rd, ctx, q[0], q[1], Math.max(32, 1.9 * q[2]), V.seal.sh.rot, false);
  }
  // 一維卷終先蓋印、再出升維卡（同二維：一關寫完先蓋印，一息後才出三選一）。ui.js 問 holds()，再每幀問 settled()。
  // 三維寫完乾、四維卷終：印在停的那一息（v0.13.26）裡已經蓋好，不用再等（settled 了就不擋）；四維卷終的卡本來就等 1.2 息才出
  V.holds = (o) => !!(V.on && on('seal') && o && (o.from === 1 || o.from === 3) && SEAL[o.from] && main(V.g) && !V.settled());
  V.settled = () => !!V.seal && now() - V.seal.t0 > (mv() ? 0.11 : 0) + 0.45;   // 壓下去了、再停一下讓人看見
  function sealDraw(rd, ctx, X, Y, S, rot, flip) {
    const a = now() - V.seal.t0; if (a < 0) return;
    const moving = mv(), fall = moving ? clamp(a / 0.11, 0, 1) : 1, k = 1 + 0.5 * (1 - fall) * (1 - fall), sh = V.seal.sh, txt = V.seal.ch;
    if (fall >= 1 && !V.seal.hit) { V.seal.hit = true; punch(X, Y, 0.012); }
    ctx.save(); ctx.translate(X, Y); ctx.rotate(rot); ctx.scale(k, flip ? -k : k);
    if (fall >= 1) { const b = moving ? clamp((a - 0.11) / 0.4, 0, 1) : 1; ctx.fillStyle = 'rgba(' + RED + ',' + 0.12 * (1 - b * 0.5) + ')'; ctx.fillRect(-S / 2 - 3 * b, -S / 2 - 3 * b, S + 6 * b, S + 6 * b); }   // 印泥往外吃一點
    ctx.globalAlpha *= 0.25 + 0.75 * fall;
    ctx.beginPath();
    const n = sh.pts.length;
    for (let i = 0; i < n; i++) {   // 四邊有一點點不平
      const u = i / n, side = (u * 4) | 0, f = u * 4 - side, j = sh.pts[i] * S;
      const P = side === 0 ? [-S / 2 + S * f, -S / 2 + j] : side === 1 ? [S / 2 + j, -S / 2 + S * f] : side === 2 ? [S / 2 - S * f, S / 2 + j] : [-S / 2 + j, S / 2 - S * f];
      i ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]);
    }
    ctx.closePath(); ctx.fillStyle = 'rgba(' + RED + ',0.93)'; ctx.fill();
    ctx.fillStyle = 'rgba(' + PAPER + ',0.97)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fs = Math.max(13, Math.round(S * 0.42)), c = S * 0.22;
    ctx.font = 'bold ' + fs + 'px ' + FONT;
    // 印文右行先讀：第一、二字在右邊一行，第三、四字在左邊一行（不轉簡體，同鎮紙）
    ctx.fillText(txt[0], c, -c); ctx.fillText(txt[1], c, c); ctx.fillText(txt[2], -c, -c); ctx.fillText(txt[3], -c, c);
    ctx.fillStyle = 'rgba(' + PAPER + ',0.85)';
    for (const s of sh.specks) { ctx.beginPath(); ctx.arc(s[0] * S, s[1] * S, s[2] * S, 0, 7); ctx.fill(); }   // 印泥沒吃到的小白點
    ctx.restore();
  }

  // ---------- 庚 介面：命、墨、塗的條扣掉時留一截淡色，停一下再退（少動：停一下就淡掉，不往回縮） ----------
  const LAG = [];
  function lagInit() {
    for (const [id, k] of [['hp-fill', 'hp'], ['ink-fill', 'ink'], ['boss-fill', 'boss']]) {
      const f = document.getElementById(id), d = document.getElementById(k + '-lag'); if (!f || !d) continue;
      LAG.push({ f, d, v: null, p: null, hold: 0, fade: 0, o: '', w: '' });
    }
  }
  function lagTick(dt) {
    const u = on('ui'), still = !mv();
    for (const L of LAG) {
      const p = parseFloat(L.f._p != null ? L.f._p : '1');
      if (!u || L.v == null || p >= L.v) { L.v = p; L.hold = 0; L.fade = 0; }
      else if (L.p != null && p < L.p - 1e-4) { L.hold = 0.42; L.fade = 0; }   // 又扣了一下：從頭停（連著挨打時那一截一直留著）
      else if (L.hold > 0) L.hold -= dt;
      else if (still) { L.fade += dt; if (L.fade >= 0.24) { L.v = p; L.fade = 0; } }
      else L.v = Math.max(p, L.v - Math.max(0.12 * dt, (L.v - p) * Math.min(1, dt * 4.5)));
      L.p = p;
      const show = u && L.v > p + 0.002 && !(still && L.fade > 0), w = L.v.toFixed(4), o = show ? '1' : '0';
      if (L.w !== w) { L.w = w; L.d.style.setProperty('--lag', w); }
      if (L.o !== o) { L.o = o; L.d.style.opacity = o; }
    }
  }

  // ---------- 接上主畫面那一局 ----------
  V.attach = function (game, render) {
    V.g = game; V.rd = render;
    game.on('cast', onCast);
    game.on('zheng', onZheng);
    lagInit();
    // 印文用粗體霞鶩文楷：先叫字型載進來（畫布上的字不會自己觸發載入；載到前那幾幀照系統的粗體）
    try { if (document.fonts && document.fonts.load) document.fonts.load('700 32px "LXGW WenKai TC"', Object.values(SEAL).join('')).catch(() => {}); } catch (e) { /* 沒有就照系統字 */ }
  };
  V.hud = function (dt) { lagTick(Math.min(0.1, dt || 0)); };
  // 全清；記下現在這一關，免得下一幀又當成換了關再清一次（清掉 reset 之後、下一幀之前才寫的字）
  V.reset = function () { V.fx.length = 0; V.stains.length = 0; V.seal = null; V.punch = null; V.key = V.g ? keyOf(V.g) : ''; };
})();
