import * as THREE from 'three';
import { SURF } from '../../render/GeometryBuilder.js';
import { LAMP_COLOR } from '../../render/LightManager.js';

// The things that make a school campus read as one: chain-link fences round the
// fields, backstops and dugouts, bleachers, goalposts and soccer goals, tennis nets,
// tall lot lights, school buses, plowed snow piles (world/regions/campus.js places
// them from the map).

const _p = new THREE.Vector3();

// Chain-link along a polyline: steel posts every ~3 m, a top rail, the mesh (surface
// id 13: the shader cuts the diamonds out), from the ground to h. A wall to walk into.
export function buildChainFence(b, pts, h, ctx, heightAt, { color = '#17191a', post = '#1b1d1e', closed = false, rail = true, collide = true } = {}) {
  const n = pts.length, segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.1) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L, nx = uz, nz = -ux;
    const k = Math.max(1, Math.ceil(L / 3));
    for (let s = 0; s < k; s++) {
      const t0 = (s / k) * L, t1 = ((s + 1) / k) * L;
      const x0 = ax + ux * t0, z0 = az + uz * t0, x1 = ax + ux * t1, z1 = az + uz * t1;
      const y0 = heightAt(x0, z0), y1 = heightAt(x1, z1);
      b.paint(color, SURF.chain, 0);
      b.quadOut([x0, y0, z0], [x1, y1, z1], [x1, y1 + h, z1], [x0, y0 + h, z0], [nx, 0, nz]);
      b.quadOut([x1, y1, z1], [x0, y0, z0], [x0, y0 + h, z0], [x1, y1 + h, z1], [-nx, 0, -nz]);
      b.paint(post, SURF.metal, 0);
      b.cylinder(x0, y0 - 0.2, z0, 0.045, 0.045, h + 0.25, 6);
      if (rail) b.tube([_p.set(x0, y0 + h, z0).clone(), _p.set(x1, y1 + h, z1).clone()], [0.03, 0.03], 5, { capEnd: false });
    }
    if (!closed && i === segs - 1) { b.paint(post, SURF.metal, 0); b.cylinder(bx, heightAt(bx, bz) - 0.2, bz, 0.05, 0.05, h + 0.25, 6); }
    if (collide) ctx.colliders.addOBox((ax + bx) / 2, (az + bz) / 2, L, 0.15, Math.atan2(-(bz - az), bx - ax), -50, 400, 'fence');
  }
}

// A conventional (type C) school bus: hood in front, yellow body, white roof, black
// rub rails and bumpers, a row of split windows, stop arm on the driver's side.
// rot: the way the nose points (atan2(dx, dz)).
export function buildSchoolBus(b, { x, y, z, rot }, ctx, rng) {
  const L = 11.6, W = 2.45, H = 3.05;
  const yellow = rng.pick(['#d99a12', '#dfa015', '#d49412']);
  b.push();
  b.translate(x, y, z);
  b.rotateY(rot);
  b.setAO(y, 1.2, 0.5);
  // body box (behind the hood)
  b.paint(yellow, SURF.metal, 0);
  b.block(0, 0.55, -0.9, W, H - 0.55 - 0.2, L - 1.8);
  // hood
  b.block(0, 0.55, L / 2 - 0.95, W - 0.35, 1.05, 1.9);
  b.paint('#121314', SURF.metal, 0);
  b.box(0, 1.15, L / 2 + 0.02, W - 0.5, 0.5, 0.06);                // grille
  b.box(0, 0.55, L / 2 + 0.12, W, 0.3, 0.25);                       // front bumper
  b.box(0, 0.55, -L / 2 + 0.05 - 0.9 + 0.9, W, 0.32, 0.2);          // rear bumper
  // white roof
  b.paint('#e9e9e4', SURF.metal, 0);
  b.block(0, H - 0.2, -0.9, W - 0.1, 0.18, L - 1.9);
  // black rub rails down both sides
  b.paint('#101112', SURF.metal, 0);
  for (const s of [-1, 1]) for (const ry of [0.85, 1.25, 1.65]) b.box(s * (W / 2 + 0.01), ry, -0.9, 0.03, 0.07, L - 1.8);
  // windows: a row of split panes each side, the windshield, the back door window
  b.paint('#0c0e15', SURF.glass, 0);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 10; k++) {
      const wz = L / 2 - 2.6 - k * 0.92;
      b.push(); b.translate(s * (W / 2 + 0.02), 2.1, wz); b.rotateY(s * Math.PI / 2);
      b.quad([-0.38, -0.33, 0], [0.38, -0.33, 0], [0.38, 0.33, 0], [-0.38, 0.33, 0]);
      b.pop();
    }
  }
  b.push(); b.translate(0, 2.05, L / 2 - 1.86); b.quad([-1.05, -0.45, 0], [1.05, -0.45, 0], [1.0, 0.45, -0.1], [-1.0, 0.45, -0.1]); b.pop();
  b.push(); b.translate(0, 1.7, -L / 2 - 0.02); b.rotateY(Math.PI); b.quad([-0.35, -0.5, 0], [0.35, -0.5, 0], [0.35, 0.5, 0], [-0.35, 0.5, 0]); b.pop();
  // warning lamps (off), the stop arm folded on the left
  b.paint('#5a1612', SURF.plain, 0);
  for (const s of [-1, 1]) { b.box(s * 0.85, H - 0.35, L / 2 - 1.8, 0.2, 0.2, 0.05); b.box(s * 0.85, H - 0.35, -L / 2 - 0.88 + 0.9, 0.2, 0.2, 0.05); }
  b.paint('#8e1a14', SURF.metal, 0);
  b.box(-W / 2 - 0.05, 1.75, L / 2 - 2.7, 0.03, 0.45, 0.45);
  // wheels
  b.paint('#0c0c0d', SURF.plain, 0);
  for (const sx of [-1, 1]) for (const wz of [L / 2 - 1.35, -L / 2 + 2.6]) {
    b.push(); b.translate(sx * (W / 2 - 0.15), 0.5, wz); b.rotateZ(Math.PI / 2);
    b.cylinder(0, -0.16, 0, 0.5, 0.5, 0.32, 12, { top: true, bottom: true });
    b.pop();
  }
  b.clearAO();
  b.pop();
  ctx.colliders.addOBox(x, z, W, L, rot, y, y + H, 'bus');
}

// Aluminium bleachers: rows stepping up away from the field. pts: the outline (a
// rectangle-ish polygon); faces the point (fx, fz).
export function buildBleachers(b, { cx, cz, w, d, rot }, y, ctx, rows = 10) {
  b.push(); b.translate(cx, y, cz); b.rotateY(rot);
  const step = d / rows, rise = 0.42;
  b.setAO(y, 1.0, 0.55);
  for (let r = 0; r < rows; r++) {
    const zz = d / 2 - (r + 0.5) * step, top = (r + 1) * rise;
    b.paint('#aeb2b4', SURF.metal, 0);
    b.box(0, top, zz + step * 0.15, w, 0.06, step * 0.55);          // seat plank
    b.paint('#8f9497', SURF.metal, 0);
    b.box(0, top - 0.25, zz - step * 0.25, w, 0.05, step * 0.4);    // foot plank
  }
  // the frame and the back rail
  b.paint('#6e7376', SURF.metal, 0);
  for (let k = 0; k <= Math.floor(w / 3); k++) {
    const xx = -w / 2 + (k * w) / Math.floor(w / 3 || 1);
    b.tube([new THREE.Vector3(xx, 0, d / 2), new THREE.Vector3(xx, rows * rise, -d / 2)], [0.05, 0.05], 4);
    b.cylinder(xx, 0, -d / 2, 0.05, 0.05, rows * rise + 1.1, 5);
  }
  b.box(0, rows * rise + 1.05, -d / 2, w, 0.06, 0.06);
  b.clearAO();
  b.pop();
  ctx.colliders.addOBox(cx, cz, w, d, rot, y - 1, y + rows * rise, 'bleachers');
}

// Yellow football goalpost: one post, the offset gooseneck, the crossbar, uprights
export function buildGoalpost(b, x, y, z, rot, ctx) {
  b.push(); b.translate(x, y, z); b.rotateY(rot);
  b.paint('#d4b21c', SURF.metal, 0);
  b.cylinder(0, 0, -1.6, 0.14, 0.14, 2.6, 8);
  b.tube([new THREE.Vector3(0, 2.6, -1.6), new THREE.Vector3(0, 3.05, -1.2), new THREE.Vector3(0, 3.05, 0)], [0.12, 0.12, 0.12], 6);
  b.tube([new THREE.Vector3(-2.82, 3.05, 0), new THREE.Vector3(2.82, 3.05, 0)], [0.09, 0.09], 6);
  for (const s of [-1, 1]) b.cylinder(s * 2.82, 3.05, 0, 0.06, 0.05, 6.1, 6);
  b.pop();
  ctx.colliders.addCircle(x - Math.sin(rot) * 1.6, z - Math.cos(rot) * 1.6, 0.2, y, y + 3, 'post');
}

// Soccer goal: white frame with a white net (the chain surface, finer pitch is fine)
export function buildSoccerGoal(b, x, y, z, rot, ctx) {
  b.push(); b.translate(x, y, z); b.rotateY(rot);
  b.paint('#e8e8e4', SURF.metal, 0);
  const W = 7.32, H = 2.44, D = 1.8;
  for (const s of [-1, 1]) b.cylinder(s * W / 2, 0, 0, 0.06, 0.06, H, 6);
  b.tube([new THREE.Vector3(-W / 2, H, 0), new THREE.Vector3(W / 2, H, 0)], [0.06, 0.06], 6);
  for (const s of [-1, 1]) b.tube([new THREE.Vector3(s * W / 2, H, 0), new THREE.Vector3(s * W / 2, 0.2, -D)], [0.03, 0.03], 4);
  b.paint('#d8d8d2', SURF.chain, 0);
  b.quad([-W / 2, H, 0], [W / 2, H, 0], [W / 2, 0, -D], [-W / 2, 0, -D]);
  b.quad([W / 2, H, 0], [-W / 2, H, 0], [-W / 2, 0, -D], [W / 2, 0, -D]);
  b.pop();
  ctx.colliders.addOBox(x, z, W, 0.3, rot, y, y + H, 'goal');
}

// Tennis net between two posts
export function buildTennisNet(b, ax, az, bx, bz, y, ctx) {
  b.paint('#2a2c2c', SURF.metal, 0);
  b.cylinder(ax, y, az, 0.04, 0.04, 1.07, 6);
  b.cylinder(bx, y, bz, 0.04, 0.04, 1.07, 6);
  b.paint('#121414', SURF.chain, 0);
  b.quad([ax, y + 0.05, az], [bx, y + 0.05, bz], [bx, y + 1.05, bz], [ax, y + 1.0, az]);
  b.quad([bx, y + 0.05, bz], [ax, y + 0.05, az], [ax, y + 1.0, az], [bx, y + 1.05, bz]);
  b.paint('#e8e8e4', SURF.plain, 0);
  b.tube([new THREE.Vector3(ax, y + 1.03, az), new THREE.Vector3(bx, y + 0.95, bz)], [0.025, 0.025], 4);
  ctx.colliders.addOBox((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az), 0.1, Math.atan2(-(bz - az), bx - ax), y, y + 1, 'net');
}

// Concrete-block dugout: three walls, a flat roof, a bench, a chain-link front
export function buildDugout(b, x, y, z, rot, ctx, heightAt) {
  b.push(); b.translate(x, y, z); b.rotateY(rot);
  const W = 9, D = 2.4, H = 2.3;
  b.setAO(y, 1.2, 0.5);
  b.paint('#8a8679', SURF.brick, 0);
  b.block(0, -0.3, -D / 2, W, H + 0.3, 0.2);
  for (const s of [-1, 1]) b.block(s * W / 2, -0.3, 0, 0.2, H + 0.3, D);
  b.paint('#3a3c3e', SURF.metal, 0);
  b.block(0, H, 0, W + 0.4, 0.15, D + 0.4);
  b.paint('#6b5a44', SURF.planks, 0);
  b.block(0, 0.42, -D / 2 + 0.35, W - 0.6, 0.06, 0.35);
  b.clearAO();
  b.paint('#17191a', SURF.chain, 0);
  b.quad([-W / 2, 0, D / 2], [W / 2, 0, D / 2], [W / 2, 1.2, D / 2], [-W / 2, 1.2, D / 2]);
  b.quad([W / 2, 0, D / 2], [-W / 2, 0, D / 2], [-W / 2, 1.2, D / 2], [W / 2, 1.2, D / 2]);
  b.pop();
  ctx.colliders.addOBox(x, z, W, D, rot, y, y + H, 'dugout');
}

// Tall LED lot light: square pole, one or two shoebox heads. Lots stay lit all night
// (security lighting) even though the school is dark.
export function buildLotLight(b, x, y, z, ctx, { heads = 2, dir = 0, on = true } = {}) {
  const h = 9.5;
  b.setAO(y, 1, 0.5);
  b.paint('#9fa3a6', SURF.concrete, 0);
  b.cylinder(x, y - 0.3, z, 0.3, 0.3, 0.9, 8);
  b.clearAO();
  b.paint('#3d4144', SURF.metal, 0);
  b.box(x, y + 0.6 + h / 2, z, 0.16, h, 0.16);
  const lamps = [];
  for (let k = 0; k < heads; k++) {
    const a = dir + k * Math.PI, dx = Math.sin(a), dz = Math.cos(a);
    const hx = x + dx * 0.75, hz = z + dz * 0.75, hy = y + 0.6 + h;
    b.paint('#3d4144', SURF.metal, 0);
    b.box(x + dx * 0.35, hy - 0.05, z + dz * 0.35, Math.abs(dx) > 0.5 ? 0.7 : 0.1, 0.08, Math.abs(dz) > 0.5 ? 0.7 : 0.1);
    b.box(hx, hy - 0.1, hz, 0.75, 0.16, 0.75);
    b.paint('#cfd2cf', SURF.plain, 0);   // the lens; the lamp's own halo lights it at night, like the street lamps
    b.quad([hx - 0.32, hy - 0.185, hz + 0.32], [hx + 0.32, hy - 0.185, hz + 0.32], [hx + 0.32, hy - 0.185, hz - 0.32], [hx - 0.32, hy - 0.185, hz - 0.32]);
    if (on) lamps.push(ctx.lights.addLamp({
      position: new THREE.Vector3(hx, hy - 0.25, hz), color: '#e6efff', intensity: 34, range: 24,
      outer: 1.1, inner: 0.5, cone: true, halo: 1, kind: 'street', group: ctx.group,
    }));
  }
  ctx.colliders.addCircle(x, z, 0.3, y - 1, y + h, 'lamp');
  return lamps;
}

// A plowed snow pile: a lumpy mound, dirtier at the base
export function buildSnowPile(b, x, y, z, r, h, rng, ctx) {
  // plowed snow: a few low domes (stacked rings, so the outline is rounded, not faceted)
  b.paint('#d9dee4', SURF.snow, 0);
  const lumps = 3 + rng.int(0, 3);
  for (let k = 0; k < lumps; k++) {
    const a = rng.float(0, Math.PI * 2), d = rng.float(0, r * 0.45), rr = r * rng.float(0.55, 0.85);
    const hh = h * rng.float(0.6, 1.0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, ph = rng.float(0, 1);
    for (let i = 0; i < 4; i++) {
      const t0 = i / 4 * Math.PI / 2, t1 = (i + 1) / 4 * Math.PI / 2;
      b.cylinder(px, y - 0.2 + Math.sin(t0) * hh, pz, rr * Math.cos(t0), rr * Math.cos(t1), (Math.sin(t1) - Math.sin(t0)) * hh, 12, { top: i === 3, phase: ph });
    }
  }
  ctx.colliders.addCircle(x, z, r * 0.7, y - 1, y + h * 0.8, 'snow');
}

// A young planted maple in a lot island, bare for winter: a staked trunk and a
// small, upswept crown of thin limbs. Tubes need THREE vectors, made once per tree
// at build time.
export function buildYoungTree(b, x, y, z, rng) {
  const h = rng.float(3.6, 4.6);
  b.setAO(y, 1.5, 0.6);
  b.paint('#2a2420', SURF.bark, 0);
  b.cylinder(x, y - 0.2, z, 0.07, 0.045, h * 0.55 + 0.2, 6, { top: false });
  const limbs = 5 + rng.int(0, 3);
  for (let k = 0; k < limbs; k++) {
    const a = (k / limbs) * Math.PI * 2 + rng.float(-0.3, 0.3), y0 = y + h * rng.float(0.4, 0.55);
    const r = rng.float(0.6, 1.1), up = h - (y0 - y) - rng.float(0, 0.5);
    const pts = [
      new THREE.Vector3(x, y0, z),
      new THREE.Vector3(x + Math.cos(a) * r * 0.45, y0 + up * 0.5, z + Math.sin(a) * r * 0.45),
      new THREE.Vector3(x + Math.cos(a) * r, y0 + up, z + Math.sin(a) * r),
    ];
    b.tube(pts, [0.035, 0.022, 0.01], 4);
  }
  b.clearAO();
  // the nursery stakes
  b.paint('#7a6a55', SURF.planks, 0);
  for (const s of [-1, 1]) b.box(x + s * 0.35, y + 0.55, z, 0.04, 1.5, 0.04);
}

// A playground structure: a deck on posts with a roof, a slide, a climbing wall and a
// ladder, in the 1990s green-and-tan steel kind. rot turns the whole thing.
export function buildPlayStructure(b, x, y, z, rot, ctx, rng) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const P = (u, h, v) => [x + u * c + v * s, y + h, z - u * s + v * c];
  const box = (u, h, v, w, hh, d) => { const [px, py, pz] = P(u, h, v); b.box(px, py, pz, Math.abs(w * c) + Math.abs(d * s), hh, Math.abs(w * s) + Math.abs(d * c)); };
  b.setAO(y, 1.2, 0.6);
  // posts at the deck corners, a second deck a step up
  b.paint('#2f5d3a', SURF.metal, 0);
  for (const [u, v] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6], [3.4, -1.6], [3.4, 1.6]]) { const [px, , pz] = P(u, 0, v); b.cylinder(px, y - 0.2, pz, 0.07, 0.07, 3.6, 6); }
  b.paint('#8a6b4a', SURF.planks, 0);
  box(0, 1.5, 0, 3.4, 0.1, 3.4);
  box(2.5, 1.0, 0, 1.8, 0.1, 3.4);
  b.clearAO();
  // the roof: a low red hip on the high deck
  b.paint('#9b2f2a', SURF.metal, 0);
  { const [px, , pz] = P(0, 0, 0); b.cylinder(px, y + 3.4, pz, 2.5, 0.1, 0.9, 4, { top: false, bottom: true, phase: Math.PI / 4 - rot }); }
  // the slide off the high deck, down to the north (local -v)
  b.paint('#d8b32c', SURF.plain, 0);
  b.quadOut(P(-0.5, 1.55, -1.7), P(0.5, 1.55, -1.7), P(0.5, 0.35, -4.6), P(-0.5, 0.35, -4.6), [0, 1, 0]);
  for (const e of [-0.55, 0.55]) b.quadOut(P(e, 1.55, -1.7), P(e, 1.85, -1.7), P(e, 0.65, -4.6), P(e, 0.35, -4.6), [e * c, 0, -e * s]);
  // a climbing wall on the low deck's end, and railings
  b.paint('#2a5aa0', SURF.plain, 0);
  b.quadOut(P(3.45, 0.1, -1.5), P(3.45, 0.1, 1.5), P(3.45, 1.0, 1.5), P(3.45, 1.0, -1.5), [c, 0, -s]);
  b.paint('#2f5d3a', SURF.metal, 0);
  for (const v of [-1.65, 1.65]) box(0, 2.4, v, 3.3, 0.06, 0.06);
  ctx.colliders.addOBox(x + 0.9 * c, z - 0.9 * s, 5.4, 3.6, rot, y, y + 3.6, 'play');
}

// A swing set: two steel A-frames and a top beam, four belt seats on chains. The
// beam runs along local u.
export function buildSwingSet(b, x, y, z, rot, ctx) {
  const c = Math.cos(rot), s = Math.sin(rot), L = 7.2, H = 3.1;
  const P = (u, h, v) => [x + u * c + v * s, y + h, z - u * s + v * c];
  b.paint('#7e8489', SURF.metal, 0);
  const tube = (p, q, r) => b.tube([new THREE.Vector3(...p), new THREE.Vector3(...q)], [r, r], 6, { capEnd: true });
  for (const u of [-L / 2, L / 2]) { tube(P(u, -0.2, -1.4), P(u, H, 0), 0.05); tube(P(u, -0.2, 1.4), P(u, H, 0), 0.05); }
  tube(P(-L / 2 - 0.1, H, 0), P(L / 2 + 0.1, H, 0), 0.055);
  for (let k = 0; k < 4; k++) {
    const u = -L / 2 + 0.9 + k * ((L - 1.8) / 3);
    b.paint('#5c6166', SURF.metal, 0);
    for (const e of [-0.24, 0.24]) tube(P(u + e, H, 0), P(u + e, 0.5, 0), 0.008);
    b.paint('#1d1f21', SURF.plain, 0);
    const [px, py, pz] = P(u, 0.47, 0);
    b.box(px, py, pz, Math.abs(0.55 * c) + Math.abs(0.18 * s), 0.04, Math.abs(0.55 * s) + Math.abs(0.18 * c));
  }
  for (const u of [-L / 2, L / 2]) { const [px, , pz] = P(u, 0, 0); ctx.colliders.addOBox(px, pz, 0.2, 2.8, rot, y, y + H, 'swing'); }
}
