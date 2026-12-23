// =============================================================
// cook.js: "I have these. What can I cook, and how?" Ingredients in, one dish with its steps out.
// Pure logic (no DOM); unit tested in tests/cook.test.js.
//
// foods.js has fixed recipes that need every item on their list. People cook with what's there, so a
// dish here is a base plus whatever fits it, and the steps are written for the exact items used.
// The allergy check runs on those same items, and the seasoning changes when soy sauce isn't safe.
// =============================================================
/* global fitsDiet, ingredientCost, ING_ALLERGENS, round2, ingShort, mkRandom */
const COOK_F = (typeof fitsDiet === "function")
  ? { fitsDiet, ingredientCost, ING_ALLERGENS, round2, ingShort, mkRandom }
  : { ...require("./foods.js"), ...require("./makan.js") };

// Packaged versions often contain more than the main ingredient. Strict on purpose, like the meals list.
const COOK_MAY = { bread: ["milk", "soy", "egg", "sesame"], noodles: ["egg", "soy"], tuna: ["soy"], tofu: ["gluten"], oats: ["milk"], peanuts: ["treenut"], soymilk: ["gluten"] };
const COOK_G = { rice: 75, bread: 80, noodles: 90, ricenoodle: 90, oats: 50, eggs: 100, chicken: 100, beef: 100, fish: 120, tuna: 75, sardines: 140, tofu: 120, beans: 80,
  greens: 100, veg: 100, rootveg: 80, tomato: 80, potato: 120, sweetpotato: 200, banana: 120, apple: 150, citrus: 150, milk: 150, soymilk: 150, peanuts: 30, oil: 10 };

const has = (d, id) => d.use.includes(id);
const names = ids => { const n = ids.map(COOK_F.ingShort); return n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`; };
const RICE = "Cook the rice first. Leftover rice from the fridge works too";
// How each protein is prepared in a hot pan
const FRY = { eggs: "scramble 2 eggs in a little oil, then set them aside", chicken: "slice the chicken thin and fry it 6 to 8 minutes, until no pink is left", beef: "slice the beef thin and fry it 3 to 4 minutes, until browned all over",
  tofu: "cube the tofu or tempeh and fry it until golden, about 5 minutes", tuna: "drain the tuna", sardines: "break up the sardines", fish: "fry the fish 4 to 5 minutes a side, until it flakes" };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fryFirst = d => d.prot.length ? [cap(FRY[d.prot[0]])] : [];
const vegFry = d => d.veg.length ? [`Add the chopped ${names(d.veg)} and fry ${has(d, "rootveg") ? "5" : "3"} minutes`] : [];

// need: must have all. oneOf: must have at least one from each list. prot / veg: used if you have them (up to max).
// any: at least one protein or vegetable, so a dish is never plain rice. sauce: soy sauce, swapped for salt when it isn't safe.
const DISHES = [
  { id: "friedrice", n: d => `${d.prot.length ? cap(protName(d.prot[0])) + " fried rice" : "Vegetable fried rice"}`, min: 20, heat: "stove", need: ["rice"], prot: ["eggs", "chicken", "beef", "tofu", "tuna", "sardines"], veg: ["veg", "rootveg", "greens"], maxVeg: 2, any: true, sauce: true, oil: true,
    steps: d => [`${RICE}, and cold rice fries better`, ...fryFirst(d), ...vegFry(d), `Add the rice${d.prot.length ? `, the ${COOK_F.ingShort(d.prot[0])}` : ""} and ${d.season}. Fry 5 minutes, until everything is hot`] },
  { id: "omelette", n: d => `Telur dadar with rice`, min: 15, heat: "stove", need: ["rice", "eggs"], veg: ["veg", "tomato", "rootveg", "greens"], maxVeg: 2, oil: true,
    steps: d => [RICE, `Beat 2 eggs with a pinch of salt${d.veg.length ? ` and the finely chopped ${names(d.veg)}` : ""}`, "Fry 3 minutes a side over medium heat, until set all the way through", "Serve on the rice"] },
  { id: "tomatoegg", n: () => "Tomato eggs with rice", min: 15, heat: "stove", need: ["rice", "eggs", "tomato"], oil: true,
    steps: () => [RICE, "Scramble 2 eggs in a little oil until just set, then set them aside", "Fry the chopped tomatoes with a pinch of salt and sugar for 4 minutes, until saucy", "Stir the eggs back in for 1 minute and spoon over the rice"] },
  { id: "kicap", n: d => `${cap(malay(d.prot[0]))} masak kicap`, min: 35, heat: "stove", need: ["rice"], oneOf: [["chicken", "beef", "tofu"]], prot: ["chicken", "beef", "tofu"], veg: ["veg", "potato", "rootveg"], maxVeg: 2, oil: true, contains: ["soy", "gluten"],
    steps: d => [RICE, `Brown the ${COOK_F.ingShort(d.prot[0])} in a little oil, about 6 minutes. Add garlic and onion if you have them`, `Add 2 spoons of kicap and half a cup of water${d.veg.length ? `, then the chopped ${names(d.veg)}` : ""}`, `Simmer ${d.prot[0] === "beef" ? "25 minutes, until tender" : d.prot[0] === "chicken" ? "15 to 20 minutes, until no pink is left" : "10 minutes"}`, "Serve with the rice"] },
  { id: "sardinerice", n: () => "Sardines in tomato sauce with rice", min: 15, heat: "stove", need: ["rice", "sardines"], veg: ["greens", "tomato", "veg"], maxVeg: 1, oil: true,
    steps: d => [RICE, "Fry a sliced onion or chilli in a little oil if you have one", "Add the canned sardines with their sauce, break them up and simmer 5 minutes", d.veg.length ? `Stir in the chopped ${names(d.veg)} for 2 minutes and serve on the rice` : "Serve on the rice"] },
  { id: "stirfry", n: d => `Stir-fried ${COOK_F.ingShort(d.veg[0])}${d.prot.length ? ` with ${COOK_F.ingShort(d.prot[0])}` : ""} and rice`, min: 20, heat: "stove", need: ["rice"], oneOf: [["greens", "veg"]], prot: ["tofu", "chicken", "beef"], veg: ["greens", "veg", "rootveg"], maxVeg: 2, sauce: true, oil: true,
    steps: d => [RICE, ...fryFirst(d), `Fry the chopped ${names(d.veg)} over high heat for ${has(d, "rootveg") ? "5" : "3"} minutes, with garlic if you have it`, `Season with ${d.season} and serve with the rice`] },
  { id: "fishrice", n: () => "Pan-fried fish with rice", min: 25, heat: "stove", need: ["rice", "fish"], veg: ["greens", "tomato", "veg"], maxVeg: 1, oil: true,
    steps: d => [RICE, "Pat the fish dry and rub it with salt, and turmeric if you have it", "Fry 4 to 5 minutes a side in a little oil, until it flakes easily", d.veg.length ? `Fry the chopped ${names(d.veg)} in the same pan for 2 minutes and serve everything together` : "Serve with the rice"] },
  { id: "porridge", n: d => `${cap(protName(d.prot[0]))} porridge`, min: 40, heat: "stove", need: ["rice"], oneOf: [["chicken", "fish", "eggs"]], prot: ["chicken", "fish", "eggs"], veg: ["rootveg", "greens"], maxVeg: 1,
    steps: d => ["Simmer the rice in 8 times as much water for 25 to 30 minutes, stirring now and then", d.prot[0] === "eggs" ? "Stir in 2 beaten eggs and cook 2 more minutes, until set" : `Add the ${d.prot[0] === "chicken" ? "thinly sliced chicken and cook 10 minutes, until no pink is left" : "fish and cook 8 minutes, until it flakes. Take out the bones"}`, ...(d.veg.length ? [`Add the finely chopped ${names(d.veg)} for the last 5 minutes`] : []), "Season with salt and pepper"] },
  { id: "dhal", n: d => `Dhal with ${has(d, "rice") ? "rice" : "bread"}`, min: 40, heat: "stove", need: ["beans"], oneOf: [["rice", "bread"]], base: ["rice", "bread"], veg: ["rootveg", "tomato", "potato"], maxVeg: 3, oil: true,
    steps: d => ["Rinse a handful of dhal and simmer it in plenty of water for 20 minutes, with turmeric if you have it", ...(d.veg.length ? [`Add the chopped ${names(d.veg)} and simmer 10 to 15 minutes more, until soft`] : ["Simmer 10 minutes more, until soft"]), "Fry garlic, onion or chilli in a little oil and stir it in with some salt", has(d, "rice") ? "Serve with rice" : "Serve with the bread"] },
  { id: "abc", n: d => `${cap(protName(d.prot[0]))} and ${COOK_F.ingShort(d.veg[0]).replace(/e?s$/, m => m === "es" ? "" : "")} soup`, min: 45, heat: "stove", need: [], oneOf: [["chicken", "beef"], ["potato", "rootveg"]], prot: ["chicken", "beef"], veg: ["potato", "rootveg", "tomato"], maxVeg: 3, base: ["rice"],
    steps: d => [`Simmer the ${COOK_F.ingShort(d.prot[0])} in water for ${d.prot[0] === "beef" ? "40" : "15"} minutes and skim the top`, `Add chunks of ${names(d.veg)} and simmer 20 to 25 minutes, until soft`, `Season with salt and pepper${has(d, "rice") ? " and eat it with rice" : ""}`] },
  { id: "noodlesoup", n: d => `${has(d, "noodles") ? "Noodle" : "Bihun"} soup${d.prot.length ? ` with ${COOK_F.ingShort(d.prot[0])}` : ""}`, min: 15, heat: "stove", need: [], oneOf: [["noodles", "ricenoodle"]], base: ["noodles", "ricenoodle"], prot: ["eggs", "chicken", "tofu", "fish"], veg: ["greens", "veg", "tomato"], maxVeg: 2, any: true,
    steps: d => [d.prot[0] === "chicken" || d.prot[0] === "fish" ? `Boil a pot of water with salt and pepper. Add the thinly sliced ${d.prot[0]} and cook ${d.prot[0] === "chicken" ? "8 minutes, until no pink is left" : "6 minutes, until it flakes"}` : "Boil a pot of water with salt and pepper, and ginger or garlic if you have it", `Add the ${COOK_F.ingShort(has(d, "noodles") ? "noodles" : "ricenoodle")}${d.veg.length ? ` and the chopped ${names(d.veg)}` : ""} and cook 3 to 4 minutes`, ...(d.prot[0] === "eggs" ? ["Crack in an egg or two and cook 3 minutes, until the white and yolk are set"] : d.prot[0] === "tofu" ? ["Add the cubed tofu for the last 2 minutes"] : [])] },
  { id: "friednoodles", n: d => `Fried ${has(d, "noodles") ? "noodles" : "bihun"}${d.prot.length ? ` with ${COOK_F.ingShort(d.prot[0])}` : ""}`, min: 15, heat: "stove", need: [], oneOf: [["noodles", "ricenoodle"]], base: ["noodles", "ricenoodle"], prot: ["eggs", "chicken", "tofu", "beef"], veg: ["greens", "veg", "rootveg"], maxVeg: 2, any: true, sauce: true, oil: true,
    steps: d => [has(d, "noodles") ? "Boil the noodles until just soft, then drain" : "Soak or boil the bihun or kway teow until just soft, then drain", ...fryFirst(d), ...vegFry(d), `Add the noodles${d.prot.length ? `, the ${COOK_F.ingShort(d.prot[0])}` : ""} and ${d.season}. Toss over high heat for 2 minutes`] },
  { id: "eggtoast", n: () => "Eggs on toast", min: 10, heat: "stove", need: ["bread", "eggs"], veg: ["tomato"], maxVeg: 1, oil: true,
    steps: d => ["Toast the bread in a dry pan", "Scramble 2 eggs in a little oil over low heat until set", `Pile them on the toast${d.veg.length ? " with the sliced tomatoes" : ""}`] },
  { id: "frenchtoast", n: () => "French toast", min: 10, heat: "stove", need: ["bread", "eggs"], oneOf: [["milk", "soymilk"]], base: ["milk", "soymilk"], fruit: ["banana", "apple"], oil: true, light: true,
    steps: d => [`Beat 2 eggs with a splash of ${COOK_F.ingShort(has(d, "milk") ? "milk" : "soymilk")} and a pinch of sugar`, "Soak the bread in it for a minute", "Fry 2 to 3 minutes a side, until golden and set", ...(d.fruit.length ? [`Top with the sliced ${COOK_F.ingShort(d.fruit[0])}`] : [])] },
  { id: "potatohash", n: d => `Pan-fried ${COOK_F.ingShort(d.base[0])} and eggs`, min: 25, heat: "stove", need: ["eggs"], oneOf: [["potato", "sweetpotato"]], base: ["potato", "sweetpotato"], veg: ["veg", "greens", "tomato"], maxVeg: 1, oil: true,
    steps: d => [`Cut the ${COOK_F.ingShort(d.base[0])} into small cubes and boil 8 minutes, until a fork goes in. Drain`, "Fry the cubes in a little oil until brown, about 8 minutes", ...vegFry(d), "Fry 2 eggs until set and put them on top. Season with salt and pepper"] },
  { id: "sandwich", n: d => `${cap(protName(d.prot[0]))} sandwich`, min: 5, heat: "kettle", need: ["bread"], oneOf: [["tuna", "sardines"]], prot: ["tuna", "sardines"], veg: ["tomato"], maxVeg: 1,
    steps: d => [`Drain the canned ${d.prot[0]} and mash it with a little salt and pepper`, `Spread it between two slices of bread${d.veg.length ? " with the sliced tomatoes" : ""}`] },
  { id: "peanuttoast", n: d => `Peanut${has(d, "banana") ? " and banana" : ""} sandwich`, min: 5, heat: "kettle", need: ["bread", "peanuts"], fruit: ["banana"], light: true,
    steps: d => ["Crush the peanuts, or use peanut butter", `Spread them on the bread${has(d, "banana") ? " and add the sliced banana" : ""}`] },
  { id: "oats", n: d => `Oats${d.fruit.length ? ` with ${COOK_F.ingShort(d.fruit[0])}` : ""}`, min: 5, heat: "kettle", need: ["oats"], base: ["milk", "soymilk"], optBase: true, fruit: ["banana", "apple", "citrus"], light: true,
    steps: d => ["Put 50 g of oats in a mug or bowl", `Pour in hot water${d.base.length ? ` and a splash of ${COOK_F.ingShort(d.base[0])}` : ""}, stir and wait 3 minutes`, ...(d.fruit.length ? [`Top with the chopped ${COOK_F.ingShort(d.fruit[0])}`] : [])] },
  { id: "mugnoodles", n: () => "Kettle noodles with greens", min: 8, heat: "kettle", need: ["greens"], oneOf: [["noodles", "ricenoodle"]], base: ["noodles", "ricenoodle"], prot: ["tuna", "sardines"],
    steps: d => ["Wash the greens and tear them small", `Put the ${COOK_F.ingShort(d.base[0])} and greens in a bowl, cover with boiling water and a lid, and wait 5 minutes`, `Pour off some water and season with salt and pepper${d.prot.length ? `. Add the canned ${d.prot[0]}` : ""}`] }
];
function protName(id) { return { eggs: "egg", tofu: "tofu", tuna: "tuna", sardines: "sardine" }[id] || id; }
function malay(id) { return { chicken: "ayam", beef: "daging", tofu: "tauhu" }[id] || id; }

// One dish made from exactly these ingredients, or null if it can't be made or isn't safe for this person.
function cookDish(t, have, diet) {
  const got = id => !!have[id];
  if (!t.need.every(got) || !(t.oneOf || []).every(list => list.some(got))) return null;
  // Leave out optional things this person can't eat, rather than losing the whole dish
  const safe = id => fitsParts([id], [], diet);
  const first = (list, n) => (list || []).filter(id => got(id) && safe(id) && !t.need.includes(id)).slice(0, n);
  const d = { base: first(t.base, 1), prot: first(t.prot, 1), veg: first(t.veg, t.maxVeg || 1), fruit: first(t.fruit, 1) };
  d.use = [...new Set([...t.need, ...d.base, ...d.prot, ...d.veg, ...d.fruit])];
  if (!(t.oneOf || []).every(list => list.some(id => d.use.includes(id)))) return null;
  if (t.any && !d.prot.length && !d.veg.length) return null;
  const soy = t.sauce && fitsParts([], ["soy", "gluten"], diet);
  d.season = soy ? "a splash of soy sauce" : "salt and pepper";
  const extra = [...(t.contains || []), ...(soy ? ["soy", "gluten"] : [])];
  if (!fitsParts(d.use, extra, diet)) return null;
  const meal = asMeal(d.use, extra, t.oil);
  return { id: t.id, name: t.n(d), min: t.min, heat: t.heat, light: !!t.light, use: d.use, steps: t.steps(d), contains: meal.contains, may: meal.may, rm: COOK_F.round2(COOK_F.ingredientCost(meal.recipe)) };
}
function asMeal(ids, extra, oil) {
  const contains = [...new Set(ids.flatMap(id => COOK_F.ING_ALLERGENS[id] || []).concat(extra))];
  return { source: "cook", recipe: ids.concat(oil ? ["oil"] : []).map(id => ({ id, g: COOK_G[id] })), contains, may: [...new Set(ids.flatMap(id => COOK_MAY[id] || []))].filter(a => !contains.includes(a)) };
}
function fitsParts(ids, extra, diet) { return COOK_F.fitsDiet(asMeal(ids, extra), diet); }

// Can this person eat this ingredient at all? (Packets count what they often also contain.)
const cookItemSafe = (id, diet) => fitsParts([id], [], diet);

// Everything you could cook, best first. have: { id: true }, opts: { stove, diet, seed, seen: [dish ids] }
// Dishes that use up more of what you have come first; the seed only settles near-ties.
function cookFrom(have, opts) {
  const score = c => c.use.length * 2 - c.min / 30 + COOK_F.mkRandom(`${opts.seed}-${c.id}`)() * 1.5 - (c.light && opts.slot !== "B" ? 3 : 0);
  return DISHES.filter(t => (opts.stove || t.heat === "kettle") && !(opts.seen || []).includes(t.id))
    .map(t => cookDish(t, have, opts.diet)).filter(Boolean)
    .map(c => ({ c, s: score(c) })).sort((a, b) => b.s - a.s).map(x => x.c);
}
// The single extra ingredient that opens up the most dishes: [{ id, dishes: [names] }]
function cookWithOneMore(have, items, opts) {
  const now = new Set(cookFrom(have, opts).map(c => c.id));
  return items.filter(id => !have[id]).map(id => ({ id, dishes: cookFrom({ ...have, [id]: true }, opts).filter(c => !now.has(c.id) && c.use.includes(id) && c.use.some(u => have[u])).map(c => c.name) }))
    .filter(x => x.dishes.length).sort((a, b) => b.dishes.length - a.dishes.length);
}

if (typeof module !== "undefined") module.exports = { DISHES, COOK_MAY, COOK_G, cookItemSafe, cookDish, cookFrom, cookWithOneMore };
