import * as THREE from 'three';
import { SURF } from '../../render/GeometryBuilder.js';
import { LAMP_COLOR } from '../../render/LightManager.js';
import { toLocal, toWorld as toWorldXZ, wingsOf } from '../wings.js';
import { SIDING, TRIM, ROOF, DOOR, windowAt } from './house.js';

// A house on its real outline, roof and driveway (tools/map/import.mjs). The outline is
// split into wings (src/world/wings.js): the main block, an attached garage, side wings.
// Each wing gets its own walls and roof:
//   - roof shape from the 2016 lidar (b.roof: 1 flat, 2 gable along the main wing, 3 hip,
//     4 gable across it); the other wings follow the main roof's kind and pitch, lower.
//   - wall height and pitch from the lidar's eave and ridge; storeys from the wall height.
//   - roof colour from the 2022 aerial photo (b.roofc), darkened for a winter night.
//   - the garage is the small wing nearest the real driveway's mouth (b.dx, b.dz), with
//     its door facing it; a long house with no garage wing but a driveway in front gets
//     its garage door at that end of the front wall.
// Windows go on every outside wall, one row per storey, never where another wing covers
// the wall. The front door and porch go on the front wall of the main wing (or the
// frontmost wing with room for them). Same return contract as house.js's buildHouse.
//
// opts: { x, y, z, rot, pts, eave, ridge, roof, roofc, dx, dz, stories }

const BASE = 0.55;                // the floor above the ground at the house's middle
const MAX_WINDOW_LAMPS = 6;      // lit windows that also light the yard (the rest only glow)

function roofColor(hex, rng) {
  if (!hex || hex.length !== 7) return rng.pick(ROOF);
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), bl = parseInt(hex.slice(5, 7), 16);
  if (g > r + 10 && g > bl + 6) return rng.pick(ROOF);           // a tree over the roof, not the roof
  const lum = 0.3 * r + 0.55 * g + 0.15 * bl;
  // August sun to a winter night's albedo: darker, and toward grey (the photo's haze)
  const k = (c) => Math.round(Math.min(120, Math.max(22, (c * 0.6 + lum * 0.4) * 0.42))).toString(16).padStart(2, '0');
  return '#' + k(r) + k(g) + k(bl);
}

export function buildHouse2(b, rng, o, ctx) {
  const { x, y, z, rot } = o;
  const local = toLocal(o.pts, x, z, rot);
  let wings = wingsOf(local);
  if (!wings) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [lx, lz] of local) { a0 = Math.min(a0, lx); a1 = Math.max(a1, lx); b0 = Math.min(b0, lz); b1 = Math.max(b1, lz); }
    wings = [{ x0: a0, x1: a1, z0: b0, z1: b1, w: a1 - a0, d: b1 - b0, cx: (a0 + a1) / 2, cz: (b0 + b1) / 2, area: (a1 - a0) * (b1 - b0) }];
  }
  const main = wings[0];
  const siding = rng.pick(SIDING), trim = rng.pick(TRIM), roofCol = roofColor(o.roofc, rng);
  const litChance = rng.float(0.2, 0.75);

  // ---- heights -------------------------------------------------------------------------
  let wallH = o.eave > 0 ? o.eave - BASE + 0.15 : (o.stories || (rng.chance(0.4) ? 2 : 1)) * 2.9;
  const stories = wallH > 4.6 ? 2 : 1;
  wallH = stories === 2 ? THREE.MathUtils.clamp(wallH, 5.2, 6.6) : THREE.MathUtils.clamp(wallH, 2.6, 3.4);
  const kind = o.roof === 1 ? 'flat' : o.roof === 3 ? 'hip' : 'gable';
  const mainLong = main.w >= main.d;
  // ridge along local x? code 2: along the main wing's long side; 4: across it
  const mainRidgeX = o.roof === 4 ? !mainLong : o.roof === 2 || o.roof === 3 ? mainLong : (mainLong ? rng.chance(0.8) : rng.chance(0.2));
  const mainSpan = mainRidgeX ? main.d : main.w;
  let rise = o.ridge > o.eave && o.eave > 0 ? o.ridge - o.eave : mainSpan / 2 * rng.float(0.5, 0.75);
  const slope = THREE.MathUtils.clamp(rise / (mainSpan / 2), 0.3, 1.15);

  // the garage: the small wing nearest the driveway's mouth
  const hasDrive = !!(o.dx || o.dz);
  let mouth = null, garage = -1;
  if (hasDrive) {
    const [mx, mz] = toLocal([[o.dx, o.dz]], x, z, rot)[0];
    mouth = [mx, mz];
    const dm = Math.hypot(main.cx - mx, main.cz - mz);
    let best = Infinity;
    for (let i = 1; i < wings.length; i++) {
      const W = wings[i], dd = Math.hypot(W.cx - mx, W.cz - mz);
      if (W.area >= 22 && W.area <= 85 && Math.min(W.w, W.d) >= 3.2 && dd < dm && dd < best) { best = dd; garage = i; }
    }
  }

  for (let i = 0; i < wings.length; i++) {
    const W = wings[i];
    W.garage = i === garage;
    W.wallH = i === 0 ? wallH : W.garage || W.area < 30 ? Math.min(wallH, 2.7) : wallH;
    W.top = BASE + W.wallH;
    W.kind = kind;
    W.ridgeX = i === 0 ? mainRidgeX : W.w >= W.d;
    const half = (W.ridgeX ? W.d : W.w) / 2;
    W.rh = kind === 'flat' ? 0.3 : slope * half;
    // a side wing's ridge never rises over the main one's
    if (i > 0) {
      const mainPeak = main.top + main.rh;
      if (W.top + W.rh > mainPeak - 0.3) W.rh = Math.max(0.6, mainPeak - 0.3 - W.top);
    }
    W.peak = W.top + W.rh;
  }

  // ---- what covers what ----------------------------------------------------------------
  const covered = (px, pz, py, self) => {
    for (let k = 0; k < wings.length; k++) {
      if (k === self) continue;
      const W = wings[k];
      if (px > W.x0 - 0.05 && px < W.x1 + 0.05 && pz > W.z0 - 0.05 && pz < W.z1 + 0.05 && W.peak > py) return true;
    }
    return false;
  };
  // the four walls of a wing: centre, length, outward normal, direction along, turn
  const facesOf = (W) => [
    { cx: W.cx, cz: W.z1, L: W.w, n: [0, 1], a: [1, 0], ang: 0 },
    { cx: W.cx, cz: W.z0, L: W.w, n: [0, -1], a: [-1, 0], ang: Math.PI },
    { cx: W.x1, cz: W.cz, L: W.d, n: [1, 0], a: [0, -1], ang: Math.PI / 2 },
    { cx: W.x0, cz: W.cz, L: W.d, n: [-1, 0], a: [0, 1], ang: -Math.PI / 2 },
  ];
  const facePt = (f, t, off) => [f.cx + f.a[0] * t + f.n[0] * off, f.cz + f.a[1] * t + f.n[1] * off];
  const free = (f, t, py, self) => { const [px, pz] = facePt(f, t, 0.3); return !covered(px, pz, py, self); };
  // the longest run of open wall along a face, at height py
  const openRun = (f, py, self) => {
    let best = null, start = null;
    for (let t = -f.L / 2 + 0.25; t <= f.L / 2 - 0.25 + 1e-6; t += 0.25) {
      if (free(f, t, py, self)) { if (start === null) start = t; if (!best || t - start > best.t1 - best.t0) best = { t0: start, t1: t }; } else start = null;
    }
    return best;
  };

  // ---- the front door: the main wing's front wall, else the frontmost open one ----------
  let doorWing = 0, doorFace = null, doorT = 0, doorRun = null;
  {
    const cands = [];
    for (let i = 0; i < wings.length; i++) {
      if (wings[i].garage) continue;
      const f = facesOf(wings[i])[0], run = openRun(f, BASE + 0.5, i);
      if (run && run.t1 - run.t0 >= 2.6) cands.push({ i, f, run });
    }
    const pick = cands.find((c) => c.i === 0) || cands.sort((p, q) => q.f.cz - p.f.cz)[0];
    if (pick) { doorWing = pick.i; doorFace = pick.f; doorRun = pick.run; }
    else { doorFace = facesOf(main)[0]; doorRun = { t0: -main.w / 2 + 0.5, t1: main.w / 2 - 0.5 }; }
    const lo = doorRun.t0 + 1.0, hi = doorRun.t1 - 1.0;
    doorT = hi > lo ? rng.float(lo, hi) * 0.6 + (lo + hi) / 2 * 0.4 : (doorRun.t0 + doorRun.t1) / 2;
  }

  // ---- the garage door -----------------------------------------------------------------
  let gDoor = null;           // { wing, face index, t, w }
  if (garage >= 0) {
    const W = wings[garage], fs = facesOf(W);
    let best = -Infinity;
    for (let k = 0; k < 4; k++) {
      const f = fs[k];
      if (!free(f, 0, 0.5, garage) || f.L < 3.2) continue;
      const dx = mouth[0] - f.cx, dz = mouth[1] - f.cz, s = (dx * f.n[0] + dz * f.n[1]) / (Math.hypot(dx, dz) || 1);
      if (s > best) { best = s; gDoor = { wing: garage, k, t: 0, w: f.L >= 6.2 ? 4.9 : 2.6 }; }
    }
  } else if (mouth && mouth[1] > main.z1 - 1 && main.w >= 13 && doorWing === 0) {
    // a long house with the driveway in front: the garage is its near end
    const side = Math.sign(mouth[0] - main.cx) || 1, gw = main.w >= 16 ? 4.9 : 2.8;
    const t = side * (main.w / 2 - gw / 2 - 0.6);
    if (Math.abs(t - doorT) > gw / 2 + 1.4) gDoor = { wing: 0, k: 0, t, w: gw };
  }

  // ---- build ---------------------------------------------------------------------------
  const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(rot));
  const toWorld = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(m);
  b.push();
  b.apply(m);
  b.setAO(y, 1.8, 0.45);

  // foundation and walls (every wing's four walls; inner ones are hidden inside)
  for (const W of wings) {
    b.paint('#55534e', SURF.concrete, 0);
    b.block(W.cx, -1.4, W.cz, W.w + 0.2, BASE + 1.4, W.d + 0.2, { top: true });
    b.paint(siding, SURF.siding, 0);
    b.block(W.cx, BASE, W.cz, W.w, W.wallH, W.d, { bottom: true, top: W.kind !== 'flat' });
    b.paint(trim, SURF.planks, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = W.cx + sx * (W.w / 2 - 0.05), pz = W.cz + sz * (W.d / 2 - 0.05);
      if (!covered(px + sx * 0.2, pz + sz * 0.2, BASE + 0.5, wings.indexOf(W))) b.block(px, BASE, pz, 0.16, W.wallH, 0.16);
    }
  }

  // roofs
  for (let i = 0; i < wings.length; i++) roof(b, wings[i], roofCol, siding, trim);

  // chimney on the main roof, on the back slope near the ridge
  if (main.kind !== 'flat' && rng.chance(0.55)) {
    const L = main.ridgeX ? main.w : main.d, S = main.ridgeX ? main.d : main.w;
    const along = rng.float(-0.3, 0.3) * L, across = -S * 0.12;
    const [chx, chz] = main.ridgeX ? [main.cx + along, main.cz + across] : [main.cx + across, main.cz - along];
    b.paint(rng.chance(0.5) ? '#5a3a30' : '#4a4644', SURF.brick, 0);
    b.block(chx, main.top, chz, 0.8, main.rh + 1.1, 0.8);
    b.paint('#222', SURF.plain, 0);
    b.block(chx, main.top + main.rh + 1.1, chz, 0.95, 0.12, 0.95);
  }

  // doors and windows, wall by wall
  const windows = [];
  for (let i = 0; i < wings.length; i++) {
    const W = wings[i], fs = facesOf(W);
    const storyH = W.wallH / (W === main ? stories : W.wallH > 4.6 ? 2 : 1);
    const rows = Math.max(1, Math.round(W.wallH / storyH));
    for (let k = 0; k < 4; k++) {
      const f = fs[k];
      const isDoor = i === doorWing && f === fs[0] && k === 0;
      const isG = gDoor && gDoor.wing === i && gDoor.k === k;
      b.push();
      b.translate(f.cx, 0, f.cz); b.rotateY(f.ang);
      if (isDoor) {
        b.paint(rng.pick(DOOR), SURF.planks, 0);
        b.box(doorT, BASE + 1.05, 0.04, 1.0, 2.1, 0.08);
        b.paint(trim, SURF.planks, 0);
        b.box(doorT, BASE + 2.18, 0.06, 1.3, 0.14, 0.12);
        b.box(doorT - 0.58, BASE + 1.05, 0.06, 0.12, 2.1, 0.12);
        b.box(doorT + 0.58, BASE + 1.05, 0.06, 0.12, 2.1, 0.12);
      }
      if (isG) {
        const gw = gDoor.w, gh = 2.15;
        b.paint(rng.chance(0.6) ? trim : '#8d887b', SURF.planks, 0);
        b.box(gDoor.t, gh / 2, 0.05, gw, gh, 0.1);
        b.paint('#2a2a2c', SURF.plain, 0);
        for (let p = 1; p < 4; p++) b.box(gDoor.t, (gh * p) / 4, 0.105, gw - 0.1, 0.03, 0.01);
        b.paint(trim, SURF.planks, 0);
        b.box(gDoor.t, gh + 0.08, 0.07, gw + 0.3, 0.16, 0.12);
        b.box(gDoor.t - gw / 2 - 0.08, gh / 2, 0.07, 0.16, gh, 0.12);
        b.box(gDoor.t + gw / 2 + 0.08, gh / 2, 0.07, 0.16, gh, 0.12);
      }
      // windows: evenly along the wall, one row per storey
      const front = k === 0;
      const count = f.L < 2 ? 0 : Math.max(1, Math.floor((f.L - 0.8) / (front ? 2.7 : 3.2)));
      const sp = f.L / Math.max(1, count);
      const ww = front ? 1.1 : 1.0, wh = front ? 1.35 : 1.25;
      for (let r = 0; r < rows; r++) {
        const wy = BASE + r * storyH + 1.55;
        if (wy + wh / 2 > W.top - 0.2) continue;
        for (let c = 0; c < count; c++) {
          const t = -f.L / 2 + sp * (c + 0.5);
          if (Math.abs(t) > f.L / 2 - 0.7) continue;
          if (isDoor && r === 0 && Math.abs(t - doorT) < 1.45) continue;
          if (isG && Math.abs(t - gDoor.t) < gDoor.w / 2 + 0.9 && wy - wh / 2 < 2.6) continue;
          if (!free(f, t, wy - wh / 2, i)) continue;
          if (W.garage && rng.chance(0.6)) continue;
          if (!front && rng.chance(0.2)) continue;
          const lit = !W.garage && rng.chance(front ? litChance : litChance * 0.7);
          windowAt(b, t, wy, ww, wh, lit, trim, rng, windows.length < MAX_WINDOW_LAMPS ? windows : null);
        }
      }
      b.pop();
    }
  }

  // porch, steps and lamp in front of the door
  const zf = doorFace.cz, fx = doorFace.cx, doorX = fx + doorT;
  const pd = 1.8, ph = 2.55;
  const runL = doorRun.t1 - doorRun.t0;
  const pw = Math.max(2.2, Math.min(runL - 0.3, rng.float(2.6, 5.5)));
  const px = fx + THREE.MathUtils.clamp(doorT, doorRun.t0 + pw / 2, doorRun.t1 - pw / 2);
  b.paint('#5b4a3c', SURF.planks, 0);
  b.block(px, -0.3, zf + pd / 2, pw, BASE + 0.3, pd);
  b.paint('#4f4f4a', SURF.concrete, 0);
  b.block(doorX, -0.3, zf + pd + 0.35, 1.5, 0.3 + BASE * 0.5, 0.7);
  b.paint(trim, SURF.planks, 0);
  for (const sx of [-1, 1]) b.block(px + sx * (pw / 2 - 0.12), BASE, zf + pd - 0.12, 0.16, ph, 0.16);
  for (const sx of [-1, 1]) {
    const rx0 = px + sx * (pw / 2 - 0.12), rx1 = doorX + sx * 0.8, len = Math.abs(rx1 - rx0);
    if (len > 0.3) b.block((rx0 + rx1) / 2, BASE + 0.85, zf + pd - 0.12, len, 0.08, 0.08);
  }
  // the porch roof: a shed roof leaning on the wall
  b.paint(roofCol, SURF.shingles, 0);
  const pr0 = BASE + ph + 0.45, pr1 = BASE + ph;
  b.quadOut([px - pw / 2 - 0.2, pr0, zf], [px + pw / 2 + 0.2, pr0, zf], [px + pw / 2 + 0.2, pr1, zf + pd + 0.2], [px - pw / 2 - 0.2, pr1, zf + pd + 0.2], [0, 1, 0.3]);
  b.paint('#18171b', SURF.plain, 0);
  b.quadOut([px - pw / 2 - 0.2, pr0 - 0.12, zf], [px + pw / 2 + 0.2, pr0 - 0.12, zf], [px + pw / 2 + 0.2, pr1 - 0.12, zf + pd + 0.2], [px - pw / 2 - 0.2, pr1 - 0.12, zf + pd + 0.2], [0, -1, 0]);
  b.paint(trim, SURF.planks, 0);
  b.box(px, pr1 - 0.06, zf + pd + 0.2, pw + 0.42, 0.16, 0.06);
  b.box(px - pw / 2 - 0.2, (pr0 + pr1) / 2 - 0.06, zf + pd / 2 + 0.1, 0.06, 0.6, pd + 0.2);
  b.box(px + pw / 2 + 0.2, (pr0 + pr1) / 2 - 0.06, zf + pd / 2 + 0.1, 0.06, 0.6, pd + 0.2);

  const lampLocal = [doorX + 0.85, BASE + 2.05, zf + 0.16];
  const porchOn = rng.chance(0.7);
  b.paint('#1b1b1d', SURF.metal, 0);
  b.box(lampLocal[0], lampLocal[1], zf + 0.07, 0.18, 0.32, 0.14);
  b.clearAO();
  b.pop();

  let porchLamp = null;
  if (porchOn) {
    porchLamp = ctx.lights.addLamp({
      position: toWorld(...lampLocal),
      color: LAMP_COLOR.porch, intensity: 3.2, range: 8, outer: null, cone: false, halo: 0.45,
      kind: 'porch', group: ctx.group,
    });
  }
  for (const wdw of windows) {
    ctx.lights.addLamp({
      position: wdw.position, direction: wdw.normal.clone().setY(-0.35),
      color: wdw.color, intensity: 0.9 * wdw.strength, range: 7, outer: 1.25, inner: 0.55,
      cone: false, halo: 0, kind: wdw.tv ? 'window_tv' : 'window', group: ctx.group,
    });
  }

  // colliders: one turned box per wing, posts
  for (const W of wings) {
    const [wx, wz] = toWorldXZ(W.cx, W.cz, x, z, rot);
    ctx.colliders.addOBox(wx, wz, W.w + 0.2, W.d + 0.2, rot, y - 2, y + W.peak + 2, 'house');
  }
  for (const sx of [-1, 1]) {
    const p = toWorld(px + sx * (pw / 2 - 0.12), 0, zf + pd - 0.12);
    ctx.colliders.addCircle(p.x, p.z, 0.14, y, y + 3, 'post');
  }

  const rectW = (lx0, lx1, lz0, lz1) => {
    const a = toWorld(lx0, 0, lz0), c = toWorld(lx1, 0, lz1);
    return { cx: (a.x + c.x) / 2, cz: (a.z + c.z) / 2, sx: lx1 - lx0, sz: lz1 - lz0, rot };
  };
  // the whole outline's box, for systems that want corners (LeaningMan)
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (const W of wings) { a0 = Math.min(a0, W.x0); a1 = Math.max(a1, W.x1); b0 = Math.min(b0, W.z0); b1 = Math.max(b1, W.z1); }
  const matrix = m.clone().multiply(new THREE.Matrix4().makeTranslation((a0 + a1) / 2, 0, (b0 + b1) / 2));

  return {
    porchBox: { ...rectW(px - pw / 2, px + pw / 2, zf, zf + pd), top: y + BASE },
    stepBox: { ...rectW(doorX - 0.75, doorX + 0.75, zf + pd, zf + pd + 0.7), top: y + BASE * 0.5 },
    door: toWorld(doorX, BASE, zf + 0.6),
    porch: toWorld(px, BASE, zf + pd * 0.5),
    steps: toWorld(doorX, 0, zf + pd + 0.8),
    porchLamp, width: a1 - a0, depth: b1 - b0, height: main.peak, rot, matrix,
    wings: wings.length, garage: !!gDoor,
  };
}

// A wing's roof, in the house's frame: gable, hip or flat, with overhangs, a dark
// underside, fascia and gutters, and downspouts at the corners.
function roof(b, W, color, siding, trim) {
  const top = W.top, rh = W.rh;
  b.push();
  b.translate(W.cx, 0, W.cz);
  if (!W.ridgeX) b.rotateY(Math.PI / 2);
  const L = W.ridgeX ? W.w : W.d, S = W.ridgeX ? W.d : W.w;      // along and across the ridge
  if (W.kind === 'flat') {
    b.paint('#3b3b3d', SURF.concrete, 0);
    b.box(0, top + 0.12, 0, L + 0.3, 0.24, S + 0.3, { bottom: true });
    b.paint(trim, SURF.planks, 0);
    b.box(0, top + 0.06, S / 2 + 0.16, L + 0.32, 0.3, 0.04);
    b.box(0, top + 0.06, -S / 2 - 0.16, L + 0.32, 0.3, 0.04);
    b.pop();
    return;
  }
  const o = 0.4, s = rh / (S / 2), th = 0.14;
  const ye = top - s * o, yr = top + rh;
  const zf = S / 2 + o, zb = -S / 2 - o;
  const plane = (A, Bv, C, D, up) => {
    b.paint(color, SURF.shingles, 0);
    const lift = (p) => [p[0], p[1] + th, p[2]];
    b.quadOut(lift(A), lift(Bv), lift(C), lift(D), up);
    b.paint('#18171b', SURF.plain, 0);
    b.quadOut(A, Bv, C, D, [-up[0], -up[1], -up[2]]);
  };
  if (W.kind === 'hip') {
    const xo = L / 2 + o, lr = Math.max(0, L / 2 - S / 2);
    plane([-xo, ye, zf], [xo, ye, zf], [lr, yr, 0], [-lr, yr, 0], [0, 1, 1]);
    plane([xo, ye, zb], [-xo, ye, zb], [-lr, yr, 0], [lr, yr, 0], [0, 1, -1]);
    plane([xo, ye, zf], [xo, ye, zb], [lr, yr, 0], [lr, yr, 0], [1, 1, 0]);
    plane([-xo, ye, zb], [-xo, ye, zf], [-lr, yr, 0], [-lr, yr, 0], [-1, 1, 0]);
    b.paint(trim, SURF.planks, 0);
    b.box(0, ye + th / 2, zf, 2 * xo, th + 0.06, 0.06);
    b.box(0, ye + th / 2, zb, 2 * xo, th + 0.06, 0.06);
    b.box(xo, ye + th / 2, 0, 0.06, th + 0.06, 2 * zf);
    b.box(-xo, ye + th / 2, 0, 0.06, th + 0.06, 2 * zf);
  } else {
    const x0 = -L / 2 - 0.3, x1 = L / 2 + 0.3;
    b.paint(siding, SURF.siding, 0);
    b.tri([L / 2, top, -S / 2], [L / 2, yr, 0], [L / 2, top, S / 2]);
    b.tri([-L / 2, top, S / 2], [-L / 2, yr, 0], [-L / 2, top, -S / 2]);
    plane([x0, ye, zf], [x1, ye, zf], [x1, yr, 0], [x0, yr, 0], [0, 1, 1]);
    plane([x1, ye, zb], [x0, ye, zb], [x0, yr, 0], [x1, yr, 0], [0, 1, -1]);
    b.paint(trim, SURF.planks, 0);
    b.box(0, ye + th / 2, zf, x1 - x0, th + 0.06, 0.06);
    b.box(0, ye + th / 2, zb, x1 - x0, th + 0.06, 0.06);
    b.box(0, yr + th, 0, x1 - x0 + 0.02, 0.1, 0.18);
    // rake boards up the gable ends
    for (const ex of [x0, x1]) for (const sz of [-1, 1]) {
      const zA = sz * zf, mzv = zA / 2, my = (ye + yr) / 2 + th, len = Math.hypot(zf, yr - ye);
      b.push(); b.translate(ex, my, mzv); b.rotateX(sz * Math.atan2(yr - ye, zf)); b.box(0, 0, 0, 0.06, 0.2, len); b.pop();
    }
  }
  // gutters along the eaves, downspouts at the corners
  b.paint('#77766f', SURF.metal, 0);
  const gx = W.kind === 'hip' ? L / 2 + o : L / 2 + 0.3;
  for (const sz of [-1, 1]) {
    b.box(0, ye - 0.02, sz * (zf + 0.07), 2 * gx, 0.13, 0.13);
    for (const sx of [-1, 1]) b.box(sx * (L / 2 + 0.06), ye / 2, sz * (S / 2 + 0.08), 0.08, ye, 0.08, { top: true, bottom: true });
  }
  b.pop();
}
