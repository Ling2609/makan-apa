// Tahan in the browser: say what's left, get a plan, live a day of it, and see it re-plan. Then running short, payday and allergies.
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle, checkScreen } = require("./helpers");
const env = setup(test);
const profile = over => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false, noBeef: false, allergies: [] }, campusLunch: false, breakfast: true, cooks: 6, rahmah: false, preset: "normal", ...over });
const NOW = new Date("2026-12-22T08:00:00");
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem("ma-tahan")));
const open = async (over = {}) => { const s = await env.newPage(over); await s.page.clock.setFixedTime(over.now || NOW); return s; };
const state = over => JSON.stringify({ start: "2026-12-22", until: "2026-12-28", first: 60, left: 60, stock: {}, log: [], meals: 3, ...over });
const press = async (page, sel) => { await settle(page); await page.click(sel); };

test("RM 23 for 6 days: money, food at home, a plan; eating, spending more and undoing all change it", async () => {
  const { page, ctx, errors } = await open({ storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#campus"));
  await page.click(".decide-mode a[href='#tahan']");
  await page.waitForSelector("#th-form");
  await page.click("#th-form button[type=submit]");
  assert.match(await page.textContent("#th-error"), /Type how much is left/);
  await page.fill("#th-rm", "23");
  await page.click("#th-form button[type=submit]");
  assert.match(await page.textContent("#th-error"), /Choose the day/);
  await page.selectOption("#th-days", "6");
  await page.click("#th-form button[type=submit]");
  await page.waitForSelector("#th-food");
  for (const id of ["rice", "eggs"]) await page.locator(`#th-food input[value=${id}]`).check({ force: true });
  await page.click("[data-id=rice][data-n='1']");
  await checkScreen(page, "tahan food at home");
  await page.click("#th-food button[type=submit]");
  await page.waitForSelector(".th-ok");
  assert.match(await page.textContent("h1"), /RM 23 can last 6 days/);
  assert.equal(await page.locator(".th-meal").count(), 3);
  assert.equal(await page.locator(".th-days li").count(), 5);
  await checkScreen(page, "tahan plan");
  // Breakfast from the cupboard costs nothing and uses it up
  const before = await saved(page);
  assert.equal(before.stock.rice.n, 4);
  await press(page, "[data-ate=B]");
  await page.waitForSelector(".th-eaten");
  let t = await saved(page);
  assert.deepEqual([t.left, t.stock.rice.n], [23, 3]);
  // Lunch out with friends: the money drops and the plan is worked out again
  await press(page, "#th-other");
  await page.waitForSelector("#th-ask");
  assert.equal(await page.inputValue("#th-slot"), "L");
  await checkScreen(page, "tahan something else");
  await page.fill("#th-ask-rm", "12"); await page.fill("#th-name", "<b>Mamak</b>");
  await page.click("#th-ask button[type=submit]");
  await page.waitForFunction(() => /RM 11 /.test(document.querySelector("h1").textContent));
  assert.match(await page.textContent(".th-eaten"), /<b>Mamak<\/b>/, "typed text stays text");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("ma-ate")).length), 2, "My day has both meals");
  await press(page, ".th-eaten li:nth-child(2) [data-undo]");
  await page.waitForFunction(() => /RM 23 /.test(document.querySelector("h1").textContent));
  // The shopping moves money into food
  const buy = await page.textContent(".th-shop strong");
  await press(page, "#th-bought");
  await page.fill("#th-ask-rm", "14.20");
  await page.click("#th-ask button[type=submit]");
  await page.waitForFunction(() => !document.querySelector(".th-shop"));
  t = await saved(page);
  assert.ok(/RM \d/.test(buy)); assert.equal(t.left, 8.8); assert.ok(Object.keys(t.stock).length > 2);
  assert.ok(await page.locator("[data-ate]").count() >= 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("not enough money: it says so first, shows where to get food, and never plans a skipped meal", async () => {
  const { page, ctx, errors } = await open({ width: 360, storage: { "eft2-profile": profile(), "ma-tahan": state({ first: 8, left: 8 }) } });
  await page.goto(env.url("app.html#tahan"));
  await page.waitForSelector(".th-short");
  assert.match(await page.textContent("h1"), /RM 8 covers \d of 6 days/);
  assert.match(await page.textContent(".th-head"), /Dapur Siswa[\s\S]*Menu Rahmah[\s\S]*gurdwara/);
  assert.ok((await page.locator(".th-help a").evaluateAll(a => a.map(x => x.href))).every(h => h.startsWith("https://")));
  await checkScreen(page, "tahan short 360");
  await settle(page); await page.locator("#th-rahmah").check();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("ma-tahan")).rahmah === true);
  await page.evaluate(() => { const t = JSON.parse(localStorage.getItem("ma-tahan")); t.left = 0; localStorage.setItem("ma-tahan", JSON.stringify(t)); });
  await page.reload(); await page.waitForSelector(".th-short");
  assert.match(await page.textContent("h1"), /RM 0 won't cover today/);
  await checkScreen(page, "tahan nothing left 360");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a bought meal asks the real price and uses it next time; meals from Eat out and Cook come off the same money", async () => {
  const { page, ctx, errors } = await open({ storage: { "eft2-profile": profile({ kitchen: "hostel" }), "ma-picks": JSON.stringify({ guideDone: true, stove: true, have: { rice: true, eggs: true } }), "ma-tahan": state({ noShop: "2026-12-22", left: 90, first: 90 }) } });
  await page.goto(env.url("app.html#tahan"));
  await page.waitForSelector("[data-ate=B]");
  await press(page, "[data-ate=B]");
  await page.waitForSelector("#th-ask-rm");
  await page.fill("#th-ask-rm", "2.50");
  await page.click("#th-ask button[type=submit]");
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("ma-tahan")).left === 87.5);
  assert.ok(Object.values(await page.evaluate(() => JSON.parse(localStorage.getItem("ma-picks")).paid)).includes(2.5));
  await page.goto(env.url("app.html#home?s=L&b=any"));
  await page.waitForSelector("#decide-eat"); await press(page, "#decide-eat");
  await page.waitForSelector("#decide-undo");
  const after = await saved(page);
  assert.ok(after.left < 87.5); assert.match(await page.textContent(".decide-note"), /left until your money comes in/);
  await press(page, "#decide-undo");
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("ma-tahan")).left === 87.5);
  await page.evaluate(() => { const t = JSON.parse(localStorage.getItem("ma-tahan")); t.stock = { rice: { n: 2, d: "2026-12-22" }, eggs: { n: 2, d: "2026-12-22" } }; localStorage.setItem("ma-tahan", JSON.stringify(t)); });
  await page.goto(env.url("app.html#cook?go=1")); await page.waitForSelector("#cook-ok"); await press(page, "#cook-ok");
  await page.waitForSelector("#cook-undo");
  const cooked = await saved(page);
  assert.deepEqual([cooked.left, cooked.stock.rice.n], [87.5, 1], "cooking costs no cash and uses the food");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a dinner logged before the plan starts isn't planned again, and rice at home explains the rice to buy", async () => {
  const { page, ctx, errors } = await open({ now: new Date("2026-12-22T16:19:00"), storage: { "eft2-profile": profile() } });
  await page.goto(env.url("app.html#campus"));
  await page.waitForSelector(".cp-first"); await press(page, ".cp-first");
  await page.waitForSelector("#cp-eat"); await press(page, "#cp-eat");
  await page.fill("#cp-rm", "7.50"); await page.click("#cp-paid button[type=submit]");
  await page.waitForSelector(".cp-done");
  await page.goto(env.url("app.html#tahan"));
  await page.fill("#th-rm", "23"); await page.selectOption("#th-days", "6"); await page.click("#th-form button[type=submit]");
  await page.waitForSelector("#th-food");
  await page.locator("#th-food input[value=rice]").check({ force: true }); await page.click("#th-food button[type=submit]");
  await page.waitForSelector(".th-plan");
  assert.equal(await page.locator(".th-meal").count(), 0, "tonight is already eaten");
  assert.match(await page.textContent(".th-eaten"), /Dinner, before this plan/);
  assert.equal((await saved(page)).left, 23, "the RM 23 was counted after dinner");
  assert.match(await page.textContent(".th-shop"), /uses rice in \d+ meals, and yours is enough for 3/i);
  await checkScreen(page, "tahan after dinner");
  // Taking the dinner off puts it back in the plan, without inventing money
  await press(page, "[data-undo]"); await page.waitForSelector(".th-meal[data-slot=D]");
  assert.equal((await saved(page)).left, 23);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("nah swaps today's meal, a reload keeps the plan, and tomorrow still has the meals it promised", async () => {
  const { page, ctx, errors } = await open({ storage: { "eft2-profile": profile(), "ma-tahan": state({ stock: { rice: { n: 6, d: "2026-12-22" }, eggs: { n: 5, d: "2026-12-22" } } }) } });
  await page.goto(env.url("app.html#tahan"));
  const name = () => page.textContent(".th-meal[data-slot=D] h3");
  await page.waitForSelector(".th-meal[data-slot=D]");
  const first = await name();
  await press(page, "[data-nah=D]");
  await page.waitForFunction(f => document.querySelector(".th-meal[data-slot=D] h3").textContent !== f, first);
  const swapped = await name(), tomorrow = await page.locator(".th-days li").first().locator("span").innerText();
  await page.reload(); await page.waitForSelector(".th-meal[data-slot=D]");
  assert.equal(await name(), swapped);
  for (const s of ["B", "L", "D"]) { await press(page, `[data-ate=${s}]`).catch(() => {}); if (await page.locator("#th-ask").count()) await page.click("#th-ask button[type=submit]"); await page.waitForTimeout(100); if (await page.locator(".th-shop").count() && s === "B") { await press(page, "#th-bought"); await page.click("#th-ask button[type=submit]"); await page.waitForTimeout(100); } }
  await page.clock.setFixedTime(new Date("2026-12-23T08:00:00")); await page.reload();
  await page.waitForSelector(".th-meal[data-slot=B]");
  const today = await page.locator(".th-meal h3").allInnerTexts();
  assert.deepEqual(today, tomorrow.split("\n").map(l => l.replace(/\s*RM [\d.]+$/, "")));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("payday: it says so, gives a feedback note with no amounts in it, and starts again", async () => {
  const { page, ctx, errors } = await open({ now: new Date("2026-12-28T09:00:00"), storage: { "eft2-profile": profile(), "ma-tahan": state({ left: 4.5, log: [{ date: "2026-12-23", slot: "L", rm: 7.77, n: "Secret laksa", use: [] }] }) } });
  await page.goto(env.url("app.html#tahan"));
  await page.waitForSelector("h1:has-text('You made it')");
  await checkScreen(page, "tahan payday");
  await press(page, "#th-send");
  const text = await page.inputValue("#th-text");
  assert.match(text, /Used on 1 day, 1 meal logged/); assert.doesNotMatch(text, /7\.77|laksa|RM/i);
  await checkScreen(page, "tahan feedback");
  await page.click("#sheet-close");
  await page.click(".th-done .decide-go");
  await page.waitForSelector("#th-form");
  assert.equal(await page.inputValue("#th-rm"), "");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("too few safe meals is not called a money problem, and broken saved data starts fresh", async () => {
  const all = ["gluten", "peanut", "treenut", "soy", "fish", "crustacean", "mollusc", "egg", "milk", "sesame"];
  const a = await open({ storage: { "eft2-profile": profile({ kitchen: "hostel", diet: { halal: true, vegetarian: false, noBeef: false, allergies: all } }), "ma-tahan": state({ left: 300, first: 300 }) } });
  await a.page.goto(env.url("app.html#tahan")); await a.page.waitForSelector(".th-short");
  assert.doesNotMatch(await a.page.textContent(".th-head"), /You need about/);
  await a.ctx.close();
  const b = await open({ storage: { "eft2-profile": profile(), "ma-tahan": '{"start":"2026-12-22","until":"9999-99-99","left":"<img>"}' } });
  await b.page.goto(env.url("app.html#tahan")); await b.page.waitForSelector("#th-form");
  assert.deepEqual([a.errors, b.errors], [[], []]);
  await b.ctx.close();
});
