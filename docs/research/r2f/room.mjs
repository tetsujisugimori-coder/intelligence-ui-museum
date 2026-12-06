import {fixture,cases,formatIds,applicable,score,eligible,start,transition} from './experiment.mjs';
const $ = id=>document.getElementById(id);
const selected = () => [$('case').value,$('format').value];
const amount = value=>value === null ? '不明' : value.toLocaleString('ja-JP')+'円';
const caseLabels = {
  explain:['差額（数字のみ）','Cの費用'],
  threshold:['該当候補ID','Cの除外理由'],
  confirm:['確定済み上限（数字のみ）','送信件数（数字のみ）'],
};
const viewOrder=[];
let state;
let result;
for(const [id,item] of Object.entries(cases)) $('case').add(new Option(item.label,id));

function renderRecords() {
  const [key,format] = selected();
  const isInteractive = format === 'interactive';
  const included = applicable(key,format) && result.status !== 'NOT_TESTED';
  $('score').textContent = result.status + (result.facts.length ? '。'+result.facts.map((f,i)=>
    caseLabels[key][i]+' '+(f.match?'一致':'期待 '+f.expected+'／回答 '+f.observed)).join('、') : '');
  $('metrics').textContent = '達成率の分母 '+Number(included)+'／操作数 '+(isInteractive?state.operations:'対象外（NOT_APPLICABLE）');
  $('record').textContent=JSON.stringify({
    caseId:key,fixtureVersion:1,rubricVersion:1,format,viewOrder:[...viewOrder],formatOrder:formatIds,
    environment:{width:innerWidth,engine:navigator.userAgent,
      colorScheme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light',
      rootFontSize:getComputedStyle(document.documentElement).fontSize},
    taskDenominator:Number(included),operationDenominator:Number(isInteractive),
    operations:isInteractive?state.operations:null,expected:cases[key].expected,
    result,...(isInteractive?{committed:state.committed,preview:state.preview,sent:state.sent}:{}),
  },null,2);
}
function renderState() {
  $('confirm').disabled = state.preview === null;
  const limit = state.preview ?? state.committed;
  $('state').textContent = '確定 '+amount(state.committed)+'、プレビュー '+(state.preview === null?'なし':amount(state.preview))+
    '、該当 '+(eligible(limit).join('、')||'なし')+'、Cは費用不明。送信 '+state.sent+'件。';
  renderRecords();
}
function renderCase() {
  const [key,format] = selected();
  if(viewOrder.at(-1)!==format) viewOrder.push(format);
  state = start();
  result = score(key,format,['','']);
  $('question').textContent = cases[key].question + (key==='confirm' && format==='interactive'?' 0円を入力し、プレビューを開いてから取り消してください。':'');
  for (const [index,id] of ['first','second'].entries()) {
    $('label-'+id).firstChild.nodeValue = caseLabels[key][index]+' ';
    $(id).value='';
  }
  const list = document.createElement('ul');
  for (const row of fixture) {
    const item = document.createElement('li');
    item.dataset.id = row.id;
    item.textContent = row.id+' '+amount(row.amount);
    if (format === 'figure' && row.amount !== null) {
      const bar = document.createElement('meter');
      bar.min=0; bar.max=60000; bar.value=row.amount;
      bar.setAttribute('aria-label',row.id+' の費用 '+amount(row.amount)+'（0〜60,000円）');
      item.append(bar);
    }
    list.append(item);
  }
  $('facts').replaceChildren(list);
  $('interaction').hidden = format !== 'interactive';
  $('availability').textContent = format === 'interactive'?'': '上限を変更して試す操作は対象外です。上限を変更した結果の確認には対話型を選べます。';
  $('answer').hidden = !applicable(key,format);
  $('limit').value = state.draft;
  renderState();
}
for(const id of ['case','format']) $(id).addEventListener('change',renderCase);
$('limit').addEventListener('input',()=>{
  const input=$('limit');
  state=transition(state,'edit',input.validity.valid && input.value!==''?input.valueAsNumber:null);
  renderState();
});
for(const action of ['preview','cancel','confirm']) $(action).addEventListener('click',()=>{
  state=transition(state,action);
  if(action==='cancel') $('limit').value=state.draft;
  renderState();
});
$('answer').addEventListener('submit',event=>{
  event.preventDefault();
  const [key,format]=selected();
  result=score(key,format,key === 'confirm' && !state.cancelObserved ? ['',''] : [$('first').value,$('second').value]);
  renderRecords();
});
renderCase();
