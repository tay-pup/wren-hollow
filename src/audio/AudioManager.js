import * as THREE from 'three';

const MANIFEST_URL = 'assets/audio/manifest.json';
const _fwd = new THREE.Vector3(), _up = new THREE.Vector3();

// WebAudio playback for the recorded sound library in assets/audio/.
// Sounds are declared in manifest.json and loaded lazily on first use; a
// sound whose files are missing is skipped silently (logged once), so the
// game runs fine before the library is filled in.
export class AudioManager {
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.defs = {};
    this.buffers = new Map();   // file -> AudioBuffer | null (missing)
    this.pending = new Map();   // file -> Promise
    this.warned = new Set();
    this.loops = new Map();     // name -> { id, gain, source }
    this.followers = new Set(); // spatial sources tracking a moving Vector3
    this.lastPlay = new Map();
  }

  async init() {
    try {
      const res = await fetch(MANIFEST_URL);
      if (res.ok) this.defs = (await res.json()).sounds || {};
    } catch {
      console.info('[audio] no manifest found; running silent');
    }
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    this.game.settings.onChange((k) => { if (k.endsWith('Volume')) this.applyVolumes(); });
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const c = this.ctx;
      this.master = c.createGain();
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 3;
      this.master.connect(comp).connect(c.destination);
      this.buses = {};
      for (const b of ['sfx', 'ambience', 'music', 'voice', 'ui']) {
        this.buses[b] = c.createGain();
        this.buses[b].connect(this.master);
      }
      this.applyVolumes();
      this.game.bus.emit('audio:ready');
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.game.settings;
    this.master.gain.value = s.get('masterVolume');
    this.buses.music.gain.value = s.get('musicVolume');
    this.buses.sfx.gain.value = s.get('sfxVolume');
    this.buses.ambience.gain.value = s.get('sfxVolume');
    this.buses.voice.gain.value = 1;
    this.buses.ui.gain.value = s.get('sfxVolume');
  }

  has(id) { return !!this.defs[id]; }

  loadFile(file) {
    if (this.buffers.has(file)) return Promise.resolve(this.buffers.get(file));
    if (this.pending.has(file)) return this.pending.get(file);
    const p = fetch('assets/audio/' + file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((buf) => this.ctx.decodeAudioData(buf))
      .catch(() => null)
      .then((b) => { this.buffers.set(file, b); this.pending.delete(file); return b; });
    this.pending.set(file, p);
    return p;
  }

  // play(id, { position, follow, volume, pitch, loop, delay }) -> handle | null
  async play(id, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return null;
    const def = this.defs[id];
    if (!def || !def.files?.length) {
      if (!this.warned.has(id)) { this.warned.add(id); console.info(`[audio] "${id}" not in manifest`); }
      return null;
    }
    const minGap = def.minGap ?? 0.04;
    const now = this.ctx.currentTime;
    if (now - (this.lastPlay.get(id) ?? -1) < minGap) return null;
    this.lastPlay.set(id, now);
    const file = def.files[Math.floor(Math.random() * def.files.length)];
    const buffer = await this.loadFile(file);
    if (!buffer) {
      if (!this.warned.has(file)) { this.warned.add(file); console.info(`[audio] missing file assets/audio/${file} (${id})`); }
      return null;
    }
    const c = this.ctx;
    // Loading can take a moment: never schedule the start (or a fade) in the past.
    const t0 = Math.max(c.currentTime, now + (opts.delay || 0));
    const src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = opts.loop ?? !!def.loop;
    const [p0, p1] = def.pitch || [1, 1];
    src.playbackRate.value = (opts.pitch ?? 1) * (p0 + Math.random() * (p1 - p0));
    const gain = c.createGain();
    const level = (def.volume ?? 1) * (opts.volume ?? 1);
    gain.gain.value = level;
    // Optional swell-in (owner rule: nothing cuts in abruptly; loops especially).
    if (opts.fadeIn > 0) {
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(level, t0 + opts.fadeIn);
    }
    let node = src.connect(gain);
    let panner = null;
    const pos = opts.follow || opts.position;
    if (pos) {
      panner = c.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = def.refDistance ?? 3;
      panner.rolloffFactor = def.rolloff ?? 1.2;
      panner.maxDistance = 200;
      panner.positionX.value = pos.x;
      panner.positionY.value = pos.y;
      panner.positionZ.value = pos.z;
      node = node.connect(panner);
    }
    node.connect(this.buses[opts.bus || def.bus || 'sfx']);
    src.start(t0);
    const handle = {
      src, gain, panner, follow: opts.follow || null,
      stop: (fade = 0.2) => {
        const t = c.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.linearRampToValueAtTime(0, t + fade);
        src.stop(t + fade + 0.05);
        this.followers.delete(handle);
      },
    };
    if (handle.follow) this.followers.add(handle);
    src.onended = () => this.followers.delete(handle);
    return handle;
  }

  // Named, cross-faded loops (ambience beds, music).
  async setLoop(name, id, { fade = 2, volume = 1 } = {}) {
    const cur = this.loops.get(name);
    if (cur?.id === id) {
      // Same bed: just ramp to the new level (the woods hush, town vs. fields).
      if (cur.handle && this.defs[id]) {
        const t = this.ctx.currentTime, gn = cur.handle.gain.gain;
        gn.cancelScheduledValues(t);
        gn.setValueAtTime(gn.value, t);
        gn.linearRampToValueAtTime((this.defs[id].volume ?? 1) * volume, t + fade);
      }
      return;
    }
    if (cur) { cur.handle?.stop(fade); this.loops.delete(name); }
    if (!id) return;
    const entry = { id, handle: null };
    this.loops.set(name, entry);
    const h = await this.play(id, { loop: true, volume: 0 });
    if (!h) { if (this.loops.get(name) === entry) this.loops.delete(name); return; }
    if (this.loops.get(name) !== entry) { h.stop(0); return; }
    entry.handle = h;
    const t = this.ctx.currentTime;
    h.gain.gain.setValueAtTime(0, t);
    h.gain.gain.linearRampToValueAtTime((this.defs[id].volume ?? 1) * volume, t + fade);
  }

  update() {
    if (!this.ctx) return;
    const cam = this.game.camera, L = this.ctx.listener;
    _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    _up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    if (L.positionX) {
      const t = this.ctx.currentTime;
      L.positionX.setTargetAtTime(cam.position.x, t, 0.02);
      L.positionY.setTargetAtTime(cam.position.y, t, 0.02);
      L.positionZ.setTargetAtTime(cam.position.z, t, 0.02);
      L.forwardX.value = _fwd.x; L.forwardY.value = _fwd.y; L.forwardZ.value = _fwd.z;
      L.upX.value = _up.x; L.upY.value = _up.y; L.upZ.value = _up.z;
    } else {
      L.setPosition(cam.position.x, cam.position.y, cam.position.z);
      L.setOrientation(_fwd.x, _fwd.y, _fwd.z, _up.x, _up.y, _up.z);
    }
    for (const h of this.followers) {
      h.panner.positionX.value = h.follow.x;
      h.panner.positionY.value = h.follow.y;
      h.panner.positionZ.value = h.follow.z;
    }
  }
}
