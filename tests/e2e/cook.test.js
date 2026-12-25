// "I have ingredients": tick, get a dish with steps, say no, cook it, undo. Kettle-only and allergies too.
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle, checkScreen } = require("./helpers");
const env = setup(test);
const profile = over => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false, noBeef: false, allergies: [] }, campusLunch: false, breakfast: true, cooks: 6, rahmah: false, preset: "normal", ...over });
const ate = page => page.evaluate(() => JSON.parse(localStorage.getItem("ma-ate") || "[]"));
// The button floats over the end of the list, so bring each chip to the middle of the screen first, as a person would
const tick = async (page, ...ids) => {
  await settle(page);
  for (const id of ids) {
    const chip = page.locator(`#cook-form input[value=${id}]`);
    await chip.evaluate(e => e.scrollIntoView({ block: "center", behavior: "instant" }));
    assert.ok(await chip.evaluate(e => { const r = e.getBoundingClientRect(); return e.closest("label").contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), `${id} can be tapped`);
    await chip.check({ force: true });
  }
};

test("ticking what you have gives a dish and its steps; cooking it adds it to the day; Undo takes it off", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#home"));
  await page.click(".decide-mode a[href='#cook']");
  await page.waitForSelector("#cook-form");
  await tick(page, "rice", "eggs", "veg");
  await page.waitForFunction(() => /dishes you can make right now/.test(document.getElementById("cook-hint").textContent));
  await checkScreen(page, "cook ingredients");
  await page.click("#cook-form button[type=submit]");
  await page.waitForSelector("#cook-name");
  await checkScreen(page, "cook dish");
  const first = await page.textContent("#cook-name");
  assert.ok(await page.locator(".cook-steps li").count() >= 2);
  await settle(page); await page.click("#cook-nah");
  await page.waitForFunction(f => document.getElementById("cook-name").textContent !== f, first);
  const second = (await page.textContent("#cook-name")).trim();
  await settle(page); await page.click("#cook-ok");
  await page.waitForSelector("#cook-undo");
  const log = await ate(page);
  assert.deepEqual([log.length, log[0].label], [1, second]);
  assert.ok(await page.locator(".cook-steps li").count() >= 2, "the steps stay on screen while cooking");
  await settle(page); await page.click("#cook-undo");
  await page.waitForSelector("#cook-ok");
  assert.deepEqual(await ate(page), []);
  await page.goBack();
  await page.waitForSelector("#cook-form");
  assert.equal(await page.locator("#cook-form input:checked").count(), 3, "ticks are remembered");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("not enough to cook says what one more thing would make; a kettle changes the dishes; allergens can't be ticked", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 360, storage: { "eft2-profile": profile({ kitchen: "hostel", diet: { halal: true, vegetarian: false, noBeef: false, allergies: ["egg", "peanut"] } }) } });
  await page.goto(env.url("app.html#cook"));
  assert.equal(await page.inputValue("#cook-stove"), "0", "a hostel room starts on kettle only");
  assert.equal(await page.locator("#cook-form input[value=eggs], #cook-form input[value=peanuts], #cook-form input[value=bread]").count(), 0);
  await tick(page, "greens");
  assert.match(await page.textContent("#cook-hint"), /Nothing yet\. Add/);
  await page.click("#cook-form button[type=submit]");
  await page.waitForSelector("h1:has-text('One thing short')");
  await checkScreen(page, "one thing short");
  await page.click(".decide-actions a[href='#cook']");
  await tick(page, "rice", "chicken");
  await page.selectOption("#cook-stove", "1");
  await page.waitForFunction(() => /you can make right now/.test(document.getElementById("cook-hint").textContent));
  await page.click("#cook-form button[type=submit]");
  await page.waitForSelector("#cook-name");
  assert.doesNotMatch(await page.textContent(".cook-steps"), /egg|peanut/i);
  assert.deepEqual(errors, []);
  await ctx.close();
});
