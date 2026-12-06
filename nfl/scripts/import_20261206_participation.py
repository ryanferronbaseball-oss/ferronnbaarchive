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
lineup=json.loads("[{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"87\",\"position\":\"TE\",\"gamebook_name\":\"J.Bates\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"74\",\"position\":\"LT\",\"gamebook_name\":\"B.Coleman\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"75\",\"position\":\"LG\",\"gamebook_name\":\"C.Paul\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"63\",\"position\":\"C\",\"gamebook_name\":\"L.Patrick\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"76\",\"position\":\"RG\",\"gamebook_name\":\"S.Cosmi\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"72\",\"position\":\"RT\",\"gamebook_name\":\"J.Conerly\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"82\",\"position\":\"TE\",\"gamebook_name\":\"B.Sinnott\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"6\",\"position\":\"WR\",\"gamebook_name\":\"D.Brown\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"13\",\"position\":\"WR\",\"gamebook_name\":\"T.Burks\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"5\",\"position\":\"QB\",\"gamebook_name\":\"J.Daniels\"},{\"team\":\"WAS\",\"status\":\"offense\",\"jersey\":\"22\",\"position\":\"RB\",\"gamebook_name\":\"J.Croskey-Merritt\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"98\",\"position\":\"OLB\",\"gamebook_name\":\"O.Oweh\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"97\",\"position\":\"DT\",\"gamebook_name\":\"T.Settle\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"96\",\"position\":\"DT\",\"gamebook_name\":\"S.Tuttle\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"90\",\"position\":\"DE\",\"gamebook_name\":\"C.Omenihu\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"45\",\"position\":\"OLB\",\"gamebook_name\":\"K.Chaisson\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"52\",\"position\":\"LB\",\"gamebook_name\":\"S.Styles\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"4\",\"position\":\"LB\",\"gamebook_name\":\"F.Luvu\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"29\",\"position\":\"CB\",\"gamebook_name\":\"R.Douglas\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"23\",\"position\":\"CB\",\"gamebook_name\":\"T.Amos\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"39\",\"position\":\"S\",\"gamebook_name\":\"J.Reaves\"},{\"team\":\"WAS\",\"status\":\"defense\",\"jersey\":\"25\",\"position\":\"S\",\"gamebook_name\":\"N.Cross\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"0\",\"position\":\"CB\",\"gamebook_name\":\"M.Sainristil\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"1\",\"position\":\"RB\",\"gamebook_name\":\"R.White\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"3\",\"position\":\"WR\",\"gamebook_name\":\"S.Diggs\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"8\",\"position\":\"QB\",\"gamebook_name\":\"M.Mariota\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"10\",\"position\":\"P\",\"gamebook_name\":\"T.Way\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"12\",\"position\":\"WR\",\"gamebook_name\":\"V.Jefferson\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"18\",\"position\":\"S\",\"gamebook_name\":\"T.Owens\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"19\",\"position\":\"K\",\"gamebook_name\":\"D.Stevens\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"20\",\"position\":\"S\",\"gamebook_name\":\"Q.Martin\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"24\",\"position\":\"CB\",\"gamebook_name\":\"F.Moreau\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"30\",\"position\":\"RB\",\"gamebook_name\":\"A.Ekeler\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"35\",\"position\":\"S\",\"gamebook_name\":\"P.Butler\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"48\",\"position\":\"OLB\",\"gamebook_name\":\"J.Josephs\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"56\",\"position\":\"LB\",\"gamebook_name\":\"K.Medrano\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"57\",\"position\":\"LB\",\"gamebook_name\":\"A.Keys\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"58\",\"position\":\"LB\",\"gamebook_name\":\"J.Magee\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"67\",\"position\":\"C/G\",\"gamebook_name\":\"N.Allegretti\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"69\",\"position\":\"LS\",\"gamebook_name\":\"T.Ott\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"71\",\"position\":\"T/G\",\"gamebook_name\":\"A.Wylie\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"80\",\"position\":\"TE\",\"gamebook_name\":\"C.Yankoff\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"85\",\"position\":\"TE\",\"gamebook_name\":\"C.Okonkwo\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"88\",\"position\":\"WR\",\"gamebook_name\":\"N.DeGennaro\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"91\",\"position\":\"DE\",\"gamebook_name\":\"D.Wise\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"92\",\"position\":\"OLB\",\"gamebook_name\":\"D.Armstrong\"},{\"team\":\"WAS\",\"status\":\"subs\",\"jersey\":\"95\",\"position\":\"DT\",\"gamebook_name\":\"J.Newton\"},{\"team\":\"WAS\",\"status\":\"dnp\",\"jersey\":\"66\",\"position\":\"C\",\"gamebook_name\":\"M.Gulbin\"},{\"team\":\"WAS\",\"status\":\"inactive\",\"jersey\":\"2\",\"position\":\"CB\",\"gamebook_name\":\"A.Robertson\"},{\"team\":\"WAS\",\"status\":\"inactive\",\"jersey\":\"14\",\"position\":\"WR\",\"gamebook_name\":\"A.Williams\"},{\"team\":\"WAS\",\"status\":\"inactive\",\"jersey\":\"15\",\"position\":\"WR\",\"gamebook_name\":\"L.McCaffrey\"},{\"team\":\"WAS\",\"status\":\"inactive\",\"jersey\":\"16\",\"position\":\"3QB\",\"gamebook_name\":\"A.Kaliakmanis\"},{\"team\":\"WAS\",\"status\":\"inactive\",\"jersey\":\"34\",\"position\":\"RB\",\"gamebook_name\":\"R.Henry\"},{\"team\":\"WAS\",\"status\":\"inactive\",\"jersey\":\"62\",\"position\":\"G\",\"gamebook_name\":\"T.Togiai\"},{\"team\":\"WAS\",\"status\":\"inactive\",\"jersey\":\"77\",\"position\":\"T\",\"gamebook_name\":\"E.Pole\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"14\",\"position\":\"WR\",\"gamebook_name\":\"C.Tate\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"59\",\"position\":\"LT\",\"gamebook_name\":\"J.Hudson\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"70\",\"position\":\"LG\",\"gamebook_name\":\"A.Mafi\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"51\",\"position\":\"C\",\"gamebook_name\":\"A.Schlottmann\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"66\",\"position\":\"RG\",\"gamebook_name\":\"F.Carmona\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"55\",\"position\":\"RT\",\"gamebook_name\":\"J.Latham\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"84\",\"position\":\"TE\",\"gamebook_name\":\"G.Helm\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"82\",\"position\":\"TE\",\"gamebook_name\":\"D.Bellinger\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"0\",\"position\":\"WR\",\"gamebook_name\":\"C.Ridley\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"1\",\"position\":\"QB\",\"gamebook_name\":\"C.Ward\"},{\"team\":\"TEN\",\"status\":\"offense\",\"jersey\":\"20\",\"position\":\"RB\",\"gamebook_name\":\"T.Pollard\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"57\",\"position\":\"DE\",\"gamebook_name\":\"J.Martin\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"90\",\"position\":\"DT\",\"gamebook_name\":\"S.Thomas\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"99\",\"position\":\"DT\",\"gamebook_name\":\"J.Laulu\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"11\",\"position\":\"DE\",\"gamebook_name\":\"J.Johnson\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"53\",\"position\":\"LB\",\"gamebook_name\":\"A.Hill\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"33\",\"position\":\"LB\",\"gamebook_name\":\"C.Gray\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"18\",\"position\":\"CB\",\"gamebook_name\":\"C.Flott\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"25\",\"position\":\"CB\",\"gamebook_name\":\"Jo.Williams\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"28\",\"position\":\"S\",\"gamebook_name\":\"I.Oliver\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"23\",\"position\":\"S\",\"gamebook_name\":\"K.Winston\"},{\"team\":\"TEN\",\"status\":\"defense\",\"jersey\":\"29\",\"position\":\"S\",\"gamebook_name\":\"T.Adams\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"5\",\"position\":\"WR\",\"gamebook_name\":\"E.Ayomanor\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"6\",\"position\":\"K\",\"gamebook_name\":\"J.Slye\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"7\",\"position\":\"DE\",\"gamebook_name\":\"O.Oladejo\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"8\",\"position\":\"WR\",\"gamebook_name\":\"K.Osborn\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"13\",\"position\":\"P\",\"gamebook_name\":\"T.Morstead\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"15\",\"position\":\"DE\",\"gamebook_name\":\"K.Faulk\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"21\",\"position\":\"CB\",\"gamebook_name\":\"M.Robinson\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"26\",\"position\":\"CB\",\"gamebook_name\":\"M.Harris\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"32\",\"position\":\"RB\",\"gamebook_name\":\"N.Singleton\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"36\",\"position\":\"RB\",\"gamebook_name\":\"J.Chestnut\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"41\",\"position\":\"DB\",\"gamebook_name\":\"E.Hallett\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"46\",\"position\":\"LS\",\"gamebook_name\":\"M.Cox\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"47\",\"position\":\"CB\",\"gamebook_name\":\"C.Thornton\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"48\",\"position\":\"LB\",\"gamebook_name\":\"T.Bethune\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"50\",\"position\":\"LB\",\"gamebook_name\":\"C.Barton\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"54\",\"position\":\"LB\",\"gamebook_name\":\"D.Mausi\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"56\",\"position\":\"DE\",\"gamebook_name\":\"T.Jones\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"71\",\"position\":\"G\",\"gamebook_name\":\"G.Dellinger\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"78\",\"position\":\"T\",\"gamebook_name\":\"B.Crenshaw-Dickson\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"79\",\"position\":\"C\",\"gamebook_name\":\"P.Coogan\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"86\",\"position\":\"TE\",\"gamebook_name\":\"K.Granson\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"87\",\"position\":\"WR\",\"gamebook_name\":\"X.Restrepo\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"88\",\"position\":\"TE\",\"gamebook_name\":\"D.Martin-Robinson\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"93\",\"position\":\"DT\",\"gamebook_name\":\"N.Stackhouse\"},{\"team\":\"TEN\",\"status\":\"subs\",\"jersey\":\"96\",\"position\":\"DT\",\"gamebook_name\":\"J.Marshall\"},{\"team\":\"TEN\",\"status\":\"dnp\",\"jersey\":\"10\",\"position\":\"QB\",\"gamebook_name\":\"M.Trubisky\"},{\"team\":\"TEN\",\"status\":\"inactive\",\"jersey\":\"24\",\"position\":\"CB\",\"gamebook_name\":\"A.Taylor\"},{\"team\":\"TEN\",\"status\":\"inactive\",\"jersey\":\"38\",\"position\":\"S\",\"gamebook_name\":\"T.Burgess\"},{\"team\":\"TEN\",\"status\":\"inactive\",\"jersey\":\"42\",\"position\":\"CB\",\"gamebook_name\":\"J.Jones\"},{\"team\":\"TEN\",\"status\":\"inactive\",\"jersey\":\"75\",\"position\":\"T\",\"gamebook_name\":\"D.Moore\"},{\"team\":\"TEN\",\"status\":\"inactive\",\"jersey\":\"76\",\"position\":\"G\",\"gamebook_name\":\"C.Zavala\"},{\"team\":\"TEN\",\"status\":\"inactive\",\"jersey\":\"91\",\"position\":\"DL\",\"gamebook_name\":\"J.Franklin-Myers\"}]")
jerseys={t:{x["gamebook_name"]:int(x["jersey"]) for x in lineup if x["team"]==t and x["status"] not in ("dnp","inactive")} for t in ("WAS","TEN")}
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

# Store participation separately, plus non-statistical appearance rows so profiles and
# player search count actual appearances without fabricating any numerical stats.
stats=[r for r in old if r["category"]!="participation" or r["game_id"]!=G]
seen={r["athlete_id"] for r in stats if r["game_id"]==G}
new=[]; roster=[]
for p in lineup:
    x=resolved.get((p["team"],p["gamebook_name"]))
    played=p["status"] not in ("dnp","inactive")
    entry={**p,"played":played}
    if x and played:
        entry.update(athlete_id=x["id"],player=x["name"],identity_source=x["source"])
        if x["id"] not in seen:
            new.append({"game_id":G,"date":raw["date"],"espn_event_id":E,"team":p["team"],"team_id":ids[p["team"]],"athlete_id":x["id"],"player":x["name"],"category":"participation","stat_values":[p["position"],"Starter" if p["status"]!="subs" else "Substitute"],"stat_labels":["POS","ROLE"],"stat_keys":["position","participationRole"],"source":"Official NFL gamebook page 1; ESPN identity verified","identity_source":x["source"]})
    roster.append(entry)
assert len({x["athlete_id"] for x in new})==len(new)
write("player_stats.json",stats+new)
write("gamebook_participation_20261206.json",{"game_id":G,"source":"https://static.www.nfl.com/image/upload/v1796590919/gamecenter/ac016953-4feb-11f1-abca-2c54536568a9.pdf","page":1,"lineup":roster,"played":sum(p["played"] for p in roster),"matched":len(resolved),"nonstat_rows":len(new),"unresolved":missing,"source_errors":errors})
# Exact identity or normalized full name including suffix handling, with no invented links.
cfb=json.loads((D.parent.parent/"cfb/data/player_stats.json").read_text())
def canonical(s):
    return norm(re.sub(r"\s+(Jr\.?|Sr\.?|II|III|IV)$","",s,flags=re.I))
cross=[]
for p in roster:
    if not p.get("athlete_id"):continue
    matches=[r for r in cfb if str(r.get("athlete_id"))==p["athlete_id"] or canonical(r.get("player",""))==canonical(p["player"])]
    if matches:cross.append({"player":p["player"],"nfl_id":p["athlete_id"],"cfb_candidates":sorted({(str(r["athlete_id"]),r["player"],r["team"]) for r in matches})})
write("gamebook_cfb_crossover_audit_20261206.json",{"game_id":G,"matched_nfl_participants":len(resolved),"method":"ESPN ID or normalized full name, removing suffixes; candidates require review before linking","candidates":cross})
print("Participation",len(resolved),"of",sum(map(len,jerseys.values())),"nonstat",len(new),"unresolved",missing,"crossovers",cross)
