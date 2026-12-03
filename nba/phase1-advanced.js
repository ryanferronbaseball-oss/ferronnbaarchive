/* Estimated NBA possession stats from attended-game box scores only. */
(function(){
  "use strict";
  const known=(p,k)=>p[k]!=null&&p[k]!==""&&Number.isFinite(Number(p[k]));
  const mins=p=>{const s=String(p.minutes??"");if(/^\d+:\d{1,2}$/.test(s)){const [m,v]=s.split(":").map(Number);return m+v/60;}return s.trim()&&Number.isFinite(Number(s))?Number(s):null;};
  const keys=["pts","fga","fta","oreb","tov"];
  const ratio=(n,d)=>d>0?n/d:null;
  function build(logs){
    const events=new Map();
    for(const p of logs){if(!(mins(p)>0))continue;const e=String(p.espn_event_id),t=String(p.team_id);if(!events.has(e))events.set(e,new Map());const m=events.get(e);if(!m.has(t))m.set(t,{minutes:0,pts:0,fga:0,fta:0,oreb:0,tov:0,valid:true});const a=m.get(t);a.minutes+=mins(p);for(const k of keys){if(!known(p,k))a.valid=false;else a[k]+=Number(p[k]);}}
    return events;
  }
  function summarize(rows,events){
    let possessions=0,used=0,expectedUsed=0,teamPts=0,pts=0,reb=0,ast=0,plus=0,est=true,score=true,pm=true;
    for(const p of rows){const m=events.get(String(p.espn_event_id)),a=m?.get(String(p.team_id)),b=m&&[...m.entries()].find(([k])=>k!==String(p.team_id))?.[1];const minutes=mins(p);
      if(!a||!a.valid||!known(p,"pts"))score=false;else teamPts+=a.pts;
      if(!known(p,"plus_minus"))pm=false;else plus+=Number(p.plus_minus);
      if(!a||!b||m.size!==2||!a.valid||!b.valid||!(minutes>0)||!(a.minutes>0)||!["pts","reb","ast","fga","fta","tov"].every(k=>known(p,k))){est=false;continue;}
      const usage=a.fga+.44*a.fta+a.tov,oppUsage=b.fga+.44*b.fta+b.tov;
      const share=5*minutes/a.minutes,pace=((usage-a.oreb)+(oppUsage-b.oreb))/2;
      if(!(pace>0)||!(usage>0)){est=false;continue;}
      possessions+=pace*share;expectedUsed+=usage*share;used+=Number(p.fga)+.44*Number(p.fta)+Number(p.tov);pts+=Number(p.pts);reb+=Number(p.reb);ast+=Number(p.ast);
    }
    const allPts=rows.reduce((n,p)=>n+Number(p.pts||0),0);
    return {usageEst:est?ratio(100*used,expectedUsed):null,possEst:est?possessions:null,p100:est?ratio(100*pts,possessions):null,r100:est?ratio(100*reb,possessions):null,a100:est?ratio(100*ast,possessions):null,teamShare:score?ratio(100*allPts,teamPts):null,plusTotal:pm?plus:null,plusAvg:pm?ratio(plus,rows.length):null};
  }
  window.NBAArchiveAdvanced={build,summarize};
})();
