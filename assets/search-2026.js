/* Courtside Archive — sitewide search (2026 redesign, round 2).
   Search players, teams, games, venues, sports and collections from any page.
   Data: assets/search-index.json, built by scripts/build_search_index.py (loaded on first open).
   Open with the Search button or the "/" key; Esc closes. */
(()=>{"use strict";
 // This file is on every page, so it also brings in the stand-ins for MLB headshots withdrawn during the lockout.
 const self=document.currentScript?.src;
 if(self&&!window.__caMlbPhotos){const s=document.createElement("script");s.src=new URL("mlb-photo-standins.js?v=1",self).href;document.head.append(s)}
 if(window.__caSearch)return;window.__caSearch=1;
 const me=document.currentScript?.src||[...document.scripts].map(s=>s.src).find(s=>/assets\/search-2026\.js/.test(s))||"";
 const ROOT=me?me.replace(/assets\/search-2026\.js.*$/,""):"./";
 const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’'.]/g,"").replace(/[^a-z0-9#]+/g," ").trim();
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const pretty=d=>{const x=new Date(d+"T12:00:00Z");return isNaN(x)?d:x.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"})};
 const icon='<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6"/><path d="M13 13l5 5"/></svg>';
 let data=null,loading=null,dlg,input,list,chips,filter="all",lastFocus=null;

 function load(){
  if(data)return Promise.resolve(data);
  if(loading)return loading;
  loading=fetch(ROOT+"assets/search-index.json?v=8",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(ix=>{
   const S=ix.sports.map(s=>s[0]);
   // A player seen at several levels is one row: s and g are lists (highest level first), one entry per level.
   const players=ix.players.map(([n,s,u,g])=>{const many=Array.isArray(s),sport=many?s.map(i=>S[i]).join(" + "):S[s];
    return {type:"player",name:n,sport,url:u,n:many?g.reduce((a,b)=>a+b,0):g,levels:many?s.map((i,k)=>S[i]+" "+g[k]).join(" · "):"",h:norm(n+" "+sport)}});
   const games=ix.games.map(([d,s,a,h,sc,v,u])=>({type:"game",date:d,sport:S[s],away:a,home:h,score:sc,venue:v,url:u,h:norm([a,h,v,S[s],d,d.slice(0,4)].join(" "))}));
   const tm=new Map();
   for(const g of games)for(const t of [g.away,g.home]){if(!t)continue;const k=g.sport+"|"+t;const e=tm.get(k)||{type:"team",name:t,sport:g.sport,n:0,h:norm(t+" "+g.sport)};e.n++;tm.set(k,e)}
   const venues=ix.venues.map(([n,al,c,u,vis])=>({type:"venue",name:n,aliases:al,city:c,url:u,n:vis,h:norm([n,...al,c].join(" "))}));
   const pages=[...ix.sports.map(([n,u])=>({type:"page",name:n,sub:"Sport archive",url:u,h:norm(n+" archive")})),...ix.collections.map(([n,u])=>({type:"page",name:n,sub:"Collection",url:u,h:norm(n+" collection")}))];
   data={players,games,teams:[...tm.values()],venues,pages,built:ix.built};return data;
  });
  return loading;
 }
 function score(item,toks,q){
  for(const t of toks)if(!item.h.includes(t))return -1;
  const name=norm(item.name||((item.away||"")+" "+(item.home||"")));let s=0;
  if(name===q)s+=100;else if(name.startsWith(q))s+=60;else if((" "+name).includes(" "+toks[0]))s+=30;
  return s+Math.min(20,Math.log2(1+(item.n||0))*4);
 }
 function search(q){
  const nq=norm(q),toks=nq.split(" ").filter(Boolean);if(!toks.length)return null;
  const pick=(arr,lim,sorter)=>{const r=[];for(const it of arr){const s=score(it,toks,nq);if(s>=0)r.push([s,it])}r.sort(sorter||((a,b)=>b[0]-a[0]));return {total:r.length,items:r.slice(0,lim).map(x=>x[1])}};
  const lim=filter==="all"?5:60;
  return {
   page:filter==="all"||filter==="page"?pick(data.pages,filter==="all"?3:lim):null,
   team:filter==="all"||filter==="team"?pick(data.teams,lim):null,
   player:filter==="all"||filter==="player"?pick(data.players,lim):null,
   game:filter==="all"||filter==="game"?pick(data.games,lim,(a,b)=>b[0]-a[0]||b[1].date.localeCompare(a[1].date)):null,
   venue:filter==="all"||filter==="venue"?pick(data.venues,lim):null
  };
 }
 const plural=(n,w)=>n+" "+w+(n===1?"":"s");
 function mark(text,q){const t=esc(text);const toks=norm(q).split(" ").filter(x=>x.length>1);if(!toks.length)return t;
  return t.replace(new RegExp("("+toks.map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")","gi"),"<mark>$1</mark>")}
 function row(it,q){
  if(it.type==="player")return '<a class="cs-row" href="'+esc(ROOT+it.url)+'"><span class="cs-ava">'+esc(it.name.split(/\s+/).map(w=>w[0]).slice(0,2).join(""))+'</span><span class="cs-txt"><b>'+mark(it.name,q)+'</b><small>'+(it.levels?"Games you saw: "+esc(it.levels):esc(it.sport)+" · "+plural(it.n,"game")+" you saw")+'</small></span></a>';
  if(it.type==="team")return '<button type="button" class="cs-row" data-team="'+esc(it.name)+'"><span class="cs-ava cs-team">'+esc(it.name.replace(/^#\d+\s*/,"").slice(0,3).toUpperCase())+'</span><span class="cs-txt"><b>'+mark(it.name,q)+'</b><small>'+esc(it.sport)+" · "+plural(it.n,"game")+'</small></span><span class="cs-go">Games →</span></button>';
  if(it.type==="game")return '<a class="cs-row" href="'+esc(ROOT+it.url)+'"><span class="cs-txt"><b>'+mark(it.away+" at "+it.home,q)+'</b><small>'+esc(pretty(it.date))+" · "+esc(it.sport)+(it.venue?" · "+mark(it.venue,q):"")+'</small></span><span class="cs-score">'+esc(it.score)+'</span></a>';
  if(it.type==="venue")return '<a class="cs-row" href="'+esc(ROOT+it.url)+'"><span class="cs-ava cs-pin" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 18s6-5.2 6-10A6 6 0 0 0 4 8c0 4.8 6 10 6 10z"/><circle cx="10" cy="8" r="2"/></svg></span><span class="cs-txt"><b>'+mark(it.name,q)+'</b><small>'+(it.aliases.length?"Also "+mark(it.aliases.slice(0,2).join(", "),q)+" · ":"")+esc(it.city)+" · "+plural(it.n,"visit")+'</small></span></a>';
  return '<a class="cs-row" href="'+esc(ROOT+it.url)+'"><span class="cs-txt"><b>'+mark(it.name,q)+'</b><small>'+esc(it.sub)+'</small></span></a>';
 }
 const TITLES={page:"Sports and collections",team:"Teams",player:"Players",game:"Games",venue:"Venues"};
 function render(){
  const q=input.value;
  if(!data){list.innerHTML='<p class="cs-msg">Loading the archive…</p>';return}
  if(!norm(q)){list.innerHTML='<p class="cs-msg">Search '+data.players.length.toLocaleString()+' players, '+data.games.length.toLocaleString()+' games, '+data.venues.length+' venues and every team. Try a name, a team, a ballpark or a year.</p>';return}
  const r=search(q);let html="",any=false;
  for(const k of ["page","team","player","game","venue"]){const g=r[k];if(!g||!g.total)continue;any=true;
   html+='<section class="cs-group"><h3>'+TITLES[k]+(filter==="all"?"":' <span>'+g.total.toLocaleString()+'</span>')+'</h3>'+g.items.map(it=>row(it,q)).join("");
   if(filter==="all"&&g.total>g.items.length&&k!=="page")html+='<button type="button" class="cs-more" data-filter="'+k+'">All '+g.total.toLocaleString()+" "+TITLES[k].toLowerCase()+' →</button>';
   html+="</section>"}
  list.innerHTML=any?html:'<p class="cs-msg">No matches for “'+esc(q)+'”. Try fewer letters, a last name, or a team or venue.</p>';
 }
 function setFilter(f){filter=f;chips.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.f===f)));render()}
 function build(){
  dlg=document.createElement("div");dlg.className="cs-overlay";dlg.hidden=true;
  dlg.innerHTML='<div class="cs-panel" role="dialog" aria-modal="true" aria-label="Search Courtside Archive"><div class="cs-bar"><label class="cs-field">'+icon+'<input type="search" placeholder="Search players, teams, games, venues…" aria-label="Search Courtside Archive" autocomplete="off" spellcheck="false"></label><button type="button" class="cs-close">Close</button></div><div class="cs-chips" role="group" aria-label="Filter results">'+[["all","All"],["player","Players"],["team","Teams"],["game","Games"],["venue","Venues"]].map(([f,l])=>'<button type="button" data-f="'+f+'" aria-pressed="'+(f==="all")+'">'+l+"</button>").join("")+'</div><div class="cs-results" aria-live="polite"></div></div>';
  document.body.append(dlg);
  input=dlg.querySelector("input");list=dlg.querySelector(".cs-results");chips=dlg.querySelector(".cs-chips");
  let t=null;input.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(render,90)});
  input.addEventListener("keydown",e=>{if(e.key==="Enter"){const a=list.querySelector("a.cs-row");if(a){e.preventDefault();location.href=a.href}}});
  chips.addEventListener("click",e=>{const b=e.target.closest("button[data-f]");if(b)setFilter(b.dataset.f)});
  list.addEventListener("click",e=>{const m=e.target.closest(".cs-more");if(m){setFilter(m.dataset.filter);return}
   const tb=e.target.closest("[data-team]");if(tb){input.value=tb.dataset.team;setFilter("game");input.focus()}});
  dlg.querySelector(".cs-close").addEventListener("click",close);
  dlg.addEventListener("click",e=>{if(e.target===dlg)close()});
  dlg.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();close()}
   if(e.key==="Tab"){const f=[...dlg.querySelectorAll("input,button,a[href]")].filter(x=>x.offsetParent);if(!f.length)return;const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
 }
 function open(prefill){
  if(!dlg)build();lastFocus=document.activeElement;dlg.hidden=false;document.documentElement.classList.add("cs-open");
  if(typeof prefill==="string")input.value=prefill;input.focus();input.select();render();
  load().then(render).catch(()=>{list.innerHTML='<p class="cs-msg">Search is unavailable right now.</p>'});
 }
 function close(){if(!dlg||dlg.hidden)return;dlg.hidden=true;document.documentElement.classList.remove("cs-open");lastFocus?.focus?.()}
 function mountButton(){
  if(document.querySelector(".cs-trigger"))return;
  const b=document.createElement("button");b.type="button";b.className="cs-trigger";b.setAttribute("aria-label","Search the archive");b.innerHTML=icon+"<span>Search</span>";
  b.addEventListener("click",()=>open());
  const homeBar=document.querySelector(".h26 .bar .wrap");
  if(homeBar){b.classList.add("cs-in-header");const m=homeBar.querySelector(".mobile-menu");homeBar.insertBefore(b,m||null)}
  else{b.classList.add("cs-floating");document.body.append(b)}
 }
 document.addEventListener("keydown",e=>{if(e.key==="/"&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!/input|textarea|select/i.test(document.activeElement?.tagName||"")&&!document.activeElement?.isContentEditable){e.preventDefault();open()}});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountButton);else mountButton();
 window.CASearch={open};
})();
