const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createServer} = require('node:http');
const {chromium, webkit} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../../../docs/research');
const evidence = process.env.R3_PHASE2_EVIDENCE;
const mime = {'.html': 'text/html', '.mjs': 'text/javascript', '.css': 'text/css'};
const files = /^\/(r3-phase2\/(index\.html|lab\.mjs|page\.mjs|style\.css)|r3\/room\.css)$/;
const server = createServer(async (request, response) => {
  if (!files.test(request.url)) return response.writeHead(404).end();
  const body = await fs.readFile(path.join(root, request.url));
  response.writeHead(200, {'content-type': mime[path.extname(request.url)] + '; charset=utf-8'}).end(body);
});
const matrix = [320, 375, 1280].flatMap(width => ['light', 'dark'].map(colorScheme => [width, colorScheme, 16]));
matrix.push([375, 'dark', 32]);

async function exercise(page, origin, font, capture) {
  const extras = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && files.test(url.pathname) && !url.search) return route.continue();
    extras.push(url.href);
    return route.abort();
  });
  await page.goto(origin + '/r3-phase2/index.html');
  await page.evaluate(font => { document.documentElement.style.fontSize = font + 'px'; }, font);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), font + 'px');
  const el = id => page.locator('#' + id);
  const edit = async amount => {
    await el('budget').fill(String(amount));
    await el('budget').press('Enter');
  };
  const status = () => el('status').textContent();
  const fault = async (value, reason) => {
    await el('fault').selectOption(value);
    await el('inject').click();
    assert.match(await status(), reason);
  };
  await edit(60000);
  await el('preview').focus();
  await el('preview').press('Enter');
  assert.match(await el('options').textContent(), /B.*予算内/);
  await edit(49999);
  await fault('preview', /失効/);
  assert.match(await el('options').textContent(), /B.*予算外/);
  await el('preview').click();
  await el('confirm').press('Space');
  assert.match(await el('state').textContent(), /節約案/);
  await edit(50000);
  await el('preview').click();
  await el('confirm').click();
  assert.match(await el('state').textContent(), /2／2.*標準案/);
  await edit(60000);
  await el('preview').click();
  await el('cancel').click();
  assert.equal(await el('budget').inputValue(), '50000');
  for (const [value, reason] of [['duplicate', /重複/], ['altered', /内容変更/], ['stale', /旧revision/],
    ['future', /順序逆転/], ['missing', /項目欠落/], ['field', /表示専用/]]) await fault(value, reason);
  assert.match(await el('state').textContent(), /2／2.*標準案/);
  const [download] = await Promise.all([page.waitForEvent('download'), el('export').click()]);
  const buffer = await fs.readFile(await download.path());
  await el('import').setInputFiles({name: 'verified.json', mimeType: 'application/json', buffer});
  await page.getByText(/一致を確認/).waitFor();
  await el('step').focus();
  await el('step').press('Home');
  assert.match(await el('replay').textContent(), /0操作目.*70,000円/);
  const invalid = JSON.parse(buffer);
  invalid.state.revision++;
  await el('import').setInputFiles({name: 'altered.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(invalid))});
  await page.getByText(/再生できません/).waitFor();
  await el('case').selectOption('missing-evidence');
  await fault('cross', /別ケース/);
  await edit(0);
  await el('preview').click();
  await el('confirm').click();
  assert.match(await el('state').textContent(), /1／1.*判断保留.*根拠/);
  assert.match(await el('options').textContent(), /C.*金額不明/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  assert.deepEqual(extras, []);
  assert.deepEqual(errors, []);
  if (capture) {
    await fs.writeFile(capture + '.json', buffer);
    await page.screenshot({path: capture + '.png', fullPage: true});
  }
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
        const page = await browser.newPage({viewport: {width, height: 900}, colorScheme, acceptDownloads: true});
        try {
          await exercise(page, origin, font,
            evidence && font === 32 ? path.join(evidence, engine.name()) : null);
          console.log('PASS', engine.name(), browser.version(), width, colorScheme, font);
        } finally { await page.close(); }
      }
    } finally { await browser.close(); }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
