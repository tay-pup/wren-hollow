// The school campus along Pontaluna and 6th Ave (Wren Hollow High, the middle school,
// the elementary, the stadium and the bus garage): the things import.mjs leaves out
// (sports pitches, parking lots and their aisles, fences, bleachers, the playground),
// from OpenStreetMap (ODbL; credited in docs/world/CITY.md), in game metres.
// One-time, no packages:
//
//   node tools/map/campus.mjs
//
// Writes assets/map/fruitport/campus.json:
//   pitches   [{ sport, pts }]      baseball, softball, american_football, soccer, tennis, ...
//   parking   [{ pts }]             lot outlines
//   aisles    [{ pts }]             parking aisles (stall rows go along both sides)
//   fences    [{ pts }]
//   bleachers [{ pts }]
//   play      [{ pts }]             playgrounds
// The school buildings themselves come from map.json, like every other building;
// world/regions/campus.js builds the campus from both.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../../assets/map/fruitport/campus.json');
const LAT0 = 43.12875, LON0 = -86.15942;
const M_LAT = 111070, M_LON = 111320 * Math.cos(LAT0 * Math.PI / 180);   // as import.mjs
const BBOX = '43.1265,-86.1745,43.1345,-86.1585';

const q = `[out:json][timeout:60];(
  way(${BBOX})["leisure"~"pitch|bleachers|playground|track"];
  way(${BBOX})["amenity"="parking"];
  way(${BBOX})["service"="parking_aisle"];
  way(${BBOX})["barrier"="fence"];
);out tags geom;`;
const r = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST', body: 'data=' + encodeURIComponent(q),
  headers: { 'User-Agent': 'wren-hollow-map/1.0', 'Content-Type': 'application/x-www-form-urlencoded' },
});
if (!r.ok) throw new Error(`overpass HTTP ${r.status}`);
const j = await r.json();

const local = (g) => [+((g.lon - LON0) * M_LON).toFixed(2), +(-(g.lat - LAT0) * M_LAT).toFixed(2)];
const out = { source: 'OpenStreetMap contributors (ODbL), ' + new Date().toISOString().slice(0, 10), pitches: [], parking: [], aisles: [], fences: [], bleachers: [], play: [] };
for (const e of j.elements) {
  if (!e.geometry) continue;
  const t = e.tags || {}, pts = e.geometry.map(local);
  if (t.leisure === 'pitch' || t.leisure === 'track') out.pitches.push({ sport: t.sport || t.leisure, pts });
  else if (t.leisure === 'bleachers') out.bleachers.push({ pts });
  else if (t.leisure === 'playground') out.play.push({ pts });
  else if (t.amenity === 'parking') out.parking.push({ pts });
  else if (t.service === 'parking_aisle') out.aisles.push({ pts });
  else if (t.barrier === 'fence') out.fences.push({ pts });
}
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(Object.entries(out).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${v.length}`).join(', '), '->', OUT);
