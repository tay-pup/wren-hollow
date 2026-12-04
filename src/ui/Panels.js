// Settings and achievements panels, shared by the title screen and pause menu.
const SCHEMA = [
  { key: 'quality', label: 'Quality preset', type: 'select', options: [['auto', 'Auto'], ['chromebook', 'Chromebook'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']] },
  { key: 'style', label: 'Look', type: 'select', options: [['clean', 'Clean'], ['retro', 'Retro (low-poly CRT)'], ['vhs', 'Camcorder (VHS)']] },
  { key: 'renderScale', label: 'Render scale', type: 'range', min: 0.35, max: 1.5, step: 0.05 },
  { key: 'dynamicRes', label: 'Dynamic resolution', type: 'check' },
  { key: 'viewDistance', label: 'View distance (m)', type: 'range', min: 800, max: 12000, step: 100 },
  { key: 'forestDistance', label: 'Forest distance (m)', type: 'range', min: 180, max: 1200, step: 20 },
  { key: 'beamSteps', label: 'Flashlight haze quality', type: 'range', min: 4, max: 40, step: 1 },
  { key: 'terrainDetail', label: 'Terrain detail', type: 'range', min: 1.2, max: 4, step: 0.1 },
  { key: 'pixelRatioCap', label: 'Pixel ratio cap', type: 'range', min: 1, max: 2, step: 0.25 },
  { key: 'maxLights', label: 'Lights per pixel', type: 'range', min: 4, max: 24, step: 1 },
  { key: 'bloom', label: 'Bloom', type: 'check' },
  { key: 'grain', label: 'Film grain', type: 'range', min: 0, max: 1, step: 0.05 },
  { key: 'weatherDensity', label: 'Weather particles', type: 'range', min: 0, max: 1, step: 0.05 },
  { key: 'fov', label: 'Field of view', type: 'range', min: 60, max: 100, step: 1 },
  { key: 'sensitivity', label: 'Mouse sensitivity', type: 'range', min: 0.2, max: 3, step: 0.05 },
  { key: 'invertY', label: 'Invert mouse Y', type: 'check' },
  { key: 'headBob', label: 'Head bob', type: 'check' },
  { key: 'subtitles', label: 'Subtitles', type: 'check' },
  { key: 'masterVolume', label: 'Master volume', type: 'range', min: 0, max: 1, step: 0.05 },
  { key: 'musicVolume', label: 'Music volume', type: 'range', min: 0, max: 1, step: 0.05 },
  { key: 'sfxVolume', label: 'Effects volume', type: 'range', min: 0, max: 1, step: 0.05 },
  { key: 'showFps', label: 'Performance overlay (F3)', type: 'check' },
];

function make(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
}

function backButton(panel, onBack) {
  const menu = make('div', 'menu back', panel);
  const b = make('button', '', menu, 'Back');
  b.addEventListener('click', onBack);
}

export function settingsPanel(game, onBack) {
  const s = game.settings;
  const panel = make('div', 'panel interactive');
  make('h3', '', panel, 'Settings');
  const inputs = new Map();
  for (const row of SCHEMA) {
    const r = make('label', 'row', panel);
    make('span', '', r, row.label);
    let input;
    if (row.type === 'select') {
      input = make('select', '', r);
      for (const [v, t] of row.options) { const o = make('option', '', input, t); o.value = v; }
      input.value = s.get(row.key);
      input.addEventListener('change', () => s.set(row.key, input.value));
    } else if (row.type === 'check') {
      input = make('input', '', r);
      input.type = 'checkbox';
      input.checked = !!s.get(row.key);
      input.addEventListener('change', () => s.set(row.key, input.checked));
    } else {
      input = make('input', '', r);
      Object.assign(input, { type: 'range', min: row.min, max: row.max, step: row.step });
      input.value = s.get(row.key);
      input.addEventListener('input', () => s.set(row.key, parseFloat(input.value)));
    }
    inputs.set(row.key, input);
  }
  // Keep controls in sync when a preset changes several values at once.
  const off = s.onChange((k, v) => {
    const el = inputs.get(k);
    if (!el) return;
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
  });
  backButton(panel, () => { off(); onBack(); });
  return panel;
}

export function achievementsPanel(game, onBack) {
  const panel = make('div', 'panel interactive');
  const list = game.achievements.list();
  make('h3', '', panel, `Achievements  ${list.filter((a) => a.unlocked).length}/${list.length}`);
  for (const a of list) {
    const row = make('div', 'ach' + (a.unlocked ? '' : ' locked'), panel);
    make('b', '', row, a.hidden && !a.unlocked ? '???' : a.title);
    make('span', '', row, a.hidden && !a.unlocked ? 'Hidden achievement' : a.desc);
  }
  backButton(panel, onBack);
  return panel;
}
