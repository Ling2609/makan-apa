// The first screen, Masak Apa, Jom Habis and Dapur in the browser, as the people who'd use them: someone with a donated box,
// a club with leftovers and a student who gets the link, and whoever runs a food cupboard.
const test = require("node:test");
const assert = require("node:assert/strict");
const { setup, settle, checkScreen } = require("./helpers");
const G = require("../../js/give.js");
const env = setup(test);
const NOW = new Date("2026-12-23T14:00:00"), MIN = Math.floor(NOW.getTime() / 60000);
const profile = allergies => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false, noBeef: false, allergies }, campusLunch: false, breakfast: true, cooks: 6, rahmah: false, preset: "normal" });
const open = async (hash, over = {}) => { const s = await env.newPage(over); await s.page.clock.setFixedTime(over.now || NOW); await s.page.goto(env.url(`app.html${hash}`)); return s; };
const post = over => G.packPost({ food: "Nasi lemak ayam", n: 30, where: "Block B lobby", cooked: MIN - 60, until: MIN + 75, halal: "yes", has: ["egg", "peanut"], unsure: false, by: "Photography Club", ...over });
const cupboard = over => G.packCupboard({ name: "Dapur APU", where: "Level 3", open: "weekdays", phone: "012-345 6789", day: "2026-12-23", items: [{ n: "Rice", q: 6 }, { n: "Eggs", q: 2 }], ...over });
const wa = async loc => decodeURIComponent((await loc.getAttribute("href")).split("text=")[1]);

test("the first screen needs no setup, leads to every part, and speaks Malay", async () => {
  const { page, ctx, errors } = await open("");
  await page.waitForSelector(".gv-start");
  assert.deepEqual(await page.locator(".gv-door").evaluateAll(a => a.map(x => x.getAttribute("href"))), ["#box", "#jom", "#dapur", "#campus", "#tahan"]);
  await page.click("[data-lang='0']");
  assert.match(await page.textContent("h1"), /Makanan apa/);
  assert.equal(await page.getAttribute(".gv", "lang"), "ms");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.lang), "0", "the language button keeps the focus");
  await checkScreen(page, "start in Malay");
  await page.reload(); await page.waitForSelector(".gv-start");
  assert.match(await page.textContent("h1"), /Makanan apa/, "remembered");
  await page.click("a[href='#campus']");
  await page.waitForSelector("#setup-form"); // food rules are asked only where a meal gets picked
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a donated box: pick, say what's soft, cook every dish until it's empty, and undo", async () => {
  const { page, ctx, errors } = await open("#box");
  await page.waitForSelector(".gv-pick");
  assert.ok(await page.isDisabled("#gv-next"));
  for (const id of ["bayam", "tomato", "labu"]) await page.click(`[data-food=${id}]`);
  await page.click("#gv-next");
  await page.waitForSelector("[data-soft]");
  await page.click("[data-soft=labu]");
  await page.click("[data-home=telur]");
  await checkScreen(page, "box kitchen");
  await page.click("#gv-next");
  await page.waitForSelector(".gv-first");
  assert.match(await page.textContent(".gv-first"), /soft pumpkin/);
  const n = 1 + await page.locator(".gv-rows li").count();
  await page.click(".gv-first");
  for (let i = 0; i < n; i++) {
    await page.waitForSelector("#gv-cooked");
    if (!i) await checkScreen(page, "box dish");
    await settle(page); await page.click("#gv-cooked");
    await page.waitForSelector(".gv-end");
    if (!i) {
      await settle(page); await page.click("#gv-left"); // some was left over: it all comes back
      await page.waitForSelector(".gv-first");
      assert.equal(1 + await page.locator(".gv-rows li").count(), n);
      await page.click(".gv-first"); await page.waitForSelector("#gv-cooked"); await settle(page); await page.click("#gv-cooked"); await page.waitForSelector(".gv-end");
    }
    if (i < n - 1) await page.click(".gv-acts a.gv-go");
  }
  assert.match(await page.textContent(".gv-end"), /The box is empty.*All 3 foods got cooked/s);
  await page.click("#gv-new"); await page.waitForSelector(".gv-pick");
  assert.equal(await page.locator("[data-food][aria-pressed=true]").count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("cards for the box: both languages, a code that opens the same box, and nothing else on the paper", async () => {
  const { page, ctx, errors } = await open("#box?f=bayam,tomato,__proto__,labu");
  await page.waitForSelector(".gv-pick");
  assert.deepEqual(await page.locator("[data-food][aria-pressed=true]").evaluateAll(a => a.map(x => x.dataset.food)), ["bayam", "tomato", "labu"]);
  await page.click("a[href='#box?v=card']");
  await page.waitForSelector(".gv-card");
  assert.match(await page.textContent(".gv-card"), /Sup bayam.*Spinach soup/s);
  assert.ok(await page.locator(".gv-card .gv-qr").count());
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.isVisible("#gv-print"), false);
  assert.equal(await page.isVisible(".topbar"), false);
  assert.ok(await page.isVisible(".gv-card"));
  assert.deepEqual(errors, []);
  await ctx.close();
});

// The reason has to be on the screen, next to the answer it's about, not somewhere below
const inView = (page, box) => page.evaluate(sel => {
  const top = el => { const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && !!hit && (el.contains(hit) || hit.contains(el)); };
  const b = document.querySelector(sel), a = document.activeElement, field = a.closest("label.chip") || a;
  return { reason: top(b), answer: top(field), told: ["radio", "checkbox"].includes(a.type) || (a.getAttribute("aria-invalid") === "true" && a.getAttribute("aria-describedby") === b.id) };
}, box);
const SEEN = { reason: true, answer: true, told: true };

test("a club posts leftovers: every question is asked, then a link, a code and a way to say it's gone", async () => {
  const { page, ctx, errors } = await open("#jom?new=1");
  await page.waitForSelector("#jom-form");
  const send = async re => { await page.click("#jom-form button[type=submit]"); assert.match(await page.textContent("#jom-error"), re); assert.deepEqual(await inView(page, "#jom-error"), SEEN, String(re)); };
  await send(/what the food is/);
  assert.deepEqual([await page.inputValue("#jom-n"), await page.inputValue("#jom-cooked"), await page.inputValue("#jom-until")], ["", "", ""], "nothing about safety is filled in for them");
  await page.fill("#jom-food", "Mee goreng <img src=x onerror=alert(1)>");
  await page.fill("#jom-n", "0"); await send(/1 to 500/);
  await page.fill("#jom-n", "12"); await send(/where/);
  await page.fill("#jom-where", "Level 4 foyer");
  await page.fill("#jom-cooked", "09:00"); await send(/isn't safe to give away/);
  await page.fill("#jom-cooked", "13:00"); await page.fill("#jom-until", "18:00"); await send(/earlier time/);
  await page.fill("#jom-until", "16:00"); await send(/halal/);
  await page.locator("[name=halal][value=yes]").check({ force: true }); await send(/Tick what's in it/);
  await page.locator("[name=has][value=egg]").check({ force: true });
  await checkScreen(page, "jom form");
  await page.click("#jom-form button[type=submit]");
  await page.waitForSelector(".gv-shared");
  await checkScreen(page, "jom shared");
  const text = await wa(page.locator(".gv-acts a.gv-go"));
  assert.match(text, /Free food: Mee goreng.*12 portions\nLevel 4 foyer, until 4:00/s);
  const link = text.match(/http\S+/)[0];
  assert.equal(await page.locator(".gv-poster img").count(), 0, "typed markup stays text");
  await settle(page); await page.click("#jom-gone");
  await page.fill("#jom-left-n", "13"); await page.click("#jom-left-form button[type=submit]");
  assert.match(await page.textContent("#jom-left-error"), /0 to 12/);
  await page.fill("#jom-left-n", "0"); await page.click("#jom-left-form button[type=submit]");
  await page.waitForSelector(".gv-end");
  assert.match(await page.textContent("h1"), /None of it was binned/);
  assert.match(await wa(page.locator(".gv-acts a.gv-go")), /All gone: Mee goreng/);
  // Someone in the group opens it on their own phone
  const b = await env.newPage({}); await b.page.clock.setFixedTime(NOW); await b.page.goto(link);
  await b.page.waitForSelector(".gv-post");
  assert.match(await b.page.textContent(".gv-post"), /2 h 0 min left.*Mee goreng <img/s);
  assert.deepEqual(errors.concat(b.errors), []);
  await b.ctx.close(); await ctx.close();
});

test("a club asks people to say they're coming, makes a picture, and keeps a record for its report", async () => {
  const { page, ctx, errors } = await open("#jom?new=1");
  await page.waitForSelector("#jom-form");
  await page.fill("#jom-food", "Nasi lemak"); await page.fill("#jom-cooked", "13:00"); await page.fill("#jom-until", "15:00"); await page.fill("#jom-n", "3"); await page.fill("#jom-where", "Block B"); await page.fill("#jom-by", "Photography Club");
  await page.locator("[name=halal][value=yes]").check({ force: true }); await page.locator("[name=has][value=egg]").check({ force: true });
  await page.fill("#jom-phone", "12-345 6789"); await page.click("#jom-form button[type=submit]");
  assert.match(await page.textContent("#jom-error"), /phone number/); assert.deepEqual(await inView(page, "#jom-error"), SEEN);
  await page.fill("#jom-phone", "012-345 6789"); await page.click("#jom-form button[type=submit]");
  await page.waitForSelector(".gv-shared");
  const link = (await wa(page.locator(".gv-acts a.gv-go"))).match(/http\S+/)[0];
  // The picture is a real 1080 by 1350 PNG with more than one colour, and it can be saved
  await settle(page); await page.click("#gv-pic"); await page.waitForSelector("img.gv-pic");
  const pic = await page.evaluate(async () => { const i = document.querySelector("img.gv-pic"); await i.decode(); const c = document.createElement("canvas"); c.width = c.height = 40; const g = c.getContext("2d"); g.drawImage(i, 0, 0, 40, 40); const d = g.getImageData(0, 0, 40, 40).data, s = new Set(); for (let k = 0; k < d.length; k += 4) s.add(`${d[k]},${d[k + 1]},${d[k + 2]}`); return [i.naturalWidth, i.naturalHeight, s.size > 50]; });
  assert.deepEqual(pic, [1080, 1350, true]);
  await checkScreen(page, "jom picture");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("a[download]")]);
  assert.equal(file.suggestedFilename(), "free-food.png");
  // A student asks privately, for no more than there is
  const b = await env.newPage({}); await b.page.clock.setFixedTime(NOW); await b.page.goto(link);
  await b.page.waitForSelector("#come");
  for (let i = 0; i < 2; i++) await b.page.click("[data-come='1']");
  assert.equal(await b.page.isDisabled("[data-come='1']"), true);
  const href = await b.page.getAttribute("#come", "href");
  assert.match(href, /^https:\/\/wa\.me\/60123456789\?/); assert.match(decodeURIComponent(href), /come for 3 portions of Nasi lemak at Block B/);
  await checkScreen(b.page, "jom coming");
  // Time runs out without anyone pressing "finished": the club is asked later
  await page.clock.setFixedTime(new Date(NOW.getTime() + 864e5)); await page.goto(env.url("app.html#jom")); await page.reload();
  await page.click("[data-ask]"); await page.fill("#jom-left-n", "1"); await page.click("#jom-left-form button[type=submit]");
  await page.waitForSelector("#jom-clear");
  assert.match(await page.textContent("h1"), /2 portions eaten/);
  assert.match(await wa(page.locator(".gv-acts a.gv-go")), /^Photography Club shared leftover food once on .*2 of 3 portions got eaten.*SDG target 12\.3/s);
  await checkScreen(page, "jom record");
  await settle(page); await page.click("[data-ask]"); await page.fill("#jom-left-n", "0"); await page.click("#jom-left-form button[type=submit]");
  await page.waitForFunction(() => /3 portions/.test(document.querySelector("h1").textContent));
  await settle(page); await page.click("#jom-clear"); await page.click("#jom-yes"); await page.waitForSelector("a[href='#jom?new=1']");
  assert.equal(await page.locator("a[href='#jom?record=1']").count(), 0);
  assert.deepEqual(errors.concat(b.errors), []);
  await b.ctx.close(); await ctx.close();
});

test("a leftover link: warns about my allergy, waits in my list, and closes when time is up", async () => {
  const { page, ctx, errors } = await open(`#jom?p=${post()}`, { storage: { "eft2-profile": profile(["egg"]) } });
  await page.waitForSelector(".gv-post");
  assert.match(await page.textContent(".gv-warn"), /It has eggs, which you said you can't eat/);
  await checkScreen(page, "jom post");
  await page.click(".decide-back");
  await page.waitForSelector(".gv-rows a");
  assert.match(await page.textContent(".gv-rows"), /1 h 15 min left.*Nasi lemak ayam/s);
  await page.click(".gv-rows a"); await page.waitForSelector(".gv-post");
  await page.clock.setFixedTime(new Date(NOW.getTime() + 76 * 60000));
  await page.waitForSelector(".gv-post.over", { timeout: 9000 }); // it notices by itself
  assert.match(await page.textContent(".gv-post"), /Time's up.*Please don't eat it now/s);
  await checkScreen(page, "jom time's up");
  await page.goto(env.url("app.html#jom")); await page.waitForSelector(".gv-clay");
  assert.equal(await page.locator(".gv-rows a").count(), 0);
  await page.goto(env.url("app.html#jom?p=broken")); await page.waitForSelector(".gv-end");
  assert.match(await page.textContent("h1"), /link is broken/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a cupboard: list what's inside, print the door code, and ask for things privately", async () => {
  const { page, ctx, errors } = await open("#dapur");
  await page.waitForSelector(".gv-leaf"); await page.click("a[href='#dapur?run=1']");
  await page.waitForSelector("#dp-form");
  await page.click("[data-quick=Rice]"); await page.click("[data-i='0'][data-by='1']");
  await page.fill("#dp-new", "Kurma"); await page.keyboard.press("Enter");
  await page.fill("[data-q='1']", "20"); await page.locator("[data-q='1']").blur();
  await page.click("#dp-form button[type=submit]"); assert.match(await page.textContent("#dp-error"), /name/); assert.deepEqual(await inView(page, "#dp-error"), SEEN);
  await page.click("#dp-add"); assert.match(await page.textContent("#dp-error"), /Type the food first/); assert.deepEqual(await inView(page, "#dp-error"), SEEN);
  await page.fill("#dp-name", "Dapur APU"); await page.fill("#dp-where", "Level 3"); await page.fill("#dp-phone", "call me");
  await page.click("#dp-form button[type=submit]"); assert.match(await page.textContent("#dp-error"), /phone number/);
  await page.fill("#dp-phone", "012-345 6789");
  await checkScreen(page, "dapur form");
  await page.click("#dp-form button[type=submit]");
  await page.waitForSelector(".gv-poster .gv-qr");
  await checkScreen(page, "dapur poster");
  await page.click("text=See what students see");
  await page.waitForSelector("[data-k]");
  assert.match(await page.textContent(".gv-stock"), /Rice2 there.*Kurma20 there/s);
  assert.match(await page.textContent("#ask"), /Tap \+/);
  await page.click("[data-k='0'][data-by='1']"); await page.click("[data-k='0'][data-by='1']");
  assert.ok(await page.isDisabled("[data-k='0'][data-by='1']"), "no more than there is");
  await page.click("[data-k='1'][data-by='1']");
  const ask = page.locator("#ask a.gv-go");
  assert.match(await ask.getAttribute("href"), /^https:\/\/wa\.me\/60123456789\?/);
  assert.match(await wa(ask), /Dapur APU: 2 x Rice and 1 x Kurma\?/);
  await checkScreen(page, "dapur asking");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("whoever needs the food can read the post and the cupboard in Malay, and the message is in Malay too", async () => {
  const { page, ctx, errors } = await open(`#jom?p=${G.packPost({ kind: "cooked", food: "Nasi lemak", n: 9, where: "Block B", cooked: MIN - 60, until: MIN + 90, halal: "yes", has: ["peanut"], unsure: false, by: "", phone: "60123456789" })}`);
  await page.waitForSelector(".gv-post"); await page.click("[data-lang='0']");
  await page.waitForSelector(".gv-post[lang=ms]");
  assert.match(await page.textContent(".gv-post"), /Tinggal 1 jam 30 minit.*Jumlah asal9 bahagian.*Mengandungikacang tanah/s);
  assert.match(decodeURIComponent(await page.getAttribute("#come", "href")), /boleh saya datang ambil 1 bahagian Nasi lemak di Block B/);
  await checkScreen(page, "jom post malay");
  await page.goto(env.url(`app.html#dapur?c=${cupboard()}`)); await page.waitForSelector("[data-k]");
  await page.click("[data-k='0'][data-by='1']");
  assert.match(await wa(page.locator("#ask a.gv-go")), /boleh saya ambil daripada/);
  await checkScreen(page, "dapur malay");
  await page.goto(env.url("app.html#dapur?run=1")); await page.waitForSelector("#dp-form");
  assert.equal(await page.locator(".gv[lang=ms]").count(), 0, "the form for whoever runs it is in English, and says so to a screen reader");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("food from a cupboard goes into the money plan once, and the plan shows free food this phone knows about", async () => {
  const p = over => G.packPost({ kind: "cooked", food: "Nasi lemak", n: 9, where: "Block B", cooked: MIN - 60, until: MIN + 90, halal: "yes", has: ["egg"], unsure: false, by: "", phone: "", ...over });
  const profile = JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false, noBeef: false, allergies: ["peanut"] }, campusLunch: false, breakfast: true, cooks: 6, rahmah: false, preset: "normal" });
  const { page, ctx, errors } = await env.newPage({ storage: { "eft2-profile": profile, "ma-jom": JSON.stringify({ seen: [p(), p({ food: "Kuih kacang", has: ["peanut"] })] }) } });
  await page.clock.setFixedTime(NOW); await page.goto(env.url(`app.html#dapur?c=${cupboard()}`));
  await page.waitForSelector("[data-k]"); await page.click("[data-k='0'][data-by='1']");
  await settle(page); await page.click("#ask a[href*='got=']");
  await page.fill("#th-rm", "40"); await page.selectOption("#th-days", "5"); await page.click("#th-form button[type=submit]");
  await page.waitForSelector("#th-food");
  assert.match(await page.textContent(".th-food > .th-note"), /I added your rice/);
  await checkScreen(page, "tahan collected food");
  await page.click("#th-food button[type=submit]"); await page.waitForSelector(".th-free");
  const free = await page.textContent(".th-free");
  assert.match(free, /Nasi lemak.*Food cupboard/s); assert.doesNotMatch(free, /Kuih kacang/, "not the one with peanuts");
  await checkScreen(page, "tahan free food");
  const rice = () => page.evaluate(() => JSON.parse(localStorage.getItem("ma-tahan")).stock.rice.n);
  assert.equal(await rice(), 3);
  await page.goBack(); await page.waitForTimeout(300);
  assert.doesNotMatch(page.url(), /got=/, "going back doesn't count it again"); assert.equal(await rice(), 3);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("an old cupboard list says so, an empty one points elsewhere, and a cupboard can be removed", async () => {
  const { page, ctx, errors } = await open(`#dapur?c=${cupboard({ day: "2026-12-10" })}`);
  await page.waitForSelector("[data-k]");
  assert.match(await page.textContent(".gv-note"), /Updated 13 days ago.*ask first/s);
  await page.goto(env.url(`app.html#dapur?c=${cupboard({ items: [] })}`));
  await page.waitForSelector("a[href='#tahan?food=1']");
  await page.goto(env.url("app.html#dapur?run=1")); await page.waitForSelector("#dp-form");
  await page.click("[data-quick=Milk]");
  await page.goto(env.url("app.html#dapur")); await page.waitForSelector("text=Update my cupboard");
  assert.equal(await page.locator(".gv-rows li").count(), 1, "the newer list took the older one's place");
  await page.click("a[href='#dapur?run=1']"); await page.waitForSelector("#dp-remove"); await page.click("#dp-remove"); await page.click("#dp-yes");
  await page.waitForSelector("text=Set up a cupboard");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("packed food can be collected tomorrow, and a mistake can be put right and sent again", async () => {
  const { page, ctx, errors } = await open("#jom?new=1");
  await page.waitForSelector("#jom-form");
  await page.locator("[name=kind][value=packed]").check({ force: true });
  assert.equal(await page.isVisible("#jom-cooked"), false, "no cooking time for a loaf of bread");
  await page.fill("#jom-n", "10"); await page.fill("#jom-where", "Block A"); await page.fill("#jom-food", "Nasi lemak, 10 packs");
  await page.click("#jom-form button[type=submit]"); assert.match(await page.textContent("#jom-error"), /sounds like cooked food/, "a packed lunch still has four hours");
  await page.fill("#jom-food", "Bread"); await page.fill("#jom-until", "10:00");
  await page.locator("[name=halal][value=yes]").check({ force: true }); await page.locator("[name=has][value=gluten]").check({ force: true });
  await page.click("#jom-form button[type=submit]");
  await page.waitForSelector(".gv-shared");
  assert.match(await wa(page.locator(".gv-acts a.gv-go")), /^Free food: Bread, 10 portions\nBlock A, until 10:00.am, Thursday,? 24 Dec\nHalal\. Contains /i);
  await page.click("text=Fix or update it");
  await page.waitForSelector("#jom-form");
  assert.deepEqual([await page.inputValue("#jom-food"), await page.isChecked("[name=kind][value=packed]"), await page.isChecked("[name=has][value=gluten]")], ["Bread", true, true], "everything typed before is still there");
  await page.fill("#jom-n", "4");
  await checkScreen(page, "jom fixing");
  await page.click("#jom-form button[type=submit]");
  await page.waitForSelector("text=Send it again");
  assert.match(await wa(page.locator(".gv-acts a.gv-go")), /^Correction\. Free food: Bread, 4 portions/);
  await page.goto(env.url("app.html#jom")); await page.waitForSelector(".gv-rows a");
  assert.equal(await page.locator(".gv-rows a").count(), 1, "the wrong one is gone from my list");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a student's request comes off the cupboard's list once, only on the phone that holds the list", async () => {
  const mine = { name: "Dapur APU", where: "Level 3", open: "", phone: "60123456789", day: "2026-12-20", items: [{ n: "Rice", q: 6 }, { n: "Eggs", q: 2 }] };
  const student = await open(`#dapur?c=${cupboard()}`);
  await student.page.waitForSelector("[data-k]");
  for (const k of [0, 0, 1]) await student.page.click(`[data-k='${k}'][data-by='1']`);
  const link = (await wa(student.page.locator("#ask a.gv-go"))).match(/http\S+/)[0];
  await student.page.goto(link); await student.page.waitForSelector(".gv-end");
  assert.match(await student.page.textContent("h1"), /for whoever runs it/);
  const { page, ctx, errors } = await env.newPage({ storage: { "ma-dapur": JSON.stringify({ mine }) } });
  await page.clock.setFixedTime(NOW); await page.goto(link);
  await page.waitForSelector("#dp-give");
  assert.match(await page.textContent(".gv-stock"), /2 x Rice6 on your list, 4 after.*1 x Eggs2 on your list, 1 after/s);
  await checkScreen(page, "dapur hand over");
  await settle(page); await page.click("#dp-give");
  await page.waitForSelector(".gv-poster");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("ma-dapur")).mine);
  assert.deepEqual([saved.items.map(i => i.q), saved.day], [[4, 1], "2026-12-23"]);
  await page.goto(link); await page.waitForSelector(".gv-end");
  assert.match(await page.textContent("h1"), /Already taken off/);
  assert.deepEqual(errors.concat(student.errors), []);
  await student.ctx.close(); await ctx.close();
});

test("something that isn't on the list still gets cooked, and the risky ones say how", async () => {
  const { page, ctx, errors } = await open("#box");
  await page.waitForSelector(".gv-pick"); await page.click("a[href='#box?v=other']");
  await page.waitForSelector(".gv-kinds");
  assert.equal(await page.locator(".gv-kinds li").count(), 4);
  assert.match(await page.textContent(".gv-care"), /never eat them raw/);
  await checkScreen(page, "box other");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("don't like a dish? another one uses the same food, until there isn't one, and they can all come back", async () => {
  const { page, ctx, errors } = await open("#box?f=bayam,tomato");
  await page.waitForSelector(".gv-pick"); await page.goto(env.url("app.html#box?v=dishes"));
  await page.click(".gv-first");
  const seen = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForSelector("#gv-cooked"); await settle(page);
    seen.push(await page.textContent("h1"));
    if (!await page.locator("#gv-swap").count()) break;
    await page.click("#gv-swap"); await page.waitForFunction(old => document.querySelector("h1").textContent !== old, seen[i]);
  }
  assert.ok(seen.length > 1 && new Set(seen).size === seen.length, `dishes offered: ${seen}`);
  await page.click(".decide-back"); await page.waitForSelector("#gv-unskip"); await settle(page); await page.click("#gv-unskip");
  await page.waitForFunction(() => !document.querySelector("#gv-unskip"));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a second volunteer takes on the cupboard from its link, and an old code never replaces a newer list", async () => {
  const { page, ctx, errors } = await open(`#dapur?c=${cupboard()}`);
  await page.waitForSelector("#dp-mine"); await page.click("#dp-mine"); await page.click("#dp-yes");
  await page.waitForSelector("#dp-form");
  assert.deepEqual([await page.inputValue("#dp-name"), await page.inputValue("[data-q='0']"), await page.inputValue("#dp-phone")], ["Dapur APU", "6", "012-3456789"]);
  await page.goto(env.url(`app.html#dapur?c=${cupboard({ day: "2026-12-01", items: [{ n: "Oats", q: 1 }] })}`));
  await page.waitForSelector("text=You have a newer list");
  await page.click("text=Open it"); await page.waitForSelector("text=Updated today");
  assert.match(await page.textContent(".gv-stock"), /Rice/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("the next leftover post already knows the club and the place; About says who made it and what it keeps", async () => {
  const { page, ctx, errors } = await open("#jom", { storage: { "ma-jom": JSON.stringify({ last: { by: "Photo <b>Club</b>", where: "Block B" } }) } });
  await page.click("a[href='#jom?new=1']"); await page.waitForSelector("#jom-form");
  assert.deepEqual([await page.inputValue("#jom-by"), await page.inputValue("#jom-where"), await page.inputValue("#jom-food")], ["Photo <b>Club</b>", "Block B", ""]);
  await page.goto(env.url("app.html#start")); await page.click("a[href='#about']"); await page.waitForSelector(".gv-about");
  assert.match(await page.textContent(".gv-about"), /isn't an official service.*Everything stays on your phone/s);
  await checkScreen(page, "about");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("my own post says it's mine, stops asking people to come when time is up, and a link's choices survive a change of language", async () => {
  const s = post({ phone: "60123456789" });
  const { page, ctx, errors } = await open(`#jom?mine=${s}`, { storage: { "ma-jom": JSON.stringify({ mine: [s], log: [{ s, left: null }] }) } });
  await page.waitForSelector(".gv-shared");
  assert.match(await page.textContent(".gv-shared"), /message 012-3456789/);
  await page.click("text=See what others see"); await page.waitForSelector(".gv-post");
  assert.match(await page.textContent(".gv-post"), /This is your post/); assert.equal(await page.locator("#come").count(), 0);
  await page.goBack(); await page.waitForSelector(".gv-shared");
  await page.clock.setFixedTime(new Date(NOW.getTime() + 76 * 60000));
  await page.waitForSelector("[data-ask]", { timeout: 9000 }); // the share page turns into "how did it go?"
  // Someone else's phone, with the club's own link
  const b = await open(`#jom?mine=${s}`); await b.page.waitForSelector("#come");
  await settle(b.page); await b.page.click("[data-come='1']"); await b.page.click("[data-lang='0']"); await b.page.waitForSelector(".gv-post[lang=ms]");
  assert.equal(await b.page.textContent("#come-n"), "2");
  await b.page.goto(env.url(`app.html#dapur?c=${cupboard()}`)); await b.page.waitForSelector("[data-k]");
  await settle(b.page); await b.page.click("[data-k='1'][data-by='1']"); await b.page.click("[data-lang='1']"); await b.page.waitForSelector(".gv:not([lang])");
  assert.equal(await b.page.textContent("#want-1"), "1"); assert.ok(await b.page.locator("#ask a.gv-go").count());
  assert.deepEqual(errors.concat(b.errors), []);
  await b.ctx.close(); await ctx.close();
});

test("a second tab doesn't put an old cupboard list back, and what's typed but not added is kept", async () => {
  const mine = { name: "Dapur APU", where: "Level 3", open: "", phone: "60123456789", day: "2026-12-20", items: [{ n: "Rice", q: 6 }] };
  const { page, ctx, errors } = await open("#dapur?run=1", { storage: { "ma-dapur": JSON.stringify({ mine }) } });
  await page.waitForSelector("#dp-form");
  const two = await ctx.newPage(); await two.clock.setFixedTime(NOW); await two.goto(env.url("app.html#dapur?run=1")); await two.waitForSelector("#dp-form");
  await settle(two); await two.click("[data-quick=Milk]"); await two.fill("#dp-phone", "12-34"); await two.locator("#dp-phone").blur();
  await page.waitForFunction(() => /Milk/.test((document.querySelector("#dp-items") || {}).textContent));
  await settle(page); await page.fill("#dp-new", "Dates");
  await page.fill("[data-q='0']", "-4"); await page.locator("[data-q='0']").blur();
  assert.match(await page.textContent("#dp-error"), /0 to 999. It's still 6/); assert.equal(await page.inputValue("[data-q='0']"), "6");
  await page.click("#dp-form button[type=submit]"); await page.waitForSelector(".gv-poster");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("ma-dapur")).mine);
  assert.deepEqual([saved.items.map(i => i.n), saved.phone], [["Rice", "Milk", "Dates"], "60123456789"], "a mistyped number didn't wipe the good one");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("scanning the card again carries on with what's left, and a phone that never opened the app starts in Malay", async () => {
  const { page, ctx, errors } = await open("#box?f=bayam,timun");
  await page.waitForSelector(".gv-pick[lang=ms]");
  await page.click("#gv-next"); await page.waitForSelector("[data-soft]"); await settle(page); await page.click("#gv-next");
  await page.click(".gv-first"); await page.waitForSelector("#gv-cooked"); await settle(page); await page.click("#gv-cooked"); await page.waitForSelector(".gv-end");
  await page.goto(env.url("app.html#box?f=bayam,timun")); await page.waitForSelector("#gv-refill");
  assert.deepEqual(await page.locator("[data-food][aria-pressed=true]").evaluateAll(a => a.map(x => x.dataset.food)), ["timun"]);
  await settle(page); await page.click("#gv-refill"); await page.waitForFunction(() => document.querySelectorAll("[data-food][aria-pressed=true]").length === 2);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("a browser that won't save still makes the post, and says it won't last", async () => {
  const { page, ctx, errors } = await env.newPage({}); await page.clock.setFixedTime(NOW);
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error("QuotaExceededError"); }; });
  await page.goto(env.url("app.html#jom?new=1")); await page.waitForSelector("#jom-form");
  await page.fill("#jom-food", "Kuih"); await page.fill("#jom-n", "9"); await page.fill("#jom-where", "Block C"); await page.fill("#jom-cooked", "13:00"); await page.fill("#jom-until", "15:00");
  await page.locator("[name=halal][value=yes]").check({ force: true }); await page.locator("[name=has][value=egg]").check({ force: true });
  await page.click("#jom-form button[type=submit]"); await page.waitForSelector(".gv-shared");
  assert.match(await page.textContent("#store-note"), /won't let me save/);
  await checkScreen(page, "nothing saved");
  assert.deepEqual(errors, []);
  await ctx.close();
});
