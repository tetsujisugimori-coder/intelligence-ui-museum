export const results = ['NOT_TESTED', 'PASS', 'PARTIAL', 'FAIL', 'BLOCKED'];
export const fields = {
  device: 160, settings: 240, os: 120, browser: 120, orientation: 120,
  textSize: 120, zoom: 120, voiceOver: 120, testedAt: 24, timeZone: 120,
};
export const cryptoTests = new Set(['IP-04', 'IP-08', 'IP-09', 'IP-13']);
export const cryptoReason = 'LAN HTTP等でWeb Cryptoが利用できない';
export const maxFile = 256 * 1024;
const sha = /^[0-9a-f]{40}$/;
const writerPattern = /^[0-9a-f]{24}$/;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const bounded = (s, n) => typeof s === 'string' && s.length <= n;
const timestamp = s => typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;

export function identity(build) {
  function revision(value) {
    if (!isObject(value) || !sha.test(value.head) || !sha.test(value.tree)
        || typeof value.head !== 'string' || typeof value.tree !== 'string') throw Error('固定版識別が無効です。');
    return {head: value.head, tree: value.tree};
  }
  return {...revision(build), draft: build.draft == null ? null : revision(build.draft)};
}

export function scopeKey(build) {
  return 'ium-iphone-v2:' + [build.head, build.tree, build.draft?.head ?? '-', build.draft?.tree ?? '-'].join(':') + ':';
}

export function blank(build, ids) {
  return {
    schemaVersion: 2, build, recordedAt: new Date().toISOString(), secure: false,
    ...Object.fromEntries(Object.keys(fields).map(name => [name, ''])),
    tests: ids.map(id => ({id, result: 'NOT_TESTED', observations: '', blockedReason: ''})),
  };
}

export function validate(ticket) {
  if (!isObject(ticket) || ![1, 2].includes(ticket.schemaVersion) || !timestamp(ticket.recordedAt)
      || typeof ticket.secure !== 'boolean' || !Array.isArray(ticket.tests) || !ticket.tests.length || ticket.tests.length > 14)
    throw Error('形式、試験日時、環境情報、試験項目を確認してください。');
  const build = identity(ticket.build);
  const fieldsToCheck = ticket.schemaVersion === 1 ? {device: 160, settings: 240} : fields;
  for (const [name, max] of Object.entries(fieldsToCheck)) {
    if (!bounded(ticket[name], max)) throw Error('必須欄が欠落、または入力上限を超えています。');
  }
  if (ticket.schemaVersion === 2 && ticket.testedAt) {
    const date = new Date(ticket.testedAt + ':00.000Z');
    const valid = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(ticket.testedAt) &&
      !ticket.testedAt.startsWith('0000') && Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 16) === ticket.testedAt;
    if (!valid) throw Error('試験日時の入力形式が無効です。');
  }
  const seen = new Set();
  const tests = ticket.tests.map(row => {
    if (!isObject(row) || typeof row.id !== 'string' || !/^IP-(0[1-9]|1[0-4])$/.test(row.id) || seen.has(row.id)
        || !results.includes(row.result) || !bounded(row.observations, 1200)
        || (ticket.schemaVersion === 2 && !bounded(row.blockedReason, 240))) throw Error('試験項目の判定・観測欄が無効です。');
    seen.add(row.id);
    return {id: row.id, result: row.result, observations: row.observations, blockedReason: row.blockedReason ?? ''};
  });
  const expectedCount = build.draft ? [14] : ticket.schemaVersion === 1 ? [7, 13] : [13];
  const complete = expectedCount.includes(tests.length) &&
    Array.from({length: tests.length}, (_, i) => 'IP-' + String(i + 1).padStart(2, '0')).every(id => seen.has(id));
  if (!complete) throw Error('固定版に必要な試験項目がそろっていません。');
  return {...ticket, build, tests};
}

export function exactIds(ticket, ids) {
  return ticket.tests.length === ids.length && ids.every(id => ticket.tests.some(row => row.id === id));
}

export function fingerprint(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function digest(text, subtle) {
  if (!subtle) return null;
  const bytes = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function encodeBackup(ticket, subtle) {
  const data = JSON.stringify(ticket);
  return JSON.stringify({...ticket, integrity: {checksum: fingerprint(data), sha256: await digest(data, subtle)}}, null, 2);
}

export async function decodeBackup(text, subtle) {
  if (new TextEncoder().encode(text).length > maxFile) throw Error('JSONが大きすぎます。');
  const raw = JSON.parse(text);
  const ticket = validate(raw);
  if (ticket.schemaVersion === 1) return {ticket, integrity: '旧形式・完全性未確認'};
  const {integrity, ...data} = raw;
  const payload = JSON.stringify(data);
  if (!isObject(integrity) || integrity.checksum !== fingerprint(payload)
      || (integrity.sha256 !== null && (typeof integrity.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(integrity.sha256))))
    throw Error('JSONの破損検査に失敗しました。');
  const actual = integrity.sha256 && await digest(payload, subtle);
  if (actual && actual !== integrity.sha256) throw Error('SHA-256が一致しません。');
  return {ticket, integrity: actual ? 'SHA-256一致' : '簡易チェック一致・暗号学的完全性は未確認'};
}

function covers(a, b) {
  return Object.entries(b).every(([writer, version]) => (a[writer] ?? 0) >= version);
}

export function scan(storage, prefix, ids) {
  const records = [];
  let damaged = false;
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const raw = storage.getItem(key);
    if (raw === null) continue;
    try {
      if (raw.length > maxFile) throw Error('size');
      const {payload, checksum} = JSON.parse(raw);
      if (typeof payload !== 'string' || fingerprint(payload) !== checksum) throw Error('checksum');
      const {clock, ticket} = JSON.parse(payload);
      const writer = key.slice(prefix.length);
      if (!writerPattern.test(writer) || !isObject(clock) || !Object.hasOwn(clock, writer)
          || !Object.entries(clock).every(([id, n]) => writerPattern.test(id) && Number.isSafeInteger(n) && n > 0))
        throw Error('revision');
      const data = validate(ticket);
      if (data.schemaVersion !== 2 || scopeKey(data.build) !== prefix || !exactIds(data, ids)) throw Error('scope');
      records.push({writer, clock, ticket: data});
    } catch {
      damaged = true;
    }
  }
  const current = records.filter(entry => !records.some(other => other !== entry &&
    covers(other.clock, entry.clock) && !covers(entry.clock, other.clock)));
  current.sort((a, b) => b.ticket.recordedAt.localeCompare(a.ticket.recordedAt) || b.writer.localeCompare(a.writer));
  return {current, damaged};
}

export function mergeClocks(records) {
  const clock = {};
  for (const record of records) {
    for (const [writer, value] of Object.entries(record.clock)) clock[writer] = Math.max(clock[writer] ?? 0, value);
  }
  return clock;
}

export function save(storage, prefix, writer, base, ticket) {
  const clock = {...base, [writer]: (base[writer] ?? 0) + 1};
  const payload = JSON.stringify({clock, ticket});
  const raw = JSON.stringify({payload, checksum: fingerprint(payload)});
  if (raw.length > maxFile) throw Error('size');
  const key = prefix + writer;
  storage.setItem(key, raw);
  if (storage.getItem(key) !== raw) throw Error('readback');
  return clock;
}
