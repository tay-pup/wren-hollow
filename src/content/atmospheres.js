// Atmosphere profiles. Zones switch between these and the renderer blends.
// Any field left out falls back to DEFAULT_PROFILE in render/Atmosphere.js.
export const PROFILES = {
  // The village on a December night (photoreal pass, 2026-12-06): moonlight
  // through broken cloud, cool and neutral, so the snow is grey-blue and the
  // land's relief shows; the town's lamps light the cloud base a dull amber
  // toward the horizon, the way a small town's sky looks over snow. (Before
  // this it was a violet fog over everything.)
  alder_fog: {
    fogColor: '#23262d',
    fogDensity: 0.016,
    fogHeightFalloff: 0.03,
    haze: 0.0005,
    scatter: 0.32,
    skyTop: '#04060a',
    skyHorizon: '#2b2626',
    cloudColor: '#1d1b1c',
    clouds: 0.6,
    stars: 0.15,
    moonColor: '#56627e',
    skyAmbient: '#1a202c',
    groundAmbient: '#121418',
    exposure: 1.3,
    saturation: 0.95,
    bloom: 0.45,
    weather: 'snow',
    weatherAmount: 0.3,
    wind: 0.35,
    snow: 0.9,
  },
  // Deep woods: colder, darker, heavier ground fog.
  woods_night: {
    fogColor: '#171a20',
    fogDensity: 0.03,
    fogHeightFalloff: 0.05,
    haze: 0.0006,
    scatter: 0.35,
    skyTop: '#030408',
    skyHorizon: '#1a1c22',
    cloudColor: '#111215',
    clouds: 0.7,
    stars: 0.35,
    moonColor: '#46516a',
    skyAmbient: '#141924',
    groundAmbient: '#0b0c0f',
    exposure: 1.3,
    saturation: 0.85,
    bloom: 0.4,
    weather: 'none',
    wind: 0.6,
    snow: 0.75,
  },
  // Mountain road: snowfall, blue-grey haze.
  snow_night: {
    fogColor: '#353a44',
    fogDensity: 0.03,
    fogHeightFalloff: 0.02,
    haze: 0.0009,
    scatter: 0.5,
    skyTop: '#090b10',
    skyHorizon: '#3a3c44',
    cloudColor: '#26282e',
    clouds: 0.85,
    stars: 0,
    moonColor: '#3a4256',
    skyAmbient: '#2a303c',
    groundAmbient: '#1c1f25',
    exposure: 1.3,
    saturation: 0.85,
    bloom: 0.45,
    weather: 'snow',
    weatherAmount: 0.8,
    wind: 0.8,
    snow: 1,
  },
  // Storm: heavy rain, flat grey-green fog.
  rain: {
    fogColor: '#2c3236',
    fogDensity: 0.032,
    fogHeightFalloff: 0.025,
    haze: 0.0012,
    scatter: 0.6,
    skyTop: '#050607',
    skyHorizon: '#262c30',
    cloudColor: '#1a1e21',
    clouds: 1,
    stars: 0,
    moonColor: '#1e2226',
    skyAmbient: '#22282c',
    groundAmbient: '#111314',
    exposure: 1.35,
    saturation: 0.8,
    bloom: 0.5,
    weather: 'rain',
    weatherAmount: 1,
    wind: 0.9,
    snow: 0.5,
  },
  // Under the highway overpass: saturated violet haze.
  underpass_violet: {
    fogColor: '#3d2a5c',
    fogDensity: 0.04,
    fogHeightFalloff: 0.06,
    haze: 0.0008,
    scatter: 0.7,
    skyTop: '#0a0612',
    skyHorizon: '#3a2652',
    cloudColor: '#24183a',
    clouds: 0.5,
    stars: 0.1,
    skyAmbient: '#30224a',
    groundAmbient: '#140f1c',
    exposure: 1.6,
    saturation: 1.05,
    shadowTint: [0.02, 0.008, 0.035],
    highTint: [1.1, 0.95, 0.78],
    bloom: 0.75,
    weather: 'none',
  },
  // Blackout: the same street with every lamp dead. Thicker, colder.
  alder_blackout: {
    fogColor: '#1b1d23',
    fogDensity: 0.028,
    fogHeightFalloff: 0.03,
    haze: 0.0006,
    scatter: 0.6,
    skyTop: '#030409',
    skyHorizon: '#16181e',
    cloudColor: '#121317',
    clouds: 0.7,
    stars: 0.1,
    moonColor: '#3c465c',
    skyAmbient: '#141822',
    groundAmbient: '#0c0d10',
    exposure: 1.35,
    saturation: 0.9,
    bloom: 0.5,
    weather: 'rain',
    weatherAmount: 0.35,
    wind: 0.45,
    snow: 0.9,
  },
};

// Title screen: the same street a cold, clear hour later, snowing lightly.
// Bluer and thinner than gameplay fog so the houses read as shapes.
PROFILES.title_snow = {
  // v3 (2026-12-06): a clear, moonlit snowfall. Thin fog so the house reads in
  // detail, a blue sky glow over the snow, warm windows against it.
  fogColor: '#2a3756',
  fogDensity: 0.0105,
  fogHeightFalloff: 0.035,
  haze: 0.0005,
  scatter: 0.5,
  skyTop: '#060a16',
  skyHorizon: '#33446a',
  cloudColor: '#222c44',
  clouds: 0.75,
  stars: 0,
  moonColor: '#4a5a86',
  skyAmbient: '#34416a',
  groundAmbient: '#1a2030',
  exposure: 1.7,
  saturation: 0.95,
  shadowTint: [0.008, 0.014, 0.036],
  highTint: [1.08, 0.97, 0.86],
  bloom: 0.7,
  weather: 'snow',
  weatherAmount: 0.45,
  wind: 0.45,
  snow: 1,
};

export function register(game) {
  const atm = game.renderer.atmosphere;
  for (const [id, p] of Object.entries(PROFILES)) {
    atm.define(id, p);
    game.registry.register('atmosphere', id, p);
  }
  // Outside any zone (fields, ridge roads) we fall back to the woods look.
  game.world.defaultAtmosphere = 'woods_night';
  game.world.titleAtmosphere = 'title_snow';
  atm.snap('alder_fog');
}
