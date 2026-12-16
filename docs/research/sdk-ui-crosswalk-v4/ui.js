const q=id=>document.getElementById(id),c=IUM4;let s=c.initial(),selected=null,active=null,order=['a','b','c'],log=[],serial=1,cancelled=null;
function record(text){log.push(text);q('log').textContent=log.join('\n')+'\n最終状態 '+JSON.stringify(s);q('result').textContent=text;}
function options(){q('pick').replaceChildren(...order.map(id=>new Option('円グラフ',''+id)));q('pick').value=selected??'';q('legend').textContent='上から試験ID '+order.join(' / ');}
options();q('pick').onchange=()=>{selected=q('pick').value||null;active=null;record('選択中・未確定');};
q('reorder').onclick=()=>{order.reverse();options();record('行の入替：選択IDは不変');};
q('commit').onclick=()=>{if(!selected)return record('未回答');active=c.mk(selected,{revision:s.revision,turnId:s.turnId,eventId:'event-'+serial++,sequence:s.sequence+1});record('確定ID '+selected+'（未送信）');};
q('cancel').onclick=()=>{cancelled=active;active=null;selected=null;q('pick').value='';s={...s,cancelled:true};record('取消済み');};
q('turn').onclick=()=>{s={...c.initial(),turnId:'turn-'+serial++,revision:s.revision+1};active=null;selected=null;options();record('旧確定票を破棄し別ターンを開始');};
q('send').onclick=()=>{const type=q('case').value, mode=q('mode').value;if(mode==='real')return record('HOLD：実AI未接続／送信なし');let e=active;
if(type==='broken'){try{JSON.parse('{bad');}catch{return record('拒否：JSON破損');}}
if(type==='late')e=cancelled;
if(!e)return record('拒否：未確定または取消済み');
const patches={label:{selectedId:null},name:{displayLabel:'棒グラフ'},invalid:{selectedId:'z'},old:{revision:0},other:{sessionId:'別'},gap:{sequence:e.sequence+2}};
const r=c.accept(s,{...e,...(patches[type]||{})});
if(!r.ok)return record('拒否：'+r.reason);
s=r.state;
const m=c.compare(mode,s.selectedId);if(type==='mismatch')return record('操作は受付・結果検証FAIL：応答IDが違う');
return record(m.status+'｜確定ID '+s.selectedId+'｜値 '+m.values.join('・')+'｜'+m.reason);};
const tags={single:'radio',multi:'checkbox',few:'radio',number:'range',date:'date',compare:'checkbox',order:'number',text:'text',graph:'radio',compound:'checkbox'};
function generated(){const mode=q('pattern').value,kind=q('scenario').value,out=q('generated');out.replaceChildren();const p=document.createElement('p');p.textContent='選択理由: '+kind+' ｜ '+mode+'。AI未接続。';out.append(p);
if(mode==='text'||kind==='none'){const x=document.createElement('p');x.textContent='文章だけで伝える。装飾には操作を示す外観を使わない。';out.append(x);return;}
const types=mode==='fixed'?['text']:kind==='compound'?['checkbox','date','number']:kind==='date'?['date','date']:['single','multi','few','compare','order','graph'].includes(kind)?[tags[kind],tags[kind],tags[kind]]:[tags[kind]];types.forEach((type,i)=>{const l=document.createElement('label'),el=document.createElement('input');el.type=type;el.name='compare-control';l.append('入力 '+(i+1),el);out.append(l);});if(mode==='adaptive'){const p2=document.createElement('p');p2.textContent='適応型：入力後に状態を文章でも表示。';out.append(p2);out.oninput=e=>{p2.textContent='入力状態：'+(e.target.type==='checkbox'||e.target.type==='radio'?e.target.checked:e.target.value);};}else out.oninput=null;}
q('scenario').onchange=q('pattern').onchange=generated;generated();
let ticket=null;
for(const id of ['research','preview','reading']){const row=document.createElement('div');const box=document.createElement('input');box.type='checkbox';box.id='approval-'+id;box.dataset.id=id;const lab=document.createElement('label');lab.htmlFor=box.id;lab.textContent=id;const st=document.createElement('select');st.setAttribute('aria-label',id+' の判定');['approve','conditional','hold','reject'].forEach(v=>st.add(new Option({approve:'承認',conditional:'条件付き',hold:'保留',reject:'却下'}[v],v)));const cond=document.createElement('input');cond.placeholder='条件（任意）';cond.maxLength=100;cond.setAttribute('aria-label',id+' の条件');row.append(box,lab,st,cond);q('rows').append(row);}
const allBoxes=()=>[...q('rows').querySelectorAll('[data-id]')];
function invalidate(){ticket=null;q('ticket').textContent='未確定。変更前の確認票は無効。';q('count').textContent=allBoxes().filter(x=>x.checked).length+'項目選択';}
q('rows').oninput=q('extra').oninput=invalidate;
q('all').onclick=()=>{allBoxes().forEach(x=>x.checked=true);invalidate();};
q('none').onclick=()=>{allBoxes().forEach(x=>x.checked=false);invalidate();};
q('void').onclick=()=>{invalidate();q('ticket').textContent='取消済み。';};
q('snapshot').onclick=()=>{const b=allBoxes(),rows=b.map(x=>({id:x.dataset.id,decision:x.parentElement.querySelector('select').value,condition:x.parentElement.querySelector('input[type=text],input:not([type])').value}));const ids=b.filter(x=>x.checked).map(x=>x.dataset.id);
if(!ids.length||rows.some(x=>ids.includes(x.id)&&x.decision==='conditional'&&!x.condition.trim())){invalidate();q('ticket').textContent='選択と条件の入力を確認してください。';return;}
ticket={decisions:c.approval(rows,ids),extra:q('extra').value};q('ticket').textContent='確認票（テキスト代替）\n'+JSON.stringify(ticket,null,2);};
q('approve').onclick=()=>{if(!ticket){q('ticket').textContent='拒否：未確定・取消・二重送信';return;}q('ticket').textContent='合成確定・外部送信なし\n'+JSON.stringify(ticket,null,2);ticket=null;};invalidate();

let linkGen=0;
q('launch-link').onclick=()=>{const frame=q('link-frame'),type=q('link-case').value,gen=++linkGen;
if(type==='failure'){frame.onload=null;frame.srcdoc='';q('link-state').textContent='操作受付PASS／起動要求PASS／合成通信FAIL／目的URLと内容UNKNOWN／AI確認NOT_TESTED';return;}
q('link-state').textContent='操作受付PASS／起動要求PASS／対象未確認';
frame.onload=()=>{if(gen!==linkGen)return;const doc=frame.contentDocument;if(doc?.body?.getAttribute('data-generation')!==String(gen))return;
const marker=doc.getElementById('local-target');
q('link-state').textContent='操作受付PASS／起動要求PASS／文書表示PASS／実URL遷移NOT_TESTED／目的内容'+(marker?'PASS':'FAIL')+'／情報取得'+(marker?'PASS（合成マーカー）':'UNKNOWN')+'／AI確認NOT_TESTED';};
frame.srcdoc='<body data-generation="'+gen+'">'+(type==='good'?'<p id="local-target">目的例 IUM4-LINK</p>':type==='redirect'?'<p>合成：別の内容へ</p>':'<p>目的内容なし</p>')+'</body>';};
