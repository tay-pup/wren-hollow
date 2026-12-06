import * as THREE from 'three';
import { FOG_PARS } from './shaders/common.js';

// Every lamp and lit window drawn as an energy-conserving point of light, so
// the town reads from the ridge as a grid of sodium dots and warm windows
// (ENGINE.md §6.3). One instanced draw call.
//
// A real bulb is far brighter than anything it lights, so a lamp a kilometer
// away is still a sharp point. Each sprite keeps the source's energy: once it
// is smaller than a pixel it stops shrinking and dims instead, so it never
// aliases away. Fog splits that energy into a sharp core (unscattered, T) and a
// soft aureole (light scattered forward by flakes and droplets, T^0.6 - T, a
// fraction of a degree wide; owner 2026-12-06: no big fuzzballs), which is what
// makes distant lights bloom through haze and adds up to a glow over town.
// Near the camera the real halos (LampFX) and window geometry take over.

const VERT = /* glsl */ `
${FOG_PARS}
attribute vec3 aPos;
attribute vec3 aCol;
attribute vec4 aParams;   // x source radius (m), y far radiance, z fade-in distance, w 1 = window
attribute vec3 aNormal;
attribute float aLevel;
uniform vec2 uRes;
uniform float uPixAng;
uniform float uAureole;
uniform float uCap;
uniform vec4 uBlackoutRect[4];
uniform vec4 uBlackoutAmt;
varying vec2 vPx;
varying vec3 vCore;
varying vec3 vAur;
varying float vCoreR;
varying float vAurR;

float blackout(vec3 P) {
  float b = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 r = uBlackoutRect[i];
    if (P.x > r.x && P.z > r.y && P.x < r.z && P.z < r.w) b = max(b, uBlackoutAmt[i]);
  }
  return b;
}

void main() {
  vec3 toCam = cameraPosition - aPos;
  float d = length(toCam);
  vec3 V = toCam / max(d, 1e-3);
  float lvl = aLevel * smoothstep(aParams.z, aParams.z * 1.8, d);
  if (aParams.w > 0.5) lvl *= (1.0 - blackout(aPos)) * (0.12 + 0.88 * smoothstep(-0.15, 0.45, dot(aNormal, V)));
  if (lvl < 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

  float od = fogDepth(cameraPosition, aPos);
  float T = exp(-od);
  float Teff = exp(-od * 0.6);
  float rPx = aParams.x / (d * uPixAng);
  float E = aParams.y * lvl * 3.14159 * rPx * rPx;     // energy reaching the eye, in pixel units

  vCoreR = max(rPx, 0.9);
  vCore = aCol * min(E * T / (3.14159 * vCoreR * vCoreR), uCap);
  vAurR = max(vCoreR * 2.0, (0.0011 + 0.0014 * min(od, 3.0)) / uPixAng);
  vAur = aCol * min(E * max(Teff - T, 0.0) / (3.14159 * vAurR * vAurR), uCap * 0.12) * uAureole;

  float size = max(vCoreR * 3.0, uAureole > 0.0 ? vAurR * 2.6 : 0.0);
  vPx = position.xy * size;
  // Pull toward the camera so the lamp's own fixture or wall doesn't hide it.
  vec3 c = aPos + V * min(0.6 + d * 0.004, d * 0.5) + aNormal * 0.35 * aParams.w;
  vec4 clip = projectionMatrix * viewMatrix * vec4(c, 1.0);
  clip.xy += vPx * 2.0 / uRes * clip.w;
  gl_Position = clip;
}
`;

const FRAG = /* glsl */ `
varying vec2 vPx;
varying vec3 vCore;
varying vec3 vAur;
varying float vCoreR;
varying float vAurR;
void main() {
  float r2 = dot(vPx, vPx);
  vec3 c = vCore * exp(-r2 / (vCoreR * vCoreR)) + vAur * exp(-r2 / (vAurR * vAurR));
  gl_FragColor = vec4(c, 1.0);
}
`;

// Per kind: source radius, far radiance (a perceptual boost: real bulbs are far
// brighter than our HDR can show up close), fade-in distance, window flag.
const KINDS = {
  street: { r: 0.25, L: 280, near: 70, win: 0 },
  porch: { r: 0.12, L: 170, near: 40, win: 0 },
  window: { r: 0, L: 14, near: 45, win: 1 },
  window_tv: { r: 0, L: 14, near: 45, win: 1 },
  default: { r: 0.2, L: 200, near: 60, win: 0 },
};

export class FarLights {
  constructor(renderer) {
    this.renderer = renderer;
    this.lights = renderer.lights;
    this.version = -1;
    this.mesh = null;
    this.uniforms = {
      ...renderer.fogUniforms,
      uBlackoutRect: this.lights.uniforms.uBlackoutRect,
      uBlackoutAmt: this.lights.uniforms.uBlackoutAmt,
      uRes: { value: new THREE.Vector2(1, 1) },
      uPixAng: { value: 0.001 },
      uAureole: { value: 1 },
      uCap: { value: 6 },
    };
  }

  build() {
    const lamps = this.lights.lamps;
    const n = lamps.length;
    if (!n) return;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), par = new Float32Array(n * 4);
    const nor = new Float32Array(n * 3), lvl = new Float32Array(n);
    lamps.forEach((l, i) => {
      const k = KINDS[l.kind] ?? KINDS.default;
      const win = k.win === 1;
      pos.set([l.position.x, l.position.y, l.position.z], i * 3);
      col.set([l.color.r, l.color.g, l.color.b], i * 3);
      // Windows: radius from glass area, radiance from the glass emission.
      const r = win ? 0.62 : k.r;
      const L = win ? k.L * (l.intensity / 0.9 / 2.3) : k.L * Math.min(1.4, Math.sqrt(l.intensity / 26) + 0.4);
      par.set([r, L, k.near, k.win], i * 4);
      if (win) nor.set([l.direction.x, 0, l.direction.z], i * 3);
      lvl[i] = l.level;
    });
    const quad = new THREE.PlaneGeometry(2, 2);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3));
    g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    g.setAttribute('aParams', new THREE.InstancedBufferAttribute(par, 4));
    g.setAttribute('aNormal', new THREE.InstancedBufferAttribute(nor, 3));
    g.setAttribute('aLevel', new THREE.InstancedBufferAttribute(lvl, 1));
    g.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      transparent: true,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.renderer.fxScene.add(this.mesh);
    this.version = -1;
  }

  update() {
    if (!this.mesh) return;
    const r = this.renderer, cam = r.camera, u = this.uniforms;
    const w = r.sceneRT.width, h = r.sceneRT.height;
    u.uRes.value.set(w, h);
    u.uPixAng.value = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / h;
    u.uAureole.value = r.game.settings.tier === 'chromebook' ? 0 : 1;
    if (this.version === this.lights.version) return;
    this.version = this.lights.version;
    const attr = this.mesh.geometry.getAttribute('aLevel');
    const lamps = this.lights.lamps;
    for (let i = 0; i < lamps.length; i++) attr.array[i] = lamps[i].level;
    attr.needsUpdate = true;
  }
}
