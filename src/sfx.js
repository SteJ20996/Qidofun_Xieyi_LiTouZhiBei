// sfx.js —— 程序化音效：沒有任何音檔，全靠 Web Audio 現場合成（做法沿用《山海有形》）
// 十筆各有各的筆聲：橫平、豎沉、撇快而收、捺先輕後重、點短促、提上揚、鉤一挑、折一頓；成字是一聲磬，筆畫越多磬越低越長；正字清脆。
(function () {
  'use strict';
  // v0.13.8 聲音開關記在 xieyi.zhan.mute（'1' 靜音）：暫停面板的「聲音 開／關」與 N 鍵共用，下次打開照舊
  const MUTE = 'xieyi.zhan.mute';
  const SFX = { ctx: null, out: null, muted: (() => { try { return localStorage.getItem(MUTE) === '1'; } catch (e) { return false; } })(), noiseBuf: null };
  SFX.init = function () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.gain.value = 0.42; this.out.connect(this.ctx.destination);
      const n = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    } catch (e) { this.ctx = null; }
  };
  SFX.set = function (m) { this.muted = !!m; try { localStorage.setItem(MUTE, m ? '1' : '0'); } catch (e) { /* 記不住也照樣開關 */ } return this.muted; };
  SFX.toggle = function () { return this.set(!this.muted); };
  SFX.play = function (fn) {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    try { fn(this.ctx, this.out, this.ctx.currentTime); } catch (e) { /* 音效失敗不影響遊戲 */ }
  };
  function swoosh(c, out, t, f0, f1, dur, vol, q) {
    const src = c.createBufferSource(); src.buffer = SFX.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q || 1.4;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.7);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out); src.start(t); src.stop(t + dur + 0.05);
  }
  function tone(c, out, t, freq, dur, vol, type, slideTo) {
    const o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  const STROKE = {
    H: (c, o, t) => swoosh(c, o, t, 700, 1500, 0.2, 0.42),
    S: (c, o, t) => swoosh(c, o, t, 500, 260, 0.22, 0.45),
    P: (c, o, t) => swoosh(c, o, t, 2200, 700, 0.16, 0.4),
    N: (c, o, t) => swoosh(c, o, t, 600, 1900, 0.24, 0.45),
    D: (c, o, t) => { swoosh(c, o, t, 1400, 500, 0.09, 0.5, 2); tone(c, o, t, 120, 0.1, 0.2, 'sine', 70); },
    T: (c, o, t) => swoosh(c, o, t, 900, 3000, 0.1, 0.42, 1.8),                                                          // 提：短而上揚
    G: (c, o, t) => { swoosh(c, o, t, 500, 260, 0.18, 0.45); swoosh(c, o, t + 0.16, 1200, 2600, 0.07, 0.3, 2); },          // 豎鉤：沉下去再一挑
    Z: (c, o, t) => { swoosh(c, o, t, 700, 1500, 0.12, 0.42); swoosh(c, o, t + 0.11, 520, 260, 0.14, 0.45); tone(c, o, t + 0.1, 150, 0.08, 0.15, 'sine', 90); },   // 橫折：一頓
    J: (c, o, t) => { swoosh(c, o, t, 700, 1500, 0.12, 0.42); swoosh(c, o, t + 0.11, 520, 260, 0.12, 0.45); swoosh(c, o, t + 0.22, 1200, 2600, 0.06, 0.3, 2); },
    W: (c, o, t) => { swoosh(c, o, t, 700, 1500, 0.12, 0.42); swoosh(c, o, t + 0.11, 2200, 700, 0.13, 0.4); },             // 橫撇：一橫再甩出去
  };
  SFX.stroke = function (code) { const f = STROKE[code]; if (f) this.play(f); };
  SFX.cast = function (n) {   // 磬：筆畫越多越低、越長
    const base = 880 / Math.pow(1.12, n);
    this.play((c, o, t) => { tone(c, o, t, base, 0.6 + n * 0.12, 0.17, 'sine'); tone(c, o, t + 0.01, base * 1.5, 0.8 + n * 0.1, 0.07, 'sine'); tone(c, o, t, base / 2, 0.5, 0.06, 'triangle'); });
  };
  SFX.zheng = function () { this.play((c, o, t) => { tone(c, o, t, 1047, 0.5, 0.12, 'sine'); tone(c, o, t + 0.05, 1568, 0.6, 0.06, 'sine'); swoosh(c, o, t, 3000, 900, 0.18, 0.2); }); };   // 正字：清脆一聲
  SFX.fizzle = function () { this.play((c, o, t) => { tone(c, o, t, 160, 0.2, 0.18, 'sine', 60); swoosh(c, o, t, 900, 200, 0.15, 0.12); }); };
  SFX.dash = function () { this.play((c, o, t) => swoosh(c, o, t, 300, 2600, 0.14, 0.3)); };
  SFX.hit = function (dim) { this.play((c, o, t) => { tone(c, o, t, 220 - dim * 40, 0.08, 0.16, 'triangle', 90); swoosh(c, o, t, 1800, 600, 0.06, 0.15); }); };
  SFX.kill = function (dim) { this.play((c, o, t) => { swoosh(c, o, t, 1200 - dim * 200, 180, 0.25 + dim * 0.1, 0.35); tone(c, o, t, 300 - dim * 50, 0.2, 0.1, 'sine', 80); }); };
  SFX.hurt = function () { this.play((c, o, t) => { tone(c, o, t, 110, 0.22, 0.32, 'sine', 50); swoosh(c, o, t, 500, 150, 0.2, 0.2); }); };
  SFX.boom = function () { this.play((c, o, t) => { tone(c, o, t, 80, 0.35, 0.3, 'sine', 40); swoosh(c, o, t, 800, 120, 0.3, 0.25); }); };
  SFX.drop = function () { this.play((c, o, t) => tone(c, o, t, 1300, 0.08, 0.05, 'sine', 1900)); };
  SFX.ascend = function () { this.play((c, o, t) => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(c, o, t + i * 0.07, f, 0.9, 0.09, 'sine')); swoosh(c, o, t, 200, 3000, 0.6, 0.2); }); };
  SFX.land = function () { this.play((c, o, t) => { tone(c, o, t, 70, 0.6, 0.42, 'sine', 32); swoosh(c, o, t, 1500, 90, 0.5, 0.35); }); };
  SFX.clear = function () { this.play((c, o, t) => { [523, 659, 784].forEach((f, i) => tone(c, o, t + i * 0.1, f, 0.45, 0.12, 'triangle')); }); };
  SFX.learn = function () { this.play((c, o, t) => { [659, 784, 1047].forEach((f, i) => tone(c, o, t + i * 0.08, f, 0.5, 0.11, 'sine')); }); };
  SFX.win = function () { this.play((c, o, t) => { [392, 494, 587, 784, 988].forEach((f, i) => tone(c, o, t + i * 0.14, f, 1.2, 0.1, 'triangle')); }); };
  SFX.die = function () { this.play((c, o, t) => { tone(c, o, t, 220, 1.2, 0.2, 'sine', 55); swoosh(c, o, t, 1200, 100, 1.0, 0.25); }); };
  SFX.sweep = function () { this.play((c, o, t) => { tone(c, o, t, 55, 1.6, 0.3, 'sawtooth', 45); swoosh(c, o, t, 200, 1200, 1.4, 0.15); }); };
  SFX.fling = function () { this.play((c, o, t) => { for (let i = 0; i < 5; i++) swoosh(c, o, t + i * 0.03, 900, 300, 0.12, 0.12); }); };
  SFX.merging = function () { this.play((c, o, t) => { tone(c, o, t, 233, 1.2, 0.08, 'sawtooth', 247); tone(c, o, t, 247, 1.2, 0.06, 'sawtooth', 233); }); };
  SFX.merged = function () { this.play((c, o, t) => { tone(c, o, t, 185, 0.6, 0.2, 'square', 92); swoosh(c, o, t, 300, 1600, 0.3, 0.2); }); };
  window.SFX = SFX;
})();
