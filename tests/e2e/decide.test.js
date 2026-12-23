// The first screen, end to end: craving → meal → go eat, saying no, going back, and the ways it can run dry.
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle, openSetup } = require("./helpers");
const env = setup(test);
const profile = over => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false, noBeef: false, allergies: [] }, campusLunch: false, breakfast: true, cooks: 6, rahmah: false, preset: "normal", ...over });
const ate = page => page.evaluate(() => JSON.parse(localStorage.getItem("ma-ate") || "[]"));
const tap = async (page, sel) => { await settle(page); await page.click(sel); };

test("two taps decide a meal that matches the craving; OK adds it to My day; Undo takes it off", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#home?s=D"));
  await tap(page, ".decide-tile:has-text('Noodles')");
  await tap(page, ".decide-tile:has-text('soup')");
  await page.waitForSelector("#decide-eat");
  const name = (await page.textContent("#decide-name")).trim();
  const crave = await page.evaluate(n => Object.values(CRAVE).find(c => c.n === n), name);
  assert.deepEqual([crave.base, crave.kind], ["noodle", "a"]);
  assert.match(await page.textContent(".decide-facts"), /about RM \d+\.\d\d, [a-z]+/);
  await tap(page, "#decide-eat");
  await page.waitForSelector(".decide-done");
  if (crave.say !== null) assert.match(await page.textContent(".decide-order"), /boss/); // cup noodles come off a shelf, so there is nobody to say it to
  const log = await ate(page);
  assert.equal(log.length, 1);
  assert.equal(log[0].slot, "D");
  await tap(page, "#decide-undo");
  await page.waitForSelector("#decide-eat");
  assert.deepEqual(await ate(page), []);
  await tap(page, "#decide-eat");
  await page.click("a[href='#day']");
  await page.waitForSelector(".slot-pill.eaten");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("anything lah decides in one tap; two nahs end in a last round of the two already seen", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#home?s=L"));
  await tap(page, "#decide-any");
  const seen = [];
  for (let i = 0; i < 2; i++) { seen.push((await page.textContent("#decide-name")).trim()); await tap(page, "#decide-nah"); }
  await page.waitForSelector("[data-duel]");
  assert.notEqual(seen[0], seen[1]);
  assert.deepEqual(await page.$$eval("[data-duel] span", els => els.map(e => e.textContent.trim())), seen);
  await tap(page, "#decide-coin");
  await page.waitForSelector(".decide-done");
  assert.equal((await ate(page)).length, 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("Back goes one question back, and the browser's Back never logs or loses anything", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#home?s=D"));
  await tap(page, ".decide-tile >> nth=0");
  await page.waitForSelector("h1:has-text('Rice')");
  await tap(page, ".decide-tile >> nth=1");
  await page.waitForSelector("#decide-eat");
  const name = await page.textContent("#decide-name");
  await page.goBack();
  await page.waitForSelector("h1:has-text('Rice')");
  await page.goForward();
  await page.waitForSelector("#decide-eat");
  assert.equal(await page.textContent("#decide-name"), name, "the same question gives the same answer");
  await page.goBack(); await page.goBack();
  await page.waitForSelector("#decide-slot");
  assert.deepEqual(await ate(page), []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("the meal can be changed, and a guessed budget never limits the answer until it's set", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile({ budget: 40 }), "ma-picks": JSON.stringify({ budgetSet: false }),
    "ma-ate": JSON.stringify([]) } });
  await page.goto(env.url("app.html#home?s=D"));
  await page.selectOption("#decide-slot", "B");
  await page.waitForFunction(() => location.hash === "#home?s=B");
  await page.evaluate(() => { const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    localStorage.setItem("ma-ate", JSON.stringify([{ date: k, slot: "L", rm: 39, label: "Big lunch" }])); });
  await page.goto(env.url("app.html#home?s=D"));
  await page.waitForSelector(".decide-ask");
  await openSetup(page);
  await page.click("#settings-form button[type=submit]");
  await page.waitForSelector(".decide-none");
  assert.match(await page.textContent(".decide-none"), /RM 1\.00 left this week/);
  await page.click(".decide-actions a[href='#cook']");
  await page.waitForSelector("#cook-form");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("changing what you can't eat while a meal is on screen drops it if it no longer fits", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#home?s=D&b=noodle&k=b"));
  await page.waitForSelector("#decide-eat");
  await openSetup(page);
  await page.locator("#settings-form input.allergy[value=egg]").check({ force: true });
  await page.click("#settings-form button[type=submit]");
  await page.waitForFunction(() => !document.getElementById("sheet").open);
  const hits = await page.evaluate(() => { const n = document.getElementById("decide-name").textContent.trim(), id = Object.keys(CRAVE).find(k => CRAVE[k].n === n); return allergenHits(mealById(id), ["egg"]).length; });
  assert.equal(hits, 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a price limit narrows the answer, stays set, and can be lifted when nothing fits", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile(), "ma-picks": JSON.stringify({ budgetSet: false, paid: Object.fromEntries(["roticanai"].map(id => [id, 5])) }) } });
  await page.goto(env.url("app.html#home?s=D"));
  await page.selectOption("#decide-cap", "6");
  await page.goto(env.url("app.html#home?s=D&b=any"));
  await page.reload();
  await page.waitForSelector("#decide-eat");
  assert.ok(Number((await page.textContent(".decide-facts .num")).replace(/[^\d.]/g, "")) <= 6);
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem("ma-picks")); p.paid = Object.fromEntries(Object.keys(CRAVE).map(id => [id, 20])); localStorage.setItem("ma-picks", JSON.stringify(p)); });
  await page.reload();
  await page.waitForSelector("h1:has-text('under RM 6')");
  await tap(page, "#cap-off");
  await page.waitForSelector("#decide-eat");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("\"can't get this here\" swaps the meal without using a turn, for good, until it's brought back", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#home?s=D&b=any"));
  const first = (await page.textContent("#decide-name")).trim();
  assert.match(await page.getAttribute(".decide-links a", "href"), /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  await tap(page, "#decide-far");
  await page.waitForFunction(f => document.getElementById("decide-name").textContent.trim() !== f, first);
  await tap(page, "#decide-nah"); await tap(page, "#decide-nah");
  await page.waitForSelector("[data-duel]");
  assert.ok(!(await page.$$eval("[data-duel] span", els => els.map(e => e.textContent.trim()))).includes(first));
  await page.goto(env.url("app.html#usuals"));
  await page.click("[data-far-back]");
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("ma-picks")).far), []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a usual meal can be added, picked, logged and repriced; a new allergy puts it on hold", async () => {
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#usuals"));
  await page.fill("#us-name", "Mee <b>rebus</b>"); await page.fill("#us-place", "Block B"); await page.fill("#us-rm", "6.5");
  await page.click("#usual-form button[type=submit]");
  await page.waitForSelector("#us-error .banner");
  await page.check("#us-safe");
  await page.click("#usual-form button[type=submit]");
  await page.waitForSelector(".us-list li");
  assert.equal(await page.locator(".us-list b").count(), 0, "typed text is never markup");
  // Everything else is out of reach, so their own meal is the answer
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem("ma-picks")); p.far = Object.keys(CRAVE); localStorage.setItem("ma-picks", JSON.stringify(p)); });
  await page.goto(env.url("app.html#home?s=D&b=any")); await page.reload();
  await page.waitForSelector("h1:has-text('Mee <b>rebus</b>')");
  await tap(page, "#decide-eat");
  await page.waitForSelector(".decide-done");
  assert.equal((await ate(page))[0].rm, 6.5);
  await tap(page, "#decide-paid");
  await page.fill("#paid-rm", "7.2");
  await page.click("#paid-form button[type=submit]");
  await page.waitForSelector(".decide-lead .num:has-text('7.20')");
  assert.deepEqual((await ate(page)).map(e => e.rm), [7.2]);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("ma-picks")).own[0].rm), 7.2);
  await openSetup(page);
  await page.locator("#settings-form input.allergy[value=egg]").check({ force: true });
  await page.click("#settings-form button[type=submit]");
  await page.goto(env.url("app.html#usuals"));
  await page.waitForSelector(".us-held");
  await page.click("[data-us-ok]");
  await page.waitForFunction(() => !document.querySelector(".us-held"));
  assert.deepEqual(errors, []);
  await ctx.close();
});
