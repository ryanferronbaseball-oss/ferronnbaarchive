/* Shared cover galleries: shuffle once per visit, no repeats within a cycle. */
(()=>{"use strict";
function shuffle(input){const a=input.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function balanced(pools){const groups=pools.map(shuffle),out=[];for(let i=0;i<Math.max(0,...groups.map(g=>g.length));i++)for(const group of shuffle(groups.filter(g=>g.length>i)))out.push(group[i]);return out}
function slides(games,photo){const photographed=games.filter(photo);return shuffle(photographed.length?photographed:games)}
function rotate({gallery,controls,prev,next,count,advance,position,interval=8000}){
 if(!gallery||!controls||count()<2)return;
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)"),hoverCapable=window.matchMedia("(hover: hover)");let paused=reduced.matches,hover=false,focused=false,timer=null;
 const button=document.createElement("button");button.type="button";button.className="ca-gallery-toggle";controls.append(button);
 const sync=()=>{button.textContent=paused?"Play":"Pause";button.setAttribute("aria-label",paused?"Play automatic photo rotation":"Pause automatic photo rotation");button.setAttribute("aria-pressed",String(paused));if(position)position.setAttribute("aria-live",paused?"polite":"off")};
 const stop=()=>{if(timer!==null){clearTimeout(timer);timer=null}};
 function schedule(){stop();if(paused||hover||focused||document.hidden||count()<2)return;timer=setTimeout(()=>{timer=null;if(count()>1)advance(1);schedule()},interval)}
 button.addEventListener("click",()=>{paused=!paused;sync();schedule()});
 gallery.addEventListener("mouseenter",()=>{if(hoverCapable.matches){hover=true;schedule()}});
 gallery.addEventListener("mouseleave",()=>{hover=false;schedule()});
 gallery.addEventListener("focusin",()=>{focused=true;schedule()});
 gallery.addEventListener("focusout",e=>{if(!gallery.contains(e.relatedTarget)){focused=false;schedule()}});
 for(const b of [prev,next])b?.addEventListener("click",schedule);
 document.addEventListener("visibilitychange",schedule);
 reduced.addEventListener?.("change",e=>{if(e.matches){paused=true;sync();schedule()}});
 window.addEventListener("pagehide",stop);window.addEventListener("pageshow",schedule);
 sync();schedule();
}
window.CACoverRotation={shuffle,balanced,slides,rotate};
})();