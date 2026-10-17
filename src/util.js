// util.js —— 基礎工具：數學、幾何、隨機
// 所有模組都掛在全域物件上（瀏覽器是 window，Node 測試時是 globalThis），不需要打包器。
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const U = {};

  U.lerp = (a, b, t) => a + (b - a) * t;
  U.clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  U.smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  U.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  U.norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  // 所有數值的計算精確到小數點後四位（同系列《山海有形》v0.29 的約定），只有顯示到畫面上才四捨五入
  U.r4 = (x) => Math.round(x * 1e4) / 1e4;

  // 點 (px, py) 到線段 (ax, ay)–(bx, by) 的距離
  U.segDist = function (px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  };
  // 兩條線段相交（含端點），給「筆有沒有被土擋住」用
  U.segCross = function (ax, ay, bx, by, cx, cy, dx, dy) {
    const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
    const o1 = o(ax, ay, bx, by, cx, cy), o2 = o(ax, ay, bx, by, dx, dy), o3 = o(cx, cy, dx, dy, ax, ay), o4 = o(cx, cy, dx, dy, bx, by);
    return o1 !== o2 && o3 !== o4;
  };
  // 一個角度差（弧度）收到 [-π, π]
  U.angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

  // mulberry32：小而快的可播種隨機數（紙紋、筆觸的毛邊用，讓同一筆每幀長得一樣）
  U.mulberry32 = function (a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  root.U = U;
})();
