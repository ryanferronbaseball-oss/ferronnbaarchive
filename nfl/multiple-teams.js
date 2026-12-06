(()=>{"use strict";
const J=window.NFLTeamJourneys,A=window.NFLArchive,$=id=>document.getElementById(id),esc=J.esc;
let qualifying=[];
const mini=(label,value)=>'<div class="journey-mini"><strong>'+esc(value)+'</strong><small>'+esc(label)+'</small></div>';
function portrait(p){return '<span class="journey-portrait" aria-hidden="true"><span class="journey-initials">'+esc(p.name.split(/\s+/).slice(0,2).map(x=>x[0]).join(""))+'</span><img loading="lazy" alt="" src="https://a.espncdn.com/i/headshots/nfl/players/full/'+encodeURIComponent(p.id)+'.png" onerror="this.remove()"></span>'}
function card(p){
 const first=p.teams[0].first.slice(0,4),last=p.teams.map(t=>t.last).sort().at(-1).slice(0,4),range=first===last?first:first+"–"+last;
 const most=p.teams.slice().sort((a,b)=>b.games.size-a.games.size||a.first.localeCompare(b.first))[0],url="./player.html?id="+encodeURIComponent(p.id);
 return '<article class="multi-card"><div class="multi-card-top"><a class="player-name" href="'+url+'">'+portrait(p)+'<span>'+esc(p.name)+'<small>'+esc(p.position||"NFL player")+'</small></span></a><span class="multi-badge">'+p.teams.length+' teams witnessed</span></div><div class="journey-card-body"><div class="journey-minis">'+mini("Games witnessed",p.games)+mini("Teams witnessed",p.teams.length)+mini("Years witnessed",range)+'</div><p class="journey-label">First witnessed appearance by team</p><div class="multi-path">'+J.journey(p.teams)+'</div><p class="journey-label">Position-specific attended-game splits</p>'+J.table(p)+'<div class="multi-card-foot"><span>Most games: '+esc(most.name)+' · '+most.games.size+'</span><a href="'+url+'">Full player profile ↗</a></div></div></article>';
}
function draw(){
 const q=$("search").value.trim().toLowerCase(),team=$("teamFilter").value,min=Number($("minTeams").value),sort=$("sort").value;
 const list=qualifying.filter(p=>p.teams.length>=min&&(!team||p.teams.some(t=>t.id===team))&&(p.name+" "+p.position+" "+p.teams.map(t=>t.name).join(" ")).toLowerCase().includes(q));
 list.sort((a,b)=>sort==="name"?a.name.localeCompare(b.name):sort==="teams"?b.teams.length-a.teams.length||b.games-a.games||a.name.localeCompare(b.name):b.games-a.games||b.teams.length-a.teams.length||a.name.localeCompare(b.name));
 $("directory").innerHTML=list.map(card).join("")||'<div class="multi-empty">No players match these filters.</div>';
 $("shown").textContent=list.length+" of "+qualifying.length+" qualifying players";
}
async function init(){
 const [data,bios]=await Promise.all([A.load(),fetch("./data/player_bios.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Bios HTTP "+r.status);return r.json()})]);
 qualifying=J.group(data.rows,data.games,bios).filter(p=>p.teams.length>=2);
 const max=Math.max(0,...qualifying.map(p=>p.teams.length));
 $("playerCount").textContent=qualifying.length;$("teamCount").textContent=qualifying.reduce((n,p)=>n+p.teams.length,0);$("gameCount").textContent=qualifying.reduce((n,p)=>n+p.games,0);$("maxTeams").textContent=max;
 $("minTeams").innerHTML=Array.from({length:Math.max(1,max-1)},(_,i)=>'<option value="'+(i+2)+'">'+(i+2)+' or more</option>').join("");
 const teams=new Map(qualifying.flatMap(p=>p.teams.map(t=>[t.id,t.name])));
 $("teamFilter").innerHTML='<option value="">All teams</option>'+[...teams].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=>'<option value="'+esc(id)+'">'+esc(name)+'</option>').join("");
 const leaders=qualifying.filter(p=>p.teams.length===max).sort((a,b)=>b.games-a.games||a.name.localeCompare(b.name));
 if(leaders.length){const p=leaders[0];$("spotlightName").textContent=leaders.length>1?leaders.length+" players tied · "+max+" teams":p.name;$("spotlightLogos").innerHTML=p.teams.map(J.logo).join("");$("spotlightLink").hidden=false;$("spotlightLink").href="./player.html?id="+encodeURIComponent(p.id);$("spotlightLink").textContent="View "+p.name+" ↗"}else $("spotlightName").textContent="No qualifying players yet";
 for(const id of ["search","minTeams","teamFilter","sort"])$(id).addEventListener(id==="search"?"input":"change",draw);
 $("resetFilters").addEventListener("click",()=>{$("search").value="";$("minTeams").value="2";$("teamFilter").value="";$("sort").value="games";draw()});draw();
}
init().catch(e=>{$("directory").innerHTML='<p class="multi-empty">Unable to load journeys: '+esc(e.message)+'</p>';$("shown").textContent="Data unavailable"});
})();