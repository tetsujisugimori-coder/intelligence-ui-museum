const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createServer} = require('node:http');
const {chromium, webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../../../docs/research');
const evidence = process.env.TAXONOMY_SWITCH_EVIDENCE;
const mime = {'.html': 'text/html', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jsonl': 'application/x-ndjson'};
const files = /^\/(ui-taxonomy-switch\/(index\.html|data\.mjs|page\.mjs|style\.css)|r2a\/(source|release|catalog)\.mjs|r1\/(catalog\/([0-9]+-[0-9]+\.jsonl|summary\.json)|catalog\.schema\.json|taxonomy\.json)|ui-taxonomy-phase2-j1\/crosswalk\.json)$/;
const server = createServer(async (request, response) => {
  if (!files.test(request.url)) return response.writeHead(404).end();
  const body = await fs.readFile(path.join(root, request.url));
  response.writeHead(200, {'content-type': mime[path.extname(request.url)] + '; charset=utf-8'}).end(body);
});
const matrix = [320, 375, 1280].flatMap(width => ['light', 'dark'].map(colorScheme => [width, colorScheme, 16]));
matrix.push([375, 'dark', 32]);

async function exercise(page, origin, font, capture) {
  const external = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let corrupt = null;
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || !files.test(url.pathname) || url.search) {
      external.push(url.href);
      return route.abort();
    }
    if (!corrupt || !url.pathname.endsWith('/crosswalk.json')) return route.continue();
    if (corrupt === 'missing-file') return route.fulfill({status: 404, body: ''});
    const response = await route.fetch();
    const data = await response.json();
    if (corrupt === 'version') data.schemaVersion = 'j2';
    if (corrupt === 'missing-id') data.exhibits.pop();
    if (corrupt === 'duplicate') data.exhibits[1] = data.exhibits[0];
    if (corrupt === 'fake-edge') data.exhibits[0].catalog.observedUses.push('invented');
    return route.fulfill({response, json: data});
  });
  const el = id => page.locator('#' + id);
  const ids = () => el('selection').locator('option').evaluateAll(options => options.map(option => Number(option.value)));
  const use = value => el('version').selectOption(value);
  const choose = value => el('selection').selectOption(String(value));
  await page.goto(origin + '/ui-taxonomy-switch/index.html');
  await page.getByText(/J1は未採用/).waitFor();
  await page.evaluate(font => { document.documentElement.style.fontSize = font + 'px'; }, font);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), font + 'px');
  assert.equal(await el('version').inputValue(), 'legacy');
  assert.match(await el('summary').textContent(), /171.*11.*700.*743/);
  assert.deepEqual(await ids(), Array.from({length: 171}, (_, index) => index + 1));
  await el('version').focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'query');
  await choose(4);
  assert.match(await el('detail').locator('a').getAttribute('href'), /blob\/[a-f0-9]{40}\/apps\/v11\/index\.html#L/);
  await use('candidate');
  assert.equal(await el('selection').inputValue(), '4');
  assert.match(await el('summary').textContent(), /171.*174.*33/);
  assert.deepEqual(await ids(), Array.from({length: 171}, (_, index) => index + 1));
  assert.match(await el('detail').textContent(), /対応 2行/);
  assert.ok(await el('detail').locator('a').count() >= 2);
  await el('filter').selectOption('UNKNOWN');
  assert.match(await el('hidden-reason').textContent(), /#4.*分類フィルター/);
  await use('legacy');
  assert.equal(await el('filter').inputValue(), '');
  assert.equal(await el('selection').inputValue(), '4');
  await el('filter').selectOption('ボタン');
  await use('candidate');
  assert.equal(await el('filter').inputValue(), 'UNKNOWN');
  await el('clear-filter').click();
  for (const id of [89, 90, 91]) {
    await choose(id);
    assert.match(await el('detail').textContent(), /製品対応 UNKNOWN/);
  }
  await el('query').fill('push button');
  assert.ok((await ids()).includes(1));
  await choose(1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  assert.match(await el('detail').textContent(), /別名.*push button/);
  await use('legacy');
  assert.equal(await el('query').inputValue(), 'push button');
  assert.equal(await el('filter').inputValue(), 'ボタン');
  assert.match(await el('count').textContent(), /0展示/);
  await el('clear-query').click();
  assert.equal(await el('selection').inputValue(), '1');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  if (capture) {
    await use('candidate');
    await choose(4);
    await page.screenshot({path: capture, fullPage: true});
  }
  for (const variant of font === 32 ? ['missing-file', 'missing-id', 'duplicate', 'fake-edge', 'version'] : ['version']) {
    corrupt = variant;
    await page.reload();
    await page.getByText(/研究候補を無効化/).waitFor();
    assert.equal(await el('version').locator('option[value=candidate]').evaluate(option => option.disabled), true);
    assert.deepEqual(await ids(), Array.from({length: 171}, (_, index) => index + 1));
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
}

async function main() {
  if (evidence) await fs.mkdir(evidence, {recursive: true});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  for (const engine of [chromium, webkit]) {
    const executablePath = process.env[engine.name().toUpperCase() + '_EXECUTABLE'];
    const browser = await engine.launch(executablePath ? {executablePath} : {});
    try {
      for (const [width, colorScheme, font] of matrix) {
        const page = await browser.newPage({viewport: {width, height: 900}, colorScheme});
        try {
          await exercise(page, origin, font, evidence && font === 32 ? path.join(evidence, engine.name() + '.png') : null);
          console.log('PASS', engine.name(), browser.version(), width, colorScheme, font);
        } finally { await page.close(); }
      }
    } finally { await browser.close(); }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
