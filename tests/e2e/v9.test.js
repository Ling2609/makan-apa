// v9 in the browser: the Round C regressions that need a page (several receipts for one meal, the shop
// before a Next Monday plan, words that never split at 360 px, the print tags, stall dates, the
// over-budget cause, receipt drafts that survive a reload), and Today / My real week / Tools agreeing.
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle, checkScreen } = require("./helpers");

const env = setup(test);
const profile = over => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false }, campusLunch: true, breakfast: true, cooks: 6, rahmah: false, preset: "normal", ...over });
const dayKey = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ddmmyyyy = n => { const [y, m, d] = dayKey(n).split("-"); return `${d}/${m}/${y}`; };
const num = t => Number(String(t).replace(/[^0-9.-]/g, ""));

async function startPlan(page, when = "today") {
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#plan-start");
  await settle(page);
  await page.click("#plan-start");
  await page.waitForSelector("#start-form");
  await page.check(`input[name=start][value=${when}]`);
  await page.click("#start-form button[type=submit]");
  await page.waitForSelector(when === "today" ? ".check-card" : ".page.empty h1");
}
const store = (page, k) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), k);

// ---------- C1 + the screens agreeing ----------
test("C3: at 360, 390 and 768 px no meal name in the plan is split inside a word", async () => {
  for (const width of [360, 390, 768]) {
    for (const kitchen of ["hostel", "shared", "home"]) {
      const { page, ctx, errors } = await env.newPage({ width, storage: { "eft2-profile": profile({ kitchen }) } });
      await page.goto(env.url("app.html#plan"));
      await page.waitForSelector(".pd-row .pg-name");
      await settle(page);
      const split = await page.evaluate(() => {
        const out = [];
        document.querySelectorAll(".plan-days .pg-name").forEach(el => {
          const node = el.firstChild;
          if (!node || node.nodeType !== 3) return;
          const re = /\S+/g; let m;
          while ((m = re.exec(node.data))) {
            const r = document.createRange(); r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length);
            const tops = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top)));
            if (tops.size > 1) out.push(`${m[0]} in “${node.data}”`);
          }
          const cell = el.closest(".pg-cell");
          if (cell.scrollWidth > cell.clientWidth + 1) out.push(`overflow: ${node.data}`);
        });
        return out;
      });
      assert.deepEqual(split, [], `${kitchen} at ${width}px`);
      if (width === 360 && kitchen === "shared") await checkScreen(page, "v9 plan day cards 360");
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  }
});

// ---------- C6: the over-budget banner names the cause ----------
test("C6: a plan pushed over budget by new prices (no swaps) says prices did it", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile({ budget: 80 }) } });
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#plan-start");
  const ids = await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-plan")).plan.flatMap(d => Object.values(d)).filter(Boolean));
  await page.evaluate(list => localStorage.setItem("eft2-prices", JSON.stringify({ meals: Object.fromEntries(list.map(id => [id, 40])), packs: {} })), ids);
  await page.reload();
  await page.waitForSelector("#over-banner");
  const t = await page.textContent("#over-banner");
  assert.match(t, /Prices changed after this plan was made/);
  assert.doesNotMatch(t, /swaps/i);
  assert.deepEqual(errors, []);
  await ctx.close();
});

// ---------- C7: print ----------
test("C7: printed, every tag stays inside its meal cell", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 794, height: 1123, storage: { "eft2-profile": profile({ kitchen: "home" }) } });
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector(".plan-grid .pg-cell", { state: "attached" }); // the grid shows on paper and wide screens
  await page.emulateMedia({ media: "print" });
  await settle(page);
  const bad = await page.evaluate(() => [...document.querySelectorAll(".plan-grid .pg-cell .tag")].filter(t => {
    const c = t.closest(".pg-cell").getBoundingClientRect(), r = t.getBoundingClientRect();
    return r.right > c.right + 0.5 || r.left < c.left - 0.5 || getComputedStyle(t, "::before").content.includes("·");
  }).map(t => t.textContent));
  assert.ok(await page.locator(".plan-grid .tag.plate").count() > 0, "the plan has Healthy Plate tags to check");
  assert.deepEqual(bad, []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

// ---------- C8: stall dates ----------
