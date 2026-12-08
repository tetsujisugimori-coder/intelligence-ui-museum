'use strict';
const assert = require('node:assert/strict');
const {mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const {spawnSync} = require('node:child_process');
const {test} = require('node:test');

const head = 'a'.repeat(40);
const tree = 'b'.repeat(40);
const cases = [
  ['complete', {}, true], ['wrong HEAD', {EXPECTED_HEAD: tree}, false],
  ['missing Git checkout', {FAKE_HEAD: ''}, false], ['tree failure', {FAKE_TREE: ''}, false],
  ['invalid attempt', {GITHUB_RUN_ATTEMPT: ''}, false],
  ['identity generation fails after Git succeeds', {FAKE_NODE: 'fail'}, false],
];

for (const [name, override, valid] of cases) test(name, () => {
  const temp = mkdtempSync(join(tmpdir(), 'r4-id-'));
  const location = join(temp, 'evidence');
  const env = {...process.env, PATH: temp + ':' + process.env.PATH, R4_EVIDENCE: location,
    EXPECTED_HEAD: head, FAKE_HEAD: head, FAKE_TREE: tree, FAKE_NODE: 'ok',
    GITHUB_WORKFLOW_REF: 'repo/.github/workflows/research-r4.yml@refs/pull/1/merge',
    GITHUB_WORKFLOW_SHA: head, GITHUB_RUN_ID: '22', GITHUB_RUN_ATTEMPT: '1', ...override};
  try {
    writeFileSync(join(temp, 'git'), '#!/bin/sh\ncase "$*" in\n*"HEAD^{tree}") test -n "$FAKE_TREE" && echo "$FAKE_TREE" ;;\n*" HEAD") test -n "$FAKE_HEAD" && echo "$FAKE_HEAD" ;;\n*"status"*) exit 0 ;;\n*) exit 1 ;;\nesac\n', {mode: 0o755});
    writeFileSync(join(temp, 'node'), '#!/bin/sh\ntest "$FAKE_NODE" = ok && echo v22.0.0\n', {mode: 0o755});
    const result = spawnSync('bash', [join(__dirname, 'identity.sh')], {env});
    assert.equal(result.status === 0, valid);
    const file = join(location, 'identity.txt');
    assert.equal(existsSync(file), valid);
    if (valid) assert.deepEqual(readFileSync(file, 'utf8').split('\n').slice(0, 6),
      [head, tree, env.GITHUB_WORKFLOW_REF, head, '22', '1']);
  } finally {
    rmSync(temp, {recursive: true, force: true});
  }
});
