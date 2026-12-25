"""The horse's own hair: a mane that falls to one side of the crest, a forelock, a long tail, a little feather behind each fetlock. Grown like the men's (locks.py).

python mane.py        writes h_mane and h_tail"""
import numpy as np
import horse as Hs, mesh as M, rigging as R
from build_horse import dense
from locks import grow, _norm, LOCK, LOOSE, THIN, STRAY, FUR, say
from noise import step

class Hide:
    hug = .30
    def __init__(s): s.c = Hs.solid(); s.v, s.f = s.c.mesh()
    def d(s, p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return s.c.sample(q)
    def n(s, p, h=.006): g = np.stack([s.d(p + np.eye(3)[i] * h) - s.d(p - np.eye(3)[i] * h) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def crest(s, z):
        """Height of the top line at these z."""
        c = s.v[s.v[:, 0] < .012]; b = np.round((c[:, 2] + 2) / .02).astype(int); top = np.full(300, -1.); np.maximum.at(top, b, c[:, 1]); k = np.nonzero(top > 0)[0]; return np.interp(z, k * .02 - 2, top[k])
def save(name, parts, weigh):
    o = M.Mesh.__new__(M.Mesh); n = 0; F = []
    for g in parts: F.append(g['f'] + n); n += len(g['v'])
    c = lambda k: np.concatenate([g[k] for g in parts]); o.v, o.n, o.t, o.uv, o.f = c('v'), c('n'), c('t'), c('uv'), np.concatenate(F); o.w = np.ones(len(o.v)); j, w = R.top4(np.concatenate([weigh[i](g) for i, g in enumerate(parts)])); p = M.Pack(); col = p.array(np.round(c('c') * 255).astype('u1')); p.meta['mesh'] = p.mesh(o, j, w, col=col); say(name, len(o.f), 'triangles', p.save(name) // 1024, 'KB')
def main():
    H = Hide(); r = np.random.default_rng(8); by_root = lambda g: dense(g['root'], False); parts = []
    # mane: from the poll to the withers, over to the right side, longest in the middle of the neck
    def spread(k, x0, x1, jit=.004): z = np.sort(r.uniform(-1.05, -.40, k)); x = r.uniform(x0, x1, k); y = H.crest(z); p = np.stack([x, y, z], 1); [p.__isub__(H.n(p) * H.d(p)[:, None]) for _ in range(3)]; return p
    size = lambda z: .30 * np.interp(z, [-1.05, -.95, -.75, -.55, -.40], [.62, .85, 1., .85, .40])
    def fall(q, n, t): up = .55 * max(0, 1 - 3.2 * t); o = np.where(q[:, 0] < -.004, -1., 1.); g = np.stack([o * (.40 + .5 * (1 - t)), np.full(len(q), up - 1.0 * min(1, t * 2.2)), np.full(len(q), -.10)], 1); return g - n * np.minimum((g * n).sum(1, keepdims=True), 0) * .9
    for k, part, w, lift, L, dark, seed, segs, clump in ((150, LOOSE + (2,), .030, .004, .75, (.35, .6), 3, 6, 0.), (230, LOCK + LOOSE, .026, .015, 1., (.45, 1.), 4, 7, .6), (90, THIN + LOOSE, .018, .028, 1.1, (.6, 1.), 5, 7, .4), (40, STRAY + THIN, .012, .040, 1.15, (.7, 1.), 6, 7, 0.)):
        p = spread(k, -.018, .026); parts.append(grow(H, p, fall, size(p[:, 2]) * L * r.uniform(.7, 1.2, k), w * r.uniform(.7, 1.25, k), lift * r.uniform(.4, 1.2, k), segs, seed, .003, .006, part, clump, 7, dark=dark, twist=.35, taper=.45, freq=6.))
    # forelock, parted by the ears, down between the eyes
    k = 60; z = r.uniform(-1.10, -1.035, k); x = r.uniform(-.026, .026, k); p = np.stack([x, H.crest(z), z], 1); [p.__isub__(H.n(p) * H.d(p)[:, None]) for _ in range(3)]
    def fore(q, n, t): g = np.stack([q[:, 0] * 3 + .06, np.full(len(q), -.62 * min(1, t * 2.5) + .25 * (1 - t)), np.full(len(q), -.85 + .3 * t)], 1); return g - n * np.minimum((g * n).sum(1, keepdims=True), 0)
    parts.append(grow(H, p, fore, .21 * r.uniform(.6, 1.15, k), .020 * r.uniform(.7, 1.2, k), .010 * r.uniform(.3, 1.5, k), 6, 9, .002, .005, LOCK + LOOSE, .5, 6, dark=(.5, 1.), taper=.4, freq=6.)); save('h_mane', parts, [by_root] * len(parts))
    # tail
    v = H.v[(H.v[:, 2] > .775) & (H.v[:, 1] > .70) & (H.v[:, 0] < .085)]; print('tail', v.min(0), v.max(0)); own = lambda g: dense(g['v'] * [1, 1, 0] + np.stack([g['v'][:, 0] * 0, g['v'][:, 1] * 0, np.maximum(g['v'][:, 2], .79)], 1), False); parts = []
    for k, part, w, lift, L, dark, seed, clump in ((170, LOOSE + (2,), .034, .003, .50, (.4, .7), 13, 0.), (260, LOCK + LOOSE, .030, .012, .62, (.5, 1.), 14, .55), (80, THIN + LOOSE, .020, .030, .66, (.6, 1.), 15, .3), (30, STRAY + THIN, .014, .045, .7, (.7, 1.), 16, 0.)):
        p = v[r.integers(0, len(v), k)] * [1, 1, 1]; p[:, 0] *= r.choice([-1, 1], k); y = p[:, 1]
        def way(q, n, t): return np.stack([q[:, 0] * .8 * t, np.full(len(q), -1.), np.full(len(q), .20 - .18 * t)], 1) + n * .12 * (1 - t)
        parts.append(grow(H, p, way, np.minimum(L * r.uniform(.7, 1.2, k), np.maximum(y - .34 - r.uniform(0, .12, k), .12)), w * r.uniform(.7, 1.25, k), lift * r.uniform(.4, 1.2, k), 8, seed, .005, .010, part, clump, 7, dark=dark, twist=.6, taper=.4, freq=5.))
    # feather behind the fetlocks
    q = H.v[(H.v[:, 1] > .10) & (H.v[:, 1] < .25) & (H.v[:, 2] < .70)]; n = H.n(q); q = q[n[:, 2] > .55]; k = 130; p = q[r.integers(0, len(q), k)].copy(); p[:, 0] *= r.choice([-1, 1], k); parts.append(grow(H, p, lambda a, n, t: np.array([[0, -1., .55]]) + n * .5 * (1 - t), .055 * r.uniform(.6, 1.3, k), .013 * r.uniform(.7, 1.2, k), .006, 3, 21, 0, .001, LOOSE + (2,), 0., dark=(.5, .9), taper=.4)); save('h_tail', parts, [own] * 4 + [lambda g: dense(g['root'])])
if __name__ == '__main__': main()
