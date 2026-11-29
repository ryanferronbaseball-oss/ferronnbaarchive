document.addEventListener("DOMContentLoaded",async()=>{
"use strict";
const A=window.SoccerArchive,app=document.getElementById("app"),el=id=>document.getElementById(id);
const page=document.body.dataset.page||"home";
const esc=A.esc,dt=A.date,link=A.gameUrl,pl=A.playerLink;
el("navigation").innerHTML=A.nav(page);
const row=(list,empty,colspan=5)=>list.join("")||'<tr><td class="soccer-muted" colspan="'+colspan+'">'+empty+'</td></tr>';
const warn=(m)=>'<p class="soccer-note">'+m+'</p>';
const label=v=>String(v??"—");
let data;
try{data=await A.load()}catch(err){app.innerHTML='<div class="soccer-panel">Unable to load soccer archive: '+esc(err.message)+'</div>';return;}
const {matches,players,byId}=data;
function soccerImpact(m){
 const rows=new Map(),key=(team,name)=>team+"\u0000"+name;
 const sides=[["home",m.home_abbr,m.away_score,m.home_score],["away",m.away_abbr,m.home_score,m.away_score]];
 for(const [side,team] of sides)for(const name of new Set([...(m[side+"_starters"]||[]),...(m[side+"_subs_used"]||[])]))rows.set(key(team,name),{name,team,score:0,goals:0,assists:0,secondary:0,parts:{}});
 const add=(team,name,label,points,n=1)=>{const p=rows.get(key(team,name));if(!p||!Number.isFinite(n)||n<=0)return;const part=p.parts[label]||(p.parts[label]={label,count:0,points:0});part.count+=n;part.points+=points*n;p.score+=points*n;};
 const events=(m.events||[]).slice().sort((a,b)=>{const order=e=>{const [min,extra]=String(e.minute).split("+");return Number(min)*100+Number(extra||0)};return order(a)-order(b)});
 const goalEvents=events.filter(e=>["goal","penalty_goal","own_goal"].includes(e.type));
 const score={[m.home_abbr]:0,[m.away_abbr]:0};
 const final={[m.home_abbr]:m.home_score,[m.away_abbr]:m.away_score};
 const other=t=>t===m.home_abbr?m.away_abbr:m.home_abbr;
 const reconciled=sides.every(([,t])=>goalEvents.filter(e=>(e.own_goal_for||e.team)===t).length===final[t]);
 for(const e of events){
  if(["goal","penalty_goal","own_goal"].includes(e.type)){
   const team=e.own_goal_for||e.team;if(!(team in score))continue;const opp=other(team);
   const equalizer=score[team]<score[opp]&&score[team]+1===score[opp];score[team]++;
   const winner=final[team]>final[opp]&&score[team]===final[opp]+1;
   if(e.type==="own_goal"){add(opp,e.player,"Own goal",-3);continue;}
   const p=rows.get(key(team,e.player));if(p)p.goals++;
   add(team,e.player,e.type==="penalty_goal"?"Penalty goal":"Non-penalty goal",e.type==="penalty_goal"?3:5);
   if(reconciled&&winner)add(team,e.player,"Winning goal",2);
   if(reconciled&&equalizer)add(team,e.player,"Equalizing goal",1);
   if(e.assist&&e.assist!==e.player){const a=rows.get(key(team,e.assist));if(a)a.assists++;add(team,e.assist,"Direct assist",3);}
   if(e.secondary_assist&&e.secondary_assist!==e.assist&&e.secondary_assist!==e.player){const a=rows.get(key(team,e.secondary_assist));if(a){a.secondary++;a.assists++;}add(team,e.secondary_assist,"Second credited assist",3);}
  }else if(e.type==="yellow"&&m.coverage?.cards==="complete")add(e.team,e.player,"Yellow card",-.5);
  else if(e.type==="red"&&m.coverage?.cards==="complete")add(e.team,e.player,"Red card",-4);
  else if(e.type==="save")add(e.team,e.player,"Save",.5);
  else if(e.type==="penalty_save"){add(e.team,e.player,"Save",.5);add(e.team,e.player,"Penalty save",4);}
 }
 for(const [side,team,against] of sides){const keeper=m[side+"_starters"]?.[0];if(keeper&&against===0&&!events.some(e=>e.team===team&&((e.type==="substitution"&&e.out===keeper)||(e.type==="red"&&e.player===keeper))))add(team,keeper,"Goalkeeper clean sheet",3);}
 for(const k of m.goalkeepers||[]){const side=m.home_starters.includes(k.name)||m.home_subs_used.includes(k.name)?"home":"away";if(k.saves!=null)add(m[side+"_abbr"],k.name,"Save",.5,k.saves);}
 const ranked=[...rows.values()].sort((a,b)=>b.score-a.score||b.goals-a.goals||b.assists-a.assists||b.secondary-a.secondary||a.name.localeCompare(b.name));
 const best=ranked[0];const winners=best&&best.score>0?ranked.filter(p=>p.score===best.score&&p.goals===best.goals&&p.assists===best.assists&&p.secondary===best.secondary):[];
 return {winners,ranked,reconciled};
}
const impactByMatch=new Map(matches.map(m=>[m.id,soccerImpact(m)]));
const wonMatches=p=>matches.filter(m=>impactByMatch.get(m.id)?.winners.some(w=>A.slug(w.name)===p.id));
let proCareers={};
try{if(page==="player"||page==="pro"){const r=await fetch("./data/pro_crosswalk.json",{cache:"no-store"});if(r.ok)proCareers=(await r.json()).players||{}}}catch(e){console.warn("Pro career registry unavailable",e)}
let portraits={};
if(page==="player"||page==="home"||page==="games"||page==="pro"){
 try{const r=await fetch("./data/player_portraits.json",{cache:"no-store"});if(r.ok)portraits=await r.json()}catch(e){console.warn("Portrait registry unavailable",e)}
}
function photoCredit(record){
 if(record?.provider==="official"&&/^https:\/\/[^\s"'<>]+$/.test(record.source||""))return '<small class="archive-photo-credit"><a href="'+esc(record.source)+'" target="_blank" rel="noopener noreferrer">Photo source ↗</a></small>';
 if(!record||record.provider!=="commons"||!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(record.source||"")||!/^https:\/\/(creativecommons\.org|commons\.wikimedia\.org)\//.test(record.license_url||""))return "";
 return '<small class="archive-photo-credit">Photo: <a href="'+esc(record.source)+'" target="_blank" rel="noopener noreferrer">'+esc(record.author)+'</a> · <a href="'+esc(record.license_url)+'" target="_blank" rel="noopener noreferrer">'+esc(record.license)+'</a></small>';
}
function portrait(p){
 const url=portraits[p.id]?.url;
 return typeof url==="string"&&((portraits[p.id]?.provider==="official"&&/^\.\/assets\/portraits\/ucla\/[a-z0-9-]+\.jpg$/.test(url))||/^https:\/\/a\.espncdn\.com\/i\/headshots\/soccer\/players\/full\/\d+\.png$/.test(url)||/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(url)|| (portraits[p.id]?.provider==="official"&&/^https:\/\/[^\s"'<>]+$/.test(url)))
 ? '<img alt="'+esc(p.name)+'" data-provider="'+(portraits[p.id]?.provider==="commons"?"commons":"espn")+'" onload="this.classList.add(\'is-loaded\')" onerror="this.remove()" src="'+esc(url)+'"><span>'+initial(p.name)+'</span>'
 : initial(p.name);
}
let curatedRecaps={};
if(page==="games"){
 try{
  const response=await fetch("./data/game_recaps.json",{cache:"no-store"});
  if(response.ok){
   const payload=await response.json();
   if(payload&&typeof payload==="object"&&!Array.isArray(payload))curatedRecaps=payload;
  }
 }catch(error){console.warn("Soccer curated recaps unavailable",error)}
}
function curatedRecap(m){
 const paragraphs=curatedRecaps[m.id];
 if(!Array.isArray(paragraphs)||!paragraphs.length)return "";
 const participantNames=new Set([...(m.home_starters||[]),...(m.away_starters||[]),...(m.home_subs_used||[]),...(m.away_subs_used||[])]);
 const linked=paragraph=>String(paragraph).split(/(\[\[[^\]]+\]\])/g).map(part=>{
  const match=/^\[\[([a-z0-9-]+)\|([^\]]+)\]\]$/.exec(part);
  if(!match)return esc(part);
  const name=match[2];
  return participantNames.has(name)&&A.slug(name)===match[1]
   ?'<a class="player-link" href="'+A.playerUrl(name)+'">'+esc(name)+'</a>'
   :esc(name);
 }).join("");
 return '<section class="panel game-recap" aria-label="Game recap"><div class="recap-kicker">Every game has a story</div><h2>Game recap</h2>'+paragraphs.map(p=>'<p>'+linked(p)+'</p>').join("")+'</section>';
}
let careerHonors={players:{}};
let individualHonors={players:{}};
if(page==="player"){
 try{const r=await fetch("./data/career_honors.json",{cache:"no-store"});if(!r.ok)throw Error("Soccer career awards HTTP "+r.status);careerHonors=await r.json();}
 catch(error){console.warn("Soccer career awards unavailable",error)}
 try{
  const r=await fetch("./data/individual_honors.json",{cache:"no-store"});
  if(!r.ok)throw Error("Soccer individual honors HTTP "+r.status);
  individualHonors=await r.json();
 }catch(error){console.warn("Soccer global and European individual honors unavailable",error)}
}
const goals=matches.flatMap(m=>A.scored(m).map(e=>({...e,m})));
const latest=matches.slice().sort((a,b)=>b.date.localeCompare(a.date));
const one=(id)=>byId.get(id)||latest[0];
function caRankName(g,side,name){const rank=Number(g[side+"_rank"]);return Number.isInteger(rank)&&rank>=1&&rank<=25?"#"+rank+" "+(name??g[side]):(name??g[side]);}
const homeTeam=g=>caRankName(g,'home'),awayTeam=g=>caRankName(g,'away');
const playerByName=name=>players.find(p=>A.slug(p.name)===A.slug(name));
const summary=(m)=>esc(m.home)+' '+m.home_score+'–'+m.away_score+' '+esc(m.away);
const badge=(t)=>'<span class="soccer-micro">'+esc(t)+'</span>';
const initial=n=>String(n).split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
const share=(p)=>A.playerName(p.name);
const eventHtml=(e,g,compact=false)=>{
 const title=A.eventName[e.type]||e.type;
 const detail=e.type==="substitution"?"Replaced "+A.playerName(e.out):
 (e.assist?'Assist: '+A.playerName(e.assist):"")+(e.secondary_assist?' · Second assist: '+A.playerName(e.secondary_assist):"")+
 (e.type==="own_goal"?" · Credited to opposition":"");
 const score=e.type==="goal"||e.type==="own_goal"||e.type==="penalty_goal"?
 badge(e.type==="own_goal"?"OG":e.type==="penalty_goal"?"Penalty":"Goal"):"";
 return '<div class="soccer-event"><div class="time">'+esc(e.minute)+"'</div><div><b>"+esc(e.team)+' · '+esc(title)+'</b><div>'+A.playerName(e.player)+'</div>'+(detail?'<div class="details">'+detail+'</div>':"")+'</div><div class="score-at">'+score+'</div></div>';
};
const bar=(entries)=>{
 const max=Math.max(1,...entries.map(x=>x[1]));
 return entries.map(([name,value])=>'<div class="soccer-bar"><span>'+esc(name)+'</span><div class="bartrack"><div class="barfill" style="width:'+(value/max*100).toFixed(1)+'%"></div></div><strong>'+value+'</strong></div>').join("");
};
const goalsTotal=matches.reduce((n,m)=>n+m.home_score+m.away_score,0);
function metricCards(rows){return '<section class="metrics">'+rows.map(([title,value])=>'<div class="metric"><strong>'+A.fmt(value)+'</strong><small>'+esc(title)+'</small></div>').join("")+'</section>'}
const selectors='<div class="soccer-filters"><label for="query">Find a match<input id="query" type="search" placeholder="Team, venue or date"></label><label for="sort">Sort<select id="sort"><option value="new">Newest first</option><option value="old">Oldest first</option></select></label></div>';
function gamesTable(ms){
 return '<div class="table-wrap"><table class="soccer-stat-table"><thead><tr><th>Date</th><th>Match</th><th>Final</th><th>Competition</th><th>Report</th></tr></thead><tbody>'
 +row(ms.map(m=>'<tr><td>'+dt(m.date)+'</td><td>'+esc(m.home)+' vs '+esc(m.away)+'</td><td class="soccer-stat">'+m.home_score+'–'+m.away_score+'</td><td>'+esc(m.competition)+'</td><td><a href="'+link(m)+'">Match ↗</a></td></tr>'),"No matches found")+'</tbody></table></div>';
}
function history(rootId){
 const render=()=>{const q=(el("query")?.value||"").toLowerCase(),sort=el("sort")?.value||"new";const filtered=matches.filter(m=>[m.home,m.away,m.venue,m.city,m.competition,m.date].join(" ").toLowerCase().includes(q)).sort((a,b)=>sort==="new"?b.date.localeCompare(a.date):a.date.localeCompare(b.date));el(rootId).innerHTML=gamesTable(filtered);};
 for(const id of ["query","sort"])el(id)?.addEventListener("input",render);
 render();
}
function overview(){
 const teams=new Map(),years=new Map();
 for(const m of matches){for(const name of [m.home,m.away])teams.set(name,(teams.get(name)||0)+1);years.set(m.season,(years.get(m.season)||0)+1);}
 const categories=[
  ["Goals in one match","goals"],["Assists in one match","assists"],["Goal contributions in one match","contributions"]
 ];
 const per=matches.flatMap(m=>players.flatMap(p=>{const l=p.matchLog.find(x=>x.id===m.id);return l?[{m,p,goals:l.goals,assists:l.assists,contributions:l.goals+l.assists}]:[]}));
 app.innerHTML='<div class="eyebrow">Men’s college soccer · NCAA</div><h1>Your soccer history.</h1>'
 +'<p class="lead">Verified men’s college soccer matches from university and conference records. Explore the same personal game history, players, signature performances and records you know from basketball and football.</p>'
 +metricCards([["Matches",matches.length],["Goals witnessed",goalsTotal],["Players who appeared",players.filter(p=>p.appearances).length],["Competitions",new Set(matches.map(m=>m.competition)).size]])
 +'<div class="section-heading"><h2>Recent matches</h2><a class="action-link secondary" href="./game.html">Explore games ↗</a></div>'
 +'<section id="games" class="game-grid">'+latest.slice(0,3).map(A.matchCard).join("")+'</section>'
 +'<div class="section-heading"><h2>Signature Performances</h2><a class="action-link secondary" href="./records.html">View all Records ↗</a></div>'
 +'<p class="soccer-info">Single-match performances from matches you attended, not full-season totals.</p><div class="soccer-grid">'
 +categories.map(([title,k])=>{const a=per.slice().sort((a,b)=>b[k]-a[k]||b.assists-a.assists||b.goals-a.goals||a.p.name.localeCompare(b.p.name))[0];
 return '<article class="soccer-tile"><small>'+esc(title)+'</small>'+ (a?'<div class="soccer-feature"><div class="soccer-avatar">'+portrait(a.p)+'</div><div class="data"><strong>'+a[k]+'</strong><div>'+pl(a.p)+'</div><small>'+dt(a.m.date)+'</small>'+photoCredit(portraits[a.p.id])+'</div></div><a href="'+link(a.m)+'">View performance ↗</a>':"No qualifying player")+'</article>'}).join("")+'</div>'
 +'<div class="soccer-charts"><section class="soccer-chart"><h3>Most Watched Teams</h3>'+bar([...teams].sort((a,b)=>b[1]-a[1]))+'</section><section class="soccer-chart"><h3>Attendance by Year</h3>'+bar([...years].sort((a,b)=>a[0]-b[0]).map(([a,b])=>[String(a),b]))+'</section></div>'
 +'<section class="soccer-panel"><h2>My Game History</h2>'+selectors+'<div id="history"></div></section>'
 +warn('All seven match results, lineups and goals are verified. Card and substitution timelines are incomplete; individual shooting and outfield minutes are pending.');
 history("history");
}
function matchStats(m){
 const home=m.team_stats?.home||{},away=m.team_stats?.away||{};
 const fields=[["Shots","shots"],["Shots on target","shots_on_target"],["Saves","saves"],["Corners","corners"],["Fouls","fouls"]];
 const available=fields.filter(([a,k])=>home[k]!=null&&away[k]!=null);
 if(!available.length)return warn('Individual and team shooting metrics are not available from the verified report for this match.');
 return '<div class="table-wrap"><table class="soccer-stat-table"><thead><tr><th>Team statistic</th><th>'+esc(m.home_abbr)+'</th><th>'+esc(m.away_abbr)+'</th></tr></thead><tbody>'
 +available.map(([name,k])=>'<tr><td>'+name+'</td><td>'+home[k]+(k==="possession"?"%":"")+'</td><td>'+away[k]+(k==="possession"?"%":"")+'</td></tr>').join("")+'</tbody></table></div>';
}
function keeperTable(m){return '<section class="soccer-panel"><h2>Goalkeeper statistics</h2><div class="table-wrap"><table class="soccer-stat-table"><thead><tr><th>Player</th><th>Minutes</th><th>GA</th><th>Saves</th></tr></thead><tbody>'+ (m.goalkeepers||[]).map(k=>'<tr><td>'+A.playerName(k.name)+'</td><td>'+A.formatMetric(k.minutes)+'</td><td>'+A.formatMetric(k.goals_allowed)+'</td><td>'+A.formatMetric(k.saves)+'</td></tr>').join("")+'</tbody></table></div><p class="soccer-note">Official individual goalkeeper totals; team saves may also include outfield saves.</p></section>';}
function lineup(m,side){
 const team=side==="home"?m.home:m.away,starters=m[side+"_starters"],subs=m[side+"_subs_used"]||[];
 return '<section><h3>'+esc(team)+'</h3><b>Starting XI</b><ol>'+starters.map(n=>'<li>'+A.playerName(n)+'</li>').join("")+'</ol>'
 +'<b>Substitutes used</b><ul>'+subs.map(n=>'<li>'+A.playerName(n)+'</li>').join("")+'</ul></section>';
}
function playerOfMatch(m){
 const result=impactByMatch.get(m.id),winners=result?.winners||[];
 if(!winners.length)return '<section class="soccer-panel soccer-potm"><h2>Player of the Match</h2><p class="soccer-note">No positive verified impact score; selection requires review.</p></section>';
 const title=winners.length>1?"Joint Players of the Match":"Player of the Match";
 const cards=winners.map(w=>{
  const p=players.find(p=>p.id===A.slug(w.name)),team=w.team===m.home_abbr?m.home:m.away;
  const parts=Object.values(w.parts).map(x=>esc(x.count+" × "+x.label)+" ("+(x.points>0?"+":"")+A.fmt(x.points)+")").join(" · ");
  return '<div class="soccer-potm-card"><a class="soccer-potm-photo" href="'+A.playerUrl(w.name)+'" aria-label="'+esc(w.name)+' player profile"><div class="soccer-portrait">'+portrait(p||{id:A.slug(w.name),name:w.name})+'</div></a><div class="soccer-potm-copy"><h3>'+A.playerName(w.name)+'</h3><p>'+esc(team)+'</p><p><b>'+A.fmt(w.score)+' Soccer Impact Score</b></p><p class="soccer-note">'+parts+'</p>'+photoCredit(portraits[A.slug(w.name)])+'</div></div>';
 }).join("");
 return '<section class="soccer-panel soccer-potm" aria-label="Player of the Match"><h2>'+title+'</h2>'+cards+'<p class="soccer-note">Courtside Archive selection from verified match events, not an official award. Official individual saves are included when available; other defensive statistics are not inferred. Both credited assists are worth three points. Card scoring is withheld pending a complete event audit; selections are provisional. Ties use goals, assists, then second assists.'+(!result.reconciled?' Scoring bonuses withheld because the event totals do not reconcile.':'')+'</p></section>';
}
function gameView(m){
 const statline=(m.home_score+m.away_score)+' total goals · '+m.competition;
 return '<div class="eyebrow">Soccer · Games / Match Reports</div><h1>Match details.</h1><p class="lead">Match reports with starting lineups, scoring plays, verified player events and team statistics.</p>'
 +'<div class="soccer-filters"><label>Select a match<select id="gameSelect">'+matches.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===m.id?" selected":"")+'>'+dt(x.date)+' · '+esc(caRankName(x,'home',x.home_abbr))+' vs '+esc(caRankName(x,'away',x.away_abbr))+'</option>').join("")+'</select></label></div>'
 +window.CAGameScore.render({date:m.date,venue:m.venue,context:m.competition,away:caRankName(m,'away'),home:caRankName(m,'home'),awayLogo:window.CAGameLogos?.resolve('college',m.away,m.date),homeLogo:window.CAGameLogos?.resolve('college',m.home,m.date),awayScore:m.away_score,homeScore:m.home_score,status:m.finish==="OT"?"FINAL · OT":"FULL TIME",metaHtml:esc(m.city)+(m.attendance?' · '+A.fmt(m.attendance)+' announced attendance':'')+(m.source_url?' · <a href="'+esc(m.source_url)+'" target="_blank" rel="noopener">Original match report ↗</a>':'')})
 +curatedRecap(m)
 +playerOfMatch(m)
 +metricCards([["Goals",m.home_score+m.away_score],["Scorers",new Set(A.scored(m).filter(e=>e.type!=="own_goal").map(e=>e.player)).size],["Events logged",m.events.length],["Players appeared",new Set([...m.home_starters,...m.away_starters,...(m.home_subs_used||[]),...(m.away_subs_used||[])]).size]])
 +'<section class="soccer-panel"><h2>Goals</h2>'+A.scored(m).map(e=>eventHtml(e,m,true)).join("")+'</section>'
 +'<section class="soccer-panel"><h2>Player box score & lineups</h2><div class="soccer-lineup">'+lineup(m,"home")+lineup(m,"away")+'</div></section>'
 +'<section class="soccer-panel"><h2>Team statistics</h2>'+matchStats(m)+'</section>'+keeperTable(m)
 +'<section class="soccer-panel"><h2>Match timeline</h2>'+(m.events||[]).slice().sort((a,b)=>A.eventOrder(a)-A.eventOrder(b)).map(e=>eventHtml(e,m)).join("")+'</section>'
 +warn('Source: <a href="'+esc(m.source_url)+'" target="_blank" rel="noopener">Original match report ↗</a>. Goals, assists, second credited assists, cards and lineup participation are separated. Card timelines are partial, and outfield shooting, minutes and passing data are pending; no values are estimated.');
}
function gamesView(){
 let id=new URLSearchParams(location.search).get("id");const m=one(id);
 const render=(x)=>{app.innerHTML=gameView(x);el("gameSelect").addEventListener("change",()=>{const next=one(el("gameSelect").value);window.history.replaceState(null,"",link(next));render(next)});}
 render(m);
}
const columns=[["Appearances","appearances"],["Starts","starts"],["Goals","goals"],["Assists","assists"],["Goal contributions","contributions"],["Second credited assists (subset)","secondary_assists"],["Clean sheets (GK)","clean_sheets"],["Yellow cards (partial)","yellow"],["Red cards (partial)","red"]];
function statsTable(list,key,isSingle=false){
 return '<div class="table-wrap"><table class="soccer-stat-table"><thead><tr><th>#</th><th>Player</th><th>Teams</th><th>Apps</th><th>'+esc(columns.find(x=>x[1]===key)?.[0]||key)+'</th><th>Profile</th></tr></thead><tbody>'
 +row(list.map((p,i)=>'<tr><td>'+(i+1)+'</td><td>'+pl(p)+'</td><td>'+esc(p.teams.join(", "))+'</td><td>'+p.appearances+'</td><td class="soccer-stat">'+p[key]+'</td><td>'+pl(p)+'</td></tr>'),'No verified player performance for this category',6)
 +'</tbody></table></div>';
}
function leaderboards(){
 app.innerHTML='<div class="eyebrow">Pro soccer · Personal player statistics</div><h1>Player leaderboards.</h1>'
 +'<p class="lead">Rank players across only the matches you witnessed. Goals, assists, appearances and clean sheets are grounded in verified match reports; card counts are incomplete.</p>'
 +'<div class="soccer-panel"><div class="soccer-filters"><label>Category<select id="category">'+columns.map(([l,k])=>'<option value="'+k+'">'+l+'</option>').join("")+'</select></label><label>Match<select id="matchFilter"><option value="all">All attended matches</option>'+matches.map(x=>'<option value="'+esc(x.id)+'">'+dt(x.date)+' · '+esc(caRankName(x,'home',x.home_abbr))+' vs '+esc(caRankName(x,'away',x.away_abbr))+'</option>').join("")+'</select></label></div><h2 id="boardHeading"></h2><div id="board"></div></div>'
 +warn('These are personal attendance totals, not full career or season statistics. Advanced individual shooting, defensive and passing metrics are excluded until independently verified; an unavailable value is not a zero.');
 const draw=()=>{let key=el("category").value,match=el("matchFilter").value;
 let scope=players;
 if(match!=="all"){
  scope=players.filter(p=>p.matchLog.some(l=>l.id===match)).map(p=>{
   const l=p.matchLog.find(x=>x.id===match);
   return {...p,appearances:1,starts:Number(l.started),goals:l.goals,assists:l.assists,secondary_assists:l.secondary_assists,yellow:l.yellow,red:l.red,contributions:l.goals+l.assists,clean_sheets:Number(l.started && p.clean_sheets>0 && matches.find(x=>x.id===l.id)?.[l.team===one(l.id).home_abbr?"away_score":"home_score"]===0 && (one(l.id).home_starters[0]===p.name||one(l.id).away_starters[0]===p.name))};
  });
 }
 const v=A.leaderRows(scope,key,100,key!=="appearances"&&key!=="starts");
 el("boardHeading").textContent=columns.find(x=>x[1]===key)[0]+' · '+(match==="all"?"All attended games":"Selected match");
 el("board").innerHTML=statsTable(v,key);
 };
 el("category").addEventListener("change",draw);el("matchFilter").addEventListener("change",draw);draw();
}
function profile(){
 const id=new URLSearchParams(location.search).get("id")||"";
 const p=players.find(p=>p.id===id);if(!p){app.innerHTML='<h1>Player not found.</h1><p><a href="./stats.html">Browse player leaderboards ↗</a></p>';return;}
 document.title=p.name+" · Soccer | Courtside Archive";
 const log=p.matchLog.slice().sort((a,b)=>b.date.localeCompare(a.date));
 const potmMatches=wonMatches(p);
 const record=careerHonors.players?.[p.id]||{};
 const individual=individualHonors.players?.[p.id]||{};
 const witnessedWorldCups=matches.filter(m=>m.competition==="FIFA World Cup"&&log.some(l=>l.id===m.id)).map(m=>{
  // Match logs store team abbreviations (e.g. MAR / HAI), whereas World Cup
  // award history should display the full country actually represented.
  const appearance=log.find(l=>l.id===m.id);
  const country=appearance?.team===m.home_abbr?m.home:
                appearance?.team===m.away_abbr?m.away:"";
  return {year:Number(m.date.slice(0,4)),country,source_url:m.source_official||m.source_url};
 });
 const worldCups=[...(record.world_cup||[]),...witnessedWorldCups];
 const distinctWorldCups=[...new Map(worldCups.map(a=>[a.year+"|"+a.country,a])).values()].sort((a,b)=>a.year-b.year);
 const honorGroups=[
  ["world_cup","FIFA World Cup Appearances","🌍 WORLD CUP",distinctWorldCups],
  ["league_titles","European League Championships","🏆 LEAGUE CHAMPION",record.league_titles||[]],
  ["mls_cup","MLS Cup Championships","🏆 MLS CUP",record.mls_cup||[]],
  ["supporters_shield","MLS Supporters' Shield Titles","◆ SUPPORTERS' SHIELD",record.supporters_shield||[]],
  ["mls_awards","MLS Individual Awards","★ MLS HONORS",record.mls_awards||[]]
 ].filter(g=>g[3].length);
 // Each distinct global, UEFA, league or international individual award
 // receives its own badge. Never show empty category placeholders as winners.
 for(const [family,marker] of [["college","★"],["global","🌍"],["uefa","◆"],["domestic","★"],["international","🏅"]]){
  const grouped=new Map();
  for(const entry of individual[family]||[]){
   if(!entry.award||!entry.source_url)continue;
   const items=grouped.get(entry.award)||[];
   items.push(entry);
   grouped.set(entry.award,items);
  }
  for(const [award,items] of grouped){
   honorGroups.push(["individual:"+family+":"+award,award,marker+" "+award.toUpperCase(),items]);
  }
 }
 const honorLine=(key,a)=>key.startsWith("individual:")?
  [a.season||a.year,a.competition,a.team,a.goals!=null?a.goals+" goals":""].filter(Boolean).join(" · "):
  key==="world_cup"?a.year+" · "+a.country:
  key==="league_titles"?a.season+" · "+a.league+" · "+a.club:
  key==="mls_awards"?a.year+" · "+a.award+" · "+a.club:
  a.year+" · "+a.club;
 const pro=proCareers[p.id];const proBadges=pro?'<div class="soccer-career-badges" aria-label="Verified professional career">'+pro.leagues.map(l=>'<a class="soccer-career-badge" href="./pro-alumni.html#'+encodeURIComponent(p.id)+'">'+esc(l.toUpperCase())+'</a>').join("")+'</div>':"";
 const awardBadges=honorGroups.length?'<div class="soccer-career-badges" aria-label="Verified career honors">'
  +honorGroups.map(([key,title,badge,list])=>'<a class="soccer-career-badge" href="#soccerCareerHonors" title="'+esc(title)+'">'+esc(badge)+(list.length>1?' × '+list.length:'')+'</a>').join("")+'</div>':"";
 const awardPanel=honorGroups.length?'<section id="soccerCareerHonors" class="soccer-panel soccer-career-honors"><h2>Career Awards &amp; Honors</h2>'
  +'<p class="soccer-note">Verified career achievements, including seasons outside attended matches. College career honors are linked to the official award source and season. Weekly, preseason and conference honorable mentions are excluded. The verified directory is not yet exhaustive.</p>'
  +honorGroups.map(([key,title,badge,list])=>'<div class="soccer-honor-category"><h3>'+esc(title)+' <small>('+list.length+')</small></h3><ul>'
  +list.slice().sort((a,b)=>String(a.season||a.year).localeCompare(String(b.season||b.year))).map(a=>'<li>'+esc(honorLine(key,a))+(a.source_url?'<a href="'+esc(a.source_url)+'" target="_blank" rel="noopener noreferrer">Source ↗</a>':"")+'</li>').join("")+'</ul></div>').join("")+'</section>':"";
 const eventRows=log.map(l=>'<tr><td><a href="./game.html?id='+encodeURIComponent(l.id)+'">'+dt(l.date)+'</a></td><td>'+esc(l.team)+'</td><td>'+esc(l.opponent)+'</td><td>'+(l.started?"Starter":"Substitute")+'</td><td>'+l.goals+'</td><td>'+l.assists+'</td><td>'+l.secondary_assists+'</td><td>'+l.yellow+'</td></tr>');
 app.innerHTML='<div class="eyebrow">Men’s College Soccer · Player profile</div><div class="soccer-profile-head"><div class="soccer-portrait">'+portrait(p)+'</div><div><h1 style="margin:0">'+A.playerName(p.name,false)+'</h1>'+proBadges+awardBadges+photoCredit(portraits[p.id])+'<p class="lead">'+esc(p.teams.join(" / "))+' · '+p.appearances+' attended match'+(p.appearances===1?"":"es")+'</p></div></div>'
 +metricCards([["Appearances",p.appearances],["Goals",p.goals],["Assists",p.assists],["Goal contributions",p.contributions],["Player of the Match",potmMatches.length]])
 + (potmMatches.length?'<section class="soccer-panel"><h2>Player of the Match awards</h2><div class="game-grid">'+potmMatches.map(A.matchCard).join("")+'</div><p class="soccer-note">Courtside Archive selections by verified Soccer Impact Score.</p></section>':"")
 +awardPanel
 +'<div class="section-heading"><h2>Matches you attended</h2><a class="action-link secondary" href="./stats.html">All leaderboards ↗</a></div><div class="game-grid">'+log.map(l=>A.matchCard(one(l.id))).join("")+'</div>'
 +'<section class="soccer-panel"><h2>Player statistics</h2><div class="soccer-grid">'+[["Starts",p.starts],["Second credited assists (subset)",p.secondary_assists],["Yellow cards (partial)",p.yellow],["Red cards (partial)",p.red],["Penalties scored",p.penalties],["Clean sheets (starting GK)",p.clean_sheets]].map(([k,v])=>'<div class="soccer-tile"><small>'+esc(k)+'</small><strong>'+v+'</strong></div>').join("")+'</div></section>'
 +'<section class="soccer-panel"><h2>Individual match logs</h2><div class="table-wrap"><table class="soccer-stat-table"><thead><tr><th>Date</th><th>Team</th><th>Opponent</th><th>Role</th><th>Goals</th><th>Ast</th><th>2nd Ast</th><th>YC</th></tr></thead><tbody>'+eventRows.join("")+'</tbody></table></div></section>'
 +warn('Limited to matches attended. Card totals are incomplete and provisional. Individual outfield stats are pending. Both credited assists count in the assists total.');
}
function tile(label,value,body,href,bodyIsHtml=false){return '<article class="soccer-tile"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong><p>'+(bodyIsHtml?body:esc(body||""))+'</p>'+(href?'<a href="'+href+'">View match ↗</a>':'')+'</article>'}
function recordTop(list,k,title){const sorted=list.slice().sort((a,b)=>b[k]-a[k]||b.assists-a.assists||a.p.name.localeCompare(b.p.name));return '<div class="table-wrap"><table class="soccer-stat-table"><thead><tr><th>Rank</th><th>Player</th><th>Club / Country</th><th>Date</th><th>'+esc(title)+'</th><th>Match</th></tr></thead><tbody>'+row(sorted.filter(x=>x[k]>0).slice(0,10).map((x,i)=>'<tr><td>'+(i+1)+'</td><td>'+pl(x.p)+'</td><td>'+esc(x.l.team)+'</td><td>'+dt(x.m.date)+'</td><td class="soccer-stat">'+x[k]+'</td><td><a href="'+link(x.m)+'">Match ↗</a></td></tr>'),'No verified qualifying performances',6)+'</tbody></table></div>';}
function records(){
 const performance=matches.flatMap(m=>players.flatMap(p=>{const l=p.matchLog.find(x=>x.id===m.id);if(!l)return[];return[{p,m,l,goals:l.goals,assists:l.assists,contributions:l.goals+l.assists,secondary_assists:l.secondary_assists,yellow:l.yellow,red:l.red,starts:Number(l.started),appearances:1}]}));
 const definitions=[["Goals","goals"],["Assists","assists"],["Goal contributions","contributions"],["Second credited assists (subset)","secondary_assists"],["Yellow cards","yellow"],["Red cards","red"]];
 app.innerHTML='<div class="eyebrow">Pro soccer · Your personal record book</div><h1>The best I\'ve witnessed.</h1><p class="lead">Single-match records, statistical milestones, team and match records, and legendary soccer moments from your attended matches.</p>'
 +'<div class="soccer-tabs" id="mainTabs" role="tablist" aria-label="Soccer Records sections">'
 +[['records',"Record Book"],["milestones","Milestones"],["teams","Team & Game Records"],["legendary","Legendary Performances"]].map(([k,t],i)=>'<button role="tab" type="button" data-tab="'+k+'" aria-controls="'+k+'Tab" aria-selected="'+(i===0)+'">'+t+'</button>').join("")+'</div>'
 +'<section class="soccer-records-tab" id="recordsTab" role="tabpanel"><h2>Single-game record holders</h2><div class="soccer-grid" id="recordCards"></div><section class="soccer-panel"><h2>Top 10 single-game performances</h2><p class="soccer-info">Every player-match is ranked separately, including repeat appearances.</p><div class="soccer-filters"><label>Statistic<select id="recordStat">'+definitions.map(([l,k])=>'<option value="'+k+'">'+l+'</option>').join("")+'</select></label></div><div id="recordTop"></div></section></section>'
 +'<section class="soccer-records-tab" id="milestonesTab" role="tabpanel" hidden><section class="soccer-panel"><h2>Statistical milestones</h2><p class="soccer-info">Verified player-match achievements, or a player-frequency leaderboard showing repeat accomplishments.</p><div class="soccer-filters"><label>Milestone<select id="milestoneStat"><option value="goals:1">1+ goal</option><option value="goals:2">2+ goals</option><option value="assists:1">1+ assist</option><option value="assists:2">2+ assists</option><option value="contributions:2">2+ goal contributions</option><option value="yellow:1">Yellow card</option><option value="red:1">Red card</option></select></label><label>View<select id="milestoneMode"><option value="games">Individual performances</option><option value="players">Player frequency</option></select></label></div><div class="soccer-grid" id="milestoneCards"></div><div id="milestoneTable"></div></section></section>'
 +'<section class="soccer-records-tab" id="teamsTab" role="tabpanel" hidden><h2>Team & Game Records</h2><div class="soccer-grid" id="teamCards"></div><section class="soccer-panel"><h2>Every match</h2><div id="allMatches"></div></section></section>'
 +'<section class="soccer-records-tab" id="legendaryTab" role="tabpanel" hidden><section class="soccer-panel"><h2>Statistical Feats</h2><p class="soccer-info">Exceptional verifiable match events, without subjective performance ratings.</p><div id="feats"></div></section><section class="soccer-panel"><h2>Iconic Moments</h2><p class="soccer-info">Match-turning goals, late scoring plays, penalties and own goals, attributed only when sourced.</p><div id="moments"></div></section></section>'
 +warn('Verified NCAA matches. Card totals are provisional until the full event audit is complete. Both officially credited assists count toward assists.');
 el("mainTabs").addEventListener("click",e=>{const btn=e.target.closest("[data-tab]");if(!btn)return;const name=btn.dataset.tab;el("mainTabs").querySelectorAll("button").forEach(b=>b.setAttribute("aria-selected",String(b===btn)));["records","milestones","teams","legendary"].forEach(k=>el(k+"Tab").hidden=k!==name);});
 const best=k=>performance.slice().sort((a,b)=>b[k]-a[k]||b.contributions-a.contributions||a.p.name.localeCompare(b.p.name))[0];
 el("recordCards").innerHTML=definitions.map(([title,k])=>{const top=best(k);return tile("Most "+title.toLowerCase(),top[k],A.playerName(top.p.name)+" · "+dt(top.m.date),link(top.m),true)}).join("");
 const record=()=>{const key=el("recordStat").value;el("recordTop").innerHTML=recordTop(performance,key,definitions.find(x=>x[1]===key)[0])};el("recordStat").addEventListener("change",record);record();
 function mile(){
  const [k,th]=el("milestoneStat").value.split(":");const threshold=Number(th),qualifying=performance.filter(x=>x[k]>=threshold),unique=new Set(qualifying.map(x=>x.p.id));
  el("milestoneCards").innerHTML=tile("Qualifying performances",qualifying.length,"Player-matches reaching threshold")+tile("Unique players",unique.size,"Players meeting threshold");
  const mode=el("milestoneMode").value;
  if(mode==="games"){el("milestoneTable").innerHTML=recordTop(qualifying,k,k+" (threshold "+th+"+)");return;}
  const by=new Map();for(const x of qualifying){let row=by.get(x.p.id)||{p:x.p,count:0};row.count++;by.set(x.p.id,row)}
  el("milestoneTable").innerHTML='<div class="table-wrap"><table><thead><tr><th>Player</th><th>Times reached</th><th>Profile</th></tr></thead><tbody>'+row([...by.values()].sort((a,b)=>b.count-a.count).map(x=>'<tr><td>'+pl(x.p)+'</td><td>'+x.count+'</td><td>'+pl(x.p)+'</td></tr>'),'No qualifying players',3)+'</tbody></table></div>';
 }
 ["milestoneStat","milestoneMode"].forEach(k=>el(k).addEventListener("change",mile));mile();
 const max=(getter)=>matches.slice().sort((a,b)=>getter(b)-getter(a))[0];
 const maxTeam=matches.flatMap(m=>[{m,value:m.home_score,team:m.home},{m,value:m.away_score,team:m.away}]).sort((a,b)=>b.value-a.value)[0];
 const high=max(m=>m.home_score+m.away_score),margin=max(m=>Math.abs(m.home_score-m.away_score));
 const close=matches.slice().sort((a,b)=>Math.abs(a.home_score-a.away_score)-Math.abs(b.home_score-b.away_score))[0];
 const late=matches.flatMap(m=>A.scored(m).filter(e=>A.eventOrder(e)>=8500).map(e=>({e,m})));
 const clean=matches.filter(m=>m.home_score===0||m.away_score===0);
 el("teamCards").innerHTML=[
  tile("Most team goals",maxTeam.value,maxTeam.team+" · "+dt(maxTeam.m.date),link(maxTeam.m)),
  tile("Most combined goals",high.home_score+high.away_score,high.home+" vs "+high.away,link(high)),
  tile("Largest winning margin",Math.abs(margin.home_score-margin.away_score),margin.home+" vs "+margin.away,link(margin)),
  tile("Closest match",Math.abs(close.home_score-close.away_score),summary(close),link(close)),
  tile("Clean sheets",clean.length,clean.map(x=>x.home_score===0?x.away:x.home).join(", ")),
  tile("Goals in 85th minute or later",late.length,"Across attended matches")
 ].join("");
 el("allMatches").innerHTML=gamesTable(latest);
 const feats=performance.filter(x=>x.contributions>=2||x.goals>=2||x.assists>=2);
 el("feats").innerHTML=feats.map(x=>'<div class="soccer-event"><span class="time">'+x.contributions+' G+A</span><div><b>'+pl(x.p)+'</b><div class="details">'+esc(x.l.team)+' · '+x.goals+' goals, '+x.assists+' assists · '+dt(x.m.date)+'</div></div><a href="'+link(x.m)+'">Match ↗</a></div>').join("")||warn("No players yet meet the high-performance thresholds.");
 let moments=[];for(const m of matches){
  let h=0,a=0,prev=0;
  for(const e of A.scored(m)){
   const was=Math.sign(h-a);if(e.team===m.home_abbr)h++;else a++;
   const now=Math.sign(h-a);const tags=[];
   if(e.type==="own_goal")tags.push("Own goal");
   if(e.type==="penalty_goal")tags.push("Penalty goal");
   if(A.eventOrder(e)>=8500)tags.push("Late goal");
   if(was!==now&&now!==0)tags.push("Go-ahead goal");
   if(was!==0&&now===0)tags.push("Equalizer");
   if(tags.length)moments.push({e,m,tags});
  }
 }
 moments.sort((a,b)=>b.m.date.localeCompare(a.m.date)||A.eventOrder(a.e)-A.eventOrder(b.e));
 el("moments").innerHTML=moments.map(({e,m,tags})=>'<div class="soccer-event"><div class="time">'+esc(e.minute)+"'"+'</div><div><b>'+A.playerName(e.player)+'</b><div class="details">'+esc(tags.join(" · "))+' · '+esc(m.home_abbr)+' vs '+esc(m.away_abbr)+'</div></div><a href="'+link(m)+'">Match ↗</a></div>').join("")||warn("No notable scoring events logged.");
 if(location.hash==="#milestones")el('mainTabs').querySelector('[data-tab="milestones"]').click();
}
function goalsView(){
 app.innerHTML='<div class="eyebrow">Pro soccer · Every goal witnessed</div><h1>Goal history.</h1><p class="lead">Every goal from your professional soccer matches, including own goals and stoppage-time penalties.</p>'
 +metricCards([["Total goals",goals.length],["Matches",matches.length],["Individual goal scorers",new Set(goals.filter(x=>x.type!=="own_goal").map(x=>x.player)).size],["Penalties scored",goals.filter(x=>x.type==="penalty_goal").length]])
 +'<div class="soccer-panel"><div class="soccer-filters"><label>Show goals<select id="goalKind"><option value="all">All goals</option><option value="goal">Open-play / regular goals</option><option value="penalty_goal">Penalties</option><option value="own_goal">Own goals</option></select></label></div><div id="goalRows"></div></div>';
 const render=()=>{let k=el("goalKind").value;
 el("goalRows").innerHTML=goals.filter(e=>k==="all"||e.type===k).sort((a,b)=>b.m.date.localeCompare(a.m.date)||A.eventOrder(a)-A.eventOrder(b)).map(e=>'<div class="soccer-event"><span class="time">'+esc(e.minute)+"'"+'</span><div><b>'+A.scorerLabel(e)+'</b><div class="details">'+esc(e.team)+' · '+dt(e.m.date)+' · '+esc(e.m.home)+' vs '+esc(e.m.away)+'</div>'+(e.assist?'<div class="details">Assist: '+A.playerName(e.assist)+'</div>':"")+'</div><a href="'+link(e.m)+'">Match ↗</a></div>').join("")||warn("No goals with this type.")};
 el("goalKind").addEventListener("change",render);render();
}
function proView(){
 const labels={1:"Top Flight",2:"Second Division",3:"Third Division and Below"};
 const list=players.filter(p=>proCareers[p.id]).map(p=>({p,r:proCareers[p.id]})).sort((a,b)=>a.r.tier-b.r.tier||a.p.name.localeCompare(b.p.name));
 app.innerHTML='<div class="eyebrow">Men’s College Soccer · Professional careers</div><h1>From College to the Pros.</h1><p class="lead">Players you watched in college who made verified competitive appearances in senior professional leagues.</p>'+metricCards([["Confirmed pros",list.length],["Top flight",list.filter(x=>x.r.tier===1).length],["Second division",list.filter(x=>x.r.tier===2).length],["Third division &amp; below",list.filter(x=>x.r.tier===3).length]])+'<div class="soccer-panel soccer-filters"><label>Search<input id="proSearch" type="search" placeholder="Player, school, club or league"></label><label>Highest verified level<select id="proTier"><option value="all">All levels</option><option value="1">Top flight</option><option value="2">Second division</option><option value="3">Third division and below</option></select></label></div><div id="proCards"></div><p class="soccer-note">Initial confirmed careers; the complete audit remains in progress. MLS NEXT Pro, developmental leagues, pre-professional soccer and contracts without competitive appearances do not qualify. Historical USL appearances count when the league was eligible. Club lists and appearance evidence may be partial.</p>';
 function render(){const q=el("proSearch").value.toLowerCase(),tier=el("proTier").value;const shown=list.filter(({p,r})=>(tier==="all"||String(r.tier)===tier)&&[p.name,...r.schools,...r.clubs,...r.leagues].join(" ").toLowerCase().includes(q));el("proCards").innerHTML=[1,2,3].map(t=>{const v=shown.filter(x=>x.r.tier===t);return v.length?'<h2>'+labels[t]+' · '+v.length+'</h2><div class="game-grid">'+v.map(({p,r})=>'<article class="soccer-panel" id="'+esc(p.id)+'"><div class="soccer-feature"><div class="soccer-avatar">'+portrait(p)+'</div><div><h3><a href="./player.html?id='+encodeURIComponent(p.id)+'">'+esc(p.name)+'</a></h3><p>'+esc(r.schools.join(" / "))+'</p><div class="soccer-career-badges">'+r.leagues.map(l=>'<span class="soccer-career-badge">'+esc(l)+'</span>').join("")+'</div></div></div><p><b>'+esc(r.clubs.join(" → "))+'</b></p><p class="soccer-note">'+p.appearances+' college appearances witnessed · '+p.goals+' G · '+p.assists+' A</p><p>'+esc(r.evidence)+'</p><a href="'+esc(r.source_url)+'" target="_blank" rel="noopener">Career evidence ↗</a>'+(r.secondary_source_url?' · <a href="'+esc(r.secondary_source_url)+'" target="_blank" rel="noopener">Additional source ↗</a>':'')+'</article>').join("")+'</div>':""}).join("")||warn("No confirmed players match.");}
 el("proSearch").addEventListener("input",render);el("proTier").addEventListener("change",render);render();if(location.hash)document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}

if(page==="pro")proView();
else if(page==="home")overview();
else if(page==="games")gamesView();
else if(page==="stats")leaderboards();
else if(page==="player")profile();
else if(page==="records")records();
else if(page==="goals")goalsView();
});
