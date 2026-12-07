import { FOG_PARS } from './common.js';

// Window glass you can see through (houses you can go into, world/builders/home.js).
// Drawn in the additive FX pass, after the opaque scene: the room or the street
// behind it stays visible, and the pane adds only what glass adds on a winter night:
//   - a reflection of the sky, stronger at grazing angles (Fresnel, old float glass
//     is never perfectly flat, so a little all the time);
//   - from outside, the glow of a lit room seen through a sheer curtain or frosted
//     glass (aGlow, per vertex; the room's lamp state scales it through uGlowScale);
//   - frost creeping in from the frame's corners.
// Fogged like the lamp halos (LampFX).

export const GLASS_VERT = /* glsl */ `
attribute vec4 aGlow;     // rgb glow colour * strength, a: room index (for uGlowScale)
attribute vec2 aPane;     // 0..1 across the pane (frost toward the edges)
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vGlow;
varying vec2 vPane;
uniform float uGlowScale[16];
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  int k = int(aGlow.a + 0.5);
  vGlow = aGlow.rgb * uGlowScale[k];
  vPane = aPane;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const GLASS_FRAG = /* glsl */ `
${FOG_PARS}
uniform vec3 uSkyTint;
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vGlow;
varying vec2 vPane;
void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  float facing = dot(normalize(vN), V);            // > 0 from outside
  float c = abs(facing);
  float fres = 0.05 + 0.95 * pow(1.0 - c, 5.0);
  vec2 e = min(vPane, 1.0 - vPane);
  float frost = (1.0 - smoothstep(0.0, 0.22, min(e.x, e.y))) * 0.6 + (1.0 - smoothstep(0.0, 0.5, e.x + e.y)) * 0.4;
  vec3 col = uSkyTint * (fres * 0.9 + 0.04 + frost * 0.05);
  // the lit room, seen from outside through a curtain: brighter head-on
  if (facing > 0.0) col += vGlow * (0.18 + 0.32 * c) * (1.0 + frost * 0.6);
  float T = fogTransmittance(cameraPosition, vWorld);
  gl_FragColor = vec4(col * mix(0.25, 1.0, T), 1.0);
}
`;
