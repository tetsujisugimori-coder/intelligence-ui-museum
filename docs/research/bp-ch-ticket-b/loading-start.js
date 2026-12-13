function decodeLoadingStart(j) {
  const fail=(reason)=>{throw Error('Loading開始票: '+reason)};
  const validId=(x)=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,100}$/.test(x);
  const hash=(x,n)=>typeof x==='string'&&x.length===n&&/^[0-9a-f]+$/.test(x);
  if(!j||typeof j!=='object'||Array.isArray(j))return null;
  const startLike=Object.hasOwn(j,'targets')||Object.hasOwn(j,'observations');
  if(!startLike)return null;
  if(j.schemaVersion!==1||!Array.isArray(j.targets)||!Array.isArray(j.observations)||typeof j.distributionIdentity!=='object'||!j.distributionIdentity)fail('未対応の開始票形式');
  const pack=j.distributionIdentity;
  if(!hash(pack.outerZipSha256,64)||!hash(pack.portalSourceHead,40)||!hash(pack.portalSourceTree,40))fail('配布・ポータル識別子不正');
  const targets=new Map(), trials=new Map();
  for(const t of j.targets) {
    if(!t||!validId(t.targetId)||targets.has(t.targetId)||!Number.isInteger(t.pr)||t.pr<1||!hash(t.head,40)||!hash(t.tree,40)||!hash(t.artifactSha256,64)||typeof t.artifactHashScope!=='string'||!Array.isArray(t.cases))fail('対象の欠落・不正・重複');
    targets.set(t.targetId,t);
    const testIds=new Set();
    for(const c of t.cases) {
      if(!c||!validId(c.testId)||testIds.has(c.testId)||!Array.isArray(c.trialIds)||!c.trialIds.length||typeof c.expected!=='string')fail('試験の欠落・不正・重複');
      testIds.add(c.testId);
      for(const id of c.trialIds) {
        if(typeof id!=='string'||!id.startsWith(t.targetId+'/'+c.testId+':')||!/^[1-9]\d*$/.test(id.slice((t.targetId+'/'+c.testId+':').length))||trials.has(id))fail('試行IDの不正・重複');
        trials.set(id,{t,c});
      }
    }
  }
  const seen=new Set(),rows=[];
  for(const a of j.observations) {
    if(!a||typeof a.trialId!=='string'||seen.has(a.trialId)||!trials.has(a.trialId))fail('未定義または重複した観測');
    const {t,c}=trials.get(a.trialId);
    if(a.targetId!==t.targetId||a.testId!==c.testId||a.head!==t.head||a.tree!==t.tree||a.artifactSha256!==t.artifactSha256||a.contractVersion!==t.contractVersion||!Object.hasOwn(a,'contractVersion')||!Object.hasOwn(t,'contractVersion'))fail('観測と固定対象の不一致');
    if(a.result!=='NOT_TESTED'||['device','os','browser','actual','evidenceRef'].some(k=>!Object.hasOwn(a,k)||a[k]!==null))fail('開始票に実機結果が混入');
    seen.add(a.trialId);
    rows.push({id:a.trialId,result:a.result,note:'期待: '+c.expected,head:a.head,tree:a.tree,env:'実機未確認',evidence:null,targetId:t.targetId,pr:t.pr,digest:a.artifactSha256,digestScope:t.artifactHashScope,recommendedOrder:c.recommendedOrder,preservation:a.preservationState,recovery:a.recoveryState});
  }
  if(!trials.size||seen.size!==trials.size)fail('試行と観測の欠落');
  return {p:'Loading Museum',kind:'START_CARD',rows,packageSha256:pack.outerZipSha256,warning:'発行済みの開始票。実機原票ではありません。全行 NOT_TESTED。対象ダイジェストと外側ZIPは別。'};
}
