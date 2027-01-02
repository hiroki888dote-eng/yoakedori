/* =========================================================
   sound.js … 音楽と効果音（音のファイルは使わず、その場で波を作る）
   ---------------------------------------------------------
   ・iPhoneは、画面に1回さわって「はなす」まで音を出せない決まり
     → 最初にさわった時に unlock() で準備する
   ・消音モードのときは鳴らない。聞いている音楽も止めない（ambient）
   ・音楽は「和太鼓＋低い音＋三味線のようなはじく音＋笛のような音」。
     戦いが激しくなると、楽器がふえていく（level 0〜3）
   ========================================================= */
"use strict";
(function (YD) {
  const S = YD.Sound = { sfx: true, music: true, vib: true, sv: 1, mv: 1, level: 1 };
  let ac = null, out, sg, mg, dl, nb, buf = {}, timer = 0, nextAt = 0, step = 0, song = null, want = null, stuck = false, checking = 0, madeAt = -9999, last = {}, duck = null, lowp = null;

  const session = () => { if (navigator.audioSession) try { navigator.audioSession.type = "ambient"; } catch (e) { /* 古いiPhoneにはない */ } };
  function drop() { const o = ac; ac = null; stuck = false; if (timer) { clearInterval(timer); timer = 0; } if (o) { try { o.close().catch(() => {}); } catch (e) { /* もう閉じている */ } } }
  S.unlock = (e) => {
    if (e && e.type === "pointerdown" && e.pointerType !== "mouse") return; // iPhoneは「はなした時」だけ
    try {
      if (stuck && performance.now() - madeAt > 1500) drop();
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; session(); ac = new A(); madeAt = performance.now(); build(); if (want) { const w = want; want = null; S.play(w); } }
      if (ac.state !== "running") ac.resume().catch(() => {}); check();
    } catch (x) { ac = null; }
  };
  function check() { if (checking || !ac) return; const c = ac, t = c.currentTime; checking = setTimeout(() => { checking = 0; if (c === ac && !document.hidden) stuck = c.state !== "running" || c.currentTime === t; }, 600); }
  S.suspend = () => { if (ac && ac.state === "running") ac.suspend().catch(() => {}); };
  S.resume = () => { if (ac) ac.resume().then(check, () => {}); };

  /* ---------- 音の通り道 ---------- */
  function build() {
    out = ac.createGain(); out.gain.value = .76; const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.knee.value = 12; c.ratio.value = 6; c.attack.value = .004; c.release.value = .18; out.connect(c).connect(ac.destination);
    sg = ac.createGain(); sg.gain.value = .8; sg.connect(out); duck = ac.createGain(); duck.connect(out); lowp = ac.createBiquadFilter(); lowp.type = "lowpass"; lowp.frequency.value = 18000; lowp.connect(duck); mg = ac.createGain(); mg.gain.value = .5; mg.connect(lowp);
    dl = ac.createDelay(1); dl.delayTime.value = .29; const fb = ac.createGain(); fb.gain.value = .34; const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2600; const w = ac.createGain(); w.gain.value = .34; dl.connect(f).connect(fb).connect(dl); f.connect(w).connect(mg);
    nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // はじく弦の音（三味線・琴のような）を先に作っておく
    const R = ac.sampleRate, b = buf.pluck = ac.createBuffer(1, R * 1.1 | 0, R), o = b.getChannelData(0), N = Math.round(R / 220), L = new Float32Array(N); let p = 0; for (let i = 0; i < N; i++) L[i] = (Math.random() * 2 - 1) * .5 + (i / N < .2 ? .8 : -.2); for (let i = 0; i < o.length; i++) { const a = L[p], q = L[(p + 1) % N]; o[i] = a * Math.min(1, i / 20); L[p] = (a * .52 + q * .48) * .9965; p = (p + 1) % N; }
    // 重い爆発（こもった雑音）
    const e = buf.boom = ac.createBuffer(1, R * 1.4 | 0, R), g = e.getChannelData(0); let y = 0, y2 = 0; for (let i = 0; i < g.length; i++) { const t = i / R, k = .02 + .34 * Math.exp(-t * 7); y += ((Math.random() * 2 - 1) - y) * k; y2 += (y - y2) * .6; g[i] = (y2 * 2.6 + Math.sin(2 * Math.PI * (34 * t + 6 * (1 - Math.exp(-t * 16)))) * .8 * Math.exp(-t * 5)) * Math.exp(-t * 3.4); }
    S.apply();
  }
  S.apply = () => { if (!ac) return; const t = ac.currentTime; sg.gain.setTargetAtTime(S.sfx ? .8 * S.sv : 0, t, .02); mg.gain.setTargetAtTime(S.music ? .5 * S.mv : 0, t, .05); if (film) filmG.gain.setTargetAtTime(S.music || S.sfx ? .9 * Math.max(S.music ? S.mv : 0, S.sfx ? S.sv : 0) : 0, t, .03); };
  /* ---------- ムービーの音：1本につながった音のファイルを流す ---------- */
  let film = null, filmG = null, filmAt = 0;
  S.filmLoad = (ab) => ac ? new Promise((ok) => { const p = ac.decodeAudioData(ab, ok, () => ok(null)); if (p && p.catch) p.catch(() => ok(null)); }) : Promise.resolve(null);
  S.filmPlay = (b, at) => { S.filmStop(); if (!ac || !b) return; film = ac.createBufferSource(); film.buffer = b; filmG = ac.createGain(); film.connect(filmG).connect(ac.destination); filmAt = ac.currentTime + .06 - at; film.start(ac.currentTime + .06, at); S.apply(); };
  S.filmTime = () => film && ac && ac.state === "running" ? ac.currentTime - filmAt : null; // 音がいま何秒めか
  S.filmStop = () => { if (!film) return; const f = film, g = filmG, t = ac ? ac.currentTime : 0; film = null; try { g.gain.setTargetAtTime(0, t, .08); f.stop(t + .5); } catch (e) { /* もう止まっている */ } };
  S.muffle = (on) => { if (ac) lowp.frequency.setTargetAtTime(on ? 520 : 18000, ac.currentTime, .08); }; // 一時停止・ゆっくりの時、こもった音に

  /* ---------- 音の部品 ---------- */
  function tone(t, f0, f1, d, v, type, to, a) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d * .85); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (a || .004)); g.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(g).connect(to || sg); o.start(t); o.stop(t + d + .03); return o; }
  function noise(t, f, q, d, v, to, type, f1) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type || "bandpass"; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + d); b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(b).connect(g).connect(to || sg); s.start(t, Math.random() * .8); s.stop(t + d + .02); }
  function sample(t, b, rate, v, to) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[b]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(to || sg); s.start(t); return g; }
  const HZ = (n) => 440 * Math.pow(2, (n - 69) / 12);

  /* ---------- 効果音。続けて鳴りすぎないよう、最短の間かくを決める ---------- */
  const GAP = { shot: .085, hit: .05, crit: .06, boom: .035, shard: .028, graze: .05, bpop: .05, efire: .07, bolt: .06, clink: .08, laser: .05, lwarn: .1 };
  let pent = 0, pentT = 0; const SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const FX = {
    shot(t) { noise(t, 3400, 1.2, .04, .035); tone(t, 900, 420, .05, .025, "triangle"); },
    hit(t) { noise(t, 2300, 2, .03, .05); }, crit(t) { tone(t, 1900, 1300, .07, .07, "square"); },
    boom(t, e) { const r = e.r || 15; if (r < 18) { noise(t, 900, .7, .16, .3, null, "lowpass", 160); tone(t, 210, 60, .13, .2, "triangle"); } else sample(t, "boom", r > 30 ? .8 : 1.15, r > 30 ? .95 : .6); },
    big(t) { sample(t, "boom", .55, 1.3); sample(t + .05, "boom", .9, .8); }, bossdown(t) { for (let i = 0; i < 12; i++) sample(t + i * .1 + Math.random() * .04, "boom", 1.2 - i * .03, .45); sample(t + 1.5, "boom", .42, 1.5); noise(t + 1.5, 6000, .4, 2.4, .25, null, "lowpass", 200); },
    shard(t) { if (t - pentT > .5) pent = 0; pentT = t; const n = 76 + SC[Math.min(10, pent >> 1)]; pent++; tone(t, HZ(n), HZ(n), .13, .055, "sine"); tone(t, HZ(n + 12), HZ(n + 12), .07, .022, "sine"); },
    graze(t) { tone(t, 2500, 3300, .05, .035, "sine"); }, bpop(t) { tone(t, 1300, 2100, .05, .03, "sine"); }, efire(t) { tone(t, 620, 300, .08, .03, "square"); }, bolt(t) { noise(t, 5200, .8, .14, .16, null, "bandpass", 1300); }, ember(t) { noise(t, 500, .5, .25, .2, null, "lowpass", 90); }, clink(t) { tone(t, 2900, 2700, .05, .05, "square"); },
    lwarn(t) { tone(t, 1100, 1100, .07, .06, "square"); tone(t + .12, 1100, 1100, .07, .05, "square"); }, laser(t, e) { if (e.slash) { noise(t, 7000, 1.4, .2, .3, null, "bandpass", 1600); tone(t, 2600, 500, .16, .06, "sawtooth"); } else { tone(t, 190, 70, .55, .2, "sawtooth"); noise(t, 1800, .6, .5, .2, null, "bandpass", 500); } },
    dash(t) { noise(t, 700, .8, .4, .3, null, "bandpass", 2600); }, quake(t) { sample(t, "boom", .5, 1.1); }, take(t) { [69, 74, 76, 81].forEach((n, i) => { sample(t + i * .06, "pluck", HZ(n) / 220, .34); tone(t + i * .06, HZ(n + 12), HZ(n + 12), .3, .04); }); },
    reso(t) { [62, 69, 74, 78, 81, 86].forEach((n, i) => { sample(t + i * .07, "pluck", HZ(n) / 220, .4); tone(t + i * .07, HZ(n), HZ(n), .9, .05, "triangle"); }); }, power(t) { [74, 78, 81, 86].forEach((n, i) => tone(t + i * .05, HZ(n), HZ(n), .22, .09, "triangle")); }, heal(t) { [69, 73, 76].forEach((n, i) => tone(t + i * .08, HZ(n), HZ(n), .4, .1, "sine")); },
    lamp(t) { [81, 86, 90, 93].forEach((n, i) => tone(t + i * .07, HZ(n), HZ(n), .6, .07, "sine")); }, wipe(t) { [74, 81].forEach((n, i) => tone(t + i * .06, HZ(n), HZ(n), .16, .06, "triangle")); }, multup(t) { tone(t, HZ(86), HZ(93), .18, .07, "triangle"); }, full(t) { [74, 81, 86].forEach((n, i) => tone(t + i * .07, HZ(n), HZ(n), .5, .08, "triangle")); }, nogauge(t) { tone(t, 220, 180, .1, .1, "square"); },
    flare(t) { noise(t, 300, .5, 1, .5, null, "lowpass", 7000); sample(t, "boom", .6, 1.1); [50, 57, 62, 69, 74].forEach((n, i) => tone(t + .02 * i, HZ(n), HZ(n), 1.5, .1, "sawtooth", null, .06)); }, supply(t) { [62, 69, 74].forEach((n, i) => sample(t + i * .14, "pluck", HZ(n) / 220, .3)); },
    hurt(t) { sample(t, "boom", .8, 1); tone(t, 700, 90, .5, .26, "sawtooth"); }, down(t) { tone(t, 440, 40, 1.4, .3, "sawtooth"); sample(t + .1, "boom", .5, 1.2); }, shieldup(t) { tone(t, HZ(81), HZ(88), .2, .06, "sine"); }, shieldbreak(t) { noise(t, 6000, 2, .3, .3); tone(t, 1800, 500, .3, .1, "triangle"); }, revive(t) { FX.reso(t); },
    warning(t) { for (let i = 0; i < 3; i++) { tone(t + i * .7, 330, 330, .34, .13, "sawtooth"); tone(t + i * .7, 466, 466, .34, .1, "sawtooth"); tone(t + i * .7 + .34, 247, 247, .3, .12, "sawtooth"); } }, break(t) { FX.big(t); }, phase() {}, say(t) { tone(t, 1300, 1300, .03, .035, "square"); tone(t + .06, 1700, 1700, .03, .03, "square"); },
    dawn(t) { [50, 57, 62, 66, 69, 74, 78, 81].forEach((n, i) => { tone(t + i * .1, HZ(n), HZ(n), 3.2, .075, "triangle", null, .2); sample(t + i * .1, "pluck", HZ(n) / 220, .28); }); },
    tap(t) { sample(t, "pluck", HZ(74) / 220, .11); noise(t, 2600, 1.5, .03, .05); }, back(t) { sample(t, "pluck", HZ(67) / 220, .1); }, buy(t) { [74, 78, 81].forEach((n, i) => sample(t + i * .05, "pluck", HZ(n) / 220, .3)); }, no(t) { tone(t, 190, 150, .13, .12, "square"); }, medal(t, e) { const n = [74, 78, 81, 86][e.i || 0]; tone(t, HZ(n), HZ(n), .5, .1, "triangle"); sample(t, "pluck", HZ(n) / 220, .4); noise(t, 5000, 2, .06, .1); }, count(t) { tone(t, 1500, 1500, .02, .03, "square"); }, launch(t) { noise(t, 260, .5, 1.3, .4, null, "bandpass", 3200); tone(t, 90, 340, 1, .14, "sawtooth"); }, best(t) { FX.reso(t); },
  };
  const VIB = { hurt: 60, down: 160, flare: 35, take: 18, bossdown: 220, power: 12, break: 45 };
  S.on = (e) => {
    const k = e.t === "hit" ? (e.crit ? "crit" : "hit") : e.t === "boom" && e.boss ? "big" : e.t; if (S.vib && VIB[k] && navigator.vibrate) navigator.vibrate(VIB[k]);
    if (!ac || ac.state !== "running" || !S.sfx || !FX[k]) return; const t = ac.currentTime; if (GAP[k]) { if (t - (last[k] || 0) < GAP[k]) return; last[k] = t; } FX[k](t + .001, e);
    if (["hurt", "flare", "bossdown", "break"].includes(k)) { duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(.3, t, .015); duck.gain.setTargetAtTime(1, t + (k === "bossdown" ? 2 : .4), .4); }
  };
  S.fx = (k, o) => S.on(Object.assign({ t: k }, o));

  /* =========================================================
     音楽：16分音符のマス目に、音の高さをならべた楽譜
     '.'=休み '-'=のばす  数字は音階の番号（0が基準の音）
     ========================================================= */
  // 日本らしい音階：都節（みやこぶし）と、明るい律（りつ）
  const MIYAKO = [0, 1, 5, 7, 8], RITSU = [0, 2, 5, 7, 9], MIN = [0, 3, 5, 7, 10];
  const note = (sc, root, i) => root + sc[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
  const SONGS = {
    menu: { lead2: ["7...8...9.8.7...", "5.7.8.......7...", "4...5...7.5.4...", "5..............."], bpm: 84, root: 50, sc: RITSU, ch: [0, -2, 3, -4], pad: 1, drum: 0, lead: ["5...7...8.7.5...", "3...5...4.......", "5...7...9.8.7...", "7...5...3...2..."], arp: "0.3.5.3.7.5.3.5." },
    s1: { lead2: ["10..12..10..9...", "8..7.8..9.......", "7.7.8.7.5.4.5...", "3...5...7......."], bpm: 138, root: 50, sc: MIN, ch: [0, 0, -4, -2], bass: "0.00.0.00.00.0.3", arp: "0357535703575375", lead: ["5..7..8.7...5...", "7..8..9.8.7.5.7.", "10..9.8.7..8..5.", "7...7.8.9...8.7."] , drum: 1 },
    s2: { lead2: ["8...7.8.10......", "9.8.7...8...5...", "6...5.6.7...8...", "5.6.5.3.5......."], bpm: 144, root: 48, sc: MIYAKO, ch: [0, 0, 5, 1], bass: "0..0..0.0..0.0..", arp: "0.2.3.2.5.3.2.3.", lead: ["5.6.7...6.5.3...", "5...3.2.3.......", "7.8.9...8.7.6.5.", "6...5.3.5......."], drum: 2 },
    s3: { lead2: ["12..10..9...10..", "8...9...10......", "7.8.9.7.8.9.10..", "12......10......"], bpm: 156, root: 52, sc: MIN, ch: [0, -2, -4, 3], bass: "0.0.00.00.0.00.5", arp: "0573057305730573", lead: ["9...8.7.8...5...", "7.8.7.5.4...5...", "10..9.10.12..10.", "9.8.7.8.5......."], drum: 1 },
    s4: { lead2: ["5...6...7.......", "8.7.6...5.......", "3...5...6.7.8...", "7......."], bpm: 132, root: 49, sc: MIYAKO, ch: [0, 1, 0, 5], bass: "0...0.0.0...0.00", arp: "5.3.2.3.5.7.5.3.", lead: ["10......8.7.....", "8...7.5.6...5...", "10..11..12..10..", "8.7.5...7......."], drum: 2 },
    s5: { lead2: ["12..11.10...8...", "10..8..7.......", "6.7.8.6.7.8.10..", "11..10..8......."], bpm: 162, root: 47, sc: MIYAKO, ch: [0, 0, 1, 5], bass: "0.00.00.0.00.0.5", arp: "0235532002355320", lead: ["5.5.6.5.8...7...", "6.5.3.5.........", "10.10.11.10.8.7.", "8.7.6.7.5......."], drum: 1 },
    boss: { lead2: ["7.7.8...7.7.6...", "5.6.7...8.......", "10.10.11..10.8..", "12......11......"], bpm: 168, root: 45, sc: MIYAKO, ch: [0, 0, 1, -1], bass: "00.00.00.00.0.05", arp: "5.55.5.85.55.5.6", lead: ["10..8.7...5.7.8.", "8..7.5...3.5....", "11..10.8..7.8.10", "12..11.10...8.7."], drum: 3 },
    last: { lead2: ["8...10..12......", "13..12..10......", "9.10.12.10..9...", "10......15......"], bpm: 176, root: 50, sc: RITSU, ch: [0, -2, 3, 1], bass: "0.00.0.00.00.0.3", arp: "0357975303579753", lead: ["10..9..8.10.12..", "12..10..9.8.9...", "13..12.10..12.13", "15...13.12..10.."], drum: 3 },
    clear: { bpm: 96, root: 50, sc: RITSU, ch: [0, 3, -2, 0], pad: 1, drum: 0, lead: ["5.7.8.10........", "10..8...7...5...", "7...8...7...5.3.", "5..............."], arp: "0.3.5.7.8.7.5.3." },
  };
  for (const k in SONGS) { const s = SONGS[k]; s.lead = s.lead.map(parse); s.lead2 = (s.lead2 || []).map(parse); // lead2=後半の、べつの旋律
    s.arpP = parse(s.arp); if (s.bass) s.bassP = parse(s.bass); }
  function parse(t) { const o = []; for (let i = 0; i < t.length && o.length < 16; i++) { const c = t[i]; if (c === "." || c === "-") o.push(null); else if (c === "1" && /\d/.test(t[i + 1] || "") && (t[i - 1] === "." || i === 0) && !/\d/.test(t[i + 2] || "")) { o.push(+(c + t[i + 1])); i++; o.push(null); } else o.push(+c); } while (o.length < 16) o.push(null); return o.slice(0, 16); }

  const kick = (t, v) => { tone(t, 150, 42, .2, .75 * v, "sine", mg); noise(t, 1900, .8, .014, .16 * v, mg); };
  const taiko = (t, v, f) => { tone(t, f || 118, (f || 118) * .52, .38, .62 * v, "sine", mg); noise(t, 320, .8, .09, .3 * v, mg); };
  const snare = (t, v) => { noise(t, 2100, .6, .13, .34 * v, mg); tone(t, 230, 150, .08, .2 * v, "triangle", mg); };
  const hat = (t, v) => noise(t, 8800, 1.4, .035, .13 * v, mg, "highpass");
  const bass = (t, n, d) => { const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = "sawtooth"; o2.type = "square"; o.frequency.value = HZ(n); o2.frequency.value = HZ(n) * .5; f.type = "lowpass"; f.Q.value = 5; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(190, t + d); g.gain.setValueAtTime(.24, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(f); o2.connect(f); f.connect(g).connect(mg); o.start(t); o2.start(t); o.stop(t + d); o2.stop(t + d); };
  const lead = (t, n, d, v) => { // 笛のような音（少しおくれてゆれる）
    const o = ac.createOscillator(), o2 = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(), f = ac.createBiquadFilter(); o.type = "triangle"; o2.type = "sawtooth"; const h = HZ(n); o.frequency.setValueAtTime(h * .965, t); o.frequency.exponentialRampToValueAtTime(h, t + .05); o2.frequency.value = h * 1.004; l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(h * .011, t + .32); l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); const m = ac.createGain(); m.gain.value = .22; f.type = "lowpass"; f.frequency.value = 3400; o.connect(g); o2.connect(m).connect(f).connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.17 * v, t + .025); g.gain.setTargetAtTime(.0001, t + d * .8, .07); g.connect(mg); g.connect(dl); for (const q of [o, o2, l]) { q.start(t); q.stop(t + d + .4); } };
  const pad = (t, ns, d) => { for (const n of ns) { const o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.value = HZ(n); o.detune.value = Math.random() * 10 - 5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.055, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d * 1.1); o.connect(g).connect(mg); o.start(t); o.stop(t + d * 1.1 + .05); } };

  S.play = (name) => { if (!ac) { want = name; return; } if (song && song.name === name) return; song = name ? Object.assign({ name }, SONGS[name]) : null; step = 0; nextAt = ac.currentTime + .06; if (song) dl.delayTime.setTargetAtTime(60 / song.bpm * .75, ac.currentTime, .01); if (!timer) timer = setInterval(tick, 40); };
  function tick() {
    if (!ac || ac.state !== "running" || !song) return; if (nextAt < ac.currentTime - .2) nextAt = ac.currentTime + .05; if (!S.music) { nextAt = ac.currentTime + .1; return; }
    while (nextAt < ac.currentTime + .16) { const s = song, d = 60 / s.bpm / 4, i = step % 16, bar = (step / 16 | 0), ch = s.ch[bar % 4], t = nextAt, L = s.pad ? 2 : S.level, sec = (bar / 4 | 0) % 4;
      const lp = (sec === 2 && s.lead2.length ? s.lead2 : s.lead)[bar % 4], ld = lp[i];
      if (s.drum && (bar > 0 || i >= 8)) {
        if (s.drum === 1) { if (i % 4 === 0) kick(t, 1); if (i === 4 || i === 12) snare(t, .9); if (i % 2 === 0 && L > 0) hat(t, i % 4 ? 1 : .6); if (L > 1 && (i === 6 || i === 14 || i === 15)) taiko(t, .5, 150); }
        else if (s.drum === 2) { if (i === 0 || i === 6 || i === 10) taiko(t, 1); if (i === 3 || i === 13) taiko(t, .6, 165); if (i === 4 || i === 12) snare(t, .7); if (L > 0 && i % 2) hat(t, .7); if (L > 1 && i % 4 === 0) kick(t, .8); }
        else { if (i % 4 === 0) kick(t, 1); if (i === 4 || i === 12) snare(t, 1); hat(t, i % 4 === 2 ? 1.2 : .5); if (i === 3 || i === 6 || i === 11 || i === 14) taiko(t, .8, i === 14 ? 170 : 125); }
        if (i === 0 && bar % 8 === 0) noise(t, 5000, .4, 1, .2, mg, "highpass");
      }
      if (s.bassP && s.bassP[i] != null) bass(t, note(s.sc, s.root - 12, s.bassP[i] + ch), d * 1.7);
      if (s.arpP[i] != null && (s.pad || L > 0)) { const n = note(s.sc, s.root + 12, s.arpP[i] + ch), g = sample(t, "pluck", HZ(n) / 220, s.pad ? .2 : i % 4 ? .17 : .25, mg); if (s.pad) g.connect(dl); }
      if (ld != null && (s.pad ? sec % 2 === 0 || bar > 7 : s.drum === 3 || sec !== 0 || L > 1)) { let k = 1; while (i + k < 16 && lp[i + k] == null && k < 6) k++; const n = note(s.sc, s.root + 12, ld); lead(t, n, d * k * .95, s.pad ? .6 : 1); if (L > 2 || (s.drum === 3 && sec > 1)) lead(t, n - 12, d * k * .9, .45); }
      if (i === 0 && (s.pad || sec > 1)) pad(t, [0, 2, 4].map((q) => note(s.sc, s.root, q + ch)), d * 16);
      nextAt += d; step++;
    }
  }
})(globalThis.YD = globalThis.YD || {});
