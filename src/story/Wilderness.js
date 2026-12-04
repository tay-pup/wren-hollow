import * as THREE from 'three';
import { clamp } from '../core/rng.js';

// The woods take you (ENGINE.md §6.6). An out-of-bounds timer nobody sees:
// the longer and deeper you stay off safe ground, the closer the thing in the
// trees gets, until it takes you. No text, no warning UI, ever: only sound,
// the flashlight and the creature.
//
// Safe ground: shapes in `safe` (town circle by default; episodes add road
// corridors). Exposure 0..1 rises off safe ground (faster the deeper you are)
// and falls back slowly on safe ground. Stages fire 'wild:stage' on the bus.

const STAGES = [
  { at: 0.2, name: 'quiet' },     // the ambience thins, insects stop
  { at: 0.4, name: 'company' },   // a branch snaps behind you, knocks, a flashlight stutter
  { at: 0.6, name: 'watched' },   // it stands between the trees
  { at: 0.8, name: 'hunted' },    // dead air; footsteps pace yours; it comes closer
  { at: 1.0, name: 'taken' },     // the light dies; it comes from behind
];

const _p = new THREE.Vector3(), _q = new THREE.Vector3();

export class Wilderness {
  constructor(game) {
    this.game = game;
    this.enabled = true;
    this.hunterId = 'leaning_man';
    this.safe = [{ x: 0, z: 0, r: 330 }];
    this.highGround = 70;   // meters above the town floor where the hunt begins
    this.farLimit = 1400;   // or this far past the safe shapes, at any height
    this.exposure = 0;
    this.stage = 0;
    this.depth = 0;
    this.timer = 0;        // time until the next event of the current stage
    this.takenTime = 0;
    this.lastSafe = null;
    game.bus.on('player:respawn', () => this.reset());
    game.bus.on('game:new', () => this.reset());
    game.bus.on('game:continue', () => this.reset());
    game.bus.on('footstep', (e) => this.onFootstep(e));
  }

  // { x, z, r } circle or { ax, az, bx, bz, w } corridor (w = half-width).
  addSafe(shape) { this.safe.push(shape); return shape; }
  removeSafe(shape) { this.safe = this.safe.filter((s) => s !== shape); }

  // Meters outside the nearest safe shape (<= 0 when on safe ground).
  depthAt(x, z) {
    let best = Infinity;
    for (const s of this.safe) {
      let d;
      if (s.r !== undefined) d = Math.hypot(x - s.x, z - s.z) - s.r;
      else {
        const dx = s.bx - s.ax, dz = s.bz - s.az, len2 = dx * dx + dz * dz || 1;
        const t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / len2, 0, 1);
        d = Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) - s.w;
      }
      if (d < best) best = d;
    }
    return best;
  }

  reset() {
    this.exposure = 0;
    this.setStage(0);
    this.takenTime = 0;
    const fl = this.game.tools?.get('flashlight');
    if (fl) fl.suppressed = false;
    const h = this.hunter();
    if (h?.owner === 'wild') h.hide(20);
  }

  hunter() { return this.game.entities.get(this.hunterId); }

  setStage(n) {
    if (n === this.stage) return;
    const prev = this.stage;
    this.stage = n;
    this.timer = 2 + Math.random() * 4;
    this.game.bus.emit('wild:stage', { stage: n, name: n ? STAGES[n - 1].name : 'safe', prev });
  }

  update(dt) {
    const g = this.game;
    if (!this.enabled || g.state !== 'playing' || g.player.frozen || dt <= 0) return;
    const P = g.player.position;
    // The forest is free to explore. The hunt only starts once you climb into
    // the high country (or wander very far out): depth counts from there.
    const flat = this.depthAt(P.x, P.z);
    this.depth = flat <= 0 ? flat : Math.max(P.y - this.highGround, flat - this.farLimit);

    if (this.depth <= 0) {
      this.lastSafe = this.lastSafe ?? new THREE.Vector3();
      this.lastSafe.copy(P);
      // Back on safe ground: it stops at the tree line, and the dread drains.
      this.exposure = Math.max(0, this.exposure - dt / 60);
      this.takenTime = 0;
      if (this.stage >= 4) {
        const h = this.hunter();
        if (h?.owner === 'wild') h.hide(30);
        const fl = g.tools.get('flashlight');
        if (fl) fl.suppressed = false;
      }
    } else {
      // ~4-5 min at the tree line, ~1 min a kilometer out, seconds far beyond.
      let rate = (1 / 300) * (1 + this.depth / 250);
      if (this.depth > 1800) rate *= 1 + (this.depth - 1800) / 200;
      this.exposure = Math.min(1, this.exposure + rate * dt);
    }

    let n = 0;
    for (let i = 0; i < STAGES.length; i++) if (this.exposure >= STAGES[i].at - (this.stage > i ? 0.05 : 0)) n = i + 1;
    this.setStage(n);
    this.timer -= dt;
    if (this.depth > 0) this.act(dt);
  }

  // Per-stage events while off safe ground.
  act(dt) {
    const g = this.game, P = g.player.position, h = this.hunter();
    const fl = g.tools.get('flashlight');
    const free = h && (h.mode === 'dormant' || h.owner === 'wild');

    if (this.stage === 2 && this.timer <= 0) {
      this.timer = 14 + Math.random() * 16;
      this.soundAround(Math.random() < 0.6 ? 'creature.branch_snap' : 'creature.knock', 22, 45, true);
      if (Math.random() < 0.35) fl?.stutterFor(0.5);
    }

    if (this.stage === 3 && this.timer <= 0) {
      this.timer = 18 + Math.random() * 14;
      if (free && h.mode === 'dormant' && this.placeWatcher(h, 36, 50)) h.owner = 'wild';
      else this.soundAround('creature.branch_snap', 25, 40, true);
    }

    if (this.stage === 4 && this.timer <= 0) {
      this.timer = 12 + Math.random() * 10;
      if (free && h.mode === 'dormant') {
        const ok = Math.random() < 0.5 ? this.placeWatcher(h, 24, 36) : h.approachFromBehind(30);
        if (ok) h.owner = 'wild';
      }
      if (Math.random() < 0.4) fl?.stutterFor(0.9);
    }

    if (this.stage >= 5) {
      this.takenTime += dt;
      // The light goes first.
      if (fl && !fl.suppressed) {
        if (this.takenTime < 1.4) fl.stutterFor(0.2);
        else { fl.suppressed = true; g.bus.emit('wild:lightdies'); }
      }
      if (this.takenTime > 2.5 && free) {
        if (h.mode === 'dormant' || h.mode === 'watch' || h.mode === 'peek' || h.mode === 'flee') {
          if (h.mode !== 'dormant') h.hide(0);
          if (h.approachFromBehind(20)) { h.owner = 'wild'; h.lethal = true; h.setMode('chase'); }
        } else if (h.mode === 'approach' || h.mode === 'chase') {
          h.lethal = true;
          if (h.mode !== 'chase') h.setMode('chase');
        }
      }
      // If nothing can reach you (no hunter, nowhere dark to stand), the dark does.
      if (this.takenTime > 14) this.take();
    }
  }

  take() {
    this.takenTime = -1e9;
    this.game.bus.emit('player:caught', { by: 'woods' });
  }

  // Stand somewhere dark ahead-ish, between the trees.
  placeWatcher(h, minD, maxD) {
    const g = this.game, P = g.player.position, f = g.player.lookDir;
    const base = Math.atan2(f.x, f.z);
    for (let i = 0; i < 14; i++) {
      const a = base + (Math.random() - 0.5) * 1.5;
      const d = minD + Math.random() * (maxD - minD);
      _p.set(P.x + Math.sin(a) * d, 0, P.z + Math.cos(a) * d);
      _p.y = g.world.heightAt(_p.x, _p.z);
      if (this.depthAt(_p.x, _p.z) <= 0) continue;
      if (g.lights.lightAt(_q.copy(_p).setY(_p.y + 1.5)) > 0.03) continue;
      _q.copy(_p);
      g.world.colliders.resolve(_q, 0.5, 3);
      if (_q.distanceToSquared(_p) > 0.01) continue;
      h.appearAt(_p, 'watch');
      return true;
    }
    return false;
  }

  soundAround(id, minD, maxD, behind) {
    const g = this.game, P = g.player.position, f = g.player.lookDir;
    const a = Math.atan2(f.x, f.z) + (behind ? Math.PI : 0) + (Math.random() - 0.5) * 1.8;
    const d = minD + Math.random() * (maxD - minD);
    _p.set(P.x + Math.sin(a) * d, 0, P.z + Math.cos(a) * d);
    _p.y = g.world.heightAt(_p.x, _p.z) + 1;
    g.bus.emit('wild:sound', { id, position: _p.clone() });
  }

  // Hunted: something keeps pace a beat behind your own steps. It has no
  // footsteps (CAST.md §5), so what answers is ice creaking where it stands,
  // and now and then a branch giving way.
  onFootstep() {
    if (this.stage < 4 || this.depth <= 0) return;
    const r = Math.random();
    const id = r < 0.12 ? 'creature.branch_snap' : r < 0.55 ? 'stalker.step' : null;
    if (id) setTimeout(() => this.soundAround(id, 16, 26, true), 180 + Math.random() * 120);
  }
}
