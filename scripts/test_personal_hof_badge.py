#!/usr/bin/env python3
"""Check all four NBA Museum members plus one nonmember at both widths."""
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
        for width in (1330,390):
            page=browser.new_page(viewport={"width":width,"height":900})
            for pid,slug in [("espn:110","kobe-bryant"),("espn:2779","chris-paul"),("espn:3989","blake-griffin"),("espn:91","elton-brand"),("espn:662",None)]:
                page.goto(base+"nba/player.html?id="+quote(pid,safe=""),wait_until="domcontentloaded")
                page.locator("#headline .stat").first.wait_for()
                badge=page.locator("#personalHofBadge")
                assert badge.is_visible()==bool(slug),(pid,width,"membership")
                if slug:
                    assert badge.get_attribute("href")=="../museum/index.html?player="+slug+"#exhibit"
                    b=badge.bounding_box()
                    h=page.locator(".hero").bounding_box()
                    assert b and h and 0<=h["x"]+h["width"]-b["x"]-b["width"]<=25
                    assert b["y"]-h["y"]<=25
                    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
                print(f"PASS {pid} {width}: personal Hall of Fame badge",flush=True)
            page.close()
        browser.close()
finally:
    server.shutdown()
