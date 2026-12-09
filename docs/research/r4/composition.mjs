const port = (id, type, unit, nullable = false) => ({id, type, unit, nullable});
const budget = port('budget', 'integer', 'JPY');
const amount = port('amount', 'integer', 'JPY', true);
const annotation = port('annotation', 'text', null);
const event = port('confirm', 'event', null);
export const catalog = {
  Slider: {in: [], out: [budget]},
  Chart: {in: [budget, amount, annotation], out: [{...budget, id: 'displayedBudget'}]},
  Card: {in: [budget, amount, annotation], out: [{...budget, id: 'displayedBudget'}]},
  Button: {in: [], out: [event]},
};
export const reserved = {
  'source-travel': {label: '旅行教材', in: [], out: [amount, annotation, port('foreignBudget', 'integer', 'USD')]},
  'state-budget': {label: '共有予算', in: [budget], out: [budget]},
  'effect-receipt': {label: '模擬受領', in: [event], out: []},
};

export const kinds = {data: 'データ', read: '状態参照', write: '状態書込み', event: '明示確定'};
const channels = {data: 'connections', read: 'connections', write: 'dataBindings', event: 'eventBindings'};
const sameKeys = (a, b) => Object.keys(a).length === Object.keys(b).length &&
  Object.keys(b).every(key => Object.hasOwn(a, key));
export function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' ||
      Array.isArray(a) !== Array.isArray(b) || !sameKeys(a, b)) return false;
  if (Array.isArray(b) && a.length !== b.length) return false;
  return Object.keys(b).every(key => equal(a[key], b[key]));
}
export const exact = (value, keys) => value !== null && typeof value === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value)) && sameKeys(value, Object.fromEntries(keys.map(key => [key, true])));
export const identifier = id => typeof id === 'string' && /^n-[a-z0-9-]{1,32}$/.test(id);
export const endpoint = (node, port) => ({node, port});
export const edge = (from, to) => ({
  from, to, kind: to.node === 'state-budget' ? 'write' : to.node === 'effect-receipt' ? 'event' :
    from.node === 'state-budget' ? 'read' : 'data',
});

const metadata = {
  schemaVersion: 1, fixtureVersion: 'travel-budget-v1', compositionId: 'travel-studio',
  state: {key: 'budget', type: 'integer', unit: 'JPY', initial: 70000},
  constraints: {rules: 'travel-budget-v1', maxNodes: 12, maxQuantity: 1000000},
  fallback: {view: 'text-and-table'},
  provenance: {issue: 115, fixture: 'r2f:travel-plans', protocol: 'r2e:budget'},
};
const fields = [...Object.keys(metadata), 'compositionRevision', 'nodes', 'connections', 'dataBindings', 'layout', 'eventBindings'];
const edgeCollections = ['connections', 'dataBindings', 'eventBindings'];
export const allEdges = composition => edgeCollections.flatMap(key => composition[key]);
export const nodeData = (id, componentId, label = componentId) => ({
  nodeId: id, componentId, componentVersion: 1, settings: {label},
  inputPorts: structuredClone(catalog[componentId].in), outputPorts: structuredClone(catalog[componentId].out),
});

export function createComposition(preset = true, revision = 0) {
  const composition = {...structuredClone(metadata), compositionRevision: revision, nodes: [], layout: [],
    connections: [], dataBindings: [], eventBindings: []};
  if (preset) {
    composition.nodes = [
      nodeData('n-slider', 'Slider', '予算入力'), nodeData('n-chart', 'Chart', '費用比較'),
      nodeData('n-card', 'Card', '候補一覧'), nodeData('n-button', 'Button', '確認・確定'),
    ];
    composition.layout = composition.nodes.map(node => node.nodeId);
    for (const node of ['n-chart', 'n-card']) {
      addEdge(composition, edge(endpoint('state-budget', 'budget'), endpoint(node, 'budget')));
      addEdge(composition, edge(endpoint('source-travel', 'amount'), endpoint(node, 'amount')));
    }
    addEdge(composition, edge(endpoint('n-slider', 'budget'), endpoint('state-budget', 'budget')));
    addEdge(composition, edge(endpoint('n-button', 'confirm'), endpoint('effect-receipt', 'confirm')));
  }
  return composition;
}

export const findNode = (composition, id) => Object.hasOwn(reserved, id) ? reserved[id] :
  composition.nodes.find(node => node.nodeId === id);
export const nodePorts = (node, direction) => direction === 'in' ?
  node.inputPorts ?? node.in : node.outputPorts ?? node.out;
export function addEdge(composition, connection) {
  composition[channels[connection.kind]].push(connection);
}
export function removeEdge(composition, from, to) {
  for (const key of edgeCollections) {
    composition[key] = composition[key].filter(item => !equal(item.from, from) || !equal(item.to, to));
  }
}

const idAndPort = value => exact(value, ['node', 'port']) &&
  typeof value.node === 'string' && typeof value.port === 'string';
const portKey = reference => reference.node + '/' + reference.port;
function validateEdge(composition, connection, collection, seen) {
  if (!exact(connection, ['from', 'to', 'kind']) ||
      !idAndPort(connection.from) || !idAndPort(connection.to)) return 'INVALID_CONNECTION';
  const {from, to, kind} = connection;
  const source = findNode(composition, from.node);
  const target = findNode(composition, to.node);
  if (!source || !target) return 'UNKNOWN_NODE';
  if (from.node === to.node) return 'SELF_CONNECTION';
  const output = nodePorts(source, 'out').find(port => port.id === from.port);
  const input = nodePorts(target, 'in').find(port => port.id === to.port);
  if (!output || !input) return nodePorts(source, 'in').some(port => port.id === from.port) ||
    nodePorts(target, 'out').some(port => port.id === to.port) ? 'WRONG_DIRECTION' : 'UNKNOWN_PORT';
  if (kind !== edge(from, to).kind || collection !== channels[kind]) return 'WRONG_KIND';
  if (kind === 'write' && source.componentId !== 'Slider') return 'WRITE_FORBIDDEN';
  if (output.type !== input.type) return 'TYPE_MISMATCH';
  if (output.unit !== input.unit) return 'UNIT_MISMATCH';
  if (output.nullable && !input.nullable) return 'NULL_FORBIDDEN';
  const key = portKey(to);
  if (seen.has(key)) return 'DOUBLE_INPUT';
  seen.add(key);
  return null;
}

function cyclic(ids, connections) {
  const pending = new Set(ids);
  while (pending.size) {
    const target = [...pending].find(id => !connections.some(({from, to}) => to.node === id && pending.has(from.node)));
    if (!target) return true;
    pending.delete(target);
  }
  return false;
}

export function validateComposition(composition) {
  if (!exact(composition, fields)) return 'INVALID_COMPOSITION';
  if (composition.schemaVersion !== metadata.schemaVersion || composition.fixtureVersion !== metadata.fixtureVersion) {
    return 'UNSUPPORTED_VERSION';
  }
  if (!Object.entries(metadata).every(([key, value]) => equal(composition[key], value))) return 'UNKNOWN_CONTRACT';
  const {nodes, layout, compositionRevision} = composition;
  if (!Number.isSafeInteger(compositionRevision) || compositionRevision < 0 ||
      !Array.isArray(nodes) || nodes.length > metadata.constraints.maxNodes ||
      !Array.isArray(layout) || layout.length !== nodes.length) return 'INVALID_LAYOUT';
  const ids = new Set();
  const single = new Set();
  for (const node of nodes) {
    if (!exact(node, ['nodeId', 'componentId', 'componentVersion', 'inputPorts', 'outputPorts', 'settings']) ||
        !identifier(node.nodeId)) return 'INVALID_NODE';
    if (typeof node.componentId !== 'string' || !Object.hasOwn(catalog, node.componentId)) return 'UNKNOWN_COMPONENT';
    if (node.componentVersion !== 1) return 'UNSUPPORTED_VERSION';
    if (ids.has(node.nodeId)) return 'DUPLICATE_ID';
    ids.add(node.nodeId);
    if (['Button', 'Slider'].includes(node.componentId)) {
      if (single.has(node.componentId)) return 'SINGLE_COMPONENT';
      single.add(node.componentId);
    }
    const ports = catalog[node.componentId];
    if (!equal(node.inputPorts, ports.in) || !equal(node.outputPorts, ports.out)) return 'PORT_CONTRACT';
    if (!exact(node.settings, ['label']) || typeof node.settings.label !== 'string' ||
        !node.settings.label.trim() || node.settings.label.length > 28) return 'INVALID_LABEL';
  }
  if (new Set(layout).size !== layout.length || !layout.every(id => ids.has(id))) return 'INVALID_LAYOUT';
  const destinations = new Set();
  for (const key of edgeCollections) {
    if (!Array.isArray(composition[key]) || composition[key].length > 40) return 'INVALID_CONNECTION';
    for (const connection of composition[key]) {
      const error = validateEdge(composition, connection, key, destinations);
      if (error) return error;
    }
  }
  return cyclic([...ids, ...Object.keys(reserved)], allEdges(composition)) ? 'CYCLE' : null;
}

export function missingPorts(composition) {
  const required = [
    ...composition.nodes.map(node => node.nodeId).flatMap(id => {
      const node = findNode(composition, id);
      return node.inputPorts.filter(port => port.id !== 'annotation').map(port => endpoint(id, port.id));
    }),
    endpoint('state-budget', 'budget'), endpoint('effect-receipt', 'confirm'),
  ];
  return required.filter(port => !allEdges(composition).some(({to}) => equal(to, port)));
}

export function portOptions(composition, direction) {
  return [...Object.keys(reserved), ...composition.layout].flatMap(id => {
    const node = findNode(composition, id);
    return nodePorts(node, direction).map(port => ({
      ...endpoint(id, port.id), contract: port, label: node.label ?? node.settings.label,
    }));
  });
}
