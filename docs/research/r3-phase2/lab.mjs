export const version = 'r3-dialogue-1';
export const cases = ['trip', 'alternate', 'missing-evidence'];
const candidates = [['A', 49999], ['B', 60000], ['C', null]];
const keys = (value, expected) => value && typeof value === 'object' &&
  !Array.isArray(value) && Object.keys(value).length === expected.length &&
  expected.every(key => Object.hasOwn(value, key));
const budgetValid = value => Number.isSafeInteger(value) && value >= 0 && value <= 1000000;
const same = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  return keysMatch(a, b);
};
const keysMatch = (a, b) => Object.keys(a).length === Object.keys(b).length &&
  Object.keys(a).every(key => Object.hasOwn(b, key) && same(a[key], b[key]));

function validateAction(action) {
  const fields = {edit: ['value'], preview: [], cancel: [], confirm: [], switch: ['caseId'], inject: ['event']};
  if (typeof action?.type !== 'string' || !Object.hasOwn(fields, action.type) ||
      !keys(action, ['type', ...fields[action.type]])) throw new Error('操作形式が不正です');
  if (action.type === 'edit' && !budgetValid(action.value)) throw new Error('予算は0〜1,000,000円の整数です');
  if (action.type === 'switch' && !cases.includes(action.caseId)) throw new Error('ケースが存在しません');
  if (action.type === 'inject') {
    const event = action.event;
    if (!event || typeof event !== 'object' || Array.isArray(event) ||
        !Object.keys(event).every(key => ['schema', 'caseId', 'fixtureId', 'recordId', 'rule', 'revision', 'eventId', 'previewSeq', 'field', 'value'].includes(key)) ||
        Object.values(event).some(value => typeof value === 'string' ? value.length > 64 : !Number.isSafeInteger(value))) {
      throw new Error('研究用イベントの項目が不正です');
    }
  }
}

export function run(actions = []) {
  if (!Array.isArray(actions) || actions.length > 200) throw new Error('記録は200操作までです');
  let caseId = cases[0];
  let draft = 70000;
  let accepted = draft;
  let revision = 0;
  let preview = null;
  let next = null;
  let receipts = [];
  let seen = new Map();
  let lastCause = null;
  const history = [];
  const frames = [];
  const counters = () => ({accepted, revision, receipts: receipts.length, evaluations: receipts.length});
  const snapshot = () => ({caseId, draft, ...counters(), preview: preview?.event ?? null, next,
    candidates: candidates.map(([id, cost]) => ({id, cost, status: cost === null ? '不明' : cost <= draft ? '予算内' : '予算外'}))});
  const log = (type, cause, data = {}) => {
    const seq = history.length + 1;
    history.push({seq, type, caseId, cause, ...data});
    return seq;
  };
  const reject = (reason, event) => log('拒否', preview?.seq ?? lastCause, {
    reason, eventId: event?.eventId ?? null, before: counters(), after: counters(),
  });
  const applyEvent = (event, explicitlyConfirmed) => {
    if (!event) return reject('プレビューなし');
    const expected = ['schema', 'caseId', 'fixtureId', 'recordId', 'rule', 'revision', 'eventId', 'previewSeq', 'field', 'value'];
    if (!keys(event, expected)) return reject('必須項目欠落', event);
    if (event.caseId !== caseId || event.fixtureId !== 'fictional-trip' || event.recordId !== caseId) return reject('別ケース', event);
    if (event.schema !== version || event.rule !== 'budget-v1') return reject('未対応版', event);
    if (seen.has(event.eventId)) return reject(same(event, seen.get(event.eventId)) ? '重複' : '同一IDの内容変更', event);
    if (event.revision < revision) return reject('旧revision', event);
    if (event.revision > revision) return reject('順序逆転', event);
    if (event.field !== 'budget') return reject('表示専用欄', event);
    if (!preview || !same(event, preview.event)) return reject('失効したプレビュー', event);

    if (!explicitlyConfirmed) return reject('明示確定が必要', event);

    const sent = log('送信', preview.seq, {event: {...event}});
    const from = revision;
    accepted = event.value;
    revision += 1;
    seen.set(event.eventId, event);
    preview = null;
    const receipt = {eventId: event.eventId, from, to: revision, value: accepted, evaluationId: history.length + 2};
    const received = log('受領', sent, {receipt});
    next = caseId === 'missing-evidence'
      ? {choice: null, reason: '候補の比較根拠が不足'}
      : {choice: accepted < 50000 ? '節約案' : '標準案', reason: '受理済み予算を50,000円の境界で比較'};
    lastCause = log('再評価', received, next);
    receipts.push(receipt);
  };

  for (const action of actions) {
    validateAction(action);
    switch (action.type) {
      case 'edit':
        draft = action.value;
        preview = null;
        lastCause = log('下書き', lastCause, {draft});
        break;
      case 'preview': {
        const seq = log('プレビュー', lastCause, {draft, revision});
        preview = {seq, event: {schema: version, caseId, fixtureId: 'fictional-trip', recordId: caseId,
          rule: 'budget-v1', revision, eventId: 'event-' + seq, previewSeq: seq, field: 'budget', value: draft}};
        break;
      }
      case 'cancel': {
        const before = counters();
        draft = accepted;
        const cause = preview?.seq ?? lastCause;
        preview = null;
        lastCause = log('取消', cause, {before, after: counters()});
        break;
      }
      case 'confirm': applyEvent(preview?.event, true); break;
      case 'inject': applyEvent(action.event, false); break;
      case 'switch': {
        const previousCase = caseId;
        caseId = action.caseId;
        draft = accepted = 70000;
        revision = 0;
        preview = next = null;
        receipts = [];
        seen = new Map();
        lastCause = log('ケース切替', null, {previousCase});
        break;
      }
    }
    frames.push(snapshot());
  }
  return {schema: version, fixtureId: 'fictional-trip', actions: structuredClone(actions), history, frames, state: snapshot()};
}

export function replay(text) {
  if (typeof text !== 'string' || text.length > 1000000) throw new Error('JSONが大きすぎます');
  const input = JSON.parse(text);
  if (input?.schema !== version || input.fixtureId !== 'fictional-trip') throw new Error('記録の版が違います');
  const result = run(input.actions);
  if (!same(input, result)) throw new Error('再計算した実験記録と一致しません');
  return result;
}
