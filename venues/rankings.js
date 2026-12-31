/* Stadium Rankings page. Order comes from data/rankings.json; venue facts from data/venues.json. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
 const TAGS=['Atmosphere','Architecture and views','Seats and sightlines','Food','History','Uniqueness','Parking and access','Surrounding area'];
 const get=f=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(f);return r.json()});
 const sportsOf=v=>Array.isArray(v.sports)&&v.sports.length?v.sports:[v.sport];
 Promise.all([get('./data/rankings.json'),get('./data/venues.json'),get('./data/photos.json').catch(()=>({photos:{}}))]).then(([R,data,P])=>{
  const by=new Map(data.venues.map(v=>[v.id,v])),photos=P.photos||{},same=R.sameVenue||{};
  const visits=id=>by.get(id).visits+Object.keys(same).filter(k=>same[k]===id&&by.has(k)).reduce((n,k)=>n+by.get(k).visits,0);
  let rank=0;
  const tiers=(R.tiers||[]).map(t=>({name:t.name,rows:t.venues.filter(x=>by.has(x.id)).map(x=>({...x,v:by.get(x.id),rank:++rank,visits:visits(x.id)}))})).filter(t=>t.rows.length);
  if(!rank){$('rankStatus').textContent='The rankings are being put together. Check back soon.';return}
  $('rankTools').hidden=false;
  for(const s of [...new Set(tiers.flatMap(t=>t.rows.flatMap(r=>sportsOf(r.v))))].sort()){const o=el('option','',s);o.value=s;$('rankSport').append(o)}
  function row(r){
   const li=el('li',r.rank===1&&photos[r.id]?.file?'sr-first':''),a=el('a','sr-row');a.href='./venue.html?id='+encodeURIComponent(r.id);
   const pic=el('div','sr-pic'),p=photos[r.id];
   if(p&&p.file){const i=el('img');i.src='./photos/'+encodeURIComponent(p.file)+'?v=2';i.alt=p.alt||r.v.name;i.loading='lazy';i.decoding='async';pic.append(i)}
   else{pic.textContent=String(r.v.firstVisit).slice(0,4);pic.title='First visit '+pic.textContent}
   const text=el('div','sr-text');text.append(el('strong','',r.v.name),el('span','',r.v.city+' · '+sportsOf(r.v).join(', ')));
   if(r.note)text.append(el('p','',r.note));
   if(r.tags&&r.tags.length)text.append(el('span','sr-tags',TAGS.filter(t=>r.tags.includes(t)).join(' · ')));
   a.append(el('div','sr-rank',r.rank),pic,text,el('div','sr-visits',r.visits+(r.visits===1?' game':' games')));li.append(a);return li;
  }
  function draw(){
   const q=$('rankSearch').value.trim().toLowerCase(),s=$('rankSport').value;let n=0;
   $('rankList').replaceChildren(...tiers.map(t=>{
    const rows=t.rows.filter(r=>(!s||sportsOf(r.v).includes(s))&&(!q||(r.v.name+' '+r.v.city).toLowerCase().includes(q)));n+=rows.length;
    if(!rows.length)return '';
    const sec=el('section','sr-tier'),h=el('h2','',t.name),ol=el('ol');h.append(el('small','',rows.length+(rows.length===1?' venue':' venues')));ol.append(...rows.map(row));sec.append(h,ol);return sec;
   }));
   $('rankStatus').textContent=n===rank?rank+' venues ranked':n?'Showing '+n+' of '+rank+', with overall ranks':'No ranked venues match this search.';
  }
  $('rankSearch').addEventListener('input',draw);$('rankSport').addEventListener('change',draw);draw();
 }).catch(()=>{$('rankStatus').textContent='The rankings are temporarily unavailable.'});
})();
