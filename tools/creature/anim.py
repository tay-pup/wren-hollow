# Poses, animations and renders for the creature (after build.py).
#
#   blender -b tools/creature/out/creature.blend --python tools/creature/anim.py -- <job> [--test]
#
# jobs: stills (sheet comparisons + close-ups), or a video name from VIDEOS.
# Renders EEVEE on a grey studio backdrop into tools/creature/out/<job>/.
import bpy, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from mathutils import Vector, Matrix, Quaternion, Euler
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
JOB = ARGS[0] if ARGS else 'stills'
TEST = '--test' in ARGS
OUT = os.path.join(HERE, 'out', JOB)
os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene
rig = bpy.data.objects['rig']
cr = bpy.data.objects['creature']
PB = rig.pose.bones
for pb in PB:
    pb.rotation_mode = 'QUATERNION'
# Posing only needs the rig: don't deform the 1.4M-face mesh on every bone
# update (renders still deform: they use the render settings).
for m in cr.modifiers:
    m.show_viewport = False

def upd():
    bpy.context.view_layer.update()

# ---------------------------------------------------------------------------
# Studio: a seamless grey sweep, soft key, fill and rim; neon bloom.
def studio():
    import bmesh
    me = bpy.data.meshes.new('cyc')
    bm = bmesh.new()
    W, D, H, R = 14.0, 7.0, 7.0, 2.2
    prof = []
    for i in range(13):
        a = i / 12 * math.pi / 2
        prof.append((D / 2 - R + R * math.sin(a), R - R * math.cos(a)))
    prof = [(-D, 0.0)] + prof + [(D / 2, H)]
    rows = []
    for x in (-W / 2, W / 2):
        rows.append([bm.verts.new((x, y, z)) for y, z in prof])
    for i in range(len(prof) - 1):
        bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
    bm.to_mesh(me)
    o = bpy.data.objects.new('cyc', me)
    bpy.context.collection.objects.link(o)
    for f in me.polygons:
        f.use_smooth = True
    m = bpy.data.materials.new('backdrop')
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.16, 0.16, 0.16, 1)
    b.inputs['Roughness'].default_value = 0.85
    me.materials.append(m)
    o.location = (0, 1.2, 0)
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.21, 0.21, 0.21, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.35
    def light(name, loc, energy, size, color=(1, 1, 1), tgt=(0, 0, 1.6)):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy, ld.size, ld.color = energy, size, color
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        return lo
    light('key', (-2.6, -3.6, 4.2), 420, 2.2, (1.0, 0.97, 0.92))
    light('fill', (3.4, -3.0, 2.0), 90, 4.0, (0.85, 0.9, 1.0))
    light('rim', (1.8, 3.0, 3.8), 520, 2.0, (0.85, 0.92, 1.0))
    light('top', (0, -0.5, 6.0), 60, 3.0)
    sc.render.engine = 'BLENDER_EEVEE'
    ee = sc.eevee
    for k, v in (('taa_render_samples', 24 if TEST else 64), ('use_raytracing', True), ('use_shadows', True),
                 ('shadow_ray_count', 2), ('shadow_step_count', 8), ('use_fast_gi', True)):
        if hasattr(ee, k):
            try:
                setattr(ee, k, v)
            except Exception as e:
                print('eevee', k, e)
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    try:
        ng = bpy.data.node_groups.new('comp', 'CompositorNodeTree')
        sc.compositing_node_group = ng
        rl = ng.nodes.new('CompositorNodeRLayers')
        gl = ng.nodes.new('CompositorNodeGlare')
        out = ng.nodes.new('NodeGroupOutput')
        ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
        for key, val in (('Type', 'Fog Glow'), ('Quality', 'High'), ('Threshold', 1.2), ('Size', 0.45), ('Strength', 0.35)):
            if key in gl.inputs:
                try:
                    gl.inputs[key].default_value = val
                except Exception:
                    pass
        if hasattr(gl, 'glare_type'):
            gl.glare_type = 'FOG_GLOW'
        ng.links.new(rl.outputs['Image'], gl.inputs['Image'])
        ng.links.new(gl.outputs['Image'], out.inputs[0])
    except Exception as e:
        print('glare off', e)
    cd = bpy.data.cameras.new('cam')
    cam = bpy.data.objects.new('cam', cd)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    cd.clip_start = 0.01
    return cam

# ---------------------------------------------------------------------------
# Posing: aim bones at world directions, parent to child.
def rest():
    for pb in PB:
        pb.matrix_basis = Matrix()
    upd()

def aim(name, d):
    pb = PB[name]
    upd()
    M = pb.matrix.copy()
    cur = M.col[1].xyz.normalized()
    q = cur.rotation_difference(Vector(d).normalized())
    pb.matrix = Matrix.Translation(M.translation) @ q.to_matrix().to_4x4() @ M.to_3x3().to_4x4()
    upd()

def turn(name, axis, deg, local=True):
    """rotate a bone about its own (local) axis or a world axis"""
    pb = PB[name]
    upd()
    M = pb.matrix.copy()
    if local:
        ax = M.to_3x3() @ Vector({'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1)}[axis])
    else:
        ax = Vector({'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1)}[axis])
    R = Matrix.Rotation(math.radians(deg), 4, ax)
    pb.matrix = Matrix.Translation(M.translation) @ R @ M.to_3x3().to_4x4()
    upd()

def curl(side, amount, spread=0.0, thumb=None):
    """curl every finger joint (degrees per joint); spread fans them"""
    for k in range(4):
        if spread:
            turn(f'palm{k}{side}', 'Z', (k - 1.5) * spread)
        for n in range(4):
            turn(f'f{k}_{n}{side}', 'X', -amount * (0.7 + 0.15 * n))
    for n in range(3):
        turn(f't_{n}{side}', 'X', -(thumb if thumb is not None else amount) * 0.8)

def toes(side, amount):
    for k in range(4):
        for n in range(3):
            turn(f'toe{k}_{n}{side}', 'X', -amount * (1 if n else -0.6))

def ground():
    """drop the root so the lowest foot rests on the floor"""
    upd()
    z = min(PB['footR'].head.z, PB['footL'].head.z)
    PB['root'].location = Vector((0, 0, 0))
    upd()
    z = min(PB['footR'].head.z, PB['footL'].head.z)
    move = 0.095 - z
    pb = PB['root']
    M = pb.matrix.copy()
    M.translation += Vector((0, 0, move))
    pb.matrix = M
    upd()

def turn_v(name, axis, deg):
    pb = PB[name]
    upd()
    M = pb.matrix.copy()
    R = Matrix.Rotation(math.radians(deg), 4, Vector(axis).normalized())
    pb.matrix = Matrix.Translation(M.translation) @ R @ M.to_3x3().to_4x4()
    upd()

def face(jaw=0.0, scream=0.0, eyes=1.0, skull=0.0, tongue=0.0, flaps=None):
    """jaw: degrees the chin drops. flaps: degrees the two cheek flaps swing
    open (the face tears in three); by default they follow the jaw.
    scream: the ears flatten."""
    if flaps is None:
        flaps = jaw * 0.9
    H = PB['head'].matrix.to_3x3()
    hx, hy, hz = H @ Vector((1, 0, 0)), H @ Vector((0, 1, 0)), H @ Vector((0, 0, 1))
    if jaw:
        turn_v('jaw', hx, jaw)
    if flaps:
        for s, sx in (('R', -1), ('L', 1)):
            # swing out round a hinge under the ear, and peel down
            turn_v('flap' + s, hz.normalized() * 1.0 + hy * 0.15 * sx, -sx * flaps * 1.25)
            turn_v('flap' + s, (hy * -1 * sx), flaps * 0.3)
    if tongue:
        turn('tongue0', 'X', -tongue, local=False)
        turn('tongue1', 'X', -tongue * 1.3, local=False)
    for k in range(3):
        PB[f'eye{k}'].scale = Vector((eyes, eyes, eyes))
    if skull:
        for s, sx in (('R', -1), ('L', 1)):
            pb = PB['skull' + s]
            M = pb.matrix.copy(); M.translation += Vector((sx * skull, 0, 0)); pb.matrix = M
    if scream:
        for s, sx in (('R', -1), ('L', 1)):
            turn('ear' + s, 'Z', -sx * 25 * scream, local=False)
    upd()

def breathe(v):
    kb = cr.data.shape_keys.key_blocks.get('breath')
    if kb:
        kb.value = v

# ---- the pose library -------------------------------------------------------
def pose_bind():
    rest()
    curl('R', 6); curl('L', 6)

def pose_t():
    rest()
    for s, sx in (('R', -1), ('L', 1)):
        aim('upperarm' + s, (sx, 0, 0.03))
        aim('forearm' + s, (sx, 0, 0.0))
        aim('hand' + s, (sx, -0.02, 0))
        curl(s, 3, spread=4)
        aim('thigh' + s, (sx * 0.06, 0, -1))
        aim('shin' + s, (sx * 0.06, 0.02, -1))
    ground()

def pose_A():
    """sheet 4, figure A: wide crouching stance, knees out, arms hanging past
    the knees, head cocked. Directions measured off the sheet (front view)."""
    rest()
    aim('spine', (-0.03, -0.03, 1))
    aim('ribs', (-0.06, -0.05, 1))
    aim('chest', (-0.08, -0.06, 1))
    aim('neck0', (-0.06, -0.25, 1))
    aim('neck1', (-0.05, -0.2, 1))
    aim('head', (-0.2, -0.05, 1))
    aim('upperarmR', (-0.2, -0.1, -0.97))
    aim('forearmR', (-0.58, -0.25, -0.8))
    aim('handR', (-0.23, -0.2, -0.95))
    aim('upperarmL', (0.29, -0.08, -0.95))
    aim('forearmL', (0.16, -0.12, -0.98))
    aim('handL', (-0.05, -0.1, -0.99))
    curl('R', 16, spread=6, thumb=10)
    curl('L', 12, spread=5, thumb=8)
    aim('thighR', (-0.68, -0.3, -0.73))
    aim('shinR', (0.25, 0.1, -0.96))
    aim('footR', (-0.5, -0.86, -0.1))
    aim('thighL', (0.47, -0.2, -0.86))
    aim('shinL', (0.3, 0.05, -0.95))
    aim('footL', (0.55, -0.83, -0.08))
    toes('R', 12); toes('L', 12)
    ground()

def pose_B():
    """sheet 4, figure B (seen from its front-left): folded forward, the back
    arched, the head craned up to stare; its near (left) arm hangs straight,
    the far (right) arm reaches back down between the knees; the near leg
    steps forward bent, the far leg braced back."""
    rest()
    aim('pelvis', (0, -0.45, 1))
    aim('spine', (0, -0.8, 1))
    aim('ribs', (-0.04, -1.1, 1))
    aim('chest', (-0.06, -1.25, 0.85))
    aim('neck0', (-0.05, -1.0, 0.45))
    aim('neck1', (0.0, -0.55, 1))
    aim('head', (0.0, 0.12, 1))
    turn('head', 'Z', 38, local=False)
    turn('head', 'Y', -8, local=False)
    aim('upperarmL', (0.1, -0.2, -0.97))
    aim('forearmL', (0.02, -0.1, -0.99))
    aim('handL', (-0.05, -0.3, -0.95))
    curl('L', 26, spread=6, thumb=16)
    aim('upperarmR', (-0.3, 0.45, -0.84))
    aim('forearmR', (0.2, -0.55, -0.81))
    aim('handR', (0.15, -0.35, -0.92))
    curl('R', 32, spread=9, thumb=22)
    aim('thighL', (0.1, -0.62, -0.78))
    aim('shinL', (0.0, 0.3, -0.95))
    aim('footL', (0.1, -0.99, -0.05))
    aim('thighR', (-0.1, 0.12, -0.99))
    aim('shinR', (-0.03, 0.2, -0.98))
    aim('footR', (-0.25, -0.97, -0.05))
    toes('R', 14); toes('L', 14)
    ground()

def pose_scream(t=1.0):
    """the grin tears open: jaw drops, the stitches snap, eyes bulge"""
    face(jaw=48 * t, scream=t, eyes=1 + 0.25 * t, skull=0.004 * t, tongue=10 * t)

POSES = {'bind': pose_bind, 't': pose_t, 'A': pose_A, 'B': pose_B}

# ---------------------------------------------------------------------------
# Keyframing helpers.
def key_all(frame):
    for pb in PB:
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        pb.keyframe_insert('location', frame=frame)
        pb.keyframe_insert('scale', frame=frame)

def key_pose(fn, frame, *a):
    fn(*a)
    key_all(frame)

def snapshot():
    return {pb.name: (pb.rotation_quaternion.copy(), pb.location.copy(), pb.scale.copy()) for pb in PB}

def apply_snap(s, s2=None, t=0.0):
    for pb in PB:
        q, l, sc_ = s[pb.name]
        if s2:
            q2, l2, sc2 = s2[pb.name]
            q = q.slerp(q2, t)
            l = l.lerp(l2, t)
            sc_ = sc_.lerp(sc2, t)
        pb.rotation_quaternion, pb.location, pb.scale = q, l, sc_
    upd()

def capture(fn, *a):
    fn(*a)
    return snapshot()

def ease(t):
    return t * t * (3 - 2 * t)

# ---------------------------------------------------------------------------
def look(cam, loc, tgt, lens=None, ortho=None):
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if ortho:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = ortho
    else:
        cam.data.type = 'PERSP'
        cam.data.lens = lens or 50

def still(cam, name, res=(1080, 1350)):
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 50 if TEST else 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('still', name, flush=True)

def head_pt(v=(0, 0, 0)):
    """a head-local point in world space under the current pose"""
    upd()
    pb = PB['head']
    rest_head = rig.data.bones['head'].matrix_local
    return pb.matrix @ rest_head.inverted() @ (Vector((0, -0.035, 2.53)) + Vector(v) * 1.18)

def jobs_sheets(cam):
    # Side by side with the sheets: the same pose, the same view.
    pose_A()
    look(cam, (0, -9, 1.36), (0, 0, 1.36), ortho=2.86)
    still(cam, 'sheetA_front', (760, 1240))
    pose_B()
    a = math.radians(62)
    look(cam, (math.sin(a) * 8 - 0.14, -math.cos(a) * 8 - 0.42, 1.2), (-0.14, -0.42, 1.2), ortho=2.85)
    still(cam, 'sheetB_34', (560, 1240))

def jobs_stills(cam):
    jobs_sheets(cam)
    pose_t()
    look(cam, (0, -9, 1.35), (0, 0, 1.35), ortho=3.2)
    still(cam, 'tpose_front', (1350, 1080))
    look(cam, (-9, 0, 1.35), (0, 0, 1.35), ortho=3.2)
    still(cam, 'tpose_side', (1080, 1350))
    # Extreme close-ups.
    pose_bind()
    h = head_pt()
    shots = [('face_front', (0, -0.62, 0.0), (0, 0, -0.03), 60), ('face_34', (-0.45, -0.45, 0.04), (0, 0, -0.03), 60),
             ('face_low', (0.2, -0.45, -0.22), (0, 0, -0.03), 50), ('eyes_macro', (-0.08, -0.25, 0.04), (-0.04, -0.1, 0.02), 70),
             ('teeth_macro', (0.05, -0.27, -0.06), (0, -0.1, -0.08), 70), ('ear_macro', (-0.4, -0.2, -0.02), (-0.13, 0, -0.06), 60),
             ('skull_seam', (0.12, -0.3, 0.32), (0, -0.05, 0.1), 60), ('profile', (-0.7, 0.0, 0.0), (0, 0, -0.04), 60)]
    for name, off, tg, lens in shots:
        look(cam, h + Vector(off), h + Vector(tg), lens)
        still(cam, name)
    pose_scream(1.0)
    h = head_pt()
    look(cam, h + Vector((-0.2, -0.55, 0.02)), h + Vector((0, 0, -0.05)), 55)
    still(cam, 'tear_face')
    look(cam, h + Vector((-0.28, -0.25, -0.05)), h + Vector((-0.06, -0.08, -0.08)), 60)
    still(cam, 'tear_macro')
    pose_bind()
    hand = PB['handR'].head
    look(cam, hand + Vector((-0.45, -0.55, 0.05)), hand + Vector((0, -0.04, -0.17)), 55)
    still(cam, 'hand')
    look(cam, Vector((0, 0, 1.85)) + Vector((-0.5, -1.0, 0.1)), Vector((0, 0, 1.85)), 45)
    still(cam, 'ribs')
    look(cam, Vector((-0.17, -0.1, 0.06)) + Vector((-0.4, -0.55, 0.3)), Vector((-0.17, -0.1, 0.06)), 55)
    still(cam, 'foot')
    look(cam, Vector((0, 0, 1.38)) + Vector((-4.0, -5.0, 0.4)), Vector((0, 0, 1.38)), 35)
    still(cam, 'full_34')

# ---------------------------------------------------------------------------
# Videos. 24 fps; each returns the number of frames after keying everything.
FPS = 24

def v_turntable(cam, pose='bind'):
    n = 240
    capture(POSES[pose]) if pose != 'bind' else pose_bind()
    key_all(1)
    rig.rotation_mode = 'XYZ'
    rig.rotation_euler = (0, 0, 0); rig.keyframe_insert('rotation_euler', frame=1)
    rig.rotation_euler = (0, 0, math.radians(360)); rig.keyframe_insert('rotation_euler', frame=n + 1)
    for fc in rig.animation_data.action.fcurves if hasattr(rig.animation_data.action, 'fcurves') else []:
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'
    set_linear(rig)
    breath_cycle(1, n)
    if pose == 't':
        look(cam, (0, -7.5, 1.45), (0, 0, 1.4), 32)
        sc.render.resolution_x, sc.render.resolution_y = 1350, 1080
    else:
        look(cam, (0, -6.6, 1.3), (0, 0, 1.38), 35)
    return n

def set_linear(o):
    ad = o.animation_data
    if not ad or not ad.action:
        return
    act = ad.action
    curves = []
    if hasattr(act, 'fcurves'):
        curves = act.fcurves
    else:
        for layer in act.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    curves += list(cb.fcurves)
    for fc in curves:
        if fc.data_path == 'rotation_euler':
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'

def breath_cycle(f0, f1, period=72):
    kb = cr.data.shape_keys.key_blocks['breath']
    f = f0
    while f <= f1:
        kb.value = 0.0; kb.keyframe_insert('value', frame=f)
        kb.value = 1.0; kb.keyframe_insert('value', frame=f + period * 0.45)
        f += period
    kb.value = 0.0; kb.keyframe_insert('value', frame=f)

def v_face(cam):
    """close orbit round the face; the eyes flick between the lenses"""
    n = 264
    pose_bind()
    base = snapshot()
    for f in range(1, n + 2, 3):
        apply_snap(base)
        t = (f - 1) / n
        turn('head', 'Z', 14 * math.sin(t * math.pi * 2), local=False)
        turn('head', 'X', 5 * math.sin(t * math.pi * 3 + 1), local=False)
        if 0.55 < t < 0.62:
            face(jaw=6 * math.sin((t - 0.55) / 0.07 * math.pi))
        key_all(f)
    breath_cycle(1, n, 80)
    apply_snap(base)
    h = head_pt()
    cam_path(cam, n, lambda t: h + Vector((0.62 * math.sin(math.radians(-110 + 220 * ease(t))), -0.62 * math.cos(math.radians(-110 + 220 * ease(t))), 0.05 - 0.08 * math.sin(t * math.pi))),
             lambda t: h + Vector((0, 0, -0.035)), 50)
    return n

def cam_path(cam, n, pos, tgt, lens):
    cam.data.type = 'PERSP'
    cam.data.lens = lens
    for f in range(1, n + 2, 2):
        t = (f - 1) / n
        p, g = pos(t), tgt(t)
        cam.location = p
        cam.rotation_euler = (g - p).to_track_quat('-Z', 'Y').to_euler()
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_euler', frame=f)

def v_pose(cam, which):
    """from the bind pose into a sheet pose, holding, the camera drifting"""
    n = 216
    A = capture(pose_bind)
    Bp = capture(POSES[which])
    for f in range(1, n + 2, 2):
        t = (f - 1) / n
        k = ease(min(1, max(0, (t - 0.08) / 0.45)))
        apply_snap(A, Bp, k)
        key_all(f)
    breath_cycle(1, n)
    if which == 'A':
        cam_path(cam, n, lambda t: Vector((1.2 * math.sin(t * 2), -6.0 + 1.2 * t, 1.25)), lambda t: Vector((0, 0, 1.25 - 0.05 * t)), 35)
    else:
        a0 = math.radians(62)
        cam_path(cam, n, lambda t: Vector((math.sin(a0 - 0.5 + 0.5 * t) * (5.6 - t), -math.cos(a0 - 0.5 + 0.5 * t) * (5.6 - t), 1.1)),
                 lambda t: Vector((0, -0.25, 1.05)), 35)
    return n

def v_tear(cam):
    """the grin tears: a twitch, the stitches strain, then it rips wide and screams"""
    n = 192
    base = capture(pose_bind)
    for f in range(1, n + 2):
        apply_snap(base)
        t = (f - 1) / n
        j = 0.0
        if t < 0.25:
            j = 3 * math.sin(t * 60) * t
        elif t < 0.4:
            j = 4 + 6 * (t - 0.25) / 0.15 + 1.5 * math.sin(t * 90)
        elif t < 0.48:
            j = 10 + 40 * ease((t - 0.4) / 0.08)
        else:
            j = 50 + 3 * math.sin(t * 70)
        sc_ = min(1, max(0, (t - 0.4) / 0.1))
        turn('head', 'X', -16 * sc_ + 2 * math.sin(t * 40) * sc_, local=False)
        turn('neck1', 'X', -6 * sc_, local=False)
        face(jaw=j, scream=sc_, eyes=1 + 0.3 * sc_, skull=0.005 * sc_, tongue=12 * sc_)
        if t > 0.4:
            for s in 'RL':
                curl(s, 10 * sc_, spread=12 * sc_)
        key_all(f)
    apply_snap(base)
    h = head_pt()
    cam_path(cam, n, lambda t: h + Vector((-0.25 + 0.15 * t, -0.7 + 0.25 * ease(t), -0.02 - 0.05 * t)), lambda t: h + Vector((0, 0, -0.06)), 50)
    return n

def v_dance(cam):
    """a goofy dance: knees knocking, hips bouncing, arms flailing, head bobbing"""
    n = 288
    base = capture(pose_bind)
    beat = FPS * 60 / 118                                    # frames per beat
    for f in range(1, n + 2, 2):
        apply_snap(base)
        t = (f - 1) / beat                                     # in beats
        s = math.sin(t * math.pi)                              # one swing per beat
        c = math.cos(t * math.pi)
        bounce = abs(math.sin(t * math.pi))
        # legs: knock-kneed bounce, alternating heel kicks
        aim('thighR', (-0.25 + 0.15 * s, -0.25 - 0.2 * max(0, s), -0.93))
        aim('shinR', (0.25 - 0.2 * s, 0.25 + 0.4 * max(0, s), -0.9))
        aim('thighL', (0.25 + 0.15 * s, -0.25 - 0.2 * max(0, -s), -0.93))
        aim('shinL', (-0.25 - 0.2 * s, 0.25 + 0.4 * max(0, -s), -0.9))
        aim('footR', (-0.2, -1, -0.1)); aim('footL', (0.2, -1, -0.1))
        # torso: hip sway and a shimmy
        turn('pelvis', 'Y', 10 * s, local=False)
        turn('spine', 'Y', -8 * s, local=False)
        turn('chest', 'Z', 14 * math.sin(t * math.pi * 2), local=False)
        # arms: windmill and wave, the long fingers wiggling
        phase = (t / 4) % 2
        if phase < 1:
            aim('upperarmR', (-0.8, -0.3 * c, 0.5 + 0.4 * s)); aim('forearmR', (-0.3, -0.2, 1))
            aim('upperarmL', (0.8, 0.3 * c, 0.5 - 0.4 * s)); aim('forearmL', (0.3, -0.2, 1))
            aim('handR', (-0.6 * s, -0.3, 1)); aim('handL', (0.6 * s, -0.3, 1))
        else:
            aim('upperarmR', (-0.9, -0.4, -0.2 + 0.5 * s)); aim('forearmR', (-0.4 + 0.6 * c, -0.6, 0.6 * s))
            aim('upperarmL', (0.9, -0.4, -0.2 - 0.5 * s)); aim('forearmL', (0.4 + 0.6 * c, -0.6, -0.6 * s))
        for sd in 'RL':
            for k in range(4):
                turn(f'f{k}_0{sd}', 'X', -25 * math.sin(t * math.pi * 2 + k))
        aim('head', (0.35 * math.sin(t * math.pi * 2), -0.1, 1))
        turn('head', 'Y', 15 * s, local=False)
        face(jaw=8 + 8 * bounce, eyes=1 + 0.08 * bounce)
        ground()
        pb = PB['root']
        M = pb.matrix.copy(); M.translation += Vector((0.06 * s, 0, 0.05 * bounce)); pb.matrix = M
        key_all(f)
    look(cam, (0, -6.8, 1.3), (0, 0, 1.3), 35)
    cam_path(cam, n, lambda t: Vector((2.2 * math.sin(t * 1.6 - 0.8), -6.4 * math.cos(t * 1.6 - 0.8) + 0.4, 1.3)), lambda t: Vector((0, 0, 1.3)), 35)
    return n

def v_hands(cam):
    n = 168
    base = capture(pose_bind)
    for f in range(1, n + 2, 2):
        apply_snap(base)
        t = (f - 1) / n
        aim('forearmR', (-0.3, -0.85, 0.42))
        aim('handR', (-0.2, -0.6, 0.78))
        for k in range(4):
            a = 45 * max(0, math.sin(t * math.pi * 3 - k * 0.5)) ** 0.7
            turn(f'palm{k}R', 'Z', (k - 1.5) * 6 * (1 - a / 45))
            for jn in range(4):
                turn(f'f{k}_{jn}R', 'X', -a * (0.6 + 0.2 * jn))
        for jn in range(3):
            turn(f't_{jn}R', 'X', -20 * max(0, math.sin(t * math.pi * 3)))
        key_all(f)
    apply_snap(base)
    aim('forearmR', (-0.3, -0.85, 0.42)); aim('handR', (-0.2, -0.6, 0.78))
    hp = PB['handR'].head.copy()
    cam_path(cam, n, lambda t: hp + Vector((-0.1 + 0.3 * t, -0.75, 0.1 + 0.1 * t)), lambda t: hp + Vector((0, -0.08, 0.12)), 45)
    return n

VIDEOS = {
    '01_turntable': lambda cam: v_turntable(cam),
    '02_face_orbit': v_face,
    '03_tpose': lambda cam: v_turntable(cam, 't'),
    '04_sheetA': lambda cam: v_pose(cam, 'A'),
    '05_sheetB': lambda cam: v_pose(cam, 'B'),
    '06_tear': v_tear,
    '07_dance': v_dance,
    '08_hands': v_hands,
    '09_world': lambda cam: v_world(cam),
}

# ---------------------------------------------------------------------------
# In the world: the edge of the woods at night, fog in the trees, a
# flashlight finds it folded over at the tree line, staring back.
def pose_lurk(breath=0.0, tilt=0.0):
    rest()
    aim('pelvis', (0, -0.25, 1))
    aim('spine', (0, -0.95, 0.75))
    aim('ribs', (0.02, -1.25, 0.45))
    aim('chest', (0.03, -1.2, 0.12 + 0.03 * breath))
    aim('neck0', (0, -1.0, 0.05))
    aim('neck1', (0, -0.75, 0.55))
    aim('head', (0.0, 0.35, 1))
    turn('head', 'Y', -14 + tilt, local=False)
    for s, sx in (('R', -1), ('L', 1)):
        aim('clav' + s, (sx, -0.35, -0.05))
        aim('upperarm' + s, (sx * 0.22, -0.55, -0.8))
        aim('forearm' + s, (sx * 0.05, -0.05, -1.0))
        aim('hand' + s, (sx * 0.05, -0.55, -0.83))
        curl(s, 22 + 4 * (s == 'R'), spread=7, thumb=14)
        aim('thigh' + s, (sx * 0.25, -0.85, -0.5))
        aim('shin' + s, (sx * 0.03, 0.55, -0.83))
        aim('foot' + s, (sx * 0.12, -0.99, -0.02))
        toes(s, 18)
    face(jaw=2.0)
    ground()

def world():
    import random
    rnd = random.Random(7)
    for o in list(bpy.data.objects):
        if o.type == 'LIGHT' or o.name == 'cyc':
            bpy.data.objects.remove(o)
    w = sc.world
    nt = w.node_tree
    nt.nodes['Background'].inputs['Color'].default_value = (0.006, 0.008, 0.013, 1)
    nt.nodes['Background'].inputs['Strength'].default_value = 1.0
    vol = nt.nodes.new('ShaderNodeVolumePrincipled')
    vol.inputs['Density'].default_value = 0.026
    global FOG
    FOG = vol
    vol.inputs['Color'].default_value = (0.6, 0.65, 0.75, 1)
    vol.inputs['Anisotropy'].default_value = 0.55
    nt.links.new(vol.outputs['Volume'], nt.nodes['World Output'].inputs['Volume'])
    ee = sc.eevee
    for k, v in (('volumetric_end', 45.0), ('volumetric_tile_size', '4'), ('volumetric_samples', 96), ('use_volumetric_shadows', True)):
        if hasattr(ee, k):
            try:
                setattr(ee, k, v)
            except Exception as e:
                print('vol', k, e)
    def mat(name, base, rough, bump=0.0, scale=8.0, base2=None):
        m = bpy.data.materials.new(name)
        t = m.node_tree
        b = t.nodes['Principled BSDF']
        b.inputs['Roughness'].default_value = rough
        nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale; nz.inputs['Detail'].default_value = 12
        mix = t.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        mix.inputs[6].default_value = (*base, 1); mix.inputs[7].default_value = (*(base2 or base), 1)
        t.links.new(nz.outputs['Fac'], mix.inputs[0])
        t.links.new(mix.outputs[2], b.inputs['Base Color'])
        if bump:
            bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump
            t.links.new(nz.outputs['Fac'], bp.inputs['Height'])
            t.links.new(bp.outputs['Normal'], b.inputs['Normal'])
        return m
    # ground: wet leaf litter and dirt
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, 0))
    g = bpy.context.active_object
    g.data.materials.append(mat('litter', (0.018, 0.015, 0.011), 0.75, 0.25, 1.6, (0.05, 0.038, 0.024)))
    # trees: dark trunks, a wall of them behind it, thinning toward the light
    bark = mat('bark', (0.02, 0.018, 0.016), 0.85, 0.9, 3.0, (0.045, 0.04, 0.035))
    placed = []
    for x, y, r in ((-1.7, 1.6, 0.24), (2.2, 2.4, 0.3), (-3.1, 4.2, 0.2), (2.9, 6.5, 0.34), (3.6, 0.2, 0.18), (-4.2, -0.4, 0.28)):
        placed.append((x, y, r))
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=r * 1.25, radius2=r * 0.55, depth=18, location=(x, y, 9))
        bpy.context.active_object.data.materials.append(bark)
        bpy.ops.object.shade_smooth()
    for i in range(140):
        for _ in range(30):
            x, y = rnd.uniform(-22, 22), rnd.uniform(-2, 30)
            if y < 1.2 and abs(x) < 3.5:
                continue
            if y < -0.5 and abs(x) < 6:
                continue
            r = rnd.uniform(0.1, 0.32)
            if all((x - px) ** 2 + (y - py) ** 2 > (r + pr + 0.6) ** 2 for px, py, pr in placed):
                break
        placed.append((x, y, r))
        bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=r * 1.25, radius2=r * 0.55, depth=18, location=(x, y, 9))
        t = bpy.context.active_object
        t.rotation_euler = (rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), rnd.uniform(0, 6.3))
        t.data.materials.append(bark)
        bpy.ops.object.shade_smooth()
    # light: the flashlight from the camera, cool moonlight from behind, a far porch bulb
    def L(kind, name, loc, energy, color, tgt=None, **kw):
        ld = bpy.data.lights.new(name, kind)
        ld.energy, ld.color = energy, color
        for k, v in kw.items():
            setattr(ld, k, v)
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        if tgt is not None:
            lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        return lo
    torch = L('SPOT', 'flashlight', (0.35, -4.6, 1.5), 900, (1.0, 0.93, 0.8), (0, 0, 0.9),
              spot_size=math.radians(34), spot_blend=0.65, shadow_soft_size=0.03)
    L('SUN', 'moon', (2, 10, 9), 0.22, (0.55, 0.65, 1.0), (0, 0, 0), angle=math.radians(3))
    L('POINT', 'porch', (-9, 24, 2.6), 120, (1.0, 0.62, 0.3), shadow_soft_size=0.05)
    return torch

def jobs_world(cam):
    torch = world()
    pose_lurk()
    h = head_pt()
    look(cam, Vector((0.3, -6.0, 1.25)), h + Vector((0, 0, -0.35)), 42)
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    still(cam, 'world_stare', (1920, 1080))
    FOG.inputs['Density'].default_value = 0.006
    look(cam, h + Vector((0.15, -1.25, -0.12)), h + Vector((0, 0, -0.06)), 50)
    still(cam, 'world_close', (1920, 1080))

def v_world(cam):
    """the flashlight finds it at the tree line: it breathes, its head tilts,
    the camera eases in"""
    torch = world()
    n = 288
    for f in range(1, n + 1, 6):
        t = (f - 1) / (n - 1)
        b = math.sin(t * math.pi * 5)
        tilt = 10 * ease(min(1, max(0, (t - 0.35) / 0.3))) - 6 * ease(min(1, max(0, (t - 0.8) / 0.2)))
        pose_lurk(breath=b, tilt=tilt)
        breathe(0.5 + 0.5 * b)
        cr.data.shape_keys.key_blocks['breath'].keyframe_insert('value', frame=f) if cr.data.shape_keys else None
        key_all(f)
    pose_lurk()
    h = head_pt()
    for f, d, lens in ((1, 7.0, 40), (n, 4.0, 52)):
        cam.location = Vector((0.3, -d, 1.25))
        cam.rotation_euler = (h + Vector((0, 0, -0.3)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = lens
        cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
        cam.data.keyframe_insert('lens', frame=f)
    sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
    return n

def jobs_tear(cam):
    """quick look at the face torn open, from four sides"""
    pose_bind()
    face(jaw=float(ARGS[1]) if len(ARGS) > 1 and ARGS[1][0].isdigit() else 50, scream=1, eyes=1.2)
    h = head_pt()
    for name, off, tg in (('t_front', (0, -0.6, 0.0), (0, 0, -0.1)), ('t_34', (-0.4, -0.42, 0.06), (0, 0, -0.1)),
                          ('t_low', (0.1, -0.4, -0.3), (0, -0.05, -0.12)), ('t_in', (0.0, -0.35, 0.05), (0, 0.0, -0.13))):
        look(cam, h + Vector(off), h + Vector(tg), 50)
        still(cam, name)

cam = studio()
if JOB == 'stills':
    jobs_stills(cam)
elif JOB == 'tear':
    jobs_tear(cam)
elif JOB == 'sheets':
    OUT = os.path.join(HERE, 'out', 'stills')
    jobs_sheets(cam)
elif JOB == 'world':
    jobs_world(cam)
else:
    n = VIDEOS[JOB](cam)
    # authored at 24 fps; rendered at 60 (time remapped: smooth, same speed)
    sc.render.frame_map_old, sc.render.frame_map_new = 24, 60
    n60 = int(n * 60 / 24)
    sc.frame_start, sc.frame_end = 1, (min(n60, 48) if TEST else n60)
    sc.render.fps = 60
    sc.eevee.taa_render_samples = 24 if TEST else 40
    # 1080p: landscape for the T-pose and the world, phone-portrait for the rest
    sc.render.resolution_x, sc.render.resolution_y = (1920, 1080) if JOB in ('03_tpose', '09_world') else (1080, 1920)
    sc.render.resolution_percentage = 50 if TEST else 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = os.path.join(OUT, 'f_')
    bpy.ops.render.render(animation=True)
    print('video frames done', JOB, flush=True)
