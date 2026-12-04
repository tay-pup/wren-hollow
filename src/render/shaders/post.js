import { NOISE } from './common.js';

// 13-tap downsample (Jimenez 2014) with optional soft-knee bright-pass.
export const DOWNSAMPLE_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uPrefilter;
uniform float uThreshold;
uniform float uKnee;
varying vec2 vUv;
vec3 tap(vec2 o) { return texture(tSrc, vUv + o * uTexel).rgb; }
void main() {
  vec3 a = tap(vec2(-2, 2)), b = tap(vec2(0, 2)), c = tap(vec2(2, 2));
  vec3 d = tap(vec2(-2, 0)), e = tap(vec2(0, 0)), f = tap(vec2(2, 0));
  vec3 g = tap(vec2(-2, -2)), h = tap(vec2(0, -2)), i = tap(vec2(2, -2));
  vec3 j = tap(vec2(-1, 1)), k = tap(vec2(1, 1)), l = tap(vec2(-1, -1)), m = tap(vec2(1, -1));
  vec3 col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  if (uPrefilter > 0.5) {
    float br = max(col.r, max(col.g, col.b));
    float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    soft = soft * soft / (4.0 * uKnee + 1e-4);
    col *= max(soft, br - uThreshold) / max(br, 1e-4);
    col = min(col, vec3(30.0));
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

// 9-tap tent upsample, blended additively onto the next larger mip.
export const UPSAMPLE_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uRadius;
varying vec2 vUv;
void main() {
  vec2 d = uTexel * uRadius;
  vec3 s = texture(tSrc, vUv).rgb * 4.0;
  s += (texture(tSrc, vUv + vec2(-d.x, 0)).rgb + texture(tSrc, vUv + vec2(d.x, 0)).rgb +
        texture(tSrc, vUv + vec2(0, -d.y)).rgb + texture(tSrc, vUv + vec2(0, d.y)).rgb) * 2.0;
  s += texture(tSrc, vUv + vec2(-d.x, -d.y)).rgb + texture(tSrc, vUv + vec2(d.x, -d.y)).rgb +
       texture(tSrc, vUv + vec2(-d.x, d.y)).rgb + texture(tSrc, vUv + vec2(d.x, d.y)).rgb;
  gl_FragColor = vec4(s / 16.0, 1.0);
}
`;

// Final composite: bloom, exposure, filmic tonemap, grade, lens, grain,
// dither and the style modes (0 clean, 1 retro, 2 VHS).
export const COMPOSITE_FRAG = /* glsl */ `
${NOISE}
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform vec2 uRes;
uniform vec2 uSceneRes;
uniform float uTime;
uniform float uBloom;
uniform float uExposure;
uniform float uSaturation;
uniform float uContrast;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uVignette;
uniform float uGrain;
uniform float uCA;
uniform float uStyle;
uniform float uLevels;
uniform float uFade;
uniform float uHurt;
uniform float uDistort;
varying vec2 vUv;

vec3 aces(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
float bayer4(vec2 p) {
  ivec2 i = ivec2(mod(p, 4.0));
  const float m[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  return m[i.x + i.y * 4] / 16.0;
}
vec3 toSRGB(vec3 c) {
  c = max(c, 0.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec2 uv = vUv;
  bool vhs = uStyle > 1.5;
  bool retro = uStyle > 0.5 && uStyle < 1.5;

  if (vhs) {
    float line = floor(uv.y * 240.0);
    float bandPos = fract(uTime * 0.045);
    float band = exp(-pow((uv.y - (1.0 - bandPos)) * 28.0, 2.0));
    uv.x += (hash12(vec2(line, floor(uTime * 24.0))) - 0.5) * 0.0018 + band * (vnoise(vec2(line * 0.3, uTime * 40.0)) - 0.5) * 0.03;
  }
  if (uDistort > 0.0) {
    uv += (vec2(vnoise(uv * 9.0 + uTime * 2.0), vnoise(uv * 9.0 - uTime * 2.3)) - 0.5) * 0.012 * uDistort;
  }

  vec2 dir = uv - 0.5;
  float r2 = dot(dir, dir);
  vec2 caOff = dir * uCA * r2 + (vhs ? vec2(0.0022, 0.0) : vec2(0.0));
  vec3 col;
  col.r = texture(tScene, uv + caOff).r;
  col.g = texture(tScene, uv).g;
  col.b = texture(tScene, uv - caOff).b;
  col += texture(tBloom, uv).rgb * uBloom;

  col = aces(col * uExposure);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, uSaturation);
  col *= mix(vec3(1.0), uHighTint, smoothstep(0.25, 1.0, lum));
  col += uShadowTint * (1.0 - smoothstep(0.0, 0.6, lum));
  col *= 1.0 - uVignette * r2 * 2.4;
  col = mix(col, vec3(0.22, 0.0, 0.01) * (0.6 + lum), uHurt * smoothstep(0.08, 0.5, r2 * 2.0));

  col = toSRGB(col);
  col = (col - 0.5) * uContrast + 0.5;

  vec2 grainCoord = retro ? floor(uv * uSceneRes) : gl_FragCoord.xy;
  float g = hash12(grainCoord + fract(uTime * 7.31) * 811.0) - 0.5;
  col += g * uGrain * 0.11 * (1.0 - col * 0.5);

  if (vhs) {
    float l2 = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(col, vec3(l2) * vec3(0.82, 1.0, 0.78), 0.4);
    col *= 0.9 + 0.1 * sin(gl_FragCoord.y * 1.5708);
    col += step(0.9993, hash12(floor(gl_FragCoord.xy / 2.0) + floor(uTime * 30.0))) * 0.4;
  }
  if (retro) {
    vec2 px = floor(uv * uSceneRes);
    col = floor(col * uLevels + bayer4(px)) / uLevels;
  } else {
    col += (bayer4(gl_FragCoord.xy) - 0.5) / 255.0;
  }

  col *= 1.0 - uFade;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
