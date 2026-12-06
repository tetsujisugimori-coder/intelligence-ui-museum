"""Isolated, read-only R1 v1 research projection. No application runtime dependency."""
from collections import Counter, defaultdict
from pathlib import Path
import csv
import hashlib
import io
import json
import sys
import unicodedata

HERE = Path(__file__).resolve().parent
R1 = HERE.parent / "r1"
BASELINE = "70f08d40411c4f1a69980c43b4b99f013183c650"
AXES = {"chatgpt-observed", "openai-public", "public-apps-sdk", "museum-reconstruction", "unconfirmed-candidate", "comparison-reference"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def key(s):
    return " ".join(unicodedata.normalize("NFKC", s).casefold().split())


def project(rows, taxonomy, pilot, hashes):
    exhibits = {e["id"]: e for e in rows}
    if len(rows) != 171 or set(exhibits) != set(range(1, 172)):
        raise ValueError("R1 fixed identifier set must contain 171 distinct entries")
    if pilot["taxonomyVersion"] != "pilot-r0":
        raise ValueError("Unknown pilot version")
    samples = pilot["rows"]
    if not 10 <= len(samples) <= 20:
        raise ValueError("Pilot sample size")
    sources = pilot["sources"]
    for source in sources.values():
        if source["axis"] not in AXES or not all(source[k] for k in ("url", "checked", "scope")):
            raise ValueError("Invalid provenance axis or evidence")
        if source["axis"] == "chatgpt-observed" and not all(source.get(k) for k in ("environment", "input", "result", "observedAt")):
            raise ValueError("Observation requires exact environment, input, result, time")
    families = pilot["families"]
    aliases = {}
    subtypes = {(r["family"], r["subtype"]) for r in samples}
    for raw, target in pilot["aliases"].items():
        family, sep, subtype = target.partition("/")
        alias = key(raw)
        if not alias or alias in aliases or family not in families or (sep and (family, subtype) not in subtypes):
            raise ValueError("Unresolved or duplicate alias")
        aliases[alias] = target
    by_id = {}
    for s in samples:
        if s["id"] not in exhibits or s["id"] in by_id or s["family"] not in families or not s["subtype"] or not s["reason"]:
            raise ValueError("Invalid pilot row")
        if s["scope"] not in {"primary", "related", "comparison", "candidate"}:
            raise ValueError("Invalid collection scope")
        if "R1" not in s["refs"] or any(ref not in sources for ref in s["refs"]):
            raise ValueError("Missing source")
        if s["scope"] == "primary" and not any(sources[r]["axis"] == "chatgpt-observed" for r in s["refs"]):
            raise ValueError("Do not promote a museum exhibit to observed primary scope")
        by_id[s["id"]] = s
    for c in pilot["candidates"]:
        if c["state"] not in {"UNKNOWN", "NOT_TESTED"} or not c["refs"] or any(r not in sources for r in c["refs"]):
            raise ValueError("Invalid future candidate")
    if len({c["id"] for c in pilot["candidates"]}) != len(pilot["candidates"]):
        raise ValueError("Duplicate future candidate")

    categories = Counter()
    relation_types = Counter()
    occurrences = {a: set() for a in taxonomy}
    normalized_names = defaultdict(list)
    signatures = defaultdict(list)
    out = []
    for eid, e in sorted(exhibits.items()):
        c = e["classification"]
        if set(c) != set(taxonomy) or any(x not in taxonomy[axis] for axis, v in c.items() for x in v):
            raise ValueError("Unknown classification reference")
        categories[e["legacyCategory"]] += 1
        relation_types.update(r[0] for r in e["relations"])
        for axis, labels in c.items():
            occurrences[axis].update(labels)
        normalized_names[key(e["name"])].append(eid)
        # This is a shortlist by R1 static markers, not an identity or compatibility test.
        sig = tuple((a, tuple(sorted(c[a]))) for a in ("basic", "composite", "pattern"))
        signatures[sig].append(eid)
        match = by_id.get(eid)
        unclassified_scope = ("scope-review-sdk-reference" if e["name"].startswith("SDK ") else
                              "scope-review-ai-education" if (c["ai"] or e["legacyCategory"] == "AI UI") else "scope-review")
        flags = []
        if e["legacyCategory"] in {"ボタン", "アニメーション", "ローディング"}:
            flags.append("style/state/operation grain")
        if c["composite"] and c["basic"]:
            flags.append("atomic vs composite")
        if e["name"] in {"Select", "Combobox", "SDK Switch", "Tooltip", "SDK Popover", "Spinner", "Skeleton"}:
            flags.append("named contract contrast")
        if e["name"].startswith(("SDK ", "ChatGPT ")):
            flags.append("name is not provenance")
        evidence_files = {f.get("path"): f.get("blobSha256") for f in e["source"].values() if f.get("blobSha256")}
        if not evidence_files:
            raise ValueError("No fixed source blob")
        out.append({
            "id": eid, "name": e["name"], "legacyCategory": e["legacyCategory"],
            "classification": c, "source": e["source"], "status": e["status"],
            "unknowns": e["unknowns"], "provenance": ["museum-reconstruction"],
            "scope": match["scope"] if match else unclassified_scope,
            "pilot": match, "reviewFlags": flags,
            "implementation": {k: e["implementation"][k] for k in ("inputs", "outputs", "operations", "events", "state", "aiConnection")},
        })
    crosswalk = defaultdict(Counter)
    for e in out:
        crosswalk[e["legacyCategory"]][e["pilot"]["family"] if e["pilot"] else "UNDECIDED"] += 1
    summary = {
        "exhibits": len(rows), "legacyCategories": dict(sorted(categories.items())),
        "definitions": {a: len(v) for a, v in taxonomy.items()},
        "observedKinds": {a: len(v) for a, v in occurrences.items()},
        "relations": dict(sorted(relation_types.items())),
        "unknownOccurrences": sum(len(e["unknowns"]) for e in out),
        "visualizeExhibits": sum(bool(e["classification"]["visualize"]) for e in out),
        "pilotExhibits": len(samples), "undecidedExhibits": len(rows)-len(samples),
        "pilotFamilies": len({s["family"] for s in samples}),
        "pilotFamilySubtypePairs": len({(s["family"],s["subtype"]) for s in samples}),
        "crosswalk": {a: dict(sorted(v.items())) for a, v in sorted(crosswalk.items())},
    }
    return {
        "baseCommit": BASELINE, "sourceVersion": 1, "sha256": dict(sorted(hashes.items())), "summary": summary,
        "inventory": out, "normalizedNameMatches": [ids for ids in normalized_names.values() if len(ids)>1],
        "staticContractReviewGroups": [ids for ids in signatures.values() if len(ids)>1], **pilot
    }


def read_inputs():
    catalog = sorted((R1 / "catalog").glob("*.jsonl"))
    if len(catalog) != 7 or read(R1 / "catalog/summary.json")["catalogVersion"] != 1:
        raise ValueError("Unexpected R1 paths or version")
    paths = catalog + [R1 / s for s in ("catalog/summary.json", "taxonomy.json", "annotations.json", "catalog.schema.json")]
    hashes = {str(p.relative_to(R1)): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    return [json.loads(line) for p in catalog for line in p.read_text(encoding="utf-8").splitlines()], read(R1/"taxonomy.json"), read(HERE/"pilot.json"), hashes


def outputs(projected):
    buf = io.StringIO(newline="")
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(["id","name","legacy_category","R1_basic","R1_composite","R1_pattern","R1_ai","R1_visualize","pilot_family","pilot_subtype","scope","status","unknowns","review_flags"])
    for e in projected["inventory"]:
        p = e["pilot"] or {}
        writer.writerow([e["id"],e["name"],e["legacyCategory"],*[";".join(e["classification"][axis]) for axis in ("basic","composite","pattern","ai","visualize")],p.get("family","UNDECIDED"),p.get("subtype","UNDECIDED"),e["scope"],e["status"],";".join(e["unknowns"]),";".join(e["reviewFlags"])])
    return {
        "inventory.csv": buf.getvalue(),
        "projection.js": "// Generated by project.py from fixed R1; do not hand-edit.\nwindow.PILOT = " + json.dumps(projected, ensure_ascii=False, sort_keys=True).replace("\u2028","\\u2028").replace("\u2029","\\u2029") + ";\n"
    }


def main():
    for name, contents in outputs(project(*read_inputs())).items():
        p = HERE/name
        if "--check" in sys.argv:
            if not p.exists() or p.read_bytes() != contents.encode():
                raise SystemExit(f"Projection drift: {name}")
        else:
            p.write_bytes(contents.encode())


if __name__ == "__main__":
    main()
