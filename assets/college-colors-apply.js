/* School colors on college game pages (football, baseball, soccer, volleyball).
   Needs assets/college-team-colors.js. Reads the two team names from the score header, then:
   - colors the stripe above each team in the score header,
   - adds a team-color bar to team section headings (e.g. "#4 Texas · Away", "San Diego"),
   - underlines team columns in team-stat tables and puts a color dot by team names in
     inning / quarter / set tables,
   - marks short team labels inside box scores (e.g. "USD", "WNMU").
   Basketball pages use assets/basketball-boxscore.js instead. */
(()=>{"use strict";
 const T=window.CATeamColors;if(!T)return;
 const css=`
 .ca-game-scorecard[data-cc] .ca-game-score-side{border-top:4px solid var(--cc-accent,transparent);padding-top:12px}
 .ca-game-scorecard[data-cc] .ca-game-score-away{--cc-accent:var(--away-accent)}
 .ca-game-scorecard[data-cc] .ca-game-score-home{--cc-accent:var(--home-accent)}
 .cc-team-head{border-left:4px solid var(--cc)!important;padding-left:10px!important}
 th.cc-team-th{box-shadow:inset 0 -3px 0 var(--cc)!important}
 .cc-team-dot::before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--cc);margin-right:8px;vertical-align:baseline;flex:none}
 .cc-team-tag{border-left:3px solid var(--cc)!important;padding-left:6px!important}`;
 const style=document.createElement("style");style.textContent=css;document.head.append(style);
 const text=el=>(el?.textContent||"").replace(/\s+/g," ").trim();
 function run(){
  if(document.body.classList.contains("nba-game-refresh"))return;
  const sc=document.querySelector(".ca-game-scorecard");if(!sc)return;
  const teamEls=[...sc.querySelectorAll(".ca-game-score-team")];if(teamEls.length!==2)return;
  const names=teamEls.map(text),key=names.join("|");
  const ids=names.map(T.idFor),cols=ids.map(id=>id?window.CACollegeColors[id]:null);
  if(!cols[0]&&!cols[1]){sc.dataset.cc=key;return;}
  const bar=T.pick(cols[0],cols[1]);
  sc.dataset.cc=key;
  const acc=cols.map(c=>c?T.accent(c):null);
  if(acc[0])sc.style.setProperty("--away-accent",acc[0]);
  if(acc[1])sc.style.setProperty("--home-accent",acc[1]);
  const color={};if(ids[0]&&cols[0])color[ids[0]]=bar.away;if(ids[1]&&cols[1])color[ids[1]]=bar.home;
  const colorFor=t=>{if(!t||t.length>48)return null;const id=T.idFor(t);return id&&color[id]?color[id]:null;};
  const root=document.querySelector("main")||document.body;
  const mark=(el,cls,c)=>{if(el.dataset.ccDone===c)return;el.classList.add(cls);el.style.setProperty("--cc",c);el.dataset.ccDone=c;};
  for(const h of root.querySelectorAll("h2,h3,h4")){if(sc.contains(h))continue;const c=colorFor(text(h));if(c)mark(h,"cc-team-head",c);}
  for(const th of root.querySelectorAll("th")){if(sc.contains(th))continue;const c=colorFor(text(th));if(c)mark(th,"cc-team-th",c);}
  for(const t of root.querySelectorAll("table")){
   if(sc.contains(t))continue;
   const first=text(t.tHead?.rows[0]?.cells[0]||t.rows[0]?.cells[0]);
   if(!/^(team|teams|school|club)$/i.test(first))continue;
   for(const r of t.tBodies[0]?.rows||[]){const cell=r.cells[0];const c=colorFor(text(cell));if(c)mark(cell,"cc-team-dot",c);}
  }
  for(const el of root.querySelectorAll("span,small,strong,b,p,div,em,caption,dt")){
   if(el.children.length||sc.contains(el)||el.closest("a,th,td.cc-team-dot,h2,h3,h4,select,option,nav,.cc-team-head"))continue;
   const t=text(el);if(!t||t.length>40)continue;const c=colorFor(t);if(c)mark(el,"cc-team-tag",c);
  }
 }
 let timer=null;const schedule=()=>{clearTimeout(timer);timer=setTimeout(run,150)};
 new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true});
 if(document.readyState!=="loading")schedule();else document.addEventListener("DOMContentLoaded",schedule);
})();
