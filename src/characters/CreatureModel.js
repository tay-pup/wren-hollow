import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createCreatureMaterial } from '../render/CreatureMaterial.js';

// Loads the creature (tools/creature/export.py): one GLB per detail level,
// picked by the quality tier (settings.creatureLod: 0 ultra .. 4 chromebook),
// with its baked maps, the rig, the breathing morph and every clip.
// Materials are swapped for CreatureMaterial so it's lit like the world.
//
// The glTF material slots carry the maps: baseColor = colour, normal = normal,
// occlusion = the mask (r wet, g cavity, b glow).

const DIR = 'assets/models/creature/';
let metaPromise = null;
const cache = new Map();

function loadMeta() {
  return metaPromise || (metaPromise = fetch(DIR + 'clips.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
}

export function loadCreature(game, lod = game.settings.get('creatureLod') ?? 1) {
  lod = Math.max(0, Math.min(4, lod | 0));
  if (!cache.has(lod)) {
    const url = `${DIR}creature_lod${lod}.glb`;
    cache.set(lod, Promise.all([new GLTFLoader().loadAsync(url), loadMeta()]).then(([gltf, meta]) => build(game, gltf, meta, lod)));
  }
  return cache.get(lod);
}

function build(game, gltf, meta, lod) {
  const lights = game.renderer?.lights || game.lights;
  const object = gltf.scene;
  object.name = 'creature';
  const bones = {};
  let rigRoot = object;
  const meshes = [];
  object.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isSkinnedMesh || o.isMesh) meshes.push(o);
  });
  const mats = new Map();
  for (const m of meshes) {
    const src = m.material;
    const key = src.name;
    if (!mats.has(key)) mats.set(key, makeMaterial(lights, src, lod));
    m.material = mats.get(key);
    // Only the teeth carry vertex colour (their 'Col'); never on the baked skin.
    if (m.geometry.attributes.color && /tooth/.test(key)) m.material.vertexColors = true;
    else m.geometry.deleteAttribute('color');
    m.frustumCulled = false;            // skinned bounds don't follow the pose
    if (/hair|bristle|thread/.test(key)) m.userData.noShadow = true;
    if (/tooth/.test(key)) m.material.uniforms.uTint.value.setScalar(0.62);
  }
  const root = bones.root;
  return {
    object, rigRoot, bones, meshes, lod,
    clips: gltf.animations,
    meta,
    scale: 1,
    rootRest: root ? root.position.clone() : new THREE.Vector3(),
    restAnkle: meta._restAnkle ?? 0.095,
    breath: findMorph(meshes, 'breath'),
    materials: [...mats.values()],
    setWet(v) { for (const mm of mats.values()) mm.uniforms.uWetBoost.value = v; },
    setGlow(v) { const e = mats.get('eye_neon'); if (e) e.uniforms.uGlow.value = v; },
  };
}

function makeMaterial(lights, src, lod) {
  const name = src.name || '';
  const occ = src.aoMap;
  if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
  // Ultra: sharp at grazing angles (the arms and the face in profile).
  if (lod === 0) for (const t of [src.map, src.normalMap, occ]) if (t) t.anisotropy = 8;
  const mat = createCreatureMaterial(lights, {
    map: src.map,
    normal: src.normalMap,
    mask: occ,
    detail: lod <= 2,
    glow: /eye/.test(name) ? 0.7 : 0,
    normalScale: 1,
    hair: /bristle|hair/.test(name),
  });
  mat.name = 'CreatureMaterial';
  mat.userData.slot = name;
  if (!src.map && src.color) mat.uniforms.uTint.value.copy(src.color);
  // The bake is lit for a studio; the flashlight is far stronger, and at the
  // baked tone he went white in the beam. Ash grey here; a little less where
  // there's no hair coat over the skin (detail levels 2-4).
  if (src.map) mat.uniforms.uTint.value.setScalar(lod <= 1 ? 0.6 : 0.5);
  // Hair a dark ash a little under the skin's tone: Blender's 0.02 is for a
  // path-traced coat; here each strand is a sliver and near-black ones read as
  // black paint over the baked skin.
  if (/bristle|hair/.test(name)) mat.uniforms.uTint.value.setRGB(0.075, 0.068, 0.062);
  if (/eye/.test(name)) {
    mat.uniforms.uMask.value = solid(0, 255, 255);
    mat.uniforms.uTint.value.setRGB(0.9, 0.96, 1.0);
  } else if (!occ) {
    // Teeth and claws glossy; horns, thread and the hair dry (wet hair
    // strands would each catch the beam as a white speck).
    const wet = /tooth|claw/.test(name) ? 150 : 0;
    mat.uniforms.uMask.value = solid(wet, 255, 0);
  }
  return mat;
}

function solid(r, g, b) {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}

function findMorph(meshes, name) {
  for (const m of meshes) {
    const d = m.morphTargetDictionary;
    if (d && name in d) return { mesh: m, index: d[name] };
  }
  return null;
}
