import * as THREE from 'three';
import { NOISE, LIGHT_PARS, SURFACES } from './shaders/common.js';

// One shader for everything opaque: static world, instanced trees, skinned
// characters. Geometry carries a vec3 `color` (albedo) and vec2 `surf`
// (x = emissive strength, y = surface id for procedural detail).

export const WORLD_VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute vec2 surf;
uniform float uSnap;
uniform float uWind;
uniform float uWindAmp;   // scene wind strength (atmosphere 'wind'), shared
uniform float uTime;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vSurf;
#ifdef LOD_FADE
// Vegetation LOD crossfade (world/Vegetation.js): x..y fades in, z..w fades out,
// by the instance's ground distance from the camera; x < 0 means no fade in.
uniform vec4 uLod;
varying float vFade;
#endif

void main() {
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
    objectNormal = mat3(instanceMatrix) * objectNormal;
  #endif
  wp = modelMatrix * wp;

  // Wind sway for bark/foliage, growing with height above the object's base.
  // Slow gusts roll across the town (a wave in x/z), with a faster flutter on
  // top for the thin branch tips. Amplitude follows the scene's wind.
  if (uWind > 0.0 && (abs(surf.y - 6.0) < 0.5 || abs(surf.y - 10.0) < 0.5)) {
    float h = max(transformed.y - 1.2, 0.0);
    float ph = wp.x * 0.13 + wp.z * 0.17;
    float gust = 0.55 + 0.45 * sin(uTime * 0.37 - wp.x * 0.021 - wp.z * 0.017) * sin(uTime * 0.23 + wp.z * 0.011);
    float amp = uWind * (0.35 + 1.6 * uWindAmp) * gust;
    wp.x += (sin(uTime * 1.1 + ph) * 0.0025 + 0.0016 * gust) * h * h * amp;
    wp.z += cos(uTime * 0.9 + ph * 1.3) * h * h * 0.0018 * amp;
    float tip = smoothstep(2.5, 8.0, h) * amp;
    wp.xyz += vec3(sin(uTime * 4.7 + ph * 7.0), 0.0, cos(uTime * 5.3 + ph * 5.0)) * 0.035 * tip;
  }

  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * objectNormal);
  #ifdef USE_COLOR
    vColor = color.rgb;
  #else
    vColor = vec3(1.0);
  #endif
  #ifdef USE_INSTANCING_COLOR
    vColor *= instanceColor;
  #endif
  vSurf = surf;
  #ifdef LOD_FADE
    #ifdef USE_INSTANCING
      vec3 ic = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    #else
      vec3 ic = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    #endif
    float ld = distance(ic.xz, cameraPosition.xz);
    vFade = (uLod.x < 0.0 ? 1.0 : smoothstep(uLod.x, uLod.y, ld)) * (1.0 - smoothstep(uLod.z, uLod.w, ld));
  #endif

  vec4 clip = projectionMatrix * viewMatrix * wp;
  if (uSnap > 0.0) {
    // PS1-style vertex snapping in screen space.
    vec2 grid = vec2(uSnap * 1.7778, uSnap);
    clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
  }
  gl_Position = clip;
}
`;

const fragmentShader = /* glsl */ `
${NOISE}
${LIGHT_PARS}
${SURFACES}
uniform vec3 uTint;
uniform float uEmissiveBoost;
uniform vec4 uBlackoutRect[4];
uniform vec4 uBlackoutAmt;
uniform float uForestDist;
uniform float uDebugView;            // dev: 1 = lighting only (flat grey albedo)
uniform float uSnow;                 // snow cover 0..1 (atmosphere 'snow')

// Snow settles on upward faces. How readily depends on the surface:
// yards and roofs fully, sidewalks mostly, plowed asphalt only in patches, walls never.
float snowCover(float id, vec3 P, vec3 N) {
  if (uSnow <= 0.0) return 0.0;
  float base = id < 0.5 ? 0.6 : id < 1.5 ? 1.0 : id < 2.5 ? 0.3 : id < 3.5 ? 0.62 : id < 4.5 ? 0.0
             : id < 5.5 ? 1.0 : id < 6.5 ? 0.6 : id < 7.5 ? 1.0 : id < 8.5 ? 0.8 : id < 9.5 ? 0.9
             : id < 10.5 ? 0.75 : 0.8;
  float c = base * smoothstep(0.4, 0.82, N.y);
  if (c <= 0.0) return 0.0;
  float n = fbm3(P.xz * 0.42) * 0.75 + vnoise(P.xz * 3.3) * 0.25;
  return smoothstep(1.05 - c, 1.2 - c, n + 0.35 * c) * uSnow;
}
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vSurf;

float blackout(vec3 P) {
  float b = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 r = uBlackoutRect[i];
    if (P.x > r.x && P.z > r.y && P.x < r.z && P.z < r.w) b = max(b, uBlackoutAmt[i]);
  }
  return b;
}

#ifdef LOD_FADE
uniform vec4 uLod;
varying float vFade;
#endif

void main() {
#ifdef LOD_FADE
  // dissolve, not pop: a fixed screen-space dither (interleaved gradient noise). The
  // model fading in uses the inverse pattern of the one fading out, so across the
  // band every pixel is drawn by exactly one of them: no holes, no doubling.
  float dith = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (uLod.x >= 0.0) dith = 1.0 - dith;
  if (vFade < 0.999 && vFade <= dith) discard;
#endif
#ifdef TERRAIN
  // Flat face normal from derivatives (terrain tiles carry no normal attribute).
  vec3 N = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
  if (dot(N, cameraPosition - vWorldPos) < 0.0) N = -N;
#else
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
#endif
  float dist = distance(cameraPosition, vWorldPos);
  vec3 albedo = vColor * uTint * surfaceDetail(vSurf.y, vWorldPos, N, dist);
  float snow = snowCover(vSurf.y, vWorldPos, N);
  if (snow > 0.0) albedo = mix(albedo, vec3(0.6, 0.63, 0.68) * (0.9 + 0.12 * vnoise(vWorldPos.xz * 2.3)), snow);
  if (uDebugView > 0.5) albedo = vec3(0.5);
#ifdef TERRAIN
  // Terrain: surf.x is forest coverage. Past the instanced trees, the ground
  // becomes a dark, clumpy needle canopy (snow-dusted up high), so far
  // mountainsides read as forest at night.
  float canopy = vSurf.x * smoothstep(uForestDist * 0.72, uForestDist * 1.02, dist);
  if (canopy > 0.0) {
    float clump = vnoise(vWorldPos.xz * 0.09) * 0.55 + vnoise(vWorldPos.xz * 0.37 + 3.0) * 0.45;
    vec3 needles = vec3(0.020, 0.028, 0.022) * (0.55 + 0.9 * clump);
    needles = mix(needles, vec3(0.22, 0.24, 0.28), smoothstep(85.0, 160.0, vWorldPos.y) * 0.45 * clump);
    albedo = mix(albedo, needles, canopy);
    N = normalize(N + vec3(clump - 0.5, 0.0, vnoise(vWorldPos.xz * 0.11 + 7.0) - 0.5) * 0.9 * canopy);
  }
  vec3 col = albedo * directLight(vWorldPos, N);
#else
  vec3 col = albedo * directLight(vWorldPos, N);
  if (vSurf.x > 0.0) col += vColor * vSurf.x * uEmissiveBoost * (1.0 - blackout(vWorldPos));
#endif
  gl_FragColor = vec4(col, 1.0);
}
`;

// terrain: forest-canopy shading and a polygon offset so roads and curbs laid
// a few centimeters above the ground win depth ties at long range.
export function createWorldMaterial(lights, { tint = 0xffffff, side = THREE.FrontSide, wind = 0, emissiveBoost = 1, terrain = false, forestDist = null } = {}) {
  const defines = { LAMP_SHADOWS: '', SHADOW_TAPS: lights.shadowTaps || 4 };
  if (terrain) defines.TERRAIN = '';
  const mat = new THREE.ShaderMaterial({
    name: terrain ? 'TerrainMaterial' : 'WorldMaterial',
    uniforms: {
      ...lights.uniforms,
      uTint: { value: new THREE.Color(tint) },
      uEmissiveBoost: { value: emissiveBoost },
      uWind: { value: wind },
      uForestDist: forestDist ?? { value: 600 },
    },
    defines,
    vertexShader: WORLD_VERT,
    fragmentShader,
    vertexColors: true,
    side,
    polygonOffset: terrain,
    polygonOffsetFactor: terrain ? 1 : 0,
    polygonOffsetUnits: terrain ? 2 : 0,
  });
  (lights.litMaterials || (lights.litMaterials = [])).push(mat);
  return mat;
}

// Power lines and other thin line geometry: flat dark silhouettes (fogged later).
// aSway (0 at the poles, 1 mid-span, scaled by span length) lets each span swing
// in the wind: a slow pendulum across the line plus a little gallop up and down.
export function createLineMaterial(lights, color = 0x050507) {
  return new THREE.ShaderMaterial({
    name: 'LineMaterial',
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: lights.uniforms.uTime, uWindAmp: lights.uniforms.uWindAmp },
    vertexShader: /* glsl */ `
attribute vec4 aSway; // x sway weight (m), y/w unit vector across the span (xz), z phase
uniform float uTime;
uniform float uWindAmp;
void main() {
  vec3 p = position;
  float ph = aSway.z + position.x * 0.05 + position.z * 0.043;
  float gust = 0.6 + 0.4 * sin(uTime * 0.37 - position.x * 0.021 - position.z * 0.017);
  float swing = sin(uTime * 0.9 + ph) * 0.65 + sin(uTime * 1.7 + ph * 2.3) * 0.25;
  p += vec3(aSway.y, 0.0, aSway.w) * swing * aSway.x * (0.15 + 1.2 * uWindAmp) * gust;
  p.y += sin(uTime * 1.3 + ph * 1.7) * aSway.x * 0.12 * (0.2 + uWindAmp);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }`,
  });
}

// A copy of a world material that shares all its uniforms (lights, wind, time) but
// dissolves by distance: uLod = (fade-in start, end, fade-out start, end) in metres.
export function createLodMaterial(base, lights, lod) {
  const mat = base.clone();
  mat.uniforms = { ...base.uniforms, uLod: { value: new THREE.Vector4(...lod) } };
  mat.defines = { ...base.defines, LOD_FADE: '' };
  (lights.litMaterials || (lights.litMaterials = [])).push(mat);
  return mat;
}
