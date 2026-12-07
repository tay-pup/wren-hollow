import { RNG } from '../core/rng.js';

// The loading screen (2026-12-06). While the town builds: illustrated night scenes
// of the town in snow, drawn here as SVG (no image files, nothing copied), cross-
// fading with a slow push-in; snow falling over them; a place-and-date card; and
// along the bottom the real progress (core/LoadProgress.js): a bar, the stage being
// built and a percentage, with control tips turning over beside it.
//
// The slides, the push-in and the snow are CSS animations (transform and opacity
// only), so they keep moving on the compositor even while a build step holds the
// main thread. When loading finishes the screen holds a moment, then fades out over
// the first frames of the title screen, so the switch never cuts.

const W = 1600, H = 900;

// ---- the art -------------------------------------------------------------------------
// A small kit of silhouettes in a night palette: navy sky, blue-grey snow, near-black
// shapes, warm sodium and window light.
const INK = '#07090d';

function sky(id, top, bottom) {
  return `<defs><linearGradient id="sky${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
    <radialGradient id="glow${id}"><stop offset="0" stop-color="#ffcf8a" stop-opacity="0.85"/><stop offset="0.35" stop-color="#ffb35c" stop-opacity="0.28"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>
    <radialGradient id="cold${id}"><stop offset="0" stop-color="#dfe9ff" stop-opacity="0.75"/><stop offset="0.4" stop-color="#a9c0ec" stop-opacity="0.2"/><stop offset="1" stop-color="#a9c0ec" stop-opacity="0"/></radialGradient>
    <linearGradient id="snow${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d6a80"/><stop offset="1" stop-color="#9fadc2"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#sky${id})"/>`;
}

function pine(x, y, h, color = INK) {
  const w = h * 0.36;
  let d = '';
  for (let k = 0; k < 5; k++) {
    const t = k / 5, yy = y - h * t, ww = w * (1 - t * 0.78);
    d += `M${x - ww},${yy} L${x},${yy - h * 0.34} L${x + ww},${yy} Z `;
  }
  return `<path d="${d}" fill="${color}"/><rect x="${x - h * 0.02}" y="${y - h * 0.05}" width="${h * 0.04}" height="${h * 0.06}" fill="${color}"/>`;
}

function bareTree(rng, x, y, h, color = INK) {
  let d = '';
  const branch = (x0, y0, a, len, w, depth) => {
    const x1 = x0 + Math.sin(a) * len, y1 = y0 - Math.cos(a) * len;
    d += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke-width="${w.toFixed(2)}"/>`;
    if (depth === 0) return;
    const n = depth > 2 ? 2 : 3;
    for (let k = 0; k < n; k++) branch(x1, y1, a + rng.float(-0.7, 0.7), len * rng.float(0.6, 0.78), w * 0.62, depth - 1);
  };
  branch(x, y, rng.float(-0.06, 0.06), h * 0.38, h * 0.035, 5);
  return `<g stroke="${color}" stroke-linecap="round">${d}</g>`;
}

function house(x, y, w, h, { lit = 0.5, rng, roof = 0.55, color = '#0c0f15', porch = false, id = 0 } = {}) {
  const rh = h * roof, top = y - h;
  let s = `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${color}"/>`;
  s += `<path d="M${x - w * 0.06},${top} L${x + w / 2},${top - rh} L${x + w * 1.06},${top} Z" fill="${color}"/>`;
  s += `<path d="M${x - w * 0.06},${top} L${x + w / 2},${top - rh} L${x + w * 1.06},${top} L${x + w * 1.04},${top + 3} L${x + w / 2},${top - rh + 7} L${x - w * 0.04},${top + 3} Z" fill="#c9d4e6" opacity="0.8"/>`;
  const cols = Math.max(2, Math.round(w / 120)), cw = w / cols, ww = cw * 0.4;
  for (let c = 0; c < cols; c++) {
    const wx = x + cw * (c + 0.5) - ww / 2, wy = top + h * 0.3;
    const on = rng.chance(lit);
    s += `<rect x="${wx}" y="${wy}" width="${ww}" height="${h * 0.28}" fill="${on ? '#e8a95a' : '#161b24'}"/>`;
    if (on) s += `<circle cx="${wx + ww / 2}" cy="${wy + h * 0.14}" r="${ww * 1.1}" fill="url(#glow${id})" opacity="0.35"/>`;
  }
  if (porch) {
    const px = x + w * 0.5;
    s += `<circle cx="${px - w * 0.09}" cy="${top + h * 0.58}" r="${h * 0.75}" fill="url(#glow${id})" opacity="0.9"/><circle cx="${px - w * 0.09}" cy="${top + h * 0.58}" r="3" fill="#fff1d6"/>`;
  }
  return s;
}

function lamp(x, y, h, id, side = 1) {
  const hx = x + side * h * 0.16;
  return `<path d="M${x},${y} L${x},${y - h} Q${x},${y - h - 8} ${hx},${y - h - 6}" stroke="${INK}" stroke-width="4" fill="none"/>
    <path d="M${hx - 22},${y - h - 2} L${hx + 22},${y - h - 2} L${hx + 120},${y} L${hx - 120},${y} Z" fill="#ffc271" opacity="0.07"/>
    <circle cx="${hx}" cy="${y - h - 2}" r="${h * 0.42}" fill="url(#glow${id})"/><circle cx="${hx}" cy="${y - h - 2}" r="4" fill="#fff0d2"/>`;
}

function wires(xs, ys, color = INK) {
  let d = '';
  for (let i = 0; i + 1 < xs.length; i++) {
    const mx = (xs[i] + xs[i + 1]) / 2, my = Math.max(ys[i], ys[i + 1]) + 26;
    d += `<path d="M${xs[i]},${ys[i]} Q${mx},${my} ${xs[i + 1]},${ys[i + 1]}" stroke="${color}" stroke-width="1.6" fill="none"/>`;
  }
  return d;
}

function ground(id, y, color) {
  return `<rect x="0" y="${y}" width="${W}" height="${H - y}" fill="${color || `url(#snow${id})`}"/>`;
}

function treeline(rng, y, count, hMin, hMax, color) {
  let s = '';
  for (let i = 0; i < count; i++) s += pine(rng.float(-40, W + 40), y + rng.float(-6, 6), rng.float(hMin, hMax), color);
  return s;
}

// 1. 5th Avenue: houses down both sides, lamps and wires, tyre tracks in the snow
function sceneStreet() {
  const rng = new RNG(5005), id = 0;
  let s = sky(id, '#0a1222', '#33405a');
  s += treeline(rng, 520, 60, 40, 90, '#151c2a');
  s += ground(id, 515);
  // the road: a wedge toward the vanishing point, with tracks
  s += `<path d="M720,515 L880,515 L1300,900 L300,900 Z" fill="#46516a"/>`;
  for (const k of [-1, 1]) s += `<path d="M${800 + k * 22},515 L${800 + k * 260},900" stroke="#2c3446" stroke-width="16" opacity="0.7"/>`;
  for (let i = 0; i < 5; i++) {
    const t = i / 5, sc = 0.25 + t * t * 1.6, yy = 525 + t * t * 330;
    s += house(700 - 150 * sc - 260 * sc, yy, 260 * sc, 120 * sc, { rng, id, lit: 0.45 });
    s += house(900 + 150 * sc, yy, 250 * sc, 115 * sc, { rng, id, lit: 0.45 });
  }
  s += bareTree(rng, 210, 860, 420) + bareTree(rng, 1450, 880, 380);
  const lx = [260, 520, 650, 712], ly = [900, 690, 600, 556];
  for (let i = 0; i < lx.length; i++) s += lamp(lx[i], ly[i], (ly[i] - 500) * 1.15, id, 1);
  s += wires([60, 470, 640, 705], [300, 420, 470, 497]);
  return s;
}

// 2. The high school across the lot: the long brick wings, the tower and its flags,
// the blue upper storey, lot lights on in the snow
function sceneSchool() {
  const rng = new RNG(1996), id = 1;
  let s = sky(id, '#0b1324', '#3a4660');
  s += treeline(rng, 470, 50, 30, 70, '#141b29');
  s += ground(id, 470);
  // the building
  s += `<rect x="120" y="390" width="560" height="80" fill="#14100f"/><rect x="880" y="380" width="620" height="90" fill="#14100f"/>`;
  s += `<rect x="560" y="330" width="520" height="140" fill="#121010"/><rect x="560" y="330" width="520" height="52" fill="#16264a"/>`;
  for (let i = 0; i < 11; i++) s += `<rect x="${578 + i * 46}" y="342" width="30" height="26" fill="#2a3a5c"/>`;
  for (let i = 0; i < 18; i++) s += `<rect x="${140 + i * 30}" y="412" width="16" height="34" fill="#1a1f28"/>`;
  for (let i = 0; i < 20; i++) s += `<rect x="${900 + i * 30}" y="404" width="16" height="38" fill="#1a1f28"/>`;
  // the tower
  s += `<rect x="790" y="262" width="62" height="208" fill="#2b2822"/><rect x="784" y="256" width="74" height="10" fill="#3b372f"/><rect x="796" y="232" width="50" height="24" fill="#2e3536"/>`;
  s += `<circle cx="821" cy="290" r="9" fill="#3d382f"/>`;
  for (const [k, ch] of [...'FHS'].entries()) s += `<text x="821" y="${330 + k * 30}" font-family="Georgia, serif" font-size="26" text-anchor="middle" fill="#0d0c0a">${ch}</text>`;
  // flags
  for (const [fx, c] of [[900, '#7a2630'], [930, '#1f3566'], [960, '#283e70']]) s += `<line x1="${fx}" y1="470" x2="${fx}" y2="300" stroke="#9aa3ad" stroke-width="2"/><rect x="${fx + 1}" y="302" width="34" height="20" fill="${c}"/>`;
  // the entrance light, the lot lights and their pools
  s += `<rect x="852" y="410" width="40" height="60" fill="#c99652" opacity="0.7"/><circle cx="872" cy="440" r="70" fill="url(#glow${id})" opacity="0.6"/>`;
  for (const [x, y, h] of [[320, 760, 330], [700, 640, 230], [1180, 700, 280], [1480, 820, 380]]) s += lamp(x, y, h, id, -1) + `<ellipse cx="${x - 40}" cy="${y}" rx="${h * 0.7}" ry="${h * 0.12}" fill="#ffcf8a" opacity="0.12"/>`;
  // parked cars under snow
  for (const [x, y, w] of [[380, 720, 150], [580, 690, 120], [760, 775, 170], [1010, 700, 130]]) s += `<rect x="${x}" y="${y - w * 0.28}" width="${w}" height="${w * 0.28}" rx="${w * 0.08}" fill="#0b0e14"/><rect x="${x + w * 0.1}" y="${y - w * 0.44}" width="${w * 0.7}" height="${w * 0.2}" rx="${w * 0.06}" fill="#c9d4e6" opacity="0.85"/>`;
  return s;
}

// 3. Spring Lake frozen over: the far shore's lights doubled on the ice
function sceneLake() {
  const rng = new RNG(4242), id = 2;
  let s = sky(id, '#0d1528', '#46546f');
  s += `<circle cx="1180" cy="210" r="160" fill="url(#cold${id})" opacity="0.5"/>`;
  s += treeline(rng, 440, 90, 26, 60, '#111724');
  s += `<rect x="0" y="440" width="${W}" height="200" fill="#58657d"/>`;
  for (let i = 0; i < 26; i++) {
    const x = rng.float(0, W), y = rng.float(420, 438);
    s += `<circle cx="${x}" cy="${y}" r="${rng.float(1.5, 3)}" fill="#ffd396"/><rect x="${x - 1}" y="${445 + (438 - y)}" width="2" height="${rng.float(20, 60)}" fill="#ffd396" opacity="0.25"/>`;
  }
  for (let i = 0; i < 14; i++) s += `<path d="M${rng.float(0, W)},${rng.float(470, 630)} l${rng.float(80, 260)},${rng.float(-8, 8)}" stroke="#8a97ad" stroke-width="1.2" opacity="0.5"/>`;
  s += ground(id, 630);
  s += pine(120, 900, 520) + pine(300, 880, 360) + pine(1460, 900, 480) + bareTree(rng, 1240, 900, 420);
  return s;
}

// 4. Pontaluna Road: one car, its headlights the only light for a mile
function sceneRoad() {
  const rng = new RNG(3274), id = 3;
  let s = sky(id, '#070b15', '#232c40');
  s += treeline(rng, 560, 70, 60, 160, '#090c13');
  s += ground(id, 555, '#3b4558');
  s += `<path d="M780,555 L830,555 L1500,900 L100,900 Z" fill="#2a3242"/>`;
  // poles and a wire running off with the road
  const px = [180, 520, 690, 780], py = [900, 700, 610, 570];
  for (let i = 0; i < px.length; i++) s += `<line x1="${px[i]}" y1="${py[i]}" x2="${px[i]}" y2="${py[i] - (py[i] - 520) * 2.2}" stroke="${INK}" stroke-width="${2 + (py[i] - 560) * 0.04}"/>`;
  s += wires(px, px.map((x, i) => py[i] - (py[i] - 520) * 2.1));
  // the car, coming on up the middle of the road, its beams on the snow
  s += `<path d="M640,600 L40,900 L1180,900 L790,600 Z" fill="#fff3d8" opacity="0.1"/><path d="M660,600 L330,900 L940,900 L770,600 Z" fill="#fff3d8" opacity="0.1"/>`;
  s += `<rect x="620" y="560" width="180" height="48" rx="10" fill="#06080c"/><rect x="648" y="532" width="124" height="34" rx="8" fill="#06080c"/>`;
  s += `<circle cx="642" cy="588" r="46" fill="url(#cold${id})"/><circle cx="778" cy="588" r="46" fill="url(#cold${id})"/><circle cx="642" cy="588" r="6" fill="#ffffff"/><circle cx="778" cy="588" r="6" fill="#ffffff"/>`;
  s += pine(1520, 900, 640) + pine(60, 900, 560);
  return s;
}

// 5. Home: the porch light left on
function sceneHome() {
  const rng = new RNG(211), id = 4;
  let s = sky(id, '#0b1222', '#3a465f');
  s += treeline(rng, 560, 40, 50, 110, '#121927');
  s += ground(id, 560);
  s += house(470, 700, 640, 300, { rng, id, lit: 0.7, roof: 0.5, porch: true });
  s += `<rect x="740" y="610" width="90" height="90" fill="#0a0c10"/><rect x="700" y="596" width="170" height="14" fill="#11151c"/>`;  // the porch
  s += `<path d="M740,700 L640,900 L930,900 L830,700 Z" fill="#7d8aa1" opacity="0.5"/>`;   // the shovelled walk
  s += bareTree(rng, 1300, 880, 560) + bareTree(rng, 250, 900, 480);
  s += `<rect x="1080" y="640" width="190" height="56" rx="12" fill="#0b0e14"/><rect x="1110" y="612" width="120" height="30" rx="8" fill="#c9d4e6" opacity="0.85"/>`;   // the car in the drive
  s += lamp(1490, 820, 360, id, -1);
  return s;
}

const SCENES = [
  { art: sceneStreet, place: '5th Avenue' },
  { art: sceneSchool, place: '6th Avenue · the high school' },
  { art: sceneLake, place: 'Spring Lake' },
  { art: sceneRoad, place: 'Pontaluna Road' },
  { art: sceneHome, place: '211 5th Avenue' },
];

const TIPS = [
  'WASD to move. Shift to sprint, C to crouch.',
  'E to use doors, phones and switches.',
  'F turns the flashlight on and off.',
  'Esc pauses the game.',
  'Keep the lights on.',
];

const SLIDE = 7;   // seconds each scene holds

export class LoadingScreen {
  constructor(root) {
    const rng = new RNG(1219);
    this.el = document.createElement('div');
    this.el.className = 'loadscreen';
    const n = SCENES.length, cycle = n * SLIDE;
    const slides = SCENES.map((sc, i) => `<div class="ls-slide" style="animation-duration:${cycle}s;animation-delay:${i * SLIDE - 0.01}s">
      <svg class="ls-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" style="animation-duration:${cycle}s;animation-delay:${i * SLIDE - 0.01}s">${sc.art()}</svg>
      <div class="ls-place">${sc.place}</div></div>`).join('');
    let flakes = '';
    for (let i = 0; i < 90; i++) {
      const size = rng.float(1.5, 4.5), dur = rng.float(7, 16) * (5 / (size + 2));
      flakes += `<i style="left:${rng.float(-5, 100).toFixed(2)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;opacity:${rng.float(0.35, 0.9).toFixed(2)};--dx:${rng.float(-8, 14).toFixed(1)}vw;animation-duration:${dur.toFixed(1)}s;animation-delay:-${rng.float(0, dur).toFixed(1)}s"></i>`;
    }
    this.el.innerHTML = `
      <div class="ls-slides" style="--n:${n}">${slides}</div>
      <div class="ls-snow">${flakes}</div>
      <div class="ls-vignette"></div><div class="ls-grain"></div>
      <div class="ls-stripe"></div>
      <div class="ls-card"><div class="ls-title">Wren Hollow</div><div class="ls-sub">Fruitport, Michigan &middot; December 19, 1996</div></div>
      <div class="ls-bottom">
        <div class="ls-tip"></div>
        <div class="ls-status"><span class="ls-label">Starting</span><span class="ls-detail"></span><span class="ls-pct">0%</span></div>
        <div class="ls-bar"><div class="ls-fill"></div><div class="ls-shine"></div></div>
      </div>`;
    root.append(this.el);
    this.fill = this.el.querySelector('.ls-fill');
    this.labelEl = this.el.querySelector('.ls-label');
    this.detailEl = this.el.querySelector('.ls-detail');
    this.pctEl = this.el.querySelector('.ls-pct');
    this.tipEl = this.el.querySelector('.ls-tip');
    this.tipIndex = 0;
    this.showTip();
    this.tipTimer = setInterval(() => this.showTip(), 5200);
  }

  showTip() {
    const el = this.tipEl;
    el.classList.remove('in');
    void el.offsetWidth;   // restart the fade-in
    el.textContent = TIPS[this.tipIndex++ % TIPS.length];
    el.classList.add('in');
  }

  // follow a LoadProgress
  follow(progress) {
    progress.onChange((v, label, detail) => this.set(v, label, detail));
  }

  set(v, label, detail = '') {
    this.fill.style.transform = `scaleX(${v.toFixed(4)})`;
    this.pctEl.textContent = `${Math.floor(v * 100)}%`;
    if (label) this.labelEl.textContent = label;
    this.detailEl.textContent = detail || '';
  }

  // Fade out over whatever is now drawn underneath (call once the first frames are up)
  async hide() {
    clearInterval(this.tipTimer);
    this.el.classList.add('done');
    await new Promise((r) => setTimeout(r, 1600));
    this.el.remove();
  }
}
