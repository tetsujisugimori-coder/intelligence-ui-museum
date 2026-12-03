"""Independent R1 reader: raw relationship rows and bounded distance census."""
import collections
import json
from pathlib import Path

R1 = Path(__file__).resolve().parents[3] / "docs/research/r1"
tax = json.loads((R1 / "taxonomy.json").read_text())
rows = [json.loads(line) for f in sorted((R1 / "catalog").glob("*.jsonl")) for line in f.read_text().splitlines()]
nodes = {"exhibit:" + str(r["id"]) for r in rows}
nodes |= {f"{k}:{p}" for k in ("basic", "composite") for p in tax[k]}
assert len(rows) == len({r["id"] for r in rows}) == 171
relation = collections.defaultdict(list)
row_count = collections.Counter()
for row in rows:
    for kind, item, other in row["relations"]:
        edge = (kind, f'exhibit:{row["id"]}', item) if kind == "uses" else (kind, item, other)
        assert all(n in nodes for n in edge[1:])
        assert row["id"] not in relation[edge]
        if kind == "shares-key":
            assert row["binding"]["status"] == "SOURCE_PROBED"
        relation[edge].append(row["id"])
        row_count[kind] += 1
assert row_count == {"uses": 617, "contains": 81, "shares-key": 2}

def levels(center):
    distance = {center: 0}
    for step in (1, 2):
        prev = {n for n, d in distance.items() if d == step - 1}
        new = {t for _, a, b in relation for s, t in ((a, b), (b, a)) if s in prev}
        distance.update({n: step for n in new - distance.keys()})
    return [sorted(n for n, d in distance.items() if d <= level) for level in (1, 2)]

print(json.dumps({
    "nodes": sorted(nodes),
    "rows": dict(row_count),
    "edges": {"|".join(e): sorted(v) for e, v in relation.items()},
    "depths": {n: levels(n) for n in sorted(nodes)},
    "categories": sorted({r["legacyCategory"] for r in rows}),
    "aiObserved": len({tag for r in rows for tag in r["classification"]["ai"]}),
}))
