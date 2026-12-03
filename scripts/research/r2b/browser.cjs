'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const root=path.resolve(__dirname,'../../..');
const evidence=path.resolve(process.env.EVIDENCE_DIR || '.work/r2b-evidence');
const read=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const files=new Set(read('ls-files').split('\n').filter(x=>
  /^docs\/research\/r(?:1|2a|2b)\/.*\.(?:m?js|html|css|jsonl?)$/.test(x) ||
  /^apps\/v11\/[^/]+\.(?:js|html|css)$/.test(x)).map(x=>'/'+x));
const oracle=JSON.parse(execFileSync('python3',[path.join(__dirname,'oracle.py')],{encoding:'utf8'}));
const types={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.jsonl':'text/plain'};
const server=http.createServer((req,res)=>{
  const {pathname}=new URL(req.url,'http://localhost');
  if(req.method!=='GET'||!files.has(pathname))return res.writeHead(404).end();
  try {
    const bytes=fs.readFileSync(path.join(root,pathname));
    res.writeHead(200,{'Content-Type':types[path.extname(pathname)]+'; charset=utf-8','Cache-Control':'no-store'}).end(bytes);
  }catch{return res.writeHead(500).end();}
});
const engineList=process.env.LOCAL_ENGINE?[process.env.LOCAL_ENGINE]:['chromium','webkit'];
const matrix=engineList.flatMap(engine=>['light','dark'].flatMap(theme=>[375,390,1280].map(width=>({engine,theme,width,scale:1}))).concat({engine,theme:'dark',width:375,scale:2}));
const pagePath='/docs/research/r2b/index.html';
const received=[];
const check=b=>{assert.ok(b);};
const state=(p,state)=>p.locator(`#status[data-state="${state}"]`).waitFor();
const matter=p=>p.locator('#projection button[data-edge]').evaluateAll(els=>Object.fromEntries(els.map(e=>[e.dataset.edge,e.dataset.evidence.split(',').filter(Boolean).map(Number)])));
function sameEdges(edges,nodes,selected=()=>true) {
  const have=new Set(nodes);
  const wanted=Object.fromEntries(Object.entries(oracle.edges).filter(([id])=>selected(id)&&id.split('|').slice(1).every(n=>have.has(n))));
  assert.deepEqual(edges,wanted);
}
async function screenshot(p,result,label){
  const name=[result.engine,result.width,result.theme,result.scale,label].join('-')+'.png';
  const body=await p.screenshot({path:path.join(evidence,name)});
  result.screenshots.push({name,bytes:body.length,sha256:createHash('sha256').update(body).digest('hex')});
}
async function perCondition(browser,base,config){
  const result={...config,status:'FAIL',steps:[],screenshots:[],errors:[],outside:[]};
  received.push(result);
  const context=await browser.newContext({viewport:{width:config.width,height:config.width>400?910:820},colorScheme:config.theme,reducedMotion:'reduce'});
  try{
    await context.route('**/*',r=>new URL(r.request().url()).origin===base ? r.continue() : (result.outside.push(r.request().url()),r.abort()));
    const p=await context.newPage();
    p.on('requestfailed',r=>result.requestFailure = [...(result.requestFailure??[]),{url:r.url(),reason:r.failure()?.errorText}]);
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>result.errors.push(String(e)));
    await p.goto(base+pagePath);
    if(config.scale===2)await p.addStyleTag({content:'html {font-size:200%!important}'});
    await state(p,'ready');
    await p.locator('#larger').click();
    await p.locator('#smaller').click();
    assert.equal(await p.locator('#zoom-value').textContent(),'100%');
    const graphNodes=await p.locator('.plot-node').evaluateAll(els=>els.map(e=>e.dataset.node));
    assert.deepEqual([...graphNodes].sort(),oracle.depths['exhibit:132'][0]);
    const graphEdges=await matter(p);
    sameEdges(graphEdges,graphNodes);
    const lines=await p.locator('.plot-edge').evaluateAll(els=>Object.fromEntries(els.map(el=>[el.dataset.id,el.dataset.evidence.split(',').map(Number)])));
    assert.deepEqual(lines,graphEdges);
    result.steps.push('initial graph + source and DOM equality');
    check(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
    if(config.scale===2)check(await p.locator('.plot-node').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=32));
    check(await p.evaluate(()=>matchMedia('(prefers-reduced-motion:reduce)').matches));
    await p.locator('.stage').scrollIntoViewIfNeeded();
    await screenshot(p,result,'graph');
    await p.locator('#view').click();
    assert.deepEqual(await matter(p),graphEdges);
    assert.deepEqual((await p.locator('.node-list [data-node]').evaluateAll(els=>els.map(e=>e.dataset.node))).sort(),[...graphNodes].sort());
    await p.locator('#projection').scrollIntoViewIfNeeded();
    await screenshot(p,result,'list');
    result.steps.push('list equivalence + narrow/zoom/reduce');
    const share=p.locator('[data-edge="shares-key|composite:chart|composite:table"]');
    await share.click();
    assert.deepEqual(await p.locator('#detail [data-exhibit]').evaluateAll(els=>els.map(e=>[e.dataset.exhibit,e.dataset.status])),[['132','SOURCE_PROBED'],['139','SOURCE_PROBED']]);
    check((await p.locator('#detail').textContent()).includes('t.id'));
    check((await p.locator('#detail').textContent()).includes('r.id'));
    check((await p.locator('#detail details').first().textContent()).includes('SHA-256'));
    await p.locator('#detail details summary').first().click();
    await screenshot(p,result,'evidence');
    result.steps.push('original evidence for both key relationships');
    await p.locator('.node-list [data-node="composite:table"]').focus();
    await p.keyboard.press('Enter');
    check((await p.locator('#view-title').textContent()).includes('Table'));
    assert.equal(await p.evaluate(()=>document.activeElement.id),'view-title');
    await screenshot(p,result,'reverse');
    await p.locator('.filters > summary').click();
    await p.locator('#tag').selectOption('time');
    await p.locator('#kind').selectOption('shares-key');
    assert.deepEqual(await matter(p),{'shares-key|composite:chart|composite:table':[132]});
    await p.goBack();
    assert.equal(await p.locator('#tag').inputValue(),'time');
    assert.equal(await p.locator('#kind').inputValue(),'');
    await p.locator('#back').click();
    check((await p.locator('#view-title').textContent()).includes('132'));
    assert.equal(await p.locator('#tag').inputValue(),'');
    await p.locator('#depth').selectOption('2');
    const bounded=await p.locator('#count').textContent();
    check(/省略 [1-9]/.test(bounded));
    await p.locator('#expand').click();
    assert.notEqual(await p.locator('#count').textContent(),bounded);
    await p.locator('#collapse').click();
    assert.equal(await p.locator('#count').textContent(),bounded);
    result.steps.push('keyboard re-center, back, graph depth, bounded expansion, evidence filtering');
    await p.locator('#overall').click();
    assert.equal(await p.locator('#projection details[data-category]').count(),11);
    assert.equal(await p.locator('#projection [data-node]').count(),171);
    await screenshot(p,result,'overview');
    await p.locator('#query').fill('basic:link');
    await p.locator('#matches [data-node="basic:link"]').click();
    check((await p.locator('#detail').textContent()).includes('0 件'));
    assert.deepEqual(await matter(p),{});
    assert.equal(await p.locator('#detail a').getAttribute('href'),'../r2a/index.html?component=link');
    // Isolate cross-document round trips from the multi-step History API
    // scenario above: test each route on a fresh page, with the state in its URL.
    const round=await context.newPage();
    await round.goto(base+pagePath+'?center=basic%3Alink&tag=time&mode=list');
    await state(round,'ready');
    await round.locator('#detail a').click();
    await round.locator('#load-status[data-state=ready]').waitFor({timeout:15000});
    await round.goBack();
    await state(round,'ready');
    check((await round.locator('#detail').textContent()).includes('0 件'));
    assert.equal(await round.locator('#tag').inputValue(),'time');
    await round.close();
    const existing=await context.newPage();
    await existing.goto(base+pagePath+'?tag=time');
    await state(existing,'ready');
    await existing.locator('#detail a').click();
    assert.equal(new URL(existing.url()).hash,'#exhibit-132');
    await existing.goBack();
    await state(existing,'ready');
    check((await existing.locator('#view-title').textContent()).includes('132'));
    assert.equal(await existing.locator('#tag').inputValue(),'time');
    await existing.close();
    result.steps.push('11-category overview, isolated node, R2-A and existing exhibit round trips');
    const corrupt=await context.newPage();
    await corrupt.route('**/001-028.jsonl',r=>r.fulfill({status:200,body:'{"corrupted":true}'}));
    await corrupt.goto(base+pagePath);
    await state(corrupt,'error');
    check(!(await corrupt.locator('#app').isVisible()));
    await corrupt.close();
    result.steps.push('tampered source rejected without graph');
    assert.deepEqual(result.errors,[]);
    assert.deepEqual(result.outside,[]);
    result.status='PASS';
  }catch(e){result.failure=String(e?.stack??e);throw e;}
  finally{await context.close();}
}
(async()=>{
  fs.mkdirSync(evidence,{recursive:true});
  const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright');
  await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const base='http://127.0.0.1:'+server.address().port;
  for(const engine of engineList){
    let browser;
    try{
      const options=engine==='chromium'&&process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{};
      browser=await pw[engine].launch(options);
      for(const config of matrix.filter(x=>x.engine===engine))await perCondition(browser,base,config);
    }finally{await browser?.close();}
  }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{
  server.close();
  fs.writeFileSync(path.join(evidence,'browser.json'),JSON.stringify({conditions:received,expected:matrix.length},null,2)+'\n');
  console.log(JSON.stringify({pass:received.filter(r=>r.status==='PASS').length,expected:matrix.length,evidence}));
});
