import * as THREE from 'three';
import { Terrain } from './Terrain.js';
import { Colliders } from './Colliders.js';
import { Zones } from './Zones.js';
import { Weather } from './Weather.js';
import { GeometryBuilder } from '../render/GeometryBuilder.js';
import { createWorldMaterial, createLineMaterial } from '../render/WorldMaterial.js';
import { LampFX } from '../render/LampFX.js';
import { FarLights } from '../render/FarLights.js';
import { Vegetation } from './Vegetation.js';
import { buildAlder } from './regions/alder.js';
import { buildForest } from './regions/forest.js';
import { buildFruitport } from './regions/fruitport.js';
import { MapData } from './MapData.js';
import { loadModelScenes } from './Models.js';
import { loadSurfaceTextures } from '../render/SurfaceTextures.js';

const CELL = 96;        // merged static geometry
const _near = new THREE.Vector3();

// The world: terrain, static geometry merged per 96 m cell, instanced
// vegetation, colliders, walkable platforms, zones, weather and lamp FX.
// Regions are separate files in world/regions/ that write into it.
export class World {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.lights = game.lights;
    this.terrain = new Terrain();
    this.colliders = new Colliders();
    this.zones = new Zones(game);
    this.cells = new Map();
    this.cullables = [];
    this.platforms = [];
    this.landmarks = {};
    this.houses = [];
    this.spawnPoint = new THREE.Vector3(0, 0, 0);
    this.spawnYaw = 0;
    this.defaultAtmosphere = 'default';
    this.viewDist = game.settings.get('viewDistance');
    this.forestDist = { value: game.settings.get('forestDistance') };
    this.fogCull = 0.002;   // town cells whose nearest point is fogged below this transmittance aren't drawn
    this.instances = new Map(); // variant -> [{x,y,z,ry,s,tint}]
    this.variants = new Map();  // variant -> { geometry, lod, material, collider, maxDist }
  }

  // The real map (Fruitport, docs/world/CITY.md). If it can't load, the old
  // invented valley is built instead, so the game always starts.
  // progress: core/LoadProgress.js (optional; the loading screen)
  async load(progress = null) {
    try {
      await progress?.stage('map');
      let got = 0;
      const EXPECT = 14.5e6;   // the map files, bytes (re-measure when the map is rebuilt)
      this.map = await MapData.load(undefined, progress ? (d) => { got += d; progress.set(got / EXPECT); } : null);
      await progress?.stage('models');
      this.terrain = new Terrain({ map: this.map });
      // downloaded building models (local only; none is fine), before anything is drawn
      // Chromebook: only the story houses (the downloaded models run 12k-100k triangles
      // each); every other house there is built from the map data
      const tier = this.game.settings.tier;
      loadSurfaceTextures();   // siding, shingle, brick and plank scans (fade in when ready)
      this.modelScenes = await loadModelScenes(tier, tier === 'chromebook' ? ['suburban_v2', 'ranch_style', 'old_wooden_enterable'] : undefined,
        progress ? (n, of) => progress.set(n / of) : null);
    } catch (e) {
      console.warn('[world] map failed to load, building the old valley', e);
      this.map = null;
    }
  }

  heightAt(x, z) { return this.terrain.heightAt(x, z); }

  // Walkable height: terrain, or a raised platform (porch, step) if close enough to step onto.
  groundAt(x, z, feetY = Infinity) {
    let h = this.terrain.heightAt(x, z);
    // inside a house you can enter, its floors replace the (never flat) ground
    if (this.interiors) {
      for (const it of this.interiors) {
        if (!it.near(x, z)) continue;
        const f = it.groundAt(x, z, feetY);
        if (!Number.isNaN(f)) { h = f; break; }
      }
    }
    for (const p of this.platforms) {
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      if (p.rot) {
        // turned platform: test in its own frame
        const dx = x - p.cx, dz = z - p.cz;
        if (Math.abs(dx * p.c - dz * p.s) > p.hx || Math.abs(dx * p.s + dz * p.c) > p.hz) continue;
      }
      if (p.top > h && p.top <= feetY + 0.45) h = p.top;
    }
    return h;
  }

  // Distance along a ray to the first terrain or collider hit (Infinity if none).
  // Terrain is marched in 0.6 m steps then refined; cheap enough for a few rays a frame.
  raycast(o, d, maxT = 40) {
    let hit = this.colliders.raycast(o.x, o.y, o.z, d.x, d.y, d.z, maxT);
    const limit = Math.min(maxT, hit);
    let prevT = 0, prevAbove = o.y - this.terrain.heightAt(o.x, o.z);
    if (prevAbove < 0) return 0;
    for (let t = 0.6; t <= limit; t += t < 8 ? 0.6 : 1.5) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const above = y - this.terrain.heightAt(x, z);
      if (above <= 0) {
        let a = prevT, b = t;
        for (let i = 0; i < 5; i++) {
          const m = (a + b) / 2;
          if (o.y + d.y * m - this.terrain.heightAt(o.x + d.x * m, o.z + d.z * m) > 0) a = m; else b = m;
        }
        return Math.min(hit, b);
      }
      prevT = t;
      prevAbove = above;
    }
    return hit;
  }

  // Walls of the houses you can enter (world/Interior.js).
  resolveInteriors(pos, radius, height) {
    if (!this.interiors) return false;
    let hit = false;
    for (const it of this.interiors) hit = it.resolve(pos, radius, height) || hit;
    return hit;
  }

  addPlatform(cx, cz, sx, sz, top, rot = 0) {
    if (!rot) { this.platforms.push({ minX: cx - sx / 2, maxX: cx + sx / 2, minZ: cz - sz / 2, maxZ: cz + sz / 2, top }); return; }
    const c = Math.cos(rot), s = Math.sin(rot), hx = sx / 2, hz = sz / 2;
    const ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
    this.platforms.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, top, rot: true, cx, cz, c, s, hx, hz });
  }

  cell(x, z) {
    const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
    const key = `${ix},${iz}`;
    let c = this.cells.get(key);
    if (!c) this.cells.set(key, (c = new GeometryBuilder()));
    return c;
  }

  addCullable(object, maxDist = this.viewDist) {
    const sphere = object.geometry?.boundingSphere?.clone() ?? new THREE.Sphere(object.position.clone(), 10);
    sphere.applyMatrix4(object.matrixWorld);
    this.cullables.push({ object, sphere, maxDist });
  }

  // Vegetation and repeated props: register a variant once, place many.
  // `lod` is an optional low-poly geometry used beyond ~65 m; `maxDist` culls small props early.
  defineVariant(id, geometry, { material = this.mat, collider = 0, colliderHeight = 8, lod = null, maxDist } = {}) {
    this.variants.set(id, { geometry, lod, material, collider, colliderHeight, maxDist });
  }

  place(id, x, y, z, ry = 0, s = 1, tint = 1) {
    const v = this.variants.get(id);
    if (v.collider > 0) this.colliders.addCircle(x, z, v.collider * s, y - 1, y + v.colliderHeight * s, id);
    let list = this.instances.get(id);
    if (!list) this.instances.set(id, (list = []));
    list.push({ x, y, z, ry, s, tint });
  }

  // The paved-ground map as a texture for the terrain shader (WorldMaterial PAVE):
  // 1 m cells, or 2 m on the small tiers (a quarter of the memory).
  paveTexture() {
    const P = this.map?.pave;
    if (!P) return null;
    let data = P.data, n = P.nx, cell = P.cell;
    const tier = this.game.settings.tier;
    if (tier === 'chromebook' || tier === 'low') {
      const h = n >> 1, d = new Uint8Array(h * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) {
        const k = j * 2 * n + i * 2;
        d[j * h + i] = (data[k] + data[k + 1] + data[k + n] + data[k + n + 1]) >> 2;
      }
      data = d; n = h; cell *= 2;
    }
    const tex = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return { texture: tex, rect: new THREE.Vector4(P.x0, P.z0, n * cell, n * cell) };
  }

  async build(progress = null) {
    const r = this.game.renderer;
    this.mat = createWorldMaterial(this.lights);
    this.treeMat = createWorldMaterial(this.lights, { wind: 1 });
    this.doubleMat = createWorldMaterial(this.lights, { side: THREE.DoubleSide });
    this.terrainMat = createWorldMaterial(this.lights, { terrain: true, forestDist: this.forestDist, pave: this.paveTexture() });
    this.lineMat = createLineMaterial(this.lights);

    const t = [performance.now()];
    const lap = () => { t.push(performance.now()); return (t[t.length - 1] - t[t.length - 2]).toFixed(0); };
    const s = this.game.settings;
    this.terrain.detail = s.get('terrainDetail');
    this.terrain.viewDist = s.get('viewDistance');
    await progress?.stage('terrain');
    this.terrain.build(this.scene, this.terrainMat);
    const tTerrain = lap();
    const ctx = { lights: this.lights, colliders: this.colliders, world: this, group: null };
    if (this.map) await buildFruitport(this, ctx, progress);
    else buildAlder(this, ctx);
    const tTown = lap();
    if (!this.map) buildForest(this, ctx);
    const tForest = lap();

    // Static cells -> one mesh each.
    await progress?.stage('meshes');
    let nCell = 0;
    const cellCount = this.cells.size;
    for (const [, b] of this.cells) {
      if (progress && (++nCell & 15) === 0) await progress.tick(nCell / cellCount);
      if (b.vertexCount === 0) continue;
      const mesh = new THREE.Mesh(b.build(), this.mat);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrixWorld();
      this.scene.add(mesh);
      this.addCullable(mesh);
    }
    this.cells.clear();

    // Instanced variants -> distance-bucketed near/far meshes (see Vegetation.js).
    this.vegetation = new Vegetation(this.scene, { farDist: s.get('forestDistance'), lights: this.lights });
    // Don't draw what the fog hides completely (trees and terrain tiles).
    const cam = this.game.camera.position, atm = this.game.renderer.atmosphere;
    const fogVisible = (x, y, z) => atm.transmittance(cam, _near.set(x, y, z)) > this.fogCull;
    this.vegetation.visibleAt = fogVisible;
    this.terrain.visibleAt = fogVisible;
    for (const [id, list] of this.instances) this.vegetation.add(id, this.variants.get(id), list);
    this.instances.clear();

    this.lampFX = new LampFX(r);
    this.lampFX.build();
    this.farLights = new FarLights(r);
    this.farLights.build();
    this.lights.buildGlows();
    this.weather = new Weather(this.game);
    // Fine terrain around the start, so the first frame has no coarse tiles.
    await progress?.stage('settle');
    this.terrain.settle(this.spawnPoint);
    const tTiles = lap();
    s.onChange((key, value) => {
      if (key === 'viewDistance') { this.viewDist = value; this.terrain.viewDist = value; this.terrain.lastCam.set(Infinity, 0, 0); }
      if (key === 'terrainDetail') { this.terrain.detail = value; this.terrain.lastCam.set(Infinity, 0, 0); }
      if (key === 'forestDistance') { this.forestDist.value = value; this.vegetation.setFarDist(value); }
    });
    const tRest = lap();
    this.buildTimes = { terrain: +tTerrain, town: +tTown, forest: +tForest, meshes: +tRest, tiles: +tTiles, total: Math.round(t[t.length - 1] - t[0]) };
    console.info('[world] built', this.buildTimes);
  }

  update(dt, game) {
    const cam = game.camera.position;
    const atm = game.renderer.atmosphere;
    for (const c of this.cullables) {
      const dist = c.sphere.center.distanceTo(cam);
      const d = dist - c.sphere.radius;
      let vis = d < Math.min(c.maxDist, this.viewDist);
      // Fog culling: skip town cells the fog hides completely from here.
      if (vis && d > 60) {
        _near.copy(c.sphere.center).lerp(cam, c.sphere.radius / dist);
        vis = atm.transmittance(cam, _near) > this.fogCull;
      }
      c.object.visible = vis;
    }
    this.terrain.update(cam, game.settings.tier === 'chromebook' ? 1.2 : 2);
    this.vegetation.update(game.camera);
    this.farLights.update();
    if (game.state === 'playing' || game.state === 'cutscene') this.zones.update(game.player.position);
    this.lampFX.update();
    this.weather.update(dt);
  }
}
