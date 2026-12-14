/* Coach History: verified head-coach/manager rules joined to personally attended games. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,' ').trim().toLowerCase();
const slug=s=>norm(s).replace(/\s+/g,'-');
const dateLabel=s=>new Date(s+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const sports=['NBA','WNBA','College Basketball','NFL','College Football','MLB','College Baseball','MiLB','Soccer','NHL',"Men's College Soccer","Women's College Soccer","Women's College Basketball","Women's College Volleyball"];
const scopedSport=document.body.dataset.sport||'all';
const assignmentPath=document.body.dataset.assignmentPath||'./data/verified-assignments.json';
const feeds=[
 {sport:'WNBA',url:'../wnba/data/archive.json',format:'verifiedArchive',id:'id',away:'away',home:'home',urlPrefix:'../wnba/game.html?id='},
 {sport:'NBA',url:'../data/games.csv',format:'csv',id:'id',away:'away',home:'home',urlPrefix:'../nba/game.html?id='},
 {sport:'College Basketball',url:'../college/data/games.csv',format:'csv',id:'id',away:'away',home:'home',urlPrefix:'../college/game.html?id='},
 {sport:'NFL',url:'../nfl/data/games.json',id:'id',away:'away',home:'home',urlPrefix:'../nfl/game.html?id='},
 {sport:'College Football',url:'../cfb/data/games.json',id:'id',away:'away',home:'home',urlPrefix:'../cfb/game.html?id='},
 {sport:'MLB',url:'../mlb/data/games.json',id:'attendance_id',away:'away',home:'home',urlPrefix:'../mlb/game.html?id='},
 {sport:'College Baseball',url:'../college-baseball/data/games.json',id:'id',away:'away',home:'home',urlPrefix:'../college-baseball/game.html?id='},
 {sport:'MiLB',url:'../milb/data/games.json',id:'id',away:'away_team',home:'home_team',urlPrefix:'../milb/game.html?id='},
 {sport:'Soccer',url:'../soccer/data/matches.json',id:'id',away:'away',home:'home',urlPrefix:'../soccer/game.html?id='},
 {sport:'NHL',url:'../nhl/data/games.json',id:'id',away:'away',home:'home',urlPrefix:'../nhl/game.html?id='},
 {sport:"Men's College Soccer",url:'../college-soccer/data/matches.json',id:'id',away:'away',home:'home',urlPrefix:'../college-soccer/game.html?id='},
 {sport:"Women's College Soccer",url:'../college-women-soccer/data/matches.json',id:'id',away:'away',home:'home',urlPrefix:'../college-women-soccer/game.html?id='},
 {sport:"Women's College Basketball",url:'../college-women/data/games.csv',format:'csv',id:'id',away:'away',home:'home',urlPrefix:'../college-women/game.html?id='},
 {sport:"Women's College Volleyball",url:'../college-volleyball/data/matches.json',id:'id',away:'away',home:'home',urlPrefix:'../college-volleyball/game.html?id='}
];
// Small CSV reader supporting quoted team names and both LF and CRLF archives.
function readCSV(str){const rows=[];let row=[],value='',quoted=false;
 for(let i=0;i<str.length;i++){const ch=str[i];if(ch==='"'){if(quoted&&str[i+1]==='"'){value+='"';i++}else quoted=!quoted}
 else if(ch===','&&!quoted){row.push(value);value=''}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&str[i+1]==='\n')i++;row.push(value);if(row.some(Boolean))rows.push(row);row=[];value=''}else value+=ch}
 if(value||row.length){row.push(value);rows.push(row)}const [keys,...data]=rows;return data.map(a=>Object.fromEntries(keys.map((k,i)=>[k,a[i]??''])))}
let coaches=[],allCoaches=[],coverage={},loaded=false;
let coachYearAwards=[],extraStops={};
let nbaStops={},nflStops={},mlbStops={},milbStops={},collegeStops={},collegeFootballStops={},collegeBaseballStops={},soccerStops={},nhlStops={},nhlCoachHonors={},nbaHall={},mlbHall={},collegeHall={},coachPortraits={};
const nhlCoachingChampionships=c=>(c.sports.includes('NHL')?(nhlCoachHonors[c.name]||[]):[])
 .filter(h=>h.category==='stanley').map(h=>'<a class="coach-award-badge" href="'+esc(h.source)+'" target="_blank" rel="noopener noreferrer" title="Stanley Cup won as head coach, not necessarily during a witnessed game">🏆 '+esc(h.title)+' · '+esc(h.years)+' ↗</a>').join('');
const portrait=c=>{const src=coachPortraits[c.name];return src?`<div class="coach-portrait"><img src="${esc(src)}" alt="${esc(c.name)}" loading="lazy" decoding="async" onerror="this.closest('.coach-portrait').hidden=true"></div>`:''};
const hallBadge=c=>{const baseball=c.sports.includes('MLB')&&!c.sports.includes('NBA'),college=c.sports.includes('College Basketball')&&!c.sports.includes('NBA'),h=baseball?mlbHall[c.name]:college?collegeHall[c.name]:nbaHall[c.name];return h&&['Manager','Executive','Contributor','Coach'].includes(h.category)?`<a class="hall-badge" href="${esc(h.url)}" target="_blank" rel="noopener noreferrer" title="${baseball?'National Baseball':'Naismith Basketball'} Hall of Fame: ${h.status==='elected'?'elected, class of '+h.year:'inducted as '+esc(h.category.toLowerCase())+' in '+h.year}">★ Hall of Fame · ${esc(h.category)} · ${h.year}${h.status==='elected'?' · Elected':''}</a>`:''};
function yearAwardBadges(c){
 const labels={MLB:'Manager of the Year',NFL:'AP Coach of the Year',NBA:'Coach of the Year',NHL:'Jack Adams Award','College Football':'Conference Coach of the Year',Soccer:'MLS Coach of the Year'};
 return ['MLB','NFL','NBA','NHL','College Football','Soccer'].filter(sport=>c.sports.includes(sport)).map(sport=>{
  const wins=coachYearAwards.filter(a=>a.sport===sport&&norm(a.name)===norm(c.name)).sort((a,b)=>a.season.localeCompare(b.season));
  if(!wins.length)return '';
  const seasons=wins.map(a=>a.season+(a.league?' '+a.league:'')).join(', ');
  const detail=wins.map(a=>a.season+(a.league?' '+a.league:'')+' · '+a.team).join('; ');
  return `<span class="coach-award-badge" title="${esc('Career '+labels[sport]+' wins: '+detail)}">★ ${esc(labels[sport])}${wins.length>1?' ×'+wins.length:''} · ${esc(seasons)}</span>`;
 }).join('');
}
const franchiseKey=s=>{const n=norm(s).replace(/^los angeles /,'la ').replace(/^new jersey /,'brooklyn ');
 if(n.startsWith('la lakers'))return 'la lakers';if(n.startsWith('la clippers'))return 'la clippers';
 const locations=['new orleans','oklahoma city','san antonio','golden state','new york','brooklyn','phoenix','chicago','boston','cleveland','sacramento','milwaukee','orlando','houston','utah','denver','atlanta','washington','miami','indiana','detroit','portland','philadelphia','seattle','charlotte','minnesota'];
 return locations.find(city=>n===city||n.startsWith(city+' '))||n};
const mlbFranchise=s=>{const n=norm(s);if(n.includes('angels'))return 'angels';if(n.includes('marlins'))return 'marlins';if(n.includes('indians')||n.includes('guardians'))return 'cleveland';if(n.includes('devil rays')||n.includes('tampa bay rays'))return 'rays';if(n.includes('athletics'))return 'athletics';if(n.includes('expos')||n.includes('nationals'))return 'nationals';if(n.includes('diamondbacks'))return 'diamondbacks';if(n.includes('brewers'))return 'brewers';return n};
const collegeKey=s=>norm(s).replace(/\bstate\b/g,'st').replace(/\bsaint\b/g,'st').replace(/\buniversity\b/g,'').replace(/\bcalifornia\b/g,'cal').trim();
const coachTeamName=s=>s==='Cal State Northrdige'?'Cal State Northridge':s;
function headCoachingStops(c){
 // A coach can lead teams in more than one sport (e.g. Musselman in the NBA
 // and NCAA). The former first-truthy lookup hid every career stop after NBA.
 // Also use the unfiltered attendance rows on sport-specific coach pages so
 // colors reflect every level actually witnessed, not just the current tab.
 const fullCoach=allCoaches.find(person=>person.id===c.id)||c;
 // Use the complete multi-sport coach record when displaying a sport-specific
 // profile as well. This includes NBA / NCAA and MLB / college-baseball moves.
 const representedSports=fullCoach.sports||c.sports;
 const catalogs=[
  ['NBA',nbaStops],['College Basketball',collegeStops],
  ['NFL',nflStops],['College Football',collegeFootballStops],
  ['MLB',mlbStops],['College Baseball',collegeBaseballStops],
  ['MiLB',{...milbStops,...(extraStops.MiLB||{})}],['Soccer',soccerStops],['NHL',nhlStops],...Object.entries(extraStops).filter(([sport])=>sport!=='MiLB')
 ];
 const collections=catalogs.filter(([sport,source])=>
  representedSports.includes(sport)&&Array.isArray(source[c.name])&&source[c.name].length);
 const multiLevel=collections.length>1;
 const stops=[];
 for(const [sport,source] of collections)for(const [team,years] of source[c.name]){
  const dates=String(years).match(/\d{4}/g)||[];
  const start=Number(dates[0]||0);
  const end=String(years).toLowerCase().includes('present')?9999:
   Number(dates.at(-1)||start)+(sport==='College Basketball'&&dates.length===1?1:0);
  const witnessed=fullCoach.rows.some(r=>{
   if(r.sport!==sport)return false;
   const matches=sport==='NBA'?franchiseKey(r.team)===franchiseKey(team):
    sport==='MLB'?mlbFranchise(r.team)===mlbFranchise(team):
    ['College Basketball','College Football','College Baseball',"Men's College Soccer","Women's College Soccer","Women's College Basketball","Women's College Volleyball"].includes(sport)?
      (collegeKey(r.team).startsWith(collegeKey(team))||collegeKey(team).startsWith(collegeKey(r.team))):
      norm(r.team)===norm(team);
   const year=Number(r.date.slice(0,4));
   return matches&&year>=start&&year<=end;
  });
  const sportLabel=multiLevel?(sport==='College Basketball'?'NCAA':sport)+' · ':'';
  stops.push({start,sport,team,html:`<span class="stop-badge ${witnessed?'witnessed':'unseen'}" title="${witnessed?'Witnessed in Courtside Archive':'Not witnessed in Courtside Archive'}">${esc(sportLabel+team)} · ${esc(years)}</span>`});
 }
 // Head coaching history follows career chronology, rather than source-file
 // precedence. Repeated teams in distinct tenures remain distinct badges.
 stops.sort((a,b)=>a.start-b.start||a.team.localeCompare(b.team));
 return stops.length?stops.map(stop=>stop.html).join(''):null;
}
const enriched=c=>{c.rows.sort((a,b)=>a.date.localeCompare(b.date)||a.sport.localeCompare(b.sport));c.games=c.rows.length;c.wins=c.rows.filter(r=>r.result==='W').length;c.losses=c.rows.filter(r=>r.result==='L').length;c.ties=c.rows.filter(r=>r.result==='T').length;c.decisions=c.wins+c.losses;c.pct=c.decisions?c.wins/c.decisions:0;c.sports=[...new Set(c.rows.map(r=>r.sport))];c.teams=[...new Set(c.rows.map(r=>r.team))];c.sources=new Set(c.rows.map(r=>r.source));return c};
async function fetchData(){
 try{const r=await fetch('../coach-history/data/coach-year-awards.json',{cache:'no-store'});if(r.ok)coachYearAwards=(await r.json()).awards||[]}catch(e){console.warn('Coach awards unavailable:',e)}
const ruleResponse=await fetch(assignmentPath,{cache:'no-store'});if(!ruleResponse.ok)throw Error('Coaching assignment index unavailable');const index=await ruleResponse.json();const rules=index.rules;
 try{const stopsResponse=await fetch('../coach-history/data/nba-head-coaching-stops.json',{cache:'no-store'});if(stopsResponse.ok)nbaStops=(await stopsResponse.json()).stops||{}}catch(e){console.warn('Head coaching stops unavailable:',e)}
 try{const hallResponse=await fetch('../coach-history/data/nba-hall-of-famers.json',{cache:'no-store'});if(hallResponse.ok)nbaHall=(await hallResponse.json()).inductees||{}}catch(e){console.warn('Hall of Fame index unavailable:',e)}
 for(const filename of ['nba-head-coaching-stops.json','nfl-head-coaching-stops.json','mlb-managing-stops.json','milb-managing-stops.json','college-basketball-head-coaching-stops.json','college-football-head-coaching-stops.json','college-baseball-head-coaching-stops.json','soccer-head-coaching-stops.json','nhl-head-coaching-stops.json','college-basketball-hall-of-famers.json','nba-coach-portraits.json','nfl-coach-portraits.json','mlb-coach-portraits.json','milb-coach-portraits.json','college-basketball-coach-portraits.json','college-football-coach-portraits.json','college-baseball-coach-portraits.json','soccer-coach-portraits.json','mlb-manager-hall-of-famers.json']){
  try{const response=await fetch('../coach-history/data/'+filename,{cache:'no-store'});if(!response.ok)continue;const json=await response.json();if(filename==='nfl-head-coaching-stops.json')nflStops=json.stops||{};else if(filename==='mlb-managing-stops.json')mlbStops=json.stops||{};else if(filename==='milb-managing-stops.json')milbStops=json.stops||{};else if(filename==='college-basketball-head-coaching-stops.json')collegeStops=json.stops||{};else if(filename==='college-football-head-coaching-stops.json')collegeFootballStops=json.stops||{};else if(filename==='college-baseball-head-coaching-stops.json')collegeBaseballStops=json.stops||{};else if(filename==='soccer-head-coaching-stops.json')soccerStops=json.stops||{};else if(filename==='nhl-head-coaching-stops.json'){nhlStops=json.stops||{};nhlCoachHonors=json.honors||{}}else if(filename==='mlb-manager-hall-of-famers.json')mlbHall=json.inductees||{};else if(filename==='college-basketball-hall-of-famers.json')collegeHall=json.inductees||{};else if(filename.endsWith('-coach-portraits.json'))Object.assign(coachPortraits,json.portraits||{})}catch(e){console.warn(filename+' unavailable:',e)}
 }
 try{const response=await fetch('../coach-history/data/mlb-manager-assignments.json',{cache:'no-store'});if(response.ok)rules.push(...(await response.json()).rules)}catch(e){console.warn('MLB manager assignments unavailable:',e)}
 try{const response=await fetch('../coach-history/data/milb-manager-assignments.json',{cache:'no-store'});if(response.ok)rules.push(...(await response.json()).rules)}catch(e){console.warn('MiLB manager assignments unavailable:',e)}
 try{const response=await fetch('../coach-history/data/college-basketball-coach-assignments.json',{cache:'no-store'});if(response.ok)rules.push(...(await response.json()).rules)}catch(e){console.warn('College basketball coach assignments unavailable:',e)}
 try{const response=await fetch('../coach-history/data/college-football-coach-assignments.json',{cache:'no-store'});if(response.ok)rules.push(...(await response.json()).rules)}catch(e){console.warn('College football coach assignments unavailable:',e)}
 try{const response=await fetch('../coach-history/data/college-baseball-coach-assignments.json',{cache:'no-store'});if(response.ok)rules.push(...(await response.json()).rules)}catch(e){console.warn('College baseball coach assignments unavailable:',e)}
 try{const response=await fetch('../coach-history/data/soccer-manager-assignments.json',{cache:'no-store'});if(response.ok)rules.push(...(await response.json()).rules)}catch(e){console.warn('Soccer manager assignments unavailable:',e)}
 try{const response=await fetch('../coach-history/data/nhl-coach-assignments.json',{cache:'no-store'});if(response.ok)rules.push(...(await response.json()).rules)}catch(e){console.warn('NHL coaching assignments unavailable:',e)}
 try{const response=await fetch('../coach-history/data/expanded-coach-assignments.json',{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);const extra=await response.json();rules.push(...extra.rules);extraStops=extra.stops||{};Object.assign(coachPortraits,extra.portraits||{})}catch(e){console.warn('Expanded coaching assignments unavailable:',e)}
 const results=await Promise.allSettled(feeds.map(async f=>{const r=await fetch(f.url,{cache:'no-store'});if(!r.ok)throw Error(f.sport+' games unavailable ('+r.status+')');let raw=f.format==='csv'?readCSV(await r.text()):await r.json();if(f.format==='verifiedArchive'){if(raw.import_status!=='verified'||!Array.isArray(raw.games))throw Error(f.sport+' attendance archive not verified');raw=raw.games}if(!Array.isArray(raw))throw Error(f.sport+' invalid attendance format');return raw.map(g=>({sport:f.sport,id:String(g[f.id]),date:g.date,away:g[f.away],home:g[f.home],awayScore:g.away_score,homeScore:g.home_score,url:f.urlPrefix+encodeURIComponent(g[f.id])})).filter(g=>g.date&&g.away&&g.home)}));
 const byCoach=new Map(),cov={},errors=[];let gameCount=0,verified=0,total=0;
 for(let i=0;i<feeds.length;i++){const sport=feeds[i].sport,result=results[i];if(result.status==='rejected'){errors.push(result.reason.message);cov[sport]={complete:0,total:0,error:true};continue}const games=result.value;gameCount+=games.length;cov[sport]={complete:0,total:games.length*2};total+=games.length*2;
  for(const g of games)for(const side of ['away','home']){
   const team=g[side],matching=rules.filter(r=>r.sport===sport&&norm(r.team)===norm(team)&&g.date>=r.from&&g.date<=r.to);
   // Identical coach assignments from overlapping sources describe one person,
   // not a disputed appointment. Keep genuinely conflicting coaches unresolved.
   const distinct=[...new Map(matching.map(r=>[norm(r.coach),r])).values()];
   if(distinct.length!==1)continue;
   const rule=distinct[0];verified++;cov[sport].complete++;
   const id=slug(rule.coach);if(!byCoach.has(id))byCoach.set(id,{id,name:rule.coach,rows:[],sources:new Set()});const c=byCoach.get(id);
   const own=Number(g[side+'Score']),opp=Number(g[side==='home'?'awayScore':'homeScore']);
   const scored=g[side+'Score']!==''&&g[side+'Score']!=null&&g[side==='home'?'awayScore':'homeScore']!==''&&g[side==='home'?'awayScore':'homeScore']!=null&&Number.isFinite(own)&&Number.isFinite(opp);
   const resultText=!scored?'—':own>opp?'W':own<opp?'L':'T';
   c.rows.push({sport,team:coachTeamName(team),side,date:g.date,opponent:coachTeamName(g[side==='home'?'away':'home']),score:scored?`${own}–${opp}`:'—',result:resultText,url:g.url,gameId:g.id,source:rule.source});c.sources.add(rule.source);
  }
 }
 allCoaches=[...byCoach.values()].map(enriched);coaches=scopedSport==='all'?allCoaches:allCoaches.filter(c=>c.sports.includes(scopedSport)).map(c=>enriched({...c,rows:c.rows.filter(r=>r.sport===scopedSport)}));coverage=cov;loaded=true;
 const displayed=scopedSport==='all'?{complete:verified,total,games:gameCount}:{...(cov[scopedSport]||{complete:0,total:0}),games:(cov[scopedSport]?.total||0)/2};
 $('coachTotal').textContent=coaches.length.toLocaleString();$('appearanceTotal').textContent=displayed.complete.toLocaleString();$('gameTotal').textContent=displayed.games.toLocaleString();const hero=document.getElementById('coachHeroGames');if(hero)hero.textContent=displayed.games.toLocaleString();$('coverageTotal').textContent=displayed.total?`${Math.round(100*displayed.complete/displayed.total)}%`:'—';
 if(errors.length){const note=document.querySelector('.research-note');note.insertAdjacentHTML('beforeend','<p><strong>Loading note:</strong> '+esc(errors.join('; '))+'</p>')}
 render();renderCoverage();const selected=new URLSearchParams(location.search).get('coach');if(selected)showProfile(selected,false);
}
function render(){if(!loaded)return;const sport=$('sportFilter')?.value||scopedSport,term=norm($('searchFilter').value),sort=$('sortFilter').value;const list=coaches.filter(c=>(sport==='all'||c.sports.includes(sport))&&norm(c.name+' '+c.teams.join(' ')).includes(term)).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='wins'?b.wins-a.wins||b.games-a.games:sort==='pct'?((b.decisions>=3?b.pct:-1)-(a.decisions>=3?a.pct:-1))||b.games-a.games:b.games-a.games||b.wins-a.wins||a.name.localeCompare(b.name));
 $('shownCount').textContent=`${list.length} of ${coaches.length} verified coaches`;
 $('coachGrid').innerHTML=list.length?list.map(c=>`<article class="coach-card"><span class="badge">${esc(c.sports.join(' · '))}</span><h3>${esc(c.name)}</h3>${hallBadge(c)}${yearAwardBadges(c)}${nhlCoachingChampionships(c)}<div class="teams">${esc(c.teams.join(' · '))}</div><div class="record"><div><strong>${c.games}</strong><span>Games</span></div><div><strong>${c.wins}–${c.losses}${c.ties?'–'+c.ties:''}</strong><span>W–L${c.ties?'–T':''}</span></div><div><strong>${c.decisions?c.pct.toFixed(3).replace(/^0/,''): '—'}</strong><span>Win pct.</span></div></div><a class="card-link" href="?coach=${encodeURIComponent(c.id)}#profile" data-coach="${esc(c.id)}">View coaching history ↗</a></article>`).join(''):'<p class="empty">No verified coaches match that filter. The historical assignment audit is still in progress.</p>';
 $('coachGrid').querySelectorAll('[data-coach]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();showProfile(a.dataset.coach,true)}));
}
function showProfile(id,push){const c=coaches.find(x=>x.id===id);if(!c)return;const node=$('profile');const spans=new Map();for(const row of c.rows){const k=row.sport+'|'+row.team;if(!spans.has(k))spans.set(k,[]);spans.get(k).push(row.date)}
 const stops= headCoachingStops(c);
 node.innerHTML=`<div class="profile-head"><div><span class="badge">VERIFIED COACH HISTORY</span><h2>${esc(c.name)}</h2>${hallBadge(c)}${yearAwardBadges(c)}${nhlCoachingChampionships(c)}<p class="subtitle">${esc(c.sports.join(' · '))} · ${c.games} attended ${c.games===1?'game':'games'} · ${dateLabel(c.rows[0].date)} – ${dateLabel(c.rows.at(-1).date)}</p></div>${portrait(c)}<a href="#directory" class="profile-close" id="profileClose">Close exhibit ↑</a></div><div class="profile-stats"><div class="stat"><strong>${c.games}</strong><small>Games witnessed</small></div><div class="stat"><strong>${c.wins}</strong><small>Wins</small></div><div class="stat"><strong>${c.losses}</strong><small>Losses</small></div><div class="stat"><strong>${c.decisions?c.pct.toFixed(3).replace(/^0/,''): '—'}</strong><small>Win percentage</small></div></div><h3>${stops?'Head Coaching Stops':'Teams witnessed'}</h3>${stops?'<p class="stops-key"><span class="key-dot seen"></span> Witnessed <span class="key-dot unseen"></span> Not witnessed</p>':''}<div class="tenure">${stops||[...spans].map(([key,dates])=>{const [sport,team]=key.split('|');return `<span>${esc(team)} · ${esc(sport)} · ${dates[0].slice(0,4)}${dates.at(-1).slice(0,4)!==dates[0].slice(0,4)?'–'+dates.at(-1).slice(0,4):''}</span>`}).join('')}</div><h3>Attended games</h3><div class="game-table-wrap"><table class="game-table"><thead><tr><th>Date</th><th>Sport</th><th>Team</th><th>Opponent</th><th>W/L</th><th>Score</th><th>Box score</th></tr></thead><tbody>${c.rows.map(r=>`<tr><td>${dateLabel(r.date)}</td><td>${esc(r.sport)}</td><td>${esc(r.team)}</td><td>${esc(r.opponent)}</td><td><span class="result ${r.result==='W'?'win':r.result==='L'?'loss':''}">${esc(r.result)}</span></td><td>${esc(r.score)}</td><td><a href="${esc(r.url)}">View ↗</a></td></tr>`).join('')}</tbody></table></div><h3>Assignment sources</h3><ul class="sources">${[...c.sources].map((s,i)=>`<li><a href="${esc(s)}" target="_blank" rel="noopener noreferrer">Verified coaching source ${i+1} ↗</a></li>`).join('')}</ul>`;
 const other=allCoaches.find(x=>x.id===id)?.sports.filter(s=>!c.sports.includes(s))||[];
 if(other.length){const sportLinks={'NBA':'../nba/coaches.html','NFL':'../nfl/coaches.html','MLB':'../mlb/coaches.html','MiLB':'../milb/coaches.html','College Basketball':'../college/coaches.html','College Football':'../cfb/coaches.html','College Baseball':'../college-baseball/coaches.html','Soccer':'../soccer/coaches.html','NHL':'../nhl/coaches.html'};node.insertAdjacentHTML('beforeend','<h3>Also seen coaching at another level</h3><div class="tenure">'+other.map(s=>'<a class="cross-level-link" href="'+esc((sportLinks[s]||'../coach-history/index.html')+'?coach='+encodeURIComponent(id)+'#profile')+'">'+esc(s)+' coaching history ↗</a>').join('')+'</div>')}
 node.hidden=false;$('profileClose').addEventListener('click',e=>{e.preventDefault();node.hidden=true;if(history.replaceState)history.replaceState(null,'',location.pathname+'#directory');$('directory').scrollIntoView({behavior:'smooth'})});if(push)history.pushState(null,'','?coach='+encodeURIComponent(id)+'#profile');node.scrollIntoView({behavior:'smooth',block:'start'});
}
function renderCoverage(){const grid=$('coverageGrid');grid.innerHTML=(scopedSport==='all'?sports:[scopedSport]).map(s=>{const c=coverage[s]||{complete:0,total:0},pct=c.total?Math.round(100*c.complete/c.total):0;return `<div class="coverage-card"><strong>${esc(s)}</strong><small>${c.error?'Games unavailable':`${c.complete} of ${c.total} team-game positions verified`}</small><div class="bar"><span style="width:${pct}%"></span></div><small>${pct}% covered${c.total?' · '+(c.total-c.complete)+' to research':''}</small></div>`}).join('')}
['sportFilter','sortFilter','searchFilter'].forEach(id=>$(id)?.addEventListener(id==='searchFilter'?'input':'change',render));
fetchData().catch(e=>{$('coachGrid').innerHTML='<p class="empty">Coach History could not load: '+esc(e.message)+'</p>';document.querySelector('.research-note').insertAdjacentHTML('beforeend','<p>Please retry after the archive data becomes available.</p>')});
})();
