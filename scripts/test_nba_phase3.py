#!/usr/bin/env python3
"""Test expanded NBA records without disturbing the original record book."""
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
        page.goto(base+"records.html",wait_until="domcontentloaded")
        expect(page.locator("#recordTopRows tr").first).to_be_visible()
        expect(page.locator("html")).to_have_attribute("data-phase3-ready","true")
        page.locator('[data-tab="expanded"]').click()
        expect(page.locator("#expandedTab")).to_be_visible()
        expect(page.locator("#phase3Cards .p3-card")).to_have_count(21)
        r=page.evaluate("""()=>{const r=window.NBARecordExpansion.result;return {coverage:r.coverage,categories:r.categories.map(c=>({title:c.title,count:c.items.length,top:c.items[0]?.value??null})),draft:r.draft.length,career:r.career.length,rookies:r.rookies.length}}""")
        assert r["coverage"]["appearances"]==len(json.loads((ROOT/"data/player_boxscores_espn.json").read_text())),r
        assert r["coverage"]["periods"]==r["coverage"]["games"],r
        assert r["coverage"]["ages"]==r["coverage"]["appearances"],r
        assert r["coverage"]["draft"]==len({x["player_id"] for x in json.loads((ROOT/"data/player_boxscores_espn.json").read_text())}),r
        for i,c in enumerate(r["categories"]):
            page.locator("#phase3Category").select_option(str(i))
            expect(page.locator("#phase3Rows tr")).to_have_count(max(1,min(10,c["count"])))
        page.locator("#phase3DraftFilter").select_option("No. 1 pick")
        expect(page.locator("#phase3DraftRows tr").first).to_be_visible()
        assert all(x=="1" for x in page.locator("#phase3DraftRows tr td:nth-child(3)").all_text_contents())
        for tab in ("records","milestones","teams","legendary","expanded"):
            page.locator('[data-tab="'+tab+'"]').click()
            expect(page.locator("#"+tab+"Tab")).to_be_visible()
        for width in (320,390,768):
            page.set_viewport_size({"width":width,"height":844})
            page.locator('[data-tab="expanded"]').click()
            result=page.evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth})")
            assert result["scroll"]<=width+2,(width,result)
        assert not errors,errors
        browser.close()
        print("PASS",json.dumps(r),flush=True)
if __name__=="__main__":
    try:main()
    finally:server.shutdown()
