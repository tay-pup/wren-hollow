import * as THREE from 'three';
import { NPC } from '../../entities/NPC.js';

// Residents of Alder Street. Each NPC is a 'spawn' entry; lines can depend on
// quest progress so the same character reacts as the story moves on.
export const WALT_LOOK = {
  colors: { skin: '#7a5a48', coat: '#3b3026', pants: '#24252b', shoes: '#151210', hat: '#4a3d2e' },
};

function waltLines(g) {
  const step = g.quests.stepId('prologue');
  if (step === 'trash') return [
    'Evening, Morgan.',
    "Finish your chores. I'm not going anywhere in this weather.",
  ];
  if (step === 'walt') return [
    "Morgan. Didn't think you'd come out in this.",
    "Hear that hum? Transformer up at the north end's been singing all evening.",
    'Your dad used to say when it sings like that, something is pulling on the line.',
    'Here. Take my flashlight. New batteries.',
    'And if the lights go... you stay where it is lit. You hear me?',
  ];
  if (step === 'radio') return [
    "That's my radio squawking on the rail. Answer it. It'll be Dot.",
  ];
  if (step === 'welfare' || step === 'door') return [
    "Ruth's? Last house on the right before the barricade.",
    "Keep that light moving. Don't let it settle on you.",
  ];
  if (g.flags.has('prologue_done')) return [
    'Lights are back. You did good.',
    "Get some sleep. Something tells me it isn't done with us.",
  ];
  return ['Stay in the light, kid.'];
}

export function register(game) {
  game.registry.register('spawn', 'walt', {
    create: (g) => {
      const h = g.world.landmarks.walt;
      if (!h) return null;
      const right = new THREE.Vector3(Math.cos(h.rot), 0, -Math.sin(h.rot));
      const pos = h.porch.clone().addScaledVector(right, 1.2);
      return new NPC(g, {
        id: 'walt', name: 'Walt', position: pos, yaw: h.rot, look: WALT_LOOK, lines: waltLines,
      });
    },
  });
}
