/* Single source of truth for personal Museum induction membership.
   Sport-specific profile identifiers are verified against the archive's player box scores. */
(function(root){
"use strict";
const profileIds={
  "Eric Williams Jr.": {
    "college": "espn:4278490"
  },
  "Lamont Butler": {
    "college": "espn:4433183"
  },
  "Kobe Bryant": {
    "nba": "espn:110"
  },
  "Chris Paul": {
    "nba": "espn:2779"
  },
  "Blake Griffin": {
    "nba": "espn:3989"
  },
  "Elton Brand": {
    "nba": "espn:91"
  },
  "Isaiah Pineiro": {
    "college": "espn:3906571"
  },
  "Collin Welp": {
    "college": "espn:4279073"
  },
  "Chase Headley": {
    "mlb": "452104"
  },
  "Matt Kemp": {
    "mlb": "461314"
  },
  "Jered Weaver": {
    "mlb": "450308"
  },
  "Caleb Ricketts": {
    "college-baseball": "cb-san-diego-caleb-ricketts"
  },
  "Kevin Sim": {
    "college-baseball": "cb-san-diego-kevin-sim",
    "milb": "691726"
  },
  "Thomas Luevano": {
    "college-baseball": "cb-san-diego-thomas-luevano"
  },
  "Conner Thurman": {
    "college-baseball": "cb-san-diego-conner-thurman"
  },
  "Frank Gore": {
    "nfl": "8479"
  },
  "Anthony Lawrence": {
    "cfb": "cfb-usd-anthony-lawrence"
  },
  "Michael Bandy": {
    "cfb": "cfb-usd-michael-bandy"
  },
  "Miguel Berry": {
    "college-soccer": "miguel-berry"
  },
  "Lexi Sun": {
    "college-volleyball": "lexi-sun"
  }
};
root.CAMuseumMembers=[
 ['Kobe Bryant','Basketball','2026-10-15'],['Chris Paul','Basketball','2026-10-15'],['Blake Griffin','Basketball','2026-10-15'],['Elton Brand','Basketball','2026-10-15'],['Isaiah Pineiro','Basketball','2026-10-15'],['Collin Welp','Basketball','2026-10-15'],['Lamont Butler','Basketball','2026-12-04'],['Eric Williams Jr.','Basketball','2026-12-04'],
 ['Chase Headley','Baseball','2026-10-15'],['Matt Kemp','Baseball','2026-10-15'],['Jered Weaver','Baseball','2026-10-15'],['Caleb Ricketts','Baseball','2026-10-15'],['Kevin Sim','Baseball','2026-10-15'],['Thomas Luevano','Baseball','2026-10-15'],['Conner Thurman','Baseball','2026-10-15'],
 ['Frank Gore','Football','2026-10-15'],['Anthony Lawrence','Football','2026-10-15'],['Michael Bandy','Football','2026-10-15'],['Miguel Berry','Soccer','2025-11-28'],['Lexi Sun','Volleyball','2025-11-28']
].map(([name,sport,inductedOn])=>({name,sport,inductedOn,founding:inductedOn==='2026-10-15',slug:name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')})).sort((a,b)=>a.inductedOn.localeCompare(b.inductedOn)).map(member=>Object.freeze({...member,nbaPlayerId:profileIds[member.name]?.nba||null,profileIds:Object.freeze(profileIds[member.name]||{})}));
Object.freeze(root.CAMuseumMembers);
})(globalThis);
