'use strict';
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../../../docs/research/r2f');
const contentTypes = {'.html': 'text/html', '.mjs': 'text/javascript'};
const server = createServer(async (request, response) => {
  const name = request.url === '/' ? 'index.html' : request.url.slice(1);
  const type = contentTypes[path.extname(name)];
  if (!type || path.basename(name) !== name) {
    response.writeHead(404).end();
    return;
  }
  try {
    response.writeHead(200, {'Content-Type': type + '; charset=utf-8'}).end(await fs.readFile(path.join(root, name)));
  } catch {
    response.destroy();
  }
});

async function check(browser, url, width, colorScheme, scale) {
  const page = await browser.newPage({viewport: {width, height: 850}, colorScheme});
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    if (request.method() === 'GET' && request.url().startsWith(url)) return route.continue();
    external.push(request.url());
    return route.abort();
  });
  const loc = id => page.locator('#' + id);
  const text = id => loc(id).textContent();
  const fitsViewport = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  try {
    await page.goto(url);
    await loc('case').locator('option').first().waitFor({state:'attached'});
    if (scale===2) await page.addStyleTag({content:':root {font-size:200% !important}'});
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize),scale * 16 + 'px');
    for (const format of ['text','figure','interactive']) {
      await loc('format').selectOption(format);
      assert.deepEqual(await loc('facts').locator('li').allTextContents(),['A 48,000円','B 60,000円','C 不明']);
      assert.deepEqual(await page.locator('meter').evaluateAll(bars=>bars.map(x=>[x.min,x.max,x.value])),
        format==='figure'?[[0,60000,48000],[0,60000,60000]]:[]);
      await loc('first').fill('12000');
      await loc('second').fill('不明');
      await loc('second').press('Enter');
      assert.match(await text('score'),/^PASS/);
    }
    await loc('case').selectOption('confirm');
    await loc('format').selectOption('figure');
    assert.match(await text('score'),/^NOT_APPLICABLE/);
    assert.match(await text('metrics'),/分母 0/);
    await loc('format').selectOption('interactive');
    await loc('first').fill('70000');
    await loc('second').fill('0');
    await loc('second').press('Enter');
    assert.match(await text('score'),/^NOT_TESTED/);
    await loc('limit').fill('0');
    await loc('preview').focus();
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    assert.match(await text('state'),/確定 70,000円、プレビュー 0円.*送信 0件/);
    await loc('cancel').click();
    assert.match(await text('state'),/確定 70,000円、プレビュー なし.*送信 0件/);
    await loc('second').press('Enter');
    assert.match(await text('score'),/^PASS/);
    assert.deepEqual(JSON.parse(await text('record')).viewOrder,['text','figure','interactive','figure','interactive']);
    await loc('limit').fill('60000');
    await loc('preview').click();
    assert.match(await text('state'),/該当 A、B/);
    await loc('limit').fill('0');
    assert.equal(await loc('confirm').isDisabled(),true);
    await loc('preview').click();
    await loc('confirm').click();
    assert.match(await text('state'),/確定 0円、プレビュー なし.*送信 1件/);
    assert.ok(await fitsViewport());
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function main() {
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const matrix = [320, 375, 1280].flatMap(width => ['light', 'dark'].map(theme => [width, theme, 1]));
  matrix.push([375, 'dark', 2]);
  for (const engine of process.env.LOCAL_ENGINE ? [process.env.LOCAL_ENGINE] : ['chromium', 'webkit']) {
    const browser = await playwright[engine].launch();
    try {
      for (const condition of matrix) {
        await check(browser, url, ...condition);
        console.log('PASS', engine, ...condition);
      }
    } finally {
      await browser.close();
    }
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => server.close());
