// =============================================================
// giveart.js: drawings for the donated box, the pan and the food cupboard. Each vegetable is drawn whole (in the box)
// and cut (in the pan), so the pan shows exactly what a dish uses. Purely for show: every picture has words beside it.
// =============================================================
const GiveArt = (() => {
  "use strict";
  const rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  const g = (x, y, r, s, b) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(0)}) scale(${s})">${b}</g>`;
  const line = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  const leaf = (c, v) => `<path d="M0 22C-20 8-17-18 0-27 17-18 20 8 0 22z" fill="${c}"/>${line("M0 20V-18M0 6-9-2M0 6 9-2M0-5-7-11M0-5 7-11", v, 1.8)}`;
  const whole = {
    bayam: () => line("M-4 40-16 8M0 42 0 4M4 40 16 8", "#9cc27a", 5) + g(-22, -4, -38, .95, leaf("#2f7a45", "#7fb573")) + g(22, -4, 38, .95, leaf("#2f7a45", "#7fb573")) + g(-10, -18, -14, 1, leaf("#3d8f50", "#93c784")) + g(11, -18, 14, 1, leaf("#3d8f50", "#93c784")) + g(0, -8, 0, 1.05, leaf("#4aa05b", "#a9d59a")) + line("M-11 27h22", "#d8402b", 6),
    sawi: () => ['<path d="M-6 42C-24 20-20 4-16-4L-4 2z" fill="#eef4dc"/>', '<path d="M6 42C24 20 20 4 16-4L4 2z" fill="#eef4dc"/>', '<path d="M-9 42C-11 20-8 6-6-2H6C8 6 11 20 9 42z" fill="#fbfdf0"/>'].join("") + g(-23, -14, -30, 1, leaf("#4d9a45", "#cfe6b5")) + g(23, -14, 30, 1, leaf("#4d9a45", "#cfe6b5")) + g(0, -20, 0, 1.08, leaf("#66b053", "#dcefc4")) + line("M-3 38-3 8M4 38 3 8", "#d5e2bb", 2),
    tomato: () => '<ellipse cx="2" cy="8" rx="37" ry="33" fill="#a92c1b"/><ellipse cx="0" cy="4" rx="37" ry="33" fill="#e2452e"/><path d="M-24-6q5-13 17-15" stroke="#ff9a80" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M0-22-6-12-20-16-10-24-18-33-5-29 0-41 5-29 18-33 10-24 20-16 6-12z" fill="#3f8a44"/>',
    timun: () => g(0, 0, -38, 1, '<rect x="-43" y="-14" width="86" height="32" rx="16" fill="#245c33"/><rect x="-43" y="-17" width="86" height="32" rx="16" fill="#3f8a47"/>' + line("M-32-8h22M-2-9h30M-28 2h40M20 2h12M-22 10h18M4 10h24", "#8cc07a", 3)),
    kacang: () => line("M-26 40C-34 8-24-20-6-42M-14 42C-22 8-10-18 6-42M0 42C-6 10 4-14 18-40M12 42C10 12 18-10 30-34", "#2f7438", 9) + line("M-26 40C-34 8-24-20-6-42M-14 42C-22 8-10-18 6-42M0 42C-6 10 4-14 18-40M12 42C10 12 18-10 30-34", "#6bb356", 6) + line("M-31 8 18 6", "#d8402b", 6),
    bendi: () => [[-20, 4, -18], [2, -2, 2], [23, 6, 20]].map(([x, y, r]) => g(x, y, r, 1, '<path d="M-11-22Q-11 14 0 40 11 14 11-22z" fill="#3f8a44"/><path d="M-11-22Q-11 14 0 40 0 10-3-22z" fill="#79b95e"/><path d="M-13-20Q0-30 13-20L4-30v-8h-8v8z" fill="#2c6b38"/>')).join(""),
    terung: () => g(0, 0, 34, 1, '<path d="M-13-24C-30 6-26 42 2 42S32 6 13-24z" fill="#3c1c50"/><path d="M-13-26C-30 4-26 38 0 38S30 4 13-26z" fill="#6a3286"/><path d="M-13-6q-7 18 0 30" stroke="#b58acb" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M-17-20Q0-36 17-20L8-14 0-20-8-14z" fill="#3f8a44"/><path d="M0-28q0-10 7-14" stroke="#3f8a44" stroke-width="7" stroke-linecap="round" fill="none"/>'),
    kubis: () => '<circle cx="2" cy="5" r="39" fill="#6d9a4a"/><circle r="39" fill="#a9cf7c"/><path d="M-37-6C-22-36 12-40 24-30 2-22-14 4-12 37-28 32-40 14-37-6z" fill="#c8e29c"/><path d="M36-12C44 14 20 40-4 38 4 18 16-4 36-12z" fill="#bddb8e"/>' + line("M-12 34C-14 6 0-18 22-29M-14 12-32 2M-9-6-22-22M0 32C8 12 18 0 34-8M12 10l18 6", "#eef7d6", 3),
    lobak: () => g(0, 2, 38, 1, line("M0-26-9-44M0-26V-47M0-26 9-44", "#3f8a44", 7) + '<path d="M-16-22Q0-32 16-22 14 16 0 44-14 16-16-22z" fill="#c25a17"/><path d="M-16-24Q0-34 13-24 12 12-1 40-14 12-16-24z" fill="#f08a35"/>' + line("M-10-10h9M2 2h7M-7 14h7", "#c25a17", 3)),
    kentang: () => '<path d="M-36 8C-40-18-14-32 10-28S42-4 36 14 8 36-10 33-33 24-36 8z" fill="#8f6227" transform="translate(2 5)"/><path d="M-36 8C-40-18-14-32 10-28S42-4 36 14 8 36-10 33-33 24-36 8z" fill="#cf9f55"/>' + line("M-20-8q5-4 9 0M8-14q5-4 9 0M12 12q5-4 9 0M-14 16q5-4 9 0", "#8f6227", 3.4),
    labu: () => '<ellipse cx="2" cy="9" rx="44" ry="33" fill="#a5480f"/><ellipse cx="-24" cy="5" rx="20" ry="30" fill="#e07a22"/><ellipse cx="24" cy="5" rx="20" ry="30" fill="#e07a22"/><ellipse cy="5" rx="21" ry="33" fill="#f39a3b"/><path d="M-9-16q-7 18-3 38" stroke="#ffc57c" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M-6-26Q-4-40 8-44l5 7Q6-34 7-26z" fill="#4d7a3a"/>',
    pisang: () => [[-8, 0, 16], [2, 3, -4], [12, 8, -24]].map(([x, y, r]) => g(x, y, r, 1, '<path d="M-2-36C-22-6-16 26 22 34 26 30 24 26 20 25-2 16-2-10 6-34z" fill="#b98a18"/><path d="M-2-37C-19-8-14 20 21 30 3 17-1-10 6-35z" fill="#f7d552"/>')).join("") + '<path d="M-8-42h20l-2 12H-4z" fill="#7a5a1c"/>',
    kangkung: () => line("M-10 42-22-4M-3 42-8-12M4 42 9-14M10 42 24-2", "#a9cf7c", 6) + [[-26, -12, -34], [-9, -24, -8], [11, -26, 12], [28, -10, 36]].map(([x, y, r]) => g(x, y, r, 1, `<path d="M0 20C-9 12-13 6-15 10-12-8-4-20 0-30 4-20 12-8 15 10 13 6 9 12 0 20z" fill="#3d8f50"/>${line("M0 16V-20", "#a9d59a", 2)}`)).join("") + line("M-14 26h28", "#d8402b", 6),
    roti: () => '<path d="M-36 38V-8C-48-14-44-34-24-34H22C42-34 46-14 34-8V38z" fill="#9c5c1e"/><path d="M-30 33V-11C-39-16-36-29-22-29H20C34-29 37-16 28-11V33z" fill="#f6dfae"/>' + line("M-16-10h4M6-14h4M14 6h4M-14 12h4M0 24h4M-2 0h4", "#dcb878", 4),
    brokoli: () => '<path d="M-11 4H11L8 42H-8z" fill="#9cc56f"/><path d="M-11 8-26-4M11 8 26-4" stroke="#9cc56f" stroke-width="9" stroke-linecap="round"/>' + [[-26, -8, 17], [26, -8, 17], [-12, -22, 19], [13, -22, 19], [0, -8, 20]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? "#2f7a3f" : "#3d8f4b"}"/>`).join("") + line("M-28-14h3M-14-28h4M8-28h4M24-14h4M-6-10h4M6-14h4M0-2h3", "#86c477", 4),
    bungakubis: () => '<path d="M-42 6C-40 34-14 44 0 42S40 34 42 6L22 20H-22z" fill="#6fae52"/>' + [[-22, -2, 17], [22, -2, 17], [-12, -18, 17], [12, -18, 17], [0, -2, 20]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? "#eee2bd" : "#faf2d6"}"/>`).join("") + line("M-24-6h4M-10-22h4M10-22h4M20-6h4M-4-6h4M4 4h4", "#d3c28e", 4) + '<path d="M-44 0C-46 30-20 42-6 42-22 30-30 14-28 2zM44 0C46 30 20 42 6 42 22 30 30 14 28 2z" fill="#8cc468"/>',
    jagung: () => g(0, 0, 24, 1, '<path d="M0-44C18-34 18 14 8 34H-8C-18 14-18-34 0-44z" fill="#f4c238"/>' + line("M-6-28v52M0-36v62M6-28v52M-11-18h22M-13-8h26M-13 2h26M-12 12h24", "#d99a1c", 2.4) + '<path d="M-6 42C-26 26-24-2-20-14-8 0-4 20 2 42zM6 42C26 26 24-2 20-14 8 0 4 20-2 42z" fill="#4d9a45"/>'),
    keledek: () => g(0, 2, -24, 1, '<path d="M-46 4C-30-14-18-24 6-22S36-6 46-4C34 10 24 24 0 24S-32 14-46 4z" fill="#7c2f4a"/><path d="M-44 1C-28-16-16-26 6-24S34-10 44-7C32 6 22 18 0 18S-30 10-44 1z" fill="#b34f6c"/>' + line("M-16-12q6-3 11-1M8-14q6-1 10 3M-8 6q6 2 11 0", "#7c2f4a", 3))
  };
  const cut = {
    bayam: () => g(0, 0, 0, .8, leaf("#2f7a45", "#7fb573")), sawi: () => g(0, 0, 0, .82, leaf("#5ba84c", "#e2f0cb")) + '<path d="M-5 14h10l3 12H-8z" fill="#f6faea"/>',
    tomato: () => '<path d="M-20-8A20 20 0 0 0 20-8z" fill="#b7331f"/><path d="M-17-7A17 17 0 0 0 17-7z" fill="#f0634a"/><path d="M-8-2v5M0 0v6M8-2v5" stroke="#ffd9a0" stroke-width="3.4" stroke-linecap="round"/>',
    timun: () => '<circle r="17" fill="#3f8a47"/><circle r="14" fill="#e6f2c4"/><path d="M0-7v3M6-3 4-1M6 5 4 3M0 8V5M-6 5l2-2M-6-3l2 2" stroke="#a9c873" stroke-width="3" stroke-linecap="round"/>',
    kacang: () => line("M-20 3 20-3", "#2f7438", 10) + line("M-20 2 20-4", "#74bb5c", 6.5),
    bendi: () => '<path d="M0-16 6-6 16-5 9 3 11 14 0 9-11 14-9 3-16-5-6-6z" fill="#3f8a44" stroke="#3f8a44" stroke-width="4" stroke-linejoin="round"/><circle r="8" fill="#d8ebb0"/><circle cx="-3" cy="-2" r="2" fill="#fff"/><circle cx="3" cy="-2" r="2" fill="#fff"/><circle cy="4" r="2" fill="#fff"/>',
    terung: () => '<ellipse rx="21" ry="17" fill="#5a2a74"/><ellipse rx="17" ry="13" fill="#f0e6c0"/><path d="M-7-3v4M2-5v4M8 1v4M-2 4v3" stroke="#bfa56a" stroke-width="3" stroke-linecap="round"/>',
    kubis: () => line("M-22 6Q-8-10 20-4M-18 12Q0 0 22 6M-14-4Q4-16 18-12", "#7fae55", 8) + line("M-22 5Q-8-11 20-5M-18 11Q0-1 22 5M-14-5Q4-17 18-13", "#d6ebae", 5),
    lobak: () => '<circle r="14" fill="#c25a17"/><circle cy="-1" r="13" fill="#f4933f"/><circle cy="-1" r="5" fill="#ffc27a"/>',
    kentang: () => '<rect x="-15" y="-12" width="31" height="28" rx="6" fill="#b98436"/><rect x="-16" y="-15" width="31" height="27" rx="6" fill="#f6d684"/>',
    labu: () => '<rect x="-17" y="-13" width="35" height="29" rx="6" fill="#2f7a45"/><rect x="-17" y="-16" width="35" height="26" rx="6" fill="#f59a34"/>' + line("M-9-8h13", "#ffcf90", 3.4),
    pisang: () => '<circle r="15" fill="#d8ac2d"/><circle r="12.5" fill="#fff2bd"/><path d="M0-4v8M-4 2 4-2" stroke="#c79d3c" stroke-width="2.6" stroke-linecap="round"/>',
    kangkung: () => g(0, -2, 0, .85, '<path d="M0 20C-9 12-13 6-15 10-12-8-4-20 0-30 4-20 12-8 15 10 13 6 9 12 0 20z" fill="#3d8f50"/>' + line("M0 26V-20", "#a9d59a", 2.6)),
    roti: () => g(0, 0, 0, .62, whole.roti()), brokoli: () => g(0, 0, 0, .5, whole.brokoli()),
    bungakubis: () => '<path d="M-6 0H6L4 18H-4z" fill="#e3d6a8"/><circle cx="-9" cy="-3" r="9" fill="#eee2bd"/><circle cx="9" cy="-3" r="9" fill="#eee2bd"/><circle cy="-9" r="10" fill="#fbf4db"/>',
    jagung: () => '<circle r="17" fill="#d99a1c"/><circle r="15.5" fill="#f7cb45" stroke="#d99a1c" stroke-width="3" stroke-dasharray="4 3"/><circle r="7" fill="#fff2bd"/>',
    keledek: () => '<ellipse rx="21" ry="16" fill="#8d3b56"/><ellipse cy="-1" rx="18" ry="13" fill="#f2a24a"/><path d="M-8-4h8M0 4h8" stroke="#ffd194" stroke-width="3" stroke-linecap="round"/>',
    telur: () => '<path d="M-26 2C-26-18-6-24 8-19S30 4 18 16-24 22-26 2z" fill="#fffdf2"/><circle cx="0" cy="-1" r="10" fill="#f6ab2c"/><path d="M-5-5q3-4 7-3" stroke="#ffe39a" stroke-width="3" stroke-linecap="round" fill="none"/>',
    bilis: () => '<path d="M-20 0Q-4-7 14 0L22-5V6L14 1Q-4 8-20 0z" fill="#c9b48c"/><path d="M-14-1Q0-4 10 0" stroke="#fff3d4" stroke-width="2.4" fill="none"/>',
    sardin: () => '<path d="M-30 0Q-6-17 26 0-6 16-30 0z" fill="#7d959a"/><path d="M-24-3Q-4-12 18-3" stroke="#e4eeee" stroke-width="3.4" fill="none" stroke-linecap="round"/>',
    fritter: () => '<path d="M-26 4C-28-16-6-26 12-20S32 8 16 18-22 22-26 4z" fill="#8a4a16"/><path d="M-25 1C-26-17-6-26 11-21S30 4 15 14-22 18-25 1z" fill="#cf8330"/><path d="M-12-8q8-6 18-3M-10 5q8-4 14 0" stroke="#f1b766" stroke-width="3.6" stroke-linecap="round" fill="none"/>'
  };
  const icon = (id, cls = "") => `<svg class="gv-veg${cls ? " " + cls : ""}" viewBox="-50 -50 100 100" aria-hidden="true">${whole[id]()}</svg>`;
  // The pan holds exactly what the dish uses, spread evenly
  function pan(ids, base, drop) {
    const r = rnd(ids.join("").length * 97 + 13), n = base === "acar" ? 20 : 19; let bed = "", bits = ""; const big = ids.filter(x => x === "telur" || x === "sardin"), main = ids.filter(x => !big.includes(x)); // three eggs, not a third of the pan
    if (base === "rice" || base === "noodle") for (let i = 0; i < (base === "rice" ? 230 : 46); i++) {
      const a = i * 2.4, q = Math.sqrt(i / (base === "rice" ? 230 : 46)) * 98, t = r() * 6.3, k = base === "rice" ? 5 : 30, x = Math.cos(a) * q * (base === "rice" ? 1 : .72), y = Math.sin(a) * q * (base === "rice" ? 1 : .72);
      bed += base === "rice" ? `M${(x - Math.cos(t) * k).toFixed(1)} ${(y - Math.sin(t) * k).toFixed(1)}l${(Math.cos(t) * k * 2).toFixed(1)} ${(Math.sin(t) * k * 2).toFixed(1)}` : `M${(x - Math.cos(t) * k).toFixed(1)} ${(y - Math.sin(t) * k).toFixed(1)}q${(Math.sin(t) * k).toFixed(1)} ${(-Math.cos(t) * k).toFixed(1)} ${(Math.cos(t) * k * 2).toFixed(1)} ${(Math.sin(t) * k * 2).toFixed(1)}`;
    }
    const fill = { rice: "#e3b46a", noodle: "#c98a3a", soup: "#e9c878", red: "#c9482a", gold: "#e8b23c", dry: "#33463c", acar: "#f3ecd0" }[base] || "#33463c";
    for (let i = 0; i < n; i++) { const a = i * 2.39996 + .5, q = Math.sqrt((i + .4) / n) * 86, id = big.length && main.length ? ([4, 9, 14].includes(i) ? big[[4, 9, 14].indexOf(i) % big.length] : main[i % main.length]) : ids[i % ids.length]; bits += `<g class="gv-bit" style="--i:${i}">${g(Math.cos(a) * q, Math.sin(a) * q, r() * 360, id === "telur" || id === "sardin" ? 1.1 : 1, cut[id]())}</g>`; }
    return `<svg class="gv-pan${drop ? " drop" : ""}" viewBox="-150 -150 300 300" aria-hidden="true"><g transform="rotate(40)"><rect x="118" y="-15" width="58" height="30" rx="13" fill="#14251c"/></g><circle cx="5" cy="9" r="129" fill="#14251c" opacity=".22"/><circle r="128" fill="#1b2f25"/><circle r="119" fill="#40554a"/><circle r="110" fill="${fill}"/>${bed ? `<path d="${bed}" stroke="${base === "rice" ? "#9a6a2a" : "#8a5320"}" stroke-width="${base === "rice" ? 7 : 8}" stroke-linecap="round" fill="none"/><path d="${bed}" stroke="${base === "rice" ? "#fff0c9" : "#f4c878"}" stroke-width="${base === "rice" ? 4.4 : 5}" stroke-linecap="round" fill="none"/>` : ""}${base === "soup" ? '<circle r="98" fill="none" stroke="#f6e0a6" stroke-width="3" stroke-dasharray="26 60" stroke-linecap="round"/>' : ""}${bits}</svg>`;
  }
  // The crate from the front, with whatever was picked piled in it
  function crate(ids) {
    const n = ids.length, r = rnd(41), put = ids.map((id, i) => { const row = Math.floor(i / 6), inRow = Math.min(n - row * 6, 6), w = 246 / Math.max(inRow, 3); return [id, (i % 6 - (inRow - 1) / 2) * w, 4 - row * 34, r() * 24 - 12, -row]; }).sort((a, b) => a[4] - b[4]);
    return `<svg class="gv-crate" viewBox="-170 ${n > 12 ? -112 : -96} 340 ${n > 12 ? 188 : 172}" aria-hidden="true"><path d="M-150-14H150L158 62H-158z" fill="#6e4a22"/>${put.map(([id, x, y, t]) => `<g class="gv-in" data-in="${id}">${g(x, y, t, .92, whole[id]())}</g>`).join("")}<path d="M-160 18H160L152 74H-152z" fill="#c98f4c"/><path d="M-160 18H160L158 31H-158z" fill="#e2ad6a"/><path d="M-100 18-97 74M100 18 97 74" stroke="#a87236" stroke-width="3"/><path d="M-24 44h48" stroke="#6e4a22" stroke-width="13" stroke-linecap="round"/></svg>`;
  }
  // A cupboard with the doors open: one tin, packet or jar for each kind of food in it, up to twelve
  function shelf(n) {
    const C = ["#c9472f", "#f4c84f", "#3f8a44", "#f3d6c7", "#e07a22", "#8fb7c4"], put = [];
    for (let i = 0; i < Math.min(n, 12); i++) {
      const x = -99 + (i % 6) * 39.5, y = i < 6 ? -8 : 58, c = C[(i * 5 + (i > 5 ? 1 : 0)) % 6], k = i % 3;
      put.push(k === 0 ? `<g transform="translate(${x} ${y})"><rect x="-14" y="-38" width="28" height="38" rx="4" fill="${c}"/><rect x="-14" y="-28" width="28" height="17" fill="#fffbf2"/><ellipse cy="-38" rx="14" ry="4" fill="#dfe6e2"/></g>`
        : k === 1 ? `<g transform="translate(${x} ${y})"><path d="M-15 0-13-40Q0-47 13-40L15 0z" fill="${c}"/><path d="M-13-40Q0-34 13-40" stroke="#243d30" stroke-opacity=".35" stroke-width="2.4" fill="none"/><circle cy="-18" r="8" fill="#fffbf2"/></g>`
          : `<g transform="translate(${x} ${y})"><rect x="-13" y="-31" width="26" height="31" rx="7" fill="${c}"/><rect x="-10" y="-39" width="20" height="9" rx="3" fill="#6e4a22"/><rect x="-13" y="-21" width="26" height="12" fill="#fffbf2" opacity=".9"/></g>`);
    }
    return `<svg class="gv-shelf" viewBox="-190 -82 380 164" aria-hidden="true"><path d="M-126-74-184-64V80L-126 70zM126-74 184-64V80L126 70z" fill="#c98f4c"/><path d="M-138-2h-8M138-2h8" stroke="#6e4a22" stroke-width="7" stroke-linecap="round"/><rect x="-128" y="-76" width="256" height="150" rx="6" fill="#a87236"/><rect x="-118" y="-66" width="236" height="130" fill="#6e4a22"/><path d="M-118-3H118" stroke="#e2ad6a" stroke-width="10"/><path d="M-118 62H118" stroke="#e2ad6a" stroke-width="8"/>${put.join("")}</svg>`;
  }
  return { icon, pan, crate, shelf };
})();
if (typeof module !== "undefined") module.exports = { GiveArt };
