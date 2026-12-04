
/* Annual Mount Rushmore: fixed editorial registry; never auto-selects an unfinished year. */
(()=>{'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sports={MLB:['mlb','MLB'],MiLB:['milb','MiLB'],CB:['college-baseball','College Baseball'],NBA:['nba','NBA'],CBB:['college','College Basketball'],NFL:['nfl','NFL'],CFB:['cfb','College Football'],NHL:['nhl','NHL'],SOC:['soccer','Soccer']};
const data=fetch('./mount-rushmore.json?v=20261125-1').then(r=>{if(!r.ok)throw Error('Annual honors unavailable');return r.json()});
let renderToken=0;
function image(src,alt,fallback,cls){if(!src)return '';return '<img class="'+esc(cls)+'" loading="lazy" src="'+esc(src)+'" alt="'+esc(alt)+'"'+(fallback?' data-fallback="'+esc(fallback)+'"':'')+'>'; }
const optionalRegistry=path=>fetch(path,{cache:'no-store'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
const portraitRegistries=Promise.all([optionalRegistry('../college-baseball/data/player_portraits.json'),optionalRegistry('../mlb/data/player_portrait_fallbacks.json'),optionalRegistry('../college/data/player_headshots.json')]);
function portraitCandidates(p,registries){
 const [collegeBaseball,mlb,collegeBasketball]=registries,n=String(p.id).replace(/^espn:/,''),out=[];
 const add=(url,source,kind='headshot')=>{if(typeof url!=='string'||!(/^(https:\/\/[^\s"'<>]+|\.\.\/museum\/[a-z0-9._-]+)$/i.test(url)))return;if(!out.some(x=>x.url===url))out.push({url,source:/^https:\/\/[^\s"'<>]+$/i.test(source||'')?source:null,kind})};
 const record=p.sport==='CB'?collegeBaseball[p.id]:p.sport==='MLB'?mlb[p.id]:p.sport==='CBB'?collegeBasketball.players?.[p.id]:null;
 if(record){add(record.url||record.image_url,record.source||record.source_url);for(const f of record.fallbacks||[])add(f.url,f.source||f.source_url)}
 if(p.sport==='MLB'||p.sport==='MiLB'||p.photoId)add('https://img.mlbstatic.com/mlb-photos/image/upload/w_360,q_85/v1/people/'+encodeURIComponent(p.photoId||n)+'/headshot/67/current');
 const league={NBA:'nba',CBB:'mens-college-basketball',NFL:'nfl',CFB:'cfb'}[p.sport];if(league&&/^\d+$/.test(n))add('https://a.espncdn.com/i/headshots/'+league+'/players/full/'+n+'.png');
 if(p.photo)add(p.photo,null,'archive');
 return out;
}
function portraitImage(p,registries){const candidates=portraitCandidates(p,registries);if(!candidates.length)return '';return '<img class="rushmore-photo" loading="lazy" decoding="async" alt="'+esc('Portrait of '+p.name)+'" src="'+esc(candidates[0].url)+'" data-candidates="'+esc(JSON.stringify(candidates))+'" data-portrait-index="0">';}
function logo(p,date){if(p.sport==='NBA'||p.sport==='MLB')return window.CAHistoricalLogos?.resolve(p.sport.toLowerCase(),p.teamId,date);if(['CB','CBB','CFB'].includes(p.sport))return window.CACollegeLogos?.resolve(p.teamId,date);if(p.sport==='MiLB'||p.sport==='NFL'||p.sport==='NHL'||p.sport==='SOC')return window.CAGameLogos?.resolve(p.sport.toLowerCase(),p.team,date,p.teamId);return null;}
window.CAYearbookRushmore={async render(year,games){const el=document.getElementById('year-rushmore'),grid=document.getElementById('rushmore-grid');const token=++renderToken;el.hidden=true;grid.replaceChildren();try{const registry=await data;if(token!==renderToken)return;if(!Array.isArray(registry.approvedYears)||!registry.approvedYears.includes(String(year)))return;const entries=registry.editions[year];if(!Array.isArray(entries)||entries.length!==4)return;
const [summaries,registries]=await Promise.all([Promise.all(entries.map(p=>window.CARushmoreStats.stats(p,year).catch(err=>{console.warn('Annual stats unavailable',p.name,err);return []}))),portraitRegistries]);if(token!==renderToken)return;
const cards=entries.map((p,i)=>{const [dir,label]=sports[p.sport],profile='../'+dir+'/player.html?id='+encodeURIComponent(p.id),target='../'+dir+'/game.html?id='+encodeURIComponent(p.game),game=games.find(g=>g.href===target);if(!game)throw Error('Missing witnessed game '+target);const date=game.date,mark=logo(p,date),initials=p.name.split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase(),dateLabel=new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const cumulative=summaries[i].map(g=>'<div class="rushmore-annual-group"><small>'+esc(g.label)+'</small><div class="rushmore-annual-metrics">'+g.items.map(([label,value])=>'<div><strong>'+esc(value)+'</strong><span>'+esc(label)+'</span></div>').join('')+'</div></div>').join('')||'<small class="rushmore-annual-missing">Annual stats unavailable</small>';
return '<article class="rushmore-card"><a class="rushmore-portrait" href="'+esc(profile)+'" aria-label="View '+esc(p.name)+' profile"><span class="rushmore-initials" aria-hidden="true">'+esc(initials)+'</span>'+portraitImage(p,registries)+'</a><div class="rushmore-body"><div class="rushmore-identity"><div><span class="rushmore-sport">'+esc(label)+'</span><h4><a href="'+esc(profile)+'">'+esc(p.name)+'</a></h4><p class="rushmore-team">'+esc(p.team)+'</p></div><span class="rushmore-teammark">'+image(mark?.src,p.team+' logo',mark?.fallback,'rushmore-logo')+'</span></div><a class="rushmore-photo-credit" hidden target="_blank" rel="noopener">Photo source ↗</a><div class="rushmore-annual"><small class="rushmore-annual-heading">Calendar-year witnessed stats</small>'+cumulative+'</div><a class="rushmore-profile" href="'+esc(profile)+'">Player profile ↗</a><details class="rushmore-highlight"><summary>Featured performance</summary><strong class="rushmore-stat">'+esc(p.stat)+'</strong><p class="rushmore-reason">'+esc(p.reason)+'</p><a class="rushmore-game" href="'+esc(game.href)+'">'+esc(dateLabel)+' · View game ↗</a></details></div></article>';
});
document.getElementById('rushmore-title').textContent=year+' Mount Rushmore';grid.innerHTML=cards.join('');grid.querySelectorAll('img').forEach(img=>{
 if(img.classList.contains('rushmore-photo')){
  const candidates=JSON.parse(img.dataset.candidates||'[]'),frame=img.closest('.rushmore-portrait'),credit=img.closest('.rushmore-card').querySelector('.rushmore-photo-credit');
  const fail=()=>{frame.classList.remove('has-photo');credit.hidden=true;const next=Number(img.dataset.portraitIndex)+1;if(next<candidates.length){img.dataset.portraitIndex=String(next);img.src=candidates[next].url}else img.remove()};
  const loaded=()=>{if(img.naturalWidth<=1||img.naturalHeight<=1){fail();return}frame.classList.add('has-photo');const record=candidates[Number(img.dataset.portraitIndex)];credit.hidden=!record?.source;if(record?.source)credit.href=record.source};
  img.addEventListener('load',loaded);img.addEventListener('error',fail);if(img.complete){if(img.naturalWidth>1&&img.naturalHeight>1)loaded();else fail()}
 }else{const fail=()=>{if(img.dataset.fallback){const next=img.dataset.fallback;delete img.dataset.fallback;img.src=next;}else{img.remove();}};img.addEventListener('error',fail);if(img.complete&&!img.naturalWidth)fail()}
});el.hidden=false;
}catch(err){console.warn('Yearbook honors not rendered',err);}}};
})();
