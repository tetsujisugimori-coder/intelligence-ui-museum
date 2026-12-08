import {allEdges, endpoint, equal, findNode, kinds, missingPorts, nodePorts, portOptions, reserved} from './composition.mjs';
import {apply, compareFormats, compareRows, importJSON, jsonLimit, openStudio, projections,
  snapshot, startComparison, stepComparison} from './session.mjs';

const $ = id => document.getElementById(id);
const yen = value => value === null ? '費用不明' : value.toLocaleString('ja-JP') + '円';
const states = {UNKNOWN: '費用不明', PENDING: '予算未接続', WITHIN: '上限内', OVER: '上限超過'};
const messages = {
  CYCLE: '循環依存になります。', SELF_CONNECTION: '自分自身には接続できません。',
  UNKNOWN_NODE: '指定された部品が存在しません。', UNKNOWN_PORT: '登録されていないポートです。',
  WRONG_DIRECTION: '出力から入力に接続してください。', WRONG_KIND: '接続の用途が一致しません。',
  TYPE_MISMATCH: 'データ型が一致しません。', UNIT_MISMATCH: '単位が一致しません。',
  NULL_FORBIDDEN: '入力ポートは不明値を受け付けません。', WRITE_FORBIDDEN: '共有予算へ書き込めるのは Slider だけです。',
  DOUBLE_INPUT: '入力ポートにはすでに接続があります。', SINGLE_COMPONENT: 'この部品は1つまで配置できます。',
  REQUIRED_CONNECTION: '未接続の必須ポートをつないでください。', NO_CHANGE: '変更する値がありません。',
  NO_PREVIOUS: '戻せる構成がありません。', NO_PREVIEW: '現在の下書きでプレビューしてください。',
  DUPLICATE_EVENT: 'このイベントは受領済みです。', STALE_COMPOSITION: '構成が変わりました。新しいプレビューが必要です。',
  STALE_REVISION: '入力が変わりました。新しいプレビューが必要です。',
  REPLAY_MISMATCH: '記録された状態が操作の再計算と一致しません。',
  JSON_SYNTAX: 'JSONの構文を確認してください。', JSON_LIMIT: 'JSONが読込上限を超えています。',
  INVALID_EXPORT: '実験JSONの項目または版が対応範囲外です。', UNSUPPORTED_VERSION: 'この版は読み込めません。',
  INVALID_LABEL: '表示名を1〜28文字で入力してください。', INVALID_LAYOUT: '配置順または部品数を確認してください。',
  INVALID_OPERATION: '操作の形式が不正です。', INVALID_CONNECTION: '接続定義が不正です。',
  OPERATION_LIMIT: '操作記録が上限に達しました。JSONを保存し、ページを開き直してください。',
};
const eventNames = {operation: '操作', composition: '構成変更', draft: '下書き',
  preview: 'プレビュー', confirm: '明示確定', received: '受領', reevaluate: '再評価', rejected: '拒否'};
const actionNames = {add: '追加', remove: '削除', rename: '変更', move: '並べ替え', connect: '接続',
  disconnect: '解除', retarget: '接続先変更', load: '構成読込', preset: 'プリセット', reset: '初期化', restore: '復帰', edit: '予算入力',
  preview: 'プレビュー', cancel: '取消', confirm: '明示確定'};
const errorText = code => messages[code] ?? '契約に適合しません。';
const make = (tag, content, attrs = {}) => {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  if (content !== undefined) element.textContent = content;
  return element;
};
const button = (label, action, attrs = {}) => {
  const element = make('button', label, {type: 'button', ...attrs});
  element.addEventListener('click', action);
  return element;
};
const table = (heads, rows) => {
  const element = make('table');
  const row = element.createTHead().insertRow();
  row.append(...heads.map(head => make('th', head, {scope: 'col'})));
  const body = element.createTBody();
  for (const values of rows) {
    const tr = body.insertRow();
    for (const value of values) {
      if (value instanceof Node) tr.insertCell().append(value);
      else tr.insertCell().textContent = value;
    }
  }
  return element;
};
const svg = (tag, attrs) => {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  return element;
};

let studio = openStudio();
let selected = studio.composition.layout[0];
let fixedFormat = startComparison();
let compared = false;
let replay = null;
let fileRequest = 0;
let filePending = false;
const view = () => replay ? replay.frame : studio;
const endpointName = (composition, point) => {
  const node = findNode(composition, point.node);
  return (node.label ?? node.settings.label) + ' · ' + point.port;
};
function setStatus(text, error = false) {
  $('status').textContent = text;
  $('status').dataset.error = String(error);
}
function runner(op, options = {}) {
  if (replay) return false;
  const result = apply(studio, op);
  if (result.ok && options.select) selected = options.select;
  setStatus(result.ok ? options.message ?? '変更を反映しました。' : errorText(result.code) + ' (' + result.code + ')', !result.ok);
  if (['connect', 'disconnect', 'retarget'].includes(op.type)) {
    $('connection-error').hidden = result.ok;
    $('connection-error').textContent = result.ok ? '' : errorText(result.code) + ' (' + result.code + ')';
  }
  if (options.input) renderAfterInput();
  else {
    const focus = document.activeElement;
    render();
    if (!focus.isConnected) {
      const replacement = $(focus.id);
      const fallback = op.type === 'confirm' ? $('preview-change') : $('connect');
      const next = replacement && !replacement.disabled && !replacement.closest('[hidden]') ? replacement : fallback;
      next.focus({preventScroll: true});
    }
  }
  return result.ok;
}
function fillSelect(element, options) {
  const previous = element.value;
  element.replaceChildren(...options.map(point => {
    const {type, unit, nullable} = point.contract;
    return make('option', point.label + ' · ' + point.port + ' [' + [type, unit, nullable ? '不明可' : null].filter(Boolean).join(' / ') + ']', {
      value: point.node + '/' + point.port,
    });
  }));
  if (options.some(point => point.node + '/' + point.port === previous)) element.value = previous;
}
function graph(composition, connections) {
  const ids = [...Object.keys(reserved), ...composition.layout];
  const count = Math.max(3, Math.ceil(ids.length / 2));
  const positions = new Map(ids.map((id, index) => [id, [index < 3 ? 14 : 284,
    (index < 3 ? index : index - 3) * 60 + 12]]));
  const height = Math.max(count, ids.length - 3) * 60 + 6;
  const image = svg('svg', {viewBox: '0 0 454 ' + height, 'aria-hidden': true});
  const defs = svg('defs', {});
  for (const kind of Object.keys(kinds)) {
    const arrow = svg('marker', {id: 'arrow-' + kind, markerWidth: 7, markerHeight: 7, refX: 6, refY: 3, orient: 'auto'});
    arrow.append(svg('path', {d: 'M0,0 L6,3 L0,6', fill: 'none', stroke: 'context-stroke'}));
    defs.append(arrow);
  }
  image.append(defs);
  connections.forEach(({from, to, kind}, index) => {
    const [a, y] = positions.get(from.node);
    const [b, z] = positions.get(to.node);
    const left = a < b || a === b && a === 14;
    const start = a + (left ? 154 : 0);
    const end = b + (left && a !== b ? 0 : left ? 154 : a === b ? 0 : 154);
    const offset = a === b ? (left ? 1 : -1) * (20 + index % 5 * 9) : (end - start) * .45;
    const path = 'M ' + start + ' ' + (y + 24) + ' C ' + (start + offset) + ' ' + (y + 24) +
      ' ' + (end - (a === b ? -offset : offset)) + ' ' + (z + 24) + ' ' + end + ' ' + (z + 24);
    image.append(svg('path', {d: path, class: 'wire', 'data-kind': kind,
      'data-from': from.node + '/' + from.port, 'data-to': to.node + '/' + to.port, 'marker-end': 'url(#arrow-' + kind + ')'}));
  });
  for (const [id, [x, y]] of positions) {
    const node = findNode(composition, id);
    image.append(svg('rect', {x, y, width: 154, height: 48, rx: 8, class: 'node'}));
    const label = svg('text', {x: x + 9, y: y + 20, 'font-size': 13});
    const full = node.label ?? node.settings.label;
    label.textContent = full.length > 10 ? full.slice(0, 10) + '…' : full;
    const type = svg('text', {x: x + 9, y: y + 36, 'font-size': 11, class: 'node-id'});
    type.textContent = node.componentId ?? id;
    image.append(label, type);
  }
  return image;
}
function renderGraph(composition) {
  const edges = allEdges(composition);
  $('graph').replaceChildren(graph(composition, edges));
  const missing = missingPorts(composition);
  $('missing').textContent = missing.length ? '未接続の必須入力：' + missing.map(point => endpointName(composition, point)).join('、') : '必須入力は接続済みです。';
  $('edges').replaceChildren(table(['出力 → 入力', '種類', '操作'], edges.map(({from, to, kind}, index) => {
    const route = make('span', endpointName(composition, from));
    route.append(make('br'), make('span', '→ ' + endpointName(composition, to)));
    const remove = button('解除', () => runner({type: 'disconnect', from, to}), {
      id: 'unlink-' + index, 'aria-label': endpointName(composition, from) + ' から ' + endpointName(composition, to) + ' を解除',
    });
    remove.disabled = !!replay;
    return [route, kinds[kind], remove];
  })));
}
function renderSettings(composition) {
  if (!composition.layout.includes(selected)) selected = composition.layout[0];
  $('node-list').replaceChildren(...composition.layout.map(id => {
    const {settings, componentId} = findNode(composition, id);
    const entry = make('li');
    const select = button(settings.label, () => { selected = id; renderSettings(composition); $(id).focus(); }, {
      id, 'aria-pressed': id === selected,
    });
    select.append(make('small', componentId));
    entry.append(select);
    return entry;
  }));
  $('selection').hidden = !selected;
  $('no-selection').hidden = !!selected;
  if (selected) {
    const node = findNode(composition, selected);
    $('node-label').value = node.settings.label;
    const edges = allEdges(composition);
    const list = make('ul');
    for (const direction of ['in', 'out']) {
      for (const {id, type, unit, nullable} of nodePorts(node, direction)) {
        const attached = edges.some(item => equal(direction === 'in' ? item.to : item.from, endpoint(selected, id)));
        list.append(make('li', (direction === 'in' ? '入力 ' : '出力 ') + id + ' · ' +
          [type, unit, nullable ? '不明可' : null, attached ? '接続済み' : '未接続'].filter(Boolean).join(' · ')));
      }
    }
    $('ports').replaceChildren(list);
  }
  fillSelect($('source'), portOptions(composition, 'out'));
  fillSelect($('target'), portOptions(composition, 'in'));
  const selectEdge = $('existing-edge');
  const previous = selectEdge.value;
  selectEdge.replaceChildren(...allEdges(composition).map(({from, to}) => make('option',
    endpointName(composition, from) + ' → ' + endpointName(composition, to), {value: JSON.stringify([from, to])})));
  if ([...selectEdge.options].some(option => option.value === previous)) selectEdge.value = previous;
}
function chart(rows) {
  const list = make('div');
  for (const {id, amount, status} of rows) {
    const row = make('div', undefined, {class: 'chart-row', 'data-plan': id, 'data-state': status});
    row.append(make('strong', id), make('span', yen(amount) + ' · ' + states[status]));
    if (amount !== null) row.append(make('meter', undefined, {min: 0, max: 60000, value: amount, 'aria-label': 'プラン' + id + 'の費用'}));
    list.append(row);
  }
  return list;
}
const cardList = rows => {
  const list = make('ul', undefined, {class: 'cards'});
  list.append(...rows.map(({id, amount, status}) => make('li', 'プラン' + id + ' · ' + yen(amount) + ' · ' + states[status],
    {'data-plan': id, 'data-state': status})));
  return list;
};
const panel = (title, body, kind) => {
  const element = make('article', undefined, {class: 'preview-card', ...(kind ? {'data-component': kind} : {})});
  element.append(make('h3', title), body);
  return element;
};
function slider(id, value, action, maximum) {
  const block = make('div');
  block.append(make('label', '予算上限', {for: id}));
  const control = make('input', undefined, {id, type: 'range', min: 0, max: maximum, step: 1, value,
    'aria-valuetext': yen(value)});
  const output = make('output', yen(value), {for: id, id: id + '-value'});
  control.addEventListener('input', () => {
    output.value = yen(Number(control.value));
    control.setAttribute('aria-valuetext', output.value);
    action(Number(control.value));
  });
  block.append(control, output);
  return block;
}
function renderSimulation() {
  const current = view();
  const wrapper = make('div', undefined, {class: 'simulation'});
  for (const {node, limit, rows, annotation} of projections(current)) {
    const id = node.nodeId;
    const kind = node.componentId;
    let body;
    if (kind === 'Slider') {
      body = slider('draft-budget', current.protocol.draft.budget,
        value => runner({type: 'edit', value}, {input: true, message: '共有下書きを更新しました。'}), 1_000_000);
      const range = body.querySelector('input');
      range.disabled = !!replay || !current.composition.dataBindings.length;
      const numberLabel = make('label', '予算上限（円）を直接指定', {for: 'draft-number'});
      const numeric = make('input', undefined, {id: 'draft-number', type: 'number', min: 0, max: 1_000_000,
        step: 1, value: current.protocol.draft.budget});
      numeric.disabled = range.disabled;
      numeric.addEventListener('input', () => {
        if (!numeric.validity.valid || numeric.value === '' || numeric.valueAsNumber === view().protocol.draft.budget) return;
        runner({type: 'edit', value: numeric.valueAsNumber}, {input: true, message: '共有下書きを更新しました。'});
      });
      numeric.addEventListener('blur', () => {
        if (!numeric.validity.valid || numeric.value === '') {
          numeric.value = view().protocol.draft.budget;
          setStatus('予算は0〜1,000,000円の整数で入力してください。', true);
        }
      });
      if (!range.disabled) body.append(numberLabel, numeric);
    } else if (kind === 'Button') {
      body = make('div', undefined, {id: 'approval'});
      renderApproval(body);
    } else {
      body = make('div', undefined, {id: 'preview-' + id, class: 'derived'});
      drawProjection(body, kind, limit, rows, annotation);
    }
    wrapper.append(panel(node.settings.label, body, kind));
  }
  if (!wrapper.childElementCount) wrapper.append(make('p', '部品を追加するとここに表示されます。'));
  $('simulation').replaceChildren(wrapper);
}
function drawProjection(body, kind, limit, rows, annotation) {
  const children = [make('p', limit === null ? '予算未接続' : '共有下書き ' + yen(limit), {class: 'muted'})];
  if (annotation) children.push(make('p', annotation));
  children.push(rows.length ? kind === 'Chart' ? chart(rows) : cardList(rows) : make('p', '旅行教材を接続してください。'));
  body.replaceChildren(...children);
}
function renderApproval(body) {
  const current = view();
  const actions = make('div', undefined, {class: 'actions'});
  const preview = button('差分を確認', () => runner({type: 'preview'}, {message: '差分を確認できます。'}), {id: 'preview-change'});
  const cancel = button('取り消す', () => runner({type: 'cancel'}, {message: '受理済みの予算に戻しました。'}), {id: 'cancel-change'});
  const confirm = button('明示確定', () => runner({type: 'confirm', token: current.preview?.token ?? null}, {
    message: '変更を模擬受領し、再評価しました。',
  }), {id: 'confirm-change', class: 'primary'});
  preview.disabled = cancel.disabled = !!replay;
  confirm.disabled = !!replay || !current.preview;
  actions.append(preview, cancel, confirm);
  const diff = current.preview?.changes[0];
  body.replaceChildren(make('p', diff ? yen(diff.before) + ' → ' + yen(diff.after) : '確認待ちの差分はありません。'), actions);
}
function renderInspector() {
  const current = view();
  const {draft, record, sent} = current.protocol;
  const facts = [
    ['初期予算', yen(current.composition.state.initial)], ['共有下書き', yen(draft.budget)],
    ['派生表示', projections(current).filter(({rows}) => rows.length).length + '部品'],
    ['構成版', current.composition.compositionRevision], ['下書き版', current.draftRevision],
    ['プレビュー', current.preview?.token.eventId ?? 'なし'], ['明示確定済み', yen(record.fields.budget)],
    ['受理済み', yen(record.fields.budget)], ['入力版', record.revision], ['受領件数', sent.length],
    ['最新再評価', sent.at(-1)?.reevaluation.decision ?? 'なし'],
  ];
  $('state').replaceChildren(...facts.flatMap(([title, value]) => [make('dt', title), make('dd', value)]));
  $('events').replaceChildren(table(['連番', '種別', '原因', '詳細'], current.events.toReversed().map(entry => [
    entry.sequence, eventNames[entry.type], entry.causedBy ?? '–',
    entry.code ?? entry.reevaluationId ?? (entry.token ?
      entry.token.eventId + ' · 構成 ' + entry.token.compositionRevision + ' · 入力 ' + entry.token.inputRevision :
      entry.action ? actionNames[entry.action] : ''
    ),
  ])));
}
function renderComparison() {
  const rows = compareRows(50000);
  const text = make('p', 'Aは48,000円、Bは60,000円で差は12,000円。Cは費用不明です。50,000円以下と確認できるのはAです。');
  const graphic = make('div');
  graphic.append(chart(rows), make('p', 'AとBの差額は12,000円。'));
  const interactive = make('div', undefined, {id: 'fixed-comparison'});
  const fixedSlider = slider('fixed-budget', fixedFormat.draft, value => {
    fixedFormat = stepComparison(fixedFormat, 'edit', value);
    renderFixedData();
    renderScores();
  }, 1_000_000);
  const fixedOps = make('div', undefined, {class: 'actions'});
  const changeFixed = (action, value) => {
    fixedFormat = stepComparison(fixedFormat, action, value);
    $('fixed-budget').value = fixedFormat.draft;
    $('fixed-budget-value').value = yen(fixedFormat.draft);
    $('fixed-budget').setAttribute('aria-valuetext', yen(fixedFormat.draft));
    renderFixedData();
    renderScores();
  };
  fixedOps.append(button('50,000円に設定', () => changeFixed('edit', 50000)),
    button('0円に設定', () => changeFixed('edit', 0)));
  for (const [action, label] of [['preview', '差分を確認'], ['cancel', '取り消す'], ['confirm', '明示確定']]) {
    fixedOps.append(button(label, () => changeFixed(action)));
  }
  interactive.append(fixedSlider, fixedOps, make('p', undefined, {id: 'fixed-state'}), make('div', undefined, {id: 'fixed-rows'}));
  const link = make('a', '組立UIで操作する', {href: '#preview'});
  $('comparison-views').replaceChildren(panel('文章のみ', text), panel('静的図・明細', graphic),
    panel('固定対話型', interactive), panel('組立UI', link));
  renderFixedData();
  renderScores();
}
function renderFixedData() {
  $('fixed-state').textContent = '確定 ' + yen(fixedFormat.committed) + ' · 受領 ' + fixedFormat.sent + '件 · ' +
    (fixedFormat.preview === null ? '確認待ちなし' : '確認待ち ' + yen(fixedFormat.preview));
  $('fixed-rows').replaceChildren(cardList(compareRows(fixedFormat.draft)), make('p', 'AとBの差額は12,000円。'));
}
function renderScores() {
  const formats = compareFormats(view(), fixedFormat, compared);
  const measures = table(['形式', '円・差額・不明', '変更条件', '取消・確定', '実操作', '判定 / 対象'],
    formats.map(({label, tasks, operations}) => {
      const values = Object.values(tasks);
      const tested = values.filter(value => !['NOT_TESTED', 'NOT_APPLICABLE'].includes(value)).length;
      const applicable = values.filter(value => value !== 'NOT_APPLICABLE').length;
      return [label, ...values, operations ?? '–', tested + ' / ' + applicable];
    }));
  const at = view();
  const hasAmounts = projections(at).some(({rows}) => rows.length === 3);
  const structure = table(['形式', '明細・欠落', 'キーボードでの経路', '文章による代替', '構成'],
    [
      ['文章のみ', 'A/B/Cと差額を記載', '文章を読む', '金額・単位・不明を文章で表示', '操作部品0'],
      ['静的図・明細', 'A/B/Cと差額を併記', '明細を読む', '図の数値と状態を文字で表示', '図1'],
      ['固定対話型', 'A/B/Cと差額を併記', '予算・確認・取消・確定ボタン', '候補一覧と確定額を表示', '入力1・操作欄1'],
      ['組立UI', hasAmounts ? '教材への接続あり' : '教材の明細が未接続',
        '配置順・ポート選択・接続表・予算欄', '接続を表で表示し、図にも金額と状態を表示',
        at.composition.nodes.length + '部品・' + allEdges(at.composition).length + '接続'],
    ]);
  $('comparison-scores').replaceChildren(measures, structure);
}
function renderAfterInput() {
  const current = view();
  const budget = current.protocol.draft.budget;
  $('draft-number').value = budget;
  $('draft-budget').value = budget;
  $('draft-budget').setAttribute('aria-valuetext', yen(budget));
  $('draft-budget-value').value = yen(budget);
  for (const {node, limit, rows, annotation} of projections(current)) {
    const element = $('preview-' + node.nodeId);
    if (element) drawProjection(element, node.componentId, limit, rows, annotation);
  }
  if ($('approval')) renderApproval($('approval'));
  renderInspector();
  renderScores();
}
function render() {
  const current = view();
  const composition = current.composition;
  $('composition-info').textContent = '構成版 ' + composition.compositionRevision + ' · ' +
    composition.layout.length + '部品 · ' + allEdges(composition).length + '接続';
  renderSettings(composition);
  renderGraph(composition);
  renderSimulation();
  renderInspector();
  renderScores();
  for (const id of ['preset', 'reset', 'rename', 'up', 'down', 'remove', 'source', 'target', 'connect', 'replace', 'existing-edge', 'node-label', 'import']) {
    $(id).disabled = !!replay;
  }
  $('retarget').disabled = !!replay || !$('existing-edge').value;
  $('import').disabled = !!replay || filePending;
  $('restore').disabled = !!replay || !studio.previous;
  for (const control of document.querySelectorAll('[data-add]')) control.disabled = !!replay;
  $('play').disabled = !!replay || studio.operations.length === 0;
  $('next').disabled = !replay || replay.cursor >= studio.operations.length;
  $('exit-replay').disabled = !replay;
}
const pick = id => endpoint(...$(id).value.split('/'));
for (const type of ['preset', 'reset', 'restore']) $(type).onclick = () => runner({type});
for (const [id, by] of [['up', -1], ['down', 1]]) $(id).onclick = () => runner({type: 'move', id: selected, by});
$('rename').onclick = () => runner({type: 'rename', id: selected, label: $('node-label').value});
$('remove').onclick = () => runner({type: 'remove', id: selected});
for (const id of ['connect', 'replace']) $(id).onclick = () => {
  if (!$('source').value || !$('target').value) {
    $('connection-error').hidden = false;
    $('connection-error').textContent = '接続には出力ポートと入力ポートが必要です。';
    return;
  }
  runner({type: 'connect', from: pick('source'), to: pick('target'), replace: id === 'replace'});
};
$('retarget').onclick = () => {
  if (!$('existing-edge').value || !$('target').value) return;
  const [from, to] = JSON.parse($('existing-edge').value);
  runner({type: 'retarget', from, to, target: pick('target')});
};
for (const control of document.querySelectorAll('[data-add]')) {
  control.onclick = () => {
    const id = 'n-added-' + (studio.composition.compositionRevision + 1);
    runner({type: 'add', id, component: control.dataset.add}, {select: id});
  };
}
const json = (record = true) => JSON.stringify(record ? snapshot(studio) : studio.composition, null, 2);
function discardFileRead() {
  fileRequest++;
  filePending = false;
  $('import').disabled = !!replay;
}
function showJSON(record) {
  discardFileRead();
  $('json').value = json(record);
  $('record-status').textContent = record ? '実験JSONを表示しました。' : '構成定義を表示しました。';
}
$('json').addEventListener('input', () => {
  if (filePending) {
    discardFileRead();
    $('record-status').textContent = '欄の編集を優先し、ファイルの読み取りを中止しました。';
  }
});
$('export').onclick = () => showJSON(true);
$('definition').onclick = () => showJSON(false);
$('download').onclick = () => {
  const url = URL.createObjectURL(new Blob([json()], {type: 'application/json'}));
  make('a', undefined, {href: url, download: 'r4-travel-studio.json'}).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
$('import-file').onchange = async () => {
  discardFileRead();
  const request = fileRequest;
  const file = $('import-file').files[0];
  if (!file) return;
  if (file.size > jsonLimit) {
    $('record-status').textContent = errorText('JSON_LIMIT');
    return;
  }
  filePending = true;
  $('import').disabled = true;
  $('record-status').textContent = '選択したファイルを読み取っています。';
  try {
    const source = await file.text();
    if (request !== fileRequest) return;
    $('json').value = source;
    $('record-status').textContent = 'ファイルを表示しました。「照合して読み込む」で検証します。';
  } catch {
    if (request === fileRequest) $('record-status').textContent = 'ファイルを読み取れませんでした。';
  } finally {
    if (request === fileRequest) discardFileRead();
  }
};
$('import').onclick = () => {
  if (filePending || replay) return;
  const result = importJSON($('json').value);
  if (!result.ok) $('record-status').textContent = errorText(result.code) + ' (' + result.code + ')';
  else if (result.definition) {
    if (runner({type: 'load', definition: result.definition})) $('record-status').textContent = '構成定義を読み込みました。';
  } else {
    studio = result.studio;
    render();
    $('record-status').textContent = '再計算した構成・状態・イベントと一致しました。';
  }
};
$('play').onclick = () => {
  replay = {cursor: 0, frame: openStudio()};
  $('record-status').textContent = '操作 0 / ' + studio.operations.length;
  render();
  $('next').focus();
};
$('next').onclick = () => {
  apply(replay.frame, studio.operations[replay.cursor]);
  replay.cursor++;
  $('record-status').textContent = '操作 ' + replay.cursor + ' / ' + studio.operations.length +
    (replay.cursor === studio.operations.length ? ' · 終点に到達' : '');
  render();
  if ($('next').disabled) $('exit-replay').focus();
};
$('exit-replay').onclick = () => {
  replay = null;
  $('record-status').textContent = '実験の現在位置に戻りました。';
  render();
  $('play').focus();
};
$('compare-run').onclick = () => { compared = true; renderScores(); };
renderComparison();
render();
