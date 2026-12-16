(function(root){
'use strict';
const data=Object.freeze({a:Object.freeze([40,35,25]),b:Object.freeze([20,30,50]),c:Object.freeze([60,25,15])});
const fields='schemaVersion sessionId turnId uiId componentId actionId selectedId displayLabel value condition revision eventId sequence confirmationStatus executionStatus verificationStatus source timestamp'.split(' ');
const mk=(id='a',context={})=>({schemaVersion:'0.2',sessionId:'demo',turnId:'turn-1',uiId:'round',componentId:'select',actionId:'commit',selectedId:id,displayLabel:'円グラフ',value:null,condition:null,revision:1,eventId:'event-1',sequence:1,confirmationStatus:'confirmed',executionStatus:'not-executed',verificationStatus:'not-verified',source:'offline-synthetic',timestamp:new Date().toISOString(),...context});
function accept(state,e){
 const no=(reason)=>({ok:false,reason,state});
 if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==fields.length||!fields.every(k=>Object.hasOwn(e,k)))return no('shape');
 if(e.schemaVersion!=='0.2'||e.source!=='offline-synthetic'||e.uiId!=='round'||e.componentId!=='select'||e.actionId!=='commit'||e.value!==null||e.condition!==null)return no('contract');
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(e.timestamp)||Number.isNaN(Date.parse(e.timestamp))||new Date(e.timestamp).toISOString()!==e.timestamp)return no('timestamp');
 if(e.sessionId!==state.sessionId||e.turnId!==state.turnId||e.revision!==state.revision)return no('context');
 if(state.cancelled)return no('cancelled');
 if(e.confirmationStatus!=='confirmed'||e.executionStatus!=='not-executed'||e.verificationStatus!=='not-verified')return no('stage');
 if(typeof e.eventId!=='string'||!/^[a-z0-9-]{1,64}$/.test(e.eventId))return no('eventId');
 if(state.seen.includes(e.eventId))return no('duplicate');
 if(!Number.isSafeInteger(e.sequence)||e.sequence!==state.sequence+1)return no('sequence');
 if(typeof e.selectedId!=='string'||!Object.hasOwn(data,e.selectedId)||e.displayLabel!=='円グラフ')return no('identity');
 return {ok:true,state:{...state,selectedId:e.selectedId,sequence:e.sequence,seen:[...state.seen,e.eventId]},allocation:[...data[e.selectedId]]};
}
const initial=()=>({sessionId:'demo',turnId:'turn-1',revision:1,sequence:0,seen:[],selectedId:null,cancelled:false});
function compare(mode,choice){
 if(mode==='real')return {status:'HOLD',reason:'実AIに送信しません'};
 if(!Object.hasOwn(data,choice))return {status:'HOLD',reason:'確定IDがない'};
 if(mode==='manual')return {status:'REFERENCE',reason:'人が照合する基準',values:[...data[choice]]};
 if(!['rules','mock'].includes(mode))return {status:'UNKNOWN'};
 return {status:'SYNTHETIC',reason:mode==='mock'?'模擬AIの定型応答（モデル未接続）':'固定ルール',values:[...data[choice]]};
}
function migrate(old,context){if(!old||old.schemaVersion!=='0.1'||old.selectionId==null||typeof old.label!=='string')return null;if(!context||!context.sessionId||!context.turnId||!Number.isSafeInteger(context.revision))return null;return mk(old.selectionId,{sessionId:context.sessionId,turnId:context.turnId,revision:context.revision,displayLabel:old.label,confirmationStatus:'unanswered'});}
function approval(rows,ids){
 if(!Array.isArray(rows)||rows.some(r=>!r||typeof r.id!=='string'||!/^[a-z0-9-]{1,64}$/.test(r.id)||!['conditional','hold','reject','approve'].includes(r.decision))||new Set(rows.map(r=>r.id)).size!==rows.length)return null;
 if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>!rows.some(r=>r.id===id)))return null;
 if(rows.some(r=>ids.includes(r.id)&&r.decision==='conditional'&&(typeof r.condition!=='string'||!r.condition.trim()||r.condition.length>100)))return null;
 return rows.map(r=>({id:r.id,decision:ids.includes(r.id)?r.decision:'unanswered',condition:ids.includes(r.id)&&r.decision==='conditional'?r.condition:null}));
}
const api={data,fields,mk,accept,initial,compare,migrate,approval};if(typeof module!=='undefined')module.exports=api;else root.IUM4=api;
})(globalThis);
