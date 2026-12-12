document.addEventListener("DOMContentLoaded",async()=>{
"use strict";
const A=window.MLBArchive,app=document.getElementById("app"),el=id=>document.getElementById(id),page=document.body.dataset.page||"home";
const {esc,fmt,date,playerUrl,gameUrl,table,bar,tiles,record,mlbRow}=A;
el("navigation").innerHTML=A.nav(page);
let d;try{d=await A.load()}catch(err){app.innerHTML='<div class="empty">Unable to load attendance data: '+esc(err.message)+'</div>';return}
const {games,rows,players,scores,decisions,recaps}=d;
let managerHall={},managerRules=[],managerPortraits={};
if(page==="games"||page==="hof"){
 const get=async name=>{try{const r=await fetch("../coach-history/data/"+name,{cache:"no-store"});return r.ok?await r.json():{}}catch(e){console.warn("Manager honors unavailable",name,e);return {}}};
 const [hall,assignments,portraits]=await Promise.all([get("mlb-manager-hall-of-famers.json"),get("mlb-manager-assignments.json"),get("mlb-coach-portraits.json")]);
 managerHall=hall.inductees||{};managerRules=assignments.rules||[];managerPortraits=portraits.portraits||{};
}
const managerProfile=name=>"./coaches.html?coach="+encodeURIComponent(name.toLowerCase().trim().replace(/\s+/g,"-"))+"#profile";
function witnessedManagers(g){
 return managerRules.filter(r=>r.sport==="MLB"&&r.from<=g.date&&r.to>=g.date&&[g.away,g.home].includes(r.team)&&managerHall[r.coach]).filter((r,i,a)=>a.findIndex(x=>x.coach===r.coach&&x.team===r.team)===i);
}
function managerHonorPanel(g){
 const matches=witnessedManagers(g);
 return matches.length?'<section class="panel" aria-label="Hall of Fame managers"><h2>★ Hall of Fame managers</h2>'+matches.map(r=>{const h=managerHall[r.coach];return '<p><a href="'+managerProfile(r.coach)+'"><strong>'+esc(r.coach)+'</strong></a> · '+esc(r.team)+' · Class of '+esc(h.year)+(h.status==="elected"?' · Elected':'')+'</p>'}).join("")+'</section>':"";
}
function managerHallSection(){
 const cards=Object.entries(managerHall).map(([name,h])=>({name,h,seen:games.flatMap(g=>witnessedManagers(g).filter(r=>r.coach===name).map(r=>({g,r})))})).filter(x=>x.seen.length).sort((a,b)=>b.seen.length-a.seen.length||a.name.localeCompare(b.name));
 return '<section id="managerHallOfFame"><h2>Hall of Fame managers</h2><p>Managerial appearances only; separate from the player totals above. Elected members awaiting induction are identified.</p><div class="mlb-hof-grid">'+cards.map(({name,h,seen})=>{
 const wins=seen.filter(({g,r})=>g.away===r.team?Number(g.away_score)>Number(g.home_score):Number(g.home_score)>Number(g.away_score)).length;
 const losses=seen.filter(({g,r})=>g.away===r.team?Number(g.away_score)<Number(g.home_score):Number(g.home_score)<Number(g.away_score)).length;
 return '<article class="mlb-hof-card"><div class="mlb-hof-head">'+(managerPortraits[name]?'<div class="mlb-hof-portrait"><img loading="lazy" alt="" src="'+esc(managerPortraits[name])+'"></div>':'')+'<div class="mlb-hof-title"><span class="mlb-hof-badge">★ HALL OF FAME · MANAGER</span><h2><a href="'+managerProfile(name)+'">'+esc(name)+'</a></h2><div class="mlb-hof-meta">Class of '+esc(h.year)+(h.status==="elected"?' · Elected':'')+' · '+esc([...new Set(seen.map(x=>x.r.team))].join(" / "))+'</div></div></div><div class="mlb-hof-figures">'+[['Games witnessed',seen.length],['Wins',wins],['Losses',losses]].map(([label,value])=>'<div class="mlb-hof-figure"><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>').join("")+'</div><div class="mlb-hof-games"><strong>Games you witnessed</strong>'+seen.map(({g})=>'<a href="'+gameUrl(g)+'">'+date(g.date)+' · '+esc(g.away)+' at '+esc(g.home)+'</a>').join("")+'</div><div class="mlb-hof-links"><a href="'+managerProfile(name)+'">Manager profile ↗</a><a href="'+esc(h.url)+'" target="_blank" rel="noopener">Election / induction source ↗</a></div></article>';
 }).join("")+'</div></section>';
}

let portraitFallbacks={};
if(["player","games","hof","players","records"].includes(page)){
 try{const r=await fetch("./data/player_portrait_fallbacks.json",{cache:"no-store"});if(r.ok)portraitFallbacks=await r.json()}catch(e){console.warn("Portrait fallback registry unavailable",e)}
}
function photoCredit(record){
 if(["historical","official"].includes(record?.provider)&&/^https:\/\/[^\s"'<>]+$/.test(record.source||""))return '<small class="archive-photo-credit"><a href="'+esc(record.source)+'" target="_blank" rel="noopener noreferrer">Photo source ↗</a></small>';
 if(!record||record.provider!=="commons"||!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(record.source||"")||!/^https:\/\/(creativecommons\.org|commons\.wikimedia\.org)\//.test(record.license_url||""))return "";
 return '<small class="archive-photo-credit">Photo: <a href="'+esc(record.source)+'" target="_blank" rel="noopener noreferrer">'+esc(record.author)+'</a> · <a href="'+esc(record.license_url)+'" target="_blank" rel="noopener noreferrer">'+esc(record.license)+'</a></small>';
}
function mlbPortrait(id){
 const url=portraitFallbacks[String(id)]?.url;
 return typeof url==="string"&&(/^https:\/\/a\.espncdn\.com\/i\/headshots\/mlb\/players\/full\/\d+\.png$/.test(url)||/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(url)|| (["historical","official"].includes(portraitFallbacks[String(id)]?.provider)&&/^https:\/\/(?:[a-z0-9.-]+\.)?(?:mlb\.com|mlbstatic\.com|espncdn\.com|baseball-reference\.com|sports-reference\.com|sr-logos\.com|sidearmsports\.com|sidearmdev\.com|sidearmnextgen\.com|gohofstra\.com|riceowls\.com|rolltide\.com|cloudfront\.net|amazonaws\.com)\/[^\s"'<>]+$/i.test(url)))
 ? url : "https://img.mlbstatic.com/mlb-photos/image/upload/w_213,q_85/v1/people/"+encodeURIComponent(id)+"/headshot/67/current";
}

function decisionPortrait(name,href,urls){
 const initials=String(name||"").trim().split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0]).join("").toUpperCase();
 const candidates=[...new Set(urls.filter(Boolean))];
 const photo='<span class="decision-portrait"><span aria-hidden="true">'+esc(initials)+'</span>'+(candidates.length?'<img alt="" loading="lazy" decoding="async" src="'+esc(candidates[0])+'" data-remaining="'+esc(JSON.stringify(candidates.slice(1)))+'" onload="this.classList.add(\'is-loaded\')" onerror="this.classList.remove(\'is-loaded\');const rest=JSON.parse(this.dataset.remaining);if(rest.length){this.dataset.remaining=JSON.stringify(rest.slice(1));this.src=rest[0]}else this.remove()">':'')+'</span>';
 return '<a class="decision-portrait-link" aria-label="View '+esc(name)+' player profile" href="'+esc(href)+'">'+photo+'</a>';
}

let gamePhotos={};
if(page==="games"){
 try{const response=await fetch("./data/game_photos.json",{cache:"no-store"});if(response.ok)gamePhotos=await response.json();}
 catch(error){console.warn("MLB game photos unavailable",error);}
}
function gamePhotoPanel(g){
 const entry=gamePhotos[String(g.attendance_id)],paths=(Array.isArray(entry)?entry:[entry]).filter(path=>typeof path==="string"&&/^\.\/assets\/game-photos\/[a-zA-Z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(path));
 return paths.map(path=>'<div class="mlb-game-photo"><img src="'+esc(path)+'" alt="'+esc(g.away+' @ '+g.home+' · '+g.date+' game photo')+'" loading="lazy" decoding="async" onerror="this.parentElement.remove()"></div>').join("");
}
const collegeCrossover=new Map(),milbCrossover=new Map(),verifiedCollegeMiLB=new Set();
const wbcById=new Map(),bananaBallById=new Map();
if(page==="player"){
 try{
  const response=await fetch("../college-baseball/data/banana_ball_verified_tags.json",{cache:"no-store"});
  if(response.ok){
   const registry=await response.json();
   for(const person of registry.players||[])if(person.level==="MLB"&&person.verified===true&&person.owner_approved===true)
    bananaBallById.set(String(person.player_id),person);
  }
 }catch(error){console.warn("Verified Banana Ball tags unavailable",error)}
}
if(page==="player"){
 try{
  const response=await fetch("./data/wbc_roster_matches.json",{cache:"no-store"});
  if(response.ok){
   const registry=await response.json();
   for(const record of registry.players||[])if(record.player_id!=null&&Array.isArray(record.teams))wbcById.set(String(record.player_id),record.teams);
  }
 }catch(error){console.warn("World Baseball Classic roster matches unavailable",error)}
 for(const path of ["./data/wbc_historical_matches.json","./data/wbc_2006_roster_matches.json","./data/wbc_2009_roster_matches.json","./data/wbc_2013_roster_matches.json","./data/wbc_2017_roster_matches.json"]){
 try{
  const response=await fetch(path,{cache:"no-store"});
  if(response.ok){
   const registry=await response.json();
   for(const record of registry.players||[]){
    if(record.player_id==null||!Array.isArray(record.teams))continue;
    const id=String(record.player_id),current=wbcById.get(id)||[];
    for(const team of record.teams)if(!current.some(t=>t.year===team.year&&t.country===team.country))current.push(team);
    current.sort((a,b)=>a.year-b.year);
    wbcById.set(id,current);
   }
  }
 }catch(error){console.warn("Historical World Baseball Classic roster matches unavailable",path,error)}
 }
 try{
  const response=await fetch("../milb/data/player_links.json",{cache:"no-store"});
  if(response.ok){
   const links=await response.json();
   if(Array.isArray(links))for(const link of links){
    if(link.verified===true&&link.mlb_seen===true&&link.mlb_id!=null&&link.milb_id!=null)
     milbCrossover.set(String(link.mlb_id),String(link.milb_id));
   }
  }
 }catch(error){console.warn("MiLB attendance crossover unavailable",error)}
 try{
  const response=await fetch("../college-baseball/data/mlb_crosswalk.json",{cache:"no-store"});
  if(response.ok){
   const links=await response.json();
   if(Array.isArray(links))for(const link of links){
    if(link.verified===true&&Number.isInteger(link.mlb_player_id)&&link.college_player_id)
     collegeCrossover.set(String(link.mlb_player_id),link.college_player_id);
   }
  }
 }catch(error){console.warn("College-to-MLB attendance links unavailable",error)}
 try{
  const response=await fetch("../milb/data/college_links.json",{cache:"no-store"});
  if(response.ok){
   const links=await response.json();
   if(Array.isArray(links))for(const link of links){
    if(link.verified===true&&link.college_player_id&&link.milb_id!=null)
     verifiedCollegeMiLB.add(String(link.college_player_id)+"|"+String(link.milb_id));
   }
  }
 }catch(error){console.warn("Verified college-to-MiLB identity links unavailable",error)}
}
let careerHonors=null;
if(page==="hof"||page==="player"){
 try{const r=await fetch("./data/career_awards.json",{cache:"no-store"});
  if(!r.ok)throw Error("Career awards HTTP "+r.status);
  careerHonors=await r.json();
 }catch(error){console.warn("Career honors unavailable",error);}
}
const awardsById=careerHonors?.players||{};
if(page==="player"){
 try{
  const response=await fetch("./data/world_series_championships.json",{cache:"no-store"});
  if(!response.ok)throw Error("World Series titles HTTP "+response.status);
  const titles=await response.json();
  const witnessedIds=new Set(players.map(p=>String(p.player_id)));
  for(const [playerId,record] of Object.entries(titles.players||{})){
   if(!witnessedIds.has(playerId))continue;
   awardsById[playerId]??={name:record.name};
   awardsById[playerId].world_series=record.championships;
  }
 }catch(error){console.warn("World Series titles unavailable",error)}
 try{
  const response=await fetch("./data/extra_career_awards.json",{cache:"no-store"});
  if(!response.ok)throw Error("Additional career honors HTTP "+response.status);
  const extra=await response.json();
  const keys=["rookie_of_year","all_mlb","world_series_mvp","lcs_mvp","hank_aaron","platinum_glove","retired_number"];
  for(const [playerId,record] of Object.entries(extra.players||{})){
   awardsById[playerId]??={name:record.name};
   for(const key of keys)if(Array.isArray(record[key]))awardsById[playerId][key]=record[key];
  }
 }catch(error){console.warn("Additional career honors unavailable",error)}
 // Supplement the StatsAPI snapshot with officially announced 2026 All-MLB awards.
 // Match MLB person IDs against the witnessed player registry; never grant a
 // profile tag to an athlete absent from the user's attended MLB box scores.
 try{
  const response=await fetch("./data/all_mlb_2026.json",{cache:"no-store"});
  if(!response.ok)throw Error("2026 All-MLB recipients HTTP "+response.status);
  const official=await response.json();
  const witnessed=new Set(players.map(p=>String(p.player_id)));
  for(const recipient of official.players||[]){
   const id=String(recipient.player_id);
   if(!witnessed.has(id)||!["First Team","Second Team"].includes(recipient.level))continue;
   awardsById[id]??={name:recipient.name};
   const honors=awardsById[id].all_mlb||[];
   if(!honors.some(h=>Number(h.year)===2026&&h.level===recipient.level)){
    honors.push({year:2026,level:recipient.level,team:recipient.team});
    honors.sort((a,b)=>Number(a.year)-Number(b.year)||String(a.level).localeCompare(String(b.level)));
    awardsById[id].all_mlb=honors;
   }
  }
 }catch(error){console.warn("Official 2026 All-MLB selections unavailable",error)}
}
// Load the MLB official career All-Star selections without altering any existing award data.
if(page==="player"&&!(careerHonors?._meta?.all_star_definition)){
 const selectedPlayerId=new URLSearchParams(location.search).get("id");
 if(selectedPlayerId&&/^\d+$/.test(selectedPlayerId)){
  fetch("https://statsapi.mlb.com/api/v1/people/"+encodeURIComponent(selectedPlayerId)+"/awards",{cache:"force-cache"})
   .then(r=>{if(!r.ok)throw Error("All-Star award records HTTP "+r.status);return r.json()})
   .then(data=>{
    const entries=(data.awards||[]).filter(a=>a.id==="ALAS"||a.id==="NLAS");
    const years=[...new Set(entries.map(a=>Number(a.season||String(a.date||"").slice(0,4))).filter(y=>y>=1900&&y<=2026))].sort((a,b)=>a-b);
    if(!years.length)return;
    awardsById[selectedPlayerId]??={name:players.find(p=>String(p.player_id)===selectedPlayerId)?.name};
    awardsById[selectedPlayerId].all_star=years.map(year=>({year}));
    if(document.body.dataset.page==="player")profilePage();
   })
   .catch(err=>console.warn("Live MLB All-Star selections unavailable:",err));
 }
}


const verified=games.filter(g=>g.game_pk!=null);
const sorted=games.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.attendance_id-a.attendance_id);
const counts=(items)=>{let m=new Map();for(let s of items)m.set(s,(m.get(s)||0)+1);return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
const short=(s)=>esc(s||"—");
const linkPlayer=(p)=>'<a href="'+playerUrl(p)+'">'+esc(p.name)+'</a>';
const batting=(r)=>A.addStats(r,"batting"),pitching=(r)=>A.addStats(r,"pitching");
const playerRows=p=>[...p.batting,...p.pitching];
const officialDecisionsByPlayer=new Map();
for(const result of Object.values(decisions||{})){
 if(result?.status!=="verified")continue;
 for(const [field,target] of [["winner","wins"],["loser","losses"],["save","saves"]]){
  const id=result[field]?.id;if(id==null)continue;
  const key=String(id),record=officialDecisionsByPlayer.get(key)||{wins:0,losses:0,saves:0};
  record[target]++;officialDecisionsByPlayer.set(key,record);
 }
}
const pitcherDecisions=id=>officialDecisionsByPlayer.get(String(id))||{wins:0,losses:0,saves:0};
const verifiedPitcherTotals=p=>({...pitching(p.pitching),...pitcherDecisions(p.player_id)});
const bStats=players.map(p=>({p,stats:batting(p.batting)})).filter(x=>x.stats.games);
const pStats=players.map(p=>({p,stats:verifiedPitcherTotals(p)})).filter(x=>x.stats.games);
const sig=[
 ["Hits in a game","batting","hits","H"],
 ["Home runs in a game","batting","homeRuns","HR"],
 ["Strikeouts in a game","pitching","strikeOuts","SO"]
];
function perCategory(type,key){
 return rows.filter(r=>r[type]&&A.oneStat(r,type,key)>0).map(r=>({...r,value:A.oneStat(r,type,key)})).sort((a,b)=>b.value-a.value||a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
}
function signature(){
 const cards=sig.map(([title,type,k,unit])=>{
  const list=perCategory(type,k),r=list[0],g=r?games.find(x=>x.game_pk===r.game_pk):null;
  if(!r)return record(title,"—","Waiting for official player game box scores");
  return '<article class="mlb-record"><small>'+title+'</small><div class="mlb-feature"><div class="mlb-avatar">'+esc(r.name.split(" ").map(x=>x[0]).slice(0,2).join(""))+'</div><div><strong>'+r.value+' '+unit+'</strong><div class="person"><a href="'+playerUrl(r)+'">'+esc(r.name)+'</a></div><p>'+date(r.date)+' · '+esc(r.team)+'</p></div></div>'+(g?'<a href="'+gameUrl(g)+'">View performance ↗</a>':'')+'</article>';
 });
 return cards.join("");
}
function cardStats(){
 const countPlayers=new Set(rows.map(r=>r.player_id)).size;
 return tiles([["Games attended",games.length],["Officially matched",verified.length],["Players imported",countPlayers],["Seasons represented",new Set(games.map(g=>g.date.slice(0,4))).size]]);
}
function searchWidget(id,historyOnly=false){
 const years=[...new Set(games.map(g=>g.date.slice(0,4)))].sort().reverse();
 const teams=[...new Set(games.flatMap(g=>[g.home,g.away]))].sort();
 return '<div class="mlb-filters"><label for="search">Find a game<input id="search" type="search" placeholder="Team, venue or year"></label>'
 +'<label for="yearFilter">Season<select id="yearFilter"><option value="">All seasons</option>'+years.map(y=>'<option>'+y+'</option>').join("")+'</select></label>'
 +'<label for="teamFilter">Team<select id="teamFilter"><option value="">All teams</option>'+teams.map(t=>'<option value="'+esc(t)+'">'+esc(t)+'</option>').join("")+'</select></label>'
 +'<label for="sort">Order<select id="sort"><option value="desc">Newest first</option><option value="asc">Oldest first</option></select></label></div>'
 +'<p id="showing" class="mlb-note"></p><div id="'+id+'"></div>';
}
function renderHistory(id){
 const draw=()=>{
 const text=el("search").value.trim().toLowerCase(),year=el("yearFilter").value,team=el("teamFilter").value,order=el("sort").value;
 const subset=games.filter(g=>(!year||g.date.startsWith(year))&&(!team||g.away===team||g.home===team)&&[g.date,g.away,g.home,g.ballpark].join(" ").toLowerCase().includes(text)).sort((a,b)=>order==="desc"?b.date.localeCompare(a.date)||b.attendance_id-a.attendance_id:a.date.localeCompare(b.date)||a.attendance_id-b.attendance_id);
 el("showing").textContent="Showing "+subset.length+" of "+games.length+" attended games.";
 el(id).innerHTML=table(["Date","Matchup","Ballpark","Final","Status","Game"],subset.map(mlbRow),"No attended games match these filters.");
 };
 for(const k of ["search","yearFilter","teamFilter","sort"])el(k).addEventListener("input",draw);draw();
}
function overview(){
 app.innerHTML='<div class="eyebrow">Major League Baseball · Personal attendance</div><h1>Your MLB history.</h1>'
 +'<p class="lead">A personal archive of every MLB game you witnessed, from 2003 through 2026. Explore box scores, player game logs, personal leaderboards and record-setting performances from those games.</p>'
 +cardStats()
 +'<div class="section-heading"><h2>Recently attended</h2><a class="action-link secondary" href="./game.html">All game box scores ↗</a></div><div class="game-grid">'+sorted.slice(0,3).map(A.gameCard).join("")+'</div>'
 +'<div class="section-heading"><h2>Signature Performances</h2><a class="action-link secondary" href="./records.html">View Records ↗</a></div>'
 +'<p class="mlb-note">Your strongest verified single-game performances—one game per record, not whole-season statistics.</p><div class="mlb-feature-grid">'+signature()+'</div>'
 +'<div class="mlb-charts"><section class="panel"><h2>Most Watched Teams</h2>'+bar(counts(games.flatMap(g=>[g.away,g.home])).slice(0,9))+'</section>'
 +'<section class="panel"><h2>Attendance by Year</h2>'+bar([...counts(games.map(g=>g.date.slice(0,4)))].sort((a,b)=>a[0].localeCompare(b[0])))+'</section></div>'
 +'<section class="panel"><h2>Ballpark history</h2>'+bar(counts(games.map(g=>g.ballpark)).slice(0,10))+'</section>'
 +'<section class="panel" id="gameHistorySection"><h2>My Game History</h2><p class="mlb-note">All '+games.length+' entries from your original attendance tracker. Official game IDs and box-score coverage are identified individually.</p>'+searchWidget("history")+'</section>';
 renderHistory("history");
}
function gamePage(){
 const id=new URLSearchParams(location.search).get("id");let selected=games.find(g=>String(g.attendance_id)===String(id))||sorted[0];
 app.innerHTML='<div class="eyebrow">MLB · Games & box scores</div><h1>Game details.</h1>'
 +'<p class="lead">Official MLB game results, inning scoring, batting, pitching, fielding, and scoring-play history where recorded.</p>'
 +'<div class="toolbar"><label class="filter-label" for="gameSelect">Attended game</label><select id="gameSelect">'+sorted.map(g=>'<option value="'+g.attendance_id+'">'+date(g.date)+' · '+esc(g.away)+' @ '+esc(g.home)+(g.game_pk!=null?" · "+g.away_score+"–"+g.home_score:" · Pending")+'</option>').join("")+'</select></div>'
 +'<section id="scoreboard"></section><div id="gameStats"></div><div id="gameExtras"></div>';
 const select=el("gameSelect");
 function render(g){
 selected=g;select.value=g.attendance_id;
 const confirmed=g.game_pk!=null;
 const gameStats=rows.filter(x=>x.game_pk===g.game_pk && g.game_pk!=null);
 let actual=confirmed&&A.yes(g.away_score)&&A.yes(g.home_score);
 const board=window.CAGameScore.render({date:g.date,venue:g.ballpark,away:g.away,home:g.home,awayLogo:window.CAGameLogos?.resolve('mlb',g.away,g.date,null,g.game_pk),homeLogo:window.CAGameLogos?.resolve('mlb',g.home,g.date,null,g.game_pk),awayScore:actual?g.away_score:null,homeScore:actual?g.home_score:null,metaHtml:(g.venue_official&&g.venue_official!==g.ballpark?'Official venue: '+esc(g.venue_official)+' · ':'')+(g.game_pk?'MLB game #'+esc(g.game_pk):'Awaiting official game match')+(g.source_url&&/^https?:\/\//i.test(g.source_url)?' · <a href="'+esc(g.source_url)+'" target="_blank" rel="noopener">View MLB source ↗</a>':'')});
 let innings="";
 if(g.innings?.length){
 const list=g.innings,th=list.map(i=>'<th>'+esc(i.inning)+'</th>').join("");
 const teamTotal=(side,category,field)=>{const club=gameStats.filter(r=>r.side===side),members=category==="batting"?club.filter(r=>r.batting_slot!=null||A.num(r.batting?.plateAppearances)>0):club;if(!members.length||members.some(r=>r[category]?.[field]==null))return "—";return members.reduce((sum,r)=>sum+Number(r[category][field]),0);};
 const line=(team,label,total)=>'<tr><td>'+esc(label)+'</td>'+list.map(i=>'<td>'+esc(i[team]==null?(team==="home"&&i===list.at(-1)&&g.home_score>g.away_score?"X":"—"):i[team])+'</td>').join("")+'<td><strong>'+esc(total)+'</strong></td><td>'+esc(teamTotal(team,"batting","hits"))+'</td><td>'+esc(teamTotal(team,"fielding","errors"))+'</td></tr>';
 innings='<section class="panel"><h2>Line score by inning</h2><div class="table-wrap"><table class="mlb-innings"><thead><tr><th>Club</th>'+th+'<th>R</th><th>H</th><th>E</th></tr></thead><tbody>'+line("away",g.away,g.away_score)+line("home",g.home,g.home_score)+'</tbody></table></div></section>';
 }
 const officialDecision=decisions?.[String(g.game_pk)]||null;
 const decisionVerified=officialDecision?.status==="verified";
 const decisionPerson=(person,role)=>{
  if(!decisionVerified)return '<span class="mlb-decision-unavailable">Not verified</span>';
  if(!person)return '<span class="mlb-decision-unavailable">'+(role==="Save"?"No save":"Unavailable")+'</span>';
  const name=person.name||"Player #"+person.id,href="./player.html?id="+encodeURIComponent(person.id);
   return '<div class="decision-person">'+decisionPortrait(name,href,[mlbPortrait(person.id)])+'<div class="decision-person-info"><a class="mlb-decision-name" href="'+esc(href)+'">'+esc(name)+'</a>'+photoCredit(portraitFallbacks[String(person.id)])+'</div></div>';
 };
 const decisionsPanel='<section class="panel mlb-decisions-panel" id="pitchingDecisions">'
  +'<div class="mlb-pregame-eyebrow">OFFICIAL MLB GAME DECISIONS</div><h2>Win, Loss & Save</h2>'
  +'<div class="mlb-decision-grid">'
  +[["WIN","Winner","winner"],["LOSS","Loser","loser"],["SAVE","Save","save"]].map(([short,label,key])=>
    '<div class="mlb-decision-card" data-decision="'+key+'"><span class="mlb-decision-type">'+short+'</span>'
    +'<div class="mlb-decision-role">'+label+'</div>'
    +decisionPerson(officialDecision?.[key],label)+'</div>').join("")
  +'</div><p class="mlb-note">Pitching decisions are the official win, loss and save credits, not selections from the impact ranking.</p></section>';
 const writtenRecap=recaps?.[String(g.attendance_id)];
 const recapPanel=Array.isArray(writtenRecap)&&writtenRecap.length?(()=>{
  const playerIds=new Set(gameStats.map(row=>String(row.player_id)));
  const linked=text=>String(text).split(/(\[\[[^\]]+\]\])/g).map(part=>{
   const match=part.match(/^\[\[(\d+)\|([^\]]+)\]\]$/);
   return match&&playerIds.has(match[1])?'<a href="'+playerUrl({player_id:match[1]})+'">'+esc(match[2])+'</a>':esc(part);
  }).join("");
  return '<section class="panel mlb-game-recap" id="gameRecap"><div class="mlb-recap-kicker">Every game has a story</div><h2>Game recap</h2>'
   +writtenRecap.map(paragraph=>'<p>'+linked(paragraph)+'</p>').join("")+'</section>';
 })():"";
 const impacts=gameStats.filter(r=>r.pitching?.gamesPitched!==0||r.batting_slot!=null||A.num(r.batting?.plateAppearances)>0).map(A.playerImpact).filter(Boolean).sort((a,b)=>b.score-a.score||b.pitchingScore-a.pitchingScore||A.num(b.row.batting?.totalBases)-A.num(a.row.batting?.totalBases)||String(a.row.player_id).localeCompare(String(b.row.player_id)));
 const standout=impacts[0]||null;
 const impactPanel=impacts.length?'<div class="mlb-impact-ranking"><h3>Top five impact performances</h3>'+table(["Rank","Player","Stat line","Impact"],impacts.slice(0,5).map((x,i)=>'<tr><td>'+(i+1)+'</td><td><a href="'+playerUrl(x.row)+'">'+esc(x.row.name)+'</a><small>'+esc(x.row.team)+'</small></td><td>'+esc(x.line)+'</td><td><strong>'+x.score.toFixed(1)+'</strong></td></tr>'))+'</div>':"";
 const gameFlow=(()=>{if(!confirmed||!g.innings?.length)return "";let away=0,home=0,lastLeader=0,changes=0,awayDeficit=0,homeDeficit=0;for(let i=0;i<g.innings.length;i++){const inning=g.innings[i];if(inning.inning!==i+1)return "";for(const side of ["away","home"]){const value=inning[side];if(value==null&&side==="home"&&i===g.innings.length-1&&home>away)continue;if(!Number.isInteger(value)||value<0)return "";if(side==="away")away+=value;else home+=value;const lead=Math.sign(away-home);if(lead&&lastLeader&&lead!==lastLeader)changes++;if(lead)lastLeader=lead;awayDeficit=Math.max(awayDeficit,home-away);homeDeficit=Math.max(homeDeficit,away-home);}}if(away!==g.away_score||home!==g.home_score)return "";const winner=away>home?"away":home>away?"home":null;if(!winner)return "";return '<section class="panel"><h2>Game flow</h2>'+tiles([["Lead changes",changes],["Largest winning-team deficit",(winner==="away"?awayDeficit:homeDeficit)+" R"],["Innings",g.innings.length]])+'<p class="mlb-note">Calculated from verified half-inning totals. Lead changes exclude the first lead and ties; a tie does not reset the previous leader.</p></section>';})();
 const playerCard=standout?(()=>{
  const r=standout.row,photoId=encodeURIComponent(r.player_id);
  const fallback=esc(String(r.name||"").split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase());
  const image='<img alt="" src="'+esc(mlbPortrait(r.player_id))+'"'
    +' onerror="this.style.display=\'none\';this.parentElement.textContent=\''+fallback+'\'">';
  return '<div class="mlb-potg-body"><div class="mlb-potg-portrait">'+image+'</div><div class="mlb-potg-info">'
    +'<div class="mlb-potg-category">'+esc(standout.role)+' · '+esc(r.team)+'</div>'
    +'<h3><a href="'+playerUrl(r)+'">'+esc(r.name)+'</a></h3>'+photoCredit(portraitFallbacks[String(r.player_id)])
    +'<div class="mlb-potg-statline">'+esc(standout.line)+'</div>'
    +'<div class="mlb-potg-impact"><strong>'+standout.score.toFixed(1)+'</strong><span>Impact Score</span></div>'
    +'<a href="'+playerUrl(r)+'" class="mlb-potg-profile">View player profile ↗</a></div></div>';
 })():'<div class="empty">No verified player statistics are available for this game.</div>';
 const potgPanel='<section class="panel mlb-potg-panel" id="playerOfGame">'
  +'<div class="mlb-pregame-eyebrow">SIGNATURE PERFORMANCE</div><h2>Player of the Game</h2>'
  +playerCard+impactPanel
  +'<p class="mlb-note">Custom, unofficial one-player impact rating. Hitting rewards total bases, runs, RBI, walks and steals; pitching rewards innings and strikeouts while penalizing runs, hits and walks. Both are compared on one scale, regardless of winning team.</p></section>';
 el("scoreboard").innerHTML=board+'<div id="phase3Meta"></div>'+gamePhotoPanel(g)+innings+decisionsPanel+potgPanel+managerHonorPanel(g);
 el("gameExtras").innerHTML=gameFlow+'<div id="phase3Advanced"></div><div id="sc-game-panel"></div>'+window.CABaseballHomeRuns.render(gameStats,{hr:r=>r.batting?.homeRuns,name:r=>r.name,href:playerUrl,portraits:r=>[mlbPortrait(r.player_id)],credit:r=>photoCredit(portraitFallbacks[String(r.player_id)])})+recapPanel;
 window.MLBStatcast?.renderGame(g,el("sc-game-panel"),{portrait:mlbPortrait,credit:id=>photoCredit(portraitFallbacks[String(id)]),team:id=>gameStats.find(r=>String(r.player_id)===String(id))?.team});
 const order=[["batting","Batting"],["pitching","Pitching"],["fielding","Fielding"]];
 el("gameStats").innerHTML='<div class="mlb-nav-tabs" role="tablist">'+order.map(([c,title],i)=>'<button type="button" role="tab" aria-selected="'+(i===0)+'" data-cat="'+c+'">'+title+'</button>').join("")+'</div><section class="panel"><h2 id="statTitle">Batting box score</h2><div id="box"></div></section><section class="panel"><h2>Scoring plays</h2><div id="scoring"></div></section>'
 +'<p class="mlb-note">Official data: '+(confirmed?'<a target="_blank" rel="noopener" href="'+esc(g.source_url||"https://www.mlb.com/gameday/"+g.game_pk)+'">MLB game record ↗</a>':'Unmatched attendance entry. No player statistics are invented.')+'</p>';
 const panels=el("gameStats"),box=el("box");
 function show(category){
 panels.querySelectorAll("[data-cat]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.cat===category)));
 el("statTitle").textContent=category.charAt(0).toUpperCase()+category.slice(1)+" box score";
 const fields=category==="batting"?["atBats","runs","hits","doubles","triples","homeRuns","rbi","baseOnBalls","strikeOuts"]:category==="pitching"?["inningsPitched","hits","runs","earnedRuns","baseOnBalls","strikeOuts","homeRuns","battersFaced","numberOfPitches","strikes","gameScore"]:["putOuts","assists","errors"];
 const data=gameStats.filter(r=>category==="batting"?(r.batting_slot!=null||(r.batting&&A.num(r.batting.plateAppearances)+A.num(r.batting.atBats)>0)):category==="pitching"?r.pitching?.gamesPitched>0:(r[category]&&Object.keys(r[category]).length));
 const sortTeam=(a,b)=>{
  if(category==="pitching"){
   return (a.pitching_appearance_index??999)-(b.pitching_appearance_index??999)||a.name.localeCompare(b.name);
  }
  return (a.batting_slot??999)-(b.batting_slot??999)
    ||(a.batting_sub_index??999)-(b.batting_sub_index??999)
    ||(a.batter_appearance_index??999)-(b.batter_appearance_index??999)
    ||a.name.localeCompare(b.name);
 };
 const sideTable=(side,teamName)=>{
  const members=data.filter(r=>r.side===side||(!r.side&&r.team===teamName)).slice().sort(sortTeam);
  const numbered=category==="batting"||category==="pitching";
  const rowsByTeam=members.map(r=>{
   const isSub=category==="batting"&&r.batting_sub_index!=null&&r.batting_sub_index>0;
   const spot=category==="batting"?(r.batting_slot??"—"):null;
   // Official lineup slots run 1–9. Pitchers use the MLB gamebook's
   // appearance array: starting pitcher #1, relievers #2, #3, etc.
   const orderNumber=category==="batting"?(spot==="—"?"—":isSub?"↳":String(spot))
     :category==="pitching"?(r.pitching_appearance_index==null?"—":String(members.indexOf(r)+1)):null;
   const subtitle=esc(r.position||"")+(isSub?" · entered batting slot "+spot:"")+(category==="pitching"?(r.pitching.gamesStarted===1?" · Starter":" · Relief"):"");
   return '<tr class="mlb-lineup-row'+(isSub?' mlb-substitute':'')+'" data-player-id="'+esc(r.player_id)+'"'
    +(category==="batting"?' data-slot="'+esc(spot)+'" data-sub="'+(r.batting_sub_index??0)+'"':'')
    +(category==="pitching"?' data-pitcher-index="'+(r.pitching_appearance_index??"")+'"':'')+'>'
    +(numbered?'<td class="mlb-order" data-order="'+esc(orderNumber)+'">'+esc(orderNumber)+'</td>':"")
    +'<td><a href="'+playerUrl(r)+'">'+esc(r.name)+'</a><small>'+subtitle+'</small></td>'
    +fields.map(k=>'<td>'+esc(A.disp(k==="gameScore"?A.gameScore?.(r):r[category]?.[k],k))+'</td>').join("")+'</tr>';
  });
  const note=category==="batting"?"Official batting order · ↳ denotes a replacement in that lineup spot"
    :category==="pitching"?"Official appearance order · #1 starting pitcher, followed by relief pitchers":"Fielders grouped by lineup spot where applicable";
  return '<section class="mlb-team-box" data-side="'+side+'" data-category="'+category+'"><div class="mlb-team-heading"><h3>'+esc(teamName)+'</h3><span>'+esc(side==="away"?"AWAY":"HOME")+'</span></div>'
    +'<p class="mlb-team-caption">'+note+'</p>'
    +table([...(numbered?["Order"]:[]),"Player",...fields.map(k=>({gameScore:"GSc",strikes:"Strikes",putOuts:"PO",assists:"A",errors:"E"}[k]||A.abbr[k]||k))],rowsByTeam,
       "No verified "+category+" entries for "+teamName+".")+'</section>';
 };
 box.innerHTML=sideTable("away",g.away)+sideTable("home",g.home);
 }
 panels.querySelectorAll("[data-cat]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.cat)));show("batting");
 const scoring=scores[String(g.game_pk)]||[];
 el("scoring").innerHTML=scoring.length?'<div class="scoring-list">'+scoring.map(p=>'<div class="play" data-at-bat="'+esc(p.at_bat_index)+'"><div class="play-time">'+esc(p.half==="top"?"Top":"Bot")+' '+esc(p.inning)+'</div><div><div class="play-label">'+esc(p.event||"Scoring play")+'</div><div class="play-description">'+esc(p.description)+'</div></div></div>').join("")+'</div>':'<div class="empty">Full scoring-play chronology is not available for this game yet. See the inning line score and official box score.</div>';
 window.MLBGameDetails?.render(g,gameStats,{meta:el("phase3Meta"),advanced:el("phase3Advanced"),scoring:el("scoring")});
 document.dispatchEvent(new CustomEvent("ca:baseball-game",{detail:{g:{id:g.attendance_id,away:g.away,home:g.home},rows:gameStats.map(r=>({...r,pitching:r.pitching?.gamesPitched>0?r.pitching:null,fielding:r.fielding&&Object.keys(r.fielding).length?r.fielding:null})),decision:decisionVerified?officialDecision:null}}));
 document.title=esc(g.away)+" at "+esc(g.home)+" · "+g.date+" | MLB Archive";
 }
 select.addEventListener("change",()=>{const g=games.find(x=>String(x.attendance_id)===select.value);if(g){history.replaceState(null,"",gameUrl(g));render(g)}});
 render(selected);
}
const bKeys=[["Games","games"],["Plate appearances","plateAppearances"],["At-bats","atBats"],["Hits","hits"],["Home runs","homeRuns"],["RBI","rbi"],["Runs","runs"],["Doubles","doubles"],["Triples","triples"],["Walks","baseOnBalls"],["Strikeouts","strikeOuts"],["Stolen bases","stolenBases"],["Average","average"],["OBP","onBasePercentage"],["SLG","sluggingPercentage"],["OPS","ops"],["Total bases","totalBasesComputed"],["Extra-base hits","extraBaseHits"],["ISO","iso"],["BABIP","babip"],["BB%","bbPct"],["K%","kPct"],["BB/K","bbK"],["SB%","sbPct"],["Caught stealing","caughtStealing"],["Intentional walks","intentionalWalks"],["HBP","hitByPitch"],["Sacrifice flies","sacFlies"],["Sacrifice bunts","sacBunts"],["Grounded into double plays","groundIntoDoublePlay"],["wOBA","woba"],["wRC","wrc"],["wRAA","wraa"],["Run creation index (no park adjustment)","wrcIndex"]];
const pKeys=[["Games","games"],["Outs recorded","outs"],["Strikeouts","strikeOuts"],["Innings pitched","inningsPitched"],["ERA","era"],["WHIP","whip"],["K/9","k9"],["Earned runs","earnedRuns"],["Walks","baseOnBalls"],["Hits allowed","hits"],["Wins","wins"],["Saves","saves"],["Starts","gamesStarted"],["Batters faced","battersFaced"],["Losses","losses"],["Holds","holds"],["Blown saves","blownSaves"],["Save opportunities","saveOpportunities"],["Home runs allowed","homeRuns"],["Runs allowed","runs"],["HBP","hitBatsmen"],["Pitches","numberOfPitches"],["Strikes","strikes"],["Strike%","strikePct"],["K%","kPct"],["BB%","bbPct"],["K-BB%","kBbPct"],["K/BB","kBb"],["BB/9","bb9"],["HR/9","hr9"],["Season-weighted FIP","fip"],["Quality starts","qualityStarts"],["Average starter Game Score","averageGameScore"],["Best starter Game Score","bestGameScore"]];

function listPortrait(p){const id=p.player_id,initials=String(p.name||"").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join("").toUpperCase();return '<span class="mlb-list-portrait" aria-hidden="true"><span class="mlb-list-initials">'+esc(initials)+'</span>'+(id!=null?'<img alt="" loading="lazy" decoding="async" src="'+esc(mlbPortrait(id))+'" data-fallback="'+esc("https://img.mlbstatic.com/mlb-photos/image/upload/w_213,q_85/v1/people/"+encodeURIComponent(id)+"/headshot/67/current")+'" onload="if(this.naturalWidth>1&&this.naturalHeight>1)this.classList.add(\'is-loaded\');else this.onerror()" onerror="const next=this.dataset.fallback;delete this.dataset.fallback;if(next&&this.src!==next){this.src=next}else this.remove()">':'')+'</span>';}
function listPlayer(p){return '<a class="mlb-player-link" href="'+playerUrl(p)+'">'+listPortrait(p)+'<span>'+esc(p.name)+'</span></a>';}
function cover(title,kicker,description,features,links){return '<section class="mlb-cover"><div><div class="eyebrow">'+esc(kicker)+'</div><h1>'+esc(title)+'</h1><p class="lead">'+esc(description)+'</p><div class="mlb-cover-actions">'+links.map(([url,label])=>'<a href="'+esc(url)+'">'+esc(label)+'</a>').join("")+'</div></div><div class="mlb-spotlights">'+features.map(f=>'<a class="mlb-feature" href="'+esc(f.href)+'">'+(f.person?listPortrait(f.person):"")+'<div class="mlb-feature-copy"><small>'+esc(f.label)+'</small><strong>'+esc(f.name)+'</strong></div><span class="mlb-feature-value">'+esc(f.value)+'</span></a>').join("")+'</div></section>';}
function totalFeatures(){return [["Most hits","hits",bStats],["Most home runs","homeRuns",bStats],["Most pitcher strikeouts","strikeOuts",pStats]].map(([label,key,source])=>{const x=source.slice().filter(x=>x.stats[key]!=null).sort((a,b)=>b.stats[key]-a.stats[key]||a.p.name.localeCompare(b.p.name))[0];return x?{label,name:x.p.name,value:fmt(x.stats[key]),href:playerUrl(x.p)}:null}).filter(Boolean);}

const fKeys=[["Defensive games","games"],["Putouts","putOuts"],["Assists","assists"],["Errors","errors"],["Total chances","chances"],["Fielding percentage (25+ TC)","fieldingPct"],["Catcher games","catcherGames"],["Catcher caught stealing","catcherCaughtStealing"],["Catcher steals allowed","catcherStolenBases"],["Catcher steal attempts","catcherAttempts"],["Catcher CS% (5+ attempts)","catcherCsPct"],["Catcher passed balls","passedBall"],["Catcher pickoffs","catcherPickoffs"]];
function fieldingLeaderTable(source,key,scope,search){
 const catching=key.startsWith("catcher")||key==="passedBall";
 const rank=source.filter(x=>Number.isFinite(x.stats[key])&&(key==="fieldingPct"?x.stats.chances>=25:key==="catcherCsPct"?x.stats.catcherAttempts>=5:x.stats[key]>0))
 .sort((a,b)=>b.stats[key]-a.stats[key]||a.p.name.localeCompare(b.p.name));
 const label=fKeys.find(x=>x[1]===key)?.[0]||key,context=[["Defensive G","games"],...(catching?[["Catcher G","catcherGames"],["SB attempts","catcherAttempts"]]:[["TC","chances"],["FLD%","fieldingPct"]])].filter(([,k])=>k!==key);
 let place=0,previous=null;
 return table(["Rank","Player","Club(s)",...context.map(([l])=>l),label],rank.map((x,i)=>{if(i===0||x.stats[key]!==previous)place=i+1;previous=x.stats[key];return {x,rank:place}}).filter(({x})=>!search||x.p.name.toLowerCase().includes(search)).slice(0,scope).map(({x,rank})=>'<tr><td>'+rank+'</td><td>'+listPlayer(x.p)+'</td><td>'+esc(x.p.teams.join(", "))+'</td>'+context.map(([,k])=>'<td>'+esc(A.disp(x.stats[k],k))+'</td>').join("")+'<td><strong>'+esc(A.disp(x.stats[key],key))+'</strong></td></tr>'),"No verified fielding statistics currently qualify.");
}
function leaderTable(type,key,scope,search){
 const source=(type==="batting"?bStats:pStats).filter(x=>!search||x.p.name.toLowerCase().includes(search));
 const battingRates=["average","onBasePercentage","sluggingPercentage","ops","iso","babip","bbPct","kPct","bbK","sbPct","woba","wrcIndex"];
 const pitchingRates=["era","whip","k9","bb9","hr9","fipEstimate","kPct","bbPct","kBbPct","kBb","strikePct","fip","averageGameScore"];
 const isRate=(type==="batting"?battingRates:pitchingRates).includes(key);
 const active=source.filter(x=>x.stats[key]!=null&&(!isRate||((type==="batting"?x.stats.plateAppearances>=75:x.stats.outs>=45)&&(key!=="sbPct"||x.stats.stolenBases+x.stats.caughtStealing>=5)))&&(isRate||["inningsPitched","wrc","wraa","bestGameScore"].includes(key)||x.stats[key]>0));
 const asc=type==="batting"?key==="kPct":["era","whip","bb9","hr9","fipEstimate","fip","bbPct"].includes(key);
 const value=x=>key==="inningsPitched"?x.stats.outs:Number(x.stats[key]);
 const rank=active.slice().sort((a,b)=>(asc?value(a)-value(b):value(b)-value(a))||a.p.name.localeCompare(b.p.name));
 return table(["Rank","Player","Club(s)","Games",type==="batting"?"H":"SO",type==="batting"?"HR":"IP",key],rank.slice(0,scope).map((x,i)=>'<tr><td>'+(i+1)+'</td><td>'+listPlayer(x.p)+'</td><td>'+esc(x.p.teams.join(", "))+'</td><td>'+x.stats.games+'</td><td>'+x.stats[type==="batting"?"hits":"strikeOuts"]+'</td><td>'+esc(A.disp(x.stats[type==="batting"?"homeRuns":"inningsPitched"],""))+'</td><td><strong>'+esc(A.disp(x.stats[key],key))+'</strong></td></tr>'),"No verified player statistics currently qualify.");
}
function statsPage(){
 const fStats=players.filter(p=>p.fielding.length).map(p=>({p,stats:A.fieldingTotals(p.fielding)})).filter(x=>x.stats.games);
 const groups={batting:{label:"Batting",keys:bKeys,initial:"hits"},pitching:{label:"Pitching",keys:pKeys,initial:"strikeOuts"},fielding:{label:"Fielding",keys:fKeys,initial:"chances"}};
 app.innerHTML=cover("Players & leaderboards.","MLB · Witnessed statistics","Find major-league players you have watched, with statistics aggregated only from games you personally attended.",totalFeatures(),[["#category","Explore leaderboards ↘"],["./records.html","Record book ↗"]])
 +tiles([["Unique MLB players",players.length],["Matched games",verified.length],["Batter records",bStats.length],["Pitcher records",pStats.length],["Fielding records",fStats.length]])
 +'<div class="mlb-filters"><label for="category">Statistical group<select id="category"><option value="batting">Batting</option><option value="pitching">Pitching</option><option value="fielding">Fielding</option></select></label><label for="stat">Leaderboard statistic<select id="stat"></select></label><label for="query">Find a player<input type="search" id="query" placeholder="Search a player name"></label><label for="limit">Show<select id="limit"><option>25</option><option>50</option><option>100</option><option>1000</option></select></label><button type="button" id="leaderReset" class="mlb-reset">Reset filters</button></div>'
 +'<section class="panel"><h2 id="boardHeading"></h2><p class="mlb-note" id="leaderNote">Counting statistics include only attended games. Rate leaderboards require 75 PA or 15 IP; SB% also requires five attempts. FIP uses season-specific constants; wOBA uses seasonal event weights. Run creation index is MLB-relative, not park-adjusted wRC+. The 2026 inputs are provisional. Zero rates qualify when defined; undefined rates are omitted.</p><div id="board"></div></section>';
 const cat=el("category"),stat=el("stat");
 const standardNote=el("leaderNote").textContent;
 const change=()=>{const group=groups[cat.value];stat.innerHTML=group.keys.map(([label,k])=>'<option value="'+k+'">'+esc(label)+'</option>').join("");stat.value=group.initial;draw()};
 const draw=()=>{const k=stat.value,group=groups[cat.value],label=group.keys.find(x=>x[1]===k)?.[0],limit=Number(el("limit").value),search=el("query").value.trim().toLowerCase();el("boardHeading").textContent=label+" · "+group.label;el("leaderNote").textContent=cat.value==="fielding"?"Verified defensive appearances in attended games only, including pitchers. Fielding percentage requires 25 total chances; catcher caught-stealing percentage requires five recorded attempts. Catcher stats apply only to recorded catcher appearances. Errors, steals allowed and passed balls rank by most, not defensive quality. Undefined rates are omitted; defined zero rates qualify. Tied players share ranks; search retains overall ranks.":standardNote;el("board").innerHTML=cat.value==="fielding"?fieldingLeaderTable(fStats,k,limit,search):leaderTable(cat.value,k,limit,search)};
 cat.addEventListener("change",change);["stat","query","limit"].forEach(x=>el(x).addEventListener("input",draw));el("leaderReset").addEventListener("click",()=>{cat.value="batting";el("query").value="";el("limit").value="25";change()});change();
}
// Country of birth is sourced from the MLB player record, not WBC eligibility.
// Keep the flag separate from the actual name text for accessibility and search.
const birthCountries=new Map(),countryRequests=new Set();
const birthCountryFlags={USA:"US",DOM:"DO",VEN:"VE",CUB:"CU",PUR:"PR",CAN:"CA",MEX:"MX",JPN:"JP",KOR:"KR",COL:"CO",PAN:"PA",AUS:"AU",NCA:"NI",BRA:"BR",NED:"NL",DEU:"DE",GER:"DE",ITA:"IT",TPE:"TW",TWN:"TW",CHN:"CN",ARU:"AW",CUR:"CW",BAH:"BS",BHS:"BS",JAM:"JM",NZL:"NZ",GBR:"GB",UK:"GB",FRA:"FR",ESP:"ES",RSA:"ZA",ZAF:"ZA",HON:"HN",HND:"HN",CRC:"CR",GUA:"GT",GTM:"GT",SAL:"SV",SLV:"SV",PER:"PE",ARG:"AR",CHI:"CL",CHL:"CL",ISR:"IL",IND:"IN",PHI:"PH",PHL:"PH",BEL:"BE",AUT:"AT",SUI:"CH",CHE:"CH",SWE:"SE",FIN:"FI",CZE:"CZ",CZECH:"CZ",RUS:"RU",UKR:"UA",POL:"PL",LTU:"LT",HAI:"HT",HTI:"HT",VIR:"VI",GUM:"GU"};
// StatsAPI returns a mixture of abbreviations (USA, D.R.) and full country names.
const birthCountryNames={
 "UNITED STATES":"US","UNITED STATES OF AMERICA":"US","U.S.A.":"US","U.S.":"US",
 "DOMINICAN REPUBLIC":"DO","D.R.":"DO","D.R":"DO","DOMINICAN REP.":"DO",
 "VENEZUELA":"VE","CUBA":"CU","PUERTO RICO":"PR","CANADA":"CA","MEXICO":"MX",
 "JAPAN":"JP","SOUTH KOREA":"KR","REPUBLIC OF KOREA":"KR","KOREA":"KR",
 "COLOMBIA":"CO","PANAMA":"PA","AUSTRALIA":"AU","NICARAGUA":"NI",
 "BRAZIL":"BR","NETHERLANDS":"NL","HOLLAND":"NL","GERMANY":"DE",
 "ITALY":"IT","TAIWAN":"TW","CHINESE TAIPEI":"TW","CHINA":"CN",
 "ARUBA":"AW","CURACAO":"CW","CURAÇAO":"CW","BAHAMAS":"BS",
 "JAMAICA":"JM","NEW ZEALAND":"NZ","UNITED KINGDOM":"GB","ENGLAND":"GB",
 "FRANCE":"FR","SPAIN":"ES","SOUTH AFRICA":"ZA","HONDURAS":"HN",
 "COSTA RICA":"CR","GUATEMALA":"GT","EL SALVADOR":"SV","PERU":"PE",
 "ARGENTINA":"AR","CHILE":"CL","ISRAEL":"IL","INDIA":"IN",
 "PHILIPPINES":"PH","BELGIUM":"BE","AUSTRIA":"AT","SWITZERLAND":"CH",
 "SWEDEN":"SE","FINLAND":"FI","CZECH REPUBLIC":"CZ","CZECHIA":"CZ",
 "RUSSIA":"RU","UKRAINE":"UA","POLAND":"PL","LITHUANIA":"LT",
 "HAITI":"HT","U.S. VIRGIN ISLANDS":"VI","US VIRGIN ISLANDS":"VI","VIRGIN ISLANDS":"VI","GUAM":"GU"
};
function countryCode(country){
 const raw=String(country||"").trim(),key=raw.toUpperCase();
 return birthCountryFlags[key]||birthCountryNames[key]||(/^[A-Z]{2}$/i.test(raw)?key:null);
}
function countryFlagMarkup(country,kind="birth"){
 const raw=String(country||"").trim(),code=countryCode(raw);
 if(!code)return "";
 const flag=[...code].map(c=>String.fromCodePoint(127397+c.charCodeAt(0))).join("");
 const wbc=kind==="wbc",description=wbc?"World Baseball Classic: ":"Birth country: ";
 return '<span class="mlb-player-country-flag'+(wbc?' is-wbc':'')+'" role="img" aria-label="'+esc(description+raw)+'" title="'+esc(description+raw)+'">'+flag+'</span>';
}
function profileCountryFlags(id){
 const birth=birthCountries.get(id),birthCode=countryCode(birth),teams=wbcById.get(id)||[];
 const seen=new Set(birthCode?[birthCode]:[]);
 const extra=teams.filter(team=>{
  const code=countryCode(team.country);
  if(!code||seen.has(code))return false;
  seen.add(code);return true;
 });
 return countryFlagMarkup(birth)+extra.map(team=>countryFlagMarkup(team.country,"wbc")).join("");
}
function loadBirthCountry(id){
 if(birthCountries.has(id)||countryRequests.has(id))return;
 countryRequests.add(id);
 fetch("https://statsapi.mlb.com/api/v1/people/"+encodeURIComponent(id),{cache:"force-cache"})
  .then(r=>{if(!r.ok)throw Error("MLB player biography HTTP "+r.status);return r.json()})
  .then(data=>{
   const country=data.people?.[0]?.birthCountry||"";
   birthCountries.set(id,country);
   const target=document.querySelector("[data-mlb-country-for='"+id+"']");
   if(target)target.innerHTML=profileCountryFlags(id);
  })
  .catch(err=>console.warn("MLB birth country unavailable for player",id,err))
  .finally(()=>countryRequests.delete(id));
}

/* Like the 3+ MLB directory, group by distinct MLB franchise/team IDs; profile threshold is 2+. */
function profileMultipleTeams(p){
 const dates=new Map(games.filter(g=>g.game_pk!=null).map(g=>[String(g.game_pk),g.date]));
 const byTeam=new Map();
 for(const r of p.rows){
  if(r.team_id==null||r.game_pk==null)continue;
  const id=String(r.team_id),gameId=String(r.game_pk),when=dates.get(gameId)||r.date||"9999";
  let t=byTeam.get(id);
  if(!t){t={id,name:r.team||"Unknown team",first:when,games:new Set(),batting:new Map(),pitching:new Map()};byTeam.set(id,t)}
  if(when<t.first){t.first=when;t.name=r.team||t.name}
  t.games.add(gameId);
  const b=r.batting||{};
  if(p.batting.includes(r)&&!t.batting.has(gameId))t.batting.set(gameId,r);
  const a=r.pitching||{};
  if(p.pitching.includes(r)&&!t.pitching.has(gameId))t.pitching.set(gameId,r);
 }
 const teams=[...byTeam.values()].sort((a,b)=>a.first.localeCompare(b.first)||a.name.localeCompare(b.name));
 if(teams.length<2)return {teams,markup:""};
 for(const t of teams)t.name=window.CAHistoricalLogos.name("mlb",t.id,t.first,t.name);
 const logo=t=>window.CAHistoricalLogos.image("mlb",t.id,t.first,t.name);
 const cell=t=>'<span class="mlb-multi-team-cell">'+logo(t)+'<strong>'+esc(t.name)+'</strong></span>';
 const statTable=type=>{
  const pitch=type==="pitching",active=teams.filter(t=>t[type].size>0);
  if(!active.length)return "";
  const heads=pitch?["Team","Games","Innings","ERA","K"]:["Team","Games","AVG","HR","RBI"];
  const body=active.map(t=>{
   const s=A.addStats([...t[type].values()],type);
   const vals=pitch?[t.pitching.size,s.inningsPitched,A.disp(s.era,"era"),s.strikeOuts]
    :[t.batting.size,A.disp(s.average,"average"),s.homeRuns,s.rbi];
   return '<tr><td>'+cell(t)+'</td>'+vals.map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>';
  });
  return '<div class="mlb-multi-table"><h3>'+(pitch?"Pitching":"Hitting")+'</h3>'+table(heads,body)+'</div>';
 };
 const path=teams.map((t,i)=>(i?'<span class="mlb-multi-arrow" aria-label="then">→</span>':"")
   +'<div class="mlb-multi-team">'+logo(t)+'<div><strong>'+esc(t.name)+'</strong><small>First seen '+esc(t.first==="9999"?"unknown":t.first.slice(0,4))+'</small></div></div>').join("");
 const markup='<section class="panel mlb-multiple-profile" id="multiTeamsProfile" aria-label="MLB team journey">'
  +'<h2>Seen at Multiple Teams</h2>'
  +'<p class="mlb-note">Major-league teams you personally witnessed this player represent, in first-seen order. Statistics include <strong>only games you attended</strong>, not full career totals. <a href="./multiple-teams.html">Explore the 3+ teams directory →</a></p>'
  +'<div class="mlb-multi-path">'+path+'</div>'+statTable("batting")+statTable("pitching")+'</section>';
 return {teams,markup};
}

function witnessedPosition(p){
 const count=new Map();
 for(const r of p.rows){const pos=String(r.position||"").toUpperCase();if(!pos||["PH","PR","TWP"].includes(pos)||pos==="P"&&!p.pitching.includes(r))continue;count.set(pos,(count.get(pos)||0)+1);}
 return String(p.player_id)==="660271"?"SP / DH":[...count].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]?.[0]||"—";
}
function profileSplits(p,gamesById,group){
 const map=new Map();for(const type of ["batting","pitching","fielding"])for(const r of p[type]){
 const game=gamesById.get(String(r.game_pk));if(!game)continue;const key=group(r,game,type);if(key==null)continue;
 const x=map.get(key)||{label:key,batting:[],pitching:[],fielding:[]};x[type].push(r);map.set(key,x);}
 return [...map.values()].sort((a,b)=>a.label.localeCompare(b.label));
}
function profileHighs(p){
 const defs=[["Hits","batting","hits"],["Home runs","batting","homeRuns"],["RBI","batting","rbi"],["Total bases","batting","totalBases"],["Walks","batting","baseOnBalls"],["Stolen bases","batting","stolenBases"],["Strikeouts","pitching","strikeOuts"],["Innings pitched","pitching","outs"],["Pitches","pitching","numberOfPitches"],["Starter Game Score","pitching","gameScore"],["Fielding putouts","fielding","putOuts"],["Fielding assists","fielding","assists"],["Total chances","fielding","chances"],["Fielding errors","fielding","errors"],["Catcher caught stealing","fielding","catcherCaughtStealing"],["Catcher pickoffs","fielding","catcherPickoffs"]];
 return defs.map(([label,type,key])=>{const lines=p[type].map(r=>({r,value:type==="fielding"?A.fieldingValue(r,key):key==="gameScore"?A.gameScore(r):r[type]?.[key]})).filter(x=>x.value!=null&&Number.isFinite(Number(x.value))).sort((a,b)=>b.value-a.value||a.r.date.localeCompare(b.r.date)||a.r.attendance_id-b.r.attendance_id);
 if(!lines.length)return null;const best=lines[0];return {label,type,key,value:best.value,rows:lines.filter(x=>x.value===best.value).map(x=>x.r)};}).filter(Boolean);
}

function fieldingPanel(p){const f=A.fieldingTotals(p.fielding),keys=[["Defensive games","games"],["Putouts","putOuts"],["Assists","assists"],["Errors","errors"],["Total chances","chances"],["Fielding %","fieldingPct"]],catcher=[["Catcher games","catcherGames"],["Caught stealing","catcherCaughtStealing"],["Steals allowed","catcherStolenBases"],["Caught stealing %","catcherCsPct"],["Passed balls","passedBall"],["Catcher pickoffs","catcherPickoffs"]];const boxes=items=>'<div class="mlb-profile-total-grid">'+items.map(([label,k])=>'<div class="mlb-profile-total"><small>'+esc(label)+'</small><strong>'+esc(A.disp(f[k],k))+'</strong></div>').join("")+'</div>';return '<h2>Witnessed fielding</h2><p class="mlb-note">Defensive appearances only, including pitchers. Chances = putouts + assists + errors; fielding percentage uses those totals. No chances means no percentage. Catcher statistics are credited only to recorded catcher-position appearances. Defensive innings and position-specific splits are not available from these box scores.</p>'+ (f.games?boxes(keys):'<p>No verified defensive appearances.</p>')+(f.catcherGames?'<h3>Catching</h3>'+boxes(catcher):"")+'<h3>Game-by-game defense</h3>'+table(["Date","Team","Listed position","PO","A","E","TC","FLD%","CS (C)","SB allowed (C)","PB (C)","PK (C)"],p.fielding.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.attendance_id-b.attendance_id).map(r=>'<tr><td><a href="'+gameUrl(r)+'">'+esc(date(r.date))+'</a></td><td>'+esc(r.team)+'</td><td>'+esc(r.position||"—")+'</td>'+["putOuts","assists","errors","chances","fieldingPct","catcherCaughtStealing","catcherStolenBases","passedBall","catcherPickoffs"].map(k=>'<td>'+esc(A.disp(A.fieldingValue(r,k),k))+'</td>').join("")+'</tr>'),"No verified defensive game lines.")+'<p><a href="./records.html#fielding">Fielding records ↗</a></p>';}

function profilePage(){
 const id=new URLSearchParams(location.search).get("id");
 const p=players.find(x=>String(x.player_id)===String(id));
 if(!p){app.innerHTML='<div class="eyebrow">MLB · Player profile</div><h1>Player not found.</h1><p><a href="./stats.html">← Player leaderboards</a></p>';return}
 const wbcTeams=wbcById.get(String(p.player_id))||[];
 const multiTeam=profileMultipleTeams(p);
 const bs=batting(p.batting), ps=p.pitching.length?verifiedPitcherTotals(p):null;
 const officialPitcherRecord=pitcherDecisions(p.player_id);
 const hasOfficialTwoWayRole=p.rows.some(r=>String(r.position||"").toUpperCase()==="TWP");
 const battingPosition=p.rows.some(r=>["DH","1B","2B","3B","SS","LF","CF","RF","OF","C"].includes(String(r.position||"").toUpperCase()));
 const genuineTwoWay=hasOfficialTwoWayRole||String(p.player_id)==="660271";
 const twoWay=genuineTwoWay;
 const career={...(awardsById[String(p.player_id)]||{}),...(wbcTeams.length?{wbc:wbcTeams.map(t=>({...t,team:t.country}))}:{})},hof=career.hall_of_fame||null;
 const hasAllStarData=!!(careerHonors?._meta?.all_star_definition||Array.isArray(career?.all_star));
 const honors=[["world_series","World Series Champion","ws","🏆"],["world_series_mvp","World Series MVP","wsmvp","🏆"],
  ["lcs_mvp","LCS MVP","lcsmvp","★"],["mvp","MVP","mvp","🏆"],["cy_young","Cy Young","cy","◆"],
  ["rookie_of_year","Rookie of the Year","roy","★"],["all_mlb","All-MLB","allmlb","★"],
  ["hank_aaron","Hank Aaron Award","aaron","⚾"],["gold_glove","Gold Glove","gg","★"],
  ["platinum_glove","Platinum Glove","pg","◆"],["silver_slugger","Silver Slugger","ss","✦"],
  ...(hasAllStarData?[["all_star","All-Star","as","☆"]]:[]),["wbc","World Baseball Classic","wbc","🌐"],["retired_number","Retired Number","retired","★"]];
 const hasHonors=!!(hof||honors.some(([key])=>career?.[key]?.length));
 const played=games.filter(g=>p.games.has(g.game_pk)).sort((a,b)=>a.date.localeCompare(b.date));
 const startYear=played[0]?.date.slice(0,4)||"—",endYear=played[played.length-1]?.date.slice(0,4)||"—";
 const years=startYear===endYear?startYear:startYear+"–"+endYear;
 const pitcher=!!ps&&(genuineTwoWay||(!battingPosition&&p.pitching.length>0)||p.pitching.length>p.batting.length);
 const nameInitials=p.name.split(/\s+/).map(x=>x[0]).slice(0,2).join("").toUpperCase();
 const bananaPlayer=bananaBallById.get(String(p.player_id));
 const collegeId=collegeCrossover.get(String(p.player_id));
 const milbId=milbCrossover.get(String(p.player_id));
 const tripleLevel=Boolean(collegeId&&milbId&&verifiedCollegeMiLB.has(String(collegeId)+"|"+String(milbId)));
 const crossoverBadge=(collegeId||milbId)?'<div class="mlb-profile-achievements" aria-label="Attended baseball archive crossovers">'
  +(tripleLevel?'<a class="mlb-profile-badge mlb-triple-level" href="../college-baseball/player.html?id='+encodeURIComponent(collegeId)+'" title="You attended this player’s college, minor-league, and MLB games">★ SEEN IN COLLEGE + MiLB + MLB ↗</a>':"")
  +(collegeId?'<a class="mlb-profile-badge college-crossover" href="../college-baseball/player.html?id='+encodeURIComponent(collegeId)+'" title="You attended this player’s college and MLB games">★ SEEN IN COLLEGE + MLB ↗</a>':"")
  +(milbId?'<a class="mlb-profile-badge college-crossover" href="../milb/player.html?id='+encodeURIComponent(milbId)+'" title="You attended this player’s Minor League and Major League Baseball games">★ SEEN IN MiLB + MLB ↗</a>':"")
  +'</div>':"";
 const badges=crossoverBadge+(bananaPlayer?'<div class="mlb-profile-achievements" aria-label="Verified regular Banana Ball participation"><a class="mlb-profile-badge banana-ball-badge" href="'+esc(bananaPlayer.evidence_url)+'" target="_blank" rel="noopener noreferrer" title="Verified regular Banana Ball playing career">★ BANANA BALL PLAYER ↗</a></div>':"")+(hasHonors?'<div class="mlb-profile-achievements" aria-label="Career accomplishments">'
  +(hof?'<a class="mlb-profile-badge hof" href="./hall-of-fame.html" title="National Baseball Hall of Fame, inducted '+hof.year+'">★ HALL OF FAME ↗</a>':"")
  +honors.filter(([key])=>career?.[key]?.length).map(([key,title,theme,mark])=>
   '<a class="mlb-profile-badge '+theme+'" href="#careerHonors" data-honor-link="'+key+'" title="Click for career honor details">'+mark+' '+(key==="retired_number"&&career[key].length===1?"RETIRED #"+esc(career[key][0].number):key==="wbc"?"WORLD BASEBALL CLASSIC · "+career[key].length:esc(title.toUpperCase())+' · '+career[key].length)+'</a>').join("")
  +'</div>':"");
 // Keep the legacy award tabs for backwards compatibility; show newly added
 // categories only on profiles where the player has actually earned them.
 const legacyKeys=new Set(["world_series","mvp","cy_young","gold_glove","silver_slugger","all_star"]);
 const labels=[...(hof?[["hall_of_fame","Hall of Fame"]]:[]),...honors.filter(([key])=>legacyKeys.has(key)||career?.[key]?.length).map(([key,title])=>[key,title])];
 const chosen=labels.find(([key])=>key==="hall_of_fame"?!!hof:!!career?.[key]?.length)?.[0]||"mvp";
 const awardPanel=hasHonors?'<section class="mlb-profile-section mlb-honors-panel" id="careerHonors">'
  +'<h2>Career Awards & Honors</h2>'
  +'<p class="mlb-note">Verified career achievements, including awards earned in seasons outside the games you attended.</p>'
  +'<div class="mlb-profile-award-tabs" id="honorTabs" role="tablist" aria-label="Career awards">'
  +labels.map(([key,title])=>{
   const theme=honors.find(h=>h[0]===key)?.[2]||"hof";
   const n=key==="hall_of_fame"?null:career?.[key]?.length||0;
   return '<button type="button" class="mlb-award-tab '+theme+'" role="tab" data-honor="'+key+'" aria-controls="honor-'+key+'" aria-selected="'+(key===chosen)+'">'+(key==="hall_of_fame"?"★ ":"")+esc(title)+(n!==null?' ('+n+')':"")+'</button>';
  }).join("")+'</div>'
  +labels.map(([key,title])=>{
   const inducted=key==="hall_of_fame",entries=inducted?(hof?[{year:hof.year}]:[]):career?.[key]||[];
   return '<div class="mlb-honor-detail" role="tabpanel" id="honor-'+key+'"'+(key===chosen?"":" hidden")+'><strong>'+esc(title)+'</strong>'
    +(entries.length?(inducted?'<p>Inducted into the National Baseball Hall of Fame in '+hof.year+'. <a href="./hall-of-fame.html">See your Hall of Famers ↗</a></p>':
   '<p>'+(key==="wbc"?'Official WBC roster listing'+(entries.length===1?'':'s')+'. A roster selection does not by itself confirm a tournament game appearance. Historical matching continues for older non-USA rosters.':key==="world_series"?entries.length+' World Series '+(entries.length===1?'title':'titles')+' with a championship-winning MLB club.':key==="retired_number"?entries.length+' officially retired uniform '+(entries.length===1?'number':'numbers')+'.':entries.length+' verified career '+esc(title)+' '+(["all_star","all_mlb"].includes(key)?(entries.length===1?" selection":" selections"):(entries.length===1?" award":" awards"))+'.')+'</p>'):'<p>No verified career '+esc(title)+' '+(key==="world_series"?'titles.':key==="retired_number"?'honors.':'awards.')+'</p>')
    +(entries.length?'<div class="mlb-honor-tags">'+entries.map(a=>'<span class="mlb-honor-year">'+(a.league?esc(a.league)+" ":"")+esc(a.year)+(a.level?" · "+esc(a.level):"")+(a.team?" · "+esc(a.team):"")+(a.number?" · #"+esc(a.number):"")+(a.notes?" · "+esc(a.notes):"")+'</span>').join("")+'</div>':"")
    +(key==="wbc"?'<p class="mlb-note"><a href="https://www.baseball-reference.com/bullpen/2006_World_Baseball_Classic_(Rosters)" target="_blank" rel="noopener noreferrer">2006 rosters ↗</a> · <a href="https://www.baseball-reference.com/bullpen/2009_World_Baseball_Classic_(Rosters)" target="_blank" rel="noopener noreferrer">2009 rosters ↗</a> · <a href="https://www.baseball-reference.com/bullpen/2013_World_Baseball_Classic_(Rosters)" target="_blank" rel="noopener noreferrer">2013 rosters ↗</a> · <a href="https://www.baseball-reference.com/bullpen/2017_World_Baseball_Classic_(Rosters)" target="_blank" rel="noopener noreferrer">2017 rosters ↗</a> · <a href="https://www.usabaseball.com/team/professional/history" target="_blank" rel="noopener noreferrer">USA Baseball rosters ↗</a> · <a href="https://www.mlb.com/news/mlb-club-list-of-world-baseball-classic-players" target="_blank" rel="noopener noreferrer">2023 rosters ↗</a> · <a href="https://www.mlb.com/amp/news/mlb-players-on-2026-world-baseball-classic-rosters.html" target="_blank" rel="noopener noreferrer">2026 rosters ↗</a></p>':"")
    +'</div>';
  }).join("")
  +'<p class="mlb-note"><a href="https://statsapi.mlb.com/api/v1/awards" target="_blank" rel="noopener">Source: MLB official award and retired-number records ↗</a> · <a href="https://www.mlb.com/postseason/history/world-series" target="_blank" rel="noopener">World Series champions ↗</a> · World Series counts include players who appeared for the winning club during the regular season, even if absent from its World Series roster. All-Star totals represent selections, not appearances. All-MLB honors began in 2019.</p></section>':"";
 const best=p.rows.map(r=>A.playerImpact(r)).filter(Boolean).sort((a,b)=>b.score-a.score)[0];
 const overviewLine=best?('<div class="mlb-profile-signature"><small>BEST WITNESSED PERFORMANCE</small><strong>'+best.score.toFixed(1)+' Impact Score</strong><span>'+esc(best.line)+' · '+date(best.row.date)+'</span><a href="./game.html?id='+esc(best.row.attendance_id)+'">View game ↗</a></div>'):"";
 const bestBatting=p.batting.map(r=>A.playerImpact(r)).filter(r=>r&&Number.isFinite(r.battingScore)&&r.role!=="Pitching")
  .sort((a,b)=>b.battingScore-a.battingScore)[0];
 const statBoxes=items=>items.map(([label,value])=>'<div class="mlb-profile-stat"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join("");
 const statRow=(role,items)=>'<div class="mlb-profile-role-group" data-role="'+role+'">'
  +'<div class="mlb-profile-role-label">'+(role==="batting"?"BATTING":"PITCHING")+'</div>'
  +'<div class="mlb-profile-stat-grid">'+statBoxes(items)+'</div></div>';
 const totals=(items,extraClass="")=>'<div class="mlb-profile-total-grid'+(extraClass?" "+extraClass:"")+'">'+items.map(([label,value])=>'<div class="mlb-profile-total"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join("")+'</div>';
 // Use college baseball's existing 5/6/6 batting and 4/4/4 pitching row grouping.
 const overviewCards=(items,groupSizes)=>{
  let offset=0;
  return '<div class="mlb-college-overview-stats">'+groupSizes.map(n=>{
   const group=items.slice(offset,offset+n);offset+=n;
   return '<div class="mlb-profile-total-grid mlb-college-overview-row" style="--overview-columns:'+n+'">'+group.map(([label,value])=>
    '<div class="mlb-profile-total"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join("")+'</div>';
  }).join("")+'</div>';
 };
 // College-baseball parity: use the identical ordered 17-card batting overview.
 const battingStats=[
  ["G",p.batting.length],["PA",bs.plateAppearances],["AB",bs.atBats],["R",bs.runs],["H",bs.hits],
  ["2B",bs.doubles],["3B",bs.triples],["HR",bs.homeRuns],["RBI",bs.rbi],["BB",bs.baseOnBalls],["K",bs.strikeOuts],
  ["BA",A.disp(bs.average,"average")],["OBP",A.disp(bs.onBasePercentage,"onBasePercentage")],
  ["SLG",A.disp(bs.sluggingPercentage,"sluggingPercentage")],["OPS",A.disp(bs.ops,"ops")],
  ["BB%",bs.plateAppearances?((100*bs.baseOnBalls)/bs.plateAppearances).toFixed(1)+"%":"—"],
  ["K%",bs.plateAppearances?((100*bs.strikeOuts)/bs.plateAppearances).toFixed(1)+"%":"—"]
 ];
 // Games started comes from the official per-game box score when available;
 // older games can still identify the starter by first pitcher in team order.
 const pitcherGames=ps?[...new Set(p.pitching.map(r=>r.game_pk))].length:0;
 const starts=ps?p.pitching.reduce((sum,row)=>sum+(row.pitching?.gamesStarted!=null
  ?Number(row.pitching.gamesStarted)||0:row.pitching_appearance_index===0?1:0),0):0;
 // A missing hold / blown-save field is NOT proof of zero in older box scores.
 // Show a number only if every witnessed pitching line records that stat.
 const reliefCount=key=>ps&&p.pitching.length&&p.pitching.every(row=>row.pitching?.[key]!=null&&Number.isFinite(Number(row.pitching[key])))
  ?p.pitching.reduce((sum,row)=>sum+Number(row.pitching[key]),0):"—";
 // Keep MLB-only figures accessible without disturbing the college-style order.
 const battingMLBExtras=p.batting.length?[["Stolen Bases",bs.stolenBases],["Caught Stealing",bs.caughtStealing]]:[];
 const pitchingMLBExtras=ps?[
  ["Wins",officialPitcherRecord.wins],["Losses",officialPitcherRecord.losses],
  ["Saves",officialPitcherRecord.saves],["Holds",reliefCount("holds")],["Blown Saves",reliefCount("blownSaves")]
 ]:[];
 const rateItems=[["Batting Average",A.disp(bs.average,"average")],["On-Base Percentage",A.disp(bs.onBasePercentage,"onBasePercentage")],
  ["Slugging Percentage",A.disp(bs.sluggingPercentage,"sluggingPercentage")],["OPS",A.disp(bs.ops,"ops")],
  ["wOBA",A.disp(bs.woba,"woba")],["wRC",A.disp(bs.wrc,"wrc")],["wRAA",A.disp(bs.wraa,"wraa")],["Run creation index (unadjusted for park)",A.disp(bs.wrcIndex,"wrcIndex")],["Extra-Base Hits",bs.doubles+bs.triples+bs.homeRuns],["Isolated Power",bs.average!=null&&bs.sluggingPercentage!=null?(bs.sluggingPercentage-bs.average).toFixed(3).replace(/^0/,""):"—"],
  ["Walk Rate",bs.plateAppearances?((100*bs.baseOnBalls)/bs.plateAppearances).toFixed(1)+"%":"—"],
  ["Strikeout Rate",bs.plateAppearances?((100*bs.strikeOuts)/bs.plateAppearances).toFixed(1)+"%":"—"]];
 // Estimate FIP from only the pitching lines in personally attended games.
 // Standard FIP uses a league/season-specific constant; 3.20 is a stated
 // approximation. Missing HBP (or other components) must never imply zero.
 const estimatedFip=ps?.fip??null;
 // Pitcher strikeout and walk rates use batters faced (BF), not innings.
 // Missing BF/BB/K in any attended-game line means we cannot quote an exact rate.
 const completeBatterFaced=!!ps&&p.pitching.length>0&&p.pitching.every(row=>
  ["battersFaced","strikeOuts","baseOnBalls"].every(key=>
   row.pitching?.[key]!=null&&Number.isFinite(Number(row.pitching[key]))));
 const totalBattersFaced=completeBatterFaced?p.pitching.reduce((sum,row)=>sum+Number(row.pitching.battersFaced),0):0;
 const kRate=totalBattersFaced>0?(100*ps.strikeOuts/totalBattersFaced).toFixed(1)+"%":"—";
 const bbRate=totalBattersFaced>0?(100*ps.baseOnBalls/totalBattersFaced).toFixed(1)+"%":"—";
 // College-baseball parity: ordered G / GS / IP / BF / H / ER / BB / K / ERA / WHIP / BB% / K%.
 // An incomplete official BF line stays unknown rather than being treated as zero.
 const pitcherStats=ps?[
  ["G",pitcherGames],["GS",starts],["IP",ps.inningsPitched],["BF",completeBatterFaced?totalBattersFaced:"—"],
  ["H",ps.hits],["ER",ps.earnedRuns],["BB",ps.baseOnBalls],["K",ps.strikeOuts],
  ["ERA",A.disp(ps.era,"era")],["WHIP",A.disp(ps.whip,"whip")],["BB%",bbRate],["K%",kRate]
 ]:[];
 const pitchingRates=ps?[
  ["ERA",A.disp(ps.era,"era")],["FIP",estimatedFip==null?"—":estimatedFip.toFixed(2)],
  ["WHIP",A.disp(ps.whip,"whip")],["K/BB",ps.baseOnBalls?(ps.strikeOuts/ps.baseOnBalls).toFixed(2):"—"],
  ["K%",kRate],["BB%",bbRate]
 ]:[];
 // Seven-card headline matches the College Baseball player profile.
 // Only the MLB attendance data and baseball-specific values are displayed.
 const battingCards=[
  ["Games",p.game_count],["PA",bs.plateAppearances],["Hits",bs.hits],
  ["HR",bs.homeRuns],["RBI",bs.rbi],
  ["AVG",A.disp(bs.average,"average")],["OPS",A.disp(bs.ops,"ops")]
 ];
 const pitchingCards=[
  ["Games",pitcherGames],["GS",starts],["IP",ps?.inningsPitched??"—"],
  ["K",ps?.strikeOuts??"—"],["ERA",ps?A.disp(ps.era,"era"):"—"],
  ["WHIP",ps?A.disp(ps.whip,"whip"):"—"],
  ["W–L",officialPitcherRecord.wins+"–"+officialPitcherRecord.losses]
 ];
 const summaryTiles=twoWay?'<div class="mlb-profile-two-way" data-two-way="true">'
  +statRow("batting",battingCards)+statRow("pitching",pitchingCards)
  +'</div>':statBoxes(pitcher?pitchingCards:battingCards);
 const thresholds=[
  ["3+ hit games",r=>Number(r.batting?.hits||0)>=3],
  ["Multi-HR games",r=>Number(r.batting?.homeRuns||0)>=2],
  ["3+ RBI games",r=>Number(r.batting?.rbi||0)>=3],
  ["2+ stolen-base games",r=>Number(r.batting?.stolenBases||0)>=2],
  ["10+ strikeout outings",r=>Number(r.pitching?.strikeOuts||0)>=10],
  ["7+ inning outings",r=>Number(r.pitching?.outs||0)>=21],
  ["Scoreless 5+ IP",r=>Number(r.pitching?.outs||0)>=15&&Number(r.pitching?.earnedRuns||0)===0]
 ];
 const milestones=thresholds.map(([title,pred])=>[title,p.rows.filter(pred).length]);
 app.innerHTML='<p class="mlb-player-back"><a href="./stats.html">← Player leaderboards</a></p>'
  +'<div class="mlb-profile-masthead"><section class="mlb-profile-hero mlb-profile-head">'
  +'<div class="mlb-profile-photo"><img alt="" src="'+esc(mlbPortrait(p.player_id))+'"'
  +' onerror="this.style.display=\'none\';this.parentNode.textContent=\''+esc(nameInitials)+'\'"></div>'
  +'<div class="mlb-profile-identity"><div class="mlb-profile-team-name">'+esc(p.teams.join(" / "))+'</div>'
  +'<div class="mlb-player-name-row"><h1>'+esc(p.name)+'</h1><span class="mlb-player-country-slot" data-mlb-country-for="'+esc(p.player_id)+'">'+profileCountryFlags(String(p.player_id))+'</span></div><p class="mlb-note" id="mlbCareerPosition">'+esc(witnessedPosition(p))+' · witnessed-position fallback</p>'+badges+photoCredit(portraitFallbacks[String(p.player_id)])
  +'<p class="mlb-profile-seen">'+p.game_count+' attended '+(p.game_count===1?"game":"games")+' · '+esc(years)+'</p></div></section>'
  +'<div class="mlb-profile-summary"><div class="mlb-profile-summary-heading"><span>WITNESSED STATISTICS</span><small>Attended games only</small></div><div class="mlb-profile-headline-stats'+(twoWay?" is-two-way":pitcher?" is-pitcher":"")+'">'+summaryTiles+'</div></div></div>'
  +'<div class="mlb-profile-tabs" id="profileTabs" role="tablist" aria-label="Player profile sections">'
  +[["overview","Overview"],["advanced","Advanced"],...(p.fielding.length?[["fielding","Fielding"]]:[]),["splits","Splits"],["games","Game Log"],["highs","Personal Highs"],["statcast","Statcast"],["milestones","Milestones"],...(hasHonors?[["awards","Awards"]]:[])].map(([key,title],i)=>
   '<button type="button" class="mlb-profile-tab" role="tab" data-profile-tab="'+key+'" aria-controls="profile-'+key+'" aria-selected="'+(i===0)+'">'+title+'</button>').join("")+'</div>'
  +'<section class="panel mlb-profile-panel" id="profile-overview" role="tabpanel">'
  +'<h2>Player overview</h2>'+overviewLine
  +(pitcher&&ps?'<h3>Pitching statistics from games you attended</h3>'+overviewCards(pitcherStats,[4,4,4]):"")
  +(p.batting.length?'<h3>Batting statistics from games you attended</h3>'+overviewCards(battingStats,[5,6,6]):"")
  +(!pitcher&&ps?'<h3>Pitching statistics from games you attended</h3>'+overviewCards(pitcherStats,[4,4,4]):"")
  +(ps?'<p class="mlb-note">Stats and rates use only games you attended; BF and pitching rates show — when official batters-faced data is incomplete.</p>':"")
  +(p.fielding.length?'<h3>Fielding statistics from games you attended</h3>'+totals([["Defensive G",A.fieldingTotals(p.fielding).games],["PO",A.disp(A.fieldingTotals(p.fielding).putOuts,"putOuts")],["A",A.disp(A.fieldingTotals(p.fielding).assists,"assists")],["E",A.disp(A.fieldingTotals(p.fielding).errors,"errors")],["TC",A.disp(A.fieldingTotals(p.fielding).chances,"chances")],["FLD%",A.disp(A.fieldingTotals(p.fielding).fieldingPct,"fieldingPct")]]):"")
  +multiTeam.markup+'<div class="mlb-profile-bio"><h2>Player biography</h2><div id="mlbBioDetails" aria-live="polite"><p class="mlb-note">Loading official MLB biography…</p></div></div></section>'
  +(p.fielding.length?'<section class="panel mlb-profile-panel" id="profile-fielding" role="tabpanel" hidden>'+fieldingPanel(p)+'</section>':"")
  +'<section class="panel mlb-profile-panel" id="profile-splits" role="tabpanel" hidden><h2>Witnessed splits</h2><p class="mlb-note">Only attended games; no minimum sample requirement.</p><label>Group by <select id="mlbSplitSelect"></select></label><div id="mlbSplitResults"></div></section>'
  +'<section class="panel mlb-profile-panel" id="profile-highs" role="tabpanel" hidden><h2>Personal highs witnessed</h2><div id="mlbProfileHighs"></div></section>'
  +'<section class="panel mlb-profile-panel" id="profile-statcast" role="tabpanel" hidden><div id="sc-profile-panel"></div></section>'
  +(hasHonors?'<section class="panel mlb-profile-panel" id="profile-awards" role="tabpanel" hidden>'+awardPanel+'</section>':"")
  +'<section class="panel mlb-profile-panel" id="profile-advanced" role="tabpanel" hidden>'
  +'<h2>Advanced statistics</h2><p class="mlb-note">Rate statistics combine only your witnessed games. Calculated from official batting and pitching lines—not complete MLB career totals.</p>'
  +(p.batting.length?'<h3>Batting efficiency</h3>'+totals(rateItems):"")
  +(ps?'<h3>Pitching efficiency</h3>'+totals(pitchingRates,"mlb-profile-pitching-advanced-grid")
   +'<p class="mlb-note">FIP uses attended-game pitching totals and season-specific constants, weighted by recorded outs. The 2026 coefficient is provisional. A dash means required pitching data is unavailable; small game samples can be volatile.</p>':"")
  +(battingMLBExtras.length?'<h3>Additional MLB batting totals</h3>'+totals(battingMLBExtras):"")
  +(pitchingMLBExtras.length?'<h3>Additional MLB pitching totals</h3>'+totals(pitchingMLBExtras)
   +'<p class="mlb-note">Wins, losses and saves come from verified official decisions. Holds and blown saves display — if any witnessed pitching line lacks the required figure.</p>':"")+'</section>'
  +'<section class="panel mlb-profile-panel" id="profile-games" role="tabpanel" hidden>'
  +'<h2>Every game you witnessed</h2>'
  +(multiTeam.teams.length>=2?'<label class="mlb-profile-team-filter">Team <select id="mlbTeamFilter" aria-label="Filter MLB game log by witnessed team"><option value="all">All teams</option>'+multiTeam.teams.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.name)+'</option>').join("")+'</select></label>':"")
  +'<div class="mlb-profile-log-tabs" role="tablist" aria-label="Game log stat group">'
  +'<button type="button" role="tab" data-side="batting" aria-selected="'+(!pitcher)+'">Batting</button>'
  +'<button type="button" role="tab" data-side="pitching" aria-selected="'+pitcher+'">Pitching</button>'+(p.fielding.length?'<button type="button" role="tab" data-side="fielding" aria-selected="false">Fielding</button>':"")+'</div><div id="logs"></div></section>'
  +'<section class="panel mlb-profile-panel" id="profile-milestones" role="tabpanel" hidden>'
  +'<h2>Milestones you witnessed</h2><div id="mlbVerifiedMilestones"></div><h3>Single-game achievements</h3><div class="mlb-profile-total-grid">'+milestones.map(([title,value])=>
   '<div class="mlb-profile-total"><small>'+esc(title)+'</small><strong>'+value+'</strong></div>').join("")+'</div>'
  +'<p class="mlb-note">These are single-game statistical milestones from your attendance archive, not full-career accomplishments. <a href="./records.html">Explore all MLB records ↗</a></p></section>';
 function showMain(key){
  app.querySelectorAll("#profileTabs [data-profile-tab]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.profileTab===key)));
  app.querySelectorAll(".mlb-profile-panel").forEach(section=>section.hidden=section.id!=="profile-"+key);
 }
 app.querySelectorAll("#profileTabs [data-profile-tab]").forEach(b=>b.addEventListener("click",()=>showMain(b.dataset.profileTab)));
 function logs(type){
  app.querySelectorAll("[data-side]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.side===type)));
  const teamId=el("mlbTeamFilter")?.value||"all";
  const entries=p[type].filter(r=>teamId==="all"||String(r.team_id)===teamId).slice().sort((a,b)=>a.date.localeCompare(b.date)||Number(a.attendance_id||0)-Number(b.attendance_id||0));
  const keys=type==="fielding"?["putOuts","assists","errors","chances","fieldingPct","catcherCaughtStealing","catcherStolenBases","passedBall","catcherPickoffs"]:type==="batting"?["atBats","runs","hits","homeRuns","rbi","baseOnBalls","strikeOuts"]:["inningsPitched","hits","earnedRuns","baseOnBalls","strikeOuts"];
  el("logs").innerHTML=table(["Date","Team","Match",...keys.map(k=>A.abbr[k]||k)],
   entries.map(r=>{const game=games.find(g=>g.game_pk===r.game_pk);
    return '<tr><td><a href="'+gameUrl(game||{attendance_id:r.attendance_id})+'">'+date(r.date)+'</a></td><td>'+esc(r.team)+'</td><td>'+esc(game?game.away+" @ "+game.home:"—")+'</td>'
     +keys.map(k=>'<td>'+esc(A.disp(type==="fielding"?A.fieldingValue(r,k):r[type]?.[k],k))+'</td>').join("")+'</tr>'}),
   "No verified "+type+" game lines.");
 }
 app.querySelectorAll("[data-side]").forEach(b=>b.addEventListener("click",()=>logs(b.dataset.side)));
 el("mlbTeamFilter")?.addEventListener("change",()=>logs(app.querySelector('[data-side][aria-selected="true"]')?.dataset.side||"batting"));
 logs(pitcher?"pitching":"batting");
 if(hasHonors){
  const showHonor=key=>{
   app.querySelectorAll("#honorTabs [data-honor]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.honor===key)));
   app.querySelectorAll(".mlb-honor-detail").forEach(panel=>panel.hidden=panel.id!=="honor-"+key);
  };
  app.querySelectorAll("#honorTabs [data-honor]").forEach(b=>b.addEventListener("click",()=>showHonor(b.dataset.honor)));
  app.querySelectorAll("[data-honor-link]").forEach(a=>a.addEventListener("click",()=>{showMain("awards");showHonor(a.dataset.honorLink)}));
 }
 if(location.hash==="#careerHonors"&&hasHonors)showMain("awards");
 
 window.MLBStatcast?.renderPlayer(p,el("sc-profile-panel"));
 document.title=p.name+" | MLB Courtside Archive";
 const gamesById=new Map(games.map(g=>[String(g.game_pk),g]));
 const defs=[["Season",(r,g)=>r.date.slice(0,4)],["Team",(r,g)=>r.team],["Home / Away",(r,g)=>r.side==="home"?"Home":"Away"],["Opponent",(r,g)=>r.side==="home"?g.away:g.home],["Ballpark",(r,g)=>g.ballpark],...(p.pitching.length?[["Starting / Relief",(r,g,t)=>t==="pitching"?(r.pitching.gamesStarted===1?"Starter":"Reliever"):null]]:[])];
 const selector=el("mlbSplitSelect");selector.innerHTML=defs.map(([label],i)=>'<option value="'+i+'">'+esc(label)+'</option>').join("");
 function drawSplits(){
 const groups=profileSplits(p,gamesById,defs[Number(selector.value)][1]);
 el("mlbSplitResults").innerHTML=["batting","pitching","fielding"].map(type=>{
 const active=groups.filter(x=>x[type].length);if(!active.length)return "";
 const keys=type==="fielding"?["games","putOuts","assists","errors","chances","fieldingPct","catcherGames","catcherCaughtStealing","catcherStolenBases","catcherCsPct","passedBall","catcherPickoffs"]:type==="batting"?["games","plateAppearances","hits","homeRuns","rbi","average","onBasePercentage","sluggingPercentage","ops","woba","kPct","bbPct"]:["games","gamesStarted","inningsPitched","battersFaced","strikeOuts","baseOnBalls","era","whip","fip","kPct","bbPct"];
 const labels=type==="fielding"?["G","PO","A","E","TC","FLD%","C G","CS (C)","SB allowed (C)","CS% (C)","PB (C)","PK (C)"]:type==="batting"?["G","PA","H","HR","RBI","AVG","OBP","SLG","OPS","wOBA","K%","BB%"]:["G","GS","IP","BF","K","BB","ERA","WHIP","FIP","K%","BB%"];
 return "<h3>"+(type==="fielding"?"Fielding":type==="batting"?"Hitting":"Pitching")+"</h3>"+table(["Split",...labels],active.map(x=>{const s=A.addStats(x[type],type);return '<tr><td>'+esc(x.label)+'</td>'+keys.map(k=>'<td>'+esc(A.disp(s[k],k))+'</td>').join("")+'</tr>';}));
 }).join("");
 }selector.addEventListener("change",drawSplits);drawSplits();
 el("mlbProfileHighs").innerHTML=table(["Statistic","Best","Witnessed games"],profileHighs(p).map(h=>'<tr><td>'+esc(h.label)+'</td><td><strong>'+esc(h.key==="outs"?Math.floor(h.value/3)+"."+h.value%3:h.value)+'</strong></td><td>'+(h.rows.length>10?h.rows.length+" tied":h.rows.map(r=>'<a href="'+gameUrl(r)+'">'+esc(date(r.date))+'</a>').join(" · "))+'</td></tr>'),"No witnessed statistical highs available.");
 fetch("./data/witnessed_milestones.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json();}).then(d=>{const entries=(d.milestones||[]).filter(x=>x.verified===true&&String(x.player_id)===String(p.player_id)).sort((a,b)=>a.date.localeCompare(b.date));el("mlbVerifiedMilestones").innerHTML=entries.length?table(["Date","Career milestone","Team"],entries.map(x=>'<tr><td><a href="'+gameUrl(x)+'">'+esc(date(x.date))+'</a></td><td>'+esc(x.title)+'</td><td>'+esc(x.team)+'</td></tr>')):'<p class="mlb-note">No verified career milestone recorded for this player.</p>';}).catch(()=>{el("mlbVerifiedMilestones").textContent="Career milestone source unavailable.";});
 (async()=>{const id=String(p.player_id),base="https://statsapi.mlb.com/api/v1/people/"+encodeURIComponent(id);let cachedPerson=null;try{const local=await fetch("./data/player_bios.json",{cache:"no-store"});if(local.ok)cachedPerson=(await local.json()).players?.[id]||null;}catch(e){}
 for(const url of [null,base+"?hydrate=stats(group=[fielding],type=[career],sportId=1)",base]){try{
 let person=cachedPerson;if(url){const response=await fetch(url,{cache:"force-cache"});if(!response.ok)throw Error("HTTP "+response.status);person=(await response.json()).people?.find(x=>String(x.id)===id);}if(!person)continue;
 const career=person.stats?.find(s=>String(s.group?.displayName).toLowerCase()==="fielding")?.splits||[];
 const ranked=career.filter(x=>x.position?.abbreviation&&Number(x.stat?.games)>0&&!["OF","IF","PH","PR"].includes(x.position.abbreviation)).sort((a,b)=>Number(b.stat.games)-Number(a.stat.games));
 const official=id==="660271"?"SP / DH":person.careerPosition||ranked[0]?.position?.abbreviation||person.primaryPosition?.abbreviation;
 if(official)el("mlbCareerPosition").textContent=official+(id==="660271"?" · two-way role":(person.positionSource==="career_fielding_games"||ranked.length)?" · most career games at position":" · MLB listed primary position");
 const fields=[["Born",person.birthDate],["Birthplace",[person.birthCity,person.birthStateProvince,person.birthCountry].filter(Boolean).join(", ")],["Height",person.height],["Weight",person.weight!=null?person.weight+" lb":null],["Bats",person.batSide?.description],["Throws",person.pitchHand?.description],["MLB debut",person.mlbDebutDate],["Last MLB game",person.lastPlayedDate],["MLB listed position",person.primaryPosition?.name]];
 el("mlbBioDetails").innerHTML=totals(fields.map(([k,v])=>[k,v||"—"]))+'<p class="mlb-note"><a href="'+base+'" target="_blank" rel="noopener">Official MLB biography ↗</a> · Career information, not just attended games.</p>';
 birthCountries.set(id,person.birthCountry||"");const flag=document.querySelector("[data-mlb-country-for='"+id+"']");if(flag)flag.innerHTML=profileCountryFlags(id);return;
 }catch(e){}}el("mlbBioDetails").textContent="Official biography unavailable; witnessed statistics remain available.";})();

}

async function hofPage(){
 const pitcherIds=new Set(["114849","116034","121250","122477","136880","282332"]);let bios={};try{const response=await fetch("./data/player_bios.json",{cache:"no-store"});if(response.ok)bios=(await response.json()).players||{}}catch(e){console.warn("Career positions unavailable",e)}
 const isPitcher=p=>{const id=String(p.player_id),b=bios[id];return pitcherIds.has(id)||b?.primaryPosition?.code==="1"||["P","SP","RP"].includes(b?.careerPosition)};
 const hall=players.filter(p=>awardsById[String(p.player_id)]?.hall_of_fame).map(p=>{
  const induction=awardsById[String(p.player_id)].hall_of_fame;
  const seasonStats=batting(p.batting),pitchStats=pitching(p.pitching);
  const seen=games.filter(g=>p.games.has(g.game_pk)).sort((a,b)=>b.date.localeCompare(a.date));
  return {p,induction,seen,seasonStats,pitchStats};
 }).sort((a,b)=>b.seen.length-a.seen.length||a.p.name.localeCompare(b.p.name));
 const totals=hall.reduce((acc,x)=>acc+x.seen.length,0);
 const uniqueGames=new Set(hall.flatMap(x=>x.seen.map(g=>g.game_pk))).size;
 const teams=[...new Set(hall.flatMap(x=>x.p.teams))].sort();
 app.innerHTML=cover("Hall of Famers you've seen.","MLB · Legacy and recognition","National Baseball Hall of Fame inductees from your attended MLB games. Every game count and statistic reflects your witnessed games.",hall.slice(0,3).map(m=>({label:"Games witnessed · Class of "+m.induction.year,name:m.p.name,value:m.seen.length,href:playerUrl(m.p)})),[["#hofGrid","Explore inductees ↘"],["../museum/index.html","Personal Hall of Fame ↗"]])
  +'<div class="mlb-hof-summary">'
  +[['Hall of Famers seen',hall.length],['Combined appearances',totals],['Games featuring inductees',uniqueGames]]
    .map(([label,value])=>'<div class="metric"><strong>'+value+'</strong><small>'+esc(label)+'</small></div>').join("")+'</div>'
  +'<div class="mlb-hof-toolbar"><input id="hofSearch" type="search" placeholder="Search Hall of Famers or clubs…" aria-label="Search Hall of Famers">'
  +'<select id="hofSort" aria-label="Sort Hall of Fame cards"><option value="games">Most games seen</option><option value="year">Induction year</option><option value="name">Player name</option></select>'
  +'<select id="hofTeam" aria-label="Filter Hall of Famers by team"><option value="">All teams</option>'
  +teams.map(t=>'<option value="'+esc(t)+'">'+esc(t)+'</option>').join("")+'</select><select id="hofClass" aria-label="Induction class"><option value="">All induction classes</option>'+[...new Set(hall.map(m=>m.induction.year))].sort((a,b)=>a-b).map(y=>'<option>'+y+'</option>').join("")+'</select><button id="hofReset" class="mlb-reset" type="button">Reset filters</button></div>'
  +'<p class="mlb-hof-count" id="hofShowing"></p><section class="mlb-hof-grid" id="hofGrid"></section>'
  +'<p class="mlb-note">Hall of Fame classes are matched by exact MLB player ID to official Hall Of Fame induction records. A player can have been inducted after you saw them. Only actual National Baseball Hall of Fame inductees are counted, not nominees or future candidates. '
  +'<a href="https://www.mlb.com/news/hall-of-fame-inductions-by-year" target="_blank" rel="noopener">Official induction history ↗</a></p>'+managerHallSection();
 const card=m=>{
  const p=m.p,record=m.induction;
  const portrait='<div class="mlb-hof-portrait"><img loading="lazy" alt="" src="'+esc(mlbPortrait(p.player_id))+'" onerror="this.style.display=\'none\';this.parentNode.textContent=\''+esc(p.name.split(" ").map(s=>s[0]).slice(0,2).join(""))+'\'"></div>';
  const lastStat=isPitcher(p)?
    ['Ks witnessed',m.pitchStats.strikeOuts]:['Hits witnessed',m.seasonStats.hits];
  return '<article class="mlb-hof-card" data-player-id="'+p.player_id+'">'
   +'<div class="mlb-hof-head">'+portrait+'<div class="mlb-hof-title">'
   +'<span class="mlb-hof-badge">★ HALL OF FAME</span>'
   +'<h2><a href="'+playerUrl(p)+'">'+esc(p.name)+'</a></h2>'+photoCredit(portraitFallbacks[String(p.player_id)])
   +'<div class="mlb-hof-meta">Class of '+record.year+' · '+esc(p.teams.join(" / "))+'</div></div></div>'
   +'<div class="mlb-hof-figures">'
   +[['Games you attended',m.seen.length],['Hall of Fame class',record.year],lastStat]
   .map(([label,value])=>'<div class="mlb-hof-figure"><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>').join("")+'</div>'
   +'<div class="mlb-hof-games"><strong>Games you witnessed</strong>'
   +m.seen.slice(0,7).map(g=>'<a href="'+gameUrl(g)+'">'+date(g.date)+' · '+esc(g.away)+' at '+esc(g.home)+'</a>').join("")
   +(m.seen.length>7?'<span class="mlb-hof-meta">And '+(m.seen.length-7)+' more on the player profile</span>':"")+'</div>'
   +'<div class="mlb-hof-links"><a href="'+playerUrl(p)+'">Player profile ↗</a><a target="_blank" rel="noopener" href="https://baseballhall.org/hall-of-fame">Cooperstown ↗</a></div></article>';
 };
 const render=()=>{
  const q=el("hofSearch").value.trim().toLowerCase(),sort=el("hofSort").value,team=el("hofTeam").value;
  const matched=hall.filter(x=>(!team||x.p.teams.includes(team))&&(!el("hofClass").value||String(x.induction.year)===el("hofClass").value)&&
   (!q||x.p.name.toLowerCase().includes(q)||x.p.teams.join(" ").toLowerCase().includes(q)));
  matched.sort((a,b)=>sort==="name"?a.p.name.localeCompare(b.p.name):
   sort==="year"?a.induction.year-b.induction.year||a.p.name.localeCompare(b.p.name):
   b.seen.length-a.seen.length||a.p.name.localeCompare(b.p.name));
  el("hofShowing").textContent="Showing "+matched.length+" of "+hall.length+" inducted players from your game history.";
  el("hofGrid").innerHTML=matched.length?matched.map(card).join(""):'<div class="mlb-hof-empty">No Hall of Famers match these filters.</div>';
 };
 for(const id of ["hofSearch","hofSort","hofTeam","hofClass"])el(id).addEventListener("input",render);el("hofReset").addEventListener("click",()=>{el("hofSearch").value="";el("hofSort").value="games";el("hofTeam").value="";el("hofClass").value="";render()});
 render();
}

const recDefs=[
 ["Hits","batting","hits"],["Home runs","batting","homeRuns"],["RBI","batting","rbi"],
 ["Stolen bases","batting","stolenBases"],["Pitching strikeouts","pitching","strikeOuts"],["Pitching outs","pitching","outs"],
 ["Doubles","batting","doubles"],["Walks","batting","baseOnBalls"],["Runs","batting","runs"],["Starter Game Score","pitching","gameScore"],["Triples","batting","triples"],["Total bases","batting","totalBases"],["Extra-base hits","batting","extraBaseHits"],["Pitch count","pitching","numberOfPitches"],["Strikes thrown","pitching","strikes"],["Batters faced","pitching","battersFaced"],["Impact Score","overall","impact"],
 ["Fielding putouts","fielding","putOuts"],["Fielding assists","fielding","assists"],["Total chances","fielding","chances"],["Fielding errors","fielding","errors"],["Catcher caught stealing","fielding","catcherCaughtStealing"],["Catcher steals allowed","fielding","catcherStolenBases"],["Catcher passed balls","fielding","passedBall"],["Catcher pickoffs","fielding","catcherPickoffs"]
];
function ranking(type,key,top=10,filter=0){
 const value=r=>type==="overall"?A.playerImpact(r)?.score:key==="extraBaseHits"?r.batting&&["doubles","triples","homeRuns"].every(k=>r.batting[k]!=null)?r.batting.doubles+r.batting.triples+r.batting.homeRuns:null:A.oneStat(r,type,key);
 return rows.filter(r=>type==="overall"||(type==="pitching"?r.pitching?.gamesPitched>0:type==="fielding"?A.fieldingActive(r):!!r[type])).map(r=>({...r,value:value(r)})).filter(r=>Number.isFinite(r.value)&&r.value>=filter&&r.value>0).sort((a,b)=>b.value-a.value||a.date.localeCompare(b.date)||a.name.localeCompare(b.name)||a.player_id-b.player_id).slice(0,top);
}
function rankingTable(list,title){
 return table(["Rank","Player","Club","Date",title,"Game"],list.map((r,i)=>{const g=games.find(x=>x.game_pk===r.game_pk);return '<tr><td>'+(list.findIndex(x=>x.value===r.value)+1)+'</td><td>'+listPlayer(r)+'</td><td>'+esc(r.team)+'</td><td>'+date(r.date)+'</td><td><strong>'+r.value+'</strong></td><td>'+(g?'<a href="'+gameUrl(g)+'">Game ↗</a>':'—')+'</td></tr>'}),"No verified qualifying single-game performances.");
}
function recordsPage(){
 app.innerHTML=cover("The best I've witnessed.","MLB · Your personal record book","Official game-level records, milestones, team achievements and legendary performances from your attended MLB history.",[["Single-game hits","batting","hits"],["Single-game home runs","batting","homeRuns"],["Single-game pitcher strikeouts","pitching","strikeOuts"]].map(([label,t,k])=>{const r=ranking(t,k,1)[0],g=r&&games.find(x=>x.game_pk===r.game_pk);const tied=r?ranking(t,k,10000).filter(x=>x.value===r.value):[];return r?{label:tied.length>1?label+" · tied record":label,name:new Set(tied.map(x=>String(x.player_id))).size>1?r.name+" + "+(new Set(tied.map(x=>String(x.player_id))).size-1)+" others":r.name,value:r.value,href:g?gameUrl(g):playerUrl(r),person:r}:null}).filter(Boolean),[["#mainTabs","Explore records ↘"],["./witnessed-milestones.html","Career milestones ↗"]])+tiles([["Games attended",games.length],["Matched games",verified.length],["Players witnessed",players.length]])
 +'<div class="mlb-nav-tabs" id="mainTabs" role="tablist">'+[["records","Record Book"],["milestones","Milestones"],["teams","Team & Game Records"],["legendary","Legendary Performances"],["groups","Season & Franchise"],["fielding","Fielding"]].map(([k,l],i)=>'<button type="button" role="tab" data-tab="'+k+'" aria-selected="'+(i===0)+'">'+l+'</button>').join("")+'</div>'
 +'<section class="mlb-tab" id="recordsTab"><h2>Single-game record holders</h2><div id="recordCards" class="mlb-records-grid"></div><section class="panel"><h2 id="recordTopTitle">Top 10 single-game performances</h2><div class="mlb-filters"><label for="recordCategory">Statistic<select id="recordCategory">'+recDefs.map(([l,t,k])=>'<option value="'+t+":"+k+'">'+l+'</option>').join("")+'</select></label></div><div id="recordTop"></div></section></section>'
 +'<section class="mlb-tab" id="milestonesTab" hidden><section class="panel"><h2>Statistical milestones</h2><p class="mlb-note">Each threshold includes every qualifying individual game. Switch to player frequency for repeats.</p><div class="mlb-filters"><label>Milestone<select id="milestoneStat">'+[["3+ hits","batting:hits:3"],["4+ hits","batting:hits:4"],["2+ home runs","batting:homeRuns:2"],["3+ RBI","batting:rbi:3"],["2+ stolen bases","batting:stolenBases:2"],["8+ pitcher Ks","pitching:strikeOuts:8"],["10+ pitcher Ks","pitching:strikeOuts:10"],["7+ innings (21 outs)","pitching:outs:21"],["8+ total bases","batting:totalBases:8"],["4+ runs","batting:runs:4"],["5+ RBI","batting:rbi:5"],["12+ pitcher Ks","pitching:strikeOuts:12"],["80+ starter Game Score","pitching:gameScore:80"],["15+ Impact Score","overall:impact:15"],["10+ putouts","fielding:putOuts:10"],["5+ fielding assists","fielding:assists:5"],["12+ total chances","fielding:chances:12"],["2+ caught stealing (catcher)","fielding:catcherCaughtStealing:2"]].map(([name,v])=>'<option value="'+v+'">'+name+'</option>').join("")+'</select></label><label>View<select id="milestoneView"><option value="games">Player-games</option><option value="players">Player frequency</option></select></label></div><div id="milestoneMetrics"></div><div id="milestoneTable"></div></section></section>'
 +'<section class="mlb-tab" id="teamsTab" hidden><h2>Team & Game Records</h2><div class="mlb-records-grid" id="teamCards"></div><section class="panel"><h2>Game record leaderboards</h2><p class="mlb-note">Verified attended games only. Comebacks and lead changes use half-inning scores; attendance and duration come from official MLB feeds.</p><div class="mlb-filters"><label for="gameRecordCategory">Statistic<select id="gameRecordCategory"><option value="runs">Combined runs</option><option value="margin">Final margin</option><option value="comeback">Winning-team comeback deficit</option><option value="changes">Lead changes</option><option value="innings">Innings</option><option value="attendance">Attendance</option><option value="duration">Game duration</option></select></label></div><div id="gameRecordTable"></div></section><section class="panel"><h2>Every officially matched game</h2><div id="teamGameTable"></div></section></section>'
 +'<section class="mlb-tab" id="legendaryTab" hidden><section class="panel"><h2>Statistical Feats</h2><p class="mlb-note">Achievements grounded in official individual game lines, not subjective awards.</p><div id="feats"></div></section><section class="panel" id="rareAchievements"></section><section class="panel"><h2>Iconic Moments</h2><p class="mlb-note">High-scoring games, extra innings, complete games and memorable confirmed achievements.</p><div id="moments"></div></section></section>'
 +'<section class="mlb-tab" id="groupsTab" hidden><section class="panel" id="groupRecords"></section></section>'
 +'<section class="mlb-tab" id="fieldingTab" hidden><section class="panel"><h2>Fielding leaders — attended career totals</h2><p class="mlb-note">Fielding percentage requires 25 total chances. Catcher caught-stealing percentage requires five recorded attempts. Errors, steals allowed and passed balls are counting records, not measures of defensive quality. Chances and percentages are recomputed from official counts.</p><div class="mlb-filters"><label>Statistic<select id="fieldingStat"></select></label></div><div id="fieldingTable"></div></section></section>'
 +'<p class="mlb-note">Coverage: '+verified.length+' of '+games.length+' attended games matched to official MLB IDs. Rankings expand as historical box scores are verified; missing player statistics are never counted as zero.</p>';
 el("mainTabs").addEventListener("click",e=>{let button=e.target.closest("[data-tab]");if(!button)return;el("mainTabs").querySelectorAll("button").forEach(b=>b.setAttribute("aria-selected",String(b===button)));["records","milestones","teams","legendary","groups","fielding"].forEach(k=>el(k+"Tab").hidden=k!==button.dataset.tab)});
 const fieldDefs=[["Defensive games","games"],["Putouts","putOuts"],["Assists","assists"],["Errors","errors"],["Total chances","chances"],["Fielding percentage (25+ TC)","fieldingPct"],["Catcher caught stealing","catcherCaughtStealing"],["Catcher steals allowed","catcherStolenBases"],["Catcher CS% (5+ attempts)","catcherCsPct"],["Catcher passed balls","passedBall"],["Catcher pickoffs","catcherPickoffs"]];
 const fieldPlayers=players.filter(p=>p.fielding.length).map(p=>({p,f:A.fieldingTotals(p.fielding)}));
 el("fieldingStat").innerHTML=fieldDefs.map(([label,k])=>'<option value="'+k+'">'+esc(label)+'</option>').join("");
 function drawFielding(){const k=el("fieldingStat").value,rank=fieldPlayers.filter(x=>Number.isFinite(x.f[k])&&(k==="fieldingPct"?x.f.chances>=25:k==="catcherCsPct"?x.f.catcherAttempts>=5:x.f[k]>0)).sort((a,b)=>b.f[k]-a.f[k]||a.p.name.localeCompare(b.p.name));const cutoff=rank[9]?.f[k],tied=rank.filter(x=>x.f[k]===cutoff).length,shown=rank.filter((x,i)=>i<10||tied<=10&&x.f[k]===cutoff);el("fieldingTable").innerHTML=table(["Rank","Player","Defensive G","TC","Catcher attempts",fieldDefs.find(x=>x[1]===k)?.[0]||k],shown.map(x=>'<tr><td>'+(rank.findIndex(y=>y.f[k]===x.f[k])+1)+'</td><td>'+listPlayer(x.p)+'</td><td>'+x.f.games+'</td><td>'+esc(A.disp(x.f.chances,"chances"))+'</td><td>'+esc(A.disp(x.f.catcherAttempts,"catcherAttempts"))+'</td><td><strong>'+esc(A.disp(x.f[k],k))+'</strong></td></tr>'),"No qualifying defensive records.")+(rank.length>shown.length&&rank[shown.length]?.f[k]===cutoff?'<p class="mlb-note">'+tied+' tied at the cutoff; first 10 shown.</p>':"");}
 el("fieldingStat").addEventListener("change",drawFielding);drawFielding();
 const first=recDefs;
 el("recordCards").innerHTML=first.map(([label,type,k])=>{const all=ranking(type,k,10000),r=all[0],ties=r?all.filter(x=>x.value===r.value):[],unique=[...new Map(ties.map(x=>[String(x.player_id),x])).values()],g=r?games.find(x=>x.game_pk===r.game_pk):null;
 const holders=unique.length?'<div class="mlb-record-holders">'+unique.slice(0,4).map(listPlayer).join("")+(unique.length>4?'<span class="mlb-record-more">+'+(unique.length-4)+' more tied players</span>':"")+'</div>':"";
 return '<article class="mlb-record"><small>'+esc("Most "+label.toLowerCase())+'</small><strong>'+esc(r?r.value:"—")+'</strong>'+holders+'<p>'+esc(r?ties.length>1?ties.length+" tied performances · "+unique.length+" player"+(unique.length===1?"":"s"):date(r.date)+" · "+r.team:"Awaiting verified player box scores")+'</p>'+(g&&ties.length===1?'<a class="mlb-record-game" href="'+gameUrl(g)+'">Attended game ↗</a>':"")+'<button type="button" class="mlb-rank-button" data-rank="'+esc(type+":"+k)+'">View Top 10 →</button></article>';
 }).join("");
 function rec(){const [type,k]=el("recordCategory").value.split(":"),all=ranking(type,k,10000),cut=all[9]?.value,full=all.filter((r,i)=>i<10||r.value===cut),shown=full.length<=20?full:all.slice(0,10);el("recordTop").innerHTML=rankingTable(shown,recDefs.find(x=>x[1]===type&&x[2]===k)?.[0]||k)+(full.length>shown.length?'<p class="mlb-note">'+all.filter(r=>r.value===cut).length+' performances tied at the cutoff; first 10 shown.</p>':"")}
 el("recordCategory").addEventListener("change",rec);el("recordCards").addEventListener("click",e=>{const b=e.target.closest("[data-rank]");if(b){el("recordCategory").value=b.dataset.rank;rec();el("recordTopTitle").scrollIntoView({behavior:"smooth",block:"start"})}});rec();
 function milestone(){let [type,k,threshold]=el("milestoneStat").value.split(":"),all=ranking(type,k,10000,Number(threshold));
 el("milestoneMetrics").innerHTML=tiles([["Qualifying player-games",all.length],["Unique players",new Set(all.map(r=>r.player_id)).size],["Covered games",new Set(rows.map(x=>x.game_pk)).size],["Games attended",games.length]]);
 if(el("milestoneView").value==="games"){el("milestoneTable").innerHTML=rankingTable(all,k);return}
 let group=new Map();for(const r of all){let id=String(r.player_id),item=group.get(id)||{r,count:0};item.count++;group.set(id,item)}
 const g=[...group.values()].sort((a,b)=>b.count-a.count||a.r.name.localeCompare(b.r.name));
 el("milestoneTable").innerHTML=table(["Player","Times reached","Profile"],g.map(x=>'<tr><td>'+listPlayer(x.r)+'</td><td>'+x.count+'</td><td><a href="'+playerUrl(x.r)+'">View ↗</a></td></tr>'),"No players meet this threshold.");
 }
 ["milestoneStat","milestoneView"].forEach(x=>el(x).addEventListener("change",milestone));milestone();
 const complete=verified.filter(g=>A.yes(g.away_score)&&A.yes(g.home_score));
 const byRuns=complete.slice().sort((a,b)=>(b.away_score+b.home_score)-(a.away_score+a.home_score));
 const byDiff=complete.slice().sort((a,b)=>Math.abs(b.away_score-b.home_score)-Math.abs(a.away_score-a.home_score));
 const extra=complete.filter(g=>g.innings?.length>9);
 const bestRuns=byRuns[0],bestDiff=byDiff[0];
 el("teamCards").innerHTML=[
  record("Most combined runs",bestRuns?bestRuns.away_score+bestRuns.home_score:"—",bestRuns?bestRuns.away+" vs "+bestRuns.home:"No official scores verified",bestRuns?gameUrl(bestRuns):null),
  record("Largest final run margin",bestDiff?Math.abs(bestDiff.away_score-bestDiff.home_score):"—",bestDiff?bestDiff.away+" vs "+bestDiff.home:"Pending",bestDiff?gameUrl(bestDiff):null),
  record("Extra-inning games",extra.length,"Among officially verified scores"),
  record("Longest attended game",extra.length?Math.max(...extra.map(g=>g.innings.length))+" innings":"—","Official line scores only"),
  record("One-run games",complete.filter(g=>Math.abs(g.home_score-g.away_score)===1).length,"Completed matched games"),
  record("Shutout games",complete.filter(g=>g.home_score===0||g.away_score===0).length,"Completed matched games")
 ].join("");
 const gameRecordRows=complete.map(g=>{let away=0,home=0,last=0,changes=0,ad=0,hd=0,valid=Array.isArray(g.innings)&&g.innings.length>0;
 if(valid)for(const [i,inning] of g.innings.entries()){if(inning.inning!==i+1){valid=false;break;}for(const side of ["away","home"]){const n=inning[side];if(n==null&&side==="home"&&i===g.innings.length-1&&home>away)continue;if(!Number.isInteger(n)||n<0){valid=false;break;}if(side==="away")away+=n;else home+=n;const lead=Math.sign(away-home);if(lead&&last&&lead!==last)changes++;if(lead)last=lead;ad=Math.max(ad,home-away);hd=Math.max(hd,away-home);}}
 valid=valid&&away===g.away_score&&home===g.home_score;
 return {g,runs:g.away_score+g.home_score,margin:Math.abs(g.away_score-g.home_score),comeback:valid&&away!==home?(away>home?ad:hd):null,changes:valid?changes:null,innings:valid?g.innings.length:null,attendance:null,duration:null};});
 const drawGameRecords=()=>{const k=el("gameRecordCategory").value;const label=el("gameRecordCategory").selectedOptions[0].textContent;const all=gameRecordRows.filter(x=>Number.isFinite(x[k])).sort((a,b)=>b[k]-a[k]||a.g.date.localeCompare(b.g.date)||a.g.attendance_id-b.g.attendance_id),cut=all[9]?.[k],full=all.filter((x,i)=>i<10||x[k]===cut),ranked=full.length<=20?full:all.slice(0,10);el("gameRecordTable").innerHTML=table(["Rank","Date","Matchup","Final",label,"Game"],ranked.map((x,i)=>'<tr><td>'+(all.findIndex(y=>y[k]===x[k])+1)+'</td><td>'+date(x.g.date)+'</td><td>'+esc(x.g.away)+' @ '+esc(x.g.home)+'</td><td>'+x.g.away_score+'–'+x.g.home_score+'</td><td><strong>'+esc(k==="duration"?Math.floor(x[k]/60)+"h "+x[k]%60+"m":x[k].toLocaleString("en-US"))+'</strong></td><td><a href="'+gameUrl(x.g)+'">Game ↗</a></td></tr>'),"No verified values available.")+(full.length>ranked.length?'<p class="mlb-note">'+all.filter(x=>x[k]===cut).length+' games tied at the cutoff; first 10 shown.</p>':"");};
 el("gameRecordCategory").addEventListener("change",drawGameRecords);drawGameRecords();
 fetch("./data/game_details_phase3.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()}).then(d=>{for(const x of gameRecordRows){const r=d.games?.[String(x.g.game_pk)];if(r?.verified){x.attendance=r.attendance??null;x.duration=r.duration_minutes??null;}}drawGameRecords();}).catch(()=>{});
 el("teamGameTable").innerHTML=table(["Date","Matchup","Ballpark","Final","Status","Game"],complete.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(mlbRow));
 const feats=[];
 for(const [type,k,threshold,label] of [["batting","hits",4,"Four-hit game"],["batting","homeRuns",2,"Multi-home-run game"],["batting","rbi",5,"Five-RBI game"],["pitching","strikeOuts",10,"Double-digit Ks"],["pitching","outs",27,"Nine full innings pitched"]]){
 for(const r of ranking(type,k,10000,threshold)){feats.push({label,r})}
 }
 feats.sort((a,b)=>b.r.date.localeCompare(a.r.date));
 el("feats").innerHTML=feats.length?table(["Achievement","Player","Date","Value","Game"],feats.map(({label,r})=>{let g=games.find(x=>x.game_pk===r.game_pk);return '<tr><td>'+esc(label)+'</td><td>'+listPlayer(r)+'</td><td>'+date(r.date)+'</td><td>'+r.value+'</td><td>'+(g?'<a href="'+gameUrl(g)+'">Game ↗</a>':'—')+'</td></tr>'}),"No achievements recorded yet."):'<div class="empty">No verified qualifying statistical feats yet.</div>';
 el("moments").innerHTML=table(["Date","Match","Highlight","Score","Game"],complete.slice().sort((a,b)=>(b.away_score+b.home_score)-(a.away_score+a.home_score)).slice(0,25).map(g=>'<tr><td>'+date(g.date)+'</td><td>'+esc(g.away)+' @ '+esc(g.home)+'</td><td>'+esc((g.innings?.length||9)>9?"Extra innings":g.home_score===0||g.away_score===0?"Shutout":"High-scoring / attended game")+'</td><td>'+g.away_score+'–'+g.home_score+'</td><td><a href="'+gameUrl(g)+'">Game ↗</a></td></tr>'));
 app.insertAdjacentHTML("beforeend", '<div id="sc-records-panel"></div>');
 window.MLBStatcast?.renderRecords(el("sc-records-panel"),p=>listPlayer({player_id:p.id,name:p.name||"Player #"+p.id}));
 window.MLBRecordsExpanded?.render(rows,complete,{groups:el("groupRecords"),rare:el("rareAchievements"),playerLink:listPlayer});
 if(location.hash==="#milestones")app.querySelector('[data-tab="milestones"]').click();if(location.hash==="#fielding")app.querySelector('[data-tab="fielding"]').click();
}
if(page==="home")overview();else if(page==="games")gamePage();else if(page==="players")statsPage();else if(page==="player")profilePage();else if(page==="records")recordsPage();else if(page==="hof")hofPage();
});
