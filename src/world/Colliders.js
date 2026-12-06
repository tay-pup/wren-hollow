// Static collision in the XZ plane with a vertical range per shape.
// Boxes (houses, cars, fences) and circles (poles, trunks, cans) live in a
// spatial hash so the player and creatures query only nearby shapes.
const CELL = 16;
// world <-> a turned box's frame (rotation about +y by the box's angle, three.js convention)
const toLocal = (r, x, z, out) => { const dx = x - r.cx, dz = z - r.cz; out[0] = dx * r.c - dz * r.s; out[1] = dx * r.s + dz * r.c; return out; };
const dirLocal = (r, x, z, out) => { out[0] = x * r.c - z * r.s; out[1] = x * r.s + z * r.c; return out; };
const _l = [0, 0], _d = [0, 0];

export class Colliders {
  constructor() {
    this.cells = new Map();
    this.shapes = [];
    this.stamp = 0;
  }

  key(ix, iz) { return ix * 73856093 ^ iz * 19349663; }

  insert(shape, minX, maxX, minZ, maxZ) {
    shape.id = this.shapes.length;
    shape.mark = 0;
    this.shapes.push(shape);
    for (let ix = Math.floor(minX / CELL); ix <= Math.floor(maxX / CELL); ix++) {
      for (let iz = Math.floor(minZ / CELL); iz <= Math.floor(maxZ / CELL); iz++) {
        const k = this.key(ix, iz);
        let list = this.cells.get(k);
        if (!list) this.cells.set(k, (list = []));
        list.push(shape);
      }
    }
    return shape;
  }

  addBox(cx, cz, sx, sz, minY = -10, maxY = 10, tag = null) {
    const s = { type: 'box', minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2, minY, maxY, tag };
    return this.insert(s, s.minX, s.maxX, s.minZ, s.maxZ);
  }

  // A box turned by `ang` radians about +y (real buildings sit at any angle).
  // Stored in its own frame: the hash gets its world bounds, and every query
  // turns the point or ray into that frame and reuses the box maths.
  addOBox(cx, cz, sx, sz, ang, minY = -10, maxY = 10, tag = null) {
    const c = Math.cos(ang), sn = Math.sin(ang);
    if (Math.abs(sn) < 1e-4 || Math.abs(c) < 1e-4) {
      const swap = Math.abs(c) < 1e-4;
      return this.addBox(cx, cz, swap ? sz : sx, swap ? sx : sz, minY, maxY, tag);
    }
    const hx = sx / 2, hz = sz / 2;
    const ex = Math.abs(c) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(c) * hz;
    const s = { type: 'box', minX: -hx, maxX: hx, minZ: -hz, maxZ: hz, minY, maxY, tag, rot: { cx, cz, c, s: sn } };
    return this.insert(s, cx - ex, cx + ex, cz - ez, cz + ez);
  }

  addCircle(x, z, r, minY = -10, maxY = 10, tag = null) {
    const s = { type: 'circle', x, z, r, minY, maxY, tag };
    return this.insert(s, x - r, x + r, z - r, z + r);
  }

  query(minX, maxX, minZ, maxZ, fn) {
    this.stamp++;
    for (let ix = Math.floor(minX / CELL); ix <= Math.floor(maxX / CELL); ix++) {
      for (let iz = Math.floor(minZ / CELL); iz <= Math.floor(maxZ / CELL); iz++) {
        const list = this.cells.get(this.key(ix, iz));
        if (!list) continue;
        for (const s of list) {
          if (s.mark === this.stamp) continue;
          s.mark = this.stamp;
          fn(s);
        }
      }
    }
  }

  // Push a vertical capsule (feet at pos.y, given height) out of every shape.
  resolve(pos, radius, height = 1.8) {
    let hit = false;
    for (let iter = 0; iter < 2; iter++) {
      this.query(pos.x - radius, pos.x + radius, pos.z - radius, pos.z + radius, (s) => {
        if (pos.y + height < s.minY || pos.y > s.maxY) return;
        if (s.type === 'circle') {
          const dx = pos.x - s.x, dz = pos.z - s.z;
          const d2 = dx * dx + dz * dz, rr = s.r + radius;
          if (d2 < rr * rr && d2 > 1e-8) {
            const d = Math.sqrt(d2), push = (rr - d) / d;
            pos.x += dx * push;
            pos.z += dz * push;
            hit = true;
          }
        } else {
          let px = pos.x, pz = pos.z;
          if (s.rot) { toLocal(s.rot, px, pz, _l); px = _l[0]; pz = _l[1]; }
          const nx = Math.max(s.minX, Math.min(px, s.maxX));
          const nz = Math.max(s.minZ, Math.min(pz, s.maxZ));
          const dx = px - nx, dz = pz - nz;
          const d2 = dx * dx + dz * dz;
          if (d2 < radius * radius) {
            let qx = px, qz = pz;
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2), push = (radius - d) / d;
              qx += dx * push;
              qz += dz * push;
            } else {
              // Center inside the box: exit through the nearest side.
              const l = px - s.minX, r = s.maxX - px, b = pz - s.minZ, t = s.maxZ - pz;
              const m = Math.min(l, r, b, t);
              if (m === l) qx = s.minX - radius;
              else if (m === r) qx = s.maxX + radius;
              else if (m === b) qz = s.minZ - radius;
              else qz = s.maxZ + radius;
            }
            if (s.rot) {
              // back to the world: inverse rotation
              const r = s.rot;
              pos.x = r.cx + qx * r.c + qz * r.s;
              pos.z = r.cz - qx * r.s + qz * r.c;
            } else { pos.x = qx; pos.z = qz; }
            hit = true;
          }
        }
      });
    }
    return hit;
  }

  // True if the straight XZ segment a->b passes through any box taller than `y`.
  blocked(ax, az, bx, bz, y = 1.5) {
    let blocked = false;
    const minX = Math.min(ax, bx), maxX = Math.max(ax, bx), minZ = Math.min(az, bz), maxZ = Math.max(az, bz);
    const dx = bx - ax, dz = bz - az;
    this.query(minX, maxX, minZ, maxZ, (s) => {
      if (blocked || s.type !== 'box' || y < s.minY || y > s.maxY) return;
      let px = ax, pz = az, qx = dx, qz = dz;
      if (s.rot) { toLocal(s.rot, ax, az, _l); px = _l[0]; pz = _l[1]; dirLocal(s.rot, dx, dz, _d); qx = _d[0]; qz = _d[1]; }
      let t0 = 0, t1 = 1;
      for (const [p, d, lo, hi] of [[px, qx, s.minX, s.maxX], [pz, qz, s.minZ, s.maxZ]]) {
        if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return; continue; }
        let ta = (lo - p) / d, tb = (hi - p) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
        if (t0 > t1) return;
      }
      blocked = true;
    });
    return blocked;
  }

  // Nearest hit of a 3D ray (origin o, unit direction d) against boxes
  // (slabs with their Y range) and circles (vertical cylinders). Returns the
  // distance, or Infinity. Used by the flashlight for where its beam lands.
  raycast(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT;
    const ex = ox + dx * maxT, ez = oz + dz * maxT;
    this.query(Math.min(ox, ex), Math.max(ox, ex), Math.min(oz, ez), Math.max(oz, ez), (s) => {
      if (s.type === 'box') {
        let px = ox, pz = oz, qx = dx, qz = dz;
        if (s.rot) { toLocal(s.rot, ox, oz, _l); px = _l[0]; pz = _l[1]; dirLocal(s.rot, dx, dz, _d); qx = _d[0]; qz = _d[1]; }
        let t0 = 0, t1 = best;
        for (const [p, d, lo, hi] of [[px, qx, s.minX, s.maxX], [oy, dy, s.minY, s.maxY], [pz, qz, s.minZ, s.maxZ]]) {
          if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return; continue; }
          let ta = (lo - p) / d, tb = (hi - p) / d;
          if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
          if (ta > t0) t0 = ta;
          if (tb < t1) t1 = tb;
          if (t0 > t1) return;
        }
        if (t0 > 0 && t0 < best) best = t0;
      } else {
        const fx = ox - s.x, fz = oz - s.z;
        const a = dx * dx + dz * dz;
        if (a < 1e-9) return;
        const b = fx * dx + fz * dz, c = fx * fx + fz * fz - s.r * s.r;
        const disc = b * b - a * c;
        if (disc < 0) return;
        const t = (-b - Math.sqrt(disc)) / a;
        if (t <= 0 || t >= best) return;
        const y = oy + dy * t;
        if (y >= s.minY && y <= s.maxY) best = t;
      }
    });
    return best < maxT ? best : Infinity;
  }
}
