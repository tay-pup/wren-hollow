import * as THREE from 'three';
import { MAX_LAMPS } from './shaders/common.js';
import { hash2 } from '../core/rng.js';

const GLOWS = 8;
const _fc = new THREE.Color();
const FLASH_WARM = new THREE.Color(1.0, 0.9, 0.74);
const FLASH_DIM = new THREE.Color(1.0, 0.58, 0.28);

// Owns every light in the world. Lamps are plain data; each frame the nearest
// N lit lamps are packed into uniform arrays shared by every lit material.
// Lamps beyond N still render cones and halos through LampFX.
// Lamp colors (V2). 1996 small-town lighting: street and yard lamps are
// mercury vapor (cold blue-green white); porches are incandescent bulbs, warm
// but not saturated. Orange sodium is gone: under the tonemap it went yellow
// (owner, 2026-12-04). Change the look here, not in the builders.
export const LAMP_COLOR = {
  mercury: '#c9e6dd',
  porch: '#ffc994',
  lantern: '#ffc890',
};

export class LightManager {
  constructor() {
    this.lamps = [];
    this.maxActive = 16;
    this.time = 0;
    const v4 = (n = MAX_LAMPS) => Array.from({ length: n }, () => new THREE.Vector4());
    this.uniforms = {
      uLampCount: { value: 0 },
      uLampPos: { value: v4() },
      uLampCol: { value: v4() },
      uLampDir: { value: v4() },
      uMoonDir: { value: new THREE.Vector3(-0.35, 0.85, 0.4).normalize() },
      uMoonCol: { value: new THREE.Color(0.03, 0.034, 0.06) },
      uSkyAmb: { value: new THREE.Color(0.02, 0.02, 0.04) },
      uGroundAmb: { value: new THREE.Color(0.008, 0.008, 0.012) },
      uFlashPos: { value: new THREE.Vector4() },
      uFlashDir: { value: new THREE.Vector4(0, 0, -1, 120) },
      uFlashCol: { value: new THREE.Color(1.0, 0.9, 0.74) },
      // Spill ~24 degrees, hotspot ~6 degrees (half-angles), like a two-D-cell reflector torch.
      uFlashCone: { value: new THREE.Vector2(Math.cos(0.42), Math.cos(0.105)) },
      uFlashBounce: { value: new THREE.Vector4() },
      // Town glow clusters (see buildGlows): light the fog above groups of lamps.
      uGlowCount: { value: 0 },
      uGlowPos: { value: v4(GLOWS) },
      uGlowCol: { value: Array.from({ length: GLOWS }, () => new THREE.Vector3()) },
      uTime: { value: 0 },
      uSnap: { value: 0 },
      uDebugView: { value: 0 },
      uSnow: { value: 0 },      // snow cover on the ground and roofs (atmosphere)
      uWindAmp: { value: 0.4 }, // wind strength for trees and wires (atmosphere) // dev: lighting-only view for tuning shadows and lamps
      // Up to 4 world rects (minX, minZ, maxX, maxZ) whose lit windows go dark.
      uBlackoutRect: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uBlackoutAmt: { value: new THREE.Vector4(0, 0, 0, 0) },
    };
    this.order = [];
    this.dist = new Float32Array(256);
    this.version = 0; // bumps whenever any lamp level changes (LampFX listens)
  }

  addLamp({
    position, color = LAMP_COLOR.mercury, intensity = 26, range = 17,
    direction = new THREE.Vector3(0, -1, 0), outer = 1.0, inner = 0.35,
    group = null, kind = 'street', cone = true, halo = 1, on = true,
  }) {
    const i = this.lamps.length;
    const lamp = {
      index: i, kind, group, cone, halo,
      position: position.clone(),
      color: new THREE.Color(color),
      intensity, range,
      direction: direction.clone().normalize(),
      cosOuter: outer === null ? -2 : Math.cos(outer),
      cosInner: Math.cos(inner),
      on, level: on ? 1 : 0,
      flicker: 0,       // 0..1 constant flicker amount
      burst: 0,         // seconds of switching flicker left
      pending: null,    // { at, on }
      seed: hash2(i, 77) * 100,
    };
    this.lamps.push(lamp);
    if (this.dist.length < this.lamps.length) this.dist = new Float32Array(this.lamps.length * 2);
    return lamp;
  }

  // Switch a group of lamps on/off, optionally one after another (stagger seconds),
  // ordered by distance from `from` (so blackouts can sweep down a street).
  setGroup(group, on, { stagger = 0, from = null, delay = 0 } = {}) {
    const list = this.lamps.filter((l) => l.group === group);
    if (from) list.sort((a, b) => b.position.distanceToSquared(from) - a.position.distanceToSquared(from));
    list.forEach((l, i) => { l.pending = { at: this.time + delay + i * stagger, on }; });
  }

  update(dt, camera) {
    this.time += dt;
    const t = this.time;
    let changed = false;
    for (const l of this.lamps) {
      if (l.pending && t >= l.pending.at) {
        if (l.on !== l.pending.on) { l.on = l.pending.on; l.burst = 0.7; }
        l.pending = null;
      }
      let target = l.on ? 1 : 0;
      if (l.burst > 0) {
        l.burst -= dt;
        target = hash2(Math.floor(t * 24 + l.seed), 3) > 0.45 ? 1 : 0.05;
        if (l.burst <= 0) target = l.on ? 1 : 0;
      } else if (l.flicker > 0 && l.on) {
        const n = hash2(Math.floor(t * 18 + l.seed), 9);
        if (n > 1 - l.flicker * 0.35) target = 0.15 + n * 0.3;
      }
      if (target !== l.level) { l.level = target; changed = true; }
    }
    if (changed) this.version++;

    // Nearest lit lamps -> uniforms.
    const cam = camera.position;
    const n = this.lamps.length;
    if (this.dist.length < n) this.dist = new Float32Array(n + 64);   // grows only when lamps are added (load time)
    const order = this.order;
    order.length = 0;
    for (let i = 0; i < n; i++) {
      const l = this.lamps[i];
      if (l.level < 0.01) continue;
      const dx = l.position.x - cam.x, dy = l.position.y - cam.y, dz = l.position.z - cam.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      // Pick lamps by how much they could matter here: brightness over distance^2,
      // ignoring lamps too far for their light (or glow) to reach the view.
      if (d2 > (l.range * 4 + 30) * (l.range * 4 + 30)) continue;
      this.dist[i] = (d2 + 4) / (l.intensity * l.level * Math.min(l.range, 20));
      order.push(i);
    }
    order.sort((a, b) => this.dist[a] - this.dist[b]);
    const count = Math.min(order.length, this.maxActive, MAX_LAMPS);
    const u = this.uniforms;
    for (let k = 0; k < count; k++) {
      const l = this.lamps[order[k]];
      const s = l.intensity * l.level;
      u.uLampPos.value[k].set(l.position.x, l.position.y, l.position.z, l.range);
      u.uLampCol.value[k].set(l.color.r * s, l.color.g * s, l.color.b * s, l.cosOuter);
      u.uLampDir.value[k].set(l.direction.x, l.direction.y, l.direction.z, l.cosInner);
    }
    u.uLampCount.value = count;
    u.uTime.value = t;
    if (changed || this.glowVersion !== this.version) this.updateGlows();
  }

  // Group lit lamps into up to 8 clusters (k-means on XZ, weighted by power)
  // once at build; their power is re-summed whenever lamp levels change.
  buildGlows() {
    const lamps = this.lamps.filter((l) => l.kind !== 'flash');
    if (!lamps.length) return;
    const k = Math.min(GLOWS, Math.max(1, Math.round(lamps.length / 25)));
    const cs = [];
    for (let i = 0; i < k; i++) cs.push(lamps[Math.floor((i + 0.5) * lamps.length / k)].position.clone());
    const assign = new Int32Array(lamps.length);
    for (let it = 0; it < 12; it++) {
      lamps.forEach((l, i) => {
        let best = 0, bd = Infinity;
        cs.forEach((c, j) => { const d = (c.x - l.position.x) ** 2 + (c.z - l.position.z) ** 2; if (d < bd) { bd = d; best = j; } });
        assign[i] = best;
      });
      cs.forEach((c, j) => {
        let x = 0, y = 0, z = 0, w = 0;
        lamps.forEach((l, i) => { if (assign[i] === j) { const p = l.intensity; x += l.position.x * p; y += l.position.y * p; z += l.position.z * p; w += p; } });
        if (w > 0) c.set(x / w, y / w, z / w);
      });
    }
    this.glows = cs.map((c, j) => {
      const members = lamps.filter((_, i) => assign[i] === j);
      let r = 0;
      for (const l of members) r = Math.max(r, Math.hypot(l.position.x - c.x, l.position.z - c.z));
      return { center: c.clone().setY(c.y + 6), radius: Math.max(25, r * 0.8), members };
    }).filter((g) => g.members.length);
    this.glowVersion = -1;
    this.updateGlows();
  }

  updateGlows() {
    this.glowVersion = this.version;
    if (!this.glows) return;
    const u = this.uniforms;
    this.glows.forEach((g, i) => {
      let r = 0, gr = 0, b = 0;
      for (const l of g.members) {
        const p = l.intensity * l.level * Math.min(l.range, 20) * 0.004;
        r += l.color.r * p; gr += l.color.g * p; b += l.color.b * p;
      }
      u.uGlowPos.value[i].set(g.center.x, g.center.y, g.center.z, g.radius);
      u.uGlowCol.value[i].set(r, gr, b);
    });
    u.uGlowCount.value = this.glows.length;
  }

  // Approximate brightness at a point from all lamps (used by AI and the director).
  lightAt(p) {
    let sum = 0;
    for (const l of this.lamps) {
      if (l.level < 0.01) continue;
      const dx = l.position.x - p.x, dy = l.position.y - p.y, dz = l.position.z - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > l.range * l.range) continue;
      const d = Math.sqrt(d2);
      let spot = 1;
      if (l.cosOuter > -1.5) {
        const cd = -(dx * l.direction.x + dy * l.direction.y + dz * l.direction.z) / d;
        spot = THREE.MathUtils.smoothstep(cd, l.cosOuter - 0.15, l.cosInner);
      }
      const x = d / l.range;
      const win = Math.max(0, 1 - x * x * x * x);
      sum += (l.intensity * l.level * spot * win * win) / (d2 + 0.6);
    }
    return sum;
  }

  // Darken lit windows inside a rect (used for blackouts). amount 0..1.
  setBlackout(slot, minX, minZ, maxX, maxZ, amount) {
    this.uniforms.uBlackoutRect.value[slot].set(minX, minZ, maxX, maxZ);
    this.uniforms.uBlackoutAmt.value.setComponent(slot, amount);
  }

  // pos/dir of the lens; intensity 0 = off; warmth 0..1 (1 = fresh cells, 0 = dying amber);
  // bounce: { point, power } where the beam lands, or null.
  setFlashlight(pos, dir, intensity, { warmth = 1, bounce = null, cutoff = 120 } = {}) {
    const u = this.uniforms;
    u.uFlashPos.value.set(pos.x, pos.y, pos.z, intensity);
    u.uFlashDir.value.set(dir.x, dir.y, dir.z, cutoff);
    u.uFlashCol.value.copy(_fc.copy(FLASH_DIM).lerp(FLASH_WARM, warmth));
    if (bounce && intensity > 0) u.uFlashBounce.value.set(bounce.point.x, bounce.point.y, bounce.point.z, bounce.power * intensity);
    else u.uFlashBounce.value.w = 0;
  }
}
