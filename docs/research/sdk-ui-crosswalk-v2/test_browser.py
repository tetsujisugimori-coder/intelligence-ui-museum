from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,re,json,csv,os
base=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent/'deliver'
source=json.loads((base/'Unified-Crosswalk.json').read_text())
with sync_playwright() as p:
 b=p.chromium.launch(**({'executable_path':os.environ['CHROME']} if 'CHROME' in os.environ else {}),args=['--no-sandbox']);print('Chromium',b.version)
 for width in [320,390,1280]:
  pg=b.new_page(viewport={'width':width,'height':900},accept_downloads=True)
  errors=[];pg.on('pageerror',lambda er:errors.append(str(er)))
  pg.goto((base/'IUM-Component-Crosswalk-V2.html').resolve().as_uri())
  def check(x):assert x,(width,pg.locator('#count').inner_text())
  for view,k in [('SDK 29','families'),('SDK 40','components'),('Museum 17','definitions'),('展示 171','exhibits'),('Hooks','hooks'),('SVGアイコン','icons')]:
   if not source.get(k):continue
   pg.get_by_role('button',name=re.compile(view)).click()
   check(pg.locator('#results details').count()==len(source[k]))
  pg.get_by_role('button',name=re.compile('SDK 40')).click()
  pg.get_by_role('searchbox').fill('TextLink')
  check(0<pg.locator('#results details').count()<40)
  row=pg.locator('#results details').filter(has_text='TextLink').first
  row.locator('summary').focus();pg.keyboard.press('Enter');check(row.get_attribute('open') is not None)
  pg.get_by_role('button',name='解除').click();check(pg.locator('#results details').count()==40)
  with pg.expect_download() as file:pg.get_by_role('button',name='統合JSONを取得').click()
  check(json.loads(Path(file.value.path()).read_text())==source)
  with pg.expect_download() as file:pg.get_by_role('button',name='表示体系のCSVを取得').click()
  with open(file.value.path(),encoding='utf-8-sig') as f:check(len(list(csv.DictReader(f)))==40)
  if width==390 and pg.locator('#sdk-open').count():
   pg.get_by_text('公式SDK 0.2.2 実物見本（第1次の固定成果）',exact=True).click();pg.locator('#sdk-open').click()
   pg.locator('#sdk-frame').wait_for(state='visible')
   frame=pg.frame_locator('#sdk-frame')
   frame.locator('body').wait_for()
   print('V1 sample',frame.locator('body').inner_text()[:390])
   check(frame.locator('button').count()>0)
  check(pg.evaluate('document.documentElement.scrollWidth')<=width)
  check(not errors)
  pg.close()
  pg=b.new_page(viewport={'width':width,'height':900},java_script_enabled=False)
  pg.goto((base/'IUM-Component-Crosswalk-Static.html').resolve().as_uri())
  assert pg.locator('#components details').count()==40 and pg.locator('#families details').count()==29 and pg.locator('#definitions details').count()==17
  pg.locator('#components summary').first.click()
  assert pg.locator('#components details').first.get_attribute('open') is not None
  pg.close()
  print(width,'PASS')
 b.close()
