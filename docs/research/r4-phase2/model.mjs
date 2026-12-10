export const kinds = Object.freeze({group: 'グループ', amount: '金額入力', toggle: 'スイッチ', decision: '予算判定'});
export const version = 'r4-phase2/v1';
const maxDepth = 5;
const maxNodes = 24;
const maxEvents = 180;
export const recordByteLimit = 1_500_000;

const fail = message => { throw new RangeError(message); };
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));
const shape = (value, keys) => plain(value) && Object.keys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value, key));
const identifier = value => typeof value === 'string' && /^[a-z][a-z0-9-]{0,28}$/.test(value);
const withinBudget = value => Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000;
const common = ['id', 'kind', 'parent', 'label', 'description', 'visibleWhen', 'disabledWhen'];
const kindFields = {group: ['layout'], amount: ['initial'], toggle: ['initial'], decision: ['source']};

function component(id, kind, parent, properties) {
  const defaults = {group: {layout: 'stack'}, amount: {initial: 50000}, toggle: {initial: false}, decision: {source: null}};
  return {id, kind, parent, label: kinds[kind], description: '', visibleWhen: null, disabledWhen: null,
    ...defaults[kind], ...properties};
}

const condition = (source, equals) => ({source, equals});
const seed = () => [
  component('trip', 'group', null, {label: '日帰り旅行プラン', description: '架空の費用で予算の条件を試します。'}),
  component('inputs', 'group', 'trip', {label: '旅行の条件', layout: 'stack'}),
  component('budget', 'amount', 'inputs', {label: '旅行予算', description: '0〜1,000,000円の整数。'}),
  component('detail-switch', 'toggle', 'inputs', {label: '内訳を表示', initial: true}),
  component('lock-budget', 'toggle', 'inputs', {label: '予算入力をロック'}),
  component('summary', 'decision', 'trip', {label: '予算内の候補', source: 'budget'}),
  component('details', 'group', 'trip', {label: '比較条件', description: '内訳スイッチで、このグループごと表示を切り替えます。',
    visibleWhen: condition('detail-switch', true)}),
  component('detail-summary', 'decision', 'details', {label: '候補の内訳', source: 'budget',
    description: '親グループが非表示になっても予算値は保持します。'}),
].map(node => node.id === 'budget' ? {...node, disabledWhen: condition('lock-budget', true)} : node);

function assertCondition(value, nodes) {
  if (value === null) return;
  if (!shape(value, ['source', 'equals']) || typeof value.equals !== 'boolean' ||
      nodes.get(value.source)?.kind !== 'toggle') fail('条件には既存のスイッチが必要です。');
}

function assertGraph(nodes) {
  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) fail('親子関係または条件参照が循環しています。');
    if (visited.has(id)) return;
    visiting.add(id);
    const node = nodes.get(id);
    for (const dependency of [node.parent, node.visibleWhen?.source, node.disabledWhen?.source, node.source]) {
      if (dependency) visit(dependency);
    }
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of nodes.keys()) visit(id);
  for (const node of nodes.values()) {
    let depth = 1;
    let parent = node.parent;
    while (parent !== null) {
      depth++;
      parent = nodes.get(parent).parent;
    }
    if (depth > maxDepth) fail('入れ子は5階層までです。');
  }
}

export function assertComposition(items) {
  if (!Array.isArray(items) || items.length > maxNodes) fail('部品は24個までです。');
  const nodes = new Map();
  for (const node of items) {
    if (!plain(node) || typeof node.kind !== 'string' || !Object.hasOwn(kindFields, node.kind) ||
        !shape(node, [...common, ...kindFields[node.kind]]) || !identifier(node.id)) fail('部品の定義が不正です。');
    if (nodes.has(node.id)) fail('同じIDの部品がすでに存在します。');
    if (typeof node.label !== 'string' || !node.label.trim() || node.label.length > 40 ||
        typeof node.description !== 'string' || node.description.length > 120) fail('ラベルは1〜40文字、補足は120文字までです。');
    if (node.kind === 'group' && !['stack', 'grid'].includes(node.layout)) fail('配置を縦並びか横並びから選んでください。');
    if (node.kind === 'amount' && !withinBudget(node.initial) ||
        node.kind === 'toggle' && typeof node.initial !== 'boolean') fail('初期値の型または範囲が不正です。');
    nodes.set(node.id, node);
  }
  for (const node of nodes.values()) {
    if (node.parent !== null && nodes.get(node.parent)?.kind !== 'group') fail('移動先には既存のグループを選んでください。');
    assertCondition(node.visibleWhen, nodes);
    assertCondition(node.disabledWhen, nodes);
    if (node.kind === 'decision' && node.source !== null && nodes.get(node.source)?.kind !== 'amount') {
      fail('予算判定の接続先には金額入力が必要です。');
    }
  }
  assertGraph(nodes);
}

export function initialSession() {
  const items = seed();
  const inputs = Object.fromEntries(items.filter(node => Object.hasOwn(node, 'initial')).map(node => [node.id, node.initial]));
  return {version, items, inputs, operations: [], events: []};
}

export function plansFor(amount) {
  return [
    {id: 'A', name: '海辺のコース', cost: 48000},
    {id: 'B', name: '山あいのコース', cost: 60000},
    {id: 'C', name: '未見積もりのコース', cost: null},
  ].map(plan => ({...plan, status: plan.cost === null ? '不明' : amount === null ? '未接続' :
    plan.cost <= amount ? '予算内' : '予算超過'}));
}

export function project(session) {
  const rows = [];
  function descend(parent, ancestor, depth) {
    session.items.filter(node => node.parent === parent).forEach((node, index) => {
      const ownVisibility = node.visibleWhen === null || session.inputs[node.visibleWhen.source] === node.visibleWhen.equals;
      const ownDisabled = node.disabledWhen !== null && session.inputs[node.disabledWhen.source] === node.disabledWhen.equals;
      const inputId = node.kind === 'decision' ? node.source : Object.hasOwn(node, 'initial') ? node.id : null;
      const value = inputId !== null && Object.hasOwn(session.inputs, inputId) ? session.inputs[inputId] : null;
      const row = {id: node.id, parent, kind: node.kind, label: node.label, description: node.description,
        order: index + 1, depth, layout: node.layout ?? null, source: node.source ?? null,
        visible: ownVisibility && ancestor.visible, disabled: ownDisabled || ancestor.disabled, value,
        visibleWhen: node.visibleWhen, disabledWhen: node.disabledWhen,
        visibilityCause: !ancestor.visible ? ancestor.id : ownVisibility ? null : node.visibleWhen.source,
        disabledCause: ancestor.disabled ? ancestor.id : ownDisabled ? node.disabledWhen.source : null};
      rows.push(row);
      descend(node.id, row, depth + 1);
    });
  }
  descend(null, {visible: true, disabled: false}, 1);
  return rows;
}

const operations = {
  add: ['id', 'kind', 'parent'],
  edit: ['id', 'label', 'description', 'visibleWhen', 'disabledWhen', 'layout', 'source'],
  move: ['id', 'parent', 'index'],
  remove: ['id'],
  input: ['id', 'value'],
};
const nullableId = value => value === null || identifier(value);
const operationCondition = value => value === null || shape(value, ['source', 'equals']) &&
  identifier(value.source) && typeof value.equals === 'boolean';
function supportedOperation(op) {
  if (!plain(op) || typeof op.type !== 'string' || !Object.hasOwn(operations, op.type) ||
      !shape(op, ['type', ...operations[op.type]]) || !identifier(op.id)) return false;
  switch (op.type) {
    case 'add': return typeof op.kind === 'string' && op.kind.length <= 30 && nullableId(op.parent);
    case 'edit': return typeof op.label === 'string' && op.label.length <= 160 &&
      typeof op.description === 'string' && op.description.length <= 480 && operationCondition(op.visibleWhen) &&
      operationCondition(op.disabledWhen) && (op.layout === null || typeof op.layout === 'string' && op.layout.length <= 16) &&
      nullableId(op.source);
    case 'move': return nullableId(op.parent) && Number.isSafeInteger(op.index);
    case 'input': return typeof op.value === 'boolean' || Number.isFinite(op.value) ||
      typeof op.value === 'string' && op.value.length <= 32;
    default: return true;
  }
}

function removeTree(items, id) {
  const removed = new Set([id]);
  function include(parent) {
    for (const child of items.filter(node => node.parent === parent)) {
      removed.add(child.id);
      include(child.id);
    }
  }
  include(id);
  const result = items.filter(node => !removed.has(node.id));
  if (result.some(node => [node.source, node.visibleWhen?.source, node.disabledWhen?.source].some(value => removed.has(value)))) {
    fail('別の部品が参照しています。参照や条件を外してから削除してください。');
  }
  return {items: result, removed};
}

function apply(items, inputs, before, op) {
  const existing = items.find(node => node.id === op.id);
  if (op.type !== 'add' && !existing) fail('操作の対象となる部品が見つかりません。');
  switch (op.type) {
    case 'add': {
      if (!Object.hasOwn(kinds, op.kind)) fail('登録されていない部品です。');
      const added = component(op.id, op.kind, op.parent);
      items.push(added);
      if (Object.hasOwn(added, 'initial')) inputs[added.id] = added.initial;
      break;
    }
    case 'edit': {
      const {label, description, visibleWhen, disabledWhen, layout, source} = op;
      Object.assign(existing, {label: label.trim(), description, visibleWhen, disabledWhen});
      if (existing.kind === 'group') existing.layout = layout;
      else if (layout !== null) fail('配置属性はグループにだけ設定できます。');
      if (existing.kind === 'decision') existing.source = source;
      else if (source !== null) fail('金額の参照先は予算判定にだけ設定できます。');
      break;
    }
    case 'move': {
      const ordered = items.filter(node => node !== existing);
      const siblings = ordered.filter(node => node.parent === op.parent);
      if (op.index < 0 || op.index > siblings.length) fail('移動先の位置が範囲外です。');
      const next = siblings[op.index];
      const last = siblings.at(-1);
      const at = next ? ordered.indexOf(next) : last ? ordered.indexOf(last) + 1 : ordered.length;
      ordered.splice(at, 0, {...existing, parent: op.parent});
      items = ordered;
      break;
    }
    case 'remove': {
      const cut = removeTree(items, op.id);
      items = cut.items;
      for (const id of cut.removed) delete inputs[id];
      break;
    }
    case 'input': {
      const view = before.find(row => row.id === op.id);
      if (!view.visible) fail('非表示の部品には入力できません。');
      if (view.disabled) fail('操作不能の部品には入力できません。');
      if (existing.kind === 'amount' && withinBudget(op.value) || existing.kind === 'toggle' && typeof op.value === 'boolean') {
        inputs[op.id] = op.value;
      } else fail('部品の入力型または値の範囲が不正です。');
      break;
    }
  }
  assertComposition(items);
  return {items, inputs};
}

function changesBetween(before, after) {
  const old = new Map(before.map(row => [row.id, row]));
  const next = new Map(after.map(row => [row.id, row]));
  return [...new Set([...old.keys(), ...next.keys()])].flatMap(id => {
    const from = old.get(id) ?? null;
    const to = next.get(id) ?? null;
    if (JSON.stringify(from) === JSON.stringify(to)) return [];
    const fields = Object.keys(from ?? to).filter(key => key !== 'id' && JSON.stringify(from?.[key]) !== JSON.stringify(to?.[key]));
    return [{id, fields, before: from, after: to}];
  });
}

export function perform(session, op) {
  if (!supportedOperation(op)) fail('操作の形式が不正です。');
  if (session.operations.length >= maxEvents) fail('操作記録が上限です。書き出してから初期状態に戻してください。');
  const before = project(session);
  let state = {items: session.items, inputs: session.inputs};
  let reason = '';
  try {
    const candidate = apply(structuredClone(session.items), structuredClone(session.inputs), before, op);
    state = candidate;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    reason = error.message;
  }
  const changes = reason ? [] : changesBetween(before, project(state));
  const event = {sequence: session.events.length + 1, action: op.type, from: op.id,
    result: reason ? 'rejected' : 'accepted', reason, changes};
  return {...session, ...state, operations: [...session.operations, structuredClone(op)], events: [...session.events, event]};
}

export function replay(ops, until = ops.length) {
  if (!Array.isArray(ops) || ops.length > maxEvents || !Number.isInteger(until) || until < 0 || until > ops.length) {
    fail('操作列または再生位置が不正です。');
  }
  return ops.slice(0, until).reduce(perform, initialSession());
}

function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== b.length) return false;
  const keys = Object.keys(b);
  return Object.keys(a).length === keys.length && keys.every(key => Object.hasOwn(a, key) && equal(a[key], b[key]));
}

export function encode(session) {
  const raw = JSON.stringify(session);
  if (new TextEncoder().encode(raw).length > recordByteLimit) fail('記録サイズが上限を超えています。');
  return raw;
}

export function restore(raw) {
  if (typeof raw !== 'string' || raw.length > recordByteLimit || new TextEncoder().encode(raw).length > recordByteLimit) {
    fail('JSONのサイズが上限を超えています。');
  }
  const data = JSON.parse(raw);
  if (!shape(data, ['version', 'items', 'inputs', 'operations', 'events']) || data.version !== version) {
    fail('この研究展示の記録形式に対応していません。');
  }
  const session = replay(data.operations);
  if (!equal(data, session)) fail('構成・入力・イベントが操作列の再計算と一致しません。');
  return session;
}
