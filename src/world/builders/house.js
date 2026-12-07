import * as THREE from 'three';
import { SURF } from '../../render/GeometryBuilder.js';
import { LAMP_COLOR } from '../../render/LightManager.js';

export const SIDING = ['#56665a', '#7b7461', '#4f5a66', '#6e5a4a', '#8a8577', '#3f4a45', '#6a4e45', '#5d5f6e', '#77705e'];
export const TRIM = ['#cfc8b8', '#b9b4a6', '#2b2b2d', '#d8d2c2'];
export const ROOF = ['#2b2a2e', '#3a2f2a', '#26302c', '#302f38'];
export const DOOR = ['#3a2418', '#1f2a33', '#5a1e1a', '#2c3a2c', '#bdb6a4'];
export const GLOW = ['#ffb066', '#ffc58a', '#ffa860', '#ffd2a0'];
const TV = '#7f98ff';

// Window in wall-local space: the wall is the plane z = 0, outward is +z.
// Lit windows are also recorded in `out` so they can light the yard and show
// from far away (FarLights).
export function windowAt(b, wx, wy, ww, wh, lit, trim, rng, out) {
  let color = null, strength = 0;
  if (lit) {
    color = rng.chance(0.08) ? TV : rng.pick(GLOW);
    strength = rng.float(1.6, 3.0);
    b.paint(color, SURF.glass, strength);
  } else b.paint('#0c0e15', SURF.glass, 0);
  b.quad([wx - ww / 2, wy - wh / 2, 0.02], [wx + ww / 2, wy - wh / 2, 0.02], [wx + ww / 2, wy + wh / 2, 0.02], [wx - ww / 2, wy + wh / 2, 0.02]);
  // curtains are drawn by the room behind the glass (render/shaders/rooms.js)
  const curtain = false;
  if (lit && out) {
    out.push({
      position: new THREE.Vector3(wx, wy, -0.3).applyMatrix4(b.m),
      normal: new THREE.Vector3(0, 0, 1).transformDirection(b.m),
      color, strength: strength * (curtain ? 0.6 : 1) * (ww * wh) / 1.4, tv: color === TV,
    });
  }
  if (curtain) {
    // Drawn curtain: a dimmer panel over half the glass.
    b.paint('#ffa45c', SURF.plain, 0.6);
    const side = rng.sign();
    b.quad([wx + (side < 0 ? -ww / 2 : 0), wy - wh / 2, 0.025], [wx + (side < 0 ? 0 : ww / 2), wy - wh / 2, 0.025],
      [wx + (side < 0 ? 0 : ww / 2), wy + wh / 2, 0.025], [wx + (side < 0 ? -ww / 2 : 0), wy + wh / 2, 0.025]);
  }
  b.paint(trim, SURF.planks, 0);
  b.box(wx, wy + wh / 2 + 0.06, 0.05, ww + 0.24, 0.12, 0.1);
  b.box(wx, wy - wh / 2 - 0.07, 0.08, ww + 0.34, 0.12, 0.16);
  b.box(wx - ww / 2 - 0.06, wy, 0.05, 0.12, wh, 0.1);
  b.box(wx + ww / 2 + 0.06, wy, 0.05, 0.12, wh, 0.1);
  b.box(wx, wy, 0.04, 0.05, wh, 0.05);
  b.box(wx, wy, 0.04, ww, 0.05, 0.05);
}

// Enter a wall's local frame. side: front (+z), back, right (+x), left.
function wall(b, side, w, d) {
  b.push();
  if (side === 'front') b.translate(0, 0, d / 2);
  if (side === 'back') { b.rotateY(Math.PI); b.translate(0, 0, d / 2); }
  if (side === 'right') { b.rotateY(Math.PI / 2); b.translate(0, 0, w / 2); }
  if (side === 'left') { b.rotateY(-Math.PI / 2); b.translate(0, 0, w / 2); }
}

// Gable roof with its ridge along local x, over a w x d footprint.
function gableRoof(b, w, d, yT, rh, o, roofColor, sidingColor) {
  const s = rh / (d / 2);
  const ye = yT - s * o, yr = yT + rh;
  const x0 = -w / 2 - o, x1 = w / 2 + o, zf = d / 2 + o, zb = -d / 2 - o;
  const th = 0.14;
  b.paint(sidingColor, SURF.siding, 0);
  b.tri([w / 2, yT, -d / 2], [w / 2, yr, 0], [w / 2, yT, d / 2]);
  b.tri([-w / 2, yT, d / 2], [-w / 2, yr, 0], [-w / 2, yT, -d / 2]);
  b.paint(roofColor, SURF.shingles, 0);
  b.quad([x0, ye + th, zf], [x1, ye + th, zf], [x1, yr + th, 0], [x0, yr + th, 0]);
  b.quad([x1, ye + th, zb], [x0, ye + th, zb], [x0, yr + th, 0], [x1, yr + th, 0]);
  b.paint('#18171b', SURF.plain, 0);
  b.quad([x0, yr, 0], [x1, yr, 0], [x1, ye, zf], [x0, ye, zf]);
  b.quad([x1, yr, 0], [x0, yr, 0], [x0, ye, zb], [x1, ye, zb]);
  // Fascia boards along the eaves and the rake ends.
  b.box(0, ye + th / 2, zf, x1 - x0, th + 0.06, 0.06);
  b.box(0, ye + th / 2, zb, x1 - x0, th + 0.06, 0.06);
  b.box(0, yr + th, 0, x1 - x0 + 0.02, 0.1, 0.18);
}

// Builds one house in world space through `b` and registers its colliders
// and porch light. Returns anchors other systems use (door, porch, lamp).
// Optional real size: w (along the street) and d (back from it), from the map's
// footprint; stories from its height when known.
export function buildHouse(b, rng, { x, y, z, rot, w: W, d: D, stories: S }, ctx) {
  const w = W ?? rng.float(8, 11.5), d = D ?? rng.float(7.5, 10);
  const stories = S ?? (rng.chance(0.4) ? 2 : 1);
  const wallH = stories * 2.9;
  const base = 0.55;
  const yT = base + wallH;
  const siding = rng.pick(SIDING), trim = rng.pick(TRIM), roof = rng.pick(ROOF);
  const litChance = rng.float(0.2, 0.75);
  const ridgeAlongX = rng.chance(0.65);
  const rh = (ridgeAlongX ? d : w) / 2 * rng.float(0.55, 0.85);

  const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(rot));
  const toWorld = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(m);

  b.push();
  b.apply(m);
  b.setAO(y, 1.8, 0.45);

  // Foundation + body.
  b.paint('#55534e', SURF.concrete, 0);
  b.block(0, -1.4, 0, w + 0.2, base + 1.4, d + 0.2);
  b.paint(siding, SURF.siding, 0);
  b.block(0, base, 0, w, wallH, d, { bottom: true });
  b.paint(trim, SURF.planks, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.block(sx * (w / 2 - 0.05), base, sz * (d / 2 - 0.05), 0.16, wallH, 0.16);

  // Roof + chimney.
  if (ridgeAlongX) gableRoof(b, w, d, yT, rh, 0.45, roof, siding);
  else { b.push(); b.rotateY(Math.PI / 2); gableRoof(b, d, w, yT, rh, 0.45, roof, siding); b.pop(); }
  b.paint(rng.chance(0.5) ? '#5a3a30' : '#4a4644', SURF.brick, 0);
  const chx = rng.sign() * w * 0.25, chz = -d * 0.2;
  b.block(chx, yT, chz, 0.8, rh + 1.2, 0.8);
  b.paint('#222', SURF.plain, 0);
  b.block(chx, yT + rh + 1.2, chz, 0.95, 0.12, 0.95);

  // Front: door, windows, porch.
  const windows = [];
  const doorX = rng.float(-1.2, 1.2);
  wall(b, 'front', w, d);
  b.paint(rng.pick(DOOR), SURF.planks, 0);
  b.box(doorX, base + 1.05, 0.04, 1.0, 2.1, 0.08);
  b.paint(trim, SURF.planks, 0);
  b.box(doorX, base + 2.18, 0.06, 1.3, 0.14, 0.12);
  b.box(doorX - 0.58, base + 1.05, 0.06, 0.12, 2.1, 0.12);
  b.box(doorX + 0.58, base + 1.05, 0.06, 0.12, 2.1, 0.12);
  for (let s = 0; s < stories; s++) {
    const wy = base + s * 2.9 + 1.55;
    const slots = s === 0 ? [-w / 2 + 1.6, w / 2 - 1.6] : [-w / 2 + 1.6, 0, w / 2 - 1.6];
    for (const wx of slots) if (Math.abs(wx - doorX) > 1.5) windowAt(b, wx, wy, 1.1, 1.35, rng.chance(litChance), trim, rng, windows);
  }
  b.pop();
  for (const side of ['left', 'right', 'back']) {
    const span = side === 'back' ? w : d;
    wall(b, side, w, d);
    for (let s = 0; s < stories; s++) {
      const n = span > 9 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const wx = n === 1 ? rng.float(-1, 1) : (i === 0 ? -span / 4 : span / 4);
        windowAt(b, wx, base + s * 2.9 + 1.55, 1.0, 1.25, rng.chance(litChance * 0.7), trim, rng, windows);
      }
    }
    b.pop();
  }

  // Porch.
  const pw = Math.min(w - 0.6, rng.float(3.6, 6)), pd = 2.1, ph = 2.55;
  const px = THREE.MathUtils.clamp(doorX, -w / 2 + pw / 2, w / 2 - pw / 2);
  b.paint('#5b4a3c', SURF.planks, 0);
  b.block(px, -0.3, d / 2 + pd / 2, pw, base + 0.3, pd);
  b.paint('#4f4f4a', SURF.concrete, 0);
  b.block(doorX, -0.3, d / 2 + pd + 0.35, 1.5, 0.3 + base * 0.5, 0.7);
  b.paint(trim, SURF.planks, 0);
  for (const sx of [-1, 1]) b.block(px + sx * (pw / 2 - 0.12), base, d / 2 + pd - 0.12, 0.16, ph, 0.16);
  for (const sx of [-1, 1]) {
    const rx0 = px + sx * (pw / 2 - 0.12), rx1 = doorX + sx * 0.8;
    const len = Math.abs(rx1 - rx0);
    if (len > 0.3) b.block((rx0 + rx1) / 2, base + 0.85, d / 2 + pd - 0.12, len, 0.08, 0.08);
  }
  b.paint(roof, SURF.shingles, 0);
  b.block(px, base + ph, d / 2 + pd / 2 - 0.05, pw + 0.4, 0.14, pd + 0.4);

  // Porch light fixture.
  const lampLocal = [doorX + 0.85, base + 2.05, d / 2 + 0.16];
  const porchOn = rng.chance(0.7);
  b.paint('#1b1b1d', SURF.metal, 0);
  b.box(lampLocal[0], lampLocal[1], d / 2 + 0.07, 0.18, 0.32, 0.14);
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

  // Window light: a wide, dim spot from just inside each lit window, aimed out,
  // so yards get warm pools and the house shows from the ridge.
  for (const wdw of windows) {
    ctx.lights.addLamp({
      position: wdw.position, direction: wdw.normal.clone().setY(-0.35),
      color: wdw.color, intensity: 0.9 * wdw.strength, range: 7, outer: 1.25, inner: 0.55,
      cone: false, halo: 0, kind: wdw.tv ? 'window_tv' : 'window', group: ctx.group,
    });
  }

  // Colliders: boxes turned with the house (real houses sit at any angle).
  const aabb = (lx0, lx1, lz0, lz1, minY, maxY) => {
    const a = toWorld(lx0, 0, lz0), c = toWorld(lx1, 0, lz1);
    ctx.colliders.addOBox((a.x + c.x) / 2, (a.z + c.z) / 2, lx1 - lx0, lz1 - lz0, rot, minY, maxY, 'house');
  };
  aabb(-w / 2 - 0.1, w / 2 + 0.1, -d / 2 - 0.1, d / 2 + 0.1, y - 2, y + yT + rh + 2);
  for (const sx of [-1, 1]) {
    const p = toWorld(px + sx * (pw / 2 - 0.12), 0, d / 2 + pd - 0.12);
    ctx.colliders.addCircle(p.x, p.z, 0.14, y, y + 3, 'post');
  }

  const rectW = (lx0, lx1, lz0, lz1) => {
    const a = toWorld(lx0, 0, lz0), c = toWorld(lx1, 0, lz1);
    return { cx: (a.x + c.x) / 2, cz: (a.z + c.z) / 2, sx: lx1 - lx0, sz: lz1 - lz0, rot };
  };

  return {
    porchBox: { ...rectW(px - pw / 2, px + pw / 2, d / 2, d / 2 + pd), top: y + base },
    stepBox: { ...rectW(doorX - 0.75, doorX + 0.75, d / 2 + pd, d / 2 + pd + 0.7), top: y + base * 0.5 },
    door: toWorld(doorX, base, d / 2 + 0.6),
    porch: toWorld(px, base, d / 2 + pd * 0.5),
    steps: toWorld(doorX, 0, d / 2 + pd + 0.8),
    porchLamp, width: w, depth: d, height: yT + rh, rot, matrix: m,
  };
}
