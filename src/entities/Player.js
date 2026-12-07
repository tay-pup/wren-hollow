import * as THREE from 'three';
import { clamp, damp } from '../core/rng.js';

const WALK = 3.0, SPRINT = 5.6, CROUCH = 1.5;
const EYE = 1.64, EYE_CROUCH = 1.02, RADIUS = 0.32, GRAVITY = 20, JUMP = 5.0;
const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _wish = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

// First-person controller: mouse look, walk/sprint/crouch/jump, stamina,
// collision, step-up onto porches, head bob, footsteps and interaction focus.
export class Player {
  constructor(game) {
    this.game = game;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.fly = false;        // dev mode flight
    this.flySpeed = 12;
    this.pitch = 0;
    this.onGround = true;
    this.crouching = false;
    this.stamina = 1;
    this.staminaDelay = 0;
    this.eye = EYE;
    this.bob = 0;
    this.bobAmount = 0;
    this.lastStepSign = 1;
    this.frozen = false;      // cutscenes / dialogue lock movement
    this.lookLocked = false;
    this.noise = 0;           // 0..1, how loud the player is (creature hearing)
    this.focus = null;        // interactable under the crosshair
    this.lookDir = new THREE.Vector3(0, 0, -1);
    this.eyePos = new THREE.Vector3();
    this.surface = 'grass';
    this.shake = 0;
  }

  spawn(point, yaw = 0) {
    this.position.copy(point);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = -0.05;
    this.stamina = 1;
    this.frozen = false;
    this.lookLocked = false;
    this.syncCamera(0);
  }

  serialize() {
    return { p: this.position.toArray().map((v) => +v.toFixed(2)), yaw: this.yaw, pitch: this.pitch };
  }

  restore(data) {
    if (!data) return this.spawn(this.game.world.spawnPoint, this.game.world.spawnYaw);
    this.spawn(new THREE.Vector3().fromArray(data.p), data.yaw);
    this.pitch = data.pitch || 0;
  }

  update(dt) {
    const g = this.game, input = g.input, s = g.settings;
    if (dt <= 0) return;

    if (!this.lookLocked) {
      const k = 0.0021 * s.get('sensitivity');
      this.yaw -= input.mouseDX * k;
      this.pitch -= input.mouseDY * k * (s.get('invertY') ? -1 : 1);
      this.pitch = clamp(this.pitch, -1.45, 1.45);
    }

    if (this.fly) { this.flyUpdate(dt); return; }

    const ix = this.frozen ? 0 : input.axis('left', 'right');
    const iz = this.frozen ? 0 : input.axis('back', 'forward');
    this.crouching = !this.frozen && input.down('crouch');
    const moving = ix !== 0 || iz !== 0;
    let sprint = !this.frozen && !this.crouching && moving && iz > 0 && input.down('sprint') && this.stamina > 0.02;
    if (sprint) {
      this.stamina = Math.max(0, this.stamina - dt / 7);
      this.staminaDelay = 1.2;
      g.stats.sprintTime += dt;
    } else {
      this.staminaDelay -= dt;
      if (this.staminaDelay <= 0) this.stamina = Math.min(1, this.stamina + dt / 9);
    }
    const speed = this.crouching ? CROUCH : sprint ? SPRINT : WALK;

    _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(-_fwd.z, 0, _fwd.x);
    _wish.set(0, 0, 0).addScaledVector(_fwd, iz).addScaledVector(_right, ix);
    if (_wish.lengthSq() > 1) _wish.normalize();
    _wish.multiplyScalar(speed);
    const accel = this.onGround ? 11 : 2;
    this.velocity.x = damp(this.velocity.x, _wish.x, accel, dt);
    this.velocity.z = damp(this.velocity.z, _wish.z, accel, dt);

    if (this.onGround && !this.frozen && input.pressed('jump') && !this.crouching) {
      this.velocity.y = JUMP;
      this.onGround = false;
      g.bus.emit('player:jump');
    }
    this.velocity.y -= GRAVITY * dt;

    const ox = this.position.x, oz = this.position.z;
    this.position.addScaledVector(this.velocity, dt);
    g.world.colliders.resolve(this.position, RADIUS, this.crouching ? 1.1 : 1.75);
    g.world.resolveInteriors(this.position, RADIUS, this.crouching ? 1.1 : 1.75);

    const ground = g.world.groundAt(this.position.x, this.position.z, this.position.y);
    if (this.position.y <= ground + 0.02 || (this.onGround && this.position.y - ground < 0.45 && this.velocity.y <= 0)) {
      if (!this.onGround && this.velocity.y < -7) g.bus.emit('player:land', { speed: -this.velocity.y });
      this.position.y = ground;
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
    if (this.position.y < ground - 2) this.position.y = ground;

    const moved = Math.hypot(this.position.x - ox, this.position.z - oz);
    g.stats.distance += moved;
    const hSpeed = moved / dt;

    // Footsteps follow the head bob: one step per half cycle.
    this.bobAmount = damp(this.bobAmount, this.onGround ? clamp(hSpeed / WALK, 0, 1.6) : 0, 8, dt);
    this.bob += hSpeed * dt * (sprint ? 1.25 : 1.6);
    const stepSign = Math.sign(Math.sin(this.bob));
    if (stepSign !== this.lastStepSign && this.onGround && hSpeed > 0.6) {
      this.surface = this.groundSurface(ground);
      g.bus.emit('footstep', { surface: this.surface, sprint, crouch: this.crouching, position: this.position });
    }
    this.lastStepSign = stepSign;

    this.noise = !this.onGround ? 0.5 : hSpeed < 0.3 ? 0 : sprint ? 1 : this.crouching ? 0.12 : 0.4;
    this.eye = damp(this.eye, this.crouching ? EYE_CROUCH : EYE, 10, dt);
    this.syncCamera(dt);

    // Interaction focus.
    this.focus = this.frozen ? null : g.entities.findInteractable(this.eyePos, this.lookDir);
    if (this.focus && input.pressed('interact')) {
      const e = this.focus;
      e.interact.onInteract(g, e);
      g.bus.emit('interact', { id: e.id, entity: e });
    }
  }

  // Dev mode flight (ui/DevMode.js): no gravity, no colliders, along the view.
  // Space rises, crouch sinks, sprint is x4, the mouse wheel sets the speed.
  flyUpdate(dt) {
    if (this.frozen) { this.velocity.set(0, 0, 0); this.syncCamera(dt); return; }
    const input = this.game.input;
    if (input.wheel) this.flySpeed = clamp(this.flySpeed * (input.wheel < 0 ? 1.25 : 0.8), 2, 400);
    const ix = input.axis('left', 'right'), iz = input.axis('back', 'forward');
    const iy = (input.down('jump') ? 1 : 0) - (input.down('crouch') ? 1 : 0);
    const cp = Math.cos(this.pitch);
    _fwd.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _wish.set(0, 0, 0).addScaledVector(_fwd, iz).addScaledVector(_right, ix);
    _wish.y += iy;
    if (_wish.lengthSq() > 1) _wish.normalize();
    _wish.multiplyScalar(this.flySpeed * (input.down('sprint') ? 4 : 1));
    this.velocity.x = damp(this.velocity.x, _wish.x, 6, dt);
    this.velocity.y = damp(this.velocity.y, _wish.y, 6, dt);
    this.velocity.z = damp(this.velocity.z, _wish.z, 6, dt);
    this.position.addScaledVector(this.velocity, dt);
    const ground = this.game.world.heightAt(this.position.x, this.position.z);
    if (this.position.y < ground) this.position.y = ground;      // never under the ground
    this.onGround = false;
    this.bobAmount = 0;
    this.eye = EYE;
    this.noise = 0;
    this.syncCamera(dt);
    this.focus = null;
  }

  groundSurface(ground) {
    const w = this.game.world, p = this.position;
    if (ground - w.terrain.heightAt(p.x, p.z) > 0.2) return 'wood';
    if (w.nearRoad(p.x, p.z, 0)) return 'concrete';
    const h = w.terrain.heightAt(p.x, p.z);
    return w.terrain.surfaceAt(p.x, p.z, h, 0);
  }

  syncCamera(dt) {
    const cam = this.game.camera;
    const bobOn = this.game.settings.get('headBob');
    const b = bobOn ? this.bobAmount : 0;
    this.shake = Math.max(0, this.shake - dt * 1.5);
    const sh = this.shake * this.shake;
    cam.position.set(
      this.position.x + Math.cos(this.yaw) * Math.sin(this.bob * 0.5) * 0.03 * b,
      this.position.y + this.eye + Math.abs(Math.sin(this.bob)) * 0.045 * b - 0.02 * b,
      this.position.z - Math.sin(this.yaw) * Math.sin(this.bob * 0.5) * 0.03 * b,
    );
    _euler.set(
      this.pitch + (Math.random() - 0.5) * sh * 0.03,
      this.yaw + (Math.random() - 0.5) * sh * 0.03,
      Math.sin(this.bob * 0.5) * 0.006 * b,
    );
    cam.quaternion.setFromEuler(_euler);
    cam.updateMatrixWorld();
    this.eyePos.copy(cam.position);
    this.lookDir.set(0, 0, -1).applyQuaternion(cam.quaternion);
  }
}
