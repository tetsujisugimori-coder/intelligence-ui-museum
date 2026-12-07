import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluateFreeInput, validateFreeInput} from './free-rules.mjs';

const base = {
  reference: '<b>架空の旅行予算</b>',
  goal: 'act',
  operations: ['filter'],
  operationProhibited: false,
  shared: false,
  sharedDescription: '',
  limit: 12000,
  evidenceId: 'BOOK-1',
  evidenceRole: '架空の予算とサービスを確認する',
  fallbackRequired: false,
  fallback: '候補を文章で一覧表示する',
  undo: '',
  cooccurrence: 0,
};
const text = ['reject', 'NEEDS_OPERATION'];
const holds = code => Array(3).fill(['hold', code]);
const holdUi = code => [text, ['hold', code], ['hold', code]];
const single = [text, ['select', 'ONE_ACTION'], ['reject', 'EXTRA_COMPLEXITY']];
const composite = [text, ['reject', 'SHARED_OR_MULTIPLE'], ['select', 'SHARED_OR_MULTIPLE']];
const outcomes = [
  ['説明のみ・操作なし', {goal: 'explain', operations: [], limit: null, evidenceId: '', evidenceRole: ''},
    [['select', 'EXPLANATION'], ['reject', 'UNNEEDED_CONTROL'], ['reject', 'UNNEEDED_CONTROL']]],
  ['操作目的・操作なし', {operations: []}, holds('MISSING_OPERATION'), ['operations', 'goal']],
  ['説明と操作・操作なし', {goal: 'mixed', operations: []}, holds('MISSING_OPERATION'), ['operations', 'goal']],
  ['説明と絞り込み', {goal: 'mixed'}, single],
  ['説明と絞り込みと比較', {goal: 'mixed', operations: ['filter', 'compare']}, composite],
  ['説明と必要操作が矛盾', {goal: 'explain'}, holds('CONFLICT'), ['operations', 'goal']],
  ['操作禁止と必要操作が矛盾', {operationProhibited: true, limit: null}, holds('CONFLICT'),
    ['operations', 'operationProhibited']],
  ['共有の対象が不足', {shared: true, limit: null, operations: []}, holds('MISSING_SHARED_DESCRIPTION'), ['sharedDescription']],
  ['共有が必要', {shared: true, sharedDescription: '絞り込みと説明で予算を共有'}, composite],
  ['予算0円', {limit: 0}, single],
  ['予算不足が根拠不足に優先', {limit: null, evidenceRole: ''}, holds('MISSING_LIMIT'), ['limit']],
  ['根拠の役割が不足', {evidenceRole: ' '}, holds('MISSING_EVIDENCE'), ['evidenceRole']],
  ['併用の代替不足', {goal: 'mixed', fallback: ''}, holdUi('MISSING_FALLBACK'), ['fallback']],
  ['代替不足が確定の取消経路不足に優先',
    {operations: ['confirm'], limit: null, fallbackRequired: true, fallback: ''}, holdUi('MISSING_FALLBACK'), ['fallback']],
  ['取消経路不足', {operations: ['confirm'], limit: null}, holdUi('MISSING_UNDO'), ['undo']],
  ['取消できる確定単独は予算不要', {operations: ['confirm'], limit: null, undo: '確定記録から元に戻す'}, single],
];

for (const [name, difference, expected, fields] of outcomes) {
  test(name, () => {
    const {result, errors} = evaluateFreeInput({...base, ...difference}, 1);
    assert.deepEqual(errors, []);
    assert.deepEqual(result.candidates.map(({state, reason}) => [state, reason]), expected);
    if (fields) assert.deepEqual(result.candidates.find(({state}) => state === 'hold').fields, fields);
    if (difference.goal === 'mixed' && expected.some(([state, reason]) => state === 'select' && reason !== 'EXPLANATION')) {
      assert.match(result.explanation, /BOOK-1/);
      assert.equal(result.fallback, base.fallback);
    }
  });
}

test('操作順・重複・参考文・共起件数が選択を変えない', () => {
  const first = evaluateFreeInput({...base, operations: ['filter', 'compare']}, 2);
  const second = evaluateFreeInput({
    ...base, operations: ['compare', 'filter', 'compare'], reference: '自由記述だけを変えた', cooccurrence: 999,
  }, 2);
  assert.deepEqual(first.result, second.result);
  assert.deepEqual(second.snapshot.operations, ['filter', 'compare']);
  assert.equal(first.snapshot.reference, base.reference);
  assert.equal(second.result.inputVersion, 1);
  assert.equal(second.result.ruleVersion, 'r2d-free-input-draft');
  assert.equal(second.result.confirmedRevision, 2);
  assert.notDeepEqual(evaluateFreeInput({...base, operations: ['compare']}, 2).result.candidates, first.result.candidates);
});

test('未知の選択肢・欠けた操作配列・数値の型・未確定の目的は結果を発行しない', () => {
  for (const [field, value, code] of [
    ['goal', '', 'MISSING_GOAL'], ['goal', 'other', 'INVALID_VALUE'],
    ['operations', ['filter', 'unknown'], 'INVALID_VALUE'], ['operations', Array(1), 'INVALID_VALUE'],
    ['limit', '0', 'INVALID_VALUE'], ['limit', 1.5, 'INVALID_VALUE'], ['limit', 1000001, 'INVALID_VALUE'],
    ['shared', 'true', 'INVALID_VALUE'], ['cooccurrence', -1, 'INVALID_VALUE'],
  ]) {
    const output = evaluateFreeInput({...base, [field]: value}, 1);
    assert.deepEqual(output, {errors: [{field, code}]});
  }
  assert.deepEqual(evaluateFreeInput(base, 0), {errors: [{field: 'revision', code: 'INVALID_VALUE'}]});
});

test('空白参考文を拒否しUnicode上限とリテラル文字を保持する', () => {
  assert.deepEqual(validateFreeInput({...base, reference: ' \u3000'}).errors,
    [{field: 'reference', code: 'MISSING_REFERENCE'}]);
  const max = '旅🚋'.repeat(500);
  assert.equal(validateFreeInput({...base, reference: max}).snapshot.reference, max);
  assert.deepEqual(validateFreeInput({...base, reference: max + 'a'}).errors,
    [{field: 'reference', code: 'INVALID_VALUE'}]);
  assert.equal(validateFreeInput(base).snapshot.reference, base.reference);
});
