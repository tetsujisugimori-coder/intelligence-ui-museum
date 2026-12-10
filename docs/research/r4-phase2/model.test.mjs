import assert from 'node:assert/strict';
import test from 'node:test';
import {assertComposition, encode, initialSession, perform, plansFor, project, replay, restore} from './model.mjs';

const input = (state, id, value) => perform(state, {type: 'input', id, value});
const add = (state, id, kind, parent) => perform(state, {type: 'add', id, kind, parent});
const move = (state, id, parent, index) => perform(state, {type: 'move', id, parent, index});
const edit = (state, id, fields) => perform(state, {
  type: 'edit', id, label: '編集した名前', description: '補足', visibleWhen: null, disabledWhen: null,
  layout: null, source: null, ...fields,
});
const item = (state, id) => project(state).find(row => row.id === id);
const rejected = (previous, next, pattern) => {
  assert.equal(next.events.at(-1).result, 'rejected');
  assert.match(next.events.at(-1).reason, pattern);
  assert.deepEqual(next.events.at(-1).changes, []);
  assert.deepEqual(next.items, previous.items);
  assert.deepEqual(next.inputs, previous.inputs);
};

test('fixture centers both decision nodes on one numeric input', () => {
  const initial = initialSession();
  assertComposition(initial.items);
  assert.equal(item(initial, 'budget').parent, 'inputs');
  assert.equal(item(initial, 'budget').depth, 3);
  assert.equal(item(initial, 'summary').value, 50000);
  assert.equal(item(initial, 'detail-summary').value, 50000);
  assert.deepEqual(plansFor(50000).map(({status}) => status), ['予算内', '予算超過', '不明']);
  assert.deepEqual(plansFor(60000).map(({status}) => status), ['予算内', '予算内', '不明']);
  assert.deepEqual(plansFor(0).map(({status}) => status), ['予算超過', '予算超過', '不明']);
});

test('change event records the source and all matching updated components', () => {
  const initial = initialSession();
  const updated = input(initial, 'budget', 60000);
  assert.equal(updated.events[0].from, 'budget');
  assert.deepEqual(updated.events[0].changes.map(({id}) => id), ['budget', 'summary', 'detail-summary']);
  for (const {before, after, fields} of updated.events[0].changes) {
    assert.equal(before.value, 50000);
    assert.equal(after.value, 60000);
    assert.deepEqual(fields, ['value']);
  }
  assert.equal(item(initial, 'budget').value, 50000);
});

test('switches hide nested children and independently lock input', () => {
  const hidden = input(initialSession(), 'detail-switch', false);
  assert.equal(item(hidden, 'details').visible, false);
  assert.equal(item(hidden, 'detail-summary').visible, false);
  assert.equal(item(hidden, 'detail-summary').visibilityCause, 'details');
  assert.equal(item(hidden, 'detail-summary').value, 50000);
  const locked = input(hidden, 'lock-budget', true);
  assert.equal(item(locked, 'budget').disabled, true);
  assert.equal(item(locked, 'budget').disabledCause, 'lock-budget');
  rejected(locked, input(locked, 'budget', 60000), /操作不能/);
  const unlocked = input(locked, 'lock-budget', false);
  assert.equal(item(input(unlocked, 'budget', 60000), 'summary').value, 60000);
});

test('visibility and disabled settings both propagate from a group', () => {
  let state = initialSession();
  state = add(state, 'deep-group', 'group', 'details');
  state = add(state, 'extra-amount', 'amount', 'deep-group');
  state = edit(state, 'deep-group', {layout: 'grid', disabledWhen: {source: 'lock-budget', equals: true}});
  state = input(state, 'lock-budget', true);
  assert.equal(item(state, 'extra-amount').disabled, true);
  assert.equal(item(state, 'extra-amount').disabledCause, 'deep-group');
  state = input(state, 'detail-switch', false);
  assert.equal(item(state, 'extra-amount').visible, false);
  rejected(state, input(state, 'extra-amount', 10000), /非表示/);
});

test('placement preserves IDs and allows grouping, reordered siblings and subtree removal', () => {
  let state = add(initialSession(), 'outer', 'group', null);
  state = add(state, 'nested-switch', 'toggle', 'outer');
  state = move(state, 'details', 'outer', 0);
  assert.equal(item(state, 'details').parent, 'outer');
  assert.equal(item(state, 'detail-summary').depth, 3);
  state = move(state, 'nested-switch', 'outer', 0);
  assert.equal(item(state, 'nested-switch').order, 1);
  assert.equal(item(state, 'details').order, 2);
  const removed = perform(state, {type: 'remove', id: 'outer'});
  for (const id of ['outer', 'nested-switch', 'details', 'detail-summary']) assert.equal(item(removed, id), undefined);
  assert.equal(Object.hasOwn(removed.inputs, 'nested-switch'), false);
});

test('invalid parent, cycles, duplicate identity and external reference deletion preserve composition', () => {
  const initial = initialSession();
  rejected(initial, add(initial, 'budget', 'group', null), /同じID/);
  rejected(initial, add(initial, 'bad', 'unknown', null), /登録/);
  rejected(initial, move(initial, 'details', 'budget', 0), /グループ/);
  rejected(initial, move(initial, 'trip', 'details', 0), /循環/);
  rejected(initial, edit(initial, 'inputs', {layout: 'stack', visibleWhen: {source: 'detail-switch', equals: true}}), /循環/);
  rejected(initial, perform(initial, {type: 'remove', id: 'inputs'}), /参照/);
  rejected(initial, edit(initial, 'summary', {source: 'lock-budget'}), /金額入力/);
  rejected(initial, input(initial, 'missing', 10), /見つかりません/);
  assert.throws(() => perform(initial, {type: ['input'], id: 'budget', value: 100}), /形式/);
});

test('number and toggle types are strict and budget 0 is an input value', () => {
  const initial = initialSession();
  for (const bad of [-1, 1.1, 1_000_001, '50000', true]) rejected(initial, input(initial, 'budget', bad), /入力型/);
  rejected(initial, input(initial, 'detail-switch', 1), /入力型/);
  assert.equal(item(input(initial, 'budget', 0), 'summary').value, 0);
});

test('unconnected decisions ignore an identifier named null', () => {
  let state = add(initialSession(), 'null', 'amount', null);
  state = add(state, 'constructor', 'decision', null);
  assert.equal(item(state, 'constructor').value, null);
  assert.equal(item(state, 'constructor').source, null);
});

test('checked limits reject deep nesting and excess nodes', () => {
  let state = initialSession();
  for (const [id, parent] of [['nested-one', 'details'], ['nested-two', 'nested-one'], ['nested-three', 'nested-two']]) {
    state = add(state, id, 'group', parent);
  }
  assert.equal(item(state, 'nested-three').depth, 5);
  rejected(state, add(state, 'nested-four', 'group', 'nested-three'), /5階層/);
  for (let i = state.items.length; i < 24; i++) state = add(state, 'leaf-' + i, 'decision', null);
  rejected(state, add(state, 'overflow-node', 'decision', null), /24個/);
});

test('JSON round trip reproduces accepted and rejected events with deterministic ordering', () => {
  const first = input(initialSession(), 'budget', 60000);
  const last = add(first, 'budget', 'group', null);
  assert.deepEqual(restore(encode(last)), last);
  assert.deepEqual(replay(last.operations, 0), initialSession());
  assert.deepEqual(replay(last.operations, 1), first);
  assert.deepEqual(replay(last.operations), last);
  for (const mutate of [
    value => { value.inputs.budget = 1; },
    value => { value.items[2].id = 'renamed'; },
    value => { value.events[0].from = 'other'; },
    value => { value.events.pop(); },
    value => { value.operations.reverse(); },
    value => { value.operations[0].extra = 'unknown'; },
  ]) {
    const damaged = JSON.parse(encode(last));
    mutate(damaged);
    assert.throws(() => restore(JSON.stringify(damaged)));
  }
  assert.throws(() => restore('{"version":"old"}'), /形式/);
  assert.throws(() => restore(' '.repeat(1_500_001)), /サイズ/);
  assert.throws(() => replay(last.operations, 3), /再生位置/);
});
