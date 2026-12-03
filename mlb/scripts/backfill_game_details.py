#!/usr/bin/env python3
"""Recover official game details; keep missing fields explicit, validate against archive."""
import json, time, urllib.request, math
from pathlib import Path
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
D=Path(__file__).resolve().parents[1]/"data"
games=json.loads((D/"games.json").read_text())
rows=json.loads((D/"player_stats.json").read_text())
scoring=json.loads((D/"scoring_plays.json").read_text())
API="https://statsapi.mlb.com/api"
def request(url):
    for i in range(3):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"CourtsideArchive/1.0","Accept":"application/json"})
            with urllib.request.urlopen(req,timeout=35) as r:return json.load(r)
        except Exception:
            if i==2:raise
            time.sleep(0.5*(i+1))
def integer(x):
    return isinstance(x,int) and not isinstance(x,bool) and x>=0
def number(x):
    return isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x)
def recover(g):
    pk=g["game_pk"]; key=str(pk)
    out={"source":f"{API}/v1.1/game/{pk}/feed/live"}
    try:
        feed=request(out["source"])
        live=feed["liveData"]; box=live["boxscore"]; line=live["linescore"]; gd=feed["gameData"]
        if feed.get("gamePk",gd.get("game",{}).get("pk"))!=pk or any(line.get("teams",{}).get(s,{}).get("runs")!=g[s+"_score"] for s in ("away","home")):
            raise ValueError("Game ID or final score mismatch")
        out["verified"]=True
        info=gd.get("gameInfo",{})
        for dest,src in [("attendance","attendance"),("duration_minutes","gameDurationMinutes")]:
            v=info.get(src)
            if integer(v) and v>0:out[dest]=v
        # Cross-check every completed scoring event against stored play identity,
        # half inning and final line. Never reconstruct runs from RBI.
        plays=live.get("plays",{}).get("allPlays",[])
        by_index={p.get("about",{}).get("atBatIndex"):p for p in plays}
        snapshots={}
        for p in scoring.get(key,[]):
            q=by_index.get(p.get("at_bat_index"),{})
            a=q.get("about",{}); r=q.get("result",{})
            if a.get("inning")==p["inning"] and a.get("halfInning")==p["half"] and a.get("isScoringPlay") is True and integer(r.get("awayScore")) and integer(r.get("homeScore")):
                snapshots[str(p["at_bat_index"])]=[r["awayScore"],r["homeScore"]]
        ordered=[snapshots.get(str(p["at_bat_index"])) for p in scoring.get(key,[])]
        if ordered and all(x is not None for x in ordered) and ordered[-1]==[g["away_score"],g["home_score"]] and all(b[0]>=a[0] and b[1]>=a[1] for a,b in zip([[0,0]]+ordered,ordered)):
            out["scoring_scores"]=snapshots
        # Some historical scoring lists omit non-RBI runs. Recover the full
        # score-changing play sequence from the official completed feed.
        # Require exact per-half-inning totals and monotonic scores.
        if "scoring_scores" not in out:
            timeline=[]; prev=[0,0]; half_totals=Counter(); valid=True
            for q in plays:
                a=q.get("about",{}); r=q.get("result",{})
                if a.get("isComplete") is False:continue
                score=[r.get("awayScore"),r.get("homeScore")]
                if not all(integer(v) for v in score):continue
                if score==prev:continue
                delta=[score[i]-prev[i] for i in range(2)]
                half=a.get("halfInning"); inning=a.get("inning"); idx=a.get("atBatIndex")
                side=0 if half=="top" else 1 if half=="bottom" else -1
                if side<0 or not integer(inning) or not integer(idx) or delta[side]<=0 or delta[1-side]!=0 or not r.get("description"):
                    valid=False;break
                half_totals[(inning,half)]+=delta[side]
                timeline.append({"inning":inning,"half":half,"at_bat_index":idx,"description":r["description"],"event":r.get("event","Scoring play"),"score":score})
                prev=score
            expected={(i["inning"],half):i[side] or 0 for i in g["innings"] for half,side in (("top","away"),("bottom","home"))}
            if valid and timeline and prev==[g["away_score"],g["home_score"]] and all(half_totals[k]==v for k,v in expected.items()) and not (set(half_totals)-set(expected)):
                out["scoring_timeline"]=timeline
                out["scoring_scores"]={str(p["at_bat_index"]):p["score"] for p in timeline}
        # Pitch type comes from official pitch events, not inferred velocity.
        # Match each pitcher's event count to his official box-score pitch count.
        counts=Counter(); groups=defaultdict(lambda:defaultdict(list))
        for p in plays:
            pitcher=p.get("matchup",{}).get("pitcher",{}).get("id")
            for e in p.get("playEvents",[]):
                if e.get("isPitch") is not True or pitcher is None:continue
                pid=str(pitcher); counts[pid]+=1
                t=e.get("details",{}).get("type",{}); code=t.get("code"); name=t.get("description")
                if not code or code in {"UN","IN","PO","AB"} or not name:continue
                groups[pid][(code,name)].append(e.get("pitchData",{}).get("startSpeed"))
        mixes={}
        for row in rows:
            if row.get("game_pk")!=pk or row.get("pitching",{} ) is None or row["pitching"].get("gamesPitched")!=1:continue
            pid=str(row["player_id"]); total=row["pitching"].get("numberOfPitches")
            if not integer(total) or total<=0 or counts[pid]!=total or not groups[pid]:continue
            types=[]
            for (code,name),velos in sorted(groups[pid].items(),key=lambda kv:(-len(kv[1]),kv[0])):
                measured=[v for v in velos if number(v) and v>0]
                types.append({"code":code,"name":name,"count":len(velos),"avg_mph":round(sum(measured)/len(measured),1) if measured else None,"velocity_count":len(measured)})
            mixes[pid]={"official_pitches":total,"classified_pitches":sum(t["count"] for t in types),"types":types}
        if mixes:out["pitch_mix"]=mixes
        # Official endpoint only; never synthesize win probabilities.
        try:
            url=f"{API}/v1/game/{pk}/winProbability"; wp=request(url)
            points=[]
            for p in wp if isinstance(wp,list) else []:
                idx=p.get("about",{}).get("atBatIndex",p.get("atBatIndex"))
                v=p.get("homeTeamWinProbability")
                if integer(idx) and number(v) and 0<=v<=100 and idx in by_index:
                    points.append([idx,round(v,2)])
            if len(points)>1 and all(a[0]<b[0] for a,b in zip(points,points[1:])) and points[-1][1]==(100 if g["home_score"]>g["away_score"] else 0):
                out["win_probability"]=points;out["win_probability_source"]=url
        except Exception:pass
    except Exception as exc:
        out={"verified":False,"source":out["source"],"note":str(exc)[:240]}
    return key,out
def main():
    assert len({g["game_pk"] for g in games})==len(games)
    with ThreadPoolExecutor(max_workers=6) as pool:
        details=dict(pool.map(recover,games))
    coverage={k:sum(bool(x.get(k)) for x in details.values()) for k in ("verified","attendance","duration_minutes","scoring_scores","pitch_mix","win_probability")}
    report={"games":len(games),"coverage":coverage,"pitchers_with_mix":sum(len(x.get("pitch_mix",{})) for x in details.values()),"missing_by_field":{k:[g["attendance_id"] for g in games if not details[str(g["game_pk"])].get(k)] for k in coverage},"method":"Official MLB completed feed; final score and identity checked; scoring snapshots must reconcile; pitch classifications shown only when pitcher pitch counts match; official win probabilities only."}
    if not coverage["verified"]:raise SystemExit("No verified feeds; refusing to overwrite")
    (D/"game_details_phase3.json").write_text(json.dumps({"meta":report,"games":details},separators=(",",":"),ensure_ascii=False,allow_nan=False)+"\n")
    (D/"phase3b_audit.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report),flush=True)
if __name__=="__main__":main()
