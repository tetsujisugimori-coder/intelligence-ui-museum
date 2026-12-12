'use strict';
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const types = {'/':'text/html','/page.mjs':'text/javascript','/model.mjs':'text/javascript','/studio.css':'text/css'};
const server = createServer(async (req,res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  if (!types[name]) return res.writeHead(404).end();
  res.writeHead(200, {'content-type':types[name]});
  res.end(await fs.readFile(path.join(__dirname,name === '/' ? 'index.html' : name)));
});
(async () => {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {})});
    const ctx = await browser.newContext({viewport:{width:375,height:812}});
    const a = await ctx.newPage(), b = await ctx.newPage();
    const url = `http://127.0.0.1:${server.address().port}/`;
    await Promise.all([a.goto(url),b.goto(url)]);
    for (const page of [a,b]) await page.click('#debug-mode');
    await a.locator('#input-budget').fill('60000'); await a.locator('#input-budget').press('Enter');
    await a.click('#save-session');
    assert.match(await a.locator('#live-feedback').innerText(), /世代 1/);
    await b.click('#save-session');
    assert.match(await b.locator('#live-feedback').innerText(), /上書き|未読込/);
    b.once('dialog', dialog => dialog.accept());
    await b.click('#load-session');
    assert.equal(await b.locator('#input-budget').inputValue(), '60000');
    await b.locator('#input-budget').fill('70000'); await b.locator('#input-budget').press('Enter');
    await b.click('#save-session');
    assert.match(await b.locator('#live-feedback').innerText(), /世代 2/);
    await a.click('#save-session');
    assert.match(await a.locator('#live-feedback').innerText(), /別タブ/);
    await b.locator('#event-choice').selectOption('1');
    assert.equal(await b.locator('#input-budget').inputValue(), '60000');
    assert.equal(await b.locator('#input-budget').isDisabled(), true);
    assert.ok(await b.locator('[data-node-id="budget"][data-changed="true"]').count());
    await b.click('#end-replay');
    assert.equal(await b.locator('#input-budget').inputValue(), '70000');
    assert.equal(await b.evaluate(() => document.documentElement.scrollWidth), 375);
    console.log('PASS: Chromium 375px / 履歴・復帰 / 2タブ保存競合・世代');
    await ctx.close();
  } finally { await browser?.close(); server.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
