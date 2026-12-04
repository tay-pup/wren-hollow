import { clamp, damp } from '../core/rng.js';

// Pacing and dread. Turns creature proximity into "fear" (0..1) and drives
// the screen distortion, flashlight flicker, heartbeat and sighting stingers.
export class Director {
  constructor(game) {
    this.game = game;
    this.fear = 0;
    this.hurt = 0;
    this.wasObserved = false;
    game.bus.on('player:caught', () => { this.hurt = 1; game.player.shake = 1; });
    game.bus.on('state', ({ to }) => { if (to === 'title') this.fear = 0; });
  }

  update(dt) {
    const g = this.game;
    const lm = g.entities.get('leaning_man');
    let target = 0;
    if (lm && lm.object.visible) {
      target = clamp(1 - (lm.distance - 3) / 45, 0, 1) * (lm.mode === 'approach' || lm.mode === 'chase' ? 1 : 0.7);
      if (lm.observed) target = Math.min(1, target + 0.3);
      if (lm.observed && !this.wasObserved) g.bus.emit('stalker:sighted', { mode: lm.mode, distance: lm.distance });
      this.wasObserved = lm.observed;
    } else this.wasObserved = false;

    this.fear = damp(this.fear, target, target > this.fear ? 2.5 : 0.4, dt);
    this.hurt = Math.max(0, this.hurt - dt * 0.6);
    const post = g.renderer.post;
    post.uDistort.value = this.fear * this.fear * 0.9;
    post.uHurt.value = Math.max(this.hurt, this.fear > 0.8 ? (this.fear - 0.8) * 1.5 : 0);
    g.audio.setLoop('heart', this.fear > 0.4 ? 'player.heartbeat' : null, { fade: 1.5, volume: clamp(this.fear, 0.3, 1) });
  }
}
