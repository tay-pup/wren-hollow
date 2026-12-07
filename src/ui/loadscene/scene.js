import * as THREE from 'three';
import { Settings } from '../../core/Settings.js';
import { Renderer } from '../../render/Renderer.js';
import { createWorldMaterial, createLineMaterial, createLodMaterial } from '../../render/WorldMaterial.js';
import { LampFX } from '../../render/LampFX.js';
import { FarLights } from '../../render/FarLights.js';
import { Weather } from '../../world/Weather.js';
import { loadSurfaceTextures } from '../../render/SurfaceTextures.js';

// The loading screen's scene (runs in ui/loadscene/worker.js, on an OffscreenCanvas):
// a piece of the real town around the home, cut from the built game by
// tools/loadscene/export.js (assets/loadscene/street.*), drawn by the game's own
// renderer with its own materials, lamps, lamp halos, falling snow and the title's
// snow atmosphere. Two slow camera shots taken from the title screen's, joined
// through black. The main thread only sends the canvas, its size and the settings.

const SHOT = 11;          // seconds per shot
const DIP = 1.1;          // seconds of fade through black between shots
const FIRST_FADE = 1.6;   // the very first fade up from black
const DECODE = { f32: Float32Array, i8: Int8Array, u8: Uint8Array, u16: Uint16Array, u32: Uint32Array, i16: Int16Array };

// What the game's modules reach for on the main thread (Renderer.resize, its
// dynamic resolution check): a small stand-in, kept up to date by 'resize'.
const win = (globalThis.window ||= { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, addEventListener() {} });

export class LoadScene {
  constructor(root, post) {
    this.root = root;
    this.post = post;
    this.time = 0;
    this.running = false;
  }

  message(m) {
    if (m.type === 'init') this.init(m).catch((err) => this.post({ type: 'error', message: String(err?.stack || err) }));
    else if (m.type === 'resize') this.resize(m);
    else if (m.type === 'stop') { this.running = false; this.renderer?.gl.dispose(); }
  }

  resize({ w, h, dpr }) {
    win.innerWidth = w; win.innerHeight = h; win.devicePixelRatio = dpr;
    this.renderer?.resize();
  }

  async init({ canvas, w, h, dpr, settings, file = 'street', cold = 0 }) {
    if (cold) {   // ?coldshaders (testing): the page's nonce (main.js), so both compile like a first launch
      const src = WebGL2RenderingContext.prototype.shaderSource;
      WebGL2RenderingContext.prototype.shaderSource = function (sh, text) { return src.call(this, sh, text + '\n// ' + cold); };
    }
    win.innerWidth = w; win.innerHeight = h; win.devicePixelRatio = dpr;
    const s = new Settings();
    Object.assign(s.values, settings);
    // The loading scene shares the GPU with the build and its shader compile: one
    // screen pixel per pixel at most, and dynamic resolution keeps it light.
    s.values.pixelRatioCap = Math.min(s.values.pixelRatioCap ?? 1, 1);
    s.values.dynamicRes = true;
    const game = (this.game = { settings: s, canvas, time: 0, state: 'title' });
    const head = await fetch(`${this.root}assets/loadscene/${file}.json`).then((r) => { if (!r.ok) throw new Error('no loading scene'); return r.json(); });
    const bin = fetch(`${this.root}assets/loadscene/${file}.bin.gz`).then((r) => r.arrayBuffer())
      .then((b) => (new Uint8Array(b, 0, 2)[0] === 0x1f ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b));

    const r = (this.renderer = new Renderer(game));
    game.renderer = r;
    game.camera = r.camera;
    this.head = head;
    // surface scans (siding, shingles...): fade in by themselves when loaded
    loadSurfaceTextures(`${this.root}assets/textures/surfaces/`);

    const atm = r.atmosphere;
    atm.define('loading', head.atmosphere);
    atm.snap('loading');

    const buf = await bin;
    this.build(head, buf);
    await this.buildTextures(head, buf);

    for (const l of head.lamps) {
      r.lights.addLamp({
        position: new THREE.Vector3(...l.position), color: l.color, intensity: l.intensity, range: l.range,
        direction: new THREE.Vector3(...l.direction), outer: l.outer, inner: l.inner, kind: l.kind, cone: l.cone, halo: l.halo, on: l.on,
      });
    }
    this.lampFX = new LampFX(r);
    this.lampFX.build();
    this.farLights = new FarLights(r);
    this.farLights.build();
    r.lights.buildGlows();
    this.weather = new Weather(game);

    this.shot = 0;
    this.placeCamera(0);
    // every program compiled before the first frame (no hitch once it moves)
    await r.warmup();
    this.running = true;
    this.last = performance.now();
    this.firstFrame = true;
    const loop = (now) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      this.frame(now);
    };
    requestAnimationFrame(loop);
  }

  // geometry, materials and meshes from the export
  build(head, buf) {
    const r = this.renderer, lights = r.lights, scene = r.scene;
    const view = (a, type, count) => new DECODE[type](buf, a, count);
    const mats = new Map();
    let pave = null;
    if (head.pave) {
      const P = head.pave;
      const tex = new THREE.DataTexture(new Uint8Array(buf, P.at, P.n * P.n).slice(), P.n, P.n, THREE.RedFormat, THREE.UnsignedByteType);
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      pave = { texture: tex, rect: new THREE.Vector4(...P.rect) };
    }
    this.mapped = [];
    for (const M of head.meshes) {
      const geo = new THREE.BufferGeometry();
      for (const [name, A] of Object.entries(M.attrs)) {
        let arr = view(A.at, A.type, M.verts * A.size);
        if (A.sqrt) {
          const f = new Float32Array(arr.length);
          for (let i = 0; i < arr.length; i++) { const v = arr[i] / 255; f[i] = v * v; }
          arr = f;
        }
        geo.setAttribute(name, new THREE.BufferAttribute(arr, A.size, !!A.norm));
      }
      geo.setIndex(new THREE.BufferAttribute(view(M.index.at, M.index.type, M.index.count), 1));
      const key = JSON.stringify([M.kind, M.side, M.wind, M.emissiveBoost, M.tint, M.forestDist, M.lod, M.map, M.lineColor]);
      let mat = mats.get(key);
      if (!mat) {
        if (M.kind === 'line') mat = createLineMaterial(lights, M.lineColor);
        else if (M.kind === 'terrain') mat = createWorldMaterial(lights, { terrain: true, forestDist: { value: M.forestDist }, pave });
        else {
          const base = createWorldMaterial(lights, { side: M.side, wind: M.wind, emissiveBoost: M.emissiveBoost, tint: M.tint, map: M.map >= 0 ? new THREE.Texture() : null });
          mat = M.lod ? createLodMaterial(base, lights, M.lod) : base;
        }
        mats.set(key, mat);
        if (M.map >= 0) this.mapped.push({ mat, index: M.map });
      }
      let mesh;
      if (M.lines) mesh = new THREE.LineSegments(geo, mat);
      else if (M.inst) {
        mesh = new THREE.InstancedMesh(geo, mat, M.inst.count);
        mesh.instanceMatrix.array.set(view(M.inst.at, 'f32', M.inst.count * 16));
        if (M.inst.colors >= 0) mesh.instanceColor = new THREE.InstancedBufferAttribute(view(M.inst.colors, 'f32', M.inst.count * 3).slice(), 3);
      } else mesh = new THREE.Mesh(geo, mat);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.fromArray(M.matrix);
      mesh.renderOrder = M.renderOrder || 0;
      Object.assign(mesh.userData, Object.fromEntries(Object.entries(M.userData || {}).filter(([, v]) => v !== undefined)));
      mesh.updateMatrixWorld(true);
      if (mesh.isInstancedMesh) mesh.computeBoundingSphere();
      scene.add(mesh);
    }
  }

  async buildTextures(head, buf) {
    const texs = await Promise.all(head.textures.map(async (T) => {
      const bmp = await createImageBitmap(new Blob([new Uint8Array(buf, T.at, T.bytes)], { type: 'image/jpeg' }), { imageOrientation: T.flipY ? 'flipY' : 'none' });
      const t = new THREE.Texture(bmp);
      t.flipY = false;
      t.colorSpace = T.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = T.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    }));
    for (const { mat, index } of this.mapped) mat.uniforms.uMap.value = texs[index];
  }

  // shot k at t seconds into it: a slow drift along the view
  placeCamera(t) {
    const sh = this.head.shots[this.shot % this.head.shots.length];
    if (!sh) return;
    const cam = this.renderer.camera;
    const [dx, dy, dz] = sh.drift;
    cam.position.set(sh.pos[0] + dx * t, sh.pos[1] + dy * t, sh.pos[2] + dz * t);
    cam.lookAt(sh.look[0] + dx * t, sh.look[1] + dy * t, sh.look[2] + dz * t);
    if (cam.fov !== sh.fov) { cam.fov = sh.fov; cam.updateProjectionMatrix(); }
  }

  frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.game.time = this.time;
    // shots, joined through black
    const n = this.head.shots.length || 1;
    const k = Math.floor(this.time / SHOT), t = this.time - k * SHOT;
    if (k % n !== this.shot % n) this.shot = k;
    this.placeCamera(t);
    let fade = 0;
    if (t > SHOT - DIP / 2) fade = (t - (SHOT - DIP / 2)) / (DIP / 2);
    else if (k > 0 && t < DIP / 2) fade = 1 - t / (DIP / 2);
    if (this.time < FIRST_FADE) fade = Math.max(fade, 1 - this.time / FIRST_FADE);
    const r = this.renderer;
    r.post.uFade.value = fade * fade * (3 - 2 * fade);
    this.lampFX.update();
    this.farLights.update();
    this.weather.update(dt);
    r.render(dt);
    if (this.firstFrame) { this.firstFrame = false; this.post({ type: 'ready' }); }
  }
}
