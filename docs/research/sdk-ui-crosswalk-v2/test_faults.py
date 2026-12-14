from pathlib import Path
import copy,json,shutil,subprocess,tempfile
p=Path(__file__).parent.resolve()
source=json.loads((p/'input.json').read_text())
def missing(x):x['components'].pop()
def duplicate(x):x['definitions'][1]['id']=x['definitions'][0]['id']
def unknown(x):x['relations'][0]['exhibits'][0]='999999'
def case(name,edit):
    with tempfile.TemporaryDirectory() as t:
      b=Path(t)
      for fn in ['generate.py','shell.html','app.js']:shutil.copy2(p/fn,b/fn)
      d=copy.deepcopy(source);edit(d)
      (b/'input.json').write_text(json.dumps(d))
      r=subprocess.run(['python',str(b/'generate.py')],capture_output=True)
      assert r.returncode!=0 and not (b/'deliver'/'Unified-Crosswalk.json').exists(),name
      print('STOP',name)
for x,y in [('missing SDK part',missing),('duplicate Museum ID',duplicate),('missing exhibit reference',unknown)]:case(x,y)
