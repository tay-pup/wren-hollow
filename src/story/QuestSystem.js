import * as THREE from 'three';

// Data-driven quests. A quest (registry kind 'quest') is a list of steps:
// {
//   id, objective,                 // text shown top-right (null = hidden)
//   start(game, q),                // set up the step (spawn, enable, script)
//   on: 'event', when(data, game), // finish when this bus event matches...
//   check(game),                   // ...or when this returns true (polled)
//   finish(game, q),               // run once when the step completes
//   replay(game),                  // re-apply lasting effects when loading a save
//   checkpoint: { position, yaw } | (game) => ({ position, yaw })
// }
// Steps advance in order. `main: true` quests drive the objective line.
export class QuestSystem {
  constructor(game) {
    this.game = game;
    this.active = new Map();  // id -> { def, step, off }
    this.completed = new Set();
    this.timers = [];
    this.checkpoint = null;
    game.bus.on('player:caught', (d) => this.onCaught(d));
  }

  reset(autoStart = true) {
    for (const q of this.active.values()) q.off?.();
    this.active.clear();
    this.completed.clear();
    this.timers = [];
    this.checkpoint = null;
    if (autoStart) for (const def of this.game.registry.all('quest')) if (def.autoStart) this.start(def.id);
  }

  start(id, stepIndex = 0) {
    const def = this.game.registry.get('quest', id);
    if (!def || this.active.has(id) || this.completed.has(id)) return;
    const q = { def, step: -1, off: null, vars: {} };
    this.active.set(id, q);
    this.game.bus.emit('quest:start', { id, title: def.title });
    this.enter(q, stepIndex);
  }

  enter(q, index) {
    q.off?.();
    q.off = null;
    q.step = index;
    const step = q.def.steps[index];
    if (!step) return this.complete(q);
    if (step.checkpoint) this.checkpoint = step.checkpoint;
    if (step.on) {
      q.off = this.game.bus.on(step.on, (data) => {
        if (!step.when || step.when(data, this.game, q)) this.advance(q);
      });
    }
    step.start?.(this.game, q);
    this.game.bus.emit('objective', { quest: q.def.id, text: this.objectiveOf(q) });
  }

  advance(q) {
    if (!this.active.has(q.def.id)) return;
    const step = q.def.steps[q.step];
    q.off?.();
    q.off = null;
    step?.finish?.(this.game, q);
    this.game.bus.emit('quest:step', { id: q.def.id, step: step?.id });
    this.enter(q, q.step + 1);
  }

  // Force the current step of a quest to complete (used by scripts).
  complete(q) {
    if (typeof q === 'string') q = this.active.get(q);
    if (!q) return;
    q.off?.();
    this.active.delete(q.def.id);
    this.completed.add(q.def.id);
    q.def.onComplete?.(this.game);
    this.game.bus.emit('quest:complete', { id: q.def.id, title: q.def.title });
    this.game.bus.emit('objective', { quest: q.def.id, text: this.currentObjective() });
  }

  objectiveOf(q) {
    const s = q.def.steps[q.step];
    if (!s) return null;
    return typeof s.objective === 'function' ? s.objective(this.game, q) : s.objective;
  }

  currentObjective() {
    for (const q of this.active.values()) if (q.def.main) return this.objectiveOf(q);
    for (const q of this.active.values()) { const o = this.objectiveOf(q); if (o) return o; }
    return null;
  }

  stepId(questId) {
    const q = this.active.get(questId);
    return q ? q.def.steps[q.step]?.id : this.completed.has(questId) ? 'done' : null;
  }

  // Simple script timers, cleared on reset.
  after(seconds, fn) { this.timers.push({ t: seconds, fn }); }

  update(dt) {
    if (this.timers.length) {
      for (const t of this.timers) t.t -= dt;
      const due = this.timers.filter((t) => t.t <= 0);
      this.timers = this.timers.filter((t) => t.t > 0);
      for (const t of due) t.fn(this.game);
    }
    for (const q of [...this.active.values()]) {
      const s = q.def.steps[q.step];
      if (s?.check && s.check(this.game, q)) this.advance(q);
    }
  }

  onCaught(data) {
    const g = this.game;
    g.stats.caught++;
    g.player.frozen = true;
    // Taken by the woods: a hard cut to black and a long silence. No text.
    const woods = data?.by === 'woods';
    g.hud.fade(1, woods ? 0.05 : 0.35);
    this.after(woods ? 4.5 : 1.6, () => {
      const cp = typeof this.checkpoint === 'function' ? this.checkpoint(g) : this.checkpoint;
      if (cp) g.player.spawn(cp.position, cp.yaw ?? g.player.yaw);
      else g.player.spawn(g.world.spawnPoint, g.world.spawnYaw);
      g.player.frozen = false;
      g.hud.fade(0, 1.5);
      g.bus.emit('player:respawn');
    });
  }

  serialize() {
    return {
      active: [...this.active.values()].map((q) => ({ id: q.def.id, step: q.step, vars: q.vars })),
      completed: [...this.completed],
    };
  }

  restore(data) {
    if (!data) return this.reset();
    this.reset(false);
    this.completed = new Set(data.completed || []);
    for (const a of data.active || []) {
      const def = this.game.registry.get('quest', a.id);
      if (!def) continue;
      for (let i = 0; i < a.step; i++) def.steps[i]?.replay?.(this.game);
      const q = { def, step: -1, off: null, vars: a.vars || {} };
      this.active.set(a.id, q);
      this.enter(q, a.step);
    }
  }
}

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
