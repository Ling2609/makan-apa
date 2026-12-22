// Performance budgets. Students open this on mid-range phones and patchy campus Wi-Fi, so the
// first load stays small, and the two things people tap most (a pick and a week plan) feel instant.
// Budgets are generous enough for a shared CI runner and tight enough to catch a regression
// such as an unoptimised photo or a planner that went quadratic.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { setup, ROOT } = require("./helpers");
const env = setup(test);

const profile = JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, allergies: [] } });
const KB = 1024;

async function firstLoad(page, url) {
  let bytes = 0, requests = 0;
  page.on("response", async r => { try { bytes += (await r.body()).length; requests++; } catch { /* aborted */ } });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForLoadState("networkidle");
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    return { load: nav.loadEventEnd, fcp: fcp ? fcp.startTime : null };
  });
  return { bytes, requests, ...timing };
}

test("landing page: under 700 KB and painted within 2.5 s", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390 });
  const r = await firstLoad(page, env.url("index.html"));
  assert.ok(r.bytes < 700 * KB, `landing page weighs ${Math.round(r.bytes / KB)} KB`);
  assert.ok(r.fcp !== null && r.fcp < 2500, `first paint at ${Math.round(r.fcp)} ms`);
  assert.ok(r.load < 3000, `load event at ${Math.round(r.load)} ms`);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("app: under 1.2 MB uncompressed, under 40 requests, usable within 3 s", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile } });
  const r = await firstLoad(page, env.url("app.html#home"));
  await page.waitForSelector(".decide-ask");
  assert.ok(r.bytes < 1200 * KB, `app weighs ${Math.round(r.bytes / KB)} KB`);
  assert.ok(r.requests < 40, `${r.requests} requests`);
  assert.ok(r.load < 3000, `load event at ${Math.round(r.load)} ms`);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("app code (CSS and JS) is under 250 KB gzipped", () => {
  const html = fs.readFileSync(path.join(ROOT, "app.html"), "utf8");
  const files = [...html.matchAll(/(?:href|src)="([^"?]+\.(?:css|js))"/g)].map(m => m[1]);
  const gz = files.reduce((sum, f) => sum + zlib.gzipSync(fs.readFileSync(path.join(ROOT, f))).length, 0);
  assert.ok(files.length > 10, "found the app's files");
  assert.ok(gz < 250 * KB, `CSS + JS gzipped: ${Math.round(gz / KB)} KB`);
});

test("no single image is over 300 KB", () => {
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
  const big = walk(path.join(ROOT, "assets")).filter(f => /\.(png|jpe?g|webp|avif|gif|svg)$/i.test(f) && fs.statSync(f).size > 300 * KB);
  assert.deepEqual(big.map(f => path.relative(ROOT, f)), []);
});

test("a meal pick shows within 500 ms and a week plan within 2 s", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile } });
  await page.goto(env.url("app.html#home"));
  await page.waitForSelector(".decide-ask");
  const pickMs = await page.evaluate(async () => {
    const t = performance.now();
    document.querySelector("#decide-any").click();
    await new Promise(resolve => { const f = () => document.querySelector("#decide-eat") ? resolve() : requestAnimationFrame(f); f(); });
    return performance.now() - t;
  });
  const planMs = await page.evaluate(async () => {
    const t = performance.now();
    location.hash = "plan";
    await new Promise(resolve => { const f = () => document.querySelector(".plan .totals") ? resolve() : requestAnimationFrame(f); f(); });
    return performance.now() - t;
  });
  assert.ok(pickMs < 500, `pick took ${Math.round(pickMs)} ms`);
  assert.ok(planMs < 2000, `plan took ${Math.round(planMs)} ms`);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("fifty picks in a row stay fast and leave no errors (no slowdown with use)", async () => {
  const { page, ctx, errors } = await env.newPage({ width: 390, storage: { "eft2-profile": profile } });
  await page.goto(env.url("app.html#pick?slot=L"));
  await page.waitForSelector(".pick-card");
  const ms = await page.evaluate(async () => {
    const times = [];
    for (let i = 0; i < 50; i++) {
      const t = performance.now();
      location.hash = `pick?slot=${"BLD"[i % 3]}&n=${i}`;
      await new Promise(r => setTimeout(r, 0));
      await new Promise(r => requestAnimationFrame(r));
      times.push(performance.now() - t);
    }
    return times;
  });
  const lastTen = ms.slice(-10).reduce((a, b) => a + b, 0) / 10;
  assert.ok(lastTen < 300, `average of the last ten picks: ${Math.round(lastTen)} ms`);
  assert.deepEqual(errors, []);
  await ctx.close();
});
