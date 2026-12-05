# Clip checker (after clips.py): plays every frame of every clip and reports
#   ground  - any body part below the floor (the clips are authored on z = 0)
#   clip    - limbs passing through each other or into the body
# Each bone is a capsule of its flesh thickness (roughly; the torso is slim).
#
#   blender -b tools/creature/out/creature_anim.blend --python tools/creature/check_clips.py [-- --only walk,crawl]
# Exit code 1 if anything is over tolerance; prints the worst frame per clip.
import bpy, sys, json, os
import numpy as np
from mathutils import Vector
from mathutils.geometry import intersect_line_line

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ONLY = set(ARGS[ARGS.index('--only') + 1].split(',')) if '--only' in ARGS else None
HERE = os.path.dirname(os.path.abspath(__file__))
rig = bpy.data.objects['rig']
for o in bpy.data.objects:
    for m in getattr(o, 'modifiers', []):
        m.show_viewport = False                   # bones only: fast
for tr in rig.animation_data.nla_tracks:
    tr.mute = True

RAD = {'upperarm': 0.045, 'forearm': 0.036, 'hand': 0.026, 'thigh': 0.075, 'shin': 0.045, 'foot': 0.03,
       'spine': 0.1, 'ribs': 0.11, 'chest': 0.11, 'pelvis': 0.1, 'neck0': 0.06, 'neck1': 0.06, 'head': 0.11}
TIPS = [f'f{k}_3{s}' for k in range(4) for s in 'RL'] + [f't_2{s}' for s in 'RL']
PAIRS = []
for a in 'RL':
    o = 'L' if a == 'R' else 'R'
    for limb in ('forearm', 'hand'):
        PAIRS += [(limb + a, 'thigh' + a), (limb + a, 'shin' + a), (limb + a, 'thigh' + o), (limb + a, 'shin' + o),
                  (limb + a, 'spine'), (limb + a, 'pelvis')]
    PAIRS += [('head', 'thigh' + a), ('head', 'shin' + a), ('head', 'forearm' + a), ('head', 'hand' + a)]
PAIRS += [('thighR', 'thighL'), ('shinR', 'shinL'), ('footR', 'footL'), ('forearmR', 'forearmL'), ('handR', 'handL'),
          ('shinR', 'thighL'), ('shinL', 'thighR')]
GROUND_TOL, CLIP_TOL = 0.012, 0.015

def seg(name):
    pb = rig.pose.bones[name]
    M = rig.matrix_world
    return M @ pb.head, M @ pb.tail

def seg_dist(a0, a1, b0, b1):
    # closest distance between two segments (sampled; robust and plenty here)
    ts = np.linspace(0, 1, 9)
    A = np.array([a0.lerp(a1, t) for t in ts]); Bv = np.array([b0.lerp(b1, t) for t in ts])
    return float(np.min(np.linalg.norm(A[:, None] - Bv[None], axis=2)))

meta = json.load(open(os.path.join(HERE, 'out', 'clips.json')))
bad_any = False
for name, m in meta.items():
    if name.startswith('_') or (ONLY and name not in ONLY) or name not in bpy.data.actions:
        continue
    rig.animation_data.action = bpy.data.actions[name]
    worst_g, worst_c = (0, None, None), (0, None, None)
    for f in range(1, m['frames'] + 2):
        bpy.context.scene.frame_set(f)
        bpy.context.view_layer.update()
        for b, r in RAD.items():
            for s in ('', 'R', 'L'):
                n = b + s
                if n not in rig.pose.bones or (s == '' and b in ('upperarm', 'forearm', 'hand', 'thigh', 'shin', 'foot')):
                    continue
                h, t = seg(n)
                pen = r - min(h.z, t.z)
                if b == 'foot':
                    pen = 0.02 - min(h.z, t.z)      # ankle to ball: the sole is below the bone
                if pen > worst_g[0]:
                    worst_g = (pen, f, n)
        for n in TIPS:
            if n in rig.pose.bones:
                pen = 0.004 - seg(n)[1].z
                if pen > worst_g[0]:
                    worst_g = (pen, f, n + ' tip')
        for a, b in PAIRS:
            if a not in rig.pose.bones or b not in rig.pose.bones:
                continue
            d = seg_dist(*seg(a), *seg(b))
            pen = RAD[a.rstrip('RL')] + RAD[b.rstrip('RL')] - d
            if pen > worst_c[0]:
                worst_c = (pen, f, f'{a}/{b}')
    flag = ('GROUND ' if worst_g[0] > GROUND_TOL else '') + ('CLIP' if worst_c[0] > CLIP_TOL else '')
    bad_any |= bool(flag)
    print(f'{name:16s} ground {worst_g[0] * 100:5.1f} cm f{worst_g[1]} {worst_g[2]}   '
          f'clip {worst_c[0] * 100:5.1f} cm f{worst_c[1]} {worst_c[2]}   {flag}', flush=True)
print('CHECK', 'FAIL' if bad_any else 'OK', flush=True)
sys.exit(1 if bad_any else 0)
