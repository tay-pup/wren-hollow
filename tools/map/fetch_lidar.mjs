// Fetches the USGS 3DEP 1 m lidar terrain (bare earth, project MI_Muskegon_2015,
// flown April 2016; public domain) for the detailed core of the map, in 1024 m
// blocks, from the 3DEP ImageServer. One-time, no packages:
//
//   node tools/map/fetch_lidar.mjs [half-size in metres, default 2048]
//
// Writes tools/map/source/lidar/b_<x>_<z>.tif (gitignored). Each block is an
// uncompressed float32 GeoTIFF in EPSG:4326. The server keeps pixels square in
// degrees, so a 1024 m block is asked for as PX x 1024 pixels (about 0.73 m east-west,
// 1 m north-south: a 1024 x 1024 request comes back stretched and shifted);
// import.mjs resamples it onto the game's 1 m grid.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'source', 'lidar');
fs.mkdirSync(OUT, { recursive: true });

const LAT0 = 43.12875, LON0 = -86.15942;
const M_LAT = 111070, M_LON = 111320 * Math.cos(LAT0 * Math.PI / 180);
const HALF = +process.argv[2] || 2048, B = 1024;
const PX = Math.round(B * M_LAT / M_LON);   // pixels across, for square-degree pixels
const SERVICE = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage';

for (let z = -HALF; z < HALF; z += B) {
  for (let x = -HALF; x < HALF; x += B) {
    const file = path.join(OUT, `b_${x}_${z}.tif`);
    if (fs.existsSync(file) && fs.statSync(file).size > PX * B * 4) continue;
    const w = LON0 + x / M_LON, e = LON0 + (x + B) / M_LON;
    const n = LAT0 - z / M_LAT, s = LAT0 - (z + B) / M_LAT;
    const q = new URLSearchParams({
      bbox: `${w},${s},${e},${n}`, bboxSR: '4326', imageSR: '4326', size: `${PX},${B}`,
      format: 'tiff', pixelType: 'F32', compression: 'None',
      interpolation: 'RSP_BilinearInterpolation', f: 'image',
    });
    for (let tries = 0; ; tries++) {
      try {
        const r = await fetch(`${SERVICE}?${q}`);
        const buf = Buffer.from(await r.arrayBuffer());
        if (!r.ok || buf.toString('ascii', 0, 2) !== 'II') throw new Error(`HTTP ${r.status}: ${buf.toString('utf8', 0, 200)}`);
        fs.writeFileSync(file, buf);
        console.log(`b_${x}_${z}  ${(buf.length / 1e6).toFixed(1)} MB`);
        break;
      } catch (err) {
        if (tries >= 4) throw err;
        console.log(`retry b_${x}_${z}: ${err.message}`);
        await new Promise((res) => setTimeout(res, 3000 * (tries + 1)));
      }
    }
  }
}
