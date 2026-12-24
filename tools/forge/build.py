"""An architecture kit: pieces in metres, y up, z toward the viewer. Everything ends as one mesh per surface,
with metre coordinates for the repeating pattern and a second flat layout for baked light."""
import numpy as np
from numba import njit
import mesh as M                                         # brings in Blender, which the next two need
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

A = lambda *p: np.array(p, float)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
class Frame:
    """A drawing plane: u right, v up, n toward the viewer."""
    def __init__(s, o, face='+z'):
        s.o = A(*o); s.n = {'+z': A(0, 0, 1), '-z': A(0, 0, -1), '+x': A(1, 0, 0), '-x': A(-1, 0, 0), '+y': A(0, 1, 0)}[face]; s.v = A(0, 1, 0) if face != '+y' else A(0, 0, -1); s.u = np.cross(s.v, s.n)
    def at(s, u, v, w=0.): u, v, w = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float), np.asarray(w, float)); return s.o + u[..., None] * s.u + v[..., None] * s.v + w[..., None] * s.n

def arch(w, spring, rise, n=22, kind='ellipse', base=0., x=0.):
    """Outline of an opening, from bottom left up and over to bottom right."""
    t = np.linspace(np.pi, 0, n + 1); a = w / 2
    c = np.stack([a * np.cos(t), spring + rise * np.sin(t)], 1) if kind != 'parabola' else np.stack([a * np.linspace(-1, 1, n + 1), spring + rise * (1 - np.abs(np.linspace(-1, 1, n + 1)) ** 2.3)], 1)
    return np.concatenate([[[-a, base]], c, [[a, base]]]) + [x, 0]
rect = lambda x0, x1, y0, y1: A((x0, y0), (x0, y1), (x1, y1), (x1, y0)).reshape(-1, 2)

class Build:
    def __init__(s): s.parts = []; s.seed = np.random.default_rng(7)
    def add(s, mat, V, F, uv, smooth=40., dens=1.):
        """V: points, F: triangles, uv: metres per corner (n,3,2)."""
        if len(F): s.parts.append((mat, np.asarray(V, float).reshape(-1, 3), np.asarray(F, int).reshape(-1, 3), np.asarray(uv, float).reshape(-1, 3, 2), smooth, dens))
    # ---- surfaces
    def sheet(s, mat, P, uv=None, flip=False, wrap=False, **k):
        """Grid of points (rows, columns, 3). uv defaults to distances along the grid."""
        P = np.asarray(P, float); r, c = P.shape[:2]
        if uv is None: du = np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0); dv = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1); uv = np.stack(np.meshgrid(np.concatenate([[0], np.cumsum(du)]), np.concatenate([[0], np.cumsum(dv)])), -1)
        i = np.arange(r * c).reshape(r, c); a, b, d, e = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); F = np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, e], 1)]); q = uv.reshape(-1, 2)[F]
        if flip: F, q = F[:, ::-1], q[:, ::-1]
        V = P.reshape(-1, 3); ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 1e-9; s.add(mat, V, F[ar], q[ar], **k)
    def plate(s, mat, fr, outer, holes=(), depth=0., edge=None, front=True, back=False, w=0., rim=True, off=(0, 0), **k):
        """Flat shape with openings, given thickness backwards from its face."""
        loops = [np.asarray(outer, float)] + [np.asarray(h, float) for h in holes]; P = np.concatenate(loops); T = np.array(tessellate_polygon([[Vector((x, y, 0)) for x, y in l] for l in loops]), int)
        a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; cr = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); T = np.where(cr[:, None] < 0, T[:, ::-1], T)[np.abs(cr) > 1e-9]
        if front: s.add(mat, fr.at(P[:, 0], P[:, 1], w), T, P[T] + off, **k)
        if back: s.add(mat, fr.at(P[:, 0], P[:, 1], w - depth), T[:, ::-1], P[T[:, ::-1]] + off, **k)
        if depth and rim:
            for q, l in enumerate(loops):
                if rim == 'holes' and q == 0: continue
                area = .5 * np.sum(l[:, 0] * np.roll(l[:, 1], -1) - np.roll(l[:, 0], -1) * l[:, 1]); l = l[::-1] if (area < 0) == (q == 0) else l      # outer runs one way, holes the other
                C = np.concatenate([l, l[:1]]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); G = np.stack([fr.at(C[:, 0], C[:, 1], w - depth), fr.at(C[:, 0], C[:, 1], w)], 0); s.sheet(edge or mat, G, np.stack([np.stack([L, np.zeros_like(L)], 1), np.stack([L, np.full_like(L, depth)], 1)], 0), **{**k, 'smooth': 30.})
    def box(s, mat, x, y, z, skip='', off=0., turn=0., bevel=0., **k):
        """Block between pairs of limits. skip: faces to leave out, e.g. '-y'."""
        c = A((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2); h = A(x[1] - x[0], y[1] - y[0], z[1] - z[0]) / 2; cs, sn = np.cos(turn), np.sin(turn); R = np.array([[cs, 0, sn], [0, 1, 0], [-sn, 0, cs]])
        for f, (n, u, v) in dict([('+z', ((0, 0, 1), (1, 0, 0), (0, 1, 0))), ('-z', ((0, 0, -1), (-1, 0, 0), (0, 1, 0))), ('+x', ((1, 0, 0), (0, 0, -1), (0, 1, 0))), ('-x', ((-1, 0, 0), (0, 0, 1), (0, 1, 0))), ('+y', ((0, 1, 0), (1, 0, 0), (0, 0, -1))), ('-y', ((0, -1, 0), (1, 0, 0), (0, 0, 1)))]).items():
            if f in skip.split(','): continue
            n, u, v = A(*n), A(*u), A(*v); a, b = abs(u @ h) - bevel, abs(v @ h) - bevel; P = np.array([n * h + u * i * a + v * j * b for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); uv = np.array([(i * a + (c @ np.abs(u)) + off, j * b + (c @ np.abs(v))) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); T = np.array([[0, 1, 2], [0, 2, 3]]); s.add(mat, P @ R.T + c, T, uv[T], **k)
        if bevel:                                        # worn edges catch the light
            for ax in range(3):
                a1, a2 = [q for q in range(3) if q != ax]
                for i in (-1, 1):
                    for j in (-1, 1):
                        P = []
                        for t in (-1, 1):
                            for m in (0, 1): p = np.zeros(3); p[ax] = t * (h[ax] - bevel); p[a1] = i * (h[a1] - (0 if m else bevel)); p[a2] = j * (h[a2] - (bevel if m else 0)); P.append(p)
                        P = np.array(P); n = np.zeros(3); n[a1], n[a2] = i, j; T = np.array([[0, 1, 3], [0, 3, 2]]); cr = np.cross(P[1] - P[0], P[3] - P[0]) @ n; T = T[:, ::-1] if cr < 0 else T; L = 2 * h[ax]; uv = A((0, 0), (0, bevel * 1.4), (L, 0), (L, bevel * 1.4)); s.add(mat, P @ R.T + c, T, uv[T], **k)
    def lathe(s, mat, prof, c=(0, 0, 0), n=20, a0=0., a1=2 * np.pi, tile=None, **k):
        """Turned shape. prof: (radius, height) from bottom to top. Angle 0 faces +z."""
        p = np.asarray(prof, float); t = np.linspace(a0, a1, n + 1); P = np.stack([np.stack([r * np.sin(t), np.full_like(t, y), r * np.cos(t)], 1) for r, y in p]) + A(*c); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); R = p[:, 0].max() if tile is None else tile
        s.sheet(mat, P, np.stack(np.broadcast_arrays(t[None] * R, L[:, None]), -1), **k)
    def sweep(s, mat, path, prof, fr, closed=False, scale=1., **k):
        """Run a moulding along a line lying in a drawing plane. prof: (outward in the plane, toward the viewer)."""
        q = np.asarray(path, float); d = np.gradient(q, axis=0) if not closed else np.roll(q, -1, 0) - np.roll(q, 1, 0); d = unit(d); nrm = np.stack([-d[:, 1], d[:, 0]], 1); pr = np.asarray(prof, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); W = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))])
        P = np.stack([fr.at(q[:, 0] + nrm[:, 0] * o, q[:, 1] + nrm[:, 1] * o, w) for o, w in pr]); s.sheet(mat, P, np.stack(np.broadcast_arrays(L[None] * scale, W[:, None] * scale), -1), **k)
    # ---- bigger things
    def merlons(s, mat, fr, x0, x1, y, w=1.0, h=.95, gap=.42, d=.38, steps=4, cap=None):
        """Stepped battlements, the mark of Iranian palaces since Persepolis."""
        n = max(1, int((x1 - x0 + gap) / (w + gap))); pitch = (x1 - x0 + gap) / n
        for i in range(n):
            c = x0 + i * pitch + (pitch - gap) / 2; o = [(-w / 2, 0)]
            for q in range(steps): o += [(-w / 2 + q * w * .42 / steps, h * (q + 1) / steps), (-w / 2 + (q + 1) * w * .42 / steps, h * (q + 1) / steps)]
            o = o[:-1]; o = o + [(-a, b) for a, b in o[::-1]]; s.plate(mat, fr, np.array(o) + [c, y], depth=d, back=True, off=(i * .37, 0))
    def column(s, mat, x, z, y0, y1, r, cap='palm', half=None, n=18, base=.35):
        """Round shaft with a plain base ring and a spreading capital."""
        a = dict(a0=-np.pi / 2 + (half or 0), a1=np.pi / 2 + (half or 0)) if half is not None else {}; n = n // 2 + 1 if half is not None else n
        s.lathe('plaster', [(r * 1.34, y0), (r * 1.36, y0 + base * .45), (r * 1.20, y0 + base * .62), (r * 1.22, y0 + base * .82), (r * 1.02, y0 + base)], (x, 0, z), n, **a); s.lathe(mat, [(r * 1.0, y0 + base), (r * .97, (y0 + y1) / 2), (r * .93, y1 - .62)], (x, 0, z), n, **a)
        s.lathe('plaster', [(r * .93, y1 - .62), (r * 1.10, y1 - .59), (r * 1.10, y1 - .53), (r * .95, y1 - .50)], (x, 0, z), n, **a); k = max(1, round(2 * np.pi * r / .52)); s.lathe(cap, [(r * .95, y1 - .50), (r * 1.02, y1 - .30), (r * 1.28, y1 - .08), (r * 1.36, y1)], (x, 0, z), n, tile=k * .52 / (2 * np.pi), **a)

@njit(cache=True)
def _soft(V_, F, N, W, cosl, start, item):
    out = np.zeros((len(F), 3, 3))
    for f in range(len(F)):
        for c in range(3):
            v = V_[f, c]
            for q in range(start[v], start[v + 1]):
                g = item[q]
                if N[f, 0] * N[g, 0] + N[f, 1] * N[g, 1] + N[f, 2] * N[g, 2] >= cosl[f] - 1e-6: out[f, c] += N[g] * W[g]
    return out
def finish(b):
    """Joins every part. Returns arrays per corner: material number, position, normal, metre uv, density."""
    mats = sorted({p[0] for p in b.parts}); Mt, P, N, U, D, I = [], [], [], [], [], []; at = 0
    for mat, V, F, uv, ang, dens in b.parts:
        _, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); W = inv.ravel()[F]; e = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ar = np.linalg.norm(e, axis=1); ok = ar > 1e-10; W, F, uv, e, ar = W[ok], F[ok], uv[ok], e[ok], ar[ok]; n = e / ar[:, None]
        o = np.argsort(W.ravel(), kind='stable'); start = np.searchsorted(W.ravel()[o], np.arange(W.max() + 2)); nn = unit(_soft(W, F, n, ar, np.full(len(F), np.cos(np.radians(ang))), start, o // 3))
        Mt.append(np.full(len(F), mats.index(mat))); P.append(V[F]); N.append(nn); U.append(uv); D.append(np.full(len(F), dens)); I.append(W + at); at += W.max() + 1
    return mats, *[np.concatenate(x) for x in (Mt, P, N, U, D, I)]
