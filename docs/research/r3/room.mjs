import {cases,start,operation,view} from './lab.mjs';
const $=id=>document.getElementById(id);
const text=(key,value)=>{$(key).textContent=value;};
const yen=new Intl.NumberFormat('ja-JP');
const money=x=>x===null?'費用不明':`${yen.format(x)}円`;
const label={text:'文章',single:'単一UI',composite:'複合UI'};
for(const [id,name] of Object.entries(cases)) $('case').add(new Option(`${id} ${name}`,id));
let model;
function reset() {const id=$('case').value;model=start(id,id==='P05'?$('variant').value:'normal');text('status','');paint(true);}
function list(id,items){$(id).replaceChildren(...items.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));}
function paint(sync=false) {
 const v=view(model), current=v.reevaluated??v.decision;
 text('goal',cases[v.experimentId]);$('variant-wrap').hidden=v.experimentId!=='P05';
 text('selection',v.stop?`停止：${v.stop}`:`回答形式：${label[current.selected]??'保留'}`);
 text('prices',v.stop?'入力不備のため候補表示を停止しました。':v.candidates.map(x=>`プラン${x.id}：${money(x.amount)}`).join(' / '));
 text('eligible',v.stop?'':v.eligible.length?`予算内：${v.eligible.join('、')}。Cは不明のため判定外。`:'予算内の確定候補なし。Cは不明のため判定外。');
 $('comparison').hidden=!!v.stop||current.selected!=='composite';
 $('bars').replaceChildren(...v.candidates.filter(c=>c.amount!==null).map(c=>{
   const state=v.budgetValid?(v.eligible.includes(c.id)?'予算内':'予算超過'):'予算未確定';
   const caption=`${c.id} ${money(c.amount)}（${state}）`;
   const li=document.createElement('li'),meter=document.createElement('meter');meter.max=70000;meter.value=c.amount;meter.setAttribute('aria-label',`プラン${caption}`);
   li.append(caption+' ',meter);return li;
 }));
 $('controls').hidden=!!v.stop||!current.selected||current.selected==='text';
 $('faults').hidden=v.experimentId!=='P06'||v.sent.length!==1;
 if(sync)$('budget').value=v.budget??'';
 $('confirm').disabled=!v.preview&&!model.stale;
 text('previewText',v.preview?JSON.stringify(v.preview,null,2):'');
 list('choices',current.candidates.map(x=>`${label[x.id]}：${x.state} / ${x.reason} / ${x.description}`));
 const result=v.sent.at(-1)?.reevaluation;
 text('next',result?`再評価：${result.decision}（rev ${result.revision}、${current.rule}）。次の回答：${label[current.selected]}。`:'模擬受理 0件。再評価は確定後に限ります。');
 text('states',JSON.stringify({...v,log:undefined},null,2));
 list('log',v.log.map(x=>`${x.order} / ${x.stream} / ${x.kind} / rev ${x.inputRevision} / ${x.reason}${x.causeId?' ← '+x.causeId:''}`));
}
function act(kind,value) {const r=operation(model,kind,value);paint(kind==='cancel'||kind==='confirm');text('status',r.ok?({preview:'プレビューを作成しました。未送信です。',confirm:'模擬受理と再評価が完了しました。',cancel:'取り消しました。未送信です。',edit:'下書きのみ更新しました。'}[kind]??'表示操作のみ'):`拒否：${r.code}`);if(kind==='confirm'&&$('controls').hidden)$('selection').focus();}
$('selection').tabIndex=-1;
$('case').onchange=reset;$('variant').onchange=reset;
$('budget').oninput=()=>act('edit',$('budget').value===''?null:$('budget').valueAsNumber);
$('budget').addEventListener('focus',()=>{operation(model,'observe','budget-focus');paint();});
for(const id of ['preview','confirm','cancel']) $(id).onclick=()=>act(id);
for(const b of document.querySelectorAll('[data-fault]')) b.onclick=()=>act('fixture-rejection',b.dataset.fault);
$('download').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(view(model),null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='r3-'+model.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
reset();
