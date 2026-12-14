/* Shared player-only presentation layer. Move existing nodes, never recalculate data
   or recreate existing controls. Each adapter matches a verified profile template. */
(()=>{
"use strict";
const sport=location.pathname.split("/").filter(Boolean).slice(-2,-1)[0];
const specs={
 nba:[".hero","#headline",".tabs","#overviewPanel","#multiTeamsPanel"],
 wnba:[".hero","#headline",".tabs","#overviewPanel","#multiTeamsPanel"],
 college:[".hero","#headline",".tabs","#overviewPanel","#transferPanel"],
 "college-women":[".hero","#headline",".tabs","#overviewPanel","#transferPanel"],
 nfl:[".player-hero","#metrics","#footballProfileTabs","#fb-panel-overview"],
 cfb:[".player-hero","#metrics","#footballProfileTabs","#fb-panel-overview"],
 "college-baseball":[".cb-profile-hero",".cb-profile-headline","#profileTabs","#profile-overview",".cb-transfer-profile"],
 milb:[".mlb-profile-hero",".mlb-profile-headline-stats","#profileTabs","#profile-overview"],
 soccer:[".soccer-profile-head",".ca-soccer-headline",".ca-soccer-profile-tabs","#soccer-panel-overview"],
 "college-soccer":[".soccer-profile-head",".ca-soccer-headline",".ca-soccer-profile-tabs","#soccer-panel-overview"],
 "college-women-soccer":[".soccer-profile-head",".ca-soccer-headline",".ca-soccer-profile-tabs","#soccer-panel-overview"],
 "college-volleyball":[".soccer-profile-head",".metrics"],
 nhl:[".nhl-player-hero",".nhl-player-metrics","#nhl-player-tabs","#nhl-player-overview"]
};
const spec=specs[sport];if(!spec)return;
document.body.classList.add("ca-unified-player","ca-profile-"+sport);
const q=s=>s?document.querySelector(s):null;
function refresh(){
 const [heroSel,statsSel,tabSel,overviewSel,journeySel]=spec;
 const hero=q(heroSel),stats=q(statsSel);
 if(!hero||!stats||!hero.querySelector("h1"))return;
 const root=hero.closest(".ca-player-masthead")?.parentElement||hero.parentElement;
 if(!root)return;
 const tabs=q(tabSel),overview=q(overviewSel),journey=q(journeySel);
 if(!hero.closest(".ca-player-masthead")){
  if(stats.parentElement!==root)return;
  const shell=document.createElement("div");shell.className="ca-player-masthead";
  const summary=document.createElement("div");summary.className="ca-player-summary";
  const heading=document.createElement("div");heading.className="ca-player-summary-heading";
  const label=document.createElement("span");label.textContent="WITNESSED STATISTICS";
  const scope=document.createElement("small");scope.textContent="Attended games only";
  heading.append(label,scope);
  hero.classList.add("ca-player-hero");stats.classList.add("ca-player-headline");
  root.insertBefore(shell,hero);shell.append(hero,summary);summary.append(heading,stats);
 }
 if(tabs)tabs.classList.add("ca-player-tabs");
 if(overview)overview.classList.add("ca-player-overview");
 if(overview&&journey&&!overview.contains(journey)){
  const before=overview.querySelector("#bioTiles")?.previousElementSibling;
  if(before&&before.tagName==="H2")overview.insertBefore(journey,before);else overview.append(journey);
 }
 if(journey)journey.classList.add("ca-player-journey");
 const bio=q("#bioTiles");if(bio)bio.classList.add("ca-player-bio-grid");
 if(!tabs&&!root.querySelector(".ca-player-section-nav")){
  const sections=sport==="college-volleyball"?[...root.children].filter(e=>e.matches(".soccer-panel")).map((e,i)=>[e,e.querySelector("h2")?.textContent||"Section "+(i+1)]):[
   [q("#games"),"Games attended"],[q("#careerStats"),"Statistics"],[q("#pprStats"),"Fantasy"],[q("#gameLogs"),"Game Log"],[q("#careerHonors"),"Career honors"]];
  const visible=sections.filter(([el])=>el);
  if(visible.length){
   const nav=document.createElement("nav");nav.className="ca-player-section-nav";nav.setAttribute("aria-label","Player profile sections");
   visible.forEach(([el,label],i)=>{
    if(!el.id)el.id="ca-profile-section-"+i;
    const link=document.createElement("a");link.href="#"+el.id;link.textContent=label;
    if(el.hidden)link.hidden=true;
    nav.append(link);
    new MutationObserver(()=>{link.hidden=el.hidden}).observe(el,{attributes:true,attributeFilter:["hidden"]});
   });
   hero.closest(".ca-player-masthead").after(nav);
  }
 }
}
refresh();
const host=document.querySelector("#app")||document.querySelector("main");
if(host)new MutationObserver(()=>refresh()).observe(host,{childList:true,subtree:true});
})();
