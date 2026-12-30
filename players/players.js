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

function levelCard(l){
 return '<div class="cp-level-head"><div><h2>'+esc(l.label)+'</h2><p>'+esc(l.team)+'</p></div><span class="cp-seen">'+esc(l.seen)+'</span></div>'
  +(l.badges.length?'<div class="cp-badges">'+l.badges.map(b=>'<span>'+esc(b)+'</span>').join("")+'</div>':"")
  +l.groups.map(g=>'<h3>'+esc(g.title)+'</h3><div class="cp-stats">'+g.stats.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div>').join("")
  +(l.best?'<p class="cp-best"><b>Best performance:</b> '+esc(l.best.score)+' · '+esc(l.best.line)+(l.best.game?' <a href="../'+esc(l.best.game)+'">View game ↗</a>':"")+'</p>':"")
  +'<button type="button" class="cp-open" data-open="'+esc(l.sport)+'">Full '+esc(l.label)+' profile and game log →</button>';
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
 document.title=person.name+" | Courtside Archive";
 app.innerHTML='<section class="cp-hero"><div class="cp-photo" id="cpPhoto"><span aria-hidden="true">'+esc(person.name.split(/\s+/).map(w=>w[0]).slice(0,2).join(""))+'</span></div>'
  +'<div class="cp-id"><p class="cp-team">'+esc(top.team)+'</p><h1>'+esc(person.name)+'</h1>'
  +'<div class="cp-badges"><span class="cp-path">★ Seen in '+esc(L.slice().reverse().map(l=>l.short).join(" + "))+'</span>'
  +(hof?'<a href="../museum/index.html?player='+encodeURIComponent(hof.slug)+'#exhibit">★ Courtside Archive Hall of Fame ↗</a>':"")+'</div>'
  +'<ul class="cp-counts">'+L.map(l=>'<li><b>'+esc(l.label)+'</b> <span data-count="'+esc(l.sport)+'">'+esc(l.seen)+'</span></li>').join("")+'</ul></div></section>'
  +'<div class="cp-tabs" role="tablist" aria-label="Levels">'+[["all","All levels"],...L.map(l=>[l.sport,l.label])].map(([k,t])=>'<button type="button" role="tab" id="tab-'+k+'" data-tab="'+k+'" aria-controls="panel-'+k+'">'+esc(t)+'</button>').join("")+'</div>'
  +'<div id="panel-all" role="tabpanel" aria-labelledby="tab-all">'+L.map(l=>'<section class="cp-level" data-level="'+esc(l.sport)+'">'+levelCard(l)+'</section>').join("")+'</div>'
  +L.map(l=>'<div class="cp-frame" id="panel-'+l.sport+'" role="tabpanel" aria-labelledby="tab-'+l.sport+'"><p class="cp-msg">Loading '+esc(l.label)+' profile…</p></div>').join("");
 app.addEventListener("click",e=>{const b=e.target.closest("[data-tab],[data-open]");if(!b)return;show(b.dataset.tab||b.dataset.open);
  if(b.dataset.open){el("tab-"+b.dataset.open).focus({preventScroll:true});document.querySelector(".cp-tabs").scrollIntoView({block:"start"})}});
 document.querySelector(".cp-tabs").addEventListener("keydown",e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(!d)return;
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
 const pick=x=>JSON.stringify([x.team,x.seen,x.badges,x.groups,x.best]);
 if(pick(live)===pick(l))return;
 Object.assign(l,{team:live.team,seen:live.seen,badges:live.badges,groups:live.groups,best:live.best});
 document.querySelector('[data-level="'+l.sport+'"]').innerHTML=levelCard(l);
 document.querySelector('[data-count="'+l.sport+'"]').textContent=l.seen;
}
fetch("./data/combined.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(async d=>{
 person=d.players.find(p=>p.slug===id);
 if(!person){app.innerHTML='<p class="cp-msg">No combined profile was found for this link. Use Search to find the player.</p>';return}
 render();
 for(const l of person.levels)await frame(l);
}).catch(()=>{app.innerHTML='<p class="cp-msg">This profile could not be loaded. Please refresh the page.</p>'});
})();
