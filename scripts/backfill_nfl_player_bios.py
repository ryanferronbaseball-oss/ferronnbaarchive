#!/usr/bin/env python3
"""Source-checked biographies for witnessed NFL players; separate from box scores."""
import concurrent.futures as cf
import datetime as dt
import json
import re
import unicodedata
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "nfl" / "data"
BASES = [
    "https://site.api.espn.com/apis/common/v3/sports/football/nfl/athletes/",
    "https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/athletes/",
]
OUT = DATA / "player_bios.json"
REPORT = DATA / "player_bio_report.json"

def norm(s):
    return re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFKD", str(s or "")).encode("ascii","ignore").decode().lower())

def fetch(url):
    req = Request(url, headers={"User-Agent":"Mozilla/5.0 CourtsideArchive/1.0","Accept":"application/json"})
    with urlopen(req, timeout=12) as r:
        return json.load(r)

def text_value(x):
    return str(x).strip() if isinstance(x, (str,int,float)) and str(x).strip() else None

def label(x):
    if isinstance(x, dict):
        return text_value(x.get("displayName") or x.get("name") or x.get("shortName") or x.get("abbreviation"))
    return text_value(x)

def number(x):
    try:
        n = int(x)
        return n if n >= 0 else None
    except (TypeError,ValueError):
        return None

def collect(item):
    pid, names, first = item
    ident = pid.split(":")[-1]
    bio = {"player_id":pid,"name":sorted(names)[0],"sources":{}}
    errors = []
    for base in BASES:
        url = base+ident
        try:
            d = fetch(url)
            a = d.get("athlete") or d
            if str(a.get("id")) != ident:
                raise ValueError("athlete ID mismatch")
            source_names = {norm(a.get(k)) for k in ("displayName","fullName","shortName")} - {""}
            if not source_names.intersection({norm(n) for n in names}):
                raise ValueError("athlete name mismatch")
            values = {}
            raw = a.get("dateOfBirth") or a.get("birthDate")
            if raw:
                birth = dt.date.fromisoformat(str(raw)[:10])
                age = (dt.date.fromisoformat(first)-birth).days/365.2425
                if 16 <= age <= 65:
                    values["birth_date"] = birth.isoformat()
            height = a.get("height")
            if isinstance(height,(int,float)) and 55 <= height <= 90:
                values["height_inches"] = height
            display = a.get("displayHeight")
            if isinstance(display,str) and display.strip():
                values["height"] = display.strip()
            weight = a.get("weight")
            if isinstance(weight,(int,float)) and 100 <= weight <= 450:
                values["weight_lbs"] = weight
            pos = label(a.get("position"))
            if pos:
                values["position"] = pos
            college = a.get("college") or a.get("school")
            school = label(college)
            if not school and isinstance(college,dict) and college.get("$ref"):
                try:
                    ref = college["$ref"]
                    if ref.startswith(("https://sports.core.api.espn.com/","http://sports.core.api.espn.com/")):
                        school = label(fetch(ref.replace("http://","https://",1)))
                except Exception:
                    pass
            if school:
                values["college"] = school
            draft = a.get("draft")
            if isinstance(draft,dict):
                year = number(draft.get("year"))
                rnd = number(draft.get("round"))
                pick = number(draft.get("selection") or draft.get("pick"))
                if year and 1936 <= year <= int(first[:4]):
                    values["draft_year"] = year
                    if rnd and rnd <= 30:
                        values["draft_round"] = rnd
                    if pick and pick <= 600:
                        values["draft_pick"] = pick
                    if draft.get("team"):
                        team = label(draft["team"])
                        if team:
                            values["draft_team"] = team
                if draft.get("undrafted") is True:
                    values["draft_status"] = "Undrafted"
            if a.get("undrafted") is True:
                values["draft_status"] = "Undrafted"
            for k,v in values.items():
                if k not in bio:
                    bio[k] = v
                    bio["sources"][k] = url
            if all(k in bio for k in ("birth_date","position","college")) and ("height" in bio or "height_inches" in bio) and ("draft_pick" in bio or "draft_status" in bio):
                break
        except Exception as exc:
            errors.append(str(exc)[:160])
    return pid,bio,errors

def main():
    rows=json.loads((DATA/"player_stats.json").read_text())
    groups={}
    for p in rows:
        g=groups.setdefault(str(p["athlete_id"]),[set(),p["date"]])
        g[0].add(p["player"])
        g[1]=min(g[1],p["date"])
    existing=json.loads(OUT.read_text()) if OUT.exists() else {}
    result=dict(existing)
    issues={}
    items=[(pid,names,first) for pid,(names,first) in sorted(groups.items())]
    with cf.ThreadPoolExecutor(max_workers=6) as pool:
        for pid,bio,errors in pool.map(collect,items):
            old=result.get(pid,{})
            old_sources=old.get("sources",{})
            merged={**bio,**old,"sources":{**bio["sources"],**old_sources}}
            if merged["sources"]:
                result[pid]=merged
            if errors:
                issues[pid]=errors
    count=lambda fn:sum(fn(result.get(pid,{})) for pid in groups)
    report={"players":len(groups),"profiles_with_source":count(lambda b:bool(b.get("sources"))),"birth_dates":count(lambda b:bool(b.get("birth_date"))),"positions":count(lambda b:bool(b.get("position"))),"heights":count(lambda b:bool(b.get("height") or b.get("height_inches"))),"college":count(lambda b:bool(b.get("college"))),"draft_year":count(lambda b:bool(b.get("draft_year"))),"draft_pick_or_explicit_undrafted":count(lambda b:bool(b.get("draft_pick") or b.get("draft_status"))),"source_errors":issues}
    OUT.write_text(json.dumps(result,indent=2,ensure_ascii=False)+"\n")
    REPORT.write_text(json.dumps(report,indent=2)+"\n")
    print({k:v for k,v in report.items() if k!="source_errors"},flush=True)

if __name__=="__main__":
    main()
