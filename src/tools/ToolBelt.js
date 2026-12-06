// The player's tools. Tools come from registry kind 'tool':
// { name, create(game) -> Tool }. Number keys switch, mouse buttons use.
export class ToolBelt {
  constructor(game) {
    this.game = game;
    this.tools = new Map();
    this.slots = [];
    this.current = null;
  }

  has(id) { return this.tools.has(id); }
  get(id) { return this.tools.get(id); }

  give(id, { equip = true } = {}) {
    if (this.tools.has(id)) return this.tools.get(id);
    const def = this.game.registry.get('tool', id);
    if (!def) { console.warn(`[tools] unknown tool ${id}`); return null; }
    const tool = def.create(this.game);
    this.tools.set(id, tool);
    this.slots.push(id);
    this.game.bus.emit('tool:given', { id, name: tool.name });
    if (equip || !this.current) this.equip(id);
    return tool;
  }

  equip(id) {
    const t = this.tools.get(id);
    if (!t || t === this.current) return;
    this.current?.unequip();
    this.current = t;
    t.equip();
  }

  holster() {
    this.current?.unequip();
    this.current = null;
  }

  reset() {
    this.holster();
    this.tools.clear();
    this.slots = [];
    this.game.lights.uniforms.uFlashPos.value.w = 0;
  }

  update(dt) {
    const input = this.game.input;
    for (let i = 0; i < 4; i++) if (input.pressed('tool' + (i + 1)) && this.slots[i]) this.equip(this.slots[i]);
    if (input.wheel && this.slots.length > 1 && !this.game.player.fly) {   // (the wheel sets the dev-mode flight speed)
      const i = this.slots.indexOf(this.current?.id);
      this.equip(this.slots[(i + input.wheel + this.slots.length) % this.slots.length]);
    }
    for (const t of this.tools.values()) t.passive(dt);
    const cur = this.current;
    if (!cur) return;
    if (!this.game.player.frozen) {
      if (input.pressed('primary')) cur.onPrimary();
      if (input.pressed('secondary')) cur.onSecondary();
    }
    cur.update(dt);
  }

  serialize() {
    return {
      slots: this.slots,
      current: this.current?.id ?? null,
      data: Object.fromEntries([...this.tools].map(([id, t]) => [id, t.serialize()])),
    };
  }

  restore(data) {
    this.reset();
    if (!data) return;
    for (const id of data.slots || []) {
      const t = this.give(id, { equip: false });
      t?.restore(data.data?.[id]);
    }
    if (data.current) this.equip(data.current);
  }
}
