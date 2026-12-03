#!/usr/bin/env python3
"""Recover explicit draft status and pre-draft team from RealGM historical data.
NBAloveR is a published CRAN package; match name and witnessed-season team
where possible and never infer undrafted from absence."""
import json,re,unicodedata,tempfile
from pathlib import Path
from urllib.request import Request,urlopen
import pyreadr
ROOT=Path(__file__).resolve().parents[1];DATA=ROOT/"data";BIOS=DATA/"nba_player_bios.json"
URL="https://raw.githubusercontent.com/cran/NBAloveR/master/data/players.rda"
SOURCE="https://rdrr.io/cran/NBAloveR/man/players.html"
def norm(s):
    k=re.sub(r"[^a-z0-9]","",unicodedata.normalize("NFKD",str(s)).encode("ascii","ignore").decode().lower())
    return {"walterherrmannheinrich":"walterherrmann","reggiebullockjr":"reggiebullock","didierilungambenga":"djmbenga","marcelinhohuertas":"marcelohuertas"}.get(k,k)
def clean(v):
    s=str(v).strip()
    return "" if s.lower() in ("nan","none","na","<na>","-","") else s
def main():
    bios=json.loads(BIOS.read_text())
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)/"players.rda"
        with urlopen(Request(URL,headers={"User-Agent":"CourtsideArchive/1.0"}),timeout=40) as r:p.write_bytes(r.read())
        df=pyreadr.read_r(str(p))["players"]
    print("schema",list(df.columns),"rows",len(df),flush=True)
    assert {"Player","Draft.Status","PreDraftTeam","RookieYear"}.issubset(df.columns)
    rows=df.to_dict("records")
    report={"source":SOURCE,"resolved":[],"unresolved":[],"sample":rows[:2]}
    for pid,b in bios.items():
        need_draft=not (b.get("draft_pick") or b.get("draft_status"))
        need_bg=not (b.get("college") or b.get("pre_nba_school_team"))
        if not (need_draft or need_bg):continue
        matches=[x for x in rows if norm(x["Player"])==norm(b["name"])]
        # Disambiguate name using rookie year (plausible age, not after first witnessed season).
        birth=int(b["birth_date"][:4])
        first=min(p["date"] for p in logs if p["player_id"]==pid)
        def eligible(r):
            y=clean(r["RookieYear"])
            m=re.search(r"\d{4}",y)
            return bool(m and birth+17<=int(m.group())<=min(birth+40,int(first[:4])+1))
        matches=[x for x in matches if eligible(x)]
        if not matches:
            report["unresolved"].append({"name":b["name"],"reason":"no name and rookie-year match"});continue
        drafts={clean(x["Draft.Status"]) for x in matches}-{""}
        schools={clean(x["PreDraftTeam"]) for x in matches}-{""}
        changed=[]
        if need_draft and len(drafts)==1:
            status=next(iter(drafts))
            if "undrafted" in status.lower():
                b["draft_status"]="Undrafted";b["sources"]["draft_status"]=SOURCE;changed.append("draft_status")
        if need_bg and len(schools)==1:
            school=next(iter(schools))
            if school.lower() not in ("n/a","not available","unknown"):
                b["pre_nba_school_team"]=school;b["sources"]["pre_nba_school_team"]=SOURCE;changed.append("pre_nba_school_team")
        if changed:report["resolved"].append({"name":b["name"],"fields":changed,"draft":list(drafts),"background":list(schools)})
        if (need_draft and not (b.get("draft_status") or b.get("draft_pick"))) or (need_bg and not b.get("pre_nba_school_team")):
            report["unresolved"].append({"name":b["name"],"draft":list(drafts),"background":list(schools),"matches":len(matches)})
    report["draft_coverage"]=sum(bool(b.get("draft_status") or b.get("draft_pick")) for b in bios.values())
    report["background_coverage"]=sum(bool(b.get("college") or b.get("pre_nba_school_team")) for b in bios.values())
    BIOS.write_text(json.dumps(bios,indent=2,ensure_ascii=False)+"\n")
    (DATA/"nba_realgm_bio_report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False,default=str)+"\n")
    print("draft",report["draft_coverage"],"background",report["background_coverage"],"remaining",len(report["unresolved"]),flush=True)
if __name__=="__main__":
    logs=json.loads((DATA/"player_boxscores_espn.json").read_text());main()
