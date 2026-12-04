import * as THREE from 'three';

let nextId = 1;

// Base class for anything that lives in the world and updates.
// `interact` = { prompt, range, onInteract(game, entity) } makes it usable with E.
export class Entity {
  constructor(game, { id, position } = {}) {
    this.game = game;
    this.id = id ?? `entity_${nextId++}`;
    this.position = position ? position.clone() : new THREE.Vector3();
    this.object = null;
    this.alive = true;
    this.interact = null;
    this.interactHeight = 1.0;
  }

  onAdd() {}
  onRemove() {}
  update() {}

  destroy() { this.alive = false; }
}
