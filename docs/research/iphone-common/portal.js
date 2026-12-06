const byId = id => document.getElementById(id);
const tests = [
  ['IP-01','タップ・画面端スクロール・縦横切替'],
  ['IP-02','文字サイズと拡大率の変更・通常表示へ復帰'],
  ['IP-03','VoiceOverの読み上げと操作'],
  ['IP-04','共起行列と根拠欄','../r2c/'],
  ['IP-05','選択理由・模擬イベント・再評価','../r2d/'],
  ['IP-06','0円・通知なし・空メモ・取消・再送','../r2e/'],
  ['IP-07','回線切断・再接続・配信版の識別'],
];
const secure = globalThis.isSecureContext && Boolean(globalThis.crypto?.subtle);
byId('secure').textContent = secure ? '安全なコンテキストとWeb Cryptoを確認。' : 'IP-04は環境BLOCKED。信頼済みのLAN HTTPSで再確認してください。';
const states = ['NOT_TESTED','PASS','FAIL','BLOCKED'];
const entries = tests.map(([id,label,url])=>{
  const group=document.createElement('fieldset');
  const legend=document.createElement('legend');
  legend.textContent=id+' '+label;
  group.append(legend);
  if(url) {
    const link=document.createElement('a');
    link.href=url;
    link.textContent=label+'を開く';
    group.append(link);
  }
  const outcome=document.createElement('select');
  outcome.setAttribute('aria-label',id+' 判定');
  for(const value of states) outcome.add(new Option(value,value));
  if(id==='IP-04' && !secure) {
    outcome.value='BLOCKED';
    outcome.disabled=true;
  }
  const observations=document.createElement('textarea');
  observations.setAttribute('aria-label',id+' 観測・再現条件・証拠名');
  observations.maxLength=1200;
  const resultLabel=document.createElement('label');
  resultLabel.append('判定 ',outcome);
  const notesLabel=document.createElement('label');
  notesLabel.append('観測・再現条件・証拠名 ',observations);
  group.append(resultLabel,notesLabel);
  byId('checks').append(group);
  return {id,outcome,observations};
});
let build;
try {
  const response=await fetch('./build.json',{cache:'no-store'});
  if(!response.ok) throw Error('build');
  const candidate=await response.json();
  if(![candidate.head,candidate.tree].every(x=>typeof x==='string' && /^[a-f0-9]{40}$/.test(x))) throw Error('build');
  build=candidate;
  byId('version').textContent='配信版 '+build.head+' ／ tree '+build.tree;
  byId('download').disabled=false;
} catch {
  byId('version').textContent='固定版の配信情報を確認できません。専用の配信準備コマンドで作成したフォルダを開いてください。';
}
byId('sheet').addEventListener('submit',event=>{
  event.preventDefault();
  if(!build) return;
  const data={
    schemaVersion:1,build,recordedAt:new Date().toISOString(),secure,
    device:byId('device').value,settings:byId('settings').value,
    tests:entries.map(({id,outcome,observations})=>({id,result:outcome.value,observations:observations.value})),
  };
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='iphone-trial-'+build.head.slice(0,8)+'.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  byId('status').textContent='試験票のダウンロードを開始しました。';
});
