import * as THREE from 'three';
import { RNG } from '../../core/rng.js';
import { SURF } from '../../render/GeometryBuilder.js';
import { LAMP_COLOR } from '../../render/LightManager.js';
import { buildHouse } from '../builders/house.js';
import { buildStreetLamp, buildPowerPole, buildWires, buildTransformer } from '../builders/utility.js';
import { buildTrashCan, buildMailbox, buildFence, buildCar } from '../builders/props.js';
import { makeBareTree, makeShrub, makePine } from '../builders/trees.js';

// Alder Street neighborhood: a 3x3 grid of residential streets.
export const STREETS = [
  { id: 'alder', name: 'Alder Street', axis: 'z', c: 0, from: -212, to: 206 },
  { id: 'juniper', name: 'Juniper Street', axis: 'z', c: -125, from: -132, to: 132 },
  { id: 'willow', name: 'Willow Street', axis: 'z', c: 125, from: -132, to: 132 },
  { id: 'birch', name: 'Birch Lane', axis: 'x', c: -120, from: -132, to: 132 },
  { id: 'cedar', name: 'Cedar Avenue', axis: 'x', c: 0, from: -132, to: 132 },
  { id: 'elm', name: 'Elm Street', axis: 'x', c: 120, from: -132, to: 132 },
];
const ROAD = 4, CURB_IN = 3.85, CURB_OUT = 4.1, WALK_IN = 5.2, WALK_OUT = 6.8;

// Street-local (u across, v along) <-> world.
const toW = (s, u, v) => (s.axis === 'z' ? [s.c + u, v] : [v, s.c + u]);
const toL = (s, x, z) => (s.axis === 'z' ? [x - s.c, z] : [z - s.c, x]);

function crossings(s) {
  return STREETS.filter((o) => o.axis !== s.axis && o.c >= s.from && o.c <= s.to && s.c >= o.from && s.c <= o.to).map((o) => o.c);
}

// [from,to] minus a gap around each crossing.
function intervals(s, gap) {
  const out = [];
  let start = s.from;
  for (const c of crossings(s).sort((a, b) => a - b)) {
    if (c - gap > start) out.push([start, c - gap]);
    start = Math.max(start, c + gap);
  }
  if (s.to > start) out.push([start, s.to]);
  return out;
}

function ribbon(world, s, u0, u1, v0, v1, yOff, color, surf, step = 4) {
  const n = Math.max(1, Math.ceil((v1 - v0) / step)), dv = (v1 - v0) / n;
  const P = (u, v) => { const [x, z] = toW(s, u, v); return [x, world.heightAt(x, z) + yOff, z]; };
  for (let i = 0; i < n; i++) {
    const va = v0 + i * dv, vb = va + dv;
    const [mx, mz] = toW(s, (u0 + u1) / 2, (va + vb) / 2);
    const b = world.cell(mx, mz).clearAO().paint(color, surf, 0);
    const A = P(u0, va), D = P(u0, vb), C = P(u1, vb), B = P(u1, va);
    if (s.axis === 'z') b.quad(A, D, C, B); else b.quad(A, B, C, D);
  }
}

// Vertical face along v at u (curb edges), facing toward -sign(u)*dir.
function face(world, s, u, v0, v1, yLo, yHi, outSign, color, surf, step = 4) {
  const n = Math.max(1, Math.ceil((v1 - v0) / step)), dv = (v1 - v0) / n;
  const [ox, oz] = s.axis === 'z' ? [outSign, 0] : [0, outSign];
  for (let i = 0; i < n; i++) {
    const va = v0 + i * dv, vb = va + dv;
    const [xa, za] = toW(s, u, va), [xb, zb] = toW(s, u, vb);
    const ha = world.heightAt(xa, za), hb = world.heightAt(xb, zb);
    const b = world.cell((xa + xb) / 2, (za + zb) / 2).paint(color, surf, 0);
    b.quadOut([xa, ha + yLo, za], [xb, hb + yLo, zb], [xb, hb + yHi, zb], [xa, ha + yHi, za], [ox, 0, oz]);
  }
}

export function buildAlder(world, ctx) {
  const rng = new RNG(1996);
  world.streets = STREETS;
  world.nearRoad = (x, z, margin = 0) => STREETS.some((s) => {
    const [u, v] = toL(s, x, z);
    return v > s.from - margin && v < s.to + margin && Math.abs(u) < WALK_OUT + margin;
  });

  const tree = { material: world.treeMat };
  world.defineVariant('bare_a', makeBareTree(11, { height: 10 }), { ...tree, collider: 0.35, lod: makeBareTree(11, { height: 10, lod: true }) });
  world.defineVariant('bare_b', makeBareTree(23, { height: 8, depth: 3 }), { ...tree, collider: 0.3, lod: makeBareTree(23, { height: 8, lod: true }) });
  world.defineVariant('shrub', makeShrub(5), { ...tree, lod: makeShrub(5, { lod: true }), maxDist: 90 });
  world.defineVariant('yard_pine', makePine(41, { height: 11 }), { ...tree, collider: 0.3, lod: makePine(41, { height: 11, lod: true }) });

  // ---- roads, curbs, sidewalks, markings ----------------------------------
  for (const s of STREETS) {
    for (const [a, b] of s.axis === 'x' ? intervals(s, ROAD) : [[s.from, s.to]]) {
      ribbon(world, s, -ROAD, ROAD, a, b, 0.05, '#26262a', SURF.asphalt);
    }
    for (const [a, b] of intervals(s, ROAD + 0.2)) {
      for (const side of [-1, 1]) {
        const lo = side < 0 ? -CURB_OUT : CURB_IN, hi = side < 0 ? -CURB_IN : CURB_OUT;
        ribbon(world, s, lo, hi, a, b, 0.17, '#6b6a66', SURF.concrete);
        face(world, s, side * CURB_IN, a, b, 0.0, 0.17, -side, '#5a5955', SURF.concrete);
      }
    }
    for (const [a, b] of intervals(s, WALK_OUT)) {
      for (const side of [-1, 1]) {
        const lo = side < 0 ? -WALK_OUT : WALK_IN, hi = side < 0 ? -WALK_IN : WALK_OUT;
        ribbon(world, s, lo, hi, a, b, 0.12, '#6e6d68', SURF.concrete, 1.6);
      }
    }
    if (s.id === 'alder' || s.id === 'cedar') {
      for (const [a, b] of intervals(s, ROAD + 2)) {
        for (let v = a + 2; v < b - 3; v += 9) ribbon(world, s, -0.07, 0.07, v, v + 3, 0.065, '#8a7836', SURF.plain, 3);
      }
    }
  }

  // ---- street lamps and power lines ------------------------------------------
  for (const s of STREETS) {
    const cross = crossings(s);
    const segOf = (v) => cross.filter((c) => c < v).length;
    for (let v = s.from + 10; v < s.to - 4; v += 36) {
      if (cross.some((c) => Math.abs(c - v) < 9)) continue;
      const [x, z] = toW(s, 4.6, v);
      const [dx, dz] = s.axis === 'z' ? [-1, 0] : [0, -1];
      buildStreetLamp(world.cell(x, z), { x, y: world.heightAt(x, z), z, dx, dz }, { ...ctx, group: `${s.id}:${segOf(v)}` });
    }
    const anchors = [];
    let k = 0;
    for (let v = s.from + 4; v < s.to; v += 42) {
      if (cross.some((c) => Math.abs(c - v) < 8)) continue;
      const [x, z] = toW(s, -5.5, v);
      const [dx, dz] = s.axis === 'z' ? [0, 1] : [1, 0];
      anchors.push(buildPowerPole(world.cell(x, z), { x, y: world.heightAt(x, z), z, dx, dz, transformer: k++ % 3 === 1 }, ctx));
    }
    const wires = buildWires(anchors, world.lineMat);
    world.scene.add(wires);
    world.addCullable(wires, world.viewDist);
  }

  // ---- houses and yards -------------------------------------------------------
  for (const s of STREETS) {
    const cross = crossings(s);
    const segOf = (v) => cross.filter((c) => c < v).length;
    for (const side of [-1, 1]) {
      const placed = [];
      for (let v = s.from + 16; v < s.to - 12; v += rng.float(23, 28)) {
        if (cross.some((c) => Math.abs(c - v) < 31)) continue;
        const u = side * rng.float(17.5, 20);
        const [x, z] = toW(s, u, v);
        const rot = s.axis === 'z' ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : (side > 0 ? Math.PI : 0);
        const y = world.heightAt(x, z);
        const info = buildHouse(world.cell(x, z), rng, { x, y, z, rot }, { ...ctx, group: `${s.id}:${segOf(v)}` });
        info.street = s.id; info.side = side; info.v = v;
        world.houses.push(info);
        placed.push(v);
        world.addPlatform(info.porchBox.cx, info.porchBox.cz, info.porchBox.sx, info.porchBox.sz, info.porchBox.top, rot);
        world.addPlatform(info.stepBox.cx, info.stepBox.cz, info.stepBox.sx, info.stepBox.sz, info.stepBox.top, rot);

        // Front walk from the steps to the sidewalk.
        const [su, sv] = toL(s, info.steps.x, info.steps.z);
        const walkLo = Math.min(su, side * WALK_OUT), walkHi = Math.max(su, side * WALK_OUT);
        const ws = { ...s };
        ribbon(world, { ...ws, axis: s.axis === 'z' ? 'x' : 'z', c: sv, from: 0, to: 0 }, -0.7, 0.7,
          s.axis === 'z' ? s.c + walkLo : s.c + walkLo, s.axis === 'z' ? s.c + walkHi : s.c + walkHi, 0.1, '#64635e', SURF.concrete, 2);

        const yard = (uu, vv) => { const [px, pz] = toW(s, uu, vv); return [px, world.heightAt(px, pz), pz]; };
        if (rng.chance(0.75)) { const [px, py, pz] = yard(side * (WALK_OUT + 0.9), sv + 2.4); buildTrashCan(world.cell(px, pz), { x: px, y: py, z: pz }, ctx); }
        if (rng.chance(0.8)) { const [px, py, pz] = yard(side * 4.7, sv - 1.6); buildMailbox(world.cell(px, pz), { x: px, y: py, z: pz, rot: rot + Math.PI }, ctx); }
        if (rng.chance(0.2)) {
          const [px, py, pz] = yard(side * 2.5, sv + rng.float(-7, 7));
          const crot = s.axis === 'z' ? (rng.chance(0.5) ? 0 : Math.PI) : (rng.chance(0.5) ? Math.PI / 2 : -Math.PI / 2);
          buildCar(world.cell(px, pz), { x: px, y: py + 0.05, z: pz, rot: crot }, ctx, rng);
        }
        if (rng.chance(0.55)) { const [px, py, pz] = yard(side * rng.float(10, 12.5), sv + rng.sign() * rng.float(5, 8.5)); world.place(rng.chance(0.6) ? 'bare_a' : 'bare_b', px, py, pz, rng.float(0, 6.28), rng.float(0.8, 1.2), rng.float(0.8, 1.1)); }
        if (rng.chance(0.3)) { const [px, py, pz] = yard(side * rng.float(14, 26), sv + rng.sign() * rng.float(7, 10)); world.place('yard_pine', px, py, pz, rng.float(0, 6.28), rng.float(0.8, 1.25)); }
        for (let i = 0; i < rng.int(1, 3); i++) { const [px, py, pz] = yard(side * rng.float(13.2, 14.2) * (Math.abs(u) / 18.5), sv + rng.float(-4.5, 4.5)); world.place('shrub', px, py, pz, rng.float(0, 6.28), rng.float(0.7, 1.1)); }
      }
      // Side-yard fences between neighbors.
      for (let i = 0; i < placed.length - 1; i++) {
        if (!rng.chance(0.55) || placed[i + 1] - placed[i] > 34) continue;
        const vm = (placed[i] + placed[i + 1]) / 2;
        const [x0, z0] = toW(s, side * 10, vm), [x1, z1] = toW(s, side * 31, vm);
        buildFence(world.cell((x0 + x1) / 2, (z0 + z1) / 2), { x0, z0, x1, z1 }, ctx, (x, z) => world.heightAt(x, z), rng.chance(0.5) ? '#9a9384' : '#5b4c3e');
      }
    }
  }

  // ---- landmarks for the story ---------------------------------------------------
  const nearest = (street, side, v) => world.houses.filter((h) => h.street === street && h.side === side)
    .reduce((best, h) => (!best || Math.abs(h.v - v) < Math.abs(best.v - v) ? h : best), null);
  const home = nearest('alder', 1, -180);
  const walt = nearest('alder', -1, -172);
  // The Pike porch light is always on (E1 starts on that porch; the title looks at it).
  if (!home.porchLamp) {
    const fwdH = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), home.rot);
    home.porchLamp = ctx.lights.addLamp({
      position: home.door.clone().addScaledVector(fwdH, -0.4).addScaledVector(new THREE.Vector3(fwdH.z, 0, -fwdH.x), 0.85).setY(home.porchBox.top + 2.05),
      color: LAMP_COLOR.porch, intensity: 3.2, range: 8, outer: null, cone: false, halo: 0.45, kind: 'porch', group: 'alder:0',
    });
  }
  world.landmarks.home = home;
  world.landmarks.walt = walt;
  world.spawnPoint.set(home.porch.x, home.porchBox.top, home.porch.z);
  const fwd = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), home.rot);
  world.spawnYaw = Math.atan2(-fwd.x, -fwd.z);

  // Ruth Halvorsen's: the last house on the east side before the barricade (E1 S11).
  const ruth = nearest('alder', 1, 190);
  ruth.forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ruth.rot);
  if (!ruth.porchLamp) {
    ruth.porchLamp = ctx.lights.addLamp({
      position: ruth.door.clone().addScaledVector(ruth.forward, -0.4).setY(ruth.porchBox.top + 2.05),
      color: LAMP_COLOR.porch, intensity: 3.2, range: 8, outer: null, cone: false, halo: 0.45, kind: 'porch', group: 'alder:2',
    });
  }
  world.landmarks.ruth = ruth;

  const tx = 10, tz = 198;
  buildTransformer(world.cell(tx, tz), { x: tx, y: world.heightAt(tx, tz), z: tz, rot: -Math.PI / 2 }, ctx);
  world.landmarks.transformer = new THREE.Vector3(tx, world.heightAt(tx, tz), tz);

  // Road-end barricade at the north end of Alder.
  const by = world.heightAt(0, 208);
  const bb = world.cell(0, 208);
  bb.paint('#3a3128', SURF.planks, 0);
  for (const px of [-3, 3]) bb.block(px, by - 0.2, 208, 0.15, 1.4, 0.15);
  for (let i = 0; i < 8; i++) {
    bb.paint(i % 2 ? '#d8d4c8' : '#8a2a1e', SURF.plain, 0.04);
    bb.box(-3 + 0.75 * i + 0.375, by + 1.0, 208, 0.75, 0.3, 0.06);
  }
  world.colliders.addBox(0, 208, 7, 0.4, by - 1, by + 2, 'barricade');

  world.zones.add({ id: 'alder_town', minX: -170, maxX: 170, minZ: -230, maxZ: 225, atmosphere: 'alder_fog', priority: 1 });
}
