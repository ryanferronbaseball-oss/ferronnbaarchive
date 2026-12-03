/* Courtside Archive — witnessed negative records; pure calculations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CAWorstRecords=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const n=v=>v===null||v===undefined||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
const sum=(rows,get)=>{const vs=rows.map(get);return vs.length&&vs.every(v=>v!==null&&Number.isFinite(v))?vs.reduce((a,b)=>a+b,0):null};
const minutes=v=>{const s=String(v??'').trim();if(/^\d+:\d{1,2}$/.test(s)){const [m,t]=s.split(':').map(Number);return t<60?m+t/60:null}return /^\d+(\.\d+)?$/.test(s)?Number(s):null};
const div=(a,b)=>a!==null&&b!==null&&b>0?a/b:null;
const add=(...a)=>a.every(x=>x!==null)?a.reduce((s,x)=>s+x,0):null;
const sub=(a,b)=>a!==null&&b!==null?a-b:null;
const mul=(a,b)=>a!==null&&b!==null?a*b:null;
const known=(p,k)=>n(p[k])!==null;
function impact(p){
 const required=['pts','fgm','fga','fta','ftm','ast','stl','blk','pf','tov'];
 if(!required.every(k=>known(p,k)))return null;
 const split=known(p,'oreb')&&known(p,'dreb');if(!split&&!known(p,'reb'))return null;
 const r=split?.7*n(p.oreb)+.3*n(p.dreb):.5*n(p.reb);
 return Math.round((n(p.pts)+.4*n(p.fgm)+r+n(p.stl)+.7*n(p.ast)+.7*n(p.blk)-.7*n(p.fga)-.4*(n(p.fta)-n(p.ftm))-.4*n(p.pf)-n(p.tov)+Number.EPSILON)*10)/10;
}
const fmtIP=o=>o===null?'—':Math.floor(o/3)+'.'+(o%3);
const pair=(a,b)=>a===null||b===null?'—':a+'–'+b;
const fmt=(v,type)=>type==='min'?Math.floor(Math.round(v*60)/60)+':'+String(Math.round(v*60)%60).padStart(2,'0'):type==='ratio'?v.toFixed(2):type==='pct'?(v*100).toFixed(1)+'%':type==='rate'?v.toFixed(3).replace(/^0(?=\.)/,''):type==='dec'?v.toFixed(1):type==='era'?v.toFixed(2):String(v);
const group=(rows,key)=>{const map=new Map();for(const r of rows){const k=key(r);if(!map.has(k))map.set(k,[]);map.get(k).push(r)}return [...map.values()]};
const uniq=a=>[...new Set(a.filter(Boolean))];
// Unknown secondary statistics sort after known values in either direction.
const compareStat=(a,b,dir)=>a===b?0:a===null?1:b===null?-1:dir*(a-b);
// Display grouping is independent of statistical calculations and rank ordering.
function organizeBoards(boards,sections){
 const byLabel=new Map(boards.map(b=>[b.label,b]));
 const grouped=sections.map(([title,labels])=>({title,boards:labels.map(label=>{const b=byLabel.get(label);if(!b)throw Error('Unknown or duplicate leaderboard: '+label);byLabel.delete(label);return b})}));
 if(byLabel.size)throw Error('Unassigned leaderboards: '+[...byLabel.keys()].join(', '));
 return grouped;
}
function board(label,qualification,dir,format,rows,value,detail,filter=()=>true,tiebreakers=[]){
 const data=rows.filter(filter).map(r=>({...r,value:value(r),detail:detail(r)})).filter(r=>r.value!==null&&Number.isFinite(r.value));
 const compareRank=(a,b)=>dir*(a.value-b.value)||tiebreakers.reduce((cmp,[get,order])=>cmp||compareStat(get(a),get(b),order),0);
 data.sort((a,b)=>compareRank(a,b)||a.name.localeCompare(b.name)||String(a.date??'').localeCompare(String(b.date??''))||String(a.playerId).localeCompare(String(b.playerId)));
 let prev=null,rank=0;
 data.forEach((r,i)=>{if(i===0||compareRank(prev,r)!==0)rank=i+1;r.rank=rank;prev=r});
 return {label,qualification,format,entries:data};
}
const base=(r)=>({name:r.name,playerId:r.playerId,team:r.team,teamId:r.teamId,date:r.date,gameId:r.gameId,gameLabel:r.gameLabel});
function aggregate(rows){return group(rows,r=>r.playerId).map(rs=>({name:rs[rs.length-1].name,playerId:rs[0].playerId,team:uniq(rs.map(r=>r.team)).join(' / '),teamId:rs[rs.length-1].teamId,rows:rs,games:new Set(rs.map(r=>r.gameId)).size}));}
function basketball(rows){
 const one=rows.map(r=>({...base(r),p:r.stats,min:minutes(r.stats.minutes)}));
 const agg=aggregate(rows).map(r=>({...r,min:sum(r.rows,x=>minutes(x.stats.minutes)),tot:k=>sum(r.rows,x=>n(x.stats[k]))}));
 const line=r=>pair(n(r.p.fgm),n(r.p.fga))+' FG · '+(n(r.p.pts)??'—')+' PTS · '+(r.min===null?'—':Math.round(r.min))+' MIN';
 const singleShots=r=>add(n(r.p.fga),n(r.p.fta));
 const singleTS=r=>div(n(r.p.pts),mul(2,add(n(r.p.fga),mul(.44,n(r.p.fta)))));
 const plusMinus=r=>n(r.p.plus_minus)??n(r.p.plusMinus)??n(r.p.plusminus)??n(r.p['+/-']);
 const shotLine=(r,m,a,label)=>pair(n(r.p[m]),n(r.p[a]))+' '+label+' · '+line(r);
 const gameMisses=(label,m,a,short,zero=false)=>board(label,'Single game · '+(zero?'0 '+short+'M · Ties: more MIN':'Ties: fewer makes, more MIN'),-1,'int',one,r=>sub(n(r.p[a]),n(r.p[m])),r=>shotLine(r,m,a,short),r=>n(r.p[a])>0&&n(r.p[m])!==null&&(zero?n(r.p[m])===0:n(r.p[a])>n(r.p[m])),zero?[[r=>r.min,-1]]:[[r=>n(r.p[m]),1],[r=>r.min,-1]]);
 const games=[
 board('Most missed field goals','Single game · Ties: fewer FGM, more MIN',-1,'int',one,r=>sub(n(r.p.fga),n(r.p.fgm)),line,r=>n(r.p.fga)>0,[[r=>n(r.p.fgm),1],[r=>r.min,-1]]),
 board('Most misses without a make','Single game · 0 FGM · Ties: more MIN',-1,'int',one,r=>n(r.p.fga),line,r=>n(r.p.fgm)===0&&n(r.p.fga)>0,[[r=>r.min,-1]]),
 board('Most turnovers','Single game · Ties: fewer MIN, fewer PTS',-1,'int',one,r=>n(r.p.tov),r=>line(r)+' · '+(n(r.p.ast)??'—')+' AST',r=>n(r.p.tov)>0,[[r=>r.min,1],[r=>n(r.p.pts),1]]),
 board('Lowest Impact Score','Single game · Hollinger Game Score',1,'dec',one,r=>impact(r.p),r=>line(r)+' · '+(n(r.p.tov)??'—')+' TO')
 ];
 games.push(
 gameMisses('Most missed three-pointers','fg3m','fg3a','3P'),
 gameMisses('Most missed free throws','ftm','fta','FT'),
 gameMisses('Most three-point attempts without a make','fg3m','fg3a','3P',true),
 gameMisses('Most free-throw attempts without a make','ftm','fta','FT',true),
 board('Lowest plus/minus','Single game · verified individual plus/minus only',1,'int',one,plusMinus,line),
 board('Lowest single-game TS%','Single game · 10+ FGA + FTA combined',1,'pct',one,singleTS,r=>line(r)+' · '+pair(n(r.p.ftm),n(r.p.fta))+' FT',r=>singleShots(r)!==null&&singleShots(r)>=10),
 board('Most minutes without scoring','Single game · 0 PTS',-1,'min',one,r=>r.min,line,r=>n(r.p.pts)===0&&r.min!==null&&r.min>0),
 board('Most turnovers without an assist','Single game · 0 AST · Ties: fewer MIN, fewer PTS',-1,'int',one,r=>n(r.p.tov),r=>line(r)+' · 0 AST',r=>n(r.p.ast)===0&&n(r.p.tov)>0,[[r=>r.min,1],[r=>n(r.p.pts),1]])
 );
 const averages=[['Lowest PPG','pts'],['Lowest RPG','reb'],['Lowest APG','ast'],['Lowest SPG','stl'],['Lowest BPG','blk']].map(([label,k])=>board(label,'Cumulative · 100+ MIN',1,'dec',agg,r=>div(r.tot(k),r.games),r=>r.games+' GP · '+Math.round(r.min)+' MIN · '+r.tot(k)+' total',r=>r.min!==null&&r.min>=100));
 averages.push(board('Highest TPG','Cumulative · 100+ MIN',-1,'dec',agg,r=>div(r.tot('tov'),r.games),r=>r.games+' GP · '+Math.round(r.min)+' MIN · '+(r.tot('tov')??'—')+' total TO',r=>r.min!==null&&r.min>=100));
 averages.push(
 board('Lowest assist-to-turnover ratio','Cumulative · 15+ TO',1,'ratio',agg,r=>div(r.tot('ast'),r.tot('tov')),r=>r.games+' GP · '+r.tot('ast')+' AST · '+r.tot('tov')+' TO',r=>r.tot('tov')!==null&&r.tot('tov')>=15),
 board('Lowest points per 40 minutes','Cumulative · 100+ MIN',1,'dec',agg,r=>div(mul(r.tot('pts'),40),r.min),r=>r.games+' GP · '+Math.round(r.min)+' MIN · '+r.tot('pts')+' PTS',r=>r.min!==null&&r.min>=100),
 board('Lowest average Impact Score','Cumulative · 100+ MIN',1,'dec',agg,r=>div(sum(r.rows,x=>impact(x.stats)),r.games),r=>r.games+' GP · '+Math.round(r.min)+' MIN',r=>r.min!==null&&r.min>=100)
 );
 const shooting=[['Lowest FG%','fgm','fga',20],['Lowest 3P%','fg3m','fg3a',15],['Lowest FT%','ftm','fta',20]].map(([label,m,a,min])=>board(label,'Cumulative · '+min+'+ attempts in this category',1,'pct',agg,r=>div(r.tot(m),r.tot(a)),r=>pair(r.tot(m),r.tot(a))+' · '+r.games+' GP',r=>r.tot(a)!==null&&r.tot(a)>=min));
 const twoAttempts=r=>sub(r.tot('fga'),r.tot('fg3a')),twoMakes=r=>sub(r.tot('fgm'),r.tot('fg3m'));
 shooting.push(board('Lowest 2P%','Cumulative · 20+ 2PA',1,'pct',agg,r=>div(twoMakes(r),twoAttempts(r)),r=>pair(twoMakes(r),twoAttempts(r))+' · '+r.games+' GP',r=>twoAttempts(r)!==null&&twoAttempts(r)>=20&&twoMakes(r)!==null&&twoMakes(r)>=0&&twoMakes(r)<=twoAttempts(r)));
 const shots=r=>add(r.tot('fga'),r.tot('fta'));
 shooting.push(board('Lowest TS%','Cumulative · 40+ FGA + FTA combined',1,'pct',agg,r=>div(r.tot('pts'),mul(2,add(r.tot('fga'),mul(.44,r.tot('fta'))))),r=>r.tot('pts')+' PTS · '+r.tot('fga')+' FGA · '+r.tot('fta')+' FTA · '+r.games+' GP',r=>shots(r)!==null&&shots(r)>=40));
 return organizeBoards([...games,...averages,...shooting],[["Single-game shooting",["Most missed field goals","Most misses without a make","Most missed three-pointers","Most three-point attempts without a make","Most missed free throws","Most free-throw attempts without a make","Lowest single-game TS%","Most minutes without scoring"]],["Single-game ball security & impact",["Most turnovers","Most turnovers without an assist","Lowest Impact Score","Lowest plus/minus"]],["Cumulative shooting",["Lowest FG%","Lowest 2P%","Lowest 3P%","Lowest FT%","Lowest TS%"]],["Cumulative production",["Lowest PPG","Lowest points per 40 minutes","Lowest RPG","Lowest APG","Lowest SPG","Lowest BPG"]],["Cumulative ball security & impact",["Highest TPG","Lowest assist-to-turnover ratio","Lowest average Impact Score"]]]);
}
function pa(b){const official=n(b.plateAppearances);if(official!==null)return official;const parts=['atBats','baseOnBalls','hitByPitch','sacFlies','sacBunts'].map(k=>n(b[k]));return add(...parts,n(b.catcherInterference)??0)}
function activeBatting(b){return !!b&&Object.keys(b).length>0&&(pa(b)>0||['atBats','baseOnBalls','hitByPitch','sacFlies','sacBunts','catcherInterference','strikeOuts'].some(k=>n(b[k])>0))}
function baseball(rows){
 const batting=rows.filter(r=>activeBatting(r.batting));
 const pitching=rows.filter(r=>r.pitching&&Object.keys(r.pitching).length&&n(r.pitching.outs)!==null);
 const singleBat=batting.map(r=>({...base(r),b:r.batting}));
 const singlePitch=pitching.map(r=>({...base(r),p:r.pitching,starter:r.starter===true}));
 const singleField=rows.filter(r=>r.fielding&&Object.keys(r.fielding).length).map(r=>({...base(r),f:r.fielding,position:r.position}));
 const stealsAllowed=rows.map(r=>({...base(r),sb:r.position==='C'?n(r.fielding?.stolenBases):n(r.pitching?.stolenBases),role:r.position==='C'?'Catcher':'Pitcher'}));
 const pitchingGameScore=p=>{const o=n(p.outs),h=n(p.hits),er=n(p.earnedRuns),runs=n(p.runs),bb=n(p.baseOnBalls),k=n(p.strikeOuts);return [o,h,er,runs,bb,k].some(v=>v===null)||runs<er?null:50+o+2*Math.max(0,Math.floor(o/3)-4)+k-2*h-4*er-2*(runs-er)-bb};
 const pl=r=>fmtIP(n(r.p.outs))+' IP · '+(n(r.p.hits)??'—')+' H · '+(n(r.p.baseOnBalls)??'—')+' BB · '+(n(r.p.hitBatsmen)??'—')+' HBP · '+(n(r.p.runs)??'—')+' R';
 const bl=r=>(n(r.b.atBats)??'—')+' AB · '+(n(r.b.hits)??'—')+' H · '+(pa(r.b)??'—')+' PA';
 const single=[
 board('Most runs allowed','Single game · all runs, not just earned',-1,'int',singlePitch,r=>n(r.p.runs),pl),
 board('Most walks allowed','Single game',-1,'int',singlePitch,r=>n(r.p.baseOnBalls),pl),
 board('Most baserunners allowed','Single game · H + BB + HBP',-1,'int',singlePitch,r=>add(n(r.p.hits),n(r.p.baseOnBalls),n(r.p.hitBatsmen)),pl),
 board('Most hitter strikeouts','Single game',-1,'int',singleBat,r=>n(r.b.strikeOuts),bl),
 board('Most at-bats without a hit','Single game · 0 H',-1,'int',singleBat,r=>n(r.b.atBats),bl,r=>n(r.b.hits)===0&&n(r.b.atBats)>0),
 board('Most PA without reaching base (OBP)','Single game · no H, BB or HBP · complete PA',-1,'int',singleBat,r=>pa(r.b),r=>bl(r)+' · 0 BB · 0 HBP',r=>pa(r.b)>0&&['hits','baseOnBalls','hitByPitch'].every(k=>n(r.b[k])===0)),
 board('Most errors committed','Single game · verified fielding only',-1,'int',singleField,r=>n(r.f.errors),r=>r.position||'Fielding',r=>n(r.f.errors)>0),
 board('Most home runs allowed','Single game · verified pitcher HR',-1,'int',singlePitch,r=>n(r.p.homeRuns),pl,r=>n(r.p.homeRuns)>0),
 board('Most hits allowed','Single game',-1,'int',singlePitch,r=>n(r.p.hits),pl,r=>n(r.p.hits)>0),
 board('Most hit batters','Single game',-1,'int',singlePitch,r=>n(r.p.hitBatsmen),pl,r=>n(r.p.hitBatsmen)>0),
 board('Most runs allowed without recording an out','Single game · 0.0 IP',-1,'int',singlePitch,r=>n(r.p.runs),pl,r=>n(r.p.outs)===0&&n(r.p.runs)>0),
 board('Lowest pitching Game Score','Single game · verified starters · original Bill James formula',1,'int',singlePitch,r=>pitchingGameScore(r.p),r=>pl(r)+' · '+(n(r.p.earnedRuns)??'—')+' ER · '+(n(r.p.strikeOuts)??'—')+' K',r=>r.starter),
 board('Most stolen bases allowed','Single game · verified pitcher/catcher attribution',-1,'int',stealsAllowed,r=>r.sb,r=>r.role+' · '+r.sb+' SB allowed',r=>r.sb>0)];
 const hitters=aggregate(batting).map(r=>{const t=k=>sum(r.rows,x=>n(x.batting[k]));const PA=sum(r.rows,x=>pa(x.batting)),ab=t('atBats'),h=t('hits'),bb=t('baseOnBalls'),hbp=t('hitByPitch'),sf=t('sacFlies'),dbl=t('doubles'),tr=t('triples'),hr=t('homeRuns');const avg=div(h,ab),obp=div(add(h,bb,hbp),add(ab,bb,hbp,sf)),iso=div(add(dbl,mul(tr,2),mul(hr,3)),ab);return {...r,PA,ab,h,bb,k:t('strikeOuts'),hr,xbh:add(dbl,tr,hr),rbi:t('rbi'),sb:t('stolenBases'),cs:t('caughtStealing'),avg,obp,iso,slg:add(avg,iso),ops:add(obp,avg,iso),bbp:div(bb,PA),kp:div(t('strikeOuts'),PA),bbk:div(bb,t('strikeOuts'))}});
 const bDetail=r=>r.PA+' PA · '+r.games+' G · '+(r.h??'—')+'/'+(r.ab??'—')+' H/AB · '+(r.bb??'—')+' BB · '+(r.k??'—')+' K';
 const bBoards=[['Lowest BA','avg',1,'rate'],['Lowest OBP','obp',1,'rate'],['Lowest ISO','iso',1,'rate'],['Lowest OPS','ops',1,'rate'],['Lowest BB%','bbp',1,'pct'],['Highest K%','kp',-1,'pct']].map(([label,k,dir,f])=>board(label,'Cumulative · 50+ PA',dir,f,hitters,r=>r[k],bDetail,r=>r.PA!==null&&r.PA>=50));
 bBoards.push(
 board('Lowest SLG','Cumulative · 50+ PA',1,'rate',hitters,r=>r.slg,bDetail,r=>r.PA!==null&&r.PA>=50),
 board('Lowest BB/K ratio','Cumulative · 50+ PA · 1+ K',1,'ratio',hitters,r=>r.bbk,bDetail,r=>r.PA!==null&&r.PA>=50&&r.k>0),
 ...[['Most PA without a home run','hr','HR'],['Most PA without an extra-base hit','xbh','XBH'],['Most PA without a walk','bb','BB'],['Most PA without an RBI','rbi','RBI']].map(([label,k,short])=>board(label,'Cumulative · 0 '+short,-1,'int',hitters,r=>r.PA,r=>r.PA+' PA · '+r.games+' G · 0 '+short,r=>r.PA>0&&r[k]===0)),
 board('Lowest stolen-base success rate','Cumulative · 5+ SB attempts',1,'pct',hitters,r=>div(r.sb,add(r.sb,r.cs)),r=>r.sb+' SB · '+r.cs+' CS · '+r.games+' G',r=>add(r.sb,r.cs)>=5)
 );
 const pitchers=aggregate(pitching).map(r=>{const t=k=>sum(r.rows,x=>n(x.pitching[k]));const outs=t('outs'),bf=t('battersFaced'),er=t('earnedRuns'),k=t('strikeOuts'),bb=t('baseOnBalls');const h=t('hits'),hr=t('homeRuns'),hbp=t('hitBatsmen'),oppAB=sum(r.rows,x=>n(x.pitching.opponentAtBats)??n(x.pitching.atBatsAgainst)??n(x.pitching.atBats));return {...r,outs,bf,er,k,bb,h,hr,hbp,oppAB,era:div(mul(er,27),outs),kp:div(k,bf),bbp:div(bb,bf),whip:div(mul(add(h,bb),3),outs),kbbp:div(sub(k,bb),bf),h9:div(mul(h,27),outs),hr9:div(mul(hr,27),outs),hbpp:div(hbp,bf),kbb:div(k,bb),oppAvg:div(h,oppAB)}});
 const pDetail=r=>fmtIP(r.outs)+' IP · '+r.games+' G · '+(r.bf??'—')+' BF · '+(r.k??'—')+' K · '+(r.bb??'—')+' BB';
 const pBoards=[['Highest ERA','era',-1,'era'],['Lowest pitcher K%','kp',1,'pct'],['Highest pitcher BB%','bbp',-1,'pct']].map(([label,k,dir,f])=>board(label,'Cumulative · 15+ IP'+(k==='era'?'':' · complete BF'),dir,f,pitchers,r=>r[k],pDetail,r=>r.outs!==null&&r.outs>=45));
 pBoards.push(...[['Highest WHIP','whip',-1,'ratio'],['Lowest K–BB%','kbbp',1,'pct'],['Highest H/9','h9',-1,'ratio'],['Highest HR/9','hr9',-1,'ratio'],['Highest HBP%','hbpp',-1,'pct'],['Lowest K/BB ratio','kbb',1,'ratio'],['Highest opponent batting average','oppAvg',-1,'rate']].map(([label,k,dir,f])=>board(label,'Cumulative · 15+ IP'+(k==='kbb'?' · 1+ BB':k==='oppAvg'?' · complete opponent AB':['kbbp','hbpp'].includes(k)?' · complete BF':''),dir,f,pitchers,r=>r[k],r=>pDetail(r)+' · '+(r.h??'—')+' H'+(k==='hr9'?' · '+(r.hr??'—')+' HR':k==='hbpp'?' · '+(r.hbp??'—')+' HBP':k==='oppAvg'?' · '+(r.oppAB??'—')+' opponent AB':''),r=>r.outs!==null&&r.outs>=45&&(k!=='kbb'||r.bb>0))));
 return organizeBoards([...single,...bBoards,...pBoards],[["Single-game batting",["Most at-bats without a hit","Most PA without reaching base (OBP)","Most hitter strikeouts"]],["Single-game pitching",["Most runs allowed","Most runs allowed without recording an out","Most hits allowed","Most baserunners allowed","Most walks allowed","Most hit batters","Most home runs allowed","Lowest pitching Game Score"]],["Single-game fielding & baserunning defense",["Most errors committed","Most stolen bases allowed"]],["Cumulative batting & baserunning rates",["Lowest BA","Lowest OBP","Lowest SLG","Lowest OPS","Lowest ISO","Lowest BB%","Highest K%","Lowest BB/K ratio","Lowest stolen-base success rate"]],["Cumulative batting droughts",["Most PA without a home run","Most PA without an extra-base hit","Most PA without a walk","Most PA without an RBI"]],["Cumulative pitching",["Highest ERA","Highest WHIP","Highest opponent batting average","Highest H/9","Highest HR/9","Highest HBP%","Lowest pitcher K%","Highest pitcher BB%","Lowest K–BB%","Lowest K/BB ratio"]]]);
}

/* Football: preserve unknown fields and calculate rates from witnessed totals. */
function football(raw,games,sport){
 const gameMap=new Map(games.map(g=>[String(g.id),g]));
 const field=(r,k)=>r?.stat_values?.[r.stat_labels?.indexOf(k)];
 const stat=(r,k)=>n(field(r,k));
 const split=(r,k,sep='/')=>{const v=String(field(r,k)??'').trim(),m=v.match(sep==='/'?/^(\d+)\s*\/\s*(\d+)$/:/^(\d+)\s*-\s*(\d+)$/);return m?[Number(m[1]),Number(m[2])]:[null,null]};
 const targetOK=new Map(),fumbleOK=new Map();
 for(const g of games)for(const team of [g.away_abbr,g.home_abbr]){
  const rr=raw.filter(r=>String(r.game_id)===String(g.id)&&r.team===team),key=g.id+'|'+team,rec=rr.filter(r=>r.category==='receiving');
  targetOK.set(key,rec.length>0&&rec.every(r=>stat(r,'TGTS')!==null&&stat(r,'REC')!==null&&stat(r,'TGTS')>=stat(r,'REC'))&&rec.some(r=>stat(r,'TGTS')>0));
  const fum=rr.filter(r=>r.category==='fumbles');fumbleOK.set(key,g.verification==='verified'&&fum.length>0&&fum.every(r=>stat(r,'FUM')!==null&&stat(r,'LOST')!==null));
 }
 const all=group(raw.filter(r=>r.athlete_id&&r.player&&!/^(team|kneel(?:down)?)$/i.test(r.player)&&gameMap.has(String(r.game_id))),r=>[r.game_id,r.team,r.athlete_id].join('|')).map(rs=>{
  const r=rs[0],g=gameMap.get(String(r.game_id)),key=g.id+'|'+r.team,cat=k=>rs.find(x=>x.category===k),p=cat('passing'),u=cat('rushing'),v=cat('receiving'),f=cat('fumbles'),k=cat('kicking'),t=cat('punting');
  const [cmp,att]=split(p,'C/ATT'),[sacks,sackYds]=split(p,'SACKS','-'),[fgm,fga]=split(k,'FG'),[xpm,xpa]=split(k,'XP');
  const ints=stat(p,'INT'),lost=f?stat(f,'LOST'):fumbleOK.get(key)?0:null,fum=f?stat(f,'FUM'):fumbleOK.get(key)?0:null;
  return {name:r.player,playerId:String(r.athlete_id),team:r.team,teamId:String(r.team_id??''),gameId:String(g.id),date:g.date,gameLabel:g.away+' @ '+g.home,
   hasPass:!!p,hasRush:!!u,hasRec:!!v,hasKick:!!k,hasPunt:!!t,cmp,att,passY:stat(p,'YDS'),passTD:stat(p,'TD'),ints,sacks,sackYds,
   car:stat(u,'CAR'),rushY:stat(u,'YDS'),rushTD:stat(u,'TD'),rec:stat(v,'REC'),recY:stat(v,'YDS'),recTD:stat(v,'TD'),tgt:targetOK.get(key)?stat(v,'TGTS'):null,
   fum,lost,to:add(p?ints:g.verification==='verified'?0:null,lost),fgm,fga,xpm,xpa,punts:stat(t,'NO'),puntY:stat(t,'YDS')};
 });
 const passing=all.filter(r=>r.hasPass),rushing=all.filter(r=>r.hasRush),receiving=all.filter(r=>r.hasRec),kicking=all.filter(r=>r.hasKick),punting=all.filter(r=>r.hasPunt);
 const totals=(rows,keys)=>aggregate(rows).map(r=>({...r,...Object.fromEntries(keys.map(k=>[k,sum(r.rows,x=>x[k])]))}));
 const passKeys=['cmp','att','passY','passTD','ints','sacks'],rushKeys=['car','rushY','rushTD'],recKeys=['rec','recY','recTD','tgt'];
 const ap=totals(passing,passKeys),ar=totals(rushing,rushKeys),av=totals(receiving,recKeys),ak=totals(kicking,['fgm','fga','xpm','xpa']),at=totals(punting,['punts','puntY']),ato=totals(all,['to']);
 const rating=r=>{const {cmp,att,passY,passTD,ints}=r;if([cmp,att,passY,passTD,ints].some(v=>v===null)||att<=0)return null;if(sport==='cfb')return (8.4*passY+330*passTD+100*cmp-200*ints)/att;const clip=v=>Math.min(2.375,Math.max(0,v));return (clip(5*(cmp/att-.3))+clip(.25*(passY/att-3))+clip(20*passTD/att)+clip(2.375-25*ints/att))*100/6};
 const d=v=>v??'—',gp=r=>r.games===undefined?'':r.games+' GP · ';
 const pl=r=>gp(r)+d(r.cmp)+'/'+d(r.att)+' C/ATT · '+d(r.passY)+' YDS · '+d(r.passTD)+' TD · '+d(r.ints)+' INT · '+d(r.sacks)+' SACKS';
 const rl=r=>gp(r)+d(r.car)+' CAR · '+d(r.rushY)+' YDS · '+d(r.rushTD)+' TD';
 const vl=r=>gp(r)+d(r.rec)+' REC · '+d(r.tgt)+' TGT · '+d(r.recY)+' YDS · '+d(r.recTD)+' TD';
 const kl=r=>gp(r)+d(r.fgm)+'/'+d(r.fga)+' FG · '+d(r.xpm)+'/'+d(r.xpa)+' XP';
 const tl=r=>gp(r)+d(r.punts)+' punts · '+d(r.puntY)+' YDS';
 const ol=r=>gp(r)+d(r.to)+' giveaways'+(r.games===undefined?' · '+d(r.ints)+' passing INT · '+d(r.lost)+' FL':'');
 const nameRating=sport==='cfb'?'Lowest NCAA passing efficiency':'Lowest passer rating';
 const b=(label,q,dir,format,rr,v,detail,f=()=>true)=>board(label,q,dir,format,rr,v,detail,f);
 const sg='Single game',cu='Cumulative';
 const sections=[
 {title:'Single-game passing',boards:[
 b('Most interceptions thrown',sg,-1,'int',passing,r=>r.ints,pl,r=>r.ints>0),
 b('Most incomplete passes',sg,-1,'int',passing,r=>sub(r.att,r.cmp),pl,r=>r.att>0&&sub(r.att,r.cmp)>0),
 b('Lowest completion percentage',sg+' · 15+ ATT',1,'pct',passing,r=>div(r.cmp,r.att),pl,r=>r.att>=15),
 b(nameRating,sg+' · 15+ ATT',1,'dec',passing,rating,pl,r=>r.att>=15),
 b('Lowest yards per attempt',sg+' · 15+ ATT',1,'dec',passing,r=>div(r.passY,r.att),pl,r=>r.att>=15),
 b('Most times sacked',sg,-1,'int',passing,r=>r.sacks,pl,r=>r.sacks>0),
 b('Most attempts without a passing TD',sg+' · 0 passing TD',-1,'int',passing,r=>r.att,pl,r=>r.att>0&&r.passTD===0)]},
 {title:'Single-game rushing',boards:[
 b('Fewest rushing yards',sg+' · 5+ CAR',1,'int',rushing,r=>r.rushY,rl,r=>r.car>=5),
 b('Lowest yards per carry',sg+' · 10+ CAR',1,'dec',rushing,r=>div(r.rushY,r.car),rl,r=>r.car>=10),
 b('Most carries without a touchdown',sg+' · 0 rushing TD',-1,'int',rushing,r=>r.car,rl,r=>r.car>0&&r.rushTD===0)]},
 {title:'Single-game receiving',boards:[
 b('Lowest catch percentage',sg+' · 5+ verified TGT',1,'pct',receiving,r=>div(r.rec,r.tgt),vl,r=>r.tgt>=5),
 b('Most targets without a reception',sg+' · 0 REC',-1,'int',receiving,r=>r.tgt,vl,r=>r.tgt>0&&r.rec===0),
 b('Fewest receiving yards',sg+' · 3+ REC',1,'int',receiving,r=>r.recY,vl,r=>r.rec>=3),
 b('Lowest yards per reception',sg+' · 3+ REC',1,'dec',receiving,r=>div(r.recY,r.rec),vl,r=>r.rec>=3)]},
 {title:'Single-game turnovers',boards:[
 b('Most fumbles',sg,-1,'int',all,r=>r.fum,r=>d(r.fum)+' FUM · '+d(r.lost)+' FL',r=>r.fum>0),
 b('Most fumbles lost',sg,-1,'int',all,r=>r.lost,r=>d(r.fum)+' FUM · '+d(r.lost)+' FL',r=>r.lost>0),
 b('Most total turnovers',sg+' · passing INT + fumbles lost',-1,'int',all,r=>r.to,ol,r=>r.to>0)]},
 {title:'Single-game special teams',boards:[
 b('Most missed field goals',sg,-1,'int',kicking,r=>sub(r.fga,r.fgm),kl,r=>sub(r.fga,r.fgm)>0),
 b('Most missed extra points',sg,-1,'int',kicking,r=>sub(r.xpa,r.xpm),kl,r=>sub(r.xpa,r.xpm)>0),
 b('Lowest punting average',sg+' · 3+ punts',1,'dec',punting,r=>div(r.puntY,r.punts),tl,r=>r.punts>=3)]},
 {title:'Cumulative passing',boards:[
 b('Lowest completion percentage',cu+' · 30+ ATT',1,'pct',ap,r=>div(r.cmp,r.att),pl,r=>r.att>=30),
 b(nameRating,cu+' · 30+ ATT',1,'dec',ap,rating,pl,r=>r.att>=30),
 b('Lowest yards per attempt',cu+' · 30+ ATT',1,'dec',ap,r=>div(r.passY,r.att),pl,r=>r.att>=30),
 b('Highest interception percentage',cu+' · 30+ ATT',-1,'pct',ap,r=>div(r.ints,r.att),pl,r=>r.att>=30),
 b('Lowest touchdown percentage',cu+' · 30+ ATT',1,'pct',ap,r=>div(r.passTD,r.att),pl,r=>r.att>=30),
 b('Highest sack percentage',cu+' · 30+ ATT',-1,'pct',ap,r=>div(r.sacks,add(r.att,r.sacks)),pl,r=>r.att>=30)]},
 {title:'Cumulative rushing',boards:[
 b('Lowest yards per carry',cu+' · 20+ CAR',1,'dec',ar,r=>div(r.rushY,r.car),rl,r=>r.car>=20),
 b('Most carries without a TD',cu+' · 0 rushing TD',-1,'int',ar,r=>r.car,rl,r=>r.car>0&&r.rushTD===0)]},
 {title:'Cumulative receiving',boards:[
 b('Lowest catch percentage',cu+' · 15+ verified TGT',1,'pct',av,r=>div(r.rec,r.tgt),vl,r=>r.tgt>=15),
 b('Lowest yards per reception',cu+' · 10+ REC',1,'dec',av,r=>div(r.recY,r.rec),vl,r=>r.rec>=10),
 b('Lowest yards per target',cu+' · 15+ verified TGT',1,'dec',av,r=>div(r.recY,r.tgt),vl,r=>r.tgt>=15),
 b('Most receptions without a TD',cu+' · 0 receiving TD',-1,'int',av,r=>r.rec,vl,r=>r.rec>0&&r.recTD===0)]},
 {title:'Cumulative turnovers',boards:[b('Most turnovers per game',cu+' · 3+ recorded GP',-1,'dec',ato,r=>div(r.to,r.games),ol,r=>r.games>=3&&r.to>0)]},
 {title:'Cumulative special teams',boards:[
 b('Lowest field goal percentage',cu+' · 5+ FGA',1,'pct',ak,r=>div(r.fgm,r.fga),kl,r=>r.fga>=5),
 b('Lowest extra point percentage',cu+' · 5+ XPA',1,'pct',ak,r=>div(r.xpm,r.xpa),kl,r=>r.xpa>=5),
 b('Lowest punting average',cu+' · 10+ punts',1,'dec',at,r=>div(r.puntY,r.punts),tl,r=>r.punts>=10)]}
 ];
 const teams=games.flatMap(g=>['away','home'].map(side=>{
  const opp=side==='away'?'home':'away',abbr=g[side+'_abbr'],rr=all.filter(r=>r.gameId===String(g.id)&&r.team===abbr),p=rr.filter(r=>r.hasPass),u=rr.filter(r=>r.hasRush),v=rr.filter(r=>r.hasRec),key=g.id+'|'+abbr;
  const gross=sum(p,r=>r.passY),receivingY=sum(v,r=>r.recY),cmp=sum(p,r=>r.cmp),rec=sum(v,r=>r.rec),verified=g.verification==='verified',reconciled=verified&&gross!==null&&gross===receivingY&&cmp!==null&&cmp===rec;
  const official=g.team_stats?.[side]||g.teamStats?.[side]||{},passY=n(official.passingYards)??(reconciled?(sport==='nfl'?sub(gross,sum(p,r=>r.sackYds)):gross):null),rushY=n(official.rushingYards)??(reconciled?sum(u,r=>r.rushY):null),totalY=n(official.totalYards)??add(passY,rushY);
  const plays=n(official.totalPlays)??(reconciled?add(sum(p,r=>r.att),sum(u,r=>r.car),sport==='nfl'?sum(p,r=>r.sacks):0):null);
  const giveaways=n(official.turnovers)??(fumbleOK.get(key)&&reconciled?add(sum(p,r=>r.ints),sum(rr,r=>r.lost)):null);
  return {isTeam:true,name:g[side],playerId:'team:'+abbr,team:abbr,teamId:rr.find(r=>r.teamId)?.teamId??'',gameId:String(g.id),date:g.date,gameLabel:g.away+' @ '+g.home,opponent:g[opp],points:n(g[side+'_score']),oppPoints:n(g[opp+'_score']),passY,rushY,totalY,plays,giveaways,penaltyY:n(official.penaltyYards),thirdMade:n(official.thirdDownMade),thirdAtt:n(official.thirdDownAttempts)};
 }));
 for(const r of teams){r.oppY=teams.find(x=>x.gameId===r.gameId&&x.team!==r.team)?.totalY??null}
 const teamLine=r=>d(r.points)+'–'+d(r.oppPoints)+' vs '+r.opponent;
 const ydLine=r=>teamLine(r)+' · '+d(r.rushY)+' rush · '+d(r.passY)+' pass';
 sections.push({title:'Single-game team performances',boards:[
 b('Fewest points scored',sg,1,'int',teams,r=>r.points,teamLine),
 b('Largest defeat',sg,-1,'int',teams,r=>sub(r.oppPoints,r.points),teamLine,r=>sub(r.oppPoints,r.points)>0),
 b('Fewest total yards',sg+' · verified/reconciled box score',1,'int',teams,r=>r.totalY,ydLine),
 b('Fewest rushing yards',sg+' · verified/reconciled box score',1,'int',teams,r=>r.rushY,ydLine),
 b('Fewest passing yards',sg+' · verified/reconciled box score',1,'int',teams,r=>r.passY,ydLine),
 b('Lowest yards per play',sg+' · verified/reconciled box score',1,'dec',teams,r=>div(r.totalY,r.plays),r=>ydLine(r)+' · '+d(r.plays)+' plays'),
 b('Most turnovers',sg+' · verified giveaways',-1,'int',teams,r=>r.giveaways,teamLine,r=>r.giveaways>0),
 b('Most penalty yards',sg+' · verified team penalties',-1,'int',teams,r=>r.penaltyY,teamLine,r=>r.penaltyY>0),
 b('Most points allowed',sg,-1,'int',teams,r=>r.oppPoints,teamLine),
 b('Most yards allowed',sg+' · verified/reconciled opponent box score',-1,'int',teams,r=>r.oppY,teamLine),
 b('Lowest third-down conversion percentage',sg+' · 5+ verified attempts',1,'pct',teams,r=>div(r.thirdMade,r.thirdAtt),r=>teamLine(r)+' · '+d(r.thirdMade)+'/'+d(r.thirdAtt)+' third downs',r=>r.thirdAtt>=5)]});
 return {groups:sections,rows:all};
}
return {basketball,baseball,football,impact,minutes,pa,activeBatting,fmt,fmtIP};
});
