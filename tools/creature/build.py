# The creature, rebuilt from scratch (owner, 2026-12-04) to match the concept
# sheets one to one: docs/art/creature/ sheet 3 head B, sheet 4 bodies A/B.
#
#   "C:/Program Files/Blender Foundation/Blender 5.0/blender.exe" -b --factory-startup --python tools/creature/build.py -- [--quick]
#
# Writes tools/creature/out/creature.blend: one skinned mesh on a full rig.
# Then tools/creature/anim.py poses it, animates it and renders the videos.
# Modules: sdf.py (distance sculpting + meshing), head.py, body.py.
# Blender is Z-up; the creature faces -Y; its right side is -X.
import bpy, math, os, sys, random, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree
import head, body
from body import J, FINGERS, HEAD_POS, HEAD_SCALE, hw, HAND_DORSAL

OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in ARGS
RNG = random.Random(1996)
T0 = time.time()
def log(*a):
    print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.lights, bpy.data.cameras):
        for d in list(coll):
            coll.remove(d)

def new_mesh(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(verts).tolist(), [], faces.tolist() if isinstance(faces, np.ndarray) else [list(map(int, f)) for f in faces])
    me.validate()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o

def verts_of(o):
    a = np.zeros(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)

def normals_of(o):
    a = np.zeros(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get('normal', a)
    return a.reshape(-1, 3)

def set_attr(o, name, rgb):
    """per-vertex colour attribute from an (N,3) or (N,) array"""
    rgb = np.asarray(rgb, float)
    if rgb.ndim == 1:
        rgb = np.repeat(rgb[:, None], 3, 1)
    at = o.data.color_attributes.get(name) or o.data.color_attributes.new(name=name, type='FLOAT_COLOR', domain='POINT')
    rgba = np.concatenate([rgb, np.ones((len(rgb), 1))], 1).ravel()
    at.data.foreach_set('color', rgba)

def tube(verts, faces, pts, radii, sides=6, cap=True):
    base = len(verts)
    n = len(pts)
    prev = None
    for i, c in enumerate(pts):
        t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        t = t / max(np.linalg.norm(t), 1e-9)
        side = np.cross(t, (0, 0, 1)) if prev is None else prev - t * prev.dot(t)
        if np.linalg.norm(side) < 1e-4:
            side = np.cross(t, (1, 0, 0))
        side = side / np.linalg.norm(side)
        prev = side
        up = np.cross(t, side)
        for s in range(sides):
            a = 2 * math.pi * s / sides
            verts.append(c + (side * math.cos(a) + up * math.sin(a)) * radii[i])
    for i in range(n - 1):
        for s in range(sides):
            a, b = base + i * sides + s, base + i * sides + (s + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    if cap:
        verts.append(pts[-1] + (pts[-1] - pts[-2]) / max(np.linalg.norm(pts[-1] - pts[-2]), 1e-9) * radii[-1] * 0.6)
        tip = len(verts) - 1
        last = base + (n - 1) * sides
        for s in range(sides):
            faces.append((last + s, last + (s + 1) % sides, tip))
        verts.append(pts[0])
        root = len(verts) - 1
        for s in range(sides):
            faces.append((base + (s + 1) % sides, base + s, root))

def polyline_dist(P, lines, r=0.03):
    """distance from points P to the nearest of several polylines (KD on samples)"""
    samples = []
    for L in lines:
        L = np.asarray(L, float)
        for i in range(len(L) - 1):
            for t in np.linspace(0, 1, 6, endpoint=False):
                samples.append(L[i] + (L[i + 1] - L[i]) * t)
        samples.append(L[-1])
    kd = KDTree(len(samples))
    for i, p in enumerate(samples):
        kd.insert(p, i)
    kd.balance()
    out = np.empty(len(P))
    for i, p in enumerate(P):
        out[i] = kd.find(p)[2]
    return out

# ===========================================================================
# Colours (linear). The sheets: mid ash grey, darker at the sockets, the neck
# and the joints; hands and feet dipped near black; the seams and gashes
# black-red; the mouth and gums wet dark red; drips run from the teeth.
ASH = np.array((0.1, 0.094, 0.088))
DARK = np.array((0.018, 0.015, 0.014))
BRUISE = np.array((0.07, 0.052, 0.058))
RAW = np.array((0.07, 0.022, 0.018))
GUM = np.array((0.055, 0.012, 0.01))
FLESH = np.array((0.07, 0.014, 0.011))
BLOOD = np.array((0.035, 0.004, 0.003))

def lerp(a, b, t):
    t = np.asarray(t, float)[..., None] if np.ndim(t) else t
    return a + (b - a) * t

# ===========================================================================
# 1. Sculpt and mesh.
def build_head():
    h = 0.0019 if QUICK else 0.0013
    head.CUT_HALF = 1.1 * h          # two cells wide: the flaps still part, nothing gapes
    S, surf = head.sculpt()
    v, q = S.mesh(h, lo=(-0.23, -0.2, -0.40), hi=(0.23, 0.2, 0.2))
    log('head mesh', len(v), 'verts')
    o = new_mesh('head', hw(v), q)
    return o, S, v

def build_body():
    S = body.sculpt()
    h = 0.0042 if QUICK else 0.0028
    v, q = S.mesh(h)
    log('body mesh', len(v), 'verts')
    return new_mesh('body', v, q), S

# ===========================================================================
# 2. Parts: eyes, teeth, horns, claws, stitches, bristles.
def build_eyes(HS):
    out = []
    for k, (x, z) in enumerate(head.EYE_XZ):
        y = head.Surface(head.base()).y(x, z)
        c = hw((x, y + 0.0122, z))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.0108 * HEAD_SCALE, location=c)
        e = bpy.context.active_object
        e.name = f'eye{k}'
        bpy.ops.object.shade_smooth()
        out.append((e, c))
    return out

def build_teeth():
    """Big square crowded teeth, upper and lower rows, set in the gums; more
    teeth run back along the jaw, seen when the face tears open."""
    verts, faces, groups, cols = [], [], [], []
    yg = head.YM + 0.009
    rows = (('up', head.WIN_TOP + 0.003, -1), ('lo', head.WIN_BOT - 0.003, 1))
    for row, zr, dirz in rows:
        arch = np.array(head.arch(zr, yg - 0.004, n=200))
        seg = np.linalg.norm(np.diff(arch, axis=0), axis=1)
        s = np.concatenate([[0], np.cumsum(seg)])
        total = s[-1]
        n = 23
        w0 = total / n
        for i in range(n):
            u = (i + 0.5) / n
            si = u * total + RNG.uniform(-0.002, 0.002)
            j = min(np.searchsorted(s, si), len(arch) - 1)
            c = arch[j]
            tng = arch[min(j + 1, len(arch) - 1)] - arch[max(j - 1, 0)]
            tng /= np.linalg.norm(tng)
            out = np.cross(tng, (0, 0, 1)) * -1                      # facing out of the arch
            if out[1] > 0:
                out = -out
            front = abs(c[0]) < head.WIN_X - 0.006
            w = w0 * RNG.uniform(0.86, 1.0) * (1.0 if front else 0.9)
            dep = w * 0.75 * (1 if front else 1.25)
            L = (0.0285 if row == 'up' else 0.033) * RNG.uniform(0.9, 1.06)   # lower ones show their roots
            tip_z = head.BITE_Z + (0.0012 if row == 'up' else -0.0012) + RNG.uniform(-0.0015, 0.0015)
            root = np.array((c[0], c[1], zr))
            L = abs(tip_z - zr) + 0.006
            tilt = np.array((RNG.uniform(-0.12, 0.12), RNG.uniform(-0.1, 0.1), 0))
            axis = np.array((0, 0, dirz)) + tilt
            axis /= np.linalg.norm(axis)
            base = len(verts)
            rings = 7
            for r in range(rings + 1):
                t = r / rings
                cc = root + axis * (L * t) - axis * 0.006
                taper = (0.72 + 0.28 * min(1, t * 3)) * (1 - 0.35 * max(0, t - 0.85) / 0.15)
                for kk in range(10):
                    a = 2 * math.pi * kk / 10
                    ca, sa = math.cos(a), math.sin(a)
                    sq = (math.copysign(abs(ca) ** 0.45, ca), math.copysign(abs(sa) ** 0.45, sa))
                    verts.append(cc + tng * sq[0] * w / 2 * taper + out * sq[1] * dep / 2 * taper)
            for r in range(rings):
                for kk in range(10):
                    a, b = base + r * 10 + kk, base + r * 10 + (kk + 1) % 10
                    faces.append((a, b, b + 10, a + 10))
            verts.append(root + axis * (L * 1.01 - 0.006))
            tip = len(verts) - 1
            for kk in range(10):
                faces.append((base + rings * 10 + kk, base + rings * 10 + (kk + 1) % 10, tip))
            verts.append(root - axis * 0.006)
            rt = len(verts) - 1
            for kk in range(10):
                faces.append((base + (kk + 1) % 10, base + kk, rt))
            nv = len(verts) - base
            if row == 'lo':
                groups += ['jaw' if abs(c[0]) < head.split_x(np.array(zr)) else ('flapL' if c[0] > 0 else 'flapR')] * nv
            else:
                groups += ['head'] * nv
            shade = np.array(RNG.choice([(0.42, 0.37, 0.27), (0.36, 0.30, 0.2), (0.3, 0.24, 0.15), (0.45, 0.41, 0.31), (0.2, 0.14, 0.08)]))
            for vv in range(nv):
                p = verts[base + vv]
                k = abs(p[2] - zr) / max(L, 1e-6)
                cols.append(lerp(shade * 0.35, shade, min(1, k * 2.2)) if k < 0.5 else shade)
    # small teeth in the raw inside, seen when it tears open
    for root, axis, L, which in head.inner_teeth(HSC):
        side = np.cross(axis, (0, 0, 1.0))
        if np.linalg.norm(side) < 1e-3:
            side = np.cross(axis, (1.0, 0, 0))
        side /= np.linalg.norm(side)
        up = np.cross(side, axis)
        base = len(verts)
        rr = L * 0.28
        for r in range(4):
            t = r / 3
            for kk in range(6):
                a = 2 * math.pi * kk / 6
                verts.append(root + axis * (L * t * 0.85 - 0.002) + (side * math.cos(a) + up * math.sin(a)) * rr * (1 - t) ** 0.8)
        for r in range(3):
            for kk in range(6):
                a_, b_ = base + r * 6 + kk, base + r * 6 + (kk + 1) % 6
                faces.append((a_, b_, b_ + 6, a_ + 6))
        verts.append(root + axis * L)
        tip = len(verts) - 1
        for kk in range(6):
            faces.append((base + 18 + kk, base + 18 + (kk + 1) % 6, tip))
        nv = len(verts) - base
        groups += [which] * nv
        shade = np.array((0.34, 0.28, 0.2)) * RNG.uniform(0.7, 1.1)
        cols += [shade * 0.4] * 6 + [shade] * (nv - 6)
    o = new_mesh('teeth', hw(np.asarray(verts)), faces)
    set_attr(o, 'Col', np.asarray(cols))
    return o, groups

def build_horns(HS):
    out = []
    for sg, s in ((-1, 'R'), (1, 'L')):
        p, d = head.horn_base(HS, sg)
        axis = np.array((sg * 0.22, 0.12, 1.0)); axis /= np.linalg.norm(axis)
        side = np.cross(axis, (0, 1, 0)); side /= np.linalg.norm(side)
        up = np.cross(side, axis)
        verts, faces = [], []
        rings, sides = 18, 14
        L, r0 = 0.06, 0.0165
        for r in range(rings + 1):
            t = r / rings
            c = p - d * 0.006 + axis * L * t + np.array((-sg * 0.012, 0.016, 0)) * t * t
            rad = r0 * (1 - t) ** 0.8 + 0.0005
            rad *= 1 + 0.06 * math.sin(t * 40) * (1 - t)               # growth ridges
            for k in range(sides):
                a = 2 * math.pi * k / sides
                verts.append(c + side * math.cos(a) * rad + up * math.sin(a) * rad * 0.9)
        for r in range(rings):
            for k in range(sides):
                a, b = r * sides + k, r * sides + (k + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        o = new_mesh('horn' + s, hw(np.asarray(verts)), faces)
        out.append((o, hw(p)))
    return out

def build_claws():
    verts, faces, owner = [], [], []
    for name, pts in FINGERS.items():
        toe = name.startswith('toe')
        thumb = name.startswith('t') and not toe
        tip, prev = pts[-1], pts[-2]
        axis = tip - prev; axis /= np.linalg.norm(axis)
        L = 0.05 if toe else 0.075 if thumb else 0.115
        hook = np.array((0, -0.2, -1.0)) if toe else np.array((0, -1.0, 0))
        hook = hook - axis * hook.dot(axis); hook /= max(np.linalg.norm(hook), 1e-9)
        side = np.cross(axis, hook)
        r0 = 0.0085 if not toe else 0.0078
        b0 = len(verts)
        rings, sides = 14, 10
        for r in range(rings + 1):
            t = r / rings
            c = tip - axis * 0.012 + axis * L * t + hook * L * 0.45 * t * t
            ax = axis + hook * 0.9 * t
            rad = r0 * (1 - t) ** 0.9 + 0.0003
            for k in range(sides):
                a = 2 * math.pi * k / sides
                verts.append(c + side * math.cos(a) * rad * 0.7 + hook * math.sin(a) * rad)
        for r in range(rings):
            for k in range(sides):
                a, b = b0 + r * sides + k, b0 + r * sides + (k + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        bone = bone_of_tip(name)
        owner += [bone] * (len(verts) - b0)
    return new_mesh('claws', verts, faces), owner

def bone_of_tip(name):
    n = len(FINGERS[name]) - 2
    return finger_bone(name, n)

def finger_bone(name, n):
    s = name[-1]
    return f'{name[:-1]}_{n}{s}'

def build_stitches(HS):
    """Cross-stitches over the skull seam and over both grin cuts. Each thread
    is two halves, one tied to each side: when the face tears open they snap
    and hang off the edges."""
    verts, faces, groups = [], [], []
    def stitch(a, b, nrm, ga, gb, lift=0.0018):
        pts = []
        for m in range(9):
            t = m / 8
            pts.append(a + (b - a) * t + nrm * (lift * math.sin(math.pi * t) - 0.0012 * (1 - math.sin(math.pi * t))))
        cut = RNG.choice((4, 5))                 # where it will snap
        tube(verts, faces, np.array(pts[:cut]), [0.0009] * cut, sides=5, cap=True)
        groups.extend([ga] * (cut * 5 + 2))
        tube(verts, faces, np.array(pts[cut - 1:]), [0.0009] * (10 - cut), sides=5, cap=True)
        groups.extend([gb] * ((10 - cut) * 5 + 2))
    # the skull seam: bars across, every ~11 mm
    sk = head.skull_pts(HS)
    sk = np.array(sk)
    acc = 0.0
    for i in range(1, len(sk) - 1):
        acc += np.linalg.norm(sk[i] - sk[i - 1])
        if acc < 0.011:
            continue
        acc = 0.0
        t = sk[i + 1] - sk[i - 1]; t /= np.linalg.norm(t)
        nrm = sk[i] - head.CRAN_CENTER; nrm /= np.linalg.norm(nrm)
        perp = np.cross(nrm, t); perp /= np.linalg.norm(perp)
        w = 0.0055 + RNG.uniform(-0.001, 0.0015)
        a = HS.hit(sk[i] + perp * w + nrm * 0.02 + t * 0.001, -nrm, 0.05)
        b = HS.hit(sk[i] - perp * w + nrm * 0.02 - t * 0.001, -nrm, 0.05)
        if a is not None and b is not None:
            ga, gb = ('skullL', 'skullR') if perp[0] > 0 else ('skullR', 'skullL')
            stitch(a, b, nrm, ga, gb)
    # the grin cuts: bars across the slit, upper half on the head, lower on the jaw
    for sg in (-1, 1):
        g = head.grin_curve(sg, n=40)
        for i in range(2, len(g) - 1, 4):
            x, z = g[i]
            y = HS.hit((x, -0.3, z + 0.006), (0, 1, 0), 0.4)
            y2 = HS.hit((x, -0.3, z - 0.006), (0, 1, 0), 0.4)
            if y is None or y2 is None:
                continue
            nrm = np.array((x * 3, -1, 0)); nrm /= np.linalg.norm(nrm)
            jit = RNG.uniform(-0.002, 0.002)
            stitch(y + np.array((jit, 0, 0)), y2 - np.array((jit, 0, 0)), nrm, 'head', 'flapL' if sg > 0 else 'flapR', lift=0.0015)
    o = new_mesh('stitches', hw(np.asarray(verts)), faces)
    return o, groups

def build_bristles(body_o, bw_top):
    """Coarse bristles all over the arms, legs, shoulders and back (sheet 4)."""
    V = verts_of(body_o)
    N = normals_of(body_o)
    me = body_o.data
    nf = len(me.polygons)
    centers = np.zeros(nf * 3); me.polygons.foreach_get('center', centers); centers = centers.reshape(-1, 3)
    areas = np.zeros(nf); me.polygons.foreach_get('area', areas)
    fv = np.zeros(nf * 4, int); me.polygons.foreach_get('vertices', fv); fv = fv.reshape(-1, 4)
    top_bone = bw_top[fv[:, 0]]
    dens = np.zeros(nf)
    for prefix, d in (('upperarm', 1.0), ('forearm', 1.0), ('thigh', 1.0), ('shin', 0.9), ('clav', 0.8), ('hand', 0.4),
                      ('chest', 0.1), ('ribs', 0.04), ('spine', 0.04), ('pelvis', 0.15), ('neck', 0.2), ('foot', 0.2)):
        m = np.char.startswith(top_bone.astype(str), prefix)
        dens[m] = d
    back = centers[:, 1] > 0.02
    dens[back & (dens > 0) & (dens < 0.5) & (centers[:, 2] > 1.75)] = 0.6     # the upper back and shoulders: thick
    w = dens * areas
    w /= w.sum()
    count = 16000 if QUICK else 70000
    BT = bone_table()
    picks = np.searchsorted(np.cumsum(w), np.array([RNG.random() for _ in range(count)]))
    picks = np.minimum(picks, nf - 1)
    verts, faces, roots = [], [], []
    for fi in picks:
        q = fv[fi]
        a, b = RNG.random(), RNG.random()
        p = V[q[0]] + (V[q[1]] - V[q[0]]) * a + (V[q[3]] - V[q[0]]) * b
        n = N[q[0]]
        # combed down the limb (toward the hand or foot), lifting off the skin
        bt = BT.get(str(top_bone[fi]))
        comb = (bt[1] - bt[0]) if bt is not None else np.array((0, 0, -1.0))
        comb = comb / max(np.linalg.norm(comb), 1e-9)
        if comb[2] > 0.3:
            comb = -comb
        comb = comb + np.array((RNG.uniform(-0.45, 0.45), RNG.uniform(-0.45, 0.45), RNG.uniform(-0.3, 0.3)))
        tang = comb - n * comb.dot(n)
        tang /= max(np.linalg.norm(tang), 1e-9)
        lift = RNG.uniform(0.12, 0.45)
        dv = tang + n * lift
        dv /= np.linalg.norm(dv)
        L = RNG.uniform(0.018, 0.055) * (1.2 if dens[fi] >= 0.8 else 0.7)
        bend = (n * 0.3 - tang * 0.0 + np.array((RNG.uniform(-1, 1), RNG.uniform(-1, 1), RNG.uniform(-1, 1))) * 0.5) * 0.004
        pts = np.array([p - n * 0.001, p + dv * L * 0.5, p + dv * L + bend])
        tube(verts, faces, pts, [0.0011, 0.0008, 0.00015], sides=3, cap=False)
        roots += [q[0]] * 9
    log('bristles', count)
    return new_mesh('bristles', verts, faces), np.array(roots)

# ===========================================================================
# 3. Rig. Every joint, every finger and toe bone; the jaw, tongue, throat,
#    eyes, ears, horns; both halves of the skull seam.
BONE_R = {}   # bone -> rough flesh radius (for weights)

def bone_table():
    B = {}   # name -> (head, tail, parent, flesh radius)
    def add(name, h, t, parent, r):
        B[name] = (np.asarray(h, float), np.asarray(t, float), parent, r)
    add('root', (0, 0.01, 0.0), (0, 0.01, 0.25), None, 0.0)
    add('pelvis', J['pelvis'] + (0, 0, -0.05), J['spine'], 'root', 0.15)
    add('spine', J['spine'], J['ribs'], 'pelvis', 0.15)
    add('ribs', J['ribs'], J['chest'], 'spine', 0.17)
    add('chest', J['chest'], J['neck0'], 'ribs', 0.17)
    add('neck0', J['neck0'], J['neck1'], 'chest', 0.075)
    add('neck1', J['neck1'], J['neck2'], 'neck0', 0.075)
    add('head', J['neck2'], hw((0, 0, 0.17)), 'neck1', 0.12)
    for s, sx in (('R', -1), ('L', 1)):
        add('clav' + s, J['clav' + s], J['shoulder' + s], 'chest', 0.05)
        add('upperarm' + s, J['shoulder' + s], J['elbow' + s], 'clav' + s, 0.05)
        add('forearm' + s, J['elbow' + s], J['wrist' + s], 'upperarm' + s, 0.042)
        add('hand' + s, J['wrist' + s], J['hand' + s], 'forearm' + s, 0.03)
        for k in range(4):
            pts = FINGERS[f'f{k}{s}']
            add(f'palm{k}{s}', J['hand' + s] + (0, 0, 0.02), pts[0], 'hand' + s, 0.012)
            for n in range(len(pts) - 1):
                add(f'f{k}_{n}{s}', pts[n], pts[n + 1], f'palm{k}{s}' if n == 0 else f'f{k}_{n - 1}{s}', 0.011)
        pts = FINGERS[f't{s}']
        for n in range(len(pts) - 1):
            add(f't_{n}{s}', pts[n], pts[n + 1], 'hand' + s if n == 0 else f't_{n - 1}{s}', 0.011)
        add('thigh' + s, J['hip' + s], J['knee' + s], 'pelvis', 0.085)
        add('shin' + s, J['knee' + s], J['ankle' + s], 'thigh' + s, 0.05)
        add('foot' + s, J['ankle' + s], J['ball' + s], 'shin' + s, 0.035)
        for k in range(4):
            pts = FINGERS[f'toe{k}{s}']
            for n in range(len(pts) - 1):
                add(f'toe{k}_{n}{s}', pts[n], pts[n + 1], 'foot' + s if n == 0 else f'toe{k}_{n - 1}{s}', 0.011)
    H = hw
    add('jaw', H((0, 0.03, -0.02)), H((0, -0.11, -0.12)), 'head', 0.0)
    add('tongue0', H((0, -0.02, head.BITE_Z - 0.02)), H((0, -0.05, head.BITE_Z - 0.02)), 'jaw', 0.0)
    add('tongue1', H((0, -0.05, head.BITE_Z - 0.02)), H((0, -0.085, head.BITE_Z - 0.018)), 'tongue0', 0.0)
    add('throat', J['neck1'] + (0, -0.05, -0.04), J['neck2'] + (0, -0.06, 0.02), 'neck1', 0.0)
    for k, (x, z) in enumerate(head.EYE_XZ):
        add(f'eye{k}', H((x, -0.06, z)), H((x, -0.12, z)), 'head', 0.0)
    for sg, s in ((-1, 'R'), (1, 'L')):
        c = head.EAR_AT[sg]
        add('ear' + s, H(c), H(c + (sg * 0.06, -0.02, 0.02)), 'head', 0.0)
        x, z = head.HORN_AT[sg]
        add('horn' + s, H((x, 0.0, z - 0.02)), H((x + sg * 0.012, 0.01, z + 0.05)), 'head', 0.0)
        add('skull' + s, H((sg * 0.03, 0.01, 0.06)), H((sg * 0.03, 0.01, 0.15)), 'head', 0.0)
        add('cheek' + s, H((sg * 0.09, -0.04, -0.05)), H((sg * 0.09, -0.09, -0.05)), 'head', 0.0)
        ex, ez = head.GRIN_END[sg]
        add('flap' + s, H((ex * 0.92, 0.01, ez - 0.01)), H((sg * 0.05, -0.08, -0.13)), 'head', 0.0)
    return B

def build_armature(B):
    arm = bpy.data.armatures.new('rig')
    ao = bpy.data.objects.new('rig', arm)
    bpy.context.collection.objects.link(ao)
    bpy.ops.object.select_all(action='DESELECT')
    ao.select_set(True)
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.edit_bones
    for name, (h, t, par, r) in B.items():
        b = eb.new(name)
        b.head, b.tail = Vector(h), Vector(t)
        b.roll = 0
        # Hand and finger bones: local Z on the back of the (turned) hand, so
        # the fingers still curl about local X toward the palm.
        side = name[-1]
        if side in 'RL' and (name[:-1] == 'hand' or name.startswith(('palm', 'f0', 'f1', 'f2', 'f3', 't_'))):
            b.align_roll(Vector(HAND_DORSAL[side]))
    for name, (h, t, par, r) in B.items():
        if par:
            eb[name].parent = eb[par]
            if np.linalg.norm(B[par][1] - h) < 1e-5:
                eb[name].use_connect = True
    bpy.ops.object.mode_set(mode='OBJECT')
    ao.data.display_type = 'STICK'
    return ao

def seg_dists(P, B, names):
    out = np.empty((len(P), len(names)), np.float32)
    for j, n in enumerate(names):
        h, t, _, _ = B[n]
        ab = t - h
        L2 = max(ab.dot(ab), 1e-12)
        tt = np.clip(((P - h) @ ab) / L2, 0, 1)
        q = P - (h + tt[:, None] * ab)
        out[:, j] = np.sqrt((q * q).sum(1))
    return out

PART_BONES = {
    'torso': ('pelvis', 'spine', 'ribs', 'chest', 'neck0', 'neck1', 'head', 'clavR', 'clavL'),
    'armR': ('clavR', 'upperarmR', 'forearmR', 'handR', 'palm', 'f0', 'f1', 'f2', 'f3', 't_'),
    'armL': ('clavL', 'upperarmL', 'forearmL', 'handL', 'palm', 'f0', 'f1', 'f2', 'f3', 't_'),
    'legR': ('pelvis', 'thighR', 'shinR', 'footR', 'toe'), 'legL': ('pelvis', 'thighL', 'shinL', 'footL', 'toe'),
}

def body_weights(P, B, N=None):
    """Each bit of skin first belongs to a body part (torso, an arm, a leg:
    whichever part's own surface it lies on), then to the nearest bones of
    that part, blended with their parents and children. Where two parts meet
    (shoulder, hip) the weights cross-fade."""
    names = [n for n, v in B.items() if v[3] > 0]
    R = np.array([B[n][3] for n in names], np.float32)
    idx = {n: i for i, n in enumerate(names)}
    nbr = {n: set() for n in names}
    for n in names:
        par = B[n][2]
        if par in idx:
            nbr[n].add(par); nbr[par].add(n)
    PS = body.parts()
    pnames = list(PS)
    pd = np.stack([PS[k].eval(P) for k in pnames], 1)
    def allowed(part):
        side = part[-1] if part != 'torso' else ''
        out = []
        for n in names:
            for pre in PART_BONES[part]:
                if n.startswith(pre) and (side == '' or n.endswith(side) or pre == 'pelvis'):
                    out.append(idx[n]); break
        return np.array(sorted(set(out)))
    allow = {p: allowed(p) for p in pnames}
    # Skin faces away from its own bones. Where an arm hangs against the
    # ribs (or a hand against a thigh), the skin that faces the other part's
    # bones cannot be that part's: push it out.
    if True:
        for j, part in enumerate(pnames):
            best = np.full(len(P), 1e9); rad = np.zeros_like(P)
            for bi_ in allow[part]:
                n = names[bi_]
                if n in ('pelvis', 'clavR', 'clavL', 'head', 'neck1'):
                    continue
                h, t = B[n][0], B[n][1]
                ab = t - h; L2 = max(ab.dot(ab), 1e-12)
                tt = np.clip(((P - h) @ ab) / L2, 0, 1)
                q = P - (h + tt[:, None] * ab)
                d = np.sqrt((q * q).sum(1))
                m = d < best
                best[m] = d[m]; rad[m] = q[m] / np.maximum(d[m], 1e-9)[:, None]
            # past the edge of a part's shapes its field reads a flat 1.0:
            # fall back to the distance from its bones
            pd[:, j] = np.where(pd[:, j] > 0.99, best - 0.02, pd[:, j])
            # A limb only owns skin within reach of its long bones. Where an arm
            # hangs against the ribs its shapes overlap the flank, and flank skin
            # given to the arm stretched off the ribs in a sheet when it swung.
            if part != 'torso':
                lb = [names[b_] for b_ in allow[part] if names[b_].startswith(('upperarm', 'forearm', 'thigh', 'shin'))]
                if lb:
                    lim = np.full(len(P), 1e9)
                    for n in lb:
                        h, t = B[n][0], B[n][1]
                        ab = t - h; L2 = max(ab.dot(ab), 1e-12)
                        tt = np.clip(((P - h) @ ab) / L2, 0, 1)
                        q = P - (h + tt[:, None] * ab)
                        lim = np.minimum(lim, np.sqrt((q * q).sum(1)) / B[n][3])
                    # only the stretch of limb alongside the body, not the hands/feet
                    pd[:, j] += 0.15 * smooth(1.3, 1.75, lim) * (best > 0.03)
            if N is not None:
                facing = (N * rad).sum(1)
                pd[:, j] += 0.08 * smooth(-0.1, -0.6, facing)
    # Parts only blend where they join: arms at the shoulder, legs at the hip.
    near = {}
    for s, sx in (('R', -1), ('L', 1)):
        near['arm' + s] = smooth(0.16, 0.09, np.linalg.norm(P - B['upperarm' + s][0], axis=1))
        near['leg' + s] = smooth(0.2, 0.1, np.linalg.norm(P - B['thigh' + s][0], axis=1))
    out_b = np.zeros((len(P), 4), int)
    out_w = np.zeros((len(P), 4), np.float32)
    order = np.argsort(pd, 1)
    CH = 60000
    for s0 in range(0, len(P), CH):
        D = seg_dists(P[s0:s0 + CH], B, names) - R[None, :] * 0.85
        for i in range(D.shape[0]):
            gi = s0 + i
            p1, p2 = order[gi, 0], order[gi, 1]
            n1, n2 = pnames[p1], pnames[p2]
            if 'torso' in (n1, n2) and n1 != n2:
                zone = near[n2 if n1 == 'torso' else n1][gi]
            else:
                zone = 0.0
            mix = 0.5 * smooth(0.03, 0.0, pd[gi, p2] - pd[gi, p1]) * zone   # only at a joint
            res = {}
            for part, share in ((pnames[p1], 1 - mix), (pnames[p2], mix)):
                if share <= 0.001:
                    continue
                cand = allow[part]
                d = D[i, cand]
                b = cand[np.argmin(d)]
                nb = [b] + [idx[x] for x in nbr[names[b]] if idx[x] in set(cand.tolist())]
                dd = D[i, nb]
                sig = max(0.012, R[b] * 0.6)
                w = np.exp(-((dd - dd.min()) / sig) ** 2)
                w /= w.sum()
                for bb, ww in zip(nb, w):
                    res[bb] = res.get(bb, 0) + ww * share
            top = sorted(res.items(), key=lambda kv: -kv[1])[:4]
            tot = sum(w for _, w in top)
            for k, (bb, ww) in enumerate(top):
                out_b[gi, k] = bb
                out_w[gi, k] = ww / tot
    return out_b, out_w, names

def smooth_weights(o, V, bi, bw, names, centers, radius, width=0.05, h=0.003):
    """Diffuse the weights over the mesh (along its surface, never across a
    gap) round the given joints, so a joint blends over a few centimetres
    instead of a seam: hard part edges at the shoulder tore the skin open in a
    sheet when the arm swung. Changes bi/bw in place."""
    d = np.full(len(V), 1e9)
    for c in centers:
        d = np.minimum(d, np.linalg.norm(V - np.asarray(c, float), axis=1))
    R = np.where(d < radius)[0]
    if not len(R):
        return
    loc = -np.ones(len(V), int); loc[R] = np.arange(len(R))
    E = np.zeros(len(o.data.edges) * 2, int); o.data.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
    E = E[(loc[E[:, 0]] >= 0) & (loc[E[:, 1]] >= 0)]
    e0, e1 = loc[E[:, 0]], loc[E[:, 1]]
    cols = np.unique(bi[R][bw[R] > 0])
    cmap = -np.ones(len(names), int); cmap[cols] = np.arange(len(cols))
    C = len(cols)
    W = np.zeros((len(R), C), np.float32)
    for k in range(bi.shape[1]):
        np.add.at(W, (np.arange(len(R)), cmap[bi[R, k]]), bw[R, k] * (cmap[bi[R, k]] >= 0))
    W0 = W.copy()
    # both directions, sorted by target: one reduceat per iteration
    dst = np.concatenate([e0, e1]); src = np.concatenate([e1, e0])
    order = np.argsort(dst, kind='stable'); dst, src = dst[order], src[order]
    has, starts = np.unique(dst, return_index=True)
    deg = np.bincount(dst, minlength=len(R)).astype(np.float32)[has][:, None]
    iters = int(min(1500, (width / h) ** 2))
    for _ in range(iters):
        acc = np.add.reduceat(W[src], starts, axis=0)
        W[has] = 0.5 * W[has] + 0.5 * acc / deg
    f = smooth(radius, radius * 0.6, d[R])[:, None]                # untouched at the region's edge
    W = W * f + W0 * (1 - f)
    top = np.argsort(-W, 1)[:, :bi.shape[1]]
    tw = np.take_along_axis(W, top, 1)
    tw /= np.maximum(tw.sum(1, keepdims=True), 1e-9)
    bi[R] = cols[top]; bw[R] = tw
    log('smoothed weights', len(R), 'verts', C, 'bones', iters, 'iterations')

def head_weights(P):
    """head-local points -> lists of (bone, weight)"""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    out = []
    ax = np.abs(x)
    # The lower face tears in three. Each flap is the skin between its cuts,
    # through its thickness to its raw inner face: the chin between the two
    # lines down from the window, hinged at the throat; a cheek flap either
    # side between the grin cut and the jaw cut, hinged under the ear.
    gx = np.linspace(-0.13, 0.13, 53); gzs = np.linspace(-0.26, 0.0, 53)
    SB = head.Surface(HBASE)
    YF = np.array([[SB.y(xx, zz) for zz in gzs] for xx in gx])
    fi = np.clip((x - gx[0]) / (gx[1] - gx[0]), 0, 51.999); fj = np.clip((z - gzs[0]) / (gzs[1] - gzs[0]), 0, 51.999)
    i0, j0 = fi.astype(int), fj.astype(int); u, v = fi - i0, fj - j0
    yf = (YF[i0, j0] * (1 - u) * (1 - v) + YF[i0 + 1, j0] * u * (1 - v) + YF[i0, j0 + 1] * (1 - u) * v + YF[i0 + 1, j0 + 1] * u * v)
    layer = smooth(yf + head.FLAP_SKIN + 0.014, yf + head.FLAP_SKIN + 0.006, y)       # the flap's thickness
    split = head.split_x(z)
    gz = head.grin_z(x)
    jz = head.jaw_z(x)
    hx = np.where(x < 0, head.hinge_x(-1), head.hinge_x(1))
    below_grin = smooth(gz + 0.0012, gz - 0.0012, z)
    chin = smooth(split + 0.0012, split - 0.0012, ax) * below_grin * smooth(-0.215, -0.17, z) * layer
    flap = smooth(split - 0.0012, split + 0.0012, ax) * below_grin * smooth(jz - 0.0012, jz + 0.0012, z) * layer
    flap *= smooth(hx + 0.012, hx - 0.022, ax)                     # the hinge under the ear
    inner = (y > head.YM + 0.004) & (ax < 0.08) & (z > -0.13) & (z < -0.04) & (layer < 0.5)   # inside the mouth
    tongue = inner & (z < head.BITE_Z - 0.008) & (z > head.BITE_Z - 0.04) & (ax < 0.04)
    jaw = np.maximum(chin, tongue * 1.0)
    neckw = smooth(-0.12, -0.24, z) * (1 - np.maximum(jaw, flap))
    neck1w = smooth(-0.22, -0.32, z)
    skull_d = polyline_dist(P, [head.skull_pts(HSC)])
    ear_d = {sg: np.linalg.norm(P - head.ear_frame(sg)[0], axis=1) for sg in (-1, 1)}
    eye_c = [np.array((ex, head.Surface(HBASE).y(ex, ez) + 0.012, ez)) for ex, ez in head.EYE_XZ]
    for i in range(len(P)):
        lst = []
        rest = 1.0
        nw = neckw[i]
        if nw > 0:
            lst.append(('neck0', nw * (1 - neck1w[i])))          # blended, not switched
            lst.append(('neck1', nw * neck1w[i]))
        j = jaw[i]
        if j > 0.001:
            if tongue[i]:
                lst.append(('tongue1' if y[i] < head.YM + 0.05 else 'tongue0', j))
            else:
                lst.append(('jaw', j))
        f = flap[i]
        if f > 0.001:
            lst.append(('flapL' if x[i] > 0 else 'flapR', f))
            j += f
        hw = max(0.0, 1 - j - nw)
        if hw > 0.001:
            parts = [('head', 1.0)]
            if skull_d[i] < 0.03 and z[i] > -0.01:
                g = math.exp(-(skull_d[i] / 0.014) ** 2)
                parts.append(('skullL' if x[i] > head.skull_seam(1)[0][0] * 0 + 0.0 else 'skullR', g))
            for sg, s in ((-1, 'R'), (1, 'L')):
                if ear_d[sg][i] < 0.075 and x[i] * sg > 0.1:
                    parts.append(('ear' + s, 4.0 * smooth(0.075, 0.03, ear_d[sg][i])))
            for k, c in enumerate(eye_c):
                dd = np.linalg.norm(P[i] - c)
                if dd < 0.03:
                    parts.append((f'eye{k}', 0.6 * math.exp(-(dd / 0.016) ** 2)))
            tot = sum(w for _, w in parts)
            for b, w in parts:
                lst.append((b, hw * w / tot))
        out.append(lst)
    return out

def assign(o, per_vertex):
    """per_vertex: list of lists of (bone, w) -> vertex groups (batched)"""
    groups = {}
    for i, lst in enumerate(per_vertex):
        tot = sum(w for _, w in lst) or 1.0
        for b, w in lst:
            if w / tot > 0.002:
                groups.setdefault(b, {}).setdefault(round(w / tot, 3), []).append(i)
    for b, byw in groups.items():
        vg = o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
        for w, ids in byw.items():
            vg.add(ids, w, 'REPLACE')

def assign_arrays(o, bi, bw, names, idx_map=None):
    groups = {}
    for i in range(len(idx_map) if idx_map is not None else len(bi)):
        src = idx_map[i] if idx_map is not None else i
        for k in range(bw.shape[1]):
            w = bw[src, k]
            if w > 0.002:
                groups.setdefault(names[bi[src, k]], {}).setdefault(round(float(w), 3), []).append(i)
    for b, byw in groups.items():
        vg = o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
        for w, ids in byw.items():
            vg.add(ids, w, 'REPLACE')

# ===========================================================================
# 4. Materials.
def skin_material():
    m = bpy.data.materials.new('skin')
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bsdf = N.get('Principled BSDF')
    col = N.new('ShaderNodeVertexColor'); col.layer_name = 'Col'
    wet = N.new('ShaderNodeVertexColor'); wet.layer_name = 'Wet'
    tc = N.new('ShaderNodeTexCoord')
    def noise(scale, detail=6, rough=0.55, dist=0.0):
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        n.inputs['Distortion'].default_value = dist
        L.new(tc.outputs['Object'], n.inputs['Vector'])
        return n
    def mathn(op, a=None, b=None, va=0.0, vb=0.0):
        mm = N.new('ShaderNodeMath'); mm.operation = op
        if a is not None: L.new(a, mm.inputs[0])
        else: mm.inputs[0].default_value = va
        if b is not None: L.new(b, mm.inputs[1])
        else: mm.inputs[1].default_value = vb
        return mm
    blot = noise(5, 4, 0.5)
    fine = noise(48, 8, 0.6)
    mot = mathn('MULTIPLY', blot.outputs['Fac'], fine.outputs['Fac'])
    mad = N.new('ShaderNodeMath'); mad.operation = 'MULTIPLY_ADD'
    L.new(mot.outputs[0], mad.inputs[0]); mad.inputs[1].default_value = 1.0; mad.inputs[2].default_value = 0.68
    tint = N.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'
    tint.inputs['Factor'].default_value = 1.0
    L.new(col.outputs['Color'], tint.inputs['A'])
    L.new(mad.outputs[0], tint.inputs['B'])
    # faint veins
    vor = N.new('ShaderNodeTexVoronoi'); vor.feature = 'DISTANCE_TO_EDGE'
    vor.inputs['Scale'].default_value = 16
    L.new(tc.outputs['Object'], vor.inputs['Vector'])
    vl = mathn('LESS_THAN', vor.outputs['Distance'], None, 0, 0.012)
    vm = noise(2.5, 2)
    vk = mathn('MULTIPLY', vl.outputs[0], vm.outputs['Fac'])
    vk2 = mathn('MULTIPLY', vk.outputs[0], None, 0, 0.35)
    vmix = N.new('ShaderNodeMix'); vmix.data_type = 'RGBA'
    L.new(vk2.outputs[0], vmix.inputs['Factor'])
    L.new(tint.outputs['Result'], vmix.inputs['A'])
    vmix.inputs['B'].default_value = (0.06, 0.05, 0.075, 1)
    L.new(vmix.outputs['Result'], bsdf.inputs['Base Color'])
    rr = N.new('ShaderNodeMapRange')
    L.new(wet.outputs['Color'], rr.inputs['Value'])
    rr.inputs['To Min'].default_value = 0.66
    rr.inputs['To Max'].default_value = 0.08
    L.new(rr.outputs['Result'], bsdf.inputs['Roughness'])
    sp = N.new('ShaderNodeMapRange')
    L.new(wet.outputs['Color'], sp.inputs['Value'])
    sp.inputs['To Min'].default_value = 0.35
    sp.inputs['To Max'].default_value = 1.0
    L.new(sp.outputs['Result'], bsdf.inputs['Specular IOR Level'])
    # skin surface: lumps, wrinkles, creases, pores
    pores = noise(1500, 3, 0.6)
    wr = noise(170, 6, 0.65, 1.5)
    cr = N.new('ShaderNodeTexVoronoi'); cr.inputs['Scale'].default_value = 120
    L.new(tc.outputs['Object'], cr.inputs['Vector'])
    crm = N.new('ShaderNodeMapRange'); L.new(cr.outputs['Distance'], crm.inputs['Value']); crm.inputs['From Max'].default_value = 0.1
    lumps = noise(16, 4, 0.5)
    prev = None
    for src, strength, dist in ((lumps.outputs['Fac'], 0.25, 0.004), (crm.outputs['Result'], 0.1, 0.0007),
                                (wr.outputs['Fac'], 0.42, 0.0008), (pores.outputs['Fac'], 0.3, 0.0003)):
        b = N.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = strength
        b.inputs['Distance'].default_value = dist
        L.new(src, b.inputs['Height'])
        if prev:
            L.new(prev.outputs['Normal'], b.inputs['Normal'])
        prev = b
    L.new(prev.outputs['Normal'], bsdf.inputs['Normal'])
    bsdf.inputs['Subsurface Weight'].default_value = 0.15
    bsdf.inputs['Subsurface Radius'].default_value = (1.0, 0.35, 0.25)
    bsdf.inputs['Subsurface Scale'].default_value = 0.008
    return m

def vcol_material(name, rough, coat=0.0, sss=0.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    b = nt.nodes.get('Principled BSDF')
    c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'
    nt.links.new(c.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Scale'].default_value = 0.002
    return m

def simple_material(name, color, rough, spec=0.5, emit=0.0, emit_color=None, coat=0.0):
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = spec
    if emit:
        b.inputs['Emission Color'].default_value = (*(emit_color or color), 1)
        b.inputs['Emission Strength'].default_value = emit
    b.inputs['Coat Weight'].default_value = coat
    return m

# ===========================================================================
# 5. Colour by region.
def head_colors(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    ax = np.abs(x)
    c = np.tile(ASH, (len(P), 1))
    wet = np.zeros(len(P))
    # bruised sunken sockets, darker bags
    for ex, ez in head.EYE_XZ:
        ey = head.Surface(HBASE).y(ex, ez)
        d = np.sqrt((x - ex) ** 2 + ((z - ez) * 0.85) ** 2 + ((y - ey) * 0.5) ** 2)
        c = lerp(c, BRUISE, 0.85 * np.exp(-(d / 0.032) ** 2))
        c = lerp(c, DARK, 0.9 * np.exp(-(d / 0.018) ** 2))
        wet = np.maximum(wet, 0.4 * np.exp(-(d / 0.016) ** 2))
    # darker shading round the jaw, neck and under the ears
    c = lerp(c, c * 0.55, smooth(-0.11, -0.2, z) * smooth(-0.36, -0.26, z))
    # nose slits
    for sg in (-1, 1):
        d = np.sqrt(((x - sg * 0.012) / 0.008) ** 2 + ((z + 0.018) / 0.014) ** 2)
        c = lerp(c, DARK, 0.95 * np.exp(-d ** 2) * (y > -0.14))
    # every seam and cut: black-red, raw at the edges
    lines = [head.skull_pts(HSC)]
    for sg in (-1, 1):
        g = head.grin_curve(sg, n=40)
        lines.append([HSC.hit((gx, -0.3, gz), (0, 1, 0), 0.4) for gx, gz in g])
        ns = head.neck_seam(sg)
        lines.append([HSC.hit((nx, -0.3, nz), (0, 1, 0), 0.4) for nx, nz in ns])
        # the jaw cut under each cheek flap: its torn rim shows when the flap lifts
        jx = np.linspace(sg * 0.028, sg * (head.hinge_x(sg) - 0.004), 24)
        lines.append([HSC.hit((jx_, -0.3, float(head.jaw_z(np.array([jx_]))[0])), (0, 1, 0), 0.4) for jx_ in jx])
    lines = [[p for p in L if p is not None] for L in lines]
    sd = polyline_dist(P, lines)
    # closed, the cuts are healed-over scars: a thin dark line, dry. The raw
    # flesh is only on the cut walls and inside, seen when the face opens.
    c = lerp(c, DARK, 0.85 * np.exp(-(sd / 0.0022) ** 2))
    c = lerp(c, c * 0.8, np.exp(-(sd / 0.006) ** 2))
    # carved surfaces (mouth, cuts, sockets) lie inside the bare head: colour by depth
    carve = -HBASE.eval(P)
    inner = (carve > 0.0025) & (ax < 0.125) & (z > -0.27) & (z < -0.035) & (y > head.YM - 0.01)
    depth = smooth(head.YM + 0.002, head.YM + 0.09, y)
    c = lerp(c, DARK, 0.85 * smooth(0.0015, 0.006, carve) * ~inner)
    # the inside: raw, bloody, wet; glistening red at the torn walls, darker
    # meat deeper in, the throat going black
    blot = 0.5 + 0.5 * np.sin(x * 310 + np.sin(z * 220) * 2.0) * np.sin(z * 270 + y * 190)
    meat = lerp(FLESH * 1.6, BLOOD * 0.9, blot)
    # the rim of the teeth window is dark, dry lip skin; the meat starts inside
    lip = ASH * 0.45
    mc = lerp(lerp(lip, meat, smooth(0.08, 0.3, depth)), BLOOD * 0.25, smooth(0.45, 1.0, depth))
    mc = lerp(mc, mc * 0.25, smooth(-0.15, -0.24, z) * smooth(0.0, 0.04, y))     # down the throat
    c = np.where(inner[:, None], mc, c)
    wet = np.where(inner, smooth(0.06, 0.25, depth), wet)
    # the gums between the lower teeth: dark gaps (the roots show)
    # drips from the teeth, down the chin into the neck seams
    for dx, w, ln in ():             # (no drips on the closed face: the owner, 2026-12-05)
        xx = x - dx - 0.0025 * np.sin(z * 90 + dx * 50)
        m = (np.abs(xx) < w * (1 - 0.5 * smooth(head.WIN_BOT, head.WIN_BOT - ln, z))) & (z < head.WIN_BOT + 0.004) & (z > head.WIN_BOT - ln) & (y < -0.03)
        c = np.where(m[:, None], lerp(c, BLOOD, 0.92), c)
        wet = np.where(m, 0.85, wet)
    # the ears: thinner skin, a little warmer in the bowl
    for sg in (-1, 1):
        ec = head.ear_frame(sg)[0]
        d = np.linalg.norm(P - ec, axis=1)
        c = lerp(c, c * np.array((1.05, 0.9, 0.9)), smooth(0.06, 0.02, d))
    return c, wet

def body_colors(P, B):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    ax = np.abs(x)
    c = np.tile(ASH, (len(P), 1))
    wet = np.zeros(len(P))
    # hands dipped black from mid-forearm; feet dark from the ankle (sheets)
    for s in 'RL':
        W, E = J['wrist' + s], J['elbow' + s]
        dvec = W - E
        t = ((P - E) @ dvec) / dvec.dot(dvec)
        near = np.linalg.norm(P - (E + np.clip(t, 0, 1.6)[:, None] * dvec), axis=1) < 0.09
        k = smooth(0.55, 0.95, t) * near
        c = lerp(c, DARK * 1.3, k)
    c = lerp(c, DARK * 1.6, smooth(0.16, 0.05, z))
    c = lerp(c, c * 0.7, smooth(0.25, 0.12, z))
    # shading at joints: armpits, elbows, knees, groin, neck
    for p, r in [(J['kneeR'], 0.07), (J['kneeL'], 0.07), (J['elbowR'], 0.05), (J['elbowL'], 0.05), (J['pelvis'] + (0, -0.05, -0.08), 0.08)]:
        d = np.linalg.norm(P - p, axis=1)
        c = lerp(c, c * 0.7, 0.6 * np.exp(-(d / r) ** 2))
    c = lerp(c, c * 0.6, smooth(2.22, 2.38, z) * (ax < 0.1))
    # the ribs: darker in the hollows (the strokes on the sheet)
    # the ribs: the bone crests catch light, the gaps between them sink dark
    rib_zone = smooth(1.55, 1.65, z) * smooth(2.0, 1.9, z) * smooth(0.05, 0.1, ax) * (y < 0.06)
    relief = BBASE.eval(P)                                # > 0 where a rib lifts the skin
    c = lerp(c, c * 0.68, rib_zone * smooth(0.0035, 0.0005, relief))
    c = lerp(c, c * 1.12, rib_zone * smooth(0.001, 0.004, relief))
    # the stomach caves in under the ledge: shadowed
    c = lerp(c, c * 0.78, smooth(1.36, 1.46, z) * smooth(1.64, 1.56, z) * (y < 0.0) * smooth(0.16, 0.06, ax))
    # nipples
    for sx in (-1, 1):
        d = np.sqrt((x - sx * 0.152) ** 2 + (z - 1.905) ** 2) * (y < 0)
        c = lerp(c, BRUISE * 0.8, 0.9 * np.exp(-(d / 0.011) ** 2) * (y < 0))
    # the long seams, the gashes and slashes: dark and wet
    carve = -BBASE.eval(P)                                # cut into the skin: seams and gashes
    carve = np.where(np.abs(P[:, 0]) > 0.37, 0.0, carve) * (P[:, 2] > 0.12)
    c = lerp(c, RAW, 0.75 * smooth(0.0004, 0.002, carve))
    c = lerp(c, DARK, 0.9 * smooth(0.0015, 0.004, carve))
    wet = np.maximum(wet, 0.6 * smooth(0.0008, 0.003, carve))
    # drips running down the neck and chest from the mouth
    for dx, z1, wd in ((-0.036, 1.95, 0.004), (0.031, 2.05, 0.0035), (0.008, 2.2, 0.003)):
        xx = x - dx - 0.003 * np.sin(z * 35)
        m = (np.abs(xx) < wd) & (z > z1) & (z < 2.42) & (y < 0.0)
        c = np.where(m[:, None], lerp(c, BLOOD, 0.9), c)
        wet = np.where(m, 0.8, wet)
    return c, wet

GROOVES = []
def body_groove_dist(P):
    return polyline_dist(P, GROOVES) if GROOVES else np.full(len(P), 1.0)

def collect_grooves(BS):
    """the same paths body.seams_and_wounds cut, for colouring"""
    ref = body.base()
    front = lambda x, z: ref.hit(np.array((x, -0.4, z)), np.array((0, 1.0, 0)))
    def path(pp):
        pts = [front(x, z) for x, z in pp]
        return [p for p in pts if p is not None]
    GROOVES.append(path([(-0.034 - 0.012 * t + 0.004 * math.sin(t * 13), 2.36 - t * 1.08) for t in np.linspace(0, 1, 60)]))
    GROOVES.append(path([(0.034 + 0.008 * t + 0.003 * math.sin(t * 11), 2.36 - t * 0.33) for t in np.linspace(0, 1, 20)]))
    GROOVES.append(path([(0.07 + 0.006 * math.sin(t * 9), 1.585 - t * 0.31) for t in np.linspace(0, 1, 20)]))
    K, H = J['kneeR'], J['hipR']
    for f, w, tilt in ((0.62, 0.08, 0.35), (0.72, 0.09, 0.25), (0.83, 0.07, 0.4)):
        c = H + (K - H) * f
        a = ref.hit(c + np.array((-w * 0.6, -0.3, w * tilt * 0.5)), np.array((0, 1.0, 0)))
        b = ref.hit(c + np.array((w * 0.5, -0.3, -w * tilt * 0.5)), np.array((0, 1.0, 0)))
        if a is not None and b is not None:
            GROOVES.append([a, (a + b) / 2, b])
    H, K, A = J['hipL'], J['kneeL'], J['ankleL']
    for k in range(9):
        f = 0.35 + k * 0.1
        c = H + (K - H) * f if f <= 1 else K + (A - K) * (f - 1) * 1.2
        a = ref.hit(c + np.array((0.25, -0.05, 0.012)), np.array((-1, 0.25, 0)))
        b = ref.hit(c + np.array((0.25, -0.16, -0.012)), np.array((-1, 0.75, 0)))
        if a is not None and b is not None:
            GROOVES.append([a, (a + b) / 2, b])

# ===========================================================================
def build():
    global HSC, HBASE
    reset()
    head_o, HSC, hv = build_head()
    HBASE = head.base()
    body_o, BS = build_body()
    global BBASE
    BBASE = body.base()
    eyes = build_eyes(HSC)
    teeth, teeth_groups = build_teeth()
    horns = build_horns(HSC)
    claws, claw_owner = build_claws()
    stitches, st_groups = build_stitches(HSC)
    log('parts')

    # colours
    hc, hw = head_colors(hv)
    set_attr(head_o, 'Col', hc); set_attr(head_o, 'Wet', hw)
    BV = verts_of(body_o)
    bc, bwet = body_colors(BV, None)
    set_attr(body_o, 'Col', bc); set_attr(body_o, 'Wet', bwet)
    log('colours')

    # rig and weights
    B = bone_table()
    rig = build_armature(B)
    g = BS.grad(BV)
    BN = g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
    bi, bw, names = body_weights(BV, B, BN)
    joints = [J['shoulderR'], J['shoulderL'], J['hipR'], J['hipL'], J['neck0'], J['clavR'], J['clavL']]
    smooth_weights(body_o, BV, bi, bw, names, joints, 0.32, width=0.10, h=0.0042 if QUICK else 0.0028)
    assign_arrays(body_o, bi, bw, names)
    top = np.array(names)[bi[:, 0]]
    bristles, roots = build_bristles(body_o, top)
    assign_arrays(bristles, bi, bw, names, idx_map=roots)
    assign(head_o, head_weights(hv))
    assign(teeth, [[(g, 1.0)] for g in teeth_groups])
    assign(stitches, [[(g, 1.0)] for g in st_groups])
    assign(claws, [[(b, 1.0)] for b in claw_owner])
    for k, (e, c) in enumerate(eyes):
        assign(e, [[(f'eye{k}', 1.0)]] * len(e.data.vertices))
    for (h, p), s in zip(horns, 'RL'):
        assign(h, [[('horn' + s, 1.0)]] * len(h.data.vertices))
    log('weights')

    # materials
    skin = skin_material()
    mats = {
        'skin': skin,
        'eye': simple_material('eye_neon', (0.9, 0.97, 1.0), 0.05, 1.0, emit=4, emit_color=(0.8, 0.94, 1.0)),
        'tooth': vcol_material('tooth', 0.32, coat=0.5, sss=0.12),
        'claw': simple_material('claw', (0.01, 0.009, 0.009), 0.22, 0.7, coat=0.4),
        'horn': simple_material('horn', (0.03, 0.026, 0.024), 0.45, 0.45),
        'thread': simple_material('thread', (0.03, 0.017, 0.014), 0.4, 0.5),
        'hair': simple_material('bristle', (0.02, 0.018, 0.017), 0.5, 0.4),
    }
    for o, k in [(head_o, 'skin'), (body_o, 'skin'), (teeth, 'tooth'), (claws, 'claw'), (stitches, 'thread'), (bristles, 'hair')] + \
                [(e, 'eye') for e, _ in eyes] + [(h, 'horn') for h, _ in horns]:
        o.data.materials.append(mats[k])

    # breathing: the ribcage swells; the hair rides on the skin
    BN = normals_of(body_o)
    k = smooth(1.6, 1.75, BV[:, 2]) * smooth(2.15, 2.0, BV[:, 2]) * (np.abs(BV[:, 0]) < 0.24)
    off = BN * 0.012 * k[:, None]
    body_o.shape_key_add(name='Basis'); kb = body_o.shape_key_add(name='breath')
    kb.data.foreach_set('co', (BV + off).ravel())
    HV = verts_of(bristles)
    bristles.shape_key_add(name='Basis'); kb = bristles.shape_key_add(name='breath')
    kb.data.foreach_set('co', (HV + off[roots]).ravel())
    # one skinned mesh
    parts = [body_o, head_o, teeth, claws, stitches, bristles] + [e for e, _ in eyes] + [h for h, _ in horns]
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = body_o
    bpy.ops.object.join()
    cr = body_o
    cr.name = 'creature'
    mod = cr.modifiers.new('rig', 'ARMATURE')
    mod.object = rig
    cr.parent = rig
    print('shape keys', [kb.name for kb in cr.data.shape_keys.key_blocks] if cr.data.shape_keys else None)
    # eye lights (the neon lights its own sockets)
    for kk, (e, c) in enumerate(eyes):
        ld = bpy.data.lights.new(f'eyelight{kk}', 'POINT')
        ld.energy, ld.shadow_soft_size, ld.color = 0.05, 0.003, (0.78, 0.93, 1.0)
        lo = bpy.data.objects.new(f'eyelight{kk}', ld)
        bpy.context.collection.objects.link(lo)
        lo.location = Vector(c) + Vector((0, -0.018, 0))
        lo.parent = rig
        lo.parent_type = 'BONE'
        lo.parent_bone = f'eye{kk}'
        lo.matrix_world = Matrix.Translation(Vector(c) + Vector((0, -0.018, 0)))
    log('creature', len(cr.data.polygons), 'faces,', len(rig.data.bones), 'bones,', len(cr.vertex_groups), 'groups')
    return cr, rig

HSC = HBASE = BBASE = None
cr, rig = build()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'creature.blend'))
log('saved')
