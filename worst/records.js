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
const fmt=(v,type)=>type==='pct'?(v*100).toFixed(1)+'%':type==='rate'?v.toFixed(3).replace(/^0(?=\.)/,''):type==='dec'?v.toFixed(1):type==='era'?v.toFixed(2):String(v);
const group=(rows,key)=>{const map=new Map();for(const r of rows){const k=key(r);if(!map.has(k))map.set(k,[]);map.get(k).push(r)}return [...map.values()]};
const uniq=a=>[...new Set(a.filter(Boolean))];
// Unknown secondary statistics sort after known values in either direction.
const compareStat=(a,b,dir)=>a===b?0:a===null?1:b===null?-1:dir*(a-b);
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
 const games=[
 board('Most missed field goals','Single game · Ties: fewer FGM, more MIN',-1,'int',one,r=>sub(n(r.p.fga),n(r.p.fgm)),line,r=>n(r.p.fga)>0,[[r=>n(r.p.fgm),1],[r=>r.min,-1]]),
 board('Most misses without a make','Single game · 0 FGM · Ties: more MIN',-1,'int',one,r=>n(r.p.fga),line,r=>n(r.p.fgm)===0&&n(r.p.fga)>0,[[r=>r.min,-1]]),
 board('Most turnovers','Single game · Ties: fewer MIN, fewer PTS',-1,'int',one,r=>n(r.p.tov),r=>line(r)+' · '+(n(r.p.ast)??'—')+' AST',r=>n(r.p.tov)>0,[[r=>r.min,1],[r=>n(r.p.pts),1]]),
 board('Lowest Impact Score','Single game · Hollinger Game Score',1,'dec',one,r=>impact(r.p),r=>line(r)+' · '+(n(r.p.tov)??'—')+' TO')
 ];
 const averages=[['Lowest PPG','pts'],['Lowest RPG','reb'],['Lowest APG','ast'],['Lowest SPG','stl'],['Lowest BPG','blk']].map(([label,k])=>board(label,'Cumulative · 100+ MIN',1,'dec',agg,r=>div(r.tot(k),r.games),r=>r.games+' GP · '+Math.round(r.min)+' MIN · '+r.tot(k)+' total',r=>r.min!==null&&r.min>=100));
 averages.push(board('Highest TPG','Cumulative · 100+ MIN',-1,'dec',agg,r=>div(r.tot('tov'),r.games),r=>r.games+' GP · '+Math.round(r.min)+' MIN · '+(r.tot('tov')??'—')+' total TO',r=>r.min!==null&&r.min>=100));
 const shooting=[['Lowest FG%','fgm','fga',20],['Lowest 3P%','fg3m','fg3a',15],['Lowest FT%','ftm','fta',20]].map(([label,m,a,min])=>board(label,'Cumulative · '+min+'+ attempts in this category',1,'pct',agg,r=>div(r.tot(m),r.tot(a)),r=>pair(r.tot(m),r.tot(a))+' · '+r.games+' GP',r=>r.tot(a)!==null&&r.tot(a)>=min));
 const shots=r=>add(r.tot('fga'),r.tot('fta'));
 shooting.push(board('Lowest TS%','Cumulative · 40+ FGA + FTA combined',1,'pct',agg,r=>div(r.tot('pts'),mul(2,add(r.tot('fga'),mul(.44,r.tot('fta'))))),r=>r.tot('pts')+' PTS · '+r.tot('fga')+' FGA · '+r.tot('fta')+' FTA · '+r.games+' GP',r=>shots(r)!==null&&shots(r)>=40));
 return [{title:'Single-game records',boards:games},{title:'Cumulative production',boards:averages},{title:'Cumulative shooting',boards:shooting}];
}
function pa(b){const official=n(b.plateAppearances);if(official!==null)return official;const parts=['atBats','baseOnBalls','hitByPitch','sacFlies','sacBunts'].map(k=>n(b[k]));return add(...parts,n(b.catcherInterference)??0)}
function activeBatting(b){return !!b&&Object.keys(b).length>0&&(pa(b)>0||['atBats','baseOnBalls','hitByPitch','sacFlies','sacBunts','catcherInterference','strikeOuts'].some(k=>n(b[k])>0))}
function baseball(rows){
 const batting=rows.filter(r=>activeBatting(r.batting));
 const pitching=rows.filter(r=>r.pitching&&Object.keys(r.pitching).length&&n(r.pitching.outs)!==null);
 const singleBat=batting.map(r=>({...base(r),b:r.batting}));
 const singlePitch=pitching.map(r=>({...base(r),p:r.pitching}));
 const pl=r=>fmtIP(n(r.p.outs))+' IP · '+(n(r.p.hits)??'—')+' H · '+(n(r.p.baseOnBalls)??'—')+' BB · '+(n(r.p.hitBatsmen)??'—')+' HBP · '+(n(r.p.runs)??'—')+' R';
 const bl=r=>(n(r.b.atBats)??'—')+' AB · '+(n(r.b.hits)??'—')+' H · '+(pa(r.b)??'—')+' PA';
 const single=[
 board('Most runs allowed','Single game · all runs, not just earned',-1,'int',singlePitch,r=>n(r.p.runs),pl),
 board('Most walks allowed','Single game',-1,'int',singlePitch,r=>n(r.p.baseOnBalls),pl),
 board('Most baserunners allowed','Single game · H + BB + HBP',-1,'int',singlePitch,r=>add(n(r.p.hits),n(r.p.baseOnBalls),n(r.p.hitBatsmen)),pl),
 board('Most hitter strikeouts','Single game',-1,'int',singleBat,r=>n(r.b.strikeOuts),bl)];
 const hitters=aggregate(batting).map(r=>{const t=k=>sum(r.rows,x=>n(x.batting[k]));const PA=sum(r.rows,x=>pa(x.batting)),ab=t('atBats'),h=t('hits'),bb=t('baseOnBalls'),hbp=t('hitByPitch'),sf=t('sacFlies'),dbl=t('doubles'),tr=t('triples'),hr=t('homeRuns');const avg=div(h,ab),obp=div(add(h,bb,hbp),add(ab,bb,hbp,sf)),iso=div(add(dbl,mul(tr,2),mul(hr,3)),ab);return {...r,PA,ab,h,bb,k:t('strikeOuts'),avg,obp,iso,ops:add(obp,avg,iso),bbp:div(bb,PA),kp:div(t('strikeOuts'),PA)}});
 const bDetail=r=>r.PA+' PA · '+r.games+' G · '+(r.h??'—')+'/'+(r.ab??'—')+' H/AB · '+(r.bb??'—')+' BB · '+(r.k??'—')+' K';
 const bBoards=[['Lowest BA','avg',1,'rate'],['Lowest OBP','obp',1,'rate'],['Lowest ISO','iso',1,'rate'],['Lowest OPS','ops',1,'rate'],['Lowest BB%','bbp',1,'pct'],['Highest K%','kp',-1,'pct']].map(([label,k,dir,f])=>board(label,'Cumulative · 50+ PA',dir,f,hitters,r=>r[k],bDetail,r=>r.PA!==null&&r.PA>=50));
 const pitchers=aggregate(pitching).map(r=>{const t=k=>sum(r.rows,x=>n(x.pitching[k]));const outs=t('outs'),bf=t('battersFaced'),er=t('earnedRuns'),k=t('strikeOuts'),bb=t('baseOnBalls');return {...r,outs,bf,er,k,bb,era:div(mul(er,27),outs),kp:div(k,bf),bbp:div(bb,bf)}});
 const pDetail=r=>fmtIP(r.outs)+' IP · '+r.games+' G · '+(r.bf??'—')+' BF · '+(r.k??'—')+' K · '+(r.bb??'—')+' BB';
 const pBoards=[['Highest ERA','era',-1,'era'],['Lowest pitcher K%','kp',1,'pct'],['Highest pitcher BB%','bbp',-1,'pct']].map(([label,k,dir,f])=>board(label,'Cumulative · 15+ IP'+(k==='era'?'':' · complete BF'),dir,f,pitchers,r=>r[k],pDetail,r=>r.outs!==null&&r.outs>=45));
 return [{title:'Single-game records',boards:single},{title:'Cumulative batting',boards:bBoards},{title:'Cumulative pitching',boards:pBoards}];
}
return {basketball,baseball,impact,minutes,pa,activeBatting,fmt,fmtIP};
});
