import * as THREE from 'three';
import { fbm2, ridge2, smoothstep, noise2 } from '../core/rng.js';
import { SURF } from '../render/GeometryBuilder.js';
import { isForest, isDeveloped } from './MapData.js';

const _c = new THREE.Color();
const GRASS = new THREE.Color('#353a24');
const GRASS_DRY = new THREE.Color('#4a4430');
const DIRT = new THREE.Color('#2e2820');
const ROCK = new THREE.Color('#3f3f45');
const SNOW = new THREE.Color('#b9bfcf');
const LAWN = new THREE.Color('#3c4129');
const FIELD = new THREE.Color('#57503a');
const FLOOR = new THREE.Color('#2a241d');     // leaf litter under the woods
const MARSH = new THREE.Color('#3a3a2a');
const BED = new THREE.Color('#1a1c1c');       // lake bed

const SEGS = 32;          // quads per tile edge (33x33 vertices)
const FALLBACK_LEVEL = 2; // 4 km tiles: always built, always cover the world

// Analytic heightfield: flat-ish valley town, wooded hills, the ridge, and a
// vast ring of ridged ranges beyond (ENGINE.md §6.5).
//
// Meshed as a quadtree around the camera: 64 m tiles at your feet (2 m spacing)
// out to 4 km tiles on the horizon, every tile 32x32 quads. Tiles are built
// from a queue within a per-frame time budget, nearest first, and cached;
// skirts hide seams between levels. A missing tile is covered by its nearest
// built ancestor (or its built children) until it's ready, so there are no holes.
export class Terrain {
  constructor({ size = 16384, minTile = 64, townRadius = 260, map = null } = {}) {
    // With the real map (MapData) the ground, cover and canopy come from it.
    this.map = map;
    this.size = map ? 32768 : size;
    // The real map's 1 m lidar core gets 32 m tiles at your feet (1 m spacing), so the
    // ground you see is the ground you walk on and things are placed on.
    this.minTile = map?.detail ? 32 : minTile;
    this.townRadius = townRadius;
    this.detail = 2.8;
    this.viewDist = 6000;
    this.tiles = new Map();   // key -> { mesh, level, used }
    this.queue = [];
    this.shown = new Set();
    this.lastCam = new THREE.Vector3(Infinity, 0, 0);
    this.stats = { tiles: 0, shown: 0, queued: 0, built: 0, fogged: 0 };
    this.visibleAt = null;   // optional (x, y, z) -> bool fog test (World sets it)
    this.frame = 0;
  }

  heightAt(x, z) {
    if (this.map) return this.map.heightAt(x, z);
    const r = Math.hypot(x, z);
    const wild = smoothstep(this.townRadius, this.townRadius * 2, r);
    let h = (fbm2(x * 0.008 + 3.1, z * 0.008 - 7.4, 3) - 0.5) * 2.6;
    h += fbm2(x * 0.004 + 10, z * 0.004 - 3, 4) * 46 * wild;
    h += ridge2(x * 0.0026 + 5, z * 0.0026 + 1, 5) * 230 * smoothstep(380, 760, r);
    if (r > 900) {
      // The ranges: domain-warped ridges (so crests bend and branch) on top of
      // broad massifs and the valleys between them.
      const far = smoothstep(900, 3400, r);
      const wx = x + (fbm2(x * 0.0006 + 2, z * 0.0006 - 5, 3) - 0.5) * 1600;
      const wz = z + (fbm2(x * 0.0006 - 9, z * 0.0006 + 4, 3) - 0.5) * 1600;
      const crest = ridge2(wx * 0.0007 + 11, wz * 0.0007 - 4, 6);
      const massif = fbm2(x * 0.00035 + 30, z * 0.00035 + 12, 3);
      h += (crest * crest * 900 + (massif - 0.42) * 420) * far;
    }
    return h;
  }

  // Ground classification used for color, surface and footstep sounds.
  surfaceAt(x, z, h, slope) {
    if (this.map) {
      const c = this.map.coverAt(x, z);
      return isDeveloped(c) || c === 71 || c === 81 || c === 82 ? 'grass' : 'dirt';
    }
    if (h > 95 + noise2(x * 0.02, z * 0.02) * 30) return 'snow';
    if (slope > 0.75) return 'rock';
    const r = Math.hypot(x, z);
    return r < this.townRadius * 1.05 ? 'grass' : 'dirt';
  }

  // How much of the ground is under forest canopy (0..1). Matches where
  // world/regions/forest.js plants trees; the terrain shader draws canopy here
  // past the tree draw distance.
  forestAt(x, z, h, slope) {
    if (this.map) {
      // In the core: the measured canopy (woods where it's tall, nothing where it isn't).
      const cv = this.map.canopyAt(x, z);
      if (cv >= 0) return smoothstep(4, 11, cv) * (0.85 + noise2(x * 0.02, z * 0.02) * 0.15);
      const c = this.map.coverAt(x, z);
      if (!isForest(c)) return c === 52 ? 0.25 : 0;
      return (c === 90 ? 0.7 : 0.85) + noise2(x * 0.02, z * 0.02) * 0.15;
    }
    const r = Math.hypot(x, z);
    if (r < 230 || slope > 0.55) return 0;
    const line = 260 + noise2(x * 0.004, z * 0.004) * 120;   // treeline
    if (h > line) return 0;
    const d = smoothstep(200, 300, r) * Math.min(1, 0.35 + fbm2(x * 0.01, z * 0.01, 3) * 0.9);
    return d * (1 - smoothstep(line - 60, line, h));
  }

  colorAt(x, z, h, slope, out) {
    if (this.map) {
      const c = this.map.coverAt(x, z), n = noise2(x * 0.05, z * 0.05);
      if (this.map.waterAt(x, z) > 0.5) return [out.copy(BED), SURF.ground];
      if (isForest(c)) return [out.copy(FLOOR).lerp(DIRT, n * 0.6), SURF.ground];
      if (c === 90 || c === 95) return [out.copy(MARSH).lerp(FLOOR, n), SURF.ground];
      if (c === 81 || c === 82) return [out.copy(FIELD).lerp(GRASS_DRY, n * 0.6), SURF.ground];
      return [out.copy(LAWN).lerp(GRASS_DRY, n * 0.5), SURF.ground];
    }
    const kind = this.surfaceAt(x, z, h, slope);
    const n = noise2(x * 0.05, z * 0.05);
    if (kind === 'snow') return [out.copy(SNOW).multiplyScalar(0.85 + n * 0.2), SURF.snow];
    if (kind === 'rock') return [out.copy(ROCK).multiplyScalar(0.8 + n * 0.4), SURF.plain];
    if (kind === 'grass') return [out.copy(GRASS).lerp(GRASS_DRY, n * 0.7), SURF.ground];
    return [out.copy(DIRT).lerp(GRASS, n * 0.5), SURF.ground];
  }

  buildTile(cx, cz, n) {
    const segs = SEGS, step = n / segs, x0 = cx - n / 2, z0 = cz - n / 2;
    const V = segs + 1;
    const heights = new Float32Array(V * V);
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) heights[j * V + i] = this.heightAt(x0 + i * step, z0 + j * step);

    const tris = segs * segs * 2 + segs * 16;
    // ~24 bytes a vertex: no normal attribute (the terrain shader derives flat
    // normals from screen-space derivatives) and 8-bit colors.
    const pos = new Float32Array(tris * 9), col = new Uint8Array(tris * 9), srf = new Float32Array(tris * 6);
    let k = 0;
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3();
    const emit = (a, b, c, canopy = -1) => {
      e1.subVectors(b, a); e2.subVectors(c, a);
      nn.crossVectors(e1, e2).normalize();
      const cxm = (a.x + b.x + c.x) / 3, czm = (a.z + b.z + c.z) / 3, hy = (a.y + b.y + c.y) / 3;
      const slope = 1 - nn.y;
      const [color, s] = this.colorAt(cxm, czm, hy, slope, _c);
      const f = canopy >= 0 ? canopy : this.forestAt(cxm, czm, hy, slope);
      for (const v of [a, b, c]) {
        pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z;
        col[k * 3] = Math.min(255, color.r * 255 + 0.5); col[k * 3 + 1] = Math.min(255, color.g * 255 + 0.5); col[k * 3 + 2] = Math.min(255, color.b * 255 + 0.5);
        srf[k * 2] = f; srf[k * 2 + 1] = s;
        k++;
      }
    };
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
    for (let j = 0; j < segs; j++) {
      for (let i = 0; i < segs; i++) {
        A.set(x0 + i * step, heights[j * V + i], z0 + j * step);
        B.set(x0 + (i + 1) * step, heights[j * V + i + 1], z0 + j * step);
        C.set(x0 + (i + 1) * step, heights[(j + 1) * V + i + 1], z0 + (j + 1) * step);
        D.set(x0 + i * step, heights[(j + 1) * V + i], z0 + (j + 1) * step);
        // CCW seen from above (+y): A -> D -> C, A -> C -> B
        emit(A, D, C);
        emit(A, C, B);
      }
    }
    // Skirts along the four edges hide cracks between tiles of different sizes.
    const depth = 2 + n * 0.025;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), a2 = new THREE.Vector3(), b2 = new THREE.Vector3();
    const skirt = (ax, az, bx, bz, ha, hb) => {
      a.set(ax, ha, az); b.set(bx, hb, bz);
      a2.set(ax, ha - depth, az); b2.set(bx, hb - depth, bz);
      emit(a, b, b2, 0); emit(a, b2, a2, 0);
      emit(a, b2, b, 0); emit(a, a2, b2, 0);
    };
    for (let i = 0; i < segs; i++) {
      skirt(x0 + i * step, z0, x0 + (i + 1) * step, z0, heights[i], heights[i + 1]);
      skirt(x0 + i * step, z0 + n, x0 + (i + 1) * step, z0 + n, heights[segs * V + i], heights[segs * V + i + 1]);
      skirt(x0, z0 + i * step, x0, z0 + (i + 1) * step, heights[i * V], heights[(i + 1) * V]);
      skirt(x0 + n, z0 + i * step, x0 + n, z0 + (i + 1) * step, heights[i * V + segs], heights[(i + 1) * V + segs]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, k * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col.slice(0, k * 3), 3, true));
    g.setAttribute('surf', new THREE.BufferAttribute(srf.slice(0, k * 2), 2));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    // Free the CPU copies once they're on the GPU (heights come from heightAt()).
    for (const a of Object.values(g.attributes)) a.onUpload(function () { this.array = null; });
    return g;
  }

  // ---- quadtree --------------------------------------------------------------
  node(level, ix, iz) {
    const size = this.size / (1 << level);
    return { level, ix, iz, size, cx: -this.size / 2 + (ix + 0.5) * size, cz: -this.size / 2 + (iz + 0.5) * size, key: `${level}:${ix}:${iz}` };
  }

  build(scene, material) {
    this.scene = scene;
    this.material = material;
    // The coarse fallback level is built up front so the world never has holes.
    const n = 1 << FALLBACK_LEVEL;
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) this.buildNode(this.node(FALLBACK_LEVEL, ix, iz));
  }

  buildNode(nd) {
    if (this.tiles.has(nd.key)) return this.tiles.get(nd.key);
    const geo = this.buildTile(nd.cx, nd.cz, nd.size);
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.matrixAutoUpdate = false;
    mesh.name = 'terrain';
    mesh.visible = false;
    this.scene.add(mesh);
    const bb = geo.boundingBox;
    const t = { mesh, level: nd.level, used: this.frame, minX: nd.cx - nd.size / 2, maxX: nd.cx + nd.size / 2, minZ: nd.cz - nd.size / 2, maxZ: nd.cz + nd.size / 2, maxY: bb.max.y, fogged: false };
    this.tiles.set(nd.key, t);
    this.stats.built++;
    return t;
  }

  // Leaves the camera wants at this position.
  select(cam) {
    const want = [];
    const F = this.detail * 0.4;
    const rec = (level, ix, iz) => {
      const nd = this.node(level, ix, iz);
      const dx = Math.max(Math.abs(cam.x - nd.cx) - nd.size / 2, 0);
      const dz = Math.max(Math.abs(cam.z - nd.cz) - nd.size / 2, 0);
      const d = Math.hypot(dx, dz);
      if (d > this.viewDist) return;
      if (nd.size > this.minTile && (level < FALLBACK_LEVEL || d < nd.size * F)) {
        for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) rec(level + 1, ix * 2 + i, iz * 2 + j);
      } else {
        nd.d = d;
        want.push(nd);
      }
    };
    rec(0, 0, 0);
    return want;
  }

  // Built tiles covering `nd` exactly from below (all four children, recursively), or null.
  covered(nd, depth = 0) {
    const t = this.tiles.get(nd.key);
    if (t) return [nd.key];
    if (depth > 2 || nd.size <= this.minTile) return null;
    const out = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const c = this.covered(this.node(nd.level + 1, nd.ix * 2 + i, nd.iz * 2 + j), depth + 1);
      if (!c) return null;
      out.push(...c);
    }
    return out;
  }

  update(cam, budgetMs = 2) {
    this.frame++;
    const moved = cam.distanceToSquared(this.lastCam) > 1;
    if (moved || this.queue.length) {
      if (moved) this.lastCam.copy(cam);
      const want = this.select(cam);
      const show = new Set(), cover = new Set();
      const missing = [];
      for (const nd of want) {
        if (this.tiles.has(nd.key)) { show.add(nd.key); continue; }
        missing.push(nd);
        const below = this.covered(nd);
        if (below) { for (const k of below) show.add(k); continue; }
        // Nearest built ancestor covers the gap.
        let lv = nd.level, ix = nd.ix, iz = nd.iz;
        while (lv > 0) {
          lv--; ix >>= 1; iz >>= 1;
          const key = `${lv}:${ix}:${iz}`;
          if (this.tiles.has(key)) { cover.add(key); break; }
        }
      }
      // A covering ancestor replaces everything under it this frame.
      if (cover.size) {
        for (const key of [...show]) {
          let [lv, ix, iz] = key.split(':').map(Number);
          while (lv > 0) {
            lv--; ix >>= 1; iz >>= 1;
            if (cover.has(`${lv}:${ix}:${iz}`)) { show.delete(key); break; }
          }
        }
        for (const k of cover) show.add(k);
      }
      for (const key of this.shown) if (!show.has(key)) { const t = this.tiles.get(key); if (t) t.mesh.visible = false; }
      for (const key of show) { const t = this.tiles.get(key); t.mesh.visible = true; t.used = this.frame; }
      this.shown = show;
      missing.sort((a, b) => a.d - b.d);
      this.queue = missing;
    }

    // Fog culling: hide tiles whose nearest, highest point is lost in fog.
    // (That point is the easiest to see, so this never hides a visible tile.)
    if (this.visibleAt) {
      let fogged = 0;
      for (const key of this.shown) {
        const t = this.tiles.get(key);
        const x = Math.min(Math.max(cam.x, t.minX), t.maxX), z = Math.min(Math.max(cam.z, t.minZ), t.maxZ);
        const vis = (Math.abs(x - cam.x) + Math.abs(z - cam.z) < 100) || this.visibleAt(x, t.maxY, z);
        t.mesh.visible = vis;
        if (!vis) fogged++;
      }
      this.stats.fogged = fogged;
    }

    // Build within the frame budget (always at least one tile).
    const t0 = performance.now();
    while (this.queue.length) {
      this.buildNode(this.queue.shift());
      if (performance.now() - t0 > budgetMs) break;
    }
    if (this.queue.length === 0 && this.frame % 60 === 0) this.evict();
    this.stats.tiles = this.tiles.size;
    this.stats.shown = this.shown.size;
    this.stats.queued = this.queue.length;
  }

  // Build everything the camera wants right now (loading screens, teleports).
  settle(cam) {
    for (let i = 0; i < 50; i++) {
      this.update(cam, 1e9);
      if (!this.queue.length) { this.lastCam.set(Infinity, 0, 0); this.update(cam, 0); return; }
    }
  }

  evict() {
    const max = Math.max(140, Math.round(this.shown.size * 1.6));
    if (this.tiles.size <= max) return;
    const old = [...this.tiles.entries()]
      .filter(([key, t]) => !this.shown.has(key) && t.level > FALLBACK_LEVEL)
      .sort((a, b) => a[1].used - b[1].used);
    for (const [key, t] of old.slice(0, this.tiles.size - max)) {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
      this.tiles.delete(key);
    }
  }
}
