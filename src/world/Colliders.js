// Static collision in the XZ plane with a vertical range per shape.
// Boxes (houses, cars, fences) and circles (poles, trunks, cans) live in a
// spatial hash so the player and creatures query only nearby shapes.
const CELL = 16;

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
          const nx = Math.max(s.minX, Math.min(pos.x, s.maxX));
          const nz = Math.max(s.minZ, Math.min(pos.z, s.maxZ));
          const dx = pos.x - nx, dz = pos.z - nz;
          const d2 = dx * dx + dz * dz;
          if (d2 < radius * radius) {
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2), push = (radius - d) / d;
              pos.x += dx * push;
              pos.z += dz * push;
            } else {
              // Center inside the box: exit through the nearest side.
              const l = pos.x - s.minX, r = s.maxX - pos.x, b = pos.z - s.minZ, t = s.maxZ - pos.z;
              const m = Math.min(l, r, b, t);
              if (m === l) pos.x = s.minX - radius;
              else if (m === r) pos.x = s.maxX + radius;
              else if (m === b) pos.z = s.minZ - radius;
              else pos.z = s.maxZ + radius;
            }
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
      let t0 = 0, t1 = 1;
      for (const [p, d, lo, hi] of [[ax, dx, s.minX, s.maxX], [az, dz, s.minZ, s.maxZ]]) {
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
        let t0 = 0, t1 = best;
        for (const [p, d, lo, hi] of [[ox, dx, s.minX, s.maxX], [oy, dy, s.minY, s.maxY], [oz, dz, s.minZ, s.maxZ]]) {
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
