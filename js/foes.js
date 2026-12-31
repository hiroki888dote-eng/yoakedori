/* =========================================================
   foes.js … 敵の動きかた・撃ちかた（親玉5体をふくむ）
   ---------------------------------------------------------
   敵1体につき1つの「台本」（function*）がある。
   yield 1.5 と書けば1.5秒待つ。上から順番に読めば、動きがわかる。
   ========================================================= */
"use strict";
(function (YD) {
  const TAU = Math.PI * 2, DOWN = -Math.PI / 2, { clamp, lerp } = YD;
  YD.FOES.part = { name: "部品", hp: 100, r: 16, pt: 1500, sh: 10 };

  // 進む向きへ体を向ける（kは向きを変える速さ）
  const face = (e, dt, k) => {
    const vx = e.x - e.px, vy = e.y - e.py; if (Math.abs(vx) + Math.abs(vy) < .01) return;
    let d = Math.atan2(vy, vx) - DOWN - e.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); e.ang += d * Math.min(1, dt * (k || 8));
  };
  // 自分の機体の方へ体を向ける
  const look = (G, e, dt, k, lim) => { let d = clamp(G.aim(e.x, e.y) - DOWN, -(lim || 3), lim || 3) - e.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); e.ang += d * Math.min(1, dt * (k || 4)); };

  const AI = YD.AI = {
    /* ---------- 小さな敵 ---------- */
    // ハムシ・カゲロウ：決められた道（arg.path）か、まっすぐの速さ（arg.vx, vy）で進む
    *hamushi(G, e, a) {
      if (a.path) { const x0 = e.x, y0 = e.y; e.mv = (s, dt) => { const p = a.path(s.t); s.x = p[0] + (a.ox || 0); s.y = p[1] + (a.oy || 0); face(s, dt, 10); }; }
      else { e.vx = a.vx || 0; e.vy = a.vy || -130; const x0 = e.x; e.mv = (s, dt) => { if (a.sway) s.x = x0 + Math.sin(s.t * 2.2 + (a.ph || 0)) * a.sway; face(s, dt); }; }
      if (a.fire) { yield a.fire + G.rng() * .5; G.fan(e, G.n(1), .22, 125, 0); if (G.tough) { yield .5; G.fan(e, 1, 0, 150, 0); } }
    },
    *kagerou(G, e, a) {
      if (a.path) e.mv = (s, dt) => { const p = a.path(s.t); s.x = p[0] + (a.ox || 0); s.y = p[1] + (a.oy || 0); face(s, dt, 10); };
      else { e.vx = a.vx || 0; e.vy = a.vy || -170; e.mv = (s, dt) => { s.vx += (a.ax || 0) * dt; face(s, dt); }; }
      yield a.fire || 1; G.fan(e, G.n(2), .25, 140, 2);
    },
    // ハチ：止まる → 桃色の線で予告 → 突進
    *hachi(G, e, a) {
      yield* G.go(e, a.x == null ? e.x : a.x, G.TOP - (a.d || 120), .8, "out");
      let on = true; e.mv = (s, dt) => { if (on) look(G, s, dt, 7); };
      yield G.w(.35); on = false; const an = G.aim(e.x, e.y); e.ang = an - DOWN;
      G.laser({ e, ang: an, w: 28, warn: .62, dur: 0, k: 1 });
      yield .62; e.vx = Math.cos(an) * 520; e.vy = Math.sin(an) * 520; G.emit("dash", { x: e.x, y: e.y });
      if (G.tough) for (let i = 0; i < 6; i++) { yield .09; G.fire(e.x, e.y, an + Math.PI / 2, 30, 0, { acc: 60, max: 110 }); }
    },
    // アメンボ：横へ跳ねては、下へ針を落とす
    *amembo(G, e, a) {
      let s = a.side || 1, y = e.y;
      yield* G.go(e, e.x, G.TOP - 60, .5, "out");
      for (let i = 0; i < 7; i++) {
        y = e.y - 44; yield* G.go(e, clamp(e.x + s * 92, -150, 150), y, .5, "out"); e.a = 1;
        G.fan(e, G.n(2), .3, 150, 2, null, DOWN); yield G.w(.45); if (Math.abs(e.x) > 140) s = -s; else if (i % 2) s = -s;
      }
      e.vy = -200;
    },
    // ホタル：よいものを運ぶ。ゆっくり横切る
    *hotaru(G, e, a) {
      e.drop = a.drop || "feather"; const y0 = G.TOP - (a.d || 130), s = a.side || 1; e.x = -s * 205; e.y = y0; e.vx = s * 44;
      e.mv = (q) => { q.y = y0 + Math.sin(q.t * 2) * 16; };
      while (true) { yield G.w(1.7); G.ring(e, G.n(7), 90, 0, G.rng() * 6); }
    },
    // トンボ：止まって針の3連射、また移る
    *tombo(G, e, a) {
      const s = a.side || 1; yield* G.go(e, a.x == null ? e.x : a.x, G.TOP - (a.d || 130), .9, "out");
      e.mv = (q, dt) => look(G, q, dt, 5, .9);
      for (let i = 0; i < (a.n || 4); i++) {
        for (let j = 0; j < 3; j++) { G.fan(e, G.n(1), .3, 190, 2); yield .11; }
        yield G.w(.55); yield* G.go(e, clamp(e.x + (i % 2 ? -1 : 1) * s * 70, -150, 150), e.y - 8 + G.rng() * 20, .6);
      }
      e.mv = (q, dt) => face(q, dt); e.vy = 60; e.vx = s * 260;
    },
    // マユ：ゆっくり落ちる。割れるとハムシがとび出す
    *mayu(G, e, a) {
      e.vy = -(a.v || 52); e.mv = (q) => { q.ang = Math.sin(q.t * 1.6) * .25; };
      e.onDie = () => { for (let i = 0; i < 4; i++) { const k = (i - 1.5); G.spawn("hamushi", e.x + k * 12, e.y, { count: false, ai: function* (g, h) { h.vx = k * 70; h.vy = 90; h.mv = (q, dt) => { q.vy = Math.max(-190, q.vy - 330 * dt); q.vx *= 1 - dt * .8; face(q, dt); }; yield 9; } }); } };
      yield 99;
    },
    // ダンゴムシ：かたい体でジグザグに転がる
    *dango(G, e, a) {
      const s = a.side || 1; e.vx = s * 70; e.vy = -62; e.mv = (q, dt) => { if (q.x > 150) q.vx = -Math.abs(q.vx); if (q.x < -150) q.vx = Math.abs(q.vx); q.a += dt * 4; q.ang = clamp(q.vx / 200, -.4, .4); };
      while (true) { yield G.w(1.35); G.fan(e, G.nOdd(3), .7, 115, 0); }
    },
    // ヒトリガ：羽を広げ、扇の形に撃つ
    *ga(G, e, a) {
      yield* G.go(e, a.x == null ? e.x : a.x, G.TOP - (a.d || 120), 1.1, "out");
      const x0 = e.x; let t = 0; e.mv = (q, dt) => { t += dt; q.x = x0 + Math.sin(t * .9) * 26; };
      for (let i = 0; i < (a.n || 4); i++) { yield G.w(.5); G.fan(e, G.nOdd(5), 1.05, 120, 3); yield .16; G.fan(e, G.n(4), .8, 105, 3); yield G.w(1.15); }
      e.vy = 0; e.mv = null; e.vy = -40; e.vx = x0 > 0 ? 90 : -90; yield .3; e.vy = 160;
    },
    // クモ：糸で下りてきて、輪をまく
    *kumo(G, e, a) {
      e.c = 1; yield* G.go(e, e.x, G.TOP - (a.d || 170), 1.2, "out");
      for (let i = 0; i < (a.n || 5); i++) { yield G.w(.75); e.a = 1; G.ring(e, G.n(12), 100, 4, i * .26); yield G.w(.65); }
      yield* G.go(e, e.x, G.TOP + 90, 1.4, "in"); e.dead = true; e.gone = true;
    },
    *mukade(G, e, a) { // 節の1つ。道の上を、少しずつおくれて進む
      e.mv = (q, dt) => { const p = a.path(q.t - a.lag); q.x = p[0]; q.y = p[1]; face(q, dt, 14); };
      yield 1.4 + a.lag + a.i * .13; if (a.i % 3 === 0) G.fan(e, G.n(1), .3, 130, 0);
      yield G.w(1.6); if (a.i % 3 === 1) G.fan(e, G.n(1), .3, 130, 0);
    },
    // カナブン：羽を開いている間だけ撃つ、中くらいのボス
    *kanabun(G, e, a) {
      yield* G.go(e, a.x == null ? e.x : a.x, G.TOP - (a.d || 135), 1.3, "out");
      for (let i = 0; i < (a.n || 5); i++) {
        e.b = 1; yield G.w(.45);
        if (i % 2 === 0) for (let j = 0; j < 4; j++) { G.fan(e, G.nOdd(5), 1.5, 105 + j * 16, 0, null, DOWN + Math.sin(j) * .1); yield .13; }
        else { const an = G.aim(e.x, e.y); for (let j = 0; j < G.n(6); j++) { G.fan(e, 2, .24, 150 + j * 6, 1, null, an); yield .1; } }
        yield G.w(.4); e.b = 0; yield* G.go(e, clamp(G.P.x * .6 + G.rng.range(-50, 50), -120, 120), e.y + G.rng.range(-12, 12), G.w(1.1));
      }
      e.b = 0; e.vy = 110;
    },
    // オオカマ：鎌を上げたら、切りつけの合図
    *kamakiri(G, e, a) {
      yield* G.go(e, 0, G.TOP - 140, 1.3, "out"); e.big = true; let i = 0;
      while (e.t < (a.life || 40)) {
        const s = i++ % 2 ? 1 : -1; e.a = 1; yield* cut(G, e, G.P.x, G.P.y, DOWN + s * .55, 70); e.a = 0;
        yield G.w(.35); G.fan(e, G.nOdd(5), .9, 140, 2); yield G.w(.4);
        yield* G.go(e, -s * 85, G.TOP - G.rng.range(110, 170), G.w(.75));
        e.a = 1; yield* cut(G, e, G.P.x, G.P.y, s * .25, 70); e.a = 0; yield G.w(.3);
        G.ring(e, G.n(14), 95, 3, G.rng() * 6, { b: { tv: s * .25 } }); yield G.w(.6);
      }
      e.vy = 200;
    },
  };

  /* ---------- 切りつけ：線の予告 → 斬撃 → 切り口が弾に変わる ---------- */
  function* cut(G, e, x, y, ang, spd, warn) {
    G.laser({ x, y, ang, both: true, w: 15, warn: warn || G.w(.72), dur: .13, slash: 1, k: 2 }); yield (warn || G.w(.72)) + .1;
    const st = 46 / Math.sqrt(G.D.den), c = Math.cos(ang), s = Math.sin(ang);
    for (let d = -420; d <= 420; d += st) { const bx = x + c * d, by = y + s * d; if (Math.abs(bx) < 185 && by < G.TOP && by > G.BOT + 40 && Math.hypot(bx - G.P.x, by - G.P.y) > 34) { const q = Math.round(d / st) % 2 ? 1 : -1; G.fire(bx, by, ang + q * Math.PI / 2, 4, 3, { wait: .55, go: (b) => { b.s = 20 * G.D.spd; b.acc = 90; b.max = spd * G.D.spd; } }); } }
  }

  /* =========================================================
     親玉のしくみ：いくつかの「段階」を順番にたおす
     ========================================================= */
  function* bossRun(G, e, phases) {
    G.boss = e; e.phase = 0; e.phases = phases.length; e.safe = true; e.hp = e.max = 1; e.big = true;
    G.emit("boss", { type: e.type });
    yield* G.go(e, 0, G.TOP - (e.home || 150), 2.2, "out"); yield .5;
    e.onZero = (q) => { if (q.phase < phases.length - 1) { q.hp = 1; q.safe = true; q.done = true; return true; } bossDown(G, q); return false; };
    for (let i = 0; i < phases.length; i++) {
      e.phase = i; e.done = false; e.safe = false; e.soft = 1; e.co.length = 1; e.max = e.hp = phases[i].hp * G.D.hp * (G.bossHp || 1);
      e.phT = 0; G.emit("phase", { i, n: phases.length });
      G.think(e, phases[i].ai(G, e));
      G.think(e, (function* () { yield 38; while (true) { e.soft = Math.min(3, e.soft + .1); yield 1; } })());
      yield () => e.done;
      // 段階が終わった：弾を消して、ひと息
      e.co.length = 1; e.tw = null; e.mv = null; e.vx = e.vy = 0; e.a = e.b = e.c = 0; for (const l of G.lasers) if (l.t < l.warn + l.dur) l.t = l.warn + l.dur; G.clearBullets(e.x, e.y, 2000, 2);
      for (const f of G.foes) if (f.parent === e && !f.keep) { f.sh = 4; G.killFoe(f); }
      G.emit("break", { x: e.x, y: e.y }); G.stop = .12; G.dropShards(20, e.x, e.y, 60); if (i % 2 === 0 || G.P.hp < G.P.max) G.dropItem(G.P.hp < G.P.max && i % 2 === 1 ? "heart" : "feather", e.x, e.y, { vx: 0, vy: 60 });
      yield* G.go(e, 0, G.TOP - (e.home || 150), 1.2);
      if (i < phases.length - 1 && !(G.supply && G.supply.taken < 0)) { G.offer("boss"); const t = G.t; yield () => G.supply.taken >= 0 || G.t - t > 5; } /* 段階の合間に、部品を1つえらべる */ yield .4;
    }
  }
  function bossDown(G, e) {
    G.clearBullets(e.x, e.y, 2000, 1); G.lasers.length = 0; G.allPull = 6; G.bigSlow = 1.6; G.bossDead = true;
    for (const f of G.foes) if (f !== e && !f.dead) { f.sh = 2; f.onDie = null; f.noChain = true; G.killFoe(f); }
    G.emit("bossdown", { x: e.x, y: e.y, type: e.type });
  }
  const part = (G, e, ox, oy, hp, o) => G.spawn("part", e.x + ox, e.y + oy, Object.assign({ parent: e, ox, oy, part: true, hp, count: false }, o));
  const sway = function* (G, e, w, d, T) { let s = 1; while (true) { yield* G.go(e, s * w, G.TOP - d + G.rng.range(-14, 14), T); s = -s; } };

  /* ---------- 1. ツキガ（月をまとう蛾） ---------- */
  AI.b_tsukiga = function* (G, e) {
    yield* bossRun(G, e, [
      { hp: 1500, *ai(G, e) { // 羽の目玉2つが、鱗粉をまく
        for (const s of [-1, 1]) part(G, e, s * 62, 2, 330, { r: 20, look: "eye", side: s, ai: function* (G, q) { yield 1 + (s > 0 ? .5 : 0); while (true) { for (let i = 0; i < 3; i++) { G.fan(q, G.n(2), .7, 92, 3, { b: { fn: (b) => { b.ang += Math.cos(b.t * 2.4) * .012; } } }, DOWN + s * .15); yield .16; } yield G.w(.95); } } });
        G.think(e, sway(G, e, 46, 150, 2.4));
        while (true) { yield G.w(1.5); G.fan(e, G.nOdd(3), .55, 135, 0); }
      } },
      { hp: 1500, *ai(G, e) { // 切れ目のある輪。切れ目をくぐる
        G.think(e, sway(G, e, 30, 150, 2)); let k = 0;
        while (true) {
          yield G.w(1.25); if (!G.mayFire(e)) continue; const n = Math.round(26 * Math.sqrt(G.D.den)), gap = G.aim(e.x, e.y) + (k++ % 2 ? .34 : -.34);
          for (let i = 0; i < n; i++) { const a = i / n * TAU; let d = a - gap; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > .3) G.fire(e.x, e.y, a, 108, 0); }
          G.emit("efire", { x: e.x, y: e.y, k: 0, big: 1 }); if (k % 3 === 0) { yield .4; for (let j = 0; j < 3; j++) { G.fan(e, G.n(1), .3, 200, 2); yield .1; } }
        }
      } },
      { hp: 1900, *ai(G, e) { // 花びらの渦
        yield* G.go(e, 0, G.TOP - 170, 1); e.b = 1; let a = 0, dir = 1, c = 0; const n = 4;
        while (true) { for (let i = 0; i < n; i++) G.fire(e.x, e.y, a + i / n * TAU, 104, 3); if (c % 4 === 0) G.emit("efire", { x: e.x, y: e.y, k: 3 }); a += .155 * dir; if (++c % 34 === 0) { dir = -dir; G.fan(e, G.nOdd(5), .8, 150, 1); yield .5; } yield .115 / Math.sqrt(G.D.den); }
      } },
    ]);
  };

  /* ---------- 2. カブト（砂を割る角） ---------- */
  AI.b_kabuto = function* (G, e) {
    yield* bossRun(G, e, [
      { hp: 1900, *ai(G, e) { // 角の大砲。真下にしか撃てない
        for (const s of [-1, 1]) part(G, e, s * 50, 16, 400, { r: 19, look: "gun", side: s, ai: function* (G, q) { yield 1.5 + (s > 0 ? .8 : 0); while (true) { G.fan(q, G.n(1), .4, 120, 1); yield G.w(1.6); } } });
        while (true) {
          yield* G.go(e, clamp(G.P.x, -120, 120), G.TOP - 150, G.w(1)); e.a = 1;
          G.laser({ e, oy: -46, w: 46, warn: G.w(.85), dur: .8, k: 0 }); yield G.w(.85);
          for (let i = 0; i < 5; i++) { for (const s of [-1, 1]) G.fan(e, G.n(3), .5, 120 + i * 8, 0, null, DOWN + s * (.62 + i * .07)); yield .16; }
          e.a = 0; yield G.w(.5);
        }
      } },
      { hp: 1800, *ai(G, e) { // 予告した道を、突進してくる
        while (true) {
          for (const x of G.rng.pick([[-105, 105, 0], [105, -105, 0], [0, 105, -105]])) {
            yield* G.go(e, x, G.TOP - 120, G.w(.7)); G.laser({ x, y: e.y, w: 92, warn: G.w(.75) + .4, dur: 0, k: 1 }); /* 突進の間も、道を見せておく */ e.a = 1; yield G.w(.75);
            const y0 = e.y, y1 = G.BOT + 100; G.emit("dash", { x, y: e.y, big: 1 }); e.tw = { x0: x, y0, x1: x, y1, t: 0, dur: .55, ease: "in" };
            const m = Math.round(7 * Math.sqrt(G.D.den)); for (let i = 0; i < m; i++) { yield .55 / m; for (const s of [-1, 1]) G.fire(e.x + s * 26, e.y, s > 0 ? 0 : Math.PI, 3, 0, { wait: .5 + i * .05, go: (b) => { b.s = 10; b.acc = 80 * G.D.spd; b.max = 85 * G.D.spd; } }); }
            G.emit("quake", { x: e.x, y: G.BOT + 20 }); e.a = 0; e.tw = null; e.x = x * .5; e.y = G.TOP + 130; /* 上から入り直す（下から戻ると機体にぶつかるため） */ yield* G.go(e, x * .5, G.TOP - 130, G.w(1.2)); G.fan(e, G.nOdd(5), 1, 135, 2);
          }
        }
      } },
      { hp: 2200, *ai(G, e) { // 羽を開き、光線で左右からせばめる
        yield* G.go(e, 0, G.TOP - 140, .8); e.b = 1;
        while (true) {
          for (const s of [-1, 1]) G.laser({ e, ox: s * 34, oy: -6, ang: DOWN + s * 1.05, w: 15, warn: 1, dur: 3.4, sweep: -s * .235, k: 0 });
          yield 1; for (let i = 0; i < 8; i++) { G.fan(e, G.nOdd(3), .32, 118, i % 2 ? 1 : 0); yield G.w(.42); }
          yield G.w(.5); for (let i = 0; i < 4; i++) { G.ring(e, G.n(20), 95 + i * 14, 4, i * .16); yield .25; } yield G.w(1);
        }
      } },
    ]);
  };

  /* ---------- 3. オオムカデ（雷雲を泳ぐ百の足） ---------- */
  AI.b_mukade = function* (G, e) {
    e.home = 130; const N = 11, segs = []; e.trail = []; let spd = 210;
    const chase = (p) => (q, dt) => { // 頭は道を追いかけ、節は頭の通ったあとをたどる
      const [x, y] = p(q.phT += dt), dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, spd * dt); q.x += dx / d * m; q.y += dy / d * m; face(q, dt, 9); trail(q);
    };
    const trail = (q) => { const T = e.trail; const l = T[0]; if (!l || Math.hypot(q.x - l[0], q.y - l[1]) > 3) { T.unshift([q.x, q.y]); if (T.length > 200) T.pop(); } let k = 0; for (const s of segs) { if (s.dead) continue; k++; const i = Math.min(T.length - 1, k * 9), g = T[i], h = T[Math.max(0, i - 3)]; s.x = lerp(s.x, g[0], .35); s.y = lerp(s.y, g[1], .35); s.ang = Math.atan2(h[1] - s.y, h[0] - s.x) - DOWN; } };
    const seg = (i, x, y) => G.spawn("part", x, y, { parent: e, free: true, keep: true, part: true, count: false, hp: 150, r: 18, look: "seg", seg: i, sh: 5, pt: 800, onDie: () => { if (!e.dead && !e.safe) { e.hp = Math.max(1, e.hp - 110 * G.D.hp); } } });
    e.co.push({ g: (function* () { for (let i = 0; i < N; i++) segs.push(seg(i, 0, G.TOP + 40 + i * 28)); e.mv = (q) => trail(q); yield 1; })(), wait: 0, until: null });
    const alive = () => segs.filter((s) => !s.dead);
    yield* bossRun(G, e, [
      { hp: 2300, *ai(G, e) { // 上の方を、うねって泳ぐ
        e.mv = chase((t) => [148 * Math.sin(t * .95), G.TOP - 130 + 62 * Math.sin(t * 1.9)]); let k = 0;
        while (true) { yield G.w(.34); const A = alive(); k++; if (A.length) G.fan(A[k * 3 % A.length], G.n(1), .4, 120, k % 4 ? 0 : 1); else if (k % 2) G.fan(e, G.nOdd(3), .5 + (k % 8) * .08, 130, 0); /* 節がなくなったら、頭が撃つ */ if (k % 9 === 0) G.fan(e, G.nOdd(5), .8, 145, 2); }
      } },
      { hp: 2200, *ai(G, e) { // 画面のふちをぐるりと囲む。まんなかでよける
        G.emit("warnmsg", { txt: "ふちに注意！ まんなかへ" }); spd = 330; for (let i = 0; i < N; i++) if (segs[i].dead) { segs[i] = seg(i, e.x, e.y); G.emit("ember", { x: e.x, y: e.y, r: 40 }); } /* こわした節が、はえなおす */ const R = G.H * .5 - 74; const a0 = Math.PI / 2;
        e.mv = chase((t) => { const a = a0 - t * .85; return [158 * Math.cos(a), R * Math.sin(a) + 10]; }); let k = 0; yield 1.6;
        while (true) { yield G.w(.5); const A = alive(); k++; if (!A.length) G.ring(e, G.n(7), 95, 0, k * .3); else { const q = A[k * 2 % A.length]; if (Math.hypot(q.x - G.P.x, q.y - G.P.y) > 90) G.fan(q, 1, 0, 88, k % 3 ? 0 : 4, null, Math.atan2(-q.y * .6, -q.x) + G.rng.range(-.35, .35)); } if (k % 6 === 0 && e.y > 0) G.fan(e, G.nOdd(3), .5, 120, 2); }
      } },
      { hp: 2400, *ai(G, e) { // 頭だけになり、落雷を呼ぶ
        for (const s of alive()) { s.sh = 4; G.killFoe(s); } spd = 260; e.mv = chase((t) => [120 * Math.sin(t * 1.3), G.TOP - 150 + 46 * Math.cos(t * 2.1)]);
        G.think(e, (function* () { yield 1; while (true) { const x = clamp(G.P.x, -140, 140), g = 104; for (const d of [0, -g, g, -2 * g, 2 * g]) if (Math.abs(x + d) < 176 && (d === 0 || G.D.den > .8)) G.laser({ x: x + d, y: G.TOP + 10, w: 26, warn: G.w(.95), dur: .3, k: 3, bolt: 1 }); yield G.w(2.7); } })());
        let a = 0; while (true) { if (G.lasers.some((l) => l.k === 3)) { yield .1; continue; } /* 落雷の間は、輪を休む */ a += .42; G.ring(e, G.n(5), 112, 4, a); yield G.w(.36); }
      } },
    ]);
  };

  /* ---------- 4. カマキリ（霜の二枚鎌） ---------- */
  AI.b_kama = function* (G, e) {
    yield* bossRun(G, e, [
      { hp: 2400, *ai(G, e) { // 左右の鎌で、ななめに切る
        let i = 0; G.think(e, sway(G, e, 70, 140, 2));
        while (true) { const s = i++ % 2 ? 1 : -1; e.a = s; yield* cut(G, e, G.P.x, G.P.y, DOWN + s * .6, 85); e.a = 0; if (i % 2 === 0) { yield G.w(.3); G.fan(e, G.nOdd(7), 1.2, 128, 0); } yield G.w(.45); }
      } },
      { hp: 2300, *ai(G, e) { // 飛びうつりながら、曲がる花びらを残す
        let i = 0; const pts = [[-110, 110], [90, 200], [-60, 230], [115, 120], [0, 160]];
        while (true) { const [x, d] = pts[i % pts.length]; G.emit("dash", { x: e.x, y: e.y }); yield* G.go(e, x, G.TOP - d, .32, "out"); G.ring(e, G.n(16), 100, 3, i, { b: { tv: i % 2 ? .3 : -.3 } }); yield G.w(.42); for (let j = 0; j < 3; j++) { G.fan(e, G.n(2), .16, 185, 2); yield .09; } yield G.w(.5); if (++i % 5 === 0) { e.a = 1; yield* cut(G, e, 0, G.P.y, 0, 70); e.a = 0; } }
      } },
      { hp: 2800, *ai(G, e) { // 縦の切り筋を、順番に。すき間は決まっている
        yield* G.go(e, 0, G.TOP - 130, .8); let r = 0;
        G.think(e, (function* () { let a = 0; yield 1.5; while (true) { a += .5; G.ring(e, G.n(6), 98, 0, a); yield G.w(.62); } })());
        while (true) { const off = r++ % 2 ? 36 : 0; e.a = r % 2 ? 1 : -1; for (let i = -2; i <= 2; i++) { const k = r % 2 ? i : -i; G.laser({ x: k * 72 + off, y: 0, ang: DOWN, both: true, w: 18, warn: G.w(.85), dur: .14, slash: 1, k: 2 }); yield .13; } yield G.w(1.1); e.a = 0; if (r % 3 === 0) { yield* cut(G, e, G.P.x, G.P.y, .3, 80); yield* cut(G, e, G.P.x, G.P.y, -.3, 80); } yield G.w(.4); }
      } },
    ]);
  };

  /* ---------- 5. ヨルノジョオウ（すべての夜の母） ---------- */
  AI.b_queen = function* (G, e) {
    const hexR = (a) => 1 / Math.cos(((a % (TAU / 6)) + TAU / 6) % (TAU / 6) - TAU / 12); // 六角形になる速さの比
    yield* bossRun(G, e, [
      { hp: 2300, *ai(G, e) { // 六角形の輪
        G.think(e, sway(G, e, 40, 150, 2.4)); let k = 0;
        while (true) { yield G.w(.95); if (!G.mayFire(e)) continue; const n = 6 * Math.round(5 * Math.sqrt(G.D.den)), o = (k++ % 2) * TAU / 12; for (let i = 0; i < n; i++) { const a = i / n * TAU; G.fire(e.x, e.y, a + o, 88 * hexR(a), k % 2 ? 0 : 4); } G.emit("efire", { x: e.x, y: e.y, big: 1 }); if (k % 3 === 0) { yield .3; G.fan(e, G.nOdd(5), .5, 170, 2); } }
      } },
      { hp: 2200, *ai(G, e) { // 弾の壁のすき間をぬける。働きバチも来る
        G.think(e, (function* () { while (true) { yield G.w(3.4); for (const s of [-1, 1]) G.spawn("hachi", s * 150, G.TOP + 20, { count: false, arg: { d: 90 } }); } })());
        let g = 0, d = 1; while (true) { yield G.w(1.05); g += d * G.rng.range(34, 62); if (Math.abs(g) > 105) { g = clamp(g, -105, 105); d = -d; } const st = 24; for (let x = -176; x <= 176; x += st) if (Math.abs(x - g) > 42) G.fire(x, G.TOP - 6 - Math.abs((x / st) % 2) * 9, DOWN, 100, 0); G.emit("efire", { x: g, y: G.TOP, big: 1 }); }
      } },
      { hp: 2400, *ai(G, e) { // 逆まわりの2つの渦
        yield* G.go(e, 0, G.TOP - 190, .8); let a = 0, c = 0; while (true) { a += .19; for (let i = 0; i < 3; i++) { G.fire(e.x, e.y, a + i / 3 * TAU, 100, 0); G.fire(e.x, e.y, -a * .8 + i / 3 * TAU, 82, 4); } if (c++ % 4 === 0) G.emit("efire", { x: e.x, y: e.y }); yield .14 / Math.sqrt(G.D.den); if (c % 60 === 0) { yield .6; G.fan(e, G.nOdd(3), .3, 150, 1); } }
      } },
      { hp: 2300, *ai(G, e) { // 光線の冠
        while (true) { for (const s of [-1, 1]) for (const q of [.42, .95]) G.laser({ e, ox: s * 20, oy: 0, ang: DOWN + s * q, w: 13, warn: 1, dur: 2.6, sweep: s * .1 * (q > .5 ? 1 : 1), k: 1 }); yield 1; for (let i = 0; i < 6; i++) { G.fan(e, G.nOdd(3), .5, 108, 3); yield G.w(.45); } yield* G.go(e, G.rng.range(-60, 60), G.TOP - 150, .9); for (let i = 0; i < 3; i++) { G.ring(e, G.n(18), 100 + i * 12, 4, i * .17); yield .28; } yield G.w(.5); }
      } },
      { hp: 3400, *ai(G, e) { // 夜の花：開いて、止まって、散る
        G.emit("last"); yield* G.go(e, 0, G.TOP - 210, 1); e.b = 1; let r = 0;
        while (true) { const k = 1 - e.hp / e.max, n = G.n(10 + Math.round(k * 6)), o = r++ * .31; for (let l = 0; l < 3; l++) { for (let i = 0; i < n; i++) { const a = o + (i + l * .33) / n * TAU; G.fire(e.x, e.y, a, 175 - l * 38, l === 1 ? 4 : 3, { acc: -190, max: 4, at: 1.15 + l * .1, fn: (b) => { if (b.at && b.t > b.at) { b.at = 0; b.acc = 95 * G.D.spd; b.max = (92 + l * 10) * G.D.spd; b.ang += r % 2 ? .55 : -.55; } } }); } yield .11; } G.emit("efire", { x: e.x, y: e.y, big: 1 }); yield G.w(1.25 - k * .35); if (r % 3 === 0) { G.fan(e, G.nOdd(3), .36, 135, 1); yield .3; } }
      } },
    ]);
  };
})(globalThis.YD = globalThis.YD || {});
