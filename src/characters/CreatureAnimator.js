import * as THREE from 'three';
import { clamp, damp } from '../core/rng.js';

// Plays the creature's baked clips (tools/creature/clips.py) and fits them to
// the ground it is actually on.
//
// Same public fields as Animator (speed, lean, leanSide, reach, lookYaw) so
// LeaningMan can drive either. Locomotion blends idle -> walk -> run (or
// crawl, with `gait = 'crawl'`) by speed, each cycle time-scaled to its own
// stride so the feet don't skate, and phase-matched across the blend.
// play(name) layers a one-shot (scares, the tear, the jump) over the base and
// fades back when it ends; root-motion clips report how far they carried it in
// `rootDelta` (the entity moves itself).
//
// Ground fitting, every frame after the mixer: each foot (and each hand while
// it's low, crawling) is moved onto world.groundAt under it with a two-bone IK,
// the hips drop for the lower foot, and planted feet tilt to the slope.
// Clips are authored on flat ground, so on flat ground this changes nothing.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
const _n = new THREE.Vector3(), _ax = new THREE.Vector3(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _pqi = new THREE.Quaternion();
const _bp = new THREE.Vector3(), _cp = new THREE.Vector3(), _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class CreatureAnimator {
  constructor(model, game) {
    this.game = game;
    this.model = model;
    this.root = model.object;
    this.mixer = new THREE.AnimationMixer(model.rigRoot);
    this.meta = model.meta;
    this.speed = 0;
    this.lean = 0;
    this.leanSide = 1;
    this.reach = 0;
    this.lookYaw = 0;             // unused here (Animator's field); see lookTarget
    this.lookTarget = null;       // a world point to look at (the player's eyes), or null
    this.look = { yaw: 0, pitch: 0, w: 0 };
    this.gait = 'walk';           // 'walk' or 'crawl'
    this.idle = 'idle_hunch';     // or 'idle_stand'
    this.groundFit = 1;           // 0 = off (lowest tier)
    this.rootDelta = new THREE.Vector3();
    this.s = { speed: 0, lean: 0, reach: 0, crawl: 0, idleStand: 0 };
    this.actions = {};
    for (const clip of model.clips) {
      const act = this.mixer.clipAction(clip);
      const m = this.meta[clip.name] || {};
      if (m.loop) act.setLoop(THREE.LoopRepeat, Infinity);
      else { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
      act.enabled = true;
      act.weight = 0;
      this.actions[clip.name] = act;
    }
    this.base = ['idle_hunch', 'idle_stand', 'walk', 'run', 'crawl', 'lean_L', 'lean_R'].filter((n) => this.actions[n]);
    for (const n of this.base) this.actions[n].play();
    if (this.actions.reach) { this.actions.reach.play(); this.actions.reach.paused = true; }
    this.shot = null;              // the playing one-shot
    this.shotFade = 0;
    this.onShotEnd = null;
    this.rootTrack = model.rootMotion || {};
    this.prevRoot = new THREE.Vector3();
    // The root bone's rest position in the model's own space (x/z = ground plane).
    this.root.updateMatrixWorld(true);
    this.rootRestLocal = model.bones.root ? this.root.worldToLocal(model.bones.root.getWorldPosition(new THREE.Vector3())) : new THREE.Vector3();
    this.bones = model.bones;
    this.limbs = [
      { a: 'thighR', b: 'shinR', c: 'footR', foot: true },
      { a: 'thighL', b: 'shinL', c: 'footL', foot: true },
      { a: 'upperarmR', b: 'forearmR', c: 'handR', foot: false },
      { a: 'upperarmL', b: 'forearmL', c: 'handL', foot: false },
    ].filter((l) => this.bones[l.a] && this.bones[l.b] && this.bones[l.c]);
    this.restAnkle = model.restAnkle ?? 0.095;
    this.hipDrop = 0;
    this.pitch = 0;
    this.steep = false;               // on a steep bank: down on all fours, whatever the gait
    this.footOffset = [0, 0, 0, 0];
    this.contact = [1, 1, 0, 0];
    this.lift = [0, 0, 0, 0];         // each limb's height in the clip, before fitting
    // Root motion and ground fitting edit these bones after the mixer. The
    // mixer only writes a bone when its animated value changes, so an edit
    // would stick (and stack) through a held pose: keep what the mixer left
    // each frame and put it back before the next.
    this.fitted = [];
    const keep = (b) => b && this.fitted.push({ b, p: b.position.clone(), q: b.quaternion.clone() });
    keep(this.bones.root);
    keep(this.bones.pelvis);
    keep(this.bones.neck0); keep(this.bones.neck1); keep(this.bones.head);
    for (const l of this.limbs) { keep(this.bones[l.a]); keep(this.bones[l.b]); keep(this.bones[l.c]); }
  }

  // One-shot: crossfade in, play once, fade back to the base. Returns the duration.
  play(name, { fade = 0.12, onEnd = null, speed = 1 } = {}) {
    const act = this.actions[name];
    if (!act) return 0;
    if (this.shot && this.shot !== act) this.shot.fadeOut(fade);
    act.reset();
    act.setEffectiveTimeScale(speed);
    act.setEffectiveWeight(1);
    act.fadeIn(fade);
    act.play();
    this.shot = act;
    this.onShotEnd = onEnd;
    return act.getClip().duration / speed;
  }

  stop(fade = 0.2) {
    if (this.shot) this.shot.fadeOut(fade);
    this.shot = null;
  }

  get busy() { return !!this.shot; }

  update(dt) {
    const S = this.s, A = this.actions, M = this.meta;
    S.speed = damp(S.speed, this.speed, 4, dt);
    S.lean = damp(S.lean, this.lean, 3, dt);
    S.reach = damp(S.reach, this.reach, 4, dt);
    S.crawl = damp(S.crawl, this.gait === 'crawl' || (this.steep && this.speed > 0.3) ? 1 : 0, this.steep ? 6 : 3, dt);
    S.idleStand = damp(S.idleStand, this.idle === 'idle_stand' ? 1 : 0, 1.5, dt);

    // Base locomotion weights.
    const v = S.speed;
    const walkV = M.walk?.speed || 0.8, runV = M.run?.speed || 6, crawlV = M.crawl?.speed || 2.2;
    const moving = clamp(v / Math.max(walkV * 0.6, 0.2), 0, 1);
    const runW = clamp((v - walkV * 2.2) / (walkV * 2.2), 0, 1) * (1 - S.crawl);
    const w = {
      idle_hunch: (1 - moving) * (1 - S.idleStand),
      idle_stand: (1 - moving) * S.idleStand,
      walk: moving * (1 - runW) * (1 - S.crawl),
      run: moving * runW,
      crawl: moving * S.crawl,
    };
    // Leaning round a corner replaces the idle while still.
    const lw = S.lean * (1 - moving);
    w.lean_L = this.leanSide > 0 ? lw : 0;
    w.lean_R = this.leanSide > 0 ? 0 : lw;
    w.idle_hunch *= 1 - lw; w.idle_stand *= 1 - lw;
    // One-shot on top: the base fades under it.
    let shotW = 0;
    if (this.shot) {
      shotW = this.shot.getEffectiveWeight();
      const clip = this.shot.getClip();
      if (!this.shot.isRunning() && this.shot.time >= clip.duration - 1e-3) {
        this.shot.fadeOut(0.25);
        const cb = this.onShotEnd;
        this.shot = null; this.onShotEnd = null;
        if (cb) cb();
      }
    }
    for (const n of this.base) A[n].setEffectiveWeight((w[n] || 0) * (1 - shotW));
    // Time scales: stride-matched, and the gait cycles stay in phase.
    if (A.walk) A.walk.setEffectiveTimeScale(clamp(v / walkV, 0.45, 2.4));
    if (A.run) A.run.setEffectiveTimeScale(clamp(v / runV, 0.6, 1.5));
    if (A.crawl) A.crawl.setEffectiveTimeScale(clamp(v / crawlV, 0.5, 2.6));
    if (A.walk && A.run && w.run > 0 && w.walk > 0) {
      const ph = A.walk.time / A.walk.getClip().duration;
      A.run.time = ph * A.run.getClip().duration;
    }
    if (A.reach && this.shot !== A.reach) {
      A.reach.setEffectiveWeight(S.reach * (1 - shotW));
      A.reach.time = A.reach.getClip().duration * 0.62;
    }

    for (const r of this.fitted) { r.b.position.copy(r.p); r.b.quaternion.copy(r.q); }
    this.mixer.update(dt);
    for (const r of this.fitted) { r.p.copy(r.b.position); r.q.copy(r.b.quaternion); }
    this.takeRootMotion();
    this.root.updateMatrixWorld(true);
    if (this.groundFit > 0) this.fitGround(dt);
    this.lookAround(dt, shotW);
  }

  // Root-motion clips carry the creature: the root bone's travel over the
  // ground (measured in the model's space, whatever the bone's own axes) is
  // reported in rootDelta and taken off the skeleton, so the entity moves
  // instead. It's always taken off (a clip fading out would otherwise slide
  // him back), but only counted while a root-motion clip is playing.
  takeRootMotion() {
    this.rootDelta.set(0, 0, 0);
    const rb = this.bones.root;
    if (!rb) return;
    this.root.updateMatrixWorld(true);
    this.root.worldToLocal(rb.getWorldPosition(_a));
    const hx = _a.x - this.rootRestLocal.x, hz = _a.z - this.rootRestLocal.z;
    const clip = this.shot?.getClip();
    if (clip && this.meta[clip.name]?.root_motion) {
      this.rootDelta.set(hx - this.prevRoot.x, 0, hz - this.prevRoot.z);
      // model space -> world (the model's yaw and scale)
      this.rootDelta.applyQuaternion(this.root.getWorldQuaternion(_q)).multiplyScalar(this.model.scale);
    }
    this.prevRoot.set(hx, 0, hz);
    if (Math.abs(hx) + Math.abs(hz) < 1e-5) return;
    // Take the offset back off, in the root's parent space.
    _t.set(hx, 0, hz).applyQuaternion(this.root.getWorldQuaternion(_q));
    rb.parent.getWorldQuaternion(_pq).invert();
    _t.applyQuaternion(_pq).divideScalar(rb.parent.getWorldScale(_v1).x);
    rb.position.sub(_t);
    rb.updateMatrixWorld(true);
  }

  // Every limb ends at its clip height above the ground under it. Heights
  // are read before anything moves; the body then tips with the slope, the
  // hips drop for the lowest foot, and each limb is reached to its target.
  fitGround(dt) {
    const world = this.game.world, B = this.bones, sc = this.model.scale;
    const base = this.root.getWorldPosition(_c).y;
    const feetY = base + 0.6;
    const n = this.limbs.length;
    for (let i = 0; i < n; i++) this.lift[i] = B[this.limbs[i].c].getWorldPosition(_a).y - base;
    this.slopePitch(dt, base, feetY);
    // Ground offsets under each limb, where it is now. Fast smoothing: at a
    // run on a steep slope the ground under a foot moves metres a second.
    let need = 0;
    for (let i = 0; i < n; i++) {
      const L = this.limbs[i];
      B[L.c].getWorldPosition(_a);
      const g = clamp(world.groundAt(_a.x, _a.z, feetY) - base, -1.2, 1.2);
      this.footOffset[i] = damp(this.footOffset[i], g, L.foot ? 40 : 30, dt);
      if (L.foot) need = Math.min(need, base + this.lift[i] + this.footOffset[i] - _a.y);
    }
    // Drop the hips for the lowest foot, so the leg can reach it.
    this.hipDrop = damp(this.hipDrop, need, 24, dt);
    if (B.pelvis && Math.abs(this.hipDrop) > 1e-4) {
      B.pelvis.parent.getWorldQuaternion(_pq).invert();
      _t.set(0, this.hipDrop, 0).applyQuaternion(_pq).divideScalar(B.pelvis.parent.getWorldScale(_v1).x);
      B.pelvis.position.add(_t);
      B.pelvis.updateMatrixWorld(true);
    }
    for (let i = 0; i < n; i++) {
      const L = this.limbs[i];
      B[L.c].getWorldPosition(_t);
      const ground = base + this.footOffset[i];
      let y;
      if (L.foot) y = ground + this.lift[i];
      else {
        // Hands: down at the ground (crawling, landing) they follow it;
        // hanging, they're only pushed out if the slope would bury them.
        const h = this.lift[i] - 0.03 * sc;
        const contact = clamp(1 - (h - 0.05) / 0.2, 0, 1);
        this.contact[i] = contact;
        const clear = Math.max(_t.y, ground + 0.07 * sc);
        y = (ground + this.lift[i]) * contact + clear * (1 - contact);
        // A swinging hand that would go deep into a rising slope is drawn back
        // in toward the shoulder too, not only up: it can't reach that far up.
        const push = (y - _t.y) * (1 - contact);
        if (push > 0.12) {
          B[L.a].getWorldPosition(_v2);
          const k = clamp((push - 0.12) / 0.7, 0, 0.65);
          _t.x += (_v2.x - _t.x) * k;
          _t.z += (_v2.z - _t.z) * k;
        }
      }
      const want = y - _t.y;
      if (Math.abs(want) > 1e-3) {
        _t.y = y;
        this.ik(B[L.a], B[L.b], B[L.c], _t);
      }
      if (L.foot) this.tiltFoot(B[L.c], dt);
    }
  }

  // The head turns to what it's watching, the turn shared down the neck
  // (neck0 a quarter, neck1 a third, the head the rest), within about what a
  // person's neck allows: 75° either way, 40° up, 50° down. Scripted clips
  // (the head turn, the tear) have the head to themselves.
  lookAround(dt, shotW) {
    const B = this.bones, L = this.look;
    if (!B.head || !B.neck0 || !B.neck1) return;
    let yaw = 0, pitch = 0, w = 0;
    if (this.lookTarget) {
      B.head.getWorldPosition(_a);
      _v1.subVectors(this.lookTarget, _a);
      this.root.getWorldQuaternion(_q);
      _v1.applyQuaternion(_pqi.copy(_q).invert());              // into the model's frame (faces +z)
      yaw = Math.atan2(_v1.x, _v1.z);
      pitch = Math.atan2(_v1.y, Math.hypot(_v1.x, _v1.z));
      w = Math.abs(yaw) > 2.4 ? 0 : 1;                           // right behind it: don't try
      yaw = clamp(yaw, -1.31, 1.31);
      pitch = clamp(pitch, -0.87, 0.7);
    }
    w *= 1 - shotW;
    // Fast enough to snap round at a noise, never instant.
    L.yaw = damp(L.yaw, yaw * w, 5, dt);
    L.pitch = damp(L.pitch, pitch * w, 5, dt);
    if (Math.abs(L.yaw) + Math.abs(L.pitch) < 1e-3) return;
    this.root.getWorldQuaternion(_q);
    const parts = [[B.neck0, 0.25], [B.neck1, 0.33], [B.head, 0.42]];
    for (const [bone, k] of parts) {
      _ax.set(0, 1, 0).applyQuaternion(_q);                      // the body's up
      _q2.setFromAxisAngle(_ax, L.yaw * k);
      this.applyWorldRot(bone, _q2);
    }
    for (const [bone, k] of parts) {
      // pitch about the body's left-right axis, turned with the yaw
      _ax.set(Math.cos(L.yaw), 0, -Math.sin(L.yaw)).applyQuaternion(_q);
      _q2.setFromAxisAngle(_ax, -L.pitch * k);
      this.applyWorldRot(bone, _q2);
    }
  }

  // On a slope the whole body tips with the ground, pivoting where it stands:
  // nearly all the way on all fours (so the hands reach the hill ahead), only a
  // lean into it upright. The legs and arms fit the rest.
  slopePitch(dt, base, feetY) {
    const rb = this.bones.root;
    if (!rb) return;
    const world = this.game.world;
    this.root.getWorldQuaternion(_q);
    _v1.set(0, 0, 1).applyQuaternion(_q);                     // facing
    const c = this.root.getWorldPosition(_t), d = 0.7;
    const hf = world.groundAt(c.x + _v1.x * d, c.z + _v1.z * d, feetY);
    const hb = world.groundAt(c.x - _v1.x * d, c.z - _v1.z * d, feetY);
    const hr = world.groundAt(c.x + _v1.z * d, c.z - _v1.x * d, feetY);
    const hl = world.groundAt(c.x - _v1.z * d, c.z + _v1.x * d, feetY);
    // Climbing a bank, or running along one: too steep to stay upright.
    const climb = Math.max((hf - hb) / (2 * d), Math.abs(hr - hl) / (2 * d) * 0.8);
    this.steep = climb > (this.steep ? 0.36 : 0.45);
    const k = 0.3 + 0.62 * this.s.crawl;
    const want = -Math.atan(clamp((hf - hb) / (2 * d), -1.5, 1.5)) * k;
    this.pitch = damp(this.pitch, this.shot ? 0 : want, 6, dt);
    if (Math.abs(this.pitch) < 1e-3) return;
    _ax.set(1, 0, 0).applyQuaternion(_q);                     // the model's right
    _q2.setFromAxisAngle(_ax, this.pitch);
    this.applyWorldRot(rb, _q2);
  }

  // Two-bone IK in world space: move c (the end) to target by bending a and b.
  ik(a, b, c, target) {
    const A = a.getWorldPosition(_a), Bp = b.getWorldPosition(_bp), C = c.getWorldPosition(_cp);
    const la = A.distanceTo(Bp), lb = Bp.distanceTo(C);
    const dist = clamp(A.distanceTo(target), Math.abs(la - lb) + 1e-3, la + lb - 1e-3);
    // 1) bend the middle joint to the right angle
    _d1.subVectors(Bp, A).normalize();
    _d2.subVectors(C, Bp).normalize();
    const cur = _d1.angleTo(_d2);
    const want = Math.PI - Math.acos(clamp((la * la + lb * lb - dist * dist) / (2 * la * lb), -1, 1));
    _ax.crossVectors(_d1, _d2);
    if (_ax.lengthSq() < 1e-10) _ax.set(1, 0, 0).applyQuaternion(a.getWorldQuaternion(_q));
    _ax.normalize();
    this.rotateWorld(b, _ax, want - cur);
    // 2) swing the whole limb to point at the target
    c.getWorldPosition(_v2);
    a.getWorldPosition(_a);
    _v1.subVectors(_v2, _a).normalize();
    _n.subVectors(target, _a).normalize();
    _q.setFromUnitVectors(_v1, _n);
    this.applyWorldRot(a, _q);
  }

  rotateWorld(bone, axis, angle) {
    if (Math.abs(angle) < 1e-5) return;
    _q2.setFromAxisAngle(axis, angle);
    this.applyWorldRot(bone, _q2);
  }

  // Pre-multiply a world-space rotation onto a bone, in its parent's frame.
  applyWorldRot(bone, qWorld) {
    bone.parent.getWorldQuaternion(_pq);
    _pqi.copy(_pq).invert().multiply(qWorld).multiply(_pq);
    bone.quaternion.premultiply(_pqi);
    bone.updateMatrixWorld(true);
  }

  // Planted feet lie on the slope.
  tiltFoot(foot, dt) {
    const world = this.game.world;
    foot.getWorldPosition(_a);
    const e = 0.25, y0 = _a.y + 0.6;
    const hx1 = world.groundAt(_a.x + e, _a.z, y0), hx0 = world.groundAt(_a.x - e, _a.z, y0);
    const hz1 = world.groundAt(_a.x, _a.z + e, y0), hz0 = world.groundAt(_a.x, _a.z - e, y0);
    _n.set(hx0 - hx1, 2 * e, hz0 - hz1).normalize();
    if (_n.y > 0.999) return;
    _q.setFromUnitVectors(UP, _n);
    this.applyWorldRot(foot, _q);
  }
}
