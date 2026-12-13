// R4 fixed synthetic history projection; not a product log identity resolver.
import {compareHistory} from '../r4-phase3/history-compare.mjs';
const dimensions=['structure','attributes','internal','display'];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function compareCorrespondingFrames(report) {
 if(report?.format!=='ium-r4-history-compare/v1'||report?.mode!=='synthetic'||!Array.isArray(report.rows))return {status:'HOLD_UNSUPPORTED_FORMAT',paired:[],unpaired:[]};
 const sides=['left','right'].map(side=>report.rows.flatMap(r=>r[side]?[r[side]]:[]));
 const map=s=>{const m=new Map();for(const f of s){if(typeof f.key!=='string'||m.has(f.key))return null;if(dimensions.some(k=>!Object.hasOwn(f,k)))return null;m.set(f.key,f)}return m};
 const [lm,rm]=sides.map(map);if(!lm||!rm)return {status:'HOLD_AMBIGUOUS_ID',paired:[],unpaired:[]};
 const keys=new Set([...lm.keys(),...rm.keys()]);const paired=[],unpaired=[];
 for(const key of keys){const l=lm.get(key),r=rm.get(key);if(!l||!r){unpaired.push({key,side:l?'normal':'variant'});continue}
 paired.push({key,normalSlot:sides[0].indexOf(l),variantSlot:sides[1].indexOf(r),
 differences:dimensions.filter(k=>!eq(l[k],r[k]))});}
 return {status:'SYNTHETIC_ONLY',paired,unpaired,sameEventDifferences:paired.filter(p=>p.differences.length).length,
 chronologicalHistoryEqual:report.eventHistoryEqual,chronologicalStateEqual:report.intermediateStateEqual,finalStateEqual:report.finalStateEqual};
}
export const exercise=k=>compareCorrespondingFrames(compareHistory(k));
