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
// Best-to-worst award ladder (owner request 2026-12-11), lower = better. College pages rank every
// conference honor below national ones. A badge can set data-honor-order to override (college baseball).
const COLLEGE=/^(college|college-women|college-baseball|cfb|college-soccer|college-volleyball)$/.test(location.pathname.split("/").slice(-2,-1)[0]||"");
function honorRank(s,college=COLLEGE){
 const bare=s.replace(/[^a-z0-9& ]/g," ").replace(/\s+/g," ").trim();
 const team=/second|2nd/.test(s)?1:/third|3rd/.test(s)?2:/\bhm\b|honorable/.test(s)?3:0;
 // Hall of Fame (the sport's main hall only; team halls are franchise honors)
 if(/^(hof )?hall of fame|hockey hall of fame|pro football hall|baseball hall of fame|naismith.*hall/.test(bare))return 10;
 if(/nba 75|nba75|nfl 100|all time team/.test(s))return 12;
 if(/all decade/.test(s))return 13;
 // Pathways, draft and cross-level badges (checked early so "nfl draft" etc. never look like awards)
 if(/seen in|seen at|cross.?over/.test(s))return /college.*milb.*mlb/.test(s)?95:96;
 if(/alumn|reached (mlb|nfl|nba)|nfl roster|draft|\bpick \d|euroleague|pro career|professional progression|banana ball|^(mls|usl championship|usl league one|efl championship|liga mx)$/.test(bare))return 90;
 // Championship-series MVPs
 if(/finals mvp|world series mvp|super bowl mvp|lcs mvp|conn smythe|cws most outstanding|most outstanding player|tournament mvp|final four|\bmop\b/.test(s))return /lcs/.test(s)?25:24;
 // College: anything tied to a conference (POY, DPOY, champion, all-conference, all-freshman)
 if(college&&!/national|ncaa|all america\b|all american(?! athletic)|golden spikes|howser|heisman|wooden|naismith|walter camp|player of the tournament/.test(s)){
  if(/all conference|all freshman|first team|second team|third team|^all /.test(bare))return /freshman/.test(s)&&!/all conference/.test(s)?59:56+team;
  if(/champion/.test(s))return 50;
  if(/\bpoy\b|player of the year|most valuable|\bmvp\b|co player/.test(s)&&!/defensive|offensive|freshman|newcomer|rookie|pitcher|goalkeeper|midfielder|forward|defender/.test(s))return 51;
  if(/\bdpoy\b|\bopoy\b|defensive|offensive|pitcher|goalkeeper|midfielder|forward|defender|field player/.test(s))return 52;
  if(/\bfoy\b|\broy\b|\bnoy\b|freshman|rookie|newcomer/.test(s))return 53;
  if(/of the year|award/.test(s))return 54;
 }
 // League / national MVP-level
 if(/\bnational poy\b|national player of the year|\bmvp\b|most valuable|ballon d.or|the best fifa|hart trophy|heisman|golden spikes|howser|wooden award/.test(s))return 20;
 if(/cy young|national pitcher of the year/.test(s))return 21;
 // Titles
 if(/(world series|super bowl) champion|stanley cup|mls cup|nba champion|wnba champion|ncaa champion|national champion|league champion|championships$/.test(bare))return 22;
 if(/supporters.*shield/.test(s))return 23;
 // Other major individual awards
 if(/rookie of the year|\broy\b|calder/.test(s))return 28;
 if(/\bdpoy\b|defensive player of the year|norris|vezina|selke|\bopoy\b|offensive player of the year|nhl individual awards/.test(s))return 26;
 if(/platinum glove/.test(s))return 27;
 if(/^caf african player of the year/.test(bare))return 25;
 if(/world xi/.test(s))return 30;
 if(/all nba|all wnba|all pro|all mlb|all nhl|all star teams|all star & all rookie|all america\b|all american(?! athletic)/.test(s))return (/freshman/.test(s)?33:30+team);
 if(/team of the (season|year|tournament)|best xi/.test(s))return /champions league/.test(s)?31:32;
 if(/sixth man|most improved|comeback|hank aaron|man of the year|golden boot|golden glove|golden shoe|golden bull|top scorer|of the year|of the season|of the tournament|debutant|best foreign player|trophy|award|mls honors|mls individual/.test(s))return 29;
 if(/all defense|all defensive|gold glove|silver slugger|all rookie/.test(s))return 34;
 if(/all tournament|all cws/.test(s))return 36;
 // Franchise honors, then All-Star selections
 if(/retired|ring of honor|franchise honor|hall of fame|halls/.test(s))return 37;
 if(/all star|pro bowl/.test(s))return 38;
 // International
 if(/olympic medal/.test(s))return 69;
 if(/olymp|world cup|world baseball classic|\bwbc\b|international|iihf/.test(s))return 70;
 if(/other pro/.test(s))return 75;
 return 65;
}
const honorOrder=e=>e.dataset&&e.dataset.honorOrder!=null&&e.dataset.honorOrder!==""?-1e9+Number(e.dataset.honorOrder):honorRank(label(e));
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
   sortNodes(badges,honorOrder);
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
  if(isHonor)sortNodes(items,honorOrder);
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
