import base64,csv,gzip,hashlib,html,json,pathlib,sys
p=pathlib.Path(__file__).resolve().parent
out=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else p/'deliver';out.mkdir(exist_ok=True,parents=True)
d=json.loads((p/'input.json').read_text())
h=lambda x:html.escape(str(x),quote=True)
view={'families':'SDK 29系統','components':'SDK 40部品','definitions':'Museum 17定義','exhibits':'展示 171件','hooks':'Hooks','icons':'SVGアイコン'}
def many(v):
 if isinstance(v,list):return v
 return [v] if v is not None and v!='' else []
def normalize_id(x):
 if isinstance(x,dict):
  return str(x.get('id') or x.get('name') or x.get('export') or x.get('title') or '')
 return str(x)
for k in view:
 d[k]=[dict(r) if isinstance(r,dict) else {'id':r,'name':r} for r in d.get(k,[])]
 for r in d[k]:
  r['id']=normalize_id(r) or str(r.get('component') or r.get('family') or r.get('formalName') or '')
  r['name']=r.get('name') or r.get('title') or r.get('label') or r['id']
  r['ja']=r.get('ja') or r.get('japanese') or r.get('nameJa')
assert [len(d[k]) for k in ('families','components','definitions','exhibits')]==[29,40,17,171]
for k in view:
 a=[x['id'] for x in d[k]]; assert all(a) and len(set(a))==len(a),(k,a)
keys=list(view)[:4]; maps={k:{str(x['id']):x for x in d[k]} for k in keys}
family_names={x['name']:x['id'] for x in d['families']}
component_by={x['name']:x for x in d['components']}; edges=[]
for x in d.get('relations',[]):
 e=dict(x)
 for plural,singular in zip(keys,['family','component','definition','exhibit']):
  e[plural]=list(dict.fromkeys(normalize_id(v) for v in many(e.get(plural) or e.get(singular))))
 e['families']+= [str((component_by.get(c) or maps['components'].get(c) or {}).get('family','')) for c in e['components']]
 e['families']=list(dict.fromkeys(family_names.get(i,i) for i in e['families'] if i))
 e['basis']=e.get('basis') or e.get('reason'); e['implementation']=e.get('implementation') or e.get('kind')
 for k in keys:
  if any(i not in maps[k] for i in e[k]):raise ValueError((k,e[k],x))
 edges.append(e)
d['relations']=edges
def record(r):
 rows=[]
 for k,v in r.items():
  if k in {'name','ja','category'} or v is None:continue
  rows.append(f'<dt>{h(k)}</dt><dd>'+ (f'<a href="{h(v)}">出典を開く</a>' if isinstance(v,str) and v.startswith('https://') else h(json.dumps(v,ensure_ascii=False) if not isinstance(v,str) else v))+'</dd>')
 return '<dl>'+''.join(rows)+'</dl>'
static=''
for k,label in view.items():
 if not d[k]:continue
 cards=[]
 for r in d[k]:
  sub=[]
  if k in keys:
   rr=[e for e in edges if r['id'] in e[k]]
   for other in [o for o in keys if o!=k]:
    ids=list(dict.fromkeys(v for e in rr for v in e[other]))
    links=' / '.join(f'<a href="#{other}-{h(i)}">{h(maps[other][i]["name"])}</a>' for i in ids)
    sub.append(f'<div class="box"><strong>{h(view[other])}</strong><p>{links or "対応記録なし"}</p></div>')
   sub= '<div class="three">'+''.join(sub)+'</div>'
  else:sub=''
  title=' ｜ '.join(str(x) for x in [r['name'],r.get('ja'),r.get('category')] if x)
  cards.append(f'<details class="card" id="{k}-{h(r["id"])}"><summary>{h(title)}</summary>{record(r)}{sub}</details>')
 static+=f'<section id="{k}"><h2>{h(label)}（{len(cards)}件）</h2>'+''.join(cards)+'</section>'
nav='<nav aria-label="静的一覧の目次">'+''.join(f'<a href="#{k}">{h(v)}</a>' for k,v in view.items() if d[k])+'</nav>'
preview='前版の実SDK見本は<a href="https://github.com/tetsujisugimori-coder/intelligence-ui-museum/tree/6a88d8942a4a57d6cae9c224e2eaf0026978002a/docs/research/sdk-ui-catalog-v1">固定研究記録</a>を参照。ここに実装済みとは数えません。'
if (p/'official-v1.html').exists() and (p/'THIRD_PARTY_NOTICES.txt').exists():
  dependencies=(p/'THIRD_PARTY_NOTICES.txt').read_bytes()
  assert hashlib.sha256(dependencies).hexdigest()=='2a7401814ebabbee7cf926da4dd121e4ea0b914eb09b10d8c69803b5ab1e2d0a', 'V1 third-party notices hash mismatch'
  raw=(p/'official-v1.html').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='92ad0f3f00b303c0ade1fbcbd73c3e7b92fd1a2f9ecc9e8b58cfcfd3add66807', 'official-v1.html fixed SHA-256 mismatch'
  notice=(p/'OPENAI-APPS-SDK-UI-LICENSE.txt').read_text()
  (out/'OPENAI-APPS-SDK-UI-LICENSE.txt').write_text(notice)
  if len(raw)<3_700_000:
   packed=base64.b64encode(gzip.compress(raw,mtime=0)).decode()
   preview=f'<details><summary>公式SDK 0.2.2 実物見本（第1次の固定成果）</summary><iframe sandbox="allow-scripts" loading="lazy" title="公式SDK実物見本" id="sdk-frame" hidden></iframe><p id="sdk-feedback"><button id="sdk-open" type="button">公式SDK見本を起動</button></p><script type="application/octet-stream" id="sdk-payload">{packed}</script></details><p>Museum独自方式は各カードの実装・展示リンクを参照。</p><details><summary>公式SDKのライセンス（MIT／Copyright 2025 OpenAI）</summary><div style="white-space:pre-wrap;overflow-wrap:anywhere">{h(notice)}</div></details>'
  preview+=f'<details><summary>同梱依存ライセンス（第1次実SDK見本）</summary><div style="white-space:pre-wrap;overflow-wrap:anywhere">{h(dependencies.decode("utf-8"))}</div></details>'
base=(p/'shell.html').read_text().replace('{{STATIC}}',nav+static)
js=json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026')
(out/'IUM-Component-Crosswalk-V2.html').write_text(base.replace('{{PREVIEW}}',preview).replace('{{SCRIPT}}','<script type="application/json" id="ledger">'+js+'</script><script>'+(p/'app.js').read_text()+'</script>'))
(out/'IUM-Component-Crosswalk-Static.html').write_text(base.replace('{{PREVIEW}}','静的版は閲覧専用です。').replace('{{SCRIPT}}',''))
(out/'Unified-Crosswalk.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
md=['# UI部品・分類対応図鑑','', 'SDK 0.2.2。29系統は研究整理。']
for k,filename in zip(keys,['Family-Crosswalk.csv','Component-Crosswalk.csv','Museum-Definition-Crosswalk.csv','Exhibit-Crosswalk.csv']):
 rows=[]
 md.extend(["",f"## {view[k]}",""])
 for row in d[k]:
  e=[r for r in edges if row['id'] in r[k]]
  rows.append({**row,'relations':json.dumps(e,ensure_ascii=False)})
  md.append(f'- **{row["name"]}** [{row["id"]}]：'+', '.join(sorted({str(x.get("status")) for x in e})) if e else f'- **{row["name"]}** [{row["id"]}]：対応記録なし')
 fields=list(dict.fromkeys(c for r in rows for c in r))
 with (out/filename).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fields);w.writeheader();w.writerows({k:json.dumps(v,ensure_ascii=False) if isinstance(v,(dict,list)) else v for k,v in row.items()} for row in rows)
(out/'Unified-Crosswalk.md').write_text('\n'.join(md)+'\n')
(out/'START-CHECK.cmd').write_bytes(b'@echo off\r\nstart "" "%~dp0IUM-Component-Crosswalk-V2.html"\r\n')
