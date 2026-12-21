(()=>{
"use strict";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=v=>new Date(v+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
const fmt=v=>Number(v).toLocaleString("en-US",{maximumFractionDigits:2});
const num=v=>Number(v)||0, yes=v=>v!=null&&v!=="";
const asInt=v=>Math.round(num(v)), pad=v=>String(v).padStart(2,"0");
const playerUrl=p=>"./player.html?id="+encodeURIComponent(p.player_id);
const gameUrl=g=>"./game.html?id="+encodeURIComponent(g.attendance_id);
function nav(active){
if(active==="player")active="players";
const paths=[["index.html","Overview","home"],["game.html","Games","games"],["stats.html","Players","players"],["franchises.html","Franchises","franchises"],["multiple-teams.html","Multiple Teams","multiple-teams"],["three-level.html","★ Three-Level Club","three-level"],["hall-of-fame.html","★ Hall of Fame","hof"],["statcast.html","Statcast","statcast"],["records.html","Records","records"],["witnessed-milestones.html","Milestones","milestones"],["best-pitching-matchups.html","Pitching Matchups","best-pitching"],["coaches.html","Coaches","coaches"],["umpires.html","Umpires","umpires"]];
return '<header class="archive-header"><a class="archive-logo" href="./index.html">COURTSIDE ARCHIVE<small>EVERY GAME HAS A STORY · MLB</small></a><nav class="archive-nav" aria-label="MLB archive navigation">'
+paths.map(([href,name,key])=>'<a href="./'+href+'"'+(active===key?' aria-current="page"':'')+'>'+name+'</a>').join("")
+'</nav><a href="../index.html" class="back-link">All sports ↗</a></header>';
}
async function fetchJSON(path,fallback){
try{let res=await fetch(path,{cache:"no-store"});if(!res.ok)return fallback;return await res.json()}catch(e){return fallback}}
async function load(){
const attendance=await fetchJSON("./data/attendance.json",[]);
if(!attendance.length)throw Error("Original MLB game log unavailable");
const games=await fetchJSON("./data/games.json",attendance),rows=await fetchJSON("./data/player_stats.json",[]),scores=await fetchJSON("./data/scoring_plays.json",{}),decisions=await fetchJSON("./data/decisions.json",{}),recaps=await fetchJSON("./data/game_recaps.json?v=mlb-game-recaps-20261114-4",{});
// Exclude explicit non-appearances returned by the source (not zero-out outings).
const activeRows=rows.filter(r=>!(r.pitching?.gamesPitched===0&&r.batting_slot==null&&!["plateAppearances","atBats","runs","stolenBases","caughtStealing"].some(k=>num(r.batting?.[k])>0)&&!["gamesStarted","chances"].some(k=>num(r.fielding?.[k])>0)));
const byGame=new Map(games.map(g=>[String(g.attendance_id),g]));
const playerMap=new Map();
for(const r of activeRows){
const id=String(r.player_id);let p=playerMap.get(id);
if(!p){p={player_id:r.player_id,name:r.name,team_ids:new Set(),teams:new Set(),games:new Set(),rows:[],batting:[],pitching:[],fielding:[]};playerMap.set(id,p)}
p.games.add(r.game_pk);p.teams.add(r.team);p.team_ids.add(r.team_id);p.rows.push(r);
if(r.batting&&["plateAppearances","atBats","runs","stolenBases","caughtStealing"].some(k=>num(r.batting[k])>0))p.batting.push(r);
if(r.pitching&&num(r.pitching.gamesPitched)>0)p.pitching.push(r);
if(fieldingActive(r))p.fielding.push(r);
}
for(const p of playerMap.values()){p.game_count=p.games.size;p.teams=[...p.teams];p.team_ids=[...p.team_ids];}
return {attendance,games,rows:activeRows,scores,decisions,recaps,players:[...playerMap.values()],byGame,byPlayer:playerMap};
}

// Fielding: use verified defensive participation, not every offensive box-score row.
// Pitchers with a zero-out appearance still qualify when gamesPitched is positive.
const fieldingPositions=new Set(["C","1B","2B","3B","SS","LF","CF","RF","OF","IF"]);
const fieldCount=(r,k)=>{const v=r.fielding?.[k];return v!=null&&v!==""&&Number.isInteger(Number(v))&&Number(v)>=0?Number(v):null};
function fieldingActive(r){return !!r.fielding&&(fieldingPositions.has(String(r.position||"").toUpperCase())||num(r.pitching?.gamesPitched)>0||["gamesStarted","putOuts","assists","errors","passedBall","pickoffs","caughtStealing","stolenBases"].some(k=>fieldCount(r,k)>0))}
function catcherActive(r){return fieldingActive(r)&&String(r.position||"").toUpperCase()==="C"}
function fieldingValue(r,key){
 if(!fieldingActive(r))return null;
 if(["catcherCaughtStealing","catcherStolenBases","passedBall","catcherPickoffs","catcherAttempts"].includes(key)){
  if(!catcherActive(r))return null;
  if(key==="catcherAttempts"){const c=fieldCount(r,"caughtStealing"),s=fieldCount(r,"stolenBases");return c==null||s==null?null:c+s}
  return fieldCount(r,({catcherCaughtStealing:"caughtStealing",catcherStolenBases:"stolenBases",catcherPickoffs:"pickoffs"})[key]||key);
 }
 if(key==="chances"||key==="fieldingPct"){const a=fieldCount(r,"assists"),p=fieldCount(r,"putOuts"),e=fieldCount(r,"errors");if([a,p,e].some(v=>v==null))return null;const tc=a+p+e;return key==="chances"?tc:tc?(a+p)/tc:null}
 return fieldCount(r,key);
}
function fieldingTotals(rows){
 const active=rows.filter(fieldingActive),catchers=active.filter(catcherActive),sum=(list,k)=>list.length&&list.every(r=>fieldingValue(r,k)!=null)?list.reduce((a,r)=>a+fieldingValue(r,k),0):null;
 const out={games:new Set(active.map(r=>r.game_pk)).size,catcherGames:new Set(catchers.map(r=>r.game_pk)).size};
 for(const k of ["putOuts","assists","errors","chances"])out[k]=sum(active,k);
 for(const k of ["catcherCaughtStealing","catcherStolenBases","passedBall","catcherPickoffs","catcherAttempts"])out[k]=sum(catchers,k);
 out.fieldingPct=out.chances>0&&out.putOuts!=null&&out.assists!=null?(out.putOuts+out.assists)/out.chances:null;
 out.catcherCsPct=out.catcherAttempts>0&&out.catcherCaughtStealing!=null?out.catcherCaughtStealing/out.catcherAttempts:null;
 return out;
}

const bFields=["plateAppearances","atBats","runs","hits","doubles","triples","homeRuns","rbi","baseOnBalls","strikeOuts","hitByPitch","stolenBases","caughtStealing","sacFlies","sacBunts","totalBases","intentionalWalks","groundIntoDoublePlay","leftOnBase"];
const pFields=["outs","hits","runs","earnedRuns","baseOnBalls","strikeOuts","homeRuns","numberOfPitches","battersFaced","wins","losses","saves","gamesStarted","holds","blownSaves","saveOpportunities","strikes","hitBatsmen","wildPitches","balks"];
const abbr={plateAppearances:"PA",atBats:"AB",runs:"R",hits:"H",doubles:"2B",triples:"3B",homeRuns:"HR",rbi:"RBI",baseOnBalls:"BB",strikeOuts:"SO",hitByPitch:"HBP",stolenBases:"SB",caughtStealing:"CS",totalBases:"TB",inningsPitched:"IP",earnedRuns:"ER",outs:"Outs",battersFaced:"BF",numberOfPitches:"Pitches",wins:"W",losses:"L",saves:"SV",average:"AVG",onBasePercentage:"OBP",sluggingPercentage:"SLG",ops:"OPS",era:"ERA",whip:"WHIP",k9:"K/9",bb9:"BB/9",putOuts:"PO",assists:"A",errors:"E",chances:"TC",fieldingPct:"FLD%",catcherGames:"C G",catcherCaughtStealing:"CS",catcherStolenBases:"SB allowed",catcherAttempts:"SB attempts",catcherCsPct:"CS%",passedBall:"PB",catcherPickoffs:"PK"};
// Regular-season run environments applied to all witnessed games, including postseason.
const seasonConstants={"2003":{"lg":0.327808,"scale":1.19409,"bb":0.706034,"hbp":0.735886,"s":0.891118,"d":1.24935,"t":1.57175,"hr":1.99954,"rpa":0.122583,"fip":3.0315219879150392},"2005":{"lg":0.325883,"scale":1.2077,"bb":0.702844,"hbp":0.733037,"s":0.890038,"d":1.25235,"t":1.57843,"hr":2.01666,"rpa":0.119843,"fip":3.0200311660766603},"2006":{"lg":0.331513,"scale":1.17049,"bb":0.708232,"hbp":0.737494,"s":0.889658,"d":1.2408,"t":1.55684,"hr":1.9702,"rpa":0.125479,"fip":3.1467477798461916},"2007":{"lg":0.331052,"scale":1.19172,"bb":0.711234,"hbp":0.741027,"s":0.895951,"d":1.25347,"t":1.57523,"hr":1.99946,"rpa":0.123643,"fip":3.2396051406860353},"2008":{"lg":0.328345,"scale":1.21141,"bb":0.708285,"hbp":0.738571,"s":0.896054,"d":1.25948,"t":1.58656,"hr":2.02433,"rpa":0.120369,"fip":3.132018280029297},"2009":{"lg":0.328664,"scale":1.21048,"bb":0.707178,"hbp":0.73744,"s":0.894801,"d":1.25794,"t":1.58477,"hr":2.02333,"rpa":0.119837,"fip":3.0970837593078615},"2010":{"lg":0.320986,"scale":1.2507,"bb":0.701215,"hbp":0.732482,"s":0.895073,"d":1.27028,"t":1.60797,"hr":2.07196,"rpa":0.114835,"fip":3.077842426300049},"2011":{"lg":0.315972,"scale":1.26416,"bb":0.694396,"hbp":0.726,"s":0.890341,"d":1.26959,"t":1.61091,"hr":2.0858,"rpa":0.112327,"fip":3.0253862857818605},"2012":{"lg":0.315,"scale":1.24519,"bb":0.690534,"hbp":0.721664,"s":0.883538,"d":1.2571,"t":1.5933,"hr":2.05827,"rpa":0.114112,"fip":3.0944520950317385},"2013":{"lg":0.313795,"scale":1.27681,"bb":0.690026,"hbp":0.721947,"s":0.887932,"d":1.27097,"t":1.61571,"hr":2.10133,"rpa":0.109562,"fip":3.0478543758392336},"2014":{"lg":0.30996,"scale":1.30383,"bb":0.689416,"hbp":0.722011,"s":0.89151,"d":1.28266,"t":1.63469,"hr":2.13533,"rpa":0.107439,"fip":3.1322521686553957},"2015":{"lg":0.31321,"scale":1.25149,"bb":0.686843,"hbp":0.71813,"s":0.880824,"d":1.25627,"t":1.59417,"hr":2.06529,"rpa":0.11244,"fip":3.13359375},"2016":{"lg":0.31812,"scale":1.21188,"bb":0.690612,"hbp":0.720909,"s":0.878454,"d":1.24202,"t":1.56923,"hr":2.01476,"rpa":0.117804,"fip":3.1465603828430178},"2017":{"lg":0.320888,"scale":1.185,"bb":0.692994,"hbp":0.722619,"s":0.876669,"d":1.23217,"t":1.55212,"hr":1.97989,"rpa":0.121871,"fip":3.1576396942138674},"2018":{"lg":0.314689,"scale":1.22581,"bb":0.68953,"hbp":0.720175,"s":0.879531,"d":1.24727,"t":1.57824,"hr":2.03083,"rpa":0.116831,"fip":3.1604315757751467},"2019":{"lg":0.319937,"scale":1.15686,"bb":0.690295,"hbp":0.719216,"s":0.869607,"d":1.21666,"t":1.52902,"hr":1.93954,"rpa":0.125818,"fip":3.214009475708008},"2021":{"lg":0.314426,"scale":1.20864,"bb":0.691717,"hbp":0.721932,"s":0.879055,"d":1.24165,"t":1.56798,"hr":2.00652,"rpa":0.121056,"fip":3.170034122467041},"2022":{"lg":0.309746,"scale":1.25875,"bb":0.688744,"hbp":0.720213,"s":0.883851,"d":1.26148,"t":1.60134,"hr":2.072,"rpa":0.114346,"fip":3.112431001663208},"2023":{"lg":0.318375,"scale":1.20409,"bb":0.695903,"hbp":0.726005,"s":0.882536,"d":1.24376,"t":1.56887,"hr":2.0041,"rpa":0.121844,"fip":3.2550403594970705},"2024":{"lg":0.310179,"scale":1.24245,"bb":0.689131,"hbp":0.720192,"s":0.881711,"d":1.25445,"t":1.58991,"hr":2.04961,"rpa":0.116978,"fip":3.166479778289795},"2025":{"lg":0.313055,"scale":1.23167,"bb":0.691497,"hbp":0.722289,"s":0.882406,"d":1.25191,"t":1.58446,"hr":2.0374,"rpa":0.118158,"fip":3.1351363182067873},"2026":{"lg":0.317,"scale":1.237,"bb":0.699,"hbp":0.729,"s":0.89,"d":1.261,"t":1.595,"hr":2.048,"rpa":0.119,"fip":3.1,"provisional":true}};
function gameScore(r){
 const p=r.pitching;
 if(!p||p.gamesStarted!==1||!["outs","strikeOuts","hits","runs","earnedRuns","baseOnBalls"].every(k=>p[k]!=null&&Number.isFinite(Number(p[k]))))return null;
 return 50+p.outs+2*Math.max(0,Math.floor(p.outs/3)-4)+p.strikeOuts-2*p.hits-4*p.earnedRuns-2*(p.runs-p.earnedRuns)-p.baseOnBalls;
}
function weightedBatting(rows){
 let numerator=0,denominator=0,created=0,baseline=0;
 const groups=new Map();
 for(const r of rows){const y=String(r.date||"").slice(0,4);if(!seasonConstants[y])return null;
 const b=r.batting,fields=["atBats","baseOnBalls","intentionalWalks","sacFlies","hitByPitch","hits","doubles","triples","homeRuns","plateAppearances"];
 if(!b||fields.some(k=>b[k]==null||!Number.isFinite(Number(b[k]))))return null;
 const c=seasonConstants[y],ubb=b.baseOnBalls-b.intentionalWalks,one=b.hits-b.doubles-b.triples-b.homeRuns;
 const d=b.atBats+ubb+b.sacFlies+b.hitByPitch,n=c.bb*ubb+c.hbp*b.hitByPitch+c.s*one+c.d*b.doubles+c.t*b.triples+c.hr*b.homeRuns;
 const g=groups.get(y)||{n:0,d:0,pa:0};g.n+=n;g.d+=d;g.pa+=b.plateAppearances;groups.set(y,g);
 }
 let missingRuns=false;
 for(const [y,g] of groups){const c=seasonConstants[y];if(!g.d){if(g.pa>0)missingRuns=true;continue;}
 numerator+=g.n;denominator+=g.d;created+=((g.n/g.d-c.lg)/c.scale+c.rpa)*g.pa;baseline+=c.rpa*g.pa;
 }
 return denominator>0?{woba:numerator/denominator,wrc:missingRuns?null:created,wraa:missingRuns?null:created-baseline,wrcIndex:!missingRuns&&baseline>0?100*created/baseline:null}:null;
}
function addStats(rows,type){
if(type==="fielding")return fieldingTotals(rows);
const fields=type==="batting"?bFields:pFields;
const totals={};
for(const k of fields)totals[k]=rows.reduce((n,r)=>n+num(r[type]?.[k]),0);
totals.games=rows.length;
const complete=(...keys)=>rows.length>0&&rows.every(r=>keys.every(k=>r[type]?.[k]!=null&&r[type][k]!==""&&Number.isFinite(Number(r[type][k]))));
const ratio=(n,d,...keys)=>d>0&&complete(...keys)?n/d:null;
if(type==="batting"){
 const {hits:h,atBats:ab,baseOnBalls:bb,hitByPitch:hbp,sacFlies:sf,totalBases:tb}=totals;
 const singles=h-totals.doubles-totals.triples-totals.homeRuns;
 totals.totalBasesComputed=singles+2*totals.doubles+3*totals.triples+4*totals.homeRuns;
 totals.average=ab?h/ab:null;totals.onBasePercentage=ab+bb+hbp+sf?(h+bb+hbp)/(ab+bb+hbp+sf):null;
 totals.sluggingPercentage=ab?totals.totalBasesComputed/ab:null;
 totals.ops=totals.onBasePercentage!=null&&totals.sluggingPercentage!=null?totals.onBasePercentage+totals.sluggingPercentage:null;
 totals.extraBaseHits=totals.doubles+totals.triples+totals.homeRuns;
 totals.iso=totals.average!=null&&totals.sluggingPercentage!=null?totals.sluggingPercentage-totals.average:null;
 totals.babip=ratio(h-totals.homeRuns,ab-totals.strikeOuts-totals.homeRuns+sf,"hits","homeRuns","atBats","strikeOuts","sacFlies");
 totals.bbPct=ratio(bb,totals.plateAppearances,"baseOnBalls","plateAppearances");
 totals.kPct=ratio(totals.strikeOuts,totals.plateAppearances,"strikeOuts","plateAppearances");
 totals.bbK=ratio(bb,totals.strikeOuts,"baseOnBalls","strikeOuts");
 totals.sbPct=ratio(totals.stolenBases,totals.stolenBases+totals.caughtStealing,"stolenBases","caughtStealing");
 Object.assign(totals,weightedBatting(rows)||{woba:null,wrc:null,wraa:null,wrcIndex:null});
}else{
 const {outs,earnedRuns:er,baseOnBalls:bb,hits:h,strikeOuts:k}=totals;
 totals.inningsPitched=Math.floor(outs/3)+"."+(outs%3);
 totals.era=outs?er*27/outs:null;totals.whip=outs?(h+bb)*3/outs:null;totals.k9=outs?k*27/outs:null;totals.bb9=outs?bb*27/outs:null;
 totals.hr9=ratio(totals.homeRuns*27,outs,"homeRuns","outs");
 totals.kPct=ratio(k,totals.battersFaced,"strikeOuts","battersFaced");
 totals.bbPct=ratio(bb,totals.battersFaced,"baseOnBalls","battersFaced");
 totals.kBbPct=totals.kPct!=null&&totals.bbPct!=null?totals.kPct-totals.bbPct:null;
 totals.kBb=ratio(k,bb,"strikeOuts","baseOnBalls");
 totals.strikePct=ratio(totals.strikes,totals.numberOfPitches,"strikes","numberOfPitches");
 totals.fipEstimate=complete("homeRuns","baseOnBalls","hitBatsmen","strikeOuts","outs")&&outs>0?(13*totals.homeRuns+3*(bb+totals.hitBatsmen)-2*k)*3/outs+3.20:null;
 totals.fip=complete("homeRuns","baseOnBalls","hitBatsmen","strikeOuts","outs")&&outs>0&&rows.every(r=>seasonConstants[String(r.date||"").slice(0,4)])?(13*totals.homeRuns+3*(bb+totals.hitBatsmen)-2*k)*3/outs+rows.reduce((n,r)=>n+r.pitching.outs*seasonConstants[String(r.date).slice(0,4)].fip,0)/outs:null;
 const gameScores=rows.map(gameScore).filter(x=>x!=null);
 totals.averageGameScore=gameScores.length?gameScores.reduce((n,x)=>n+x,0)/gameScores.length:null;
 totals.bestGameScore=gameScores.length?Math.max(...gameScores):null;
 totals.qualityStarts=rows.filter(r=>r.pitching.gamesStarted===1&&r.pitching.outs>=18&&r.pitching.earnedRuns<=3).length;
}return totals;
}

/* Custom, unofficial single-player game impact index, common scale for batters
   and pitchers. This is NOT a MLB award or traditional pitching Game Score.
   Two-way contributions are summed for one player, with no team-win bias. */
function playerImpact(row){
 const b=row.batting||{},p=row.pitching||{};
 const battingActive=Object.keys(b).length>0 &&
  ["atBats","hits","runs","rbi","baseOnBalls","hitByPitch","stolenBases"].some(k=>num(b[k])>0);
 const pitchingActive=Object.keys(p).length>0 &&
  (p.outs!=null||p.inningsPitched!=null||row.pitching_appearance_index!=null);
 if(!battingActive&&!pitchingActive)return null;
 let hitterScore=0,pitcherScore=0;
 if(battingActive){
  const h=num(b.hits),dbl=num(b.doubles),tri=num(b.triples),hr=num(b.homeRuns);
  const singles=Math.max(0,h-dbl-tri-hr);
  const totalBases=singles+2*dbl+3*tri+4*hr;
  hitterScore=totalBases+0.9*num(b.rbi)+0.7*num(b.runs)
    +0.7*(num(b.baseOnBalls)+num(b.hitByPitch))
    +1.1*num(b.stolenBases)-0.8*num(b.caughtStealing)-0.15*num(b.strikeOuts);
 }
 if(pitchingActive){
  // Use true recorded outs: the final .1 / .2 in IP means one/two outs.
  const outs=p.outs!=null?num(p.outs):0;
  pitcherScore=1.5*outs/3+0.65*num(p.strikeOuts)
    -1.8*num(p.earnedRuns)-0.35*num(p.hits)-0.35*num(p.baseOnBalls)
    -0.5*num(p.homeRuns)-0.2*num(p.hitBatsmen);
  // Rare documented pitching milestone, no inferred fielding or pitch tracking.
  if(outs>=27&&num(p.hits)===0&&num(p.runs)===0)pitcherScore+=2;
 }
 const parts=[];
 if(battingActive){
  const hits=num(b.hits),ab=num(b.atBats),hrs=num(b.homeRuns);
  if(ab||hits)parts.push(hits+"-for-"+ab);
  if(hrs)parts.push(hrs+" HR");
  if(num(b.rbi))parts.push(num(b.rbi)+" RBI");
  if(num(b.stolenBases))parts.push(num(b.stolenBases)+" SB");
  if(!parts.length&&num(b.baseOnBalls))parts.push(num(b.baseOnBalls)+" BB");
 }
 if(pitchingActive){
  if(p.inningsPitched!=null)parts.push(p.inningsPitched+" IP");
  else if(p.outs!=null)parts.push(Math.floor(p.outs/3)+"."+(p.outs%3)+" IP");
  parts.push(num(p.strikeOuts)+" K");
  parts.push(num(p.earnedRuns)+" ER");
 }
 return {row,score:Math.round((hitterScore+pitcherScore)*100)/100,
  battingScore:Math.round(hitterScore*100)/100,pitchingScore:Math.round(pitcherScore*100)/100,
  role:battingActive&&pitchingActive?"Two-way":pitchingActive?"Pitching":"Batting",
  line:parts.join(" · ")};
}
function playerOfGame(gameRows){
 const eligible=gameRows.map(playerImpact).filter(Boolean);
 eligible.sort((a,b)=>b.score-a.score||b.pitchingScore-a.pitchingScore||
   num(b.row.batting?.totalBases)-num(a.row.batting?.totalBases)||
   String(a.row.player_id).localeCompare(String(b.row.player_id)));
 return eligible[0]||null;
}

function oneStat(r,category,key){if(category==="fielding")return fieldingValue(r,key);if(key==="gameScore")return gameScore(r);let raw=r?.[category];if(!raw)return 0;return num(raw[key])}
function disp(value,key){if(value==null)return "—";if(["average","onBasePercentage","sluggingPercentage","ops","iso","babip","woba","fieldingPct"].includes(key))return Number(value).toFixed(3).replace(/^0/,"");if(["bbPct","kPct","kBbPct","strikePct","sbPct","catcherCsPct"].includes(key))return (100*Number(value)).toFixed(1)+"%";if(["wrc","wraa","averageGameScore"].includes(key))return Number(value).toFixed(1);if(key==="wrcIndex")return Number(value).toFixed(0);if(["era","whip","k9","bb9","hr9","fipEstimate","fip","bbK","kBb"].includes(key))return Number(value).toFixed(2);return String(value)}
function gameCard(g){
const verified=g.game_pk!=null,score=verified&&yes(g.away_score)&&yes(g.home_score)?g.away_score+" – "+g.home_score:"Match pending";
return '<article class="game-card"><div class="game-date">'+date(g.date)+' · '+esc(g.ballpark)+'</div><h3>'+esc(g.away)+' @ '+esc(g.home)+'</h3><div class="game-score">'+esc(score)+'</div>'
 +'<div class="caption">'+(verified?'Verified official game #'+g.game_pk:'Original attendance entry #'+g.attendance_id)+'</div><a class="action-link" href="'+gameUrl(g)+'">View game ↗</a></article>';
}
function table(headers,body,empty="No verified data available yet"){
const hdr='<thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead>';
return '<div class="table-wrap"><table class="mlb-sticky">'+hdr+'<tbody>'+(body.join("")||'<tr><td colspan="'+headers.length+'">'+esc(empty)+'</td></tr>')+'</tbody></table></div>';
}
function bar(entries){const max=Math.max(1,...entries.map(x=>x[1]));return entries.map(([label,n])=>'<div class="mlb-bar"><span>'+esc(label)+'</span><div class="mlb-track"><div class="mlb-fill" style="width:'+((n/max)*100).toFixed(2)+'%"></div></div><strong>'+n+'</strong></div>').join("")}
function tiles(items){return '<div class="metrics">'+items.map(([l,n])=>'<div class="metric"><strong>'+esc(n)+'</strong><small>'+esc(l)+'</small></div>').join("")+'</div>'}
function record(label,value,description,link){return '<article class="mlb-record"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong><p>'+esc(description||"")+'</p>'+(link?'<a href="'+link+'">Explore →</a>':"")+'</article>'}
function mlbRow(g){return '<tr><td><a href="'+gameUrl(g)+'">'+date(g.date)+'</a></td><td>'+esc(g.away)+" @ "+esc(g.home)+'</td><td>'+esc(g.ballpark)+'</td><td>'+((g.game_pk!=null&&yes(g.away_score)&&yes(g.home_score))?g.away_score+"–"+g.home_score:"—")+'</td><td>'+ (g.game_pk!=null?'<span class="mlb-pill verified">Matched</span>':'<span class="mlb-pill pending">Pending</span>')+'</td><td><a href="'+gameUrl(g)+'">View →</a></td></tr>'}
window.MLBArchive={esc,date,fmt,num,yes,pad,nav,load,addStats,disp,oneStat,gameCard,gameUrl,playerUrl,table,bar,tiles,record,mlbRow,abbr,playerImpact,playerOfGame,gameScore,fieldingActive,catcherActive,fieldingValue,fieldingTotals};
})();
;(()=>{if(document.querySelector('script[data-ca-player-search]'))return;const s=document.createElement('script');s.dataset.caPlayerSearch='1';s.src='../assets/player-search.js?v=quicksearch-20261016v2';document.head.appendChild(s)})();
