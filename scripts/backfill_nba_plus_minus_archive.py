#!/usr/bin/env python3
"""Recover missing +/- from archived NBA Stats game logs, independent of live API.
Source: https://github.com/llimllib/nba_data (NBA Stats historical snapshots).
Require date, teams, score, player name and box-score counts; reject team
plus/minus totals that do not equal five times the final margin.
"""
import csv
import io
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from urllib.request import Request,urlopen
import pyarrow.parquet as pq

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"data"
PLAYERS=DATA/"player_boxscores_espn.json"
REPORT=DATA/"nba_plus_minus_archive_final_report.json"
BASE="https://basketball-data.billmill.org/nba/stats/"
TEAM={"Atlanta":"ATL","Boston":"BOS","Charlotte":"CHA","Chicago":"CHI","Cleveland":"CLE","Denver":"DEN","Golden State":"GSW","Houston":"HOU","LA Clippers":"LAC","LA Lakers":"LAL","Miami":"MIA","Minnesota":"MIN","New Orleans":"NOH","New York":"NYK","Oklahoma City":"OKC","Phoenix":"PHX","Sacramento":"SAC","San Antonio":"SAS","Utah":"UTA"}
ESPN={"1":"ATL","2":"BOS","3":"NOH","4":"CHI","5":"CLE","7":"DEN","9":"GSW","10":"HOU","12":"LAC","13":"LAL","14":"MIA","16":"MIN","18":"NYK","21":"PHX","23":"SAC","24":"SAS","25":"OKC","26":"UTA","30":"CHA"}
FIELDS=["pts","reb","ast","fgm","fga","fg3m","fg3a","ftm","fta","oreb","dreb","stl","blk","tov","pf"]
def norm(x):
    key = re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",str(x or "")).encode("ascii","ignore").decode().lower())
    return {"walterherrmannheinrich":"walterherrmann"}.get(key,key)
def canonical(x):
    return {"NOK":"NOH","NOP":"NOH","CHH":"CHA"}.get(x,x)
def ident(x):
    return str(x).lstrip("0") or "0"
def year(date):
    return int(date[:4])+(int(date[5:7])>=10)
def url(table,y):
    return f"{BASE}{table}/season={y}/data.parquet"
def read(table,y):
    u=url(table,y)
    with urlopen(Request(u,headers={"User-Agent":"CourtsideArchive/1.0"}),timeout=40) as f:
        return pq.read_table(io.BytesIO(f.read())).to_pylist()
def integer(x):
    try:
        n=float(x)
        return int(n) if n==int(n) else None
    except (TypeError,ValueError,OverflowError):
        return None
def main():
    rows=json.loads(PLAYERS.read_text())
    original=[{k:v for k,v in p.items() if k!="plus_minus"} for p in rows]
    prev_pm={(p["espn_event_id"],p["player_id"]):p.get("plus_minus") for p in rows}
    attendance=list(csv.DictReader((DATA/"games.csv").open()))
    by=defaultdict(list)
    for p in rows:by[p["espn_event_id"]].append(p)
    report={"source":"Archived NBA Stats player game logs (llimllib/nba_data)","source_documentation":"https://github.com/llimllib/nba_data/blob/main/docs/DATA_DICTIONARY.md","new_values":0,"events":{}}
    seasons={}
    for eid,rs in by.items():
        if all(p.get("plus_minus") is not None for p in rs):continue
        date=rs[0]["date"]
        season=year(date)
        teams={ESPN.get(str(p["team_id"])) for p in rs}
        g=[g for g in attendance if g["date"]==date and {TEAM.get(g["home"]),TEAM.get(g["away"])}==teams]
        result={"date":date,"recovered":0,"source_url":url("player_game_logs",season)}
        report["events"][eid]=result
        try:
            if len(g)!=1 or len(teams)!=2:raise ValueError("ambiguous attendance game")
            g=g[0]
            if season not in seasons:
                ts=read("team_seasons",season)
                ps=read("player_seasons",season)
                games=read("games",season)
                logs=read("player_game_logs",season)
                seasons[season]=({ident(t["team_id"]):canonical(t["nba_abbrev"]) for t in ts},{ident(p["player_id"]):p["name"] for p in ps},games,logs)
            tnames,pnames,games,logs=seasons[season]
            match=[x for x in games if str(x["game_date"])[:10]==date and tnames.get(ident(x["home_team_id"]))==TEAM[g["home"]] and tnames.get(ident(x["away_team_id"]))==TEAM[g["away"]] and x.get("game_type")=="regular_season"]
            if len(match)!=1:raise ValueError("historical game not uniquely matched")
            gid=ident(match[0]["game_id"])
            result["nba_game_id"]=str(match[0]["game_id"]).zfill(10)
            source=[x for x in logs if ident(x["game_id"])==gid]
            totals={t:sum(p["pts"] for p in rs if ESPN.get(str(p["team_id"]))==t) for t in teams}
            for t in sorted(teams):
                ar=[p for p in rs if ESPN.get(str(p["team_id"]))==t]
                if all(p.get("plus_minus") is not None for p in ar):continue
                br=[p for p in source if tnames.get(ident(p["team_id"]))==t]
                if sum(integer(p.get("pts")) or 0 for p in br)!=totals[t]:
                    result.setdefault("issues",[]).append(t+": official score mismatch");continue
                vals=[]; used=set(); mismatch=[]
                for p in ar:
                    candidates=[x for x in br if norm(pnames.get(ident(x["player_id"])))==norm(p["player"])]
                    # Exact name and every traditional counting stat required.
                    exact=[x for x in candidates if all(integer(x.get(k))==p.get(k) for k in FIELDS)]
                    if len(exact)!=1:
                        mismatch.append({"player":p["player"],"reason":"name or box score mismatch","candidate_names":[pnames.get(ident(x["player_id"])) for x in candidates],"differences":[{k:[p.get(k),x.get(k)] for k in FIELDS if integer(x.get(k))!=p.get(k)} for x in candidates]})
                        vals.append(None);continue
                    x=exact[0]
                    key=ident(x["player_id"])
                    if key in used:vals.append(None);continue
                    used.add(key)
                    vals.append(integer(x.get("plus_minus")))
                opponent=next(x for x in teams if x!=t)
                if any(v is None for v in vals) or sum(vals)!=5*(totals[t]-totals[opponent]) or any(p.get("plus_minus") is not None and p["plus_minus"]!=v for p,v in zip(ar,vals)):
                    result.setdefault("issues",[]).append({"team":t,"reason":"incomplete or non-reconciling plus/minus","mismatches":mismatch,"sum":sum(v for v in vals if v is not None),"expected":5*(totals[t]-totals[opponent])});continue
                for p,v in zip(ar,vals):
                    if p.get("plus_minus") is None:
                        p["plus_minus"]=v
                        report["new_values"]+=1
                        result["recovered"]+=1
                result.setdefault("verified_teams",[]).append(t)
        except Exception as e:
            result["error"]=str(e)[:400]
        print(eid,result,flush=True)
    assert original==[{k:v for k,v in p.items() if k!="plus_minus"} for p in rows]
    assert all(prev_pm[(p["espn_event_id"],p["player_id"])] in (None,p.get("plus_minus")) for p in rows)
    report["plus_minus_total"]=sum(p.get("plus_minus") is not None for p in rows)
    report["appearances"]=len(rows)
    REPORT.write_text(json.dumps(report,indent=2)+"\n")
    if report["new_values"]:PLAYERS.write_text(json.dumps(rows,indent=2)+"\n")
    print("RECOVERED",report["new_values"],"TOTAL",report["plus_minus_total"],flush=True)
if __name__=="__main__":
    main()
