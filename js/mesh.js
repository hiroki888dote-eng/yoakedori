/* =========================================================
   mesh.js … 立体の形を組み立てる「部品箱」
   ---------------------------------------------------------
   板（plate）・ふくらんだ胴（loft）・管（tube）・箱（box）などを
   足していくと、1つの立体（三角形の集まり）になる。
   材質 m = [金属らしさ, つや, 光る強さ, 虹色の強さ]（それぞれ0〜1）
   ========================================================= */
"use strict";
(function (YD) {
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  YD.hex = hex;
  class Mesh {
    constructor() { this.v = []; this.c = hex("#ffffff"); this.m = [.3, .5, 0, 0]; this.xf = null; }
    // これから足す形の色と材質を決める
    mat(col, m) { this.c = typeof col === "string" ? hex(col) : col; if (m) this.m = m; return this; }
    tri(a, b, c) { const f = this.xf; if (f) { a = f(a); b = f(b); c = f(c); } this.v.push({ p: a, c: this.c, m: this.m }, { p: b, c: this.c, m: this.m }, { p: c, c: this.c, m: this.m }); }
    quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
    // 形を足したあと、その分だけを動かす・回す・拡大する
    at(o, fn) {
      const old = this.xf, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = 1, sy = 1, sz = 1 } = o;
      const cx = Math.cos(rx), nx = Math.sin(rx), cy = Math.cos(ry), ny = Math.sin(ry), cz = Math.cos(rz), nz = Math.sin(rz);
      this.xf = (p) => {
        let a = p[0] * s * sx, b = p[1] * s * sy, c = p[2] * s * sz, t;
        t = b * cx - c * nx; c = b * nx + c * cx; b = t; t = a * cy + c * ny; c = -a * ny + c * cy; a = t; t = a * cz - b * nz; b = a * nz + b * cz; a = t;
        const q = [a + x, b + y, c + z]; return old ? old(q) : q;
      };
      fn(this); this.xf = old; return this;
    }
    // fnの中で足した形を、左右対称にもう1つ作る
    mirror(fn) { const i0 = this.v.length; fn(this); const n = this.v.length; for (let i = i0; i < n; i += 3) { const f = (v) => ({ p: [-v.p[0], v.p[1], v.p[2]], c: v.c, m: v.m }); this.v.push(f(this.v[i]), f(this.v[i + 2]), f(this.v[i + 1])); } return this; }

    /* 板：点をつないだ形に厚みをつけ、ふちを面取りする
       pts=[[x,y]..]  z=下の高さ  h=厚み  bev=面取りの幅  zf(x,y)=場所ごとの高さのずれ */
    plate(pts, z, h, bev, zf) {
      let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
      if (a < 0) pts = pts.slice().reverse();
      const n = pts.length, b = bev == null ? Math.min(h * .4, 1) : bev, f = zf || (() => 0);
      const ins = pts.map((p, i) => { const q = pts[(i + n - 1) % n], r = pts[(i + 1) % n]; let ax = p[0] - q[0], ay = p[1] - q[1], bx = r[0] - p[0], by = r[1] - p[1]; const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; ax /= la; ay /= la; bx /= lb; by /= lb; let nx = -ay - by, ny = ax + bx; const l = nx * nx + ny * ny || 1, k = Math.min(2 / l, 2.2); return [p[0] + nx * k * b, p[1] + ny * k * b]; });
      const T = earcut(ins), P = (p, zz) => [p[0], p[1], zz + f(p[0], p[1])], top = z + h;
      for (const [i, j, k] of T) { this.tri(P(ins[i], top), P(ins[j], top), P(ins[k], top)); this.tri(P(ins[i], z), P(ins[k], z), P(ins[j], z)); }
      const e = Math.min(b, h * .48); for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(P(pts[i], top - e), P(pts[j], top - e), P(ins[j], top), P(ins[i], top)); this.quad(P(pts[i], z + e), P(pts[j], z + e), P(pts[j], top - e), P(pts[i], top - e)); this.quad(P(ins[i], z), P(ins[j], z), P(pts[j], z + e), P(pts[i], z + e)); }
      return this;
    }
    /* 胴：y方向に、輪切りの形をつないでいく
       sec=[{y, w:半分の幅, h:半分の高さ, z:高さの中心, x:左右の中心, n:角ばり(2=だ円, 4=四角っぽい)}] */
    loft(sec, seg) {
      seg = seg || 14; const ring = sec.map((s) => { const r = []; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), t = Math.sin(a), k = 2 / (s.n || 2); r.push([(s.x || 0) + Math.sign(c) * Math.pow(Math.abs(c), k) * s.w, s.y, (s.z || 0) + Math.sign(t) * Math.pow(Math.abs(t), k) * s.h]); } return r; });
      const up = sec[sec.length - 1].y > sec[0].y;
      for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg, A = ring[j][i], B = ring[j][k], C = ring[j + 1][k], D = ring[j + 1][i]; up ? this.quad(A, D, C, B) : this.quad(A, B, C, D); }
      for (const [r, f] of [[ring[0], up], [ring[ring.length - 1], !up]]) { const s = r === ring[0] ? sec[0] : sec[sec.length - 1], c = [s.x || 0, s.y, s.z || 0]; for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; f ? this.tri(c, r[i], r[k]) : this.tri(c, r[k], r[i]); } }
      return this;
    }
    // だ円の球
    ball(x, y, z, rx, ry, rz, seg, n) { const s = []; const m = Math.max(5, Math.round((seg || 12) * .6)); for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + i / m * Math.PI, c = Math.max(.02, Math.cos(a)); s.push({ y: y + Math.sin(a) * ry, w: c * rx, h: c * (rz || rx), z, x, n }); } return this.loft(s, seg || 12); }
    // 管：点を通る太さの変わる管（足・触角・角）
    tube(pts, rad, seg) {
      seg = seg || 7; const R = typeof rad === "number" ? pts.map(() => rad) : rad, rings = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; d = d.map((v) => v / l);
        let u = Math.abs(d[2]) < .9 ? [d[1], -d[0], 0] : [0, d[2], -d[1]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul); const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
        rings.push(Array.from({ length: seg }, (_, k) => { const t = k / seg * Math.PI * 2, c = Math.cos(t) * R[i], s = Math.sin(t) * R[i]; return [pts[i][0] + u[0] * c + w[0] * s, pts[i][1] + u[1] * c + w[1] * s, pts[i][2] + u[2] * c + w[2] * s]; }));
      }
      for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; this.quad(rings[j][i], rings[j][k], rings[j + 1][k], rings[j + 1][i]); }
      const e = rings.length - 1; for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; this.tri(pts[0], rings[0][k], rings[0][i]); this.tri(pts[e], rings[e][i], rings[e][k]); } return this;
    }
    // 箱（中心x,y・底z・幅w 奥行d 高さh）
    box(x, y, z, w, d, h, bev) { w /= 2; d /= 2; return this.plate([[x - w, y - d], [x + w, y - d], [x + w, y + d], [x - w, y + d]], z, h, bev == null ? .6 : bev); }
    // 円柱（立っている）
    cyl(x, y, z, r0, r1, h, seg, bev) { seg = seg || 12; const p = (r, zz) => Array.from({ length: seg }, (_, i) => [x + Math.cos(i / seg * 6.28318) * r, y + Math.sin(i / seg * 6.28318) * r, zz]); const b = bev || 0; const L = [p(r0, z), p(r0 + (r1 - r0) * (1 - b / h), z + h - b), p(r1 - b, z + h)]; for (let j = 0; j < 2; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg; this.quad(L[j][i], L[j][k], L[j + 1][k], L[j + 1][i]); } const t = L[2]; for (let i = 1; i < seg - 1; i++) this.tri(t[0], t[i], t[i + 1]); return this; }

    /* 仕上げ：なめらかにする角（38度より浅い角）を平均し、
       くぼんだ所のかげ（AO）を計算して、画面に送れる数字の列にする */
    build(o) {
      o = o || {}; const V = this.v, n = V.length, fn = [], map = new Map(), key = (p) => Math.round(p[0] * 50) + "," + Math.round(p[1] * 50) + "," + Math.round(p[2] * 50);
      for (let i = 0; i < n; i += 3) { const a = V[i].p, b = V[i + 1].p, c = V[i + 2].p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; fn.push([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); }
      for (let i = 0; i < n; i++) { const k = key(V[i].p); let l = map.get(k); if (!l) map.set(k, l = []); l.push(i / 3 | 0); }
      const cosL = Math.cos((o.crease || 38) * Math.PI / 180), buf = new ArrayBuffer(n * 32), F = new Float32Array(buf), U = new Uint8Array(buf), nor = [];
      const un = fn.map((f) => { const l = Math.hypot(...f) || 1; return [f[0] / l, f[1] / l, f[2] / l]; });
      for (let i = 0; i < n; i++) { const t = i / 3 | 0, N = [0, 0, 0], me = un[t]; for (const j of new Set(map.get(key(V[i].p)))) { const q = un[j]; if (me[0] * q[0] + me[1] * q[1] + me[2] * q[2] > cosL) { N[0] += fn[j][0]; N[1] += fn[j][1]; N[2] += fn[j][2]; } } const l = Math.hypot(...N) || 1; nor.push([N[0] / l, N[1] / l, N[2] / l]); }
      const ao = o.noAO ? null : bakeAO(V, nor);
      for (let i = 0; i < n; i++) { const v = V[i]; F.set(v.p, i * 8); F.set(nor[i], i * 8 + 3); const k = i * 32 + 24; U[k] = v.c[0] * 255; U[k + 1] = v.c[1] * 255; U[k + 2] = v.c[2] * 255; U[k + 3] = ao ? ao[i] * 255 : 255; for (let j = 0; j < 4; j++) U[k + 4 + j] = Math.min(255, v.m[j] * 255); }
      let r = 0; for (const v of V) r = Math.max(r, Math.hypot(v.p[0], v.p[1])); return { data: buf, count: n, radius: r };
    }
  }
  /* くぼみのかげ：点を細かいマス目に入れておき、各点から外へ短い線をのばして、
     ほかの部分にぶつかった割合だけ暗くする */
  function bakeAO(V, N) {
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const v of V) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], v.p[i]); mx[i] = Math.max(mx[i], v.p[i]); }
    const size = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), g = size / 56, d = [0, 1, 2].map((i) => Math.ceil((mx[i] - mn[i]) / g) + 3), G = new Uint8Array(d[0] * d[1] * d[2]);
    const ix = (x, y, z) => { const a = Math.floor((x - mn[0]) / g) + 1, b = Math.floor((y - mn[1]) / g) + 1, c = Math.floor((z - mn[2]) / g) + 1; return a < 0 || b < 0 || c < 0 || a >= d[0] || b >= d[1] || c >= d[2] ? -1 : a + d[0] * (b + d[1] * c); };
    for (let i = 0; i < V.length; i += 3) { const a = V[i].p, b = V[i + 1].p, c = V[i + 2].p, L = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])), s = Math.min(60, Math.ceil(L / g * 1.3)); for (let u = 0; u <= s; u++) for (let w = 0; w <= s - u; w++) { const p = u / s, q = w / s, r = 1 - p - q, k = ix(a[0] * r + b[0] * p + c[0] * q, a[1] * r + b[1] * p + c[1] * q, a[2] * r + b[2] * p + c[2] * q); if (k >= 0) G[k] = 1; } }
    const D = []; for (let i = 0; i < 18; i++) { const y = 1 - (i + .5) / 9, r = Math.sqrt(1 - y * y), a = i * 2.39996; D.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    const memo = new Map(); return V.map((v, i) => { const p = v.p, n = N[i], k = p.map((q) => q.toFixed(1)).join() + n.map((q) => q.toFixed(1)).join(); if (memo.has(k)) return memo.get(k); let hit = 0, tot = 0;
      for (const e of D) { const c = e[0] * n[0] + e[1] * n[1] + e[2] * n[2]; if (c < .15) continue; tot += c; for (let t = 2.2; t < 9; t += 1.1) { const q = ix(p[0] + (n[0] * 1.1 + e[0] * t) * g, p[1] + (n[1] * 1.1 + e[1] * t) * g, p[2] + (n[2] * 1.1 + e[2] * t) * g); if (q < 0) break; if (G[q]) { hit += c * (1 - t / 11); break; } } }
      const r = Math.max(.18, 1 - hit / tot * 1.25); memo.set(k, r); return r; });
  }
  // でこぼこの多角形を三角形に分ける（耳を1つずつ切りとる方法）
  function earcut(p) {
    const id = p.map((_, i) => i), out = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0;
    while (id.length > 3 && guard++ < 999) { let ok = false; for (let i = 0; i < id.length; i++) { const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (cr(p[a], p[b], p[c]) <= 1e-7) continue; if (id.some((k) => k !== a && k !== b && k !== c && cr(p[a], p[b], p[k]) >= 0 && cr(p[b], p[c], p[k]) >= 0 && cr(p[c], p[a], p[k]) >= 0)) continue; out.push([a, b, c]); id.splice(i, 1); ok = true; break; } if (!ok) { id.splice(0, 1); } }
    if (id.length === 3) out.push(id); return out;
  }
  YD.Mesh = Mesh;
})(globalThis.YD = globalThis.YD || {});
