import * as THREE from 'three';
import { GeometryBuilder, SURF } from '../../render/GeometryBuilder.js';
import { RNG } from '../../core/rng.js';

const _q = new THREE.Quaternion();
const _axis = new THREE.Vector3();

function bend(dir, rng, amount) {
  _axis.set(rng.float(-1, 1), rng.float(-0.3, 0.3), rng.float(-1, 1)).normalize();
  _q.setFromAxisAngle(_axis, amount);
  return dir.applyQuaternion(_q).normalize();
}

// Recursive bare branch: each limb is a short bent tube that spawns children.
function limb(b, rng, start, dir, len, radius, depth, maxDepth, lod = false) {
  const segs = lod ? 2 : depth < 2 ? 3 : 2;
  const pts = [start.clone()];
  const p = start.clone(), d = dir.clone();
  for (let i = 1; i <= segs; i++) {
    bend(d, rng, rng.float(0.05, 0.3));
    d.y += depth === 0 ? 0.05 : 0.02;
    d.normalize();
    p.addScaledVector(d, len / segs);
    pts.push(p.clone());
  }
  const radii = pts.map((_, i) => radius * (1 - (i / segs) * 0.45));
  b.tube(pts, radii, lod ? (depth === 0 ? 4 : 3) : depth === 0 ? 7 : depth === 1 ? 5 : 3, { capEnd: depth === maxDepth });
  if (depth >= maxDepth) return;
  const kids = depth === 0 ? rng.int(3, 5) : rng.int(2, 3);
  for (let k = 0; k < kids; k++) {
    const t = rng.float(depth === 0 ? 0.45 : 0.3, 1);
    const idx = Math.min(pts.length - 1, Math.round(t * segs));
    const cd = d.clone();
    bend(cd, rng, rng.float(0.45, 0.95));
    cd.y = Math.abs(cd.y) * 0.8 + 0.25;
    cd.normalize();
    limb(b, rng, pts[idx], cd, len * rng.float(0.55, 0.72), radius * (lod ? 0.75 : 0.55), depth + 1, maxDepth, lod);
  }
}

// `lod: true` builds the far version: two levels of thicker limbs, few sides.
export function makeBareTree(seed, { height = 9, depth = 4, lod = false } = {}) {
  const rng = new RNG(seed);
  const b = new GeometryBuilder();
  b.setAO(0, 2.2, 0.55);
  b.paint('#211c18', SURF.bark, 0);
  // Root flare.
  if (!lod) b.cylinder(0, -0.4, 0, 0.55, 0.32, 0.9, 7);
  limb(b, rng, new THREE.Vector3(0, lod ? -0.3 : 0.4, 0), new THREE.Vector3(rng.float(-0.1, 0.1), 1, rng.float(-0.1, 0.1)).normalize(),
    height * 0.42, 0.3, 0, lod ? Math.min(depth, 2) : depth, lod);
  return b.build();
}

// Layered pine: jagged drooping tiers around a straight trunk.
// `lod: true` builds the far version: a third of the tiers, 5-sided, no undersides.
export function makePine(seed, { height = 13, tiers = 8, snow = false, lod = false } = {}) {
  const rng = new RNG(seed);
  const b = new GeometryBuilder();
  b.setAO(0, 3, 0.5);
  b.paint('#221b16', SURF.bark, 0);
  b.cylinder(0, -0.3, 0, 0.28, 0.08, height * (lod ? 0.3 : 0.92), lod ? 3 : 6, { top: false });
  if (lod) tiers = Math.max(3, Math.round(tiers / 2.5));
  const base = height * 0.18;
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers;
    const y = base + f * (height - base) * 0.92;
    const r = (1 - f) * height * 0.24 + 0.35;
    const th = (height - base) / tiers * 1.7;
    const N = lod ? 5 : 9;
    const ring = [];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2 + rng.float(-0.2, 0.2);
      const rr = r * rng.float(0.75, 1.15);
      ring.push([Math.cos(a) * rr, y - rng.float(0.1, 0.45), Math.sin(a) * rr]);
    }
    const apex = [rng.float(-0.05, 0.05), y + th, rng.float(-0.05, 0.05)];
    const shade = 0.75 + f * 0.35;
    b.paint(new THREE.Color('#1a2620').multiplyScalar(shade), SURF.foliage, 0);
    for (let k = 0; k < N; k++) {
      const A = ring[k], B = ring[(k + 1) % N];
      if (snow && lod) {
        b.paint(new THREE.Color('#1a2620').lerp(new THREE.Color('#c3c9d6'), 0.45).multiplyScalar(shade), SURF.snow, 0);
        b.tri(apex, B, A);
      } else if (snow && rng.chance(0.85)) {
        const mid = (p) => [apex[0] + (p[0] - apex[0]) * 0.55, apex[1] + (p[1] - apex[1]) * 0.55, apex[2] + (p[2] - apex[2]) * 0.55];
        b.paint('#c3c9d6', SURF.snow, 0);
        b.tri(apex, mid(B), mid(A));
        b.paint(new THREE.Color('#1a2620').multiplyScalar(shade), SURF.foliage, 0);
        b.quad(mid(A), mid(B), B, A);
      } else {
        b.tri(apex, B, A);
      }
    }
    if (lod) continue;
    b.paint('#0d120f', SURF.foliage, 0);
    const c = [0, y + 0.15, 0];
    for (let k = 0; k < N; k++) b.tri(c, ring[k], ring[(k + 1) % N]);
  }
  return b.build();
}

// Dead snag: tall bare trunk with short broken stubs.
export function makeSnag(seed, { height = 11, lod = false } = {}) {
  const rng = new RNG(seed);
  const b = new GeometryBuilder();
  b.setAO(0, 2.5, 0.5);
  b.paint('#25201c', SURF.bark, 0);
  b.cylinder(0, -0.3, 0, 0.26, 0.06, height, lod ? 3 : 6, { top: false });
  const stubs = lod ? 3 : rng.int(8, 14);
  for (let i = 0; i < stubs; i++) {
    const y = rng.float(height * 0.25, height * 0.9);
    const a = rng.float(0, Math.PI * 2);
    const len = rng.float(0.6, 2.2) * (1 - y / height + 0.3);
    const start = new THREE.Vector3(0, y, 0);
    const dir = new THREE.Vector3(Math.cos(a), rng.float(-0.4, 0.3), Math.sin(a)).normalize();
    b.tube([start, start.clone().addScaledVector(dir, len)], [lod ? 0.1 : 0.06, 0.015], 3);
  }
  return b.build();
}

// Low shrub clump.
export function makeShrub(seed, { lod = false } = {}) {
  const rng = new RNG(seed);
  const b = new GeometryBuilder();
  b.paint('#1b231b', SURF.foliage, 0);
  const sides = lod ? 4 : 7;
  for (let i = 0; i < (lod ? 2 : 4); i++) {
    const x = rng.float(-0.5, 0.5), z = rng.float(-0.5, 0.5), r = rng.float(0.45, 0.8) * (lod ? 1.25 : 1);
    b.cylinder(x, -0.1, z, r, r * 0.6, r * 0.9, sides, { bottom: false });
    b.cone(x, r * 0.8 - 0.1, z, r * 0.6, r * 0.5, sides);
  }
  return b.build();
}
