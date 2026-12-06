import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cases} from './cases.mjs';
import {evaluate} from './rules.mjs';

const pick = {explain:['select','reject','reject'], single:['reject','select','reject'], composite:['reject','reject','select'], allHold:['hold','hold','hold'], uiHold:['reject','hold','hold']};
const expected = {
  goal:[pick.explain,pick.single,'ONE_ACTION'],
  operations:[pick.single,pick.composite,'SHARED_OR_MULTIPLE'],
  shared:[pick.single,pick.composite,'SHARED_OR_MULTIPLE'],
  'missing-limit':[pick.single,pick.allHold,'MISSING_LIMIT'],
  conflict:[pick.single,pick.allHold,'CONFLICT'],
  evidence:[pick.single,pick.allHold,'MISSING_EVIDENCE'],
  fallback:[pick.single,pick.uiHold,'MISSING_FALLBACK'],
  undo:[pick.single,pick.uiHold,'MISSING_UNDO'],
  order:[pick.composite,pick.composite,'SHARED_OR_MULTIPLE'],
  frequency:[pick.single,pick.single,'ONE_ACTION'],
  zero:[pick.single,pick.single,'ONE_ACTION'],
};
for (const {id,field,before,after} of cases) {
  test(id,() => {
    const [previous,next,reason] = expected[id];
    assert.deepEqual(Object.keys(before).filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key])),[field]);
    assert.deepEqual(evaluate(before).map(row=>row.state),previous);
    assert.deepEqual(evaluate(after).map(row=>row.state),next);
    assert.ok(evaluate(after).some(row=>row.reason===reason && row.state!=='reject'));
    if (['order','frequency','zero'].includes(id)) assert.deepEqual(evaluate(before),evaluate(after));
  });
}
test('blocking reasons have deterministic priority',() => {
  const before = cases[0].before;
  const reason = input => new Set(evaluate(input).map(row=>row.reason));
  assert.deepEqual(reason({...before,conflict:true,limit:null,evidence:false}),new Set(['CONFLICT']));
  assert.deepEqual(reason({...before,limit:null,evidence:false}),new Set(['MISSING_LIMIT']));
});
