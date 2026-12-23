const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, finishSetup, checkScreen, openSetup } = require('./helpers');
const env = setup(test);
const profile = JSON.stringify({ budget:120, kitchen:'shared', goal:'money', diet:{halal:true,allergies:[]} });
const fresh = { 'ma-tour-v1': 'null' };
test('first visit goes straight to setup, then the question: the guide never opens by itself', async () => {
  const {page,ctx,errors} = await env.newPage({width:390, storage:fresh});
  await page.goto(env.url('app.html#home'));
  await page.waitForSelector('#setup-form');
  assert.equal(await page.locator('#app-tour[open]').count(),0,'no welcome dialog before setup');
  await finishSetup(page);
  await page.waitForSelector('.decide-ask');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#app-tour[open]').count(),0,'no guide after setup');
  await page.reload();await page.waitForSelector('.decide-ask');
  assert.equal(await page.locator('#app-tour[open]').count(),0);
  assert.deepEqual(errors,[]);await ctx.close();
});
test('Show me around on My day walks five steps, logs nothing, and remembers completion', async () => {
  const {page,ctx,errors} = await env.newPage({width:390, storage:{...fresh,'eft2-profile':profile}});
  await page.goto(env.url('app.html#day'));await page.waitForSelector('.today-card');
  await page.locator('.home [data-replay-tour]').click();
  for(let i=1;i<=5;i++) {
    await page.waitForFunction(n=>document.querySelector('.tour-count')?.textContent===`${n} / 5`,i);
    if(i===1||i===5)await checkScreen(page,`tour step ${i} phone`);
    if(i===2){ await page.locator('[data-tour-back]').click(); await page.waitForFunction(()=>document.querySelector('.tour-count')?.textContent==='1 / 5'); await page.locator('[data-tour-next]').click(); await page.waitForFunction(()=>document.querySelector('.tour-count')?.textContent==='2 / 5'); }
    await page.locator('[data-tour-next]').click();
  }
  await page.waitForFunction(()=>!document.querySelector('#app-tour')?.open);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ma-tour-v1')).completed),true);
  assert.equal(await page.evaluate(()=>localStorage.getItem('ma-ate')),null,'tour does not log meals');
  assert.equal(await page.evaluate(()=>localStorage.getItem('eft2-plan')),null,'tour does not make a plan');
  assert.deepEqual(errors,[]);await ctx.close();
});
test('the guide can be skipped, closed with Escape, and replayed from Setup', async () => {
  const {page,ctx,errors} = await env.newPage({width:1440, storage:{...fresh,'eft2-profile':profile}});
  await page.goto(env.url('app.html#day'));await page.waitForSelector('.today-card');
  await page.locator('.home [data-replay-tour]').click();
  await page.waitForSelector('[data-tour-close]');
  assert.match(await page.textContent('[data-tour-close]'),/Skip/);
  await checkScreen(page,'tour desktop');
  await page.locator('[data-tour-close]').click();
  await page.waitForFunction(()=>!document.querySelector('#app-tour')?.open);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ma-tour-v1')).completed),true,'skipping counts as done');
  await openSetup(page);await page.locator('#sheet [data-replay-tour]').click();
  await page.waitForSelector('[data-tour-close]');await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('#app-tour')?.open);
  assert.deepEqual(errors,[]);await ctx.close();
});
