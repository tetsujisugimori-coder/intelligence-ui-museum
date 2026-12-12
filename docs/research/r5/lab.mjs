import {start,operation,view} from '../r3/lab.mjs';
export const facts=Object.freeze([{id:'A',amount:48000},{id:'B',amount:60000},{id:'C',amount:null}]);
export const formats=Object.freeze(['text','single','multiple','hybrid']);
export function compare(format, scenario='compare') {
 if(!formats.includes(format)||!['compare','fact'].includes(scenario)) throw new Error('UNKNOWN_FORMAT_OR_SCENARIO');
 return {request:scenario==='fact'?'候補 A の費用は？':'予算70,000円で旅行候補を比較',format,facts:facts.map(x=>({...x})),budget:70000,selection:scenario==='fact'?'text':'multiple',reason:scenario==='fact'?'単純な事実は文章で足りる':'複数の候補と上限を比較する',alternatives:formats.filter(x=>x!==format),source:'合成データ / R5 固定ルール（模擬）'};
}
export function startConversation(){return start('P03');}
export function apply(model, action, value){return operation(model,action,value);}
export function inspect(model){return view(model);}
export function faultResults(){const m=start('P06');operation(m,'edit',49999);operation(m,'preview');operation(m,'confirm');const before=view(m).accepted;const results=['duplicate','stale','field'].map(kind=>({kind,result:operation(m,'fixture-rejection',kind)}));return {before,after:view(m).accepted,results};}
