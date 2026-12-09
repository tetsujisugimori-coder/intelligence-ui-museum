from hashlib import sha256
import json
from pathlib import Path
root = Path(__file__).parent
manifest = json.loads((root / 'manifest.json').read_text(encoding='utf-8'))
found = {p.relative_to(root).as_posix(): sha256(p.read_bytes()).hexdigest()
         for p in root.rglob('*') if p.is_file() and p.name != 'manifest.json'}
if found != manifest['files']:
    raise SystemExit('FAIL: file set or SHA-256 differs')
print(f"PASS: {len(found)} file SHA-256 values")
