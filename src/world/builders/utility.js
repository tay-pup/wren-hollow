import * as THREE from 'three';
import { SURF } from '../../render/GeometryBuilder.js';
import { LAMP_COLOR } from '../../render/LightManager.js';

// Cast-iron street lamp with a curved arm and hexagonal shade.
// (dx, dz) is the unit direction the arm reaches out over the street.
export function buildStreetLamp(b, { x, y, z, dx, dz }, ctx) {
  const reach = 1.7, top = 6.5;
  b.setAO(y, 1.2, 0.5);
  b.paint('#1d1d20', SURF.metal, 0);
  b.cylinder(x, y - 0.3, z, 0.3, 0.24, 0.8, 8);
  b.cylinder(x, y + 0.5, z, 0.2, 0.13, 0.25, 8);
  b.cylinder(x, y + 0.75, z, 0.11, 0.08, top - 0.75, 7);
  b.clearAO();
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const a = t * Math.PI * 0.5;
    pts.push(new THREE.Vector3(x + dx * Math.sin(a) * reach * 0.55 + dx * t * reach * 0.45, y + top - 0.25 + Math.sin(a * 0.9) * 0.45 - t * t * 0.25, z + dz * Math.sin(a) * reach * 0.55 + dz * t * reach * 0.45));
  }
  b.tube(pts, pts.map((_, i) => 0.06 - i * 0.003), 5);
  const hx = x + dx * reach, hz = z + dz * reach, hy = y + top - 0.25;
  b.cylinder(hx, hy - 0.25, hz, 0.03, 0.03, 0.3, 4);
  b.cylinder(hx, hy - 0.62, hz, 0.5, 0.14, 0.4, 6, { top: true, bottom: false });
  b.paint('#2a2a2e', SURF.metal, 0);
  b.cylinder(hx, hy - 0.68, hz, 0.5, 0.5, 0.06, 6, { top: false, bottom: false });
  ctx.colliders.addCircle(x, z, 0.3, y - 1, y + top, 'lamp');
  return ctx.lights.addLamp({
    position: new THREE.Vector3(hx, hy - 0.72, hz),
    color: LAMP_COLOR.mercury, intensity: 26, range: 17, outer: 1.0, inner: 0.35,
    cone: true, halo: 1, kind: 'street', group: ctx.group,
  });
}

// Wooden utility pole with crossarm and insulators. Returns wire anchor points.
export function buildPowerPole(b, { x, y, z, dx, dz, transformer = false }, ctx) {
  const h = 9.2;
  b.setAO(y, 1.4, 0.55);
  b.paint('#2e2620', SURF.bark, 0);
  b.cylinder(x, y - 0.5, z, 0.16, 0.12, h + 0.5, 7);
  b.clearAO();
  // Crossarm perpendicular to the line direction.
  const px = -dz, pz = dx;
  b.push();
  b.translate(x, y + h - 0.6, z);
  b.rotateY(Math.atan2(px, pz));
  b.paint('#3a3028', SURF.planks, 0);
  b.box(0, 0, 0, 0.12, 0.12, 2.4);
  b.paint('#6d7a6a', SURF.plain, 0);
  for (const s of [-1.05, -0.35, 1.05]) b.cylinder(0, 0.06, s, 0.05, 0.035, 0.18, 5);
  b.pop();
  if (transformer) {
    b.paint('#4a4d50', SURF.metal, 0);
    b.cylinder(x + dx * 0.35, y + h - 2.6, z + dz * 0.35, 0.32, 0.32, 1.1, 8);
  }
  ctx.colliders.addCircle(x, z, 0.2, y - 1, y + h, 'pole');
  const anchors = [-1.05, -0.35, 1.05].map((s) => new THREE.Vector3(x + px * s, y + h - 0.6 + 0.24, z + pz * s));
  anchors.push(new THREE.Vector3(x, y + h - 2.2, z)); // phone/cable line lower down
  return anchors;
}

// Catenary wires between consecutive poles, as one LineSegments buffer.
export function buildWires(poleAnchors, material) {
  const verts = [], sway = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let p = 0; p < poleAnchors.length - 1; p++) {
    const A = poleAnchors[p], B = poleAnchors[p + 1];
    for (let w = 0; w < Math.min(A.length, B.length); w++) {
      const span = A[w].distanceTo(B[w]);
      const sag = span * 0.028 + (w === 3 ? 0.3 : 0);
      const N = 12;
      // Unit vector across the span (horizontal), for the wind swing.
      const ax = -(B[w].z - A[w].z) / span, az = (B[w].x - A[w].x) / span;
      const amp = span * 0.006 + (w === 3 ? 0.1 : 0);
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N;
        a.lerpVectors(A[w], B[w], t0); a.y -= sag * 4 * t0 * (1 - t0);
        b.lerpVectors(A[w], B[w], t1); b.y -= sag * 4 * t1 * (1 - t1);
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z);
        sway.push(amp * 4 * t0 * (1 - t0), ax, w * 0.7 + p * 1.3, az, amp * 4 * t1 * (1 - t1), ax, w * 0.7 + p * 1.3, az);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sway, 4));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 2; // room for the swing
  const lines = new THREE.LineSegments(g, material);
  lines.matrixAutoUpdate = false;
  return lines;
}

// Green pad-mount transformer box (a quest object in the prologue).
export function buildTransformer(b, { x, y, z, rot = 0 }, ctx) {
  b.push();
  b.translate(x, y, z);
  b.rotateY(rot);
  b.setAO(y, 0.8, 0.5);
  b.paint('#4d4a40', SURF.concrete, 0);
  b.block(0, -0.4, 0, 2.0, 0.55, 1.8);
  b.paint('#2f4a35', SURF.metal, 0);
  b.block(0, 0.15, 0, 1.6, 1.3, 1.4);
  b.paint('#253b2b', SURF.metal, 0);
  b.block(0, 1.45, 0, 1.7, 0.08, 1.5);
  b.paint('#c9b23a', SURF.plain, 0.1);
  b.box(0, 1.0, 0.71, 0.5, 0.25, 0.02);
  b.clearAO();
  b.pop();
  ctx.colliders.addBox(x, z, 1.8, 1.8, y - 1, y + 1.6, 'transformer');
}
