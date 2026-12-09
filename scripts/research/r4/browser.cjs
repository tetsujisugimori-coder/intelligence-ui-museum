'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createServer} = require('node:http');
const {execFileSync} = require('node:child_process');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../../../docs/research');
const outputs = process.env.R4_EVIDENCE;
const files = new Map([
  ['/r4/', 'r4/index.html'], ['/r4/studio.css', 'r4/studio.css'], ['/r4/room.mjs', 'r4/room.mjs'],
  ['/r4/composition.mjs', 'r4/composition.mjs'], ['/r4/session.mjs', 'r4/session.mjs'],
  ['/r2e/protocol.mjs', 'r2e/protocol.mjs'], ['/r2f/experiment.mjs', 'r2f/experiment.mjs'],
]);
const types = {'.html': 'text/html', '.mjs': 'text/javascript', '.css': 'text/css'};
const server = createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/favicon.ico') return res.writeHead(204).end();
  const source = files.get(req.url);
  if (!source || req.method !== 'GET') return res.writeHead(404).end();
  try {
    const content = await fs.readFile(path.join(root, source));
    res.writeHead(200, {'Content-Type': types[path.extname(source)] + '; charset=utf-8'}).end(content);
  } catch {
    res.writeHead(500).end();
  }
});

const matrix = [320, 375, 1280].flatMap(width => ['light', 'dark'].map(theme => [width, theme, 1]));
matrix.push([375, 'dark', 2]);
const git = arg => execFileSync('git', ['rev-parse', arg], {encoding: 'utf8'}).trim();

async function drive(browser, base, [width, theme, scale], captures) {
  const page = await browser.newPage({viewport: {width, height: 960}, colorScheme: theme, acceptDownloads: true});
  const outside = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === base && !url.search && req.method() === 'GET' &&
        (files.has(url.pathname) || url.pathname === '/favicon.ico')) return route.continue();
    outside.push(req.url());
    return route.abort();
  });
  const l = id => page.locator('#' + id);
  const read = id => l(id).innerText();
  const click = id => l(id).click();
  const capture = async (name, id) => {
    if (!captures || (captures === 'mobile' && name !== 'iphone')) return;
    const file = path.join(outputs, 'r4-' + name + '.png');
    if (id) await l(id).screenshot({path: file, animations: 'disabled'});
    else await page.screenshot({path: file, fullPage: width === 375, animations: 'disabled'});
  };
  const fit = async () => {
    const dimensions = await page.evaluate(() => ({
      viewport: innerWidth,
      document: document.documentElement.scrollWidth,
      overflowingPanels: [...document.querySelectorAll('.panel')].filter(panel => panel.scrollWidth > panel.clientWidth + 1)
        .map(panel => ({id: panel.id || panel.className, client: panel.clientWidth, scroll: panel.scrollWidth})),
    }));
    assert.ok(dimensions.document <= dimensions.viewport + 1, 'Horizontal overflow: ' + JSON.stringify(dimensions));
  };
  try {
    await page.goto(base + '/r4/');
    await l('node-list').locator('li').first().waitFor();
    if (scale === 2) await page.evaluate(() => document.documentElement.style.fontSize = '200%');
    const fontPx = await page.evaluate(() => Number.parseFloat(getComputedStyle(document.documentElement).fontSize));
    assert.equal(fontPx, 16 * scale);
    await fit();
    await capture(width === 375 ? 'iphone' : 'desktop');
    if (width === 1280) {
      await capture('palette', 'palette');
      if (captures) await page.locator('.diagram-panel').screenshot({path: path.join(outputs, 'r4-connections.png')});
    }
    assert.equal(await page.locator('#graph .wire').count(), 6);
    assert.equal(await page.locator('#edges tbody tr').count(), 6);

    await l('draft-number').fill('50000');
    const preview = page.locator('[data-component="Chart"] [data-plan="B"]');
    assert.equal(await preview.getAttribute('data-state'), 'OVER');
    assert.equal(await page.locator('[data-component="Card"] [data-plan="C"]').getAttribute('data-state'), 'UNKNOWN');
    await click('preview-change');
    assert.match(await read('state'), /受領件数\s+0/);
    await capture('preview', 'preview');
    await click('cancel-change');
    assert.equal(await l('draft-number').inputValue(), '70000');

    await l('source').selectOption('source-travel/foreignBudget');
    await l('target').selectOption('n-chart/budget');
    await l('replace').focus();
    await page.keyboard.press('Enter');
    assert.match(await read('connection-error'), /UNIT_MISMATCH/);
    assert.equal(await page.locator('#graph .wire').count(), 6);
    assert.equal(await page.locator('#edges tbody tr').count(), 6);
    await capture('rejection', 'settings');
    await fit();

    await page.locator('[data-add="Chart"]').press('Enter');
    await l('node-label').fill('追加比較');
    await l('rename').press('Enter');
    await l('up').press('Enter');
    assert.match(await l('node-list').locator('li').nth(3).innerText(), /追加比較/);
    await l('remove').press('Enter');
    assert.equal(await l('node-list').locator('li').count(), 4);
    await l('restore').press('Enter');
    assert.equal(await l('node-list').locator('li').count(), 5);
    await click('preset');
    await l('draft-number').fill('50000');
    await click('preview-change');
    await l('confirm-change').press('Space');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'preview-change');
    assert.match(await read('state'), /受領件数\s+1/);
    assert.match(await read('events'), /evaluation-r4-/);
    await capture('inspector', 'inspect');

    await click('export');
    const json = JSON.parse(await l('json').inputValue());
    assert.equal(json.runtime.accepted, 50000);
    const [download] = await Promise.all([page.waitForEvent('download'), click('download')]);
    assert.deepEqual(JSON.parse(await fs.readFile(await download.path(), 'utf8')), json);
    json.runtime.accepted = 7;
    await l('json').fill(JSON.stringify(json));
    await click('import');
    assert.match(await read('record-status'), /REPLAY_MISMATCH/);
    assert.match(await read('state'), /受領件数\s+1/);
    json.runtime.accepted = 50000;
    await l('json').fill(JSON.stringify(json, null, 2));
    await click('import');
    assert.match(await read('record-status'), /再計算/);
    await click('play');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'next');
    for (let index = 0; index < json.operations.length; index++) await l('next').press('Enter');
    assert.match(await read('record-status'), /終点/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'exit-replay');
    await capture('json', 'record');
    await click('exit-replay');
    assert.match(await read('state'), /受領件数\s+1/);
    await click('compare-run');
    assert.match(await read('comparison-scores'), /NOT_APPLICABLE/);
    assert.match(await read('comparison-scores'), /組立UI\s+PASS\s+PASS/);
    await capture('comparison', 'compare');
    await fit();
    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
    return {width, theme, scale, fontPx, outside, errors};
  } finally {
    await page.close();
  }
}
async function main() {
  if (outputs) await fs.mkdir(outputs, {recursive: true});
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const head = git('HEAD');
  const tree = git('HEAD^{tree}');
  for (const engine of process.env.LOCAL_ENGINE ? [process.env.LOCAL_ENGINE] : ['chromium', 'webkit']) {
    const executablePath = process.env[engine.toUpperCase() + '_EXECUTABLE'];
    const browser = await pw[engine].launch(executablePath ? {executablePath} : {});
    const data = {head, tree, engine, version: browser.version(), node: process.version,
      platform: process.platform, architecture: process.arch, results: []};
    try {
      for (const condition of matrix) {
        const capture = outputs && engine === 'chromium' && condition[1] === 'light' && [375, 1280].includes(condition[0]);
        const result = await drive(browser, base, condition, capture && (condition[0] === 1280 || 'mobile'));
        data.results.push(result);
        console.log('PASS', engine, ...condition);
      }
    } catch (error) {
      data.failure = error.stack;
      throw error;
    } finally {
      await browser.close();
      if (outputs) await fs.writeFile(path.join(outputs, engine + '.json'), JSON.stringify(data, null, 2) + '\n');
    }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
