import {perform, project, initialSession, plansFor} from './model.mjs';

// Fixed synthetic operations from the R4 travel model. No editor is passed in.
const make = () => [
  {key:'01', op:{type:'add', id:'observed-group', kind:'group', parent:'trip'}},
  {key:'02', op:{type:'input', id:'detail-switch', value:false}},
  {key:'03', op:{type:'input', id:'budget', value:62000}},
  {key:'04', op:{type:'input', id:'detail-switch', value:true}},
];
export const cases = Object.freeze({
  normal:'正常対照', missing:'欠落：グループの追加', duplicate:'重複：予算入力',
  reversed:'順序逆転：予算と内訳', display:'表示観測だけ不一致',
});
const labels = {
  event:'イベント', structure:'構成ツリー', attributes:'属性', internal:'内部状態', display:'表示観測（模擬）',
};
export const dimensions = Object.freeze(labels);
const sameFrameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const obs = row => ({
  id:row.id, label:row.label, disabled:row.disabled,
  ...(row.kind === 'decision' ? {choices:plansFor(row.value).map(x=>[x.id,x.status])} :
    {value:row.value}),
});
function snapshot(s, misobserve = false) {
  const rows = project(s);
  let shown = rows.filter(x=>x.visible).map(obs);
  if (misobserve) shown = shown.filter(x=>x.id !== 'summary');
  return {
    structure:rows.map(({id,parent,kind,order,depth})=>({id,parent,kind,order,depth})),
    attributes:rows.map(({id,label,description,visibleWhen,disabledWhen,layout,source})=>
      ({id,label,description,visibleWhen,disabledWhen,layout,source})),
    internal:{...s.inputs},
    display:shown,
  };
}
function compute(steps, fault) {
  let s = initialSession();
  const frames = [{key:'00', event:null, ...snapshot(s)}];
  for (const {key,op} of steps) {
    s = perform(s,op);
    const {action,from,result,reason} = s.events.at(-1);
    frames.push({key,event:{action,from,result,reason,argument:op},
      ...snapshot(s, fault === 'display' && key === '03')});
  }
  return frames;
}
export function compareHistory(fault) {
  if (!Object.hasOwn(cases,fault)) throw new RangeError('不明な比較条件');
  const normal = make();
  let variant = make();
  if (fault === 'missing') variant = variant.slice(1);
  if (fault === 'duplicate') variant.splice(3,0,{...variant[2],key:'03+repeat'});
  if (fault === 'reversed') [variant[1],variant[2]] = [variant[2],variant[1]];
  const left = compute(normal), right = compute(variant,fault);
  // Compare chronological slots without reordering either record; list each original key
  // and its counterpart index separately to distinguish shifted events from changed data.
  const counterpart = (target,key) => key == null ? null : ((i)=>i < 0 ? null : i)(target.findIndex(f=>f.key===key));
  const rows = Array.from({length:Math.max(left.length,right.length)},(_,slot)=>{
    const a = left[slot] ?? null, b = right[slot] ?? null;
    const differences = Object.keys(dimensions).filter(key=>key === 'event'
      ? a?.key !== b?.key || !sameFrameValue(a?.event,b?.event)
      : a !== null && b !== null && !sameFrameValue(a[key],b[key]));
    return {slot,left:a,right:b,leftKeyOnRight:counterpart(right,a?.key),rightKeyOnLeft:counterpart(left,b?.key),stateComparable:a!==null&&b!==null,differences};
  });
  const firstByDimension = Object.fromEntries(Object.keys(dimensions).map(key=>
    [key,rows.find(row=>row.differences.includes(key))?.slot ?? null]));
  const finalStateDifferences = Object.keys(dimensions).filter(key=>key !== 'event' &&
    !sameFrameValue(left.at(-1)[key],right.at(-1)[key]));
  return {format:'ium-r4-history-compare/v1', comparisonImplementation:'native-r4-history-compare/v1', mode:'synthetic', fault, rows,
    first:rows.find(row=>row.differences.length)?.slot ?? null,
    firstByDimension, finalStateDifferences, missingComparisonSlots:rows.filter(row=>!row.stateComparable).map(row=>row.slot),
    eventHistoryEqual:firstByDimension.event === null,
    intermediateStateEqual:['structure','attributes','internal','display'].every(k=>firstByDimension[k]===null),
    finalStateEqual:finalStateDifferences.length===0};
}

export function mountHistoryCompare(root) {
  const by = id => root.querySelector('#'+id);
  const scenario = by('compare-case'), position = by('compare-position');
  const explanations = {normal:'同じ操作を両側で行う基準です。',missing:'異常側では最初の部品追加がありません。最終構成にも部品が残りません。',duplicate:'同じ予算入力が遅れてもう一度記録されます。最後の状態だけでは区別できません。',reversed:'内訳を隠す入力と予算変更の順番を入れ替えます。最後の状態だけでは区別できません。',display:'ステップ3で異常側の予算判定が見えなかった、という合成観測です。モデルの値は一致します。'};
  const word = value => value ? '一致' : '不一致';
  Object.entries(cases).forEach(([key,label])=>scenario.add(new Option(label,key)));
  let report;
  function render() {
    const row = report.rows[Number(position.value)];
    by('compare-summary').textContent = '履歴：'+word(report.eventHistoryEqual)+' ／ 途中状態：'+word(report.intermediateStateEqual)+' ／ 最終状態：'+word(report.finalStateEqual)+(report.missingComparisonSlots.length ? ' ／ 片側に記録なし：'+report.missingComparisonSlots.join('、')+'（状態差分の集計外）' : '');
    by('compare-cause').textContent = explanations[report.fault];
    by('compare-diff').textContent = '段階 '+row.slot+'：'+(row.differences.map(x=>dimensions[x]).join('、')||'差分なし')+(row.stateComparable?'。':'。片側に記録がなく、状態は比較不可。')+'最初の差分：'+(report.first??'なし')+'。';
    by('compare-first').disabled = report.first === null;
    by('compare-first-all').textContent = Object.entries(report.firstByDimension).map(([k,v])=>dimensions[k]+' '+(v??'なし')).join(' ／ ');
    for (const [key,side,match] of [['normal',row.left,row.leftKeyOnRight],['variant',row.right,row.rightKeyOnLeft]]) {
      const ref = side?.key === '00' ? '初期状態' : side?.key ?? '記録なし';
      by('compare-'+key+'-event').textContent = ref + (match === null ? '（対応なし）' : ' → 相手の段階 '+match) + (side?.event ? ' | '+side.event.action+' / '+side.event.from+' / '+side.event.result+' '+side.event.reason : '');
      const list = by('compare-'+key+'-show'); list.replaceChildren();
      for (const item of side?.display ?? []) {
        const li=document.createElement('li');
        li.textContent=item.label+' ['+item.id+']'+(item.choices ? '：'+item.choices.map(([id,s])=>id+' '+s).join('・') : item.value == null ? '' : '：'+item.value) + (item.disabled ? '（無効）':'');
        list.append(li);
      }
      if (!list.childElementCount) {const li=document.createElement('li'); li.textContent='記録なし'; list.append(li);}
      by('compare-'+key+'-tree').textContent = (side?.structure??[]).map(x=>'  '.repeat(x.depth-1)+x.id+' ('+x.kind+') '+x.order).join('\n') || '記録なし';
      by('compare-'+key+'-state').textContent = side ? JSON.stringify({attributes:side.attributes,inputs:side.internal},null,2) : '記録なし';
    }
    const json = JSON.stringify({baseline:'3bad5f1e9cecddf7521552f99750ebc1daaee724',tree:'46c052f5441e79cfb44d4180878a04e87400b5b6',viewStep:row.slot,...report},null,2);
    by('compare-export').href = 'data:application/json;charset=utf-8,' + encodeURIComponent(json);
  }
  function load(){
    report=compareHistory(scenario.value);
    position.replaceChildren(...report.rows.map(r=>new Option(r.slot===0?'初期状態':'段階 '+r.slot,String(r.slot))));
    render();
  }
  scenario.addEventListener('change',load);
  position.addEventListener('change',render);
  by('compare-first').addEventListener('click',()=>{if(report.first!==null){position.value=String(report.first);render();position.focus();}});
  load();
}
