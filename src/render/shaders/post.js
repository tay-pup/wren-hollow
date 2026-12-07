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
// The tape (ui/TapeSequence.js): the episode opening plays as a VHS tape over
// the live scene. uTape: how much tape look; uTrack: a tracking glitch burst;
// uBlue: the VCR's blue screen; uTapeBlack: blank tape; tCard/uCard: the title
// text, drawn into the picture so it gets the same tape damage as the scene.
uniform float uTape;
uniform float uTrack;
uniform float uBlue;
uniform float uTapeBlack;
uniform sampler2D tCard;
uniform float uCard;
varying vec2 vUv;

// AgX (Troy Sobotka's view transform; the polynomial fit is Benjamin Wrensch's).
// Unlike the ACES fit it bends bright colours toward white the way film and a
// camera sensor do: a sodium lamp reads as a hot near-white core with an orange
// falloff, not a flat orange disc, and the snow under it keeps its colour.
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 c) {
  const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                          0.0784335999999992, 0.878468636469772, 0.0784336,
                          0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                           -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                           -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  const float lo = -12.47393, hi = 4.026069;
  c = clamp(log2(max(inset * c, 1e-10)), lo, hi);
  c = agxContrast((c - lo) / (hi - lo));
  return pow(clamp(outset * c, 0.0, 1.0), vec3(2.2));   // back to linear for the grade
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

  float tape = vhs ? 1.0 : uTape;
  if (tape > 0.0) {
    float line = floor(uv.y * 240.0);
    float tick = floor(uTime * 30.0);
    float bandPos = fract(uTime * 0.045);
    float band = exp(-pow((uv.y - (1.0 - bandPos)) * 28.0, 2.0));
    uv.x += ((hash12(vec2(line, floor(uTime * 24.0))) - 0.5) * 0.0018 + band * (vnoise(vec2(line * 0.3, uTime * 40.0)) - 0.5) * 0.03) * tape;
    // head-switching noise: the bottom few lines tear sideways, like real tape
    float hs = smoothstep(0.03, 0.0, uv.y);
    uv.x += hs * (hash12(vec2(line, tick)) - 0.25) * 0.06 * tape;
    if (uTrack > 0.0) {
      // tracking: bands of the picture shear sideways and the frame rolls a little
      float tb = vnoise(vec2(uv.y * 7.0 + uTime * 3.0, uTime * 11.0));
      uv.x += smoothstep(0.5, 0.85, tb) * (hash12(vec2(line, tick)) - 0.3) * 0.09 * uTrack;
      uv.y = fract(uv.y + (vnoise(vec2(uTime * 6.0, 1.3)) - 0.5) * 0.05 * uTrack * uTrack);
    }
  }
  if (uDistort > 0.0) {
    uv += (vec2(vnoise(uv * 9.0 + uTime * 2.0), vnoise(uv * 9.0 - uTime * 2.3)) - 0.5) * 0.012 * uDistort;
  }

  vec2 dir = uv - 0.5;
  float r2 = dot(dir, dir);
  vec2 caOff = dir * uCA * r2 + vec2(0.0022 * tape + 0.004 * uTrack, 0.0);
  vec3 col;
  if (tape > 0.0 || uTrack > 0.0) {
    // the tape's colour split is meant to be raw
    col.r = texture(tScene, uv + caOff).r;
    col.g = texture(tScene, uv).g;
    col.b = texture(tScene, uv - caOff).b;
  } else {
    // The lens fringe moves only the smooth part of the picture: red and blue are
    // shifted by the difference of a small blur (about 3 px) at the shifted and the
    // true spot. Sampling them raw a pixel or two apart split pixel-fine detail (the
    // chain-link wire and its far-off dither) into purple and green moire.
    col = texture(tScene, uv).rgb;
    vec2 p = 0.75 / uSceneRes;
    vec2 ur = uv + caOff, ub = uv - caOff;
    vec3 b0 = texture(tScene, uv + vec2(-p.x, -p.y)).rgb + texture(tScene, uv + vec2(p.x, -p.y)).rgb +
              texture(tScene, uv + vec2(-p.x, p.y)).rgb + texture(tScene, uv + vec2(p.x, p.y)).rgb;
    float br = texture(tScene, ur + vec2(-p.x, -p.y)).r + texture(tScene, ur + vec2(p.x, -p.y)).r +
               texture(tScene, ur + vec2(-p.x, p.y)).r + texture(tScene, ur + vec2(p.x, p.y)).r;
    float bb = texture(tScene, ub + vec2(-p.x, -p.y)).b + texture(tScene, ub + vec2(p.x, -p.y)).b +
               texture(tScene, ub + vec2(-p.x, p.y)).b + texture(tScene, ub + vec2(p.x, p.y)).b;
    col.r = max(col.r + (br - b0.r) * 0.25, 0.0);
    col.b = max(col.b + (bb - b0.b) * 0.25, 0.0);
  }
  col += texture(tBloom, uv).rgb * uBloom;

  // Vignette before the curve, as a lens does it (light falls off at the edges).
  col *= 1.0 - uVignette * r2 * 2.0;
  col = agx(col * uExposure);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, uSaturation);
  col *= mix(vec3(1.0), uHighTint, smoothstep(0.25, 1.0, lum));
  col += uShadowTint * (1.0 - smoothstep(0.0, 0.6, lum));
  col = mix(col, vec3(0.22, 0.0, 0.01) * (0.6 + lum), uHurt * smoothstep(0.08, 0.5, r2 * 2.0));

  col = toSRGB(col);
  col = (col - 0.5) * uContrast + 0.5;

  vec2 grainCoord = retro ? floor(uv * uSceneRes) : gl_FragCoord.xy;
  float g = hash12(grainCoord + fract(uTime * 7.31) * 811.0) - 0.5;
  col += g * uGrain * 0.11 * (1.0 - col * 0.5);

  if (tape > 0.0) {
    float l2 = dot(col, vec3(0.3, 0.59, 0.11));
    col = mix(col, vec3(l2) * vec3(0.82, 1.0, 0.78), 0.4 * tape);
    col *= 1.0 - 0.1 * tape + 0.1 * tape * sin(gl_FragCoord.y * 1.5708);
    col += step(0.9993, hash12(floor(gl_FragCoord.xy / 2.0) + floor(uTime * 30.0))) * 0.4 * tape;
  }
  if (retro) {
    vec2 px = floor(uv * uSceneRes);
    col = floor(col * uLevels + bayer4(px)) / uLevels;
  } else {
    col += (bayer4(gl_FragCoord.xy) - 0.5) / 255.0;
  }

  col *= 1.0 - uFade;
  if (uTape > 0.0) {
    float tick = floor(uTime * 30.0);
    // blank tape: black with a faint living noise, never a dead flat black
    col = mix(col, vec3(hash12(floor(gl_FragCoord.xy / 2.0) + tick) * 0.035), uTapeBlack);
    // the VCR's blue screen
    col = mix(col, vec3(0.055, 0.11, 0.6) * (0.93 + 0.07 * sin(gl_FragCoord.y * 1.5708)), uBlue);
    if (uCard > 0.0) {
      // the text is on the tape: same shear, colour bleed and soft smear
      vec2 cb = vec2(0.0016 + 0.004 * uTrack, 0.0);
      vec3 card = vec3(texture(tCard, uv + cb).r, texture(tCard, uv).g, texture(tCard, uv - cb).b);
      vec3 smear = (texture(tCard, uv - vec2(0.004, 0.0)).rgb + texture(tCard, uv - vec2(0.009, 0.0)).rgb) * 0.5;
      col += (card * 0.95 + smear * 0.3) * uCard * (0.94 + 0.06 * sin(gl_FragCoord.y * 1.5708));
    }
    // white dropout streaks while the tracking is off
    col += step(0.982, hash12(vec2(floor(gl_FragCoord.y / 2.0), tick))) * hash12(gl_FragCoord.xy + tick) * 0.7 * uTrack;
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
