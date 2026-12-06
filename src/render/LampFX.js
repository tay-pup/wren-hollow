import * as THREE from 'three';
import { NOISE, FOG_PARS } from './shaders/common.js';

// Volumetric-looking light cones and bulb halos for every lamp in the world,
// one instanced draw call each. Additive, depth-tested, fogged.

const CONE_VERT = /* glsl */ `
attribute float aLevel;
attribute vec3 aTint;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;
varying float vLevel;
varying vec3 vTint;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec4 wp = m * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = normalize(mat3(m) * vec3(normal.x, normal.y * 0.2, normal.z));
  vH = clamp(-position.y, 0.0, 1.0);
  vLevel = aLevel;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const CONE_FRAG = /* glsl */ `
${NOISE}
${FOG_PARS}
uniform float uIntensity;
uniform float uTime;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;
varying float vLevel;
varying vec3 vTint;
void main() {
  if (vLevel < 0.01) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  float edge = pow(abs(dot(normalize(vN), V)), 3.0);
  float fall = mix(1.0, 0.0, sqrt(vH));
  fall *= smoothstep(0.0, 0.06, vH);
  float camD = distance(cameraPosition, vWorld);
  float nearFade = smoothstep(0.8, 5.0, camD) * (1.0 - smoothstep(180.0, 320.0, camD));
  float T = fogTransmittance(cameraPosition, vWorld);
  float dust = 0.8 + 0.2 * vnoise(vWorld.xz * 1.3 + vec2(vWorld.y * 1.7 - uTime * 0.25, uTime * 0.1));
  vec3 c = vTint * vLevel * edge * fall * nearFade * dust * uIntensity * mix(0.3, 1.0, T);
  gl_FragColor = vec4(c, 1.0);
}
`;

const HALO_VERT = /* glsl */ `
attribute float aLevel;
attribute vec3 aTint;
attribute float aSize;
varying vec2 vUv;
varying float vLevel;
varying vec3 vTint;
varying vec3 vCenter;
varying float vFar;
void main() {
  vec3 center = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 toCam = cameraPosition - center;
  float d = length(toCam);
  // Past ~120 m FarLights draws the lamp as an energy-conserving point instead.
  vFar = 1.0 - smoothstep(70.0, 140.0, d);
  center += toCam / max(d, 1e-3) * min(0.35, d * 0.5);
  // the glow around a bulb is a small angle, not a ball that grows with distance
  float size = aSize * (1.0 + d * 0.006);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = center + (right * position.x + up * position.y) * size;
  vUv = uv;
  vLevel = aLevel;
  vTint = aTint;
  vCenter = center;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const HALO_FRAG = /* glsl */ `
${FOG_PARS}
uniform float uIntensity;
varying vec2 vUv;
varying float vLevel;
varying vec3 vTint;
varying vec3 vCenter;
varying float vFar;
void main() {
  if (vLevel < 0.01 || vFar <= 0.0) discard;
  vec2 p = vUv - 0.5;
  float r2 = dot(p, p) * 4.0;
  float core = exp(-r2 * 90.0) * 6.0;
  float glow = exp(-r2 * 10.0) * 0.42 + exp(-r2 * 3.5) * 0.05;
  float T = fogTransmittance(cameraPosition, vCenter);
  vec3 c = vTint * vLevel * (core * mix(0.4, 1.0, T) + glow * mix(0.2, 1.0, T)) * uIntensity * vFar;
  gl_FragColor = vec4(c, 1.0);
}
`;

export class LampFX {
  constructor(renderer) {
    this.renderer = renderer;
    this.lights = renderer.lights;
    this.version = -1;
    this.coneLamps = [];
    this.haloLamps = [];
    this.common = { ...renderer.fogUniforms, uTime: renderer.lights.uniforms.uTime };
  }

  material(vert, frag, intensity) {
    return new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { ...this.common, uIntensity: { value: intensity } },
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      transparent: true,
    });
  }

  build() {
    const lamps = this.lights.lamps;
    this.coneLamps = lamps.filter((l) => l.cone);
    this.haloLamps = lamps.filter((l) => l.halo > 0);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const up = new THREE.Vector3(0, -1, 0);

    if (this.coneLamps.length) {
      const g = new THREE.ConeGeometry(1, 1, 20, 1, true);
      g.translate(0, -0.5, 0);
      const mesh = new THREE.InstancedMesh(g, this.material(CONE_VERT, CONE_FRAG, 0.018), this.coneLamps.length);
      const level = new Float32Array(this.coneLamps.length);
      const tint = new Float32Array(this.coneLamps.length * 3);
      this.coneLamps.forEach((l, i) => {
        const h = Math.max(1, l.position.y - 0.05);
        const radius = h * Math.tan(Math.acos(l.cosOuter > -1.5 ? l.cosOuter : 0.5)) * 0.62;
        q.setFromUnitVectors(up, l.direction);
        m.compose(l.position, q, s.set(radius, h, radius));
        mesh.setMatrixAt(i, m);
        tint.set([l.color.r, l.color.g, l.color.b], i * 3);
      });
      g.setAttribute('aLevel', new THREE.InstancedBufferAttribute(level, 1));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      this.cones = mesh;
      this.renderer.fxScene.add(mesh);
    }

    if (this.haloLamps.length) {
      const g = new THREE.PlaneGeometry(1, 1);
      const mesh = new THREE.InstancedMesh(g, this.material(HALO_VERT, HALO_FRAG, 1.0), this.haloLamps.length);
      const level = new Float32Array(this.haloLamps.length);
      const tint = new Float32Array(this.haloLamps.length * 3);
      const size = new Float32Array(this.haloLamps.length);
      this.haloLamps.forEach((l, i) => {
        m.makeTranslation(l.position.x, l.position.y, l.position.z);
        mesh.setMatrixAt(i, m);
        tint.set([l.color.r, l.color.g, l.color.b], i * 3);
        size[i] = l.halo * 1.4;
      });
      g.setAttribute('aLevel', new THREE.InstancedBufferAttribute(level, 1));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
      g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 1));
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.halos = mesh;
      this.renderer.fxScene.add(mesh);
    }
    this.version = -1;
  }

  update() {
    if (this.version === this.lights.version) return;
    this.version = this.lights.version;
    for (const [mesh, list] of [[this.cones, this.coneLamps], [this.halos, this.haloLamps]]) {
      if (!mesh) continue;
      const attr = mesh.geometry.getAttribute('aLevel');
      for (let i = 0; i < list.length; i++) attr.array[i] = list[i].level;
      attr.needsUpdate = true;
    }
  }
}
