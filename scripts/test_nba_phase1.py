#!/usr/bin/env python3
"""Browser smoke and data integration checks for the NBA Phase 1 revamp."""
import csv
import functools
import http.server
import json
import threading
from collections import Counter
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
games=list(csv.DictReader((ROOT/"data/games.csv").open()))
rows=json.loads((ROOT/"data/player_boxscores_espn.json").read_text())
bios=json.loads((ROOT/"data/nba_player_bios.json").read_text())
counts=Counter(p["player_id"] for p in rows)
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/nba/"
def main():
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={"width":1440,"height":1000})
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        # Avoid relying on remote image/CDN availability in a local integration test.
        page.route("**/*",lambda route:route.continue_() if route.request.url.startswith("http://127.0.0.1:") else route.abort())
        page.goto(base+"index.html",wait_until="domcontentloaded")
        expect(page.locator("#gameCount")).to_have_text(str(len(games)))
        expect(page.locator("#games tr")).to_have_count(len(games))
        for g in games:
            page.goto(base+"game.html?id="+g["id"],wait_until="domcontentloaded")
            expect(page.get_by_role("heading",name="Scoring by period")).to_be_visible()
            expect(page.locator(".lineup-divider").filter(has_text="Starters")).to_have_count(2)
            expect(page.locator(".lineup-divider").filter(has_text="Bench")).to_have_count(2)
        page.goto(base+"stats.html",wait_until="domcontentloaded")
        expect(page.locator("#rows tr")).to_have_count(len(counts))
        page.locator('[data-view="advanced"]').click()
        page.locator("#advCategory").select_option("possessions")
        expect(page.locator("#advHead")).to_contain_text("Est. USG%")
        expect(page.locator("#minMinutes")).to_be_visible()
        page.locator("#minMinutes").select_option("100")
        expect(page.locator("#advRows tr").first).to_be_visible()
        sample=list(dict.fromkeys([r["player_id"] for r in rows if r["player"] in {"Kobe Bryant","Chris Paul","LeBron James","Blake Griffin","Kevin Durant","Smush Parker"}]+[next(iter(counts))]))
        for pid in sample:
            page.goto(base+"player.html?id="+quote(pid,safe=""),wait_until="domcontentloaded")
            expect(page.locator("#bioTiles")).to_contain_text(bios[pid]["birth_date"])
            expect(page.locator("#roleRows tr").first).to_be_visible()
            page.locator('[data-tab="games"]').click()
            expect(page.locator("#gamelog tr")).to_have_count(counts[pid])
            assert all(x.strip() not in ("","—") for x in page.locator("#gamelog tr td:nth-child(2)").all_text_contents()),pid
            page.locator('[data-tab="advanced"]').click()
            expect(page.locator("#advancedTiles")).to_contain_text("Estimated usage")
        page.set_viewport_size({"width":390,"height":844})
        page.goto(base+"player.html?id="+quote(sample[0],safe=""),wait_until="domcontentloaded")
        expect(page.locator("#bioTiles")).to_be_visible()
        # Tables may scroll internally; the document itself should not.
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth+2"),"mobile horizontal overflow"
        assert not errors,errors
        browser.close()
        print(f"PASS: {len(games)} NBA games, overview, stats filters, {len(sample)} sampled player profiles, mobile viewport; no JS errors")
if __name__=="__main__":
    try:
        main()
    finally:
        server.shutdown()
