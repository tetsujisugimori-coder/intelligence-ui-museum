from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from concurrent.futures import ThreadPoolExecutor
import sys,re,json,hashlib
base=Path('/workspace/scratch/e622c1e9421e/yama-work/run-browser')
op=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/ium3/work/IUM-V3-Interaction.html').resolve()
def run(name):
 report=[]
 with sync_playwright() as p:
  l,bin,args=(p.chromium,base/'chromium',['--no-sandbox']) if name=='Chromium' else (p.webkit,base/'webkit-2336/pw_run.sh',[])
  with l.launch(executable_path=str(bin),args=args) as br:
   for width in [390,1280]:
    g=br.new_page(viewport={'width':width,'height':850}); err=[]; external=[]
    g.set_default_timeout(2500);g.on('pageerror',lambda e:err.append(str(e)))
    g.on('request',lambda r:external.append(r.url) if r.url.startswith(('http:','https:')) else None)
    g.route(re.compile('^https?://'),lambda r:r.abort())
    g.goto(op.as_uri())
    q=lambda id:g.locator('#'+id)
    def ck(k,f):
     try: assert f();report.append([name,br.version,width,k,True,None])
     except Exception as e:report.append([name,br.version,width,k,False,str(e)])
    def clicks(*ids):
     for i in ids:q(i).click()
    def opt(id,val):q(id).select_option(val)
    def wait(id,s):expect(q(id)).to_contain_text(s);return True
    def link(case,txt):
     opt('link-mode',case);clicks('test-link');return wait('link-state',txt) and 'AIへの伝達と解釈は未実施' in q('link-state').inner_text()
    ck('init and no wrap overflow',lambda:'操作可能' in q('boot').inner_text() and g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    ck('render-only path hides/withholds receipt; no sent',lambda: (clicks('present-only','receipt') is None) and q('selection-receipt').input_value()=='')
    ck('keyboard SelectControl marks draft without modifying committed values',lambda:(g.locator('#control button[data-id=c]').focus() is None and g.keyboard.press('Enter') is None and g.locator('#control button[data-id=c]').get_attribute('aria-pressed')=='true' and '棒グラフ' in q('vals').inner_text()))
    def receipt():
     clicks('confirm','receipt');r=json.loads(q('selection-receipt').input_value())
     return r['transport']=='manual-owner-handoff-only' and r['museumId']=='c' and r['before']['selected']=='a' and r['after']['selected']=='c' and r['pair'][0]['displayName']==r['pair'][1]['displayName']=='円グラフ' and r['pair'][0]['id']!=r['pair'][1]['id'] and '実AI未送信' in q('select-result').inner_text()
    ck('confirmed ID with same-label decoys and held AI send',receipt)
    def stale_receipt():
     opt('year','2025')
     return q('selection-receipt').input_value()=='' and ('ローカル確認' not in q('select-result').inner_text())
    ck('year change clears stale copied receipt and current-selection success',stale_receipt)
    ck('named synthetic expected destination DOM marker verified',lambda:link('exact','目的到達をDOMで確認済み（合成）') and q('link-ledger').locator('li').count()==6)
    ck('redirect explicitly synthetic and marker checked',lambda:link('redirect','目的到達をDOMで確認済み（合成）') and '合成リダイレクト' in q('link-ledger').inner_text())
    ck('cancel is not a load',lambda:link('cancelled','取消：開始なし') and q('synthetic-destination').is_hidden())
    ck('404-like destination does not equal purpose content',lambda:link('missing','ページ表示、目的コンテンツなし') and '目的コンテンツのマーカー照合' not in q('link-ledger').inner_text())
    ck('network failure is synthetic and no destination',lambda:link('offline','合成通信失敗') and q('synthetic-destination').is_hidden())
    ck('unknown does not manufacture arrival',lambda:link('unknown','UNKNOWN') and q('link-ledger').locator('li').count()==3)
    def analysis():
     opt('year','2025');opt('mode','mock');clicks('run')
     return wait('analysis-result','MOCK') and '追加パネル' in q('panels').inner_text() and '28' in q('vals').inner_text()
    ck('mock creates panel, preserves year and synthetic data',analysis)
    def live():
     before=q('history').inner_text();opt('mode','live');clicks('run');
     return wait('analysis-result','HOLD') and before==q('history').inner_text() and '実AI呼出 0' in q('analysis-result').inner_text()
    ck('real-mode HOLD and no history advance nor AI call',live)
    ck('snapshot restore independent of current form',lambda:clicks('save-snapshot') is None and opt('year','2026') is None and clicks('restore-snapshot') is None and q('year').input_value()=='2025')
    def bulk():
     buttons=q('approval-items').locator('select');clicks('bulk-on','bulk-check')
     if not q('bulk-submit').is_enabled():return False
     buttons.first.select_option(label='条件付き');clicks('bulk-check')
     if q('bulk-submit').is_enabled():return False
     q('approval-items').locator('input').first.fill('合成条件');clicks('bulk-check','bulk-submit')
     return '実操作なし' in q('bulk-state').inner_text() and q('bulk-submit').is_disabled()
    ck('bulk confirmation stale after edit, condition needed, no external',bulk)
    faults={'duplicate':'DUPLICATE','reverse':'OUT_OF_ORDER','stale':'STALE','label':'SELECTION_MISMATCH','invalid':'INVALID','wrong':'WRONG_CONVERSATION','state':'INVALID_SNAPSHOT','cancel':'CANCELLED','ai':'FAILED','network':'DISCONNECTED','missing':'UNKNOWN'}
    for k,w in faults.items():
     def test(k=k,w=w):opt('fault-kind',k);clicks('inject');return wait('fault-result',w)
     ck('fault '+k,test)
    def debug():
     clicks('export');v=json.loads(q('debug').input_value())
     return v['liveBridge'] is False and v['physicalDevice']=='NOT_TESTED' and v['classification']=='synthetic-local' and len(v['checks'])>=len(faults) and not external and not err
    ck('debug no fabricated actual AI/physical proof nor external attempts',debug)
    g.close()
 return report
with ThreadPoolExecutor(max_workers=2) as pool:
 rows=[row for result in pool.map(run,['Chromium','WPE']) for row in result]
print(json.dumps({'sha256':hashlib.sha256(op.read_bytes()).hexdigest(),'rows':rows},indent=2,ensure_ascii=False))
