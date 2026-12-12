import json
import subprocess
from pathlib import Path
from jsonschema import Draft202012Validator
root = Path(__file__).resolve().parent
schema = json.loads((root / 'schema.json').read_text())
Draft202012Validator.check_schema(schema)
code = "import {samples,toCommon} from './common.mjs'; console.log(JSON.stringify(Object.entries(samples).map(([k,v])=>toCommon(k,v))))"
values = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', code], cwd=root, text=True))
validator = Draft202012Validator(schema)
for value in values:
    validator.validate(value)
    value['tests'][0]['verdict'] = 'BOGUS'
    assert not validator.is_valid(value)
print('PASS: JSON Schema validates 2 synthetic results and rejects 2 invalid statuses; ID uniqueness and source consistency require semantic checks')
