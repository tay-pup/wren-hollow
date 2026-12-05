# Head B (sheet 3, and the head on sheet 4), head-local metres:
# origin at eye level on the centre line, x = its left, y = back, z = up.
# Measured off the sheet: crown +0.167, bottom of the teeth -0.105, cranium
# 0.236 wide, teeth window 0.114 x 0.052, the grin cut runs to the ears.
import math
import numpy as np
from sdf import Sculpt

# Eyes: two stacked on its right (-x, the viewer's left), one on its left.
EYE_XZ = [(-0.048, 0.050), (-0.060, -0.014), (0.064, 0.010)]
EYE_R = 0.0105
WIN_X, WIN_TOP, WIN_BOT = 0.057, -0.053, -0.105    # the lipless teeth window
BITE_Z = -0.079                                       # where the rows meet
GRIN_END = {-1: (-0.121, -0.012), 1: (0.116, -0.026)}  # the cut ends under the ears
JAW_CREASE = -0.140
EAR_AT = {-1: np.array((-0.112, 0.026, -0.058)), 1: np.array((0.110, 0.026, -0.070))}
HORN_AT = {-1: (-0.080, 0.130), 1: (0.084, 0.128)}

def base():
    S = Sculpt()
    S.ell((0, 0.012, 0.045), (0.118, 0.126, 0.122))                       # cranium
    S.ell((0, -0.004, -0.050), (0.121, 0.108, 0.090), k=0.03)             # face
    S.ell((0, 0.008, -0.122), (0.112, 0.099, 0.074), k=0.03)              # jowls
    S.cap((0, 0.02, -0.13), (0, 0.035, -0.29), 0.092, 0.066, k=0.035)     # the wide neck
    S.ell((0, -0.094, 0.080), (0.072, 0.016, 0.016), k=0.03)              # brow
    for sg in (-1, 1):
        S.ball((sg * 0.071, -0.096, -0.004), 0.021, k=0.025)               # cheekbones
        S.ball((sg * 0.125, -0.02, 0.068), 0.026, k=0.02, sub=True)        # temples
        S.ell(EAR_AT[sg] + (-sg * 0.004, 0, 0), (0.022, 0.03, 0.042), k=0.018)   # ear roots
    return S

class Surface:
    """front surface lookups on a sculpt (ray-marched along +y)"""
    def __init__(self, S):
        self.S = S
        self.ys = np.linspace(-0.25, 0.12, 1480)

    def y(self, x, z):
        P = np.stack([np.full_like(self.ys, x), self.ys, np.full_like(self.ys, z)], -1)
        d = self.S.eval(P)
        i = int(np.argmax(d < 0))
        if d[i] >= 0:
            return 0.0
        a, b = d[i - 1], d[i]
        return float(self.ys[i - 1] + (self.ys[i] - self.ys[i - 1]) * a / (a - b))

    def side_x(self, sg, y, z):
        xs = np.linspace(sg * 0.25, 0, 1000)
        P = np.stack([xs, np.full_like(xs, y), np.full_like(xs, z)], -1)
        d = self.S.eval(P)
        i = int(np.argmax(d < 0))
        return float(xs[i])

def grin_curve(sg, n=18):
    """the grin cut: from the window corner at the bite line, curling up to the ear"""
    ax, az = sg * (WIN_X - 0.004), BITE_Z + 0.004
    bx, bz = GRIN_END[sg]
    out = []
    for i in range(n + 1):
        t = i / n
        out.append((ax + (bx - ax) * t, az + (bz - az) * t ** 1.7))
    return out

def skull_seam(n=30):
    """crown to the bridge of the nose, wandering a little, right of centre"""
    out = []
    for i in range(n + 1):
        t = i / n
        z = 0.168 - t * 0.17
        x = 0.010 - 0.012 * t + 0.003 * math.sin(t * 9)
        out.append((x, z))
    return out

def neck_seam(sg, n=20):
    """from under the teeth window down the throat (the drips feed them)"""
    out = []
    for i in range(n + 1):
        t = i / n
        out.append((sg * (0.030 + 0.006 * t) + 0.002 * math.sin(t * 7 + sg), WIN_BOT - 0.004 - t * 0.21))
    return out

def arch(z, yfront, n=16, half=0.074):
    pts = []
    for i in range(n + 1):
        u = -1 + 2 * i / n
        pts.append((u * half, yfront + 0.085 * abs(u) ** 2.2, z))
    return pts

def sculpt():
    S = base()
    surf = Surface(S)                       # measure the bare head first
    fy = surf.y
    # Eye sockets: deep, with swollen bags and a fold above.
    for x, z in EYE_XZ:
        y = fy(x, z)
        S.ell((x, y + 0.010, z), (0.019, 0.017, 0.017), k=0.012, sub=True)
        S.ell((x + 0.002, y + 0.007, z - 0.027), (0.022, 0.009, 0.008), k=0.01)        # bag
        S.ell((x, y + 0.006, z - 0.038), (0.02, 0.004, 0.004), k=0.006, sub=True)      # wrinkle under it
        S.ell((x - 0.002, y + 0.007, z + 0.024), (0.02, 0.008, 0.006), k=0.01)        # lid fold
    # Nose: two slanted slits, no nose.
    for sg in (-1, 1):
        x0, z0 = sg * 0.012, -0.018
        y = fy(x0, z0)
        S.cap((x0 - sg * 0.004, y + 0.003, z0 + 0.011), (x0 + sg * 0.006, y + 0.003, z0 - 0.011), 0.0042, 0.0034, k=0.003, sub=True)
        S.cap((x0 - sg * 0.004, y + 0.012, z0 + 0.008), (x0 + sg * 0.006, y + 0.012, z0 - 0.008), 0.006, k=0.004, sub=True)
    # The lipless mouth: a window through the face onto the teeth and gums.
    ym = fy(0, BITE_Z)
    S.box((0, ym + 0.012, (WIN_TOP + WIN_BOT) / 2), (WIN_X - 0.008, 0.02, (WIN_TOP - WIN_BOT) / 2 - 0.007), 0.007, k=0.003, sub=True)
    # Inside: the mouth, palate, throat; gums in the window; the tongue.
    S.ell((0, ym + 0.05, BITE_Z), (0.072, 0.05, 0.034), k=0.012, sub=True)
    # Behind the whole lower face: a hollow, so the face can tear open in three
    # flaps (its left cheek, its right cheek, the chin) onto a raw inside and
    # an open throat.
    hollow(S)
    S.cap((0, ym + 0.05, BITE_Z - 0.015), (0, 0.035, -0.215), 0.034, 0.024, k=0.014, sub=True)   # the throat
    yg = ym + 0.009
    for z in (WIN_TOP + 0.004, WIN_BOT - 0.004):
        S.chain(arch(z, yg), [0.0105] * 17, k=0.006)
    S.ell((0, ym + 0.052, BITE_Z - 0.021), (0.036, 0.042, 0.011), k=0.006)    # tongue
    # The grin cut, each side: a slit into the cheek that opens into the mouth.
    for sg in (-1, 1):
        g = grin_curve(sg)
        ys = [fy(x, z) for x, z in g]
        S.chain([(x, y, z) for (x, z), y in zip(g, ys)], [0.0017] * len(g), k=0.0015, sub=True)
    tears(S, surf)
    # The skull seam: a sewn groove from the crown to the nose.
    pts = skull_pts(S)
    S.chain(pts, [0.0022] * len(pts), k=0.002, sub=True)
    # The neck seams and the jaw crease.
    for sg in (-1, 1):
        ns = neck_seam(sg)
        S.chain([(x, fy(x, z), z) for x, z in ns], [0.0024] * len(ns), k=0.002, sub=True)
    ears(S)
    global YM
    YM = ym
    return S, surf

YM = -0.1
FLAP_SKIN = 0.016          # how thick the flaps are
HOLLOW_BOT = -0.2

def split_x(z):
    """where the chin flap parts from a cheek flap (the neck seams), |x|"""
    t = np.clip((WIN_BOT - 0.004 - z) / 0.21, 0, 1)
    return 0.030 + 0.006 * t

def grin_z(x):
    """grin cut height at x (both sides); the bite line between them"""
    x = np.asarray(x, float)
    out = np.full(x.shape, BITE_Z + 0.004)
    for sg in (-1, 1):
        g = np.array(grin_curve(sg, n=60))
        o = np.argsort(g[:, 0])
        m = (np.sign(x) == sg) & (np.abs(x) > WIN_X - 0.004)
        out[m] = np.interp(x[m], g[o, 0], g[o, 1])
    return out

def hinge_x(sg):
    return abs(GRIN_END[sg][0]) - 0.01

def jaw_z(x):
    """the lower tear of each cheek flap: under the jaw, rising to the hinge below the ear"""
    x = np.asarray(x, float)
    ax = np.abs(x)
    xe = np.where(x < 0, hinge_x(-1), hinge_x(1))
    ze = np.where(x < 0, GRIN_END[-1][1], GRIN_END[1][1]) - 0.035
    t = np.clip((ax - 0.03) / (xe - 0.03), 0, 1)
    return JAW_CREASE + (ze - JAW_CREASE) * t ** 1.6

def hollow(S):
    B = base()
    xmax = {-1: abs(GRIN_END[-1][0]) - 0.012, 1: abs(GRIN_END[1][0]) - 0.012}
    def fn(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        xm = np.where(x < 0, xmax[-1], xmax[1])
        # Under the cheek flaps the hollow cups down below the jaw cut into the
        # throat, so a lifted flap shows a thin torn rim over a raw pit, not a
        # flat shelf of solid neck.
        bot = np.where(np.abs(x) < split_x(z) + 0.004, HOLLOW_BOT, np.maximum(jaw_z(x) - 0.05, HOLLOW_BOT - 0.02))
        region = np.maximum.reduce([z - (grin_z(x) - 0.0005), bot - z, np.abs(x) - xm, y - 0.035])
        return np.maximum(B.eval(P) + FLAP_SKIN, region)
    S.custom(fn, (-0.125, -0.2, HOLLOW_BOT - 0.03), (0.125, 0.04, -0.01), k=0.006, sub=True)

CUT_HALF = 0.0015      # half-width of the tear cuts: as thin as the mesh allows,
                       # so the face closes to hairline scars (build.py sets it)

def tears(S, surf):
    """the tear lines, cut clean through the flaps into the hollow: the grin
    cut on each side, and the two lines down the chin"""
    zz = np.linspace(HOLLOW_BOT, BITE_Z + 0.01, 40)
    for sg in (-1, 1):
        g = np.array(grin_curve(sg, n=40))
        o = np.argsort(g[:, 0])
        gy = np.array([surf.y(x, z) for x, z in g])
        lo_x, hi_x = WIN_X - 0.006, abs(GRIN_END[sg][0]) - 0.006
        def grin_fn(P, sg=sg, g=g, o=o, gy=gy, lo_x=lo_x, hi_x=hi_x):
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            ax = x * sg
            gz = np.interp(x, g[o, 0], g[o, 1])
            yf = np.interp(x, g[o, 0], gy[o])
            return np.maximum.reduce([np.abs(z - gz) - CUT_HALF, lo_x - ax, ax - hi_x, y - np.minimum(yf + 0.05, 0.03)])
        S.custom(grin_fn, (min(sg * lo_x, sg * hi_x) - 0.01, -0.2, -0.13), (max(sg * lo_x, sg * hi_x) + 0.01, 0.06, 0.0), k=0.001, sub=True)
        cy = np.array([surf.y(sg * split_x(z), z) for z in zz])
        def chin_fn(P, sg=sg, cy=cy):
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            yf = np.interp(z, zz, cy)
            return np.maximum.reduce([np.abs(x - sg * split_x(z)) - CUT_HALF, HOLLOW_BOT + 0.004 - z, z - (BITE_Z - 0.002),
                                      y - np.minimum(yf + 0.05, 0.03)])
        xs_ = np.linspace(sg * 0.026, sg * (hinge_x(sg) - 0.004), 30)
        o2 = np.argsort(xs_)
        jy = np.array([surf.y(x, float(jaw_z(np.array([x]))[0])) for x in xs_])
        def jaw_fn(P, sg=sg, xs_=xs_, o2=o2, jy=jy):
            x, y, z = P[:, 0], P[:, 1], P[:, 2]
            ax = x * sg
            yf = np.interp(x, xs_[o2], jy[o2])
            return np.maximum.reduce([np.abs(z - jaw_z(x)) - CUT_HALF, split_x(z) - 0.002 - ax, ax - (hinge_x(sg) - 0.004),
                                      y - np.minimum(yf + 0.05, 0.03)])
        S.custom(jaw_fn, (min(sg * 0.02, sg * 0.12) - 0.01, -0.2, JAW_CREASE - 0.01), (max(sg * 0.02, sg * 0.12) + 0.01, 0.06, -0.03), k=0.001, sub=True)
        S.custom(chin_fn, (sg * 0.033 - 0.012, -0.2, HOLLOW_BOT - 0.01), (sg * 0.033 + 0.012, 0.05, BITE_Z + 0.01), k=0.001, sub=True)

def inner_teeth(S):
    """small teeth set in the raw inside: rows on the inner faces of the three
    flaps (pointing back into the hollow) and a ring round the throat.
    -> list of (root, direction, length, which: 'jaw' / 'flapR' / 'flapL' / 'head')"""
    out = []
    rng = np.random.default_rng(31)
    surf = Surface(S)
    for z in np.linspace(BITE_Z - 0.02, HOLLOW_BOT + 0.02, 6):
        for x in np.linspace(-0.1, 0.1, 15):
            if abs(abs(x) - split_x(z)) < 0.007 or z > grin_z(np.array([x]))[0] - 0.008:
                continue
            yf = surf.y(x, z)
            if yf == 0.0:
                continue
            o = np.array((x, yf + FLAP_SKIN + 0.012, z))
            if S.eval(o[None])[0] <= 0.001:                # must start in the hollow
                continue
            p = S.hit(o, (0, -1, 0), 0.05)                 # the inner face of the flap
            if p is None:
                continue
            d = np.array((rng.uniform(-0.2, 0.2), 1.0, rng.uniform(-0.3, 0.1)))
            which = 'jaw' if abs(x) < split_x(z) else ('flapL' if x > 0 else 'flapR')
            out.append((p - np.array((0, 0.002, 0)), d / np.linalg.norm(d), rng.uniform(0.006, 0.011), which))
    for i in range(16):                                   # round the throat
        a = 2 * math.pi * i / 16
        a0, a1 = np.array((0, YM + 0.05, BITE_Z - 0.015)), np.array((0, 0.035, -0.215))
        c = a0 + (a1 - a0) * 0.3
        d = np.array((math.cos(a), math.sin(a) * 0.6, 0.0)); d /= np.linalg.norm(d)
        p = S.hit(c, d, 0.08)
        if p is not None:
            dd = -d + np.array((0, 0, -0.6)); dd /= np.linalg.norm(dd)
            out.append((p + d * 0.002, dd, rng.uniform(0.007, 0.012), 'head'))
    return out

CRAN_CENTER = np.array((0, 0.012, 0.03))

def skull_pts(S, inset=0.0):
    """the skull seam on the surface: crown down to the bridge of the nose"""
    out = []
    for x, z in skull_seam():
        d = np.array((x, -0.25 * max(0, (0.13 - z)) / 0.13 - 0.02, z)) - CRAN_CENTER
        p = S.hit(CRAN_CENTER, d, 0.3)
        if p is not None:
            out.append(p - d / np.linalg.norm(d) * inset)
    return out

def ear_frame(sg):
    n = np.array((sg * 0.42, -0.9, 0.1)); n /= np.linalg.norm(n)
    a = np.array((0, 0, 1.0)); a = a - n * a.dot(n); a /= np.linalg.norm(a)
    b = np.cross(n, a)
    if b[0] * sg < 0:
        b = -b
    c = EAR_AT[sg] + np.array((sg * 0.036, 0.004, 0.006))
    return c, b, n, a

def ears(S):
    """Big flared ears, cupped forward (sheet 3B): a rolled rim, a deep bowl,
    a ridge inside, a heavy lobe."""
    for sg in (-1, 1):
        c, b, n, a = ear_frame(sg)
        sc = 1.0 if sg < 0 else 0.92
        R = np.stack([b, n, a])
        S.ell(c, (0.04 * sc, 0.0065, 0.06 * sc), k=0.01, rot=R)                 # the plate
        rim = []
        for i in range(26):
            ph = math.radians(215 - i * 11.5)                                     # inner-low, over the top, down the outside
            rim.append(c + b * 0.038 * sc * math.cos(ph) + a * 0.057 * sc * math.sin(ph) - n * 0.002)
        S.chain(rim, [0.0035 + 0.0025 * math.sin(math.pi * i / 25) for i in range(26)], k=0.006)
        S.ell(c - n * 0.006 - b * 0.004 * sc + a * 0.004, (0.024 * sc, 0.0075, 0.034 * sc), k=0.006, sub=True, rot=R)   # bowl
        ridge = []
        for i in range(12):
            ph = math.radians(150 - i * 14)
            ridge.append(c + b * 0.022 * sc * math.cos(ph) + a * 0.03 * sc * math.sin(ph) - n * 0.003)
        S.chain(ridge, [0.003] * 12, k=0.005)
        S.ball(c - a * 0.048 * sc + b * 0.006, 0.012 * sc, k=0.01)                # lobe
        S.cap(c - b * 0.025, EAR_AT[sg] - np.array((sg * 0.01, 0, 0)), 0.016, 0.02, k=0.02)   # root

def horn_base(S, sg):
    x, z = HORN_AT[sg]
    d = np.array((x, -0.01, z)) - CRAN_CENTER
    p = S.hit(CRAN_CENTER, d, 0.3)
    return p, d / np.linalg.norm(d)
