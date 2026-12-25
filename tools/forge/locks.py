"""Hair and beards grown strand by strand: ribbons of painted strands rooted in the skin, falling the way hair falls and drawing together into locks.

python locks.py [cut ...]     grows the cuts named (all of them without a name) as g_<cut>, and paints the strands (t_strands)
Every head of hair is grown in layers: short dark undergrowth close to the skin, locks over it, and a few hairs that go their own way.
"""
import sys, time
import numpy as np
from scipy.spatial import cKDTree
import man, mesh as M, rigging as R, face
from sdf import Clay
from noise import noise, step
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)

LOCK, LOOSE, THIN, STRAY, FUR = (0, 1, 2), (3, 4), (5,), (6,), (7,)      # which strip of the picture is which
def paint(n=1024, m=512, cols=8, ss=2):
    """Eight strips side by side, root at the top. Red = where there is hair, green = light and dark strands, blue = nearness to the root.
    0-2 close locks made of a few smaller ones, 3-4 looser ones, 5 thin, 6 single hairs, 7 undergrowth without beginning or end."""
    rng = np.random.default_rng(4); N, K = n * ss, m * ss; a = np.zeros((K, N), np.float32); s = np.zeros((K, N), np.float32); y = np.arange(K) / (K - 1); w = N // cols
    for c in range(cols):
        k, half, tufts, fat = ((62, .40, 4, 1.), (56, .41, 5, 1.), (50, .41, 3, 1.), (36, .42, 5, 1.), (28, .43, 6, 1.), (15, .40, 5, 1.05), (6, .36, 6, 1.15), (120, .46, 1, 1.))[c]; fur = c == 7
        seat = np.sort(rng.uniform(-half, half, tufts)); seat = seat * .5 + np.linspace(-half, half, tufts) * .42; tip = seat * rng.uniform(.55, 1.0, tufts) + rng.normal(0, .05, tufts); far = rng.uniform(.66, 1.0, tufts); sway = rng.uniform(-.045, .045, tufts); f0 = rng.uniform(.5, 1.1, tufts); p0 = rng.random(tufts) * 6.28
        for i in range(k):
            g = i % tufts; loose = rng.random() < .14; u0 = rng.uniform(-half, half) if fur else np.clip(seat[g] + rng.normal(0, .42 * half / max(tufts - 1, 1) * 1.6), -half, half); start = rng.uniform(-.3, .95) if fur else rng.random() ** 1.8 * (.26 if c < 5 else .12); end = start + rng.uniform(.18, .45) if fur else min(1., far[g] * rng.uniform(.80, 1.04) if not loose else rng.uniform(.45, 1.))
            t = np.clip((y - start) / max(end - start, .05), 0, 1); q = np.clip(y / max(far[g], .1), 0, 1); hold = 0 if fur else .90 * step(.12, 1.0, q) * (0 if loose else 1); own = 0 if fur else rng.normal(0, .010) + (rng.normal(0, .16) * q ** 1.6 if loose else 0); x = u0 * (1 - hold) + tip[g] * hold + own + (0 if fur else sway[g] * (np.sin(p0[g] + f0[g] * 6.28 * y) - np.sin(p0[g]))) + rng.uniform(.002, .010) * np.sin(rng.random() * 6.28 + rng.uniform(.6, 1.8) * 6.28 * y); x = (.5 + .47 * np.tanh(x / .47)) * w + c * w
            th = (.90 + .85 * rng.random()) * fat * ss * .60 * np.clip((1 - t) / .45, 0, 1) ** .6 * np.clip(t / .05, 0, 1) ** .5 * ((y >= start) & (y <= end)); sh = .14 + .86 * (.45 * rng.random() + .55 * ((g * .618) % 1 if not fur else rng.random())) ** 1.1; run = .86 + .14 * np.sin(g * 3 + y * rng.uniform(8, 30))
            for r in np.nonzero(th > .10)[0]:
                i0, i1 = int(x[r] - 4 * ss), int(x[r] + 4 * ss + 1); q_ = np.arange(max(i0, c * w + 1), min(i1, (c + 1) * w - 1)); d = np.abs(q_ + .5 - x[r]); v = np.clip(th[r] + .5 - d, 0, 1); on = v > a[r, q_] * .55; s[r, q_] = np.where(on & (v > .15), sh * run[r] * (1 - .42 * np.clip(d / max(th[r], .5), 0, 1) ** 2), s[r, q_]); a[r, q_] = np.maximum(a[r, q_], v)
    s = M.dilate(np.repeat(s[..., None], 3, 2), a > .1, 16)[..., 0]; f = lambda i: i.reshape(m, ss, n, ss).mean((1, 3)); img = np.stack([f(a), f(s), np.repeat((1 - np.arange(m) / (m - 1))[:, None], n, 1)], 2); say('strands', M.save_image('t_strands', img, 92) // 1024, 'KB')

class Head:
    def __init__(s):
        st = .0022; c = Clay(np.arange(0, .16, st), np.arange(1.40, 1.80, st), np.arange(-.16, .16, st), .07); man.head(c); man.neck(c); s.c = c
        X, Y, Z = np.arange(0, .30, .006), np.arange(1.38, 1.60, .006), np.arange(-.16, .16, .006); t = Clay(X, Y, Z, .09); man.torso(t); man.neck(t); s.t = t
    def d(s, p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return np.minimum(s.c.sample(q), s.t.sample(q) - .012 * step(1.530, 1.480, q[:, 1]))
    def n(s, p, h=.003): g = np.stack([s.d(p + np.eye(3)[i] * h) - s.d(p - np.eye(3)[i] * h) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def roots(s, k, region, seed, apart, lo=(-.10, 1.50, -.12), hi=(.10, 1.78, .125)):
        """Evenly scattered points on the skin where region(p), 0..1, says hair grows."""
        rng = np.random.default_rng(seed); lo, hi = np.array(lo), np.array(hi); p = rng.uniform(lo, hi, (160000, 3)); p = p[np.abs(s.d(p)) < .010]
        for _ in range(3): p = p - s.n(p, .0022) * s.d(p)[:, None]
        p = p[rng.random(len(p)) < region(p)]; keep = []; tr = cKDTree(p); gone = np.zeros(len(p), bool)
        for i in range(len(p)):
            if gone[i]: continue
            keep.append(i); gone[tr.query_ball_point(p[i], apart)] = True
            if len(keep) >= k: break
        return p[keep]
def _norm(v): return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
def _n3(v): return v / np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-9)

def grow(H, p, way, length, width, lift, segs, seed, curl=0., wave=0., part=LOCK, clump=0., flock=7, coil=None, twist=.35, dark=(.50, 1.), taper=.42, follow=None, freq=9.5):
    """Lay a ribbon from every root. way(p, n, t) = where the hair wants to go; lift = how far off the skin it lies (one per root).
    clump 0..1: how far tips draw together, flock at a time. coil (radius, turns, from): ends that curl up. dark: shade at the skin and at the tip."""
    rng = np.random.default_rng(seed); k = len(p); n = H.n(p); pts = [p - n * .0010]; q = p.copy(); L = np.broadcast_to(length, (k,)); ph = rng.random(k) * 6.28; nn = [n]; f = None; lift = np.broadcast_to(lift, (k,)); side0 = None
    for i in range(1, segs + 1):
        t = i / segs; d = _norm(way(q, n, t)); f = d if f is None else _norm(f * .45 + d * .75); q = q + f * (L / segs)[:, None]; dd = H.d(q); want = lift * np.minimum(1, t * 2.4); q = q + H.n(q) * (np.maximum(want - dd, 0) - np.maximum(dd - want, 0) * .85 * (H.hug if hasattr(H, 'hug') else step(1.655, 1.695, q[:, 1])))[:, None]; n = H.n(q);     # over the skull hair lies on what is under it
        pts.append(q.copy()); nn.append(n)
    P = np.stack(pts, 1); N = np.stack(nn, 1); tt = np.linspace(0, 1, segs + 1)
    if clump and k > flock:                                     # neighbours fall in with one of their own
        g = rng.permutation(k)[:max(1, k // flock)]; dist, near = cKDTree(p[g]).query(p); lead = P[g][near]; hold = clump * np.exp(-(dist / .020) ** 2); off = lead - P; P = P + off * (hold[:, None] * tt[None] ** 1.3)[..., None] * np.clip(1 - .0022 / np.maximum(np.linalg.norm(off, axis=2, keepdims=True), 1e-6), 0, 1); ph = np.where(rng.random(k) < .8, ph[g][near], ph) + rng.normal(0, .35, k)
    for _ in range(2): P[:, 1:-1] = P[:, 1:-1] * .5 + (P[:, :-2] + P[:, 2:]) * .25; N[:, 1:-1] = _n3(N[:, 1:-1] * .5 + (N[:, :-2] + N[:, 2:]) * .25)      # hair does not turn corners
    T = _n3(np.gradient(P, axis=1)); sd = _n3(np.cross(T, N))
    if curl or wave: a = ph[:, None] + tt[None] * min(freq, segs * 1.05); P = P + (wave * np.minimum(1, tt * 2)[None] * np.sin(a))[..., None] * sd + (curl * tt[None] * np.cos(a * 1.1))[..., None] * N + (curl * tt[None] * np.sin(a * 1.1))[..., None] * sd
    if coil:
        r, turns, t0 = coil; u = np.clip((tt - t0) / (1 - t0), 0, 1); c0 = P[:, int(round(t0 * segs))][:, None]; a = u * turns * 6.283; way_ = np.where(ph % 6.28 > 3.14, 1., -1.)[:, None]; rr = r * rng.uniform(.75, 1.25, k)[:, None] * (1 - .35 * u); on = (tt > t0)[None, :, None]; down_ = _n3(T); e1 = sd * way_[..., None]; ctr = c0 + (P - c0) * .55; P = np.where(on, ctr + e1 * (rr * np.sin(a))[..., None] + N * (rr * (1 - np.cos(a)) * .9)[..., None] - down_ * (rr * .15)[..., None], P)
    if curl or wave or coil: T = _n3(np.gradient(P, axis=1))
    S = _n3(np.cross(T, N)); tw = rng.normal(0, twist, k)[:, None, None]; S = S * np.cos(tw) + N * np.sin(tw); prof = np.interp(tt, [0, .30, .70, 1], [.85, 1.0, .92, taper]); wd = np.broadcast_to(width, (k,))[:, None, None] * prof[None, :, None]; col = rng.choice(np.asarray(part), k)
    a, b = P - S * wd / 2, P + S * wd / 2; own = rng.random(k)
    v = np.stack([a, b], 2).reshape(-1, 3); nv = np.stack([_n3(N - S * .60), _n3(N + S * .60)], 2).reshape(-1, 3); tv = np.repeat(T[:, :, None], 2, 2).reshape(-1, 3); fl = rng.random(k) < .5; u0, u1 = np.where(fl, .97, .03), np.where(fl, .03, .97)
    uu = np.stack([(col + u0)[:, None] / 8 + 0 * tt, (col + u1)[:, None] / 8 + 0 * tt], 2); skip = .21 * np.clip((L - .020) / .070, 0, 1)[:, None]; vv = np.repeat((1 - skip - (1 - skip) * tt[None])[..., None], 2, 2); uv = np.stack([uu, vv], 3).reshape(-1, 2)     # long hair must not begin half way up
    base = ((np.arange(k) * (segs + 1) * 2)[:, None] + (np.arange(segs) * 2)[None]).ravel(); F = np.concatenate([np.stack([base, base + 1, base + 3], 1), np.stack([base, base + 3, base + 2], 1)])
    high = lift / max(lift.max(), 1e-6); lit = (dark[0] + (dark[1] - dark[0]) * np.clip(tt[None] * .9 + .1, 0, 1)) * (.76 + .24 * high)[:, None]; C = np.stack([np.repeat(lit[..., None], 2, 2).reshape(-1), np.repeat(own, (segs + 1) * 2), np.repeat(np.repeat(tt[None], k, 0)[..., None], 2, 2).reshape(-1)], 1)
    return dict(v=v, n=nv, t=tv, uv=uv, f=F, root=np.repeat(p if follow is None else follow, (segs + 1) * 2, 0), c=np.clip(C, 0, 1))

def save(name, parts, loose=None):
    """Every point goes with the skin its root stands in; `loose` = height below which it goes with whatever it hangs against."""
    o = M.Mesh.__new__(M.Mesh); n = 0; F = []
    for g in parts: F.append(g['f'] + n); n += len(g['v'])
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; A = np.concatenate(F); own = connected_components(coo_matrix((np.ones(len(A) * 2), (np.r_[A[:, 0], A[:, 1]], np.r_[A[:, 1], A[:, 2]])), (n, n)), False)[1][A[:, 0]]; late = np.concatenate([np.full(len(f), .55 if len(parts) > 2 and i % 4 > 1 else 0.) for i, f in enumerate(F)]); r = np.random.default_rng(1).random(own.max() + 1); order = np.argsort(np.maximum(r[own], late + (1 - late) * r[own]) + own * 1e-9, kind='stable'); F = [A[order]]      # whole ribbons in random order, stray hairs last: the first half is a thinner head of hair
    c = lambda k: np.concatenate([g[k] for g in parts]); o.v, o.n, o.t, o.uv, o.f = c('v'), c('n'), c('t'), c('uv'), np.concatenate(F); o.w = np.ones(len(o.v)); W = R.dense(c('root'))
    if loose: k = step(loose, loose - .10, o.v[:, 1])[:, None]; q = o.v.copy(); q[:, 0] = np.clip(q[:, 0], -.11, .11); W = W * (1 - k) + R.dense(q) * k
    j, w = R.top4(W); p = M.Pack(); col = p.array(np.round(c('c') * 255).astype('u1')); p.meta['mesh'] = p.mesh(o, j, w, col=col); say(name, len(o.f), 'triangles', p.save('g_' + name) // 1024, 'KB')

# ---- Where hair grows --------------------------------------------------------------------------------
line = lambda a: 1.722 - .030 * step(.55, 1.05, a) - .085 * step(1.05, 1.45, a) - .045 * step(1.5, 2.1, a)
def scalp(p, off=0., soft=.010):
    a = np.arctan2(np.abs(p[:, 0]), -(p[:, 2] - .005)); ear = np.sqrt(((np.abs(p[:, 0]) - .082) / .016) ** 2 + ((p[:, 1] - 1.646) / .036) ** 2 + ((p[:, 2] - .013) / .022) ** 2); return step(-soft * .6, soft, p[:, 1] - line(a) - off + .0045 * noise(p, 120, 7)) * (ear > 1)
def cheekline(p): x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; return step(1.6090, 1.5930, y + .0030 * noise(p, 85, 41) - .45 * np.maximum(x - .030, 0) + .06 * np.maximum(-z - .06, 0) - .35 * np.maximum(z + .045, 0))
def chin(p, low=1.506):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; m, _ = face.lips(x); up, dn = face.border(x); r = cheekline(p) * step(low, low + .018, y - .25 * z) * step(.006, -.014, z)
    mouth = (x < .0275) & (y > m - dn - .0016) & (y < 1.6035); side = np.exp(-((x - .0135) / .0065) ** 2 - ((y - 1.5640) / .0045) ** 2) * (z < -.07); return r * ~mouth * (1 - .75 * side) * ~((x < .024) & (y > 1.600))
def lip(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; m, _ = face.lips(x); up, _ = face.border(x); return ((x < .033) & (y > m + up + .0006 - .20 * np.maximum(x - .022, 0)) & (y < 1.6028 - .32 * np.maximum(x - .014, 0)) & (z < -.066) & ~((z < -.1035) & (y > 1.6005))).astype(float) * (.62 + .38 * step(.0004, .0040, x))
down = lambda n: _norm(np.array([[0, -1., 0]]) + n * n[:, 1:2])

# ---- Beards ------------------------------------------------------------------------------------------
def beard(H, length, point, lift, curl=0., low=1.506, k=(340, 500, 130, 220), wave=.0010, clump=.5, coil=None, segs=5, width=.0078):
    r = np.random.default_rng(5)
    def way(q, n, t): d = down(n) * (1 - .2 * t) + n * (.34 * (1 - t) ** 2 + .04); d[:, 0] -= np.sign(q[:, 0]) * point * t * np.minimum(np.abs(q[:, 0]) / .03, 1); d[:, 2] -= .25 * (1 - t) * (q[:, 2] < -.05); d[:, 1] -= .55 * t; return d
    size = lambda p: (.42 + .85 * step(0, -.07, p[:, 2]) * step(1.60, 1.56, p[:, 1])) * (.30 + .70 * cheekline(p)); out = []
    p = H.roots(k[0], lambda q: chin(q, low), 11, .0044); out.append(grow(H, p, way, np.minimum(.013, length * .7) * r.uniform(.7, 1.2, len(p)) * (.6 + .4 * cheekline(p)), .0085 * r.uniform(.8, 1.2, len(p)) * (.40 + .60 * cheekline(p)), .0016 * r.uniform(.5, 1.2, len(p)), 2, 19, part=LOOSE + (2,), dark=(.34, .55), twist=.2, taper=.6))
    p = H.roots(k[1], lambda q: chin(q, low + .006) * (.25 + .75 * cheekline(q)), 12, .0022); s = size(p); out.append(grow(H, p, way, length * s * r.uniform(.72, 1.18, len(p)), width * (.50 + .55 * s) * r.uniform(.75, 1.2, len(p)) * (.45 + .55 * cheekline(p)), lift * r.uniform(.30, 1.1, len(p)), segs, 21, curl, wave, LOCK + LOOSE, clump, 6, coil, dark=(.40, 1.)))
    p = H.roots(k[2], lambda q: chin(q, low), 13, .0050); s = size(p); out.append(grow(H, p, way, length * s * r.uniform(.8, 1.35, len(p)), .0060 * r.uniform(.7, 1.3, len(p)), lift * r.uniform(.8, 1.7, len(p)), 4, 23, curl * 2.2 + .0014, wave * 2, THIN + STRAY, dark=(.6, 1.), twist=.9, taper=.9))
    p = H.roots(k[3], lambda q: ((c := cheekline(q)) > .02) * (c < .75) * step(.012, -.004, q[:, 2]) * (q[:, 1] > 1.575) * (1 - lip(q)) * ~((np.abs(q[:, 0]) < .024) & (q[:, 1] > 1.596)), 14, .0016); out.append(grow(H, p, way, np.minimum(.0095, length * .6) * r.uniform(.6, 1.2, len(p)), .0026 * r.uniform(.7, 1.2, len(p)), .0010, 2, 25, 0, 0, THIN + THIN + STRAY, dark=(.6, .9), twist=.3))    # where cheek turns to beard
    return out
def tache(H, length=.020, lift=.0034, k=(64, 84, 20), sweep=.55, droop=.60, tail=0., thick=1.):
    """The moustache: rooted in the whole lip, parted under the nose, running down into the beard at the corners."""
    r = np.random.default_rng(3)
    def lay(s):
        def way(q, n, t): a = np.minimum(np.abs(q[:, 0]) / .024, 1.3); out = np.stack([s * (sweep * .45 + sweep * a * (1 - .45 * t)), -(droop + .25 * a + .75 * t * (a > .7) + tail * t), .55 * a], 1); return out - n * (out * n).sum(1, keepdims=True) + n * .30 * (1 - t) ** 1.5
        return way
    p = H.roots(k[0], lip, 31, .0026); s = np.where(p[:, 0] >= 0, 1., -1.); x = np.abs(p[:, 0]); o = [grow(H, p, lay(s), np.minimum(.0085, length) * r.uniform(.7, 1.2, len(p)), .0056, .0011, 2, 41, part=LOOSE + (2,), dark=(.36, .58), twist=.2)]
    p = H.roots(k[1] * 2, lip, 32, .0014); s = np.where(p[:, 0] >= 0, 1., -1.); x = np.abs(p[:, 0]); L = length * (.55 + .75 * np.minimum(x / .022, 1.2)) * r.uniform(.8, 1.15, len(p)) + .0035 * (x < .010); o.append(grow(H, p, lay(s), L, .0040 * thick * r.uniform(.8, 1.2, len(p)), lift * r.uniform(.35, 1.15, len(p)), 4, 43, .0003, .0003, LOCK + LOOSE, .4, 5, dark=(.42, 1.)))
    p = H.roots(k[2], lip, 33, .0040); s = np.where(p[:, 0] >= 0, 1., -1.); o.append(grow(H, p, lay(s), length * r.uniform(.7, 1.2, len(p)), .0060, lift * r.uniform(.8, 1.5, len(p)), 3, 45, .0008, .0006, THIN + STRAY, dark=(.6, 1.), twist=.8)); return o

# ---- Hair ----------------------------------------------------------------------------------------------
def combed(back, fall=.35, parting=0., sweep=1.):
    """Drawn up off the forehead and back over the crown, falling free behind the ears."""
    def way(q, n, t):
        top = step(1.690, 1.735, q[:, 1]); g = down(n); face_ = step(-.030, -.075, q[:, 2]); b = np.stack([np.sign(q[:, 0]) * np.minimum(np.abs(q[:, 0]) / .012, 1) * (.42 + parting) * (1 - top * .5), -.25 + 1.45 * face_ * sweep, np.full(len(q), 1.0)], 1); b = b - n * (b * n).sum(1, keepdims=True); f = np.clip(step(.02, -.05, q[:, 2]) * .85 + top * .55, 0, 1)[:, None] * back; d = g * (1 - f) + b * f + n * .16 * (1 - t) ** 2; d[:, 1] -= fall * t * (1 - f[:, 0]); return d
    return way
def forward(q, n, t):
    """Cut short and brushed from the crown to the brow, as soldiers of the Roman army wear it."""
    c = np.array([0, 1.762, .050]); d = q - c; d[:, 1] *= .6; d[:, 2] -= .012; d = d - n * (d * n).sum(1, keepdims=True); d = _norm(d); d[:, 0] += .25 * np.sin(q[:, 0] * 260) * (q[:, 2] < -.03); return d + n * .22 * (1 - t) ** 2
def hair(H, length, lift, curl, wave, back=1.0, width=.0150, off=0., seed=51, k=(150, 330, 60, 190), clump=.45, segs=7, coil=None, under=.030, way=None):
    way = way or combed(back); r = np.random.default_rng(seed + 1); out = []
    def size(p): x, y, z = p.T; a = np.arctan2(np.abs(x), -(z - .005)); return np.where(a < .9, length[0], np.where(a < 1.7, length[1], length[2])) + np.maximum(y - 1.66, 0) * length[3]
    edge = lambda p: .45 + .55 * step(.0, .020, p[:, 1] - line(np.arctan2(np.abs(p[:, 0]), -(p[:, 2] - .005))) - off); front = lambda p: 1 - .15 * step(-.02, -.08, p[:, 2])
    p = H.roots(k[0], lambda q: scalp(q, off + .004), seed, .0118); out.append(grow(H, p, way, np.minimum(size(p), under) * r.uniform(.8, 1.2, len(p)), .0170 * r.uniform(.8, 1.25, len(p)) * edge(p), .0036 * r.uniform(.7, 1.2, len(p)), 3, seed + 2, part=LOCK, dark=(.34, .52), twist=.15, taper=.8))
    p = H.roots(k[1], lambda q: scalp(q, off + .002), seed + 5, .0080 if k[1] < 700 else .0056); out.append(grow(H, p, way, size(p) * r.uniform(.78, 1.14, len(p)), width * r.uniform(.70, 1.25, len(p)) * edge(p), np.maximum(lift * r.uniform(.30, 1.0, len(p)) * front(p), .0034), segs, seed + 3, curl, wave, LOCK + LOOSE, clump, 5, coil, dark=(.46, 1.), taper=.6))
    p = H.roots(k[2], lambda q: scalp(q, off), seed + 6, .014); out.append(grow(H, p, way, size(p) * r.uniform(.6, 1.15, len(p)), .0110 * r.uniform(.7, 1.3, len(p)), lift * r.uniform(.9, 1.45, len(p)), max(3, segs - 2), seed + 4, curl * 1.6 + .0014, wave * 1.6, THIN + STRAY, dark=(.6, 1.), twist=.9, taper=.9))
    p = H.roots(k[3], lambda q: ((s := scalp(q, off - .003, .012)) > .03) * (s < .97) * (q[:, 2] < .03) * (q[:, 1] > 1.63), seed + 7, .0046); out.append(grow(H, p, way, np.minimum(size(p), .046) * r.uniform(.35, 1.1, len(p)), .0072 * r.uniform(.7, 1.2, len(p)), .0030, 3, seed + 8, part=THIN + THIN + STRAY, dark=(.6, .9), twist=.3, taper=.8))    # soft hairs along the brow and temples
    return out
def brows(H):
    """Eyebrows, hair by hair, and lashes that go with the lids."""
    from skinpaint import eyebrow; r = np.random.default_rng(62)
    def where(w): return lambda p: np.exp(-(np.abs(p[:, 1] - eyebrow(np.abs(p[:, 0]))) / (w * (1 - .50 * step(.022, .056, np.abs(p[:, 0]))))) ** 3) * step(.0075, .0125, np.abs(p[:, 0])) * (1 - step(.050, .060, np.abs(p[:, 0]))) * (p[:, 2] < -.045)
    def lay(s):
        def way(q, n, t): x = np.abs(q[:, 0]); up = np.interp(x, [.008, .014, .026, .055], [1.7, .85, .16, -.42]) - .55 * (q[:, 1] - eyebrow(x)) / .005 * (x > .012); out = np.stack([s, up, .35 * np.ones(len(q))], 1); return out - n * (out * n).sum(1, keepdims=True) + n * .20 * (1 - t)
        return way
    o = []
    for k, w, apart, wide, part, d in ((150, .0036, .0018, .0036, LOOSE, (.55, .9)), (120, .0040, .0020, .0036, THIN, (.7, 1.))):
        p = H.roots(k, where(w), 61 + k, apart, (-.062, 1.655, -.105), (.062, 1.695, -.040)); s = np.where(p[:, 0] >= 0, 1., -1.); x = np.abs(p[:, 0]); o.append(grow(H, p, lay(s), np.interp(x, [.008, .02, .055], [.0068, .0100, .0075]) * r.uniform(.75, 1.2, len(p)), wide * r.uniform(.8, 1.2, len(p)), .0014 * r.uniform(.7, 1.4, len(p)), 2, 63 + k, part=part, dark=d, twist=.35))
    E = face.EYE
    for up, k, L in ((1, 26, .0072), (0, 13, .0036)):
        x = np.linspace(.0200, .0462, k); u, w = face.lids(x); h = (u + .0004 if up else w - .0003); d = np.stack([(x - E[0]) * .9, h, -np.sqrt(np.maximum(.0141 ** 2 - (x - E[0]) ** 2 - h ** 2, 1e-7))], 1); p = E + d; N = _norm(d)
        for s in (1, -1):
            q = p * [s, 1, 1]; n = N * [s, 1, 1]; fan = s * (x - .0305) / .015; segs = 3; t = np.linspace(0, 1, segs + 1); ln = L * r.uniform(.75, 1.15, k) * (.65 + .5 * np.sin(np.pi * np.clip((x - .018) / .032, 0, 1))); P = np.stack([q + n * (ln * a)[:, None] * (1 - .25 * a) + np.stack([fan * ln * .55 * a, (1 if up else -.7) * ln * (.95 * a * a - .22 * a), 0 * x], 1) for a in t], 1); T = _n3(np.gradient(P, axis=1)); S = _n3(np.cross(T, np.repeat(np.array([[[0, 1., .2]]]), k, 0).repeat(segs + 1, 1))); wd = .0022 * np.interp(t, [0, .4, 1], [.8, 1, .5])[None, :, None]; col = np.full(k, 6)
            F0 = ((np.arange(k) * (segs + 1) * 2)[:, None] + (np.arange(segs) * 2)[None]).ravel(); nn = np.repeat(n[:, None], segs + 1, 1); m = k * (segs + 1) * 2
            o.append(dict(v=np.stack([P - S * wd / 2, P + S * wd / 2], 2).reshape(-1, 3), n=np.repeat(nn[:, :, None], 2, 2).reshape(-1, 3), t=np.repeat(T[:, :, None], 2, 2).reshape(-1, 3), uv=np.stack([np.stack([(col[:, None] + .03 + 0 * t) / 8, (col[:, None] + .97 + 0 * t) / 8], 2), np.repeat((1 - t)[None, :, None], k, 0).repeat(2, 2)], 3).reshape(-1, 2), f=np.concatenate([np.stack([F0, F0 + 1, F0 + 3], 1), np.stack([F0, F0 + 3, F0 + 2], 1)]), root=np.repeat(q, (segs + 1) * 2, 0), c=np.tile([[.42, .1, .5]], (m, 1))))
    return o
def nape(H):
    """What shows below a helmet that has no mail hung from it."""
    p = H.roots(300, lambda q: scalp(q) * (q[:, 1] < 1.700) * (q[:, 2] > -.02), 81, .0044); r = np.random.default_rng(82); n = len(p); way = lambda q, n, t: down(n) * 1.0 + n * (.20 * (1 - t) ** 2 + .12 * t) + np.array([[0, -.3 * t, .20 * t]]); L = (.050 + .9 * np.maximum(p[:, 1] - 1.60, 0)) * r.uniform(.7, 1.2, n)
    s = H.roots(40, lambda q: scalp(q) * (q[:, 1] < 1.700) * (q[:, 2] > -.02), 84, .009); u = H.roots(160, lambda q: scalp(q) * (q[:, 1] < 1.700) * (q[:, 2] > -.02), 86, .0066); return [grow(H, u, way, .030 * r.uniform(.8, 1.2, len(u)), .0130, .0030, 3, 87, part=LOCK, dark=(.34, .50), twist=.15, taper=.8), grow(H, p, way, L, .0110 * r.uniform(.8, 1.2, n), .0060 * r.uniform(.2, 1., n), 6, 83, .0026, .0024, LOCK + LOOSE, .6, 6, dark=(.35, 1.)), grow(H, s, way, .070 * r.uniform(.6, 1.1, len(s)), .0085, .009, 5, 85, .0040, .0040, THIN + STRAY, dark=(.6, 1.), twist=.9)]
def bun(H, c=(0, 1.772, .035)):
    """The knot on the crown that steppe riders wear."""
    c = np.array(c); rng = np.random.default_rng(9); k = 130; a = rng.random(k) * 6.28; e = rng.uniform(-.6, 1.2, k); d = np.stack([np.cos(a) * np.cos(e), np.sin(e), np.sin(a) * np.cos(e)], 1); t = _norm(np.cross(d, rng.normal(size=(k, 3)) + [0, 2.2, 0])); segs = 5; q = np.linspace(-.95, .95, segs + 1); h = rng.uniform(.85, 1.05, k)
    D = np.stack([d * np.cos(u) + t * np.sin(u) for u in q], 1); P = c + D * np.array([.022, .019, .022]) * h[:, None, None]; return [strip(P, D, .0085, rng, LOCK + LOOSE, np.array([0, 1.765, .03]), .40 + .6 * (h - .85) / .2)]
def strip(P, N, width, rng, part, root, lit):
    """Ribbons along ready-made paths P (count, steps, 3) with outward directions N."""
    k, s = P.shape[:2]; T = _n3(np.gradient(P, axis=1)); S = _n3(np.cross(T, N)); tt = np.linspace(0, 1, s); col = rng.choice(np.asarray(part), k); w = np.broadcast_to(width, (k, s))[..., None]; base = ((np.arange(k) * s * 2)[:, None] + (np.arange(s - 1) * 2)[None]).ravel(); lit = np.broadcast_to(np.asarray(lit, float).reshape(-1, 1) if np.ndim(lit) == 1 else lit, (k, s))
    return dict(v=np.stack([P - S * w / 2, P + S * w / 2], 2).reshape(-1, 3), n=np.stack([_n3(N - S * .5), _n3(N + S * .5)], 2).reshape(-1, 3), t=np.repeat(T[:, :, None], 2, 2).reshape(-1, 3), uv=np.stack([np.stack([(col[:, None] + .03 + 0 * tt) / 8, (col[:, None] + .97 + 0 * tt) / 8], 2), np.repeat((.80 - .55 * tt)[None, :, None], k, 0).repeat(2, 2)], 3).reshape(-1, 2), f=np.concatenate([np.stack([base, base + 1, base + 3], 1), np.stack([base, base + 3, base + 2], 1)]), root=np.broadcast_to(root, (k * s * 2, 3)).copy() if np.ndim(root) == 1 else np.repeat(root.reshape(-1, 3), 2, 0), c=np.stack([np.repeat(lit[..., None], 2, 2).reshape(-1), np.repeat(rng.random(k), s * 2), np.full(k * s * 2, .5)], 1))
def braid(path, thick, seed, turns):
    """Three strands laid over one another along a path."""
    rng = np.random.default_rng(seed); n = 34; u = np.linspace(0, 1, n); path = np.asarray(path, float); C = np.stack([np.interp(u, np.linspace(0, 1, len(path)), path[:, i]) for i in range(3)], 1); from scipy.ndimage import gaussian_filter1d as G; C = G(C, 2.0, axis=0, mode='nearest'); T = _norm(np.gradient(C, axis=0)); X = _norm(np.cross(T, np.array([0, 0, 1.]) + T[:, ::-1] * .01)); Z = _norm(np.cross(X, T)); r = thick * np.interp(u, [0, .1, .8, 1], [1.05, 1, .75, .35]); PP, NN, WW = [], [], []
    for s in range(3):
        a = u * turns * 6.283 + s * 2.0944; c = C + X * (np.sin(a) * r * .62)[:, None] + Z * (np.sin(2 * a) * r * .36)[:, None]
        for q in range(4): b = q * 1.5708 + .4; o = X * np.cos(b) + Z * np.sin(b); PP.append(c + o * (r * .46)[:, None]); NN.append(o); WW.append(r * .98)
    tail = []; e = C[-1]; k = 16; a = rng.random(k) * 6.28; d = _norm(T[-1] + .28 * (X[-1] * np.cos(a)[:, None] + Z[-1] * np.sin(a)[:, None])); P2 = np.stack([e - T[-1] * .006 + d * t for t in np.linspace(0, .034, 5)], 1); N2 = np.repeat((X[-1] * np.cos(a)[:, None] + Z[-1] * np.sin(a)[:, None])[:, None], 5, 1); PP, NN, WW = np.stack(PP), np.stack(NN), np.stack(WW)
    return [strip(PP, NN, WW, rng, LOCK, PP, .80), strip(P2, N2, .0065, rng, LOCK + LOOSE, P2, .9)]
def bunch(H, c, r, seed):
    """Curls gathered beside the neck, as the kings wear them on silver and in the rock: small locks, each rolled up at its end."""
    rng = np.random.default_rng(seed); k = 150; c, r = np.array(c), np.array(r); i = np.arange(k) + .5; ph = np.arccos(1 - 2 * i / k); th = np.pi * (1 + 5 ** .5) * i; d = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1) + rng.normal(0, .09, (k, 3)); d = _norm(d); base = c + d * r * rng.uniform(.80, 1.04, k)[:, None]; g = _norm(np.array([[0, -1., 0]]) + d * d[:, 1:2] + rng.normal(0, .25, (k, 3))); s = _norm(np.cross(d, g)); u = np.linspace(0, 1, 9); a = u * 6.283 * 1.45; R0 = .0072 * rng.uniform(.8, 1.2, k); w = np.where(rng.random(k) < .5, 1, -1)
    P = np.stack([base + s * (w * R0 * (1 - .45 * q) * np.cos(b))[:, None] + d * (R0 * (1 - .45 * q) * np.sin(b) * .8)[:, None] + g * (.017 * (q - .4)) for q, b in zip(u, a)], 1); N = _n3(P - (base[:, None] + g[:, None] * (.017 * (u - .4))[None, :, None]) + d[:, None] * .002); return strip(P, N, .0078, rng, LOCK + LOOSE, c * [1, 1, .4] + [0, .03, 0], .45 + .55 * rng.random(k))

if __name__ == '__main__':
    H = Head(); say('head'); swept = combed(1.25, .25, .15); B = lambda s: bunch(H, (s * .087, 1.548, .046), (.036, .046, .044), 5 + s)
    jobs = {
        'locks': lambda: save('locks', hair(H, (.150, .165, .160, .55), .0100, .0030, .0036, 1.0), 1.56),
        'crop': lambda: save('crop', hair(H, (.034, .028, .024, .10), .0052, .0005, .0004, .8, .0094, 0., 71, (190, 1050, 120, 170), .35, 4, under=.018, way=forward)),
        'knot': lambda: save('knot', hair(H, (.105, .105, .090, .0), .0036, 0., .0005, 1.0, .0140, .004, 91, (150, 300, 50, 130), .25, 6) + bun(H)),
        'plait': lambda: save('plait', hair(H, (.110, .100, .085, .1), .0034, 0., .0004, 1.0, .0140, .002, 91, (150, 280, 50, 130), .25, 6, way=combed(.9, .35, .6)) + sum((braid([(s * .066, 1.612, .044), (s * .076, 1.575, .050), (s * .086, 1.520, .058), (s * .092, 1.470, .094), (s * .094, 1.415, .116), (s * .094, 1.360, .124), (s * .092, 1.310, .126)], .0105, 7 + s, 6.5) for s in (1, -1)), []), 1.58),
        'bunch': lambda: save('bunch', hair(H, (.125, .115, .090, .15), .0052, .0006, .0012, 1.0, .0140, 0., 91, (150, 290, 50, 130), .45, 6, way=swept) + [B(1), B(-1)], 1.56),
        'full': lambda: save('full', beard(H, .050, .50, .0085, .0006, wave=.0009, k=(420, 1050, 170, 620), clump=.42, width=.0052) + tache(H, .022)),
        'trim': lambda: save('trim', beard(H, .0145, .12, .0036, .0002, 1.518, (420, 1500, 160, 640), .0003, .22, segs=3, width=.0038) + tache(H, .0135, .0024)),
        'royal': lambda: save('royal', beard(H, .060, .30, .0090, .0006, k=(400, 620, 70, 620), wave=.0010, clump=.8, coil=(.0050, 1.25, .45), segs=8, width=.0062) + tache(H, .026, .0040, sweep=.8, droop=.35)),
        'tache': lambda: save('tache', tache(H, .027, .0042, (70, 110, 26), .60, .55, .15, 1.1)), 'long': lambda: save('long', tache(H, .050, .0050, (70, 120, 26), .62, .55, .70, 1.1)),
        'brows': lambda: save('brows', brows(H)), 'nape': lambda: save('nape', nape(H))}
    if not sys.argv[1:] or 'strands' in sys.argv: paint()
    for n in (sys.argv[1:] or jobs):
        if n in jobs: jobs[n]()
