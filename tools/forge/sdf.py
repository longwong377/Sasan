"""Clay. Shapes are blended together in a distance field, then turned into a mesh.

A field lives on a grid whose spacing can differ along each axis, so faces and hands get fine
clay and a back gets coarse clay in one watertight body.
"""
import numpy as np
from numba import njit, prange

@njit(parallel=True, fastmath=True, cache=True)
def _chain(d, X, Y, Z, i0, i1, j0, j1, k0, k1, P, R, ax, flat, k, mode):
    n = len(R) - 1
    for i in prange(i0, i1):
        for j in range(j0, j1):
            for l in range(k0, k1):
                px, py, pz = X[i], Y[j], Z[l]; best = 1e9
                for s in range(n):
                    ax0, ay0, az0 = P[s, 0], P[s, 1], P[s, 2]
                    bx, by, bz = P[s + 1, 0] - ax0, P[s + 1, 1] - ay0, P[s + 1, 2] - az0
                    qx, qy, qz = px - ax0, py - ay0, pz - az0
                    L = bx * bx + by * by + bz * bz
                    t = (qx * bx + qy * by + qz * bz) / L if L > 1e-12 else 0.0
                    t = 0.0 if t < 0 else 1.0 if t > 1 else t
                    qx -= bx * t; qy -= by * t; qz -= bz * t
                    r = R[s] + (R[s + 1] - R[s]) * t
                    if flat == 1.0: v = np.sqrt(qx * qx + qy * qy + qz * qz) - r
                    else:
                        u = qx * ax[0] + qy * ax[1] + qz * ax[2]
                        w2 = max(0.0, qx * qx + qy * qy + qz * qz - u * u); a = r * flat
                        k0_ = np.sqrt(u * u / (a * a) + w2 / (r * r)); k1_ = np.sqrt(u * u / (a * a * a * a) + w2 / (r * r * r * r))
                        v = k0_ * (k0_ - 1.0) / k1_ if k1_ > 1e-9 else -a
                    if v < best: best = v
                c = d[i, j, l]
                if mode == 0:
                    h = max(k - abs(c - best), 0.0) / k if k > 0 else 0.0
                    d[i, j, l] = min(c, best) - h * h * k * 0.25
                elif mode == 1:
                    h = max(k - abs(c + best), 0.0) / k if k > 0 else 0.0
                    d[i, j, l] = max(c, -best) + h * h * k * 0.25
                else:
                    h = max(k - abs(c - best), 0.0) / k if k > 0 else 0.0
                    d[i, j, l] = max(c, best) + h * h * k * 0.25

@njit(parallel=True, fastmath=True, cache=True)
def _ell(d, X, Y, Z, i0, i1, j0, j1, k0, k1, c0, M, r, rnd, k, mode):
    # rnd < 0: ellipsoid. rnd >= 0: box with rounded edges.
    for i in prange(i0, i1):
        for j in range(j0, j1):
            for l in range(k0, k1):
                x, y, z = X[i] - c0[0], Y[j] - c0[1], Z[l] - c0[2]
                a = M[0, 0] * x + M[1, 0] * y + M[2, 0] * z; b = M[0, 1] * x + M[1, 1] * y + M[2, 1] * z; e = M[0, 2] * x + M[1, 2] * y + M[2, 2] * z
                if rnd < 0:
                    a /= r[0]; b /= r[1]; e /= r[2]
                    p0 = np.sqrt(a * a + b * b + e * e); p1 = np.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (e / r[2]) ** 2)
                    v = p0 * (p0 - 1.0) / p1 if p1 > 1e-9 else -min(r[0], r[1], r[2])
                else:
                    qx, qy, qz = abs(a) - r[0] + rnd, abs(b) - r[1] + rnd, abs(e) - r[2] + rnd
                    v = np.sqrt(max(qx, 0.0) ** 2 + max(qy, 0.0) ** 2 + max(qz, 0.0) ** 2) + min(max(qx, max(qy, qz)), 0.0) - rnd
                c = d[i, j, l]
                if mode == 0:
                    h = max(k - abs(c - v), 0.0) / k if k > 0 else 0.0
                    d[i, j, l] = min(c, v) - h * h * k * 0.25
                elif mode == 1:
                    h = max(k - abs(c + v), 0.0) / k if k > 0 else 0.0
                    d[i, j, l] = max(c, -v) + h * h * k * 0.25
                else:
                    h = max(k - abs(c - v), 0.0) / k if k > 0 else 0.0
                    d[i, j, l] = max(c, v) + h * h * k * 0.25

def rot(x=0, y=0, z=0):
    """Rotation matrix from degrees, applied x then y then z."""
    x, y, z = np.radians([x, y, z]); cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1.]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1., 0, 0], [0, cx, -sx], [0, sx, cx]])

def spline(pts, radii, n=6):
    """Smooth curve through the points, with smoothly changing radius."""
    p = np.asarray(pts, float); r = np.asarray(radii, float)
    if len(p) == 2 or n <= 1: return p, r
    q = np.concatenate([p, r[:, None]], 1); e = np.concatenate([[2 * q[0] - q[1]], q, [2 * q[-1] - q[-2]]]); out = []
    for i in range(len(q) - 1):
        a, b, c, d = e[i:i + 4]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(q[-1]); out = np.array(out); return out[:, :3], np.maximum(out[:, 3], 1e-4)

class Clay:
    def __init__(s, X, Y, Z, pad=0.02):
        s.X, s.Y, s.Z = (np.asarray(a, float) for a in (X, Y, Z)); s.pad = pad
        s.d = np.full((len(s.X), len(s.Y), len(s.Z)), 0.3, np.float32)
        s.mirror = True  # everything placed at +x is also placed at -x
    def _span(s, lo, hi):
        o = []
        for a, l, h in zip((s.X, s.Y, s.Z), lo, hi): o += [int(np.searchsorted(a, l)), int(np.searchsorted(a, h))]
        return o
    def _both(s, both):
        return (1, -1) if (s.mirror if both is None else both) else (1,)
    def line(s, pts, radii, k=0.01, flat=1.0, axis=(0, 0, 1), mode=0, n=6, both=None):
        """A muscle, bone or groove: a smooth tapering curve, optionally flattened along `axis`."""
        P, R = spline(pts, np.broadcast_to(radii, (len(pts),)), n); ax = np.asarray(axis, float); ax = ax / np.linalg.norm(ax)
        if flat > 1: R = R * flat; flat = 1 / flat  # wider across: treat as thin along the axis
        for m in s._both(both):
            Q = P * [m, 1, 1]; r = R.max() + k + s.pad
            sp = s._span(Q.min(0) - r, Q.max(0) + r)
            if sp[0] < sp[1] and sp[2] < sp[3] and sp[4] < sp[5]: _chain(s.d, s.X, s.Y, s.Z, *sp, Q, R, ax * [m, 1, 1], float(flat), float(k), mode)
    def ball(s, c, r, k=0.01, turn=None, mode=0, both=None):
        s._blob(c, r, k, turn, mode, both, -1.0)
    def box(s, c, r, rnd=0.005, k=0.01, turn=None, mode=0, both=None):
        s._blob(c, r, k, turn, mode, both, rnd)
    def _blob(s, c, r, k, turn, mode, both, rnd):
        r = np.broadcast_to(np.asarray(r, float), (3,)).copy(); M = np.eye(3) if turn is None else np.asarray(turn, float); F = np.diag([-1., 1, 1])
        for m in s._both(both):
            c0 = np.asarray(c, float) * [m, 1, 1]; Mm = M if m > 0 else F @ M @ F
            e = np.abs(Mm) @ r + k + s.pad if rnd >= 0 else np.sqrt((Mm ** 2) @ (r ** 2)) + k + s.pad
            sp = s._span(c0 - e, c0 + e)
            if sp[0] < sp[1] and sp[2] < sp[3] and sp[4] < sp[5]: _ell(s.d, s.X, s.Y, s.Z, *sp, c0, np.ascontiguousarray(Mm), r, float(rnd), float(k), mode)
    def carve_line(s, *a, **k): s.line(*a, mode=1, **k)
    def carve(s, *a, **k): s.ball(*a, mode=1, **k)

    def mesh(s, level=0.0):
        from skimage.measure import marching_cubes
        v, f, _, _ = marching_cubes(s.d, level)
        idx = [np.arange(len(a)) for a in (s.X, s.Y, s.Z)]
        v = np.stack([np.interp(v[:, i], idx[i], a) for i, a in enumerate((s.X, s.Y, s.Z))], 1)
        return v, f.copy()
    def sample(s, p):
        from scipy.interpolate import RegularGridInterpolator
        return RegularGridInterpolator((s.X, s.Y, s.Z), s.d, bounds_error=False, fill_value=0.3)(p)
    def normal(s, p, h=0.0015):
        g = np.stack([s.sample(p + np.eye(3)[i] * h) - s.sample(p - np.eye(3)[i] * h) for i in range(3)], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def project(s, p, n=3):
        for _ in range(n): p = p - s.normal(p) * s.sample(p)[:, None]
        return p

def axis(lo, hi, coarse, fine=(), step=0.002):
    """Grid positions from lo to hi, spaced `coarse`, but `step` inside the `fine` ranges."""
    out, x = [lo], lo
    while x < hi:
        d = min([abs(x - c) if x < c or x > e else 0 for c, e in fine] + [1e9]) if fine else 1e9
        x += coarse if d > 0.03 else step + (coarse - step) * max(0, d / 0.03) ** 1.0
        out.append(x)
    return np.array(out)
