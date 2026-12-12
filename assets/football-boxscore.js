/* Football game pages (NFL + college football) — basketball-style extras (2026-12).
   The page fires  document.dispatchEvent(new CustomEvent("ca:football-game",{detail:{g,rows,portrait}}))
   after rendering a game: g {id, away, home, away_abbr, home_abbr, verification}; rows = that game's
   player rows ({team, athlete_id, player, category, stat_keys, stat_values}).
   Adds: Team stats (comparison bars), Game leaders (offense + defense, per team), quarter winners,
   team-colored box score labels + phone team switch, grouped scoring plays, and a one-line
   Player of the Game on phones. Sections are placed into tabs by assets/game-tabs.js. */
(()=>{"use strict";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text=el=>(el?.textContent||"").replace(/\s+/g," ").trim();
const shortName=n=>{const w=String(n||"").trim().split(/\s+/);return w.length>1&&w[0].length>2?w[0][0]+". "+w.slice(1).join(" "):String(n||"");};
let cur=null,colors={away:"#831738",home:"#13263a"},team="away";
try{team=sessionStorage.getItem("caFB:team")||"away";}catch(e){}

const raw=(r,key)=>{const i=(r.stat_keys||[]).indexOf(key);return i<0?null:r.stat_values[i];};
const n=(r,key)=>{const v=raw(r,key);if(v==null||v==="")return null;const x=Number(String(v).replace(/,/g,""));return Number.isFinite(x)?x:null;};
const pairN=(r,key,i)=>{const v=raw(r,key);if(v==null)return null;const p=String(v).split(/[\/-]/);const x=Number(p[i]);return Number.isFinite(x)?x:null;};
const of=(abbr,cat)=>(cur.rows||[]).filter(r=>r.team===abbr&&r.category===cat);
const sum=(L,f)=>L.reduce((s,r)=>s+(f(r)||0),0);

/* ---------- Team stats ---------- */
function teamStats(){
 const g=cur.g;if(g.verification==="partial_player_boxscore")return "";
 const A=g.away_abbr,H=g.home_abbr;
 const has=cat=>of(A,cat).length>0&&of(H,cat).length>0;
 const out=[];
 const add=(lab,a,h,mode,fa,fh)=>out.push({lab,a,h,mode,fa:fa??a,fh:fh??h});
 if(has("passing")){
  const cmp=t=>sum(of(t,"passing"),r=>pairN(r,"completions/passingAttempts",0)),att=t=>sum(of(t,"passing"),r=>pairN(r,"completions/passingAttempts",1));
  const py=t=>sum(of(t,"passing"),r=>n(r,"passingYards"));
  if(has("rushing")){const ry=t=>sum(of(t,"rushing"),r=>n(r,"rushingYards"));add("Total yards",py(A)+ry(A),py(H)+ry(H));}
  add("Passing yards",py(A),py(H));
  add("Completions",cmp(A),cmp(H),"",cmp(A)+"/"+att(A),cmp(H)+"/"+att(H));
 }
 if(has("rushing")){add("Rushing yards",sum(of(A,"rushing"),r=>n(r,"rushingYards")),sum(of(H,"rushing"),r=>n(r,"rushingYards")));
  add("Rushing attempts",sum(of(A,"rushing"),r=>n(r,"rushingAttempts")),sum(of(H,"rushing"),r=>n(r,"rushingAttempts")),"neutral");}
 if(has("passing")&&has("rushing")){const td=t=>sum(of(t,"passing"),r=>n(r,"passingTouchdowns"))+sum(of(t,"rushing"),r=>n(r,"rushingTouchdowns"));add("Offensive touchdowns",td(A),td(H));}
 if(has("passing")){
  const ints=t=>sum(of(t,"passing"),r=>n(r,"interceptions")),fl=t=>sum(of(t,"fumbles"),r=>n(r,"fumblesLost"));
  add("Turnovers",ints(A)+fl(A),ints(H)+fl(H),"low");
  add("Sacks allowed",sum(of(A,"passing"),r=>pairN(r,"sacks-sackYardsLost",0)),sum(of(H,"passing"),r=>pairN(r,"sacks-sackYardsLost",0)),"low");
 }
 if(has("defensive")){add("Sacks",sum(of(A,"defensive"),r=>n(r,"sacks")),sum(of(H,"defensive"),r=>n(r,"sacks")));
  add("Tackles for loss",sum(of(A,"defensive"),r=>n(r,"tacklesForLoss")),sum(of(H,"defensive"),r=>n(r,"tacklesForLoss")));}
 if(has("kicking")){const fg=(t,i)=>sum(of(t,"kicking"),r=>pairN(r,"fieldGoalsMade/fieldGoalAttempts",i));add("Field goals",fg(A,0),fg(H,0),"",fg(A,0)+"/"+fg(A,1),fg(H,0)+"/"+fg(H,1));}
 const ret=t=>sum(of(t,"kickReturns"),r=>n(r,"kickReturnYards"))+sum(of(t,"puntReturns"),r=>n(r,"puntReturnYards"));
 if(of(A,"kickReturns").length+of(A,"puntReturns").length&&of(H,"kickReturns").length+of(H,"puntReturns").length)add("Return yards",ret(A),ret(H));
 if(out.length<3)return "";
 const row=r=>{const a=Number(r.a)||0,h=Number(r.h)||0,t=a+h,aw=t>0?Math.round(1000*a/t)/10:50;
  const better=r.mode==="neutral"||a===h?"":r.mode==="low"?(a<h?"a":"h"):(a>h?"a":"h");
  return '<div class="fb-ts-row"><div class="fb-ts-vals"><span class="'+(better==="a"?"is-better":"")+'">'+esc(r.fa)+'</span><span class="fb-ts-label">'+r.lab+'</span><span class="'+(better==="h"?"is-better":"")+'">'+esc(r.fh)+'</span></div><div class="fb-ts-bar"><i class="'+(better==="a"||r.mode==="neutral"?"is-better":"")+'" style="width:'+aw+'%;--c:'+colors.away+'"></i><i class="'+(better==="h"||r.mode==="neutral"?"is-better":"")+'" style="width:'+(100-aw)+'%;--c:'+colors.home+'"></i></div></div>';};
 return '<h2>Team stats</h2><div class="fb-ts-head"><strong style="--c:'+colors.away+'">'+esc(A)+'</strong><strong style="--c:'+colors.home+'">'+esc(H)+'</strong></div>'+out.map(row).join("")+'<p class="note">Totals of the official player lines. Passing yards are before sack losses.</p>';
}

/* ---------- Game leaders ---------- */
function leaders(){
 const tieNote=(L,v,p,nm)=>{const o=L.filter(x=>x!==p&&v(x)!=null&&Number(v(x))===Number(v(p))).map(nm);return o.length?'<span class="gl-tie">Tied with '+esc(o.slice(0,2).join(", "))+(o.length>2?" +"+(o.length-2):"")+'</span>':"";};
 const g=cur.g,A=g.away_abbr,H=g.home_abbr;
 const best=(t,cat,key,min=1)=>{const L=of(t,cat).filter(r=>n(r,key)!=null);if(!L.length)return null;const b=L.slice().sort((x,y)=>n(y,key)-n(x,key)||String(x.player).localeCompare(String(y.player)))[0];return n(b,key)>=min?b:null;};
 const lines={
  passing:r=>[raw(r,"completions/passingAttempts"),n(r,"passingTouchdowns")+" TD",n(r,"interceptions")+" INT"],
  rushing:r=>[n(r,"rushingAttempts")+" CAR",n(r,"rushingTouchdowns")+" TD"],
  receiving:r=>[n(r,"receptions")+" REC",n(r,"receivingTouchdowns")+" TD"],
  tackles:r=>[n(r,"soloTackles")+" SOLO",n(r,"sacks")+" SACK"],
  sacks:r=>[n(r,"totalTackles")+" TOT",n(r,"tacklesForLoss")+" TFL"],
  ints:r=>[n(r,"interceptionYards")+" YDS",n(r,"interceptionTouchdowns")+" TD"]
 };
 const cats=[["Passing","passing","passingYards","YDS","passing",1],["Rushing","rushing","rushingYards","YDS","rushing",1],["Receiving","receiving","receivingYards","YDS","receiving",1],
  ["Tackles","defensive","totalTackles","TOT","tackles",1],["Sacks","defensive","sacks","SACK","sacks",0.5],["Interceptions","interceptions","interceptions","INT","ints",1]];
 const url=r=>"./player.html?id="+encodeURIComponent(r.athlete_id);
 const cell=(r,c,side,t)=>{if(!r)return '<div class="fb-gl-player fb-gl-'+side+' is-empty"><span>—</span></div>';
  const pic=cur.portrait?cur.portrait(r.athlete_id,r.player):'';
  return '<div class="fb-gl-player fb-gl-'+side+'"><a class="fb-gl-pic" href="'+esc(url(r))+'" aria-label="View '+esc(r.player)+'">'+pic+'</a><div class="fb-gl-copy"><strong class="fb-gl-num">'+esc(raw(r,c[2]))+'<small> '+c[3]+'</small></strong><a class="player-link fb-gl-name" href="'+esc(url(r))+'">'+esc(r.player)+'</a><span class="fb-gl-line">'+esc(lines[c[4]](r).filter(x=>x!=null&&!/^null/.test(String(x))).join(" · "))+'</span>'+tieNote(of(t,c[1]),x=>n(x,c[2]),r,x=>x.player)+'</div></div>';};
 const rows=cats.map(c=>[c,best(A,c[1],c[2],c[5]),best(H,c[1],c[2],c[5])]).filter(([,a,h])=>a||h);
 if(!rows.length)return "";
 return '<h2>Game leaders</h2><div class="fb-gl-heads"><strong style="--c:'+colors.away+'">'+esc(A)+'</strong><span></span><strong style="--c:'+colors.home+'">'+esc(H)+'</strong></div>'
  +rows.map(([c,a,h])=>'<div class="fb-gl-row">'+cell(a,c,"a",A)+'<div class="fb-gl-cat">'+c[0]+'</div>'+cell(h,c,"h",H)+'</div>').join("")
  +(g.verification==="partial_player_boxscore"?'<p class="note">Partial historical box score: leaders come from the verified player lines only.</p>':'');
}

/* ---------- Page pieces ---------- */
function section(id,html,afterSel,paneKey){
 let s=document.getElementById(id);
 if(!s){s=document.createElement("section");s.id=id;s.className="panel "+id.replace(/^fb/,"fb-").toLowerCase();
  const pane=document.querySelector('#gtTabsWrap .gt-pane[data-gpane="'+paneKey+'"]');
  const after=document.querySelector(afterSel);
  if(paneKey==="leaders"&&after)after.after(s);else if(pane)pane.prepend(s);else if(after)after.after(s);else return null;}
 s.innerHTML=html||'<h2>'+(id==="fbTeamStats"?"Team stats":"Game leaders")+'</h2>';s.hidden=!html;return s;
}
function quarters(){
 const t=document.querySelector("#scoreboard table.quarters");if(!t||t.dataset.fb)return;t.dataset.fb="1";
 const rows=[...t.tBodies[0].rows];if(rows.length!==2)return;
 const cells=rows.map(r=>[...r.cells]);const last=cells[0].length-1;
 rows.forEach((r,i)=>{r.cells[0].innerHTML='<span class="fb-dot" style="--c:'+(i?colors.home:colors.away)+'"></span>'+esc(text(r.cells[0]));});
 for(let j=1;j<=last;j++){const a=Number(text(cells[0][j])),b=Number(text(cells[1][j]));if(!Number.isFinite(a)||!Number.isFinite(b)||a===b)continue;
  if(j===last)rows[a>b?0:1].classList.add("fb-q-winner");else cells[a>b?0:1][j].classList.add("fb-q-win");}
}
function boxScore(){
 const g=cur?.g;if(!g)return;
 const box=document.getElementById("boxscore");if(!box)return;
 const tabs=document.getElementById("statTabs");
 if(tabs&&!document.getElementById("fbTeamSwitch")){
  tabs.insertAdjacentHTML("afterend",'<div class="fb-team-switch" id="fbTeamSwitch" role="group" aria-label="Choose team"><button type="button" data-fbteam="away"></button><button type="button" data-fbteam="home"></button></div>');
 }
 const sw=document.getElementById("fbTeamSwitch");
 if(sw)for(const [k,v] of [["away",g.away_abbr],["home",g.home_abbr]]){const b=sw.querySelector('[data-fbteam="'+k+'"]');if(b.textContent!==v)b.textContent=v;}
 for(const cap of box.querySelectorAll(".caption")){
  const t=text(cap),side=t===g.away_abbr?"away":t===g.home_abbr?"home":null;if(!side)continue;
  cap.classList.add("fb-team-cap");cap.style.setProperty("--c",colors[side]);cap.dataset.fbside=side;
  const wrap=cap.nextElementSibling;if(wrap&&wrap.matches(".table-wrap"))wrap.dataset.fbside=side;
 }
 const KEY=["YDS","TD","REC","TOT","SACKS","INT","PTS","FG"],SEC=["AVG","LONG","QBR","RTG","TGTS","SOLO","QB HTS","PD","PCT","TB","IN 20"];
 for(const t of box.querySelectorAll("table")){
  if(t.dataset.fb)continue;t.dataset.fb="1";
  const head=[...(t.tHead?.rows[0]?.cells||[])].map(c=>text(c).toUpperCase());
  for(const r of [t.tHead.rows[0],...t.tBodies[0].rows])[...r.cells].forEach((c,i)=>{if(KEY.includes(head[i]))c.classList.add("fb-key");else if(SEC.includes(head[i]))c.classList.add("fb-sec");});
  for(const a of t.querySelectorAll("tbody td:first-child a")){if(a.querySelector(".fb-n-full"))continue;const full=text(a),s=shortName(full);if(s!==full)a.innerHTML='<span class="fb-n-full">'+esc(full)+'</span><span class="fb-n-short" aria-hidden="true">'+esc(s)+'</span>';}
 }
 document.body.dataset.fbteam=team;
 document.querySelectorAll("[data-fbteam]").forEach(b=>{const on=b.dataset.fbteam===team;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",on)});
}
function scoring(){
 const g=cur?.g,list=document.querySelector("#scoring .scoring-list");if(!g||!list||list.dataset.fb)return;list.dataset.fb="1";
 let last=null;
 for(const p of [...list.querySelectorAll(":scope > .play")]){
  const time=p.querySelector(".play-time"),per=(time?.innerHTML.split("<br>")[0]||"").replace(/<[^>]+>/g,"").trim();
  if(per&&per!==last){p.insertAdjacentHTML("beforebegin",'<div class="fb-quarter-head">'+esc(per)+'</div>');last=per;}
  const lab=text(p.querySelector(".play-label")),abbr=lab.split(" · ")[0];
  const side=abbr===g.away_abbr?"away":abbr===g.home_abbr?"home":null;if(!side)continue;
  p.classList.add("fb-play");p.style.setProperty("--c",colors[side]);
  const sc=p.querySelector(".play-score");
  if(sc){const parts=sc.innerHTML.split("<br>");if(parts.length===2){const i=side==="away"?0:1;parts[i]='<strong>'+parts[i]+'</strong>';sc.innerHTML=parts.join("<br>");}}
 }
}
function pogLine(){
 const pog=document.getElementById("playerOfGame");if(!pog||pog.querySelector(".pog-line"))return;
 const vals=[...pog.querySelectorAll(".pog-stat")].map(c=>[text(c.querySelector("span")),text(c.querySelector("strong"))]).filter(([l,v])=>v&&v!=="0"&&l!=="TOTAL TD");
 if(!vals.length)return;
 const d=document.createElement("div");d.className="pog-line";d.innerHTML=vals.map(([l,v])=>'<span>'+esc(v+" "+l)+'</span>').join('<i aria-hidden="true"> · </i>');
 pog.querySelector(".pog-stats")?.after(d);
}
function run(){
 if(!cur)return;
 const g=cur.g;
 colors=window.CAGameTabs?.colorsFor?window.CAGameTabs.colorsFor(g.away,g.home):colors;
 if(!document.getElementById("fbLeaders")||document.getElementById("fbLeaders").dataset.game!==g.id){const s=section("fbLeaders",leaders(),"#playerOfGame","leaders");if(s)s.dataset.game=g.id;}
 if(!document.getElementById("fbTeamStats")||document.getElementById("fbTeamStats").dataset.game!==g.id){const s=section("fbTeamStats",teamStats(),"#playerOfGame","stats");if(s)s.dataset.game=g.id;}
 quarters();boxScore();scoring();pogLine();
}
document.addEventListener("ca:football-game",e=>{cur=e.detail;["fbLeaders","fbTeamStats"].forEach(id=>{const s=document.getElementById(id);if(s)delete s.dataset.game;});run();});
document.addEventListener("click",e=>{const b=e.target.closest("[data-fbteam]");if(!b)return;team=b.dataset.fbteam;try{sessionStorage.setItem("caFB:team",team);}catch(x){}boxScore();});
let timer=null;
const watch=()=>new MutationObserver(()=>{if(!cur)return;clearTimeout(timer);timer=setTimeout(()=>{quarters();boxScore();scoring();pogLine();},100);}).observe(document.querySelector("main")||document.body,{childList:true,subtree:true});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",watch);else watch();
})();
