import copy, csv, json, re, sys
from pathlib import Path
D=Path(__file__).resolve().parent
f=Path(sys.argv[1]) if len(sys.argv)>1 else D/'deliver'
x=json.loads((f/'Unified-Crosswalk.json').read_text())
def validate(d,expected):
 parts=['families','components','definitions','exhibits','hooks','icons']
 ix={k:{str(y['id']):y for y in d[k]} for k in parts}
 for k,n in zip(parts,[29,40,17,171,18,745]):
  assert len(ix[k])==len(d[k])==n
  assert set(ix[k])=={str(r['id']) for r in expected[k]}
 for y in d['components']:
  fx=ix['families'][y['family']]
  assert y['name'] in fx['public_names'] and y['module']==fx['module'] and y['version']=='0.2.2'
  assert y['import_example'].endswith('"'+y['module']+'"')
  assert y['source'].startswith('https://github.com/openai/apps-sdk-ui/blob/5a30ccba75283dd826ee99dfc506d87fde420a9f/src/components/')
 assert set(ix['exhibits'])=={str(k) for k in range(1,172)}
 assert sum(bool(y['v10_direct']) for y in d['components'])==6
 assert sum(y['count']==0 for y in d['definitions'])==1 and ix['definitions']['link']['count']==0
 records=[]
 for e in d['relations']:
  for k in ('families','components','definitions','exhibits'):
   assert all(y in ix[k] for y in e[k])
  assert all(ix['components'][c]['family'] in e['families'] for c in e['components'])
  assert all(not e['definitions'] or tuple(e['definitions'])==tuple(ix['exhibits'][i]['classification']) for i in e['exhibits'])
  records.append((tuple(e['families']),tuple(e['components']),tuple(e['definitions']),tuple(e['exhibits']),e['status']))
 assert len(set(records))==len(records)==246
 assert {z for e in d['relations'] for z in e['families']}==set(ix['families'])
 assert {z for e in d['relations'] for z in e['components']}==set(ix['components'])
expected=json.loads((D/'input.json').read_text())
for k in ['families','components','definitions','exhibits','hooks','icons']:
 expected[k]=[y if isinstance(y,dict) else {'id':y} for y in expected[k]]
validate(x,expected);print('PASS fixed ledger coverage, uniqueness, relations and version/source invariants')
for k,n in [('families','Family'),('components','Component'),('definitions','Museum-Definition'),('exhibits','Exhibit')]:
 with (f/(n+'-Crosswalk.csv')).open(encoding='utf-8-sig',newline='') as h: rows=list(csv.DictReader(h))
 assert [r['id'] for r in rows]==[r['id'] for r in x[k]]
 for r in rows:
  assert json.loads(r['relations'])==[e for e in x['relations'] if r['id'] in e[k]]
 print('PASS '+n+' CSV keys and relations')
for label, mutate in [
 ('missing component',lambda d:d['components'].pop()),('duplicate ID', lambda d:d['definitions'][-1].update(id=d['definitions'][0]['id'])),
 ('wrong family',lambda d:d['components'][0].update(family='Button')),('wrong R1 relationship',lambda d:d['relations'][-1].update(definitions=['file-input'])),
 ('source swap',lambda d:d['components'][0].update(source='https://example.com/copy')),('mixed version',lambda d:d['components'][0].update(version='0.2.1'))]:
 d=copy.deepcopy(x);mutate(d)
 try: validate(d,expected)
 except AssertionError: print('PASS reject '+label)
 else:raise RuntimeError('Falsely accepted: '+label)
html=(f/'IUM-Component-Crosswalk-Static.html').read_text()
assert '<script' not in html and all(('id="'+k+'-'+row['id']+'"') in html for k in ['families','components','definitions','exhibits'] for row in x[k])
print('PASS no-JS static contains all 257 crosswalk IDs')
