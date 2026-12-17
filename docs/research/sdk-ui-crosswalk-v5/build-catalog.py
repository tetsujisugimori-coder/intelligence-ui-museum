from pathlib import Path
import json,re,hashlib,collections 
import sys
if len(sys.argv) != 3: raise SystemExit("Usage: python build-catalog.py V4-source-directory OUTPUT-directory")
d,o=map(Path,sys.argv[1:]); o.mkdir(parents=True,exist_ok=True)
x=json.loads((d/'catalog-v2-source.json').read_bytes())
dims=['families','components','definitions','exhibits','relations']
for k,n in zip(dims,[29,40,17,171,246]):
 assert len(x[k])==n,(k,len(x[k])); print(k,n)
for k in dims[:-1]:
 ids=[r['id'] for r in x[k]]
 assert len(set(ids))==len(ids),k
f={r['id'] for r in x['families']}; e={r['id'] for r in x['exhibits']}
assert all(r['family'] in f for r in x['components'])
assert all(r.get('family') in f | {None} and set(r.get('exhibits',[]))<=e for r in x['relations'])
print('All 246 records pass reference check')
for k,n in [('v10_direct',6),('v11_direct',0)]:
 v=[r['id'] for r in x['components'] if r.get(k)]
 print(k,v); assert len(v)==n
print('type:', dict(collections.Counter(r.get('kind') for r in x['relations'])))
n='<aside aria-label="第5次の検証範囲" style="border:1px solid currentColor;padding:1rem;margin:1rem"><strong>第5次・固定図鑑の再照合</strong><p>29研究系統、非アイコン40部品、Museum基本17定義、171展示、対応246レコード。OpenAI公式 SDK 0.2.2 は収録元の版、v10・v11 は展示系列です。SDK直接利用は v10で6、v11で0。間接・独自・実観測・未確認は研究台帳の既存分類を引き継ぎ、近似や参照だけで公式直接利用に数えません。</p><p>描画見本は操作伝達の証明ではありません。SelectControl/TextLink の正規ホスト経由・実AIは第5次もHOLDです。</p></aside>'
for suffix in ['', '-Static']:
 p=d/f'IUM-Component-Crosswalk-V4{suffix}.html'
 s=p.read_text().replace('図鑑 V4','図鑑 V5').replace('V4・検索','V5・検索').replace('V4・静的','V5・静的')
 s,c=re.subn(r'(<main[^>]*>)',lambda m:m[1]+n,s,count=1); assert c==1
 if suffix: assert not re.search(r'<script\b',s,re.I)
 p=o/f'IUM-Component-Crosswalk-V5{suffix}.html'; p.write_text(s)
