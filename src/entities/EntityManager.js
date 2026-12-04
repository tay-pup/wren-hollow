import * as THREE from 'three';

const _to = new THREE.Vector3();

// Holds every live entity (not the player). Content spawns entities through
// registry kind 'spawn': { create(game) -> Entity | Entity[] }.
export class EntityManager {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.byId = new Map();
  }

  add(e) {
    if (this.byId.has(e.id)) this.remove(this.byId.get(e.id));
    this.list.push(e);
    this.byId.set(e.id, e);
    if (e.object) this.game.scene.add(e.object);
    e.onAdd();
    return e;
  }

  remove(e) {
    const i = this.list.indexOf(e);
    if (i >= 0) this.list.splice(i, 1);
    this.byId.delete(e.id);
    if (e.object?.parent) e.object.parent.remove(e.object);
    e.onRemove();
  }

  get(id) { return this.byId.get(id); }

  clear() {
    for (const e of this.list.slice()) this.remove(e);
  }

  populate() {
    this.clear();
    for (const def of this.game.registry.all('spawn')) {
      try {
        const made = def.create(this.game);
        for (const e of [].concat(made || [])) this.add(e);
      } catch (err) {
        console.error(`[entities] spawn ${def.id} failed`, err);
      }
    }
  }

  update(dt) {
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (e.alive) e.update(dt);
    }
    for (const e of this.list.slice()) if (!e.alive) this.remove(e);
  }

  // Best interactable in front of the eye: within range and near the view center.
  findInteractable(eye, dir) {
    let best = null, bestScore = 0.9;
    for (const e of this.list) {
      const it = e.interact;
      if (!it || it.enabled === false) continue;
      _to.copy(e.position);
      _to.y += e.interactHeight;
      _to.sub(eye);
      const d = _to.length();
      if (d > (it.range ?? 2.4)) continue;
      const score = _to.dot(dir) / Math.max(d, 1e-3) + (d < 1 ? 0.05 : 0);
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return best;
  }
}
