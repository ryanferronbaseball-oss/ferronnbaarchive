#!/usr/bin/env python3
"""Complete missing comeback records using archived official NBA scoring events.
Use the same date/team matching and score reconciliation as the plus/minus audit.
Never replace a verified result or infer a deficit from period scores alone."""
import csv,io,json
from pathlib import Path
from collections import defaultdict
from urllib.request import Request,urlopen
import pyarrow.parquet as pq
ROOT=Path(__file__).resolve().parents[1];DATA=ROOT/"data"
PATH=DATA/"nba_phase3_context.json"
BASE="https://basketball-data.billmill.org/nba/stats/"
TEAM={"Atlanta":"ATL","Boston":"BOS","Charlotte":"CHA","Chicago":"CHI","Cleveland":"CLE","Denver":"DEN","Golden State":"GSW","Houston":"HOU","LA Clippers":"LAC","LA Lakers":"LAL","Miami":"MIA","Minnesota":"MIN","New Orleans":"NOH","New York":"NYK","Oklahoma City":"OKC","Phoenix":"PHX","Sacramento":"SAC","San Antonio":"SAS","Utah":"UTA"}
ESPN={"1":"ATL","2":"BOS","3":"NOH","4":"CHI","5":"CLE","7":"DEN","9":"GSW","10":"HOU","12":"LAC","13":"LAL","14":"MIA","16":"MIN","18":"NYK","21":"PHX","23":"SAC","24":"SAS","25":"OKC","26":"UTA","30":"CHA"}
def url(table,y):return f"{BASE}{table}/season={y}/data.parquet"
def read(table,y):
    with urlopen(Request(url(table,y),headers={"User-Agent":"CourtsideArchive/1.0"}),timeout=50) as r:return pq.read_table(io.BytesIO(r.read())).to_pylist()
def canonical(x):return {"NOK":"NOH","NOP":"NOH","CHH":"CHA"}.get(x,x)
def ident(x):return str(x).lstrip("0") or "0"
def main():
    context=json.loads(PATH.read_text());before=len(context["comebacks"])
    periods=json.loads((DATA/"nba_period_scores.json").read_text());attendance=list(csv.DictReader((DATA/"games.csv").open()));logs=defaultdict(list)
    for p in json.loads((DATA/"player_boxscores_espn.json").read_text()):logs[str(p["espn_event_id"])].append(p)
    seasons={};issues={}
    for eid,rs in logs.items():
        if eid in context["comebacks"]:continue
        date=rs[0]["date"];y=int(date[:4])+(int(date[5:7])>=7)
        try:
            ids={ESPN[str(p["team_id"])]:str(p["team_id"]) for p in rs}
            a=[g for g in attendance if g["date"]==date and {TEAM[g["home"]],TEAM[g["away"]]}==set(ids)]
            assert len(a)==1,"attendance not uniquely matched"
            a=a[0]
            if y not in seasons:
                t={ident(x["team_id"]):canonical(x["nba_abbrev"]) for x in read("team_seasons",y)}
                g=read("games",y);e=defaultdict(list)
                for x in read("game_events",y):e[ident(x["game_id"])].append(x)
                seasons[y]=(t,g,e)
            tn,gs,es=seasons[y]
            found=[g for g in gs if str(g["game_date"])[:10]==date and tn.get(ident(g["home_team_id"]))==TEAM[a["home"]] and tn.get(ident(g["away_team_id"]))==TEAM[a["away"]] and g["game_type"]=="regular_season"]
            assert len(found)==1,"archive game not uniquely matched"
            g=found[0];gid=ident(g["game_id"]);h=ids[TEAM[a["home"]]];away=ids[TEAM[a["away"]]]
            qh,qa=periods[eid][h],periods[eid][away];final=(sum(qh),sum(qa))
            assert final==(int(a["home_score"]),int(a["away_score"])),"final score mismatch"
            winner=h if final[0]>final[1] else away
            events=sorted(es[gid],key=lambda x:x["action_id"]);assert events,"no archived scoring events"
            print("DIAGNOSTIC period boundaries", [(p,[(x["action_id"],x["home_score"],x["away_score"],x.get("pts")) for x in events if int(x["period"])==p][-5:]) for p in range(1,len(qh)+1)],flush=True)
            print("DIAGNOSTIC first events",events[:8],flush=True)
            assert all(ident(x["home_team_id"])==ident(g["home_team_id"]) and ident(x["away_team_id"])==ident(g["away_team_id"]) for x in events),"team identity mismatch"
            last=(0,0);period=1;deficit=0;steps=0
            for x in events:
                p=int(x["period"]);assert p>=period,"nonchronological periods"
                while p>period:
                    assert last==(sum(qh[:period]),sum(qa[:period])),f"period {period}: {last} expected {(sum(qh[:period]),sum(qa[:period]))}; next event {x}"
                    period+=1
                now=(int(x["home_score"]),int(x["away_score"]))
                delta=(now[0]-last[0],now[1]-last[1])
                if now!=last:
                    assert min(delta)>=0 and sum(delta) in (1,2,3) and 0 in delta and sum(delta)==int(x["pts"]),"scoring discontinuity"
                    steps+=1
                last=now
                deficit=max(deficit,now[1]-now[0] if winner==h else now[0]-now[1])
            assert period==len(qh) and last==final and steps>0,"incomplete sequence"
            context["comebacks"][eid]={"winner_team_id":winner,"deficit":deficit,"scoring_steps":steps,"nba_game_id":str(g["game_id"]).zfill(10),"source":url("game_events",y)}
            context["issues"]["comebacks"].pop(eid,None)
        except Exception as e:issues[eid]=str(e)
        print(eid,context["comebacks"].get(eid) or issues[eid],flush=True)
    context["archived_comeback_recovery"]={"new_games":len(context["comebacks"])-before,"verified_games":len(context["comebacks"]),"remaining":issues,"source_documentation":"https://github.com/llimllib/nba_data/blob/main/docs/DATA_DICTIONARY.md"}
    PATH.write_text(json.dumps(context,indent=2,ensure_ascii=False)+"\n")
    print(context["archived_comeback_recovery"],flush=True)
if __name__=="__main__":main()
