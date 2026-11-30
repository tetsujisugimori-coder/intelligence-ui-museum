#!/usr/bin/env python3
"""R2-A acceptance oracle: read R1 originals, never the application or its output."""
import argparse
from collections import Counter
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
R1 = ROOT / 'docs' / 'research' / 'r1'
LEVELS = ('basic', 'composite', 'pattern', 'ai', 'visualize')
FIXED_CATALOG_BASE = '981c0c5f402272c12470b9901545c094c27c222c'
FIXED_BASIC_USAGE = {
    'badge': 2, 'button': 148, 'checkbox': 7, 'color-picker': 2,
    'date-time': 3, 'file-input': 2, 'link': 0, 'multiline': 5, 'number': 1,
    'progress-control': 3, 'radio': 2, 'select': 21, 'slider': 4,
    'status-text': 70, 'summary': 22, 'text': 171, 'text-input': 15,
}


def read_r1(directory=R1):
    taxonomy = json.loads((directory / 'taxonomy.json').read_text(encoding='utf-8'))
    paths = sorted((directory / 'catalog').glob('[0-9][0-9][0-9]-[0-9][0-9][0-9].jsonl'))
    if not paths:
        raise ValueError('No R1 catalog shards found')
    records = []
    for p in paths:
        lines = p.read_text(encoding='utf-8').splitlines()
        if not lines:
            raise ValueError(f'Empty catalog shard: {p.name}')
        shard = [json.loads(line) for line in lines]
        if p.stem != f'{shard[0]["id"]:03}-{shard[-1]["id"]:03}':
            raise ValueError(f'Catalog shard does not match filename: {p.name}')
        records.extend(shard)
    return taxonomy, records


def compute(taxonomy, records):
    # Build vectors from the row memberships. Relations count separate rows,
    # including appearances of the same definition in multiple relation types.
    by_id = {row['id']: row for row in records}
    if len(by_id) != len(records):
        raise ValueError('Duplicate exhibit ID')
    by_kind = {
        level: {name: [] for name in sorted(taxonomy[level])} for level in LEVELS
    }
    states = Counter()
    locations = {}
    categories = Counter()
    edges = Counter()
    for exhibit_id in sorted(by_id):
        r = by_id[exhibit_id]
        categories[r['legacyCategory']] += 1
        for level in LEVELS:
            for ref in set(r['classification'][level]):
                by_kind[level][ref].append(exhibit_id)
        edges.update(edge[0] for edge in r['relations'])
        # These are explicit status-bearing locations. UNKNOWN item totals are
        # a different quantity: the R1 row's explicit unknowns list.
        evidence = {
            'status': r['status'],
            'binding.status': r['binding']['status'],
            'accessibility.status': r['accessibility']['status'],
            'accessibility.runtime': r['accessibility']['runtime'],
            'aiHypotheses.status': r['aiHypotheses']['status'],
            **{f'implementation.{name}.status': value['status']
               for name, value in r['implementation'].items()
               if isinstance(value, dict) and 'status' in value},
        }
        for loc, status in sorted(evidence.items()):
            states[status] += 1
            locations.setdefault(status, []).append([exhibit_id, loc])
    usage = {level: {name: len(ids) for name, ids in entries.items()}
             for level, entries in by_kind.items()}
    counts = {
        'exhibits': len(by_id),
        'legacyCategories': len(categories),
        'coverage': {s: sum(r['status'] == s for r in records)
                     for s in ('SOURCE_REVIEWED', 'TEMPLATE_REVIEWED')},
        'unclassified': sum(not r['classification']['pattern'] for r in records),
        'exhibitsWithUnknowns': sum(bool(r['unknowns']) for r in records),
        'unknownFields': sum(len(r['unknowns']) for r in records),
        'relations': sum(edges.values()),
        'containsRelations': edges['contains'],
        'sharedKeyRelations': edges['shares-key'],
        'visualizeExhibits': len({i for ids in by_kind['visualize'].values() for i in ids}),
        'definitions': {level: len(entries) for level, entries in by_kind.items()},
        'observedKinds': {level: sum(bool(ids) for ids in entries.values())
                          for level, entries in by_kind.items()},
        'usage': usage,
    }
    return {
        'counts': counts, 'evidenceStates': dict(sorted(states.items())),
        'stateLocations': dict(sorted(locations.items())), 'byKind': by_kind,
        'categoryCounts': dict(sorted(categories.items())),
        'registry': [{'id': i, 'name': by_id[i]['name'],
                      'category': by_id[i]['legacyCategory']} for i in sorted(by_id)],
    }


def compare_summary(counts, summary):
    """Secondary consistency check only; no summary values enter compute()."""
    missing = [key for key, expected in counts.items() if summary.get(key) != expected]
    if missing:
        raise ValueError('R1 reported summary disagrees with independent data: ' + ', '.join(missing))


def check_fixed(counts):
    expected = {
        'exhibits': 171, 'legacyCategories': 11, 'relations': 700,
        'unclassified': 0, 'unknownFields': 743, 'visualizeExhibits': 73,
        'definitions': dict(zip(LEVELS, (17, 14, 19, 7, 12), strict=True)),
    }
    if any(counts[k] != v for k, v in expected.items()):
        raise ValueError('Historical pinned totals do not match the original R1 records')
    if counts['usage']['basic'] != FIXED_BASIC_USAGE or counts['observedKinds']['basic'] != 16:
        raise ValueError('Historical pinned component totals do not match R1')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--directory', type=Path, default=R1)
    p.add_argument('--no-summary-check', action='store_true')
    p.add_argument('--compact', action='store_true', help='omit exhibit-level vectors')
    args = p.parse_args()
    result = compute(*read_r1(args.directory))
    if not args.no_summary_check:
        summary = json.loads((args.directory / 'catalog' / 'summary.json').read_text(encoding='utf-8'))
        compare_summary(result['counts'], summary)
        if summary['baseline'] == FIXED_CATALOG_BASE:
            check_fixed(result['counts'])
    if args.compact:
        result = {k: result[k] for k in ('counts', 'evidenceStates', 'categoryCounts')}
    print(json.dumps(result, ensure_ascii=False, sort_keys=True))


if __name__ == '__main__':
    main()
