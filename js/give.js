// =============================================================
// give.js: food that already exists, to someone who needs it. Three parts, no server:
//   Masak Apa  what to cook from a donated box, so what spoils first is eaten first
//   Jom Habis  a post about leftover food, carried inside its own link
//   Dapur      a food cupboard's list, carried inside its own link
// Links come from other people, so everything read from one is checked and cleaned here. The screens are in giveui.js.
// =============================================================
/* global storeGet, storeSet */

const giveObj = v => !!v && typeof v === "object" && !Array.isArray(v);

// ---------- Masak Apa ----------
// k: how soon to use it (3 now, 2 this week, 1 can wait). A general guide for a warm kitchen.
const BOX_FOODS = {
  bayam: ["Bayam", "Spinach", 3], sawi: ["Sawi", "Mustard greens", 3], tomato: ["Tomato", "Tomatoes", 3], pisang: ["Pisang", "Bananas", 3],
  timun: ["Timun", "Cucumber", 2], kacang: ["Kacang panjang", "Long beans", 2], bendi: ["Bendi", "Okra", 2], terung: ["Terung", "Brinjal", 2],
  kubis: ["Kubis", "Cabbage", 1], lobak: ["Lobak merah", "Carrots", 1], kentang: ["Kentang", "Potatoes", 1], labu: ["Labu", "Pumpkin", 1]
};
const BOX_KITCHEN = { beras: ["Beras", "Rice"], telur: ["Telur", "Eggs"], bilis: ["Ikan bilis", "Dried anchovies"], sardin: ["Sardin tin", "Tinned sardines"], mee: ["Mee atau bihun", "Noodles"], tepung: ["Tepung", "Flour"] };
// must: all needed. any: whatever is left of these goes in too. home: needed from the kitchen. nice: added if there.
const BOX_DISHES = [
  { id: "telurtomato", n: ["Telur tomato", "Tomato and egg"], must: ["tomato"], any: [], home: ["telur"], base: "red", min: 15,
    s: [["Potong tomato. Pukul telur dengan sedikit garam.", "Cut the tomatoes. Beat the eggs with a little salt."], ["Goreng telur hingga separuh masak, kemudian ketepikan.", "Fry the eggs until half set, then put them aside."], ["Tumis bawang putih, masukkan tomato dan masak hingga lembut.", "Fry garlic, add the tomatoes and cook until soft."], ["Masukkan semula telur dan masak hingga telur tidak cair lagi.", "Put the eggs back and cook until no runny egg is left."]] },
  { id: "sardin", n: ["Sardin tomato", "Sardines with tomato"], must: ["tomato"], any: ["kentang"], home: ["sardin"], base: "red", min: 20,
    s: [["Tumis bawang dan cili.", "Fry onion and chilli."], ["Masukkan {v} dan sedikit air. Masak hingga lembut.", "Add the {v} and a little water. Cook until soft."], ["Masukkan sardin bersama kuahnya. Masak hingga mendidih.", "Add the sardines and their sauce. Bring to the boil."]] },
  { id: "supbayam", n: ["Sup bayam", "Spinach soup"], must: ["bayam"], any: ["lobak", "tomato"], home: [], nice: ["telur", "bilis"], base: "soup", min: 15,
    s: [["Rebus air dengan bawang putih{b}.", "Boil water with garlic{b}."], ["Masukkan {hard} dahulu dan masak hingga lembut.", "Put in the {hard} first and cook until soft.", "hard"], ["Masukkan bayam. Masak dua minit.", "Add the spinach. Cook for two minutes."], ["Pecahkan telur ke dalam sup dan masak hingga pejal.", "Crack in the eggs and cook until firm.", "telur"], ["Tambah garam secukupnya.", "Add salt to taste."]] },
  { id: "sawibilis", n: ["Sawi goreng", "Fried mustard greens"], must: ["sawi"], any: ["lobak"], home: [], nice: ["bilis"], base: "dry", min: 10,
    s: [["Goreng ikan bilis hingga rangup, kemudian ketepikan.", "Fry the anchovies until crisp, then put them aside.", "bilis"], ["Tumis bawang putih. Masukkan {hard} dan goreng dua minit.", "Fry garlic. Add the {hard} and fry for two minutes.", "hard"], ["Tumis bawang putih.", "Fry garlic.", "nohard"], ["Masukkan batang sawi, kemudian daunnya.", "Add the stems of the greens, then the leaves."], ["Tambah garam. Angkat apabila daun layu.", "Add salt. Take it off when the leaves wilt."]] },
  { id: "nasigoreng", n: ["Nasi goreng sayur", "Vegetable fried rice"], must: [], any: ["kacang", "lobak", "kubis", "sawi", "bendi"], home: ["beras"], nice: ["telur", "bilis"], base: "rice", min: 20,
    s: [["Masak nasi. Nasi semalam yang disimpan dalam peti sejuk pun boleh.", "Cook the rice. Last night's rice is fine if it was kept in the fridge."], ["Tumis bawang dan cili{b}.", "Fry onion and chilli{b}."], ["Potong kecil {v}. Masukkan dan goreng hingga lembut.", "Cut the {v} small. Add and fry until soft."], ["Goreng telur di tepi kuali hingga masak.", "Fry the eggs at the side of the pan until cooked.", "telur"], ["Masukkan nasi, garam atau kicap. Gaul hingga panas berwap.", "Add the rice and salt or soy sauce. Stir until steaming hot."]] },
  { id: "meegoreng", n: ["Mee goreng sayur", "Vegetable fried noodles"], must: [], any: ["sawi", "kubis", "lobak", "tomato"], home: ["mee"], nice: ["telur"], base: "noodle", min: 20,
    s: [["Lembutkan mee dalam air panas, kemudian toskan.", "Soften the noodles in hot water, then drain."], ["Tumis bawang dan cili.", "Fry onion and chilli."], ["Masukkan {v} dan goreng hingga lembut.", "Add the {v} and fry until soft."], ["Goreng telur di tepi kuali hingga masak.", "Fry the eggs at the side of the pan until cooked.", "telur"], ["Masukkan mee dan kicap. Gaul rata.", "Add the noodles and soy sauce. Mix well."]] },
  { id: "kacangtelur", n: ["Kacang panjang telur", "Long beans with egg"], must: ["kacang"], any: ["lobak"], home: ["telur"], base: "gold", min: 15,
    s: [["Potong halus {v}.", "Cut the {v} small."], ["Tumis bawang, masukkan sayur dan goreng hingga lembut.", "Fry onion, add the vegetables and fry until soft."], ["Tuang telur yang dipukul. Kacau hingga telur masak.", "Pour in beaten eggs. Stir until the eggs are cooked."]] },
  { id: "sambal", n: ["Sambal terung dan bendi", "Brinjal and okra sambal"], must: [], any: ["terung", "bendi"], home: [], nice: ["bilis"], base: "red", min: 25,
    s: [["Potong {v}. Goreng atau kukus hingga lembut.", "Cut the {v}. Fry or steam until soft."], ["Kisar atau tumbuk cili dan bawang{b}.", "Blend or pound chilli and onion{b}."], ["Tumis sambal hingga garing dan pecah minyak.", "Fry the paste until it darkens and the oil comes out."], ["Tambah garam dan sedikit gula. Gaul dengan sayur.", "Add salt and a little sugar. Mix in the vegetables."]] },
  { id: "labu", n: ["Labu tumis air", "Pumpkin in light broth"], must: ["labu"], any: ["kacang", "bayam"], home: [], nice: ["bilis"], base: "gold", min: 20,
    s: [["Potong {v}. Kulit labu boleh dibuang.", "Cut the {v}. You can peel the pumpkin."], ["Tumis bawang{b}.", "Fry onion{b}."], ["Masukkan labu dan air separas labu. Masak hingga lembut.", "Add the pumpkin and water to just cover it. Cook until soft."], ["Masukkan sayur lain. Masak tiga minit dan tambah garam.", "Add the other vegetables. Cook for three minutes and add salt.", "more"], ["Tambah garam secukupnya.", "Add salt to taste.", "nomore"]] },
  { id: "supsayur", n: ["Sup sayur", "Vegetable soup"], must: ["kentang"], any: ["lobak", "kubis", "tomato"], home: [], nice: ["bilis"], base: "soup", min: 30,
    s: [["Rebus air dengan bawang{b}.", "Boil water with onion{b}."], ["Masukkan kentang yang dipotong. Masak hingga hampir lembut.", "Add cut potatoes. Cook until nearly soft."], ["Masukkan sayur lain dan masak hingga lembut.", "Add the other vegetables and cook until soft.", "more"], ["Tambah garam dan lada.", "Add salt and pepper."]] },
  { id: "kubis", n: ["Kubis goreng kunyit", "Turmeric cabbage"], must: ["kubis"], any: ["lobak"], home: [], nice: ["telur", "bilis"], base: "gold", min: 15,
    s: [["Hiris nipis {v}.", "Slice the {v} thinly."], ["Tumis bawang{b} dan secubit kunyit.", "Fry onion{b} and a pinch of turmeric."], ["Masukkan sayur dan sedikit air. Tutup hingga lembut.", "Add the vegetables and a little water. Cover until soft."], ["Masukkan telur dan kacau hingga masak.", "Add the eggs and stir until cooked.", "telur"]] },
  { id: "cekodok", n: ["Cekodok pisang", "Banana fritters"], must: ["pisang"], any: [], home: ["tepung"], base: "fry", min: 20, art: ["fritter"], snack: 1,
    s: [["Lenyek pisang. Pisang yang sangat masak lebih manis.", "Mash the bananas. Very ripe ones are sweeter."], ["Campur tepung dan secubit garam hingga pekat.", "Mix in flour and a pinch of salt until thick."], ["Goreng sesudu demi sesudu dalam minyak panas hingga perang.", "Fry by the spoonful in hot oil until brown."]] },
  { id: "pisang", n: ["Pisang panggang kuali", "Pan-fried bananas"], must: ["pisang"], any: [], home: [], base: "dry", min: 10, snack: 1,
    s: [["Belah pisang.", "Cut the bananas in half."], ["Panaskan sedikit minyak atau marjerin.", "Heat a little oil or margarine."], ["Goreng setiap sisi hingga perang.", "Fry each side until brown."]] },
  { id: "acar", n: ["Acar timun", "Quick cucumber pickle"], must: ["timun"], any: ["lobak"], home: [], base: "acar", min: 10,
    s: [["Hiris {v}. Gaul dengan garam dan biar sepuluh minit.", "Slice the {v}. Mix with salt and leave for ten minutes."], ["Perah airnya.", "Squeeze out the water."], ["Gaul dengan cuka dan gula. Makan dengan nasi hari ini.", "Mix with vinegar and sugar. Eat it with rice today."]] },
  { id: "tumis", n: ["Tumis sayur", "Fried vegetables"], must: [], any: ["kacang", "lobak", "tomato", "bendi", "terung", "kubis", "sawi", "bayam"], home: [], nice: ["telur"], base: "dry", min: 15,
    s: [["Potong {v}.", "Cut the {v}."], ["Tumis bawang putih dalam sedikit minyak.", "Fry garlic in a little oil."], ["Masukkan sayur yang keras dahulu, kemudian yang lembut.", "Add the hard vegetables first, then the soft ones."], ["Goreng telur di tepi kuali hingga masak.", "Fry the eggs at the side of the pan until cooked.", "telur"], ["Tambah garam. Angkat apabila lembut.", "Add salt. Take it off when soft."]] }
];
// Which meals, in which order, so that what spoils first is eaten first
function planBox(box, soft = [], home = []) {
  let left = box.slice(); const out = [], seen = new Set();
  const w = v => soft.includes(v) ? 6 : [0, .8, 1.7, 3][BOX_FOODS[v][2]];
  while (left.length && out.length < 12) {
    let best = null, top = -1;
    for (const d of BOX_DISHES) {
      if (seen.has(d.id) || !d.must.every(v => left.includes(v)) || !d.home.every(h => home.includes(h))) continue;
      const use = d.must.concat(d.any.filter(v => left.includes(v))).slice(0, 4); if (!use.length) continue;
      const extra = d.home.concat((d.nice || []).filter(h => home.includes(h)));
      const score = Math.max(...use.map(w)) * 2 + use.reduce((a, v) => a + w(v), 0) * .5 + (extra.some(h => h === "telur" || h === "sardin" || h === "bilis") ? 1.2 : 0) + (d.home.length ? .5 : 0) - (d.id === "tumis" ? 1.5 : 0) - (d.snack ? 1 : 0);
      if (score > top) { top = score; best = { d, use, extra }; }
    }
    if (!best) break;
    seen.add(best.d.id); out.push(best); left = left.filter(v => !best.use.includes(v));
  }
  const first = m => Math.max(...m.use.map(w));
  return { meals: out.sort((a, b) => first(b) - first(a)), left };
}

// A dish's steps in Malay (0) or English (1), keeping only the lines that apply to what goes in
function boxSteps(m, l) {
  const others = m.use.filter(v => !m.d.must.includes(v)), has = x => m.extra.includes(x);
  const low = v => BOX_FOODS[v][l].replace(/^./, c => c.toLowerCase());
  const list = a => a.map(low).join(", ").replace(/, ([^,]*)$/, (l ? " and " : " dan ") + "$1");
  const when = { hard: others.length, nohard: !others.length, more: others.length, nomore: !others.length, telur: has("telur"), bilis: has("bilis") };
  return m.d.s.filter(s => !s[2] || when[s[2]]).map(s => s[l].replace("{v}", list(m.use)).replace("{hard}", list(others)).replace("{b}", has("bilis") ? (l ? " and the anchovies" : " dan ikan bilis") : ""));
}
// What a dish brings in from the kitchen that some people can't eat. Soy sauce has soy and wheat.
const BOX_ALLERGENS = { telur: ["egg"], bilis: ["fish"], sardin: ["fish"], mee: ["gluten", "egg", "soy"], tepung: ["gluten"] };
const boxContains = m => [...new Set(m.extra.flatMap(h => BOX_ALLERGENS[h] || []).concat(m.d.id === "nasigoreng" ? ["soy", "gluten"] : []))];

const BOX_KEY = "ma-box";
function validateBox(raw) {
  const r = giveObj(raw) ? raw : {}, ids = (a, from) => (Array.isArray(a) ? [...new Set(a.filter(x => typeof x === "string" && Object.prototype.hasOwnProperty.call(from, x)))] : []);
  const box = ids(r.box, BOX_FOODS);
  return { box, soft: ids(r.soft, BOX_FOODS).filter(v => box.includes(v)), home: ids(r.home, BOX_KITCHEN), total: Number.isInteger(r.total) && r.total > 0 && r.total <= 12 ? Math.max(r.total, box.length) : box.length, lang: r.lang === 0 ? 0 : 1 };
}
const loadBox = () => validateBox(storeGet(BOX_KEY, null));
const saveBox = b => storeSet(BOX_KEY, validateBox(b));

// ---------- links that carry their own contents ----------
const GIVE_MAX = 2400; // characters: what a QR code and a chat message can both hold
function givePack(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value)); let s = "";
  bytes.forEach(b => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function giveUnpack(text) {
  if (typeof text !== "string" || !text || text.length > GIVE_MAX || /[^\w-]/.test(text)) return null;
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)))); } catch (e) { return null; }
}
// One line of plain text: no line breaks, control characters or marks that reverse the reading direction
const giveText = (v, max) => (typeof v === "string" ? [...v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("").trim() : "");
const giveInt = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

// ---------- Jom Habis ----------
// Cooked food shouldn't stay at room temperature for more than four hours (Ministry of Health Malaysia, food safety)
const JOM_HOURS = 4, JOM_KEY = "ma-jom", JOM_HALAL = ["yes", "no", "ask"];
const JOM_ALLERGENS = ["gluten", "peanut", "treenut", "soy", "fish", "crustacean", "mollusc", "egg", "milk", "sesame"]; // the order is part of the link: only add at the end
// { food, n, where, cooked, until (minutes since 1970), halal, has: allergen ids, unsure, by }
function validatePost(p) {
  if (!giveObj(p)) return null;
  const food = giveText(p.food, 60), where = giveText(p.where, 80), n = giveInt(p.n, 1, 500), cooked = giveInt(p.cooked, 1, 1e8), until = giveInt(p.until, 1, 1e8);
  if (!food || !where || !n || !cooked || !until || until <= cooked || until > cooked + JOM_HOURS * 60 || !JOM_HALAL.includes(p.halal)) return null;
  return { food, n, where, cooked, until, halal: p.halal, has: JOM_ALLERGENS.filter(a => Array.isArray(p.has) && p.has.includes(a)), unsure: p.unsure === true, by: giveText(p.by, 40) };
}
function packPost(p) {
  const v = validatePost(p); if (!v) return null;
  return givePack([1, v.food, v.n, v.where, v.cooked, v.until, JOM_HALAL.indexOf(v.halal), v.has.reduce((s, a) => s | 1 << JOM_ALLERGENS.indexOf(a), 0), v.unsure ? 1 : 0, v.by]);
}
function readPost(text) {
  const a = giveUnpack(text);
  if (!Array.isArray(a) || a[0] !== 1) return null;
  return validatePost({ food: a[1], n: a[2], where: a[3], cooked: a[4], until: a[5], halal: JOM_HALAL[a[6]], has: Number.isInteger(a[7]) ? JOM_ALLERGENS.filter((x, i) => a[7] >> i & 1) : [], unsure: a[8] === 1, by: a[9] });
}
// What the person posting typed, as times of day, into minutes. now is a Date.
function jomTimes(cookedAt, untilAt, now) {
  const at = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); if (!m || +m[1] > 23 || +m[2] > 59) return null; const d = new Date(now); d.setHours(+m[1], +m[2], 0, 0); return d.getTime() / 60000; };
  let c = at(cookedAt), u = at(untilAt); const n = now.getTime() / 60000;
  if (c === null) return { error: "Say when it was cooked." };
  if (u === null) return { error: "Say until when people can collect it." };
  if (c > n + 5) c -= 1440; // 11:40 pm, posted after midnight
  if (u < c) u += 1440;
  if (c + JOM_HOURS * 60 <= n) return { error: `That's over ${JOM_HOURS} hours ago. If it has been at room temperature, it isn't safe to give away.` };
  if (u <= n) return { error: "The collection time has already passed." };
  if (u > c + JOM_HOURS * 60) return { error: `Cooked food shouldn't be out for more than ${JOM_HOURS} hours. Choose an earlier time.` };
  return { cooked: Math.floor(c), until: Math.floor(u) };
}
// Reasons this person may not be able to eat it, from the food rules they saved. No rules saved: nothing to say.
function jomWarnings(p, diet) {
  if (!diet) return [];
  const out = p.has.filter(a => diet.allergies.includes(a)).map(a => ({ kind: "allergy", id: a }));
  if (p.unsure && diet.allergies.length) out.push({ kind: "unsure" });
  if (diet.halal && p.halal !== "yes") out.push({ kind: p.halal === "no" ? "nothalal" : "askhalal" });
  if (diet.vegetarian) out.push({ kind: "veg" });
  return out;
}
function validateJom(raw, now) {
  const r = giveObj(raw) ? raw : {}, live = a => (Array.isArray(a) ? [...new Set(a)].filter(t => { const p = readPost(t); return p && p.until > now; }).slice(0, 20) : []);
  return { seen: live(r.seen), mine: live(r.mine) };
}
const giveNow = () => Date.now() / 60000;
const loadJom = () => validateJom(storeGet(JOM_KEY, null), giveNow());
const saveJom = j => storeSet(JOM_KEY, validateJom(j, giveNow()));

// ---------- Dapur ----------
const DAPUR_KEY = "ma-dapur", DAPUR_ITEMS = 24;
// 012-345 6789 or +60 12... as WhatsApp wants it. "" when it isn't a phone number.
function givePhone(v) {
  const s = String(v == null ? "" : v).trim(); if (!s || /[^\d+()\s-]/.test(s)) return "";
  let d = s.replace(/\D/g, ""); if (d[0] === "0") d = `6${d}`;
  return d.length >= 9 && d.length <= 15 ? d : "";
}
// { name, where, open, phone, day (last updated), items: [{ n, q }] }
function validateCupboard(c) {
  if (!giveObj(c)) return null;
  const name = giveText(c.name, 40), where = giveText(c.where, 80), day = typeof c.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.day) && !Number.isNaN(Date.parse(c.day)) ? c.day : null, seen = new Set();
  if (!name || !where || !day) return null;
  const items = (Array.isArray(c.items) ? c.items : []).map(i => (giveObj(i) ? { n: giveText(i.n, 32), q: giveInt(i.q, 0, 999) } : {})).filter(i => i.n && i.q !== null && !seen.has(i.n.toLowerCase()) && seen.add(i.n.toLowerCase())).slice(0, DAPUR_ITEMS);
  return { name, where, open: giveText(c.open, 60), phone: givePhone(c.phone), day, items };
}
function packCupboard(c) {
  const v = validateCupboard(c); if (!v) return null;
  return givePack([1, v.name, v.where, v.open, v.phone, v.day, v.items.filter(i => i.q).map(i => [i.n, i.q])]);
}
function readCupboard(text) {
  const a = giveUnpack(text);
  if (!Array.isArray(a) || a[0] !== 1) return null;
  return validateCupboard({ name: a[1], where: a[2], open: a[3], phone: a[4], day: a[5], items: Array.isArray(a[6]) ? a[6].map(i => (Array.isArray(i) ? { n: i[0], q: i[1] } : null)) : [] });
}
// The one being run on this phone, half-filled or not, and the lists opened from links (newest first, one per cupboard)
function validateDapur(raw) {
  const r = giveObj(raw) ? raw : {}, m = giveObj(r.mine) ? r.mine : null, names = new Set();
  const mine = m ? validateCupboard({ ...m, name: giveText(m.name, 40) || "?", where: giveText(m.where, 80) || "?", day: m.day || "2000-01-01" }) : null;
  if (mine) { mine.name = giveText(m.name, 40); mine.where = giveText(m.where, 80); }
  const seen = (Array.isArray(r.seen) ? r.seen : []).filter(t => { const c = readCupboard(t), k = c && `${c.name}|${c.where}`.toLowerCase(); if (!c || names.has(k)) return false; names.add(k); return true; }).slice(0, 8);
  return { mine, seen };
}
const loadDapur = () => validateDapur(storeGet(DAPUR_KEY, null));
const saveDapur = d => storeSet(DAPUR_KEY, validateDapur(d));

// ---------- QR code ----------
// Text to a square of true/false: byte mode, lowest error correction, so a long link still prints readably.
function giveQr(text) {
  const ECC = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
  const BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];
  const raw = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
  const data = new TextEncoder().encode(text), room = v => Math.floor(raw(v) / 8) - ECC[v - 1] * BLOCKS[v - 1];
  let ver = 1; while (ver <= 40 && (room(ver) * 8 < 4 + (ver < 10 ? 8 : 16) + data.length * 8)) ver++;
  if (ver > 40) return null;
  // The message, padded to fill the code
  const bits = [], push = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >>> i & 1); };
  push(4, 4); push(data.length, ver < 10 ? 8 : 16); data.forEach(b => push(b, 8));
  const cap = room(ver) * 8; push(0, Math.min(4, cap - bits.length)); push(0, (8 - bits.length % 8) % 8);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) push(p, 8);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  // Error correction, in blocks
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = z << 1 ^ (z >>> 7) * 0x11d; z ^= (y >>> i & 1) * x; } return z; };
  const eccN = ECC[ver - 1], nb = BLOCKS[ver - 1], total = Math.floor(raw(ver) / 8), short = nb - total % nb, len = Math.floor(total / nb) - eccN;
  const gen = new Array(eccN).fill(0); gen[eccN - 1] = 1;
  for (let i = 0, root = 1; i < eccN; i++) { for (let j = 0; j < eccN; j++) { gen[j] = mul(gen[j], root); if (j + 1 < eccN) gen[j] ^= gen[j + 1]; } root = mul(root, 2); }
  const blocks = []; let k = 0;
  for (let b = 0; b < nb; b++) {
    const d = words.slice(k, k += len + (b < short ? 0 : 1)), rem = new Array(eccN).fill(0);
    d.forEach(x => { const f = x ^ rem.shift(); rem.push(0); gen.forEach((g, i) => { rem[i] ^= mul(g, f); }); });
    blocks.push([d, rem]);
  }
  const out = [];
  for (let i = 0; i <= len; i++) blocks.forEach(([d]) => { if (i < d.length) out.push(d[i]); });
  for (let i = 0; i < eccN; i++) blocks.forEach(([, e]) => out.push(e[i]));
  // The fixed patterns
  const size = ver * 4 + 17, m = Array.from({ length: size }, () => new Array(size).fill(false)), fixed = m.map(r => r.slice());
  const set = (x, y, on) => { m[y][x] = on; fixed[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  [[3, 3], [size - 4, 3], [3, size - 4]].forEach(([cx, cy]) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const q = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, q !== 2 && q !== 4); } });
  const align = ver === 1 ? [] : (() => { const n = Math.floor(ver / 7) + 2, step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2, a = [6]; for (let p = size - 7; a.length < n; p -= step) a.splice(1, 0, p); return a; })();
  align.forEach((x, i) => align.forEach((y, j) => { const last = align.length - 1; if (i === 0 && j === 0 || i === 0 && j === last || i === last && j === 0) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const format = mask => {
    const d = 1 << 3 | mask; let r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537; const f = (d << 10 | r) ^ 0x5412, bit = i => (f >>> i & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i)); set(8, size - 8, true);
  };
  format(0);
  if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1f25; const v = ver << 12 | r; for (let i = 0; i < 18; i++) { const on = (v >>> i & 1) === 1, a = size - 11 + i % 3, b = Math.floor(i / 3); set(a, b, on); set(b, a, on); } }
  // The message in a zigzag from the bottom right
  let n = 0;
  for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) { const x = right - j, y = (right + 1 & 2) === 0 ? size - 1 - v : v; if (!fixed[y][x] && n < out.length * 8) { m[y][x] = (out[n >>> 3] >>> 7 - (n & 7) & 1) === 1; n++; } } }
  // The mask that leaves the fewest confusing runs and blocks
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = i => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASK[i](x, y) === 0) m[y][x] = !m[y][x]; };
  const cost = () => {
    let c = 0, dark = 0; const col = m[0].map((_, x) => m.map(r => r[x]));
    [m, col].forEach(g => g.forEach(r => { let run = 1; for (let i = 1; i <= size; i++) { if (i < size && r[i] === r[i - 1]) run++; else { if (run >= 5) c += run - 2; run = 1; } } const s = r.map(b => (b ? 1 : 0)).join(""); for (const p of ["10111010000", "00001011101"]) for (let i = s.indexOf(p); i >= 0; i = s.indexOf(p, i + 1)) c += 40; }));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { if (m[y][x]) dark++; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) c += 3; }
    return c + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  };
  let best = 0, low = Infinity;
  for (let i = 0; i < 8; i++) { format(i); flip(i); const c = cost(); if (c < low) { low = c; best = i; } flip(i); }
  format(best); flip(best);
  return m;
}

if (typeof module !== "undefined") module.exports = { BOX_FOODS, BOX_KITCHEN, BOX_DISHES, planBox, boxSteps, boxContains, validateBox, givePack, giveUnpack, giveText, JOM_HOURS, JOM_ALLERGENS, validatePost, packPost, readPost, jomTimes, jomWarnings, validateJom, givePhone, validateCupboard, packCupboard, readCupboard, validateDapur, giveQr };
