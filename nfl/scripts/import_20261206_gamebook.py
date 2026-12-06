#!/usr/bin/env python3
"""Map official 2026-12-06 gamebook stat rows to real ESPN athlete IDs."""
import json, re, unicodedata
from pathlib import Path
from urllib.request import Request,urlopen
D=Path(__file__).resolve().parents[1]/"data"
G="nfl-2026-12-06-was-ten"
E="401873102"
BASE="https://site.api.espn.com/apis/site/v2/sports/football/nfl/"
def read(p):return json.loads((D/p).read_text())
def write(p,x):(D/p).write_text(json.dumps(x,indent=2,ensure_ascii=False)+"\n")
def fetch(url):
    with urlopen(Request(url,headers={"User-Agent":"Mozilla/5.0","Accept":"application/json"}),timeout=30) as r:return json.load(r)
def norm(s):return re.sub("[^a-z0-9]","",unicodedata.normalize("NFKD",str(s)).encode("ascii","ignore").decode().lower())
def team(s):return "WAS" if s in ("WSH","WAS") else s
raw=read("raw/"+G+"-official-gamebook.json")
old=read("player_stats.json")
jerseys={"WAS":dict(zip("M.Mariota J.Daniels J.Croskey-Merritt A.Ekeler S.Diggs T.Burks B.Sinnott C.Okonkwo D.Brown V.Jefferson J.Reaves S.Styles S.Tuttle N.Cross F.Luvu T.Amos D.Wise R.Douglas C.Omenihu J.Josephs T.Settle J.Newton O.Oweh F.Moreau K.Medrano D.Armstrong T.Owens Q.Martin A.Keys C.Yankoff D.Stevens T.Way M.Sainristil N.DeGennaro R.White".split(),[8,5,22,30,3,13,82,85,6,12,39,52,96,25,4,23,91,29,90,48,97,95,98,24,56,92,18,20,57,80,19,10,0,88,1])),"TEN":dict(zip("C.Ward T.Pollard N.Singleton X.Restrepo C.Tate D.Bellinger E.Ayomanor G.Helm A.Hill C.Gray K.Winston K.Faulk J.Johnson T.Adams J.Laulu J.Martin O.Oladejo Jo.Williams S.Thomas J.Marshall M.Harris I.Oliver N.Stackhouse C.Flott D.Mausi M.Robinson E.Hallett J.Chestnut C.Barton J.Slye T.Morstead K.Osborn".split(),[1,20,32,87,14,82,5,84,53,33,23,15,11,29,99,57,7,25,90,96,26,28,93,18,54,21,41,36,50,6,13,8]))}
ids={"WAS":"28","TEN":"10"}
candidates={t:{} for t in ids}; errors=[]
def add(t,a,rank,origin):
    if not isinstance(a,dict):return
    ident=str(a.get("id","")); name=a.get("displayName") or a.get("fullName")
    if not ident.isdigit() or not name:return
    x={"id":ident,"name":name,"jersey":str(a.get("jersey","")),"rank":rank,"source":origin}
    prev=candidates[t].get(ident)
    if prev is None or rank>prev["rank"]:candidates[t][ident]=x
    elif not prev["jersey"] and x["jersey"]:prev["jersey"]=x["jersey"]
def traverse_roster(obj,t,rank,origin):
    if isinstance(obj,list):
        for x in obj:traverse_roster(x,t,rank,origin)
    elif isinstance(obj,dict):
        add(t,obj.get("athlete",obj),rank,origin)
        for k in ("athletes","items","entries","groups","roster"): 
            if k in obj:traverse_roster(obj[k],t,rank,origin)
url=BASE+"summary?event="+E
try:
    doc=fetch(url)
    comp=(doc.get("header",{}).get("competitions") or [{}])[0]
    if {team(x.get("team",{}).get("abbreviation")) for x in comp.get("competitors",[])}!={"WAS","TEN"}:raise ValueError("ESPN event teams mismatch")
    for side in doc.get("boxscore",{}).get("players",[]):
        t=team(side.get("team",{}).get("abbreviation"))
        if t in ids:
            for cat in side.get("statistics",[]):
                for row in cat.get("athletes",[]):add(t,row.get("athlete",{}),3,url)
    for side in doc.get("rosters",[]):
        t=team(side.get("team",{}).get("abbreviation"))
        if t in ids:traverse_roster(side,t,3,url)
except Exception as e:errors.append(str(e))
for t,tid in ids.items():
    for suffix in ("?season=2026",""):
        url=BASE+"teams/"+tid+"/roster"+suffix
        try:traverse_roster(fetch(url),t,2 if suffix else 1,url)
        except Exception as e:errors.append(str(e))
# Match surname and initial (including prefixes like Jo.), never jersey alone.
def matches(short,name):
    first,last=short.split(".",1)
    chunks=name.split()
    if not chunks:return False
    # Strip common generational suffixes.
    while chunks and norm(chunks[-1]) in ("jr","sr","ii","iii","iv","v"):chunks.pop()
    if len(chunks)<2:return False
    return norm(chunks[-1])==norm(last) and norm(chunks[0]).startswith(norm(first))
resolved={}; missing=[]
for t,players in jerseys.items():
    for short,j in players.items():
        poss=[x for x in candidates[t].values() if matches(short,x["name"])]
        jersey=[x for x in poss if x["jersey"]==str(j)]
        if jersey:poss=jersey
        elif any(x["rank"]==3 for x in poss):poss=[x for x in poss if x["rank"]==3]
        if len(poss)==1:
            x=poss[0]
            if any(y["id"]==x["id"] for y in resolved.values()):raise ValueError("Duplicate player identity "+short)
            resolved[(t,short)]=x
        else:missing.append({"team":t,"gamebook_name":short,"jersey":j,"candidates":poss})
# Preserve prior verified imports; no guessed IDs and no ESPN-derived stats.
schema={
"passing":("C/ATT YDS AVG TD INT SACKS QBR RTG","completions/passingAttempts passingYards yardsPerPassAttempt passingTouchdowns interceptions sacks-sackYardsLost adjQBR QBRating"),
"rushing":("CAR YDS AVG TD LONG","rushingAttempts rushingYards yardsPerRushAttempt rushingTouchdowns longRushing"),
"receiving":("REC YDS AVG TD LONG TGTS","receptions receivingYards yardsPerReception receivingTouchdowns longReception receivingTargets"),
"defensive":("TOT SOLO SACKS TFL PD QB_HTS TD","totalTackles soloTackles sacks tacklesForLoss passesDefended QBHits defensiveTouchdowns"),
"fumbles":("FUM LOST REC","fumbles fumblesLost fumblesRecovered"),
"kicking":("FG PCT LONG XP PTS","fieldGoalsMade/fieldGoalAttempts fieldGoalPct longFieldGoalMade extraPointsMade/extraPointAttempts totalKickingPoints"),
"punting":("NO YDS AVG TB IN_20 LONG","punts puntYards grossAvgPuntYards touchbacks puntsInside20 longPunt"),
"kickReturns":("NO YDS AVG LONG TD","kickReturns kickReturnYards yardsPerKickReturn longKickReturn kickReturnTouchdowns"),
"puntReturns":("NO YDS AVG LONG TD","puntReturns puntReturnYards yardsPerPuntReturn longPuntReturn puntReturnTouchdowns"),
"interceptions":("INT YDS TD","interceptions interceptionYards interceptionTouchdowns")}
def convert(c,v):
    if c=="passing":
        a,cmp,y,sk,sky,td,lg,inter,rt=v
        return [f"{cmp}/{a}",y,f"{y/a:.1f}",td,inter,f"{sk}-{sky}","--",rt]
    if c=="rushing":a,y,avg,lg,td=v;return [a,y,avg,td,lg]
    if c=="receiving":tar,rec,y,avg,lg,td=v;return [rec,y,avg,td,lg,tar]
    if c=="defensive":solo,ast,tot,sk,sky,tfl,qh,inter,pd,ff,fr,st,sta=v;return [tot,solo,sk,tfl,pd,qh,0]
    if c=="fumbles":fum,lost,ff,rec=v;return [fum,lost,rec]
    if c=="kicking":fg,fa,lg,xp,xa,pts=v;return [f"{fg}/{fa}",f"{100*fg/fa:.1f}",lg,f"{xp}/{xa}",pts]
    if c=="punting":n,y,avg,net,tb,in20,lg=v;return [n,y,avg,tb,in20,lg]
    if c=="puntReturns":n,y,avg,fc,lg,td=v;return [n,y,avg,lg,td]
    if c=="kickReturns":return v
    return v
rows=[]
for c,group in raw["categories"].items():
    labels,keys=schema[c]
    labels=labels.split()
    labels=["QB HTS" if x=="QB_HTS" else "In 20" if x=="IN_20" else x for x in labels]
    for t in ids:
        for short,*v in group[t]:
            x=resolved.get((t,short))
            if not x:continue
            vals=convert(c,v)
            assert len(vals)==len(labels)
            rows.append({"game_id":G,"date":raw["date"],"espn_event_id":E,"team":t,"team_id":ids[t],"athlete_id":x["id"],"player":x["name"],"category":c,"stat_values":[str(y) for y in vals],"stat_labels":labels,"stat_keys":keys.split(),"source":"Official NFL gamebook (user supplied); ESPN identity verified","identity_source":x["source"],"gamebook_name":short,"official_gamebook_stats":dict(zip(group["columns"][1:],v))})
assert len({(r["athlete_id"],r["category"]) for r in rows})==len(rows)
expected=sum(len(group[t]) for group in raw["categories"].values() for t in ids)
# A transient source failure must never overwrite previous valid data.
prior=[r for r in old if r["game_id"]==G]
combined={(r["athlete_id"],r["category"]):r for r in prior}
combined.update({(r["athlete_id"],r["category"]):r for r in rows})
assert len(combined)<=expected
write("player_stats.json",[r for r in old if r["game_id"]!=G]+list(combined.values()))
report=read("import_report.json")
r=next(x for x in report["games"] if x["game_id"]==G)
r.update(status="imported" if len(combined)==expected else "partial_official_gamebook_identity_import",full_boxscore_imported=len(combined)==expected,player_stat_rows=len(combined),expected_gamebook_rows=expected,categories=sorted({x["category"] for x in combined.values()}),identity_matches=len(resolved),unresolved_identities=missing,identity_source_errors=errors)
report["all_games_fully_imported"]=all(x["full_boxscore_imported"] for x in report["games"])
write("import_report.json",report)
write("official_gamebook_identity_audit.json",{"game_id":G,"expected_players":sum(map(len,jerseys.values())),"resolved":[{"team":t,"gamebook_name":short,**x} for (t,short),x in resolved.items()],"unresolved":missing,"source_errors":errors,"expected_rows":expected,"integrated_rows":len(combined)})
print("Matched",len(resolved),"of",sum(map(len,jerseys.values())),"players; integrated",len(combined),"of",expected,"rows")
print("Unresolved",missing,"Source errors",errors)
