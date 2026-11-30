#!/usr/bin/env python3
"""Apply independently corroborated pitching order changes; all other stats invariant."""
import json,re
from collections import defaultdict,Counter
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
import requests
from bs4 import BeautifulSoup
from audit_pitching_order import load,dump,slug,normalize_name,align,parse_table

def tokens(s): return slug(s).split("-")
def matches(raw,player):
    raw=raw.strip(" .;")
    a=tokens(normalize_name(raw)); b=tokens(player)
    if a==b: return True
    if len(a)==1: return len(b)>1 and a[0]==b[-1]
    if len(a)>=2 and len(b)>=2:
        # Handles LAST, F and F LAST, and multi-part surnames.
        if a[1:]==b[1:] and (a[0]==b[0] or len(a[0])==1 and b[0].startswith(a[0])): return True
        if a[:-1]==b[1:] and len(a[-1])==1 and b[0].startswith(a[-1]): return True
    return False

def events(soup,all_arms):
    out=[]
    for tr in soup.find_all("tr"):
        cells=tr.find_all(["td","th"],recursive=False)
        if not cells: continue
        raw=cells[0].get_text(" ",strip=True)
        m=re.fullmatch(r"(.+?)\s+to\s+(?:p|pitcher)(?:\s+for\s+(.+?))?\.?",raw,re.I)
        if not m: continue
        cand=[p for p in all_arms if matches(m[1],p["player"])]
        if len(cand)!=1: continue
        prev=[p for p in all_arms if m[2] and matches(m[2],p["player"])]
        out.append((cand[0],prev[0] if len(prev)==1 else None,raw))
    return out

def main():
    rows=load("player_stats.json")
    bygame=defaultdict(list)
    for r in rows:
        if r.get("pitching") is not None: bygame[r["game_id"]].append(r)
    candidates=[g for g in load("pitching_order_audit.json")["games"] if g["status"]=="order_discrepancy"]
    def inspect(g):
        gid=g["game_id"]; report={"game_id":gid,"date":g["date"],"source_url":g["source_url"],"teams":[]}
        try:
            response=requests.get(g["source_url"],timeout=30,headers={"User-Agent":"Mozilla/5.0"})
            response.raise_for_status()
            soup=BeautifulSoup(response.text,"html.parser")
            arms=bygame[gid]; parsed=[]
            for t in soup.find_all("table"):
                v=parse_table(t)
                if v and v not in parsed: parsed.append(v)
            if len(parsed)!=2: raise ValueError("fresh official table count differs")
            ev=events(soup,arms)
        except Exception as e: return dict(report,status="manual_review",reason=str(e)),[]
        patches=[]
        for t in g["teams"]:
            team=t["team"]; expected=t["official_table_order"]; ps=[r for r in arms if r["team"]==team]
            changes=[c for c in g["changes"] if c["team"]==team]
            if not changes: continue
            res={"team":team,"old_order":t["archived_order"],"official_order":expected}
            report["teams"].append(res)
            try:
                orders=[]
                for table in parsed:
                    try: orders.append(align(table,ps))
                    except ValueError: pass
                if len(orders)!=1 or [p["player"] for p in orders[0]]!=expected: raise ValueError("fresh full pitching table does not confirm audit")
                order=orders[0]; ids=[p["player_id"] for p in order]
                # Play-by-play sometimes appears twice on Sidearm. Deduplicate
                # pitcher entries in order of first appearance, retaining evidence.
                observed=[]; proof=[]; prior_conflicts=[]
                for p,prev,raw in ev:
                    if p["team"]!=team or p["player_id"] in observed: continue
                    observed.append(p["player_id"]); proof.append(raw)
                    i=ids.index(p["player_id"])
                    if prev and prev["team"]==team and i>0 and prev["player_id"]!=ids[i-1]:
                        prior_conflicts.append(raw)
                res["play_by_play_evidence"]=proof
                # The full sequence of incoming relievers independently proves
                # the starter by elimination; if incomplete, defer that team.
                if observed!=ids[1:] or prior_conflicts:
                    raise ValueError("PBP substitutions incomplete or conflict with official table; observed "+str(observed)+" conflicts "+str(prior_conflicts))
                old={c["player_id"]:c["old_index"] for c in changes}
                for i,p in enumerate(order):
                    allowed=(old.get(p["player_id"],i),i)
                    if p.get("pitching_appearance_index") not in allowed: raise ValueError("archived index changed since audit")
                local=[(p,i) for i,p in enumerate(order) if p.get("pitching_appearance_index")!=i]
                patches.extend(local)
                res.update(status="verified",changed_rows=len(local),starter=order[0]["player"])
            except Exception as e:
                res.update(status="manual_review",reason=str(e))
        statuses={t["status"] for t in report["teams"]}
        status="verified" if statuses=={"verified"} else "partial" if "verified" in statuses else "manual_review"
        return dict(report,status=status),patches
    with ThreadPoolExecutor(max_workers=6) as pool: results=list(pool.map(inspect,candidates))
    before=deepcopy(rows)
    report=[]; changed=0
    for r,patches in results:
        for p,i in patches:
            p["pitching_appearance_index"]=i; changed+=1
        report.append(r)
        print(r["game_id"],r["status"],len(patches),flush=True)
    for a,b in zip(before,rows):
        assert {k:v for k,v in a.items() if k!="pitching_appearance_index"}=={k:v for k,v in b.items() if k!="pitching_appearance_index"}
    for r in report:
        for t in r["teams"]:
            if t["status"]=="verified":
                ps=[p for p in bygame[r["game_id"]] if p["team"]==t["team"]]
                assert sorted(p["pitching_appearance_index"] for p in ps)==list(range(len(ps)))
    if changed: dump("player_stats.json",rows)
    summary=dict(Counter(r["status"] for r in report))
    summary["changed_rows"]=changed
    summary["verified_teams"]=sum(t["status"]=="verified" for r in report for t in r["teams"])
    dump("pitching_order_corrections.json",{"summary":summary,"games":report,"scope":"23 audit discrepancies; independently corroborate full official pitching order by complete play-by-play incoming pitcher sequence; only index changes"})
    print(json.dumps(summary),flush=True)
if __name__=="__main__": main()
