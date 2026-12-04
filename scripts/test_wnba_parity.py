#!/usr/bin/env python3
import json, threading
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
d=json.loads((ROOT/"wnba/data/archive.json").read_text())
assert d["import_status"]=="verified" and len(d["games"])==1 and len(d["players"])==20
g=d["games"][0]
for side in ("away","home"):
 rows=[p for p in d["players"] if p["team_id"]==g[side+"_team_id"]]
 assert len(rows)==10 and sum(p["pts"] for p in rows)==g[side+"_score"]
 assert sum(p["starter"] for p in rows)==5
 assert sum(g["periods"][side])==g[side+"_score"]
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/wnba/"
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,args=["--no-sandbox"])
  for width in (1330,390):
   page=browser.new_page(viewport={"width":width,"height":900})
   errors=[]
   page.on("pageerror",lambda e:errors.append(str(e)))
   def visit(path,selector):
    page.goto(base+path,wait_until="domcontentloaded")
    page.locator(selector).first.wait_for()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3"),path+" viewport"
   visit("index.html","#features .ca-feature")
   assert page.locator("#gameCount").inner_text()=="1"
   assert page.locator("#playerCount").inner_text()=="20"
   assert page.locator("#teamCount").inner_text()=="2"
   assert page.locator("#arenaCount").inner_text()=="1"
   assert page.locator("#boxCoverage").inner_text()=="1/1"
   assert page.locator("#yearCount").inner_text()=="1"
   page.wait_for_function("document.querySelector('#coverPhoto')?.naturalWidth>0 && !document.querySelector('#coverPhoto').hidden")
   assert page.locator("#coverPhoto").get_attribute("src")==g["photo"]
   assert page.locator("#coverPhotoPosition").inner_text()=="1 / 1"
   assert page.locator("#coverPrev").is_disabled() and page.locator("#coverNext").is_disabled()
   assert page.locator("#recentGames .nba-recent-photo img").count()==1
   assert page.locator("#features .ca-feature").count()==3
   assert page.locator("#teams .barrow").count()==2
   assert page.locator("#years .barrow").count()==1
   assert page.locator("#museumSection").is_hidden()
   assert page.locator("#games tr").count()==1
   page.locator("#search").fill("not a team")
   assert "No matching games" in page.locator("#games").inner_text()
   page.locator("#search").fill("Phoenix")
   assert "Showing 1 of 1 games." in page.locator("#showing").inner_text()
   header=page.locator("header.ca-header").bounding_box()
   cover=page.locator(".nba-feature-cover").bounding_box()
   assert abs(header["x"]-cover["x"])<=2 and abs(header["width"]-cover["width"])<=2
   print(f"PASS NBA-matched WNBA overview at {width}px",flush=True)
   visit("game.html?id=400864552",".nba-team-boxscore")
   page.wait_for_function("document.querySelector('.wnba-game-photo img')?.naturalWidth>0")
   assert page.locator(".wnba-game-photo img").get_attribute("src")==g["photo"]
   assert page.locator(".nba-team-boxscore").count()==2
   assert page.locator(".nba-team-boxscore .lineup-divider").count()==4
   assert page.locator(".nba-team-boxscore .totals").count()==2
   assert "Jonquel Jones" in page.locator(".pog").inner_text()
   assert "20.6" in page.locator(".pog").inner_text()
   assert page.get_by_role("heading",name="Quarter-by-quarter scoring").count()==1
   visit("stats.html","#rows table")
   assert page.locator("#rows tbody tr").count()==20
   page.get_by_role("tab",name="Advanced").click()
   assert "TS%" in page.locator("#rows thead").inner_text()
   page.get_by_role("tab",name="Per 36").click()
   assert "PTS/36" in page.locator("#rows thead").inner_text()
   visit("player.html?id=espn%3A2999101","#headline .stat")
   assert page.locator(".ca-player-masthead #headline .stat").count()==16
   assert page.locator(".ca-player-masthead .hero").count()==1
   assert page.locator("#name").inner_text()=="Jonquel Jones"
   assert page.locator("#headline .stat").nth(15).inner_text().endswith("20.6")
   frame=page.locator(".hero .portrait-wrap")
   assert frame.count()==1 and frame.bounding_box()["height"]>=120
   assert page.locator("#portrait").evaluate("(e)=>getComputedStyle(e).objectFit")=="contain"
   assert page.locator("#overviewTiles .tile").count()==8
   assert page.locator("#highRows tr").count()==8
   assert page.locator("#seasonRows tr").count()==1
   assert page.locator("#roleRows tr").count()==1
   page.get_by_role("tab",name="Advanced",exact=True).click()
   assert page.locator("#advancedPanel").is_visible()
   assert page.locator("#advancedTiles .tile").count()==22
   page.get_by_role("tab",name="Game Log",exact=True).click()
   assert page.locator("#gamelog tr").count()==1
   assert "Bench" in page.locator("#gamelog tr").inner_text()
   page.get_by_role("tab",name="Milestones",exact=True).click()
   assert page.locator("#milestoneTiles .tile").count()==8
   assert page.locator("#careerHonors").is_hidden()
   print(f"PASS NBA-matched WNBA player profile at {width}px",flush=True)
   visit("records.html",".panel table")
   visit("franchises.html","#frCards .fr-card")
   assert page.locator("#frCards .fr-card").count()==15
   assert "2/15" in page.locator("#frMetrics").inner_text()
   assert page.locator("#frProgress progress").count()==3
   page.locator("#frStatus").select_option("seen")
   assert page.locator("#frCards .fr-card").count()==2
   page.locator("#frStatus").select_option("unseen")
   assert page.locator("#frCards .fr-card").count()==13
   visit("team.html?id=11","#frPlayers table")
   assert page.locator("#frTitle").inner_text()=="Phoenix Mercury"
   assert page.locator("#frPlayers tbody tr").count()==10
   assert "1–0" in page.locator("#frMetrics").inner_text()
   assert "Visited" in page.locator("#frArena").inner_text()
   assert page.locator("#frPhotos .fr-photo").count()==1
   visit("team.html?id=18","#frPlayers table")
   assert "0–1" in page.locator("#frMetrics").inner_text()
   visit("team.html?id=toronto","#frDetail .fr-panel")
   page.get_by_role("heading",name="Not yet witnessed").wait_for()
   print(f"PASS WNBA franchise parity at {width}px",flush=True)
   visit("insights.html",".wnba-metrics")
   visit("college-connections.html",".panel")
   assert not errors,errors
   print(f"PASS WNBA desktop/mobile parity at {width}px",flush=True)
   page.close()
  browser.close()
finally:
 server.shutdown()
