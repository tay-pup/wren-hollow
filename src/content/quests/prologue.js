import * as THREE from 'three';
import { Interactable } from '../../entities/Interactable.js';
import { NPC } from '../../entities/NPC.js';
import { SURF } from '../../render/GeometryBuilder.js';
import { v3 } from '../../story/QuestSystem.js';

// PROLOGUE — "Make Dinner" (docs/STORY.md, beat sheet).
// Trash -> Walt -> blackout sweep -> Dot on the radio -> walk north in the dark
// -> reset the breaker while something leans out -> lights come back.

const HOME_BLOCK_Z = -118; // Alder south of Birch Lane keeps power in the blackout

// ---------------------------------------------------------------------------
// helpers
const rightOf = (h) => new THREE.Vector3(Math.cos(h.rot), 0, -Math.sin(h.rot));
const lm = (g) => g.entities.get('leaning_man');
const ground = (g, x, z) => g.world.heightAt(x, z);
const yawToward = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z)); // player yaw convention

function setWindows(g, amount) {
  const L = g.lights;
  L.setBlackout(0, -2000, HOME_BLOCK_Z, 2000, 2000, amount);
  L.setBlackout(1, -2000, -2000, -60, HOME_BLOCK_Z, amount);
  L.setBlackout(2, 60, -2000, 2000, HOME_BLOCK_Z, amount);
}

function setTownAtmosphere(g, id) {
  const z = g.world.zones.zones.get('alder_town');
  if (z) z.atmosphere = id;
}

const isFar = (l) => !!l.group && l.group !== 'alder:0';

// Kill every lamp outside the home block, sweeping toward the player.
function powerDown(g, { instant = false } = {}) {
  const L = g.lights, P = g.player.position;
  const list = L.lamps.filter(isFar)
    .sort((a, b) => b.position.distanceToSquared(P) - a.position.distanceToSquared(P));
  list.forEach((l, i) => {
    if (instant) { l.on = false; l.level = 0; l.pending = null; l.burst = 0; }
    else l.pending = { at: L.time + 0.6 + (i / list.length) * 6.5, on: false };
  });
  if (instant) { L.version++; setWindows(g, 1); setTownAtmosphere(g, 'alder_blackout'); }
}

// Power comes back from the transformer outward.
function powerUp(g, from) {
  const L = g.lights;
  const list = L.lamps.filter(isFar)
    .sort((a, b) => a.position.distanceToSquared(from) - b.position.distanceToSquared(from));
  list.forEach((l, i) => { l.pending = { at: L.time + 0.4 + (i / list.length) * 5, on: true }; l.flicker = 0; });
}

// Everything back to normal (used when returning to the title).
function resetPower(g) {
  for (const l of g.lights.lamps) { l.on = true; l.level = 1; l.pending = null; l.burst = 0; l.flicker = 0; }
  g.lights.version++;
  setWindows(g, 0);
  setTownAtmosphere(g, 'alder_fog');
}

function hatmanLamp(g) {
  let best = null, bd = Infinity;
  for (const l of g.lights.lamps) {
    if (l.group !== 'alder:0') continue;
    const d = Math.abs(l.position.z - -130) + Math.abs(l.position.x - 4.6);
    if (d < bd) { bd = d; best = l; }
  }
  return best;
}

// ---------------------------------------------------------------------------
// props
function buildBag(b) {
  b.paint('#0b0b0d', SURF.plain, 0);
  b.cylinder(0, 0, 0, 0.2, 0.25, 0.32, 7);
  b.cylinder(0, 0.32, 0, 0.25, 0.07, 0.2, 7, { phase: 0.3 });
  b.cylinder(0, 0.52, 0, 0.03, 0.06, 0.09, 5);
}

function buildCan(b) {
  b.setAO(0, 1, 0.5);
  b.paint('#33402f', SURF.metal, 0);
  b.cylinder(0, 0, 0, 0.3, 0.34, 0.95, 10, { top: false });
  b.paint('#263022', SURF.metal, 0);
  b.cylinder(0, 0.95, 0, 0.37, 0.33, 0.08, 10);
  b.cylinder(0, 1.03, 0, 0.06, 0.06, 0.06, 5);
  b.clearAO();
}

function buildRadio(b) {
  b.paint('#4a3a2c', SURF.planks, 0);
  b.block(0, 0, 0, 0.5, 0.45, 0.4);
  b.paint('#2a2620', SURF.metal, 0);
  b.block(0, 0.45, 0, 0.36, 0.2, 0.16);
  b.paint('#ffb060', SURF.plain, 1.6);
  b.box(0.07, 0.56, -0.082, 0.12, 0.05, 0.006);
  b.paint('#ff3a20', SURF.plain, 2.5);
  b.box(-0.12, 0.6, -0.082, 0.025, 0.025, 0.006);
  b.paint('#111114', SURF.metal, 0);
  b.cylinder(0.14, 0.65, 0.04, 0.006, 0.004, 0.42, 4);
}

function buildBreaker(b) {
  b.paint('#3a3128', SURF.planks, 0);
  b.block(0, 0, 0.1, 0.14, 1.05, 0.14);
  b.paint('#5b5f63', SURF.metal, 0);
  b.block(0, 0.85, 0, 0.6, 0.8, 0.3);
  b.paint('#8a1d14', SURF.metal, 0.12);
  b.box(0.17, 1.25, -0.18, 0.06, 0.26, 0.06);
  b.paint('#ffa040', SURF.plain, 3);
  b.box(-0.17, 1.5, -0.152, 0.05, 0.05, 0.006);
  b.paint('#d8d4c8', SURF.plain, 0.05);
  b.box(-0.05, 1.05, -0.152, 0.3, 0.16, 0.004); // warning label
}

// ---------------------------------------------------------------------------
const DOT = 'Dot (radio)';
let hum = null;

export function register(game) {
  const reg = game.registry;

  // The home trash can lives at the curb for the whole game.
  reg.register('spawn', 'home_trash_can', {
    create: (g) => {
      const h = g.world.landmarks.home;
      if (!h) return null;
      const x = h.side * 4.65, z = h.steps.z + 3.2;
      return new Interactable(g, {
        id: 'home_trash_can', position: v3(x, ground(g, x, z), z), prompt: 'Throw the bag away',
        height: 0.9, range: 2.2, build: buildCan, enabled: false,
        onInteract: (gg, can) => {
          const bag = gg.entities.get('trash_bag');
          if (!bag?.carried) return;
          bag.object.parent?.remove(bag.object);
          bag.destroy();
          can.setEnabled(false);
          gg.audio.play('obj.trash_can_lid', { position: can.position });
          gg.bus.emit('trash:done');
        },
      });
    },
  });

  game.bus.on('game:title', () => { resetPower(game); hum?.stop(1); hum = null; });
  game.bus.on('game:new', () => game.quests.after(2.5, (g) => g.hud.chapter('Prologue', 'Make Dinner', 5)));

  reg.register('quest', 'prologue', {
    title: 'Make Dinner',
    main: true,
    autoStart: true,
    steps: [
      // 1 ── take out the trash ────────────────────────────────────────────
      {
        id: 'trash',
        objective: 'Take out the trash',
        checkpoint: (g) => ({ position: g.world.spawnPoint, yaw: g.world.spawnYaw }),
        start(g) {
          const h = g.world.landmarks.home;
          const pos = h.door.clone().addScaledVector(rightOf(h), 1.1);
          pos.y = h.porchBox.top;
          const bag = new Interactable(g, {
            id: 'trash_bag', position: pos, prompt: 'Pick up the trash bag', height: 0.3, range: 2.2, build: buildBag,
            onInteract: (gg, e) => {
              e.carried = true;
              e.setEnabled(false);
              gg.tools.holster();
              gg.scene.remove(e.object);
              gg.camera.add(e.object);
              e.object.position.set(0.3, -0.62, -0.62);
              e.object.rotation.set(0.25, 0.5, 0.1);
              gg.audio.play('obj.trash_bag_pickup');
              gg.entities.get('home_trash_can')?.setEnabled(true);
            },
          });
          g.entities.add(bag);
        },
        on: 'trash:done',
      },

      // 2 ── check on Walt ─────────────────────────────────────────────────
      {
        id: 'walt',
        objective: 'Check on Walt across the street',
        on: 'npc:talked',
        when: (d) => d.id === 'walt',
        finish(g) { g.tools.give('flashlight'); },
        replay(g) { g.tools.give('flashlight', { equip: false }); },
      },

      // 3 ── the lights go out (scripted, no objective) ──────────────────────
      {
        id: 'blackout',
        objective: null,
        start(g, q) {
          const Q = g.quests;
          const lamp = hatmanLamp(g);
          let hatman = null;
          Q.after(1.5, () => {
            g.audio.play('obj.power_down', { volume: 0.8 });
            setTownAtmosphere(g, 'alder_blackout');
            powerDown(g);
            if (lamp) {
              const p = v3(6.0, 0, lamp.position.z + 0.6);
              hatman = new NPC(g, { id: 'hatman', name: '', position: p, yaw: 0 });
              hatman.interact = null;
              const home = g.world.landmarks.home.porch;
              hatman.homeYaw = hatman.yaw = Math.atan2(home.x - p.x, home.z - p.z);
              g.entities.add(hatman);
              lamp.flicker = 0.25;
            }
          });
          Q.after(4.5, () => setWindows(g, 0.6));
          Q.after(6.5, () => setWindows(g, 1));
          Q.after(9, () => { g.dialogue.say('...Morgan? You seeing this?', 'Walt', 3); if (lamp) lamp.flicker = 0.9; });
          Q.after(12.5, () => { if (lamp) { lamp.flicker = 0; lamp.pending = { at: g.lights.time, on: false }; } });
          Q.after(13.4, () => { if (hatman) hatman.destroy(); });
          Q.after(14.8, () => { if (lamp) lamp.pending = { at: g.lights.time, on: true }; });
          Q.after(16.5, () => { g.audio.play('obj.radio_squelch'); g.quests.advance(q); });
        },
        replay(g) { powerDown(g, { instant: true }); },
      },

      // 4 ── answer the radio ───────────────────────────────────────────────
      {
        id: 'radio',
        objective: "Answer the radio on Walt's porch",
        start(g) {
          const h = g.world.landmarks.walt;
          const pos = h.porch.clone().addScaledVector(rightOf(h), -1.3);
          pos.y = h.porchBox.top;
          let squelch = 0;
          const radio = new Interactable(g, {
            id: 'radio', position: pos, prompt: 'Answer the radio', height: 0.55, range: 2.4, build: buildRadio,
            onInteract: (gg, e) => {
              e.setEnabled(false);
              gg.audio.play('obj.radio_squelch', { position: e.position });
              gg.dialogue.play([
                { s: DOT, t: 'Alder Street, this is Dot at the co-op. Anybody on this channel?' },
                { s: DOT, t: 'Morgan? Thank God. The whole Alder line just dropped off my board.' },
                { s: DOT, t: "Breaker's tripped at the transformer, north end. Kit's stuck out on Route 9." },
                { s: DOT, t: 'You know the reset. Red handle. Pull it down, push it back up.' },
                { s: DOT, t: "Keep your light on. Stay on the road. And if somebody's standing out there..." },
                { s: DOT, t: "...don't wave." },
              ], { onDone: () => gg.bus.emit('radio:done') });
            },
          });
          radio.object.rotation.y = h.rot + Math.PI;
          radio.update = (dt) => {
            if (!radio.interact.enabled) return;
            squelch -= dt;
            if (squelch <= 0) { squelch = 4; g.audio.play('obj.radio_squelch', { position: radio.position, volume: 0.7 }); }
          };
          g.entities.add(radio);
        },
        on: 'radio:done',
      },

      // 5 ── walk north in the dark ──────────────────────────────────────────
      {
        id: 'transformer',
        objective: 'Reach the transformer at the north end of Alder Street',
        checkpoint: (g) => {
          const p = v3(1.6, ground(g, 1.6, -104), -104);
          return { position: p, yaw: Math.PI };
        },
        start(g, q) {
          const scare = () => g.quests.after(12 + Math.random() * 10, () => {
            if (g.quests.stepId('prologue') !== 'transformer') return;
            const e = lm(g);
            if (e && e.mode === 'dormant' && g.player.position.z > -100) e.peekFromCorner(16, 42);
            scare();
          });
          scare();
          q.vars.creep = q.vars.creep || false;
        },
        check(g, q) {
          const P = g.player.position, T = g.world.landmarks.transformer;
          const e = lm(g);
          if (!q.vars.creep && P.z > 95 && e && e.mode === 'dormant') q.vars.creep = e.approachFromBehind(28);
          return Math.hypot(P.x - T.x, P.z - T.z) < 14;
        },
      },

      // 6 ── reset the breaker while something leans out ──────────────────────
      {
        id: 'breaker',
        objective: 'Reset the breaker',
        checkpoint: (g) => {
          const T = g.world.landmarks.transformer;
          const p = v3(T.x - 6, ground(g, T.x - 6, T.z - 16), T.z - 16);
          return { position: p, yaw: yawToward(p, T) };
        },
        start(g) {
          const T = g.world.landmarks.transformer;
          const bx = T.x - 3.2, bz = T.z - 3.4;
          const box = new Interactable(g, {
            id: 'breaker', position: v3(bx, ground(g, bx, bz), bz), prompt: 'Reset the breaker', height: 1.2, range: 2.2,
            build: buildBreaker,
            onInteract: (gg, e) => {
              e.setEnabled(false);
              gg.player.frozen = true;
              gg.player.shake = 0.35;
              gg.audio.play('obj.breaker_reset', { position: e.position });
              gg.quests.after(1.3, () => { gg.player.frozen = false; gg.bus.emit('breaker:done'); });
            },
          });
          g.entities.add(box);
          g.quests.after(1.5, () => {
            const e = lm(g);
            if (!e) return;
            if (e.mode !== 'dormant') e.hide(0);
            e.appearAt(v3(T.x + 3.6, 0, T.z + 4.2), 'peek', { lean: 1, leanSide: 1 });
          });
        },
        on: 'breaker:done',
        finish(g) {
          const T = g.world.landmarks.transformer;
          lm(g)?.hide(60);
          g.audio.play('obj.power_up', { volume: 0.9 });
          powerUp(g, T);
          g.quests.after(1.2, () => setWindows(g, 0.5));
          g.quests.after(3.0, () => setWindows(g, 0));
          setTownAtmosphere(g, 'alder_fog');
          g.audio.play('obj.transformer_hum', { position: T.clone().setY(T.y + 2), loop: true, volume: 0.6 }).then((h) => { hum = h; });
          g.setFlag('prologue_done');
          g.quests.after(3.5, () => g.hud.chapter('Chapter One', 'All Hands', 6));
        },
      },
    ],
    onComplete(g) {
      g.quests.start('ch1_home');
      const e = lm(g);
      if (e) { e.hunting = true; e.cooldown = 90; }
    },
  });

  // End of the foundation build: walk home. Chapter 1 proper lands next (ROADMAP Phase 3).
  reg.register('quest', 'ch1_home', {
    title: 'All Hands',
    main: true,
    steps: [{
      id: 'home',
      objective: 'Head home',
      check: (g) => {
        const P = g.player.position, h = g.world.landmarks.home.porch;
        return Math.hypot(P.x - h.x, P.z - h.z) < 3;
      },
      finish(g) {
        g.dialogue.play([
          { s: 'Morgan', t: 'Dinner went cold hours ago.' },
          { s: 'Morgan', t: "Dot'll call in the morning. She always does." },
        ]);
        g.quests.after(6, () => g.hud.chapter('End of the prologue', 'Thanks for playing', 7));
      },
    }],
  });
}
