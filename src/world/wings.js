// A house's outline as wings: rectangles that together cover it (main block, attached
// garage, side wings), each of which gets its own roof. Plain JS with no three.js, so
// tools/map/import.mjs uses the same code to fit roofs to the lidar.
//
// pts: the outline in world metres. rot: the house's turn (local +z is its front,
// local x along the street; x = cx + lx cos(rot) + lz sin(rot), z = cz - lx sin(rot) +
// lz cos(rot), the same as THREE's makeRotationY). Returns wings in that local frame,
// largest first: { x0, x1, z0, z1, w, d, cx, cz, area }, or null when the outline isn't
// close enough to right angles in that frame (then the caller uses its rectangle).

const SNAP = 0.45;       // edges this close in x (or z) are one line
const MIN_WING = 7;      // m²: smaller bump-outs (bay windows, chimneys) are left out
const MAX_WINGS = 4;

export function toLocal(pts, cx, cz, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return pts.map(([x, z]) => { const dx = x - cx, dz = z - cz; return [dx * c - dz * s, dx * s + dz * c]; });
}

export function toWorld(lx, lz, cx, cz, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

function cluster(vals) {
  vals.sort((a, b) => a - b);
  const out = [];
  let sum = vals[0], n = 1;
  for (let i = 1; i < vals.length; i++) {
    if (vals[i] - vals[i - 1] < SNAP) { sum += vals[i]; n++; } else { out.push(sum / n); sum = vals[i]; n = 1; }
  }
  out.push(sum / n);
  return out;
}

function inside(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, az] = p[i], [bx, bz] = p[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c;
  }
  return c;
}

export function wingsOf(local) {
  const n = local.length;
  if (n < 4) return null;
  // every edge must run (nearly) along x or z in the house's frame
  for (let i = 0; i < n; i++) {
    const [ax, az] = local[i], [bx, bz] = local[(i + 1) % n];
    const dx = Math.abs(bx - ax), dz = Math.abs(bz - az), L = Math.hypot(dx, dz);
    if (L > 0.8 && Math.min(dx, dz) / L > 0.26) return null;       // more than 15° off
  }
  const xs = cluster(local.map((p) => p[0])), zs = cluster(local.map((p) => p[1]));
  if (xs.length < 2 || zs.length < 2 || xs.length > 14 || zs.length > 14) return null;
  const NX = xs.length - 1, NZ = zs.length - 1;
  const fill = new Uint8Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    fill[j * NX + i] = inside((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2, local) ? 1 : 0;
  }
  // greedy: the biggest rectangle of filled cells, again and again
  const wings = [];
  while (wings.length < MAX_WINGS) {
    let best = null;
    for (let j0 = 0; j0 < NZ; j0++) for (let i0 = 0; i0 < NX; i0++) {
      if (fill[j0 * NX + i0] !== 1) continue;
      for (let j1 = j0; j1 < NZ && fill[j1 * NX + i0] === 1; j1++) {
        for (let i1 = i0; i1 < NX; i1++) {
          let ok = true;
          for (let j = j0; j <= j1 && ok; j++) if (fill[j * NX + i1] !== 1) ok = false;
          if (!ok) break;
          const area = (xs[i1 + 1] - xs[i0]) * (zs[j1 + 1] - zs[j0]);
          if (!best || area > best.area) best = { i0, i1, j0, j1, area };
        }
      }
    }
    if (!best || best.area < MIN_WING) break;
    for (let j = best.j0; j <= best.j1; j++) for (let i = best.i0; i <= best.i1; i++) fill[j * NX + i] = 2;
    const x0 = xs[best.i0], x1 = xs[best.i1 + 1], z0 = zs[best.j0], z1 = zs[best.j1 + 1];
    wings.push({ x0, x1, z0, z1, w: x1 - x0, d: z1 - z0, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, area: best.area });
  }
  return wings.length ? wings : null;
}
