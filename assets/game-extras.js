/* Hockey, soccer and volleyball game pages — basketball-style extras (2026-12).
   Reads the sport's own data file, finds the game shown in the score header (team names + date),
   and adds: Game leaders per team, Team stats bars (hockey), period winners (hockey), team-colored
   scoring/timeline with period/half headers, soccer lineup badges (goals, assists, cards),
   a phone team switch + short names in box scores, and a one-line Player of the Game on phones.
   Sections are placed into tabs by assets/game-tabs.js; colors come from CAGameTabs.colorsFor.
   CAGameExtras.init({sport:"nhl"|"soccer"|"college-soccer"|"college-women-soccer"|"college-volleyball"}) */
(()=>{"use strict";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text=el=>(el?.textContent||"").replace(/\s+/g," ").trim();
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/^\s*(?:#|no\.\s*)\d+\s+/,"").replace(/\s*·\s*(away|home)\s*$/,"").replace(/[^a-z0-9]+/g," ").trim();
const num=v=>v!=null&&v!==""&&Number.isFinite(Number(v));
const shortName=n=>{const w=String(n||"").trim().split(/\s+/);return w.length>1&&w[0].length>2?w[0][0]+". "+w.slice(1).join(" "):String(n||"");};
let cfg=null,data=null,game=null,colors={away:"#831738",home:"#13263a"},names={away:"",home:""},team="away";

const FILES={"nhl":["./data/games.json"],"soccer":["./data/matches.json"],"college-soccer":["./data/matches.json"],"college-women-soccer":["./data/matches.json"],"college-volleyball":["./data/matches.json","./data/player_boxscores.json"]};
async function load(){
 if(data)return data;
 const [games,extra]=await Promise.all(FILES[cfg.sport].map(f=>fetch(f,{cache:"no-store"}).then(r=>r.ok?r.json():null).catch(()=>null)));
 data={games:Array.isArray(games)?games:(games?.games||[]),extra};
 // Leader photos: fall back to the sport's portrait registry when the player has no photo elsewhere on the page.
 if(PORTRAIT_SPORTS.has(cfg.sport)){try{const r=await fetch("./data/player_portraits.json",{cache:"no-store"});if(r.ok)portraitReg=await r.json()}catch(e){}}
 return data;
}
const PORTRAIT_SPORTS=new Set(["soccer","college-soccer","college-women-soccer","college-volleyball"]);
let portraitReg={};
const regPic=href=>{const id=(/[?&]id=([^&#]+)/.exec(href||"")||[])[1];if(!id)return null;const u=portraitReg[decodeURIComponent(id)]?.url;return typeof u==="string"&&(/^https:\/\/[^\s"'<>]+$/.test(u)||/^\.\/assets\/portraits\/[\w\/.-]+$/.test(u))?u:null;};
function currentGame(){
 const sc=document.querySelector(".ca-game-scorecard");if(!sc||!data)return null;
 const t=[...sc.querySelectorAll(".ca-game-score-team")].map(text);if(t.length!==2)return null;
 const date=(/\d{4}-\d{2}-\d{2}/.exec(text(sc.querySelector(".ca-game-score-kicker")))||[])[0];
 const A=norm(t[0]),H=norm(t[1]);
 const m=data.games.filter(g=>norm(g.away)===A&&norm(g.home)===H);
 return (date&&m.find(g=>g.date===date))||m[0]||null;
}
const pageLinks=()=>{const map=new Map();for(const a of document.querySelectorAll('main a[href*="player.html?id="]')){const k=norm(a.textContent);if(k&&!map.has(k))map.set(k,a.getAttribute("href"));}return map;};
const pagePics=()=>{const map=new Map();for(const img of document.querySelectorAll('main a[href*="player.html?id="] img')){const href=img.closest("a").getAttribute("href");if(img.getAttribute("src")&&!map.has(href))map.set(href,img.getAttribute("src"));}return map;};

/* ---------- Leaders ---------- */
function leadersHtml(cats){
 const tieNote=(L,v,p,nm)=>{const o=L.filter(x=>x!==p&&v(x)!=null&&Number(v(x))===Number(v(p))).map(nm);return o.length?'<span class="gl-tie">Tied with '+esc(o.slice(0,2).join(", "))+(o.length>2?" +"+(o.length-2):"")+'</span>':"";};
 const links=pageLinks(),pics=pagePics();
 const initials=n=>String(n).trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
 const cell=(p,c,side,L)=>{if(!p)return '<div class="fb-gl-player fb-gl-'+side+' is-empty"><span>—</span></div>';
  const href=links.get(norm(p.name))||"#",pic=pics.get(href)||regPic(href);
  return '<div class="fb-gl-player fb-gl-'+side+'"><a class="fb-gl-pic gx-pic" href="'+esc(href)+'" aria-label="View '+esc(p.name)+'">'+(pic?'<img src="'+esc(pic)+'" alt="" loading="lazy" onerror="this.remove()">':'')+'<span>'+esc(initials(p.name))+'</span></a><div class="fb-gl-copy"><strong class="fb-gl-num">'+esc(c.show?c.show(p):c.v(p))+'<small> '+c.abbr+'</small></strong><a class="player-link fb-gl-name" href="'+esc(href)+'">'+esc(p.name)+'</a><span class="fb-gl-line">'+esc(c.line?c.line(p):"")+'</span>'+tieNote(L||[],x=>num(c.v(x))?c.v(x):null,p,x=>x.name)+'</div></div>';};
 const best=(list,c)=>{const L=list.filter(p=>num(c.v(p)));if(!L.length)return null;const top=L.slice().sort((a,b)=>c.v(b)-c.v(a)||String(a.name).localeCompare(String(b.name)))[0];return c.v(top)>0?top:null;};
 const rows=cats.map(c=>[c,best(c.away,c),best(c.home,c)]).filter(([,a,h])=>a||h);
 if(!rows.length)return "";
 return '<h2>Game leaders</h2><div class="fb-gl-heads"><strong style="--c:'+colors.away+'">'+esc(names.away)+'</strong><span></span><strong style="--c:'+colors.home+'">'+esc(names.home)+'</strong></div>'
  +rows.map(([c,a,h])=>'<div class="fb-gl-row">'+cell(a,c,"a",c.away)+'<div class="fb-gl-cat">'+c.label+'</div>'+cell(h,c,"h",c.home)+'</div>').join("");
}
function teamStatsHtml(rows,note){
 if(rows.length<3)return "";
 const row=r=>{const a=Number(r.a)||0,h=Number(r.h)||0,t=a+h,aw=t>0?Math.round(1000*a/t)/10:50;
  const better=r.mode==="neutral"||a===h?"":r.mode==="low"?(a<h?"a":"h"):(a>h?"a":"h");
  return '<div class="fb-ts-row"><div class="fb-ts-vals"><span class="'+(better==="a"?"is-better":"")+'">'+esc(r.fa??r.a)+'</span><span class="fb-ts-label">'+r.lab+'</span><span class="'+(better==="h"?"is-better":"")+'">'+esc(r.fh??r.h)+'</span></div><div class="fb-ts-bar"><i class="'+(better==="a"||r.mode==="neutral"?"is-better":"")+'" style="width:'+aw+'%;--c:'+colors.away+'"></i><i class="'+(better==="h"||r.mode==="neutral"?"is-better":"")+'" style="width:'+(100-aw)+'%;--c:'+colors.home+'"></i></div></div>';};
 return '<h2>Team stats</h2><div class="fb-ts-head"><strong style="--c:'+colors.away+'">'+esc(names.away)+'</strong><strong style="--c:'+colors.home+'">'+esc(names.home)+'</strong></div>'+rows.map(row).join("")+(note?'<p class="note">'+esc(note)+'</p>':'');
}

/* ---------- Sport adapters ---------- */
const ADAPT={
 nhl:g=>{
  const side=t=>norm(t)===norm(g.away)?"away":norm(t)===norm(g.home)?"home":null;
  const sk=s=>(g.players||[]).filter(p=>p.skater&&side(p.team)===s).map(p=>({name:p.name,...p.skater}));
  const gl=s=>(g.players||[]).filter(p=>p.goalie&&side(p.team)===s).map(p=>({name:p.name,...p.goalie}));
  const line=p=>[p.goals+" G",p.assists+" A",p.shots_on_goal+" SOG"].join(" · ");
  const cats=[
   {label:"Goals",abbr:"G",v:p=>p.goals,line,away:sk("away"),home:sk("home")},
   {label:"Assists",abbr:"A",v:p=>p.assists,line,away:sk("away"),home:sk("home")},
   {label:"Points",abbr:"PTS",v:p=>p.points,line,away:sk("away"),home:sk("home")},
   {label:"Shots",abbr:"SOG",v:p=>p.shots_on_goal,line:p=>p.minutes+" TOI",away:sk("away"),home:sk("home")},
   {label:"Saves",abbr:"SV",v:p=>p.saves,line:p=>p.shots_against+" SA · "+(num(p.save_pct)?Number(p.save_pct).toFixed(3).replace(/^0/,""):"—")+" SV%",away:gl("away"),home:gl("home")}];
  const ts=g.team_stats||{},A=ts.away||{},H=ts.home||{},rows=[];
  const add=(lab,k,mode)=>{if(num(A[k])&&num(H[k]))rows.push({lab,a:A[k],h:H[k],mode});};
  add("Shots on goal","shots_on_goal");
  if(num(A.power_play_goals)&&num(A.power_play_chances)&&num(H.power_play_goals)&&num(H.power_play_chances))rows.push({lab:"Power play",a:A.power_play_goals,h:H.power_play_goals,fa:A.power_play_goals+"/"+A.power_play_chances,fh:H.power_play_goals+"/"+H.power_play_chances});
  add("Faceoffs won","faceoff_wins");add("Hits","hits","neutral");add("Blocked shots","blocked_shots");add("Takeaways","takeaways");add("Giveaways","giveaways","low");add("Penalty minutes","penalty_minutes","low");
  return {cats,team:rows,note:"Official team totals from the NHL game summary."};
 },
 soccer:g=>{
  // goals and assists come from the verified match events (own goals excluded); shots from player lines
  const ev={};const bump=(n,k,t)=>{const key=norm(n);if(!key)return;ev[key]=ev[key]||{g:0,a:0,team:t};ev[key][k]++;};
  for(const e of g.events||[]){if(e.type==="goal"||e.type==="penalty_goal"){bump(e.player,"g",e.team);if(e.assist)bump(e.assist,"a",e.team);}}
  const ps=(g.player_stats||[]).map(p=>({...p,goals:ev[norm(p.name)]?.g||0,assists:ev[norm(p.name)]?.a||0})),by=s=>ps.filter(p=>p.team===g[s+"_abbr"]);
  const gk=s=>{const roster=new Set([...(g[s+"_starters"]||[]),...(g[s+"_subs_used"]||[])].map(norm));return (g.goalkeepers||[]).filter(k=>roster.has(norm(k.name)));};
  const line=p=>[num(p.goals)?p.goals+" G":null,num(p.assists)?p.assists+" A":null,num(p.shots)?p.shots+" SH":null].filter(Boolean).join(" · ");
  const sot=p=>num(p.shots_on_target)?p.shots_on_target:null;
  const cats=[
   {label:"Goals",abbr:"G",v:p=>p.goals,line,away:by("away"),home:by("home")},
   {label:"Assists",abbr:"A",v:p=>p.assists,line,away:by("away"),home:by("home")},
   {label:"Shots",abbr:"SH",v:p=>p.shots,line:p=>(sot(p)!=null?sot(p)+" on target":""),away:by("away"),home:by("home")},
   {label:"Saves",abbr:"SV",v:p=>p.saves,line:p=>p.goals_allowed+" GA",away:gk("away"),home:gk("home")}];
  return {cats,team:[]};
 },
 "college-volleyball":g=>{
  const rows=(data.extra||[]).filter(r=>r.game_id===g.id);
  const by=s=>rows.filter(r=>norm(r.team)===norm(g[s])).map(r=>({name:r.player,...r,tb:num(r.bs)&&num(r.ba)?Number(r.bs)+0.5*Number(r.ba):null}));
  const line=p=>[p.k+" K",p.dig+" DIG",p.pts+" PTS"].join(" · ");
  const c=(label,abbr,v,l)=>({label,abbr,v,line:l||line,away:by("away"),home:by("home")});
  return {cats:[c("Kills","K",p=>p.k,p=>p.e+" E · "+p.ta+" TA"),c("Assists","AST",p=>p.ast),c("Digs","DIG",p=>p.dig),c("Blocks","TB",p=>p.tb,p=>p.bs+" BS · "+p.ba+" BA"),c("Aces","SA",p=>p.sa),c("Points","PTS",p=>p.pts)],team:[]};
 }
};
ADAPT["college-soccer"]=ADAPT.soccer;
ADAPT["college-women-soccer"]=ADAPT.soccer;

/* ---------- Soccer player stats table ---------- */
function soccerPlayerStats(g){
 const ps=g.player_stats||[];if(!ps.length)return "";
 const ev={};const bump=(n,k)=>{const key=norm(n);if(!key)return;ev[key]=ev[key]||{g:0,a:0,y:0,r:0};ev[key][k]++;};
 for(const e of g.events||[]){if(e.type==="goal"||e.type==="penalty_goal"){bump(e.player,"g");if(e.assist)bump(e.assist,"a");}if(e.type==="yellow")bump(e.player,"y");if(e.type==="red")bump(e.player,"r");}
 const cols=[["POS",p=>p.position],["MIN",p=>p.minutes],["G",p=>ev[norm(p.name)]?.g||0],["A",p=>ev[norm(p.name)]?.a||0],["SH",p=>p.shots],["SOT",p=>p.shots_on_target],["FC",p=>p.fouls_committed],["OFF",p=>p.offsides],["YC",p=>ev[norm(p.name)]?.y||0],["RC",p=>ev[norm(p.name)]?.r||0]]
  .filter(([l,f])=>["G","A","YC","RC"].includes(l)||ps.some(p=>f(p)!=null&&f(p)!==""));
 const links=pageLinks();
 const team=side=>{
  const abbr=g[side+"_abbr"],order=[...(g[side+"_starters"]||[]),...(g[side+"_subs_used"]||[])].map(norm);
  const rows=ps.filter(p=>p.team===abbr).sort((a,b)=>{const ia=order.indexOf(norm(a.name)),ib=order.indexOf(norm(b.name));return (ia<0?999:ia)-(ib<0?999:ib);});
  if(!rows.length)return "";
  const starters=new Set((g[side+"_starters"]||[]).map(norm));
  const tr=p=>'<tr><td class="name">'+(links.get(norm(p.name))?'<a class="player-link" href="'+esc(links.get(norm(p.name)))+'">'+esc(p.name)+'</a>':esc(p.name))+(starters.size&&!starters.has(norm(p.name))?' <small class="gx-sub">sub</small>':'')+'</td>'+cols.map(([l,f])=>{const v=f(p);return '<td class="'+(["G","A","SH","SOT"].includes(l)?"fb-key":"")+'">'+(v==null||v===""?"—":esc(v))+'</td>';}).join("")+'</tr>';
  return '<div class="gx-team-box"><h3>'+esc(g[side])+'</h3><div class="table-wrap"><table><thead><tr><th>Player</th>'+cols.map(([l])=>'<th class="'+(["G","A","SH","SOT"].includes(l)?"fb-key":"")+'">'+l+'</th>').join("")+'</tr></thead><tbody>'+rows.map(tr).join("")+'</tbody></table></div></div>';
 };
 const body=team("away")+team("home");if(!body)return "";
 return '<h2>Player stats</h2>'+body+'<p class="note">Goals, assists and cards come from the verified match events. Minutes, shots, fouls and offsides come from each player\'s verified line; — means the value was not available in the sources.</p>';
}

/* ---------- Page pieces ---------- */
function section(id,html,paneKey,afterSel){
 let s=document.getElementById(id);
 if(!s){s=document.createElement("section");s.id=id;s.className="panel gx-panel";
  const pane=document.querySelector('#gtTabsWrap .gt-pane[data-gpane="'+paneKey+'"]'),after=afterSel&&document.querySelector(afterSel);
  if(pane&&after&&pane.contains(after))after.after(s);else if(pane)pane.prepend(s);else if(after)after.after(s);else{const sc=document.querySelector(".ca-game-scorecard"),scope=sc?.parentElement||document.querySelector("main");
   const stand=[...scope.children].find(c=>/^standout performances/i.test(text(c.querySelector(":scope > h2"))));
   const stop=[...scope.children].find(c=>c.matches(".vb-pagination,nav.vb-pagination,footer,.nextprev"));
   if(stand)stand.after(s);else if(stop)stop.before(s);else scope.append(s);}}
 const content=html||'<h2>'+({gxTeamStats:"Team stats",gxPlayerStats:"Player stats"}[id]||"Game leaders")+'</h2>';
 if(s.innerHTML!==content)s.innerHTML=content;
 if(s.hidden!==!html)s.hidden=!html;
 return s;
}
function periods(){
 const t=document.querySelector(".nhl-game-scoreboard table");if(!t||t.dataset.gx)return;t.dataset.gx="1";
 const head=[...t.tHead.rows[0].cells].map(text),rows=[...t.tBodies[0].rows];if(rows.length!==2)return;
 rows.forEach((r,i)=>{r.cells[0].insertAdjacentHTML("afterbegin",'<span class="fb-dot" style="--c:'+(i?colors.home:colors.away)+'"></span>');});
 head.forEach((h,j)=>{if(j===0)return;const a=Number(text(rows[0].cells[j])),b=Number(text(rows[1].cells[j]));if(!Number.isFinite(a)||!Number.isFinite(b)||a===b)return;
  if(/^total$/i.test(h))rows[a>b?0:1].classList.add("fb-q-winner");else if(/^(\d+(st|nd|rd|th)|ot|so)$/i.test(h))rows[a>b?0:1].cells[j].classList.add("fb-q-win");});
}
function sideOf(t){const n=norm(t);if(!n)return null;if(n===norm(names.away)||n===norm(game?.away_abbr)||n===norm(game?.away))return "away";if(n===norm(names.home)||n===norm(game?.home_abbr)||n===norm(game?.home))return "home";return null;}
function scoring(){
 // hockey goals
 let last=null;
 for(const p of document.querySelectorAll(".nhl-game-play")){
  if(p.dataset.gx)continue;p.dataset.gx="1";
  const per=text(p.querySelector(".nhl-game-play-time")).match(/^(P\d|OT|SO)/)?.[1];
  const team=text(p.querySelector(".nhl-game-play-detail")).split(" · ")[0],s=sideOf(team);
  if(s){p.classList.add("fb-play");p.style.setProperty("--c",colors[s]);}
 }
 for(const list of document.querySelectorAll(".nhl-game-play-list")){
  if(list.dataset.gxh)continue;list.dataset.gxh="1";last=null;
  for(const p of [...list.querySelectorAll(":scope > .nhl-game-play")]){const per=text(p.querySelector(".nhl-game-play-time")).match(/^(P\d|OT|SO)/)?.[1];
   if(per&&per!==last){p.insertAdjacentHTML("beforebegin",'<div class="fb-quarter-head">'+({P1:"1st period",P2:"2nd period",P3:"3rd period",OT:"Overtime",SO:"Shootout"}[per]||per)+'</div>');last=per;}}
 }
 // hockey penalties: team dot
 for(const tr of document.querySelectorAll(".nhl-game-section table tbody tr")){
  if(tr.dataset.gx)continue;tr.dataset.gx="1";
  const cells=[...tr.cells],ti=[...(tr.closest("table").tHead?.rows[0]?.cells||[])].findIndex(c=>/^team$/i.test(text(c)));if(ti<0)continue;
  const s=sideOf(text(cells[ti]));if(s)cells[ti].insertAdjacentHTML("afterbegin",'<span class="fb-dot" style="--c:'+colors[s]+'"></span>');
 }
 // soccer goals + timeline
 for(const sec of document.querySelectorAll(".soccer-panel")){
  const h=text(sec.querySelector(":scope > h2"));if(!/^goals|match timeline/i.test(h)||sec.dataset.gx)continue;sec.dataset.gx="1";
  let half=null;
  for(const ev of [...sec.querySelectorAll(":scope > .soccer-event")]){
   const s=sideOf(text(ev.querySelector("b")).split(" · ")[0]);if(s){ev.classList.add("gx-event");ev.style.setProperty("--c",colors[s]);}
   if(/timeline/i.test(h)){const m=text(ev.querySelector(".time")).replace(/['’]/g,""),base=Number(m.split("+")[0]);
    const label=!Number.isFinite(base)?null:base<=45?"First half":base<=90?"Second half":"Extra time";
    if(label&&label!==half){ev.insertAdjacentHTML("beforebegin",'<div class="fb-quarter-head">'+label+'</div>');half=label;}}
  }
 }
}
function lineupBadges(){
 if(!game||!/soccer/.test(cfg.sport))return;
 const tally=new Map(),add=(n,k)=>{const key=norm(n);if(!key)return;const t=tally.get(key)||{g:0,a:0,y:0,r:0,og:0};t[k]++;tally.set(key,t);};
 for(const e of game.events||[]){if(e.type==="goal"||e.type==="penalty_goal")add(e.player,"g");if(e.type==="own_goal")add(e.player,"og");if(e.assist)add(e.assist,"a");if(e.type==="yellow")add(e.player,"y");if(e.type==="red")add(e.player,"r");}
 for(const a of document.querySelectorAll(".soccer-lineup li > a")){
  const li=a.parentElement;if(li.querySelector(".gx-badges"))continue;const t=tally.get(norm(a.textContent));if(!t)continue;
  const b=[];if(t.g)b.push('<span class="gx-b gx-goal" title="Goal">⚽'+(t.g>1?"×"+t.g:"")+'</span>');if(t.og)b.push('<span class="gx-b gx-og" title="Own goal">OG</span>');if(t.a)b.push('<span class="gx-b gx-ast" title="Assist">A'+(t.a>1?"×"+t.a:"")+'</span>');if(t.y)b.push('<span class="gx-b gx-yel" title="Yellow card"></span>');if(t.r)b.push('<span class="gx-b gx-red" title="Red card"></span>');
  if(b.length)li.insertAdjacentHTML("beforeend",'<span class="gx-badges">'+b.join("")+'</span>');
 }
}
function boxScore(){
 const boxes=[...document.querySelectorAll(".nhl-game-team-box,.vb-box-panel,.gx-team-box")];
 for(const b of boxes){if(b.dataset.gxside)continue;const h=b.querySelector("h3");const s=sideOf(text(h).replace(/\s*·\s*(away|home)\s*$/i,""));if(s)b.dataset.gxside=s;}
 const first=boxes.find(b=>b.dataset.gxside);
 if(first&&!document.getElementById("gxTeamSwitch")){
  const anchor=document.getElementById("nhl-game-stat-tabs")||first;
  const html='<div class="fb-team-switch" id="gxTeamSwitch" role="group" aria-label="Choose team"><button type="button" data-gxteam="away"></button><button type="button" data-gxteam="home"></button></div>';
  if(anchor===first)first.insertAdjacentHTML("beforebegin",html);else anchor.insertAdjacentHTML("afterend",html);
 }
 const sw=document.getElementById("gxTeamSwitch");
 if(sw)for(const [k,v] of [["away",names.away],["home",names.home]]){const b=sw.querySelector('[data-gxteam="'+k+'"]');const lab=String(v).replace(/^\s*#\d+\s+/,"");if(b.textContent!==lab)b.textContent=lab;}
 const KEY={nhl:["G","A","PTS","SOG","SV","SV%"],vb:["K","PTS","DIG","AST","SA"]},SEC={nhl:["PIM","TOI","POS"],vb:["E","SE","BE","BHE","RE","TA","SP"]};
 const kind=cfg.sport==="nhl"?"nhl":"vb";
 for(const t of document.querySelectorAll(".nhl-game-team-box table,.vb-box-panel table,#nhl-game-box table,.gx-team-box table")){
  if(t.dataset.gx)continue;t.dataset.gx="1";
  const head=[...(t.tHead?.rows[0]?.cells||[])].map(c=>text(c).toUpperCase());
  for(const r of [t.tHead.rows[0],...t.tBodies[0].rows])[...r.cells].forEach((c,i)=>{if(KEY[kind].includes(head[i]))c.classList.add("fb-key");else if(SEC[kind].includes(head[i]))c.classList.add("fb-sec");});
  for(const a of t.querySelectorAll("tbody td:first-child a")){if(a.querySelector(".fb-n-full"))continue;const full=text(a),s=shortName(full);if(s!==full)a.innerHTML='<span class="fb-n-full">'+esc(full)+'</span><span class="fb-n-short" aria-hidden="true">'+esc(s)+'</span>';}
 }
 if(document.body.dataset.gxteam!==team)document.body.dataset.gxteam=team;
 document.querySelectorAll("[data-gxteam]").forEach(b=>{const on=b.dataset.gxteam===team;if(b.classList.contains("is-active")!==on)b.classList.toggle("is-active",on);});
}
function pogLine(){
 const pog=document.querySelector(".nhl-game-pog");if(!pog||pog.querySelector(".pog-line"))return;
 const vals=[...pog.querySelectorAll(".nhl-game-pog-stat")].map(c=>[text(c.querySelector("span")),text(c.querySelector("strong"))]).filter(([,v])=>v&&v!=="0");
 if(!vals.length)return;
 const d=document.createElement("div");d.className="pog-line";d.innerHTML=vals.map(([l,v])=>'<span>'+esc(v+" "+l)+'</span>').join('<i aria-hidden="true"> · </i>');
 pog.querySelector(".nhl-game-pog-stats")?.after(d);
}
function run(){
 if(!data)return;
 const g=currentGame();if(!g)return;
 const changed=g!==game||!document.getElementById("gxLeaders")||(/soccer/.test(cfg.sport)&&!document.getElementById("gxPlayerStats"));game=g;
 const sc=document.querySelector(".ca-game-scorecard");
 const t=[...sc.querySelectorAll(".ca-game-score-team")].map(text);names={away:t[0],home:t[1]};
 colors=window.CAGameTabs?.colorsFor?window.CAGameTabs.colorsFor(names.away,names.home):colors;
 if(changed){
  const info=ADAPT[cfg.sport](g);
  const L=document.getElementById("gxLeaders");if(L)delete L.dataset.game;
  section("gxLeaders",leadersHtml(info.cats),"leaders",".ca-detail-award,#playerOfGame,.soccer-potm").dataset.game=g.id;
  if(/soccer/.test(cfg.sport)){const lineup=[...document.querySelectorAll(".soccer-panel")].find(x=>/lineups/i.test(text(x.querySelector(":scope > h2"))));const ps=section("gxPlayerStats",soccerPlayerStats(g),"box",lineup?"#"+(lineup.id||(lineup.id="gxLineupPanel")):null);if(ps)ps.dataset.game=g.id;}
  if(info.team.length)section("gxTeamStats",teamStatsHtml(info.team,info.note),"stats",".ca-detail-award,#playerOfGame");
  else{const s=document.getElementById("gxTeamStats");if(s&&!s.hidden)s.hidden=true;}
  // volleyball: per-team leaders replace the six standout cards
  if(cfg.sport==="college-volleyball")for(const s of document.querySelectorAll(".soccer-panel")){if(/^standout performances/i.test(text(s.querySelector(":scope > h2")))&&!s.hidden)s.hidden=true;}
 }
 periods();scoring();lineupBadges();boxScore();pogLine();
}
function init(config){
 cfg=config;
 try{team=sessionStorage.getItem("caGX:"+cfg.sport)||"away";}catch(e){}
 const start=async()=>{
  await load();
  let timer=null;
  new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(run,90);}).observe(document.querySelector("main")||document.body,{childList:true,subtree:true});
  run();
 };
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
 document.addEventListener("click",e=>{const b=e.target.closest("[data-gxteam]");if(!b)return;team=b.dataset.gxteam;try{sessionStorage.setItem("caGX:"+cfg.sport,team);}catch(x){}boxScore();});
}
window.CAGameExtras={init};
})();
