from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
import csv,json,hashlib,sys
out=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/ium3/catalog/out'); repo=Path('/tmp/ium3/repo')
v2='1c72449b67c1ee49bdac398646b882b544ef3955'
def show(ref,path):return check_output(['git','-C',str(repo),'show',ref+':'+path])
recovered=json.loads(show(v2,'docs/research/sdk-ui-crosswalk-v2/input.json'))
p=out/'Unified-Crosswalk.json';data=json.loads(p.read_bytes())
rows=[]
def run(n,test):
 try:assert test();rows.append([n,True])
 except Exception as e: rows.append([n,False,str(e)])
for k,expect in {'families':29,'components':40,'definitions':17,'exhibits':171,'hooks':18,'icons':745,'compounds':27}.items():
 identity=lambda x:x['id'] if isinstance(x,dict) else x
 run(k+' exact identity and ordering',lambda k=k,n=expect:len(set(map(identity,data[k])))==n and list(map(identity,data[k]))==list(map(identity,recovered[k])))
run('7 approved classification slots',lambda:len(data['v3_taxonomy'])==7)
run('exact pinned SDK in JS package lock',lambda:json.loads(show('ba962407121d68c26efcc00efda21d125a171979','apps/v10/package-lock.json'))['packages']['node_modules/@openai/apps-sdk-ui']['version']=='0.2.2')
independent_v10={'Alert','Badge','Button','Select','Switch','Tooltip'}
run('v10 direct names equal independent set',lambda:{c['id'] for c in data['components'] if c.get('v10直接利用')=='公式SDK直接利用'}==independent_v10)
run('v11 direct 0 and every reviewed display is independent',lambda:data['v3_evidence']['v11_direct_count']==0 and all(x['実装区分']=='Museum独自部品' for x in data['exhibits']))
run('v2 246 relationships preserved after removing extra V3 fields',lambda:len(data['relations'])==len(recovered['relations'])==246 and all({k:a[k] for k in prior}==prior for a,prior in zip(data['relations'],recovered['relations'])))
for file,key in [('Component','components'),('Exhibit','exhibits'),('Family','families'),('Museum-Definition','definitions')]:
 def csv_ok(file=file,k=key):
  with open(out/(file+'-Crosswalk.csv'),encoding='utf-8-sig',newline='') as f:
   return [r['id'] for r in csv.DictReader(f)]==[r['id'] for r in data[k]]
 run(file+' CSV indexed to exact fixed IDs',csv_ok)
run('official links point to OpenAI source rather than display similarity',lambda:all(c['source'].startswith('https://github.com/openai/apps-sdk-ui/blob/') and c['SDKバージョン']=='0.2.2' for c in data['components']))
print(json.dumps({'file':str(p.name),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'tests':rows},ensure_ascii=False,indent=2))
