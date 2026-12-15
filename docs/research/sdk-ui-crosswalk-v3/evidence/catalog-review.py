from pathlib import Path
from playwright.sync_api import sync_playwright
from concurrent.futures import ThreadPoolExecutor
import sys,json,re,hashlib,subprocess
base=Path('/workspace/scratch/e622c1e9421e/yama-work/run-browser')
out=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/ium3/catalog/out')
op=out/'IUM-Component-Crosswalk-V3.html'
static=out/'IUM-Component-Crosswalk-V3-Static.html'
data=json.loads((out/'Unified-Crosswalk.json').read_text())
rows=[]
def task(name):
 report=[]
 with sync_playwright() as p:
  launcher,binary,args=(p.chromium,base/'chromium',['--no-sandbox']) if name=='Chromium' else (p.webkit,base/'webkit-2336/pw_run.sh',[])
  with launcher.launch(executable_path=str(binary),args=args) as b:
   for width in (390,1280):
    def ck(label, pred):
     try: assert pred(); report.append([name,b.version,width,label,True,None])
     except Exception as exc: report.append([name,b.version,width,label,False,str(exc)])
    pg=b.new_page(viewport={'width':width,'height':850}); errs=[]; external=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('request',lambda request: external.append(request.url) if request.url.startswith(('https://','http://')) else None)
    pg.route(re.compile(r'^https?://'),lambda r:r.abort())
    pg.goto(op.as_uri())
    def view(s,n):
     pg.get_by_role('button',name=re.compile(s)).click()
     return pg.locator('#results details').count()==n
    for pattern,n in [('SDK 29',29),('SDK 40',40),('Museum 17',17),('展示 171',171)]:
     ck(f'incidence {pattern}={n}',lambda v=pattern,k=n:view(v,k))
    pg.get_by_role('button',name=re.compile('SDK 40')).click()
    pg.locator('#q').fill('SelectControl')
    ck('SelectControl search and keyed entry',lambda:pg.locator('#results details').count()>0 and pg.locator('#results summary').filter(has_text='SelectControl').count()==1)
    def textlink():
     pg.locator('#q').fill('TextLink')
     a=pg.locator('#results details').filter(has_text='TextLink').first
     a.locator('summary').focus();pg.keyboard.press('Enter')
     return a.get_attribute('open') is not None and '未観測' in a.inner_text()
    ck('TextLink keyboard opened, no dedicated observation claimed',textlink)
    pg.get_by_role('button',name='解除').click()
    def direct():
     im=pg.locator('#impl');im.select_option(label='公式SDK直接利用')
     return pg.locator('#results details').count()==6
    ck('direct-only filter shows the fixed six, not visual lookalikes',direct)
    if pg.locator('#sdk-open').count():
     def kiosk():
      pg.locator('#sdk-open').evaluate("(node)=>node.closest('details').open=true")
      pg.locator('#sdk-open').click()
      fr=pg.frame_locator('#sdk-frame')
      fr.locator('body').wait_for(timeout=8000)
      fr.get_by_role('button').first.wait_for(timeout=8000)
      text=fr.locator('body').inner_text()
      return len(text)>1000 and ('Select' in text or '選択' in text)
     ck('reacquired V1 SDK kiosk renders a real component collection offline',kiosk)
    ck('no horizontal overflow, uncaught event errors or web requests',lambda:pg.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errs and not external)
    pg.close()
    s=b.new_page(viewport={'width':width,'height':850},java_script_enabled=False)
    s.goto(static.as_uri())
    ck('static exact 29/40/17/171 and no JS',lambda:all(s.locator('#'+k+' details').count()==n for k,n in [('families',29),('components',40),('definitions',17),('exhibits',171)]) and s.locator('script').count()==0)
    s.close()
 return report
with ThreadPoolExecutor(max_workers=2) as pool:
 for r in pool.map(task,['Chromium','WPE']): rows.extend(r)
def hash(p):return hashlib.sha256(p.read_bytes()).hexdigest()
print(json.dumps({'fixed':{op.name:hash(op),static.name:hash(static)},'rows':rows},ensure_ascii=False,indent=2))
