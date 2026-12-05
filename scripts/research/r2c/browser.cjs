'use strict';
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const path = require('node:path');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../../..');
const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], {cwd:root});
const ready = once(server.stdout, 'data');
const setup = setTimeout(() => server.kill(), 10000);

async function check(browser, url, width, theme, scale) {
  const page = await browser.newPage({viewport:{width,height:850},colorScheme:theme});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(url);
    await page.locator('#app').waitFor();
    if (scale === 2) await page.addStyleTag({content:':root {font-size:200% !important}'});
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), `${16 * scale}px`);
    const matrix = page.locator('#matrix');
    const tabCell = matrix.locator('button[tabindex="0"]');
    const focusedCell = () => matrix.locator('button:focus').evaluate(button => [
      button.closest('tr').sectionRowIndex, button.parentElement.cellIndex - 1,
    ]);
    const expectVisibleFocus = message => page.locator('#matrix button:focus').evaluate(async button => {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const {left, right, top, bottom} = button.getBoundingClientRect();
      return document.elementFromPoint((left + right) / 2, (top + bottom) / 2) === button;
    }).then(visible => assert.ok(visible, message));
    assert.equal(await tabCell.count(), 1);
    await page.locator('#skip-matrix').focus();
    await page.keyboard.press('Tab');
    assert.deepEqual(await focusedCell(), [0, 1]);
    await expectVisibleFocus('Tab enters at a visible cell');
    await page.keyboard.press('ArrowLeft');
    assert.deepEqual(await focusedCell(), [0, 1]);
    await page.keyboard.press('ArrowDown');
    assert.deepEqual(await focusedCell(), [2, 1]);
    await page.keyboard.press('ArrowRight');
    assert.deepEqual(await focusedCell(), [2, 3]);
    await page.keyboard.press('ArrowUp');
    assert.deepEqual(await focusedCell(), [1, 3]);
    await page.keyboard.press('ArrowLeft');
    assert.deepEqual(await focusedCell(), [1, 2]);
    assert.equal(await tabCell.count(), 1);
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('#choices input').first().evaluate(input => document.activeElement === input));
    await matrix.evaluate(node => { node.scrollLeft = node.scrollWidth; });
    await page.keyboard.press('Shift+Tab');
    assert.deepEqual(await focusedCell(), [1, 2]);
    await expectVisibleFocus('Shift+Tab restores a visible cell after scrolling');
    await matrix.locator('tbody tr').last().locator('button').last().focus();
    await page.keyboard.press('ArrowUp');
    const [lastRow, lastColumn] = await focusedCell();
    for (let column = lastColumn - 2; column >= 0; column--) {
      await page.keyboard.press('ArrowLeft');
      assert.deepEqual(await focusedCell(), [lastRow, column]);
      await expectVisibleFocus(`ArrowLeft keeps row ${lastRow} column ${column} visible`);
    }
    await page.locator('#skip-matrix').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'selection-title');
    await page.keyboard.press('Tab');
    assert.ok(await page.locator('#choices input').first().evaluate(input => document.activeElement === input));
    await page.getByRole('button',{name:'基本 button と 基本 text、',exact:false}).focus();
    const anchor = await focusedCell();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'selection-title');
    const rows = await page.locator('#evidence li').count();
    assert.ok(rows > 0);
    assert.equal(await page.locator('#count').textContent(), rows + ' / 171 展示');
    assert.match(await page.locator('#evidence li').first().getByText('構成関係').getAttribute('href'), /r2b.*exhibit/);
    const checked = page.locator('#choices input:checked');
    assert.equal(await checked.count(),2);
    await page.getByLabel('基本 checkbox',{exact:true}).check();
    assert.equal(await checked.count(),3);
    await page.locator('#visualize').selectOption('time');
    assert.match(await page.locator('#status').textContent(), /対象 [0-9]+ \/ 171 展示/);
    assert.equal(await tabCell.count(), 1);
    await page.locator('#skip-matrix').focus();
    await matrix.evaluate(node => { node.scrollLeft = node.scrollWidth; });
    await page.keyboard.press('Tab');
    assert.deepEqual(await focusedCell(), anchor);
    await expectVisibleFocus('Tab restores a visible cell after filtering');
    await page.getByRole('button',{name:'選択を解除'}).click();
    assert.equal(await checked.count(),0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert.deepEqual(errors,[]);
    await page.route('**/001-028.jsonl', route => route.fulfill({body:'broken'}));
    await page.reload();
    await page.getByRole('status').filter({hasText:'固定資料を読み込めません'}).waitFor();
    assert.equal(await page.locator('#app').isVisible(),false);
  } finally {
    await page.close();
  }
}

async function main() {
  const [line] = await Promise.race([ready, once(server, 'exit').then(() => {throw Error('HTTP server stopped');})]);
  clearTimeout(setup);
  const port = String(line).match(/port (\d+)/)[1];
  const url = 'http://127.0.0.1:' + port + '/docs/research/r2c/';
  const matrix = [375,390,1280].flatMap(width => ['light','dark'].map(theme => [width,theme,1]));
  matrix.push([375,'dark',2]);
  for (const engine of process.env.LOCAL_ENGINE ? [process.env.LOCAL_ENGINE] : ['chromium','webkit']) {
    const browser = await playwright[engine].launch(engine === 'chromium' && process.env.CHROMIUM_EXECUTABLE
      ? {executablePath:process.env.CHROMIUM_EXECUTABLE} : {});
    try {
      for (const test of matrix) {
        await check(browser,url,...test);
        console.log('PASS',engine,...test);
      }
    } finally {
      await browser.close();
    }
  }
}
main().catch(error => {console.error(error);process.exitCode=1;}).finally(() => server.kill());
