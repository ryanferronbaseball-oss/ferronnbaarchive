/* Shared NFL witnessed-team journeys; no career-roster-only appearances. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.NFLTeamJourneys=api})(typeof globalThis==="object"?globalThis:this,function(){
"use strict";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const valid=v=>v!==null&&v!==undefined&&String(v).trim()!==""&&Number.isFinite(Number(v));
const n=v=>valid(v)?Number(v):null;
const fm=v=>v===null||v===undefined?"—":Number.isInteger(v)?String(v):v.toFixed(1);
function group(rows,games,bios={}){
 const byGame=new Map(games.map(g=>[String(g.id),g])),players=new Map();
 for(const r of rows){
  const g=byGame.get(String(r.game_id));if(!g||!r.athlete_id||!r.team)continue;
  const side=[ "away","home"].find(k=>[g[k+"_abbr"],g[k]].includes(r.team));
  if(!side)continue;
  const id=String(r.athlete_id),tid=String(r.team_id||g[side+"_abbr"]),date=g.date;
  if(!players.has(id))players.set(id,{id,name:r.player,position:bios[id]?.position||"",teams:new Map()});
  const p=players.get(id);if(!p.teams.has(tid))p.teams.set(tid,{id:tid,abbr:g[side+"_abbr"],name:g[side],first:date,last:date,rows:[],games:new Map()});
  const t=p.teams.get(tid);if(date<t.first){t.first=date;t.name=g[side];t.abbr=g[side+"_abbr"]}if(date>t.last)t.last=date;
  t.games.set(g.id,g);t.rows.push(r);
 }
 return [...players.values()].map(p=>({...p,teams:[...p.teams.values()].sort((a,b)=>a.first.localeCompare(b.first)||a.name.localeCompare(b.name))})).map(p=>({...p,games:new Set(p.teams.flatMap(t=>[...t.games.keys()])).size}));
}
function sum(t,cat,label){
 const values=t.rows.filter(r=>r.category===cat).map(r=>n(r.stat_values[r.stat_labels.indexOf(label)]));
 return values.length&&values.every(v=>v!==null)?values.reduce((a,b)=>a+b,0):null;
}
function pair(t,cat,label){
 const values=t.rows.filter(r=>r.category===cat).map(r=>String(r.stat_values[r.stat_labels.indexOf(label)]??"").match(/^(\d+)\/(\d+)$/));
 return values.length&&values.every(Boolean)?values.reduce((a,b)=>[a[0]+Number(b[1]),a[1]+Number(b[2])],[0,0]):null;
}
const total=(cat,label)=>t=>fm(sum(t,cat,label)),avg=(cat,label)=>t=>{const v=sum(t,cat,label);return v===null?"—":(v/t.games.size).toFixed(1)};
const paired=(cat,label)=>t=>{const a=pair(t,cat,label);return a?a.join("/"):"—"};
const pct=(cat,label)=>t=>{const a=pair(t,cat,label);return a&&a[1]?(100*a[0]/a[1]).toFixed(1)+"%":"—"};
const metrics={
 qb:[["C/ATT",paired("passing","C/ATT")],["CMP%",pct("passing","C/ATT")],["PASS YDS/G",avg("passing","YDS")],["PASS TD",total("passing","TD")],["INT",total("passing","INT")],["RUSH YDS/G",avg("rushing","YDS")],["RUSH TD",total("rushing","TD")]],
 rb:[["CAR/G",avg("rushing","CAR")],["RUSH YDS/G",avg("rushing","YDS")],["RUSH TD",total("rushing","TD")],["REC/G",avg("receiving","REC")],["REC YDS/G",avg("receiving","YDS")],["REC TD",total("receiving","TD")]],
 rec:[["TGTS/G",avg("receiving","TGTS")],["REC/G",avg("receiving","REC")],["REC YDS/G",avg("receiving","YDS")],["REC TD",total("receiving","TD")]],
 dl:[["TKL/G",avg("defensive","TOT")],["SACK",total("defensive","SACKS")],["TFL",total("defensive","TFL")],["QB HTS",total("defensive","QB HTS")]],
 db:[["TKL/G",avg("defensive","TOT")],["PD",total("defensive","PD")],["INT",total("interceptions","INT")],["TFL",total("defensive","TFL")],["SACK",total("defensive","SACKS")]],
 k:[["FG",paired("kicking","FG")],["FG%",pct("kicking","FG")],["XP",paired("kicking","XP")],["PTS",total("kicking","PTS")]],
 p:[["PUNTS/G",avg("punting","NO")],["YDS/G",avg("punting","YDS")],["IN 20",total("punting","In 20")],["TB",total("punting","TB")]],
 ol:[]};
function kind(p){
 const pos=String(p.position).trim().toLowerCase(),cats=new Set(p.teams.flatMap(t=>t.rows.map(r=>r.category)));
 if(/quarterback|^qb$/.test(pos)||cats.has("passing"))return "qb";
 if(/running back|fullback|^rb$|^fb$/.test(pos))return "rb";
 if(/wide receiver|tight end|^wr$|^te$/.test(pos))return "rec";
 if(/cornerback|safety|defensive back|^cb$|^db$|^s$/.test(pos))return "db";
 if(/linebacker|defensive end|defensive tackle|defensive line|edge|^lb$|^de$|^dt$|^dl$/.test(pos))return "dl";
 if(/placekicker|^kicker$|^k$/.test(pos)||cats.has("kicking"))return "k";
 if(/punter|^p$/.test(pos)||cats.has("punting"))return "p";
 if(/offensive|long snapper|guard|center|^ol$|^ot$|^og$|^ls$/.test(pos))return "ol";
 if(cats.has("rushing"))return "rb";
 if(cats.has("receiving"))return "rec";
 if(cats.has("defensive"))return "db";
 return "ol";
}
function fields(p){
 let f=metrics[kind(p)].slice();const cats=new Set(p.teams.flatMap(t=>t.rows.map(r=>r.category)));
 if(kind(p)==="rec"&&cats.has("rushing"))f.push(["RUSH YDS/G",avg("rushing","YDS")]);
 if(kind(p)==="dl"&&cats.has("interceptions"))f.push(["INT",total("interceptions","INT")]);
 if(cats.has("kickReturns"))f.push(["KR YDS/G",avg("kickReturns","YDS")]);
 if(cats.has("puntReturns"))f.push(["PR YDS/G",avg("puntReturns","YDS")]);
 return f;
}
function logo(t){
 const mark=typeof window!=="undefined"?window.CAGameLogos?.resolve("nfl",t.name,t.first):null;
 const fallback="https://a.espncdn.com/i/teamlogos/nfl/500/"+encodeURIComponent(t.abbr.toLowerCase())+".png";
 const src=mark?.src||fallback;
 return '<img loading="lazy" src="'+esc(src)+'" alt="'+esc(t.name)+' logo" data-fallback="'+esc(fallback)+'" onerror="if(this.dataset.fallback&&this.src!==this.dataset.fallback){this.src=this.dataset.fallback;delete this.dataset.fallback}else{this.remove()}">';
}
function journey(teams){return teams.map((t,i)=>(i?'<span class="multi-arrow" aria-hidden="true">→</span>':'')+'<div class="multi-school">'+logo(t)+'<div><strong>'+esc(t.name)+'</strong><small>First seen '+esc(t.first.slice(0,4))+'</small></div></div>').join("")}
function record(t){let w=0,l=0,tie=0;for(const g of t.games.values()){let side=g.away_abbr===t.abbr?"away":"home",d=Number(g[side+"_score"])-Number(g[(side==="away"?"home":"away")+"_score"]);if(d>0)w++;else if(d<0)l++;else tie++}return w+"–"+l+(tie?"–"+tie:"")}
function table(p){
 const f=fields(p);
 return '<div class="multi-table-wrap"><table class="multi-table"><thead><tr><th>Team</th><th>GP</th><th>W–L</th>'+f.map(([label])=>'<th>'+esc(label)+'</th>').join("")+'</tr></thead><tbody>'+p.teams.map(t=>'<tr><td class="team-name">'+logo(t)+esc(t.name)+'</td><td>'+t.games.size+'</td><td>'+record(t)+'</td>'+f.map(([,calc])=>'<td>'+esc(calc(t))+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
}
return {group,kind,fields,logo,journey,table,esc,record};
});