(()=>{
"use strict";
const A=window.MLBArchive,{esc,date,table,playerUrl,gameUrl}=A;
const metrics={batting:[["hits","Hits"],["homeRuns","Home runs"],["rbi","RBI"],["totalBasesComputed","Total bases"],["stolenBases","Stolen bases"],["average","AVG"],["ops","OPS"]],pitching:[["strikeOuts","Strikeouts"],["outs","Innings pitched"],["wins","Wins"],["saves","Saves"],["era","ERA"],["whip","WHIP"],["bestGameScore","Best starter Game Score"]],fielding:[["games","Defensive games"],["putOuts","Putouts"],["assists","Assists"],["errors","Errors"],["chances","Total chances"],["fieldingPct","Fielding %"],["catcherCaughtStealing","Catcher caught stealing"],["catcherStolenBases","Catcher steals allowed"],["catcherCsPct","Catcher CS%"],["passedBall","Catcher passed balls"],["catcherPickoffs","Catcher pickoffs"]]};
const rates=new Set(["average","ops","era","whip","fieldingPct","catcherCsPct"]);
const ascending=new Set(["era","whip"]);
function grouped(rows,type,scope){
 const groups=new Map();
 for(const r of rows){
 if(type==="fielding"?!A.fieldingActive(r):type==="pitching"?r.pitching?.gamesPitched!==1:!r.batting||!["plateAppearances","atBats","runs","stolenBases","caughtStealing"].some(k=>A.num(r.batting[k])>0))continue;
 const group=scope==="season"?r.date.slice(0,4):String(r.team_id);
 const key=group+"|"+r.player_id;
 let x=groups.get(key);if(!x){x={group,r,rows:[]};groups.set(key,x)}x.rows.push(r);
 }
 return [...groups.values()].map(x=>({...x,stats:A.addStats(x.rows,type)}));
}
function rankGroups(groups,type,key){
 return groups.filter(x=>Number.isFinite(x.stats[key])&&(rates.has(key)?(type==="fielding"?(key==="catcherCsPct"?x.stats.catcherAttempts>=5:x.stats.chances>=25):type==="batting"?x.stats.plateAppearances>=25:x.stats.outs>=27):key==="bestGameScore"||x.stats[key]>0)).sort((a,b)=>(ascending.has(key)?a.stats[key]-b.stats[key]:b.stats[key]-a.stats[key])||a.r.name.localeCompare(b.r.name)||a.group.localeCompare(b.group));
}
function tieRank(list,get){return list.map((x,i)=>i&&get(x)===get(list[i-1])?null:i+1).map((n,i,arr)=>{if(n!=null)return n;while(i>0&&arr[i]==null)i--;return arr[i]})}
function feats(rows,games,details){
 const result=[],byGame=new Map(games.map(g=>[g.game_pk,g])), clubs=new Map();
 for(const r of rows){const key=r.game_pk+"|"+r.side;if(!clubs.has(key))clubs.set(key,[]);clubs.get(key).push(r)}
 const push=(g,r,label,value)=>result.push({g,r,label,value});
 for(const r of rows){const g=byGame.get(r.game_pk);if(!g)continue;const b=r.batting,p=r.pitching;
 if(b&&["hits","doubles","triples","homeRuns"].every(k=>Number.isInteger(b[k]))&&b.hits-b.doubles-b.triples-b.homeRuns>=1&&b.doubles>=1&&b.triples>=1&&b.homeRuns>=1)push(g,r,"Hit for the cycle","1B, 2B, 3B, HR");
 if(b?.homeRuns>=2&&b.rbi>=4)push(g,r,"Multi-HR, 4+ RBI",b.homeRuns+" HR · "+b.rbi+" RBI");
 if(p?.gamesPitched===1&&p.gamesStarted===1){const pitchers=clubs.get(r.game_pk+"|"+r.side).filter(x=>x.pitching?.gamesPitched===1);
 // Sole starter completing the team's defensive innings, including shortened losses.
 const defenseOuts=clubs.get(r.game_pk+"|"+r.side).reduce((n,x)=>n+(x.fielding?.putOuts||0),0);
 if(pitchers.length===1&&Number.isInteger(p.outs)&&p.outs===defenseOuts&&p.outs>=15){
 push(g,r,"Complete game",p.inningsPitched+" IP");
 if(p.runs===0&&g[r.side==="away"?"home_score":"away_score"]===0)push(g,r,"Complete-game shutout",p.inningsPitched+" IP · 0 R");
 if(p.hits===0&&p.outs>=27)push(g,r,"Complete-game no-hitter",p.inningsPitched+" IP · 0 H");
 }
 }
 }
 for(const g of games){const last=g.innings?.at(-1);if(!last)continue;
 for(const side of ["away","home"]){const club=clubs.get(g.game_pk+"|"+side)||[];const pitches=club.filter(r=>r.pitching?.gamesPitched===1);const opponent=side==="away"?"home":"away";
 if(g[opponent+"_score"]===0&&g[side+"_score"]>0)push(g,null,"Team shutout",g[side]+" · "+g[side+"_score"]+"–0");
 if(pitches.length>1&&pitches.every(r=>r.pitching.hits===0&&Number.isInteger(r.pitching.outs))&&pitches.reduce((n,r)=>n+r.pitching.outs,0)>=27)push(g,null,"Combined no-hitter",g[side]);
 }
 const d=details?.games?.[String(g.game_pk)],snaps=d?.scoring_scores||{},lastIndex=Object.keys(snaps).map(Number).sort((a,b)=>b-a)[0];
 const lastWP=d?.win_probability?.at(-1)?.[0];
 if(last.inning>=9&&last.home>0&&g.home_score>g.away_score&&g.home_score-last.home<=g.away_score&&lastIndex!=null&&lastIndex===lastWP)push(g,null,"Walk-off win",g.home+" · "+g.home_score+"–"+g.away_score);
 }
 return result.sort((a,b)=>b.g.date.localeCompare(a.g.date)||a.label.localeCompare(b.label)||String(a.r?.name||"").localeCompare(String(b.r?.name||"")));
}
function render(rows,games,targets){
 const portraitLink=typeof targets.playerLink==="function"?targets.playerLink:r=>'<a href="'+playerUrl(r)+'">'+esc(r.name)+'</a>';
 const {groups,rare}=targets;let scope="season",type="batting";
 groups.innerHTML='<h2>Season & franchise records</h2><p class="mlb-note">Only personally witnessed games. Season means calendar-year MLB season; franchise uses stable MLB team ID across name changes. Rate minimums: 25 PA, 9 IP, 25 fielding chances or 5 catcher steal attempts per group.</p><div class="mlb-filters"><label>Grouping<select data-scope><option value="season">Season</option><option value="franchise">Franchise</option></select></label><label>Group<select data-group></select></label><label>Role<select data-type><option value="batting">Batting</option><option value="pitching">Pitching</option><option value="fielding">Fielding</option></select></label><label>Statistic<select data-stat></select></label></div><div data-results></div>';
 const q=s=>groups.querySelector(s),selScope=q("[data-scope]"),selGroup=q("[data-group]"),selType=q("[data-type]"),selStat=q("[data-stat]");
 const clubs=new Map(rows.map(r=>[String(r.team_id),r.team]));
 function options(){const list=scope==="season"?[...new Set(games.map(g=>g.date.slice(0,4)))].sort().reverse().map(y=>[y,y]):[...clubs].sort((a,b)=>a[1].localeCompare(b[1]));selGroup.innerHTML='<option value="">All '+(scope==="season"?"seasons":"franchises")+'</option>'+list.map(([k,l])=>'<option value="'+esc(k)+'">'+esc(l)+'</option>').join("");}
 function stats(){selStat.innerHTML=metrics[type].map(([k,l])=>'<option value="'+k+'">'+l+'</option>').join("");}
 function draw(){const k=selStat.value,all=rankGroups(grouped(rows,type,scope).filter(x=>!selGroup.value||x.group===selGroup.value),type,k),value=x=>x.stats[k],ranks=tieRank(all,value),cut=all.slice(0,10),n=all.filter(x=>cut.length&&value(x)===value(cut.at(-1))).length;let selected=all.slice(0,10);if(all.length>10&&n<=10)selected=all.filter((x,i)=>i<10||value(x)===value(cut.at(-1)));q("[data-results]").innerHTML=table(["Rank","Player",scope==="season"?"Season":"Franchise","Games",type==="fielding"?(k==="catcherCsPct"?"Attempts":"TC"):type==="batting"?"PA":"IP",selStat.selectedOptions[0].textContent],selected.map((x,i)=>'<tr><td>'+ranks[i]+'</td><td>'+portraitLink(x.r)+'</td><td>'+esc(scope==="season"?x.group:clubs.get(x.group))+'</td><td>'+x.stats.games+'</td><td>'+esc(type==="fielding"?(k==="catcherCsPct"?x.stats.catcherAttempts:x.stats.chances):type==="batting"?x.stats.plateAppearances:x.stats.inningsPitched)+'</td><td><strong>'+esc(k==="outs"?x.stats.inningsPitched:A.disp(value(x),k))+'</strong></td></tr>'))+(all.length>selected.length&&value(all[selected.length])===value(selected.at(-1))?'<p class="mlb-note">'+n+' tied at the cutoff; first 10 shown.</p>':"");}
 selScope.addEventListener("change",()=>{scope=selScope.value;options();draw()});selType.addEventListener("change",()=>{type=selType.value;stats();draw()});selGroup.addEventListener("change",draw);selStat.addEventListener("change",draw);options();stats();draw();
 function drawFeats(d){const all=feats(rows,games,d);rare.innerHTML='<h2>Rare achievements</h2><p class="mlb-note">Complete games require a sole starter accounting for all defensive outs. Walk-offs require the winning final half-inning and matching final official scoring and probability play. No inferred pitch or batting events.</p>'+A.tiles([["Complete games",all.filter(x=>x.label==="Complete game").length],["Complete-game shutouts",all.filter(x=>x.label==="Complete-game shutout").length],["Walk-offs",d?all.filter(x=>x.label==="Walk-off win").length:"—"],["Cycles",all.filter(x=>x.label==="Hit for the cycle").length],["No-hitters",all.filter(x=>x.label==="Complete-game no-hitter"||x.label==="Combined no-hitter").length]])+table(["Date","Achievement","Player / team","Detail","Game"],all.map(x=>'<tr><td>'+date(x.g.date)+'</td><td>'+esc(x.label)+'</td><td>'+(x.r?portraitLink(x.r):esc(x.g.away+" @ "+x.g.home))+'</td><td>'+esc(x.value)+'</td><td><a href="'+gameUrl(x.g)+'">Game ↗</a></td></tr>'));}
 drawFeats(null);fetch("./data/game_details_phase3.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()}).then(drawFeats).catch(()=>{rare.insertAdjacentHTML("beforeend",'<p class="mlb-note">Walk-off source unavailable; walk-off counts not verified.</p>')});
}
window.MLBRecordsExpanded={render,grouped,rankGroups,feats,tieRank,metrics};
})();