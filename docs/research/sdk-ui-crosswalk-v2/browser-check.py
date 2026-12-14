"""Independent browser smoke; run ./browser-check.py <dynamic> <static>."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os,sys,json,csv
base=os.environ.get('IUM_BROWSER_ROOT')
eng=os.getenv('ENGINE','chromium')
exe=os.getenv('CHROME' if eng=='chromium' else 'WEBKIT')
if base:
 base=Path(base)
 os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(base))
 if not exe:
  exe=str(base/('chromium' if eng=='chromium' else 'webkit-2336/minibrowser-wpe/MiniBrowser'))
dynamic,static=[Path(f).resolve().as_uri() for f in sys.argv[1:]]
with sync_playwright() as p:
 opts={'executable_path':exe} if exe else {}
 if eng=='chromium':opts['args']=['--no-sandbox','--disable-dev-shm-usage']
 with getattr(p,eng).launch(**opts) as b:
  score=0
  for width in (320,390,1280):
   x=b.new_page(viewport={'width':width,'height':850},accept_downloads=True)
   errors=[]
   x.on('pageerror',lambda e: errors.append(str(e)))
   x.goto(dynamic)
   counts={'families':29,'components':40,'definitions':17,'exhibits':171}
   for k,n in counts.items():
    x.locator(f'#tabs button[data-v="{k}"]').click()
    expect(x.locator('#count')).to_have_text(f'{n}件 / {n}件')
    score+=1
   x.locator('#tabs button[data-v="exhibits"]').click()
   x.locator('#results summary').get_by_text('Primary',exact=False).first.click()
   x.locator('#results details[open]').get_by_role('link',name='button',exact=True).click()
   expect(x.locator('#count')).to_have_text('1件 / 17件')
   expect(x.locator('#results details[open] summary')).to_contain_text('button')
   x.locator('#results details[open]').get_by_role('link',name='Primary',exact=True).click()
   expect(x.locator('#count')).to_have_text('1件 / 171件')
   score+=3
   x.locator('#tabs button[data-v="components"]').click()
   x.locator('#q').fill('SelectControl')
   assert x.locator('#results summary').filter(has_text='SelectControl').count()>=1
   assert x.locator('#results .card').count()<40
   score+=2
   x.locator('#q').fill('不存在fixture-z8f4')
   expect(x.locator('#count')).to_have_text('0件 / 40件')
   x.locator('button[type=reset]').click()
   expect(x.locator('#count')).to_have_text('40件 / 40件')
   score+=2
   x.locator('#results summary').first.focus()
   x.keyboard.press('Enter')
   expect(x.locator('#results details[open]')).to_have_count(1)
   for level in (100,200):
    x.evaluate('(n)=>document.documentElement.style.fontSize=n+"%"',level)
    assert x.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    score+=1
   x.evaluate('document.documentElement.style.fontSize=""')
   for target in ('json','csv'):
    with x.expect_download() as d:x.locator('#'+target).click()
    path=d.value.path()
    if target=='json':
     j=json.loads(path.read_text());assert all(len(j[k])==n for k,n in counts.items())
    else:
     with path.open(encoding='utf-8-sig',newline='') as f:assert len(list(csv.DictReader(f)))==40
    score+=1
   assert not errors,errors
   x.close()
   x=b.new_page(viewport={'width':width,'height':850},java_script_enabled=False)
   for url in (static,dynamic):
    x.goto(url)
    html=x.locator('body').inner_text()
    assert 'TextLink' in html and 'SelectControl' in html
    assert x.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    score+=2
   x.close()
  print(json.dumps({'engine':eng,'version':b.version,'assertions_passed':score,'widths':[320,390,1280],'mobile_hardware':'NOT_TESTED','scope':'file:// search, counts, keyboard summary, 200% fonts, export examples, fallback; not all props/accessibility'},ensure_ascii=False))
