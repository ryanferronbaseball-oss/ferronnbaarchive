/* Shared attended-match soccer profile statistics. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.CASoccerProfile=api;})(typeof globalThis==="object"?globalThis:this,function(){
"use strict";
const n=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0?x:null;
const slug=s=>String(s??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=x=>x==null?"—":typeof x==="number"?x.toLocaleString("en-US",{maximumFractionDigits:1}):String(x);
const pct=x=>x===null?"—":(100*x).toFixed(1)+"%";
const per=x=>x===null?"—":x.toFixed(2);
const fields=[
["shoot","Shots","shots","SH"],["shoot","Shots on target","shots_on_target","SOT"],["shoot","Shots off target (explicit)","shots_off_target","OFF T"],
["pass","Pass attempts (verified)","passes_attempted","PA"],["pass","Passes completed (verified)","passes_completed","PC"],["pass","Pass count (provider-reported)","source_passes_reported","PASS*"],["pass","Key passes","key_passes","KP"],["pass","Cross attempts","crosses_attempted","CR A"],["pass","Crosses completed","crosses_completed","CR C"],["pass","Line breaks attempted","line_breaks_attempted","LB A"],["pass","Line breaks completed","line_breaks_completed","LB C"],["pass","Ball progressions","ball_progressions","PROG"],["pass","Take-ons (reported)","take_ons","TAKE"],["pass","Successful dribbles","successful_dribbles","DRIB"],
["def","Tackle attempts (verified)","tackles_attempted","TK A"],["def","Tackles won (verified)","tackles_won","TK W"],["def","Tackles (provider-reported)","tackles_reported","TK*"],["def","Interceptions","interceptions","INT"],["def","Clearances","clearances","CLR"],["def","Blocks","blocks","BLK"],["def","Duels attempted","duels_attempted","DU A"],["def","Duels won","duels_won","DU W"],["disc","Fouls committed","fouls_committed","FC"],["disc","Offsides","offsides","OFF"]];
function collect(log,matches,name){
 const by=new Map(matches.map(m=>[m.id,m])),id=slug(name);
 return log.map(l=>{
 const m=by.get(l.id)||{},side=l.team===m.home_abbr?"home":l.team===m.away_abbr?"away":null,opp=side==="home"?"away":"home";
 const e=(m.player_stats||[]).find(r=>slug(r.name)===id&&(r.team===l.team||r.team===m[side]))||{};
 const k=(m.goalkeepers||[]).find(r=>slug(r.name)===id);
 const names=new Set([...(m[side+"_starters"]||[]),...(m[side+"_subs_used"]||[])].map(slug));
 const teamKeepers=(m.goalkeepers||[]).filter(r=>names.has(slug(r.name)));
 const ownAgainst=side?(m.events||[]).filter(v=>v.type==="own_goal"&&(v.own_goal_for||v.team)===m[opp+"_abbr"]).length:null;
 const ga=n(k?.goals_allowed),sv=n(k?.saves),shotGA=ga===null||ownAgainst===null?null:ownAgainst===0?ga:teamKeepers.length===1&&ga>=ownAgainst?ga-ownAgainst:null;
 const cov=m.coverage||m.stats_coverage||{},cards=String(cov.cards||"").startsWith("complete")||cov.cards==="verified_complete";
 const out={...l,position:e.position||(k?"GK":null),minutes:n(e.minutes)??n(k?.minutes),goals:n(e.goals)??n(l.goals),assists:n(l.assists),secondary_assists:n(l.secondary_assists),yellow:n(e.yellow_cards)??(cards?n(l.yellow):null),red:n(e.red_cards)??(cards?n(l.red):null),own_goals:n(l.own_goals),penalties:n(l.penalties),keeper:!!k,gkMinutes:n(k?.minutes),ga,sv,shotGA,cleanSheet:k&&side&&teamKeepers.length===1&&n(m[opp+"_score"])===0&&ga===0?1:k?0:null,score:side?m[side+"_score"]+"–"+m[opp+"_score"]:"—",sources:[e.individual_stats_source,e.shots_on_target_source,e.fouls_source,e.fouls_offsides_source,e.source_url,k?.source_url,m.source_url].filter(x=>typeof x==="string"&&/^https?:\/\//i.test(x))};
 for(const [,,key] of fields)out[key]=n(e[key]);out.providerPassPct=n(e.pass_accuracy_pct);return out;
 });
}
function total(rows,key){const v=rows.map(r=>n(r[key])).filter(x=>x!==null);return {value:v.length?v.reduce((a,b)=>a+b,0):null,known:v.length,count:rows.length};}
function full(rows,key){const t=total(rows,key);return t.count&&t.known===t.count?t.value:null;}
function ratio(rows,a,b,scale=1){const x=full(rows,a),y=full(rows,b);return x!==null&&y!==null&&y>0?x/y*scale:null;}
function accuracy(rows,a,b){const v=ratio(rows,a,b);return v!==null&&v<=1?v:null;}
function summary(rows){
 const k=rows.filter(r=>r.keeper),g=full(rows,"goals"),a=full(rows,"assists"),m=full(rows,"minutes"),sv=full(k,"sv"),shotGA=full(k,"shotGA");
 return {rows,keepers:k,goals90:ratio(rows,"goals","minutes",90),assists90:ratio(rows,"assists","minutes",90),contributions90:g!==null&&a!==null&&m>0?(g+a)*90/m:null,shots90:ratio(rows,"shots","minutes",90),sot90:ratio(rows,"shots_on_target","minutes",90),fouls90:ratio(rows,"fouls_committed","minutes",90),shotAccuracy:accuracy(rows,"shots_on_target","shots"),conversion:accuracy(rows,"goals","shots"),passAccuracy:accuracy(rows,"passes_completed","passes_attempted"),tackleSuccess:accuracy(rows,"tackles_won","tackles_attempted"),crossAccuracy:accuracy(rows,"crosses_completed","crosses_attempted"),duelSuccess:accuracy(rows,"duels_won","duels_attempted"),savePct:sv!==null&&shotGA!==null&&sv+shotGA>0?sv/(sv+shotGA):null,gaa:ratio(k,"ga","gkMinutes",90),saves90:ratio(k,"sv","gkMinutes",90)};
}
function tile(label,value,coverage=""){return '<div class="soccer-tile"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong>'+(coverage?'<p class="soccer-note">'+esc(coverage)+'</p>':"")+'</div>';}
function t(rows,label,key){const x=total(rows,key);return tile(label,fmt(x.value),x.known<x.count?x.known+" / "+x.count+" matches recorded":"");}
function section(title,tiles,note=""){return '<section class="soccer-panel"><h2>'+esc(title)+'</h2><div class="soccer-grid">'+tiles.join("")+'</div>'+(note?'<p class="soccer-note">'+esc(note)+'</p>':"")+'</section>';}
function table(title,rows,cols,date){return '<section class="soccer-panel"><h2>'+esc(title)+'</h2><div class="table-wrap"><table class="soccer-stat-table"><thead><tr><th>Date</th><th>Team</th><th>Opponent</th>'+cols.map(c=>'<th scope="col" title="'+esc(c[0])+'">'+esc(c[2])+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr><td><a href="./game.html?id='+encodeURIComponent(r.id)+'">'+esc(date(r.date))+'</a></td><td>'+esc(r.team)+'</td><td>'+esc(r.opponent)+'</td>'+cols.map(c=>'<td>'+esc(typeof c[1]==="function"?c[1](r):fmt(r[c[1]]))+'</td>').join("")+'</tr>').join("")+'</tbody></table></div></section>';}
function render(log,matches,name,opts={}){
 const rows=collect(log,matches,name),s=summary(rows),k=s.keepers,date=opts.date||(x=>x),college=!!opts.college;
 const available=key=>rows.some(r=>n(r[key])!==null),ft=g=>fields.filter(([group,,key])=>group===g&&available(key)).map(([,label,key])=>t(rows,label,key));
 const starts=rows.filter(r=>r.started).length,positions=[...new Set(rows.map(r=>r.position).filter(Boolean))].join(" / ");
 let html=section("Attendance & production",[tile("Starts",starts),tile("Substitute appearances",rows.length-starts),tile("Recorded positions",positions||"—"),t(rows,"Minutes played","minutes"),t(rows,"Goals","goals"),t(rows,college?"Assists":"Direct assists","assists"),t(rows,college?"Second credited assists (subset)":"MLS secondary assists","secondary_assists"),t(rows,"Penalties scored","penalties"),tile("Goals per 90",per(s.goals90)),tile("Assists per 90",per(s.assists90)),tile("G + A per 90",per(s.contributions90))],"Totals reflect only matches attended. Professional minutes use reported or reconstructed regulation minutes; college minutes use official scorebook clocks where available.");
 html+=section("Shooting",[t(rows,"Shots","shots"),t(rows,"Shots on target","shots_on_target"),...(available("shots_off_target")?[t(rows,"Shots off target (explicit)","shots_off_target")]:[]),tile("Shot accuracy",pct(s.shotAccuracy)),tile("Goal conversion",pct(s.conversion)),tile("Shots per 90",per(s.shots90)),tile("Shots on target per 90",per(s.sot90))],"Rates require complete recorded numerator and denominator across attended appearances. Off-target shots are not inferred from blocked shots.");
 const pass=ft("pass");if(pass.length)html+=section("Passing & chance creation",[...pass,...(available("passes_attempted")&&available("passes_completed")?[tile("Pass completion",pct(s.passAccuracy))]:[]),...(available("crosses_attempted")&&available("crosses_completed")?[tile("Cross completion",pct(s.crossAccuracy))]:[])],"Provider-reported pass counts and rounded match accuracy are separate from verified attempts/completions.");
 const def=ft("def");if(def.length)html+=section("Defending & duels",[...def,...(available("tackles_attempted")&&available("tackles_won")?[tile("Tackle success",pct(s.tackleSuccess))]:[]),...(available("duels_attempted")&&available("duels_won")?[tile("Duel success",pct(s.duelSuccess))]:[])],"Tackle counts are not assumed to be attempts or wins unless explicitly identified.");
 html+=section("Discipline",[t(rows,"Yellow cards","yellow"),t(rows,"Red cards","red"),t(rows,"Identified own goals","own_goals"),...ft("disc"),...(available("fouls_committed")?[tile("Fouls per 90",per(s.fouls90))]:[])]);
 if(k.length)html+=section("Goalkeeping",[tile("Goalkeeper appearances",k.length),t(k,"Goalkeeper minutes","gkMinutes"),t(k,"Goals conceded","ga"),t(k,"Saves","sv"),t(k,"Full-match clean sheets","cleanSheet"),tile("Save percentage",pct(s.savePct)),tile("Goals against per 90",per(s.gaa)),tile("Saves per 90",per(s.saves90))],"Save percentage uses saves plus non-own goals conceded. Own goals are excluded only when attribution to the goalkeeper's stint is unambiguous.");
 html+=table("Individual match logs",rows,[["Result (player's team first)","score","Score"],["Role",r=>r.started?"Starter":"Sub","Role"],["Position",r=>r.position||"—","Pos"],["Minutes","minutes","MIN"],["Goals","goals","G"],["Assists","assists","A"],["Secondary assists","secondary_assists","2A"],["Shots","shots","SH"],["Shots on target","shots_on_target","SOT"],["Fouls committed","fouls_committed","FC"],["Offsides","offsides","OFF"],["Yellow cards","yellow","YC"],["Red cards","red","RC"]],date);
 const adv=fields.filter(([g,,key])=>["pass","def"].includes(g)&&available(key)).map(([,l,key,short])=>[l,key,short]);if(rows.some(r=>r.providerPassPct!==null))adv.push(["Provider-reported rounded pass accuracy",r=>r.providerPassPct===null?"—":fmt(r.providerPassPct)+"%","PASS%*"]);if(adv.length)html+=table("Advanced match logs",rows,adv,date);
 if(k.length)html+=table("Goalkeeper match logs",k,[["Goalkeeper minutes","gkMinutes","MIN"],["Goals against","ga","GA"],["Saves","sv","SV"],["Save percentage",r=>r.sv!==null&&r.shotGA!==null&&r.sv+r.shotGA>0?pct(r.sv/(r.sv+r.shotGA)):"—","SV%"],["Full-match clean sheet","cleanSheet","CS"]],date);
 const sources=rows.filter(r=>r.sources.length).map(r=>'<li>'+esc(date(r.date))+' · '+[...new Set(r.sources)].map((url,i)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Source '+(i+1)+' ↗</a>').join(" · ")+'</li>');
 html+='<p class="soccer-note">— means unavailable or undefined, never an assumed zero. Partial totals identify the number of appearances covered. Different providers may report different shot counts; source definitions are retained. '+(college?"Both officially credited college assists count in the assists total.":"MLS secondary assists are separate from direct assists.")+'</p>';
 if(sources.length)html+='<details class="soccer-panel"><summary>Statistical sources by match</summary><ul>'+sources.join("")+'</ul></details>';
 return html;
}
return {collect,total,summary,render};
});
