# The creature, built from the owner's concept sheets (docs/art/creature/,
# head variant B on the sheet-4 body). Scripted so it can be rebuilt and tuned.
# Run headless:
#   "C:/Program Files/Blender Foundation/Blender 5.0/blender.exe" -b --factory-startup --python tools/creature/build.py -- [--no-render]
# Writes tools/creature/out/creature.blend and preview renders.
# Blender is Z-up; the creature faces -Y; its right side is -X.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def gauss(d2, r):
    return math.exp(-d2 / (r * r))

def lerp3(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))

def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for d in list(coll):
            coll.remove(d)

def activate(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o

def apply_mods(o):
    activate(o)
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)

# ---------------------------------------------------------------------------
# 1. Skeleton graph: joint -> (position, radius x, radius y). Standing straight,
#    arms in a loose A pose for rigging. Height 2.8 m to the crown.
J = {}
E = []
CAGE = 1.45   # the subdivision shrinks the skin hull; scale the radii up to match
def j(name, p, rx, ry=None, parent=None):
    J[name] = (Vector(p), rx * CAGE, (ry if ry is not None else rx) * CAGE)
    if parent:
        E.append((parent, name))

j('pelvis', (0, 0.01, 1.36), 0.15, 0.10)
j('belly', (0, 0.02, 1.55), 0.095, 0.075, 'pelvis')      # pinched waist
j('ribs_lo', (0, 0.01, 1.74), 0.16, 0.105, 'belly')
j('chest', (0, 0.0, 1.95), 0.19, 0.12, 'ribs_lo')
j('neck0', (0, 0.01, 2.17), 0.07, 0.06, 'chest')
j('neck1', (0, -0.02, 2.34), 0.045, 0.045, 'neck0')       # long thin neck
j('neck2', (0, -0.05, 2.48), 0.042, 0.042, 'neck1')
j('neck3', (0, -0.07, 2.58), 0.04, 0.04, 'neck2')       # runs up into the head
for s, sx in (('R', -1), ('L', 1)):
    up = 0.0 if s == 'R' else 0.035                        # uneven, sloped shoulders
    j('clav' + s, (sx * 0.12, 0.0, 2.10 + up * 0.5), 0.06, 0.05, 'chest')
    j('shoulder' + s, (sx * 0.25, 0.01, 2.05 + up), 0.05, 0.05, 'clav' + s)
    j('arm' + s, (sx * 0.30, 0.02, 1.80 + up), 0.046, 0.044, 'shoulder' + s)
    j('elbow' + s, (sx * 0.34, 0.03, 1.55 + up), 0.042, 0.04, 'arm' + s)
    j('fore' + s, (sx * 0.36, 0.01, 1.25 + up), 0.033, 0.03, 'elbow' + s)
    j('wrist' + s, (sx * 0.38, -0.01, 0.98 + up), 0.026, 0.022, 'fore' + s)
    j('palm' + s, (sx * 0.395, -0.02, 0.90 + up), 0.035, 0.016, 'wrist' + s)
    # Four long fingers with an extra joint, and a thumb.
    for k, (ox, oy, ln) in enumerate(((-0.030, -0.030, 0.34), (-0.010, -0.034, 0.38), (0.012, -0.030, 0.36), (0.030, -0.022, 0.30))):
        base = Vector((sx * (0.40 + ox * 0.6), oy, 0.85 + up))
        prev = 'palm' + s
        for n in range(5):
            t = (n + 1) / 5
            # fingers hang down and hook inward at the ends
            p = base + Vector((sx * ox * 0.6 * t, -0.03 * math.sin(t * 2.6), -ln * t))
            name = f'f{k}{n}{s}'
            j(name, p, 0.011 - 0.004 * t, 0.010 - 0.004 * t, prev)
            prev = name
    tb = Vector((sx * 0.37, -0.045, 0.90 + up))
    prev = 'palm' + s
    for n in range(4):
        t = (n + 1) / 4
        p = tb + Vector((-sx * 0.02 * t, -0.04 * t, -0.18 * t))
        name = f't{n}{s}'
        j(name, p, 0.012 - 0.004 * t, 0.011 - 0.004 * t, prev)
        prev = name
    j('hip' + s, (sx * 0.12, 0.01, 1.30), 0.09, 0.085, 'pelvis')
    j('thigh' + s, (sx * 0.15, 0.0, 1.02), 0.07, 0.068, 'hip' + s)
    j('knee' + s, (sx * 0.17, -0.03, 0.72), 0.05, 0.05, 'thigh' + s)   # bony knees
    j('shin' + s, (sx * 0.175, 0.0, 0.42), 0.036, 0.038, 'knee' + s)
    j('ankle' + s, (sx * 0.18, 0.04, 0.10), 0.03, 0.035, 'shin' + s)
    j('heel' + s, (sx * 0.18, 0.07, 0.05), 0.035, 0.03, 'ankle' + s)
    j('foot' + s, (sx * 0.185, -0.06, 0.04), 0.045, 0.022, 'ankle' + s)
    for k, (ox, ln) in enumerate(((-0.035, 0.13), (-0.012, 0.16), (0.012, 0.15), (0.034, 0.12))):
        prev = 'foot' + s
        for n in range(3):
            t = (n + 1) / 3
            p = Vector((sx * (0.185 + ox * (1 + 0.6 * t)), -0.06 - ln * t, 0.03 - 0.015 * t))
            name = f'toe{k}{n}{s}'
            j(name, p, 0.011 - 0.003 * t, 0.009 - 0.003 * t, prev)
            prev = name

# ---------------------------------------------------------------------------
# 2. Body mesh from the skeleton (Skin modifier), subdivided, then shaped.
def build_body():
    names = list(J)
    idx = {n: i for i, n in enumerate(names)}
    me = bpy.data.meshes.new('body')
    me.from_pydata([J[n][0] for n in names], [(idx[a], idx[b]) for a, b in E], [])
    o = bpy.data.objects.new('body', me)
    bpy.context.collection.objects.link(o)
    sk = o.modifiers.new('skin', 'SKIN')
    sk.branch_smoothing = 0.6
    sk.use_smooth_shade = True
    for n in names:
        d = me.skin_vertices[0].data[idx[n]]
        d.radius = (J[n][1], J[n][2])
        d.use_root = n == 'pelvis'
    sub = o.modifiers.new('sub', 'SUBSURF')
    sub.levels = 2
    sub.render_levels = 2
    apply_mods(o)
    shape_body(o)
    return o

def shape_body(o):
    me = o.data
    for v in me.vertices:
        p = v.co
        x, y, z = p.x, p.y, p.z
        n = v.normal
        d = 0.0
        ax = abs(x)
        front = smooth(0.06, -0.08, y)          # 1 on the front surface
        torso = ax < 0.2
        # Ribs: grooves sloping down toward the front, chest band only.
        if torso and 1.70 < z < 2.08:
            band = smooth(1.70, 1.76, z) * smooth(2.08, 2.0, z)
            r = z + 0.10 * (ax / 0.18) ** 1.4 + 0.05 * front
            d -= 0.010 * band * (0.5 + 0.5 * math.cos(2 * math.pi * r / 0.052)) * (0.4 + 0.6 * smooth(0.02, 0.15, ax))
        # Sunken belly under the ribcage, starved.
        if torso:
            d -= 0.03 * front * gauss((z - 1.58) ** 2, 0.09) * gauss(x * x, 0.12)
            # sternum ridge and the hollow beside it
            d += 0.006 * front * gauss(x * x, 0.015) * smooth(1.76, 1.85, z) * smooth(2.08, 1.98, z)
            # hip bones jut out
            d += 0.012 * gauss((z - 1.40) ** 2, 0.05) * gauss((ax - 0.13) ** 2, 0.04) * front
            # spine ridge on the back
            back = smooth(-0.04, 0.08, y)
            d += 0.008 * back * gauss(x * x, 0.012) * smooth(1.45, 1.6, z)
            # shoulder blades
            d += 0.012 * back * gauss((ax - 0.10) ** 2 + (z - 1.98) ** 2, 0.07)
        # Bony knees and elbows.
        for s in (-1, 1):
            d += 0.012 * gauss((x - s * 0.17) ** 2 + (y + 0.06) ** 2 + (z - 0.72) ** 2, 0.045)
            d += 0.008 * gauss((x - s * 0.34) ** 2 + (y - 0.06) ** 2 + (z - 1.55) ** 2, 0.04)
        p += n * d

# ---------------------------------------------------------------------------
# 3. Head, variant B: unit space first (x right, y back, z up), then placed.
HEAD_POS = Vector((0, -0.075, 2.63))
HEAD_SCALE = Vector((0.115, 0.125, 0.145))   # half extents, m
# Eye sockets (unit space): two stacked on its right (-x), one on its left.
EYES = [Vector((-0.36, -0.86, 0.30)), Vector((-0.43, -0.80, 0.02)), Vector((0.46, -0.80, 0.14))]

def mouth_z(x):           # the grin: an upturned curve, ear to ear
    return -0.40 + 0.30 * x * x

def build_head():
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=72, radius=1)
    o = bpy.context.active_object
    o.name = 'head'
    me = o.data
    for v in me.vertices:
        p = v.co.copy()
        x, y, z = p.x, p.y, p.z
        # Overall form: big rounded cranium, wide cheeks at the grin, rounded chin.
        sx = 1.0 + 0.10 * smooth(-0.2, 0.6, z) + 0.12 * gauss((z + 0.35) ** 2, 0.12)
        sx *= 1.0 - 0.18 * smooth(-0.55, -0.95, z)
        sy = 1.0 + 0.05 * smooth(0, 0.7, z) - 0.10 * smooth(-0.4, -0.9, z)
        p.x *= sx
        p.y *= sy
        if z < -0.6:
            p.y -= 0.08 * (z + 0.6) * -1          # chin forward a touch
        n = p.normalized()
        d = 0.0
        front = smooth(0.1, -0.5, y)
        # Eye sockets: deep and bruised.
        for e in EYES:
            d -= 0.14 * gauss((p - e).length_squared, 0.20)
            d += 0.03 * gauss(((p - e).length - 0.27) ** 2, 0.08)   # swollen lids
        # Skull-like nose: two slits.
        for s in (-1, 1):
            d -= 0.08 * front * gauss((x - s * 0.06) ** 2 / 0.4 + (z + 0.10) ** 2, 0.06)
        d += 0.04 * front * gauss(x * x + (z - 0.0) ** 2, 0.12)       # nasal bridge
        # Cheekbones.
        for s in (-1, 1):
            d += 0.05 * front * gauss((x - s * 0.55) ** 2 + (z + 0.12) ** 2, 0.18)
        # The mouth: a deep recess where the teeth sit, a stitched line to the ears.
        mz = mouth_z(x)
        dz = z - mz
        if y < 0.2:
            width = 0.11 * smooth(0.95, 0.55, abs(x))           # open part of the grin
            d -= 0.22 * gauss(dz * dz, max(0.012, width)) * smooth(0.95, 0.5, abs(x)) * front
            d -= 0.04 * gauss(dz * dz, 0.025) * smooth(1.05, 0.9, abs(x) + 0.2)  # the sewn slit to the ears
            d += 0.03 * gauss((dz - 0.14) ** 2, 0.05) * smooth(0.8, 0.3, abs(x)) * front   # lips pulled tight
        # Seam down the middle of the skull, front to back over the top.
        if z > -0.05:
            d -= 0.025 * gauss(x * x, 0.035) * smooth(-0.05, 0.25, z)
        # Temples sunken.
        for s in (-1, 1):
            d -= 0.04 * gauss((x - s * 0.85) ** 2 + (z - 0.25) ** 2 + (y + 0.2) ** 2, 0.2)
        p += n * d
        v.co = Vector((p.x * HEAD_SCALE.x, p.y * HEAD_SCALE.y, p.z * HEAD_SCALE.z))
    o.location = HEAD_POS
    o.rotation_euler = (math.radians(-10), 0, 0)   # tipped forward
    bpy.ops.object.shade_smooth()
    return o

def head_point(u):
    """unit head space -> world, on the tipped head"""
    m = Matrix.Translation(HEAD_POS) @ Matrix.Rotation(math.radians(-10), 4, 'X')
    return m @ Vector((u.x * HEAD_SCALE.x, u.y * HEAD_SCALE.y, u.z * HEAD_SCALE.z))

def add_mesh(name, verts, faces, smooth_shade=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if smooth_shade:
        for f in me.polygons:
            f.use_smooth = True
    return o

def horn_mesh(name, base, axis, length, r0, bend, sides=10, rings=8):
    """A curved, tapering cone from base along axis, bent toward `bend`."""
    verts, faces = [], []
    axis = axis.normalized()
    side = axis.cross(Vector((0, 0, 1)))
    if side.length < 1e-3:
        side = Vector((1, 0, 0))
    side.normalize()
    up = side.cross(axis).normalized()
    for r in range(rings + 1):
        t = r / rings
        c = base + axis * (length * t) + bend * (t * t)
        rad = r0 * (1 - t) ** 0.9 + 0.0005
        for s in range(sides):
            a = 2 * math.pi * s / sides
            verts.append(c + side * math.cos(a) * rad + up * math.sin(a) * rad)
    for r in range(rings):
        for s in range(sides):
            a, b = r * sides + s, r * sides + (s + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    verts.append(base - axis * 0.002)
    for s in range(sides):
        faces.append((len(verts) - 1, (s + 1) % sides, s))
    return add_mesh(name, verts, faces)

def build_parts():
    parts = []
    # Horns: short, at the crown, angled out and up, curving forward.
    for s in (-1, 1):
        base = head_point(Vector((s * 0.42, -0.15, 0.82)))
        parts.append(horn_mesh('horn', base, Vector((s * 0.45, 0.05, 1)), 0.075, 0.016, Vector((s * 0.01, -0.012, 0))))
    # Eyes: pale, a little proud of the socket floor.
    for k, e in enumerate(EYES):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.0125, location=head_point(e * 0.93))
        eye = bpy.context.active_object
        eye.name = f'eye{k}'
        bpy.ops.object.shade_smooth()
        parts.append(eye)
    # Ears: large, flared, set at mid height.
    for s in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=24, radius=1)
        ear = bpy.context.active_object
        ear.name = 'ear'
        for v in ear.data.vertices:
            p = v.co
            bowl = -0.5 * gauss(p.y * p.y + p.z * p.z, 0.6) if p.x * s > 0 else 0
            v.co = Vector((p.x * 0.22 + s * bowl * 0.16, p.y * 0.95, p.z * 1.0))
        ear.scale = (0.05, 0.05, 0.062)
        ear.location = head_point(Vector((s * 1.05, 0.10, -0.08)))
        ear.rotation_euler = (0, s * math.radians(-25), s * math.radians(28))
        bpy.ops.object.shade_smooth()
        parts.append(ear)
    # Teeth: big, crowded, top and bottom rows along the grin.
    tv, tf = [], []
    def tooth(c, w, h, down, lean):
        base_i = len(tv)
        hw = w / 2
        for dz in (0, 1):
            z = c.z + (-h if down else h) * dz
            t = 0.75 if dz else 1.0
            for dx, dy in ((-hw * t, -0.004), (hw * t, -0.004), (hw * t, 0.006), (-hw * t, 0.006)):
                tv.append(Vector((c.x + dx + lean * dz, c.y + dy, z)))
        q = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        tf.extend(tuple(base_i + i for i in f) for f in q)
    n = 16
    for row, down in (('top', True), ('bot', False)):
        for i in range(n):
            u = -0.62 + 1.24 * (i + 0.5) / n
            mz = mouth_z(u) + (0.035 if down else -0.035)
            surf = Vector((u, -math.sqrt(max(0.05, 1 - u * u - mz * mz)) + 0.06, mz))
            c = head_point(surf)
            w = 0.0105 * (1 - 0.35 * abs(u))
            h = (0.021 if down else 0.018) * (1 - 0.3 * abs(u)) * (0.85 + 0.3 * ((i * 7919) % 5) / 5)
            tooth(c, w, h, down, 0.002 * ((i * 31) % 3 - 1))
    parts.append(add_mesh('teeth', tv, tf, smooth_shade=False))
    # Claws on every fingertip and toe: long, black, hooked.
    for name in J:
        is_f = name.startswith('f') and name[2] == '4'
        is_t = name.startswith('t') and not name.startswith('toe') and name[1] == '3'
        is_toe = name.startswith('toe') and name[4] == '2'
        if not (is_f or is_t or is_toe):
            continue
        tip = J[name][0]
        prev = [a for a, b in E if b == name][0]
        axis = (tip - J[prev][0]).normalized()
        ln = 0.085 if is_f else 0.055 if is_t else 0.04
        hook = Vector((0, -1, 0)) if not is_toe else Vector((0, 0, -1))
        parts.append(horn_mesh('claw', tip - axis * 0.004, axis, ln, 0.0075 if not is_toe else 0.006, hook * ln * 0.35, sides=8, rings=7))
    return parts

# ---------------------------------------------------------------------------
# 4. Color: ashen skin, black-dipped hands and forearms, bruised sockets, the
#    drip from the mouth, the seam. (Preview only; real maps come in step 4.)
ASH = (0.20, 0.19, 0.18)
DARK = (0.03, 0.026, 0.024)
BRUISE = (0.12, 0.10, 0.10)
DRIP = (0.025, 0.008, 0.007)

def paint(o, fn):
    me = o.data
    attr = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='POINT')
    mw = o.matrix_world
    for i, v in enumerate(me.vertices):
        c = fn(mw @ v.co, v.co)
        attr.data[i].color = (c[0], c[1], c[2], 1)

def body_color(w, _l):
    c = ASH
    ax = abs(w.x)
    # hands and forearms darken toward the tips (sheet 1)
    if ax > 0.27 and w.z < 1.45:
        c = lerp3(c, DARK, smooth(1.40, 0.95, w.z))
    # feet and toes go dark too
    c = lerp3(c, lerp3(ASH, DARK, 0.7), smooth(0.25, 0.04, w.z))
    # dark slashes across the torso and thighs (sheet 4)
    for sx, z0, z1 in ((-0.07, 1.62, 2.05), (0.06, 1.48, 1.92), (0.09, 1.58, 1.80)):
        if abs(w.x - sx) < 0.008 and z0 < w.z < z1 and w.y < 0.03:
            c = lerp3(c, DARK, 0.85)
    for s in (-1, 1):
        if abs(w.x - s * 0.17) < 0.07 and 0.95 < w.z < 1.10 and abs((w.z - 1.0) - 0.4 * (w.x - s * 0.17)) < 0.008:
            c = lerp3(c, DARK, 0.8)
    # the drip: runs from the mouth, down the neck and chest
    if w.y < 0.02:
        for dx, z1 in ((-0.012, 1.80), (0.018, 2.15), (0.0, 2.05)):
            if abs(w.x - dx) < 0.006 * (0.6 + 0.4 * smooth(z1, 2.5, w.z)) and z1 < w.z < 2.5:
                c = lerp3(c, DRIP, 0.9)
    return c

def head_color(w, l):
    c = ASH
    u = Vector((l.x / HEAD_SCALE.x, l.y / HEAD_SCALE.y, l.z / HEAD_SCALE.z))
    for e in EYES:
        c = lerp3(c, BRUISE, 0.85 * gauss((u - e).length_squared, 0.07))
    mz = mouth_z(u.x)
    if u.y < 0.3:
        c = lerp3(c, DARK, 0.9 * gauss((u.z - mz) ** 2, 0.004 + 0.01 * smooth(0.9, 0.5, abs(u.x))))
        # drip lines under the grin
        for dx in (-0.12, 0.10, 0.22):
            if abs(u.x - dx) < 0.035 and mz - 0.6 < u.z < mz:
                c = lerp3(c, DRIP, 0.85)
    if u.z > -0.05 and abs(u.x) < 0.02:
        c = lerp3(c, DARK, 0.7)       # the seam
    return c

def materials(body, head, parts):
    def mat(name, color=None, rough=0.75, attr=False, emit=0.0, spec=0.3):
        m = bpy.data.materials.new(name)
        nt = m.node_tree
        bsdf = nt.nodes.get('Principled BSDF')
        if attr:
            vc = nt.nodes.new('ShaderNodeVertexColor')
            vc.layer_name = 'Col'
            nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
        else:
            bsdf.inputs['Base Color'].default_value = (*color, 1)
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Specular IOR Level'].default_value = spec
        if emit:
            bsdf.inputs['Emission Color'].default_value = (1, 1, 0.97, 1)
            bsdf.inputs['Emission Strength'].default_value = emit
        return m
    skin = mat('skin', attr=True, rough=0.8)
    body.data.materials.append(skin)
    head.data.materials.append(skin)
    eye = mat('eye', (0.9, 0.9, 0.85), rough=0.15, emit=2.5, spec=0.8)
    tooth = mat('tooth', (0.30, 0.26, 0.17), rough=0.4, spec=0.5)
    claw = mat('claw', (0.015, 0.013, 0.012), rough=0.35, spec=0.6)
    horn = mat('horn', (0.07, 0.06, 0.055), rough=0.55)
    for p in parts:
        n = p.name
        p.data.materials.append(eye if n.startswith('eye') else tooth if n.startswith('teeth') else claw if n.startswith('claw') else horn if n.startswith('horn') else skin)
        if n.startswith('ear'):
            paint(p, lambda w, l: lerp3(ASH, BRUISE, 0.35))

# ---------------------------------------------------------------------------
# 5. Preview renders: front, three-quarter, side, face close-up.
def render_previews():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 900, 1200
    sc.view_settings.view_transform = 'AgX'
    world = bpy.data.worlds.new('w') if not sc.world else sc.world
    sc.world = world
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.20, 0.20, 0.20, 1)
    bg.inputs['Strength'].default_value = 0.6
    def light(name, loc, energy, size):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy, ld.size = energy, size
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        bpy.context.collection.objects.link(lo)
        lo.rotation_euler = (Vector((0, 0, 1.6)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('key', (-2.5, -3.5, 3.5), 260, 2.5)
    light('fill', (3, -2.5, 2), 60, 3)
    light('rim', (1.5, 3.5, 3), 500, 2)
    cd = bpy.data.cameras.new('cam')
    cam = bpy.data.objects.new('cam', cd)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    shots = [
        ('front', (0, -6.5, 1.45), (0, 0, 1.42), 32, None),
        ('three_quarter', (-4.3, -4.8, 1.7), (0, 0, 1.42), 32, None),
        ('side', (-6.5, 0, 1.45), (0, 0, 1.42), 32, None),
        ('face', (-0.25, -1.2, 2.66), (0, -0.07, 2.62), 60, (1000, 1000)),
    ]
    for name, loc, tgt, lens, res in shots:
        cam.location = loc
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        cd.lens = lens
        if res:
            sc.render.resolution_x, sc.render.resolution_y = res
        sc.render.filepath = os.path.join(OUT, f'preview_{name}.png')
        bpy.ops.render.render(write_still=True)
        print('rendered', sc.render.filepath)

def main():
    reset()
    body = build_body()
    head = build_head()
    parts = build_parts()
    paint(body, body_color)
    paint(head, head_color)
    materials(body, head, parts)
    tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    print('faces total', tris, 'body', len(body.data.polygons), 'head', len(head.data.polygons))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'creature.blend'))
    if '--no-render' not in ARGS:
        render_previews()

main()
