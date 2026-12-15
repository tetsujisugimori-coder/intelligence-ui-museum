from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,json,hashlib
root=Path('/workspace/scratch/e622c1e9421e/yama-work/run-browser')
p=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/ium3/work/IUM-V3-Static.html')
rows=[]
with sync_playwright() as e:
 for name,typ,binary,args in [('Chromium',e.chromium,root/'chromium',['--no-sandbox']),('WPE',e.webkit,root/'webkit-2336/pw_run.sh',[])]:
  with typ.launch(executable_path=str(binary),args=args) as b:
   for w in (390,1280):
    g=b.new_page(viewport={'width':w,'height':850},java_script_enabled=False);g.goto(p.as_uri())
    t=g.locator('body').inner_text()
    rows.append([name,b.version,w,g.locator('script').count()==0 and g.evaluate('document.documentElement.scrollWidth<=innerWidth'),'HOLD' in t and 'SDKイベント直結' in t])
    g.close()
print(json.dumps({'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'rows':rows},ensure_ascii=False,indent=2))
