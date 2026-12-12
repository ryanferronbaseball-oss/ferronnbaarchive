/* Game pages — shared tab layout for NFL, college football, NHL, soccer, college soccer and
   college volleyball (2026-12). Basketball and baseball have their own modules.
   Works from the rendered page (no data hooks): after the score header it sorts each section
   into tabs by its heading, keeps the score header, period/set table and photo on top, adds team
   colors, dims the losing side, and turns "Team statistics" tables into comparison bars.
   CAGameTabs.init({sport, scope:"main"|"#app"|..., palette:{"Team name":["#primary","#alt"]}|"college",
                    statsOrder:"away-home"|"home-away", prosLabel:"NFL players"}) */
(()=>{"use strict";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text=el=>(el?.textContent||"").replace(/\s+/g," ").trim();
const hex=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};const [r,g,b]=rgb(c);return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const dist=(a,b)=>{const x=rgb(a),y=rgb(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])};
let cfg=null,state={tab:"box"},colors={away:"#831738",home:"#13263a"},teams={away:"",home:""};
const TABS=[["box","Box score"],["stats","Team stats"],["scoring","Scoring"],["leaders","Leaders"],["recap","Recap"],["pros","Pros"]];

function pair(name){
 const clean=String(name||"").replace(/^\s*(?:#|no\.\s*)\d+\s+/i,"").trim();
 if(cfg.palette==="college")return window.CATeamColors?.lookup(clean)||null;
 const t=cfg.palette?.[clean];return t?{color:t[0],alt:t[1]}:null;
}
function pick(A,H){
 A=A||{};H=H||{};
 const bar=(t,fb)=>hex(t.color)&&lum(t.color)<.55?t.color:hex(t.alt)&&lum(t.alt)<.45?t.alt:hex(t.color)?t.color:fb;
 const away=bar(A,"#831738");let home=bar(H,"#13263a");
 if(dist(away,home)<70)home=[H.alt,"#13263a","#8a99a6"].find(c=>hex(c)&&lum(c)<.55&&dist(away,c)>=70)||"#8a99a6";
 return {away,home};
}
const accent=t=>{if(!t)return null;for(const c of [t.color,t.alt])if(hex(c)&&lum(c)>=.08)return c;return null;};

function heading(el){
 if(el.matches(".section-heading,.vb-box-heading,.nhl-game-section-heading"))return text(el.querySelector("h2,h3")||el);
 const h=el.querySelector(":scope > h2, :scope > h3, :scope > .section-heading h2, :scope > .nhl-game-section-heading h2, :scope > .nhl-game-section-heading h3, :scope > div > h2");
 return text(h);
}
function classify(el){
 const h=heading(el);
 if(el.matches("footer,.footer,nav.vb-pagination,.nextprev,.nhl-game-foot")||/^explore more/i.test(h))return "stop";
 if(el.matches(".ca-game-scorecard"))return "top:score";
 if(el.matches(".nhl-game-scoreboard")||/^(score by quarter|scoring by (period|quarter)|set-by-set|quarter-by-quarter|line score|score by period|scoring summary)/i.test(h))return "top:period";
 if(el.matches("#gamePhoto,.soccer-game-photo,[class*=game-photo]")||(el.matches("figure")&&el.querySelector("img")))return "top:photo";
 if(el.matches(".ca-detail-award,#playerOfGame,.pog,#pprLeaders,.ppr-board")||/top fantasy|top scoring performances|standout performances|three stars|player of the (game|match)|game leaders/i.test(h))return "leaders";
 if(el.matches("#statTabs,#boxscore,.vb-box-panel,.nhl-game-stat-section,#participationPanel,#officialParticipation")||/player box score|lineups|goalkeeper statistics|participation/i.test(h))return "box";
 if(/^team stat/i.test(h))return "stats";
 if(el.matches("#scoring,section.metrics")||/^scoring plays|^goals\b|match timeline|^penalties/i.test(h))return "scoring";
 if(el.matches(".game-recap,#curatedRecap,#gameRecap,.nhl-game-recap,.nhl-game-bench,.nhl-game-sources")||/recap|head coaches|historical sources/i.test(h))return "recap";
 if(el.matches(".game-pro-alumni,#proAlumni"))return "pros";
 if(el.matches("p.note,p.soccer-note,#sourceNote,p.mlb-note"))return "note";
 return null;
}
function shell(after){
 let wrap=document.getElementById("gtTabsWrap");
 if(wrap&&wrap.isConnected){if(wrap.previousElementSibling!==after)after.after(wrap);return wrap;}
 wrap=document.createElement("div");wrap.id="gtTabsWrap";
 const tabs=TABS.map(([k,l])=>[k,k==="pros"&&cfg.prosLabel?cfg.prosLabel:l]);
 wrap.innerHTML='<nav class="gt-tabs" role="tablist" aria-label="Game sections">'+tabs.map(([k,l])=>'<button type="button" role="tab" data-gtab="'+k+'">'+l+'</button>').join("")+'</nav>'
  +tabs.map(([k])=>'<div class="gt-pane" data-gpane="'+k+'" role="tabpanel"></div>').join("");
 after.after(wrap);return wrap;
}
const pane=k=>document.querySelector('#gtTabsWrap .gt-pane[data-gpane="'+k+'"]');

function place(){
 const scope=document.querySelector(cfg.scope)||document.querySelector("main");if(!scope)return;
 const sc=scope.querySelector(".ca-game-scorecard");
 const wrapNow=document.getElementById("gtTabsWrap");
 if(!sc){if(wrapNow)wrapNow.hidden=true;return;}
 // the score header's ancestor that sits directly in scope
 let topBox=sc;while(topBox.parentElement&&topBox.parentElement!==scope)topBox=topBox.parentElement;
 if(topBox.parentElement!==scope)return;
 decorateScore(sc);
 // top items inside the top container: score, period table, photo
 if(topBox!==sc){
  const kids=[...topBox.children],period=kids.find(k=>classify(k)==="top:period"),photo=kids.find(k=>classify(k)==="top:photo");
  if(period&&photo&&photo.compareDocumentPosition(period)&Node.DOCUMENT_POSITION_FOLLOWING)period.after(photo);
 }
 const sibs=[];for(let n=topBox.nextElementSibling;n;n=n.nextElementSibling)if(n.id!=="gtTabsWrap")sibs.push(n);
 // a period table or photo that sits outside the top container still stays on top: score → period → photo
 const period=sibs.find(n=>classify(n)==="top:period"),photo=sibs.find(n=>classify(n)==="top:photo");
 if(period&&topBox.nextElementSibling!==period)topBox.after(period);
 const before=period||topBox;
 if(photo&&before.nextElementSibling!==photo)before.after(photo);
 const last=photo||period||topBox;
 const per=period||(topBox!==sc?[...topBox.children].find(k=>classify(k)==="top:period"):null);if(per&&!per.classList.contains("gt-period"))per.classList.add("gt-period");
 const wrap=shell(last);wrap.hidden=false;
 let current=null;
 for(const n of sibs){
  if(!n.isConnected||n.parentElement!==scope)continue;
  if((classify(n)||"").startsWith("top:"))continue;
  const k=classify(n);
  if(k==="stop")break;
  if(k==="note"){pane("box").append(n);continue;}
  if(k){current=k;pane(k).append(n);continue;}
  if(current)pane(current).append(n);
 }
 // within the top container, other panels (pros, recap, …) also move into tabs
 if(topBox!==sc)for(const n of [...topBox.children]){const k=classify(n);if(k&&!k.startsWith("top:")&&k!=="stop")(k==="note"?pane("box"):pane(k)).append(n);}
 statsBars();colorHeads();
 apply();
}
function decorateScore(sc){
 const names=[...sc.querySelectorAll(".ca-game-score-team")].map(text);if(names.length!==2)return;
 teams={away:names[0],home:names[1]};
 const A=pair(names[0]),H=pair(names[1]);colors=pick(A,H);
 document.documentElement.style.setProperty("--gt-a",colors.away);document.documentElement.style.setProperty("--gt-h",colors.home);
 if(sc.dataset.gt===names.join("|"))return;sc.dataset.gt=names.join("|");
 const sides=sc.querySelectorAll(".ca-game-score-side"),n=[...sc.querySelectorAll(".ca-game-score-number")].map(text);
 sides.forEach(s=>s.classList.remove("gt-loser"));
 if(sides.length===2&&n.every(v=>/^\d+$/.test(v))&&Number(n[0])!==Number(n[1]))sides[Number(n[0])>Number(n[1])?1:0].classList.add("gt-loser");
 const aa=accent(A),ha=accent(H);if(aa)sc.style.setProperty("--away-accent",aa);if(ha)sc.style.setProperty("--home-accent",ha);
 sc.classList.add("gt-score");
}
const LOW=/foul|turnover|error|card|penalt|giveaway|interception|fumble|sacked|offside|shots? allowed|goals allowed/i;
const NEUTRAL=/possession|time of|saves|attempts?$/i;
function statsBars(){
 const p=pane("stats");if(!p)return;
 for(const t of p.querySelectorAll("table")){
  if(t.dataset.gt)continue;
  const head=[...(t.tHead?.rows[0]?.cells||[])].map(text);if(head.length!==3)continue;
  const rows=[...(t.tBodies[0]?.rows||[])].map(r=>[...r.cells].map(text)).filter(c=>c.length===3);
  const val=v=>{const m=/^(-?\d+(?:\.\d+)?)%?$/.exec(v.replace(/,/g,""));return m?Number(m[1]):null};
  const good=rows.filter(r=>val(r[1])!=null&&val(r[2])!=null);if(good.length<2)continue;
  t.dataset.gt="1";
  const awayFirst=(cfg.statsOrder||"away-home")==="away-home";
  const L={label:head[1],color:awayFirst?colors.away:colors.home},R={label:head[2],color:awayFirst?colors.home:colors.away};
  const html='<div class="gt-bars"><div class="gt-bars-head"><strong style="--c:'+L.color+'">'+esc(L.label)+'</strong><strong style="--c:'+R.color+'">'+esc(R.label)+'</strong></div>'
   +good.map(r=>{const a=val(r[1]),b=val(r[2]),tot=a+b,aw=tot>0?Math.round(1000*a/tot)/10:50,low=LOW.test(r[0]),neu=NEUTRAL.test(r[0]);
    const better=neu||a===b?"":low?(a<b?"a":"b"):(a>b?"a":"b");
    return '<div class="gt-bar-row"><div class="gt-bar-vals"><span class="'+(better==="a"?"is-better":"")+'">'+esc(r[1])+'</span><span class="gt-bar-label">'+esc(r[0])+'</span><span class="'+(better==="b"?"is-better":"")+'">'+esc(r[2])+'</span></div><div class="gt-bar"><i style="width:'+aw+'%;--c:'+L.color+'" class="'+(better==="a"||neu?"is-better":"")+'"></i><i style="width:'+(100-aw)+'%;--c:'+R.color+'" class="'+(better==="b"||neu?"is-better":"")+'"></i></div></div>';}).join("")
   +'</div>';
  (t.closest(".table-wrap")||t).insertAdjacentHTML("beforebegin",html);
  (t.closest(".table-wrap")||t).classList.add("gt-table-hidden");
 }
}
function colorHeads(){
 // a color bar on team headings inside the tabs (e.g. "#4 Texas · Away", "San Diego")
 const norm=s=>String(s||"").toLowerCase().replace(/^\s*(?:#|no\.\s*)\d+\s+/,"").replace(/\s*·\s*(away|home)\s*$/,"").replace(/[^a-z0-9]+/g," ").trim();
 const A=norm(teams.away),H=norm(teams.home);if(!A||!H)return;
 for(const h of document.querySelectorAll("#gtTabsWrap h3, #gtTabsWrap .vb-team-heading h2, #gtTabsWrap .vb-team-heading h3")){
  const t=norm(text(h));const c=t===A?colors.away:t===H?colors.home:null;
  if(c){h.classList.add("gt-team-head");h.style.setProperty("--c",c);}
 }
}
function apply(){
 const wrap=document.getElementById("gtTabsWrap");if(!wrap)return;
 const has=k=>{const p=pane(k);return !!p&&[...p.children].some(c=>!c.hidden&&getComputedStyle(c).display!=="none"&&text(c).length>0);};
 wrap.querySelectorAll("[data-gtab]").forEach(b=>{b.hidden=!has(b.dataset.gtab)});
 if(!has(state.tab))state.tab=has("box")?"box":(TABS.find(([k])=>has(k))||["box"])[0];
 wrap.querySelectorAll("[data-gtab]").forEach(b=>{const on=b.dataset.gtab===state.tab;b.classList.toggle("is-active",on);b.setAttribute("aria-selected",on)});
 wrap.querySelectorAll(".gt-pane").forEach(p=>{p.hidden=p.dataset.gpane!==state.tab});
}
function init(config){
 cfg=Object.assign({scope:"main",statsOrder:"away-home"},config);
 try{state.tab=sessionStorage.getItem("caGT:"+cfg.sport)||"box";}catch(e){}
 const start=()=>{
  document.body.classList.add("gt-page");
  let timer=null,busy=false;
  const run=()=>{if(busy)return;busy=true;try{place();}finally{busy=false;}};
  new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(run,120);}).observe(document.querySelector("main")||document.body,{childList:true,subtree:true});
  run();
 };
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
 document.addEventListener("click",e=>{const b=e.target.closest("#gtTabsWrap [data-gtab]");if(!b)return;state.tab=b.dataset.gtab;try{sessionStorage.setItem("caGT:"+cfg.sport,state.tab);}catch(x){}apply();});
}
window.CAGameTabs={init,colorsFor:(a,h)=>cfg?pick(pair(a),pair(h)):{away:"#831738",home:"#13263a"}};
})();
