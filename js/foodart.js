// =============================================================
// foodart.js: drawings of the food, seen from above. A dish is a plate, bowl, tray or leaf, a base, and what's on it,
// so any meal the app can name gets a picture, including ones people type in and dishes worked out from ingredients.
// Decoration only: every picture is hidden from screen readers and the name is always written beside it.
// No text from the user reaches the SVG. A typed name only chooses between the parts below.
// =============================================================
const FoodArt = (() => {
  "use strict";
  // The same dish always looks the same, so the "random" parts come from a fixed seed
  const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const n1 = v => Math.round(v * 10) / 10;
  const at = (x, y, body, turn = 0, size = 1) => `<g transform="translate(${n1(x)} ${n1(y)})${turn ? ` rotate(${turn})` : ""}${size !== 1 ? ` scale(${size})` : ""}">${body}</g>`;
  const dot = (x, y, r, fill, more = "") => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${fill}" ${more}/>`;
  // A soft uneven round shape, for anything spooned onto a plate
  function blob(r, wobble, seed, fill, more = "") {
    const rnd = seeded(seed), n = 11, p = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, d = r * (1 - wobble / 2 + rnd() * wobble); p.push([Math.cos(a) * d, Math.sin(a) * d]); }
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = mid(p[n - 1], p[0]);
    return `<path d="M${n1(s[0])} ${n1(s[1])}${p.map((q, i) => { const m = mid(q, p[(i + 1) % n]); return `Q${n1(q[0])} ${n1(q[1])} ${n1(m[0])} ${n1(m[1])}`; }).join("")}Z" fill="${fill}" ${more}/>`;
  }
  // Short strokes spread evenly over a circle: rice grains, chopped herbs, oats
  function flecks(count, r, len, seed, stroke, w) {
    const rnd = seeded(seed); let d = "";
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + rnd() * .5, q = Math.sqrt((i + .5) / count) * r, t = rnd() * Math.PI, x = Math.cos(a) * q, y = Math.sin(a) * q;
      d += `M${n1(x - Math.cos(t) * len / 2)} ${n1(y - Math.sin(t) * len / 2)}l${n1(Math.cos(t) * len)} ${n1(Math.sin(t) * len)}`;
    }
    return `<path d="${d}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
  }
  // Loose loops of noodle, dark strands under light ones so they read as a pile
  function strands(r, seed, under, light, dark, w) {
    const rnd = seeded(seed), one = (n, reach) => {
      let d = "";
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.28, q = rnd() * r * .5, x = Math.cos(a) * q, y = Math.sin(a) * q, k = r * reach * (.32 + rnd() * .3), t = rnd() * 6.28, c = Math.cos(t), s = Math.sin(t);
        d += `M${n1(x - c * k)} ${n1(y - s * k)}C${n1(x - c * k * .3 - s * k)} ${n1(y - s * k * .3 + c * k)} ${n1(x + c * k * .3 - s * k)} ${n1(y + s * k * .3 + c * k)} ${n1(x + c * k)} ${n1(y + s * k)}S${n1(x + c * k * .5 + s * k * .9)} ${n1(y + s * k * .5 - c * k * .9)} ${n1(x)} ${n1(y)}`;
      }
      return d;
    };
    const path = (d, c, sw) => `<path d="${d}" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" fill="none"/>`;
    const a = one(13, 1.05), b = one(11, 1);
    return blob(r, .12, seed + 5, under) + path(a, dark, w + 2) + path(a, light, w) + path(b, dark, w + 2) + path(b, light, w);
  }

  // ---------- what it's served on (centre 160,160) ----------
  const shade = '<ellipse cx="166" cy="176" rx="138" ry="134" fill="#1d3326" opacity=".16"/>';
  const ring = (n, r, f) => Array.from({ length: n }, (_, i) => { const a = i / n * 360; return `<g transform="rotate(${n1(a)} 160 160) translate(160 ${160 - r})">${f(i)}</g>`; }).join("");
  const VESSEL = {
    // Enamel plate with a green rim
    plate: () => `${shade}${dot(160, 160, 140, "#2f6b4a")}${dot(160, 160, 134, "#fffaf0")}${dot(160, 160, 106, "#f6eedb")}${dot(160, 160, 103, "#fdf7e9")}<path d="M44 128a122 122 0 0 1 62-78" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>`,
    // Soup bowl with the red flowers kopitiam bowls have
    bowl: () => `${shade}${dot(160, 160, 138, "#fffaf0")}${dot(160, 160, 138, "none", 'stroke="#b9432f" stroke-width="4"')}${ring(10, 123, i => i % 2 ? '<path d="M-9 4q9-13 18 0-9 5-18 0z" fill="#2f6b4a"/>' : '<g fill="#c9472f"><circle cx="-6" r="5"/><circle cx="6" r="5"/><circle cy="-6" r="5"/><circle cy="6" r="5"/></g><circle r="3.4" fill="#f4c84f"/>')}${dot(160, 160, 109, "#e4d8bd")}`,
    // Steel mamak tray
    tray: () => `<rect x="24" y="58" width="282" height="228" rx="34" fill="#1d3326" opacity=".16"/><rect x="18" y="44" width="284" height="230" rx="34" fill="#aebbb8"/><rect x="23" y="49" width="274" height="220" rx="30" fill="#dfe6e2"/><rect x="33" y="59" width="254" height="200" rx="23" fill="#cbd5d1"/><path d="M52 66h120M42 100V84q0-12 10-18" stroke="#f7faf7" stroke-width="5" stroke-linecap="round" fill="none"/>`,
    // Banana leaf
    leaf: () => `<path d="M30 190C30 90 120 44 296 50c16 96-36 222-168 226C70 276 30 250 30 190z" fill="#1d3326" opacity=".16" transform="translate(6 12)"/><path d="M26 186C26 86 118 40 298 46c12 100-38 224-170 228C68 274 26 246 26 186z" fill="#4d8a4f"/><path d="M298 46C200 96 110 170 44 250" stroke="#a9cc7c" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M254 72l28 50M218 96l44 74M182 122l48 84M146 150l44 84M110 182l30 74M242 78 150 64M206 102 106 88M170 130 62 124M134 160 34 172" stroke="#3d7443" stroke-width="3" fill="none" stroke-linecap="round"/>`
  };

  // ---------- the base ----------
  const rice = (r, seed, fill = "#fffdf4", grain = "#d9cda9", n = 60) => blob(r, .1, seed, "#cdbf98", 'transform="translate(3 5)"') + blob(r, .1, seed, fill) + flecks(n, r * .88, 7, seed + 3, grain, 2.6);
  const BASE = {
    rice: () => at(140, 136, rice(68, 11)),
    ricered: () => at(140, 136, rice(68, 11, "#fbe9c0", "#d9b56d")),
    friedrice: () => at(160, 158, rice(92, 17, "#edbf6c", "#c98d3a", 120) + flecks(26, 80, 9, 9, "#4f8a48", 5) + flecks(20, 82, 8, 23, "#e0692f", 5.5)),
    porridge: () => dot(160, 160, 103, "#f7efda") + at(160, 160, flecks(70, 92, 6, 31, "#e2d5b4", 3)) + '<path d="M92 128q26-42 78-44" stroke="#fffdf6" stroke-width="7" stroke-linecap="round" fill="none"/>',
    oats: () => dot(160, 160, 103, "#ecd9b2") + at(160, 160, flecks(90, 94, 6, 37, "#c9aa73", 5)),
    soup: () => dot(160, 160, 103, "#e9c98a") + at(160, 160, strands(78, 41, "#dfb974", "#f8dd9a", "#c99a4c", 6)),
    soupwhite: () => dot(160, 160, 103, "#e8d3a2") + at(160, 160, strands(76, 43, "#e3cd9b", "#fff6dc", "#cbb27c", 7)),
    clear: () => dot(160, 160, 103, "#ecd49a") + '<path d="M84 138q18-44 66-56" stroke="#f8e9c0" stroke-width="6" stroke-linecap="round" fill="none"/>',
    laksa: () => dot(160, 160, 103, "#dd7c33") + at(160, 160, strands(74, 47, "#d9722b", "#fbd98b", "#b95a1e", 6) + flecks(16, 96, 1, 3, "#f8a94a", 8)),
    fried: () => at(160, 160, strands(88, 53, "#a8562a", "#eeb04f", "#a55a24", 6)),
    flat: () => at(160, 160, strands(86, 59, "#7d4526", "#c98a54", "#6f3b1f", 11)),
    bihun: () => at(160, 160, strands(88, 61, "#c99b56", "#f7dfa8", "#c39a58", 3.4)),
    dry: () => at(146, 156, strands(78, 67, "#935029", "#f0c169", "#a4642d", 5))
  };

  // ---------- what goes on it (drawn around 0,0, about 35 across each way) ----------
  const ROTI = (r, seed) => blob(r, .14, seed, "#a86d2c", 'transform="translate(3 5)"') + blob(r, .14, seed, "#eec27a") + `<path d="M0-6c14 0 14 20-2 20s-26-20-6-34 48-2 46 24-36 42-62 26-34-58-4-76" stroke="#cf9445" stroke-width="5" fill="none" stroke-linecap="round" transform="scale(${n1(r / 62)})"/>` + `<g fill="#b87530" opacity=".85" transform="scale(${n1(r / 62)})"><ellipse cx="-24" cy="-20" rx="10" ry="6"/><ellipse cx="26" cy="-28" rx="8" ry="6"/><ellipse cx="22" cy="24" rx="11" ry="7"/><ellipse cx="-20" cy="30" rx="8" ry="5"/></g>`;
  const dish = (fill, inside) => `${dot(2, 5, 37, "#1d3326", 'opacity=".18"')}${dot(0, 0, 37, "#fffaf0")}${dot(0, 0, 37, "none", 'stroke="#2f6b4a" stroke-width="2.5"')}${dot(0, 0, 29, fill)}${inside}<path d="M-19-10q6-11 17-12" stroke="#fff" stroke-opacity=".6" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  const SLICE = '<rect x="-36" y="-36" width="72" height="72" rx="15" fill="#a9672b"/><rect x="-31" y="-31" width="62" height="62" rx="11" fill="#f1cd8d"/>';
  const PART = {
    egg: () => blob(33, .24, 71, "#d8cfae", 'transform="translate(2 4)"') + blob(33, .24, 71, "#fffef8", 'stroke="#d99b4a" stroke-width="2"') + dot(2, -1, 14, "#f3a627") + '<path d="M-6-6q4-6 10-5" stroke="#ffdc86" stroke-width="3.5" stroke-linecap="round" fill="none"/>',
    boiled: () => [[-15, -8, -20], [15, 10, 14]].map(([x, y, t]) => at(x, y, '<ellipse cx="2" cy="4" rx="18" ry="23" fill="#1d3326" opacity=".18"/><ellipse rx="18" ry="23" fill="#fffef6" stroke="#e0d5b2" stroke-width="1.5"/><circle cy="4" r="10.5" fill="#f0a024"/><path d="M-4 0q3-4 7-3" stroke="#ffd880" stroke-width="2.6" stroke-linecap="round" fill="none"/>', t)).join(""),
    omelette: () => blob(42, .16, 73, "#b97a26", 'transform="translate(2 5)"') + blob(42, .16, 73, "#f3bf49") + flecks(16, 32, 7, 13, "#d38b2c", 5) + flecks(12, 34, 6, 29, "#5b8f45", 4),
    chicken: () => '<path d="M24 22 40 38" stroke="#fff6df" stroke-width="10" stroke-linecap="round"/><circle cx="42" cy="34" r="6" fill="#fff6df"/><circle cx="36" cy="42" r="6" fill="#fff6df"/><path d="M30 24C20 40-22 38-34 12S-24-40 4-36s40 40 26 60z" fill="#8a451d"/><path d="M27 19C17 33-20 31-30 9S-22-36 2-32s37 34 25 51z" fill="#c9752f"/><path d="M-20 4q-4-20 14-26" stroke="#eba654" stroke-width="6" stroke-linecap="round" fill="none"/><g fill="#94501f"><circle cx="6" cy="-14" r="3"/><circle cx="14" cy="2" r="3.5"/><circle cx="-4" cy="10" r="3"/><circle cx="-14" cy="14" r="2.4"/></g>',
    poached: () => [-27, -9, 9, 27].map((x, i) => at(x, (i % 2) * 3, '<rect x="-10" y="-27" width="21" height="55" rx="9" fill="#c99d59"/><rect x="-10" y="-28" width="17" height="54" rx="8" fill="#fdf0d2"/><path d="M8-22v44" stroke="#dba24d" stroke-width="4" stroke-linecap="round"/>', 6)).join(""),
    shredded: () => flecks(26, 32, 17, 79, "#c99b5b", 8) + flecks(26, 32, 17, 79, "#fbeacb", 5),
    charsiu: () => [-24, -8, 8, 24].map((x, i) => at(x, (i % 2) * 4, '<ellipse rx="10" ry="25" fill="#7c2417"/><ellipse cx="-1.5" cy="-1" rx="7" ry="21" fill="#d9674a"/><path d="M-3-12q3 12 0 24" stroke="#f3b39a" stroke-width="2.6" fill="none" stroke-linecap="round"/>', 10)).join(""),
    beef: () => [[-18, -14, 5], [15, -18, 40], [-6, 14, 70], [25, 12, 15]].map(([x, y, t], i) => at(x, y, blob(19, .3, 83 + i, "#4a2514", 'transform="translate(1 4)"') + blob(19, .3, 83 + i, "#7d3f20") + '<path d="M-9-3q8-6 17-1M-6 6q7-3 12 1" stroke="#b9713e" stroke-width="3" fill="none" stroke-linecap="round"/>', t)).join("") + flecks(9, 30, 5, 5, "#e2b45f", 3),
    fish: () => '<path d="M-46 0C-24-32 22-28 34-3l19-15q-4 17 0 34L34 5C20 28-24 30-46 0z" fill="#6f5a34"/><path d="M-43-3C-22-31 20-27 31-5l17-12q-4 13-1 27L30 2C18 23-24 25-43-3z" fill="#d9a857"/><path d="m-18-17 9 29M-3-19l9 31M12-17l8 24" stroke="#8c6129" stroke-width="4" stroke-linecap="round"/><circle cx="-31" cy="-5" r="4" fill="#fffaf0"/><circle cx="-31" cy="-5" r="2" fill="#243d30"/>',
    sardines: () => blob(42, .16, 89, "#c04a26") + [-13, 4, 21].map((y, i) => at(i * 4 - 4, y - 4, '<path d="M-33 0Q-6-15 28 0-6 13-33 0z" fill="#8fa3a6"/><path d="M-28-2Q-4-11 20-2" stroke="#e5eeee" stroke-width="3" fill="none" stroke-linecap="round"/>', -8)).join(""),
    tuna: () => blob(30, .24, 97, "#c69566") + flecks(24, 26, 9, 7, "#f4d5b2", 6),
    prawns: () => [[-18, -8, 0], [18, -12, 80], [2, 18, 190]].map(([x, y, t]) => at(x, y, '<path d="M-12 10C-20-12 8-22 15-4c4 12-9 17-13 9" stroke="#c9502c" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M-12 10C-20-12 8-22 15-4c4 12-9 17-13 9" stroke="#f7a37c" stroke-width="9" stroke-linecap="round" fill="none"/><path d="m-13 11-6 8m6-8 3 10" stroke="#c9502c" stroke-width="4" stroke-linecap="round"/>', t)).join(""),
    tofu: () => [[-20, -14, -10], [14, -18, 12], [-8, 14, 8], [26, 12, -14]].map(([x, y, t]) => at(x, y, '<rect x="-14" y="-11" width="30" height="28" rx="5" fill="#9c6425"/><rect x="-15" y="-14" width="30" height="27" rx="5" fill="#ebb75d"/><path d="M-9-7h13" stroke="#fbdc96" stroke-width="4" stroke-linecap="round"/>', t)).join(""),
    fishball: () => [[-20, -8], [8, -20], [20, 8], [-6, 18]].map(([x, y]) => dot(x + 1, y + 3, 14.5, "#a48a57") + dot(x, y, 14, "#fff9e8") + dot(x - 4, y - 5, 4, "#ffffff")).join(""),
    beans: () => { const r = seeded(101); return Array.from({ length: 24 }, (_, i) => { const a = i * 2.4, q = Math.sqrt(i / 24) * 32; return `<ellipse cx="${n1(Math.cos(a) * q)}" cy="${n1(Math.sin(a) * q)}" rx="7" ry="5" fill="${i % 3 ? "#d99a3b" : "#eab85c"}" stroke="#a96e22" stroke-width="1.5" transform="rotate(${n1(r() * 180)} ${n1(Math.cos(a) * q)} ${n1(Math.sin(a) * q)})"/>`; }).join(""); },
    greens: () => [[-16, -10, -50], [12, -18, 20], [22, 10, 80], [-6, 16, 150], [0, 0, -10], [-26, 12, 220]].map(([x, y, t], i) => at(x, y, `<path d="M0 20C-19 8-17-17 0-25 17-17 19 8 0 20z" fill="${["#3f7f44", "#5a9a4c", "#2f6b3c"][i % 3]}"/><path d="M0 22V-15" stroke="#cfe39a" stroke-width="3.4" stroke-linecap="round"/>`, t)).join(""),
    veg: () => PART.greens() + at(-13, -9, PART.coin()) + at(15, 9, PART.coin()) + at(5, -16, PART.coin(), 0, .8),
    coin: () => dot(1, 2, 10.5, "#a94b17") + dot(0, 0, 10, "#ee8434") + dot(0, 0, 4, "#f9b469"),
    carrots: () => [[-19, -10], [4, -20], [21, -3], [-5, 6], [-20, 17], [13, 19]].map(([x, y]) => at(x, y, PART.coin(), 0, 1.15)).join(""),
    tomato: () => [[-14, -8, -20], [16, -4, 60], [0, 17, 150]].map(([x, y, t]) => at(x, y, '<path d="M-18-7A19 19 0 0 0 18-7z" fill="#b7331f" transform="translate(0 2) scale(1.12)"/><path d="M-18-7A19 19 0 0 0 18-7z" fill="#e8573b"/><path d="M-9-4q2 8 7 9M3 5q5-2 7-8" stroke="#f9b79c" stroke-width="3" stroke-linecap="round" fill="none"/>', t)).join(""),
    cucumber: () => [[-21, 9], [-4, -3], [15, -13]].map(([x, y]) => dot(x + 1, y + 3, 18, "#1d3326", 'opacity=".15"') + dot(x, y, 18, "#4c8a4a") + dot(x, y, 15, "#e4f0c0") + [0, 1, 2, 3, 4, 5].map(i => dot(x + Math.cos(i * 1.047) * 7, y + Math.sin(i * 1.047) * 7, 1.7, "#a9c77a")).join("")).join(""),
    sambal: () => blob(25, .22, 103, "#7f1f13", 'transform="translate(2 4)"') + blob(25, .22, 103, "#bd3621") + flecks(13, 18, 5, 19, "#f0803f", 3.6) + '<path d="M-13-8q5-8 13-8" stroke="#f08a67" stroke-width="3.6" stroke-linecap="round" fill="none"/>',
    ikanbilis: () => flecks(17, 28, 19, 107, "#7c5a33", 7) + flecks(17, 28, 19, 107, "#c9a269", 3.6) + [[-16, 8], [6, -12], [15, 14], [-4, 20], [-20, -14], [22, -8]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="6" fill="#b4572c" stroke="#7d3517" stroke-width="1.5"/>`).join(""),
    potato: () => [[-18, -10, 10], [14, -14, 50], [-4, 14, 80], [24, 12, 30]].map(([x, y, t], i) => at(x, y, blob(17, .22, 109 + i, "#a8742c", 'transform="translate(1 4)"') + blob(17, .22, 109 + i, "#f0c566") + '<path d="M-7-5q6-5 12-2" stroke="#fbe6ae" stroke-width="3" stroke-linecap="round" fill="none"/>', t)).join(""),
    dhal: () => dish("#e8a936", flecks(16, 22, 5, 5, "#f8d47c", 5) + flecks(5, 18, 5, 11, "#4f8a48", 3.4)),
    curry: () => dish("#c9571f", flecks(10, 22, 1, 7, "#f29a45", 6)),
    chutney: () => dish("#f8f3e2", flecks(9, 20, 5, 7, "#5b8f45", 3)),
    chilli: () => at(0, 0, dish("#d1391f", flecks(8, 20, 4, 13, "#f8b04a", 3.4)), 0, .8),
    soupcup: () => dish("#edcf8c", flecks(6, 18, 5, 3, "#4f8a48", 4)),
    onion: () => flecks(16, 34, 7, 113, "#3f8a44", 5),
    crisp: () => flecks(12, 24, 9, 127, "#9a5a22", 4.5),
    chilliring: () => [[-14, 8], [10, -10], [16, 14]].map(([x, y]) => dot(x, y, 5, "none", 'stroke="#d63c22" stroke-width="4"')).join(""),
    lime: () => dot(1, 3, 17, "#1d3326", 'opacity=".15"') + dot(0, 0, 17, "#5f9a3c") + dot(0, 0, 13.5, "#dcea9a") + '<path d="M0-12v24M-11-6 11 6M-11 6 11-6" stroke="#a8c763" stroke-width="2.4"/>',
    roti: () => ROTI(62, 131),
    thosai: () => '<path d="M-78 24C-70-34 18-60 82-26 60 34-22 58-78 24z" fill="#a3672a" transform="translate(3 6)"/><path d="M-78 24C-70-34 18-60 82-26 60 34-22 58-78 24z" fill="#e9b566"/><path d="M-78 24C-40 6 20-22 82-26" stroke="#b87530" stroke-width="5" fill="none"/><path d="M-50 2C-26-22 14-36 44-32M-40 28C0 26 38 10 60-10" stroke="#f7d79a" stroke-width="5" stroke-linecap="round" fill="none"/>',
    chapati: () => blob(58, .08, 137, "#a3672a", 'transform="translate(3 5)"') + blob(58, .08, 137, "#e6be83") + '<g fill="#b1793c"><ellipse cx="-22" cy="-18" rx="11" ry="8"/><ellipse cx="18" cy="-26" rx="7" ry="5"/><ellipse cx="24" cy="12" rx="12" ry="8"/><ellipse cx="-12" cy="24" rx="9" ry="6"/><circle cx="0" cy="-2" r="4"/></g>',
    toast: () => at(4, 5, '<rect x="-36" y="-36" width="72" height="72" rx="15" fill="#1d3326" opacity=".18"/>') + SLICE + flecks(14, 27, 4, 139, "#d89b4c", 4),
    kaya: () => PART.toast() + '<path d="M-24-20Q0-30 24-18q7 20-3 40-22 8-43 0-8-22-2-42z" fill="#7a8f3a"/><rect x="-9" y="-12" width="20" height="17" rx="3" fill="#fbe48f" transform="rotate(-9)"/>',
    pbtoast: () => PART.toast() + '<path d="M-24-20Q0-30 24-18q7 20-3 40-22 8-43 0-8-22-2-42z" fill="#b9742f"/><path d="M-14-8q14-9 28 0M-14 6q14-9 26 0" stroke="#dea257" stroke-width="4" stroke-linecap="round" fill="none"/>',
    sandwich: () => [[-26, -14, 0], [28, 16, 180]].map(([x, y, t]) => at(x, y, '<path d="M-44 34 38 34-3-44z" fill="#1d3326" opacity=".18" transform="translate(3 5)"/><path d="M-46 32 40 32-3-46z" fill="#a9672b" stroke="#a9672b" stroke-width="8" stroke-linejoin="round"/><path d="M-37 24 31 24-3-38z" fill="#f6dba6" stroke="#f6dba6" stroke-width="6" stroke-linejoin="round"/><path d="M-44 36h82" stroke="#5a9a4c" stroke-width="6" stroke-linecap="round"/>', t)).join(""),
    onigiri: () => [[-42, 10, -8], [42, -6, 10]].map(([x, y, t]) => at(x, y, '<path d="M-34 32 34 32 0-34z" fill="#cdbf98" stroke="#cdbf98" stroke-width="22" stroke-linejoin="round" transform="translate(3 5)"/><path d="M-34 32 34 32 0-34z" fill="#fffdf4" stroke="#fffdf4" stroke-width="22" stroke-linejoin="round"/><path d="M-19 8h38v35h-38z" fill="#22392c"/>' + at(0, -12, flecks(12, 16, 6, 5, "#d9cda9", 2.6)), t)).join(""),
    banana: () => [[-22, 6], [-3, -9], [18, 4], [2, 16]].map(([x, y]) => dot(x + 1, y + 3, 14, "#a58225") + dot(x, y, 14, "#f6d761") + dot(x, y, 11, "#fff3c0") + dot(x, y, 2.6, "#c79d3c")).join(""),
    apple: () => [[-17, 0, -30], [6, -8, 10], [22, 12, 50]].map(([x, y, t]) => at(x, y, '<path d="M-7-25C18-20 18 20-7 25-1 8-1-8-7-25z" fill="#c23a29"/><path d="M-10-22C10-18 10 18-10 22-5 8-5-8-10-22z" fill="#fff2cd"/>', t)).join(""),
    appleone: () => dot(1, 4, 28, "#8f2a1c") + dot(0, 1, 28, "#d24a33") + '<path d="M0-22q1-10 9-13" stroke="#6b4423" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M4-27q12-10 21 0-11 7-21 0z" fill="#4c8a4a"/><path d="M-17-5q3-11 13-14" stroke="#f59a80" stroke-width="5" stroke-linecap="round" fill="none"/>',
    orange: () => [[-16, -5], [16, 7]].map(([x, y]) => dot(x + 1, y + 3, 19, "#b0601a") + dot(x, y, 19, "#ee9330") + dot(x, y, 15.5, "#fbc768") + `<path d="M${x} ${y - 14}v28M${x - 12} ${y - 7}l24 14M${x - 12} ${y + 7}l24-14" stroke="#ee9330" stroke-width="2.4"/>`).join(""),
    milk: () => dot(3, 6, 27, "#1d3326", 'opacity=".18"') + dot(0, 0, 27, "#dfe9ea") + dot(0, 0, 22, "#fffdf6") + '<path d="M-12-8q5-8 13-8" stroke="#e2d9bd" stroke-width="4" stroke-linecap="round" fill="none"/>',
    drink: () => '<path d="M30-9h12q12 0 12 11T42 13H28" stroke="#fffaf0" stroke-width="8" fill="none"/>' + dot(2, 5, 37, "#1d3326", 'opacity=".18"') + dot(0, 0, 37, "#fffaf0") + dot(0, 0, 37, "none", 'stroke="#c9472f" stroke-width="2.5"') + dot(0, 0, 30, "#c98a54") + dot(-4, -4, 19, "#e2b684") + '<path d="M-19-10q6-11 17-12" stroke="#fff" stroke-opacity=".6" stroke-width="3.5" stroke-linecap="round" fill="none"/>',
    fruitwhole: () => at(-38, 20, dot(3, 6, 42, "#8f2a1c") + dot(0, 0, 42, "#d24a33") + '<path d="M0-34q2-16 14-20" stroke="#6b4423" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M8-42q18-14 30 0-16 10-30 0z" fill="#4c8a4a"/><path d="M-26-10q4-16 18-20" stroke="#f59a80" stroke-width="7" stroke-linecap="round" fill="none"/>') + at(44, -24, dot(3, 6, 36, "#b0601a") + dot(0, 0, 36, "#ee9330") + '<path d="M-20-8q4-14 16-16" stroke="#fdcf86" stroke-width="6" stroke-linecap="round" fill="none"/>' + dot(6, -6, 4, "#4c8a4a")) + '<path d="M-20 74C28 86 74 58 84 14q8-2 12 4C94 78 36 112-18 92q-8-10-2-18z" fill="#c79d2c"/><path d="M-20 72C28 82 72 54 84 14q6-2 9 2C88 68 34 100-18 86q-6-7-2-14z" fill="#f6d14f"/>',
    cupnoodle: () => dot(4, 8, 96, "#1d3326", 'opacity=".18"') + dot(0, 0, 96, "#fffaf0") + dot(0, 0, 92, "#c9472f") + dot(0, 0, 80, "#fffaf0") + dot(0, 0, 74, "#dc9a45") + strands(60, 149, "#d8953f", "#fbdd93", "#c4823a", 5) + at(-18, 12, PART.onion()) + at(20, -14, flecks(8, 26, 6, 5, "#e0692f", 8))
  };

  // ---------- which picture a meal gets ----------
  const L = [218, 186], M = [122, 222], R = [222, 112], X = [178, 238]; // free places beside a mound of rice
  const riceplate = (...parts) => ["plate", "rice", ...parts.map((p, i) => [p, ...[L, M, R][i]])];
  const top = (...parts) => parts.map((p, i) => [p, ...[[196, 178], [122, 186], [170, 116], [216, 124]][i]]);
  const BUY = {
    nasilemak: ["leaf", "rice", ["sambal", 222, 116], ["boiled", 212, 184], ["ikanbilis", 140, 228], ["cucumber", 78, 206]],
    nasigorengkg: ["plate", "friedrice", ["egg", 178, 146, 0, 1.25], ["cucumber", 90, 216, 0, .9], ["ikanbilis", 214, 214, 0, .8]],
    rendang: riceplate("beef", "sambal", "cucumber"),
    nasikandar: ["plate", "ricered", ["chicken", 218, 182], ["curry", 124, 226], ["veg", 222, 104, 0, .85]],
    bananaleaf: ["leaf", "rice", ["dhal", 222, 112], ["veg", 212, 188, 0, .9], ["potato", 136, 230, 0, .9], ["chutney", 72, 204, 0, .7]],
    chickenrice: ["plate", "ricered", ["poached", 212, 186, -14, 1.05], ["cucumber", 116, 222], ["chilli", 226, 106]],
    chickenporridge: ["bowl", "porridge", ["shredded", 168, 158, 0, 1.2], ["onion", 150, 130], ["crisp", 196, 190]],
    ecorice: riceplate("chicken", "veg", "greens"),
    ecoriceegg: riceplate("egg", "veg", "greens"),
    ecoricetofu: riceplate("tofu", "veg", "greens"),
    ecoriceveg: riceplate("veg", "greens", "carrots"),
    rahmah: riceplate("chicken", "greens", "cucumber"),
    onigiri: ["plate", null, ["onigiri", 160, 160, 0, 1.05]],
    currylaksa: ["bowl", "laksa", ["prawns", 192, 178], ["tofu", 118, 186, 0, .9], ["boiled", 158, 108, 90, .85], ["lime", 224, 122, 0, .9]],
    panmee: ["bowl", "soupwhite", ["greens", 196, 176], ["ikanbilis", 122, 180, 0, .8], ["crisp", 164, 112]],
    yongtaufoo: ["bowl", "clear", ["tofu", 118, 130, 0, 1.1], ["fishball", 198, 128, 0, 1.1], ["greens", 164, 204], ["chilliring", 210, 186]],
    storenoodles: [null, null, ["cupnoodle", 160, 160, 0, 1.3]],
    charkwayteow: ["plate", "flat", ["prawns", 196, 150], ["onion", 140, 134, 0, 1.4], ["egg", 122, 198, 0, .8], ["chilliring", 190, 212]],
    meegoreng: ["plate", "fried", ["tofu", 192, 136, 0, .85], ["egg", 128, 144, 0, 1], ["lime", 218, 212], ["greens", 150, 214, 0, .75]],
    wantanmee: ["plate", "dry", ["charsiu", 214, 176, 0, 1.1], ["greens", 128, 218, 0, .95], ["onion", 150, 120]],
    bihungoreng: ["plate", "bihun", ["egg", 178, 146, 0, 1.15], ["carrots", 114, 184, 0, .7], ["onion", 190, 214]],
    roticanai: ["tray", null, ["roti", 112, 132], ["roti", 146, 190, 60, .9], ["dhal", 246, 112, 0, 1.05], ["curry", 246, 206, 0, .95]],
    rotitelur: ["tray", null, ["roti", 124, 160, 0, 1.2], ["egg", 124, 158, 0, 1], ["dhal", 246, 118, 0, 1.05], ["onion", 128, 210, 0, .8]],
    thosai: ["tray", null, ["thosai", 132, 132], ["thosai", 142, 196, 6, .95], ["dhal", 254, 102], ["chutney", 256, 214, 0, .9]],
    chapati: ["tray", null, ["chapati", 106, 136], ["chapati", 142, 190], ["dhal", 246, 112, 0, 1.05], ["veg", 248, 206, 0, .85]],
    kayatoast: ["plate", null, ["kaya", 112, 120, -8, 1.1], ["kaya", 142, 206, 6, 1.1], ["boiled", 220, 158, 0, 1.15]],
    tunasandwich: ["plate", null, ["sandwich", 160, 160, -8, 1.3]]
  };
  const PROTEIN = [["chicken", "chicken"], ["beef", "beef"], ["lamb", "beef"], ["fish", "fish"], ["sardines", "sardines"], ["tuna", "tuna"], ["prawns", "prawns"], ["pork", "charsiu"], ["tofu", "tofu"], ["eggs", "egg"], ["beans", "beans"], ["peanuts", "ikanbilis"]];
  const SIDE = [["greens", "greens"], ["veg", "veg"], ["rootveg", "carrots"], ["tomato", "tomato"], ["potato", "potato"], ["sweetpotato", "potato"]];
  const FRUIT = [["banana", "banana"], ["apple", "apple"], ["citrus", "orange"]];
  // From the words of the name and the ingredients. Only shows a food that one of them mentions.
  function guess(name, ids, base) {
    const s = String(name || "").toLowerCase(), has = re => re.test(s);
    const said = [[/ayam|chicken|rendang ayam/, "chicken"], [/daging|beef|rendang|lembu|kambing|lamb/, "beef"], [/sardin/, "sardines"], [/tuna/, "tuna"], [/udang|prawn|shrimp/, "prawns"], [/char siu|pork|babi/, "charsiu"], [/ikan|fish/, "fish"], [/tauhu|tofu|tempe/, "tofu"], [/telur|egg/, "egg"]].filter(([re]) => has(re)).map(x => x[1]);
    let from = PROTEIN.filter(([id]) => ids.includes(id)).map(x => x[1]);
    if (!ids.length) from = said;
    if (/porridge|bubur/.test(s)) from = from.map(p => (p === "chicken" ? "shredded" : p));
    const side = SIDE.filter(([id]) => ids.includes(id)).map(x => x[1]).concat(!ids.length && has(/sayur|veg|sawi|kangkung/) ? ["greens"] : []);
    const fruit = FRUIT.filter(([id]) => ids.includes(id)).map(x => x[1]), extra = !ids.length && has(/penyet|sambal|pedas/) ? ["sambal"] : [];
    const all = from.concat(side, extra);
    if (has(/milo|bubble tea|^(teh|kopi|tea|coffee|water|air|plain water|kosong)\b|teh tarik|\bjuice\b|\bkopi\b/)) return ["plate", null, ["drink", 160, 160, 0, 2]];
    if (has(/porridge|bubur|congee/)) return ["bowl", "porridge", ...top(...all.slice(0, 3))];
    if (ids.includes("oats") || has(/\boats?\b/)) return ["bowl", "oats", ...top(...fruit.concat(from.filter(p => p === "ikanbilis")).slice(0, 3))];
    const noodly = has(/mee\b|mi\b|noodle|bihun|kway|kuey|koay|laksa|maggi|pasta|spaghetti|pho|ramen|udon/) || base === "noodle";
    if (noodly) {
      if (has(/laksa|curry|kari/)) return ["bowl", "laksa", ...top(...all.slice(0, 3))];
      if (has(/soup|sup\b|kettle|mug|pho|ramen/)) return ["bowl", "soup", ...top(...all.slice(0, 3))];
      return ["plate", has(/kway|kuey|koay/) ? "flat" : has(/bihun/) ? "bihun" : "fried", ...top(...all.slice(0, 3))];
    }
    if (has(/thosai|tosai|dosa/)) return ["tray", null, ["thosai", 140, 160, 0, 1.15], ["dhal", 252, 108], ["chutney", 252, 212]];
    if (has(/chapati|capati/)) return ["tray", null, ["chapati", 126, 160, 0, 1.25], ["dhal", 248, 116], ...(side[0] ? [[side[0], 248, 208, 0, .8]] : [])];
    if (has(/sandwich/)) return ["plate", null, ["sandwich", 160, 160, -8, 1.3]];
    if (has(/peanut/) && has(/toast|bread/)) return ["plate", null, ["pbtoast", 124, 134, -8, 1.25], [fruit[0] || "pbtoast", 200, 206, 8, fruit[0] ? 1.2 : 1.1]];
    if (has(/toast|bread|kaya/) || (base === "roti" && !has(/roti/))) return ["plate", null, ["toast", 118, 122, -8, 1.15], ["toast", 146, 206, 6, 1.1], ...(from[0] ? [[from[0], 218, 154, 0, 1.15]] : fruit[0] ? [[fruit[0], 218, 154, 0, 1.1]] : [])];
    if (has(/roti|naan|prata/) || base === "roti") return ["tray", null, ["roti", 122, 160, 0, 1.25], ...(from[0] ? [[from[0], 122, 158]] : []), ["dhal", 246, 118, 0, 1.05]];
    if (has(/fried rice|nasi goreng/)) return ["plate", "friedrice", ...top(...all.slice(0, 3))];
    if (has(/\babc\b|soup|sup\b|soto/)) return ["bowl", "clear", ...top(...all.concat("onion").slice(0, 4))];
    if (has(/pan-fried (sweet )?potato/)) return ["plate", null, ["potato", 126, 138, 0, 1.6], ["egg", 204, 188, 0, 1.25], ...(side[1] ? [[side[1], 128, 222, 0, .9]] : [])];
    if (ids.includes("rice") || base === "rice" || has(/nasi|rice/)) return ["plate", "rice", ...all.slice(0, 3).map((p, i) => [has(/dadar/) && p === "egg" ? "omelette" : has(/dhal/) && p === "beans" ? "dhal" : p, ...[L, M, R][i], 0, p === "sambal" ? 1 : 1.05])];
    if (fruit.length) return ["plate", null, ["fruitwhole", 160, 150, 0, 1]];
    if (all.length) return ["plate", null, ...all.slice(0, 3).map((p, i) => [p, ...[[126, 132], [204, 176], [126, 216]][i], 0, 1.35])];
    return null;
  }
  const svg = (body, cls) => `<svg class="food-art${cls ? ` ${cls}` : ""}" viewBox="0 0 320 320" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${body}</svg>`;
  const draw = (spec, cls) => svg((spec[0] ? VESSEL[spec[0]]() : "") + (spec[1] ? BASE[spec[1]]() : "") + spec.slice(2).map(([p, x, y, turn, size]) => at(x, y, PART[p](), turn || 0, size || 1)).join(""), cls);
  const EMPTY = ["plate", null];
  const known = m => BUY[m.id] || guess(m.name || m.n, (m.recipe || []).map(x => x.id).concat(m.use || []), m.base);

  // The woven food cover (tudung saji) that keeps flies off dinner. It lifts to show what was decided.
  function cover() {
    const s = 17, C = ["#c9472f", "#f4c84f", "#2f6b4a", "#fffaf0", "#c9472f", "#2f6b4a", "#f4c84f", "#7a2a1d"], h = s * Math.sqrt(3) / 2;
    const paths = {};
    for (let q = -10; q <= 10; q++) for (let r = -10; r <= 10; r++) {
      const x = 160 + s * 1.5 * q, y = 160 + s * Math.sqrt(3) * (r + q / 2), ringNo = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (Math.hypot(x - 160, y - 160) > 128) continue;
      const v = [[s, 0], [s / 2, h], [-s / 2, h], [-s, 0], [-s / 2, -h], [s / 2, -h]].map(([a, b]) => `${n1(x + a)} ${n1(y + b)}`), o = `${n1(x)} ${n1(y)}`;
      [[0, 1, 2], [2, 3, 4], [4, 5, 0]].forEach(([a, b, c], k) => { const col = C[(ringNo + k) % C.length]; paths[col] = (paths[col] || "") + `M${o}L${v[a]} ${v[b]} ${v[c]}Z`; });
    }
    return svg(`${dot(160, 160, 142, "#7a2a1d")}${Object.entries(paths).map(([c, d]) => `<path d="${d}" fill="${c}" stroke="#7a2a1d" stroke-opacity=".35" stroke-width="1"/>`).join("")}${dot(160, 160, 139, "none", 'stroke="#c9472f" stroke-width="10"')}${dot(160, 160, 139, "none", 'stroke="#f4c84f" stroke-width="4" stroke-dasharray="9 9"')}${dot(163, 164, 15, "#1d3326", 'opacity=".3"')}${dot(160, 160, 14, "#f4c84f")}${dot(157, 157, 6, "#fff2bd")}`, "food-cover");
  }
  return {
    // meal: from the catalogue, from the cooking screen ({ name, use }) or typed by the user ({ n, base })
    plate: (meal, cls) => draw(known(meal) || EMPTY, cls),
    has: meal => !!known(meal),
    cover,
    // One of each kind for the Rice, Noodles and Roti tiles
    kind: (k, cls) => draw(BUY[{ rice: "nasilemak", noodle: "currylaksa", roti: "roticanai", ricea: "chickenrice", riceb: "rendang", noodlea: "panmee", noodleb: "charkwayteow", rotia: "roticanai", rotib: "kayatoast" }[k]] || EMPTY, cls),
    // One thing on its own: the shopping list
    item: id => { const p = { rice: () => at(0, 0, rice(34, 11, undefined, undefined, 26)), bread: PART.toast, noodles: () => at(0, 0, strands(34, 53, "#a8562a", "#f3c566", "#a55a24", 5)), ricenoodle: () => strands(34, 61, "#c99b56", "#f7dfa8", "#c39a58", 3.4), oats: () => blob(34, .12, 5, "#ecd9b2") + flecks(34, 28, 6, 37, "#b98f4e", 4.4), apple: PART.appleone, milk: PART.milk, soymilk: PART.milk }[id] || PART[(PROTEIN.concat(SIDE, FRUIT).find(x => x[0] === id) || [])[1]]; return p ? `<svg class="food-item" viewBox="-48 -48 96 96" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${p()}</svg>` : ""; },
    ids: Object.keys(BUY)
  };
})();
if (typeof module !== "undefined") module.exports = { FoodArt };
