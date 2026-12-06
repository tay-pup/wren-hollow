import * as THREE from 'three';
import { LIGHT_PARS, FOG_PARS } from '../render/shaders/common.js';

const MAX = 14000;

// GPU rain and snow: a box of particles that wraps around the camera,
// lit per-vertex by the nearby lamps and the flashlight, in one draw call.
const VERT = /* glsl */ `
${LIGHT_PARS}
${FOG_PARS}
attribute vec4 aSeed;
uniform vec3 uCam;
uniform float uClock;
uniform float uBox;
uniform float uHeight;
uniform vec2 uWindXZ;
uniform float uMode;
uniform float uAmount;
varying vec3 vCol;
varying vec2 vUv;

void main() {
  if (aSeed.w > uAmount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  bool snow = uMode > 0.5;
  float speed = snow ? mix(0.7, 1.4, aSeed.w) : mix(9.0, 13.0, aSeed.w);
  vec3 p = vec3(aSeed.x * uBox, aSeed.y * uHeight, aSeed.z * uBox);
  p.y -= uClock * speed;
  p.xz += uWindXZ * uClock * (snow ? 1.0 : 0.35);
  if (snow) p.xz += vec2(sin(uClock * 0.9 + aSeed.x * 40.0), cos(uClock * 0.7 + aSeed.z * 40.0)) * 0.35;
  vec3 origin = uCam - vec3(uBox * 0.5, uHeight * 0.45, uBox * 0.5);
  p = mod(p - origin, vec3(uBox, uHeight, uBox)) + origin;

  vec3 toCam = uCam - p;
  vec3 side = normalize(vec3(-toCam.z, 0.0, toCam.x) + 1e-5);
  vec3 fall = normalize(vec3(uWindXZ.x * (snow ? 0.0 : 0.035), -1.0, uWindXZ.y * (snow ? 0.0 : 0.035)));
  vec3 wp;
  if (snow) {
    vec3 up = normalize(cross(side, normalize(toCam)));
    // real flakes: small, varied, and a touch stretched along the fall (a camera
    // shutter smears them), not round glowing dots
    float fs = mix(0.014, 0.03, fract(aSeed.x * 17.0) * fract(aSeed.z * 23.0) * 1.4);
    wp = p + side * position.x * fs + up * position.y * fs * 1.7;
  } else {
    wp = p + side * position.x * 0.012 - fall * position.y * 0.55;
  }
  vUv = position.xy + 0.5;

  // snow is white and catches all the sky light; it should read against a night sky
  vec3 light = snow ? uSkyAmb * 2.0 + uMoonCol * 0.8 : uSkyAmb * 3.0 + uMoonCol;
  for (int i = 0; i < MAX_LAMPS; i++) {
    if (i >= uLampCount) break;
    float d = distance(uLampPos[i].xyz, wp);
    if (d < uLampPos[i].w) light += uLampCol[i].rgb * lampAtten(d, uLampPos[i].w) * 1.6;
  }
  if (uFlashPos.w > 0.0) {
    vec3 lv = wp - uFlashPos.xyz;
    float d = length(lv);
    if (dot(lv / d, uFlashDir.xyz) > uFlashCone.x) light += uFlashCol * uFlashPos.w * 3.0 / (d * d + 1.0);
  }
  float T = fogTransmittance(uCam, wp);
  // flakes right at the lens would be huge out-of-focus blobs: fade them out
  float near = smoothstep(snow ? 1.2 : 0.3, snow ? 3.5 : 1.5, length(toCam));
  vCol = light * T * near * (snow ? 1.5 : 0.55);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform float uMode;
varying vec3 vCol;
varying vec2 vUv;
void main() {
  vec2 p = vUv - 0.5;
  float a = uMode > 0.5 ? smoothstep(0.5, 0.32, length(p * vec2(1.0, 0.9))) : smoothstep(0.5, 0.0, abs(p.x)) * smoothstep(0.5, 0.2, abs(p.y));
  gl_FragColor = vec4(vCol * a, 1.0);
}
`;

export class Weather {
  constructor(game) {
    this.game = game;
    this.clock = 0;
    const r = game.renderer;
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const seeds = new Float32Array(MAX * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    geo.instanceCount = MAX;
    this.uniforms = {
      ...r.lights.uniforms,
      ...r.fogUniforms,
      uCam: { value: new THREE.Vector3() },
      uClock: { value: 0 },
      uBox: { value: 34 },
      uHeight: { value: 20 },
      uWindXZ: { value: new THREE.Vector2(0.6, 0.2) },
      uMode: { value: 0 },
      uAmount: { value: 0 },
    };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,          // the billboards are built facing either way
      depthWrite: false,
      transparent: true,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    r.fxScene.add(this.mesh);
  }

  update(dt) {
    const atm = this.game.renderer.atmosphere.current;
    const amount = (atm.weather === 'none' ? 0 : atm.weatherAmount) * this.game.settings.get('weatherDensity');
    this.mesh.visible = amount > 0.005;
    if (!this.mesh.visible) return;
    this.clock += dt;
    const u = this.uniforms;
    u.uClock.value = this.clock;
    u.uCam.value.copy(this.game.camera.position);
    u.uMode.value = atm.weather === 'snow' ? 1 : 0;
    u.uAmount.value = amount;
    u.uWindXZ.value.set(atm.wind * 1.5, atm.wind * 0.5);
  }
}
