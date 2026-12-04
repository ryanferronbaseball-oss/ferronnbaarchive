import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(read(p));
const a=json('wnba/data/archive.json'),d=json('venues/data/venues.json');
const g=a.games.find(g=>String(g.id)==='400864552'),link='../wnba/game.html?id='+g.id;
assert.equal(a.import_status,'verified');
const venues=d.venues.filter(v=>v.games.some(x=>x.url===link));
assert.equal(venues.length,1);
const v=venues[0],row=v.games.find(x=>x.url===link);
assert.equal(v.id,'venue-0078');assert.ok(v.sports.includes('NBA')&&v.sports.includes('WNBA'));
assert.equal(v.visits,v.games.length);assert.equal(row.date,g.date);assert.equal(row.awayScore,g.away_score);assert.equal(row.homeScore,g.home_score);
assert.equal(d.venueCount,d.venues.length);assert.equal(d.mappedGames,d.venues.reduce((n,v)=>n+v.games.length,0));
assert.equal(new Set(d.venues.map(v=>v.id)).size,d.venueCount);
for(const p of ['assets/attendance-calendar.js','assets/milestones.js','yearbook/yearbook.js']){const s=read(p);assert.ok(s.includes('wnba/data/archive.json'),p);assert.ok(s.includes('wnba/game.html?id='),p);assert.ok(s.includes("import_status==='verified'"),p);}
assert.ok(read('assets/venue-map.js').includes("'WNBA'"));assert.ok(read('venues/venues.js').includes("'WNBA':'../wnba/'"));
assert.ok(read('index.html').includes('id="venueGameCount">'+d.mappedGames));
assert.ok(read('index.html').includes('id="venueCount">'+d.venueCount));
assert.ok(read('index.html').includes('id="venueSportCount">'+new Set(d.venues.flatMap(v=>v.sports||[v.sport])).size));
console.log('PASS: WNBA game linked to existing Phoenix arena; '+d.venueCount+' venues, '+d.mappedGames+' mapped games; all four archive-wide source paths present.');
