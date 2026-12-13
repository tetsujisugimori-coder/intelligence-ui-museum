from pathlib import Path
import json
root=Path('node_modules')
notes={}
for p in root.rglob('package.json'):
 if not (p.parent.parent.name=='node_modules' or (p.parent.parent.name.startswith('@') and p.parent.parent.parent.name=='node_modules')): continue
 try:
  data=json.loads(p.read_text())
 except (ValueError, OSError): continue
 if not data.get('name') or not data.get('version'): continue
 key=data['name']+' '+data['version']
 files={}
 for f in p.parent.iterdir():
  if f.is_file() and (f.name.upper().startswith(('LICENSE','LICENCE','COPYING','NOTICE','COPYRIGHT'))):
   files[f.name]=f.read_text(errors='replace')
 notes[key]=(data.get('license','not declared'), files)
out=['OpenAI Apps SDK UI Laboratory • Third-party notices','Grouped by installed dependencies in the pinned build lock (conservatively includes tooling and optional packages as installed).','React, OpenAI Apps SDK UI, Tailwind, and KaTeX each retain their upstream licensing notices.','This Museum research demonstration is not an OpenAI product.']
for key,(lic,files) in sorted(notes.items()):
 out.append('='*72+'\n'+key+' • '+str(lic))
 for name,body in sorted(files.items()):
  out.append(name+'\n'+body.strip())
Path('THIRD_PARTY_NOTICES.txt').write_text('\n\n'.join(out)+'\n',encoding='utf-8')
print(len(notes), 'installed packages documented;',sum(bool(s[1]) for s in notes.values()),'contain explicit license or notice files')
