# Signed-distance sculpting: a list of shapes, each smoothly added to or
# carved from the surface with its own blend radius, meshed with surface
# nets on a narrow band and projected exactly onto the surface.
# Pure numpy (ships with Blender). Units: metres.
import numpy as np

def _len(v):
    return np.sqrt((v * v).sum(-1))

def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)

def smax(a, b, k):
    return -smin(-a, -b, k)

def frame_from(z_axis, x_hint=(1, 0, 0)):
    z = np.asarray(z_axis, float); z /= np.linalg.norm(z)
    x = np.asarray(x_hint, float); x = x - z * x.dot(z)
    if np.linalg.norm(x) < 1e-6:
        x = np.cross(z, (0, 1, 0))
    x /= np.linalg.norm(x)
    y = np.cross(z, x)
    return np.stack([x, y, z])          # rows: local axes in world

class Shape:
    def __init__(self, fn, lo, hi, k, mode):
        self.fn, self.lo, self.hi, self.k, self.mode = fn, np.asarray(lo, float), np.asarray(hi, float), k, mode

class Sculpt:
    def __init__(self):
        self.ops = []

    def _add(self, fn, lo, hi, k, mode):
        self.ops.append(Shape(fn, lo, hi, k, mode))

    # ---- primitives -------------------------------------------------------
    def ell(self, c, half, k=0.0, sub=False, rot=None):
        c, h = np.asarray(c, float), np.asarray(half, float)
        R = rot if rot is not None else np.eye(3)
        def fn(P):
            q = (P - c) @ R.T
            k0 = _len(q / h)
            k1 = _len(q / (h * h))
            return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
        m = h.max() + k
        self._add(fn, c - m, c + m, k, 'sub' if sub else 'add')

    def ball(self, c, r, k=0.0, sub=False):
        c = np.asarray(c, float)
        self._add(lambda P: _len(P - c) - r, c - r - k, c + r + k, k, 'sub' if sub else 'add')

    def cap(self, a, b, r0, r1=None, k=0.0, sub=False):
        a, b = np.asarray(a, float), np.asarray(b, float)
        r1 = r0 if r1 is None else r1
        ab = b - a
        L2 = max(ab.dot(ab), 1e-12)
        def fn(P):
            t = np.clip(((P - a) @ ab) / L2, 0, 1)
            q = P - (a + t[:, None] * ab)
            return _len(q) - (r0 + (r1 - r0) * t)
        m = max(r0, r1) + k
        self._add(fn, np.minimum(a, b) - m, np.maximum(a, b) + m, k, 'sub' if sub else 'add')

    def chain(self, pts, radii, k=0.0, sub=False, kj=None):
        """one smooth tapered tube through pts (no beads at the joints)"""
        A = np.asarray(pts, float)
        R = np.asarray(radii, float)
        segs = [(A[i], A[i + 1], R[i], R[i + 1]) for i in range(len(A) - 1)]
        def fn(P):
            d = np.full(len(P), 1e9)
            for a, b, r0, r1 in segs:
                ab = b - a
                L2 = max(ab.dot(ab), 1e-12)
                t = np.clip(((P - a) @ ab) / L2, 0, 1)
                q = P - (a + t[:, None] * ab)
                d = np.minimum(d, _len(q) - (r0 + (r1 - r0) * t))
            return d
        m = R.max() + k
        self._add(fn, A.min(0) - m, A.max(0) + m, k, 'sub' if sub else 'add')

    def box(self, c, half, r, k=0.0, sub=False, rot=None):
        c, h = np.asarray(c, float), np.asarray(half, float)
        R = rot if rot is not None else np.eye(3)
        def fn(P):
            q = np.abs((P - c) @ R.T) - h
            return _len(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r
        m = _len(h) + r + k
        self._add(fn, c - m, c + m, k, 'sub' if sub else 'add')

    def custom(self, fn, lo, hi, k=0.0, sub=False):
        self._add(fn, lo, hi, k, 'sub' if sub else 'add')

    # ---- evaluation -------------------------------------------------------
    def eval(self, P):
        d = np.full(len(P), 1.0)
        for s in self.ops:
            m = s.k + 0.002
            inside = np.all((P >= s.lo - m) & (P <= s.hi + m), axis=1)
            if not inside.any():
                continue
            idx = np.nonzero(inside)[0]
            di = s.fn(P[idx])
            if s.mode == 'add':
                d[idx] = smin(d[idx], di, s.k)
            else:
                d[idx] = smax(d[idx], -di, s.k)
        return d

    def hit(self, origin, direction, maxd=0.5, n=600):
        """first surface point marching from origin along direction (from outside in or inside out)"""
        o = np.asarray(origin, float)
        dv = np.asarray(direction, float); dv = dv / np.linalg.norm(dv)
        ts = np.linspace(0, maxd, n)
        d = self.eval(o + ts[:, None] * dv)
        s0 = d[0] < 0
        ch = np.nonzero((d < 0) != s0)[0]
        if len(ch) == 0:
            return None
        i = ch[0]
        a, b = d[i - 1], d[i]
        t = ts[i - 1] + (ts[i] - ts[i - 1]) * a / (a - b)
        return o + t * dv

    def bounds(self):
        lo = np.min([s.lo for s in self.ops if s.mode == 'add'], axis=0)
        hi = np.max([s.hi for s in self.ops if s.mode == 'add'], axis=0)
        return lo, hi

    def grad(self, P, e=2e-4):
        g = np.zeros_like(P)
        for i in range(3):
            o = np.zeros(3); o[i] = e
            g[:, i] = (self.eval(P + o) - self.eval(P - o)) / (2 * e)
        return g

    def mesh(self, h, lo=None, hi=None, project=2):
        """surface nets at cell size h -> (verts Nx3, quads Mx4)"""
        blo, bhi = self.bounds()
        lo = blo - 3 * h if lo is None else np.asarray(lo, float)
        hi = bhi + 3 * h if hi is None else np.asarray(hi, float)
        n = np.ceil((hi - lo) / h).astype(int) + 1
        # Narrow band: evaluate a coarse grid, then only fine points near it.
        C = 6
        nc = n // C + 2
        gc = np.stack(np.meshgrid(*[lo[i] + np.arange(nc[i]) * h * C for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
        dc = self.eval(gc).reshape(nc)
        f = np.empty(n, np.float32)
        # coarse value everywhere (sign is what matters away from the band)
        ix = [np.minimum(np.round(np.arange(n[i]) / C).astype(int), nc[i] - 1) for i in range(3)]
        f[:] = dc[np.ix_(ix[0], ix[1], ix[2])]
        band = np.abs(f) < h * C * 1.9
        idx = np.nonzero(band)
        P = np.stack([lo[i] + idx[i] * h for i in range(3)], -1)
        CH = 2_000_000
        for s in range(0, len(P), CH):
            f[idx[0][s:s + CH], idx[1][s:s + CH], idx[2][s:s + CH]] = self.eval(P[s:s + CH])
        verts, quads = surface_nets(f, lo, h)
        for _ in range(project):          # Newton steps onto the true surface
            d = self.eval(verts)
            g = self.grad(verts)
            g2 = np.maximum((g * g).sum(-1), 1e-9)
            step = (d / g2)[:, None] * g
            sl = _len(step)
            step *= np.minimum(1, h / np.maximum(sl, 1e-12))[:, None]
            verts = verts - step
        return verts, quads

def surface_nets(f, lo, h):
    nx, ny, nz = f.shape
    s = f < 0
    # cells with a sign change
    c000 = s[:-1, :-1, :-1]
    allsame = np.ones_like(c000)
    anyin = np.zeros_like(c000)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                v = s[dx:nx - 1 + dx, dy:ny - 1 + dy, dz:nz - 1 + dz]
                allsame &= (v == c000)
                anyin |= v
    active = ~allsame
    cid = -np.ones(active.shape, np.int64)
    ac = np.nonzero(active)
    cid[ac] = np.arange(len(ac[0]))
    nv = len(ac[0])
    acc = np.zeros((nv, 3))
    cnt = np.zeros(nv)
    quads = []
    for axis in range(3):
        sl0 = [slice(None)] * 3
        sl1 = [slice(None)] * 3
        sl0[axis] = slice(0, -1)
        sl1[axis] = slice(1, None)
        f0, f1 = f[tuple(sl0)], f[tuple(sl1)]
        e = np.nonzero((f0 < 0) != (f1 < 0))
        a, b = f0[e], f1[e]
        t = a / (a - b)
        pos = np.stack(e, -1).astype(float)
        pos[:, axis] += t
        pos = lo + pos * h
        # the 4 cells around this edge
        o1, o2 = [i for i in range(3) if i != axis]
        cells = []
        for d1, d2 in ((0, 0), (1, 0), (1, 1), (0, 1)):
            c = [e[0].copy(), e[1].copy(), e[2].copy()]
            c[o1] = c[o1] - d1
            c[o2] = c[o2] - d2
            cells.append(c)
        ok = np.ones(len(a), bool)
        for c in cells:
            for i in range(3):
                ok &= (c[i] >= 0) & (c[i] < active.shape[i])
        ids = []
        for c in cells:
            cc = [np.clip(c[i], 0, active.shape[i] - 1) for i in range(3)]
            ids.append(cid[cc[0], cc[1], cc[2]])
        ids = np.stack(ids, -1)
        for k in range(4):
            good = ok & (ids[:, k] >= 0)
            for i in range(3):
                acc[:, i] += np.bincount(ids[good, k], weights=pos[good, i], minlength=nv)
            cnt += np.bincount(ids[good, k], minlength=nv)
        q = ids[ok]
        inside_first = (a < 0)[ok]
        # orientation: normals point outward (to positive f)
        flip = inside_first if axis != 1 else ~inside_first
        q[flip] = q[flip][:, ::-1]
        quads.append(q)
    verts = acc / np.maximum(cnt, 1)[:, None]
    quads = np.concatenate(quads)
    quads = quads[(quads >= 0).all(1)]
    return verts, quads
