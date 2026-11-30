'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../..');
const libraryPath = '/docs/research/r2a/index.html';
const galleryPath = '/apps/v11/index.html';
const pageRoot = 'docs/research/r2a';
const catalogRoot = 'docs/research/r1';
const oracleScript = path.join(__dirname, 'independent_oracle.py');
const oracle = () => JSON.parse(execFileSync('python3', [oracleScript], { encoding: 'utf8' }));
const keyOf = c => [c.engine, c.width, c.theme, c.zoom].join('-');
const matrix = ['chromium', 'webkit'].flatMap(engine =>
  ['light', 'dark'].flatMap(theme => [375, 390, 1280].map(width => ({engine, theme, width, zoom:1})))
    .concat({engine, theme:'dark', width:375, zoom:2}));
const exec = (...args) => execFileSync('git', args, { cwd:root, encoding:'utf8' }).trim();
const hash = b => createHash('sha256').update(b).digest('hex');
const order = (a,b) => a < b ? -1 : a > b ? 1 : 0;

class ViewMismatch extends Error {}
function checkCounts(rows, expected, denominator) {
  const got = Object.create(null);
  for (const row of rows) {
    if (!row.id || Object.hasOwn(got,row.id) || !/^\d+$/.test(row.count)) throw new ViewMismatch('invalid displayed row: ' + JSON.stringify(row));
    const count = Number(row.count);
    got[row.id] = count;
    const ratio = denominator ? (count * 100 / denominator).toFixed(1) + '%' : '—（対象展示なし）';
    if (row.share !== ratio) throw new ViewMismatch('ratio differs for ' + row.id + ': ' + row.share + ' != ' + ratio);
  }
  if (JSON.stringify(Object.entries(got).sort()) !== JSON.stringify(Object.entries(expected).sort()))
    throw new ViewMismatch('rendered counts differ from independent R1 source: ' + JSON.stringify(got));
}

const readCards = p => p.locator('#components [data-component-id]').evaluateAll(els => els.map(el => ({
  id:el.dataset.componentId, count:el.querySelector('[data-usage]')?.textContent.trim() ?? '',
  share:el.querySelector('[data-share]')?.textContent.trim() ?? '',
})));
const state = (p, name) => p.locator('#load-status[data-state="' + name + '"]').waitFor({state:'visible'});
const ids = async p => (await readCards(p)).map(row => row.id);
const assertViewport = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), 'no document-level horizontal overflow');
const galleryRows = p => p.locator('#gallery article[data-id]').evaluateAll(els => els.map(el => ({
   id:Number(el.dataset.id), name:el.querySelector('h2').textContent,
   category:el.querySelector('small').textContent.split(' / ')[0],
})));
const rootFiles = () => exec('ls-files').split('\n').filter(f =>
  (f.startsWith(pageRoot + '/') && /\.(?:html|mjs|css)$/.test(f))
  || (f.startsWith(catalogRoot + '/') && /\.(?:json|jsonl)$/.test(f))
  || (/^apps\/v11\/[^/]+\.(?:html|js|css)$/.test(f))
);
function serve(files) {
  // Never serve arbitrary local paths, excluded history, or non-GET methods.
  const allow = new Set(files.map(f => '/' + f));
  return http.createServer((req,res) => {
    const u = new URL(req.url,'http://localhost'), pathname=u.pathname;
    if (req.method !== 'GET' || !allow.has(pathname)) return res.writeHead(404).end();
    const file = path.join(root,pathname);
    const ext = path.extname(file);
    const mimetype = { '.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html', '.css':'text/css', '.json':'application/json', '.jsonl':'text/plain' }[ext];
    fs.readFile(file,(error,b) => {
      if(error) return res.writeHead(500).end();
      res.writeHead(200, {'Content-Type':mimetype+'; charset=utf-8','Content-Length':b.length,'Cache-Control':'no-store'}).end(b);
    });
  });
}
const initial = (base, c) => base+libraryPath;
const track = (p,row,origin) => {
  const actual = [];
  p.on('request', req => {const url = new URL(req.url()); if (url.origin !== origin) actual.push(url.href);});
  p.on('pageerror', error => row.pageErrors.push(String(error)));
  p.on('console', msg => {if (msg.type()==='error') row.consoleErrors.push(msg.text());});
  p.on('close', () => row.externalRequests.push(...actual));
  return p.route('**/*', route => new URL(route.request().url()).origin===origin ? route.continue() : route.abort());
};
async function screenshot(p,row,out,label) {
  const name = keyOf(row) + '-' + label + '.png';
  const b = await p.screenshot({path:path.join(out,name)});
  row.screenshots.push({name,bytes:b.length,sha256:hash(b)});
}
const enlarge = p => p.addStyleTag({content:'html { font-size: 200% !important; }'});
const fontSizes = (p, selectors) => p.evaluate(keys => Object.fromEntries(keys.map(k => {
  const element = document.querySelector(k);
  if (!element || !element.getClientRects().length) throw new Error('No visible font probe: ' + k);
  return [k, parseFloat(getComputedStyle(element).fontSize)];
})), selectors);
async function verifyEnlargedText(p, selectors, previousStyle = null) {
  if (previousStyle) await previousStyle.evaluate(element => element.remove());
  const normal = await fontSizes(p, selectors);
  const style = await enlarge(p);
  const enlarged = await fontSizes(p, selectors);
  for (const selector of selectors) {
    assert.ok(Number.isFinite(normal[selector]) && normal[selector] > 0, 'invalid computed font at ' + selector);
    assert.ok(Math.abs(enlarged[selector] / normal[selector] - 2) <= .03,
      'not a 2× computed text size at ' + selector + ': ' + normal[selector] + ' → ' + enlarged[selector]);
  }
  return {style, measure:{normal,enlarged}};
}
async function matchGalleryTheme(p,c) {
  if (c.theme === 'light' && !(await p.locator('body').evaluate(el => el.classList.contains('light'))))
    await p.locator('#theme').click();
}
async function exercise(context, origin, c, totals, summary, row, out, expected) {
  const p = await context.newPage();
  p.setDefaultTimeout(6000);
  await track(p,row,origin);
  const url = initial(origin,c);
  await p.goto(url);
  await state(p,'ready');
  let zoomStyle;
  if (c.zoom === 2) {
    const z = await verifyEnlargedText(p,['h1','#components h3 a','#components [data-usage]','#query','#observation','#sort','#clear']);
    zoomStyle = z.style;
    row.checks.zoom = {method:'CSS root 200%; actual computed element text, not native zoom', overview:z.measure};
  }
  assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),c.theme);
  const keys = {
    'basic-definitions':totals.definitions.basic, 'basic-observed':totals.observedKinds.basic,
    'basic-zero':totals.definitions.basic - totals.observedKinds.basic, exhibits:totals.exhibits,
    version:'v' + summary.catalogVersion, baseline:summary.baseline,
  };
  for(const [key,v] of Object.entries(keys)) assert.equal((await p.locator('#summary [data-stat="'+key+'"]').textContent()).trim(),String(v),key);
  const updated = (await p.locator('#summary [data-stat="updated"]').textContent()).trim();
  assert.match(updated,/^\d{4}-\d{2}-\d{2}$|^UNKNOWN（更新日未確認）$/);
  const computed = await readCards(p);
  checkCounts(computed,totals.usage.basic,totals.exhibits);
  row.checks.initialCounts = computed;
  row.checks.updated = updated;
  await assertViewport(p);
  if(c.zoom===1 && c.theme==='dark' && [375,1280].includes(c.width)) await screenshot(p,row,out,'library');
  if (c.width === 1280) {
    await p.setViewportSize({width:768,height:900});
    await assertViewport(p);
    await p.setViewportSize({width:1280,height:900});
  }
  const search = p.locator('#query');
  await search.focus();
  assert.equal(await search.evaluate(el => el === document.activeElement),true);
  assert.equal(await search.evaluate(el => Boolean(el.labels?.length || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'))),true);
  await p.keyboard.type('progress-control');
  assert.deepEqual(await ids(p),['progress-control']);
  await search.fill('STATUS TEXT');
  assert.deepEqual(await ids(p),['status-text']);
  await search.fill('not-a-real-thing-r2a');
  assert.deepEqual(await ids(p),[]);
  assert.equal(await p.locator('#no-results').isVisible(),true);
  await p.locator('#clear').press('Enter');
  assert.equal(await search.inputValue(),'');
  assert.equal((await ids(p)).length,totals.definitions.basic);
  await p.locator('#observation').selectOption('zero');
  assert.deepEqual(await ids(p),['link']);
  await p.locator('#components [data-component-id="link"] a').press('Enter');
  const zeroTitle = p.locator('#detail-title');
  await zeroTitle.waitFor();
  assert.match(await zeroTitle.innerText(),/link/i);
  assert.equal(await zeroTitle.evaluate(el => el===document.activeElement),true);
  assert.equal(await p.locator('#detail [data-exhibit-id]').count(),0);
  assert.match(await p.locator('#detail').innerText(),/0件/);
  await p.locator('#list-back').press('Enter');
  await state(p,'ready');
  assert.equal(await p.locator('#components [data-component-id=link] a').evaluate(el=>el===document.activeElement),true);
  await p.locator('#observation').selectOption('observed');
  assert.equal((await ids(p)).length,totals.observedKinds.basic);
  assert.ok(!(await ids(p)).includes('link'));
  await p.locator('#observation').selectOption('all');
  await p.locator('#sort').selectOption('usage');
  const descending = (await readCards(p)).map(x => Number(x.count));
  assert.deepEqual(descending,descending.slice().sort((a,b)=>b-a));
  await p.locator('#sort').selectOption('name');
  const byName = await p.locator('#components [data-component-id] a').allTextContents();
  assert.equal(byName.length,totals.definitions.basic);
  assert.deepEqual(byName,byName.slice().sort((a,b)=>a.localeCompare(b,'en')));
  const button = p.locator('#components [data-component-id=button] a');
  await button.focus();
  await p.keyboard.press('Enter');
  const title = p.locator('#detail-title');
  await title.waitFor();
  assert.match(await title.innerText(),/button/i);
  assert.equal(await title.evaluate(el => el===document.activeElement),true);
  await assertViewport(p);
  if (c.zoom === 2) {
    const z = await verifyEnlargedText(p,['#detail-title','#detail-body .facts dt','#detail-exhibits li > a'],zoomStyle);
    row.checks.zoom.detail = z.measure;
    await assertViewport(p);
  }
  const show = (await p.locator('#detail [data-exhibit-id]').evaluateAll(els => els.map(x=>Number(x.dataset.exhibitId)))).sort((a,b)=>a-b);
  assert.deepEqual(show,expected.byKind.basic.button);
  if(c.zoom===1 && c.theme==='dark' && [375,1280].includes(c.width)) await screenshot(p,row,out,'button-detail');
  // Actual same-origin link click, not a synthetic transition or forced URL.
  const exhibitId = expected.byKind.basic.button[0];
  const used = p.locator('#detail [data-exhibit-id="'+exhibitId+'"]');
  const trigger = used.locator('details > summary');
  await trigger.press('Enter');
  assert.equal(await trigger.evaluate(el=>el.parentElement.open),true);
  const facts = await used.locator('[data-confirmation-state]').evaluateAll(els=>els.map(el=>el.dataset.confirmationState));
  for (const expectedState of ['SOURCE_READ','UNKNOWN','NOT_TESTED','N/A','HYPOTHESIS']) assert.ok(facts.includes(expectedState),expectedState);
  assert.match(await used.innerText(), /固定時のSHA-256: [0-9a-f]{64}/);
  await assertViewport(p);
  const exhibitLink = used.locator(':scope > a');
  await exhibitLink.click();
  await p.waitForURL('**'+galleryPath+'#exhibit-'+exhibitId);
  await p.locator('#exhibit-'+exhibitId).waitFor();
  await matchGalleryTheme(p,c);
  const gallery = await galleryRows(p);
  assert.deepEqual(gallery,expected.registry,'all existing visible exhibit identities');
  await p.locator('#search').fill(String(exhibitId).padStart(3,'0'));
  assert.equal(await p.locator('#gallery article[data-id="'+exhibitId+'"]').count(),1);
  await p.goBack();
  await state(p,'ready');
  await p.locator('#detail-title').waitFor();
  assert.match(await p.locator('#detail-title').innerText(),/button/i);
  row.checks.galleryRoundTrip = exhibitId;
  row.checks.galleryCount = gallery.length;
  row.checks.clipped = false;
  row.checks.filterSortKeyboard = true;

  // Re-open an unfiltered view, then intentionally falsify one visible value.
  await p.goto(url);
  await state(p,'ready');
  const count = p.locator('[data-component-id="button"] [data-usage]');
  await count.evaluate(el => {el.textContent = String(Number(el.textContent)+1);});
  const falsified = await readCards(p);
  assert.throws(() => checkCounts(falsified,totals.usage.basic,totals.exhibits),ViewMismatch);
  row.checks.oracleRejectsCorruptDom = true;
  await p.close();
  // Hold back the summary to prove loading status before intentionally providing broken data.
  const z = await context.newPage();
  z.setDefaultTimeout(6000);
  await track(z,row,origin);
  let release;
  const gate = new Promise(resolve => {release = resolve;});
  let pending;
  const routeEntered = new Promise(resolve => {pending = resolve;});
  await z.route('**/catalog/summary.json',async route => {
    pending();
    await gate;
    const bad = structuredClone(summary);
    bad.usage.basic.button += 1;
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(bad)});
  });
  try {
    await z.goto(url,{waitUntil:'domcontentloaded'});
    await Promise.race([routeEntered,new Promise((_, reject)=>{const timer=setTimeout(()=>reject(new Error('catalog was not requested')),6000);timer.unref();})]);
    await state(z,'loading');
  } finally {release();}
  await state(z,'error');
  assert.equal((await ids(z)).length,0);
  row.checks.loadingThenCorruptSummary = true;
  await z.close();

  const corrupt = await context.newPage();
  corrupt.setDefaultTimeout(6000);
  await track(corrupt,row,origin);
  const shardFile = rootFiles().find(f => f.startsWith(catalogRoot+'/catalog/001-') && f.endsWith('.jsonl'));
  assert.ok(shardFile);
  await corrupt.route('**/'+shardFile,route=>{
    const original = fs.readFileSync(path.join(root,shardFile),'utf8');
    const tampered = aggregateNeutralTamper(original);
    return route.fulfill({status:200,contentType:'text/plain; charset=utf-8',body:tampered});
  });
  await corrupt.goto(url);
  await state(corrupt,'error');
  assert.match(await corrupt.locator('#load-status').innerText(),/SHA-256/);
  assert.equal(await corrupt.locator('#summary').isVisible(),false);
  assert.equal((await ids(corrupt)).length,0);
  row.checks.aggregateNeutralCorruptionRejected = true;
  await corrupt.close();

  const e = await context.newPage();
  e.setDefaultTimeout(6000);
  await track(e,row,origin);
  const empty = structuredClone(summary);
  empty.sourcePartitions = [];
  for (const key of ['exhibits','legacyCategories','unclassified','exhibitsWithUnknowns','unknownFields','relations','containsRelations','sharedKeyRelations','visualizeExhibits']) empty[key]=0;
  for (const key of Object.keys(empty.coverage)) empty.coverage[key]=0;
  for (const key of Object.keys(empty.observedKinds)) empty.observedKinds[key]=0;
  for (const group of Object.values(empty.usage)) for(const key of Object.keys(group)) group[key]=0;
  // Synthetic-only empty release: interception is inside this isolated Playwright
  // context. The application itself offers no release override or browser query.
  const originalRelease = (await import('../../../docs/research/r2a/release.mjs')).R1_RELEASE;
  const releaseFixture = structuredClone(originalRelease);
  releaseFixture.files = Object.fromEntries(Object.entries(releaseFixture.files).filter(([file])=>!file.endsWith('.jsonl')));
  const emptyBody = JSON.stringify(empty);
  const releasedSummary = releaseFixture.files['catalog/summary.json'];
  releasedSummary.bytes = Buffer.byteLength(emptyBody);
  releasedSummary.sha256 = hash(emptyBody);
  releasedSummary.gitBlob = createHash('sha1').update('blob '+releasedSummary.bytes+'\0').update(emptyBody).digest('hex');
  await e.route('**/release.mjs',route=>route.fulfill({status:200,contentType:'text/javascript',
    body:'export const R1_RELEASE = '+JSON.stringify(releaseFixture)+';'}));
  await e.route('**/catalog/summary.json',route=>route.fulfill({status:200,contentType:'application/json',body:emptyBody}));
  await e.goto(url);
  await state(e,'empty');
  const total = (await e.locator('#summary [data-stat="exhibits"]').textContent()).trim();
  assert.equal(total,'0');
  checkCounts(await readCards(e),Object.fromEntries(Object.keys(totals.usage.basic).map(k=>[k,0])),0);
  assert.equal(await e.locator('#no-results').isVisible(),false);
  row.checks.emptyIsNotErrorOrNoSearchResults = true;
  await e.close();
}
const checks = ['initialCounts','updated','galleryRoundTrip','galleryCount','clipped','filterSortKeyboard','oracleRejectsCorruptDom','loadingThenCorruptSummary','aggregateNeutralCorruptionRejected','emptyIsNotErrorOrNoSearchResults'];
function audit(report, expectedMatrix = matrix) {
  assert.equal(report.results.length,expectedMatrix.length);
  assert.deepEqual(report.results.map(keyOf).slice().sort(order),expectedMatrix.map(keyOf).slice().sort(order));
  for (const r of report.results) {
    assert.equal(r.status,'PASS',keyOf(r)+': '+r.error);
    for (const k of checks) assert.ok(Object.hasOwn(r.checks,k),keyOf(r)+' missing '+k);
    if (r.zoom === 2) {
      assert.equal(Object.keys(r.checks.zoom.overview.enlarged).length,7);
      assert.equal(Object.keys(r.checks.zoom.detail.enlarged).length,3);
    }
    for (const k of ['pageErrors','consoleErrors','externalRequests','cleanupErrors']) assert.deepEqual(r[k],[]);
  }
}
function aggregateNeutralTamper(original) {
  const nl = original.indexOf('\n');
  assert.ok(nl >= 0,'control needs a first JSONL record');
  const row = JSON.parse(original.slice(0,nl));
  assert.equal(row.name,'Primary');
  assert.equal(row.source.template.path,'apps/v11/index.html');
  const tamperedRow = original.slice(0,nl)
    .replace('"name":"Primary"','"name":"NotReal"')
    .replace('"template":{"path":"apps/v11/index.html"','"template":{"path":"apps/v11/ghost.html"')
    .replace(row.source.template.blobSha256,'f'.repeat(64));
  const updated = JSON.parse(tamperedRow);
  assert.equal(updated.name,'NotReal');
  assert.equal(updated.source.template.path,'apps/v11/ghost.html');
  assert.equal(updated.source.template.blobSha256,'f'.repeat(64));
  assert.deepEqual(updated.classification,row.classification);
  assert.deepEqual(updated.relations,row.relations);
  const tampered = tamperedRow + original.slice(nl);
  assert.notEqual(tampered,original);
  assert.equal(Buffer.byteLength(tampered),Buffer.byteLength(original),'neutral variant must preserve manifest size');
  return tampered;
}

async function main() {
  const pmod = process.env.PLAYWRIGHT_MODULE ?? path.join(root,'apps/v11/node_modules/playwright');
  const version = require(pmod+'/package.json').version;
  assert.equal(version,'1.56.1');
  const pw = require(pmod);
  const engine = process.env.LOCAL_ENGINE;
  if (process.env.GITHUB_ACTIONS && engine) throw Error('Official matrix may not be reduced');
  if(engine && !['chromium','webkit'].includes(engine)) throw Error('Invalid LOCAL_ENGINE');
  const chosen = matrix.filter(c=>!engine||c.engine===engine);
  const out = path.resolve(process.env.EVIDENCE_DIR || '.work/r2a-browser');
  fs.mkdirSync(out,{recursive:true});
  const files = rootFiles();
  const expected = oracle();
  const summary = JSON.parse(fs.readFileSync(path.join(root,catalogRoot,'catalog/summary.json'),'utf8'));
  const head = exec('rev-parse','HEAD'), tree = exec('rev-parse','HEAD^{tree}');
  if (process.env.EXPECTED_HEAD) assert.equal(head,process.env.EXPECTED_HEAD);
  const report = {head,tree,source:Object.fromEntries(files.map(f=>[f,hash(fs.readFileSync(path.join(root,f)))])),
    run:process.env.GITHUB_RUN_ID??null, attempt:process.env.GITHUB_RUN_ATTEMPT??null, playwright:version,node:process.version,results:[]};
  const save = () => fs.writeFileSync(path.join(out,'r2a-browser-results.json'),JSON.stringify(report,null,2)+'\n');
  const server = serve(files);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const origin='http://127.0.0.1:'+server.address().port;
  try {
    for (const c of chosen) {
      const row = {...c,status:'INCOMPLETE',checks:{},pageErrors:[],consoleErrors:[],externalRequests:[],cleanupErrors:[],screenshots:[]};
      report.results.push(row);
      let browser,context;
      try {
        browser = await pw[c.engine].launch({headless:true,timeout:15000});
        row.browserVersion = browser.version();
        context = await browser.newContext({viewport:{width:c.width,height:900},colorScheme:c.theme,hasTouch:c.zoom===2,
          reducedMotion:c.zoom===2?'reduce':'no-preference',serviceWorkers:'block'});
        await exercise(context,origin,c,expected.counts,summary,row,out,expected);
        row.status='PASS';
      } catch (error) {row.status='FAIL';row.error=String(error.stack??error);}
      finally {
        if(context) await context.close().catch(e=>row.cleanupErrors.push(String(e)));
        if(browser) await browser.close().catch(e=>row.cleanupErrors.push(String(e)));
        if (row.consoleErrors.length||row.pageErrors.length||row.externalRequests.length||row.cleanupErrors.length) row.status='FAIL';
        save();
      }
    }
  } finally {server.closeAllConnections();await new Promise(resolve=>server.close(resolve));save();}
  console.log(JSON.stringify(report.results.map(r=>({key:keyOf(r),status:r.status,error:r.error,consoleErrors:r.consoleErrors,pageErrors:r.pageErrors})),null,2));
  audit(report,chosen);
}
module.exports={aggregateNeutralTamper,audit,checkCounts,keyOf,matrix,ViewMismatch};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
