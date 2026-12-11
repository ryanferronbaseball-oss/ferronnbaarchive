/* Sport archive pages — 2026 redesign, round 2.
   1) Latest-game cards: turn "Away at Home" + "109 — 91" into two scoreboard rows (winner bold).
      Cards whose text can't be parsed are left exactly as they were.
   2) Player headers: show the first 4 honors and fold the rest behind "+N more". */
(()=>{"use strict";
 const DASH=/\s[–—-]\s|[–—]/;
 const lastInt=s=>{const m=String(s).match(/(\d+)(?!.*\d)/);return m?m[1]:null};
 const firstInt=s=>{const m=String(s).match(/\d+/);return m?m[0]:null};
 function board(card){
  if(card.dataset.s26)return;card.dataset.s26="1";
  const h3=card.querySelector(":scope>h3"),sc=card.querySelector(":scope>.game-score");
  if(!h3||!sc)return;
  const teams=h3.textContent.replace(/\s+/g," ").trim().split(/\s+(?:at|@|vs\.?|v\.?)\s+/i);
  const txt=sc.textContent.replace(/\s+/g," ").trim();
  if(teams.length!==2||!DASH.test(txt))return;
  const i=txt.search(DASH),left=txt.slice(0,i),right=txt.slice(i).replace(/^\s*[–—-]\s*/,"");
  const a=lastInt(left),h=firstInt(right);
  if(a==null||h==null)return;
  const an=+a,hn=+h,rows=document.createElement("div");rows.className="s26-rows";
  for(const [name,s,win] of [[teams[0],a,an>hn],[teams[1],h,hn>an]]){
   const r=document.createElement("div");r.className="s26-team"+(win?" s26-w":"");
   const n=document.createElement("span");n.textContent=name;const b=document.createElement("b");b.textContent=s;r.append(n,b);rows.append(r)}
  h3.after(rows);card.classList.add("s26-board");
 }
 function honors(row){
  if(row.dataset.s26)return;
  const items=[...row.children].filter(e=>e.offsetParent!==null&&!e.classList.contains("s26-more-honors"));
  if(items.length<=5)return;
  row.dataset.s26="1";
  const extra=items.slice(4);extra.forEach(e=>e.classList.add("s26-honor-hidden"));
  const btn=document.createElement("button");btn.type="button";btn.className="s26-more-honors";btn.textContent="+"+extra.length+" more";btn.setAttribute("aria-expanded","false");
  btn.addEventListener("click",()=>{const open=btn.getAttribute("aria-expanded")!=="true";extra.forEach(e=>e.classList.toggle("s26-honor-hidden",!open));btn.setAttribute("aria-expanded",String(open));btn.textContent=open?"Show fewer":"+"+extra.length+" more"});
  row.append(btn);
 }
 let queued=false;
 const run=()=>{queued=false;
  document.querySelectorAll("#recentGames>.game-card,.ca-overview-recent>.game-card").forEach(board);
  document.querySelectorAll(".ca-player-hero .accolade-row,.nhl-profile-achievements,.player-hero [class*=achievement],.soccer-profile-head [class*=honor],.mlb-profile-hero [class*=accolade]").forEach(r=>{if(r.children.length)honors(r)});
 };
 const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(run)}};
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",schedule);else schedule();
 window.addEventListener("load",()=>setTimeout(run,300),{once:true});
})();
