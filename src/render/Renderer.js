import * as THREE from 'three';
import { LightManager } from './LightManager.js';
import { Atmosphere } from './Atmosphere.js';
import { ShadowAtlas } from './ShadowAtlas.js';
import { FULLSCREEN_VERT, ATMOSPHERE_FRAG } from './shaders/atmosphere.js';
import { DOWNSAMPLE_FRAG, UPSAMPLE_FRAG, COMPOSITE_FRAG } from './shaders/post.js';

const BLOOM_MIPS = 5;
const STYLE_IDS = { clean: 0, retro: 1, vhs: 2 };

function makeTarget(w, h, { depthTexture = false, depthBuffer = false, filter = THREE.LinearFilter } = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: filter,
    magFilter: filter,
    depthBuffer: depthBuffer || depthTexture,
    stencilBuffer: false,
    generateMipmaps: false,
  });
  if (depthTexture) rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
  return rt;
}

function postMaterial(fragmentShader, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...extra,
  });
}

// Frame: opaque scene -> atmosphere (fog, scattering, sky, beam, depth copy)
// -> additive FX scene -> bloom chain -> composite (tonemap, grade, style) -> screen.
export class Renderer {
  constructor(game) {
    this.game = game;
    const s = game.settings;
    const gl = (this.gl = new THREE.WebGLRenderer({
      canvas: game.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
      alpha: false,
      depth: true,
    }));
    gl.autoClear = false;
    gl.info.autoReset = false;
    gl.setClearColor(0x000000, 1);
    this.tier = s.autoDetect(gl);
    this.dynScale = 1;        // dynamic resolution multiplier (ENGINE.md §6.1)
    this.dynAcc = 0;
    this.dynFrames = 0;
    this.dynCooldown = 3;

    this.scene = new THREE.Scene();
    this.fxScene = new THREE.Scene();
    // Near 0.1 m with a 32-bit float depth buffer keeps precision out to the horizon.
    this.camera = new THREE.PerspectiveCamera(s.get('fov'), 1, 0.1, s.get('viewDistance'));
    this.camera.position.set(0, 1.7, 0);
    this.scene.add(this.camera); // viewmodels hang off the camera

    this.lights = new LightManager();
    this.lights.maxActive = s.get('maxLights');
    this.fogUniforms = {
      uFogColor: { value: new THREE.Color() },
      uFogDensity: { value: 0.02 },
      uFogHeightFalloff: { value: 0.035 },
      uFogBase: { value: 0 },
      uFogHaze: { value: 0.0005 },
    };

    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(tri);
    this.quad.frustumCulled = false;
    this.postScene = new THREE.Scene();
    this.postScene.add(this.quad);

    this.atmosMat = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: ATMOSPHERE_FRAG,
      uniforms: {
        ...this.lights.uniforms,
        ...this.fogUniforms,
        tColor: { value: null },
        tDepth: { value: null },
        uInvProj: { value: new THREE.Matrix4() },
        uCamWorld: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uScatter: { value: 0.4 },
        uBeam: { value: 1 },
        uSkyDist: { value: s.get('viewDistance') },
        uBeamFar: { value: 140 },
        uSkyTop: { value: new THREE.Color() },
        uSkyHorizon: { value: new THREE.Color() },
        uCloudCol: { value: new THREE.Color() },
        uClouds: { value: 0.5 },
        uStars: { value: 0.3 },
        uFrame: { value: 0 },
      },
      defines: { BEAM_STEPS: s.get('beamSteps') | 0, MAX_GLOWS: 8 },
      depthTest: true,
      depthWrite: true,
      depthFunc: THREE.AlwaysDepth,
    });

    this.downMat = postMaterial(DOWNSAMPLE_FRAG, {
      tSrc: { value: null }, uTexel: { value: new THREE.Vector2() },
      uPrefilter: { value: 0 }, uThreshold: { value: 0.9 }, uKnee: { value: 0.6 },
    });
    this.upMat = postMaterial(UPSAMPLE_FRAG, {
      tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1.0 },
    }, { blending: THREE.AdditiveBlending });
    this.compMat = postMaterial(COMPOSITE_FRAG, {
      tScene: { value: null }, tBloom: { value: null },
      uRes: { value: new THREE.Vector2() }, uSceneRes: { value: new THREE.Vector2() },
      uTime: { value: 0 }, uBloom: { value: 0.6 }, uExposure: { value: 1.5 },
      uSaturation: { value: 0.9 }, uContrast: { value: 1.05 },
      uShadowTint: { value: new THREE.Vector3() }, uHighTint: { value: new THREE.Vector3(1, 1, 1) },
      uVignette: { value: 0.35 }, uGrain: { value: s.get('grain') }, uCA: { value: 0.012 },
      uStyle: { value: STYLE_IDS[s.get('style')] ?? 0 }, uLevels: { value: 22 },
      uFade: { value: 0 }, uHurt: { value: 0 }, uDistort: { value: 0 },
      uTape: { value: 0 }, uTrack: { value: 0 }, uBlue: { value: 0 }, uTapeBlack: { value: 0 },
      tCard: { value: null }, uCard: { value: 0 },
    });

    this.atmosphere = new Atmosphere(this);
    this.shadows = new ShadowAtlas(this);
    this.post = this.compMat.uniforms; // gameplay pokes uFade/uHurt/uDistort here
    this.stats = { calls: 0, triangles: 0, cpuMs: 0 };
    this.frame = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    s.onChange((key, value) => {
      if (key === 'renderScale' || key === 'pixelRatioCap' || key === 'style') this.resize();
      if (key === 'dynamicRes' && !value && this.dynScale !== 1) { this.dynScale = 1; this.resize(); }
      if (key === 'fov') { this.camera.fov = value; this.camera.updateProjectionMatrix(); }
      if (key === 'viewDistance') { this.camera.far = value; this.camera.updateProjectionMatrix(); this.atmosMat.uniforms.uSkyDist.value = value; }
      if (key === 'beamSteps') { this.atmosMat.defines.BEAM_STEPS = Math.max(2, value | 0); this.atmosMat.needsUpdate = true; }
      if (key === 'maxLights') this.lights.maxActive = value;
      if (key === 'grain') this.compMat.uniforms.uGrain.value = value;
    });
  }

  resize() {
    const s = this.game.settings;
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, s.get('pixelRatioCap'));
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h, false);
    const style = s.get('style');
    const retro = style === 'retro';
    const base = s.get('renderScale') * (s.get('dynamicRes') ? this.dynScale : 1);
    // Supersampling (Ultra's renderScale > 1) stops at 2x per screen pixel.
    const scale = retro ? Math.min(base, 0.34) : Math.min(base, 2 / dpr);
    const sw = Math.max(2, Math.round(w * dpr * scale));
    const sh = Math.max(2, Math.round(h * dpr * scale));
    const filter = retro ? THREE.NearestFilter : THREE.LinearFilter;

    this.sceneRT?.dispose();
    this.sceneRT?.depthTexture?.dispose();
    this.atmRT?.dispose();
    this.sceneRT = makeTarget(sw, sh, { depthTexture: true, filter });
    this.atmRT = makeTarget(sw, sh, { depthBuffer: true, filter });
    if (this.mips) for (const m of this.mips) m.dispose();
    this.mips = [];
    let mw = sw, mh = sh;
    for (let i = 0; i < BLOOM_MIPS; i++) {
      mw = Math.max(1, mw >> 1);
      mh = Math.max(1, mh >> 1);
      this.mips.push(makeTarget(mw, mh));
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const cu = this.compMat.uniforms;
    cu.uRes.value.set(w * dpr, h * dpr);
    cu.uSceneRes.value.set(sw, sh);
    cu.uStyle.value = STYLE_IDS[style] ?? 0;
    this.lights.uniforms.uSnap.value = retro ? sh * 0.5 : 0;
  }

  // Compile every program the first frames use, each against the target it really
  // draws into: three.js keys a program by its output (linear into our HDR targets,
  // sRGB to the screen), so a warm-up aimed at the screen compiled the wrong ones and
  // the first frame recompiled the whole world on the main thread (14 s with a cold
  // shader cache, 2026-12-06). Programs compile in parallel (KHR_parallel_shader_compile)
  // while the loading screen keeps painting.
  // onProgress(f): polled every 100 ms. The driver finishes most programs at once and
  // then spends seconds on the big world shaders, so the share of ready programs alone
  // would stall the bar: it follows whichever is further, that share or an easing
  // clock (about 3.5 s, a cold-cache compile on a mid PC), and only reaches 1 when done.
  async warmup(onProgress) {
    const gl = this.gl, jobs = [], prev = gl.getRenderTarget();
    const compile = (scene, camera, target) => { gl.setRenderTarget(target); jobs.push(gl.compileAsync(scene, camera)); };
    compile(this.scene, this.camera, this.sceneRT);
    compile(this.fxScene, this.camera, this.atmRT);
    // Variants the title scene doesn't hold: the people (skinned) and double-sided
    // props, which first show up when a game starts (an 8 s stall there otherwise).
    let wm = null;
    this.scene.traverse((o) => { if (!wm && o.isMesh && o.material?.name === 'WorldMaterial' && o.material.defines?.LOD_FADE === undefined) wm = o.material; });
    const scratch = [];
    if (wm) {
      const extra = new THREE.Scene(), geo = new THREE.BoxGeometry(), bone = new THREE.Bone();
      for (const side of [THREE.FrontSide, THREE.DoubleSide]) {
        const m = wm.clone();
        m.side = side;
        scratch.push(m);
        const sk = new THREE.SkinnedMesh(geo, m);
        sk.add(bone);
        sk.bind(new THREE.Skeleton([bone]));
        extra.add(new THREE.Mesh(geo, m), sk);
      }
      compile(extra, this.camera, this.sceneRT);
    }
    for (const [m, t] of [[this.atmosMat, this.atmRT], [this.downMat, this.mips[0]], [this.upMat, this.mips[0]], [this.compMat, null]]) {
      this.quad.material = m;
      compile(this.postScene, this.postCam, t);
    }
    this.shadows.warmup(compile);
    gl.setRenderTarget(prev);
    let done = false;
    const t0 = performance.now();
    const all = Promise.all(jobs).then(() => { done = true; });
    while (!done && onProgress) {
      const progs = gl.info.programs;
      let ready = 0;
      for (const p of progs) if (p.isReady()) ready++;
      const clock = 1 - Math.exp(-(performance.now() - t0) / 3500);
      await onProgress(Math.min(0.97, Math.max(ready / Math.max(1, progs.length), clock)));
      await Promise.race([all, new Promise((r) => setTimeout(r, 100))]);
    }
    await all;
    // Kept, not disposed: disposing a material releases its program, and the game would
    // build it again when the first person appears.
    this.warmKeep = scratch;
  }

  pass(material, target) {
    this.quad.material = material;
    this.gl.setRenderTarget(target);
    this.gl.render(this.postScene, this.postCam);
  }

  // Dynamic resolution: step the render scale to hold ~55 fps on weak GPUs.
  // rAF is vsync-capped, so headroom can't be measured directly: drop fast when
  // frames run long, then probe upward slowly and back off if that hurts.
  updateDynamicRes() {
    const now = performance.now();
    const dt = (now - (this.dynLast ?? now)) / 1000;
    this.dynLast = now;
    if (!this.game.settings.get('dynamicRes') || this.game.state === 'paused') return;
    // Background tabs and hitches (alt-tab, loading) say nothing about the GPU.
    if (globalThis.document?.hidden || dt > 0.2 || dt <= 0) { this.dynAcc = 0; this.dynFrames = 0; return; }
    this.dynAcc += dt;
    this.dynFrames++;
    this.dynCooldown -= dt;
    if (this.dynAcc < 1) return;
    const avg = this.dynAcc / this.dynFrames;
    this.dynAcc = 0;
    this.dynFrames = 0;
    if (this.dynCooldown > 0) return;
    const minScale = 0.35 / Math.max(0.35, this.game.settings.get('renderScale'));
    let next = this.dynScale;
    if (avg > 1 / 50) next = Math.max(minScale, this.dynScale - (avg > 1 / 35 ? 0.15 : 0.07));
    else if (avg < 1 / 57 && this.dynScale < 1) next = Math.min(1, this.dynScale + 0.05);
    if (next !== this.dynScale) {
      const up = next > this.dynScale;
      this.dynScale = next;
      this.dynCooldown = up ? 6 : 2;
      this.resize();
    }
  }

  render(dt) {
    const t0 = performance.now();
    this.updateDynamicRes();
    const gl = this.gl, cam = this.camera;
    gl.info.reset();
    this.frame++;
    this.atmosphere.update(dt);
    cam.updateMatrixWorld();
    this.lights.update(dt, cam);
    this.shadows.update(dt);

    // 1. Opaque scene.
    gl.setRenderTarget(this.sceneRT);
    gl.clear(true, true, false);
    gl.render(this.scene, cam);

    // 2. Atmosphere + depth copy.
    const au = this.atmosMat.uniforms;
    au.tColor.value = this.sceneRT.texture;
    au.tDepth.value = this.sceneRT.depthTexture;
    au.uInvProj.value.copy(cam.projectionMatrixInverse);
    au.uCamWorld.value.copy(cam.matrixWorld);
    cam.getWorldPosition(au.uCamPos.value);
    au.uFrame.value = this.frame;
    this.pass(this.atmosMat, this.atmRT);

    // 3. Additive FX (cones, halos, rain), depth-tested against the scene.
    gl.render(this.fxScene, cam);

    // 4. Bloom.
    const bloomOn = this.game.settings.get('bloom');
    if (bloomOn) {
      const du = this.downMat.uniforms;
      let src = this.atmRT;
      for (let i = 0; i < BLOOM_MIPS; i++) {
        du.tSrc.value = src.texture;
        du.uTexel.value.set(1 / src.width, 1 / src.height);
        du.uPrefilter.value = i === 0 ? 1 : 0;
        this.pass(this.downMat, this.mips[i]);
        src = this.mips[i];
      }
      const uu = this.upMat.uniforms;
      for (let i = BLOOM_MIPS - 1; i > 0; i--) {
        uu.tSrc.value = this.mips[i].texture;
        uu.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
        this.pass(this.upMat, this.mips[i - 1]);
      }
    }

    // 5. Composite to screen.
    const cu = this.compMat.uniforms;
    cu.tScene.value = this.atmRT.texture;
    cu.tBloom.value = this.mips[0].texture;
    cu.uTime.value = this.game.time + performance.now() * 0.00001;
    if (!bloomOn) cu.uBloom.value = 0;
    this.pass(this.compMat, null);

    this.stats.calls = gl.info.render.calls;
    this.stats.triangles = gl.info.render.triangles;
    this.stats.cpuMs = performance.now() - t0;
  }
}
