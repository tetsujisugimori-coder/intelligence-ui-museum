'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const operation = process.argv[2];
const variant = process.argv[3];
assert.ok(['source', 'freeze'].includes(operation));
assert.ok(['active', 'suppressed'].includes(variant));
const repo = path.resolve(__dirname, '../..');
const work = path.join(repo, '.work/v10');
const source = fs.readFileSync(path.join(repo, 'apps/v10/src/select-focus-return.ts'), 'utf8');
const originalCall = '      trigger.focus({ preventScroll: true });';
assert.equal(source.split(originalCall).length, 2);
const counter = "      Reflect.set(globalThis, '__museumDiagnosticFallbackVisits', (Reflect.get(globalThis, '__museumDiagnosticFallbackVisits') ?? 0) + 1);";
const resolvedSource = mode => source.replace(originalCall,
  counter + '\n' + (mode === 'active' ? originalCall : '      void trigger;'));
const workPath = path.join(work, 'src/select-focus-return.ts');
const current = fs.readFileSync(workPath, 'utf8');
const build = path.join(work, 'dist');
const storedBuild = path.join(work, 'diagnostic-' + variant);

assert.ok(!fs.existsSync(storedBuild));
if (operation === 'source') {
  assert.ok(!fs.existsSync(build));
  assert.equal(current, variant === 'active' ? source : resolvedSource('active'));
  fs.writeFileSync(workPath, resolvedSource(variant));
} else {
  assert.equal(current, resolvedSource(variant));
  assert.ok(fs.statSync(path.join(build, 'index.html')).isFile());
  fs.renameSync(build, storedBuild);
}
