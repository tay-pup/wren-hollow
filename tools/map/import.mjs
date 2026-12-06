// Fruitport map importer (docs/world/CITY.md). One-time node script, no packages.
//
//   node tools/map/import.mjs
//
// Reads tools/map/source/ (gitignored raw data: the Overpass OSM extract and the
// USGS 3DEP GeoTIFF) and writes the game's map to assets/map/fruitport/:
//
//   height.bin   Int16, decimetres relative to the start point's ground, on a
//                square grid of CELL metres (row-major, north row first)
//   cover.bin    Uint8 per cell on the same grid: the NLCD 2021 land-cover class
//                (11 water, 21-24 developed, 41 deciduous, 42 evergreen, 43 mixed
//                forest, 52 shrub, 71 grass, 81-82 farm, 90 woody wetland, 95 marsh),
//                with OSM's sharper water outlines burned in as 11
//   map.json     roads, buildings, water and land-use outlines and places, all in
//                game metres (x east, z south, origin 211 5th Ave), plus the grid
//                header for the two .bin files
//
// Geometry comes only from OSM (ODbL, "© OpenStreetMap contributors") and
// USGS 3DEP, and land cover only from the USGS NLCD (public domain). Business names are dropped here: places keep their kind, never a
// real brand (CITY.md rules).

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SRC = path.join(HERE, 'source');
const OUT = path.join(ROOT, 'assets/map/fruitport');

// The start point: 211 5th Ave, Fruitport (Nominatim, OSM way 17909607).
const LAT0 = 43.12875, LON0 = -86.15942;
const M_LAT = 111070;                                   // metres per degree of latitude here
const M_LON = 111320 * Math.cos(LAT0 * Math.PI / 180);  // metres per degree of longitude here
const CELL = 10;                                        // raster cell size, metres

const toX = (lon) => (lon - LON0) * M_LON;
const toZ = (lat) => -(lat - LAT0) * M_LAT;
const r1 = (v) => Math.round(v * 10) / 10;               // keep decimetres in the JSON

// ---- the DEM (uncompressed, tiled float32 GeoTIFF, EPSG:4326) --------------------
function readDEM(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 2) !== 'II') throw new Error('expected a little-endian TIFF');
  const u16 = (o) => b.readUInt16LE(o), u32 = (o) => b.readUInt32LE(o);
  const tags = {};
  const ifd = u32(4), n = u16(ifd);
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
    const size = { 3: 2, 4: 4, 12: 8 }[type] || 1;
    const at = cnt * size > 4 ? u32(e + 8) : e + 8;
    const read = (k) => type === 3 ? u16(at + k * 2) : type === 4 ? u32(at + k * 4) : type === 12 ? b.readDoubleLE(at + k * 8) : b[at + k];
    tags[tag] = cnt === 1 ? read(0) : Array.from({ length: cnt }, (_, k) => read(k));
  }
  if (tags[259] !== 1 || tags[258] !== 32 || tags[339] !== 3) throw new Error('expected uncompressed float32');
  const W = tags[256], H = tags[257], TW = tags[322], TH = tags[323];
  const offs = [].concat(tags[324]);
  const across = Math.ceil(W / TW);
  const data = new Float32Array(W * H);
  offs.forEach((off, t) => {
    const tx = (t % across) * TW, ty = Math.floor(t / across) * TH;
    for (let y = 0; y < TH && ty + y < H; y++) {
      for (let x = 0; x < TW && tx + x < W; x++) data[(ty + y) * W + tx + x] = b.readFloatLE(off + (y * TW + x) * 4);
    }
  });
  const [sx, sy] = tags[33550], tie = tags[33922];
  return { W, H, data, lon0: tie[3], lat0: tie[4], sx, sy };
}

// NLCD land cover, as MRLC's WCS serves it: big-endian, 8-bit palette, tiled,
// reprojected to EPSG:4326 with a ModelTransformation tag.
function readNLCD(file) {
  const b = fs.readFileSync(file);
  const be = b.toString('ascii', 0, 2) === 'MM';
  const u16 = (o) => be ? b.readUInt16BE(o) : b.readUInt16LE(o), u32 = (o) => be ? b.readUInt32BE(o) : b.readUInt32LE(o);
  const f64 = (o) => be ? b.readDoubleBE(o) : b.readDoubleLE(o);
  const tags = {};
  const ifd = u32(4), n = u16(ifd);
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12, tag = u16(e), type = u16(e + 2), cnt = u32(e + 4);
    const size = { 3: 2, 4: 4, 12: 8 }[type] || 1;
    const at = cnt * size > 4 ? u32(e + 8) : e + 8;
    const read = (k) => type === 3 ? u16(at + k * 2) : type === 4 ? u32(at + k * 4) : type === 12 ? f64(at + k * 8) : b[at + k];
    tags[tag] = cnt === 1 ? read(0) : Array.from({ length: Math.min(cnt, 64) }, (_, k) => read(k));
  }
  if (tags[259] !== 1 || tags[258] !== 8) throw new Error('expected uncompressed 8-bit land cover');
  const W = tags[256], H = tags[257], TW = tags[322], TH = tags[323];
  const offs = [].concat(tags[324]);
  const across = Math.ceil(W / TW);
  const data = new Uint8Array(W * H);
  offs.forEach((off, t) => {
    const tx = (t % across) * TW, ty = Math.floor(t / across) * TH;
    for (let y = 0; y < TH && ty + y < H; y++) for (let x = 0; x < TW && tx + x < W; x++) data[(ty + y) * W + tx + x] = b[off + y * TW + x];
  });
  const m = tags[34264];
  return { W, H, data, lon0: m[3], sx: m[0], lat0: m[7], sy: -m[5] };
}
const coverAt = (c, lon, lat) => {
  const x = Math.floor((lon - c.lon0) / c.sx), y = Math.floor((c.lat0 - lat) / c.sy);
  return x < 0 || y < 0 || x >= c.W || y >= c.H ? 0 : c.data[y * c.W + x];
};

function demAt(d, lon, lat) {
  const fx = (lon - d.lon0) / d.sx - 0.5, fy = (d.lat0 - lat) / d.sy - 0.5;
  const x0 = Math.max(0, Math.min(d.W - 2, Math.floor(fx))), y0 = Math.max(0, Math.min(d.H - 2, Math.floor(fy)));
  const tx = Math.min(1, Math.max(0, fx - x0)), ty = Math.min(1, Math.max(0, fy - y0));
  const g = (x, y) => { const v = d.data[y * d.W + x]; return v > -1000 ? v : NaN; };
  const a = g(x0, y0), b = g(x0 + 1, y0), c = g(x0, y0 + 1), e = g(x0 + 1, y0 + 1);
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + e * tx) * ty;
}

// ---- OSM ----------------------------------------------------------------------------
// Several extracts (the main box and the south strip) merged, each element once.
function readOSM(files) {
  const nodes = new Map(), ways = new Map(), relMap = new Map();
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    for (const e of JSON.parse(fs.readFileSync(file, 'utf8')).elements) {
      if (e.type === 'node') nodes.set(e.id, e);
      else if (e.type === 'way') ways.set(e.id, e);
      else relMap.set(e.id, e);
    }
  }
  return { nodes, ways, rels: [...relMap.values()] };
}

const wayPts = (osm, w) => w.nodes.map((id) => osm.nodes.get(id)).filter(Boolean).map((n) => [r1(toX(n.lon)), r1(toZ(n.lat))]);

// Join a relation's outer (or inner) member ways into closed rings.
function rings(osm, rel, role) {
  const segs = rel.members.filter((m) => m.type === 'way' && (m.role || 'outer') === role)
    .map((m) => osm.ways.get(m.ref)).filter(Boolean).map((w) => w.nodes.slice());
  const out = [];
  while (segs.length) {
    let ring = segs.shift();
    let grew = true;
    while (ring[0] !== ring[ring.length - 1] && grew) {
      grew = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], end = ring[ring.length - 1];
        if (s[0] === end) ring = ring.concat(s.slice(1));
        else if (s[s.length - 1] === end) ring = ring.concat(s.slice(0, -1).reverse());
        else if (s[s.length - 1] === ring[0]) ring = s.concat(ring.slice(1));
        else if (s[0] === ring[0]) ring = s.slice().reverse().concat(ring.slice(1));
        else continue;
        segs.splice(i, 1); grew = true; break;
      }
    }
    // A ring the extract cut off at the box edge stays open; close it straight across.
    const pts = ring.map((id) => osm.nodes.get(id)).filter(Boolean).map((n) => [r1(toX(n.lon)), r1(toZ(n.lat))]);
    if (pts.length > 2) out.push(pts);
  }
  return out;
}

// ---- classify -------------------------------------------------------------------------
const ROAD = {
  motorway: { w: 11, kind: 'highway' }, motorway_link: { w: 6, kind: 'ramp' },
  trunk: { w: 10, kind: 'highway' }, trunk_link: { w: 6, kind: 'ramp' },
  primary: { w: 9, kind: 'main' }, primary_link: { w: 6, kind: 'ramp' },
  secondary: { w: 8, kind: 'main' }, secondary_link: { w: 6, kind: 'ramp' },
  tertiary: { w: 7.5, kind: 'street' }, tertiary_link: { w: 6, kind: 'ramp' },
  unclassified: { w: 6.5, kind: 'street' }, residential: { w: 6.5, kind: 'street' },
  living_street: { w: 5.5, kind: 'street' }, service: { w: 4, kind: 'drive' },
  track: { w: 3, kind: 'track' }, path: { w: 1.5, kind: 'path' }, footway: { w: 1.6, kind: 'path' },
  cycleway: { w: 2, kind: 'path' }, pedestrian: { w: 4, kind: 'path' }, steps: { w: 1.5, kind: 'path' },
};
const WATER = (t) => t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.landuse === 'basin';
const FOREST = (t) => t.landuse === 'forest' || t.natural === 'wood';
const PLACE_KIND = (t) => {
  if (t.amenity === 'school') return 'school';
  if (t.amenity === 'place_of_worship') return 'church';
  if (t.amenity === 'police') return 'police';
  if (t.amenity === 'fire_station') return 'fire';
  if (t.amenity === 'library') return 'library';
  if (t.amenity === 'fuel') return 'gas';
  if (t.amenity === 'post_office') return 'post';
  if (t.amenity === 'restaurant' || t.amenity === 'fast_food' || t.amenity === 'cafe') return 'food';
  if (t.amenity === 'hospital' || t.amenity === 'clinic') return 'medical';
  if (t.amenity === 'bank') return 'bank';
  if (t.shop === 'convenience') return 'store';
  if (t.shop === 'supermarket') return 'grocery';
  if (t.shop) return 'shop';
  if (t.leisure === 'park') return 'park';
  if (t.amenity === 'parking') return null;
  return t.amenity ? 'civic' : null;
};
// The places CITY.md names: kept with a game-side id (never the real name).
const NAMED = [
  { id: 'start', lat: 43.12875, lon: -86.15942, kind: 'home' },
  { id: 'high_school', osm: 31006585, kind: 'school' },
  { id: 'calvary', osm: 1011031652, kind: 'church' },
  { id: 'middle_school', osm: 31002004, kind: 'school' },
  { id: 'elementary', osm: 31001590, kind: 'school' },
  { id: 'pomona_park', lat: 43.12231, lon: -86.15624, kind: 'park' },
  { id: 'library', lat: 43.12417, lon: -86.15575, kind: 'library' },
  { id: 'gas_village_a', lat: 43.13536, lon: -86.15560, kind: 'gas' },
  { id: 'gas_village_b', lat: 43.13480, lon: -86.15490, kind: 'gas' },
  { id: 'gas_main', lat: 43.12877, lon: -86.15493, kind: 'gas' },
  { id: 'gas_north', lat: 43.19013, lon: -86.16411, kind: 'gas' },
  { id: 'farr_park', lat: 43.13768, lon: -86.14224, kind: 'park' },
];

// ---- polygon fill on the grid ------------------------------------------------
function fillPoly(mask, grid, ring, value) {
  // scanline fill on cell centres
  const { x0, z0, nx, nz } = grid;
  let minZ = Infinity, maxZ = -Infinity;
  for (const [, z] of ring) { minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const j0 = Math.max(0, Math.floor((minZ - z0) / CELL)), j1 = Math.min(nz - 1, Math.ceil((maxZ - z0) / CELL));
  const xs = [];
  for (let j = j0; j <= j1; j++) {
    const z = z0 + (j + 0.5) * CELL;
    xs.length = 0;
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
      const [ax, az] = ring[k], [bx, bz] = ring[i];
      if ((az > z) !== (bz > z)) xs.push(ax + (z - az) / (bz - az) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let p = 0; p + 1 < xs.length; p += 2) {
      const i0 = Math.max(0, Math.ceil((xs[p] - x0) / CELL - 0.5)), i1 = Math.min(nx - 1, Math.floor((xs[p + 1] - x0) / CELL - 0.5));
      for (let i = i0; i <= i1; i++) mask[j * nx + i] = typeof value === 'function' ? value(i, j) : value;
    }
  }
}

// ---- main -----------------------------------------------------------------------------
const dem = readDEM(path.join(SRC, 'fruitport_dem.tif'));
const osm = readOSM(['fruitport_osm.json', 'fruitport_osm_south.json'].map((f) => path.join(SRC, f)));
const nlcd = readNLCD(path.join(SRC, 'nlcd.tif'));
const ground0 = demAt(dem, LON0, LAT0);

// The grid covers the DEM's extent in game metres.
const gx0 = Math.ceil(toX(dem.lon0) / CELL) * CELL;
const gx1 = Math.floor(toX(dem.lon0 + dem.W * dem.sx) / CELL) * CELL;
const gz0 = Math.ceil(toZ(dem.lat0) / CELL) * CELL;
const gz1 = Math.floor(toZ(dem.lat0 - dem.H * dem.sy) / CELL) * CELL;
const grid = { x0: gx0, z0: gz0, nx: (gx1 - gx0) / CELL, nz: (gz1 - gz0) / CELL, cell: CELL };

const height = new Int16Array(grid.nx * grid.nz);
let lo = Infinity, hi = -Infinity;
for (let j = 0; j < grid.nz; j++) {
  const lat = LAT0 - (gz0 + (j + 0.5) * CELL) / M_LAT;
  for (let i = 0; i < grid.nx; i++) {
    const lon = LON0 + (gx0 + (i + 0.5) * CELL) / M_LON;
    let h = demAt(dem, lon, lat) - ground0;
    if (!Number.isFinite(h)) h = 0;
    lo = Math.min(lo, h); hi = Math.max(hi, h);
    height[j * grid.nx + i] = Math.round(h * 10);
  }
}

const roads = [], buildings = [], water = [], forest = [], landuse = [], places = [];
const cover = new Uint8Array(grid.nx * grid.nz);
for (let j = 0; j < grid.nz; j++) {
  const lat = LAT0 - (gz0 + (j + 0.5) * CELL) / M_LAT;
  for (let i = 0; i < grid.nx; i++) cover[j * grid.nx + i] = coverAt(nlcd, LON0 + (gx0 + (i + 0.5) * CELL) / M_LON, lat);
}

for (const w of osm.ways.values()) {
  const t = w.tags || {};
  if (t.highway && ROAD[t.highway] && t.area !== 'yes') {
    const r = ROAD[t.highway];
    const lanes = +t.lanes || 0;
    roads.push({
      kind: r.kind, cls: t.highway,
      w: lanes ? Math.max(r.w, lanes * 3.4) : r.w,
      oneway: t.oneway === 'yes' || undefined,
      bridge: t.bridge === 'yes' || undefined,
      sidewalk: t.sidewalk && t.sidewalk !== 'no' ? t.sidewalk : undefined,
      street: t.name || undefined,          // street names are kept (they're not businesses)
      ref: t.ref || undefined,
      pts: wayPts(osm, w),
    });
    continue;
  }
  const closed = w.nodes.length > 3 && w.nodes[0] === w.nodes[w.nodes.length - 1];
  if (!closed) continue;
  const pts = wayPts(osm, w);
  if (t.building) {
    const levels = +t['building:levels'] || 0;
    const hgt = parseFloat(t.height) || (levels ? levels * 3.2 + 1.5 : 0);
    buildings.push({ use: t.building, kind: PLACE_KIND(t) || undefined, h: hgt || undefined, pts: pts.slice(0, -1) });
  } else if (WATER(t)) {
    water.push({ kind: t.water || 'water', pts });
    fillPoly(cover, grid, pts, 11);
  } else if (FOREST(t)) {
    forest.push({ pts });
  } else if (t.landuse || t.leisure === 'park') {
    landuse.push({ kind: t.landuse || t.leisure, pts });
  }
}
for (const rel of osm.rels) {
  const t = rel.tags || {};
  if (t.type !== 'multipolygon') continue;
  const isW = WATER(t), isF = FOREST(t);
  if (!isW && !isF && !t.building) continue;
  const outer = rings(osm, rel, 'outer'), inner = rings(osm, rel, 'inner');
  for (const pts of outer) {
    if (isW) { water.push({ kind: t.water || 'lake', name: t.name, pts }); fillPoly(cover, grid, pts, 11); }
    else if (isF) forest.push({ pts });
    else buildings.push({ use: t.building, pts });
  }
  // islands in the lake get their land cover back
  if (isW) for (const pts of inner) fillPoly(cover, grid, pts, (i, j) => coverAt(nlcd, LON0 + (gx0 + (i + 0.5) * CELL) / M_LON, LAT0 - (gz0 + (j + 0.5) * CELL) / M_LAT));
}
// Places: kind and position only (no business names).
for (const e of [...osm.nodes.values(), ...osm.ways.values()]) {
  const t = e.tags || {};
  if (t.highway || t.building && !t.amenity && !t.shop) continue;
  const kind = PLACE_KIND(t);
  if (!kind) continue;
  let x, z;
  if (e.type === 'node') { x = toX(e.lon); z = toZ(e.lat); }
  else {
    const p = wayPts(osm, e); if (!p.length) continue;
    x = p.reduce((s, q) => s + q[0], 0) / p.length; z = p.reduce((s, q) => s + q[1], 0) / p.length;
  }
  places.push({ kind, x: r1(x), z: r1(z) });
}
const named = {};
for (const n of NAMED) {
  let x, z;
  if (n.osm) {
    const p = wayPts(osm, osm.ways.get(n.osm));
    x = p.reduce((s, q) => s + q[0], 0) / p.length; z = p.reduce((s, q) => s + q[1], 0) / p.length;
  } else { x = toX(n.lon); z = toZ(n.lat); }
  named[n.id] = { kind: n.kind, x: r1(x), z: r1(z) };
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'height.bin'), Buffer.from(height.buffer));
fs.writeFileSync(path.join(OUT, 'cover.bin'), Buffer.from(cover.buffer));
if (fs.existsSync(path.join(OUT, 'masks.bin'))) fs.unlinkSync(path.join(OUT, 'masks.bin'));
const map = {
  credit: '© OpenStreetMap contributors (ODbL); USGS 3D Elevation Program; USGS NLCD 2021',
  origin: { lat: LAT0, lon: LON0, ground: Math.round(ground0 * 100) / 100, note: '211 5th Ave, Fruitport' },
  grid: { ...grid, height: 'height.bin (Int16 dm)', cover: 'cover.bin (Uint8 NLCD class)' },
  named, roads, buildings, water, forest, landuse, places,
};
fs.writeFileSync(path.join(OUT, 'map.json'), JSON.stringify(map));

const kb = (f) => (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0) + ' KB';
console.log(`grid ${grid.nx} x ${grid.nz} @ ${CELL} m  (x ${gx0}..${gx1}, z ${gz0}..${gz1})`);
console.log(`ground at start ${ground0.toFixed(2)} m; relief ${lo.toFixed(1)} .. ${hi.toFixed(1)} m`);
console.log(`roads ${roads.length}, buildings ${buildings.length}, water ${water.length}, forest ${forest.length}, landuse ${landuse.length}, places ${places.length}`);
const hist = {}; for (const c of cover) hist[c] = (hist[c] || 0) + 1;
console.log('cover %:', Object.entries(hist).map(([k, v]) => k + ':' + (v / cover.length * 100).toFixed(1)).join(' '));
console.log(`files: height.bin ${kb('height.bin')}, cover.bin ${kb('cover.bin')}, map.json ${kb('map.json')}`);
console.log('named:', JSON.stringify(named));
