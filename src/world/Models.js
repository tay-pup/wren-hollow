import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createWorldMaterial } from '../render/WorldMaterial.js';
import { SURF } from '../render/GeometryBuilder.js';

// Downloaded building models (Sketchfab, CC-BY: credits in docs/art/REFERENCES.md).
// Files live in assets/models/<id>/model.glb, local only (the repo's LFS is full): a
// missing file is fine, the caller falls back to the data-built house.
//
// Each model is baked into one mesh per texture, in its own frame, and drawn with the
// world material so the moon, lamps, shadows and fog light it like everything else:
//   - faces pointing up get the 'planks' surface, so snow settles on roofs, porches
//     and canopies (and not on walls);
//   - glass (by material name or transparency) gets SURF.glass: dark, Fresnel sky
//     reflection and the moon's glint;
//   - colour textures keep their own look (no procedural detail on top).
//
// MODELS: per model, `yaw` turns it so its front faces +z (the street, in the
// house frame of builders/house2.js), `scale` overrides the fit when its units are
// real metres, and `door` is the front door's position in the turned, scaled frame
// ([x, y, z] from the model's footprint centre at the ground).

export const MODELS = {
  // houses
  american_house: { uid: '798ffaeadacf4e08a2665785422fb45d', name: 'American House', author: 'AleixoAlonso' },
  mayflower_371: { uid: '9784bb9cec634ccb911b889ef5cb1c57', name: 'House: "May-Flower" (Design 371)', author: 'AleixoAlonso' },
  mayflower_39: { uid: '1ff9aaa72bc24037ac3e3e08c9a35e33', name: 'House: "May-Flower" (Design 39)', author: 'AleixoAlonso' },
  glenwood_45: { uid: '686f14daaeef42fe82420890813002fd', name: 'House: "Glenwood" (Design 45)', author: 'AleixoAlonso' },
  glenwood_45r3: { uid: '11938985da024a64b3d927c8ef9b8abe', name: 'House: "Glenwood" (Design 45-R3)', author: 'AleixoAlonso' },
  fleetwood_50: { uid: 'bd4f4d5b7fca476cb7d260a605192bc2', name: 'House: "Fleetwood" (Design 50)', author: 'AleixoAlonso' },
  ranch_style: { uid: '020c8c23a4f845c1852a89b089d0bcaa', name: 'Ranch-Style House', author: 'rcfranklin' },
  ranch_house_1: { uid: 'b571a6ca64744add8ae09111e33ebfa2', name: 'Ranch House 1', author: 'DLM96' },
  countryside_home: { uid: '6b456f3c136a462ba1b4147dde93df2a', name: 'Countryside Home in USA', author: 'deerdesign.vn' },
  suburban_v2: { uid: '92b305cf37ad4b0daec1630028e4499c', name: 'Suburban House V2', author: 'strielecki' },
  old_wooden_enterable: { uid: '7f496b3002d24341a618408cb8221e8c', name: 'Old | House | Wooden | Enterable | Rusty', author: 'yadrogames' },
  abandoned_house: { uid: 'a0c01ce35a474545b805c0739806aace', name: 'Abandoned House', author: 'Sengchor' },
  old_wooden_house: { uid: '46a06fe6dbbe4be6999c5c51dde9ec4b', name: 'Old wooden house', author: 'Major_Nasya' },
  // gas stations
  old_gas_station: { uid: 'ad5f6816d35a4944a034b80443a62cfa', name: 'old Gas Station', author: 'WardsterSAW' },
  gas_station_e: { uid: 'eeb913b90b4344ddbd7852f82a7ef160', name: 'Gas station', author: 'Elbolilloduro' },
  gas_station_d: { uid: 'e8110747d251423f97c2f6c2f32e8ca4', name: 'A GAS STATION', author: 'drcrazzie' },
};

const GLASS = /glass|window|vidrio|cristal|vitre/i;

// Loads every model whose file is present. Resolves to { id: { meshes, size, min } }.
export async function loadModels(lights, ids = Object.keys(MODELS)) {
  const loader = new GLTFLoader();
  const out = {};
  await Promise.all(ids.map(async (id) => {
    const url = `assets/models/${id}/model.glb`;
    try {
      const head = await fetch(url, { method: 'HEAD' });
      if (!head.ok) return;
      const gltf = await loader.loadAsync(url);
      out[id] = bake(gltf.scene, lights);
    } catch (e) {
      console.warn(`[models] ${id} failed to load`, e);
    }
  }));
  return out;
}

// One merged geometry per material, in the model's frame, footprint centred on the
// origin with the ground at y = 0.
function bake(scene, lights) {
  scene.updateMatrixWorld(true);
  const groups = new Map();      // material uuid -> { mat, geos }
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    src.applyMatrix4(o.matrixWorld);
    const parts = Array.isArray(o.material) && src.groups.length ? src.groups : [{ start: 0, count: src.attributes.position.count, materialIndex: 0 }];
    for (const g of parts) {
      const m = mats[g.materialIndex] || mats[0];
      const geo = slice(src, g.start, g.count);
      if (!groups.has(m.uuid)) groups.set(m.uuid, { mat: m, geos: [] });
      groups.get(m.uuid).geos.push(geo);
    }
  });
  const box = new THREE.Box3();
  for (const { geos } of groups.values()) for (const g of geos) { g.computeBoundingBox(); box.union(g.boundingBox); }
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, y0 = box.min.y;
  const meshes = [];
  for (const { mat, geos } of groups.values()) {
    let geo = mergeGeometries(geos.map(clean), false);
    if (!geo) continue;
    geo.translate(-cx, -y0, -cz);
    const glass = GLASS.test(mat.name || '') || (mat.transparent && mat.opacity < 0.7) || mat.transmission > 0.2;
    surfaces(geo, glass);
    const tex = glass ? null : mat.map || null;
    if (tex) { tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace; }
    const tint = glass ? new THREE.Color('#0c0e15') : (mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1));
    const wm = createWorldMaterial(lights, { map: tex, tint, side: THREE.DoubleSide });
    meshes.push({ geometry: geo, material: wm });
  }
  const size = new THREE.Vector3();
  box.getSize(size);
  return { meshes, size };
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

// Every part with the same attributes, so they merge.
function clean(g) {
  const n = g.attributes.position.count;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.color) {
    const c = new Float32Array(n * 3).fill(1);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  } else if (g.attributes.color.itemSize === 4) {
    const s = g.attributes.color, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = s.getX(i); c[i * 3 + 1] = s.getY(i); c[i * 3 + 2] = s.getZ(i); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  return g;
}

function surfaces(geo, glass) {
  const n = geo.attributes.position.count, nor = geo.attributes.normal, srf = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) srf[i * 2 + 1] = glass ? SURF.glass : nor.getY(i) > 0.4 ? SURF.planks : SURF.siding;
  geo.setAttribute('surf', new THREE.BufferAttribute(srf, 2));
}

// Puts a loaded model in the scene: turned (rot, plus the model's own yaw), scaled to
// fit a w x d footprint (local x along the street, z toward it) unless it has its own
// scale, standing at y. Returns the placed group.
export function placeModel(world, model, def, { x, y, z, rot, w, d }) {
  const yaw = def.yaw || 0;
  const turned = Math.abs(Math.sin(yaw)) > 0.7;
  const mw = turned ? model.size.z : model.size.x, md = turned ? model.size.x : model.size.z;
  const s = def.scale || THREE.MathUtils.clamp(Math.sqrt((w * d) / (mw * md)), 0.02, 200);
  const g = new THREE.Group();
  for (const { geometry, material } of model.meshes) {
    const m = new THREE.Mesh(geometry, material);
    m.rotation.y = yaw;
    g.add(m);
  }
  g.position.set(x, y, z);
  g.rotation.y = rot;
  g.scale.setScalar(s);
  g.updateMatrixWorld(true);
  g.matrixAutoUpdate = false;
  world.scene.add(g);
  for (const m of g.children) world.addCullable?.(m);
  return { group: g, scale: s, w: mw * s, d: md * s, h: model.size.y * s };
}
