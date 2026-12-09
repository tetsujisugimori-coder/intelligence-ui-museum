import {blank, cryptoReason, cryptoTests, decodeBackup, encodeBackup, exactIds, fields,
  identity, maxFile, mergeClocks, results, save, scan, scopeKey} from './ticket.mjs';

const byId = id => document.getElementById(id);
const core = [
  ['IP-01', 'タップ・画面端スクロール・縦横切替'],
  ['IP-02', '文字サイズと拡大率の変更・通常表示へ復帰'],
  ['IP-03', 'VoiceOverの読み上げと操作'],
  ['IP-04', '共起行列と根拠欄', '../r2c/'],
  ['IP-05', '選択理由・模擬イベント・再評価', '../r2d/'],
  ['IP-06', '0円・通知なし・空メモ・取消・再送', '../r2e/'],
  ['IP-07', '回線切断・再接続・配信版の識別'],
  ['IP-08', '基本部品図鑑の検索・詳細・復帰', '../r2a/'],
  ['IP-09', '関係図と双方向逆引き', '../r2b/'],
  ['IP-10', '回答形式比較・予算の取消と確定', '../r2f/'],
  ['IP-11', 'R3第1次・模擬イベントと再評価', '../r3/'],
  ['IP-12', 'R3第2次・複数ターンとJSON再生', '../r3-phase2/'],
  ['IP-13', 'R1/J1・新旧分類切替', '../ui-taxonomy-switch/'],
];
const r4 = ['IP-14', 'R4 Draft・組立、共有状態、確認・取消・確定、JSON再生', '../../draft-r4/r4/'];
const subtle = globalThis.isSecureContext ? globalThis.crypto?.subtle : undefined;
const secure = Boolean(subtle);
const form = byId('sheet');
const preview = byId('import-preview');
const clockFormat = new Intl.DateTimeFormat(undefined, {dateStyle: 'short', timeStyle: 'medium'});
let target, ids, entries, prefix, pending;
let clock = {}, writer = newWriter(), inventory = {current: [], damaged: false};
let hadRecord = false, choiceRecords = [];

function newWriter() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('');
}

function plainText(id, text) {
  if (byId(id).textContent !== text) byId(id).textContent = text;
}

function editField(parent, tag, title, id) {
  const label = document.createElement('label');
  const input = document.createElement(tag);
  input.id = id;
  label.append(title, input);
  parent.append(label);
  return input;
}

function addEntry([id, title, path]) {
  const group = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = id + ' ' + title;
  group.append(legend);
  if (path) {
    const link = document.createElement('a');
    link.href = path;
    link.textContent = title + 'を開く';
    group.append(link);
  }
  const outcome = editField(group, 'select', id + ' 判定', id + '-result');
  for (const value of results) outcome.add(new Option(value, value));
  const observations = editField(group, 'textarea', id + ' 観測・再現条件・証拠名', id + '-notes');
  observations.maxLength = 1200;
  const reason = editField(group, 'input', id + ' BLOCKEDの理由', id + '-blocked');
  reason.maxLength = 240;
  const forced = !secure && cryptoTests.has(id);
  outcome.disabled = forced;
  reason.readOnly = forced;
  byId('checks').append(group);
  return {id, outcome, observations, reason, forced};
}

function display(ticket) {
  for (const name of Object.keys(fields)) byId(name).value = ticket[name] ?? '';
  const rows = new Map(ticket.tests.map(row => [row.id, row]));
  for (const {id, forced, outcome, observations, reason} of entries) {
    const row = rows.get(id);
    const previousGate = !ticket.secure && cryptoTests.has(id) && row?.blockedReason === cryptoReason;
    outcome.value = forced ? 'BLOCKED' : previousGate ? 'NOT_TESTED' : row?.result ?? 'NOT_TESTED';
    observations.value = row?.observations ?? '';
    reason.value = forced ? cryptoReason : previousGate ? '' : row?.blockedReason ?? '';
  }
}

function snapshot() {
  return {...blank(target, ids), secure,
    ...Object.fromEntries(Object.keys(fields).map(name => [name, byId(name).value])),
    tests: entries.map(({id, outcome, observations, reason}) =>
      ({id, result: outcome.value, observations: observations.value, blockedReason: reason.value})),
  };
}

function setSaveStatus(kind, text, date) {
  byId('storage-status').dataset.state = kind;
  plainText('storage-status', text);
  if (date) {
    byId('save-time').dateTime = date;
    plainText('save-time', clockFormat.format(new Date(date)));
  }
  const warning = kind === 'error' ? text : '';
  plainText('storage-alert', warning);
}

function refreshInventory() {
  inventory = scan(localStorage, prefix, ids);
  choiceRecords = inventory.current;
  const choices = byId('saved-candidate');
  const selected = choices.value;
  const conflict = choiceRecords.length > 1;
  const changed = choiceRecords.length && JSON.stringify(choiceRecords[0].clock) !== JSON.stringify(clock);
  byId('saved-candidates').hidden = !conflict && !changed;
  choices.replaceChildren(...choiceRecords.map((record, i) => new Option(
    clockFormat.format(new Date(record.ticket.recordedAt)) + ' · ' +
    (record.ticket.device || '端末名なし') + ' · ' + record.writer.slice(-6), record.writer)));
  if (choiceRecords.some(record => record.writer === selected)) choices.value = selected;
  const messages = [];
  if (conflict) messages.push('別タブの編集候補があります。現在の入力を保つ場合は先にJSONを保存してください。');
  else if (changed) messages.push('別タブに更新があります。必要なら保存候補を開いてください。');
  if (inventory.damaged) messages.push('破損した保存記録を除外しました。以前のJSONから復元できます。');
  if (hadRecord && !choiceRecords.length) messages.push('以前のローカル記録が見つかりません。画面の内容をJSONに保存してください。');
  plainText('storage-notice', messages.join(' '));
  hadRecord ||= Boolean(choiceRecords.length);
}

function persist(ticket = snapshot(), {supersede = false} = {}) {
  plainText('backup-status', '現在の入力のJSONバックアップは未作成です。');
  try {
    if (supersede) refreshInventory();
    const nextWriter = supersede ? newWriter() : writer;
    const base = supersede ? mergeClocks(inventory.current) : clock;
    clock = save(localStorage, prefix, nextWriter, base, ticket);
    writer = nextWriter;
    setSaveStatus('saved', 'このブラウザーに保存済み', ticket.recordedAt);
  } catch {
    setSaveStatus('error', '保存失敗・現在の入力は未保存です。ページを閉じる前にJSONを保存してください。');
    return false;
  }
  try { refreshInventory(); } catch {
    setSaveStatus('error', '保存データの再照合ができません。現在の入力をJSONに保存してください。');
  }
  return true;
}

function showCandidate(ticket, mode, integrity) {
  pending = {ticket, mode};
  const version = ticket.build.head + ' ／ tree ' + ticket.build.tree +
    (ticket.build.draft ? '\nR4 ' + ticket.build.draft.head + ' ／ tree ' + ticket.build.draft.tree : '');
  const header = [version, '形式 v' + ticket.schemaVersion + ' · ' + ticket.recordedAt,
    '端末 ' + ticket.device, '実施設定 ' + ticket.settings, integrity];
  for (const name of Object.keys(fields)) {
    if (!['device', 'settings'].includes(name) && ticket[name])
      header.push(byId(name).labels[0].textContent.trim() + ' ' + ticket[name]);
  }
  byId('import-summary').textContent = [...header, ...ticket.tests.map(row =>
    [row.id, row.result, row.observations, row.blockedReason].filter(Boolean).join(' · '))].join('\n');
  plainText('import-warning', mode === 'migrate'
    ? '旧形式または別の試験対象です。元記録を閲覧できます。移行で現在の判定は変更せず、参考観測だけを追記します。'
    : '同じ固定版です。確認後、この画面の試験票を置き換えます。必要なら先に現在のJSONを保存してください。');
  byId('apply-import').textContent = mode === 'migrate' ? '参考観測を移行' : 'この試験票を復元';
  preview.hidden = false;
  byId('import-title').focus();
}

function closeCandidate() {
  pending = null;
  preview.hidden = true;
  byId('import-summary').textContent = '';
}

async function readFile(file) {
  closeCandidate();
  if (!file) return;
  const revision = ++fileRevision;
  try {
    if (file.size > maxFile) throw Error('JSONが大きすぎます。');
    const inspected = await decodeBackup(await file.text(), subtle);
    if (revision !== fileRevision) return;
    const {ticket, integrity} = inspected;
    const same = ticket.schemaVersion === 2 && scopeKey(ticket.build) === prefix;
    if (same && !exactIds(ticket, ids)) throw Error('同じ固定版に必要な試験項目がそろっていません。');
    showCandidate(ticket, same ? 'restore' : 'migrate', integrity);
    plainText('status', 'JSONを確認しました。');
  } catch (error) {
    if (revision === fileRevision) plainText('status', 'JSONを読込できません。' + error.message);
  }
}

let fileRevision = 0;
byId('import-file').addEventListener('change', event => {
  const file = event.target.files[0];
  event.target.value = '';
  readFile(file);
});
byId('cancel-import').addEventListener('click', () => { closeCandidate(); byId('import-file').focus(); });
byId('apply-import').addEventListener('click', () => {
  if (!pending || !confirm('表示した内容を現在の試験票へ反映しますか？')) return;
  const {ticket, mode} = pending;
  let next = ticket;
  if (mode === 'migrate') {
    const current = snapshot();
    for (const old of ticket.tests) {
      const row = current.tests.find(item => item.id === old.id);
      if (!row || !old.observations) continue;
      const text = [row.observations, '【旧版参考 ' + ticket.build.head.slice(0, 8) + '】' + old.observations]
        .filter(Boolean).join('\n');
      if (text.length > 1200) {
        plainText('status', '移行後に観測欄の上限を超えます。現在の入力を保ちました。');
        return;
      }
      row.observations = text;
    }
    next = current;
  }
  const before = snapshot();
  display(next);
  if (!persist(snapshot(), {supersede: true})) {
    display(before);
    plainText('status', '保存失敗のため復元を取り消しました。現在の入力と原JSONを保持しました。');
    return;
  }
  closeCandidate();
  plainText('status', '試験票を反映しました。');
  byId('import-file').focus();
});
byId('open-candidate').addEventListener('click', () => {
  const record = choiceRecords.find(item => item.writer === byId('saved-candidate').value);
  if (record) showCandidate(record.ticket, 'restore', 'ローカル保存済み候補');
});
byId('reset').addEventListener('click', () => {
  if (!confirm('現在の試験票を初期化しますか？必要なら先にJSONを保存してください。')) return;
  fileRevision++;
  closeCandidate();
  const before = snapshot();
  display(blank(target, ids));
  if (!persist(snapshot(), {supersede: true})) display(before);
});
form.addEventListener('input', event => {
  if (target && event.target.matches('[data-ticket]:not([type=datetime-local]), #checks input, #checks textarea')) persist();
});
form.addEventListener('change', event => {
  if (target && event.target.matches('[data-ticket][type=datetime-local], #checks select')) persist();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!target) return;
  const ticket = snapshot();
  try {
    const content = await encodeBackup(ticket, subtle);
    const url = URL.createObjectURL(new Blob([content], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'iphone-trial-' + target.head.slice(0, 8) + '-' +
      ticket.recordedAt.slice(0, 19).replaceAll(':', '') + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const {recordedAt, ...exported} = ticket;
    const {recordedAt: now, ...current} = snapshot();
    if (JSON.stringify(current) === JSON.stringify(exported))
      plainText('backup-status', 'JSONを出力しました。ファイルに保存できたことを確認してください。');
    plainText('status', '試験票のダウンロードを開始しました。');
  } catch {
    plainText('status', 'JSON出力に失敗しました。入力は画面に残っています。');
  }
});

window.addEventListener('storage', event => {
  if (!prefix || (event.key !== null && !event.key.startsWith(prefix))) return;
  try { refreshInventory(); } catch {
    setSaveStatus('error', '保存領域にアクセスできません。JSONに保存してください。');
  }
});

async function start() {
  const response = await fetch('./build.json', {cache: 'no-store'});
  if (!response.ok) throw Error('build');
  const build = await response.json();
  target = identity(build);
  prefix = scopeKey(target);
  const tests = target.draft ? [...core, r4] : core;
  ids = tests.map(([id]) => id);
  entries = tests.map(addEntry);
  plainText('version', '配信版 ' + target.head + ' ／ tree ' + target.tree);
  if (target.draft) plainText('draft-version', '別枠 R4 Draft ' + target.draft.head + ' ／ tree ' + target.draft.tree);
  plainText('secure', secure ? '安全なコンテキスト・Web Crypto利用可。'
    : 'IP-04・08・09・13は環境BLOCKED。信頼済みLAN HTTPSで試験できます。試験票の自動保存にWeb Cryptoは不要です。');
  byId('ticket-fields').disabled = false;
  display(blank(target, ids));
  try {
    refreshInventory();
    if (choiceRecords.length === 1) {
      const restored = choiceRecords[0];
      clock = restored.clock;
      display(restored.ticket);
      setSaveStatus('restored', 'このブラウザーの記録を復元済み', restored.ticket.recordedAt);
      refreshInventory();
    } else if (choiceRecords.length > 1) {
      setSaveStatus('conflict', '保存候補があります。内容を確認して復元してください。');
    } else if (!inventory.damaged) {
      plainText('storage-status', 'この固定版のローカル保存はまだありません。');
    }
  } catch {
    setSaveStatus('error', '保存領域にアクセスできません。入力後はJSONを保存してください。');
  }
}

start().catch(() => plainText('version', '固定版情報を確認できません。配信用ZIPを展開し、サーバーから開いてください。'));
