import {evaluate,version,reasons} from '../r2d/rules.mjs';
import {openSession,edit,prepare,cancel,confirm,validateEvent} from '../r2e/protocol.mjs';

export const candidates = Object.freeze([Object.freeze({id:'A', amount:48000, unit:'JPY'}),Object.freeze({id:'B', amount:60000, unit:'JPY'}),Object.freeze({id:'C', amount:null, unit:'JPY'})]);
export const cases = Object.freeze(Object.fromEntries([
 ['P01','概算の説明'],['P02','予算で絞り込み'],['P03','候補と予算の比較'],['P04','取消と古いプレビュー'],
 ['P05','不足・型・単位の対照'],['P06','受理後の故障対照'],['P07','文章だけで確認']
]));
const fixture = 'trip-r3-v1';
const REF = 'R3-FIXTURE-TRIP-v1';
const clone = structuredClone;
const sealedPreviews = new WeakMap();
function checkPrices(prices) {
 return Array.isArray(prices) && prices.length > 0 && new Set(prices.map(x=>x?.id)).size===prices.length &&
 prices.every(x=>x && typeof x.id==='string' && x.id.length>0 && x.unit==='JPY' &&
 (x.amount===null || (Number.isSafeInteger(x.amount) && x.amount>=0)));
}
export function start(id, variant='normal') {
 if (!Object.hasOwn(cases,id)) throw new Error('UNKNOWN_CASE');
 const fields = {budget:70000,alerts:false,note:'',reference:REF};
 if (id==='P05' && variant==='missing') delete fields.budget;
 if (id==='P05' && variant==='type') fields.budget='70000';
 const input = {fixtureId:fixture,schemaVersion:1,recordId:id.toLowerCase(),revision:0,fields};
 const prices = clone(candidates);
 if (id==='P05' && variant==='unit') prices[0].unit='UNKNOWN';
 const session=openSession(input);
 const evidence=id!=='P05'||variant!=='normal';
 const model={id,variant,session,initial:clone(input),prices,evidence,log:[],accepted:null,next:null,stale:false,seq:0,rules:{selection:version,protocol:1,lab:'r3-v1'}};
 model.block=!session.validation.ok?session.validation.code:!checkPrices(prices)?'INVALID_PRICE_OR_UNIT':!evidence?'MISSING_EVIDENCE':null;
 model.initialDecision=decision(model,input.fields.budget,false);
 log(model,'observer','init',null,model.block?'hold':'allow',model.block??'INITIAL',null,model.initialDecision);
 return model;
}
export function decision(m, limit, after) {
 const goal=m.id==='P01'||m.id==='P07'?'explain':'filter';
 const revised=after && m.id==='P03' && limit<50000;
 const context={goal:revised?'explain':goal,operations:goal==='explain'?[]:m.id==='P03'?['filter','compare']:['filter'],
  limit, evidence:m.evidence&&!m.block,conflict:false,shared:m.id==='P03'&&!revised,undo:true,fallbackRequired:true,fallback:'既知の費用と費用不明の候補を文章で説明'};
 const rows=evaluate(context).map(r=>({...r,description:reasons[r.reason]}));
 return {id:`${m.id}-D${after?m.session.record?.revision??0:0}`,context,candidates:rows,selected:rows.find(r=>r.state==='select')?.id??null,
  rule:revised?'R3-R01':version,ruleVersion:version,evidence:[REF,'R2-D-v1','R2-E-v1'],needs:['budget','amount','unit'],alternative:'文章で候補・費用・判断理由を表示'};
}
function log(m,stream,kind,target,verdict,reason,before,after,causeId=null,inputRevision=m.session.record?.revision??m.initial.revision) {
 const order=m.log.length+1; const row={eventId:`${m.id}-log-${order}`,experimentId:m.id,order,stream,kind,inputRevision,target,before:clone(before),after:clone(after),verdict,reason,causeId};
 m.log.push(row); return row.eventId;
}
export function operation(m,kind,value) {
 const s=m.session;
 const fail=(code)=>{log(m,'reject',kind,'budget','reject',code,null,null);return {ok:false,code}};
 if (kind==='observe') {log(m,'observer',kind,'display','allow','NO_SEND',null,value);return {ok:true};}
 if (m.block || !m.initialDecision.selected || (m.next?.selected??m.initialDecision.selected)==='text') return fail('NO_EDITING');
 if (kind==='edit') {const before=s.draft.budget; if(s.preview)m.stale=true; sealedPreviews.delete(m); const r=edit(s,'budget',value);log(m,'local',kind,'budget','allow','DRAFT_ONLY',before,value);return r;}
 if (kind==='preview') {const r=prepare(s,`${m.id.toLowerCase()}-send-${++m.seq}`); if(!r.ok)return fail(r.code); m.stale=false; sealedPreviews.set(m, JSON.stringify(s.preview)); m.previewCause=log(m,'local',kind,'budget','allow','PREVIEW_ONLY',s.record.fields.budget,s.preview); return r;}
 if (kind==='cancel') {const before=s.draft.budget;cancel(s);sealedPreviews.delete(m);m.stale=false;log(m,'local',kind,'budget','cancel','NOT_SENT',before,s.draft.budget);return {ok:true};}
 if (kind==='confirm') {
   if(!s.preview)return fail(m.stale?'STALE_PREVIEW':'NO_PREVIEW');
   if(!Array.isArray(s.preview.changes)||s.preview.changes.length!==1||s.preview.changes[0]?.field!=='budget')return fail('FIELD_NOT_ALLOWED');
   if(sealedPreviews.get(m)!==JSON.stringify(s.preview))return fail('PREVIEW_MISMATCH');
   const event=clone(s.preview); const result=confirm(s); if(!result.ok)return fail(result.code);
   sealedPreviews.delete(m);
   const send=log(m,'send',kind,'budget','allow','EXPLICIT',null,event,m.previewCause,event.inputRevision);
   m.accepted=clone(s.record);
   const ack=log(m,'observer','accepted','budget','allow','ACCEPTED',event.changes[0].before,m.accepted,send,event.inputRevision);
   m.next=decision(m,s.record.fields.budget,true);
   log(m,'observer','reevaluate','choice','allow',m.next.rule,m.initialDecision.selected,{decision:m.next,outcome:result.reevaluation},ack);
   return result;
 }
 if (kind==='fixture-rejection' && m.id==='P06' && s.sent.length===1) {
   const accepted=s.sent[0].event, event=clone(accepted);
   if(value==='stale')event.eventId='stale-control';
   if(value==='field'){event.eventId='field-control';event.inputRevision=s.record.revision;event.changes=[{field:'reference',before:REF,after:'not-editable'}];}
   if(!['duplicate','stale','field'].includes(value))return fail('UNKNOWN_CONTROL');
   const actual=validateEvent(s.record,s.sent,event);
   log(m,actual.ok?'observer':'reject',kind,'fixture-event',actual.ok?'allow':'reject',actual.code??'UNEXPECTED_ACCEPTANCE',null,event);
   return actual;
 }
 return fail('UNKNOWN_OPERATION');
}
export function view(m) {
 const budget=m.session.draft?.budget;
 const valid = Number.isInteger(budget)&&budget>=0 && budget<=1_000_000;
 const eligible=m.block||!valid?[]:m.prices.filter(p=>p.amount!==null&&p.amount<=budget).map(p=>p.id);
 return clone({experimentId:m.id,variant:m.variant,rules:m.rules,stop:m.block,candidates:m.prices,eligible,budget,budgetValid:valid,
  initial:m.initial,decision:m.initialDecision,local:m.session.draft,preview:m.session.preview,
  sent:m.session.sent,accepted:m.accepted,reevaluated:m.next,log:m.log});
}
