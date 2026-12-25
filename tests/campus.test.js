// The cafeteria list and the food drawings: right food for the rules and the money, menus read correctly, a picture for every dish.
const test = require("node:test");
const assert = require("node:assert/strict");
const { CAMPUS_MENU, validateCampus, campusList, parseMenu, menuSlots } = require("../js/campus.js");
const { MEALS, mealById, fitsDiet, ALLERGEN_IDS } = require("../js/foods.js");
const { CRAVE } = require("../js/decide.js");
const { FoodArt } = require("../js/foodart.js");

const diet = (allergies = [], over = {}) => ({ halal: true, vegetarian: false, noBeef: false, allergies, ...over });
const ctx = over => ({ diet: diet(), slot: "L", today: "2026-12-23", state: validateCampus(null), own: [], paid: {}, never: [], ate: [], cap: 0, ...over });

test("the sample menu only uses real catalogue meals, once each, at believable prices", () => {
  assert.equal(new Set(CAMPUS_MENU.map(x => x.id)).size, CAMPUS_MENU.length);
  CAMPUS_MENU.forEach(x => { assert.ok(mealById(x.id), x.id); assert.ok(x.rm >= 1 && x.rm <= 15 && x.n && x.at, x.id); });
});

test("no allergy or food rule is ever broken, for any meal of the day", () => {
  for (const slot of ["B", "L", "D", "S"]) for (const a of ALLERGEN_IDS) for (const over of [{}, { vegetarian: true }, { noBeef: true }]) {
    const d = diet([a], over), l = campusList(ctx({ slot, diet: d }));
    l.can.concat(l.over, l.gone).forEach(x => { assert.ok(fitsDiet(mealById(x.id), d), `${x.id} with ${a}`); assert.ok(mealById(x.id).slots.includes(slot)); });
  }
});

test("the limit and the money left both count, and nothing is lost between the lists", () => {
  const all = campusList(ctx()), l = campusList(ctx({ cap: 8, left: 5.5 }));
  assert.ok(l.can.length && l.can.every(x => x.rm <= 5.5) && l.over.every(x => x.rm > 5.5));
  assert.equal(l.can.length + l.over.length, all.can.length);
  assert.equal(campusList(ctx({ left: 0 })).can.length, 0);
});

test("a price they paid replaces the sample and goes to the top; sold out lasts one day", () => {
  const l = campusList(ctx({ paid: { panmee: 6 }, state: validateCampus({ paid: { panmee: "2026-12-22" }, gone: { chickenrice: "2026-12-23" } }) }));
  assert.deepEqual([l.can[0].id, l.can[0].rm, l.can[0].sample, l.can[0].checked], ["panmee", 6, false, "2026-12-22"]);
  assert.deepEqual(l.gone.map(x => x.id), ["chickenrice"]);
  assert.ok(campusList(ctx({ today: "2026-12-24", state: validateCampus({ gone: { chickenrice: "2026-12-23" } }) })).can.some(x => x.id === "chickenrice"));
});

test("a dish they added shows only while it's safe under their rules, and today's meal drops down the list", () => {
  const u = { id: "u1", own: true, n: "Mee kari", place: "Mak Cik", rm: 5, base: "noodle", slots: ["L"], ok: ["halal"] };
  assert.ok(campusList(ctx({ own: [u] })).can.some(x => x.id === "u1"));
  assert.ok(!campusList(ctx({ own: [u], diet: diet(["egg"]) })).can.some(x => x.id === "u1"));
  const l = campusList(ctx({ ate: ["chickenrice"] })).can; assert.equal(l[l.length - 1].id, "chickenrice");
});

test("a pasted menu is read line by line, and a line without a price is reported, not guessed", () => {
  const r = parseMenu("Nasi ayam 6.50\n2. Mee goreng - RM7\nRoti canai ....... 1,50\n\n烧肉饭 RM 8.00\nnasi ayam 7\nTeh ais\n12\n<b>x</b> 3");
  assert.deepEqual(r.dishes.map(d => [d.n, d.rm, d.base]), [["Nasi ayam", 6.5, "rice"], ["Mee goreng", 7, "noodle"], ["Roti canai", 1.5, "roti"], ["烧肉饭", 8, "other"], ["<b>x</b>", 3, "other"]]);
  assert.deepEqual(r.bad, ["Teh ais", "12"]);
  assert.deepEqual(parseMenu(null), { dishes: [], bad: [] });
});

test("drinks and kuih from a stall are listed, but never as a meal", () => {
  ["Teh ais", "Milo", "Kuih lapis", "Karipap", "Pisang goreng", "Iced lemon tea"].forEach(n => assert.deepEqual(menuSlots(n), ["S"], n));
  ["Nasi ayam + teh ais", "Mee goreng", "Sup ayam", "Roti canai", "Satay"].forEach(n => assert.deepEqual(menuSlots(n), ["B", "L", "D"], n));
});

test("saved state that was damaged falls back to empty", () => {
  for (const raw of [null, 5, "x", [], { paid: [1], gone: "x" }, { paid: { "<img>": "2026-12-23", ok: "soon" } }]) assert.deepEqual(validateCampus(raw), { paid: {}, gone: {} });
});

test("every meal has a picture, drawn cleanly, and typed names never reach the drawing", () => {
  MEALS.filter(m => m.source !== "none" && m.id !== "skip").concat(Object.keys(CRAVE).map(id => ({ id }))).forEach(m => { const s = FoodArt.plate(m); assert.ok(FoodArt.has(m), `no picture for ${m.id}`); assert.doesNotMatch(s, /undefined|NaN/, m.id); assert.match(s, /aria-hidden="true"/); });
  assert.doesNotMatch(FoodArt.plate({ n: 'Nasi <script>"x' }), /script|"x/);
  assert.doesNotMatch(FoodArt.plate({}) + FoodArt.cover(), /undefined|NaN/);
});
