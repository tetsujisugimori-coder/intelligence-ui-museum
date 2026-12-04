import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import {loadCatalog} from '../r2a/source.mjs';
import {exhibitUses, scopeExhibits, pairCounts, pairKey, matchingExhibits} from './model.mjs';

const raw = new URL('../r1/catalog/', import.meta.url);
const expected = JSON.parse(execFileSync('python3', ['-c', `
import sys,json,itertools,pathlib
rows=[json.loads(line) for f in sorted(pathlib.Path(sys.argv[1]).glob('*.jsonl')) for line in f.read_text().splitlines()]
combinations={}
for row in rows:
    ids=sorted({a for kind,a,_ in row['relations'] if kind=='uses'})
    for size in range(2,4):
        for chosen in itertools.combinations(ids,size):
            combinations.setdefault('|'.join(chosen),[]).append(row['id'])
print(json.dumps(combinations))
`, decodeURIComponent(raw.pathname)], {encoding:'utf8'}));

const fileFetch = async url => new Response(readFileSync(url));
const {catalog, index} = await loadCatalog({fetcher: fileFetch});
const exhibits = exhibitUses(catalog.rows);
const parts = ['basic','composite'].flatMap(level =>
  Object.keys(index.components[level]).map(id => level + ':' + id)).sort();

test('all positive and zero pairs and triples match independent R1 census', () => {
  const counts = pairCounts(exhibits);
  for (const [i, first] of parts.entries()) {
    for (const [j, second] of parts.entries()) {
      if (j <= i) continue;
      const pair = expected[pairKey(first, second)] ?? [];
      assert.equal(counts.get(pairKey(first, second)) ?? 0, pair.length);
      assert.deepEqual(matchingExhibits(exhibits,[second,first]).map(entry => entry.row.id), pair);
      for (const third of parts.slice(j + 1)) {
        const triple = expected[[first,second,third].join('|')] ?? [];
        assert.deepEqual(matchingExhibits(exhibits,[third,first,second]).map(entry => entry.row.id), triple);
      }
    }
  }
});

test('one vote per exhibit, no contribution from contains or shares-key', () => {
  const sample = exhibitUses([{id:1, relations:[
    ['uses','a','template'], ['uses','a','template'], ['uses','b','probe'],
    ['contains','a','c'], ['shares-key','b','d'],
  ]}]);
  assert.deepEqual([...pairCounts(sample)], [['a|b',1]]);
  assert.equal(matchingExhibits(sample,['b','a','a']).length,1);
  assert.equal(matchingExhibits(sample,['a','a']).length,0);
});

test('intersection sets denominator independently from selected parts', () => {
  const scope = scopeExhibits(exhibits,{category:catalog.rows[0].legacyCategory,visualize:'time'});
  assert.deepEqual(scope.map(entry => entry.row.id),
    catalog.rows.filter(row => row.legacyCategory === catalog.rows[0].legacyCategory
      && row.classification.visualize.includes('time')).map(row => row.id));
  assert.equal(scopeExhibits(exhibits,{category:'不存在'}).length,0);
  assert.equal(exhibits.length,171);
});

test('modified source is rejected before counting', async () => {
  await assert.rejects(loadCatalog({fetcher: url => url.pathname.endsWith('001-028.jsonl')
    ? new Response('modified') : fileFetch(url)}), /バイト数|SHA-256/);
});
