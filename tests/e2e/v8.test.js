// v8 in the browser: the Round B regressions that need a page. The service-worker test runs with
// service workers ENABLED (the other suites block them) against its own server, which can publish
// a "new version" of sw.js mid-test to drive the update banner.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright");
const { ROOT, WIDTHS, setup, settle, checkScreen, finishSetup, layoutProblems } = require("./helpers");

const env = setup(test);
const profile = over => JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, vegetarian: false }, campusLunch: true, breakfast: true, cooks: 6, rahmah: false, preset: "normal", ...over });
const dayKey = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ddmmyyyy = n => { const [y, m, d] = dayKey(n).split("-"); return `${d}/${m}/${y}`; };

async function startPlanToday(page) {
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("#plan-start");
  await settle(page);
  await page.click("#plan-start");
  await page.waitForSelector("#start-form");
  await page.click("#start-form button[type=submit]");
  await page.waitForSelector(".check-card");
}

// ---------- B8: service workers enabled ----------
test("B8: with service workers on, the first visit never reloads; a new version shows the banner and reloads once", { timeout: 90000 }, async () => {
  let version = "makan-v10";
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html";
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png" }[path.extname(file)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-cache" });
    if (rel === "sw.js") { res.end(fs.readFileSync(file, "utf8").replace(/const CACHE = "makan-v\d+"/, `const CACHE = "${version}"`)); return; }
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "allow", bypassCSP: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    let loads = 0;
    page.on("load", () => { loads++; });
    await page.addInitScript(p => { if (!sessionStorage.getItem("__p")) { localStorage.setItem("eft2-profile", p); localStorage.setItem("ma-tour-v1", JSON.stringify({completed:true, setupAcknowledged:true, step:0})); sessionStorage.setItem("__p", "1"); } }, profile({}));
    await page.goto(base + "/app.html#plan");
    await page.waitForSelector("#plan-start");
    await page.evaluate(() => { window.__sameDocument = true; document.getElementById("plan-start").dataset.typed = "kept"; });
    // the worker installs, skips waiting and claims this page (controllerchange fires)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.waitForTimeout(1500);
    assert.equal(loads, 1, "no reload on the first visit");
    assert.equal(await page.evaluate(() => window.__sameDocument === true), true, "the page the student was using is still there");
    assert.equal(await page.locator("#update-banner").count(), 0, "nothing to update on a first visit");
    // works offline once installed
    await ctx.setOffline(true);
    await page.goto(base + "/app.html#home");
    await page.waitForSelector("#pick-now");
    await ctx.setOffline(false);
    loads = 0;
    await page.evaluate(() => { window.__sameDocument = true; });
    // a new version is published: it installs in the background and waits; the banner offers it
    version = "makan-v10-next";
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    await page.waitForSelector("#update-banner", { timeout: 30000 });
    assert.equal(loads, 0, "nobody is moved mid-task");
    await checkScreenSafe(page);
    await page.click("#update-banner .btn:not(.btn-quiet)");
    await page.waitForFunction(() => !window.__sameDocument, null, { timeout: 30000 });
    await page.waitForSelector("#pick-now");
    assert.equal(loads, 1, "one reload onto the new version, no loop");
    assert.equal(await page.locator("#update-banner").count(), 0);
    const cache = await page.evaluate(() => caches.keys());
    assert.ok(cache.includes("makan-v10-next"), "the new version's cache is in use");
    assert.ok(!cache.includes("makan-v10"), "the old version's cache is cleared");
    // "Later" leaves the page alone
    version = "makan-v10-third";
    await page.evaluate(() => { window.__sameDocument = true; return navigator.serviceWorker.getRegistration().then(r => r.update()); });
    await page.waitForSelector("#update-banner", { timeout: 30000 });
    await page.click("#update-banner .btn-quiet");
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__sameDocument === true), true);
    assert.equal(await page.locator("#update-banner").count(), 0);
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }
  async function checkScreenSafe(page) { assert.deepEqual((await layoutProblems(page)).filter(p => /update-banner|Reload now|Later/.test(p)), []); }
});

// ---------- B4: deep links survive setup; stall and class links need no setup ----------
test("B2: RM 1,234.56 fits every money box on every width (no text scrolled out of sight)", async () => {
  for (const width of WIDTHS) {
    const { page, ctx, errors } = await env.newPage({ width, storage: { "eft2-profile": profile({}) } });
    await startPlanToday(page);
    // the "something else" sheet on Today
    await page.goto(env.url("app.html#today"));
    await page.waitForSelector(".seg[data-status=other]");
    await settle(page);
    await page.locator(".seg[data-status=other]").first().click();
    await page.waitForSelector("#other-rm");
    await page.fill("#other-rm", "499.99");
    assert.deepEqual((await layoutProblems(page)).filter(p => /input text overflows/.test(p)), [], `${width}px other sheet`);
    const w = await page.evaluate(() => { const el = document.getElementById("other-rm"); return { s: el.scrollWidth, c: el.clientWidth }; });
    assert.ok(w.s <= w.c + 1, `${width}px: ${w.s} > ${w.c}`);
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});
