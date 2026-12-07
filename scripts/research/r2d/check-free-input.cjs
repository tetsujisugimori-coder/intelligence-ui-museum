'use strict';
const assert = require('node:assert/strict');

module.exports = async function checkFreeInput(page, origin, scale) {
  await page.locator('a[href="./free-input.html"]').click();
  assert.equal(page.url(), origin + '/free-input.html');
  if (scale === 2) await page.addStyleTag({content: ':root {font-size:200% !important}'});
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), scale * 16 + 'px');
  assert.equal(await page.locator('a[href="./index.html"]').textContent(), '固定教材で比較');
  assert.equal(await page.locator('#version').textContent(), '確定結果なし');

  const filter = page.locator('[name="operation"][value="filter"]');
  const compare = page.locator('[name="operation"][value="compare"]');
  const evaluate = page.locator('#evaluate');
  const state = () => page.locator('#candidates li').evaluateAll(rows => rows.map(row => row.dataset.state));
  const activeId = () => page.evaluate(() => document.activeElement.id);
  const reference = '<b>架空の旅行予算</b>';

  await page.locator('#reference').fill(reference);
  await page.keyboard.press('Tab');
  assert.equal(await activeId(), 'goal');
  await page.locator('#goal').selectOption('mixed');
  await page.keyboard.press('Tab');
  assert.equal(await filter.evaluate(input => document.activeElement === input), true);
  await page.keyboard.press('Space');
  assert.ok(await filter.isChecked());

  await page.locator('#limit').fill('0.5');
  await page.locator('#evidenceId').fill('BOOK-1');
  await page.locator('#evidenceRole').fill('予算内の架空候補を説明');
  await page.locator('#fallback').fill('候補を文章で一覧表示');
  await page.locator('#review').click();
  assert.match(await page.locator('#issues').textContent(), /予算上限.*INVALID_VALUE/);
  assert.equal(await activeId(), 'limit');
  assert.equal(await page.locator('#version').textContent(), '確定結果なし');
  assert.ok(await evaluate.isDisabled());

  await page.locator('#limit').fill('0');
  await page.locator('#review').click();
  assert.equal(await activeId(), 'preview-heading');
  assert.ok((await page.locator('#preview dd').allTextContents()).includes(reference));
  assert.ok((await page.locator('#preview dd').allTextContents()).includes('0円'));
  assert.equal(await page.locator('#preview b').count(), 0);
  assert.equal(await page.locator('#version').textContent(), '確定結果なし');
  await page.keyboard.press('Tab');
  assert.equal(await activeId(), 'evaluate');
  await page.keyboard.press('Enter');
  assert.equal(await activeId(), 'confirmed-heading');
  assert.match(await page.locator('#version').textContent(), /入力版 1.*r2d-free-input-draft.*リビジョン 1/);
  assert.deepEqual(await state(), ['reject', 'select', 'reject']);
  assert.match(await page.locator('#explanation').textContent(), /BOOK-1/);
  assert.match(await page.locator('#fallback-result').textContent(), /候補を文章で一覧表示/);
  assert.equal(await page.locator('#confirmed b').count(), 0);

  await page.locator('#review').click();
  assert.ok(await evaluate.isEnabled());
  await compare.check();
  assert.ok(await evaluate.isDisabled());
  assert.match(await page.locator('#draft-status').textContent(), /未反映/);
  assert.match(await page.locator('#version').textContent(), /リビジョン 1/);
  assert.deepEqual(await state(), ['reject', 'select', 'reject']);
  await page.locator('#cancel').click();
  assert.equal(await compare.isChecked(), false);
  assert.equal(await page.locator('#limit').inputValue(), '0');

  await page.locator('#import-example').click();
  assert.match(await page.locator('#version').textContent(), /r2d-v1/);
  assert.ok(await page.locator('#legacy-note').isVisible());
  assert.ok(await filter.isChecked());
  assert.deepEqual(await state(), ['select', 'reject', 'reject']);
  await page.locator('#review').click();
  assert.match(await page.locator('#version').textContent(), /r2d-v1/);
  await evaluate.click();
  assert.match(await page.locator('#version').textContent(), /r2d-free-input-draft.*リビジョン 2/);
  assert.deepEqual(await state(), ['hold', 'hold', 'hold']);
  assert.deepEqual(await page.locator('#candidates li').evaluateAll(rows => rows.map(row => row.dataset.reason)),
    ['CONFLICT', 'CONFLICT', 'CONFLICT']);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
};
