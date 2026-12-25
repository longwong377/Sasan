"""Clothes and armour as shells grown outward from the body."""
import numpy as np
from sdf import Clay, axis, rot
import man, mesh as M, rigging as R
from frame import UA, FA, HD, TH, SH, FT, S, H, W
from noise import noise, fbm, step

STEP = .005
class Body:
    """Distance fields of the body's pieces, on a half grid (x >= 0), good to 8 cm away."""
    def __init__(s, st=STEP):
        s.X, s.Y, s.Z = np.arange(0, .74, st), np.arange(-.02, 1.90, st), np.arange(-.36, .36, st); s.st = st
        def mk(*fns):
            c = Clay(s.X, s.Y, s.Z, .08)
            for f in fns: f(c)
            return c.d.astype(np.float32)
        s.trunk = mk(man.torso, man.neck); s.head = mk(man.head, man.neck); s.arm = mk(man.arm, man.hand); s.leg = mk(man.leg, man.foot); s.feet = mk(man.foot)
        from scipy.ndimage import gaussian_filter as G
        s.soft = G(s.trunk, (4.5, 5, 4), mode='nearest').astype(np.float32) - .004; s.armsoft = G(s.arm, 2.2, mode='nearest').astype(np.float32); s.legsoft = G(s.leg, 3, mode='nearest').astype(np.float32)
        x, y, z = np.meshgrid(s.X, s.Y, s.Z, indexing='ij', sparse=True); s.x, s.y, s.z = x, y, z
        q = lambda F, o: [sum((v - c) * F.R[i, k] for i, (v, c) in enumerate(zip((x, y, z), o))).astype(np.float32) for k in range(3)]
        s.a = q(UA, S); s.a[1] = -s.a[1]; s.l = q(TH, H); s.l[1] = -s.l[1]     # along-limb coordinates (x out, y down the limb, z back)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def st_(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class Field:
    """A distance field that can be sampled, for baking."""
    def __init__(s, B, d): s.B, s.d = B, d; from scipy.interpolate import RegularGridInterpolator as G; s.g = G((B.X, B.Y, B.Z), d, bounds_error=False, fill_value=.3)
    def sample(s, p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return s.g(q)
    def normal(s, p, h=.004): g = np.stack([s.sample(p + np.eye(3)[i] * h) - s.sample(p - np.eye(3)[i] * h) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def surface(s): from skimage.measure import marching_cubes; v, f, _, _ = marching_cubes(s.d, 0); return v * s.B.st + [s.B.X[0], s.B.Y[0], s.B.Z[0]], f.copy()

def trim(v, f, c):
    """Cut a mesh where c (one value per vertex) crosses zero; keep c < 0."""
    ins = c < 0; k = ins[f].sum(1); out = [f[k == 3]]; V = [v]; n = len(v); C = c
    for want in (1, 2):
        t = f[k == want]
        if not len(t): continue
        lone = ins[t] if want == 1 else ~ins[t]; r = lone.argmax(1); t = np.stack([t[np.arange(len(t)), (r + i) % 3] for i in range(3)], 1); a, b, d = t.T
        u1 = C[a] / (C[a] - C[b]); u2 = C[a] / (C[a] - C[d]); p1 = v[a] + (v[b] - v[a]) * u1[:, None]; p2 = v[a] + (v[d] - v[a]) * u2[:, None]; i1 = np.arange(len(t)) + n; i2 = i1 + len(t); n += 2 * len(t); V += [p1, p2]
        out += [np.stack([a, i1, i2], 1)] if want == 1 else [np.stack([i1, b, d], 1), np.stack([i1, d, i2], 1)]
    return weld(np.concatenate(V), np.concatenate(out))
def weld(v, f, e=2e-5):
    u, i, inv = np.unique(np.round(v / e).astype(np.int64), axis=0, return_index=True, return_inverse=True); f = inv.ravel()[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; used = np.unique(f); m = np.full(len(u), -1); m[used] = np.arange(len(used)); return v[i][used], m[f]
def largest(v, f, n=1):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    g = coo_matrix((np.ones(len(f) * 3), (f.ravel(), np.roll(f, 1, 1).ravel())), shape=(len(v),) * 2); _, l = cc(g, directed=False); k = np.bincount(l[f[:, 0]]); top = np.argsort(-k)[:n]; f = f[np.isin(l[f[:, 0]], top)]; used = np.unique(f); m = np.full(len(v), -1); m[used] = np.arange(len(used)); return v[used], m[f]
def boundary(f):
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, k = np.unique(e, axis=0, return_counts=True); return u[k == 1]

def snap_mid(v, f, tol):
    """Pull the open middle edge of a half piece exactly onto the mirror plane."""
    b = np.unique(boundary(f)); b = b[v[b, 0] < tol]; v = v.copy(); v[b, 0] = 0; a = v[f]; ok = (np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-10) & ~(a[:, :, 0] == 0).all(1); return v, f[ok]

def pieces(uv, label):
    """One label can have come out as several islands, each at its own scale: number the islands themselves."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    k = np.concatenate([np.repeat(label, 3)[:, None], np.round(uv.reshape(-1, 2) * 1e6)], 1); _, c = np.unique(k, axis=0, return_inverse=True); c = c.reshape(-1, 3); n = c.max() + 1; _, l = cc(coo_matrix((np.ones(len(c) * 2), (c[:, [0, 1]].ravel(), c[:, [1, 2]].ravel())), shape=(n, n)), directed=False); return l[c[:, 0]]

def upright(v, f, uv, label):
    """Turn every texture island so that 'up' in the picture is up on the body, and scale to metres."""
    out = uv.copy(); label = pieces(uv, label)
    for l in np.unique(label):
        i = np.nonzero(label == l)[0]; a, b, c = v[f[i]].transpose(1, 0, 2); d1, d2 = uv[i, 1] - uv[i, 0], uv[i, 2] - uv[i, 0]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det); y1, y2 = (b - a)[:, 1], (c - a)[:, 1]
        # direction in the picture along which height rises
        gx = (y1 * d2[:, 1] - y2 * d1[:, 1]) / det; gy = (y2 * d1[:, 0] - y1 * d2[:, 0]) / det; w = np.abs(det); g = np.array([(gx * w).sum(), (gy * w).sum()]); g /= max(np.linalg.norm(g), 1e-9); Rm = np.array([[g[1], -g[0]], [g[0], g[1]]])
        q = uv[i] @ Rm.T; A3 = np.linalg.norm(np.cross(b - a, c - a), axis=1).sum(); A2 = np.abs(det).sum(); q = q * np.sqrt(A3 / A2); m = q.reshape(-1, 2); out[i] = q - [m[:, 0].min(), m[:, 1].min()]
    return out

def label_body(v, f):
    c = v[f].mean(1); x, y, z = c.T; ua = (c - S) @ UA.R; arm = ((x - .150) * .97 - (y - 1.335) * .243 > .012) & (np.hypot(ua[:, 0], ua[:, 2]) < .16) & (y > .7); l = np.where(z < .002, 0, 1); l = np.where(arm, np.where(ua[:, 2] < 0, 2, 3), l); return l

def label_boot(v, f):
    c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); x, y, z = c.T; foot = y < .095 - .35 * np.minimum(z + .02, 0) * -1 * 0; l = np.where(z < .012, 0, 1); l = np.where(foot, np.where(x - FT.joint[0] - .002 > 0, 2, 3), l); return np.where((y < .022) & (n[:, 1] < -.5), 4, l)

class Shell:
    """Finished piece: mesh + second texture coordinates in metres, for repeating patterns."""
    def __init__(s, field, clip, tris, label=label_body, parts=1, weights=None, density=None, mirror=True, keep=None):
        s.field = field; v, f = field.surface(); v, f = trim(v, f, clip(v)); v, f = largest(v, f, parts); s.hi = (v, f)
        v, f = M.decimate(v, f, tris, None if keep is None else keep(v)); v, f = snap_mid(v, f, .008); l = label(v, f); uv = M.unwrap(v, f, l, density); s.flat = upright(v, f, uv, l)
        n = field.normal(v); m = M.Mesh(v, f, uv, n); m.n[m.v[:, 0] == 0, 0] = 0; m.n /= np.maximum(np.linalg.norm(m.n, axis=1, keepdims=True), 1e-9)
        # carry the metre coordinates through the vertex split
        tile = np.zeros((len(m.v), 2)); tile[m.f.ravel()] = s.flat.reshape(-1, 2)
        # tangents follow the metre coordinates, so the piece's own folds and the repeating pattern share one frame
        keepuv = m.uv; m.uv = tile; m.tangents(); m.uv = keepuv; s.half = m; s.tile = tile; s.m = m.mirrored() if mirror else m
        if mirror: s.tile = np.concatenate([tile, tile])
        w = (weights or R.dense)(s.m.v); s.j, s.w = R.top4(w)
    def bake(s, size, name, q=86, relief=None):
        def surf(p, n):
            h = s.field.normal(p); h = np.where((h * n).sum(1, keepdims=True) < .1, n, h); fold = 0 if relief is None else relief(p)
            if relief is not None: from hard import bump; h = bump(p, h, relief, .0012)
            ao = 1 - np.clip(sum((d - s.field.sample(p + n * d)) / d * w for d, w in ((.012, .45), (.03, .4), (.06, .2))), 0, 1); return dict(color=np.ones_like(p) * .5, normal=h, ao=np.clip(ao - .10 * (relief is not None) + fold * 60, 0, 1))
        W_, H_ = (size, size); r, c, p, n, t, w = M.texels(s.half, W_, H_); o = surf(p, n); b = np.cross(n, t) * w[:, None]; K = np.zeros((H_, W_), bool); K[r, c] = True; nn = np.full((H_, W_, 3), .5, np.float32); nn[r, c, 0] = (o['normal'] * t).sum(1) * .5 + .5; nn[r, c, 1] = (o['normal'] * b).sum(1) * .5 + .5; nn[r, c, 2] = o['ao']; return M.save_image(name + '_n', M.dilate(nn, K), q)
    def pack(s, p, **extra):
        lo, hi = s.tile.min(0), s.tile.max(0); return p.mesh(s.m, s.j, s.w, tile=p.array(M.q16(s.tile, lo, hi)), tlo=lo.round(4).tolist(), thi=hi.round(4).tolist(), **extra)
