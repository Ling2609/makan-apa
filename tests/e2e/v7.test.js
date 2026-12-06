// v7 in the browser: the Round A regressions that need a page (ticks never lost, over-budget fixes).
const test = require("node:test");
const assert = require("node:assert/strict");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");
const { setup, settle, checkScreen, openMore } = require("./helpers");

const env = setup(test);
const profile = over => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false }, campusLunch: true, breakfast: true, cooks: 6, rahmah: false, preset: "normal", ...over });

async function startPlanToday(page) {
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#plan-start");
  await settle(page);
  await page.click("#plan-start");
  await page.waitForSelector("#start-form");
  await page.click("#start-form button[type=submit]");
  await page.waitForSelector(".check-card");
}

test("H3 + M15: remaking a plan with ticks asks first, then files them under Past weeks; the chosen day resets", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile({}) } });
  await startPlanToday(page);
  await settle(page);
  await page.locator(".seg[data-status=skipped]").first().click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("eft2-checkin")).days["0"]);
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#plan-start");
  await openMore(page);
  await settle(page);
  await page.click("#plan-redo");
  await page.waitForSelector("#confirm-drop");
  assert.match(await page.textContent("#confirm-drop"), /1 check-in tick/);
  await page.click("#confirm-no");
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-checkin")).days["0"]), "Keep my plan keeps the ticks");
  await openMore(page);
  await settle(page);
  await page.click("#plan-redo");
  await page.waitForSelector("#confirm-yes");
  await page.click("#confirm-yes");
  await page.waitForFunction(() => !localStorage.getItem("eft2-checkin"));
  const hist = await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-history")));
  assert.equal(hist.length, 1);
  assert.equal(hist[0].log.days["0"].B.status, "skipped");
  // settings change also archives (and says so before saving)
  await startPlanToday(page);
  await settle(page);
  await page.locator(".seg[data-status=planned]").first().click();
  await page.waitForTimeout(200);
  // M15: a tapped day dot doesn't stick after leaving the tab
  const dots = page.locator(".wd:not([disabled])");
  if (await dots.count() > 1) {
    await settle(page);
    await dots.first().click();
  }
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#plan-start");
  await page.goto(env.url("app.html#today"));
  await page.waitForSelector(".today-head h1");
  assert.match(await page.textContent(".today-head h1"), /^Today/);
  await page.click("#open-settings-bar");
  await page.waitForSelector("#settings-note");
  assert.match(await page.textContent("#settings-note"), /check-in ticks move to Past weeks/);
  await page.locator("#settings-form input[name=st-goal][value=health]").check({ force: true });
  await page.click("#settings-form button[type=submit]");
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("eft2-history") || "[]").length === 2);
  await page.goto(env.url("app.html#today"));
  await page.waitForSelector(".past-weeks");
  await page.click(".past-weeks > summary");
  assert.equal(await page.locator(".past-list li").count(), 2);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("M6 + M7: a swap that breaks the budget shows the fix, focuses it, and survives a reload", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile({ budget: 80 }) } });
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#plan-start");
  assert.equal(await page.locator("#over-banner").count(), 0);
  // swap meals for the priciest option until the plan goes over
  for (let k = 0; k < 8 && !(await page.locator("#over-banner").count()); k++) {
    await settle(page);
    await page.locator("button.pg-cell[data-day]:visible").nth(k).click();
    await page.waitForSelector("#sheet[open] button[data-meal]");
    const items = page.locator("#sheet .swap-item");
    let pick = 0, worst = -1e9;
    for (let j = 0; j < await items.count(); j++) {
      const t = await items.nth(j).locator(".d").first().textContent();
      const v = Number(t.replace(/[^\d.−+-]/g, "").replace("−", "-"));
      if (v > worst) { worst = v; pick = j; }
    }
    await items.nth(pick).locator("button[data-meal]").click();
    await page.waitForFunction(() => !document.getElementById("sheet").open);
  }
  await page.waitForSelector("#over-banner");
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), "over-banner", "focus moves to the warning");
  assert.equal(await page.locator("#fix-remake").count(), 1, "Remake within budget is offered");
  assert.match(await page.textContent("#over-banner"), /swap.* took the plan over\. A plan within budget is possible/, "the swaps did it, and it says so");
  await page.reload();
  await page.waitForSelector("#over-banner");
  assert.equal(await page.locator("#fix-remake").count(), 1, "still offered after a reload");
  await checkScreen(page, "over budget after swap 390");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("M7: an impossible budget names the cheapest week, also after a reload", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile({ kitchen: "hostel", budget: 60 }) } });
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#over-banner");
  await page.reload();
  await page.waitForSelector("#over-banner");
  const text = await page.textContent("#over-banner");
  assert.match(text, /The cheapest plan for 21 meals with this setup costs RM/);
  assert.ok(!/swap/i.test(text));
  assert.equal(await page.locator("#fix-remake").count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

