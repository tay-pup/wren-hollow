import { Door } from '../entities/Door.js';

// Every door leaf the houses' models came with (world/Models.js `doors`) becomes a
// door the player can open (entities/Door.js).
export function register(game) {
  game.registry.register('spawn', 'house_doors', {
    create: (g) => {
      const out = [];
      for (const h of g.world.houses || []) {
        (h.doors || []).forEach((d, i) => out.push(new Door(g, d, { id: `door_${h.modelId || 'house'}_${i}` })));
      }
      return out;
    },
  });
}
