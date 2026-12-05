// Creature showcase (C1) on the showcase clock. Showcase director: evaluated once in the page, then window.__dir(frame, fps)
// is called before every captured frame. It owns the game clock (one tick per
// frame, exactly 1/fps), scripts the player, and logs every sound for the mix.
(() => {
  const g = window.wren;
  const THREE_V = g.player.position.constructor;
  const v3 = (x, y, z) => new THREE_V(x, y, z);

  // ---- clock: the game ticks only when we say so ---------------------------
  const queue = [];
  window.__realRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
  let fakeNow = 0;
  function tick(fps) {
    fakeNow = (g.lastNow || 0) + 1000 / fps;
    const cbs = queue.splice(0);
    for (const cb of cbs) cb(fakeNow);
  }

  // ---- page clock: timers, now() and CSS animations follow OUR time ----------
  // (No virtual time: the browser paints normally between frames, so
  // screenshots never wait on a paused compositor.)
  let vt = 0;                                 // ms since the director started
  const realPerfNow = performance.now.bind(performance), perf0 = realPerfNow();
  const realDateNow = Date.now, date0 = realDateNow();
  performance.now = () => perf0 + vt;
  Date.now = () => date0 + vt;
  const timers = new Map(); let tid = 1e6;
  window.setTimeout = (fn, ms = 0, ...args) => { const id = tid++; timers.set(id, { due: vt + Math.max(0, +ms || 0), fn, args }); return id; };
  window.clearTimeout = (id) => { timers.delete(id); };
  window.setInterval = (fn, ms = 0, ...args) => { const id = tid++; const t = { due: vt + Math.max(1, +ms || 0), fn, args, every: Math.max(1, +ms || 0) }; timers.set(id, t); return id; };
  window.clearInterval = window.clearTimeout;
  function runTimers() {
    for (let guard = 0; guard < 1000; guard++) {
      let next = null, nid = null;
      for (const [id, t] of timers) if (t.due <= vt && (!next || t.due < next.due)) { next = t; nid = id; }
      if (!next) break;
      if (next.every) next.due += next.every; else timers.delete(nid);
      try { typeof next.fn === 'function' ? next.fn(...next.args) : 0; } catch (e) { console.error('timer', e.message); }
    }
  }
  function syncAnimations() {
    for (const a of document.getAnimations()) {
      if (a.__t0 === undefined) { a.__t0 = vt - (a.currentTime || 0); a.pause(); }
      a.currentTime = vt - a.__t0;
    }
  }

  // ---- sound log ------------------------------------------------------------
  const log = window.__audioLog = [];
  const A = g.audio;
  const cam = () => g.camera;
  function spatial(def, opts) {
    const pos = opts.follow || opts.position;
    if (!pos) return { gain: 1, pan: 0 };
    const c = cam(); c.updateMatrixWorld();
    const cp = new THREE_V().setFromMatrixPosition(c.matrixWorld);
    const d = cp.distanceTo(pos), ref = def.refDistance ?? 3, roll = def.rolloff ?? 1.2;
    const gain = ref / (ref + roll * (Math.max(d, ref) - ref));
    const right = new THREE_V(1, 0, 0).applyQuaternion(c.quaternion);
    const dir = pos.clone().sub(cp).normalize();
    return { gain, pan: Math.max(-1, Math.min(1, dir.dot(right))) };
  }
  let pick = 1;
  const origPlay = A.play.bind(A);
  A.play = function (id, opts = {}) {
    const def = A.defs[id];
    const h = origPlay(id, opts);
    if (def && !A.__inLoop) {
      const file = def.files[(pick++ * 7) % def.files.length];
      const sp = spatial(def, opts);
      const [p0, p1] = def.pitch || [1, 1];
      const e = { t: g.__showT, kind: 'one', id, file, gain: (def.volume ?? 1) * (opts.volume ?? 1) * sp.gain, pan: sp.pan,
        loop: !!(opts.loop ?? def.loop), fadeIn: opts.fadeIn || 0, rate: (opts.pitch ?? 1) * (p0 + p1) / 2, bus: opts.bus || def.bus || 'sfx', stop: null };
      log.push(e);
      Promise.resolve(h).then((hh) => { if (hh) { const s = hh.stop; hh.stop = (f = 0.2) => { e.stop = g.__showT; e.stopFade = f; s(f); }; } });
    }
    return h;
  };
  const origSetLoop = A.setLoop.bind(A);
  A.setLoop = function (name, id, o = {}) {
    log.push({ t: g.__showT, kind: 'loop', name, id: id || null, file: id && A.defs[id] ? A.defs[id].files[0] : null, gain: id && A.defs[id] ? (A.defs[id].volume ?? 1) * (o.volume ?? 1) : 0, fade: o.fade ?? 2, bus: id && A.defs[id] ? (A.defs[id].bus || 'sfx') : null });
    A.__inLoop = true;
    const r = origSetLoop(name, id, o);
    A.__inLoop = false;
    return r;
  };

  // ---- helpers ----------------------------------------------------------------
  const key = (code, type = 'keydown') => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  const hold = (code, on) => { if (on) g.input.keys.add(code); else g.input.keys.delete(code); };
  const P = () => g.player;
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const angDamp = (a, b, k, dt) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * (1 - Math.exp(-k * dt)); };
  const yawTo = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
  const pitchTo = (from, to) => Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z));
  const prologue = () => g.quests.active.get('prologue');
  const jump = (stepId) => {
    const q = prologue(); if (!q) return;
    const idx = q.def.steps.findIndex((s) => s.id === stepId);
    for (let i = q.step + 1; i < idx; i++) q.def.steps[i].replay?.(g, q);
    g.quests.enter(q, idx);
  };
  const place = (p, yaw, pitch = -0.05) => { P().spawn ? P().spawn(p, yaw) : P().position.copy(p); P().yaw = yaw; P().pitch = pitch; };
  const flash = (on) => { const f = g.tools.get('flashlight'); if (f) { g.tools.equip('flashlight'); f.toggle(on); } };

  // ---- the shot list: the creature, in the game ---------------------------
  // The creature is driven directly (the entity stays dormant so its AI
  // doesn't interfere); cuts between setups go through black.
  let phase = 0, pt = 0, frameT = 0;
  const L = {};
  const lm = () => g.entities.get('leaning_man');
  const W = g.world;
  function stage(dist, side = 0) {
    // the creature dist metres ahead of the player, side metres to the right
    const p = P().position, y = L.yaw;
    const f = v3(-Math.sin(y), 0, -Math.cos(y)), r = v3(Math.cos(y), 0, -Math.sin(y));
    const q = p.clone().addScaledVector(f, dist).addScaledVector(r, side);
    q.y = W.heightAt(q.x, q.z);
    return q;
  }
  function drive(dt, speed = 0, dir = null) {
    const m = lm(), a = m.anim;
    if (dir && speed) { m.position.addScaledVector(dir, speed * dt); m.position.y = W.heightAt(m.position.x, m.position.z); }
    a.speed = speed;
    m.creatureState(dt, speed);
    a.update(dt);
    m.applyRootMotion();
    m.object.position.copy(m.position);
    m.object.rotation.y = m.yaw;
  }
  function aim(dt, k = 2.5, h = 1.5) {
    const m = lm(); const eye = P().position.clone().setY(P().position.y + 1.6);
    const c = m.position.clone().setY(m.position.y + h);
    P().yaw = angDamp(P().yaw, yawTo(eye, c), k, dt); P().pitch = damp(P().pitch, pitchTo(eye, c), k, dt);
  }
  function face(m) { m.yaw = Math.atan2(P().position.x - m.position.x, P().position.z - m.position.z); }
  function show(pos, opts = {}) {
    const m = lm(); m.setMode('dormant'); m.hunting = false;
    m.position.copy(pos); face(m); m.object.visible = true;
    Object.assign(m.anim, { gait: 'walk', idle: 'idle_hunch', lean: 0, reach: 0 }, opts);
    m.anim.stop(0);
  }
  const phases = [
    { dur: 1.5, enter() { key('Space'); } },
    { until: () => g.state === 'playing' && pt > 2 && lm()?.creature, max: 60, enter() { g.titleScreen.begin(true, undefined); } },
    // Find a dark, open, level stretch near home and stand in it, light on.
    { dur: 1, enter() {
        g.dialogue.finishCurrent?.(false);
        // After the blackout: the street is dark. Light in hand.
        g.tools.give('flashlight'); jump('welfare');
        const ck = prologue().def.steps.find((s) => s.id === 'welfare').checkpoint(g); place(ck.position, ck.yaw);
        g.dialogue.finishCurrent?.(false);
        const H = P().position.clone(); let best = null;
        for (let r = 10; r <= 200 && !best; r += 10) for (let a = 0; a < Math.PI * 2 && !best; a += Math.PI / 18) {
          const x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r, h = W.heightAt(x, z);
          if (g.lights.lightAt(v3(x, h + 1.5, z)) > 0.02) continue;
          let flat = true;
          for (let k = 2; k <= 16; k += 2) { const xx = x + Math.cos(a) * k, zz = z + Math.sin(a) * k; if (Math.abs(W.heightAt(xx, zz) - h) > 1.2 || W.colliders.blocked(x, z, xx, zz, 1)) flat = false; }
          if (flat) best = { x, z, h, a };
        }
        if (!best) { const p = P().position; best = { x: p.x, z: p.z, h: p.y, a: 0 }; }
        const p = v3(best.x, best.h, best.z);
        L.yaw = Math.atan2(-Math.cos(best.a), -Math.sin(best.a));   // looking along a
        place(p, L.yaw, -0.08); flash(true);
        show(stage(7.5)); } },
    // 1. Hunched in the dark, ten metres out; the head turns all the way round.
    { dur: 3, step(dt) { drive(dt); aim(dt, 1.5); } },
    { dur: 4.4, enter() { lm().playClip('head_turn'); }, step(dt) { drive(dt); aim(dt, 1.5, 1.9); } },
    // 2. It comes in, slow, into the beam.
    { dur: 3.6, enter() { L.dir = P().position.clone().sub(lm().position).setY(0).normalize(); }, step(dt) { drive(dt, 1.0, L.dir); aim(dt, 2, 1.7); } },
    { dur: 1.2, step(dt) { drive(dt); aim(dt, 2, 1.8); } },
    // 3. The face tears open.
    { dur: 3.2, enter() { lm().playClip('tear_open'); }, step(dt) { drive(dt); aim(dt, 2.5, 1.9); } },
    { dur: 0.5, enter() { g.hud.fade(1, 0.4); }, step(dt) { drive(dt); } },
    // 4. Cut: side on, knuckle-walking across the beam, then galloping back.
    { dur: 6.5, enter() { g.hud.fade(0, 0.4); const m = lm(); show(stage(4.2, -2.6), { gait: 'walk' }); L.dir = v3(Math.cos(L.yaw), 0, -Math.sin(L.yaw)); m.yaw = Math.atan2(L.dir.x, L.dir.z); },
      step(dt) { drive(dt, 0.82, L.dir); aim(dt, 2.2, 0.9); } },
    { dur: 0.5, enter() { g.hud.fade(1, 0.4); }, step(dt) { drive(dt, 0.82, L.dir); } },
    { dur: 3.4, enter() { g.hud.fade(0, 0.4); const m = lm(); show(stage(8, 7), { gait: 'run' }); L.dir = v3(-Math.cos(L.yaw), 0, Math.sin(L.yaw)); m.yaw = Math.atan2(L.dir.x, L.dir.z); },
      step(dt) { drive(dt, 4.5, L.dir); aim(dt, 2.5, 0.9); } },
    { dur: 0.5, enter() { g.hud.fade(1, 0.4); }, step(dt) { drive(dt, 4.5, L.dir); } },
    // 4. Cut: on all fours, scuttling across in front of you.
    { dur: 4.2, enter() { g.hud.fade(0, 0.4); const m = lm(); show(stage(5, -5), { gait: 'crawl' }); L.dir = v3(Math.cos(L.yaw), 0, -Math.sin(L.yaw)); m.yaw = Math.atan2(L.dir.x, L.dir.z); },
      step(dt) { drive(dt, 2.6, L.dir); aim(dt, 2.2, 0.6); } },
    { dur: 0.5, enter() { g.hud.fade(1, 0.4); }, step(dt) { drive(dt, 2.6, L.dir); } },
    // 5. Cut: it sees you, drops, and leaps; then the lunge.
    { dur: 1.4, enter() { g.hud.fade(0, 0.3); show(stage(9)); }, step(dt) { drive(dt); aim(dt, 3, 1.4); } },
    { dur: 1.9, enter() { lm().playClip('jump'); }, step(dt) { drive(dt); aim(dt, 3, 1.4); } },
    { dur: 0.5, step(dt) { face(lm()); drive(dt); aim(dt, 3, 1.6); } },
    { dur: 1.15, enter() { lm().playClip('scare_lunge', { fade: 0.06 }); }, step(dt) { drive(dt); aim(dt, 4, 1.8); } },
    { dur: 0.6, enter() { g.hud.fade(1, 0.15); }, step(dt) { drive(dt); } },
    // 6. Cut: right on top of you; it rears up and rakes with both hands open.
    { dur: 1.0, enter() { g.hud.fade(0, 0.3); show(stage(2.3)); }, step(dt) { drive(dt); aim(dt, 3, 1.7); } },
    { dur: 1.4, enter() { lm().playClip('rip', { fade: 0.08 }); }, step(dt) { drive(dt); aim(dt, 3, 1.6); } },
    { dur: 1.2, enter() { g.hud.fade(1, 0.15); }, step(dt) { drive(dt); } },
  ];

  // Sync marker: a 4-px strip under the 720p picture that flips black/white every
  // frame. capture.mjs records 1280x724; make.sh reads the strip to prove each
  // image is the frame it claims to be, and the encode crops it off.
  const px = document.createElement('div');
  px.style.cssText = 'position:fixed;left:0;bottom:0;width:100%;height:4px;z-index:99999;pointer-events:none;opacity:1;background:#000';
  document.body.appendChild(px);
  const hideHint = document.createElement('style'); hideHint.textContent = '.lock-hint{display:none !important}'; document.head.appendChild(hideHint);

  window.__showDone = false;
  window.__dir = (f, fps) => {
    const dt = 1 / fps;
    g.__showT = f / fps;
    const ph = phases[phase];
    if (ph && pt === 0 && !ph.__entered) { ph.__entered = true; try { ph.enter?.(); } catch (e) { console.error('enter', phase, e.message); } }
    try { ph?.step?.(dt); } catch (e) { console.error('step', phase, e.message); }
    px.style.background = (f & 1) ? '#fff' : '#000';
    vt = f * 1000 / fps;
    runTimers();
    tick(fps);
    syncAnimations();
    pt += dt;
    if (ph && ((ph.dur && pt >= ph.dur) || (ph.until && (ph.until() || pt >= ph.max)))) { phase++; pt = 0; }
    if (phase >= phases.length) window.__showDone = true;
    window.__showPhase = phase;
  };
})();
