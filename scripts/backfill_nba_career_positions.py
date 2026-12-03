#!/usr/bin/env python3
"""Determine career-primary positions from Basketball-Reference season totals.
Match name and season age to the verified ESPN birth date, plus witnessed team.
Preserve ESPN position and manually reviewed career-primary classifications.
"""
import csv
import datetime as dt
import io
import json
import re
import unicodedata
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import Request,urlopen

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"data"
BIOS=DATA/"nba_player_bios.json"
REPORT=DATA/"nba_career_position_report.json"
RECENT="https://aidb.si/d/nba-player-seasons-2000-present"
LABELS={"PG":"Point Guard","SG":"Shooting Guard","SF":"Small Forward","PF":"Power Forward","C":"Center"}
TEAMS={"1":{"ATL"},"2":{"BOS"},"3":{"NOH","NOK","NOP"},"4":{"CHI"},"5":{"CLE"},"7":{"DEN"},"9":{"GSW"},"10":{"HOU"},"12":{"LAC"},"13":{"LAL"},"14":{"MIA"},"16":{"MIN"},"18":{"NYK"},"21":{"PHO","PHX"},"23":{"SAC"},"24":{"SAS"},"25":{"OKC","SEA"},"26":{"UTA"},"30":{"CHA","CHH","CHO"}}
ALIASES={"reggiebullockjr":"reggiebullock","marcelinhohuertas":"marcelohuertas","nene":"nene","didierilungambenga":"djmbenga","walterherrmannheinrich":"walterherrmann","josemanuelcalderon":"josecalderon"}
def norm(s):
    s=re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",str(s or "")).encode("ascii","ignore").decode().lower())
    return ALIASES.get(s,s)
def fetch(url):
    with urlopen(Request(url,headers={"User-Agent":"CourtsideArchive/1.0"}),timeout=30) as r:return r.read().decode("utf-8-sig")
class Links(HTMLParser):
    def __init__(self):
        super().__init__();self.links=[]
    def handle_starttag(self,tag,attrs):
        if tag=="a":
            a=dict(attrs)
            if a.get("href"):self.links.append(a["href"])
def historical_url():
    parser=Links();parser.feed(fetch("https://aidb.si/d"))
    for x in parser.links:
        if "nba-player-seasons" in x and "1999" in x and "2000-present" not in x:
            return urljoin("https://aidb.si",x).removesuffix(".html")
    raise RuntimeError("Historical season dataset link not located")
def read(url):
    rows=list(csv.DictReader(io.StringIO(fetch(url+".csv"))))
    required={"br_id","player","year","age","teams","position","minutes"}
    if not rows or not required.issubset(rows[0]):raise ValueError("Unexpected season schema")
    return rows
def age_at(b,y):
    d=dt.date(y,2,1)
    return d.year-b.year-((d.month,d.day)<(b.month,b.day))
def season(date):
    return int(date[:4])+(int(date[5:7])>=10)
def main():
    bios=json.loads(BIOS.read_text())
    appearances=defaultdict(list)
    for p in json.loads((DATA/"player_boxscores_espn.json").read_text()):appearances[p["player_id"]].append(p)
    sources=[RECENT];rows=read(RECENT);source_issues=[]
    try:
        u=historical_url();rows.extend(read(u));sources.append(u)
    except Exception as e:
        source_issues.append(str(e))
    names=defaultdict(set);by_id=defaultdict(list)
    for r in rows:
        if r["br_id"]:
            names[norm(r["player"])].add(r["br_id"]);by_id[r["br_id"]].append(r)
    report={"source":"Basketball-Reference season totals via AIDb","datasets":sources,"source_issues":source_issues,"players":len(bios),"matched":0,"manual_preserved":0,"changes":[],"unresolved":[]}
    for pid,b in bios.items():
        if b.get("career_position_method")=="Career-primary editorial classification":
            report["manual_preserved"]+=1;continue
        try:
            birth=dt.date.fromisoformat(b["birth_date"])
            candidates=[]
            for rid in names[norm(b["name"])]:
                rs=by_id[rid]
                matches=[r for r in rs if r["age"] and int(r["age"])==age_at(birth,int(r["year"]))]
                if not matches:continue
                verified=any(int(r["year"])==season(p["date"]) and set(re.findall(r"[A-Z]{2,3}",r["teams"]))&TEAMS.get(str(p["team_id"]),set()) for r in matches for p in appearances[pid])
                if verified:candidates.append((rid,matches))
            if len(candidates)!=1:raise ValueError("No unique name, age and witnessed-team match")
            rid,rs=candidates[0];weights=Counter();seen=set()
            for r in rs:
                if r["year"] in seen:raise ValueError("Duplicate season row")
                seen.add(r["year"])
                pos=r["position"].split("-")[0].strip()
                if pos in LABELS and r["minutes"]:weights[pos]+=int(float(r["minutes"]))
            if not weights:raise ValueError("No recognized position minutes")
            ranking=weights.most_common()
            primary=LABELS[ranking[0][0]]
            b["career_position"]=primary
            b["career_position_method"]="Primary season position weighted by regular-season minutes"
            b["career_position_minutes"]=dict(weights)
            b["career_position_seasons"]=len(seen)
            b["sources"]["career_position"]=RECENT
            b["career_position_br_id"]=rid
            report["matched"]+=1
            if b.get("position")!=primary:report["changes"].append({"name":b["name"],"espn":b.get("position"),"career":primary})
        except Exception as e:
            report["unresolved"].append({"player_id":pid,"name":b["name"],"reason":str(e)})
    report["career_positions_total"]=sum(bool(b.get("career_position")) for b in bios.values())
    BIOS.write_text(json.dumps(bios,indent=2,ensure_ascii=False)+"\n")
    REPORT.write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n")
    print({k:v for k,v in report.items() if k not in ("changes","unresolved")},flush=True)
if __name__=="__main__":main()
