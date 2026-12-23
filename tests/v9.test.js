// v9 unit tests: regressions for the Round C review findings, and a property test over the real-week
// money flows (check-in ticks, receipt links, several receipts per meal, deletes, the shop before the
// plan starts, price changes): Today, My real week, the Tools hub and Past weeks must agree.
// npm run test:unit
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const F = require("../js/foods.js");
const St = require("../js/storage.js");
const P = require("../js/planner.js");
const C = require("../js/checkin.js");
const RC = require("../js/receipt.js");

const src = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const profile = over => St.validateProfile({ ...St.defaultProfile(), ...over });
const plan = P.planWeek(profile({})).plan;
const TODAY = new Date();
const START = C.addDays(C.toKey(TODAY), -6); // a plan whose last day is today
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, `${msg}: ${a} vs ${b}`);
const boughtSlots = () => { const out = []; for (let d = 0; d < 7; d++) for (const s of ["B", "L", "D"]) if (plan[d][s] && F.mealById(plan[d][s]).source === "buy") out.push({ d, s }); return out; };
const spend = (id, d, items) => ({ id, date: C.addDays(START, d), store: "", items, total: Math.round(items.reduce((a, it) => a + it.rm, 0) * 100) / 100, source: "typed" });

// ---------- 1 (critical): several receipts for one meal ----------
test("C5: typed lines take 0–2 decimals and 'RM n'; photo text still needs cents; dates are never prices", () => {
  const p = RC.parseReceipt("Teh tarik 2.8\nNasi lemak RM5\nKopi o 3\nRoti canai RM 1.50\n12/10/26", { typed: true });
  assert.deepEqual(p.items.map(i => [i.label, i.rm]), [["Teh Tarik", 2.8], ["Nasi Lemak", 5], ["Kopi O", 3], ["Roti Canai", 1.5]]);
  assert.equal(p.date, "2026-10-12");
  assert.equal(RC.parseTypedAmount("RM5"), 5);
  assert.equal(RC.parseTypedAmount("8.5"), 8.5);
  assert.equal(RC.parseTypedAmount("Total 11,30"), 11.3);
  assert.equal(RC.parseReceipt("Kopi o 3\nTable 12").items.length, 0, "a photo's '3' is not RM 3");
  // typed text gets typed-text advice
  const w = RC.parseReceipt("Teh 2.8\nTotal 9", { typed: true }).warnings.join(" ");
  assert.match(w, /the total you typed says RM 9\.00/);
  assert.match(w, /Check the amounts you typed/);
  assert.doesNotMatch(w, /misread|photo/);
  assert.equal(RC.parseReceipt("Teh 2.8", { typed: true }).warnings.length, 0, "no 'type the total' nag for typed text");
});

// ---------- 6: the over-budget banner names the real cause ----------
test("C6: the over-budget banner blames prices when there were no swaps", () => {
  const a = src("js/app.js");
  assert.doesNotMatch(a, /Your swaps took the plan over; a plan within budget is possible/);
  assert.match(a, /Prices changed after this plan was made \(My prices or stall prices\), and that took it over\./);
  assert.match(a, /\$\{overCause\(p\)\} A plan within budget is possible\./);
});

// ---------- 7: print tags ----------
test("C7: print tags stack inside their cell, no stray separator", () => {
  const css = src("css/print.css");
  assert.doesNotMatch(css, /\.tag \+ \.tag::before/);
  assert.match(css, /\.pg-tags \{ display: flex; flex-direction: column;/);
  assert.match(css, /\.pg-tags \.tag \{ white-space: normal; overflow-wrap: break-word;/);
});

// ---------- 8: stall dates ----------
test("C10: the week only claims what the UNEP report says (≈60% of food waste is at home)", () => {
  const w = src("js/week.js");
  assert.doesNotMatch(w, /most common household food waste/);
  assert.match(w, /About 60% of the food wasted worldwide is wasted at home\./);
});

// ---------- 11: "Ate this" keeps the price it had ----------
test("C13: '7 Up' is a drink, not seven 'Up'; Boost Juice is a drink, Boost e-wallet is a payment", () => {
  const p = RC.parseReceipt("KEDAI\n7 Up 2.50\nBOOST JUICE BLENDS 12.90\n2 Teh Tarik 5.60\nBOOST 21.00\nTOTAL 21.00");
  assert.deepEqual(p.items.map(i => [i.label, i.qty, i.rm]), [["7 Up", 1, 2.5], ["Boost Juice Blends", 1, 12.9], ["Teh Tarik", 2, 5.6]]);
  assert.equal(RC.categorize("Boost Juice Blends").category, "drink");
});

// ---------- 14: crafted class codes ----------
test("C15: a spend dated in the future (or on a day that doesn't exist) is refused", () => {
  const item = [{ label: "Kopi", rm: 2, category: "drink" }];
  assert.equal(RC.validateSpend({ date: C.addDays(C.toKey(new Date()), 3), items: item, total: 2 }), null);
  assert.equal(RC.validateSpend({ date: "2026-02-30", items: item, total: 2 }), null);
  assert.ok(RC.validateSpend({ date: C.toKey(new Date()), items: item, total: 2 }));
});

// ---------- 16: the docs' test counts ----------
test("C16: README and the project report state the real number of tests", () => {
  const unit = ["tests/unit.test.js", "tests/v7.test.js", "tests/v8.test.js", "tests/v9.test.js", "tests/v10.test.js", "tests/makan.test.js", "tests/collection.test.js", "tests/decide.test.js", "tests/cook.test.js", "tests/tahan.test.js", "tests/campus.test.js", "tests/give.test.js"].reduce((a, f) => a + (src(f).match(/^test\(/gm) || []).length, 0);
  const e2eFiles = fs.readdirSync(path.join(__dirname, "e2e")).filter(f => f.endsWith(".test.js"));
  const widths = src("tests/e2e/helpers.js").match(/const WIDTHS = \[([^\]]*)\]/)[1].split(",").length; // responsive.js runs one test per width
  const responsive = (src("tests/e2e/responsive.js").match(/^\s*test\(/gm) || []).length * widths;
  const e2e = e2eFiles.reduce((a, f) => { const t = src(`tests/e2e/${f}`); return a + (/require\("\.\/responsive"\)/.test(t) ? responsive : (t.match(/^test\(/gm) || []).length); }, 0);
  assert.match(src("package.json"), /tests\/v9\.test\.js tests\/v10\.test\.js/);
  for (const doc of ["README.md", "docs/PROJECT_REPORT.md"]) {
    const t = src(doc);
    assert.ok(t.includes(`${unit} unit`), `${doc} says ${unit} unit tests`);
    assert.ok(t.includes(`${e2e} end-to-end`), `${doc} says ${e2e} end-to-end tests`);
    assert.doesNotMatch(t, /82 unit|28 e2e|91 unit|35 end-to-end|118 unit|119 unit|70 end-to-end|108 unit|64 end-to-end|42 end-to-end|55 end-to-end|59 end-to-end/, `${doc} has no stale counts`);
  }
});

// ---------- 17: map links ----------
test("C18: a plan started today buys day 1's breakfast and lunch (nothing at home before the shop)", () => {
  for (const kitchen of ["hostel", "shared", "home"]) {
    const pr = profile({ kitchen });
    const base = P.planWeek(pr).plan;
    for (let wd = 0; wd < 7; wd++) {
      const p = P.orderForFreshness(P.rotatePlan(base, wd), pr, { weekday0: wd, noCookDay0: ["B", "L"] });
      for (const s of ["B", "L"]) if (p[0][s]) assert.equal(F.mealById(p[0][s]).source, "buy", `${kitchen}, weekday ${wd}, ${s}: ${p[0][s]}`);
    }
  }
  // oats every morning: nothing to trade with, so day 1's breakfast is bought
  const pr = profile({ kitchen: "hostel" });
  const oats = P.planWeek(pr).plan.map(d => ({ ...d, B: "oatssoy" }));
  const fixed = P.orderForFreshness(oats, pr, { weekday0: 2, noCookDay0: ["B", "L"] });
  assert.equal(F.mealById(fixed[0].B).source, "buy");
});

test("C18: the printed cook-ahead plan names a date, never 'today'", () => {
  const a = src("js/app.js");
  assert.doesNotMatch(a, /\(today, after the shop\)/);
  assert.match(a, /`\$\{planDayName\(p\.start, 0\)\} \$\{dateLabel\(p\.start\)\}, after the shop`/);
});

