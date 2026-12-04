#!/usr/bin/env python3
"""Check ESPN image availability and map WNBA official IDs only from exact game evidence."""
import concurrent.futures, json, pathlib, re, unicodedata, urllib.request
from io import BytesIO
from PIL import Image
ROOT=pathlib.Path(__file__).resolve().parents[1]
path=ROOT/"wnba/data/player_portraits.json"
archive=json.loads((ROOT/"wnba/data/archive.json").read_text())
reg=json.loads(path.read_text())
headers={"User-Agent":"Mozilla/5.0","Accept":"application/json, image/*, */*","Referer":"https://www.wnba.com/","Origin":"https://www.wnba.com"}
def fetch(url):
 with urllib.request.urlopen(urllib.request.Request(url,headers=headers),timeout=18) as r:return r.read()
def norm(s):return re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower())
official={}
g=archive["games"][0]
url="https://stats.wnba.com/stats/boxscoretraditionalv2?GameID="+g["official_game_id"]+"&StartPeriod=0&EndPeriod=0&StartRange=0&EndRange=0&RangeType=0"
try:
 data=json.loads(fetch(url))
 block=next(x for x in data["resultSets"] if x["name"]=="PlayerStats")
 for values in block["rowSet"]:
  row=dict(zip(block["headers"],values))
  key=(norm(row["PLAYER_NAME"]),row["TEAM_ABBREVIATION"])
  official.setdefault(key,[]).append(str(row["PLAYER_ID"]))
except Exception as e:print("Official box score identity lookup unavailable:",str(e))
def size(url):
 try:
  with Image.open(BytesIO(fetch(url))) as im:
   im.verify()
   w,h=im.size
  return [w,h] if w>=80 and h>=80 else None
 except Exception:return None
def check(p):
 pid=p["player_id"];entry=dict(reg[pid]);entry["espn_dimensions"]=size(entry["espn_url"])
 team={"11":"PHO","18":"CON"}.get(p["team_id"])
 candidates=official.get((norm(p["player"]),team),[])
 if len(candidates)==1:
  wid=candidates[0];base="https://cdn.wnba.com/headshots/wnba/"
  # Season-specific photo is preferred only when that actual asset resolves.
  for season in (p["date"][:4],"latest"):
   for dims in ("1040x760","260x190"):
    photo=base+season+"/"+dims+"/"+wid+".png"
    wh=size(photo)
    if wh:
     entry.update(official_url=photo,official_dimensions=wh,official_player_id=wid,identity_verified=True,era_verified=season!="latest",identity_source=url)
     break
   if entry.get("official_url"):break
 print(pid,p["player"],"ESPN",entry.get("espn_dimensions"),"WNBA",entry.get("official_dimensions"),flush=True)
 return pid,entry
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
 result=dict(ex.map(check,archive["players"]))
path.write_text(json.dumps(result,indent=2,ensure_ascii=False)+"\n")
print("ESPN available:",sum(bool(x.get("espn_dimensions")) for x in result.values()),"/",len(result))
print("Official verified:",sum(bool(x.get("official_url")) for x in result.values()),"/",len(result))
