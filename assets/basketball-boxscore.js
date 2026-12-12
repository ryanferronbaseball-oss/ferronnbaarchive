/* Basketball game pages — box score layout (2026-12 revamp).
   Shared by NBA, WNBA, men's and women's college basketball game pages.
   Each page renders its sections as before, then calls
     CABox.upgrade(root, opts)
   which reorders the page (photo first), adds Team stats and Game leaders, polishes the
   player tables and the period table, and adds the phone tabs + team switch.
   opts: {sport, players, away, home, names:{away,home}, short:{away,home}, logos:{away,home} (html),
          colors:{away,home}, starters:{away:Set|null,home:Set|null} (optional; else p.starter flags),
          impact(p) (Game Score or null), context (label, optional), playerUrl(p) (optional)} */
(function(){
"use strict";
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=v=>v!=null&&v!==""&&Number.isFinite(Number(v));
const sum=(rows,k)=>rows.reduce((s,p)=>s+(Number(p[k])||0),0);
const allKnown=(rows,k)=>rows.length>0&&rows.every(p=>num(p[k]));
const pct=(a,b)=>b>0?(100*a/b).toFixed(1)+"%":"—";
const text=el=>(el?.textContent||"").replace(/\s+/g," ").trim();
const label=el=>text(el).toUpperCase();
const shortName=n=>{const w=String(n||"").trim().split(/\s+/);return w.length>1&&w[0].length>2&&!/^(?:de|la|le|van|von)$/i.test(w[0])?w[0][0]+". "+w.slice(1).join(" "):String(n||"");};
const parseShot=t=>{const m=/^(\d+)\s*-\s*(\d+)$/.exec(String(t).trim());return m?[Number(m[1]),Number(m[2])]:null;};
/* Team colors for bars/accents: primary unless too light on white (then the alternate),
   and the home side switches to its alternate (or navy/grey) when both teams look alike. */
const hex=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};const [r,g,b]=rgb(c);return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const dist=(a,b)=>{const x=rgb(a),y=rgb(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2])};
function pickColors(a,h){
  const norm=x=>typeof x==="string"?{color:x}:(x||{});
  const bar=(t,fb)=>hex(t.color)&&lum(t.color)<.55?t.color:hex(t.alt)&&lum(t.alt)<.45?t.alt:hex(t.color)?t.color:fb;
  const A=norm(a),H=norm(h);
  const away=bar(A,"#831738");let home=bar(H,"#13263a");
  if(dist(away,home)<70){
    const alt=[H.alt,H.color!==home?H.color:null,"#13263a","#8a99a6"].find(c=>hex(c)&&lum(c)<.55&&dist(away,c)>=70);
    home=alt||"#8a99a6";
  }
  return {away,home};
}
/* Accent stripe on the dark burgundy score header: needs a lighter color. */
function accent(t){t=typeof t==="string"?{color:t}:(t||{});if(hex(t.color)&&lum(t.color)>=.08)return t.color;if(hex(t.alt)&&lum(t.alt)>=.08)return t.alt;return null;}
let state={tab:"box",team:"away",sport:"basketball"};
const KEY=k=>"caBox:"+state.sport+":"+k;
function load(){try{state.tab=sessionStorage.getItem(KEY("tab"))||"box";if(state.tab==="summary")state.tab="box";state.team=sessionStorage.getItem(KEY("team"))||"away";}catch(e){}}
function save(){try{sessionStorage.setItem(KEY("tab"),state.tab);sessionStorage.setItem(KEY("team"),state.team);}catch(e){}}

/* ---------- Team stats ---------- */
function teamStats(o,A,H){
  const verified=(rows,side)=>{const set=o.starters?.[side];if(set instanceof Set)return set.size===5;return rows.length>=5&&rows.every(p=>typeof p.starter==="boolean")&&rows.filter(p=>p.starter).length===5;};
  const benchRows=(rows,side)=>{const set=o.starters?.[side];return set instanceof Set?rows.filter(p=>!set.has(p.player_id)):rows.filter(p=>p.starter===false);};
  const rows=[];
  const shoot=(lab,mk,ak)=>{if(!allKnown(A,mk)||!allKnown(A,ak)||!allKnown(H,mk)||!allKnown(H,ak))return;const am=sum(A,mk),aa=sum(A,ak),hm=sum(H,mk),ha=sum(H,ak);if(!aa&&!ha)return;const ap=aa?am/aa:0,hp=ha?hm/ha:0;rows.push({lab,a:pct(am,aa),h:pct(hm,ha),as:am+"-"+aa,hs:hm+"-"+ha,av:ap,hv:hp,better:ap>hp?"a":hp>ap?"h":""});};
  const count=(lab,k,lower)=>{if(!allKnown(A,k)||!allKnown(H,k))return;const a=sum(A,k),h=sum(H,k);rows.push({lab,a,h,av:a,hv:h,better:a===h?"":(lower?(a<h?"a":"h"):(a>h?"a":"h"))});};
  shoot("Field goals","fgm","fga");shoot("3-pointers","fg3m","fg3a");shoot("Free throws","ftm","fta");
  count("Rebounds","reb");count("Offensive rebounds","oreb");count("Assists","ast");count("Steals","stl");count("Blocks","blk");count("Turnovers","tov",true);
  if(verified(A,"away")&&verified(H,"home")&&allKnown(A,"pts")&&allKnown(H,"pts")){const a=sum(benchRows(A,"away"),"pts"),h=sum(benchRows(H,"home"),"pts");rows.push({lab:"Bench points",a,h,av:a,hv:h,better:a>h?"a":h>a?"h":""});}
  count("Fouls","pf",true);
  if(rows.length<3)return "";
  const row=r=>{const t=r.av+r.hv,aw=t>0?Math.round(1000*r.av/t)/10:50;return '<div class="nba-ts-row"><div class="nba-ts-vals"><span class="nba-ts-a'+(r.better==="a"?" is-better":"")+'">'+r.a+(r.as?'<small>'+r.as+'</small>':'')+'</span><span class="nba-ts-label">'+r.lab+'</span><span class="nba-ts-h'+(r.better==="h"?" is-better":"")+'">'+r.h+(r.hs?'<small>'+r.hs+'</small>':'')+'</span></div><div class="nba-ts-bar" aria-hidden="true"><i class="nba-ts-bar-a'+(r.better==="a"?" is-better":"")+'" style="width:'+aw+'%"></i><i class="nba-ts-bar-h'+(r.better==="h"?" is-better":"")+'" style="width:'+(100-aw)+'%"></i></div></div>';};
  const side=(s,cls)=>'<div class="nba-ts-team '+cls+'">'+(o.logos?.[s]||"")+'<strong>'+esc(o.short[s])+'</strong></div>';
  return '<section class="panel nba-team-stats"><div class="nba-ts-head">'+side("away","nba-ts-team-a")+'<h2>Team stats</h2>'+side("home","nba-ts-team-h")+'</div>'+rows.map(row).join("")+'<p class="nba-ts-note">Totals of player box score lines. Team rebounds not credited to a player aren’t included.</p></section>';
}

/* ---------- Game leaders ---------- */
function leaders(o,A,H){
 const tieNote=(L,v,p,nm)=>{const o=L.filter(x=>x!==p&&v(x)!=null&&Number(v(x))===Number(v(p))).map(nm);return o.length?'<span class="gl-tie">Tied with '+esc(o.slice(0,2).join(", "))+(o.length>2?" +"+(o.length-2):"")+'</span>':"";};
  const imp=p=>{const v=o.impact?o.impact(p):null;return v==null?-Infinity:v;};
  const pick=(rows,k)=>{const av=rows.filter(p=>num(p[k]));if(!av.length)return null;const max=Math.max(...av.map(p=>Number(p[k])));if(!(max>0))return null;return av.filter(p=>Number(p[k])===max).sort((a,b)=>imp(b)-imp(a)||String(a.player).localeCompare(String(b.player)))[0];};
  const initials=p=>String(p.player).trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
  const val=(p,k)=>num(p[k])?p[k]:"—";
  const line=p=>val(p,"pts")+" PTS · "+val(p,"reb")+" REB · "+val(p,"ast")+" AST";
  const url=p=>o.playerUrl?o.playerUrl(p):"./player.html?id="+encodeURIComponent(p.player_id);
  const cell=(p,k,abbr,side,L)=>{if(!p)return '<div class="nba-gl-player nba-gl-'+side+' is-empty"><span>—</span></div>';return '<div class="nba-gl-player nba-gl-'+side+'"><a class="ca-potg-portrait ca-standout-portrait nba-gl-portrait" data-standout-id="'+esc(p.player_id)+'" href="'+esc(url(p))+'" aria-label="View '+esc(p.player)+' player profile"><span class="ca-potg-initials" aria-hidden="true">'+esc(initials(p))+'</span></a><div class="nba-gl-copy"><strong class="nba-gl-num">'+esc(p[k])+'<small> '+abbr+'</small></strong><a class="player-link nba-gl-name" href="'+esc(url(p))+'">'+esc(p.player)+'</a><span class="nba-gl-line">'+line(p)+'</span>'+tieNote(L||[],x=>num(x[k])?x[k]:null,p,x=>x.player)+'</div></div>';};
  const cats=[["Points","pts","PTS"],["Rebounds","reb","REB"],["Assists","ast","AST"],["Steals","stl","STL"],["Blocks","blk","BLK"],["Threes","fg3m","3PM"]].map(([l,k,a])=>[l,k,a,pick(A,k),pick(H,k)]).filter(c=>c[3]||c[4]);
  if(!cats.length)return "";
  const head=(s,cls)=>'<div class="nba-gl-team '+cls+'">'+(o.logos?.[s]||"")+'<strong>'+esc(o.short[s])+'</strong></div>';
  return '<section class="panel nba-game-leaders"><h2>Game leaders</h2><div class="nba-gl-heads">'+head("away","nba-gl-team-a")+'<span></span>'+head("home","nba-gl-team-h")+'</div>'+cats.map(([l,k,a,pa,ph])=>'<div class="nba-gl-row">'+cell(pa,k,a,"a",A)+'<div class="nba-gl-cat">'+l+'</div>'+cell(ph,k,a,"h",H)+'</div>').join("")+'</section>';
}

/* ---------- Player tables ---------- */
function enhanceTables(boxes){
  const tables=boxes.map(b=>b.querySelector("table")).filter(Boolean);
  const info=tables.map(t=>{
    const head=[...(t.tHead?.rows[0]?.cells||[])].map(label);
    const body=[...(t.tBodies[0]?.rows||[])].filter(r=>!r.classList.contains("lineup-divider")&&!r.classList.contains("totals")&&!r.querySelector("[colspan]"));
    return {t,head,body};
  });
  const KEYS=["PTS","REB","AST"],SEC=["OREB","DREB","PF","IS"];
  // game leaders across both tables (same rule as game-2026.js: max > 0, at most 3-way tie)
  for(const k of KEYS){
    const max=Math.max(-Infinity,...info.flatMap(({head,body})=>{const i=head.indexOf(k);return i<0?[]:body.map(r=>num(text(r.cells[i]))?Number(text(r.cells[i])):-Infinity)}));
    if(!(max>0))continue;
    const hits=info.flatMap(({head,body})=>{const i=head.indexOf(k);return i<0?[]:body.map(r=>r.cells[i]).filter(c=>c&&num(text(c))&&Number(text(c))===max)});
    if(hits.length<=3)hits.forEach(c=>{c.classList.add("g26-lead");c.title="Game leader"});
  }
  for(const {t,head,body} of info){
    t.dataset.g26s="1";t.dataset.g26l="1";
    for(const r of [t.tHead.rows[0],...t.tBodies[0].rows]){
      if(r.classList.contains("lineup-divider"))continue;
      [...r.cells].forEach((c,i)=>{const h=head[i];if(KEYS.includes(h))c.classList.add("nba-key");else if(SEC.includes(h))c.classList.add("nba-sec");else if(h==="+/-")c.classList.add("nba-pm");else if(h==="MIN")c.classList.add("nba-min");});
    }
    const pm=head.indexOf("+/-");
    for(const r of body){
      if(pm>=0){const c=r.cells[pm],v=text(c);if(num(v)){const n=Number(v);c.textContent=(n>0?"+":"")+n;c.classList.add(n>0?"nba-pm-pos":n<0?"nba-pm-neg":"nba-pm-zero");}}
      const a=r.cells[0]?.querySelector("a");
      if(a&&a.children.length===0){const full=text(a),s=shortName(full);if(s!==full)a.innerHTML='<span class="nba-n-full">'+esc(full)+'</span><span class="nba-n-short" aria-hidden="true">'+esc(s)+'</span>';}
    }
    const tot=[...t.tBodies[0].rows].find(r=>r.classList.contains("totals"));
    if(tot&&!t.querySelector(".nba-pct-row")){
      const idx=["FG","3PT","FT"].map(k=>head.indexOf(k));
      if(idx.some(i=>i>=0&&parseShot(text(tot.cells[i])))){
        const tr=document.createElement("tr");tr.className="nba-pct-row";
        tr.innerHTML=head.map((h,i)=>{if(i===0)return '<td>Shooting</td>';if(idx.includes(i)){const s=parseShot(text(tot.cells[i]));return '<td>'+(s?pct(s[0],s[1]):"")+'</td>';}return '<td></td>';}).join("");
        tot.after(tr);
      }
    }
  }
}

/* ---------- Period table ---------- */
function enhancePeriod(sec){
  const t=sec.querySelector("table");if(!t)return;sec.classList.add("nba-period-panel");t.classList.add("period-table");
  const rows=[...(t.tBodies[0]?.rows||[])].slice(0,2);if(rows.length!==2)return;
  const n=Math.min(rows[0].cells.length,rows[1].cells.length);
  for(let i=1;i<n;i++){
    const a=text(rows[0].cells[i]),b=text(rows[1].cells[i]);if(!num(a)||!num(b))continue;
    const A=Number(a),B=Number(b);if(A===B)continue;
    if(i===n-1){rows[A>B?0:1].classList.add("nba-period-winner");}
    else rows[A>B?0:1].cells[i].classList.add("nba-q-win");
  }
}

/* ---------- Player of the Game: one stat line for phones ---------- */
function pogLine(pog){
  if(!pog||pog.querySelector(".pog-line"))return;
  const vals={};
  pog.querySelectorAll(".pog-stat").forEach(c=>{vals[label(c.querySelector("span"))]=text(c.querySelector("strong"))});
  pog.querySelectorAll(".wnba-metrics .stat").forEach(c=>{vals[label(c.querySelector("small"))]=text(c.querySelector("strong"))});
  const parts=[];const add=(k,suffix,positive)=>{const v=vals[k];if(v==null||v===""||v==="—")return;if(positive&&!(Number(v)>0))return;if((k==="3PT")&&/^0-0$/.test(v))return;parts.push(v+" "+suffix)};
  add("PTS","PTS");add("REB","REB");add("AST","AST");add("STL","STL",true);add("BLK","BLK",true);add("FG","FG");add("3PT","3PT");
  if(!parts.length)return;
  const d=document.createElement("div");d.className="pog-line";d.innerHTML=parts.map(x=>'<span>'+esc(x)+'</span>').join('<i aria-hidden="true"> · </i>');
  const after=pog.querySelector(".pog-stats,.wnba-metrics")||pog.querySelector(".pog-head");
  if(after)after.after(d);else pog.append(d);
}

/* ---------- Tabs ---------- */
function apply(root){
  if(!root.querySelector(".nba-game-tabs"))return;
  if(!root.querySelector('.nba-game-tabs [data-tab="'+state.tab+'"]'))state.tab=root.querySelector(".nba-game-tabs [data-tab]")?.dataset.tab||"box";
  root.dataset.tab=state.tab;root.dataset.team=state.team;
  root.querySelectorAll(".nba-pane[data-pane]").forEach(p=>{p.hidden=p.dataset.pane!==state.tab});
  root.querySelectorAll(".nba-game-tabs [data-tab]").forEach(b=>{const on=b.dataset.tab===state.tab;b.setAttribute("aria-selected",on);b.classList.toggle("is-active",on)});
  root.querySelectorAll(".nba-team-switch [data-team]").forEach(b=>{const on=b.dataset.team===state.team;b.setAttribute("aria-pressed",on);b.classList.toggle("is-active",on)});
}
function stickyTop(){const hd=document.querySelector(".ca-header");const top=hd&&["sticky","fixed"].includes(getComputedStyle(hd).position)?Math.round(hd.getBoundingClientRect().height):0;document.documentElement.style.setProperty("--nba-sticky-top",top+"px");const bar=document.querySelector(".nba-game-tabs");document.documentElement.style.setProperty("--nba-thead-top",top+"px");}
let wired=false;
function wire(){
  if(wired)return;wired=true;
  window.addEventListener("resize",stickyTop);
  const hd=document.querySelector(".ca-header");if(hd&&window.ResizeObserver)new ResizeObserver(stickyTop).observe(hd);
  document.addEventListener("click",e=>{
    const t=e.target.closest(".nba-game-tabs [data-tab]");
    if(t){state.tab=t.dataset.tab;save();const root=t.closest("[data-cabox]");if(root)apply(root);const bar=t.closest(".nba-game-tabs");if(bar&&bar.getBoundingClientRect().top<=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nba-sticky-top")||0)+1)bar.scrollIntoView({block:"start"});return;}
    const s=e.target.closest(".nba-team-switch [data-team]");
    if(s){state.team=s.dataset.team;save();const root=s.closest("[data-cabox]");if(root)apply(root);}
  });
}

/* ---------- Main ---------- */
function upgrade(root,o){
  if(!root)return;
  state.sport=o.sport||"basketball";load();wire();
  const score=root.querySelector(".ca-game-scorecard");if(!score)return;
  root.dataset.cabox="1";
  o.short=o.short||o.names||{away:"Away",home:"Home"};
  const colors=pickColors(o.colors?.away,o.colors?.home);
  root.style.setProperty("--a",colors.away);root.style.setProperty("--h",colors.home);
  root.style.setProperty("--box-a",colors.away);root.style.setProperty("--box-h",colors.home);

  // score header: dim the losing side, add the event label
  const sides=score.querySelectorAll(".ca-game-score-side"),nums=[...score.querySelectorAll(".ca-game-score-number")].map(text);
  if(sides.length===2&&nums.every(num)&&Number(nums[0])!==Number(nums[1]))sides[Number(nums[0])>Number(nums[1])?1:0].classList.add("nba-score-loser");
  const kicker=score.querySelector(".ca-game-score-kicker");
  if(o.context&&kicker&&!kicker.querySelector(".nba-game-context"))kicker.insertAdjacentHTML("beforeend",' · <span class="nba-game-context">'+esc(o.context)+'</span>');

  // sort the rendered sections after the score header
  const after=[];for(let el=score.nextElementSibling;el;el=el.nextElementSibling)after.push(el);
  const g={photo:[],period:[],recap:[],people:[],heading:null,boxes:[],tail:[],standouts:[]};
  for(const el of after){
    const h2=text(el.querySelector(":scope > h2"));
    if(el.matches("figure")||el.matches(".nba-game-photo,.game-photo"))g.photo.push(el);
    else if(el.matches(".ca-standouts"))g.standouts.push(el);
    else if(el.matches(".pog"))g.people.push(el);
    else if(el.matches(".game-recap")||/^game recap$/i.test(h2))g.recap.push(el);
    else if(el.matches(".boxscore-section-heading"))g.heading=el;
    else if(el.matches(".nba-team-boxscore"))g.boxes.push(el);
    else if(el.matches(".game-pro-alumni"))g.people.push(el);
    else if(/period|quarter|half/i.test(h2)&&el.querySelector("table"))g.period.push(el);
    else if(el.matches(".nextprev,#pagination"))break;
    else g.tail.push(el);
  }
  g.standouts.forEach(el=>el.remove());

  const players=Array.isArray(o.players)?o.players:[];
  const A=players.filter(p=>String(p.team_id)===String(o.away)),H=players.filter(p=>String(p.team_id)===String(o.home));
  const statsHtml=A.length&&H.length?teamStats(o,A,H):"";
  const leadersHtml=A.length&&H.length?leaders(o,A,H):"";
  const frag=s=>{const t=document.createElement("template");t.innerHTML=s;return t.content;};

  // Always visible: score header, scoring by period, photo. Everything else sits behind tabs.
  const top=[];
  g.period.forEach(el=>{enhancePeriod(el);top.push(el)});
  g.photo.forEach(el=>top.push(el));
  const pane=key=>{const d=document.createElement("div");d.className="nba-pane nba-pane-"+key;d.dataset.pane=key;d.setAttribute("role","tabpanel");return d;};
  const panes=[];const add=(key,lab,fill)=>{const d=pane(key);fill(d);if(d.childNodes.length)panes.push([key,lab,d]);};
  add("box","Box score",box=>{
    if(g.heading)box.append(g.heading);
    if(g.boxes.length===2){
      const b=(s)=>'<button type="button" data-team="'+s+'">'+(o.logos?.[s]||"")+'<span>'+esc(o.short[s])+'</span></button>';
      box.append(frag('<div class="nba-team-switch" role="group" aria-label="Choose team">'+b("away")+b("home")+'</div>'));
      g.boxes.forEach((el,i)=>{const s=i?"home":"away";el.classList.add("nba-box-"+s);el.dataset.teamSide=s;
        const h=el.querySelector(".nba-team-box-header h2");
        if(h&&!el.querySelector(".nba-side-tag")){h.textContent=text(h).replace(/\s*·\s*(Away|Home)$/i,"");h.insertAdjacentHTML("afterend",'<span class="nba-side-tag">'+(i?"Home":"Away")+'</span>');}
      });
      enhanceTables(g.boxes);
    }
    g.boxes.forEach(el=>box.append(el));
    g.tail.forEach(el=>box.append(el));
  });
  add("stats","Team stats",d=>{if(statsHtml)d.append(frag(statsHtml));});
  const pog=g.people.find(el=>el.matches(".pog"));
  add("leaders","Leaders",d=>{if(pog){pogLine(pog);d.append(pog);}if(leadersHtml)d.append(frag(leadersHtml));});
  add("recap","Recap",d=>g.recap.forEach(el=>d.append(el)));
  const pros=g.people.filter(el=>el!==pog);
  add("pros",/wnba/i.test(pros.map(text).join(" "))?"WNBA players":"NBA players",d=>pros.forEach(el=>d.append(el)));
  const tabs=frag('<nav class="nba-game-tabs" role="tablist" aria-label="Game sections">'+panes.map(([k,l])=>'<button type="button" role="tab" data-tab="'+k+'">'+l+'</button>').join("")+'</nav>');
  score.after(...top,tabs,...panes.map(p=>p[2]));
  // the tab bar sits after the score header; the panes follow it
  apply(root);stickyTop();
}
window.CABox={upgrade,shortName,pickColors,accent};
})();
