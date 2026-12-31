/* =========================================================
   world.js … 面ごとの景色（光の色・建物のならべ方）
   ---------------------------------------------------------
   色は「夜」と「夜明け（Dつき）」の2組。親玉をたおすと夜明けへ変わる。
   key=太陽や月の光  sky=空からの光  gnd=地面からの照り返し  fog=遠くのかすみ
   ========================================================= */
"use strict";
(function (YD) {
  const c = (h, k) => YD.hex(h).map((v) => Math.pow(v, 2) * (k || 1)); // 画面の色を、光の計算用の数にする
  const DAWN = { keyD: c("#ffd2a0", 3.1), skyD: c("#a8bfe6", 1.0), gndD: c("#e59a78", .7), fogD: c("#f3b795", .9) };
  const E = YD.ENV = {
    city: { kind: "city", gz: -170, key: c("#a9cfee", 1.85), sky: c("#5f8fb4", 1.05), gnd: c("#2c5a66", .6), fog: c("#4a7488", .62), rim: c("#a6dcf2", 1.2), g1: c("#1d5663"), g2: c("#4f8a86"), g3: c("#a5c9b0"), ...DAWN,
      row(r, y, add) { // 沈んだ街：左右に建物、まんなかは水路
        const k = Math.round(y / 75); for (const s of [-1, 1]) { for (const [a, b, q] of [[104, 134, .72], [160, 192, .92], [218, 240, .8]]) if (r() < q) add(r.pick(["bldA", "bldB", "bldC", "bldR", "bldA"]), s * r.range(a, b), y + r.range(-13, 13), -174 - r.range(0, a < 110 ? 44 : 26), r.pick([0, 0, .06, -.05, 1.571]), r.range(.82, 1.12)); if (r() < .4) add("tree", s * r.range(70, 100), y + r.range(-30, 30), -174, r() * 6, r.range(.6, 1)); if (r() < .62) add("light", s * r.range(42, 78), y + r.range(-20, 20), -174, r() * 6, 1); }
        if (k % 14 === 9) add("bridge", 0, y, -172, r.range(-.08, .08), 1); if (r() < .16) add("bldR", r.range(-50, 50), y, -188, r() * 6, .7); } },
    sand: { kind: "sand", gz: -170, key: c("#d6d4e2", 1.7), sky: c("#7486a8", 1), gnd: c("#6b5d58", .75), fog: c("#6d7488", .62), rim: c("#cfdcff", 1.15), g1: c("#6f6560"), g2: c("#b59d80"), g3: c("#5a5456"), ...DAWN,
      row(r, y, add) { const k = Math.round(y / 75); for (const s of [-1, 1]) { if (r() < .55) add("rock", s * r.range(95, 185), y + r.range(-25, 25), -172, r() * 6, r.range(.6, 1.35)); if (r() < .3) add("light", s * r.range(50, 110), y, -174, 0, 1); } if (k % 6 === 2) add("rib", r.pick([-1, 1]) * r.range(60, 120), y, -176, r.range(-.7, .7), r.range(1, 1.5)); if (k % 9 === 5) add("hulk", r.pick([-1, 1]) * r.range(90, 140), y, -186, r.range(-1.2, 1.2), r.range(1, 1.4)); } },
    cloud: { kind: "cloud", gz: -230, key: c("#b9c9ee", 1.8), sky: c("#6f86bd", 1), gnd: c("#3a4470", .7), fog: c("#5a6c98", .62), rim: c("#b6ceff", 1.25), g1: c("#343f63"), g2: c("#8496bd"), g3: c("#c2d2f2"), storm: true, ...DAWN,
      row(r, y, add) { const k = Math.round(y / 75); if (k % 5 === 1) add("dock", r.pick([-1, 1]) * r.range(110, 150), y, -150, r.range(-.3, .3), r.range(.9, 1.2)); if (k % 5 === 3) add("isle", r.pick([-1, 1]) * r.range(100, 170), y, -170, r() * 6, r.range(.8, 1.3)); if (k % 11 === 6) add("airship", r.pick([-1, 1]) * r.range(70, 130), y, -170, r.range(-.5, .5), 1.1); if (r() < .4) add("light", r.pick([-1, 1]) * r.range(60, 170), y + 20, -190, 0, 1); } },
    snow: { kind: "snow", gz: -170, key: c("#b4d4f4", 1.7), sky: c("#6c98c4", 1), gnd: c("#47708e", .8), fog: c("#6b94b4", .62), rim: c("#c4ecff", 1.2), g1: c("#5c7f9e"), g2: c("#9dbbd0"), g3: c("#2f6d8a"), ...DAWN,
      row(r, y, add) { const k = Math.round(y / 75), rv = 90 * Math.sin(y * .0046) + 40 * Math.sin(y * .0111 + 1); for (let i = 0; i < 6; i++) { const x = r.range(-215, 215), yy = y + r.range(-36, 36); if (Math.abs(x - rv) > 84) add("fir", x, yy, -174, r() * 6, r.range(.65, 1.25)); } if (r() < .5) { const s = r.pick([-1, 1]); add("ice", rv + s * r.range(66, 90), y, -176, r() * 6, r.range(.6, 1.2)); } if (k % 6 === 3) add("cabin", rv + r.pick([-1, 1]) * 112, y, -172, r.range(-.5, .5), 1); if (r() < .4) add("light", rv + r.pick([-1, 1]) * r.range(74, 92), y + 30, -174, 0, 1); } },
    hive: { kind: "hive", gz: -170, key: c("#b5dcc0", 1.65), sky: c("#588a7c", 1), gnd: c("#33433c", .8), fog: c("#3f6058", .62), rim: c("#aef2d0", 1.1), g1: c("#23352f"), g2: c("#5a7060"), g3: c("#9fbf7e"), ...DAWN,
      row(r, y, add) { const k = Math.round(y / 75); for (const s of [-1, 1]) { if (r() < .6) add("spire", s * r.range(110, 190), y + r.range(-20, 20), -176, r() * 6, r.range(.8, 1.4)); if (r() < .5) add("cell", s * r.range(70, 165), y + r.range(-20, 20), -168, r.range(-.2, .2), r.range(.7, 1.15)); if (r() < .28) add("egg", s * r.range(60, 150), y, -172, r() * 6, r.range(.7, 1.1)); } } },
  };
  /* ---------- 地上のものを、進んだ分だけ並べる ---------- */
  YD.createWorld = function (envId, seed) {
    const env = E[envId], rows = new Map(), RH = 75, W = { env, rows, extra: [] };
    W.clear = () => rows.clear();
    // 画面に入る段だけを作って、list に入れて返す
    W.visible = (scroll, H, fn) => {
      const a = Math.floor((scroll - H * .5 - 130) / RH), b = Math.ceil((scroll + H * .5 + 330) / RH);
      for (let k = a; k <= b; k++) { let q = rows.get(k); if (!q) { q = []; const r = YD.makeRng((k + 5000) * 2654435 + seed); r(); env.row(r, k * RH, (n, x, y, z, rz, s) => q.push({ n, x, y, z, rz, s, w: r() })); rows.set(k, q); } for (const p of q) fn(p); }
      if (rows.size > 60) for (const k of rows.keys()) if (k < a - 4) rows.delete(k);
    };
    return W;
  };
})(globalThis.YD = globalThis.YD || {});
