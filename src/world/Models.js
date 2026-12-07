import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createWorldMaterial } from '../render/WorldMaterial.js';
import { SURF } from '../render/GeometryBuilder.js';
import { LAMP_COLOR } from '../render/LightManager.js';
import { Interior } from './Interior.js';

// Downloaded building models (Sketchfab, CC-BY: credits in docs/art/REFERENCES.md §4).
// Files live in assets/models/<id>/, local only (the repo's LFS is full); a missing
// file is fine, the data-built house goes up instead (builders/house2.js).
//   model.glb      the download, untouched
//   model.hi.glb   slimmed for High and Ultra, model.lo.glb for the rest
//                  (tools/models/optimize.mjs: colour textures only, 1024 / 512 px)
//
// Loading happens in World.load, before anything is drawn, so nothing pops in.
// Each model is baked into one mesh per texture and drawn with the world material,
// so the moon, lamps, shadows and fog light it like everything else:
//   - faces pointing up get the 'planks' surface, so snow settles on roofs, porches
//     and canopies (and not on walls);
//   - glass (by material name or transparency) gets SURF.glass: dark, with a Fresnel
//     sky reflection and the moon's glint. Each window pane is found (connected glass
//     triangles), and a house lights a few of them like the data-built houses do.
//
// Per model:
//   yaw     turns it so its front faces +z (the street, in the house frame of
//           builders/house2.js; a gas station's pumps face the road)
//   fit     true: scale it to the footprint (its units aren't metres); otherwise it
//           keeps its own metres, nudged at most 25% toward the footprint
//   crop    keep only parts within r metres of the parts whose material matches
//           (a model that came as a whole street scene)
//   dark    no lit windows, no porch light (abandoned)
//   doors   [{ box: [x0, x1, y0, y1, z0, z1], hinge: [x, z], swing }]: triangles
//           inside the box (in the baked frame: centred, ground at 0, unscaled) are
//           cut out into a door leaf that turns about the hinge (entities/Door.js);
//           swing is +1 or -1 (which way it opens)
//   enter   a house the player goes into: walls, floors and stairs come from the
//           model itself (world/Interior.js) instead of one box collider
//   ground  the model-space height of its ground (default: its lowest point)
//   drop    leave out meshes whose node name matches (brand lettering, sign text)
//   scrub   { name, max }: in meshes whose node name matches, leave out the loose
//           pieces smaller than max metres (letters modelled into a canopy fascia)
// No real business names or logos in the city: every brand on a model goes.

export const MODELS = {
  // houses
  american_house: { uid: '798ffaeadacf4e08a2665785422fb45d', name: 'American House', author: 'AleixoAlonso', yaw: 0 },
  mayflower_371: { uid: '9784bb9cec634ccb911b889ef5cb1c57', name: 'House: "May-Flower" (Design 371)', author: 'AleixoAlonso', yaw: 0 },
  mayflower_39: { uid: '1ff9aaa72bc24037ac3e3e08c9a35e33', name: 'House: "May-Flower" (Design 39)', author: 'AleixoAlonso', yaw: 0 },
  glenwood_45: { uid: '686f14daaeef42fe82420890813002fd', name: 'House: "Glenwood" (Design 45)', author: 'AleixoAlonso', yaw: 0 },
  glenwood_45r3: { uid: '11938985da024a64b3d927c8ef9b8abe', name: 'House: "Glenwood" (Design 45-R3)', author: 'AleixoAlonso', yaw: 0 },
  fleetwood_50: { uid: 'bd4f4d5b7fca476cb7d260a605192bc2', name: 'House: "Fleetwood" (Design 50)', author: 'AleixoAlonso', yaw: 0 },
  ranch_style: { uid: '020c8c23a4f845c1852a89b089d0bcaa', name: 'Ranch-Style House', author: 'rcfranklin', yaw: 0, enter: true },
  ranch_house_1: { uid: 'b571a6ca64744add8ae09111e33ebfa2', name: 'Ranch House 1', author: 'DLM96', yaw: 0 },
  countryside_home: { uid: '6b456f3c136a462ba1b4147dde93df2a', name: 'Countryside Home in USA', author: 'deerdesign.vn', yaw: 0, fit: true },
  suburban_v2: {
    uid: '92b305cf37ad4b0daec1630028e4499c', name: 'Suburban House V2', author: 'strielecki', yaw: 0, enter: true,
    // the front French doors, two leaves opening inward
    doors: [
      { box: [-3.62, -2.3, 0.42, 2.9, 1.15, 1.75], hinge: [-3.5, 1.45], swing: -1 },
      { box: [-2.55, -1.15, 0.42, 2.9, 1.15, 1.75], hinge: [-1.35, 1.45], swing: 1 },
    ],
  },
  old_wooden_enterable: { uid: '7f496b3002d24341a618408cb8221e8c', name: 'Old | House | Wooden | Enterable | Rusty', author: 'yadrogames', yaw: 0, dark: true, enter: true },
  abandoned_house: { uid: 'a0c01ce35a474545b805c0739806aace', name: 'Abandoned House', author: 'Sengchor', yaw: 0, dark: true },
  old_wooden_house: { uid: '46a06fe6dbbe4be6999c5c51dde9ec4b', name: 'Old wooden house', author: 'Major_Nasya', yaw: 0, fit: true, dark: true },
  // gas stations
  old_gas_station: { uid: 'ad5f6816d35a4944a034b80443a62cfa', name: 'old Gas Station', author: 'WardsterSAW', yaw: 0, gas: true, drop: /gasSignText/i },
  gas_station_e: { uid: 'eeb913b90b4344ddbd7852f82a7ef160', name: 'Gas station', author: 'Elbolilloduro', yaw: 0, gas: true, crop: { near: /fuel_pump/i, r: 32 }, ground: 0,
    // its store is a parody of a real chain: logo and pylon go; so do the scene's backdrop
    // cards, road and trees (the city has its own)
    drop: /6twelve_Logo|6twelve_Sign_6twelve|Backgrounds|^Road|^Trees|^Bushs/i },
  gas_station_d: { uid: 'e8110747d251423f97c2f6c2f32e8ca4', name: 'A GAS STATION', author: 'drcrazzie', yaw: 0, gas: true, scrub: { name: /SPBU_Roof/i, max: 0.6 } },
};

const GLASS = /glass|window|vidrio|cristal|vitre/i;
const GLOW = ['#ffb066', '#ffc58a', '#ffa860', '#ffd2a0'];

// The glTF scenes of every model present, slim versions by tier. { id: scene }
// onDone(done, count): optional, after each model (the loading screen)
export async function loadModelScenes(tier, ids = Object.keys(MODELS), onDone = null) {
  let done = 0;
  const loader = new GLTFLoader();
  const which = tier === 'high' || tier === 'ultra' ? 'hi' : 'lo';
  const out = {};
  await Promise.all(ids.map(async (id) => {
    for (const f of [`model.${which}.glb`, 'model.glb']) {
      const url = `assets/models/${id}/${f}`;
      try {
        const head = await fetch(url, { method: 'HEAD' });
        if (!head.ok) continue;
        out[id] = (await loader.loadAsync(url)).scene;
        onDone?.(++done, ids.length);
        return;
      } catch (e) {
        console.warn(`[models] ${id}/${f} failed to load`, e);
      }
    }
    onDone?.(++done, ids.length);
  }));
  return out;
}

// One merged geometry per material, in the model's frame (its yaw applied), the
// building's footprint centred on the origin and the ground at y = 0.
export function bakeModel(scene, def, lights) {
  scene.updateMatrixWorld(true);
  let parts = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const name = `${o.name}|${o.parent ? o.parent.name : ''}`;
    if (def.drop && def.drop.test(name)) return;
    const scrub = def.scrub && def.scrub.name.test(name) ? def.scrub.max : 0;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    src.applyMatrix4(o.matrixWorld);
    if (def.yaw) src.rotateY(def.yaw);
    const groups = Array.isArray(o.material) && src.groups.length ? src.groups : [{ start: 0, count: src.attributes.position.count, materialIndex: 0 }];
    for (const g of groups) {
      const geo = scrub ? keepBig(slice(src, g.start, g.count), scrub) : slice(src, g.start, g.count);
      if (!geo.attributes.position.count) continue;
      geo.computeBoundingBox();
      parts.push({ mat: mats[g.materialIndex] || mats[0], geo });
    }
  });
  if (def.crop) {
    const c = new THREE.Vector3(), anchor = new THREE.Box3();
    for (const p of parts) if (def.crop.near.test(p.mat.name || '')) anchor.union(p.geo.boundingBox);
    if (!anchor.isEmpty()) {
      anchor.getCenter(c);
      parts = parts.filter((p) => {
        const b = p.geo.boundingBox, pc = b.getCenter(new THREE.Vector3());
        const big = b.max.x - b.min.x > def.crop.r * 2 || b.max.z - b.min.z > def.crop.r * 2;
        return !big && Math.hypot(pc.x - c.x, pc.z - c.z) < def.crop.r;
      });
    }
  }
  // the building: parts that stand up (not driveway, lawn or sidewalk slabs)
  const all = new THREE.Box3(), bld = new THREE.Box3();
  for (const p of parts) {
    all.union(p.geo.boundingBox);
    if (p.geo.boundingBox.max.y - p.geo.boundingBox.min.y > 0.6) bld.union(p.geo.boundingBox);
  }
  if (bld.isEmpty()) bld.copy(all);
  const cx = (bld.min.x + bld.max.x) / 2, cz = (bld.min.z + bld.max.z) / 2, y0 = def.ground ?? all.min.y;
  const byMat = new Map();
  for (const p of parts) {
    if (!byMat.has(p.mat)) byMat.set(p.mat, []);
    byMat.get(p.mat).push(clean(p.geo));
  }
  const meshes = [], doorParts = [];
  for (const [mat, geos] of byMat) {
    const geo = mergeGeometries(geos, false);
    if (!geo) continue;
    geo.translate(-cx, -y0, -cz);
    const glass = GLASS.test(mat.name || '') || (mat.transparent && mat.opacity < 0.7) || mat.transmission > 0.2;
    surfaces(geo, glass);
    if (def.doors) {
      def.doors.forEach((d, i) => {
        const leaf = cutBox(geo, d.box);
        if (!leaf) return;
        leaf.computeBoundingSphere();
        (doorParts[i] ||= []).push({ geometry: leaf, mat, glass });
      });
    }
    geo.computeBoundingSphere();
    const tex = glass ? null : mat.map || null;
    if (tex) { tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; }
    const tint = glass ? new THREE.Color('#0c0e15') : (mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1));
    const material = createWorldMaterial(lights, { map: tex, tint, side: THREE.DoubleSide });
    meshes.push({ geometry: geo, material, glass, panes: glass ? panesOf(geo) : null, _src: mat });
  }
  // door leaves share the house's materials
  const doors = (def.doors || []).map((d, i) => ({ ...d, meshes: (doorParts[i] || []).map((p) => {
    const m = meshes.find((q) => q.geometry && q.material && q._src === p.mat);
    return { geometry: p.geometry, material: m ? m.material : null, src: p.mat, glass: p.glass };
  }) }));
  return {
    meshes, doors,
    w: bld.max.x - bld.min.x, d: bld.max.z - bld.min.z, h: all.max.y - y0,
    lot: [all.min.x - cx, all.max.x - cx, all.min.z - cz, all.max.z - cz],
  };
}

function slice(geo, start, count) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const a = geo.attributes[name];
    if (!a) continue;
    const arr = new Float32Array(count * a.itemSize);
    for (let i = 0; i < count; i++) for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.getComponent(start + i, k);
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  return out;
}

// Moves the triangles wholly inside box [x0, x1, y0, y1, z0, z1] out of
// geo (in place) into a new geometry; null if there are none.
function cutBox(geo, [x0, x1, y0, y1, z0, z1]) {
  const pos = geo.attributes.position, nTri = pos.count / 3, keep = [], cut = [];
  for (let t = 0; t < nTri; t++) {
    let inside = true;
    for (let v = t * 3; v < t * 3 + 3 && inside; v++) {
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      inside = x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1;
    }
    // not the floor strip at the bottom of the box (a leaf stands up out of it)
    if (inside) inside = Math.max(pos.getY(t * 3), pos.getY(t * 3 + 1), pos.getY(t * 3 + 2)) > y0 + 0.1;
    (inside ? cut : keep).push(t);
  }
  if (!cut.length) return null;
  const pick = (list) => {
    const out = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) {
      const a = geo.attributes[name], k = a.itemSize, arr = new Float32Array(list.length * 3 * k);
      list.forEach((t, i) => { for (let j = 0; j < 3 * k; j++) arr[i * 3 * k + j] = a.array[t * 3 * k + j]; });
      out.setAttribute(name, new THREE.BufferAttribute(arr, k));
    }
    return out;
  };
  const leaf = pick(cut), rest = pick(keep);
  for (const name of Object.keys(rest.attributes)) geo.setAttribute(name, rest.attributes[name]);
  return leaf;
}

// The triangles of a geometry minus its loose pieces (joined by shared corners)
// whose bounding box is smaller than max metres every way.
function keepBig(geo, max) {
  const pos = geo.attributes.position, nTri = pos.count / 3;
  const parent = new Int32Array(nTri).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const seen = new Map();
  for (let v = 0; v < pos.count; v++) {
    const key = `${Math.round(pos.getX(v) * 1000)},${Math.round(pos.getY(v) * 1000)},${Math.round(pos.getZ(v) * 1000)}`;
    const t = (v / 3) | 0, o = seen.get(key);
    if (o === undefined) seen.set(key, t); else parent[find(t)] = find(o);
  }
  const box = new Map(), p = new THREE.Vector3();
  for (let v = 0; v < pos.count; v++) {
    const r = find((v / 3) | 0);
    if (!box.has(r)) box.set(r, new THREE.Box3());
    box.get(r).expandByPoint(p.fromBufferAttribute(pos, v));
  }
  const s = new THREE.Vector3(), keep = [];
  for (let t = 0; t < nTri; t++) {
    box.get(find(t)).getSize(s);
    if (Math.max(s.x, s.y, s.z) >= max) keep.push(t);
  }
  if (keep.length === nTri) return geo;
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.attributes[name], k = a.itemSize, arr = new Float32Array(keep.length * 3 * k);
    keep.forEach((t, i) => { for (let j = 0; j < 3 * k; j++) arr[i * 3 * k + j] = a.array[t * 3 * k + j]; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, k));
  }
  return out;
}

// Every part with the same attributes, so they merge.
function clean(g) {
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.color) {
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  } else if (g.attributes.color.itemSize === 4) {
    const s = g.attributes.color, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = s.getX(i); c[i * 3 + 1] = s.getY(i); c[i * 3 + 2] = s.getZ(i); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  return g;
}

// Up-facing and low (under 0.5 m: the model's own driveway, walks, porch steps, a
// station forecourt) is pavement people shovel; up-facing higher is roof that holds snow.
function surfaces(geo, glass) {
  const n = geo.attributes.position.count, nor = geo.attributes.normal, pos = geo.attributes.position, srf = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) srf[i * 2 + 1] = glass ? SURF.glass : nor.getY(i) > 0.4 ? (pos.getY(i) < 0.5 ? SURF.concrete : SURF.planks) : SURF.siding;
  geo.setAttribute('surf', new THREE.BufferAttribute(srf, 2));
}

// Window panes: glass triangles joined by shared corners. [{ tris: [first vertex
// of each], c: centre, n: outward normal (horizontal), area }]
function panesOf(geo) {
  const pos = geo.attributes.position, nTri = pos.count / 3;
  const parent = new Int32Array(nTri).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const seen = new Map();
  for (let t = 0; t < nTri; t++) for (let k = 0; k < 3; k++) {
    const v = t * 3 + k;
    const key = `${Math.round(pos.getX(v) * 200)},${Math.round(pos.getY(v) * 200)},${Math.round(pos.getZ(v) * 200)}`;
    const o = seen.get(key);
    if (o === undefined) seen.set(key, t); else parent[find(t)] = find(o);
  }
  const groups = new Map();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < nTri; t++) {
    const r = find(t);
    if (!groups.has(r)) groups.set(r, { tris: [], c: new THREE.Vector3(), n: new THREE.Vector3(), area: 0 });
    const g = groups.get(r);
    a.fromBufferAttribute(pos, t * 3); b.fromBufferAttribute(pos, t * 3 + 1); c.fromBufferAttribute(pos, t * 3 + 2);
    n.subVectors(b, a).cross(c.clone().sub(a));
    const ar = n.length() / 2;
    g.tris.push(t * 3);
    g.c.addScaledVector(a.add(b).add(c), ar / 3);
    g.area += ar;
  }
  // a window is often many small panes (muntins between them): panes whose middles
  // are close on the same wall are one window, lit together
  const list = [...groups.values()].filter((g) => g.area > 0.01);
  for (const g of list) g.c.multiplyScalar(1 / g.area);
  const used = new Uint8Array(list.length), merged = [];
  for (let i = 0; i < list.length; i++) {
    if (used[i]) continue;
    const w = { tris: [...list[i].tris], c: list[i].c.clone().multiplyScalar(list[i].area), n: new THREE.Vector3(), area: list[i].area };
    used[i] = 1;
    for (let grow = true; grow;) {
      grow = false;
      const wc = w.c.clone().multiplyScalar(1 / w.area);
      for (let j = 0; j < list.length; j++) {
        if (used[j]) continue;
        const q = list[j].c;
        if (Math.abs(q.y - wc.y) < 1.1 && Math.hypot(q.x - wc.x, q.z - wc.z) < 0.9 + Math.sqrt(w.area) * 0.5) {
          used[j] = 1; grow = true;
          w.tris.push(...list[j].tris); w.c.addScaledVector(q, list[j].area); w.area += list[j].area;
        }
      }
    }
    merged.push(w);
  }
  const out = [];
  for (const g of merged) {
    if (g.area < 0.15) continue;
    g.c.multiplyScalar(1 / g.area);
    // outward: away from the building's middle, horizontal
    g.n.set(g.c.x, 0, g.c.z);
    if (g.n.lengthSq() < 1e-6) g.n.set(0, 0, 1);
    g.n.normalize();
    out.push(g);
  }
  return out;
}

// Puts a baked model on a footprint: x, z its centre, rot the house frame (local +z
// faces the street), w x d the footprint in that frame, y the ground. Registers a
// collider, lit windows with their yard light, and a porch lamp; returns the same
// anchors as builders/house.js (door, porch, steps...) so story code doesn't care.
export function placeModel(world, baked, def, { x, y, z, rot, w, d }, rng, ctx) {
  let s;
  if (def.fit) s = Math.sqrt((w * d) / (baked.w * baked.d));
  // never shrunk (owner, 2026-12-06: houses read too small); grown up to 35% to fill
  // the real outline
  else s = THREE.MathUtils.clamp(Math.sqrt((w * d) / (baked.w * baked.d)), 1.0, 1.35);
  // a house is never taller than a real two-and-a-half storey one (11 m to the ridge)
  if (!def.gas) s = Math.min(s, 11 / baked.h);
  const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(rot)).multiply(new THREE.Matrix4().makeScale(s, s, s));
  const windows = [];
  const litChance = def.dark || def.gas ? 0 : rng.float(0.2, 0.6);
  for (const part of baked.meshes) {
    let geo = part.geometry;
    if (part.glass && litChance > 0 && part.panes.length) {
      // this house's lit rooms: a copy of the glass with some panes glowing
      geo = geo.clone();
      const col = geo.attributes.color, srf = geo.attributes.surf;
      for (const p of part.panes) {
        if (!rng.chance(litChance)) continue;
        const glow = new THREE.Color(rng.pick(GLOW)), k = rng.float(1.3, 2.4);
        for (const t of p.tris) for (let v = t; v < t + 3; v++) { col.setXYZ(v, glow.r, glow.g, glow.b); srf.setX(v, k); }
        if (windows.length < 6 && p.area > 0.4) windows.push({ p, color: glow, k });
      }
    }
    const mesh = new THREE.Mesh(geo, part.material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(m);
    mesh.matrixWorld.copy(m);
    world.scene.add(mesh);
    world.addCullable(mesh);
  }
  const toWorld = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(m);
  // door leaves: their own meshes, turned by entities/Door.js; closed, each has a
  // thin collider along its leaf
  const doors = [];
  for (const d of baked.doors || []) {
    const parts = [];
    for (const p of d.meshes) {
      if (!p.material) continue;
      const mesh = new THREE.Mesh(p.geometry, p.material);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(m);
      mesh.matrixWorld.copy(m);
      world.scene.add(mesh);
      parts.push(mesh);
    }
    if (!parts.length) continue;
    const [x0, x1, y0, y1, z0, z1] = d.box;
    const mid = toWorld((x0 + x1) / 2, y0, (z0 + z1) / 2);
    const len = (x1 - x0) * s;
    const collider = ctx.colliders.addOBox(mid.x, mid.z, len, 0.12, rot, y + y0 * s, y + y1 * s, 'door');
    doors.push({ meshes: parts, base: m.clone(), hinge: d.hinge, swing: d.swing || 1, collider, closedMinY: collider.minY, center: toWorld((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), floorY: y + y0 * s });
  }
  const W = baked.w * s, D = baked.d * s, H = baked.h * s;
  let interior = null;
  if (def.enter) {
    interior = new Interior(baked.meshes, s, { x, y, z, rot }, def.name);
    (world.interiors ||= []).push(interior);
  } else {
    ctx.colliders.addOBox(x, z, W, D, rot, y - 2, y + H + 1, 'house');
  }

  for (const wdw of windows) {
    const pos = toWorld(wdw.p.c.x - wdw.p.n.x * 0.3, wdw.p.c.y, wdw.p.c.z - wdw.p.n.z * 0.3);
    const dir = new THREE.Vector3(wdw.p.n.x, 0, wdw.p.n.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).setY(-0.35);
    ctx.lights.addLamp({
      position: pos, direction: dir, color: wdw.color, intensity: 0.9 * wdw.k * Math.min(2, wdw.p.area * s * s / 1.4),
      range: 7, outer: 1.25, inner: 0.55, cone: false, halo: 0, kind: 'window', group: ctx.group,
    });
  }

  // the front: the middle of the +z face (story code can override with def.door)
  const dz = D / 2 / s, door = def.door || [0, 0, dz];
  const fz = door[2] * s;
  let porchLamp = null;
  if (!def.dark && !def.gas && rng.chance(0.7)) {
    porchLamp = ctx.lights.addLamp({
      position: toWorld(door[0] + 0.85 / s, 2.1 / s, door[2] + 0.2 / s), color: LAMP_COLOR.porch, intensity: 3.2, range: 8,
      outer: null, cone: false, halo: 0.45, kind: 'porch', group: ctx.group,
    });
  }
  const base = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(rot));
  const at = (lx, ly, lz) => new THREE.Vector3(lx, ly, lz).applyMatrix4(base);
  const rectW = (lx0, lx1, lz0, lz1) => {
    const a = at(lx0, 0, lz0), c = at(lx1, 0, lz1);
    return { cx: (a.x + c.x) / 2, cz: (a.z + c.z) / 2, sx: lx1 - lx0, sz: lz1 - lz0, rot };
  };
  const dx = door[0] * s;
  return {
    porchBox: { ...rectW(dx - 1.2, dx + 1.2, fz + 0.2, fz + 1.6), top: y },
    stepBox: { ...rectW(dx - 0.75, dx + 0.75, fz + 1.6, fz + 2.3), top: y },
    door: at(dx, 0, fz + 0.6),
    porch: at(dx, 0, fz + 1.2),
    steps: at(dx, 0, fz + 2.4),
    porchLamp, width: W, depth: D, height: H, rot, matrix: base, model: true, scale: s, interior, doors,
  };
}
