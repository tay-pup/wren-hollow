// Content registry. Content files call game.registry.register(kind, id, def).
// Kinds used by the engine: tool, entity, npc, quest, achievement, atmosphere, zone.
export class Registry {
  constructor() {
    this.tables = new Map();
    this.listeners = new Map();
  }

  table(kind) {
    let t = this.tables.get(kind);
    if (!t) this.tables.set(kind, (t = new Map()));
    return t;
  }

  register(kind, id, def) {
    if (this.table(kind).has(id)) console.warn(`[registry] ${kind}:${id} replaced`);
    const entry = { id, ...def };
    this.table(kind).set(id, entry);
    const ls = this.listeners.get(kind);
    if (ls) for (const fn of ls) fn(entry);
    return entry;
  }

  get(kind, id) {
    return this.table(kind).get(id);
  }

  all(kind) {
    return [...this.table(kind).values()];
  }

  // Called for every existing and future entry of a kind.
  watch(kind, fn) {
    if (!this.listeners.has(kind)) this.listeners.set(kind, []);
    this.listeners.get(kind).push(fn);
    for (const e of this.all(kind)) fn(e);
  }
}
