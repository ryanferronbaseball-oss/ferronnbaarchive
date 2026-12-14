/* Reusable, overview-only enhancement; original sport renderers remain authoritative. */
(()=>{'use strict';
 const configs={
  mlb:{title:'A lifetime at the ballpark.',file:'attendance.json',id:'attendance_id'},
  milb:{title:'The road to the majors, witnessed.',file:'games.json'},
  'college-baseball':{title:'College baseball, witnessed.',file:'games.json'},
  nfl:{title:'Football, witnessed.',file:'games.json'},
  cfb:{title:'College football, witnessed.',file:'games.json'},
  soccer:{title:'The beautiful game, witnessed.',file:'matches.json'},
  'college-soccer':{title:'College soccer, witnessed.',file:'matches.json'},
  'college-women-soccer':{title:'Women’s college soccer, witnessed.',file:'matches.json'},
  nhl:{title:'Hockey, witnessed.',file:'games.json'},
  'college-volleyball':{title:'College volleyball, witnessed.',file:'matches.json'}
 };
 const dir=document.body.dataset.overviewSport,cfg=configs[dir];if(!cfg)return;
 const $=(q,r=document)=>r.querySelector(q);
 const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 const json=async path=>{const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error(path);return r.json()};
 const gamesPromise=json('./data/'+cfg.file).then(rows=>Array.isArray(rows)?rows.filter(g=>g&&(dir!=='college-baseball'||g.verification!=='attendance_only')&&/^\d{4}-\d{2}-\d{2}$/.test(g.date)).sort((a,b)=>b.date.localeCompare(a.date)):[]).catch(()=>[]);
 const photosPromise=json('./data/game_photos.json').catch(()=>({}));
 const id=g=>String(g[cfg.id||'id']??'');
 const url=g=>id(g)?'./game.html?id='+encodeURIComponent(id(g)):'./game.html';
 const teams=g=>[g.away||g.away_team||'Away',g.home||g.home_team||'Home'];
 const matchup=g=>teams(g).join(' vs. ');
 const score=g=>g.away_score!=null&&g.home_score!=null&&g.away_score!==''&&g.home_score!==''?g.away_score+' – '+g.home_score:'';
 const date=g=>new Date(g.date+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
 const photo=(g,photos)=>{const p=photos?.[id(g)];return (Array.isArray(p)?p:[p]).find(x=>typeof x==='string'&&/^\.\/assets\/game-photos\/[a-zA-Z0-9._-]+\.(?:jpe?g|png|webp)$/i.test(x))};
 const anchor=(label,href)=>{const a=node('a','',label);a.href=href;return a};
 function gallery(gallery,games,photos){
  const image=node('img'),fallback=node('div','ca-overview-fallback'),cap=node('span','ca-overview-caption','From the personal attendance archive'),link=anchor('','./game.html');link.className='ca-overview-photo';
  image.hidden=true;image.alt='';link.append(image,fallback,cap);gallery.append(link);
  const controls=node('div','ca-overview-controls'),prev=node('button','','←'),next=node('button','','→'),pos=node('span','','—');prev.type=next.type='button';prev.setAttribute('aria-label','Previous archived game');next.setAttribute('aria-label','Next archived game');pos.setAttribute('aria-live','polite');controls.append(prev,pos,next);gallery.append(controls);
  const slides=window.CACoverRotation.slides(games,g=>photo(g,photos));let index=0;
  function draw(){
   const g=slides[index];image.hidden=true;fallback.hidden=false;fallback.replaceChildren();
   if(!g){fallback.append(node('small','','PERSONAL ATTENDANCE'),node('strong','','Explore the archive'));pos.textContent='No games available';prev.disabled=next.disabled=true;return}
   const p=photo(g,photos),t=teams(g);fallback.append(node('small','','ATTENDED GAME · '+date(g)),node('strong','',t[0]),node('span','',score(g)||'VS'),node('strong','',t[1]));
   link.href=url(g);cap.textContent=date(g)+' · '+matchup(g)+(p?'':' · Matchup card');pos.textContent=(index+1)+' / '+slides.length;prev.disabled=next.disabled=slides.length<2;
   if(p){image.onload=()=>{image.hidden=false;fallback.hidden=true};image.onerror=()=>{image.hidden=true;fallback.hidden=false;cap.textContent=date(g)+' · '+matchup(g)+' · Matchup card'};image.alt=matchup(g)+' · '+date(g);image.src=p}else{image.onload=image.onerror=null;image.removeAttribute('src')}
  }
  const advance=d=>{if(slides.length){index=(index+d+slides.length)%slides.length;draw()}};prev.addEventListener('click',()=>advance(-1));next.addEventListener('click',()=>advance(1));draw();window.CACoverRotation.rotate({gallery,controls,prev,next,count:()=>slides.length,advance,position:pos});
 }
 function decorateRecent(root,games,photos){
  let headings=[...root.querySelectorAll('h2,h3')];const heading=headings.find(h=>/^(recently attended(?: games)?|recent matches|games attended|latest games attended|most recent games|recent games)$/i.test(h.textContent.trim()));
  if(!heading)return;
  let container=heading.closest('.section-heading,.nhl-overview-section-heading')||heading.parentElement;
  let grid=container.nextElementSibling;
  if(!grid?.matches('.game-grid,.nhl-overview-game-grid,.nhl-overview-games'))grid=container.querySelector('.game-grid,.nhl-overview-game-grid,.nhl-overview-games')||container.parentElement.querySelector('.game-grid,.nhl-overview-game-grid,.nhl-overview-games');
  if(!grid)return;
  grid.classList.add('ca-overview-recent');heading.textContent=dir.includes('soccer')||dir==='college-volleyball'?'Latest matches attended':'Latest games attended';
  if(!grid.id)grid.id='ca-latest-games';
  const cards=[...grid.children].filter(c=>c.querySelector('a[href*="game.html?id="]'));if(!cards.length)return;
  const map=new Map(cards.map(c=>{const a=c.querySelector('a[href*="game.html?id="]');return [new URL(a.href,location.href).searchParams.get('id'),c]}));
  // Preserve original card markup and any sport-specific fields. Only trim and order known recent cards.
  const matched=games.map(g=>({g,c:map.get(id(g))})).filter(x=>x.c);
  if(matched.length){for(const {g,c} of matched.slice(0,3)){grid.append(c);const p=photo(g,photos);if(p&&!c.querySelector('img:not([src*="logo"])')){const a=anchor('',url(g)),img=node('img');a.className='ca-recent-img';img.src=p;img.alt=matchup(g);img.loading='lazy';img.onerror=()=>a.remove();a.append(img);c.prepend(a)}}const keep=new Set(matched.slice(0,3).map(x=>x.c));cards.forEach(c=>c.hidden=!keep.has(c))}
  else cards.forEach((c,i)=>c.hidden=i>=3);
 }
 function enhance(){
  const root=$('#app')||$('main'),h1=$('h1',root);if(!h1||!root||root.querySelector('.ca-overview-cover'))return false;
  const parent=h1.parentElement,lead=parent.querySelector('.lead,.nhl-overview-lead'),eyebrow=parent.querySelector('.eyebrow,.nhl-overview-eyebrow');
  if(!lead||!eyebrow)return false;
  const cover=node('section','ca-overview-cover'),copy=node('div','ca-overview-copy'),g=node('div','ca-overview-gallery');
  h1.before(cover);copy.append(eyebrow,h1,lead);h1.textContent=cfg.title;const actions=node('div','ca-overview-actions');actions.append(anchor('Explore games ↗','./game.html'),anchor('Player leaderboards ↗','./stats.html'));copy.append(actions);cover.append(copy,g);
  const totals=root.querySelector('.metrics,.stats,.nhl-overview-metrics');if(totals)totals.classList.add('ca-overview-totals');
  const coverage=node('div','ca-overview-coverage');if(totals)totals.after(coverage);
  Promise.all([gamesPromise,photosPromise]).then(([games,photos])=>{
   gallery(g,games,photos);decorateRecent(root,games,photos);
   const years=[...new Set(games.map(x=>x.date.slice(0,4)))].sort();if(years.length){const range=years.length===1?years[0]:years[0]+' — '+years.at(-1);coverage.append(node('span','',range+' · '+years.length+' calendar '+(years.length===1?'year':'years')),node('span','','Personal attendance statistics'),anchor('Explore records ↗','./records.html'))}
  });
  return true;
 }
 function start(){if(enhance())return;const root=$('#app')||$('main');if(!root)return;const observer=new MutationObserver(()=>{if(enhance())observer.disconnect()});observer.observe(root,{childList:true,subtree:true})}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
