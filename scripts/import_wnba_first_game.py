#!/usr/bin/env python3
"""Import the exact attended ESPN WNBA event; publish only after reconciliation."""
import json, urllib.request, datetime, pathlib, re
from zoneinfo import ZoneInfo
ID="400864552"
URL="https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/summary?event="+ID
SOURCE="https://www.espn.com.sg/wnba/boxscore/_/gameId/"+ID
ROOT=pathlib.Path(__file__).resolve().parents[1]
req=urllib.request.Request(URL,headers={"User-Agent":"Mozilla/5.0","Accept":"application/json"})
with urllib.request.urlopen(req,timeout=45) as r: data=json.load(r)
header=data["header"]
assert str(header["id"])==ID, "Wrong event"
c=header["competitions"][0]
assert str(c["id"])==ID and c["status"]["type"]["completed"],"Event not final"
sides={x["homeAway"]:x for x in c["competitors"]}
assert set(sides)=={"home","away"}
venue=data["gameInfo"]["venue"]
address=venue.get("address",{})
# Convert ESPN's UTC tipoff to the actual arena's local date.
zones={"CA":"America/Los_Angeles","WA":"America/Los_Angeles","OR":"America/Los_Angeles","NV":"America/Los_Angeles","AZ":"America/Phoenix","CO":"America/Denver","MN":"America/Chicago","IL":"America/Chicago","TX":"America/Chicago","OK":"America/Chicago","IN":"America/Indiana/Indianapolis","GA":"America/New_York","NY":"America/New_York","CT":"America/New_York","DC":"America/New_York","MA":"America/New_York","MI":"America/Detroit","FL":"America/New_York","PA":"America/New_York","NJ":"America/New_York","UT":"America/Denver","MD":"America/New_York","NC":"America/New_York","WI":"America/Chicago"}
state=address.get("state")
city=address.get("city","")
cityzones={"Los Angeles":"America/Los_Angeles","Seattle":"America/Los_Angeles","Phoenix":"America/Phoenix","Minneapolis":"America/Chicago","Chicago":"America/Chicago","Dallas":"America/Chicago","Arlington":"America/Chicago","San Antonio":"America/Chicago","Tulsa":"America/Chicago","Indianapolis":"America/Indiana/Indianapolis","Atlanta":"America/New_York","New York":"America/New_York","Uncasville":"America/New_York","Washington":"America/New_York","Brooklyn":"America/New_York","White Plains":"America/New_York"}
zone=zones.get(state) or cityzones.get(city)
assert zone, f"Unknown arena timezone: {address}"
date=datetime.datetime.fromisoformat(c["date"].replace("Z","+00:00")).astimezone(ZoneInfo(zone)).date().isoformat()
game={"id":ID,"espn_event_id":ID,"date":date,"arena":venue["fullName"],"city":city,"state":state,"source_url":SOURCE,"api_url":URL}
assert date=="2016-06-29", "Unexpected game date"
game.update({"arena_api_name":game["arena"],"arena":"Talking Stick Resort Arena","official_game_id":"1021600094","official_source_url":"https://www.wnba.com/game/con-vs-pho-1021600094","historical_source_url":"https://wnba.acrossthetimeline.com/games/1021600094/","recap":"Phoenix built a 24–10 first-quarter lead, and Connecticut trimmed the margin to four at halftime. The Mercury extended their advantage with a 25–14 third quarter and finished with an 86–75 victory. Sonja Petrovic scored a game-high 22 points, Brittney Griner added 19 points, eight rebounds and five blocks, and Connecticut rookie Jonquel Jones contributed 16 points and nine rebounds off the bench."})
teams=[]
for side,t in sides.items():
 team=t["team"]; tid=str(team["id"]); name=team["displayName"]; logo=team.get("logo") or (team.get("logos") or [{}])[0].get("href")
 game.update({side:name,side+"_team_id":tid,side+"_score":int(t["score"]),side+"_logo":logo})
 teams.append({"id":tid,"name":name,"logo":logo})
print(f"Verified event: {date} {game['away']} {game['away_score']} at {game['home']} {game['home_score']} · {game['arena']}",flush=True)
def period_value(x):
    for key in ("value","displayValue","score"):
        try:
            value=float(x[key])
            if value.is_integer() and value>=0:return int(value)
        except (KeyError,ValueError,TypeError,OverflowError):pass
    return None
periods={side:[period_value(x) for x in t.get("linescores",[])] for side,t in sides.items()}
print("Raw period fields:", {side:t.get("linescores",[]) for side,t in sides.items()},flush=True)
print("Box score stat labels:",[(g["team"]["id"],[x.get("labels") for x in g["statistics"]]) for g in data["boxscore"]["players"]],flush=True)
if all(len(periods[s])>=4 and all(v is not None for v in periods[s]) and sum(periods[s])==game[s+"_score"] for s in sides) and len(periods["away"])==len(periods["home"]):game["periods"]=periods
rows=[]
def integer(value):
 if value is None or str(value).strip() in ("","--","-","—"):return None
 return int(str(value).replace("+",""))
for group in data["boxscore"]["players"]:
 tid=str(group["team"]["id"])
 assert tid in {t["id"] for t in teams}
 for stats in group["statistics"]:
  labels=stats["labels"]
  for a in stats["athletes"]:
   if a.get("didNotPlay") or a.get("active") is False and not a.get("stats"):continue
   values=a.get("stats",[])
   if not values:continue
   assert len(values)==len(labels),(a.get("athlete"),labels,values)
   v=dict(zip(labels,values))
   assert "MIN" in v and "PTS" in v
   if v["MIN"] in ("","--","DNP"):continue
   athlete=a["athlete"]
   r={"player_id":"espn:"+str(athlete["id"]),"player":athlete["displayName"],"game_id":ID,"date":date,"team_id":tid,"minutes":v["MIN"],"starter":a.get("starter") if isinstance(a.get("starter"),bool) else None,"source_url":SOURCE}
   for label,key in {"PTS":"pts","REB":"reb","OREB":"oreb","DREB":"dreb","AST":"ast","STL":"stl","BLK":"blk","TO":"tov","PF":"pf","+/-":"plus_minus"}.items():r[key]=integer(v.get(label))
   for label,key in [("FG","fg"),("3PT","fg3"),("FT","ft")]:
    m=re.fullmatch(r"(\d+)-(\d+)",str(v.get(label,"")))
    r[key+"m"],r[key+"a"]=(int(m[1]),int(m[2])) if m else (None,None)
   rows.append(r)
assert len(rows)>=10 and len({r["player_id"] for r in rows})==len(rows),"Missing/duplicate player identities"
for side in sides:
 rr=[r for r in rows if r["team_id"]==game[side+"_team_id"]]
 assert len(rr)>=5 and all(r["pts"] is not None for r in rr)
 assert sum(r["pts"] for r in rr)==game[side+"_score"],(side,"points mismatch")
 for r in rr:
  if all(r[k] is not None for k in ["fgm","fg3m","ftm"]):assert 2*r["fgm"]+r["fg3m"]+r["ftm"]==r["pts"],r
  for k in ["fg","fg3","ft"]:
   if r[k+"m"] is not None:assert 0<=r[k+"m"]<=r[k+"a"]
result={"games":[game],"players":rows,"teams":teams,"import_status":"verified","source_event":ID}
path=ROOT/"wnba/data/archive.json"
if path.exists():
 previous=json.loads(path.read_text())
 existing=next((x for x in previous.get("games",[]) if str(x.get("id"))==ID),{})
 photo=existing.get("photo")
 if isinstance(photo,str) and re.fullmatch(r"\./assets/game-photos/[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp)",photo,re.I) and (ROOT/"wnba"/photo).is_file():
  game["photo"]=photo
path.write_text(json.dumps(result,indent=2,ensure_ascii=False)+"\n")
print(f"PASS {date} {game['away']} {game['away_score']} at {game['home']} {game['home_score']} · {game['arena']} · {len(rows)} players")
