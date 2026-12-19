// Security checks for a browser-only app: everything a student types, every link and every stored
// value is shown as text, never run as code, and the pages ask the browser to block anything else.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { setup, settle, ROOT } = require("./helpers");
const env = setup(test);

const PAYLOAD = '<img src=x onerror="window.__pwned=(window.__pwned||0)+1"><script>window.__pwned=99</script>';
const profile = JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, allergies: [] } });
const pwned = page => page.evaluate(() => window.__pwned || 0);

test("both pages ship a Content Security Policy that allows only this site's own scripts", () => {
  for (const file of ["index.html", "app.html"]) {
    const html = fs.readFileSync(path.join(ROOT, file), "utf8");
    const csp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1];
    assert.ok(csp, `${file} has a CSP`);
    assert.match(csp, /script-src 'self'(;|$)/, `${file}: scripts only from this site`);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /base-uri 'self'/);
    assert.doesNotMatch(csp, /unsafe-eval/);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, `${file} has no inline script the CSP would block`);
    assert.doesNotMatch(html, /\son[a-z]+="/, `${file} has no inline event handlers`);
  }
});

test("links with hostile text in the address show a normal screen and run nothing", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile } });
  const q = encodeURIComponent(PAYLOAD);
  for (const hash of [`pick?slot=${q}`, `collection?q=${q}`, `plan?view=${q}`, `friends?slot=${q}`, q]) {
    await page.goto(env.url("app.html#" + hash));
    await page.waitForSelector("main#view > *");
    await page.waitForTimeout(150);
    assert.equal(await page.locator("main img[src=x], main script").count(), 0, hash);
  }
  assert.equal(await pwned(page), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("search text and a friend's name are shown as typed, never as markup", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 1280, storage: { "eft2-profile": profile } });
  await page.goto(env.url("app.html#collection"));
  const search = page.locator("main input[type=search], main input[placeholder*='rice']").first();
  await search.fill(PAYLOAD);
  await page.waitForTimeout(300);
  assert.equal(await page.locator("main img[src=x]").count(), 0);

  await page.goto(env.url("app.html#friends?slot=D"));
  await page.waitForSelector("#fr-form");
  await settle(page);
  await page.click("[data-edit='1']");
  await page.waitForSelector("#person-form");
  await page.fill("#pf-name", PAYLOAD.slice(0, 60));
  await page.click("#person-form button[type=submit]");
  await page.waitForSelector(".person-row");
  assert.ok((await page.textContent(".people")).includes("<img"), "the name appears as literal text");
  await settle(page);
  await page.click("#fr-form button[type=submit]");
  await page.waitForSelector(".pick-card.group, .banner.warn");
  assert.equal(await page.locator("img[src=x]").count(), 0);
  assert.equal(await pwned(page), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("every stored text value replaced with markup still renders safely on every screen", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile } });
  // Build real data first: a pick logged, a plan started, a friend named
  await page.goto(env.url("app.html#plan"));
  await page.waitForSelector("main#view > *");
  await page.evaluate(P => {
    for (const k of Object.keys(localStorage)) {
      let v; try { v = JSON.parse(localStorage.getItem(k)); } catch { continue; }
      const walk = o => { if (o && typeof o === "object") for (const key of Object.keys(o)) { if (typeof o[key] === "string") o[key] = P; else walk(o[key]); } };
      walk(v); localStorage.setItem(k, JSON.stringify(v));
    }
  }, PAYLOAD);
  for (const route of ["home", "pick", "friends", "plan", "today", "collection", "setup"]) {
    await page.goto(env.url("app.html#" + route));
    await page.reload();
    await page.waitForSelector("main#view > *");
    assert.equal(await page.locator("img[src=x]").count(), 0, route);
  }
  assert.equal(await pwned(page), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("the app makes no requests to other sites", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile } });
  const outside = [];
  page.on("request", r => { if (!r.url().startsWith(env.base) && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) outside.push(r.url()); });
  for (const route of ["home", "pick", "plan", "today", "collection", "friends"]) {
    await page.goto(env.url("app.html#" + route));
    await page.waitForSelector("main#view > *");
  }
  await page.goto(env.url("index.html"));
  await page.waitForLoadState("networkidle");
  assert.deepEqual(outside, [], "no third-party requests: nothing a student does leaves the device");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("with the CSP enforced, a normal day (setup, pick, log, plan, friends, collection) has no violations", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, enforceCsp: true });
  const violations = [];
  await page.exposeFunction("__cspViolation", v => violations.push(v));
  await page.addInitScript(() => document.addEventListener("securitypolicyviolation", e => window.__cspViolation(`${e.violatedDirective} ${e.blockedURI}`)));
  await page.goto(env.url("app.html#home"));
  for (let i = 0; i < 3; i++) {
    await page.waitForSelector("#setup-form");
    await settle(page);
    await page.click("#setup-form button[type=submit]");
    await page.waitForTimeout(250);
  }
  await page.waitForSelector("#pick-now");
  await settle(page);
  await page.click("#pick-now");
  await page.waitForSelector(".pick-card");
  await settle(page);
  await page.locator("main button:has-text(\"eat this\")").first().click();
  await page.waitForTimeout(300);
  for (const route of ["plan", "today", "friends", "collection", "home"]) {
    await page.goto(env.url("app.html#" + route));
    await page.waitForSelector("main#view > *");
    await page.waitForTimeout(150);
  }
  await page.goto(env.url("index.html"));
  await page.waitForLoadState("networkidle");
  assert.deepEqual(violations, []);
  assert.deepEqual(errors, []);
  await ctx.close();
});
