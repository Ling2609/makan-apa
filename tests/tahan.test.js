// "RM 23, 6 days": the plan never spends more than there is, never skips a meal, never breaks a food rule,
// and says plainly when the money can't cover the days.
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../js/foods.js");
const M = require("../js/makan.js");
const { addDays } = require("../js/checkin.js");
const T = require("../js/tahan.js");

const DAY = "2026-12-22";
const state = (left, days, stock = {}, over = {}) => T.validateTahan({ start: DAY, until: addDays(DAY, days), first: left, left, stock: Object.fromEntries(Object.entries(stock).map(([id, n]) => [id, { n, d: DAY }])), log: [], ...over });
const ctx = (over = {}, diet = {}) => ({ today: DAY, hour: 7, profile: { breakfast: true, rahmah: false, diet: { halal: true, vegetarian: false, noBeef: false, allergies: [], ...diet } }, stove: true, own: [], paid: {}, never: [], far: [], ...over });
const slotsOf = p => p.meals.map(m => `${m.day}${m.slot}`);

test("RM 23 for 6 days: every meal is planned, inside the money, and only from food there is", () => {
  const t = state(23, 6, { rice: 5, eggs: 3 }), p = T.tahanPlan(t, ctx());
  assert.ok(p.enough);
  assert.equal(p.meals.length, 18, "three meals a day for six days, none skipped");
  assert.equal(new Set(slotsOf(p)).size, 18);
  assert.ok(p.cost <= 23 && p.shopRm <= p.cost);
  assert.equal(p.perDay, 3.83);
  const have = { rice: 5, eggs: 3 };
  p.shop.forEach((id, i) => { have[id] = (have[id] || 0) + T.packMeals(id) * p.packs[i]; });
  p.meals.filter(m => m.kind === "home").forEach(m => m.use.forEach(id => { have[id]--; assert.ok(have[id] >= 0, `more ${id} than there is`); }));
  assert.ok(p.meals[0].kind === "home" && !p.meals[0].needs.some(id => !t.stock[id]), "the next meal doesn't wait for a shopping trip when there's food at home");
});

test("when it can't last, it says how many days it covers and how much is missing, and plans only those", () => {
  const p = T.tahanPlan(state(8, 5), ctx());
  assert.equal(p.enough, false);
  assert.ok(p.covers >= 1 && p.covers < 5);
  assert.equal(p.meals.length, p.covers * 3, "covered days still have every meal");
  assert.ok(T.tahanPlan(state(8 + p.short, 5), ctx()).enough, "that much more really is enough");
  const none = T.tahanPlan(state(0, 3), ctx());
  assert.deepEqual([none.covers, none.meals.length, none.shop.length], [0, 0, 0]);
  assert.ok(none.short > 0);
  assert.ok(T.tahanPlan(state(0, 2, { rice: 9, eggs: 6, greens: 2 }), ctx()).enough, "no money but a full cupboard is fine");
});

test("a kettle, no shopping, and allergies change the plan and are never broken", () => {
  const kettle = T.tahanPlan(state(60, 6), ctx({ stove: false }));
  assert.ok(kettle.meals.filter(m => m.kind === "home").every(m => m.dish.heat === "kettle"));
  const late = T.tahanPlan(state(40, 5, { rice: 2, eggs: 2 }), ctx({ shop: false }));
  assert.ok(late.enough && late.shop.length, "can't shop today: the shopping moves to tomorrow");
  late.meals.filter(m => m.day === 0 && m.kind === "home").forEach(m => assert.ok(m.use.every(id => ["rice", "eggs"].includes(id))));
  F.ALLERGEN_IDS.concat("vegetarian", "noBeef").forEach(rule => {
    const c = ctx({}, { vegetarian: rule === "vegetarian", noBeef: rule === "noBeef", allergies: F.ALLERGEN_IDS.includes(rule) ? [rule] : [] });
    [true, false].forEach(stove => T.tahanPlan(state(70, 6, { rice: 3, eggs: 3, bread: 3, chicken: 2, beef: 1 }), { ...c, stove }).meals.forEach(m => {
      if (m.kind === "buy") assert.ok(F.fitsDiet(F.mealById(m.id), c.profile.diet), `${m.id} with ${rule}`);
      else { assert.ok(!m.dish.contains.includes(rule) && !m.dish.may.includes(rule), `${m.id} with ${rule}`); if (rule === "vegetarian") assert.ok(!m.use.some(id => ["chicken", "beef", "fish", "tuna", "sardines"].includes(id))); }
    }));
  });
  // Not a money problem: too few safe meals known. It must not say "you need RM x more"
  const all = T.tahanPlan(state(300, 14), ctx({ stove: false }, { allergies: F.ALLERGEN_IDS.slice() }));
  assert.equal(all.enough, false); assert.equal(all.short, null);
});

test("oats are breakfast only, and no day is just rice and vegetables", () => {
  [[23, 6], [30, 7], [45, 7], [18, 4]].forEach(([rm, days]) => T.tahanPlan(state(rm, days), ctx()).meals.forEach((m, _, all) => {
    if (m.slot !== "B") assert.notEqual(m.key, "h:oats");
    const plain = all.filter(x => x.day === m.day && x.slot !== "B" && x.kind === "home" && !x.dish.hearty);
    assert.ok(plain.length <= 1, `day ${m.day}: ${plain.map(x => x.n)}`);
  }));
});

test("following the plan to payday feeds every meal and never runs out, at the prices it warned about", () => {
  const r = M.mkRandom("follow");
  let followed = 0;
  for (let i = 0; i < 40; i++) {
    const days = 2 + Math.floor(r() * 13), stock = Object.fromEntries(["rice", "eggs", "noodles", "bread", "greens", "tuna"].filter(() => r() < 0.4).map(id => [id, 1 + Math.floor(r() * 5)]));
    let t = state(Math.round(days * (3 + r() * 9)), days, stock);
    const stove = r() < 0.7, c = d => ctx({ today: addDays(DAY, d), stove });
    if (!T.tahanPlan(t, c(0)).enough) continue;
    followed++;
    for (let d = 0; d < days; d++) for (const slot of ["B", "L", "D"]) {
      let p = T.tahanPlan(t, c(d)); t = { ...t, menu: p.menu };
      assert.ok(p.enough, `run ${i}: short on day ${d} ${slot} of ${days} with RM ${t.left}`);
      let m = p.meals.find(x => x.day === 0 && x.slot === slot);
      if (m.kind === "home" && m.needs.some(id => !t.stock[id])) { t = T.tahanBought(t, p.shop, p.shopRm, c(d).today, p.packs); p = T.tahanPlan(t, c(d)); m = p.meals.find(x => x.day === 0 && x.slot === slot); }
      if (m.kind === "home" && m.needs.some(id => !t.stock[id])) assert.fail(`run ${i}: still waiting for shopping`);
      t = T.tahanLog(t, { date: c(d).today, slot, rm: m.hi, n: m.n, use: m.use });
      assert.ok(t.left >= -0.001, `run ${i}: RM ${t.left}`);
    }
  }
  assert.ok(followed >= 20, `${followed} runs followed`);
});

test("a wrong price only changes the days after it", () => {
  let t = state(40, 6);
  const c = ctx({ shop: false, paid: { nasilemak: 7 } });
  t = T.tahanLog(t, { date: DAY, slot: "L", rm: 12, n: "Chicken rice" });
  assert.equal(t.left, 28);
  const p = T.tahanPlan(t, { ...c, hour: 12 });
  assert.ok(p.cost <= 28 && !p.meals.some(m => m.day === 0 && m.slot === "L"));
  p.meals.filter(m => m.id === "nasilemak").forEach(m => assert.deepEqual([m.lo, m.hi], [7, 7], "a price they paid is exact"));
  assert.deepEqual(T.buyRange(F.mealById("roticanai"), {}), { lo: 3.5, hi: 4.5, sure: false });
});

test("logging, changing and undoing a meal always gives the money and food back", () => {
  const t0 = state(20, 4, { rice: 2, eggs: 1 });
  const t1 = T.tahanLog(t0, { date: DAY, slot: "L", rm: 0, n: "Egg fried rice", use: ["rice", "eggs"] });
  assert.deepEqual([t1.left, t1.stock.rice.n, t1.stock.eggs], [20, 1, undefined]);
  const t2 = T.tahanLog(t1, { date: DAY, slot: "L", rm: 6, n: "Pan mee" });
  assert.deepEqual([t2.left, t2.stock.rice.n, t2.stock.eggs.n, t2.log.length], [14, 2, 1, 1]);
  assert.equal(t2.was.n, "Egg fried rice");
  const t3 = T.tahanUnlog(t2, DAY, "L");
  assert.deepEqual([t3.left, t3.log.length], [20, 0]);
  const drinks = T.tahanLog(T.tahanLog(t0, { date: DAY, slot: "X", rm: 2, n: "Teh" }), { date: DAY, slot: "X", rm: 3, n: "Kopi" });
  assert.deepEqual([drinks.left, drinks.log.length], [15, 2], "a second drink doesn't replace the first");
});

test("a meal eaten before the plan started isn't planned, costs nothing, and stays free when it's corrected", () => {
  const log = T.tahanBefore([{ date: DAY, slot: "X", rm: 2, n: "Teh", use: [] }, { date: "2020-01-01", slot: "L", rm: 5, n: "Old", use: [] }], [{ slot: "D", n: "Pan mee" }], DAY);
  assert.deepEqual(log, [{ date: DAY, slot: "D", rm: 0, n: "Pan mee", use: [], pre: true }]);
  const t = T.validateTahan({ ...state(23, 6, { rice: 3 }), log });
  const p = T.tahanPlan(t, ctx({ hour: 16 }));
  assert.ok(p.over); assert.ok(p.meals.length && p.meals.every(m => m.day > 0));
  const fixed = T.tahanLog(t, { date: DAY, slot: "D", rm: 9, n: "Nasi campur", use: ["rice"] });
  assert.deepEqual([fixed.left, fixed.stock.rice.n, fixed.log.length], [23, 3, 1]);
  const off = T.tahanUnlog(fixed, DAY, "D");
  assert.equal(off.left, 23);
  assert.equal(T.tahanLog(off, { date: DAY, slot: "D", rm: 9, n: "Nasi campur" }).left, 14, "a meal logged from now on does cost money");
});

test("after “Correct my money”, undoing or changing an earlier meal moves the food but not the money", () => {
  let t = T.tahanLog(state(20, 5, { eggs: 3 }), { date: DAY, slot: "B", rm: 0, n: "Eggs", use: ["eggs"] });
  t = T.validateTahan(T.tahanSettle(T.tahanLog(t, { date: DAY, slot: "L", rm: 6, n: "Nasi ayam" }), 9));
  assert.equal(T.tahanUnlog(t, DAY, "L").left, 9, "RM 9 was typed after that lunch was paid for");
  assert.equal(T.tahanLog(t, { date: DAY, slot: "L", rm: 8, n: "Laksa" }).left, 9);
  assert.equal(T.tahanUnlog(t, DAY, "B").stock.eggs.n, 3);
  assert.equal(T.tahanLog(t, { date: DAY, slot: "D", rm: 5, n: "Mee" }).left, 4, "and what comes after counts as usual");
});

test("too little for a whole day still plans the next meals it reaches", () => {
  const p = T.tahanPlan(state(5, 5), ctx({ hour: 12 }));
  assert.ok(!p.enough && p.few >= 1 && p.few === p.meals.length && p.short > 0, JSON.stringify([p.few, p.covers]));
  assert.ok(p.cost <= 5);
  assert.equal(T.tahanPlan(state(0, 5), ctx()).meals.length, 0);
});

test("without cooking oil and salt, their cost is kept back", () => {
  const with1 = b => T.tahanPlan(state(40, 6, { rice: 6 }, { basics: b }), ctx());
  assert.equal(with1(true).basics, 0); assert.equal(with1(undefined).basics, 0);
  const p = with1(false);
  assert.ok(p.basics >= 3 && p.basics <= 6 && p.cost + p.basics <= 40);
  assert.equal(T.tahanPlan(state(40, 6, {}, { basics: false }), ctx({ stove: false })).basics, 0, "a kettle needs neither");
});

test("the same bought meal isn't planned twice in a day when the money allows another", () => {
  [30, 60, 120].forEach(rm => { const p = T.tahanPlan(state(rm, 4), ctx({ stove: false })), seen = new Set(); p.meals.filter(m => m.kind === "buy").forEach(m => { const k = `${m.day}${m.key}`; assert.ok(!seen.has(k) || rm < 60, `RM ${rm}: ${m.n} twice`); seen.add(k); }); });
});

test("food goes off: greens bought five days ago aren't planned", () => {
  const t = T.validateTahan({ start: DAY, until: addDays(DAY, 8), left: 40, stock: { rice: { n: 6, d: DAY }, greens: { n: 3, d: DAY } }, log: [] });
  const p = T.tahanPlan(t, ctx({ today: addDays(DAY, 5), shop: false }));
  assert.deepEqual(p.old, ["greens"]);
  assert.ok(!p.meals.some(m => m.day === 0 && m.use && m.use.includes("greens")));
  assert.deepEqual(T.tahanPlan(t, ctx({ today: addDays(DAY, 2) })).soon, ["greens"]);
});

test("nah gives something else today, and refuses when nothing else would last", () => {
  const t = state(60, 5, { rice: 5, eggs: 4 }), c = ctx();
  const m = T.tahanPlan(t, c).meals[1], next = T.tahanNah(t, c, m);
  const other = T.tahanPlan(next, c);
  assert.notEqual(other.meals.find(x => x.day === 0 && x.slot === m.slot).key, m.key);
  assert.ok(other.enough); assert.equal(next.swaps, 1);
  const only = state(0, 1, { rice: 3, tofu: 0, beans: 3 }), dhal = T.tahanPlan(only, c).meals[1];
  assert.equal(T.tahanNah(only, c, dhal), null);
});

test("saved data that is broken or hostile is dropped, not trusted", () => {
  [null, 5, [], {}, { start: DAY, until: DAY, left: 5 }, { start: DAY, until: "2027-12-22", left: 5 }, { start: "x", until: DAY, left: 5 }, { start: DAY, until: addDays(DAY, 3), left: "5" }].forEach(raw => assert.equal(T.validateTahan(raw), null));
  const t = T.validateTahan({ start: DAY, until: addDays(DAY, 3), left: 5, stock: { rice: { n: 1e9, d: DAY }, evil: { n: 1, d: DAY }, eggs: { n: 2, d: DAY } }, log: [{ date: DAY, slot: "L", rm: -4, n: "x" }, { date: DAY, slot: "L", rm: 4, n: "ok", use: ["evil", "rice"] }], nah: "no", swaps: -1 });
  assert.deepEqual(Object.keys(t.stock), ["eggs"]);
  assert.deepEqual(t.log, [{ date: DAY, slot: "L", rm: 4, n: "ok", use: ["rice"] }]);
  assert.equal(t.swaps, 0);
  const again = T.validateTahan(JSON.parse(JSON.stringify(t)));
  assert.deepEqual(again, t, "saving and loading changes nothing");
});

test("feedback text says how it was used, without amounts or meals", () => {
  let t = state(20, 4);
  t = T.tahanLog(t, { date: DAY, slot: "L", rm: 6, n: "Secret meal" });
  assert.deepEqual(T.tahanSummary(t, addDays(DAY, 1)), { days: 2, of: 4, used: 1, meals: 1, swaps: 0, held: true, done: false });
});
