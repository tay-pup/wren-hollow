// Dev mode (owner, 2026-12-06): a way around the game to explore it.
//
// F8 (a key browsers leave alone) asks for the code; typing tay_pup turns dev mode
// on, and from then on F8 toggles it in this browser. While it's on:
//   V   fly (no colliders; Space up, C down, Shift fast, wheel sets the speed)
//   T   time of day: night, dawn, day, dusk
//   G   weather: as the place has it, light snow, heavy snow, rain, clear
//   H   back to the house          N   next named place
//   M   expand the map (zoom, drag, click to teleport; M or Esc closes)
// A corner minimap and a line of where you are (street, coordinates) stay up.
// Nothing here is ever shown to players who don't know the code.

import { MiniMap } from './MiniMap.js';

const CODE = 'tay_pup';
const KEY = 'F8';
const STORE = 'wren.devmode';

const TIMES = ['night', 'dawn', 'day', 'dusk'];
// Partial atmosphere profiles laid over the place's own (content/atmospheres.js).
// moonDir is the sun's direction by day (x east, y up, z south). December at 43° N:
// it rises in the south-east, gets 23° up at noon and sets in the south-west.
const TIME = {
  night: null,
  dawn: {
    fogColor: '#6e6a72', fogDensity: 0.01, skyTop: '#3c4a66', skyHorizon: '#c49c88', cloudColor: '#8a7a80',
    stars: 0, moonColor: '#c48a66', moonDir: [0.72, 0.1, 0.68], skyAmbient: '#3e4860', groundAmbient: '#2a2a32', exposure: 1.0,
  },
  day: {
    fogColor: '#a9afb8', fogDensity: 0.005, haze: 0.0003, skyTop: '#7f8ea4', skyHorizon: '#c1c7cf', cloudColor: '#a9afb7',
    clouds: 0.9, stars: 0, moonColor: '#a8a49c', moonDir: [0.1, 0.4, 0.91], skyAmbient: '#8a93a2', groundAmbient: '#5e6066',
    exposure: 0.85, bloom: 0.2,
  },
  dusk: {
    fogColor: '#4a4a5a', fogDensity: 0.012, skyTop: '#1e2846', skyHorizon: '#9a6a6e', cloudColor: '#4e4250',
    stars: 0.05, moonColor: '#7a5a60', moonDir: [-0.74, 0.06, 0.67], skyAmbient: '#262c42', groundAmbient: '#16171e', exposure: 1.05,
  },
};
const WEATHERS = ['place', 'light snow', 'heavy snow', 'rain', 'clear'];
const WEATHER = {
  place: null,
  'light snow': { weather: 'snow', weatherAmount: 0.3 },
  'heavy snow': { weather: 'snow', weatherAmount: 0.95, fogDensity: 0.03 },
  rain: { weather: 'rain', weatherAmount: 0.7 },
  clear: { weather: 'none', weatherAmount: 0 },
};

export class DevMode {
  constructor(game) {
    this.game = game;
    game.devMode = this;
    this.unlocked = (() => { try { return localStorage.getItem(STORE) === '1'; } catch { return false; } })();
    this.active = false;
    this.entry = null;              // the typed code while asking for it
    this.time = 0;
    this.weather = 0;
    this.placeIndex = -1;
    this.baseId = null;             // the place's own atmosphere under the dev override
    this.prevFrozen = false;

    this.panel = document.createElement('div');
    this.panel.className = 'devpanel';
    this.ask = document.createElement('div');
    this.ask.className = 'devask';
    game.uiRoot.append(this.panel, this.ask);
    this.minimap = new MiniMap(game);
    this.panelTimer = 0;

    // Capture phase: while the code is being typed, its keys never reach the game.
    window.addEventListener('keydown', (e) => this.onKey(e), { capture: true });
  }

  onKey(e) {
    if (e.code === KEY) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (this.unlocked) this.setActive(!this.active);
      else this.openEntry();
      return;
    }
    if (this.entry !== null) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Escape') return this.closeEntry();
      if (e.key === 'Backspace') this.entry = this.entry.slice(0, -1);
      else if (e.key.length === 1) this.entry += e.key;
      if (this.entry === CODE || e.key === 'Enter') {
        const ok = this.entry === CODE;
        this.closeEntry();
        if (ok) {
          this.unlocked = true;
          try { localStorage.setItem(STORE, '1'); } catch { /* storage blocked: this session only */ }
          this.setActive(true);
        }
        return;
      }
      this.ask.textContent = '• '.repeat(this.entry.length) || ' ';
      return;
    }
    // Esc closes the big map instead of pausing the game.
    if (this.active && this.minimap.expanded && e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.toggleMap();
    }
  }

  openEntry() {
    this.entry = '';
    this.ask.textContent = ' ';
    this.ask.classList.add('on');
    this.prevFrozen = this.game.player.frozen;
    this.game.player.frozen = true;
  }

  closeEntry() {
    this.entry = null;
    this.ask.classList.remove('on');
    this.game.player.frozen = this.prevFrozen;
  }

  setActive(on) {
    this.active = on;
    this.panel.classList.toggle('on', on);
    this.minimap.setShown(on);
    if (!on) {
      if (this.minimap.expanded) this.toggleMap();
      this.game.player.fly = false;
      this.time = 0; this.weather = 0;
      this.applySky();
    }
  }

  // ---- the controls ------------------------------------------------------------------
  update(dt) {
    if (!this.active) return;
    const g = this.game, keys = g.input.pressedKeys, pl = g.player;
    const playing = g.state === 'playing';
    if (playing && !this.minimap.expanded) {
      if (keys.has('KeyV')) { pl.fly = !pl.fly; pl.velocity.set(0, 0, 0); }
      if (keys.has('KeyH')) this.goto(g.world.spawnPoint.x, g.world.spawnPoint.z);
      if (keys.has('KeyN') && this.minimap.places?.length) {
        this.placeIndex = (this.placeIndex + 1) % this.minimap.places.length;
        const p = this.minimap.places[this.placeIndex];
        this.goto(p.x, p.z);
      }
    }
    if (keys.has('KeyT')) { this.time = (this.time + 1) % TIMES.length; this.applySky(); }
    if (keys.has('KeyG')) { this.weather = (this.weather + 1) % WEATHERS.length; this.applySky(); }
    if (keys.has('KeyM') && playing) this.toggleMap();
    // a zone change under an override: lay the override over the new place
    const want = g.world.zones.wanted;
    if (this.game.renderer.atmosphere.override && want && want !== this.baseId) this.applySky();

    this.minimap.update(dt);
    this.panelTimer -= dt;
    if (this.panelTimer <= 0) {
      this.panelTimer = 0.25;
      this.panel.textContent = [
        'DEV MODE                F8 off',
        `V  fly        ${pl.fly ? `on  ${pl.flySpeed.toFixed(0)} m/s (wheel)` : 'off'}`,
        `T  time       ${TIMES[this.time]}`,
        `G  weather    ${WEATHERS[this.weather]}`,
        `H  home   N  next place${this.placeIndex >= 0 ? `: ${this.minimap.places[this.placeIndex].name}` : ''}`,
        'M  map (click to teleport)',
      ].join('\n');
    }
  }

  // Time and weather laid over the place's own atmosphere, blended in over 3 s.
  // While it's on, the zones leave the sky alone (atmosphere.override).
  applySky() {
    const atmo = this.game.renderer.atmosphere;
    this.baseId = this.game.world.zones.wanted || (atmo.targetId !== 'dev_mix' ? atmo.targetId : this.baseId);
    if (!this.time && !this.weather) {
      atmo.override = null;
      if (atmo.targetId === 'dev_mix' && this.baseId) atmo.set(this.baseId, 3);
      return;
    }
    atmo.override = 'dev_mix';
    const base = atmo.profiles.get(this.baseId) || {};
    atmo.define('dev_mix', { ...base, ...(TIME[TIMES[this.time]] || {}), ...(WEATHER[WEATHERS[this.weather]] || {}) });
    atmo.set('dev_mix', 3);
  }

  toggleMap() {
    const g = this.game, open = !this.minimap.expanded;
    this.minimap.setExpanded(open);
    if (open) {
      this.prevFrozen = g.player.frozen;
      g.player.frozen = true;
      g.devHoldLock = true;           // releasing the mouse for the map doesn't pause
      g.input.unlock();
    } else {
      g.player.frozen = this.prevFrozen;
      g.input.lock();
      queueMicrotask(() => { g.devHoldLock = false; });
    }
  }

  // Teleport: on the ground, or 40 m up when flying.
  goto(x, z) {
    const pl = this.game.player, w = this.game.world;
    const ground = w.groundAt ? w.groundAt(x, z, 1e4) : w.heightAt(x, z);
    pl.position.set(x, pl.fly ? ground + 40 : ground + 0.05, z);
    pl.velocity.set(0, 0, 0);
  }

  teleport(x, z) {
    this.goto(x, z);
    if (this.minimap.expanded) this.toggleMap();
  }
}
