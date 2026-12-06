// Named trigger areas. Emits zone:enter / zone:exit on the bus when the
// player crosses them, and can switch the atmosphere profile.
export class Zones {
  constructor(game) {
    this.game = game;
    this.zones = new Map();
    this.inside = new Set();
  }

  // def: { id, x, z, r } circle  or  { id, minX, maxX, minZ, maxZ } box
  //      optional: atmosphere (profile id), priority, once
  add(def) {
    this.zones.set(def.id, { priority: 0, ...def });
    return def;
  }

  remove(id) {
    this.zones.delete(id);
    this.inside.delete(id);
  }

  contains(z, p) {
    if (z.r !== undefined) {
      const dx = p.x - z.x, dz = p.z - z.z;
      return dx * dx + dz * dz <= z.r * z.r;
    }
    return p.x >= z.minX && p.x <= z.maxX && p.z >= z.minZ && p.z <= z.maxZ;
  }

  update(position) {
    const bus = this.game.bus;
    let best = null;
    for (const z of this.zones.values()) {
      const inNow = this.contains(z, position);
      const was = this.inside.has(z.id);
      if (inNow && !was) {
        this.inside.add(z.id);
        bus.emit('zone:enter', { id: z.id, zone: z });
        if (z.once) this.remove(z.id);
      } else if (!inNow && was) {
        this.inside.delete(z.id);
        bus.emit('zone:exit', { id: z.id, zone: z });
      }
      if (inNow && z.atmosphere && (!best || z.priority > best.priority)) best = z;
    }
    const atmo = this.game.renderer.atmosphere;
    const want = best ? best.atmosphere : this.game.world.defaultAtmosphere;
    this.wanted = want;     // the place's own look (dev mode lays its time and weather over it)
    if (atmo.override) return;
    if (want && atmo.targetId !== want && atmo.profiles.has(want)) atmo.set(want, best?.blend ?? 5);
  }
}
