import { LIGHT_PARS, NOISE } from './common.js';

// The creature (C1): a skinned, morphing mesh with baked maps, lit by the
// same lamps, moon, flashlight and shadow atlas as the world.
//   uMap      baked base colour (ashen skin, bruises, the raw mouth, blood)
//   uNormal   baked tangent-space normal (pores, wrinkles, ribs, scratches, hair)
//   uMask     r = wetness (blood, gums, eyes' rims), g = cavity (AO), b = glow
// No tangents in the mesh: the normal map uses a screen-space cotangent frame.
// Wet areas get a sharp specular from the flashlight and lamps so blood and
// the inside of the mouth glisten when the beam finds them.

export const CREATURE_VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vCol;

void main() {
  #ifdef USE_COLOR
    vCol = color.rgb;
  #else
    vCol = vec3(1.0);
  #endif
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * objectNormal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const CREATURE_FRAG = /* glsl */ `
${NOISE}
${LIGHT_PARS}
uniform sampler2D uMap;
uniform sampler2D uNormal;
uniform sampler2D uMask;
uniform float uNormalScale;
uniform vec3 uTint;
uniform float uGlow;        // the neon eyes: emissive strength
uniform vec3 uGlowColor;
uniform float uWetBoost;    // more blood after a kill
uniform float uDetail;      // 0 on the lowest tiers: skip the normal map
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vCol;

vec3 perturb(vec3 N, vec3 P, vec2 uv, vec3 m) {
  vec3 dp1 = dFdx(P), dp2 = dFdy(P);
  vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 a = cross(dp2, N), b = cross(N, dp1);
  vec3 T = a * du1.x + b * du2.x;
  vec3 B = a * du1.y + b * du2.y;
  float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  return normalize(mat3(T * s, B * s, N) * m);
}

// Sharp highlight off wet skin from the flashlight and the nearest lamps.
vec3 wetSpecular(vec3 P, vec3 N, vec3 V, float wet) {
  if (wet < 0.02) return vec3(0.0);
  float shin = mix(24.0, 140.0, wet);
  vec3 s = vec3(0.0);
  if (uFlashPos.w > 0.0) {
    vec3 L;
    float fl = flashIrradiance(P, N, L);
    if (fl > 0.0) {
      vec3 H = normalize(L + V);
      s += uFlashCol * (uFlashPos.w * 120.0 * fl) * pow(max(dot(N, H), 0.0), shin) * (shin + 8.0) / 25.0;
    }
  }
  for (int i = 0; i < MAX_LAMPS; i++) {
    if (i >= uLampCount) break;
    vec3 Lv = uLampPos[i].xyz - P;
    float d = length(Lv);
    if (d > uLampPos[i].w) continue;
    vec3 L = Lv / d;
    vec3 H = normalize(L + V);
    float lit = max(dot(N, L), 0.0) * lampAtten(d, uLampPos[i].w) * spotFactor(L, uLampDir[i], uLampCol[i].w);
    s += uLampCol[i].rgb * lit * pow(max(dot(N, H), 0.0), shin) * (shin + 8.0) / 25.0;
  }
  vec3 H = normalize(uMoonDir + V);
  s += uMoonCol * pow(max(dot(N, H), 0.0), shin) * 0.4;
  return s * wet * 0.06;
}

void main() {
  vec3 V = normalize(cameraPosition - vWorldPos);
#ifdef HAIR
  // Hair: the normal attribute is the strand's direction. Each strand is lit
  // as a fibre (the normal facing the viewer across it) with a soft highlight
  // running along it, so the coat reads as fur instead of glinting tubes.
  vec3 T = dot(vNormal, vNormal) > 1e-12 ? normalize(vNormal) : vec3(0.0, -1.0, 0.0);
  vec3 Nh = V - T * dot(V, T);
  Nh = dot(Nh, Nh) > 1e-6 ? normalize(Nh) : V;
  // x0.55: a dense coat shades itself; lit square-on (the flashlight sits at
  // the eye) every strand would otherwise outshine the skin under it.
  vec3 hcol = uTint * 0.55 * directLight(vWorldPos + Nh * 0.03, Nh);
  if (uFlashPos.w > 0.0) {
    vec3 L;
    float fl = flashIrradiance(vWorldPos, Nh, L);
    float th = dot(T, normalize(L + V));
    hcol += uFlashCol * (uFlashPos.w * 120.0 * fl) * pow(max(1.0 - th * th, 0.0), 60.0) * 0.006;
  }
  gl_FragColor = vec4(max(hcol, vec3(0.0)), 1.0);
  return;
#endif
  // Degenerate slivers (hair strands after decimation) have a zero normal:
  // normalize() of it is NaN, which the post chain blooms into white specks.
  vec3 N = dot(vNormal, vNormal) > 1e-12 ? normalize(vNormal) : V;
  if (!gl_FrontFacing) N = -N;
  // Shadow lookups a few cm off the skin: the world's shadow bias is tuned
  // for walls, and on a face up close it shadowed itself in rings (acne).
  vec3 Ps = vWorldPos + N * 0.03;
  vec4 mask = texture2D(uMask, vUv);
  if (uDetail > 0.5) {
    vec3 m = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
    m.xy *= uNormalScale;
    N = perturb(N, vWorldPos, vUv, normalize(m));
  }
  vec3 albedo = texture2D(uMap, vUv).rgb * uTint * vCol;
  float wet = clamp(mask.r * (1.0 + uWetBoost), 0.0, 1.0);
  float ao = mix(1.0, mask.g, 0.85);
  // Thin skin passes a little warm light through (ears, the flaps, fingers).
  vec3 col = albedo * directLight(Ps, N) * ao;
  col += wetSpecular(vWorldPos, N, V, wet) * ao;
  col += uGlowColor * mask.b * uGlow;
  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;
