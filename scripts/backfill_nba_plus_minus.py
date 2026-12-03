#!/usr/bin/env python3
"""Recover missing plus/minus from NBA Stats, retaining verified ESPN values."""
import csv
import json
import re
import time
import unicodedata
from collections import defaultdict
from pathlib import Path
from nba_api.stats.endpoints import boxscoretraditionalv2, leaguegamelog

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"data"
PLAYERS=DATA/"player_boxscores_espn.json"
REPORT=DATA/"nba_plus_minus_recovery_report.json"
TEAM={"Atlanta":"ATL","Boston":"BOS","Charlotte":"CHA","Chicago":"CHI","Cleveland":"CLE","Denver":"DEN","Golden State":"GSW","Houston":"HOU","LA Clippers":"LAC","LA Lakers":"LAL","Miami":"MIA","Minnesota":"MIN","New Orleans":"NOH","New York":"NYK","Oklahoma City":"OKC","Phoenix":"PHX","Sacramento":"SAC","San Antonio":"SAS","Utah":"UTA"}
ESPN_TEAMS={"1":"ATL","2":"BOS","3":"NOH","4":"CHI","5":"CLE","7":"DEN","9":"GSW","10":"HOU","12":"LAC","13":"LAL","14":"MIA","16":"MIN","18":"NYK","21":"PHX","23":"SAC","24":"SAS","25":"OKC","26":"UTA","30":"CHA"}
FIELDS={"pts":"PTS","reb":"REB","ast":"AST","fgm":"FGM","fga":"FGA","fg3m":"FG3M","fg3a":"FG3A","ftm":"FTM","fta":"FTA","oreb":"OREB","dreb":"DREB","stl":"STL","blk":"BLK","tov":"TO","pf":"PF"}
def norm(x):
    x=unicodedata.normalize("NFKD",str(x)).encode("ascii","ignore").decode().lower()
    return re.sub("[^a-z0-9]","",x)
def integer(x):
    try:
        n=float(x)
        return int(n) if n==int(n) else None
    except (ValueError,TypeError,OverflowError):
        return None
def season(date):
    y=int(date[:4])-(int(date[5:7])<10)
    return f"{y}-{str(y+1)[-2:]}"
def canonical(t):
    return {"NOP":"NOH","NOK":"NOH","CHH":"CHA"}.get(t,t)
def locate_game(g,cache):
    gid=g["nba_game_id"]
    if gid:
        return gid
    ss=season(g["date"])
    if ss not in cache:
        try:
            cache[ss]=leaguegamelog.LeagueGameLog(season=ss,season_type_all_star="Regular Season",player_or_team_abbreviation="T",timeout=15).get_data_frames()[0].to_dict("records")
        except Exception:
            cache[ss]=[]
    away,home=TEAM[g["away"]],TEAM[g["home"]]
    found=[x for x in cache[ss] if str(x.get("GAME_DATE"))[:10]==g["date"] and canonical(str(x.get("TEAM_ABBREVIATION")))==home and canonical(str(x.get("MATCHUP","")).split()[-1])==away and " vs. " in str(x.get("MATCHUP")) and integer(x.get("PTS"))==int(g["home_score"])]
    return str(found[0]["GAME_ID"]).zfill(10) if len(found)==1 else None

def main():
    rows=json.loads(PLAYERS.read_text())
    games=list(csv.DictReader((DATA/"games.csv").open()))
    by=defaultdict(list)
    for p in rows:
        by[p["espn_event_id"]].append(p)
    before=[{k:v for k,v in p.items() if k!="plus_minus"} for p in rows]
    original_pm={ (p["espn_event_id"],p["player_id"]):p.get("plus_minus") for p in rows }
    report={"source":"NBA Stats BoxScoreTraditionalV2","new_values":0,"events":{}}
    cache={}
    for eid,rs in by.items():
        if all(p.get("plus_minus") is not None for p in rs):
            continue
        teams={ESPN_TEAMS.get(str(p["team_id"])) for p in rs}
        matches=[g for g in games if g["date"]==rs[0]["date"] and {TEAM.get(g["home"]),TEAM.get(g["away"])}==teams]
        entry={"date":rs[0]["date"],"recovered":0}
        report["events"][eid]=entry
        try:
            if len(matches)!=1:
                raise ValueError("attendance game identity ambiguous")
            gid=locate_game(matches[0],cache)
            if not gid:
                raise ValueError("official NBA game ID unavailable")
            entry["source_url"]="https://www.nba.com/game/"+gid
            frame=boxscoretraditionalv2.BoxScoreTraditionalV2(game_id=gid,timeout=18).player_stats.get_data_frame()
            official=frame.to_dict("records")
            index=defaultdict(list)
            for p in official:
                t=canonical(str(p.get("TEAM_ABBREVIATION")))
                index[(t,norm(p.get("PLAYER_NAME")))].append(p)
            totals={t:sum(p["pts"] for p in rs if ESPN_TEAMS.get(str(p["team_id"]))==t) for t in teams}
            if len(totals)!=2:
                raise ValueError("two teams required")
            for t in teams:
                tr=[p for p in rs if ESPN_TEAMS.get(str(p["team_id"]))==t]
                if all(p.get("plus_minus") is not None for p in tr):
                    continue
                vals=[]
                for p in tr:
                    found=index[(t,norm(p["player"]))]
                    if len(found)!=1:
                        vals.append(None)
                        continue
                    x=found[0]
                    # Verify every box-score counting field rather than names alone.
                    if not all(integer(x.get(v))==p.get(k) for k,v in FIELDS.items()):
                        vals.append(None)
                        continue
                    vals.append(integer(x.get("PLUS_MINUS")))
                opponent=next(x for x in teams if x!=t)
                if any(v is None for v in vals) or sum(vals)!=5*(totals[t]-totals[opponent]) or any(p.get("plus_minus") is not None and p["plus_minus"]!=v for p,v in zip(tr,vals)):
                    entry.setdefault("issues",[]).append(t+": unverified individual values or margin")
                    continue
                for p,v in zip(tr,vals):
                    if p.get("plus_minus") is None:
                        p["plus_minus"]=v
                        entry["recovered"]+=1
                        report["new_values"]+=1
            time.sleep(.5)
        except Exception as exc:
            entry["error"]=str(exc)[:250]
        print(eid,entry,flush=True)
    assert before==[{k:v for k,v in p.items() if k!="plus_minus"} for p in rows]
    assert all(v is None or next(p.get("plus_minus") for p in rows if (p["espn_event_id"],p["player_id"])==k)==v for k,v in original_pm.items())
    report["plus_minus_total"]=sum(p.get("plus_minus") is not None for p in rows)
    report["appearances"]=len(rows)
    REPORT.write_text(json.dumps(report,indent=2)+"\n")
    if report["new_values"]:
        PLAYERS.write_text(json.dumps(rows,indent=2)+"\n")
    print(report["new_values"],report["plus_minus_total"],flush=True)
if __name__=="__main__":
    main()
