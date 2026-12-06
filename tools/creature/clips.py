# The creature's game animation clips (after build.py).
#
#   blender -b tools/creature/out/creature.blend --python tools/creature/clips.py -- clips [--only walk,run]
#
# Every clip is authored on flat ground (ankles at their rest height) with
# real two-bone IK, so planted feet and hands never slide; the game then fits
# feet and hands to whatever ground it is on (CreatureAnimator.js).
# Loops are seamless: every motion in a loop is periodic over the cycle.
# Writes out/creature_anim.blend (all clips as actions) and out/clips.json
# (speeds, loop flags, durations) for the exporter and the game.
import bpy, math, os, sys, json, random
HERE = os.path.dirname(os.path.abspath(__file__))
if '--' not in sys.argv:
    sys.argv += ['--', 'clips']
# Reuse anim.py's posing library (everything above its studio setup).
_src = open(os.path.join(HERE, 'anim.py'), encoding='utf8').read()
exec(compile(_src[:_src.index('\ncam = studio()')], os.path.join(HERE, 'anim.py'), 'exec'), globals())
from mathutils import Vector, Matrix

FPS_A = 24
TAU = 2 * math.pi
FWD = Vector((0, -1, 0))            # it faces -Y
ANKLE_Z = 0.095                      # ankle height with the foot flat
ONLY = None
if '--only' in ARGS:
    ONLY = set(ARGS[ARGS.index('--only') + 1].split(','))

def blen(n):
    return rig.data.bones[n].length

def hd(n):
    upd()
    return PB[n].head.copy()

def wrap01(x):
    return x - math.floor(x)

def pn(t, seed, n=3, amp=1.0):
    """periodic smooth noise over one cycle (t in 0..1)"""
    r = random.Random(seed)
    s = 0.0
    for k in range(1, n + 1):
        s += r.uniform(-1, 1) / k * math.sin(TAU * k * t + r.uniform(0, TAU))
    return s * amp

def pulse(t, at, w):
    """a periodic twitch centred on `at` (t in 0..1)"""
    d = wrap01(t - at + 0.5) - 0.5
    return math.exp(-(d / w) ** 2)

def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)

def lerp(a, b, t):
    return a + (b - a) * t

# ---- placement and IK ----------------------------------------------------------
def place_pelvis(p):
    """move the whole rig so the pelvis sits at p"""
    d = Vector(p) - hd('pelvis')
    pb = PB['root']
    M = pb.matrix.copy()
    M.translation += d
    pb.matrix = M
    upd()

def two_bone(b1, b2, target, pole):
    """aim b1/b2 so b2's tail reaches target, the joint bending toward pole"""
    H = hd(b1)
    a, b = blen(b1), blen(b2)
    D = Vector(target) - H
    d = max(0.05, min(D.length, a + b - 1e-3))
    u = D.normalized()
    ca = (a * a + d * d - b * b) / (2 * a * d)
    sa = math.sqrt(max(0.0, 1 - ca * ca))
    v = Vector(pole) - u * Vector(pole).dot(u)
    if v.length < 1e-6:
        v = Vector((0, -1, 0)) - u * (-u.y)
    v.normalize()
    K = H + u * (a * ca) + v * (a * sa)
    aim(b1, K - H)
    aim(b2, (H + u * d) - K)
    return K

def _lift_limb(b1, b2, end, chain, floor_tail, floor_end):
    """If any bone of the hand/foot chain is under the floor, lift the limb's
    end by exactly that much (same bend, same hand/foot angle)."""
    upd()
    low = min(PB[n].tail.z - floor_tail for n in chain if n in PB)
    low = min(low, PB[end].tail.z - floor_end, PB[end].head.z - floor_end)
    if low >= 0:
        return 0.0
    rot = PB[end].matrix.to_3x3().copy()
    H, K, W = hd(b1), PB[b2].head.copy(), PB[b2].tail.copy()
    pole = K - (H + W) / 2
    two_bone(b1, b2, W + Vector((0, 0, -low)), pole if pole.length > 1e-4 else Vector((0, -1, 0)))
    upd()
    pb = PB[end]
    pb.matrix = Matrix.Translation(pb.matrix.translation) @ rot.to_4x4()
    upd()
    return -low

def hand_chain(s):
    return [f'f{k}_{n}{s}' for k in range(4) for n in range(4)] + [f't_{n}{s}' for n in range(3)]

def ground_guard():
    """Nothing goes through the floor: run after every posed frame."""
    for s in 'RL':
        _lift_limb('upperarm' + s, 'forearm' + s, 'hand' + s, hand_chain(s), 0.006, 0.03)
        foot = [f'toe{k}_{n}{s}' for k in range(4) for n in range(3)]
        _lift_limb('thigh' + s, 'shin' + s, 'foot' + s, foot, 0.004, 0.02)

# capsule radii (same as check_clips.py) for the limb guard
_RAD = {'upperarm': 0.045, 'forearm': 0.036, 'hand': 0.026, 'thigh': 0.075, 'shin': 0.045, 'head': 0.11}

def _seg_dist(a0, a1, b0, b1):
    best = 1e9
    for i in range(9):
        p = a0.lerp(a1, i / 8)
        for j in range(9):
            best = min(best, (p - b0.lerp(b1, j / 8)).length)
    return best

def _arm_pen(s):
    pen = 0.0
    for limb in ('forearm' + s, 'hand' + s):
        a0, a1 = PB[limb].head, PB[limb].tail
        for o in ('thighR', 'shinR', 'thighL', 'shinL', 'head'):
            r = _RAD[limb.rstrip('RL')] + _RAD[o.rstrip('RL')] + 0.004
            pen = max(pen, r - _seg_dist(a0, a1, PB[o].head, PB[o].tail))
    return pen

def limb_guard():
    """Arms never pass through the legs or the head: swing the elbow round the
    shoulder-wrist line (the hand stays put, same angle) until it's clear."""
    for s in 'RL':
        upd()
        if _arm_pen(s) <= 0:
            continue
        H, W = hd('upperarm' + s), PB['forearm' + s].tail.copy()
        K0 = PB['forearm' + s].head.copy()
        ax = (W - H).normalized()
        rot = PB['hand' + s].matrix.to_3x3().copy()
        best = (_arm_pen(s), 0)
        for deg in (12, -12, 25, -25, 40, -40, 60, -60, 80, -80):
            K = H + Matrix.Rotation(math.radians(deg), 3, ax) @ (K0 - H)
            two_bone('upperarm' + s, 'forearm' + s, W, K - (H + W) / 2)
            upd()
            pb = PB['hand' + s]; pb.matrix = Matrix.Translation(pb.matrix.translation) @ rot.to_4x4(); upd()
            p = _arm_pen(s)
            if p < best[0] - 1e-4:
                best = (p, deg)
            if p <= 0:
                break
        if best[1] != deg or best[0] > 0:
            K = H + Matrix.Rotation(math.radians(best[1]), 3, ax) @ (K0 - H)
            two_bone('upperarm' + s, 'forearm' + s, W, K - (H + W) / 2)
            upd()
            pb = PB['hand' + s]; pb.matrix = Matrix.Translation(pb.matrix.translation) @ rot.to_4x4(); upd()

def leg(s, ankle, pole=None, foot_dir=(0, -1, -0.04), toe_curl=0.0):
    sx = -1 if s == 'R' else 1
    two_bone('thigh' + s, 'shin' + s, ankle, pole or (sx * 0.25, -1, 0.15))
    aim('foot' + s, foot_dir)
    if toe_curl:
        toes(s, toe_curl)

def arm(s, wrist, pole=None, hand_dir=None):
    sx = -1 if s == 'R' else 1
    two_bone('upperarm' + s, 'forearm' + s, wrist, pole or (sx * 0.6, 0.8, -0.1))
    if hand_dir is not None:
        aim('hand' + s, hand_dir)

def spine_pose(pitch, curl=0.0, yaw=0.0, roll=0.0, side=0.0):
    """pitch: degrees the trunk folds forward; curl: extra rounding of the
    upper back; yaw/roll in degrees; side: side bend (degrees, + = its left)"""
    def d(deg, sb=0.0):
        r = math.radians(deg)
        return Vector((math.sin(math.radians(sb)), -math.sin(r), math.cos(r)))
    aim('pelvis', d(pitch * 0.35, side * 0.2))
    aim('spine', d(pitch * 0.75, side * 0.5))
    aim('ribs', d(pitch * 1.0 + curl * 0.5, side * 0.8))
    aim('chest', d(pitch * 1.08 + curl, side))
    if yaw:
        turn('spine', 'Z', yaw * 0.3, local=False)
        turn('chest', 'Z', yaw * 0.7, local=False)
    if roll:
        turn('ribs', 'Y', roll * 0.5, local=False)
        turn('chest', 'Y', roll * 0.5, local=False)

def neck_head(gaze_pitch=0.0, yaw=0.0, tilt=0.0, neck_fwd=0.6, turn_head=0.0):
    """keep the face toward its front: gaze_pitch (deg, + = up), yaw (deg),
    tilt (deg roll of the head); neck_fwd: how far the neck juts forward"""
    upd()
    chest_up = (PB['chest'].tail - PB['chest'].head).normalized()
    up = Vector((0, 0, 1))
    n0 = chest_up.lerp(Vector((0, -1, 0.2)).normalized(), neck_fwd).normalized()
    aim('neck0', n0)
    aim('neck1', n0.lerp(up, 0.55).normalized())
    g = math.radians(gaze_pitch)
    aim('head', Vector((0, math.sin(g), math.cos(g))))
    if yaw:
        turn('neck1', 'Z', yaw * 0.35, local=False)
        turn('head', 'Z', yaw * 0.65, local=False)
    if tilt:
        upd()
        fwd = PB['head'].matrix.to_3x3() @ Vector((0, 0, 1))
        turn_v('head', Vector((0, -1, 0)), tilt)
    if turn_head:
        turn('head', 'Z', turn_head, local=False)

def fingers(s, base, t, seed, twitch=1.0, spread=6.0, thumb=None):
    for k in range(4):
        turn(f'palm{k}{s}', 'Z', (k - 1.5) * spread)
        for n in range(4):
            c = base + twitch * (6 * pn(t, seed + 13 * k + n, 4) + 14 * pulse(t, (0.17 * k + 0.31 * (s == 'L')) % 1, 0.02))
            turn(f'f{k}_{n}{s}', 'X', -c * (0.7 + 0.15 * n))
    for n in range(3):
        turn(f't_{n}{s}', 'X', -(thumb if thumb is not None else base) * 0.8)

def gait_foot(p, duty, stride, lift, width, sx, fwd_bias=0.0):
    """one foot over its cycle p: planted and sliding back (at body speed)
    through stance, then swung forward. -> (ankle position, foot dir, toe curl)"""
    if p < duty:
        u = p / duty
        y = (0.5 - u) * stride                  # forward of the hips (in -y)
        z = 0.0
        heel = smooth(0.75, 1.0, u)              # heel peels up before toe-off
        pitch = -0.04 - 0.65 * heel
        curl = -18 * heel                        # toes bend back as it pushes off
    else:
        u = (p - duty) / (1 - duty)
        e = u * u * (3 - 2 * u)
        y = (-0.5 + e) * stride
        z = lift * math.sin(math.pi * u) ** 0.8
        pitch = -0.7 * (1 - u) + 0.25 * math.sin(math.pi * u) - 0.04 * u
        curl = 22 * math.sin(math.pi * u)        # toes hook while swinging
    pos = Vector((sx * width, -(y + fwd_bias), ANKLE_Z + z))
    return pos, Vector((0.06 * sx, -1, pitch)), curl

def body_at(p):
    """ankle positions are relative to the hip line: shift by the root's x/y"""
    return p

# ---- the clips -----------------------------------------------------------------
CLIPS = {}
def clip(name, frames, loop=True, speed=0.0, root_motion=False, tags=()):
    def deco(fn):
        CLIPS[name] = dict(fn=fn, frames=frames, loop=loop, speed=speed, root_motion=root_motion, tags=list(tags))
        return fn
    return deco

def knuckle_hand(s, k=1.0):
    """knuckle-walking hand: the fingers fold at the middle joint so the backs
    of the middle bones carry the weight; the claws tuck up toward the palm"""
    for j in range(4):
        turn(f'palm{j}{s}', 'Z', (j - 1.5) * 4)
        for n, c in enumerate((8, 98, 78, 48)):
            turn(f'f{j}_{n}{s}', 'X', -c * k)
    for n, c in enumerate((6, 10, 8)):            # the thumb lies down along the fist
        turn(f't_{n}{s}', 'X', -c * k)

def plant_knuckles(s, x, y, lift=0.0, pole=None, fold=1.0, tilt=0.0):
    """put the hand's knuckles at (x, y) on the floor (raised by lift): pose
    the arm, measure the lowest knuckle, then correct the wrist height"""
    sx = -1 if s == 'R' else 1
    pole = pole or (sx * 0.35, 0.9, 0.05)
    hand_dir = (sx * 0.06, -0.08 - tilt, -1)
    w = Vector((x, y, 0.29 + lift))
    for _ in range(2):
        arm(s, w, pole=pole, hand_dir=hand_dir)
        knuckle_hand(s, fold)
        upd()
        low = min(PB[n].tail.z for n in hand_chain(s))
        w = w + Vector((0, 0, (0.012 + lift) - low))

def claws(s, open_=1.0, rake=0.0, t=0.0, seed=0):
    """open_: the hand thrown open, fingers splayed wide and bent back at the
    base, tips hooked like hooks; rake: the hooks snapping shut (the rip)"""
    for j in range(4):
        turn(f'palm{j}{s}', 'Z', (j - 1.5) * (5 + 9 * open_))
        tw = 3 * pn(t, seed + 7 * j, 6) * open_
        for n, (o, r) in enumerate(((-18, 55), (22, 80), (30, 60), (20, 40))):
            turn(f'f{j}_{n}{s}', 'X', -((o + tw) * open_ * (1 - rake) + r * rake))
    for n, (o, r) in enumerate(((-30, 30), (15, 45), (20, 35))):
        turn(f't_{n}{s}', 'X', -(o * open_ * (1 - rake) + r * rake))
    if open_:
        turn('t_0' + s, 'Z', (1 if s == 'R' else -1) * 25 * open_ * (1 - rake))

def quad_cycle(t, duty, stride, lift, width, phase, fwd=0.0, fold_swing=0.55):
    """one hand's knuckle position over the cycle -> (y, lift, folded)"""
    p = wrap01(t + phase)
    if p < duty:
        u = p / duty
        return (0.5 - u) * stride + fwd, 0.0, 1.0
    u = (p - duty) / (1 - duty)
    e = u * u * (3 - 2 * u)
    return (-0.5 + e) * stride + fwd, lift * math.sin(math.pi * u) ** 0.8, fold_swing + (1 - fold_swing) * smooth(0.75, 1.0, u)

# Walk: a gorilla's knuckle-walk. Lateral sequence (right foot, right hand,
# left foot, left hand, a quarter cycle apart); the long arms are near-straight
# columns on the backs of the folded fingers, the trunk tilted up on them, the
# shoulders rolling over each planted arm; the head pushed forward and level.
@clip('walk', 44, speed=0.95 / 0.63 / (44 / FPS_A), tags=['move'])   # stance length / duty / cycle
def c_walk(t, f):
    stride, duty = 0.95, 0.63
    bob = math.cos(TAU * 2 * t)
    place_pelvis((0.03 * math.sin(TAU * t), 0.12, 0.93 - 0.02 * bob))
    spine_pose(58 + 2.5 * math.cos(TAU * 2 * t + 0.9) + pn(t, 1, 2, 1.2), curl=6, yaw=6 * math.sin(TAU * t + 1.9),
               roll=7 * math.sin(TAU * t + 1.6), side=2 * math.sin(TAU * t))
    turn('pelvis', 'Z', -7 * math.sin(TAU * t), local=False)
    for s, sx, ph, lift in (('R', -1, 0.0, 0.13), ('L', 1, 0.5, 0.11)):
        pos, fd, curl = gait_foot(wrap01(t + ph), duty, stride, lift, 0.2, sx, fwd_bias=-0.05)
        leg(s, pos, pole=(sx * 0.55, -1, 0.1), foot_dir=fd, toe_curl=curl)
    upd()
    for s, sx, ph in (('R', -1, 0.75), ('L', 1, 0.25)):
        y, lift, fold = quad_cycle(t, 0.6, 0.95 * 0.6 / 0.63, 0.13, 0.0, ph)
        reach = -y / 0.45                                        # + when the hand is out ahead
        aim('clav' + s, (sx, -0.22 - 0.12 * reach, -0.18 + 0.06 * lift / 0.13))
        sh = hd('upperarm' + s)
        plant_knuckles(s, sx * 0.44, sh.y - 0.06 - y, lift, pole=(sx * 0.7, 0.8, 0.05), fold=fold)
    neck_head(gaze_pitch=26 + 2 * math.cos(TAU * 2 * t) + pn(t, 3, 5, 1.6), yaw=pn(t, 4, 2, 6), tilt=6 + pn(t, 5, 3, 5), neck_fwd=0.55)
    face(jaw=1.5 + 1.5 * pulse(t, 0.8, 0.04))

# Run: a knuckle gallop. The back legs drive almost together, the arms vault
# the body forward; the spine folds and opens with each bound.
@clip('run', 18, speed=1.7 / 0.36 / (18 / FPS_A), tags=['move'])
def c_run(t, f):
    stride, duty = 1.7, 0.36
    flex = math.sin(TAU * t)                                     # + gathered, - stretched out
    place_pelvis((0.02 * math.sin(TAU * t), 0.14, 1.0 + 0.07 * math.sin(TAU * t + 1.2)))
    spine_pose(60 - 7 * flex, curl=6 + 8 * flex, yaw=4 * math.sin(TAU * t), roll=3 * math.sin(TAU * t + 0.5))
    for s, sx, ph, lift in (('R', -1, 0.0, 0.34), ('L', 1, 0.08, 0.3)):
        pos, fd, curl = gait_foot(wrap01(t + ph), duty, stride, lift, 0.18, sx, fwd_bias=0.1 + 0.12 * flex)
        leg(s, pos, pole=(sx * 0.5, -1, 0.1), foot_dir=fd, toe_curl=curl)
    upd()
    for s, sx, ph in (('R', -1, 0.5), ('L', 1, 0.58)):
        y, lift, fold = quad_cycle(t, 0.26, 1.7 / 0.36 * 0.26, 0.3, 0.0, ph, fold_swing=0.35)   # stance = speed x time on the ground
        reach = -y / 0.75
        aim('clav' + s, (sx, -0.25 - 0.18 * reach, -0.12))
        sh = hd('upperarm' + s)
        plant_knuckles(s, sx * 0.44, sh.y - 0.1 - y, lift, pole=(sx * 0.7, 0.8, 0.05), fold=fold)
    neck_head(gaze_pitch=24 - 6 * flex, yaw=pn(t, 7, 2, 3), tilt=4 + pn(t, 8, 2, 4), neck_fwd=0.7)
    face(jaw=6 + 4 * flex, eyes=1.05)

# Crawl: on all fours, low and fast. The trunk near level, the knees high and
# wide like a spider's, the long arms planting far ahead; the spine snakes;
# the head stays up, level, staring.
@clip('crawl', 20, speed=1.2 / 0.66 / (20 / FPS_A), tags=['move'])
def c_crawl(t, f):
    stride = 1.2
    place_pelvis((0.04 * math.sin(TAU * t), 0.35, 0.92 + 0.03 * math.cos(TAU * 2 * t)))
    spine_pose(78 + 2 * math.cos(TAU * 2 * t), curl=8, yaw=10 * math.sin(TAU * t), side=7 * math.sin(TAU * t + 1.2))
    for s, sx, ph in (('R', -1, 0.5), ('L', 1, 0.0)):
        pos, fd, curl = gait_foot(wrap01(t + ph), 0.66, stride, 0.2, 0.3, sx, fwd_bias=-0.1)
        leg(s, pos, pole=(sx * 1.0, -0.6, 0.8), foot_dir=fd, toe_curl=curl)
    upd()
    sh = hd('upperarmR')
    for s, sx, ph in (('R', -1, 0.0), ('L', 1, 0.5)):
        p = wrap01(t + ph)
        pos, _, _ = gait_foot(p, 0.66, stride, 0.24, 0.0, sx)
        w = Vector((sx * 0.4, pos.y - 0.85, 0.06 + (pos.z - ANKLE_Z)))   # wrist over the planted hand
        arm(s, w, pole=(sx * 0.9, 0.6, 0.3), hand_dir=(sx * 0.1, -1, -0.6))
        fingers(s, 30, t, 70 + (s == 'L'), twitch=0.6, spread=12, thumb=20)
    neck_head(gaze_pitch=72, yaw=-6 * math.sin(TAU * t) + pn(t, 9, 3, 4), tilt=pn(t, 10, 3, 8), neck_fwd=0.4)
    face(jaw=3 + 2 * pulse(t, 0.3, 0.05))

def crouch_pose(depth, arms_back, t=0.0):
    place_pelvis((0, 0.12 * depth, 1.12 - 0.42 * depth))
    spine_pose(30 + 25 * depth, curl=12)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.2, -0.1, ANKLE_Z)), foot_dir=(0.06 * sx, -1, -0.04))
        aim('upperarm' + s, (sx * 0.2, 0.6 * arms_back - 0.3, -1))
        aim('forearm' + s, (sx * 0.05, 0.3 * arms_back - 0.3, -1))
        fingers(s, 25, t, 80 + (s == 'L'))

# Jump: winds down into a deep crouch, explodes up and forward with the arms
# thrown ahead, flies tucked with the claws reaching and the face splitting
# open, lands hard into a crouch with one hand slapping the ground.
@clip('jump', 40, loop=False, speed=3.4 / (40 / FPS_A), root_motion=True, tags=['scare'])
def c_jump(t, f):
    a0, a1, a2, a3 = 0.22, 0.32, 0.72, 1.0           # crouch, launch, flight, land
    dist = 3.4
    if t < a0:
        u = smooth(0, 1, t / a0)
        crouch_pose(u, 0.9 * u, t)
        neck_head(gaze_pitch=8 + 14 * u, neck_fwd=0.7)
        face(jaw=2)
        return
    if t < a1:
        u = (t - a0) / (a1 - a0)
        e = smooth(0, 1, u)
        y = -0.25 * dist * e * e
        place_pelvis((0, 0.12 - 0.12 * e + y, 0.7 + 0.75 * e))
        spine_pose(55 - 25 * e, curl=12)
        for s, sx in (('R', -1), ('L', 1)):
            leg(s, Vector((sx * 0.2, -0.1, ANKLE_Z + 0.25 * e * e)), foot_dir=(0, -1, -1.2 * e - 0.04), toe_curl=-20 * e)
            aim('upperarm' + s, (sx * 0.3, -0.9 * e + 0.5 * (1 - e), -0.4 * (1 - e) + 0.5 * e))
            aim('forearm' + s, (sx * 0.2, -1, 0.3 * e))
            fingers(s, 12, t, 90 + (s == 'L'), spread=14 * e)
        neck_head(gaze_pitch=20, neck_fwd=0.8)
        face(jaw=14 * e, flaps=8 * e, eyes=1.1)
        return
    if t < a2:
        u = (t - a1) / (a2 - a1)
        y = -dist * (0.25 + 0.6 * u)
        z = 1.45 + 0.75 * math.sin(math.pi * u) - 0.25 * u
        place_pelvis((0, y, z))
        spine_pose(35 + 15 * u, curl=10 + 10 * math.sin(math.pi * u))
        tuck = math.sin(math.pi * min(1, u * 1.3))
        for s, sx in (('R', -1), ('L', 1)):
            hp = hd('thigh' + s)
            leg(s, hp + Vector((sx * 0.1, -0.35 * tuck + 0.25 * (1 - tuck), -1.0 + 0.45 * tuck - 0.15 * u)), pole=(sx * 0.4, -1, 0.3),
                foot_dir=(0, -1, -0.8 + 0.6 * u), toe_curl=25 * tuck)
            aim('clav' + s, (sx, -0.6, 0.15))
            aim('upperarm' + s, (sx * 0.4, -1, 0.25 - 0.4 * u))
            aim('forearm' + s, (sx * 0.15, -1, 0.05 - 0.4 * u))
            aim('hand' + s, (sx * 0.1, -1, -0.2 - 0.3 * u))
            fingers(s, 4 + 30 * u, t, 95 + (s == 'L'), twitch=0.3, spread=16)
        neck_head(gaze_pitch=25 - 20 * u, neck_fwd=0.9, tilt=pn(t, 11, 4, 6))
        face(jaw=40 * tuck, flaps=34 * tuck, scream=tuck, eyes=1.25)
        return
    u = (t - a2) / (a3 - a2)
    e = smooth(0, 0.35, u)
    rise = smooth(0.35, 1.0, u)
    place_pelvis((0, -dist * 0.85 - 0.15 * e, 0.68 + 0.18 * rise))
    spine_pose(62 - 10 * rise, curl=16)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.24, -dist * 0.85 - 0.05, ANKLE_Z)), pole=(sx * 0.6, -1, 0.2), foot_dir=(0.06 * sx, -1, -0.04))
    upd()
    for s, sx in (('R', -1), ('L', 1)):
        # it lands on its knuckles, both hands outside the knees, the right first
        down = smooth(0.0, 0.25 if s == 'R' else 0.4, u)
        plant_knuckles(s, sx * (0.5 if s == 'R' else 0.62), -dist * 0.85 - (0.6 if s == 'R' else 0.45), 0.3 * (1 - down),
                       pole=(sx * 0.8, 0.7, 0.1), fold=0.6 + 0.4 * down)
    neck_head(gaze_pitch=40 - 15 * rise, neck_fwd=0.7, tilt=8 * (1 - e) + pn(t, 12, 4, 3))
    face(jaw=40 * (1 - e) + 3, flaps=34 * (1 - e), scream=1 - e, eyes=1.25 - 0.2 * rise)

def hunch_pose(t, depth=1.0):
    place_pelvis((0, 0.06, 1.1 - 0.1 * depth))
    spine_pose(60 * depth, curl=22 * depth)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.21, -0.12, ANKLE_Z)), foot_dir=(0.06 * sx, -1, -0.04), toe_curl=10)
        aim('clav' + s, (sx, -0.5, -0.2))
        # Folded double, the long arms reach the ground: it rests on its
        # knuckles (the fingers curl under), never through the floor.
        arm(s, Vector((sx * 0.31, -0.46, 0.27 + 0.01 * depth)), pole=(sx * 0.5, 0.9, 0.1), hand_dir=(sx * 0.05, -0.3, -1))

# Idle, hunched: folded double, the head hanging but still watching, slow deep
# breaths that swell the ribs; the fingers never stop; now and then the head
# jerks sideways and the jaw clicks.
@clip('idle_hunch', 144, tags=['idle'])
def c_idle_hunch(t, f):
    br = math.sin(TAU * 3 * t)
    hunch_pose(t, 1.0 + 0.04 * br)
    turn('chest', 'X', -2.5 * br, local=False)
    neck_head(gaze_pitch=14 + 3 * pn(t, 20, 3), yaw=pn(t, 21, 3, 10) + 24 * pulse(t, 0.42, 0.015), tilt=14 + pn(t, 22, 4, 8) - 30 * pulse(t, 0.42, 0.02),
              neck_fwd=0.75)
    for s in 'RL':
        fingers(s, 48, t, 100 + (s == 'L'), twitch=1.4)
    face(jaw=2 + 6 * pulse(t, 0.7, 0.012) + 4 * pulse(t, 0.72, 0.012))

# Idle, standing tall: still the way a dead tree is still; the long arms hang
# to its knees, it sways a little, the head tilts slowly over and back.
@clip('idle_stand', 144, tags=['idle'])
def c_idle_stand(t, f):
    br = math.sin(TAU * 3 * t)
    place_pelvis((0.02 * math.sin(TAU * t), 0, 1.18))
    spine_pose(6 + pn(t, 30, 2, 2), curl=6 + 2 * br, roll=2 * math.sin(TAU * t))
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.16, 0, ANKLE_Z)), foot_dir=(0.08 * sx, -1, -0.04))
        aim('upperarm' + s, (sx * 0.12, -0.05, -1))
        aim('forearm' + s, (sx * 0.06, -0.08, -1))
        aim('hand' + s, (sx * 0.02, -0.12, -1))
        fingers(s, 14, t, 110 + (s == 'L'), twitch=1.2)
    neck_head(gaze_pitch=-8, tilt=24 * math.sin(TAU * t) ** 3 + pn(t, 31, 3, 3), yaw=pn(t, 32, 2, 5), neck_fwd=0.45)
    face(jaw=1)

def lean_pose(t, side):
    """leaning out from behind a corner on its `side` (+1 = its left)"""
    place_pelvis((side * 0.12, 0.02, 1.13))
    spine_pose(16, curl=10, side=side * 34)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.17 + side * 0.05, 0, ANKLE_Z)), foot_dir=(0.06 * sx, -1, -0.04))
    # the hand on the far side grips the wall edge; the near arm hangs
    s_g = 'L' if side < 0 else 'R'
    sxg = 1 if s_g == 'L' else -1
    arm(s_g, Vector((sxg * 0.3 - side * 0.2, -0.35, 1.95)), pole=(sxg, 0.4, -0.5), hand_dir=(sxg * 0.4, -1, 0.3))
    fingers(s_g, 55, t, 120, twitch=0.5, spread=4, thumb=30)
    s_h = 'R' if s_g == 'L' else 'L'
    sxh = -sxg
    aim('upperarm' + s_h, (sxh * 0.1 + side * 0.4, -0.15, -1))
    aim('forearm' + s_h, (side * 0.25, -0.15, -1))
    fingers(s_h, 18, t, 121)

for _side, _nm in ((1, 'lean_L'), (-1, 'lean_R')):
    def _mk(side):
        def c_lean(t, f):
            lean_pose(t, side)
            neck_head(gaze_pitch=-4, tilt=side * -(28 + 5 * math.sin(TAU * t) + 12 * pulse(t, 0.6, 0.03)), yaw=pn(t, 40, 2, 4))
            face(jaw=1.5 + 3 * pulse(t, 0.6, 0.02))
        return c_lean
    clip(_nm, 120, tags=['idle'])(_mk(_side))

# Look-back scare: you turn and it's right there, folded down into your face;
# it snaps up and in, the arms flare out wide, the face starts to split.
@clip('scare_lookback', 36, loop=False, tags=['scare'])
def c_scare_lookback(t, f):
    snap = smooth(0.0, 0.14, t)
    hold = smooth(0.14, 1.0, t)
    place_pelvis((0, 0.1 - 0.35 * snap, 1.0 + 0.12 * snap))
    spine_pose(62 - 12 * snap, curl=24 - 10 * snap)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.22, -0.2, ANKLE_Z)), foot_dir=(0.06 * sx, -1, -0.04))
        aim('clav' + s, (sx, -0.4, 0.1 * snap))
        aim('upperarm' + s, (sx * (0.2 + 0.8 * snap), -0.5 * snap, -1 + 1.1 * snap))
        aim('forearm' + s, (sx * (0.1 + 0.4 * snap), -0.9 * snap - 0.1, -1 + 0.8 * snap))
        aim('hand' + s, (sx * 0.2, -1, -0.3))
        fingers(s, 30 - 26 * snap, t, 130 + (s == 'L'), twitch=0.5 + hold, spread=18 * snap)
    shake = 3 * math.sin(f * 2.7) * (1 - hold * 0.5)
    neck_head(gaze_pitch=30 * snap - 10, tilt=18 * snap + shake, neck_fwd=0.95)
    face(jaw=26 * snap, flaps=14 * snap, scream=snap, eyes=1 + 0.3 * snap)

# The door frame: a hand curls round the edge first, the claws settle on the
# wood one by one, then the head comes in sideways, much too far, and keeps tilting.
@clip('scare_door', 84, loop=False, tags=['scare'])
def c_scare_door(t, f):
    reach = smooth(0.0, 0.3, t)
    lean = smooth(0.3, 0.65, t)
    over = smooth(0.65, 1.0, t)
    place_pelvis((-0.35 + 0.25 * lean, 0.05, 1.15))
    spine_pose(12 + 8 * lean, curl=8, side=38 * lean + 10 * over)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.17 - 0.3, 0, ANKLE_Z)), foot_dir=(0.06 * sx, -1, -0.04))
    w = Vector((0.1, -0.3, 1.2)).lerp(Vector((0.58, -0.42, 2.0)), reach)
    arm('L', w, pole=(1, 0.3, -0.4), hand_dir=(0.5, -1, 0.25))
    for k in range(4):                                        # claws settle one by one
        g = smooth(0.18 + 0.05 * k, 0.24 + 0.05 * k, t)
        turn(f'palm{k}L', 'Z', (k - 1.5) * 4)
        for n in range(4):
            turn(f'f{k}_{n}L', 'X', -(10 + 60 * g) * (0.7 + 0.15 * n))
    aim('upperarmR', (-0.12, -0.05, -1)); aim('forearmR', (-0.05, -0.1, -1))
    fingers('R', 16, t, 141)
    neck_head(gaze_pitch=-4, tilt=-(34 * lean + 14 * over) + 2 * math.sin(f * 1.9) * over, neck_fwd=0.6)
    face(jaw=2 + 8 * over, eyes=1 + 0.2 * over)

# The lunge: explodes out of a crouch straight at you, both arms out, the face
# tearing all the way open mid-air, screaming.
@clip('scare_lunge', 26, loop=False, speed=2.2 / (26 / FPS_A), root_motion=True, tags=['scare'])
def c_scare_lunge(t, f):
    go = smooth(0.0, 0.45, t)
    place_pelvis((0, -2.2 * go + 0.1, 0.8 + 0.35 * math.sin(math.pi * min(1, t * 1.4))))
    spine_pose(55 - 15 * go, curl=14)
    for s, sx in (('R', -1), ('L', 1)):
        back = Vector((sx * 0.22, 0.25, ANKLE_Z))
        front = Vector((sx * 0.26, -2.2 + 0.25, ANKLE_Z))
        pos = back.lerp(front, smooth(0.35, 0.85, t))
        pos.z += 0.3 * math.sin(math.pi * smooth(0.35, 0.85, t))
        leg(s, pos, foot_dir=(0.06 * sx, -1, -0.04))
        aim('clav' + s, (sx, -0.6, 0.1))
        aim('upperarm' + s, (sx * 0.35, -1, 0.1 * go))
        aim('forearm' + s, (sx * 0.15, -1, 0.15 - 0.3 * t))
        rk = smooth(0.74, 0.9, t)                                  # the claws hook in and rip
        if rk:
            turn('forearm' + s, 'X', -35 * rk)
        aim('hand' + s, (sx * 0.1, -1, -0.3 - 0.9 * rk))
        claws(s, smooth(0.1, 0.4, t), rk, t, 150 + (s == 'L'))
    neck_head(gaze_pitch=24, neck_fwd=0.95, tilt=4 * math.sin(f * 2.3))
    face(jaw=50 * go, flaps=48 * go, scream=go, eyes=1.3)

# Rip: reared up close, both arms thrown up and wide with the hands open,
# then they rake down and across in turn, hooks shut, and drag back.
@clip('rip', 30, loop=False, tags=['scare'])
def c_rip(t, f):
    up = smooth(0.0, 0.3, t) * (1 - smooth(0.85, 1.0, t))
    place_pelvis((0, 0.05 - 0.1 * up, 1.12 - 0.08 * up))
    spine_pose(38 - 14 * up + 22 * smooth(0.45, 0.8, t), curl=10)
    for s, sx, lag in (('R', -1, 0.0), ('L', 1, 0.12)):
        leg(s, Vector((sx * 0.24, 0.05 - 0.12 * (s == 'R'), ANKLE_Z)), foot_dir=(0.06 * sx, -1, -0.04))
        sw = smooth(0.42 + lag, 0.6 + lag, t)                  # the swing down and across
        hi = Vector((sx * 0.75, -0.55, 2.35))
        lo = Vector((-sx * 0.05, -0.7, 1.0))
        back = Vector((sx * 0.5, -0.3, 0.9))
        w = hi.lerp(lo, sw).lerp(back, smooth(0.62 + lag, 0.85, t))
        w = Vector((sx * 0.32, -0.3, 0.9)).lerp(w, up if sw == 0 else 1.0)
        arm(s, w, pole=(sx * 1.0, 0.4, -0.3), hand_dir=(sx * 0.2 * (1 - sw), -0.7, 0.6 - 1.6 * sw))
        claws(s, smooth(0.08, 0.3, t), smooth(0.5 + lag, 0.62 + lag, t), t, 170 + (s == 'L'))
    neck_head(gaze_pitch=20 + 10 * up, neck_fwd=0.8, tilt=5 * math.sin(f * 1.9))
    face(jaw=40 * up, flaps=40 * up, scream=up, eyes=1.25)

# The tear: the stitches go one way, then the face peels open in three, the
# head shuddering; it holds it open, then lets it hang.
@clip('tear_open', 48, loop=False, tags=['scare'])
def c_tear_open(t, f):
    hunch_pose(t, 0.7)
    rip = smooth(0.08, 0.2, t) * 0.35 + smooth(0.25, 0.42, t) * 0.65
    for s in 'RL':
        fingers(s, 30 + 30 * rip, t, 160 + (s == 'L'), twitch=1.5)
    neck_head(gaze_pitch=18 + 16 * rip, tilt=6 * math.sin(f * 2.1) * rip + 10, neck_fwd=0.85)
    face(jaw=52 * rip, flaps=50 * rip, scream=rip, eyes=1 + 0.3 * rip, tongue=12 * rip)

# Head turn: standing dead still, the head turns round past where a neck can go,
# in stops and starts, to look straight behind it, then back.
@clip('head_turn', 96, loop=False, tags=['idle'])
def c_head_turn(t, f):
    place_pelvis((0, 0, 1.18))
    spine_pose(8, curl=6)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.16, 0, ANKLE_Z)), foot_dir=(0.08 * sx, -1, -0.04))
        aim('upperarm' + s, (sx * 0.12, -0.05, -1)); aim('forearm' + s, (sx * 0.06, -0.08, -1))
        fingers(s, 14, t, 170 + (s == 'L'))
    steps = 0
    for a, b in ((0.05, 0.16), (0.22, 0.3), (0.36, 0.48)):
        steps += smooth(a, b, t)
    back = smooth(0.7, 0.92, t)
    yaw = (165 * steps / 3) * (1 - back)
    neck_head(gaze_pitch=-4, tilt=8 * steps / 3 * (1 - back), neck_fwd=0.4)
    turn('neck1', 'Z', yaw * 0.25, local=False)
    turn('head', 'Z', yaw * 0.75, local=False)
    face(jaw=1)

# Knock: one long claw taps the door, three times, slow, the head tilted to listen.
@clip('knock', 72, loop=False, tags=['idle'])
def c_knock(t, f):
    place_pelvis((0.05, 0.1, 1.15))
    spine_pose(18, curl=10)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.16, 0.05, ANKLE_Z)), foot_dir=(0.08 * sx, -1, -0.04))
    raise_ = smooth(0.0, 0.2, t) * (1 - smooth(0.85, 1.0, t))
    tap = 0.0
    for c0 in (0.3, 0.45, 0.6):
        tap += pulse(t, c0, 0.025)
    w = Vector((-0.25, -0.15, 1.0)).lerp(Vector((-0.15, -0.7, 1.75)), raise_) + Vector((0, -0.04 * tap, 0))
    arm('R', w, pole=(-0.8, 0.5, -0.3), hand_dir=(0.05, -1, 0.1 - 0.3 * tap))
    for k in range(4):
        turn(f'palm{k}R', 'Z', (k - 1.5) * 3)
        for n in range(4):
            c = 6 if k == 1 else 70
            turn(f'f{k}_{n}R', 'X', -c * (0.7 + 0.15 * n) - (12 * tap if k == 1 else 0))
    aim('upperarmL', (0.12, -0.05, -1)); aim('forearmL', (0.06, -0.08, -1))
    fingers('L', 16, t, 181)
    neck_head(gaze_pitch=-2, tilt=-26 * smooth(0.2, 0.35, t), neck_fwd=0.55)
    face(jaw=1)

# Reach: the near arm comes up slow and long toward you, the fingers opening
# one at a time, then closing on nothing.
@clip('reach', 48, loop=False, tags=['scare'])
def c_reach(t, f):
    hunch_pose(t, 0.6)
    out = smooth(0.0, 0.6, t)
    arm('R', Vector((-0.25, -0.2, 1.0)).lerp(Vector((-0.2, -1.55, 1.65)), out), pole=(-0.7, 0.5, -0.4), hand_dir=(0, -1, 0.1 * out))
    for k in range(4):
        o = smooth(0.25 + 0.06 * k, 0.4 + 0.06 * k, t) * (1 - smooth(0.8, 0.95, t))
        for n in range(4):
            turn(f'f{k}_{n}R', 'X', -(45 - 42 * o) * (0.7 + 0.15 * n))
    fingers('L', 20, t, 191)
    neck_head(gaze_pitch=10, tilt=12 + pn(t, 192, 3, 4), neck_fwd=0.85)
    face(jaw=2 + 4 * out)

# ---- the kills ---------------------------------------------------------------------
# Played in first person: the game puts the creature's root VICTIM_D in front of
# the player, facing them, and drives the camera along the same paths as below
# (story/Kills.js mirrors VICTIM_EYE, the lift and the fall). The victim faces +Y.
VICTIM_D = 0.95
VICTIM_EYE = Vector((0, -VICTIM_D, 1.64))

def bite_eye(t):
    """the victim's eye in the bite: lifted by the throat, up and in"""
    return VICTIM_EYE + Vector((0, 0.30, 0.32)) * smooth(0.1, 0.32, t)

def pin_fall(t):
    """0..1: the victim going over backwards in the pin"""
    return smooth(0.03, 0.18, t)

PIN_HEAD = Vector((0, -2.3, 0.2))      # the victim's eye, lying on its back
PIN_CHEST = Vector((0, -1.98, 0.3))
PIN_GUT = Vector((0, -1.64, 0.24))

# The bite: one hand closes round your throat and lifts you to its face; the
# stitches go and the face opens in three; the head comes in and the jaw shuts.
# The game cuts to black as the jaw closes (t = 0.74); the sound carries the rest.
@clip('kill_bite', 96, loop=False, tags=['kill'])
def c_kill_bite(t, f):
    grab = smooth(0.0, 0.1, t)
    lift = smooth(0.1, 0.32, t)
    tear = smooth(0.36, 0.6, t)
    bite = smooth(0.62, 0.74, t)
    eye = bite_eye(t)
    place_pelvis((0, 0.1 - 0.18 * bite, 1.0 + 0.16 * lift - 0.08 * bite))
    spine_pose(42 - 24 * lift + 30 * bite, curl=10 + 8 * bite)
    for s, sx in (('R', -1), ('L', 1)):
        leg(s, Vector((sx * 0.22, 0.05 + 0.1 * (s == 'R'), ANKLE_Z)), foot_dir=(0.06 * sx, -1, -0.04))
    throat = eye + Vector((0, 0.03, -0.17))
    w = Vector((-0.3, -0.35, 1.1)).lerp(throat + Vector((0, 0.11, 0.02)), grab)
    arm('R', w, pole=(-1, 0.4, -0.6), hand_dir=(0, -1, -0.1))
    for k in range(4):                                         # the grip
        turn(f'palm{k}R', 'Z', (k - 1.5) * 7)
        for n in range(4):
            turn(f'f{k}_{n}R', 'X', -(10 + 55 * grab + 8 * pulse(t, 0.4 + 0.1 * k, 0.03)) * (0.7 + 0.15 * n))
    for n in range(3):
        turn(f't_{n}R', 'X', -(10 + 35 * grab))
    # the other hand comes up open and takes the side of your head for the bite
    wl = Vector((0.45, -0.3, 1.05)).lerp(eye + Vector((0.3, 0.12, 0.05)), lift).lerp(eye + Vector((0.16, 0.05, 0.03)), bite)
    arm('L', wl, pole=(1, 0.3, -0.5), hand_dir=(-0.6, -0.6, 0.2))
    claws('L', smooth(0.15, 0.35, t), bite * 0.7, t, 201)
    neck_head(gaze_pitch=-8 + 28 * tear * (1 - bite) - 12 * bite, neck_fwd=0.6 + 0.4 * bite,
              tilt=12 * tear * (1 - bite) + 4 * math.sin(f * 2.3) * tear)
    shut = smooth(0.71, 0.75, t)
    face(jaw=(55 * tear + 15 * smooth(0.62, 0.7, t)) * (1 - shut), flaps=(55 * tear + 10 * bite),
         scream=tear * (1 - bite), eyes=1 + 0.3 * tear, tongue=10 * tear)

# The pin: it slams into you and you go over backwards; it climbs over you,
# one hand flat on your chest, and the other rakes into your stomach, three
# times, the face opening above you; then the head comes down at you.
@clip('kill_pin', 120, loop=False, tags=['kill'])
def c_kill_pin(t, f):
    hit = smooth(0.0, 0.12, t)
    over = smooth(0.12, 0.34, t)
    down = smooth(0.84, 0.97, t)
    fall = pin_fall(t)
    rake = 0.0
    for c0 in (0.44, 0.58, 0.72):
        rake = max(rake, smooth(c0 - 0.05, c0, t) * (1 - smooth(c0 + 0.02, c0 + 0.08, t)))
    pel = Vector((0, 0.05, 1.0)).lerp(Vector((0, -0.7, 0.95)), hit).lerp(Vector((0, -1.42, 0.9)), over)
    pel.z -= 0.12 * down + 0.04 * rake
    place_pelvis(pel)
    spine_pose(40 + 10 * hit + 22 * over + 12 * down, curl=14 + 10 * over, roll=6 * rake)
    for s, sx, lag in (('R', -1, 0.0), ('L', 1, 0.06)):
        a = smooth(0.02 + lag, 0.12 + lag, t)                  # the lunge step
        b = smooth(0.14 + lag, 0.3 + lag, t)                   # stepping up over you
        p = Vector((sx * 0.22, 0.1, ANKLE_Z)).lerp(Vector((sx * 0.28, -0.55, ANKLE_Z)), a)
        p = p.lerp(Vector((sx * 0.44, -0.95, ANKLE_Z)), b)
        p.z += 0.16 * math.sin(math.pi * a) + 0.2 * math.sin(math.pi * b)
        leg(s, p, pole=(sx * (0.9 + 0.8 * b), -1 + 0.6 * b, 0.1), foot_dir=(0.16 * sx, -1, -0.04))  # knees wide: the raking arm goes between
    standing_chest = Vector((0, -VICTIM_D + 0.12, 1.3))
    chest = standing_chest.lerp(PIN_CHEST, fall)
    # left hand: shoves you, then pins you flat by the chest
    wl = Vector((0.3, -0.35, 1.0)).lerp(chest + Vector((0.14, 0.12, 0.12)), hit)
    arm('L', wl, pole=(1, 0.5, -0.2), hand_dir=(-0.1, -0.5 - 0.5 * over, -0.3 - 0.7 * over))
    claws('L', 0.6, 0.55 * over, t, 211)
    # right hand: shoves, rears up, then rakes into your stomach
    up_ = Vector((-0.28, -1.8, 1.2))                         # wound up over your stomach, clear of its knee
    gut = PIN_GUT + Vector((-0.05, 0.0, 0.1))
    wr = Vector((-0.3, -0.35, 1.0)).lerp(chest + Vector((-0.14, 0.12, 0.12)), hit * (1 - over))
    wr = wr.lerp(up_.lerp(gut, rake), over)
    arm('R', wr, pole=(-1, 0.4, -0.2), hand_dir=(-0.05, -0.6, 0.4 - 1.4 * rake))
    claws('R', 1.0, rake, t, 212)
    tear = smooth(0.4, 0.62, t)
    neck_head(gaze_pitch=-18 - 45 * over - 12 * down, neck_fwd=0.7 + 0.3 * down,
              tilt=8 * math.sin(f * 1.7) * over + 10 * rake)
    face(jaw=(45 * tear + 15 * rake) * (1 - 0.6 * down), flaps=50 * tear, scream=smooth(0.45, 0.55, t) * (1 - down),
         eyes=1.3, tongue=8 * tear)

# ---- write the actions ------------------------------------------------------------
def make(name, spec):
    fn, n, loop = spec['fn'], spec['frames'], spec['loop']
    old = bpy.data.actions.get(name)
    if old:
        bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    # every frame: between sparser keys the interpolation undid the ground
    # guard's corrections (a foot or claw dipped through the floor)
    frames = list(range(0, n + 1))
    for f in frames:
        rest()
        fn(f / n, f)
        ground_guard()
        limb_guard()
        key_all(f + 1)
    tr = rig.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 1, act)
    tr.mute = True
    rig.animation_data.action = None
    print('clip', name, n, 'frames', flush=True)

if __name__ == '__main__':
    meta = {}
    jpath = os.path.join(HERE, "out", "clips.json")
    if ONLY and os.path.exists(jpath):
        meta = json.load(open(jpath))     # --only: keep the clips not remade
    for name, spec in CLIPS.items():
        if ONLY and name not in ONLY:
            continue
        make(name, spec)
        meta[name] = dict(frames=spec['frames'], seconds=spec['frames'] / FPS_A, loop=spec['loop'],
                          speed=round(spec['speed'], 3), root_motion=spec['root_motion'], tags=spec['tags'])
    rest()
    with open(jpath, 'w') as fh:
        json.dump(meta, fh, indent=1)
    for m in cr.modifiers:
        m.show_viewport = True
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'out', 'creature_anim.blend'))
    print('clips saved', len(meta), flush=True)
