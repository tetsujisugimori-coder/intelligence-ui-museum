import {loadCatalog} from '../r2a/source.mjs';

const candidate = new URL('../ui-taxonomy-phase2-j1/crosswalk.json', import.meta.url);
const digest = 'b859dfa1dd085b53ea39b73d69aa55fe8402e57ba3c9eea41c2a57499284d002';

export async function loadLegacy() {
  const {catalog, aggregate} = await loadCatalog();
  if (aggregate.exhibits !== 171 || aggregate.legacyCategories !== 11 || aggregate.relations !== 700 ||
      aggregate.unknownFields !== 743) throw new Error('R1集計が固定版と一致しません');
  return {rows: catalog.rows, aggregate};
}

export async function loadCandidate(legacyRows) {
  const response = await fetch(candidate, {mode: 'same-origin', redirect: 'error', cache: 'no-cache'});
  if (!response.ok) throw new Error('対応表が取得できません（HTTP ' + response.status + '）');
  const bytes = await response.arrayBuffer();
  const actual = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map(value => value.toString(16).padStart(2, '0')).join('');
  if (actual !== digest) throw new Error('固定対応表のSHA-256が一致しません');
  const data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
  if (data.schemaVersion !== 'j1' || data.taxonomyVersion !== 'phase2-proposal-0.1' || data.adopted !== false)
    throw new Error('候補版の識別子が一致しません');
  const expected = new Set(legacyRows.map(row => row.id));
  const byId = new Map();
  let scopeCount = 0;
  for (const row of data.exhibits) {
    if (!expected.delete(row.id) || !row.scopes.length) throw new Error('展示IDに欠落・重複・混入があります');
    const scopes = new Set();
    for (const scope of row.scopes) {
      if (scope.exhibitId !== row.id || !scope.scopeKey || scopes.has(scope.scopeKey))
        throw new Error('展示IDとscopeKeyの組み合わせが不正です');
      scopes.add(scope.scopeKey);
    }
    scopeCount += scopes.size;
    byId.set(row.id, row);
  }
  if (expected.size || scopeCount !== 174 || Object.keys(data.definitions).length !== 33)
    throw new Error('候補対応行・定義数が固定版と一致しません');
  return {byId, scopeCount, definitions: data.definitions, aliases: data.aliases, taxonomyVersion: data.taxonomyVersion};
}

export const candidateKey = scope => scope.candidateFamilyId && scope.candidateSubtypeId
  ? scope.candidateFamilyId + '/' + scope.candidateSubtypeId : scope.mappingStatus;
