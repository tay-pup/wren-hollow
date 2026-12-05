import * as THREE from 'three';
import { CREATURE_VERT, CREATURE_FRAG } from './shaders/creature.js';

// The creature's skin and parts, lit like the world (shared light uniforms,
// shadow atlas). One material per texture set; `detail` off skips the normal
// map on the lowest tiers. ShadowAtlas swaps it for the depth material by name.
export function createCreatureMaterial(lights, { map, normal, mask, detail = true, glow = 0, glowColor = 0xd8f2ff, normalScale = 1, hair = false } = {}) {
  const white = lights.whiteTex || (lights.whiteTex = solid(255, 255, 255));
  const flat = lights.flatNormalTex || (lights.flatNormalTex = solid(128, 128, 255));
  const dry = lights.dryMaskTex || (lights.dryMaskTex = solid(0, 255, 0));
  const mat = new THREE.ShaderMaterial({
    name: 'CreatureMaterial',
    uniforms: {
      ...lights.uniforms,
      uMap: { value: map || white },
      uNormal: { value: normal || flat },
      uMask: { value: mask || dry },
      uNormalScale: { value: normalScale },
      uTint: { value: new THREE.Color(0xffffff) },
      uGlow: { value: glow },
      uGlowColor: { value: new THREE.Color(glowColor) },
      uWetBoost: { value: 0 },
      uDetail: { value: detail && normal ? 1 : 0 },
    },
    defines: { LAMP_SHADOWS: '', NO_FLASH_SHADOW: '', SHADOW_TAPS: lights.shadowTaps || 4, ...(hair ? { HAIR: '' } : {}) },
    vertexShader: CREATURE_VERT,
    fragmentShader: CREATURE_FRAG,
  });
  (lights.litMaterials || (lights.litMaterials = [])).push(mat);
  return mat;
}

function solid(r, g, b) {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}
