'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const [file, engine, platform, head] = process.argv.slice(2);
assert.ok(file && ['webkit', 'chromium'].includes(engine));
assert.ok(['linux', 'win32'].includes(platform));
assert.match(head, /^[0-9a-f]{40}$/);

const report = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.equal(report.phase, 'formal');
assert.equal(report.head, head);
assert.equal(report.engine, engine);
assert.equal(report.system.platform, platform);
assert.equal(report.github.run, process.env.GITHUB_RUN_ID);
assert.equal(report.github.attempt, process.env.GITHUB_RUN_ATTEMPT);
assert.equal(report.exitCode, 0);
assert.equal(report.rows.length, 72);
assert.ok(report.rows.every(row => row.status === 'COMPLETE'));

const rowsById = new Map(report.rows.map(row => [row.id, row]));
assert.equal(rowsById.size, report.rows.length);
const arms = ['A1', 'A2', 'A3', 'A4'];
const pairs = [];
function delay(row) {
  const escape = row.steps.at(-1);
  assert.equal(escape.name, 'escape');
  const value = row.finalStart - escape.end;
  assert.ok(Number.isFinite(value) && value >= 0);
  return value;
}
const inWindow = value => value >= 195 && value <= 205;

for (const condition of ['A', 'B', 'D']) {
  for (const iteration of [1, 2, 3]) {
    const control = rowsById.get(`formal-${condition}-measurement-W0-${iteration}`);
    const controlMs = delay(control);
    for (const arm of arms) {
      const row = rowsById.get(`formal-${condition}-measurement-${arm}-${iteration}`);
      const sourcePair = report.pairs.find(pair => pair.id === row.id);
      assert.equal(sourcePair.control, control.id);
      assert.ok(['OBSERVED_MATCH', 'UNCONFIRMED'].includes(sourcePair.equivalence));
      const measuredMs = delay(row);
      const absoluteDeltaMs = Math.abs(measuredMs - controlMs);
      const timing = inWindow(controlMs) && inWindow(measuredMs) && absoluteDeltaMs <= 5;
      const preFocus = sourcePair.equivalence === 'OBSERVED_MATCH';
      const eligible = timing && preFocus;
      pairs.push({
        condition,
        iteration,
        arm,
        legacyBudget: controlMs <= 200 && measuredMs <= 200,
        timing,
        preFocus,
        eligible,
        absoluteDeltaMs,
        outlineDiffers: eligible && control.classification.outline !== row.classification.outline,
        focusVisibleDiffers: eligible && control.final.focusVisible !== row.final.focusVisible,
      });
    }
  }
}

function counts(rows) {
  return {
    pairs: rows.length,
    legacyBudget: rows.filter(row => row.legacyBudget).length,
    timing: rows.filter(row => row.timing).length,
    preFocus: rows.filter(row => row.preFocus).length,
    eligible: rows.filter(row => row.eligible).length,
    outlineDiffers: rows.filter(row => row.outlineDiffers).length,
    focusVisibleDiffers: rows.filter(row => row.focusVisibleDiffers).length,
    maxAbsoluteDeltaMs: Math.round(Math.max(...rows.map(row => row.absoluteDeltaMs)) * 1000) / 1000,
  };
}
const summary = {
  scope: 'formal timing comparison',
  head,
  run: process.env.GITHUB_RUN_ID,
  attempt: process.env.GITHUB_RUN_ATTEMPT,
  engine,
  platform,
  completedSlots: 72,
  totals: counts(pairs),
  byArm: Object.fromEntries(arms.map(arm => [arm, counts(pairs.filter(row => row.arm === arm))])),
  causalStatus: 'UNKNOWN',
};
console.log(JSON.stringify(summary, null, 2));
