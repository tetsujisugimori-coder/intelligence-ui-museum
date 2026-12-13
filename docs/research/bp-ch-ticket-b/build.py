from pathlib import Path
import json, sys, hashlib, base64, re
folder=Path(__file__).resolve().parent
r4=folder.parent/'r4-phase3'
output=Path(sys.argv[1]); output.mkdir(exist_ok=True,parents=True)
head,tree=sys.argv[2:4]
build_time=sys.argv[4]
bundle_id=f'IUM-BPCH-DIFF-{head[:12]}'
def csp(html):
    s=re.search(r'<script>(.*?)</script>',html,re.S).group(1)
    c=base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
    return html.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'sha256-'+c+'\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">',1)
def write(name, html):
    (output/name).write_text(csp(html),encoding='utf-8')
raw=(folder/'viewer.template').read_text()
adapter=(folder/'loading-start.js').read_text()
samples=[(folder/x).read_text() for x in ('IUM-native-synthetic.json','Loading-native-synthetic.json')]
raw=raw.replace('@@EXAMPLES@@',json.dumps(samples,ensure_ascii=False).replace('<','\\u003c'))
raw=raw.replace('function decode(text)',adapter+'\nfunction decode(text)').replace("throw Error('未対応形式');}","const start=decodeLoadingStart(j);if(start)return start;throw Error('未対応形式');}")
raw=raw.replace('let imported=null;', 'let imported=null, importSeq=0;')
raw=raw.replace('固定ネイティブ生成器から作った同形式の合成完全票で確認。所有者の実機原票での互換性は未確認。','同梱は合成2票。Loading Museum CX〜DMの発行済み開始票も読み込めます。開始票には実機結果はなく、110行すべてNOT_TESTEDです。所有者の実施記録での互換性は未確認。')
raw=raw.replace("v.warning;d('rows')","v.warning+(v.packageSha256?' 外側ZIP SHA-256 '+v.packageSha256:'');d('rows')")
raw=raw.replace("'証拠参照 '+escData(r.evidence)].join","'証拠参照 '+escData(r.evidence),...(r.targetId?['対象 '+r.targetId+' / PR #'+r.pr,'対象ダイジェスト '+r.digest+' ('+r.digestScope+')','推奨順 '+escData(r.recommendedOrder)]:[])].join")
raw=raw.replace("d('file').onchange=async()=>{try", "d('file').onchange=async()=>{const seq=++importSeq;try")
raw=raw.replace("decode(txt);imported=", "if(seq!==importSeq)return;decode(txt);imported=")
raw=raw.replace("}catch(e){d('meta')", "}catch(e){if(seq!==importSeq)return;d('meta')")
raw=raw.replace('<h1>共通試験票ビューアー</h1>','<h1>共通試験票ビューアー B案</h1>')
meta=f'<p>研究固定: <code>{head}</code> / tree <code>{tree}</code>。生成ID <code>{bundle_id}</code>。生成日時 {build_time}。</p>'
raw=raw.replace('<section><label>元票',meta+'<section><label>元票')
write('IUM-共通試験票-B-発行済み開始票.html',raw)
index=(r4/'index.html').read_text()
section=re.search(r'<section id="history-compare".*?</section>',index,re.S).group(0)
model=(r4/'model.mjs').read_text().replace('export ','')
comparator='\n'.join((r4/'history-compare.mjs').read_text().splitlines()[1:]).replace('export ','')
css=(r4/'studio.css').read_text()
write('IUM-R4-履歴比較-固定モデル.html',f"""<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>IUM R4 正常・異常履歴比較</title><style>{css}
body{{padding:1rem;max-width:76rem;margin:auto;overflow-wrap:anywhere}}code{{overflow-wrap:anywhere}}
</style></head><body><main><h1>R4 履歴比較</h1>
<p>まず「重複」を選び、「最初の差分へ」を押してください。履歴が違っても最終状態が一致する例です。ここは固定R4モデルの合成展示。実ブラウザーの観測原票、実機・製品保存の試験ではありません。</p>
{meta}{section}</main><script>
{model}
{comparator}
mountHistoryCompare(document.getElementById('history-compare'));
</script></body></html>""")

# Isolate the lexical scope of each pinned ES module for an offline single file.
# The original R5/R3 protocol functions remain unchanged.
import subprocess
r5head='74607b4951831a81add338dada8282a53546f3c7'
assert subprocess.check_output(['git','rev-parse',r5head+'^{tree}'],text=True).strip()=='83473f089fc18d5bd4be9ac6b8279c4b5d695ecb'
def r5blob(name):
    return subprocess.check_output(['git','show',r5head+':docs/research/'+name],text=True)
def scope(src,id,deps=''):
    public=re.findall(r'^export (?:const|function) (\w+)',src,re.M)
    src=re.sub(r'^import [^\n]*\n','',src,flags=re.M).replace('export ','')
    return f'const {id}=(()=>{{\n{deps}\n{src}\nreturn {{{",".join(public)}}};\n}})();\n'
mod=scope(r5blob('r2d/rules.mjs'),'r2d')+scope(r5blob('r2e/protocol.mjs'),'r2e')
mod+=scope(r5blob('r3/lab.mjs'),'r3','const {evaluate,version,reasons}=r2d; const {openSession,edit,prepare,cancel,confirm,validateEvent}=r2e;')
mod+=scope(r5blob('r5/lab.mjs'),'r5','const {start,operation,view}=r3;')
mod+=scope((folder/'r5-observer.mjs').read_text(),'bridge')
room=r5blob('r5/room.mjs')
hook="""
const observerRoot=el('r5-native-observer');
const notifyObserver=bridge.createR5Observer(observerRoot);
function showNativeObservation(){
  observerRoot.hidden=el('scenario').value!=='compare';
  if(observerRoot.hidden)return;
  const box=el('comparison');
  notifyObserver(inspect(model),compare(el('format').value,'compare'),{cardCount:box.querySelectorAll('.card').length,selectCount:box.querySelectorAll('select').length});
}
"""
room=room.replace('let model=startConversation();','let model=startConversation();'+hook)
room=room.replace('box.append(note)}','box.append(note);showNativeObservation()}')
room=room.replace('JSON.stringify(v.log,null,2)}','JSON.stringify(v.log,null,2);showNativeObservation()}')
assert room.count('showNativeObservation()')==3
mod+=scope(room,'room','const {compare,startConversation,apply,inspect,faultResults}=r5;')
html=r5blob('r5/index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+r5blob('r5/style.css')+'\npre,code{overflow-wrap:anywhere;white-space:pre-wrap} select,input{max-width:100%;box-sizing:border-box}</style>')
html=html.replace('R4 への接続も未実装です。','R4方式の観測パネルは読み取り専用です。R4本体の編集・保存には接続しません。')
html=html.replace('</main>',meta+(folder/'r5-observer-section.html').read_text()+'</main>')
html=html.replace('<script type="module" src="room.mjs"></script>','<script>\n'+mod+'\n</script>')
write('IUM-R5-旅行予算-R4方式の観測.html',html)
