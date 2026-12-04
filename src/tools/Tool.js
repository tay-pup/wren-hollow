import * as THREE from 'three';
import { damp } from '../core/rng.js';

// Base class for held tools. Subclasses build `this.model` (a Group in
// camera space) and override onPrimary/onSecondary/tick.
export class Tool {
  constructor(game, { id, name, rest = [0.26, -0.27, -0.46] }) {
    this.game = game;
    this.id = id;
    this.name = name;
    this.rest = new THREE.Vector3(...rest);
    this.model = new THREE.Group();
    this.model.position.copy(this.rest);
    this.active = false;
    this.raise = 0;       // 0 lowered .. 1 raised (equip animation)
    this.swayX = 0;
    this.swayY = 0;
  }

  equip() {
    this.active = true;
    this.game.camera.add(this.model);
    this.game.bus.emit('tool:equip', { id: this.id });
  }

  unequip() {
    this.active = false;
    this.raise = 0;
    if (this.model.parent) this.model.parent.remove(this.model);
    this.game.bus.emit('tool:unequip', { id: this.id });
  }

  // Called every frame while equipped.
  update(dt) {
    const p = this.game.player, input = this.game.input;
    this.raise = damp(this.raise, 1, 7, dt);
    this.swayX = damp(this.swayX, -input.mouseDX * 0.0006, 10, dt);
    this.swayY = damp(this.swayY, input.mouseDY * 0.0006, 10, dt);
    const b = this.game.settings.get('headBob') ? p.bobAmount : 0;
    this.model.position.set(
      this.rest.x + this.swayX + Math.sin(p.bob * 0.5) * 0.012 * b,
      this.rest.y - (1 - this.raise) * 0.4 + this.swayY - Math.abs(Math.sin(p.bob)) * 0.012 * b,
      this.rest.z,
    );
    this.model.rotation.set(this.swayY * 2, this.swayX * 2, 0);
    this.tick(dt);
  }

  // Called every frame whether equipped or not (batteries, cooldowns).
  passive() {}
  tick() {}
  onPrimary() {}
  onSecondary() {}
  serialize() { return {}; }
  restore() {}
}
