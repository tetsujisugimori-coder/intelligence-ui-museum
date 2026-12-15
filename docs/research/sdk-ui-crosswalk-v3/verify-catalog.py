from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json,os,sys,hashlib,zipfile,base64,gzip
base=Path('/workspace/scratch/e622c1e9421e/yama-work/run-browser')
zpath=Path('/workspace/scratch/e622c1e9421e/IUM-Component-Crosswalk-V2-Windows.zip')
out=Path(__file__).parent/'out'
catalog=(out/'IUM-Component-Crosswalk-V3.html')
assert hashlib.sha256(zpath.read_bytes()).hexdigest()=='4ce5111d39f12a0680718170ddb041b4644518580992ff50170326f04f5b306d'
with zipfile.ZipFile(zpath) as z:
 assert z.testzip() is None
 ms=json.loads(z.read('MANIFEST.json'))
 assert all(hashlib.sha256(z.read(m['path'])).hexdigest()==m['sha256'] and len(z.read(m['path']))==m['bytes'] for m in ms)
 print({'v2_members':len(z.namelist()),'v2_manifest':len(ms)})
d=json.loads((out/'Unified-Crosswalk.json').read_text())
assert set(d['v3_taxonomy'])=={'公式SDK直接利用','公式SDK相当の独自実装','複数部品による組み合わせ','Museum独自部品','未実装','未観測','判定不能'}
assert list(map(len,(d['families'],d['components'],d['definitions'],d['exhibits'],d['relations'])))==[29,40,17,171,246]
assert [x['id'] for x in d['components'] if x['v10直接利用']=='公式SDK直接利用']==['Alert','Badge','Button','Select','Switch','Tooltip']
assert d['v3_evidence']['v11_direct_count']==0
text=catalog.read_text()
from re import search
payload=gzip.decompress(base64.b64decode(search(r'id="sdk-payload">([^<]+)',text).group(1)))
assert payload==(out/'official-v1.html').read_bytes()
print({'embedded_sha256':hashlib.sha256(payload).hexdigest()})
with sync_playwright() as p:
 for eng,bin in [('chromium',base/'chromium'),('webkit',base/'webkit-2336/pw_run.sh')]:
  cfg={'executable_path':str(bin)}
  if eng=='chromium': cfg['args']=['--no-sandbox','--disable-dev-shm-usage']
  with getattr(p,eng).launch(**cfg) as b:
   score=0
   for width in (320,390,1280):
    x=b.new_page(viewport={'width':width,'height':850})
    err=[];x.on('pageerror',lambda e:err.append(str(e)))
    x.goto(catalog.as_uri())
    for tab,n in [('families',29),('components',40),('definitions',17),('exhibits',171)]:
      x.locator('#tabs button[data-v='+tab+']').click()
      expect(x.locator('#count')).to_have_text(f'{n}件 / {n}件')
      score+=1
    x.locator('#tabs button[data-v=components]').click()
    x.locator('#impl').select_option('公式SDK直接利用')
    expect(x.locator('#count')).to_have_text('6件 / 40件');score+=1
    x.locator('button[type=reset]').click()
    x.locator('#q').fill('SelectControl')
    x.locator('#results summary').filter(has_text='SelectControl').first.click()
    sel=x.locator('#results details[open]')
    expect(sel).to_contain_text('候補一覧と確定処理はホスト側');score+=1
    sel.get_by_role('link',name='button',exact=True).click()
    expect(x.locator('#count')).to_have_text('1件 / 17件');score+=1
    x.locator('#tabs button[data-v=components]').click()
    x.locator('#q').fill('TextLink')
    x.locator('#results summary').filter(has_text='TextLink').first.click()
    expect(x.locator('#results details[open]')).to_contain_text('v11 専用展示の証拠未取得');score+=1
    x.evaluate("document.documentElement.style.fontSize='200%'")
    assert x.evaluate('document.documentElement.scrollWidth<=innerWidth+1');score+=1
    x.evaluate("document.documentElement.style.fontSize=''")
    x.locator('summary').filter(has_text='公式SDK 0.2.2 実物見本').click()
    x.locator('#sdk-open').click()
    expect(x.locator('#sdk-frame')).to_be_visible(timeout=14000);score+=1
    inner=x.frame_locator('#sdk-frame'); expect(inner.get_by_role('heading',name='SelectControl 選択欄の外枠')).to_be_visible(timeout=14000); c=inner.get_by_role('button',name='外枠の操作例'); c.click(); expect(c).to_have_text('選択状態');score+=1
    assert not err,err;score+=1
    x.close()
    s=b.new_page(viewport={'width':width,'height':850},java_script_enabled=False)
    s.goto((out/'IUM-Component-Crosswalk-V3-Static.html').as_uri())
    expect(s.locator('body')).to_contain_text('v10の6部品・v11の0部品')
    assert s.locator('#exhibits details').count()==171
    assert s.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    score+=3;s.close()
   print({'engine':eng,'version':b.version,'asserts':score})
