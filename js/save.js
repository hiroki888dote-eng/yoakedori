/* =========================================================
   save.js … きろく（この端末の中だけに残る）と、毎日のお題
   ========================================================= */
"use strict";
(function (YD) {
  const KEY = "yoakedori.v1";
  const fresh = () => ({ v: 1, shards: 0, up: { main: 0, armor: 0, magnet: 0, flare: 0, feather: 0 }, ship: 0, stage: {}, daily: {}, days: [], endless: { wave: 0, score: 0 }, kills: {}, seen: {}, core: [0, 0, 0, 0], run: null, quest: null, runs: 0, diff: 1, set: { sens: 1.35, sfx: true, music: true, vib: true, shake: true, auto: true, sv: 1, mv: 1, thin: false, mute: false, side: "left", flash: true } });
  const merge = (s) => { const f = fresh(); return Object.assign(f, s, { up: Object.assign(f.up, s.up), set: Object.assign(f.set, s.set), endless: Object.assign(f.endless, s.endless) }); };
  let D = fresh();
  try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.v === 1) D = merge(s); } catch (e) { /* こわれていたら最初から */ }
  const S = YD.Save = { get d() { return D; } };
  S.write = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* 保存できない設定の時は、そのまま遊べるようにする */ } };
  S.reset = () => { const set = D.set; D = fresh(); D.set = set; S.write(); };

  // 機種を変える時の「引きつぎの文字」。中身は記録そのもの
  S.out = () => "YOAKE1." + btoa(unescape(encodeURIComponent(JSON.stringify(D))));
  S.load = (t) => { try { t = t.trim(); if (!t.startsWith("YOAKE1.")) return false; const o = JSON.parse(decodeURIComponent(escape(atob(t.slice(7))))); if (o.v !== 1 || typeof o.shards !== "number") return false; D = merge(o); S.write(); return true; } catch (e) { return false; } };
  // 面の記録。medals は [クリア, 無傷, 全救助, 90%撃破]
  S.st = (n, d) => D.stage[n + "-" + d] || { m: [0, 0, 0, 0], best: 0 };
  S.cleared = (n) => [0, 1, 2].some((d) => S.st(n, d).m[0]);
  S.stageOpen = (n) => n === 1 || S.cleared(n - 1);
  S.shipOpen = (i) => { const q = YD.SHIPS[i].need; return !q || S.cleared(q.stage); };
  S.medals = () => { let c = 0; for (const k in D.stage) c += D.stage[k].m.reduce((a, b) => a + b, 0); return c; };
  S.tier = (v, boss) => YD.goals(boss).filter((g) => v >= g).length; // 日替わりの点が、銅・銀・金のどこまで届いたか（0〜3）
  S.dailyOpen = () => S.cleared(1); S.endlessOpen = () => S.cleared(3);

  /* ---------- 毎日のお題：日付をもとに3つ選ぶ ---------- */
  const Q = [
    { id: "kill", n: 250, txt: "ヨムシを 250体 たおす" }, { id: "graze", n: 120, txt: "弾を 120回 かする" }, { id: "flare", n: 4, txt: "灯火解放を 4回 使う" },
    { id: "near", n: 40, txt: "近くで 40体 たおす" }, { id: "lamp", n: 8, txt: "ランタンを 8つ 助ける" }, { id: "mod", n: 7, txt: "補給を 7つ 受けとる" },
    { id: "boss", n: 2, txt: "親玉を 2体 たおす" }, { id: "reso", n: 1, txt: "共鳴を 1回 おこす" }, { id: "shard", n: 700, txt: "かけらを 700 集める" }, { id: "combo", n: 3, txt: "倍率を 3.0 まで上げる", max: true },
  ];
  S.quests = () => {
    const k = YD.dayKey(); if (!D.quest || D.quest.k !== k) { const r = YD.makeRng(k * 31 + 7); r(); const p = Q.map((_, i) => i), o = []; while (o.length < 3) o.push(p.splice(Math.floor(r() * p.length), 1)[0]); D.quest = { k, list: o.map((i) => ({ i, c: 0, got: false })), all: false }; S.write(); }
    return D.quest.list.map((q) => Object.assign({}, Q[q.i], q));
  };
  S.addQuest = (o) => { S.quests(); const done = []; for (const q of D.quest.list) { const d = Q[q.i], v = o[d.id] || 0, was = q.c >= d.n; q.c = d.max ? Math.max(q.c, v) : q.c + v; if (!was && q.c >= d.n) done.push(d.txt); } return done; };
  S.claim = (n) => { const q = D.quest.list[n]; if (!q || q.got || q.c < Q[q.i].n) return 0; q.got = true; let v = 80; if (D.quest.list.every((x) => x.got) && !D.quest.all) { D.quest.all = true; v += 120; } D.shards += v; S.write(); return v; };
  S.claimable = () => S.quests().some((q) => !q.got && q.c >= q.n);

  // 続けて遊んだ日数
  S.streak = () => { const s = new Set(D.days); let n = 0; const t = new Date(); if (!s.has(YD.dayKey(t))) t.setDate(t.getDate() - 1); while (s.has(YD.dayKey(t))) { n++; t.setDate(t.getDate() - 1); } return n; };
  S.playedToday = () => { const k = YD.dayKey(); if (!D.days.includes(k)) { D.days.push(k); if (D.days.length > 400) D.days.shift(); } };

  /* ---------- 1回遊び終わった時のまとめ ---------- */
  S.finish = (G) => {
    const o = G.opt, r = { shards: G.shards, bonus: 0, newBest: false, medals: [0, 0, 0, 0], had: [0, 0, 0, 0], unlock: [], quest: [] }, win = G.state === "clear"; D.runs++; if (!D.days.includes(YD.dayKey())) { S.playedToday(); r.streak = S.streak(); r.bonus += 30 + Math.min(7, r.streak) * 10; } // その日の1回目は、続けた日数ぶんのおまけ
    if (o.mode === "stage") {
      const k = o.stage + "-" + o.diff, st = D.stage[k] || { m: [0, 0, 0, 0], best: 0 }, before = YD.SHIPS.map((_, i) => S.shipOpen(i)), dw = S.dailyOpen(), ew = S.endlessOpen(); r.had = st.m.slice();
      if (win) { r.medals = [1, G.hits === 0 && !G.guards && !G.revived ? 1 : 0, G.lamps >= G.lampsAll ? 1 : 0, G.kills >= G.spawned * .9 ? 1 : 0]; r.bonus += 80 + o.stage * 20 + o.diff * 40; r.medals.forEach((m, i) => { if (m && !st.m[i]) { st.m[i] = 1; r.bonus += 60 * (1 + o.diff); } }); }
      if (G.score > st.best) { r.newBest = st.best > 0; st.best = G.score; } D.stage[k] = st;
      YD.SHIPS.forEach((s, i) => { if (!before[i] && S.shipOpen(i)) r.unlock.push({ t: "新しい機体", n: s.name, ship: i }); }); if (!dw && S.dailyOpen()) r.unlock.push({ t: "新しい遊び", n: "日替わり航路" }); if (!ew && S.endlessOpen()) r.unlock.push({ t: "新しい遊び", n: "夜どおし" });
    } else if (o.mode === "daily") { const d = D.daily[o.key] || { best: 0, n: 0, win: 0 }; d.n++; if (win && !d.win) { d.win = 1; r.bonus += 200; } const tr = S.tier(G.score, o.dailyBoss || YD.daily(o.key).boss); if (tr > (d.t || 0)) { r.bonus += 60 * (tr - (d.t || 0)); d.t = tr; } r.tier = tr; if (G.score > d.best) { r.newBest = d.best > 0; d.best = G.score; } D.daily[o.key] = d; const ks = Object.keys(D.daily); if (ks.length > 120) delete D.daily[ks[0]]; }
    else { if (G.wave > D.endless.wave) D.endless.wave = G.wave; if (G.score > D.endless.score) { r.newBest = D.endless.score > 0; D.endless.score = G.score; } r.bonus += G.wave * 12; }
    r.total = r.shards + r.bonus; D.shards += r.total;
    r.quest = S.addQuest({ kill: G.kills, graze: G.grazes, flare: G.flares, near: G.nears, lamp: G.lamps, mod: G.modN || 0, boss: G.bossN || 0, reso: Object.keys(G.reso).length, shard: G.shards, combo: G.bestMult }); S.write(); return r;
  };
})(globalThis.YD = globalThis.YD || {});
