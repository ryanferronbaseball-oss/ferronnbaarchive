/* Single source of truth for personal Museum induction membership.
   NBA profile identifiers are verified against the archive's player box scores. */
(function(root){
"use strict";
const nbaIds={"Kobe Bryant":"espn:110","Chris Paul":"espn:2779","Blake Griffin":"espn:3989","Elton Brand":"espn:91"};
root.CAMuseumMembers=[
 ['Kobe Bryant','Basketball','2026-10-15'],['Chris Paul','Basketball','2026-10-15'],['Blake Griffin','Basketball','2026-10-15'],['Elton Brand','Basketball','2026-10-15'],['Isaiah Pineiro','Basketball','2026-10-15'],['Collin Welp','Basketball','2026-10-15'],
 ['Chase Headley','Baseball','2026-10-15'],['Matt Kemp','Baseball','2026-10-15'],['Jered Weaver','Baseball','2026-10-15'],['Caleb Ricketts','Baseball','2026-10-15'],['Kevin Sim','Baseball','2026-10-15'],['Thomas Luevano','Baseball','2026-10-15'],['Conner Thurman','Baseball','2026-10-15'],
 ['Frank Gore','Football','2026-10-15'],['Anthony Lawrence','Football','2026-10-15'],['Michael Bandy','Football','2026-10-15'],['Miguel Berry','Soccer','2025-11-28'],['Lexi Sun','Volleyball','2025-11-28']
].map(([name,sport,inductedOn])=>({name,sport,inductedOn,founding:inductedOn==='2026-10-15',slug:name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')})).sort((a,b)=>a.inductedOn.localeCompare(b.inductedOn)).map(member=>Object.freeze({...member,nbaPlayerId:nbaIds[member.name]||null}));
Object.freeze(root.CAMuseumMembers);
})(globalThis);
