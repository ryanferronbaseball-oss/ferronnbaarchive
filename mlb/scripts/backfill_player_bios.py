#!/usr/bin/env python3
"""Recover official MLB biographies by stable MLB person ID; never infer missing fields."""
import json, time, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
D=ROOT/"data"
rows=json.loads((D/"player_stats.json").read_text())
def active(r):
    p=r.get("pitching") or {}; b=r.get("batting") or {}; f=r.get("fielding") or {}
    return not(p.get("gamesPitched")==0 and r.get("batting_slot") is None and not any(b.get(k,0) for k in ("plateAppearances","atBats","runs","stolenBases","caughtStealing")) and not any(f.get(k,0) for k in ("gamesStarted","chances")))
ids=sorted({r["player_id"] for r in rows if active(r)})
base="https://statsapi.mlb.com/api/v1/people"
hydrate="stats(group=[fielding],type=[career],sportId=1)"
fields=("id","fullName","birthDate","birthCity","birthStateProvince","birthCountry","height","weight","batSide","pitchHand","mlbDebutDate","lastPlayedDate","primaryPosition")
def request(url):
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"CourtsideArchive/1.0 (historical personal archive)"})
            with urllib.request.urlopen(req,timeout=35) as r: return json.load(r)
        except Exception:
            if attempt==2: raise
            time.sleep(2**attempt)
def batch(chunk):
    params={"personIds":",".join(map(str,chunk)),"hydrate":hydrate}
    for mode in (True,False):
        try:
            if not mode: params.pop("hydrate",None)
            result=request(base+"?"+urllib.parse.urlencode(params))
            return {str(x["id"]):x for x in result.get("people",[]) if x.get("id") in chunk}
        except Exception as e:
            print("Batch retry",chunk[0],str(e),flush=True)
    return {}
def convert(x):
    out={k:x[k] for k in fields if x.get(k) is not None}
    counts={}
    for stat in x.get("stats",[]):
        if stat.get("group",{}).get("displayName","").lower()!="fielding": continue
        for split in stat.get("splits",[]):
            pos=split.get("position",{}).get("abbreviation")
            n=split.get("stat",{}).get("games")
            if pos in {"P","C","1B","2B","3B","SS","LF","CF","RF","DH"} and isinstance(n,(int,float)) and n>0:
                counts[pos]=max(counts.get(pos,0),n)
    primary=(x.get("primaryPosition") or {}).get("abbreviation")
    if x["id"]==660271: out.update(careerPosition="SP / DH",positionSource="verified_two_way")
    elif counts:
        out.update(careerPosition=sorted(counts,key=lambda p:(-counts[p],p!=primary,p))[0],positionSource="career_fielding_games",careerPositionGames=counts)
    elif primary: out.update(careerPosition=primary,positionSource="mlb_listed_primary")
    return out
chunks=[ids[i:i+35] for i in range(0,len(ids),35)]
found={}
with ThreadPoolExecutor(max_workers=6) as pool:
    for result in pool.map(batch,chunks): found.update(result)
# Recover omitted IDs individually; failed requests stay explicitly missing.
missing=[i for i in ids if str(i) not in found]
def individual(i):
    try:
        return next((p for p in request(base+"/"+str(i)+"?"+urllib.parse.urlencode({"hydrate":hydrate})).get("people",[]) if p.get("id")==i),None)
    except Exception: return None
with ThreadPoolExecutor(max_workers=6) as pool:
    for result in pool.map(individual,missing):
        if result: found[str(result["id"])]=result
players={i:convert(x) for i,x in found.items()}
missing=[i for i in ids if str(i) not in players]
report={"active_players":len(ids),"official_bios":len(players),"missing_ids":missing,"position_sources":dict(Counter(p.get("positionSource","missing") for p in players.values())),"field_coverage":{k:sum(p.get(k) is not None and p.get(k)!="" for p in players.values()) for k in fields},"source":base,"career_position_policy":"Most MLB career fielding games at a specific position where provided; otherwise MLB listed primary, Ohtani SP/DH. No claim of career coverage for fallback."}
if not players: raise SystemExit("No official biography records recovered; refusing to overwrite")
(D/"player_bios.json").write_text(json.dumps({"meta":report,"players":players},ensure_ascii=False,separators=(",",":"))+"\n")
(D/"phase2_bio_audit.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps(report,indent=2),flush=True)
