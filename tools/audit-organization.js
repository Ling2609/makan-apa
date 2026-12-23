// Verify the shared brand and that My day keeps its main actions.
const assert=require('node:assert/strict');
const {setup}=require('../tests/e2e/helpers');
let start,stop;const env=setup({before:f=>start=f,after:f=>stop=f});
(async()=>{await start();try{
 const {page,ctx,errors}=await env.newPage({width:1440,height:900,storage:{'eft2-profile':JSON.stringify({budget:120,kitchen:'shared',goal:'money',diet:{halal:true,allergies:[]}})}});
 try {
  let logo;
  for(const route of ['index.html','app.html#home','app.html#plan']){
   await page.goto(env.url(route));await page.waitForSelector('h1');
   const sources=await page.evaluate(()=>({header:document.querySelector('.brand-mark').getAttribute('src'),tab:document.querySelector('link[rel=icon]').getAttribute('href')}));
   assert.equal(sources.header,sources.tab,route+' header and tab differ');
   if(logo)assert.equal(sources.header,logo);logo=sources.header;
   assert.equal(await page.locator('.brand-mark').evaluate(e=>e.complete&&e.naturalWidth>0),true);
  }
  await page.goto(env.url('app.html#day'));await page.waitForSelector('.today-card');
  for(const link of ['#friends','#plan','#collection','#collection?saved=1'])assert.ok(await page.locator(`main a[href="${link}"]`).count(),link+' missing');
  assert.equal(await page.locator('[data-quick-mood]').count(),3);
  assert.equal(await page.locator('.today-card [data-slot-pill]').count(),4);
  assert.equal(await page.locator('.home [data-replay-tour]').count(),1,'Show me around is on My day');
  assert.deepEqual(errors,[]);console.log('PASS: shared brand and My day actions');
 } finally {await ctx.close();}
}finally{await stop();}})().catch(error=>{console.error(error);process.exitCode=1});
