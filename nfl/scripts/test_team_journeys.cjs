const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const J=require('../team-journeys.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'../data',p),'utf8'));
const rows=read('player_stats.json'),games=read('games.json'),bios=read('player_bios.json');
const players=J.group(rows,games,bios),multi=players.filter(p=>p.teams.length>=2);
assert.equal(new Set(players.map(p=>p.id)).size,players.length);
for(const p of players){
 assert.equal(p.games,new Set(rows.filter(r=>String(r.athlete_id)===p.id).map(r=>r.game_id)).size);
 for(const t of p.teams)assert.equal(t.games.size,new Set(t.rows.map(r=>r.game_id)).size);
}
const known={
 "4360635":{teams:["TEN","WAS"],kind:"rec",values:{"REC/G":["3.0","2.0"],"REC YDS/G":["62.0","12.0"],"REC TD":["0","0"]}},
 "4426403":{teams:["IND","WAS"],kind:"db",values:{"TKL/G":["5.0","6.0"],"PD":["1","1"]}},
 "3138764":{teams:["IND","TEN"],kind:"dl",values:{"SACK":["1","1"],"QB HTS":["1","2"]}},
 "4039160":{teams:["IND","TEN"],kind:"rec",values:{"REC/G":["3.0","—"],"REC YDS/G":["72.0","—"]}}
};
for(const [id,x] of Object.entries(known)){
 const p=multi.find(p=>p.id===id);assert(p,id);assert.deepEqual(p.teams.map(t=>t.abbr),x.teams);assert.equal(J.kind(p),x.kind);assert(p.games>=2);
 const fields=new Map(J.fields(p));
 for(const [label,values] of Object.entries(x.values))assert.deepEqual(p.teams.map(t=>fields.get(label)(t)),values,id+" "+label);
 assert(J.table(p).includes("GP"));
}
const page=fs.readFileSync(path.join(__dirname,"../multiple-teams.html"),"utf8"),profile=fs.readFileSync(path.join(__dirname,"../player.html"),"utf8"),nav=fs.readFileSync(path.join(__dirname,"../assets/archive.js"),"utf8");
for(const id of ["playerCount","teamCount","gameCount","maxTeams","spotlightName","spotlightLogos","spotlightLink","minTeams","teamFilter","sort","search","resetFilters","directory","shown"])assert(page.includes('id="'+id+'"'),id);
assert(profile.includes('id="multiTeamsPanel"')&&profile.includes('J.table(p)')&&profile.includes('p.teams.length>=2'));
assert(nav.includes('["multiple-teams.html","Multiple Teams","multiple-teams"]'));
console.log("PASS:",multi.length,"multiple-team players,",multi.reduce((n,p)=>n+p.teams.length,0),"team combinations,",multi.reduce((n,p)=>n+p.games,0),"distinct attended player-games");
console.log(multi.map(p=>({name:p.name,position:p.position,teams:p.teams.map(t=>({team:t.name,games:t.games.size,record:J.record(t),stats:Object.fromEntries(J.fields(p).map(([k,f])=>[k,f(t)]))}))})));
