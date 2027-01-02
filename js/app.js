/* =========================================================
   app.js … ぜんぶをつなぐ係（画面の切りかえ・指の操作・毎こまの進行）
   ========================================================= */
"use strict";
(function (YD) {
  const $ = (id) => document.getElementById(id), S = YD.Save, U = YD.UI, SN = YD.Sound, app = $("app"), ui = $("ui"), hud = $("hud"), cv = $("cv");
  let gfx, V, W = 390, HH = 844, H = 720, G = null, mode = "load", scr = "", hist = [], res = null, ship = S.d.ship, sel = 1, spec = null, shipX = 0, shipA = 0, tm = 0, opt = null, paused = false, ended = 0, cnt = 0, downT = 0;
  const pics = {}, inp = { dx: 0, dy: 0, hold: false, flare: false }, ENVS = YD.STAGES.map((s) => s.env);

  /* ---------- 画面の大きさ。横長の画面では、縦長のわくを中央に置く ---------- */
  const LV = [1, .85, .7, .55]; let q = 0; // 絵の細かさの段階（重い端末では自動で下げる）
  function resize() {
    HH = innerHeight; W = Math.min(innerWidth, Math.round(HH / 1.667)); app.style.width = W + "px"; app.style.height = HH + "px"; document.documentElement.style.fontSize = W / 390 * 16 + "px";
    H = YD.clamp(360 * HH / W, 600, 860); if (gfx) { const d = Math.min(devicePixelRatio || 1, 2); gfx.resize(Math.round(W * d), Math.round(HH * d), LV[q]); }
  }
  addEventListener("resize", resize);

  /* ---------- 重さの見はり：こまが遅れたら細かさを下げる。下げても速くならないなら元へもどす ---------- */
  let ft = 0, fn = 0, before = 0, giveUp = false;
  function watch(dt) {
    if (giveUp || dt > .2) return; ft += dt; if (++fn < 90) return; const a = ft / fn; ft = fn = 0;
    if (before) { if (a > before * .93) { q = a > .028 ? 2 : 0; giveUp = true; V.quality = LV[q]; resize(); return; } /* 省電力で毎秒30こまの時は、軽めのままにする */ before = 0; }
    if (a > .0212 && q < LV.length - 1) { before = a; q++; V.quality = LV[q]; resize(); }
  }

  /* ---------- 設定をそれぞれの係へ伝える ---------- */
  function applySet() { const o = S.d.set; SN.sfx = o.sfx && !o.mute; SN.music = o.music && !o.mute; /* 消音中は両方とも消す。もとの入・切は、おぼえたまま */
    $("app").classList.toggle("muted", !!o.mute); for (const b of document.querySelectorAll(".mu")) b.setAttribute("aria-pressed", !!o.mute);
     SN.sv = o.sv; SN.mv = o.mv; SN.vib = o.vib; SN.apply(); if (V) { V.shakeOn = o.shake; V.reduce = !o.flash; V.thin = o.thin; } hud.className = o.side === "left" ? "sideL" : "sideR"; }

  /* =========================================================
     画面の切りかえ
     ========================================================= */
  const show = (html) => { ui.innerHTML = html; };
  function go(name, back) {
    if (!back && scr && scr !== name) hist.push(scr); scr = name; mode = "menu"; spec = name === "spec" ? spec : null; hud.hidden = true; const top = ui.querySelector(".body"), y = top ? top.scrollTop : 0;
    if (name === "home") { hist = []; show(U.home(ship)); } else if (name === "stages") show(U.stages(sel)); else if (name === "hangar") show(U.hangar(ship)); else if (name === "box") { show(U.box(pics)); photo(); } else if (name === "spec") show(U.spec(spec)); else if (name === "daily") show(U.daily()); else if (name === "quest") show(U.quest()); else if (name === "set") show(U.set());
    const b = ui.querySelector(".body"); if (b && back === "same") b.scrollTop = y; else if (name === "stages") { const c = ui.querySelector(".sel"); if (c) c.scrollIntoView({ block: "nearest" }); }
    world(); SN.muffle(false); SN.play("menu");
  }
  const again = () => { go(scr, "same"); const s = ui.querySelector(".scr"); if (s) s.style.animation = "none"; };
  let wNow = "";
  function world() { const n = scr === "stages" ? ENVS[sel - 1] : scr === "spec" && spec ? U.homeOf(spec) : scr === "daily" ? ENVS[YD.daily(YD.dayKey()).stage - 1] : ENVS[(U.next() || YD.STAGES[0]).id - 1]; if (n !== wNow || G) { G = null; wNow = n; V.setWorld(n, 7); V.scroll = 900; V.fade = 0; V.dark = 0; V.deadBoss = null; V.waveSoon = 0; } }

  /* ---------- 標本箱の写真：1枚ずつ、すきまの時間に写す ---------- */
  function photo() {
    const k = U.bugs.find((k) => S.d.kills[k] && !pics[k]); if (!k || scr !== "box") { world(); return; }
    V.setWorld(U.homeOf(k), 3); V.scroll = 640; V.fade = 1; wNow = ""; const f = YD.FOES[k], s = f.boss ? 1.12 : 62 / f.r * (f.r > 20 ? .82 : .74); V.frame(null, 0, { H, speed: 0, litY: 60, dawn: .25, draw: (D) => foePose(D, k, 0, 0, s, .5, -.1) });
    const c = document.createElement("canvas"), w = f.boss ? 480 : 220, h = f.boss ? 270 : 190; c.width = w; c.height = h; const u = cv.width / 360, sw = f.boss ? 300 : 176, sh = sw * h / w; c.getContext("2d").drawImage(cv, cv.width / 2 - sw / 2 * u, cv.height / 2 - sh / 2 * u, sw * u, sh * u, 0, 0, w, h);
    pics[k] = c.toDataURL("image/jpeg", .86); const im = ui.querySelector(`[data-pic="${k}"]`); if (im) im.src = pics[k]; setTimeout(photo, 16);
  }
  function foePose(D, k, x, y, s, t, ry) { const e = { type: k, x, y, px: x, py: y, t, a: 0, b: YD.FOES[k].boss ? .6 : 0, hp: 1, max: 1, ang: 0, oo: .6, seg: 0, wob: 0, flash: 0 }; V.parts[k](e, YD.mtx(x, y, 0, 0, ry || 0, .1, s), 0); if (k === "b_mukade") for (let i = 1; i < 7; i++) { const sx = x + Math.sin(i * .7) * 26 * s, sy = y + i * 27 * s; V.parts.part({ ...e, type: "part", look: "seg", seg: i, x: sx, y: sy, t: t + i * .2 }, YD.mtx(sx, sy, -2, Math.cos(i * .7) * -.5, 0, .1, s), 0); } }

  /* =========================================================
     戦いを始める・終える
     ========================================================= */
  /* ---------- しおり：補給に着くたびに、戦いのとちゅうを記録する ----------
     アプリが急に閉じても、次に開いた時に「続きから」を選べる。 */
  function saveRun() { S.d.run = { o: { mode: opt.mode, stage: opt.stage, key: opt.key, seed: G.opt.seed, diff: G.opt.diff, ship: G.opt.ship, H: G.opt.H }, p: G.pack(), now: G.shards }; S.write(); }
  function keepRun() { if (mode === "play" && G && G.state === "play" && S.d.run) S.d.run.now = Math.max(S.d.run.now, G.shards); }
  function dropRun() { const r = S.d.run; if (r) { S.d.shards += r.now; S.d.run = null; S.write(); } }
  function sortie(o) {
    if (!o.resume) dropRun(); opt = o; const rs = o.resume, seed = rs ? rs.o.seed : o.mode === "daily" ? o.key : 100 + (Math.random() * 1e6 | 0), st = o.stage; hist = []; scr = ""; wNow = "";
    const base = { mode: o.mode, H, stage: st, diff: rs ? rs.o.diff : o.mode === "stage" ? S.d.diff : 1, ship: rs ? rs.o.ship : ship, up: S.d.up, seed, auto: S.d.set.auto, resume: rs && rs.p }; base.core = S.d.core[base.ship];
    if (o.mode === "daily") { const d = YD.daily(o.key); Object.assign(base, { ship: d.ship, core: 0, up: { main: 2, armor: 1, feather: 1 }, pace: d.wind.pace, tweak: d.wind.tweak, script: YD.dailyScript, dailyBoss: d.boss, key: o.key }); }
    if (o.mode === "endless") Object.assign(base, { script: YD.endlessScript });
    G = YD.createGame(base); if (!o.resume) G.modN = G.bossN = 0; V.setWorld(ENVS[(st - 1 + (o.mode === "endless" ? G.bossN || 0 : 0)) % 5], seed); V.scroll = 0; V.fade = 0; V.dark = 0; V.deadBoss = null; V.waveSoon = 0; V.hurt = V.flash = V.shake = 0; mode = "play"; wipe = 0; paused = false; res = null; ended = 0; downT = 0; inp.dx = inp.dy = 0; inp.hold = inp.flare = false; ptr.clear();
    show(""); hud.hidden = false; applySet(); hudReset(); mods(); SN.level = 1; SN.muffle(false); SN.play(o.mode === "endless" ? "s" + (1 + (Math.random() * 5 | 0)) : "s" + st); SN.fx("launch");
    const s = YD.STAGES[st - 1]; big(o.mode === "stage" ? `<div class="e">${s.en}</div><div class="j">${s.name}</div>` : o.mode === "daily" ? `<div class="e">DAILY ROUTE</div><div class="j">${YD.daily(o.key).wind.name}</div><div class="s">${YD.daily(o.key).wind.txt}</div>` : `<div class="e">ENDLESS NIGHT</div><div class="j">夜どおし</div>`);
  }
  function finish() { if (res) return; S.d.run = null; res = S.finish(G); mode = "result"; hud.hidden = true; show(U.result(G, res)); let t0 = performance.now(), n = 0; const el = $("rSc"), sc = G.score; (function f() { if (!el.isConnected) return; const k = Math.min(1, (performance.now() - t0) / 1100), e = 1 - Math.pow(1 - k, 3); el.textContent = U.num(Math.round(sc * e / 10) * 10); if (k < 1) requestAnimationFrame(f); })();
    res.medals.forEach((m, i) => { if (m || res.had[i]) setTimeout(() => { if (mode === "result") SN.fx("medal", { i: n++ }); }, 500 + i * 220); }); if (res.newBest) setTimeout(() => mode === "result" && SN.fx("best"), 1500); }
  function pause(on) { if (mode !== "play" || G.state !== "play" || cnt) return; if (on === paused) return; if (on) { paused = true; ptr.clear(); inp.hold = false; hud.hidden = true; show(U.pause(G)); SN.muffle(true); } }
  let cntT = 0;
  // 3・2・1 の間に置いた指も、おぼえておく（0になった瞬間から動かせる）
  function resume() { let n = 3; cnt = 1; ptr.clear(); inp.dx = inp.dy = 0; hud.hidden = false; show(U.count(n)); SN.fx("count"); const f = () => { if (--n) { show(U.count(n)); SN.fx("count"); cntT = setTimeout(f, 420); } else { cnt = 0; inp.dx = inp.dy = 0; paused = false; show(""); SN.muffle(false); } }; cntT = setTimeout(f, 420); }
  function cancelCount() { if (!cnt) return; clearTimeout(cntT); cnt = 0; paused = false; pause(true); }

  /* =========================================================
     ボタンの動作
     ========================================================= */
  const ACT = {
    cont() { const r = S.d.run; ACT.dlgx(); sortie(Object.assign({}, r.o, { resume: r })); }, nocont() { dropRun(); go("home"); },
    core(i) { const l = S.d.core[ship], c = YD.CORE.cost(l); if (!S.shipOpen(ship) || l >= YD.CORE.max || c > S.d.shards) return SN.fx("no"); S.d.shards -= c; S.d.core[ship]++; S.write(); SN.fx("reso"); again(); },
    share() { const d = YD.daily(opt.key), t = `ヨアケドリ　日替わり航路 ${Math.floor(opt.key / 100) % 100}/${opt.key % 100}「${d.wind.name}」\n${U.num(G.score)}点　${G.state === "clear" ? "渡りきった" : "とちゅうまで"}　最高倍率x${G.bestMult.toFixed(1)}`; if (navigator.share) navigator.share({ text: t }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => ACT.say("結果をコピーしました"), () => {}); },
    say(t) { ui.insertAdjacentHTML("beforeend", `<div class="tst">${t}</div>`); setTimeout(() => { const e = ui.querySelector(".tst"); if (e) e.remove(); }, 2000); },
    out() { ACT.dlgx(); ui.insertAdjacentHTML("beforeend", U.move(S.out())); }, into() { ACT.dlgx(); ui.insertAdjacentHTML("beforeend", U.move("")); }, copy() { const t = ui.querySelector("textarea"); t.select(); if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => ACT.say("コピーしました"), () => {}); }, load() { const t = ui.querySelector("textarea").value; if (S.load(t)) { ship = S.d.ship; applySet(); go("home"); ACT.say("記録を読みこみました"); } else ACT.say("この文字では読みこめません"); },
    // 消音の入・切。画面は作り直さず、絵だけを変える
    mute() { S.d.set.mute = !S.d.set.mute; S.write(); applySet(); SN.fx("tap"); },
    // はじめての時だけ、ムービーを見てから出撃する（スキップできる）
    first() { S.d.seen.first = 1; S.write(); movie(() => sortie({ mode: "stage", stage: 1 })); },
    opening() { movie(goHome); }, skip() { movieEnd(); },
    go(a) { go(a); }, back() { const h = hist.pop() || "home"; go(h, true); },
    ship(d) { ship = (ship + +d + 4) % 4; shipX = +d * 330; if (S.shipOpen(ship)) { S.d.ship = ship; S.write(); } again(); }, pick(i) { const d = +i - ship; if (!d) return; ACT.ship(d); shipX = Math.sign(d) * 330; },
    diff(i) { S.d.diff = +i; S.write(); again(); }, stage(i) { if (+i === sel) return ACT.sortie(); sel = +i; again(); },
    sortie() { if (!S.shipOpen(ship)) ship = S.d.ship; sortie({ mode: "stage", stage: sel }); }, endless() { if (!S.shipOpen(ship)) ship = S.d.ship; sortie({ mode: "endless", stage: 1 + (Math.random() * 5 | 0) }); }, daily() { const k = YD.dayKey(); sortie({ mode: "daily", key: k, stage: YD.daily(k).stage }); },
    buy(k) { const u = YD.UPS[k], l = S.d.up[k], c = u.cost(l); if (l >= u.max || c > S.d.shards) return SN.fx("no"); S.d.shards -= c; S.d.up[k]++; S.write(); SN.fx("buy"); again(); },
    spec(k) { spec = k; go("spec"); }, claim(i) { if (S.claim(+i)) { SN.fx("buy"); again(); } }, tog(k) { S.d.set[k] = !S.d.set[k]; S.write(); applySet(); again(); }, side(s) { S.d.set.side = s; S.write(); applySet(); again(); },
    reset() { ui.insertAdjacentHTML("beforeend", U.dlg("記録をすべて消しますか？", "メダル・かけら・強化・標本箱が、はじめの状態にもどります。元にはもどせません。", "消す", "reset2")); }, reset2() { S.reset(); ship = 0; sel = 1; for (const k in pics) delete pics[k]; go("home"); }, dlgx() { const d = ui.querySelector(".dlg"); if (d) d.remove(); },
    resume, retry() { const o = Object.assign({}, opt, { resume: null }); if (mode === "play") { S.d.run = null; S.finish(G); } sortie(o); }, quit() { if (mode === "play") { S.d.run = null; S.finish(G); } goHome(); }, "quit!"() { goHome(); }, revive() { G.revive(); hud.hidden = false; show(""); downT = 0; }, giveup() { G.state = "over"; finish(); },
    next() { sel = Math.min(5, opt.stage + 1); sortie({ mode: "stage", stage: sel }); }, ending() { mode = "ending"; V.setWorld("city", 3); V.scroll = 0; V.fade = 0; endT = 0; show(U.ending()); SN.play("clear"); }, tohangar() { goHome(); go("hangar"); }, no() { SN.fx("no"); },
  };
  /* =========================================================
     オープニングムービー（絵は movie.js、音は sound/opening.m4a）
     ========================================================= */
  const mv = $("mv"); let film = null, mvT = 0, mvOn = false, mvNext = null, mvQ = null, mvData = null, mvId = 0, mvSnd = null;
  const mvFetch = () => mvData || (mvData = fetch("sound/opening.m4a").then((r) => r.ok ? r.arrayBuffer() : null).catch(() => null));
  async function movie(next) {
    const id = ++mvId, late = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]), dead = () => id !== mvId || mode !== "movie"; mvNext = next; mvOn = false; mvT = 0; mode = "movie"; SN.play(null); SN.muffle(false); hud.hidden = true; show(U.movie()); mv.hidden = false; mvSize(); applySet(); mv.style.background = "#000"; await new Promise((r) => setTimeout(r, 60)); if (dead()) return;
    // はじめに全部の場面を1回ずつかいておく（途中で引っかからないように）。その間は黒い画面
    if (!film) { film = YD.createMovie(gfx, V); await late(film.ready(), 1500); for (const s of film.shots) { if (dead()) return; film.draw(s[0] + .6, mv.getContext("2d"), W / HH); mv.getContext("2d").clearRect(0, 0, mv.width, mv.height); await new Promise((r) => setTimeout(r)); } }
    const ab = await late(mvFetch(), 4000), snd = ab ? await late(SN.filmLoad(ab.slice(0)), 3000) : null; if (dead()) return; // 音が間に合わなければ、絵だけで始める
    mvQ = { q, giveUp, n: 0 }; film.reduce = V.reduce; film.shake = V.shakeOn; mv.style.background = ""; mvT = 0; mvOn = true; mvSnd = snd; SN.filmPlay(snd, 0);
  }
  function mvSize() { mv.width = cv.width; mv.height = cv.height; }
  function movieFrame(raw, dt) {
    if (!mvOn || document.hidden) return; const a = SN.filmTime(); mvT += raw > .25 ? .016 : raw; if (a != null && a > 0) mvT += Math.abs(a - mvT) > .12 ? a - mvT : (a - mvT) * .06; // 絵を、音の進みに合わせる
    if (mv.width !== cv.width || mv.height !== cv.height) mvSize(); film.lite = q >= 2; film.draw(mvT, mv.getContext("2d"), W / HH); watch(raw); if (mvT >= film.dur - .05) movieEnd();
  }
  function movieEnd() { if (mode !== "movie") return; mvId++; mvOn = false; SN.filmStop(); mv.hidden = true; if (mvQ) { q = mvQ.q; giveUp = mvQ.giveUp; before = ft = fn = 0; V.quality = LV[q]; resize(); mvQ = null; } wNow = ""; V.fade = 0; const n = mvNext; mvNext = null; n(); }

  function goHome() { paused = false; const n = U.next(); if (n) sel = n.id; go("home"); }
  ui.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (!b || b.disabled) return; const [a, v] = b.dataset.a.split(":"); if (a !== "no" && a !== "buy") SN.fx(a === "back" || a === "dlgx" ? "back" : "tap"); ACT[a](v); });
  ui.addEventListener("input", (e) => { if (e.target.dataset.set) { S.d.set[e.target.dataset.set] = +e.target.value; S.write(); applySet(); if (e.target.dataset.set === "sv") SN.fx("tap"); } });
  // ホームと格納庫では、横にはらうと機体が変わる
  let sw = null; ui.addEventListener("pointerdown", (e) => { sw = e.target.closest("#swipe") ? { x: e.clientX, d: 0 } : null; }); addEventListener("pointermove", (e) => { if (sw && mode === "menu") { sw.d = e.clientX - sw.x; shipX = sw.d * 360 / W; } }); addEventListener("pointerup", () => { if (sw && Math.abs(sw.d) > 45) ACT.ship(sw.d < 0 ? 1 : -1); sw = null; });

  /* =========================================================
     戦いの操作：指が動いた分だけ、機体も動く（どこをさわってもよい）
     ========================================================= */
  const ptr = new Map(); let lead = null;
  cv.addEventListener("pointerdown", (e) => {
    if (mode !== "play" || (paused && !cnt)) return; if (G.state === "clear") { if (V.waveOn && ended > 4.5) finish(); return; } e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* 古いブラウザ */ } 
    if (ptr.size >= 1 && ptr.has(lead)) { if (!paused) flare(); } else { lead = e.pointerId; }
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); inp.hold = true;
  });
  cv.addEventListener("pointermove", (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const k = 360 / W * S.d.set.sens, dx = (e.clientX - p.x) * k, dy = -(e.clientY - p.y) * k; p.x = e.clientX; p.y = e.clientY; if (e.pointerId !== lead) return; inp.dx += dx; inp.dy += dy; tut.move += Math.abs(dx) + Math.abs(dy);
  });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; if (e.pointerId === lead) lead = ptr.size ? ptr.keys().next().value : null; inp.hold = ptr.size > 0; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  const flare = (soft) => { if (G && G.P.gauge >= 100) inp.flare = true; else if (!soft) inp.flare = true; };
  $("bFlare").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); if (mode === "play" && !paused) flare(); }); $("bPause").addEventListener("click", () => pause(true));
  $("bMute").innerHTML = U.mute().replace(/^<button[^>]*>|<\/button>$/g, ""); $("bMute").addEventListener("click", () => ACT.mute());
  const key = {}; addEventListener("keydown", (e) => { key[e.code] = true; if (mode === "movie" && e.code === "Escape") movieEnd(); if (mode === "play") { if ((e.code === "KeyX" || e.code === "Space") && !e.repeat && !paused) flare(); if (e.code === "Escape" && !e.repeat) paused && !cnt ? resume() : pause(true); if (/Arrow|Space/.test(e.code)) e.preventDefault(); } }); addEventListener("keyup", (e) => { key[e.code] = false; }); addEventListener("blur", () => { for (const k in key) key[k] = false; });
  function keys(dt) { const x = (key.ArrowRight || key.KeyD ? 1 : 0) - (key.ArrowLeft || key.KeyA ? 1 : 0), y = (key.ArrowUp || key.KeyW ? 1 : 0) - (key.ArrowDown || key.KeyS ? 1 : 0); if (x || y) { const v = (key.ShiftLeft || key.ShiftRight ? 150 : 330) * dt / (x && y ? 1.414 : 1); inp.dx += x * v; inp.dy += y * v; tut.move += v; keyT = 1.2; } keyT -= dt; if (keyT > 0 || key.ShiftLeft) inp.hold = true; else if (!ptr.size) inp.hold = false; } let keyT = 0;

  /* =========================================================
     戦っている時の表示（変わった所だけ書きかえる）
     ========================================================= */
  YD.met = (b) => (S.d.kills[b] || 0) > 0; // 日替わりに出てよい親玉（もう会った相手だけ）
  const last = {}, tut = { move: 0, step: "" }; const set = (id, k, v, f) => { if (last[k] !== v) { last[k] = v; f($(id), v); } };
  function hudReset() { for (const k in last) delete last[k]; for (const id of ["hCaps", "hToast", "hBig", "hHint", "hMods"]) $(id).innerHTML = ""; $("hRadio").className = "radio"; $("hHint").className = "hint"; radio.q.length = 0; radio.t = 0; tut.move = 0; tut.step = ""; tut.t = 0; $("hBoss").hidden = true; }
  function hudTick(dt) {
    const P = G.P; set("hScore", "sc", G.score, (e, v) => { e.textContent = U.num(v); }); set("hMult", "mu", G.mult.toFixed(1), (e, v) => { e.textContent = "x" + v; });
    set("hHp", "hp", P.hp + "/" + P.max, (e) => { e.innerHTML = Array.from({ length: P.max }, (_, i) => `<i class="${i < P.hp ? "" : "e"}"><svg viewBox="0 0 20 19"><path d="M10 18C1 12 0 7 2.500 4C5 1.500 8.500 2.500 10 5.500C11.500 2.500 15 1.500 17.500 4C20 7 19 12 10 18Z"/></svg></i>`).join(""); e.classList.toggle("low", P.hp === 1); }); set("hPlv", "pl", P.plv, (e, v) => { e.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < v ? "o" : ""}"></i>`).join(""); });
    set("hGauge", "ga", Math.floor(P.gauge), (e, v) => { e.style.strokeDasharray = v + " 100"; }); set("bFlare", "fu", P.gauge >= 100, (e, v) => { e.classList.toggle("full", v); if (v) SN.fx("full"); });
    const b = G.boss; set("hBoss", "bo", b ? b.type || "b" : "", (e, v) => { e.hidden = !v; if (v) $("hBossName").textContent = YD.FOES[v] ? YD.FOES[v].name : ""; }); if (b) { set("hBossBar", "bh", Math.max(0, Math.round(b.hp / b.max * 200) / 200), (e, v) => { e.style.transform = `scaleX(${v})`; }); set("hBossPips", "bp", b.phase + "/" + b.phases, (e) => { e.innerHTML = Array.from({ length: b.phases }, (_, i) => `<i class="${i < b.phase ? "x" : ""}"></i>`).join(""); }); }
    // 機体や弾が解放ボタンの下に来たら、ボタンをうすくする
    const bx = S.d.set.side === "left" ? -140 : 140; set("bFlare", "dim", P.y < G.BOT + 95 && Math.abs(P.x - bx) < 62, (e, v) => { e.style.opacity = v ? .3 : 1; });
    // 補給の札：カプセルのすぐ下について動く
    const su = G.supply, on = su && su.taken < 0; if (on) { const cs = G.items.filter((i) => i.k === "capsule"); if (last.su !== su) { last.su = su; $("hCaps").innerHTML = su.picks.map((k, i) => cap(k, i)).join(""); } su.near = -1; let nd = 75; for (const c of cs) { const d = Math.hypot(c.x - P.x, c.y - P.y); if (d < nd) { nd = d; su.near = c.idx; } } for (const c of cs) { const e = $("hCaps").children[c.idx]; if (e) { e.style.left = (c.x + 180) / 360 * W + "px"; e.style.top = (G.TOP - c.y + 30) / G.H * HH + "px"; e.classList.toggle("n", su.near === c.idx); /* 機体や敵の弾が札のうしろに来たら、うすくする */ const hit = (o) => Math.abs(o.x - c.x) < 58 && o.y < c.y - 22 && o.y > c.y - 110; e.classList.toggle("dim", hit(P) || G.bul.some(hit)); } } } else if (last.su) { last.su = null; $("hCaps").innerHTML = ""; } set("hud", "sp", !!on, (e, v) => hud.classList.toggle("sup", v)); set("hGrow", "gr", Math.min(1, G.grow / G.need).toFixed(2), (e, v) => { e.style.transform = `scaleX(${v})`; });
    radioTick(dt); tutTick(dt);
  }
  const cap = (k) => { const m = YD.MODS[k], l = G.mods[k] || 0, r = YD.RESO.find((r) => !G.reso[r.id] && !l && r.need.includes(k) && r.need.some((n) => n !== k && G.mods[n])); return `<div><b>${m.name}</b>${m.once ? "" : `<span class="lv">${[0, 1, 2].map((i) => `<i class="${i < l ? "o" : i === l ? "n" : ""}"></i>`).join("")}</span>`}<small>${m.s[m.once ? 0 : Math.min(l, 2)]}</small>${r ? `<u>共鳴 ${r.name}</u>` : ""}</div>`; };
  function mods() { $("hMods").innerHTML = ""; for (const k in G.mods) if (k !== "heart") { const s = document.createElement("span"); if (YD.RESO.some((r) => G.reso[r.id] && r.need.includes(k))) s.className = "r"; s.appendChild(YD.icon(k, 40, "#ffe2ae")); s.insertAdjacentHTML("beforeend", `<em>${[0, 1, 2].map((i) => `<b class="${i < G.mods[k] ? "o" : ""}"></b>`).join("")}</em>`); $("hMods").appendChild(s); } }
  const toast = (h) => { $("hToast").innerHTML = `<div>${h}</div>`; }, big = (h, c) => { quiet = 2.6; /* 大きな題字の間は、会話を後まわしにする */ if (radio.t > 0) radio.t = Math.min(radio.t, .01); $("hBig").innerHTML = `<div class="${c || ""}">${h}</div>`; };
  const pop = (id) => { const e = $(id); e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); };

  /* ---------- 無線（会話）：戦いを止めずに流れる ---------- */
  const radio = { q: [], t: 0 }; let quiet = 0;
  function radioTick(dt) { quiet -= dt; if (radio.t <= 0 && (quiet > 0 || (G.supply && G.supply.taken < 0) || (G.boss && G.boss.t < 3))) return; if (radio.t > 0) { radio.t -= dt; if (radio.t <= 0) $("hRadio").classList.remove("on"); } else if (radio.q.length && (radio.t -= dt) < -.25) { const m = radio.q.shift(), w = YD.WHO[m.who]; $("hRadio").innerHTML = `<div class="f">${YD.face(m.who)}</div><p><b>${w.name}</b>${m.txt}</p>`; $("hRadio").classList.add("on"); radio.t = 2 + m.txt.length * .085; } }

  /* ---------- 遊び方の案内：1つずつ、その場面が来た時だけ ---------- */
  const hint = (k, h) => { if (tut.step === k) return; tut.step = k; if (h) $("hHint").innerHTML = h; $("hHint").classList.toggle("on", !!h); }, seen = S.d.seen;
  function tutTick(dt) {
    const s = S.d.seen, P = G.P; tut.t = (tut.t || 0) + dt; if (P.enter > 0) return; if (G.supply && G.supply.taken < 0 && s.sup) { hint(""); return; } // 補給の間は、案内を引っこめる
    if (!s.move && !(G.supply && G.supply.taken < 0)) { hint("move", '<div class="hand"></div>なぞった分だけ、動く<br><small>弾はひとりでに出る</small>'); if (tut.move > 420) { s.move = 1; S.write(); hint(""); tut.t = 0; } return; }
    if (G.supply && G.supply.taken < 0 && !s.sup) { hint("sup", "ほしい部品に、ふれる"); tut.sup = 1; return; } if (tut.sup && !s.sup) { s.sup = 1; S.write(); hint(""); return; }
    if (P.gauge >= 100 && !s.flare) { hint("flare", "灯火解放の準備ができた<br><small>光るボタンか、2本目の指でふれる</small>"); return; } if (G.flares && !s.flare) { s.flare = 1; S.write(); hint(""); return; }
    if (!s.slow && !inp.hold && G.scale < .5) { hint("slow", "指をはなすと、時間がゆっくりになる"); tut.sl = (tut.sl || 0) + dt; if (tut.sl > 2.5) { s.slow = 1; S.write(); hint(""); } return; } hint("");
  }

  /* ---------- できごとを、絵・音・表示へ配る ---------- */
  function events() {
    for (let i = 0; i < G.ev.length; i++) {
      const e = G.ev[i]; V.on(e, G); SN.on(e);
      switch (e.t) {
        case "say": radio.q.push(e); break;
        case "boom": if (!e.part && !e.boss && YD.FOES[e.type]) S.d.kills[e.type] = (S.d.kills[e.type] || 0) + 1; break;
        case "warning": { const f = YD.FOES[e.type]; big(`<div class="bandw"><div class="e">WARNING</div><div class="j">${f.name}</div><div class="s">${f.title}</div></div>`); SN.play("boss"); break; }
        case "clear": hud.classList.add("end"); radio.q.length = 0; break;
        case "last": big(`<div class="j w">夜の花</div>`); SN.play("last"); break;
        case "warnmsg": toast(e.txt); break;
        case "supply": if (!e.bonus) saveRun(); else SN.fx("reso"); break;
        case "mod": G.modN++; mods(); if (e.k !== "heart") toast(`<b>${YD.MODS[e.k].name}</b>　${YD.MODS[e.k].txt[e.lv - 1]}`); break;
        case "reso": mods(); big(`<div class="e">RESONANCE</div><div class="j">${e.r.name}</div><div class="s">${e.r.txt}</div>`); break;
        case "multup": pop("hMult"); break;
        case "power": toast(e.lv > 5 ? "弾は最大。かわりに点" : "弾が強くなった"); break;
        case "heal": if (!e.full) toast("ハートが1つもどった"); break;
        case "lamp": toast(`${e.n}人目を助けた`); break;
        case "wave": big(`<div class="e">WAVE</div><div class="j num">${e.n}</div>`); break;
        case "flare": big(`<div class="j">${G.ship.flare}</div>${e.auto ? '<div class="s">自動で守った</div>' : ""}`); break;
        case "bossdown": G.bossN++; S.d.kills[e.type] = (S.d.kills[e.type] || 0) + 1; if (G.opt.mode === "endless") { const n = (G.opt.stage - 1 + G.bossN) % 5; const g0 = G; SN.play("s" + (n + 1)); setTimeout(() => { if (G === g0 && mode === "play") { wipe = 1; wipeTo = ENVS[n]; } }, 2600); } else SN.play(null); break;
      }
    } G.ev.length = 0;
  }

  /* =========================================================
     毎こまの進行
     ========================================================= */
  let endT = 0, prev = 0, wipe = 0, wipeTo = "";
  function frame(now) {
    requestAnimationFrame(frame); const raw = (now - prev) / 1000; prev = now; const dt = Math.min(.05, Math.max(0, raw)); tm += dt; if (!V) return; if (wipe) { V.fade -= dt * 2.4; if (V.fade <= 0) { V.fade = 0; wipe = 0; if (mode === "play") V.setWorld(wipeTo, 7); } } else V.fade = Math.min(1, V.fade + dt * 2.4);
    if (mode === "movie") movieFrame(raw, dt);
    else if (mode === "play" && G) { keys(dt); if (YD.app.auto && !paused) YD.app.auto(G, inp); // auto は試験用（ふだんは空）
      if (!paused) { G.update(dt, inp); events(); const n = G.foes.length; SN.level = G.boss ? 3 : Math.min(3, 1 + (G.supN > 1 ? 1 : 0) + (n > 8 ? 1 : 0)); } V.frame(G, paused ? 0 : dt); hudTick(paused ? 0 : dt); watch(raw);
      if (G.state === "down" && !paused && !downT) downT = tm; if (downT && tm - downT > 1.3 && G.state === "down") { downT = tm + 1e9; if (G.opt.mode === "stage" && !G.revived) { hud.hidden = true; show(U.down(G)); } else { G.state = "over"; finish(); } }
      if (G.state === "clear") { ended += dt; if (ended > 7.6) finish(); } }
    // 結末：夜が明けていく街の上を、ヨアケドリが帰っていく
    else if (mode === "ending") { endT += dt; const y = -H * .3 + Math.sin(tm * .9) * 10, x = Math.sin(tm * .45) * 46; V.frame(null, dt, { H, speed: 90, litY: H, dawn: Math.min(.8, .1 + endT / 18), draw: (D, SP, UV) => { SP(1, UV.glow, x, y, -30, 260, 260, 0, 1, .6, .25, .3, 1); D(YD.SHIPS[G.opt.ship].id, YD.mtx(x, y, 20, 0, -Math.cos(tm * .45) * .3, -.3, 2), 0, 0, .34); } }); }
    else if (mode === "result") { G.update(dt, inp); G.ev.length = 0; V.frame(G, dt); }
    else if (mode === "menu" && scr !== "box") { shipX = Math.abs(shipX) < .5 ? 0 : sw ? shipX : shipX * Math.exp(-dt * 9); V.frame(null, dt, menuView()); }
    else if (mode === "first") V.frame(null, dt, menuView());
  }
  // メニューの後ろの絵
  function menuView() {
    if (scr === "spec" && spec) { const f = YD.FOES[spec], s = f.boss ? 2.1 : 74 / f.r; return { H, speed: 24, litY: 100, dawn: .2, draw: (D) => foePose(D, spec, 0, H * .15, spec === "b_mukade" ? 1.5 : s, tm, Math.sin(tm * .8) * .55) }; }
    // 機体は、画面のあいている所（#swipe）のまんなかに置く。小さい画面では機体も小さく
    const hg = scr === "hangar", bx = ui.querySelector("#swipe"), r = bx && bx.getBoundingClientRect(), cy = r ? H / 2 - (r.top + r.height / 2) / HH * H : -H * .02, fit = r ? Math.min(1, r.height / HH * H / 210) : 1, no = scr === "home" || hg || mode === "first"; return { H, speed: 46, litY: hg ? H * .3 : -10, dawn: .16, draw: no ? (D, SP, UV) => { const id = YD.SHIPS[mode === "first" ? 0 : ship].id, y = cy + Math.sin(tm * 1.4) * 5, s = 2.6 * fit, a = Math.sin(tm * .7) * .3 + shipX * .004; SP(1, UV.glow, shipX, y, -30, 300, 300, 0, 1, .6, .25, .12, 1); D(id, YD.mtx(shipX, y, 20, -shipX * .001, a, -.42 + Math.sin(tm * .5) * .08, s), 0, 0, .7); } : null };
  }

  /* ---------- アプリが裏に回ったら止める ---------- */
  document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelCount(); pause(true); keepRun(); S.write(); SN.suspend(); } else SN.resume(); });
  addEventListener("pagehide", () => { keepRun(); S.write(); }); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // 記録を消えにくくするお願い
  for (const t of ["pointerdown", "pointerup", "keydown"]) addEventListener(t, SN.unlock, true); addEventListener("contextmenu", (e) => e.preventDefault()); document.addEventListener("gesturestart", (e) => e.preventDefault()); document.addEventListener("touchmove", (e) => { if (!e.target.closest(".body,.pm,input")) e.preventDefault(); }, { passive: false });
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); keepRun(); S.write(); setTimeout(() => location.reload(), 400); });

  /* =========================================================
     はじまり：形と絵を作りながら、読みこみの線をのばす
     ========================================================= */
  async function boot() {
    document.querySelector("#load .lg").innerHTML = YD.logo(); resize(); const nap = () => new Promise((r) => setTimeout(r)); try { await document.fonts.load("40px YoakeNum", "0123"); } catch (e) { /* 字体がなくても遊べる */ }
    try { gfx = YD.createGfx(cv); } catch (e) { $("load").innerHTML = "<p>この端末では、3Dの絵を出せませんでした。<br>別のブラウザか、新しい端末でおためしください。</p>"; return; }
    let n = 0, t = performance.now(); for (const k of YD.buildModels()) { gfx.addMesh(k, YD.MODELS[k]); n++; if (performance.now() - t > 24) { $("loadBar").style.width = Math.min(92, n / 72 * 92) + "%"; await nap(); t = performance.now(); } }
    gfx.setAtlas(YD.buildAtlas()); gfx.setNoise(YD.buildNoiseTex()); $("loadBar").style.width = "100%"; V = YD.createView(gfx); V.onDawn = () => { SN.fx("dawn"); SN.play("clear"); big(G.opt.mode === "stage" ? `<div class="j">灯台が、ともった</div>` : `<div class="j">夜が明けた</div>`); }; resize(); applySet(); $("flareIc").appendChild(YD.icon("lamp", 72, "#ffe2ae")); const nx = U.next(); sel = nx ? nx.id : 1; if (!S.shipOpen(ship)) ship = 0;
    if (S.d.seen.first) { go("home"); if (S.d.run) { const r = S.d.run, n = r.o.mode === "stage" ? YD.STAGES[r.o.stage - 1].name : r.o.mode === "daily" ? "日替わり航路" : "夜どおし"; if (r.o.mode === "daily" && r.o.key !== YD.dayKey()) dropRun(); else ui.insertAdjacentHTML("beforeend", U.dlg("続きから飛びますか？", `「${n}」のとちゅうで終わっています。最後の中つぎ地点から、その時の部品と点のまま始められます。`, "続きから", "cont", "nocont", "やめて港へ")); } } else { scr = "first"; world(); mode = "first"; show(U.first()); SN.play("menu"); mvFetch(); }
    prev = performance.now(); requestAnimationFrame(frame); $("load").classList.add("off"); setTimeout(() => $("load").remove(), 700); addEventListener("resize", () => { if (innerWidth > innerHeight && innerHeight < 480) pause(true); }); YD.app = { get G() { return G; }, get mvT() { return mvOn ? mvT : -1; }, seek(t) { mvT = t; SN.filmPlay(mvSnd, t); }, // 試験用：ムービーの時刻を見る・とばす
      V, gfx, go, sortie, S, get q() { return q; }, inp, get mode() { return mode; },
      // 試験用：その秒まで計算だけ早送りする（god=1なら、たおれない）
      ff(t) { let n = 0; while (G.t < t && G.state === "play" && n++ < 40000) { if (YD.app.auto) YD.app.auto(G, inp); if (YD.app.god) G.P.hp = Math.max(G.P.hp, 2); G.update(1 / 60, inp); if (t - G.t < 1.5) { events(); V.frame(G, 1 / 60); } else { for (const e of G.ev) if (/say|warning|bossdown|clear/.test(e.t)) V.on(e, G); if (G.ev.some((e) => e.t === "mod")) mods(); if (G.ev.some((e) => e.t === "supply" && !e.bonus)) saveRun(); G.ev.length = 0; } } hudTick(0); } };
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  boot();
})(globalThis.YD = globalThis.YD || {});
