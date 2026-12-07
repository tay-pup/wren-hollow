import * as THREE from 'three';
import { SURF } from '../../render/GeometryBuilder.js';

// Wren Hollow High (the real Fruitport High School, 357 N 6th Ave), built to be
// recognised from the street (owner, 2026-12-06: "I want everything to literally be
// recognizable", "it's a tall-ass school").
//
// References (docs/world/SCHOOLS.md): the 2022 NAIP aerial (public domain) for where
// every block stands, and Street View from 6th Ave (looked at, never copied) for how
// it looks. The 2016 lidar predates the rebuild, so heights are read from the photos.
//   - one-storey classroom wings on the real outline: brown brick over a buff stone
//     base, a buff band at the window heads, a stone coping; brick pilasters; rows of
//     tall windows (rooms behind them, render/shaders/rooms.js), all dark at night
//   - the tall commons block behind the entrance: brick below, blue metal panels
//     above with a long ribbon of clerestory windows
//   - the gym blocks: brick, blue band at the top
//   - the stage block behind the commons (five smoke hatches), as tall as the commons,
//     and a two-storey classroom block beside it, layered as the aerial's shadows show
//   - the entrance: a stone tower lettered FHS, a two-storey glass lobby under a
//     blue canopy, three flagpoles (the US and Michigan flags and a school flag)
//   - rooftop units, vents and ducts on every flat roof (what you see from the hill)
//
// Everything is in game metres (x east, z south). The outline comes from the map.

const BRICK = '#7d5f4b', BRICK_DARK = '#664c3c', STONE = '#cdbf9f', COPING = '#bcae90';
const TAN = '#a98b6c';           // the lighter brick of the south parts (W Beech St)
const BLUE = '#1f4f9a', BLUE_DARK = '#173d78', ROOF = '#3d3e40', METAL = '#8d9196';

function signedArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  return a / 2;
}

// A rectangle (centre, size, turn) as an outline
export function rect(cx, cz, w, d, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), out = [];
  for (const [u, v] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]) out.push([cx + u * c + v * s, cz - u * s + v * c]);
  return out;
}

// Walk the outline's edges: fn(ax, az, bx, bz, L, ux, uz, out[3]). While edgeOnly is
// set, only edges whose midpoint passes it are walked (one outline, several facades).
let edgeOnly = null;
function edges(pts, fn) {
  const sign = signedArea(pts) > 0 ? 1 : -1, n = pts.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
    const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez);
    if (L < 0.05) continue;
    if (edgeOnly && !edgeOnly((ax + bx) / 2, (az + bz) / 2)) continue;
    const ux = ex / L, uz = ez / L;
    fn(ax, az, bx, bz, L, ux, uz, [uz * sign, 0, -ux * sign]);
  }
}

function band(b, pts, y0, y1, color, surf, inset = 0) {
  b.paint(color, surf, 0);
  edges(pts, (ax, az, bx, bz, L, ux, uz, o) => {
    const ox = o[0] * inset, oz = o[2] * inset;
    b.quadOut([ax + ox, y0, az + oz], [bx + ox, y0, bz + oz], [bx + ox, y1, bz + oz], [ax + ox, y1, az + oz], o);
  });
}

function flat(b, pts, y, color, surf = SURF.concrete) {
  const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
  if (THREE.ShapeUtils.area(contour) < 0) contour.reverse();
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { return; }
  b.paint(color, surf, 0);
  for (const [i, j, k] of tris) {
    const A = contour[i], B = contour[j], C = contour[k];
    b.quadOut([A.x, y, A.y], [B.x, y, B.y], [C.x, y, C.y], [C.x, y, C.y], [0, 1, 0]);
  }
}

// Parapet: wall up past the roof with its inner face and a coping on top
function parapet(b, pts, y, h, color, surf) {
  band(b, pts, y, y + h, color, surf);
  edges(pts, (ax, az, bx, bz, L, ux, uz, o) => {
    const ix = o[0] * 0.3, iz = o[2] * 0.3;
    b.paint(color, surf, 0);
    b.quadOut([ax - ix, y, az - iz], [bx - ix, y, bz - iz], [bx - ix, y + h, bz - iz], [ax - ix, y + h, az - iz], [-o[0], 0, -o[2]]);
    b.paint(COPING, SURF.concrete, 0);
    b.quadOut([ax + o[0] * 0.05, y + h, az + o[2] * 0.05], [bx + o[0] * 0.05, y + h, bz + o[2] * 0.05], [bx - ix, y + h, bz - iz], [ax - ix, y + h, az - iz], [0, 1, 0]);
  });
}

// Window rows along every edge long enough: glass (rooms behind it) in a dark frame
function windows(b, pts, y0, h, w, spacing, skip = null, frame = '#20262c', out = 0.03) {
  edges(pts, (ax, az, bx, bz, L, ux, uz, o) => {
    if (L < w + 2) return;
    const per = Math.max(1, Math.floor((L - 2) / spacing));
    const t0 = (L - (per - 1) * spacing) / 2;
    for (let k = 0; k < per; k++) {
      const t = t0 + k * spacing, cx = ax + ux * t + o[0] * out, cz = az + uz * t + o[2] * out;
      if (skip && skip(cx, cz)) continue;
      const hw = w / 2;
      b.paint(frame, SURF.metal, 0);
      b.quadOut([cx - ux * (hw + 0.08), y0 - 0.08, cz - uz * (hw + 0.08)], [cx + ux * (hw + 0.08), y0 - 0.08, cz + uz * (hw + 0.08)],
        [cx + ux * (hw + 0.08), y0 + h + 0.08, cz + uz * (hw + 0.08)], [cx - ux * (hw + 0.08), y0 + h + 0.08, cz - uz * (hw + 0.08)], o);
      b.paint('#0c0e15', SURF.glass, 0);
      const gx = o[0] * 0.02, gz = o[2] * 0.02;
      b.quadOut([cx - ux * hw + gx, y0, cz - uz * hw + gz], [cx + ux * hw + gx, y0, cz + uz * hw + gz],
        [cx + ux * hw + gx, y0 + h, cz + uz * hw + gz], [cx - ux * hw + gx, y0 + h, cz - uz * hw + gz], o);
      // mullion
      b.paint(frame, SURF.metal, 0);
      b.quadOut([cx - 0.04 * ux + gx * 2, y0, cz - 0.04 * uz + gz * 2], [cx + 0.04 * ux + gx * 2, y0, cz + 0.04 * uz + gz * 2],
        [cx + 0.04 * ux + gx * 2, y0 + h, cz + 0.04 * uz + gz * 2], [cx - 0.04 * ux + gx * 2, y0 + h, cz - 0.04 * uz + gz * 2], o);
    }
  });
}

// Brick pilasters every `every` metres: shallow bump-outs that break up a long wall
function pilasters(b, pts, y0, y1, every) {
  edges(pts, (ax, az, bx, bz, L, ux, uz, o) => {
    if (L < every * 1.5) return;
    const n = Math.floor(L / every);
    for (let k = 1; k < n; k++) {
      const t = (L / n) * k + every * 0.5 - every * 0.5, cx = ax + ux * t + o[0] * 0.15, cz = az + uz * t + o[2] * 0.15;
      b.push(); b.translate(cx, 0, cz); b.rotateY(Math.atan2(ux, uz));
      b.paint(BRICK_DARK, SURF.brick, 0);
      b.box(0, (y0 + y1) / 2, 0, 0.3, y1 - y0, 0.7);
      b.paint(STONE, SURF.concrete, 0);
      b.box(0, y1 + 0.08, 0, 0.36, 0.16, 0.8);
      b.pop();
    }
  });
}

// Icicles along a drip edge (a to b at height y, hanging o-ward of it): thin pale
// cones in uneven clusters, longest where meltwater runs off a corner. Seeded by
// position (a hash, not an rng), so the same wall always grows the same icicles.
function hash2(x, z) { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); }
function icicleLine(b, ax, az, bx, bz, y, ox, oz, every = 0.42) {
  const L = Math.hypot(bx - ax, bz - az);
  if (L < 1) return;
  const ux = (bx - ax) / L, uz = (bz - az) / L;
  b.paint("#dce5ec", SURF.snow, 0);
  for (let t = every * 0.5; t < L; t += every) {
    const x = ax + ux * t, z = az + uz * t;
    if (hash2(Math.floor(x / 3.1) + 0.3, Math.floor(z / 3.1) + 0.7) < 0.5) continue;   // bare stretches
    const h = hash2(x, z);
    if (h < 0.2) continue;
    const len = 0.1 + h * h * 0.85, r = 0.025 + 0.035 * h;
    b.cylinder(x + ox * 0.1, y - len, z + oz * 0.1, 0, r, len, 4, { top: false });
  }
}
function icicles(b, pts, y) {
  edges(pts, (ax, az, bx, bz, L, ux, uz, o) => icicleLine(b, ax, az, bx, bz, y, o[0], o[2]));
}

// distance from (x, z) to the segment a-b
function segDist(x, z, a, b) {
  const ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / l2));
  return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t);
}

// Wall slabs along an outline (the player walks round the building, not into it)
function walls(pts, y0, y1, ctx) {
  edges(pts, (ax, az, bx, bz, L) => ctx.colliders.addOBox((ax + bx) / 2, (az + bz) / 2, L, 0.6, Math.atan2(-(bz - az), bx - ax), y0, y1, 'building'));
}

// A walled block: base stone, brick, bands, parapet, flat roof
function block(b, pts, y, h, { body = BRICK, bodySurf = SURF.brick, top = null, topH = 0, clerestory = false, win = null, trim = BLUE_DARK } = {}) {
  b.setAO(y, 1.6, 0.5);
  band(b, pts, y - 1.2, y + 0.9, STONE, SURF.concrete);        // buff stone base (and footing)
  const bodyTop = top ? y + h - topH : y + h;
  band(b, pts, y + 0.9, bodyTop, body, bodySurf);
  b.clearAO();
  band(b, pts, y + 3.4, y + 3.75, STONE, SURF.concrete, 0.02);  // band at the window heads
  if (top) {
    band(b, pts, bodyTop, y + h, top, SURF.metal, 0.06);         // metal panel cladding
    b.paint(trim, SURF.metal, 0);
    band(b, pts, bodyTop - 0.12, bodyTop, trim, SURF.metal, 0.1);
    // (Street View: big white-framed panes in a pale band, most of the blue storey's height)
    if (clerestory) windows(b, pts, bodyTop + topH * 0.22, topH * 0.56, 2.4, 2.75, null, '#e8eaec', 0.1);   // (out past the cladding)
  }
  if (win) windows(b, pts, y + 1.0, win.h, win.w, win.spacing, win.skip);
  parapet(b, pts, y + h, 0.7, top || body, top ? SURF.metal : bodySurf);
  flat(b, pts, y + h, ROOF, SURF.metal);   // a membrane roof: holds its snow (concrete reads as shovelled)
  icicles(b, pts, y + h + 0.66);
}

// Rooftop units, exhaust vents and ducts over a roof (seeded)
function rooftop(b, pts, y, rng, count) {
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const inside = (x, z) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, zi] = pts[i], [xj, zj] = pts[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  for (let k = 0, tries = 0; k < count && tries < count * 8; tries++) {
    const x = rng.float(x0 + 3, x1 - 3), z = rng.float(z0 + 3, z1 - 3);
    if (!inside(x, z) || !inside(x + 3, z) || !inside(x - 3, z) || !inside(x, z + 3) || !inside(x, z - 3)) continue;
    k++;
    b.setAO(y, 1.2, 0.55);
    if (rng.chance(0.6)) {
      // packaged rooftop unit
      const w = rng.float(2.2, 4.2), d = rng.float(1.6, 2.4), h = rng.float(1.1, 1.8);
      b.paint('#9ea2a3', SURF.metal, 0);
      b.block(x, y, z, w, h, d);
      b.paint('#5d6164', SURF.metal, 0);
      b.cylinder(x + w * 0.25, y + h, z, 0.45, 0.45, 0.12, 10);
    } else {
      b.paint('#7d8184', SURF.metal, 0);
      b.cylinder(x, y, z, 0.35, 0.35, rng.float(0.8, 1.4), 8);
      b.paint('#6a6e70', SURF.metal, 0);
      b.cone(x, y + 1.4, z, 0.6, 0.35, 8);
    }
    b.clearAO();
  }
}

// 5 x 7 letters for the tower (W, H, S), stacked top to bottom
const GLYPH = {
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
};

function letters(b, text, x, y, z, ux, uz, ox, oz, px, color = '#d8ccb0') {
  b.paint(color, SURF.metal, 0);
  let row = 0;
  for (const ch of text) {
    const g = GLYPH[ch];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      if (g[r][c] !== '1') continue;
      const u = (c - 2) * px, v = y - (row * 8 + r) * px;
      b.push(); b.translate(x + ux * u + ox * 0.04, v, z + uz * u + oz * 0.04); b.rotateY(Math.atan2(ox, oz));
      b.box(0, 0, 0, px * 1.02, px * 1.02, 0.08);   // touching: the letters read solid
      b.pop();
    }
    row++;
  }
}

// dir: the way the flag flies (unit x, z); it should read face-on from the street
function flagpole(b, x, y, z, h, colors, ctx, dir = [0, -1]) {
  b.paint('#c9ccce', SURF.metal, 0);
  b.cylinder(x, y, z, 0.09, 0.05, h, 8);
  b.cylinder(x, y + h, z, 0.1, 0.1, 0.1, 8);
  // the flag: about 1.8 x 1.4 m, stiff in the wind
  const fw = 2.4, fh = 1.4;
  for (let i = 0; i < colors.length; i++) {
    const a = (i / colors.length) * fh, c = ((i + 1) / colors.length) * fh;
    b.paint(colors[i], SURF.plain, 0);
    const p0 = [x + dir[0] * 0.08 - dir[1] * 0.02, z + dir[1] * 0.08 + dir[0] * 0.02];
    const p1 = [p0[0] + dir[0] * fw * 0.75 - dir[1] * 0.1, p0[1] + dir[1] * fw * 0.75 + dir[0] * 0.1];
    b.quad([p0[0], y + h - 0.2 - c, p0[1]], [p1[0], y + h - 0.2 - c, p1[1]], [p1[0], y + h - 0.2 - a, p1[1]], [p0[0], y + h - 0.2 - a, p0[1]]);
    b.quad([p1[0], y + h - 0.2 - c, p1[1]], [p0[0], y + h - 0.2 - c, p0[1]], [p0[0], y + h - 0.2 - a, p0[1]], [p1[0], y + h - 0.2 - a, p1[1]]);
  }
  ctx.colliders.addCircle(x, z, 0.12, y, y + h, 'pole');
}

// A gable roof over a w x d rectangle (axis-aligned), its ridge running north-south
// (along z), with brick gable ends
function gable(b, cx, cz, w, d, y0, y1, wall, roof) {
  const x0 = cx - w / 2 - 0.4, x1 = cx + w / 2 + 0.4, z0 = cz - d / 2 - 0.4, z1 = cz + d / 2 + 0.4;
  const s = (y1 - y0) / (w / 2);
  b.paint(roof, SURF.metal, 0);
  b.quadOut([x0, y0, z0], [x0, y0, z1], [cx, y1, z1], [cx, y1, z0], [-s, 1, 0]);
  b.quadOut([x1, y0, z1], [x1, y0, z0], [cx, y1, z0], [cx, y1, z1], [s, 1, 0]);
  icicleLine(b, x0, z0, x0, z1, y0, -1, 0);
  icicleLine(b, x1, z0, x1, z1, y0, 1, 0);
  b.paint(wall, SURF.brick, 0);
  for (const [z, n] of [[cz - d / 2, -1], [cz + d / 2, 1]]) {
    const t = [[cx - w / 2, y0 - 0.7, z], [cx + w / 2, y0 - 0.7, z], [cx, y1 - 0.2, z]];
    if (n > 0) b.tri(t[0], t[1], t[2]); else b.tri(t[1], t[0], t[2]);
    if (n > 0) b.tri(t[1], t[0], t[2]); else b.tri(t[0], t[1], t[2]);
  }
}

// A concrete walk all round an outline: a slab w metres wide just outside each wall,
// following the ground (H), a curb's height up.
function apron(b, pts, H, w) {
  b.paint('#b9b8b2', SURF.concrete, 0);
  edges(pts, (ax, az, bx, bz, L, ux, uz, o) => {
    const n = Math.max(1, Math.ceil(L / 6));
    for (let k = 0; k < n; k++) {
      const t0 = (k / n) * L, t1 = ((k + 1) / n) * L;
      const p0 = [ax + ux * t0, az + uz * t0], p1 = [ax + ux * t1, az + uz * t1];
      const q0 = [p0[0] + o[0] * w, p0[1] + o[2] * w], q1 = [p1[0] + o[0] * w, p1[1] + o[2] * w];
      const y0 = H(q0[0], q0[1]) + 0.12, y1 = H(q1[0], q1[1]) + 0.12;
      b.quadOut([p0[0], y0, p0[1]], [p1[0], y1, p1[1]], [q1[0], y1, q1[1]], [q0[0], y0, q0[1]], [0, 1, 0]);
      b.quadOut([q0[0], y0 - 0.3, q0[1]], [q1[0], y1 - 0.3, q1[1]], [q1[0], y1, q1[1]], [q0[0], y0, q0[1]], o);
    }
  });
}

// An exterior door pair where a walk meets the wall (d: {x, z} near the wall): two
// steel doors in a frame, a little flat canopy and a wall light that stays on at night.
function doorAt(b, pts, d, ctx) {
  let best = null;
  edges(pts, (ax, az, bx, bz, L, ux, uz, o) => {
    const t = Math.max(1.4, Math.min(L - 1.4, (d.x - ax) * ux + (d.z - az) * uz));
    const px = ax + ux * t, pz = az + uz * t, dd = Math.hypot(d.x - px, d.z - pz);
    if (L > 3 && (!best || dd < best.dd)) best = { dd, px, pz, ux, uz, o };
  });
  if (!best) return;
  const { px, pz, ux, uz, o } = best, y = ctx.H(px + o[0], pz + o[2]);
  b.push(); b.translate(px + o[0] * 0.04, 0, pz + o[2] * 0.04); b.rotateY(Math.atan2(o[0], o[2]));
  b.paint('#4a5056', SURF.metal, 0);
  b.box(0, y + 1.25, 0, 2.3, 2.5, 0.1);                         // the frame
  b.paint(d.color || '#6b7a86', SURF.metal, 0);
  for (const e of [-0.5, 0.5]) b.box(e, y + 1.1, 0.05, 0.92, 2.15, 0.06);
  b.paint('#0c0e15', SURF.glass, 0);
  for (const e of [-0.5, 0.5]) b.box(e, y + 1.75, 0.09, 0.3, 0.5, 0.02);   // the little wired-glass lites
  b.paint('#c9ccce', SURF.metal, 0);
  b.box(0, y + 2.75, 0.55, 2.8, 0.12, 1.1);                    // the canopy
  icicleLine(b, -1.35, 1.1, 1.35, 1.1, y + 2.69, 0, 0, 0.3);
  b.paint('#d9d6cc', SURF.plain, 0);
  b.box(0, y + 3.05, 0.12, 0.3, 0.2, 0.14);                     // the wall light (its lamp's halo lights it)
  b.pop();
  ctx.lights.addLamp({
    position: new THREE.Vector3(px + o[0] * 0.5, y + 2.9, pz + o[2] * 0.5), color: '#ffd9a6', intensity: 6, range: 8,
    outer: 1.2, inner: 0.6, cone: true, halo: 0.6, kind: 'street', group: ctx.group,
  });
}

// pts: the real outline; y: ground; rng; ctx: { colliders, lights, H, doors }
export function buildHighSchool(b, pts, y, rng, ctx) {
  // The tower and lobby face the drop-off loop (east, onto 6th Ave)
  const T = { x: -222, z: -91.6 };
  const near = (x, z, r) => Math.hypot(x - T.x, z - T.z) < r;

  // 1. the classroom wings on the real outline
  // (Street View: one tall storey, about 6 m, with tall two-tier windows; warm brown
  // brick on the front and north, the lighter tan along the south, W Beech St). Walls
  // inside the south-west gable block and the aux gym are left to those.
  const inRect = (x, z, r, m = 1.2) => x > r[0] - m && x < r[1] + m && z > r[2] - m && z < r[3] + m;
  const own = [[-335.9, -294.5, -58, -9.6], [-294, -258, -55, -9]];
  // the curved front band (section 2) stands on this stretch of outline: its walls,
  // not the one-storey wing's, so the two don't fight over the same plane
  const FRONT_RUN = [[-202.5, -117], [-210.2, -102.4], [-218, -95], [-226, -84], [-233, -73.3], [-235.5, -70]];
  const onFront = (x, z) => FRONT_RUN.some((p, i) => i > 0 && segDist(x, z, FRONT_RUN[i - 1], p) < 2.5);
  for (const south of [false, true]) {
    edgeOnly = (x, z) => (z > -60) === south && !own.some((r) => inRect(x, z, r)) && !onFront(x, z);
    block(b, pts, y, 6.0, { body: south ? TAN : BRICK, win: { h: 3.3, w: 3.0, spacing: 4.2, skip: (x, z) => near(x, z, 9) } });
    windows(b, pts, y + 3.05, 0.08, 3.0, 4.2, (x, z) => near(x, z, 9));   // the transom bar across each
    pilasters(b, pts, y + 0.9, y + 6.0, 8.4);
  }
  edgeOnly = null;
  rooftop(b, pts, y + 6.0, rng, 26);
  walls(pts, y - 2, y + 8, ctx);

  // 2. the middle of the building, layered as the 2022 aerial shows it (shadows fall
  // north-west there, so a taller mass leaves a dark band on the roof beside it):
  //  - the stage block, as tall as the commons (from 6th Ave nothing shows above the
  //    blue east of it, so it is no taller), blue fascia and five smoke hatches in a
  //    row at its north end (the stage), behind the commons;
  //  - a two-storey classroom block (about 10 m) between it and the long diagonal
  //    corridor wing, whose north-west wall throws the long wedge of shadow;
  //  - the commons in front: a two-storey brick base with two rows of windows, a white
  //    trim line, then the blue upper storey with its clerestory (Street View; about
  //    11.5 m, the brick about 7.7), its front the curve onto the drop-off loop.
  const tall = [[-242, -172], [-207.5, -172], [-207.5, -136], [-242, -136]];
  block(b, tall, y, 11.8, { top: BLUE, topH: 4.2, trim: "#d6d9db" });
  band(b, tall, y + 11.5, y + 11.8, "#e3e5e6", SURF.metal, 0.1);
  b.paint("#c9cdd0", SURF.metal, 0);
  for (let k = 0; k < 5; k++) b.block(-233.5 + k * 3.2, y + 11.8, -167.5, 1.9, 0.5, 1.4);   // the smoke hatches
  walls(tall, y - 2, y + 12.5, ctx);
  const mid = [[-276, -139], [-246.5, -171], [-242, -171], [-242, -131], [-266, -131]];
  block(b, mid, y, 10.0, { win: { h: 1.8, w: 2.2, spacing: 3.6 } });
  windows(b, mid, y + 5.2, 1.8, 2.2, 3.6);
  rooftop(b, mid, y + 10.0, rng, 4);
  walls(mid, y - 2, y + 11, ctx);
  // The commons is set back behind a curved two-storey band of brick that runs both
  // ways from the tower (the aerial: the band steps down from the commons along a
  // sunlit arc; Street View from 6th Ave: brick base, blue above, the blue ending at
  // bearing 295 from the pano, which is the commons corner at (-257.6, -85.5)).
  const commons = [[-242, -136], [-207.5, -136], [-205.7, -118.5], [-216.1, -113.6], [-226.5, -107.5], [-237.4, -97.1],
    [-247, -85], [-257.6, -85.5], [-257.6, -131], [-242, -131]];
  block(b, commons, y, 11.5, { top: BLUE, topH: 3.8, trim: "#d6d9db", clerestory: true });
  band(b, commons, y + 7.55, y + 7.95, "#e3e5e6", SURF.metal, 0.12);   // white trim under the blue
  band(b, commons, y + 11.2, y + 11.5, "#e3e5e6", SURF.metal, 0.1);    // and the coping
  rooftop(b, commons, y + 11.5, rng, 5);
  walls(commons, y - 2, y + 12, ctx);
  const front = [[-202.5, -117], [-210.2, -102.4], [-218, -95], [-226, -84], [-233, -73.3], [-235.5, -70],
    [-247, -85], [-237.4, -97.1], [-226.5, -107.5], [-216.1, -113.6], [-205.7, -118.5]];
  edgeOnly = (x, z) => !near(x, z, 4.5);   // the tower stands in the band
  block(b, front, y, 7.7, { win: { h: 2.4, w: 1.2, spacing: 1.5, skip: (x, z) => near(x, z, 6) || Math.hypot(x + 216, z + 97.3) < 3.2 } });
  windows(b, front, y + 4.3, 2.4, 1.2, 1.5, (x, z) => near(x, z, 6) || Math.hypot(x + 216, z + 97.3) < 3.2);
  edgeOnly = null;
  walls(front, y - 2, y + 8.5, ctx);

  // 3. the east block (the photos: one tall storey of brick, about 7 m, stone caps,
  // small paired windows) and the auxiliary gym (south)
  const gym = rect(-180.5, -134, 42, 41);
  block(b, gym, y, 7.0, { win: { h: 1.6, w: 2.4, spacing: 7.0 } });
  band(b, gym, y + 6.55, y + 7.0, STONE, SURF.concrete, 0.08);
  pilasters(b, gym, y + 0.9, y + 6.4, 7);
  rooftop(b, gym, y + 7.0, rng, 5);
  walls(gym, y - 2, y + 8, ctx);
  // the gym from W Beech St (the south-west block, flat roof): a tall plain box of
  // lighter tan brick, no windows, no blue, a stone coping
  const aux = [[-335.9, -58], [-294.5, -58], [-294.5, -9.6], [-335.9, -9.6]];
  block(b, aux, y, 11.0, { body: TAN });
  band(b, aux, y + 10.6, y + 11.0, STONE, SURF.concrete, 0.08);
  rooftop(b, aux, y + 11.0, rng, 3);
  walls(aux, y - 2, y + 12, ctx);

  // east of it (the dark roof in the aerial): tan brick under a low gable roof, the
  // ridge running north-south, its gable end to the Beech St lot with a glass
  // entrance under it
  const sw = { cx: -276, cz: -32, w: 36, d: 46 }, eave = 6.0, ridge = 9.8;
  const swr = rect(sw.cx, sw.cz, sw.w, sw.d);
  block(b, swr, y, eave, { body: TAN, win: { h: 2.4, w: 2.8, spacing: 5.0, skip: (x, z) => z > sw.cz + sw.d / 2 - 0.5 && Math.abs(x - sw.cx) < 6 } });
  walls(swr, y - 2, y + ridge, ctx);
  gable(b, sw.cx, sw.cz, sw.w, sw.d, y + eave + 0.7, y + ridge, TAN, '#4b4f53');
  {
    const z = sw.cz + sw.d / 2 + 0.06, x0 = sw.cx - 4.5, x1 = sw.cx + 4.5;
    b.paint(STONE, SURF.concrete, 0);
    b.box(sw.cx, y + 2.6, z + 0.15, 10.4, 5.2, 0.3);
    b.paint('#0c0e15', SURF.glass, 0);
    b.quadOut([x0, y, z + 0.32], [x1, y, z + 0.32], [x1, y + 4.6, z + 0.32], [x0, y + 4.6, z + 0.32], [0, 0, 1]);
    b.paint('#3e5a45', SURF.metal, 0);                       // green-bronze frames
    for (let k = 0; k <= 6; k++) b.box(x0 + (k * (x1 - x0)) / 6, y + 2.3, z + 0.36, 0.1, 4.6, 0.08);
    b.box(sw.cx, y + 2.4, z + 0.36, x1 - x0, 0.1, 0.08);
    b.paint('#1a1e22', SURF.metal, 0);
    for (const dx of [-2.2, 2.2]) b.box(sw.cx + dx, y + 1.1, z + 0.4, 1.9, 2.2, 0.06);
  }

  // the loading dock on the south face: a white overhead door with dock bumpers
  {
    const x = -250, z = -7.75;
    b.paint('#e2e2dc', SURF.metal, 0);
    b.box(x, y + 1.95, z + 0.06, 3.6, 3.9, 0.1);
    b.paint('#c9c9c2', SURF.metal, 0);
    for (let r = 1; r < 7; r++) b.box(x, y + r * 0.55, z + 0.12, 3.6, 0.04, 0.02);
    b.paint('#151617', SURF.plain, 0);
    for (const dx of [-2.1, 2.1]) b.box(x + dx, y + 1.1, z + 0.2, 0.3, 0.5, 0.25);
  }

  // 5. the entrance, at the outline's point (-218, -95) where the two curved runs of
  // facade meet. The tower stands just south of the point; the glass bay runs
  // north-east from it along the curve under a deep blue box canopy.
  const tw = 5.6, th = 11.6;   // about 14 m to the cap: it stands clear of the blue (Street View)
  b.setAO(y, 2, 0.5);
  b.paint(STONE, SURF.concrete, 0);
  b.block(T.x, y - 1, T.z, tw, th + 1, tw);
  b.paint(COPING, SURF.concrete, 0);
  b.block(T.x, y + th, T.z, tw + 0.7, 0.55, tw + 0.7);            // the cornice
  b.paint('#a7b3aa', SURF.concrete, 0);
  b.block(T.x, y + th + 0.55, T.z, tw - 0.5, 1.5, tw - 0.5);       // the pale panelled top
  b.paint(COPING, SURF.concrete, 0);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const k of [-1, 0, 1]) {
    b.box(T.x + dx * (tw / 2 - 0.2) + dz * k * 1.6, y + th + 1.3, T.z + dz * (tw / 2 - 0.2) + dx * k * 1.6, dx ? 0.12 : 0.18, 1.5, dz ? 0.12 : 0.18);
  }
  b.block(T.x, y + th + 2.05, T.z, tw - 0.1, 0.3, tw - 0.1);       // the cap
  b.paint('#9c8c6f', SURF.concrete, 0);
  b.block(T.x + tw / 2, y + 0.9, T.z, 0.1, th - 2.2, 2.4);         // the panel behind the letters
  b.clearAO();
  // the crest above the letters: a round stone medallion
  b.paint('#cbbf9f', SURF.concrete, 0);
  b.push(); b.translate(T.x + tw / 2 + 0.12, y + th - 1.25, T.z); b.rotateY(Math.PI / 2);
  b.cylinder(0, -0.6, 0, 0.62, 0.62, 1.2, 14, { top: true, bottom: true });
  b.pop();
  // the letters, dark bronze, down the east face (read from the east)
  letters(b, 'FHS', T.x + tw / 2 + 0.12, y + th - 2.4, T.z, 0, -1, 1, 0, 0.32, '#3b342a');
  ctx.colliders.addBox(T.x, T.z, tw, tw, y - 1, y + th + 2, 'building');

  // the glass bay: from the point north-east along the curve
  // (Street View from 6th Ave: the glass is only about 4.4 m wide, hard against the
  // tower; the blue box runs on past it over brick, with a planted bed in front)
  const e0 = [-218.6, -94.8], e1 = [-215.4, -97.8], cL = 12;
  const gL = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), gu = [(e1[0] - e0[0]) / gL, (e1[1] - e0[1]) / gL];
  const gn = [-gu[1], gu[0]];                                  // outward: south-east
  const G = (t, h, o = 0) => [e0[0] + gu[0] * t + gn[0] * o, y + h, e0[1] + gu[1] * t + gn[1] * o];
  const gh = 7.4;
  b.paint('#0c0e15', SURF.glass, 0);
  b.quadOut(G(0, 0, 0.15), G(gL, 0, 0.15), G(gL, gh, 0.15), G(0, gh, 0.15), [gn[0], 0, gn[1]]);
  b.paint('#c9ccd0', SURF.metal, 0);
  for (let k = 0; k <= 5; k++) { const [px, , pz] = G((gL * k) / 5, 0, 0.22); b.box(px, y + gh / 2, pz, 0.12, gh, 0.12); }
  for (const hy of [0.05, 2.6, 5.0, gh - 0.05]) { const [px, , pz] = G(gL / 2, 0, 0.22); b.push(); b.translate(px, y + hy, pz); b.rotateY(Math.atan2(gu[0], gu[1])); b.box(0, 0, 0, 0.1, 0.1, gL); b.pop(); }
  // a stone pier at the far end of the glass
  b.paint(STONE, SURF.concrete, 0);
  { const [px, , pz] = G(gL + 0.9, 0, 0.4); b.block(px, y - 0.5, pz, 1.8, gh + 0.5, 1.8); ctx.colliders.addBox(px, pz, 1.8, 1.8, y, y + gh, 'building'); }
  // two pairs of doors at the foot of the glass
  b.paint('#1a1e22', SURF.metal, 0);
  for (const t of [gL / 2]) { const [px, , pz] = G(t, 0, 0.26); b.push(); b.translate(px, y + 1.15, pz); b.rotateY(Math.atan2(gu[0], gu[1])); b.box(0, 0, 0, 0.06, 2.3, 1.9); b.pop(); }
  // the blue box canopy: juts out over the doors from the top of the glass, its
  // underside tilting up toward the front
  b.paint(BLUE, SURF.metal, 0);
  const cp = [G(-0.3, gh, 0), G(cL, gh, 0), G(cL, gh, 3.0), G(-0.3, gh, 3.0)];
  const top = (p, h) => [p[0], y + h, p[2]];
  b.quadOut(top(cp[0], gh + 1.9), top(cp[1], gh + 1.9), top(cp[2], gh + 1.9), top(cp[3], gh + 1.9), [0, 1, 0]);
  b.quadOut(top(cp[3], gh - 0.4), top(cp[2], gh - 0.4), top(cp[2], gh + 1.9), top(cp[3], gh + 1.9), [gn[0], 0, gn[1]]);
  b.quadOut(top(cp[0], gh - 0.9), top(cp[1], gh - 0.9), top(cp[2], gh - 0.4), top(cp[3], gh - 0.4), [0, -1, 0]);
  for (const [p, q, sgn] of [[cp[0], cp[3], -1], [cp[1], cp[2], 1]]) b.quadOut(top(p, gh - 0.9), top(q, gh - 0.4), top(q, gh + 1.9), top(p, gh + 1.9), [gu[0] * sgn, 0, gu[1] * sgn]);
  b.paint('#e3e5e6', SURF.metal, 0);
  b.quadOut(top(cp[3], gh + 1.9), top(cp[2], gh + 1.9), top(cp[2], gh + 2.1), top(cp[3], gh + 2.1), [gn[0], 0, gn[1]]);
  // and the blue wall above it, up to the commons
  b.paint(BLUE, SURF.metal, 0);
  b.quadOut(G(-0.6, gh + 1.9, 0.1), G(cL, gh + 1.9, 0.1), G(cL, 11.5, 0.1), G(-0.6, 11.5, 0.1), [gn[0], 0, gn[1]]);
  ctx.colliders.addBox((e0[0] + e1[0]) / 2, (e0[1] + e1[1]) / 2, 2, 2, y, y + 0.1, 'step');

  // three flagpoles in the bed in front of the tower, the US flag tallest and north
  const fx = T.x + 8;
  flagpole(b, fx, y, T.z - 2.6, 15.5, ['#b22234', '#ffffff', '#b22234', '#ffffff', '#3c3b6e'], ctx);
  flagpole(b, fx, y, T.z, 13.5, ['#1b3f8f', '#1b3f8f', '#c9a227', '#1b3f8f'], ctx);
  flagpole(b, fx, y, T.z + 2.6, 13.5, ['#1f2f6a', '#1f2f6a', '#e8e8e8'], ctx);

  // a low wall in front of the beds, and a dark sign (off at night, like the school)
  b.paint(STONE, SURF.concrete, 0);
  b.block(T.x + 11.5, y, T.z + 6, 4.2, 0.6, 0.5);
  b.paint(BRICK, SURF.brick, 0);
  b.block(T.x + 11.5, y + 0.6, T.z + 6, 3.6, 1.6, 0.4);
  b.paint('#101418', SURF.metal, 0);
  b.box(T.x + 11.5, y + 1.45, T.z + 6.22, 3.0, 1.1, 0.02);
  ctx.colliders.addBox(T.x + 11.5, T.z + 6, 4.2, 0.6, y, y + 2.2, 'sign');

  // 6. the walks round the building and its doors (campusTrace.js HS_DOORS)
  if (ctx.H) apron(b, pts, ctx.H, 2.6);
  if (ctx.doors) for (const d of ctx.doors) doorAt(b, pts, d, ctx);
}

// The bus garage (NAIP aerial): a lower metal wing on the real outline and a taller
// steel hall with a low gable roof, its long south-east face a row of overhead doors
// opening onto the hatched bus stalls. Dark at night like the school.
export function buildBusGarage(b, pts, y, ctx) {
  const WALL = '#bfc3bf', TRIM = '#8a8f93', DOOR = '#dcddd7';
  block(b, pts, y, 5.2, { body: WALL, bodySurf: SURF.metal });
  walls(pts, y - 2, y + 6, ctx);
  // the hall
  // its yard face is the outline's own south-east edge, (-626, -15) to (-594, -47)
  const rot = Math.PI / 4, w = 45.2, d = 23.7, cx = -618.4, cz = -39.4, eave = 7.2, ridge = 9.0;
  const hall = rect(cx, cz, w, d, rot);
  block(b, hall, y, eave, { body: WALL, bodySurf: SURF.metal });
  walls(hall, y - 2, y + ridge, ctx);
  const c = Math.cos(rot), s = Math.sin(rot);
  const P = (u, v, h) => [cx + u * c + v * s, y + h, cz - u * s + v * c];
  // the gable roof over the parapet
  b.paint('#9ea3a6', SURF.metal, 0);
  const U = w / 2 + 0.3, V = d / 2 + 0.3;
  b.quadOut(P(-U, V, eave + 0.7), P(U, V, eave + 0.7), P(U, 0, ridge), P(-U, 0, ridge), [s * 0.2, 0.98, c * 0.2]);
  b.quadOut(P(U, -V, eave + 0.7), P(-U, -V, eave + 0.7), P(-U, 0, ridge), P(U, 0, ridge), [-s * 0.2, 0.98, -c * 0.2]);
  b.paint(WALL, SURF.metal, 0);
  for (const e of [-1, 1]) b.tri(P(e * w / 2, -d / 2, eave + 0.7), P(e * w / 2, d / 2, eave + 0.7), P(e * w / 2, 0, ridge));
  b.tri(P(w / 2, d / 2, eave + 0.7), P(w / 2, -d / 2, eave + 0.7), P(w / 2, 0, ridge));
  b.tri(P(-w / 2, -d / 2, eave + 0.7), P(-w / 2, d / 2, eave + 0.7), P(-w / 2, 0, ridge));
  // six overhead doors on the yard face, with a steel frame and a pair of bollards each
  const out = [s, 0, c];
  for (let k = 0; k < 6; k++) {
    const u = -w / 2 + 3.6 + k * ((w - 7.2) / 5);
    b.paint(TRIM, SURF.metal, 0);
    b.quadOut(P(u - 2.35, d / 2 + 0.05, 0), P(u + 2.35, d / 2 + 0.05, 0), P(u + 2.35, d / 2 + 0.05, 4.75), P(u - 2.35, d / 2 + 0.05, 4.75), out);
    for (let r = 0; r < 6; r++) {
      b.paint(r % 2 ? DOOR : '#d0d1cb', SURF.metal, 0);
      b.quadOut(P(u - 2.1, d / 2 + 0.1, 0.05 + r * 0.75), P(u + 2.1, d / 2 + 0.1, 0.05 + r * 0.75), P(u + 2.1, d / 2 + 0.1, 0.78 + r * 0.75), P(u - 2.1, d / 2 + 0.1, 0.78 + r * 0.75), out);
    }
    b.paint('#d8b62a', SURF.metal, 0);
    for (const e of [-1, 1]) { const [bx, , bz] = P(u + e * 2.6, d / 2 + 0.5, 0); b.cylinder(bx, y - 0.2, bz, 0.11, 0.11, 1.3, 8); ctx.colliders.addCircle(bx, bz, 0.12, y, y + 1.2, 'bollard'); }
  }
  // a man door and a wall pack light by it
  b.paint('#5a6066', SURF.metal, 0);
  b.quadOut(P(w / 2 + 0.06, 4, 0), P(w / 2 + 0.06, 5, 0), P(w / 2 + 0.06, 5, 2.1), P(w / 2 + 0.06, 4, 2.1), [c, 0, -s]);
}

// Edgewood Elementary (NAIP aerial and the Street View from Pontaluna): a long
// one-storey building of buff brick under a deep brown metal fascia, a ribbon of
// windows, and two taller windowless brick masses, the gym and the multipurpose room,
// rising out of it. The entrance faces Pontaluna (north), with a canopy, a flag and
// a sign; the playground is behind it (campus.js). part: 'main' (the long east
// building, which also gets the tall masses and
// the entrance) or 'west' (the west classroom wing).
const EL_BRICK = '#b39a74', EL_FASCIA = '#5a4434', EL_TALL = '#a88d68';
export function buildElementary(b, pts, y, rng, ctx, part) {
  block(b, pts, y, 4.6, { body: EL_BRICK, top: EL_FASCIA, topH: 1.0, trim: '#3e2f25', win: { h: 1.9, w: 2.8, spacing: 3.6 } });
  pilasters(b, pts, y + 0.9, y + 3.6, 7.2);
  rooftop(b, pts, y + 4.6, rng, part === 'main' ? 14 : 6);
  walls(pts, y - 2, y + 6, ctx);
  if (part !== 'main') return;
  // the gym and the multipurpose room
  for (const [x0, x1, z0, z1, h] of [[-351, -331.5, -343, -326.5, 8.2], [-262.5, -246, -350.5, -304, 8.8]]) {
    const r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    block(b, r, y, h, { body: EL_TALL, top: EL_FASCIA, topH: 0.9, trim: '#3e2f25' });
    pilasters(b, r, y + 0.9, y + h - 0.9, 6);
    rooftop(b, r, y + h, rng, 2);
    walls(r, y - 2, y + h + 1, ctx);
  }
  // the entrance: a flat brown canopy on four posts over the front doors, west of the
  // gym block, with the flag and a low sign in the bed by the lot
  const ex = -340, ez = -343.5;
  b.paint('#20262b', SURF.glass, 0);
  b.quadOut([ex - 3, y, ez - 0.05], [ex + 3, y, ez - 0.05], [ex + 3, y + 2.6, ez - 0.05], [ex - 3, y + 2.6, ez - 0.05], [0, 0, -1]);
  b.paint('#6d7276', SURF.metal, 0);
  for (const dx of [-3, -1, 1, 3]) b.box(ex + dx, y + 1.3, ez - 0.1, 0.1, 2.6, 0.08);
  b.paint(EL_FASCIA, SURF.metal, 0);
  b.box(ex, y + 3.25, ez - 3.2, 9, 0.5, 6.4);
  b.paint('#6d7276', SURF.metal, 0);
  for (const dx of [-4.2, 4.2]) {
    b.cylinder(ex + dx, y, ez - 6.0, 0.14, 0.14, 3.0, 8);
    ctx.colliders.addCircle(ex + dx, ez - 6.0, 0.16, y, y + 3, 'column');
  }
  flagpole(b, -343, y, -353, 9.5, ['#b22234', '#ffffff', '#b22234', '#ffffff', '#3c3b6e'], ctx, [1, 0]);
  b.paint(STONE, SURF.concrete, 0);
  b.block(-332, y, -354.5, 3.4, 0.5, 0.5);
  b.paint(EL_BRICK, SURF.brick, 0);
  b.block(-332, y + 0.5, -354.5, 2.8, 1.3, 0.4);
  b.paint('#101418', SURF.metal, 0);
  b.box(-332, y + 1.2, -354.72, 2.3, 0.9, 0.02);
  ctx.colliders.addBox(-332, -354.5, 3.4, 0.5, y, y + 1.8, 'sign');
}

// The middle school, west along Pontaluna (NAIP aerial and the Street View): a comb
// of one-storey wings in orange-tan brick under a deep blue fascia, with three tall
// two-storey brick masses (the front classroom blocks and the gym at the back). The
// entrance is a blue-framed glass portal at the west end of the tall front block,
// under a blue name panel (left blank: no real names), with a flag beside it and a
// sign in a planted island out in the lot.
const MID_BRICK = '#b1764e', MID_BLUE = '#26468f';
export function buildMiddleSchool(b, pts, y, rng, ctx) {
  block(b, pts, y, 5.0, { body: MID_BRICK, top: MID_BLUE, topH: 1.0, trim: '#1b3168', win: { h: 1.8, w: 2.6, spacing: 4.8 } });
  pilasters(b, pts, y + 0.9, y + 4.0, 8);
  rooftop(b, pts, y + 5.0, rng, 12);
  walls(pts, y - 2, y + 6, ctx);
  for (const [x0, x1, z0, z1] of [[-913, -851.5, -322, -301], [-839.5, -779.5, -316, -286], [-839.5, -782.5, -241, -205]]) {
    const r = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    block(b, r, y, 9.2, { body: MID_BRICK, top: MID_BLUE, topH: 1.3, trim: '#1b3168', win: { h: 1.6, w: 2.4, spacing: 7.5 } });
    pilasters(b, r, y + 0.9, y + 7.9, 7.5);
    rooftop(b, r, y + 9.2, rng, 3);
    walls(r, y - 2, y + 10, ctx);
  }
  // the entrance on the front block's north face
  const ex = -827, ez = -316;
  b.paint(MID_BLUE, SURF.metal, 0);
  b.box(ex, y + 2.5, ez - 0.35, 6.4, 5.0, 0.7);
  b.paint('#1d2328', SURF.glass, 0);
  b.quadOut([ex - 2.6, y, ez - 0.72], [ex + 2.6, y, ez - 0.72], [ex + 2.6, y + 3.9, ez - 0.72], [ex - 2.6, y + 3.9, ez - 0.72], [0, 0, -1]);
  b.paint('#c9ccd0', SURF.metal, 0);
  for (const dx of [-1.3, 0, 1.3]) b.box(ex + dx, y + 1.95, ez - 0.75, 0.08, 3.9, 0.05);
  b.box(ex, y + 2.3, ez - 0.75, 5.2, 0.08, 0.05);
  b.paint('#1b3168', SURF.metal, 0);
  b.box(ex, y + 6.6, ez - 0.1, 9.5, 1.6, 0.25);   // the name panel, blank
  flagpole(b, ex - 6, y, ez - 4, 10, ['#b22234', '#ffffff', '#b22234', '#ffffff', '#3c3b6e'], ctx, [1, 0]);
  // the sign in its planted island by the lot entrance
  const sx = -826, sz = -362;
  b.paint('#a3a39c', SURF.concrete, 0);
  b.cylinder(sx, y - 0.3, sz, 3.0, 3.0, 0.45, 16);
  b.paint('#e6ebf1', SURF.snow, 0);
  b.cylinder(sx, y + 0.15, sz, 2.9, 2.4, 0.12, 16);
  b.paint(STONE, SURF.concrete, 0);
  b.block(sx, y + 0.2, sz, 0.6, 2.4, 0.6);
  b.paint('#101418', SURF.metal, 0);
  b.box(sx, y + 1.9, sz, 0.5, 1.0, 1.6);
  ctx.colliders.addCircle(sx, sz, 3.0, y - 1, y + 0.3, 'curb');
  ctx.colliders.addCircle(sx, sz, 0.5, y, y + 2.6, 'sign');
}
