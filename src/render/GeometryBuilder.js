import * as THREE from 'three';

// Surface ids understood by WorldMaterial's procedural detail.
export const SURF = {
  plain: 0, ground: 1, asphalt: 2, concrete: 3, siding: 4, shingles: 5,
  bark: 6, snow: 7, planks: 8, metal: 9, foliage: 10, brick: 11, glass: 12, chain: 13,
};

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _n = new THREE.Vector3(), _e1 = new THREE.Vector3(), _e2 = new THREE.Vector3();
const _m = new THREE.Matrix4();

// "Hand modeling in code": a tiny immediate-mode mesh builder with a matrix
// stack. Emits flat-shaded, non-indexed triangles with color + surface data,
// so a whole street can be merged into one draw call.
export class GeometryBuilder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.srf = [];
    this.m = new THREE.Matrix4();
    this.stack = [];
    this.flip = false;
    this.color = new THREE.Color(1, 1, 1);
    this.surface = 0;
    this.emissive = 0;
    this.ao = null; // { y0, height, min } darkens vertices near the ground
  }

  get vertexCount() { return this.pos.length / 3; }

  // ---- state --------------------------------------------------------------
  paint(color, surface = this.surface, emissive = 0) {
    this.color.set(color);
    this.surface = surface;
    this.emissive = emissive;
    return this;
  }
  setAO(y0, height = 1.6, min = 0.45) { this.ao = { y0, height, min }; return this; }
  clearAO() { this.ao = null; return this; }

  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m.copy(this.stack.pop()); this.updateFlip(); return this; }
  updateFlip() { this.flip = this.m.determinant() < 0; }
  apply(mat) { this.m.multiply(mat); this.updateFlip(); return this; }
  translate(x, y, z) { return this.apply(_m.makeTranslation(x, y, z)); }
  rotateX(a) { return this.apply(_m.makeRotationX(a)); }
  rotateY(a) { return this.apply(_m.makeRotationY(a)); }
  rotateZ(a) { return this.apply(_m.makeRotationZ(a)); }
  scale(x, y = x, z = x) { return this.apply(_m.makeScale(x, y, z)); }

  // ---- low level ------------------------------------------------------------
  vertex(v, n) {
    this.pos.push(v.x, v.y, v.z);
    this.nor.push(n.x, n.y, n.z);
    let k = 1;
    if (this.ao) {
      const t = Math.min(Math.max((v.y - this.ao.y0) / this.ao.height, 0), 1);
      k = this.ao.min + (1 - this.ao.min) * t * t * (3 - 2 * t);
    }
    this.col.push(this.color.r * k, this.color.g * k, this.color.b * k);
    this.srf.push(this.emissive, this.surface);
  }

  // Triangle in local space; counter-clockwise when seen from the front.
  tri(a, b, c) {
    _a.set(a[0], a[1], a[2]).applyMatrix4(this.m);
    _b.set(b[0], b[1], b[2]).applyMatrix4(this.m);
    _c.set(c[0], c[1], c[2]).applyMatrix4(this.m);
    if (this.flip) { _d.copy(_b); _b.copy(_c); _c.copy(_d); }
    _e1.subVectors(_b, _a);
    _e2.subVectors(_c, _a);
    _n.crossVectors(_e1, _e2);
    const len = _n.length();
    if (len < 1e-12) return;
    _n.multiplyScalar(1 / len);
    this.vertex(_a, _n);
    this.vertex(_b, _n);
    this.vertex(_c, _n);
  }

  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  // Quad whose winding is fixed so its normal points along `out` (local space).
  quadOut(a, b, c, d, out) {
    const ex = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ey = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nx = ex[1] * ey[2] - ex[2] * ey[1];
    const ny = ex[2] * ey[0] - ex[0] * ey[2];
    const nz = ex[0] * ey[1] - ex[1] * ey[0];
    if (nx * out[0] + ny * out[1] + nz * out[2] >= 0) this.quad(a, b, c, d);
    else this.quad(d, c, b, a);
  }

  // ---- primitives -------------------------------------------------------------
  // Axis-aligned box from center and size. skip: { top, bottom, px, nx, pz, nz }
  box(cx, cy, cz, sx, sy, sz, skip = {}) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2;
    const y0 = cy - sy / 2, y1 = cy + sy / 2;
    const z0 = cz - sz / 2, z1 = cz + sz / 2;
    if (!skip.px) this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
    if (!skip.nx) this.quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]);
    if (!skip.pz) this.quad([x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z1]);
    if (!skip.nz) this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]);
    if (!skip.top) this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]);
    if (!skip.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }

  // Box standing on y (base at y instead of centered).
  block(cx, y, cz, sx, sy, sz, skip) { return this.box(cx, y + sy / 2, cz, sx, sy, sz, skip); }

  // Tapered cylinder / frustum along +y.
  cylinder(x, y, z, r0, r1, h, segs = 8, { top = true, bottom = false, phase = 0 } = {}) {
    for (let i = 0; i < segs; i++) {
      const a0 = phase + (i / segs) * Math.PI * 2, a1 = phase + ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const B0 = [x + c0 * r0, y, z + s0 * r0], B1 = [x + c1 * r0, y, z + s1 * r0];
      const T0 = [x + c0 * r1, y + h, z + s0 * r1], T1 = [x + c1 * r1, y + h, z + s1 * r1];
      this.quad(B0, T0, T1, B1);
      if (top && r1 > 0) this.tri([x, y + h, z], T1, T0);
      if (bottom && r0 > 0) this.tri([x, y, z], B0, B1);
    }
    return this;
  }

  cone(x, y, z, r, h, segs = 8, opts = {}) { return this.cylinder(x, y, z, r, 0, h, segs, { top: false, bottom: true, ...opts }); }

  // Generalized tube through points with per-point radius (branches, lamp arms, wires).
  tube(points, radii, segs = 6, { capEnd = true } = {}) {
    const rings = [];
    const t = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3();
    let prevN = null;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const q = points[Math.min(i + 1, points.length - 1)], o = points[Math.max(i - 1, 0)];
      t.subVectors(q, o).normalize();
      if (prevN) n.copy(prevN).addScaledVector(t, -prevN.dot(t)).normalize();
      else {
        n.set(0, 1, 0);
        if (Math.abs(t.y) > 0.9) n.set(1, 0, 0);
        n.addScaledVector(t, -n.dot(t)).normalize();
      }
      prevN = n.clone();
      b.crossVectors(t, n);
      const ring = [];
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const ca = Math.cos(a) * radii[i], sa = Math.sin(a) * radii[i];
        ring.push([p.x + n.x * ca + b.x * sa, p.y + n.y * ca + b.y * sa, p.z + n.z * ca + b.z * sa]);
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      const p = points[i];
      for (let k = 0; k < segs; k++) {
        const k1 = (k + 1) % segs;
        const A = rings[i][k], B = rings[i][k1], C = rings[i + 1][k1], D = rings[i + 1][k];
        const out = [(A[0] + B[0]) / 2 - p.x, (A[1] + B[1]) / 2 - p.y, (A[2] + B[2]) / 2 - p.z];
        this.quadOut(A, B, C, D, out);
      }
    }
    if (capEnd) {
      const last = rings[rings.length - 1], p = points[points.length - 1];
      const dir = new THREE.Vector3().subVectors(p, points[points.length - 2]).normalize();
      for (let k = 0; k < segs; k++) {
        const A = last[k], B = last[(k + 1) % segs];
        this.quadOut([p.x, p.y, p.z], A, B, [p.x, p.y, p.z], [dir.x, dir.y, dir.z]);
      }
    }
    return this;
  }

  // Merge another builder's output (already in world space).
  merge(other) {
    for (const v of other.pos) this.pos.push(v);
    for (const v of other.nor) this.nor.push(v);
    for (const v of other.col) this.col.push(v);
    for (const v of other.srf) this.srf.push(v);
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(this.srf, 2));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
