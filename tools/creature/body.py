# Body, sheet 4 figure A, measured on a grid and scaled to 2.70 m to the
# crown (1 sheet px = 2.36 mm). Bind pose: standing straight, arms hanging a
# little out from the body (the rig takes it into the sheet poses).
# World metres; faces -Y; +X is its left.
import math
import numpy as np
from sdf import Sculpt

V = lambda *a: np.array(a, float)
HEAD_POS = V(0, -0.035, 2.53)      # head-local origin (eye level, centre line)
HEAD_SCALE = 1.18                  # figure A: the head is ~0.45 of the shoulder width
def hw(v):
    """head-local -> world"""
    return HEAD_POS + HEAD_SCALE * np.asarray(v, float)

# ---- joints -----------------------------------------------------------------
J = {}
J['pelvis'] = V(0, 0.01, 1.30)
J['spine'] = V(0, 0.02, 1.47)
J['ribs'] = V(0, 0.01, 1.64)
J['chest'] = V(0, -0.005, 1.92)
J['neck0'] = V(0, 0.0, 2.17)
J['neck1'] = V(0, -0.015, 2.30)
J['neck2'] = V(0, -0.025, 2.40)
for s, sx in (('R', -1), ('L', 1)):
    up = 0.03 if s == 'L' else 0.0                 # its left shoulder rides higher
    J['clav' + s] = V(sx * 0.03, -0.045, 2.165 + up * 0.3)
    J['shoulder' + s] = V(sx * 0.255, 0.0, 2.15 + up)
    J['elbow' + s] = V(sx * 0.33, 0.035, 1.53 + up)
    J['wrist' + s] = V(sx * 0.38, 0.0, 0.835 + up)
    J['hand' + s] = V(sx * 0.39, -0.01, 0.725 + up)
    J['hip' + s] = V(sx * 0.12, 0.0, 1.25)
    J['knee' + s] = V(sx * 0.14, -0.025, 0.73)
    J['ankle' + s] = V(sx * 0.155, 0.035, 0.095)
    J['heel' + s] = V(sx * 0.155, 0.075, 0.035)
    J['ball' + s] = V(sx * 0.17, -0.15, 0.024)

# Hands: long fingers, four bones each, black hooked claws; a thumb.
# They're laid out palm-forward, then turned about the arm so the palm faces
# the thigh (a little back), the way a hanging hand rests. Sculpted that way,
# no pose has to wring the forearm or the wrist to get there.
HAND_TURN = math.radians(100)
def hand_rot(s):
    sx = -1 if s == 'R' else 1
    a = -sx * HAND_TURN
    c, sn = math.cos(a), math.sin(a)
    return lambda v: V(c * v[0] - sn * v[1], sn * v[0] + c * v[1], v[2])
def hand_turned(s, p):
    """turn a point of the hand about the vertical through the hand joint"""
    h = J['hand' + s]
    return h + hand_rot(s)(p - h)
HAND_DORSAL = {s: hand_rot(s)(V(0, 1, 0)) for s in 'RL'}   # back of the hand
FINGERS = {}   # name -> list of joint positions (base .. tip)
def build_fingers():
    for s, sx in (('R', -1), ('L', 1)):
        h = J['hand' + s]
        for k, (ox, oy, ln, spread) in enumerate(((-0.026, -0.012, 0.245, -0.10), (-0.009, -0.016, 0.27, -0.03),
                                                  (0.009, -0.014, 0.26, 0.03), (0.025, -0.008, 0.215, 0.10))):
            base = h + V(sx * (0.008 + ox * 0.55) * -1 if False else sx * 0.0 + ox, oy, -0.045)
            base = h + V(ox * (1 if sx > 0 else 1), oy, -0.045)
            segs = (0.34, 0.27, 0.22, 0.17)
            pts = [base]
            ang = 0.0
            p = base.copy()
            for n, f in enumerate(segs):
                ang += (0.10, 0.18, 0.22, 0.26)[n]          # curling forward (toward -y)
                d = V(spread * 0.35, -math.sin(ang), -math.cos(ang))
                p = p + d / np.linalg.norm(d) * ln * f
                pts.append(p.copy())
            FINGERS[f'f{k}{s}'] = [hand_turned(s, q) for q in pts]
        # thumb: off the inner side of the palm, toward the front
        tb = h + V(-sx * 0.03, -0.024, 0.0)
        pts = [tb]
        p = tb.copy()
        for n, f in enumerate((0.07, 0.06, 0.05)):
            d = V(-sx * 0.07, -0.45 - 0.12 * n, -0.88)
            p = p + d / np.linalg.norm(d) * f
            pts.append(p.copy())
        FINGERS[f't{s}'] = [hand_turned(s, q) for q in pts]
        # toes: long, clawed
        b = J['ball' + s]
        for k, (ox, ln) in enumerate(((-0.042, 0.11), (-0.015, 0.135), (0.013, 0.13), (0.039, 0.11))):
            pts = [b + V(ox, 0.01, 0.0)]
            p = pts[0].copy()
            for n, f in enumerate((0.45, 0.33, 0.22)):
                d = V(ox * 0.6, -1, -0.15 - 0.25 * n)
                p = p + d / np.linalg.norm(d) * ln * f
                pts.append(p.copy())
            FINGERS[f'toe{k}{s}'] = pts
build_fingers()

def mirror_x(p, sx):
    return V(p[0] * sx, p[1], p[2])

# ---- the body sculpt ----------------------------------------------------------
def base():
    # Widths measured row by row on figure A (1 px = 2.36 mm): shoulders 0.64,
    # armpits 0.57, nipples 0.46, the rib ledge 0.41, belly 0.35, hips 0.53.
    S = Sculpt()
    trunk(S)                                                           # one form, pelvis to neck
    for sx in (-1, 1):
        S.ell((sx * 0.075, 0.08, 1.24), (0.085, 0.06, 0.09), k=0.05)    # glutes, wasted
        S.ell((sx * 0.162, -0.03, 1.365), (0.024, 0.045, 0.03), k=0.05)      # hip bones jutting out
        sh = J['shoulderL' if sx > 0 else 'shoulderR']
        S.cap((sx * 0.065, 0.045, 2.2), sh + V(-sx * 0.06, 0.02, -0.01), 0.052, 0.046, k=0.09)  # trapezius
        S.ell(sh + V(sx * 0.008, 0.0, -0.05), (0.058, 0.064, 0.105), k=0.07)                   # deltoid
        S.ell((sx * 0.1, -0.09, 1.99), (0.1, 0.035, 0.07), k=0.07)       # flat pecs
        S.ell((sx * 0.1, 0.105, 1.98), (0.075, 0.03, 0.11), k=0.07)      # shoulder blades
        S.ell((sx * 0.05, 0.08, 1.5), (0.032, 0.035, 0.2), k=0.06)       # spinal erectors
    # Neck: thick, flaring up into the jaw (the head carries the top of it).
    # (stops low: the head carries the neck, and its throat is hollow)
    S.cap(J['neck0'] + V(0, 0.015, -0.03), V(0, 0.02, 2.16), 0.085, 0.08, k=0.05)
    for sx in (-1, 1):                                                 # tendons, jaw to collarbone
        S.cap((sx * 0.065, -0.02, 2.27), (sx * 0.028, -0.075, 2.17), 0.018, 0.016, k=0.025)
    # Arms: long and sinewy, thick forearms, bony elbows and wrists.
    for s, sx in (('R', -1), ('L', 1)):
        S_, E, W = J['shoulder' + s], J['elbow' + s], J['wrist' + s]
        S.cap(S_, E, 0.055, 0.042, k=0.04)
        S.ell(S_ + (E - S_) * 0.45 + V(0, -0.028, 0), (0.042, 0.036, 0.14), k=0.035)  # biceps
        S.ell(S_ + (E - S_) * 0.5 + V(0, 0.028, 0), (0.044, 0.04, 0.16), k=0.035)     # triceps
        S.ball(E + V(0, 0.03, 0), 0.032, k=0.025)                                       # elbow point
        S.cap(E, E + (W - E) * 0.4, 0.048, 0.042, k=0.03)
        S.cap(E + (W - E) * 0.4, W + V(0, 0, 0.06), 0.042, 0.029, k=0.035)
        S.cap(E + V(sx * 0.014, 0.028, 0), W + V(sx * 0.017, 0.016, 0), 0.012, 0.01, k=0.018)   # ulna ridge
        S.ell(E + (W - E) * 0.22 + V(-sx * 0.012, -0.024, 0), (0.04, 0.033, 0.13), k=0.035)    # forearm flexors
        S.cap(W + V(0, 0, 0.07), W + V(0, 0, -0.01), 0.029, 0.028, k=0.025)
        # Legs: long shins, big knees.
        H, K, A = J['hip' + s], J['knee' + s], J['ankle' + s]
        S.cap(H + V(0, 0, 0.04), K, 0.092, 0.062, k=0.06)
        S.ell(H + (K - H) * 0.45 + V(sx * 0.014, -0.032, 0), (0.066, 0.055, 0.2), k=0.045)  # quads
        S.ell(H + (K - H) * 0.5 + V(0, 0.038, 0), (0.055, 0.052, 0.19), k=0.045)            # hamstrings
        S.ball(K + V(0, 0.0, 0.01), 0.06, k=0.035)
        S.ball(K + V(0, -0.048, 0.02), 0.032, k=0.025)                                      # kneecap
        S.cap(K, A, 0.054, 0.032, k=0.035)
        S.ell(K + (A - K) * 0.24 + V(0, 0.042, 0), (0.052, 0.048, 0.15), k=0.045)          # calf
        S.cap(K + V(0, -0.045, -0.03), A + V(0, -0.027, 0.03), 0.015, 0.012, k=0.022)      # shin bone
        S.ball(A, 0.036, k=0.025)
    return S

# The trunk is lofted from measured sections (z, half width, front y, back y)
# so it flows: ribcage, the ledge, a stomach caved in to the spine, the pelvis.
TRUNK = np.array([
    (1.10, 0.140, -0.060, 0.095),
    (1.20, 0.168, -0.080, 0.112),
    (1.30, 0.170, -0.080, 0.112),
    (1.38, 0.150, -0.060, 0.102),
    (1.45, 0.128, -0.032, 0.094),
    (1.52, 0.130, -0.030, 0.094),
    (1.58, 0.150, -0.055, 0.100),
    (1.64, 0.188, -0.104, 0.110),
    (1.72, 0.206, -0.124, 0.116),
    (1.85, 0.214, -0.130, 0.122),
    (1.98, 0.214, -0.126, 0.126),
    (2.08, 0.198, -0.110, 0.124),
    (2.16, 0.165, -0.080, 0.110),
    (2.21, 0.125, -0.062, 0.102),
    (2.26, 0.095, -0.055, 0.095),
])
def _catmull(T, step=0.004):
    zs = np.arange(T[0, 0], T[-1, 0] + 1e-9, step)
    out = np.zeros((len(zs), T.shape[1])); out[:, 0] = zs
    n = len(T)
    for c in range(1, T.shape[1]):
        for j, z in enumerate(zs):
            i = min(max(np.searchsorted(T[:, 0], z) - 1, 0), n - 2)
            t = (z - T[i, 0]) / (T[i + 1, 0] - T[i, 0])
            p0, p1, p2, p3 = T[max(i - 1, 0), c], T[i, c], T[i + 1, c], T[min(i + 2, n - 1), c]
            out[j, c] = 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
    return out

def trunk(S):
    T = _catmull(TRUNK)
    def fn(P):
        z = P[:, 2]
        hx = np.interp(z, T[:, 0], T[:, 1])
        # the rib ledge arches: the stomach caves in highest under the breastbone
        lift = 0.075 * np.clip(1 - (P[:, 0] / 0.17) ** 2, 0, 1) * np.clip((1.86 - z) / 0.12, 0, 1)
        yf = np.interp(z - lift, T[:, 0], T[:, 2])
        yb = np.interp(z, T[:, 0], T[:, 3])
        cy, hy = (yf + yb) / 2, (yb - yf) / 2
        qx, qy = P[:, 0] / hx, (P[:, 1] - cy) / hy
        k0 = np.sqrt(qx * qx + qy * qy)
        k1 = np.sqrt((qx / hx) ** 2 + (qy / hy) ** 2)
        d = k0 * (k0 - 1) / np.maximum(k1, 1e-9)
        cap = np.maximum(T[0, 0] + 0.03 - z, z - T[-1, 0] + 0.03)
        return np.maximum(d, cap)
    S.custom(fn, (-0.25, -0.16, T[0, 0]), (0.25, 0.16, T[-1, 0]))

def spine(S, ref):
    for i in range(26):
        z = 1.28 + i * 0.036
        p = ref.hit(V(0, 0.0, z), V(0, 1, 0))
        if p is not None:
            S.ball(p + V(0, -0.009, 0), 0.0135, k=0.012)

def radial(S, p, d, maxd=0.4):
    """surface point outward from p along d"""
    return S.hit(p, d, maxd)

def ribcage_ribs(S, surf_S):
    """Ribs only, showing through on the flanks over a caved stomach (more of
    them than there should be): each sweeps down from the side toward the
    front and fades into the chest before the middle."""
    c = V(0, 0.0, 0)
    for side in (-1, 1):
        for k in range(8):
            zs = 1.97 - k * 0.04                     # height at the side
            pts, rad = [], []
            for i in range(14):
                f = i / 13
                ang = math.radians(118 - f * 70)    # from the flank round toward the front
                z = zs - 0.13 * f ** 1.2
                d = V(side * math.sin(ang), -math.cos(ang), 0)
                hp = surf_S.hit(V(0, 0.0, z), d, 0.35)
                if hp is None or abs(hp[0]) > 0.21:
                    continue
                w = math.sin(math.pi * min(1, f * 1.15)) ** 0.6
                w *= 1.0 - 0.6 * max(0, (zs - 1.8) / 0.17)         # the top ones hide under the pecs
                pts.append(hp - d * 0.0045)
                rad.append(0.002 + 0.0058 * w)
            if len(pts) > 3:
                S.chain(pts, rad, k=0.016)

def seams_and_wounds(S, surf_S):
    """the scratches on the legs (sheet 4): three gashes on its right thigh,
    a ladder of slashes down its left leg; each wraps round the leg"""
    def slash(H, K, f, sx, a0, a1, dz, r):
        c0 = H + (K - H) * f
        ax = (K - H) / np.linalg.norm(K - H)
        pts = []
        for i in range(9):
            t = i / 8
            ang = math.radians(a0 + (a1 - a0) * t)
            d = V(sx * math.cos(ang), -math.sin(ang), 0)
            d = d - ax * d.dot(ax)
            p = surf_S.hit(c0 + ax * dz * (t - 0.5) * -1, d, 0.2)
            if p is not None:
                pts.append(p - d / np.linalg.norm(d) * 0.0012)
        if len(pts) > 3:
            rr = [r * (0.4 + 0.6 * math.sin(math.pi * j / (len(pts) - 1))) for j in range(len(pts))]
            S.chain(pts, rr, k=0.002, sub=True)
    for k, f in enumerate((0.55, 0.66, 0.78)):
        slash(J['hipR'], J['kneeR'], f, -1, 30 + 6 * k, 120, 0.05, 0.0062)
    for k in range(7):
        f = 0.3 + k * 0.1
        slash(J['hipL'], J['kneeL'], f, 1, -10, 70, 0.04, 0.0036)
    for k in range(4):
        slash(J['kneeL'], J['ankleL'], 0.15 + k * 0.12, 1, -20, 50, 0.035, 0.0034)

def nipples(S, surf_S):
    for sx in (-1, 1):
        p = surf_S.hit(V(sx * 0.152, -0.4, 1.905), V(0, 1, 0))
        S.ball(p + V(0, 0.002, 0), 0.0075, k=0.006)

def extremities(S):
    """hands and feet, in the same sculpt so there are no seams"""
    for s, sx in (('R', -1), ('L', 1)):
        W, Hn = J['wrist' + s], J['hand' + s]
        R = hand_rot(s)                                    # the hand is turned palm-in
        pc = (W + Hn) / 2 + R(V(0, -0.004, -0.028))
        S.ell(pc, (0.019, 0.039, 0.056), k=0.025)                                      # palm (turned ~90°)
        S.ball(W + R(V(sx * 0.018, 0.013, 0.0)), 0.012, k=0.012)                       # wrist knob
        for k in range(4):
            pts = FINGERS[f'f{k}{s}']
            S.chain([pc + R(V(0, 0.002, 0.01)), pts[0]], [0.011, 0.0135], k=0.012)      # metacarpals
            S.chain(pts, [0.0135, 0.0118, 0.0104, 0.009, 0.0072], k=0.006)
            for n in range(1, len(pts) - 1):
                S.ball(pts[n] + R(V(0, 0.0035, 0)), (0.0118, 0.0104, 0.009)[n - 1] * 1.08, k=0.006)   # knuckles
        pts = FINGERS[f't{s}']
        S.chain([pc + R(V(-sx * 0.025, -0.006, 0.02))] + pts, [0.014, 0.0125, 0.011, 0.0092, 0.0075], k=0.014)
        A, Hl, B = J['ankle' + s], J['heel' + s], J['ball' + s]
        S.ball(Hl, 0.034, k=0.03)
        S.cap(A, B, 0.038, 0.03, k=0.03)
        S.ell((Hl + B) / 2 + V(0, 0, -0.01), (0.05, 0.125, 0.022), k=0.035)
        for sg in (-1, 1):
            S.ball(A + V(sg * 0.03, 0, 0.008), 0.013, k=0.014)                          # ankle knobs
        for k in range(4):
            pts = FINGERS[f'toe{k}{s}']
            S.chain([A + (B - A) * 0.45, pts[0]], [0.008, 0.012], k=0.014)               # tendons over the foot
            S.chain(pts, [0.0145, 0.0125, 0.0105, 0.0085], k=0.006)
            for n in range(1, len(pts) - 1):
                S.ball(pts[n] + V(0, 0, 0.003), (0.0125, 0.0105)[n - 1] * 1.08, k=0.006)

def sculpt():
    S = base()
    extremities(S)
    ref = base()
    spine(S, ref)
    ribcage_ribs(S, ref)
    seams_and_wounds(S, ref)
    nipples(S, ref)
    return S

def hands_feet():
    return {}

# ---- parts, for skin weights: which body part owns each bit of skin --------
def parts():
    P = {}
    T = Sculpt()
    trunk(T)
    for sx in (-1, 1):
        T.ell((sx * 0.075, 0.075, 1.24), (0.085, 0.065, 0.09), k=0.035)
        sh = J['shoulderL' if sx > 0 else 'shoulderR']
        T.cap((sx * 0.05, 0.03, 2.26), sh + V(-sx * 0.07, 0.02, -0.01), 0.055, 0.045, k=0.05)
        T.ell((sx * 0.11, -0.085, 2.0), (0.11, 0.04, 0.075), k=0.05)
    T.cap(J['neck0'], J['neck2'] + V(0, 0, 0.1), 0.085, 0.08, k=0.05)
    P['torso'] = T
    for s, sx in (('R', -1), ('L', 1)):
        A = Sculpt()
        A.ell(J['shoulder' + s] + V(sx * 0.008, 0, -0.05), (0.06, 0.066, 0.105))
        A.cap(J['shoulder' + s], J['elbow' + s], 0.055, 0.045)
        A.cap(J['elbow' + s], J['wrist' + s], 0.048, 0.03)
        A.cap(J['wrist' + s], J['hand' + s], 0.03, 0.035)
        for k in range(4):
            A.chain(FINGERS[f'f{k}{s}'], [0.014] * 5)
        A.chain(FINGERS[f't{s}'], [0.013] * 4)
        P['arm' + s] = A
        L = Sculpt()
        L.cap(J['hip' + s] + V(0, 0, 0.02), J['knee' + s], 0.09, 0.062)
        L.cap(J['knee' + s], J['ankle' + s], 0.058, 0.035)
        L.cap(J['ankle' + s], J['ball' + s], 0.04, 0.03)
        L.ball(J['heel' + s], 0.035)
        for k in range(4):
            L.chain(FINGERS[f'toe{k}{s}'], [0.015] * 4)
        P['leg' + s] = L
    return P
