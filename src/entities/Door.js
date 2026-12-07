import * as THREE from 'three';
import { Entity } from './Entity.js';

// A door leaf cut out of a house model (world/Models.js `doors`). E opens or closes
// it; it swings about its hinge over ~0.7 s with the house's own door sounds. While
// it's more than a crack open its collider is off, so the player walks through the
// doorway; closed, the leaf blocks it.
//
// The leaf's meshes keep the house's transform (`base`) times a turn about the hinge,
// written straight into their matrices: no per-frame allocations.

const OPEN = 1.6;          // radians when fully open (about 92 degrees)
const SPEED = 2.4;         // radians per second
const _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), _r = new THREE.Matrix4();

export class Door extends Entity {
  constructor(game, door, { id, open = false, prompt = 'Open the door' } = {}) {
    super(game, { id, position: door.center.clone().setY(door.floorY) });
    this.door = door;
    this.interactHeight = door.center.y - door.floorY;
    this.angle = 0;
    this.target = 0;
    this.interact = {
      prompt, range: 2.2, enabled: true,
      onInteract: (g) => this.toggle(g),
    };
    // a fresh game (populate) starts every door where the story wants it
    this.setOpen(open, true);
  }

  toggle(g) { this.setOpen(this.target === 0); }

  setOpen(open, instant = false) {
    this.target = open ? OPEN * this.door.swing : 0;
    this.interact.prompt = open ? 'Close the door' : 'Open the door';
    const g = this.game;
    if (!instant) g.audio.play(open ? 'door.int_wood.open' : 'door.int_wood.close', { position: this.door.center });
    if (instant) { this.angle = this.target; this.apply(); }
    // closed again: block the doorway; open: let the player through
    this.door.collider.minY = open ? 1e9 : this.door.closedMinY;
  }

  get isOpen() { return this.target !== 0; }

  apply() {
    const [hx, hz] = this.door.hinge;
    _a.makeTranslation(hx, 0, hz);
    _r.makeRotationY(this.angle);
    _b.makeTranslation(-hx, 0, -hz);
    _a.multiply(_r).multiply(_b).premultiply(this.door.base);
    for (const m of this.door.meshes) { m.matrix.copy(_a); m.matrixWorld.copy(_a); }
  }

  update(dt) {
    if (this.angle === this.target) return;
    const d = this.target - this.angle, step = SPEED * dt;
    this.angle = Math.abs(d) <= step ? this.target : this.angle + Math.sign(d) * step;
    this.apply();
  }
}
