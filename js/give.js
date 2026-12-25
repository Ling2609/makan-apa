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
  bayam: ["Bayam", "Spinach", 3], sawi: ["Sawi", "Mustard greens", 3], tomato: ["Tomato", "Tomatoes", 3], pisang: ["Pisang", "Bananas", 3], kangkung: ["Kangkung", "Water spinach", 3], roti: ["Roti", "Bread", 3],
  timun: ["Timun", "Cucumber", 2], kacang: ["Kacang panjang", "Long beans", 2], bendi: ["Bendi", "Okra", 2], terung: ["Terung", "Brinjal", 2],
  brokoli: ["Brokoli", "Broccoli", 2], bungakubis: ["Bunga kubis", "Cauliflower", 2], jagung: ["Jagung", "Sweetcorn", 2],
  kubis: ["Kubis", "Cabbage", 1], lobak: ["Lobak merah", "Carrots", 1], kentang: ["Kentang", "Potatoes", 1], labu: ["Labu", "Pumpkin", 1], keledek: ["Keledek", "Sweet potatoes", 1]
};
const BOX_KITCHEN = { beras: ["Beras", "Rice"], telur: ["Telur", "Eggs"], bilis: ["Ikan bilis", "Dried anchovies"], sardin: ["Sardin tin", "Tinned sardines"], mee: ["Mee atau bihun", "Noodles"], tepung: ["Tepung", "Flour"], dal: ["Kacang dal", "Dhal"] };
// must: all needed. any: whatever is left of these goes in too. home: needed from the kitchen. nice: added if there.
const BOX_DISHES = [
  { id: "telurtomato", n: ["Telur tomato", "Tomato and egg"], must: ["tomato"], any: [], home: ["telur"], base: "red", min: 15,
    s: [["Potong tomato. Pukul telur dengan sedikit garam.", "Cut the tomatoes. Beat the eggs with a little salt."], ["Goreng telur hingga separuh masak, kemudian ketepikan.", "Fry the eggs until half set, then put them aside."], ["Tumis bawang putih, masukkan tomato dan masak hingga lembut.", "Fry garlic, add the tomatoes and cook until soft."], ["Masukkan semula telur dan masak hingga telur tidak cair lagi.", "Put the eggs back and cook until no runny egg is left."]] },
  { id: "sardin", n: ["Sardin tomato", "Sardines with tomato"], must: ["tomato"], any: ["kentang"], home: ["sardin"], base: "red", min: 20,
    s: [["Tumis bawang dan cili.", "Fry onion and chilli."], ["Masukkan {v} bersama sedikit air. Masak hingga lembut.", "Add the {v} with a little water. Cook until soft."], ["Masukkan sardin bersama kuahnya. Masak hingga mendidih.", "Add the sardines and their sauce. Bring to the boil."]] },
  { id: "supbayam", n: ["Sup bayam", "Spinach soup"], must: ["bayam"], any: ["lobak", "tomato"], home: [], nice: ["telur", "bilis"], base: "soup", min: 15,
    s: [["Rebus air dengan bawang putih{b}.", "Boil water with garlic{b}."], ["Masukkan {hard} dahulu dan masak hingga lembut.", "Put in the {hard} first and cook until soft.", "hard"], ["Masukkan bayam. Masak dua minit.", "Add the spinach. Cook for two minutes."], ["Pecahkan telur ke dalam sup dan masak hingga pejal.", "Crack in the eggs and cook until firm.", "telur"], ["Tambah garam secukupnya.", "Add salt to taste."]] },
  { id: "sawibilis", n: ["Sawi goreng", "Fried mustard greens"], must: ["sawi"], any: ["lobak"], home: [], nice: ["bilis"], base: "dry", min: 10,
    s: [["Goreng ikan bilis hingga rangup, kemudian ketepikan.", "Fry the anchovies until crisp, then put them aside.", "bilis"], ["Tumis bawang putih. Masukkan {hard} dan goreng dua minit.", "Fry garlic. Add the {hard} and fry for two minutes.", "hard"], ["Tumis bawang putih.", "Fry garlic.", "nohard"], ["Masukkan batang sawi, kemudian daunnya.", "Add the stems of the greens, then the leaves."], ["Tambah garam. Angkat apabila daun layu.", "Add salt. Take it off when the leaves wilt."]] },
  { id: "nasigoreng", n: ["Nasi goreng sayur", "Vegetable fried rice"], must: [], any: ["kacang", "lobak", "kubis", "sawi", "bendi"], home: ["beras"], nice: ["telur", "bilis"], base: "rice", min: 20,
    s: [["Masak nasi. Nasi semalam yang disimpan dalam peti sejuk pun boleh.", "Cook the rice. Last night's rice is fine if it was kept in the fridge."], ["Tumis bawang dan cili{b}.", "Fry onion and chilli{b}."], ["Potong kecil {v}. Masukkan dan goreng hingga lembut.", "Cut the {v} small. Add and fry until soft."], ["Goreng telur di tepi kuali hingga masak.", "Fry the eggs at the side of the pan until cooked.", "telur"], ["Masukkan nasi, garam atau kicap. Gaul hingga panas berwap.", "Add the rice and salt or soy sauce. Stir until steaming hot."]] },
  { id: "meegoreng", n: ["Mee goreng sayur", "Vegetable fried noodles"], must: [], any: ["sawi", "kubis", "lobak", "tomato"], home: ["mee"], nice: ["telur"], base: "noodle", min: 20,
    s: [["Lembutkan mee dalam air panas, kemudian toskan.", "Soften the noodles in hot water, then drain."], ["Tumis bawang dan cili.", "Fry onion and chilli."], ["Masukkan {v}. Goreng hingga lembut.", "Add the {v} and fry until soft."], ["Goreng telur di tepi kuali hingga masak.", "Fry the eggs at the side of the pan until cooked.", "telur"], ["Masukkan mee dan kicap. Gaul rata.", "Add the noodles and soy sauce. Mix well."]] },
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
  { id: "kangkung", n: ["Kangkung goreng", "Fried water spinach"], must: ["kangkung"], any: ["lobak"], home: [], nice: ["bilis"], base: "dry", min: 10,
    s: [["Basuh kangkung beberapa kali. Asingkan batang dan daun.", "Wash the water spinach several times. Separate the stems and leaves."], ["Tumis bawang putih dan cili{b}.", "Fry garlic and chilli{b}."], ["Masukkan {hard} dan goreng dua minit.", "Add the {hard} and fry for two minutes.", "hard"], ["Masukkan batang dahulu, kemudian daun. Goreng hingga layu.", "Add the stems first, then the leaves. Fry until wilted."], ["Tambah garam secukupnya.", "Add salt to taste."]] },
  { id: "brokoli", n: ["Brokoli bawang putih", "Garlic broccoli"], must: ["brokoli"], any: ["bungakubis", "lobak"], home: [], nice: ["telur"], base: "dry", min: 15,
    s: [["Potong {v}. Batang brokoli yang dikupas pun boleh dimakan.", "Cut up the {v}. The broccoli stem is good to eat too, once peeled."], ["Tumis bawang putih.", "Fry garlic."], ["Masukkan sayur dan sedikit air. Tutup lima minit.", "Add the vegetables and a little water. Cover for five minutes."], ["Goreng telur di tepi kuali hingga masak.", "Fry the eggs at the side of the pan until cooked.", "telur"], ["Tambah garam dan gaul.", "Add salt and mix."]] },
  { id: "bungakubis", n: ["Bunga kubis kunyit", "Turmeric cauliflower"], must: ["bungakubis"], any: ["kentang", "kacang", "tomato"], home: [], base: "gold", min: 25,
    s: [["Potong {v}.", "Cut up the {v}."], ["Tumis bawang dan secubit kunyit.", "Fry onion and a pinch of turmeric."], ["Masukkan sayur yang keras dahulu, kemudian yang lembut.", "Add the hard vegetables first, then the soft ones.", "many"], ["Masukkan {v}.", "Add the {v}.", "one"], ["Tambah sedikit air dan garam. Tutup hingga lembut.", "Add a little water and salt. Cover until soft."]] },
  { id: "dal", n: ["Dal sayur", "Dhal with vegetables"], must: [], any: ["terung", "tomato", "lobak", "kentang", "labu"], home: ["dal"], base: "gold", min: 45,
    s: [["Basuh dal. Rebus hingga lembut dan pecah.", "Rinse the dhal. Boil until soft and falling apart."], ["Potong {v}. Masukkan dan masak hingga lembut.", "Cut the {v}. Add and cook until soft."], ["Tumis bawang, cili dan secubit kunyit. Tuang ke dalam dal.", "Fry onion, chilli and a pinch of turmeric. Pour it into the dhal."], ["Tambah garam secukupnya.", "Add salt to taste."]] },
  { id: "supjagung", n: ["Sup jagung", "Sweetcorn soup"], must: ["jagung"], any: ["lobak", "kentang"], home: [], nice: ["telur"], base: "soup", min: 30,
    s: [["Potong {v}.", "Cut up the {v}."], ["Rebus dalam air dengan bawang hingga semuanya lembut.", "Boil in water with onion until everything is soft."], ["Tuang telur yang dipukul perlahan-lahan. Masak hingga pejal.", "Slowly pour in beaten eggs. Cook until firm.", "telur"], ["Tambah garam dan lada.", "Add salt and pepper."]] },
  { id: "rotitelur", n: ["Roti celup telur", "Eggy bread"], must: ["roti"], any: [], home: ["telur"], base: "gold", min: 10, snack: 1,
    s: [["Pukul telur dengan secubit garam atau gula.", "Beat the eggs with a pinch of salt or sugar."], ["Celup roti dalam telur. Roti yang sudah keras pun sesuai.", "Dip the bread in the egg. Stale bread works well."], ["Goreng setiap sisi hingga perang dan telur masak.", "Fry each side until brown and the egg is cooked."]] },
  { id: "rotibakar", n: ["Roti bakar kuali", "Pan-toasted bread"], must: ["roti"], any: ["pisang"], home: [], base: "dry", min: 5, snack: 1,
    s: [["Bakar roti dalam kuali kering atau dengan sedikit marjerin.", "Toast the bread in a dry pan, or with a little margarine."], ["Hiris {hard} dan letak di atas.", "Slice the {hard} and put them on top.", "hard"], ["Makan semasa panas.", "Eat it hot."]] },
  { id: "keledekgoreng", n: ["Keledek goreng", "Sweet potato fritters"], must: ["keledek"], any: ["pisang"], home: ["tepung"], base: "fry", min: 25, snack: 1,
    s: [["Kupas dan potong {v}.", "Peel and slice the {v}."], ["Campur tepung, air dan secubit garam hingga pekat.", "Mix flour, water and a pinch of salt until thick."], ["Celup dan goreng dalam minyak panas hingga perang dan lembut di dalam.", "Dip and fry in hot oil until brown, and soft inside."]] },
  { id: "keledek", n: ["Keledek rebus", "Boiled sweet potato"], must: ["keledek"], any: ["jagung"], home: [], base: "soup", min: 30, snack: 1,
    s: [["Basuh {v}. Potong besar.", "Wash the {v}. Cut into big pieces."], ["Rebus dalam air dengan secubit garam hingga lembut.", "Boil in water with a pinch of salt until soft."], ["Toskan dan makan panas.", "Drain and eat hot."]] },
  { id: "acar", n: ["Acar timun", "Quick cucumber pickle"], must: ["timun"], any: ["lobak"], home: [], base: "acar", min: 10,
    s: [["Hiris {v}. Gaul dengan garam dan biar sepuluh minit.", "Slice the {v}. Mix with salt and leave for ten minutes."], ["Perah airnya.", "Squeeze out the water."], ["Gaul dengan cuka dan gula. Makan dengan nasi hari ini.", "Mix with vinegar and sugar. Eat it with rice today."]] },
  { id: "tumis", n: ["Tumis sayur", "Fried vegetables"], must: [], any: ["kacang", "lobak", "tomato", "bendi", "terung", "kubis", "sawi", "bayam", "kangkung", "brokoli", "bungakubis", "jagung"], home: [], nice: ["telur"], base: "dry", min: 15,
    s: [["Potong {v}.", "Cut the {v}."], ["Tumis bawang putih dalam sedikit minyak.", "Fry garlic in a little oil."], ["Masukkan sayur yang keras dahulu, kemudian yang lembut.", "Add the hard vegetables first, then the soft ones.", "many"], ["Masukkan {v}.", "Add the {v}.", "one"], ["Goreng telur di tepi kuali hingga masak.", "Fry the eggs at the side of the pan until cooked.", "telur"], ["Tambah garam. Angkat apabila lembut.", "Add salt. Take it off when soft."]] }
];
// Which meals, in which order, so that what spoils first is eaten first. skip: dishes this family said no to
function planBox(box, soft = [], home = [], skip = []) {
  let left = box.slice(); const out = [], seen = new Set(skip);
  const w = v => soft.includes(v) ? 6 : [0, .8, 1.7, 3][BOX_FOODS[v][2]];
  while (left.length && out.length < 18) {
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
  const when = { hard: others.length, nohard: !others.length, more: others.length, nomore: !others.length, many: m.use.length > 1, one: m.use.length === 1, telur: has("telur"), bilis: has("bilis") };
  // "onion, chilli and the anchovies": the anchovies join a list that may already have an "and" in it
  const and = l ? "and" : "dan", fish = l ? "the anchovies" : "ikan bilis";
  const bilis = s => (has("bilis") ? s.replace(/ (?:and|dan) (\S+)\{b\}/, `, $1 ${and} ${fish}`).replace(/\{b\} (?:and|dan) /, `, ${fish} ${and} `).replace("{b}", ` ${and} ${fish}`) : s.replace("{b}", ""));
  return m.d.s.filter(s => !s[2] || when[s[2]]).map(s => bilis(s[l]).replace("{v}", list(m.use)).replace("{hard}", list(others)));
}
// For anything in the box that isn't on the list: how to cook it by what kind of thing it is, [Malay, English]
const BOX_OTHER = [
  { n: ["Sayur berdaun", "Leaves"], art: "sawi", s: ["Basuh beberapa kali dan potong. Tumis bawang putih, masukkan batang dahulu, kemudian daun. Siap apabila layu, kira-kira tiga minit.", "Wash several times and cut. Fry garlic, add the stems first, then the leaves. Done when they wilt, in about three minutes."] },
  { n: ["Sayur keras atau ubi", "Hard vegetables and roots"], art: "lobak", s: ["Kupas dan potong kecil. Rebus dengan bawang dan garam hingga garpu masuk dengan mudah. Jadikan sup, atau toskan dan goreng.", "Peel and cut small. Boil with onion and salt until a fork goes in easily. Eat it as soup, or drain and fry it."] },
  { n: ["Sayur lembut", "Soft vegetables"], art: "terung", s: ["Potong. Tumis bawang dan cili, masukkan sayur dan sedikit air. Tutup hingga lembut, kemudian tambah garam.", "Cut it up. Fry onion and chilli, add the vegetable and a little water. Cover until soft, then add salt."] },
  { n: ["Buah", "Fruit"], art: "pisang", s: ["Basuh, buang bahagian yang lebam dan makan hari ini. Buah yang terlalu masak boleh dikisar atau dimasak dengan sedikit gula.", "Wash it, cut off bruises and eat it today. Very ripe fruit can be blended, or cooked with a little sugar."] }
];
// Foods that make people ill unless they are cooked in a certain way (WHO, natural toxins in food; Centre for Food Safety, Hong Kong)
const BOX_CARE = [
  ["Ubi kayu dan rebung: jangan makan mentah. Kupas, potong kecil dan rendam. Kemudian rebus hingga betul-betul lembut dan buang airnya.", "Cassava and bamboo shoots: never eat them raw. Peel, cut small and soak. Then boil until completely soft and throw the water away."],
  ["Kacang merah kering: rendam sekurang-kurangnya 12 jam, tukar air, kemudian rebus menggelegak sekurang-kurangnya sepuluh minit sebelum masak hingga lembut.", "Dried red beans: soak for at least 12 hours, change the water, then boil hard for at least ten minutes before cooking until soft."],
  ["Tidak pasti apa itu? Tanya sukarelawan sebelum makan.", "Not sure what it is? Ask a volunteer before you eat it."]
];

// What is in a dish that some people can't eat. Soy sauce has soy and wheat.
const BOX_ALLERGENS = { telur: ["egg"], bilis: ["fish"], sardin: ["fish"], mee: ["gluten", "egg", "soy"], tepung: ["gluten"], roti: ["gluten"] };
const boxContains = m => [...new Set(m.use.concat(m.extra).flatMap(h => BOX_ALLERGENS[h] || []).concat(m.d.id === "nasigoreng" ? ["soy", "gluten"] : []))];

const BOX_KEY = "ma-box";
function validateBox(raw) {
  const r = giveObj(raw) ? raw : {}, ids = (a, from) => (Array.isArray(a) ? [...new Set(a.filter(x => typeof x === "string" && Object.prototype.hasOwnProperty.call(from, x)))] : []);
  const box = ids(r.box, BOX_FOODS);
  return { box, soft: ids(r.soft, BOX_FOODS).filter(v => box.includes(v)), home: ids(r.home, BOX_KITCHEN), skip: Array.isArray(r.skip) ? BOX_DISHES.map(d => d.id).filter(id => r.skip.includes(id)) : [], total: Number.isInteger(r.total) && r.total > 0 && r.total <= Object.keys(BOX_FOODS).length ? Math.max(r.total, box.length) : box.length, lang: r.lang === 0 ? 0 : 1, card: ids(typeof r.card === "string" ? r.card.split(",") : [], BOX_FOODS).join(",") }; // card: the printed code last opened, so scanning it again carries on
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
// Letters that look like nothing count as spaces. The joiner inside an emoji like a family stays.
const giveText = (v, max) => (typeof v === "string" ? [...v.replace(/[\ue000\p{Cs}]/gu, "").replace(/([\p{Extended_Pictographic}\u{1f3fb}-\u{1f3ff}]\ufe0f?)\u200d(?=\p{Extended_Pictographic})/gu, "$1\ue000")
  .replace(/[\u0000-\u001f\u007f-\u009f\u115f\u1160\u200b-\u200f\u2028-\u202e\u2060-\u2069\u2800\u3164\ufeff\uffa0]/g, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("").replace(/\ue000$/, "").replace(/\ue000/g, "\u200d").trim() : "");
const giveInt = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

// ---------- Jom Habis ----------
// Cooked food shouldn't stay at room temperature for more than four hours (Ministry of Health Malaysia, food safety)
const JOM_HOURS = 4, JOM_KEY = "ma-jom", JOM_HALAL = ["yes", "no", "ask"];
const JOM_ALLERGENS = ["gluten", "peanut", "treenut", "soy", "fish", "crustacean", "mollusc", "egg", "milk", "sesame"]; // the order is part of the link: only add at the end
// kind "packed" is bread, fruit or anything the maker sealed: no four-hour limit, but a post still ends within a day.
const JOM_PACKED_HOURS = 24, jomLimit = kind => (kind === "packed" ? JOM_PACKED_HOURS : JOM_HOURS) * 60;
// { kind, food, n, where, cooked (when posted, for packed food), until (minutes since 1970), halal, has: allergen ids, unsure, by, phone (for "I'm coming", or "") }
function validatePost(p) {
  if (!giveObj(p)) return null;
  const food = giveText(p.food, 60), where = giveText(p.where, 80), n = giveInt(p.n, 1, 500), cooked = giveInt(p.cooked, 1, 1e8), until = giveInt(p.until, 1, 1e8);
  if (!food || !where || !n || !cooked || !until || until <= cooked || until > cooked + jomLimit(p.kind) || !JOM_HALAL.includes(p.halal)) return null;
  return { kind: p.kind === "packed" ? "packed" : "cooked", food, n, where, cooked, until, halal: p.halal, has: JOM_ALLERGENS.filter(a => Array.isArray(p.has) && p.has.includes(a)), unsure: p.unsure === true, by: giveText(p.by, 40), phone: givePhone(p.phone) };
}
function packPost(p) {
  const v = validatePost(p); if (!v) return null;
  return givePack([1, v.food, v.n, v.where, v.cooked, v.until, JOM_HALAL.indexOf(v.halal), v.has.reduce((s, a) => s | 1 << JOM_ALLERGENS.indexOf(a), 0), v.unsure ? 1 : 0, v.by, v.kind === "packed" ? 1 : 0].concat(v.phone || []));
}
function readPost(text) {
  const a = giveUnpack(text);
  if (!Array.isArray(a) || a[0] !== 1) return null;
  return validatePost({ kind: a[10] === 1 ? "packed" : "cooked", food: a[1], n: a[2], where: a[3], cooked: a[4], until: a[5], halal: JOM_HALAL[a[6]], has: Number.isInteger(a[7]) ? JOM_ALLERGENS.filter((x, i) => a[7] >> i & 1) : [], unsure: a[8] === 1, by: a[9], phone: a[11] });
}
// What the person posting typed, as times of day, into minutes. now is a Date.
// first: when a post being put right first went out, so fixing it never gives packed food another day.
// An error says which answer it's about, in `at`.
function jomTimes(cookedAt, untilAt, now, kind = "cooked", first = null) {
  const at = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); if (!m || +m[1] > 23 || +m[2] > 59) return null; const d = new Date(now); d.setHours(+m[1], +m[2], 0, 0); return d.getTime() / 60000; };
  let c = at(cookedAt), u = at(untilAt); const n = now.getTime() / 60000;
  if (kind === "packed") {
    if (u === null) return { at: "until", error: "Say until when people can collect it." };
    if (u <= n) u += 1440; // a time that has passed means tomorrow
    const from = first && first < n ? first : Math.floor(n);
    if (u > from + JOM_PACKED_HOURS * 60) return { at: "until", error: "A post can run for one day from when you first made it. Choose an earlier time." };
    return { cooked: from, until: Math.floor(u) };
  }
  if (c === null) return { at: "cooked", error: "Say when it came off the heat." };
  if (c > n + 5) { c -= 1440; if (c + JOM_HOURS * 60 <= n) return { at: "cooked", error: "That time hasn't come yet. Say when it came off the heat." }; } // or 11:40 pm, posted after midnight
  if (c + JOM_HOURS * 60 <= n) return { at: "cooked", error: `That's over ${JOM_HOURS} hours ago. If it has been at room temperature, it isn't safe to give away.` };
  if (u === null) return { at: "until", error: "Say until when people can collect it." };
  if (u <= c) { u += 1440; if (u > c + 720) return { at: "until", error: "That's before the food came off the heat. Choose a later time." }; }
  if (u <= n) return { at: "until", error: "The collection time has already passed." };
  if (u > c + JOM_HOURS * 60) return { at: "until", error: `Cooked food shouldn't be out for more than ${JOM_HOURS} hours. Choose an earlier time.` };
  return { cooked: Math.floor(c), until: Math.floor(u) };
}
// "Packed" is for food its maker sealed. A box of nasi lemak is cooked food, and has four hours
const jomCooked = food => /\b(nasi|mee|mi|bihun|kuey ?teow|laksa|goreng|rendang|kari|curry|lauk|satay|sate|sup|soup|bri?yani|biryani|pasta|spaghetti|fried|cooked)\b/i.test(food) && !/\b(sealed|instant|segera|frozen|beku|kerepek|chips|crisps|crackers|paste|pes|tin|tinned|canned|uncooked)\b/i.test(food);
// Reasons this person may not be able to eat it, from the food rules they saved. No rules saved: nothing to say.
function jomWarnings(p, diet) {
  if (!diet) return [];
  const out = p.has.filter(a => diet.allergies.includes(a)).map(a => ({ kind: "allergy", id: a }));
  if (p.unsure && diet.allergies.length) out.push({ kind: "unsure" });
  if (diet.halal && p.halal !== "yes") out.push({ kind: p.halal === "no" ? "nothalal" : "askhalal" });
  if (diet.vegetarian) out.push({ kind: "veg" }); else if (diet.noBeef) out.push({ kind: "beef" });
  return out;
}
function validateJom(raw, now) {
  const r = giveObj(raw) ? raw : {}, live = a => (Array.isArray(a) ? [...new Set(a)].filter(t => { const p = readPost(t); return p && p.until > now && p.cooked < now + 1440; }).slice(0, 20) : []);
  const last = giveObj(r.last) ? r.last : {}, had = new Set(); // who shared and where, to fill in the next post
  // Every post made here, for the club's own record. left: portions nobody took, or null until they say
  const log = (Array.isArray(r.log) ? r.log : []).map(e => { const p = giveObj(e) && !had.has(e.s) && readPost(e.s); if (!p) return null; had.add(e.s); return { s: e.s, left: giveInt(e.left, 0, p.n) }; }).filter(Boolean).slice(0, 200);
  return { seen: live(r.seen), mine: live(r.mine), last: { by: giveText(last.by, 40), where: giveText(last.where, 80), phone: givePhone(last.phone) }, log };
}
// What the record adds up to, from the posts someone has counted
function jomTotals(log) {
  const done = log.filter(e => e.left !== null).map(e => ({ ...readPost(e.s), left: e.left })), sum = f => done.reduce((s, p) => s + f(p), 0);
  return { posts: done.length, made: sum(p => p.n), eaten: sum(p => p.n - p.left), from: done.length ? Math.min(...done.map(p => p.cooked)) : 0, to: done.length ? Math.max(...done.map(p => p.cooked)) : 0 };
}
const giveNow = () => Date.now() / 60000;
const loadJom = () => validateJom(storeGet(JOM_KEY, null), giveNow());
const saveJom = j => storeSet(JOM_KEY, validateJom(j, giveNow()));

// ---------- Dapur ----------
const DAPUR_KEY = "ma-dapur", DAPUR_ITEMS = 24;
// 012-345 6789 or +60 12... as WhatsApp wants it. "" when it isn't a phone number.
function givePhone(v) {
  const s = String(v == null ? "" : v).trim(); if (!s || /[^\d+()\s.-]/.test(s)) return "";
  let d = s.replace(/\D/g, "").replace(/^00/, "").replace(/^600/, "60"); if (d[0] === "0") d = `6${d}`;
  // A Malaysian number has a fixed length. Ten digits starting with 1 is one that lost its 0
  if (d.startsWith("60")) return /^60(1\d{8,9}|[3-9]\d{7,8})$/.test(d) ? d : "";
  return d.length >= 10 && d.length <= 15 && !/^1\d{9}$/.test(d) ? d : "";
}
const giveTel = d => (/^60\d+$/.test(d) ? `0${d.slice(2, d[2] === "1" ? 4 : 3)}-${d.slice(d[2] === "1" ? 4 : 3)}` : d && `+${d}`); // how people write it
// { name, where, open, phone, day (last updated), at (the minute it was, 0 in older links), items: [{ n, q }] }
function validateCupboard(c) {
  if (!giveObj(c)) return null;
  const name = giveText(c.name, 40), where = giveText(c.where, 80), day = typeof c.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.day) && !Number.isNaN(Date.parse(c.day)) ? c.day : null, seen = new Set();
  if (!name || !where || !day) return null;
  const items = (Array.isArray(c.items) ? c.items : []).map(i => (giveObj(i) ? { n: giveText(i.n, 32), q: giveInt(i.q, 0, 999) } : {})).filter(i => i.n && i.q !== null && !seen.has(i.n.toLowerCase()) && seen.add(i.n.toLowerCase())).slice(0, DAPUR_ITEMS);
  return { name, where: where.replace(/\.$/, "") || where, open: giveText(c.open, 60).replace(/^open(?:s|ed)?:?\s+(?=\S)/i, "").replace(/\.$/, ""), phone: givePhone(c.phone), day, at: giveInt(c.at, 1, 1e8) || 0, items };
}
function packCupboard(c) {
  const v = validateCupboard(c); if (!v) return null;
  const s = givePack([1, v.name, v.where, v.open, v.phone, v.day, v.items.filter(i => i.q).map(i => [i.n, i.q]), v.at]);
  return s.length > GIVE_MAX ? null : s; // longer than a code can hold
}
// Is list a newer than list b? One dated in the future comes from a phone with a wrong clock, so it doesn't count
const giveNewer = (a, b, today) => (a.day <= today || b.day > today) && (a.day > b.day || (a.day === b.day && a.at > b.at) || (b.day > today && a.day <= today));
function readCupboard(text) {
  const a = giveUnpack(text);
  if (!Array.isArray(a) || a[0] !== 1) return null;
  return validateCupboard({ name: a[1], where: a[2], open: a[3], phone: a[4], day: a[5], at: a[7], items: Array.isArray(a[6]) ? a[6].map(i => (Array.isArray(i) ? { n: i[0], q: i[1] } : null)) : [] });
}
// What a student asked for, in a link inside their message, so whoever runs the cupboard can take it off the list in one tap.
// The id makes each request its own, so the same one isn't taken off twice and two students asking alike both count.
const packGive = (name, items, id) => givePack([1, giveText(name, 40), Math.floor(id), items.map(i => [i.n, i.q])]);
function readGive(text) {
  const a = giveUnpack(text); if (!Array.isArray(a) || a[0] !== 1 || !Array.isArray(a[3])) return null;
  const name = giveText(a[1], 40), items = a[3].map(i => (Array.isArray(i) ? { n: giveText(i[0], 32), q: giveInt(i[1], 1, 999) } : {})).filter(i => i.n && i.q).slice(0, DAPUR_ITEMS);
  return name && Number.isInteger(a[2]) && items.length ? { name, items } : null;
}
// A cupboard's own word for a food, in the money plan's words, or "" when the plan has no use for it
const GIVE_STOCK = [[/bihun|rice noodle|kuey ?teow/, "ricenoodle"], [/noodle|\bmee\b|\bmi\b|maggi/, "noodles"], [/\brice\b|\bberas\b/, "rice"], [/\beggs?\b|\btelur\b/, "eggs"], [/sardin/, "sardines"], [/\btuna\b/, "tuna"], [/\bbread\b|\broti\b/, "bread"], [/\boats?\b|\boatmeal\b/, "oats"], [/\bmilk\b|\bsusu\b/, "milk"], [/sweet ?potato|keledek/, "sweetpotato"], [/potato|kentang/, "potato"], [/\bchicken\b|\bayam\b/, "chicken"], [/tofu|tauhu|taufu/, "tofu"], [/\bfish\b|\bikan\b/, "fish"], [/lentil|\bdh?all?\b|chickpea|baked beans|kacang (dal|kuda)/, "beans"], [/peanut|kacang tanah/, "peanuts"], [/spinach|bayam|sawi|kangkung|kailan|pak ?choy/, "greens"], [/cabbage|kubis|long beans|kacang panjang|broccoli|vegetable|sayur/, "veg"], [/carrot|lobak|pumpkin|labu/, "rootveg"], [/tomato/, "tomato"], [/banana|pisang/, "banana"], [/\bapples?\b|\bepal\b/, "apple"], [/\boranges?\b|\boren\b|limau/, "citrus"]];
function giveStock(name) {
  const n = String(name).toLowerCase();
  if (/biscuit|cracker|cake|flour|tepung|coconut|soy|condensed|pekat|chips|kerepek|sauce|\bsos\b|ketchup|paste|seasoning|powder|serbuk|stock|\bkiub\b|bilis|butter|\boil\b|minyak|juice|\bjus\b|drink|sweets|canned fruit/.test(n)) return "";
  return (GIVE_STOCK.find(([re]) => re.test(n)) || [])[1] || "";
}
// The list after a request is handed over. missing: asked for, but there isn't enough on the list
function takeOff(items, give) {
  const missing = [], left = items.map(i => ({ ...i }));
  give.items.forEach(g => { const i = left.find(x => x.n.toLowerCase() === g.n.toLowerCase()); if (!i || i.q < g.q) missing.push(g.n); if (i) i.q = Math.max(0, i.q - g.q); });
  return { items: left, missing };
}
// The one being run on this phone, half-filled or not, and the lists opened from links (newest first, one per cupboard)
function validateDapur(raw) {
  const r = giveObj(raw) ? raw : {}, m = giveObj(r.mine) ? r.mine : null, names = new Set();
  const mine = m ? validateCupboard({ ...m, name: giveText(m.name, 40) || "?", where: giveText(m.where, 80) || "?", day: m.day || "2000-01-01" }) : null;
  if (mine) { mine.name = giveText(m.name, 40); mine.where = giveText(m.where, 80); }
  const seen = (Array.isArray(r.seen) ? r.seen : []).filter(t => { const c = readCupboard(t), k = c && `${c.name}|${c.where}`.toLowerCase(); if (!c || names.has(k)) return false; names.add(k); return true; }).slice(0, 8);
  return { mine, seen, done: (Array.isArray(r.done) ? r.done : []).filter(t => typeof t === "string" && t.length <= GIVE_MAX).slice(0, 60) };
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

if (typeof module !== "undefined") module.exports = { BOX_FOODS, BOX_KITCHEN, BOX_DISHES, planBox, boxSteps, boxContains, BOX_OTHER, BOX_CARE, validateBox, jomCooked, giveTel, giveNewer, givePack, giveUnpack, giveText, JOM_HOURS, JOM_ALLERGENS, validatePost, packPost, readPost, jomTimes, jomWarnings, jomTotals, giveStock, validateJom, givePhone, validateCupboard, packCupboard, readCupboard, validateDapur, packGive, readGive, takeOff, giveQr };
