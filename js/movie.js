/* =========================================================
   movie.js … オープニングムービー（66秒）
   ---------------------------------------------------------
   ・ゲームと同じ立体の部品を、映画のようなカメラで写す
   ・絵はすべて「時刻 t を決めれば、いつも同じ絵になる」ように作ってある
     → 早送りも、動画への書き出しも、同じ結果になる
   ・座標：x=右 y=前 z=上。地面は z=-170 あたり、空の戦いは z=0 あたり
   ・場面を直したい時は、下のほうの SHOTS（場面の表）を見る
   ========================================================= */
"use strict";
(function (YD) {
  const { clamp, lerp } = YD, TAU = Math.PI * 2, GZ = -170;
  // なめらかな動き出しと止まり
  const ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const out3 = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3), in3 = (k) => Math.pow(clamp(k, 0, 1), 3);
  const v3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nor: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, k) => a.map((v, i) => lerp(v, b[i], k)) };
  const AMB = [1, .62, .22], GOLD = [1, .8, .42], PINK = [1, .2, .55];
  const FONT = '"Hiragino Mincho ProN","YuMincho","Yu Mincho","Noto Serif JP","BIZ UDPMincho",serif';

  /* ---------- 空の色の組（top=真上 hor=地平線 sunD=太陽の向き） ---------- */
  const SKY = {
    warm: { top: [.012, .022, .055], hor: [.10, .13, .19], sunD: [.3, .93, .05], sunC: [.10, .07, .05], star: 1, cloud: .25 },
    dark: { top: [.006, .010, .026], hor: [.035, .055, .085], sunD: [0, 1, .1], sunC: [0, 0, 0], star: .5, cloud: .3 },
    night: { top: [.012, .028, .065], hor: [.08, .15, .21], sunD: [0, 1, .1], sunC: [.02, .04, .05], star: .9, cloud: .5 },
    dusty: { top: [.05, .045, .08], hor: [.30, .23, .22], sunD: [.4, .9, .08], sunC: [.30, .17, .08], star: .5, cloud: .6 },
    storm: { top: [.02, .025, .07], hor: [.12, .15, .29], sunD: [0, 1, .1], sunC: [.05, .05, .12], star: .1, cloud: 1 },
    frost: { top: [.015, .05, .10], hor: [.20, .33, .43], sunD: [-.3, .9, .15], sunC: [.10, .18, .2], star: .9, cloud: .3 },
    hive: { top: [.02, .012, .035], hor: [.10, .07, .13], sunD: [0, 1, .1], sunC: [.10, .02, .08], star: 0, cloud: .7 },
    dawn: { top: [.10, .20, .42], hor: [1.05, .55, .33], sunD: [.10, .985, .07], sunC: [1.7, .85, .35], star: .12, cloud: 1, disc: 1 },
  };
  const mixSky = (a, b, k) => { const o = { disc: (b.disc || 0) * k }; for (const n in a) if (n !== "disc") o[n] = Array.isArray(a[n]) ? v3.mix(a[n], b[n], k) : lerp(a[n], b[n], k); o.sunD = v3.nor(o.sunD); return o; };

  YD.createMovie = function (gfx, V) {
    const M = { dur: 66, reduce: false, shake: true, lite: false }, S = gfx.spr, D = gfx.draw, mtx = YD.mtx, mul = YD.mul, UV = () => YD.UV;
    let C = null, R = null, T = 0, AS = .46; // C=カメラ R=この1こまの設定 T=時刻 AS=画面のたてよこ比

    /* =========================================================
       道具
       ========================================================= */
    // カメラ。eye=目 tgt=見る所 b=画角（大きいほど広い） roll=かたむき
    function cam(eye, tgt, b, roll, o) {
      o = o || {}; const sh = M.shake && o.shake ? o.shake : 0; if (sh) { const n = (k) => Math.sin(T * 47 + k * 9.1) * .6 + Math.sin(T * 83 + k * 4.7) * .4; eye = [eye[0] + n(1) * sh, eye[1] + n(2) * sh, eye[2] + n(3) * sh]; tgt = [tgt[0] + n(4) * sh, tgt[1], tgt[2] + n(5) * sh]; }
      const f = v3.nor(v3.sub(tgt, eye)); let r = v3.nor(v3.cross(f, Math.abs(f[2]) > .995 ? [0, 1, 0] : [0, 0, 1])), u = v3.cross(r, f); if (roll) { const c = Math.cos(roll), s = Math.sin(roll), r2 = v3.add(v3.mul(r, c), v3.mul(u, s)); u = v3.add(v3.mul(u, c), v3.mul(r, -s)); r = r2; }
      b = (b || .53); const tx = b * Math.sqrt(AS), ty = b / Math.sqrt(AS), n = o.near || 4, fr = 9000, A = -(fr + n) / (fr - n), B = -2 * fr * n / (fr - n), e = eye;
      const vp = new Float32Array(16), row = [[...v3.mul(r, 1 / tx), -v3.dot(r, e) / tx], [...v3.mul(u, 1 / ty), -v3.dot(u, e) / ty], [...v3.mul(f, -A), A * v3.dot(f, e) + B], [...f, -v3.dot(f, e)]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) vp[j * 4 + i] = row[i][j];
      C = { vp, eye, f, r, u, tan: [tx, ty], sky: SKY.night, fog: [250, 2200, 1], ground: [eye[0], eye[1], 8000, 8000], focus: o.focus || tgt, span: o.span || 1, light: o.light ? v3.nor(o.light) : null }; return C;
    }
    // 世界の中の点が、画面のどこに見えるか（0〜1）
    const toScreen = (p) => { const d = v3.sub(p, C.eye), z = v3.dot(d, C.f); return [.5 + v3.dot(d, C.r) / z / C.tan[0] / 2, .5 - v3.dot(d, C.u) / z / C.tan[1] / 2, z]; };
    const seen = (p, rad) => { const d = v3.sub(p, C.eye), z = v3.dot(d, C.f); return z > -rad && Math.abs(v3.dot(d, C.r)) < Math.max(0, z) * C.tan[0] + rad * 1.4 && Math.abs(v3.dot(d, C.u)) < Math.max(0, z) * C.tan[1] + rad * 1.6; };

    // 景色。lanes=横に何列ならべるか、far=どこまで
    const worlds = {};
    function world(env, lanes, far, back) {
      if (M.lite) { lanes = Math.min(1, lanes); far = Math.min(far, 1300); } // 重い端末では、遠くの建物をへらす
      const e = YD.ENV[env], y = C.eye[1], dir = C.f[1] < -.2 ? -1 : 1, n = far + (back || 200), yc = y + dir * (far - (back || 200)) / 2;
      for (let i = -lanes; i <= lanes; i++) { const w = worlds[env + i] || (worlds[env + i] = YD.createWorld(env, 11 + i * 37));
        w.visible(yc, n, (p) => { const x = p.x + i * (env === "city" ? 500 : 430); if (!seen([x, p.y, p.z + 30], p.n === "bridge" || p.n === "airship" ? 190 : 80)) return; D(p.n, mtx(x, p.y, p.z, p.rz, 0, 0, p.s), 1, 0, 1, p.w);
          if (p.n === "light") { const l = Math.max(clamp((R.litY + 40 - p.y) / 110, 0, 1), R.dawn * .4); if (l > .01) { S(0, UV().glow, x, p.y, e.gz + 3, 230, 200, 0, 1, .56, .2, .5 * l, 1, -1); S(0, UV().glow, x, p.y, p.z + 30, 40, 40, 0, 1.4, .85, .4, l, 1); } } }); }
    }
    // 灯台。on=灯の強さ
    function beacon(x, y, s, on, rot) {
      D("beacon", mtx(x, y, GZ + 2, 0, 0, 0, s), 1, 0, 1, 0); const z = GZ + 2 + 95 * s; if (on <= 0) return; const u = UV(), d = Math.hypot(x - C.eye[0], y - C.eye[1]);
      S(2, u.glow, x, y, z, 260 * s * on, 260 * s * on, 0, 1.3, .85, .42, .9 * on, 1); S(2, u.star, x, y, z, 210 * s * on, 210 * s * on, 0, 1.3, 1, .6, .7 * on, 1);
      for (let i = 0; i < 2; i++) { const a = rot + i * Math.PI, q = [Math.cos(a), Math.sin(a), .03]; streak([x + q[0] * 620 * s, y + q[1] * 620 * s, z], q, 620 * s, 60 * s, [1, .75, .42], .34 * on, "beam", 1); }
      if (d > 0) S(0, u.glow, x, y, GZ + 4, 620 * s, 620 * s, 0, 1, .6, .25, .45 * on, 1, -1);
    }
    // 長さのある光。p=先頭 dir=向き
    function streak(p, dir, len, w, c, a, uv, add, layer) {
      const cx = v3.sub(p, v3.mul(dir, len / 2)), x = v3.dot(dir, C.r), y = v3.dot(dir, C.u), l = Math.max(w, Math.hypot(x, y) * len); S(layer == null ? 2 : layer, UV()[uv || "spark"], cx[0], cx[1], cx[2], w, l, Math.atan2(-x, y), c[0], c[1], c[2], a, add == null ? 1 : add);
    }
    const glow = (p, s, c, a, layer) => S(layer == null ? 2 : layer, UV().glow, p[0], p[1], p[2], s, s, 0, c[0], c[1], c[2], a, 1);

    // 機体。o: rz=左右の向き ry=横のかたむき rx=機首の上げ下げ s=大きさ eng=噴射の強さ
    const NZ = { yoake: [4.2, 16], kasasagi: [7.6, 11], hayabusa: [3, 17], fukurou: [8.6, 9] };
    function ship(id, p, o) {
      o = o || {}; const s = o.s || 1, m = mtx(p[0], p[1], p[2], o.rz || 0, o.ry || 0, o.rx || 0, s); D(id, m, 0, 0, o.glow == null ? 1 : o.glow); const at = (x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]], f = v3.nor([m[1], m[5], m[9]]), e = o.eng == null ? 1 : o.eng;
      if (e > 0) { const q = NZ[id]; for (const k of [-1, 1]) { const n = at(k * q[0], -q[1] - 3, 0), L = (26 + Math.sin(T * 61 + k) * 3) * s * e; const b = v3.mul(f, -1); streak(v3.add(n, v3.mul(f, 3 * s)), f, L * 1.25, 7 * s, [1.5, .78, .3], 1); streak(v3.add(n, v3.mul(f, 2 * s)), f, L * .7, 3.6 * s, [1.6, 1.4, 1], 1); glow(v3.add(n, v3.mul(b, 2 * s)), 26 * s * (.6 + .4 * e), [1, .5, .16], .75); } }
      return { at, f, m };
    }
    // 敵の虫。本体の部品は view.js のものを借りる
    function foe(type, p, o) {
      o = o || {}; const e = Object.assign({ type, x: p[0], y: p[1], t: T + (o.ph || 0), a: 0, b: 0, hp: 1, max: 1, oo: o.b || 0, ch: o.a || 0, ooL: 0, ooR: 0, seg: 0 }, o); V.parts[type](e, mtx(p[0], p[1], p[2], o.rz || 0, o.ry || 0, o.rx == null ? .1 : o.rx, o.s || 1), o.fl || 0);
    }
    // 女王：羽の開き op と、目の光 glow を別々に決められる
    function queen(p, o) { const m = mtx(p[0], p[1], p[2], o.rz || 0, o.ry || 0, o.rx == null ? .1 : o.rx, o.s || 1); for (const k of [-1, 1]) D("wingQ", mul(m, mtx(k * 12, -14, 9, k * (.1 + o.op * .16), -k * (.16 + Math.sin(T * 14) * .13), 0, k * 1.1, 1.1, 1)), 2, 0, 1, 0, .85); D("queen", m, 0, 0, o.glow); }
    // 爆発。t0からの時間だけで形が決まる
    const rnd = {}; const dice = (k, n) => rnd[k] || (rnd[k] = (() => { const r = YD.makeRng(k * 7919 + 13); r(); return Array.from({ length: n || 240 }, () => r()); })());
    function boom(t0, p, r, seed) {
      const t = T - t0; if (t < 0 || t > 1.5) return; const q = dice(seed || 1), u = UV(); let i = 0; const n = () => q[i++ % q.length];
      if (t < .2) { const k = t / .2; glow(p, r * 7 * (1 + k * .3), [1.5, .95, .5], 1 - k); S(2, u.star, p[0], p[1], p[2], r * 7 * (1 - k * .6), r * 7 * (1 - k * .6), 0, 1.6, 1.2, .8, 1 - k, 1); }
      for (let j = 0; j < 5; j++) { const a = n() * TAU, d = n(), z = n() - .5, k = (t - .07) / (.7 + n() * .7); const rr = n(); if (k < 0 || k > 1) continue; const g = out3(k) * r * 1.6; S(2, u["puff" + j % 4], p[0] + Math.cos(a) * g * d, p[1] + z * g, p[2] + Math.sin(a) * g * d + t * 8, r * (1.8 + k * 1.8), r * (1.8 + k * 1.8), rr * 6, .09, .08, .12, .6, 0, .1 + k * .7); }
      for (let j = 0; j < 9; j++) { const a = n() * TAU, d = .3 + n() * .7, z = n() - .5, del = j * .014, k = (t - del) / (.34 + n() * .3), rr = n(); if (k < 0 || k > 1) continue; const g = out3(k) * r * 1.2, c = k < .22 ? [1.9, 1.55, .95] : k < .5 ? [1.7, .74, .2] : [.95, .24, .1], s = r * (1.2 + k * 1.1); S(2, u["puff" + j % 4], p[0] + Math.cos(a) * g * d, p[1] + z * g, p[2] + Math.sin(a) * g * d, s, s, rr * 6 + t, c[0], c[1], c[2], 1, k < .55 ? .75 : .3, .08 + k * .78); }
      for (let j = 0; j < 18; j++) { const dir = v3.nor([n() - .5, n() - .5, n() - .5]), v = (5 + n() * 12) * r, k = t / (.3 + n() * .5); if (k > 1) continue; const l = (1 - Math.exp(-3 * t)) / 3 * v; streak(v3.add(p, v3.mul(dir, l)), dir, r * 1.3 * (1 - k * .5), r * .16, j % 3 ? [1.6, .85, .3] : [1.5, .5, 1], 1 - k); }
      if (t < .35) { const k = t / .35, s = r * (2 + 5 * out3(k)); S(2, u.thin, p[0], p[1], p[2], s, s, 0, 1, .66, .34, .8 * (1 - k), 1); }
    }
    const shot = (p, dir, s) => { streak(p, dir, 46 * (s || 1), 8 * (s || 1), [1.35, 1, .6], .95); glow(p, 16 * (s || 1), [1, .7, .3], .6); };
    const ball = (k, p, s) => S(2, UV()["b" + k], p[0], p[1], p[2], s, s, 0, 1.15, 1.05, 1.15, 1, 0); // 敵の弾
    const fly = (path, t) => { const a = path(t), b = path(t + .03), c = path(t + .12), d = v3.nor(v3.sub(b, a)), e = v3.nor(v3.sub(c, b)); return { p: a, rz: Math.atan2(-d[0], d[1]), rx: Math.asin(clamp(d[2], -1, 1)), ry: clamp((e[0] - d[0]) * 7, -1.25, 1.25) }; };

    /* ---------- 画面の上に重ねる文字と題字 ---------- */
    let c2 = null, w2 = 0, h2 = 0, U = 1; // U=文字の大きさのもと
    function text(s, x, y, size, a, o) {
      if (a <= 0) return; o = o || {}; const c = c2, sp = (o.sp == null ? .14 : o.sp) * size * U; c.save(); c.globalAlpha = clamp(a, 0, 1); c.font = `${o.w || 600} ${size * U}px ${o.f || FONT}`; c.textBaseline = "middle"; c.textAlign = "left"; const ch = [...s], wd = ch.map((q) => c.measureText(q).width), all = wd.reduce((p, q) => p + q, 0) + sp * (ch.length - 1); let px = x * w2 - all * (o.al == null ? .5 : o.al); const py = y * h2;
      c.shadowColor = o.sh || "rgba(2,8,16,.9)"; c.shadowBlur = size * U * .55; c.fillStyle = o.c || "#fdf6e6"; ch.forEach((q, i) => { const k = o.by == null ? 1 : clamp((o.by - i * .05) / .5, 0, 1); if (k > 0) { c.globalAlpha = clamp(a, 0, 1) * k; c.fillText(q, px, py + (1 - out3(k)) * size * U * .25); } px += wd[i] + sp; }); c.restore();
    }
    // 出て消える文字。a〜b の間、見える
    const line = (s, a, b, y, size, o) => { const k = Math.min(ss(a, a + .5, T), 1 - ss(b - .5, b, T)); text(s, .5, AS > 1 && y < .35 ? Math.max(.12, .11 + (y - .25) * 1.5) : y, size, k, Object.assign({ by: T - a }, o)); }; // よこ長の画面では、灯台に重ならないよう上へ
    const faces = {}; const face = (k) => { if (!faces[k]) { const im = faces[k] = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(YD.face(k).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" ')); } return faces[k]; }; face("atori"); face("tsugumi"); M.ready = () => Promise.all(Object.values(faces).map((i) => i.decode().catch(() => {})));
    // 会話：丸い顔と、ことば
    function talk(who, name, s, a, b, y) {
      const k = Math.min(ss(a, a + .25, T), 1 - ss(b - .25, b, T)); if (k <= 0) return; const im = face(who), c = c2, r = 31 * U, x0 = w2 / 2 - Math.min(w2 * .44, 190 * U), cy = y * h2, x = x0 + r + (1 - out3((T - a) / .4)) * -20 * U; c.save(); c.globalAlpha = k; c.shadowColor = "rgba(255,170,80,.6)"; c.shadowBlur = 16 * U; c.fillStyle = "#16242f"; c.beginPath(); c.arc(x, cy, r, 0, TAU); c.fill(); c.shadowBlur = 0; c.save(); c.beginPath(); c.arc(x, cy, r - 1.5 * U, 0, TAU); c.clip(); if (im.complete && im.naturalWidth) c.drawImage(im, x - r, cy - r, r * 2, r * 2); c.restore(); c.strokeStyle = "#ffdf9e"; c.lineWidth = 2 * U; c.beginPath(); c.arc(x, cy, r, 0, TAU); c.stroke(); c.restore();
      text(name, (x0 + r * 2 + 14 * U) / w2, (cy - 15 * U) / h2, 12, k, { al: 0, c: "#ffdf9e" }); text(s, (x0 + r * 2 + 14 * U) / w2, (cy + 8 * U) / h2, 19, k, { al: 0, sp: .04, by: T - a });
    }
    // 面の名前
    const caption = (en, jp, a, b) => { const k = Math.min(ss(a, a + .25, T), 1 - ss(b - .3, b, T)); if (k <= 0) return; const x = .07, c = c2, g = out3((T - a) / .5); c.save(); c.globalAlpha = k; c.fillStyle = "#ffb84a"; c.fillRect(x * w2, h2 * .842, 3 * U, 46 * U * g); c.restore(); text(en, x + 14 * U / w2, .842 + 8 * U / h2, 12, k, { al: 0, c: "#ffdf9e", sp: .3, f: "YoakeNum, sans-serif", w: 400 }); text(jp, x + 14 * U / w2, .842 + 33 * U / h2, 27, k, { al: 0, by: T - a, w: 700 }); };
    // 題字：1画ずつ、筆で書くように出す。k=0〜1
    function logo(k, y, a) {
      if (k <= 0) return; const c = c2, s = Math.min(w2 * .9, 560 * U) / 560, x0 = w2 / 2 - 280 * s, y0 = y * h2 - 80 * s; c.save(); c.globalAlpha = a == null ? 1 : a; c.translate(x0, y0); c.scale(s, s); c.lineJoin = "miter"; c.miterLimit = 3; const n = 13; let i = 0;
      const g = c.createLinearGradient(0, 4, 0, 98); g.addColorStop(0, "#fffaf0"); g.addColorStop(.5, "#ffe2a8"); g.addColorStop(1, "#ff9a3c"); const all = []; YD.LOGO.forEach((st, q) => st.forEach((d) => all.push([d, q, i++])));
      for (const pass of [0, 1]) for (const [d, q, j] of all) { const e = clamp(k * (n + 3) / 3 - j / 3, 0, 1); if (e <= 0) continue; c.save(); c.translate(18 + q * 107, 20 + [6, 0, -4, 0, 6][q]); c.transform(1, 0, Math.tan(-7 * Math.PI / 180), 1, 0, 0); c.setLineDash([300 * out3(e), 400]); if (!pass) { c.strokeStyle = "rgba(10,26,38,.55)"; c.lineWidth = 30; } else { c.strokeStyle = g; c.lineWidth = 15.5; c.shadowColor = "rgba(255,150,60,.9)"; c.shadowBlur = (8 + 30 * (1 - e)) * s; } c.stroke(new Path2D(d)); c.restore(); }
      const w = ss(.72, 1, k); if (w > 0) { c.save(); c.beginPath(); c.rect(280 - 280 * w, 100, 560 * w, 80); c.clip(); c.fillStyle = "#ffd48a"; c.fill(new Path2D("M20 147Q160 129 280 143Q400 129 540 147Q400 138 292 150L280 163L268 150Q160 138 20 147Z")); c.restore(); } c.restore();
      if (w > 0) for (let i = 0; i < 3; i++) text("THE LAST LAMPLIGHTER", .5, y + 104 * s / h2, 17 * s / U, w * (a == null ? 1 : a), { sp: .52, f: "YoakeNum, sans-serif", w: 400, c: "#fff4dc", sh: "rgba(40,18,30,1)" }); // 明るい空でも読めるように、影を重ねて濃くする
    }

    /* =========================================================
       場面の表 SHOTS … [始まり, 終わり, かく関数(場面の中の秒, 0〜1の進み)]
       ========================================================= */
    const env = (n, k, o) => { const e = YD.ENV[n], q = {}; for (const a of ["key", "sky", "gnd", "fog", "rim"]) q[a] = v3.mul(e[a], k); return Object.assign({}, e, q, o); };
    const LH = [70, 1180]; // 灯台の場所
    const SWARM = (() => { const r = YD.makeRng(77); r(); return Array.from({ length: 64 }, (_, i) => ({ x: (r() - .5) * 620, y: r() * 1500, z: -95 + r() * 190, v: 420 + r() * 220, k: ["hamushi", "kagerou", "hachi", "hamushi"][i % 4], s: 1 + r() * .7, p: r() * 9 })); })();

    const SHOTS = [
      // 1. 灯のある夜：星空から、窓あかりの街へ
      [0, 8, (t, k) => {
        const e = ss(0, 6.6, t), y = -260 + t * 26; cam([lerp(-30, 10, e), y, lerp(230, 70, e)], [lerp(0, 50, e), y + 600, lerp(900, -40, e)], .53, 0, { focus: [0, y + 420, -100], span: 1.5 }); C.sky = SKY.warm; C.fog = [500, 2600, 1];
        R.env = env("city", .42); R.litY = 1e5; world("city", 2, 2100); beacon(LH[0], LH[1], 2.1, 1, t * .8); R.fade = ss(0, 1.6, t);
        line("むかし、夜には", 2.6, 7.7, .25, 25); line("灯りがあった。", 3.5, 7.7, .305, 25);
      }],
      // 2. 灯が消える：遠くから暗くなり、虫の群れが頭の上を通りすぎる
      [8, 14, (t, k) => {
        const y = -52 + t * 14; cam([10, y, lerp(70, 20, ss(0, 5, t))], [45, y + 600, lerp(-40, 10, ss(0, 5, t))], .53, Math.sin(t * .8) * .02, { focus: [0, y + 420, -100], span: 1.5, shake: ss(2, 3.4, t) * (1 - ss(4.4, 5.6, t)) * 1.3 }); const d = ss(.5, 4, t); C.sky = mixSky(SKY.warm, SKY.dark, d); C.fog = [500, lerp(2600, 1900, d), 1];
        R.env = env("city", lerp(.42, .2, d)); R.litY = lerp(1900, -420, ss(.7, 4.3, t)); world("city", 2, 2000); beacon(LH[0], LH[1], 2.1, t < .55 ? 1 : t < .62 || (t > .74 && t < .82) ? .6 : 0, 6.4 + t * .8);
        for (const f of SWARM) { const yy = 1500 + f.y - (t - .9) * f.v, x = f.x * .8 + Math.sin(T * 2 + f.p) * 26, z = f.z + 20 + Math.sin(T * 3 + f.p * 2) * 14; if (t < .9 || yy < y - 60 || yy > 1900) continue; foe(f.k, [x, yy, z], { s: f.s * 1.25, ph: f.p, ry: Math.sin(T * 2.4 + f.p) * .4 }); glow([x, yy - 12, z + 2], 26 * f.s, PINK, .5); }
        line("ある夜、虫たちが", 1.1 + 8, 13.6, .25, 25); line("灯を、食べつくした。", 2 + 8, 13.6, .305, 25); R.dark = ss(5.2, 6, t);
      }],
      // 3. まっくらな中に、女王の目
      [14, 18, (t, k) => {
        cam([Math.sin(t * .3) * 14, -250 + t * 9, 62 - t * 3], [0, -40, 14], .36, 0, { focus: [0, 0, 0], span: .6, light: [-.5, -.35, .8], shake: ss(3.1, 3.3, t) * 2 }); C.sky = mixSky(SKY.dark, SKY.hive, ss(1.8, 3.8, t) * .55); C.sky.star = 0; C.fog = [300, 900, 1]; const on = ss(.9, 1.5, t) * (1 - .9 * (ss(2.0, 2.06, t) - ss(2.1, 2.2, t)));
        R.env = env("hive", .05 + .10 * ss(1.5, 3.6, t), { rim: [.9 * ss(1.4, 3.5, t), .25, .8 * ss(1.4, 3.5, t)] }); queen([0, 0, 0], { s: 1.1, glow: on * 1.15, op: .4 * ss(2, 4, t) }); for (const k of [-1, 1]) glow([k * 15, -52, 12], 60 * on, PINK, .55 * on); R.fade = ss(.5, 1.2, t); R.dark = 1 - ss(.8, 1.4, t) + ss(3.7, 3.95, t);
        line("世界は、暗やみに しずんだ。", 14.9, 17.7, .80, 21);
      }],
// 4. 最後の一機：灯が入り、翼がうかび、噴射口に火がつく
      [18, 26, (t, k) => {
        const on = ss(.9, 1.5, t) * (.9 + .1 * Math.sin(T * 9)), eng = ss(4.9, 5.5, t), p = [0, 0, 0]; let sh = 0;
        if (t < 2.5) cam([lerp(20, 30, t / 2.5), lerp(-4, 12, t / 2.5), lerp(13, 20, t / 2.5)], [0, 3, 5], .40, .12, { near: 1, focus: p, span: .14 });
        else if (t < 4.5) { const q = (t - 2.5) / 2; cam([lerp(-52, 46, q), -30, lerp(20, 24, q)], [lerp(-22, 22, q), 0, 0], .42, lerp(-.14, .10, q), { near: 1, focus: p, span: .14 }); }
        else if (t < 6.25) { const q = (t - 4.5) / 1.75; cam([lerp(16, -12, q), lerp(-54, -66, q), lerp(9, 13, q)], [0, -6, 1], .42, 0, { near: 1, focus: p, span: .14, shake: eng * .35 }); }
        else { const q = (t - 6.25) / 1.75; cam([lerp(-22, -8, q), lerp(66, 58, q), lerp(1, -3, q)], [0, 0, lerp(3, 8, q)], .46, lerp(.1, 0, q), { near: 1, focus: p, span: .14, light: [-.5, .7, .6], shake: .5 + q }); sh = q; }
        C.sky = SKY.dark; C.fog = [300, 1500, 1]; const u = ss(0, 2.2, t); R.env = env("city", .1 + .34 * u, { rim: [.5 + .9 * on, .55 + .5 * on, .8] }); R.env.key = [.34 + 1.5 * on, .42 + .85 * on, .62 + .2 * on]; R.litY = -1e5; if (t > 4.5) world("city", 1, 1100, 600);
        D("dock", mtx(0, 0, -19, 0, 0, 0, 1), 1, 0, 1, 0); for (const [x, y] of [[-58, -26], [58, -26], [-58, 26], [58, 26]]) { D("lantern", mtx(x, y, -4, 0, 0, 0, .8), 0, 0, on); glow([x, y, -4], 46 * on, [1, .6, .25], .6 * on); }
        ship("yoake", [0, 0, 5 * in3(sh)], { eng: eng * (1 + sh * .9), glow: on * 1.15, rx: .10 * sh, ry: Math.sin(T * 2) * .03 * sh }); glow([0, 3, 8.5], 30 * on, AMB, .7 * on); if (t < 2.5) S(2, UV().star, 0, 3, 9, 20 * ss(.9, 1.1, t) * (1 - ss(1.1, 1.9, t)), 20 * ss(.9, 1.1, t) * (1 - ss(1.1, 1.9, t)), 0, 1.3, 1, .6, 1, 1);
        const q = dice(5); if (eng > 0) for (let i = 0; i < 26; i++) { const a = (T * (1.2 + q[i] * 1.6) + q[i + 30]) % 1; streak([(q[i + 60] - .5) * 30, -22 - a * 90, (q[i + 90] - .5) * 16 - a * 10], [(q[i + 60] - .5) * .5, -1, -.15], 7, 1, [1.5, .8, .35], eng * (1 - a)); }
        R.fade = ss(0, .5, t); for (const c of [2.5, 4.5, 6.25]) R.dark = Math.max(R.dark, .55 * (1 - clamp(Math.abs(t - c) / .09, 0, 1)));
        talk("tsugumi", "ツグミ", "もう、あなただけよ。", 18.5, 21.6, .80); talk("atori", "アトリ", "……じゅうぶんだ。", 22.2, 25.4, .80);
      }],
      // 5. 出撃：頭の上をかすめて飛びだし、通ったあとに灯がつく
      [26, 34, (t, k) => {
        const path = (q) => [Math.sin(q * 1.25) * 34, q * 430, -62 + Math.sin(q * 1.7 + 1) * 16]; C = null;
        if (t < 2) { const a = fly((q) => [Math.sin(q * 2) * 10, -60 + q * 170 + q * q * 90, -110 + q * q * 24], t); const f = ss(.7, 1.9, t), ey = f * (a.p[1] - 120); cam([lerp(-16, -34, f), ey, lerp(-122, -62, f)], [lerp(-4, a.p[0], f), ey + lerp(500, 260, f), lerp(-100, -96, f)], .50, 0, { near: 2, focus: [0, a.p[1] + 100, -120], span: 1.1, shake: 3.2 * Math.exp(-Math.pow((t - .36) * 4, 2)) }); setup(); R.litY = a.p[1] + 150; world("city", 1, 1700); ship("yoake", a.p, { rz: a.rz, rx: a.rx + .05, ry: a.ry * .5 + .0, eng: 1.9, s: .9 }); }
        else if (t < 5) { const g = t - 2, a = fly(path, t), c = path(t + .25 - g * .02); cam([c[0] * .4 + lerp(60, -52, ss(0, 3, g)), c[1], c[2] + lerp(20, 52, g / 3)], [a.p[0], a.p[1] - 60, a.p[2] - 6], .54, lerp(-.12, .12, g / 3), { near: 2, focus: [0, a.p[1] - 260, -110], span: 1.3, shake: .5 }); setup(); R.litY = a.p[1] + 30; world("city", 1, 1900); ship("yoake", a.p, { rz: a.rz, rx: a.rx, ry: a.ry, eng: 1.5 }); trail(path, t, 1); }
        else { const g = t - 5, a = fly(path, t), c = path(t - .34); cam([c[0] * .9 - 14, c[1] + 40, c[2] + 52], [a.p[0] * .9, a.p[1] + 190, a.p[2] - 14], .52, -a.ry * .12, { near: 2, focus: [0, a.p[1] + 260, -110], span: 1.3, shake: .7 }); setup(); R.litY = a.p[1] + 260 + g * 60; world("city", 1, 1900); ship("yoake", a.p, { rz: a.rz, rx: a.rx, ry: a.ry, eng: 1.5 });
          [[.5, -70, 30], [1, 60, 50], [1.5, -20, 64], [2, 84, 20], [2.5, -60, 44], [2.75, 10, 30]].forEach(([h, x, z], i) => { const y = path(5 + h)[1] + 240, zz = a.p[2] * 0 - 62 + z; const P = [x + Math.sin(T * 3 + i) * 8, y + (5 + h - t) * 60, zz]; if (t < 5 + h && t > 5 + h - 2) foe(i % 3 ? "hamushi" : "kagerou", P, { s: 2, ry: Math.sin(T * 4 + i) * .4 }); boom(31 + h, [x, y, zz], 24, i + 3); });
          for (let i = 0; i < 9; i++) { const b = (t * 11 + i) % 9 / 11, st = t - b; if (st < 5.1) continue; const f = fly(path, st), d = v3.nor([-Math.sin(f.rz) * .4, 1, .05]); for (const s of [-1, 1]) shot(v3.add(v3.add(f.p, [s * 7, 24, 2]), v3.mul(d, b * 1150)), d, 1); } }
        function setup() { C.sky = SKY.night; C.fog = [260, 1750, 1]; R.env = env("city", .5); R.sx = 0; } R.white = .9 * (1 - ss(0, .22, t));
      }],
      // 6. 四つの空：砂漠のカブト
      [34, 38, (t, k) => {
        const Y = t * 380, sx = lerp(0, 62, ss(.9, 1.5, t)) - lerp(0, 66, ss(1.75, 2.5, t)), roll = TAU * ss(.85, 1.65, t), p = [sx, Y, 0]; 
        if (t < 2) cam([sx * .8 - 16, Y - 120, 40], [6, Y + 220, -4], .54, .05, { near: 2, focus: [0, Y + 120, -60], span: 1, shake: 1 + 6 * Math.exp(-Math.pow((t - 1.55) * 5, 2)) }); else cam([sx * .75 + lerp(-50, 34, (t - 2) / 2), Y - 104, 42], [sx * .6, Y + 260, 2], .54, lerp(-.1, .06, (t - 2) / 2), { near: 2, focus: [0, Y + 120, -60], span: 1, light: [-.55, -.1, .8], shake: 1 + 3 * ss(2.9, 3, t) * (1 - ss(3.2, 3.8, t)) });
        C.sky = SKY.dusty; C.fog = [300, 1900, 1]; R.env = env("sand", .75); R.litY = Y - 60; world("sand", 1, 1900, 300); ship("kasasagi", p, { ry: roll + (t > 2 ? Math.sin(t * 3) * .4 : 0), eng: 1.5 });
        const ky = t < 2 ? Y + 640 - 470 * t : Y + 360 - (t - 2) * 46; if (t < 3.35) foe("b_kabuto", [t < 2 ? -4 : 6 + Math.sin(t * 2) * 20, ky, t < 2 ? 4 + 105 * ss(1.1, 1.62, t) : 14], { s: 1.5, a: 1, b: .5, rx: t < 2 ? -.35 * ss(1.1, 1.6, t) : .05, ry: Math.sin(t * 5) * .08, fl: t > 2.2 ? .12 + .1 * Math.sin(t * 50) : 0 });
        const q = dice(9); for (let i = 0; i < 34; i++) { const a = (T * 1.5 + q[i]) % 1; streak([(q[i + 40] - .5) * 300, Y + 500 - a * 900, -120 + q[i + 80] * 150], [0, 1, 0], 40, 1.6, [.9, .7, .5], .35); }
        if (t > 2) for (let i = 0; i < 7; i++) { const b = (t * 10 + i) % 7 / 10; for (let j = -2; j < 3; j++) { const d = v3.nor([j * .16, 1, 0]); if (t - b > 2.05) shot(v3.add([sx, Y + 20, 2], v3.mul(d, b * 800)), d, .9); } }
        for (let i = 0; i < 4; i++) boom(36.5 + i * .25, [6 + [40, -46, 30, 0][i], Y + 318 - (t - 2) * 30, 18 + [10, -12, 26, 4][i]], i === 3 ? 66 : 26, 20 + i); caption("IRON DESERT", "鉄の砂漠", 34.2, 37.8);
      }],
      //    雷の雲海のオオムカデ
      [38, 42, (t, k) => {
        const Y = t * 300, h = t < 2, sp = (q) => h ? [Math.sin(q * 1.7) * 118, Y + 360 + Math.cos(q * 1.05) * 210, 10 + Math.sin(q * 2.3 + .6) * 74] : [Math.sin(q * 2.1) * 84, Y + 400 + Math.cos(q * 1.3) * 130, 30 + Math.cos(q * 2.1) * 84], p = h ? [lerp(-50, 40, t / 2), Y + 90, -4 + Math.sin(t * 3) * 10] : [lerp(40, 0, ss(2, 2.5, t)), Y + 20 + in3((t - 2) / 1.6) * 90, lerp(0, 24, ss(2, 3, t))];
        if (h) cam([-34, Y - 90, -24], [10, Y + 330, 34], .60, -.07, { near: 2, focus: [0, Y + 250, 0], span: 1, shake: 1 }); else cam([p[0] + lerp(44, -26, (t - 2) / 2), p[1] - lerp(70, 118, (t - 2) / 2), p[2] + 34], [p[0] * .6, p[1] + 200, 10], .54, lerp(.16, -.08, (t - 2) / 2), { near: 2, light: [-.5, -.2, .8], focus: [0, Y + 250, 0], span: 1, shake: 1 + 4 * ss(2.6, 2.8, t) * (1 - ss(3.2, 3.9, t)) });
        C.sky = Object.assign({}, SKY.storm); C.fog = [320, 1700, 1]; let fl = 0; for (const b of [.02, .5, .62, 1.5, 2, 2.75, 3.5]) if (t >= b) fl = Math.max(fl, Math.exp(-(t - b) * 7)); if (M.reduce) fl *= .2; C.sky.hor = v3.add(SKY.storm.hor, [.35 * fl, .4 * fl, .75 * fl]); C.sky.top = v3.add(SKY.storm.top, [.1 * fl, .12 * fl, .28 * fl]); R.flash = fl * .5; R.env = env("cloud", .6); R.litY = Y; world("cloud", 1, 1700, 300);
        bolts([.5, 1.5, 2.75, 3.5], t, Y); const dead = (i) => .068 * i + 2.75, hd = t * 1.5;
        for (let i = 0; i < 17; i++) { const q = hd - i * .2, a = sp(q), b = sp(q + .05), d = v3.nor(v3.sub(b, a)), rz = Math.atan2(d[0], -d[1]), rx = -Math.asin(clamp(d[2], -1, 1)); if (t > dead(i)) { boom(38 + dead(i), sp(dead(i) * 1.5 - i * .2), i ? 30 : 60, 40 + i); continue; } if (i === 0) foe("b_mukade", a, { rz, rx, s: 1.5 }); else { const w = Math.sin(T * 9 - i * .8) * .28, m = mtx(...a, rz, 0, rx, 1.45 - i * .03); for (const k of [-1, 1]) D("legO", mul(m, mtx(k * 15, 0, 0, k * w, 0, 0, k, 1, 1)), 0, 0); D("omukadeS", m, 0, 0, 1); } }
        ship("hayabusa", p, { ry: h ? Math.sin(t * 4) * .7 : TAU * 2 * ss(2, 3.4, t), rz: h ? -.2 : 0, eng: h ? 1.5 : 2.4 }); if (!h) { const o = ss(2.3, 2.6, t) * (1 - ss(3.5, 3.9, t)); streak([p[0], p[1] + 640, p[2] + 6], [0, 1, 0], 640, 64, [1.4, .75, .24], .9 * o, "beam"); streak([p[0], p[1] + 640, p[2] + 6], [0, 1, 0], 640, 26, [1.5, 1.35, .95], o, "beam"); glow([p[0], p[1] + 16, p[2]], 150 * o, [1.5, 1, .45], o); } caption("THUNDER CLOUDS", "雷の雲海", 38.2, 41.8);
      }],
      //    氷の森のカマキリ。時間が止まる
      [42, 46, (t, k) => {
        const Y = t * 120 + 600, fz = ss(1.7, 1.95, t) * (1 - ss(3.1, 3.3, t)), K = [0, Y + 250, 20], st = t < 1.7 ? t : t < 3.1 ? 1.7 + (t - 1.7) * .07 : 1.8 + (t - 3.1); let p = [lerp(-30, -20, t / 2), Y + 40, -6];
        if (t < 1.5) cam([lerp(60, 18, t / 1.5), K[1] - lerp(215, 185, t / 1.5), lerp(120, 96, t / 1.5)], [0, K[1] - 40, 2], .70, lerp(-.1, .04, t / 1.5), { near: 2, focus: K, span: .5, light: [-.5, -.45, .75], shake: .6 + 3 * ss(1, 1.15, t) }); else { const a = (t - 1.5) * .34; cam([lerp(44, -66, a / .85), Y - 78 + a * 20, 52], [lerp(6, -4, a / .85), Y + 120, 2], .54, .06, { near: 2, focus: [0, Y + 130, 0], span: .7, light: [-.5, -.2, .8], shake: (1 - fz) * .8 }); }
        C.sky = SKY.frost; C.fog = [300, 1700, 1]; R.env = env("snow", .7); R.litY = Y; R.desat = .78 * fz; world("snow", 1, 1700, 300); if (t < 3.45) foe("b_kama", K, { s: 1.5, ooL: ss(.45, .9, t) - ss(1.0, 1.14, t), ooR: ss(1.3, 1.65, st), t: st * 3, rx: .15 });
        if (t > 1 && t < 1.5) { const q = (t - 1) / .5; for (const o of [0, 1]) S(2, UV().beam, 10, K[1] - 70, 20, 26 * (1 - q), 420 * out3(q * 2.5), .7, o ? 1.4 : 1, o ? 1.3 : .25, o ? 1.4 : .6, 1 - q, 1); }
        if (t >= 1.5) { ship("fukurou", p, { ry: -.25 + Math.sin(t * 2) * .12, eng: 1.2 }); for (let i = 0; i < 44; i++) { const a = -1.57 + (i % 11 - 5) * .17 + (i / 11 | 0) * .05, d = (st - .9 - (i / 11 | 0) * .16) * 230; if (d < 0 || t > 3.35) continue; const b = [K[0] + Math.cos(a) * d, K[1] - 60 + Math.sin(a) * d, 8]; if (Math.hypot(b[0] - p[0], b[1] - p[1]) < 62) continue; ball(0, b, 10); if (t > 3.1) glow(b, 24, GOLD, ss(3.1, 3.3, t)); }
          for (let i = 0; i < 8; i++) { const b = clamp((t - 2.5 - i * .05) / .75, 0, 1); if (b <= 0 || b >= 1) continue; const a = i / 8 * TAU, q = (c) => { const m = Math.sin(c * Math.PI) * 60; return [lerp(p[0], K[0], c) + Math.cos(a) * m, lerp(p[1], K[1] - 20, c * c), lerp(p[2], K[2], c) + Math.sin(a) * m + 14]; }, u = q(b); streak(u, v3.nor(v3.sub(q(Math.min(1, b + .03)), u)), 34, 11, [1.3, 1.1, .8], 1, "plume", 0); glow(u, 26, [1, .6, .25], .6); } }
        for (let i = 0; i < 4; i++) boom(45.25 + i * .12, [[0, -26, 24, 4][i], K[1] - 20, [20, 34, 8, 20][i]], i ? 40 : 62, 60 + i); const q = dice(31); for (let i = 0; i < 60; i++) { const z = 120 - ((st * 46 + q[i] * 240) % 240); S(2, UV().glow, (q[i + 60] - .5) * 420, Y - 40 + q[i + 120] * 460, z, 4, 4, 0, .9, 1, 1.1, .7, 1); } caption("FROZEN WOODS", "氷の森", 42.2, 45.8);
      }],
      // 7. 女王と、弾の花。そして「暁の輪」
      [46, 54, (t, k) => {
        const Q = [0, 900, 40]; C = null; const fl = t - 5.5; // fl=大技からの秒
        if (t < 2.6) cam([lerp(-50, 34, t / 2.6), Q[1] - lerp(120, 205, out3(t / 2.6)), lerp(-60, -34, t / 2.6)], [0, Q[1] - 10, lerp(40, 46, t / 2.6)], .56, lerp(.14, -.04, t / 2.6), { near: 2, focus: Q, span: .6, light: [-.55, -.8, .16], shake: 1 }); else { const g = (t - 2.6) / 5.4; cam([lerp(-90, 60, g), lerp(400, 440, g), lerp(390, 330, g)], [0, lerp(690, 712, g) + (AS > 1 ? 50 : 0), 0], AS > 1 ? .68 : .60, lerp(.06, -.06, g), { near: 2, focus: [0, 700, 0], span: .9, light: [-.5, -.25, .8], shake: fl > 0 ? 6 * Math.exp(-fl * 2) : .6 }); }
        C.sky = mixSky(SKY.hive, SKY.night, 0); C.fog = [280, 1500, 1]; R.env = env("hive", .55); R.litY = -1e5; world("hive", 1, 1500, 300); const op = ss(.2, 1.4, t), hurt = ss(0, 1.4, fl); queen(v3.add(Q, [Math.sin(T * 1.3) * 10, 0, Math.sin(T * 2) * 5]), { s: lerp(1.5, 1.9, op), op, glow: (t < 2.6 ? .55 : .9) + op * .2, rx: .12 + .2 * hurt, ry: Math.sin(T * 1.3) * .12 }); glow([0, 900, 30], 420, [.75, .3, .9], .22);
        const py = (q) => lerp(470, 560, ss(2.6, 5.4, q)), px = (q) => Math.sin(q * 2.1) * 52 * (1 - ss(4.8, 5.3, q)), P = [px(t), py(t), 0];
        if (t >= 2.6) { ship("yoake", P, { ry: clamp(Math.cos(t * 2.1) * 1.1 * (1 - ss(4.8, 5.3, t)), -.8, .8), eng: 1.3, glow: 1 + ss(4.7, 5.4, t) * 1.5, s: 1.15 }); glow([P[0], P[1], 4], 60 + 190 * ss(4.8, 5.45, t), AMB, .3 + .5 * ss(4.8, 5.45, t));
          const wr = fl > 0 ? fl * 620 : 0; for (let w = 0; w < 15; w++) { const t0 = 2.2 + w * .22, a0 = w * .19 * (w % 2 ? 1 : -1); for (let i = 0; i < 30; i++) { const a = a0 + i / 30 * TAU, pet = 1 + .34 * Math.cos(a * 5 + w * .4), age = (fl > 0 ? 5.5 : t) - t0; if (age < 0) continue; const d = age * 128 * pet, b = [Q[0] + Math.cos(a) * d, Q[1] - 40 + Math.sin(a) * d, 2 + 20 * Math.exp(-age)]; if (b[1] > 1150 || b[1] < 300 || Math.abs(b[0]) > 420) continue; const near = Math.hypot(b[0] - P[0], b[1] - P[1]); if (fl <= 0) { if (near < 26) continue; ball(w % 3 === 2 ? 4 : w % 3, b, w % 3 === 1 ? 24 : 16); } else { const hit = (near - 20) / 620; if (fl < hit) { ball(w % 3 === 2 ? 4 : w % 3, b, w % 3 === 1 ? 24 : 16); continue; } const c = clamp((fl - hit) / 1.5, 0, 1), e = in3(c), g = [lerp(b[0], P[0], e), lerp(b[1], P[1], e), b[2] + Math.sin(c * Math.PI) * 50]; if (c < 1) { S(2, UV().shard, g[0], g[1], g[2], 9, 12, T * 4 + i, 1.2, 1.05, .85, 1, 0); glow(g, 24, GOLD, .6); } } } }
          if (fl > 0) { const a = clamp(1 - wr / 1100, 0, 1); for (const [n, z, c, o] of [["ring", 2.15, [1.5, .95, .4], 1], ["thin", 2, [1.6, 1.3, .9], 1], ["glow", 2.5, [1, .55, .2], .5]]) S(1, UV()[n], P[0], P[1], 2, wr * z, wr * z, 0, ...c, a * o, 1, -1); for (let i = 0; i < 48; i++) { const q = i / 48 * TAU, d = [Math.cos(q), Math.sin(q), .1]; streak(v3.add(P, v3.mul(d, wr * .96)), d, 60, 7, [1.5, 1, .5], a); } for (let i = 0; i < 6; i++) boom(51.95 + i * .2, [[0, -40, 44, -20, 26, 0][i], 880, [40, 60, 30, 20, 70, 44][i]], i === 5 ? 80 : 36, 80 + i); } }
        line("なぜ、また、ともす。", 46.5, 48.9, .80, 23, { c: "#ffd0e6", sh: "rgba(120,0,70,.95)" }); R.white = Math.max(.75 * Math.exp(-Math.max(0, fl) * 5) * (fl > 0 ? 1 : 0), ss(7.1, 7.95, t));
      }],
      // 8. 灯台がともり、光の輪が街をわたって、朝になる
      [54, 60, (t, k) => {
        const B = [LH[0], LH[1]], s = 2.1, z = GZ + 2 + 95 * s, on = ss(1.9, 2.05, t); 
        if (t < 2) { const a = fly((q) => [lerp(-120, 60, q / 2) + 20, 820 + q * 150, lerp(60, z - 6, ss(0, 2, q))], t); cam([lerp(-130, -96, t / 2), 860, z + 22], [lerp(56, 92, t / 2), 1180, z - 24], .48, .03, { near: 2, focus: [40, 1100, -60], span: 1 }); C.sky = SKY.night; C.fog = [300, 1900, 1]; R.env = env("city", .36); R.litY = -1e5; world("city", 1, 1600); beacon(B[0], B[1], s, 0, 0); ship("yoake", a.p, { rz: a.rz, rx: a.rx, ry: a.ry, eng: .8, s: .9 }); glow([B[0], B[1], z], 160 * ss(1.3, 1.95, t), AMB, .8 * ss(1.3, 1.95, t)); R.white = ss(1.86, 2, t) * .8; R.fade = 1; }
        else { const g = t - 2, w = out3(g / 5) * 2600 * ss(0, .5, g) + g * 60; cam([lerp(-60, 0, ss(0, 4, g)), lerp(420, 200, ss(0, 4, g)), lerp(120, 290, ss(0, 4, g))], [70, 1180, lerp(60, 40, g / 4)], .58, 0, { near: 4, focus: [20, 850, -110], span: 1.9 }); const d = ss(.4, 3.6, g); C.sky = mixSky(SKY.night, SKY.dawn, d); C.sky.sunD = v3.nor([.10, .985, lerp(-.05, .07, ss(1.2, 4, g))]); C.sky.disc = ss(1, 2, g); C.fog = [500, lerp(2200, 3000, d), 1]; R.env = env("city", lerp(.4, .7, d)); R.env.keyD = v3.mul(YD.ENV.city.keyD, .62); R.env.skyD = v3.mul(YD.ENV.city.skyD, .7); R.wave = [B[0], B[1], w, 0]; R.litY = -1e5; world("city", 2, 2300, 300); beacon(B[0], B[1], s, 1 - .35 * d, t * .8);
          const e = 1 - ss(1.6, 3, g); S(0, UV().ring, B[0], B[1], GZ + 8, w * 2.1, w * 2.1, 0, 1.5, .9, .4, .8 * e, 1, -1); S(1, UV().ring, B[0], B[1], z, w * 1.1, w * 1.1, 0, 1.2, .8, .45, .35 * e, 1, -1); const a = fly((q) => [70 + Math.sin(q * 1.3) * 230, 1180 - Math.cos(q * 1.3) * 230, 60 + q * 22], g + .3); ship("yoake", a.p, { rz: a.rz, rx: a.rx, ry: a.ry, eng: 1.2, s: 1.5 }); R.white = .8 * (1 - ss(0, .7, g)); }
        line("灯を、ともせ。", 56.9, 59.3, .22, 30, { w: 700, sh: "rgba(60,20,0,.95)" });
      }],
      // 9. 題字：朝の空へ、四羽が飛んでいく
      [60, 66, (t, k) => {
        cam([0, 200 + t * 40, 120 + t * 5], [0, 900 + t * 40, 178 + t * 6], .56, 0, { near: 4, focus: [0, 600 + t * 40, -100], span: 1.6 }); C.sky = SKY.dawn; C.fog = [400, 2800, 1]; R.env = env("city", .7); R.env.keyD = v3.mul(YD.ENV.city.keyD, .62); R.env.skyD = v3.mul(YD.ENV.city.skyD, .7); R.dawn = 1; world("city", 2, 2300); beacon(-150, 1500, 2.1, .6, t * .8);
        ["yoake", "kasasagi", "hayabusa", "fukurou"].forEach((id, i) => { const d = [0, .35, .5, .8][i], q = Math.max(0, t - d), e = 1 - Math.exp(-q * 1.1), x = [0, -74, 74, -148][i] * (.55 + .45 * e), y = C.eye[1] - 60 + e * 250 + q * 46 - [0, 46, 46, 92][i], z = 74 + e * 26 + Math.sin(T * 1.6 + i) * 5 + [0, 0, 0, 6][i]; ship(id, [x, y, z], { s: 1.25, eng: 1.5, ry: Math.sin(T * 1.3 + i * 1.7) * .2, rx: .05 }); });
        logo(clamp((t - .5) / 2.4, 0, 1), .27); R.fade = 1 - ss(5.35, 5.95, t); if (t > 5.3) { c2.save(); c2.globalCompositeOperation = "destination-out"; c2.globalAlpha = ss(5.35, 5.95, t); c2.fillRect(0, 0, w2, h2); c2.restore(); }
      }],
    ];
    // 機体のうしろに残る、灯のすじ
    function trail(path, t, s) { for (let i = 1; i < 26; i++) { const q = t - i * .03, a = path(q), b = path(q + .03); streak(b, v3.nor(v3.sub(b, a)), Math.hypot(...v3.sub(b, a)) * 1.25, 9 * s * (1 - i / 26), [1, .6, .25], .55 * (1 - i / 26), "beam"); } }
    // 稲妻
    function bolts(L, t, Y) { L.forEach((b, j) => { const q = t - b; if (q < 0 || q > .22) return; const r = dice(200 + j); let p = [(r[0] - .5) * 380, Y + 560 + r[1] * 300, 420]; const o = (1 - q / .22) * (M.reduce ? .4 : 1); for (let i = 1; i < 16; i++) { const n = [p[0] + (r[i * 2] - .5) * 70, p[1] + (r[i * 2 + 1] - .5) * 40, 420 - i * 40]; streak(n, v3.nor(v3.sub(n, p)), Math.hypot(...v3.sub(n, p)) * 1.3, 15, [.9, 1, 1.8], o, "beam"); p = n; } }); }    M.shots = SHOTS;

    /* =========================================================
       1こまをかく。g2=文字をかく紙（2D）
       ========================================================= */
    M.draw = (t, g2, aspect) => {
      T = clamp(t, 0, M.dur - .001); AS = aspect; c2 = g2; w2 = g2.canvas.width; h2 = g2.canvas.height; U = Math.min(w2 / 390, h2 / 560); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, w2, h2);
      R = { env: YD.ENV.city, litY: -1e5, dawn: 0, wave: [0, 0, 0, 0], fade: 1, dark: 0, desat: 0, flash: 0, white: 0, rings: [[0, 0, 0, 0], [0, 0, 0, 0]] }; const s = SHOTS.find((s) => T >= s[0] && T < s[1]); if (!s) { gfx.clear(); return; } s[2](T - s[0], (T - s[0]) / (s[1] - s[0]));
      if (R.white > 0) { const w = Math.pow(clamp(R.white, 0, 1), 1.6) * (M.reduce ? .25 : 1); R.env = Object.assign({}, R.env, { lift: [4.5 * w, 3.7 * w, 2.5 * w] }); } // 画面が光につつまれる
      gfx.render({ H: 360 / AS, ex: 0, ey: 0, sx: 0, sy: 0, env: R.env, wave: R.wave, dawn: R.dawn, time: T, flash: R.flash * (M.reduce ? .15 : 1), litY: R.litY, scroll: 0, shipX: R.sx || 0, shipY: R.sy == null ? -1e5 : R.sy, rings: R.rings, hurt: 0, fade: R.fade, dark: clamp(R.dark, 0, 1), desat: R.desat, cam: C });
    };
    return M;
  };
})(globalThis.YD = globalThis.YD || {});
