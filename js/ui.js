/* =========================================================
   ui.js … メニューや結果などの「画面の中身」を作る係（HTML）
   ---------------------------------------------------------
   ・YD.UI.home() などは、HTMLの文字を返すだけ。
   ・ボタンには data-a="動作:値" を書いておく。
     おされた時に何をするかは app.js の ACT にまとめてある。
   ========================================================= */
"use strict";
(function (YD) {
  const S = YD.Save, U = YD.UI = {};
  const num = (n) => Math.round(n).toLocaleString("en-US");
  U.num = num;
  const head = (t, right) => `<div class="hd"><button class="bk" data-a="back" aria-label="もどる"></button><h2>${t}</h2>${right || `<span class="sh num">${num(S.d.shards)}</span>`}</div>`;
  const pips = (n, max) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? "o" : ""}"></i>`).join("");

  /* ---------- メダルの絵（4種類） ---------- */
  const MED = [
    ["クリア", '<path d="M15 31h10M20 9v4M11 14l2 2M29 14l-2 2M16 31l1.500-12h5L24 31M17 19a3 3 0 0 1 6 0"/>'],
    ["無傷", '<path d="M20 9l9 3.500V20c0 6-4 9.500-9 11.500-5-2-9-5.500-9-11.500v-7.500ZM16 20l3 3 5.500-6"/>'],
    ["全員救助", '<path d="M16 13h8M20 9v4M14.500 16h11v11h-11ZM16 30h8M20 19v5"/>'],
    ["撃破90%", '<path d="M12 12l12 12M28 12L16 24M13 24l4 4M27 24l-4 4M12 29l2.500-2.500M28 29l-2.500-2.500"/>'],
  ];
  const medal = (i) => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2l5 3.500 6-.2 1.700 5.800 5 3.500-2 5.400 2 5.700-5 3.400-1.700 5.700-6-.2L20 38l-5-3.400-6 .2-1.700-5.700-5-3.400 2-5.700-2-5.400 5-3.500L9 5.300l6 .2Z" fill="#e89a34"/><circle cx="20" cy="20" r="13.500" fill="#4a2508"/><circle cx="20" cy="20" r="13.500" fill="none" stroke="#ffe0a0" stroke-width="1.200"/><g fill="none" stroke="#ffd98a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${MED[i][1]}</g></svg>`;
  U.medal = medal;

  /* ---------- 港（ホーム） ---------- */
  // 消音ボタン：スピーカーの絵。消している時は「×」に変わる（見た目は style.css の .muted で切りかえ）
  U.mute = () => `<button class="mu" data-a="mute" aria-label="消音" aria-pressed="${!!S.d.set.mute}"><svg viewBox="0 0 24 24"><path class="sp" d="M3 9.500h4l5-4.500v14l-5-4.500H3Z"/><path class="wv" d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/><path class="xx" d="M16 9.500l5 5M21 9.500l-5 5"/></svg></button>`;
  U.first = () => `<div class="scr home" data-a="first"><div class="top" style="justify-content:flex-end">${U.mute()}</div><div style="height:7%"></div>${YD.logo()}<div class="grow"></div><p class="tapgo">画面にふれて、出発</p></div>`;
  U.movie = () => `<div class="scr mvs"><div class="pmu">${U.mute()}</div><button class="skip" data-a="skip">スキップ</button></div>`;
  U.home = (ship) => {
    const s = YD.SHIPS[ship], open = S.shipOpen(ship), d = YD.daily(YD.dayKey()), st = S.streak(), nx = U.next(), t = new Date(), played = S.d.daily[d.key];
    return `<div class="scr home"><div class="top"><span class="sh num">${num(S.d.shards)}</span><span class="tr"><span class="md2">${medal(0)}<b class="num">${S.medals()}</b></span>${U.mute()}</span></div>${YD.logo()}
      <div class="grow" id="swipe"><button class="arw l" data-a="ship:-1" aria-label="前の機体"></button><button class="arw r" data-a="ship:1" aria-label="次の機体"></button></div>
      <div class="shipn"><b>${s.name}</b><small>${open ? s.type + "　" + s.flare : YD.STAGES[s.need.stage - 1].name + "をクリアすると使えます"}</small></div>
      ${S.dailyOpen() ? `<button class="daily" data-a="go:daily"><span class="d num">${t.getMonth() + 1}/${t.getDate()}</span><span class="t"><b>日替わり航路　${d.wind.name}</b><small>${played ? "きょうの最高 " + num(played.best) : d.wind.txt}</small></span><span class="ch">${st ? st + "日つづき" : "きょうの空へ"}</span></button>` : ""}
      <button class="btn go xl" data-a="${open ? "go:stages" : "no"}" ${open ? "" : "disabled"}>出撃</button><div class="nx">${nx ? "つぎの空　" + nx.name : "すべての灯台がともった"}</div>
      <div class="tabs">${tab("hangar", "格納庫", '<path d="M3 21V10l9-6 9 6v11M7 21v-7h10v7M12 14v7"/>', U.canBuy())}${tab("box", "標本箱", '<path d="M4 4h16v16H4ZM12 8v9M12 10c-4-3-5 0-4 2s3 1 4 0c1 1 3 2 4 0s0-5-4-2M10.500 6.500L12 8l1.500-1.500"/>')}${tab("quest", "お題", '<path d="M6 3h12v18l-6-3-6 3ZM9.500 9.500l2 2 3.500-4"/>', S.claimable())}${tab("set", "設定", '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200"/>')}</div></div>`;
  };
  const tab = (id, t, p, dot) => `<button class="tab ${dot ? "dot" : ""}" data-a="go:${id}"><svg viewBox="0 0 24 24">${p}</svg>${t}</button>`;
  U.next = () => YD.STAGES.find((s) => !S.cleared(s.id));
  U.canBuy = () => Object.keys(YD.UPS).some((k) => S.d.up[k] < YD.UPS[k].max && YD.UPS[k].cost(S.d.up[k]) <= S.d.shards);

  /* ---------- 航路図 ---------- */
  U.stages = (sel) => {
    const df = S.d.diff;
    return `<div class="scr pane">${head("航路図")}<div class="seg" role="group" aria-label="むずかしさ">${YD.DIFF.map((d, i) => `<button data-a="diff:${i}" class="${i === df ? "on" : ""}">${d.name}</button>`).join("")}</div>
      <div class="body"><div class="route">${YD.STAGES.map((s) => { const op = S.stageOpen(s.id), r = S.st(s.id, df); return `<button class="card ${op ? "" : "lock"} ${s.id === sel ? "sel" : ""}" data-a="${op ? "stage:" + s.id : "no"}"><span class="lamp ${S.cleared(s.id) ? "on" : ""}"></span><b>${op ? s.name : "まだ見えない空"}</b><small>${op ? s.sub : "ひとつ前の灯台をともすと、道がひらく"}</small>${op ? `<span class="md">${r.m.map((m, i) => `<i class="${m ? "" : "o"}">${medal(i)}</i>`).join("")}<span class="best num" style="margin-left:auto">${r.best ? num(r.best) : ""}</span></span>` : ""}</button>`; }).join("")}
      <button class="card ${S.endlessOpen() ? "" : "lock"}" data-a="${S.endlessOpen() ? "endless" : "no"}"><b>夜どおし</b><small>${S.endlessOpen() ? "終わりのない夜。どこまで灯をまもれるか" : "雷の雲海をクリアすると遊べます"}</small>${S.d.endless.wave ? `<span class="best">最高 <span class="num">${S.d.endless.wave}</span>波　<span class="num">${num(S.d.endless.score)}</span></span>` : ""}</button></div></div>
      <button class="btn go xl" data-a="sortie">この空へ</button></div>`;
  };

  /* ---------- 格納庫 ---------- */
  const core = (i) => { const l = S.d.core[i], c = YD.CORE.cost(l), mx = l >= YD.CORE.max, t = YD.CORE[YD.SHIPS[i].id]; return `<h3>${YD.SHIPS[i].name}の芯（この機体だけを育てる）</h3><div class="up"><b>撃つ力 +${l * 3}%</b><button class="btn ${!mx && c <= S.d.shards ? "go" : ""}" data-a="core" ${mx || c > S.d.shards ? "disabled" : ""}>${mx ? "最大" : `<span class="sh num">${num(c)}</span>`}</button><div><small class="${l >= 3 ? "got" : ""}">3段階　${t[0]}</small><br><small class="${l >= 5 ? "got" : ""}">5段階　${t[1]}</small><div class="pp">${pips(l, YD.CORE.max)}</div></div></div>`; };
  U.hangar = (ship) => {
    const s = YD.SHIPS[ship], open = S.shipOpen(ship), up = S.d.up;
    return `<div class="scr hang">${head("格納庫")}<div class="grow" id="swipe"></div><div class="hpan"><div class="ships">${YD.SHIPS.map((q, i) => `<button data-a="pick:${i}" class="${i === ship ? "on" : ""} ${S.shipOpen(i) ? "" : "lock"}">${q.kanji}<small>${q.name}</small></button>`).join("")}</div>
      <div class="body"><div class="info"><p>${open ? s.txt : YD.STAGES[s.need.stage - 1].name + "をクリアすると使えます。"}</p><dl><dt>弾</dt><dd>${s.shot}</dd><dt>大技</dt><dd>${s.flare}：${s.flareTxt}</dd><dt>ハート</dt><dd>${s.hp + up.armor}つ</dd>${["力", "広さ", "守り"].map((n, i) => `<dt>${n}</dt><dd class="stat">${pips(s.stat[i], 5)}</dd>`).join("")}</dl></div>
      ${open ? core(ship) : ""}<h3>みんなの強化（全機体に効きます）</h3>${Object.keys(YD.UPS).map((k) => { const u = YD.UPS[k], l = up[k], mx = l >= u.max, c = mx ? 0 : u.cost(l); return `<div class="up"><b>${u.name}</b><button class="btn ${!mx && c <= S.d.shards ? "go" : ""}" data-a="buy:${k}" ${mx || c > S.d.shards ? "disabled" : ""}>${mx ? "最大" : `<span class="sh num">${num(c)}</span>`}</button><div><small>${u.txt}</small><div class="pp">${pips(l, u.max)}</div></div></div>`; }).join("")}</div></div></div>`;
  };

  /* ---------- 標本箱 ---------- */
  const HOME = { hamushi: "city", kagerou: "city", ga: "city", tombo: "city", hachi: "city", hotaru: "city", b_tsukiga: "city", amembo: "city", dango: "sand", mayu: "sand", kanabun: "sand", b_kabuto: "sand", mukade: "cloud", kumo: "snow", b_mukade: "cloud", kamakiri: "snow", b_kama: "snow", b_queen: "hive" };
  U.bugs = Object.keys(YD.FOES).filter((k) => HOME[k]); // 標本になる虫だけ（親玉の部品はのぞく）
  U.homeOf = (k) => HOME[k] || "city";
  U.box = (pic) => { const ks = U.bugs, n = ks.filter((k) => S.d.kills[k]).length, cell = (k) => { const f = YD.FOES[k], c = S.d.kills[k]; return `<button data-a="${c ? "spec:" + k : "no"}" class="${c ? "" : "un"} ${f.boss ? "wide" : ""}">${c ? `<img alt="" data-pic="${k}" ${pic[k] ? `src="${pic[k]}"` : ""}>` : `<span class="q1">？</span>`}<b>${c ? f.name : "未発見"}</b></button>`; };
    return `<div class="scr pane">${head("標本箱", `<span class="num">${n}/${ks.length}</span>`)}<div class="body"><h3>ヨムシ</h3><div class="box">${ks.filter((k) => !YD.FOES[k].boss).map(cell).join("")}</div><h3>親玉</h3><div class="box">${ks.filter((k) => YD.FOES[k].boss).map(cell).join("")}</div></div></div>`; };
  U.spec = (k) => { const f = YD.FOES[k]; return `<div class="scr spec">${head("", " ")}<div class="tx"><h2>${f.name}</h2>${f.title ? `<small style="color:var(--gold)">${f.title}</small>` : ""}<p>${f.txt}</p><div class="ds"><span>たおした数<b class="num">${num(S.d.kills[k] || 0)}</b></span><span>点<b class="num">${num(f.pt)}</b></span><span>落とすかけら<b class="num">${f.sh}</b></span></div></div></div>`; };

  /* ---------- 日替わり航路 ---------- */
  U.daily = () => {
    const d = YD.daily(YD.dayKey()), s = YD.SHIPS[d.ship], r = S.d.daily[d.key], t = new Date(), y = t.getFullYear(), m = t.getMonth(), f = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), days = new Set(S.d.days); let c = "";
    for (let i = 0; i < f; i++) c += "<span></span>"; for (let i = 1; i <= n; i++) { const k = y * 10000 + (m + 1) * 100 + i; c += `<i class="${S.d.daily[k] && S.d.daily[k].win ? "w" : days.has(k) ? "o" : ""} ${i === t.getDate() ? "t" : ""} g${S.d.daily[k] ? S.d.daily[k].t || 0 : 0}">${i}</i>`; }
    return `<div class="scr pane">${head("日替わり航路")}<div class="body"><div class="card" style="margin-top:.4rem"><b>${m + 1}月${t.getDate()}日の空　${d.wind.name}</b><small>${d.wind.txt}</small><dl class="dd"><dt>空</dt><dd>${YD.STAGES[d.stage - 1].name}</dd><dt>待ち受ける親玉</dt><dd>${YD.FOES[d.boss].name}</dd><dt>貸し出しの機体</dt><dd>${s.name}（${s.type}）</dd>${r ? `<dt>きょうの最高</dt><dd class="num" style="color:var(--gold)">${num(r.best)}</dd>` : ""}</dl><div class="goal">${YD.goals(d.boss).map((g, i) => `<span class="${r && r.best >= g ? "ok" : ""}">${["銅", "銀", "金"][i]}の灯<b class="num">${num(g)}</b></span>`).join("")}</div></div>
      <p class="note">何度でも挑戦できます。はじめて最後まで行くと かけら200。灯を1つとるたびに かけら60。</p><h3>${m + 1}月の記録${S.streak() ? `　${S.streak()}日つづき` : ""}</h3><div class="cal">${"日月火水木金土".split("").map((w) => `<span>${w}</span>`).join("")}${c}</div></div><button class="btn go xl" data-a="daily">この空へ</button></div>`;
  };
  U.quest = () => `<div class="scr pane">${head("きょうのお題")}<div class="body">${S.quests().map((q, i) => { const c = Math.min(q.c, q.n), ok = q.c >= q.n; return `<div class="q"><div><b>${q.txt}</b><br><small><span class="num">${q.max ? c.toFixed(1) : num(c)} / ${q.n}</span></small><div class="pb"><i style="width:${c / q.n * 100}%"></i></div></div><button class="btn ${ok && !q.got ? "go" : ""}" data-a="claim:${i}" ${ok && !q.got ? "" : "disabled"}>${q.got ? "受取ずみ" : `<span class="sh num">80</span>`}</button></div>`; }).join("")}<p class="note">3つとも受けとると、さらに かけら120。お題は毎日 0時に入れかわります。どの空で遊んでも進みます。</p></div></div>`;

  /* ---------- 設定 ---------- */
  U.set = () => { const o = S.d.set, vol = (k, t) => `<div class="opt"><span>${t}</span><input type="range" min="0" max="1.4" step="0.1" value="${o[k]}" data-set="${k}" aria-label="${t}"></div>`, sw = (k, t, sub) => `<div class="opt"><span>${t}${sub ? `<small>${sub}</small>` : ""}</span><button class="sw ${o[k] ? "on" : ""}" role="switch" aria-checked="${!!o[k]}" aria-label="${t}" data-a="tog:${k}"></button></div>`;
    return `<div class="scr pane">${head("設定", " ")}<div class="body"><h3>操作</h3><div class="opt"><span>指の動きへの反応<small>大きいほど、少しの動きで遠くへ</small></span><input type="range" min="0.8" max="2.2" step="0.05" value="${o.sens}" data-set="sens" aria-label="指の動きへの反応"></div><div class="opt"><span>解放ボタンの場所</span><div class="seg"><button data-a="side:left" class="${o.side === "left" ? "on" : ""}">左</button><button data-a="side:right" class="${o.side === "right" ? "on" : ""}">右</button></div></div>${sw("auto", "あぶない時に自動で解放", "ゲージが満タンなら、当たった瞬間に大技が出て守る")}
      <h3>音</h3>${sw("mute", "消音", "音楽と効果音を、まとめて消します")}${sw("music", "音楽")}${vol("mv", "音楽の大きさ")}${sw("sfx", "効果音", "iPhoneの消音スイッチが入っていると鳴りません")}${vol("sv", "効果音の大きさ")}${navigator.vibrate ? sw("vib", "ふるえ") : ""}<h3>見た目</h3>${sw("shake", "画面のゆれ")}${sw("thin", "自分の弾をうすく", "敵の弾が見やすくなります")}${sw("flash", "強い光", "まぶしい時は切ってください")}<h3>ムービー</h3><button class="btn" data-a="opening" style="width:100%">オープニングを見る（66秒）</button><h3>記録</h3><div class="row" style="margin-bottom:.6rem"><button class="btn" data-a="out">記録を書き出す</button><button class="btn" data-a="into">読みこむ</button></div><button class="btn" data-a="reset" style="width:100%">記録をすべて消す</button><p class="note">記録は、この端末の中だけに残ります。</p></div></div>`; };

  /* ---------- 一時停止・たおれた時・結果 ---------- */
  U.pause = (G) => { const ks = Object.keys(G.mods).filter((k) => k !== "heart"); return `<div class="scr mid"><div class="pmu">${U.mute()}</div><h2>一時停止</h2><div class="pm">${ks.map((k) => `<div><b>${YD.MODS[k].name}</b><span class="pp">${pips(G.mods[k], 3)}</span><small>${YD.MODS[k].txt[G.mods[k] - 1]}</small></div>`).join("")}${YD.RESO.filter((r) => G.reso[r.id]).map((r) => `<div class="rs"><b>共鳴　${r.name}</b><small>${r.txt}</small></div>`).join("")}</div><button class="btn go" data-a="resume">つづける</button><div class="row"><button class="btn" data-a="retry">やりなおす</button><button class="btn" data-a="quit">港へもどる</button></div></div>`; };
  U.down = (G) => `<div class="scr mid"><h2>灯が、消えかけている</h2><p>${G.boss ? `親玉の残り <b class="num">${Math.ceil(G.boss.hp / G.boss.max * 100)}%</b>（${G.boss.phase + 1}/${G.boss.phases}段階目）` : "集めた部品はそのまま。1回だけ、続きから飛べます"}</p><button class="btn go" data-a="revive">もう一度、灯す</button><button class="btn" data-a="giveup">ここで終える</button></div>`;
  U.result = (G, r) => {
    const win = G.state === "clear", o = G.opt, s = YD.STAGES[(o.stage || 1) - 1], stage = o.mode === "stage", ttl = win ? (stage ? s.name + "に、灯がともった" : "きょうの空を、渡りきった") : o.mode === "endless" ? G.wave + "波まで、灯をまもった" : "夜は、まだ深い";
    return `<div class="scr res ${win ? "" : "lose"}"><div class="ttl"><div class="e">${stage ? s.en : o.mode === "daily" ? "DAILY ROUTE" : "ENDLESS NIGHT"}</div><div class="j">${ttl}</div></div><div class="sc num" id="rSc">0</div><span class="nb">${r.newBest ? "自己最高！" : ""}</span>
      ${stage && win ? `<div class="meds">${MED.map((m, i) => `<div class="${r.medals[i] || r.had[i] ? "ok" : "no"}">${medal(i).replace("<svg", `<svg style="animation-delay:${.5 + i * .22}s"`)}${i === 2 ? `救助 ${G.lamps}/${G.lampsAll}` : i === 3 ? `撃破 ${Math.floor(G.kills / Math.max(1, G.spawned) * 100)}%` : i === 1 && G.hits ? `被弾 ${G.hits}` : i === 1 && G.guards && !r.had[1] ? `守り ${G.guards}回` : m[0]}</div>`).join("")}</div>` : ""}
      ${o.mode === "daily" ? `<div class="goal" style="margin:0 0 .8rem">${YD.goals(o.dailyBoss).map((g, i) => `<span class="${r.tier > i ? "ok" : ""}">${["銅", "銀", "金"][i]}の灯<b class="num">${num(g)}</b></span>`).join("")}</div>` : ""}
      <div class="ln"><span>最高倍率</span><b class="num">x${G.bestMult.toFixed(1)}</b></div><div class="ln"><span>かすり</span><b class="num">${num(G.grazes)}</b></div><div class="ln"><span>集めたかけら</span><b class="num">${num(r.shards)}</b></div>${r.bonus ? `<div class="ln"><span>ごほうび${r.streak ? `（${r.streak}日つづき）` : ""}</span><b class="num">+${num(r.bonus)}</b></div>` : ""}
      ${r.unlock.map((u) => `<div class="unl">${u.t}　<b>${u.n}</b></div>`).join("")}${r.quest.map((q) => `<div class="unl">お題たっせい　${q}</div>`).join("")}
      ${win && stage && o.stage < 5 ? `<button class="btn go" data-a="next">次の空へ</button>` : `<button class="btn go" data-a="${win && stage ? "ending" : "retry"}">${win && stage ? "夜明けを見る" : "もう一度"}</button>`}<div class="row">${win && stage ? `<button class="btn" data-a="retry">もう一度</button>` : `<button class="btn" data-a="tohangar">格納庫</button>`}${o.mode === "daily" ? `<button class="btn" data-a="share">結果を送る</button>` : ""}<button class="btn" data-a="quit!">港へ</button></div></div>`;
  };
  U.ending = () => `<div class="scr endg" data-a="quit!"><div class="enf">${YD.face("atori")}${YD.face("tsugumi")}</div>${["五つの灯台に、灯がもどった。", "ヨルノジョオウは、最後にひとつだけたのんだ。", "「夜を、ぜんぶは うばわないで」", "だからツグミは、灯台の光を少しだけ弱くした。", "人には、道が見えるように。", "虫たちには、星が見えるように。", "アトリの仕事は、きょうもつづく。"].map((t, i) => `<p style="animation-delay:${i * 2.1 + .5}s">${t}</p>`).join("")}<p class="en2" style="animation-delay:15.500s">ヨアケドリ　おわり</p></div>`;
  // 引きつぎ：t があれば「書き出す」、空なら「読みこむ」の窓
  U.move = (t) => `<div class="dlg"><div><h3>${t ? "記録を書き出す" : "記録を読みこむ"}</h3><p>${t ? "この文字をコピーして、新しい端末へ送ってください。新しい端末の「設定 → 読みこむ」にはりつけると、続きから遊べます。" : "前の端末で書き出した文字を、はりつけてください。今この端末にある記録は消えて、入れかわります。"}</p><textarea spellcheck="false" aria-label="引きつぎの文字" ${t ? "readonly" : 'placeholder="ここにはりつけ"'}>${t}</textarea><div class="row"><button class="btn" data-a="dlgx">とじる</button><button class="btn go" data-a="${t ? "copy" : "load"}">${t ? "コピー" : "入れかえる"}</button></div></div></div>`;
  U.dlg = (t, p, yes, a, no, nt) => `<div class="dlg"><div><h3>${t}</h3><p>${p}</p><div class="row"><button class="btn" data-a="${no || "dlgx"}">${nt || "やめる"}</button><button class="btn go" data-a="${a}">${yes}</button></div></div></div>`;
  U.count = (n) => `<div class="cnt num">${n}</div>`;
})(globalThis.YD = globalThis.YD || {});
