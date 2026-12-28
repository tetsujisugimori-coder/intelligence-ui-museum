'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {target} = require('../select-round14/model.cjs');

const report = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
assert.equal(report.head, process.env.GITHUB_SHA);
assert.equal(report.github.run, process.env.GITHUB_RUN_ID);
assert.equal(report.github.attempt, process.env.GITHUB_RUN_ATTEMPT);
assert.equal(report.dirty, '');
assert.equal(report.exitCode, 0);
assert.equal(report.browserClosed, true);
assert.equal(report.rows.length, 24);
assert.equal(new Set(report.rows.map(row => row.id)).size, 24);

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const digest = value => createHash('sha256').update(value).digest('hex');
const inside = elapsed => elapsed >= 195 && elapsed <= 205;
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[2] + sorted[3]) / 2;
};
function state(snapshot) {
  const {html, rect, scroll, value, viewport, font, theme} = target(snapshot);
  const {focused, focusVisible, hasFocus, expanded} = snapshot;
  return {domSha256: digest(html), rect, scroll, value, viewport, font, theme,
    focused, focusVisible, hasFocus, expanded, activeTag: snapshot.active?.tag ?? null};
}
function measure(row) {
  assert.equal(row.status, 'COMPLETE');
  assert.equal(row.classification.diagnostic, 'COMPLETE');
  assert.equal(row.condition, 'B');
  assert.equal(row.arm, 'A2');
  assert.equal(row.browser, '141.0.7390.37');
  assert.equal(row.privacy.externalRequests, 0);
  assert.deepEqual(row.privacy.blockedRequests, []);
  const escapeEndMs = row.steps.at(-1).end;
  assert.equal(row.steps.at(-1).name, 'escape');
  const elapsedMs = row.finalStart - escapeEndMs;
  assert.equal(row.wait.deadlineMs, escapeEndMs + 200);
  assert.ok(elapsedMs >= 0 && Number.isFinite(elapsedMs));
  for (const entry of row.wait.timers) {
    assert.ok(entry.callbackMs >= entry.registeredMs);
    assert.equal(entry.requestedDelayMs, entry.targetMs - entry.registeredMs);
  }
  return {
    method: row.method,
    elapsedMs,
    errorMs: elapsedMs - 200,
    deadlineMs: 200,
    timers: row.wait.timers.map(timer => ({
      registeredMs: timer.registeredMs - escapeEndMs,
      targetMs: timer.targetMs - escapeEndMs,
      requestedDelayMs: timer.requestedDelayMs,
      callbackMs: timer.callbackMs - escapeEndMs,
    })),
    yields: row.wait.yields,
    cpuMs: row.wait.cpuMs,
    eventLoopActiveMs: row.wait.eventLoopActiveMs,
    before: state(row.beforeFocus),
    final: state(row.final),
    outline: row.classification.outline,
    changedPixels: row.paint.changed,
  };
}
const groups = [];
for (const trace of [false, true]) {
  const pairs = [];
  for (let iteration = 1; iteration <= 6; iteration += 1) {
    const rows = report.rows.filter(row => row.iteration === iteration && row.tracing === trace);
    assert.equal(rows.length, 2);
    const single = measure(rows.find(row => row.method === 'single'));
    const early = measure(rows.find(row => row.method === 'early'));
    const deltaMs = early.elapsedMs - single.elapsedMs;
    const beforeMatch = same(single.before, early.before);
    const finalMatch = same(single.final, early.final);
    const outcomeMatch = single.outline === early.outline
      && single.final.focusVisible === early.final.focusVisible;
    pairs.push({
      iteration, order: rows.map(row => row.method), deltaMs, beforeMatch, finalMatch, outcomeMatch,
      eligible: beforeMatch && inside(single.elapsedMs) && inside(early.elapsedMs)
        && Math.abs(deltaMs) <= 5,
      improved: Math.abs(early.errorMs) < Math.abs(single.errorMs),
      single, early,
    });
  }
  const eligible = pairs.filter(pair => pair.eligible).length;
  const improved = pairs.filter(pair => pair.improved).length;
  const effectsMatched = pairs.every(pair => pair.beforeMatch && pair.finalMatch && pair.outcomeMatch);
  const maxYields = Math.max(...pairs.map(pair => pair.early.yields));
  const medianCpuIncreaseMs = median(pairs.map(pair => pair.early.cpuMs - pair.single.cpuMs));
  const medianLoopIncreaseMs = median(pairs.map(pair =>
    pair.early.eventLoopActiveMs - pair.single.eventLoopActiveMs));
  const criterionMet = eligible >= 5 && improved >= 4 && effectsMatched
    && maxYields <= 2500 && medianCpuIncreaseMs <= 5 && medianLoopIncreaseMs <= 10;
  groups.push({trace, eligible, improved, effectsMatched, maxYields,
    medianCpuIncreaseMs, medianLoopIncreaseMs, criterionMet, pairs});
}
console.log(JSON.stringify({
  scope: 'real select timer comparison',
  head: report.head,
  run: report.github.run,
  attempt: report.github.attempt,
  system: report.system,
  slots: report.rows.length,
  candidate: groups.every(group => group.criterionMet),
  groups,
}));
