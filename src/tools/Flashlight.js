import * as THREE from 'three';
import { Tool } from './Tool.js';
import { GeometryBuilder, SURF } from '../render/GeometryBuilder.js';
import { createWorldMaterial } from '../render/WorldMaterial.js';
import { hash2, damp } from '../core/rng.js';

const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _l = new THREE.Vector3(), _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const FWD = new THREE.Vector3(0, 0, -1);
const BEAM_COS = Math.cos(0.36);
// Smooth 1D value noise in [0,1] (for the hand tremor).
const smooth1 = (x) => {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return hash2(i, 13) * (1 - u) + hash2(i + 1, 13) * u;
};

// Two-D-cell flashlight. F toggles it from any tool. The beam lags the view
// slightly, flickers on low battery or when something is close.
export class Flashlight extends Tool {
  constructor(game) {
    super(game, { id: 'flashlight', name: 'Flashlight', rest: [0.23, -0.24, -0.42] });
    this.on = false;
    this.battery = 1;
    this.level = 0;
    this.dir = new THREE.Vector3(0, 0, -1);
    this.pos = new THREE.Vector3();
    this.onTime = 0;
    this.warmth = 1;
    this.suppressed = false;   // the woods can kill the light (Wilderness)
    this.stutter = 0;
    this.converge = 10;
    this.aimYaw = 0; this.aimPitch = 0; this.velYaw = 0; this.velPitch = 0; this.aimInit = false;
    this.dip = 0;
    this.hitDist = Infinity;
    game.bus.on('player:land', ({ speed }) => { if (this.active) { this.dip -= Math.min(0.12, speed * 0.008); this.velPitch -= speed * 0.06; } });
    game.bus.on('player:respawn', () => { this.aimInit = false; });

    const mat = game.world.mat;
    const b = new GeometryBuilder();
    b.rotateX(-Math.PI / 2); // build along +y, point along -z
    b.paint('#1a1b1e', SURF.metal, 0);
    b.cylinder(0, -0.16, 0, 0.021, 0.021, 0.17, 10, { bottom: true });
    b.paint('#2a2b2f', SURF.metal, 0);
    b.cylinder(0, 0.01, 0, 0.021, 0.034, 0.045, 10, { top: false });
    b.cylinder(0, 0.055, 0, 0.034, 0.034, 0.012, 10, { top: false });
    b.paint('#3b2b22', SURF.plain, 0);
    b.block(0.0, -0.13, 0.0, 0.065, 0.09, 0.06); // fist
    b.block(-0.025, -0.06, 0.02, 0.03, 0.05, 0.04); // thumb
    this.body = new THREE.Mesh(b.build(), mat);
    this.model.add(this.body);

    const lb = new GeometryBuilder();
    lb.rotateX(-Math.PI / 2);
    lb.paint('#fff1d6', SURF.plain, 1);
    lb.cylinder(0, 0.06, 0, 0.03, 0.03, 0.003, 10);
    this.lensMat = createWorldMaterial(game.lights, { emissiveBoost: 0 });
    this.lens = new THREE.Mesh(lb.build(), this.lensMat);
    this.model.add(this.lens);
    this.tip = new THREE.Object3D();
    this.tip.position.set(0, 0, -0.08);
    this.model.add(this.tip);
  }

  toggle(force) {
    const next = force ?? !this.on;
    if (next === this.on) return;
    this.on = next;
    this.game.bus.emit('flashlight', { on: this.on });
  }

  onPrimary() { this.toggle(); }

  // Battery, flicker and the on/off switch. Runs whether or not it's in hand.
  passive(dt) {
    const g = this.game;
    if (g.input.pressed('flashlight') && !g.player.frozen) {
      if (!this.active) g.tools.equip('flashlight');
      this.toggle();
    }
    const lit = this.on && this.active && this.battery > 0 && !this.suppressed;
    if (lit) {
      this.battery = Math.max(0, this.battery - dt / 1200);
      this.onTime += dt;
    }
    let flick = 1;
    const fear = g.director?.fear ?? 0;
    const t = g.time;
    if (this.battery < 0.15 && hash2(Math.floor(t * 14), 5) > 0.75) flick = 0.25;
    // Brief stutters when something is close: scary, but never long enough to fail you.
    if (fear > 0.55 && hash2(Math.floor(t * 20), 11) > 1 - (fear - 0.55) * 0.4) flick = 0.3 + hash2(Math.floor(t * 31), 2) * 0.4;
    if (this.stutter > 0) { this.stutter -= dt; flick *= hash2(Math.floor(t * 26), 7) > 0.5 ? 0.08 : 0.7; }
    // Incandescent: as the cells drain, the filament dims and warms toward amber.
    const charge = Math.min(1, this.battery * 4);
    this.warmth = 0.35 + 0.65 * charge;
    this.level = lit ? (0.3 + 0.7 * charge) * flick : 0;
    if (!this.active) g.lights.setFlashlight(this.pos, this.dir, 0);
    this.lensMat.uniforms.uEmissiveBoost.value = this.level * 4;
  }

  // Handheld physics (ENGINE.md §6.4). The light hangs from the hand: it aims at
  // what you're looking at through a slightly underdamped spring (lags quick
  // turns, overshoots a touch), bobs with your steps, sways with breathing,
  // trembles with fear and dips when you land.
  update(dt) {
    super.update(dt);
    const g = this.game, p = g.player, cam = g.camera;
    if (dt <= 0) return;
    const t = g.time;

    // Where you're looking: converge the beam on it (2.5-25 m), smoothed.
    const look = g.world.raycast(p.eyePos, p.lookDir, 30);
    this.converge = damp(this.converge, THREE.MathUtils.clamp(Number.isFinite(look) ? look : 25, 2.5, 25), 6, dt);
    _p.copy(p.eyePos).addScaledVector(p.lookDir, this.converge);

    // Lens position this frame, from the hand model.
    this.model.updateMatrixWorld(true);
    this.tip.getWorldPosition(this.pos);

    // Target direction as yaw/pitch, then a spring per axis.
    _v.subVectors(_p, this.pos).normalize();
    const ty = Math.atan2(-_v.x, -_v.z), tp = Math.asin(THREE.MathUtils.clamp(_v.y, -1, 1));
    if (!this.aimInit) { this.aimYaw = ty; this.aimPitch = tp; this.aimInit = true; }
    const K = 150, C = 2 * Math.sqrt(K) * 0.62;
    const ey = Math.atan2(Math.sin(ty - this.aimYaw), Math.cos(ty - this.aimYaw)), ep = tp - this.aimPitch;
    const h = Math.min(dt, 1 / 30);
    this.velYaw += (K * ey - C * this.velYaw) * h;
    this.velPitch += (K * ep - C * this.velPitch) * h;
    this.aimYaw += this.velYaw * h;
    this.aimPitch += this.velPitch * h;
    // The wrist can only lag so far behind a fast flick.
    const lagY = Math.atan2(Math.sin(this.aimYaw - ty), Math.cos(this.aimYaw - ty)), lagP = this.aimPitch - tp;
    if (Math.abs(lagY) > 0.3) this.aimYaw = ty + Math.sign(lagY) * 0.3;
    if (Math.abs(lagP) > 0.22) this.aimPitch = tp + Math.sign(lagP) * 0.22;

    // Motion on top: steps, breath, fear, landing.
    const b = g.settings.get('headBob') ? p.bobAmount : 0;
    const fear = g.director?.fear ?? 0;
    const tremor = (fear * fear * 0.011 + (p.stamina < 0.3 ? 0.002 : 0));
    const yaw = this.aimYaw
      + Math.sin(p.bob * 0.5) * 0.016 * b
      + Math.sin(t * 0.83) * 0.0035 + Math.sin(t * 0.37 + 1.3) * 0.003
      + (smooth1(t * 9.0) - 0.5) * tremor;
    const pitch = this.aimPitch
      - Math.abs(Math.sin(p.bob)) * 0.014 * b + 0.007 * b
      + Math.sin(t * 1.55) * 0.004 * (1.4 - Math.min(1, p.stamina))
      + (smooth1(t * 8.3 + 40) - 0.5) * tremor
      + this.dip;
    this.dip = damp(this.dip, 0, 5, dt);
    this.dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

    // Point the hand model along the beam (camera space).
    _q.copy(cam.quaternion).invert();
    _l.copy(this.dir).applyQuaternion(_q);
    this.model.quaternion.setFromUnitVectors(FWD, _l);

    // Where the beam lands: bounce light comes from there.
    const hit = this.level > 0 ? g.world.raycast(this.pos, this.dir, 30) : Infinity;
    this.hitDist = hit;
    let bounce = null;
    if (Number.isFinite(hit)) {
      _b.copy(this.pos).addScaledVector(this.dir, hit * 0.9);
      // All of the beam's flux lands on the surface; less of it reaches far hits.
      bounce = { point: _b, power: 0.55 * (1 - THREE.MathUtils.smoothstep(hit, 4, 26)) };
    }
    g.lights.setFlashlight(this.pos, this.dir, this.level, { warmth: this.warmth, bounce });
  }

  // A short bout of stutter (story beats, the woods).
  stutterFor(seconds) { this.stutter = Math.max(this.stutter, seconds); }

  // Is `point` inside the lit beam (and not behind a house)?
  illuminates(point) {
    // Gameplay uses the switch, not the flickering brightness.
    if (!this.on || !this.active || this.battery <= 0.02 || this.suppressed) return false;
    _v.subVectors(point, this.pos);
    const d = _v.length();
    if (d > 30 || d < 0.01) return false;
    if (_v.dot(this.dir) / d < BEAM_COS) return false;
    return !this.game.world.colliders.blocked(this.pos.x, this.pos.z, point.x, point.z, point.y);
  }

  serialize() { return { battery: this.battery, on: this.on }; }
  restore(d) { if (d) { this.battery = d.battery ?? 1; this.on = !!d.on; } }
}
