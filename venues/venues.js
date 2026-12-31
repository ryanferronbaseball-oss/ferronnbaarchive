(()=>{'use strict';
  const $=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmtDate=iso=>new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
  const fmtShort=iso=>new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const sportRoutes={'NBA':'../nba/','WNBA':'../wnba/','College Basketball':'../college/','NFL':'../nfl/','College Football':'../cfb/','Soccer':'../soccer/','MiLB':'../milb/','MLB':'../mlb/','College Baseball':'../college-baseball/','NHL':'../nhl/',"Women's College Basketball":'../college-women/',"Men's College Soccer":'../college-soccer/',"Women's College Soccer":'../college-women-soccer/',"Women's College Volleyball":'../college-volleyball/'};
  const sportOrder=['College Baseball','MLB','MiLB','College Basketball','NBA','WNBA','College Football','NFL','Soccer','NHL',"Women's College Basketball","Men's College Soccer","Women's College Soccer","Women's College Volleyball"];
  const venueSports=v=>Array.isArray(v.sports)&&v.sports.length?v.sports:[v.sport];
  const hasSport=(v,s)=>venueSports(v).includes(s);
  const profileHref=v=>`./venue.html?id=${encodeURIComponent(v.id)}`;
  const score=g=>g.awayScore==null||g.homeScore==null?'—':`${g.awayScore}–${g.homeScore}`;
  const page=document.body.dataset.venuePage;
  const venuesRequest=fetch('./data/venues.json').then(r=>{if(!r.ok)throw Error('venue data unavailable');return r.json()});
  const photosRequest=fetch('./data/photos.json').then(r=>r.ok?r.json():{photos:{}}).catch(()=>({photos:{}}));
  const rankingsRequest=page==='profile'?fetch('./data/rankings.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({})):Promise.resolve({});
  // Combined venue records: old profile links open the surviving profile.
  const mergedVenues={'venue-0137':'venue-0131'};
  Promise.all([venuesRequest,photosRequest,rankingsRequest]).then(([data,photoData,rankings])=>{
    if(!Array.isArray(data.venues)||data.venues.length===0||data.venueCount!==data.venues.length)throw Error('venue inventory incomplete');
    if(page==='directory'){renderDirectory(data.venues,photoData.photos||{});renderLeagueGoals(data.venues);}
    else if(page==='profile')renderProfile(data.venues,photoData.photos||{},rankings);
  }).catch(err=>{
    const target=page==='directory'?$('venueDirectory'):$('venueProfile');
    if(target)target.innerHTML=`<div class="vp-empty">Venue information is temporarily unavailable. <a href="../">Return to Courtside Archive</a>.</div>`;
    console.warn('Venue directory:',err.message);
  });

  const sportAbbr={'College Baseball':'NCAA BASEBALL','MLB':'MLB','MiLB':'MiLB','College Basketball':'NCAA MBB','NBA':'NBA','WNBA':'WNBA','College Football':'NCAA FOOTBALL','NFL':'NFL','Soccer':'PRO SOCCER','NHL':'NHL',"Women's College Basketball":'NCAA WBB',"Men's College Soccer":'NCAA SOCCER',"Women's College Soccer":'NCAA W SOCCER',"Women's College Volleyball":'NCAA VOLLEYBALL'};
  function stamp(v,large=false){
    const year=String(v.firstVisit).slice(0,4),serial=String(v.id).replace('venue-','');
    return '<div class="vp-stamp'+(large?' vp-stamp-large':'')+'"><span>COURTSIDE ARCHIVE · '+esc(serial)+'</span><b>VISITED</b><strong>'+esc(fmtShort(v.firstVisit))+'</strong><small>'+esc(v.city)+' · '+esc(year)+'</small></div>';
  }
  function venuePhoto(v,photos){const p=photos[v.id];return p&&p.file?'./photos/'+encodeURIComponent(p.file)+'?v=2':null}
  function renderDirectory(venues,photos){
    const list=$('venueDirectory'),query=$('venueDirectorySearch'),sport=$('venueDirectorySport'),sort=$('venueDirectorySort');
    const earliest=venues.slice().sort((a,b)=>a.firstVisit.localeCompare(b.firstVisit)||a.name.localeCompare(b.name));
    const serial=new Map(earliest.map((v,i)=>[v.id,i+1]));
    const latest=venues.slice().sort((a,b)=>b.firstVisit.localeCompare(a.firstVisit)||a.name.localeCompare(b.name));
    const most=venues.slice().sort((a,b)=>b.visits-a.visits||a.name.localeCompare(b.name));
    const sports=sportOrder.filter(s=>venues.some(v=>hasSport(v,s)));
    for(const name of sports){const option=document.createElement('option');option.value=name;option.textContent=name;sport.append(option)}
    const total=dataGameTotal(venues),photoCount=venues.filter(v=>venuePhoto(v,photos)).length,repeat=venues.filter(v=>v.visits>1).length;
    $('passportHero').innerHTML='<span>COURTSIDE ARCHIVE · VENUE PASSPORT</span><div class="vp-cover-emblem" aria-hidden="true">◇</div><strong>'+venues.length+'</strong><b>STAMPS COLLECTED</b><small>'+esc(earliest[0].firstVisit.slice(0,4))+' — '+esc(venues.map(v=>v.lastVisit).sort().at(-1).slice(0,4))+' · '+sports.length+' SPORTS</small>';
    $('passportMetrics').innerHTML=[['Venues visited',venues.length],['Linked games',total],['Repeat venues',repeat],['Venue photographs',photoCount]].map(([label,value])=>'<div class="vp-passport-metric"><strong>'+value.toLocaleString()+'</strong><small>'+label+'</small></div>').join('');
    $('passportMilestones').innerHTML=[['First stamp',earliest[0],fmtShort(earliest[0].firstVisit)],['Most visited',most[0],most[0].visits+' games'],['Newest stamp',latest[0],fmtShort(latest[0].firstVisit)]].map(([label,v,detail])=>'<a class="vp-milestone" href="'+profileHref(v)+'"><span>'+esc(label)+'</span><strong>'+esc(v.name)+'</strong><small>'+esc(detail)+' · '+esc(v.city)+'</small></a>').join('');
    const counts=sports.map(s=>[s,venues.filter(v=>hasSport(v,s)).length]);const max=Math.max(1,...counts.map(x=>x[1]));
    $('passportSports').innerHTML=counts.map(([s,n])=>'<button class="vp-sport-card" type="button" data-sport="'+esc(s)+'" aria-pressed="false"><span>'+esc(sportAbbr[s]||s)+'</span><strong>'+n+'</strong><small>'+esc(s)+' · '+(n===1?'venue':'venues')+'</small><div class="vp-progress"><i style="width:'+n/max*100+'%"></i></div></button>').join('');
    let found=[];
    function update(){
      const q=query.value.trim().toLowerCase(),chosen=sport.value;
      found=venues.filter(v=>(chosen==='All'||hasSport(v,chosen))&&(!q||[v.name,v.city,v.occupants,...venueSports(v)].join(' ').toLowerCase().includes(q))).sort((a,b)=>sort.value==='oldest'?a.firstVisit.localeCompare(b.firstVisit)||a.name.localeCompare(b.name):sort.value==='newest'?b.firstVisit.localeCompare(a.firstVisit)||a.name.localeCompare(b.name):sort.value==='name'?a.name.localeCompare(b.name):b.visits-a.visits||a.name.localeCompare(b.name));
      $('venueDirectoryStatus').textContent='Showing '+found.length+' of '+venues.length+' stamps · '+dataGameTotal(found).toLocaleString()+' linked games'+(chosen==='All'?'':' at matching venues');
      document.querySelectorAll('.vp-sport-card').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sport===chosen)));
      $('venueSurprise').disabled=!found.length;
      list.innerHTML=found.length?found.map(v=>{const p=venuePhoto(v,photos),photo=photos[v.id];return '<a class="vp-venue vp-passport-card" href="'+profileHref(v)+'"><div class="vp-card-image">'+stamp(v)+(p?'<img src="'+esc(p)+'" alt="'+esc(photo.alt||v.name)+'" loading="lazy" decoding="async" onerror="this.remove()">':'')+'<span class="vp-stamp-number">STAMP '+String(serial.get(v.id)).padStart(3,'0')+'</span></div><div class="vp-card-body"><small>'+esc(venueSports(v).map(s=>sportAbbr[s]||s).join(' · '))+'</small><strong>'+esc(v.name)+'</strong><span>'+esc(v.city)+'</span><div class="vp-card-visits"><div><b>'+v.visits+'</b><small>GAMES</small></div><div><b>'+esc(fmtShort(v.firstVisit))+'</b><small>FIRST VISIT</small></div></div><em>Open venue profile ↗</em></div></a>'}).join(''):'<div class="vp-empty">No venues match this search.</div>';
    }
    for(const b of document.querySelectorAll('.vp-sport-card'))b.addEventListener('click',()=>{sport.value=sport.value===b.dataset.sport?'All':b.dataset.sport;update();$('passport-collection').scrollIntoView({block:'start'})});
    $('venueSurprise').addEventListener('click',()=>{if(found.length)window.location.href=profileHref(found[Math.floor(Math.random()*found.length)])});
    query.addEventListener('input',update);sport.addEventListener('change',update);sort.addEventListener('change',update);update();
  }
  async function renderLeagueGoals(venues){
    const target=$('passportLeagueGoals');if(!target)return;
    try{
      const response=await fetch('./data/league-checklists.json',{cache:'no-store'});if(!response.ok)throw Error('checklist unavailable');
      const config=await response.json();
      const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
      target.innerHTML=config.leagues.map(l=>{
        const list=l.names.map(name=>{const names=[name,...(l.aliases[name]||[])].map(norm);const v=venues.find(v=>hasSport(v,l.sport)&&names.includes(norm(v.name)));return {name,v}});
        const earned=list.filter(x=>x.v).length,total=list.length,percent=Math.round(100*earned/total);
        const archived=venues.filter(v=>hasSport(v,l.sport)&&!list.some(x=>x.v?.id===v.id)).length;
        return '<article class="vp-goal"><div class="vp-goal-head"><strong>'+esc(l.sport)+'</strong><span>'+percent+'%</span></div><b class="vp-goal-count">'+earned+'<small> / '+total+'</small></b><div class="vp-progress"><i style="width:'+percent+'%"></i></div><p>'+archived+' additional historical / unmatched venue'+(archived===1?'':'s')+' in your archive.</p><details><summary>View '+(total-earned)+' remaining &amp; '+earned+' collected</summary><ul>'+list.sort((a,b)=>Number(!!b.v)-Number(!!a.v)||a.name.localeCompare(b.name)).map(x=>'<li class="'+(x.v?'is-collected':'')+'">'+(x.v?'✓ <a href="'+profileHref(x.v)+'">'+esc(x.name)+'</a>':'○ '+esc(x.name))+'</li>').join('')+'</ul></details><a class="vp-check-source" href="'+esc(l.source)+'" target="_blank" rel="noopener noreferrer">Season reference ↗</a></article>';
      }).join('');
    }catch(e){target.textContent='The current-venue checklist is temporarily unavailable.'}
  }
  function dataGameTotal(venues){return venues.reduce((n,v)=>n+v.visits,0);}

  function renderProfile(venues,photos,rankings){
    const asked=new URLSearchParams(window.location.search).get('id'),id=mergedVenues[asked]||asked;
    const v=venues.find(x=>x.id===id),target=$('venueProfile');
    if(!v){target.innerHTML='<div class="vp-intro"><h1>Venue not found.</h1><p>Try the <a href="./">complete venue directory</a> or the <a href="../#venues">interactive map</a>.</p></div>';return;}
    document.title=`${v.name} | Courtside Archive`;
    $('venueCrumb').textContent=v.name;
    const first=v.games[0],activeSports=venueSports(v),years=new Set(v.games.map(g=>g.date.slice(0,4))).size;
    const ranked=(rankings.tiers||[]).flatMap(t=>t.venues.map(x=>({id:x.id,tier:t.name}))),rank=ranked.findIndex(x=>x.id===v.id);
    const rankMarkup=rank<0?'':`<a class="vp-sport" style="margin-left:8px;text-decoration:none" href="./rankings.html">Ranked #${rank+1} of ${ranked.length} · ${esc(ranked[rank].tier)}</a>`;
    const photoLabel=v.name;
    const photo=photos[v.id];
    const photoFile=photo?`./photos/${encodeURIComponent(photo.file)}?v=2`:'';
    const photoMarkup=photo?`<figure class="vp-photo-figure"><a href="${esc(photoFile)}" target="_blank" rel="noopener noreferrer" aria-label="View full-size photograph of ${esc(v.name)}"><img src="${esc(photoFile)}" alt="${esc(photo.alt)}" loading="eager" decoding="async"></a><figcaption>Photo: ${esc(photo.credit)} <a href="${esc(photoFile)}" target="_blank" rel="noopener noreferrer">View full image ↗</a></figcaption></figure>`:`<div class="vp-photo-placeholder" aria-label="First visit passport stamp">${stamp(v,true)}</div>`;
    const sources=v.sources.map((url,i)=>`<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Venue reference ${i+1} ↗</a></li>`).join('');
    target.innerHTML=`
      <section class="vp-profile-head">
        <div>
          <span class="vp-sport">${esc(activeSports.join(" + "))}</span><span class="vp-profile-stamp">✓ PASSPORT STAMP · ${esc(fmtShort(v.firstVisit))}</span>${rankMarkup}
          <h1>${esc(v.name)}</h1>
          <p class="vp-place">📍 ${esc(v.city)}</p>
          <p style="font-size:15px;color:#657467;line-height:1.7;max-width:620px">The first recorded Courtside Archive visit was ${fmtDate(v.firstVisit)}. Explore the venue's history, key facts, and all ${v.visits} attended ${v.visits===1?'game':'games'}.</p>
          <div class="vp-profile-actions">
            <a href="../?venue=${encodeURIComponent(v.id)}#venues">Locate on interactive map ↗</a>
            ${activeSports.map(s=>`<a class="secondary" href="${esc(sportRoutes[s]||'../')}">Explore ${esc(s)} archive ↗</a>`).join("")}
          </div>
        </div>
        ${photoMarkup}
      </section>
      <section class="vp-stats" aria-label="Personal attendance overview">
        <div class="vp-stat"><span>Games attended</span><strong>${v.visits.toLocaleString()}</strong></div>
        <div class="vp-stat"><span>First visit</span><strong>${fmtShort(v.firstVisit)}</strong></div>
        <div class="vp-stat"><span>Most recent visit</span><strong>${fmtShort(v.lastVisit)}</strong></div><div class="vp-stat"><span>Years witnessed</span><strong>${years}</strong></div>
      </section>
      <div class="vp-content">
        <div>
          <section class="vp-panel"><h2>About the venue</h2><div class="vp-facts">
            <div><small>Address / access point</small><strong>${esc(v.address||v.city)}</strong></div>
            <div><small>Opened / venue era</small><strong>${esc(v.opened)}</strong></div>
            <div><small>Capacity / seating context</small><strong>${esc(v.capacity)}</strong></div>
            <div><small>Primary occupants</small><strong>${esc(v.occupants)}</strong></div>
          </div>${v.factNote?`<p class="vp-note">${esc(v.factNote)}</p>`:''}</section>
          <section class="vp-panel"><h2>Venue history and names</h2><p>${esc(v.history)}</p></section>
          <section class="vp-panel" id="attended-games"><div class="vp-games-head"><h2>My games here</h2><small>${v.visits} games across ${years} ${years===1?'year':'years'}</small></div>
            <div class="vp-table-scroll"><table class="vp-table"><thead><tr><th scope="col">Date</th><th scope="col">Matchup</th><th scope="col">Score</th><th scope="col">Game</th></tr></thead><tbody id="venueGamesRows"></tbody></table></div>
            <button class="vp-show-more" id="venueGamesMore" type="button" hidden>Show more games</button>
          </section>
        </div>
        <aside>
          <section class="vp-panel vp-first-visit"><h2>First time here</h2>${stamp(v,true)}<p><strong style="color:#831738">${fmtDate(v.firstVisit)}</strong></p><p style="margin-top:10px">${esc(first.away)} at ${esc(first.home)}${score(first)!=='—'?` · ${score(first)}`:''}</p><p style="margin-top:15px"><a href="${esc(first.url)}">View my first game here →</a></p></section>
          <section class="vp-panel"><h2>Location</h2><p>${esc(v.address||v.city)}</p><p style="margin-top:9px"><a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/?mlat=${encodeURIComponent(v.lat)}&amp;mlon=${encodeURIComponent(v.lon)}#map=16/${encodeURIComponent(v.lat)}/${encodeURIComponent(v.lon)}">Open venue location ↗</a></p></section>
          ${sources?`<section class="vp-panel"><h2>Venue references</h2><ul class="vp-sources">${sources}</ul></section>`:''}
        </aside>
      </div>
      <a class="vp-return" href="./">← Return to Stadium Passport</a>`;

    const rows=$('venueGamesRows'),more=$('venueGamesMore');
    const games=v.games.slice().reverse();let visible=Math.min(15,games.length);
    function showGames(){
      rows.innerHTML=games.slice(0,visible).map(g=>`<tr><td><a href="${esc(g.url)}">${fmtShort(g.date)}</a></td><td>${esc(g.away)} at ${esc(g.home)}${activeSports.length>1?` <small>· ${esc(g.sport||v.sport)}</small>`:''}</td><td>${score(g)}</td><td><a href="${esc(g.url)}">Game ↗</a></td></tr>`).join('');
      more.hidden=visible>=games.length;
      more.textContent=`Show more games (${Math.min(25,games.length-visible)} of ${games.length-visible} remaining)`;
    }
    more.addEventListener('click',()=>{visible=Math.min(games.length,visible+25);showGames();});showGames();
  }
})();
