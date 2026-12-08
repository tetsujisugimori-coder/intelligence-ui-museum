import * as protocol from '../r2e/protocol.mjs';
import {fixture, start, transition, applicable, score} from '../r2f/experiment.mjs';
import {addEdge, allEdges, catalog, createComposition, edge, equal, exact, findNode,
  identifier, missingPorts, nodeData, removeEdge, validateComposition} from './composition.mjs';

export {fixture};
const maxBudget = 1_000_000;
export const maxOperations = 1000;
export const jsonLimit = 8_000_000;
const definitionLimit = 4_000_000;
const bytes = value => new TextEncoder().encode(JSON.stringify(value, null, 2)).length;
export const validBudget = value => Number.isSafeInteger(value) && value >= 0 && value <= maxBudget;
const schemas = {
  add: ['id', 'component'], remove: ['id'], rename: ['id', 'label'], move: ['id', 'by'],
  connect: ['from', 'to', 'replace'], disconnect: ['from', 'to'], retarget: ['from', 'to', 'target'], load: ['definition'],
  preset: [], reset: [], restore: [], edit: ['value'], preview: [], cancel: [], confirm: ['token'],
};
const reference = value => exact(value, ['node', 'port']) &&
  [value.node, value.port].every(part => typeof part === 'string' && /^[a-z][a-zA-Z0-9-]{0,39}$/.test(part));
const shape = op => op && typeof op === 'object' && typeof op.type === 'string' && Object.hasOwn(schemas, op.type) &&
  exact(op, ['type', ...schemas[op.type]]);
function validOperation(op) {
  if (!shape(op)) return false;
  if ('id' in op && !identifier(op.id)) return false;
  if ('component' in op && (typeof op.component !== 'string' || op.component.length > 40)) return false;
  if ('label' in op && (typeof op.label !== 'string' || op.label.length > 200)) return false;
  if ('by' in op && ![-1, 1].includes(op.by)) return false;
  if ('from' in op && (!reference(op.from) || !reference(op.to))) return false;
  if ('target' in op && !reference(op.target)) return false;
  if ('replace' in op && typeof op.replace !== 'boolean') return false;
  if ('value' in op && !Number.isFinite(op.value)) return false;
  if ('definition' in op && validateComposition(op.definition)) return false;
  if ('token' in op && op.token !== null && (!exact(op.token,
    ['eventId', 'compositionRevision', 'draftRevision', 'inputRevision']) ||
    typeof op.token.eventId !== 'string' || !/^r4-[1-9][0-9]{0,3}$/.test(op.token.eventId) ||
    !['compositionRevision', 'draftRevision', 'inputRevision'].every(key => Number.isSafeInteger(op.token[key]) && op.token[key] >= 0))) return false;
  return true;
}
const fail = code => ({ok: false, code});
const ok = {ok: true};
export function openStudio() {
  const composition = createComposition();
  const input = {fixtureId: 'trip-budget', schemaVersion: 1, recordId: 'r4-travel', revision: 1,
    fields: {budget: composition.state.initial, alerts: true, note: '', reference: 'R2-F 架空旅行'}};
  return {
    composition, previous: null, draftRevision: 0, preview: null, operations: [], events: [], definitionBytes: 0,
    protocol: protocol.openSession(input),
  };
}

function changeComposition(studio, op) {
  const current = studio.composition;
  const revision = current.compositionRevision + 1;
  let next = structuredClone(current);
  next.compositionRevision = revision;
  const node = next.nodes.find(node => node.nodeId === op.id);
  switch (op.type) {
    case 'add':
      if (!Object.hasOwn(catalog, op.component)) return fail('UNKNOWN_COMPONENT');
      next.nodes.push(nodeData(op.id, op.component));
      next.layout.push(op.id);
      break;
    case 'remove':
      if (!node) return fail('UNKNOWN_NODE');
      next.nodes = next.nodes.filter(item => item.nodeId !== op.id);
      next.layout = next.layout.filter(id => id !== op.id);
      for (const {from, to} of allEdges(next)) {
        if (from.node === op.id || to.node === op.id) removeEdge(next, from, to);
      }
      break;
    case 'rename':
      if (!node) return fail('UNKNOWN_NODE');
      if (node.settings.label === op.label.trim()) return fail('NO_CHANGE');
      node.settings.label = op.label.trim();
      break;
    case 'move': {
      if (!node) return fail('UNKNOWN_NODE');
      const index = next.layout.indexOf(op.id);
      const other = index + op.by;
      if (other < 0 || other >= next.layout.length) return fail('LAYOUT_LIMIT');
      [next.layout[index], next.layout[other]] = [next.layout[other], next.layout[index]];
      break;
    }
    case 'connect': {
      const previous = allEdges(next).find(item => equal(op.to, item.to));
      if (op.replace && previous) removeEdge(next, previous.from, previous.to);
      addEdge(next, edge(op.from, op.to));
      break;
    }
    case 'disconnect':
    case 'retarget':
      if (!allEdges(next).some(item => equal(op.from, item.from) && equal(op.to, item.to))) return fail('UNKNOWN_CONNECTION');
      if (op.type === 'retarget' && equal(op.to, op.target)) return fail('NO_CHANGE');
      removeEdge(next, op.from, op.to);
      if (op.type === 'retarget') addEdge(next, edge(op.from, op.target));
      break;
    case 'preset':
    case 'reset':
      next = createComposition(op.type === 'preset', revision);
      break;
    case 'restore':
      if (!studio.previous) return fail('NO_PREVIOUS');
      next = {...structuredClone(studio.previous), compositionRevision: revision};
      break;
    case 'load':
      next = {...structuredClone(op.definition), compositionRevision: revision};
      break;
  }
  const error = validateComposition(next);
  if (error) return fail(error);
  studio.previous = current;
  studio.composition = next;
  invalidate(studio);
  return ok;
}

function invalidate(studio) {
  studio.preview = null;
  studio.protocol.preview = null;
}
const log = (studio, type, causedBy, details = {}) => {
  const entry = {sequence: studio.events.length + 1, type, causedBy, ...details};
  studio.events.push(entry);
  return entry.sequence;
};
function prepare(studio, causedBy) {
  if (missingPorts(studio.composition).length) return fail('REQUIRED_CONNECTION');
  const inputRevision = studio.protocol.record.revision;
  const eventId = 'r4-' + (studio.operations.length + 1);
  const result = protocol.prepare(studio.protocol, eventId);
  if (!result.ok) return result;
  const token = {eventId, compositionRevision: studio.composition.compositionRevision,
    draftRevision: studio.draftRevision, inputRevision};
  const changes = structuredClone(studio.protocol.preview.changes);
  const sequence = log(studio, 'preview', causedBy, {token, changes});
  studio.preview = {token, sequence, changes};
  return ok;
}
function confirm(studio, token, cause) {
  if (!token) return fail('NO_PREVIEW');
  if (studio.protocol.sent.some(entry => entry.event.eventId === token.eventId)) return fail('DUPLICATE_EVENT');
  if (token.compositionRevision !== studio.composition.compositionRevision) return fail('STALE_COMPOSITION');
  if (token.draftRevision !== studio.draftRevision || token.inputRevision !== studio.protocol.record.revision) return fail('STALE_REVISION');
  if (!studio.preview || !equal(token, studio.preview.token)) return fail('NO_PREVIEW');
  const previewSequence = studio.preview.sequence;
  const result = protocol.confirm(studio.protocol);
  if (!result.ok) return result;
  const confirmation = log(studio, 'confirm', cause, {previewSequence});
  const {event} = studio.protocol.sent.at(-1);
  const received = log(studio, 'received', confirmation, {token, changes: event.changes});
  const reevaluation = structuredClone(result.reevaluation);
  log(studio, 'reevaluate', received, {reevaluationId: 'evaluation-' + token.eventId, ...reevaluation});
  studio.preview = null;
  return ok;
}

export function apply(studio, operation) {
  if (!validOperation(operation)) return fail('INVALID_OPERATION');
  if (studio.operations.length >= maxOperations) return fail('OPERATION_LIMIT');
  const op = structuredClone(operation);
  if (op.type === 'load') {
    const size = bytes(op.definition);
    if (studio.definitionBytes + size > definitionLimit) return fail('OPERATION_LIMIT');
    studio.definitionBytes += size;
  }
  const canceled = op.type === 'cancel' ? studio.preview?.sequence ?? null : null;
  const cause = log(studio, 'operation', null, {
    action: op.type, compositionRevision: studio.composition.compositionRevision, draftRevision: studio.draftRevision,
  });
  let result;
  if (op.type === 'edit') {
    const sliderConnected = studio.composition.dataBindings.some(({to}) => to.node === 'state-budget');
    if (!sliderConnected) result = fail('REQUIRED_CONNECTION');
    else if (!validBudget(op.value)) result = fail('INVALID_BUDGET');
    else if (op.value === studio.protocol.draft.budget) result = fail('NO_CHANGE');
    else {
      protocol.edit(studio.protocol, 'budget', op.value);
      studio.draftRevision += 1;
      invalidate(studio);
      result = ok;
    }
  } else if (op.type === 'preview') result = prepare(studio, cause);
  else if (op.type === 'confirm') result = confirm(studio, op.token, cause);
  else if (op.type === 'cancel') {
    protocol.cancel(studio.protocol);
    studio.draftRevision += 1;
    invalidate(studio);
    result = ok;
  } else result = changeComposition(studio, op);
  if (!result.ok) log(studio, 'rejected', cause, {code: result.code});
  else if (!['preview', 'confirm'].includes(op.type)) {
    const type = ['edit', 'cancel'].includes(op.type) ? 'draft' : 'composition';
    log(studio, type, cause, {compositionRevision: studio.composition.compositionRevision,
      draftRevision: studio.draftRevision, budget: studio.protocol.draft.budget,
      ...(op.type === 'cancel' ? {previewSequence: canceled} : {})});
  }
  studio.operations.push(op);
  return result;
}

export function compareRows(limit) {
  return fixture.map(plan => ({...plan, status: plan.amount === null ? 'UNKNOWN' :
    limit === null ? 'PENDING' : plan.amount <= limit ? 'WITHIN' : 'OVER'}));
}

export function projections(studio) {
  const composition = studio.composition;
  const incoming = allEdges(composition);
  function budgetFor(id) {
    if (id === 'state-budget' || findNode(composition, id)?.componentId === 'Slider') {
      return composition.dataBindings.length ? studio.protocol.draft.budget : null;
    }
    const input = incoming.find(({to}) => to.node === id && to.port === 'budget');
    return input ? budgetFor(input.from.node) : null;
  }
  return composition.layout.map(id => {
    const node = findNode(composition, id);
    const hasAmounts = incoming.some(({to}) => to.node === id && to.port === 'amount');
    const hasAnnotation = incoming.some(({to}) => to.node === id && to.port === 'annotation');
    return {node, limit: budgetFor(id), rows: hasAmounts ? compareRows(budgetFor(id)) : [],
      annotation: hasAnnotation ? '架空の週末旅行' : null};
  });
}

function runtime(studio) {
  const {draft, record, sent} = studio.protocol;
  return {draft: draft.budget, accepted: record.fields.budget, inputRevision: record.revision,
    draftRevision: studio.draftRevision, preview: studio.preview, received: sent.length, events: studio.events};
}
export const snapshot = studio => structuredClone({schemaVersion: 1,
  definition: studio.composition, runtime: runtime(studio), operations: studio.operations});
export function rebuild(operations, count = operations.length) {
  const studio = openStudio();
  for (const op of operations.slice(0, count)) apply(studio, op);
  return studio;
}
export function importJSON(source) {
  if (typeof source !== 'string' || source.length > jsonLimit || new TextEncoder().encode(source).length > jsonLimit) return fail('JSON_LIMIT');
  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch {
    return fail('JSON_SYNTAX');
  }
  if (parsed && Object.hasOwn(parsed, 'compositionId')) {
    const error = validateComposition(parsed);
    return error ? fail(error) : {ok: true, definition: parsed};
  }
  if (!exact(parsed, ['schemaVersion', 'definition', 'runtime', 'operations']) || parsed.schemaVersion !== 1) {
    return fail('INVALID_EXPORT');
  }
  const error = validateComposition(parsed.definition);
  if (error) return fail(error);
  if (!Array.isArray(parsed.operations) || parsed.operations.length > maxOperations ||
      !parsed.operations.every(validOperation)) return fail('INVALID_OPERATION');
  const studio = rebuild(parsed.operations);
  return equal(parsed, snapshot(studio)) ? {ok: true, studio} : fail('REPLAY_MISMATCH');
}

export function compareFormats(studio, fixed, evaluated = false) {
  const rows = compareRows(50000);
  const threshold = rows.filter(row => row.status === 'WITHIN').map(row => row.id).join(',') || '該当なし';
  const diff = String(fixture[1].amount - fixture[0].amount);
  const observed = studio.events.some(entry =>
    entry.type === 'draft' && entry.previewSequence && entry.budget === 70000 &&
    !studio.events.slice(0, entry.sequence - 1).some(event => event.type === 'received') &&
    studio.events[entry.previewSequence - 1]?.changes?.some(change => change.after === 0));
  const completeProjection = projections(studio).find(({rows}) => rows.length === fixture.length);
  const formats = [
    {id: 'text', label: '文章のみ'}, {id: 'figure', label: '静的図・明細'},
    {id: 'interactive', label: '固定対話型', operations: fixed.operations, observed: fixed.cancelObserved},
    {id: 'composition', label: '組立UI', operations: studio.operations.length, observed},
  ];
  return formats.map(format => {
    const adapted = format.id === 'composition' ? 'interactive' : format.id;
    const explainObserved = evaluated && (format.id !== 'composition' || completeProjection);
    const thresholdObserved = evaluated && (format.id === 'composition' ? completeProjection?.limit === 50000 :
      format.id === 'interactive' ? fixed.draft === 50000 : true);
    return {...format, tasks: {
      explain: score('explain', adapted, explainObserved ? [diff, '不明'] : ['', '']).status,
      threshold: score('threshold', adapted, thresholdObserved ? [threshold, '不明'] : ['', '']).status,
      confirm: applicable('confirm', adapted) && format.observed ?
        score('confirm', adapted, ['70000', '0']).status :
        score('confirm', adapted, ['', '']).status,
    }};
  });
}
export {start as startComparison, transition as stepComparison};
