// Player settings, persisted per browser. Storage can be unavailable
// (private windows, blocked site data), so every access is guarded.
const KEY = 'wrenhollow.settings.v1';

export const DEFAULTS = {
  quality: 'auto',        // auto | chromebook | low | medium | high | ultra
  renderScale: 1.0,       // internal resolution multiplier
  pixelRatioCap: 1.5,     // cap devicePixelRatio for frame rate
  dynamicRes: false,      // lower render scale automatically to hold ~55 fps
  style: 'clean',         // clean | retro | vhs
  bloom: true,
  grain: 0.55,
  maxLights: 16,
  weatherDensity: 1.0,
  viewDistance: 6000,     // meters: far plane, terrain extent, town cells
  forestDistance: 600,    // meters: instanced trees
  beamSteps: 20,          // flashlight haze ray-march steps
  terrainDetail: 2.8,     // quadtree split factor (higher = finer at distance)
  shadowLamps: 6,         // lamps with a shadow tile (V1, render/ShadowAtlas.js)
  shadowRes: 1024,        // tile size in texels
  shadowFlash: true,      // the flashlight casts shadows
  shadowMoon: true,       // moonlight casts shadows
  shadowSoft: 10,         // PCF taps
  shadowUpdates: 3,       // cached lamp tiles refreshed per frame
  creatureLod: 1,         // creature model detail: 0 (ultra) .. 4 (chromebook)
  fov: 72,
  sensitivity: 1.0,
  invertY: false,
  headBob: true,
  masterVolume: 0.9,
  musicVolume: 0.7,
  sfxVolume: 1.0,
  subtitles: true,
  showFps: false,
};

// Five tiers (ENGINE.md §6.1). 'auto' picks one from the GPU at startup.
export const QUALITY_PRESETS = {
  chromebook: { creatureLod: 4, renderScale: 0.5, pixelRatioCap: 1, dynamicRes: true, maxLights: 6, bloom: false, weatherDensity: 0.25,
    viewDistance: 1200, forestDistance: 220, beamSteps: 8, terrainDetail: 1.6,
    shadowLamps: 1, shadowRes: 512, shadowFlash: false, shadowMoon: false, shadowSoft: 1, shadowUpdates: 1 },
  low: { creatureLod: 3, renderScale: 0.67, pixelRatioCap: 1, dynamicRes: true, maxLights: 8, bloom: true, weatherDensity: 0.4,
    viewDistance: 2000, forestDistance: 300, beamSteps: 10, terrainDetail: 2.0,
    shadowLamps: 2, shadowRes: 512, shadowFlash: false, shadowMoon: false, shadowSoft: 4, shadowUpdates: 1 },
  medium: { creatureLod: 2, renderScale: 0.85, pixelRatioCap: 1, dynamicRes: false, maxLights: 12, bloom: true, weatherDensity: 0.7,
    viewDistance: 3500, forestDistance: 420, beamSteps: 14, terrainDetail: 2.4,
    shadowLamps: 4, shadowRes: 1024, shadowFlash: true, shadowMoon: false, shadowSoft: 6, shadowUpdates: 2 },
  high: { creatureLod: 1, renderScale: 1.0, pixelRatioCap: 1.5, dynamicRes: false, maxLights: 16, bloom: true, weatherDensity: 1.0,
    viewDistance: 6000, forestDistance: 600, beamSteps: 20, terrainDetail: 2.8,
    shadowLamps: 6, shadowRes: 1024, shadowFlash: true, shadowMoon: true, shadowSoft: 10, shadowUpdates: 3 },
  ultra: { creatureLod: 0, renderScale: 1.0, pixelRatioCap: 2, dynamicRes: false, maxLights: 24, bloom: true, weatherDensity: 1.0,
    viewDistance: 12000, forestDistance: 900, beamSteps: 28, terrainDetail: 3.4,
    shadowLamps: 8, shadowRes: 1024, shadowFlash: true, shadowMoon: true, shadowSoft: 16, shadowUpdates: 8 },
};
export const QUALITY_TIERS = ['chromebook', 'low', 'medium', 'high', 'ultra'];

// Best guess at a tier from the GPU and platform. Called once the WebGL context exists.
export function detectQuality(gl) {
  const ua = navigator.userAgent || '';
  let gpu = '';
  try {
    const ctx = gl.getContext();
    const ext = ctx.getExtension('WEBGL_debug_renderer_info');
    gpu = String(ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER));
  } catch { /* some browsers hide it */ }
  const g = gpu.toLowerCase();
  if (/CrOS/.test(ua) || /mali|adreno|powervr|swiftshader|llvmpipe|software|microsoft basic/.test(g)) return 'chromebook';
  if (/android|iphone|ipad/i.test(ua)) return 'chromebook';
  if (/rtx|radeon rx [67-9]\d{3}|rx [67-9]\d{3}|apple m\d (pro|max|ultra)|radeon pro w/.test(g)) return 'ultra';
  if (/intel.*(hd|uhd) graphics|intel\(r\) (hd|uhd)/.test(g)) return 'low';
  if (/iris|apple m\d|apple gpu|radeon\(tm\) graphics|vega \d/.test(g)) return 'medium';
  if (/nvidia|geforce|radeon|quadro|arc/.test(g)) return 'high';
  return 'medium';
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export class Settings {
  constructor() {
    this.values = { ...DEFAULTS, ...load() };
    this.listeners = new Set();
  }

  get(key) { return this.values[key]; }

  set(key, value) {
    if (this.values[key] === value && key !== 'quality') return;
    this.values[key] = value;
    if (key === 'quality') {
      const tier = value === 'auto' ? (this.detected || 'high') : value;
      this.applyPreset(tier);
    }
    this.persist();
    this.notify(key, value);
  }

  // The tier actually in use ('auto' resolved).
  get tier() {
    const q = this.values.quality;
    return q === 'auto' ? (this.detected || 'high') : q;
  }

  applyPreset(tier) {
    const p = QUALITY_PRESETS[tier];
    if (!p) return;
    for (const [k, v] of Object.entries(p)) {
      if (this.values[k] === v) continue;
      this.values[k] = v;
      this.notify(k, v);
    }
  }

  // Resolve 'auto' once the GPU is known.
  autoDetect(gl) {
    this.detected = detectQuality(gl);
    if (this.values.quality === 'auto') this.applyPreset(this.detected);
    return this.detected;
  }

  notify(key, value) {
    for (const fn of this.listeners) fn(key, value);
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.values)); } catch { /* storage blocked */ }
  }
}
