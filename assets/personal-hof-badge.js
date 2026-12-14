/* Shared personal Museum badge; exact sport ID and player name must both match. */
(()=>{
"use strict";
const sport=location.pathname.split("/").filter(Boolean).slice(-2,-1)[0],id=new URLSearchParams(location.search).get("id");
const member=(window.CAMuseumMembers||[]).find(m=>m.profileIds?.[sport]===id);
if(!member)return;
const norm=s=>String(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const selector={nba:".hero",college:".hero","college-women":".hero",nfl:".player-hero",cfb:".player-hero",mlb:".mlb-profile-hero.mlb-profile-head",milb:".mlb-profile-hero","college-baseball":".cb-profile-hero",soccer:".soccer-profile-head","college-soccer":".soccer-profile-head","college-women-soccer":".soccer-profile-head","college-volleyball":".soccer-profile-head",nhl:".nhl-player-hero"}[sport];
if(!selector)return;
function apply(){
 const hero=document.querySelector(selector),name=hero?.querySelector("h1");
 if(!hero||!name||norm(name.textContent)!==norm(member.name)||hero.querySelector("#personalHofBadge"))return;
 const a=document.createElement("a");
 a.id="personalHofBadge";a.className="ca-personal-hof";a.href="../museum/index.html?player="+encodeURIComponent(member.slug)+"#exhibit";
 a.title="Courtside Archive Hall of Fame · Inducted "+member.inductedOn;
 a.setAttribute("aria-label","Courtside Archive personal Hall of Fame exhibit");
 a.innerHTML='<span aria-hidden="true" class="ca-personal-hof-star">★</span><span><small>COURTSIDE ARCHIVE</small><strong>HALL OF FAME</strong></span><span aria-hidden="true">↗</span>';
 hero.classList.add("ca-personal-hof-member");hero.prepend(a);
}
apply();
new MutationObserver(apply).observe(document.querySelector("main")||document.body,{childList:true,subtree:true,characterData:true});
})();
