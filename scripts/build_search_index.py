#!/usr/bin/env python3
"""Build assets/search-index.json for Courtside Archive's sitewide search.

Run from the repository root after adding or correcting games, players or venues:

    pip install playwright && python -m playwright install chromium
    python3 scripts/build_search_index.py            # serves the repo locally and crawls it

What it indexes
- Games: every attended game in all 13 sports, read from the same data files and with the
  same id rules as the homepage (MLB uses attendance_id; college baseball skips
  attendance-only rows).
- Players: every player link that appears in a game's box score. The URL is exactly the one
  the site generates, so identity merges, transfers and DO-NOT-MERGE decisions made by each
  sport's own code are respected; nothing is re-derived here.
- Venues: venues/data/venues.json (canonical names and historic aliases).
- Sports and collections: fixed list.

Players seen at more than one level are then folded into one result by scripts/build_combined_players.py,
which this script runs at the end.

Nothing is invented: a player appears only if a rendered box score links to them.
"""
import asyncio, csv, json, os, re, socket, subprocess, sys, threading, time, datetime
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'assets', 'search-index.json')

SPORTS = [  # label, folder, data file, kind
    ('NBA', 'nba', 'data/games.csv', 'csv'),
    ('WNBA', 'wnba', 'wnba/data/archive.json', 'verified'),
    ("Men's College Basketball", 'college', 'college/data/games.csv', 'csv'),
    ("Women's College Basketball", 'college-women', 'college-women/data/games.csv', 'csv'),
    ('MLB', 'mlb', 'mlb/data/attendance.json', 'json'),
    ('Minor League Baseball', 'milb', 'milb/data/games.json', 'json'),
    ('College Baseball', 'college-baseball', 'college-baseball/data/games.json', 'json'),
    ('NFL', 'nfl', 'nfl/data/games.json', 'json'),
    ('College Football', 'cfb', 'cfb/data/games.json', 'json'),
    ('Professional Soccer', 'soccer', 'soccer/data/matches.json', 'json'),
    ("Men's College Soccer", 'college-soccer', 'college-soccer/data/matches.json', 'json'),
    ("Women's College Soccer", 'college-women-soccer', 'college-women-soccer/data/matches.json', 'json'),
    ('NHL', 'nhl', 'nhl/data/games.json', 'json'),
    ("Women's College Volleyball", 'college-volleyball', 'college-volleyball/data/matches.json', 'json'),
]
COLLECTIONS = [
    ('On This Day', 'on-this-day/index.html'), ('Yearbook', 'yearbook/index.html'), ('Museum', 'museum/index.html'), ('Hall of Famers', 'hall-of-fame/index.html'),
    ('Champions', 'champions/index.html'), ('Stadium Passport', 'venues/index.html'), ('Stadium Rankings', 'venues/rankings.html'), ('Colleges', 'colleges/index.html'),
    ('Coach History', 'coach-history/index.html'), ('Worst Performances', 'worst/index.html'), ('Cardio Hall', 'cardio/index.html'),
    ('Ejections', 'ejections/index.html'), ('FOMO Files', 'fomo/index.html'),
    ('Uniform Matchups', 'uniforms/index.html'),
]
DATE = re.compile(r'^\d{4}-\d{2}-\d{2}$')


def clean_name(name):
    """Link text -> player name: drop draft/notes tails ("Name · 2019 · #576 overall ↗") and arrows."""
    name = re.sub(r'\s+', ' ', name).strip()
    name = re.sub(r'\s*[·•|]\s.*$', '', name)
    return re.sub(r'\s*[↗→↘]+\s*$', '', name).strip()


def load_games():
    games = []
    for si, (label, folder, path, kind) in enumerate(SPORTS):
        full = os.path.join(ROOT, path)
        if kind == 'csv':
            with open(full, newline='', encoding='utf-8') as f:
                raw = list(csv.DictReader(f))
        else:
            raw = json.load(open(full, encoding='utf-8'))
            if kind == 'verified':
                if raw.get('import_status') != 'verified':
                    print(f'  skipping {label}: archive not verified', file=sys.stderr); continue
                raw = raw['games']
        for g in raw:
            if folder == 'college-baseball' and g.get('verification') == 'attendance_only':
                continue
            if not DATE.match(str(g.get('date', ''))):
                continue
            gid = g.get('attendance_id') if folder == 'mlb' else g.get('id')
            if gid in (None, ''):
                continue
            a, h = g.get('away_score'), g.get('home_score')
            score = f'{a}–{h}' if a not in (None, '') and h not in (None, '') else ''
            games.append({
                's': si, 'date': g['date'],
                'away': g.get('away') or g.get('away_team') or '', 'home': g.get('home') or g.get('home_team') or '',
                'score': score,
                'venue': g.get('arena') or g.get('venue') or g.get('stadium') or g.get('ballpark') or g.get('venue_official') or '',
                'url': f'{folder}/game.html?id={gid}',
            })
    games.sort(key=lambda g: g['date'], reverse=True)
    return games


def load_venues():
    d = json.load(open(os.path.join(ROOT, 'venues/data/venues.json'), encoding='utf-8'))
    out = []
    for v in d['venues']:
        aliases = []
        for k, val in v.items():
            if 'alias' in k.lower() or k.lower() in ('historicnames', 'formernames', 'names'):
                if isinstance(val, list):
                    aliases += [str(x) for x in val if x and str(x) != v['name']]
                elif isinstance(val, str) and val and val != v['name']:
                    aliases.append(val)
        out.append([v['name'], sorted(set(aliases)), v.get('city', ''), f"venues/venue.html?id={v['id']}", v.get('visits', 0)])
    return out


def serve():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *a, **k):
            pass
    handler = partial(Quiet, directory=ROOT)
    httpd = ThreadingHTTPServer(('127.0.0.1', port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f'http://127.0.0.1:{port}/'


async def crawl_players(base, games, concurrency=4):
    from playwright.async_api import async_playwright
    players = {}  # url -> {name, s, games:set}
    queue = asyncio.Queue()
    for g in games:
        queue.put_nowait(g)
    done = 0
    JS = r"""() => [...document.querySelectorAll('a[href*="player.html?id="]')].map(a => {
        const t = (a.innerText || a.textContent || '').split('\n').map(x => x.trim()).filter(Boolean)
          .filter(x => /[A-Za-zÀ-ž]/.test(x) && !/^#?\d+$/.test(x) && !/^[A-Z]{1,3}$/.test(x));
        const u = new URL(a.getAttribute('href'), location.href);
        return [u.pathname + u.search, (t[0] || '').replace(/^#\d+\s+/, '')]
    })"""

    async def worker(browser):
        nonlocal done
        page = await browser.new_page()
        await page.route('**/*', lambda r: r.abort() if not r.request.url.startswith(base) else r.continue_())
        while True:
            try:
                g = queue.get_nowait()
            except asyncio.QueueEmpty:
                break
            for attempt in (1, 2):
                try:
                    await page.goto(base + g['url'], wait_until='networkidle', timeout=45000)
                    await page.wait_for_timeout(400)
                    links = await page.evaluate(JS)
                    break
                except Exception:
                    links = []
            for path, name in links:
                url = path.lstrip('/')
                if not url.split('/')[0] == g['url'].split('/')[0]:
                    continue  # only this sport's players
                name = clean_name(name)
                if not name or len(name) > 60 or re.search(r'\d{4}-\d{2}-\d{2}|box score|profile|view', name, re.I):
                    continue
                p = players.setdefault(url, {'names': {}, 's': g['s'], 'games': set()})
                p['names'][name] = p['names'].get(name, 0) + 1
                p['games'].add(g['url'])
            done += 1
            if done % 50 == 0:
                print(f'  {done}/{len(games)} game pages', file=sys.stderr)
        await page.close()

    async with async_playwright() as pw:
        exe = os.environ.get('CHROME_PATH')
        browser = await pw.chromium.launch(**({'executable_path': exe} if exe else {}), args=['--no-sandbox'])
        await asyncio.gather(*[worker(browser) for _ in range(concurrency)])
        await browser.close()
    out = []
    for url, p in players.items():
        # prefer a full (multi-word) name, then the most common, then the shortest
        name = max(p['names'].items(), key=lambda kv: (' ' in kv[0], kv[1], -len(kv[0])))[0]
        out.append([name, p['s'], url, len(p['games'])])
    out.sort(key=lambda r: (-r[3], r[0]))
    return out


def main():
    t0 = time.time()
    games = load_games()
    venues = load_venues()
    print(f'{len(games)} games, {len(venues)} venues', file=sys.stderr)
    httpd, base = serve()
    try:
        players = asyncio.run(crawl_players(base, games))
    finally:
        httpd.shutdown()
    index = {
        'v': 1,
        'built': datetime.date.today().isoformat(),
        'sports': [[label, f'{folder}/index.html'] for label, folder, _, _ in SPORTS],
        'collections': [[n, u] for n, u in COLLECTIONS],
        'players': players,
        'games': [[g['date'], g['s'], g['away'], g['home'], g['score'], g['venue'], g['url']] for g in games],
        'venues': venues,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, separators=(',', ':'))
    print(f'wrote {OUT}: {len(players)} players, {len(games)} games, {len(venues)} venues '
          f'({os.path.getsize(OUT)//1024} KB) in {time.time()-t0:.0f}s', file=sys.stderr)
    subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'build_combined_players.py')], check=True)


if __name__ == '__main__':
    main()
