/* Research-only, pure in-memory reducer. No network or execution capability. */
const IDS=Object.freeze({a:Object.freeze([10,20,70]),b:Object.freeze([20,30,50]),c:Object.freeze([40,35,25])});
const MODES=["manual","rules","mock","real"], DECISIONS=["approve","conditional","hold","reject"], ID=/^[A-Za-z0-9_.:-]{1,80}$/;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k), same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), copy=a=>JSON.parse(JSON.stringify(a));
const assessment={
  R:[
    ["UI選択・生成","旧L1","要求・対象世代→UI仕様","UI ID、表示前状態、選択理由"],
    ["人による操作","旧L2","操作候補→選択中","イベント、操作前後の状態"],
    ["意思確定","旧L2／L3境界","選択中＋確認→確定原票","ID・版・値と順序、取消状態"],
    ["AIへの伝達","旧L3","確定原票→受信","送信原票と受信側記録"],
    ["解釈・判断","旧L4","受信→判断","モデル入力境界と判断の記録"],
    ["応答・次UI","旧L5","判断→応答／仕様","応答原票、次UI状態"]
  ],
  cross:"旧L6の検証は全段階に横断適用。表示・受付・転送受理・AI受信は互いの証明ではない。"
};
function initial(session="lab-1",mode="manual",generation=1){
 if(!ID.test(session)||!MODES.includes(mode)||!Number.isSafeInteger(generation)||generation<1)throw Error("初期条件が無効");
 return {session,mode,generation,revision:0,step:1,focus:null,pending:null,input:null,comparison:null,result:null,preview:null,decisions:[],mutation:0,events:[],accepted:[],next:1,paused:false};
}
function event(s,selectedId,{confirmed=true,...override}={}){
 const values=own(IDS,selectedId)?[...IDS[selectedId]]:null;
 return {schemaVersion:"0.3-research",sessionId:s.session,generation:s.generation,revision:s.revision,turnId:"t1",uiId:"selection",componentId:"chart",actionId:"choose",displayLabel:"円グラフ",selectedId,value:values,eventId:"e"+s.next,sequence:s.next,confirmationStatus:confirmed?"confirmed":"pending",transmissionStatus:"not_sent",executionStatus:"not_run",verificationStatus:"not_verified",source:"isolated",...override};
}
const fields=Object.keys(event(initial(),"a"));
function validate(x){
 if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).length!==fields.length||!fields.every(k=>own(x,k)))return "shape";
 if(x.schemaVersion!=="0.3-research")return "version";
 if(typeof x.sessionId!=="string"||typeof x.eventId!=="string"||!ID.test(x.sessionId)||!ID.test(x.eventId))return "id-format";
 for(const k of ["generation","revision","sequence"])if(!Number.isSafeInteger(x[k])||x[k]<(k==="revision"?0:1))return "sequence";
 const fixed={turnId:"t1",uiId:"selection",componentId:"chart",actionId:"choose",displayLabel:"円グラフ",transmissionStatus:"not_sent",executionStatus:"not_run",verificationStatus:"not_verified",source:"isolated"};
 if(Object.keys(fixed).some(k=>fixed[k]!==x[k]))return "contract";
 if(x.confirmationStatus!=="confirmed")return "unconfirmed";
 if(typeof x.selectedId!=="string"||!own(IDS,x.selectedId))return "selected-id";
 if(!same(x.value,IDS[x.selectedId]))return "ordered-values";
 return null;
}
function localReceive(s,x){
 let reason=validate(x);
 if(!reason&&x.sessionId!==s.session)reason="foreign-session";
 if(!reason&&x.generation!==s.generation)reason="stale-generation";
 if(!reason&&s.accepted.includes(x.eventId))reason="duplicate";
 if(!reason&&x.sequence!==s.next)reason="out-of-order-or-gap";
 if(!reason&&x.revision!==s.revision)reason="stale-revision";
 if(!reason&&(s.mode==="real"||s.paused||s.step!==1))reason="blocked-state";
 if(!reason&&x.selectedId!==s.pending)reason="selection-mismatch";
 const previous=s.events;
 const entry={number:previous.length+1,kind:"local-receive",outcome:reason??"accepted-local",event:x&&typeof x==="object"?copy(x):null};
 if(reason)return {...s,events:[...previous,entry]};
 return {...s,next:s.next+1,focus:x.selectedId,accepted:[...s.accepted,x.eventId],step:2,events:[...previous,entry]};
}
function logged(s,kind,extra={}){return {...s,events:[...s.events,{number:s.events.length+1,kind,...extra}]};}
function select(s,id){
 if(s.step!==1||s.paused||!own(IDS,id))return s;
 return logged({...s,pending:id,revision:s.revision+1},"select",{id});
}
function cancel(s){
 if(s.paused||s.step!==1)return s;
 return logged({...s,pending:null,revision:s.revision+1},"cancel-selection");
}
function pause(s){return logged({...s,paused:true,revision:s.revision+1,preview:null},"pause");}
function restart(s){return logged({...s,paused:false,revision:s.revision+1},"resume-in-memory");}
function setInput(s,n){
 if(s.step!==2||s.paused||!Number.isInteger(n)||n<0||n>100)return s;
 const values=IDS[s.focus], proposed=s.mode==="mock"?"distinct-label-and-confirm":s.mode==="rules"?"verify-values-at-least-"+n:"user-compare";
 return logged({...s,input:n,step:3,comparison:values.map(v=>v>=n),proposal:proposed},"input",{n});
}
function compare(s){return s.step===3&&!s.paused?logged({...s,step:4},"compare"):s;}
function decide(s,id,state,condition=""){
 if(s.step!==4||s.paused||!Number.isInteger(id)||id<1||id>14||!DECISIONS.includes(state))return s;
 const clean=typeof condition==="string"?condition.trim().slice(0,200):"";
 return logged({...s,mutation:s.mutation+1,preview:null,decisions:[...s.decisions.filter(d=>d.id!==id),{id,state,condition:state==="conditional"?clean:""}].sort((a,b)=>a.id-b.id)},"edit-decision",{id,state});
}
function bulk(s,state){
 if(s.step!==4||s.paused||!["approve","clear"].includes(state))return s;
 return logged({...s,mutation:s.mutation+1,preview:null,decisions:state==="clear"?[]:Array.from({length:14},(_,i)=>({id:i+1,state:"approve",condition:""}))},"bulk",{state});
}
function preview(s){
 if(s.step!==4||s.paused||!s.decisions.length||s.decisions.some(d=>d.state==="conditional"&&!d.condition))return s;
 return logged({...s,preview:{session:s.session,generation:s.generation,revision:s.revision,mutation:s.mutation,decisions:copy(s.decisions)}},"review-preview");
}
function finalize(s,p){
 if(s.step!==4||s.paused||!s.preview||!same(p,s.preview)||p.session!==s.session||p.mutation!==s.mutation||p.generation!==s.generation||p.revision!==s.revision||!same(p.decisions,s.decisions))return s;
 return logged({...s,step:5,result:{value:[...IDS[s.focus]],decisions:copy(s.decisions),status:"local-only"},preview:null},"confirm-local-only");
}
function migration(x){return {mode:"inspect-only",originalVersion:x&&typeof x.schemaVersion==="string"?x.schemaVersion:"unknown",authorization:false,status:"not_executed"};}
function receipt(s){return {version:"ium-v5-lab-1",source:"local-research",session:s.session,generation:s.generation,mode:s.mode,trust:"self-recorded-only",events:copy(s.events),result:copy(s.result)};}
function readReceipt(raw){
 if(typeof raw!=="string"||raw.length>100000)throw Error("100,000文字以下のJSONのみ");
 const x=JSON.parse(raw); if(!x||typeof x!=="object"||Array.isArray(x))throw Error("JSON object required");
 return {...migration(x),inspected:copy(x)};
}
const CORE={IDS,MODES,DECISIONS,assessment,initial,event,validate,localReceive,select,cancel,pause,restart,setInput,compare,decide,bulk,preview,finalize,migration,receipt,readReceipt};
if(typeof module==="object")module.exports=CORE;
