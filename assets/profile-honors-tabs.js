/* Keep actual award data and existing event handlers; normalize presentation only. */
(()=>{
"use strict";
const body=document.body;if(!body.classList.contains("ca-feature-profile"))return;
const badgeSelectors=".hof-badge,.accolade-badge,.award-badge,.career-badge,#nbaStatus,.mlb-profile-badge,.milb-crossover-badge,.soccer-career-badge,.soccer-micro,.soccer-flag,.nhl-profile-badge,.banana-ball-badge";
const badgeGroups=".accolade-row,#awardBadges,.achievement-tags,.mlb-profile-achievements,.soccer-career-badges,.nhl-profile-achievements";
const tabGroups=".ca-player-tabs,#profileTabs,.ca-soccer-profile-tabs,#nhl-player-tabs,main .tabs,#honorTabs,.mlb-profile-award-tabs,.mlb-profile-log-tabs,.nfl-honor-tabs,.ca-player-section-nav";
const heroSelectors=".ca-player-hero,.mlb-profile-head,.hero,.player-hero,.soccer-profile-head,.nhl-player-hero";
const normalize=s=>String(s||"").toLowerCase().replace(/[_–—-]/g," ").replace(/\s+/g," ").trim();
const label=e=>normalize((e.dataset.honor||e.dataset.honorLink||"")+" "+e.textContent);
function honorRank(s){
 if(/hall of fame|\bhof\b/.test(s)&&!/franchise|team hall/.test(s))return 10;
 if(/nba 75|nba75|nfl 100|all time|all decade|retired|franchise honor|ring of honor/.test(s))return 15;
 if(/champion|championship|stanley cup|world series|super bowl|mls cup|supporters.*shield|team titles/.test(s)&&!/mvp|most valuable|most outstanding|conn smythe|player of the year/.test(s))return /conference/.test(s)?55:20;
 if(/finals mvp|world series mvp|super bowl mvp|lcs mvp|conn smythe|cws most outstanding|tournament mvp/.test(s))return 31;
 if(/\bmvp\b|most valuable|ballon d.or|the best fifa|hart trophy|cy young|heisman|national poy|national player of the year|national.*player of the year/.test(s))return 30;
 if(/dpoy|opoy|defensive player|offensive player|rookie|sixth man|most improved|comeback|vezina|norris|calder|selke|hank aaron|gold glove|silver slugger|platinum glove|trophy|golden boot|major.*award/.test(s))return 35;
 if(/all nba|all pro|all mlb|all america|all american|all defense|all defensive|all tournament|all star team/.test(s))return 40;
 if(/all star|pro bowl/.test(s))return 45;
 if(/conference poy|conference player|conference award|major conference/.test(s))return 56;
 if(/all conference|all freshman/.test(s))return 60;
 if(/olymp|world cup|world baseball classic|\bwbc\b|international/.test(s))return 70;
 if(/seen in|seen at|cross.?over/.test(s))return /college.*milb.*mlb/.test(s)?95:96;
 if(/alumn|reached mlb|played in|draft|pro career|professional career|banana ball|\bmls\b|\busl\b|\bg league\b/.test(s))return 90;
 return 65;
}
function mainRank(s){
 if(/overview|career totals|statistics from|^statistics$/.test(s))return 10;
 if(/advanced/.test(s))return 20;
 if(/^fielding$/.test(s))return 25;
 if(/split/.test(s))return 30;
 if(/games attended|games you attended/.test(s))return 39;
 if(/game log|match log/.test(s))return 40;
 if(/personal high|career high|best performance/.test(s))return 50;
 if(/statcast|tracking|fantasy/.test(s))return 60;
 if(/milestone/.test(s))return 70;
 if(/award|honor/.test(s))return 90;
 return 80;
}
function sortNodes(nodes,rank){
 if(nodes.length<2)return;
 const parent=nodes[0].parentNode;
 if(!nodes.every(e=>e.parentNode===parent))return;
 const sorted=nodes.slice().sort((a,b)=>rank(a)-rank(b));
 if(sorted.every((e,i)=>e===nodes[i]))return;
 // Replace only target slots, preserving other children and all listeners.
 const anchors=nodes.map(e=>{const mark=document.createComment("profile-order");parent.insertBefore(mark,e);return mark});
 anchors.forEach((mark,i)=>{parent.insertBefore(sorted[i],mark);mark.remove()});
}
function refresh(){
 const heroes=[...document.querySelectorAll(heroSelectors)].filter(e=>e.querySelector("h1"));
 for(const hero of heroes){
  for(const e of hero.querySelectorAll(badgeSelectors))e.classList.add("ca-standard-award");
  for(const group of hero.querySelectorAll(badgeGroups)){
   const badges=[...group.children].filter(e=>e.matches(badgeSelectors));
   // Existing college styles use flex order; replace it with the DOM order.
   badges.forEach(e=>{if(e.style.order!=="0")e.style.order="0"});
   sortNodes(badges,e=>honorRank(label(e)));
  }
  // Keep career awards ahead of pathway badges where separate rows exist.
  for(const host of new Set([...hero.querySelectorAll(".mlb-profile-achievements,.soccer-career-badges")].map(e=>e.parentElement))){
   const groups=[...host.children].filter(e=>e.matches(".mlb-profile-achievements,.soccer-career-badges"));
   sortNodes(groups,e=>/career accomplishments|career honors/.test(normalize(e.getAttribute("aria-label")))?0:1);
  }
 }
 for(const group of document.querySelectorAll(tabGroups)){
  const items=[...group.children].filter(e=>e.matches("button,a"));
  items.forEach(e=>e.classList.add("ca-standard-tab"));
  const isHonor=group.matches("#honorTabs,.mlb-profile-award-tabs,.nfl-honor-tabs");
  if(isHonor)sortNodes(items,e=>honorRank(label(e)));
  else if(!group.matches(".mlb-profile-log-tabs"))sortNodes(items,e=>mainRank(normalize(e.textContent)));
 }
 for(const host of document.querySelectorAll("#careerHonors,#soccerCareerHonors,#careerHonorGroups")){
  const groups=[...host.children].filter(e=>e.matches(".nhl-honor-group,.soccer-honor-category,.cfb-honor-group"));
  sortNodes(groups,e=>honorRank(normalize(e.querySelector("h3")?.textContent)));
 }
 for(const e of document.querySelectorAll(".nhl-honor,.mlb-honor-year,.nfl-honor-years span"))e.classList.add("ca-standard-award");
}
refresh();
const host=document.querySelector("main")||body;
new MutationObserver(refresh).observe(host,{childList:true,subtree:true});
})();
