/* MLB game page — box score revamp + tabs (2026-12).
   pages.js renders the game as before and then fires "mlb:game" with {g, rows, decision}.
   This script rearranges the result:
     always visible: score header (with attendance + duration), line score, W/L/S strip, photo
     tabs: Box score · Team stats · Scoring · Leaders · Statcast · Recap
   and adds team totals/notes, W/L/S tags, team colors, and a phone team switch.
   Later async content (attendance, win probability, Statcast) is placed by a MutationObserver. */
(()=>{"use strict";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text=el=>(el?.textContent||"").replace(/\s+/g," ").trim();
const num=v=>v!=null&&v!==""&&Number.isFinite(Number(v));
const el=id=>document.getElementById(id);

/* Official club colors (primary, alternate). */
const COLORS={
 "Arizona Diamondbacks":["#a71930","#e3d4ad"],"Atlanta Braves":["#ce1141","#13274f"],"Baltimore Orioles":["#df4601","#000000"],
 "Boston Red Sox":["#bd3039","#0c2340"],"Chicago Cubs":["#0e3386","#cc3433"],"Chicago White Sox":["#27251f","#c4ced4"],
 "Cincinnati Reds":["#c6011f","#000000"],"Cleveland Guardians":["#00385d","#e50022"],"Cleveland Indians":["#0c2340","#e31937"],
 "Colorado Rockies":["#333366","#c4ced4"],"Detroit Tigers":["#0c2340","#fa4616"],"Houston Astros":["#002d62","#eb6e1f"],
 "Kansas City Royals":["#004687","#bd9b60"],"Los Angeles Angels":["#ba0021","#003263"],"Los Angeles Dodgers":["#005a9c","#ef3e42"],
 "Miami Marlins":["#00a3e0","#ef3340"],"Florida Marlins":["#00a3ad","#000000"],"Milwaukee Brewers":["#12284b","#ffc52f"],
 "Minnesota Twins":["#002b5c","#d31145"],"New York Mets":["#002d72","#ff5910"],"New York Yankees":["#0c2340","#c4ced3"],
 "Oakland Athletics":["#003831","#efb21e"],"Athletics":["#003831","#efb21e"],"Philadelphia Phillies":["#e81828","#002d72"],
 "Pittsburgh Pirates":["#27251f","#fdb827"],"San Diego Padres":["#2f241d","#ffc425"],"San Francisco Giants":["#fd5a1e","#27251f"],
 "Seattle Mariners":["#0c2c56","#005c5c"],"St. Louis Cardinals":["#c41e3a","#0c2340"],"Tampa Bay Rays":["#092c5c","#8fbce6"],
 "Texas Rangers":["#003278","#c0111f"],"Toronto Blue Jays":["#134a8e","#1d2d5c"],"Washington Nationals":["#ab0003","#14225a"]
};
const hex=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};const [r,g,b]=rgb(c);return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const dist=(a,b)=>{const x=rgb(a),y=rgb(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])};
function pick(a,h){
 const A=COLORS[a]||[],H=COLORS[h]||[];
 const bar=(t,fb)=>hex(t[0])&&lum(t[0])<.55?t[0]:hex(t[1])&&lum(t[1])<.45?t[1]:hex(t[0])?t[0]:fb;
 const away=bar(A,"#831738");let home=bar(H,"#13263a");
 if(dist(away,home)<70)home=[H[1],"#13263a","#8a99a6"].find(c=>hex(c)&&lum(c)<.55&&dist(away,c)>=70)||"#8a99a6";
 return {away,home};
}
const accent=name=>{const t=COLORS[name]||[];for(const c of t)if(hex(c)&&lum(c)>=.08)return c;return null;};
const shortName=n=>{const w=String(n||"").trim().split(/\s+/);return w.length>1&&w[0].length>2?w[0][0]+". "+w.slice(1).join(" "):String(n||"");};
const nick=n=>{const s=String(n||"").trim();const two=["Red Sox","White Sox","Blue Jays"].find(x=>s.endsWith(x));return two||s.split(/\s+/).slice(-1)[0];};

let state={tab:"box",team:"away"},cur=null,colors={away:"#831738",home:"#13263a"};
try{state.tab=sessionStorage.getItem("caMlb:tab")||"box";state.team=sessionStorage.getItem("caMlb:team")||"away";}catch(e){}
const save=()=>{try{sessionStorage.setItem("caMlb:tab",state.tab);sessionStorage.setItem("caMlb:team",state.team);}catch(e){}};

const TABS=[["box","Box score"],["stats","Team stats"],["scoring","Scoring"],["leaders","Leaders"],["statcast","Statcast"],["recap","Recap"]];
function shell(){
 let wrap=el("mlbTabsWrap");if(wrap)return wrap;
 const board=el("scoreboard");if(!board)return null;
 wrap=document.createElement("div");wrap.id="mlbTabsWrap";
 wrap.innerHTML='<nav class="mlb-game-tabs" role="tablist" aria-label="Game sections">'+TABS.map(([k,l])=>'<button type="button" role="tab" data-mtab="'+k+'">'+l+'</button>').join("")+'</nav>'
  +TABS.map(([k])=>'<div class="mlb-pane" data-mpane="'+k+'" role="tabpanel"></div>').join("");
 board.after(wrap);
 return wrap;
}
const pane=k=>document.querySelector('.mlb-pane[data-mpane="'+k+'"]');

/* ---------- Score header + line score + decisions ---------- */
function decorateTop(){
 const g=cur?.g;if(!g)return;
 const sc=document.querySelector("#scoreboard .ca-game-scorecard");
 if(sc&&!sc.dataset.mlbDone){
  sc.dataset.mlbDone="1";
  const sides=sc.querySelectorAll(".ca-game-score-side"),n=[...sc.querySelectorAll(".ca-game-score-number")].map(text);
  if(sides.length===2&&n.every(num)&&Number(n[0])!==Number(n[1]))sides[Number(n[0])>Number(n[1])?1:0].classList.add("mlb-score-loser");
  const aa=accent(g.away),ha=accent(g.home);
  if(aa)sc.style.setProperty("--away-accent",aa);if(ha)sc.style.setProperty("--home-accent",ha);
 }
 // attendance + duration move into the score header
 const meta=el("phase3Meta"),sm=sc?.querySelector(".ca-game-score-meta");
 if(meta&&sm&&!sm.querySelector(".mlb-score-facts")){
  const vals={};meta.querySelectorAll(".metric").forEach(t=>{const s=t.querySelector("strong"),l=t.querySelector("small");if(s&&l)vals[text(l).toLowerCase()]=text(s)});
  const parts=[];if(vals.attendance&&vals.attendance!=="—")parts.push(vals.attendance+" attendance");if(vals["game duration"]&&vals["game duration"]!=="—")parts.push(vals["game duration"]);
  if(parts.length){sm.insertAdjacentHTML("afterbegin",'<span class="mlb-score-facts">'+parts.map(esc).join(" · ")+'</span><br>');meta.classList.add("mlb-meta-moved");}
 }
 // line score
 const ls=document.querySelector("#scoreboard table.mlb-innings");
 if(ls&&!ls.dataset.mlbDone){
  ls.dataset.mlbDone="1";
  const head=[...ls.tHead.rows[0].cells].map(text);const ri=head.indexOf("R");
  const rows=[...ls.tBodies[0].rows];
  rows.forEach((r,i)=>{
   const side=i?"home":"away";r.classList.add("mlb-ls-"+side);
   const club=text(r.cells[0]);r.cells[0].innerHTML='<span class="mlb-dot" style="--c:'+(i?colors.home:colors.away)+'"></span><span class="mlb-n-full">'+esc(club)+'</span><span class="mlb-n-short" aria-hidden="true">'+esc(nick(club))+'</span>';
   [...r.cells].forEach((c,j)=>{if(j>0&&j<ri&&num(text(c))&&Number(text(c))>0)c.classList.add("mlb-ls-run");if(j===ri)c.classList.add("mlb-ls-r");if(j>ri)c.classList.add("mlb-ls-he");});
  });
  [...ls.tHead.rows[0].cells].forEach((c,j)=>{if(j===ri)c.classList.add("mlb-ls-r");if(j>ri)c.classList.add("mlb-ls-he");});
  const R=rows.map(r=>Number(text(r.cells[ri])));if(rows.length===2&&R.every(Number.isFinite)&&R[0]!==R[1])rows[R[0]>R[1]?0:1].classList.add("mlb-ls-winner");
 }
 // decisions: pitcher lines
 const dp=el("pitchingDecisions");
 if(dp&&!dp.dataset.mlbDone){
  dp.dataset.mlbDone="1";dp.classList.add("mlb-decisions-strip");
  const byId=new Map((cur.rows||[]).map(r=>[String(r.player_id),r]));
  dp.querySelectorAll(".mlb-decision-card").forEach(card=>{
   const a=card.querySelector("a.mlb-decision-name");if(!a)return;
   const id=new URL(a.href,location.href).searchParams.get("id");const p=byId.get(String(id))?.pitching;if(!p)return;
   const line=[["inningsPitched","IP"],["hits","H"],["earnedRuns","ER"],["baseOnBalls","BB"],["strikeOuts","K"]].filter(([k])=>num(p[k])).map(([k,l])=>p[k]+" "+l).join(" · ");
   if(line)a.insertAdjacentHTML("afterend",'<span class="mlb-decision-line">'+esc(line)+'</span>');
  });
 }
}

/* ---------- Box score tables ---------- */
function decorateBox(){
 const g=cur?.g;if(!g)return;
 const dec=cur.decision||{};const tag={};if(dec.winner)tag[dec.winner.id]="W";if(dec.loser)tag[dec.loser.id]="L";if(dec.save)tag[dec.save.id]="S";
 for(const sec of document.querySelectorAll(".mlb-team-box")){
  if(sec.dataset.mlbDone==="1")continue;sec.dataset.mlbDone="1";
  const side=sec.dataset.side,cat=sec.dataset.category;
  sec.classList.add("mlb-box-"+side);sec.style.setProperty("--team-color",side==="home"?colors.home:colors.away);
  const t=sec.querySelector("table");if(!t)continue;
  const head=[...(t.tHead?.rows[0]?.cells||[])].map(c=>text(c).toUpperCase());
  const KEY={batting:["R","H","HR","RBI"],pitching:["IP","ER","SO","K"],fielding:[]}[cat]||[];
  const SEC={batting:["2B","3B"],pitching:["BF","STRIKES","GSC","NP"],fielding:[]}[cat]||[];
  for(const r of [t.tHead.rows[0],...t.tBodies[0].rows])[...r.cells].forEach((c,i)=>{if(KEY.includes(head[i]))c.classList.add("mlb-key");else if(SEC.includes(head[i]))c.classList.add("mlb-sec");});
  const pi=head.indexOf("PLAYER");
  for(const r of t.tBodies[0].rows){
   const a=r.cells[pi]?.querySelector("a");if(!a)continue;
   if(!a.querySelector(".mlb-n-full")){const full=text(a),s=shortName(full);if(s!==full)a.innerHTML='<span class="mlb-n-full">'+esc(full)+'</span><span class="mlb-n-short" aria-hidden="true">'+esc(s)+'</span>';}
   if(cat==="pitching"){const k=tag[r.dataset.playerId];if(k&&!r.querySelector(".mlb-dec-tag"))a.insertAdjacentHTML("afterend",'<span class="mlb-dec-tag mlb-dec-'+k+'" title="'+({W:"Win",L:"Loss",S:"Save"})[k]+'">'+k+'</span>');}
  }
  if(cat==="batting")battingExtras(sec,t,head,side);
 }
}
function battingExtras(sec,t,head,side){
 const body=[...t.tBodies[0].rows].filter(r=>r.dataset.playerId);
 if(!body.length||t.querySelector(".mlb-total-row"))return;
 const cols=["AB","R","H","2B","3B","HR","RBI","BB","SO"];
 const tr=document.createElement("tr");tr.className="mlb-total-row";
 tr.innerHTML=head.map((h,i)=>{
  if(h==="PLAYER")return '<td>Totals</td>';
  if(cols.includes(h)){const vals=body.map(r=>text(r.cells[i]));return '<td class="'+(["R","H","HR","RBI"].includes(h)?"mlb-key":"")+'">'+(vals.every(num)?vals.reduce((s,v)=>s+Number(v),0):"—")+'</td>';}
  return '<td></td>';
 }).join("");
 t.tBodies[0].append(tr);
 // notes: who had extra-base hits, RBI and steals in this game
 const rows=(cur.rows||[]).filter(r=>r.side===side&&r.batting);
 const list=(k)=>rows.filter(r=>Number(r.batting[k])>0).sort((a,b)=>(a.batting_slot??99)-(b.batting_slot??99)).map(r=>shortName(r.name)+(Number(r.batting[k])>1?" "+r.batting[k]:""));
 const notes=[["2B","doubles"],["3B","triples"],["HR","homeRuns"],["RBI","rbi"],["SB","stolenBases"]].map(([l,k])=>{const x=list(k);return x.length?'<span><b>'+l+':</b> '+esc(x.join(", "))+'</span>':""}).filter(Boolean);
 if(notes.length&&!sec.querySelector(".mlb-bat-notes"))sec.insertAdjacentHTML("beforeend",'<p class="mlb-bat-notes">'+notes.join("")+'</p>');
}

/* ---------- Team stats ---------- */
function teamStats(){
 const g=cur?.g,rows=cur?.rows||[];
 const bat=s=>rows.filter(r=>r.side===s&&r.batting&&(r.batting_slot!=null||num(r.batting.plateAppearances)&&Number(r.batting.plateAppearances)>0));
 const A=bat("away"),H=bat("home");if(!A.length||!H.length)return "";
 const known=(L,cat,k)=>L.length&&L.every(r=>num(r[cat]?.[k]));
 const sum=(L,cat,k)=>L.reduce((s,r)=>s+Number(r[cat][k]),0);
 const out=[];
 const add=(lab,a,h,mode)=>{const better=mode==="neutral"||a===h?"":(mode==="low"?(a<h?"a":"h"):(a>h?"a":"h"));out.push({lab,a,h,better});};
 if(known(A,"batting","hits")&&known(A,"batting","atBats")&&known(H,"batting","hits")&&known(H,"batting","atBats")){
  const avg=(L)=>{const ab=sum(L,"batting","atBats");return ab?sum(L,"batting","hits")/ab:0};const f=v=>v.toFixed(3).replace(/^0/,"");
  const a=avg(A),h=avg(H);out.push({lab:"Batting average",a:f(a),h:f(h),av:a,hv:h,better:a>h?"a":h>a?"h":""});
 }
 for(const [lab,k,mode] of [["Hits","hits"],["Doubles","doubles"],["Home runs","homeRuns"],["Runs batted in","rbi"],["Walks","baseOnBalls"],["Strikeouts","strikeOuts","low"],["Stolen bases","stolenBases"],["Total bases","totalBases"]])
  if(known(A,"batting",k)&&known(H,"batting",k))add(lab,sum(A,"batting",k),sum(H,"batting",k),mode);
 const fA=rows.filter(r=>r.side==="away"&&r.fielding&&Object.keys(r.fielding).length),fH=rows.filter(r=>r.side==="home"&&r.fielding&&Object.keys(r.fielding).length);
 if(known(fA,"fielding","errors")&&known(fH,"fielding","errors"))add("Errors",sum(fA,"fielding","errors"),sum(fH,"fielding","errors"),"low");
 const pA=rows.filter(r=>r.side==="away"&&r.pitching?.gamesPitched>0),pH=rows.filter(r=>r.side==="home"&&r.pitching?.gamesPitched>0);
 if(known(pA,"pitching","numberOfPitches")&&known(pH,"pitching","numberOfPitches"))add("Pitches thrown",sum(pA,"pitching","numberOfPitches"),sum(pH,"pitching","numberOfPitches"),"neutral");
 if(out.length<3)return "";
 const row=r=>{const av=r.av??Number(r.a),hv=r.hv??Number(r.h),t=av+hv,aw=t>0?Math.round(1000*av/t)/10:50;
  return '<div class="mlb-ts-row"><div class="mlb-ts-vals"><span class="mlb-ts-a'+(r.better==="a"?" is-better":"")+'">'+esc(r.a)+'</span><span class="mlb-ts-label">'+r.lab+'</span><span class="mlb-ts-h'+(r.better==="h"?" is-better":"")+'">'+esc(r.h)+'</span></div><div class="mlb-ts-bar" aria-hidden="true"><i class="'+(r.better==="a"?"is-better":"")+'" style="width:'+aw+'%;--c:'+colors.away+'"></i><i class="'+(r.better==="h"?"is-better":"")+'" style="width:'+(100-aw)+'%;--c:'+colors.home+'"></i></div></div>';};
 const side=(name,c,cls)=>'<div class="mlb-ts-team '+cls+'"><strong style="--c:'+c+'">'+esc(nick(name))+'</strong></div>';
 return '<section class="panel mlb-team-stats"><div class="mlb-ts-head">'+side(g.away,colors.away,"a")+'<h2>Team stats</h2>'+side(g.home,colors.home,"h")+'</div>'+out.map(row).join("")+'<p class="mlb-note">Totals of the official player lines.</p></section>';
}

/* ---------- Placing sections into tabs ---------- */
function place(){
 const g=cur?.g;if(!g)return;
 const wrap=shell();if(!wrap)return;
 decorateTop();
 const board=el("scoreboard"),stats=el("gameStats"),extras=el("gameExtras");
 // top: score, line score, decisions, photo (photo after the decisions)
 const photo=board?.querySelector(":scope > .mlb-game-photo");const dp=el("pitchingDecisions");
 if(photo&&dp&&dp.nextElementSibling!==photo&&dp.parentElement===board)dp.after(photo);
 // leaders: Player of the Game (+ top five) and any manager honors
 for(const s of board?.querySelectorAll(":scope > section.panel")||[]){
  if(s.matches(".mlb-potg-panel")||/manager/i.test(text(s.querySelector("h2")))){pane("leaders").append(s);}
 }
 // box score: the Batting/Pitching/Fielding block
 if(stats&&stats.parentElement!==pane("box")){pane("box").prepend(stats);}
 if(stats&&!stats.querySelector(".mlb-team-switch")){
  const b=s=>'<button type="button" data-mteam="'+s+'">'+esc(nick(g[s]))+'</button>';
  stats.querySelector(".mlb-nav-tabs")?.insertAdjacentHTML("afterend",'<div class="mlb-team-switch" role="group" aria-label="Choose team">'+b("away")+b("home")+'</div>');
 }
 // scoring: game flow + scoring plays
 if(stats){const sp=[...stats.querySelectorAll(":scope > section.panel")].find(s=>/scoring plays/i.test(text(s.querySelector("h2"))));if(sp)pane("scoring").append(sp);
  stats.querySelectorAll(":scope > p.mlb-note").forEach(p=>pane("box").append(p));}
 if(extras){
  for(const s of [...extras.children]){
   const h=text(s.querySelector(":scope > h2"));
   if(/^game flow/i.test(h))pane("scoring").prepend(s);
   else if(s.id==="gameRecap"||/game recap/i.test(h))pane("recap").append(s);
  }
  if(extras.parentElement!==pane("statcast"))pane("statcast").append(extras);
 }
 // team stats
 const tp=pane("stats");if(!tp.dataset.game||tp.dataset.game!==String(g.attendance_id)){tp.dataset.game=String(g.attendance_id);tp.innerHTML=teamStats();}
 decorateBox();decorateScoring();decorateStatcast();
 apply();
}
function decorateScoring(){
 const g=cur?.g;
 for(const p of document.querySelectorAll('.mlb-pane[data-mpane="scoring"] .scoring-list .play')){
  if(p.dataset.mlbDone)continue;p.dataset.mlbDone="1";
  const top=/^top/i.test(text(p.querySelector(".play-time")));p.style.setProperty("--c",top?colors.away:colors.home);p.classList.add(top?"mlb-play-away":"mlb-play-home");
 }
}
function decorateStatcast(){
 const g=cur?.g;const svg=document.querySelector('.mlb-pane[data-mpane="statcast"] svg[aria-label*="win probability"]');
 if(svg&&!svg.dataset.mlbDone){svg.dataset.mlbDone="1";svg.querySelectorAll('path[stroke="#84364f"]').forEach(p=>p.setAttribute("stroke",colors.home));
  const note=svg.previousElementSibling;if(note&&note.matches(".mlb-note"))note.innerHTML='<span class="mlb-dot" style="--c:'+colors.home+'"></span>'+esc(g.home)+' win probability · official MLB play-by-play model. Above 50% favors '+esc(nick(g.home))+', below favors '+esc(nick(g.away))+'.';}
}
function apply(){
 const wrap=el("mlbTabsWrap");if(!wrap)return;
 const has=k=>{const p=pane(k);return p&&[...p.children].some(c=>!c.classList.contains("mlb-meta-moved")&&c.textContent.trim().length>0);};
 wrap.querySelectorAll("[data-mtab]").forEach(b=>{b.hidden=!has(b.dataset.mtab)});
 if(!has(state.tab))state.tab=has("box")?"box":(TABS.find(([k])=>has(k))||["box"])[0];
 wrap.dataset.tab=state.tab;wrap.dataset.team=state.team;
 wrap.querySelectorAll("[data-mtab]").forEach(b=>{const on=b.dataset.mtab===state.tab;b.classList.toggle("is-active",on);b.setAttribute("aria-selected",on)});
 wrap.querySelectorAll(".mlb-pane").forEach(p=>{p.hidden=p.dataset.mpane!==state.tab});
 wrap.querySelectorAll("[data-mteam]").forEach(b=>{const on=b.dataset.mteam===state.team;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",on)});
 stickyTop();
}
function stickyTop(){const hd=document.querySelector(".ca-header,#navigation header,header");const top=hd&&["sticky","fixed"].includes(getComputedStyle(hd).position)?Math.round(hd.getBoundingClientRect().height):0;document.documentElement.style.setProperty("--mlb-sticky-top",top+"px");const bar=document.querySelector(".mlb-game-tabs");document.documentElement.style.setProperty("--mlb-thead-top",(top+(bar?Math.round(bar.getBoundingClientRect().height):0))+"px");}

document.addEventListener("mlb:game",e=>{
 cur=e.detail;colors=pick(cur.g.away,cur.g.home);
 const wrap=shell();if(!wrap)return;
 wrap.style.setProperty("--mlb-a",colors.away);wrap.style.setProperty("--mlb-h",colors.home);
 // drop the previous game's moved sections (pages.js re-renders its own containers)
 for(const k of ["leaders","scoring","recap"]){const p=pane(k);if(p)p.innerHTML="";}
 const sw=el("gameStats")?.querySelector(".mlb-team-switch");if(sw)sw.remove();
 place();
});
document.addEventListener("click",e=>{
 const t=e.target.closest("[data-mtab]");
 if(t){state.tab=t.dataset.mtab;save();apply();const bar=t.closest(".mlb-game-tabs");const top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--mlb-sticky-top"))||0;if(bar&&bar.getBoundingClientRect().top<=top+1)bar.scrollIntoView({block:"start"});return;}
 const s=e.target.closest("[data-mteam]");if(s){state.team=s.dataset.mteam;save();apply();return;}
 if(e.target.closest("#gameStats [data-cat]"))setTimeout(()=>{decorateBox();apply();},0);
});
let timer=null;
const watch=()=>new MutationObserver(()=>{if(!cur)return;clearTimeout(timer);timer=setTimeout(place,120);}).observe(document.getElementById("app")||document.body,{childList:true,subtree:true});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",watch);else watch();
window.addEventListener("resize",stickyTop);
})();
