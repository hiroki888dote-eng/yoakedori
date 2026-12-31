/* =========================================================
   view.js … 頭脳（core.js）の中身を、絵にして見せる係
   ---------------------------------------------------------
   ・機体や虫の部品を組み合わせて動かす（羽ばたき、足、鎌など）
   ・爆発、けむり、火花、光の輪
   ・カメラのゆれ、のぞきこむ立体感
   ========================================================= */
"use strict";
(function (YD) {
  const TAU = Math.PI * 2, { mtx, mul, clamp, lerp } = YD, R = (a, b) => a + Math.random() * (b - a);
  const AMB = [1, .62, .22], GOLD = [1, .8, .42], HOTP = [1, .2, .55], VIO = [.55, .32, 1], ICE = [.6, .85, 1];
  YD.SHIP_SCALE = .86;

  YD.createView = function (gfx) {
    const V = { shake: 0, hurt: 0, flash: 0, time: 0, scroll: 0, sp: 70, world: null, dawn: 0, wave: [0, 0, 0, 0], waveOn: false, fade: 1, beacon: null, dark: 0, desat: 0, quality: 1, reduce: false, shakeOn: true };
    const PT = [], POP = [], BOLT = [], CHIP = []; let rings = [[0, 0, 0, 0], [0, 0, 0, 0]], ex = 0, ey = -240, eng = 0, muz = 0, tag = 0;
    const UV = () => YD.UV, S = gfx.spr;
    V.setWorld = (id, seed) => { V.world = YD.createWorld(id, seed || 1); V.dawn = 0; V.wave = [0, 0, 0, 0]; V.waveOn = false; V.beacon = null; PT.length = POP.length = BOLT.length = CHIP.length = 0; V.sp = 70; };

    /* ---------- 粒（火花・けむり・光） ---------- */
    const pt = (o) => { if (PT.length > (V.quality > .7 ? 620 : 360)) PT.shift(); o.t = 0; if (o.vx == null) o.vx = o.vy = 0; PT.push(o); return o; };
    const glow = (x, y, s, col, life, k, add) => pt({ uv: "glow", x, y, s, s1: s * (k || 1.4), c: col, a: 1, life, add: 1, z: 0 });
    const spark = (x, y, a, v, col, life, len, w) => pt({ uv: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: w || 4, h: len || 22, c: col, a: 1, life, add: 1, dr: 3.2, dir: 1 });
    const fire = (x, y, s, life, o) => pt(Object.assign({ uv: "puff" + (Math.random() * 4 | 0), x, y, s, s1: s * 1.7, rot: R(0, 6), vr: R(-1.4, 1.4), life, fire: 1, a: 1 }, o));
    const smoke = (x, y, s, life, col, o) => pt(Object.assign({ uv: "puff" + (Math.random() * 4 | 0), x, y, s, s1: s * 2, rot: R(0, 6), vr: R(-.6, .6), life, c: col || [.13, .11, .19], a: .75, er: 1, z: -8 }, o));
    const ring = (x, y, s0, s1, life, col, uv) => pt({ uv: uv || "ring", x, y, s: s0, s1, c: col, a: 1, life, add: 1, ease: 1 });
    const chip = (x, y, v, s) => { if (CHIP.length > 46) CHIP.shift(); const a = R(0, TAU); CHIP.push({ x, y, z: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: R(30, 150), r: [R(0, 6), R(0, 6), R(0, 6)], w: [R(-9, 9), R(-9, 9), R(-9, 9)], s, t: 0 }); };
    const dist = (x, y, a) => { rings[tag = 1 - tag] = [x, y, 10, a]; };

    function boom(x, y, r, big) {
      const k = r / 16; glow(x, y, r * 6.5, [1.5, .95, .5], .2, 1.1); pt({ uv: "star", x, y, s: r * 6, s1: r * 2, c: [1.6, 1.2, .8], a: 1, life: .16, add: 1, rot: R(0, 1) });
      const n = Math.min(9, 2 + k * 2 | 0); for (let i = 0; i < n; i++) { const a = R(0, TAU), d = R(0, r * .7); fire(x + Math.cos(a) * d, y + Math.sin(a) * d, r * R(1.1, 1.9), R(.3, .52), { vx: Math.cos(a) * r * 2.4, vy: Math.sin(a) * r * 2.4, dr: 3, del: i * .014 }); }
      for (let i = 0; i < Math.min(5, k * 1.4); i++) { const a = R(0, TAU); smoke(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, r * R(1.4, 2.2), R(.6, 1.1), null, { vx: Math.cos(a) * r, vy: Math.sin(a) * r - 30, del: .07 }); }
      for (let i = 0; i < Math.min(16, 4 + k * 4); i++) spark(x, y, R(0, TAU), R(140, 420) * (.8 + k * .2), i % 3 ? [1.6, .85, .3] : [1.5, .5, 1], R(.22, .5), R(14, 30), R(2.4, 4.4));
      ring(x, y, r, r * 5, .28, [1, .66, .34]); for (let i = 0; i < Math.min(8, 1 + k * 2); i++) chip(x, y, R(50, 190), R(.7, 1.2) * (.7 + k * .25));
      if (big) dist(x, y, 9 + k * 3);
    }

    /* ---------- できごとを受け取って、演出を出す ---------- */
    V.on = (e, G) => {
      const P = G.P;
      switch (e.t) {
        case "hit": if (Math.random() < (e.k === "aoe" ? .3 : .55)) { spark(e.x + R(-3, 3), e.y, R(3.6, 5.8), R(120, 260), e.crit ? [2, 1.4, .5] : [1.5, .9, .4], .16, 13, 3); if (Math.random() < .5) glow(e.x, e.y, e.crit ? 34 : 17, [1.1, .72, .34], .09); } if (e.crit) pt({ uv: "star", x: e.x, y: e.y, s: 32, s1: 14, c: [1.6, 1.1, .4], a: 1, life: .12, add: 1, rot: R(0, 1) }); break;
        case "clink": if (Math.random() < .3) spark(e.x, e.y, R(3.4, 6), 200, ICE, .16, 12, 3); break;
        case "boom": boom(e.x, e.y, e.boss ? 60 : e.r, e.r > 24 || e.part); if (e.r > 24 || e.part) V.shake = Math.max(V.shake, e.r > 30 ? 6 : 3.4); if (e.near || e.r > 20) POP.push({ x: e.x, y: e.y, v: e.v, t: 0, s: e.r > 24 ? 1.15 : .8, near: e.near }); if (POP.length > 14) POP.shift(); break;
        case "ember": glow(e.x, e.y, e.r * 2.6, [1.1, .42, .12], .26); ring(e.x, e.y, e.r * .5, e.r * 2, .26, [1.2, .5, .14]); for (let i = 0; i < 4; i++) fire(e.x + R(-.4, .4) * e.r, e.y + R(-.4, .4) * e.r, e.r * .7, .34); break;
        case "bolt": BOLT.push({ ...e, t: 0 }); glow(e.x1, e.y1, 50, [.7, .9, 1.5], .14); break;
        case "bpop": pt({ uv: "thin", x: e.x, y: e.y, s: 8, s1: 26, c: [1.1, .72, .35], a: 1, life: .2, add: 1 }); if (Math.random() < .3) glow(e.x, e.y, 24, [1, .6, .25], .18); break;
        case "efire": if (e.big) ring(e.x, e.y, 14, 62, .2, [.9, .25, .6]); glow(e.x, e.y, e.big ? 58 : 30, [1.1, .3, .75], .1); break;
        case "graze": spark(e.x, e.y, R(0, TAU), 150, [1.2, 1.1, .9], .16, 10, 2.4); break;
        case "shot": muz = 1; break;
        case "take": ring(e.x, e.y, 20, 190, .5, [1.3, .85, .36]); glow(e.x, e.y, 170, [1.2, .8, .36], .4); for (let i = 0; i < 18; i++) spark(e.x, e.y, i / 18 * TAU, R(160, 300), GOLD, .5, 26, 4); break;
        case "power": case "heal": ring(P.x, P.y, 20, 130, .4, e.t === "heal" ? [1.3, .4, .34] : [1.4, .7, .24]); glow(P.x, P.y, 120, [1.2, .7, .3], .35); break;
        case "shieldup": ring(P.x, P.y, 90, 54, .35, [.6, .85, 1.3]); break;
        case "shieldbreak": ring(P.x, P.y, 50, 210, .4, [.6, .85, 1.4]); for (let i = 0; i < 14; i++) spark(P.x, P.y, R(0, TAU), R(150, 320), ICE, .4, 20, 4); V.shake = 4; break;
        case "lamp": ring(e.x, e.y, 20, 210, .7, [1.4, .9, .4]); glow(e.x, e.y, 200, [1.3, .85, .36], .6); for (let i = 0; i < 12; i++) spark(e.x, e.y, i / 12 * TAU, 190, GOLD, .6, 20, 4); POP.push({ x: e.x, y: e.y, v: e.v, t: 0, s: 1.1, near: 1 }); break;
        case "wipe": ring(e.x, e.y, 14, 120, .4, [1.1, .8, .4]); break;
        case "dash": for (let i = 0; i < (e.big ? 10 : 5); i++) smoke(e.x + R(-10, 10), e.y + R(-10, 10), e.big ? 34 : 18, .5, [.4, .3, .45], { a: .4 }); break;
        case "quake": V.shake = 9; ring(e.x, e.y, 40, 300, .5, [.9, .6, .5]); for (let i = 0; i < 12; i++) smoke(e.x + R(-60, 60), e.y + R(-20, 20), 50, .9, [.35, .28, .38], { a: .55 }); dist(e.x, e.y, 12); break;
        case "laser": if (e.slash) { V.shake = Math.max(V.shake, 3); } else { V.shake = Math.max(V.shake, e.w > 30 ? 6 : 2.5); } if (e.k === 3) V.flash = Math.max(V.flash, .16); break;
        case "hurt": V.hurt = 1; V.shake = 13; boom(e.x, e.y, 20, true); ring(e.x, e.y, 20, 460, .5, [1.3, .3, .4]); break;
        case "down": boom(e.x, e.y, 40, true); for (let i = 0; i < 24; i++) spark(e.x, e.y, R(0, TAU), R(120, 460), GOLD, .9, 30, 5); break;
        case "flare": V.shake = 7; dist(e.x, e.y, 26); V.flash = .4; glow(e.x, e.y, 520, [1.5, 1, .45], .5); if (e.ship === "yoake") for (let i = 0; i < 40; i++) spark(e.x, e.y, i / 40 * TAU, R(500, 720), GOLD, .7, 46, 6); break;
        case "break": boom(e.x, e.y, 44, true); V.shake = 9; ring(e.x, e.y, 40, 560, .6, [1.2, .7, .5]); for (let i = 0; i < 6; i++) chip(e.x, e.y, 220, 2); break;
        case "bossdown": V.deadBoss = { x: e.x, y: e.y, t: 0, n: 0, type: e.type }; break;
        case "clear": V.waveSoon = 1.5; V.beaconGo = true; break;
        case "revive": ring(0, G.BOT + 120, 30, 420, .7, [1.4, .9, .4]); break;
        case "phase": if (e.i > 0) V.shake = 5; break;
      }
    };

    /* =========================================================
       敵の体を、部品から組み立てて動かす
       ========================================================= */
    const D = gfx.draw, both = (fn) => { fn(1); fn(-1); };
    const flapW = (m, name, x, y, z, t, hz, amp, base, s, fl, al) => both((k) => D(name, mul(m, mtx(k * x, y, z, 0, -k * (base + Math.sin(t * hz) * amp), 0, k * (s || 1), s || 1, 1)), 2, fl, 1, 0, al == null ? .8 : al));
    const flapS = (m, name, x, y, z, t, hz, amp, base, s, fl, gl, rz) => both((k) => D(name, mul(m, mtx(k * x, y, z, k * (rz || 0), -k * (base + Math.sin(t * hz) * amp), 0, k * (s || 1), s || 1, 1)), 0, fl, gl));
    const DR = {
      hamushi(e, m, f) { D("hamushi", m, 0, f); },
      kagerou(e, m, f) { D("kagerou", m, 0, f); flapW(m, "wingK", 2, -4, 2, e.t, 34, .55, .2, 1, f); flapW(m, "wingK", 2, 1, 1.4, e.t + .05, 34, .5, .1, .7, f); },
      hachi(e, m, f) { D("hachi", m, 0, f); flapW(m, "wingH", 2.6, -4, 4, e.t, 60, .5, .3, 1.05, f); },
      amembo(e, m, f) { D("amembo", m, 0, f); },
      hotaru(e, m, f) { D("hotaru", m, 0, f, 1.1 + Math.sin(e.t * 5) * .35); flapW(m, "wingH", 3, -2, 4, e.t, 50, .4, .4, 1, f); S(1, UV().glow, e.x, e.y + 12, 0, 96, 96, 0, 1, .6, .2, .55 + Math.sin(e.t * 5) * .15, 1); },
      tombo(e, m, f) { D("tombo", m, 0, f); flapW(m, "wingT", 3, -8, 4, e.t, 46, .22, .1, .95, f, .85); flapW(m, "wingT", 3, -2, 3.4, e.t + .06, 46, .22, .06, .85, f, .85); },
      mayu(e, m, f) { D("mayu", m, 0, f, .7 + (1 - e.hp / e.max) * 1.4 + Math.sin(e.t * 4) * .2); },
      dango(e, m, f) { D("dango", mul(m, mtx(0, 0, 0, 0, 0, Math.sin(e.a * .7) * .25)), 0, f); },
      ga(e, m, f) { D("ga", m, 0, f); flapS(m, "wingG", 4, -2, 2, e.t, 7, .34, .12, 1, f, 1); },
      kumo(e, m, f) { const t = e.t; both((k) => { for (let i = 0; i < 4; i++) D("legK", mul(m, mtx(k * 6, -10 + i * 5, 1, k * (-.75 + i * .5 + Math.sin(t * 3 + i * 1.7 + (k > 0 ? 0 : 2)) * .13), 0, 0, k, 1, 1)), 0, f); }); D("kumo", m, 0, f, e.a > 0 ? 1 + (e.a = Math.max(0, e.a - .02)) * 1.5 : 1); S(1, UV().bar, e.x, e.y + 400, 0, .9, 800, 0, .8, .85, 1, .5, 0); },
      mukade(e, m, f) { D(e.seg === 0 ? "mukadeH" : "mukade", m, 0, f); },
      kanabun(e, m, f) { e.oo = lerp(e.oo || 0, e.b, .1); D("kanabun", m, 0, f, .5 + e.oo * 1.3); both((k) => D("elytraN", mul(m, mtx(k * 1, -4, 4, k * e.oo * .5, k * e.oo * .75, 0, k, 1, 1)), 0, f, 1)); if (e.oo > .3) flapW(m, "wingM", 5, -2, 6, e.t, 50, .3, .2, 1.25, f, .7 * e.oo); },
      kamakiri(e, m, f) { D("kamakiri", m, 0, f); e.oo = lerp(e.oo || 0, e.a, .14); both((k) => D("scytheN", mul(m, mtx(k * 7, -10, 5, k * (.1 + Math.abs(e.oo) * .95 + Math.sin(e.t * 2.4 + k) * .06), 0, 0, k, 1, 1)), 0, f, 1 + Math.abs(e.oo) * 1.6)); flapW(m, "wingM", 4, 2, 6, e.t, 44, .25, .2, 1, f, .6); },
      part(e, m, f) { if (e.look === "eye") D("eyepod", m, 0, f, 1.1 + Math.sin(e.t * 5) * .3); else if (e.look === "gun") D("gunpod", m, 0, f, 1.1); else { const w = Math.sin(e.t * 9 - e.seg * .8) * .28; both((k) => D("legO", mul(m, mtx(k * 15, 0, 0, k * w, 0, 0, k, 1, 1)), 0, f)); D("omukadeS", m, 0, f, 1); } },
      b_tsukiga(e, m, f) { e.oo = lerp(e.oo || 0, e.b, .05); const fl = Math.sin(e.t * 2.7) * .22 + .1 - e.oo * .1; both((k) => D("wingL", mul(m, mtx(k * 7, -4, 2, 0, -k * fl, 0, k * 1.06, 1.06, 1)), 0, f, 1 + e.oo * 1.3)); D("tsukiga", m, 0, f, 1); S(1, UV().glow, e.x, e.y, 0, 330, 330, 0, .5, .85, .9, .22 + e.oo * .16, 1); },
      b_kabuto(e, m, f) { e.oo = lerp(e.oo || 0, e.b, .07); e.ch = lerp(e.ch || 0, e.a, .12); D("kabuto", m, 0, f, 1 + e.ch * 1.8); both((k) => D("elytraK", mul(m, mtx(k * 1.5, 0, 3, k * e.oo * .5, k * e.oo * .8, 0, k, 1, 1)), 0, f, 1)); if (e.oo > .2) flapW(m, "wingB", 8, 0, 10, e.t, 50, .3, .2, 1.1, f, .65 * e.oo); if (e.ch > .05) S(2, UV().glow, e.x, e.y - 78, 10, 110 * e.ch + R(0, 12), 110 * e.ch, 0, 1.1, .3, .7, e.ch, 1); },
      b_mukade(e, m, f) { D("omukadeH", mul(m, mtx(0, 0, 4, 0, Math.sin(e.t * 5) * .06)), 0, f, 1.2); },
      b_kama(e, m, f) { D("kama", m, 0, f, 1); e.ooL = lerp(e.ooL || 0, e.a > 0 ? 1 : 0, .16); e.ooR = lerp(e.ooR || 0, e.a < 0 ? 1 : 0, .16); both((k) => { const o = k > 0 ? e.ooL : e.ooR; D("scytheB", mul(m, mtx(k * 11, -14, 7, k * (.12 + o * 1.15 + Math.sin(e.t * 2 + k) * .07), 0, 0, k, 1, 1)), 0, f, 1 + o * 1.8); }); flapW(m, "wingB", 6, 4, 10, e.t, 40, .22, .2, 1.05, f, .7); },
      b_queen(e, m, f) { e.oo = lerp(e.oo || 0, e.b, .03); both((k) => { D("wingQ", mul(m, mtx(k * 12, -14, 9, k * (.1 + e.oo * .16), -k * (.16 + Math.sin(e.t * 14) * .13), 0, k * 1.1, 1.1, 1)), 2, f, 1, 0, .85); }); D("queen", m, 0, f, 1 + e.oo * .5); S(1, UV().glow, e.x, e.y, 0, 380, 380, 0, .75, .35, .9, .2 + e.oo * .14, 1); },
    };
    V.parts = DR;
    function foe(e) {
      const f = clamp(e.flash, 0, 1) * (e.boss ? .12 : e.r > 24 ? .34 : .62), sway = clamp((e.x - e.px) * 120 / 300, -.6, .6);
      let sc = 1; if (e.type === "part") sc = e.look === "seg" ? .98 : 1; const wob = Math.sin(e.t * 2 + e.wob) * .05;
      const m = mtx(e.x + (e.hitT > 0 && e.boss ? R(-.7, .7) : 0), e.y, e.look === "seg" ? -2 : e.part ? 9 : 0, e.ang, -sway + wob, .16, sc);
      (DR[e.type] || DR.hamushi)(e, m, f);
    }

    /* ---------- 自分の機体 ---------- */
    function player(G, P, dt) {
      if (G.state === "down" || G.state === "over") return; const id = G.ship.id, blink = P.inv > 0 && P.enter <= 0 && G.state === "play" && Math.sin(G.t * 34) > .25, s = YD.SHIP_SCALE;
      const m = mtx(P.x, P.y, 4, -P.bank * .12, P.bank * .72, clamp(P.vy / 1400, -.2, .2) - .06, s); D(id, m, 0, blink ? .5 : 0, 1.05 + (P.gauge >= 100 ? .5 + .4 * Math.sin(G.t * 9) : 0));
      // 噴射の光（上へ進むほど長い）
      eng += dt * 40; const L = 17 + clamp(P.vy / 34, -7, 14) + Math.sin(eng) * 2.4, nz = { yoake: [4.2, 16], kasasagi: [7.6, 11], hayabusa: [3, 17], fukurou: [8.6, 9] }[id];
      for (const k of [-1, 1]) { const x = P.x + k * nz[0] * s * Math.cos(P.bank * .72), y = P.y - (nz[1] + 3) * s; S(2, UV().spark, x, y - L * .5, 2, 6.4, L * 1.3, 0, 1.5, .78, .3, 1, 1); S(2, UV().spark, x, y - L * .28, 2, 3.2, L * .7, 0, 1.6, 1.4, 1, 1, 1); S(1, UV().glow, x, y - 4, 0, 30, 34, 0, 1, .5, .16, .7, 1); }
      if (Math.random() < dt * 26) pt({ uv: "glow", x: P.x + R(-5, 5), y: P.y - 20, vx: R(-8, 8), vy: -120, s: 6, s1: 1, c: AMB, a: .8, life: .35, add: 1 });
      if (muz > 0) { muz = Math.max(0, muz - dt * 16); S(2, UV().glow, P.x, P.y + 22, 6, 36 * muz + 8, 26 * muz + 6, 0, 1.3, .8, .36, .8 * muz, 1); }
      if (P.shield > 0) { S(2, UV().thin, P.x, P.y, 6, 74, 74, 0, .6, .9, 1.4, .9, 1); S(2, UV().ring, P.x, P.y, 6, 80, 80, 0, .3, .5, .9, .35 + .1 * Math.sin(G.t * 4), 1); }
      for (const c of P.chicks) { D("chick", mtx(c.x, c.y, 4, 0, clamp((P.x - c.x) * .01, -.5, .5), 0, .95), 0, 0); S(2, UV().spark, c.x, c.y - 12, 2, 3.4, 13, 0, 1.4, .7, .3, .9, 1); }
      if (G.mods.slow) { const r = [0, 90, 110, 150][G.mods.slow]; S(1, UV().thin, P.x, P.y, 0, r * 2, r * 2, G.t * .2, .5, .7, 1, .16, 1); }
      // 灯の明かりが、まわりをほのかに照らす
      S(1, UV().glow, P.x, P.y, 0, 210, 210, 0, 1, .62, .26, .16 + (P.gauge >= 100 ? .12 + .08 * Math.sin(G.t * 9) : 0), 1);
    }
    function core(G, P) { // 当たる場所のしるし（いちばん上に出す）
      if (G.state !== "play") return; const p = 1 + Math.sin(G.t * 8) * .08; S(3, UV().glow, P.x, P.y, 6, 30, 30, 0, 1, .55, .2, .85, 1); S(3, UV().disc, P.x, P.y, 6, 9.4 * p, 9.4 * p, 0, .85, .12, .06, 1, 0); S(3, UV().disc, P.x, P.y, 6, 5.8 * p, 5.8 * p, 0, 1, 1, .94, 1, 0);
    }

    /* ---------- 自分の弾・敵の弾・光線・落とし物 ---------- */
    function shots(G) { const u = UV(), al = V.thin ? .38 : G.P.plv > 3 ? .74 : .88, c = G.core >= 5 ? [1.35, .8, .42] : G.core >= 3 ? [1.35, .98, .58] : [1.25, 1.1, .85]; /* 強い弾ほど、敵の弾をかくさないように少しうすく。芯が育つと金色に */ for (const s of G.shots) { const a = s.ang - Math.PI / 2; if (s.k === 3) S(2, u.lance, s.x, s.y - 20, 0, 21, 82, a, ...c, al, .6); else if (s.k === 2) { S(2, u.plume, s.x, s.y, 0, 12, 27, a, 1.2, 1.1, 1, 1, 0); S(1, u.glow, s.x, s.y, 0, 34, 34, 0, 1, .55, .2, .5, 1); } else if (s.k === 5) S(2, u.spark, s.x, s.y, 0, 7, 24, a, 1.6, .9, .4, 1, 1); else { const w = s.k === 4 ? 7 : 11, h = s.k === 4 ? 32 : 54; S(2, u.shot, s.x - Math.cos(s.ang) * h * .3, s.y - Math.sin(s.ang) * h * .3, 0, w, h, a, ...c, al, .5); } } }
    function bullets(G) {
      const u = UV(), SZ = [[15.5, 15.5], [27, 27], [12.5, 32], [17, 24], [17.5, 17.5], [40, 40]], T = G.t, fz = G.freeze > 0 ? .55 : 1;
      const one = (b, near) => { const q = SZ[b.k], g = b.t < .1 ? .5 + b.t * 5 : 1 + Math.sin(T * 9 + b.x) * .04, r = b.k === 2 || b.k === 3 ? b.ang - Math.PI / 2 : 0; S(3, u["b" + b.k], b.x, b.y, 0, q[0] * g, q[1] * g, r, fz, fz === 1 ? 1 : .8, 1, 1, 0); };
      for (const b of G.bul) if (b.k === 1 || b.k === 5) one(b); for (const b of G.bul) if (b.k !== 1 && b.k !== 5) one(b); // 小さく速い弾ほど上に
    }
    function lasers(G) {
      const u = UV(); for (const l of G.lasers) {
        const L = l.len, c = Math.cos(l.ang), s = Math.sin(l.ang), cx = l.x + (l.both ? 0 : c * L / 2), cy = l.y + (l.both ? 0 : s * L / 2), h = l.both ? L * 2 : L, r = l.ang - Math.PI / 2, col = l.k === 3 ? [.62, .55, 1] : HOTP;
        if (l.t < l.warn) { const k = l.t / l.warn, bl = .5 + .5 * Math.sin(l.t * (18 + k * 30)); S(3, u.bar, cx, cy, 0, l.w * (l.dur ? 1 : 1), h, r, ...(l.k === 3 ? [.2, .1, .5] : col), l.k === 3 ? .3 + .3 * k : .09 + .1 * k, 0); if (l.k === 3 && k > .8) S(3, u.bar, cx, cy, 0, l.w, h, r, 1, .95, 1, (k - .8) * 3, 0); for (const q of [-1, 1]) S(3, u.bar, cx - s * q * l.w * .5, cy + c * q * l.w * .5, 0, 1.2, h, r, ...col, .4 + .4 * bl, 0); if (l.slash) S(3, u.bar, cx, cy, 0, 1.4, h, r, 1, .9, 1, .5 + .4 * bl, 0); }
        else { const q = clamp((l.t - l.warn) / .06, 0, 1), o = clamp((l.warn + l.dur + .2 - l.t) / .2, 0, 1) * (l.dur ? 1 : 0), j = 1 + Math.sin(G.t * 70) * .07; if (o <= 0) continue; S(2, u.beam, cx, cy, 0, l.w * 4.4 * q * j * o, h, r, col[0] * 1.2, col[1] * .8, col[2], .9 * o, 1); S(3, u.beam, cx, cy, 0, l.w * 1.9 * q * j * o, h, r, ...col, o, 0); S(3, u.beam, cx, cy, 0, l.w * 1.15 * q * o, h, r, 1, .94, 1, o, 0);
          if (l.k === 3) for (let i = 0; i < 3; i++) BOLT.push({ x0: l.x + R(-6, 6), y0: G.TOP, x1: l.x + R(-8, 8), y1: G.BOT, t: .1, w: 1.4 }); if (!l.both && l.w > 30) S(2, u.glow, l.x, l.y, 0, l.w * 4, l.w * 4, 0, 1.2, .4, .8, o, 1); }
      }
    }
    function items(G) {
      const u = UV(), t = G.t; for (const i of G.items) {
        if (i.k === "shard") { const s = i.v >= 10 ? 1.7 : i.v >= 5 ? 1.3 : .92, w = Math.abs(Math.cos(i.t * 5 + i.x)) * .55 + .45; S(1, u.glow, i.x, i.y, 0, 30 * s, 30 * s, 0, 1, .6, .2, .5, 1); S(2, u.shard, i.x, i.y, 0, 9.4 * s * w, 12.6 * s, 0, 1.15, 1.05, .9, 1, 0); }
        else if (i.k === "feather" || i.k === "heart") { const b = 1 + Math.sin(t * 6) * .07; S(1, u.glow, i.x, i.y, 0, 100, 100, 0, 1, i.k === "heart" ? .25 : .55, .2, .75, 1); S(2, u.thin, i.x, i.y, 0, 44 * b, 44 * b, 0, 1.3, .8, .4, .8, 1); S(2, u[i.k === "heart" ? "heartI" : "feather"], i.x, i.y, 0, i.k === "heart" ? 28 * b : 25 * b, i.k === "heart" ? 28 * b : 33 * b, Math.sin(t * 2.4) * .2, 1.08, 1.08, 1.08, 1, 0); }
        else if (i.k === "lantern") { D("lantern", mtx(i.x, i.y, 6, Math.sin(t * 1.6) * .1, Math.sin(t * 1.3) * .2, -.95, 1.15), 0, 0, 1 + i.prog * .8); S(1, u.glow, i.x, i.y, 0, 130, 130, 0, 1, .66, .28, .6 + .1 * Math.sin(t * 7), 1); S(2, u.thin, i.x, i.y, 0, 116, 116, t * .4, 1, .75, .4, .28, 1); const n = 20; for (let k = 0; k < n; k++) if (k / n < i.prog) { const a = Math.PI / 2 - k / n * TAU; S(2, u.disc, i.x + Math.cos(a) * 27, i.y + Math.sin(a) * 27, 0, 5, 5, 0, 1.5, 1, .45, 1, 0); } }
        else if (i.k === "capsule") { const n = G.supply && G.supply.near === i.idx, s = n ? 1.16 : 1; S(1, u.glow, i.x, i.y, 0, 130 * s, 130 * s, 0, 1, .62, .24, n ? .9 : .5, 1); S(2, u.disc, i.x, i.y, -4, 39 * s, 39 * s, 0, .10, .13, .19, .94, 0); D("capsule", mtx(i.x, i.y, 3, i.t * (n ? 1.6 : .6), 0, 0, s), 0, n ? .12 : 0); S(2, u["i_" + i.mod], i.x, i.y, 0, 24 * s, 24 * s, 0, 1.25, .92, .5, 1, 0); }
      }
    }
    function flares(G, P) {
      const u = UV(), w = G.wave1; if (w) { const a = clamp(1 - w.r / 900, 0, 1); S(2, u.ring, w.x, w.y, 0, w.r * 2.1, w.r * 2.1, 0, 1.5, .95, .4, a, 1); S(2, u.thin, w.x, w.y, 0, w.r * 2, w.r * 2, 0, 1.6, 1.3, .9, a, 1); S(1, u.glow, w.x, w.y, 0, w.r * 2.6, w.r * 2.6, 0, 1, .55, .2, a * .55, 1); rings[0] = [w.x, w.y, w.r, 20 * a]; }
      if (G.beam > 0) { const o = clamp(G.beam / .25, 0, 1), q = clamp((1.7 - G.beam) / .1, 0, 1), y = P.y + 400, j = 1 + Math.sin(G.t * 60) * .05; S(2, u.beam, P.x, y + 10, 0, 190 * q * o * j, 800, 0, 1.4, .75, .24, .9, 1); S(2, u.beam, P.x, y + 10, 0, 100 * q * o, 800, 0, 1.5, 1.35, .95, 1, 1); S(2, u.glow, P.x, P.y + 14, 0, 190, 150, 0, 1.5, 1, .45, o, 1); V.shake = Math.max(V.shake, 3); if (Math.random() < .7) spark(P.x + R(-40, 40), P.y + R(0, 200), Math.PI / 2, 600, GOLD, .3, 40, 4); }
      if (G.bridge > 0) { const o = clamp(G.bridge / .4, 0, 1); for (let i = 0; i < 17; i++) { const k = i / 16 - .5, x = P.x + k * 300, y = P.y + 62 - k * k * 50 + Math.sin(G.t * 5 + i) * 2; S(2, u.star, x, y, 0, 26, 26, G.t + i, 1.1, .95, .6, o, 1); S(2, u.glow, x, y, 0, 44, 30, 0, 1, .7, .3, .7 * o, 1); } S(2, u.thin, P.x, P.y, 0, 128, 128, 0, 1.3, .95, .5, .8 * o, 1); }
      if (G.freeze > 0) V.desat = lerp(V.desat, .75, .15); else V.desat = lerp(V.desat, 0, .1);
    }
    function particles(dt) {
      const u = UV(); let j = 0; for (let i = 0; i < PT.length; i++) {
        const p = PT[i]; if (p.del > 0) { p.del -= dt; PT[j++] = p; continue; } p.t += dt; const k = p.t / p.life; if (k >= 1) continue; PT[j++] = p; if (p.dr) { const d = Math.exp(-p.dr * dt); p.vx *= d; p.vy *= d; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt;
        const e = p.ease ? 1 - (1 - k) * (1 - k) : k, s = p.s1 == null ? p.s : lerp(p.s, p.s1, e), a = p.a * (p.er ? 1 - k * k : p.fire ? 1 : 1 - k), r = p.dir ? Math.atan2(p.vy, p.vx) - Math.PI / 2 : p.rot || 0;
        if (p.fire) { const c = k < .22 ? [1.9, 1.55, .95] : k < .5 ? [1.7, .74, .2] : [.95, .24, .1], o = .08 + k * .78; S(2, u[p.uv], p.x, p.y, 0, s, s, r, c[0], c[1], c[2], 1, k < .55 ? .75 : .3, o); }
        else S(p.er ? 1 : 2, u[p.uv], p.x, p.y, p.z || 0, s, p.h ? p.h * (1 - k * .4) : s, r, p.c[0], p.c[1], p.c[2], a, p.add, p.er ? .1 + k * .7 : 0);
      } PT.length = j;
      j = 0; for (const b of BOLT) { b.t += dt; if (b.t > .16) continue; BOLT[j++] = b; const o = 1 - b.t / .16, n = Math.max(3, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 22 | 0); let px = b.x0, py = b.y0; for (let i = 1; i <= n; i++) { const k = i / n, q = i === n ? 0 : 9 * (b.w || 1), x = lerp(b.x0, b.x1, k) + R(-q, q), y = lerp(b.y0, b.y1, k) + R(-q, q), l = Math.hypot(x - px, y - py), a = Math.atan2(y - py, x - px) - Math.PI / 2; S(2, u.beam, (x + px) / 2, (y + py) / 2, 0, 9 * o * (b.w || 1), l + 3, a, .8, 1, 1.7, o, 1); px = x; py = y; } } BOLT.length = j;
      j = 0; for (const c of CHIP) { c.t += dt; c.vz -= 260 * dt; c.x += c.vx * dt; c.y += (c.vy - V.sp * .5) * dt; c.z += c.vz * dt; if (c.z < -170 || c.t > 2.4) continue; CHIP[j++] = c; D("chip", mtx(c.x, c.y, c.z, c.r[0] + c.w[0] * c.t, c.r[1] + c.w[1] * c.t, c.r[2] + c.w[2] * c.t, c.s), 0, 0); } CHIP.length = j;
      j = 0; for (const p of POP) { p.t += dt; if (p.t > .75) continue; POP[j++] = p; num(p.x, p.y + 14 + p.t * 26, p.near === true ? "近" + p.v : p.v, 12 * p.s * (p.t < .08 ? .6 + p.t * 5 : 1), p.near ? [1, .78, .32] : [1, .97, .9], clamp((.75 - p.t) * 4, 0, 1)); } POP.length = j;
    }
    function num(x, y, v, s, c, a) { const t = String(v), u = UV(), w = s * .6; let q = x - (t.length - 1) * w / 2; for (const ch of t) { S(3, u["n" + ch], q, y, 0, s * .68, s, 0, c[0], c[1], c[2], a, 0); q += w; } }

    /* ---------- 地上のもの ---------- */
    function world(dt, H, litY) {
      const W = V.world, u = UV(); W.visible(V.scroll, H, (p) => { const y = p.y - V.scroll; D(p.n, mtx(p.x, y, p.z, p.rz, 0, 0, p.s), 1, 0, 1, p.w);
        if (p.n === "light") { const l = Math.max(clamp((litY + 40 - y) / 110, 0, 1), V.dawn * .4); if (l > .01) { S(0, u.glow, p.x, y, W.env.gz + 1, 230, 200, 0, 1, .56, .2, .55 * l, 1); S(0, u.glow, p.x, y + 2, p.z + 30, 46, 46, 0, 1.4, .85, .4, l, 1); if (W.env.kind === "city") S(0, u.spark, p.x, y - 34, W.env.gz + 1, 15, 66, 0, 1, .6, .25, .55 * l, 1); } } });
      if (V.beacon) { const b = V.beacon, y = b.y - V.scroll; D("beacon", mtx(b.x, y, -168, 0, 0, 0, 1.15), 1, 0, 1, 0); if (V.waveOn) { S(2, u.glow, b.x, y + 60, 0, 520, 520, 0, 1.4, .95, .5, .8, 1); for (let i = 0; i < 3; i++) S(2, u.beam, b.x, y + 60, 0, 60, 1500, V.time * .5 + i * 1.05, 1, .75, .4, .22, 1); } }
    }

    /* =========================================================
       1こまをかく。G=null なら、メニューの背景
       ========================================================= */
    V.frame = (G, dt, o) => {
      o = o || {}; const H = o.H || (G && G.H) || 720, P = G && G.P, sdt = G ? dt * (G.stop > 0 ? .1 : G.scale) : dt; V.time += dt; if (!V.world) return;
      let want = o.speed != null ? o.speed : 74; if (G) want = G.boss ? 26 : G.state === "clear" ? (V.waveOn ? 34 : 190) : 74 + (G.t < 2.4 ? 320 * (1 - G.t / 2.4) : 0); V.sp = lerp(V.sp, want, Math.min(1, dt * 2)); V.scroll += V.sp * sdt;
      V.shake *= Math.exp(-dt * 8); V.hurt *= Math.exp(-dt * 3); V.flash *= Math.exp(-dt * 6); const shk = V.shakeOn ? V.shake : 0; for (const r of rings) if (r[3] > .1) { r[2] += dt * 620; r[3] *= Math.exp(-dt * 4.4); } else r[3] = 0;
      if (V.world.env.storm && Math.random() < dt * .16) V.flash = Math.max(V.flash, G ? R(.10, .24) : R(.4, .8)); // 戦いの間は、ひかえめな稲光
      ex = lerp(ex, P ? clamp(P.x, -170, 170) * .55 : o.ex || 0, Math.min(1, dt * 5)); ey = lerp(ey, P ? -250 + clamp(P.y, -400, 320) * .14 /* 面の終わりに機体が飛び去っても、目は追わない */ : o.ey || -250, Math.min(1, dt * 4));
      const litY = P ? P.y + 10 : o.litY == null ? 40 : o.litY;
      // 面の終わり：灯台がともり、夜明けの輪が広がる
      if (V.beaconGo) { V.beaconGo = false; V.beacon = { x: 0, y: V.scroll + H * .5 + 190 }; }
      if (V.waveSoon > 0 && V.beacon) { if (V.beacon.y - V.scroll < H * .16) { V.waveSoon -= dt; if (V.waveSoon < 1 && !V.waveOn) { V.waveOn = true; V.onDawn && V.onDawn(); } } }
      if (V.waveOn) { V.wave[0] = V.beacon.x; V.wave[1] = V.beacon.y - V.scroll + 60; V.wave[2] = Math.min(2200, V.wave[2] + dt * 520); if (V.wave[2] < 900 && V.shakeOn) rings[1] = [V.wave[0], V.wave[1], V.wave[2], 10]; }
      if (V.deadBoss) { const b = V.deadBoss; b.t += dt; if (b.t > b.n * .09 && b.n < 16) { b.n++; boom(b.x + R(-60, 60), b.y + R(-46, 46), R(18, 40), b.n % 4 === 0); V.shake = 8; } if (b.n >= 16 && !b.end) { b.end = 1; boom(b.x, b.y, 95, true); V.shake = 16; V.flash = 1.4; ring(b.x, b.y, 50, 900, .9, [1.5, 1, .6]); for (let i = 0; i < 46; i++) spark(b.x, b.y, i / 46 * TAU, R(200, 620), i % 2 ? GOLD : [1.2, .5, 1], R(.6, 1.2), 44, 6); } if (b.t < 1.5) foe({ type: b.type, x: b.x + R(-2, 2), y: b.y - b.t * 12, px: b.x, py: 0, t: V.time, a: 0, b: 1, ang: b.t * .12, flash: .5 + .5 * Math.sin(b.t * 40), wob: 0, boss: true, hitT: 1, oo: 1 }); if (b.t > 3) V.deadBoss = null; }
      world(sdt, H, litY);
      if (G) { for (const e of G.foes) if (!e.dead && e.y < H / 2 + 120) foe(e); items(G); shots(G); flares(G, P); player(G, P, sdt); lasers(G); particles(G.stop > 0 ? dt * .25 : dt * Math.max(.4, G.scale)); bullets(G); core(G, P); }
      else { if (o.draw) o.draw(D, S, UV()); particles(dt); V.desat = lerp(V.desat, 0, .1); }
      gfx.render({ H, ex, ey, sx: R(-shk, shk), sy: R(-shk, shk), env: V.world.env, wave: V.wave, dawn: o.dawn != null ? o.dawn : V.dawn, time: V.time, flash: V.flash * (V.reduce ? .12 : 1), litY, scroll: V.scroll, shipX: P ? P.x : 0, shipY: P ? P.y : 0, rings, hurt: V.hurt * (V.reduce ? .5 : 1), fade: V.fade, dark: V.dark + (o.dark || 0), desat: V.desat });
    };
    V.fx = { boom, glow, spark, ring }; return V;
  };
})(globalThis.YD = globalThis.YD || {});
