from pathlib import Path
import json
from datetime import datetime
from jsonschema import Draft202012Validator,FormatChecker
p=Path(__file__).resolve().parent
s=json.loads((p/'op.schema.json').read_text())
e=json.loads((p/'op-example.json').read_text())
Draft202012Validator.check_schema(s)
checker=FormatChecker()
@checker.checks('date-time',raises=ValueError)
def iso(value):
 if not isinstance(value,str): return True
 return len(value)==24 and datetime.fromisoformat(value.replace('Z','+00:00')).isoformat(timespec='milliseconds').replace('+00:00','Z')==value
v=Draft202012Validator(s,format_checker=checker)
v.validate(e)
print("PASS example")
for k,x in [('selectedId','z'),('displayLabel','棒グラフ'),('sequence',0),('sequence',1.5),('confirmationStatus','unanswered'),('timestamp','2026-02-31T00:00:00.000Z'),('verificationStatus','verified'),('extra','x'),('schemaVersion','0.1'),('condition','private')]:
 assert not v.is_valid(dict(e,**{k:x})),k
 print("PASS reject",k)
