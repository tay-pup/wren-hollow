import * as THREE from 'three';
import { GeometryBuilder } from '../render/GeometryBuilder.js';

// Procedural humanoid: a 19-bone skeleton plus a smooth-skinned mesh built
// from lofted limb segments. Joints blend 50/50 between neighbouring bones,
// so elbows, knees and the spine bend without tearing. Characters face +z.

export const BONES = ['hips', 'spine', 'chest', 'neck', 'head',
  'clavL', 'armL', 'foreL', 'handL', 'clavR', 'armR', 'foreR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  clavL: 'chest', armL: 'clavL', foreL: 'armL', handL: 'foreL',
  clavR: 'chest', armR: 'clavR', foreR: 'armR', handR: 'foreR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };

export const PRESETS = {
  townsfolk: {
    leg: [0.46, 0.45], foot: [0.25, 0.08], spine: [0.2, 0.25], neck: 0.09, head: 0.23,
    shoulder: 0.19, arm: [0.3, 0.27], hand: 0.17,
    r: { hips: 0.16, waist: 0.14, chest: 0.18, neck: 0.055, head: 0.105, arm: 0.052, fore: 0.044, hand: 0.038, thigh: 0.085, shin: 0.058, foot: 0.05 },
    depth: 0.72, hat: 'fedora', coat: true, eyes: null,
    colors: { skin: '#5b4538', coat: '#1d1c22', pants: '#1a1a1f', shoes: '#0e0e10', hat: '#141417' },
  },
  leaning: {
    leg: [1.0, 0.98], foot: [0.3, 0.06], spine: [0.32, 0.34], neck: 0.22, head: 0.2,
    shoulder: 0.17, arm: [0.82, 0.8], hand: 0.32, fingers: 4,
    r: { hips: 0.1, waist: 0.065, chest: 0.11, neck: 0.03, head: 0.1, arm: 0.032, fore: 0.026, hand: 0.03, thigh: 0.05, shin: 0.034, foot: 0.03 },
    depth: 0.6, hat: null, coat: false, eyes: { color: '#ff1d10', glow: 9, size: 0.018, spread: 0.045 },
    colors: { skin: '#0b0b0d', coat: '#0b0b0d', pants: '#0b0b0d', shoes: '#0b0b0d', hat: '#0b0b0d' },
  },
};

export class HumanoidRig {
  constructor(material, preset = 'townsfolk', overrides = {}) {
    const P = { ...PRESETS[preset], ...overrides };
    P.colors = { ...PRESETS[preset].colors, ...(overrides.colors || {}) };
    this.P = P;
    this.joints = this.layoutJoints(P);
    this.bones = {};
    const list = BONES.map((name) => {
      const b = new THREE.Bone();
      b.name = name;
      this.bones[name] = b;
      return b;
    });
    for (const name of BONES) {
      const b = this.bones[name], parent = PARENT[name];
      const j = this.joints[name];
      if (parent) {
        this.bones[parent].add(b);
        b.position.subVectors(j, this.joints[parent]);
      } else b.position.copy(j);
    }
    this.rest = Object.fromEntries(BONES.map((n) => [n, this.bones[n].position.clone()]));

    const geometry = this.buildGeometry(P);
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.add(this.bones.hips);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(list));
    this.mesh.frustumCulled = false;
    this.object = new THREE.Group();
    this.object.add(this.mesh);
    this.height = this.joints.headTop.y;
  }

  layoutJoints(P) {
    const J = {};
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    const hipY = P.leg[0] + P.leg[1] + P.foot[1];
    J.hips = v(0, hipY, 0);
    J.spine = v(0, hipY + 0.08, 0);
    J.chest = v(0, J.spine.y + P.spine[0], 0);
    J.neck = v(0, J.chest.y + P.spine[1], 0);
    J.head = v(0, J.neck.y + P.neck, 0);
    J.headTop = v(0, J.head.y + P.head, 0);
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      const a = 0.1;
      J['clav' + k] = v(s * 0.03, J.neck.y - 0.05, 0);
      J['arm' + k] = v(s * P.shoulder, J.neck.y - 0.07, 0);
      J['fore' + k] = J['arm' + k].clone().add(v(s * Math.sin(a) * P.arm[0], -Math.cos(a) * P.arm[0], 0));
      J['hand' + k] = J['fore' + k].clone().add(v(s * Math.sin(a * 0.6) * P.arm[1], -Math.cos(a * 0.6) * P.arm[1], 0.03));
      J['handEnd' + k] = J['hand' + k].clone().add(v(0, -P.hand, 0.01));
      J['thigh' + k] = v(s * P.r.hips * 0.55, hipY - 0.05, 0);
      J['shin' + k] = J['thigh' + k].clone().add(v(0, -P.leg[0] + 0.05, 0.01));
      J['foot' + k] = J['shin' + k].clone().add(v(0, -P.leg[1], -0.01));
      J['toe' + k] = v(J['foot' + k].x, 0.02, J['foot' + k].z + P.foot[0] * 0.75);
    }
    return J;
  }

  buildGeometry(P) {
    const pos = [], nor = [], col = [], srf = [], skI = [], skW = [], idx = [];
    const bi = (n) => BONES.indexOf(n);
    const color = new THREE.Color();
    const d = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3();

    // Loft a limb segment from joint a to joint e.
    const seg = (bone, a, e, radius, { parent = null, child = null, rings = 5, sides = 10, aspect = P.depth, paint, capStart = false, capEnd = false }) => {
      color.set(paint);
      d.subVectors(e, a).normalize();
      n.set(1, 0, 0);
      if (Math.abs(d.x) > 0.9) n.set(0, 0, 1);
      n.addScaledVector(d, -n.dot(d)).normalize();
      b.crossVectors(d, n);
      const start = pos.length / 3;
      for (let r = 0; r < rings; r++) {
        const t = r / (rings - 1);
        c.lerpVectors(a, e, t);
        const rad = typeof radius === 'function' ? radius(t) : radius;
        let wo = 1, wp = 0, wc = 0;
        if (parent && t < 0.3) { wp = 0.5 * (1 - t / 0.3); wo = 1 - wp; }
        if (child && t > 0.7) { wc = 0.5 * ((t - 0.7) / 0.3); wo = 1 - wc; }
        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * Math.PI * 2;
          const ca = Math.cos(ang), sa = Math.sin(ang) * aspect;
          o.copy(n).multiplyScalar(ca).addScaledVector(b, sa);
          pos.push(c.x + o.x * rad, c.y + o.y * rad, c.z + o.z * rad);
          o.normalize();
          nor.push(o.x, o.y, o.z);
          col.push(color.r, color.g, color.b);
          srf.push(0, 0);
          skI.push(bi(bone), bi(parent || bone), bi(child || bone), 0);
          skW.push(wo, wp, wc, 0);
        }
      }
      // Winding: make the first quad face outward, apply to all.
      const quadFlip = (() => {
        const p = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        const A = p(start), B = p(start + 1), D = p(start + sides);
        const nn = new THREE.Vector3().crossVectors(B.clone().sub(A), D.clone().sub(A));
        const out = new THREE.Vector3(nor[start * 3], nor[start * 3 + 1], nor[start * 3 + 2]);
        return nn.dot(out) < 0;
      })();
      for (let r = 0; r < rings - 1; r++) {
        for (let s = 0; s < sides; s++) {
          const i0 = start + r * sides + s, i1 = start + r * sides + ((s + 1) % sides);
          const i2 = i0 + sides, i3 = i1 + sides;
          if (!quadFlip) idx.push(i0, i1, i2, i1, i3, i2);
          else idx.push(i0, i2, i1, i1, i2, i3);
        }
      }
      const cap = (ringStart, center, dir, w) => {
        const ci = pos.length / 3;
        pos.push(center.x, center.y, center.z);
        nor.push(dir.x, dir.y, dir.z);
        col.push(color.r, color.g, color.b);
        srf.push(0, 0);
        skI.push(...skI.slice(ringStart * 4, ringStart * 4 + 4));
        skW.push(...w);
        for (let s = 0; s < sides; s++) {
          const i0 = ringStart + s, i1 = ringStart + ((s + 1) % sides);
          const A = new THREE.Vector3(pos[i0 * 3], pos[i0 * 3 + 1], pos[i0 * 3 + 2]);
          const B = new THREE.Vector3(pos[i1 * 3], pos[i1 * 3 + 1], pos[i1 * 3 + 2]);
          const nn = new THREE.Vector3().crossVectors(A.clone().sub(center), B.clone().sub(center));
          if (nn.dot(dir) >= 0) idx.push(ci, i0, i1); else idx.push(ci, i1, i0);
        }
      };
      if (capStart) cap(start, a, d.clone().negate(), skW.slice(start * 4, start * 4 + 4));
      if (capEnd) cap(start + (rings - 1) * sides, e, d.clone(), skW.slice((start + (rings - 1) * sides) * 4, (start + (rings - 1) * sides) * 4 + 4));
    };

    const J = this.joints, R = P.r, C = P.colors;
    const lerpR = (r0, r1) => (t) => r0 + (r1 - r0) * t;
    seg('hips', J.hips.clone().setY(J.hips.y - 0.1), J.spine, lerpR(R.hips * 0.8, R.hips), { child: 'spine', rings: 3, paint: P.coat ? C.coat : C.pants, capStart: true });
    seg('spine', J.spine, J.chest, lerpR(R.hips, R.waist), { parent: 'hips', child: 'chest', paint: C.coat });
    seg('chest', J.chest, J.neck, (t) => R.waist + (R.chest - R.waist) * Math.sin(Math.min(t * 1.4, 1) * Math.PI * 0.5) - Math.max(0, t - 0.75) * R.chest * 1.6, { parent: 'spine', child: 'neck', rings: 6, paint: C.coat });
    seg('neck', J.neck, J.head, R.neck, { parent: 'chest', child: 'head', rings: 3, sides: 8, paint: C.skin });
    seg('head', J.head, J.headTop, (t) => R.head * (0.35 + 0.65 * Math.sin(Math.max(0.12, t) * Math.PI) ** 0.6), { parent: 'neck', rings: 7, sides: 12, aspect: 1.05, paint: C.skin, capEnd: true });
    for (const k of ['L', 'R']) {
      seg('clav' + k, J['clav' + k], J['arm' + k], R.arm * 1.1, { parent: 'chest', child: 'arm' + k, rings: 3, sides: 8, aspect: 1, paint: C.coat });
      seg('arm' + k, J['arm' + k], J['fore' + k], lerpR(R.arm * 1.05, R.arm * 0.85), { parent: 'clav' + k, child: 'fore' + k, sides: 8, aspect: 1, paint: C.coat });
      seg('fore' + k, J['fore' + k], J['hand' + k], lerpR(R.fore, R.fore * 0.8), { parent: 'arm' + k, child: 'hand' + k, sides: 8, aspect: 1, paint: C.coat });
      seg('hand' + k, J['hand' + k], J['handEnd' + k], (t) => R.hand * (1 - t * 0.35), { parent: 'fore' + k, rings: 3, sides: 6, aspect: 0.55, paint: C.skin, capEnd: true });
      seg('thigh' + k, J['thigh' + k], J['shin' + k], lerpR(R.thigh, R.thigh * 0.75), { parent: 'hips', child: 'shin' + k, sides: 9, aspect: 0.95, paint: C.pants });
      seg('shin' + k, J['shin' + k], J['foot' + k], lerpR(R.shin * 1.1, R.shin * 0.75), { parent: 'thigh' + k, child: 'foot' + k, sides: 8, aspect: 1, paint: C.pants });
      seg('foot' + k, J['foot' + k].clone().add(new THREE.Vector3(0, -0.03, -0.05)), J['toe' + k], lerpR(R.foot * 1.2, R.foot * 0.8), { parent: 'shin' + k, rings: 3, sides: 6, aspect: 0.6, paint: C.shoes, capStart: true, capEnd: true });
    }

    // Rigid accessories built with the GeometryBuilder and bound to one bone.
    const rigid = (bone, build) => {
      const gb = new GeometryBuilder();
      build(gb);
      const base = pos.length / 3;
      for (let i = 0; i < gb.pos.length; i++) pos.push(gb.pos[i]);
      for (let i = 0; i < gb.nor.length; i++) nor.push(gb.nor[i]);
      for (let i = 0; i < gb.col.length; i++) col.push(gb.col[i]);
      for (let i = 0; i < gb.srf.length; i++) srf.push(gb.srf[i]);
      const count = gb.pos.length / 3;
      for (let i = 0; i < count; i++) { skI.push(bi(bone), 0, 0, 0); skW.push(1, 0, 0, 0); idx.push(base + i); }
    };
    if (P.hat === 'fedora') {
      rigid('head', (g) => {
        const y = J.headTop.y - R.head * 0.55;
        g.paint(C.hat, 0, 0);
        g.cylinder(0, y, 0.01, R.head * 2.0, R.head * 2.0, 0.018, 14, { top: true, bottom: true });
        g.cylinder(0, y + 0.018, 0.01, R.head * 1.08, R.head * 0.98, R.head * 1.05, 12, { top: true });
      });
    }
    if (P.coat) {
      seg('hips', J.hips.clone().setY(J.hips.y + 0.02), J.hips.clone().setY(J.shinL.y + 0.12), lerpR(R.hips * 1.05, R.hips * 1.55), { rings: 4, sides: 12, paint: C.coat });
    }
    if (P.eyes) {
      rigid('head', (g) => {
        g.paint(P.eyes.color, 0, P.eyes.glow);
        const ey = J.head.y + P.head * 0.55, ez = R.head * 1.06;
        for (const s of [-1, 1]) g.box(s * P.eyes.spread, ey, ez, P.eyes.size, P.eyes.size, 0.01);
      });
    }
    if (P.fingers) {
      for (const k of ['L', 'R']) {
        rigid('hand' + k, (g) => {
          g.paint(C.skin, 0, 0);
          const h = J['handEnd' + k];
          for (let f = 0; f < P.fingers; f++) {
            const off = (f - (P.fingers - 1) / 2) * 0.025;
            const s = new THREE.Vector3(h.x + off, h.y + 0.02, h.z);
            g.tube([s, s.clone().add(new THREE.Vector3(off * 0.6, -P.hand * 0.55, 0.04)), s.clone().add(new THREE.Vector3(off, -P.hand * 0.95, 0.09))], [0.008, 0.006, 0.002], 3);
          }
        });
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(srf, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skI, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skW, 4));
    g.setIndex(idx);
    return g;
  }

  resetPose() {
    for (const n of BONES) {
      this.bones[n].position.copy(this.rest[n]);
      this.bones[n].rotation.set(0, 0, 0);
    }
  }
}
