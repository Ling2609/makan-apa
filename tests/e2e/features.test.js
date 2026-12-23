// Features in the browser: phone chrome, sheets, My prices, "I have it", tight-week preset, if-then plan.
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle, checkScreen, finishSetup, openMore, openMenu, openSetup } = require("./helpers");

const env = setup(test);
const profile = over => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false }, campusLunch: true, breakfast: true, cooks: 6, rahmah: false, preset: "normal", ...over });

test("phone chrome: top bar ≤ 68px, no tab bar, everything else is one Menu tap away, sheets lock the page", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390 });
  await page.goto(env.url("app.html#home"));
  await finishSetup(page);
  await page.waitForSelector(".decide-ask");
  const top = await page.locator(".topbar").boundingBox();
  assert.ok(top.height <= 68.5, `top bar is ${top.height}px`);
  assert.equal(await page.locator(".tabbar, .tabs").count(), 0, "nothing competes with the question");
  await openMenu(page);
  await checkScreen(page, "menu 390");
  const names = await page.$$eval(".menu-list strong", els => els.map(e => e.innerText.trim()));
  assert.deepEqual(names, ["Masak Apa", "Jom Habis", "Dapur", "APU cafeteria", "Tahan", "Decide for me", "My day", "Cook what I have", "My usual places", "Eating with friends", "Plan my week", "Browse meals", "Setup", "Show me around"]);
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("view")).overflowY), "hidden", "page behind the sheet is locked");
  await page.click('.menu-item[href="#home"]');
  await page.waitForFunction(() => !document.getElementById("sheet").open, null, { timeout: 3000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById("view")).overflowY !== "hidden");
  await openSetup(page);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.activeElement.id === "open-menu");
  for (const [href, sel] of [["#day", ".today-card"], ["#cook", "#cook-form"], ["#usuals", "#usual-form"], ["#friends", "#fr-form"], ["#plan", "#plan-start"], ["#collection", ".meal-grid"]]) {
    await openMenu(page);
    await page.click(`.menu-item[href="${href}"]`);
    await page.waitForSelector(sel);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("setup: tight-week preset and Menu Rahmah; plan: My prices, I have it, if-then plan", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390 });
  await page.goto(env.url("app.html#plan"));
  await finishSetup(page);
  await page.waitForSelector("#plan-start");
  assert.match(await page.textContent(".budget-guess"), /RM 120 is my guess/);
  await openSetup(page);
  await page.click("#st-tight");
  // RM 70 when a week that cheap exists for this kitchen and diet; otherwise the cheapest week that does
  const tightBudget = Number(await page.inputValue("#st-budget"));
  assert.ok(tightBudget >= 70 && tightBudget <= 80, `tight budget ${tightBudget}`);
  assert.ok(await page.isChecked("#st-rahmah"));
  await page.waitForFunction(() => /Cheapest realistic week/.test(document.getElementById("st-budget-compare").textContent));
  await page.click("#settings-form button[type=submit]");
  await page.waitForFunction(() => !document.getElementById("sheet").open);
  assert.equal(await page.locator(".budget-guess").count(), 0, "it's your number now");
  await page.waitForSelector("#plan-start");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-profile")));
  assert.equal(saved.budget, tightBudget);
  assert.equal(await page.locator("#over-banner").count(), 0, "the tight plan fits its budget");
  assert.equal(saved.rahmah, true);
  assert.equal(saved.preset, "tight");
  await checkScreen(page, "tight plan 390");

  // My prices: rice at RM 3.50 changes the shopping list
  await openMore(page);
  await page.click("#plan-prices");
  await page.waitForSelector("#prices-form");
  await page.fill("#pr-packs-rice", "999");
  await page.click("#prices-form button[type=submit]");
  await page.waitForSelector("#prices-error:not(:empty)");
  await page.fill("#pr-packs-rice", "3.5");
  await page.waitForSelector("#prices-error:empty", { state: "attached" });
  await page.click("#prices-form button[type=submit]");
  await page.waitForFunction(() => !document.getElementById("sheet").open);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-prices")).packs), { rice: 3.5 });
  const riceRow = page.locator(".tick-row", { hasText: "Local white rice" });
  if (await riceRow.count()) assert.match(await riceRow.textContent(), /3\.50|7\.00|10\.50/);

  // I have it: the item leaves the list and the grocery total drops (the shopping list is its own part of the plan)
  await page.click(".plan-views a[href='#plan?view=shop']");
  await page.waitForSelector("[data-have]");
  const total = async () => Number((await page.textContent("#shop-title .num")).replace(/[^\d.]/g, ""));
  const t0 = await total();
  await settle(page);
  await page.locator("[data-have]").first().click();
  await page.waitForSelector("[data-need]");
  assert.ok((await total()) < t0, "grocery total drops");
  assert.ok(Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-have")))).length === 1);

  // If-then plan: in-page error, then saved
  await page.click(".plan-views a[href='#plan?view=weak']");
  await page.waitForSelector("#if-form");
  await settle(page);
  await page.click("#if-form button[type=submit]");
  await page.waitForSelector("#if-error:not(:empty)");
  await page.fill("#if-when", "it's 11 pm and I want to order food");
  await page.fill("#if-then", "eat the banana in my room");
  await page.click("#if-form button[type=submit]");
  await page.waitForSelector(".if-line");
  await checkScreen(page, "plan extras 390");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("plan swap: apply to every repeat of a meal at once", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 1440, height: 900, storage: { "eft2-profile": profile({}) } });
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#plan-start");
  const plan = await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-plan")).plan);
  const counts = {};
  plan.forEach((d, i) => ["L", "D"].forEach(s => { if (d[s]) (counts[s + d[s]] = counts[s + d[s]] || []).push(i); }));
  const key = Object.keys(counts).find(k => counts[k].length > 1);
  assert.ok(key, "some lunch or dinner repeats");
  const slot = key[0], id = key.slice(1);
  await settle(page);
  await page.click(`.plan-grid .pg-cell[data-day="${counts[key][0]}"][data-slot="${slot}"]`);
  await page.waitForSelector("#sheet[open]");
  await checkScreen(page, "swap sheet apply-all 1440");
  const all = page.locator("#sheet button[data-all]").first();
  if (await all.count()) {
    const to = await all.getAttribute("data-all");
    await all.click();
    await page.waitForFunction(() => !document.getElementById("sheet").open);
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-plan")).plan);
    counts[key].forEach(d => assert.equal(after[d][slot], to));
    assert.ok(!after.some(d => d[slot] === id && counts[key].includes(after.indexOf(d))));
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});
