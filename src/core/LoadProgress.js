// Loading progress: a fixed list of weighted stages, each with its own 0..1 fraction,
// so the bar moves at an even pace whatever the machine. Long builds call
// `await progress.tick(f)` inside their loops: it records the fraction and, at most
// every ~60 ms, yields to the browser so the loading screen can paint (CSS keeps
// its snow and slides moving even while a chunk runs).
//
// Stage weights are rough, from the Chromebook-tier timings (2026-12-06): the town build is
// most of the time, then the map download. Re-measure if a stage changes a lot.
export const STAGES = [
  ['map', 16, 'Reading the map'],
  ['models', 6, 'Unpacking the houses'],
  ['terrain', 3, 'Shaping the land'],
  ['places', 4, 'Setting the story places'],
  ['roads', 8, 'Paving the streets'],
  ['water', 1, 'Filling the lake'],
  ['buildings', 22, 'Raising the town'],
  ['lamps', 4, 'Stringing the power lines'],
  ['trees', 12, 'Planting the trees'],
  ['landmarks', 3, 'Raising the landmarks'],
  ['meshes', 4, 'Merging the blocks'],
  ['settle', 5, 'Settling the snow'],
  ['audio', 3, 'Tuning the radio'],
  ['content', 5, 'Waking the neighbours'],
  ['shaders', 14, 'Warming up the lights'],   // the GPU compiling: most of a first launch
];

const yieldNow = () => new Promise((r) => setTimeout(r, 0));

export class LoadProgress {
  constructor() {
    this.total = STAGES.reduce((s, x) => s + x[1], 0);
    this.index = new Map(STAGES.map((s, i) => [s[0], i]));
    this.current = -1;
    this.frac = 0;
    this.label = '';
    this.detail = '';
    this.lastYield = performance.now();
    this.listeners = [];
  }

  onChange(fn) { this.listeners.push(fn); }

  // overall 0..1
  get value() {
    if (this.current < 0) return 0;
    let done = 0;
    for (let i = 0; i < this.current; i++) done += STAGES[i][1];
    return Math.min(1, (done + STAGES[this.current][1] * this.frac) / this.total);
  }

  emit() { for (const fn of this.listeners) fn(this.value, this.label, this.detail); }

  // How long the main thread went without painting (kept for the dev overlay and for
  // finding stalls: window.wrenLoadGaps lists every gap over 80 ms).
  note(now) {
    const gap = now - this.lastYield;
    if (gap > 80) (globalThis.wrenLoadGaps ||= []).push({ at: Math.round(this.value * 100), stage: this.label, detail: this.detail, ms: Math.round(gap) });
  }

  // Start a stage (skipped ones count as done). Always yields, so each stage paints.
  async stage(key, detail = '') {
    const i = this.index.get(key);
    if (i === undefined || i < this.current) return;
    this.note(performance.now());
    this.current = i;
    this.frac = 0;
    this.label = STAGES[i][2];
    this.detail = detail;
    this.emit();
    this.lastYield = performance.now();
    await yieldNow();
  }

  // Progress within the stage; yields only when the last paint is ~60 ms old.
  async tick(f, detail) {
    this.frac = Math.max(this.frac, Math.min(1, f));
    if (detail !== undefined) this.detail = detail;
    const now = performance.now();
    if (now - this.lastYield < 60) return;
    this.note(now);
    this.emit();
    this.lastYield = now;
    await yieldNow();
  }

  // Synchronous update without yielding (for callbacks such as download progress).
  set(f, detail) {
    this.frac = Math.max(this.frac, Math.min(1, f));
    if (detail !== undefined) this.detail = detail;
    this.emit();
  }

  async finish() {
    this.current = STAGES.length - 1;
    this.frac = 1;
    this.label = 'Ready';
    this.detail = '';
    this.emit();
    await yieldNow();
  }
}

// fetch() that reports bytes as they arrive: onBytes(delta, total|0). The body is
// returned as a Response, so callers keep using .json() / .arrayBuffer().
export async function trackedFetch(url, onBytes) {
  const res = await fetch(url);
  if (!onBytes || !res.ok || !res.body) return res;
  const total = +res.headers.get('content-length') || 0;
  onBytes(0, total);
  const reader = res.body.getReader();
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    onBytes(value.byteLength, 0);
  }
  return new Response(new Blob(chunks), { status: res.status, headers: res.headers });
}
