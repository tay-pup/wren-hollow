import * as THREE from 'three';
import { NOISE, LIGHT_PARS, SURFACES } from './shaders/common.js';
import { ROOMS } from './shaders/rooms.js';
import { SURFACE_TEX } from './shaders/surfaceTex.js';
import { FENCE } from './shaders/fence.js';
import { WEATHER } from './shaders/weather.js';

// How worn the buildings look (shaders/weather.js): streaks, stains, rust, flaking
// paint, frost. One value for every world material; dev can change it live.
export const wearUniform = { value: 0.8 };
import { surfaceTexUniform, surfaceTexMix } from './SurfaceTextures.js';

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
#ifdef MAPPED
varying vec2 vUv;
#endif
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
  #ifdef MAPPED
    vUv = uv;
  #endif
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
${ROOMS}
${FENCE}
${WEATHER}
#if SNOW_DETAIL >= 1 && !defined(TERRAIN) && !defined(MAPPED)
#define SURF_TEX
${SURFACE_TEX}
#endif
uniform vec3 uTint;
uniform float uEmissiveBoost;
#ifdef MAPPED
// downloaded models (world/Models.js): their own colour texture instead of the
// procedural surface detail
uniform sampler2D uMap;
varying vec2 vUv;
#endif
uniform vec4 uBlackoutRect[4];
uniform vec4 uBlackoutAmt;
uniform float uForestDist;
uniform float uDebugView;            // dev: 1 = lighting only (flat grey albedo)
uniform float uSnow;                 // snow cover 0..1 (atmosphere 'snow')

// Shovelled pavement (driveways, lots, sidewalks, steps): people clear these, so the
// concrete or asphalt shows. Only a light dusting of today's snow and a few packed
// patches the shovel missed are left.
float shovelled(vec3 P) {
  float n = fbm3(P.xz * 0.35) + 0.15 * vnoise(P.xz * 2.1);
  float left = smoothstep(0.66, 0.82, n);
  float dust = 0.07 + 0.07 * vnoise(P.xz * 4.0);
  return clamp(dust + left * 0.65, 0.0, 1.0) * uSnow;
}

// Snow settles on upward faces. How readily depends on the surface:
// yards and roofs fully, sidewalks shovelled, plowed asphalt only in patches, walls never.
float snowCover(float id, vec3 P, vec3 N) {
  if (uSnow <= 0.0) return 0.0;
  if (id > 2.5 && id < 3.5) return shovelled(P) * smoothstep(0.4, 0.82, N.y);
  float base = id < 0.5 ? 0.6 : id < 1.5 ? 1.0 : id < 2.5 ? 0.3 : id < 3.5 ? 0.62 : id < 4.5 ? 0.0
             : id < 5.5 ? 1.0 : id < 6.5 ? 0.6 : id < 7.5 ? 1.0 : id < 8.5 ? 0.8 : id < 9.5 ? 0.9
             : id < 10.5 ? 0.75 : id < 11.5 ? 0.8 : 0.0;
  // needles catch and hold snow on steep faces too, so a pine's narrow top tiers
  // whiten like its wide flat lower ones (they'd otherwise stay bare)
  float c = base * (abs(id - 10.0) < 0.5 ? smoothstep(0.1, 0.38, N.y) : smoothstep(0.4, 0.82, N.y));
  if (c <= 0.0) return 0.0;
  float n = fbm3(P.xz * 0.42) * 0.75 + vnoise(P.xz * 3.3) * 0.25;
  return smoothstep(1.05 - c, 1.2 - c, n + 0.35 * c) * uSnow;
}
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vSurf;

// ---- Snow (photoreal pass, ENGINE.md §8) ------------------------------------------
// Fresh snow reflects about 85 % of the light; under a cold sky it reads faintly blue.
vec3 snowAlbedo(vec3 P) {
  return vec3(0.80, 0.84, 0.90) * (0.95 + 0.06 * vnoise(P.xz * 1.3));
}
// The snow's own surface, in metres: soft drifts a hand deep over a few metres,
// low ridges the wind combs across it, and the grain of the crystals up close.
// fine fades the small detail out with distance, before it can shimmer.
float snowHeight(vec2 p, float fine) {
  float h = fbm3(p * 0.31) * 0.05;
  float across = dot(p, vec2(0.83, 0.55));
  float ripple = sin(across * 5.2 + vnoise(p * 0.6) * 5.0) * 0.5 + 0.5;
  h += ripple * ripple * 0.011 * vnoise(p * 0.35 + 3.0) * fine;
  h += vnoise(p * 9.0) * 0.003 * fine;
  return h;
}
// Bump from the height field without tangents (Mikkelsen 2010, "Bump mapping
// unparametrized surfaces on the GPU"). k scales the bump; called in uniform flow
// (it takes screen-space derivatives).
vec3 snowBump(vec3 P, vec3 N, float dist, float k) {
  float fine = 1.0 - smoothstep(12.0, 45.0, dist);
  float h = snowHeight(P.xz, fine) * k;
  vec3 dpdx = dFdx(P), dpdy = dFdy(P);
  vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * N - g);
}
// Glints: here and there an ice crystal's flat face lines up between a light
// and the eye and flashes. Each 2.5 cm cell of snow may hold one crystal with
// its own tilt; it flashes for the moon, the street lamps and the flashlight.
// Most cells hold nothing: real glints are rare pin-points, not a scatter of confetti.
// Close range only (they'd only shimmer further out).
vec3 snowGlints(vec3 P, vec3 N, vec3 V, float dist) {
  float near = 1.0 - smoothstep(5.0, 24.0, dist);
  if (near <= 0.0) return vec3(0.0);
  vec3 cell = floor(P * 70.0);
  if (hash13(cell + 7.1) > 0.12) return vec3(0.0);
  vec3 F = normalize(N * 1.6 + vec3(hash13(cell), hash13(cell + 3.3), hash13(cell + 5.9)) - 0.5);
  const float SHARP = 1600.0;
  vec3 sum = uMoonCol * pow(max(dot(F, normalize(uMoonDir + V)), 0.0), SHARP) * moonLight(P, N);
  for (int i = 0; i < MAX_LAMPS; i++) {
    if (i >= uLampCount) break;
    vec3 Lv = uLampPos[i].xyz - P;
    float d = length(Lv);
    if (d > uLampPos[i].w) continue;
    vec3 L = Lv / d;
    float g = pow(max(dot(F, normalize(L + V)), 0.0), SHARP);
    if (g < 1e-3) continue;
    sum += uLampCol[i].rgb * g * max(dot(N, L), 0.0) * lampAtten(d, uLampPos[i].w) * spotFactor(L, uLampDir[i], uLampCol[i].w);
  }
  if (uFlashPos.w > 0.0) {
    vec3 L;
    float fl = flashIrradiance(P, N, L);
    if (fl > 0.0) sum += uFlashCol * (uFlashPos.w * 120.0 * fl) * pow(max(dot(F, normalize(L + V)), 0.0), SHARP);
  }
  return sum * near * 14.0;
}

// Streets after the plough (surface ids 1.6..2.4 carry the position across the
// road, world/regions/fruitport.js band()): packed, dirty snow, two dark wet
// tyre tracks per lane where the asphalt shows through, and a ploughed berm of
// clean snow along each edge. Driveways and lots (id exactly 2) are shovelled.
// Where roads cross (j, 0..1) the plough has gone both ways: no berm, no lanes, just
// evenly packed snow, so both roads' surfaces match there.
// Returns the snow cover; wet is how wet and bare the surface is.
float roadSnow(float id, vec3 P, float j, out float wet, out float berm) {
  wet = 0.0; berm = 0.0;
  float grain = fbm3(P.xz * 0.6);
  float cover = (0.72 + 0.25 * grain) * uSnow;
  if (abs(id - 2.0) <= 0.002) return shovelled(P);
  {
    float t = clamp((id - 1.6) / 0.8, 0.0, 1.0);
    t += (vnoise(P.xz * 0.11) - 0.5) * 0.035;        // tracks wander a little
    float tr = 0.0, tw = 0.026 + 0.016 * vnoise(P.xz * 0.27 + 9.0);
    tr = max(tr, smoothstep(tw, tw * 0.35, abs(t - 0.14)));
    tr = max(tr, smoothstep(tw, tw * 0.35, abs(t - 0.36)));
    tr = max(tr, smoothstep(tw, tw * 0.35, abs(t - 0.64)));
    tr = max(tr, smoothstep(tw, tw * 0.35, abs(t - 0.86)));
    tr *= (0.6 + 0.4 * vnoise(P.xz * 1.7)) * (1.0 - j);
    berm = smoothstep(0.07, 0.0, min(t, 1.0 - t)) * uSnow * (1.0 - j);
    cover = mix(cover, 0.42 * uSnow, tr);
    cover = max(cover, berm);
    wet = tr * uSnow;
  }
  return cover;
}

// Wet asphalt: lamps and the moon smear into long reflections down the road,
// stronger at a glancing angle (Fresnel). Water on a flat road, so N is up.
vec3 wetSheen(vec3 P, vec3 V) {
  const vec3 N = vec3(0.0, 1.0, 0.0);
  float nv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  const float SHINE = 60.0, NORM = (SHINE + 8.0) / 25.13;
  vec3 sum = uSkyAmb * 0.6 + uMoonCol * pow(max(dot(N, normalize(uMoonDir + V)), 0.0), SHINE) * NORM;
  for (int i = 0; i < MAX_LAMPS; i++) {
    if (i >= uLampCount) break;
    vec3 Lv = uLampPos[i].xyz - P;
    float d = length(Lv);
    if (d > uLampPos[i].w) continue;
    vec3 L = Lv / d;
    float sp = pow(max(dot(N, normalize(L + V)), 0.0), SHINE) * NORM;
    sum += uLampCol[i].rgb * sp * max(L.y, 0.0) * lampAtten(d, uLampPos[i].w) * spotFactor(L, uLampDir[i], uLampCol[i].w);
  }
  return sum * fres;
}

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
#ifdef PAVE
// Paved ground from the aerial photos (driveways, lots, sidewalks; world/World.js
// paveTexture): the paved share of each cell, filtered, so its edges are smooth.
uniform sampler2D uPave;
uniform vec4 uPaveRect;   // x0, z0, width, depth in metres
float paveAt(vec3 P) {
  vec2 uv = (P.xz - uPaveRect.xy) / uPaveRect.zw;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 0.0;
  return smoothstep(0.3, 0.7, texture(uPave, uv).r);
}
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
  vec3 V = (cameraPosition - vWorldPos) / max(dist, 1e-3);
#ifndef TERRAIN
  if (vSurf.y > 12.5 && vSurf.y < 13.5) chainLink(vWorldPos, N);
#endif
#ifdef MAPPED
  vec4 tex = texture2D(uMap, vUv);
  if (tex.a < 0.5) discard;
  vec3 albedo = vColor * uTint * tex.rgb;
#else
  vec3 detail = vec3(surfaceDetail(vSurf.y, vWorldPos, N, dist));
#ifdef SURF_TEX
  surfaceTex(vSurf.y, vWorldPos, N, dist, detail);
#endif
  vec3 albedo = vColor * uTint * detail;
#endif
#ifndef TERRAIN
  weathering(vSurf.y, vWorldPos, N, dist, albedo);
#endif
  float snow = snowCover(vSurf.y, vWorldPos, N);
  float wet = 0.0, berm = 0.0;
  bool road = vSurf.y > 1.55 && vSurf.y < 2.45 && N.y > 0.5 && uSnow > 0.0;
  if (road) snow = roadSnow(vSurf.y, vWorldPos, max(-vSurf.x, 0.0), wet, berm);
#ifdef PAVE
  // driveways and lots: shovelled, so mostly bare concrete
  float pv = paveAt(vWorldPos);
  if (pv > 0.0) {
    albedo = mix(albedo, vec3(0.30, 0.30, 0.29) * surfaceDetail(3.0, vWorldPos, N, dist), pv);
    float dummyW, dummyB;
    snow = mix(snow, roadSnow(2.0, vWorldPos, 0.0, dummyW, dummyB), pv);
    road = road || pv > 0.5;
  }
#endif
#if SNOW_DETAIL >= 1
  N = snowBump(vWorldPos, N, dist, road ? 0.25 + berm * 1.5 : snow);
#endif
  if (snow > 0.0) {
    // packed road snow is greyer and dirtier than the snow on the yards
    vec3 sa = snowAlbedo(vWorldPos);
    if (road) sa = mix(sa * vec3(0.62, 0.6, 0.57), sa, berm);
    albedo = mix(albedo, sa, snow);
  }
  if (wet > 0.0) albedo *= 1.0 - 0.45 * wet;   // wet things are darker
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
  if (vSurf.y > 11.5 && vSurf.y < 12.5) {
    // glass: the room behind it (shaders/rooms.js; lit by its lamp when surf.x > 0),
    // then a Fresnel reflection of the sky and the yard, and the moon's glint
    float lit = max(vSurf.x, 0.0) * uEmissiveBoost * (1.0 - blackout(vWorldPos));
    col = windowRoom(vWorldPos, N, V, vColor, lit, dist);
    vec3 R = reflect(-V, N);
    float F = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 env = skyLight(R) * (R.y > 0.0 ? 1.4 : 0.6);
    float spec = pow(max(dot(R, normalize(uMoonDir)), 0.0), 900.0) * 40.0;
#ifdef LAMP_SHADOWS
    if (uMoonShadow >= 0.0) spec *= moonShadow(vWorldPos, N);
#endif
    col = col * (1.0 - F) + (env + uMoonCol * spec) * F;
    col = frostGlass(vWorldPos, N, col, directLight(vWorldPos, N), dist, uSnow * uWear);
  } else if (vSurf.x > 0.0) col += vColor * vSurf.x * uEmissiveBoost * (1.0 - blackout(vWorldPos));
#endif
#if SNOW_DETAIL >= 1
  if (wet > 0.02) col += wetSheen(vWorldPos, V) * wet;
#endif
#if SNOW_DETAIL >= 2
  if (snow > 0.5) col += snowGlints(vWorldPos, N, V, dist) * snow;
#endif
  gl_FragColor = vec4(col, 1.0);
}
`;

// terrain: forest-canopy shading and a polygon offset so roads and curbs laid
// a few centimeters above the ground win depth ties at long range.
export function createWorldMaterial(lights, { tint = 0xffffff, side = THREE.FrontSide, wind = 0, emissiveBoost = 1, terrain = false, forestDist = null, pave = null, map = null } = {}) {
  const defines = { LAMP_SHADOWS: '', SHADOW_TAPS: lights.shadowTaps || 4, SNOW_DETAIL: lights.snowDetail ?? 2 };
  if (terrain) defines.TERRAIN = '';
  if (terrain && pave) defines.PAVE = '';
  if (map) defines.MAPPED = '';
  const mat = new THREE.ShaderMaterial({
    name: terrain ? 'TerrainMaterial' : 'WorldMaterial',
    uniforms: {
      ...lights.uniforms,
      uTint: { value: new THREE.Color(tint) },
      uEmissiveBoost: { value: emissiveBoost },
      uWind: { value: wind },
      uForestDist: forestDist ?? { value: 600 },
      uSurfTex: surfaceTexUniform,
      uSurfTexMix: surfaceTexMix,
      uWear: wearUniform,
      ...(map ? { uMap: { value: map } } : {}),
      ...(terrain && pave ? { uPave: { value: pave.texture }, uPaveRect: { value: pave.rect } } : {}),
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
