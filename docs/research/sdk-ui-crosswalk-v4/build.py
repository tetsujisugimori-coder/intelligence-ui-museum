from pathlib import Path
import json, html, csv
P=Path(__file__).resolve().parent
def get(n): return (P/n).read_text()
def put(n,v): (P/n).write_text(v)
def h(x): return html.escape(str(x))
style='*,*::before,*::after{box-sizing:border-box}button,select,input,output,label{min-inline-size:0;max-inline-size:100%;overflow-wrap:anywhere}main,section,header,h1,h2{min-inline-size:0;overflow-wrap:anywhere}input[type=text],input:not([type]){width:min(100%,22ch)}select{width:auto}body{font:1rem/1.6 system-ui;color:#172536;background:#edf3f6;margin:0}main,header{max-width:68rem;margin:auto;padding:1rem}header{background:#10273a;color:white}section{background:white;padding:1rem;margin:1rem 0;border-radius:.75rem}a{color:#075d77}header a{color:#9af2de}button,select,input{font:inherit;max-width:100%;margin:.25rem;min-height:2.4rem}button{cursor:pointer}button:focus-visible,a:focus-visible,select:focus-visible{outline:3px solid #ce4919}pre,code{white-space:pre-wrap;overflow-wrap:anywhere}iframe{width:100%;box-sizing:border-box;border:1px solid #789}label{display:inline-block}table{display:block;overflow:auto;border-collapse:collapse}th,td{border:1px solid #bcc;padding:.4rem}a,summary{overflow-wrap:anywhere}strong{color:#185865}header strong{color:white}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}'
def page(title,body,src=''):
 return '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+h(title)+'</title><style>'+style+'</style><header><a href="#main">本文へ</a><h1>'+h(title)+'</h1><p>研究専用・隔離試作 | 正式受入ではありません</p></header><main id="main">'+body+'</main>'+('<script>'+src.replace('</script','<\\/script')+'</script>' if src else '')+'</html>'
levels=[
 ('L1 UI表示','画面の部品と版を特定','表示なし → 未成立'),
 ('L2 操作受付','操作ログと変更前後','非操作図形 → 受付なし'),
 ('L3 AIへの伝達','AI側で確定IDを含む受信を確認','表示名のみ → ID伝達の証拠なし'),
 ('L4 AIによる解釈','確定ID・版と返答を照合','推測で埋める → 失敗'),
 ('L5 結果への反映','データ各項目・順序・IDを照合','合計だけ一致 → 未検証'),
 ('L6 結果の検証','独立した基準と観測を照合','表示／リンク起動だけ → 到達UNKNOWN')]
intro='<section><h2>6段階は独立した研究仮説</h2><dl>'+''.join('<dt><b>'+a+'</b></dt><dd>'+b+'。'+c+'。原票がなければUNKNOWN。</dd>' for a,b,c in levels)+'</dl><p>Execution Trust LabのIIE・既存レベルは変更しない。</p></section>'
status='<section><h2>観測と試作の区別</h2><p>表示名だけの既報の実対話は、AIが確定IDを推測せず生成を保留した範囲で限定PASS（所有者提供）。SDK直結・内部状態・今回の正常ID反復は未確認。V4の円グラフ値はすべて合成試験条件です。</p><p>公式SDK直接連携、公式CI、正式保全、正式受入はHOLD。物理iPhone、Windows Edge、VoiceOverは未試験。試作のデータは送信しません。</p></section>'
static=status+intro+'<section><h2>同じ表示名、異なる値</h2><ul><li>A: 40, 35, 25</li><li>B: 20, 30, 50</li><li>C: 60, 25, 15</li></ul><p>合計が100でもID・順序・各値が違えば別結果です。選択しただけでは送信しません。</p><p><a href="IUM-V4.html">操作版</a>をSafari等で開くか、Windowsでは別フォルダーに展開してSTART-CHECK.cmd。<a href="IUM-Component-Crosswalk-V4-Static.html">図鑑静的版</a></p></section>'
put('IUM-V4-Static.html',page('Intelligent UI Museum 第4次・静的閲覧',static))
body=status+'''<nav><a href="#select">選択・比較</a> ｜ <a href="#dynamic">動的UI</a> ｜ <a href="#approval">一括承認</a> ｜ <a href="#timeline">状態履歴</a> ｜ <a href="IUM-Diagnostics-V4.html">HTML診断</a> ｜ <a href="IUM-Component-Crosswalk-V4.html">操作図鑑</a></nav>
<section id="select"><h2>No.002 合成・同名確定ID</h2><p>同一課題「選んだデータセットの円グラフ値を確認」。補助の試験記号は選択肢の横に表示し、送信ラベルはすべて同じ。</p>
<label for="pick">試験選択</label><select id="pick" size="3"></select><div id="legend"></div>
<button id="reorder">候補を逆順</button><button id="commit">選択を確定</button><button id="cancel">取消</button><button id="turn">別ターン</button>
<label for="mode">方式</label><select id="mode"><option value="manual">AIなし</option><option value="rules">固定ルール</option><option value="mock">模擬AI</option><option value="real">実AI（未接続）</option></select>
<label for="case">故障対照</label><select id="case"><option value="ok">通常</option><option value="label">表示名だけ</option><option value="name">IDとラベル矛盾</option><option value="invalid">存在しないID</option><option value="old">旧版</option><option value="other">別セッション</option><option value="gap">欠落・順序逆転</option><option value="broken">破損JSON</option><option value="late">遅着</option><option value="mismatch">応答とUIの不一致</option></select><button id="send">合成送信</button><pre id="result" role="status"></pre></section>
<section id="textlink"><h2>TextLink：同一文書内の故障対照</h2><p>この合成検査は公式SDK・外部ブラウザー・実AIとは接続しません。</p><label>対照 <select id="link-case"><option value="good">目的の内容</option><option value="missing">目的の内容なし</option><option value="redirect">別内容に変更</option><option value="failure">通信断（合成）</option></select></label><button id="launch-link">模擬リンクを開く</button><iframe id="link-frame" title="リンク到達の隔離標本" sandbox="allow-same-origin"></iframe><pre id="link-state" role="status">提示済み。その他はUNKNOWN。</pre></section><section id="dynamic"><h2>動的UI比較</h2><label>場面<select id="scenario"><option value="single">単一選択</option><option value="multi">複数選択</option><option value="few">二択・三択</option><option value="number">数値調整</option><option value="date">日付・期間</option><option value="compare">比較</option><option value="order">並べ替え</option><option value="text">自由記述</option><option value="graph">グラフ</option><option value="compound">複合操作</option><option value="none">説明のみ</option></select></label><label>提示方式<select id="pattern"><option value="text">文章のみ</option><option value="fixed">固定UI</option><option value="generated">生成UI（固定規則）</option><option value="adaptive">適応型UI（固定規則）</option></select></label><div id="generated"></div></section>
<section id="approval"><h2>架空の一括承認</h2><p>押下しても外部に送信せず、GitHubや実案件を変更しません。</p><button id="all">全選択</button><button id="none">全解除</button><div id="rows"></div><label>追加指示（送信しない）<input id="extra" maxlength="100"></label><output id="count"></output><button id="snapshot">確認票</button><button id="approve">合成確定</button><button id="void">取消</button><pre id="ticket" role="status"></pre></section>
<section id="timeline"><h2>履歴と最終状態</h2><p>再読み込みで破棄。保存・AI送信は行いません。最初の拒否を時系列から特定できます。</p><pre id="log"></pre></section>'''+intro
put('IUM-V4.html',page('Intelligent UI Museum 第4次',body,get('core.cjs')+get('ui.js')))
diag='''<section><h2>共通HTML診断：個別観測</h2><p id="static">静的HTML: この文が読めれば観測済み</p><p style="border:4px solid teal">CSS: この行に太い枠があれば観測済み</p><p id="js">JavaScript: UNKNOWN</p><button id="event">イベント・状態・描画を試す</button><p id="eventres">イベント/状態/描画: UNKNOWN</p><button id="storage">隔離保存の往復を試す</button><p id="storeres">保存: UNKNOWN</p><a id="link" href="#destination">このHTMLの目的箇所へ</a><p id="linkres">リンク起動/対象表示: UNKNOWN</p></section><section id="destination"><h2>目的コンテンツ</h2><p>マーカー IUM4-DIAG に到達</p></section>'''
diagjs="""const q=id=>document.getElementById(id);q('js').textContent='JavaScript: observed';let s=0;q('event').onclick=()=>{s++;q('eventres').textContent='イベント: accepted / 状態: '+s+' / 描画は目視確認';};q('storage').onclick=()=>{const k='ium-diag-'+Math.random();try{localStorage.setItem(k,'probe');q('storeres').textContent=localStorage.getItem(k)==='probe'?'読み戻し一致（永続性未検証）':'読み戻しFAIL';localStorage.removeItem(k);}catch{q('storeres').textContent='保存: HOLD（環境による）';}};q('link').onclick=()=>{q('linkres').textContent='リンク操作を受付。遷移と目的表示は別。';};addEventListener('hashchange',()=>{if(location.hash==='#destination')q('linkres').textContent='目的URL (同一文書のアンカー) を観測。目的表示はマーカーを目視。';});"""
put('IUM-Diagnostics-V4.html',page('HTMLプレビュー共通診断',diag,diagjs))
if (P/'catalog-v2-source.json').is_file():
 d=json.loads(get('catalog-v2-source.json'))
 ks=('families','components','definitions','exhibits','relations')
 assert [len(d[k]) for k in ks]==[29,40,17,171,246]
 direct={'Alert','Badge','Button','Select','Switch','Tooltip'}
 pre='<section><p>固定台帳：29系統・40部品・17定義・171展示・246関連。@openai/apps-sdk-ui 0.2.2 と展示系列を区別。v10公式直接利用：'+', '.join(sorted(direct))+'。v11直接利用：0。比較候補は直接利用ではない。</p><p>収集系列：実観測 / 公式公開部品 / Museum独自。実観測はポータルの観察票に分離。公式実物描画・直結の証明なし。</p></section>'
 def rid(r): return str(r.get('id',r.get('family','')))
 def refs(r): return sorted(set(str(r[x]) for x in ('family','component','definition') if r.get(x)) | set(r.get('exhibits',[])) | set(r.get('definitions',[])))
 def item(r,k):
  names=list(dict.fromkeys(n for e in d['relations'] if rid(r) in refs(e) for n in refs(e) if n!=rid(r)))
  raw=r.get('source',''); link='<a href="'+h(raw)+'">固定資料</a>' if raw.startswith('https://') else ''
  return '<article data-search><details><summary>'+h(rid(r)+' '+str(r.get('name','')) )+'</summary><p>'+link+' '+h(r.get('operation',r.get('description',r.get('status',''))))+'</p><p>関連ID: '+h(', '.join(names or refs(r)))+'</p></details></article>'
 catalog=pre+''.join('<section><h2>'+k+' ('+str(len(d[k]))+')</h2>'+''.join(item(r,k) for r in d[k])+'</section>' for k in ks)
 put('IUM-Component-Crosswalk-V4-Static.html',page('公式SDK比較図鑑 V4・静的',catalog))
 put('IUM-Component-Crosswalk-V4.html',page('公式SDK比較図鑑 V4・検索','<label>正式名称・ID・関連ID <input id="find"></label><output id="matches"></output>'+catalog,"const f=document.querySelector('#find');f.oninput=()=>{let n=0;for(const a of document.querySelectorAll('[data-search]')){a.hidden=!a.textContent.toLowerCase().includes(f.value.trim().toLowerCase());n+=!a.hidden;}document.querySelector('#matches').textContent=n+'件';}"))
 with (P/'catalog-index.csv').open('w',newline='') as out:
  w=csv.writer(out);w.writerow(['type','id','name','source','links']);w.writerows((k,rid(r),r.get('name',''),r.get('source',''),';'.join(refs(r))) for k in ks for r in d[k])
