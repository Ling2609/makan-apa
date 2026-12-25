// Every screen at 360 / 390 / 768 / 1024 / 1440 px in one colour scheme: axe (0 serious or
// critical), no sideways scrolling, no clipped text, 44px targets, no script errors.
// Saved states are recorded once by using the app, then loaded per width.
const assert = require("node:assert/strict");
const { WIDTHS, setup, settle, checkScreen, finishSetup, openMore, openMenu, openSetup, snapshotStorage } = require("./helpers");

module.exports = function responsiveSuite(test, colorScheme) {
  const env = setup(test);
  const states = {};

  let recording = null;
  const record = async () => {
    const { page, ctx } = await env.newPage({ width: 1440, height: 900 });
    await page.goto(env.url("app.html#home"));
    await finishSetup(page);
    await page.waitForSelector(".decide-ask");
    await page.goto(env.url("app.html#plan"));
    await page.waitForSelector("#plan-start");
    await settle(page);
    await page.click("#plan-start");
    await page.locator("#start-form button[type=submit]").click();
    await page.waitForSelector(".seg[data-status=planned]");
    await settle(page);
    await page.locator(".seg[data-status=planned]").first().click();
    states.today = await snapshotStorage(page);
    // A past week, for the Past weeks list on Today
    const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    states.tools = { ...states.today,
      "eft2-history": JSON.stringify([{ start: day(14), plan: JSON.parse(states.today["eft2-plan"]).plan, log: { groceries: true, days: { 0: { L: { status: "skipped" } }, 1: { D: { status: "other", rm: 9, label: "Chicken rice" } } } }, reason: "remade", at: 1 }])
    };
    await ctx.close();
  };
  const ready = () => recording || (recording = record());

  for (const width of WIDTHS) {
    test(`${colorScheme} ${width}px: every screen`, async () => {
      await ready();
      const height = width < 700 ? 844 : 900;
      const L = name => `${colorScheme} ${width} ${name}`;
      const open = async (storage, route) => {
        const s = await env.newPage({ width, height, colorScheme, storage });
        await s.page.goto(env.url(route));
        return s;
      };
      const all = [];

      // Landing, the one setup question, and the whole decide flow
      let s = await open({}, "index.html");
      all.push(s);
      await checkScreen(s.page, L("landing"));
      await s.page.goto(env.url("app.html#home"));
      await s.page.waitForSelector("#setup-form");
      await checkScreen(s.page, L("setup"));
      await finishSetup(s.page);
      // Lunch, whatever the time is here: at supper some cravings have one kind of food and skip the second question
      await s.page.goto(env.url("app.html#home?s=L"));
      await s.page.waitForSelector(".decide-ask");
      await checkScreen(s.page, L("decide craving"));
      await s.page.click(".decide-tile >> nth=0");
      await s.page.waitForSelector(".decide-back");
      await checkScreen(s.page, L("decide second question"));
      await s.page.click(".decide-any");
      await s.page.waitForSelector("#decide-eat");
      await s.page.waitForTimeout(450);
      await checkScreen(s.page, L("decide meal"));
      for (let n = 0; n < 2; n++) { await settle(s.page); await s.page.click("#decide-nah"); }
      await s.page.waitForSelector("[data-duel]");
      await checkScreen(s.page, L("decide last round"));
      await settle(s.page);
      await s.page.click("[data-duel] >> nth=0");
      await s.page.waitForSelector(".decide-done");
      await checkScreen(s.page, L("decide done"));
      await openMenu(s.page);
      await checkScreen(s.page, L("menu"));
      await s.page.click('.menu-item[href="#day"]');
      await s.page.waitForSelector(".today-card");
      await checkScreen(s.page, L("my day, no budget yet"));

      // Plan
      s = await open({ "eft2-profile": states.today["eft2-profile"] }, "app.html#plan");
      all.push(s);
      await s.page.waitForSelector("#plan-start");
      await checkScreen(s.page, L("plan"));
      await openSetup(s.page);
      await checkScreen(s.page, L("settings"));
      await s.page.keyboard.press("Escape");
      await s.page.waitForFunction(() => !document.getElementById("sheet").open);
      await settle(s.page);
      await openMore(s.page);
      await checkScreen(s.page, L("plan more menu"));
      await s.page.click("#plan-prices");
      await s.page.waitForSelector("#prices-form");
      await s.page.locator("#prices-form .money-input input").first().fill("123.45");
      await checkScreen(s.page, L("prices sheet"));
      await s.page.keyboard.press("Escape");
      await s.page.waitForFunction(() => !document.getElementById("sheet").open);
      await settle(s.page);
      await s.page.locator("button.pg-cell[data-day]:visible").first().click();
      await s.page.waitForSelector("#sheet[open] button[data-meal]");
      await checkScreen(s.page, L("swap sheet"));

      // Today and the "something else" sheet
      s = await open(states.today, "app.html#today");
      all.push(s);
      await s.page.waitForSelector(".seg[data-status=other]");
      await checkScreen(s.page, L("today"));
      await settle(s.page);
      await s.page.locator(".seg[data-status=other]").nth(1).click();
      await s.page.waitForSelector("#other-form");
      await checkScreen(s.page, L("other sheet"));

      // Past weeks, and the in-page confirm before a remake throws away ticks
      s = await open(states.tools, "app.html#today");
      all.push(s);
      await s.page.waitForSelector(".past-weeks");
      await s.page.click(".past-weeks > summary");
      await s.page.evaluate(() => window.scrollTo(0, 0)); // the sticky header over a scrolled-past control is not a real overlap
      await checkScreen(s.page, L("today past weeks"));
      await s.page.goto(env.url("app.html#plan"));
      await s.page.waitForSelector("#plan-start");
      await openMore(s.page);
      await settle(s.page);
      await s.page.click("#plan-redo");
      await s.page.waitForSelector("#confirm-drop");
      await checkScreen(s.page, L("plan remake confirm"));

      // My day, Pick (with the Adjust panel and a logged pick), friends, collection
      s = await open({ ...states.tools, "ma-picks": JSON.stringify({ guideDone: false }), "eft2-profile": JSON.stringify({ ...JSON.parse(states.tools["eft2-profile"]), diet: { halal: true, vegetarian: false, allergies: ["peanut", "crustacean"] } }) }, "app.html#day");
      all.push(s);
      await s.page.waitForSelector(".today-card");
      await checkScreen(s.page, L("my day"));
      await s.page.goto(env.url("app.html#pick?slot=D"));
      await s.page.waitForSelector("#eat-this");
      await checkScreen(s.page, L("pick"));
      await settle(s.page);
      await s.page.click("#not-this");
      await checkScreen(s.page, L("pick not this"));
      await s.page.click("#adjust-btn");
      await s.page.waitForSelector("#adjust-form");
      await checkScreen(s.page, L("adjust sheet"));
      await s.page.click("#adjust-form button[type=submit]");
      await s.page.waitForSelector("#eat-this");
      await settle(s.page);
      await s.page.click("#eat-this");
      await s.page.waitForSelector(".logged");
      await checkScreen(s.page, L("pick logged"));
      await s.page.goto(env.url("app.html#friends"));
      await s.page.waitForSelector("#fr-form");
      await checkScreen(s.page, L("friends"));
      await s.page.click("[data-edit='1']");
      await s.page.waitForSelector("#person-form");
      await checkScreen(s.page, L("friend sheet"));
      await s.page.click("#person-form button[type=submit]");
      await settle(s.page);
      await s.page.click("#fr-form button[type=submit]");
      await s.page.waitForSelector(".pick-card.group, .banner.warn");
      await checkScreen(s.page, L("friends result"));
      await s.page.goto(env.url("app.html#collection"));
      await s.page.waitForSelector(".collection-filters");
      await checkScreen(s.page, L("collection"));

      // Nothing safe to buy: says so, and offers a way out
      s = await open({ "eft2-profile": JSON.stringify({ ...JSON.parse(states.today["eft2-profile"]), diet: { halal: true, vegetarian: true, allergies: ["gluten", "egg", "milk", "soy", "peanut"] } }) }, "app.html#home?s=D");
      all.push(s);
      await s.page.waitForSelector(".decide-none");
      await checkScreen(s.page, L("decide nothing safe"));

      for (const x of all) { assert.deepEqual(x.errors, [], L("script errors")); await x.ctx.close(); }
    });
  }
};
