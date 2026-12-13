// Read-only, scope-limited adapter: R5 fixed-rule travel fixture / R3 P03.
const choices = new Set(['text','single','multiple','hybrid']);
const tri = x => typeof x === 'boolean' ? x : null;
const amount = x => Number.isSafeInteger(x)&&x>=0&&x<=1_000_000 ? x : null;
const takeID = x => typeof x==='string'&&/^[a-zA-Z0-9-]{1,48}$/.test(x) ? x : null;
const choice = x => choices.has(x) ? x : takeID(x);
const source = Object.freeze({
  mode:'synthetic-fixed-rules',
  baseline:'74607b4951831a81add338dada8282a53546f3c7',
  tree:'83473f089fc18d5bd4be9ac6b8279c4b5d695ecb',
  native:'R5 lab.compare/inspect + inherited R3 P03',
  excludes:['real-ai','network-send','live-user-data'],
});
const eventKinds = new Set(['init','edit','preview','confirm','accepted','reevaluate','cancel','observe','fixture-rejection']);
const sources = new Set(['observer','local','send','reject']);
function compact(v) {
  return {
    initialBudget:amount(v.initial?.fields?.budget), localBudget:amount(v.local?.budget),
    previewBudget:amount(v.preview?.changes?.find(c=>c.field==='budget')?.after),
    acceptedBudget:amount(v.accepted?.fields?.budget), acceptedRevision:Number.isSafeInteger(v.accepted?.revision)?v.accepted.revision:null,
    nextFormat:choice(v.reevaluated?.selected), budgetValid:tri(v.budgetValid),
    eligible:(v.eligible??[]).filter(x=>['A','B','C'].includes(x)),
  };
}
function eventDelta(e) {
  switch(e.kind) {
    case 'init': return {formatAfter:choice(e.after?.selected)};
    case 'edit': case 'cancel': return {budgetBefore:amount(e.before),budgetAfter:amount(e.after)};
    case 'preview': case 'confirm': return {candidateBudget:amount(e.after?.changes?.find(c=>c.field==='budget')?.after)};
    case 'accepted': return {budgetBefore:amount(e.before),budgetAfter:amount(e.after?.fields?.budget)};
    case 'reevaluate': return {formatBefore:choice(e.before),formatAfter:choice(e.after?.decision?.selected)};
    default: return {};
  }
}
export function observeNativeR5(view, descriptor, previewDOM=null) {
  // The harness only calls this with the pinned travel data; do not accept arbitrary application sessions.
  if(view?.experimentId!=='P03'||view?.variant!=='normal'||descriptor?.budget!==70000||!choices.has(descriptor.format)||!Array.isArray(view.log)) {
    throw new TypeError('R5_P03_FIXTURE_REQUIRED');
  }
  const phase = compact(view);
  const tree = [{id:'r5',parent:null,kind:'group'},
    {id:'r5-format',parent:'r5',kind:'text'}, {id:'r5-facts',parent:'r5',kind:'record'},
    {id:'r5-turn',parent:'r5',kind:'group'},
    ...['draft','preview','accepted','next'].map(id=>({id:'r5-'+id,parent:'r5-turn',kind:'record'}))];
  const events = view.log.map(e=>({
    id:takeID(e.eventId), causeId:takeID(e.causeId), sequence:e.order, inputRevision:e.inputRevision,
    action:eventKinds.has(e.kind)?e.kind:'other', from:sources.has(e.stream)?e.stream:'other',
    target:takeID(e.target), result:takeID(e.verdict), reason:takeID(e.reason), delta:eventDelta(e),
  }));
  const detected=[]; const encountered=new Set();
  events.forEach((e,i)=>{
    if(!e.id||encountered.has(e.id)||e.sequence!==i+1) detected.push({index:i,code:'EVENT_ID_OR_ORDER'});
    if(e.causeId&&!encountered.has(e.causeId)) detected.push({index:i,code:'CAUSE_NOT_PRIOR'});
    if(e.id) encountered.add(e.id);
  });
  return {
    schema:'ium-r4-observation/v1', source:{...source,excludes:[...source.excludes]},
    input:{scenario:'travel',fixedBudget:70000,fixtureFacts:descriptor.facts.filter(x=>['A','B','C'].includes(x.id)).map(x=>({id:x.id,amount:amount(x.amount)}))},
    format:{comparisonDisplay:descriptor.format,fixedRuleSelection:choice(descriptor.selection),fixedRuleReason:descriptor.selection==='multiple'?'候補と上限を比較':'事実を文章で説明',multiTurnInitial:choice(view.decision?.selected),multiTurnNext:phase.nextFormat},
    tree, treeOrigin:'観測用の論理ツリー。R4コンポーネント生成ではない。',
    state:phase, events, detected,
    renderedComparison:{origin:'R5の表示DOMから観測した要素数', cardCount:Number.isSafeInteger(previewDOM?.cardCount)?previewDOM.cardCount:null, selectCount:Number.isSafeInteger(previewDOM?.selectCount)?previewDOM.selectCount:null},
    notes:['比較形式の切替は既存契約どおり複数ターンとは独立しています。','sendはR3の模擬ストリーム名でネットワーク通信ではありません。','対応付けは既存ログのcauseId。未記録の因果関係は補いません。'],
  };
}
export function createR5Observer(root) {
  const find = id => root.querySelector('#'+id);
  const picker=find('r5-adapter-event');
  let latest = null;
  const updateSelection = () => {
    const e = latest?.events.find(row=>row.id===picker.value) ?? null;
    find('r5-adapter-delta').textContent= e ? JSON.stringify(e,null,2) : 'イベントなし';
  };
  picker.addEventListener('change',updateSelection);
  return (view,descriptor,dom) => {
    latest=observeNativeR5(view,descriptor,dom);
    const old=picker.value;
    const last=latest.events.at(-1)?.id;
    picker.replaceChildren(...latest.events.map(e=>new Option(e.sequence+' / '+e.action+(e.causeId?' ← '+e.causeId:''),e.id)));
    picker.value=latest.events.some(e=>e.id===old)?old:last??'';
    find('r5-adapter-summary').textContent='比較の選択 '+latest.format.fixedRuleSelection+' ／ 複数ターン初期 '+latest.format.multiTurnInitial+' ／ 次の回答形式 '+(latest.format.multiTurnNext??'未確定')+' ／ 因果・順序の矛盾 '+latest.detected.length+'件';
    find('r5-adapter-state').textContent=JSON.stringify({state:latest.state,observedDOM:latest.renderedComparison},null,2);
    find('r5-adapter-tree').textContent=JSON.stringify({input:latest.input,format:latest.format,tree:latest.tree,notes:latest.notes},null,2);
    updateSelection();
  };
}
