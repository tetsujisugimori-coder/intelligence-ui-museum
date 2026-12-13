import html,json,re,shutil
from pathlib import Path
p=Path('out')
def j(f):return json.loads((p/f).read_text())
fam=j('Catalogue.json'); api=j('API.json'); museum=j('Museum-171.json'); meta=j('Metadata.json'); edges=j('Relations.json')
names={x['id']:x['name'] for x in museum}
E=html.escape
css="""*{box-sizing:border-box}html{color-scheme:light dark}body{margin:0;background:#f2f3ec;color:#192722;font:16px/1.6 system-ui,sans-serif}main{max-width:78rem;margin:auto;padding:clamp(1rem,3vw,2.7rem)}h1{font-size:clamp(2rem,5.5vw,3.6rem);line-height:1.15;margin:.3rem 0 .8rem}h2{line-height:1.25}p{margin:.45rem 0 .8rem}a{color:#005445;text-underline-offset:3px}header,.tiles,.extra,.preview{border:1px solid #b5c4b7;border-radius:15px;background:#fcfdf8;padding:clamp(.85rem,2.5vw,1.7rem);margin-bottom:1rem}header{border-top:6px solid #12594b}.eyebrow{font-size:.85rem;font-weight:800;letter-spacing:.12em;color:#275e54}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(13rem,100%),1fr));gap:.5rem;padding:0;list-style:none}.stats li{border:1px solid #b5c4b7;border-radius:.65rem;padding:.45rem .75rem}.stats b{font-size:1.37rem}section{scroll-margin-top:1rem}.index{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(20rem,100%),1fr));gap:.75rem}.card{background:#fcfdf8;padding:.8rem 1rem;border:1px solid #b5c4b7;border-radius:12px;overflow-wrap:anywhere}small{color:#36584e}code{overflow-wrap:anywhere}.mark{border-left:.3rem solid #0b6c55;padding-left:.5rem}.filters{display:flex;flex-wrap:wrap;align-items:end;gap:.6rem}.field{display:grid;font-size:.9rem;font-weight:600;flex:1 1 12rem;min-width:0}select,input,button{font:inherit;color:inherit;background:inherit;padding:.45rem .65rem;border:1px solid #728d7d;border-radius:7px;min-height:44px;max-width:100%}button{cursor:pointer}a:focus-visible,button:focus-visible,summary:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #087e63;outline-offset:3px}.panes{display:grid;grid-template-columns:1fr 1fr;gap:1rem}.pane{min-width:0}.pane iframe{width:100%;height:31rem;border:1px solid #8aa096;border-radius:8px}.export{display:inline-block;margin:.25rem 0}.icons{columns:3 10rem;overflow-wrap:anywhere}.icons li{break-inside:avoid}.readonly{border:1px solid #b5c4b7;padding:.65rem}.links a{display:inline-block;margin:.15rem .6rem .15rem 0}.cmp{margin:.5rem 0}.tags{display:flex;flex-wrap:wrap;gap:.4rem}.tags a{padding:.3rem}.minor{font-size:.9rem}.dynamic{display:none}.interactive .dynamic:not([hidden]){display:block}@media(max-width:52rem){.panes{grid-template-columns:1fr}.pane iframe{height:28rem}}@media(prefers-color-scheme:dark){body{background:#14241f;color:#eff6ef}header,.tiles,.extra,.preview,.card{background:#1d332a;border-color:#597366}a,small,.eyebrow{color:#a5efcb}button,select,input{background:#243b30}}"""
common='''<header><div class="eyebrow">INTELLIGENT UI MUSEUM / RESEARCH 01</div><h1>公式SDK比較図鑑</h1><p>OpenAI公開部品の実物と、Museumの独自実装を分けて確かめる。</p><ul class="stats"><li><b>29</b> 公開部品モジュール</li><li><b>40</b> アイコン以外のReact公開名（Provider 1を含む）</li><li><b>745</b> SVGアイコンの公開名</li><li><b>6 / 0</b> 既存SDK直接利用：v10の系統数 / v11の展示数</li></ul><p>固定：OpenAI npm 0.2.2。<a href="https://github.com/openai/apps-sdk-ui/releases/tag/v0.2.2">リリース</a>・<a href="https://openai.github.io/apps-sdk-ui/">公式Storybook</a>・<a href="https://developers.openai.com/plugins/concepts/ui-guidelines">設計ガイド</a>。</p></header>'''
intro='''<section class="extra"><h2>何を数えたか</h2><p>名前付き公開値842（部品・Provider 785、Hooks 18、その他39）。モジュールを無視すると841名です。Menuは部品と同名のアイコンが別の経路にあります。複合部品のドット記法27、型専用44、CSS 1は別枠です。</p><p>既存v11の171展示は独自実装です（うち15展示が公式仕様参考）。このうち対応付けた部品系統は25、リンクは69組。v10は別の隔離実験で6系統を直接インポートしています。名前やバンドル内の間接依存だけで直接使用とは数えません。</p><p>25系統の内訳：独自教材あり11、部分対応14。v11の専用展示を確認できなかった4系統は AppsSDKUIProvider・Badge・Image・TextLink（Badgeはv10に実物あり）。</p></section>'''
cards=[]
for x in fam:
 f=x['family']; ids=x['v11']
 show=', '.join(f'{i:03d} {names[i]}' for i in ids) or '専用展示未確認'
 story=next((s for s in x['storybook_entries'] if s.endswith('--docs')),None)
 urls=f'<a href="{E(x["source"])}">固定ソース</a>'
 if story:urls+=f'<a href="https://openai.github.io/apps-sdk-ui/?path=/docs/{E(story)}">Storybook</a>'
 if x['sdk_v10_url']:urls+=f'<a href="{E(x["sdk_v10_url"])}">v10の直接利用ソース</a>'
 urls+=f'<a href="{E(x["museum_url"])}">v11ソース</a>'
 name=', '.join(x['public_names']) if f!='Icon' else '下のSVGアイコン全745名'
 children=[z['to'] for z in edges if z['from']==f and '公開モジュール' not in z['type']]
 dmeta=f' data-family="{E(f)}" data-category="{E(x["category"])}" data-direct="{str(x["v10_direct"]).lower()}" data-state="{E(x["status"])}"'
 cards.append(f'<article class="card" id="family-{f}"{dmeta}><small>{E(x["category"])}</small><h3>{f} · {E(x["japanese"])}</h3><p>{E(x["description"])}</p><p class="mark"><b>{E(x["status"])}</b>／v10 直接利用：{"あり" if x["v10_direct"] else "なし（専用デモとして）"}</p><p>v11：{E(show)}</p><p>{E(x["note"])}</p><p><b>公開名：</b> {E(name)}</p><p class="minor"><code>{E(x["module"])}</code></p>'+ (f'<p>関連メンバー：{E("、".join(children))}</p>' if children else '')+f'<div class="links">{urls}</div><button type="button" class="cmp dynamic" data-compare="{f}">比較する</button></article>')
rows=''.join(cards)
icon=''.join('<li>'+E(a['name'])+'</li>' for a in api if a['kind']=='icon')
api_html=''.join(f'<li><code>{E(a["module"])}: {E(a["name"])}</code> <small>({a["kind"]})</small></li>' for a in api if a['kind'] not in ('icon', 'component'))
ell='''<section class="extra"><h2>3つの来歴は別管理</h2><p>A：ChatGPT、他社AI、一般アプリ、Web、OS等の選択的実観測。B：この版固定の公開SDK。C：Museumの独自教材・開発候補。同じ部品に複数の根拠を紐付け、候補登録と正式採用を分けます。</p><p>部品は操作を提示できますが、なぜその操作が選ばれ、結果が検証され、次の応答へ反映されたかは部品APIだけでは分かりません。公式SDKの実物と、ChatGPT本体の内部実装は別です。</p></section>'''
api_section=f'<section class="extra" id="api"><h2>アイコン・その他の公開API</h2><details><summary>SVGアイコン745名</summary><ul class="icons">{icon}</ul></details><details><summary>Hooks・補助API・型・複合メンバー</summary><ul>{api_html}</ul></details></section>'
cats=sorted({x['category'] for x in fam})
filters='''<section class="tiles dynamic" aria-label="絞り込み"><div class="filters"><label class="field">名前・日本語名・展示ID<input type="search" id="find" placeholder="例：日付、Popover、100"></label><label class="field">分類<select id="category"><option value="">すべて</option>'''+''.join(f'<option>{E(c)}</option>' for c in cats)+'''</select></label><label class="field">既存の対応状況<select id="status"><option value="">すべて</option><option value="direct">v10公式直接使用</option><option value="independent">v11独自教材あり（部分を含む）</option><option value="partial">v11部分対応</option><option value="gap">v11専用展示未確認</option></select></label></div><p id="count" role="status"></p><a class="export" download href="./Catalogue.json">JSON台帳を保存</a> ・ <a href="./静的一覧.html">操作不要の一覧</a></section><section class="preview dynamic" id="compare" hidden tabindex="-1"><h2 id="selected"></h2><p>合成入力のみ。AI通信・本番保存なし。各枠は必要なときだけ読み込みます。</p><p class="links"><button id="both" type="button">両方</button> <button id="only-sdk" type="button">公式だけ</button> <button id="only-museum" type="button">独自だけ</button></p><div class="panes"><div class="pane" id="sdk-pane"><h3>公式npm SDKの見本</h3><div id="sdk-here"></div></div><div class="pane" id="museum-pane"><h3>Museum既存 v11 の見本</h3><div id="museum-here"></div></div></div><button id="dismiss" type="button">比較を閉じる</button></section>'''
js="""'use strict'; const q=s=>document.querySelector(s);const cards=[...document.querySelectorAll('.card')];const data=JSON.parse(q('#catalog-data').textContent);const byId=new Map(data.map(x=>[x.family,x]));let trigger;
function apply(){let term=q('#find').value.trim().toLocaleLowerCase(), cat=q('#category').value, st=q('#status').value;let hits=0;for(const el of cards){const item=byId.get(el.dataset.family);const statuses={direct:item.v10_direct,independent:item.v11.length>0,partial:item.status.endsWith('部分対応'),gap:item.v11.length===0};const s=[item.family,item.japanese,item.description,...item.v11.flatMap(i=>[String(i),String(i).padStart(3,'0')]),...item.public_names].join(' ').toLocaleLowerCase();const keep=s.includes(term)&&(!cat||item.category===cat)&&(!st||statuses[st]);el.hidden=!keep;hits+=+keep;}q('#count').textContent=hits+' / '+cards.length+' 系統';}
for(const id of ['find','category','status'])q('#'+id).addEventListener(id==='find'?'input':'change',apply);
function loadLink(host, url, label){const a=document.createElement('a');a.href=url;a.textContent=label+'を別画面で開く';const b=document.createElement('button');b.type='button';b.textContent=label+'をここで表示';b.addEventListener('click',()=>{const frame=document.createElement('iframe');frame.title=label;frame.setAttribute('sandbox','allow-scripts');frame.src=url;host.replaceChildren(a,document.createElement('br'),frame);});host.replaceChildren(b,document.createElement('br'),a);}
function show(mode){q('#sdk-pane').hidden=mode==='museum';q('#museum-pane').hidden=mode==='sdk';}
for(const [k,v] of [['both','both'],['only-sdk','sdk'],['only-museum','museum']])q('#'+k).onclick=()=>show(v);
document.querySelectorAll('[data-compare]').forEach(b=>{b.onclick=()=>{trigger=b;const it=byId.get(b.dataset.compare);q('#selected').textContent=it.family+' · '+it.japanese;q('#compare').hidden=false;show('both');loadLink(q('#sdk-here'),'./official-lab.html#'+it.family,it.family+' SDK');if(it.v11.length)loadLink(q('#museum-here'),'./museum-v11/preview-inline.html#exhibit-'+it.v11[0], 'v11 #'+it.v11[0]);else q('#museum-here').textContent='専用展示を確認できませんでした。代用品は表示しません。';q('#compare').focus();};});
q('#dismiss').onclick=()=>{q('#compare').hidden=true;q('#sdk-here').replaceChildren();q('#museum-here').replaceChildren();trigger?.focus();};apply();document.documentElement.classList.add('interactive');"""
def output(file,scripted):
 body=common+intro+(filters if scripted else '<p class="readonly">iPhone向けの読み取り版。JavaScript・ZIP展開・サーバー不要。操作確認版は同梱ZIPにあります。</p>')+'<section><h2>29系統とMuseumの対応</h2><div class="index">'+rows+'</div></section>'+api_section+ell
 if scripted:
  ds=json.dumps(fam,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
  body+=f'<script type="application/json" id="catalog-data">{ds}</script><script>{js}</script>'
 (p/file).write_text('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>公式SDK比較図鑑</title><style>'+css+'</style></head><body><main>'+body+'</main></body></html>')
output('index.html',True);output('静的一覧.html',False)
a=Path('museum/apps/v11'); b=p/'museum-v11';b.mkdir(exist_ok=True)
s=(a/'index.html').read_text()
# Keep fixed v11 file bytes unchanged; sibling bound view scripts are the originals.
for o in ['index.html']+re.findall(r'(?:src|href)="([\w.-]+\.(?:js|css))"',s):
 shutil.copyfile(a/o,b/o)

# Same upstream code/content in a derived file-safe preview, not an original byte copy.
def classic(m):
 body=(a/m[1]).read_text()
 assert not re.search(r'</script',body,re.I),m[1]
 return '<script data-fixed-source="'+m[1]+'">'+body+'</script>'
def local_css(m):
 body=(a/m[1]).read_text()
 assert not re.search(r'</style',body,re.I),m[1]
 return '<style data-fixed-source="'+m[1]+'">'+body+'</style>'
s=re.sub(r'<script src="([\w.-]+\.js)"></script>',classic,s)
s=re.sub(r'<link rel="stylesheet" href="([\w.-]+\.css)">',local_css,s)
(b/'preview-inline.html').write_text(s)
