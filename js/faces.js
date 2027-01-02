/* =========================================================
   faces.js … 題字（ロゴ）と、登場人物の顔の絵（SVG）
   ========================================================= */
"use strict";
(function (YD) {
  /* ---------- 題字「ヨアケドリ」。1文字は100×100の中の線 ---------- */
  const G = [
    ["M13 15H84V93", "M17 52H84", "M11 87H84"],
    ["M9 17H90L63 47", "M49 40V60Q47 82 21 95"],
    ["M33 7L9 50", "M26 32H94", "M63 32V56Q61 82 33 95"],
    ["M29 6V96", "M29 41L74 65", "M62 9L71 27", "M80 4L89 22"],
    ["M23 10V60", "M75 6V54Q75 84 41 96"],
  ];
  YD.LOGO = G; // ムービーで、1画ずつ書くのに使う
  YD.logo = () => `<svg class="logo" viewBox="0 0 560 190" role="img" aria-label="ヨアケドリ"><defs><linearGradient id="lgA" gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="98"><stop offset="0" stop-color="#fffaf0"/><stop offset=".5" stop-color="#ffe2a8"/><stop offset="1" stop-color="#ff9a3c"/></linearGradient><radialGradient id="lgS"><stop offset="0" stop-color="#ffb54a" stop-opacity=".95"/><stop offset=".5" stop-color="#ff7a3a" stop-opacity=".35"/><stop offset="1" stop-color="#ff6a3a" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="280" cy="142" rx="270" ry="46" fill="url(#lgS)"/>
    <g fill="none" stroke-linejoin="miter" stroke-miterlimit="3">${["#0a1a26:30", "url(#lgA):15.5"].map((s) => { const [c, w] = [s.slice(0, s.lastIndexOf(":")), s.slice(s.lastIndexOf(":") + 1)]; return `<g stroke="${c}" stroke-width="${w}" ${c[0] === "#" ? 'opacity=".55"' : ""}>${G.map((g, i) => `<g transform="translate(${18 + i * 107} ${20 + [6, 0, -4, 0, 6][i]}) skewX(-7)">${g.map((d) => `<path d="${d}"/>`).join("")}</g>`).join("")}</g>`; }).join("")}</g>
    <path d="M20 147Q160 129 280 143Q400 129 540 147Q400 138 292 150L280 163L268 150Q160 138 20 147Z" fill="#ffd48a"/>
    <text x="280" y="184" text-anchor="middle" font-family="YoakeNum" font-size="17" letter-spacing="9" fill="#ffe9c4">THE LAST LAMPLIGHTER</text></svg>`;

  /* ---------- 顔：少ない色と、はっきりした影でかく ---------- */
  const F = {
    // ツグミ：灯台守。帽子とおかっぱ、ランタンの耳かざり
    tsugumi: `<rect width="120" height="120" fill="#1d4a58"/><circle cx="92" cy="26" r="40" fill="#ffb54a" opacity=".22"/><path d="M14 120Q18 92 46 88H74Q102 92 106 120Z" fill="#23303f"/><path d="M44 88L60 106L76 88L70 80H50Z" fill="#efe7d6"/><path d="M52 95L60 106L68 95L60 120Z" fill="#d2542c"/>
      <path d="M27 52Q24 86 33 92Q42 95 44 84V50ZM93 52Q96 86 87 92Q78 95 76 84V50Z" fill="#5b3326"/><path d="M50 74H70V88Q60 96 50 88Z" fill="#dba684"/><path d="M36 48Q35 72 47 81Q60 89 73 81Q85 72 84 48Q60 34 36 48Z" fill="#f6cfae"/><path d="M36 48Q35 72 47 81Q53 85 58 85.6Q43 74 44 50Z" fill="#e3ac8b"/>
      <path d="M31 58Q30 32 60 31Q90 32 89 58Q86 60 83 55Q78 47 74 46Q75 52 72 56Q64 50 60 46Q52 54 40 57Q35 60 31 58Z" fill="#74432f"/><path d="M60 31Q90 32 89 58Q86 60 83 55Q80 40 60 37Z" fill="#8d5538"/>
      <g fill="#2a1a20"><path d="M43 60Q49 55 55 60.5Q55 69 49 69.5Q43.500 69 43 60Z"/><path d="M65 60.5Q71 55 77 60Q76.500 69 71 69.5Q65 69 65 60.500Z"/></g><path d="M44.500 63.500Q49 61.500 53.600 64Q53 68.600 49 68.800Q45 68.500 44.500 63.500ZM66.400 64Q71 61.500 75.500 63.500Q75 68.500 71 68.800Q67 68.600 66.400 64Z" fill="#d98a34"/><circle cx="47" cy="61.500" r="1.700" fill="#fff"/><circle cx="69" cy="61.500" r="1.700" fill="#fff"/><path d="M42 53Q48 50.500 54 53M66 53Q72 50.500 78 53" stroke="#5b3326" stroke-width="1.800" fill="none" stroke-linecap="round"/><path d="M56 77Q60 80 64 77" stroke="#a8523f" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M40 71h6M74 71h6" stroke="#ef9a80" stroke-width="3" stroke-linecap="round" opacity=".55"/>
      <path d="M28 40Q28 16 60 15Q92 16 92 40Q76 32 60 32Q44 32 28 40Z" fill="#23303f"/><path d="M26 41Q42 31 60 31Q78 31 94 41L93 47Q78 38 60 38Q42 38 27 47Z" fill="#e8e0cf"/><path d="M60 15Q92 16 92 40Q80 34 68 32.500Q72 22 60 15Z" fill="#31445a"/><circle cx="60" cy="26" r="6" fill="#ffc45e"/><circle cx="60" cy="26" r="3" fill="#fff3cf"/><path d="M89 76v5" stroke="#c49a44" stroke-width="1.500"/><rect x="85.500" y="81" width="7" height="9" rx="1.500" fill="#ffc45e" stroke="#8a5a22" stroke-width="1.500"/>`,
    // アトリ：点灯士。飛行帽と、琥珀色のゴーグル、朱のマフラー
    atori: `<rect width="120" height="120" fill="#33424f"/><path d="M0 74L120 22V0H0Z" fill="#3f5262"/><path d="M12 120Q18 94 44 90H78Q104 94 110 120Z" fill="#d9d3c4"/><path d="M12 120Q18 94 44 90L52 120Z" fill="#b7b1a4"/><path d="M36 86Q60 100 86 85L91 97Q62 113 32 98Z" fill="#e2452b"/><path d="M80 94L100 120H84L70 100Z" fill="#c23320"/><path d="M36 86Q60 100 86 85L87.500 89Q60 104 34.500 90Z" fill="#ff6a48"/>
      <path d="M38 50Q37 74 49 83Q60 90 71 83Q83 74 82 50Z" fill="#eec09c"/><path d="M38 50Q37 74 49 83Q54 86 58 87Q46 74 46 50Z" fill="#cf9674"/><path d="M29 58Q26 20 60 18Q94 20 91 58L88 80Q83 86 79 78L80 54Q60 46 40 54L41 78Q37 86 32 80Z" fill="#7a4a2e"/><path d="M60 18Q94 20 91 58L88 80Q83 86 79 78L80 54Q72 50 64 49.500Q72 30 60 18Z" fill="#94603c"/><path d="M29 41Q60 30 91 41L91 47Q60 36 29 47Z" fill="#4c2d1c"/>
      <path d="M34 52Q34 44 45 44H75Q86 44 86 52V60Q85 69 75 69H68Q63 69 60 63Q57 69 52 69H45Q35 69 34 60Z" fill="#3a2a22"/><path d="M38 53Q38 48 45 48H54Q57 48 57 53V59Q56 65 51 65H46Q38.500 65 38 59ZM63 53Q63 48 66 48H75Q82 48 82 53V59Q81.500 65 74 65H69Q64 65 63 59Z" fill="#ffae3d"/><path d="M41 51H52L43 61Q41 59 41 56ZM66 51H77L68 61Q66 59 66 56Z" fill="#ffe7ae"/><path d="M55 77Q61 78 66 75" stroke="#8f4a38" stroke-width="2.200" fill="none" stroke-linecap="round"/><circle cx="34" cy="70" r="5.500" fill="#c49a44"/><circle cx="87" cy="70" r="5.500" fill="#c49a44"/><path d="M46 44Q50 38 58 40Q54 41 54 44ZM58 44Q64 37 72 41Q66 41 65 44Z" fill="#23262e"/>`,
    // 女王：大きな桃色の目と、金の冠
    queen: `<rect width="120" height="120" fill="#1a1428"/><circle cx="60" cy="50" r="52" fill="#4a2a66" opacity=".55"/><path d="M16 120Q24 88 60 86Q96 88 104 120Z" fill="#2c2142"/><path d="M40 92L60 112L80 92L60 88Z" fill="#c49a44"/><path d="M34 44Q30 76 60 92Q90 76 86 44Q60 26 34 44Z" fill="#2f2350"/><path d="M34 44Q30 76 60 92Q46 70 48 38Q40 39 34 44Z" fill="#211838"/><path d="M36 50Q52 48 56 64Q50 74 42 70Q35 64 36 50ZM84 50Q68 48 64 64Q70 74 78 70Q85 64 84 50Z" fill="#ff4fa0"/><path d="M39 53Q49 53 53 63Q48 64 43 61Q39 58 39 53ZM81 53Q71 53 67 63Q72 64 77 61Q81 58 81 53Z" fill="#ffc2de"/><path d="M53 80L60 86L67 80" stroke="#c49a44" stroke-width="2.500" fill="none"/><path d="M34 42L26 12L44 28L50 4L60 24L70 4L76 28L94 12L86 42Q60 28 34 42Z" fill="#e6c066"/><path d="M60 24L70 4L76 28L94 12L86 42Q74 35 60 34Z" fill="#c49a44"/><circle cx="60" cy="33" r="4" fill="#ff4fa0"/>`,
  };
  YD.face = (k) => `<svg viewBox="0 0 120 120" aria-hidden="true">${F[k] || ""}</svg>`;
})(globalThis.YD = globalThis.YD || {});
