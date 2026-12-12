// Research-only synthetic adapters. Do not import real reports or treat as evidence.
const statuses = new Set(['PASS','FAIL','PARTIAL','HOLD','BLOCKED','NOT_TESTED','UNKNOWN']);
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = v => JSON.parse(JSON.stringify(v));
const requireText = v => typeof v === 'string' && v.length > 0;
export function validate(c) {
  if (!plain(c) || c.schemaVersion !== '0.1.0' || !['ium-synthetic','loading-synthetic'].includes(c.adapter) || !plain(c.source) || !Array.isArray(c.tests) || c.tests.length < 1 || c.tests.length > 1000 || !plain(c.extensions) || !statuses.has(c.acceptance)) throw Error('形式・版が不正です');
  const ids = new Set();
  for (const r of c.tests) {
    if (!plain(r) || !requireText(r.id) || ids.has(r.id) || !statuses.has(r.verdict) || typeof r.observation !== 'string' || (r.abnormality !== null && typeof r.abnormality !== 'string')) throw Error('試験項目が不正です');
    ids.add(r.id);
  }
  return c;
}
export function toCommon(adapter, raw) {
  if (!plain(raw)) throw Error('オブジェクトが必要です');
  let rows;
  if (adapter === 'ium-synthetic') {
    if (raw.schemaVersion !== 2 || !plain(raw.build) || !Array.isArray(raw.tests)) throw Error('IUM試料の形式・版が不正です');
    rows = raw.tests.map(x => ({id:x.id, verdict:x.result, observation:x.observations, abnormality:null}));
  } else if (adapter === 'loading-synthetic') {
    if (raw.schema !== 1 || !Array.isArray(raw.rows)) throw Error('Loading試料の形式・版が不正です');
    rows = raw.rows.map(x => ({id:`${x.item}:${x.repetition}`, verdict:x.result, observation:x.note, abnormality:null}));
  } else throw Error('未対応のアダプター');
  return validate({schemaVersion:'0.1.0',adapter, source:clone(raw),tests:rows,acceptance:'UNKNOWN',extensions:{}});
}
export function toSource(common) {
  validate(common);
  // This is an archival round trip only. Editing mapped fields does not change source.
  const expected=toCommon(common.adapter,common.source);
  if (JSON.stringify(expected.tests)!==JSON.stringify(common.tests)) throw Error('共通欄が変更されています。元票へ反映する機能は未実装です');
  return clone(common.source);
}
export const samples = {
 'ium-synthetic': {schemaVersion:2,build:{head:'a'.repeat(40),tree:'b'.repeat(40)},tests:[{id:'IP-01',result:'NOT_TESTED',observations:'合成データ',blockedReason:''}], extension:{unknown:['保持']}, recordedAt:'2026-12-12T00:00:00.000Z'},
 'loading-synthetic': {schema:1,sessionId:'c'.repeat(24),rows:[{item:'A03',repetition:1,result:'UNKNOWN',note:'合成データ'}],sessions:{},extension:{unknown:['保持']}}
};
