import * as THREE from 'three';

// Atmosphere profiles: fog, sky, ambient light, grade and weather in one
// bundle. Regions switch profiles and the renderer blends between them.
// Colors: hex strings are sRGB (converted to linear); arrays are linear.
export const DEFAULT_PROFILE = {
  fogColor: '#3a3852',
  fogDensity: 0.022,
  fogHeightFalloff: 0.035,
  fogBase: 0,
  haze: 0.0005,        // aerial-perspective haze (density at ground, 600 m scale height); ~8 km visibility
  scatter: 0.4,
  beam: 1.0,
  skyTop: '#06060d',
  skyHorizon: '#2c2a42',
  cloudColor: '#1a1928',
  clouds: 0.45,
  stars: 0.25,
  moonColor: '#2f3550',
  moonDir: [-0.55, 0.62, 0.56], // toward the moon (or the sun): x east, y up, z south
  skyAmbient: '#262640',
  groundAmbient: '#141418',
  // The camera (2026-12-06, photoreal pass, ENGINE.md §8): AgX curve, a neutral
  // grade, a real lens's falloff and almost no fringing. Colour comes from the
  // light, not from a tint laid over the picture.
  exposure: 1.5,
  saturation: 1.0,
  contrast: 1.0,
  shadowTint: [0.0, 0.0, 0.0],
  highTint: [1, 1, 1],
  vignette: 0.22,
  ca: 0.003,
  bloom: 0.45,
  weather: 'none',     // none | rain | snow
  weatherAmount: 0,
  wind: 0.4,
  snow: 0,             // snow cover on the ground and roofs, 0..1
};

const NUM_KEYS = ['fogDensity', 'fogHeightFalloff', 'fogBase', 'haze', 'scatter', 'beam', 'clouds', 'stars',
  'exposure', 'saturation', 'contrast', 'vignette', 'ca', 'bloom', 'weatherAmount', 'wind', 'snow'];
const COLOR_KEYS = ['fogColor', 'skyTop', 'skyHorizon', 'cloudColor', 'moonColor', 'skyAmbient',
  'groundAmbient', 'shadowTint', 'highTint', 'moonDir'];

function toVec(c) {
  if (Array.isArray(c)) return new THREE.Vector3(c[0], c[1], c[2]);
  const col = new THREE.Color(c); // sRGB hex -> linear working space
  return new THREE.Vector3(col.r, col.g, col.b);
}

function materialize(profile) {
  const p = { ...DEFAULT_PROFILE, ...profile };
  const out = { weather: p.weather };
  for (const k of NUM_KEYS) out[k] = p[k];
  for (const k of COLOR_KEYS) out[k] = toVec(p[k]);
  return out;
}

export class Atmosphere {
  constructor(renderer) {
    this.renderer = renderer;
    this.profiles = new Map([['default', DEFAULT_PROFILE]]);
    this.current = materialize(DEFAULT_PROFILE);
    this.target = materialize(DEFAULT_PROFILE);
    this.targetId = 'default';
    this.rate = 0.6;
  }

  define(id, profile) {
    this.profiles.set(id, profile);
  }

  set(id, seconds = 4) {
    const p = this.profiles.get(id);
    if (!p) { console.warn(`[atmosphere] unknown profile ${id}`); return; }
    this.targetId = id;
    this.target = materialize(p);
    this.current.weather = this.target.weather;
    this.rate = seconds <= 0 ? 1e6 : 3 / seconds;
  }

  snap(id) { this.set(id, 0); }

  // CPU twin of fogTransmittance() in shaders/common.js (for culling and gameplay).
  transmittance(cam, P) {
    const c = this.current;
    const dx = P.x - cam.x, dy = P.y - cam.y, dz = P.z - cam.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const layer = (density, k) => {
      let od = density * Math.exp(-k * (cam.y - c.fogBase)) * dist;
      const e = dy * k;
      if (Math.abs(e) > 1e-4) od *= (1 - Math.exp(-e)) / e;
      return od;
    };
    return Math.exp(-(layer(c.fogDensity, c.fogHeightFalloff) + layer(c.haze, 0.00167)));
  }

  update(dt) {
    const c = this.current, t = this.target;
    const a = 1 - Math.exp(-this.rate * Math.max(dt, 1 / 240));
    for (const k of NUM_KEYS) c[k] += (t[k] - c[k]) * a;
    for (const k of COLOR_KEYS) c[k].lerp(t[k], a);

    const r = this.renderer;
    const f = r.fogUniforms;
    f.uFogColor.value.setRGB(c.fogColor.x, c.fogColor.y, c.fogColor.z);
    f.uFogDensity.value = c.fogDensity;
    f.uFogHeightFalloff.value = c.fogHeightFalloff;
    f.uFogBase.value = c.fogBase;
    f.uFogHaze.value = c.haze;

    const au = r.atmosMat.uniforms;
    au.uScatter.value = c.scatter;
    au.uBeam.value = c.beam;
    au.uSkyTop.value.setRGB(c.skyTop.x, c.skyTop.y, c.skyTop.z);
    au.uSkyHorizon.value.setRGB(c.skyHorizon.x, c.skyHorizon.y, c.skyHorizon.z);
    au.uCloudCol.value.setRGB(c.cloudColor.x, c.cloudColor.y, c.cloudColor.z);
    au.uClouds.value = c.clouds;
    au.uStars.value = c.stars;

    const lu = r.lights.uniforms;
    lu.uMoonCol.value.setRGB(c.moonColor.x, c.moonColor.y, c.moonColor.z);
    lu.uMoonDir.value.copy(c.moonDir).normalize();
    lu.uSkyAmb.value.setRGB(c.skyAmbient.x, c.skyAmbient.y, c.skyAmbient.z);
    lu.uGroundAmb.value.setRGB(c.groundAmbient.x, c.groundAmbient.y, c.groundAmbient.z);
    lu.uSnow.value = c.snow;
    lu.uWindAmp.value = c.wind;

    const cu = r.compMat.uniforms;
    cu.uExposure.value = c.exposure;
    cu.uSaturation.value = c.saturation;
    cu.uContrast.value = c.contrast;
    cu.uShadowTint.value.copy(c.shadowTint);
    cu.uHighTint.value.copy(c.highTint);
    cu.uVignette.value = c.vignette;
    cu.uCA.value = c.ca;
    cu.uBloom.value = c.bloom;
  }
}
