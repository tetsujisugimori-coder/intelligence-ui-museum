import {encode, initialSession, kinds, perform, plansFor, project, recordByteLimit, replay, restore} from './model.mjs';

const $ = id => document.getElementById(id);
const storageKey = 'ium:r4-phase3:synthetic:v1';
let loadedRevision = null;
const yen = amount => amount === null ? '未接続' : amount.toLocaleString('ja-JP') + '円';
const actions = {input: '入力', add: '追加', edit: '属性変更', move: '配置変更', remove: '削除'};
const differences = {
  parent: '親', kind: '部品の種類', label: 'ラベル', description: '補足', order: '並び順', depth: '階層',
  layout: '配置', source: '入力元', visible: '表示', disabled: '操作不能', value: '値',
  visibleWhen: '表示条件', disabledWhen: '操作不能の条件', visibilityCause: '表示の根拠', disabledCause: '操作不能の根拠',
};
const make = (tag, text, attributes = {}) => {
  const node = document.createElement(tag);
  if (text !== null) node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
};

let session = initialSession();
let selected = 'inputs';
let eventIndex = 0;
let cursor = null;
let replayTimer = null;
let playing = false;
let fileRevision = 0;
const viewSession = () => cursor === null ? session : replay(session.operations, cursor);
const inReplay = () => cursor !== null;

function notice(text, error = false) {
  $('live-feedback').textContent = text;
  $('live-feedback').dataset.error = String(error);
}

function keepFocus(id) {
  if (!id) return;
  const prior = $(id);
  const fallback = $('select-' + selected) ?? $('preview-title');
  const target = prior && !prior.disabled && prior.getClientRects().length ? prior : fallback;
  if (!target.getClientRects().length) $('preview-title').focus({preventScroll: true});
  else if (target !== document.activeElement) target.focus({preventScroll: true});
}

function act(operation, select) {
  if (inReplay()) return;
  const focus = document.activeElement?.id;
  try {
    session = perform(session, operation);
    const event = session.events.at(-1);
    eventIndex = event.sequence;
    if (event.result === 'accepted' && select) selected = select;
    render();
    notice(event.reason || actions[event.action] + 'を記録しました。', event.result === 'rejected');
    keepFocus(focus);
  } catch (error) { notice(error.message, true); }
}

function setMode(mode) {
  $('workspace').dataset.mode = mode;
  $('normal-mode').setAttribute('aria-pressed', String(mode === 'normal'));
  $('debug-mode').setAttribute('aria-pressed', String(mode === 'debug'));
  $('debug').hidden = mode === 'normal';
}

function title(row, heading = 'h3') {
  const label = make(heading, row.label, {id: 'heading-' + row.id});
  const head = make('header', null, {class: 'stage-head'});
  head.append(label);
  if (row.description) head.append(make('p', row.description, {class: 'help'}));
  return head;
}

function inputValue(id, input) {
  if (input.value === '' || !input.validity.valid) {
    input.setAttribute('aria-invalid', 'true');
    notice('予算は0〜1,000,000円の整数で入力してください。', true);
    return;
  }
  if (session.inputs[id] === input.valueAsNumber) {
    input.removeAttribute('aria-invalid');
    return;
  }
  act({type: 'input', id, value: input.valueAsNumber});
}

function previewControl(row, rows) {
  const part = make(row.kind === 'group' ? 'section' : 'article', null, {
    id: 'part-' + row.id, class: row.kind === 'group' ? 'stage-group' : 'stage-control', 'aria-labelledby': 'heading-' + row.id,
  });
  const inputId = 'input-' + row.id;
  if (row.kind === 'group') {
    part.append(title(row));
    const children = make('div', null, {class: 'stage-content', 'data-layout': row.layout});
    children.append(...rows.filter(item => item.parent === row.id && item.visible).map(item => previewControl(item, rows)));
    if (!children.childElementCount) children.append(make('p', '表示できる部品がありません。', {class: 'help'}));
    part.append(children);
  } else if (row.kind === 'decision') {
    part.append(title(row, 'h4'));
    if (row.value === null) part.append(make('p', '金額入力を接続すると候補を判定します。', {class: 'help'}));
    else {
      const plans = make('ul', null, {class: 'plan-results'});
      part.append(make('p', '現在の予算 ' + yen(row.value), {class: 'help'}));
      for (const plan of plansFor(row.value)) {
        const line = make('li', null, {'data-plan': plan.id});
        line.append(make('span', plan.id + ' ' + plan.name + ' · ' + (plan.cost === null ? '未見積もり' : yen(plan.cost))),
          make('strong', plan.status, {'data-plan-state': plan.status}));
        plans.append(line);
      }
      part.append(plans);
    }
  } else {
    const isToggle = row.kind === 'toggle';
    const input = make('input', null, isToggle ? {id: inputId, type: 'checkbox'} :
      {id: inputId, type: 'number', min: '0', max: '1000000', step: '1', inputmode: 'numeric'});
    const label = make('label', null, {for: inputId, class: isToggle ? 'toggle' : ''});
    const labelText = make('span', row.label, {id: 'heading-' + row.id});
    if (isToggle) {
      input.checked = row.value;
      label.append(input, labelText);
      input.addEventListener('change', () => act({type: 'input', id: row.id, value: input.checked}));
    } else {
      input.value = row.value;
      label.append(labelText, input);
      input.addEventListener('change', () => inputValue(row.id, input));
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); inputValue(row.id, input); }
      });
    }
    input.disabled = row.disabled || inReplay();
    part.append(label);
    const notes = [];
    if (row.description) notes.push(row.description);
    if (row.disabled) notes.push('操作不能の条件が成立しています。');
    if (notes.length) {
      const id = 'help-' + row.id;
      input.setAttribute('aria-describedby', id);
      part.append(make('p', notes.join(' '), {id, class: 'help'}));
    }
  }
  return part;
}

function treeList(parent, rows) {
  const list = make('ul', null, {class: 'tree'});
  for (const row of rows.filter(item => item.parent === parent)) {
    const activeEvent = session.events.find(event => event.sequence === eventIndex);
    const changed = activeEvent?.changes.some(change => change.id === row.id) ?? false;
    const li = make('li', null, {'data-node-id': row.id, 'data-changed': changed});
    const select = make('button', null, {type: 'button', class: 'tree-node', id: 'select-' + row.id,
      'aria-pressed': row.id === selected});
    select.append(make('span', row.label), make('small', row.id + ' · ' + kinds[row.kind] +
      (row.visible ? row.disabled ? ' · 操作不能' : '' : ' · 非表示') + (changed ? ' · 更新対象' : '')));
    select.addEventListener('click', () => {
      selected = row.id;
      render();
      $(select.id).focus({preventScroll: true});
    });
    li.append(select);
    if (row.kind === 'group' && rows.some(item => item.parent === row.id)) li.append(treeList(row.id, rows));
    list.append(li);
  }
  return list;
}

function choices(id, list, desired) {
  const select = $(id);
  select.replaceChildren(...list.map(([value, label]) => make('option', label, {value})));
  if (list.some(([value]) => value === desired)) select.value = desired;
}

function names(rows) { return new Map(rows.map(node => [node.id, node.label])); }
function conditionText(condition, lookup) {
  return condition ? (lookup.get(condition.source) ?? condition.source) + '（' + condition.source + '）が' +
    (condition.equals ? 'オン' : 'オフ') : 'なし';
}
function conditionValue(condition) { return condition ? condition.source + '/' + Number(condition.equals) : ''; }
function readCondition(id) {
  const value = $(id).value;
  if (!value) return null;
  const [source, equals] = value.split('/');
  return {source, equals: equals === '1'};
}
function scalar(value, kind) {
  if (kind === 'amount' || kind === 'decision') return yen(value);
  if (typeof value === 'boolean') return value ? 'オン' : 'オフ';
  return '—';
}

function readState(row, lookup) {
  if (!row) return [];
  const items = [
    ['部品ID', row.id],
    ['親・順番', (row.parent ? lookup.get(row.parent) + '（' + row.parent + '）' : 'ルート') + ' · ' + row.order + '番目'],
    ['値', scalar(row.value, row.kind)],
    ['表示', row.visible ? '表示中' : '非表示 · ' + row.visibilityCause],
    ['操作', row.disabled ? '操作不能 · ' + row.disabledCause : '制限なし'],
    ['表示条件', conditionText(row.visibleWhen, lookup)],
    ['操作不能の条件', conditionText(row.disabledWhen, lookup)],
  ];
  if (row.kind === 'decision') items.push(['入力元', row.source ? lookup.get(row.source) + '（' + row.source + '）' : '未接続']);
  return items.flatMap(([name, value]) => [make('dt', name), make('dd', value)]);
}

function renderEditor(rows) {
  const row = rows.find(item => item.id === selected);
  const parentOptions = [['', 'ルート'], ...rows.filter(item => item.kind === 'group')
    .map(item => [item.id, item.label + '（' + item.id + '）'])];
  const toggleOptions = [['', '条件なし'], ...rows.filter(item => item.kind === 'toggle').flatMap(item => [
    [item.id + '/1', item.label + ' がオン'], [item.id + '/0', item.label + ' がオフ'],
  ])];
  choices('add-parent', parentOptions, row?.kind === 'group' ? row.id : row?.parent ?? '');
  $('edit-controls').hidden = !row;
  $('selected-title').textContent = row ? row.label + ' · ' + row.id + ' · ' + kinds[row.kind] : 'ツリーの部品を選んでください。';
  const lookup = names(rows);
  $('selected-state').replaceChildren(...readState(row, lookup));
  $('all-state').replaceChildren(...rows.map(item => {
    const state = readState(item, lookup);
    return make('li', item.label + '　' + state.filter((_, i) => i % 2).map(node => node.textContent).join('／'));
  }));
  if (!row) return;
  $('node-label').value = row.label;
  $('node-description').value = row.description;
  $('layout-field').hidden = row.kind !== 'group';
  $('node-layout').value = row.layout ?? 'stack';
  $('binding-field').hidden = row.kind !== 'decision';
  choices('node-source', [['', '未接続'], ...rows.filter(item => item.kind === 'amount')
    .map(item => [item.id, item.label + '（' + item.id + '）'])], row.source ?? '');
  choices('node-visible', toggleOptions, conditionValue(row.visibleWhen));
  choices('node-disabled', toggleOptions, conditionValue(row.disabledWhen));
  choices('move-parent', parentOptions.filter(([id]) => id !== row.id), row.parent ?? '');
  for (const id of ['node-label', 'node-description', 'node-layout', 'node-source', 'node-visible', 'node-disabled',
    'apply-properties', 'move-parent', 'move-node', 'remove-node']) $(id).disabled = inReplay();
  $('move-up').disabled = inReplay() || row.order === 1;
  $('move-down').disabled = inReplay() || row.order === rows.filter(item => item.parent === row.parent).length;
}

function describeChange(change) {
  if (!change.before || !change.after) {
    const row = change.before ?? change.after;
    return make('li', row.id + ' · ' + row.label + ' · ' + (change.before ? '削除' : '追加'));
  }
  const pair = key => {
    const from = change.before[key], to = change.after[key];
    function format(value) {
      if (key === 'value') return scalar(value, change.after.kind);
      if (typeof value === 'boolean') return value ? 'はい' : 'いいえ';
      if (value && typeof value === 'object') return conditionText(value, new Map());
      return value ?? 'なし';
    }
    return differences[key] + ' ' + format(from) + ' → ' + format(to);
  };
  const li = make('li', null);
  li.append(make('strong', change.id + ' · ' + change.after.label),
    make('span', change.fields.map(pair).join(' ／ '), {class: 'diff-value'}));
  return li;
}

function renderEvents(events) {
  if (eventIndex > events.length) eventIndex = events.length;
  const term = $('event-filter').value.trim().toLowerCase();
  const matches = events.filter(event => [event.from, event.action, actions[event.action], event.result, event.reason, event.result === 'accepted' ? '受理' : '拒否'].join(' ').toLowerCase().includes(term));
  choices('event-choice', matches.length ? matches.toReversed().map(event => [String(event.sequence), '#' + event.sequence + ' ' +
    actions[event.action] + ' · ' + event.from + ' · ' + (event.result === 'accepted' ? '受理' : '拒否')]) : [['0', '該当なし']],
  String(eventIndex));
  const event = events.find(item => item.sequence === eventIndex);
  const output = $('event-detail');
  output.replaceChildren();
  if (!event) { output.append(make('p', '部品を操作するとここに記録されます。', {class: 'muted'})); return; }
  output.append(make('p', '発生元 ' + event.from + ' · ' + (event.reason || event.changes.length + '部品に変化'),
    {class: 'event-status', 'data-event-result': event.result, 'data-event-source': event.from}));
  if (event.changes.length) {
    const list = make('ul', null, {class: 'diff-list'});
    list.append(...event.changes.map(describeChange));
    output.append(list);
  }
}

function render() {
  const state = viewSession();
  const rows = project(state);
  if (!rows.some(item => item.id === selected)) selected = rows[0]?.id ?? '';
  $('preview').replaceChildren(...rows.filter(item => item.parent === null && item.visible).map(item => previewControl(item, rows)));
  if (!$('preview').childElementCount) $('preview').append(make('p', '表示できる部品がありません。', {class: 'help'}));
  $('live-count').textContent = rows.filter(item => item.visible).length + '部品を表示';
  $('tree-count').textContent = rows.length + '部品';
  $('tree').replaceChildren(treeList(null, rows));
  renderEditor(rows);
  renderEvents(session.events);
  $('replay-position').textContent = inReplay() ? '再生中 ' + cursor + ' / ' + session.operations.length + '件' : '';
  $('start-replay').disabled = inReplay() || !session.operations.length;
  $('step-replay').disabled = !inReplay() || cursor >= session.operations.length;
  $('back-replay').disabled = !inReplay() || cursor <= 0;
  $('end-replay').disabled = !inReplay();
  $('auto-replay').disabled = !inReplay() || playing || cursor >= session.operations.length;
  $('pause-replay').disabled = !playing;
  for (const id of ['add-kind', 'add-parent', 'add-node', 'save-session', 'load-session', 'import-json', 'reset-session',
    'fault-duplicate', 'fault-cycle', 'fault-unknown']) $(id).disabled = inReplay();
}

function readBack(raw) {
  const next = restore(raw);
  session = next;
  eventIndex = next.events.length;
  fileRevision++;
  render();
}

function currentRow() { return project(viewSession()).find(row => row.id === selected); }
function newId(base) {
  let i = session.operations.length + 1;
  while (session.items.some(node => node.id === base + i)) i++;
  return base + i;
}

$('normal-mode').onclick = () => setMode('normal');
$('debug-mode').onclick = () => setMode('debug');
choices('add-kind', Object.entries(kinds), 'group');
$('add-node').onclick = () => {
  const id = newId('part-');
  act({type: 'add', id, kind: $('add-kind').value, parent: $('add-parent').value || null}, id);
};
$('apply-properties').onclick = () => {
  const row = currentRow();
  if (!row) return;
  act({type: 'edit', id: row.id, label: $('node-label').value, description: $('node-description').value,
    visibleWhen: readCondition('node-visible'), disabledWhen: readCondition('node-disabled'),
    layout: row.kind === 'group' ? $('node-layout').value : null,
    source: row.kind === 'decision' ? $('node-source').value || null : null});
};
$('move-node').onclick = () => {
  const row = currentRow();
  if (!row) return;
  const parent = $('move-parent').value || null;
  const index = session.items.filter(item => item.id !== row.id && item.parent === parent).length;
  act({type: 'move', id: row.id, parent, index});
};
for (const [id, direction] of [['move-up', -1], ['move-down', 1]]) $(id).onclick = () => {
  const row = currentRow();
  if (row) act({type: 'move', id: row.id, parent: row.parent, index: row.order - 1 + direction});
};
$('remove-node').onclick = () => {
  const row = currentRow();
  if (row && confirm(row.label + ' とその配下を削除しますか？')) act({type: 'remove', id: row.id}, row.parent);
};
$('event-choice').onchange = () => {
  stopAutoReplay();
  const selectedEvent = Number($('event-choice').value);
  if (!selectedEvent) return;
  cursor = selectedEvent;
  eventIndex = cursor;
  render();
  notice('履歴を閲覧中です。現在の編集状態は保持されています。');
};
$('event-filter').oninput = () => renderEvents(session.events);
$('fault-duplicate').onclick = () => {
  const row = currentRow();
  if (row) act({type: 'add', id: row.id, kind: row.kind, parent: row.parent});
  else notice('重複対照には既存の部品が必要です。', true);
};
$('fault-cycle').onclick = () => {
  const group = session.items.find(node => node.id === selected && node.kind === 'group') ??
    session.items.find(node => node.kind === 'group');
  if (group) act({type: 'move', id: group.id, parent: group.id, index: 0});
  else notice('循環対照には既存のグループが必要です。', true);
};
$('fault-unknown').onclick = () => act({type: 'input', id: newId('unknown-'), value: 50000});

$('show-json').onclick = () => {
  try {
    fileRevision++;
    $('json-panel').open = true;
    const raw = encode(viewSession());
    const formatted = JSON.stringify(JSON.parse(raw), null, 2);
    $('json-input').value = new TextEncoder().encode(formatted).length <= recordByteLimit ? formatted : raw;
    $('json-input').focus();
  } catch (error) { notice(error.message, true); }
};
$('download-json').onclick = () => {
  try {
    const url = URL.createObjectURL(new Blob([encode(viewSession())], {type: 'application/json'}));
    const link = make('a', null, {href: url, download: 'r4-phase3-session.json'});
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    notice('記録JSONのダウンロードを開始しました。');
  } catch (error) { notice(error.message, true); }
};
$('json-file').onchange = async () => {
  const file = $('json-file').files[0];
  const revision = ++fileRevision;
  if (!file) return;
  try {
    if (file.size > recordByteLimit) throw Error('JSONのサイズが上限を超えています。');
    const content = await file.text();
    if (revision !== fileRevision) return;
    $('json-input').value = content;
    notice('ファイルを表示しました。内容を照合してから復元できます。');
  } catch (error) { if (revision === fileRevision) notice(error.message, true); }
};
$('json-input').oninput = () => fileRevision++;
$('import-json').onclick = () => {
  try {
    readBack($('json-input').value);
    loadedRevision = null;
    notice('JSONから構成・入力・イベントを復元しました。');
  } catch (error) { notice('JSONを復元できません。 ' + error.message, true); }
};
$('save-session').onclick = async () => {
  try {
    if (!navigator.locks) throw Error('この環境では競合を安全に検出できません。JSONを退避してください。');
    const saved = await navigator.locks.request(storageKey, async () => {
      const stored = localStorage.getItem(storageKey);
      const current = stored === null ? null : JSON.parse(stored);
      if (current !== null && (!Number.isSafeInteger(current.generation) || current.generation < 1 || typeof current.payload !== 'string')) throw Error('保存形式が不正です。上書きを拒否しました。');
      if ((current?.generation ?? null) !== loadedRevision) throw Error('別タブの更新、または未読込の保存があります。JSONを退避してから最新版を読み込んでください。');
      if (current?.generation === Number.MAX_SAFE_INTEGER) throw Error('保存世代が上限です。JSONに退避してください。');
      const raw = encode(session); // ロック取得後の状態を保存する。
      const next = JSON.stringify({generation: (current?.generation ?? 0) + 1, payload: raw});
      localStorage.setItem(storageKey, next);
      if (localStorage.getItem(storageKey) !== next) throw Error('保存内容を照合できません。');
      loadedRevision = (current?.generation ?? 0) + 1;
      return {raw, generation: loadedRevision};
    });
    const changed = encode(session) !== saved.raw;
    notice('保存直後の読戻しを確認しました。世代 ' + saved.generation + (changed ? '。保存後の編集は未保存です。' : '。') + '永続性は未検証です。');
  } catch (error) { notice('保存できません。JSONで退避できます。 ' + error.message, true); }
};
$('load-session').onclick = async () => {
  try {
    if (!navigator.locks) throw Error('この環境では競合を安全に検出できません。');
    const loaded = await navigator.locks.request(storageKey, async () => {
      const raw = localStorage.getItem(storageKey);
      if (raw === null) throw Error('保存した記録がありません。');
      const envelope = JSON.parse(raw);
      if (!Number.isSafeInteger(envelope.generation) || envelope.generation < 1 || typeof envelope.payload !== 'string') throw Error('保存形式が不正です。');
      const next = restore(envelope.payload);
      if (encode(session) !== encode(next) && !confirm('現在の編集状態が置き換わります。必要ならJSONに退避してください。復元しますか？')) return false;
      const previous = {session, eventIndex, fileRevision, loadedRevision, selected};
      try {
        session = next;
        eventIndex = next.events.length;
        fileRevision++;
        loadedRevision = envelope.generation;
        render();
      } catch (error) {
        ({session, eventIndex, fileRevision, loadedRevision, selected} = previous);
        try { render(); } catch { /* 表示状態は未確認 */ }
        throw Error('画面更新に失敗しました。復元前の状態に戻しましたが、表示状態は未確認です。 ' + error.message);
      }
      return true;
    });
    if (loaded) notice('保存を検証して復元しました。世代 ' + loadedRevision);
    else notice('復元を中止しました。');
  } catch (error) { notice('復元できません。 ' + error.message, true); }
};
$('reset-session').onclick = () => {
  if (!confirm('現在の試作UIと履歴を初期状態に戻しますか？')) return;
  session = initialSession();
  selected = 'inputs';
  eventIndex = 0;
  fileRevision++;
  render();
  notice('試作UIを初期状態に戻しました。');
};
$('start-replay').onclick = () => {
  cursor = 0;
  eventIndex = 0;
  render();
  $('step-replay').focus();
  notice('初期状態から1件ずつ再生できます。');
};
function stopAutoReplay() {
  playing = false;
  if (replayTimer !== null) clearTimeout(replayTimer);
  replayTimer = null;
}
function scheduleReplay() {
  replayTimer = setTimeout(() => {
    replayTimer = null;
    if (!playing || !inReplay()) return;
    cursor++;
    eventIndex = cursor;
    if (cursor >= session.operations.length) stopAutoReplay();
    render();
    if (playing) scheduleReplay();
    else notice('自動再生の終点に到達しました。現在の編集状態は保持されています。');
  }, Number($('replay-speed').value));
}
$('auto-replay').onclick = () => {
  if (!inReplay() || cursor >= session.operations.length || playing) return;
  playing = true;
  render();
  scheduleReplay();
  $('pause-replay').focus();
  notice('自動再生中です。現在の編集状態は変更しません。');
};
$('pause-replay').onclick = () => {
  stopAutoReplay(); render();
  $('auto-replay').focus();
  notice('自動再生を停止しました。');
};
$('replay-speed').onchange = () => {
  if (playing) { clearTimeout(replayTimer); replayTimer = null; scheduleReplay(); }
};
$('back-replay').onclick = () => {
  if (!inReplay() || cursor <= 0) return;
  stopAutoReplay();
  cursor--; eventIndex = cursor; render();
};
$('step-replay').onclick = () => {
  if (!inReplay() || cursor >= session.operations.length) return;
  stopAutoReplay();
  cursor++;
  eventIndex = cursor;
  render();
  if (cursor === session.operations.length) {
    $('end-replay').focus();
    notice('再生の終点に到達しました。');
  }
};
$('end-replay').onclick = () => {
  stopAutoReplay();
  cursor = null;
  eventIndex = session.events.length;
  render();
  $('start-replay').focus();
  notice('操作できる現在の状態に戻りました。');
};
render();

import {mountHistoryCompare} from './history-compare.mjs';
mountHistoryCompare(document.getElementById('history-compare'));
