#!/usr/bin/env python3
"""Verify women’s college basketball visual parity using real archive data."""
import csv,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
games=sorted(list(csv.DictReader((ROOT/"college-women/data/games.csv").open())),key=lambda g:(g["date"],g["id"]))
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_address[1]}/college-women/"
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,args=["--no-sandbox"])
  for width in (1330,390):
   page=browser.new_page(viewport={"width":width,"height":900})
   errors=[]
   def check_header(content):
    header=page.locator("header.ca-header").bounding_box()
    body=page.locator(content).bounding_box()
    brand=page.locator("header.ca-header .ca-logo").bounding_box()
    hub=page.locator("header.ca-header .ca-hub-link").bounding_box()
    nav=page.locator("header.ca-header .ca-nav").bounding_box()
    assert header and body and brand and hub and nav
    assert abs(header["x"]-body["x"])<=2 and abs(header["width"]-body["width"])<=2,"header aligned to content"
    assert abs(brand["y"]+brand["height"]/2-hub["y"]-hub["height"]/2)<=2,"brand and return link aligned"
    assert nav["y"]>=max(brand["y"]+brand["height"],hub["y"]+hub["height"]),"navigation below masthead"
    assert abs(nav["x"]-header["x"])<=2 and abs(nav["width"]-header["width"])<=2,"navigation aligned"
    if width>650:
     page.evaluate("window.scrollTo(0,500)")
     page.wait_for_function("Math.abs(document.querySelector('header.ca-header').getBoundingClientRect().top)<2")
     assert abs(page.locator("header.ca-header").bounding_box()["x"]-header["x"])<=2,"sticky header horizontal alignment"
     page.evaluate("window.scrollTo(0,0)")
   page.on("pageerror",lambda e:errors.append(str(e)))
   page.goto(base+"index.html",wait_until="domcontentloaded")
   page.wait_for_function("document.querySelector(\"#gameCount\").textContent !== \"—\"")
   assert page.locator("#gameCount").inner_text()==str(len(games))
   assert page.locator("#playerCount").inner_text().isdigit()
   assert page.locator("#arenaCount").inner_text()==str(len({g["arena"] for g in games}))
   assert page.locator("#nbaMuseumMembers .nba-museum-card").count()==page.evaluate("CAMuseumMembers.filter(m=>m.profileIds?.['college-women']).length")
   assert page.locator("#recentGames .game-card").count()==3
   page.locator("#coverMatchup").wait_for(state="visible")
   href=page.locator("#coverPhotoLink").get_attribute("href")
   page.locator("#coverNext").click()
   assert page.locator("#coverPhotoLink").get_attribute("href")!=href
   check_header(".nba-feature-cover")
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3"),"home viewport"
   print(f"PASS home {width}: gallery, counters, Museum, recent games",flush=True)
   page.goto(base+"game.html?id=college-women-2026-11-07",wait_until="domcontentloaded")
   page.locator(".ca-game-scorecard").wait_for()
   index=next(i for i,g in enumerate(games) if g["id"]=="college-women-2026-11-07")
   assert page.locator("#gamePosition").inner_text()==f"Game {index+1} of {len(games)}"
   assert page.locator("#gamePrev").get_attribute("href")=="?id="+games[index-1]["id"]
   assert page.locator("#gameNext").get_attribute("aria-disabled")=="true" if index==len(games)-1 else page.locator("#gameNext").get_attribute("href")=="?id="+games[index+1]["id"]
   assert page.locator(".nba-team-boxscore").count()==2
   assert page.locator(".pog").count()==1
   assert page.get_by_role("heading",name="Quarter-by-quarter scoring").count()==1
   assert "Lipscomb" in page.locator(".ca-game-score-home .ca-game-score-team").inner_text()
   assert page.locator(".nba-team-boxscore th").first.evaluate("(e)=>getComputedStyle(e).position")=="sticky"
   check_header(".ca-game-scorecard")
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3"),"game viewport"
   assert not errors,errors
   print(f"PASS game {width}: scorecard, navigation, POTG, sticky player names",flush=True)
   page.close()
  browser.close()
finally:
 server.shutdown()
