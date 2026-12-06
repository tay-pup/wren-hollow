import * as THREE from 'three';
import { SURF } from '../../render/GeometryBuilder.js';

// A building on its real outline (map.buildings[i].pts, tools/map/import.mjs): schools,
// stores, gas stations, churches, barns, and any house that isn't a plain box. The
// walls follow every edge of the outline, so an L- or T-shaped school stands where it
// really stands instead of filling its bounding rectangle across the parking lot.
//
// Heights come from the 2016 lidar where there is one (eave and ridge above the
// ground, import.mjs). A roof whose ridge rises well above its eave is pitched: a
// gable along the long axis when the outline is close to a rectangle; otherwise a
// flat roof partway up, until real roof shapes come in (ENGINE.md §8.1 step 5).
// Flat roofs get a parapet. Windows run along every wall long enough for them, one
// row per floor; a few are lit.
//
// opts: { pts, y, eave, ridge, rect: {w, d, rot} (the min-area rectangle, for gables),
//         wall, roof, base colours, wallSurf, windows: bool, glow: [colours], lit: 0..1 }

function signedArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  return a / 2;
}

export function buildFootprint(b, rng, o, ctx) {
  const pts = o.pts, n = pts.length;
  if (n < 3) return;
  const y = o.y, top = y + 0.4 + o.eave;
  const sign = signedArea(pts) > 0 ? 1 : -1;
  const pitched = o.ridge - o.eave > 1.3;
  const area = Math.abs(signedArea(pts));
  const boxy = o.rect && area / (o.rect.w * o.rect.d) > 0.86;
  const gable = pitched && boxy;
  const flatTop = gable ? top : pitched ? top + (o.ridge - o.eave) * 0.35 : top;

  // foundation and walls
  b.setAO(y, 1.6, 0.5);
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
    const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez);
    if (L < 0.05) continue;
    const out = [(ez / L) * sign, 0, (-ex / L) * sign];
    b.paint(o.base, SURF.concrete, 0);
    b.quadOut([ax, y - 1.2, az], [bx, y - 1.2, bz], [bx, y + 0.4, bz], [ax, y + 0.4, az], out);
    b.paint(o.wall, o.wallSurf, 0);
    const h1 = gable ? top : flatTop;
    b.quadOut([ax, y + 0.4, az], [bx, y + 0.4, bz], [bx, h1, bz], [ax, h1, az], out);
    if (!pitched) {
      // parapet: the wall runs 0.5 m past the roof, with its inner face
      b.quadOut([ax, h1, az], [bx, h1, bz], [bx, h1 + 0.5, bz], [ax, h1 + 0.5, az], out);
      const inn = [-out[0], 0, -out[2]], ix = out[0] * 0.25, iz = out[2] * 0.25;
      b.quadOut([ax - ix, h1, az - iz], [bx - ix, h1, bz - iz], [bx - ix, h1 + 0.5, bz - iz], [ax - ix, h1 + 0.5, az - iz], inn);
      b.paint(o.base, SURF.concrete, 0);
      b.quadOut([ax, h1 + 0.5, az], [bx, h1 + 0.5, bz], [bx - ix, h1 + 0.5, bz - iz], [ax - ix, h1 + 0.5, az - iz], [0, 1, 0]);
    }
    // collider: a wall slab along the edge
    ctx.colliders.addOBox((ax + bx) / 2, (az + bz) / 2, L, 0.6, Math.atan2(-ez, ex), y - 2, top + 3, 'building');
  }
  b.clearAO();

  // roof
  b.paint(o.roof, pitched ? SURF.shingles : SURF.concrete, 0);
  if (gable) {
    const { w, d, rot, cx, cz } = o.rect;
    const m = new THREE.Matrix4().makeTranslation(cx, 0, cz).multiply(new THREE.Matrix4().makeRotationY(rot));
    b.push(); b.apply(m);
    if (d > w) b.rotateY(Math.PI / 2);
    const Lg = Math.max(w, d), S = Math.min(w, d), rh = o.ridge - o.eave, ov = 0.35;
    b.paint(o.wall, o.wallSurf, 0);
    b.tri([Lg / 2, top, -S / 2], [Lg / 2, top + rh, 0], [Lg / 2, top, S / 2]);
    b.tri([-Lg / 2, top, S / 2], [-Lg / 2, top + rh, 0], [-Lg / 2, top, -S / 2]);
    b.paint(o.roof, SURF.shingles, 0);
    b.quad([-Lg / 2 - ov, top - 0.15, S / 2 + ov], [Lg / 2 + ov, top - 0.15, S / 2 + ov], [Lg / 2 + ov, top + rh, 0], [-Lg / 2 - ov, top + rh, 0]);
    b.quad([Lg / 2 + ov, top - 0.15, -S / 2 - ov], [-Lg / 2 - ov, top - 0.15, -S / 2 - ov], [-Lg / 2 - ov, top + rh, 0], [Lg / 2 + ov, top + rh, 0]);
    b.pop();
  } else {
    const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
    if (THREE.ShapeUtils.area(contour) < 0) contour.reverse();
    let tris = null;
    try { tris = THREE.ShapeUtils.triangulateShape(contour, []); } catch { tris = null; }
    if (tris) {
      for (const [i, j, k] of tris) {
        const A = contour[i], B = contour[j], C = contour[k];
        b.quadOut([A.x, flatTop, A.y], [B.x, flatTop, B.y], [C.x, flatTop, C.y], [C.x, flatTop, C.y], [0, 1, 0]);
      }
    }
  }

  // windows: one row per floor on every wall at least 4 m long
  if (o.windows) {
    const floors = Math.max(1, Math.min(6, Math.round(o.eave / 3.3)));
    for (let i = 0; i < n; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n];
      const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez);
      if (L < 4) continue;
      const ux = ex / L, uz = ez / L, nx = uz * sign * 0.03, nz = -ux * sign * 0.03;
      const out = [uz * sign, 0, -ux * sign];
      const per = Math.max(1, Math.floor((L - 1.5) / o.spacing));
      for (let f = 0; f < floors; f++) {
        const wy = y + 0.4 + f * 3.3 + 1.55;
        if (wy + 0.7 > flatTop) break;
        for (let k = 0; k < per; k++) {
          const t = (L - per * o.spacing) / 2 + (k + 0.5) * o.spacing;
          const cx = ax + ux * t + nx, cz = az + uz * t + nz, hw = o.winW / 2;
          const lit = rng.chance(o.lit);
          b.paint(lit ? rng.pick(o.glow) : '#0c0e15', lit ? SURF.plain : SURF.glass, lit ? rng.float(1.2, 2.2) : 0);
          b.quadOut([cx - ux * hw, wy - 0.7, cz - uz * hw], [cx + ux * hw, wy - 0.7, cz + uz * hw],
            [cx + ux * hw, wy + 0.7, cz + uz * hw], [cx - ux * hw, wy + 0.7, cz - uz * hw], out);
        }
      }
    }
  }
}
