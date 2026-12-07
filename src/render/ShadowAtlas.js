import * as THREE from 'three';
import { MAX_LAMPS, MAX_SHADOWS } from './shaders/common.js';
import { WORLD_VERT } from './WorldMaterial.js';

// Engine v3 · V1 shadows (ENGINE.md §7.1).
// One depth atlas, split into square tiles. Each frame the most important lit
// lamps near the camera (street lamps and porch lights), the flashlight and the
// moon get a tile. Every lit material samples the atlas through shared
// uniforms (LIGHT_PARS, LAMP_SHADOWS). Lamp tiles are cached: a tile is
// rendered when a lamp first gets it, then refreshed only while a character
// (NPC, the creature) is inside that lamp's range, plus a slow trickle so tree
// shadows follow the wind. A quiet street costs almost nothing.
// Terrain casts moon shadows only; lamps and the flashlight are too close to
// the ground for hills to matter, and terrain tiles are most of the triangles.

const BIAS = new THREE.Matrix4().set(
  0.5, 0, 0, 0.5,
  0, 0.5, 0, 0.5,
  0, 0, 0.5, 0.5,
  0, 0, 0, 1,
);
const SHADOW_KINDS = new Set(['street', 'porch', 'lantern', 'headlight']);
const _v = new THREE.Vector3();
const _up = new THREE.Vector3();
const _m = new THREE.Matrix4();

// Depth-only versions of the world material (same vertex code, so wind sway
// and skinning match what the camera sees).
function depthMaterial(lights, wind) {
  return new THREE.ShaderMaterial({
    name: 'ShadowDepth',
    uniforms: { uSnap: { value: 0 }, uWind: { value: wind }, uTime: lights.uniforms.uTime, uWindAmp: lights.uniforms.uWindAmp },
    vertexShader: WORLD_VERT,
    fragmentShader: /* glsl */ `void main() { gl_FragColor = vec4(1.0); }`,
    side: THREE.DoubleSide,
    colorWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1.6,
    polygonOffsetUnits: 3,
  });
}

export class ShadowAtlas {
  constructor(renderer) {
    this.r = renderer;
    this.lights = renderer.lights;
    const u = this.lights.uniforms;
    // Shared with every lit material (LIGHT_PARS).
    Object.assign(u, {
      uShadowMap: { value: null },
      uShadowMat: { value: Array.from({ length: MAX_SHADOWS }, () => new THREE.Matrix4()) },
      uShadowRect: { value: Array.from({ length: MAX_SHADOWS }, () => new THREE.Vector4()) },
      uShadowBias: { value: Array.from({ length: MAX_SHADOWS }, () => new THREE.Vector4()) },
      uLampShadow: { value: new Float32Array(MAX_LAMPS).fill(-1) },
      uFlashShadow: { value: -1 },
      uMoonShadow: { value: -1 },
      uMoonShadowFar: { value: -1 },
      uShadowTexel: { value: new THREE.Vector2(1, 1) },
    });
    this.u = u;
    this.depthStill = depthMaterial(this.lights, 0);
    this.depthWind = depthMaterial(this.lights, 1);
    this.lampCams = [];
    this.slotLamp = [];     // lamp index per lamp slot (-1 free)
    this.slotDirty = [];
    this.slotSeen = [];
    this.robin = 0;
    this.flashCam = new THREE.PerspectiveCamera(52, 1, 0.15, 28);
    this.moonCam = new THREE.OrthographicCamera(-60, 60, 60, -60, 1, 900);
    this.moonCenter = new THREE.Vector3(Infinity, 0, 0);
    this.moonAge = 0;
    this.farCam = new THREE.OrthographicCamera(-400, 400, 400, -400, 1, 1800);
    this.farCenter = new THREE.Vector3(Infinity, 0, 0);
    this.farAge = 0;
    this.lodObjs = [];      // far vegetation LODs: hidden for every pass but the wide moon one
    this.swapObjs = [];
    this.swapMats = [];
    this.hidden = [];
    this.collect = (o) => this.swapOne(o);
    this.frame = 0;
    this.rendered = 0;
    this.terrainObjs = [];
    this.instObjs = [];     // near tree batches: draw only the closest instances for lamps
    this.instCounts = [];
    this.trickle = 0;
    this.configure();
    renderer.game.settings.onChange((key) => { if (key.startsWith('shadow') || key === 'snowDetail') this.configure(); });
  }

  configure() {
    const s = this.r.game.settings;
    // The snow surface's detail level is a material define too (WorldMaterial.js).
    const snow = Math.max(0, Math.min(2, s.get('snowDetail') ?? 2)) | 0;
    this.lights.snowDetail = snow;
    for (const m of this.lights.litMaterials || []) {
      if (m.defines.SNOW_DETAIL !== undefined && m.defines.SNOW_DETAIL !== snow) { m.defines.SNOW_DETAIL = snow; m.needsUpdate = true; }
    }
    this.lampSlots = Math.max(0, Math.min(8, s.get('shadowLamps') | 0));
    this.flashOn = !!s.get('shadowFlash');
    this.moonOn = !!s.get('shadowMoon');
    this.moonFarOn = this.moonOn && !!s.get('shadowMoonFar');
    this.updates = Math.max(1, s.get('shadowUpdates') | 0);
    this.tile = s.get('shadowRes') | 0 || 512;
    const slots = this.lampSlots + (this.flashOn ? 1 : 0) + (this.moonOn ? 1 : 0) + (this.moonFarOn ? 1 : 0);
    this.enabled = slots > 0;
    this.rt?.dispose();
    this.rt?.depthTexture?.dispose();
    this.rt = null;
    this.u.uLampShadow.value.fill(-1);
    this.u.uFlashShadow.value = -1;
    this.u.uMoonShadow.value = -1;
    this.u.uMoonShadowFar.value = -1;
    // A sampler2DShadow must always see a depth texture with compare mode set.
    this.u.uShadowMap.value = this.dummyDepth();
    if (!this.enabled) return;

    this.cols = Math.ceil(Math.sqrt(slots));
    this.rows = Math.ceil(slots / this.cols);
    const W = this.cols * this.tile, H = this.rows * this.tile;
    const depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter; // hardware 2x2 PCF
    this.rt = new THREE.WebGLRenderTarget(W, H, {
      format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: true, depthTexture: depth,
      generateMipmaps: false,
    });
    // Clear it once now: until something renders into it, its depth texture isn't
    // set up on the GPU, and a sampler2DShadow bound to it fails every draw (a
    // scene with no shadow lamp near the camera never renders a tile).
    const prev = this.r.gl.getRenderTarget();
    this.r.gl.setRenderTarget(this.rt);
    this.r.gl.clear(false, true, false);
    this.r.gl.setRenderTarget(prev);
    this.rt.scissorTest = true;
    this.u.uShadowMap.value = depth;
    this.u.uShadowTexel.value.set(1 / W, 1 / H);
    for (let i = 0; i < slots; i++) {
      const cx = i % this.cols, cy = Math.floor(i / this.cols);
      this.u.uShadowRect.value[i].set(cx / this.cols, cy / this.rows, 1 / this.cols, 1 / this.rows);
    }
    this.slotLamp = new Array(this.lampSlots).fill(-1);
    this.slotDirty = new Array(this.lampSlots).fill(true);
    this.slotSeen = new Array(this.lampSlots).fill(0);
    while (this.lampCams.length < this.lampSlots) this.lampCams.push(new THREE.PerspectiveCamera(120, 1, 0.3, 17));
    this.flashSlot = this.flashOn ? this.lampSlots : -1;
    this.moonSlot = this.moonOn ? this.lampSlots + (this.flashOn ? 1 : 0) : -1;
    this.moonFarSlot = this.moonFarOn ? this.moonSlot + 1 : -1;
    this.moonCenter.set(Infinity, 0, 0);
    this.farCenter.set(Infinity, 0, 0);
    // Material defines (tap count) change with the tier.
    const taps = Math.max(1, s.get('shadowSoft') | 0);
    this.lights.shadowTaps = taps;
    for (const m of this.lights.litMaterials || []) {
      if (m.defines.SHADOW_TAPS !== taps) { m.defines.SHADOW_TAPS = taps; m.needsUpdate = true; }
    }
  }

  // Renderer.warmup: every depth-only program variant (plain, instanced, instanced with
  // colours, skinned) into the atlas.
  warmup(compile) {
    if (!this.enabled) return;
    const scene = new THREE.Scene(), geo = new THREE.BoxGeometry();
    for (const m of [this.depthStill, this.depthWind]) {
      const tinted = new THREE.InstancedMesh(geo, m, 1), bone = new THREE.Bone(), sk = new THREE.SkinnedMesh(geo, m);
      tinted.setColorAt(0, new THREE.Color());
      sk.add(bone);
      sk.bind(new THREE.Skeleton([bone]));
      scene.add(new THREE.Mesh(geo, m), new THREE.InstancedMesh(geo, m, 1), tinted, sk);
    }
    compile(scene, this.flashCam, this.rt);
  }

  dummyDepth() {
    if (!this.dummy) {
      const d = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
      d.compareFunction = THREE.LessEqualCompare;
      this.dummy = new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: true, depthTexture: d });
      const gl = this.r.gl, prev = gl.getRenderTarget();
      gl.setRenderTarget(this.dummy);
      gl.clear(false, true, false);
      gl.setRenderTarget(prev);
    }
    return this.dummy.depthTexture;
  }

  // Which lamp gets which slot: keep lamps that are still wanted in their slot,
  // give new ones the free slots.
  assign(camPos) {
    const L = this.lights, u = this.u;
    const want = this.wantBuf || (this.wantBuf = []);
    want.length = 0;
    const packed = L.order;
    const count = u.uLampCount.value;
    for (let k = 0; k < count && want.length < this.lampSlots; k++) {
      const l = L.lamps[packed[k]];
      if (!SHADOW_KINDS.has(l.kind)) continue;
      if (l.position.distanceToSquared(camPos) > 40 * 40) continue;
      want.push(l.index);
    }
    for (let s = 0; s < this.lampSlots; s++) {
      if (this.slotLamp[s] >= 0 && !want.includes(this.slotLamp[s])) this.slotLamp[s] = -1;
    }
    for (const li of want) {
      if (this.slotLamp.includes(li)) continue;
      const s = this.slotLamp.indexOf(-1);
      if (s < 0) break;
      this.slotLamp[s] = li;
      this.slotDirty[s] = true;
    }
    // Packed lamp k -> slot (the shader indexes by packed order).
    u.uLampShadow.value.fill(-1);
    for (let k = 0; k < count; k++) {
      const s = this.slotLamp.indexOf(packed[k]);
      if (s >= 0) u.uLampShadow.value[k] = s;
    }
  }

  aimLamp(cam, l) {
    const outer = l.cosOuter < -1.5 ? Math.PI * 0.42 : Math.acos(Math.max(-1, Math.min(1, l.cosOuter)));
    cam.fov = Math.min(150, THREE.MathUtils.radToDeg(outer) * 2 + 8);
    cam.near = l.kind === 'street' ? 0.35 : 0.12;
    cam.far = l.range;
    cam.updateProjectionMatrix();
    cam.position.copy(l.position);
    const dir = l.cosOuter < -1.5 ? _v.set(0, -1, 0) : l.direction;
    _up.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.95) _up.set(0, 0, 1);
    cam.up.copy(_up);
    cam.lookAt(_v.copy(l.position).add(dir));
    cam.updateMatrixWorld();
  }

  setMatrix(slot, cam, normalBias, constBias) {
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.u.uShadowMat.value[slot].multiplyMatrices(BIAS, _m);
    this.u.uShadowBias.value[slot].set(normalBias, constBias, 0, 0);
  }

  // Swap materials to depth-only for the shadow pass. Meshes that aren't world
  // geometry (FX, far lights, lines) are hidden for the pass.
  swapOne(o) {
    if (!o.visible) return;
    const m = o.material;
    if (o.isMesh && m && (m.name === 'WorldMaterial' || m.name === 'TerrainMaterial' || m.name === 'CreatureMaterial') && !o.userData.noShadow) {
      this.swapObjs.push(o);
      this.swapMats.push(m);
      if (m.name === 'TerrainMaterial') this.terrainObjs.push(o);
      if (o.isInstancedMesh) {
        if (o.userData.lod) { o.visible = false; this.lodObjs.push(o); }
        else if (o.userData.shadowCount !== undefined) { this.instObjs.push(o); this.instCounts.push(o.count); }
      }
      o.material = m.uniforms.uWind?.value > 0 ? this.depthWind : this.depthStill;
    } else if (o.isMesh || o.isLine || o.isPoints) {
      o.visible = false;
      this.hidden.push(o);
    }
  }

  begin(scene, camera) {
    this.swapObjs.length = 0;
    this.swapMats.length = 0;
    this.hidden.length = 0;
    this.terrainObjs.length = 0;
    this.instObjs.length = 0;
    this.instCounts.length = 0;
    this.lodObjs.length = 0;
    this.camWasVisible = camera.visible;
    camera.visible = false; // viewmodels (flashlight, carried items) cast nothing
    scene.traverseVisible(this.collect);
  }

  end(camera) {
    this.setTerrain(true);
    for (const o of this.instObjs) o.visible = o.count > 0;
    for (let i = 0; i < this.swapObjs.length; i++) this.swapObjs[i].material = this.swapMats[i];
    for (const o of this.hidden) o.visible = true;
    for (const o of this.lodObjs) o.visible = true;
    camera.visible = this.camWasVisible;
  }

  // Lamp/flashlight passes: no terrain, only trees within SHADOW_DIST of the camera.
  // Moon pass: terrain and the whole near tree bucket.
  setTerrain(on) {
    for (const o of this.terrainObjs) o.visible = on;
    for (let i = 0; i < this.instObjs.length; i++) {
      const o = this.instObjs[i];
      o.count = on ? this.instCounts[i] : o.userData.shadowCount;
      o.visible = o.count > 0;
    }
  }

  // Is a character (anything with a rig) near this lamp?
  busy(l) {
    if (l.kind === 'headlight') return true; // moving lights redraw every frame
    const list = this.r.game.entities?.list;
    if (!list) return false;
    const rr = (l.range + 2) * (l.range + 2);
    for (const e of list) {
      if (!e.rig || !e.object?.visible) continue;
      if (e.position.distanceToSquared(l.position) < rr) return true;
    }
    return false;
  }

  // Point an orthographic moon camera at the box of half-size ext around the
  // camera, 'back' metres up the moonbeam. The centre snaps to whole texels in
  // light space so shadow edges don't crawl as the player walks.
  aimMoon(mc, ext, back, camPos) {
    const dir = this.u.uMoonDir.value, texel = (ext * 2) / this.tile;
    mc.left = mc.bottom = -ext;
    mc.right = mc.top = ext;
    mc.far = back * 2;
    mc.updateProjectionMatrix();
    _up.set(0, 1, 0);
    mc.up.copy(Math.abs(dir.y) > 0.95 ? _up.set(0, 0, 1) : _up);
    mc.position.set(0, 0, 0);
    mc.lookAt(-dir.x, -dir.y, -dir.z);
    mc.updateMatrixWorld();
    _v.copy(camPos).applyMatrix4(_m.copy(mc.matrixWorld).invert());
    _v.x = Math.round(_v.x / texel) * texel;
    _v.y = Math.round(_v.y / texel) * texel;
    _v.z += back;
    _v.applyMatrix4(mc.matrixWorld);
    mc.position.copy(_v);
    mc.updateMatrixWorld();
  }

  renderSlot(slot, cam) {
    const gl = this.r.gl, rt = this.rt;
    const cx = slot % this.cols, cy = Math.floor(slot / this.cols);
    rt.viewport.set(cx * this.tile, cy * this.tile, this.tile, this.tile);
    rt.scissor.copy(rt.viewport);
    gl.setRenderTarget(rt);
    gl.clear(false, true, false);
    gl.render(this.r.scene, cam);
    this.rendered++;
  }

  update(dt) {
    this.rendered = 0;
    if (!this.enabled) return;
    this.frame++;
    const r = this.r, camera = r.camera, u = this.u;
    const camPos = camera.position;
    this.assign(camPos);

    // Lamps: new tiles first, then tiles with a character under them (within
    // the per-tier budget), then one slow refresh for the wind every ~0.4 s.
    const jobs = this.jobs || (this.jobs = []);
    jobs.length = 0;
    for (let s = 0; s < this.lampSlots; s++) if (this.slotLamp[s] >= 0 && this.slotDirty[s]) jobs.push(s);
    let budget = Math.max(0, this.updates - jobs.length);
    for (let s = 0; s < this.lampSlots && budget > 0; s++) {
      if (this.slotLamp[s] < 0 || this.slotDirty[s]) continue;
      if (this.busy(this.lights.lamps[this.slotLamp[s]])) { jobs.push(s); budget--; }
    }
    this.trickle += dt;
    if (!jobs.length && this.trickle > 0.4 && this.lampSlots) {
      this.trickle = 0;
      for (let i = 0; i < this.lampSlots; i++) {
        const s = (this.robin + i) % this.lampSlots;
        if (this.slotLamp[s] >= 0) { jobs.push(s); this.robin = (s + 1) % this.lampSlots; break; }
      }
    }

    const flash = this.flashOn && u.uFlashPos.value.w > 0;
    u.uFlashShadow.value = flash ? this.flashSlot : -1;

    let moon = false;
    if (this.moonOn) {
      this.moonAge += dt;
      const ext = 70;
      // Re-center when the camera has moved a few texels' worth, or every 0.5 s (wind).
      if (camPos.distanceToSquared(this.moonCenter) > 16 || this.moonAge > 0.5) {
        this.moonAge = 0;
        this.aimMoon(this.moonCam, ext, 400, camPos);
        this.moonCenter.copy(camPos);
        moon = true;
      }
      u.uMoonShadow.value = this.moonSlot;
    }
    // The wide cascade: 800 m around the camera at ~0.8 m a texel. It changes
    // slowly (distant wind sway doesn't show), so it's redrawn only when the
    // camera has moved 25 m, or every 3 s.
    let far = false;
    if (this.moonFarOn) {
      this.farAge += dt;
      if (camPos.distanceToSquared(this.farCenter) > 625 || this.farAge > 3) {
        this.farAge = 0;
        this.aimMoon(this.farCam, 400, 900, camPos);
        this.farCenter.copy(camPos);
        far = true;
      }
      u.uMoonShadowFar.value = this.moonFarSlot;
    }

    if (!jobs.length && !flash && !moon && !far) return;
    const gl = r.gl;
    const prevTarget = gl.getRenderTarget();
    this.begin(r.scene, camera);
    this.setTerrain(false);
    for (const s of jobs) {
      const l = this.lights.lamps[this.slotLamp[s]];
      const cam = this.lampCams[s];
      this.aimLamp(cam, l);
      // Normal offset grows with distance: ~1.5 texels of the tile at d.
      const texAng = (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)) / this.tile;
      this.setMatrix(s, cam, texAng * 1.5, 0.0004);
      this.renderSlot(s, cam);
      this.slotDirty[s] = false;
    }
    if (flash) {
      const fp = u.uFlashPos.value, fd = u.uFlashDir.value, fc = this.flashCam;
      fc.position.set(fp.x, fp.y, fp.z);
      _up.set(0, 1, 0);
      fc.up.copy(Math.abs(fd.y) > 0.95 ? _up.set(0, 0, 1) : _up);
      fc.lookAt(fp.x + fd.x, fp.y + fd.y, fp.z + fd.z);
      fc.updateMatrixWorld();
      const texAng = (2 * Math.tan(THREE.MathUtils.degToRad(fc.fov) / 2)) / this.tile;
      this.setMatrix(this.flashSlot, fc, texAng * 1.5, 0.0003);
      this.renderSlot(this.flashSlot, fc);
    }
    if (moon || far) this.setTerrain(true);
    if (moon) {
      const texel = 140 / this.tile;
      this.setMatrix(this.moonSlot, this.moonCam, 0, 0);
      u.uShadowBias.value[this.moonSlot].set(0, 0.0015, texel * 1.5, 0);
      this.renderSlot(this.moonSlot, this.moonCam);
    }
    if (far) {
      for (const o of this.lodObjs) o.visible = true;
      const texel = 800 / this.tile;
      this.setMatrix(this.moonFarSlot, this.farCam, 0, 0);
      u.uShadowBias.value[this.moonFarSlot].set(0, 0.0008, texel * 1.5, 0);
      this.renderSlot(this.moonFarSlot, this.farCam);
      for (const o of this.lodObjs) o.visible = false;
    }
    this.end(camera);
    gl.setRenderTarget(prevTarget);
  }
}
