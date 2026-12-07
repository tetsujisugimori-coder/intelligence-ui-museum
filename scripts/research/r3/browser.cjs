'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {createServer}=require('node:http');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../../../docs/research');
const outputs=process.env.R3_EVIDENCE;
const approved=new Set(['/r3/','/r3/room.css','/r3/room.mjs','/r3/lab.mjs','/r2d/rules.mjs','/r2e/protocol.mjs','/favicon.ico']);
const types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css'};
const server=createServer(async(req,res)=>{
 const name=req.url;if(!approved.has(name)||req.method!=='GET'){res.writeHead(404).end();return;}
 if(name==='/favicon.ico'){res.writeHead(204).end();return;}
 const file=path.join(root,name==='\/r3\/'?'r3/index.html':name);try{res.writeHead(200,{'Content-Type':types[path.extname(file)]+'; charset=utf-8'}).end(await fs.readFile(file));}catch{res.destroy();}
});
const matrix=[320,375,1280].flatMap(width=>['light','dark'].map(theme=>[width,theme,1])).concat([[375,'dark',2]]);
async function drive(browser,base,condition) {
 const [width,theme,scale]=condition;const expected=await browser.newPage({viewport:{width,height:920},colorScheme:theme,acceptDownloads:true});
 const page=expected; const extras=[],errors=[],denials=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',message=>{if(message.type()==='error')denials.push(message.text());});
 await page.route('**/*',route=>{const target=new URL(route.request().url());if(target.origin===base&&approved.has(target.pathname)&&!target.search&&route.request().method()==='GET')return route.continue();extras.push(target.href);return route.abort();});
 const l=id=>page.locator('#'+id), t=id=>l(id).textContent(), pick=async id=>l('case').selectOption(id);
 const v=async()=>JSON.parse(await t('states'));
 const input=async n=>l('budget').fill(String(n));const click=async id=>l(id).click();
 const fit=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 try{
  await page.goto(base+'/r3/');await l('case').locator('option').first().waitFor({state:'attached'});
  if(scale===2)await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize),16*scale+'px');
  await fit();assert.match(await t('prices'),/48,000円.*60,000円.*費用不明/); assert.equal((await v()).sent.length,0);
  await pick('P02'); await l('case').focus();await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'budget');
  await input(50000);await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'preview');await page.keyboard.press('Enter');assert.equal((await v()).sent.length,0);
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'confirm');await page.keyboard.press('Space');assert.equal((await v()).accepted.revision,1);assert.match(await t('next'),/標準案/);
  await pick('P03');
  const bars=l('bars').locator('li');
  assert.deepEqual(await bars.allTextContents(),['A 48,000円（予算内） ','B 60,000円（予算内） ']);
  await input(49999);
  assert.deepEqual(await bars.allTextContents(),['A 48,000円（予算内） ','B 60,000円（予算超過） ']);
  assert.equal(await bars.nth(1).locator('meter').getAttribute('aria-label'),'プランB 60,000円（予算超過）');
  await input(0);
  assert.deepEqual(await bars.allTextContents(),['A 48,000円（予算超過） ','B 60,000円（予算超過） ']);
  await input('');
  assert.deepEqual(await bars.allTextContents(),['A 48,000円（予算未確定） ','B 60,000円（予算未確定） ']);
  await click('cancel');
  assert.deepEqual(await bars.allTextContents(),['A 48,000円（予算内） ','B 60,000円（予算内） ']);
  await input(49999);await click('preview');assert.equal((await v()).reevaluated,null);assert.deepEqual((await v()).eligible,['A']);await click('confirm');assert.equal((await v()).reevaluated.selected,'text');assert.equal(await page.evaluate(()=>document.activeElement.id),'selection');await fit();
  await pick('P04');await input(0);assert.deepEqual((await v()).eligible,[]);await click('preview');await input(100);await click('confirm');assert.match(await t('status'),/STALE_PREVIEW/);await click('cancel');assert.equal(await l('budget').inputValue(),'70000');assert.equal((await v()).sent.length,0);
  await pick('P05');for(const [mode,code] of [['normal','MISSING_EVIDENCE'],['missing','MISSING_FIELD'],['type','INVALID_TYPE'],['unit','INVALID_PRICE_OR_UNIT']]){await l('variant').selectOption(mode);assert.match(await t('selection'),new RegExp(code));assert.equal(await l('budget').isVisible(),false);await fit();}
  await pick('P06');await input(48000);await click('preview');await click('confirm');for(const [mode,code] of [['duplicate','DUPLICATE_EVENT'],['stale','STALE_REVISION'],['field','FIELD_NOT_ALLOWED']]){await page.locator(`[data-fault="${mode}"]`).click();assert.match(await t('status'),new RegExp(code));assert.equal((await v()).sent.length,1);}
  await pick('P07');assert.match(await t('prices'),/費用不明/);assert.match(await t('choices'),/EXPLANATION/);assert.match(await t('next'),/模擬受理 0件/);await fit();
  const [download]=await Promise.all([page.waitForEvent('download'),click('download')]);const json=JSON.parse(await fs.readFile(await download.path(),'utf8'));assert.equal(json.experimentId,'P07');assert.equal(json.sent.length,0);assert.equal(json.log[0].stream,'observer');
  assert.deepEqual(extras,[]);assert.deepEqual(errors,[]);assert.deepEqual(denials,[]);
  return {condition,fontPx:scale*16,external:extras,errors,controls:['P01','P02','P03','P04','P05','P06','P07','R3-R01']};
 }finally{await page.close();}
}
async function main(){
 if(outputs)await fs.mkdir(outputs,{recursive:true});
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const git=(arg)=>execFileSync('git',['rev-parse',arg],{encoding:'utf8'}).trim();
 const head=git('HEAD'),tree=git('HEAD^{tree}');
 for(const engine of process.env.LOCAL_ENGINE?[process.env.LOCAL_ENGINE]:['chromium','webkit']){
   const executablePath=process.env[engine.toUpperCase()+'_EXECUTABLE'];
   const browser=await pw[engine].launch(executablePath?{executablePath}:{});
   const record={head,tree,node:process.version,engine,version:browser.version(),platform:process.platform,results:[]};
   try{const exe=executablePath||pw[engine].executablePath();record.launcherSha256=createHash('sha256').update(await fs.readFile(exe)).digest('hex');}catch(e){record.launcherError=e.code;}
   try{for(const condition of matrix){record.results.push(await drive(browser,base,condition));console.log('PASS',engine,...condition);}
    if(outputs) for(const width of [375,1280]){
      const page=await browser.newPage({viewport:{width,height:920}});
      const captureDiagnostics=[];
      page.on('console',m=>{if(m.type()==='error')captureDiagnostics.push(m.text());});
      try {
        await page.goto(base+'/r3/');
        await page.selectOption('#case','P03');
        await page.fill('#budget','49999');
        await page.click('#preview');
        await page.locator('details').first().evaluate(el=>el.open=true);
        await page.screenshot({path:path.join(outputs,`r3-${engine}-${width}.png`),fullPage:true,caret:'initial'});
      } finally {
        record.captureDiagnostics??={};record.captureDiagnostics[width]=captureDiagnostics;
        await page.close();
      }
    }
   }
   catch(e){record.failure=e.stack;throw e;}
   finally{await browser.close();if(outputs)await fs.writeFile(path.join(outputs,engine+'.json'),JSON.stringify(record,null,2)+'\n');}
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
