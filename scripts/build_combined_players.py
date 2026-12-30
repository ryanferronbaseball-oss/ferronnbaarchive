#!/usr/bin/env python3
"""Build the combined player profiles (one page per person seen at more than one level).

    python3 scripts/build_combined_players.py      # run after build_search_index.py, from the repo root

People are joined ONLY through verified identity records, never by name:
- college-baseball/data/mlb_crosswalk.json, milb/data/college_links.json, milb/data/player_links.json
- players/data/manual_links.json: extra owner-confirmed links, [["sport","id"],["sport","id"]] pairs

Writes
- players/data/combined.json          identity list plus each level's numbers, read from the rendered profiles
- assets/combined-players-links.js    forwards old profile addresses to the combined page
- assets/search-index.json            one player result per person (the original entries are kept inside it)
"""
import asyncio, base64, json, os, re, sys, unicodedata, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_search_index import ROOT, OUT, serve

# highest level first: this order decides the photo, the header team and the tab order
LEVELS = [('mlb', 'MLB', 'MLB'), ('milb', 'Minor Leagues', 'MiLB'), ('college-baseball', 'College Baseball', 'College')]
RANK = {s: i for i, (s, _, _) in enumerate(LEVELS)}
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEUlEQVR4nGNgGAWjYBQMFgAAA5gAAUk5DqgAAAAASUVORK5CYII=')


def read(path, default=None):
    full = os.path.join(ROOT, path)
    if default is not None and not os.path.exists(full):
        return default
    return json.load(open(full, encoding='utf-8'))


def pairs():
    for x in read('college-baseball/data/mlb_crosswalk.json'):
        if x.get('verified') is True:
            yield ('college-baseball', x['college_player_id']), ('mlb', str(x['mlb_player_id']))
    for x in read('milb/data/college_links.json'):
        if x.get('verified') is True:
            yield ('college-baseball', x['college_player_id']), ('milb', str(x['milb_id']))
    for x in read('milb/data/player_links.json'):
        if x.get('verified') is True and x.get('mlb_id'):
            yield ('milb', str(x['milb_id'])), ('mlb', str(x['mlb_id']))
    for a, b in read('players/data/manual_links.json', []):
        yield tuple(a), tuple(b)


def key(url):
    u = urllib.parse.urlsplit(url)
    return u.path.split('/')[0], urllib.parse.parse_qs(u.query)['id'][0]


def slugify(name):
    s = unicodedata.normalize('NFD', name)
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r'[^a-z0-9]+', '-', re.sub(r"[.'’]", '', s)).strip('-')


def expand(players):
    """Undo an earlier combine: a combined row carries its original rows in slot 4."""
    return [r for p in players for r in (p[4] if len(p) > 4 else [p])]


def group(rows):
    seen = {key(r[2]): r for r in rows}
    parent = {k: k for k in seen}
    def find(k):
        while parent[k] != k:
            k = parent[k]
        return k
    for a, b in pairs():
        if a in seen and b in seen:
            parent[find(a)] = find(b)
    groups = {}
    for k in seen:
        groups.setdefault(find(k), []).append(k)
    out = []
    for ks in groups.values():
        if len(ks) < 2:
            continue
        sports = [k[0] for k in ks]
        if len(set(sports)) != len(sports) or not set(sports) <= set(RANK):
            raise SystemExit(f'Check these links, one person cannot have two profiles at a level: {ks}')
        out.append(sorted(ks, key=lambda k: RANK[k[0]]))
    return seen, sorted(out, key=lambda ks: seen[ks[0]][0])


async def capture(groups):
    from playwright.async_api import async_playwright
    httpd, base = serve()
    result, extract = {}, open(os.path.join(ROOT, 'players/extract.js'), encoding='utf-8').read()
    async with async_playwright() as pw:
        exe = os.environ.get('CHROME_PATH')
        browser = await pw.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        async def route(r):
            if r.request.url.startswith(base): await r.continue_()
            elif r.request.resource_type == 'image': await r.fulfill(body=PNG, content_type='image/png')
            else: await r.abort()
        todo = [k for g in groups for k in g]
        async def worker():
            page = await browser.new_page()
            await page.route('**/*', route)
            while todo:
                s, i = k = todo.pop()
                await page.goto(f'{base}{s}/player.html?id={urllib.parse.quote(i)}&embed=1')
                await page.wait_for_selector('#profile-overview', timeout=60000)
                if s == 'mlb':
                    await page.wait_for_function("document.querySelector('#mlbBioDetails .mlb-profile-total')", timeout=30000)
                await page.wait_for_timeout(500)
                await page.add_script_tag(content=extract)
                result[k] = await page.evaluate('CAReadProfile(document)')
        await asyncio.gather(*[worker() for _ in range(4)])
        await browser.close()
    httpd.shutdown()
    return result


def main():
    index = json.load(open(OUT, encoding='utf-8'))
    rows = expand(index['players'])
    seen, groups = group(rows)
    data = asyncio.run(capture(groups))
    espn_ids = json.loads(re.search(r'const ESPN=(\{.*?\});', open(os.path.join(ROOT, 'assets/mlb-photos.js'), encoding='utf-8').read())[1])
    people, links, combined, used = [], {}, [], set()
    folders = [u.split('/')[0] for _, u in index['sports']]
    for ks in groups:
        name = data[ks[0]]['name']
        slug = base_slug = slugify(name)
        n = 2
        while slug in used:
            slug, n = f'{base_slug}-{n}', n + 1
        used.add(slug)
        levels = []
        for s, i in ks:
            d = data[(s, i)]
            if not d or not d['groups']:
                raise SystemExit(f'No statistics could be read for {s} {i}')
            if s in ('mlb', 'milb'):  # photo order: ESPN, MLB, MLB's minor-league address
                mlb = 'https://img.mlbstatic.com/mlb-photos/image/upload/w_213,q_85/v1/people/%s/headshot/%s/current'
                espn = [f'https://a.espncdn.com/i/headshots/mlb/players/full/{espn_ids[i]}.png'] if i in espn_ids else []
                d['photos'] = espn + [mlb % (i, '67'), mlb % (i, 'milb')]
            _, label, short = LEVELS[RANK[s]]
            levels.append({'sport': s, 'id': i, 'label': label, 'short': short, **{k: v for k, v in d.items() if k != 'name'}})
            links.setdefault(s, {})[i] = slug
        people.append({'slug': slug, 'name': name, 'levels': levels})
        combined.append([name, [folders.index(s) for s, _ in ks], f'players/index.html?id={slug}', [int(l['seen'].split()[0]) for l in levels], [seen[k] for k in ks]])
    members = {k for ks in groups for k in ks}
    index['players'] = sorted([r for r in rows if key(r[2]) not in members] + combined,
                              key=lambda r: (-(sum(r[3]) if isinstance(r[3], list) else r[3]), r[0]))
    json.dump({'players': people}, open(os.path.join(ROOT, 'players/data/combined.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(index, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    js = open(os.path.join(ROOT, 'players/links-template.js'), encoding='utf-8').read()
    open(os.path.join(ROOT, 'assets/combined-players-links.js'), 'w', encoding='utf-8').write(
        js.replace('/*LINKS*/{}', json.dumps(links, ensure_ascii=False, separators=(',', ':'), sort_keys=True)))
    print(f'{len(people)} combined profiles from {len(members)} level profiles')


if __name__ == '__main__':
    main()
