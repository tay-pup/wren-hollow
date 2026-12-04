import { LeaningMan } from '../../entities/LeaningMan.js';

// The Leaning Man exists from the start but stays dormant until the story
// wakes him (prologue: scripted peeks; chapter 1+: hunting).
export function register(game) {
  game.registry.register('spawn', 'leaning_man', {
    create: (g) => {
      const lm = new LeaningMan(g);
      if (g.flags.has('prologue_done')) { lm.hunting = true; lm.cooldown = 45; }
      return lm;
    },
  });
}
