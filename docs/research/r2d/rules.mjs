export const version = 'r2d-v1';
export const alternatives = {
  text: '文章',
  single: '単一UI',
  composite: '複合UI',
};
export const reasons = {
  CONFLICT: '矛盾する条件を解消してください。',
  MISSING_LIMIT: '予算上限を指定してください。0円も有効です。',
  MISSING_EVIDENCE: '比較や確定の根拠を補ってください。',
  EXPLANATION: '説明だけで目的を達成できます。',
  UNNEEDED_CONTROL: 'この依頼に操作は不要です。',
  NEEDS_OPERATION: '絞り込みや確認の操作が必要です。',
  MISSING_FALLBACK: '必須の文章代替を用意してください。',
  MISSING_UNDO: '確定前後の取消手段を用意してください。',
  SHARED_OR_MULTIPLE: '複数の操作または共有状態が必要です。',
  ONE_ACTION: '一つの操作で目的を達成できます。',
  EXTRA_COMPLEXITY: '複合UIにすると不要な操作が加わります。',
};

export function evaluate(input) {
  const rows = (text, single, composite) =>
    Object.entries({text, single, composite}).map(([id, [state, reason]]) => ({id, state, reason}));
  if (input.conflict || !Number.isFinite(input.limit) || input.limit < 0 || !input.evidence) {
    const reason = input.conflict ? 'CONFLICT'
      : !Number.isFinite(input.limit) || input.limit < 0 ? 'MISSING_LIMIT' : 'MISSING_EVIDENCE';
    const hold = ['hold', reason];
    return rows(hold, hold, hold);
  }
  if (input.goal === 'explain') {
    const reject = ['reject', 'UNNEEDED_CONTROL'];
    return rows(['select', 'EXPLANATION'], reject, reject);
  }
  const text = ['reject', 'NEEDS_OPERATION'];
  const operations = new Set(input.operations);
  if (input.fallbackRequired && !input.fallback || operations.has('confirm') && !input.undo) {
    const hold = ['hold', input.fallbackRequired && !input.fallback ? 'MISSING_FALLBACK' : 'MISSING_UNDO'];
    return rows(text, hold, hold);
  }
  if (operations.size > 1 || input.shared) {
    return rows(text, ['reject', 'SHARED_OR_MULTIPLE'], ['select', 'SHARED_OR_MULTIPLE']);
  }
  return rows(text, ['select', 'ONE_ACTION'], ['reject', 'EXTRA_COMPLEXITY']);
}
