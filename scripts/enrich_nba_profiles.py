#!/usr/bin/env python3
"""Enrich newly witnessed NBA players without overwriting reviewed records.
NBA Stats awards are keyed to an independently birth-date-verified NBA ID.
Olympic matches are checked against the historical roster dataset and age.
Failures are explicit and retried; missing source data never means no award.
"""
import datetime as dt
import json
import re
import tempfile
from collections import defaultdict
from pathlib import Path
from urllib.request import Request, urlopen
from backfill_nba_player_bios import collect, norm, DATA, OUT
from nba_api.stats.static import players
from nba_api.stats.endpoints import commonplayerinfo, playerawards

REPORT = DATA / "nba_profile_enrichment_report.json"
OLY_URL = "https://raw.githubusercontent.com/moderndive/olympicAthletes/main/data/basketball_athletes.rda"
FILES = {
    "career": "nba_career_awards.json", "titles": "nba_championships.json",
    "legacy": "nba_legacy_honors.json", "years": "nba_award_years.json",
    "olympics": "nba_olympic_representation.json",
}
def load(p):
    return json.loads(p.read_text())
def save(p, obj):
    p.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")
def fetch(url):
    return urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0 CourtsideArchive/1.0"}), timeout=25)
def check_headshot(pid, nba_id=None):
    urls = ["https://a.espncdn.com/i/headshots/nba/players/full/" + pid.split(":")[-1] + ".png"]
    if nba_id:
        urls.append("https://cdn.nba.com/headshots/nba/latest/1040x760/" + str(nba_id) + ".png")
    for url in urls:
        try:
            with fetch(url) as r:
                if r.headers.get("Content-Type", "").startswith("image/") and r.read(8).startswith(b"\x89PNG"):
                    return url
        except Exception:
            pass
    raise ValueError("No verified headshot response")
def identity(bio):
    birth = bio.get("birth_date")
    if not birth:
        raise ValueError("Missing verified birth date")
    if bio.get("nba_player_id"):
        candidates = [bio["nba_player_id"]]
    else:
        candidates = [p["id"] for p in players.get_players() if norm(p["full_name"]) == norm(bio["name"])]
    matches = []
    for nid in candidates:
        rows = commonplayerinfo.CommonPlayerInfo(player_id=nid, timeout=20).common_player_info.get_data_frame().to_dict("records")
        if len(rows) == 1:
            d = rows[0]
            if str(d["PERSON_ID"]) == str(nid) and str(d["BIRTHDATE"])[:10] == birth and norm(d["DISPLAY_FIRST_LAST"]) == norm(bio["name"]):
                matches.append((nid,d))
    if len(matches) != 1:
        raise ValueError("NBA name and birth date identity not uniquely confirmed")
    return matches[0]
def enrich_info(bio, nid, info):
    url = "https://www.nba.com/player/" + str(nid)
    fields = {"nba_player_id": nid}
    school = str(info.get("SCHOOL") or "").strip()
    if not bio.get("college") and school.lower() not in ("", "nan", "none", "null", "n/a", "--"):
        fields["pre_nba_school_team"] = school
    if not (bio.get("draft_pick") or bio.get("draft_status")):
        draft = [str(info.get(k) or "").strip() for k in ("DRAFT_YEAR","DRAFT_ROUND","DRAFT_NUMBER")]
        if any(x.lower()=="undrafted" for x in draft):
            fields["draft_status"] = "Undrafted"
        elif all(x.isdigit() for x in draft):
            year, rnd, pick = map(int,draft)
            if 1947 <= year <= dt.date.today().year and 1 <= rnd <= 15 and 1 <= pick <= 300:
                fields.update(draft_year=year,draft_round=rnd,draft_pick=pick)
    for k,v in fields.items():
        if not bio.get(k):
            bio[k]=v
            bio.setdefault("sources",{})[k]=url
def add_record(dst, key, item):
    rows = dst.setdefault(key, [])
    if item not in rows:
        rows.append(item)
def update_awards(data, ident, name, nid):
    rows = playerawards.PlayerAwards(player_id=nid, timeout=25).get_data_frames()[0].to_dict("records")
    career, titles, legacy, years = ({}, {}, {}, {})
    legacy_map = {
        "nba finals most valuable player": "finals_mvp", "nba finals mvp": "finals_mvp",
        "nba defensive player of the year": "dpoy", "nba rookie of the year": "rookie",
        "nba sixth man of the year": "sixth", "nba most improved player": "improved",
    }
    ranks = {"1":"First Team","2":"Second Team","3":"Third Team"}
    unknown = []
    for r in rows:
        if str(r.get("PERSON_ID")) != str(nid):
            raise ValueError("Award identity mismatch")
        desc = str(r.get("DESCRIPTION") or "").strip().lower()
        season = str(r.get("SEASON") or "")
        if not re.fullmatch(r"\d{4}-\d{2}", season):
            if desc and not any(x in desc for x in ("month","week","retired","anniversary")):
                unknown.append(desc)
            continue
        year = int(season[:4])+1
        selection = ranks.get(str(r.get("ALL_NBA_TEAM_NUMBER")).split(".")[0])
        record={"season":season}
        if desc in ("nba champion","nba championship"):
            add_record(years,"championships",year)
        elif desc in ("nba most valuable player","nba mvp"):
            add_record(years,"mvp",record)
        elif desc in ("all-nba team","all-nba"):
            if selection: add_record(years,"all_nba",{**record,"selection":selection})
            else: unknown.append(desc+" missing team number")
        elif desc in ("nba all-star","nba all-star selection","all-star"):
            add_record(years,"all_star",year)
        elif desc in ("all-defensive team","nba all-defensive team"):
            if selection in ("First Team","Second Team"): add_record(legacy,"all_defensive",{**record,"selection":selection})
            else: unknown.append(desc+" missing team number")
        elif desc in legacy_map:
            add_record(legacy,legacy_map[desc],record)
        elif desc in ("all-rookie team","nba all-rookie team"):
            # Current archive's badges do not include All-Rookie teams.
            continue
        elif any(x in desc for x in ("week","month","rising stars","all-star game mvp","sportsmanship","community","cup","hustle")):
            continue
        elif desc:
            unknown.append(desc)
    # Merge positive evidence only; never delete manually verified records.
    dest_years=data["years"]["players"].setdefault(ident,{}) if years else data["years"]["players"].get(ident,{})
    for k,v in years.items():
        for item in v: add_record(dest_years,k,item)
        dest_years[k].sort(key=lambda x:x.get("season","") if isinstance(x,dict) else x)
    if "championships" in dest_years:
        dest=data["titles"]["players"].setdefault(ident,{"name":name})
        dest["championships"]=max(dest.get("championships",0),len(dest_years["championships"]))
    for k in ("all_nba","mvp","all_star"):
        if k in dest_years:
            dest=data["career"]["players"].setdefault(ident,{"name":name})
            if k=="all_star": dest[k]=max(dest.get(k,0),len(dest_years[k]))
            else:
                dest[k]=True
                dest[k+"_count"]=max(dest.get(k+"_count",0),len(dest_years[k]))
    if legacy:
        dest=data["legacy"]["players"].setdefault(ident,{"name":name})
        for k,v in legacy.items():
            for item in v: add_record(dest,k,item)
            dest[k].sort(key=lambda x:(x.get("season",""),x.get("selection","")))
    return sorted(set(unknown))
def olympic_rows():
    import pyreadr
    with tempfile.TemporaryDirectory() as tmp:
        p=Path(tmp)/"basketball.rda"
        with fetch(OLY_URL) as r: p.write_bytes(r.read())
        obj=pyreadr.read_r(str(p))
        df=next(iter(obj.values()))
        required={"name","year","noc","age","sex"}
        if not required.issubset(df.columns) or len(df)<4000 or int(df.year.max())<2024:
            raise ValueError("Unexpected or incomplete Olympic roster data")
        return df.to_dict("records")
def olympics(data, rows, bio, ident):
    birth=dt.date.fromisoformat(bio["birth_date"])
    hits=[]
    ambiguous=False
    for row in rows:
        if norm(row["name"])!=norm(bio["name"]) or str(row["sex"]).lower() not in ("m","male","men"): continue
        year=int(row["year"])
        try:
            age=int(row["age"])
        except (TypeError,ValueError,OverflowError):
            ambiguous=True; continue
        if abs((year-birth.year)-age)<=1:
            hits.append((str(row["noc"]),year))
    if ambiguous:
        raise ValueError("Olympic roster match needs identity review")
    if hits:
        teams={x[0] for x in hits}
        if len(teams)!=1: raise ValueError("Multiple Olympic countries require manual review")
        team=next(iter(teams))
        if team not in data["olympics"]["countries"]:
            raise ValueError("Unmapped Olympic country "+team)
        dest=data["olympics"]["players"].get(ident)
        if dest and dest.get("team")!=team: raise ValueError("Existing Olympic country differs")
        data["olympics"]["players"][ident]={**(dest or {}),"team":team,"years":sorted(set((dest or {}).get("years",[]))|{y for _,y in hits})}
    return "matched" if hits else "no exact name-and-age match; review aliases and 3x3"
def main():
    bios=load(OUT)
    report=load(REPORT) if REPORT.exists() else {"legacy_baseline":[],"players":{}}
    data={k:load(DATA/v) for k,v in FILES.items()}
    groups={}
    for row in load(DATA/"player_boxscores_espn.json"):
        pid=row["player_id"]
        g=groups.setdefault(pid,[set(),row["date"]])
        g[0].add(row["player"]); g[1]=min(g[1],row["date"])
    baseline=set(report["legacy_baseline"])
    targets=[p for p in sorted(groups) if p not in baseline and report["players"].get(p,{}).get("status")!="complete" or p not in bios]
    roster=None
    if targets:
        try: roster=olympic_rows()
        except Exception as e: report["olympic_source_error"]=str(e)[:250]
        else: report.pop("olympic_source_error",None)
    for pid in targets:
        ident=pid.removeprefix("espn:")
        names,first=groups[pid]
        state={"name":sorted(names)[0],"issues":[]}
        b=bios.get(pid,{})
        if not b.get("birth_date") or not b.get("position") or not (b.get("height") or b.get("height_inches")):
            _,fresh,errors=collect((pid,names,first))
            b={**fresh,**b,"sources":{**fresh["sources"],**b.get("sources",{})}}
            if b["sources"]: bios[pid]=b
            if errors: state["issues"].extend(errors)
        if not b.get("sources"):
            state["issues"].append("No source-backed biography")
        else:
            try:
                nid,info=identity(b)
                enrich_info(b,nid,info)
                labels=update_awards(data,ident,b["name"],nid)
                state["award_source"]="https://stats.nba.com/stats/playerawards?PlayerID="+str(nid)
                if labels: state["issues"].append("Unmapped award labels: "+", ".join(labels))
            except Exception as e: state["issues"].append("NBA identity or honors: "+str(e)[:250])
            required=bool(b.get("birth_date") and b.get("position") and (b.get("height") or b.get("height_inches")) and (b.get("college") or b.get("pre_nba_school_team")) and (b.get("draft_pick") or b.get("draft_status")))
            if not required: state["issues"].append("Biography has missing fields")
            if roster is not None:
                try: state["olympic_check"]=olympics(data,roster,b,ident)
                except Exception as e: state["issues"].append("Olympic review: "+str(e)[:250])
            else: state["issues"].append("Olympic roster source unavailable")
            try: state["headshot"]=check_headshot(pid,b.get("nba_player_id"))
            except Exception as e: state["issues"].append(str(e))
        # Name variants, 3x3, NBA75 and retired jerseys require reviewed evidence
        # rather than an inferred negative. Leave a durable review flag.
        state["review_scope"]="Check Olympic aliases/3x3 and legacy NBA75/retired-number honors if applicable."
        state["status"]="needs_review" if state["issues"] else "complete"
        report["players"][pid]=state
    for k in FILES:
        obj=data[k]
        if k=="titles": obj["_meta"]["reviewed_players"]=len(obj["players"])
        if k=="legacy":
            obj["_meta"]["matched_player_count"]=len(obj["players"])
            obj["_meta"]["attended_player_count"]=len(groups)
            for cat in obj["_meta"]["category_counts"]: obj["_meta"]["category_counts"][cat]=sum(cat in p for p in obj["players"].values())
        if k=="years":
            for cat in obj["_meta"]["counts"]: obj["_meta"]["counts"][cat]=sum(cat in p for p in obj["players"].values())
        save(DATA/FILES[k],obj)
    report["source_scope"]="NBA Stats PlayerAwards; Olympedia-derived basketball roster; ESPN/NBA identity and image sources. Missing/ambiguous evidence is flagged, not treated as no honors."
    report["witnessed_ids"]=len(groups)
    report["missing_bios"]=[p for p in sorted(groups) if p not in bios]
    save(OUT,bios)
    save(REPORT,report)
    print("NBA enrichment targets:",len(targets),"missing bios:",len(report["missing_bios"]),"review:",sum(p.get("status")=="needs_review" for p in report["players"].values()),flush=True)
if __name__=="__main__":
    main()
