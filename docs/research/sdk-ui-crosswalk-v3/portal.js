(()=>{
 const I=InteractionLab,$=n=>document.getElementById(n), L=I.ledger();
 const NS='http://www.w3.org/2000/svg';let snapshot=null,history=[],receiptable=null,logs=[],linkGeneration=0,candidate=null,operatorActions=0;
 const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(5)),x=>x.toString(16).padStart(2,'0')).join('');
 const tx=(k,s)=>{$(k).textContent=s};
 function render(){
  const {state:s,draft}=L.context(),v=I.valueOf(s),svg=$('chart');
  $('pick').value=draft;$('year').value=s.year;$('threshold').value=s.threshold;
  $('control').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===draft)));
  tx('vals',s.year+'年｜'+I.labels[s.selected]+'｜A: '+v[0]+'、B: '+v[1]+'、C: '+v[2]+'（合成）');
  svg.replaceChildren();
  const add=(tag,attrs)=>{const e=document.createElementNS(NS,tag);for(const [k,val] of Object.entries(attrs))e.setAttribute(k,val);svg.append(e);return e};
  const colors=['#8de7ba','#eabd70','#83c0f6'], scale=Math.max(...v,1);let sum=v.reduce((a,b)=>a+b,0);
  if(s.selected==='a')v.forEach((n,i)=>add('rect',{x:45+i*120,y:140-100*n/scale,width:75,height:100*n/scale,fill:colors[i]}));
  if(s.selected==='b'){add('polyline',{points:v.map((n,i)=>(65+i*140)+','+(148-105*n/scale)).join(' '),fill:'none',stroke:colors[0],'stroke-width':'4'});v.forEach((n,i)=>add('circle',{cx:65+i*140,cy:148-105*n/scale,r:6,fill:colors[i]}))}
  if(s.selected==='c'&&sum){let a=-Math.PI/2;v.forEach((n,i)=>{if(!n)return;if(n===sum){add('circle',{cx:210,cy:87,r:73,fill:colors[i]});return}const b=a+n/sum*Math.PI*2;add('path',{d:'M210 87 L'+(210+73*Math.cos(a))+' '+(87+73*Math.sin(a))+' A73 73 0 '+(n/sum>.5?1:0)+' 1 '+(210+73*Math.cos(b))+' '+(87+73*Math.sin(b))+' Z',fill:colors[i]});a=b})}
  if(s.selected==='c'&&!sum)add('text',{x:12,y:75,fill:'white'}).textContent='全値が0のため比率なし';
  s.panels.length?$('panels').replaceChildren(...s.panels.map(p=>{const d=document.createElement('p');if(p==='prior'){const o=I.valueOf({...s,year:s.year===2025?2026:2025});d.textContent='追加パネル：他年度との差 '+v.map((n,i)=>n-o[i]).join(' / ')}else{d.textContent='追加パネル：補正 '+s.threshold+' の合計 '+v.reduce((a,b)=>a+b,0)}return d})): $('panels').replaceChildren();
  tx('history',history.length?'比較履歴：'+history.map(x=>x.year+'年／'+I.labels[x.selected]+'／補正'+x.threshold).join(' → '):'比較履歴なし');
 }
 function invalidateReceipt(message){receiptable=null;$('selection-receipt').value='';if(message)tx('select-result',message)}
 function choose(id){operatorActions++;L.choose(id);invalidateReceipt();tx('select-result','下書き：'+I.labels[id]+'（未送信）');render()}
 $('pick').onchange=e=>choose(e.target.value);
 $('control').onclick=e=>{if(e.target.dataset.id)choose(e.target.dataset.id)};
 function receipt(e,got){
  const nonce=rand(),localId='opt-'+rand(),alternative='opt-'+rand();receiptable={
   transport:'manual-owner-handoff-only',nonce,pair:[{displayName:e.label,id:localId},{displayName:e.label,id:alternative}],
   selectionId:localId,displayName:e.label,museumId:e.selectionId,localEvent:e.eventId,before:e.before,after:got.evidence.state
  };
 }
 $('confirm').onclick=()=>{
  operatorActions++;invalidateReceipt();const e=L.make();const q=L.submit(e);if(q.status!=='VERIFIED_LOCAL_REQUEST'){tx('select-result',q.error);return}
  const got=L.execute(e.eventId);if(got.status!=='LOCAL'){tx('select-result','未確認');return}
  tx('select-result','ローカル確認：'+e.selectionId+' / '+e.label+' ｜ 前 '+e.before.selected+' → 後 '+got.evidence.state.selected+' ｜ 実AI未送信');
  receipt(e,got);render();
 };
 $('present-only').onclick=()=>{invalidateReceipt();tx('select-result','提示のみ：操作結果の送信もAIの受信もありません。')};
 $('receipt').onclick=()=>{if(receiptable){$('selection-receipt').value=JSON.stringify(receiptable,null,2);return}tx('select-result','新しい選択を確定してから選択票を取得してください。')};
 function linkStep(steps){$('link-ledger').replaceChildren(...steps.map(x=>{const li=document.createElement('li');li.textContent=x;return li}))}
 $('test-link').onclick=e=>{
  e.preventDefault();operatorActions++;const gen=++linkGeneration,m=$('link-mode').value,f=$('synthetic-destination'),def=I.scenario[m],marker=rand();
  const s=['提示','押下','要求'];f.onload=null;f.hidden=true;linkStep(s);
  const finish=(status)=>{tx('link-state',status+'｜AIへの伝達と解釈は未実施');linkStep(s);logs.push({operation:'link',mode:m,steps:[...s],result:status,transport:'local-synthetic',ai:'NOT_SENT',expectedMarkerPresent:def.marker===true})};
  if(m==='cancelled'){finish('取消：開始なし');return}if(m==='unknown'){finish('UNKNOWN：遷移開始・到達を観測できない');return}
  s.push('処理開始（隔離）');linkStep(s);
  if(m==='offline'){finish('合成通信失敗：目的未到達');return}
  if(def.via)s.push('合成リダイレクト：別名 → 目的地');
  f.onload=()=>{
   if(gen!==linkGeneration)return;
   const node=f.contentDocument?.querySelector('main[data-receipt]');
   if(node?.dataset.receipt!==marker)return;
   s.push('遷移先のDOMを確認');
   const arrived=node?.querySelector('[data-destination]')?.dataset.destination==='catalog-target';
   if(arrived)s.push('目的コンテンツのマーカー照合');
   finish(arrived?'目的到達をDOMで確認済み（合成）':'ページ表示、目的コンテンツなし');
  };
  f.hidden=false;tx('link-state','隔離フレームの確認待ち');
  f.srcdoc='<!doctype html><html lang="ja"><meta charset="utf-8"><main data-receipt="'+marker+'">'+(m==='missing'?'<p>ページは開いたが目的はない</p>':'<p data-destination="catalog-target">比較標本に到達（合成）</p>')+'</main></html>';
  setTimeout(()=>{if(gen===linkGeneration&&!s.includes('遷移先のDOMを確認'))finish('UNKNOWN：確認時間を超過')},1600);
 };
 $('year').onchange=e=>{operatorActions++;L.editYear(Number(e.target.value));invalidateReceipt('状態変更：以前の選択票は失効しました。');render()};
 $('threshold').onchange=e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=-30&&n<=50){operatorActions++;L.editThreshold(n);invalidateReceipt('状態変更：以前の選択票は失効しました。');render()}else{render();tx('analysis-result','範囲外の値を拒否。状態を維持。')}};
 $('run').onclick=()=>{
  operatorActions++;const mode=$('mode').value,e=L.make(),start=performance.now();const accepted=L.submit(e),res=accepted.status==='VERIFIED_LOCAL_REQUEST'?L.execute(e.eventId,mode,$('prompt').value):accepted;
  tx('analysis-result',res.status+'｜操作 '+operatorActions+'回（このページ）｜測定 '+(performance.now()-start).toFixed(2)+' ms｜実AI呼出 0・API費用なし');
  if(res.status==='MOCK'||res.status==='LOCAL'){invalidateReceipt('処理後の状態変更：以前の選択票は失効しました。');history.push(L.context().state);history=history.slice(-8)} render();
 };
 $('save-snapshot').onclick=()=>{snapshot=L.context().state;tx('analysis-result','比較点をこのセッション内に記録')};
 $('restore-snapshot').onclick=()=>{if(!snapshot){tx('analysis-result','比較点なし');return}L.restore(snapshot);invalidateReceipt('状態復元：以前の選択票は失効しました。');tx('analysis-result','記録した状態を復元。旧要求は無効');render()};
 const items=['分類を変更','解説を追記','候補を比較'];
 const states=['保留','承認','否認','条件付き','修正'];
 for(const [i,name] of items.entries()){
  const f=document.createElement('fieldset'), lg=document.createElement('legend'), sl=document.createElement('select'), input=document.createElement('input');
  lg.textContent=name;sl.setAttribute('aria-label',name+'の判断');input.setAttribute('aria-label',name+'の条件または修正文');input.maxLength=200;for(const v of states)sl.add(new Option(v));f.append(lg,sl,input);f.addEventListener('input',()=>invalidate());f.addEventListener('change',()=>invalidate());$('approval-items').append(f)
 }
 function readBulk(){return [...$('approval-items').querySelectorAll('fieldset')].map((f,i)=>({item:items[i],judgment:f.querySelector('select').value,note:f.querySelector('input').value.trim()}))}
 function invalidate(){candidate=null;$('bulk-submit').disabled=true;tx('bulk-state','確認票は未確定。変更後は再確認してください。')}
 for(const [id,v] of [['bulk-on','承認'],['bulk-off','保留']])$(id).onclick=()=>{$('approval-items').querySelectorAll('select').forEach(s=>s.value=v);invalidate()};
 $('bulk-check').onclick=()=>{const next=readBulk();if(next.some(x=>['修正','条件付き'].includes(x.judgment)&&!x.note)){invalidate();tx('bulk-state','条件や修正内容の入力が必要です');return}candidate=JSON.stringify(next);tx('bulk-record',JSON.stringify(next,null,2));$('bulk-submit').disabled=false;tx('bulk-state','下書きを確認できます。外部送信なし。')};
 $('bulk-submit').onclick=()=>{if(!candidate||candidate!==JSON.stringify(readBulk())){invalidate();return}candidate=null;$('bulk-submit').disabled=true;tx('bulk-state','合成記録を確定。実操作なし。')};
 $('inject').onclick=()=>{
  const kind=$('fault-kind').value,d=I.ledger(),e=d.make();let out;
  if(kind==='duplicate'){d.submit(e);out=d.submit(e)}
  else if(kind==='reverse'){d.submit(d.make());out=d.submit(e)}
  else if(kind==='stale'){d.revise();out=d.submit(e)}
  else if(kind==='label')out=d.submit({...e,label:'違う表示名'});
  else if(kind==='invalid')out=d.submit({...e,after:{...e.after,threshold:999}});
  else if(kind==='wrong')out=d.submit({...e,sessionId:'different-room'});
  else if(kind==='state')out=d.restore({year:2026,selected:'missing'});
  else if(kind==='cancel'){d.submit(e);d.cancel(e.eventId);out=d.execute(e.eventId)}
  else if(kind==='ai'){d.submit(e);out=d.execute(e.eventId,'mock','prior',true)}
  else if(kind==='network')out={status:'FAILED',error:'SYNTHETIC_TRANSPORT_DISCONNECTED'};
  else out={status:'UNKNOWN',error:'NO_RESULT_RECEIVED'};
  logs.push({fault:kind,result:out,original:d.trace()});tx('fault-result',out.status+'｜'+(out.error??'–')+'｜本番データ・AIなし');
 };
 $('export').onclick=()=>{$('debug').value=JSON.stringify({classification:'synthetic-local',liveBridge:false,physicalDevice:'NOT_TESTED',rows:L.trace(),checks:logs.slice(-40)},null,2)};
 tx('environment','この画面はJavaScript初期化済み。実機名称・実AIの到達・永続保全はこの観測器から判定しません。');
 tx('boot','操作可能：オフラインの合成試験。実AIと外部送信なし。');render();
})();
