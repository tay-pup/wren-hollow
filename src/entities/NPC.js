import * as THREE from 'three';
import { Entity } from './Entity.js';
import { HumanoidRig } from '../characters/HumanoidRig.js';
import { Animator } from '../characters/Animator.js';
import { damp } from '../core/rng.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// A townsperson: procedural rig, idle/walk animation, head tracking, dialogue.
// `lines` can be an array of dialogue lines or (game, npc) => lines.
export class NPC extends Entity {
  constructor(game, { id, name, position, yaw = 0, preset = 'townsfolk', look = {}, lines = [], range = 2.8, onTalk = null }) {
    super(game, { id, position });
    this.name = name;
    this.yaw = yaw;
    this.homeYaw = yaw;
    this.lines = lines;
    this.onTalk = onTalk;
    this.rig = new HumanoidRig(game.world.mat, preset, look);
    this.anim = new Animator(this.rig);
    this.object = this.rig.object;
    this.interactHeight = 1.5;
    this.interact = { prompt: `Talk to ${name}`, range, onInteract: () => this.talk() };
    this.path = null;
    this.walkSpeed = 1.3;
    this.talking = false;
    this.place();
  }

  talk() {
    if (this.talking) return;
    const lines = typeof this.lines === 'function' ? this.lines(this.game, this) : this.lines;
    if (!lines || !lines.length) return;
    this.talking = true;
    this.game.dialogue.play(lines, {
      speaker: this.name,
      onDone: () => {
        this.talking = false;
        this.game.bus.emit('npc:talked', { id: this.id });
        this.onTalk?.(this.game, this);
      },
    });
  }

  walkTo(points, speed = 1.3) {
    this.path = points.map((p) => p.clone());
    this.walkSpeed = speed;
  }

  place() {
    const y = this.game.world.groundAt(this.position.x, this.position.z, this.position.y + 0.3);
    this.position.y = y;
    this.object.position.copy(this.position);
    this.object.rotation.y = this.yaw;
  }

  update(dt) {
    const g = this.game, p = g.player;
    let speed = 0;
    if (this.path && this.path.length) {
      const t = this.path[0];
      const dx = t.x - this.position.x, dz = t.z - this.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) this.path.shift();
      else {
        speed = this.walkSpeed;
        this.position.x += (dx / d) * speed * dt;
        this.position.z += (dz / d) * speed * dt;
        this.yaw = this.yaw + wrap(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 6);
      }
      if (!this.path.length) this.path = null;
    }

    const dx = p.eyePos.x - this.position.x, dz = p.eyePos.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    const toPlayer = Math.atan2(dx, dz);
    if (this.talking && !this.path) this.yaw = damp(this.yaw, this.yaw + wrap(toPlayer - this.yaw), 3, dt);
    else if (!this.path) this.yaw = damp(this.yaw, this.yaw + wrap(this.homeYaw - this.yaw), 1, dt);

    const watch = dist < 9 && g.state !== 'title';
    this.anim.lookYaw = watch ? wrap(toPlayer - this.yaw) : 0;
    this.anim.lookPitch = watch ? Math.atan2(p.eyePos.y - (this.position.y + this.rig.height * 0.92), dist) : 0;
    this.anim.speed = speed;
    this.anim.update(dt);
    this.place();
  }
}
