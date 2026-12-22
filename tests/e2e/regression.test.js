// Regression tests for bugs found in the usability walkthrough (December 2026).
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle } = require("./helpers");
const env = setup(test);

const profile = JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, allergies: [] } });

test("buttons don't jump on hover, so a mouse resting on an edge can't make them flicker (broke the guided tour's Next)", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 1280, height: 900, storage: { "eft2-profile": profile } });
  await page.goto(env.url("app.html#day"));
  await page.waitForSelector("#decide-now");
  await settle(page);
  const buttons = page.locator("main .btn:visible");
  const n = Math.min(await buttons.count(), 6);
  assert.ok(n > 2, "My day has buttons");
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
