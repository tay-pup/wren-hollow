import * as THREE from 'three';
import { NOISE, LIGHT_PARS, SURFACES } from './shaders/common.js';

// One shader for everything opaque: static world, instanced trees, skinned
// characters. Geometry carries a vec3 `color` (albedo) and vec2 `surf`
// (x = emissive strength, y = surface id for procedural detail).

const vertexShader = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute vec2 surf;
uniform float uSnap;
uniform float uWind;
uniform float uTime;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vSurf;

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
  if (uWind > 0.0 && (abs(surf.y - 6.0) < 0.5 || abs(surf.y - 10.0) < 0.5)) {
    float h = max(transformed.y - 1.2, 0.0);
    float ph = wp.x * 0.13 + wp.z * 0.17;
    wp.x += sin(uTime * 1.1 + ph) * h * h * 0.0025 * uWind;
    wp.z += cos(uTime * 0.9 + ph * 1.3) * h * h * 0.0018 * uWind;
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

void main() {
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
  return new THREE.ShaderMaterial({
    name: terrain ? 'TerrainMaterial' : 'WorldMaterial',
    uniforms: {
      ...lights.uniforms,
      uTint: { value: new THREE.Color(tint) },
      uEmissiveBoost: { value: emissiveBoost },
      uWind: { value: wind },
      uForestDist: forestDist ?? { value: 600 },
    },
    defines: terrain ? { TERRAIN: '' } : {},
    vertexShader,
    fragmentShader,
    vertexColors: true,
    side,
    polygonOffset: terrain,
    polygonOffsetFactor: terrain ? 1 : 0,
    polygonOffsetUnits: terrain ? 2 : 0,
  });
}

// Power lines and other thin line geometry: flat dark silhouettes (fogged later).
export function createLineMaterial(color = 0x050507) {
  return new THREE.ShaderMaterial({
    name: 'LineMaterial',
    uniforms: { uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }`,
  });
}
