/* Collection pages — Yearbook games-per-year chart (2026 redesign, round 2).
   Reads the existing year tiles (data-year, "Open 2026, 89 games"), draws one bar per calendar
   year from the first to the last (empty years shown as gaps). Clicking a bar clicks that year's
   current tile, so the Yearbook's own logic still opens the year. The tile grid is hidden.
   Tiles are looked up fresh each time, so this keeps working if the Yearbook redraws them. */
(()=>{"use strict";
 const grid=()=>document.querySelector(".year-shelf-grid");
 const tile=y=>grid()?.querySelector('.year-tile[data-year="'+y+'"]');
 const count=t=>+(((t.getAttribute("aria-label")||"").match(/(\d+)\s+game/)||[])[1]||0);
 let wrap=null,btns=[];
 function sync(){
  const g=grid();if(g&&!g.classList.contains("c26-hidden"))g.classList.add("c26-hidden");
  btns.forEach(([y,b,l])=>{const t=tile(y);const on=!!t&&t.getAttribute("aria-pressed")==="true";if(t&&b.getAttribute("aria-pressed")!==String(on))b.setAttribute("aria-pressed",String(on));if(l.classList.contains("on")!==on)l.classList.toggle("on",on)});
 }
 function build(){
  if(wrap&&document.contains(wrap)){sync();return}
  const g=grid();if(!g)return;
  const tiles=[...g.querySelectorAll(".year-tile[data-year]")];if(tiles.length<3)return;
  const data=new Map(tiles.map(t=>[+t.dataset.year,count(t)]));
  const years=[...data.keys()],lo=Math.min(...years),hi=Math.max(...years),max=Math.max(1,...data.values());
  wrap=document.createElement("div");wrap.className="c26-yearchart";btns=[];
  const bars=document.createElement("div");bars.className="c26-bars";bars.setAttribute("role","group");bars.setAttribute("aria-label","Games attended per year. Choose a year to open it.");
  const labels=document.createElement("div");labels.className="c26-labels";labels.setAttribute("aria-hidden","true");
  for(let y=lo;y<=hi;y++){
   const n=data.get(y),b=document.createElement("button");b.type="button";b.className="c26-bar";
   const v=document.createElement("b"),i=document.createElement("i"),l=document.createElement("span");
   l.textContent="'"+String(y).slice(2);
   if(n!=null){v.textContent=n;i.style.height=Math.max(3,n/max*180)+"px";b.setAttribute("aria-label",y+": "+n+" games");b.addEventListener("click",()=>{tile(y)?.click();setTimeout(sync,0)})}
   else{b.disabled=true;b.setAttribute("aria-label",y+": no games");i.style.height="2px";i.style.background="#dfe8ee"}
   b.append(v,i);bars.append(b);labels.append(l);btns.push([y,b,l]);
  }
  const top=[...data.entries()].sort((a,b)=>b[1]-a[1])[0];
  const note=document.createElement("p");note.className="c26-note";note.textContent="Games attended per calendar year. Busiest year: "+top[0]+", with "+top[1]+" games. Choose a year to open it.";
  wrap.append(bars,labels,note);g.before(wrap);sync();
 }
 let t=null;const schedule=()=>{clearTimeout(t);t=setTimeout(build,60)};
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["aria-pressed"]});
 if(document.readyState!=="loading")schedule();else document.addEventListener("DOMContentLoaded",schedule);
})();
