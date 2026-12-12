import test from 'node:test';
import assert from 'node:assert/strict';
import {encode, initialSession, perform, project, replay, restore} from './model.mjs';

test('各操作直後の状態と再生状態が一致し、元の状態は保持される', () => {
  let current = initialSession();
  const steps = [
    {type:'input', id:'budget', value:60000},
    {type:'input', id:'detail-switch', value:false},
    {type:'add', id:'budget', kind:'amount', parent:'inputs'},
    {type:'move', id:'inputs', parent:'inputs', index:0},
    {type:'input', id:'absent', value:1},
  ];
  for (const [i, op] of steps.entries()) {
    current = perform(current, op);
    const snapshot = encode(current);
    const historical = replay(current.operations, i);
    assert.equal(historical.operations.length, i);
    assert.equal(encode(current), snapshot);
    assert.deepEqual(replay(current.operations), current);
    assert.deepEqual(project(replay(current.operations)), project(current));
  }
  assert.deepEqual(current.events.map(e => e.result), ['accepted','accepted','rejected','rejected','rejected']);
});

test('異常JSONは拒否し、呼び出し元の正常状態は変わらない', () => {
  const valid = perform(initialSession(), {type:'input',id:'budget',value:75000});
  const before = encode(valid);
  const inputs = [];
  const bad = JSON.parse(before); bad.items.push(bad.items[0]); inputs.push(JSON.stringify(bad));
  const cycle = JSON.parse(before); cycle.items[0].parent = cycle.items[0].id; inputs.push(JSON.stringify(cycle));
  const broken = JSON.parse(before); broken.operations[0].id = 'missing'; inputs.push(JSON.stringify(broken));
  const newer = JSON.parse(before); newer.version = 'future'; inputs.push(JSON.stringify(newer));
  inputs.push(before.slice(0,-3), ' '.repeat(1500001));
  for (const input of inputs) {
    assert.throws(() => restore(input));
    assert.equal(encode(valid), before);
  }
  assert.deepEqual(restore(before), valid);
});
