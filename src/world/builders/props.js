import * as THREE from 'three';
import { SURF } from '../../render/GeometryBuilder.js';

export function buildTrashCan(b, { x, y, z }, ctx, color = '#2a2c2e') {
  b.setAO(y, 0.9, 0.5);
  b.paint(color, SURF.metal, 0);
  b.cylinder(x, y, z, 0.3, 0.34, 0.95, 10, { top: false });
  b.paint('#1f2022', SURF.metal, 0);
  b.cylinder(x, y + 0.95, z, 0.37, 0.33, 0.08, 10);
  b.cylinder(x, y + 1.03, z, 0.06, 0.06, 0.06, 5);
  b.clearAO();
  ctx.colliders.addCircle(x, z, 0.36, y, y + 1.1, 'can');
}

export function buildMailbox(b, { x, y, z, rot = 0 }, ctx) {
  b.push();
  b.translate(x, y, z);
  b.rotateY(rot);
  b.paint('#3b3026', SURF.planks, 0);
  b.block(0, -0.2, 0, 0.1, 1.25, 0.1);
  b.paint(['#2b2f3a', '#4a1f1c', '#2f3a2f', '#3a3a3a'][Math.abs(Math.floor(x * 7 + z)) % 4], SURF.metal, 0);
  b.block(0, 1.0, 0.05, 0.24, 0.2, 0.5);
  b.cylinder(0, 1.2, 0.05, 0.12, 0.12, 0.0001, 6);
  b.push();
  b.translate(0, 1.2, -0.2);
  b.rotateX(Math.PI / 2);
  b.cylinder(0, 0, 0, 0.12, 0.12, 0.5, 8, { top: true, bottom: true, phase: 0 });
  b.pop();
  b.pop();
  ctx.colliders.addCircle(x, z, 0.15, y, y + 1.4, 'mailbox');
}

// Picket fence from (x0,z0) to (x1,z1); heights sampled from the terrain.
export function buildFence(b, { x0, z0, x1, z1 }, ctx, heightAt, color = '#9a9384') {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const dx = (x1 - x0) / len, dz = (z1 - z0) / len;
  const ang = Math.atan2(dx, dz);
  b.paint(color, SURF.planks, 0);
  const pickets = Math.floor(len / 0.17);
  for (let i = 0; i <= pickets; i++) {
    const t = i * 0.17;
    const x = x0 + dx * t, z = z0 + dz * t, y = heightAt(x, z);
    const post = i % 14 === 0;
    b.push();
    b.translate(x, y, z);
    b.rotateY(ang);
    if (post) b.block(0, -0.2, 0, 0.12, 1.35, 0.12);
    else {
      b.block(0, -0.1, 0, 0.025, 1.1, 0.09);
      b.tri([0.013, 1.0, -0.045], [0.013, 1.0, 0.045], [0.013, 1.08, 0]);
      b.tri([-0.013, 1.0, 0.045], [-0.013, 1.0, -0.045], [-0.013, 1.08, 0]);
    }
    b.pop();
  }
  for (const ry of [0.3, 0.8]) {
    const steps = Math.max(1, Math.ceil(len / 2.4));
    for (let s = 0; s < steps; s++) {
      const ta = (s / steps) * len, tb = ((s + 1) / steps) * len;
      const xa = x0 + dx * ta, za = z0 + dz * ta, xb = x0 + dx * tb, zb = z0 + dz * tb;
      const ya = heightAt(xa, za) + ry, yb = heightAt(xb, zb) + ry;
      b.tube([new THREE.Vector3(xa, ya, za), new THREE.Vector3(xb, yb, zb)], [0.03, 0.03], 4, { capEnd: false });
    }
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (Math.abs(dx) > Math.abs(dz)) ctx.colliders.addBox(cx, cz, len, 0.2, -50, 400, 'fence');
  else ctx.colliders.addBox(cx, cz, 0.2, len, -50, 400, 'fence');
}

// Boxy 90s sedan or wagon parked along a curb.
export function buildCar(b, { x, y, z, rot }, ctx, rng) {
  const colors = ['#3c4148', '#5a2a26', '#2c3b4c', '#6b6656', '#24302a', '#7a7a74'];
  const wagon = rng.chance(0.35);
  const L = wagon ? 4.9 : 4.6, W = 1.8;
  b.push();
  b.translate(x, y, z);
  b.rotateY(rot);
  b.setAO(y, 0.9, 0.5);
  b.paint(rng.pick(colors), SURF.metal, 0);
  b.block(0, 0.32, 0, W, 0.62, L);
  b.paint('#0d0f14', SURF.metal, 0);
  const cabLen = wagon ? 3.0 : 2.3, cabZ = wagon ? -0.5 : -0.15;
  b.block(0, 0.94, cabZ, W - 0.12, 0.62, cabLen);
  b.paint('#1a1a1c', SURF.metal, 0);
  b.block(0, 1.56, cabZ, W - 0.2, 0.05, cabLen - 0.3);
  b.paint('#d9d2b4', SURF.plain, 0.15);
  for (const s of [-1, 1]) b.box(s * 0.62, 0.62, L / 2 + 0.01, 0.34, 0.14, 0.02);
  b.paint('#5a0d0b', SURF.plain, 0.2);
  for (const s of [-1, 1]) b.box(s * 0.65, 0.66, -L / 2 - 0.01, 0.3, 0.14, 0.02);
  b.paint('#0c0c0d', SURF.plain, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.push();
    b.translate(sx * (W / 2 - 0.05), 0.33, sz * (L / 2 - 0.85));
    b.rotateZ(Math.PI / 2);
    b.cylinder(0, -0.12, 0, 0.33, 0.33, 0.24, 10, { top: true, bottom: true });
    b.pop();
  }
  b.clearAO();
  b.pop();
  const along = Math.abs(Math.sin(rot)) > 0.5;
  ctx.colliders.addBox(x, z, along ? L : W, along ? W : L, y, y + 1.7, 'car');
}
