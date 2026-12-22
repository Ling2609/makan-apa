const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, settle } = require('./helpers');
const env = setup(test);
test('search, save, reload, saved-only, details and empty recovery', async () => {
  const {page, ctx, errors} = await env.newPage({width:390});
  await page.addInitScript(() => localStorage.setItem('eft2-profile', JSON.stringify({budget:120,kitchen:'shared',goal:'money',diet:{halal:true,allergies:[]}})));
  await page.goto(env.url('app.html#collection'));
  await page.waitForSelector('[data-save-meal]');
  const id = await page.locator('[data-save-meal]').first().getAttribute('data-save-meal');
  await page.locator('[data-save-meal]').first().click();
  await page.reload();
  await page.locator('#saved-only').check();
  assert.equal(await page.locator('.meal-tile').count(),1);
  assert.equal(await page.locator('[data-save-meal]').getAttribute('data-save-meal'),id);
  await page.locator('[data-meal-details]').click();
  await page.waitForSelector('dialog[open]');
  await page.locator('#sheet-close').click();
  await page.locator('#meal-search').fill('zzzzzz');
  await page.locator('#clear-collection').click();
  assert.ok(await page.locator('.meal-tile').count()>1);
  assert.deepEqual(errors,[]);
  await ctx.close();
});

test('My day opens the RM5 collection and filters can be combined and reset', async () => {
  const { page, ctx } = await env.newPage({
    storage: { 'eft2-profile': JSON.stringify({ budget: 120, kitchen: 'shared', goal: 'money', diet: { halal: true, allergies: [] } }) },
  });
  await page.goto(env.url('app.html#day'));
  await settle(page);
  await page.getByRole('link', { name: 'RM5 or less' }).click();
  await page.waitForURL(url => url.hash === "#collection?max=5");
  await page.locator('#meal-max-cost').waitFor();
  assert.equal(await page.locator('#meal-max-cost').inputValue(), '5');
  await page.locator('#meal-slot').selectOption('L');
  const prices = await page.locator('.meal-tile-bottom strong').allTextContents();
  assert.ok(prices.length > 0);
  assert.ok(prices.every(price => Number(price.match(/RM\s*([\d.]+)/)?.[1]) <= 5));
  await page.locator('#meal-search').fill('zzzzzz');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  assert.equal(await page.locator('#meal-slot').inputValue(), '');
  assert.equal(await page.locator('#meal-max-cost').inputValue(), '');
  await ctx.close();
});
