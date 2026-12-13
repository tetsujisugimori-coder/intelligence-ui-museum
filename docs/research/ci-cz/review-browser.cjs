'use strict';
const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
const pw=require(process.env.PW_MODULE||path.resolve('yama-work/repo/node_modules/playwright'));
const reviewed=pathToFileURL(path.resolve(process.argv[2]||'IUM-R6-Comparison.html')).href;
const routes=process.env.REVIEW_URLS?process.env.REVIEW_URLS.split(' '):[reviewed];
const base=path.resolve(process.env.BROWSER_BASE||'yama-work/run-browser');
const checks=[];
async function pass(name,p){await p;checks.push(name)}
(async()=>{for(const type of ['chromium','webkit']){
 const browser=await pw[type].launch({executablePath:path.join(base,type==='chromium'?'chromium':'webkit-2336/pw_run.sh'),...(type==='chromium'?{args:['--no-sandbox']}:{})});
 for(const address of routes) for(const width of [320,390,1280]) for(const js of [false,true]){
  const ctx=await browser.newContext({viewport:{width,height:840},hasTouch:width<1280,javaScriptEnabled:js,ignoreHTTPSErrors:false});
  const page=await ctx.newPage();page.setDefaultTimeout(7000);
  const name=[type,address.split(':')[0],width,js?'JS':'NOJS'].join(':');
  await pass(name+': load', (async()=>{await page.goto(address);assert.match(await page.title(),/Intelligent UI/);})());
  await pass(name+': no horizontal overflow', (async()=>{assert.ok(await page.locator('html').evaluate(e=>e.scrollWidth<=e.clientWidth+1));})());
  await pass(name+': key data visible without touch', (async()=>{assert.equal(await page.getByText(/49,999円 → 50,000円/).first().isVisible(),true);assert.equal(await page.getByText(/59,999円 → 60,000円/).first().isVisible(),true);})());
  await pass(name+': native details works', (async()=>{const s=page.locator('details > summary').first();await s.click();assert.ok(await s.evaluate(n=>n.parentElement.open));})());
  await pass(name+': control availability truthful', (async()=>{assert.equal(await page.locator('#interactive').isVisible(),js);assert.equal(await page.locator('#fallback').isVisible(),!js);})());
  if(js){
   const run=async(mode,budget,fault)=>{await page.locator('#mode').selectOption(mode);await page.locator('#budget').selectOption(String(budget));await page.locator('#fault').selectOption(fault);await page.locator('#run').click();};
   const vis=page.locator('#visible'), ticket=async()=>JSON.parse(await page.locator('#trace').textContent());
   await pass(name+': four threshold controls', (async()=>{for(const [budget,count,format] of [[49999,1,'文章'],[50000,1,'複合UI'],[59999,1,'複合UI'],[60000,2,'複合UI']]){await run('模擬AI',budget,'');const e=(await ticket()).at(-1);assert.equal(e.eligible.length,count);assert.equal(e.format,format);assert.match(await vis.innerText(),new RegExp(format));}})());
   await pass(name+': true result retention with explicit verified target', (async()=>{await run('固定GUI',49999,'');const old=await vis.innerText();assert.match(old,/49,999円|49999円/);assert.match(old,/固定GUI/);await run('模擬AI',60000,'identity');assert.equal(await vis.innerText(),old);const e=(await ticket()).at(-1);assert.equal(e.identity,'MISMATCH');assert.equal(e.verification,'FAIL');})());
   await pass(name+': retry original failed target despite selection edits', (async()=>{const original=(await ticket()).at(-1);await page.locator('#mode').selectOption('条件GUI');await page.locator('#budget').selectOption('50000');await page.locator('#retry').click();const events=await ticket();assert.equal(events.at(-2).retryOf,original.operationId);assert.equal(events.at(-1).mode,'模擬AI');assert.equal(events.at(-1).budget,60000);assert.match(await vis.innerText(),/60,000円|60000円/);})());
  }
  await ctx.close();
 }
 await browser.close();
}
console.log(JSON.stringify({count:checks.length,checks},null,2));})().catch(e=>{console.log(JSON.stringify({checked:checks.length,error:String(e),last:checks.at(-1)}));process.exit(1)});
