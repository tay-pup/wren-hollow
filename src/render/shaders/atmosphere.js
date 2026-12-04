import { NOISE, LIGHT_PARS, FOG_PARS } from './common.js';

// Fullscreen triangle vertex shader shared by all post passes.
export const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Deferred atmosphere: height fog, analytic lamp in-scattering, flashlight
// beam and the night sky, computed once per pixel from the depth buffer.
// Also copies depth so additive FX can be depth-tested afterwards.
export const ATMOSPHERE_FRAG = /* glsl */ `
${NOISE}
${LIGHT_PARS}
${FOG_PARS}
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uCamPos;
uniform float uScatter;
uniform float uBeam;
uniform float uSkyDist;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uCloudCol;
uniform float uClouds;
uniform float uStars;
uniform float uFrame;
uniform float uBeamFar;             // how far the beam haze is marched (fades long before)
uniform int uGlowCount;
uniform vec4 uGlowPos[MAX_GLOWS];   // town light clusters: xyz center, w radius
uniform vec3 uGlowCol[MAX_GLOWS];   // rgb power
varying vec2 vUv;

// Henyey-Greenstein phase: fog droplets scatter mostly forward, so a beam
// pointing away from you is faint and one pointing at you is bright.
float phaseHG(float c, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (12.566 * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5));
}

vec3 skyColor(vec3 rd) {
  float h = clamp(rd.y, 0.0, 1.0);
  vec3 c = mix(uSkyHorizon, uSkyTop, pow(h, 0.55));
  float md = max(dot(rd, uMoonDir), 0.0);
  c += uMoonCol * (smoothstep(0.99965, 0.9998, md) * 60.0 + pow(md, 18.0) * 1.4 + pow(md, 3.0) * 0.25);
  vec3 cell = floor(rd * 420.0);
  float s = hash13(cell);
  float star = smoothstep(0.9975, 1.0, s) * (0.55 + 0.45 * sin(uTime * (2.0 + s * 3.0) + s * 90.0));
  c += vec3(0.75, 0.8, 1.0) * star * uStars * smoothstep(0.04, 0.35, rd.y);
  vec2 cp = rd.xz / max(rd.y, 0.06) * 0.9 + vec2(uTime * 0.006, uTime * 0.002);
  float cl = fbm3(cp);
  c = mix(c, uCloudCol + uMoonCol * pow(md, 6.0) * 2.0, smoothstep(0.42, 0.85, cl) * uClouds * smoothstep(0.0, 0.25, rd.y));
  return c;
}

void main() {
  float depth = texture(tDepth, vUv).r;
  vec4 ndc = vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 vp = uInvProj * ndc;
  vp /= vp.w;
  vec3 wpos = (uCamWorld * vec4(vp.xyz, 1.0)).xyz;
  vec3 cam = uCamPos;
  vec3 rd = normalize(wpos - cam);
  bool isSky = depth >= 0.999999;

  float L = isSky ? uSkyDist : length(wpos - cam);
  vec3 P = cam + rd * L;
  vec3 surf = isSky ? skyColor(rd) : texture(tColor, vUv).rgb;

  // Exponential height fog.
  float T = fogTransmittance(cam, P);
  vec3 col = surf * T + uFogColor * (1.0 - T);

  // Closed-form single scattering from each nearby lamp:
  // integral of 1/(h^2 + (t - t0)^2) dt over [0, L].
  vec3 scat = vec3(0.0);
  for (int i = 0; i < MAX_LAMPS; i++) {
    if (i >= uLampCount) break;
    vec3 lp = uLampPos[i].xyz;
    float t0 = dot(lp - cam, rd);
    vec3 cp = cam + rd * clamp(t0, 0.0, L);
    // h is floored so a ray grazing the bulb doesn't flood the whole frame.
    float h = sqrt(dot(cam + rd * t0 - lp, cam + rd * t0 - lp) + 2.2);
    float a = (atan((L - t0) / h) - atan(-t0 / h)) / h;
    float spot = uLampCol[i].w < -1.5 ? 1.0 : 0.12 + 0.88 * smoothstep(uLampCol[i].w - 0.35, uLampDir[i].w, dot(normalize(cp - lp), uLampDir[i].xyz));
    // Keep each glow local: fade with the ray's closest distance relative to
    // the lamp's range, and with fog extinction between camera and lamp.
    float range = uLampPos[i].w;
    float win = exp(-h * h / (range * range * 0.18));
    // Extinction from the camera to the glow, through the real height fog,
    // scaled by the fog actually present around the lamp.
    float ext = fogTransmittance(cam, cp) * fogDensityAt(cp.y) / max(uFogDensity, 1e-4);
    // Standing under a lamp: every ray passes close to the bulb, which used to
    // flood the whole frame orange. Ease the glow off as the camera gets close.
    float under = mix(0.18, 1.0, smoothstep(2.0, 12.0, length(lp - cam)));
    scat += uLampCol[i].rgb * a * spot * win * ext * under;
  }
  col += scat * uScatter * uFogDensity * 5.0;

  // Town glow: each cluster of lights brightens the fog above it, so the valley
  // reads as a dim orange dome from the ridge and goes out with the power.
  vec3 glow = vec3(0.0);
  for (int i = 0; i < MAX_GLOWS; i++) {
    if (i >= uGlowCount) break;
    vec3 gp = uGlowPos[i].xyz;
    float R = uGlowPos[i].w;
    float t0 = dot(gp - cam, rd);
    vec3 cp = cam + rd * clamp(t0, 0.0, L);
    float h = sqrt(dot(cam + rd * t0 - gp, cam + rd * t0 - gp) + R * R);
    float a = (atan((L - t0) / h) - atan(-t0 / h)) / h;
    float near = 0.3 + 0.7 * smoothstep(R * 0.5, R * 3.0, length(gp - cam));
    glow += uGlowCol[i] * a * fogTransmittance(cam, cp) * fogDensityAt(cp.y) * near;
  }
  col += glow * uScatter * 2.0;

  // Flashlight beam haze: single scattering of the cookie, 1/d^2 from the lens,
  // HG phase, extinction. Marched to the depth buffer (or uBeamFar on sky) with
  // quadratic spacing; there's no range cut, so it fades instead of ending.
  if (uFlashPos.w > 0.0 && uBeam > 0.0) {
    float tEnd = min(L, uBeamFar);
    vec2 fc = gl_FragCoord.xy + vec2(mod(uFrame, 4.0) * 5.588, mod(uFrame, 4.0) * 3.231);
    float jitter = fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));
    float sigma = fogDensityAt(cam.y);
    float beam = 0.0;
    for (int s = 0; s < BEAM_STEPS; s++) {
      float u = (float(s) + jitter) / float(BEAM_STEPS);
      float t = 0.2 + (tEnd - 0.2) * u * u;
      float dtv = (tEnd - 0.2) * 2.0 * u / float(BEAM_STEPS);
      vec3 p = cam + rd * t;
      vec3 lv = p - uFlashPos.xyz;
      float d2 = dot(lv, lv);
      float d = sqrt(d2);
      vec3 ld = lv / max(d, 1e-3);
      float cd = dot(ld, uFlashDir.xyz);
      if (cd <= uFlashCone.x) continue;
      float ph = phaseHG(dot(ld, -rd), 0.5) + 0.012;
      beam += flashCookie(cd) * ph / (d2 + 0.35) * exp(-sigma * (t + d)) * fogDensityAt(p.y) * dtv;
    }
    col += uFlashCol * (uFlashPos.w * beam * uBeam * 7.5);
  }

  gl_FragColor = vec4(col, 1.0);
  gl_FragDepth = depth;
}
`;
