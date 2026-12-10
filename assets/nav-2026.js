/* Phones: section menus scroll sideways; bring the current page's link into view. */
(()=>{"use strict";
 const run=()=>{
  if(!window.matchMedia("(max-width:700px)").matches)return;
  for(const nav of document.querySelectorAll("nav.ca-nav,nav.archive-nav,nav.collection-nav,nav.collection-local-nav,nav.insights-jump,nav.fr-jump,header.head>nav,.nhl-topbar>nav")){
   if(nav.scrollWidth<=nav.clientWidth)continue;
   const here=location.pathname.split("/").pop()||"index.html";
   const active=nav.querySelector("a.active,a[aria-current]")||[...nav.querySelectorAll("a[href]")].find(a=>(a.getAttribute("href")||"").split(/[?#]/)[0].split("/").pop()===here);
   if(!active)continue;
   const left=active.offsetLeft-nav.offsetLeft-12;
   if(left>0)nav.scrollLeft=left;
  }
 };
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(run,0));else setTimeout(run,0);
 window.addEventListener("load",run,{once:true});
})();
