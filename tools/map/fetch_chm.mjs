// Fetches Meta / WRI's 1 m global canopy height map (Tolan et al. 2024, CC BY 4.0,
// s3://dataforgood-fb-data/forests/v1/alsgedi_global_v6_float/chm/) over the map's
// lidar core, reading only the rows it needs from the cloud GeoTIFF with HTTP ranges.
// One-time, no packages:
//
//   node tools/map/fetch_chm.mjs [half-size in metres, default 2048]
//
// The tiles are zoom-9 quadkeys in EPSG:3857: BigTIFF, 65536 x 65536 uint8 (canopy
// height in whole metres), deflate with a horizontal predictor, one strip per row.
// Writes tools/map/source/chm/chm_core.bin (uint8, row-major, north row first) and
// chm_core.json (its Mercator origin and pixel size). import.mjs resamples it.

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'source', 'chm');
fs.mkdirSync(OUT, { recursive: true });

const LAT0 = 43.12875, LON0 = -86.15942;
const M_LAT = 111070, M_LON = 111320 * Math.cos(LAT0 * Math.PI / 180);
const HALF = (+process.argv[2] || 2048) + 64;          // a little margin for the resampler
const TILE = '030222123';
const URL = `https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/${TILE}.tif`;
const R = 6378137;
const merc = (lon, lat) => [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];

async function range(a, b) {
  for (let t = 0; ; t++) {
    try {
      const r = await fetch(URL, { headers: { Range: `bytes=${a}-${b}` } });
      if (r.status !== 206) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (t >= 5) throw e;
      await new Promise((res) => setTimeout(res, 2000 * (t + 1)));
    }
  }
}

// ---- the header (BigTIFF, little-endian) -------------------------------------------
const head = await range(0, (4 << 20) - 1);
if (head.toString('ascii', 0, 2) !== 'II' || head.readUInt16LE(2) !== 43) throw new Error('expected a little-endian BigTIFF');
const u16 = (o) => head.readUInt16LE(o), u64 = (o) => Number(head.readBigUInt64LE(o));
const ifd = u64(8), n = u64(ifd), tags = {};
for (let i = 0; i < n; i++) {
  const e = ifd + 8 + i * 20, tag = u16(e), type = u16(e + 2), cnt = u64(e + 4);
  const sz = { 1: 1, 2: 1, 3: 2, 4: 4, 12: 8, 16: 8 }[type] || 1;
  tags[tag] = { type, cnt, at: cnt * sz <= 8 ? e + 12 : u64(e + 12) };
}
const val = (tag) => { const t = tags[tag]; return t.type === 3 ? u16(t.at) : t.type === 4 ? head.readUInt32LE(t.at) : u64(t.at); };
const W = val(256), H = val(257);
if (val(259) !== 8 || val(258) !== 8 || val(278) !== 1 || val(317) !== 2) throw new Error('unexpected CHM layout');
const scale = [0, 1].map((k) => head.readDoubleLE(tags[33550].at + k * 8));
const tie = [3, 4].map((k) => head.readDoubleLE(tags[33922].at + k * 8));
const offAt = tags[273].at, cntAt = tags[279].at;
if (offAt + H * 8 > head.length || cntAt + H * 8 > head.length) throw new Error('strip tables beyond the header read');
const stripOff = (r) => u64(offAt + r * 8), stripLen = (r) => u64(cntAt + r * 8);

// ---- the rows and columns over the core ---------------------------------------------
const corners = [[-HALF, -HALF], [HALF, -HALF], [-HALF, HALF], [HALF, HALF]]
  .map(([x, z]) => merc(LON0 + x / M_LON, LAT0 - z / M_LAT));
const mx0 = Math.min(...corners.map((c) => c[0])), mx1 = Math.max(...corners.map((c) => c[0]));
const my0 = Math.min(...corners.map((c) => c[1])), my1 = Math.max(...corners.map((c) => c[1]));
const c0 = Math.floor((mx0 - tie[0]) / scale[0]), c1 = Math.ceil((mx1 - tie[0]) / scale[0]);
const r0 = Math.floor((tie[1] - my1) / scale[1]), r1 = Math.ceil((tie[1] - my0) / scale[1]);
if (c0 < 0 || r0 < 0 || c1 > W || r1 > H) throw new Error(`core falls outside tile ${TILE}`);
const cw = c1 - c0, rh = r1 - r0;
console.log(`tile ${TILE}: rows ${r0}..${r1}, cols ${c0}..${c1} (${cw} x ${rh} px @ ${scale[0].toFixed(3)} m Mercator)`);

const out = new Uint8Array(cw * rh);
const CHUNK = 256;   // rows per range request
for (let r = r0; r < r1; r += CHUNK) {
  const re = Math.min(r1, r + CHUNK);
  let a = Infinity, b = 0;
  for (let k = r; k < re; k++) { a = Math.min(a, stripOff(k)); b = Math.max(b, stripOff(k) + stripLen(k)); }
  const buf = await range(a, b - 1);
  for (let k = r; k < re; k++) {
    const raw = zlib.inflateSync(buf.subarray(stripOff(k) - a, stripOff(k) - a + stripLen(k)));
    for (let i = 1; i < raw.length; i++) raw[i] = (raw[i] + raw[i - 1]) & 255;   // undo the predictor
    out.set(raw.subarray(c0, c1), (k - r0) * cw);
  }
  process.stdout.write(`\r${Math.round((re - r0) / rh * 100)}%  (${((b - a) / 1e6).toFixed(1)} MB)   `);
}
fs.writeFileSync(path.join(OUT, 'chm_core.bin'), out);
fs.writeFileSync(path.join(OUT, 'chm_core.json'), JSON.stringify({
  tile: TILE, width: cw, height: rh, mx0: tie[0] + c0 * scale[0], my0: tie[1] - r0 * scale[1], px: scale[0],
  source: 'Meta/WRI global canopy height 1 m v1 (Tolan et al. 2024), CC BY 4.0',
}));
console.log(`\nwrote chm_core.bin ${cw} x ${rh}`);
