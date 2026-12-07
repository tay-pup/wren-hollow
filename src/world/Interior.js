import * as THREE from 'three';

// A house you can walk into, made from a downloaded model's own geometry
// (world/Models.js, models with `enter: true`).
//
// The model's triangles are scanned once, at load, into a 10 cm grid in the house's
// frame:
//   floors   every upward-facing surface (floors, stair treads, the porch, the
//            upstairs floor): up to 4 heights per cell, so the player can stand on
//            whichever is just under their feet (stairs work by stepping up 0.45 m)
//   walls    every steep surface (walls, doors, furniture sides, glass), as 10 cm
//            height bands per cell; a cell blocks the player only where its bands
//            are between knee and head height above their feet, so a stair riser
//            doesn't block the player on the step below, but the stair's side
//            does block someone standing on the floor beside it.
// This replaces the single box collider the other models get. Inside the house the
// floor wins over the terrain (the ground under a house is never flat).
//
// No per-frame allocations: groundAt and resolve reuse module scratch values.

const CELL = 0.1;
const LAYERS = 4;          // floor heights kept per cell
const BAND = 0.1;          // wall height band
const WORDS = 3;           // 3 x 32 bands = 9.6 m of wall height
const KNEE = 0.38, HEAD = 1.7;
const _p = new THREE.Vector3();

export class Interior {
  // meshes: baked model meshes (model frame, ground at y = 0); s: its scale;
  // x, y, z, rot: where it stands (the same frame placeModel uses)
  constructor(meshes, s, { x, y, z, rot }, name = 'house') {
    this.name = name;
    this.x = x; this.y = y; this.z = z;
    this.c = Math.cos(rot); this.s = Math.sin(rot);
    const box = new THREE.Box3();
    for (const m of meshes) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
    this.x0 = box.min.x * s - 0.3; this.z0 = box.min.z * s - 0.3;
    this.nx = Math.ceil((box.max.x - box.min.x) * s / CELL) + 6;
    this.nz = Math.ceil((box.max.z - box.min.z) * s / CELL) + 6;
    const n = this.nx * this.nz;
    this.floor = new Float32Array(n * LAYERS).fill(NaN);
    this.wall = new Uint32Array(n * WORDS);
    // world bounds for a quick reject
    const r = Math.hypot(this.nx, this.nz) * CELL * 0.5 + 1;
    const cx = this.x0 + this.nx * CELL / 2, cz = this.z0 + this.nz * CELL / 2;
    this.wx = x + cx * this.c + cz * this.s; this.wz = z - cx * this.s + cz * this.c; this.wr = r;
    for (const m of meshes) this.scan(m.geometry, s);
    this.fillHoles();
  }

  // world -> house frame (the inverse of translate(x, y, z) * rotateY(rot))
  local(wx, wz, out) {
    const dx = wx - this.x, dz = wz - this.z;
    out.x = dx * this.c - dz * this.s;
    out.z = dx * this.s + dz * this.c;
    return out;
  }

  cellOf(lx, lz) {
    const i = Math.floor((lx - this.x0) / CELL), j = Math.floor((lz - this.z0) / CELL);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1;
    return j * this.nx + i;
  }

  addFloor(k, h) {
    const f = this.floor, o = k * LAYERS;
    for (let l = 0; l < LAYERS; l++) {
      const v = f[o + l];
      if (Number.isNaN(v)) { f[o + l] = h; return; }
      if (Math.abs(v - h) < 0.06) { if (h > v) f[o + l] = h; return; }
    }
    // full: replace the lowest (keeps the floors over whatever is under them)
    let lo = 0;
    for (let l = 1; l < LAYERS; l++) if (f[o + l] < f[o + lo]) lo = l;
    if (h > f[o + lo]) f[o + lo] = h;
  }

  addWall(k, h) {
    const b = Math.floor(h / BAND);
    if (b < 0 || b >= WORDS * 32) return;
    this.wall[k * WORDS + (b >> 5)] |= 1 << (b & 31);
  }

  scan(geo, s) {
    const p = geo.attributes.position, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), N = new THREE.Vector3();
    for (let t = 0; t < p.count; t += 3) {
      A.fromBufferAttribute(p, t).multiplyScalar(s);
      B.fromBufferAttribute(p, t + 1).multiplyScalar(s);
      C.fromBufferAttribute(p, t + 2).multiplyScalar(s);
      e1.subVectors(B, A); e2.subVectors(C, A); N.crossVectors(e1, e2);
      const len = N.length();
      if (len < 1e-8) continue;
      const ny = Math.abs(N.y) / len;
      if (ny > 0.7 && N.y > 0) this.scanFloor(A, B, C);
      else if (ny < 0.6) this.scanWall(A, B, C);
    }
  }

  // every cell whose middle is under the triangle gets its height there
  scanFloor(A, B, C) {
    const i0 = Math.max(0, Math.floor((Math.min(A.x, B.x, C.x) - this.x0) / CELL));
    const i1 = Math.min(this.nx - 1, Math.floor((Math.max(A.x, B.x, C.x) - this.x0) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(A.z, B.z, C.z) - this.z0) / CELL));
    const j1 = Math.min(this.nz - 1, Math.floor((Math.max(A.z, B.z, C.z) - this.z0) / CELL));
    const d = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z);
    if (Math.abs(d) < 1e-10) return;
    for (let j = j0; j <= j1; j++) {
      const pz = this.z0 + (j + 0.5) * CELL;
      for (let i = i0; i <= i1; i++) {
        const px = this.x0 + (i + 0.5) * CELL;
        const u = ((B.z - C.z) * (px - C.x) + (C.x - B.x) * (pz - C.z)) / d;
        const v = ((C.z - A.z) * (px - C.x) + (A.x - C.x) * (pz - C.z)) / d;
        const w = 1 - u - v;
        if (u < -0.02 || v < -0.02 || w < -0.02) continue;
        this.addFloor(j * this.nx + i, u * A.y + v * B.y + w * C.y);
      }
    }
  }

  // points over the triangle every ~5 cm, each marking its cell's height band
  scanWall(A, B, C) {
    const L = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A));
    const n = Math.max(1, Math.ceil(L / 0.05));
    for (let a = 0; a <= n; a++) {
      for (let b = 0; a + b <= n; b++) {
        const u = a / n, v = b / n, w = 1 - u - v;
        const px = u * A.x + v * B.x + w * C.x, py = u * A.y + v * B.y + w * C.y, pz = u * A.z + v * B.z + w * C.z;
        const k = this.cellOf(px, pz);
        if (k >= 0) this.addWall(k, py);
      }
    }
  }

  // a cell with no floor but floor all round it (a small triangle missed it) takes
  // its neighbours' heights, so there are no holes to fall through
  fillHoles() {
    const { nx, nz, floor } = this;
    for (let pass = 0; pass < 2; pass++) {
      const add = [];
      for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i;
        if (!Number.isNaN(floor[k * LAYERS])) continue;
        let full = 0;
        for (const q of [k - 1, k + 1, k - nx, k + nx]) if (!Number.isNaN(floor[q * LAYERS])) full++;
        if (full >= 3) add.push(k);
      }
      for (const k of add) {
        for (const q of [k - 1, k + 1, k - nx, k + nx]) {
          for (let l = 0; l < LAYERS; l++) { const h = floor[q * LAYERS + l]; if (!Number.isNaN(h)) this.addFloor(k, h); }
        }
      }
    }
  }

  near(wx, wz) { return Math.abs(wx - this.wx) < this.wr && Math.abs(wz - this.wz) < this.wr; }

  // The floor under the feet (the highest one no more than a step up), or NaN when
  // this isn't over the house.
  groundAt(wx, wz, feetY) {
    this.local(wx, wz, _p);
    const k = this.cellOf(_p.x, _p.z);
    if (k < 0) return NaN;
    const top = feetY - this.y + 0.45;
    let best = NaN;
    for (let l = 0; l < LAYERS; l++) {
      const h = this.floor[k * LAYERS + l];
      if (h <= top && !(h <= best)) best = h;
    }
    return Number.isNaN(best) ? NaN : best + this.y;
  }

  blocked(k, lo, hi) {
    const b0 = Math.max(0, Math.floor(lo / BAND)), b1 = Math.min(WORDS * 32 - 1, Math.floor(hi / BAND));
    const o = k * WORDS;
    for (let b = b0; b <= b1; b++) if (this.wall[o + (b >> 5)] & (1 << (b & 31))) return true;
    return false;
  }

  // Push a capsule (feet at pos.y) out of the wall cells around it.
  resolve(pos, radius, height = HEAD) {
    if (!this.near(pos.x, pos.z)) return false;
    this.local(pos.x, pos.z, _p);
    let lx = _p.x, lz = _p.z;
    const lo = pos.y - this.y + KNEE, hi = pos.y - this.y + Math.min(height, HEAD);
    const r = Math.ceil(radius / CELL) + 1;
    const ci = Math.floor((lx - this.x0) / CELL), cj = Math.floor((lz - this.z0) / CELL);
    let hit = false;
    for (let it = 0; it < 2; it++) {
      for (let j = cj - r; j <= cj + r; j++) {
        if (j < 0 || j >= this.nz) continue;
        for (let i = ci - r; i <= ci + r; i++) {
          if (i < 0 || i >= this.nx) continue;
          const k = j * this.nx + i;
          if (!this.blocked(k, lo, hi)) continue;
          const minX = this.x0 + i * CELL, minZ = this.z0 + j * CELL;
          const qx = Math.max(minX, Math.min(lx, minX + CELL)), qz = Math.max(minZ, Math.min(lz, minZ + CELL));
          const dx = lx - qx, dz = lz - qz, d2 = dx * dx + dz * dz;
          if (d2 >= radius * radius) continue;
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2), push = (radius - d) / d;
            lx += dx * push; lz += dz * push;
          } else {
            lx += lx < minX + CELL / 2 ? -radius : radius;
          }
          hit = true;
        }
      }
    }
    if (hit) {
      pos.x = this.x + lx * this.c + lz * this.s;
      pos.z = this.z - lx * this.s + lz * this.c;
    }
    return hit;
  }

  // Is this world point inside the house (over its floor, under its top floor's
  // ceiling)? Used by weather and lighting.
  inside(wx, wy, wz) {
    if (!this.near(wx, wz)) return false;
    this.local(wx, wz, _p);
    const k = this.cellOf(_p.x, _p.z);
    if (k < 0) return false;
    const h = this.floor[k * LAYERS];
    return !Number.isNaN(h) && this.blocked(k, wy - this.y + 0.3, 9.5);
  }
}
