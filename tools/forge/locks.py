"""Hair and beards grown strand by strand: ribbons of painted strands rooted in the skin, falling the way hair falls.

python locks.py            grows every cut (g_locks, g_crop, g_knot, g_full, g_trim, g_tache) and paints the strands (t_strands)
"""
import sys, time
import numpy as np
import man, mesh as M, rigging as R, face
from sdf import Clay, axis
from noise import noise, step
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)

def paint(n=1024, m=512, cols=8):
    """Eight tufts side by side, root at the top. Red = where there is hair, green = light and dark strands, blue = nearness to the root."""
    rng = np.random.default_rng(4); a = np.zeros((m, n), np.float32); s = np.zeros((m, n), np.float32); y = np.arange(m) / (m - 1); w = n // cols
    for c in range(cols):
        thin = (c % 4) / 3; k = int(84 - 46 * thin)
        for i in range(k):
            u0 = rng.normal(0, .19 + .02 * thin); sp = rng.normal(0, .07 + .06 * thin); ph, fr, am = rng.random() * 6.28, rng.uniform(.6, 2.2), rng.uniform(.004, .030) * (1 + thin); end = 1 - abs(rng.normal(0, .16 + .18 * thin)); x = (.5 + np.clip(u0 + sp * y ** 1.4 + am * np.sin(ph + fr * 6.28 * y) * y ** .7, -.45, .45)) * w + c * w; th = (.95 + .9 * rng.random()) * np.sqrt(np.clip((end - y) / .30, 0, 1)); sh = .25 + .75 * rng.random(); th = th * np.sqrt(np.clip((y - abs(rng.normal(0, .045))) / .05, 0, 1))
            for r in np.nonzero(th > .06)[0]:
                i0, i1 = int(x[r] - 3), int(x[r] + 4); q = np.arange(max(i0, c * w + 1), min(i1, (c + 1) * w - 1)); v = np.clip(th[r] + .5 - np.abs(q + .5 - x[r]), 0, 1); on = v > a[r, q] * .6; s[r, q] = np.where(on & (v > .15), sh * (1 - .35 * np.abs(q + .5 - x[r]) / 1.6), s[r, q]); a[r, q] = np.maximum(a[r, q], v)
    s = M.dilate(np.repeat(s[..., None], 3, 2), a > .1, 10)[..., 0]; img = np.stack([a, s, np.repeat((1 - y)[:, None], n, 1)], 2); say('strands', M.save_image('t_strands', img, 90) // 1024, 'KB')

class Head:
    def __init__(s):
        st = .0026; c = Clay(np.arange(0, .16, st), np.arange(1.40, 1.80, st), np.arange(-.16, .16, st), .07); man.head(c); man.neck(c); s.c = c
        X, Y, Z = np.arange(0, .30, .006), np.arange(1.38, 1.60, .006), np.arange(-.16, .16, .006); t = Clay(X, Y, Z, .09); man.torso(t); man.neck(t); s.t = t
    def d(s, p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return np.minimum(s.c.sample(q), s.t.sample(q) - .012)
    def n(s, p, h=.003): g = np.stack([s.d(p + np.eye(3)[i] * h) - s.d(p - np.eye(3)[i] * h) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def roots(s, k, region, seed, apart):
        """Evenly scattered points on the skin where region(p) says hair grows."""
        rng = np.random.default_rng(seed); p = rng.uniform((-.10, 1.50, -.12), (.10, 1.78, .125), (90000, 3)); p = p[np.abs(s.d(p)) < .012]; 
        for _ in range(3): p = p - s.n(p) * s.d(p)[:, None]
        p = p[rng.random(len(p)) < region(p)]; keep = []; from scipy.spatial import cKDTree; tr = cKDTree(p); gone = np.zeros(len(p), bool)
        for i in range(len(p)):
            if gone[i]: continue
            keep.append(i); gone[tr.query_ball_point(p[i], apart)] = True
            if len(keep) >= k: break
        return p[keep]
def _norm(v): return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)

def grow(H, p, way, length, width, lift, segs, seed, curl=0., wave=0., part=None):
    """Lay a ribbon from every root. way(p, n, t) = where the hair wants to go; lift = how far off the skin it lies (one per root)."""
    rng = np.random.default_rng(seed); k = len(p); n = H.n(p); pts = [p - n * .0012]; q = p.copy(); L = np.broadcast_to(length, (k,)); ph = rng.random(k) * 6.28; nn = [n]; f = None
    for i in range(1, segs + 1):
        t = i / segs; d = way(q, n, t); d = _norm(d); f = d if f is None else _norm(f * .45 + d * .75); side = _norm(np.cross(f, n)); sw = wave * np.sin(ph + t * 9.5)[:, None] * side + curl * t * (np.sin(ph + t * 11)[:, None] * side + np.cos(ph + t * 11)[:, None] * n)
        q = q + f * (L / segs)[:, None]; dd = H.d(q); want = lift * np.minimum(1, t * 2.4); q = q + H.n(q) * np.maximum(want - dd, 0)[:, None]; n = H.n(q); pts.append(q + sw); nn.append(n)
    P = np.stack(pts, 1); N = np.stack(nn, 1); T = np.gradient(P, axis=1); T /= np.maximum(np.linalg.norm(T, axis=2, keepdims=True), 1e-9); S = np.cross(T, N); S /= np.maximum(np.linalg.norm(S, axis=2, keepdims=True), 1e-9); tw = rng.normal(0, .35, k)[:, None, None]; S = S * np.cos(tw) + N * np.sin(tw)
    wd = np.broadcast_to(width, (k,))[:, None, None] * (.75 + .45 * np.sin(np.linspace(.35, 2.6, segs + 1)))[None, :, None]; col = rng.integers(0, 8, k) if part is None else part; V, U, F, NN, TT, root = [], [], [], [], [], []
    a, b = P - S * wd / 2, P + S * wd / 2; t = np.linspace(0, 1, segs + 1)
    v = np.stack([a, b], 2).reshape(-1, 3); nv = np.stack([_n3(N - S * .55), _n3(N + S * .55)], 2).reshape(-1, 3); tv = np.repeat(T[:, :, None], 2, 2).reshape(-1, 3)
    uu = np.stack([(col[:, None] + .03 + 0 * t) / 8, (col[:, None] + .97 + 0 * t) / 8], 2); vv = np.repeat((1 - t)[None, :, None], k, 0).repeat(2, 2); uv = np.stack([uu, vv], 3).reshape(-1, 2)
    base = (np.arange(k) * (segs + 1) * 2)[:, None] + (np.arange(segs) * 2)[None]; base = base.ravel(); f = np.concatenate([np.stack([base, base + 1, base + 3], 1), np.stack([base, base + 3, base + 2], 1)]); return dict(v=v, n=nv, t=tv, uv=uv, f=f, root=np.repeat(p, (segs + 1) * 2, 0), u=np.tile(np.repeat(t, 2), k))
def _n3(v): return v / np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-9)

def save(name, parts, hang=0.):
    o = M.Mesh.__new__(M.Mesh); n = 0; F = []
    for g in parts: F.append(g['f'] + n); n += len(g['v'])
    c = lambda k: np.concatenate([g[k] for g in parts]); o.v, o.n, o.t, o.uv, o.f = c('v'), c('n'), c('t'), c('uv'), np.concatenate(F); o.w = np.ones(len(o.v)); W = R.dense(c('root'))
    # below the jaw long hair gives a little toward the neck
    j, w = R.top4(W); p = M.Pack(); p.meta['mesh'] = p.mesh(o, j, w); say(name, len(o.f), 'triangles', p.save('g_' + name) // 1024, 'KB')

line = lambda a: 1.722 - .030 * step(.55, 1.05, a) - .085 * step(1.05, 1.45, a) - .045 * step(1.5, 2.1, a)
def scalp(p, off=0.):
    a = np.arctan2(np.abs(p[:, 0]), -(p[:, 2] - .005)); ear = np.sqrt(((np.abs(p[:, 0]) - .082) / .016) ** 2 + ((p[:, 1] - 1.646) / .036) ** 2 + ((p[:, 2] - .013) / .022) ** 2); return (step(-.003, .004, p[:, 1] - line(a) - off) * (ear > 1)).astype(float)
def chin(p, low=1.506, cheek=0.):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; m, _ = face.lips(x); fr = step(1.608, 1.590, y - .45 * np.maximum(x - .030, 0) + .06 * np.maximum(-z - .06, 0) - .35 * np.maximum(z + .045, 0) + cheek); r = fr * step(low, low + .016, y - .25 * z) * step(.010, -.006, z)
    mouth = (x < .029) & (y > m - .0125) & (y < 1.6035); side = np.exp(-((x - .0165) / .008) ** 2 - ((y - 1.5620) / .006) ** 2) * (z < -.07); return r * ~mouth * (1 - .7 * side) * ~((x < .024) & (y > 1.600))
def lip(p): x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; m, _ = face.lips(x); return ((x < .031) & (y > m + .0082 - .18 * np.maximum(x - .016, 0)) & (y < 1.6015 - .30 * np.maximum(x - .012, 0)) & (z < -.066)).astype(float)

down = lambda n: _norm(np.array([[0, -1., 0]]) + n * n[:, 1:2])
def beard(H, name, k, length, point, lift, curl, width=.0085, low=1.506):
    p = H.roots(k, lambda q: chin(q, low), 11, .0040); x, y, z = p.T; front = step(.0, -.07, z) * step(1.60, 1.56, y); L = length * (.55 + .75 * front) * np.random.default_rng(5).uniform(.75, 1.2, len(p)); W = np.random.default_rng(6).uniform(.8, 1.25, len(p)) * width
    def way(q, n, t): d = down(n) * (1 - .2 * t) + n * (.40 * (1 - t) ** 2 + .05); d[:, 0] -= np.sign(q[:, 0]) * point * t * np.minimum(np.abs(q[:, 0]) / .03, 1); d[:, 2] -= .25 * (1 - t) * (q[:, 2] < -.05); d[:, 1] -= .55 * t; return d
    a = grow(H, p, way, L, W, lift * np.random.default_rng(7).uniform(.35, 1.1, len(p)), 4, 21, curl, curl * .6); return [a]
def tache(H, length=.026, lift=.0045, k=80):
    p = H.roots(k, lip, 31, .0026); s = np.where(p[:, 0] >= 0, 1., -1.)
    def way(q, n, t): out = np.stack([s * (.55 + 1.0 * t), np.full(len(q), -.60 - .15 * t), .55 * np.minimum(np.abs(q[:, 0]) / .02, 1.4)], 1); return out - n * (out * n).sum(1, keepdims=True) + n * .22 * (1 - t)
    return [grow(H, p, way, length * (.55 + 26 * np.abs(p[:, 0]) * .5) * np.random.default_rng(3).uniform(.8, 1.15, len(p)), .0072, lift * np.random.default_rng(8).uniform(.5, 1.2, len(p)), 4, 41, .0004, .0004)]
def hair(H, name, k, length, lift, curl, wave, back=1.0, width=.015, off=0., seed=51, apart=.0072):
    p = H.roots(k, lambda q: scalp(q, off), seed, apart); x, y, z = p.T; rng = np.random.default_rng(seed + 1); a = np.arctan2(np.abs(x), -(z - .005)); L = np.where(a < .9, length[0], np.where(a < 1.7, length[1], length[2])) * rng.uniform(.82, 1.12, len(p)) + np.maximum(y - 1.66, 0) * length[3]
    def way(q, n, t):
        top = step(1.690, 1.735, q[:, 1]); g = down(n); b = np.stack([np.sign(q[:, 0]) * .55 * (1 - top * .6), np.full(len(q), -.25), np.full(len(q), 1.0)], 1); b = b - n * (b * n).sum(1, keepdims=True); f = np.clip(step(.02, -.05, q[:, 2]) * .85 + top * .55, 0, 1)[:, None] * back; d = g * (1 - f) + b * f + n * .16 * (1 - t) ** 2; d[:, 1] -= .35 * t * (1 - f[:, 0]); return d
    return [grow(H, p, way, L, width * rng.uniform(.8, 1.25, len(p)), lift * rng.uniform(.35, 1.0, len(p)) * (1 - .45 * step(-.02, -.08, z)), 8, seed + 2, curl, wave)]
def brows(H, k=110):
    line = lambda x: 1.6772 + .0052 * np.sin(np.clip((x - .009) / .046, 0, 1) * 2.5) - .10 * np.maximum(x - .044, 0) - .0010
    def where(p): x = np.abs(p[:, 0]); return (np.exp(-(np.abs(p[:, 1] - line(x)) / (.0040 - .0022 * step(.024, .056, x))) ** 4) * (x > .0085) * (x < .0545) * (p[:, 2] < -.045)).astype(float)
    p = H.roots(k, where, 61, .0021); s = np.where(p[:, 0] >= 0, 1., -1.); x = np.abs(p[:, 0]); r = np.random.default_rng(62)
    def way(q, n, t): up = np.interp(np.abs(q[:, 0]), [.008, .016, .030, .055], [1.1, .55, .05, -.45]) - 1.6 * (q[:, 1] - line(np.abs(q[:, 0]))) / .005 * .35; out = np.stack([s * 1.0, up, .35 * np.ones(len(q))], 1); return out - n * (out * n).sum(1, keepdims=True) + n * .22 * (1 - t)
    return [grow(H, p, way, np.interp(x, [.008, .02, .055], [.0085, .0115, .0085]) * r.uniform(.8, 1.15, len(p)), .0027, .0012 * r.uniform(.4, 1.2, len(p)), 3, 63)]
def nape(H, k=230):
    """What shows below a helmet that has no mail hung from it."""
    p = H.roots(k, lambda q: scalp(q) * (q[:, 1] < 1.674) * (q[:, 2] > -.02), 81, .0058); r = np.random.default_rng(82); n = len(p)
    way = lambda q, n, t: down(n) * 1.0 + n * (.20 * (1 - t) ** 2 + .16 * t) + np.array([[0, -.3 * t, .28 * t]])
    return [grow(H, p, way, (.052 + .9 * np.maximum(p[:, 1] - 1.60, 0)) * r.uniform(.75, 1.15, n), .011 * r.uniform(.8, 1.2, n), .0060 * r.uniform(.35, 1., n), 5, 83, .0030, .0022)]
def bun(H):
    """The knot on the crown that steppe riders wear."""
    c = np.array([0, 1.772, .035]); rng = np.random.default_rng(9); k = 90; a = rng.random(k) * 6.28; e = rng.uniform(-.6, 1.2, k); d = np.stack([np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)], 1); P = c + d * .020; t = _norm(np.cross(d, rng.normal(size=(k, 3)))); segs = 4; pts, N = [], []
    for i in range(segs + 1): u = (i / segs - .5) * 1.9; q = d * np.cos(u) + t * np.sin(u); pts.append(c + q * [.024, .020, .024]); N.append(q)
    P, N = np.stack(pts, 1), np.stack(N, 1); T = _n3(np.gradient(P, axis=1)); S = _n3(np.cross(T, N)); w = .013; tt = np.linspace(0, 1, segs + 1); col = rng.integers(0, 3, k); base = ((np.arange(k) * (segs + 1) * 2)[:, None] + (np.arange(segs) * 2)[None]).ravel()
    return dict(v=np.stack([P - S * w / 2, P + S * w / 2], 2).reshape(-1, 3), n=np.stack([_n3(N - S * .5), _n3(N + S * .5)], 2).reshape(-1, 3), t=np.repeat(T[:, :, None], 2, 2).reshape(-1, 3), uv=np.stack([np.stack([(col[:, None] + .03 + 0 * tt) / 8, (col[:, None] + .97 + 0 * tt) / 8], 2), np.repeat((.75 - .5 * tt)[None, :, None], k, 0).repeat(2, 2)], 3).reshape(-1, 2), f=np.concatenate([np.stack([base, base + 1, base + 3], 1), np.stack([base, base + 3, base + 2], 1)]), root=np.repeat(np.tile([[0, 1.765, .03]], (k, 1)), (segs + 1) * 2, 0))
if __name__ == '__main__':
    H = Head(); say('head'); paint(); jobs = {
        'locks': lambda: hair(H, 'locks', 640, (.150, .165, .160, .55), .0105, .0050, .0032, 1.0, apart=.0068), 'crop': lambda: hair(H, 'crop', 760, (.036, .032, .030, .06), .0065, .0010, .0008, .8, .0105, 0., 71, .0066), 'knot': lambda: hair(H, 'knot', 460, (.105, .105, .090, .0), .0045, 0., .0006, 1.0, .013, .004, 91, .0078) + [bun(H)],
        'full': lambda: beard(H, 'full', 620, .046, .55, .0085, .0016) + tache(H, .030), 'trim': lambda: beard(H, 'trim', 900, .016, .15, .0040, .0004, .0056, 1.520) + tache(H, .019, .0030), 'tache': lambda: tache(H, .036, .0050, 100), 'brows': lambda: brows(H), 'nape': lambda: nape(H)}
    for n in (sys.argv[1:] or jobs): save(n, jobs[n]())
