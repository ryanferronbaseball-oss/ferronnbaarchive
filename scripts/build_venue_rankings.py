#!/usr/bin/env python3
"""Turn a saved export of the private "Stadium sorter" artifact into venues/data/rankings.json.

Usage: python3 scripts/build_venue_rankings.py EXPORT YYYY-MM-DD
EXPORT: one JSON object per line, {"id": "venue-0044", "data": {"tier": 1, "pos": 1000, "tags": [], "note": ""}}.
Tier 0 means not placed yet. Order is tier, then pos, then venue name.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TIERS = ['All-time', 'Great', 'Very good', 'Solid', 'Average', 'Below average']
OUT = os.path.join(ROOT, 'venues/data/rankings.json')


def main(export, updated):
    names = {v['id']: v['name'] for v in json.load(open(os.path.join(ROOT, 'venues/data/venues.json'), encoding='utf-8'))['venues']}
    same = json.load(open(OUT, encoding='utf-8')).get('sameVenue', {})
    rows = {}
    for line in open(export, encoding='utf-8'):
        if not line.strip().startswith('{'):
            continue
        doc = json.loads(line)
        if 'id' not in doc or 'data' not in doc:
            continue
        vid, data = doc['id'], doc['data']
        if vid not in names or vid in same or vid in rows:
            sys.exit(f'unexpected or repeated venue: {vid}')
        if data.get('tier') in range(1, 7):
            rows[vid] = data
    tiers = []
    for n, name in enumerate(TIERS, 1):
        ids = sorted((i for i in rows if rows[i]['tier'] == n), key=lambda i: (rows[i]['pos'], names[i]))
        tiers.append({'name': name, 'venues': [{'id': i, 'tags': rows[i].get('tags') or [], 'note': rows[i].get('note') or ''} for i in ids]})
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump({'updated': updated, 'sameVenue': same, 'tiers': tiers}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    left = [names[i] for i in names if i not in rows and i not in same]
    print(f'{len(rows)} ranked, {len(left)} not placed', left[:10])


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
