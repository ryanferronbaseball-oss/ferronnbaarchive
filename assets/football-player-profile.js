/* Football player profiles: source-aligned witnessed statistics and real tab panels.
   Existing archive rows, award sources and fantasy calculations remain unchanged. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.CAFootballProfile=api;})(typeof globalThis==="object"?globalThis:this,function(){
"use strict";
const n=v=>{if(v==null||String(v).trim()==="")return null;const s=String(v).replaceAll(",","").trim();return /^-?\d+(\.\d+)?$/.test(s)?Number(s):null};
const val=(r,k)=>r.stat_values?.[(r.stat_labels||[]).indexOf(k)];
const get=(rows,c)=>rows.filter(r=>r.category===c);
const sum=(rows,c,k)=>{const v=get(rows,c).map(r=>n(val(r,k)));return v.length&&v.every(x=>x!==null)?v.reduce((a,b)=>a+b,0):null};
const pair=(rows,c,k)=>{const v=get(rows,c).map(r=>String(val(r,k)??"").match(/^(\d+)\s*\/\s*(\d+)$/));return v.length&&v.every(Boolean)?v.reduce((a,m)=>[a[0]+Number(m[1]),a[1]+Number(m[2])],[0,0]):null};
const max=(rows,c,k)=>{const v=get(rows,c).map(r=>n(val(r,k)));return v.length&&v.every(x=>x!==null)?Math.max(...v):null};
const ratio=(a,b)=>a!==null&&b!==null&&b>0?a/b:null;
const fmt=(v,d=0)=>v==null?"—":Number(v).toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=p=>p&&p[1]>0?fmt(100*p[0]/p[1],1)+"%":"—";
const combined=(rows,cats,k)=>{const present=cats.filter(c=>get(rows,c).length);const v=present.map(c=>sum(rows,c,k));return v.length&&v.every(x=>x!==null)?v.reduce((a,b)=>a+b,0):null};
const gameCount=(rows,cats)=>new Set(rows.filter(r=>cats.includes(r.category)).map(r=>String(r.game_id))).size;
const roles=[["Passing",["passing"]],["Rushing / Receiving",["rushing","receiving"]],["Defense",["defensive","interceptions"]],["Kicking",["kicking"]],["Punting",["punting"]],["Returns",["kickReturns","puntReturns"]],["Fumbles",["fumbles"]]];
function headline(rows,gp,fantasy=[]){
 const role=roles.map(([name,cats],i)=>({name,cats,i,games:gameCount(rows,cats)})).filter(r=>r.games).sort((a,b)=>b.games-a.games||a.i-b.i)[0];
 const c=role?.name||"Recorded appearances",cards=[["GP",gp,"Games with a verified recorded appearance"]];
 const S=(cat,key)=>sum(rows,cat,key),M=(cat,key)=>max(rows,cat,key);
 const add=(label,v,title,d=0)=>cards.push([label,fmt(v,d),title]);
 const addText=(label,v,title)=>cards.push([label,v,title]);
 if(c==="Passing"){
  const p=pair(rows,"passing","C/ATT"),y=S("passing","YDS");
  addText("C/ATT",p?p.join("/"):"—","Completions / attempts");
  addText("CMP%",pct(p),"Completion percentage");
  add("PASS YDS",y,"Passing yards");add("YDS/G",ratio(y,role.games),"Passing yards per game with recorded passing statistics",1);
  add("PASS TD",S("passing","TD"),"Passing touchdowns");add("INT",S("passing","INT"),"Interceptions thrown");add("Y/A",ratio(y,p?.[1]??null),"Passing yards per attempt",1);
 }else if(c==="Rushing / Receiving"){
  add("CAR",S("rushing","CAR"),"Rushing attempts");add("RUSH YDS",S("rushing","YDS"),"Rushing yards");add("REC",S("receiving","REC"),"Receptions");add("REC YDS",S("receiving","YDS"),"Receiving yards");
  add("SCR YDS",combined(rows,["rushing","receiving"],"YDS"),"Recorded rushing plus receiving yards");
  add("SCR TD",combined(rows,["rushing","receiving"],"TD"),"Recorded rushing plus receiving touchdowns");
  const values=fantasy.map(r=>n(r.fantasy_ppr));add("PPR/G",values.length&&values.every(v=>v!==null)?values.reduce((a,b)=>a+b,0)/values.length:null,"Fantasy PPR per recorded fantasy performance",1);
 }else if(c==="Defense"){
  add("TKL",S("defensive","TOT"),"Total tackles");add("SOLO",S("defensive","SOLO"),"Solo tackles");add("SACK",S("defensive","SACKS"),"Sacks",1);add("TFL",S("defensive","TFL"),"Tackles for loss",1);add("PD",S("defensive","PD"),"Passes defended");add("QB HT",S("defensive","QB HTS"),"Quarterback hits");add("INT",S("interceptions","INT"),"Recorded interceptions");
 }else if(c==="Kicking"){
  const p=pair(rows,"kicking","FG"),xp=pair(rows,"kicking","XP");
  add("FGM",p?.[0]??null,"Field goals made");add("FGA",p?.[1]??null,"Field goal attempts");addText("FG%",pct(p),"Field goal percentage");add("FG LG",M("kicking","LONG"),"Longest made field goal");add("XPM",xp?.[0]??null,"Extra points made");addText("XP%",pct(xp),"Extra point percentage");add("PTS",S("kicking","PTS"),"Kicking points");
 }else if(c==="Punting"){
  const p=S("punting","NO"),y=S("punting","YDS");
  add("PUNT",p,"Punts");add("YDS",y,"Punt yards");add("AVG",ratio(y,p),"Gross yards per punt",1);add("LG",M("punting","LONG"),"Longest punt");add("IN20",S("punting","In 20"),"Punts inside the 20");add("TB",S("punting","TB"),"Touchbacks");add("P/G",ratio(p,role.games),"Punts per game with recorded punting statistics",1);
 }else if(c==="Returns"){
  const k=S("kickReturns","NO"),p=S("puntReturns","NO"),ky=S("kickReturns","YDS"),py=S("puntReturns","YDS");
  add("KR",k,"Kick returns");add("KR YDS",ky,"Kick return yards");add("KR AVG",ratio(ky,k),"Kick return average",1);add("PR",p,"Punt returns");add("PR YDS",py,"Punt return yards");add("PR AVG",ratio(py,p),"Punt return average",1);add("RET TD",combined(rows,["kickReturns","puntReturns"],"TD"),"Recorded return touchdowns");
 }else if(c==="Fumbles"){
  add("FUM",S("fumbles","FUM"),"Fumbles");add("LOST",S("fumbles","LOST"),"Fumbles lost");add("FR",S("fumbles","REC"),"Fumbles recovered");
 }else{
  add("ST",new Set(rows.filter(r=>r.category==="verified_starter"||(r.category==="participation"&&r.starter)).map(r=>r.game_id)).size,"Games explicitly recorded as verified starts");
 }
 return {role:c,cards};
}
function render(A,rows,seen,fantasy,opts={}){
 const el=id=>document.getElementById(id),esc=A.esc;
 const h=headline(rows,seen.length,fantasy);
 el("metrics").dataset.role=h.role;
 el("metrics").innerHTML=h.cards.map(([label,value,title])=>'<div class="metric" title="'+esc(title)+'"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>').join("");
 el("footballCoverage").textContent=h.role==="Recorded appearances"?"Verified appearances only; no individual stat line is recorded.":"Headline: "+h.role+" · recorded box-score categories only. — means unrecorded or incomplete, not zero.";
 const table=(heads,lines)=>'<div class="table-wrap"><table><thead><tr>'+heads.map(v=>'<th scope="col">'+esc(v)+'</th>').join("")+'</tr></thead><tbody>'+lines.map(line=>'<tr>'+line.map(v=>'<td>'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
 const byGame=new Map(seen.map(g=>[String(g.id),g]));
 const teamInfo=(g,r)=>{const side=r?.team===g.away_abbr||r?.team===g.away?"away":r?.team===g.home_abbr||r?.team===g.home?"home":null;const other=side==="away"?"home":"away";const score=side&&g[side+"_score"]!=null&&g[other+"_score"]!=null?[Number(g[side+"_score"]),Number(g[other+"_score"])]:null;return [r?.team||"—",side?g[other]:"—",score?(score[0]>score[1]?"W":score[0]<score[1]?"L":"T")+" "+score.join("–"):"—"];};
 const dateLink=g=>'<a href="./game.html?id='+encodeURIComponent(g.id)+'">'+esc(g.date)+'</a>';
 const boxLink=g=>'<a href="./game.html?id='+encodeURIComponent(g.id)+'">Box score ↗</a>';
 const ageHeaders=opts.showAge?["Age"]:[];
 const ageCells=g=>opts.showAge?['<span data-nfl-age="'+esc(g.date)+'">—</span>']:[];
 const attendance=seen.map(g=>[dateLink(g),...ageCells(g),...teamInfo(g,rows.find(r=>String(r.game_id)===String(g.id))).map(esc),esc(g.stadium||"—"),boxLink(g)]);
 el("games").classList.remove("game-grid");
 el("games").innerHTML=table(["Date",...ageHeaders,"Team","Opponent","Result","Venue","Game"],attendance);
 const cats=Object.values(A.GROUPS).flat().filter(([cat])=>get(rows,cat).length);
 const log=cat=>{
  const rr=get(rows,cat),labels=[...new Set(rr.flatMap(r=>r.stat_labels||[]))];
  return table(["Date",...ageHeaders,"Team","Opponent","Result",...labels,"Game"],rr.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).filter(r=>byGame.has(String(r.game_id))).map(r=>{const g=byGame.get(String(r.game_id));return [dateLink(g),...ageCells(g),...teamInfo(g,r).map(esc),...labels.map(k=>{const v=val(r,k);return esc(v==null||String(v).trim()===""?"—":v)}),boxLink(g)]}));
 };
 // Category totals preserve missing values and recompute weighted ratios.
 function total(cat,k,labels){
  const rr=get(rows,cat);
  if(["C/ATT","FG","XP"].includes(k)){const p=pair(rows,cat,k);return p?p.join("/"):"—"}
  if(k==="PCT"&&cat==="kicking")return pct(pair(rows,cat,"FG"));
  if(k==="AVG"){
   const d=cat==="passing"?pair(rows,cat,"C/ATT")?.[1]??null:sum(rows,cat,cat==="rushing"?"CAR":cat==="receiving"?"REC":"NO");
   return fmt(ratio(sum(rows,cat,"YDS"),d),1);
  }
  if(["LONG","LG"].includes(k))return fmt(max(rows,cat,k));
  if(k==="QBR"||k==="RTG")return rr.length===1?String(val(rr[0],k)||"—"):"—";
  if(k==="SACKS"&&cat==="passing"){
   const v=rr.map(r=>String(val(r,k)??"").match(/^(\d+)-(\d+)$/));
   if(v.every(Boolean)){const p=v.reduce((a,m)=>[a[0]+Number(m[1]),a[1]+Number(m[2])],[0,0]);return p.join("-")}return "—";
  }
  return fmt(sum(rows,cat,k),["TFL","SACKS"].includes(k)?1:0);
 }
 const summary=(subset,cat)=>{
  const rr=get(subset,cat),labels=[...new Set(rr.flatMap(r=>r.stat_labels||[]))];
  // total() reads the full profile; this table displays all witnessed category totals.
  return table(["GP",...labels],[[String(gameCount(subset,[cat])),...labels.map(k=>esc(total(cat,k,labels)))]]);
 };
 el("careerStats").innerHTML=Object.entries(A.GROUPS).map(([group,defs])=>{
  const list=defs.filter(([c])=>get(rows,c).length);
  return list.length?'<h3 class="fb-group-heading">'+esc(A.TITLES[group])+'</h3>'+list.map(([c,title])=>'<div class="fb-stat-section"><h4>'+esc(title)+'</h4>'+summary(rows,c)+'</div>').join(""):"";
 }).join("")||'<p class="note">No individual statistical category recorded.</p>';
 el("gameLogs").innerHTML=cats.map(([cat,title])=>'<section class="fb-stat-section"><h3>'+esc(title)+'</h3>'+log(cat)+'</section>').join("")+
 (get(rows,"verified_starter").length?'<section class="fb-stat-section"><h3>Verified starter appearances</h3>'+table(["Date","Team","Opponent","Result","Game"],get(rows,"verified_starter").slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).filter(r=>byGame.has(String(r.game_id))).map(r=>{const g=byGame.get(String(r.game_id));return [dateLink(g),...teamInfo(g,r).map(esc),boxLink(g)]}))+'</section>':"");
 const seasons=[...new Set(seen.map(g=>String(g.season||g.date.slice(0,4))))];
 el("footballSeasonRows").innerHTML=table(["Season","GP","Teams","W–L–T"],seasons.map(year=>{const games=seen.filter(g=>String(g.season||g.date.slice(0,4))===year);const teamList=[...new Set(games.map(g=>rows.find(r=>String(r.game_id)===String(g.id))?.team).filter(Boolean))];const results=games.map(g=>teamInfo(g,rows.find(r=>String(r.game_id)===String(g.id)))[2][0]);return [esc(year),String(games.length),esc(teamList.join(" / ")),results.every(x=>["W","L","T"].includes(x))?["W","L","T"].map(x=>results.filter(y=>x===y).length).join("–"):"—"]}));
 const highs=cats.flatMap(([cat,title])=>{const k=({passing:"YDS",rushing:"YDS",receiving:"YDS",defensive:"TOT",interceptions:"INT",fumbles:"REC",kicking:"PTS",punting:"YDS",kickReturns:"YDS",puntReturns:"YDS"})[cat];const a=get(rows,cat).filter(r=>n(val(r,k))!==null&&byGame.has(String(r.game_id))).sort((a,b)=>n(val(b,k))-n(val(a,k))||String(a.date).localeCompare(String(b.date)));return a.length?[[esc(title+" "+k),esc(val(a[0],k)),dateLink(byGame.get(String(a[0].game_id)))]]:[]});
 el("footballHighs").innerHTML=highs.length?table(["Statistic","High","Game"],highs):'<p class="note">No verified single-game statistic available.</p>';
 if(fantasy.length){const best=fantasy.filter(r=>n(r.fantasy_ppr)!==null).slice().sort((a,b)=>Number(b.fantasy_ppr)-Number(a.fantasy_ppr)||String(a.date).localeCompare(String(b.date)))[0];if(best&&byGame.has(String(best.game_id)))el("footballSignature").innerHTML='<div class="fb-signature"><small>BEST WITNESSED FANTASY PERFORMANCE</small><strong>'+esc(fmt(n(best.fantasy_ppr),2))+' PPR</strong>'+dateLink(byGame.get(String(best.game_id)))+'</div>';}
 const nav=el("footballProfileTabs"),panels=[...document.querySelectorAll("[data-fb-panel]")],buttons=[...nav.querySelectorAll("[data-fb-tab]")];
 const show=key=>{buttons.forEach(b=>{const active=b.dataset.fbTab===key;b.classList.toggle("active",active);b.setAttribute("aria-selected",String(active));b.tabIndex=active?0:-1});panels.forEach(p=>p.hidden=p.dataset.fbPanel!==key);};
 const awardTab=buttons.find(b=>b.dataset.fbTab==="awards");awardTab.hidden=el("careerHonors").hidden;
 buttons.forEach(b=>b.addEventListener("click",()=>show(b.dataset.fbTab)));
 nav.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;const visible=buttons.filter(b=>!b.hidden),i=visible.indexOf(document.activeElement);if(i<0)return;e.preventDefault();const next=e.key==="Home"?0:e.key==="End"?visible.length-1:(i+(e.key==="ArrowRight"?1:-1)+visible.length)%visible.length;show(visible[next].dataset.fbTab);visible[next].focus()});
 // Capture before existing badge handlers scroll to their linked award details.
 el("awardBadges").addEventListener("click",e=>{if(!awardTab.hidden&&e.target.closest("button,[href='#careerHonors'],.award-badge:not(a)"))show("awards")},true);
 show(location.hash==="#careerHonors"&&!awardTab.hidden?"awards":"overview");
}
return {headline,render};
});
