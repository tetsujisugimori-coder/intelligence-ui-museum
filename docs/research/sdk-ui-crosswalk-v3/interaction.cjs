'use strict';
const InteractionLab=(()=>{
 const labels=Object.freeze({a:'棒グラフ',b:'折れ線グラフ',c:'円グラフ'}), base=Object.freeze({2025:[28,44,28],2026:[40,35,25]});
 const plain=x=>x&&Object.getPrototypeOf(x)===Object.prototype;
 const code=(s,n=64)=>typeof s==='string'&&new RegExp('^[a-zA-Z0-9_-]{1,'+n+'}$').test(s);
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const own=(x,k)=>Object.hasOwn(x,k);
 const envelope='after,before,componentId,componentType,environment,eventId,generation,issuedAt,label,operation,origin,selectionId,seq,sessionId,turnId';
 const stamp=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
 const uuid=()=>typeof globalThis.crypto?.randomUUID==='function'?globalThis.crypto.randomUUID():Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const clone=structuredClone;
 const initial=()=>({year:2026,selected:'a',threshold:0,panels:[]});
 const validState=x=>plain(x)&&Object.keys(x).sort().join(',')==='panels,selected,threshold,year'&&own(base,x.year)&&own(labels,x.selected)&&int(x.threshold,-30,50)&&Array.isArray(x.panels)&&x.panels.length<=2&&new Set(x.panels).size===x.panels.length&&x.panels.every(p=>['prior','threshold'].includes(p));
 const valueOf=s=>{if(!validState(s))throw Error('state');return base[s.year].map(x=>Math.max(0,x+s.threshold))};
 function route(s,prompt,mode,simulateFail=false){
  if(!validState(s))return {ok:false,state:'INVALID',calls:0};
  if(mode==='live')return {ok:false,state:'HOLD',calls:0,detail:'正式ホスト・認証・利用条件が未成立。何も送信していません。'};
  if(!['local','mock'].includes(mode))return {ok:false,state:'INVALID',calls:0};
  if(simulateFail&&mode==='mock')return {ok:false,state:'FAILED',calls:0,detail:'合成の模擬AI障害'};
  const values=valueOf(s);if(mode==='local')return {ok:true,state:'LOCAL',calls:0,values,detail:'年度・補正の計算。対話解析は実行しない。'};
  const panel=prompt==='prior'?'prior':prompt==='threshold'?'threshold':null;
  if(!panel)return {ok:false,state:'UNSUPPORTED',calls:0,detail:'規則に一致する課題だけを扱います。'};
  const next=clone(s);if(!next.panels.includes(panel))next.panels.push(panel);
  return {ok:true,state:'MOCK',calls:0,values,next,detail:'規則による模擬応答。実AI呼出なし。'};
 }
 const stages=['presented','activated','requested','started','rendered','content','delivered','interpreted'];
 const scenario=Object.freeze({
  exact:{count:6,dest:'catalog-target',marker:true},
  redirect:{count:6,dest:'catalog-target',marker:true,via:'alias'},
  cancelled:{count:3,fail:'CANCELLED'},
  missing:{count:5,fail:'MISSING_CONTENT',dest:'empty-page'},
  offline:{count:4,fail:'NETWORK'},
  unknown:{count:3},
 });
 function ledger({session=uuid(),clock=()=>new Date().toISOString()}={}){
  if(!code(session))throw Error('session');let turn=1,generation=1,seq=0,usedSeq=0,actual=clone(initial()),selectedDraft=actual.selected,rows=[],seen=new Set(),requests=new Map();
  const trim=()=>{if(rows.length>160)rows.shift()};
  const put=(event,phase,status,evidence=null,error=null)=>{
   const snap=clone({schema:'0.1',event,phase,status,evidence,error,at:clock()});rows.push(snap);trim();return clone(snap);
  };
  const context=()=>({session,turn,generation,state:clone(actual),draft:selectedDraft});
  function make(kind='select',over={}){
   const selected=selectedDraft,e={eventId:uuid(),sessionId:session,turnId:turn,seq:++seq,generation,componentId:kind==='select'?'museum-select':'museum-textlink',componentType:kind==='select'?'SelectControl-like':'TextLink-like',operation:kind,issuedAt:clock(),origin:'museum-offline',environment:'synthetic-local',selectionId:kind==='select'?selected:null,label:kind==='select'?labels[selected]:null,before:clone(actual),after:kind==='select'?{...clone(actual),selected}:clone(actual),...over};
   return e;
  }
  function submit(e){
   let error=null;
   if(!plain(e)||Object.keys(e).sort().join(',')!==envelope||!code(e.eventId)||!code(e.sessionId)||!int(e.turnId,1,1000000)||!int(e.generation,1,1000000)||!int(e.seq,1,1000000)||!['select','link'].includes(e.operation)||!validState(e.before)||!validState(e.after)||e.origin!=='museum-offline'||e.environment!=='synthetic-local'||!stamp(e.issuedAt)||(e.operation==='select'?(e.componentId!=='museum-select'||e.componentType!=='SelectControl-like'):(e.componentId!=='museum-textlink'||e.componentType!=='TextLink-like')))error='INVALID';
   else if(e.sessionId!==session||e.turnId!==turn)error='WRONG_CONVERSATION';
   else if(e.generation!==generation)error='STALE';
   else if(seen.has(e.eventId))error='DUPLICATE';
   else if(e.seq<=usedSeq||e.seq>seq)error='OUT_OF_ORDER';
   else if(JSON.stringify(e.before)!==JSON.stringify(actual))error='BEFORE_MISMATCH';
   else if(e.operation==='select'&&(!own(labels,e.selectionId)||e.selectionId!==e.after.selected||labels[e.selectionId]!==e.label||JSON.stringify(e.after)!==JSON.stringify({...actual,selected:e.selectionId})))error='SELECTION_MISMATCH';
   else if(e.operation==='link'&&(e.selectionId!==null||e.label!==null||JSON.stringify(e.after)!==JSON.stringify(actual)))error='INVALID_LINK';
   if(error)return put(plain(e)&&code(e.eventId)?{eventId:e.eventId}:null,'verify','REJECTED',null,error);
   seen.add(e.eventId);usedSeq=e.seq;
   const stored=clone(e);requests.set(e.eventId,{e:stored,cancelled:false,executed:false});
   return put(stored,'request','VERIFIED_LOCAL_REQUEST',{classification:'synthetic-local',external:false});
  }
  function execute(id,mode='local',prompt='prior',fail=false){
   const q=requests.get(id);
   if(!q||q.cancelled||q.executed||q.e.generation!==generation||q.e.turnId!==turn||q.e.seq!==usedSeq||JSON.stringify(q.e.before)!==JSON.stringify(actual))return put({eventId:id},'execute','REJECTED',null,'CANCELLED_EXPIRED_OR_ALREADY_HANDLED');
   const out=route(q.e.after,prompt,mode,fail);if(!out.ok)return put(q.e,'execute',out.state,null,out.detail??out.state);
   q.executed=true;actual=out.next??clone(q.e.after);selectedDraft=actual.selected;
   const t=put(q.e,'execute',out.state,{state:actual,values:out.values,aiCalls:0});
   return t;
  }
  return {context,make,submit,execute,choose(id){if(!own(labels,id))throw Error('option');selectedDraft=id},
   editYear(year){if(!own(base,year))throw Error('year');actual={...actual,year:Number(year)};generation++},
   editThreshold(threshold){if(!int(threshold,-30,50))throw Error('threshold');actual={...actual,threshold};generation++},
   cancel(id){const q=requests.get(id);if(q&&!q.executed)q.cancelled=true;return put({eventId:id},'cancel',q&&!q.executed?'CANCELLED':'UNKNOWN')},
   revise(){generation++;return context()},
   promote(){turn++;generation++;return context()},
   restore(s){if(!validState(s))return put(null,'restore','REJECTED',null,'INVALID_SNAPSHOT');actual=clone(s);selectedDraft=s.selected;generation++;return put(null,'restore','LOCAL',{state:actual})},
   trace:()=>clone(rows)};
 }
 return Object.freeze({labels,base,initial,valueOf,validState,route,ledger,stages,scenario});
})();
if(typeof module!=='undefined')module.exports=InteractionLab;
