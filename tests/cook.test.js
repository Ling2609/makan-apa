// "I have these ingredients": every dish uses only what's there, is safe for the person, and comes with steps.
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../js/foods.js");
const M = require("../js/makan.js");
const C = require("../js/cook.js");

const have = (...ids) => Object.fromEntries(ids.map(id => [id, true]));
const opts = over => ({ stove: true, diet: { halal: true, vegetarian: false, noBeef: false, allergies: [] }, seed: "2026-12-22", slot: "D", ...over });
const MEAT = ["chicken", "beef", "fish", "tuna", "sardines"];
// Same pseudo-random baskets every run
const baskets = (n, seed) => { const r = M.mkRandom(seed); return Array.from({ length: n }, () => Object.fromEntries(M.HOME_ITEMS.filter(() => r() < 0.4).map(id => [id, true]))); };

test("a dish never uses, or tells you to add, a main ingredient you didn't tick", () => {
  const word = { chicken: /chicken|ayam/i, beef: /beef|daging/i, fish: /\bfish/i, tuna: /tuna/i, sardines: /sardine/i, eggs: /\beggs?\b/i, tofu: /tofu|tauhu/i, tomato: /tomato(?!\s*sauce)/i, potato: /(?<!sweet )potato/i, rootveg: /carrot/i, greens: /greens/i, banana: /banana/i };
  let dishes = 0;
  baskets(1500, "use").forEach(h => C.cookFrom(h, opts()).forEach(c => {
    dishes++;
    assert.ok(c.use.every(id => h[id]), `${c.id} uses ${c.use}`);
    assert.ok(c.steps.length >= 2 && c.name && c.rm > 0 && c.min > 0);
    const text = [c.name, ...c.steps].join(" ");
    assert.doesNotMatch(text, /undefined|NaN|\[object/);
    Object.entries(word).forEach(([id, re]) => { if (re.test(text)) assert.ok(h[id], `${c.name}: mentions ${id} without having it: ${text}`); });
  }));
  assert.ok(dishes > 3000);
});

test("allergies and food rules are never broken, whatever is ticked", () => {
  const soyWords = /soy|kicap/i;
  F.ALLERGEN_IDS.concat("vegetarian", "noBeef").forEach(rule => {
    const diet = { halal: true, vegetarian: rule === "vegetarian", noBeef: rule === "noBeef", allergies: F.ALLERGEN_IDS.includes(rule) ? [rule] : [] };
    baskets(400, `safe-${rule}`).forEach(h => C.cookFrom(h, opts({ diet })).forEach(c => {
      assert.ok(!c.contains.includes(rule) && !c.may.includes(rule), `${c.id} ${rule}`);
      c.use.forEach(id => assert.ok(!(F.ING_ALLERGENS[id] || []).includes(rule) && !(C.COOK_MAY[id] || []).includes(rule), `${c.id} uses ${id} with ${rule}`));
      if (["soy", "gluten"].includes(rule)) assert.doesNotMatch(c.steps.join(" "), soyWords, `${c.id} seasoned with soy sauce`);
      if (rule === "vegetarian") assert.ok(!c.use.some(id => MEAT.includes(id)));
      if (rule === "noBeef") assert.ok(!c.use.includes("beef"));
    }));
  });
});

test("a kettle is enough for every dish offered without a stove", () => {
  const all = Object.fromEntries(M.HOME_ITEMS.map(id => [id, true]));
  const list = C.cookFrom(all, opts({ stove: false }));
  assert.ok(list.length >= 4);
  list.forEach(c => { assert.equal(c.heat, "kettle"); assert.doesNotMatch(c.steps.join(" "), /\b(fry|simmer|toast|boil a pot)\b/i); assert.ok(!c.use.some(id => ["eggs", "chicken", "beef", "fish"].includes(id)), "nothing raw without a stove"); });
});

test("raw chicken and fish always come with how to tell they're cooked", () => {
  baskets(800, "raw").forEach(h => C.cookFrom(h, opts()).forEach(c => {
    if (c.use.includes("chicken")) assert.match(c.steps.join(" "), /no pink|simmer the chicken in water for 15/i, c.id);
    if (c.use.includes("fish")) assert.match(c.steps.join(" "), /flakes/, c.id);
  }));
});

test("everyday leftovers give a real dish, and more of them give a choice", () => {
  for (const [h, n] of [[have("rice", "eggs"), 2], [have("bread", "eggs"), 1], [have("noodles", "eggs"), 2], [have("rice", "sardines"), 1], [have("bread", "tuna"), 1], [have("rice", "eggs", "chicken", "veg", "tomato"), 6]])
    assert.ok(C.cookFrom(h, opts()).length >= n, Object.keys(h).join(" "));
  assert.equal(C.cookFrom({}, opts()).length, 0);
  assert.ok(C.cookFrom(have("rice", "eggs", "chicken", "veg"), opts())[0].use.length >= 3, "uses up what you have");
});

test("one thing short: names an ingredient that really unlocks a dish using what you have", () => {
  const h = have("rice"), more = C.cookWithOneMore(h, M.HOME_ITEMS, opts());
  assert.ok(more.length > 2);
  more.forEach(x => assert.ok(C.cookFrom({ ...h, [x.id]: true }, opts()).some(c => c.name === x.dishes[0])));
  const vegan = C.cookWithOneMore(h, M.HOME_ITEMS.filter(id => C.cookItemSafe(id, { vegetarian: true, allergies: ["egg"] })), opts({ diet: { vegetarian: true, allergies: ["egg"] } }));
  assert.ok(vegan.length && !vegan.some(x => MEAT.includes(x.id) || x.id === "eggs"));
});
