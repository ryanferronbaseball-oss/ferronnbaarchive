#!/usr/bin/env python3
"""Verify all registered Museum player profiles at desktop and mobile widths."""
import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_address[1]}/"
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--no-sandbox"])
        page=browser.new_page()
        page.goto(base+"museum/index.html",wait_until="domcontentloaded")
        page.wait_for_function("Array.isArray(window.CAMuseumMembers)")
        members=page.evaluate("window.CAMuseumMembers")
        page.close()
        cases=[(sport,pid,m["slug"]) for m in members for sport,pid in m["profileIds"].items()]
        assert len({(sport,pid) for sport,pid,_ in cases})==len(cases)
        assert all(m["profileIds"] for m in members)
        combined={(l["sport"],l["id"]) for p in json.loads((ROOT/"players/data/combined.json").read_text())["players"] for l in p["levels"]}
        failures=[]
        for width in (1330,390):
            page=browser.new_page(viewport={"width":width,"height":900})
            for sport,pid,slug in cases:
                try:
                    page.goto(base+sport+"/player.html?id="+quote(pid,safe=""),wait_until="domcontentloaded")
                    if page.evaluate("location.pathname").endswith("/players/index.html") or (sport,pid) in combined:
                        # Combined profile (seen at several levels): the badge sits with the header tags.
                        page.locator('.mlb-profile-masthead a.ca-personal-hof[href="../museum/index.html?player='+slug+'#exhibit"]').wait_for(state="visible",timeout=30000)
                        print(f"PASS {sport} {pid} {width}: combined profile Hall of Fame badge",flush=True)
                        continue
                    badge=page.locator("#personalHofBadge")
                    badge.wait_for(state="visible",timeout=30000)
                    assert badge.count()==1
                    assert badge.get_attribute("href")=="../museum/index.html?player="+slug+"#exhibit"
                    b=badge.bounding_box()
                    h=page.locator(".ca-personal-hof-member").bounding_box()
                    assert b and h and -1<=h["x"]+h["width"]-b["x"]-b["width"]<=26
                    assert -1<=b["y"]-h["y"]<=26
                    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
                    print(f"PASS {sport} {pid} {width}: personal Hall of Fame badge",flush=True)
                except Exception as e:
                    failures.append(f"{sport} {pid} {width}: {e}")
            page.goto(base+"nba/player.html?id=espn%3A662",wait_until="domcontentloaded")
            page.locator("#headline .stat").first.wait_for()
            assert not page.locator("#personalHofBadge").count()
            page.close()
        browser.close()
        assert not failures, "\n".join(failures)
finally:
    server.shutdown()
