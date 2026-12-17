from pathlib import Path
import copy,json
from importlib.metadata import version
from jsonschema import Draft202012Validator
P=Path(__file__).resolve().parent
s=json.loads((P/'op-v03-isolated.schema.json').read_text()); Draft202012Validator.check_schema(s)
v=Draft202012Validator(s)
base=dict(schemaVersion="0.3-research",sessionId="test-5",generation=1,revision=1,turnId="t1",uiId="selection",componentId="chart",actionId="choose",displayLabel="円グラフ",selectedId="a",value=[10,20,70],eventId="e1",sequence=1,confirmationStatus="confirmed",transmissionStatus="not_sent",executionStatus="not_run",verificationStatus="not_verified",source="isolated")
cases=[("positive-a",base,True),("positive-b",dict(base,selectedId="b",value=[20,30,50]),True),("positive-c",dict(base,selectedId="c",value=[40,35,25]),True)]
for k,x in dict(schemaVersion="0.2",selectedId="NA",value=[70,20,10],confirmationStatus="pending",sequence=0,generation=0,revision=-1,sessionId="contains a space",source="real",actionId="merge",transmissionStatus="sent",executionStatus="executed",verificationStatus="verified",unchecked=True).items():
 cases.append((k,dict(base,**{k:x}),False))
cases.append(("missing id",{k:x for k,x in base.items() if k!="selectedId"},False))
print("jsonschema",version("jsonschema"))
for name,obj,expected in cases:
 actual=v.is_valid(obj)
 print(name,"PASS" if actual==expected else "FAIL")
 assert actual==expected
print(f"{len(cases)}/{len(cases)}")
(P/'op-example.json').write_text(json.dumps(base,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
