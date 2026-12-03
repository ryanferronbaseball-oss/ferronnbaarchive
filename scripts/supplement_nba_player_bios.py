#!/usr/bin/env python3
"""Fill missing draft status or pre-NBA background using official NBA player info.
Match exact normalized player name AND ESPN-verified birth date; retain ESPN fields.
NBA SCHOOL may mean a school, high school or overseas club, so store separately."""
import concurrent.futures as cf
import json
import re
import unicodedata
from pathlib import Path
from nba_api.stats.static import players
from nba_api.stats.endpoints import commonplayerinfo

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"data"
OUT=DATA/"nba_player_bios.json"
REPORT=DATA/"nba_player_bio_supplement_report.json"
def norm(x):
    return re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",str(x or "")).encode("ascii","ignore").decode().lower())
def missing(b):
    return not b.get("college") or not (b.get("draft_pick") or b.get("draft_status"))
def collect(item):
    pid,b,index=item
    result={}
    candidates=index.get(norm(b["name"]),[])
    if not candidates:
        return pid,result,"official NBA name match unavailable"
    for p in candidates:
        try:
            ds=commonplayerinfo.CommonPlayerInfo(player_id=p["id"],timeout=15).common_player_info.get_data_frame().to_dict("records")
            if len(ds)!=1:
                continue
            d=ds[0]
            if str(d.get("PERSON_ID"))!=str(p["id"]) or str(d.get("BIRTHDATE",""))[:10]!=b.get("birth_date"):
                continue
            result["nba_player_id"]=p["id"]
            school=str(d.get("SCHOOL") or "").strip()
            if not b.get("college") and school and school.lower() not in ("nan","none","null","n/a","--"):
                result["pre_nba_school_team"]=school
            if not (b.get("draft_pick") or b.get("draft_status")):
                vals=[str(d.get(k) or "").strip() for k in ("DRAFT_YEAR","DRAFT_ROUND","DRAFT_NUMBER")]
                if any(v.lower()=="undrafted" for v in vals):
                    result["draft_status"]="Undrafted"
                elif all(v.isdigit() for v in vals):
                    year,rnd,pick=map(int,vals)
                    if 1947<=year<=2026 and 1<=rnd<=15 and 1<=pick<=300:
                        result.update(draft_year=year,draft_round=rnd,draft_pick=pick)
            return pid,result,None
        except Exception as exc:
            return pid,result,str(exc)[:180]
    return pid,result,"NBA identity not confirmed by birth date"
def main():
    data=json.loads(OUT.read_text())
    index={}
    for p in players.get_players():
        index.setdefault(norm(p["full_name"]),[]).append(p)
    todo=[(pid,b,index) for pid,b in data.items() if missing(b)]
    errors={}
    added=0
    with cf.ThreadPoolExecutor(max_workers=3) as pool:
        for pid,extra,err in pool.map(collect,todo):
            if err:
                errors[pid]=err
            if extra:
                url="https://www.nba.com/player/"+str(extra["nba_player_id"])
                b=data[pid]
                for k,v in extra.items():
                    if not b.get(k):
                        b[k]=v
                        b.setdefault("sources",{})[k]=url
                        if k!="nba_player_id":
                            added+=1
    report={"players":len(data),"targeted":len(todo),"fields_added":added,"draft_resolved":sum(bool(b.get("draft_pick") or b.get("draft_status")) for b in data.values()),"college":sum(bool(b.get("college")) for b in data.values()),"college_or_pre_nba_background":sum(bool(b.get("college") or b.get("pre_nba_school_team")) for b in data.values()),"explicit_undrafted":sum(b.get("draft_status")=="Undrafted" for b in data.values()),"issues":errors}
    if added:
        OUT.write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n")
    REPORT.write_text(json.dumps(report,indent=2)+"\n")
    print({k:v for k,v in report.items() if k!="issues"},flush=True)
if __name__=="__main__":
    main()
