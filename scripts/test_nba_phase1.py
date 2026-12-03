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
        # Test long biography values, heavily decorated players and multi-team
        # journeys at common mobile and tablet widths, across every tab.
        long_bios=sorted(bios,key=lambda pid:len(str(bios[pid].get("pre_nba_school_team","")))+len(str(bios[pid].get("college",""))),reverse=True)[:3]
        mobile_sample=list(dict.fromkeys(sample+long_bios))
        for width in (320,390,768):
            page.set_viewport_size({"width":width,"height":844})
            for pid in mobile_sample:
                page.goto(base+"player.html?id="+quote(pid,safe=""),wait_until="domcontentloaded")
                expect(page.locator("#bioTiles")).to_contain_text(bios[pid]["birth_date"])
                for tab in ("overview","advanced","games","milestones"):
                    page.locator('[data-tab="'+tab+'"]').click()
                    expect(page.locator("#"+tab+"Panel")).to_be_visible()
                    overflow=page.evaluate("""() => ({
                        width:innerWidth, documentWidth:document.documentElement.scrollWidth,
                        offenders:[...document.querySelectorAll('main *')].filter(e=>{
                            const r=e.getBoundingClientRect();
                            return r.width>0 && r.right>innerWidth+2 && !e.closest('.scroll');
                        }).slice(0,8).map(e=>[e.tagName,e.id,e.className,Math.round(e.getBoundingClientRect().right)])
                    })""")
                    assert overflow["documentWidth"]<=width+2,(pid,width,tab,overflow)
                page.locator('[data-tab="games"]').click()
                expect(page.locator("#gamelog tr")).to_have_count(counts[pid])
                assert page.locator("#gamesPanel .scroll").evaluate("(e)=>e.scrollWidth>=e.clientWidth"),"table scrolling unavailable"
        assert not errors,errors
        browser.close()
        print(f"PASS: {len(games)} NBA games, overview, stats filters, {len(sample)} sampled player profiles, responsive 320/390/768px profiles and tabs; no JS errors")
if __name__=="__main__":
    try:
        main()
    finally:
        server.shutdown()
