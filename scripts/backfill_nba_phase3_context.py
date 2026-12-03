#!/usr/bin/env python3
"""Verify first NBA playing seasons and comeback records without inferring
rookie status from draft year or in-game deficits from quarter endpoints."""
import csv,io,json,concurrent.futures
from collections import defaultdict
from pathlib import Path
from urllib.request import Request,urlopen
ROOT=Path(__file__).resolve().parents[1];DATA=ROOT/"data"
BASE="https://aidb.si/d/nba-player-seasons-"
ESPN="https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event="
MANUAL={"espn:110":"bryanko01","espn:1966":"jamesle01","espn:215":"duncati01","espn:2779":"paulch01","espn:3202":"duranke01"}
def fetch(url):
    with urlopen(Request(url,headers={"User-Agent":"CourtsideArchive/1.0"}),timeout=35) as f:return f.read()
def main():
    bios=json.loads((DATA/"nba_player_bios.json").read_text());periods=json.loads((DATA/"nba_period_scores.json").read_text());logs=json.loads((DATA/"player_boxscores_espn.json").read_text())
    r={"rookie_seasons":{},"comebacks":{},"issues":{"rookies":[],"comebacks":{}},"sources":[]}
    historical=defaultdict(list)
    for suffix in ("1947-1999","2000-present"):
        u=BASE+suffix+".csv";rows=list(csv.DictReader(io.StringIO(fetch(u).decode("utf-8-sig"))));r["sources"].append(u)
        assert rows and {"br_id","year","minutes"}.issubset(rows[0])
        for x in rows:
            if x["br_id"] and x["year"] and x["minutes"] and float(x["minutes"])>0:historical[x["br_id"]].append(int(x["year"]))
    for pid,b in bios.items():
        bid=b.get("career_position_br_id") or MANUAL.get(pid)
        if bid and historical.get(bid):
            r["rookie_seasons"][pid]={"season_end":min(historical[bid]),"br_id":bid,"source":"Basketball Reference season totals (AIDb)"}
        else:r["issues"]["rookies"].append({"id":pid,"name":b["name"]})
    by=defaultdict(list)
    for x in logs:by[str(x["espn_event_id"])].append(x)
    def get_game(eid):
        try:
            d=json.loads(fetch(ESPN+eid));compet=d["header"]["competitions"][0];teams={x["homeAway"]:str(x["team"]["id"]) for x in compet["competitors"]};h,a=teams["home"],teams["away"]
            qh,qa=periods[eid][h],periods[eid][a]
            final=(sum(qh),sum(qa))
            assert final==(sum(x["pts"] for x in by[eid] if str(x["team_id"])==h),sum(x["pts"] for x in by[eid] if str(x["team_id"])==a)),"final score mismatch"
            winner=h if final[0]>final[1] else a
            plays=d.get("plays") or [];assert plays,"no plays"
            # Provider array is chronological. Validate every scoring increment and
            # end-of-period cumulative total before accepting a maximum deficit.
            last=(0,0);period=1;deficit=0;steps=0
            for x in plays:
                p=int(x.get("period",{}).get("number") or period)
                if p<period:raise ValueError("nonchronological periods")
                while p>period:
                    assert last==(sum(qh[:period]),sum(qa[:period])),"period score mismatch"
                    period+=1
                if x.get("homeScore") is None or x.get("awayScore") is None:continue
                now=(int(x["homeScore"]),int(x["awayScore"]))
                delta=(now[0]-last[0],now[1]-last[1])
                if now!=last:
                    assert min(delta)>=0 and sum(delta) in (1,2,3,4) and 0 in delta,"score discontinuity"
                    steps+=1
                last=now
                deficit=max(deficit,now[1]-now[0] if winner==h else now[0]-now[1])
            assert period==len(qh) and last==final and steps>0,"incomplete final score sequence"
            return eid,{"winner_team_id":winner,"deficit":deficit,"scoring_steps":steps,"source":ESPN+eid},None
        except Exception as e:return eid,None,str(e)
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        for eid,x,error in pool.map(get_game,by):
            if x:r["comebacks"][eid]=x
            else:r["issues"]["comebacks"][eid]=error
            print(eid,x or error,flush=True)
    (DATA/"nba_phase3_context.json").write_text(json.dumps(r,indent=2,ensure_ascii=False)+"\n")
    print("rookie identities",len(r["rookie_seasons"]),"comebacks",len(r["comebacks"]),flush=True)
if __name__=="__main__":main()
