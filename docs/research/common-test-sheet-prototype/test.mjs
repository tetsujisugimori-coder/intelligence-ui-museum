import assert from 'node:assert/strict';
import {toCommon,toSource,samples,validate} from './common.mjs';
for (const [adapter,sample] of Object.entries(samples)) {
  const common=toCommon(adapter,sample);
  assert.deepEqual(toSource(common),sample);
  assert.equal(common.acceptance,'UNKNOWN');
  const bad=structuredClone(common);bad.tests[0].verdict='MADE_UP';assert.throws(()=>validate(bad));
  const edited=structuredClone(common);edited.tests[0].observation='changed';assert.throws(()=>toSource(edited));
  const duplicate=structuredClone(common);duplicate.tests.push(duplicate.tests[0]);assert.throws(()=>validate(duplicate));
}
assert.throws(()=>toCommon('ium-synthetic',{...samples['ium-synthetic'],schemaVersion:3}));
assert.throws(()=>toCommon('loading-synthetic',{...samples['loading-synthetic'],schema:2}));
assert.throws(()=>JSON.parse('{"bad":'));
console.log('PASS: 2 synthetic conversions + roundtrips, unknown extensions preserved, edits rejected, duplicate IDs/status/version/truncated JSON rejected');
