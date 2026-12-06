import * as THREE from 'three';
import { Interactable } from '../../entities/Interactable.js';
import { NPC } from '../../entities/NPC.js';
import { SURF } from '../../render/GeometryBuilder.js';
import { v3 } from '../../story/QuestSystem.js';

// Act II of Episode 1, "Make Dinner" (docs/story/E1_MAKE_DINNER.md S06–S11).
// Trash -> Walt -> blackout sweep -> Dot on the radio asks for a welfare check
// on Ruth Halvorsen (home oxygen, dead cordless phone) -> walk north in the dark
// -> knock on her door while something leans out -> lights come back.

const HOME_BLOCK_Z = -118; // Alder south of Birch Lane keeps power in the blackout

// ---------------------------------------------------------------------------
// helpers
const rightOf = (h) => new THREE.Vector3(Math.cos(h.rot), 0, -Math.sin(h.rot));
const lm = (g) => g.entities.get('leaning_man');
const ground = (g, x, z) => g.world.heightAt(x, z);
const yawToward = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z)); // player yaw convention

function setWindows(g, amount) {
  const L = g.lights;
  if (g.world.map) {
    // Fruitport: everything but the home block (90 m around the house) goes dark.
    const h = g.world.landmarks.home.porch, B = 90, F = 20000;
    L.setBlackout(0, -F, -F, F, h.z - B, amount);
    L.setBlackout(1, -F, h.z + B, F, F, amount);
    L.setBlackout(2, -F, h.z - B, h.x - B, h.z + B, amount);
    L.setBlackout(3, h.x + B, h.z - B, F, h.z + B, amount);
    return;
  }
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

// ---------------------------------------------------------------------------
const DOT = 'Dot (radio)';
const RUTH = 'Ruth (through the door)';
const MORGAN = 'Morgan';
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
  // The episode's title plays on the tape (ui/TapeSequence.js); no second card here.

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
                { s: DOT, t: 'Alder Street, this is Dot at the Co-op. Anybody on this channel?', v: 'e1_radio_dot_001' },
                { s: MORGAN, t: "Uh. Hi. This is Morgan. Pike. Walt's... inside.", v: 'e1_radio_mor_001' },
                { s: DOT, t: 'Morgan? Thank God. The whole Alder line just dropped off my board.', v: 'e1_radio_dot_002' },
                { s: DOT, t: "Hon, I need a favor. Ruth Halvorsen, top of Alder, last house before the barricade. She's on oxygen. The machine kind.", v: 'e1_radio_dot_003' },
                { s: DOT, t: "Machine's off with the power, and her phone's one of those cordless ones. Dies right along with it. I can't raise her.", v: 'e1_radio_dot_009' },
                { s: DOT, t: "Ray's stuck out on Route 9 with a tree across his truck. He's been on me every five minutes about his mom.", v: 'e1_radio_dot_010' },
                { s: MORGAN, t: 'You want me to go up there? Now?', v: 'e1_radio_mor_002' },
                { s: DOT, t: "She's got a backup tank by the bed. She just has to switch over, and she's eighty-one, hon. Knock. Make sure she's breathing. Then go home.", v: 'e1_radio_dot_004' },
                { s: DOT, t: "I wouldn't ask. You know I wouldn't ask. Take Walt's handheld off the rail. Channel nine.", v: 'e1_radio_dot_005' },
                { s: DOT, t: "Keep your light on. Stay on the road. And if somebody's standing out there...", v: 'e1_radio_dot_006' },
                { s: DOT, t: "...don't wave.", v: 'e1_radio_dot_007' },
                { s: MORGAN, t: "Don't— what? Dot? Dot!", v: 'e1_radio_mor_003' },
                { s: DOT, t: '—God forgive—', v: 'e1_radio_dot_008' },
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

      // 5 ── walk north in the dark to Ruth's ───────────────────────────────
      {
        id: 'welfare',
        objective: 'Check on Ruth Halvorsen at the north end of Alder',
        checkpoint: (g) => {
          const p = v3(1.6, ground(g, 1.6, -104), -104);
          return { position: p, yaw: Math.PI };
        },
        start(g, q) {
          const scare = () => g.quests.after(12 + Math.random() * 10, () => {
            if (g.quests.stepId('prologue') !== 'welfare') return;
            const e = lm(g);
            if (e && e.mode === 'dormant' && g.player.position.z > -100) e.peekFromCorner(16, 42);
            scare();
          });
          scare();
          q.vars.creep = q.vars.creep || false;
        },
        check(g, q) {
          const P = g.player.position, R = g.world.landmarks.ruth.porch;
          const e = lm(g);
          if (!q.vars.creep && P.z > 95 && e && e.mode === 'dormant') q.vars.creep = e.approachFromBehind(28);
          // Halfway: four slow knocks on a pole somewhere ahead (rule 4, taught).
          if (!q.vars.poleKnocks && P.z > 40) {
            q.vars.poleKnocks = true;
            const T = g.world.landmarks.transformer;
            for (let i = 0; i < 4; i++) g.quests.after(i * 1.1, () => g.audio.play('creature.knock_pole', { position: v3(T.x - 15, T.y + 2, T.z - 60) }));
            g.quests.after(5.2, () => g.dialogue.say("...Somebody's knocking on a pole.", MORGAN, 3));
          }
          return Math.hypot(P.x - R.x, P.z - R.z) < 12;
        },
      },

      // 6 ── knock on Ruth's door while something leans out ─────────────────
      {
        id: 'door',
        objective: "Knock on Ruth's door",
        checkpoint: (g) => {
          const R = g.world.landmarks.ruth.porch;
          const p = v3(R.x - 9, ground(g, R.x - 9, R.z - 6), R.z - 6);
          return { position: p, yaw: yawToward(p, R) };
        },
        start(g, q) {
          const ruth = g.world.landmarks.ruth;
          const T = g.world.landmarks.transformer;
          const door = ruth.door.clone();
          q.vars.lit = 0;
          const knock = new Interactable(g, {
            id: 'ruth_door', position: door, prompt: 'Knock', height: 1.3, range: 2.4,
            onInteract: (gg, e) => {
              e.setEnabled(false);
              for (let i = 0; i < 3; i++) gg.quests.after(i * 0.42, () => gg.audio.play('door.ext_wood.knock', { position: door }));
              gg.quests.after(1.4, () => gg.dialogue.say("Mrs. Halvorsen? It's Morgan Pike. Dot sent me.", MORGAN, 3.5));
              // No answer. Then the pole answers: four knocks, and it leans out.
              const pole = v3(T.x + 3.6, T.y + 1.6, T.z + 4.2);
              for (let i = 0; i < 4; i++) gg.quests.after(5.5 + i * 1.15, () => gg.audio.play('creature.knock_pole', { position: pole }));
              gg.quests.after(10.4, () => {
                const m = lm(gg);
                if (!m) return;
                if (m.mode !== 'dormant') m.hide(0);
                m.appearAt(v3(T.x + 3.6, 0, T.z + 4.2), 'peek', { lean: 1, leanSide: 1, hold: true });
                q.vars.leaning = true;
                gg.quests.after(1.2, () => gg.dialogue.say('Nope. No. No no no.', MORGAN, 3));
              });
            },
          });
          g.entities.add(knock);
        },
        // Hold the light on it for ~6 s (or 14 s pass): the chain rattles and Ruth answers.
        check(g, q) {
          if (!q.vars.leaning || q.vars.answered) { q.vars.last = g.time; return false; }
          const dt = Math.min(0.1, g.time - (q.vars.last ?? g.time));
          q.vars.last = g.time;
          const m = lm(g);
          if (m?.beamed) q.vars.lit += dt;
          q.vars.wait = (q.vars.wait || 0) + dt;
          if (q.vars.lit > 6 || q.vars.wait > 14) { q.vars.answered = true; return true; }
          return false;
        },
        finish(g) {
          const ruth = g.world.landmarks.ruth;
          const T = g.world.landmarks.transformer;
          g.audio.play('lock.chain_slide', { position: ruth.door });
          const lantern = g.lights.addLamp({
            position: ruth.door.clone().addScaledVector(ruth.forward, 0.25).setY(ruth.door.y + 0.9),
            color: '#ffc890', intensity: 1.2, range: 4, outer: null, cone: false, halo: 0.3, kind: 'lantern',
          });
          g.dialogue.play([
            { s: RUTH, t: "I heard you the first time. I'm on the tank. I'm not deaf, I'm slow.", v: 'e1_ruth_ruth_001' },
            { s: RUTH, t: "You shouldn't be out in it. Not this week.", v: 'e1_ruth_ruth_002' },
          ], {
            onDone: () => {
              lm(g)?.hide(60);
              g.audio.play('obj.power_up', { volume: 0.9 });
              powerUp(g, T);
              g.quests.after(1.2, () => setWindows(g, 0.5));
              g.quests.after(3.0, () => setWindows(g, 0));
              setTownAtmosphere(g, 'alder_fog');
              g.audio.play('obj.transformer_hum', { position: T.clone().setY(T.y + 2), loop: true, volume: 0.6, fadeIn: 0.8 }).then((h) => { hum = h; });
              g.quests.after(2.5, () => g.dialogue.play([
                { s: RUTH, t: "There. Go on home, Morgan. Straight home. Don't you stop for anybody.", v: 'e1_ruth_ruth_003' },
                { s: MORGAN, t: "Okay. Okay. I'm going home now.", v: 'e1_ruth_mor_003' },
                { s: 'Dot (handheld)', t: "Alder's back on my board. Is Ruth all right?", v: 'e1_ruth_dot_001' },
                { s: MORGAN, t: "She's on the tank. She's fine. She's... fine.", v: 'e1_ruth_mor_004' },
                { s: 'Dot (handheld)', t: 'Good. Good boy. Go home, Morgan. Lock up.', v: 'e1_ruth_dot_002' },
              ], { onDone: () => g.bus.emit('door:done') }));
              g.quests.after(3.6, () => { lantern.pending = { at: g.lights.time, on: false }; g.audio.play('lock.chain_slide', { position: ruth.door }); });
            },
          });
        },
      },

      // 7 ── the lights come back; Ruth and Dot send Morgan home ───────────────
      {
        id: 'lights',
        objective: null,
        on: 'door:done',
        finish(g) {
          g.setFlag('prologue_done');
          g.quests.after(1.5, () => g.hud.chapter('Act Three', 'The House', 6));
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
