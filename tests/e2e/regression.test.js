// Regression tests for bugs found in the usability walkthrough (December 2026).
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle } = require("./helpers");
const env = setup(test);

const profile = JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, allergies: [] } });

test("each setup step's heading matches its fields (the budget step was titled 'Where do you eat and cook?')", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390 });
  await page.goto(env.url("app.html#home"));
  const want = { rules: /food rules/i, allergies: /allergies/i, budget: /food week/i };
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector("#setup-form");
    const step = await page.getAttribute("#setup-form", "data-step");
    assert.match(await page.textContent(".setup-main h1"), want[step], step);
    if (step === "budget") assert.ok(await page.locator("#su-budget").isVisible(), "the budget step shows the budget");
    await settle(page);
    await page.click("#setup-form button[type=submit]");
    if (i < 2) await page.waitForFunction(prev => document.getElementById("setup-form")?.dataset.step !== prev, step);
  }
  await page.waitForSelector("#pick-now");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("buttons don't jump on hover, so a mouse resting on an edge can't make them flicker (broke the guided tour's Next)", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 1280, height: 900, storage: { "eft2-profile": profile } });
  await page.goto(env.url("app.html#home"));
  await page.waitForSelector("#pick-now");
  await settle(page);
  const buttons = page.locator("main .btn:visible");
  const n = Math.min(await buttons.count(), 6);
  assert.ok(n > 2, "Home has buttons");
  for (let i = 0; i < n; i++) {
    await buttons.nth(i).hover();
    await page.waitForTimeout(250);
    const t = await buttons.nth(i).evaluate(el => getComputedStyle(el).transform);
    assert.ok(t === "none" || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(t), `button ${i} moves on hover: ${t}`);
  }
  // The walkthrough that first showed the flicker: every Next is clickable straight away
  await page.locator(".home [data-replay-tour]").click();
  for (let i = 1; i <= 4; i++) {
    await page.waitForFunction(n => document.querySelector(".tour-count")?.textContent === `${n} / 4`, i);
    await page.locator("[data-tour-next]").click({ timeout: 3000 });
  }
  await page.waitForFunction(() => !document.querySelector("#app-tour")?.open);
  assert.deepEqual(errors, []);
  await ctx.close();
});
