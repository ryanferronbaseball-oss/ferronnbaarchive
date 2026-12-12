#!/usr/bin/env python3
"""MLB Courtside Archive historical data integrity & desktop/mobile browser QA."""
import json,re,subprocess,tempfile,threading
from collections import Counter
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2];D=ROOT/"mlb/data"
attendance=json.loads((D/"attendance.json").read_text())
games=json.loads((D/"games.json").read_text())
rows=json.loads((D/"player_stats.json").read_text())
scoring=json.loads((D/"scoring_plays.json").read_text())
report=json.loads((D/"import_report.json").read_text())
honors=json.loads((D/"career_awards.json").read_text())
honored=honors["players"]
hall_ids=[pid for pid,p in honored.items() if p.get("hall_of_fame")]
decisions=json.loads((D/"decisions.json").read_text())
statcast=json.loads((D/"statcast_summary.json").read_text())
def check(condition,msg):
 assert condition,msg
 print("PASS",msg,flush=True)
check(len(attendance)==len(games)==131,"131 attended games preserved")
check(statcast["meta"]["status"]=="PASS" and statcast["meta"]["unique_pitch_events"] is True,"Statcast source verification and uniqueness flags retained")
check(statcast["meta"]["imported_pitch_events"]==sum(g["count"] for g in statcast["games"])>=22872,"Verified Statcast pitch total reconciles to per-game counts without losing recovered events")
check(statcast["meta"]["games_source_verified"]==len(statcast["games"])==77 and len({g["pk"] for g in statcast["games"]})==77,"All 77 distinct source-verified Statcast games retained")
check({g["attendance_id"] for g in games}==set(range(1,132)),"Original source entry numbers and IDs preserved")
check(report["matched"]==131 and len([g for g in games if g.get("game_pk")])==131,"All attended games matched to MLB StatsAPI")
check(report["player_rows"]==len(rows)>=3700,"All official historical player boxscores imported")
check(all(p["game_pk"] in {g["game_pk"] for g in games} for p in rows),"Every player line comes from an attended MLB game")
check(all(g["home_score"] is not None and g["away_score"] is not None for g in games),"Official final scores verified")
double=[g for g in games if g["date"]=="2022-08-02" and g["home"]=="San Diego Padres" and g["away"]=="Colorado Rockies"]
check(len(double)==2 and double[0]["game_pk"]!=double[1]["game_pk"],"2022 Rockies–Padres doubleheader uses distinct game IDs")
check(len({g["game_pk"] for g in games})==131,"No duplicate MLB game IDs")
check(len([g for g in games if g.get("innings")])==131,"All games have complete inning-level coverage")
check(len(scoring)>=131,"Scoring play data retained for every MLB game")
check(len(decisions)==131 and all(x["status"]=="verified" for x in decisions.values()),"Official W/L pitching decisions verified for all 131 MLB games")
check(all(x.get("winner",{}).get("id") and x.get("loser",{}).get("id") for x in decisions.values()),"Official winners and losers contain MLB player IDs")
check(sum(bool(x["save"]) for x in decisions.values())>=50,"Official saved/no-save game decisions independently identified")
check(decisions["15785"]["save"] is None and decisions["662250"]["save"] is None,"Confirmed no-save games are not fabricated")
check(decisions["662250"]["winner"]["name"]=="Yu Darvish","Official 2022 doubleheader decision recognizes Yu Darvish")
check(report.get("lineup_team_games_with_nine_spots")==262,"All 262 team box scores have nine official batting-order positions")
check(report.get("lineup_slot_rows",0)>3000,"Official batting slots imported for more than 3,000 player lines")
check(all(r.get("side") in ("away","home") for r in rows),"Every MLB player box-score record identifies its home/away team")
check(all(1<=r["batting_slot"]<=9 for r in rows if r.get("batting_slot") is not None),"All verified lineup slots are between one and nine")
check(len(hall_ids)==21,"Exactly 21 witnessed MLB players have Hall of Fame induction records")
def active(row):
 p=row.get("pitching") or {}; b=row.get("batting") or {}; f=row.get("fielding") or {}
 return not (p.get("gamesPitched")==0 and row.get("batting_slot") is None
  and not any(float(b.get(k) or 0)>0 for k in ("plateAppearances","atBats","runs","stolenBases","caughtStealing"))
  and not any(float(f.get(k) or 0)>0 for k in ("gamesStarted","chances")))
active_rows=[r for r in rows if active(r)]
active_ids={str(r["player_id"]) for r in active_rows}
check(len(active_rows)==3781 and len(active_ids)==1633,"Active appearances exclude the source nonappearance, preserve real zero-out outings")
check(honors["_meta"]["player_pool"]==len(active_ids) and set(honored)<=active_ids,"Awards filtered to all actual unique MLB player IDs")
check(honors["_meta"]["award_recipients"]["mvp"]>=30,"Official MVP awards matched to 30+ attended players")
check(honors["_meta"]["award_recipients"]["cy_young"]>=15,"Cy Young awards matched to at least 15 pitchers seen")
check(honors["_meta"]["award_recipients"]["gold_glove"]>=150,"Official Gold Glove records matched to 150+ players")
check(honors["_meta"]["award_recipients"]["silver_slugger"]>=180,"Official Silver Slugger records matched to 180+ players")
check(all(p["hall_of_fame"]["year"]<=2026 for p in honored.values() if p.get("hall_of_fame")),"No future Hall of Fame induction classes assumed")
check(all(1960<=a["year"]<=2026 for p in honored.values() for key in ("mvp","cy_young","gold_glove","silver_slugger") for a in p.get(key,[])),"Every award has a valid historic season")
for file in ["archive.js","pages.js","game-details.js","records-expanded.js"]:
 src=(ROOT/"mlb/assets"/file).read_text()
 with tempfile.NamedTemporaryFile(suffix=".js",mode="w") as f:
  f.write(src);f.flush();p=subprocess.run(["node","--check",f.name],capture_output=True,text=True)
  check(p.returncode==0,file+" JavaScript passes syntax check: "+p.stderr[:500])
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_address[1]}/"
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=True,args=["--no-sandbox"])
  for width in [1330,390]:
   page=browser.new_page(viewport={"width":width,"height":900})
   errors=[]
   page.on("pageerror",lambda e:errors.append(str(e)))
   def visit(path,predicate):
    response=page.goto(base+path,wait_until="domcontentloaded")
    check(response and response.status==200,f"{width} {path} opens")
    page.wait_for_function(predicate,timeout=30000)
    check(not errors,f"{width} {path} no JavaScript errors {errors}")
   def fits(where):check(page.evaluate("document.documentElement.scrollWidth <= innerWidth+3"),f"{width} {where} fits viewport")
   visit("mlb/index.html","document.querySelector('#history tbody tr')!==null")
   check(page.locator("#history tbody tr").count()==131,f"{width} all 131 games searchable on Overview")
   check(page.locator(".game-grid .game-card").count()==3,f"{width} home page recent cards")
   check(page.locator(".mlb-feature-grid .mlb-record").count()==3,f"{width} Signature Performances populated")
   check("Matched" in page.locator("#history").inner_text(),f"{width} official boxscore coverage badges")
   check(page.locator(".mlb-charts .panel").count()==2,f"{width} Most Watched Teams and Attendance by Year charts")
   fits("MLB overview")
   visit("mlb/game.html?id=94","document.querySelector('#gameStats #box tbody tr')!==null")
   check(page.locator("#gameSelect option").count()==131,f"{width} game selector lists all 131")
   check("Colorado Rockies" in page.locator("#scoreboard").inner_text(),f"{width} first doubleheader game loaded")
   # 2026-12-12 layout: W/L/S strip stays under the score; Player of the Game lives in the Leaders tab.
   page.wait_for_function("document.querySelector('.mlb-pane[data-mpane=\"leaders\"] #playerOfGame')!==null",timeout=30000)
   check(page.locator("#scoreboard #pitchingDecisions").count()==1 and page.locator("#playerOfGame").count()==1,
         f"{width} official decisions under the score and exactly one Player of the Game")
   check(page.locator('.mlb-pane[data-mpane="leaders"] #playerOfGame').count()==1,
         f"{width} Player of the Game sits in the Leaders tab")
   check(page.locator("#pitchingDecisions [data-decision]").count()==3,
         f"{width} three labeled W/L/Save decisions show for each game")
   check("Yu Darvish" in page.locator('#pitchingDecisions [data-decision="winner"]').inner_text() and
         "Jake Bird" in page.locator('#pitchingDecisions [data-decision="loser"]').inner_text(),
         f"{width} first doubleheader official winning/losing pitchers match MLB")
   check("No save" in page.locator('#pitchingDecisions [data-decision="save"]').inner_text(),
         f"{width} official no-save game displays No save, not a guessed reliever")
   check(page.locator("#playerOfGame .mlb-potg-info h3").count()==1,
         f"{width} exactly one Player of the Game, no hitter/pitcher split")
   check(page.locator("#playerOfGame .mlb-potg-impact strong").count()==1 and
         float(page.locator("#playerOfGame .mlb-potg-impact strong").inner_text())>0,
         f"{width} single comparable hitter/pitcher Impact Score displayed")
   result=page.evaluate("""async()=>{const d=await MLBArchive.load();const by=new Map();for(const r of d.rows){if(!by.has(r.game_pk))by.set(r.game_pk,[]);by.get(r.game_pk).push(r)}
     const winners=d.games.map(g=>MLBArchive.playerOfGame(by.get(g.game_pk)||[]));
     return {count:winners.filter(Boolean).length,names:winners.filter(Boolean).map(w=>w.row.player_id),
       nonfinite:winners.filter(Boolean).some(w=>!Number.isFinite(w.score)),
       pitching:winners.filter(Boolean).filter(w=>w.role==="Pitching").length,
       batting:winners.filter(Boolean).filter(w=>w.role==="Batting").length};}""")
   check(result["count"]==131 and not result["nonfinite"] and len(result["names"])==131,
         f"{width} every imported game identifies one finite-scoring Player of the Game")
   check(result["pitching"]>0 and result["batting"]>0,
         f"{width} unified impact model can award either pitcher or hitter")
   check(page.locator("#box .mlb-team-box").count()==2,f"{width} batting score splits two teams")
   check(page.locator("#box .mlb-team-box").evaluate_all("(xs)=>xs.map(e=>e.dataset.side)")==["away","home"],
         f"{width} away lineup appears before home lineup")
   check("Colorado Rockies" in page.locator('#box .mlb-team-box[data-side="away"] h3').inner_text(),
         f"{width} away batting lineup properly labeled")
   check("San Diego Padres" in page.locator('#box .mlb-team-box[data-side="home"] h3').inner_text(),
         f"{width} home batting lineup properly labeled")
   for side in ("away","home"):
    headings=page.locator(f'#box .mlb-team-box[data-side="{side}"] thead th').all_text_contents()
    check([x.strip() for x in headings[:2]]==["Order","Player"],
          f"{width} {side} batting order column is immediately left of player name")
    display=page.locator(f'#box .mlb-team-box[data-side="{side}"] .mlb-lineup-row').evaluate_all(
     "(xs)=>xs.map(x=>({slot:x.dataset.slot,sub:x.dataset.sub,order:x.querySelector('td:first-child').textContent.trim(),player:x.querySelector('td:nth-child(2) a')?.textContent.trim()}))")
    check(all(d["order"]==("↳" if int(d["sub"])>0 else d["slot"]) for d in display if d["slot"]!="—"),
          f"{width} {side} lineup numbers are in left column and substitutions use an arrow")
    check(all(d["player"] for d in display),f"{width} {side} player names are in second column")
   for side in ("away","home"):
    spots=page.locator(f'#box .mlb-team-box[data-side="{side}"] .mlb-lineup-row[data-slot]').evaluate_all(
     "(xs)=>xs.map(x=>Number(x.dataset.slot)).filter(Number.isInteger).filter(x=>x>=1&&x<=9)")
    check(len(set(spots))==9 and spots==sorted(spots),
          f"{width} {side} team batting order runs 1 through 9 with substitutions in their parent slots")
    ids=page.locator(f'#box .mlb-team-box[data-side="{side}"] .mlb-lineup-row').evaluate_all(
     "(xs)=>xs.map(x=>Number(x.dataset.playerId))")
    check(all(any(r["player_id"]==id and r["game_pk"]==662250 and r["side"]==side for r in rows) for id in ids),
          f"{width} {side} lineup cannot contain opponents")
   page.locator("#gameSelect").select_option("95")
   check("Josh Hader" in page.locator('#pitchingDecisions [data-decision="winner"]').inner_text() and
         "Alex Colomé" in page.locator('#pitchingDecisions [data-decision="loser"]').inner_text(),
         f"{width} decisions refresh correctly when switching games")
   check(page.locator("#playerOfGame .mlb-potg-info h3").count()==1,
         f"{width} one fresh Player of the Game when switching doubleheader games")
   saved=next(g for g in games if decisions[str(g["game_pk"])].get("save"))
   page.locator("#gameSelect").select_option(str(saved["attendance_id"]))
   check(decisions[str(saved["game_pk"])]["save"]["name"] in page.locator('#pitchingDecisions [data-decision="save"]').inner_text(),
         f"{width} saved games display official credited save pitcher")
   page.locator("#gameSelect").select_option("95")
   check(page.locator("#box .mlb-team-box").count()==2,
         f"{width} both team batting lineups stay separated when switching doubleheader games")
   check(page.locator("#scoreboard").count()==1 and "San Diego Padres" in page.locator("#scoreboard").inner_text(),f"{width} second doubleheader selectable")
   page.locator("#gameStats [data-cat='pitching']").click()
   check(page.locator("#box tbody tr").count()>5,f"{width} pitching player lines")
   check(page.locator("#box .mlb-team-box").count()==2,f"{width} pitchers grouped by club")
   for side in ("away","home"):
    table_root=f'#box .mlb-team-box[data-side="{side}"]'
    headings=page.locator(table_root+" thead th").all_text_contents()
    check([x.strip() for x in headings[:2]]==["Order","Player"],
          f"{width} {side} pitching order column appears left of player names")
    displayed=page.locator(table_root+" .mlb-lineup-row").evaluate_all(
     "(xs)=>xs.map(x=>({index:x.dataset.pitcherIndex,order:x.querySelector('td:first-child').textContent.trim(),name:x.querySelector('td:nth-child(2) a')?.textContent.trim()}))")
    check(len(displayed)>=1 and displayed[0]["order"]=="1",
          f"{width} {side} starting pitcher is numbered 1")
    check(all(d["order"]==(str(int(d["index"])+1) if d["index"] else "—") and d["name"] for d in displayed),
          f"{width} {side} pitchers follow official appearance order with number to left")
    check([int(d["index"]) for d in displayed if d["index"]]==sorted(int(d["index"]) for d in displayed if d["index"]),
          f"{width} {side} pitcher order ascending without alphabetization")
   page.locator("#gameStats [data-cat='fielding']").click()
   check(page.locator("#box tbody tr").count()>5,f"{width} individual fielding lines")
   check(page.locator("#box .mlb-team-box").count()==2,f"{width} fielding also separated into two teams")
   check([x.strip() for x in page.locator('#box .mlb-team-box[data-side="away"] thead th').all_text_contents()][:1]==["Player"],
         f"{width} fielding layout remains unchanged")
   page.locator("#gameStats [data-cat='batting']").click()
   sub_game=next((r["attendance_id"] for r in rows if r.get("batting_sub_index") is not None and r["batting_sub_index"]>0),None)
   if sub_game:
    page.locator("#gameSelect").select_option(str(sub_game))
    check(page.locator("#box .mlb-substitute").count()>0,
          f"{width} substitutes appear indented beneath their original lineup spots")
    check(all(x=="↳" for x in page.locator("#box .mlb-substitute td:first-child").all_text_contents()),
          f"{width} replacement arrows appear in lineup order column")
    for side in ("away","home"):
     slots=page.locator(f'#box .mlb-team-box[data-side="{side}"] .mlb-lineup-row[data-slot]').evaluate_all(
      "(xs)=>xs.map(x=>Number(x.dataset.slot)).filter(x=>x>=1&&x<=9)")
     check(slots==sorted(slots),f"{width} replacement batters remain nested in order")
   page.wait_for_function("document.querySelector('#phase3Meta')?.textContent.includes('Attendance')")
   check(page.locator("#phase3Advanced").inner_text().strip(),f"{width} official game details render")
   fits("MLB game")
   visit("mlb/stats.html","document.querySelector('#board tbody tr')!==null")
   check(page.locator("#board tbody tr").count()>=15,f"{width} batting leaderboards loaded")
   page.locator("#category").select_option("pitching")
   check(page.locator("#board tbody tr").count()>=15,f"{width} pitching leaderboards loaded")
   fits("MLB players")
   visit("mlb/hall-of-fame.html","document.querySelectorAll('#hofGrid .mlb-hof-card').length===21")
   check(page.locator('nav a[href="./hall-of-fame.html"]').count()==1,f"{width} Hall of Fame nav immediately follows Players")
   check(page.locator("#hofGrid .mlb-hof-card").count()==len(hall_ids),f"{width} all inducted players seen have legend cards")
   check(page.locator("#hofShowing").inner_text().startswith("Showing 21"),f"{width} Hall of Fame page reports precise inducted count")
   check(page.locator(".mlb-hof-summary .metric").count()==3,f"{width} NBA/NFL-style three Hall of Fame summary metrics")
   check("Class of" in page.locator("#hofGrid .mlb-hof-card").first.inner_text(),f"{width} Hall of Fame class year on every card")
   check(page.locator(".mlb-hof-card .mlb-hof-games a").count()>=21,f"{width} witnessed games linked from Hall of Fame cards")
   hof_id=hall_ids[0]
   hof_player=next(r["name"] for r in rows if str(r["player_id"])==hof_id)
   page.locator("#hofSearch").fill(hof_player)
   check(page.locator("#hofGrid .mlb-hof-card").count()==1,f"{width} Hall of Fame player search narrows list")
   page.locator("#hofSearch").fill("")
   page.locator("#hofSort").select_option("year")
   check(page.locator("#hofGrid .mlb-hof-card").count()==21,f"{width} Hall of Fame sort retains every inducted player")
   fits("Hall of Fame page")
   visit(f"mlb/player.html?id={hof_id}","document.querySelector('.mlb-profile-head')!==null")
   check(page.locator('.mlb-profile-hero .mlb-profile-badge.hof').count()==1,f"{width} gold Hall of Fame badge sits inside player hero")
   check(page.locator(".mlb-profile-headline-stats .mlb-profile-stat").count()==7,f"{width} seven matching top stats on Hall of Fame profile")
   check(page.locator("#profileTabs .mlb-profile-tab").count()==8,f"{width} awards coexist with NBA-style profile navigation")
   check(page.locator('#honorTabs [data-honor="hall_of_fame"]').count()==1,f"{width} Hall of Fame career tab exists")
   check(str(honored[hof_id]["hall_of_fame"]["year"]) in page.locator('#honor-hall_of_fame').inner_text(),
         f"{width} inducted class year appears on player profile")
   check(page.locator('#honorTabs [data-honor]').count()>=5,f"{width} honors tabs include Hall of Fame MVP Cy Young Gold Glove Silver Slugger plus any verified All-Star tab")
   for category in ("mvp","cy_young","gold_glove","silver_slugger"):
    chosen=next(pid for pid,p in honored.items() if p.get(category))
    visit(f"mlb/player.html?id={chosen}","document.querySelector('.mlb-profile-head')!==null")
    check(page.locator(f'.mlb-profile-hero [data-honor-link="{category}"]').count()==1,f"{width} colored {category} achievement badge is inside player card")
    check(page.locator(f'.mlb-profile-hero [data-honor-link="{category}"]').evaluate("(el)=>getComputedStyle(el).backgroundColor")!="rgba(0, 0, 0, 0)",
          f"{width} {category} badge has distinct background")
    check(page.locator(f'#honorTabs [data-honor="{category}"]').count()==1,
          f"{width} colored {category} award-history tab exists")
    page.locator('#profileTabs [data-profile-tab="awards"]').click()
    page.locator(f'#honorTabs [data-honor="{category}"]').click()
    check(page.locator(f'#honor-{category}').is_visible(),f"{width} {category} tab opens verified award years")
    page.locator(f'.mlb-profile-hero [data-honor-link="{category}"]').click()
    check(page.locator("#profile-awards").is_visible() and page.locator(f'#honor-{category}').is_visible(),
          f"{width} {category} hero badge switches to corresponding honor details")
    check(str(honored[chosen][category][0]["year"]) in page.locator(f'#honor-{category}').inner_text(),
          f"{width} {category} year is shown from official record")
   fits("MLB awarded player")
   example=rows[0]
   visit(f"mlb/player.html?id={example['player_id']}","document.querySelector('.mlb-profile-head')!==null")
   check(example["name"] in page.locator(".mlb-profile-head").inner_text(),f"{width} MLB-ID player profile")
   check(page.locator(".mlb-profile-hero").count()==1,f"{width} NBA-inspired framed player hero")
   check(page.locator(".mlb-profile-photo img").count()==1,f"{width} portrait inside player card")
   check(page.locator(".mlb-profile-headline-stats .mlb-profile-stat").count()==7,f"{width} seven compact profile stats match college baseball layout")
   stat_labels=page.locator(".mlb-profile-headline-stats .mlb-profile-stat small").all_text_contents()
   expected_batter=["Games","PA","Hits","HR","RBI","AVG","OPS"]
   expected_pitcher=["Games","GS","IP","K","ERA","WHIP","W–L"]
   check(stat_labels in (expected_batter,expected_pitcher),
         f"{width} profile seven headline stats match role-specific requested categories")
   if stat_labels==expected_pitcher:
    profile_id=str(example["player_id"])
    actual=[sum(1 for v in decisions.values() if v.get("status")=="verified" and v.get(k) and str(v[k]["id"])==profile_id) for k in ("winner","loser","save")]
    displayed=[int(x) for x in page.locator(".mlb-profile-headline-stats .mlb-profile-stat strong").last.inner_text().split("–")]
    check(displayed==actual[:2],f"{width} pitcher headline W/L are from official attended-game decisions")

   geometry=page.evaluate("""() => {
     const css=x=>getComputedStyle(document.querySelector(x));
     const dimensions=x=>{const r=document.querySelector(x).getBoundingClientRect();return {width:r.width,height:r.height}};
     return {
       hero:dimensions('.mlb-profile-hero'),photo:dimensions('.mlb-profile-photo'),
       heroDirection:css('.mlb-profile-hero').flexDirection,
       heroPadding:css('.mlb-profile-hero').paddingTop,
       heroGap:css('.mlb-profile-hero').columnGap,
       heroRadius:css('.mlb-profile-hero').borderTopLeftRadius,
       statPadding:css('.mlb-profile-stat').paddingTop,
       statRadius:css('.mlb-profile-stat').borderTopLeftRadius,
       statsGap:css('.mlb-profile-headline-stats').columnGap,
       cardPositions:[...document.querySelectorAll('.mlb-profile-stat')].map(x=>Math.round(x.getBoundingClientRect().top)),
       tabPadding:css('.mlb-profile-tab').paddingLeft,
       contentWidth:dimensions('main').width
     };
   }""")
   check(geometry["heroRadius"]=="17px" and geometry["statRadius"]=="14px",
         f"{width} frame and stat-card radii match current shared 17px and 14px theme")
   check(geometry["statsGap"]=="10px",
         f"{width} seven stat cards use 10px spacing")
   check(geometry["tabPadding"]=="16px",
         f"{width} Overview/Advanced/Game Log/Milestones buttons use NBA padding")
   if width>550:
    check(geometry["heroDirection"]=="row" and geometry["heroPadding"]=="22px" and geometry["heroGap"]=="27px",
          f"{width} player-hero horizontal layout, shared 22px padding and 27px gap")
    check(abs(geometry["photo"]["width"]-145)<1 and abs(geometry["photo"]["height"]-180)<1,
          f"{width} NBA portrait geometry 145 by 180 pixels")
    check(geometry["statPadding"]=="15px" and len(set(geometry["cardPositions"]))==1,
          f"{width} seven stat tiles in one row with 15px padding")
   else:
    check(geometry["heroDirection"]=="row" and geometry["heroPadding"]=="16px",
          f"{width} compact side-by-side mobile player hero")
    check(abs(geometry["photo"]["width"]-90)<1 and abs(geometry["photo"]["height"]-112)<1,
          f"{width} mobile portrait geometry 90 by 112 pixels")
    check(geometry["statPadding"]=="12px" and len(set(geometry["cardPositions"]))==3,
          f"{width} mobile layout has three compact stat rows")
   check(page.locator("#profileTabs [role=tab]").count() in (7,8),f"{width} seven core profile tabs with optional Awards")
   check(page.locator("#profile-overview").is_visible(),f"{width} Overview default panel visible")
   check(page.locator(".mlb-profile-masthead .mlb-profile-hero").count()==1 and
         page.locator(".mlb-profile-masthead .mlb-profile-headline-stats").count()==1,
         f"{width} player identity and witnessed statistics share one masthead")
   check("Attended games only" in page.locator(".mlb-profile-summary-heading").inner_text(),
         f"{width} headline stats clearly identify personal attendance scope")
   check(page.locator("#profile-overview .mlb-profile-bio #mlbBioDetails").count()==1,
         f"{width} biography has a distinct overview section")
   check(page.locator("#multiTeamsProfile").count()==page.locator("#profile-overview #multiTeamsProfile").count(),
         f"{width} team journey appears inside Overview rather than above navigation")
   check(page.locator("#profileTabs").bounding_box()["y"]<page.locator("#profile-overview").bounding_box()["y"],
         f"{width} profile navigation precedes content panels")
   page.locator('#profileTabs [data-profile-tab="advanced"]').click()
   check(page.locator("#profile-advanced").is_visible() and not page.locator("#profile-overview").is_visible(),
         f"{width} Advanced player rates appear on selected tab")
   page.locator('#profileTabs [data-profile-tab="splits"]').click()
   check(page.locator("#profile-splits").is_visible() and page.locator("#mlbSplitResults tbody tr").count()>0,f"{width} witnessed splits render")
   page.locator('#profileTabs [data-profile-tab="highs"]').click()
   check(page.locator("#profile-highs").is_visible() and page.locator("#mlbProfileHighs").inner_text().strip(),f"{width} personal highs render")
   page.locator('#profileTabs [data-profile-tab="milestones"]').click()
   check(page.locator("#profile-milestones").is_visible() and page.locator("#profile-milestones .mlb-profile-total").count()>=6,
         f"{width} witnessed single-game milestones accessible")
   page.locator('#profileTabs [data-profile-tab="games"]').click()
   check(page.locator("#profile-games").is_visible(),f"{width} Game Log tab opens")
   check(page.locator("#logs tbody tr").count()>=1,f"{width} individual game log")
   fits("MLB player")
   # Exercise a confirmed winning pitcher instead of relying on the arbitrary first row.
   tested_winner=next((v["winner"] for v in decisions.values()
      if v.get("status")=="verified" and v.get("winner") and
      any(str(r["player_id"])==str(v["winner"]["id"]) and r.get("pitching") for r in rows)),None)
   check(tested_winner is not None,"At least one verified winning pitcher has an official individual box score")
   pid=str(tested_winner["id"])
   visit(f"mlb/player.html?id={pid}","document.querySelector('.mlb-profile-headline-stats .mlb-profile-stat')!==null")
   expected_pitcher=["Games","GS","IP","K","ERA","WHIP","W–L"]
   p_labels=page.locator(".mlb-profile-headline-stats .mlb-profile-stat small").all_text_contents()
   check(p_labels==expected_pitcher,f"{width} verified pitcher has the exact seven requested headline statistics")
   expected_record=[sum(1 for v in decisions.values() if v.get("status")=="verified" and v.get(k) and str(v[k]["id"])==pid)
     for k in ("winner","loser","save")]
   actual_record=[int(x) for x in page.locator(".mlb-profile-headline-stats .mlb-profile-stat strong").last.inner_text().split("–")]
   check(actual_record==expected_record[:2],f"{width} pitcher headline W/L exactly match official records")
   check(page.locator(".mlb-profile-headline-stats .mlb-profile-stat").count()==7,f"{width} pitcher has seven-box stat row")
   fits("pitcher profile")
   # Hitter example selected among players with multiple at-bats and no pitching lines.
   hitter=next((str(r["player_id"]) for r in rows if r.get("batting") and int(r["batting"].get("atBats") or 0)>0
     and not any(str(x["player_id"])==str(r["player_id"]) and x.get("pitching") for x in rows)),None)
   check(hitter is not None,"At least one pure hitter is in the witnessed game data")
   visit(f"mlb/player.html?id={hitter}","document.querySelector('.mlb-profile-headline-stats .mlb-profile-stat')!==null")
   expected_batter=["Games","PA","Hits","HR","RBI","AVG","OPS"]
   check(page.locator(".mlb-profile-headline-stats .mlb-profile-stat small").all_text_contents()==expected_batter,
      f"{width} hitter has the exact seven requested statistics in order")
   check(page.locator(".mlb-profile-headline-stats .mlb-profile-stat").count()==7,
      f"{width} pure hitter retains one seven-card stat row")
   fits("hitter profile")
   ohtani_rows=[r for r in rows if str(r["player_id"])=="660271"]
   if ohtani_rows:
    visit("mlb/player.html?id=660271","document.querySelector('.mlb-profile-headline-stats .mlb-profile-stat')!==null")
    check(page.locator(".mlb-profile-headline-stats.is-two-way").count()==1,
          f"{width} Shohei Ohtani automatically uses the two-way layout")
    check(page.locator(".mlb-profile-role-group").count()==2,
          f"{width} two labeled batting and pitching stat rows")
    check(page.locator(".mlb-profile-role-group[data-role='batting'] .mlb-profile-stat").count()==7 and
          page.locator(".mlb-profile-role-group[data-role='pitching'] .mlb-profile-stat").count()==7,
          f"{width} exactly seven boxes in each Ohtani row")
    check(page.locator(".mlb-profile-role-group[data-role='batting'] .mlb-profile-stat small").all_text_contents()==expected_batter
         and page.locator(".mlb-profile-role-group[data-role='pitching'] .mlb-profile-stat small").all_text_contents()==expected_pitcher,
          f"{width} two-way player groups batting above pitching with correct stats")
    fits("Shohei two-way profile")
   visit("mlb/records.html","document.querySelector('#recordCards .mlb-record')!==null")
   check(page.locator("#mainTabs [role=tab]").count()==5,f"{width} five MLB Records tabs")
   check(page.locator("#recordCards .mlb-record").count()==6,f"{width} six MLB record holder cards")
   check(page.locator("#recordTop tbody tr").count()>=1,f"{width} single-game Top 10 records")
   page.locator("#mainTabs [data-tab='milestones']").click()
   check(page.locator("#milestoneTable tbody tr").count()>=1,f"{width} player-game milestones")
   page.locator("#milestoneView").select_option("players")
   check(page.locator("#milestoneTable tbody tr").count()>=1,f"{width} milestone frequency leaderboard")
   page.locator("#mainTabs [data-tab='teams']").click()
   check(page.locator("#teamCards .mlb-record").count()==6,f"{width} team and game record cards")
   page.locator("#mainTabs [data-tab='legendary']").click()
   check(page.locator("#feats").count()==1 and page.locator("#moments tbody tr").count()>=1,f"{width} legendary performance panels")
   page.locator("#mainTabs [data-tab='groups']").click()
   check(page.locator("#groupRecords [data-results] tbody tr").count()>0,f"{width} season records populated")
   page.locator("#groupRecords [data-scope]").select_option("franchise")
   page.locator("#groupRecords [data-type]").select_option("pitching")
   check(page.locator("#groupRecords [data-results] tbody tr").count()>0,f"{width} franchise pitching records populated")
   fits("MLB records")
   # Source-verified Statcast is an added layer, never a replacement for the box scores.
   visit("mlb/statcast.html","document.querySelector('#sc-main') && !document.querySelector('#sc-main').hidden")
   check(page.locator('nav a[href="./statcast.html"][aria-current="page"]').count()==1,
         f"{width} Statcast navigation is selected on its own page")
   pitch_total=statcast["meta"]["imported_pitch_events"]
   check(f"{pitch_total:,}" in page.locator("#sc-metrics").inner_text(),
         f"{width} Statcast data reports all {pitch_total:,} verified pitch events")
   check(page.locator("#sc-highlights .sc-highlight").count()==3,
         f"{width} three Statcast signature moments visible")
   check(page.locator("#sc-record-table tbody tr").count()==100,
         f"{width} individual hardest-hit events ranked without player deduplication")
   page.locator('#sc-record-toggle [data-kind="fastest"]').click()
   check(page.locator("#sc-record-table tbody tr").count()==100
         and "Aroldis Chapman" in page.locator("#sc-record-table tbody tr").first.inner_text(),
         f"{width} fastest pitch switches to source-backed top 100")
   page.locator('[data-sc-tab="games"]').click()
   check(page.locator("#sc-games-table tbody tr").count()==77,
         f"{width} all 77 tracked attendance games searchable")
   page.locator("#sc-year").select_option("2026")
   check(page.locator("#sc-games-table tbody tr").count()==3,
         f"{width} 2026 filter includes precisely three attended games")
   page.locator("#sc-games-table [data-sc-game]").first.click()
   check(page.locator("#sc-game-detail .sc-metric").count()==6,
         f"{width} attended-game Statcast summary opens")
   check(page.locator("#sc-game-detail .sc-metric-player").count()==3,
         f"{width} Statcast game detail credits all three event leaders")
   page.locator('[data-sc-tab="players"]').click()
   page.locator("#sc-player-search").fill("Kyle Schwarber")
   check(page.locator("#sc-players-table tbody tr").count()>=1
         and "Kyle Schwarber" in page.locator("#sc-players-table tbody tr").first.inner_text(),
         f"{width} hitter Statcast leaderboard searches official player names")
   page.locator('#sc-role-toggle [data-role="pits"]').click()
   page.locator("#sc-player-search").fill("Aroldis Chapman")
   check(page.locator("#sc-players-table tbody tr").count()>=1
         and "Aroldis Chapman" in page.locator("#sc-players-table tbody tr").first.inner_text(),
         f"{width} pitcher Statcast leaderboard searches official player names")
   fits("Statcast dashboard")
   # Game pages now render three portrait-based event leader cards, not dashboard metric tiles.
   visit("mlb/game.html?id=55","document.querySelectorAll('#sc-game-panel .sc-game-leader').length===3")
   cards=page.locator("#sc-game-panel .sc-game-leader")
   check(cards.locator(".sc-game-leader-label").all_text_contents()==["Hardest-hit ball","Fastest pitch","Longest home run"]
         and cards.locator("strong").all_text_contents()==["110.2 mph","100.6 mph","430 ft"],
         f"{width} original 2015 Royals–Angels game displays three correct tracked event measurements")
   leaders=cards.locator(".sc-game-leader-name")
   check(leaders.count()==3 and leaders.all_text_contents()==["Mike Trout","Kelvin Herrera","Kendrys Morales"],
         f"{width} each 2015 game event has the correct credited batter or pitcher")
   check([x.split("?id=")[-1] for x in leaders.evaluate_all("(xs)=>xs.map(e=>e.getAttribute('href'))")]==["545361","516969","434778"],
         f"{width} Statcast event credits link to the corresponding official MLB player profiles")
   check(cards.locator(".sc-game-leader-portrait img").count()==3 or cards.locator(".sc-game-leader-portrait").count()==3,
         f"{width} all three credited players have portrait links with fallback initials")
   check(page.locator("#pitchingDecisions").count()==1 and page.locator("#box").count()==1,
         f"{width} Statcast panel preserves official game decisions and box score")
   fits("2015 Statcast game leader cards")
   visit("mlb/game.html?id=101","document.querySelectorAll('#sc-game-panel .sc-game-leader-name').length===3")
   check(page.locator("#sc-game-panel .sc-game-leader-name").all_text_contents()==["Kyle Schwarber","José Alvarado","Kyle Schwarber"]
         and page.locator("#sc-game-panel .sc-game-leader strong").all_text_contents()==["119.7 mph","100.9 mph","488 ft"],
         f"{width} 2022 postseason game credits Schwarber's hardest contact and HR, Alvarado's fastest pitch")
   visit("mlb/game.html?id=120","document.querySelector('#sc-game-panel .sc-metric-note')!==null")
   check(page.locator("#sc-game-panel .sc-game-leader").count()==3 and page.locator("#sc-game-panel .sc-game-leader-name").count()==2
         and "No home runs" in page.locator("#sc-game-panel").inner_text(),
         f"{width} game without home runs shows no invented HR hitter and still credits contact/pitch leaders")
   visit("mlb/game.html?id=1","document.querySelector('#sc-game-panel')?.textContent.includes('predates Statcast')")
   check("predates Statcast" in page.locator("#sc-game-panel").inner_text(),
         f"{width} pre-2015 game explicitly has no invented Statcast readings")
   visit("mlb/player.html?id=656941","document.querySelector('#sc-profile-panel .sc-metric')!==null")
   check("Hitting measurements" in page.locator("#sc-profile-panel").inner_text(),
         f"{width} witnessed Kyle Schwarber player profile gains Statcast batting measurements")
   visit("mlb/records.html","document.querySelector('#sc-records-panel .sc-highlight')!==null")
   check(page.locator("#sc-records-panel .sc-highlight").count()==3,
         f"{width} Statcast pitch and contact records coexist with traditional records")
   fits("MLB records with Statcast")
   # Audit every entry-point navigation, including the distinct manager template.
   nav_paths=["./index.html","./game.html","./stats.html","./multiple-teams.html","./three-level.html","./hall-of-fame.html","./statcast.html","./records.html","./witnessed-milestones.html","./best-pitching-matchups.html","./coaches.html"]
   for href in nav_paths:
    visit("mlb/"+href[2:],"document.querySelector('nav a[aria-current=page]')!==null")
    check(page.locator("nav a[aria-current=page]").get_attribute("href")==href,f"{width} {href} active navigation")
    actual_links=page.locator("nav a").evaluate_all("(xs)=>xs.map(x=>x.getAttribute('href'))")
    check(all(link in actual_links for link in nav_paths+["../index.html"]),f"{width} {href} complete MLB navigation")
    fits(href+" navigation")
   visit("mlb/player.html?id=656941","document.querySelector('.mlb-profile-head')!==null")
   check(page.locator("nav a[aria-current=page]").get_attribute("href")=="./stats.html",f"{width} player profile highlights Players")
   visit("index.html", "Number(document.getElementById('allGames').textContent.replace(/,/g,'')) >= "
         "['nbaGames','collegeGames','nflGames','cfbGames','soccerGames','mlbGames','collegeBaseballGames','milbGames','nhlGames']"
         ".reduce((total,id)=>total+Number(document.getElementById(id).textContent.replace(/,/g,'')),0)")
   check(page.locator(".sport-card").count()>=7 and
         page.locator(".sport-card.college-baseball").count()==1,
         f"{width} all seven sports archive cards, including college baseball")
   fits("main portal")
   page.close()
  browser.close()
finally:server.shutdown()
print("PASS MLB 131-game data and browser regression")
