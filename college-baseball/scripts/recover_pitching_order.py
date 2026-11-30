#!/usr/bin/env python3
"""Recover the 47 unresolved pitching order audits from official sources.
No player data writes. Requires date, full pitcher name/stat matches, both teams.
"""
import datetime,io,json,re,subprocess,tempfile
from collections import Counter,defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse,parse_qs
import requests
from bs4 import BeautifulSoup
from pypdf import PdfReader
from audit_pitching_order import load,dump,parse_table,slug,normalize_name,FIELDS
from import_2024_statcrew import pitch_rows

ALTERNATES={
"cb-2017-04-20-byu-san-diego-att0001":["https://usdtoreros.com/custompages/sports/m-basebl/stats/2016-201736.html"],
"cb-2024-02-16-duke-indiana-att0225":["https://goduke.com/sports/baseball/stats/2024/indiana/boxscore/21657"],
"cb-2024-04-14-virginia-tech-georgia-tech-att0268":["https://ramblinwreck.com/boxscore/1371"],
"cb-2026-04-04-missouri-kentucky-att0405":["https://ukathletics.com/sports/baseball/schedule/2026/"],
}
# Two Cincinnati originals print the previous date. Already independently
# reconciled in import_2024_pdf.py using doubleheader, innings and score.
LEGACY={"cb-2018-02-18-cincinnati-san-diego-att0005":("Feb 17, 2018",1,(7,4)),
        "cb-2018-02-18-cincinnati-san-diego-att0006":("Feb 17, 2018",2,(3,4))}
def toks(s): return [x for x in slug(s).split("-") if x]
def match_name(src,arch):
    a=toks(normalize_name(src)); b=toks(arch)
    if not a or not b: return False
    if a==b: return True
    if len(a)==1: return a[0]==b[-1] or (len(b)==1 and a==b)
    if len(b)==1: return b[0]==a[-1]
    def same(first,last):
        return first[1:]==last[1:] and (first[0]==last[0] or (len(first[0])==1 and last[0].startswith(first[0])) or (len(last[0])==1 and first[0].startswith(last[0])))
    return same(a,b) or same([a[-1],*a[:-1]],b)
def signature(p):return tuple(p["pitching"].get(k) for k in FIELDS)
def align(t,arms):
    if len(t)!=len(arms):raise ValueError("pitcher count mismatch")
    result=[]; used=set()
    for name,sig in t:
        matches=[i for i,p in enumerate(arms) if i not in used and match_name(name,p["player"]) and signature(p)==tuple(sig)]
        if len(matches)!=1:raise ValueError("name/stat mismatch: "+name)
        i=matches[0];used.add(i);result.append(arms[i]["player_id"])
    return result
def dates(g):
    dt=datetime.date.fromisoformat(g["date"]);m,d,y=dt.month,dt.day,dt.year
    return (g["date"],f"{m}/{d}/{y}",f"{m:02}/{d:02}/{y}",f"{m}/{d}/{y%100:02}",f"{m:02}/{d:02}/{y%100:02}",f"{dt:%b} {d}, {y}",f"{dt:%B} {d}, {y}",f"{dt:%b %d, %Y}",f"{dt:%B %d, %Y}",f"{dt:%b} {d} {y}",f"{dt:%B} {d} {y}")
def date_ok(g,text):
    s=re.sub(r"\s+"," ",text).casefold()
    if any(v.casefold() in s for v in dates(g)):return True
    if g["id"] in LEGACY:
        d,n,scores=LEGACY[g["id"]]
        return d.casefold() in s and re.search(r"\bgame\s+"+str(n)+r"\b",s) and (g["away_score"],g["home_score"])==scores
    return False

def unique_order_from_tables(tables,groups):
    solutions=[]
    teams=list(groups)
    for a in tables:
        for b in tables:
            if a is b:continue
            try:
                sol={teams[0]:align(a,groups[teams[0]]),teams[1]:align(b,groups[teams[1]])}
                if sol not in solutions:solutions.append(sol)
            except ValueError:pass
    if len(solutions)!=1:raise ValueError("no unique pair of full source pitching tables")
    return solutions[0]

IP=re.compile(r"(?<![\d.])(\d+)\.([012])\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)(?=\s|$)")
def preceding_name(prefix,player):
    # Try only the trailing name portion before IP, removing scorer decision
    # markers and StatCrew dot leaders. Never accept stat-only matches.
    prefix=re.sub(r"(?:\(?[WLS]\s*[, ]\s*\d+(?:-\d+)?\)?|\([WLS]\))\s*$","",prefix,flags=re.I).strip()
    prefix=re.sub(r"\.{2,}\s*$","",prefix).strip()
    words=prefix.split()
    return any(match_name(" ".join(words[-n:]),player) for n in range(1,min(len(words),7)+1))
def line_order(text,groups):
    # Require recognizable pitching column headings to avoid interpreting
    # batting/summary tables as pitcher lines. Names+six stats must all match.
    if not re.search(r"\bIP\s+H\s+R\s+ER\s+BB\s+(?:SO|K)\b",text,re.I):
        raise ValueError("no pitching header in extracted text")
    allarms=[(team,p) for team,ps in groups.items() for p in ps]
    seen=defaultdict(list); evidence=defaultdict(list)
    for line in text.splitlines():
        for m in IP.finditer(line):
            sig=(int(m[1])*3+int(m[2]),*(int(m[i]) for i in range(3,8)))
            prefix=line[:m.start()].rstrip()
            candidates=[(t,p) for t,p in allarms if signature(p)==sig and preceding_name(prefix,p["player"])]
            if len(candidates)!=1:continue
            team,p=candidates[0];pid=p["player_id"]
            if pid in seen[team]:raise ValueError("duplicate matched pitcher in source section: "+p["player"])
            seen[team].append(pid);evidence[team].append(line.strip()[:250])
    if any(set(seen[t])!={p["player_id"] for p in ps} or len(seen[t])!=len(ps) for t,ps in groups.items()):
        raise ValueError("not all archived pitchers uniquely matched in extracted lines")
    return dict(seen),dict(evidence)

def html_results(response,g,groups):
    soup=BeautifulSoup(response.text,"html.parser")
    full=soup.get_text(" ",strip=True)
    if not date_ok(g,full):raise ValueError("official game date not confirmed")
    solutions=[]
    tables=[]
    for t in soup.find_all("table"):
        v=parse_table(t)
        if v and v not in tables:tables.append(v)
    try:solutions.append(("HTML pitching tables / exact stat signature and normalized name",unique_order_from_tables(tables,groups),{}))
    except ValueError:pass
    try:
        pre=soup.find("pre")
        statcrew=pitch_rows(soup,pre.get_text() if pre else "",list(groups))
        converted={t:[(name,(outs,*vals[:5])) for name,outs,vals in statcrew[t] if name.casefold()!="totals"] for t in groups}
        sol={t:align(converted[t],groups[t]) for t in groups}
        solutions.append(("StatCrew pitching sections",sol,{}))
    except Exception:pass
    for pre in soup.find_all("pre"):
        try:
            sol,evidence=line_order(pre.get_text(),groups)
            solutions.append(("StatCrew preformatted pitching lines",sol,evidence))
        except ValueError:pass
    return solutions

def pdf_results(response,g,groups,url):
    if not response.content.startswith(b"%PDF"):raise ValueError("source is not a PDF")
    reader=PdfReader(io.BytesIO(response.content))
    target=parse_qs(urlparse(url).fragment).get("page")
    # For season-wide compilations use the cited page plus one page each side.
    if target:
        ix=int(target[0])-1
        pages=range(max(0,ix-1),min(len(reader.pages),ix+2))
    elif len(reader.pages)<=12:pages=range(len(reader.pages))
    else:raise ValueError("multi-game PDF needs exact cited page")
    solutions=[]
    with tempfile.TemporaryDirectory() as temp:
        path=Path(temp)/"source.pdf";path.write_bytes(response.content)
        for i in pages:
            extracted=[]
            try:
                proc=subprocess.run(["pdftotext","-f",str(i+1),"-l",str(i+1),"-layout",str(path),"-"],capture_output=True,text=True,check=True,timeout=20)
                extracted.append(("PDF layout page "+str(i+1),proc.stdout))
            except Exception:pass
            try:extracted.append(("PDF text page "+str(i+1),reader.pages[i].extract_text() or ""))
            except Exception:pass
            for method,txt in extracted:
                if not date_ok(g,txt):continue
                try:
                    sol,evidence=line_order(txt,groups)
                    solutions.append((method,sol,evidence))
                except ValueError:pass
    return solutions

def inspect(g,groups,orig):
    result={"game_id":g["id"],"date":g["date"],"away":g["away"],"home":g["home"],"original_reason":orig["reason"],"attempts":[]}
    if not all(groups.values()):return dict(result,status="manual_review",reason="missing archived team")
    for team,ps in groups.items():
        opp=g["home"] if team==g["away"] else g["away"]
        side="home" if opp==g["home"] else "away"
        for key,field in (("runs","score"),("hits","hits")):
            v=g.get(side+"_"+field)
            if v is not None and all(p["pitching"].get(key) is not None for p in ps) and sum(p["pitching"][key] for p in ps)!=v:
                return dict(result,status="manual_review",reason="archived pitching totals do not match opponent "+field)
    sources=[g.get("source_url"),*ALTERNATES.get(g["id"],[])]
    for url in dict.fromkeys(x for x in sources if x):
        attempt={"url":url};result["attempts"].append(attempt)
        try:
            response=requests.get(url,timeout=45,headers={"User-Agent":"Mozilla/5.0"})
            response.raise_for_status()
            sol=pdf_results(response,g,groups,url) if response.content.startswith(b"%PDF") or re.search(r"\.pdf(?:$|[?#])",url,re.I) else html_results(response,g,groups)
            if not sol:raise ValueError("no complete name+stat pitching order with confirmed date")
            if any(x[1]!=sol[0][1] for x in sol[1:]):raise ValueError("source extraction methods disagree")
            order=sol[0][1]
            result.update(source_url=url,method=[x[0] for x in sol],evidence=next((x[2] for x in sol if x[2]),{}),teams=[])
            discrepancies=0
            for team,ps in groups.items():
                byid={p["player_id"]:p for p in ps}
                official=order[team]; changes=[]
                for i,pid in enumerate(official):
                    p=byid[pid]
                    if p.get("pitching_appearance_index")!=i:changes.append({"player":p["player"],"player_id":pid,"old_index":p.get("pitching_appearance_index"),"official_table_index":i})
                discrepancies+=len(changes)
                result["teams"].append({"team":team,"official_order":[byid[pid]["player"] for pid in official],"starter":byid[official[0]]["player"],"changes":changes,"two_way":[p["player"] for p in ps if p.get("batting") is not None]})
            attempt["status"]="reconciled"
            return dict(result,status="order_discrepancy" if discrepancies else "table_order_agrees",candidate_index_changes=discrepancies)
        except Exception as e:attempt["reason"]=str(e)[:700]
    return dict(result,status="manual_review",reason="no alternate source could be fully reconciled")

def main():
    targets={g["game_id"]:g for g in load("pitching_order_audit.json")["games"] if g["status"]=="manual_review"}
    assert len(targets)==47
    games=[g for g in load("games.json") if g["id"] in targets]
    assert len(games)==len(targets)
    rows=defaultdict(list)
    for r in load("player_stats.json"):
        if r.get("pitching") is not None and r["game_id"] in targets:rows[r["game_id"]].append(r)
    def run(g):
        teams=(g["away"],g["home"])
        groups={t:[p for p in rows[g["id"]] if p["team"]==t] for t in teams}
        try:return inspect(g,groups,targets[g["id"]])
        except Exception as e:return {"game_id":g["id"],"date":g["date"],"status":"manual_review","reason":str(e)}
    with ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(run,games))
    summary=dict(Counter(g["status"] for g in results))
    summary["candidate_index_changes"]=sum(g.get("candidate_index_changes",0) for g in results)
    dump("pitching_order_recovery.json",{"scope":"47 unresolved games; alternate HTML, StatCrew, PDF extraction; audit only, no player data writes","summary":summary,"games":results})
    for r in results:print(r["game_id"],r["status"],r.get("reason",""),flush=True)
    print(json.dumps(summary),flush=True)
if __name__=="__main__":main()
