// v7 unit tests: regressions for the Round A review findings, and the three new tools
// (receipt parser, class codes, stall notes) plus My real week. Run with: npm run test:unit
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const F = require("../js/foods.js");
const St = require("../js/storage.js");
const W = require("../js/week.js");
const P = require("../js/planner.js");
const C = require("../js/checkin.js");
const RC = require("../js/receipt.js");
const FIX = require("./fixtures/receipts.js");

const profile = over => St.validateProfile({ ...St.defaultProfile(), ...over });
const PROFILES = [];
for (const kitchen of ["hostel", "shared", "home"]) for (const vegetarian of [false, true])
  for (const goal of ["money", "health", "planet"]) PROFILES.push(profile({ kitchen, goal, diet: { halal: true, vegetarian } }));

// ================= Round A regressions =================
test("H4: the tight-week preset never offers a plan it can't keep", () => {
  for (const p of PROFILES) {
    const tw = P.tightWeek(p, St.TIGHT_WEEK);
    assert.ok(tw.result.feasible, `${p.kitchen}/${p.diet.vegetarian}: tight plan is within its budget`);
    assert.ok(tw.result.totals.outlay <= tw.profile.budget + 1e-9);
    assert.ok(tw.profile.budget >= St.TIGHT_WEEK.budget);
    if (tw.raised) assert.equal(tw.profile.budget, Math.ceil(tw.minOutlay));
    else assert.equal(tw.profile.budget, 70);
  }
  const hostelVeg = P.tightWeek(profile({ kitchen: "hostel", diet: { halal: true, vegetarian: true } }), St.TIGHT_WEEK);
  assert.equal(hostelVeg.raised, true, "a hostel vegetarian week can't be done for RM 70");
});

test("M9: cook-ahead sessions never fall before the shop; the grocery reminder comes first", () => {
  const plan = P.planWeek(profile({ cooks: 10 })).plan;
  P.prepSessions(plan, 0).forEach(x => assert.ok(x.cookOn >= 0, "start-today plan: no session yesterday"));
  P.prepSessions(plan).forEach(x => { assert.ok(x.cookOn >= -1); x.days.forEach(d => assert.ok(d - x.cookOn <= x.keeps)); });
  // started today on a Thursday: nothing cooked for breakfast or lunch on day 1 (before the shop)
  for (let wd = 0; wd < 7; wd++) {
    const p = profile({ cooks: 10 });
    const rot = P.orderForFreshness(P.rotatePlan(P.planWeek(p).plan, wd), p, { weekday0: wd, noCookDay0: ["B", "L"] });
    ["B", "L"].forEach(s => { const m = rot[0][s] && F.mealById(rot[0][s]); assert.ok(!m || m.source !== "cook", `weekday ${wd} ${s}`); });
  }
  const ics = C.buildIcs(plan, "2026-10-26", "", new Date("2026-10-24T02:00:00Z"));
  assert.match(ics, /DTSTART:20261025T100000/, "Monday start: shop on Sunday morning");
  const today = C.buildIcs(plan, "2026-10-24", "", new Date("2026-10-24T02:00:00Z"), { shopDay: 0, shopHour: 17 });
  assert.match(today, /DTSTART:20261024T170000/);
});

test("M10: no one-day meals as campus lunchboxes; fresh food moves to the start of the week", () => {
  for (const p of PROFILES) for (const budget of [70, 120, 250]) {
    const r = P.planWeek({ ...p, budget });
    r.plan.forEach((day, d) => {
      const m = day.L && F.mealById(day.L);
      if (m && d < 5 && p.campusLunch && m.source === "cook") assert.ok(m.prep.keeps >= 2, `${m.id} as a weekday lunchbox`);
    });
    const reordered = P.orderForFreshness(r.plan, p);
    assert.ok(P.freshnessWait(reordered) <= P.freshnessWait(r.plan) + 1e-9);
    assert.equal(P.evaluate(reordered).outlay, P.evaluate(r.plan).outlay, "reordering never changes the cost");
  }
});

test("M11: the default plan is one worth keeping: fruit and veg most days, budget used sensibly", () => {
  const r = P.planWeek(profile({}));
  assert.ok(r.totals.fvDaysMet >= 5, `fruit & veg days: ${r.totals.fvDaysMet}`);
  assert.ok(r.totals.outlay >= 0.6 * 120 && r.totals.outlay <= 120);
  const ids = r.plan.flatMap(d => Object.values(d));
  assert.ok(ids.filter(id => id === "storenoodles").length === 0 || !ids.some(id => F.mealById(id) && F.mealById(id).source !== "buy" && /noodles/.test(id)), "no cup noodles bought next to noodles at home");
});

test("M12: vegetarian recipes contain no shrimp paste or chicken stock", () => {
  F.MEALS.filter(m => F.fitsDiet(m, { halal: true, vegetarian: true }) && m.steps).forEach(m => {
    const text = (m.name + " " + m.steps.join(" ")).toLowerCase();
    assert.ok(!/belacan(?! is)/.test(text.replace(/\(belacan is shrimp paste[^)]*\)/, "")), `${m.id} uses belacan`);
    assert.ok(!/chicken stock|stock cube(?!.*vegetable)/.test(text.replace("vegetable stock cube", "")), `${m.id} uses chicken stock`);
  });
});

test("M13 + L24: Menu Rahmah and nasi lemak notes say only what their sources say", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "js", "week.js"), "utf8");
  const rahmah = src.match(/text: "(Menu Rahmah[^"]*)", src: "(\w+)"/);
  assert.equal(rahmah[2], "RAHMAHCAMPUS");
  assert.ok(!/campus cafés\.?"/.test(rahmah[1]) || /UTM/.test(rahmah[1]), "campus claim names its source's example");
  assert.ok(F.SOURCES.RAHMAHCAMPUS.url.startsWith("https://"));
  assert.ok(!/almost double/.test(src));
  assert.match(src, /up 81% on 2011/);
});

test("M14: skipped home meals carry their rice, oats and dhal into next week", () => {
  const p = profile({ cooks: 8 });
  const plan = P.planWeek(p).plan;
  const ev = P.evaluate(plan);
  const base = P.carryOver(ev);
  let log = C.validateLog(null);
  plan.forEach((day, d) => ["L", "D"].forEach(s => { const m = F.mealById(day[s]); if (m.source === "cook") log = C.record(log, d, s, { status: "skipped" }); }));
  const withLog = P.carryOver(ev, plan, log);
  assert.ok(Object.keys(withLog).some(k => (withLog[k] || 0) > (base[k] || 0)), "skipped meals leave food behind");
  Object.keys(withLog).forEach(k => assert.ok(P.KEEPS.includes(k)));
  const ate = P.carryOver(ev, plan, C.validateLog(null));
  assert.deepEqual(ate, base, "no log, no change");
});

test("L18: Healthy Plate needs vegetables; bread and peanut butter is no-cook, not toast", () => {
  const b = F.mealById("breadpeanut");
  assert.equal(F.healthyPlate(b), false);
  assert.ok(!/toast/i.test(b.name));
  assert.equal(F.healthyPlate(F.mealById("ecoricetofu")), true);
});

test("L20: no empty grocery reminder when everything is already at home", () => {
  const plan = P.planWeek(profile({})).plan;
  const need = {};
  P.evaluate(plan).shopping.forEach(i => { need[i.id] = i.needG; });
  const ics = C.buildIcs(plan, "2026-10-26", "", new Date("2026-10-24T02:00:00Z"), { have: need });
  assert.ok(!/Grocery shop/.test(ics));
});

test("check-in: a real grocery receipt replaces the estimate; receipt-linked meals are marked", () => {
  const plan = P.planWeek(profile({})).plan;
  const log = C.validateLog({ groceries: true, groceryRm: 41.3, days: { 0: { L: { status: "other", rm: 7, label: "Nasi kandar", src: "receipt" } } } });
  assert.equal(log.groceryRm, 41.3);
  assert.equal(log.days["0"].L.src, "receipt");
  const sm = C.summary(plan, log, 0);
  assert.equal(sm.groceries, 41.3);
  assert.equal(C.validateLog({ groceries: false, groceryRm: 41.3 }).groceryRm, undefined);
  assert.equal(C.validateLog({ groceries: true, groceryRm: -5 }).groceryRm, undefined);
});

test("past weeks: only well-formed history is kept, newest first, capped", () => {
  const h = St.validateHistory([{ start: "2026-10-12", plan: Array(7).fill({}), log: { days: {} }, reason: "remade" }, { start: "bad" }, null, "x"]);
  assert.equal(h.length, 1);
  assert.equal(St.validateHistory(Array(30).fill({ start: "2026-10-12", plan: Array(7).fill({}), log: {} })).length, St.HISTORY_MAX);
  assert.deepEqual(St.validateHistory("nope"), []);
});

// ================= A: receipt parser =================
test("receipt: amounts survive common OCR slips", () => {
  const cases = { "8.50": 8.5, "RM8.5O": 8.5, "RM 12,90": 12.9, "S.50": 5.5, "l2.00": 12, "8. 50": 8.5, "-0.05": -0.05, "0.03-": -0.03, "13.00 Z": 13, "16.90 SR": 16.9, "1,234.50": 1234.5 };
  Object.entries(cases).forEach(([t, v]) => assert.equal(RC.parseAmount("ITEM " + t), v, t));
  ["NASI LEMAK", "Tel: 03-7877 1234", "TABLE 5", "", "5000.00"].forEach(t => assert.equal(RC.parseAmount(t), null, t));
});

test("receipt: kopitiam with SST and cash rounding adds up to the printed total", () => {
  const r = RC.parseReceipt(FIX.kopitiam);
  assert.equal(r.store, "Kedai Kopi Sri Maju");
  assert.equal(r.date, "2026-10-14");
  assert.deepEqual(r.items.map(i => [i.label, i.qty, i.rm]), [["Nasi Lemak Ayam", 1, 8.5], ["Kopi O Ais", 2, 4.4], ["Roti Bakar Kaya", 1, 3.8]]);
  assert.equal(r.tax, 1); assert.equal(r.rounding, -0.05); assert.equal(r.total, 17.65);
  assert.equal(r.check.ok, true);
  const lines = RC.confirmLines(r);
  assert.equal(lines[0].mealId, "nasilemak");
  assert.equal(lines[1].category, "drink");
});

test("receipt: a noisy mamak receipt (0 for O, O for 0, S for 5) still parses and balances", () => {
  const r = RC.parseReceipt(FIX.noisyMamak);
  assert.equal(r.total, 23.3);
  assert.equal(r.items.length, 4);
  assert.deepEqual(r.items.map(i => i.rm), [3.2, 2.8, 8.5, 7.5]);
  assert.equal(r.items[0].qty, 2);
  assert.equal(r.check.ok, true);
  assert.deepEqual(RC.confirmLines(r).map(l => l.mealId), ["roticanai", "tehtarik", "meegoreng", "maggigoreng"]);
  assert.ok(!r.items.some(i => /tunai|baki|total/i.test(i.label)), "payment and total lines are not items");
});

test("receipt: supermarket lines are groceries matched to packs; discounts count; card lines don't", () => {
  const r = RC.parseReceipt(FIX.supermarket);
  assert.equal(r.total, 50.2);
  assert.equal(r.tax, null, "'Total incl. SST' is the total, not a tax line");
  assert.equal(r.check.ok, true);
  const lines = RC.confirmLines(r);
  assert.ok(lines.every(l => l.category === "groceries"));
  assert.deepEqual(lines.slice(0, 7).map(l => l.packId), ["rice", "eggs", "veg", "greens", "tofu", "banana", "bread"]);
  assert.ok(lines.some(l => l.rm < 0), "discount line kept as negative");
  assert.ok(!lines.some(l => /visa|\*{4}/i.test(l.label)));
});

test("receipt: delivery fees, campus Menu Rahmah, 7-Eleven, wrapped item names", () => {
  const d = RC.confirmLines(RC.parseReceipt(FIX.delivery));
  assert.equal(d.filter(l => l.category === "fees").length, 3);
  assert.equal(d[0].mealId, "chickenrice");
  const c = RC.confirmLines(RC.parseReceipt(FIX.campus));
  assert.equal(c[0].mealId, "rahmah");
  const e = RC.parseReceipt(FIX.sevenEleven);
  assert.equal(e.items[0].qty, 2);
  assert.equal(RC.confirmLines(e)[0].mealId, "storenoodles", "7-Eleven food is not groceries");
  const w = RC.parseReceipt(FIX.priceNextLine);
  assert.match(w.items[0].label, /Nasi Campur.*Ikan Goreng/);
  assert.equal(RC.confirmLines(w)[0].mealId, "ecorice");
  assert.equal(w.check.ok, true);
});

test("receipt: garbage and mismatched totals produce warnings, never silent trust", () => {
  const g = RC.parseReceipt(FIX.garbage);
  assert.equal(g.items.length, 0);
  assert.ok(g.warnings.length >= 2);
  const m = RC.parseReceipt("NASI LEMAK 8.50\nTEH TARIK 2.80\nTOTAL 15.30");
  assert.equal(m.check.ok, false);
  assert.match(m.warnings[0], /add up to RM 11.30 but the receipt total says RM 15.30/);
  assert.equal(RC.parseReceipt("").items.length, 0);
  assert.doesNotThrow(() => RC.parseReceipt("x".repeat(100000)));
});

test("receipt: prices learned from a receipt compare like with like", () => {
  assert.equal(RC.priceFromLine("roticanai", 3.2, 2), 3.2, "two roti = the ×2 set");
  assert.equal(RC.priceFromLine("roticanai", 1.6, 1), 3.2);
  assert.equal(RC.priceFromLine("nasilemak", 8.5, 1), 8.5);
  assert.equal(RC.priceFromLine("kayatoast", 3.8, 1), null, "a set isn't comparable with one item");
  assert.equal(RC.priceFromLine("nasilemak", 0, 1), null);
});

test("receipt: saved spends are validated (bad dates, amounts and junk dropped)", () => {
  const ok = RC.validateSpend({ date: "2026-10-20", store: "<b>x</b>", items: [{ label: "Nasi lemak", rm: 4, category: "meal", mealId: "nasilemak" }, { label: "", rm: 3 }, { label: "Bad", rm: "x" }], total: 4 });
  assert.equal(ok.items.length, 1);
  assert.equal(ok.items[0].mealId, "nasilemak");
  assert.equal(RC.validateSpend({ date: "20/10/2026", items: [{ label: "a", rm: 1 }] }), null);
  assert.equal(RC.validateSpend({ date: "2026-10-20", items: [] }), null);
  assert.equal(RC.validateSpend({ date: "2026-10-20", items: [{ label: "a", rm: 1, category: "hack", mealId: "nope" }] }).items[0].category, "other");
  assert.deepEqual(RC.validateSpendLog("x"), []);
});

// ================= My real week =================
test("browser scripts share one global scope: no top-level name is declared twice", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "app.html"), "utf8");
  const files = [...html.matchAll(/<script src="js\/([\w-]+)\.js"><\/script>/g)].map(m => m[1]);
  assert.ok(files.length > 5);
  const seen = {};
  files.forEach(f => {
    const src = fs.readFileSync(path.join(__dirname, "..", "js", f + ".js"), "utf8");
    [...src.matchAll(/^(?:const|let|var|function|class) ([A-Za-z_$][\w$]*)/gm)].forEach(m => {
      assert.ok(!seen[m[1]], `${m[1]} is declared in both ${seen[m[1]]}.js and ${f}.js`);
      seen[m[1]] = f;
    });
  });
});

