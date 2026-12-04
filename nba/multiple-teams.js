(()=>{"use strict";
const lib=window.NBAMultiTeams,$=id=>document.getElementById(id),esc=lib.esc;
let qualifying=[];
const format=n=>n.toLocaleString("en-US");
const year=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||"")?d.slice(0,4):"—";
const mini=(label,value)=>'<div class="journey-mini"><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>';
function table(teams){return '<div class="multi-table-wrap"><table class="multi-table"><thead><tr><th>Team</th><th>GP</th><th>MPG</th><th>PPG</th><th>RPG</th><th>APG</th></tr></thead><tbody>'+teams.map(t=>{const s=lib.stat(t);return '<tr><td class="team-name">'+lib.logo(t.id,t.name,t.first)+esc(t.name)+'</td><td>'+s.games+'</td><td>'+lib.fmt(s.mpg)+'</td><td>'+lib.fmt(s.ppg)+'</td><td>'+lib.fmt(s.rpg)+'</td><td>'+lib.fmt(s.apg)+'</td></tr>'}).join("")+'</tbody></table></div>';}
function card(p){
 const allRows=p.teams.flatMap(t=>t.rows),dates=allRows.map(r=>r.date).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d||"")).sort();
 const first=year(dates[0]),last=year(dates.at(-1)),range=first===last?first:first+"–"+last;
 const most=p.teams.slice().sort((a,b)=>b.rows.length-a.rows.length||a.first.localeCompare(b.first))[0];
 const profile="./player.html?id="+encodeURIComponent(p.id);
 return '<article class="multi-card"><div class="multi-card-top"><a class="player-name" href="'+profile+'">'+esc(p.name)+'</a><span class="multi-badge">'+p.teams.length+' teams witnessed</span></div><div class="journey-card-body"><div class="journey-minis">'+mini("Games witnessed",p.games)+mini("Teams witnessed",p.teams.length)+mini("Years witnessed",range)+'</div><p class="journey-label">First witnessed appearance by team</p><div class="multi-path">'+lib.journey(p.teams)+'</div><p class="journey-label">Attended-game splits</p>'+table(p.teams)+'<div class="multi-card-foot"><span>Most games: '+esc(most.name)+' · '+most.rows.length+'</span><a href="'+profile+'">Full player profile ↗</a></div></div></article>';
}
function draw(){
 const q=$("search").value.trim().toLowerCase(),sort=$("sort").value,min=Number($("minTeams")?.value||3),team=$("teamFilter")?.value||"";
 const list=qualifying.filter(p=>p.teams.length>=min&&(!team||p.teams.some(t=>t.id===team))&&(p.name+" "+p.teams.map(t=>t.name).join(" ")).toLowerCase().includes(q));
 list.sort((a,b)=>sort==="name"?a.name.localeCompare(b.name):sort==="teams"?b.teams.length-a.teams.length||b.games-a.games||a.name.localeCompare(b.name):b.games-a.games||b.teams.length-a.teams.length||a.name.localeCompare(b.name));
 $("directory").innerHTML=list.map(card).join("")||'<div class="multi-empty">No players match these filters.</div>';
 $("shown").textContent=format(list.length)+" of "+format(qualifying.length)+" qualifying players";
}
function summary(){
 const max=Math.max(0,...qualifying.map(p=>p.teams.length));
 $("playerCount").textContent=format(qualifying.length);
 $("teamCount").textContent=format(qualifying.reduce((n,p)=>n+p.teams.length,0));
 $("gameCount").textContent=format(qualifying.reduce((n,p)=>n+p.games,0));
 $("maxTeams").textContent=max||"—";
 const top=qualifying.filter(p=>p.teams.length===max).sort((a,b)=>b.games-a.games||a.name.localeCompare(b.name));
 if(top.length){const p=top[0];$("spotlightName").textContent=p.name+" · "+max+" teams"+(top.length>1?" (tied)":"");$("spotlightLogos").innerHTML=p.teams.map(t=>lib.logo(t.id,t.name,t.first)).join("");$("spotlightLink").href="./player.html?id="+encodeURIComponent(p.id);$("spotlightLink").hidden=false;}
 else $("spotlightName").textContent="No qualifying players yet";
 const teamNames=new Map();for(const p of qualifying)for(const t of p.teams){if(!teamNames.has(t.id))teamNames.set(t.id,new Set());teamNames.get(t.id).add(t.name);}
 const teamOptions=[...teamNames].map(([id,names])=>[id,[...names].sort().join(" / ")]).sort((a,b)=>a[1].localeCompare(b[1]));
 $("teamFilter").innerHTML='<option value="">All teams</option>'+teamOptions.map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join("");
 $("minTeams").innerHTML='<option value="3">3 or more</option>'+Array.from({length:Math.max(0,max-3)},(_,i)=>i+4).map(n=>'<option value="'+n+'">'+n+' or more</option>').join("");
}
fetch("../data/player_boxscores_espn.json",{cache:"no-store"})
 .then(r=>{if(!r.ok)throw Error("Unable to load verified NBA player box scores");return r.json()})
 .then(rows=>{qualifying=lib.group(rows).filter(p=>p.teams.length>=3);summary();draw()})
 .catch(err=>{$("directory").innerHTML='<p class="multi-empty">'+esc(err.message)+'</p>';$("shown").textContent="Unable to load player journeys";});
$("search").addEventListener("input",draw);
for(const id of ["sort","minTeams","teamFilter"])$(id).addEventListener("change",draw);
$("resetFilters").addEventListener("click",()=>{$("search").value="";$("minTeams").value="3";$("teamFilter").value="";$("sort").value="games";draw();});
})();