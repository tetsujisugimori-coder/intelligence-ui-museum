import {reasons as v1Reasons} from './rules.mjs';

export const inputVersion = 1;
export const ruleVersion = 'r2d-free-input-draft';

export const reasons = {
  ...v1Reasons,
  CONFLICT: '目的・操作禁止と指定した操作の関係を確認してください。',
  MISSING_SHARED_DESCRIPTION: 'どの操作で何を共有するかを記入してください。',
  MISSING_OPERATION: '必要な操作を選ぶか、目的を説明のみに変更してください。',
  MISSING_EVIDENCE: '資料IDと、その資料が支える操作・部品の役割を記入してください。',
};

export const operationNames = {
  filter: '絞り込み',
  compare: '比較',
  confirm: '確定',
};

const operationKeys = Object.keys(operationNames);
const goalKeys = ['explain', 'act', 'mixed'];
const textFields = ['sharedDescription', 'evidenceId', 'evidenceRole', 'fallback', 'undo'];
const flags = ['operationProhibited', 'shared', 'fallbackRequired'];
const isIntegerInRange = (value, top) => Number.isSafeInteger(value) && value >= 0 && value <= top;
const isText = value => typeof value === 'string' && Array.from(value).length <= 1000;

export function validateFreeInput(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {errors: [{field: 'input', code: 'INVALID_VALUE'}]};
  }
  const errors = [];
  const invalid = field => errors.push({field, code: 'INVALID_VALUE'});

  if (!isText(input.reference)) invalid('reference');
  else if (!input.reference.trim()) errors.push({field: 'reference', code: 'MISSING_REFERENCE'});
  if (input.goal === '') errors.push({field: 'goal', code: 'MISSING_GOAL'});
  else if (!goalKeys.includes(input.goal)) invalid('goal');
  if (!Array.isArray(input.operations) || Array.from(input.operations).some(op => !operationKeys.includes(op))) {
    invalid('operations');
  }
  for (const field of flags) {
    if (typeof input[field] !== 'boolean') invalid(field);
  }
  for (const field of textFields) {
    if (!isText(input[field])) invalid(field);
  }
  if (input.limit !== null && !isIntegerInRange(input.limit, 1000000)) invalid('limit');
  if (!isIntegerInRange(input.cooccurrence, Number.MAX_SAFE_INTEGER)) invalid('cooccurrence');

  if (errors.length) return {errors};
  const snapshot = {
    reference: input.reference,
    goal: input.goal,
    operations: operationKeys.filter(operation => input.operations.includes(operation)),
    operationProhibited: input.operationProhibited,
    shared: input.shared,
    sharedDescription: input.sharedDescription.trim(),
    limit: input.limit,
    evidenceId: input.evidenceId.trim(),
    evidenceRole: input.evidenceRole.trim(),
    fallbackRequired: input.fallbackRequired,
    fallback: input.fallback.trim(),
    undo: input.undo.trim(),
    cooccurrence: input.cooccurrence,
  };
  return {errors: [], snapshot};
}

function decide(input) {
  const row = (state, reason, fields = []) => ({state, reason, fields});
  const rows = (text, single, composite) => [
    {id: 'text', ...text}, {id: 'single', ...single}, {id: 'composite', ...composite},
  ];
  const allHold = (code, fields) => {
    const hold = row('hold', code, fields);
    return rows(hold, hold, hold);
  };
  const operations = input.operations;
  if (operations.length && (input.goal === 'explain' || input.operationProhibited)) {
    const fields = ['operations'];
    if (input.goal === 'explain') fields.push('goal');
    if (input.operationProhibited) fields.push('operationProhibited');
    return allHold('CONFLICT', fields);
  }
  if (input.shared && !input.sharedDescription) {
    return allHold('MISSING_SHARED_DESCRIPTION', ['sharedDescription']);
  }
  if (input.goal === 'explain') {
    const reject = row('reject', 'UNNEEDED_CONTROL');
    return rows(row('select', 'EXPLANATION'), reject, reject);
  }
  if (operations.length === 0) return allHold('MISSING_OPERATION', ['operations', 'goal']);
  if (input.limit === null && operations.some(op => op === 'filter' || op === 'compare')) {
    return allHold('MISSING_LIMIT', ['limit']);
  }
  const evidenceFields = ['evidenceId', 'evidenceRole'].filter(field => !input[field]);
  if (evidenceFields.length) return allHold('MISSING_EVIDENCE', evidenceFields);

  const text = row('reject', 'NEEDS_OPERATION');
  const uiHold = (code, field) => {
    const hold = row('hold', code, [field]);
    return rows(text, hold, hold);
  };
  if ((input.goal === 'mixed' || input.fallbackRequired) && !input.fallback) {
    return uiHold('MISSING_FALLBACK', 'fallback');
  }
  if (operations.includes('confirm') && !input.undo) return uiHold('MISSING_UNDO', 'undo');
  if (operations.length > 1 || input.shared) {
    return rows(text, row('reject', 'SHARED_OR_MULTIPLE'), row('select', 'SHARED_OR_MULTIPLE'));
  }
  return rows(text, row('select', 'ONE_ACTION'), row('reject', 'EXTRA_COMPLEXITY'));
}

export function evaluateFreeInput(input, confirmedRevision) {
  const {errors, snapshot} = validateFreeInput(input);
  if (errors.length) return {errors};
  if (!isIntegerInRange(confirmedRevision, Number.MAX_SAFE_INTEGER) || confirmedRevision === 0) {
    return {errors: [{field: 'revision', code: 'INVALID_VALUE'}]};
  }
  const candidates = decide(snapshot);
  const selectedUi = candidates.some(candidate => candidate.state === 'select' && candidate.id !== 'text');
  const explanation = snapshot.goal === 'mixed' && selectedUi
    ? 'UI内の説明　資料 ' + snapshot.evidenceId + ' に基づく役割は「' + snapshot.evidenceRole + '」です。'
    : '';
  return {
    errors,
    snapshot,
    result: {inputVersion, ruleVersion, confirmedRevision, candidates, explanation, fallback: snapshot.fallback},
  };
}
