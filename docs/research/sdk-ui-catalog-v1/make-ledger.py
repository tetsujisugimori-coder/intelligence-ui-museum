import re,json,pathlib,hashlib,collections,html,csv
from pathlib import Path
root=Path(__file__).resolve().parent
def read(s):return (root/s).read_text()
def h(s):return hashlib.sha256((root/s).read_bytes()).hexdigest()
out=root/'out'
p=root/'package/dist/es'
t=root/'package/dist/types'
official='5a30ccba75283dd826ee99dfc506d87fde420a9f'
museum='ba962407121d68c26efcc00efda21d125a171979'
mr='https://github.com/tetsujisugimori-coder/intelligence-ui-museum/blob/'+museum
orr='https://github.com/openai/apps-sdk-ui/blob/'+official
raw='''Alert|通知・警告|状態|通知を意味別に表示する|86 43 44 45
AppsSDKUIProvider|UI共通設定|基盤|配下でルーターのリンク等を共有する|
Avatar|アバター|表示|人物画像や代替表示を出す|30
Badge|バッジ|表示|短い属性や状態を添える|
Button|ボタン|操作|操作の起点と状態を表示する|82 1 2 3 4 5 6 7 8 9 10 11 12
Checkbox|チェックボックス|入力・選択|オン・オフ・混合状態を扱う|14 119
CodeBlock|コードブロック|内容|コードとコピー操作を表示する|87 103
DatePicker|日付選択|入力・選択|カレンダーから日付を選ぶ|19 133
DateRangePicker|日付範囲選択|入力・選択|開始と終了を選ぶ|100
EmptyMessage|空状態の案内|状態|対象がないとき理由と次の操作を示す|104
Icon|アイコン|表示|SVGの図記号。内容を伝える場合は別途ラベルが必要|3
Image|画像|表示|画像の表示と代替テキストを扱う|
Indicator|進行表示|状態|待機や進行状況を視覚表示する|27 49 58 62 63 65 67 68
Input|入力欄|入力・選択|短い入力、無効・エラー等の状態を扱う|17 21 22 23 107
Markdown|Markdown表示|内容|Markdown等の文章を構造化して表示する|103
Menu|メニュー|操作|階層、選択、操作項目をまとめる|38 99
Popover|ポップオーバー|操作|起点の近くに補助操作や情報を出す|101
RadioGroup|ラジオ項目群|入力・選択|複数候補のうち一つを選ぶ|15 28
SegmentedControl|区切り切替|入力・選択|並んだ候補を切り替える|84 37
Select|選択メニュー|入力・選択|選択肢を開き、単数または複数を選ぶ|16 95 96
SelectControl|選択の起点|操作|選択を開く起点を描画する。選択一覧は持たない|16 95
ShimmerText|きらめき文字|状態|文字に処理中の視覚表現を付ける|102 64
Slider|スライダー|入力・選択|数値や範囲を調整する|13 106
Switch|スイッチ|入力・選択|オンとオフを切り替える|85 6
TagInput|タグ入力|入力・選択|複数のタグを追加・削除する|83 53
TextLink|テキストリンク|操作|文中のリンクとルーター連携を扱う|
Textarea|複数行入力|入力・選択|複数行の文字入力を扱う|18 103
Tooltip|ツールチップ|操作|フォーカスやホバーで補足する|47 8
Transition|遷移・動き|動き|登場・退出・配置変化を表現する|105 57 60 61'''
direct=['Alert','Badge','Button','Select','Switch','Tooltip']
weak={'Avatar','DatePicker','DateRangePicker','Icon','Indicator','Input','Markdown','Menu','Popover','SelectControl','ShimmerText','Slider','Transition','CodeBlock'}
declaration=re.compile(r'^export\s+(?:declare\s+)?(?:async\s+)?(?:const|function|class)\s+([\w$]+)',re.M)
braces=re.compile(r'^export\s+(type\s+)?\{(.*?)\}(?:\s+from\s+["\']([^"\']+)["\'])?',re.M|re.S)
def names(s):
 a={m.group(1):None for m in declaration.finditer(s)}
 for ty, vals, dest in braces.findall(s):
  if ty: continue
  for x in vals.split(','):
   x=x.strip()
   if x and not x.startswith('type '):a[x.split()[-1]]=dest
 return a
def typename(s):
 a=[m.group(1) for m in re.finditer(r'^export (?:declare )?(?:type|interface) (\w+)',s,re.M)]
 for ty,vals,_ in braces.findall(s):
  for item in vals.split(','):
   q=item.strip()
   if q and (ty or q.startswith('type ')):a.append(q.split()[-1])
 return sorted(set(a))
story=json.loads(read('story.json'))['entries']
data=json.loads(re.search(r'<script[^>]*id="dataset"[^>]*>(.*?)</script>',read('museum/apps/v11/index.html'),re.S)[1])
r1={i['id']:i for f in sorted((root/'museum/docs/research/r1/catalog').glob('*.jsonl')) for i in map(json.loads,f.read_text().splitlines())}
assert sorted(r1)==[x['id'] for x in data]==list(range(1,172))
assert all(x['name']==r1[x['id']]['name'] for x in data)
api=[]; fam=[]; edges=[]; related=collections.defaultdict(list)
def add(module,names_,types):
 for name,dest in names_.items():
  k='icon' if module=='components/Icon' else 'hook' if re.match(r'use[A-Z]',name) else 'component' if module.startswith('components/') and re.match(r'[A-Z]',name) else 'utility'
  api.append(dict(id=module+':'+name,module=module,name=name,kind=k,import_example='import { '+name+' } from "@openai/apps-sdk-ui/'+module+'"',type_confirmed=name in types,definition=dest))
for line in raw.splitlines():
 f,jp,cat,what,ids=line.split('|'); ids=list(map(int,ids.split()))
 for i in ids:related[i].append(f)
 js=p/'components'/f/'index.js'; td=t/'components'/f/'index.d.ts'
 n=names(js.read_text()); d=names(td.read_text()); assert n.keys()==d.keys(),f
 add('components/'+f,n,d)
 for v in typename(td.read_text()):
  api.append(dict(id=f'type:components/{f}:{v}',kind='type',module='components/'+f,name=v))
 titles={f}; titles.update(n.keys() if f!='Icon' else ['Icons']); titles.update({'Indicators'} if f=='Indicator' else set())
 st=[s['id'] for s in story.values() if s['title'].split('/')[-1] in titles]
 source_files=[str(x.relative_to(root/'official')) for x in sorted((root/'official/src/components'/f).glob('*.tsx')) if '.stories.' not in x.name and '.test.' not in x.name]
 # Family-level condition: comparator present is not an assertion of full API parity.
 status='Museum独自・部分対応' if f in weak else 'Museum独自・教材あり' if ids else '専用展示未確認'
 note={'TextLink':'#34/#69のリンク風操作はボタン。R1のlink定義と専用実装を区別。','Image':'CSS背景のカードを画像部品と数えない。','AppsSDKUIProvider':'既存v10でも未使用。公開ライブラリのProviderとChatGPT内のホスト連携は別。','SelectControl':'#16のネイティブ選択と#95のコンボボックスは参考。トリガー専用契約とは異なる。','Avatar':'#30はプロフィール用の文字表示。AvatarGroupや画像フォールバックは未確認。','Icon':'#3は字形付きボタン。SDKの745個のSVG実装とは別。','DateRangePicker':'#100は開始・終了の入力と逆順検査。カレンダーグリッドなし。','Markdown':'#103は限定された自作の表示。公式の解析・拡張機能とは別。','Badge':'専用v11展示は未確認だが、隔離v10にSDK直接利用あり。','Transition':'#105は自作モーション。公開される5つのReact部品との同一性は未確認。'}.get(f,'名前・用途を照合した比較対象。API・操作の同等性を保証しない。')
 fam.append(dict(id='SDK-'+f,family=f,japanese=jp,category=cat,description=what,source=orr+'/src/components/'+f,source_files=source_files,module='@openai/apps-sdk-ui/components/'+f,version='0.2.2',license='MIT',public_names=list(n) if f!='Icon' else [],public_name_count=len(n),storybook_entries=st,v11=ids,v11_direct=False,v10_direct=f in direct,status=status,note=note,implementation_origin='公式パッケージ' if f in direct else ('Museum独自の比較対象' if ids else '専用展示未確認'),research_status='SOURCES_CROSSED',inputs_outputs_events_constraints='ソース・型定義参照。全propsの動作は未試験',keyboard='全API未試験',accessibility='全API未試験',touch='iPhone実機未試験',formal_acceptance='HOLD',museum_url=mr+'/apps/v11/index.html',sdk_v10_url=mr+'/apps/v10/src/main.tsx' if f in direct else None))
 for name,dest in n.items():
  if f!='Icon':edges.append({'from':f,'to':name,'type':'公開モジュール→名前付きexport'})
dotted={'CodeBlockBase':'CopyButton Code','EmptyMessage':'Icon Title Description ActionRow','Menu':'Content Item ItemActions ItemAction Link Separator Trigger Sub SubTrigger SubContent CheckboxItem RadioGroup RadioItem','Popover':'Trigger Content','RadioGroup':'Item','SegmentedControl':'Option','Tooltip':'Root Content Trigger TriggerDecorator'}
owner={'CodeBlockBase':'CodeBlock'}
for par,attrs in dotted.items():
 for a in attrs.split():
  edges.append({'from':par,'to':par+'.'+a,'type':'複合コンポーネントの公開メンバー'})
  api.append(dict(id=par+'.'+a,kind='member',module='components/'+owner.get(par,par),name=par+'.'+a,parent=par))
for a,b,relation in [('Select','SelectControl','内部構成'),('ButtonLink','AppsSDKUIProvider','ルーター設定参照'),('TextLink','AppsSDKUIProvider','ルーター設定参照'),('CopyButton','Button','内部構成'),('CopyButton','Animate','内部構成'),('CodeBlockBase.CopyButton','CopyButton','内部構成'),('Select','Tooltip','条件付きの内部構成'),('AvatarGroup','Avatar','利用例の構成'),('AnimateLayoutGroup','AnimateLayout','レイアウト計測の協調'),('Markdown','CodeBlock','コード描画構成')]:
 edges.append({'from':a,'to':b,'type':relation})
for file in sorted((p/'hooks').glob('*.js')):add('hooks/'+file.stem,names(file.read_text()),names((t/'hooks'/f'{file.stem}.d.ts').read_text()))
for a in ['theme','helpers','userAgent','dateUtils']:
 f=p/'lib'/f'{a}.js';dt=t/'lib'/f'{a}.d.ts';add(a,names(f.read_text()),names(dt.read_text()))
 for v in typename(dt.read_text()):api.append(dict(id=f'type:{a}:{v}',kind='type',module=a,name=v))
api.append(dict(id='asset:css',kind='css',module='css',name='CSS'))
runtime_counts=dict(collections.Counter(x['kind'] for x in api))
def pack(f,d): (out/f).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
for e in data:
 row=r1[e['id']];e.update({'sdk_direct':False,'related_families':related[e['id']],'behavior_source':row['source'].get('behavior'),'controls':row['implementation']['controlsInTemplate'],'demonstration_status':'SOURCE_CHECKED; 個別操作の新規全件保証なし'})
pack('Museum-171.json',data)
pack('API.json',api)
pack('Relations.json',edges)
pack('Storybook-index.json',story)
pack('Catalogue.json',fam)
pack('Origins-ABC.json',{'version':1,'rule':'同一部品IDに出典と関係を追加。収集候補と正式採用を別管理。','A':{'purpose':'ChatGPT、他社AI、一般アプリ、Web、OS、ゲーム、CAD等の選択的実観測','records':[{'id':'GAP-001','source':'Siri K-01 研究記録に由来','state':'既存候補、今回独立観測なし','project_issue':'https://github.com/tetsujisugimori-coder/intelligence-ui-museum/issues/136'}]},'B':{'ledger':'Catalogue.json','public_api':'API.json'},'C':{'ledger':'Museum-171.json','rule':'独自実装と公式APIを混同しない'}})
pack('Metadata.json',{'official_main':'0f00143c7a639906f1621fe58e1b6be7b5bea46d','official_main_tree':'5c2aabc9e419aa1c55d6ebb8d219e19287bbb494','release':official,'release_tree':'901f7fbc7eef6f034a9ce8cf8844b808cbc26b42','npm_registry':json.loads(read('registry.json'))['versions']['0.2.2']['dist'],'npm_sha256':h('sdk.tgz'),'storybook_index_sha256':h('story.json'),'storybook_deployed_head':None,'storybook_entries':len(story),'museum_main':museum,'museum_tree':'6e2421450e8c0ee85caebf9802d5bb10c9a1f635','museum_research':'9fce11892393ead531f9ad79786b2dd525144c8c','museum_research_tree':'0be6f594af0ef8df68de18b2c1b0f938a6e33245','counts':runtime_counts,'component_families':len(fam),'v10_sdk_families':direct,'v11_count':len(data),'v11_direct_count':0,'v11_families_with_comparators':sum(bool(x['v11']) for x in fam),'v11_relationship_count':sum(len(x['v11']) for x in fam),'v11_gapped_families':{x['family']:x['status'] for x in fam if x['status']!='Museum独自・教材あり'}})
with (out/'Family-Crosswalk.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f,lineterminator='\n');w.writerow(['SDKモジュール','日本語名','分類','v10直接','v11直接','v11展示ID','v11対応ステータス','所見'])
 for x in fam:w.writerow([x['family'],x['japanese'],x['category'],x['v10_direct'],False,' '.join(map(str,x['v11'])),x['status'],x['note']])
print(runtime_counts, len(fam),len(data))
