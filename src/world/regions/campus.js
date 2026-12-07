import * as THREE from 'three';
import { RNG } from '../../core/rng.js';
import { SURF } from '../../render/GeometryBuilder.js';
import { buildHighSchool, buildBusGarage, buildElementary, buildMiddleSchool } from '../builders/school.js';
import { FRONT_PLAZA, LOOP_NORTH_WALK, FRONT_BEDS, SOUTH_LOT } from './campusTrace.js';
import { ELEM_PITS, ELEM_GAGA, ELEM_PAD, ELEM_FENCE, ELEM_WALKS } from './campusTrace.js';
import { FRONT_PAVE, FRONT_ISLANDS, FRONT_WALK, FRONT_AISLES, FRONT_LOT_NORTH, STADIUM, BACK_FENCE, ELEM_PLAY, HS_DOORS } from './campusTrace.js';
import { buildCar } from '../builders/props.js';
import {
  buildChainFence, buildSchoolBus, buildBleachers, buildGoalpost, buildSoccerGoal,
  buildTennisNet, buildDugout, buildLotLight, buildSnowPile, buildYoungTree,
  buildPlayStructure, buildSwingSet,
} from '../builders/campus_props.js';

// The school campus along Pontaluna Rd and 6th Ave (docs/world/SCHOOLS.md): Wren
// Hollow High, the stadium, the bus garage, the ball fields between the high school
// and the middle school, the tennis courts and the soccer field.
//
// From the map: the buildings (map.json, like every building), and the pitches, lots,
// aisles, fences and bleachers (campus.json, tools/map/campus.mjs, OpenStreetMap).
// From the 2022 aerial (placed by hand here): the long row of buses by the stadium,
// the containers by the garage, the island in the drop-off loop.
//
// Winter: the fields are under snow, the lots are plowed into piles at the ends of
// the rows, a few cars are left overnight, and the lot lights are on (the building is
// dark: night-closed-buildings).

// The high school's real outline in map.json, and the outlines to drop: the old
// school's footprint (demolished; the front lot is there now) and a duplicate outline
// of the new building.
const HS = { cx: -260, cz: -95, area: 15511 };
const DROP = [{ cx: -184, cz: -59, area: 2558 }, { cx: -246, cz: -81, area: 16206 }];
// the bus garage: OSM's outline (with a height) is built; the lidar duplicate goes
const GARAGE = { cx: -633, cz: -54, area: 1739 };
// Edgewood Elementary: its long main building and the west classroom wing
const ELEM = { cx: -325, cz: -327, area: 7292 }, ELEM_WEST = { cx: -412, cz: -325, area: 1963 };
// the middle school, west along Pontaluna
const MIDDLE = { cx: -845, cz: -263, area: 11164 };
const same = (b, k) => Math.abs(b.cx - k.cx) < 4 && Math.abs(b.cz - k.cz) < 4 && Math.abs(b.area - k.area) < k.area * 0.05;

// 'hs' for the high school, 'drop' for an outline that isn't there any more, else null
export function campusBuilding(b) {
  if (same(b, HS)) return 'hs';
  if (same(b, ELEM)) return 'elem';
  if (same(b, MIDDLE)) return 'middle';
  if (same(b, ELEM_WEST)) return 'elem_west';
  if (Math.hypot(b.cx - GARAGE.cx, b.cz - GARAGE.cz) < 5 && Math.abs(b.area - GARAGE.area) < 120) return b.h > 0 ? 'garage' : 'drop';
  for (const k of DROP) if (same(b, k)) return 'drop';
  return null;
}

// Small footprints (the 2016-era import, src 1) standing on or against a school's
// outline: old portables and pieces of the demolished building that the aerial shows
// as school roof or lot now. schools: the outlines campusBuilding() kept.
export function onSchool(b, schools) {
  if (b.src !== 1 || b.area > 600) return false;
  for (const p of schools) {
    if (inside(p, b.cx, b.cz)) return true;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, az] = p[j], [bx, bz] = p[i], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((b.cx - ax) * dx + (b.cz - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(b.cx - ax - dx * t, b.cz - az - dz * t) < 10) return true;
    }
  }
  return false;
}

export function buildSchoolBuilding(world, b, ctx, kind = 'hs') {
  let y = Infinity;
  for (const [px, pz] of b.pts) y = Math.min(y, world.heightAt(px, pz));
  if (kind === 'garage') buildBusGarage(world.cell(b.cx, b.cz), b.pts, y, ctx);
  else if (kind === 'middle') buildMiddleSchool(world.cell(b.cx, b.cz), b.pts, y, new RNG(360), ctx);
  else if (kind === 'elem' || kind === 'elem_west') buildElementary(world.cell(b.cx, b.cz), b.pts, y, new RNG(kind === 'elem' ? 358 : 359), ctx, kind === 'elem' ? 'main' : 'west');
  else buildHighSchool(world.cell(b.cx, b.cz), b.pts, y, new RNG(357), { ...ctx, H: (x, z) => world.heightAt(x, z), doors: HS_DOORS });
}

function inside(pts, x, z) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// Principal axes of a polygon: centre, long axis (unit), length and width along them
function axes(pts) {
  let cx = 0, cz = 0;
  for (const [x, z] of pts) { cx += x; cz += z; }
  cx /= pts.length; cz /= pts.length;
  let xx = 0, xz = 0, zz = 0;
  for (const [x, z] of pts) { xx += (x - cx) ** 2; xz += (x - cx) * (z - cz); zz += (z - cz) ** 2; }
  const a = 0.5 * Math.atan2(2 * xz, xx - zz), ux = Math.cos(a), uz = Math.sin(a);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of pts) {
    const u = (x - cx) * ux + (z - cz) * uz, v = -(x - cx) * uz + (z - cz) * ux;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
  return { cx: cx + ux * mu - uz * mv, cz: cz + uz * mu + ux * mv, ux, uz, len: u1 - u0, wid: v1 - v0 };
}

// A ball field drawn as a fan: home plate is the corner where the two longest
// straight edges (the foul lines) meet.
function homePlate(pts) {
  const n = pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1] ? pts.length - 1 : pts.length;
  let best = null;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]);
    const cos = ((a[0] - p[0]) * (c[0] - p[0]) + (a[1] - p[1]) * (c[1] - p[1])) / (la * lc || 1);
    const score = Math.min(la, lc) - Math.abs(cos) * 40;
    if (!best || score > best.score) best = { score, p, a: [(a[0] - p[0]) / la, (a[1] - p[1]) / la], c: [(c[0] - p[0]) / lc, (c[1] - p[1]) / lc], la, lc };
  }
  return best;
}

export function buildCampus(world, ctx, campus) {
  if (!campus) return;
  const H = (x, z) => world.heightAt(x, z);
  const rng = new RNG(4206);
  const cell = (x, z) => world.cell(x, z);
  const lots = campus.parking.map((p) => p.pts);
  // the front lot (traced): inside the paved outline, south of the loop road, off the
  // diagonal walk and clear of the planted islands
  const [w0, w1] = FRONT_WALK, wl = Math.hypot(w1[0] - w0[0], w1[1] - w0[1]);
  const offWalk = (x, z) => Math.abs(((x - w0[0]) * (w1[1] - w0[1]) - (z - w0[1]) * (w1[0] - w0[0])) / wl) > 2.6;
  const offIsland = (x, z) => FRONT_ISLANDS.every(([cx, cz, a, b]) => ((x - cx) / (a + 0.8)) ** 2 + ((z - cz) / (b + 0.8)) ** 2 > 1);
  const inFront = (x, z) => z > FRONT_LOT_NORTH && inside(FRONT_PAVE, x, z) && !inside(FRONT_PLAZA, x, z) && offWalk(x, z) && offIsland(x, z);
  // A raised flat slab on an outline (plaza, walk, bed): its top follows the ground at
  // each corner, lift metres up, with a curb face on every edge.
  const slab = (poly, color, lift, surf = SURF.concrete, curb = color) => {
    const c = poly.map(([x, z]) => new THREE.Vector2(x, z));
    if (THREE.ShapeUtils.area(c) < 0) c.reverse();
    const b = cell(poly[0][0], poly[0][1]), Y = (p) => H(p.x, p.y) + lift;
    b.paint(color, surf, 0);
    // the top follows the ground: each triangle halved across its longest edge until
    // every edge is under 3 m (the curb below is cut at the same 3 m, near enough)
    const top = (A, B2, C, depth) => {
      const lab = Math.hypot(A.x - B2.x, A.y - B2.y), lbc = Math.hypot(B2.x - C.x, B2.y - C.y), lca = Math.hypot(C.x - A.x, C.y - A.y);
      const lmax = Math.max(lab, lbc, lca);
      if (depth < 16 && lmax > 3) {
        if (lab === lmax) { const m = new THREE.Vector2().addVectors(A, B2).multiplyScalar(0.5); top(A, m, C, depth + 1); top(m, B2, C, depth + 1); }
        else if (lbc === lmax) { const m = new THREE.Vector2().addVectors(B2, C).multiplyScalar(0.5); top(A, B2, m, depth + 1); top(A, m, C, depth + 1); }
        else { const m = new THREE.Vector2().addVectors(C, A).multiplyScalar(0.5); top(A, B2, m, depth + 1); top(m, B2, C, depth + 1); }
        return;
      }
      b.quadOut([A.x, Y(A), A.y], [B2.x, Y(B2), B2.y], [C.x, Y(C), C.y], [C.x, Y(C), C.y], [0, 1, 0]);
    };
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(c, [])) top(c[i], c[j], c[k], 0);
    b.paint(curb, SURF.concrete, 0);
    for (let i = 0; i < c.length; i++) {
      const A = c[i], B2 = c[(i + 1) % c.length], ex = B2.x - A.x, ez = B2.y - A.y, l = Math.hypot(ex, ez) || 1;
      // in pieces of 3 m or less, so the curb keeps to the ground (and meets the split top)
      const n = Math.max(1, Math.ceil(l / 3) ), P = (t) => new THREE.Vector2(A.x + ex * t, A.y + ez * t);
      for (let s = 0; s < n; s++) {
        const p = P(s / n), q = P((s + 1) / n);
        b.quadOut([p.x, Y(p) - lift - 0.15, p.y], [q.x, Y(q) - lift - 0.15, q.y], [q.x, Y(q), q.y], [p.x, Y(p), p.y], [ez / l, 0, -ex / l]);
      }
    }
  };
  const inLot = (x, z) => lots.some((p) => inside(p, x, z)) || inFront(x, z) || (inside(SOUTH_LOT, x, z) && offIsland(x, z) && !(x < -273.5 && z > 8.2));   // (the grass corner west of the last row: UNPAVE)

  // ---- fences from the map
  for (const f of campus.fences) buildChainFence(cell(f.pts[0][0], f.pts[0][1]), f.pts, 1.8, ctx, H);
  for (let i = 0; i + 1 < BACK_FENCE.length; i++) {
    const [a, c] = [BACK_FENCE[i], BACK_FENCE[i + 1]];
    buildChainFence(cell((a[0] + c[0]) / 2, (a[1] + c[1]) / 2), [a, c], 1.2, ctx, H);
  }

  // ---- the Edgewood Elementary playground
  for (const p of ELEM_PLAY) {
    const y = H(p.x, p.z);
    if (p.kind === 'structure') buildPlayStructure(cell(p.x, p.z), p.x, y, p.z, p.rot, ctx, rng);
    else buildSwingSet(cell(p.x, p.z), p.x, y, p.z, Math.PI / 2, ctx);
  }
  // the wood-chip beds: a timber edge standing a hand's height out of the snow
  for (const [cx, cz, ax, az] of ELEM_PITS) {
    const pb = cell(cx, cz), N = 28;
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2, c = Math.cos((a0 + a1) / 2), s = Math.sin((a0 + a1) / 2);
      const x0 = cx + Math.cos(a0) * ax, z0 = cz + Math.sin(a0) * az, x1 = cx + Math.cos(a1) * ax, z1 = cz + Math.sin(a1) * az;
      const y0 = H(x0, z0), y1 = H(x1, z1);
      pb.paint('#4e3d2c', SURF.plain, 0);
      pb.quadOut([x0, y0 - 0.05, z0], [x1, y1 - 0.05, z1], [x1, y1 + 0.2, z1], [x0, y0 + 0.2, z0], [c, 0, s]);
      pb.quadOut([x1 - c * 0.12, y1 - 0.05, z1 - s * 0.12], [x0 - c * 0.12, y0 - 0.05, z0 - s * 0.12], [x0 - c * 0.12, y0 + 0.2, z0 - s * 0.12], [x1 - c * 0.12, y1 + 0.2, z1 - s * 0.12], [-c, 0, -s]);
      pb.paint('#d9e0e8', SURF.snow, 0);
      pb.quadOut([x0, y0 + 0.2, z0], [x1, y1 + 0.2, z1], [x1 - c * 0.12, y1 + 0.2, z1 - s * 0.12], [x0 - c * 0.12, y0 + 0.2, z0 - s * 0.12], [0, 1, 0]);
    }
  }
  // the gaga pit: an eight-sided timber wall, knee high
  {
    const [gx, gz, r] = ELEM_GAGA, gb = cell(gx, gz);
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
      const x0 = gx + Math.cos(a0) * r, z0 = gz + Math.sin(a0) * r, x1 = gx + Math.cos(a1) * r, z1 = gz + Math.sin(a1) * r;
      const y0 = H(x0, z0), y1 = H(x1, z1), am = (a0 + a1) / 2, c = Math.cos(am), s = Math.sin(am);
      gb.paint('#6a5238', SURF.plain, 0);
      gb.quadOut([x0, y0 - 0.1, z0], [x1, y1 - 0.1, z1], [x1, y1 + 0.75, z1], [x0, y0 + 0.75, z0], [c, 0, s]);
      gb.quadOut([x1, y1 - 0.1, z1], [x0, y0 - 0.1, z0], [x0, y0 + 0.75, z0], [x1, y1 + 0.75, z1], [-c, 0, -s]);
      gb.paint('#e6ebf1', SURF.snow, 0);
      gb.quadOut([x0, y0 + 0.75, z0], [x1, y1 + 0.75, z1], [x1 - c * 0.06, y1 + 0.75, z1 - s * 0.06], [x0 - c * 0.06, y0 + 0.75, z0 - s * 0.06], [0, 1, 0]);
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      ctx.colliders.addOBox(mx, mz, Math.hypot(x1 - x0, z1 - z0), 0.1, Math.atan2(-(z1 - z0), x1 - x0), H(mx, mz) - 0.5, H(mx, mz) + 0.75, 'fence');
    }
  }
  // the concrete pad by the playground shed, kept shovelled (the basketball court west
  // of it is OSM's pitch, built with the pitches below)
  {
    const [x0, z0, x1, z1] = ELEM_PAD;
    slab([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], '#c4c2bb', 0.08);
  }
  for (const r of ELEM_WALKS) {
    const [[ax, az], [bx, bz]] = r.pts;
    slab([[ax - r.w / 2, az], [ax + r.w / 2, az], [bx + r.w / 2, bz], [bx - r.w / 2, bz]], '#c4c2bb', 0.08);
  }
  {
    // in ~30 m pieces, each in its own cell
    const [[ax, az], [bx, bz]] = ELEM_FENCE, n = Math.ceil(Math.hypot(bx - ax, bz - az) / 30);
    for (let k = 0; k < n; k++) {
      const p = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n], q = [ax + ((bx - ax) * (k + 1)) / n, az + ((bz - az) * (k + 1)) / n];
      buildChainFence(cell((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), [p, q], 1.2, ctx, H);
    }
  }

  // ---- pitches
  for (const p of campus.pitches) {
    const A = axes(p.pts), b = cell(A.cx, A.cz), y = H(A.cx, A.cz);
    if (p.sport === 'baseball' || p.sport === 'softball') {
      const hp = homePlate(p.pts);
      const [hx, hz] = hp.p;
      // bisector: from home plate out to centre field
      let bx = hp.a[0] + hp.c[0], bz = hp.a[1] + hp.c[1];
      const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
      // the backstop: a tall curved screen behind home
      const R0 = p.sport === 'baseball' ? 18 : 14, back = [];
      for (let k = 0; k <= 8; k++) {
        const a = Math.atan2(-bz, -bx) + (k / 8 - 0.5) * 2.1;
        back.push([hx + Math.cos(a) * R0, hz + Math.sin(a) * R0]);
      }
      buildChainFence(b, back, 6, ctx, H);
      // low fences down the lines from the backstop ends, then the outfield fence
      const foul = Math.min(hp.la, hp.lc);
      for (const d of [hp.a, hp.c]) {
        // out of the field: the perpendicular to the line that points away from centre field
        let nx = d[1], nz = -d[0];
        if (nx * bx + nz * bz > 0) { nx = -nx; nz = -nz; }
        // a low fence from the backstop's end, 9 m outside the line, to the outfield
        const ex = back.reduce((m, q) => ((q[0] - hx) * nx + (q[1] - hz) * nz > (m[0] - hx) * nx + (m[1] - hz) * nz ? q : m), back[0]);
        buildChainFence(b, [ex, [hx + d[0] * foul + nx * 9, hz + d[1] * foul + nz * 9]], 1.4, ctx, H);
        // dugout a fifth of the way down the line, between the line and that fence
        const t = foul * 0.22, dxp = hx + d[0] * t + nx * 5.5, dzp = hz + d[1] * t + nz * 5.5;
        buildDugout(b, dxp, H(dxp, dzp), dzp, Math.atan2(-nx, -nz), ctx, H);
      }
      // outfield fence: the polygon edges away from home plate
      const arc = p.pts.filter(([x, z]) => Math.hypot(x - hx, z - hz) > foul * 0.75);
      arc.sort((u, v) => Math.atan2(u[1] - hz, u[0] - hx) - Math.atan2(v[1] - hz, v[0] - hx));
      if (arc.length > 1) buildChainFence(b, arc, 2.4, ctx, H, { color: '#17191a' });
      // small bleachers behind the backstop, to the first-base side
      const sbx = hx - bx * (R0 + 4) + hp.c[0] * 8, sbz = hz - bz * (R0 + 4) + hp.c[1] * 8;
      buildBleachers(b, { cx: sbx, cz: sbz, w: 8, d: 3.2, rot: Math.atan2(bx, bz) }, H(sbx, sbz), ctx, 5);
    } else if (p.sport === 'american_football') {
      const half = A.len / 2 - 1;
      for (const s of [-1, 1]) {
        const gx = A.cx + A.ux * half * s, gz = A.cz + A.uz * half * s;
        buildGoalpost(b, gx, H(gx, gz), gz, Math.atan2(A.ux * s, A.uz * s) + Math.PI, ctx);
      }
      // four light towers at the corners (off): the stadium only; the practice fields
      // have none (NAIP)
      if (Math.hypot(A.cx - STADIUM.cx, A.cz - STADIUM.cz) < 40) for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const lx = A.cx + A.ux * A.len * 0.3 * s - A.uz * (A.wid / 2 + 6) * t, lz = A.cz + A.uz * A.len * 0.3 * s + A.ux * (A.wid / 2 + 6) * t;
        const ly = H(lx, lz);
        b.paint('#8c9094', SURF.metal, 0);
        b.cylinder(lx, ly, lz, 0.28, 0.18, 22, 8);
        b.paint('#4a4e52', SURF.metal, 0);
        b.box(lx, ly + 22.6, lz, 3.2, 1.6, 0.4);
        ctx.colliders.addCircle(lx, lz, 0.35, ly, ly + 22, 'pole');
      }
    } else if (p.sport === 'soccer') {
      const half = A.len / 2 - 0.5;
      for (const s of [-1, 1]) {
        const gx = A.cx + A.ux * half * s, gz = A.cz + A.uz * half * s;
        buildSoccerGoal(b, gx, H(gx, gz), gz, Math.atan2(A.ux * s, A.uz * s) + Math.PI, ctx);
      }
    } else if (p.sport === 'tennis') {
      // a net across the middle; the court fence goes round each court
      const nx = -A.uz * A.wid * 0.55, nz = A.ux * A.wid * 0.55;
      buildTennisNet(b, A.cx - nx, A.cz - nz, A.cx + nx, A.cz + nz, y, ctx);
      const hl = A.len / 2 + 5.5, hw = A.wid / 2 + 3.2, c = [];
      for (const [u, v] of [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]]) c.push([A.cx + A.ux * u - A.uz * v, A.cz + A.uz * u + A.ux * v]);
      buildChainFence(b, c, 3.0, ctx, H, { closed: true, color: '#14211a', post: '#1a221d' });
    } else if (p.sport === 'basketball') {
      for (const s of [-1, 1]) {
        const gx = A.cx + A.ux * (A.len / 2) * s, gz = A.cz + A.uz * (A.len / 2) * s, gy = H(gx, gz);
        b.paint('#2d3033', SURF.metal, 0);
        b.cylinder(gx, gy, gz, 0.1, 0.1, 3.4, 8);
        b.paint('#d8d8d4', SURF.metal, 0);
        b.box(gx - A.ux * s * 0.9, gy + 3.35, gz - A.uz * s * 0.9, Math.abs(A.ux) > 0.5 ? 0.05 : 1.8, 1.05, Math.abs(A.ux) > 0.5 ? 1.8 : 0.05);
        ctx.colliders.addCircle(gx, gz, 0.15, gy, gy + 3.4, 'pole');
      }
    }
  }

  // ---- bleachers from the map (the stadium's home stands get a press box on top)
  for (const bl of campus.bleachers) {
    const A = axes(bl.pts);
    // face the nearest football field
    const fields = campus.pitches.filter((p) => p.sport === 'american_football').map((p) => axes(p.pts));
    let f = fields[0];
    for (const g of fields) if (Math.hypot(g.cx - A.cx, g.cz - A.cz) < Math.hypot(f.cx - A.cx, f.cz - A.cz)) f = g;
    const toF = f ? Math.atan2(f.cx - A.cx, f.cz - A.cz) : 0;
    // rows run along the long axis; the stand rises away from the field
    const big = A.len * A.wid > 600;
    const w = Math.min(A.len, 70), d = Math.min(A.wid, big ? 16 : 9);
    const y = H(A.cx, A.cz), b = cell(A.cx, A.cz);
    buildBleachers(b, { cx: A.cx, cz: A.cz, w, d, rot: toF }, y, ctx, big ? 18 : 8);
    if (big) {
      const px = A.cx - Math.sin(toF) * (d / 2 + 1.5), pz = A.cz - Math.cos(toF) * (d / 2 + 1.5), top = y + 18 * 0.42;
      b.push(); b.translate(px, top, pz); b.rotateY(toF);
      b.setAO(top, 1.5, 0.55);
      b.paint('#6e4b3a', SURF.brick, 0);
      b.block(0, 0, 0, 16, 3.0, 3.6);
      b.paint('#0c0e15', SURF.glass, 0);
      b.quad([-7.5, 0.9, 1.81], [7.5, 0.9, 1.81], [7.5, 2.5, 1.81], [-7.5, 2.5, 1.81]);
      b.paint('#1f4f9a', SURF.metal, 0);
      b.block(0, 3.0, 0, 17, 0.4, 4.4);
      b.clearAO();
      b.pop();
    }
  }

  // ---- the track's lane lines (the asphalt itself is paved in MapData): nine white
  // ovals, the straights along the pitch and half circles round the ends
  {
    const S = STADIUM, vx = -S.uz, vz = S.ux;
    const oval = (r, t) => {                 // t in [0, 1): around the oval
      const straight = 2 * S.half, arc = Math.PI * r, L = 2 * straight + 2 * arc;
      let d = t * L;
      const at = (s, q) => [S.cx + S.ux * s + vx * q, S.cz + S.uz * s + vz * q];
      if (d < straight) return at(-S.half + d, r);
      d -= straight;
      if (d < arc) { const a = d / r; return at(S.half + Math.sin(a) * r, Math.cos(a) * r); }
      d -= arc;
      if (d < straight) return at(S.half - d, -r);
      d -= straight;
      const a = d / r; return at(-S.half - Math.sin(a) * r, -Math.cos(a) * r);
    };
    for (let k = 0; k <= S.lanes; k++) {
      const r = S.r0 + k * S.lane, N = 96;
      for (let i = 0; i < N; i++) {
        const [ax, az] = oval(r, i / N), [bx, bz] = oval(r, (i + 1) / N);
        const L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L * 0.05, nz = (bx - ax) / L * 0.05;
        const lb = cell(ax, az), ya = H(ax, az) + 0.04, yb = H(bx, bz) + 0.04;
        lb.paint('#dedfdb', SURF.concrete, 0);
        lb.quadOut([ax - nx, ya, az - nz], [bx - nx, yb, bz - nz], [bx + nx, yb, bz + nz], [ax + nx, ya, az + nz], [0, 1, 0]);
      }
    }
  }

  // ---- the lots: stall lines along both sides of every aisle, lights, cars, piles
  const stalls = [];
  for (const a of [...campus.aisles, ...FRONT_AISLES]) {
    for (let i = 0; i + 1 < a.pts.length; i++) {
      const [ax, az] = a.pts[i], [bx, bz] = a.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 6) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
      const n = Math.floor(L / 2.75);
      for (let k = 0; k <= n; k++) {
        const t = (L - n * 2.75) / 2 + k * 2.75;
        for (const s of [-1, 1]) {
          const x0 = ax + ux * t + nx * s * 3.4, z0 = az + uz * t + nz * s * 3.4;
          const x1 = x0 + nx * s * 5.4, z1 = z0 + nz * s * 5.4;
          if (!inLot(x0, z0) || !inLot(x1, z1)) continue;
          const b = cell(x0, z0), y0 = H(x0, z0) + 0.05, y1 = H(x1, z1) + 0.05;
          b.paint('#d9d9d2', SURF.concrete, 0);
          const wx = ux * 0.07, wz = uz * 0.07;
          b.quadOut([x0 - wx, y0, z0 - wz], [x0 + wx, y0, z0 + wz], [x1 + wx, y1, z1 + wz], [x1 - wx, y1, z1 - wz], [0, 1, 0]);
          if (k < n) stalls.push({ x: x0 + ux * 1.375 + nx * s * 2.7, z: z0 + uz * 1.375 + nz * s * 2.7, rot: Math.atan2(nx * s, nz * s) });
        }
      }
      // a light pole every ~32 m down the middle row of stalls' heads
      const poles = Math.max(1, Math.floor(L / 32));
      for (let k = 0; k < poles; k++) {
        const t = ((k + 0.5) / poles) * L, px = ax + ux * t + nx * 9.2, pz = az + uz * t + nz * 9.2;
        if (!inLot(px, pz)) continue;
        buildLotLight(cell(px, pz), px, H(px, pz), pz, ctx, { heads: 2, dir: Math.atan2(ux, uz) + Math.PI / 2 });
      }
      // plowed snow at the far end of the aisle
      const ex = bx + ux * 4, ez = bz + uz * 4;
      if (inLot(ex, ez) || inLot(bx, bz)) buildSnowPile(cell(ex, ez), ex, H(ex, ez), ez, rng.float(2.5, 4), rng.float(1.4, 2.4), rng, ctx);
    }
  }
  // a few cars left overnight, nearest the doors (custodian, a coach, someone's
  // car that wouldn't start)
  const door = { x: -195, z: -92 };
  stalls.sort((p, q) => Math.hypot(p.x - door.x, p.z - door.z) - Math.hypot(q.x - door.x, q.z - door.z));
  let cars = 0;
  for (const s of stalls) {
    if (cars >= 7) break;
    if (!rng.chance(cars < 3 ? 0.35 : 0.08)) continue;
    buildCar(cell(s.x, s.z), { x: s.x, y: H(s.x, s.z) + 0.05, z: s.z, rot: s.rot + (rng.chance(0.5) ? Math.PI : 0) }, ctx, rng);
    cars++;
  }

  // ---- the bus yard by the stadium (2022 aerial): about thirty buses nose-in in one
  // long row along the stadium fence, in four groups, plus a few loose ones
  const r0 = [-660, -146], r1 = [-577, -65];
  const RL = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]), ru = [(r1[0] - r0[0]) / RL, (r1[1] - r0[1]) / RL];
  const nose = Math.atan2(ru[1], -ru[0]);              // perpendicular, toward the fence (north-east)
  const groups = [9, 8, 7, 6];
  let t = 2;
  for (const g of groups) {
    for (let k = 0; k < g; k++, t += 3.4) {
      if (rng.chance(0.06)) continue;                  // an empty space here and there
      const x = r0[0] + ru[0] * t, z = r0[1] + ru[1] * t;
      buildSchoolBus(cell(x, z), { x, y: H(x, z), z, rot: nose + rng.float(-0.03, 0.03) }, ctx, rng);
    }
    t += 5;
  }
  for (const [x, z, r] of [[-668, -112, 2.3], [-660, -104, 2.3], [-650, -96, 2.35]]) buildSchoolBus(cell(x, z), { x, y: H(x, z), z, rot: r }, ctx, rng);
  // five buses parked side by side in the middle school's east lot (NAIP)
  for (let k = 0; k < 5; k++) { const x = -753.5, z = -257.5 + k * 4.5; buildSchoolBus(cell(x, z), { x, y: H(x, z), z, rot: Math.PI / 2 + 0.3 + rng.float(-0.03, 0.03) }, ctx, rng); }
  // the thicket north-east of the woods by the stadium: grown up since the 2016 lidar
  // (NAIP 2022 shows a dense clump, about 30 m across), so seeded here, young and bare
  {
    const tr = new RNG(4207);
    for (let k = 0; k < 26; k++) {
      const a = tr.float(0, 6.28), d = Math.sqrt(tr.float(0, 1)) * 13.5, x = -348 + Math.cos(a) * d, z = -168.5 + Math.sin(a) * d;
      if (k % 3 === 2) world.place(tr.chance(0.5) ? 'shrub' : 'shrub_b', x, H(x, z) - 0.1, z, tr.float(0, 6.28), tr.float(0.8, 1.3), 1);
      else world.place(tr.chance(0.7) ? 'bare_b' : 'bare_a', x, H(x, z) - 0.2, z, tr.float(0, 6.28), tr.float(0.6, 1.0), tr.float(0.85, 1.1));
    }
  }
  // the middle school's small play structure on its rubber pad at the north-west corner
  // (NAIP: the blue L against the building), slide to the west
  buildPlayStructure(cell(-913.8, -322), -913.8, H(-913.8, -322), -322, Math.PI / 2, ctx, rng);
  // shipping containers west of the garage
  const cb = cell(-697, -95);
  for (let k = 0; k < 5; k++) {
    const x = -697, z = -106 + k * 2.6, y = H(x, z);
    cb.setAO(y, 1.2, 0.5);
    cb.paint(k % 3 === 2 ? '#c9c7c0' : '#8c2a20', SURF.metal, 0);
    cb.block(x, y, z, 12.2, 2.6, 2.44);
    cb.clearAO();
    ctx.colliders.addBox(x, z, 12.2, 2.44, y, y + 2.6, 'container');
  }
  // the staff stalls along the garage's south-east wall (NAIP 2022): yellow lines, with
  // X-hatched no-parking bays between some of them
  {
    const a = [-622, -14.4], bEnd = [-592.3, -44.2], L = Math.hypot(bEnd[0] - a[0], bEnd[1] - a[1]);
    const ux = (bEnd[0] - a[0]) / L, uz = (bEnd[1] - a[1]) / L, nx = -uz, nz = ux, D = 2.6;
    const strip = (x0, z0, x1, z1, w, y, b) => {
      const l = Math.hypot(x1 - x0, z1 - z0), px = -(z1 - z0) / l * w, pz = (x1 - x0) / l * w;
      b.quadOut([x0 - px, y, z0 - pz], [x1 - px, y, z1 - pz], [x1 + px, y, z1 + pz], [x0 + px, y, z0 + pz], [0, 1, 0]);
    };
    const pat = 'XSSSSXSXSXSX', S = L / pat.length;
    for (let k = 0; k <= pat.length; k++) {
      const cx = a[0] + ux * S * k, cz = a[1] + uz * S * k, b = cell(cx, cz), y = H(cx, cz) + 0.03;
      b.paint('#d4b02a', SURF.plain, 0);
      strip(cx - nx * D, cz - nz * D, cx + nx * D, cz + nz * D, 0.06, y, b);
      if (k === pat.length || pat[k] !== 'X') continue;
      const ex = ux * S, ez = uz * S;
      strip(cx - nx * D, cz - nz * D, cx + ex + nx * D, cz + ez + nz * D, 0.06, y, b);
      strip(cx + nx * D, cz + nz * D, cx + ex - nx * D, cz + ez - nz * D, 0.06, y, b);
    }
  }
  // the garage's two big lot lights
  for (const [x, z] of [[-612, -40], [-640, -110]]) buildLotLight(cell(x, z), x, H(x, z), z, ctx, { heads: 2, dir: 0.8 });

  // ---- the planted islands in the front lot and the drop-off loop (campusTrace.js):
  // curbed beds under snow, a young maple in each one big enough for it
  for (const [cx, cz, ax, az] of FRONT_ISLANDS) {
    const ib = cell(cx, cz), iy = H(cx, cz), N = 20;
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
      const x0 = cx + Math.cos(a0) * ax, z0 = cz + Math.sin(a0) * az, x1 = cx + Math.cos(a1) * ax, z1 = cz + Math.sin(a1) * az;
      ib.paint('#a3a39c', SURF.concrete, 0);
      ib.quadOut([x0, iy - 0.1, z0], [x1, iy - 0.1, z1], [x1, iy + 0.16, z1], [x0, iy + 0.16, z0], [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]);
      ib.paint('#e6ebf1', SURF.snow, 0);
      ib.quadOut([cx, iy + 0.22, cz], [x0, iy + 0.16, z0], [x1, iy + 0.16, z1], [x1, iy + 0.16, z1], [0, 1, 0]);
    }
    ctx.colliders.addOBox(cx, cz, ax * 2, az * 2, 0, iy - 1, iy + 0.25, 'curb');
    const big = Math.max(ax, az), n = big > 12 ? Math.floor(big / 7) : big > 1.9 ? 1 : 0;
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? 0 : (k / (n - 1)) * 2 - 1;
      const tx = cx + (ax > az ? t * (ax - 3) : 0), tz = cz + (ax > az ? 0 : t * (az - 3));
      buildYoungTree(cell(tx, tz), tx, H(tx, tz) + 0.2, tz, rng);
      ctx.colliders.addCircle(tx, tz, 0.15, iy, iy + 4, 'tree');
    }
  }
  // the diagonal walk across the front lot: a raised concrete strip with curbs
  {
    const [p0, p1] = FRONT_WALK, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const ux = (p1[0] - p0[0]) / L, uz = (p1[1] - p0[1]) / L, nx = -uz, nz = ux, hw = 2.4, steps = Math.ceil(L / 4);
    for (let k = 0; k < steps; k++) {
      const ta = (k / steps) * L, tb = ((k + 1) / steps) * L;
      const ax = p0[0] + ux * ta, az = p0[1] + uz * ta, bx = p0[0] + ux * tb, bz = p0[1] + uz * tb;
      const ya = H(ax, az) + 0.14, yb = H(bx, bz) + 0.14, wb = cell(ax, az);
      wb.paint('#c4c2bb', SURF.concrete, 0);
      wb.quadOut([ax - nx * hw, ya, az - nz * hw], [bx - nx * hw, yb, bz - nz * hw], [bx + nx * hw, yb, bz + nz * hw], [ax + nx * hw, ya, az + nz * hw], [0, 1, 0]);
      for (const sd of [-1, 1]) {
        const ex = nx * hw * sd, ez = nz * hw * sd;
        wb.quadOut([ax + ex, ya - 0.3, az + ez], [bx + ex, yb - 0.3, bz + ez], [bx + ex, yb, bz + ez], [ax + ex, ya, az + ez], [nx * sd, 0, nz * sd]);
      }
    }
    // curb ramps at both ends, each with its yellow truncated-dome pad (Street View:
    // every ramp on the campus has one, bright safety yellow, about 0.9 m deep)
    for (const [px, pz, s] of [[p0[0], p0[1], 1], [p1[0], p1[1], -1]]) {
      const cx = px + ux * s * 0.6, cz = pz + uz * s * 0.6, y = H(cx, cz) + 0.155, wb = cell(cx, cz);
      wb.paint('#d8b21e', SURF.concrete, 0);   // concrete: shovelled like the walk
      const a = 0.45, b = hw - 0.3;
      wb.quadOut([cx - ux * a - nx * b, y, cz - uz * a - nz * b], [cx + ux * a - nx * b, y, cz + uz * a - nz * b],
        [cx + ux * a + nx * b, y, cz + uz * a + nz * b], [cx - ux * a + nx * b, y, cz - uz * a + nz * b], [0, 1, 0]);
    }
  }
  // the entrance plaza and the walk along the north of the loop: raised concrete with
  // a curb on every edge (the edges against the building are hidden by its walls)
  for (const poly of [FRONT_PLAZA, LOOP_NORTH_WALK]) slab(poly, '#c4c2bb', 0.14);
  // the planted beds against the facade: curbed, under snow, a few shrubs in each
  for (const bed of FRONT_BEDS) {
    slab(bed, '#e6ebf1', 0.3, SURF.snow, '#a3a39c');
    const cx = bed.reduce((s, p) => s + p[0], 0) / bed.length, cz = bed.reduce((s, p) => s + p[1], 0) / bed.length;
    for (let k = 0; k < 5; k++) {
      const x = cx + rng.float(-2.2, 2.2), z = cz + rng.float(-2.2, 2.2);
      if (inside(bed, x, z)) world.place(rng.chance(0.5) ? 'shrub' : 'shrub_b', x, H(x, z) + 0.3, z, rng.float(0, 6.28), rng.float(0.45, 0.7));
    }
  }
  // the two accessible stalls at the head of the walk: blue outlines, a blue-hatched
  // access aisle between them and a yellow pad where the aisle meets the walk
  {
    const [p0, p1] = FRONT_WALK, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const ux = (p1[0] - p0[0]) / L, uz = (p1[1] - p0[1]) / L, nx = -uz, nz = ux;
    const quad = (b, cx, cz, a, w, y) => b.quadOut([cx - ux * a - nx * w, y, cz - uz * a - nz * w], [cx + ux * a - nx * w, y, cz + uz * a - nz * w],
      [cx + ux * a + nx * w, y, cz + uz * a + nz * w], [cx - ux * a + nx * w, y, cz - uz * a + nz * w], [0, 1, 0]);
    for (const t of [3.2, 6.8, 10.4]) {
      // stall t: its centre 2.75 m off the walk's west curb; lines along u at each side
      const cx = p0[0] + ux * t - nx * 5.15, cz = p0[1] + uz * t - nz * 5.15, y = H(cx, cz) + 0.03, b = cell(cx, cz);
      b.paint('#2f5fb3', SURF.plain, 0);
      for (const s of [-1, 1]) quad(b, cx + ux * s * 1.8, cz + uz * s * 1.8, 0.06, 2.75, y);
      quad(b, cx - nx * 2.7, cz - nz * 2.7, 1.8, 0.06, y);
    }
    // the hatched aisle between the stalls (t 5..6.8 is the middle stall's left half)
    const ax = p0[0] + ux * 6.8 - nx * 5.15, az = p0[1] + uz * 6.8 - nz * 5.15, b = cell(ax, az), y = H(ax, az) + 0.031;
    b.paint('#2f5fb3', SURF.plain, 0);
    for (let k = -2; k <= 2; k++) quad(b, ax + ux * k * 0.6 + nx * k * 0.4, az + uz * k * 0.6 + nz * k * 0.4, 0.07, 1.4, y);
    for (const t of [3.2, 10.4]) {
      // the wheelchair mark, a white square with a blue field
      const cx = p0[0] + ux * t - nx * 5.6, cz = p0[1] + uz * t - nz * 5.6, y2 = H(cx, cz) + 0.032, bb = cell(cx, cz);
      bb.paint('#e8e8e4', SURF.plain, 0); quad(bb, cx, cz, 0.55, 0.55, y2);
      bb.paint('#2f5fb3', SURF.plain, 0); quad(bb, cx, cz, 0.42, 0.42, y2 + 0.002);
    }
    const px = p0[0] + ux * 6.8 - nx * 2.0, pz = p0[1] + uz * 6.8 - nz * 2.0, pb = cell(px, pz);
    pb.paint('#d8b21e', SURF.concrete, 0);
    quad(pb, px, pz, 0.6, 0.3, H(px, pz) + 0.155);
  }
  // yellow pads where the 6th Ave sidewalk ramps down across the two lot entrances
  // (the loop entrance and the south one by the Street View pano): one each side of
  // each drive, at the edges of the traced paving. 6th Ave runs from x -135.2 at
  // z -110 to -136.1 at z -20; its school-side walk is centred 5.4 m west of that.
  for (const z of [-112.2, -88.5, -35.5, -19.5]) {
    const x = -135.2 - ((z + 110) / 90) * 0.9 - 5.4, y = H(x, z) + 0.135, wb = cell(x, z);
    wb.paint('#d8b21e', SURF.concrete, 0);
    wb.quadOut([x - 0.7, y, z - 0.45], [x + 0.7, y, z - 0.45], [x + 0.7, y, z + 0.45], [x - 0.7, y, z + 0.45], [0, 1, 0]);
  }
  // the crossing of the loop's exit lane: the walk down the east side of the lot
  // (x -148.5) ramps down at its north end, and the loop's north walk ramps down
  // opposite it; a yellow pad at each
  slab([[-150.3, -94], [-147.5, -94], [-147.5, -36.6], [-150.3, -36.6]], '#c4c2bb', 0.14);
  for (const z of [-93.55, -108.65, -37.05]) {
    const x = -148.9, wb = cell(x, z);
    let y = -Infinity;   // over the slab's top at all four corners (it follows the ground's slope)
    for (const [dx, dz] of [[-0.8, -0.45], [0.8, -0.45], [0.8, 0.45], [-0.8, 0.45]]) y = Math.max(y, H(x + dx, z + dz) + 0.152);
    wb.paint('#d8b21e', SURF.concrete, 0);
    wb.quadOut([x - 0.8, y, z - 0.45], [x + 0.8, y, z - 0.45], [x + 0.8, y, z + 0.45], [x - 0.8, y, z + 0.45], [0, 1, 0]);
  }
  // light poles along the front walk
  for (const [x, z] of [[-196, -80], [-196, -106]]) buildLotLight(cell(x, z), x, H(x, z), z, ctx, { heads: 1, dir: Math.PI / 2 });
}
