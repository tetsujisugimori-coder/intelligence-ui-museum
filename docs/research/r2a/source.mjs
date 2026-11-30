import {aggregateCatalog, buildIndices, CatalogError, compareSummary, parseCatalogRows, validateCatalog, validateMetadata} from './catalog.mjs';
import {R1_RELEASE} from './release.mjs';

const r1 = new URL('../r1/', import.meta.url);
const pad = n => String(n).padStart(3, '0');

export function inputFiles(partitions) {
  return partitions.flatMap(range => {
    const files = [];
    for (let from = range.fromId; from <= range.toId; from += 28) {
      const to = Math.min(from + 27, range.toId);
      files.push({from, to, path: `catalog/${pad(from)}-${pad(to)}.jsonl`});
    }
    return files;
  });
}

// The release is the trusted build dependency. The page never takes it from
// a URL parameter, storage, DOM value, catalog response, or caller option.
export async function loadCatalog({fetcher = globalThis.fetch} = {}) {
  const release = R1_RELEASE;
  async function load(path, format) {
    try {
      if (!Object.hasOwn(release.files, path)) throw new CatalogError(path, '承認されたR1原票ではありません');
      const pin = release.files[path];
      if (!Number.isSafeInteger(pin?.bytes) || pin.bytes < 0 || !/^[a-f0-9]{64}$/.test(pin.sha256))
        throw new CatalogError(path, '固定原票の識別情報が不正です');
      const response = await fetcher(new URL(path, r1), {
        credentials: 'same-origin', mode: 'same-origin', redirect: 'error', cache: 'no-cache',
      });
      if (!response.ok) throw new CatalogError(path, `読込に失敗しました (HTTP ${response.status})`);
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength !== pin.bytes) throw new CatalogError(path, '承認されたR1原票のバイト数と一致しません');
      const hash = [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))]
        .map(b => b.toString(16).padStart(2, '0')).join('');
      if (hash !== pin.sha256) throw new CatalogError(path, '承認されたR1原票のSHA-256と一致しません');
      const text = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
      return format === 'json' ? JSON.parse(text) : text;
    } catch (error) {
      if (error instanceof CatalogError) throw error;
      throw new CatalogError(path, '元データが取得不能、またはJSON形式が不正です');
    }
  }
  if (!release || typeof release.files !== 'object' || release.files === null)
    throw new CatalogError('release', '保護されたR1リリース識別情報を検証できません');
  const metadataPaths = ['catalog/summary.json', 'catalog.schema.json', 'taxonomy.json'];
  const [summary, schema, taxonomy] = await Promise.all(metadataPaths.map(path => load(path, 'json')));
  const metadata = validateMetadata(summary);
  if (metadata.catalogVersion !== release.catalogVersion || metadata.baseline !== release.sourceBaseline || metadata.tree !== release.sourceTree)
    throw new CatalogError('summary', '観測基準・tree・版がリリース識別情報と一致しません');
  // A declared range cannot allocate an unbounded number of requests.
  if ((metadata.partitions.at(-1)?.toId ?? 0) > 10000)
    throw new CatalogError('sourcePartitions', '読み込みの上限を超えています');
  const files = inputFiles(metadata.partitions);
  const approved = Object.keys(release.files).sort();
  const required = [...metadataPaths, ...files.map(f => f.path)].sort();
  if (approved.length !== required.length || approved.some((p, i) => p !== required[i]))
    throw new CatalogError('sourcePartitions', '承認済み原票の全ファイル一覧と一致しません');
  const chunks = await Promise.all(files.map(async ({from, to, path}) => {
    const rows = parseCatalogRows(await load(path, 'text'), path);
    const ids = new Set(rows.map(row => row?.id));
    if (rows.length !== to - from + 1 || ids.size !== rows.length ||
        ![...ids].every(id => Number.isSafeInteger(id) && id >= from && id <= to))
      throw new CatalogError(path, '宣言された展示ID範囲に欠落・重複・混入があります');
    return rows;
  }));
  const input = {summary, schema, taxonomy, rows: chunks.flat()};
  const catalog = validateCatalog(input);
  const index = buildIndices(catalog);
  const aggregate = aggregateCatalog(catalog, index);
  compareSummary(input, aggregate);
  return {catalog, index, aggregate, update: release.dateJST ? {dateJST: release.dateJST, commit: release.commit} : null};
}
