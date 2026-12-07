import { FRONT_PAVE, FRONT_ISLANDS, UNPAVE, STADIUM, stadiumDist, CAMPUS_DRIVES } from './regions/campusTrace.js';
import { fbm2, noise2, smoothstep } from '../core/rng.js';
import { trackedFetch } from '../core/LoadProgress.js';

// The real map (docs/world/CITY.md): Fruitport Township's terrain, land cover,
// roads and buildings, baked by tools/map/import.mjs into assets/map/fruitport/.
// Game metres: x east, z south, origin at 211 5th Ave, y relative to its ground.
//
// Land-cover classes (USGS NLCD 2021).
export const COVER = {
  WATER: 11, OPEN_DEV: 21, LOW_DEV: 22, MID_DEV: 23, HIGH_DEV: 24, BARREN: 31,
  DECIDUOUS: 41, EVERGREEN: 42, MIXED: 43, SHRUB: 52, GRASS: 71, PASTURE: 81, CROPS: 82,
  WOODY_WETLAND: 90, MARSH: 95,
};
export const isForest = (c) => c === 41 || c === 42 || c === 43 || c === 90;
export const isDeveloped = (c) => c >= 21 && c <= 24;

const BUCKET = 50;

// The school lots and drives are paved, plowed asphalt. The aerial-photo pave map
// misses some of them (the front lot of the high school sits where the old school's
// outline was, and the import blanked the ground under buildings), so every lot from
// the map is filled in, and every drive on the campus is stamped along its line.
function paveCampus(m) {
  const P = m.pave, d = P.data, c = P.cell;
  const set = (x, z) => {
    const i = Math.floor((x - P.x0) / c), j = Math.floor((z - P.z0) / c);
    if (i >= 0 && j >= 0 && i < P.nx && j < P.nz) d[j * P.nx + i] = 255;
  };
  const fillPoly = (pts, fn) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let z = z0; z <= z1; z += c) for (let x = x0; x <= x1; x += c) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, zi] = pts[i], [xj, zj] = pts[j];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      }
      if (inside) fn(x, z);
    }
  };
  for (const { pts } of m.campus.parking) fillPoly(pts, set);
  // the front of the high school: plaza, drop-off loop and the east lot, traced from
  // the NAIP aerial (public domain); planted islands stay unpaved, so they hold snow
  fillPoly(FRONT_PAVE, set);
  for (const [x, z, a, b] of FRONT_ISLANDS) for (let u = -a; u <= a; u += c * 0.5) for (let v = -b; v <= b; v += c * 0.5)
    if ((u * u) / (a * a) + (v * v) / (b * b) <= 1) { const i = Math.floor((x + u - P.x0) / c), j = Math.floor((z + v - P.z0) / c); if (i >= 0 && j >= 0 && i < P.nx && j < P.nz) d[j * P.nx + i] = 0; }
  for (const [x0, z0, x1, z1] of UNPAVE) for (let z = z0 + c * 0.5; z < z1; z += c) for (let x = x0 + c * 0.5; x < x1; x += c) {
    const i = Math.floor((x - P.x0) / c), j = Math.floor((z - P.z0) / c);
    if (i >= 0 && j >= 0 && i < P.nx && j < P.nz) d[j * P.nx + i] = 0;
  }
  // the stadium: an asphalt track ring around a snowed-over infield
  {
    const R = STADIUM.r0 + STADIUM.lanes * STADIUM.lane + 0.6, ext = STADIUM.half + R;
    for (let z = STADIUM.cz - ext; z <= STADIUM.cz + ext; z += c * 0.5) for (let x = STADIUM.cx - ext; x <= STADIUM.cx + ext; x += c * 0.5) {
      const r = stadiumDist(x, z), i = Math.floor((x - P.x0) / c), j = Math.floor((z - P.z0) / c);
      if (i < 0 || j < 0 || i >= P.nx || j >= P.nz) continue;
      if (r < STADIUM.r0 - 0.3) d[j * P.nx + i] = 0;
      else if (r <= R) d[j * P.nx + i] = 255;
    }
  }
  const box = { x0: -1100, x1: -40, z0: -520, z1: 70 };
  for (const r of m.roads) {
    if (r.kind !== 'drive') continue;
    if (!r.pts.some(([x, z]) => x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1)) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t <= L; t += c * 0.5) {
        const x = ax + ((bx - ax) * t) / L, z = az + ((bz - az) * t) / L;
        for (let u = -3.2; u <= 3.2; u += c * 0.5) for (let v = -3.2; v <= 3.2; v += c * 0.5) if (u * u + v * v <= 10.2) set(x + u, z + v);
      }
    }
  }
}   // spatial hash for roads and buildings, metres
const DETAIL_BLEND = 150; // metres over which the lidar core fades into the 10 m grid

// The lidar core file: gzipped Int16 residuals from a plane predictor (import.mjs).
// Decoded in place into heights, in steps of D.step metres.
// A gzipped file as an ArrayBuffer. A host may already have undone the gzip
// (Content-Encoding); otherwise it's unzipped here.
// While the map loads, fetches report their bytes here (the loading screen bar).
let onBytes = null;
// Give the loading screen a frame between the heavier steps.
const breathe = () => new Promise((r) => setTimeout(r, 0));
const get = (url) => trackedFetch(url, onBytes);

async function loadGz(url) {
  const res = await get(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const b = new Uint8Array(buf, 0, 2);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

async function loadDetail(url, D) {
  const buf = await loadGz(url);
  await breathe();
  const a = new Int16Array(buf), n = D.nx;
  if (a.length !== D.nx * D.nz) throw new Error(`${url}: expected ${D.nx * D.nz} samples, got ${a.length}`);
  for (let i = 1; i < n; i++) a[i] += a[i - 1];
  for (let j = 1; j < D.nz; j++) {
    const r = j * n;
    a[r] += a[r - n];
    for (let i = 1; i < n; i++) a[r + i] += a[r + i - 1] + a[r + i - n] - a[r + i - n - 1];
  }
  return a;
}

export class MapData {
  // bytes(delta, total): optional download progress (core/LoadProgress.js)
  static async load(base = 'assets/map/fruitport/', bytes = null) {
    onBytes = bytes;
    try { return await MapData.loadFrom(base); } finally { onBytes = null; }
  }

  static async loadFrom(base) {
    let fp = null, pave = null;
    const json = await get(base + 'map.json').then((r) => r.json());
    if (base.includes('fruitport')) json.roads.push(...CAMPUS_DRIVES.map((r) => ({ ...r, pts: r.pts.map((p) => p.slice()) })));
    const [h, c, d, t, cn] = await Promise.all([
      get(base + 'height.bin').then((r) => r.arrayBuffer()),
      get(base + 'cover.bin').then((r) => r.arrayBuffer()),
      json.detail ? loadDetail(base + json.detail.file, json.detail) : null,
      json.trees ? loadGz(base + json.trees.file) : null,
      json.trees ? loadGz(base + json.trees.canopy.file) : null,
      json.footprints ? loadGz(base + json.footprints.file) : null,
      json.pave ? loadGz(base + json.pave.file) : null,
    ]).then((r) => { fp = r[5]; pave = r[6]; return r; });
    await breathe();
    const m = new MapData(json, new Int16Array(h), new Uint8Array(c), d, t, cn);
    await breathe();
    if (fp) m.addFootprints(fp);
    await breathe();
    // Paved ground over the core (driveways, lots, sidewalks) from the 2022 aerial
    // imagery: the paved share of each 1 m cell, 0..255 (import.mjs).
    if (pave) m.pave = { ...json.pave, data: new Uint8Array(pave) };
    // The play area (play_area.json): where the player can go. Optional.
    m.playArea = await fetch(base + 'play_area.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    // The school campus: pitches, lots, aisles, fences, bleachers (tools/map/campus.mjs). Optional.
    m.campus = await fetch(base + 'campus.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    await breathe();
    if (m.campus && m.pave) paveCampus(m);
    return m;
  }

  constructor(json, height, cover, detail = null, trees = null, canopy = null) {
    this.json = json;
    const g = json.grid;
    this.x0 = g.x0; this.z0 = g.z0; this.nx = g.nx; this.nz = g.nz; this.cell = g.cell;
    this.x1 = this.x0 + this.nx * this.cell; this.z1 = this.z0 + this.nz * this.cell;
    this.height = height;
    this.cover = cover;
    // The 1 m lidar core (import.mjs): heights in steps of D.step metres.
    if (detail) {
      const D = json.detail;
      this.detail = detail;
      this.dx0 = D.x0; this.dz0 = D.z0; this.dnx = D.nx; this.dnz = D.nz; this.dstep = D.step;
      this.dx1 = D.x0 + D.nx; this.dz1 = D.z0 + D.nz;
    }
    // The core's real trees (import.mjs): every crown's position, height, radius and
    // evergreen-ness, and the canopy height on a 2 m grid (from the 2016 lidar survey).
    if (trees && canopy) {
      const T = json.trees, n = T.count;
      this.trees = {
        n,
        x: new Int16Array(trees, 0, n), z: new Int16Array(trees, n * 2, n),
        h: new Uint8Array(trees, n * 4, n), r: new Uint8Array(trees, n * 5, n),
        // evergreen-ness from the leaf-off lidar (0..254; 255 = unknown), when the file has it
        e: trees.byteLength >= n * 7 ? new Uint8Array(trees, n * 6, n) : null,
      };
      const K = T.canopy;
      this.canopy = new Uint8Array(canopy);
      this.cx0 = K.x0; this.cz0 = K.z0; this.cnx = K.nx; this.cnz = K.nz; this.ccell = K.cell;
    }
    this.named = json.named;
    this.roads = json.roads;
    this.water = json.water;
    // Buildings as objects (the JSON stores compact rows).
    const F = json.buildingFields;
    this.buildings = json.buildings.map((row) => {
      const o = {};
      F.forEach((k, i) => { o[k] = row[i]; });
      return o;
    });
    // Each water body's surface: the lowest ground on its shore.
    for (const w of this.water) {
      let lo = Infinity;
      for (const [x, z] of w.pts) lo = Math.min(lo, this.rawHeight(x, z));
      w.level = Number.isFinite(lo) ? lo : 0;
    }
    this.lake = this.water.reduce((a, b) => (!a || b.pts.length > a.pts.length ? b : a), null);
    this.roadHash = new Map();
    this.buildingHash = new Map();
    for (const r of this.roads) {
      r.half = r.w / 2;
      for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (BUCKET * 0.5)));
        for (let k = 0; k <= n; k++) this.addTo(this.roadHash, ax + (bx - ax) * k / n, az + (bz - az) * k / n, r);
      }
    }
  }

  // Each building's real outline (buildings.bin.gz, import.mjs), as b.pts: [[x, z], ...]
  // in world metres, counter-clockwise or not (callers don't care).
  addFootprints(buf) {
    const dv = new DataView(buf), n = dv.getUint32(0, true);
    if (n !== this.buildings.length) { console.warn('[map] footprints do not match the buildings; using rectangles'); return; }
    let o = 4 + n * 2;
    for (let i = 0; i < n; i++) {
      const b = this.buildings[i], k = dv.getUint16(4 + i * 2, true), pts = new Array(k);
      for (let j = 0; j < k; j++, o += 4) pts[j] = [b.cx + dv.getInt16(o, true) / 10, b.cz + dv.getInt16(o + 2, true) / 10];
      b.pts = pts;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      b.box = [x0, z0, x1, z1];
      for (let bx = Math.floor(x0 / BUCKET); bx <= Math.floor(x1 / BUCKET); bx++) {
        for (let bz = Math.floor(z0 / BUCKET); bz <= Math.floor(z1 / BUCKET); bz++) this.addTo(this.buildingHash, bx * BUCKET, bz * BUCKET, b);
      }
    }
  }

  // The building whose real outline holds (x, z), within margin metres of its walls; or null.
  buildingAt(x, z, margin = 0) {
    const s = this.buildingHash.get(`${Math.floor(x / BUCKET)},${Math.floor(z / BUCKET)}`);
    if (!s) return null;
    for (const b of s) {
      const [x0, z0, x1, z1] = b.box;
      if (x < x0 - margin || x > x1 + margin || z < z0 - margin || z > z1 + margin) continue;
      const p = b.pts;
      let inside = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [ax, az] = p[i], [bx, bz] = p[j];
        if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
        if (margin > 0) {
          const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
          if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < margin * margin) return b;
        }
      }
      if (inside) return b;
    }
    return null;
  }

  addTo(hash, x, z, item) {
    const key = `${Math.floor(x / BUCKET)},${Math.floor(z / BUCKET)}`;
    let s = hash.get(key);
    if (!s) hash.set(key, (s = new Set()));
    s.add(item);
  }

  inside(x, z) { return x > this.x0 && x < this.x1 && z > this.z0 && z < this.z1; }

  // ---- rasters -------------------------------------------------------------------
  // Real ground: the 1 m lidar core where there is one, blended over its last
  // DETAIL_BLEND metres into the 10 m grid that covers the whole township.
  rawHeight(x, z) {
    if (this.detail) {
      const edge = Math.min(x - this.dx0, this.dx1 - x, z - this.dz0, this.dz1 - z);
      if (edge > 1) {
        const d = this.detailHeight(x, z);
        if (edge >= DETAIL_BLEND) return d;
        const t = smoothstep(1, DETAIL_BLEND, edge);
        return this.coarseHeight(x, z) * (1 - t) + d * t;
      }
    }
    return this.coarseHeight(x, z);
  }

  // How much the lidar core decides the ground here (0 outside it, 1 well inside).
  detailWeight(x, z) {
    if (!this.detail) return 0;
    const edge = Math.min(x - this.dx0, this.dx1 - x, z - this.dz0, this.dz1 - z);
    return edge <= 1 ? 0 : smoothstep(1, DETAIL_BLEND, edge);
  }

  detailHeight(x, z) {
    const fx = x - this.dx0 - 0.5, fz = z - this.dz0 - 0.5;
    const i = Math.max(0, Math.min(this.dnx - 2, Math.floor(fx))), j = Math.max(0, Math.min(this.dnz - 2, Math.floor(fz)));
    const tx = Math.min(1, Math.max(0, fx - i)), tz = Math.min(1, Math.max(0, fz - j));
    const H = this.detail, n = this.dnx, k = j * n + i;
    return ((H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + n] * (1 - tx) + H[k + n + 1] * tx) * tz) * this.dstep;
  }

  coarseHeight(x, z) {
    const fx = (x - this.x0) / this.cell - 0.5, fz = (z - this.z0) / this.cell - 0.5;
    const i = Math.max(0, Math.min(this.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(this.nz - 2, Math.floor(fz)));
    const tx = Math.min(1, Math.max(0, fx - i)), tz = Math.min(1, Math.max(0, fz - j));
    const H = this.height, n = this.nx, k = j * n + i;
    const a = H[k], b = H[k + 1], c = H[k + n], d = H[k + n + 1];
    return ((a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz) * 0.1;
  }

  coverAt(x, z) {
    const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return 0;
    return this.cover[j * this.nx + i];
  }

  // How much of a 3x3-cell neighbourhood is water (0..1), smoothly: carves
  // lake beds and gives the shore a slope instead of a 10 m step.
  waterAt(x, z) {
    const fx = (x - this.x0) / this.cell - 0.5, fz = (z - this.z0) / this.cell - 0.5;
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const w = (ii, jj) => (this.coverAtCell(ii, jj) === 11 ? 1 : 0);
    return (w(i, j) * (1 - tx) + w(i + 1, j) * tx) * (1 - tz) + (w(i, j + 1) * (1 - tx) + w(i + 1, j + 1) * tx) * tz;
  }
  coverAtCell(i, j) { return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 0 : this.cover[j * this.nx + i]; }

  // Ground height: the real terrain, lake beds carved 2.5 m below the water,
  // a little small-scale roughness, and beyond the data a gentle fade to the
  // same plain (the far closures will hide that edge).
  heightAt(x, z) {
    const margin = 600;
    const out = Math.max(this.x0 - x, x - this.x1, this.z0 - z, z - this.z1, 0);
    const cx = Math.min(Math.max(x, this.x0 + 1), this.x1 - 1), cz = Math.min(Math.max(z, this.z0 + 1), this.z1 - 1);
    let h = this.rawHeight(cx, cz);
    if (out <= 0) {
      const wet = this.waterAt(x, z);
      if (wet > 0) h -= 2.5 * smoothstep(0, 1, wet);
    }
    // Small roughness only where the ground is the 10 m grid; the lidar has the real bumps.
    const rough = 1 - this.detailWeight(x, z);
    if (rough > 0) h += (fbm2(x * 0.03 + 3.1, z * 0.03 - 7.4, 2) - 0.5) * 0.35 * rough;
    if (out > 0) h += (fbm2(x * 0.002, z * 0.002, 3) - 0.5) * 18 * smoothstep(0, margin * 3, out);
    return h;
  }

  // Canopy height in metres where the core has it, -1 elsewhere.
  canopyAt(x, z) {
    if (!this.canopy) return -1;
    const i = Math.floor((x - this.cx0) / this.ccell), j = Math.floor((z - this.cz0) / this.ccell);
    if (i < 0 || j < 0 || i >= this.cnx || j >= this.cnz) return -1;
    return this.canopy[j * this.cnx + i];
  }

  // ---- roads -----------------------------------------------------------------------
  // Nearest road edge: { d (metres past its edge, negative = on it), road, x, z, t (unit tangent) }.
  nearestRoad(x, z, { kinds = null, exclude = null, radius = 1 } = {}, out = {}) {
    out.d = Infinity; out.road = null;
    const bi = Math.floor(x / BUCKET), bj = Math.floor(z / BUCKET);
    for (let a = -radius; a <= radius; a++) for (let c = -radius; c <= radius; c++) {
      const set = this.roadHash.get(`${bi + a},${bj + c}`);
      if (!set) continue;
      for (const r of set) {
        if (r === exclude || (kinds && !kinds.includes(r.kind))) continue;
        const P = r.pts;
        for (let k = 1; k < P.length; k++) {
          const ax = P[k - 1][0], az = P[k - 1][1], dx = P[k][0] - ax, dz = P[k][1] - az;
          if (Math.min(ax, ax + dx) - x > 60 || x - Math.max(ax, ax + dx) > 60 || Math.min(az, az + dz) - z > 60 || z - Math.max(az, az + dz) > 60) continue;
          const L = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
          const px = ax + dx * t, pz = az + dz * t;
          const d = Math.hypot(x - px, z - pz) - r.half;
          if (d < out.d) { const l = Math.sqrt(L); out.d = d; out.road = r; out.x = px; out.z = pz; out.tx = dx / l; out.tz = dz / l; }
        }
      }
    }
    return out;
  }
}

// Soft, cheap variety for anything placed from the map.
export const jitter = (x, z, s = 1) => (noise2(x * 0.37 * s, z * 0.37 * s) - 0.5) * 2;
