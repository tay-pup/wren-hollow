import * as THREE from 'three';

// Real material textures for the buildings the game makes from the map data
// (siding, shingles, brick, planks): CC0 scans from ambientCG, 512 px colour and
// normal maps, packed into one texture array that every world material shares.
// Ledger: docs/art/REFERENCES.md §5.
//
// The colour maps are turned into detail: mostly their light and dark (so the
// house keeps the paint colour it was given), a little of their own hue, and an
// average of 0.5 (the shader doubles it). Until they load, the array is one flat
// texel per layer (no detail, flat normals), so nothing pops: the textures fade
// in with the world, which loads behind the title screen.
//
// Layers: 2k = colour, 2k + 1 = normal, for k = 0 siding, 1 shingles, 2 brick, 3 planks.
// The world shader (WorldMaterial.js, surfaceTex) only samples them on tiers with
// snowDetail >= 1; Chromebook keeps the procedural detail.

const NAMES = ['siding', 'shingles', 'brick', 'planks'];
const SIZE = 512;
const HUE = 0.35;        // how much of the scan's own colour survives

function flat() {
  const d = new Uint8Array(NAMES.length * 2 * 4);
  for (let l = 0; l < NAMES.length * 2; l++) d.set(l % 2 ? [128, 128, 255, 255] : [128, 128, 128, 255], l * 4);
  const t = new THREE.DataArrayTexture(d, 1, 1, NAMES.length * 2);
  t.needsUpdate = true;
  return t;
}

export const surfaceTexUniform = { value: flat() };
export const surfaceTexMix = { value: 0 };

// (also runs in the loading screen's worker: no Image or document there)
function load(url) {
  if (typeof Image === 'undefined') {
    return fetch(url).then((r) => { if (!r.ok) throw new Error('texture ' + url); return r.blob(); }).then((b) => createImageBitmap(b));
  }
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('texture ' + url));
    img.src = url;
  });
}

let started = false;
export async function loadSurfaceTextures(base = 'assets/textures/surfaces/') {
  if (started) return;
  started = true;
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(SIZE, SIZE);
  canvas.width = canvas.height = SIZE;
  const cx = canvas.getContext('2d', { willReadFrequently: true });
  const layer = SIZE * SIZE * 4;
  const data = new Uint8Array(layer * NAMES.length * 2);
  try {
    const imgs = await Promise.all(NAMES.flatMap((n) => [load(`${base}${n}_col.jpg`), load(`${base}${n}_nrm.jpg`)]));
    imgs.forEach((img, l) => {
      cx.drawImage(img, 0, 0, SIZE, SIZE);
      const px = cx.getImageData(0, 0, SIZE, SIZE).data;
      if (l % 2 === 0) {
        // colour -> detail around 0.5
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
        const k = 128 / Math.max(1, sum / (px.length / 4));
        for (let i = 0; i < px.length; i += 4) {
          const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
          for (let c = 0; c < 3; c++) px[i + c] = Math.min(255, (y + (px[i + c] - y) * HUE) * k);
          px[i + 3] = 255;
        }
      }
      data.set(px, l * layer);
    });
  } catch (e) {
    console.warn('[surfaces] textures not loaded, keeping procedural detail', e);
    return;
  }
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, NAMES.length * 2);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  const old = surfaceTexUniform.value;
  surfaceTexUniform.value = t;
  old.dispose();
  // fade the detail in over two seconds (no pop on the title screen)
  surfaceTexMix.value = 0;
  const t0 = performance.now();
  const step = (now) => {
    surfaceTexMix.value = Math.min(1, (now - t0) / 2000);
    if (surfaceTexMix.value < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
