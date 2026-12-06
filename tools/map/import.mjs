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
  credit: '© OpenStreetMap contributors (ODbL); USGS 3D Elevation Program; USGS NLCD 2021',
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
