import {fixtures} from './cases.mjs';
import {cancel, confirm, edit, openSession, prepare, validateEvent} from './protocol.mjs';

const byId = id => document.getElementById(id);
const json = (id, value) => { byId(id).textContent = JSON.stringify(value, null, 2); };
const labels = {budget: '予算上限', alerts: '通知', note: 'メモ'};
const describe = value => typeof value === 'boolean' ? (value ? 'あり' : 'なし') :
  value === '' ? '（空文字列）' : String(value);
const reasons = {
  INVALID_INPUT: '入力の外形が不正です。',
  UNSUPPORTED_VERSION: 'このスキーマ版には対応していません。',
  MISSING_FIELD: '必須項目がありません。',
  UNKNOWN_FIELD: '仕様にない項目があります。',
  INVALID_TYPE: '値の型または範囲が仕様と一致しません。',
  INVALID_EVENT: 'イベントの外形またはIDが不正です。',
  WRONG_TARGET: 'イベントの対象が違います。',
  DUPLICATE_EVENT: 'このイベントIDは送信済みです。',
  STALE_REVISION: '更新番号が古くなっています。',
  INVALID_CHANGES: '変更の形式または件数が不正です。',
  REVISION_LIMIT: '更新番号の上限に達しました。',
  FIELD_NOT_ALLOWED: '表示専用または未許可の項目です。',
  REPEATED_FIELD: '同じ項目の変更が重複しています。',
  BEFORE_MISMATCH: '変更前の値が現在の値と一致しません。',
  NO_CHANGE: '送信する変更がありません。',
  FIELD_ORDER: '変更項目の順序が仕様と一致しません。',
  NO_PREVIEW: '送信前に内容を確認してください。',
};
const explain = ({code}) => reasons[code] + ' [' + code + ']';
const changesText = changes => changes.map(({field, before, after}) =>
  labels[field] + ' ' + describe(before) + ' → ' + describe(after)).join('／');

const select = byId('fixture');
for (const [index, example] of fixtures.entries()) select.add(new Option(example.label, index));
let session;

function renderDraft() {
  const fields = session.draft;
  byId('budget').value = fields?.budget ?? '';
  byId('alerts').checked = fields?.alerts ?? false;
  byId('note').value = fields?.note ?? '';
}
function renderPreview() {
  const event = session.preview;
  byId('preview-json').hidden = !event;
  if (event) json('preview-json', event);
  else byId('preview-json').textContent = '';
  byId('preview-summary').textContent = event ? changesText(event.changes) : '確認待ち';
  byId('confirm').disabled = !event;
}
function renderHistory() {
  const {record, sent} = session;
  byId('count').textContent = '送信 ' + sent.length + ' 件' +
    (record ? '、現在の更新番号 ' + record.revision : '');
  byId('history').replaceChildren(...sent.map(({event, reevaluation}) => {
    const row = document.createElement('li');
    const text = document.createElement('p');
    text.textContent = changesText(event.changes) + '。再評価: ' + reevaluation.decision +
      '（予算 ' + reevaluation.budget + ' 円、通知 ' + describe(reevaluation.alerts) + '）';
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = event.eventId + ' の送信記録と規則';
    const data = document.createElement('pre');
    data.textContent = JSON.stringify({event, reevaluation}, null, 2);
    details.append(summary, data);
    row.append(text, details);
    return row;
  }));
  for (const id of ['duplicate', 'stale', 'forbidden']) byId(id).disabled = sent.length === 0;
}
function loadFixture() {
  const {input} = fixtures[Number(select.value)];
  session = openSession(input);
  json('input-json', input);
  byId('validation').textContent = session.validation.ok ? '入力を受理しました。' : explain(session.validation);
  byId('editor').disabled = !session.record;
  byId('operation').textContent = '';
  byId('comparison').textContent = '';
  renderDraft();
  renderPreview();
  renderHistory();
}

select.addEventListener('change', loadFixture);
for (const [field, read] of Object.entries({
  budget: input => input.valueAsNumber,
  alerts: input => input.checked,
  note: input => input.value,
})) {
  byId(field).addEventListener('input', event => {
    edit(session, field, read(event.currentTarget));
    renderPreview();
    byId('operation').textContent = '画面内の変更です。送信されていません。';
  });
}
byId('prepare').addEventListener('click', () => {
  const result = prepare(session, 'event-' + (session.sent.length + 1));
  renderPreview();
  byId('operation').textContent = result.ok ? '変更内容を確認できます。送信はまだ行われていません。' : explain(result);
  if (result.ok) byId('preview-title').focus();
});
byId('cancel').addEventListener('click', () => {
  cancel(session);
  renderDraft();
  renderPreview();
  byId('operation').textContent = '画面内の編集を取り消しました。';
});
byId('confirm').addEventListener('click', () => {
  const result = confirm(session);
  renderPreview();
  renderHistory();
  byId('operation').textContent = result.ok ? '模擬送信し、再評価しました。' : explain(result);
  byId('prepare').focus();
});

for (const action of ['duplicate', 'stale', 'forbidden']) {
  byId(action).addEventListener('click', () => {
    const {record, sent} = session;
    const {event} = sent.at(-1);
    const attempt = structuredClone(event);
    if (action !== 'duplicate') attempt.eventId = 'comparison-event';
    if (action === 'forbidden') {
      attempt.inputRevision = record.revision;
      attempt.changes = [{field: 'reference', before: record.fields.reference, after: '許可されていない変更'}];
    }
    byId('comparison').textContent = explain(validateEvent(record, sent, attempt));
  });
}
loadFixture();
