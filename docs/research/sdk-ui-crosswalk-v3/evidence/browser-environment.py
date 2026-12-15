from pathlib import Path
from playwright.sync_api import sync_playwright
import json, subprocess, sys
root=Path('/workspace/scratch/e622c1e9421e/yama-work/run-browser')
with sync_playwright() as p:
 for name, typ, binary, ar in [('Chromium',p.chromium,root/'chromium',['--no-sandbox']),('WPE',p.webkit,root/'webkit-2336/pw_run.sh',[])]:
  with typ.launch(executable_path=str(binary),args=ar) as b:
   a=b.new_page();a.goto('data:text/html,hello')
   print(name,b.version,a.locator('body').inner_text())
