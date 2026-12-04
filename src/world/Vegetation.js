import * as THREE from 'three';

// Distance-sorted instancing for trees and other repeated props.
// Every variant owns two InstancedMeshes for the whole map: `near` (full
// detail) and `far` (low-poly LOD). Whenever the camera has moved a few meters
// the visible instances are re-bucketed by distance and only the used range of
// the instance buffers is uploaded. Result: 2 draw calls per variant no matter
// how big the forest is, and full detail only where you can see it.
const REFRESH_MOVE = 4;   // meters of camera travel before re-bucketing
// Near instances within this distance are written first, so shadow passes can
// draw just them (mesh.userData.shadowCount; render/ShadowAtlas.js).
export const SHADOW_DIST = 35;

export class Vegetation {
  constructor(scene, { nearDist = 65, farDist = 420 } = {}) {
    this.scene = scene;
    this.nearDist = nearDist;
    this.farDist = farDist;
    this.sets = [];
    this.last = new THREE.Vector3(Infinity, 0, 0);
    this.stats = { near: 0, far: 0 };
    // Optional (x, y, z) -> bool: is a point at this spot visible through the fog?
    // Checked once per 32 m cell per refresh, for trees past 120 m.
    this.visibleAt = null;
    this.fogCells = new Map();
  }

  // items: [{x,y,z,ry,s,tint}]
  add(id, variant, items) {
    const n = items.length;
    if (!n) return;
    const mats = new Float32Array(n * 16), cols = new Float32Array(n * 3), xz = new Float32Array(n * 2);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    items.forEach((it, i) => {
      q.setFromAxisAngle(up, it.ry);
      m.compose(p.set(it.x, it.y, it.z), q, sc.setScalar(it.s));
      m.toArray(mats, i * 16);
      cols[i * 3] = cols[i * 3 + 1] = cols[i * 3 + 2] = it.tint;
      xz[i * 2] = it.x;
      xz[i * 2 + 1] = it.z;
    });
    const make = (geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, variant.material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false; // spans the whole map; bucketing does the culling
      mesh.matrixAutoUpdate = false;
      mesh.name = id;
      this.scene.add(mesh);
      return mesh;
    };
    const far = variant.lod ? make(variant.lod) : null;
    if (far) far.userData.lod = true;
    this.sets.push({
      id, n, mats, cols, xz,
      maxDist: variant.maxDist ?? this.farDist,
      near: make(variant.geometry),
      far,
    });
  }

  setFarDist(d) {
    for (const s of this.sets) if (s.maxDist === this.farDist) s.maxDist = d;
    this.farDist = d;
    this.last.set(Infinity, 0, 0);
  }

  refresh(cam) {
    const near2 = this.nearDist * this.nearDist;
    let nn = 0, nf = 0;
    const fogTest = this.visibleAt, cells = this.fogCells;
    cells.clear();
    const fogOK = (x, y, z) => {
      const ix = Math.floor(x / 32), iz = Math.floor(z / 32), k = ix * 73856093 ^ iz * 19349663;
      let v = cells.get(k);
      if (v === undefined) { v = fogTest(ix * 32 + 16, y + 12, iz * 32 + 16); cells.set(k, v); }
      return v;
    };
    for (const s of this.sets) {
      const max2 = s.maxDist * s.maxDist;
      const nearM = s.near.instanceMatrix.array, nearC = s.near.instanceColor.array;
      const farM = s.far?.instanceMatrix.array, farC = s.far?.instanceColor.array;
      let a = 0, b = 0;
      const sh2 = SHADOW_DIST * SHADOW_DIST;
      // Pass 1: instances close enough to cast lamp/flashlight shadows.
      for (let i = 0; i < s.n; i++) {
        const dx = s.xz[i * 2] - cam.x, dz = s.xz[i * 2 + 1] - cam.z;
        if (dx * dx + dz * dz >= sh2 || dx * dx + dz * dz > max2) continue;
        nearM.set(s.mats.subarray(i * 16, i * 16 + 16), a * 16);
        nearC.set(s.cols.subarray(i * 3, i * 3 + 3), a * 3);
        a++;
      }
      s.near.userData.shadowCount = a;
      // Pass 2: everything else.
      for (let i = 0; i < s.n; i++) {
        const dx = s.xz[i * 2] - cam.x, dz = s.xz[i * 2 + 1] - cam.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > max2 || (d2 < sh2 && d2 <= max2)) continue;
        if (fogTest && d2 > 14400 && !fogOK(s.xz[i * 2], s.mats[i * 16 + 13], s.xz[i * 2 + 1])) continue;
        if (d2 < near2 || !s.far) {
          nearM.set(s.mats.subarray(i * 16, i * 16 + 16), a * 16);
          nearC.set(s.cols.subarray(i * 3, i * 3 + 3), a * 3);
          a++;
        } else {
          farM.set(s.mats.subarray(i * 16, i * 16 + 16), b * 16);
          farC.set(s.cols.subarray(i * 3, i * 3 + 3), b * 3);
          b++;
        }
      }
      this.commit(s.near, a);
      if (s.far) this.commit(s.far, b);
      nn += a; nf += b;
    }
    this.stats.near = nn;
    this.stats.far = nf;
  }

  commit(mesh, count) {
    mesh.count = count;
    mesh.visible = count > 0;
    for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }

  update(camera, force = false) {
    const c = camera.position;
    const dx = c.x - this.last.x, dz = c.z - this.last.z;
    if (!force && dx * dx + dz * dz < REFRESH_MOVE * REFRESH_MOVE) return;
    this.last.copy(c);
    this.refresh(c);
  }
}
