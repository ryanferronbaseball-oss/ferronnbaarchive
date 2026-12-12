/* Baseball game pages — box score layout + tabs (MLB, MiLB, college baseball), 2026-12.
   Each page renders as before and then fires
     document.dispatchEvent(new CustomEvent("ca:baseball-game",{detail:{g,rows,decision}}))
   with normalized data:
     g        {id, away, home}
     rows     [{side:"away"|"home", name, player_id, batting_slot,
                batting:{atBats,plateAppearances,runs,hits,doubles,triples,homeRuns,rbi,baseOnBalls,strikeOuts,stolenBases,totalBases}|null,
                pitching:{inningsPitched,hits,earnedRuns,baseOnBalls,strikeOuts,numberOfPitches}|null,
                fielding:{errors}|null}]
     decision {winner:{id?,name},loser,save}|null    (detail null = no game selected)
   The page calls CABaseballBox.init(config) once:
     {sport, anchor:"#scoreboard", sources:["scoreboard","gameStats","gameExtras"], keep:["gameStats","gameExtras"],
      tabs:[["box","Box score"],...], homeRuns:"statcast"|"leaders", palette:"mlb"|"college"|"none"}
   Result: always visible — score header (+attendance/duration), line score, W/L/S strip, photo;
   tabs below (Box score first). */
(()=>{"use strict";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text=el=>(el?.textContent||"").replace(/\s+/g," ").trim();
const num=v=>v!=null&&v!==""&&Number.isFinite(Number(v));
const byId=id=>document.getElementById(id);
const nameKey=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim();

/* ---------- Colors ---------- */
const MLB={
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
function teamPair(name){
 if(cfg.palette==="mlb"){const t=MLB[name];return t?{color:t[0],alt:t[1]}:null;}
 if(cfg.palette==="college"&&window.CATeamColors)return window.CATeamColors.lookup(name);
 return null;
}
function pick(a,h){
 const A=a||{},H=h||{};
 const bar=(t,fb)=>hex(t.color)&&lum(t.color)<.55?t.color:hex(t.alt)&&lum(t.alt)<.45?t.alt:hex(t.color)?t.color:fb;
 const away=bar(A,"#831738");let home=bar(H,"#13263a");
 if(dist(away,home)<70)home=[H.alt,"#13263a","#8a99a6"].find(c=>hex(c)&&lum(c)<.55&&dist(away,c)>=70)||"#8a99a6";
 return {away,home};
}
const accent=t=>{if(!t)return null;for(const c of [t.color,t.alt])if(hex(c)&&lum(c)>=.08)return c;return null;};
const shortName=n=>{const w=String(n||"").trim().split(/\s+/);return w.length>1&&w[0].length>2?w[0][0]+". "+w.slice(1).join(" "):String(n||"");};
const nick=n=>{const s=String(n||"").replace(/^#\d+\s+/,"").trim();const two=["Red Sox","White Sox","Blue Jays","Sea Dogs","Blue Rocks","River Cats","Rubber Ducks","Blue Wahoos","Iron Pigs","Mud Hens","Sod Poodles","Baby Cakes","Jumbo Shrimp","Flying Squirrels","Fisher Cats","Storm Chasers","Space Cowboys","Trash Pandas"].find(x=>s.endsWith(x));if(cfg&&cfg.palette==="college")return s;return two||s.split(/\s+/).slice(-1)[0];};

let cfg=null,cur=null,colors={away:"#831738",home:"#13263a"},state={tab:"box",team:"away"};
const KEY=k=>"caBase:"+cfg.sport+":"+k;
const save=()=>{try{sessionStorage.setItem(KEY("tab"),state.tab);sessionStorage.setItem(KEY("team"),state.team);}catch(e){}};

function shell(){
 let wrap=byId("bbxTabsWrap");if(wrap)return wrap;
 const anchor=document.querySelector(cfg.anchor);if(!anchor)return null;
 wrap=document.createElement("div");wrap.id="bbxTabsWrap";
 wrap.innerHTML='<nav class="mlb-game-tabs" role="tablist" aria-label="Game sections">'+cfg.tabs.map(([k,l])=>'<button type="button" role="tab" data-mtab="'+k+'">'+l+'</button>').join("")+'</nav>'
  +cfg.tabs.map(([k])=>'<div class="mlb-pane" data-mpane="'+k+'" role="tabpanel"></div>').join("");
 if(cfg.inside)anchor.append(wrap);else anchor.after(wrap);
 return wrap;
}
const pane=k=>document.querySelector('#bbxTabsWrap .mlb-pane[data-mpane="'+k+'"]');
const put=(k,el)=>{const p=pane(k)||pane("box");if(p&&el&&el.parentElement!==p)p.append(el);};

/* ---------- Top of page ---------- */
function decorateTop(board){
 const g=cur.g;
 const sc=board.querySelector(".ca-game-scorecard");
 if(sc&&sc.dataset.bbx!==String(g.id)){
  sc.dataset.bbx=String(g.id);
  const sides=sc.querySelectorAll(".ca-game-score-side"),n=[...sc.querySelectorAll(".ca-game-score-number")].map(text);
  if(sides.length===2&&n.every(num)&&Number(n[0])!==Number(n[1]))sides[Number(n[0])>Number(n[1])?1:0].classList.add("mlb-score-loser");
  const aa=accent(teamPair(g.away)),ha=accent(teamPair(g.home));
  if(aa)sc.style.setProperty("--away-accent",aa);if(ha)sc.style.setProperty("--home-accent",ha);
 }
 const meta=byId("phase3Meta"),sm=sc?.querySelector(".ca-game-score-meta");
 if(meta&&sm&&!sm.querySelector(".mlb-score-facts")){
  const vals={};meta.querySelectorAll(".metric").forEach(t=>{const s=t.querySelector("strong"),l=t.querySelector("small");if(s&&l)vals[text(l).toLowerCase()]=text(s)});
  const parts=[];if(vals.attendance&&vals.attendance!=="—")parts.push(vals.attendance+" attendance");if(vals["game duration"]&&vals["game duration"]!=="—")parts.push(vals["game duration"]);
  if(parts.length){sm.insertAdjacentHTML("afterbegin",'<span class="mlb-score-facts">'+parts.map(esc).join(" · ")+'</span><br>');meta.classList.add("mlb-meta-moved");}
 }
 const ls=board.querySelector("table.mlb-innings");
 if(ls&&!ls.dataset.bbx){
  ls.dataset.bbx="1";
  const head=[...ls.tHead.rows[0].cells].map(text);const ri=head.indexOf("R");
  const rows=[...ls.tBodies[0].rows];
  rows.forEach((r,i)=>{
   r.classList.add("mlb-ls-"+(i?"home":"away"));
   const club=text(r.cells[0]);r.cells[0].innerHTML='<span class="mlb-dot" style="--c:'+(i?colors.home:colors.away)+'"></span><span class="mlb-n-full">'+esc(club)+'</span><span class="mlb-n-short" aria-hidden="true">'+esc(nick(club))+'</span>';
   [...r.cells].forEach((c,j)=>{if(j>0&&j<ri&&num(text(c))&&Number(text(c))>0)c.classList.add("mlb-ls-run");if(j===ri)c.classList.add("mlb-ls-r");if(j>ri)c.classList.add("mlb-ls-he");});
  });
  [...ls.tHead.rows[0].cells].forEach((c,j)=>{if(j===ri)c.classList.add("mlb-ls-r");if(j>ri)c.classList.add("mlb-ls-he");});
  const R=rows.map(r=>Number(text(r.cells[ri])));if(rows.length===2&&R.every(Number.isFinite)&&R[0]!==R[1])rows[R[0]>R[1]?0:1].classList.add("mlb-ls-winner");
 }
 const dp=board.querySelector(".mlb-decisions-panel");
 if(dp&&!dp.dataset.bbx){
  dp.dataset.bbx="1";dp.classList.add("mlb-decisions-strip");
  dp.querySelectorAll(".mlb-decision-card").forEach(card=>{
   const a=card.querySelector("a.mlb-decision-name");if(!a)return;
   const id=new URL(a.href,location.href).searchParams.get("id");
   const r=(cur.rows||[]).find(x=>String(x.player_id)===String(id))||(cur.rows||[]).find(x=>x.pitching&&nameKey(x.name)===nameKey(text(a)));
   const p=r?.pitching;if(!p)return;
   const line=[["inningsPitched","IP"],["hits","H"],["earnedRuns","ER"],["baseOnBalls","BB"],["strikeOuts","K"]].filter(([k])=>p[k]!=null&&p[k]!=="").map(([k,l])=>p[k]+" "+l).join(" · ");
   if(a.parentElement===card){const w=document.createElement("div");w.className="decision-person-info";a.before(w);w.append(a);}
   if(line)a.insertAdjacentHTML("afterend",'<span class="mlb-decision-line">'+esc(line)+'</span>');
  });
 }
}

/* ---------- Box score tables ---------- */
function decorateBox(){
 const dec=cur?.decision||{};
 const tags=[["W",dec.winner],["L",dec.loser],["S",dec.save]].filter(([,p])=>p);
 const tagFor=(tr,name)=>{for(const [k,p] of tags){if(p.id!=null&&String(p.id)===String(tr.dataset.playerId))return k;if(p.name&&nameKey(p.name)===nameKey(name))return k;}return null;};
 for(const sec of document.querySelectorAll("#bbxTabsWrap .mlb-team-box")){
  if(sec.dataset.bbx==="1")continue;sec.dataset.bbx="1";
  const side=sec.dataset.side,cat=sec.dataset.category;
  sec.classList.add("mlb-box-"+side);sec.style.setProperty("--team-color",side==="home"?colors.home:colors.away);
  const t=sec.querySelector("table");if(!t||!t.tHead)continue;
  const head=[...t.tHead.rows[0].cells].map(c=>text(c).toUpperCase());
  const KEYS={batting:["R","H","HR","RBI"],pitching:["IP","ER","SO","K"]}[cat]||[];
  const SEC={batting:["2B","3B"],pitching:["BF","STRIKES","GSC","NP","K%","BB%"]}[cat]||[];
  for(const r of [t.tHead.rows[0],...t.tBodies[0].rows])[...r.cells].forEach((c,i)=>{if(KEYS.includes(head[i]))c.classList.add("mlb-key");else if(SEC.includes(head[i]))c.classList.add("mlb-sec");});
  const pi=head.indexOf("PLAYER");
  for(const r of t.tBodies[0].rows){
   const a=r.cells[pi]?.querySelector("a");if(!a)continue;
   const full=a.querySelector(".mlb-n-full")?text(a.querySelector(".mlb-n-full")):text(a);
   if(!a.querySelector(".mlb-n-full")){const s=shortName(full);if(s!==full)a.innerHTML='<span class="mlb-n-full">'+esc(full)+'</span><span class="mlb-n-short" aria-hidden="true">'+esc(s)+'</span>';}
   if(cat==="pitching"){const k=tagFor(r,full);if(k&&!r.querySelector(".mlb-dec-tag"))a.insertAdjacentHTML("afterend",'<span class="mlb-dec-tag mlb-dec-'+k+'" title="'+({W:"Win",L:"Loss",S:"Save"})[k]+'">'+k+'</span>');}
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
  if(cols.includes(h)){const vals=body.map(r=>text(r.cells[i]));return '<td class="'+(["R","H","HR","RBI"].includes(h)?"mlb-key":["2B","3B"].includes(h)?"mlb-sec":"")+'">'+(vals.every(num)?vals.reduce((s,v)=>s+Number(v),0):"—")+'</td>';}
  return '<td></td>';
 }).join("");
 t.tBodies[0].append(tr);
 const rows=(cur.rows||[]).filter(r=>r.side===side&&r.batting);
 const list=k=>rows.filter(r=>Number(r.batting[k])>0).sort((a,b)=>(a.batting_slot??99)-(b.batting_slot??99)).map(r=>shortName(r.name)+(Number(r.batting[k])>1?" "+r.batting[k]:""));
 const notes=[["2B","doubles"],["3B","triples"],["HR","homeRuns"],["RBI","rbi"],["SB","stolenBases"]].map(([l,k])=>{const x=list(k);return x.length?'<span><b>'+l+':</b> '+esc(x.join(", "))+'</span>':""}).filter(Boolean);
 if(notes.length&&!sec.querySelector(".mlb-bat-notes"))sec.insertAdjacentHTML("beforeend",'<p class="mlb-bat-notes">'+notes.join("")+'</p>');
}

/* ---------- Team stats ---------- */
function teamStats(){
 const g=cur.g,rows=cur.rows||[];
 const bat=s=>rows.filter(r=>r.side===s&&r.batting&&(r.batting_slot!=null||Number(r.batting.plateAppearances)>0||Number(r.batting.atBats)>0));
 const A=bat("away"),H=bat("home");if(!A.length||!H.length)return "";
 const known=(L,cat,k)=>L.length>0&&L.every(r=>num(r[cat]?.[k]));
 const sum=(L,cat,k)=>L.reduce((s,r)=>s+Number(r[cat][k]),0);
 const out=[];
 const add=(lab,a,h,mode)=>out.push({lab,a,h,better:mode==="neutral"||a===h?"":(mode==="low"?(a<h?"a":"h"):(a>h?"a":"h"))});
 if(known(A,"batting","hits")&&known(A,"batting","atBats")&&known(H,"batting","hits")&&known(H,"batting","atBats")){
  const avg=L=>{const ab=sum(L,"batting","atBats");return ab?sum(L,"batting","hits")/ab:0};const f=v=>v.toFixed(3).replace(/^0/,"");
  const a=avg(A),h=avg(H);out.push({lab:"Batting average",a:f(a),h:f(h),av:a,hv:h,better:a>h?"a":h>a?"h":""});
 }
 for(const [lab,k,mode] of [["Hits","hits"],["Doubles","doubles"],["Home runs","homeRuns"],["Runs batted in","rbi"],["Walks","baseOnBalls"],["Strikeouts","strikeOuts","low"],["Stolen bases","stolenBases"],["Total bases","totalBases"]])
  if(known(A,"batting",k)&&known(H,"batting",k))add(lab,sum(A,"batting",k),sum(H,"batting",k),mode);
 const fl=s=>rows.filter(r=>r.side===s&&r.fielding&&num(r.fielding.errors));
 const fA=fl("away"),fH=fl("home");
 if(fA.length&&fH.length&&known(fA,"fielding","errors")&&known(fH,"fielding","errors"))add("Errors",sum(fA,"fielding","errors"),sum(fH,"fielding","errors"),"low");
 const pt=s=>rows.filter(r=>r.side===s&&r.pitching);
 const pA=pt("away"),pH=pt("home");
 if(known(pA,"pitching","numberOfPitches")&&known(pH,"pitching","numberOfPitches"))add("Pitches thrown",sum(pA,"pitching","numberOfPitches"),sum(pH,"pitching","numberOfPitches"),"neutral");
 if(out.length<3)return "";
 const row=r=>{const av=r.av??Number(r.a),hv=r.hv??Number(r.h),t=av+hv,aw=t>0?Math.round(1000*av/t)/10:50;
  return '<div class="mlb-ts-row"><div class="mlb-ts-vals"><span class="mlb-ts-a'+(r.better==="a"?" is-better":"")+'">'+esc(r.a)+'</span><span class="mlb-ts-label">'+r.lab+'</span><span class="mlb-ts-h'+(r.better==="h"?" is-better":"")+'">'+esc(r.h)+'</span></div><div class="mlb-ts-bar" aria-hidden="true"><i class="'+(r.better==="a"?"is-better":"")+'" style="width:'+aw+'%;--c:'+colors.away+'"></i><i class="'+(r.better==="h"?"is-better":"")+'" style="width:'+(100-aw)+'%;--c:'+colors.home+'"></i></div></div>';};
 const side=(name,c,cls)=>'<div class="mlb-ts-team '+cls+'"><strong style="--c:'+c+'">'+esc(nick(name))+'</strong></div>';
 return '<section class="panel mlb-team-stats"><div class="mlb-ts-head">'+side(g.away,colors.away,"a")+'<h2>Team stats</h2>'+side(g.home,colors.home,"h")+'</div>'+out.map(row).join("")+'<p class="mlb-note">Totals of the official player lines.</p></section>';
}

/* ---------- Placing sections ---------- */
const h2=el=>text(el.matches?.("h2")?el:el.querySelector(":scope > h2, :scope > .section-heading h2, :scope > header h2"));
function classify(el){
 if(el.id==="bbxTabsWrap")return null;
 if(el.matches(".ca-game-scorecard"))return "top:score";
 if(el.id==="phase3Meta")return "top:meta";
 if(el.matches(".mlb-game-photo,.cb-game-photo,figure.game-photo"))return "top:photo";
 if(el.querySelector?.("table.mlb-innings")||/^line score/i.test(h2(el)))return "top:line";
 if(el.matches(".mlb-decisions-panel"))return "top:decisions";
 if(el.matches(".mlb-potg-panel,#playerOfGame,.cb-player-of-game")||/manager/i.test(h2(el)))return "leaders";
 if(el.matches(".mlb-nav-tabs"))return "box";
 if(el.querySelector?.("#box,#cb-box")||el.id==="cb-boxscore-panel")return "box";
 if(/^scoring plays/i.test(h2(el))||el.id==="scoringSection")return "scoring";
 if(/^game flow/i.test(h2(el)))return "scoring";
 if(el.matches(".ca-home-runs"))return cfg.homeRuns||"leaders";
 if(el.id==="gameRecap"||el.matches(".cb-game-recap,.mlb-game-recap")||/recap/i.test(h2(el)))return "recap";
 if(el.matches(".game-pro-alumni"))return "pros";
 if(el.id==="phase3Advanced"||el.id==="sc-game-panel")return "statcast";
 if(el.matches("p.mlb-note"))return "box:note";
 if(el.matches(".empty,.pending")||/not yet imported/i.test(text(el)))return "box";
 return null;
}
function place(){
 if(!cur)return;
 const wrap=shell();if(!wrap)return;
 const board=byId(cfg.sources[0]);if(!board)return;
 decorateTop(board);
 const top={};
 for(const id of cfg.sources){
  const c=byId(id);if(!c)continue;
  const kids=[...c.children];
  for(const el of kids){
   if(el.id==="bbxTabsWrap")continue;
   const k=classify(el);if(!k)continue;
   // kept containers move as a whole (their page script updates them by id); only pull out sections for other tabs
   if(cfg.keep[0]===id&&k==="box")continue;
   if(cfg.keep[1]===id&&(k==="statcast"||(k===cfg.homeRuns&&k==="statcast")))continue;
   if(k.startsWith("top:")){if(c===board)top[k]=el;else{board.append(el);top[k]=el;}continue;}
   if(k==="box:note"){put("box",el);continue;}
   put(k,el);
  }
  if(cfg.keep.includes(id)&&c!==board){
   const dest=id===cfg.keep[0]?"box":"statcast";
   if(pane(dest)&&c.parentElement!==pane(dest)&&c.textContent.trim()){if(dest==="box")pane(dest).prepend(c);else pane(dest).append(c);}
  }
 }
 // order the always-visible part: score, line score, decisions, photo
 {const sel={"top:score":".ca-game-scorecard","top:meta":"#phase3Meta","top:line":"section:has(table.mlb-innings)","top:decisions":".mlb-decisions-panel","top:photo":".mlb-game-photo,.cb-game-photo"};
  const want=["top:score","top:meta","top:line","top:decisions","top:photo"].map(k=>top[k]||board.querySelector(":scope > "+sel[k])).filter(Boolean);
  const okOrder=want.every((el,i)=>board.children[i]===el);
  if(!okOrder)for(const el of want.slice().reverse())board.prepend(el);}
 // box pane: keep the category toggle and box panel first
 const bp=pane("box");
 if(bp){const nav=bp.querySelector(":scope > .mlb-nav-tabs, :scope > #gameStats");if(nav&&bp.firstElementChild!==nav)bp.prepend(nav);
  if(!bp.querySelector(".mlb-team-switch")&&(bp.querySelector(".mlb-nav-tabs"))){
   const b=s=>'<button type="button" data-mteam="'+s+'">'+esc(nick(cur.g[s]))+'</button>';
   bp.querySelector(".mlb-nav-tabs").insertAdjacentHTML("afterend",'<div class="mlb-team-switch" role="group" aria-label="Choose team">'+b("away")+b("home")+'</div>');
  }}
 const tp=pane("stats");if(tp&&tp.dataset.game!==String(cur.g.id)){tp.dataset.game=String(cur.g.id);tp.innerHTML=teamStats();}
 decorateBox();decorateScoring();decorateStatcast();
 apply();
}
function decorateScoring(){
 for(const p of document.querySelectorAll('#bbxTabsWrap .scoring-list .play')){
  if(p.dataset.bbx)continue;p.dataset.bbx="1";
  const top=/^top/i.test(text(p.querySelector(".play-time")));p.style.setProperty("--c",top?colors.away:colors.home);
 }
}
function decorateStatcast(){
 const g=cur.g;const svg=document.querySelector('#bbxTabsWrap svg[aria-label*="win probability"]');
 if(svg&&!svg.dataset.bbx){svg.dataset.bbx="1";svg.querySelectorAll('path[stroke="#84364f"]').forEach(p=>p.setAttribute("stroke",colors.home));
  const note=svg.previousElementSibling;if(note&&note.matches(".mlb-note"))note.innerHTML='<span class="mlb-dot" style="--c:'+colors.home+'"></span>'+esc(g.home)+' win probability · official MLB play-by-play model. Above 50% favors '+esc(nick(g.home))+', below favors '+esc(nick(g.away))+'.';}
}
function apply(){
 const wrap=byId("bbxTabsWrap");if(!wrap)return;
 wrap.hidden=!cur;
 const has=k=>{const p=pane(k);return !!p&&[...p.children].some(c=>c.textContent.trim().length>0);};
 wrap.querySelectorAll("[data-mtab]").forEach(b=>{b.hidden=!has(b.dataset.mtab)});
 if(!has(state.tab))state.tab=has("box")?"box":(cfg.tabs.find(([k])=>has(k))||["box"])[0];
 wrap.dataset.tab=state.tab;wrap.dataset.team=state.team;
 wrap.querySelectorAll("[data-mtab]").forEach(b=>{const on=b.dataset.mtab===state.tab;b.classList.toggle("is-active",on);b.setAttribute("aria-selected",on)});
 wrap.querySelectorAll(".mlb-pane").forEach(p=>{p.hidden=p.dataset.mpane!==state.tab});
 wrap.querySelectorAll("[data-mteam]").forEach(b=>{const on=b.dataset.mteam===state.team;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",on)});
 stickyTop();
}
function stickyTop(){const hd=document.querySelector(".ca-header");const top=hd&&["sticky","fixed"].includes(getComputedStyle(hd).position)?Math.round(hd.getBoundingClientRect().height):0;document.documentElement.style.setProperty("--mlb-thead-top",top+"px");}

function init(config){
 cfg=Object.assign({homeRuns:"leaders",palette:"none",keep:[]},config);
 const addCls=()=>document.body.classList.add("ca-bbx");if(document.body)addCls();else document.addEventListener("DOMContentLoaded",addCls);
 try{state.tab=sessionStorage.getItem(KEY("tab"))||"box";state.team=sessionStorage.getItem(KEY("team"))||"away";}catch(e){}
 document.addEventListener("ca:baseball-game",e=>{
  cur=e.detail&&e.detail.g?e.detail:null;
  const wrap=shell();if(!wrap)return;
  // the page re-rendered its own containers: drop the previous game's moved sections
  wrap.querySelectorAll(".mlb-pane").forEach(p=>[...p.children].forEach(c=>{if(!cfg.keep.includes(c.id))c.remove();}));
  byId("bbxTabsWrap")?.querySelectorAll(".mlb-team-switch").forEach(x=>x.remove());
  const sp=pane("stats");if(sp)delete sp.dataset.game;
  if(!cur){apply();return;}
  colors=pick(teamPair(cur.g.away),teamPair(cur.g.home));
  place();
 });
 document.addEventListener("click",e=>{
  const t=e.target.closest("#bbxTabsWrap [data-mtab]");
  if(t){state.tab=t.dataset.mtab;save();apply();return;}
  const s=e.target.closest("#bbxTabsWrap [data-mteam]");if(s){state.team=s.dataset.mteam;save();apply();return;}
  if(e.target.closest("#bbxTabsWrap [data-cat]"))setTimeout(()=>{decorateBox();apply();},0);
 });
 let timer=null;
 const watch=()=>new MutationObserver(()=>{if(!cur)return;clearTimeout(timer);timer=setTimeout(place,120);}).observe(byId("app")||document.body,{childList:true,subtree:true});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",watch);else watch();
 window.addEventListener("resize",stickyTop);
}
window.CABaseballBox={init};
})();
