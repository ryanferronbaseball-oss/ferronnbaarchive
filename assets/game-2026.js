/* Game pages — box scores (2026 redesign, round 2).
   1) Columns up to and including "Player" stay put while the table scrolls sideways.
   2) Game leaders are shaded: for each key stat, the highest value across every table
      with the same columns (usually one per team). Totals rows are ignored; ties all shade. */
(()=>{"use strict";
 const LEAD=new Set(["PTS","REB","AST","H","HR","RBI","YDS","TD","G","A","K","DIG","REC","SOG"]);
 const label=c=>c.textContent.replace(/\s+/g," ").trim().toUpperCase();
 const isTotal=tr=>/total|team-row/i.test(tr.className)||/^team$|total/i.test((tr.cells[0]?.textContent||"").trim())||/total/i.test((tr.cells[1]?.textContent||"").trim());
 const num=c=>{const t=(c?.textContent||"").trim();return /^[+-]?\d+(\.\d+)?$/.test(t)?parseFloat(t):null};
 function headOf(t){const r=t.tHead?.rows[0]||t.rows[0];return r?[...r.cells]:[]}
 function sticky(t,head){
  const p=head.findIndex(c=>label(c)==="PLAYER");
  if(p<0||p>1||t.dataset.g26s)return;t.dataset.g26s="1";
  const widths=[];for(let i=0;i<=p;i++)widths.push(head[i].getBoundingClientRect().width);
  for(const tr of t.rows){let left=0;for(let i=0;i<=p;i++){const c=tr.cells[i];if(!c)break;c.classList.add("g26-sticky");if(i===p)c.classList.add("g26-sticky-last");c.style.left=left+"px";left+=widths[i]}}
 }
 let legendDone=false;
 function run(){
  const groups=new Map();
  for(const t of document.querySelectorAll("main table, #app table, body>table")){
   if(!t.offsetParent||!t.tBodies[0])continue;
   const head=headOf(t);if(!head.some(c=>label(c)==="PLAYER"))continue;
   sticky(t,head);
   const rows=[...t.tBodies[0].rows].filter(r=>!isTotal(r));if(rows.length<3)continue;
   const sig=head.map(label).join("|");if(!groups.has(sig))groups.set(sig,[]);groups.get(sig).push({t,head,rows});
  }
  for(const list of groups.values()){
   const head=list[0].head;
   head.forEach((h,i)=>{
    if(!LEAD.has(label(h)))return;
    let max=-Infinity;for(const {rows} of list)for(const r of rows){const v=num(r.cells[i]);if(v!=null&&v>max)max=v}
    if(!(max>0))return;
    const hits=[];for(const {t,rows} of list){if(t.dataset.g26l)continue;for(const r of rows){const c=r.cells[i];if(num(c)===max)hits.push(c)}}
    if(hits.length>3)return; /* a many-way tie isn't a leader worth shading */
    for(const c of hits){c.classList.add("g26-lead");c.title="Game leader"}
   });
   for(const {t} of list)t.dataset.g26l="1";
  }
  if(!legendDone){
   const lead=document.querySelector("td.g26-lead");
   if(lead){const t=lead.closest("table");const box=t.closest(".scroll,.table-scroll,[class*=scroll]")||t;const lg=document.createElement("p");lg.className="g26-legend";lg.innerHTML='<span aria-hidden="true"></span>Shaded: game leader in that stat. The player column stays put while you swipe.';box.before(lg);legendDone=true}
  }
 }
 let timer=null;const schedule=()=>{clearTimeout(timer);timer=setTimeout(run,250)};
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});
 window.addEventListener("load",schedule,{once:true});
})();
