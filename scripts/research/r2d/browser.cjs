'use strict';
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {readFile} = require('node:fs/promises');
const {once} = require('node:events');
const path = require('node:path');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const checkFreeInput = require('./check-free-input.cjs');
const files = new Map([
  ['/','index.html'],['/index.html','index.html'],['/room.mjs','room.mjs'],['/cases.mjs','cases.mjs'],['/rules.mjs','rules.mjs'],
  ['/free-input.html','free-input.html'],['/free-room.mjs','free-room.mjs'],['/free-rules.mjs','free-rules.mjs'],
]);
const dir = path.resolve(__dirname,'../../../docs/research/r2d');
const server = createServer(async(req,res) => {
  const file = files.get(req.url);
  if (!file) return res.writeHead(404).end();
  const type = file.endsWith('.html') ? 'text/html' : 'text/javascript';
  res.writeHead(200,{'content-type':type+'; charset=utf-8'}).end(await readFile(path.join(dir,file)));
});

async function main() {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin = 'http://127.0.0.1:'+server.address().port;
  for (const engine of process.env.LOCAL_ENGINE ? [process.env.LOCAL_ENGINE] : ['chromium','webkit']) {
    const browser = await playwright[engine].launch();
    try {
      const matrix = [375,390,1280].flatMap(width=>['light','dark'].map(theme=>[width,theme,1]));
      matrix.push([375,'dark',2]);
      for (const [width,theme,scale] of matrix) {
        const page = await browser.newPage({viewport:{width,height:840},colorScheme:theme});
        const unexpected = [];
        page.on('request',request=>{if (!request.url().startsWith(origin+'/')) unexpected.push(request.url());});
        try {
          await page.goto(origin+'/');
          await page.locator('#before li').first().waitFor();
          if (scale===2) await page.addStyleTag({content:':root {font-size:200% !important}'});
          assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), scale * 16 + 'px');
          assert.deepEqual(await page.locator('#before li').evaluateAll(rows=>rows.map(row=>row.dataset.state)),['select','reject','reject']);
          assert.deepEqual(await page.locator('#after li').evaluateAll(rows=>rows.map(row=>row.dataset.state)),['reject','select','reject']);
          await page.locator('#case').focus();
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(()=>document.activeElement.id),'event');
          for (const [id,states] of [
            ['operations',['reject','reject','select']],
            ['missing-limit',['hold','hold','hold']],
            ['fallback',['reject','hold','hold']],
          ]) {
            await page.locator('#case').selectOption(id);
            assert.deepEqual(await page.locator('#after li').evaluateAll(rows=>rows.map(row=>row.dataset.state)),states);
          }
          await page.locator('#event').click();
          assert.match(await page.locator('#event-output').textContent(),/CONDITION_CHANGED/);
          assert.equal(await page.locator('#result').textContent(),'再評価なし');
          await page.locator('#reevaluate').click();
          assert.match(await page.locator('#result').textContent(),/単一UI 保留/);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          console.log('PASS',engine,width,theme,scale);
          await checkFreeInput(page,origin,scale);
          assert.deepEqual(unexpected,[]);
          console.log('PASS free-input',engine,width,theme,scale);
        } finally { await page.close(); }
      }
    } finally { await browser.close(); }
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
