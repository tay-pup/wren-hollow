// Rebuild the showcase soundtrack from the game's own sound files, using the
// log the director kept (what played, when, how loud, which side).
// usage: node mix.mjs <audio_log.json> <assets/audio dir> <seconds> <out.f32>
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const [,, logPath, assets, secArg, out] = process.argv;
const SR = 48000, N = Math.ceil(+secArg * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
const BUS = { sfx: 1, ambience: 0.9, ui: 0.8, music: 1, voice: 1 };

const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const p = `${assets}/${file}`;
  let d = null;
  if (fs.existsSync(p)) {
    const raw = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', p, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
    const f = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    const n = f.length / 2, l = new Float32Array(n), r = new Float32Array(n);
    for (let i = 0; i < n; i++) { l[i] = f[2 * i]; r[i] = f[2 * i + 1]; }
    d = { l, r, n };
  }
  cache.set(file, d);
  return d;
}

// Add a source: from t0 to t1 (or its natural end), with gain envelope env(t).
function add(d, t0, t1, rate, pan, env, loop) {
  const a = Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, b = Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
  const s0 = Math.max(0, Math.round(t0 * SR)), s1 = Math.min(N, Math.round((t1 ?? 1e9) * SR));
  for (let s = s0; s < s1; s++) {
    let pos = (s - Math.round(t0 * SR)) * rate;
    if (pos >= d.n - 1) { if (!loop) break; pos %= d.n - 1; }
    const i = Math.floor(pos), fr = pos - i;
    const g = env((s / SR) - t0);
    if (g <= 0) continue;
    L[s] += (d.l[i] * (1 - fr) + d.l[i + 1] * fr) * g * a;
    R[s] += (d.r[i] * (1 - fr) + d.r[i + 1] * fr) * g * b;
  }
}

let skipped = new Set(), used = 0;
// One-shots and positional loops.
for (const e of log.filter((x) => x.kind === 'one')) {
  const d = load(e.file);
  if (!d) { skipped.add(e.file); continue; }
  used++;
  const g = e.gain * (BUS[e.bus] ?? 1);
  const stopAt = e.stop != null ? e.stop + (e.stopFade ?? 0.2) : null;
  const env = (t) => {
    let k = g;
    if (e.fadeIn > 0 && t < e.fadeIn) k *= t / e.fadeIn;
    if (e.stop != null && t + e.t > e.stop) k *= Math.max(0, 1 - (t + e.t - e.stop) / (e.stopFade || 0.2));
    return k;
  };
  add(d, e.t, stopAt, e.rate || 1, e.pan || 0, env, e.loop);
}
// Named beds (setLoop): crossfade per channel name.
const byName = {};
for (const e of log.filter((x) => x.kind === 'loop')) (byName[e.name] ||= []).push(e);
for (const [name, evs] of Object.entries(byName)) {
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    if (!e.id || !e.file) continue;
    // Same id again just changes level: treat the run of same-id events as one source.
    let j = i + 1; const levels = [{ t: e.t, g: e.gain, fade: e.fade }];
    while (j < evs.length && evs[j].id === e.id) { levels.push({ t: evs[j].t, g: evs[j].gain, fade: evs[j].fade }); j++; }
    const end = j < evs.length ? evs[j] : null;
    const d = load(e.file);
    if (!d) { skipped.add(e.file); i = j - 1; continue; }
    used++;
    const g0 = BUS[e.bus] ?? 1;
    const env = (t) => {
      const T = t + e.t;
      // level ramps between successive setLoop calls
      let k = 0, prev = 0;
      for (let n = 0; n < levels.length; n++) {
        const lv = levels[n];
        if (T < lv.t) break;
        const u = Math.min(1, (T - lv.t) / Math.max(0.01, lv.fade));
        k = prev + (lv.g - prev) * u;
        prev = k;
      }
      if (end && T > end.t) k *= Math.max(0, 1 - (T - end.t) / Math.max(0.01, end.fade));
      return k * g0;
    };
    add(d, e.t, end ? end.t + end.fade : null, 1, 0, env, true);
    i = j - 1;
  }
}
const outBuf = new Float32Array(N * 2);
for (let i = 0; i < N; i++) { outBuf[2 * i] = L[i]; outBuf[2 * i + 1] = R[i]; }
fs.writeFileSync(out, Buffer.from(outBuf.buffer));
console.log('events', log.length, 'sources mixed', used, 'skipped (no file):', [...skipped].join(', ') || 'none');
