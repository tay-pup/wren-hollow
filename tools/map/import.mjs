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
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { toLocal, wingsOf } from '../../src/world/wings.js';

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

// ---- buildings as rectangles ---------------------------------------------------------
// Minimum-area bounding rectangle of a footprint (rotating calipers over the hull edges).
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function rect(pts) {
  const h = hull(pts);
  let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(ang), sn = Math.sin(ang);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, z] of h) { const u = x * c + z * sn, v = -x * sn + z * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const area = (x1 - x0) * (y1 - y0);
    if (!best || area < best.area) {
      const u = (x0 + x1) / 2, v = (y0 + y1) / 2;
      best = { area, cx: u * c - v * sn, cz: u * sn + v * c, w: x1 - x0, d: y1 - y0, ang };
    }
  }
  return best;
}
function polyArea(pts) { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return Math.abs(a / 2); }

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
    // Long ways run far outside the box: keep only the runs inside it.
    const all = wayPts(osm, w), runs = [[]];
    for (const p of all) {
      if (p[0] > gx0 && p[0] < gx1 && p[1] > gz0 && p[1] < gz1) runs[runs.length - 1].push(p);
      else if (runs[runs.length - 1].length) runs.push([]);
    }
    for (const run of runs) if (run.length > 1) roads.push({
      kind: r.kind, cls: t.highway,
      w: lanes ? Math.max(r.w, lanes * 3.4) : r.w,
      oneway: t.oneway === 'yes' || undefined,
      bridge: t.bridge === 'yes' || undefined,
      sidewalk: t.sidewalk && t.sidewalk !== 'no' ? t.sidewalk : undefined,
      street: t.name || undefined,          // street names are kept (they're not businesses)
      ref: t.ref || undefined,
      pts: run,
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
// Microsoft's building footprints (ODbL): every building traced from imagery.
// Skip any that an OSM outline already covers.
const inGrid = (x, z) => x > gx0 && x < gx1 && z > gz0 && z < gz1;
const osmIndex = new Map();   // 50 m buckets of OSM building rects
const bucket = (x, z) => `${Math.floor(x / 50)},${Math.floor(z / 50)}`;
for (const b of buildings) {
  if (b.pts.length < 3) continue;
  b.rect = rect(b.pts);
  const k = bucket(b.rect.cx, b.rect.cz);
  if (!osmIndex.has(k)) osmIndex.set(k, []);
  osmIndex.get(k).push(b);
}
const insidePoly = (x, z, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, az] = pts[i], [bx, bz] = pts[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
const coveredByOSM = (x, z) => {
  const i = Math.floor(x / 50), j = Math.floor(z / 50);
  for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const b of osmIndex.get(`${i + a},${j + c}`) || []) if (insidePoly(x, z, b.pts)) return true;
  return false;
};
let msAdded = 0, msSkipped = 0;
for (const file of fs.readdirSync(SRC).filter((n) => /^ms_\d+\.geojsonl\.gz$/.test(n))) {
  const text = zlib.gunzipSync(fs.readFileSync(path.join(SRC, file))).toString('utf8');
  for (const line of text.split('\n')) {
    if (!line) continue;
    const i = line.indexOf('"coordinates"'); if (i < 0) continue;
    const first = line.indexOf('[[[', i);
    const m = /\[\s*(-?[\d.]+),\s*(-?[\d.]+)\]/.exec(line.slice(first + 2, first + 60));
    if (!m || !inGrid(toX(+m[1]), toZ(+m[2]))) continue;
    const g = JSON.parse(line);
    const ring = g.geometry.coordinates[0].map(([lon, lat]) => [r1(toX(lon)), r1(toZ(lat))]);
    const r = rect(ring);
    if (coveredByOSM(r.cx, r.cz)) { msSkipped++; continue; }
    const hgt = g.properties?.height > 0 ? g.properties.height : undefined;
    buildings.push({ use: 'yes', src: 'ms', h: hgt, pts: ring.slice(0, -1), rect: r });
    msAdded++;
  }
}

// Which way each building faces: toward its nearest street (front door side).
const roadIndex = new Map();
for (const r of roads) {
  if (!['street', 'main', 'highway', 'drive'].includes(r.kind)) continue;
  for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 40));
    for (let k = 0; k <= n; k++) {
      const key = bucket(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n);
      if (!roadIndex.has(key)) roadIndex.set(key, new Set());
      roadIndex.get(key).add(r);
    }
  }
}
function nearestRoad(x, z, kinds) {
  let best = null, bd = Infinity;
  const i = Math.floor(x / 50), j = Math.floor(z / 50);
  for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) {
    for (const r of roadIndex.get(`${i + a},${j + c}`) || []) {
      if (kinds && !kinds.includes(r.kind)) continue;
      for (let k = 1; k < r.pts.length; k++) {
        const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k];
        const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
        const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
        if (d < bd) { bd = d; best = { x: px, z: pz, d, road: r }; }
      }
    }
  }
  return best;
}
const houses = [];
for (const b of buildings) {
  const r = b.rect || rect(b.pts);
  const area = polyArea(b.pts);
  const near = nearestRoad(r.cx, r.cz, ['street', 'main', 'highway']) || nearestRoad(r.cx, r.cz, null);
  // Facing: the rectangle side that points at the street.
  let face = 0;
  if (near) {
    const to = Math.atan2(near.z - r.cz, near.x - r.cx);
    let best = Infinity;
    for (let q = 0; q < 4; q++) { const a = r.ang + q * Math.PI / 2; const dlt = Math.abs(Math.atan2(Math.sin(to - a), Math.cos(to - a))); if (dlt < best) { best = dlt; face = q; } }
  }
  // w is along the street-facing side, d goes back from it.
  const along = face % 2 === 0 ? r.d : r.w, deep = face % 2 === 0 ? r.w : r.d;
  houses.push([r1(r.cx), r1(r.cz), r1(along), r1(deep), Math.round((r.ang + face * Math.PI / 2) * 1000) / 1000,
    b.h ? r1(b.h) : 0, Math.round(area), b.src === 'ms' ? 1 : 0, near ? r1(near.d) : -1, b.kind ? b.kind : b.use === 'yes' ? '' : b.use]);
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
  credit: '© OpenStreetMap contributors (ODbL); Microsoft building footprints (ODbL); USGS 3D Elevation Program; USGS NLCD 2021; USDA NAIP 2022',
  origin: { lat: LAT0, lon: LON0, ground: Math.round(ground0 * 100) / 100, note: '211 5th Ave, Fruitport' },
  grid: { ...grid, height: 'height.bin (Int16 dm)', cover: 'cover.bin (Uint8 NLCD class)' },
  named, roads, water, forest, landuse, places,
  // every building, as its real rectangle: [cx, cz, width along the street, depth, facing angle
  // (radians, the direction the front points, atan2(z, x)), height (0 = unknown), footprint m²,
  // source (0 OSM, 1 Microsoft), distance to its street, kind/use]
  buildingFields: ['cx', 'cz', 'w', 'd', 'face', 'h', 'area', 'src', 'street', 'use'],
  buildings: houses,
};
// ---- the 1 m lidar core (tools/map/fetch_lidar.mjs) ------------------------------------
// Int16 centimetres relative to the start's ground, row-major north row first, each row
// stored as differences from the previous sample (the first as is), then gzipped:
// smooth ground compresses to a fraction of its size. Pixels are exactly 1 game metre.
const LIDAR = path.join(SRC, 'lidar');
if (fs.existsSync(LIDAR)) {
  const blocks = fs.readdirSync(LIDAR).map((f) => /^b_(-?\d+)_(-?\d+)\.tif$/.exec(f)).filter(Boolean)
    .map((m) => ({ x: +m[1], z: +m[2], file: path.join(LIDAR, m[0]) }));
  const dx0 = Math.min(...blocks.map((b) => b.x)), dz0 = Math.min(...blocks.map((b) => b.z));
  const BS = 1024;
  const dnx = Math.max(...blocks.map((b) => b.x)) + BS - dx0, dnz = Math.max(...blocks.map((b) => b.z)) + BS - dz0;
  const det = new Int16Array(dnx * dnz);
  let holes = 0, dlo = Infinity, dhi = -Infinity;
  for (const b of blocks) {
    const d = readDEM(b.file);   // its own georeference: resampled onto the 1 m grid
    for (let j = 0; j < BS; j++) for (let i = 0; i < BS; i++) {
      const lon = LON0 + (b.x + i + 0.5) / M_LON, lat = LAT0 - (b.z + j + 0.5) / M_LAT;
      let v = demAt(d, lon, lat);
      if (!(v > -1000 && v < 10000)) {          // no data: the coarse DEM fills it
        holes++;
        v = demAt(dem, lon, lat);
      }
      const h = v - ground0;
      dlo = Math.min(dlo, h); dhi = Math.max(dhi, h);
      det[(b.z - dz0 + j) * dnx + (b.x - dx0 + i)] = Math.round(h * 100);
    }
  }
  // 5 cm steps (finer than anything you can see), each sample stored as its difference
  // from the plane through its left, upper and upper-left neighbours (left/up on the edges).
  const Q = 5;
  for (let k = 0; k < det.length; k++) det[k] = Math.round(det[k] / Q);
  const enc = new Int16Array(det.length);
  for (let j = 0; j < dnz; j++) for (let i = 0; i < dnx; i++) {
    const k = j * dnx + i;
    const pred = i && j ? det[k - 1] + det[k - dnx] - det[k - dnx - 1] : i ? det[k - 1] : j ? det[k - dnx] : 0;
    enc[k] = det[k] - pred;
  }
  fs.writeFileSync(path.join(OUT, 'detail.i16.gz'), zlib.gzipSync(Buffer.from(enc.buffer), { level: 9 }));
  map.detail = { file: 'detail.i16.gz', x0: dx0, z0: dz0, nx: dnx, nz: dnz, cell: 1, step: Q / 100,
    units: 'Int16 steps of 5 cm, plane-predicted residuals (left + up - upleft), gzip',
    source: 'USGS 3DEP 1 m lidar DEM, MI_Muskegon_2015 (bare earth, April 2016)' };
  console.log(`lidar core ${dnx} x ${dnz} @ 1 m (x ${dx0}..${dx0 + dnx}, z ${dz0}..${dz0 + dnz}); relief ${dlo.toFixed(2)} .. ${dhi.toFixed(2)} m; holes ${holes}; ${(fs.statSync(path.join(OUT, 'detail.i16.gz')).size / 1e6).toFixed(1)} MB`);
}
// ---- the trees of the core -----------------------------------------------------------------
// Best: the 2016 lidar point cloud itself (tools/map/import_lpc.mjs → source/lpc/grid.bin):
// the highest laser hit above the bare earth in every 1 m cell, buildings masked out by
// their footprints, and per crown how much of the leaf-off canopy stopped the pulses
// (evergreens stop most, bare hardwoods few). Fallback: Meta/WRI's 1 m canopy height
// map (tools/map/fetch_chm.mjs), resampled onto the lidar core's 1 m grid. Every crown
// is a local peak of the (lightly smoothed) canopy: its position, its height, and its
// crown radius (how far out the canopy stays above half the peak). Peaks on roads, in
// buildings or in water are dropped. Written as trees.bin.gz: Int16 x and z (decimetres),
// Uint8 height (quarter metres), crown radius (decimetres) and evergreen-ness (0..255,
// lidar only; 255 = unknown), as five arrays in a row;
// and canopy.u8.gz: the smoothed canopy height (whole metres) on a 2 m grid, which the
// game uses for the understory and the forest floor.
const CHMJ = path.join(SRC, 'chm', 'chm_core.json');
const LPCJ = path.join(SRC, 'lpc', 'grid.json');
const useLPC = fs.existsSync(LPCJ);
if (map.detail && (useLPC || fs.existsSync(CHMJ))) {
  const J = useLPC ? null : JSON.parse(fs.readFileSync(CHMJ, 'utf8'));
  const C = useLPC ? null : fs.readFileSync(path.join(SRC, 'chm', 'chm_core.bin'));
  const RM = 6378137;
  const D = map.detail, N = D.nx, NZ = D.nz;
  const chmAt = (x, z) => {
    const lon = LON0 + x / M_LON, lat = LAT0 - z / M_LAT;
    const mx = RM * lon * Math.PI / 180, my = RM * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
    const fx = (mx - J.mx0) / J.px - 0.5, fy = (J.my0 - my) / J.px - 0.5;
    const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
    const g = (a, b) => (a < 0 || b < 0 || a >= J.width || b >= J.height ? 0 : C[b * J.width + a]);
    return (g(i, j) * (1 - tx) + g(i + 1, j) * tx) * (1 - ty) + (g(i, j + 1) * (1 - tx) + g(i + 1, j + 1) * tx) * ty;
  };
  // where no tree can stand: roads (plus a metre), buildings (plus half a metre), water
  const blocked = new Uint8Array(N * NZ);
  const mark = (x, z) => { const i = Math.floor(x - D.x0), j = Math.floor(z - D.z0); if (i >= 0 && j >= 0 && i < N && j < NZ) blocked[j * N + i] = 1; };
  for (const r of roads) {
    const hw = r.w / 2 + 1;
    for (let k = 1; k < r.pts.length; k++) {
      const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], L = Math.hypot(bx - ax, bz - az) || 1;
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let s = 0; s <= L; s += 0.5) for (let o = -hw; o <= hw; o += 0.5) mark(ax + (bx - ax) * s / L + nx * o, az + (bz - az) * s / L + nz * o);
    }
  }
  const roof = new Uint8Array(N * NZ);     // building footprints plus a metre: their roofs aren't trees
  for (const b of houses) {
    const [cx, cz, w, d, face] = b, fx = Math.cos(face), fz = Math.sin(face);
    for (let a = -d / 2 - 1; a <= d / 2 + 1; a += 0.5) for (let c = -w / 2 - 1; c <= w / 2 + 1; c += 0.5) {
      const x = cx + fx * a - fz * c, z = cz + fz * a + fx * c;
      const i = Math.floor(x - D.x0), j = Math.floor(z - D.z0);
      if (i >= 0 && j >= 0 && i < N && j < NZ) { roof[j * N + i] = 1; if (Math.abs(a) <= d / 2 + 0.5 && Math.abs(c) <= w / 2 + 0.5) blocked[j * N + i] = 1; }
    }
  }
  // the canopy on the 1 m grid
  let G = new Float32Array(N * NZ);
  let HIT = null, ALL = null, RAW = null;
  if (useLPC) {
    const L = fs.readFileSync(path.join(SRC, 'lpc', 'grid.bin'));
    const top = new Uint16Array(L.buffer.slice(L.byteOffset, L.byteOffset + N * NZ * 2));
    HIT = L.subarray(N * NZ * 2, N * NZ * 3); ALL = L.subarray(N * NZ * 3, N * NZ * 4);
    RAW = new Float32Array(N * NZ);
    for (let k = 0; k < N * NZ; k++) RAW[k] = roof[k] ? 0 : top[k] / 100;
    // the highest hit within 3x3: closes the gaps between laser spots (about 3 per m²)
    for (let j = 1; j < NZ - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * N + i;
      let m = 0;
      for (let b = -N; b <= N; b += N) for (let a = -1; a <= 1; a++) m = Math.max(m, RAW[k + b + a]);
      G[k] = m;
    }
  } else {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < N; i++) {
      const x = D.x0 + i + 0.5, z = D.z0 + j + 0.5;
      G[j * N + i] = coverAt(nlcd, LON0 + x / M_LON, LAT0 - z / M_LAT) === 11 ? 0 : chmAt(x, z);
    }
  }
  const box = (A) => {
    const B = new Float32Array(A.length);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < N; i++) {
      let s = 0, c = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const ii = i + a, jj = j + b;
        if (ii >= 0 && jj >= 0 && ii < N && jj < NZ) { s += A[jj * N + ii]; c++; }
      }
      B[j * N + i] = s / c;
    }
    return B;
  };
  const S = box(G);
  // crown peaks: highest within a radius that grows with the tree (ties go to the first)
  const tx = [], tz = [], th = [], tr = [], te = [];
  const DIRS = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]];
  for (let j = 4; j < NZ - 4; j++) for (let i = 4; i < N - 4; i++) {
    const k = j * N + i, h = S[k];
    if (h < 3 || blocked[k]) continue;
    const rad = Math.min(3, Math.max(2, Math.round(1 + h * 0.08)));
    let peak = true;
    for (let b = -rad; b <= rad && peak; b++) for (let a = -rad; a <= rad; a++) {
      if ((!a && !b) || a * a + b * b > rad * rad + 0.5) continue;
      const v = S[k + b * N + a];
      if (v > h || (v === h && (b < 0 || (b === 0 && a < 0)))) { peak = false; break; }
    }
    if (!peak) continue;
    // lidar: a crown is many hits; a wire or a pole is a few in a line
    let ever = 255;
    if (useLPC) {
      let hits = 0, h1 = 0, a1 = 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        if (a * a + b * b > 5) continue;
        const kk = k + b * N + a;
        if (RAW[kk] > 0) hits++;
        h1 += HIT[kk]; a1 += ALL[kk];
      }
      if (hits < 6) continue;
      ever = a1 ? Math.round(Math.min(1, h1 / a1) * 254) : 254;
    }
    let rs = 0;
    for (const [dx, dz] of DIRS) {
      let r = 1, last = h;
      for (; r < 9; r++) {
        const ii = Math.round(i + dx * r), jj = Math.round(j + dz * r);
        if (ii < 0 || jj < 0 || ii >= N || jj >= NZ) break;
        const v = S[jj * N + ii];
        if (v < h * 0.5 || v > last + 0.3) break;
        last = v;
      }
      rs += r;
    }
    tx.push(Math.round((D.x0 + i + 0.5) * 10)); tz.push(Math.round((D.z0 + j + 0.5) * 10));
    th.push(Math.min(255, Math.round(Math.max(h, G[k]) * 4))); tr.push(Math.min(255, Math.round(rs / 8 * 10))); te.push(ever);
  }
  const n = tx.length;
  const tb = Buffer.alloc(n * 7);
  Buffer.from(Int16Array.from(tx).buffer).copy(tb, 0);
  Buffer.from(Int16Array.from(tz).buffer).copy(tb, n * 2);
  Buffer.from(Uint8Array.from(th).buffer).copy(tb, n * 4);
  Buffer.from(Uint8Array.from(tr).buffer).copy(tb, n * 5);
  Buffer.from(Uint8Array.from(te).buffer).copy(tb, n * 6);
  fs.writeFileSync(path.join(OUT, 'trees.bin.gz'), zlib.gzipSync(tb, { level: 9 }));
  // the canopy on a 2 m grid, for the understory and the forest floor
  const cn = N / 2, cz = NZ / 2, can = new Uint8Array(cn * cz);
  for (let j = 0; j < cz; j++) for (let i = 0; i < cn; i++) {
    const k = j * 2 * N + i * 2;
    can[j * cn + i] = Math.min(255, Math.round((S[k] + S[k + 1] + S[k + N] + S[k + N + 1]) / 4));
  }
  fs.writeFileSync(path.join(OUT, 'canopy.u8.gz'), zlib.gzipSync(Buffer.from(can.buffer), { level: 9 }));
  map.trees = { file: 'trees.bin.gz', count: n, layout: 'Int16 x dm[n], Int16 z dm[n], Uint8 height /4 m[n], Uint8 crown radius dm[n], Uint8 evergreen 0..254 (255 unknown)[n]',
    canopy: { file: 'canopy.u8.gz', x0: D.x0, z0: D.z0, nx: cn, nz: cz, cell: 2, units: 'metres' },
    source: useLPC ? 'USGS 3DEP lidar point cloud MI_16CountiesFEMA2015 (April 2016, public domain); crowns found by import.mjs'
      : 'Meta/WRI global canopy height 1 m v1 (Tolan et al. 2024, CC BY 4.0); crowns found by import.mjs' };
  if (useLPC) {
    const byClass = {};
    for (let t = 0; t < n; t++) {
      const c = coverAt(nlcd, LON0 + tx[t] / 10 / M_LON, LAT0 - tz[t] / 10 / M_LAT);
      (byClass[c] ||= []).push(te[t] / 254);
    }
    console.log('evergreen-ness median by land cover:', Object.entries(byClass).filter(([, v]) => v.length > 200)
      .map(([c, v]) => { v.sort((a, b) => a - b); return `${c}:${v[v.length >> 1].toFixed(2)} (n ${v.length})`; }).join('  '));
  }
  const hs = th.map((v) => v / 4).sort((a, b) => a - b);
  console.log(`trees in the core: ${n} (height median ${hs[n >> 1]} m, 90% ${hs[Math.floor(n * 0.9)]} m); trees.bin.gz ${(fs.statSync(path.join(OUT, 'trees.bin.gz')).size / 1e6).toFixed(2)} MB, canopy.u8.gz ${(fs.statSync(path.join(OUT, 'canopy.u8.gz')).size / 1e6).toFixed(2)} MB`);
}
// ---- building outlines and roofs ----------------------------------------------------------
// The rectangles above are only for facing and quick tests: a school or a store is an L
// or a T, and its rectangle reaches across the parking lot into the road. Every
// building's real outline goes into buildings.bin.gz (simplified to 25 cm), in the
// same order as map.buildings:
//   Uint32 n, Uint16 points[n], then per building Int16 x, z pairs in decimetres
//   from the building's centre (cx, cz).
// In the lidar core each building also gets its roof from the 2016 point cloud: the
// eave (10th percentile of the laser hits on its footprint, above the bare earth)
// and the ridge. A pitched roof's hits spread evenly from eave to ridge, so the ridge
// is about 2 x median - eave; that ignores a tree hanging over the roof better than the
// top percentile does (capped at the 92nd). A flat roof has them close together. Dark
// flat roofs return few pulses, so a tenth of the cells hit is enough.
function simplify(pts, tol) {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop();
    const [ax, az] = pts[a], [bx, bz] = pts[b], L = Math.hypot(bx - ax, bz - az) || 1e-9;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (az - pts[i][1]) - (ax - pts[i][0]) * (bz - az)) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  const out = pts.filter((_, i) => keep[i]);
  return out.length >= 3 ? out : pts;
}
{
  const n = buildings.length, counts = new Uint16Array(n), coords = [];
  for (let i = 0; i < n; i++) {
    const row = houses[i], cx = row[0], cz = row[1];
    let pts = buildings[i].pts;
    if (pts.length > 3) { const [fx, fz] = pts[0], [lx, lz] = pts[pts.length - 1]; if (fx === lx && fz === lz) pts = pts.slice(0, -1); }
    pts = simplify([...pts, pts[0]], 0.25).slice(0, -1);
    counts[i] = pts.length;
    for (const [x, z] of pts) coords.push(Math.round((x - cx) * 10), Math.round((z - cz) * 10));
  }
  const buf = Buffer.alloc(4 + n * 2 + coords.length * 2);
  buf.writeUInt32LE(n, 0);
  Buffer.from(counts.buffer).copy(buf, 4);
  Buffer.from(Int16Array.from(coords).buffer).copy(buf, 4 + n * 2);
  fs.writeFileSync(path.join(OUT, 'buildings.bin.gz'), zlib.gzipSync(buf, { level: 9 }));
  map.footprints = { file: 'buildings.bin.gz', count: n, layout: 'Uint32 n, Uint16 points[n], Int16 x,z dm from (cx, cz) per point' };

  // roofs from the point cloud
  const LPCG = path.join(SRC, 'lpc', 'grid.bin');
  let roofs = 0;
  map.buildingFields.push('eave', 'ridge');
  for (const row of houses) row.push(0, 0);
  if (map.detail && fs.existsSync(LPCG)) {
    const D = map.detail, N = D.nx, NZ = D.nz;
    const L = fs.readFileSync(LPCG);
    const top = new Uint16Array(L.buffer.slice(L.byteOffset, L.byteOffset + N * NZ * 2));
    const vals = [];
    for (let i = 0; i < n; i++) {
      const row = houses[i], pts = buildings[i].pts;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      if (x0 < D.x0 || z0 < D.z0 || x1 >= D.x0 + N || z1 >= D.z0 + NZ) continue;
      vals.length = 0;
      let cells = 0;
      for (let z = Math.floor(z0) + 0.5; z < z1; z++) for (let x = Math.floor(x0) + 0.5; x < x1; x++) {
        if (!insidePoly(x, z, pts)) continue;
        cells++;
        const t = top[Math.floor(z - D.z0) * N + Math.floor(x - D.x0)];
        if (t >= 200) vals.push(t / 100);
      }
      if (cells < 6 || vals.length < Math.max(5, cells * 0.1)) continue;
      vals.sort((a, b) => a - b);
      const eave = vals[Math.floor(vals.length * 0.1)], mid = vals[vals.length >> 1];
      const ridge = Math.max(eave, Math.min(vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.92))], 2 * mid - eave));
      row[row.length - 2] = r1(eave);
      row[row.length - 1] = r1(ridge);
      roofs++;
    }
  }
  console.log(`building outlines: ${coords.length / 2} points, buildings.bin.gz ${(fs.statSync(path.join(OUT, 'buildings.bin.gz')).size / 1e6).toFixed(2)} MB; roofs from the lidar: ${roofs}`);
}
// ---- paved ground from the aerial imagery (tools/map/import_naip.mjs) -----------------------
// Driveways, parking lots, sidewalks, pads: OSM maps few of them, so they come from
// the NAIP photos (August 2022, public domain). A sample is paved when it's grey (not
// sand, not a pool), not dark (shadow), and plants don't light it up in the near
// infrared. Buildings and the roads the game draws itself are taken out, specks and
// gaps are cleaned up, and patches under 10 m² dropped. Written as pave.u8.gz: how
// much of each 1 m cell is paved (0..255), over the lidar core. The terrain shader
// reads it as a texture, so edges come out smooth, not stair-stepped.
// Each house also gets its driveway's mouth on the street (fields dx, dz; 0 = none
// found): where the paving that runs in from the curb toward it is.
{
  const NJ = path.join(SRC, 'naip', 'core.json');
  map.buildingFields.push('dx', 'dz');
  for (const row of houses) row.push(0, 0);
  if (map.detail && fs.existsSync(NJ)) {
    const J = JSON.parse(fs.readFileSync(NJ, 'utf8'));
    const img = fs.readFileSync(path.join(SRC, 'naip', 'core.bin'));
    const W = J.nx, S = J.cell, n = W * W;
    const pav = new Uint8Array(n);
    for (let k = 0, o = 0; k < n; k++, o += 4) {
      const R = img[o], G = img[o + 1], B = img[o + 2], NI = img[o + 3];
      const bright = (R + G + B) / 3, sat = Math.max(R, G, B) - Math.min(R, G, B);
      const ndvi = (NI - R) / (NI + R + 1);
      pav[k] = ndvi < 0.06 && bright > 58 && sat < 42 && B < R + 20 ? 1 : 0;
    }
    // what isn't driveway or lot: buildings, and the roads drawn as roads
    const cut = new Uint8Array(n);
    const g = { x0: J.x0, z0: J.z0, nx: W, nz: W };
    const fillHalf = (ring) => {
      let minZ = Infinity, maxZ = -Infinity;
      for (const [, z] of ring) { minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
      const j0 = Math.max(0, Math.floor((minZ - g.z0) / S)), j1 = Math.min(W - 1, Math.ceil((maxZ - g.z0) / S));
      const xs = [];
      for (let j = j0; j <= j1; j++) {
        const z = g.z0 + (j + 0.5) * S;
        xs.length = 0;
        for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
          const [ax, az] = ring[k], [bx, bz] = ring[i];
          if ((az > z) !== (bz > z)) xs.push(ax + (z - az) / (bz - az) * (bx - ax));
        }
        xs.sort((p, q) => p - q);
        for (let p = 0; p + 1 < xs.length; p += 2) {
          const i0 = Math.max(0, Math.ceil((xs[p] - g.x0) / S - 0.5) - 1), i1 = Math.min(W - 1, Math.floor((xs[p + 1] - g.x0) / S - 0.5) + 1);
          for (let i = i0; i <= i1; i++) cut[j * W + i] = 1;
        }
      }
    };
    for (const b of buildings) if (b.pts.length >= 3) fillHalf(b.pts);
    const markRoad = (r, extra) => {
      const hw = r.w / 2 + extra;
      for (let k = 1; k < r.pts.length; k++) {
        const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], L = Math.hypot(bx - ax, bz - az) || 1;
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (let t = 0; t <= L; t += S * 0.7) for (let o = -hw; o <= hw; o += S * 0.7) {
          const i = Math.floor((ax + (bx - ax) * t / L + nx * o - g.x0) / S), j = Math.floor((az + (bz - az) * t / L + nz * o - g.z0) / S);
          if (i >= 0 && j >= 0 && i < W && j < W) cut[j * W + i] = 1;
        }
      }
    };
    for (const r of roads) if (['street', 'main', 'highway', 'ramp'].includes(r.kind)) markRoad(r, 0.3);
    for (let k = 0; k < n; k++) if (cut[k]) pav[k] = 0;
    // clean up: open (drops specks and thin lines), then close (fills cracks and cars)
    const tmp = new Uint8Array(n);
    const morph = (src, dst, dilate) => {
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
        let v = dilate ? 0 : 1;
        for (let b = -1; b <= 1 && v === (dilate ? 0 : 1); b++) for (let a = -1; a <= 1; a++) {
          const jj = j + b, ii = i + a;
          const s2 = jj < 0 || ii < 0 || jj >= W || ii >= W ? 0 : src[jj * W + ii];
          if (dilate ? s2 : !s2) { v = dilate ? 1 : 0; break; }
        }
        dst[j * W + i] = v;
      }
    };
    morph(pav, tmp, false); morph(tmp, pav, true);
    morph(pav, tmp, true); morph(tmp, pav, false);
    for (let k = 0; k < n; k++) if (cut[k]) pav[k] = 0;
    // drop patches under 10 m²
    const seen = new Uint8Array(n), stack = new Int32Array(n), comp = [];
    let kept = 0;
    for (let k0 = 0; k0 < n; k0++) {
      if (!pav[k0] || seen[k0]) continue;
      let sp = 0; stack[sp++] = k0; seen[k0] = 1; comp.length = 0;
      while (sp) {
        const k = stack[--sp]; comp.push(k);
        const i = k % W, j = (k - i) / W;
        if (i > 0 && pav[k - 1] && !seen[k - 1]) { seen[k - 1] = 1; stack[sp++] = k - 1; }
        if (i < W - 1 && pav[k + 1] && !seen[k + 1]) { seen[k + 1] = 1; stack[sp++] = k + 1; }
        if (j > 0 && pav[k - W] && !seen[k - W]) { seen[k - W] = 1; stack[sp++] = k - W; }
        if (j < W - 1 && pav[k + W] && !seen[k + W]) { seen[k + W] = 1; stack[sp++] = k + W; }
      }
      if (comp.length * S * S < 10) for (const k of comp) pav[k] = 0;
      else kept += comp.length;
    }
    // 1 m coverage for the game
    const M = W / 2, cov = new Uint8Array(M * M);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const k = j * 2 * W + i * 2;
      cov[j * M + i] = Math.round((pav[k] + pav[k + 1] + pav[k + W] + pav[k + W + 1]) / 4 * 255);
    }
    fs.writeFileSync(path.join(OUT, 'pave.u8.gz'), zlib.gzipSync(Buffer.from(cov.buffer), { level: 9 }));
    map.pave = { file: 'pave.u8.gz', x0: J.x0, z0: J.z0, nx: M, nz: M, cell: 1, units: 'paved share of the cell, 0..255',
      source: 'USDA NAIP 2022 (public domain); classified by import.mjs' };

    // driveway mouths
    const paved = (x, z) => { const i = Math.floor((x - g.x0) / S), j = Math.floor((z - g.z0) / S); return i >= 0 && j >= 0 && i < W && j < W && pav[j * W + i] === 1; };
    let found = 0, tried = 0;
    const F = map.buildingFields, iUse = F.indexOf('use'), iArea = F.indexOf('area');
    for (let bi = 0; bi < houses.length; bi++) {
      const row = houses[bi], cx = row[0], cz = row[1], area = row[iArea], use = row[iUse];
      if (area < 45 || area > 420 || (use && !['house', 'residential', 'detached'].includes(use))) continue;
      if (Math.abs(cx) > 2000 || Math.abs(cz) > 2000) continue;
      const near = nearestRoad(cx, cz, ['street', 'main']);
      if (!near || near.d > 60) continue;
      tried++;
      // the street's direction at that point, and which side the house is on
      const r = near.road;
      let tx = 1, tz = 0, best = Infinity;
      for (let k = 1; k < r.pts.length; k++) {
        const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1;
        const t = Math.max(0, Math.min(1, ((near.x - ax) * dx + (near.z - az) * dz) / (L * L)));
        const d = Math.hypot(ax + dx * t - near.x, az + dz * t - near.z);
        if (d < best) { best = d; tx = dx / L; tz = dz / L; }
      }
      let nx = -tz, nz = tx;
      if ((cx - near.x) * nx + (cz - near.z) * nz < 0) { nx = -nx; nz = -nz; }
      const curb = r.w / 2 + 0.9;
      // along the curb, ±22 m: where does paving run in at least 5 m toward the house?
      const run = [];
      for (let s2 = -22; s2 <= 22; s2 += 0.5) {
        const px = near.x + tx * s2 + nx * curb, pz = near.z + tz * s2 + nz * curb;
        let deep = 0;
        for (let d = 0; d <= 5; d += 0.5) if (paved(px + nx * d, pz + nz * d)) deep++;
        run.push(deep >= 9);
      }
      let bestRun = null;
      for (let a2 = 0; a2 < run.length;) {
        if (!run[a2]) { a2++; continue; }
        let b2 = a2; while (b2 + 1 < run.length && run[b2 + 1]) b2++;
        const w = (b2 - a2 + 1) * 0.5, mid = -22 + (a2 + b2) / 2 * 0.5;
        if (w >= 2.5 && w <= 12 && (!bestRun || Math.abs(mid) < Math.abs(bestRun.mid))) bestRun = { mid, w };
        a2 = b2 + 1;
      }
      if (!bestRun) continue;
      row[row.length - 2] = r1(near.x + tx * bestRun.mid + nx * curb);
      row[row.length - 1] = r1(near.z + tz * bestRun.mid + nz * curb);
      found++;
    }
    console.log(`paved: ${(kept * S * S / 1e6).toFixed(2)} km² in the core; pave.u8.gz ${(fs.statSync(path.join(OUT, 'pave.u8.gz')).size / 1e6).toFixed(2)} MB; driveways found for ${found} of ${tried} houses`);
  }
}
// ---- house roofs: shape from the lidar, colour from the aerial photo --------------------------
// For each house, its outline is split into wings (src/world/wings.js, the same code the
// game uses) and the lidar hits over the main wing are fitted to three roofs: flat, a
// gable with its ridge along the wing, and a hip. Least squares (height against how far
// in from the eaves each hit is), twice, dropping hits more than 1.5 m off the first fit
// (a tree over the roof). The best fit wins; a gable must beat a hip clearly, and a
// roof under 0.8 m of rise is flat (never one whose eave-to-ridge spread is over
// 1.2 m). Fields: roof (0 unknown, 1 flat, 2 gable along the wing, 3 hip, 4 gable
// across the wing: the ridge runs front to back on a wide house) and
// roofc, the roof's colour as the photo sees it ('' unknown; a dark roof in August sun).
{
  map.buildingFields.push('roof', 'roofc');
  for (const row of houses) row.push(0, '');
  const LPCG = path.join(SRC, 'lpc', 'grid.bin'), NJ = path.join(SRC, 'naip', 'core.json');
  if (map.detail && fs.existsSync(LPCG)) {
    const D = map.detail, N = D.nx, NZ = D.nz;
    const L = fs.readFileSync(LPCG);
    const top = new Uint16Array(L.buffer.slice(L.byteOffset, L.byteOffset + N * NZ * 2));
    const J = fs.existsSync(NJ) ? JSON.parse(fs.readFileSync(NJ, 'utf8')) : null;
    const img = J ? fs.readFileSync(path.join(SRC, 'naip', 'core.bin')) : null;
    const F = map.buildingFields, iUse = F.indexOf('use'), iArea = F.indexOf('area'), iFace = F.indexOf('face');
    const iRoof = F.indexOf('roof'), iRc = F.indexOf('roofc');
    const counts = [0, 0, 0, 0, 0];
    const fit = (pts, model) => {
      // h = a + b * m(p): least squares in a and b
      let n = 0, sm = 0, sh = 0, smm = 0, smh = 0;
      for (const p of pts) { const m = model(p); n++; sm += m; sh += p.h; smm += m * m; smh += m * p.h; }
      const det = n * smm - sm * sm;
      const b = det > 1e-6 ? (n * smh - sm * sh) / det : 0, a = (sh - b * sm) / n;
      let e = 0;
      for (const p of pts) { const r = p.h - (a + b * model(p)); e += r * r; }
      return { a, b, rms: Math.sqrt(e / n) };
    };
    for (let bi = 0; bi < houses.length; bi++) {
      const row = houses[bi], area = row[iArea], use = row[iUse];
      if (area < 40 || area > 600 || (use && !['house', 'residential', 'detached', 'garage', 'shed', 'farm'].includes(use))) continue;
      const pts = buildings[bi].pts, cx = row[0], cz = row[1];
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      if (x0 < D.x0 || z0 < D.z0 || x1 >= D.x0 + N || z1 >= D.z0 + NZ) continue;
      const rot = Math.PI / 2 - row[iFace];
      const local = toLocal(pts, cx, cz, rot);
      const wings = wingsOf(local);
      const W = wings ? wings[0] : (() => { let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity; for (const [x, z] of local) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, z); b1 = Math.max(b1, z); } return { x0: a0, x1: a1, z0: b0, z1: b1, w: a1 - a0, d: b1 - b0, cx: (a0 + a1) / 2, cz: (b0 + b1) / 2 }; })();
      const along = W.w >= W.d;                    // the ridge runs along the long side
      const half = Math.min(W.w, W.d) / 2, len = Math.max(W.w, W.d) / 2;
      const c = Math.cos(rot), sn = Math.sin(rot);
      const hits = [];
      let rr = 0, gg = 0, bb = 0, cn = 0;
      for (let z = Math.floor(z0) + 0.5; z < z1; z++) for (let x = Math.floor(x0) + 0.5; x < x1; x++) {
        const dx = x - cx, dz = z - cz, lx = dx * c - dz * sn, lz = dx * sn + dz * c;
        if (lx < W.x0 + 0.3 || lx > W.x1 - 0.3 || lz < W.z0 + 0.3 || lz > W.z1 - 0.3) continue;
        if (img) {
          const ii = Math.floor((x - J.x0) / J.cell), jj = Math.floor((z - J.z0) / J.cell), o = (jj * J.nx + ii) * 4;
          rr += img[o]; gg += img[o + 1]; bb += img[o + 2]; cn++;
        }
        const t = top[Math.floor(z - D.z0) * N + Math.floor(x - D.x0)];
        if (t < 200) continue;
        const u = Math.abs(along ? lx - W.cx : lz - W.cz), v = Math.abs(along ? lz - W.cz : lx - W.cx);
        hits.push({ h: t / 100, u, v });
      }
      if (cn > 4) row[iRc] = '#' + [rr, gg, bb].map((q) => Math.round(q / cn).toString(16).padStart(2, '0')).join('');
      if (hits.length < 12) continue;
      const models = {
        1: () => 0,
        2: (p) => half - p.v,                              // gable: rises toward the ridge line
        3: (p) => Math.min(half - p.v, len - p.u),         // hip: rises from all four eaves
        4: (p) => len - p.u,                               // gable across
      };
      let best = null;
      for (const k of [1, 2, 3, 4]) {
        let r = fit(hits, models[k]);
        const kept = hits.filter((p) => Math.abs(p.h - (r.a + r.b * models[k](p))) < 1.5);
        if (kept.length >= 10) r = fit(kept, models[k]);
        r.k = k;
        if (k > 1 && r.b <= 0) continue;           // a roof that sinks toward its ridge isn't one
        if (!best || r.rms < best.rms * (k === 3 ? 0.92 : 1)) best = r;
      }
      const iE = F.indexOf('eave'), iR = F.indexOf('ridge');
      const spread = row[iR] - row[iE];
      if (best.k === 1 && spread > 1.2) {
        // the lidar says it's pitched: the best of the pitched fits
        best = null;
        for (const k of [2, 3, 4]) { const r = fit(hits, models[k]); r.k = k; if (r.b <= 0) continue; if (!best || r.rms < best.rms * (k === 3 ? 0.92 : 1)) best = r; }
      } else if (best.k !== 1 && best.b * (best.k === 4 ? len : half) < 0.8 && spread <= 1.2) best.k = 1;
      if (!best) continue;
      row[iRoof] = best.k;
      counts[best.k]++;
    }
    console.log(`house roofs from the lidar: flat ${counts[1]}, gable ${counts[2]}, hip ${counts[3]}, gable across ${counts[4]}`);
  }
}
fs.writeFileSync(path.join(OUT, 'map.json'), JSON.stringify(map));

const kb = (f) => (fs.statSync(path.join(OUT, f)).size / 1024).toFixed(0) + ' KB';
console.log(`grid ${grid.nx} x ${grid.nz} @ ${CELL} m  (x ${gx0}..${gx1}, z ${gz0}..${gz1})`);
console.log(`ground at start ${ground0.toFixed(2)} m; relief ${lo.toFixed(1)} .. ${hi.toFixed(1)} m`);
console.log(`buildings: OSM ${buildings.length - msAdded}, Microsoft added ${msAdded}, skipped as duplicates ${msSkipped}`);
console.log(`roads ${roads.length}, buildings ${buildings.length}, water ${water.length}, forest ${forest.length}, landuse ${landuse.length}, places ${places.length}`);
const hist = {}; for (const c of cover) hist[c] = (hist[c] || 0) + 1;
console.log('cover %:', Object.entries(hist).map(([k, v]) => k + ':' + (v / cover.length * 100).toFixed(1)).join(' '));
console.log(`files: height.bin ${kb('height.bin')}, cover.bin ${kb('cover.bin')}, map.json ${kb('map.json')}`);
console.log('named:', JSON.stringify(named));
