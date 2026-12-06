// Shared GLSL. Imported as strings and concatenated into shaders.

export const NOISE = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x),
             mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm3(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, -9.7); a *= 0.5; }
  return s / 0.875;
}
`;

// Light uniforms shared (by reference) between every material that is lit.
export const MAX_LAMPS = 24;
export const MAX_SHADOWS = 11; // 8 lamp tiles + flashlight + moon near and far (render/ShadowAtlas.js)
export const LIGHT_PARS = /* glsl */ `
#define MAX_LAMPS ${MAX_LAMPS}
uniform int uLampCount;
uniform vec4 uLampPos[MAX_LAMPS];   // xyz position, w range
uniform vec4 uLampCol[MAX_LAMPS];   // rgb * intensity, w spot cos outer (-2 = omni)
uniform vec4 uLampDir[MAX_LAMPS];   // xyz direction, w spot cos inner
uniform vec3 uMoonDir;
uniform vec3 uMoonCol;
uniform vec3 uSkyAmb;
uniform vec3 uGroundAmb;
uniform vec4 uFlashPos;             // xyz lens position, w = intensity (0 = off)
uniform vec4 uFlashDir;             // xyz beam axis, w = shading cutoff distance (far past visibility)
uniform vec3 uFlashCol;             // filament color (warms as the cells drain)
uniform vec2 uFlashCone;            // cos(spill half-angle), cos(hotspot half-angle)
uniform vec4 uFlashBounce;          // xyz where the beam lands, w = bounced power (0 = beam hits nothing)
uniform float uTime;

#ifdef LAMP_SHADOWS
// Engine v3 V1: shadow atlas (render/ShadowAtlas.js). Needs NOISE (hash12).
#define MAX_SHADOWS ${MAX_SHADOWS}
#ifndef SHADOW_TAPS
#define SHADOW_TAPS 4
#endif
uniform sampler2DShadow uShadowMap;
uniform mat4 uShadowMat[MAX_SHADOWS];
uniform vec4 uShadowRect[MAX_SHADOWS];   // atlas tile: offset.xy, size.zw (uv)
uniform vec4 uShadowBias[MAX_SHADOWS];   // x normal offset per meter of distance, y depth bias, z constant normal offset (m)
uniform float uLampShadow[MAX_LAMPS];    // packed lamp -> tile (-1 = none)
uniform float uFlashShadow;
uniform float uMoonShadow;
uniform float uMoonShadowFar;            // the wide moon cascade (-1 = none)
uniform vec2 uShadowTexel;

const vec2 SHADOW_DISK[16] = vec2[](
  vec2(-0.613, 0.354), vec2(0.170, -0.854), vec2(0.722, 0.553), vec2(-0.244, -0.290),
  vec2(0.432, -0.172), vec2(-0.888, -0.321), vec2(-0.068, 0.811), vec2(0.949, -0.141),
  vec2(-0.452, -0.789), vec2(0.311, 0.351), vec2(-0.272, 0.501), vec2(0.586, -0.642),
  vec2(-0.938, 0.207), vec2(0.081, -0.341), vec2(0.636, 0.142), vec2(-0.538, -0.049)
);

// 1 = lit, 0 = in shadow. d is the distance from the light (for the normal offset).
float shadowAt(int s, vec3 P, vec3 N, float d) {
  vec4 b = uShadowBias[s];
  vec4 c = uShadowMat[s] * vec4(P + N * (b.x * d + b.z), 1.0);
  if (c.w <= 0.0) return 1.0;
  vec3 q = c.xyz / c.w;
  if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0 || q.z >= 1.0) return 1.0;
  vec4 r = uShadowRect[s];
  vec2 lo = r.xy + uShadowTexel * 1.5, hi = r.xy + r.zw - uShadowTexel * 1.5;
  vec2 uv = r.xy + q.xy * r.zw;
  float z = q.z - b.y;
#if SHADOW_TAPS <= 1
  return texture(uShadowMap, vec3(clamp(uv, lo, hi), z));
#else
  float a = hash12(gl_FragCoord.xy) * 6.2832;
  mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 rad = uShadowTexel * (1.0 + 0.12 * float(SHADOW_TAPS));
  float sum = 0.0;
  for (int i = 0; i < SHADOW_TAPS; i++) {
    sum += texture(uShadowMap, vec3(clamp(uv + rot * SHADOW_DISK[i] * rad, lo, hi), z));
  }
  return sum / float(SHADOW_TAPS);
#endif
}
#endif

float lampAtten(float d, float range) {
  float x = d / range;
  float win = clamp(1.0 - x * x * x * x, 0.0, 1.0);
  return win * win / (d * d + 0.6);
}

float spotFactor(vec3 L, vec4 dir, float cosOuter) {
  if (cosOuter < -1.5) return 1.0;
  return smoothstep(cosOuter, dir.w, dot(-L, dir.xyz));
}

// Flashlight intensity pattern of a parabolic reflector: a gaussian hotspot
// inside a wide, soft spill. Angles come from 1 - cos (no acos), and the pattern
// has no rings or hard edge: it reaches zero smoothly at the spill angle.
float flashCookie(float cd) {
  float a2 = 2.0 * max(1.0 - cd, 0.0);            // ~ angle^2 for small angles
  float hot2 = 2.0 * (1.0 - uFlashCone.y);
  float spill2 = 2.0 * (1.0 - uFlashCone.x);
  float hot = exp(-1.7 * a2 / hot2);
  float s = clamp(1.0 - a2 / spill2, 0.0, 1.0);
  float spill = s * s * (3.0 - 2.0 * s);
  return hot + 0.4 * spill * spill;
}

// Photometric flashlight: cookie / d^2, no range window. Returns irradiance scale.
float flashIrradiance(vec3 P, vec3 N, out vec3 L) {
  vec3 Lv = uFlashPos.xyz - P;
  float d2 = dot(Lv, Lv);
  float d = sqrt(d2);
  L = Lv / max(d, 1e-3);
  float cd = dot(-L, uFlashDir.xyz);
  if (cd <= uFlashCone.x || d > uFlashDir.w) return 0.0;
  float fade = 1.0 - smoothstep(uFlashDir.w * 0.6, uFlashDir.w, d);
  return max(dot(N, L), 0.0) * flashCookie(cd) * fade / (d2 + 0.09);
}

// Sky light from a hemisphere: the sky above, light bounced off the (snowy) ground below.
vec3 skyLight(vec3 N) {
  return mix(uGroundAmb, uSkyAmb, N.y * 0.5 + 0.5);
}
// The moon (or the sun, in dev mode's day): a real directional light, plain
// Lambert, so slopes facing it are brighter than slopes facing away and the
// relief of the land reads the way it does in a photo.
#ifdef LAMP_SHADOWS
// How far toward the edge of a shadow tile P falls: 0 at the centre, 1 at the edge.
float tileEdge(int s, vec3 P) {
  vec4 c = uShadowMat[s] * vec4(P, 1.0);
  vec2 q = c.xy / c.w;
  return max(abs(q.x - 0.5), abs(q.y - 0.5)) * 2.0;
}
// Two moon cascades: a sharp one around the camera, a wide one past it. They
// cross-fade, and the last one fades to unshadowed at its edge, so there's no line.
float moonShadow(vec3 P, vec3 N) {
  int s = int(uMoonShadow);
  float e = tileEdge(s, P);
  bool far = uMoonShadowFar >= 0.0;
  float w = far ? smoothstep(0.72, 0.94, e) : 0.0;
  float sh = 1.0;
  if (w < 1.0) sh = mix(shadowAt(s, P, N, 0.0), 1.0, far ? 0.0 : smoothstep(0.8, 1.0, e));
  if (w > 0.0) {
    int f = int(uMoonShadowFar);
    float sf = mix(shadowAt(f, P, N, 0.0), 1.0, smoothstep(0.8, 1.0, tileEdge(f, P)));
    sh = mix(sh, sf, w);
  }
  return sh;
}
#endif
float moonLight(vec3 P, vec3 N) {
  float moon = max(dot(N, uMoonDir), 0.0);
#ifdef LAMP_SHADOWS
  if (uMoonShadow >= 0.0 && moon > 0.0) moon *= moonShadow(P, N);
#endif
  return moon;
}

vec3 directLight(vec3 P, vec3 N) {
  vec3 sum = skyLight(N);
  sum += uMoonCol * moonLight(P, N);
  for (int i = 0; i < MAX_LAMPS; i++) {
    if (i >= uLampCount) break;
    vec3 Lv = uLampPos[i].xyz - P;
    float d = length(Lv);
    if (d > uLampPos[i].w) continue;
    vec3 L = Lv / d;
    float ndl = max((dot(N, L) + 0.2) / 1.2, 0.0);
    float lit = ndl * lampAtten(d, uLampPos[i].w) * spotFactor(L, uLampDir[i], uLampCol[i].w);
#ifdef LAMP_SHADOWS
    if (uLampShadow[i] >= 0.0 && lit > 0.0) lit *= shadowAt(int(uLampShadow[i]), P, N, d);
#endif
    sum += uLampCol[i].rgb * lit;
  }
  if (uFlashPos.w > 0.0) {
    vec3 L;
    float fl = flashIrradiance(P, N, L);
#ifdef LAMP_SHADOWS
#ifndef NO_FLASH_SHADOW
    // (The creature skips this: the beam comes from the eye, so its shadows on
    // him are hidden from the camera, and on a close skinned body they turned
    // into self-shadowing that blacked him out.)
    if (uFlashShadow >= 0.0 && fl > 0.0) fl *= shadowAt(int(uFlashShadow), P, N, distance(P, uFlashPos.xyz));
#endif
#endif
    sum += uFlashCol * (uFlashPos.w * 120.0 * fl);
    // Light bounced off whatever the beam is hitting: a soft fill around the
    // spot that matters most indoors and against nearby walls.
    if (uFlashBounce.w > 0.0) {
      vec3 Bv = uFlashBounce.xyz - P;
      float b2 = dot(Bv, Bv);
      float wrap = max((dot(N, Bv * inversesqrt(max(b2, 1e-4))) + 0.6) / 1.6, 0.0);
      sum += uFlashCol * uFlashBounce.w * wrap / (b2 + 1.2);
    }
  }
  return sum;
}
`;

// Fog for forward-shaded transparent FX (the opaque scene is fogged in the atmosphere pass).
export const FOG_PARS = /* glsl */ `
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uFogHeightFalloff;
uniform float uFogBase;
uniform float uFogHaze;             // aerial-perspective haze density at uFogBase (scale height 600 m)
#define HAZE_FALLOFF 0.00167
// Optical depth of an exponential height layer between cam and P.
float heightLayer(vec3 cam, vec3 d, float dist, float density, float k) {
  float od = density * exp(-k * (cam.y - uFogBase)) * dist;
  float dy = d.y * k;
  if (abs(dy) > 1e-4) od *= (1.0 - exp(-dy)) / dy;
  return od;
}
float fogDepth(vec3 cam, vec3 P) {
  vec3 d = P - cam;
  float dist = length(d);
  return heightLayer(cam, d, dist, uFogDensity, uFogHeightFalloff)
       + heightLayer(cam, d, dist, uFogHaze, HAZE_FALLOFF);
}
float fogTransmittance(vec3 cam, vec3 P) { return exp(-fogDepth(cam, P)); }
// Local extinction coefficient at a height (both layers).
float fogDensityAt(float y) {
  return uFogDensity * exp(-uFogHeightFalloff * (y - uFogBase)) + uFogHaze * exp(-HAZE_FALLOFF * (y - uFogBase));
}
`;

// Procedural surface detail, chosen by the per-vertex surface id.
// 0 plain, 1 ground, 2 asphalt, 3 concrete, 4 siding, 5 shingles, 6 bark,
// 7 snow, 8 planks, 9 metal, 10 foliage, 11 brick
export const SURFACES = /* glsl */ `
float surfaceDetail(float id, vec3 P, vec3 N, float dist) {
  float fade = clamp(1.0 - dist / 70.0, 0.0, 1.0);
  float d = 1.0;
  if (id < 0.5) {
    d = 0.94 + 0.12 * vnoise(P.xz * 3.0 + P.y * 2.0);
  } else if (id < 1.5) {
    float big = fbm3(P.xz * 0.21);
    float mid = vnoise(P.xz * 1.7);
    float fine = vnoise(P.xz * 11.0);
    d = mix(0.55, 1.25, big) * mix(0.8, 1.12, mid) * mix(1.0, mix(0.85, 1.1, fine), fade);
  } else if (id < 2.5) {
    float crack = smoothstep(0.035, 0.0, abs(vnoise(P.xz * 0.9) - 0.5));
    d = (0.88 + 0.22 * vnoise(P.xz * 7.0)) * (1.0 - 0.3 * crack * fade) * mix(0.8, 1.1, fbm3(P.xz * 0.3));
  } else if (id < 3.5) {
    vec2 g = abs(fract(P.xz / 1.6) - 0.5);
    float joint = smoothstep(0.485, 0.5, max(g.x, g.y));
    d = (0.86 + 0.2 * vnoise(P.xz * 5.0)) * (1.0 - 0.35 * joint * fade) * mix(0.75, 1.1, fbm3(P.xz * 0.5));
  } else if (id < 4.5) {
    float lap = fract(P.y * 4.6);
    d = (1.0 - 0.32 * smoothstep(0.78, 1.0, lap) * fade) * (0.92 + 0.12 * vnoise(vec2(P.x + P.z, P.y) * 3.0));
  } else if (id < 5.5) {
    float row = floor(P.y * 7.0);
    float tile = fract((P.x + P.z) * 2.2 + hash12(vec2(row, 3.0)) );
    d = (0.78 + 0.3 * hash12(vec2(row, floor((P.x + P.z) * 2.2)))) * (1.0 - 0.3 * smoothstep(0.85, 1.0, fract(P.y * 7.0)) * fade);
    d *= 0.9 + 0.1 * tile;
  } else if (id < 6.5) {
    d = 0.7 + 0.45 * vnoise(vec2((P.x + P.z) * 9.0, P.y * 1.4));
  } else if (id < 7.5) {
    d = 0.92 + 0.1 * vnoise(P.xz * 2.0) + step(0.997, hash13(floor(P * 55.0))) * 1.8 * fade;
  } else if (id < 8.5) {
    float plank = fract((abs(N.x) > 0.5 ? P.z : P.x) * 5.0);
    d = (0.82 + 0.25 * vnoise(vec2(P.x * 0.7 + P.z * 0.7, P.y) * 8.0)) * (1.0 - 0.3 * smoothstep(0.88, 1.0, plank) * fade);
  } else if (id < 9.5) {
    d = 0.95 + 0.08 * vnoise(P.xy * 4.0 + P.z);
  } else if (id < 10.5) {
    d = 0.65 + 0.55 * vnoise(P.xz * 2.7 + P.y * 3.1);
  } else if (id > 11.5) {
    d = 1.0;                                    // glass: plain
  } else {
    vec2 b = vec2((P.x + P.z) * 4.0 + floor(P.y * 7.0) * 0.5, P.y * 7.0);
    vec2 f = abs(fract(b) - 0.5);
    d = (0.8 + 0.3 * hash12(floor(b))) * (1.0 - 0.4 * smoothstep(0.42, 0.5, max(f.x, f.y)) * fade);
  }
  return d;
}
`;
