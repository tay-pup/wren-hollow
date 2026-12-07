// Cuts a piece of the real, built town out of the running game for the loading
// screen (ui/loadscene/): every mesh near the home, kept in its own frame with
// its world matrix and material settings, the lamps, the title's snow atmosphere,
// and two camera shots taken from the title screen's own. The loading screen draws
// it with the game's renderer while the town builds.
//
// Run in the browser console on the title screen (localhost, dev server):
//   const m = await import('/tools/loadscene/export.js?' + Date.now()); await m.exportScene();
// It saves assets/loadscene/street.json and street.bin.gz through serve.mjs.
// Re-run whenever the town around the home changes (houses, lamps, trees).
import * as THREE from 'three';

const R = 150;          // metres around the home that are kept

const _v = new THREE.Vector3(), _m = new THREE.Matrix4();

export async function exportScene({ radius = R, name = 'street' } = {}) {
  const g = window.wren, w = g.world, home = w.landmarks.home;
  const C = new THREE.Vector3(home.porch.x, 0, home.porch.z);
  const chunks = [];          // typed arrays, in order
  let offset = 0;
  const put = (arr) => {
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { chunks.push(new Uint8Array(pad)); offset += pad; }
    const at = offset;
    chunks.push(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
    offset += arr.byteLength;
    return at;
  };
  const TYPES = { Float32Array: 'f32', Int8Array: 'i8', Uint8Array: 'u8', Uint16Array: 'u16', Uint32Array: 'u32', Int16Array: 'i16' };

  // textures (mapped model materials): JPEG, packed in the same buffer
  const textures = [], texIndex = new Map();
  async function texture(tex) {
    if (!tex?.image) return -1;
    if (texIndex.has(tex.uuid)) return texIndex.get(tex.uuid);
    const img = tex.image, c = document.createElement('canvas');
    const s = Math.min(1024, img.width || 1024) / (img.width || 1024);
    c.width = Math.max(1, Math.round((img.width || 1) * s)); c.height = Math.max(1, Math.round((img.height || 1) * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
    const at = put(new Uint8Array(await blob.arrayBuffer()));
    const i = textures.length;
    textures.push({ at, bytes: blob.size, flipY: tex.flipY, wrap: tex.wrapS === THREE.RepeatWrapping, srgb: tex.colorSpace === THREE.SRGBColorSpace });
    texIndex.set(tex.uuid, i);
    return i;
  }

  // the paved-ground map, cropped to the area
  let pave = null;
  const tm = w.terrainMat;
  if (tm?.uniforms.uPave) {
    const t = tm.uniforms.uPave.value, rect = tm.uniforms.uPaveRect.value, n = t.image.width, cell = rect.z / n;
    const span = Math.ceil((radius * 2 + 40) / cell), i0 = Math.floor((C.x - radius - 20 - rect.x) / cell), j0 = Math.floor((C.z - radius - 20 - rect.y) / cell);
    const d = new Uint8Array(span * span);
    for (let j = 0; j < span; j++) for (let i = 0; i < span; i++) {
      const ii = i0 + i, jj = j0 + j;
      d[j * span + i] = ii >= 0 && jj >= 0 && ii < n && jj < n ? t.image.data[jj * n + ii] : 0;
    }
    pave = { at: put(d), n: span, rect: [rect.x + i0 * cell, rect.y + j0 * cell, span * cell, span * cell] };
  }

  const meshes = [];
  let tris = 0;
  const objs = [];
  g.scene.traverse((o) => { if ((o.isMesh || o.isLineSegments) && !o.isSkinnedMesh && o.name !== 'terrain') objs.push(o); });
  // The terrain frees its arrays once a tile is on the GPU: build the tiles the
  // quadtree wants around the home again, fresh.
  const T = w.terrain;
  for (const nd of T.select({ x: C.x, z: C.z })) {
    if (Math.max(Math.abs(nd.cx - C.x) - nd.size / 2, 0) ** 2 + Math.max(Math.abs(nd.cz - C.z) - nd.size / 2, 0) ** 2 > radius * radius) continue;
    const mesh = new THREE.Mesh(T.buildTile(nd.cx, nd.cz, nd.size), tm);
    objs.push(mesh);
  }
  for (const o of objs) {
    const m = o.material;
    if (!m || Array.isArray(m)) continue;
    const kind = m.name === 'WorldMaterial' ? 'world' : m.name === 'TerrainMaterial' ? 'terrain' : m.name === 'LineMaterial' ? 'line' : null;
    if (!kind) continue;
    o.updateMatrixWorld();
    const geo = o.geometry, pos = geo.attributes.position, idx = geo.index;
    // instances near the home (kept as instances: wind sway works in the object's frame)
    let inst = null;
    if (o.isInstancedMesh) {
      const keep = [];
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, _m);
        _v.setFromMatrixPosition(_m).applyMatrix4(o.matrixWorld);
        if (Math.hypot(_v.x - C.x, _v.z - C.z) < radius) keep.push(i);
      }
      if (!keep.length) continue;
      const mats = new Float32Array(keep.length * 16);
      keep.forEach((i, k) => { o.getMatrixAt(i, _m); mats.set(_m.elements, k * 16); });
      let cols = null;
      if (o.instanceColor) { cols = new Float32Array(keep.length * 3); keep.forEach((i, k) => cols.set(o.instanceColor.array.subarray(i * 3, i * 3 + 3), k * 3)); }
      inst = { count: keep.length, at: put(mats), colors: cols ? put(cols) : -1 };
    }
    // triangles (or line segments) near the home; vertices re-indexed
    const per = o.isLineSegments ? 2 : 3;
    const nPrim = (idx ? idx.count : pos.count) / per;
    const keepV = new Int32Array(pos.count).fill(-1);
    const out = [];
    let nv = 0;
    for (let p = 0; p < nPrim; p++) {
      let cx = 0, cz = 0;
      const vs = [];
      for (let k = 0; k < per; k++) {
        const vi = idx ? idx.getX(p * per + k) : p * per + k;
        vs.push(vi);
        if (!inst) { _v.fromBufferAttribute(pos, vi).applyMatrix4(o.matrixWorld); cx += _v.x; cz += _v.z; }
      }
      if (!inst && Math.hypot(cx / per - C.x, cz / per - C.z) > radius) continue;
      for (const vi of vs) { if (keepV[vi] < 0) keepV[vi] = nv++; out.push(keepV[vi]); }
    }
    if (!out.length) continue;
    const src = new Int32Array(nv);
    for (let i = 0; i < keepV.length; i++) if (keepV[i] >= 0) src[keepV[i]] = i;
    const attrs = {};
    for (const [an, a] of Object.entries(geo.attributes)) {
      const sz = a.itemSize;
      let arr;
      if (an === 'normal') {
        arr = new Int8Array(nv * sz);
        for (let i = 0; i < nv; i++) for (let c = 0; c < sz; c++) arr[i * sz + c] = Math.round(THREE.MathUtils.clamp(a.getComponent(src[i], c), -1, 1) * 127);
        attrs[an] = { at: put(arr), type: 'i8', size: sz, norm: true };
        continue;
      }
      if (an === 'color') {
        let max = 0;
        for (let i = 0; i < nv; i++) for (let c = 0; c < sz; c++) max = Math.max(max, a.getComponent(src[i], c));
        if (max <= 1) {
          arr = new Uint8Array(nv * sz);
          // sqrt-encoded: dark albedos keep their precision in 8 bits
          for (let i = 0; i < nv; i++) for (let c = 0; c < sz; c++) arr[i * sz + c] = Math.round(Math.sqrt(Math.max(0, a.getComponent(src[i], c))) * 255);
          attrs[an] = { at: put(arr), type: 'u8', size: sz, sqrt: true };
          continue;
        }
      }
      arr = new Float32Array(nv * sz);
      for (let i = 0; i < nv; i++) for (let c = 0; c < sz; c++) arr[i * sz + c] = a.getComponent(src[i], c);
      attrs[an] = { at: put(arr), type: 'f32', size: sz };
    }
    const index = nv < 65536 ? new Uint16Array(out) : new Uint32Array(out);
    const u = m.uniforms;
    meshes.push({
      kind, lines: !!o.isLineSegments, verts: nv, index: { at: put(index), type: TYPES[index.constructor.name], count: index.length },
      attrs, inst, matrix: o.matrixWorld.toArray(),
      side: m.side, wind: u.uWind?.value ?? 0, emissiveBoost: u.uEmissiveBoost?.value ?? 1,
      tint: u.uTint ? u.uTint.value.getHex() : 0xffffff, forestDist: u.uForestDist?.value ?? 600,
      lod: m.defines?.LOD_FADE !== undefined ? u.uLod.value.toArray() : null,
      map: m.defines?.MAPPED !== undefined ? await texture(u.uMap?.value) : -1,
      lineColor: kind === 'line' ? u.uColor.value.getHex() : null,
      userData: { lod: o.userData.lod, shadowCount: o.userData.shadowCount, noShadow: o.userData.noShadow },
      renderOrder: o.renderOrder,
    });
    tris += (out.length / per) * (inst ? inst.count : 1);
  }

  // every lamp in town (as they are now; the far ones are FarLights' dots), but not
  // the title's passing cars
  const lamps = [];
  for (const l of g.lights.lamps) {
    if (l.kind === 'headlight') continue;
    lamps.push({
      position: l.position.toArray(), color: l.color.getHex(), intensity: l.intensity, range: l.range,
      direction: l.direction.toArray(), outer: l.cosOuter < -1.5 ? null : Math.acos(l.cosOuter), inner: Math.acos(l.cosInner),
      kind: l.kind, cone: l.cone, halo: l.halo, on: l.on,
    });
  }

  // Two shots: standing in the street up from the house, looking down it along the
  // line of lamps; then high over the block (the title's own 'settings' shot).
  // Each drifts slowly.
  const ts = g.titleScreen, shots = [];
  const rd = ts?.road;
  if (rd) {
    const at = (d, side, y) => { const x = rd.x + rd.tx * d - rd.tz * side, z = rd.z + rd.tz * d + rd.tx * side; return [x, w.heightAt(x, z) + y, z]; };
    shots.push({ pos: at(-34, -1.2, 1.55), look: at(30, 2.5, 2.2), fov: 50, drift: [rd.tx * 0.32, 0, rd.tz * 0.32] });
  }
  const S = ts?.shots?.settings;
  if (S) {
    const along = new THREE.Vector3().subVectors(S.look, S.pos).setY(0).normalize().multiplyScalar(0.16);
    shots.push({ pos: S.pos.toArray(), look: S.look.toArray(), fov: S.fov, drift: [along.x, -0.03, along.z] });
  }

  const atm = g.renderer.atmosphere.profiles.get(w.titleAtmosphere || 'title_snow');
  const head = {
    version: 1, made: new Date().toISOString(), center: [C.x, C.z], radius, tris: Math.round(tris),
    atmosphere: atm, shots, lamps, meshes, textures, pave, bytes: offset,
  };
  const blob = new Blob(chunks);
  const gz = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const save = (file, body, type) => fetch('/__save/assets/loadscene/' + file, { method: 'PUT', headers: { 'Content-Type': type }, body });
  const r1 = await save(name + '.json', JSON.stringify(head), 'application/json');
  const r2 = await save(name + '.bin.gz', gz, 'application/octet-stream');
  return { ok: r1.ok && r2.ok, meshes: meshes.length, tris: head.tris, lamps: lamps.length, textures: textures.length, raw: offset, gz: gz.byteLength, shots: shots.length };
}
