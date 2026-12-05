const editable = ['budget', 'alerts', 'note'];
const fieldNames = [...editable, 'reference'];
const inputKeys = ['fixtureId', 'schemaVersion', 'recordId', 'revision', 'fields'];
const eventKeys = ['eventId', 'fixtureId', 'recordId', 'schemaVersion', 'inputRevision', 'changes'];

const object = value => value !== null && typeof value === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));
const exactKeys = (value, keys) => object(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const identifier = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/i.test(value);
const revision = value => Number.isSafeInteger(value) && value >= 0;
const failure = code => ({ok: false, code});
const validField = {
  budget: value => Number.isInteger(value) && value >= 0 && value <= 1_000_000,
  alerts: value => typeof value === 'boolean',
  note: value => typeof value === 'string' && value.length <= 80,
  reference: value => typeof value === 'string' && value.length > 0 && value.length <= 80,
};

export function validateInput(value) {
  if (!exactKeys(value, inputKeys) || !identifier(value.fixtureId) ||
      !identifier(value.recordId) || !revision(value.revision) || !object(value.fields)) {
    return failure('INVALID_INPUT');
  }
  if (value.schemaVersion !== 1) return failure('UNSUPPORTED_VERSION');
  if (fieldNames.some(field => !Object.hasOwn(value.fields, field))) return failure('MISSING_FIELD');
  if (!exactKeys(value.fields, fieldNames)) return failure('UNKNOWN_FIELD');
  if (fieldNames.some(field => !validField[field](value.fields[field]))) return failure('INVALID_TYPE');
  return {ok: true};
}

export function validateEvent(record, sent, event) {
  if (!exactKeys(event, eventKeys)) return failure('INVALID_EVENT');
  if (event.schemaVersion !== record.schemaVersion) return failure('UNSUPPORTED_VERSION');
  if (!identifier(event.eventId)) return failure('INVALID_EVENT');
  if (event.recordId !== record.recordId || event.fixtureId !== record.fixtureId) {
    return failure('WRONG_TARGET');
  }
  if (sent.some(entry => entry.event.eventId === event.eventId)) return failure('DUPLICATE_EVENT');
  if (event.inputRevision !== record.revision) return failure('STALE_REVISION');
  if (!Array.isArray(event.changes) || event.changes.length === 0 || event.changes.length > editable.length) {
    return failure('INVALID_CHANGES');
  }
  if (record.revision === Number.MAX_SAFE_INTEGER) return failure('REVISION_LIMIT');

  const seen = new Set();
  for (const change of event.changes) {
    if (!exactKeys(change, ['field', 'before', 'after'])) return failure('INVALID_CHANGES');
    const {field, before, after} = change;
    if (!editable.includes(field)) return failure('FIELD_NOT_ALLOWED');
    if (seen.has(field)) return failure('REPEATED_FIELD');
    if (!validField[field](before) || !validField[field](after)) return failure('INVALID_TYPE');
    if (before !== record.fields[field]) return failure('BEFORE_MISMATCH');
    if (before === after) return failure('NO_CHANGE');
    seen.add(field);
  }
  if (event.changes.some((change, index) => index > 0 &&
      editable.indexOf(event.changes[index - 1].field) >= editable.indexOf(change.field))) {
    return failure('FIELD_ORDER');
  }
  return {ok: true};
}

export function openSession(input) {
  const validation = validateInput(input);
  if (!validation.ok) return {validation, record: null, draft: null, preview: null, sent: []};
  return {validation, record: structuredClone(input), draft: {...input.fields}, preview: null, sent: []};
}

export function edit(session, field, value) {
  if (!session.record) return failure('INVALID_INPUT');
  if (!editable.includes(field)) return failure('FIELD_NOT_ALLOWED');
  session.draft[field] = value;
  session.preview = null;
  return {ok: true};
}

export function prepare(session, eventId) {
  const {record, draft, sent} = session;
  if (!record) return failure('INVALID_INPUT');
  const changes = editable.filter(field => record.fields[field] !== draft[field])
    .map(field => ({field, before: record.fields[field], after: draft[field]}));
  if (changes.length === 0) return failure('NO_CHANGE');
  const event = {
    eventId, fixtureId: record.fixtureId, recordId: record.recordId,
    schemaVersion: record.schemaVersion, inputRevision: record.revision, changes,
  };
  const validation = validateEvent(record, sent, event);
  session.preview = validation.ok ? event : null;
  return validation;
}

export function cancel(session) {
  if (!session.record) return;
  session.draft = {...session.record.fields};
  session.preview = null;
}

export function confirm(session) {
  const {record, preview, sent} = session;
  if (!preview) return failure('NO_PREVIEW');
  const validation = validateEvent(record, sent, preview);
  if (!validation.ok) return validation;
  const event = structuredClone(preview);
  for (const {field, after} of event.changes) record.fields[field] = after;
  record.revision += 1;
  const {budget, alerts} = record.fields;
  const reevaluation = {
    rule: 'travel-budget-v1', eventId: event.eventId, inputRevision: event.inputRevision,
    revision: record.revision, budget, alerts,
    decision: budget < 50_000 ? '節約案を比較' : '標準案を比較',
  };
  sent.push({event, reevaluation});
  cancel(session);
  return {ok: true, reevaluation};
}
