// Fetches the USGS 3DEP lidar point cloud (project MI_16CountiesFEMA2015, the
// Muskegon 2015 survey flown April 2016; public domain) over the map's core: the
// tile list comes from The National Map API, the LAZ files from rockyweb.usgs.gov.
// One-time, no packages:
//
//   node tools/map/fetch_lpc.mjs
//
// Writes tools/map/source/lpc/*.laz (gitignored). import_lpc.mjs decodes them with
// LASzip (tools/map/source/lastools/laszip64.exe, from the LAStools release).

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'source', 'lpc');
fs.mkdirSync(OUT, { recursive: true });

const PROJECT = 'MI_16CountiesFEMA2015';
// the lidar core (x/z -2048..2048 from 211 5th Ave), or a smaller box: node fetch_lpc.mjs W,S,E,N
const BBOX = process.argv[2] || '-86.185,43.110,-86.134,43.147';
const api = `https://tnmaccess.nationalmap.gov/api/v1/products?datasets=${encodeURIComponent('Lidar Point Cloud (LPC)')}&bbox=${BBOX}&max=200&outputFormat=JSON`;

const list = await (await fetch(api)).json();
const items = list.items.filter((it) => it.title.includes(PROJECT));
console.log(`${items.length} tiles of ${PROJECT}`);

let i = 0;
async function worker() {
  while (i < items.length) {
    const it = items[i++];
    const file = path.join(OUT, path.basename(it.downloadURL));
    if (fs.existsSync(file) && fs.statSync(file).size === it.sizeInBytes) continue;
    for (let t = 0; ; t++) {
      try {
        const r = await fetch(it.downloadURL);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const buf = Buffer.from(await r.arrayBuffer());
        fs.writeFileSync(file, buf);
        console.log(`${path.basename(file)}  ${(buf.length / 1e6).toFixed(1)} MB`);
        break;
      } catch (e) {
        if (t >= 4) throw e;
        await new Promise((res) => setTimeout(res, 3000 * (t + 1)));
      }
    }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log('done');
