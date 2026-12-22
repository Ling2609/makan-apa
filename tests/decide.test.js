// The first screen's logic: a craving in, one safe meal out, and not the same one every day.
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../js/foods.js");
const D = require("../js/decide.js");

const profile = over => ({ budget: 120, kitchen: "shared", goal: "money", rahmah: false, diet: { halal: true, vegetarian: false, noBeef: false, allergies: [] }, ...over });
const ctx = over => ({ profile: profile(), slot: "D", never: [], recent: {}, today: [], nahs: [], seed: "2026-12-22-D", ...over });
const ALLERGENS = ["gluten", "peanut", "treenut", "soy", "fish", "crustacean", "mollusc", "egg", "milk", "sesame"];

test("every everyday bought meal has a craving, and every craving names a real meal", () => {
  const everyday = F.MEALS.filter(m => m.source === "buy" && m.id !== "skip" && !m.occasion && !m.slots.includes("X")).map(m => m.id).sort();
  assert.deepEqual(Object.keys(D.CRAVE).sort(), everyday);
  Object.values(D.CRAVE).forEach(c => { assert.ok(D.CRAVE_KINDS[c.base] && ["a", "b"].includes(c.kind)); assert.ok(c.n && c.d); });
});

test("allergies and food rules are never broken, for every combination, question and number of nahs", () => {
  let offers = 0;
  for (let mask = 0; mask < 1024; mask++) {
    const allergies = ALLERGENS.filter((_, i) => mask >> i & 1);
    for (const rules of [{}, { vegetarian: true }, { noBeef: true }, { halal: false }]) {
      const diet = { halal: true, vegetarian: false, noBeef: false, allergies, ...rules };
      for (const slot of ["B", "L", "D", "S"]) for (const [base, kind] of [[null, null], ["rice", "b"], ["noodle", "a"], ["roti", null]]) {
        const seen = [];
        for (let n = 0; n < 3; n++) {
          const m = D.decideNext(ctx({ slot, profile: profile({ diet }) }), base, kind, seen);
          if (!m) break;
          offers++;
          assert.ok(F.fitsDiet(m, diet), `${m.id} with ${JSON.stringify(diet)}`);
          assert.equal(F.allergenHits(m, allergies).length, 0, m.id);
          assert.ok(m.slots.includes(slot));
          assert.ok(!seen.map(D.craveFamily).includes(D.craveFamily(m.id)), "never the same kind of meal twice");
          seen.push(m.id);
        }
      }
    }
  }
  assert.ok(offers > 1000);
});

test("the craving is honoured whenever a safe meal matches it", () => {
  for (const slot of ["B", "L", "D", "S"]) for (const [base] of D.CRAVE_BASES) for (const kind of ["a", "b"]) {
    const c = ctx({ slot });
    if (!D.decideFrom(c).list.some(m => D.CRAVE[m.id].base === base && D.CRAVE[m.id].kind === kind)) continue;
    const got = D.CRAVE[D.decideNext(c, base, kind).id];
    assert.deepEqual([got.base, got.kind], [base, kind], `${slot} ${base} ${kind}`);
  }
});

test("thirty days of \"anything lah\" is a varied month, not economy rice every day", () => {
  for (const slot of ["L", "D"]) {
    const eaten = [];
    for (let day = 0; day < 30; day++) {
      const recent = {};
      eaten.slice(-6).reverse().forEach((id, i) => { if (recent[id] === undefined) recent[id] = i + 1; });
      eaten.push(D.decideNext(ctx({ slot, recent, seed: `day${day}-${slot}`, weekLeft: 120, mealBudget: 6 }), null, null).id);
    }
    const families = eaten.map(D.craveFamily);
    assert.ok(new Set(families).size >= 9, `${slot}: ${new Set(families).size} different meals`);
    assert.ok(families.filter(f => f === "eco").length <= 8, `${slot}: economy rice ${families.filter(f => f === "eco").length} days of 30`);
    families.forEach((f, i) => { if (i) assert.notEqual(f, families[i - 1], `${slot} day ${i}: same as yesterday`); });
  }
});

test("the same question gives the same answer all day, and a meal just turned down stops leading", () => {
  const first = D.decideNext(ctx(), "rice", "b");
  assert.equal(D.decideNext(ctx(), "rice", "b").id, first.id);
  assert.notEqual(D.decideNext(ctx({ nahs: [first.id] }), "rice", "b").id, first.id);
});

test("money only limits the answer once a budget is set", () => {
  assert.equal(D.decideFrom(ctx()).short, false);
  assert.ok(D.decideFrom(ctx({ weekLeft: 5 })).list.every(m => F.mealStats(m).rm <= 5));
  const broke = D.decideFrom(ctx({ weekLeft: 1 }));
  assert.deepEqual([broke.list.length, broke.short], [0, true]);
  assert.equal(D.decideNext(ctx({ weekLeft: 1 }), null, null), null);
});

test("never-again meals stay out, Menu Rahmah only when switched on, shelf food has nothing to order", () => {
  const ids = over => D.decideFrom(ctx(over)).list.map(m => m.id);
  assert.ok(!ids({ never: ["rendang"] }).includes("rendang"));
  assert.ok(!ids({}).includes("rahmah"));
  assert.ok(ids({ profile: profile({ rahmah: true }) }).includes("rahmah"));
  assert.equal(D.craveOrder("onigiri"), null);
  assert.equal(D.craveOrder("nasigorengkg"), "Nasi goreng kampung satu, boss.");
});

// ---------- their own usual meals, price limit, what's sold near them ----------
const usual = over => ({ id: "u1", own: true, n: "Nasi ayam penyet", place: "Block B", rm: 7, base: "rice", slots: ["L", "D"], ok: ["halal"], ...over });

test("a usual meal is picked for its craving and meals of the day, and only under the rules it was checked for", () => {
  const ids = over => D.decideFrom(ctx({ own: [usual()], ...over })).list.map(m => m.id);
  assert.ok(ids({}).includes("u1"));
  assert.ok(!ids({ slot: "B" }).includes("u1"));
  for (const a of ALLERGENS) assert.ok(!ids({ profile: profile({ diet: { halal: true, allergies: [a] } }) }).includes("u1"), `${a} added later holds it back`);
  assert.ok(!ids({ profile: profile({ diet: { halal: true, vegetarian: true, allergies: [] } }) }).includes("u1"));
  assert.ok(D.decideFrom(ctx({ own: [usual({ ok: ["halal", "egg"] })], profile: profile({ diet: { halal: true, allergies: ["egg"] } }) })).list.some(m => m.id === "u1"));
  const lead = { rice: 0, noodle: 0 };
  for (let day = 0; day < 60; day++) for (const base of ["rice", "noodle"]) if (D.decideNext(ctx({ own: [usual()], seed: `d${day}` }), base, "a").id === "u1") lead[base]++;
  assert.ok(lead.rice > 15, `leads ${lead.rice} of 60 rice days`);
  assert.equal(lead.noodle, 0);
});

test("a price limit holds, uses the price they paid, and is told apart from an empty week's budget", () => {
  const price = m => D.cravePrice(m, { chickenrice: 14 });
  const { list } = D.decideFrom(ctx({ cap: 8, paid: { chickenrice: 14 }, own: [usual(), usual({ id: "u2", rm: 9 })] }));
  assert.ok(list.length > 3 && list.every(m => price(m) <= 8));
  assert.ok(!list.some(m => ["chickenrice", "u2"].includes(m.id)) && list.some(m => m.id === "u1"));
  const r = D.decideFrom(ctx({ cap: 1 }));
  assert.deepEqual([r.list.length, r.short, r.capped], [0, false, true]);
});

test("a meal they can't get nearby stays out, with the others of its kind", () => {
  const ids = D.decideFrom(ctx({ far: ["ecorice", "rendang"] })).list.map(m => m.id);
  assert.ok(!ids.some(id => ["eco", "rendang"].includes(D.craveFamily(id))));
});

test("saved usual meals are cleaned before use", () => {
  assert.deepEqual(D.validateUsuals("x"), []);
  assert.deepEqual(D.validateUsuals([null, {}, usual({ id: "<b>" }), usual({ rm: -1 }), usual({ n: "  " }), usual({ slots: ["Z"] }), usual({ ok: 5, base: "??", rm: "7" })]), []);
  const [u] = D.validateUsuals([usual({ n: " x ".padEnd(200, "y"), base: "??", ok: null })]);
  assert.deepEqual([u.n.length, u.base, u.ok.length], [60, "other", 0]);
  assert.equal(D.validateUsuals(Array.from({ length: 99 }, (_, i) => usual({ id: `u${i}` }))).length, D.USUAL_MAX);
});
