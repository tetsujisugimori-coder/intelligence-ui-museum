import assert from 'node:assert/strict';
import {test} from 'node:test';
import {apply, compareFormats, importJSON, openStudio, projections, snapshot, startComparison} from './session.mjs';
import {allEdges, createComposition, endpoint, validateComposition} from './composition.mjs';

const doAll = (studio, ...actions) => actions.forEach(action => assert.equal(apply(studio, action).ok, true, JSON.stringify(action)));
const edit = value => ({type: 'edit', value});
const byId = (studio, id) => projections(studio).find(row => row.node.nodeId === id);
const connect = (a, out, b, input, replace = false) => ({
  type: 'connect', from: endpoint(a, out), to: endpoint(b, input), replace,
});
test('same typed shared draft drives comparison and candidate list', () => {
  const studio = openStudio();
  doAll(studio, edit(50000));
  for (const id of ['n-chart', 'n-card']) {
    const actual = byId(studio, id);
    assert.equal(actual.limit, 50000);
    assert.deepEqual(actual.rows.map(({amount, status}) => [amount, status]),
      [[48000, 'WITHIN'], [60000, 'OVER'], [null, 'UNKNOWN']]);
  }
  doAll(studio, edit(0));
  assert.deepEqual(byId(studio, 'n-card').rows.map(row => row.status), ['OVER', 'OVER', 'UNKNOWN']);
});
test('on invalid type, unit, nullable, write, cycle and double input the draft and graph survive', () => {
  const studio = openStudio();
  doAll(studio, connect('n-chart', 'displayedBudget', 'n-card', 'budget', true));
  const reference = structuredClone(studio.composition);
  const cases = [
    [connect('source-travel', 'annotation', 'n-chart', 'budget', true), 'TYPE_MISMATCH'],
    [connect('source-travel', 'foreignBudget', 'n-chart', 'budget', true), 'UNIT_MISMATCH'],
    [connect('source-travel', 'amount', 'n-chart', 'budget', true), 'NULL_FORBIDDEN'],
    [connect('n-card', 'displayedBudget', 'state-budget', 'budget', true), 'WRITE_FORBIDDEN'],
    [connect('n-card', 'displayedBudget', 'n-chart', 'budget', true), 'CYCLE'],
    [connect('n-chart', 'displayedBudget', 'n-chart', 'budget', true), 'SELF_CONNECTION'],
    [connect('n-slider', 'budget', 'n-chart', 'budget'), 'DOUBLE_INPUT'],
    [connect('n-missing', 'budget', 'n-chart', 'budget'), 'UNKNOWN_NODE'],
    [connect('n-slider', 'missing', 'n-chart', 'budget'), 'UNKNOWN_PORT'],
  ];
  for (const [operation, code] of cases) {
    assert.equal(apply(studio, operation).code, code);
    assert.deepEqual(studio.composition, reference);
    assert.equal(studio.protocol.record.fields.budget, 70000);
  }
});
test('editing can leave a missing port until connectivity is complete', () => {
  const studio = openStudio();
  doAll(studio, edit(50000), {type: 'remove', id: 'n-chart'},
    {type: 'add', id: 'n-added', component: 'Chart'}, {type: 'move', id: 'n-added', by: -1},
    {type: 'rename', id: 'n-added', label: '予算比較'});
  assert.equal(allEdges(studio.composition).length, 4);
  assert.equal(apply(studio, {type: 'preview'}).code, 'REQUIRED_CONNECTION');
  doAll(studio, {type: 'restore'});
  assert.equal(studio.composition.nodes.find(node => node.nodeId === 'n-added').settings.label, 'Chart');
  doAll(studio, {type: 'preset'}, {type: 'preview'});
  assert.equal(studio.protocol.sent.length, 0);
});
test('cancel, stale versions and duplicate IDs preserve accepted record', () => {
  const studio = openStudio();
  doAll(studio, edit(0), {type: 'preview'}, {type: 'cancel'});
  assert.equal(studio.protocol.record.fields.budget, 70000);
  assert.equal(studio.protocol.sent.length, 0);
  doAll(studio, edit(50000), {type: 'preview'});
  const stale = studio.preview.token;
  doAll(studio, {type: 'move', id: 'n-card', by: 1});
  assert.equal(apply(studio, {type: 'confirm', token: stale}).code, 'STALE_COMPOSITION');
  doAll(studio, {type: 'preview'});
  const token = studio.preview.token;
  doAll(studio, edit(48000));
  assert.equal(apply(studio, {type: 'confirm', token}).code, 'STALE_REVISION');
  doAll(studio, {type: 'preview'});
  const current = studio.preview.token;
  doAll(studio, {type: 'confirm', token: current});
  assert.equal(studio.protocol.record.fields.budget, 48000);
  assert.equal(studio.protocol.record.revision, 2);
  assert.equal(apply(studio, {type: 'confirm', token: current}).code, 'DUPLICATE_EVENT');
  const outcome = studio.events.find(item => item.type === 'reevaluate');
  const receipt = studio.events[outcome.causedBy - 1];
  assert.equal(receipt.token.eventId, outcome.eventId);
  assert.equal(studio.events[receipt.causedBy - 1].type, 'confirm');
});
test('composition JSON rejects changed metadata and non-string keys', () => {
  for (const [mutate, code] of [
    [definition => { definition.nodes[0].componentId = {toString: null}; }, 'UNKNOWN_COMPONENT'],
    [definition => { definition.nodes[0].componentVersion = 2; }, 'UNSUPPORTED_VERSION'],
    [definition => { definition.nodes.push(definition.nodes[0]); definition.layout.push('n-slider'); }, 'DUPLICATE_ID'],
    [definition => { definition.nodes[0].settings.url = 'https://example.com'; }, 'INVALID_LABEL'],
    [definition => { definition.nodes[0].outputPorts[0].unit = 'USD'; }, 'PORT_CONTRACT'],
  ]) {
    const definition = createComposition();
    mutate(definition);
    assert.equal(validateComposition(definition), code);
    assert.equal(importJSON(JSON.stringify(definition)).code, code);
  }
});
test('recalculation rejects amended snapshots, unexpected operations and reordered history', () => {
  const studio = openStudio();
  doAll(studio, edit(50000), {type: 'preview'}, {type: 'confirm', token: {eventId: 'r4-2',
    compositionRevision: 0, draftRevision: 1, inputRevision: 1}});
  const clean = snapshot(studio);
  assert.deepEqual(snapshot(importJSON(JSON.stringify(clean)).studio), clean);
  const wrong = structuredClone(clean);
  wrong.runtime.accepted = 0;
  assert.equal(importJSON(JSON.stringify(wrong)).code, 'REPLAY_MISMATCH');
  wrong.operations.reverse();
  assert.equal(importJSON(JSON.stringify(wrong)).code, 'REPLAY_MISMATCH');
  wrong.operations[0].type = {toString: null};
  assert.equal(importJSON(JSON.stringify(wrong)).code, 'INVALID_OPERATION');
});
test('format comparison leaves absent operations outside tested denominator', () => {
  const studio = openStudio();
  doAll(studio, edit(0), {type: 'preview'}, {type: 'cancel'});
  const formats = compareFormats(studio, startComparison(), true);
  assert.deepEqual(formats.map(format => format.tasks.confirm), ['NOT_APPLICABLE', 'NOT_APPLICABLE', 'NOT_TESTED', 'PASS']);
  doAll(studio, {type: 'reset'});
  assert.equal(compareFormats(studio, startComparison(), true).at(-1).tasks.threshold, 'NOT_TESTED');
});

test('retarget moves a selected edge atomically and preserves it if the new input is occupied', () => {
  const studio = openStudio();
  const from = endpoint('source-travel', 'amount');
  const to = endpoint('n-chart', 'amount');
  const target = endpoint('n-card', 'amount');
  const initial = structuredClone(studio.composition);
  assert.equal(apply(studio, {type: 'retarget', from, to, target}).code, 'DOUBLE_INPUT');
  assert.deepEqual(studio.composition, initial);
  doAll(studio, {type: 'disconnect', from, to: target}, {type: 'retarget', from, to, target});
  assert.equal(byId(studio, 'n-chart').rows.length, 0);
  assert.equal(byId(studio, 'n-card').rows.length, 3);
});
