'use strict';
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../../../docs/research/r2e');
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
  const count = (n, rev) => '送信 ' + n + ' 件、現在の更新番号 ' + rev;
  try {
    await page.goto(url);
    await loc('fixture').locator('option').first().waitFor({state: 'attached'});
    if (scale === 2) await page.addStyleTag({content: ':root {font-size:200% !important}'});
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), scale * 16 + 'px');
    assert.equal(await text('count'), count(0, 1));
    await loc('fixture').focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'budget');
    await loc('budget').fill('0');
    await loc('alerts').focus();
    await page.keyboard.press('Space');
    await loc('note').fill('');
    await loc('prepare').focus();
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'preview-title');
    assert.match(await text('preview-summary'), /65000 → 0.*あり → なし.*空文字列/);
    const firstPreview = JSON.parse(await text('preview-json'));
    assert.equal(await text('count'), count(0, 1));
    await loc('cancel').click();
    assert.equal(await loc('budget').inputValue(), '65000');
    assert.equal(await loc('confirm').isDisabled(), true);
    assert.equal(await text('count'), count(0, 1));
    await loc('budget').fill('');
    await loc('prepare').click();
    assert.match(await text('operation'), /INVALID_TYPE/);
    await loc('budget').fill('0');
    await loc('alerts').uncheck();
    await loc('note').fill('');
    await loc('prepare').press('Enter');
    assert.deepEqual(JSON.parse(await text('preview-json')), firstPreview);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'confirm');
    await page.keyboard.press('Space');
    assert.equal(await text('count'), count(1, 2));
    assert.match(await text('history'), /節約案を比較/);
    assert.deepEqual(JSON.parse(await loc('history').locator('pre').textContent()).event, firstPreview);
    for (const [id, code] of [['duplicate','DUPLICATE_EVENT'], ['stale','STALE_REVISION'], ['forbidden','FIELD_NOT_ALLOWED']]) {
      await loc(id).click();
      assert.ok((await text('comparison')).includes(code));
      assert.equal(await text('count'), count(1, 2));
      assert.ok(await fitsViewport(), code + ' overflow');
    }
    for (const [value, code] of [['2','MISSING_FIELD'], ['3','INVALID_TYPE'], ['4','UNSUPPORTED_VERSION']]) {
      await loc('fixture').selectOption(value);
      assert.ok((await text('validation')).includes(code));
      assert.equal(await loc('budget').isDisabled(), true);
      assert.equal(await loc('confirm').isDisabled(), true);
      assert.ok(await fitsViewport(), code + ' overflow');
    }
    await loc('fixture').selectOption('1');
    assert.equal(await loc('budget').inputValue(), '0');
    assert.equal(await loc('alerts').isChecked(), false);
    assert.equal(await loc('note').inputValue(), '');
    assert.equal(await text('count'), count(0, 1));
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
