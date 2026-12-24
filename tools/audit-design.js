// Reproducible checks of the main surfaces at five widths in both themes.
// npm run test:design (after installing Playwright's Chromium, or set CHROMIUM_PATH).
const assert = require('node:assert/strict');
const { setup, checkScreen } = require('../tests/e2e/helpers');
const { packPost, packCupboard, packGive } = require('../js/give.js');
let start, stop;
const env = setup({ before: fn => { start = fn; }, after: fn => { stop = fn; } });
(async () => {
  // A Tahan plan that lasts, in light; one that falls short, in dark
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const tahan = left => JSON.stringify({ start: day(0), until: day(6), first: left, left, stock: { rice: { n: 4, d: day(0) }, eggs: { n: 2, d: day(0) } }, log: [{ date: day(0), slot: 'X', rm: 2, n: 'Teh o', use: [] }] });
  // Food to give: a box in Malay on dark, a leftover post with an hour to go, a food cupboard
  const now = Math.floor(Date.now() / 60000), shelf = { name: 'Dapur APU', where: 'Student services, Level 3', open: 'weekdays, 9 am to 5 pm', phone: '0123456789', day: day(0), items: [{ n: 'Rice', q: 6 }, { n: 'Instant noodles', q: 14 }] };
  const post = packPost({ food: 'Nasi lemak ayam', n: 30, where: 'Block B lobby', cooked: now - 60, until: now + 170, halal: 'yes', has: ['egg', 'peanut'], unsure: false, by: 'Photography Club' }), cupboard = packCupboard(shelf), give = packGive(shelf.name, [{ n: 'Rice', q: 2 }], now);
  let passed = 0;
  const failures = [];
  try {
    await start();
    for (const colorScheme of ['light', 'dark']) for (const width of [360, 390, 768, 1024, 1440]) {
      const { page, ctx, errors } = await env.newPage({ width, height: width < 700 ? 844 : 900, colorScheme,
        storage: { 'ma-dapur': JSON.stringify({ mine: shelf }), 'ma-box': JSON.stringify({ box: ['bayam', 'tomato', 'kacang', 'labu'], soft: ['tomato'], home: ['telur', 'beras'], lang: colorScheme === 'light' ? 1 : 0 }), 'ma-tahan': tahan(colorScheme === 'light' ? 40 : 3), 'eft2-profile': JSON.stringify({ budget: 120, kitchen: 'shared', goal: 'money', diet: { halal: true, allergies: [] } }), 'ma-picks': JSON.stringify({ guideDone: true, have: { rice: true, eggs: true, veg: true } }) } });
      try {
        for (const route of ['index.html', 'app.html#start', 'app.html#about', 'app.html#box', 'app.html#box?v=kitchen', 'app.html#box?v=dishes', 'app.html#box?v=card', 'app.html#box?v=other', 'app.html#jom', 'app.html#jom?new=1', `app.html#jom?p=${post}`, 'app.html#dapur', 'app.html#dapur?run=1', 'app.html#dapur?share=1', `app.html#dapur?c=${cupboard}`, `app.html#dapur?give=${give}`, 'app.html#campus', 'app.html#campus?d=chickenrice', 'app.html#tahan', 'app.html#tahan?new=1', 'app.html#tahan?food=1', 'app.html#home', 'app.html#home?b=any', 'app.html#cook', 'app.html#cook?go=1', 'app.html#usuals', 'app.html#day', 'app.html#pick?slot=L', 'app.html#collection', 'app.html#plan', 'app.html#friends']) {
          const label = `${colorScheme} ${width} ${route}`;
          try {
            await page.goto(env.url(route));
            if (route.includes('#')) await page.reload(); // a hash alone keeps the last screen up for a moment, and that would be the one checked
            await page.waitForSelector('h1', { state: 'attached' });
            await checkScreen(page, label);
            assert.deepEqual(errors, []);
            console.log(`PASS ${label}`); passed++;
          } catch (error) { failures.push(label); console.error(`FAIL ${label}\n${error.message}`); }
        }
      } finally { await ctx.close(); }
    }
    console.log(`${passed}/310 design combinations passed.`);
    assert.equal(failures.length, 0, failures.join('\n'));
  } finally { await stop(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
