import assert from 'node:assert/strict';
import test from 'node:test';
import {fixtures} from './cases.mjs';
import {cancel, confirm, edit, openSession, prepare, validateInput, validateEvent} from './protocol.mjs';

const source = fixtures[0].input;
const makeSession = () => openSession(source);
const reject = code => ({ok: false, code});
const draft = session => {
  edit(session, 'note', '');
  edit(session, 'alerts', false);
  edit(session, 'budget', 0);
  assert.deepEqual(prepare(session, 'event-1'), {ok: true});
  return structuredClone(session.preview);
};

test('0、false、空文字列を保持し、欠落・型違い・旧版を拒否する', () => {
  assert.equal(validateInput(source).ok, true);
  assert.deepEqual(openSession(fixtures[1].input).draft,
    {budget: 0, alerts: false, note: '', reference: '架空の週末旅行'});
  for (const [index, code] of [[2,'MISSING_FIELD'],[3,'INVALID_TYPE'],[4,'UNSUPPORTED_VERSION']]) {
    const session = openSession(fixtures[index].input);
    assert.deepEqual(session.validation, reject(code));
    assert.equal(session.record, null);
    assert.deepEqual(prepare(session, 'event-1'), reject('INVALID_INPUT'));
  }
  assert.deepEqual(validateInput({...source, fields: {...source.fields, extra: true}}), reject('UNKNOWN_FIELD'));
  assert.deepEqual(validateInput({...source, fields: {...source.fields, alerts: 'false'}}), reject('INVALID_TYPE'));
});

test('編集・プレビューは未送信、明示確定は同じ変更順で一度だけ反映する', () => {
  const session = makeSession();
  const event = draft(session);
  assert.deepEqual(event, {
    eventId:'event-1', fixtureId:'trip-budget', recordId:'trip-01', schemaVersion:1, inputRevision:1,
    changes:[
      {field:'budget', before:65_000, after:0},
      {field:'alerts', before:true, after:false},
      {field:'note', before:'交通費を含める', after:''},
    ],
  });
  assert.deepEqual(session.sent, []);
  assert.equal(session.record.revision, 1);
  assert.deepEqual(confirm(session), {ok:true, reevaluation:{
    rule:'travel-budget-v1', eventId:'event-1', inputRevision:1, revision:2,
    budget:0, alerts:false, decision:'節約案を比較',
  }});
  assert.deepEqual(session.sent[0].event, event);
  assert.equal(session.record.fields.reference, source.fields.reference);
  assert.equal(source.fields.budget, 65_000);
  assert.deepEqual(confirm(session), reject('NO_PREVIEW'));
  assert.equal(session.sent.length, 1);
});

test('取消とプレビュー後の編集が以前の確定を無効にする', () => {
  const session = makeSession();
  draft(session);
  cancel(session);
  assert.deepEqual(confirm(session), reject('NO_PREVIEW'));
  assert.deepEqual(session.draft, session.record.fields);
  draft(session);
  edit(session, 'budget', 50_000);
  assert.deepEqual(confirm(session), reject('NO_PREVIEW'));
  assert.equal(session.sent.length, 0);
  assert.equal(session.record.revision, 1);
  prepare(session, 'event-1');
  assert.equal(confirm(session).reevaluation.decision, '標準案を比較');
});

test('重複・古い更新番号・未許可項目を拒否し、状態を維持する', () => {
  const session = makeSession();
  const event = draft(session);
  confirm(session);
  const snapshot = structuredClone(session);
  const {record, sent} = session;
  assert.deepEqual(validateEvent(record, sent, event), reject('DUPLICATE_EVENT'));
  const fresh = {...event, eventId:'event-2'};
  assert.deepEqual(validateEvent(record, sent, fresh), reject('STALE_REVISION'));
  assert.deepEqual(validateEvent(record, sent, {...fresh, inputRevision:2,
    changes:[{field:'reference', before:record.fields.reference, after:'changed'}]}), reject('FIELD_NOT_ALLOWED'));
  assert.deepEqual(edit(session, '__proto__', {}), reject('FIELD_NOT_ALLOWED'));
  assert.deepEqual(session, snapshot);
});

test('型・変更前値・項目の重複や順序・対象違い・更新番号上限を検証する', () => {
  const session = makeSession();
  const event = draft(session);
  const [first, second] = event.changes;
  const check = (override, code) => assert.deepEqual(
    validateEvent(session.record, [], {...event, ...override}), reject(code));
  check({changes:[{...first, before:1}]}, 'BEFORE_MISMATCH');
  check({changes:[{...first, after:'0'}]}, 'INVALID_TYPE');
  check({changes:[{...first, after:first.before}]}, 'NO_CHANGE');
  check({changes:[first, first]}, 'REPEATED_FIELD');
  check({changes:[second, first]}, 'FIELD_ORDER');
  check({changes:[, first]}, 'INVALID_CHANGES');
  check({recordId:'trip-02'}, 'WRONG_TARGET');
  check({schemaVersion:0}, 'UNSUPPORTED_VERSION');
  const end = openSession({...source, revision:Number.MAX_SAFE_INTEGER});
  edit(end, 'budget', 10);
  assert.deepEqual(prepare(end, 'event-1'), reject('REVISION_LIMIT'));
});
