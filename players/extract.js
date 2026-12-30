/* Combined profiles: read one level's numbers from its own rendered profile page.
   Used by the live page and by scripts/build_combined_players.py, so both always agree. */
window.CAReadProfile=doc=>{
 "use strict";
 const text=e=>(e?.textContent||"").replace(/\s+/g," ").trim();
 const hero=doc.querySelector(".mlb-profile-head"),tiles=doc.querySelector(".mlb-profile-headline-stats");
 const panel=doc.getElementById("profile-overview");
 if(!hero||!tiles||!panel)return null;
 const SHORT={"Games":"G","Games Started":"GS","Plate Appearances":"PA","At-bats":"AB","At Bats":"AB","Runs":"R","Hits":"H","Doubles":"2B","Triples":"3B","Home Runs":"HR","Walks":"BB","Strikeouts":"K","Stolen Bases":"SB","Innings":"IP","Batters Faced":"BF","Hits Allowed":"H","Earned Runs":"ER","Wins":"W","Losses":"L","Saves":"SV"};
 const gameUrl=a=>{const u=new URL(a.getAttribute("href"),doc.baseURI);return u.pathname.split("/").slice(-2).join("/")+u.search};
 const tile=e=>[text(e.querySelector("small")),text(e.querySelector("strong"))];
 const groups=[];let g=null;
 for(const e of panel.querySelectorAll("h2,h3,.mlb-profile-total")){
  if(e.matches("h2,h3")){const t=text(e);g=null;
   if(/in games you attended|from games you attended/i.test(t)&&/batting|hitting|pitching/i.test(t)){g={title:/pitching/i.test(t)?"Pitching":"Batting",stats:[]};groups.push(g)}}
  else if(g){const [k,v]=tile(e);g.stats.push([SHORT[k]||k,v])}
 }
 // Rates that a level lists only on its Advanced tab (minor leagues): add them after the totals.
 const RATE={"Batting Average":"BA","On-Base Percentage":"OBP","Slugging Percentage":"SLG","OPS":"OPS","ERA":"ERA","WHIP":"WHIP"};g=null;
 for(const e of doc.querySelectorAll("#profile-advanced :is(h3,.mlb-profile-total)")){
  if(e.matches("h3")){const t=text(e);g=/^batting efficiency/i.test(t)?groups.find(x=>x.title==="Batting"):/^pitching efficiency/i.test(t)?groups.find(x=>x.title==="Pitching"):null}
  else if(g){const [k,v]=tile(e),n=RATE[k];if(n&&!g.stats.some(s=>s[0]===n))g.stats.push([n,v])}
 }
 const best=panel.querySelector(".mlb-profile-signature"),link=best?.querySelector("a[href]");
 // Every honor and career tag, as shown on that level's own profile. "Seen in ..." tags are replaced by this page itself.
 const badges=[];
 for(const b of hero.querySelectorAll(".mlb-profile-badge,.milb-crossover-badge,.banana-ball-badge")){
  const label=text(b).replace(/\s*↗$/,"");if(!label||/SEEN IN/i.test(label)||badges.some(x=>x.text===label))continue;
  const href=b.getAttribute("href");
  badges.push({text:label,cls:[...b.classList].filter(c=>!/^(ca-standard-award|s26-)/.test(c)).join(" "),title:b.getAttribute("title")||"",href:/^https:/.test(href||"")?href:""});
 }
 // Owner's order for college baseball: MLB draft, national awards, conference awards oldest to newest, then the rest.
 if(hero.matches(".cb-profile-hero")){
  const rank=b=>/ Pick \d+/.test(b)?0:/All-American|Golden Spikes|Howser|Posey|Brooks Wallace|National|College World Series|CWS/i.test(b)?1:/WBC|Banana|ALUMNUS/i.test(b)?3:2;
  const year=b=>+(b.match(/\b(?:19|20)\d\d\b/)?.[0]||9999);
  badges.sort((x,y)=>rank(x.text)-rank(y.text)||year(x.text)-year(y.text));
 }
 const flags=[...hero.querySelectorAll(".mlb-player-country-flag")].map(f=>[text(f),f.getAttribute("aria-label")||""]);
 const position=text(doc.getElementById("mlbCareerPosition"));
 const bio=[...doc.querySelectorAll("#mlbBioDetails .mlb-profile-total")].map(tile);
 const recent=doc.querySelector(".cb-profile-games h3 a");
 const img=hero.querySelector(".mlb-profile-photo img");
 let photos=[];
 if(img){photos=[img.getAttribute("src"),img.dataset.fallback];try{photos.push(...JSON.parse(img.dataset.remaining||"[]"))}catch{}}
 return {
  name:text(hero.querySelector("h1")),
  team:text(hero.querySelector(".mlb-profile-team-name")),
  seen:text(hero.querySelector(".mlb-profile-seen")),
  badges,flags,position,bio,
  recent:recent?{line:text(recent),game:gameUrl(recent)}:null,
  groups:groups.filter(x=>x.stats.length),
  best:best?{score:text(best.querySelector("strong")),line:text(best.querySelector("span")),game:link?gameUrl(link):""}:null,
  photos:photos.filter(u=>/^https:\/\//.test(u||""))
 };
};
