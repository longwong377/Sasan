"""Paint for skin: blood close under it, pores that differ from place to place, the lines a hard life leaves, roots of hair, nails, dirt in the creases.

Everything is worked out in the pose the body was modelled in, point by point, from fine clay of the head and the hand and coarser clay of the rest.
Two reliefs are made, one for a man of twenty-five and one for a man of seventy; the game mixes them by age, and where a face is being pulled about.
"""
import numpy as np
from numba import njit, prange
from sdf import Clay, spline
from noise import noise, fbm, ridge, cells, step, mix
from frame import UA, FA, HD, TH, SH, FT, S, W
import face as Fa, man

# ---- Fine clay -----------------------------------------------------------------------------------
@njit(parallel=True, fastmath=True, cache=True)
def _tri(d, o, s, p, out):
    nx, ny, nz = d.shape
    for a in prange(len(p)):
        x, y, z = (p[a, 0] - o[0]) / s, (p[a, 1] - o[1]) / s, (p[a, 2] - o[2]) / s
        i, j, k = min(max(int(np.floor(x)), 0), nx - 2), min(max(int(np.floor(y)), 0), ny - 2), min(max(int(np.floor(z)), 0), nz - 2); x = min(max(x - i, 0.), 1.); y = min(max(y - j, 0.), 1.); z = min(max(z - k, 0.), 1.)
        out[a] = ((d[i, j, k] * (1 - z) + d[i, j, k + 1] * z) * (1 - y) + (d[i, j + 1, k] * (1 - z) + d[i, j + 1, k + 1] * z) * y) * (1 - x) + ((d[i + 1, j, k] * (1 - z) + d[i + 1, j, k + 1] * z) * (1 - y) + (d[i + 1, j + 1, k] * (1 - z) + d[i + 1, j + 1, k + 1] * z) * y) * x
class Fine:
    """One evenly spaced block of clay, quick to ask."""
    def __init__(s, lo, hi, st, *fns):
        s.c = Clay(*(np.arange(a, b, st) for a, b in zip(lo, hi)), .03); [f(s.c) for f in fns]; s.o = np.array([a[0] for a in (s.c.X, s.c.Y, s.c.Z)]); s.st = st; s.half = s.o[0] >= -.001
    def at(s, p): q = np.ascontiguousarray(p, float); q = np.stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]], 1) if s.half else q; o = np.empty(len(q)); _tri(s.c.d, s.o, s.st, q, o); return o
    def normal(s, p, h): g = np.stack([s.at(p + np.eye(3)[i] * h) - s.at(p - np.eye(3)[i] * h) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def snap(s, p, n=4, most=.004):
        for _ in range(n): p = p - s.normal(p, .0012) * np.clip(s.at(p), -most, most)[:, None]
        return p
def near(p, c, r): return np.exp(-(((p - np.asarray(c)) / np.asarray(r)) ** 2).sum(1))

# ---- Lines in the skin ------------------------------------------------------------------------------
@njit(parallel=True, fastmath=True, cache=True)
def _lines(p, A, B, a0, a1, w, g, out, reach):
    n = len(A)
    for i in prange(len(p)):
        x, y, z = p[i, 0], p[i, 1], p[i, 2]; low = 0.; high = 0.; best = 1e9; deep = 0.
        for s in range(n + 1):
            if s == n or (s > 0 and g[s] != g[s - 1]):          # one whole line done: its nearest point counts, once
                if best < reach:
                    k = (-np.exp(-best * 1.5) + .42 * np.exp(-((best - 2.2) / 1.5) ** 2)) * deep
                    if k * deep < 0 and deep > 0: low = min(low, k)
                    elif deep > 0: high = max(high, k)
                    else: high = max(high, -np.exp(-best * best) * deep)
                best = 1e9
                if s == n: break
            dx, dy, dz = B[s, 0] - A[s, 0], B[s, 1] - A[s, 1], B[s, 2] - A[s, 2]; qx, qy, qz = x - A[s, 0], y - A[s, 1], z - A[s, 2]; l2 = dx * dx + dy * dy + dz * dz; m = reach * w[s] + np.sqrt(l2)
            if qx * qx + qy * qy + qz * qz > m * m: continue
            t = (qx * dx + qy * dy + qz * dz) / max(l2, 1e-14); t = 0. if t < 0 else 1. if t > 1 else t; qx -= dx * t; qy -= dy * t; qz -= dz * t; r = np.sqrt(qx * qx + qy * qy + qz * qz) / w[s]
            if r < best: best = r; deep = a0[s] + (a1[s] - a0[s]) * t
        out[i] += low + high * (1. if low == 0. else .3)
class Lines:
    """Creases drawn on the skin: each a list of points with a depth and a width, fading at both ends."""
    def __init__(s, fine): s.fine = fine; s.A, s.B, s.a0, s.a1, s.w, s.g = [], [], [], [], [], []; s.k = 0
    def add(s, pts, deep, wide, taper=.30, n=8, snap=True):
        P, _ = spline(pts, [1.] * len(pts), n); P = s.fine.snap(P) if snap else P; t = np.linspace(0, 1, len(P)); a = deep * np.clip(np.minimum(t, 1 - t) / taper, 0, 1) ** .7; s.A.append(P[:-1]); s.B.append(P[1:]); s.a0.append(a[:-1]); s.a1.append(a[1:]); s.w.append(np.full(len(P) - 1, wide)); s.g.append(np.full(len(P) - 1, s.k)); s.k += 1
    def __call__(s, p, reach=5.):
        o = np.zeros(len(p));
        if s.A: _lines(np.ascontiguousarray(p), *(np.concatenate(x) for x in (s.A, s.B, s.a0, s.a1, s.w)), np.concatenate(s.g).astype(float), o, reach)
        return o
def wrinkles(F, old):
    """Where faces fold. old 0..1: how long it has been folding there."""
    L = Lines(F); r = np.random.default_rng(12); k = .18 + .82 * old; E = Fa.EYE
    for i in range(6):                                                                                    # forehead, broken lines that sink toward the temple
        y = 1.6925 + i * .0068 + r.normal(0, .0005); d = (.00050, .00062, .00066, .00058, .00042, .00024)[i] * k
        for a, b in ((.000, .022 + r.random() * .008), (.024 + r.random() * .006, .047 + r.random() * .006)): x = np.linspace(a, b, 6); L.add(np.stack([x, y + .0030 * np.sin(np.clip((x - .004) / .040, 0, 1) * 3.0) - .06 * np.maximum(x - .036, 0) + r.normal(0, .0005, 6), np.full(6, -.085) + 9 * x * x], 1), d * r.uniform(.7, 1.1), .00062, .35 if a else .12)
    L.add([(.0068, 1.6660, -.0955), (.0082, 1.6735, -.0975), (.0098, 1.6810, -.0955), (.0092, 1.6880, -.092)], .00075 * (.30 + .70 * old), .00075, .4); L.add([(.0105, 1.6690, -.0955), (.0135, 1.6755, -.0965), (.0142, 1.6820, -.094)], .00036 * k, .0006, .4); L.add([(0, 1.6630, -.0935), (.0045, 1.6625, -.0930), (.0092, 1.6640, -.0890)], .00055 * k, .0007, .3)
    for i, (a, l) in enumerate(((52, .012), (30, .016), (10, .020), (-12, .021), (-32, .018), (-50, .013))):      # crow's feet
        a = np.radians(a); t = np.linspace(0, 1, 5); L.add(np.stack([.0502 + np.cos(a) * l * t * .85, 1.6545 + .003 * np.sin(a) + np.sin(a) * l * t - .0018 * t * t, -.0665 + .020 * t], 1), (.00026, .00046, .00058, .00056, .00044, .00030)[i] * (.12 + .88 * old), .00052, .45)
    for i, (dy, d) in enumerate(((-.0072, .00022), (-.0094, .00036), (-.0128, .00046))): x = np.linspace(.0195 + .001 * i, .0455 + .0015 * i, 7); t = (x - .0195) / .026; L.add(np.stack([x, 1.6555 + dy - .0035 * np.sin(np.pi * t ** .9) * (1 + .15 * i), np.full(7, -.0815) + 14 * np.maximum(x - .030, 0) ** 2], 1), d * (.22 + .78 * old), .0006, .4)
    for i, dy in enumerate((.0062, .0074, .0088)): x = np.linspace(.0205, .0465, 7); t = (x - .0205) / .026; L.add(np.stack([x, 1.6540 + dy * np.sin(np.pi * t ** .85) ** .6 + .0010 * t, np.full(7, -.0835) + 14 * np.maximum(x - .030, 0) ** 2], 1), (.00018, .00030, .00016)[i] * (.4 + .6 * old), .00045, .35)
    N = np.array([(.0192, 1.6165, -.0915), (.0230, 1.6085, -.0900), (.0275, 1.6000, -.0880), (.0318, 1.5905, -.0835), (.0345, 1.5800, -.0785), (.0352, 1.5710, -.0755)]); L.add(N if old > .5 else N[:4], .00085 * (.10 + .90 * old), .0011, .35); L.add(N[1:] + [.0050, .0010, .004], .00042 * old, .0008, .5)
    L.add([(.0282, 1.5760, -.0810), (.0305, 1.5690, -.0785), (.0315, 1.5600, -.0765), (.0300, 1.5520, -.0755)], .00070 * old + .00012, .0009, .4); L.add([(0, 1.5615, -.0945), (.0090, 1.5625, -.0935), (.0185, 1.5665, -.0890)], .00045 * (.4 + .6 * old), .0010, .4)
    for x0, y0, y1, d in ((.0435, 1.6180, 1.5900, .00034), (.0500, 1.6230, 1.5850, .00044), (.0560, 1.6200, 1.5780, .00040), (.0475, 1.6000, 1.5700, .00030)): t = np.linspace(0, 1, 6); L.add(np.stack([x0 - .0040 * np.sin(np.pi * t) + r.normal(0, .0006, 6), y0 + (y1 - y0) * t, np.interp(x0, [.04, .06], [-.066, -.032]) + .008 * t], 1), d * old, .0008, .5)
    for x in (.004, .0088, .0128, .0165, .0200, .0232): L.add([(x, 1.5915 - .10 * max(x - .006, 0) + .001 * r.random(), -.1000 + 12 * x * x), (x * 1.05, 1.5870 - .22 * max(x - .008, 0), -.1010 + 12 * x * x)], .00028 * old, .0005, .5)
    for y, d in ((1.5330, .00030), (1.5170, .00055), (1.5010, .00060), (1.4880, .00035)): x = np.linspace(0, .058, 9); L.add(np.stack([x, y + 5 * x * x + r.normal(0, .0007, 9), -.052 + 13 * x * x], 1), d * (.35 + .65 * old), .0011, .25)
    L.add([(.0735, 1.6640, -.0060), (.0745, 1.6520, -.0050), (.0735, 1.6400, -.0050), (.0715, 1.6280, -.0040)], .00050 * (.35 + .65 * old), .0008, .3)
    return L
def handlines(F):
    """Creases over the finger joints, across the palm, and veins that stand up on the back of the hand."""
    L, V = Lines(F), Lines(F); r = np.random.default_rng(5); out = HD.dir(1, 0, 0)
    for f in man.FINGERS:
        j = [HD(*p) for p in man.finger(f)]
        for i, (n, d) in ((1, (7, .00040)), (2, (5, .00030)), (0, (4, .00013))):
            a, b = j[i] - (j[i - 1] if i else HD(.017, -.06, man.FINGERS[f][0])), j[i + 1] - j[i]; ax = a / np.linalg.norm(a) + b / np.linalg.norm(b); ax /= np.linalg.norm(ax); sd = HD.dir(0, 0, 1); bk = np.cross(ax, sd); bk = bk * np.sign(bk @ out)
            for q in range(n): o = (q - (n - 1) / 2) * .0021 + r.normal(0, .0002); t = np.linspace(-1, 1, 7); e = r.uniform(.6, 1.) * (1 - .10 * abs(q - n / 2)); L.add(j[i] + bk * (.0092 * np.sqrt(1 - (t * .8) ** 2))[:, None] + sd * (t * .0088 * e)[:, None] + ax * (o * (1 + .35 * t * t) + r.normal(0, .00012, 7))[:, None], d * r.uniform(.6, 1.1), .00042, .35)
            if i:
                for o in (-.0010, .0011): t = np.linspace(-1, 1, 6); L.add(j[i] - bk * (.0090 * np.sqrt(1 - (t * .85) ** 2))[:, None] + sd * (t * .0088)[:, None] + ax * o, .00042, .0005, .2)
    t0, t1, t2, t3 = (HD(*p) for p in man.THUMB); ax = (t3 - t1) / np.linalg.norm(t3 - t1); sd = np.cross(ax, HD.dir(.55, 0, -.8)); sd /= np.linalg.norm(sd); bk = np.cross(ax, sd); bk = bk * np.sign(bk @ HD.dir(.5, 0, -.8))
    for q in range(6): t = np.linspace(-1, 1, 7); L.add(t2 + bk * (.0105 * np.sqrt(1 - (t * .8) ** 2))[:, None] + sd * (t * .0095)[:, None] + ax * (q - 2.5) * .0021, .00036, .00042, .35)
    P = lambda l: [HD(*p) for p in l]; L.add(P([(-.010, -.030, -.030), (-.014, -.040, -.012), (-.012, -.022, -.002), (-.010, -.008, .002)]), .0009, .0009, .2); L.add(P([(-.008, -.064, -.034), (-.008, -.056, -.010), (-.008, -.044, .014), (-.008, -.036, .028)]), .0007, .0008, .2); L.add(P([(-.006, -.078, -.014), (-.006, -.070, .002), (-.006, -.066, .018), (-.006, -.066, .032)]), .0007, .0008, .2)
    for l in ([(.014, -.004, .010), (.019, -.026, .012), (.021, -.044, .004), (.022, -.062, .0005)], [(.021, -.044, .004), (.022, -.058, .016), (.020, -.074, .020)], [(.015, -.010, -.010), (.020, -.030, -.010), (.022, -.050, -.018), (.021, -.070, -.0195)], [(.020, -.030, -.010), (.021, -.040, .002)]): V.add(P(l), -.0008, .0016, .25)
    return L, V

def nail(q):
    """How far a point lies in from the edge of the nearest nail (0 outside, 1 well inside), and where along it (0 root, 1 tip)."""
    m = np.zeros(len(q)); e = np.zeros(len(q)); c = [(man.finger(f)[2], man.finger(f)[3], np.array([1., 0, 0]), .0058 * (.45 + .55 * man.FINGERS[f][1]), .0062) for f in man.FINGERS] + [(man.THUMB[2], man.THUMB[3], np.array([.45, 0, -.89]), .0074, .0076)]
    for a, b, bk, hw, hl in c:
        a, b = HD(*a), HD(*b); d = (b - a) / np.linalg.norm(b - a); bk = HD.dir(*bk); bk = bk - d * (bk @ d); bk /= np.linalg.norm(bk); sd = np.cross(d, bk); o = q - (b + d * .0012); u, v, h = (o @ sd) / hw, (o @ d) / hl, o @ bk; r = (np.abs(u) ** 2.6 + np.abs(np.where(v < 0, v, v * .96)) ** 2.6) ** (1 / 2.6); on = (h > .0015) & (r < 1.6) & (np.abs(h) < .02); k = np.where(on, 1.0 - r, -1); better = k > m - 1e-9; e = np.where(on & better, v, e); m = np.where(on, np.maximum(m, k), m)
    return m, e

def eyebrow(ax): return 1.6752 + .0056 * np.sin(np.clip((ax - .008) / .046, 0, 1) * 2.55) - .16 * np.maximum(ax - .043, 0) - .0016
def surface(clay, tone=(.400, .232, .148), hair=(.018, .012, .009)):
    """clay: the whole body. Returns f(points, normals) -> what to paint there."""
    tone = np.array(tone); hair = np.array(hair)
    HE = Fine((0, 1.485, -.132), (.100, 1.782, .128), .0008, man.neck, lambda c: Fa.head(c, True)); lo, hi = HD(0, -.075, -.01) - .092, HD(0, -.075, -.01) + .092; HA = Fine(lo, hi, .0009, man.arm, man.hand); young, old = wrinkles(HE, 0.), wrinkles(HE, 1.); hl, hv = handlines(HA)
    def f(p, n):
        N = len(p); y0 = p[:, 1] - .3 * p[:, 2]; arm = (p - S) @ UA.R; hs = (p - W) @ HD.R; isH = p[:, 1] - .10 * np.abs(p[:, 2]) > 1.500; isF = (p[:, 0] > .45) & (hs[:, 1] < .030) & (np.abs(hs[:, 1] + .075) < .10); rest = ~isH & ~isF
        out = dict(color=np.zeros((N, 3)), normal=n.copy(), old=n.copy(), ao=np.ones(N), rough=np.full(N, .55), mask=np.zeros((N, 3)))
        for k, F, g in ((isH, HE, head), (isF, HA, hand), (rest, None, body)):
            if not k.any(): continue
            P, M = p[k], n[k]; at = F.at if F else clay.sample; q = P.copy()
            for _ in range(3): q = q - M * np.clip(at(q), -.004, .004)[:, None]
            h = F.normal(q, .0009) if F else clay.normal(q, .0011); h = np.where((h * M).sum(1, keepdims=True) < .1, M, h)
            ao = np.clip(1 - np.clip(sum(np.maximum(d - at(P + M * d), 0) / d * w for d, w in ((.0025, .16), (.006, .24), (.014, .26), (.028, .20), (.06, .10) if not F else (.028, .001))), 0, 1), 0, 1) ** 1.15
            r = g(q, h, M, ao)
            for a in out: out[a][k] = r[a]
        return out
    def bend(q, h, H, e=.00016):
        """Turn the surface by the slope of a height H(points)."""
        t1 = np.cross(h, np.array([.3, .9, .2])); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(h, t1); g1 = (H(q + t1 * e) - H(q - t1 * e)) / (2 * e); g2 = (H(q + t2 * e) - H(q - t2 * e)) / (2 * e); o = h - t1 * np.clip(g1, -1.4, 1.4)[:, None] - t2 * np.clip(g2, -1.4, 1.4)[:, None]; return o / np.linalg.norm(o, axis=1, keepdims=True)
    def grain(q, size, deep, seed):
        """Skin close to: a net of fine lines between little cushions, with a pit where some of the lines meet."""
        a, b, i = cells(q + .00012 * np.stack([noise(q, 900, seed + 5), noise(q, 900, seed + 6), noise(q, 900, seed + 7)], 1), 1 / size, seed); return -deep * .55 * np.exp(-((b - a) / .16) ** 2) - deep * (.5 + i) * np.exp(-(a / .22) ** 2) * (i > .35)
    def head(q, h, M, ao):
        x, y, z = q.T; ax = np.abs(x); a3 = np.stack([ax, y, z], 1); nose = near(a3, (.004, 1.620, -.108), (.020, .024, .026)); T = near(a3, (.022, 1.612, -.092), (.020, .022, .024)); fore = step(1.682, 1.692, y) * step(-.02, -.05, z); chin = near(a3, (.004, 1.552, -.092), (.024, .016, .022)); rb = np.linalg.norm(a3 - Fa.EYE, axis=1); eye = step(.028, .017, rb); scalp0 = step(1.70, 1.74, y); neck = step(1.545, 1.525, y - .3 * z)
        m, _ = Fa.lips(ax); up, dn = Fa.border(ax); dy = y - m; wobl = .0004 * noise(q, 420, 71); onlip = np.where(dy > 0, step(up + .0014, up - .0020, dy + 1.6 * wobl), step(dn + .0016, dn - .0030, -dy + 1.6 * wobl)) * (ax < .0268) * (z < -.066) * step(.0268, .0245, ax); u, w = Fa.lids(ax); hy = y - Fa.EYE[1]; onlid = (rb < .0168) & (ax > .0165) & (ax < .0490) & (z < -.056)
        pocket = (rb < Fa.BALL + .0010) & (np.abs(hy - (u + w) / 2) > (u - w) / 2 - .0002); inm = np.sqrt((ax / .0236) ** 2 + ((y - 1.5790) / .0140) ** 2 + ((z + .0660) / .0205) ** 2) < 1.0; inside = pocket | inm; hole = step(.0013, .0002, Fa.nostril(ax, y, z)) * (y < 1.618); nos = hole > .5
        big = np.clip(.62 + .80 * nose + .75 * T + .35 * fore + .55 * chin - .6 * eye, .05, 1.35) * (1 - .8 * neck) * (1 - onlip)
        sel = big > .02
        def fine(s, age):
            o = np.zeros(len(s)); g = grain(s, .00096, .000125, 3) * big * (1 + .35 * age) + grain(s, .00052, .000046, 23) * (1 - onlip) * (1 - .3 * big); o += g + .000050 * fbm(s, 210, 2, 8) * (1 - eye) + (.00012 + .00010 * age) * chin * fbm(s, 330, 2, 61)
            sx = np.stack([np.abs(s[:, 0]) + .0011 * noise(s, 160, 66), s[:, 1] * .16, s[:, 2] * .30], 1); lp = ridge(sx, 640, 2, 12); o += onlip * (-.00046 * np.clip(-lp + .15, 0, 1) - .00016 * np.clip(noise(s, (200, 900, 200), 14), 0, 1)) * (1 + .5 * age)
            e_ = np.stack([s[:, 0] * .35, s[:, 1], s[:, 2] * .35], 1); o += -.000085 * np.clip(ridge(e_, 1150, 2, 31), 0, 1) * eye * (1 - .3 * age); o += (-.00006 - .00010 * age) * np.clip(ridge(np.stack([s[:, 0] * .5, s[:, 1] * 1.3, s[:, 2] * .5], 1), 520, 2, 33) - .1, 0, 1) * neck
            if age: o += -.00016 * np.clip(ridge(s + .002 * np.stack([noise(s, 90, 5)] * 3, 1), 300, 2, 91), 0, 1) * step(-.075, -.05, z) * step(1.66, 1.63, y) - .00010 * np.clip(ridge(s, 520, 2, 92), 0, 1) * (1 - eye * .6)
            return o
        H0 = lambda s: fine(s, 0.) + young(s); H1 = lambda s: fine(s, 1.) + old(s); w0, w1 = young(q), old(q); hn, hold = bend(q, h, H0), bend(q, h, H1); hn = np.where(inside[:, None], M, hn); hold = np.where(inside[:, None], M, hold)
        # ---- colour. Forehead sallow, middle of the face full of blood, jaw grey with roots, throat pale
        c = np.repeat(tone[None], len(q), 0); warm = fbm(q, 58, 4, 1); c = c * (1 + .13 * warm + .13 * fbm(q, 230, 3, 2))[:, None]; fleck = fbm(q, 640, 3, 19); c = c * (1 + fleck[:, None] * np.array([.10, .16, .18])); c = mix(c, c * np.array([1.05, 1.02, .84]), np.clip(fore * .75 + .35 * step(-.1, .5, fbm(q, 34, 3, 44)), 0, 1))
        blood = 0.;
        for a, r, k in (((0, 1.6170, -.113), (.013, .010, .014), .75), ((.0145, 1.6120, -.097), (.008, .009, .010), .70), ((.040, 1.6200, -.070), (.021, .015, .026), .75), ((.052, 1.6300, -.050), (.016, .012, .024), .35), ((.084, 1.6520, .020), (.012, .036, .026), .90), ((.0, 1.5480, -.092), (.020, .010, .02), .35), ((.0300, 1.6600, -.084), (.020, .006, .02), .30)): blood = blood + k * near(a3, a, r)
        blood = np.clip(blood * (1 + .75 * fbm(q, 95, 4, 55)) + .35 * np.clip(fbm(q, 70, 3, 57) - .10, 0, 1) * step(1.66, 1.60, y) * (1 - neck), 0, 1.1); c = c * (1 - blood[:, None] * np.array([.02, .36, .40]))
        thread = np.clip(ridge(q + .0016 * np.stack([noise(q, 210, 5), noise(q, 210, 6), noise(q, 210, 7)], 1), 330, 2, 77) - .90, 0, .1) / .1 * np.clip(T * .7 + nose * .9 + near(a3, (.042, 1.620, -.068), (.018, .012, .024)) * .8 - .25, 0, 1); c = mix(c, c * np.array([1.0, .52, .50]), np.clip(thread, 0, 1) * .55)
        socket = np.clip(near(a3, (.0300, 1.6440, -.080), (.0170, .0060, .02)) * .85 + near(a3, (.0195, 1.6560, -.085), (.0060, .0110, .02)) * .75 + near(a3, (.0330, 1.6630, -.082), (.0170, .0052, .02)) * .55, 0, 1); c = c * (1 - socket[:, None] * np.array([.24, .34, .27]))
        jaw = step(1.602, 1.580, y - .35 * np.maximum(ax - .034, 0)) * step(1.512, 1.535, y - .25 * z) * step(.014, -.006, z); c = c * (1 - (jaw * (1 - onlip))[:, None] * np.array([.17, .135, .075])); c = mix(c, c * np.array([1.06, .92, .86]), neck * .6 + 0.)
        sun = np.clip(-h[:, 2] * .45 + h[:, 1] * .75 + .10, 0, 1) * step(1.585, 1.625, y - .2 * z) * (1 - eye * .7); c = c * (1 - (sun * (.55 + .45 * fbm(q, 48, 3, 56)))[:, None] * np.array([.22, .31, .36]))
        vein = np.clip(ridge(q + .010 * np.stack([noise(q, 32, 5)] * 3, 1), (44, 60, 44), 1, 7) - .90, 0, .1) / .1 * (near(a3, (.066, 1.690, -.030), (.012, .022, .024)) + .5 * neck); c = mix(c, c * np.array([.86, .95, 1.08]), np.clip(vein, 0, 1) * .5)
        # lips: brown-red, darker toward the mouth, dry and pale where they split
        dry = np.clip(ridge(np.stack([ax + .0011 * noise(q, 160, 66), y * .16, z * .3], 1), 640, 2, 12), -1, 1); lp = np.array([.262, .124, .086]) * (1 + .24 * dry + .16 * fbm(q, 300, 2, 13))[:, None] * (1 - .42 * step(.0040, .0004, np.abs(dy)))[:, None]; lp = mix(lp, np.array([.33, .19, .135]), np.clip(fbm(q, (900, 300, 500), 2, 15) - .25, 0, 1) * .8); c = mix(c, lp, onlip * .82); c = mix(c, c * .40, np.clip(np.exp(-(dy / .0010) ** 2) * (ax < .0275) * (z < -.070), 0, 1) * .75)
        # wet rims of the lids, the pink corner, nostrils
        rim = np.exp(-(np.minimum(np.abs(hy - u), np.abs(hy - w)) / .0010) ** 2) * onlid * (rb < .0150); c = mix(c, np.array([.40, .155, .125]), np.clip(rim, 0, 1) * .75); c = mix(c, np.array([.44, .14, .11]), np.clip(near(a3, (.0172, 1.6530, -.0785), (.0022, .0020, .004)), 0, 1) * .8); c = mix(c, c * np.array([.86, .46, .40]), np.clip(near(a3, (.0078, 1.6070, -.1015), (.0056, .0050, .0080)), 0, 1) * .45); c = mix(c, np.array([.180, .070, .050]) * np.clip(1.05 - (y - 1.6045) / .0100, .25, 1)[:, None], hole * .85)
        # pores and creases hold dirt; moles; marks of the sun
        pit = np.clip(-grain(q, .00092, 1., 3), 0, 1) * np.clip(big - .25, 0, 1); c = c * (1 - .30 * pit)[:, None]; c = c * (1 - np.clip(-w0 / .00030, 0, 1) * .38)[:, None]
        sp = cells(q, 62, 3); c = mix(c, c * np.array([.55, .42, .36]), np.where(sp[2] > .92, step(.070, .040, sp[0]), 0) * .75); fr = cells(q, 210, 8); c = mix(c, c * np.array([.80, .68, .60]), np.where(fr[2] > .62, step(.34, .12, fr[0]), 0) * (.25 + .75 * step(1.60, 1.64, y)) * step(-.02, -.05, z) * .55)
        # ---- where hair grows, drawn as roots and short hairs lying the way they grow
        def hairs(across, along, fa, fl, sd, cut): return step(cut - .22, cut + .18, .62 * ridge(np.stack([across * fa, along * fl, 0 * along], 1), 1, 1, sd) + .38 * noise(np.stack([across * fa * 1.9, along * fl * 1.3, 0 * along], 1), 1, sd + 3))
        ang = np.arctan2(ax, -(z + .010)); arc = ang * .072; wav = .0016 * noise(q, 120, 9)
        ln = eyebrow(ax); th = .0052 - .0024 * step(.022, .056, ax); rag = .00095 * noise(np.stack([ax * .8 + y, y - .5 * ax, z], 1), (900, 520, 520), 21); dirn = np.where(ax < .020, 1.0, .30); br = np.exp(-(np.abs(y - ln + rag) / th) ** 2.2) * step(.0075, .0150, ax + rag * 2) * (1 - step(.052, .062, ax)) * step(-.034, -.050, z) * (.62 + .38 * hairs(y - dirn * ax, ax + .4 * y, 1500, 150, 24, .10))
        lash = np.exp(-((hy - u - .0002) / .0008) ** 2) * onlid + .40 * np.exp(-((hy - w + .0002) / .0006) ** 2) * onlid * hairs(ax, y, 1700, 300, 27, .0)
        edge = .0030 * noise(q, 85, 41) + .0016 * noise(q, 320, 42); fr_ = step(1.6085, 1.5880, y + edge - .45 * np.maximum(ax - .030, 0) + .06 * np.maximum(-z - .06, 0) - .35 * np.maximum(z + .045, 0)); grown = fr_ * step(1.503, 1.530, y + edge - .25 * z) * step(.013, -.005, z)
        bare = near(a3, (.0430, 1.6080, -.062), (.0180, .0130, .03)); soul = near(a3, (.0135, 1.5640, -.092), (.0065, .0050, .02)); mus = near(a3, (.0110, 1.5955, -.099), (.0190, .0070, .02)) * step(1.6035, 1.6000, y + .3 * edge); bd = np.clip(grown * (1 - .85 * bare) * (1 - .45 * soul) + 1.1 * mus, 0, 1) * (1 - np.clip(onlip * 1.4, 0, 1)) * np.where(nos | ((z < -.1045) & (y > 1.601)), 0, 1) * (1 - np.clip(1.8 * near(a3, (.083, 1.632, .012), (.011, .030, .022)), 0, 1))
        stub = .50 * hairs(arc + wav, y, 1150, 210, 5, .05) + .50 * step(.42, .16, cells(np.stack([q[:, 0], q[:, 1] * .55, q[:, 2]], 1), 950, 6)[0]); bd = bd * (.30 + .70 * stub)
        sang = np.arctan2(ax, -(z - .005)); line = 1.722 - .030 * step(.55, 1.05, sang) - .085 * step(1.05, 1.45, sang) - .045 * step(1.5, 2.1, sang); sc = step(-.004, .026, y - line + .0045 * noise(q, 120, 7) + .0022 * noise(q, 420, 17)) * (1 - np.clip(1.7 * near(a3, (.084, 1.642, .016), (.012, .040, .024)), 0, 1)); sc = np.clip(sc, 0, 1) * (.42 + .58 * hairs(sang * .085 + wav, y + .7 * z, 1050, 120, 35, .0))
        mask = np.stack([np.clip(br + lash, 0, 1), np.clip(bd, 0, 1), np.clip(sc, 0, 1)], 1) * (~inside)[:, None]
        c = np.where(pocket[:, None], np.array([.20, .060, .050]), c); c = np.where(inm[:, None], np.array([.13, .028, .024]), c)
        c = c * (.50 + .50 * ao)[:, None] ** .75; c = mix(c, c * np.array([.60, .52, .46]), np.clip(fbm(q, 16, 4, 30) * .8 + (1 - ao) * .6 - .20, 0, 1) * .40)
        cav = np.clip(1 + np.minimum(w0, 0) / .00055, .45, 1) * (1 - .22 * pit); cavo = np.clip(1 + np.minimum(w1, 0) / .00080, .30, 1)
        oil = np.clip(nose * .9 + near(a3, (.012, 1.700, -.086), (.034, .016, .03)) * .7 + chin * .45 + near(a3, (.045, 1.632, -.058), (.018, .010, .026)) * .55 + eye * .30, 0, 1); rough = .60 - .20 * oil + .07 * fbm(q, 150, 3, 88) + .10 * pit; rough = mix(rough, .36 + .16 * np.clip(dry, 0, 1), onlip); rough = np.where(inside, .25, rough); rough = mix(rough, .22, np.clip(rim, 0, 1) * .8)
        return dict(color=np.clip(c, 0, 1), normal=hn, old=hold, ao=np.where(inside, .38, ao * cav), rough=np.clip(rough, .15, 1), mask=mask)
    def hand(q, h, M, ao):
        l = (q - W) @ HD.R; nl, na = nail(q); on = step(.02, .10, nl); back = step(-.2, .5, h @ HD.dir(1, 0, 0)); palm = 1 - back; ln, vn = hl(q), hv(q); thin = step(.02, -.01, l[:, 1])
        def H(s):
            k = grain(s, .00125, .000080, 3) * (1 - on) + grain(s, .00060, .000025, 23) * (1 - on) - .000060 * np.clip(ridge(np.stack([(s - W) @ HD.dir(1, 0, 0), (s - W) @ HD.dir(0, 1, 0) * 1.6, (s - W) @ HD.dir(0, 0, 1) * .7], 1), 420, 2, 31), 0, 1) * back * (1 - on)
            m, e = nail(s); k = k + np.where(m > 0, .00034 * step(0, .10, m), 0) - .00030 * np.exp(-(m / .07) ** 2) * (m > -.5) * (e < .75) * (m != 0) + .000018 * step(.08, .2, m) * ridge(np.stack([(s - W) @ HD.dir(0, 0, 1), 0 * m, 0 * m], 1), 1500, 1, 4)
            return k + (hl(s) + hv(s)) * (1 - on)
        hn = bend(q, h, H); c = np.repeat(tone[None], len(q), 0) * (1 + .15 * fbm(q, 60, 4, 1) + .10 * fbm(q, 240, 3, 2))[:, None]; red = np.zeros(len(q))
        for g in man.FINGERS:
            j = man.finger(g)
            for i, k in ((0, .65), (1, .65), (2, .50)): red += k * near(q, HD(*(j[i] + np.array([.006, 0, 0]))), (.0105, .0105, .0105))
            red += .70 * near(q, HD(*j[3]), (.010, .010, .010))
        red += .6 * near(q, HD(*man.THUMB[2]), (.013, .013, .013)) + .6 * near(q, HD(*man.THUMB[3]), (.012, .012, .012)) + .45 * palm; red = np.clip(red * (1 + .6 * fbm(q, 110, 3, 5)), 0, 1.1); c = c * (1 - red[:, None] * np.array([.03, .30, .30])); c = c * (1 - (back * (.5 + .5 * fbm(q, 45, 3, 56)))[:, None] * np.array([.24, .30, .34])); c = mix(c, c * np.array([.84, .96, 1.06]), np.clip(vn / .0005, 0, 1) * back * .55); c = c * (1 - np.clip(-ln / .0004, 0, 1) * (.30 + .18 * palm))[:, None]
        body = near(l, (.0, 0, 0), (1, 1, 1)); hd = back * step(-.070, -.020, l[:, 1]) * step(-.036, -.01, -np.abs(l[:, 2] - .012)) * .40; st = step(.55, .85, ridge(q @ np.array([[1, .3, 0], [0, 1, .2], [.2, 0, 1]]), (640, 190, 640), 1, 13)); c = mix(c, hair * 1.8 + c * .3, np.clip(hd * st, 0, .6))
        nc = mix(np.repeat(np.array([[.47, .25, .185]]), len(q), 0), np.array([.60, .47, .36]), step(.70, .86, na)); nc = mix(nc, np.array([.55, .36, .29]), step(-.62, -.80, na)); c = mix(c, nc * (1 + .08 * fbm(q, 300, 2, 6))[:, None], on); c = c * (1 - .55 * np.exp(-((nl - .02) / .05) ** 2) * (nl != 0))[:, None]; dirt = np.clip(fbm(q, 30, 4, 30) * .9 + (1 - ao) * .7 - .10, 0, 1); c = mix(c, c * np.array([.55, .47, .40]), dirt * .55)
        c = c * (.50 + .50 * ao)[:, None] ** .75; cav = np.clip(1 + np.minimum(ln, 0) / .0006, .45, 1); rough = np.where(on > .5, .34, .60 + .08 * fbm(q, 130, 3, 88) - .06 * palm); return dict(color=np.clip(c, 0, 1), normal=hn, old=hn, ao=ao * cav, rough=np.clip(rough, .2, 1), mask=np.zeros((len(q), 3)))
    def body(q, h, M, ao):
        x, y, z = q.T; c = np.repeat(tone[None], len(q), 0) * (1 + .15 * fbm(q, 26, 3, 1) + .11 * fbm(q, 140, 3, 2))[:, None]; red = .30 * near(q, UA(0, -.29, .03), (.03, .03, .03)) + .35 * near(q, TH(0, -.43, -.05), (.04, .04, .03)) + .35 * near(q, FT(0, -.06, .06), (.04, .03, .03)) + .3 * near(q, FT(0, -.06, -.16), (.05, .02, .03)); c = mix(c, c * np.array([1.08, .72, .64]), np.clip(red, 0, 1)); arm = (q - S) @ UA.R; av = step(.30, .36, -arm[:, 1]) * (x > .3)
        vein = np.clip(ridge(q + .02 * np.stack([noise(q, 22, 5)] * 3, 1), (34, 20, 34), 1, 7) - .86, 0, .14) / .14 * av; c = mix(c, c * np.array([.80, .92, 1.02]), vein * .35); hd = near(q, (.045, 1.33, -.12), (.07, .09, .06)) * .55 + near(q, (0, 1.10, -.11), (.022, .16, .04)) * .5 + av * step(-.004, .02, arm[:, 0]) * .45 + step(.45, .25, y) * step(.09, .14, y) * .45 + step(.85, .5, y) * step(.35, .5, y) * .2
        st = step(.62, .9, ridge(q @ np.array([[1, .3, 0], [0, 1, .2], [.2, 0, 1]]), (420, 120, 420), 1, 13)); c = mix(c, hair * 1.6 + c * .25, np.clip(hd * st, 0, .75)); c = mix(c, c * np.array([.62, .42, .38]), near(q, (.088, 1.300, -.118), (.013, .013, .03))); sp = cells(q, 62, 3); c = mix(c, c * np.array([.62, .50, .44]), np.where(sp[2] > .90, step(.075, .045, sp[0]), 0) * .7)
        c = c * (.55 + .45 * ao)[:, None] ** .7; c = mix(c, c * np.array([.62, .55, .50]), np.clip(fbm(q, 14, 4, 30) * .8 + (1 - ao) * .6 - .15, 0, 1) * .45); hn = bend(q, h, lambda s: .00006 * fbm(s, 620, 2, 9) + .00004 * fbm(s, 260, 2, 8) + .00030 * np.clip(ridge(s + .02 * np.stack([noise(s, 22, 5)] * 3, 1), (34, 20, 34), 1, 7) - .86, 0, .14) / .14 * av, .0006)
        return dict(color=np.clip(c, 0, 1), normal=hn, old=hn, ao=ao, rough=np.clip(.60 + .06 * fbm(q, 90, 3, 88), .2, 1), mask=np.zeros((len(q), 3)))
    return f
