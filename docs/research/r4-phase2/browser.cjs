'use strict';

const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs/promises');
const { createServer } = require('node:http');
const path = require('node:path');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const evidence = path.resolve(process.env.R4_PHASE2_EVIDENCE || '.work/r4-phase2-browser');
const widths = [
  [320, 'light', 16], [320, 'dark', 16], [375, 'light', 16], [375, 'dark', 16],
  [1280, 'light', 16], [1280, 'dark', 16], [375, 'dark', 32],
];
const routes = new Map([
  ['/', ['index.html', 'text/html']], ['/studio.css', ['studio.css', 'text/css']],
  ['/page.mjs', ['page.mjs', 'text/javascript']], ['/model.mjs', ['model.mjs', 'text/javascript']],
]);
const server = createServer(async (req, res) => {
  const target = routes.get(new URL(req.url, 'http://localhost').pathname);
  if (!target) { res.writeHead(404).end(); return; }
  try {
    const body = await fs.readFile(path.join(__dirname, target[0]));
    res.writeHead(200, {'content-type': target[1] + '; charset=utf-8', 'cache-control': 'no-store'}).end(body);
  } catch { res.writeHead(500).end(); }
});

async function exercise(page, base, engine, [width, scheme, font]) {
  const by = id => page.locator('#' + id);
  const key = id => by(id).press('Enter');
  const current = id => by(id).inputValue();
  const plan = (region, id) => by(region).locator('[data-plan="' + id + '"] strong').innerText();
  const expectMessage = async pattern => assert.match(await by('live-feedback').innerText(), pattern);
  const focus = () => page.evaluate(() => document.activeElement.id);
  const screenshot = async name => page.screenshot({path: path.join(evidence, engine + '-' + name + '.png'), fullPage: true});
  const errors = [];
  const outside = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', req => { if (new URL(req.url()).origin !== base) outside.push(req.url()); });

  if (font === 32) await page.route('**/studio.css', async route => {
    const response = await route.fetch();
    await route.fulfill({response, body: (await response.text()) + '\n:root{font-size:32px}'});
  });
  await page.goto(base);
  await by('input-budget').waitFor();
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), font + 'px');
  assert.equal(await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches), scheme === 'dark');
  assert.equal(await by('debug').isVisible(), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.equal(await plan('part-summary', 'A'), '予算内');
  assert.equal(await plan('part-summary', 'B'), '予算超過');
  assert.equal(await plan('part-summary', 'C'), '不明');
  if (scheme === 'light' && width === 1280) await screenshot('desktop-normal');

  await by('input-budget').fill('60000');
  await key('input-budget');
  assert.equal(await focus(), 'input-budget');
  assert.equal(await plan('part-summary', 'B'), '予算内');
  assert.equal(await plan('part-detail-summary', 'B'), '予算内');
  await key('debug-mode');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'debug document width');
  assert.equal(await by('select-inputs').getAttribute('aria-pressed'), 'true');
  const event = by('event-detail');
  assert.equal(await event.locator('[data-event-source]').getAttribute('data-event-source'), 'budget');
  assert.equal(await event.locator('.diff-list li').count(), 3);
  if (scheme === 'light' && width === 1280) await screenshot('desktop-debug');
  if (scheme === 'light' && width === 375) await screenshot('mobile-debug');

  await by('input-detail-switch').press('Space');
  assert.equal(await by('part-details').count(), 0);
  assert.match(await by('select-details').innerText(), /非表示/);
  assert.match(await event.innerText(), /detail-summary/);
  await by('input-lock-budget').press('Space');
  assert.equal(await by('input-budget').isDisabled(), true);
  assert.match(await by('select-budget').innerText(), /操作不能/);
  assert.equal(await focus(), 'input-lock-budget');

  await by('add-kind').selectOption('group');
  await by('add-parent').selectOption('details');
  await key('add-node');
  const selected = await by('tree').locator('[aria-pressed=true]').getAttribute('id');
  const newId = selected.slice('select-'.length);
  assert.match(await by('selected-state').innerText(), /比較条件/);
  await by('node-label').fill('検証用サブグループ');
  await by('node-description').fill('グループを別の親へ移せます。');
  await by('node-layout').selectOption('grid');
  await key('apply-properties');
  assert.equal(await focus(), 'apply-properties');
  assert.match(await by(selected).innerText(), /検証用サブグループ/);
  assert.equal(await by('part-' + newId).count(), 0);
  await by('move-parent').selectOption('');
  await key('move-node');
  assert.equal(await by('part-' + newId).isVisible(), true);
  assert.match(await by('selected-state').innerText(), /ルート/);
  await key('move-up');
  assert.equal(await by('preview').locator(':scope > section').first().getAttribute('id'), 'part-' + newId);
  assert.equal(await focus(), selected);
  const label = newId;
  await by('add-kind').selectOption('amount');
  await by('add-parent').selectOption(label);
  await key('add-node');
  const extra = (await by('tree').locator('[aria-pressed=true]').getAttribute('id')).slice('select-'.length);
  assert.equal(await by('part-' + label).locator('#part-' + extra).count(), 1);
  await key(selected);
  page.once('dialog', dialog => dialog.accept());
  await key('remove-node');
  assert.equal(await by('part-' + label).count(), 0);
  assert.equal(await by('part-' + extra).count(), 0);

  await key('save-session');
  await expectMessage(/保存しました/);
  await by('input-lock-budget').press('Space');
  await by('input-budget').fill('0');
  await key('input-budget');
  assert.equal(await plan('part-summary', 'A'), '予算超過');
  await key('load-session');
  assert.equal(await current('input-budget'), '60000');
  assert.equal(await by('input-budget').isDisabled(), true);

  await key('show-json');
  const source = await current('json-input');
  const trial = JSON.parse(source);
  assert.equal(trial.inputs.budget, 60000);
  assert.equal(trial.items.length, 8);
  const corrupt = JSON.parse(source);
  corrupt.inputs.budget = 78290;
  await by('json-input').fill(JSON.stringify(corrupt));
  await key('import-json');
  await expectMessage(/復元できません/);
  assert.equal(await current('input-budget'), '60000');
  await by('json-file').setInputFiles({name: 'r4-local-recovery.json', mimeType: 'application/json', buffer: Buffer.from(source)});
  await page.waitForFunction(() => document.getElementById('live-feedback').textContent.includes('ファイルを表示しました'));
  await key('import-json');
  await expectMessage(/復元しました/);
  assert.equal(await current('input-budget'), '60000');

  await page.locator('summary').filter({hasText: '異常操作を試す'}).press('Enter');
  for (const [button, reason] of [['fault-duplicate', /同じID/], ['fault-cycle', /循環/], ['fault-unknown', /見つかりません/]]) {
    await key(button);
    await expectMessage(reason);
    assert.equal(await event.locator('[data-event-result]').getAttribute('data-event-result'), 'rejected');
    assert.equal(await current('input-budget'), '60000');
  }
  const savedBefore = await page.evaluate(() => localStorage.getItem('ium:r4-phase2:v1'));
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('fault control', 'QuotaExceededError'); };
  });
  await key('save-session');
  await expectMessage(/保存できません/);
  assert.equal(await page.evaluate(() => localStorage.getItem('ium:r4-phase2:v1')), savedBefore);
  assert.equal(await current('input-budget'), '60000');

  const downloadEvent = page.waitForEvent('download');
  await key('download-json');
  const file = await downloadEvent;
  const downloaded = JSON.parse(await fs.readFile(await file.path(), 'utf8'));
  assert.deepEqual(downloaded.items, trial.items);
  assert.deepEqual(downloaded.inputs, trial.inputs);
  assert.equal(downloaded.events.filter(receipt => receipt.result === 'rejected').length, 3);

  await key('start-replay');
  assert.equal(await current('input-budget'), '50000');
  assert.equal(await by('input-budget').isDisabled(), true);
  for (const op of downloaded.operations) {
    assert.equal(typeof op.type, 'string');
    await key('step-replay');
  }
  assert.equal(await current('input-budget'), '60000');
  assert.equal(await focus(), 'end-replay');
  await key('end-replay');
  assert.equal(await focus(), 'start-replay');
  assert.equal(await current('input-budget'), '60000');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, 'debug width after operations');
  await key('normal-mode');
  assert.equal(await by('debug').isVisible(), false);
  assert.equal(await current('input-budget'), '60000');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
  if (width === 1280 && scheme === 'light') {
    const {encode, initialSession, perform, recordByteLimit} = await import('./model.mjs');
    let large = initialSession();
    for (let i = 0; i < 16; i++) {
      large = perform(large, {type: 'add', id: 'leaf-' + i, kind: 'decision', parent: null});
    }
    for (let i = 0; i < 75; i++) {
      large = perform(large, {type: 'move', id: 'trip', parent: null, index: i % 2 ? 0 : 16});
    }
    const compact = encode(large);
    assert(Buffer.byteLength(compact) <= recordByteLimit);
    assert(Buffer.byteLength(JSON.stringify(large, null, 2)) > recordByteLimit);
    await key('debug-mode');
    await key('show-json');
    await by('json-file').setInputFiles({name: 'r4-large-valid.json', mimeType: 'application/json', buffer: Buffer.from(compact)});
    await page.waitForFunction(() => document.getElementById('live-feedback').textContent.includes('ファイルを表示しました'));
    await key('import-json');
    await expectMessage(/復元しました/);
    await key('show-json');
    const displayed = await current('json-input');
    assert.equal(displayed, compact);
    await key('import-json');
    await expectMessage(/復元しました/);
    assert.equal(await by('tree').locator('li[data-node-id]').count(), 24);
    assert.equal(JSON.parse(displayed).operations.length, 91);
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
  }
  return {width, scheme, font, accepted: downloaded.events.filter(entry => entry.result === 'accepted').length,
    rejected: downloaded.events.filter(entry => entry.result === 'rejected').length,
    outside: outside.length, pageErrors: errors.length};
}

(async () => {
  await fs.mkdir(evidence, {recursive: true});
  await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
  const base = 'http://127.0.0.1:' + server.address().port;
  const exact = ref => execFileSync('git', ['rev-parse', ref], {cwd: __dirname, encoding: 'utf8'}).trim();
  const identity = {head: exact('HEAD'), tree: exact('HEAD^{tree}'), scope: 'R4 phase 2', generatedAt: new Date().toISOString()};
  if (process.env.GITHUB_ACTIONS && process.env.R4_PHASE2_ENGINE) throw Error('公式CIは両エンジン必須です。');
  for (const name of ['chromium', 'webkit'].filter(engine => !process.env.R4_PHASE2_ENGINE || process.env.R4_PHASE2_ENGINE === engine)) {
    const executablePath = process.env[name.toUpperCase() + '_EXECUTABLE'];
    const results = [];
    let browser;
    try {
      browser = await pw[name].launch({headless: true, ...(executablePath ? {executablePath} : {})});
      for (const condition of widths) {
        const [width, colorScheme, font] = condition;
        const page = await browser.newPage({viewport: {width, height: 900}, colorScheme, acceptDownloads: true});
        page.setDefaultTimeout(7000);
        try {
          const result = await exercise(page, base, name, condition);
          results.push({...result, status: 'PASS'});
          console.log('PASS', name, browser.version(), width, colorScheme, font);
        } catch (error) {
          results.push({width, colorScheme, font, status: 'FAIL', error: error.stack});
          console.error('FAIL', name, width, colorScheme, font, error.message);
          process.exitCode = 1;
        } finally { await page.close(); }
      }
    } catch (error) {
      results.push({status: 'BLOCKED', error: error.stack});
      console.error('BLOCKED', name, error.message);
      process.exitCode = 1;
    } finally {
      await fs.writeFile(path.join(evidence, name + '-results.json'),
        JSON.stringify({...identity, engine: name, version: browser?.version() ?? null, results}, null, 2) + '\n');
      if (browser) await browser.close();
    }
  }
})().catch(error => {console.error(error); process.exitCode = 1;}).finally(() => server.close());
