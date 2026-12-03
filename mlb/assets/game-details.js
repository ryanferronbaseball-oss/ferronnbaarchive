(()=>{
"use strict";
const A=window.MLBArchive;
let cache;
function load(){return cache??=(fetch("./data/game_details_phase3.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()}).catch(()=>null))}
const esc=A.esc;
function graph(points,g){
 if(!Array.isArray(points)||points.length<2)return "";
 const x0=points[0][0],x1=points.at(-1)[0],x=n=>44+580*(n-x0)/Math.max(1,x1-x0),y=v=>16+160*(1-v/100);
 const path=points.map(([i,v],j)=>(j?"L":"M")+x(i).toFixed(1)+" "+y(v).toFixed(1)).join(" ");
 return '<section class="panel"><h2>Win probability</h2><p class="mlb-note">'+esc(g.home)+' home win probability · official MLB play-by-play model</p><svg role="img" aria-label="Home team win probability by plate appearance" viewBox="0 0 650 205" style="width:100%;max-height:280px">'+[0,25,50,75,100].map(v=>'<line x1="44" x2="624" y1="'+y(v)+'" y2="'+y(v)+'" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="'+(v===50?'4 3':'0')+'"/><text x="37" y="'+(y(v)+4)+'" text-anchor="end" font-size="11" fill="currentColor">'+v+'%</text>').join("")+'<path d="'+path+'" fill="none" stroke="#84364f" stroke-width="2.5" stroke-linejoin="round"/><text x="44" y="198" font-size="11" fill="currentColor">First recorded play</text><text x="624" y="198" text-anchor="end" font-size="11" fill="currentColor">Final recorded play</text></svg><details><summary>Play-by-play values</summary>'+A.table(["Plate appearance","Home win probability"],points.map(([i,v])=>'<tr><td>'+(i+1)+'</td><td>'+v.toFixed(1)+'%</td></tr>'))+'</details></section>';
}
function mixes(data,rows,g){
 const entries=rows.filter(r=>r.pitching?.gamesPitched>0).sort((a,b)=>(a.side===b.side?0:a.side==="away"?-1:1)||(a.pitching_appearance_index??999)-(b.pitching_appearance_index??999));
 if(!entries.some(r=>data?.[String(r.player_id)]))return "";
 return '<section class="panel"><h2>Pitch mix & usage</h2><p class="mlb-note">Usage is classified pitches divided by all official pitches thrown. Unclassified pitches are shown separately. Velocity averages use only measured pitches.</p>'+["away","home"].map(side=>'<h3>'+esc(g[side])+'</h3>'+entries.filter(r=>r.side===side).map(r=>{
 const p=data?.[String(r.player_id)];const header='<h4><a href="'+A.playerUrl(r)+'">'+esc(r.name)+'</a></h4>';
 if(!p)return '<div>'+header+'<p class="mlb-note">Verified pitch-type coverage unavailable.</p></div>';
 const pct=n=>(100*n/p.official_pitches).toFixed(1)+'%';
 const lines=p.types.map(t=>'<tr><td>'+esc(t.name)+'</td><td>'+t.count+'</td><td>'+pct(t.count)+'</td><td>'+esc(t.avg_mph==null?"—":t.avg_mph.toFixed(1))+'</td><td>'+t.velocity_count+'</td></tr>');
 if(p.classified_pitches<p.official_pitches){const n=p.official_pitches-p.classified_pitches;lines.push('<tr><td>Unclassified</td><td>'+n+'</td><td>'+pct(n)+'</td><td>—</td><td>—</td></tr>')}
 return '<details><summary><strong>'+esc(r.name)+'</strong> · '+p.classified_pitches+'/'+p.official_pitches+' classified</summary>'+A.table(["Pitch","Count","Usage","Avg mph","Measured"],lines)+'</details>';
 }).join("")).join("")+'</section>';
}
async function render(g,rows,targets){
 const {meta,advanced,scoring}=targets;
 const d=await load();
 if(!meta?.isConnected||!advanced?.isConnected||!scoring?.isConnected)return;
 const record=d?.games?.[String(g.game_pk)];
 if(!record?.verified){meta.innerHTML='<p class="mlb-note">Official attendance and duration not available in the verified game-detail snapshot.</p>';advanced.innerHTML='<p class="mlb-note">Verified win probability and pitch classification data unavailable.</p>';return}
 const minutes=record.duration_minutes;
 meta.innerHTML=A.tiles([["Attendance",record.attendance?.toLocaleString("en-US")??"—"],["Game duration",minutes==null?"—":Math.floor(minutes/60)+"h "+minutes%60+"m"]]);
 if(Array.isArray(record.scoring_timeline)&&record.scoring_timeline.length){
 scoring.innerHTML='<div class="scoring-list">'+record.scoring_timeline.map(p=>'<div class="play" data-at-bat="'+esc(p.at_bat_index)+'"><div class="play-time">'+esc(p.half==="top"?"Top":"Bot")+' '+esc(p.inning)+'</div><div><div class="play-label">'+esc(p.event||"Scoring play")+'</div><div class="play-description">'+esc(p.description)+'</div></div></div>').join("")+'</div>';
 }
 for(const element of scoring.querySelectorAll("[data-at-bat]")){
 const score=record.scoring_scores?.[element.dataset.atBat];
 if(!score)continue;
 const node=document.createElement("strong");node.className="mlb-running-score";node.textContent=g.away+" "+score[0]+" – "+score[1]+" "+g.home;element.appendChild(node);
 }
 advanced.innerHTML=(graph(record.win_probability,g)||'<p class="mlb-note">Official win probability unavailable.</p>')+(mixes(record.pitch_mix,rows,g)||'<p class="mlb-note">Verified pitch classification unavailable for this game.</p>');
}
window.MLBGameDetails={render};
})();