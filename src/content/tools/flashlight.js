import { Flashlight } from '../../tools/Flashlight.js';

// Tools are registry entries: { name, create(game) -> Tool }.
// A new tool = a class in src/tools/ + a file like this one + a line in manifest.js.
export function register(game) {
  game.registry.register('tool', 'flashlight', {
    name: 'Flashlight',
    create: (g) => new Flashlight(g),
  });
}
