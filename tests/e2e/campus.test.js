// The first screen: money in, food at the cafeteria out, then the real price replaces the sample.
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle, checkScreen } = require("./helpers");
const env = setup(test);
const profile = over => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, allergies: [] }, breakfast: true, ...over });
const at = async (page, time = "2026-12-23T12:30:00") => page.clock.setFixedTime(new Date(time));
const open = async (hash = "#campus", over = {}) => { const e = await env.newPage({ width: 390, storage: { "eft2-profile": profile(), "ma-picks": JSON.stringify({ budgetSet: false }), ...over } }); await at(e.page); await e.page.goto(env.url("app.html" + hash)); return e; };

test("a limit narrows the list, and choosing for me gives a dish inside it, then a different one", async () => {
  const { page, ctx, errors } = await open();
  await page.waitForSelector(".cp-list");
  const count = async () => Number((await page.textContent("h1")).match(/\d+/)[0]);
  const all = await count();
  await page.click('[data-cap="6"]');
  assert.ok(await count() < all);
  for (const t of await page.$$eval(".cp-list b.num", els => els.map(e => e.textContent))) assert.ok(Number(t.replace("RM", "")) <= 6, t);
  await checkScreen(page, "campus list 390");
  await page.click("#cp-pick"); await page.waitForSelector(".cp-dish");
  const first = await page.textContent("h1");
  assert.ok(Number((await page.textContent(".decide-facts .num")).replace("RM", "")) <= 6);
  await settle(page); await page.waitForTimeout(1300);
  assert.equal(await page.locator(".food-cover").evaluate(e => getComputedStyle(e).visibility), "hidden", "the cover is off the plate");
  await page.click("#cp-nah"); await page.waitForFunction(n => document.querySelector("h1").textContent !== n, first);
  assert.deepEqual(errors, []); await ctx.close();
});

test("what I paid replaces the sample, lands in my day, and Undo takes both back", async () => {
  const { page, ctx, errors } = await open("#campus?d=chickenrice");
  await page.waitForSelector(".cp-dish");
  assert.match(await page.textContent(".cp-when"), /Sample price/);
  await page.click("#cp-eat"); await page.waitForSelector("#cp-paid");
  await checkScreen(page, "campus paid 390");
  await page.click('#cp-paid [data-by="0.5"]'); await page.click("#cp-paid button[type=submit]");
  await page.waitForSelector(".cp-done");
  assert.match(await page.textContent(".cp-done"), /RM 7\.00/);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("ma-ate")).map(e => [e.mealId, e.rm])), [["chickenrice", 7]]);
  await settle(page); await page.click("#cp-undo"); await page.waitForSelector(".cp-dish");
  assert.match(await page.textContent(".decide-facts"), /RM 6\.50/);
  assert.match(await page.textContent(".cp-when"), /Sample price/);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("ma-ate"))), []);
  assert.deepEqual(errors, []); await ctx.close();
});

test("sold out moves a dish to the end of the list for today only", async () => {
  const { page, ctx, errors } = await open("#campus?d=chickenrice");
  await page.waitForSelector(".cp-dish"); await page.click("#cp-gone"); await page.waitForSelector(".cp-row.sold");
  assert.match(await page.textContent(".cp-row.sold"), /Nasi ayam.*Sold out today/s);
  await at(page, "2026-12-24T12:30:00"); await page.reload(); await page.waitForSelector(".cp-list");
  assert.equal(await page.locator(".cp-row.sold").count(), 0);
  assert.deepEqual(errors, []); await ctx.close();
});

test("a pasted stall menu joins the list after I confirm it's safe, and is never run as code", async () => {
  const { page, ctx, errors } = await open();
  await page.waitForSelector("#cp-add"); await page.click("#cp-add"); await page.waitForSelector("#cp-menu");
  await page.fill("#cp-stall", "Warung <b>Mak Cik</b>"); await page.fill("#cp-text", "Nasi ayam penyet 7.50\nTeh ais");
  await page.click("#cp-menu button[type=submit]");
  assert.match(await page.textContent("#cp-menu-error"), /can't find a price in “Teh ais”/);
  await page.fill("#cp-text", "Nasi ayam penyet 7.50\nMee <img src=x onerror=alert(1)> 6");
  await page.click("#cp-menu button[type=submit]");
  assert.match(await page.textContent("#cp-menu-error"), /safe for you/);
  await page.check("#cp-safe"); await page.click("#cp-menu button[type=submit]");
  await page.waitForFunction(() => /penyet/.test(document.querySelector(".cp-list").textContent));
  assert.equal(await page.locator(".cp-list img, .cp-list small b").count(), 0);
  assert.match(await page.textContent(".cp-list"), /Your price/);
  assert.deepEqual(errors, []); await ctx.close();
});

test("with a Tahan plan running, the list stops at the money that's left", async () => {
  const { page, ctx, errors } = await open("#campus", { "ma-tahan": JSON.stringify({ start: "2026-12-23", until: "2026-12-28", first: 5, left: 5, stock: {}, log: [] }) });
  await page.waitForSelector(".cp-list");
  assert.match(await page.textContent(".cp-left"), /RM 5\.00 left until your money comes in/);
  for (const t of await page.$$eval(".cp-list b.num", els => els.map(e => e.textContent))) assert.ok(Number(t.replace("RM", "")) <= 5, t);
  assert.deepEqual(errors, []); await ctx.close();
});

test("with motion turned off the plate is simply there, uncovered", async () => {
  const { page, ctx, errors } = await open("#home?s=D&b=any", {});
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.waitForSelector(".decide-pick .dish-stage");
  assert.equal(await page.locator(".food-cover").isVisible(), false);
  assert.deepEqual(errors, []); await ctx.close();
});

test("every button on the coloured screens keeps readable words under a mouse pointer", async () => {
  const { page, ctx, errors } = await open("#campus?d=chickenrice");
  // Words against the button's own fill, or the screen behind it when the button has none
  const contrast = el => {
    const px = c => { const x = document.createElement("canvas").getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; };
    let bg = el; while (px(getComputedStyle(bg).backgroundColor)[3] < 255 && bg.parentElement) bg = bg.parentElement;
    const lum = c => { const [r, g, b] = px(c).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const [a, b] = [lum(getComputedStyle(el).color), lum(getComputedStyle(bg).backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  };
  const check = async where => {
    const buttons = page.locator(".decide .btn:visible"); assert.ok(await buttons.count(), where);
    for (let i = 0; i < await buttons.count(); i++) {
      await buttons.nth(i).hover(); await page.waitForTimeout(350);
      const c = await buttons.nth(i).evaluate(contrast);
      assert.ok(c >= 4.5, `${where}: "${(await buttons.nth(i).textContent()).trim()}" is ${c.toFixed(2)} to 1`);
    }
  };
  await page.waitForSelector(".cp-dish"); await check("dish");
  await page.click("#cp-eat"); await page.click("#cp-paid button[type=submit]"); await page.waitForSelector(".cp-done"); await check("campus done");
  for (const [hash, sel] of [["#campus", ".cp-list"], ["#home?s=D&b=any", ".decide-pick"], ["#cook", ".decide-cook"], ["#tahan?new=1", ".tahan"]]) {
    await page.evaluate(h => { location.hash = h; }, hash); await page.waitForSelector(sel); await check(hash);
  }
  await page.evaluate(() => { location.hash = "#home?s=D&b=any"; }); await page.waitForSelector(".decide-pick");
  await page.click(".decide-pick .decide-go"); await page.waitForSelector(".decide-done"); await check("eat out done");
  assert.deepEqual(errors, []); await ctx.close();
});
