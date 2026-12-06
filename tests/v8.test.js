// v8 unit tests: regressions for the Round B review findings (spend ids, receipt ↔ check-in links,
// groceries from receipts, stall link validation, class summary sentinels, parser words). npm run test:unit
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const F = require("../js/foods.js");
const St = require("../js/storage.js");
const P = require("../js/planner.js");
const C = require("../js/checkin.js");
const RC = require("../js/receipt.js");

const profile = over => St.validateProfile({ ...St.defaultProfile(), ...over });
const plan = P.planWeek(profile({})).plan;
const START = "2026-10-18";
const TODAY = new Date(2026, 9, 24);
const boughtSlot = () => { for (let d = 0; d < 7; d++) for (const s of ["B", "L", "D"]) if (plan[d][s] && F.mealById(plan[d][s]).source === "buy") return { d, s }; return null; };

// ---------- 1 (critical): two identical spends are two spends ----------
test("B9: a total far from the lines asks first; tax and service charge within reason don't", () => {
  assert.equal(RC.totalMismatch(11.3, 11.3), false);
  assert.equal(RC.totalMismatch(17.65, 16.7), false, "SST and rounding");
  assert.equal(RC.totalMismatch(18.5, 16), false, "10% service + 6% SST");
  assert.equal(RC.totalMismatch(25.5, 16.7), true, "far more than tax adds");
  assert.equal(RC.totalMismatch(10, 12), true, "lines more than the total");
  assert.equal(RC.totalMismatch(2.4, 2), false, "under 50 sen is rounding");
  const r = RC.parseReceipt("NASI LEMAK 8.50\nTOTAL 8.50\nJUMLAH DIBAYAR 10.00\nAMOUNT PAID 10.00\nBAKI 1.50");
  assert.equal(r.total, 8.5, "what was paid is not the total");
  assert.equal(r.items.length, 1);
  assert.ok(r.check.ok);
});

// ---------- 16: day label, fees, discounts, NETT ----------
test("B8: the first visit never reloads; only an update replacing an old version does", () => {
  const src = fs.readFileSync(path.join(__dirname, "../js/main.js"), "utf8");
  assert.match(src, /let hadController = !!navigator\.serviceWorker\.controller/);
  assert.match(src, /if \(!hadController\) \{ hadController = true; return; \}/);
  assert.match(fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8"), /const CACHE = "makan-v\d+"/);
});

test("B2 + B10: money inputs fit RM 1,234.56; meters are blocks even inside inline wrappers", () => {
  const css = fs.readFileSync(path.join(__dirname, "../css/base.css"), "utf8");
  assert.match(css, /\.money-input input \{[^}]*width: 8ch/);
  assert.match(css, /\.meter \{ display: block;/);
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, "../css/app.css"), "utf8"), /money-input input \{ width: [1-7]ch/);
});

