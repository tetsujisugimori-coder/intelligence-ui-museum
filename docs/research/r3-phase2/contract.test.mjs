import assert from 'node:assert/strict';
import test from 'node:test';
import {run, replay} from './lab.mjs';

const edit = value => ({type: 'edit', value});
const preview = {type: 'preview'};
const confirm = {type: 'confirm'};
const cancel = {type: 'cancel'};
const switchTo = caseId => ({type: 'switch', caseId});
const inject = event => ({type: 'inject', event});
const first = [edit(49999), preview, confirm];
const snapshot = ({accepted, revision, receipts, evaluations}) => [accepted, revision, receipts, evaluations];
const eligible = state => state.candidates.filter(row => row.status === '予算内').map(row => row.id);

test('01 edits invalidate previous preview and only the latest value is accepted', () => {
  const middle = [edit(60000), preview];
  const old = run(middle).state.preview;
  const result = run([...middle, edit(49999), inject(old), preview, confirm]);
  assert.deepEqual(eligible(result.frames[0]), ['A', 'B']);
  assert.deepEqual(eligible(result.frames[2]), ['A']);
  assert.equal(result.history[3].reason, '失効したプレビュー');
  assert.deepEqual(snapshot(result.state), [49999, 1, 1, 1]);
  assert.equal(result.state.next.choice, '節約案');
});

test('02 two receipts independently trace preview, send, acceptance and reevaluation', () => {
  const {history, state} = run([...first, edit(50000), preview, confirm]);
  const receipts = history.filter(row => row.type === '受領');
  assert.deepEqual(receipts.map(({receipt: r}) => [r.from, r.to, r.value]), [[0, 1, 49999], [1, 2, 50000]]);
  assert.notEqual(receipts[0].receipt.eventId, receipts[1].receipt.eventId);
  for (const [index, receipt] of receipts.entries()) {
    const sent = history[receipt.cause - 1];
    const evaluation = history[receipt.receipt.evaluationId - 1];
    assert.equal(sent.type, '送信');
    assert.equal(history[sent.cause - 1].type, 'プレビュー');
    assert.equal(evaluation.cause, receipt.seq);
    assert.equal(evaluation.choice, ['節約案', '標準案'][index]);
  }
  assert.deepEqual(snapshot(state), [50000, 2, 2, 2]);
});

test('03 cancellation restores accepted state after a receipt', () => {
  const {state, history} = run([...first, edit(60000), preview, cancel]);
  assert.equal(state.preview, null);
  assert.equal(state.draft, 49999);
  assert.deepEqual(snapshot(state), [49999, 1, 1, 1]);
  assert.deepEqual(history.at(-1).before, history.at(-1).after);
});

test('04 duplicate and stale or interrupted messages cannot advance the state', () => {
  const event = run(first.slice(0, 2)).state.preview;
  const missing = {...event};
  delete missing.value;
  const controls = [
    [event, '重複'],
    [{...event, value: 50000}, '同一IDの内容変更'],
    [{...event, eventId: 'other'}, '旧revision'],
    [{...event, eventId: 'future', revision: 2}, '順序逆転'],
    [missing, '必須項目欠落'],
    [{...event, eventId: 'read-only', revision: 1, field: 'reference'}, '表示専用欄'],
  ];
  const result = run([...first, ...controls.map(([input]) => inject(input))]);
  const rejected = result.history.filter(row => row.type === '拒否');
  assert.deepEqual(rejected.map(row => row.reason), controls.map(([, reason]) => reason));
  assert.ok(rejected.every(row => JSON.stringify(row.before) === JSON.stringify(row.after)));
  assert.deepEqual(snapshot(result.state), [49999, 1, 1, 1]);
  assert.equal(run([confirm]).history[0].reason, 'プレビューなし');
});

test('05 case isolation and deterministic verified JSON replay', () => {
  const state = run(first.slice(0, 2)).state;
  const actions = [...first.slice(0, 2), switchTo('alternate'), inject(state.preview), ...first];
  const result = run(actions);
  assert.equal(result.history[3].reason, '別ケース');
  assert.deepEqual(snapshot(result.frames[3]), [70000, 0, 0, 0]);
  assert.deepEqual(result, run(actions));
  assert.deepEqual(replay(JSON.stringify(result)), result);
  result.history.at(-1).choice = 'modified';
  assert.throws(() => replay(JSON.stringify(result)), /一致しません/);
});

test('06 missing display evidence preserves confirmed value and zero differs from unknown', () => {
  const {state, history} = run([switchTo('missing-evidence'), edit(0), preview, confirm]);
  assert.deepEqual(snapshot(state), [0, 1, 1, 1]);
  assert.equal(state.next.choice, null);
  assert.match(state.next.reason, /根拠/);
  assert.equal(history.filter(row => row.type === '送信').length, 1);
  assert.deepEqual(state.candidates.at(-1), {id: 'C', cost: null, status: '不明'});
});

test('a matching research event still requires a separate explicit confirmation', () => {
  const pending = [edit(0), preview];
  const event = run(pending).state.preview;
  const result = run([...pending, inject(event)]);
  assert.deepEqual(snapshot(result.state), [70000, 0, 0, 0]);
  assert.equal(result.history.at(-1).reason, '明示確定が必要');
  assert.deepEqual(replay(JSON.stringify(result)), result);
  assert.deepEqual(snapshot(run([...pending, inject(event), confirm]).state), [0, 1, 1, 1]);
});
