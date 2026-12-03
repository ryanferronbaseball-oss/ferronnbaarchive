#!/usr/bin/env python3
"""Validate franchise directory and all 30 profile routes in Chromium."""
import functools,http.server,threading,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/nba/"
def main():
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(viewport={"width":1440,"height":1000})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.route("**/*",lambda r:r.continue_() if r.request.url.startswith("http://127.0.0.1:") else r.abort())
        page.goto(base+"franchises.html",wait_until="domcontentloaded")
        expect(page.locator("#frCards .fr-card")).to_have_count(30)
        summary=page.evaluate("""()=>{const m=window.NBAFranchiseModel;return {teams:m.teams.length,games:m.games.length,seen:m.seen,home:m.homeSeen,arenas:m.currentVisited,teamGames:m.teams.reduce((n,t)=>n+t.games.length,0),rows:m.teams.reduce((n,t)=>n+t.players.length,0),issues:m.issues,clubs:m.teams.map(t=>({id:t.id,name:t.name,games:t.games.length,players:t.uniquePlayers,home:t.homeGames,current:t.currentArenaVisited}))}}""")
        assert summary["teamGames"]==2*summary["games"],summary
        assert summary["rows"]==len(json.loads((ROOT/"data/player_boxscores_espn.json").read_text())),summary
        assert not summary["issues"],summary["issues"]
        page.locator("#frStatus").select_option("unseen")
        expect(page.locator("#frCards .fr-card")).to_have_count(30-summary["seen"])
        page.locator("#frStatus").select_option("all")
        page.locator("#frSearch").fill("Clippers")
        expect(page.locator("#frCards .fr-card")).to_have_count(1)
        page.locator("#frCards .fr-card h3 a").click()
        expect(page.locator("#frTitle")).to_have_text("LA Clippers")
        for team in summary["clubs"]:
            page.goto(base+"team.html?id="+team["id"],wait_until="domcontentloaded")
            expect(page.locator("#frTitle")).to_have_text(team["name"])
            if team["games"]:
                expect(page.locator("#frGames tbody tr")).to_have_count(team["games"])
                expect(page.locator("#frCoachCoverage")).to_have_text(f'{team["games"]}/{team["games"]} verified assignments')
                expect(page.locator("#frPlayers tbody tr")).to_have_count(min(10,team["players"]))
                expect(page.locator("#frSplits tbody tr")).to_have_count(3)
                expect(page.locator("#frLeaders .fr-metric")).to_have_count(6)
            else:
                expect(page.get_by_role("heading",name="Not yet witnessed")).to_be_visible()
        for width in (320,390,768):
            page.set_viewport_size({"width":width,"height":844})
            for path in ("franchises.html","team.html?id=12","team.html?id=30","team.html?id=6"):
                page.goto(base+path,wait_until="domcontentloaded")
                expect(page.locator("html")).to_have_attribute("data-fr-ready","true")
                result=page.evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth})")
                assert result["scroll"]<=width+2,(path,result)
        assert not errors,errors
        browser.close()
        print("PASS: 30 franchises; all profile links, totals, filters and responsive widths",flush=True)
        print(json.dumps({k:v for k,v in summary.items() if k!="clubs"}))
if __name__=="__main__":
    try:main()
    finally:server.shutdown()
