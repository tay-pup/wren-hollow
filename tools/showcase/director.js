// Showcase director: evaluated once in the page, then window.__dir(frame, fps)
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

  // ---- the shot list (a state machine; each phase gets its own clock) --------
  let phase = 0, pt = 0, frameT = 0;
  const L = {};
  const phases = [
    // 0. Title: the live street, snow and wind; a car passes.
    { dur: 10, enter() { g.titleScreen.startCar?.(); } },
    // 1. Press a key: the camera glides to the main menu.
    { dur: 4.5, enter() { key('Space'); } },
    // 2. Episodes page: VHS tapes.
    { dur: 6, enter() { g.titleScreen.goTo('episodes'); g.titleScreen.setPage?.('episodes'); } },
    // 3. Start Episode 1: VHS cards, then the game fades in.
    { until: () => g.state === 'playing' && pt > 2, max: 30, enter() { g.titleScreen.begin(true, undefined); } },
    // 4. Morgan on the porch, looking out at Alder Street; walk to the trash.
    { dur: 9, enter() { L.y0 = P().yaw; },
      step(dt) { P().pitch = damp(P().pitch, -0.08, 2, dt); if (pt > 2.5) hold('KeyW', pt < 7.5); P().yaw = angDamp(P().yaw, L.y0 + Math.sin(pt * 0.4) * 0.35, 1.5, dt); } },
    // 5. Across the street to Walt, flashlight handed over.
    { dur: 7, enter() { hold('KeyW', false); const w = g.world.landmarks.walt.porch; L.w = w; g.tools.give('flashlight'); jump('blackout'); },
      step(dt) { const w = L.w; P().yaw = angDamp(P().yaw, yawTo(P().position, w), 2, dt); P().pitch = damp(P().pitch, -0.05, 2, dt); } },
    // 6. Blackout plays out (power down, the hat man under the one lamp).
    { dur: 15.5, step(dt) { const h = g.entities.get('hatman'); const eye = P().position.clone().setY(P().position.y + 1.6); if (h) { const c = h.position.clone().setY(h.position.y + 1.4); P().yaw = angDamp(P().yaw, yawTo(eye, c), 1.2, dt); P().pitch = damp(P().pitch, pitchTo(eye, c), 1.2, dt); } } },
    // 7. North on Alder in the dark, flashlight on: lamp and beam shadows.
    { dur: 11, enter() { g.dialogue.finishCurrent?.(false); jump('welfare'); const c = prologue().def.steps.find((s) => s.id === 'welfare').checkpoint(g); place(c.position, c.yaw); flash(true); },
      step(dt) { hold('KeyW', pt > 0.6 && pt < 10.4); P().yaw = angDamp(P().yaw, Math.PI + Math.sin(pt * 0.35) * 0.28, 2, dt); P().pitch = damp(P().pitch, -0.12 + Math.sin(pt * 0.5) * 0.05, 2, dt); } },
    // 8. Ruth's door: knock, the pole knocks back, it leans out; hold the light on it.
    { until: () => L.goneAt != null && pt > L.goneAt + 7, max: 60,
      enter() { hold('KeyW', false); jump('door'); const c = prologue().def.steps.find((s) => s.id === 'door').checkpoint(g); const R = g.world.landmarks.ruth; L.R = R; const p = R.door.clone().addScaledVector(R.forward, 4.5); p.y = g.world.heightAt(p.x, p.z); place(p, yawTo(p, R.door)); flash(true); L.knocked = false; L.seen = false; L.goneAt = null; },
      step(dt) {
        const R = L.R; const e = g.entities.get('ruth_door');
        if (!L.knocked && pt > 1.2 && e?.interact?.enabled) { e.interact.onInteract(g, e); L.knocked = true; }
        const m = g.entities.get('leaning_man'); if (m && m.object.visible) L.seen = true; if (L.seen && m && !m.object.visible && L.goneAt == null) L.goneAt = pt;
        const eye = P().position.clone().setY(P().position.y + 1.6);
        if (L.goneAt != null) { hold('KeyW', false); const H = g.world.landmarks.home.porch; P().yaw = angDamp(P().yaw, yawTo(eye, H), 0.8, dt); P().pitch = damp(P().pitch, -0.04, 0.8, dt); } else if (m && m.object.visible && pt > 10) { const dx = m.position.x - P().position.x, dz = m.position.z - P().position.z; hold('KeyW', pt > 11.2 && Math.hypot(dx, dz) > 10); const c = m.position.clone().setY(m.position.y + 1.6); P().yaw = angDamp(P().yaw, yawTo(eye, c), 2.2, dt); P().pitch = damp(P().pitch, pitchTo(eye, c), 2.2, dt); }
        else if (pt < 10) { const d = R.door.clone().setY(R.door.y + 1.3); P().yaw = angDamp(P().yaw, yawTo(eye, d) + (pt > 6 ? 0.35 : 0), 1.6, dt); P().pitch = damp(P().pitch, pitchTo(eye, d), 2, dt); }
        else { const T = g.world.landmarks.transformer; const c = v3(T.x, T.y + 3.5, T.z); P().yaw = angDamp(P().yaw, yawTo(eye, c), 1.2, dt); P().pitch = damp(P().pitch, pitchTo(eye, c), 1.2, dt); }
      } },
    // 10. Up on the ridge: the town's lights in the valley, wind in the trees.
    { dur: 9, enter() { flash(false); g.dialogue.finishCurrent?.(false); const H = g.world.landmarks.home.porch; let best = null;
        for (let r = 220; r <= 520; r += 30) for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) { const x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r; const h = g.world.heightAt(x, z); const s = h - H.y; if (s > 40 && s < 140 && (!best || s / r > best.s / best.r)) best = { x, z, h, s, r }; }
        L.ridge = best; if (best) { const p = v3(best.x, best.h, best.z); place(p, yawTo(p, H), -0.12); g.player.velocity?.set?.(0, 0, 0); } },
      step(dt) { const H = g.world.landmarks.home.porch; const eye = P().position.clone().setY(P().position.y + 1.6); P().yaw = angDamp(P().yaw, yawTo(eye, H) + Math.sin(pt * 0.25) * 0.2, 1, dt); P().pitch = damp(P().pitch, pitchTo(eye, H) + 0.03, 1, dt); } },
    // 11. Fade out.
    { dur: 3.5, enter() { g.hud.fade(1, 2.5); } },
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
