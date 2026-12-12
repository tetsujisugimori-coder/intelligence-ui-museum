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

// 模擬実操作で保存した各段階を、初期状態から再生した各段階と比較する。
test('正常操作の全中間状態・構成・実効表示・イベントを再生と照合する', () => {
  const ops = [
    {type:'input', id:'budget', value:60000},
    {type:'input', id:'detail-switch', value:false},
    {type:'input', id:'lock-budget', value:true},
    {type:'input', id:'budget', value:70000},
  ];
  let direct = initialSession();
  const observations = ops.map(op => {
    direct = perform(direct, op);
    return structuredClone({items:direct.items, inputs:direct.inputs, view:project(direct), event:direct.events.at(-1)});
  });
  for (let i = 0; i < ops.length; i++) {
    const simulated = replay(ops, i + 1);
    assert.deepEqual({items:simulated.items, inputs:simulated.inputs, view:project(simulated), event:simulated.events.at(-1)}, observations[i], `event ${i + 1}`);
  }
});

test('欠落・重複・順序逆転・遅延・初期状態差・旧形式・途中停止を識別する', () => {
  const ops = [
    {type:'input',id:'budget',value:60000},
    {type:'input',id:'detail-switch',value:false},
    {type:'input',id:'lock-budget',value:true},
    {type:'input',id:'budget',value:70000},
  ];
  let state = initialSession();
  const expected = ops.map(op => { state = perform(state, op); return structuredClone({items:state.items, inputs:state.inputs, view:project(state), event:state.events.at(-1)}); });
  function firstDifference(candidate, start = initialSession()) {
    let actual = start;
    for (let i = 0; i < expected.length; i++) {
      if (i >= candidate.length) return {event:i+1, target:ops[i].id, reason:'missing'};
      actual = perform(actual, candidate[i]);
      const snapshot = {items:actual.items, inputs:actual.inputs, view:project(actual), event:actual.events.at(-1)};
      try { assert.deepEqual(snapshot, expected[i]); } catch {
        const keys = new Set([...Object.keys(expected[i].inputs), ...Object.keys(snapshot.inputs)]);
        const component = [...keys].find(id => !Object.is(expected[i].inputs[id], snapshot.inputs[id])) ?? null;
        return {event:i+1, target:ops[i].id, component, reason:'difference'};
      }
    }
    return candidate.length > expected.length ? {event:expected.length+1, target:candidate[expected.length].id, reason:'extra'} : null;
  }
  assert.deepEqual(firstDifference([ops[0],ops[2],ops[3]]), {event:2,target:'detail-switch',component:'detail-switch',reason:'difference'});
  assert.deepEqual(firstDifference([ops[0],ops[1],ops[1],ops[2],ops[3]]), {event:3,target:'lock-budget',component:'lock-budget',reason:'difference'});
  assert.deepEqual(firstDifference([ops[1],ops[0],ops[2],ops[3]]), {event:1,target:'budget',component:'budget',reason:'difference'});
  assert.deepEqual(firstDifference([ops[0],ops[2],ops[1],ops[3]]), {event:2,target:'detail-switch',component:'detail-switch',reason:'difference'});
  const changedInitial = initialSession(); changedInitial.inputs['detail-switch'] = false;
  assert.deepEqual(firstDifference(ops, changedInitial), {event:1,target:'budget',component:'detail-switch',reason:'difference'});
  assert.throws(() => replay([{type:'input',id:'budget',value:1,version:'old'}]));
  assert.deepEqual(firstDifference(ops.slice(0,2)), {event:3,target:'lock-budget',reason:'missing'});
});
