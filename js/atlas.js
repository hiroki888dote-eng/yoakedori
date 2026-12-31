/* =========================================================
   atlas.js … 弾・光・けむり・しるしの絵を、1枚の大きな紙にかく
   ---------------------------------------------------------
   YD.UV.名前 に、紙の中の場所が入る。
   YD.icon(名前, 大きさ) は、画面の部品（HTML）用に同じしるしを返す。
   ========================================================= */
"use strict";
(function (YD) {
  const S = 1024, UV = YD.UV = {}, TAU = Math.PI * 2;
  /* ---------- 強化部品のしるし（64×64 の中に線でかく） ---------- */
  const ic = {
    homing(c) { for (const s of [-1, 1]) { c.save(); c.translate(32 + s * 10, 34); c.rotate(s * .45); c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(12, -8, 0, 20); c.quadraticCurveTo(-12, -8, 0, -24); c.fill(); c.restore(); } },
    wide(c) { for (const a of [-.75, 0, .75]) { c.save(); c.translate(32, 54); c.rotate(a); c.beginPath(); c.moveTo(-4, -10); c.lineTo(0, -46); c.lineTo(4, -10); c.fill(); c.restore(); } },
    pierce(c) { c.beginPath(); c.moveTo(32, 4); c.lineTo(38, 26); c.lineTo(34, 60); c.lineTo(30, 60); c.lineTo(26, 26); c.fill(); c.lineWidth = 5; c.beginPath(); c.arc(32, 34, 17, .5, 2.64); c.stroke(); c.beginPath(); c.arc(32, 34, 17, 3.64, 5.78); c.stroke(); },
    chick(c) { c.beginPath(); c.ellipse(30, 38, 17, 15, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(38, 22, 11, 0, TAU); c.fill(); c.beginPath(); c.moveTo(47, 18); c.lineTo(59, 24); c.lineTo(47, 27); c.fill(); c.beginPath(); c.moveTo(16, 34); c.lineTo(3, 24); c.lineTo(14, 46); c.fill(); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.arc(41, 20, 3, 0, TAU); c.fill(); c.globalCompositeOperation = "source-over"; },
    thunder(c) { c.beginPath(); c.moveTo(38, 3); c.lineTo(13, 36); c.lineTo(29, 36); c.lineTo(24, 61); c.lineTo(51, 25); c.lineTo(34, 25); c.fill(); },
    ember(c) { c.beginPath(); c.moveTo(33, 3); c.bezierCurveTo(37, 20, 54, 24, 52, 42); c.bezierCurveTo(50, 56, 40, 61, 32, 61); c.bezierCurveTo(20, 61, 11, 53, 12, 40); c.bezierCurveTo(13, 30, 20, 28, 21, 18); c.bezierCurveTo(27, 22, 28, 27, 28, 30); c.bezierCurveTo(33, 22, 34, 12, 33, 3); c.fill(); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.ellipse(32, 49, 7, 9, 0, 0, TAU); c.fill(); c.globalCompositeOperation = "source-over"; },
    counter(c) { c.lineWidth = 6; c.beginPath(); c.arc(32, 32, 21, -2.6, 1.6); c.stroke(); c.beginPath(); c.moveTo(3, 22); c.lineTo(23, 27); c.lineTo(10, 40); c.fill(); c.beginPath(); c.arc(32, 32, 8, 0, TAU); c.fill(); },
    shield(c) { c.beginPath(); c.arc(32, 32, 27, 0, TAU); c.fill(); c.globalCompositeOperation = "destination-out"; c.beginPath(); c.arc(43, 25, 21, 0, TAU); c.fill(); c.globalCompositeOperation = "source-over"; },
    crit(c) { c.lineWidth = 6; c.beginPath(); c.moveTo(4, 32); c.quadraticCurveTo(32, 4, 60, 32); c.quadraticCurveTo(32, 60, 4, 32); c.stroke(); c.beginPath(); c.arc(32, 32, 10, 0, TAU); c.fill(); },
    close(c) { for (let i = 0; i < 3; i++) { c.globalAlpha = 1 - i * .28; c.beginPath(); const y = 60 - i * 17; c.moveTo(32, y - 26); c.lineTo(54 - i * 3, y - 4); c.lineTo(54 - i * 3, y + 5 - 4); c.lineTo(32, y - 13); c.lineTo(10 + i * 3, y + 1); c.lineTo(10 + i * 3, y - 4); c.fill(); } c.globalAlpha = 1; },
    slow(c) { c.lineWidth = 6; c.beginPath(); c.arc(32, 32, 24, 0, TAU); c.stroke(); c.lineCap = "round"; c.beginPath(); c.moveTo(32, 17); c.lineTo(32, 33); c.lineTo(42, 39); c.stroke(); },
    magnet(c) { c.lineWidth = 13; c.beginPath(); c.arc(32, 28, 17, Math.PI, 0, true); c.moveTo(15, 28); c.lineTo(15, 10); c.moveTo(49, 28); c.lineTo(49, 10); c.stroke(); c.beginPath(); c.arc(32, 14, 6, 0, TAU); c.fill(); },
    rapid(c) { for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(8 + i * 17, 10); c.lineTo(24 + i * 17, 32); c.lineTo(8 + i * 17, 54); c.lineTo(8 + i * 17 + 7, 54); c.lineTo(24 + i * 14, 32); c.lineTo(15 + i * 17, 10); c.fill(); } },
    heart(c) { c.beginPath(); c.moveTo(32, 57); c.bezierCurveTo(4, 38, 2, 22, 9, 13); c.bezierCurveTo(17, 4, 28, 8, 32, 18); c.bezierCurveTo(36, 8, 47, 4, 55, 13); c.bezierCurveTo(62, 22, 60, 38, 32, 57); c.fill(); },
    shard(c) { c.beginPath(); c.moveTo(32, 3); c.lineTo(52, 28); c.lineTo(32, 61); c.lineTo(12, 28); c.fill(); },
    lamp(c) { c.fillRect(20, 8, 24, 6); c.fillRect(16, 50, 32, 7); c.lineWidth = 4; c.strokeRect(19, 15, 26, 34); c.beginPath(); c.ellipse(32, 33, 7, 11, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(32, 8, 7, Math.PI, 0); c.stroke(); },
  };
  YD.icon = (name, size, col) => { const cv = document.createElement("canvas"), k = (size || 64) / 64; cv.width = cv.height = size || 64; const c = cv.getContext("2d"); c.scale(k, k); c.fillStyle = c.strokeStyle = col || "#fff"; ic[name](c); return cv; };

  YD.buildAtlas = function () {
    const cv = document.createElement("canvas"); cv.width = cv.height = S; const c = cv.getContext("2d"); let x = 3, y = 3, rh = 0;
    const add = (name, w, h, fn) => { if (x + w + 3 > S) { x = 3; y += rh + 6; rh = 0; } if (y + h > S) throw new Error("紙がたりない: " + name); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); fn(c, w, h); c.restore(); UV[name] = [(x + .5) / S, (y + .5) / S, (x + w - .5) / S, (y + h - .5) / S]; x += w + 6; rh = Math.max(rh, h); };
    const rad = (r, st) => { const g = c.createRadialGradient(r, r, 0, r, r, r); for (const [p, q] of st) g.addColorStop(p, q); return g; };
    // --- ほのおとけむり（もやもやの形。aの値が「とけていく順番」になる） ---
    const nz = YD.makeNoise(7);
    for (let k = 0; k < 4; k++) add("puff" + k, 160, 160, (c, w) => { const im = c.createImageData(w, w), d = im.data; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const u = (i / w - .5) * 2, v = (j / w - .5) * 2, r = Math.hypot(u, v); const n = nz.fbm(u * 1.7 + k * 9.1, v * 1.7 + k * 3.7, 5), n2 = nz.fbm(u * 4 + k * 5, v * 4, 3); const a = Math.max(0, Math.min(1, (1.08 - r) * 1.25 + (n - .5) * 1.5 - .1)) * (r < .97 ? 1 : 0), s = Math.max(0, Math.min(1, .52 + (n2 - .5) * 1.1 - v * .25 - u * .12 + (n - .5) * .5)), o = (j * w + i) * 4; d[o] = d[o + 1] = d[o + 2] = 255 * s; d[o + 3] = a * 255; } c.putImageData(im, x, y); });
    // --- 光 ---
    add("glow", 128, 128, (c) => { c.fillStyle = rad(64, [[0, "rgba(255,255,255,1)"], [.12, "rgba(255,255,255,.62)"], [.35, "rgba(255,255,255,.2)"], [.7, "rgba(255,255,255,.04)"], [1, "rgba(255,255,255,0)"]]); c.fillRect(0, 0, 128, 128); });
    add("disc", 64, 64, (c) => { c.fillStyle = "#fff"; c.beginPath(); c.arc(32, 32, 30, 0, TAU); c.fill(); });
    add("ring", 160, 160, (c) => { c.fillStyle = rad(80, [[0, "rgba(255,255,255,0)"], [.72, "rgba(255,255,255,0)"], [.9, "rgba(255,255,255,.75)"], [.95, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]); c.fillRect(0, 0, 160, 160); });
    add("thin", 160, 160, (c) => { c.strokeStyle = "#fff"; c.lineWidth = 2.4; c.beginPath(); c.arc(80, 80, 77, 0, TAU); c.stroke(); });
    add("star", 128, 128, (c) => { c.fillStyle = "#fff"; for (const [a, l, w] of [[0, 62, 5], [Math.PI / 2, 62, 5], [Math.PI / 4, 34, 4], [-Math.PI / 4, 34, 4]]) { c.save(); c.translate(64, 64); c.rotate(a); const g = c.createLinearGradient(-l, 0, l, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.5, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(-l, 0); c.lineTo(0, -w); c.lineTo(l, 0); c.lineTo(0, w); c.fill(); c.restore(); } });
    add("spark", 24, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#fff"); g.addColorStop(.3, "rgba(255,255,255,.8)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(12, 0); c.quadraticCurveTo(22, 20, 13, 127); c.lineTo(11, 127); c.quadraticCurveTo(2, 20, 12, 0); c.fill(); });
    add("beam", 96, 32, (c) => { const g = c.createLinearGradient(0, 0, 96, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.2, "rgba(255,255,255,.16)"); g.addColorStop(.36, "rgba(255,255,255,.75)"); g.addColorStop(.5, "#fff"); g.addColorStop(.64, "rgba(255,255,255,.75)"); g.addColorStop(.8, "rgba(255,255,255,.16)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 96, 32); });
    add("bar", 24, 24, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 24, 24); });
    // --- 自分の弾（あたたかい色） ---
    add("shot", 40, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "rgba(255,190,90,.95)"); g.addColorStop(.55, "rgba(255,140,50,.5)"); g.addColorStop(1, "rgba(255,120,40,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(20, 0); c.bezierCurveTo(40, 26, 33, 70, 20, 128); c.bezierCurveTo(7, 70, 0, 26, 20, 0); c.fill(); const h = c.createLinearGradient(0, 6, 0, 92); h.addColorStop(0, "#fffdf0"); h.addColorStop(.6, "rgba(255,240,190,.9)"); h.addColorStop(1, "rgba(255,220,150,0)"); c.fillStyle = h; c.beginPath(); c.moveTo(20, 6); c.bezierCurveTo(30, 26, 25, 60, 20, 92); c.bezierCurveTo(15, 60, 10, 26, 20, 6); c.fill(); });
    add("lance", 40, 160, (c) => { const g = c.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, "#fff"); g.addColorStop(.4, "rgba(255,214,120,.9)"); g.addColorStop(1, "rgba(255,150,50,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(20, 0); c.lineTo(34, 40); c.lineTo(24, 46); c.lineTo(21, 160); c.lineTo(19, 160); c.lineTo(16, 46); c.lineTo(6, 40); c.fill(); });
    add("plume", 40, 96, (c) => { c.fillStyle = "#fff3d8"; c.beginPath(); c.moveTo(20, 0); c.bezierCurveTo(42, 22, 32, 62, 20, 84); c.bezierCurveTo(8, 62, -2, 22, 20, 0); c.fill(); c.strokeStyle = "#ff9a3c"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(20, 6); c.lineTo(20, 95); for (let i = 0; i < 5; i++) { c.moveTo(20, 24 + i * 11); c.lineTo(9 + i, 16 + i * 11); c.moveTo(20, 24 + i * 11); c.lineTo(31 - i, 16 + i * 11); } c.stroke(); });
    // --- 敵の弾：濃いふち → 鮮やかな色 → 白い芯 ---
    const ball = (name, r, c1, c2) => add(name, r * 2, r * 2, (c) => { c.fillStyle = rad(r, [[0, "rgba(24,4,30,0)"], [.72, "rgba(24,4,30,.95)"], [.86, "rgba(24,4,30,.85)"], [1, "rgba(24,4,30,0)"]]); c.fillRect(0, 0, r * 2, r * 2); c.save(); c.translate(r * .22, r * .22); c.scale(.78, .78); c.fillStyle = rad(r, [[0, "#fff"], [.40, "#fff"], [.54, c1], [.84, c2], [.97, c2], [1, "rgba(0,0,0,0)"]]); c.beginPath(); c.arc(r, r, r * .98, 0, TAU); c.fill(); c.restore(); });
    ball("b0", 40, "#ff8ac6", "#ff2f8e"); ball("b1", 60, "#ff7dbd", "#f0187c"); ball("b4", 42, "#c9a8ff", "#7b45ff"); ball("b5", 64, "#ff7dbd", "#d8106c");
    const shape = (name, w, h, path, c1, c2) => add(name, w, h, (c) => { c.lineJoin = "round"; c.beginPath(); path(c); c.strokeStyle = "rgba(24,4,30,.92)"; c.lineWidth = 13; c.stroke(); c.strokeStyle = c2; c.lineWidth = 6; c.stroke(); c.fillStyle = c2; c.fill(); c.save(); c.translate(w / 2, h / 2); c.scale(.62, .74); c.translate(-w / 2, -h / 2); c.beginPath(); path(c); c.fillStyle = c1; c.fill(); c.restore(); c.save(); c.translate(w / 2, h / 2); c.scale(.36, .56); c.translate(-w / 2, -h / 2); c.beginPath(); path(c); c.fillStyle = "#fff"; c.fill(); c.restore(); });
    shape("b2", 44, 112, (c) => { c.moveTo(22, 9); c.quadraticCurveTo(37, 40, 22, 103); c.quadraticCurveTo(7, 40, 22, 9); }, "#d8c2ff", "#8a4dff");
    shape("b3", 60, 84, (c) => { c.moveTo(30, 9); c.bezierCurveTo(62, 34, 52, 66, 30, 75); c.bezierCurveTo(8, 66, -2, 34, 30, 9); }, "#ffb0d8", "#ff3d9a");
    // --- 落とし物 ---
    add("shard", 56, 72, (c) => { const g = c.createLinearGradient(0, 0, 0, 72); g.addColorStop(0, "#fff6d8"); g.addColorStop(1, "#ff9d2e"); c.fillStyle = "rgba(80,34,0,.75)"; const p = (k) => { c.beginPath(); c.moveTo(28, 36 - 33 * k); c.lineTo(28 + 21 * k, 36 - 5 * k); c.lineTo(28, 36 + 33 * k); c.lineTo(28 - 21 * k, 36 - 5 * k); c.fill(); }; p(1); c.fillStyle = g; p(.84); c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.moveTo(28, 9); c.lineTo(28, 60); c.lineTo(12, 31); c.fill(); });
    add("feather", 96, 128, (c) => { c.save(); c.translate(48, 64); c.rotate(.35); c.lineJoin = "round"; const p = () => { c.beginPath(); c.moveTo(0, -56); c.bezierCurveTo(30, -34, 27, 20, 4, 40); c.lineTo(2, 58); c.lineTo(-2, 58); c.lineTo(-4, 40); c.bezierCurveTo(-27, 20, -30, -34, 0, -56); }; p(); c.strokeStyle = "rgba(70,20,0,.85)"; c.lineWidth = 9; c.stroke(); const g = c.createLinearGradient(0, -56, 0, 50); g.addColorStop(0, "#ff5a34"); g.addColorStop(.45, "#ffe3b8"); g.addColorStop(1, "#fff"); c.fillStyle = g; p(); c.fill(); c.strokeStyle = "#d2542c"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, -44); c.lineTo(0, 54); for (let i = 0; i < 6; i++) { c.moveTo(0, -22 + i * 11); c.lineTo(17 - i, -34 + i * 11); c.moveTo(0, -22 + i * 11); c.lineTo(-17 + i, -34 + i * 11); } c.stroke(); c.restore(); });
    add("heartI", 96, 96, (c) => { c.translate(16, 17); c.strokeStyle = "rgba(70,0,10,.85)"; c.lineWidth = 12; c.lineJoin = "round"; c.fillStyle = "#ff4a3d"; ic.heart(c); c.stroke(); c.fillStyle = "#ff5a48"; ic.heart(c); c.fillStyle = "rgba(255,255,255,.8)"; c.beginPath(); c.ellipse(19, 21, 5, 8, .6, 0, TAU); c.fill(); });
    for (const k in ic) add("i_" + k, 64, 64, (c) => { c.fillStyle = c.strokeStyle = "#fff"; ic[k](c); });
    // --- 数字（点の表示に使う） ---
    c.font = "800 44px YoakeNum, 'Hiragino Sans', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    for (const ch of "0123456789x.+近") add("n" + ch, ch === "." ? 18 : 34, 50, (c, w) => { c.font = "800 42px YoakeNum, 'Hiragino Sans', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.strokeStyle = "rgba(40,16,0,.85)"; c.lineWidth = 8; c.strokeText(ch, w / 2, 27); c.fillStyle = "#fff"; c.fillText(ch, w / 2, 27); });
    return cv;
  };

  /* ---------- もよう（ノイズ）を作る：つなぎ目なし ---------- */
  YD.makeNoise = (seed) => { const r = YD.makeRng(seed), P = new Float32Array(65536); for (let i = 0; i < 65536; i++) P[i] = r(); const at = (x, y) => P[((y & 255) << 8) | (x & 255)]; const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; return { n, fbm(x, y, o) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += n(x, y) * a; t += a; x *= 2.03; y *= 2.03; a *= .5; } return s / t; } }; };
  YD.buildNoiseTex = function () {
    const N = 256, d = new Uint8ClampedArray(N * N * 4), r = YD.makeRng(99); const lat = {}; // 端と端がつながる格子ノイズ
    const tile = (x, y, f, s) => { const k = f + "_" + s; let L = lat[k]; if (!L) { L = lat[k] = new Float32Array(f * f); for (let i = 0; i < f * f; i++) L[i] = r(); } const X = x / N * f, Y = y / N * f, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), g = (p, q) => L[(q % f) * f + p % f]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
    const F = (x, y, f0, s, o) => { let v = 0, a = .5, t = 0, f = f0; for (let i = 0; i < o; i++) { v += tile(x, y, f, s + i) * a; t += a; f *= 2; a *= .5; } return v / t; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, k = (v) => Math.max(0, Math.min(1, (v - .5) * 1.75 + .5)) * 255; d[o] = k(F(x, y, 4, 0, 5)); d[o + 1] = k(F(x, y, 6, 20, 5)); d[o + 2] = k(F(x, y, 16, 40, 4)); d[o + 3] = k(F(x, y, 8, 60, 3)); }
    const im = new ImageData(d, N, N); return im;
  };
})(globalThis.YD = globalThis.YD || {});
