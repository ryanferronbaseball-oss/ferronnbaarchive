/* Combined player profile: one page per person seen at more than one level.
   Identity list and first paint: players/data/combined.json (scripts/build_combined_players.py).
   Each level's full profile is that sport's own page, embedded; its numbers refresh the summary,
   so a stale combined.json can never leave old statistics on screen. */
(()=>{"use strict";
const app=document.getElementById("app");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const id=new URLSearchParams(location.search).get("id");
const el=x=>document.getElementById(x);
let person,frames={};

/* Header strip: the same columns at every level, so the lines compare at a glance. Full totals are on each level's tab. */
const COLS={Batting:[["G","Games"],["PA","PA"],["H","Hits"],["HR","HR"],["RBI","RBI"],["BA","AVG"],["OPS","OPS"]],
 Pitching:[["G","Games"],["IP","IP"],["H","Hits"],["BB","BB"],["K","K"],["ERA","ERA"],["WHIP","WHIP"]]};
function strip(l){
 // Primary role first (each level's own rule); also the role he has at his highest level, so the levels can be compared.
 const main=person.levels[0].groups[0].title,show=l.groups.filter((g,i)=>i===0||g.title===main);
 return '<div class="cp-strip-head"><p><b>'+esc(l.label)+'</b> '+esc(l.team)+'</p><span>'+esc(l.seen)+'</span></div>'
  +show.map(g=>{const s=new Map(g.stats);return (show.length>1?'<p class="cp-role">'+esc(g.title)+'</p>':"")
   +'<div class="mlb-profile-headline-stats">'+COLS[g.title].map(([k,t])=>'<div class="mlb-profile-stat"><small>'+t+'</small><strong>'+esc(s.get(k)??"—")+'</strong></div>').join("")+'</div>'}).join("");
}
/* Awards and career tags, one row per level they were earned at. */
function tags(){
 const seen=new Set(),row={pro:[],milb:[],college:[]},career=[];
 for(const l of person.levels)for(const b of l.badges){
  if(seen.has(b.text))continue;seen.add(b.text);
  // The college and minor-league pages also carry pro facts: reaching MLB, and playing in the World Baseball Classic.
  if(/MLB ALUMNUS|REACHED MLB/i.test(b.text))career.push(b);
  else if(l.sport==="mlb"||/\bWBC\b|WORLD BASEBALL CLASSIC/i.test(b.text))row.pro.push(b);
  else row[l.sport==="milb"?"milb":"college"].push(b);
 }
 // "MLB Alumnus" and "Reached MLB" say the same thing: keep one, after the pro awards.
 career.sort((x,y)=>/REACHED/i.test(x.text)-/REACHED/i.test(y.text));row.pro.push(...career.slice(0,1));
 const chip=b=>{const c='class="mlb-profile-badge ca-standard-award '+esc(b.cls)+'"'+(b.title?' title="'+esc(b.title)+'"':"");
  return b.href?'<a '+c+' href="'+esc(b.href)+'" target="_blank" rel="noopener noreferrer">'+esc(b.text)+' ↗</a>':'<span '+c+'>'+esc(b.text)+'</span>'};
 return [["pro","Pro"],["milb","Minors"],["college","College"]].filter(([k])=>row[k].length)
  .map(([k,t])=>'<div class="cp-tag-row" role="group" aria-label="'+t+' awards and career tags"><b>'+t+'</b><div class="mlb-profile-achievements">'+row[k].map(chip).join("")+'</div></div>').join("");
}
function overview(){
 const bio=person.levels[0].bio||[];
 return '<h2>Player overview</h2>'+person.levels.map(l=>{
   const b=l.best,r=!b&&l.recent;
   return '<div class="mlb-profile-signature"><small>'+esc(l.label.toUpperCase())+' · '+(b?"BEST WITNESSED PERFORMANCE":"MOST RECENT GAME WITNESSED")+'</small>'
    +(b?'<strong>'+esc(b.score)+'</strong><span>'+esc(b.line)+'</span>':r?'<span>'+esc(r.line)+'</span>':"")
    +((b||r)?.game?'<a href="../'+esc((b||r).game)+'">View game ↗</a>':"")
    +'<button type="button" class="cp-open" data-open="'+esc(l.sport)+'">Full '+esc(l.label)+' profile →</button></div>'}).join("")
  +(bio.length?'<div class="mlb-profile-bio"><h2>Player biography</h2><div class="mlb-profile-total-grid">'+bio.map(([k,v])=>'<div class="mlb-profile-total"><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div></div>':"");
}
function photo(){
 const box=el("cpPhoto"),list=person.levels.flatMap(l=>l.photos.map(u=>[u,l.label])).filter((x,i,a)=>a.findIndex(y=>y[0]===x[0])===i);
 const next=()=>{const c=list.shift();if(!c)return;
  const im=new Image();im.alt=person.name+", "+c[1]+" photo";
  // MLB serves a home-plate graphic (213x318; real headshots are 213x320) when a photo is withdrawn, e.g. the 2026-27 lockout.
  const blank=()=>/img\.mlbstatic\.com/.test(c[0])&&im.naturalWidth===213&&im.naturalHeight===318;
  im.onload=()=>{if(im.naturalWidth>5&&!blank())box.replaceChildren(im);else next()};im.onerror=next;im.src=c[0]};
 next();
}
function render(){
 const L=person.levels,top=L[0],hof=(window.CAMuseumMembers||[]).find(m=>L.some(l=>m.profileIds?.[l.sport]===l.id));
 const years=L.flatMap(l=>l.seen.match(/\b(?:19|20)\d\d\b/g)||[]).sort();
 document.title=person.name+" | Courtside Archive";
 app.innerHTML='<div class="mlb-profile-masthead"><section class="mlb-profile-hero mlb-profile-head'+(hof?" ca-personal-hof-member":"")+'">'
  +(hof?'<a class="ca-personal-hof" href="../museum/index.html?player='+encodeURIComponent(hof.slug)+'#exhibit" aria-label="Courtside Archive personal Hall of Fame exhibit"><span aria-hidden="true" class="ca-personal-hof-star">★</span><span><small>COURTSIDE ARCHIVE</small><strong>HALL OF FAME</strong></span><span aria-hidden="true">↗</span></a>':"")
  +'<div class="mlb-profile-photo" id="cpPhoto">'+esc(person.name.split(/\s+/).map(w=>w[0]).slice(0,2).join(""))+'</div>'
  +'<div class="mlb-profile-identity"><div class="mlb-profile-team-name">'+esc(top.team)+'</div>'
  +'<div class="mlb-player-name-row"><h1>'+esc(person.name)+'</h1><span class="mlb-player-country-slot">'+(top.flags||[]).map(([f,a])=>'<span class="mlb-player-country-flag" role="img" aria-label="'+esc(a)+'" title="'+esc(a)+'">'+esc(f)+'</span>').join("")+'</span></div>'
  +(top.position?'<p class="mlb-note" id="mlbCareerPosition">'+esc(top.position)+'</p>':"")
  +'<div id="cpTags">'+tags()+'</div>'
  +'<p class="mlb-profile-seen">First seen '+years[0]+' · Last seen '+years.at(-1)+'</p></div></section>'
  +'<div class="mlb-profile-summary"><div class="mlb-profile-summary-heading"><span>WITNESSED STATISTICS BY LEVEL</span><small>Attended games only</small></div>'
  +L.map(l=>'<div class="cp-strip" data-level="'+esc(l.sport)+'">'+strip(l)+'</div>').join("")+'</div></div>'
  +'<div class="mlb-profile-tabs" id="profileTabs" role="tablist" aria-label="Player profile levels">'+[["all","Overview"],...L.map(l=>[l.sport,l.label])].map(([k,t])=>'<button type="button" class="mlb-profile-tab ca-standard-tab" role="tab" id="tab-'+k+'" data-tab="'+k+'" aria-controls="panel-'+k+'">'+esc(t)+'</button>').join("")+'</div>'
  +'<section class="panel mlb-profile-panel" id="panel-all" role="tabpanel" aria-labelledby="tab-all">'+overview()+'</section>'
  +L.map(l=>'<div class="cp-frame" id="panel-'+l.sport+'" role="tabpanel" aria-labelledby="tab-'+l.sport+'"><p class="empty cp-msg">Loading '+esc(l.label)+' profile…</p></div>').join("");
 app.addEventListener("click",e=>{const b=e.target.closest("[data-tab],[data-open]");if(!b)return;show(b.dataset.tab||b.dataset.open);
  if(b.dataset.open){el("tab-"+b.dataset.open).focus({preventScroll:true});el("profileTabs").scrollIntoView({block:"start"})}});
 el("profileTabs").addEventListener("keydown",e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(!d)return;
  const t=[...document.querySelectorAll("[data-tab]")],n=t[(t.indexOf(document.activeElement)+d+t.length)%t.length];e.preventDefault();n.focus();show(n.dataset.tab)});
 photo();show("all");
}
function show(k){
 document.querySelectorAll("[data-tab]").forEach(b=>{const on=b.dataset.tab===k;b.setAttribute("aria-selected",on);b.tabIndex=on?0:-1});
 el("panel-all").hidden=k!=="all";
 for(const l of person.levels){const p=el("panel-"+l.sport),on=l.sport===k;p.classList.toggle("is-open",on);p.toggleAttribute("inert",!on);if(on)frame(l)}
}
/* Embedded level page. Closed panels keep their width (height 0) so the page inside lays out normally. */
function frame(l){
 if(frames[l.sport])return frames[l.sport];
 return frames[l.sport]=new Promise(done=>{
  const f=document.createElement("iframe");f.title=person.name+" "+l.label+" profile";f.scrolling="no";
  f.src="../"+l.sport+"/player.html?id="+encodeURIComponent(l.id)+"&embed=1";
  f.addEventListener("load",()=>{
   const d=f.contentDocument;if(!d)return done();
   const fit=()=>{f.style.height=Math.ceil(d.body.getBoundingClientRect().height)+"px"};
   new f.contentWindow.ResizeObserver(fit).observe(d.body);
   let tries=0;(function ready(){
    const live=window.CAReadProfile(d);
    if(live){el("panel-"+l.sport).querySelector(".cp-msg")?.remove();fit();refresh(l,live);return done()}
    if(++tries>150)return done();setTimeout(ready,200)})();
  });
  el("panel-"+l.sport).append(f);
 });
}
function refresh(l,live){
 const KEYS=["team","seen","badges","flags","position","groups","best","recent"],pick=x=>JSON.stringify(KEYS.map(k=>x[k]??null));
 if(pick(live)===pick(l))return;
 for(const k of KEYS)l[k]=live[k];
 document.querySelector('[data-level="'+l.sport+'"]').innerHTML=strip(l);
 el("cpTags").innerHTML=tags();el("panel-all").innerHTML=overview();
}
fetch("./data/combined.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(async d=>{
 person=d.players.find(p=>p.slug===id);
 if(!person){app.innerHTML='<p class="empty">No combined profile was found for this link. Use Search to find the player.</p>';return}
 render();
 for(const l of person.levels)await frame(l);
}).catch(()=>{app.innerHTML='<p class="empty">This profile could not be loaded. Please refresh the page.</p>'});
})();
