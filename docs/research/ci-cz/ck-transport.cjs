const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),https=require('node:https'),{pathToFileURL}=require('node:url'),pw=require(process.env.PW_MODULE||'../yama-work/repo/node_modules/playwright');
const files=Object.fromEntries(fs.readdirSync('preview-inputs').filter(x=>x.endsWith('.html')).map(n=>[(n.startsWith('IUM-R4-')?'r4':'r5')+(n.includes('対策版')?'-new':'-old'),path.resolve('preview-inputs',n)]));
const route=(q,r)=>{const n=q.url.slice(1); if(n==='back'){r.setHeader('content-type','text/html; charset=utf-8');return r.end('<!doctype html><h1>戻る対照</h1>')} if(!Object.hasOwn(files,n)){r.statusCode=404;return r.end('not found')}r.setHeader('content-type','text/html; charset=utf-8');r.end(fs.readFileSync(files[n]))};
const start=s=>new Promise(resolve=>s.listen(0,'127.0.0.1',()=>resolve(s.address().port)));
(async()=>{
 const h=http.createServer(route),s=https.createServer({key:fs.readFileSync(process.env.CK_KEY),cert:fs.readFileSync(process.env.CK_CERT)},route);
 const hp=await start(h),sp=await start(s);
 try{
 const results=[];
 for(const engine of ['chromium','webkit']){
  const base=path.resolve(process.env.BROWSER_BASE||'../yama-work/run-browser');
  const browser=await pw[engine].launch({executablePath:path.join(base,engine==='chromium'?'chromium':'webkit-2336/pw_run.sh'),...(engine==='chromium'?{args:['--no-sandbox']}:{})});
  for(const transport of ['file','http','https']) for(const javaScriptEnabled of [true,false]){
   const p=await browser.newPage({viewport:{width:390,height:760},hasTouch:true,javaScriptEnabled,ignoreHTTPSErrors:transport==='https'});
   p.setDefaultTimeout(6000);
   for(const [id,f] of Object.entries(files)){
    const r4=id.startsWith('r4'),revised=id.endsWith('-new');
    const baseurl=transport==='http'?'http://127.0.0.1:'+hp+'/'+'' : transport==='https'?'https://127.0.0.1:'+sp+'/':'';
    const back=baseurl?baseurl+'back':pathToFileURL(path.resolve('back.html')).href;
    const tested=baseurl?baseurl+id:pathToFileURL(f).href;
    const err=[];const fail=e=>err.push(e.message);p.on('pageerror',fail);
    await p.goto(back);const resp=await p.goto(tested); console.error(engine,transport,javaScriptEnabled,id,resp?.status(),await p.title());const el=p.locator(r4?'#compare-case':'#budget');
    if(javaScriptEnabled&&r4){await el.selectOption('duplicate');await p.locator('#compare-first').tap();assert.match(await p.locator('#compare-diff').innerText(),/段階 4/)}
    if(javaScriptEnabled&&!r4){await el.fill(revised?'４９９９９':'49999');for(const key of ['edit','preview','confirm'])await p.locator('#'+key).tap();assert.equal(JSON.parse(await p.locator('#state').textContent()).accepted.fields.budget,49999)}
    if(!javaScriptEnabled){if(revised){assert.equal(await el.isVisible(),false);assert.ok(await p.locator('#preview-notice').isVisible())}else if(r4)assert.equal(await p.locator('#compare-case option').count(),0);else{assert.ok(await el.isVisible());assert.equal(await p.locator('#state').innerText(),'')}}
    assert.deepEqual(err,[]);p.off('pageerror',fail);
    await p.goBack();await p.getByRole('heading',{name:'戻る対照'}).waitFor();
    results.push({engine,transport,javaScriptEnabled,id,ok:true});
   }
   await p.close();
  }
  await browser.close();
 }
 console.log(JSON.stringify({checks:results.length,results,tls:'loopback self-signed, certificate errors bypassed only in the test browser; not trusted HTTPS/iPhone'},null,2));
 }finally{h.close();s.close()}
})().catch(e=>{console.error(e);process.exit(1)});
