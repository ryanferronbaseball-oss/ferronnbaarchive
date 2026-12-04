(function(){
"use strict";
const $=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const csv=s=>{const lines=s.trim().split(/\r?\n/),parse=l=>[...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m=>m[1]!==undefined?m[1].replace(/""/g,'"'):m[2]);const h=parse(lines.shift());return lines.map(l=>Object.fromEntries(parse(l).map((v,i)=>[h[i],v])))};
const minutes=v=>String(v).includes(":")?Number(String(v).split(":")[0])+Number(String(v).split(":")[1])/60:Number(v)||0;
const sum=(r,k)=>r.reduce((n,p)=>n+(Number(p[k])||0),0),fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):"—";
const impact=p=>Math.round((p.pts+.4*p.fgm-.7*p.fga-.4*(p.fta-p.ftm)+.7*p.oreb+.3*p.dreb+p.stl+.7*p.ast+.7*p.blk-.4*p.pf-p.tov+Number.EPSILON)*10)/10;
const link=(id,text)=>'<a href="./team.html?id='+encodeURIComponent(id)+'">'+esc(text)+'</a>',gameLink=(g,text)=>'<a href="./game.html?id='+encodeURIComponent(g.id)+'">'+esc(text)+'</a>',playerLink=(p)=>{const id=/^espn:(\d+)$/.exec(String(p.player_id))?.[1],initials=String(p.player||"").split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join("").toUpperCase();return '<a class="fr-player-link" href="./player.html?id='+encodeURIComponent(p.player_id)+'"><span class="fr-portrait" aria-hidden="true"><span class="fr-initials">'+esc(initials)+'</span>'+(id?'<img alt="" loading="lazy" decoding="async" src="https://a.espncdn.com/i/headshots/nba/players/full/'+id+'.png" onload="if(this.naturalWidth>1&&this.naturalHeight>1)this.classList.add(\'is-loaded\');else this.remove()" onerror="this.remove()">':'')+'</span><span>'+esc(p.player)+'</span></a>';};
function logo(t,date){if(date&&window.CAHistoricalLogos?.resolve("nba",t.id,date))return window.CAHistoricalLogos.image("nba",t.id,date,t.name);return '<img loading="lazy" alt="'+esc(t.name)+' logo" src="https://a.espncdn.com/i/teamlogos/nba/500/'+esc(t.logo)+'.png" onerror="this.hidden=true">'}
function build(meta,attendance,logs,coachIndex,photos){
 const byId=new Map(meta.teams.map(t=>[String(t.id),{...t,id:String(t.id),games:[],players:[],coaches:[],currentVenueGames:[]}]));
 const lookup=new Map();for(const t of byId.values())for(const n of [t.archive,t.name,...t.aliases]){const k=norm(n);if(lookup.has(k)&&lookup.get(k)!==t.id)throw Error("Ambiguous team alias: "+n);lookup.set(k,t.id)}
 const events=new Map();for(const r of logs){const id=String(r.espn_event_id);if(!events.has(id))events.set(id,[]);events.get(id).push(r)}
 const issues=[],used=new Set(),games=[];
 for(const raw of attendance){const a=lookup.get(norm(raw.away)),h=lookup.get(norm(raw.home));if(!a||!h||a===h){issues.push({game:raw.id,reason:"Unknown team"});continue}
  const candidates=[...events].filter(([id,rs])=>rs[0]?.date===raw.date&&new Set(rs.map(p=>String(p.team_id))).size===2&&rs.some(p=>String(p.team_id)===a)&&rs.some(p=>String(p.team_id)===h)&&sum(rs.filter(p=>String(p.team_id)===a),"pts")===Number(raw.away_score)&&sum(rs.filter(p=>String(p.team_id)===h),"pts")===Number(raw.home_score));
  const resolved=candidates.length===1&&!used.has(candidates[0][0]);if(resolved)used.add(candidates[0][0]);else issues.push({game:raw.id,reason:"Box score not uniquely reconciled"});
  const g={...raw,awayId:a,homeId:h,awayPts:Number(raw.away_score),homePts:Number(raw.home_score),event:resolved?candidates[0][0]:null,rows:resolved?candidates[0][1]:[],photo:photos[String(raw.id)]||null};games.push(g);
  for(const id of [a,h]){const t=byId.get(id),home=id===h,other=home?a:h,pts=home?g.homePts:g.awayPts,opp=home?g.awayPts:g.homePts;
   const rs=g.rows.filter(p=>String(p.team_id)===id),names=new Set([t.archive,t.name,...t.aliases,home?raw.home:raw.away].map(norm));
   const rules=(coachIndex.rules||[]).filter(r=>r.sport==="NBA"&&names.has(norm(r.team))&&r.from<=g.date&&g.date<=r.to);
   const coaches=[...new Set(rules.map(r=>r.coach))];const coach=coaches.length===1?coaches[0]:null;
   if(!coach)issues.push({game:g.id,team:id,reason:"Head coach unavailable or ambiguous"});
   t.games.push({...g,home,other,pts,opp,result:pts>opp?"W":pts<opp?"L":"—",coach,coachSource:coach?rules.find(r=>r.coach===coach)?.source:null,teamRows:rs});t.players.push(...rs);
  }
 }
 const physical=new Set(games.map(g=>norm(g.arena)));
 for(const t of byId.values()){const venues=new Set([t.arena,...t.arenaAliases].map(norm));t.currentVenueGames=games.filter(g=>venues.has(norm(g.arena)));t.currentArenaVisited=t.currentVenueGames.length>0;t.currentArenaHomeGames=t.games.filter(g=>g.home&&venues.has(norm(g.arena))).length;t.games.sort((a,b)=>a.date.localeCompare(b.date)||Number(a.id)-Number(b.id));t.wins=t.games.filter(g=>g.result==="W").length;t.losses=t.games.filter(g=>g.result==="L").length;t.homeGames=t.games.filter(g=>g.home).length;t.awayGames=t.games.length-t.homeGames;t.seen=t.games.length>0;t.first=t.games[0]?.date;t.last=t.games.at(-1)?.date;t.uniquePlayers=new Set(t.players.map(p=>p.player_id)).size;}
 return {teams:[...byId.values()],byId,games,issues,physicalArenaCount:physical.size,seen:[...byId.values()].filter(t=>t.seen).length,homeSeen:[...byId.values()].filter(t=>t.homeGames).length,currentVisited:[...byId.values()].filter(t=>t.currentArenaVisited).length};
}
const metric=(label,value,note="")=>'<article class="fr-metric"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong>'+(note?'<span>'+esc(note)+'</span>':'')+'</article>';
const progress=(label,n,total)=>'<div class="fr-progress"><div><strong>'+esc(label)+'</strong><span>'+n+'/'+total+' · '+fmt(100*n/total,1)+'%</span></div><progress value="'+n+'" max="'+total+'"></progress></div>';
function directory(m,meta){
 const most=m.teams.filter(t=>t.seen).sort((a,b)=>b.games.length-a.games.length||a.name.localeCompare(b.name))[0];
 $("frSpotlight").innerHTML=most?'<small>MOST WITNESSED FRANCHISE</small><div class="fr-spotlight-top">'+logo(most,null)+'<div><strong>'+esc(most.name)+'</strong><small>'+esc(most.first.slice(0,4)+'–'+most.last.slice(0,4))+'</small></div></div><strong class="fr-spotlight-stat">'+most.games.length+' games</strong>'+link(most.id,"Explore franchise history ↗"):'<p>No franchise appearances yet.</p>';
 $("frMetrics").innerHTML=metric("Franchises seen",m.seen+"/30", "Anywhere")+metric("Home franchises seen",m.homeSeen+"/30","At any home venue")+metric("Current arenas visited",m.currentVisited+"/30",meta.season)+metric("Games attended",m.games.length,"NBA only");
 $("frProgress").innerHTML=progress("See every franchise",m.seen,30)+progress("See every franchise at home",m.homeSeen,30)+progress("Visit every current home arena",m.currentVisited,30);
 function draw(){const q=norm($("frSearch").value),status=$("frStatus").value,conf=$("frConference").value,sort=$("frSort").value;let ts=m.teams.filter(t=>(!q||norm([t.name,t.archive,t.arena,t.division,...t.aliases].join(" ")).includes(q))&&(conf==="all"||t.conference===conf)&&(status==="all"||status==="seen"&&t.seen||status==="unseen"&&!t.seen||status==="home"&&t.homeGames||status==="arena"&&t.currentArenaVisited||status==="arena-missing"&&!t.currentArenaVisited));ts.sort((a,b)=>sort==="name"?a.name.localeCompare(b.name):b.games.length-a.games.length||a.name.localeCompare(b.name));$("frCount").textContent=ts.length+" of "+m.teams.length+" franchises";$("frCards").innerHTML=ts.map(t=>'<article class="fr-card" data-team="'+t.id+'" data-witnessed="'+t.seen+'"><div class="fr-cardtop">'+logo(t,null)+'<div><small>'+esc(t.conference+' · '+t.division)+'</small><h3>'+link(t.id,t.name)+'</h3></div></div><div class="fr-card-body"><p class="fr-status '+(t.seen?'seen':'')+'">'+(t.seen?'✓ Witnessed':'Not yet witnessed')+'</p><div class="fr-minis"><div><strong>'+t.games.length+'</strong><small>Games</small></div><div><strong>'+t.wins+'–'+t.losses+'</strong><small>W–L</small></div><div><strong>'+t.homeGames+'</strong><small>Home</small></div></div><p class="fr-arena">'+esc(t.arena)+'<br><span class="'+(t.currentArenaVisited?'seen':'')+'">'+(t.currentArenaVisited?'✓ Current arena visited':'Current arena not visited')+'</span></p>'+link(t.id,t.seen?'View franchise history →':'View franchise →')+'</div></article>').join("")||'<p>No matching franchises.</p>';}
 for(const id of ["frSearch","frStatus","frConference","frSort"])$(id).addEventListener(id==="frSearch"?"input":"change",draw);$("frReset").addEventListener("click",()=>{for(const [id,value] of Object.entries({frSearch:"",frStatus:"all",frConference:"all",frSort:"games"}))$(id).value=value;draw()});draw();
}
function table(headers,rows){return '<div class="fr-scroll"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>'}
const tr=xs=>'<tr>'+xs.map(x=>'<td>'+x+'</td>').join("")+'</tr>';
const record=gs=>gs.filter(g=>g.result==="W").length+"–"+gs.filter(g=>g.result==="L").length;
function coverPhotos(t,m){
 const photos=t.games.filter(g=>typeof g.photo==="string"&&/^\.\/assets\/game-photos\/[a-zA-Z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(g.photo)).slice().reverse();
 const box=$("frCoverPhoto"),fallback=$("frCoverFallback"),img=$("frFeatureImage"),prev=$("frPhotoPrev"),next=$("frPhotoNext");
 $("frCoverNote").textContent=t.seen?t.games.length+" games witnessed":"Not yet witnessed";
 if(!photos.length)return;
 let i=0;
 function draw(){
  if(!photos.length){box.hidden=true;fallback.hidden=false;return}
  i=Math.max(0,Math.min(i,photos.length-1));const g=photos[i];
  $("frFeatureLink").href="./game.html?id="+encodeURIComponent(g.id);
  const home=window.CAHistoricalLogos?.name("nba",g.homeId,g.date,m.byId.get(g.homeId).name)||m.byId.get(g.homeId).name;
  img.alt=g.away+" at "+home+" · "+g.date;
  $("frFeatureCaption").textContent=g.date+" · "+g.away+" at "+home;
  $("frPhotoPosition").textContent=(i+1)+" / "+photos.length;
  prev.disabled=i===0;next.disabled=i===photos.length-1;
  img.src=g.photo;box.hidden=false;fallback.hidden=true;
 }
 img.addEventListener("error",()=>{photos.splice(i,1);draw()});
 prev.addEventListener("click",()=>{if(i>0){i--;draw()}});
 next.addEventListener("click",()=>{if(i<photos.length-1){i++;draw()}});
 draw();
}
function profile(m,meta){const id=new URLSearchParams(location.search).get("id"),t=m.byId.get(id);if(!t){$("frTitle").textContent="Franchise not found";$("frJump").hidden=true;$("frDetail").innerHTML="";$("frCoverNote").textContent="Choose a franchise from the directory.";return}
 document.title=t.name+" | Courtside Archive";$("frTitle").textContent=t.name;$("frLogo").innerHTML=logo(t,null);$("frSubtitle").textContent=t.conference+" · "+t.division+" Division · "+t.arena;
 $("frWitnessed").textContent=t.seen?"Witnessed since "+t.first+" · Last seen "+t.last:"Not yet witnessed";coverPhotos(t,m);
 $("frMetrics").innerHTML=metric("Games witnessed",t.games.length)+metric("Record",t.wins+"–"+t.losses)+metric("Players witnessed",t.uniquePlayers)+metric("First / last seen",t.first?t.first.slice(0,4)+" / "+t.last.slice(0,4):"—");
 $("frArena").innerHTML=metric("Home games (all eras)",t.homeGames)+metric("Away games",t.awayGames)+metric("Current home arena",t.currentArenaVisited?"Visited":"Not visited",t.arena)+metric("Home games at current arena",t.currentArenaHomeGames);
 if(!t.seen){$("frJump").hidden=true;$("frDetail").innerHTML='<section class="fr-panel"><h2>Not yet witnessed</h2><p>No games in your NBA archive feature this franchise. Statistics and photos will appear automatically once an attended game is added.</p></section>';return}
 const eraMap=new Map();for(const g of t.games){const r=window.CAHistoricalLogos?.resolve("nba",t.id,g.date),key=r?.src||t.name;if(!eraMap.has(key))eraMap.set(key,{date:g.date,name:r?.name||t.name,games:0});eraMap.get(key).games++}
 $("frEras").innerHTML=[...eraMap.values()].map(e=>'<div class="fr-era">'+logo(t,e.date)+'<div><strong>'+esc(e.name)+'</strong><small>'+esc(e.date.slice(0,4))+' · '+e.games+' game'+(e.games===1?'':'s')+'</small></div></div>').join("");
 $("frSplits").innerHTML=table(["Split","GP","W–L","PPG","Opp PPG"],[["All",t.games],["Home",t.games.filter(g=>g.home)],["Away",t.games.filter(g=>!g.home)]].map(([label,gs])=>tr([esc(label),gs.length,record(gs),gs.length?fmt(gs.reduce((n,g)=>n+g.pts,0)/gs.length):"—",gs.length?fmt(gs.reduce((n,g)=>n+g.opp,0)/gs.length):"—"])));
 const by=new Map();for(const p of t.players){if(!by.has(p.player_id))by.set(p.player_id,[]);by.get(p.player_id).push(p)}
 const ps=[...by.values()].map(rs=>({...rs[0],gp:rs.length,mp:rs.reduce((n,p)=>n+minutes(p.minutes),0),pts:sum(rs,"pts"),reb:sum(rs,"reb"),ast:sum(rs,"ast"),stl:sum(rs,"stl"),blk:sum(rs,"blk"),pm:rs.every(p=>Number.isInteger(p.plus_minus))?sum(rs,"plus_minus"):null}));
 $("frPlayers").innerHTML=table(["Player","GP","MIN","PTS","REB","AST","+/-"],ps.sort((a,b)=>b.gp-a.gp||b.pts-a.pts||a.player.localeCompare(b.player)).slice(0,10).map(p=>tr([playerLink(p),p.gp,fmt(p.mp,0),p.pts,p.reb,p.ast,p.pm??"—"])));
 const stats=[["Points","pts"],["Rebounds","reb"],["Assists","ast"],["Steals","stl"],["Blocks","blk"],["Plus/minus","pm"]];$("frLeaders").innerHTML=stats.map(([label,k])=>{const p=ps.filter(p=>Number.isFinite(p[k])).sort((a,b)=>b[k]-a[k]||b.gp-a.gp||a.player.localeCompare(b.player))[0];return '<article class="fr-metric"><small>'+esc(label)+' · total</small><strong>'+(p?p[k]:"—")+'</strong>'+(p?playerLink(p):"")+'</article>'}).join("");
 const gameByEvent=new Map(t.games.map(g=>[g.event,g]));$("frPerformances").innerHTML=table(["Player","Game","PTS","REB","AST","Impact"],t.players.map(p=>({...p,score:impact(p)})).sort((a,b)=>b.score-a.score||b.pts-a.pts).slice(0,10).map(p=>tr([playerLink(p),gameLink(gameByEvent.get(p.espn_event_id),p.date),p.pts,p.reb,p.ast,fmt(p.score)])));
 const coaches=new Map();for(const g of t.games)if(g.coach){if(!coaches.has(g.coach))coaches.set(g.coach,[]);coaches.get(g.coach).push(g)}
 $("frCoaches").innerHTML=table(["Head coach","GP","W–L","Source"],[...coaches].sort((a,b)=>b[1].length-a[1].length).map(([name,gs])=>tr([esc(name),gs.length,record(gs),gs[0].coachSource&&/^https:\/\//.test(gs[0].coachSource)?'<a target="_blank" rel="noopener" href="'+esc(gs[0].coachSource)+'">Source ↗</a>':"—"])));$("frCoachCoverage").textContent=t.games.filter(g=>g.coach).length+"/"+t.games.length+" verified assignments";
 function drawGames(){
  const q=norm($("frGameSearch").value),site=$("frGameSite").value,result=$("frGameResult").value;
  const games=t.games.filter(g=>(!site||(site==="home"?g.home:!g.home))&&(!result||g.result===result)&&(!q||norm([g.date,g.arena,g.away,m.byId.get(g.homeId).name,m.byId.get(g.other).name,...m.byId.get(g.other).aliases].join(" ")).includes(q))).slice().reverse();
  $("frGameCount").textContent=games.length+" of "+t.games.length+" attended games";
  $("frGames").innerHTML=games.length?table(["Date","Opponent","Site","Result","Venue"],games.map(g=>tr([gameLink(g,g.date),link(g.other,window.CAHistoricalLogos?.name("nba",g.other,g.date,m.byId.get(g.other).name)||m.byId.get(g.other).name),g.home?"Home":"Away",esc(g.result+" "+g.pts+"–"+g.opp),esc(g.arena)]))):"<p>No games match these filters.</p>";
 }
 for(const id of ["frGameSearch","frGameSite","frGameResult"])$(id).addEventListener(id==="frGameSearch"?"input":"change",drawGames);drawGames();
 $("frPhotos").innerHTML=t.games.filter(g=>g.photo&&/^\.\/assets\/game-photos\//.test(g.photo)).slice().reverse().map(g=>'<a class="fr-photo" href="./game.html?id='+encodeURIComponent(g.id)+'"><img loading="lazy" src="'+esc(g.photo)+'" alt="'+esc(g.away+' at '+(window.CAHistoricalLogos?.name('nba',g.homeId,g.date,m.byId.get(g.homeId).name)||m.byId.get(g.homeId).name)+' · '+g.date)+'" onerror="this.hidden=true"><span>'+esc(g.date+' · '+m.byId.get(g.other).name)+'</span></a>').join("")||'<p>No archived game photos available.</p>';
}
async function run(){const load=(path,as="json")=>fetch(path,{cache:"no-store"}).then(r=>{if(!r.ok)throw Error(path+" HTTP "+r.status);return as==="text"?r.text():r.json()});try{const [meta,raw,logs,coaches,photos]=await Promise.all([load("./data/franchises.json"),load("../data/games.csv","text"),load("../data/player_boxscores_espn.json"),load("../coach-history/data/verified-assignments.json").catch(()=>({rules:[]})),load("./data/game_photos.json").catch(()=>({}))]);const m=build(meta,csv(raw),logs,coaches,photos);window.NBAFranchiseModel=m;document.querySelectorAll("[data-arena-source]").forEach(a=>a.href=meta.arenaSource);$("frCoverage").textContent=m.games.length+" attended games · "+logs.length+" player appearances · "+m.issues.length+" unresolved joins/assignments";if($("frCards"))directory(m,meta);else profile(m,meta);document.documentElement.dataset.frReady="true"}catch(e){$("frCoverage").textContent="Unable to load franchise archive: "+e.message;console.error(e)}}
window.NBAFranchises={build,csv,impact};if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",()=>{if(document.getElementById("frCoverage"))run()});
})();