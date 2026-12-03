/* NFL career biography: verified identity, independent of witnessed statistics. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.CANFLBio=api;})(typeof globalThis==="object"?globalThis:this,function(){
"use strict";
const norm=s=>String(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const validDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||""))return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s};
function ageAt(birth,date){if(!validDate(birth)||!validDate(date))return null;const n=Number(date.slice(0,4))-Number(birth.slice(0,4))-(date.slice(5)<birth.slice(5)?1:0);return n>=0?n:null}
const label=x=>typeof x==="string"?x:typeof x==="object"&&x?(x.displayName||x.name||x.shortName||x.abbreviation||null):null;
const allowed=u=>typeof u==="string"&&/^https:\/\/(?:site\.api\.espn\.com|sports\.core\.api\.espn\.com|www\.espn\.com)\//.test(u);
const endpoints=["https://site.api.espn.com/apis/common/v3/sports/football/nfl/athletes/","https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/athletes/"];
function checked(a,id,names,first,url){
 if(String(a?.id)!==id||![a.displayName,a.fullName,a.shortName,[a.firstName,a.lastName].filter(Boolean).join(" ")].some(n=>names.has(norm(n))))return null;
 const b={player_id:id,sources:{}};
 const set=(k,v)=>{if(v!=null&&String(v).trim()!==""){b[k]=v;b.sources[k]=url}};
 const birth=String(a.dateOfBirth||a.birthDate||"").slice(0,10),age=ageAt(birth,first);
 if(age!==null&&age>=16&&age<=65)set("birth_date",birth);
 set("position",label(a.position));set("college",label(a.college)||label(a.school));
 set("height",a.displayHeight);if(typeof a.height==="number"&&a.height>=55&&a.height<=90)set("height_inches",a.height);
 if(typeof a.weight==="number"&&a.weight>=100&&a.weight<=450)set("weight_lbs",a.weight);
 const d=a.draft;if(d&&typeof d==="object"){const year=Number(d.year);if(Number.isInteger(year)&&year>=1936&&year<=Number(first.slice(0,4))){set("draft_year",year);if(Number(d.round)>0)set("draft_round",Number(d.round));if(Number(d.selection||d.pick)>0)set("draft_pick",Number(d.selection||d.pick));set("draft_team",label(d.team))}if(d.undrafted===true)set("draft_status","Undrafted")}
 return b;
}
function merge(a,b){const r={...a,sources:{...(a.sources||{})}};for(const [k,v] of Object.entries(b||{}))if(k!=="sources"&&r[k]==null){r[k]=v;if(b.sources?.[k])r.sources[k]=b.sources[k]}return r}
async function fetchJson(url){const r=await fetch(url,{signal:AbortSignal.timeout(6500),cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);return r.json()}
async function render(rows,seen){
 const el=id=>document.getElementById(id);if(!el("nflBioTiles")||!rows.length||!seen.length)return;
 const id=String(rows[0].athlete_id),names=new Set(rows.map(r=>norm(r.player))),dates=seen.map(g=>g.date).filter(validDate).sort(),first=dates[0],last=dates.at(-1);
 const esc=s=>String(s??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const tiles=items=>items.map(([k,v])=>'<div class="fb-bio-tile"><small>'+esc(k)+'</small><strong>'+esc(v??"—")+'</strong></div>').join("");
 function draw(b){
  const firstAge=ageAt(b.birth_date,first),lastAge=ageAt(b.birth_date,last);
  const height=b.height||(b.height_inches?Math.floor(b.height_inches/12)+"′ "+(b.height_inches%12)+"″":null);
  const draft=b.draft_status||(b.draft_year?[b.draft_year,b.draft_round?"Rd "+b.draft_round:null,b.draft_pick?"Pick "+b.draft_pick:null,b.draft_team].filter(Boolean).join(" · "):null);
  el("nflBioTiles").innerHTML=tiles([["Position",b.position],["College",b.college],["Birth date",b.birth_date],["Height",height],["Weight",b.weight_lbs?b.weight_lbs+" lb":null],["NFL draft",draft],["Age when first seen",firstAge],["Age when last seen",lastAge]]);
  el("nflWitnessTimeline").innerHTML=tiles([["First seen",first],["Last seen",last],["Age first seen",firstAge],["Age last seen",lastAge]]);
  const summary=[b.position,b.college,height,firstAge!==null&&lastAge!==null?"Age seen: "+(firstAge===lastAge?firstAge:firstAge+"–"+lastAge):null].filter(Boolean);
  el("nflBioSummary").textContent=summary.join(" · ");el("nflBioSummary").hidden=!summary.length;
  document.querySelectorAll("[data-nfl-age]").forEach(e=>{e.textContent=ageAt(b.birth_date,e.dataset.nflAge)??"—"});
  const sources=[...new Set(Object.values(b.sources||{}).filter(allowed))];
  el("nflBioSource").innerHTML=sources.length?"Career biography: "+sources.map((s,i)=>'<a href="'+esc(s)+'" target="_blank" rel="noopener">ESPN athlete record'+(sources.length>1?" "+(i+1):"")+" ↗</a>").join(" · ")+" · Ages calculated on actual attended game dates.":"Biography not yet verified; witnessed statistics remain available.";
 }
 draw({});
 let b={};
 try{const registry=await fetchJson("./data/player_bios.json"),local=registry[id];if(local&&String(local.player_id)===id&&names.has(norm(local.name))){b=local;draw(b)}}catch(e){}
 if(!/^\d+$/.test(id)||!first||["birth_date","position","college"].every(k=>b[k]))return;
 for(const base of endpoints){
  try{const url=base+id,d=await fetchJson(url),a=d.athlete||d,record=checked(a,id,names,first,url);if(!record)continue;
   if(!record.college&&a.college?.$ref){const ref=a.college.$ref.replace(/^http:/,"https:");if(allowed(ref)){try{const c=label(await fetchJson(ref));if(c){record.college=c;record.sources.college=ref}}catch(e){}}}
   b=merge(b,record);draw(b);if(["birth_date","position","college"].every(k=>b[k]))break;
  }catch(e){}
 }
}
return {ageAt,checked,render};
});
