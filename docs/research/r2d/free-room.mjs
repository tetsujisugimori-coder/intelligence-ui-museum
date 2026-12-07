import {cases} from './cases.mjs';
import {alternatives, evaluate as evaluateV1, version as v1} from './rules.mjs';
import {evaluateFreeInput, operationNames, reasons, validateFreeInput} from './free-rules.mjs';

const byId = id => document.getElementById(id);
const form = byId('draft');
const goalNames = {explain: '説明のみ', act: '操作', mixed: '説明と操作'};
const states = {select: '選択', reject: '不採用', hold: '保留'};
const fieldNames = {
  reference: '架空の依頼', goal: '目的', operations: '必要な操作', operationProhibited: '操作禁止',
  limit: '予算上限', shared: '共有状態', sharedDescription: '共有の対象・内容',
  evidenceId: '資料ID', evidenceRole: '資料が支える役割', fallbackRequired: '文章代替の要否',
  fallback: '文章代替', undo: '取消経路', cooccurrence: '参考の共起件数',
};
const inputErrors = {
  MISSING_REFERENCE: '空白以外の文字を入力してください。',
  MISSING_GOAL: '目的を選んでください。',
  INVALID_VALUE: '入力できる値と範囲を確認してください。',
};
const flagFields = ['operationProhibited', 'shared', 'fallbackRequired'];
const integerFields = ['limit', 'cooccurrence'];
const initial = {
  reference: '', goal: '', operations: [], operationProhibited: false, limit: null,
  shared: false, sharedDescription: '', evidenceId: '', evidenceRole: '',
  fallbackRequired: false, fallback: '', undo: '', cooccurrence: 0,
};

let revision = 0;
let preview = null;
let confirmed = null;

function element(name, text) {
  const node = document.createElement(name);
  node.textContent = text;
  return node;
}

function readInteger(raw) {
  const text = raw.trim();
  if (text === '') return null;
  return /^\d+$/.test(text) ? Number(text) : NaN;
}

function readForm() {
  return Object.fromEntries(Object.keys(initial).map(field => {
    if (field === 'operations') {
      return [field, Array.from(form.querySelectorAll('[name="operation"]:checked'), input => input.value)];
    }
    const input = byId(field);
    if (flagFields.includes(field)) return [field, input.checked];
    if (integerFields.includes(field)) return [field, readInteger(input.value)];
    return [field, input.value];
  }));
}

function writeForm(input) {
  for (const [field, value] of Object.entries(input)) {
    if (field === 'operations') {
      for (const control of form.querySelectorAll('[name="operation"]')) {
        control.checked = value.includes(control.value);
      }
    } else if (flagFields.includes(field)) {
      byId(field).checked = value;
    } else {
      byId(field).value = value ?? '';
    }
  }
}

function describe(field, value) {
  if (field === 'goal') return goalNames[value] ?? '未入力';
  if (field === 'operations') return value.map(key => operationNames[key]).join('、') || 'なし';
  if (typeof value === 'boolean') return value ? 'あり' : 'なし';
  if (value === '' || value === null) return '未入力';
  return field === 'limit' ? value + '円' : String(value);
}

function showSnapshot(target, values) {
  const list = byId(target);
  list.replaceChildren(...Object.entries(fieldNames).flatMap(([field, label]) => [
    element('dt', label), element('dd', describe(field, values[field])),
  ]));
  list.hidden = false;
}

function clearErrors() {
  byId('issues').replaceChildren();
  byId('issues').hidden = true;
  for (const control of form.querySelectorAll('[aria-invalid]')) control.removeAttribute('aria-invalid');
}

function showErrors(errors) {
  const list = byId('issues');
  list.replaceChildren(...errors.map(({field, code}) => element('li',
    (fieldNames[field] ?? '入力') + '　' + inputErrors[code] + ' [' + code + ']')));
  list.hidden = false;
  for (const {field} of errors) byId(field)?.setAttribute('aria-invalid', 'true');
  byId('draft-status').textContent = '入力エラー。評価を更新していません。';
  const first = byId(errors[0].field);
  (first?.querySelector('input') ?? first)?.focus();
}

function invalidatePreview(status) {
  preview = null;
  byId('preview').replaceChildren();
  byId('preview').hidden = true;
  byId('preview-empty').hidden = false;
  byId('evaluate').disabled = true;
  byId('draft-status').textContent = status;
  clearErrors();
}

function showConfirmed() {
  const {snapshot, result, legacy} = confirmed;
  showSnapshot('confirmed', snapshot);
  byId('version').textContent = legacy
    ? '入力版 固定教材／規則版 ' + result.ruleVersion
    : '入力版 ' + result.inputVersion + '／規則版 ' + result.ruleVersion + '／確定リビジョン ' + result.confirmedRevision;
  byId('legacy-note').hidden = !legacy;
  byId('candidates').replaceChildren(...result.candidates.map(candidate => {
    const check = candidate.fields?.length
      ? ' 確認欄　' + candidate.fields.map(field => fieldNames[field]).join('、')
      : '';
    const text = alternatives[candidate.id] + ' ' + states[candidate.state] + ' · '
      + reasons[candidate.reason] + ' [' + candidate.reason + ']' + check;
    const item = element('li', text);
    item.dataset.state = candidate.state;
    item.dataset.reason = candidate.reason;
    return item;
  }));
  byId('explanation').hidden = !result.explanation;
  byId('explanation').textContent = result.explanation ?? '';
  byId('fallback-result').hidden = !result.fallback;
  byId('fallback-result').textContent = result.fallback ? '文章代替　' + result.fallback : '';
  byId('confirmed-heading').focus();
}

form.addEventListener('input', () => {
  invalidatePreview(confirmed ? '編集中の条件は確定結果に未反映です。' : '入力した条件は未評価です。');
});

form.addEventListener('submit', event => {
  event.preventDefault();
  invalidatePreview('');
  const {errors, snapshot} = validateFreeInput(readForm());
  if (errors.length) {
    showErrors(errors);
    return;
  }
  preview = snapshot;
  showSnapshot('preview', snapshot);
  byId('preview-empty').hidden = true;
  byId('evaluate').disabled = false;
  byId('draft-status').textContent = '確認済み。明示評価まで確定結果は維持されます。';
  byId('preview-heading').focus();
});

byId('evaluate').addEventListener('click', () => {
  if (!preview) return;
  const evaluation = evaluateFreeInput(preview, revision + 1);
  if (evaluation.errors.length) {
    showErrors(evaluation.errors);
    return;
  }
  revision = evaluation.result.confirmedRevision;
  confirmed = {snapshot: evaluation.snapshot, result: evaluation.result, legacy: false};
  invalidatePreview('確認した条件を確定し、評価しました。');
  showConfirmed();
});

byId('cancel').addEventListener('click', () => {
  writeForm(confirmed?.snapshot ?? initial);
  invalidatePreview(confirmed ? '最後に確定した条件へ戻しました。' : '入力を初期状態へ戻しました。');
});

byId('import-example').addEventListener('click', () => {
  const old = cases.find(item => item.id === 'goal').before;
  const snapshot = {
    ...initial,
    reference: '架空の旅行予算の概算を説明してください。',
    goal: 'explain',
    operations: old.operations,
    limit: old.limit,
    evidenceId: 'R2D-GOAL',
    evidenceRole: '固定教材の前後条件を比較する。',
    fallbackRequired: old.fallbackRequired,
    fallback: old.fallback,
    cooccurrence: old.cooccurrence,
  };
  confirmed = {snapshot, result: {ruleVersion: v1, candidates: evaluateV1(old), fallback: old.fallback}, legacy: true};
  writeForm(snapshot);
  invalidatePreview('固定教材の旧結果を読み込みました。');
  showConfirmed();
});
