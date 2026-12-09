#!/usr/bin/env python3
"""Audit attended MiLB games for ejections, without changing archive records."""
import concurrent.futures as cf
import json, re, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GAMES = json.loads((ROOT / "milb/data/games.json").read_text())
OUT = ROOT / "milb-ejection-audit.json"
API = "https://statsapi.mlb.com/api"
PAT = re.compile(r"\beject(?:ed|ion|ions|s|ing)?\b|\b(?:thrown|tossed) out of (?:the|this) game\b", re.I)

def get(url):
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent":"CourtsideArchive-MiLB-Audit/1.0","Accept":"application/json"})
            with urllib.request.urlopen(req, timeout=25) as response:
                return json.load(response), None
        except Exception as exc:
            error = str(exc)
            if attempt < 2: time.sleep(attempt+1)
    return None, error

def scan(g):
    pk = g["source_game_id"]
    base = f"{API}/v1/game/{pk}"
    pbp, pe = get(base+"/playByPlay")
    box, be = get(base+"/boxscore")
    if not (isinstance(pbp, dict) and isinstance(pbp.get("allPlays"), list) and pbp["allPlays"]):
        live, le = get(f"{API}/v1.1/game/{pk}/feed/live")
        if isinstance(live, dict):
            data = live.get("liveData", {})
            if data.get("plays", {}).get("allPlays"):
                pbp, pe = data["plays"], None
            if not isinstance(box, dict) or not box.get("teams"):
                box, be = data.get("boxscore"), None
    plays = pbp.get("allPlays", []) if isinstance(pbp, dict) else []
    box_ok = isinstance(box, dict) and bool(box.get("teams"))
    hits = []
    for p in plays:
        about = p.get("about", {})
        for source, event in [("result",p.get("result", {}))] + [("playEvent",x) for x in p.get("playEvents", [])]:
            d = event.get("details", event)
            fields = {k:d.get(k) for k in ("event","eventType","description","code","reason") if d.get(k) is not None}
            if PAT.search(json.dumps(fields,ensure_ascii=False)) or "eject" in str(d.get("eventType","")).lower():
                hits.append({"source":source,"inning":about.get("inning"),"half":about.get("halfInning"),"atBatIndex":about.get("atBatIndex"),"fields":fields,"event":event})
    box_hits = []
    if box_ok:
        for item in box.get("info", []):
            if PAT.search(str(item.get("label",""))) or PAT.search(str(item.get("value",""))):
                box_hits.append(item)
        for side, team in box.get("teams", {}).items():
            for item in team.get("note", []) or []:
                if PAT.search(str(item)):
                    box_hits.append({"side":side,"note":item})
    result = {"game_id":g["id"],"game_pk":pk,"date":g["date"],"away":g["away_team"],"home":g["home_team"],"venue":g.get("venue"),"pbp_ok":bool(plays),"play_count":len(plays),"box_ok":box_ok,"pbp_error":None if plays else (pe or "missing plays"),"box_error":None if box_ok else (be or "missing boxscore"),"pbp_hits":hits,"box_hits":box_hits}
    print(json.dumps({k:v for k,v in result.items() if k not in ("pbp_hits","box_hits")} | {"pbp_hits":len(hits),"box_hits":box_hits},ensure_ascii=False),flush=True)
    return result

def main():
    assert len({g["source_game_id"] for g in GAMES})==len(GAMES)
    with cf.ThreadPoolExecutor(max_workers=8) as pool:
        rows=list(pool.map(scan,GAMES))
    summary={"games":len(rows),"play_by_play_available":sum(r["pbp_ok"] for r in rows),"boxscore_available":sum(r["box_ok"] for r in rows),"both_available":sum(r["pbp_ok"] and r["box_ok"] for r in rows),"games_with_candidates":sum(bool(r["pbp_hits"] or r["box_hits"]) for r in rows)}
    OUT.write_text(json.dumps({"summary":summary,"games":rows},ensure_ascii=False,indent=2)+"\n")
    print("AUDIT SUMMARY",json.dumps(summary))
    for r in rows:
        if r["pbp_hits"] or r["box_hits"]:
            print("CANDIDATE",json.dumps(r,ensure_ascii=False))
    if not all(r["pbp_ok"] or r["box_ok"] for r in rows):
        print("WARNING: some games have no source coverage; no negative finding can be inferred.")
if __name__=="__main__":
    main()
