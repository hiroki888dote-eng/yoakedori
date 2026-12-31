/* =========================================================
   core.js … ゲームの頭脳（計算だけ。絵や音のことは知らない）
   ---------------------------------------------------------
   座標：画面のまんなかが (0,0)。右が＋x、上が＋y。横はいつも 360。
   時間：1秒を120回にきざんで計算するので、どのスマホでも同じ動きになる。
   絵や音に知らせたいことは G.ev（できごとの列）に入れておくだけ。
   ========================================================= */
"use strict";
(function (YD) {
  const STEP = 1 / 120, TAU = Math.PI * 2, DOWN = -Math.PI / 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  YD.clamp = clamp; YD.lerp = lerp; YD.TAU = TAU; YD.STEP = STEP;

  // 種（seed）が同じなら、いつも同じ順番で出てくるサイコロ
  YD.makeRng = (seed) => {
    let s = (seed >>> 0) || 1;
    const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.range = (a, b) => a + r() * (b - a);
    r.int = (a, b) => Math.floor(r.range(a, b + 1));
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    return r;
  };

  // 弾の種類ごとの「当たる大きさ」（見た目より少し小さい）
  // 0:小玉 1:大玉 2:針 3:花びら 4:紫玉 5:とても大きい玉
  YD.BR = [3.6, 7, 2.8, 3.4, 4.4, 12];

  YD.createGame = function (opt) {
    const H = clamp(opt.H || 720, 600, 860), W = 360, TOP = H / 2, BOT = -H / 2;
    const ship = YD.SHIPS[opt.ship || 0], up = Object.assign({ main: 0, armor: 0, magnet: 0, flare: 0, feather: 0 }, opt.up);
    const D = Object.assign({}, YD.DIFF[opt.diff == null ? 1 : opt.diff], opt.tweak || {});
    const stg = opt.mode && opt.mode !== "stage" ? opt.mode === "daily" ? { den: 2.6, bhp: 1.9 } : { den: 1.2, bhp: 1.3 } : YD.STAGES[(opt.stage || 1) - 1]; D.den *= stg.den;
    const rng = YD.makeRng(opt.seed || 12345);
    // サイコロは用途で分ける。srng=敵の並び（同じ日・同じ種なら、だれが遊んでも同じ）、prng=補給と会心
    const srng = YD.makeRng((opt.seed || 12345) * 31 + 5), prng = YD.makeRng((opt.seed || 12345) * 17 + 3);
    const vis = YD.makeRng((opt.seed || 1) ^ 0x5bd1); // 見た目だけに使うサイコロ（勝負に影響しない）
    const G = {
      W, H, TOP, BOT, opt, ship, D, rng, srng, vis, t: 0, scale: 1, state: "play", stateT: 0,
      foes: [], bul: [], shots: [], items: [], lasers: [], ev: [], co: [],
      score: 0, chain: 0, mult: 1, bestMult: 1, shards: 0, kills: 0, spawned: 0, hits: 0, guards: 0, /* guards=自動の守り（大技・盾）で助かった回数 */
      core: opt.core || 0, skipTo: 0, supN: 0,
      grow: 0, need: 16, growN: 0, /* 灯の芽：敵をたおすと育ち、いっぱいになると部品を1つえらべる */ grazes: 0, flares: 0, nears: 0,
      lamps: 0, lampsAll: 0, mods: {}, reso: {}, boss: null, stop: 0, slowT: 0, progress: 0, revived: 0, wave: 0,
      freeze: 0, // フクロウの技：敵の時間が止まる残り秒
      bridge: 0, // カササギの技：橋の残り秒
      beam: 0,   // ハヤブサの技：光柱の残り秒
      pace: .74, // 道中の台本で「1秒以上待つ」所を、どれだけ縮めるか（小さいほど、敵が続けて来る）
      bossHp: stg.bhp, tough: opt.diff === 2, supply: null, rank: opt.rank || 0,
    };
    const P = G.P = {
      x: 0, y: BOT - 60, tx: 0, ty: BOT + H * .26, vx: 0, vy: 0, bank: 0, r: 2.6,
      hp: ship.hp + up.armor + (ship.id === "hayabusa" && opt.core >= 3 ? 1 : 0), max: ship.hp + up.armor + (ship.id === "hayabusa" && opt.core >= 3 ? 1 : 0), inv: 2.5, plv: 1 + up.feather, fireT: 0, sideT: 0, homeT: 0, needleT: 0, chickT: 0,
      gauge: 30, shield: 0, shieldT: 4, enter: 1.1, combo: 0, chicks: [], hot: 0, firing: false, healN: 0,
    };
    const ev = (t, o) => { const e = o || {}; e.t = t; G.ev.push(e); return e; };
    G.emit = ev;

    /* ---------- 同時に進む台本（コルーチン） ----------
       function* の中で「yield 秒数」と書くと、その秒だけ待つ。
       「yield () => 条件」と書くと、条件が満たされるまで待つ。 */
    function tickCo(list, dt) {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c.until) { if (!c.until()) continue; c.until = null; }
        c.wait -= dt;
        let guard = 0;
        while (c.wait <= 0 && !c.until && guard++ < 50) {
          const r = c.g.next();
          if (r.done) { list.splice(i--, 1); break; }
          if (typeof r.value === "function") c.until = r.value; else c.wait += (r.value || STEP) * (list === G.co && r.value >= 1 && !G.boss ? G.pace : 1);
        }
      }
    }
    G.run = (g) => { G.co.push({ g, wait: 0, until: null }); };

    /* ---------- 敵を出す ---------- */
    G.spawn = function (type, x, y, o) {
      const d = YD.FOES[type];
      const e = {
        type, x, y, px: x, py: y, vx: 0, vy: 0, ang: 0, r: d.r, t: 0, hp: 0, max: 0, flash: 0, pt: d.pt, sh: d.sh,
        co: [], mv: null, tw: null, dead: false, seen: false, boss: !!d.boss, part: false, parent: null, safe: false,
        a: 0, b: 0, c: 0, id: G.nextId = (G.nextId || 0) + 1, drop: null, count: true, hitT: 0, wob: vis() * 6,
      };
      Object.assign(e, o);
      e.max = e.hp = (o && o.hp ? o.hp : d.hp) * D.hp * (1 + G.rank * .09);
      if (e.count && !e.part) G.spawned++;
      G.foes.push(e);
      const ai = (o && o.ai) || (YD.AI && YD.AI[type]);
      if (ai) e.co.push({ g: ai(G, e, (o && o.arg) || {}), wait: 0, until: null });
      return e;
    };
    G.think = (e, g) => e.co.push({ g, wait: 0, until: null });
    // 敵を (x,y) まで dur 秒でなめらかに動かす
    G.go = function* (e, x, y, dur, ease) { e.tw = { x0: e.x, y0: e.y, x1: x, y1: y, t: 0, dur, ease: ease || "io" }; yield dur; };
    G.aim = (x, y) => Math.atan2(P.y - y, P.x - x);

    /* ---------- 敵の弾 ---------- */
    G.fire = function (x, y, ang, spd, kind, o) {
      if (G.bul.length > 900) return null;
      const s = spd * D.spd, b = { x, y, ang, s, k: kind || 0, r: YD.BR[kind || 0], t: 0, gz: false, acc: 0, max: 0, tv: 0, at: 0, fn: null, wait: 0, dead: false };
      if (o) { Object.assign(b, o); if (o.max) b.max = o.max * D.spd; if (o.acc) b.acc = o.acc * D.spd; }
      b.vx = Math.cos(b.ang) * b.s; b.vy = Math.sin(b.ang) * b.s;
      G.bul.push(b); return b;
    };
    // この敵は今、撃ってもよいか（画面の外・下の方・機体のすぐそば では撃たない）
    const mayFire = (e) => !e.dead && e.y < TOP - 6 && Math.abs(e.x) < 176 && (e.boss || e.part || (e.y > BOT + H * .3 && Math.hypot(e.x - P.x, e.y - P.y) > 62));
    G.mayFire = mayFire;
    G.n = (n) => Math.max(1, Math.round(n * D.den));                 // むずかしさに合わせた弾の数
    G.nOdd = (n) => { const m = Math.max(1, Math.round(n * D.den)); return m % 2 ? m : m + 1; };
    G.w = (s) => s * D.rate;                                          // むずかしさに合わせた間かく
    // 扇の形に撃つ
    G.fan = function (e, n, spread, spd, kind, o, ang) {
      if (!mayFire(e)) return; const ox = (o && o.ox) || 0, oy = (o && o.oy) || 0, x = e.x + ox, y = e.y + oy;
      const c = ang == null ? G.aim(x, y) : ang; for (let i = 0; i < n; i++) G.fire(x, y, c + (n === 1 ? 0 : (i / (n - 1) - .5) * spread), spd, kind, o && o.b);
      ev("efire", { x, y, k: kind || 0 });
    };
    // 輪の形に撃つ
    G.ring = function (e, n, spd, kind, off, o) {
      if (!mayFire(e)) return; const x = e.x + ((o && o.ox) || 0), y = e.y + ((o && o.oy) || 0);
      for (let i = 0; i < n; i++) G.fire(x, y, (off || 0) + i / n * TAU, spd, kind, o && o.b);
      ev("efire", { x, y, k: kind || 0, big: 1 });
    };
    // 光線（warn秒の予告のあと、dur秒だけ当たる）
    G.laser = function (o) {
      const l = Object.assign({ x: 0, y: 0, ang: DOWN, w: 16, warn: .9, dur: .6, t: 0, e: null, ox: 0, oy: 0, sweep: 0, len: 1200, k: 0, on: false }, o);
      G.lasers.push(l); ev("lwarn", { x: l.x }); return l;
    };

    /* ---------- 落とし物 ---------- */
    G.dropItem = function (kind, x, y, o) {
      const a = vis() * TAU, v = 40 + vis() * 90;
      const it = Object.assign({ k: kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 60, t: 0, v: 1, pull: 0, dead: false, prog: 0 }, o);
      G.items.push(it); return it;
    };
    G.dropShards = function (n, x, y, spread) {
      n = Math.round(n * D.sh);
      while (n > 0) { const v = n >= 25 ? 10 : n >= 8 ? 5 : 1; n -= v; G.dropItem("shard", x + (vis() - .5) * (spread || 20), y + (vis() - .5) * (spread || 20), { v }); }
    };

    /* ---------- 弾を消してかけらに変える ---------- */
    G.clearBullets = function (x, y, r, give) {
      let n = 0; const r2 = r * r;
      for (const b of G.bul) if (!b.dead && (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) < r2) {
        b.dead = true; n++; ev("bpop", { x: b.x, y: b.y, k: b.k });
        if (give && n % Math.round(give / Math.min(1, D.sh)) === 0) G.dropItem("shard", b.x, b.y, { v: 1, pull: 1, vx: 0, vy: 0 });
      }
      return n;
    };

    /* ---------- 点 ---------- */
    function addChain(v) {
      G.chain += v; G.mult = Math.min(8, 1 + Math.floor(G.chain / 20) * .1);
      if (G.mult > G.bestMult) { if (Math.floor(G.mult) > Math.floor(G.bestMult)) ev("multup", { v: Math.floor(G.mult) }); G.bestMult = G.mult; }
    }
    const addScore = (p) => { const v = Math.round(p * G.mult * D.score / 10) * 10; G.score += v; return v; };
    G.addScore = addScore;

    /* ---------- 敵にきずをつける ---------- */
    const M = (k) => G.mods[k] || 0;
    const baseDmg = 1 + up.main * .08 + (opt.core || 0) * .03; // 主砲の強化と、機体ごとの「芯」
    G.hurtFoe = function (e, dmg, x, y, kind) {
      if (e.dead || e.safe) { if (e.safe) ev("clink", { x, y }); return false; }
      if (e.y > TOP + e.r * .5) return false; // 画面の外の敵には当たらない
      let crit = false;
      if (M("crit") && kind !== "aoe" && prng() < [0, .12, .22, .32][M("crit")]) { dmg *= 3; crit = true; }
      if (M("close")) { const d = Math.hypot(e.x - P.x, e.y - P.y); dmg *= 1 + [0, .4, .7, 1][M("close")] * clamp(1 - (d - 70) / 240, 0, 1); }
      if (ship.id === "hayabusa") { const d = Math.hypot(e.x - P.x, e.y - P.y); dmg *= 1 + .5 * clamp(1 - (d - 70) / 220, 0, 1); }
      if (P.fury > 0) dmg *= 1.3;
      if (P.hot > 0 && G.reso.rDive) dmg *= 1.5;
      if (e.soft) dmg *= e.soft; // 時間がかかった親玉は、少しずつもろくなる
      if (e.armor) dmg *= e.armor;
      e.hp -= dmg; e.flash = 1; e.hitT = .06;
      ev("hit", { x, y, crit, k: kind });
      if (e.hp <= 0) { if (e.onZero && e.onZero(e)) return true; killFoe(e, crit); }
      return true;
    };
    function killFoe(e, crit) {
      if (e.dead) return; e.dead = true;
      const near = !e.boss && !e.part && Math.hypot(e.x - P.x, e.y - P.y) < 120;
      if (e.count && !e.part) { G.kills++; G.grow += e.r > 24 ? 3 : 1; }
      if (near) { G.nears++; addChain(4); } // 近くでたおすと、倍率が大きく伸びる
      const v = addScore(e.pt * (near ? 1.5 : 1));
      ev("boom", { x: e.x, y: e.y, r: e.r, type: e.type, boss: e.boss, part: e.part, v, near });
      G.dropShards(e.sh * (near ? 2 : 1), e.x, e.y, e.r);
      if (e.drop) for (const k of [].concat(e.drop)) G.dropItem(k, e.x, e.y, { vx: 0, vy: 70 });
      P.gauge = Math.min(100, P.gauge + (e.r > 24 ? 2 : .4) * gaugeRate());
      if (e.r >= 26 && !e.boss) { G.stop = Math.max(G.stop, .045); }
      // いなずま：近くの敵へ雷がとぶ
      if (M("thunder") && !e.noChain) bolt(e.x, e.y, [0, 1, 3, 5][M("thunder")], 14 * (1 + M("thunder") * .5));
      // 残り火：たおした敵が爆発する
      if (M("ember") && !e.noChain) {
        const R = [0, 55, 75, 95][M("ember")] * (crit && G.reso.rFire ? 1.6 : 1), dm = 14 + M("ember") * 8;
        ev("ember", { x: e.x, y: e.y, r: R });
        for (const f of G.foes) if (!f.dead && f !== e && Math.hypot(f.x - e.x, f.y - e.y) < R + f.r) { f.noChain = f.hp <= dm * 2; G.hurtFoe(f, dm * (crit && G.reso.rFire ? 2 : 1), f.x, f.y, "aoe"); }
        if (M("ember") >= 3) G.clearBullets(e.x, e.y, R * .8, 3);
      }
      // むずかしい では、大きめの敵が最後に撃ち返す
      if (D.back && !e.part && !e.boss && e.r > 16 && mayFire({ x: e.x, y: e.y })) G.ring(Object.assign({}, e, { dead: false }), 6, 120, 0, vis() * 6);
      if (e.onDie) e.onDie(e);
    }
    G.killFoe = killFoe;
    function bolt(x, y, n, dmg) {
      const used = new Set(); let cx = x, cy = y;
      for (let i = 0; i < n; i++) {
        let best = null, bd = 190;
        for (const f of G.foes) if (!f.dead && !f.safe && !used.has(f) && f.y < TOP) { const d = Math.hypot(f.x - cx, f.y - cy); if (d < bd) { bd = d; best = f; } }
        if (!best) break;
        used.add(best); ev("bolt", { x0: cx, y0: cy, x1: best.x, y1: best.y }); cx = best.x; cy = best.y;
        best.noChain = best.hp <= dmg * 3; G.hurtFoe(best, dmg, cx, cy, "aoe");
      }
    }

    /* ---------- 灯火解放（大技） ---------- */
    const gaugeRate = () => (1 + up.flare * .08) * (M("magnet") >= 2 ? 1.3 : 1);
    G.flare = function (auto) {
      if (P.gauge < 100 || G.state !== "play" || P.enter > 0) { if (!auto) ev("nogauge"); return false; }
      P.gauge = 0; G.flares++;
      ev("flare", { x: P.x, y: P.y, ship: ship.id, auto: !!auto });
      G.stop = .1;
      if (ship.id === "yoake") { if (G.core >= 3) P.fury = 5; P.inv = Math.max(P.inv, 1.8); G.wave1 = { weak: auto ? .5 : 1, x: P.x, y: P.y, r: 20, t: 0, hit: new Set() }; }
      else if (ship.id === "kasasagi") { P.inv = Math.max(P.inv, auto ? 1.6 : .8); G.bridge = auto ? 2 : G.core >= 3 ? 6 : 4; G.clearBullets(P.x, P.y, 90, 1); }
      else if (ship.id === "hayabusa") { P.inv = Math.max(P.inv, 1.9); G.beam = auto ? .8 : 1.7; G.clearBullets(P.x, P.y, 90, 1); }
      else { P.inv = Math.max(P.inv, auto ? 1.6 : .5); G.freeze = auto ? 1.6 : G.core >= 3 ? 5 : 3.5; if (auto) G.clearBullets(P.x, P.y, 120, 1); }
      return true;
    };
    function flareTick(dt) {
      const w = G.wave1;
      if (w) {
        w.t += dt; w.r += dt * 720; G.clearBullets(w.x, w.y, w.r, 1);
        for (const l of G.lasers) if (l.on && w.t < .2) l.t = l.warn + l.dur;
        for (const f of G.foes) if (!f.dead && !w.hit.has(f) && Math.hypot(f.x - w.x, f.y - w.y) < w.r + f.r) { w.hit.add(f); G.hurtFoe(f, 170 * w.weak * baseDmg, f.x, f.y, "aoe"); }
        if (w.r > 900) G.wave1 = null;
      }
      if (G.bridge > 0) {
        G.bridge -= dt; const y = P.y + 62;
        for (const b of G.bul) if (!b.dead) { const dx = b.x - P.x, dy = b.y - P.y, d = Math.hypot(dx, dy); if (d < 78 && d > 50 || Math.abs(b.y - y) < 12 && Math.abs(dx) < 150) { b.dead = true; ev("bpop", { x: b.x, y: b.y, k: b.k }); G.dropItem("shard", b.x, b.y, { v: 1, pull: 1, vx: 0, vy: 0 }); } }
        for (const f of G.foes) if (!f.dead && Math.abs(f.y - y) < f.r + 14 && Math.abs(f.x - P.x) < 160) G.hurtFoe(f, 260 * dt * baseDmg, f.x, f.y, "aoe");
      }
      if (G.beam > 0) {
        G.beam -= dt;
        for (const b of G.bul) if (!b.dead && Math.abs(b.x - P.x) < 42 && b.y > P.y - 10) { b.dead = true; ev("bpop", { x: b.x, y: b.y, k: b.k }); G.dropItem("shard", b.x, b.y, { v: 1, pull: 1, vx: 0, vy: 0 }); }
        for (const f of G.foes) if (!f.dead && Math.abs(f.x - P.x) < f.r + 34 && f.y > P.y) G.hurtFoe(f, 420 * dt * baseDmg, f.x, P.y > f.y ? f.y : f.y - f.r * .5, "aoe");
      }
      if (G.freeze > 0) G.freeze -= dt;
    }

    /* ---------- 自分が当たった ---------- */
    G.hurtPlayer = function (by) { // by=何に当たったか（調べもの用）
      if (P.inv > 0 || G.state !== "play" || P.enter > 0) return;
      if (P.shield > 0) {
        P.shield = 0; G.guards++; P.shieldT = [0, 22, 15, 10][M("shield")] || 20; P.inv = 1; ev("shieldbreak", { x: P.x, y: P.y });
        G.clearBullets(P.x, P.y, G.reso.rMoon ? 190 : 60, 2); return;
      }
      if (opt.auto !== false && P.gauge >= 100) { G.guards++; G.flare(true); return; }
      P.hp--; G.hits++; P.inv = 2.6; G.stop = .16; G.slowT = .5;
      G.chain = Math.floor(G.chain * .5); addChain(0);
      G.clearBullets(P.x, P.y, 230, 0);
      ev("hurt", { x: P.x, y: P.y, hp: P.hp, by });
      if (P.hp <= 0) { G.state = "down"; G.stateT = 0; ev("down", { x: P.x, y: P.y }); }
    };
    // もう一度灯す（1回だけ）
    G.revive = function () {
      G.revived++; P.hp = Math.min(2, P.max); P.inv = 3.5; P.gauge = 100; G.state = "play"; G.stateT = 0;
      G.clearBullets(0, 0, 2000, 0); G.lasers.length = 0; P.tx = 0; P.ty = BOT + H * .26; P.x = 0; P.y = BOT - 40; P.enter = .8; ev("revive");
    };

    /* ---------- 自分の弾を撃つ ---------- */
    function shoot(x, y, ang, spd, dmg, kind, o) {
      const s = { x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, ang, dmg: dmg * baseDmg, k: kind, r: 6, t: 0, hit: null, pierce: 0, home: 0, dead: false, spd };
      if (o) Object.assign(s, o); G.shots.push(s); return s;
    }
    const UP = Math.PI / 2;
    function playerFire(dt) {
      P.firing = G.state === "play" && P.enter <= 0 && !G.hush;
      if (!P.firing) return;
      const haste = 1 + [0, .15, .28, .4][M("rapid")], lv = P.plv, pw = [0, 1, 1.18, 1.36, 1.52, 1.7][lv];
      const y0 = P.y + 14;
      P.fireT -= dt * haste;
      while (P.fireT <= 0) {
        if (ship.id === "yoake") {
          P.fireT += .05; const n = lv >= 4 ? 4 : lv >= 2 ? 3 : 2, d = 5.1 * pw / n;
          for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2); shoot(P.x + o * 9, y0 - Math.abs(o) * 6, UP - o * (lv >= 3 ? .02 : .004), 1150, d, 0); }
        } else if (ship.id === "kasasagi") {
          P.fireT += .07; const n = 3 + Math.min(4, lv), d = 8.1 * pw / n;
          for (let i = 0; i < n; i++) { const o = (i / (n - 1) - .5); shoot(P.x + o * 22, y0 - Math.abs(o) * 14, UP - o * .74, 1000, d * .62, 1); }
          for (const s of [-1, 1]) shoot(P.x + s * 5, y0 + 6, UP, 1100, 3.0 * pw, 0); // まんなかの2発は、遠くの敵にもまっすぐ届く
        } else if (ship.id === "hayabusa") {
          P.fireT += .08; const d = 9.4 * pw; shoot(P.x, y0 + 8, UP, 1500, d * .8, 3, { pierce: 2, r: 8 });
          if (lv >= 3) { shoot(P.x - 9, y0 - 6, UP, 1300, d * .12, 0); shoot(P.x + 9, y0 - 6, UP, 1300, d * .12, 0); }
        } else {
          P.fireT += .16; const n = 2 + Math.floor(lv / 2) * 2, d = 11.2 * pw / n;
          for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2); shoot(P.x + o * 10, y0 - 8, UP - o * .28, 640, d, 2, { home: 9 }); }
        }
        ev("shot", { k: ship.id });
      }
      // ひろげ翼
      if (M("wide")) { P.sideT -= dt * haste; if (P.sideT <= 0) { P.sideT += .15; const l = M("wide"), pi = G.reso.rStar ? 2 : 0;
        for (const s of [-1, 1]) for (let i = 0; i < l; i++) shoot(P.x + s * 16, y0 - 10, UP - s * (.34 + i * .42 + (i > 1 ? .9 : 0)), 950, 2.7, 1, { pierce: pi }); } }
      // 追い羽根
      if (M("homing")) { P.homeT -= dt * haste; if (P.homeT <= 0) { P.homeT += .7; const n = M("homing") * 2, l = M("homing");
        for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; shoot(P.x + s * 12, P.y - 4, UP - s * (.9 + (i >> 1) * .35), 420, l > 2 ? 9.5 : 7.5, 2, { home: 8, feather: 1 }); } } }
      // つらぬき針
      if (M("pierce")) { P.needleT -= dt * haste; if (P.needleT <= 0) { P.needleT += .42; const n = M("pierce");
        for (let i = 0; i < n; i++) shoot(P.x + (i - (n - 1) / 2) * 24, y0 + 10, UP, 1600, n > 2 ? 11 : 9, 3, { pierce: 9, r: 8 }); } }
      // 子鳥
      const nc = [0, 1, 2, 4][M("chick")];
      while (P.chicks.length < nc) P.chicks.push({ x: P.x, y: P.y });
      if (nc) { P.chickT -= dt * haste; const go = P.chickT <= 0; if (go) P.chickT += .13;
        P.chicks.forEach((c, i) => { const s = nc === 1 ? 1 : i % 2 ? 1 : -1, row = i >> 1; const tx = P.x + s * (36 + row * 20), ty = P.y - 6 - row * 16 + Math.sin(G.t * 4 + i) * 3; c.x += (tx - c.x) * Math.min(1, dt * 11); c.y += (ty - c.y) * Math.min(1, dt * 11);
          if (go) { shoot(c.x, c.y + 8, UP, 1050, 2.3, 4); if (G.reso.rNest) shoot(c.x, c.y + 8, UP - s * .12, 1050, 2.3, 4); } }); }
      if (M("shield") && P.shield <= 0) { P.shieldT -= dt; if (P.shieldT <= 0) { P.shield = 1; ev("shieldup"); } }
    }

    /* ---------- 補給：3つのカプセルから、ふれた1つをもらう ---------- */
    G.offer = function (bonus) { // bonus=灯の芽から生まれた補給（しおりには数えない）
      const pool = Object.keys(YD.MODS).filter((k) => k === "cache" ? false : k === "heart" ? P.hp < P.max || (M("magnet") && !G.reso.rTorch) : M(k) < 3);
      const out = []; if (bonus === "boss") G.growN++; else if (bonus) { G.growN++; G.grow = Math.max(0, G.grow - G.need); G.need += 6; } else G.supN++;
      if (G.skipTo) { if (G.supN < G.skipTo) return; G.skipTo = 0; } // 続きから始める時：前に着いた補給の所まで、台本だけ進める
      while (out.length < 3 && pool.length) {
        const ws = pool.map((k) => {
          let w = k === "heart" ? (P.hp < P.max ? .9 : .3) : 1;
          if (M(k)) w *= 1.5; // もう持っている部品は、少し出やすい
          for (const r of YD.RESO) if (!G.reso[r.id] && r.need.includes(k) && !M(k) && r.need.some((n) => n !== k && M(n))) w *= 2; // 共鳴の相手も出やすい
          return w;
        });
        let s = prng() * ws.reduce((a, b) => a + b, 0), i = 0; while (i < ws.length - 1 && (s -= ws[i]) > 0) i++;
        out.push(pool.splice(i, 1)[0]);
      }
      while (out.length < 3) out.push("cache"); // 部品が全部そろったら、かけらの袋がならぶ
      if (!opt.resume || G.t > 0) G.clearBullets(0, 0, 2000, 1); // 補給が来ると、弾がかけらに変わる（札のうしろに弾がかくれないように）
      G.supply = { t: 0, picks: out, taken: -1, near: -1 };
      out.forEach((k, i) => G.dropItem("capsule", (i - (out.length - 1) / 2) * 112, TOP + 40, { mod: k, idx: i, vx: 0, vy: 0 }));
      ev("supply", { n: G.supN, bonus: !!bonus });
    };
    G.takeMod = function (k) {
      if (k === "heart") { P.hp = Math.min(P.max, P.hp + 1); G.mods.heart = 1; } else if (k === "cache") { G.dropShards(30, P.x, P.y + 60, 70); addScore(5000); P.gauge = Math.min(100, P.gauge + 25); } else G.mods[k] = Math.min(3, M(k) + 1);
      ev("mod", { k, lv: G.mods[k] || 1 });
      for (const r of YD.RESO) if (!G.reso[r.id] && r.need.every((n) => M(n))) { G.reso[r.id] = true; ev("reso", { r }); }
      if (k === "shield") P.shieldT = 0;
    };

    /* ---------- 1きざみ分の計算 ---------- */
    G.stepOnce = function (dt) {
      G.t += dt; G.stateT += dt;
      const playing = G.state === "play";
      // --- 自分 ---
      if (P.enter > 0) { P.enter -= dt; P.y = lerp(P.y, P.ty, 1 - Math.pow(.002, dt)); P.x = lerp(P.x, P.tx, 1 - Math.pow(.002, dt)); if (P.enter <= 0) { P.tx = P.x; P.ty = P.y; } }
      else if (G.state === "clear") { P.vy2 = (P.vy2 || 0) + dt * 420; if (G.stateT > 2.6) P.y += P.vy2 * dt; }
      else if (playing) {
        const dx = P.tx - P.x, dy = P.ty - P.y, d = Math.hypot(dx, dy), mx = ship.spd * dt, k = Math.min(1, dt * 42);
        let mvx = dx * k, mvy = dy * k; const m = Math.hypot(mvx, mvy); if (m > mx) { mvx *= mx / m; mvy *= mx / m; }
        P.x += mvx; P.y += mvy; P.vx = lerp(P.vx, mvx / dt, .12); P.vy = lerp(P.vy, mvy / dt, .12);
      }
      P.bank = lerp(P.bank, clamp(P.vx / 420, -1, 1), Math.min(1, dt * 12));
      if (P.inv > 0) P.inv -= dt; if (P.hot > 0) P.hot -= dt; if (P.fury > 0) P.fury -= dt;
      if (playing && G.grow >= G.need && !G.boss && !G.bossWarn && P.enter <= 0 && !(G.supply && G.supply.taken < 0) && G.t - (G.supT || 0) > 8) G.offer(true); // 前の補給から、8秒は空ける
      if (G.state !== "down" && G.state !== "over") playerFire(dt);
      flareTick(dt);

      // --- 台本 ---
      if (playing) tickCo(G.co, dt);

      // --- 敵 ---（フクロウの技の間は、ほとんど止まる）
      const fdt = G.freeze > 0 ? dt * .08 : dt;
      for (let i = 0; i < G.foes.length; i++) {
        const e = G.foes[i]; if (e.dead) continue;
        e.t += fdt; e.flash = Math.max(0, e.flash - dt * 9); if (e.hitT > 0) e.hitT -= dt;
        if (G.state !== "over") tickCo(e.co, fdt);
        e.px = e.x; e.py = e.y;
        if (e.parent) { const p = e.parent; if (p.dead) { killFoe(e); continue; } if (!e.free) { const c = Math.cos(p.ang), s = Math.sin(p.ang); e.x = p.x + e.ox * c - e.oy * s; e.y = p.y + e.ox * s + e.oy * c; } }
        if (e.tw) { const w = e.tw; w.t += fdt; const k = clamp(w.t / w.dur, 0, 1), q = w.ease === "in" ? k * k : w.ease === "out" ? 1 - (1 - k) * (1 - k) : w.ease === "lin" ? k : k * k * (3 - 2 * k); e.x = lerp(w.x0, w.x1, q); e.y = lerp(w.y0, w.y1, q); if (k >= 1) e.tw = null; }
        else if (!e.parent) { e.x += e.vx * fdt; e.y += e.vy * fdt; }
        if (e.mv) e.mv(e, fdt);
        if (!e.seen && e.y < TOP + 10 && Math.abs(e.x) < 190) e.seen = true;
        // 画面から出ていったら片付ける
        if (!e.boss && !e.part && (e.y < BOT - 70 || e.y > TOP + 260 || Math.abs(e.x) > 330) && e.t > 1) { e.dead = true; e.gone = true; continue; }
        // 体当たり
        if (playing && !e.soul && P.inv <= 0 && P.enter <= 0 && Math.hypot(e.x - P.x, e.y - P.y) < e.r * .62 + P.r) G.hurtPlayer(e.type);
      }

      // --- 自分の弾 ---
      const S = G.shots;
      for (let i = 0; i < S.length; i++) {
        const s = S[i]; s.t += dt;
        if (s.home) {
          let best = null, bd = 1e9;
          for (const f of G.foes) if (!f.dead && !f.safe && f.y < TOP + 5 && f.y > BOT) { const d = (f.x - s.x) * (f.x - s.x) + (f.y - s.y) * (f.y - s.y); if (d < bd) { bd = d; best = f; } }
          if (best && s.t > .08) { let da = Math.atan2(best.y - s.y, best.x - s.x) - s.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); const mt = s.home * dt * (1 + s.t * 1.5); s.ang += clamp(da, -mt, mt); }
          s.spd = Math.min(880, s.spd + dt * 700); s.vx = Math.cos(s.ang) * s.spd; s.vy = Math.sin(s.ang) * s.spd; if (s.t > 2.4) s.dead = true;
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.y > TOP + 24 || s.y < BOT - 30 || s.x > 205 || s.x < -205) { s.dead = true; continue; }
        for (const f of G.foes) {
          if (f.dead || f.soul) continue; const dx = f.x - s.x, dy = f.y - s.y, R = f.r + s.r + 1;
          if (dx * dx + dy * dy < R * R) {
            if (s.hit && s.hit.includes(f.id)) continue;
            if (!G.hurtFoe(f, s.dmg, s.x, s.y + 4, s.k) && !f.safe) continue;
            if (s.feather && G.reso.rFeather && rng() < .5) bolt(s.x, s.y, 2, 7);
            if (s.pierce > 0) { s.pierce--; (s.hit || (s.hit = [])).push(f.id); s.dmg *= .85; } else { s.dead = true; break; }
          }
        }
      }

      // --- 敵の弾 ---
      const B = G.bul, slowR = [0, 90, 110, 150][M("slow")], slowK = [1, .85, .75, .65][M("slow")], gr = ship.grazeR;
      for (let i = 0; i < B.length; i++) {
        const b = B[i]; if (b.dead) continue;
        let q = fdt; const px = b.x - P.x, py = b.y - P.y, d2 = px * px + py * py;
        if (slowR && d2 < slowR * slowR) q *= slowK;
        b.t += q;
        if (b.wait > 0) { b.wait -= q; if (b.wait > 0) { hitTest(b, d2); continue; } if (b.go) b.go(b); b.vx = Math.cos(b.ang) * b.s; b.vy = Math.sin(b.ang) * b.s; }
        if (b.fn) b.fn(b, q);
        if (b.acc) { b.s += b.acc * q; if (b.acc > 0 ? b.s > b.max : b.s < b.max) { b.s = b.max; b.acc = 0; } }
        if (b.tv) b.ang += b.tv * q;
        if (b.acc || b.tv || b.fn) { b.vx = Math.cos(b.ang) * b.s; b.vy = Math.sin(b.ang) * b.s; }
        b.x += b.vx * q; b.y += b.vy * q;
        if (b.y < BOT - 24 || b.y > TOP + 60 || b.x < -215 || b.x > 215) { b.dead = true; continue; }
        hitTest(b, d2);
      }
      function hitTest(b, d2) {
        if (!playing || P.enter > 0) return; const R = b.r + P.r;
        if (d2 < R * R) { if (P.inv <= 0) { b.dead = true; G.hurtPlayer("bullet" + b.k); } }
        else if (!b.gz && d2 < (gr + b.r) * (gr + b.r) && P.inv <= 0) {
          b.gz = true; G.grazes++; addChain(1.5); P.gauge = Math.min(100, P.gauge + 1.1 * gaugeRate()); G.score += Math.round(20 * G.mult); P.hot = .6; ev("graze", { x: (b.x + P.x) / 2, y: (b.y + P.y) / 2 });
          if (M("counter")) { const n = [0, 1, 3, 5][M("counter")]; for (let i = 0; i < n; i++) shoot(P.x, P.y, UP + (i - (n - 1) / 2) * .5, 500, 7, 5, { home: 10 }); }
        }
      }

      // --- 光線 ---
      for (const l of G.lasers) {
        if (l.e) { if (l.e.dead) { l.dead = true; continue; } l.x = l.e.x + l.ox; l.y = l.e.y + l.oy; }
        l.t += fdt; const was = l.on; l.on = l.t > l.warn && l.t < l.warn + l.dur;
        if (l.on && !was) ev("laser", { x: l.x, y: l.y, w: l.w, slash: l.slash });
        if (l.on) {
          l.ang += l.sweep * fdt;
          const dx = P.x - l.x, dy = P.y - l.y, c = Math.cos(l.ang), s = Math.sin(l.ang), al = dx * c + dy * s, pe = Math.abs(-dx * s + dy * c);
          if (al > (l.both ? -l.len : -4) && al < l.len && pe < l.w * .42 + P.r) G.hurtPlayer("laser");
        }
        if (l.t > l.warn + l.dur + .25) l.dead = true;
      }

      // --- 落とし物 ---
      const magR = 74 * (1 + up.magnet * .15) * (M("magnet") ? [1, 1.7, 2.2, 9][M("magnet")] : 1), all = G.state === "clear" || G.wave1 || G.allPull > 0;
      if (G.allPull > 0) G.allPull -= dt;
      for (const it of G.items) {
        it.t += dt; const dx = P.x - it.x, dy = P.y - it.y, d = Math.hypot(dx, dy) || 1;
        if (it.k === "capsule") {
          const su = G.supply; if (!su || su.taken >= 0) { it.dead = true; continue; }
          const rest = TOP - H * .43; it.y = it.t < .9 ? lerp(TOP + 40, rest, 1 - Math.pow(1 - it.t / .9, 2)) : it.t < 9 ? rest - (it.t - .9) * 5 : it.y - dt * 130;
          if (d < 34 && playing && it.t > .7) { su.taken = it.idx; G.supT = G.t; ev("take", { x: it.x, y: it.y, k: it.mod }); G.takeMod(it.mod); it.dead = true; }
          else if (it.y < BOT - 30) { it.dead = true; if (su.taken < 0) su.taken = 9; }
          continue;
        }
        if (it.k === "lantern") {
          it.y -= 46 * dt; it.x += Math.sin(it.t * 1.3 + it.x0) * 14 * dt;
          if (d < 58 && playing) { it.prog += dt / .55; if (it.prog >= 1) { it.dead = true; G.lamps++; const v = addScore(2000); addChain(10); P.gauge = Math.min(100, P.gauge + 8); ev("lamp", { x: it.x, y: it.y, v, n: G.lamps }); } } else it.prog = Math.max(0, it.prog - dt);
          if (it.y < BOT - 30) it.dead = true; continue;
        }
        const big = it.k !== "shard";
        if (!it.pull && playing && (d < (big ? 62 : magR) || (all && !big) ) && it.t > .22) it.pull = 1;
        if (it.pull) { it.pull += dt * 3.2; const sp = 300 + 520 * it.pull; it.vx = dx / d * sp; it.vy = dy / d * sp; it.x += it.vx * dt; it.y += it.vy * dt; }
        else { it.vx *= 1 - dt * 2.4; it.vy = Math.max(it.vy - 230 * dt, big ? -62 : -105); it.x += it.vx * dt; it.y += it.vy * dt; if (it.x > 172 || it.x < -172) { it.x = clamp(it.x, -172, 172); it.vx *= -.6; } }
        if (d < (it.pull ? 16 : 20) && (playing || G.state === "clear")) {
          it.dead = true;
          if (it.k === "shard") {
            G.shards += it.v; addChain(it.v); G.score += Math.round(10 * it.v * G.mult); P.gauge = Math.min(100, P.gauge + .22 * it.v * gaugeRate()); ev("shard", { v: it.v });
            if (G.reso.rTorch) { P.healN += it.v; if (P.healN >= 400) { P.healN -= 400; if (P.hp < P.max) { P.hp++; ev("heal", {}); } } }
          } else if (it.k === "feather") { if (P.plv < 5) { P.plv++; ev("power", { lv: P.plv }); } else { addScore(3000); addChain(20); ev("power", { lv: 6 }); } }
          else if (it.k === "heart") { if (P.hp < P.max) { P.hp++; ev("heal", {}); } else { P.gauge = Math.min(100, P.gauge + 30); addScore(2000); ev("heal", { full: 1 }); } }
        }
        if (it.y < BOT - 20) it.dead = true;
      }

      // --- いらなくなったものを片付ける ---
      sweep(G.foes); sweep(G.shots); sweep(G.bul); sweep(G.items); sweep(G.lasers);
      if (G.state === "play" && G.boss && G.boss.dead) G.boss = null;
    };
    function sweep(a) { let j = 0; for (let i = 0; i < a.length; i++) if (!a[i].dead) a[j++] = a[i]; a.length = j; }

    /* ---------- 1こま分（実際にすぎた時間）を進める ----------
       inp = { dx, dy 指が動いた量 / hold 指がふれているか / flare 大技 } */
    let acc = 0;
    G.update = function (real, inp) {
      real = Math.min(real, .05);
      if (inp && G.state === "play" && P.enter <= 0) {
        P.tx = clamp(P.tx + (inp.dx || 0), -168, 168); P.ty = clamp(P.ty + (inp.dy || 0), BOT + 26, TOP - 60);
        if (inp.flare) G.flare(false);
      }
      if (inp) { inp.dx = inp.dy = 0; inp.flare = false; }
      if (G.stop > 0) { G.stop -= real; return; }
      let want = 1;
      if (G.slowT > 0) { G.slowT -= real; want = .35; }
      else if (G.state === "play" && inp && !inp.hold && P.enter <= 0 && !opt.noSlow) want = .22; // 指をはなすと、時間がゆっくり
      if (G.bigSlow > 0) { G.bigSlow -= real; want = .25; }
      G.scale = lerp(G.scale, want, Math.min(1, real * (want > G.scale ? 9 : 16)));
      acc += real * G.scale; let n = 0;
      while (acc >= STEP && n++ < 14) { acc -= STEP; G.stepOnce(STEP); if (G.stop > 0) { acc = 0; break; } }
      if (n >= 14) acc = 0;
    };

    if (G.core >= 5) G.mods[{ yoake: "ember", kasasagi: "shield", hayabusa: "close", fukurou: "chick" }[ship.id]] = 1; // 芯が最大なら、部品を1つ持って出る
    if (opt.pace) G.pace = opt.pace;
    /* ---------- 続きから始める（補給の所が、しおりになる） ----------
       SAVE にならべた数字だけを書き出し、同じ数字を戻してから、台本をそこまで空送りする。 */
    const SAVE = ["score", "chain", "mult", "bestMult", "shards", "kills", "spawned", "hits", "guards", "grazes", "flares", "nears", "lamps", "lampsAll", "grow", "need", "growN", "mods", "reso", "revived", "modN", "bossN"], PS = ["hp", "plv", "gauge", "shield", "healN"];
    G.pack = () => { const o = { sup: G.supN, p: {} }; for (const k of SAVE) o[k] = G[k]; for (const k of PS) o.p[k] = P[k]; return JSON.parse(JSON.stringify(o)); };
    if (opt.resume) {
      const o = opt.resume, sp = G.spawn, di = G.dropItem, em = G.emit, ds = G.dropShards; G.skipTo = o.sup;
      G.spawn = () => ({ co: [], arg: {} }); G.dropItem = () => ({}); G.dropShards = () => {}; G.emit = () => {}; const g0 = opt.script ? opt.script(G) : YD.stageScript(G); let n = 0;
      while (G.skipTo && n++ < 200000) { G.boss = null; G.bossDead = true; if (g0.next().done) break; }
      G.spawn = sp; G.dropItem = di; G.dropShards = ds; G.emit = em; G.bossWarn = false; G.foes.length = 0; for (const k of SAVE) if (o[k] != null) G[k] = o[k]; Object.assign(P, o.p);
      G.items.length = 0; G.ev.length = 0; G.supN--; G.supply = null; G.offer(); const esc = G.co.slice(); G.co.length = 0; G.co.push({ g: g0, wait: 0, until: () => !G.supply || G.supply.taken >= 0 }, ...esc); return G;
    }
    // 面の台本を始める
    if (opt.script) G.run(opt.script(G)); else if (YD.stageScript) G.run(YD.stageScript(G));
    return G;
  };
})(globalThis.YD = globalThis.YD || {});
