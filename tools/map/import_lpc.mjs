// Turns the 2016 lidar point cloud (tools/map/fetch_lpc.mjs) into canopy grids over
// the lidar core, for import.mjs to find every tree in. One-time, no packages; uses
// LASzip (tools/map/source/lastools/laszip64.exe) to unpack each LAZ tile:
//
//   node tools/map/import_lpc.mjs
//
// The survey: LAS 1.4, point format 6, NAD83(2011) / Michigan South (international
// feet, EPSG:6499), NAVD88 heights in feet; classes 1 unclassified (trees, buildings,
// wires), 2 ground, 7 noise, 9 water. About 3 points per m², flown leaf-off (April).
//
// Writes tools/map/source/lpc/grid.bin over the core's 1 m grid (x, z -2048..2048):
//   Uint16[n] top    highest unclassified point above the bare earth, cm (0 = none)
//   Uint8[n]  hit    first returns that hit something 2 m or more above the ground
//   Uint8[n]  all    all first returns
// Leaf-off, a pine stops most pulses and a bare oak lets most through, so hit/all
// over a crown says evergreen or hardwood.

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, 'source');
const LPC = path.join(SRC, 'lpc');
const LASZIP = path.join(SRC, 'lastools', 'laszip64.exe');
const TMP = path.join(SRC, 'las');
fs.mkdirSync(TMP, { recursive: true });

const LAT0 = 43.12875, LON0 = -86.15942;
const M_LAT = 111070, M_LON = 111320 * Math.cos(LAT0 * Math.PI / 180);
const FT = 0.3048;

// ---- Lambert conformal conic (2SP) on GRS 1980, inverse (Snyder 1987, 15-9) ------------
const a = 6378137, f = 1 / 298.257222101, e = Math.sqrt(2 * f - f * f);
const rad = Math.PI / 180;
const phi1 = 43.66666666666666 * rad, phi2 = 42.1 * rad, phi0 = 41.5 * rad, lam0 = -84.36666666666666 * rad;
const FE = 13123359.58 * FT, FN = 0;
const mOf = (p) => Math.cos(p) / Math.sqrt(1 - e * e * Math.sin(p) ** 2);
const tOf = (p) => Math.tan(Math.PI / 4 - p / 2) / ((1 - e * Math.sin(p)) / (1 + e * Math.sin(p))) ** (e / 2);
const m1 = mOf(phi1), m2 = mOf(phi2), t1 = tOf(phi1), t2 = tOf(phi2), t0 = tOf(phi0);
const n = (Math.log(m1) - Math.log(m2)) / (Math.log(t1) - Math.log(t2));
const F = m1 / (n * t1 ** n), rho0 = a * F * t0 ** n;
function inverse(xm, ym, out) {
  const dx = xm - FE, dy = rho0 - (ym - FN);
  const rho = Math.sign(n) * Math.sqrt(dx * dx + dy * dy);
  const theta = Math.atan2(dx, dy);
  const t = (rho / (a * F)) ** (1 / n);
  let phi = Math.PI / 2 - 2 * Math.atan(t);
  for (let i = 0; i < 6; i++) {
    const es = e * Math.sin(phi);
    phi = Math.PI / 2 - 2 * Math.atan(t * ((1 - es) / (1 + es)) ** (e / 2));
  }
  out.lat = phi / rad; out.lon = (theta / n + lam0) / rad;
  return out;
}

// ---- the bare earth the heights are measured from (assets/map/fruitport/detail.i16.gz) ----
const map = JSON.parse(fs.readFileSync(path.join(HERE, '../../assets/map/fruitport/map.json'), 'utf8'));
const D = map.detail, N = D.nx, NZ = D.nz, ground0 = map.origin.ground;
const det = new Int16Array(zlib.gunzipSync(fs.readFileSync(path.join(HERE, '../../assets/map/fruitport', D.file))).buffer.slice(0));
for (let i = 1; i < N; i++) det[i] += det[i - 1];
for (let j = 1; j < NZ; j++) {
  const r = j * N;
  det[r] += det[r - N];
  for (let i = 1; i < N; i++) det[r + i] += det[r + i - 1] + det[r + i - N] - det[r + i - N - 1];
}
const groundAt = (k) => det[k] * D.step + ground0;   // metres above sea level

const top = new Uint16Array(N * NZ), hit = new Uint8Array(N * NZ), all = new Uint8Array(N * NZ);
const ll = {};
let points = 0, kept = 0, gErr = 0, gN = 0;

const tiles = fs.readdirSync(LPC).filter((f) => f.endsWith('.laz'));
for (const [ti, file] of tiles.entries()) {
  const las = path.join(TMP, file.replace('.laz', '.las'));
  execFileSync(LASZIP, ['-i', path.join(LPC, file), '-o', las], { stdio: 'ignore' });
  const b = fs.readFileSync(las);
  fs.unlinkSync(las);
  if (b.toString('ascii', 0, 4) !== 'LASF' || (b[104] & 63) !== 6) throw new Error(`${file}: expected LAS point format 6`);
  const off = b.readUInt32LE(96), rlen = b.readUInt16LE(105), cnt = Number(b.readBigUInt64LE(247));
  const sx = b.readDoubleLE(131), sy = b.readDoubleLE(139), sz = b.readDoubleLE(147);
  const ox = b.readDoubleLE(155), oy = b.readDoubleLE(163), oz = b.readDoubleLE(171);
  for (let p = 0; p < cnt; p++) {
    const q = off + p * rlen;
    const cls = b[q + 16];
    if (cls !== 1 && cls !== 2) continue;
    inverse((b.readInt32LE(q) * sx + ox) * FT, (b.readInt32LE(q + 4) * sy + oy) * FT, ll);
    const x = (ll.lon - LON0) * M_LON, z = -(ll.lat - LAT0) * M_LAT;
    const i = Math.floor(x - D.x0), j = Math.floor(z - D.z0);
    if (i < 0 || j < 0 || i >= N || j >= NZ) continue;
    points++;
    const k = j * N + i;
    const hgt = (b.readInt32LE(q + 8) * sz + oz) * FT - groundAt(k);
    if (cls === 2) { if (gN < 2e6) { gErr += Math.abs(hgt); gN++; } }
    const first = (b[q + 14] & 15) === 1;
    if (first && all[k] < 255) all[k]++;
    if (cls === 1 && hgt >= 2) {
      if (first && hit[k] < 255) hit[k]++;
      if (hgt < 60) { const c = Math.round(hgt * 100); if (c > top[k]) top[k] = c; }
      kept++;
    }
  }
  process.stdout.write(`\r${ti + 1}/${tiles.length} tiles, ${(points / 1e6).toFixed(1)} M points in the core   `);
}
const out = Buffer.alloc(N * NZ * 4);
Buffer.from(top.buffer).copy(out, 0);
Buffer.from(hit.buffer).copy(out, N * NZ * 2);
Buffer.from(all.buffer).copy(out, N * NZ * 3);
fs.writeFileSync(path.join(LPC, 'grid.bin'), out);
fs.writeFileSync(path.join(LPC, 'grid.json'), JSON.stringify({ x0: D.x0, z0: D.z0, nx: N, nz: NZ, cell: 1,
  layout: 'Uint16 top cm[n], Uint8 hit[n], Uint8 all[n]', source: 'USGS 3DEP LPC MI_16CountiesFEMA2015 (Muskegon 2015, flown April 2016)' }));
console.log(`\n${(points / 1e6).toFixed(1)} M points, ${(kept / 1e6).toFixed(1)} M above 2 m; ground points vs the lidar DEM: mean |error| ${(gErr / gN * 100).toFixed(1)} cm`);
