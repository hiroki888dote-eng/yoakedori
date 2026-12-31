/* =========================================================
   stages.js … 面の台本（いつ、どこから、どの敵が出るか・会話）
   ---------------------------------------------------------
   上から順に進む。yield 2 は「2秒待つ」。
   よく使う敵の並びは W にまとめてある。
   ========================================================= */
"use strict";
(function (YD) {
  /* ---------- 道：いくつかの点を、なめらかにつなぐ ----------
     点は [x, 上から何割か]（0=いちばん上、1=いちばん下） */
  function route(G, pts, T) {
    const q = pts.map(([x, k]) => [x, G.TOP - k * G.H]), n = q.length - 1;
    return (t) => {
      let u = Math.max(0, t / T * n); const i = Math.min(n - 1, Math.floor(u)); u -= i;
      const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(n, i + 2)];
      if (u > 1) return [c[0] + (c[0] - b[0]) * (u - 1), c[1] + (c[1] - b[1]) * (u - 1)]; // 終点の先は、そのまままっすぐ
      const f = (j) => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u);
      return [f(0), f(1)];
    };
  }
  const mir = (pts, s) => pts.map(([x, k]) => [x * s, k]);
  const R = { // よく使う道
    loop: [[-200, .02], [-60, .2], [90, .3], [120, .16], [20, .1], [-90, .3], [-200, .55]],
    swoop: [[-120, -.05], [-120, .25], [0, .46], [120, .25], [120, -.12]],
    snake: [[-90, -.05], [100, .15], [-100, .32], [100, .5], [-60, .72], [0, 1.1]],
    cross: [[-210, .08], [0, .28], [210, .5]],
    hook: [[60, -.05], [70, .35], [-10, .48], [-80, .35], [-110, -.1]],
  };

  /* ---------- 敵の並び ---------- */
  const W = {
    // 組にして出す。組を全部たおすと drop を落とす
    group(G, n, drop) { const g = { n, k: 0 }; return (e) => { const old = e.onDie; e.onDie = (q) => { if (old) old(q); if (++g.k === g.n) { G.emit("wipe", { x: q.x, y: q.y }); G.addScore(1000); if (drop) G.dropItem(drop, q.x, q.y, { vx: 0, vy: 60 }); else G.dropShards(5, q.x, q.y); } }; return e; }; },
    *path(G, type, n, pts, T, gap, o) { o = o || {}; const p = route(G, pts, T), g = W.group(G, n, o.drop); for (let i = 0; i < n; i++) { g(G.spawn(type, p(0)[0], p(0)[1], { arg: { path: p, fire: o.fire && i % Math.max(1, Math.round((o.every || 2) / G.D.den)) === 0 ? o.fire : 0, ox: o.ox, oy: o.oy } })); yield gap || .22; } },
    *vee(G, type, n, x, o) { o = o || {}; const g = W.group(G, n, o.drop); for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; g(G.spawn(type, x + k * 34, G.TOP + 30 + Math.abs(k) * 26, { arg: { vy: o.vy || -130, fire: o.fire && i % 2 === 0 ? o.fire : 0, sway: o.sway } })); } yield .1; },
    *row(G, type, n, o) { o = o || {}; const g = W.group(G, n, o.drop); for (let i = 0; i < n; i++) { g(G.spawn(type, (i / (n - 1) - .5) * (o.w || 290), G.TOP + 30, { arg: { vy: o.vy || -110, fire: o.fire && i % 2 ? o.fire : 0, d: o.d } })); if (o.gap) yield o.gap; } yield .1; },
    *rain(G, n, gap, v) { for (let i = 0; i < n; i++) { G.spawn("hamushi", G.srng.range(-150, 150), G.TOP + 25, { arg: { vy: v || -190, fire: i % 4 === 0 ? .5 : 0 } }); yield gap; } },
    *centi(G, n, pts, T, drop) { const p = route(G, pts, T), g = W.group(G, n, drop); for (let i = 0; i < n; i++) g(G.spawn("mukade", p(0)[0], p(0)[1] + 60, { seg: i, arg: { path: p, lag: i * .13, i } })); yield .1; },
    one(G, type, x, arg, o) { return G.spawn(type, x, G.TOP + 40, Object.assign({ arg: arg || {} }, o)); },
    firefly(G, side, drop) { return G.spawn("hotaru", -side * 200, G.TOP - 100, { arg: { side, drop } }); },
    lantern(G, x) { G.lampsAll++; const it = G.dropItem("lantern", x, G.TOP + 30, { vx: 0, vy: 0 }); it.x0 = x; },
    *calm(G, max) { const t = G.t; yield () => G.foes.length === 0 || G.t - t > (max || 9); }, // 敵がいなくなるまで待つ（長くても max 秒）
    *supply(G) { yield* W.calm(G, 1.2); yield () => !G.supply || G.supply.taken >= 0; if (G.supT && !G.skipTo) yield () => G.t - G.supT > 6; G.offer(); yield () => !G.supply || G.supply.taken >= 0; yield .2; },
  };
  /* ---------- つなぎの小編隊：空が静かになりすぎた時だけ、小さな組が来る ----------
     補給の間も来るので、撃ちながら部品をえらぶ。面が進むほど、強い虫がまざる。 */
  W.escort = function* (G, from, kinds) {
    yield from; let quiet = 0, k = 0;
    while (!G.bossWarn) {
      yield .3; quiet = G.foes.length < 2 ? quiet + .3 : 0; if (quiet < .8) continue; quiet = 0;
      const s = k % 2 ? 1 : -1, t = kinds[k++ % kinds.length];
      if (t === "v") yield* W.vee(G, "hamushi", 5, s * 70, { vy: -165, fire: .7 }); else if (t === "k") yield* W.path(G, "kagerou", 5, mir(k % 4 < 2 ? R.cross : R.hook, s), 3.3, .16);
      else if (t === "l") yield* W.path(G, "hamushi", 7, mir(R.loop, s), 4.6, .15, { fire: .9, every: 3 }); else if (t === "h") yield* W.row(G, "hachi", 2, { w: 190, d: 110 }); else if (t === "a") { G.spawn("amembo", s * 120, G.TOP + 30, { arg: { side: -s } }); yield .1; } else yield* W.path(G, "hamushi", 8, mir(R.snake, s), 5.6, .15, { fire: .8, every: 2 });
      yield 1.2;
    }
  };
  YD.W = W; YD.route = route; YD.ROUTES = R;
  const say = (G, who, txt) => G.emit("say", { who, txt });
  YD.say = say;

  /* ---------- 親玉戦とクリア ---------- */
  function* bossFight(G, type) {
    const t0 = G.t; yield* W.calm(G, 8); if (G.t - t0 < 4.6) yield 4.6 - (G.t - t0); /* 直前の会話を、読み終わるまで待つ */ G.bossWarn = true; G.emit("warning", { type }); yield 2.6;
    G.spawn(type, 0, G.TOP + 90); yield () => G.bossDead; yield .1;
    G.progress = 1; G.state = "clear"; G.stateT = 0; G.emit("clear");
  }

  /* =========================================================
     1面 沈んだ街 … 遊び方を覚えながら進む
     ========================================================= */
  function* stage1(G) {
    G.run(W.escort(G, 17, ["v","k","l"])); yield 1.4; say(G, "tsugumi", "アトリ、聞こえる？ この街の灯台が、眠ったままなの。");
    yield* W.vee(G, "hamushi", 5, 0, { vy: -175 }); yield 1.6;
    yield* W.vee(G, "hamushi", 5, -80, { fire: .8, vy: -150 }); yield 1; yield* W.vee(G, "hamushi", 5, 80, { fire: .8, vy: -150 }); yield 1.2;
    say(G, "atori", "了解。灯をともしに行く。");
    yield* W.supply(G);
    W.one(G, "ga", 0, { d: 120, n: 4 }); yield 1.4; yield* W.path(G, "hamushi", 7, R.loop, 5.2, .22, { fire: 1.2, every: 3 }); yield 1;
    W.lantern(G, -70); yield* W.path(G, "hamushi", 7, mir(R.loop, -1), 5.2, .22, { fire: 1.2, every: 3, drop: "feather" }); yield 2.4;
    say(G, "tsugumi", "ただようランタンには、人がいるわ。そばに寄ってあげて。");
    W.one(G, "ga", 0, { d: 130, n: 3 }); yield 3.4; yield* W.vee(G, "hamushi", 5, 90, { fire: .8 }); yield* W.vee(G, "hamushi", 5, -90, { fire: .8 }); yield 3;
    for (const s of [-1, 1]) { yield* W.path(G, "kagerou", 5, mir(R.swoop, s), 3.8, .24, {}); yield 1.2; }
    W.lantern(G, 90); W.firefly(G, 1, "feather"); yield 3.2;
    yield* W.row(G, "hamushi", 7, { fire: .9, gap: .12 }); yield 1.6;
    W.one(G, "tombo", -70, { x: -70 }); yield .7; W.one(G, "tombo", 70, { x: 70, side: -1 }); yield 5;
    yield* W.supply(G);
    say(G, "atori", "夜のほうが、群れてくる。近くで倒すと、かけらが倍だ。");
    yield* W.path(G, "hamushi", 9, R.snake, 7, .2, { fire: 1, every: 3 }); yield 1.5; W.lantern(G, 0);
    yield* W.path(G, "hamushi", 9, mir(R.snake, -1), 7, .2, { fire: 1, every: 3, drop: "feather" }); yield 2.5;
    W.one(G, "ga", -90, { x: -90, n: 3 }); yield 1.6; W.one(G, "ga", 90, { x: 90, d: 170, n: 3 }); yield 3.4; yield* W.rain(G, 12, .24);
    W.lantern(G, -100); yield 3;
    say(G, "tsugumi", "大きいのが来る！ 羽を開いた時に、撃ってくるわ。");
    W.one(G, "kanabun", 0, { n: 6 }, { drop: ["feather", "heart"] }); yield 6; yield* W.vee(G, "hamushi", 5, 0, { vy: -150 }); yield* W.calm(G, 14);
    yield* W.path(G, "kagerou", 6, R.cross, 3.2, .2); yield* W.path(G, "kagerou", 6, mir(R.cross, -1), 3.2, .2); W.lantern(G, 60);
    yield* W.row(G, "hachi", 3, { w: 200, gap: .35, d: 110 }); yield 4;
    yield* W.supply(G);
    say(G, "tsugumi", "灯台を抱いている影……あれが「ツキガ」よ。");
    yield* bossFight(G, "b_tsukiga");
  }

  /* 2面 鉄の砂漠 … 突進と、かたい敵 */
  function* stage2(G) {
    G.run(W.escort(G, 16, ["k","v","s","h"])); yield 1.2; say(G, "atori", "砂の下は、ぜんぶ古い機械か。"); yield* W.path(G, "kagerou", 6, R.hook, 4, .2); yield 1; yield* W.path(G, "kagerou", 6, mir(R.hook, -1), 4, .2); yield 2;
    yield* W.supply(G);
    say(G, "tsugumi", "桃色の線は、突っこんでくる合図よ。線の外へ！");
    yield* W.row(G, "hachi", 3, { w: 220, gap: .5, d: 110 }); yield 2.6; W.lantern(G, 100); yield* W.row(G, "hachi", 4, { w: 260, gap: .3, d: 130 }); yield 2.8;
    G.spawn("dango", -120, G.TOP + 30, { arg: { side: 1 } }); yield 1.4; yield* W.vee(G, "hamushi", 7, 0, { fire: .7 }); yield 1.2; G.spawn("dango", 120, G.TOP + 30, { arg: { side: -1 } }); yield 4;
    W.firefly(G, -1, "feather"); yield 1.5; yield* W.path(G, "hamushi", 10, R.loop, 5, .18, { fire: 1, every: 3 }); W.lantern(G, -60); yield 2;
    yield* W.centi(G, 8, R.snake, 8, "feather"); yield 3.5; yield* W.centi(G, 8, mir(R.snake, -1), 8); yield 4;
    yield* W.supply(G);
    W.one(G, "tombo", -100, { x: -100 }); W.one(G, "tombo", 100, { x: 100, side: -1 }); yield 1.5; W.one(G, "ga", 0, { x: 0, d: 170 }); yield 5; W.lantern(G, 0);
    yield* W.row(G, "hachi", 5, { w: 280, gap: .22, d: 100 }); yield 3.2;
    say(G, "atori", "見えた。甲羅の虫だ。閉じている間に、位置を取る。");
    W.one(G, "kanabun", -80, { x: -80, n: 5 }, { drop: "heart" }); yield 4.5; yield* W.path(G, "kagerou", 7, R.swoop, 3.6, .2); yield 3; W.one(G, "kanabun", 80, { x: 80, n: 5 }, { drop: "feather" }); yield 3; yield* W.path(G, "kagerou", 7, mir(R.swoop, -1), 3.6, .2); yield* W.calm(G, 15);
    W.lantern(G, 110); for (const x of [-90, 0, 90]) { G.spawn("dango", x, G.TOP + 30, { arg: { side: x > 0 ? -1 : 1 } }); yield .9; } yield 2; yield* W.rain(G, 14, .2); W.lantern(G, -110); yield 4;
    yield* W.supply(G);
    say(G, "tsugumi", "砂が、ふるえてる……「カブト」！ 角の真下に入らないで！");
    yield* bossFight(G, "b_kabuto");
  }

  /* 3面 雷の雲海 … 横からの攻撃と、弾の輪 */
  function* stage3(G) {
    G.run(W.escort(G, 14, ["k","l","a","v"])); yield 1.2; say(G, "tsugumi", "ここは昔、空の港だったの。雷の音に、まぎれてくるわ。"); yield* W.path(G, "kagerou", 8, R.cross, 3, .17); yield .6; yield* W.path(G, "kagerou", 8, mir(R.cross, -1), 3, .17); yield 1.4;
    yield* W.supply(G);
    W.one(G, "kumo", -90, { d: 150 }); yield 1.2; yield* W.path(G, "hamushi", 9, R.snake, 6.4, .18, { fire: .9, every: 3 }); W.one(G, "kumo", 90, { d: 190 }); W.lantern(G, 0); yield 4.5;
    for (const s of [-1, 1]) { G.spawn("amembo", s * 140, G.TOP + 30, { arg: { side: -s } }); G.spawn("amembo", s * 60, G.TOP + 30, { arg: { side: s } }); yield 2.2; } yield 1.5;
    W.firefly(G, 1, "feather"); yield* W.row(G, "mayu", 4, { w: 240, gap: .5 }); yield 3; W.lantern(G, -110); yield* W.row(G, "hachi", 4, { w: 260, gap: .25 }); yield 3.4;
    yield* W.supply(G);
    yield* W.centi(G, 10, R.loop, 7.5, "feather"); yield 1.5; yield* W.centi(G, 10, mir(R.loop, -1), 7.5); yield 2; W.lantern(G, 80); W.one(G, "tombo", 0, { x: 0, d: 100 }); yield 4;
    say(G, "atori", "鎌……！ 腕を上げたら、来る。"); W.one(G, "kamakiri", 0, { life: 34 }, { drop: ["heart", "feather"] }); yield* W.calm(G, 38);
    W.lantern(G, -40); for (let i = 0; i < 3; i++) { W.one(G, "kumo", [-100, 100, 0][i], { d: 130 + i * 40, n: 4 }); yield 1.4; yield* W.vee(G, "kagerou", 5, [80, -80, 0][i], { vy: -190 }); yield 1.4; } yield 3;
    W.one(G, "ga", -90, { x: -90 }); W.one(G, "ga", 90, { x: 90 }); W.lantern(G, 120); yield 2; yield* W.rain(G, 16, .17, -210); yield 3;
    yield* W.supply(G);
    say(G, "tsugumi", "雲が……動いてる。ちがう、雲じゃない！");
    yield* bossFight(G, "b_mukade");
  }

  /* 4面 氷の森 … 速い敵の、息の合った攻撃 */
  function* stage4(G) {
    G.run(W.escort(G, 14, ["h","k","s","a"])); yield 1.2; say(G, "atori", "静かすぎる。……羽音も、凍ったみたいだ。"); yield* W.row(G, "hachi", 5, { w: 280, gap: .2, d: 90 }); yield 2.4;
    yield* W.supply(G);
    for (const s of [-1, 1]) { yield* W.path(G, "kagerou", 8, mir(R.hook, s), 3.6, .16); W.one(G, "tombo", s * 90, { x: s * 90, side: -s }); yield 2; } W.lantern(G, 90); yield 2.5;
    yield* W.row(G, "mayu", 5, { w: 280, gap: .3 }); yield 1.5; for (const s of [-1, 1]) G.spawn("amembo", s * 120, G.TOP + 30, { arg: { side: -s } }); yield 4.5; W.lantern(G, -90); W.firefly(G, -1, "feather"); yield 1;
    W.one(G, "ga", 0, { x: 0, d: 110, n: 5 }); yield .8; W.one(G, "kumo", -110, { d: 200 }); W.one(G, "kumo", 110, { d: 200 }); yield 6;
    yield* W.supply(G);
    say(G, "tsugumi", "昔の灯台守の日記にね、「虫は、暗やみの番人だ」って書いてあったの。");
    yield* W.centi(G, 12, R.snake, 7.4, "feather"); yield 2; yield* W.row(G, "hachi", 4, { w: 240, gap: .3 }); W.lantern(G, 30); yield 1.5; yield* W.centi(G, 12, mir(R.snake, -1), 7.4); yield 4.5;
    W.one(G, "kanabun", -90, { x: -90, n: 6 }, { drop: "heart" }); yield 1.2; W.one(G, "tombo", 100, { x: 100, side: -1, n: 6 }); yield 5; W.one(G, "kanabun", 90, { x: 90, n: 6 }, { drop: "feather" }); yield 2; yield* W.path(G, "hamushi", 12, R.loop, 4.6, .14, { fire: .8 }); yield* W.calm(G, 16);
    W.lantern(G, -120); W.one(G, "kamakiri", 0, { life: 30 }, { drop: "heart" }); yield 7; yield* W.path(G, "kagerou", 6, R.swoop, 3.4, .18); yield* W.calm(G, 26);
    W.lantern(G, 120); for (let i = 0; i < 4; i++) { yield* W.row(G, "hachi", 3, { w: 120 + i * 50, gap: .12, d: 90 + i * 20 }); yield 1.5; } yield 2.4;
    yield* W.supply(G);
    say(G, "atori", "来る。……霜の上に、足音がしない。");
    yield* bossFight(G, "b_kama");
  }

  /* 5面 夜の巣 … 全部入り */
  function* stage5(G) {
    G.run(W.escort(G, 12, ["s","h","k","l","a"])); yield 1.2; say(G, "tsugumi", "最後の灯台の、真下よ。……アトリ、帰ってきてね。"); yield* W.rain(G, 18, .14, -200); yield 1.5;
    yield* W.supply(G);
    for (const s of [-1, 1]) { yield* W.path(G, "hamushi", 10, mir(R.loop, s), 4.6, .15, { fire: .9 }); yield* W.row(G, "hachi", 3, { w: 220, gap: .2 }); yield 2; } W.lantern(G, 0); yield 1;
    W.one(G, "kumo", -100, { d: 140, n: 6 }); W.one(G, "kumo", 100, { d: 140, n: 6 }); yield 1.4; W.one(G, "ga", 0, { x: 0, d: 200, n: 5 }); W.firefly(G, 1, "feather"); yield 6; W.lantern(G, -110);
    G.spawn("dango", -100, G.TOP + 30, { arg: { side: 1 } }); G.spawn("dango", 100, G.TOP + 30, { arg: { side: -1 } }); yield 1; yield* W.path(G, "kagerou", 10, R.cross, 2.8, .14); yield* W.path(G, "kagerou", 10, mir(R.cross, -1), 2.8, .14); yield 3;
    yield* W.supply(G);
    say(G, "queen", "……まぶしい。なぜ、また、ともす。");
    yield* W.centi(G, 14, R.snake, 7, "feather"); yield 1; yield* W.centi(G, 14, mir(R.snake, -1), 7); W.lantern(G, 100); yield 6;
    for (const s of [-1, 1]) { W.one(G, "kanabun", s * 80, { x: s * 80, n: 5 }, { drop: s > 0 ? "heart" : "feather" }); yield 3; yield* W.row(G, "mayu", 3, { w: 200, gap: .3 }); yield 4; } yield* W.calm(G, 15);
    W.lantern(G, 40); say(G, "atori", "夜を、なくしに来たんじゃない。道を照らしたいだけだ。");
    W.one(G, "kamakiri", 0, { life: 34 }, { drop: ["heart", "feather"] }); yield 6; for (let i = 0; i < 3; i++) { W.one(G, "tombo", [-120, 120, 0][i], { x: [-120, 120, 0][i], n: 3, d: 90 }); yield 3; } yield* W.calm(G, 26);
    W.lantern(G, -50); for (let i = 0; i < 4; i++) { yield* W.vee(G, "kagerou", 7, [-60, 60, -30, 30][i], { vy: -200 }); yield .7; yield* W.row(G, "hachi", 2, { w: 260 }); yield 1.4; } yield 2;
    yield* W.supply(G);
    say(G, "queen", "ならば、しめせ。おまえの灯が、夜をこわさぬと。");
    yield* bossFight(G, "b_queen");
  }
  YD.SCRIPTS = [stage1, stage2, stage3, stage4, stage5];
  YD.stageScript = (G) => YD.SCRIPTS[(G.opt.stage || 1) - 1](G);

  /* =========================================================
     夜どおし（終わりなし）と 日替わり航路
     敵の組をサイコロで選ぶ。種が同じなら同じ並びになる。
     ========================================================= */
  const POOL = [ // lv=この強さから出る
    { lv: 0, *f(G) { yield* W.vee(G, "hamushi", 7, G.srng.range(-60, 60), { fire: .9 }); yield 1.5; } },
    { lv: 0, *f(G) { const s = G.srng.pick([-1, 1]); yield* W.path(G, "hamushi", 8, mir(R.loop, s), 5, .18, { fire: 1, every: 3 }); yield 1; } },
    { lv: 0, *f(G) { const s = G.srng.pick([-1, 1]); yield* W.path(G, "kagerou", 6, mir(G.srng.pick([R.swoop, R.hook, R.cross]), s), 3.6, .2); yield 1.2; } },
    { lv: 1, *f(G) { yield* W.row(G, "hachi", 3 + G.srng.int(0, 2), { w: 240, gap: .3, d: G.srng.range(90, 140) }); yield 2.4; } },
    { lv: 1, *f(G) { W.one(G, "ga", 0, { x: G.srng.range(-90, 90), n: 3 }); yield 2.4; } },
    { lv: 1, *f(G) { const s = G.srng.pick([-1, 1]); W.one(G, "tombo", s * 90, { x: s * 90, side: -s }); yield 1.6; } },
    { lv: 2, *f(G) { const s = G.srng.pick([-1, 1]); yield* W.centi(G, 9, mir(G.srng.pick([R.snake, R.loop]), s), 7.5); yield 3; } },
    { lv: 2, *f(G) { for (const s of [-1, 1]) G.spawn("amembo", s * 120, G.TOP + 30, { arg: { side: -s } }); yield 2.6; } },
    { lv: 2, *f(G) { W.one(G, "kumo", G.srng.pick([-100, 0, 100]), { d: G.srng.range(130, 210), n: 4 }); yield 2.4; } },
    { lv: 3, *f(G) { G.spawn("dango", G.srng.pick([-110, 110]), G.TOP + 30, { arg: { side: G.srng.pick([-1, 1]) } }); yield 2; } },
    { lv: 3, *f(G) { yield* W.row(G, "mayu", 4, { w: 250, gap: .35 }); yield 2.4; } },
    { lv: 4, *f(G) { W.one(G, "kanabun", 0, { x: G.srng.range(-70, 70), n: 4 }); yield 4.5; } },
    { lv: 6, *f(G) { W.one(G, "kamakiri", 0, { life: 24 }); yield 9; } },
  ];
  const BOSSES = ["b_tsukiga", "b_kabuto", "b_mukade", "b_kama", "b_queen"];
  function* mixed(G, n, lv) {
    let last = null; for (let i = 0; i < n; i++) { let w; do w = G.srng.pick(POOL); while (w.lv > lv || w === last); last = w; yield* w.f(G); if (G.srng() < .16) W.lantern(G, G.srng.range(-110, 110)); if (G.srng() < .14) W.firefly(G, G.srng.pick([-1, 1]), G.P.plv < 5 ? "feather" : "heart"); yield Math.max(.2, 1.1 - lv * .1); }
  }
  // 日替わり：約3分。補給→敵→補給→敵→補給→親玉
  YD.dailyScript = function* (G) { G.D.spd *= 1.12; G.rank = 2; yield 2.4; yield* W.supply(G); yield* mixed(G, 8, 2); yield* W.supply(G); yield* mixed(G, 9, 4); yield* W.supply(G); yield* mixed(G, 8, 5); yield* W.supply(G); yield* bossFight(G, G.opt.dailyBoss); };
  /* 夜どおし：2波ごとに補給、4波ごとに親玉。
     12波をこえると、2つの組が同時に来る。かけらは、だんだん少なくなる（もうけすぎを防ぐ）。 */
  YD.endlessScript = function* (G) {
    const sh0 = G.D.sh; yield 2.4; yield* W.supply(G);
    for (let lap = 0; ; lap++) {
      for (let k = 0; k < 4; k++) {
        G.wave++; G.emit("wave", { n: G.wave }); const w = G.wave, lv = 1 + w * .55; G.D.sh = sh0 * Math.max(.12, 1 - w * .045); G.pace = Math.max(.45, .74 - w * .012);
        if (w > 12 && !G.skipTo) G.run(mixed(G, Math.min(5, 2 + (w - 12) / 5 | 0), lv)); yield* mixed(G, 5, lv);
        if (k % 2) yield* W.supply(G); G.rank += 1.4 + w * .12; G.D.spd = Math.min(2.3, G.D.spd * 1.034); G.D.den = Math.min(6, G.D.den * 1.085);
      }
      G.bossHp = 1.5 + lap * .5; G.bossDead = false; yield* W.calm(G, 8); const type = BOSSES[lap % 5]; G.bossWarn = true; G.emit("warning", { type }); yield 2.6; if (!G.skipTo) G.spawn(type, 0, G.TOP + 90); yield () => G.bossDead; G.bossWarn = false; G.dropItem("heart", 0, 60, {}); yield 4;
    }
  };

  /* ---------- 今日の航路：日付から、面・機体・風（とくべつな決まり）を決める ---------- */
  const WINDS = [
    { name: "そよ風", txt: "弾がゆっくり。その分、数が多い", tweak: { spd: .72, den: 1.5 } },
    { name: "追い風", txt: "弾が速い。その分、数が少ない", tweak: { spd: 1.3, den: .7 } },
    { name: "灯の雨", txt: "かけらが2倍落ちる。敵はかたい", tweak: { sh: 2.3, hp: 1.25 } },
    { name: "かすみ風", txt: "敵がやわらかい。撃つ間かくが短い", tweak: { hp: .75, rate: .72 } },
    { name: "渡りの風", txt: "敵が次々に来る。体力は低い", tweak: { hp: .62, den: .85 }, pace: .5 },
    { name: "向かい風", txt: "弾は少ないが、敵がとてもかたい", tweak: { hp: 1.6, den: .6, sh: 1.8 } },
    { name: "なぎ", txt: "いつもどおりの空。腕だめし", tweak: {} },
  ];
  YD.dayKey = (d) => { d = d || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  // 面・親玉・機体・風を、日数からずらしながら選ぶ。2日続けて同じ親玉や同じ風にはならない
  YD.daily = (key) => { const n = Math.round(Date.UTC(key / 10000 | 0, (key / 100 | 0) % 100 - 1, key % 100) / 864e5); let boss = BOSSES[(n * 3 + (n / 5 | 0)) % 5]; if (YD.met) { const m = BOSSES.filter(YD.met); if (m.length && !YD.met(boss)) boss = m[n % m.length]; } // まだ会っていない親玉は、見せない
    return { key, seed: key, stage: n * 2 % 5 + 1, boss, ship: (n + (n / 4 | 0)) % 4, wind: WINDS[n % 7] }; };
})(globalThis.YD = globalThis.YD || {});
