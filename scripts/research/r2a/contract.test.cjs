'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '../../..');
const r1 = path.join(root, 'docs/research/r1');
const oraclePath = path.join(__dirname, 'independent_oracle.py');
const oracle = JSON.parse(execFileSync('python3', [oraclePath], { encoding: 'utf8' }));
const json = file => JSON.parse(fs.readFileSync(path.join(r1, file), 'utf8'));
const model = import('../../../docs/research/r2a/catalog.mjs');
const original = model.then(({ parseCatalogRows }) => ({
  schema: json('catalog.schema.json'),
  taxonomy: json('taxonomy.json'),
  summary: json('catalog/summary.json'),
  rows: fs.readdirSync(path.join(r1, 'catalog')).filter(f => /^\d+-\d+\.jsonl$/.test(f))
    .sort().flatMap(f => parseCatalogRows(fs.readFileSync(path.join(r1, 'catalog', f), 'utf8'))),
}));
const fixture = async () => structuredClone(await original);
const reject = async mutate => {
  const input = await fixture();
  mutate(input);
  const { validateCatalog } = await model;
  assert.throws(() => validateCatalog(input), Error);
};
const aggregate = async input => {
  const { validateCatalog, aggregateCatalog } = await model;
  return aggregateCatalog(validateCatalog(input));
};
// Strip prototype choices for JSON equivalence; key order is not a count.
const normalized = x => JSON.parse(JSON.stringify(x));
const FROZEN = ['basic', 'composite', 'pattern', 'ai', 'visualize'];

test('independent R1 source counts match product aggregation across all axes', async () => {
  const a = normalized(await aggregate(await original));
  for (const [k, v] of Object.entries(oracle.counts)) assert.deepEqual(a[k], v, k);
  assert.equal(a.zeroBasicKinds, oracle.counts.definitions.basic - oracle.counts.observedKinds.basic);
  assert.deepEqual(a.categoryCounts, oracle.categoryCounts);
  for (const [key, value] of Object.entries(oracle.evidenceStates)) {
    assert.equal(a.statusCounts[key], value, 'explicit positions, not UNKNOWN register: ' + key);
  }
  assert.equal(a.usage.basic.link, 0);
  assert.equal(a.unknownFields, 743);
  const { compareSummary } = await model;
  const input = await original;
  assert.doesNotThrow(() => compareSummary(input, a));
});


for (const [name, alter] of [
  ['duplicate exhibit ID', x => x.rows.push(structuredClone(x.rows[0]))],
  ['nonexistent component classifier', x => x.rows[0].classification.basic[0] = 'absent-r2a'],
  ['nonexistent relation endpoint', x => x.rows[0].relations[0][1] = 'basic:absent-r2a'],
  ['nonexistent exhibit cross-reference', x => x.rows[0].source.registry.exhibitId = 99999],
  ['incorrect exhibit cross-reference despite existing ID', x => x.rows[0].source.template.exhibitId = 2],
  ['nonexistent exhibit in source partition', x => x.summary.sourcePartitions.at(-1).toId = 99999],
  ['missing required field', x => delete x.rows[0].implementation.inputs.value],
  ['wrong scalar type', x => x.rows[0].id = '1'],
  ['wrong nested array type', x => x.rows[0].accessibility.templateMarkers = {}],
  ['new unsupported catalog version', x => x.summary.catalogVersion = 999],
  ['new unsupported schema version', x => x.schema.version = 999],
  ['invalid review status', x => x.rows[0].status = 'UNKNOWN_APPROVED'],
  ['invalid fact status', x => x.rows[0].implementation.inputs.status = 'CHECKED_BY_AI'],
  ['invalid binding status', x => x.rows[0].binding.status = 'ACCEPTED'],
  ['UNKNOWN masking a non-null value', x => x.rows[0].implementation.error.value = 'not known'],
  ['NOT_TESTED masked with prose', x => x.rows[0].implementation.humanOperationTest.value = 'forced'],
  ['N/A masked with zero', x => x.rows[0].binding.value = 0],
  ['duplicate role within classifier uniqueItems', x => x.rows[0].classification.basic.push(x.rows[0].classification.basic[0])],
  ['duplicate exact relation', x => x.rows[0].relations.push(x.rows[0].relations[0])],
]) test('rejects ' + name, () => reject(alter));

test('malformed JSONL fails instead of filtering a row silently', async () => {
  const { parseCatalogRows } = await model;
  assert.throws(() => parseCatalogRows('{"id":1}\n{not-json}\n'), Error);
});

test('valid UNKNOWN, NOT_TESTED, N/A, empty collection and 0 stay distinct', async () => {
  const a = await fixture();
  assert.deepEqual(a.rows[0].implementation.error, { status:'UNKNOWN', value:null });
  assert.deepEqual(a.rows[0].implementation.humanOperationTest, { status:'NOT_TESTED', value:null });
  assert.deepEqual(a.rows[0].binding, { status:'N/A', value:null });
  assert.deepEqual(a.rows[0].classification.composite, []);
  const totals = await aggregate(a);
  assert.equal(totals.usage.basic.link, 0);
  assert.ok(totals.unknownFields > totals.statusCounts.UNKNOWN);
});

test('same component under multiple valid relationships is counted as one exhibit', async () => {
  const before = await fixture(), after = structuredClone(before);
  const pair = after.rows.flatMap(r => r.classification.composite.flatMap(c =>
    r.classification.basic.filter(k => !r.relations.some(([t,f,to]) =>
      t === 'contains' && f === 'composite:' + c && to === 'basic:' + k
    )).map(k => [r, 'composite:' + c, k])
  ))[0];
  assert.ok(pair, 'fixture has a relation-distinct path to the same component');
  const [r, container, member] = pair;
  r.relations.push(['contains', container, 'basic:' + member]);
  const base = await aggregate(before);
  const { validateCatalog, aggregateCatalog } = await model;
  after.summary.relations += 1;
  after.summary.containsRelations += 1;
  const current = aggregateCatalog(validateCatalog(after));
  assert.deepEqual(normalized(current.usage), normalized(base.usage));
  assert.equal(current.relations, base.relations + 1);
  assert.equal(current.containsRelations, base.containsRelations + 1);
});

test('input order permutation does not change aggregates', async () => {
  const a = await fixture(), b = structuredClone(a);
  b.rows.reverse();
  for (const row of b.rows) {
    for (const axis of FROZEN) row.classification[axis].reverse();
    row.relations.reverse();
    row.unknowns.reverse();
  }
  for (const axis of FROZEN) b.taxonomy[axis] = Object.fromEntries(Object.entries(b.taxonomy[axis]).reverse());
  const x = await aggregate(a), y = await aggregate(b);
  assert.deepEqual(normalized(x), normalized(y));
  assert.equal(JSON.stringify(x), JSON.stringify(y));
});

test('summary corruption rejected although R1 independent counts unchanged', async () => {
  const a = await fixture(), before = await aggregate(a);
  a.summary.usage.basic.button += 7;
  const { compareSummary } = await model;
  assert.throws(() => compareSummary(a, before), Error);
  assert.throws(() => execFileSync('python3', ['-c', [
    'import sys,json',
    'from independent_oracle import compare_summary',
    'packet=json.load(sys.stdin)',
    'compare_summary(packet["counts"],packet["summary"])',
  ].join(';')], { cwd: __dirname, encoding:'utf8',
    input: JSON.stringify({ counts:oracle.counts, summary:a.summary }), stdio:['pipe','pipe','pipe'] }), Error);
});

test('all index vectors match independent projection from original rows', async () => {
  const { buildIndices, validateCatalog } = await model;
  const input = await fixture();
  const ix = normalized(buildIndices(validateCatalog(input)));
  assert.deepEqual(ix.byKind, oracle.byKind);
  assert.equal(ix.components.basic.link.definition,input.taxonomy.basic.link);
  assert.deepEqual(ix.byKind.basic.link,[]);
  for (const r of oracle.registry) {
    assert.equal(ix.exhibits[r.id].name,r.name);
    assert.equal(ix.exhibits[r.id].legacyCategory,r.category);
    assert.ok(ix.byCategory[r.category].includes(r.id));
    assert.deepEqual(ix.componentsByExhibit[r.id].basic,
      Object.entries(oracle.byKind.basic).filter(([,ids])=>ids.includes(r.id)).map(([key])=>key));
  }
  assert.deepEqual(ix.byStatus.TEMPLATE_REVIEWED,[]);
  for (const [status,positions] of Object.entries(oracle.stateLocations)) {
    const position = name => name === 'status' ? 'review' : /^(?:binding|aiHypotheses|implementation\.)/.test(name) ? name.replace(/\.status$/, '') : name;
    const dedup = rows => rows.map(([id, at]) => id + ':' + position(at)).sort();
    assert.deepEqual(dedup(ix.byStatus[status].map(x=>[x.exhibitId,x.path])),dedup(positions),status);
  }
});

test('DOM count auditor detects missing, duplicate, tampered count and tampered percentage', () => {
  const { checkCounts, ViewMismatch } = require('./browser.cjs');
  const expected = {button:1, link:0};
  const view = [{id:'button',count:'1',share:'50.0%'},{id:'link',count:'0',share:'0.0%'}];
  checkCounts(view,expected,2);
  for (const altered of [
    view.slice(0,1), [view[0],view[0]], [{...view[0],count:'2',share:'100.0%'},view[1]],
    [{...view[0],share:'51.0%'},view[1]],
  ]) assert.throws(()=>checkCounts(altered,expected,2),ViewMismatch);
});

test('same-origin loader preserves the full corpus but rejects file-level corruption', async () => {
  const { loadCatalog } = await import('../../../docs/research/r2a/source.mjs');
  const { aggregateNeutralTamper } = require('./browser.cjs');
  const makeFetch = (change = (_, data) => data) => async url => {
    const marker = url.pathname.indexOf('/r1/');
    assert.ok(marker >= 0);
    const relative = url.pathname.slice(marker+4);
    const text = fs.readFileSync(path.join(r1,relative),'utf8');
    const payload = change(relative,text);
    return payload === null ? new Response(null,{status:404}) : new Response(payload);
  };
  const corpus = await loadCatalog({fetcher:makeFetch()});
  assert.deepEqual(normalized(corpus.index.byKind),oracle.byKind);
  assert.equal(corpus.update.dateJST,'2026-11-28');
  assert.equal(corpus.update.commit,'2b890acdbb37b7c07f2ab1b911752130c3dad1b0');
  const changed = [
    (p,x)=>p.endsWith('.jsonl')?null:x,
    (p,x)=>p.endsWith('.jsonl')?x.split('\n').slice(1).join('\n'):x,
    (p,x)=>p==='catalog.schema.json'?x+' ':x,
    (p,x)=>p==='taxonomy.json'?'{"unclosed":':x,
    (p,x)=>p==='catalog/001-028.jsonl'?aggregateNeutralTamper(x):x,
  ];
  for (const alter of changed)
    await assert.rejects(loadCatalog({fetcher:makeFetch(alter)}),{name:'CatalogError'});
});
