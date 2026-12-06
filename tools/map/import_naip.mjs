// Resamples USDA NAIP aerial imagery (public domain; 0.6 m, red, green, blue and near
// infrared, flown August 2022) onto the lidar core's grid at 0.5 m, for import.mjs to
// find every paved surface in: driveways, parking lots, sidewalks, pads. The near-
// infrared band tells pavement from grass and trees at a glance (plants reflect it
// strongly, asphalt and concrete don't). One-time, no packages:
//
//   node tools/map/import_naip.mjs
//
// Needs the 2022 quarter-quads in tools/map/source/naip/ (gitignored), from the
// Microsoft Planetary Computer mirror (no account needed):
//   https://naipeuwest.blob.core.windows.net/naip/v002/mi/2022/mi_060cm_2022/43086/
//     m_4308655_se_16_060_20220816.tif   (north half of the core)
//     m_4308663_ne_16_060_20220816.tif   (south half)
// Each is a tiled GeoTIFF, deflate with horizontal predictor, 4 bands interleaved,
// NAD83 / UTM zone 16N (EPSG:26916).
//
// Writes tools/map/source/naip/core.bin: Uint8 R, G, B, NIR per sample, row-major,
// x and z from -2048 to 2048 in 0.5 m steps (8192 x 8192), and core.json.

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.join(HERE, 'source', 'naip');
const FILES = ['m_4308655_se_16_060_20220816.tif', 'm_4308663_ne_16_060_20220816.tif'];
const LAT0 = 43.12875, LON0 = -86.15942;
const M_LAT = 111070, M_LON = 111320 * Math.cos(LAT0 * Math.PI / 180);
const X0 = -2048, Z0 = -2048, STEP = 0.5, N = 8192;

// ---- UTM zone 16N on GRS 1980, forward (Snyder 1987, 8-9 to 8-10) ---------------------------
const a = 6378137, f = 1 / 298.257222101, e2 = 2 * f - f * f, ep2 = e2 / (1 - e2), k0 = 0.9996;
const lam0 = -87 * Math.PI / 180, e4 = e2 * e2, e6 = e4 * e2;
function utm(lat, lon, out) {
  const p = lat * Math.PI / 180, s = Math.sin(p), c = Math.cos(p), t = Math.tan(p);
  const Nn = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep2 * c * c, A = (lon * Math.PI / 180 - lam0) * c;
  const M = a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * p - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * p)
    + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * p) - (35 * e6 / 3072) * Math.sin(6 * p));
  const A2 = A * A, A3 = A2 * A, A4 = A3 * A, A5 = A4 * A, A6 = A5 * A;
  out.x = k0 * Nn * (A + (1 - T + C) * A3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A5 / 120) + 500000;
  out.y = k0 * (M + Nn * t * (A2 / 2 + (5 - T + 9 * C + 4 * C * C) * A4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A6 / 720));
  return out;
}

// ---- a tiled GeoTIFF, read tile by tile -------------------------------------------------------
function openTiff(file) {
  const fd = fs.openSync(file, 'r');
  const head = Buffer.alloc(16);
  fs.readSync(fd, head, 0, 16, 0);
  if (head.toString('ascii', 0, 2) !== 'II' || head.readUInt16LE(2) !== 42) throw new Error(`${file}: expected a little-endian classic TIFF`);
  const ifd = head.readUInt32LE(4);
  const cnt = Buffer.alloc(2); fs.readSync(fd, cnt, 0, 2, ifd);
  const n = cnt.readUInt16LE(0), ent = Buffer.alloc(n * 12);
  fs.readSync(fd, ent, 0, n * 12, ifd + 2);
  const tags = {};
  const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8, 16: 8 };
  for (let i = 0; i < n; i++) {
    const o = i * 12, tag = ent.readUInt16LE(o), type = ent.readUInt16LE(o + 2), count = ent.readUInt32LE(o + 4);
    const bytes = SIZE[type] * count;
    let buf;
    if (bytes <= 4) buf = ent.subarray(o + 8, o + 8 + bytes);
    else { buf = Buffer.alloc(bytes); fs.readSync(fd, buf, 0, bytes, ent.readUInt32LE(o + 8)); }
    const vals = [];
    for (let k = 0; k < count; k++) {
      vals.push(type === 3 ? buf.readUInt16LE(k * 2) : type === 4 ? buf.readUInt32LE(k * 4) : type === 12 ? buf.readDoubleLE(k * 8) : buf[k]);
    }
    tags[tag] = vals;
  }
  if (tags[259][0] !== 8 || tags[277][0] !== 4 || tags[284][0] !== 1) throw new Error(`${file}: expected deflate, 4 bands, interleaved`);
  const t = {
    fd, W: tags[256][0], H: tags[257][0], tw: tags[322][0], th: tags[323][0],
    offs: tags[324], lens: tags[325], pred: tags[317]?.[0] || 1,
    sx: tags[33550][0], sy: tags[33550][1], ox: tags[33922][3], oy: tags[33922][4],
    cache: new Map(),
  };
  t.across = Math.ceil(t.W / t.tw);
  return t;
}
function tile(t, k) {
  let d = t.cache.get(k);
  if (d) return d;
  const raw = Buffer.alloc(t.lens[k]);
  fs.readSync(t.fd, raw, 0, raw.length, t.offs[k]);
  d = zlib.inflateSync(raw);
  if (t.pred === 2) {
    const row = t.tw * 4;
    for (let y = 0; y < t.th; y++) for (let i = 4; i < row; i++) d[y * row + i] = (d[y * row + i] + d[y * row + i - 4]) & 255;
  }
  t.cache.set(k, d);
  return d;
}
// RGBN at a UTM point, or false outside the image (or in its no-data collar).
function sample(t, x, y, out, o) {
  const c = Math.floor((x - t.ox) / t.sx), r = Math.floor((t.oy - y) / t.sy);
  if (c < 0 || r < 0 || c >= t.W || r >= t.H) return false;
  const d = tile(t, Math.floor(r / t.th) * t.across + Math.floor(c / t.tw));
  const q = ((r % t.th) * t.tw + (c % t.tw)) * 4;
  if (d[q] === 0 && d[q + 1] === 0 && d[q + 2] === 0 && d[q + 3] === 0) return false;
  out[o] = d[q]; out[o + 1] = d[q + 1]; out[o + 2] = d[q + 2]; out[o + 3] = d[q + 3];
  return true;
}

const tiffs = FILES.map((f) => openTiff(path.join(DIR, f)));
const out = Buffer.alloc(N * N * 4);
const u = {};
let missing = 0;
for (let j = 0; j < N; j++) {
  const z = Z0 + (j + 0.5) * STEP, lat = LAT0 - z / M_LAT;
  for (let i = 0; i < N; i++) {
    const x = X0 + (i + 0.5) * STEP;
    utm(lat, LON0 + x / M_LON, u);
    const o = (j * N + i) * 4;
    if (!sample(tiffs[0], u.x, u.y, out, o) && !sample(tiffs[1], u.x, u.y, out, o)) missing++;
  }
  // tiles above this row's band won't be needed again
  if (j % 256 === 255) for (const t of tiffs) if (t.cache.size > 160) t.cache.clear();
  if (j % 512 === 511) process.stdout.write(`\r${j + 1}/${N} rows`);
}
fs.writeFileSync(path.join(DIR, 'core.bin'), out);
fs.writeFileSync(path.join(DIR, 'core.json'), JSON.stringify({ x0: X0, z0: Z0, nx: N, nz: N, cell: STEP, layout: 'Uint8 R, G, B, NIR per sample',
  source: 'USDA NAIP 2022 (public domain), via Microsoft Planetary Computer: ' + FILES.join(', ') }));
console.log(`\ncore.bin ${N} x ${N} @ ${STEP} m; ${missing} samples outside the imagery`);
