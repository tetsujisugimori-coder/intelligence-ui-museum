'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const [root, engine, platform, head] = process.argv.slice(2);
assert.ok(root && ['webkit', 'chromium'].includes(engine));
assert.ok(['linux', 'win32'].includes(platform));
assert.match(head, /^[0-9a-f]{40}$/);

const arms = ['W0', 'A1', 'A2', 'A3', 'A4'];
const replicates = [];
const roundMs = value => Math.round(value * 1000) / 1000;

for (const replicate of [1, 2, 3]) {
  const file = path.join(root, String(replicate), 'results.json');
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(report.phase, 'pilot');
  assert.equal(report.head, head);
  assert.equal(report.engine, engine);
  assert.equal(report.system.platform, platform);
  assert.equal(report.github.run, process.env.GITHUB_RUN_ID);
  assert.equal(report.github.attempt, process.env.GITHUB_RUN_ATTEMPT);
  assert.equal(report.exitCode, 0);
  assert.equal(report.rows.length, 8);
  assert.ok(report.rows.every(row => row.condition === 'B' && row.status === 'COMPLETE'));

  const timingRows = {};
  for (const arm of arms) {
    const matches = report.rows.filter(row => row.experiment === 'measurement' && row.arm === arm);
    assert.equal(matches.length, 1);
    const row = matches[0];
    const escape = row.steps.at(-1);
    assert.equal(escape.name, 'escape');
    const realized = row.finalStart - escape.end;
    assert.ok(Number.isFinite(realized) && realized >= 0);
    assert.ok(Number.isFinite(row.intervention.apiDuration) && row.intervention.apiDuration >= 0);
    assert.equal(row.intervention.overrun, realized > 200);
    timingRows[arm] = {
      realized,
      apiDuration: row.intervention.apiDuration,
      overrun: realized > 200,
    };
  }
  const control = timingRows.W0.realized;
  const timing = arms.map(arm => ({
    arm,
    elapsedMs: roundMs(timingRows[arm].realized),
    deltaVersusW0Ms: roundMs(timingRows[arm].realized - control),
    apiDurationMs: roundMs(timingRows[arm].apiDuration),
    exceeds200Ms: timingRows[arm].overrun,
    preFocus: arm === 'W0' ? null
      : report.pairs.find(pair => pair.id === `pilot-B-measurement-${arm}-1`)?.equivalence,
  }));
  assert.ok(timing.slice(1).every(row => ['OBSERVED_MATCH', 'UNCONFIRMED'].includes(row.preFocus)));
  replicates.push({replicate, timing});
}

const summary = {
  scope: 'timing pilot only',
  head,
  run: process.env.GITHUB_RUN_ID,
  attempt: process.env.GITHUB_RUN_ATTEMPT,
  engine,
  platform,
  completedSlots: 24,
  summaryRowsOver200Ms: replicates.flatMap(row => row.timing).filter(row => row.exceeds200Ms).length,
  replicates,
};
console.log(JSON.stringify(summary, null, 2));
