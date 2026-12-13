from pathlib import Path
import re, base64
dist=Path('dist')
html=(dist/'index.html').read_text()
pattern=r'<script type="module"[^>]+src="([^"]+)"[^>]*></script>'
def script(m):
 code=(dist/m[1]).read_text()
 if re.search(r'</script',code,re.I): raise ValueError('JS contains a script end tag')
 return '<script type="module">'+code+'</script>'
html,count=re.subn(pattern,script,html)
assert count==1
def style(m):
 css=(dist/m[1]).read_text()
 css=re.sub(r'https://cdn.openai.com/common/fonts/katex/(KaTeX_[A-Za-z0-9._-]+\.woff2)',lambda f:'data:font/woff2;base64,'+base64.b64encode((Path('node_modules/katex/dist/fonts')/f[1]).read_bytes()).decode(),css)
 if re.search(r'</style',css,re.I): raise ValueError('CSS contains a style end tag')
 return '<style>'+css+'</style>'
html,count=re.subn(r'<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>',style,html)
assert count==1
csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; base-uri \'none\'; form-action \'none\'">'
html=html.replace('<meta charset="utf-8">','<meta charset="utf-8">'+csp)
Path('official-lab.html').write_text(html,encoding='utf-8')
