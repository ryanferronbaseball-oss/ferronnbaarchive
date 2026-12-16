
/* Annual players of the year: one editable editorial selection per attended sport. */
(()=>{'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sports={MLB:['mlb','MLB'],MiLB:['milb','MiLB'],CB:['college-baseball','College Baseball'],NBA:['nba','NBA'],CBB:['college','College Basketball'],NFL:['nfl','NFL'],CFB:['cfb','College Football'],NHL:['nhl','NHL'],SOC:['soccer','Soccer'],WNBA:['wnba','WNBA'],NCAAW:['college-women','Women’s College Basketball'],NCAAMS:['college-soccer','Men’s College Soccer'],NCAAWS:['college-women-soccer','Women’s College Soccer'],NCAAVB:['college-volleyball','Women’s College Volleyball']};
const data=fetch('./players-of-year.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Annual honors unavailable');return r.json()});
let renderToken=0;
function logoImage(mark,alt){if(!mark?.src)return '';const backups=[...new Set([...(Array.isArray(mark.fallbacks)?mark.fallbacks:[]),mark.fallback].filter(u=>typeof u==='string'&&u&&u!==mark.src))];return '<img class="rushmore-logo" loading="lazy" src="'+esc(mark.src)+'" alt="'+esc(alt)+'"'+(backups.length?' data-fallbacks="'+esc(JSON.stringify(backups))+'"':'')+'>'; }
const optionalRegistry=path=>fetch(path,{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
const portraitPaths={
 CB:'../college-baseball/data/player_portraits.json',
 MLB:'../mlb/data/player_portrait_fallbacks.json',
 CBB:'../college/data/player_headshots.json',
 NCAAW:'../college-women/data/player_headshots.json',
 SOC:'../soccer/data/player_portraits.json',
 CFB:'../cfb/data/player_portraits.json',
 NHL:'../nhl/data/player_portraits.json',
 WNBA:'../wnba/data/player_portraits.json',
 NCAAMS:'../college-soccer/data/player_portraits.json',
 NCAAWS:'../college-women-soccer/data/player_portraits.json',
 NCAAVB:'../college-volleyball/data/player_portraits.json',
 NBA:'../data/nba_player_bios.json',
 identity:'../college-baseball/data/player_identity_crosswalk.json',
 supplements:'./award-portrait-supplements.json'
};
const portraitRegistries=Promise.all(Object.entries(portraitPaths).map(async ([k,path])=>[k,await optionalRegistry(path)])).then(Object.fromEntries);
function canonicalAwardId(p,registries){
 if(p.sport!=='CB')return p.id;
 const match=(registries.identity?.merges||[]).find(m=>m.source_player_ids?.includes(p.id));
 return match?.canonical_id||p.id;
}
function portraitCandidates(p,registries,year){
 const n=String(p.id).replace(/^espn:/,''),out=[];
 const sourceDir=sports[p.sport]?.[0];
 const add=(url,source,kind='headshot')=>{
  if(typeof url!=='string')return;
  if(/^\.\/assets\/portraits\/[a-z0-9_./-]+$/i.test(url)&&!url.includes('..')&&sourceDir)url='../'+sourceDir+'/'+url.slice(2);
  const safe=/^https:\/\/[^\s"'<>]+$/i.test(url)||/^\.\.\/(?:museum\/[a-z0-9._-]+|[a-z0-9-]+\/assets\/portraits\/[a-z0-9_./-]+)$/i.test(url)&&!url.slice(3).includes('..');
  if(!safe)return;
  if(!out.some(x=>x.url===url))out.push({url,source:/^https:\/\/[^\s"'<>]+$/i.test(source||'')?source:null,kind});
 };
 const registry=registries[p.sport]||{},records=registry.players||registry;
 const canonical=canonicalAwardId(p,registries);
 const ids=[...new Set([canonical,p.id])];
 if(p.sport==='CB'){
  const merge=(registries.identity?.merges||[]).find(m=>m.canonical_id===canonical);
  for(const id of merge?.source_player_ids||[])if(!ids.includes(id))ids.push(id);
 }
 const recordsForPlayer=ids.map(id=>records[id]).filter(Boolean);
 const supplemental=registries.supplements?.[p.sport]?.[p.id];
 if(supplemental)recordsForPlayer.push(supplemental);
 for(const record of recordsForPlayer){
  if(p.sport==='WNBA'&&record.identity_verified===true&&record.era_verified===true&&String(record.season)===String(year))add(record.official_url,record.source||record.source_url);
  add(record.url||record.image_url||record.espn_url,record.source||record.source_url);
  if(p.sport==='WNBA'&&record.identity_verified===true)add(record.official_url,record.source||record.source_url);
  for(const fallback of record.fallbacks||[])add(fallback.url||fallback.image_url,fallback.source||fallback.source_url);
 }
 if(p.sport==='MLB'||p.sport==='MiLB'||p.photoId){
  const id=encodeURIComponent(p.photoId||n);
  add('https://img.mlbstatic.com/mlb-photos/image/upload/w_360,q_85/v1/people/'+id+'/headshot/67/current');
  add('https://img.mlbstatic.com/mlb-photos/image/upload/w_213,q_85/v1/people/'+id+'/headshot/67/current');
 }
 const league={NBA:'nba',CBB:'mens-college-basketball',NFL:'nfl',CFB:'college-football',WNBA:'wnba'}[p.sport];
 if(league&&/^\d+$/.test(n))add('https://a.espncdn.com/i/headshots/'+league+'/players/full/'+n+'.png');
 if(p.sport==='NBA'){
  const nbaId=records[p.id]?.nba_player_id;
  if(/^\d+$/.test(String(nbaId||'')))add('https://cdn.nba.com/headshots/nba/latest/1040x760/'+nbaId+'.png');
 }
 if(p.photo)add(p.photo,null,'archive');
 return out;
}
function portraitImage(p,registries,year){const candidates=portraitCandidates(p,registries,year);if(!candidates.length)return '';return '<img class="rushmore-photo" loading="lazy" decoding="async" alt="'+esc('Portrait of '+p.name)+'" src="'+esc(candidates[0].url)+'" data-candidates="'+esc(JSON.stringify(candidates))+'" data-portrait-index="0">';}
function logo(p,date){
 const id=String(p.teamId??'');
 if(p.sport==='NBA'||p.sport==='MLB')return window.CAHistoricalLogos?.resolve(p.sport.toLowerCase(),p.teamId,date);
 if(['CB','CBB','CFB','NCAAW','NCAAMS','NCAAWS','NCAAVB'].includes(p.sport))return /^\d+$/.test(id)?window.CACollegeLogos?.resolve(id,date):window.CAGameLogos?.resolve('college',p.team,date);
 const league={MiLB:'milb',NFL:'nfl',NHL:'nhl',SOC:'soccer',WNBA:'wnba'}[p.sport];
 return league?window.CAGameLogos?.resolve(league,p.team,date,p.teamId):null;
}
window.CAYearbookRushmore={async render(year,games){const el=document.getElementById('year-rushmore'),grid=document.getElementById('rushmore-grid');const token=++renderToken;el.hidden=true;grid.replaceChildren();try{const registry=await data;if(token!==renderToken)return;const edition=registry.editions?.[year]||{};const attended=new Set(games.map(g=>g.sport));const slots=Object.entries(sports).filter(([code,[dir,label]])=>attended.has(label));const entries=slots.map(([code])=>edition[code]||null);const pending=(label,reason='Annual selection pending')=>'<article class="rushmore-card yearly-pending"><div class="honors-card-top"><span class="rushmore-sport">'+esc(label)+'</span></div><div class="rushmore-body"><h4>To be selected</h4><p class="rushmore-team">'+esc(reason)+'</p></div></article>';
const [summaries,registries]=await Promise.all([Promise.all(entries.map(p=>p?window.CARushmoreStats.stats(p,year).catch(err=>{console.warn('Annual stats unavailable',p.name,err);return []}):Promise.resolve([]))),portraitRegistries]);if(token!==renderToken)return;
const cards=entries.map((p,i)=>{const [code,[dir,label]]=slots[i];if(!p)return pending(label);if(p.sport!==code)return pending(label,'Selection requires verification');const profile='../'+dir+'/player.html?id='+encodeURIComponent(canonicalAwardId(p,registries)),target='../'+dir+'/game.html?id='+encodeURIComponent(p.game),game=games.find(g=>g.href===target);if(!game)return pending(label,'Candidate game requires verification');const date=game.date,mark=logo(p,date),initials=p.name.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase(),dateLabel=new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const cumulative=summaries[i].map(g=>'<div class="rushmore-annual-group"><small>'+esc(g.label)+'</small><div class="rushmore-annual-metrics">'+g.items.map(([label,value])=>'<div><strong>'+esc(value)+'</strong><span>'+esc(label)+'</span></div>').join('')+'</div></div>').join('')||'<small class="rushmore-annual-missing">Annual stats unavailable</small>';
return '<article class="rushmore-card" data-status="'+esc(p.status)+'"><div class="honors-card-top"><span class="rushmore-sport">'+esc(label)+'</span><span class="honors-medal" aria-hidden="true">★</span></div><a class="rushmore-portrait" data-award-year="'+esc(year)+'" href="'+esc(profile)+'" aria-label="View '+esc(p.name)+' profile"><span class="rushmore-initials" aria-hidden="true">'+esc(initials)+'</span>'+portraitImage(p,registries,year)+'</a><div class="rushmore-body"><div class="rushmore-identity"><div>'+(p.status==='provisional'?'<span class="yearly-status">Provisional</span>':'')+'<h4><a href="'+esc(profile)+'">'+esc(p.name)+'</a></h4><p class="rushmore-team">'+esc(p.team)+'</p></div><span class="rushmore-teammark">'+logoImage(mark,p.team+' logo')+'</span></div><a class="rushmore-photo-credit" hidden target="_blank" rel="noopener">Photo source ↗</a><div class="rushmore-annual"><small class="rushmore-annual-heading">Calendar-year witnessed stats</small>'+cumulative+'</div><div class="honors-signature"><small>Award highlight</small><strong class="rushmore-stat">'+esc(p.stat)+'</strong></div><details class="rushmore-highlight"><summary>Selection notes</summary><p class="rushmore-reason">'+esc(p.reason)+'</p></details><div class="honors-actions"><a class="rushmore-profile" href="'+esc(profile)+'">Player profile ↗</a><a class="rushmore-game" href="'+esc(game.href)+'" title="'+esc(dateLabel)+'">View game ↗</a></div></div></article>';
});
document.getElementById('rushmore-title').textContent=year+' Players of the Year';grid.innerHTML=cards.join('');const count=grid.querySelectorAll('.rushmore-card[data-status="confirmed"]').length;document.getElementById('honors-count').textContent=count+' / '+slots.length;grid.querySelectorAll('img').forEach(img=>{
 if(img.classList.contains('rushmore-photo')){
  const candidates=JSON.parse(img.dataset.candidates||'[]'),frame=img.closest('.rushmore-portrait'),credit=img.closest('.rushmore-card').querySelector('.rushmore-photo-credit');
  const fail=()=>{frame.classList.remove('has-photo');credit.hidden=true;const next=Number(img.dataset.portraitIndex)+1;if(next<candidates.length){img.dataset.portraitIndex=String(next);img.src=candidates[next].url}else img.remove()};
  const loaded=()=>{if(img.naturalWidth<=1||img.naturalHeight<=1){fail();return}frame.classList.add('has-photo');const record=candidates[Number(img.dataset.portraitIndex)];credit.hidden=!record?.source;if(record?.source)credit.href=record.source};
  img.addEventListener('load',loaded);img.addEventListener('error',fail);if(img.complete){if(img.naturalWidth>1&&img.naturalHeight>1)loaded();else fail()}
 }else{const queue=JSON.parse(img.dataset.fallbacks||'[]');const fail=()=>{const next=queue.shift();if(next)img.src=next;else img.remove()};img.addEventListener('error',fail);if(img.complete&&!img.naturalWidth)fail()}
});el.hidden=false;
}catch(err){console.warn('Yearbook honors not rendered',err);}}};
})();
