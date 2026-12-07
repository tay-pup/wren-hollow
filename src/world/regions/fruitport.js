import * as THREE from 'three';
import { RNG, fbm2 } from '../../core/rng.js';
import { GeometryBuilder, SURF } from '../../render/GeometryBuilder.js';
import { LAMP_COLOR } from '../../render/LightManager.js';
import { buildHouse } from '../builders/house.js';
import { buildHouse2 } from '../builders/house2.js';
import { buildStreetLamp, buildPowerPole, buildWires, buildTransformer } from '../builders/utility.js';
import { buildTrashCan, buildMailbox } from '../builders/props.js';
import { buildFootprint } from '../builders/footprint.js';
import { MODELS, bakeModel, placeModel } from '../Models.js';
import { toLocal } from '../wings.js';
import { makeBareTree, makeShrub, makePine, makeSnag } from '../builders/trees.js';
import { isForest, isDeveloped } from '../MapData.js';
import { campusBuilding, buildSchoolBuilding, buildCampus, onSchool } from './campus.js';
import { campusClear } from './campusTrace.js';

// Wren Hollow on Fruitport Township's real map (docs/world/CITY.md, 2026-12-06).
// Everything here is placed from world.map (MapData): roads along their real
// lines and widths, every building on its real footprint and facing, the lake,
// and the woods by their real kind (USGS land cover).
//
// Built once around the start (211 5th Ave, the origin), out to distances set by
// the quality tier. Beyond that the terrain shader paints the forest canopy and
// the fog closes in long before anything ends. (Streaming the rest of the
// township in chunks, out of sight, is the next step: CITY.md.)

const SIDING = ['#6f6a5c', '#7d7666', '#55606a', '#6e5a4a', '#8a8577', '#4f5a52', '#6a4e45', '#5d5f6e', '#a49c88', '#8b8f86'];
const ROOF = ['#2b2a2e', '#3a2f2a', '#26302c', '#302f38', '#45403a'];
const COMMERCIAL = ['#6d6a63', '#7b746a', '#5a5550', '#8a7f6e', '#6a4a3c'];
const GLOW = ['#ffb066', '#ffc58a', '#ffa860'];

// Per tier: full houses (porches, lit windows, lamps), simple buildings, roads' small
// stuff (driveways, paths), lamps and poles, forest radius.
const RANGES = {
  chromebook: { house: 200, block: 1100, small: 900, lamps: 450, poles: 350 },
  low: { house: 280, block: 1600, small: 1300, lamps: 600, poles: 450 },
  medium: { house: 380, block: 2400, small: 1800, lamps: 800, poles: 600 },
  high: { house: 480, block: 3500, small: 2500, lamps: 1000, poles: 750 },
  ultra: { house: 650, block: 99999, small: 4000, lamps: 1300, poles: 950 },
};

const UP = [0, 1, 0];
const _v = {};

// A band along a polyline: offsets o0..o1 across it (negative = left of travel),
// raised yOff above the ground, cut into pieces of at most `step` metres.
// `skip(x, z)` drops a piece (sidewalks across a side street, for example).
// lanes: a road with traffic. The position across it (0 at o0, 1 at o1) goes into
// the surface id, 1.6..2.4 (all still asphalt), so the snow shader can lay tyre
// tracks per lane and plough berms at the edges (render/WorldMaterial.js).
// junction(x, z): 0..1, how far into a crossing road a corner is. It goes into the
// surface's x as a negative number (positive x is emissive), so the shader opens the
// berms and evens out the tracks where roads meet, as a plough leaves a crossing.
function band(world, pts, o0, o1, yOff, color, surf, step, skip = null, heightFn = null, lanes = false, junction = null) {
  const n = pts.length;
  if (n < 2) return;
  // miter normals at the vertices
  const nx = new Float32Array(n), nz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1];
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    let mx = -tz, mz = tx;
    if (i > 0 && i < n - 1) {
      // keep the band's width through the bend
      const p = pts[i - 1], q = pts[i];
      let sx = q[0] - p[0], sz = q[1] - p[1]; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
      const dot = mx * -sz + mz * sx;
      const k = 1 / Math.max(0.5, dot);
      mx *= k; mz *= k;
    }
    nx[i] = mx; nz[i] = mz;
  }
  const H = heightFn || ((x, z) => world.heightAt(x, z));
  for (let i = 1; i < n; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const len = Math.hypot(bx - ax, bz - az);
    const pieces = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < pieces; k++) {
      const t0 = k / pieces, t1 = (k + 1) / pieces;
      const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
      const m0x = nx[i - 1] + (nx[i] - nx[i - 1]) * t0, m0z = nz[i - 1] + (nz[i] - nz[i - 1]) * t0;
      const m1x = nx[i - 1] + (nx[i] - nx[i - 1]) * t1, m1z = nz[i - 1] + (nz[i] - nz[i - 1]) * t1;
      const cx = (x0 + x1) / 2 + (m0x + m1x) / 4 * (o0 + o1), cz = (z0 + z1) / 2 + (m0z + m1z) / 4 * (o0 + o1);
      if (skip && skip(cx, cz)) continue;
      const P = (x, z, mx, mz, o) => { const px = x + mx * o, pz = z + mz * o; return [px, H(px, pz) + yOff, pz]; };
      // strips across the road, so a crowned or uneven street doesn't let the ground
      // (and its snow) poke up through the middle
      const strips = Math.max(1, Math.ceil((o1 - o0) / 2.2));
      const cell = world.cell(cx, cz).clearAO().paint(color, surf, 0);
      for (let q = 0; q < strips; q++) {
        const oa = o0 + (o1 - o0) * q / strips, ob = o0 + (o1 - o0) * (q + 1) / strips;
        const A = P(x0, z0, m0x, m0z, oa), B = P(x0, z0, m0x, m0z, ob), C = P(x1, z1, m1x, m1z, ob), D = P(x1, z1, m1x, m1z, oa);
        const v0 = cell.srf.length;
        cell.quadOut(A, B, C, D, UP);
        if (lanes) {
          // the position across the road, 1.6 (o0 edge) .. 2.4 (o1 edge), for the snow tracks
          for (let v = v0; v < cell.srf.length; v += 2) {
            const px = cell.pos[v * 1.5], pz = cell.pos[v * 1.5 + 2];
            const onB = (px - A[0]) ** 2 + (pz - A[2]) ** 2 > 1e-6 && (px - D[0]) ** 2 + (pz - D[2]) ** 2 > 1e-6;
            cell.srf[v + 1] = 1.6 + 0.8 * ((onB ? ob : oa) - o0) / (o1 - o0);
            if (junction) cell.srf[v] = -junction(px, pz);
          }
        }
      }
    }
  }
}

// A plain building on its real footprint: walls, a gable or flat roof, and
// windows (some lit) on the street side. No lamps: these are the far town.
function buildBlock(b, rng, { x, y, z, rot, w, d, h, flat, windows }, ctx) {
  const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(rot));
  b.push(); b.apply(m);
  b.setAO(y, 1.6, 0.5);
  b.paint('#4f4d48', SURF.concrete, 0);
  b.block(0, -1.2, 0, w + 0.2, 1.6, d + 0.2);
  b.paint(flat ? rng.pick(COMMERCIAL) : rng.pick(SIDING), flat ? SURF.brick : SURF.siding, 0);
  b.block(0, 0.4, 0, w, h, d, { bottom: true });
  const top = 0.4 + h;
  b.paint(rng.pick(ROOF), SURF.shingles, 0);
  if (flat) {
    b.block(0, top, 0, w + 0.3, 0.3, d + 0.3);
  } else {
    // gable along the longer side
    b.push();
    if (d > w) b.rotateY(Math.PI / 2);
    const L = Math.max(w, d), S = Math.min(w, d), rh = S * 0.32, o = 0.4;
    b.tri([L / 2, top, -S / 2], [L / 2, top + rh, 0], [L / 2, top, S / 2]);
    b.tri([-L / 2, top, S / 2], [-L / 2, top + rh, 0], [-L / 2, top, -S / 2]);
    b.quad([-L / 2 - o, top - 0.2, S / 2 + o], [L / 2 + o, top - 0.2, S / 2 + o], [L / 2 + o, top + rh, 0], [-L / 2 - o, top + rh, 0]);
    b.quad([L / 2 + o, top - 0.2, -S / 2 - o], [-L / 2 - o, top - 0.2, -S / 2 - o], [-L / 2 - o, top + rh, 0], [L / 2 + o, top + rh, 0]);
    b.pop();
  }
  b.clearAO();
  if (windows) {
    // street side (+z): a row of windows per floor
    const floors = Math.max(1, Math.round(h / 3));
    const per = Math.max(1, Math.floor(w / 3.2));
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < per; i++) {
        const wx = -w / 2 + (i + 0.5) * (w / per), wy = 0.4 + f * 3 + 1.6;
        const lit = !flat && rng.chance(0.35);   // flat = commercial: closed at night
        b.paint(lit ? rng.pick(GLOW) : '#0c0e15', SURF.glass, lit ? rng.float(1.2, 2.4) : 0);
        b.quad([wx - 0.55, wy - 0.65, d / 2 + 0.02], [wx + 0.55, wy - 0.65, d / 2 + 0.02], [wx + 0.55, wy + 0.65, d / 2 + 0.02], [wx - 0.55, wy + 0.65, d / 2 + 0.02]);
      }
    }
  }
  b.pop();
  ctx.colliders.addOBox(x, z, w, d, rot, y - 2, y + h + 4, 'building');
}

// progress (optional): core/LoadProgress.js. The build yields between its stages and
// every ~60 ms inside the long loops, so the loading screen keeps painting. The awaits
// never change the order of the seeded RNG calls, so the town is the same either way.
export async function buildFruitport(world, ctx, progress = null) {
  const tick = progress ? (i, n) => progress.tick(i / n) : null;
  const map = world.map, game = world.game;
  const rng = new RNG(49415);
  const tier = game.settings.tier || 'high';
  const R = RANGES[tier] || RANGES.high;
  const FILL = { chromebook: 0.45, low: 0.65, medium: 0.85 }[tier] ?? 1;   // the seeded understory, thinned on small machines
  const near = {};

  world.streets = [];
  world.nearRoad = (x, z, margin = 0) => map.nearestRoad(x, z, {}, near).d < margin + 2.2;

  // ---- vegetation variants ----------------------------------------------------------
  const tree = { material: world.treeMat };
  for (let i = 0; i < 4; i++) {
    const o = { height: 13 + i * 2.5, tiers: 8 + i };
    world.defineVariant(`pine_${i}`, makePine(100 + i, o), { ...tree, collider: 0.32, lod: makePine(100 + i, { ...o, lod: true }) });
  }
  world.defineVariant('bare_a', makeBareTree(11, { height: 13 }), { ...tree, collider: 0.35, lod: makeBareTree(11, { height: 13, lod: true }) });
  world.defineVariant('bare_b', makeBareTree(23, { height: 10, depth: 3 }), { ...tree, collider: 0.3, lod: makeBareTree(23, { height: 10, lod: true }) });
  world.defineVariant('bare_c', makeBareTree(91, { height: 16, depth: 4 }), { ...tree, collider: 0.45, lod: makeBareTree(91, { height: 16, lod: true }) });
  world.defineVariant('snag', makeSnag(77), { ...tree, collider: 0.25, lod: makeSnag(77, { lod: true }) });
  world.defineVariant('shrub', makeShrub(5), { ...tree, lod: makeShrub(5, { lod: true }), maxDist: 90 });
  world.defineVariant('shrub_b', makeShrub(17), { ...tree, lod: makeShrub(17, { lod: true }), maxDist: 90 });
  world.defineVariant('yard_pine', makePine(41, { height: 11 }), { ...tree, collider: 0.3, lod: makePine(41, { height: 11, lod: true }) });

  // ---- the story's places (always built in full) ---------------------------------
  await progress?.stage('places');
  const B = map.buildings;
  const dist = (b, x, z) => Math.hypot(b.cx - x, b.cz - z);
  const houseLike = (b) => b.area > 45 && b.area < 420 && (!b.use || ['house', 'residential', 'detached', 'yes'].includes(b.use));
  const nearestHouse = (x, z, not = []) => B.filter((b) => houseLike(b) && !not.includes(b)).reduce((a, b) => (!a || dist(b, x, z) < dist(a, x, z) ? b : a), null);
  // 211 5th Ave: the address sits on the west side of 5th Ave; the house there.
  const homeB = nearestHouse(-33, -14);
  const waltB = nearestHouse(homeB.cx, homeB.cz + 30, [homeB]);
  // Ruth: the last house up 5th Ave before it ends (the barricade, E1 S11).
  const ruthB = B.filter((b) => houseLike(b) && b.cz < -250 && b.cz > -380 && Math.abs(b.cx - 10) < 70)
    .reduce((a, b) => (!a || b.cz < a.cz ? b : a), null) || nearestHouse(10, -330, [homeB, waltB]);
  const story = new Set([homeB, waltB, ruthB]);

  // ---- roads ---------------------------------------------------------------------------
  await progress?.stage('roads');
  const COLORS = { highway: '#2b2b2e', ramp: '#2b2b2e', main: '#28282b', street: '#26262a', drive: '#2f2e2c', track: '#3b3228', path: '#4b473f' };
  const LIFT = { highway: 0.08, ramp: 0.075, main: 0.07, street: 0.06, drive: 0.05, track: 0.045, path: 0.04 };
  const TRAFFIC = ['street', 'main', 'highway', 'ramp'];
  const isSmall = (k) => k === 'drive' || k === 'track' || k === 'path';
  const reach = (r) => {
    let m = Infinity;
    for (const [x, z] of r.pts) m = Math.min(m, Math.hypot(x, z));
    return m;
  };
  const pv = map.pave;
  const inPave = (r) => pv && r.pts.every(([x, z]) => x > pv.x0 && z > pv.z0 && x < pv.x0 + pv.nx * pv.cell && z < pv.z0 + pv.nz * pv.cell);
  let ri = 0;
  for (const r of map.roads) {
    if (tick) await tick(ri++, map.roads.length);
    const dmin = reach(r);
    if (dmin > R.block) continue;
    // driveways and lot aisles inside the core come from the aerial photos instead
    if (r.kind === 'drive' && inPave(r)) continue;
    if (isSmall(r.kind) && dmin > R.small) continue;
    const step = dmin < 600 ? 2 : dmin < 2000 ? 6 : 14;    // 2 m near: the 1 m lidar ground is bumpy
    const surf = r.kind === 'track' ? SURF.ground : r.kind === 'path' ? SURF.concrete : SURF.asphalt;
    // A bridge runs straight between its ends instead of following the ground.
    let hf = null;
    if (r.bridge) {
      const a = r.pts[0], b = r.pts[r.pts.length - 1];
      const ha = world.heightAt(a[0], a[1]), hb = world.heightAt(b[0], b[1]);
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      hf = (x, z) => ha + (hb - ha) * Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (L * L)));
    }
    const lanes = surf === SURF.asphalt && !isSmall(r.kind);
    // where another road crosses or joins: 1 on it, fading out over 4 m past its edge
    const crossing = (x, z) => {
      const d = map.nearestRoad(x, z, { exclude: r, kinds: TRAFFIC }, near).d;
      return d <= 0 ? 1 : d >= 4 ? 0 : 1 - d / 4;
    };
    band(world, r.pts, -r.half, r.half, LIFT[r.kind] || 0.05, COLORS[r.kind] || COLORS.street, surf, step, null, hf, lanes, lanes && dmin < 2500 ? crossing : null);
    // centre line on main roads and highways (not across the roads it meets)
    if ((r.kind === 'main' || r.kind === 'highway') && dmin < 2500) {
      const dash = (x, z) => (Math.floor((x * 0.7 + z * 0.7) / 3) % 3 !== 0) || crossing(x, z) > 0.5;
      band(world, r.pts, -0.07, 0.07, (LIFT[r.kind] || 0.05) + 0.012, '#8a7836', SURF.plain, 3, dash, hf);
    }
    // sidewalks along streets in the built-up village
    if ((r.kind === 'street' || r.kind === 'main') && dmin < R.lamps * 1.4 && r.sidewalk !== 'none') {
      const mid = r.pts[r.pts.length >> 1];
      // (and the streets round the high school: 6th Ave and Beech St have walks, though the
      // land cover there reads as fields)
      const bySchool = map.campus && r.pts.some(([x, z]) => x > -360 && x < -120 && z > -250 && z < 40);
      if (bySchool || isDeveloped(map.coverAt(mid[0], mid[1]))) {
        const onOther = (x, z) => map.nearestRoad(x, z, { exclude: r, kinds: ['street', 'main', 'highway', 'ramp'] }, near).d < 1.2;
        // Beech St along the school (NAIP): one walk only, on the school side, set back
        // behind a grass strip, its near edge about 10.8 m from the road's centre
        const beech = bySchool && r.pts.every(([, z]) => z > 10 && z < 50);
        const front = (x) => x > -350 && x < -140;
        for (const side of [-1, 1]) {
          const o0 = side * (r.half + 1.4), o1 = side * (r.half + 2.9);
          band(world, r.pts, Math.min(o0, o1), Math.max(o0, o1), 0.12, '#6e6d68', SURF.concrete, 3, beech ? (x, z) => onOther(x, z) || front(x) : onOther);
        }
        if (beech) {
          const north = r.pts.at(-1)[0] > r.pts[0][0] ? -1 : 1;   // the band's normal is +z for an eastbound line
          const o0 = north * 10.8, o1 = north * 12.3;
          band(world, r.pts, Math.min(o0, o1), Math.max(o0, o1), 0.12, '#6e6d68', SURF.concrete, 3, (x, z) => onOther(x, z) || !front(x));
        }
      }
    }
  }

  // ---- water ---------------------------------------------------------------------------
  await progress?.stage('water');
  // Still, near-black water; the lake's own shader (mist, ice at the edges) comes next.
  const wb = new GeometryBuilder();
  wb.paint('#0b1116', SURF.metal, 0);
  for (const w of map.water) {
    if (w.pts.length < 4) continue;
    const contour = w.pts.map(([x, z]) => new THREE.Vector2(x, z));
    if (THREE.ShapeUtils.area(contour) < 0) contour.reverse();
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { continue; }
    const y = w.level - 0.15;
    for (const [a, b2, c] of tris) {
      const A = [contour[a].x, y, contour[a].y], Bv = [contour[b2].x, y, contour[b2].y], C = [contour[c].x, y, contour[c].y];
      wb.quadOut(A, Bv, C, C, UP);
    }
  }
  if (wb.vertexCount) {
    const mesh = new THREE.Mesh(wb.build(), world.mat);
    mesh.matrixAutoUpdate = false; mesh.updateMatrixWorld(); mesh.name = 'water';
    world.scene.add(mesh);
    world.addCullable(mesh);
  }

  const groupOf = (x, z) => (Math.hypot(x - homeB.cx, z - homeB.cz) < 90 ? 'alder:0' : `fp:${Math.floor(x / 300)},${Math.floor(z / 300)}`);

  // ---- downloaded models (world/Models.js): which footprint gets which -------------------
  // Owner's picks (2026-12-06): #17 for home, the ranch for Walt, the old wooden house
  // for Ruth, two abandoned ones beside Ruth's, the 1950s plan-book houses and the
  // other picks on the houses around home (each at most twice, never side by side),
  // and a model per gas station. Local files only: whatever is missing is data-built.
  const scenes = world.modelScenes || {};
  const bakedModels = new Map();
  const bakeOf = (id) => {
    if (!scenes[id]) return null;
    if (!bakedModels.has(id)) bakedModels.set(id, bakeModel(scenes[id], MODELS[id], ctx.lights));
    return bakedModels.get(id);
  };
  // the footprint's size in its house frame (local x along the street)
  const frameSize = (b, rot) => {
    if (!b.pts) return { w: b.w, d: b.d };
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [lx, lz] of toLocal(b.pts, b.cx, b.cz, rot)) { a0 = Math.min(a0, lx); a1 = Math.max(a1, lx); b0 = Math.min(b0, lz); b1 = Math.max(b1, lz); }
    return { w: a1 - a0, d: b1 - b0 };
  };
  const modelFor = new Map();
  const want = (b, id) => { if (b && scenes[id] && !modelFor.has(b)) modelFor.set(b, id); };
  want(homeB, 'suburban_v2');
  want(waltB, 'ranch_style');
  want(ruthB, 'old_wooden_enterable');
  if (ruthB) {
    const byRuth = B.filter((b) => houseLike(b) && b.pts && !story.has(b) && b.area > 60 && dist(b, ruthB.cx, ruthB.cz) < 140)
      .sort((p, q) => dist(p, ruthB.cx, ruthB.cz) - dist(q, ruthB.cx, ruthB.cz));
    want(byRuth[0], 'abandoned_house');
    want(byRuth[1], 'old_wooden_house');
  }
  {
    const gen = ['american_house', 'mayflower_371', 'mayflower_39', 'glenwood_45', 'glenwood_45r3', 'fleetwood_50', 'ranch_house_1', 'countryside_home'].filter((id) => scenes[id]);
    const uses = new Map(), placed = [];
    const near = B.filter((b) => houseLike(b) && b.pts && !modelFor.has(b) && b.area > 70 && b.area < 300 && dist(b, homeB.cx, homeB.cz) < 220)
      .sort((p, q) => dist(p, homeB.cx, homeB.cz) - dist(q, homeB.cx, homeB.cz));
    for (const b of near) {
      if (placed.length >= gen.length * 2) break;
      const fs = frameSize(b, Math.PI / 2 - b.face);
      let best = null, bestScore = Infinity;
      for (const id of gen) {
        if ((uses.get(id) || 0) >= 2) continue;
        if (placed.some((p) => p.id === id && dist(p.b, b.cx, b.cz) < 70)) continue;
        const m = bakeOf(id);
        if (!m) continue;
        const score = Math.abs(Math.log((m.w / m.d) / (fs.w / fs.d))) + (MODELS[id].fit ? 0 : 0.6 * Math.abs(Math.log((m.w * m.d) / (fs.w * fs.d))));
        if (score < bestScore) { bestScore = score; best = id; }
      }
      if (!best || bestScore > 1.2) continue;
      modelFor.set(b, best);
      uses.set(best, (uses.get(best) || 0) + 1);
      placed.push({ id: best, b });
    }
  }
  // gas stations: the model stands on the station's spot, its pumps toward the road,
  // and the station's own footprints under it aren't built
  const underModel = new Set();
  {
    const GAS = { gas_main: 'gas_station_d', gas_village_a: 'old_gas_station', gas_village_b: 'gas_station_e' };
    for (const [key, id] of Object.entries(GAS)) {
      const p = map.named?.[key], m = bakeOf(id);
      if (!p || !m || Math.hypot(p.x, p.z) > R.block) continue;
      const n = map.nearestRoad(p.x, p.z, { kinds: ['main', 'street', 'highway'] }, near);
      if (!n.road) continue;
      const rot = Math.atan2(n.x - p.x, n.z - p.z);
      const [l0, l1, k0, k1] = m.lot;
      const c = Math.cos(rot), sn = Math.sin(rot);
      for (const b of B) {
        if (houseLike(b) || Math.hypot(b.cx - p.x, b.cz - p.z) > 60) continue;
        const dx = b.cx - p.x, dz = b.cz - p.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c;
        if (lx > l0 && lx < l1 && lz > k0 && lz < k1) underModel.add(b);
      }
      let y = world.heightAt(p.x, p.z);
      for (const [ox, oz] of [[l0, k0], [l1, k0], [l0, k1], [l1, k1]]) y = Math.min(y, world.heightAt(p.x + ox * c + oz * sn, p.z - ox * sn + oz * c));
      const info = placeModel(world, m, MODELS[id], { x: p.x, y, z: p.z, rot, w: m.w, d: m.d }, new RNG(Math.round(p.x * 3 + p.z * 7)), { ...ctx, group: groupOf(p.x, p.z) });
      world.landmarks[key] = info;
    }
  }

  // ---- buildings -----------------------------------------------------------------------
  await progress?.stage('buildings');
  const built = new Map();
  let full = 0, simple = 0;
  const schools = map.campus ? B.filter((b) => { const k = campusBuilding(b); return k && k !== 'drop'; }).map((b) => b.pts) : [];
  let bi = 0;
  for (const b of B) {
    if (tick) await tick(bi++, B.length);
    const d0 = Math.hypot(b.cx, b.cz);
    if (d0 > R.block && !story.has(b)) continue;
    if (b.area < 12 || underModel.has(b)) continue;
    // the school campus: the high school has its own builder; old outlines are dropped
    const campusKind = map.campus ? campusBuilding(b) : null;
    if (campusKind === 'drop' || (!campusKind && schools.length && onSchool(b, schools))) continue;
    if (campusKind && campusKind !== 'drop') { buildSchoolBuilding(world, b, { ...ctx, group: groupOf(b.cx, b.cz) }, campusKind); simple++; continue; }
    const rot = Math.PI / 2 - b.face;                    // the front (local +z) points at the street
    const y = Math.min(world.heightAt(b.cx, b.cz), world.heightAt(b.cx + 3, b.cz), world.heightAt(b.cx - 3, b.cz), world.heightAt(b.cx, b.cz + 3), world.heightAt(b.cx, b.cz - 3));
    const brng = new RNG(Math.round(b.cx * 7 + b.cz * 13));
    // A house that's a plain box gets the full house (porch, door, lit rooms); one whose
    // real outline is an L or a T goes up on that outline instead (story houses always
    // get the full house).
    const boxy = !b.pts || b.area / Math.max(1, b.w * b.d) > 0.78;
    if ((houseLike(b) && b.area > 60 && (d0 < R.house || story.has(b)) && (boxy || story.has(b) || b.pts)) || modelFor.has(b)) {
      const w = Math.min(16, Math.max(7, b.w)), dd = Math.min(13, Math.max(6.5, b.d));
      // storeys: from the lidar's eave height where there is one (2016 survey)
      const stories = b.eave > 0 ? (b.eave > 4.7 ? 2 : 1) : b.h > 6.8 ? 2 : b.h > 0 ? 1 : undefined;
      // on its real outline, wings, roof and driveway (builders/house2.js); the old box
      // house only where there's no outline
      const hctx = { ...ctx, group: groupOf(b.cx, b.cz) };
      const mid = modelFor.get(b), mb = mid && bakeOf(mid);
      let ym = y;
      // a model stands on the lowest ground under it (its slab hides the slope); one you
      // go into stands on the highest, so the ground never pokes up through its floor
      const enter = mb && MODELS[mid].enter;
      if (mb && b.pts) for (const [px, pz] of b.pts) ym = enter ? Math.max(ym, world.heightAt(px, pz)) : Math.min(ym, world.heightAt(px, pz));
      const info = mb
        ? placeModel(world, mb, MODELS[mid], { x: b.cx, y: ym, z: b.cz, rot, ...frameSize(b, rot) }, brng, hctx)
        : b.pts
        ? buildHouse2(world.cell(b.cx, b.cz), brng, { x: b.cx, y, z: b.cz, rot, pts: b.pts, eave: b.eave, ridge: b.ridge, roof: b.roof, roofc: b.roofc, dx: b.dx, dz: b.dz, stories }, hctx)
        : buildHouse(world.cell(b.cx, b.cz), brng, { x: b.cx, y, z: b.cz, rot, w, d: dd - 2.1, stories }, hctx);
      info.map = b;
      if (mb) info.modelId = mid;
      world.houses.push(info);
      built.set(b, info);
      world.addPlatform(info.porchBox.cx, info.porchBox.cz, info.porchBox.sx, info.porchBox.sz, info.porchBox.top, rot);
      world.addPlatform(info.stepBox.cx, info.stepBox.cz, info.stepBox.sx, info.stepBox.sz, info.stepBox.top, rot);
      // The mailbox and the bins go where they really are: at the end of the house's
      // driveway, by the street (import.mjs finds the driveway in the aerial photos).
      // A house with no driveway found gets its mailbox at the curb in front of it and
      // no bins (better none than in the wrong yard).
      const curbAt = (x, z) => {
        const n = map.nearestRoad(x, z, { kinds: ['street', 'main'] }, near);
        if (!n.road || n.d > 60) return null;
        let nx = -n.tz, nz = n.tx;
        if ((b.cx - n.x) * nx + (b.cz - n.z) * nz < 0) { nx = -nx; nz = -nz; }
        return { x: n.x, z: n.z, tx: n.tx, tz: n.tz, nx, nz, half: n.road.half };
      };
      if (b.dx || b.dz) {
        const c = curbAt(b.dx, b.dz);
        if (c) {
          const side = brng.chance(0.5) ? 1 : -1, off = c.half + 0.9;
          const mx = c.x + c.nx * off + c.tx * side * 2.6, mz = c.z + c.nz * off + c.tz * side * 2.6;
          buildMailbox(world.cell(mx, mz), { x: mx, y: world.heightAt(mx, mz), z: mz, rot: Math.atan2(c.nx, c.nz) }, ctx);
          if (brng.chance(0.55)) {           // trash day for about half the street
            for (let k = 0; k < (brng.chance(0.4) ? 2 : 1); k++) {
              const tx = c.x + c.nx * (off + 0.4) - c.tx * side * (2.4 + k * 0.85), tz = c.z + c.nz * (off + 0.4) - c.tz * side * (2.4 + k * 0.85);
              buildTrashCan(world.cell(tx, tz), { x: tx, y: world.heightAt(tx, tz), z: tz }, ctx);
            }
          }
        }
      } else if (b.street > 0) {
        const c = curbAt(b.cx, b.cz);
        if (c) {
          const off = c.half + 0.9, mx = c.x + c.nx * off, mz = c.z + c.nz * off;
          buildMailbox(world.cell(mx, mz), { x: mx, y: world.heightAt(mx, mz), z: mz, rot: Math.atan2(c.nx, c.nz) }, ctx);
        }
      }
      full++;
    } else if (b.pts) {
      // on its real outline, at its real height (import.mjs: eave and ridge from the lidar)
      const big = b.area > 420 || (b.use && !['house', 'residential', 'detached', 'yes', 'garage', 'shed'].includes(b.use));
      const shed = b.area < 45 || b.use === 'garage' || b.use === 'shed';
      let yb = y;
      for (const [px, pz] of b.pts) yb = Math.min(yb, world.heightAt(px, pz));
      const eave = b.eave > 0 ? Math.max(2.2, b.eave - 0.4) : b.h > 0 ? b.h * 0.8 : big ? brng.float(4.5, 7) : shed ? 2.6 : brng.chance(0.35) ? 5.2 : 2.9;
      const ridge = b.ridge > 0 ? Math.max(eave, b.ridge - 0.4) : b.h > 0 ? b.h : big ? eave : eave + Math.min(b.w, b.d) * 0.3;
      const school = b.use === 'school';
      buildFootprint(world.cell(b.cx, b.cz), brng, {
        pts: b.pts, y: yb, eave, ridge, rect: { cx: b.cx, cz: b.cz, w: b.w, d: b.d, rot },
        wall: big ? brng.pick(COMMERCIAL) : brng.pick(SIDING), wallSurf: big ? SURF.brick : SURF.siding,
        roof: big && ridge - eave < 1.3 ? '#3b3b3d' : brng.pick(ROOF), base: '#4f4d48',
        windows: !shed && d0 < R.small, spacing: school ? 2.4 : big ? 4.5 : 3.4, winW: school ? 1.8 : 1.1,
        // schools, stores, churches and offices are shut for the night (owner, 2026-12-06):
        // only homes have lights on
        lit: big ? 0 : 0.35, glow: GLOW,
      }, ctx);
      simple++;
    } else {
      const big = b.area > 420 || (b.use && !['house', 'residential', 'detached', 'yes', 'garage', 'shed'].includes(b.use));
      const shed = b.area < 45 || b.use === 'garage' || b.use === 'shed';
      const h = b.h > 0 ? b.h : big ? brng.float(4.5, 7) : shed ? 2.6 : brng.chance(0.35) ? 5.6 : 3.1;
      buildBlock(world.cell(b.cx, b.cz), brng, { x: b.cx, y, z: b.cz, rot, w: Math.max(2.5, b.w), d: Math.max(2.5, b.d), h, flat: big, windows: !shed && d0 < R.small }, ctx);
      simple++;
    }
  }

  // ---- street lamps and power lines ------------------------------------------------------
  await progress?.stage('lamps');
  let lamps = 0, li = 0;
  for (const r of map.roads) {
    if (tick) await tick(li++, map.roads.length);
    if (r.kind !== 'street' && r.kind !== 'main') continue;
    const d0 = reach(r);
    if (d0 > Math.max(R.lamps, R.poles)) continue;
    let carry = 18, anchors = [], poleCarry = 6, k = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.5) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len;
      for (let s = 0; s < len; s++) {
        const x = ax + tx * s, z = az + tz * s;
        const dc = Math.hypot(x, z);
        carry -= 1; poleCarry -= 1;
        if (carry <= 0 && dc < R.lamps && isDeveloped(map.coverAt(x, z))) {
          // lamps on the right, arm out over the street; none in an intersection
          const lx = x - tz * (r.half + 1.1), lz = z + tx * (r.half + 1.1);
          if (map.nearestRoad(lx, lz, { exclude: r, kinds: ['street', 'main', 'highway'] }, near).d > 6) {
            buildStreetLamp(world.cell(lx, lz), { x: lx, y: world.heightAt(lx, lz), z: lz, dx: tz, dz: -tx }, { ...ctx, group: groupOf(lx, lz) });
            lamps++;
            carry = 88 + rng.float(-8, 10);     // the village has few street lights
          } else carry = 6;
        }
        if (poleCarry <= 0 && dc < R.poles) {
          const px = x + tz * (r.half + 2.2), pz = z - tx * (r.half + 2.2);
          if (map.nearestRoad(px, pz, { exclude: r, kinds: ['street', 'main', 'highway'] }, near).d > 4) {
            anchors.push(buildPowerPole(world.cell(px, pz), { x: px, y: world.heightAt(px, pz), z: pz, dx: tx, dz: tz, transformer: k++ % 4 === 2 }, ctx));
            poleCarry = 40 + rng.float(-3, 4);
          } else poleCarry = 5;
        }
      }
    }
    if (anchors.length > 1) {
      const wires = buildWires(anchors, world.lineMat);
      world.scene.add(wires);
      world.addCullable(wires, world.viewDist);
    }
  }

  // ---- the woods, by kind ---------------------------------------------------------------
  await progress?.stage('trees');
  const occupied = (x, z, r) => {
    if (map.campus && campusClear(x, z)) return true;
    if (map.buildingAt(x, z, r)) return true;
    let hit = false;
    world.colliders.query(x - r, x + r, z - r, z + r, (s) => {
      if (hit) return;
      if (s.type === 'box') {
        let px = x, pz = z;
        if (s.rot) { const dx = x - s.rot.cx, dz = z - s.rot.cz; px = dx * s.rot.c - dz * s.rot.s; pz = dx * s.rot.s + dz * s.rot.c; }
        hit = px > s.minX - r && px < s.maxX + r && pz > s.minZ - r && pz < s.maxZ + r;
      } else hit = Math.hypot(x - s.x, z - s.z) < s.r + r;
    });
    return hit;
  };
  const TR = Math.max(700, (game.settings.get('forestDistance') ?? 600) + 160), step = 6;
  let trees = 0, realTrees = 0;

  // The kind of tree for a spot: from its land-cover class (hardwoods bare in December,
  // pines and spruce full), with each variant's own height so a measured tree can be
  // scaled to its real height.
  const BASE = { pine_0: 13, pine_1: 15.5, pine_2: 18, pine_3: 20.5, bare_a: 13, bare_b: 10, bare_c: 16, snag: 11, yard_pine: 11 };
  const kindFor = (c, h) => {
    const pine = () => `pine_${Math.min(3, Math.max(0, Math.round((h - 13) / 2.5)))}`;
    const bare = () => (h < 11.5 ? 'bare_b' : h < 14.5 ? rng.pick(['bare_a', 'bare_b']) : rng.pick(['bare_a', 'bare_c']));
    if (c === 42) return rng.chance(0.08) ? bare() : pine();
    if (c === 43) return rng.chance(0.5) ? pine() : bare();
    if (c === 90) return rng.chance(0.15) ? 'snag' : rng.chance(0.3) ? pine() : bare();
    if (c === 41) return rng.chance(0.12) ? pine() : bare();
    if (c >= 21 && c <= 24) return rng.chance(0.2) ? (h < 14 ? 'yard_pine' : pine()) : bare();
    return rng.chance(0.15) ? pine() : bare();
  };
  // The lidar was flown leaf-off: pines and hemlocks stop most pulses, bare hardwoods few.
  const kindByLidar = (ev, c, h) => {
    if (ev >= 0.8) return h < 12 && (c >= 21 && c <= 24) ? 'yard_pine' : `pine_${Math.min(3, Math.max(0, Math.round((h - 13) / 2.5)))}`;
    if (c === 90 && rng.chance(0.1)) return 'snag';
    return h < 11.5 ? 'bare_b' : h < 14.5 ? rng.pick(['bare_a', 'bare_b']) : rng.pick(['bare_a', 'bare_c']);
  };
  const plant = (id, x, z, h) => {
    const sc = Math.min(2.1, Math.max(0.35, h / BASE[id]));
    world.place(id, x, world.heightAt(x, z) - 0.2, z, rng.float(0, 6.28), sc, rng.float(0.8, 1.15));
    trees++;
  };

  // The core: every measured crown where it really stands, at its real height, then the
  // smaller trees under the measured canopy (no free data places those one by one, so
  // they're seeded, but only where the canopy really is and never taller than it).
  const real = map.trees;
  const trunks = new Map();                 // 4 m buckets of the measured trunks
  const tkey = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  const nearTrunk = (x, z, r) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = trunks.get(`${Math.floor(x / 4) + a},${Math.floor(z / 4) + b}`);
      if (l) for (let k = 0; k < l.length; k += 2) if (Math.hypot(l[k] - x, l[k + 1] - z) < r) return true;
    }
    return false;
  };
  if (real) {
    for (let i = 0; i < real.n; i++) {
      if (tick && (i & 255) === 0) await tick(i, real.n * 2);
      const x = real.x[i] / 10, z = real.z[i] / 10, h = real.h[i] / 4;
      if (Math.hypot(x, z) > TR) continue;
      if (occupied(x, z, 0.8)) continue;
      plant(real.e && real.e[i] < 255 ? kindByLidar(real.e[i] / 254, map.coverAt(x, z), h) : kindFor(map.coverAt(x, z), h), x, z, h);
      const k = tkey(x, z);
      let l = trunks.get(k);
      if (!l) trunks.set(k, (l = []));
      l.push(x, z);
      realTrees++;
    }
    for (let gz = -TR; gz < TR; gz += 4) {
      for (let gx = -TR; gx < TR; gx += 4) {
        const x = gx + rng.float(-1.8, 1.8), z = gz + rng.float(-1.8, 1.8);
        if (Math.hypot(x, z) > TR) continue;
        const cv = map.canopyAt(x, z);
        if (cv < 0) continue;
        if (cv < 5) {                                   // low canopy: brush and young trees
          if (cv < 2 || !rng.chance(0.18)) continue;
          if (map.nearestRoad(x, z, {}, near).d < 1.5 || occupied(x, z, 1.5)) continue;
          if (rng.chance(0.75)) world.place(rng.pick(['shrub', 'shrub_b']), x, world.heightAt(x, z) - 0.1, z, rng.float(0, 6.28), rng.float(0.7, 1.2), 1);
          else plant('bare_b', x, z, Math.max(4, cv + rng.float(0, 2)));
          continue;
        }
        if (!rng.chance((real.e ? 0.16 : 0.42) * FILL)) continue;   // with the lidar, only young understory
        if (nearTrunk(x, z, 2.6)) continue;
        if (map.nearestRoad(x, z, {}, near).d < 1.5 || occupied(x, z, 1.2)) continue;
        plant(kindFor(map.coverAt(x, z), cv), x, z, cv * (real.e ? rng.float(0.25, 0.5) : rng.float(0.45, 0.85)));
      }
    }
  }
  const inCore = (x, z) => real && map.canopyAt(x, z) >= 0;

  for (let gz = -TR; gz < TR; gz += step) {
    if (tick) await tick(real ? real.n + (gz + TR) / (2 * TR) * real.n : (gz + TR) / (2 * TR), real ? real.n * 2 : 1);
    for (let gx = -TR; gx < TR; gx += step) {
      const x = gx + rng.float(-2.6, 2.6), z = gz + rng.float(-2.6, 2.6);
      if (Math.hypot(x, z) > TR || inCore(x, z)) continue;
      const c = map.coverAt(x, z);
      const patch = 0.6 + fbm2(x * 0.012, z * 0.012, 3) * 0.8;      // clearings and thickets
      let density, pick;
      if (c === 41) { density = 0.55; pick = () => (rng.chance(0.12) ? `pine_${rng.int(0, 3)}` : rng.pick(['bare_a', 'bare_b', 'bare_c', 'bare_c'])); }
      else if (c === 42) { density = 0.6; pick = () => (rng.chance(0.06) ? 'bare_c' : `pine_${rng.int(0, 3)}`); }
      else if (c === 43) { density = 0.58; pick = () => (rng.chance(0.5) ? `pine_${rng.int(0, 3)}` : rng.pick(['bare_a', 'bare_c'])); }
      else if (c === 90) { density = 0.48; pick = () => (rng.chance(0.18) ? 'snag' : rng.chance(0.35) ? `pine_${rng.int(0, 2)}` : rng.pick(['bare_b', 'bare_a'])); }
      else if (c === 52 || c === 95) { density = 0.22; pick = () => (rng.chance(0.7) ? rng.pick(['shrub', 'shrub_b']) : 'bare_b'); }
      else if (c === 21 || c === 22) { density = 0.16; pick = () => rng.pick(['bare_a', 'bare_c', 'yard_pine', 'shrub', 'bare_b']); }
      else if (c === 23) { density = 0.05; pick = () => rng.pick(['bare_a', 'bare_c', 'yard_pine']); }
      else if (c === 71 || c === 81 || c === 82) { density = 0.012; pick = () => rng.pick(['bare_c', 'shrub_b']); }
      else continue;
      if (rng.next() > density * patch) continue;
      if (map.waterAt(x, z) > 0.2) continue;
      if (map.nearestRoad(x, z, {}, near).d < (isForest(c) ? 1.5 : 3)) continue;
      if (occupied(x, z, isForest(c) ? 1.2 : 3.5)) continue;
      const id = pick();
      world.place(id, x, world.heightAt(x, z) - 0.2, z, rng.float(0, 6.28), rng.float(0.75, 1.3), rng.float(0.75, 1.15));
      trees++;
    }
  }

  // ---- landmarks for the story --------------------------------------------------------
  await progress?.stage('landmarks');
  const home = built.get(homeB), walt = built.get(waltB), ruth = built.get(ruthB);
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
  // the home's street, for the title's passing cars
  const st = map.nearestRoad(home.porch.x, home.porch.z, { kinds: ['street', 'main'], radius: 2 }, {});
  world.landmarks.street = st.road ? { x: st.x, z: st.z, tx: st.tx, tz: st.tz, half: st.road.half, name: st.road.street } : null;

  ruth.forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), ruth.rot);
  if (!ruth.porchLamp) {
    ruth.porchLamp = ctx.lights.addLamp({
      position: ruth.door.clone().addScaledVector(ruth.forward, -0.4).setY(ruth.porchBox.top + 2.05),
      color: LAMP_COLOR.porch, intensity: 3.2, range: 8, outer: null, cone: false, halo: 0.45, kind: 'porch', group: groupOf(ruth.porch.x, ruth.porch.z),
    });
  }
  world.landmarks.ruth = ruth;
  // The transformer by Ruth's, on the street side.
  const rs = map.nearestRoad(ruth.porch.x, ruth.porch.z, { kinds: ['street', 'main'] }, {});
  const toR = new THREE.Vector2(ruth.porch.x - rs.x, ruth.porch.z - rs.z).normalize();
  const tx = rs.x + toR.x * (rs.road.half + 3) + rs.tx * 8, tz = rs.z + toR.y * (rs.road.half + 3) + rs.tz * 8;
  buildTransformer(world.cell(tx, tz), { x: tx, y: world.heightAt(tx, tz), z: tz, rot: Math.atan2(toR.x, toR.y) }, ctx);
  world.landmarks.transformer = new THREE.Vector3(tx, world.heightAt(tx, tz), tz);

  // The barricade where 5th Ave ends, past Ruth's (north).
  const fifth = map.roads.filter((r) => r.street === '5th Avenue' && r.kind === 'street').sort((a, b) => b.pts.length - a.pts.length)[0];
  if (fifth) {
    const end = fifth.pts.reduce((a, p) => (p[1] < a[1] ? p : a));
    const nb = map.nearestRoad(end[0], end[1] + 6, { exclude: null, kinds: ['street'] }, {});
    const bx = end[0] + (nb.tx ?? 0) * 0, bz = end[1] + 8;
    const by = world.heightAt(bx, bz);
    const bb = world.cell(bx, bz);
    bb.paint('#3a3128', SURF.planks, 0);
    for (const px of [-3, 3]) bb.block(bx + px, by - 0.2, bz, 0.15, 1.4, 0.15);
    for (let i = 0; i < 8; i++) {
      bb.paint(i % 2 ? '#d8d4c8' : '#8a2a1e', SURF.plain, 0.04);
      bb.box(bx - 3 + 0.75 * i + 0.375, by + 1.0, bz, 0.75, 0.3, 0.06);
    }
    world.colliders.addBox(bx, bz, 7, 0.4, by - 1, by + 2, 'barricade');
  }

  // The village keeps the town look (the zone the story's atmosphere switches use).
  world.zones.add({ id: 'alder_town', minX: -1500, maxX: 1300, minZ: -1400, maxZ: 1200, atmosphere: 'alder_fog', priority: 1 });

  // The school campus: fields, fences, lots, lot lights, buses (regions/campus.js)
  buildCampus(world, { ...ctx, group: groupOf(-400, -150) }, map.campus);

  world.mapStats = { houses: full, buildings: simple, lamps, trees, realTrees, tier };
  console.info('[fruitport] built', world.mapStats);
}
