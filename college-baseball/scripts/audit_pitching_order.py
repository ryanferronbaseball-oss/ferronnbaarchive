#!/usr/bin/env python3
"""Audit pitching order against independent official pitching tables.
Only change appearance indices after complete, unique name/stat reconciliation.
PDF, ambiguous, and missing sources are reported, never guessed.
"""
import datetime, json, re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from itertools import permutations
from pathlib import Path
import requests
from bs4 import BeautifulSoup
from import_sidearm_pilot import table_head, normalize_name, slug, innings_outs

D=Path(__file__).resolve().parents[1]/"data"
def load(n): return json.loads((D/n).read_text())
def dump(n,v): (D/n).write_text(json.dumps(v,ensure_ascii=False,indent=2)+"\n")
FIELDS=("outs","hits","runs","earnedRuns","baseOnBalls","strikeOuts")
HEAD=("H","R","ER","BB","SO")
def parse_table(t):
    hd=table_head(t)
    if not all(k in hd for k in ("Player","IP",*HEAD)): return None
    tail=hd[hd.index("IP")+1:]
    if len(tail)!=len(set(tail)) or not all(k in tail for k in HEAD): return None
    vals=[]
    for tr in t.find_all("tr"):
        cells=tr.find_all(["td","th"],recursive=False)
        raw=" ".join(c.get_text(" ",strip=True) for c in cells).strip()
        if not raw or raw.startswith("Player ") or re.match(r"^(?:team\s+)?totals?\b",raw,re.I): continue
        tokens=raw.split()
        if len(tokens)<len(tail)+2: continue
        data=dict(zip(tail,tokens[-len(tail):]))
        prefix=tokens[:-len(tail)]
        if not re.fullmatch(r"\d+\.[012]",prefix[-1]) or not all(re.fullmatch(r"\d+",data[k]) for k in HEAD): continue
        name=normalize_name(" ".join(prefix[:-1]))
        vals.append((name,(innings_outs(prefix[-1],name),*(int(data[k]) for k in HEAD))))
    return vals or None
def align(table,arms):
    if len(table)!=len(arms): raise ValueError("pitcher count differs")
    ordered=[]; used=set()
    for name,sig in table:
        matches=[i for i,p in enumerate(arms) if i not in used and slug(name)==slug(p["player"]) and tuple(p["pitching"].get(k) for k in FIELDS)==sig]
        if len(matches)!=1: raise ValueError("unmatched or ambiguous name/stat line: "+name)
        i=matches[0]; used.add(i); ordered.append(arms[i])
    return ordered
def source_tables(g):
    url=g.get("source_url") or ""
    if not url.startswith(("https://","http://")): raise ValueError("no official source URL")
    if re.search(r"\.pdf(?:$|[?#])",url,re.I): raise ValueError("PDF needs separate gamebook review")
    resp=requests.get(url,timeout=25,headers={"User-Agent":"Mozilla/5.0"})
    resp.raise_for_status()
    soup=BeautifulSoup(resp.text,"html.parser")
    dt=datetime.date.fromisoformat(g["date"])
    m,d,y=dt.month,dt.day,dt.year
    variants=(g["date"],f"{m}/{d}/{y}",f"{m:02}/{d:02}/{y}",f"{m}/{d}/{y%100:02}",f"{m:02}/{d:02}/{y%100:02}",f"{dt:%b} {d}, {y}",f"{dt:%B} {d}, {y}",f"{dt:%b %d, %Y}",f"{dt:%B %d, %Y}")
    page=soup.get_text(" ",strip=True).casefold()
    if not any(v.casefold() in page for v in variants): raise ValueError("source date not confirmed")
    tables=[]
    for t in soup.find_all("table"):
        v=parse_table(t)
        if v and v not in tables: tables.append(v)
    if len(tables)!=2: raise ValueError("expected two independent official pitching tables; found "+str(len(tables)))
    return tables
def main():
    rows=load("player_stats.json")
    games=load("games.json")
    bygame=defaultdict(list)
    for r in rows:
        if r.get("pitching") is not None: bygame[r["game_id"]].append(r)
    def inspect(g):
        gid=g["id"]; arms=bygame[gid]
        teams=(g["away"],g["home"])
        groups={team:[p for p in arms if p["team"]==team] for team in teams}
        result={"game_id":gid,"date":g["date"],"away":teams[0],"home":teams[1],"source_url":g.get("source_url"),"teams":[]}
        if g.get("boxscore_backfill_excluded") or not arms:
            return dict(result,status="excluded_or_no_pitching_rows"),[]
        for team,ps in groups.items():
            indices=[p.get("pitching_appearance_index") for p in ps]
            result["teams"].append({"team":team,"pitchers":len(ps),"two_way":[p["player"] for p in ps if p.get("batting") is not None],"archived_order":[{"player":p["player"],"index":p.get("pitching_appearance_index")} for p in sorted(ps,key=lambda p:(p.get("pitching_appearance_index") if isinstance(p.get("pitching_appearance_index"),int) else 999,p["player"]))],"valid_indices":all(type(i) is int for i in indices) and sorted(indices)==list(range(len(ps)))})
        try:
            if not all(groups.values()) or sum(map(len,groups.values()))!=len(arms): raise ValueError("archived pitching team mismatch")
            tables=source_tables(g)
            solutions=[]
            for order in permutations(teams):
                try: solutions.append({team:align(t,groups[team]) for team,t in zip(order,tables)})
                except ValueError: pass
            if len(solutions)!=1: raise ValueError("could not uniquely match both full official pitching tables by player and IP/H/R/ER/BB/SO")
            ordered=solutions[0]
            changes=[]
            for t in result["teams"]:
                ps=ordered[t["team"]]
                t["official_table_order"]=[p["player"] for p in ps]
                t["official_table_starter"]=ps[0]["player"]
                for index,p in enumerate(ps):
                    if p.get("pitching_appearance_index")!=index:
                        changes.append((p,index))
            result["changes"]=[{"team":p["team"],"player":p["player"],"player_id":p["player_id"],"old_index":p.get("pitching_appearance_index"),"official_table_index":i} for p,i in changes]
            return dict(result,status="order_discrepancy" if changes else "table_order_agrees"),changes
        except Exception as e:
            return dict(result,status="manual_review",reason=str(e)),[]
    with ThreadPoolExecutor(max_workers=8) as pool:
        audited=list(pool.map(inspect,games))
    report=[r for r,_ in audited]
    from collections import Counter
    summary=dict(Counter(r["status"] for r in report))
    summary["candidate_index_changes"]=sum(len(c) for _,c in audited)
    # Deliberately report only: a source table can itself be nonchronological.
    # Confirm first-inning pitcher / substitutions before applying discrepancies.
    dump("pitching_order_audit.json",{"scope":"All stored college baseball games; independent official HTML pitching table reconciliation; PDF/manual follow-up","mode":"audit_only; no player stats modified; confirm first-inning starter and relief chronology before application","summary":summary,"games":report})
    print(json.dumps(summary),flush=True)
    for r in report:
        if r["status"]=="order_discrepancy": print(r["game_id"],r["changes"],flush=True)
if __name__=="__main__": main()
