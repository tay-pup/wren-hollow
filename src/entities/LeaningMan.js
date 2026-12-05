import * as THREE from 'three';
import { Entity } from './Entity.js';
import { HumanoidRig } from '../characters/HumanoidRig.js';
import { Animator } from '../characters/Animator.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LIGHT_LIMIT = 0.07;   // won't step into light brighter than this
const VIEW_COS = Math.cos(0.72);
const _to = new THREE.Vector3(), _next = new THREE.Vector3(), _c = new THREE.Vector3();

// The Leaning Man. Moves only in darkness, freezes when watched in light,
// retreats from the flashlight, peeks out from behind houses.
// Modes: dormant, watch, peek, approach, chase, flee.
export class LeaningMan extends Entity {
  constructor(game) {
    super(game, { id: 'leaning_man' });
    this.rig = new HumanoidRig(game.world.mat, 'leaning');
    this.anim = new Animator(this.rig, { creature: true });
    this.object = this.rig.object;
    this.object.visible = false;
    this.mode = 'dormant';
    this.yaw = 0;
    this.hunting = false;
    this.cooldown = 8;
    this.modeTime = 0;
    this.seenTime = 0;
    this.unseenTime = 0;
    this.litTime = 0;
    this.waitTime = 0;
    this.stepTimer = 0;
    this.chest = new THREE.Vector3();
    this.observed = false;
    this.lit = false;
    this.distance = Infinity;
    this.owner = null;    // which system placed it ('wild' = the woods)
    this.lethal = false;  // the woods: light and stares don't stop it, and a catch is a death
  }

  // ---- scripting API --------------------------------------------------------
  // hold: a scripted appearance that stays put while watched (rule 2) instead of
  // slipping away when lit; the script hides it.
  appearAt(pos, mode = 'watch', { lean = 0, leanSide = 1, hold = false } = {}) {
    this.hold = hold;
    this.position.copy(pos);
    this.position.y = this.game.world.heightAt(pos.x, pos.z);
    this.object.visible = true;
    this.setMode(mode);
    this.anim.lean = lean;
    this.anim.leanSide = leanSide;
    this.faceTarget(this.game.player.position, true);
    // Place the model now: a quest timer can call this after the entity update.
    this.object.position.copy(this.position);
    this.object.rotation.y = this.yaw;
    this.game.bus.emit('stalker:appear', { mode, position: this.position });
  }

  hide(cooldown = 25) {
    if (this.object.visible) this.game.bus.emit('stalker:vanish', { mode: this.mode });
    this.object.visible = false;
    this.anim.lean = 0;
    this.anim.reach = 0;
    this.hold = false;
    this.setMode('dormant');
    this.cooldown = cooldown;
    this.owner = null;
    this.lethal = false;
  }

  hunt(on) {
    this.hunting = on;
    if (!on) this.hide();
  }

  setMode(mode) {
    this.mode = mode;
    this.modeTime = 0;
    this.seenTime = 0;
    this.unseenTime = 0;
    this.litTime = 0;
    this.waitTime = 0;
  }

  faceTarget(p, instant = false) {
    const target = Math.atan2(p.x - this.position.x, p.z - this.position.z);
    this.yaw = instant ? target : this.yaw + wrap(target - this.yaw) * 0.12;
  }

  // Lean out from behind a dark house corner ahead of the player.
  peekFromCorner(minD = 18, maxD = 48) {
    const P = this.game.player.position, f = this.game.player.lookDir;
    const fl = Math.hypot(f.x, f.z) || 1;
    let best = null, bestScore = -Infinity;
    for (const h of this.game.world.houses) {
      const center = new THREE.Vector3().setFromMatrixPosition(h.matrix);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        _c.set(sx * h.width / 2, 0, sz * h.depth / 2).applyMatrix4(h.matrix);
        const dx = _c.x - P.x, dz = _c.z - P.z, d = Math.hypot(dx, dz);
        if (d < minD || d > maxD) continue;
        const ahead = (dx * f.x + dz * f.z) / (d * fl);
        if (ahead < 0.4) continue;
        if (this.game.lights.lightAt(_c.clone().setY(_c.y + 1.6)) > 0.04) continue;
        const score = ahead - Math.abs(d - (minD + maxD) / 2) / maxD + Math.random() * 0.25;
        if (score > bestScore) { bestScore = score; best = { corner: _c.clone(), center }; }
      }
    }
    if (!best) return false;
    const C = best.corner;
    const nX = new THREE.Vector3(Math.sign(C.x - best.center.x), 0, 0);
    const nZ = new THREE.Vector3(0, 0, Math.sign(C.z - best.center.z));
    const toP = new THREE.Vector3(P.x - C.x, 0, P.z - C.z).normalize();
    const visible = toP.dot(nX) > toP.dot(nZ) ? nX : nZ;
    const hidden = visible === nX ? nZ : nX;
    const pos = C.clone().addScaledVector(hidden, 0.45).addScaledVector(visible, -0.75);
    const yaw = Math.atan2(P.x - pos.x, P.z - pos.z);
    const left = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    this.appearAt(pos, 'peek', { lean: 1, leanSide: -Math.sign(left.dot(visible)) || 1 });
    return true;
  }

  // Appear in darkness behind the player and start creeping in.
  approachFromBehind(dist = 32) {
    const P = this.game.player.position, f = this.game.player.lookDir;
    for (let i = 0; i < 12; i++) {
      const a = Math.atan2(-f.x, -f.z) + (Math.random() - 0.5) * 1.6;
      const pos = new THREE.Vector3(P.x + Math.sin(a) * dist, 0, P.z + Math.cos(a) * dist);
      pos.y = this.game.world.heightAt(pos.x, pos.z);
      if (this.game.lights.lightAt(pos.clone().setY(pos.y + 1.5)) > LIGHT_LIMIT * 0.5) continue;
      const before = pos.clone();
      this.game.world.colliders.resolve(pos, 0.4, 3);
      if (before.distanceToSquared(pos) > 0.01) continue;
      this.appearAt(pos, 'approach');
      return true;
    }
    return false;
  }

  // ---- perception -------------------------------------------------------------
  sense() {
    const p = this.game.player;
    this.chest.set(this.position.x, this.position.y + 2.2, this.position.z);
    _to.subVectors(this.chest, p.eyePos);
    const d = _to.length();
    this.distance = Math.hypot(this.position.x - p.position.x, this.position.z - p.position.z);
    const inView = d < 60 && _to.dot(p.lookDir) / d > VIEW_COS;
    this.observed = this.object.visible && inView && !this.game.world.colliders.blocked(p.eyePos.x, p.eyePos.z, this.chest.x, this.chest.z, 1.6);
    const flash = this.game.tools.get('flashlight');
    this.beamed = !!flash && flash.illuminates(this.chest);
    this.lit = this.beamed || this.game.lights.lightAt(this.chest) > 0.12;
  }

  // ---- behaviour ----------------------------------------------------------------
  update(dt) {
    const g = this.game;
    this.modeTime += dt;
    if (this.mode === 'dormant') {
      if (this.hunting && g.state === 'playing') {
        this.cooldown -= dt;
        const dark = g.lights.lightAt(g.player.position.clone().setY(g.player.position.y + 1)) < 0.05;
        if (this.cooldown <= 0 && dark) {
          const ok = Math.random() < 0.55 ? this.peekFromCorner() : this.approachFromBehind();
          if (!ok) this.cooldown = 4;
        }
      }
      return;
    }

    this.sense();
    if (this.observed) { this.seenTime += dt; this.unseenTime = 0; } else this.unseenTime += dt;
    if (this.beamed) this.litTime += dt;
    let speed = 0;

    if (this.mode === 'watch' || this.mode === 'peek') {
      this.faceTarget(g.player.position);
      // A held (scripted) appearance stays put, but still falls through to the
      // pose and transform sync below; returning here drew it at the origin.
      if (!this.hold) {
        if (this.beamed && this.mode === 'peek') this.anim.lean = 0;
        const spooked = this.seenTime > (this.mode === 'peek' ? 1.2 : 2.2) || this.distance < 11 || this.litTime > 0.4;
        if (spooked && this.unseenTime > 0.25) this.hide(this.hunting ? 30 : 0);
        // Left behind: a peek only matters while you're near enough to notice it.
        else if (this.distance > 55 && this.unseenTime > 1) this.hide(this.hunting ? 20 : 0);
        else if (this.modeTime > 40 && !this.observed) this.hide(20);
      }
    } else if (this.mode === 'approach' || this.mode === 'chase') {
      const frozen = !this.lethal && this.observed && (this.lit || this.distance < 7);
      if (this.litTime > 1.6 && !this.lethal) this.setMode('flee');
      else if (this.lethal) speed = this.observed ? 3.4 : 6.4;
      else if (!frozen) speed = this.mode === 'chase' ? 6.2 : this.observed ? 2.2 : 4.8;
      if (frozen) g.bus.emit('stalker:frozen');
      this.anim.reach = this.distance < 6 ? 1 : 0;
      if (this.distance < 1.4 && !frozen) {
        g.bus.emit('player:caught', { by: this.lethal || this.owner === 'wild' ? 'woods' : this.id });
        this.hide(35);
        return;
      }
      if (this.mode === 'approach' && this.modeTime > 60 && !this.lethal) this.hide(25);
    } else if (this.mode === 'flee') {
      speed = -7;
      if (this.modeTime > 1.6) this.hide(45);
    }

    if (speed !== 0) {
      const P = g.player.position;
      _to.set(P.x - this.position.x, 0, P.z - this.position.z).normalize();
      if (speed < 0) _to.negate();
      _next.copy(this.position).addScaledVector(_to, Math.abs(speed) * dt);
      _next.y = g.world.heightAt(_next.x, _next.z);
      const blockedByLight = speed > 0 && !this.lethal && g.lights.lightAt(_c.set(_next.x, _next.y + 1.2, _next.z)) > LIGHT_LIMIT;
      if (blockedByLight) {
        speed = 0;
        this.waitTime += dt;
        if (this.waitTime > 12) this.hide(20);
      } else {
        this.position.copy(_next);
        g.world.colliders.resolve(this.position, 0.4, 3.2);
        this.stepTimer -= dt * Math.abs(speed);
        if (this.stepTimer <= 0) { this.stepTimer = 1.9; g.bus.emit('stalker:step', { position: this.position }); }
      }
      this.faceTarget(speed > 0 ? P : _c.copy(this.position).add(_to));
    }

    this.anim.speed = Math.abs(speed);
    this.anim.lookYaw = 0;
    this.anim.update(dt);
    this.object.position.copy(this.position);
    this.object.rotation.y = this.yaw;
  }
}
