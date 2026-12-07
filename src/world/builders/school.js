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
//   - the Performing Arts Center's stage house, the tallest thing on the campus
//   - the entrance: a stone tower lettered WHHS, a two-storey glass lobby under a
//     blue canopy, three flagpoles (the US and Michigan flags and a school flag)
//   - rooftop units, vents and ducts on every flat roof (what you see from the hill)
//
// Everything is in game metres (x east, z south). The outline comes from the map.

const BRICK = '#7d5f4b', BRICK_DARK = '#664c3c', STONE = '#cdbf9f', COPING = '#bcae90';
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

// Walk the outline's edges: fn(ax, az, bx, bz, L, ux, uz, out[3])
function edges(pts, fn) {
  const sign = signedArea(pts) > 0 ? 1 : -1, n = pts.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
    const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez);
    if (L < 0.05) continue;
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
function windows(b, pts, y0, h, w, spacing, skip = null) {
  edges(pts, (ax, az, bx, bz, L, ux, uz, o) => {
    if (L < w + 2) return;
    const per = Math.max(1, Math.floor((L - 2) / spacing));
    const t0 = (L - (per - 1) * spacing) / 2;
    for (let k = 0; k < per; k++) {
      const t = t0 + k * spacing, cx = ax + ux * t + o[0] * 0.03, cz = az + uz * t + o[2] * 0.03;
      if (skip && skip(cx, cz)) continue;
      const hw = w / 2;
      b.paint('#20262c', SURF.metal, 0);
      b.quadOut([cx - ux * (hw + 0.08), y0 - 0.08, cz - uz * (hw + 0.08)], [cx + ux * (hw + 0.08), y0 - 0.08, cz + uz * (hw + 0.08)],
        [cx + ux * (hw + 0.08), y0 + h + 0.08, cz + uz * (hw + 0.08)], [cx - ux * (hw + 0.08), y0 + h + 0.08, cz - uz * (hw + 0.08)], o);
      b.paint('#0c0e15', SURF.glass, 0);
      const gx = o[0] * 0.02, gz = o[2] * 0.02;
      b.quadOut([cx - ux * hw + gx, y0, cz - uz * hw + gz], [cx + ux * hw + gx, y0, cz + uz * hw + gz],
        [cx + ux * hw + gx, y0 + h, cz + uz * hw + gz], [cx - ux * hw + gx, y0 + h, cz - uz * hw + gz], o);
      // mullion
      b.paint('#20262c', SURF.metal, 0);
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
    if (clerestory) windows(b, pts, bodyTop + topH * 0.3, topH * 0.4, 2.6, 2.75);
  }
  if (win) windows(b, pts, y + 1.0, win.h, win.w, win.spacing, win.skip);
  parapet(b, pts, y + h, 0.7, top || body, top ? SURF.metal : bodySurf);
  flat(b, pts, y + h, ROOF);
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
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
};

function letters(b, text, x, y, z, ux, uz, ox, oz, px) {
  b.paint('#d8ccb0', SURF.concrete, 0);
  let row = 0;
  for (const ch of text) {
    const g = GLYPH[ch];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      if (g[r][c] !== '1') continue;
      const u = (c - 2) * px, v = y - (row * 8 + r) * px;
      b.push(); b.translate(x + ux * u + ox * 0.04, v, z + uz * u + oz * 0.04); b.rotateY(Math.atan2(ox, oz));
      b.box(0, 0, 0, px * 0.92, px * 0.92, 0.08);
      b.pop();
    }
    row++;
  }
}

function flagpole(b, x, y, z, h, colors, ctx) {
  b.paint('#c9ccce', SURF.metal, 0);
  b.cylinder(x, y, z, 0.09, 0.05, h, 8);
  b.cylinder(x, y + h, z, 0.1, 0.1, 0.1, 8);
  // the flag hangs limp in the cold, a long narrow drape off the top
  const fw = 2.4, fh = 2.7;
  for (let i = 0; i < colors.length; i++) {
    const a = (i / colors.length) * fh, c = ((i + 1) / colors.length) * fh;
    b.paint(colors[i], SURF.plain, 0);
    b.quad([x + 0.08, y + h - 0.2 - c, z + 0.02], [x + 0.08 + fw * 0.75, y + h - 0.2 - c, z + 0.12], [x + 0.08 + fw * 0.75, y + h - 0.2 - a, z + 0.12], [x + 0.08, y + h - 0.2 - a, z + 0.02]);
    b.quad([x + 0.08 + fw * 0.75, y + h - 0.2 - c, z + 0.12], [x + 0.08, y + h - 0.2 - c, z + 0.02], [x + 0.08, y + h - 0.2 - a, z + 0.02], [x + 0.08 + fw * 0.75, y + h - 0.2 - a, z + 0.12]);
  }
  ctx.colliders.addCircle(x, z, 0.12, y, y + h, 'pole');
}

// pts: the real outline; y: ground; rng; ctx: { colliders, lights }
export function buildHighSchool(b, pts, y, rng, ctx) {
  // The tower and lobby face the drop-off loop (east, onto 6th Ave)
  const T = { x: -214, z: -84 };
  const near = (x, z, r) => Math.hypot(x - T.x, z - T.z) < r;

  // 1. one-storey classroom wings on the real outline
  block(b, pts, y, 5.3, { win: { h: 2.2, w: 3.2, spacing: 4.2, skip: (x, z) => near(x, z, 9) } });
  pilasters(b, pts, y + 0.9, y + 5.3, 8.4);
  rooftop(b, pts, y + 5.3, rng, 26);
  walls(pts, y - 2, y + 8, ctx);

  // 2. the commons behind the entrance: brick with blue panels and clerestory
  const commons = [[-246, -172], [-205, -166], [-203, -122], [-226, -104], [-246, -110]];
  block(b, commons, y, 11.8, { top: BLUE, topH: 5.0, clerestory: true });
  rooftop(b, commons, y + 11.8, rng, 6);

  // 3. the main gym (east block) and the auxiliary gym (south): brick, blue top band
  const gym = rect(-180.5, -134, 42, 41);
  block(b, gym, y, 9.6, { top: BLUE, topH: 1.5, win: { h: 2.2, w: 3.2, spacing: 5.6 } });
  pilasters(b, gym, y + 0.9, y + 8.1, 6);
  rooftop(b, gym, y + 9.6, rng, 5);
  const aux = rect(-275.5, -38.5, 29, 31);
  block(b, aux, y, 9.4, { top: BLUE, topH: 1.4 });
  rooftop(b, aux, y + 9.4, rng, 3);

  // 4. the Performing Arts Center: house and the tall stage house behind it
  const pac = rect(-226, -169, 40, 16);
  block(b, pac, y, 10.5, { top: BLUE, topH: 3.0 });
  const stage = rect(-225, -189, 26, 22);
  block(b, stage, y, 16.5, { top: BLUE, topH: 5.5 });

  // 5. the entrance: stone tower with the letters down its face, glass lobby, canopy
  const tw = 5.6, th = 15;
  b.setAO(y, 2, 0.5);
  b.paint(STONE, SURF.concrete, 0);
  b.block(T.x, y - 1, T.z, tw, th + 1, tw);
  b.paint(COPING, SURF.concrete, 0);
  b.block(T.x, y + th, T.z, tw + 0.4, 0.4, tw + 0.4);
  b.paint(STONE, SURF.concrete, 0);
  b.cylinder(T.x, y + th + 0.4, T.z, (tw + 0.2) / Math.SQRT2, 0, 3.2, 4, { top: false, phase: Math.PI / 4 }); // the pointed cap
  b.paint('#9c8c6f', SURF.concrete, 0);
  b.block(T.x + tw / 2, y + 2, T.z, 0.12, th - 3, 2.4);         // recessed panel behind the letters
  b.clearAO();
  // read from the east (looking west, north is on the right): columns run toward -z
  letters(b, 'WHHS', T.x + tw / 2 + 0.1, y + th - 1.6, T.z, 0, -1, 1, 0, 0.3);
  ctx.colliders.addBox(T.x, T.z, tw, tw, y - 1, y + th, 'building');

  // the lobby: two storeys of glass between the tower and the commons, facing east
  const lx = -208.5, lz0 = -98, lz1 = -87.5, lh = 7.6;
  b.paint('#0c0e15', SURF.glass, 0);
  b.quadOut([lx, y, lz1], [lx, y, lz0], [lx, y + lh, lz0], [lx, y + lh, lz1], [1, 0, 0]);
  b.paint('#2b3138', SURF.metal, 0);
  for (let z = lz0; z <= lz1 + 0.01; z += (lz1 - lz0) / 6) b.box(lx + 0.06, y + lh / 2, z, 0.12, lh, 0.12);  // mullions
  for (const hy of [0.05, 3.1, lh - 0.05]) b.box(lx + 0.06, y + hy, (lz0 + lz1) / 2, 0.14, 0.12, lz1 - lz0);  // transoms
  b.paint(BRICK, SURF.brick, 0);
  b.block(lx - 5, y, lz0 - 0.6, 10, lh + 0.6, 1.2);                // side walls
  b.block(lx - 5, y, lz1 + 0.6, 10, lh + 0.6, 1.2);
  b.paint(ROOF, SURF.concrete, 0);
  b.block(lx - 5, y + lh, (lz0 + lz1) / 2, 10, 0.6, lz1 - lz0 + 2.4);
  // the doors: two pairs of dark aluminium doors at the bottom of the glass
  b.paint('#1a1e22', SURF.metal, 0);
  for (const dz of [lz0 + 2.2, lz1 - 2.2]) b.box(lx + 0.1, y + 1.15, dz, 0.08, 2.3, 1.9);
  // blue canopy over the doors, on two round columns
  b.paint(BLUE, SURF.metal, 0);
  b.block(lx + 3, y + 3.6, (lz0 + lz1) / 2, 6, 0.5, lz1 - lz0 - 1);
  b.paint('#d9dcde', SURF.metal, 0);
  for (const dz of [lz0 + 1.2, lz1 - 1.2]) b.cylinder(lx + 5.6, y, dz, 0.18, 0.18, 3.6, 10);
  ctx.colliders.addCircle(lx + 5.6, lz0 + 1.2, 0.2, y, y + 3.6, 'column');
  ctx.colliders.addCircle(lx + 5.6, lz1 - 1.2, 0.2, y, y + 3.6, 'column');
  ctx.colliders.addBox(lx - 5, (lz0 + lz1) / 2, 10, lz1 - lz0, y - 1, y + lh, 'building');

  // three flagpoles in the planted bed in front of the tower
  const fx = T.x + 7.5;
  flagpole(b, fx, y, T.z - 3.4, 11, ['#b22234', '#ffffff', '#b22234', '#ffffff', '#3c3b6e'], ctx);
  flagpole(b, fx, y, T.z, 10, ['#1b3f8f', '#1b3f8f', '#c9a227', '#1b3f8f'], ctx);
  flagpole(b, fx, y, T.z + 3.4, 10, ['#1f4f9a', '#ffffff', '#1f4f9a'], ctx);

  // a low wall in front of the beds, and a dark lit sign (off at night, like the school)
  b.paint(STONE, SURF.concrete, 0);
  b.block(T.x + 10.5, y, T.z + 6, 4.2, 0.6, 0.5);
  b.paint(BRICK, SURF.brick, 0);
  b.block(T.x + 10.5, y + 0.6, T.z + 6, 3.6, 1.6, 0.4);
  b.paint('#101418', SURF.metal, 0);
  b.box(T.x + 10.5, y + 1.45, T.z + 6.22, 3.0, 1.1, 0.02);
  ctx.colliders.addBox(T.x + 10.5, T.z + 6, 4.2, 0.6, y, y + 2.2, 'sign');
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
  flagpole(b, -343, y, -353, 9.5, ['#b22234', '#ffffff', '#b22234', '#ffffff', '#3c3b6e'], ctx);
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
  flagpole(b, ex - 6, y, ez - 4, 10, ['#b22234', '#ffffff', '#b22234', '#ffffff', '#3c3b6e'], ctx);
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
