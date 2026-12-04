(()=>{
"use strict";
const A=window.MLBArchive,$=id=>document.getElementById(id),esc=A.esc;
const meta=[
[110,"Baltimore Orioles","AL","East","BAL"],[111,"Boston Red Sox","AL","East","BOS"],[147,"New York Yankees","AL","East","NYY"],[139,"Tampa Bay Rays","AL","East","TB",["Tampa Bay Devil Rays"]],[141,"Toronto Blue Jays","AL","East","TOR"],
[145,"Chicago White Sox","AL","Central","CWS"],[114,"Cleveland Guardians","AL","Central","CLE",["Cleveland Indians"]],[116,"Detroit Tigers","AL","Central","DET"],[118,"Kansas City Royals","AL","Central","KC"],[142,"Minnesota Twins","AL","Central","MIN"],
[117,"Houston Astros","AL","West","HOU"],[108,"Los Angeles Angels","AL","West","LAA",["Anaheim Angels","Los Angeles Angels of Anaheim"]],[133,"Athletics","AL","West","ATH",["Oakland Athletics","Sacramento Athletics"]],[136,"Seattle Mariners","AL","West","SEA"],[140,"Texas Rangers","AL","West","TEX"],
[144,"Atlanta Braves","NL","East","ATL"],[146,"Miami Marlins","NL","East","MIA",["Florida Marlins"]],[121,"New York Mets","NL","East","NYM"],[143,"Philadelphia Phillies","NL","East","PHI"],[120,"Washington Nationals","NL","East","WSH",["Montreal Expos"]],
[112,"Chicago Cubs","NL","Central","CHC"],[113,"Cincinnati Reds","NL","Central","CIN"],[158,"Milwaukee Brewers","NL","Central","MIL"],[134,"Pittsburgh Pirates","NL","Central","PIT"],[138,"St. Louis Cardinals","NL","Central","STL"],
[109,"Arizona Diamondbacks","NL","West","ARI"],[115,"Colorado Rockies","NL","West","COL"],[119,"Los Angeles Dodgers","NL","West","LAD"],[135,"San Diego Padres","NL","West","SD"],[137,"San Francisco Giants","NL","West","SF"]
];
const norm=x=>String(x??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const alias=new Map(meta.flatMap(([id,name,,,abbr,aliases=[]])=>[name,...aliases].map(n=>[norm(n),id])));
const idFor=n=>alias.get(norm(n));
const url=t=>"./team.html?id="+t.id,playerUrl=p=>A.playerUrl(p),gameUrl=g=>A.gameUrl(g);
const n=x=>Number.isFinite(Number(x))?Number(x):0;
const pct=(w,l)=>w+l?(w/(w+l)).toFixed(3).replace(/^0/,""):"—";
const ip=o=>Math.floor(o/3)+"."+o%3;
const rate=(v,d=3)=>v==null||!Number.isFinite(v)?"—":v.toFixed(d).replace(d===3?/^0/:/^$/,"");
const num=x=>Number(x).toLocaleString("en-US");
const tally=games=>{const w=games.filter(g=>g.result==="W").length,l=games.filter(g=>g.result==="L").length;return {w,l,unknown:games.length-w-l,record:w+"–"+l,pct:pct(w,l)}};
const group=(items,key)=>{const m=new Map();for(const x of items){const k=key(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m};
function park(g){return g.venue_official==="Yankee Stadium I"?"Yankee Stadium (1923–2008)":g.ballpark||g.venue_official||"Unknown ballpark";}
function build(d,photos={},rules=[]){
 const teams=meta.map(([id,name,league,division,abbr,aliases=[]])=>({id,name,league,division,abbr,aliases,games:[],rows:[],players:[],managers:[],photos:[],parks:[]}));
 const byId=new Map(teams.map(t=>[t.id,t])),issues=[],gameMap=new Map(),seen=new Set();
 for(const g of d.games){const key=String(g.attendance_id),home=idFor(g.mlb_home_team)||idFor(g.home),away=idFor(g.mlb_away_team)||idFor(g.away);
  if(!key||seen.has(key)||!byId.has(home)||!byId.has(away)||home===away){issues.push("Unresolved or duplicate attended game "+key);continue}seen.add(key);
  const complete=g.verified===true&&g.game_pk!=null&&g.home_score!=null&&g.away_score!=null&&Number.isFinite(Number(g.home_score))&&Number.isFinite(Number(g.away_score));
  const entries={};for(const [id,opp,site,side] of [[home,away,"home","home"],[away,home,"away","away"]]){
   const score=complete?Number(g[side+"_score"]):null,against=complete?Number(g[(side==="home"?"away":"home")+"_score"]):null;
   const e={...g,homeId:home,awayId:away,opponent:byId.get(opp).name,opponentId:opp,site,score,against,result:score==null||score===against?"—":score>against?"W":"L",park:park(g),teamId:id};byId.get(id).games.push(e);entries[id]=e;
  }if(g.game_pk!=null)gameMap.set(String(g.game_pk),entries);
 }
 const rowKeys=new Set();
 for(const r of d.rows){const t=byId.get(Number(r.team_id)),g=gameMap.get(String(r.game_pk))?.[r.team_id],key=[r.game_pk,r.team_id,r.player_id].join("|");
  const active=r.batting_slot!=null||r.batter_appearance_index!=null||r.pitching_appearance_index!=null||n(r.pitching?.gamesPitched)>0||n(r.fielding?.gamesStarted)>0||n(r.fielding?.chances)>0||["plateAppearances","atBats","runs","stolenBases","caughtStealing"].some(k=>n(r.batting?.[k])>0);
  if(!active)continue;if(!t||!g||r.player_id==null||r.side!==g.site||rowKeys.has(key)){issues.push("Unresolved or duplicate player-game "+key);continue}rowKeys.add(key);t.rows.push(r);
 }
 for(const t of teams){
  t.games.sort((a,b)=>a.date.localeCompare(b.date)||Number(a.attendance_id)-Number(b.attendance_id));t.record=tally(t.games);t.home=t.games.filter(g=>g.site==="home");t.away=t.games.filter(g=>g.site==="away");
  t.parks=[...group(t.games,g=>g.park)].map(([name,games])=>({name,games})).sort((a,b)=>b.games.length-a.games.length||a.name.localeCompare(b.name));
  t.players=[...group(t.rows,r=>String(r.player_id))].map(([id,rows])=>{const bats=rows.filter(r=>r.batting&&["plateAppearances","atBats","runs","stolenBases","caughtStealing"].some(k=>n(r.batting[k])>0)),pits=rows.filter(r=>n(r.pitching?.gamesPitched)>0);return {player_id:id,name:rows[0].name,rows,games:new Set(rows.map(r=>r.game_pk)).size,bats,pits,b:A.addStats(bats,"batting"),p:A.addStats(pits,"pitching")}}).sort((a,b)=>b.games-a.games||a.name.localeCompare(b.name));
  t.performances=t.rows.map(r=>A.playerImpact(r)).filter(x=>x&&Number.isFinite(x.score)).sort((a,b)=>b.score-a.score||a.row.date.localeCompare(b.row.date)||a.row.name.localeCompare(b.row.name));
  const mg=new Map();for(const g of t.games){const candidates=[...new Set(rules.filter(x=>x.sport==="MLB"&&idFor(x.team)===t.id&&g.date>=x.from&&g.date<=x.to&&x.coach).map(x=>x.coach))];if(candidates.length!==1)continue;const name=candidates[0];if(!mg.has(name))mg.set(name,[]);mg.get(name).push(g)}
  t.managers=[...mg].map(([name,games])=>({name,games,...tally(games)})).sort((a,b)=>b.games.length-a.games.length||a.name.localeCompare(b.name));
  t.photos=t.games.slice().reverse().flatMap(g=>{const entry=photos[String(g.attendance_id)];return (Array.isArray(entry)?entry:[entry]).filter(p=>typeof p==="string"&&/^\.\/assets\/game-photos\/[a-zA-Z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(p)).map(path=>({g,path}))});
 }
 return {teams,byId,issues,gameMap,gameCount:seen.size,playerRows:rowKeys.size};
}
let portraits={};
function portrait(p){const id=String(p.player_id??""),initials=String(p.name||"").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase(),record=portraits[id],fallback=/^\d+$/.test(id)?"https://img.mlbstatic.com/mlb-photos/image/upload/w_213,q_85/v1/people/"+id+"/headshot/67/current":"";
 const photo=typeof record?.url==="string"&&/^https:\/\/(?:a\.espncdn\.com|upload\.wikimedia\.org|(?:[a-z0-9.-]+\.)?(?:mlb\.com|mlbstatic\.com|baseball-reference\.com|sports-reference\.com))\/[^\s"'<>]+$/i.test(record.url)?record.url:fallback;
 return '<span class="fr-portrait" aria-hidden="true"><span class="fr-initials">'+esc(initials)+'</span>'+(photo?'<img alt="" loading="lazy" decoding="async" src="'+esc(photo)+'" data-fallback="'+esc(fallback)+'" onload="if(this.naturalWidth>1&&this.naturalHeight>1)this.classList.add(\'is-loaded\');else this.onerror()" onerror="const next=this.dataset.fallback;delete this.dataset.fallback;if(next&&this.src!==next)this.src=next;else this.remove()">':'')+'</span>';
}
function player(p){return '<a class="fr-player-link" href="'+playerUrl(p)+'">'+portrait(p)+'<span>'+esc(p.name)+'</span></a>'}
function logo(t,date="2026-12-04"){return '<div class="fr-team-logo"><span>'+esc(t.abbr)+'</span>'+(window.CAHistoricalLogos?.image("mlb",t.id,date,t.name)||"")+'</div>'}
const metric=(label,value,extra="")=>'<div class="fr-metric"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong>'+extra+'</div>';
const table=(heads,rows,empty="No verified entries.")=>'<div class="fr-scroll"><table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+(rows.join("")||'<tr><td colspan="'+heads.length+'">'+esc(empty)+'</td></tr>')+'</tbody></table></div>';
const tr=items=>'<tr>'+items.map(x=>'<td>'+x+'</td>').join("")+'</tr>';
const gcaption=g=>g.date+" · "+g.away+" at "+g.home;
function directory(m){
 const ts=m.teams,seen=ts.filter(t=>t.games.length),home=ts.filter(t=>t.home.length),parks=new Set(ts.flatMap(t=>t.games.map(g=>g.park)).filter(p=>p!=="Unknown ballpark"));
 $("frMetrics").innerHTML=[["Franchises witnessed",seen.length+" / 30"],["Seen as home team",home.length+" / 30"],["MLB games attended",m.gameCount],["Ballparks in log",parks.size]].map(([l,v])=>metric(l,v)).join("");
 const top=seen.slice().sort((a,b)=>b.games.length-a.games.length||a.name.localeCompare(b.name))[0];
 $("frSpotlight").innerHTML=top?'<small>MOST WITNESSED FRANCHISE</small><div class="fr-spotlight-top">'+logo(top)+'<div><strong>'+esc(top.name)+'</strong><small>'+top.record.record+' witnessed record</small></div></div><strong class="fr-spotlight-stat">'+top.games.length+' games</strong><a href="'+url(top)+'">Explore franchise ↗</a>':'<p>No attended games yet.</p>';
 $("frProgress").innerHTML=[["All franchises",seen.length,30],["As home team",home.length,30],["Both home & away",ts.filter(t=>t.home.length&&t.away.length).length,30]].map(([l,v,max])=>'<div class="fr-progress"><div><strong>'+l+'</strong><span>'+v+' / '+max+'</span></div><progress value="'+v+'" max="'+max+'" aria-label="'+l+'"></progress></div>').join("");
 function draw(){const q=norm($("frSearch").value),status=$("frStatus").value,league=$("frLeague").value,division=$("frDivision").value,sort=$("frSort").value;
 const list=ts.filter(t=>(!q||norm([t.name,t.abbr,t.league,t.division,...t.aliases,...t.parks.map(p=>p.name)].join(" ")).includes(q))&&(league==="all"||t.league===league)&&(division==="all"||t.division===division)&&(status==="all"||status==="seen"&&t.games.length||status==="unseen"&&!t.games.length||status==="home"&&t.home.length||status==="home-missing"&&!t.home.length)).sort((a,b)=>(sort==="name"?0:sort==="wins"?b.record.w-a.record.w:b.games.length-a.games.length)||a.name.localeCompare(b.name));
 $("frCount").textContent=list.length+" of 30 franchises";
 $("frCards").innerHTML=list.map(t=>'<article class="fr-card" data-witnessed="'+Boolean(t.games.length)+'"><div class="fr-cardtop">'+logo(t)+'<div><small>'+esc(t.league+" "+t.division)+'</small><h3><a href="'+url(t)+'">'+esc(t.name)+'</a></h3></div></div><div class="fr-card-body"><p class="fr-status '+(t.games.length?"seen":"")+'">'+(t.games.length?"Witnessed":"Not yet witnessed")+'</p><div class="fr-minis"><div><strong>'+t.games.length+'</strong><small>Games</small></div><div><strong>'+t.home.length+'</strong><small>Home</small></div><div><strong>'+t.record.record+'</strong><small>W–L</small></div></div><p class="fr-arena">'+(t.games.length?esc(t.games[0].date+" – "+t.games.at(-1).date+" · "+t.parks.length+" ballparks"):"Awaiting first witnessed game")+'</p><a href="'+url(t)+'">Franchise profile ↗</a></div></article>').join("")||'<p>No franchises match these filters.</p>';}
 for(const id of ["frSearch","frStatus","frLeague","frDivision","frSort"])$(id).addEventListener(id==="frSearch"?"input":"change",draw);$("frReset").addEventListener("click",()=>{for(const [id,v] of Object.entries({frSearch:"",frStatus:"all",frLeague:"all",frDivision:"all",frSort:"games"}))$(id).value=v;draw()});draw();
}
function profile(m,id){
 const t=m.byId.get(Number(id));if(!t){$("frTitle").textContent="Franchise not found";$("frCoverNote").textContent="Choose a team from the franchise directory."; $("frDetail").hidden=true;$("frJump").hidden=true;return}
 document.title=t.name+" | Courtside Archive";$("frTitle").textContent=t.name;$("frLogo").innerHTML=logo(t);$("frSubtitle").textContent=t.league+" "+t.division;$("frWitnessed").textContent=t.games.length?t.games[0].date+" – "+t.games.at(-1).date:"Not yet witnessed";
 $("frMetrics").innerHTML=[["Games witnessed",t.games.length],["W–L",t.record.record],["Win percentage",t.record.pct],["Home games",t.home.length],["Away games",t.away.length],["Players witnessed",t.players.length],["Ballparks",t.parks.length],["Managers verified",t.managers.length]].map(([l,v])=>metric(l,v)).join("");
 $("frCoverNote").textContent=t.games.length?t.games.length+" witnessed games":"Awaiting your first game";
 if(!t.games.length){$("frDetail").hidden=true;$("frJump").hidden=true;return}
 let pos=0;function feature(){const f=t.photos[pos];if(!f){$("frCoverPhoto").hidden=true;$("frCoverFallback").hidden=false;return}$("frCoverPhoto").hidden=false;$("frCoverFallback").hidden=true;$("frFeatureLink").href=gameUrl(f.g);$("frFeatureImage").src=f.path;$("frFeatureImage").alt=gcaption(f.g);$("frFeatureCaption").textContent=gcaption(f.g);$("frPhotoPosition").textContent=(pos+1)+" / "+t.photos.length;$("frPhotoPrev").disabled=pos===0;$("frPhotoNext").disabled=pos===t.photos.length-1;}
 $("frFeatureImage").addEventListener("error",()=>{$("frCoverPhoto").hidden=true;$("frCoverFallback").hidden=false});$("frPhotoPrev").addEventListener("click",()=>{if(pos>0){pos--;feature()}});$("frPhotoNext").addEventListener("click",()=>{if(pos<t.photos.length-1){pos++;feature()}});feature();
 const eras=group(t.games,g=>{const e=window.CAHistoricalLogos?.resolve("mlb",t.id,g.date);return e?e.start+"|"+e.name:g.date.slice(0,4)});
 $("frEras").innerHTML=[...eras].map(([,gs])=>{const e=window.CAHistoricalLogos?.resolve("mlb",t.id,gs[0].date);return '<div class="fr-era">'+logo(t,gs[0].date)+'<div><strong>'+esc(e?.name||t.name)+'</strong><small>'+gs[0].date.slice(0,4)+'–'+gs.at(-1).date.slice(0,4)+' · '+gs.length+' games</small></div></div>'}).join("");
 function split(label,gs){const v=tally(gs),complete=gs.filter(g=>g.score!=null);return tr([esc(label),gs.length,v.record,v.pct,complete.length?complete.reduce((s,g)=>s+g.score,0):"—",complete.length?complete.reduce((s,g)=>s+g.against,0):"—"])}
 $("frSplits").innerHTML=table(["Site","Games","W–L","Win %","Runs","Runs allowed"],[split("Home",t.home),split("Away",t.away)])+'<h3>By season</h3>'+table(["Season","Games","W–L","Win %","Runs","Runs allowed"],[...group(t.games,g=>g.date.slice(0,4))].reverse().map(([y,gs])=>split(y,gs)));
 $("frParks").innerHTML=table(["Ballpark","Games","Home","Away","W–L","First visit","Last visit"],t.parks.map(p=>tr([esc(p.name),p.games.length,p.games.filter(g=>g.site==="home").length,p.games.filter(g=>g.site==="away").length,tally(p.games).record,p.games[0].date,p.games.at(-1).date])));
 const stat={games:p=>p.games,hits:p=>p.b.hits,hr:p=>p.b.homeRuns,rbi:p=>p.b.rbi,outs:p=>p.p.outs,k:p=>p.p.strikeOuts};
 function drawPlayers(){const q=$("frPlayerSearch").value.trim().toLowerCase(),type=$("frPlayerGroup").value,k=$("frPlayerSort").value,fn=stat[k]||stat.games;
 const list=t.players.filter(p=>(!q||p.name.toLowerCase().includes(q))&&(type==="all"||type==="batting"&&p.bats.length||type==="pitching"&&p.pits.length)).sort((a,b)=>fn(b)-fn(a)||b.games-a.games||a.name.localeCompare(b.name));
 $("frPlayerCount").textContent=Math.min(50,list.length)+" of "+list.length+" players";
 $("frPlayers").innerHTML=table(["Player","G","PA","H","HR","RBI","AVG","IP","SO","ERA"],list.slice(0,50).map(p=>tr([player(p),p.games,p.bats.length?p.b.plateAppearances:"—",p.bats.length?p.b.hits:"—",p.bats.length?p.b.homeRuns:"—",p.bats.length?p.b.rbi:"—",p.bats.length?rate(p.b.average):"—",p.pits.length?ip(p.p.outs):"—",p.pits.length?p.p.strikeOuts:"—",p.pits.length?rate(p.p.era,2):"—"])));}
 for(const id of ["frPlayerSearch","frPlayerGroup","frPlayerSort"])$(id).addEventListener(id==="frPlayerSearch"?"input":"change",drawPlayers);drawPlayers();
 $("frLeaders").innerHTML=[["Games","games"],["Hits","hits"],["Home runs","hr"],["RBI","rbi"],["Innings pitched","outs"],["Pitcher strikeouts","k"]].map(([label,key])=>{const fn=stat[key],list=t.players.filter(p=>fn(p)>0).sort((a,b)=>fn(b)-fn(a)||a.name.localeCompare(b.name)),p=list[0];return metric(label,p?(key==="outs"?ip(fn(p)):fn(p)):"—",p?player(p)+(list.filter(x=>fn(x)===fn(p)).length>1?'<span>Tied leader</span>':""):"")}).join("");
 $("frPerformances").innerHTML=table(["Player","Date","Impact","Line","Game"],t.performances.slice(0,10).map(x=>{const g=m.gameMap.get(String(x.row.game_pk))?.[t.id];return tr([player(x.row),esc(x.row.date),x.score.toFixed(2),esc(x.line),g?'<a href="'+gameUrl(g)+'">Game ↗</a>':"—"])}));
 const coverage=t.managers.reduce((s,x)=>s+x.games.length,0);$("frCoachCoverage").textContent=coverage+" of "+t.games.length+" manager assignments verified; ambiguous or missing assignments are not credited.";
 $("frCoaches").innerHTML=table(["Manager","Games","W–L","Win %"],t.managers.map(x=>tr([esc(x.name),x.games.length,x.record,x.pct])));
 function drawGames(){const q=norm($("frGameSearch").value),site=$("frGameSite").value,result=$("frGameResult").value,list=t.games.filter(g=>(!site||g.site===site)&&(!result||g.result===result)&&(!q||norm([g.date,g.opponent,g.home,g.away,g.park].join(" ")).includes(q))).slice().reverse();
 $("frGameCount").textContent=list.length+" of "+t.games.length+" attended games";$("frGames").innerHTML=table(["Date","Opponent","Site","Result","Score (team–opp)","Ballpark","Game"],list.map(g=>tr([esc(g.date),'<a href="./team.html?id='+g.opponentId+'">'+esc(g.opponent)+'</a>',g.site==="home"?"Home":"Away",g.result,g.score==null?"—":g.score+"–"+g.against,esc(g.park),'<a href="'+gameUrl(g)+'">Box score ↗</a>'])));}
 for(const id of ["frGameSearch","frGameSite","frGameResult"])$(id).addEventListener(id==="frGameSearch"?"input":"change",drawGames);drawGames();
 $("frPhotos").innerHTML=t.photos.map(f=>'<a class="fr-photo" href="'+gameUrl(f.g)+'"><img src="'+esc(f.path)+'" alt="'+esc(gcaption(f.g))+'" loading="lazy" onerror="this.parentElement.remove()"><span>'+esc(gcaption(f.g))+'</span></a>').join("")||'<p>No game photographs registered yet.</p>';
}
const optional=path=>fetch(path,{cache:"no-store"}).then(r=>r.ok?r.json():{}).catch(()=>({}));
async function run(){try{
 $("navigation").innerHTML=A.nav("franchises");
 const [d,photos,base,mlb,extra,registry]=await Promise.all([A.load(),optional("./data/game_photos.json"),optional("../coach-history/data/verified-assignments.json"),optional("../coach-history/data/mlb-manager-assignments.json"),optional("../coach-history/data/expanded-coach-assignments.json"),optional("./data/player_portrait_fallbacks.json")]);portraits=registry;
 const m=build(d,photos,[...(base.rules||[]),...(mlb.rules||[]),...(extra.rules||[])]);window.MLBFranchiseModel=m;
 if(document.body.dataset.frPage==="directory")directory(m);else profile(m,new URLSearchParams(location.search).get("id"));
 $("frCoverage").textContent=m.gameCount+" attended games · "+num(m.playerRows)+" verified player-game rows · "+(m.issues.length?m.issues.length+" unresolved entries excluded":"No unresolved game or player identities.");
 }catch(e){$("frCoverage").textContent="Unable to load franchise history: "+e.message;const target=$("frSpotlight")||$("frCoverNote");if(target)target.textContent="Franchise history unavailable."}}
window.MLBFranchises={build,meta,park,tally};document.addEventListener("DOMContentLoaded",run);
})();