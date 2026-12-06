import * as THREE from 'three';
import { settingsPanel, achievementsPanel } from './Panels.js';
import { EPISODES } from '../content/episodes.js';
import { GeometryBuilder } from '../render/GeometryBuilder.js';
import { buildCar } from '../world/builders/props.js';
import { RNG } from '../core/rng.js';
import { TapeSequence } from './TapeSequence.js';

// Title screen v3 (2026-12-06; v2 2026-12-04).
// A living shot of Alder Street in light snow: the Pike house with its porch
// light on, trees and wires moving in the wind, and now and then a car going
// by with its headlights sweeping the snow (and throwing moving shadows).
// Every menu page has its own camera shot; the camera glides between them.
// Starting an episode plays the opening as a VHS tape over the live scene
// (ui/TapeSequence.js). Menu pages fade out and in while the camera glides,
// so nothing on screen ever cuts.

const GLIDE = 2.8;                 // seconds for a camera move between shots
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

const smooth = (x) => x * x * x * (x * (x * 6 - 15) + 10);

export class TitleScreen {
  constructor(game) {
    this.game = game;
    game.titleScreen = this;
    this.t = 0;
    this.page = 'press';
    this.root = document.createElement('div');
    this.root.className = 'screen title-v2 hidden';
    game.uiRoot.append(this.root);
    this.tape = new TapeSequence(game);
    this.swapTimer = null;
    game.addSystem({ update: (dt) => this.update(dt) }, 5, ['title']);
    game.bus.on('game:title', () => this.show());
    this.rng = new RNG(1219);
    this.shots = null;
    this.from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40 };
    this.camFov = 40;
    this.to = null;
    this.glide = 1;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.car = null;
    this.carTimer = 6;
    this.busy = false;
  }

  // ---- shots ----------------------------------------------------------------
  // Everything is placed in the home's own frame: f points out of the front door
  // toward the street, l runs along the street. So the shots follow the house
  // wherever the map puts it (Fruitport now; the old valley as a fallback).
  buildShots() {
    const g = this.game, w = g.world;
    const home = w.landmarks.home;
    const f = new THREE.Vector3(Math.sin(home.rot), 0, Math.cos(home.rot));
    const l = new THREE.Vector3(f.z, 0, -f.x);
    const P = home.porch;
    // How far the street is in front of the porch (old valley: about 15 m).
    const st = w.landmarks.street;
    const toStreet = st ? Math.max(8, (st.x - P.x) * f.x + (st.z - P.z) * f.z) : 15;
    const half = st ? st.half : 4;
    const gy = (x, z) => w.heightAt(x, z);
    const at = (df, dl, y) => { const x = P.x + f.x * df + l.x * dl, z = P.z + f.z * df + l.z * dl; return new THREE.Vector3(x, gy(x, z) + y, z); };
    // v3: the house is the picture. A long lens from the far sidewalk, the street
    // between us and the house, so every passing car washes the yard and porch.
    // The lens is set by the distance, so the house fills the frame the same way.
    // Fruitport's village houses sit far back (211 5th Ave: ~33 m), so the camera
    // stands in the front yard near the street; headlights sweep in from behind it.
    const back = THREE.MathUtils.clamp(toStreet - half - 3, 12, 24);
    const fovFor = (d, span) => THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(span / 2 / d)), 20, 50);
    // Step sideways until nothing (a lamp post, a pole, a tree) stands in the first
    // 12 m of the view.
    const clear = (pos, look) => {
      const dx = look.x - pos.x, dz = look.z - pos.z, L = Math.hypot(dx, dz);
      let ok = true;
      for (let t = 1; t < 12 && ok; t += 1) {
        const x = pos.x + dx / L * t, z = pos.z + dz / L * t;
        w.colliders.query(x - 1.4, x + 1.4, z - 1.4, z + 1.4, (c) => { if (c.type === 'circle' && Math.hypot(c.x - x, c.z - z) < c.r + 1.2) ok = false; });
      }
      return ok;
    };
    let side = -12;
    for (let i = 0; i < 8 && !clear(at(back, side, 1.45), at(-3.2, -4.2, 2.9)); i++) side += i % 2 ? 5 + i : -(5 + i);
    const main = { pos: at(back, side, 1.45), look: at(-3.2, side * 0.35, 2.9), fov: fovFor(Math.hypot(back, side), 17) };
    this.shots = {
      press: main,
      main,
      // Along the far sidewalk, looking up the street past the house: the line of lamps.
      episodes: { pos: at(back + 0.5, -16, 1.35), look: at(back - 10, 40, 2.4), fov: 46 },
      // Up the street and high, looking down on the house and the block.
      settings: { pos: at(back + 4, -26, 6.5), look: at(0, 4, 1.2), fov: fovFor(Math.hypot(back + 4, 26), 30) },
    };
    this.shots.achievements = this.shots.settings;
    // The street the cars drive: through the point in front of the house, along l.
    this.road = {
      x: st ? st.x : P.x + f.x * toStreet, z: st ? st.z : P.z + f.z * toStreet,
      tx: st ? st.tx : l.x, tz: st ? st.tz : l.z, half,
    };
  }

  goTo(name, instant = false) {
    const s = this.shots[name] || this.shots.main;
    if (instant || !this.to) {
      this.from.pos.copy(s.pos); this.from.look.copy(s.look); this.from.fov = s.fov;
      this.to = s; this.glide = 1;
      return;
    }
    this.from.pos.copy(this.camPos); this.from.look.copy(this.camLook); this.from.fov = this.camFov;
    this.to = s;
    this.glide = 0;
  }

  // ---- the passing car ------------------------------------------------------
  ensureCar() {
    if (this.car) return;
    const g = this.game;
    const b = new GeometryBuilder();
    const dummy = { colliders: { addBox() {}, addCircle() {} } };
    buildCar(b, { x: 0, y: 0, z: 0, rot: 0 }, dummy, new RNG(77));
    const mesh = new THREE.Mesh(b.build(), g.world.mat);
    mesh.visible = false;
    g.scene.add(mesh);
    const lamp = () => g.lights.addLamp({
      position: new THREE.Vector3(), direction: new THREE.Vector3(0, -0.12, 1),
      color: '#fff1d8', intensity: 55, range: 36, outer: 0.5, inner: 0.16,
      cone: false, halo: 0, kind: 'headlight', on: false,
    });
    this.car = { mesh, lights: [lamp(), lamp()], active: false, s: 0, dir: 1, speed: 11 };
  }

  startCar() {
    const c = this.car;
    c.dir = this.rng.chance(0.5) ? 1 : -1;
    c.s = -c.dir * 240;                // far out in the fog, never in sight
    c.speed = this.rng.float(9, 13);
    c.active = true;
    c.mesh.visible = true;
    c.age = 0;
    for (const l of c.lights) { l.on = true; l.level = 0; l.pending = null; }
  }

  stopCar() {
    const c = this.car;
    if (!c) return;
    c.active = false;
    c.mesh.visible = false;
    for (const l of c.lights) { l.on = false; l.level = 0; l.pending = null; }
  }

  updateCar(dt) {
    this.ensureCar();
    const c = this.car, w = this.game.world, R = this.road;
    if (!c.active) {
      this.carTimer -= dt;
      if (this.carTimer <= 0) { this.startCar(); this.carTimer = this.rng.float(16, 34); }
      return;
    }
    c.s += c.dir * c.speed * dt;
    if (Math.abs(c.s) > 250) { this.stopCar(); return; }
    c.age += dt;
    const lv = Math.min(1, c.age / 1.5);           // lamps fade up, they never pop on
    for (const l of c.lights) if (l.level !== lv) { l.level = lv; this.game.lights.version++; }
    // heading and the right-hand lane
    const hx = R.tx * c.dir, hz = R.tz * c.dir, rx = -hz, rz = hx;
    const lane = Math.min(2, R.half * 0.5);
    const x = R.x + R.tx * c.s + rx * lane, z = R.z + R.tz * c.s + rz * lane;
    const y = w.heightAt(x, z);
    c.mesh.position.set(x, y + 0.05, z);
    c.mesh.rotation.y = Math.atan2(hx, hz);
    c.mesh.updateMatrixWorld();
    c.lights.forEach((l, i) => {
      const sd = i ? 0.62 : -0.62;
      l.position.set(x + rx * sd + hx * 2.42, y + 0.66, z + rz * sd + hz * 2.42);
      l.direction.set(hx, -0.13, hz).normalize();
    });
  }

  // ---- UI -------------------------------------------------------------------
  show() {
    const g = this.game;
    if (!this.shots) this.buildShots();
    this.busy = false;
    this.page = 'press';
    this.goTo('press', true);
    clearTimeout(this.swapTimer);
    this.root.classList.remove('hidden', 'leaving');
    this.render();
    g.hud.fade(1, 0);
    g.hud.fade(0, 3);
    g.entities.clear();
    g.tools.reset();
    g.renderer.atmosphere.snap(g.world.titleAtmosphere || g.world.defaultAtmosphere);
    g.audio.setLoop('music', 'music.title', { fade: 3 });
    g.audio.setLoop('amb', 'amb.night_town', { fade: 3 });
    this.carTimer = 5;
  }

  // The title shoots on a long lens; the game gets the player's own field of view
  // back (always while the screen is black or blank tape, so the change is never seen).
  restoreFov() {
    const cam = this.game.camera;
    cam.fov = this.game.settings.get('fov') || 72;
    cam.updateProjectionMatrix();
  }

  hide() {
    clearTimeout(this.swapTimer);
    this.root.classList.add('leaving');
    this.swapTimer = setTimeout(() => { this.root.classList.add('hidden'); this.root.classList.remove('leaving'); }, 600);
  }

  // The camera starts its glide at once; the page fades out, swaps while it's
  // invisible, and fades back in on the new shot.
  setPage(page) {
    if (page === this.page) return;
    this.page = page;
    this.goTo(page);
    this.game.audio.play('ui.page');      // the air moving with the camera glide
    clearTimeout(this.swapTimer);
    this.root.classList.add('leaving');
    this.swapTimer = setTimeout(() => {
      this.render();
      this.root.classList.remove('leaving');
    }, 380);
  }

  render() {
    const g = this.game;
    this.root.replaceChildren();
    this.root.dataset.page = this.page;
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

    if (this.page === 'settings' || this.page === 'achievements') {
      const panel = this.page === 'settings' ? settingsPanel(g, () => { g.audio.play('ui.back'); this.setPage('main'); }) : achievementsPanel(g, () => { g.audio.play('ui.back'); this.setPage('main'); });
      const wrap = el('div', 'ts-panel interactive');
      wrap.append(panel);
      this.root.append(wrap);
      return;
    }

    if (this.page === 'episodes') {
      const box = el('div', 'ts-episodes interactive');
      box.append(el('div', 'ts-kicker', 'The accounts'));
      const list = el('div', 'ts-tapes');
      const info = el('div', 'ts-epinfo');
      const describe = (ep) => {
        info.replaceChildren(
          el('div', 'ts-epnum', `Episode ${ep.number}`),
          el('h2', 'ts-eptitle', ep.title),
          el('div', 'ts-epmeta', `An account by ${ep.narrator} · ${ep.when} · ${ep.runtime}`),
          el('p', 'ts-epblurb', ep.playable ? ep.blurb : 'Not recorded yet.'),
        );
      };
      for (const ep of EPISODES) {
        const tape = el('button', 'ts-tape' + (ep.playable ? '' : ' blank'));
        tape.append(el('span', 'ts-tape-n', String(ep.number)), el('span', 'ts-tape-label', ep.playable ? ep.title : '— — —'));
        tape.disabled = !ep.playable;
        tape.addEventListener('mouseenter', () => describe(ep));
        tape.addEventListener('focus', () => describe(ep));
        if (ep.playable) tape.addEventListener('click', () => { g.audio.play('ui.select'); this.begin(true, ep); });
        list.append(tape);
      }
      describe(EPISODES[0]);
      const back = el('button', 'ts-back', 'Back');
      back.addEventListener('click', () => { g.audio.play('ui.back'); this.setPage('main'); });
      box.append(list, info, back);
      this.root.append(box);
      return;
    }

    const block = el('div', 'ts-block');
    block.append(el('div', 'ts-kicker', 'Michigan · Winter 1996'));
    const logo = el('h1', 'title-logo ts-logo');
    logo.innerHTML = 'Wren<br>Hollow';
    block.append(logo, el('div', 'title-tag ts-tag', 'Keep the lights on'));
    if (this.page === 'press') {
      block.append(el('div', 'press', 'Press any key'));
    } else {
      const menu = el('div', 'menu ts-menu interactive');
      const add = (label, fn) => {
        const b = el('button', null, label);
        b.addEventListener('click', () => { g.audio.play('ui.select'); fn(); });
        menu.append(b);
      };
      if (g.canContinue()) add('Continue', () => this.begin(false));
      add('Episodes', () => this.setPage('episodes'));
      add('Settings', () => this.setPage('settings'));
      add('Achievements', () => this.setPage('achievements'));
      block.append(menu);
    }
    this.root.append(block);
    this.root.append(el('div', 'footnote ts-foot', 'v0.2 · Engine v3 preview · WASD move · Shift sprint · C crouch · E use · F flashlight · Esc pause'));
  }

  // ---- starting an episode ----------------------------------------------------
  begin(fresh, ep = EPISODES[0]) {
    const g = this.game;
    if (this.busy) return;
    this.busy = true;
    this.hide();
    g.audio.setLoop('music', null, { fade: 2.5 });
    if (!fresh) {
      g.hud.fade(1, 0.6);
      setTimeout(() => { this.stopCar(); this.restoreFov(); g.continueGame(); g.hud.fade(0, 2); }, 700);
      return;
    }
    // The world is set up while the tape is blank, then the tape opens onto it.
    this.tape.play(ep, () => { this.stopCar(); this.restoreFov(); g.newGame(); });
  }

  // ---- per frame --------------------------------------------------------------
  update(dt) {
    const g = this.game;
    this.t += dt;
    if (!this.shots) return;
    if (this.page === 'press' && g.input.anyPressed && !this.busy) this.setPage('main');
    if (g.input.pressed('pause') && (this.page === 'episodes' || this.page === 'settings' || this.page === 'achievements')) { g.audio.play('ui.back'); this.setPage('main'); }

    // Glide between shots (smootherstep), then breathe: a slow handheld drift.
    this.glide = Math.min(1, this.glide + dt / GLIDE);
    const k = smooth(this.glide);
    this.camPos.lerpVectors(this.from.pos, this.to.pos, k);
    this.camLook.lerpVectors(this.from.look, this.to.look, k);
    this.camFov = this.from.fov + (this.to.fov - this.from.fov) * k;
    const t = this.t;
    _p.copy(this.camPos);
    _p.x += Math.sin(t * 0.13) * 0.18;
    _p.y += Math.sin(t * 0.21) * 0.04;
    _p.z += Math.sin(t * 0.09 + 1.3) * 0.35;
    _t.copy(this.camLook);
    _t.x += Math.sin(t * 0.07) * 0.25;
    _t.y += Math.sin(t * 0.11 + 0.7) * 0.1;

    const cam = g.camera;
    if (!this.busy && Math.abs(cam.fov - this.camFov) > 0.01) { cam.fov = this.camFov; cam.updateProjectionMatrix(); }
    cam.position.copy(_p);
    _m.lookAt(_p, _t, _up);
    _q.setFromRotationMatrix(_m);
    cam.quaternion.copy(_q);
    cam.updateMatrixWorld();
    g.player.position.set(_p.x, _p.y - 1.75, _p.z);
    g.player.eyePos.copy(cam.position);
    g.player.lookDir.set(0, 0, -1).applyQuaternion(cam.quaternion);

    this.updateCar(dt);
  }
}
