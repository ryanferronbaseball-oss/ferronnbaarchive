#!/usr/bin/env python3
"""Verify the common player presentation against real archived player links."""
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SPORTS=["nba","college","college-women","nfl","cfb","college-baseball","milb","soccer","college-soccer","college-volleyball","nhl","mlb"]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_address[1]}/"
failures=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=True,args=["--no-sandbox"])
  for sport in SPORTS:
   for width in (1330,390):
    page=browser.new_page(viewport={"width":width,"height":900})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    try:
     page.goto(base+sport+"/stats.html",wait_until="domcontentloaded")
     if sport in ("nba","college","college-women"):
      row=page.locator("#rows [data-id]").first
      row.wait_for(state="attached",timeout=30000)
      from urllib.parse import quote
      href=urljoin(page.url,"player.html?id="+quote(row.get_attribute("data-id"),safe=""))
     else:
      link=page.locator('a[href*="player.html?"]').first
      link.wait_for(state="attached",timeout=30000)
      href=urljoin(page.url,link.get_attribute("href"))
     page.goto(href,wait_until="domcontentloaded")
     masthead=".mlb-profile-masthead" if sport=="mlb" else ".ca-player-masthead"
     hero=".mlb-profile-hero" if sport=="mlb" else ".ca-player-hero"
     headline=".mlb-profile-headline-stats" if sport=="mlb" else ".ca-player-headline"
     page.locator(masthead+" "+hero+" h1").wait_for(timeout=30000)
     page.locator(masthead+" "+headline+" strong").first.wait_for(timeout=30000)
     assert page.locator(masthead).count()==1,"one masthead"
     banner=page.locator(masthead+" "+hero)
     actual_bg=banner.evaluate("(e)=>({color:getComputedStyle(e).backgroundColor,image:getComputedStyle(e).backgroundImage})")
     assert actual_bg["color"]=="rgb(131, 23, 56)",f"burgundy banner background: {actual_bg}"
     assert "rgb(131, 23, 56)" in actual_bg["image"],f"burgundy gradient: {actual_bg}"
     assert banner.locator("h1").evaluate("(e)=>getComputedStyle(e).color")=="rgb(255, 255, 255)","high contrast player name"

     if sport in ("nba","college","college-women"):
      cards=page.locator("#headline .stat")
      assert cards.count()==16,"all sixteen basketball witnessed stats"
      assert cards.locator("small").all_text_contents()==["GP","GS","MPG","PPG","RPG","APG","SPG","BPG","TOPG","FG%","3P%","FT%","TS%","eFG%","PTS HI","IS HI"],"same abbreviated stat order"
      rows=cards.evaluate_all("(es)=>{const rows={};for(const e of es){const y=Math.round(e.getBoundingClientRect().top);rows[y]=(rows[y]||0)+1;}return Object.values(rows)}")
      assert rows==([8,8] if width==1330 else [2]*8),f"balanced basketball headline rows: {rows}"
     assert page.locator(masthead+" h1").inner_text().strip(),"player name"
     nav=page.locator("#profileTabs" if sport=="mlb" else ".ca-player-tabs, .ca-player-section-nav")
     assert nav.count()==1,"one profile navigation"
     page.wait_for_function("document.querySelector('.ca-standard-tab')!==null")
     tabs=nav.locator("button")
     controls=nav.locator(".ca-standard-tab")
     assert controls.count()>0,"shared profile controls"
     colors=controls.evaluate_all("(es)=>es.map(e=>({selected:e.classList.contains('active')||e.getAttribute('aria-selected')==='true',bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e).color}))")
     assert all(c["bg"]==("rgb(131, 23, 56)" if c["selected"] else "rgb(234, 246, 252)") and c["fg"]==("rgb(255, 255, 255)" if c["selected"] else "rgb(131, 23, 56)") for c in colors),f"common tab palette: {colors}"
     badges=page.locator(masthead+" .ca-standard-award:visible")
     assert all(c==["rgb(234, 246, 252)","rgb(131, 23, 56)"] for c in badges.evaluate_all("(es)=>es.map(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).color])")),"shared visible award palette"
     if tabs.count()>1:
      tabs.nth(1).click()
      assert tabs.nth(1).evaluate("(e)=>e.classList.contains('active')||e.getAttribute('aria-selected')==='true'"),"tab selects"
      tabs.first.click()
     # All full game logs must run in chronological attendance order.
     def check_dates(values,context):
      dates=page.evaluate("(values)=>values.map(v=>Date.parse(v.split(' · ')[0].trim()))",values)
      assert all(d is not None for d in dates),f"{context}: unreadable dates {values}"
      assert dates==sorted(dates),f"{context}: newest-first or mixed dates {values}"
     def check_tables(selector,context):
      tables=page.locator(selector)
      for table in tables.all():
       values=table.locator("tbody tr").evaluate_all("(rows)=>rows.filter(r=>r.cells.length>1).map(r=>r.cells[0].innerText.trim())")
       check_dates(values,context)
     if sport in ("nfl","cfb"):
      assert page.locator("#metrics .metric").count()>=2,"role-relevant headline cards"
      assert page.locator("#metrics .metric small").first.inner_text()=="GP","games first"
      assert page.locator("#fb-panel-overview").is_visible(),"overview default"
      if sport=="nfl":
       assert page.locator("#nflBioTiles .fb-bio-tile").count()==8,"NFL biography fields"
       assert page.locator("#nflWitnessTimeline .fb-bio-tile").count()==4,"witnessed timeline"
       assert page.locator("#games th",has_text="Age").count()==1,"attendance age column"
       assert page.locator("#gameLogs [data-nfl-age]").count()>0,"game log age cells"
      for tab,panel in [("Statistics","statistics"),("Games attended","attended"),("Game Log","games"),("Fantasy","fantasy")]:
       nav.get_by_role("tab",name=tab,exact=True).click()
       assert page.locator("#fb-panel-"+panel).is_visible(),f"{tab} opens its panel"
       assert page.locator("[data-fb-panel]:visible").count()==1,"only one football panel"
      check_tables("#games table","football attendance log")
      check_tables("#gameLogs table","football category logs")
      check_tables("#pprStats table","football fantasy log")
      tabs.first.click()
     elif sport=="college-volleyball":
      for table in page.locator("main table").all():
       if table.locator("thead th").first.inner_text().strip()=="Date":
        values=table.locator("tbody tr").evaluate_all("(rows)=>rows.filter(r=>r.cells.length>1).map(r=>r.cells[0].innerText.trim())")
        check_dates(values,"volleyball match log")
     else:
      nav.get_by_role("button",name="Game Log",exact=True).click()
      selectors={"nba":"#gamesPanel table","college":"#gamesPanel table","college-women":"#gamesPanel table","mlb":"#logs table","milb":"#logs table","college-baseball":"#collegePlayerLogs table","soccer":"#soccer-panel-games table","college-soccer":"#soccer-panel-games table","nhl":"#nhl-player-games table"}
      if sport in ("mlb","milb","college-baseball"):
       for side in page.locator("#profile-games [data-side]").all():
        side.click()
        check_tables(selectors[sport],sport+" "+(side.get_attribute("data-side") or "log"))
      else:
       check_tables(selectors[sport],sport+" game log")
      tabs.first.click()
     assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+3"),"viewport overflow"
     assert not errors,errors
     print(f"PASS {sport} {width}: masthead, headline, navigation and viewport",flush=True)
    except Exception as exc:
     failures.append(f"{sport} {width}: {exc}")
     print("FAIL",failures[-1],flush=True)
    finally:page.close()
  browser.close()
finally:server.shutdown()
assert not failures,"\n".join(failures)
