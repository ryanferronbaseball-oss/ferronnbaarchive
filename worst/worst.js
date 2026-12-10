(()=>{'use strict';
const $=id=>document.getElementById(id),R=window.CAWorstRecords;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const config={nba:{label:'NBA',games:'../data/games.csv',rows:'../data/player_boxscores_espn.json'},college:{label:'NCAA Men’s Basketball',games:'../college/data/games.csv',rows:'../college/data/player_boxscores_espn.json'},'college-women':{label:'NCAA Women’s Basketball',games:'../college-women/data/games.csv',rows:'../college-women/data/player_boxscores_espn.json'},'college-baseball':{label:'College Baseball'},mlb:{label:'Major League Baseball'},nfl:{label:'NFL',football:true},cfb:{label:'College Football',football:true},soccer:{label:'Soccer',soccer:true},'college-soccer':{label:'Men’s College Soccer',soccer:true}};
const nbaTeams={"Atlanta":"1","Boston":"2","New Orleans":"3","Chicago":"4","Cleveland":"5","Denver":"7","Golden State":"9","Houston":"10","LA Clippers":"12","LA Lakers":"13","Miami":"14","Minnesota":"16","New York":"18","Phoenix":"21","Sacramento":"23","San Antonio":"24","Oklahoma City":"25","Utah":"26","Charlotte":"30","Memphis":"29","Dallas":"6","Detroit":"8","Indiana":"11","Milwaukee":"15","Brooklyn":"17","New Jersey":"17","Orlando":"19","Philadelphia":"20","Portland":"22","Washington":"27","Toronto":"28","Seattle":"25"};
async function get(url,type='json'){const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error(url+' HTTP '+r.status);return r[type]()}
function parseCSV(s){const line=l=>{let a=[],v='',q=false;for(let i=0;i<l.length;i++){const c=l[i];if(c==='"'){if(q&&l[i+1]==='"'){v+='"';i++}else q=!q}else if(c===','&&!q){a.push(v);v=''}else v+=c}a.push(v);return a};const [h,...rs]=s.replace(/^\uFEFF/,'').trim().split(/\r?\n/);const keys=line(h);return rs.filter(Boolean).map(l=>Object.fromEntries(line(l).map((v,i)=>[keys[i],v])))}
const opt=url=>get(url).catch(()=>({}));
function uniqueRows(rows){const seen=new Set();return rows.filter(r=>{const key=r.gameId+'|'+r.playerId+'|'+r.team;if(seen.has(key))throw Error('Duplicate player-game identity '+key);seen.add(key);return true})}
const meta=(g,id,team,teamId,playerId,name)=>({name,playerId:String(playerId),team,teamId:String(teamId??''),date:g.date,gameId:String(id),gameLabel:g.away+' @ '+g.home});
async function loadBasket(sport){
 const c=config[sport];const [csv,logs,portraits]=await Promise.all([get(c.games,'text'),get(c.rows),sport==='nba'?Promise.resolve({}):opt('../'+sport+'/data/player_headshots.json')]);const games=parseCSV(csv),gm=new Map(games.map(g=>[String(g.id),g]));let rows=[];
 if(sport==='nba'){
 for(const g of games){const a=nbaTeams[g.away],h=nbaTeams[g.home];const matches=logs.filter(p=>p.date===g.date&&[a,h].includes(String(p.team_id))&&p.minutes!=null&&p.minutes!==''&&p.minutes!=='--');if(matches.length<10||new Set(matches.map(p=>String(p.espn_event_id))).size!==1)continue;for(const p of matches)rows.push({...meta(g,g.id,String(p.team_id)===a?g.away:g.home,p.team_id,p.player_id,p.player),stats:p})}
 }else{
 for(const p of logs){const g=gm.get(String(p.game_id));if(!g)throw Error('Unmatched basketball game '+p.game_id);if(p.didNotPlay===true)continue;rows.push({...meta(g,g.id,p.team||(String(p.team_id)===String(g.away_team_id)?g.away:g.home),p.team_id,p.player_id,p.player),stats:p})}
 }
 rows=uniqueRows(rows);return {groups:R.basketball(rows),rows,games,portraits:portraits.players||{},represented:new Set(rows.map(r=>r.gameId)).size}
}
async function loadBase(sport){
 let games,rows,portraits,profiles,teamLogos={};
 if(sport==='college-baseball'){const [d,p,logos]=await Promise.all([window.CollegeBaseballArchive.load(),opt('../college-baseball/data/player_portraits.json'),opt('../college-baseball/data/team_logo_ids.json')]);games=d.games;portraits=p;teamLogos=logos;profiles=new Map(d.players.map(x=>[String(x.player_id),x]));rows=d.rows.map(r=>{const g=d.gameMap.get(r.game_id);return {...meta(g,g.id,r.team,r.team_id,r.player_id,profiles.get(String(r.player_id))?.name||r.player),batting:r.batting,pitching:r.pitching,fielding:r.fielding,position:r.position,starter:!!r.pitching&&r.pitching_appearance_index===0}})}
 else{const [g,rr,p]=await Promise.all([get('../mlb/data/games.json'),get('../mlb/data/player_stats.json'),opt('../mlb/data/player_portrait_fallbacks.json')]);games=g;portraits=p;const gm=new Map(g.map(x=>[String(x.attendance_id),x]));rows=rr.map(r=>{const game=gm.get(String(r.attendance_id));if(!game)throw Error('Unmatched MLB game '+r.attendance_id);return {...meta(game,game.attendance_id,r.team,r.team_id,r.player_id,r.name),batting:r.batting,pitching:r.pitching,fielding:r.fielding,position:r.position,starter:!!r.pitching&&(r.pitching.gamesStarted===1||r.pitching.gamesStarted==='1')}})}
 rows=uniqueRows(rows);const active=rows.filter(r=>R.activeBatting(r.batting)||(r.pitching&&r.pitching.outs!=null&&r.pitching.outs!==''));return {groups:R.baseball(rows),rows:active,games,portraits,profiles,teamLogos,represented:new Set(active.map(r=>r.gameId)).size}
}
async function loadFootball(sport){const [games,raw,portraits]=await Promise.all([get('../'+sport+'/data/games.json'),get('../'+sport+'/data/player_stats.json'),sport==='cfb'?opt('../cfb/data/player_portraits.json'):Promise.resolve({})]);const d=R.football(raw,games,sport);return {...d,games,portraits,represented:new Set(d.rows.map(r=>r.gameId)).size}}
async function loadSoccer(sport){const [games,portraits,teamLogos]=await Promise.all([get('../'+sport+'/data/matches.json'),opt('../'+sport+'/data/player_portraits.json'),sport==='college-soccer'?opt('../college-baseball/data/team_logo_ids.json'):Promise.resolve({})]);const d=R.soccer(games);return {...d,games,portraits,teamLogos,represented:new Set(d.rows.map(r=>r.gameId)).size}}

/* Team boards use attendance IDs and verified or score-reconciled box scores. */
function teamBoards(sport,d){
 const N=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
 const sum=(a,fn)=>{const v=a.map(fn);return v.length&&v.every(Number.isFinite)?v.reduce((x,y)=>x+y,0):null};
 const add=(...v)=>v.every(Number.isFinite)?v.reduce((x,y)=>x+y,0):null;
 const sub=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?a-b:null;
 const div=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>0?a/b:null;
 const sections=[],sg='Single game',cg='Cumulative · 2+ witnessed games · complete stat coverage';
 const rowMap=new Map(),teamMap=new Map();
 for(const r of d.rows){if(!rowMap.has(r.gameId))rowMap.set(r.gameId,[]);rowMap.get(r.gameId).push(r)}
 const isBasket=!!config[sport].games;
 let rows=[];
 if(config[sport].football||config[sport].soccer){
   const seen=new Map();
   for(const g of d.groups)for(const b of g.boards)for(const r of b.entries)if(r.isTeam)seen.set(r.gameId+'|'+r.playerId,r);
   rows=[...seen.values()];
   for(const g of d.groups){const boards=g.boards.filter(b=>b.entries.some(r=>r.isTeam)||(/team/i.test(g.title)&&!b.entries.length)).map(b=>({...b,entries:b.entries.filter(r=>r.isTeam)}));if(boards.length)sections.push({...g,boards})}
 }else{
 for(const g of d.games){
  const gameId=String(sport==='mlb'?g.attendance_id:g.id),all=rowMap.get(gameId)||[];
  for(const side of ['away','home']){
   const opp=side==='away'?'home':'away',name=g[side],id=String(g[side+'_team_id']??(sport==='nba'?nbaTeams[name]:'')??''),rr=all.filter(r=>(id&&String(r.teamId)===id)||r.team===name);
   const teamId=id||rr[0]?.teamId||String(d.teamLogos?.[name]??''),points=N(g[side+'_score']),oppPoints=N(g[opp+'_score']);
   const r={isTeam:true,name,playerId:'team:'+(isBasket?(teamId||name):name),team:name,teamId,gameId,date:g.date,gameLabel:g.away+' @ '+g.home,opponent:g[opp],points,oppPoints};
   if(isBasket){
     const t=k=>sum(rr,x=>N(x.stats[k])),mins=sum(rr,x=>R.minutes(x.stats.minutes)),duration=sport==='nba'?240:200;
     // Rounded individual minutes may vary slightly; overtime adds 25 player-minutes.
     const full=rr.length>=5&&mins!==null&&mins>=duration-3&&Math.abs((mins-duration)-25*Math.max(0,Math.round((mins-duration)/25)))<=3&&t('pts')===points;
     if(full){
       for(const k of ['fgm','fga','fg3m','fg3a','ftm','fta','reb','ast','stl','blk','tov','to','turnovers','pf','oreb','dreb'])r[k]=t(k);
       r.turnovers=r.tov??r.to??r.turnovers;
       r.impact=sum(rr,x=>R.impact(x.stats));
       if(r.fgm!==null&&r.fga!==null&&r.fgm>r.fga)r.fgm=r.fga=null;
       if(r.fg3m!==null&&r.fg3a!==null&&r.fg3m>r.fg3a)r.fg3m=r.fg3a=null;
       if(r.ftm!==null&&r.fta!==null&&r.ftm>r.fta)r.ftm=r.fta=null;
     }
   }else{
     const b=rr.filter(x=>R.activeBatting(x.batting)),p=rr.filter(x=>x.pitching&&N(x.pitching.outs)!==null),bt=k=>sum(b,x=>N(x.batting[k])),pt=k=>sum(p,x=>N(x.pitching[k]));
     const verified=sport==='mlb'?g.stat_status==='verified':g.official_boxscore_status==='verified';
     const hits=N(g[side+'_hits']),oppHits=N(g[opp+'_hits']);
     const battingOK=verified&&b.length>=9&&points!==null&&bt('runs')===points&&(hits===null||bt('hits')===hits);
     const pitchingOK=verified&&p.length>0&&oppPoints!==null&&pt('runs')===oppPoints&&pt('outs')>0&&(oppHits===null||pt('hits')===oppHits);
     r.hits=hits;r.errors=N(g[side+'_errors']);
     if(battingOK){for(const k of ['atBats','hits','totalBases','doubles','triples','homeRuns','baseOnBalls','hitByPitch','sacFlies','strikeOuts'])r[k]=bt(k);r.pa=sum(b,x=>R.pa(x.batting));if(r.totalBases===null)r.totalBases=add(r.hits,r.doubles,r.triples===null?null:2*r.triples,r.homeRuns===null?null:3*r.homeRuns);}
     if(pitchingOK){for(const k of ['outs','hits','runs','earnedRuns','baseOnBalls','hitBatsmen','strikeOuts','homeRuns','battersFaced'])r['p_'+k]=pt(k)}
   }
   rows.push(r);
  }
 }
 }
 const board=(label,q,dir,format,rr,value,detail,filter=()=>true,tie=[])=>{
   const entries=rr.filter(filter).map(r=>({...r,value:value(r),detail:detail(r)})).filter(r=>Number.isFinite(r.value));
   const compare=(a,b)=>dir*(a.value-b.value)||tie.reduce((c,[fn,order])=>{const x=fn(a),y=fn(b);return c||(x===y?0:x==null?1:y==null?-1:order*(x-y))},0);
   entries.sort((a,b)=>compare(a,b)||a.name.localeCompare(b.name)||String(a.date||'').localeCompare(String(b.date||'')));
   entries.forEach((r,i)=>r.rank=i&&compare(entries[i-1],r)===0?entries[i-1].rank:i+1);
   return {label,qualification:q,format,entries};
 };
 const score=r=>(r.points??r.goals??'—')+'–'+(r.oppPoints??r.ga??'—')+' vs '+r.opponent;
 const val=(r,k)=>N(r[k]),miss=(r,m,a)=>sub(val(r,a),val(r,m)),pct=(r,m,a)=>div(val(r,m),val(r,a));
 const shootingDetail=(r,m,a)=> (r[m]??'—')+'/'+(r[a]??'—')+' · '+score(r);
 const B=(label,dir,format,value,detail=score,filter=()=>true,q=sg,tie=[])=>board(label,q,dir,format,rows,value,detail,filter,tie);
 if(!config[sport].football&&!config[sport].soccer){
   sections.push({title:'Single-game team results',boards:[
     B('Fewest '+(isBasket?'points':'runs')+' scored',1,'int',r=>r.points),
     B('Largest defeat',-1,'int',r=>sub(r.oppPoints,r.points),score,r=>r.oppPoints>r.points),
     B('Most '+(isBasket?'points':'runs')+' allowed',-1,'int',r=>r.oppPoints)]});
 }
 if(isBasket){
   const shots=[['field goals','fgm','fga','FG',20],['three-pointers','fg3m','fg3a','3P',5],['free throws','ftm','fta','FT',5]];
   const boards=[];
   for(const [label,m,a,short,min] of shots){
     boards.push(B('Most missed '+label,-1,'int',r=>miss(r,m,a),r=>shootingDetail(r,m,a),r=>miss(r,m,a)>0,sg+' · ties: fewer makes',[[r=>val(r,m),1]]));
     boards.push(B('Most missed '+label+' without a make',-1,'int',r=>miss(r,m,a),r=>shootingDetail(r,m,a),r=>r[m]===0&&r[a]>0));
     boards.push(B('Lowest '+short+'%',1,'pct',r=>pct(r,m,a),r=>shootingDetail(r,m,a),r=>r[a]>=min,sg+' · '+min+'+ attempts'));
   }
   const ts=r=>div(val(r,'points'),(add(val(r,'fga'),Number.isFinite(r.fta)?0.44*r.fta:null)??NaN)*2);
   boards.push(B('Lowest true shooting percentage',1,'pct',ts,score,r=>add(val(r,'fga'),val(r,'fta'))>=10,sg+' · 10+ combined attempts'));
   sections.push({title:'Single-game team shooting',boards});
   sections.push({title:'Single-game team production',boards:[
     B('Most recorded player turnovers',-1,'int',r=>val(r,'turnovers'),score,r=>r.turnovers>0),
     B('Lowest combined player Impact Score',1,'dec',r=>val(r,'impact')),
     ...[['reb','rebounds'],['ast','assists'],['stl','steals'],['blk','blocks']].map(([k,label])=>B('Fewest '+label,1,'int',r=>val(r,k)))]});
 }else if(sport==='mlb'||sport==='college-baseball'){
   const bat=r=>(r.hits??'—')+' H · '+(r.atBats??'—')+' AB · '+score(r),pitch=r=>R.fmtIP(val(r,'p_outs'))+' IP · '+(r.p_hits??'—')+' H · '+(r.p_baseOnBalls??'—')+' BB · '+score(r);
   const ba=r=>pct(r,'hits','atBats'),obp=r=>div(add(val(r,'hits'),val(r,'baseOnBalls'),val(r,'hitByPitch')),add(val(r,'atBats'),val(r,'baseOnBalls'),val(r,'hitByPitch'),val(r,'sacFlies'))),slg=r=>pct(r,'totalBases','atBats'),ops=r=>add(obp(r),slg(r)),era=r=>div(Number.isFinite(r.p_earnedRuns)?27*r.p_earnedRuns:null,val(r,'p_outs')),whip=r=>div(add(val(r,'p_hits'),val(r,'p_baseOnBalls')),div(val(r,'p_outs'),3));
   sections.push({title:'Single-game team hitting',boards:[
     B('Fewest hits',1,'int',r=>val(r,'hits'),bat),
     B('Most hitter strikeouts',-1,'int',r=>val(r,'strikeOuts'),bat,r=>r.strikeOuts>0),
     B('Lowest batting average',1,'rate',ba,bat,r=>r.atBats>0),
     B('Lowest OBP',1,'rate',obp,bat),B('Lowest OPS',1,'rate',ops,bat),
     B('Highest hitter K%',-1,'pct',r=>pct(r,'strikeOuts','pa'),bat),B('Lowest hitter BB%',1,'pct',r=>pct(r,'baseOnBalls','pa'),bat),B('Lowest isolated power (ISO)',1,'rate',r=>sub(slg(r),ba(r)),bat)]});
   sections.push({title:'Single-game team pitching & fielding',boards:[
     B('Most hits allowed',-1,'int',r=>val(r,'p_hits'),pitch),
     B('Most walks allowed',-1,'int',r=>val(r,'p_baseOnBalls'),pitch),
     B('Most baserunners allowed',-1,'int',r=>add(val(r,'p_hits'),val(r,'p_baseOnBalls'),val(r,'p_hitBatsmen')),pitch),
     B('Highest ERA',-1,'era',era,pitch),B('Highest WHIP',-1,'era',whip,pitch),
     B('Fewest pitcher strikeouts',1,'int',r=>val(r,'p_strikeOuts'),pitch),B('Lowest pitcher K%',1,'pct',r=>pct(r,'p_strikeOuts','p_battersFaced'),pitch),B('Highest pitcher BB%',-1,'pct',r=>pct(r,'p_baseOnBalls','p_battersFaced'),pitch),
     B('Most fielding errors',-1,'int',r=>val(r,'errors'),score,r=>r.errors>0)]});
 }
 // For cumulative rates require all attended appearances for each relevant input.
 for(const r of rows){if(!teamMap.has(r.playerId))teamMap.set(r.playerId,[]);teamMap.get(r.playerId).push(r)}
 const agg=[...teamMap.values()].filter(a=>a.length>=2).map(a=>{const r=a[a.length-1];return {isTeam:true,name:r.name,team:r.team,teamId:r.teamId,playerId:r.playerId,games:a.length,all:a}});
 const total=(r,k)=>sum(r.all,x=>val(x,k)),avg=(r,k)=>div(total(r,k),r.games),ratio=(r,m,a)=>div(total(r,m),total(r,a)),line=r=>r.games+' witnessed games';
 const C=(label,dir,format,fn,qual=()=>true)=>board(label,cg,dir,format,agg,fn,line,qual);
 const pKey=config[sport].soccer?'goals':'points',oKey=config[sport].soccer?'ga':'oppPoints';
 const cum=[C('Lowest scoring average',1,'dec',r=>avg(r,pKey)),C('Highest scoring average allowed',-1,'dec',r=>avg(r,oKey)),C('Worst average scoring margin',1,'dec',r=>sub(avg(r,pKey),avg(r,oKey)))];
 if(isBasket){
   for(const [label,m,a,min] of [['FG%','fgm','fga',20],['3P%','fg3m','fg3a',15],['FT%','ftm','fta',20]])cum.push(C('Lowest '+label,1,'pct',r=>ratio(r,m,a),r=>total(r,a)>=min));
   cum.push(C('Lowest true shooting percentage',1,'pct',r=>div(total(r,'points'),Number.isFinite(total(r,'fga'))&&Number.isFinite(total(r,'fta'))?2*(total(r,'fga')+.44*total(r,'fta')):null),r=>add(total(r,'fga'),total(r,'fta'))>=40),C('Most recorded player turnovers per game',-1,'dec',r=>avg(r,'turnovers')),C('Lowest combined player Impact Score per game',1,'dec',r=>avg(r,'impact')));
   for(const [k,label] of [['reb','rebounds'],['ast','assists'],['stl','steals'],['blk','blocks']])cum.push(C('Fewest '+label+' per game',1,'dec',r=>avg(r,k)));
 }else if(sport==='mlb'||sport==='college-baseball'){
   const obp=r=>div(add(total(r,'hits'),total(r,'baseOnBalls'),total(r,'hitByPitch')),add(total(r,'atBats'),total(r,'baseOnBalls'),total(r,'hitByPitch'),total(r,'sacFlies')));
   cum.push(C('Lowest batting average',1,'rate',r=>ratio(r,'hits','atBats'),r=>total(r,'pa')>=50),C('Lowest OBP',1,'rate',obp,r=>total(r,'pa')>=50),C('Lowest OPS',1,'rate',r=>add(obp(r),ratio(r,'totalBases','atBats')),r=>total(r,'pa')>=50),C('Highest hitter K%',-1,'pct',r=>ratio(r,'strikeOuts','pa'),r=>total(r,'pa')>=50),C('Lowest hitter BB%',1,'pct',r=>ratio(r,'baseOnBalls','pa'),r=>total(r,'pa')>=50),C('Lowest ISO',1,'rate',r=>sub(ratio(r,'totalBases','atBats'),ratio(r,'hits','atBats')),r=>total(r,'pa')>=50),C('Lowest pitcher K%',1,'pct',r=>ratio(r,'p_strikeOuts','p_battersFaced'),r=>total(r,'p_outs')>=45),C('Highest pitcher BB%',-1,'pct',r=>ratio(r,'p_baseOnBalls','p_battersFaced'),r=>total(r,'p_outs')>=45),C('Highest ERA',-1,'era',r=>div(Number.isFinite(total(r,'p_earnedRuns'))?27*total(r,'p_earnedRuns'):null,total(r,'p_outs')),r=>total(r,'p_outs')>=45),C('Highest WHIP',-1,'era',r=>div(add(total(r,'p_hits'),total(r,'p_baseOnBalls')),div(total(r,'p_outs'),3)),r=>total(r,'p_outs')>=45));
 }else if(config[sport].football){
   cum.push(C('Fewest yards per game',1,'dec',r=>avg(r,'totalY')),C('Lowest yards per play',1,'dec',r=>ratio(r,'totalY','plays')),C('Most turnovers per game',-1,'dec',r=>avg(r,'giveaways')),C('Lowest third-down conversion percentage',1,'pct',r=>ratio(r,'thirdMade','thirdAtt'),r=>total(r,'thirdAtt')>=10));
 }else{
   cum.push(C('Fewest shots per match',1,'dec',r=>avg(r,'shots')),C('Lowest shot accuracy',1,'pct',r=>ratio(r,'sot','shots'),r=>total(r,'shots')>=10),C('Lowest goal conversion percentage',1,'pct',r=>ratio(r,'shotGoals','shots'),r=>total(r,'shots')>=10),C('Lowest average possession',1,'pct',r=>div(avg(r,'possession'),100)),C('Most shots conceded per match',-1,'dec',r=>avg(r,'oppShots')));
 }
 sections.push({title:'Cumulative team performances',boards:cum});
 return {groups:sections,rows};
}

const cache=new Map();function load(sport){if(!cache.has(sport))cache.set(sport,(config[sport].soccer?loadSoccer(sport):config[sport].football?loadFootball(sport):config[sport].games?loadBasket(sport):loadBase(sport)).catch(e=>{cache.delete(sport);throw e}));return cache.get(sport)}
const safeUrl=v=>{try{const u=new URL(v,location.href);return u.protocol==='https:'||u.origin===location.origin?u.href:null}catch{return null}};
function portrait(sport,r,d){const id=r.playerId,initials=r.name.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('');let url=null;
 if(r.isTeam){const logoId=d.teamLogos?.[r.name]??r.teamId;if(sport==='soccer'&&r.name==='San Diego Loyal')url='../assets/logos/loyal-2020.png';else if(sport==='mlb'&&/^\d+$/.test(r.teamId))url='https://www.mlbstatic.com/team-logos/'+r.teamId+'.svg';else if(sport==='nba'&&/^\d+$/.test(r.teamId)){const codes={1:'atl',2:'bos',3:'no',4:'chi',5:'cle',6:'dal',7:'den',8:'det',9:'gs',10:'hou',11:'ind',12:'lac',13:'lal',14:'mia',15:'mil',16:'min',17:'bkn',18:'ny',19:'orl',20:'phi',21:'phx',22:'por',23:'sac',24:'sa',25:'okc',26:'utah',27:'wsh',28:'tor',29:'mem',30:'cha'};if(codes[r.teamId])url='https://a.espncdn.com/i/teamlogos/nba/500/'+codes[r.teamId]+'.png'}else if(sport==='nfl')url='https://a.espncdn.com/i/teamlogos/nfl/500/'+encodeURIComponent(r.team.toLowerCase())+'.png';else if(sport!=='soccer'&&/^\d+$/.test(logoId))url='https://a.espncdn.com/i/teamlogos/ncaa/500/'+logoId+'.png';}
 else if(config[sport].soccer){if(!r.isTeam){const p=d.portraits[id]||{};url=p.url||null;if(url&&url.startsWith('./assets/'))url='../'+sport+'/'+url.slice(2)}}

 else if(config[sport].football){const p=d.portraits[id]||{};url=p.url||(/^\d+$/.test(id)?'https://a.espncdn.com/i/headshots/'+(sport==='nfl'?'nfl':'college-football')+'/players/full/'+encodeURIComponent(id)+'.png':null)}
 else if(sport==='mlb')url=d.portraits[id]?.url||'https://img.mlbstatic.com/mlb-photos/image/upload/w_213,d_people:generic:headshot:67:current.png,q_auto:best/v1/people/'+encodeURIComponent(id)+'/headshot/67/current';
 else if(sport==='college-baseball'){url=window.CollegeBaseballArchive.playerPortraitCandidates(d.portraits[id],d.profiles?.get(id)?.rows||[])[0]}
 else{const p=d.portraits[id]||{};const eid=p.espn_athlete_id||(/^espn:\d+$/.test(id)?id.slice(5):null);url=p.image_url||(eid?'https://a.espncdn.com/i/headshots/'+(sport==='nba'?'nba':sport==='college-women'?'womens-college-basketball':'mens-college-basketball')+'/players/full/'+eid+'.png':null)}
 url=safeUrl(url||'');return '<span class="portrait" aria-hidden="true">'+esc(initials)+(url&&url!==location.href?'<img alt="" loading="lazy" decoding="async" src="'+esc(url)+'">':'')+'</span>'}
let current='nba',generation=0,scope='players';
const path=(sport,kind,id)=>'../'+sport+'/'+kind+'.html?id='+encodeURIComponent(id);
function recordLink(sport,r){return r.isTeam&&!r.gameId?null:path(sport,r.isTeam?'game':'player',r.isTeam?r.gameId:r.playerId)}
function recordAnchor(sport,r,content){const href=recordLink(sport,r);return href?'<a href="'+esc(href)+'">'+content+'</a>':content}
function renderBoard(b,sport,d){const l=$('limit').value,limit=l==='all'?Infinity:Number(l);const visible=b.entries.filter(x=>x.rank<=limit),groups=new Map();for(const r of visible){if(!groups.has(r.rank))groups.set(r.rank,[]);groups.get(r.rank).push(r)}const lastRank=visible.at(-1)?.rank,collapseFour=scope==='players'&&sport==='college-baseball'&&b.label==='Most hitter strikeouts',summaries=new Map();for(const [rank,group] of groups){if(group.length>1&&((limit===5&&visible.length>10&&rank===lastRank)||(collapseFour&&group[0].value===4)))summaries.set(rank,group)}const rows=visible.filter(r=>!summaries.has(r.rank)||r===summaries.get(r.rank)[0]);return '<article class="board"><header><h3>'+esc(b.label)+'</h3><p>'+esc(b.qualification)+' · '+b.entries.length.toLocaleString()+' eligible</p></header>'+(rows.length?rows.map(r=>summaries.has(r.rank)?'<div class="record"><span class="rank">'+r.rank+'</span><span aria-hidden="true"></span><div class="person"><strong>'+summaries.get(r.rank).length+(r.isTeam?' team performances tied':r.gameId?' performances tied':' players tied')+'</strong><span class="line">Shared rank · '+esc(b.label)+'</span></div><strong class="value">'+esc(R.fmt(r.value,b.format))+'</strong></div>':'<div class="record"><span class="rank">'+r.rank+'</span>'+recordAnchor(sport,r,portrait(sport,r,d))+'<div class="person">'+recordAnchor(sport,r,esc(r.name))+'<span class="meta">'+esc(r.team)+(r.gameId?' · <a href="'+esc(path(sport,'game',r.gameId))+'">'+esc(r.date)+' · '+esc(r.gameLabel)+'</a>':'')+'</span><span class="line">'+esc(r.detail)+'</span></div><strong class="value">'+esc(R.fmt(r.value,b.format))+'</strong></div>').join(''):'<p class="empty">No qualifying records with verified statistics.</p>')+'</article>'}
async function render(){const token=++generation,sport=current,mode=scope;$('sport-title').textContent=config[sport].label;for(const b of document.querySelectorAll('[data-sport]'))b.setAttribute('aria-pressed',String(b.dataset.sport===sport));$('coverage').textContent='Loading archive records…';$('records-root').innerHTML='';try{const d=await load(sport);if(token!==generation)return;const teams=mode==='teams'?teamBoards(sport,d):null,groups=teams?teams.groups:d.groups.map(g=>({...g,boards:g.boards.filter(b=>!b.entries.some(r=>r.isTeam)&&!(/team/i.test(g.title)&&!b.entries.length))})).filter(g=>g.boards.length);$('coverage').textContent=teams?new Set(teams.rows.map(r=>r.gameId)).size+' of '+d.games.length+' attended games represented · '+teams.rows.length.toLocaleString()+' team-game records · individual stat coverage varies':d.represented+' of '+d.games.length+' attended games represented · '+d.rows.length.toLocaleString()+' player-game records · witnessed statistics only';$('records-root').innerHTML=groups.map(g=>'<section><h2 class="section-title">'+esc(g.title)+'</h2><div class="boards">'+g.boards.map(b=>renderBoard(b,sport,d)).join('')+'</div></section>').join('');for(const img of $('records-root').querySelectorAll('img')){img.addEventListener('error',()=>img.remove(),{once:true});if(img.complete&&!img.naturalWidth)img.remove()}}catch(e){if(token!==generation)return;$('coverage').textContent='Unable to load '+config[sport].label+' records.';$('records-root').textContent=e.message}}
$('sport-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-sport]');if(b&&config[b.dataset.sport]){current=b.dataset.sport;render()}});
const toggle=document.createElement('div');toggle.className='tabs';toggle.id='record-scope';toggle.setAttribute('role','group');toggle.setAttribute('aria-label','Record type');toggle.innerHTML='<button data-scope="players" aria-pressed="true">Players</button><button data-scope="teams" aria-pressed="false">Teams</button>';$('sport-tabs').before(toggle);toggle.addEventListener('click',e=>{const b=e.target.closest('[data-scope]');if(!b)return;scope=b.dataset.scope;for(const el of toggle.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.scope===scope));render()});
$('limit').addEventListener('change',render);render();
})();