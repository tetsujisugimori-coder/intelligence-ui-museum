
const fs=require('fs'),assert=require('node:assert/strict'),crypto=require('crypto');
const raw=fs.readFileSync(process.argv[2]);
const j=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
const v=decodeLoadingStart(j);assert.equal(v.rows.length,110);assert.equal(new Set(v.rows.map(r=>r.targetId)).size,7);
assert.deepEqual(v.rows.map(r=>r.id),j.observations.map(r=>r.trialId));assert.ok(v.rows.every(r=>r.result==='NOT_TESTED'&&r.evidence===null));
assert.deepEqual(v.rows.reduce((a,r)=>(a[r.recommendedOrder]=(a[r.recommendedOrder]||0)+1,a),{}),{AUTOMATION_PRECHECK:42,DEVICE_FIRST:68});
assert.ok(v.rows.every(r=>r.digest!==v.packageSha256));
const copy = Buffer.from(raw); assert.equal(Buffer.compare(copy,raw),0);
const changes=[
  ['duplicate original observation',a=>a.observations.push({...a.observations[0]})],
  ['missing observation',a=>a.observations.pop()],
  ['mismatched HEAD',a=>a.observations[0].head='0'.repeat(40)],
  ['mismatched tree',a=>a.observations[0].tree='0'.repeat(40)],
  ['wrong digest domain',a=>a.observations[0].artifactSha256=a.distributionIdentity.outerZipSha256],
  ['item rebinding',a=>a.observations[0].testId='A99'],
  ['unexpected PASS',a=>a.observations[0].result='PASS'],
  ['non-empty physical result',a=>a.observations[0].actual='OK'],
  ['unsupported schema',a=>a.schemaVersion=2],
  ['duplicate source case',a=>a.targets[0].cases.push({...a.targets[0].cases[0]})],
  ['package identifier missing',a=>delete a.distributionIdentity.outerZipSha256],
  ['ambiguous trial suffix',a=>{const id=a.observations[0].trialId, bad=id.replace(/:1$/,':extra:1');a.targets[0].cases[0].trialIds[0]=bad;a.observations[0].trialId=bad}],
  ['broken contract linkage',a=>a.observations[0].contractVersion='fake'],
  ['duplicate source target',a=>a.targets.push(a.targets[0])],
];
for(const [name,change] of changes){const a=structuredClone(j);change(a);assert.throws(()=>decodeLoadingStart(a),/^Error: Loading開始票/,name);console.log('negative PASS',name)}
assert.equal(decodeLoadingStart({schema:1,rows:[],sessions:{}}),null);
console.log(JSON.stringify({positive:1,negatives:changes.length,compatibilityRouting:1,rows:v.rows.length,targets:new Set(v.rows.map(r=>r.targetId)).size,rawSHA:crypto.createHash('sha256').update(raw).digest('hex')}));

