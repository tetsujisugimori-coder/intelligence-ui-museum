'use strict';

const assert = require('node:assert/strict');
const os = require('node:os');
const {setImmediate: yieldTurn} = require('node:timers/promises');
const {chromium} = require('../../tools/stage-a-browser/node_modules/playwright');

const targetMs = 200;
const now = () => Number(process.hrtime.bigint()) / 1e6;
const modes = [
  {method: 'single', trace: false},
  {method: 'early', trace: false},
  {method: 'single', trace: true},
  {method: 'early', trace: true},
];

async function timeSlot(browser, iteration, {method, trace}) {
  const context = await browser.newContext({
    viewport: {width: 375, height: 1000},
    colorScheme: 'light',
    deviceScaleFactor: 1,
  });
  try {
    if (trace) {
      await context.tracing.start({screenshots: true, snapshots: true, sources: true});
    }
    const page = await context.newPage();
    await page.route('**/*', route => route.abort());
    await page.setContent('<button id="target" style="outline: 1px solid blue">Target</button>');
    const locator = page.locator('#target');
    await locator.focus();
    await page.keyboard.press('Escape');
    const escaped = now();
    const deadline = escaped + targetMs;
    await locator.evaluate(element => ({
      width: element.getBoundingClientRect().width,
      outline: getComputedStyle(element).outlineWidth,
    }));
    const apiEnd = now();
    const timers = [];
    let yields = 0;
    const cpuStart = process.cpuUsage();
    async function timer(delayMs) {
      const requested = now();
      const callback = await new Promise(resolve => setTimeout(() => resolve(now()), delayMs));
      timers.push({requestedMs: requested - escaped, delayMs, callbackMs: callback - escaped});
    }

    if (method === 'single') {
      const remaining = deadline - now();
      if (remaining > 0) await timer(remaining);
    } else {
      const coarse = deadline - now() - 15;
      if (coarse > 0) await timer(coarse);
      const fine = deadline - now() - 4;
      if (fine > 0) await timer(fine);
      while (now() < deadline) {
        await yieldTurn();
        yields += 1;
      }
    }
    const finalStart = now();
    const cpu = process.cpuUsage(cpuStart);
    const finalFocused = await locator.evaluate(element => element === document.activeElement);
    assert.equal(finalFocused, true);
    if (trace) await context.tracing.stop();

    const elapsedMs = finalStart - escaped;
    assert.ok(Number.isFinite(elapsedMs) && elapsedMs >= 0);
    return {
      iteration,
      method,
      trace,
      apiMs: apiEnd - escaped,
      timers,
      callbackToFinalMs: timers.length ? elapsedMs - timers.at(-1).callbackMs : null,
      elapsedMs,
      errorMs: elapsedMs - targetMs,
      cpuMs: (cpu.user + cpu.system) / 1000,
      yields,
    };
  } finally {
    await context.close();
  }
}

async function main() {
  assert.equal(process.platform, 'win32');
  assert.ok(process.version.startsWith('v22.'));
  const browser = await chromium.launch();
  const rows = [];
  let browserVersion;
  try {
    browserVersion = browser.version();
    assert.equal(browserVersion, '141.0.7390.37');
    for (let iteration = 1; iteration <= 8; iteration += 1) {
      const order = iteration % 2 === 1 ? modes : [...modes].reverse();
      for (const mode of order) rows.push(await timeSlot(browser, iteration, mode));
    }
  } finally {
    await browser.close();
  }
  assert.equal(rows.length, 32);
  const results = [false, true].map(trace => {
    const single = rows.filter(row => row.trace === trace && row.method === 'single');
    const early = rows.filter(row => row.trace === trace && row.method === 'early');
    const singleOvers = single.filter(row => row.errorMs > 5).length;
    const earlyOvers = early.filter(row => row.errorMs > 5).length;
    const improvements = single.filter((row, index) =>
      Math.abs(early[index].errorMs) < Math.abs(row.errorMs)).length;
    return {trace, singleOvers, earlyOvers, improvements,
      criterionMet: singleOvers >= 2 && earlyOvers < singleOvers && improvements >= 6};
  });
  console.log(JSON.stringify({
    scope: 'select timing followup synthetic fixture',
    head: process.env.GITHUB_SHA,
    run: process.env.GITHUB_RUN_ID,
    attempt: process.env.GITHUB_RUN_ATTEMPT,
    system: {node: process.version, os: os.release(), browserVersion},
    results,
    rows,
  }));
}

main().catch(error => {
  console.error('Timing fixture failed:', error.message);
  process.exitCode = 1;
});
