import * as THREE from 'three';
import { Entity } from './Entity.js';
import { GeometryBuilder } from '../render/GeometryBuilder.js';

// Generic usable thing: optional hand-modeled mesh, a prompt and a callback.
// Content files create these for quest objects (bags, doors, breakers...).
export class Interactable extends Entity {
  constructor(game, { id, position, prompt = 'Use', range = 2.4, height = 0.6, build = null, onInteract, enabled = true }) {
    super(game, { id, position });
    this.interactHeight = height;
    this.interact = { prompt, range, enabled, onInteract: onInteract || (() => {}) };
    if (build) {
      const b = new GeometryBuilder();
      build(b);
      this.object = new THREE.Mesh(b.build(), game.world.mat);
      this.object.position.copy(this.position);
    }
  }

  setEnabled(on) { this.interact.enabled = on; }
  setPrompt(text) { this.interact.prompt = text; }
}
