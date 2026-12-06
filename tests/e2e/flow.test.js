// The whole loop as a student would do it on a phone: setup → plan (swap, print, calendar) →
// start → daily check-in. Every screen is checked
// for serious/critical axe issues, sideways scrolling, clipped text and 44px targets.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { setup, settle, checkScreen, finishSetup, openMore, snapshotStorage } = require("./helpers");

const env = setup(test);

test("full loop on a phone, with downloads, keyboard and sheets", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390 });

  await page.goto(env.url("index.html"));
  await checkScreen(page, "flow landing");
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#setup-form");
  await checkScreen(page, "flow setup");
  for (const step of ["allergies", "budget"]) { await settle(page); await page.click("#setup-form button[type=submit]"); await page.waitForSelector(`#setup-form[data-step=${step}]`); }

  // Invalid budget is caught in-page, not with a pop-up
  await page.fill("#su-budget", "5");
  await settle(page);
  await page.click("#setup-form button[type=submit]");
  await page.waitForSelector("#setup-error:not(:empty)");
  assert.match(await page.textContent("#setup-error"), /40/);
  await page.fill("#su-budget", "120");
  await page.waitForSelector("#setup-error:empty", { state: "attached" });   // the error clears as soon as you edit
  await settle(page);
  await page.click("#setup-form button[type=submit]");

  // Plan
  await page.waitForSelector("#plan-start");
  await checkScreen(page, "flow plan");
  const totals = await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-plan")));
  assert.ok(totals, "plan saved");

  // Swap a meal through the sheet
  await settle(page);
  await page.locator("button.pg-cell[data-day]:visible").first().click();
  await page.waitForSelector("#sheet[open] button[data-meal]");
  await checkScreen(page, "flow swap sheet");
  const before = await page.evaluate(() => localStorage.getItem("eft2-plan"));
  await page.locator("#sheet button[data-meal]").first().click();
  await page.waitForFunction(() => !document.getElementById("sheet").open);
  assert.notEqual(await page.evaluate(() => localStorage.getItem("eft2-plan")), before, "swap did not change the plan");

  // Shopping list ticks persist
  await page.click(".plan-views a[href='#plan?view=shop']");
  await page.waitForSelector(".tick-row input");
  const tick = page.locator(".tick-row input").first();
  await tick.check();
  await page.reload();
  await page.waitForSelector(".tick-row input");
  assert.ok(await page.locator(".tick-row input").first().isChecked(), "shopping tick was lost on reload");

  // Calendar file
  await openMore(page);
  const [ics] = await Promise.all([page.waitForEvent("download"), page.click("#plan-ics")]);
  const text = fs.readFileSync(await ics.path(), "utf8");
  assert.match(text, /^BEGIN:VCALENDAR\r\n/);
  assert.equal((text.match(/BEGIN:VEVENT/g) || []).length, 8);

  // Print view: no navigation, the grid and shopping list are there
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator(".topbar").isVisible(), false);
  assert.ok(await page.locator(".plan-grid").isVisible());
  assert.ok(await page.locator(".aisle").first().isVisible());
  assert.equal(await page.locator(".btn:visible").count(), 0, "no buttons on paper");
  assert.ok(await page.locator(".tick-box").first().isVisible(), "empty tick boxes to tick by hand");
  await page.emulateMedia({ media: "screen" });

  // Start the plan today and check in
  await settle(page);
  await page.click("#plan-start");
  await page.waitForSelector("#start-form");
  await checkScreen(page, "flow start sheet");
  await page.locator("#start-form button[type=submit]").click();
  await page.waitForSelector(".seg[data-status=planned]");
  await checkScreen(page, "flow today");
  await settle(page);
  await page.locator(".seg[data-status=planned]").first().click();
  await settle(page);
  await page.locator(".seg[data-status=other]").nth(1).click();
  await page.waitForSelector("#other-form");
  await checkScreen(page, "flow other sheet");
  await page.fill("#other-name", "Nasi kandar");
  await page.fill("#other-rm", "11.50");
  await page.locator("#other-form button[type=submit]").click();
  await page.waitForFunction(() => !document.getElementById("sheet").open);
  await settle(page);
  await page.locator(".seg[data-status=skipped]").nth(2).click();
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-checkin")));
  const day = Object.values(log.days)[0];
  assert.equal(day.B.status, "planned");
  assert.equal(day.L.status, "other");
  assert.equal(day.L.rm, 11.5);
  assert.equal(day.D.status, "skipped");
  assert.match(await page.textContent(".today-meals"), /11\.50/);
  const side = await page.textContent(".today-side");
  assert.match(side, /What they really cost/);
  await checkScreen(page, "flow today after");

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("settings: the sheet says what a change resets, and closing it keeps progress (saving with ticks: see v7 H3)", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 1440, height: 900 });
  await page.goto(env.url("app.html#plan"));
  await finishSetup(page);
  await page.waitForSelector("#plan-start");
  await settle(page);
  await page.click("#open-settings");
  await page.waitForSelector("#settings-form");
  await checkScreen(page, "settings sheet");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("sheet").open);
  assert.equal(await page.evaluate(() => document.activeElement.id), "open-settings");
  assert.ok(await page.evaluate(() => localStorage.getItem("eft2-plan")), "closing settings must not reset the plan");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("corrupted or hostile storage falls back to a clean start", async () => {
  const storage = {
    "eft2-profile": '{"budget":"lots","kitchen":"castle","diet":{"halal":"yes"}}',
    "eft2-sim": "{not json",
    "eft2-report": '{"spent":"<img src=x onerror=alert(1)>"}',
    "eft2-plan": '[[1,2,3]]',
    "eft2-checkin": '{"days":{"0":{"B":{"status":"hacked"}}}}',
    theme: "neon"
  };
  const { page, ctx, errors } = await env.newPage({ width: 390, storage });
  for (const route of ["home", "pick", "plan", "today"]) {
    await page.goto(env.url("app.html#" + route));
    await page.waitForSelector("main#view > *");
    assert.equal(await page.locator("img[src=x]").count(), 0);
  }
  await page.goto(env.url("app.html#home"));
  await page.waitForSelector("#setup-form, #pick-now");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("hostel kitchen: the plan never asks you to cook", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 768, height: 1024 });
  await page.goto(env.url("app.html#plan"));
  await finishSetup(page, { kitchen: "hostel" });
  await page.waitForSelector("#plan-start");
  const plan = await page.evaluate(() => JSON.parse(localStorage.getItem("eft2-plan")));
  const ids = JSON.stringify(plan);
  const cooked = await page.evaluate(s => MEALS.filter(m => m.source === "cook" && s.includes(`"${m.id}"`)).map(m => m.id), ids);
  assert.deepEqual(cooked, []);
  await checkScreen(page, "hostel plan 768");
  assert.deepEqual(errors, []);
  await ctx.close();
});

module.exports = { snapshotStorage };
