// Regenerates docs/screens (phone 390×844 and desktop 1280×800). Run: node tests/screens.js
// Starts its own server on a free port; uses a sample profile (halal, no peanuts).
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };

(async () => {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0].split("#")[0]).replace(/^\/+/, "") || "index.html";
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  const OUT = path.join(ROOT, "docs/screens");
  fs.readdirSync(OUT).filter(f => f.endsWith(".png")).forEach(f => fs.unlinkSync(path.join(OUT, f)));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const prof = JSON.stringify({ budget: 120, kitchen: "shared", goal: "money", diet: { halal: true, allergies: ["peanut"] }, campusLunch: false, breakfast: true, cooks: 6 });
  for (const [w, h, tag] of [[390, 844, "phone"], [1280, 800, "desktop"]]) {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.goto(BASE + "app.html");
    await p.evaluate(pr => { localStorage.setItem("eft2-profile", pr); const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
      localStorage.setItem("ma-box", JSON.stringify({ box: ["bayam", "tomato", "kacang", "labu"], soft: ["tomato"], home: ["telur", "beras"] })); localStorage.setItem("ma-dapur", JSON.stringify({ mine: { name: "Dapur APU", where: "Student services, Level 3", open: "weekdays, 9 am to 5 pm", phone: "", day: day(0), items: [{ n: "Rice", q: 6 }, { n: "Eggs", q: 30 }] } })); localStorage.setItem("ma-tahan", JSON.stringify({ start: day(0), until: day(6), first: 23, left: 23, stock: { rice: { n: 5, d: day(0) }, eggs: { n: 3, d: day(0) } }, log: [] })); localStorage.setItem("ma-picks", JSON.stringify({ guideDone: true, have: { rice: true, eggs: true, chicken: true, veg: true, tomato: true }, own: [{ id: "u1", n: "Nasi ayam penyet", place: "Block B cafe", rm: 7.5, base: "rice", slots: ["L", "D"], ok: ["halal", "peanut"] }] })); }, prof);
    for (const [r, n] of [["start", "start"], ["box", "box"], ["box?v=dishes", "dishes"], ["jom?new=1", "jom"], ["dapur?run=1", "dapur"], ["campus", "campus"], ["tahan", "tahan"], ["home?s=D", "home"], ["home?s=D&b=rice&k=b", "decided"], ["cook", "cook"], ["cook?go=1", "dish"], ["usuals", "usuals"], ["day", "day"], ["pick?slot=D", "pick"], ["collection", "collection"], ["plan", "plan"]]) {
      await p.goto(BASE + "app.html#" + r); await p.reload(); await p.waitForTimeout(1500);
      await p.screenshot({ path: path.join(OUT, `${tag}_${n}.png`) });
    }
    await p.goto(BASE + "app.html#friends?slot=D"); await p.reload(); await p.waitForSelector("#fr-form");
    await p.click("#fr-form button[type=submit]"); await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(OUT, `${tag}_friends.png`) });
    await p.goto(BASE + "index.html"); await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(OUT, `${tag}_landing.png`) });
    await p.close();
  }
  await browser.close();
  server.close();
  console.log("docs/screens updated");
})();
