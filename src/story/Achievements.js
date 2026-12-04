const KEY = 'wrenhollow.achievements.v1';

// Achievements persist across save slots. Each def (registry kind 'achievement'):
// { title, desc, hidden?, on: 'event', when(data, game)?, check(game)? }
export class Achievements {
  constructor(game) {
    this.game = game;
    this.unlocked = new Set(this.load());
    this.pollTimer = 0;
    game.registry.watch('achievement', (def) => {
      if (def.on) game.bus.on(def.on, (data) => {
        if (!this.unlocked.has(def.id) && game.state !== 'title' && (!def.when || def.when(data, game))) this.unlock(def.id);
      });
    });
  }

  load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
  }

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify([...this.unlocked])); } catch { /* storage blocked */ }
  }

  unlock(id) {
    if (this.unlocked.has(id)) return;
    const def = this.game.registry.get('achievement', id);
    if (!def) return;
    this.unlocked.add(id);
    this.persist();
    this.game.bus.emit('achievement', { id, title: def.title, desc: def.desc });
  }

  list() {
    return this.game.registry.all('achievement').map((d) => ({ ...d, unlocked: this.unlocked.has(d.id) }));
  }

  update(dt) {
    this.pollTimer -= dt;
    if (this.pollTimer > 0) return;
    this.pollTimer = 1;
    for (const def of this.game.registry.all('achievement')) {
      if (def.check && !this.unlocked.has(def.id) && def.check(this.game)) this.unlock(def.id);
    }
  }
}
