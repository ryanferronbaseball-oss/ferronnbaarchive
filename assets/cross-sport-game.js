/* Game-detail presentation layer. Never substitutes game data or changes original renderers. */
(()=>{'use strict';
 const root=document.querySelector('main');if(!root)return;
 const selectQuery='#gameSelect,#cb-game-select,#nhl-game-select,#vbGameSelect';
 const node=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!=null)e.textContent=t;return e};
 const games=select=>[...select.options].filter(o=>o.value&&o.value!=='Loading games…'&&!o.disabled);
 function navigation(){
  const select=root.querySelector(selectQuery);if(!select)return;
  let nav=select.closest('.ca-detail-nav');
  if(!nav){
   if(select.closest('.nba-game-navigation'))return;
   const toolbar=select.closest('.toolbar,.soccer-filters,.nhl-game-toolbar,.selector')||select.parentElement;
   if(!toolbar||toolbar===root||toolbar===select)return;
   nav=node('div','ca-detail-nav');
   const prev=node('button','ca-detail-step','← Previous'),next=node('button','ca-detail-step','Next →'),pos=node('span','ca-detail-position');
   prev.type=next.type='button';prev.setAttribute('aria-label','Previous attended game');next.setAttribute('aria-label','Next attended game');pos.setAttribute('aria-live','polite');
   toolbar.before(nav);toolbar.classList.add('ca-detail-select');toolbar.append(pos);nav.append(prev,toolbar,next);
   for(const [button,delta] of [[prev,-1],[next,1]])button.addEventListener('click',()=>{
    const items=games(select),index=items.findIndex(o=>o.value===select.value);
    const target=items[index<0?0:index+delta];if(!target)return;
    select.value=target.value;select.dispatchEvent(new Event('change',{bubbles:true}));sync();
   });
   select.addEventListener('change',()=>queueMicrotask(sync));
  }
  const items=games(select),index=items.findIndex(o=>o.value===select.value),buttons=nav.querySelectorAll('.ca-detail-step'),pos=nav.querySelector('.ca-detail-position');
  if(buttons.length!==2||!pos)return;
  const text=index>=0?(index+1)+' / '+items.length:items.length?items.length+' games':'—';
  if(pos.textContent!==text)pos.textContent=text;
  buttons[0].disabled=index<=0;buttons[1].disabled=!items.length||index>=items.length-1;
 }
 function tables(){
  for(const table of root.querySelectorAll('table')){
   if(table.classList.contains('ca-detail-player-table'))continue;
   const first=table.querySelector('thead tr th:first-child')||table.querySelector('tr th:first-child');
   if(!first||!/^(?:player(?: name)?|name|batter|pitcher|hitter|skater|goalie|goalkeeper|athlete)$/i.test(first.textContent.trim()))continue;
   // Some sources have no explicit wrapper; add one without touching cells or order.
   if(!table.closest('.table-wrap,.table-scroll,.nhl-table-wrap,.scroll,.impact-scroll,.ca-detail-table-wrap,.vb-box-scroll')){
    const wrap=node('div','ca-detail-table-wrap');table.before(wrap);wrap.append(table);
   }
   table.classList.add('ca-detail-player-table');
  }
 }
 function awards(){
  for(const section of root.querySelectorAll('section')){
   const h=section.querySelector(':scope > h2');if(h&&/^player(?:s)? of the (?:game|match)$/i.test(h.textContent.trim())&&!section.classList.contains('ca-detail-award'))section.classList.add('ca-detail-award');
  }
 }
 function sync(){navigation();tables();awards()}
 let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;sync()})});
 observer.observe(root,{childList:true,subtree:true});sync();
})();
