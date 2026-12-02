// Pure R1 v1 validator and projections. Neither the DOM nor network is an input.
export const levels = Object.freeze(['basic', 'composite', 'pattern', 'ai', 'visualize']);
const reviewStates = ['SOURCE_REVIEWED', 'TEMPLATE_REVIEWED'];
const statusKeys = [...reviewStates, 'SOURCE_READ', 'USE_CASE', 'UNKNOWN', 'NOT_TESTED',
  'N/A', 'SOURCE_PROBED', 'STATIC_ONLY', 'HYPOTHESIS'].sort();
const factKeys = ['inputs', 'outputs', 'operations', 'events', 'state', 'error',
  'appropriate', 'inappropriate', 'aiConnection', 'humanOperationTest'];
const rowKeys = ['id', 'name', 'legacyCategory', 'purpose', 'status', 'source',
  'classification', 'relations', 'implementation', 'accessibility', 'aiHypotheses', 'unknowns', 'binding'];
const commonUnknowns = ['liveAccessibility', 'actualAiSelection', 'actualAiDataExchange'];
const schemaURI = 'https://json-schema.org/draft/2020-12/schema';
const localReference = /^#\/\$defs\/[A-Za-z]+$/;
const shaPattern = /^[0-9a-f]{40}$/;
const partID = /^[a-z][a-z0-9]*(?:-[a-z][a-z0-9]*)*$/;
const own = (o, key) => Object.hasOwn(o, key);
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  && (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
const integer = Number.isSafeInteger;
const nonblank = s => typeof s === 'string' && s.trim().length > 0;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const sortedKeys = obj => Object.keys(obj).sort(compare);
const dictionary = map => Object.fromEntries([...map].sort(([a], [b]) => compare(a, b)));
const sameKeys = (obj, keys) => record(obj) && Object.keys(obj).length === keys.length && keys.every(k => own(obj, k));

export class CatalogError extends Error {
  constructor(path, reason) {
    super(`${path}: ${reason}`);
    this.name = 'CatalogError';
    this.path = path;
  }
}

function requireThat(condition, path, reason) {
  if (!condition) throw new CatalogError(path, reason);
}

export function parseCatalogRows(text, path = 'catalog') {
  requireThat(typeof text === 'string', path, 'JSONL文字列が必要です');
  if (!text) return [];
  const lines = text.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  return lines.map((line, i) => {
    try { return JSON.parse(line); } catch { throw new CatalogError(`${path}:${i + 1}`, '不正なJSON行です'); }
  });
}

// A deliberately small, fail-closed JSON Schema evaluator for the vocabulary of the
// pinned R1 v1 schema. No external $ref resolution, format evaluation or code execution.
const keywords = new Set(['$schema', '$defs', '$ref', 'title', 'version',
  'type', 'required', 'properties', 'additionalProperties', 'minimum', 'minLength',
  'minItems', 'maxItems', 'items', 'prefixItems', 'uniqueItems', 'enum', 'const', 'oneOf', 'pattern']);
const types = {
  object: record, array: Array.isArray, integer,
  string: x => typeof x === 'string', null: x => x === null,
};
function checkSchema(node, defs, path, refs = new Set()) {
  requireThat(record(node), path, '不正なスキーマノード');
  for (const key of Object.keys(node)) requireThat(keywords.has(key), path, `非対応スキーマ語彙: ${key}`);
  if (own(node, 'type')) {
    const opts = Array.isArray(node.type) ? node.type : [node.type];
    requireThat(opts.length && opts.every(t => own(types, t)), path, '非対応の型');
  }
  for (const k of ['minimum', 'minLength', 'minItems', 'maxItems'])
    if (own(node, k)) requireThat(integer(node[k]) && node[k] >= 0, path, '不正な下限・上限');
  if (own(node, 'required')) requireThat(Array.isArray(node.required) && node.required.every(nonblank) &&
    new Set(node.required).size === node.required.length, path, '不正な必須項目');
  if (own(node, 'uniqueItems')) requireThat(typeof node.uniqueItems === 'boolean', path, '不正な一意性条件');
  if (own(node, 'pattern')) {
    requireThat(typeof node.pattern === 'string' && node.pattern === '^[0-9a-f]{64}$', path, '非対応の正規表現');
  }
  if (own(node, '$ref')) {
    const target = typeof node.$ref === 'string' && localReference.test(node.$ref) ? node.$ref.split('/').at(-1) : null;
    requireThat(target && own(defs, target) && !refs.has(target), path, '外部・未知・循環スキーマ参照');
    checkSchema(defs[target], defs, `${path}.$ref`, new Set([...refs, target]));
  }
  for (const k of ['$defs', 'properties']) if (own(node, k)) {
    requireThat(record(node[k]), path, '定義マップが不正です');
    for (const sub of Object.keys(node[k])) checkSchema(node[k][sub], defs, `${path}.${k}.${sub}`, refs);
  }
  for (const k of ['oneOf', 'prefixItems']) if (own(node, k)) {
    requireThat(Array.isArray(node[k]) && node[k].length > 0, path, 'スキーマ配列が不正です');
    for (const child of node[k]) checkSchema(child, defs, `${path}.${k}`, refs);
  }
  if (own(node, 'enum')) requireThat(Array.isArray(node.enum) && node.enum.length > 0, path, '空または不正な列挙');
  if (own(node, 'items')) checkSchema(node.items, defs, `${path}.items`, refs);
  if (own(node, 'additionalProperties') && typeof node.additionalProperties !== 'boolean')
    checkSchema(node.additionalProperties, defs, `${path}.additionalProperties`, refs);
}

function stableJSON(x) {
  if (Array.isArray(x)) return '[' + x.map(stableJSON).join(',') + ']';
  if (record(x)) return '{' + sortedKeys(x).map(key => JSON.stringify(key) + ':' + stableJSON(x[key])).join(',') + '}';
  return JSON.stringify(x);
}

function checkValue(node, data, defs, path) {
  if (own(node, '$ref')) checkValue(defs[node.$ref.split('/').at(-1)], data, defs, path);
  if (own(node, 'type')) {
    const opts = Array.isArray(node.type) ? node.type : [node.type];
    requireThat(opts.some(t => types[t](data)), path, `型は ${opts.join(' / ')} が必要です`);
  }
  if (own(node, 'enum')) requireThat(node.enum.some(v => stableJSON(v) === stableJSON(data)), path, '不正な列挙値');
  if (own(node, 'const')) requireThat(stableJSON(data) === stableJSON(node.const), path, '不正な確認状態または固定値');
  if (own(node, 'oneOf')) {
    let count = 0;
    for (const option of node.oneOf) {
      try { checkValue(option, data, defs, path); count++; }
      catch (error) { if (!(error instanceof CatalogError)) throw error; }
    }
    requireThat(count === 1, path, '許可された構造・状態と一致しません');
  }
  if (typeof data === 'string') {
    if (own(node, 'minLength')) requireThat([...data].length >= node.minLength, path, '文字列が空または短すぎます');
    if (own(node, 'pattern')) requireThat(/^[0-9a-f]{64}$/.test(data), path, 'SHA-256形式が不正です');
  }
  if (typeof data === 'number' && own(node, 'minimum')) requireThat(data >= node.minimum, path, '下限を下回っています');
  if (Array.isArray(data)) {
    if (own(node, 'minItems')) requireThat(data.length >= node.minItems, path, '必要な要素数を下回っています');
    if (own(node, 'maxItems')) requireThat(data.length <= node.maxItems, path, '許容要素数を超えています');
    if (node.uniqueItems) requireThat(data.length === new Set(data.map(stableJSON)).size, path, '重複する値があります');
    data.forEach((value, i) => {
      const child = node.prefixItems?.[i] ?? node.items;
      if (child) checkValue(child, value, defs, `${path}[${i}]`);
    });
  } else if (record(data)) {
    for (const key of node.required ?? []) requireThat(own(data, key), `${path}.${key}`, '必須項目が欠落しています');
    for (const [key, value] of Object.entries(data)) {
      const childPath = `${path}.${key}`;
      if (node.properties && own(node.properties, key)) checkValue(node.properties[key], value, defs, childPath);
      else if (node.additionalProperties === false) throw new CatalogError(childPath, '未定義の項目です');
      else if (record(node.additionalProperties)) checkValue(node.additionalProperties, value, defs, childPath);
    }
  }
}

export function validateMetadata(summary) {
  requireThat(record(summary) && summary.catalogVersion === 1, 'summary.catalogVersion', '非対応の版または版の欠損');
  for (const k of ['baseline', 'tree']) requireThat(typeof summary[k] === 'string' && shaPattern.test(summary[k]),
    `summary.${k}`, 'コミット／treeのSHA形式が不正です');
  requireThat(Array.isArray(summary.sourcePartitions), 'summary.sourcePartitions', '分割定義がありません');
  const partitions = summary.sourcePartitions.map((part, i) => {
    const path = `summary.sourcePartitions[${i}]`;
    requireThat(record(part) && sameKeys(part, ['fromId', 'toId', 'baseline', 'tree', ...(own(part, 'retainedCatalogHead') ? ['retainedCatalogHead'] : [])]),
      path, '分割定義が不正です');
    requireThat(integer(part.fromId) && integer(part.toId) && part.fromId >= 1 && part.toId >= part.fromId, path, 'ID範囲が不正です');
    for (const key of ['baseline', 'tree', ...(own(part, 'retainedCatalogHead') ? ['retainedCatalogHead'] : [])])
      requireThat(typeof part[key] === 'string' && shaPattern.test(part[key]), `${path}.${key}`, 'SHA形式が不正です');
    return {...part};
  }).sort((a, b) => a.fromId - b.fromId);
  let next = 1;
  for (const part of partitions) {
    requireThat(part.fromId === next, 'summary.sourcePartitions', '分割間に欠落または重複があります');
    next = part.toId + 1;
  }
  return {catalogVersion: 1, baseline: summary.baseline, tree: summary.tree, partitions};
}

function codeReference(code, row, path) {
  requireThat(code?.exhibitId === row.id, path, '参照する展示IDが一致しません');
  requireThat(/^apps\/v11\/(?:[a-zA-Z0-9_-]+\.(?:html|js))$/.test(code.path)
    && nonblank(code.symbol), path, 'R1のローカル出典またはシンボルが不正です');
}

function checkRow(row, taxonomy, index) {
  const path = `rows[${index}]`;
  requireThat(sameKeys(row, rowKeys) && nonblank(row.name) && nonblank(row.legacyCategory)
    && nonblank(row.purpose), path, '必須項目が欠落または空です');
  requireThat(reviewStates.includes(row.status), `${path}.status`, '不正な確認状態');
  const {registry, template, behavior, dynamic} = row.source;
  requireThat(registry.exhibitId === row.id && registry.path === 'apps/v11/index.html' &&
    registry.elementId === 'dataset', `${path}.source.registry`, '台帳出典の展示参照が一致しません');
  requireThat(Boolean(behavior) === (row.status === 'SOURCE_REVIEWED'), `${path}.source.behavior`, 'ソース確認と出典が一致しません');
  codeReference(template, row, `${path}.source.template`);
  if (behavior) codeReference(behavior, row, `${path}.source.behavior`);
  if (dynamic) for (const [key, item] of Object.entries(dynamic))
    codeReference(item, row, `${path}.source.dynamic.${key}`);
  const components = new Set();
  for (const level of levels) for (const id of row.classification[level]) {
    requireThat(own(taxonomy[level], id), `${path}.classification.${level}`, `未知の定義: ${id}`);
    if (level === 'basic' || level === 'composite') components.add(`${level}:${id}`);
  }
  const uses = new Set();
  let sharesKey = 0;
  for (const [kind, a, b] of row.relations) {
    requireThat(components.has(a), `${path}.relations`, `未知の関係元: ${a}`);
    if (kind === 'uses') {
      requireThat(['source-review', 'static-template'].includes(b) && !uses.has(a), `${path}.relations`, '使用関係の出典が不正または重複');
      uses.add(a);
    } else {
      requireThat(components.has(b), `${path}.relations`, `未知の関係先: ${b}`);
      if (kind === 'contains') requireThat(a.startsWith('composite:') && b.startsWith('basic:'), `${path}.relations`, '不正な包含関係');
      else {
        requireThat(kind === 'shares-key' && a === 'composite:chart' && b === 'composite:table',
          `${path}.relations`, '不正な共有キー関係');
        sharesKey++;
      }
    }
  }
  requireThat(uses.size === components.size, `${path}.relations`, '構成要素の使用関係が欠落しています');
  const {implementation, binding} = row;
  const wantedUnknowns = new Set(commonUnknowns);
  for (const key of factKeys) {
    const {status, value} = implementation[key];
    const at = `${path}.implementation.${key}`;
    if (key === 'aiConnection' || key === 'humanOperationTest') {
      requireThat(status === 'NOT_TESTED' && value === null, at, '未試験と既知の値を混同しています');
    } else if (status === 'UNKNOWN') {
      wantedUnknowns.add(key);
      requireThat(value === null, at, 'UNKNOWNに値を代入できません');
    } else {
      const wanted = ['appropriate', 'inappropriate'].includes(key) ? 'USE_CASE' : 'SOURCE_READ';
      requireThat(status === wanted && row.status === 'SOURCE_REVIEWED' && nonblank(value), at,
        '確認状態と値または根拠が一致しません');
    }
  }
  for (const key of Object.keys(implementation.componentTokens))
    requireThat(components.has(key), `${path}.implementation.componentTokens`, `未知の部品: ${key}`);
  if (binding.status === 'UNKNOWN') wantedUnknowns.add('sharedKeyBinding');
  if (binding.status === 'SOURCE_PROBED') {
    requireThat(nonblank(binding.key) && nonblank(binding.meaning), `${path}.binding`, '共有キーの根拠が欠落しています');
    binding.anchors.forEach((code, i) => codeReference(code, row, `${path}.binding.anchors[${i}]`));
  }
  requireThat(sharesKey === Number(binding.status === 'SOURCE_PROBED'), `${path}.binding`, '共有キーと確認状態が一致しません');
  requireThat(row.unknowns.length === wantedUnknowns.size && row.unknowns.every(key => wantedUnknowns.has(key)),
    `${path}.unknowns`, '明示されたUNKNOWNの項目が実データと一致しません');
}

export function validateCatalog({schema, taxonomy, summary, rows} = {}) {
  const meta = validateMetadata(summary);
  requireThat(record(schema) && schema.version === 1 && schema.$schema === schemaURI &&
    record(schema.$defs) && schema.type === 'object' && schema.additionalProperties === false &&
    Array.isArray(schema.required) && schema.required.length === rowKeys.length && rowKeys.every(k => schema.required.includes(k))
      && sameKeys(schema.properties, rowKeys), 'catalog.schema', '非対応のR1行スキーマ');
  checkSchema(schema, schema.$defs, 'catalog.schema');
  requireThat(sameKeys(taxonomy, levels), 'taxonomy', '分類軸の欠落または未知の分類軸');
  for (const level of levels) {
    requireThat(record(taxonomy[level]), `taxonomy.${level}`, '定義マップが必要です');
    for (const [id, name] of Object.entries(taxonomy[level]))
      requireThat(partID.test(id) && nonblank(name), `taxonomy.${level}.${id}`, '不正な定義またはID');
  }
  requireThat(Array.isArray(rows), 'rows', '展示台帳は配列です');
  const ids = new Set();
  rows.forEach((row, i) => {
    checkValue(schema, row, schema.$defs, `rows[${i}]`);
    requireThat(integer(row.id) && row.id >= 1 && !ids.has(row.id), `rows[${i}].id`, '展示IDが不正または重複しています');
    ids.add(row.id);
    checkRow(row, taxonomy, i);
  });
  requireThat(rows.length === (meta.partitions.at(-1)?.toId ?? 0), 'rows', '分割で宣言した展示が欠落または余分です');
  const ordered = [...rows].sort((a, b) => a.id - b.id);
  requireThat(ordered.every((row, i) => row.id === i + 1), 'rows', '展示IDの連番または参照範囲が不正です');
  return {meta, taxonomy, rows: ordered};
}

function statusPositions(row) {
  return [
    ['review', row.status], ['accessibility.status', row.accessibility.status],
    ['accessibility.runtime', row.accessibility.runtime], ['binding', row.binding.status],
    ['aiHypotheses', row.aiHypotheses.status],
    ...factKeys.map(k => [`implementation.${k}`, row.implementation[k].status]),
  ];
}

export function buildIndices(validated) {
  const {rows, taxonomy} = validated;
  const byKind = Object.fromEntries(levels.map(level => [level,
    Object.fromEntries(sortedKeys(taxonomy[level]).map(id => [id, []]))]));
  const category = new Map();
  const byStatus = Object.fromEntries(statusKeys.map(k => [k, []]));
  const exhibits = {};
  const componentsByExhibit = {};
  for (const row of rows) {
    exhibits[row.id] = row;
    if (!category.has(row.legacyCategory)) category.set(row.legacyCategory, []);
    category.get(row.legacyCategory).push(row.id);
    componentsByExhibit[row.id] = Object.fromEntries(['basic', 'composite'].map(level => [level, [...new Set(row.classification[level])].sort(compare)]));
    for (const level of levels) for (const id of new Set(row.classification[level])) byKind[level][id].push(row.id);
    for (const [path, status] of statusPositions(row)) byStatus[status].push({exhibitId: row.id, path});
  }
  return {
    components: Object.fromEntries(['basic', 'composite'].map(level => [level,
      Object.fromEntries(sortedKeys(taxonomy[level]).map(id => [id, {id, level, definition: taxonomy[level][id]}]))])),
    exhibits, componentsByExhibit, byKind, byCategory: dictionary(category), byStatus,
  };
}

export function aggregateCatalog(validated, index = buildIndices(validated)) {
  const {rows, meta} = validated;
  const usage = Object.fromEntries(levels.map(level => [level, Object.fromEntries(
    Object.entries(index.byKind[level]).map(([id, exhibits]) => [id, exhibits.length]))]));
  const definitions = Object.fromEntries(levels.map(level => [level, Object.keys(usage[level]).length]));
  const observedKinds = Object.fromEntries(levels.map(level => [level, Object.values(usage[level]).filter(n => n > 0).length]));
  const statusCounts = Object.fromEntries(Object.entries(index.byStatus).map(([key, positions]) => [key, positions.length]));
  const categoryCounts = Object.fromEntries(Object.entries(index.byCategory).map(([key, exhibits]) => [key, exhibits.length]));
  const relations = rows.flatMap(r => r.relations);
  return {
    catalogVersion: meta.catalogVersion, baseline: meta.baseline, tree: meta.tree,
    sourcePartitions: meta.partitions,
    exhibits: rows.length, legacyCategories: Object.keys(categoryCounts).length,
    coverage: Object.fromEntries(reviewStates.map(k => [k, statusCounts[k]])),
    unclassified: rows.filter(r => !r.classification.pattern.length).length,
    exhibitsWithUnknowns: rows.filter(r => r.unknowns.length > 0).length,
    unknownFields: rows.reduce((n, r) => n + r.unknowns.length, 0),
    relations: relations.length, containsRelations: relations.filter(r => r[0] === 'contains').length,
    sharedKeyRelations: relations.filter(r => r[0] === 'shares-key').length,
    visualizeExhibits: rows.filter(r => r.classification.visualize.length > 0).length,
    definitions, observedKinds, usage, zeroBasicKinds: definitions.basic - observedKinds.basic,
    categoryCounts, statusCounts,
  };
}

export function compareSummary(input, aggregate) {
  const candidate = own(input, 'summary') ? input.summary : input;
  const expected = {...aggregate};
  for (const added of ['zeroBasicKinds', 'categoryCounts', 'statusCounts']) delete expected[added];
  requireThat(sameKeys(candidate, Object.keys(expected)), 'summary', '集計検証項目の欠落または未知の項目');
  for (const key of Object.keys(expected)) {
    const a = key === 'sourcePartitions' ? validateMetadata(candidate).partitions : candidate[key];
    requireThat(stableJSON(a) === stableJSON(expected[key]), `summary.${key}`, '元データからの集計と一致しません');
  }
  return true;
}
