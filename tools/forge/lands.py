"""Five more places, in metres: a battle plain, a burning town, a mountain pass, a great bridge and a walled garden."""
import numpy as np
from build import A, Build, Frame, arch, rect
from noise import fbm, ridge
from places import archivolt, altar, band, boulder, brazier, chunk, cornice, curtain, cypress, door, ground, jar, ring, rug, shield, spear, turned, ruin

def n2(X, Z, f, o, s): return fbm(np.stack([X, np.zeros_like(X), Z], -1).reshape(-1, 3), f, o, s).reshape(np.shape(X))
def carve(X, Z, H, seed=1, tall=11., low=4.5):
    """What rain does to a hill in ten thousand years: long spurs with gullies between them, and here and there a ledge of harder stone. Nothing changes where the land is low."""
    k = np.clip((H - low) / 20., 0, 1); w = 16 * n2(X, Z, .011, 2, seed + 3); v = 16 * n2(X, Z, .011, 2, seed + 5); q = lambda f, o, s: ridge(np.stack([X + w, np.zeros_like(X), Z + v], -1).reshape(-1, 3), f, o, s).reshape(np.shape(X))
    spur = q(.0125, 3, seed); Y = H + k * tall * (spur - .25) - k * 2.6 * np.clip(.35 - q(.041, 1, seed + 9), 0, 1.3); step = 7.; f = Y / step; t = f - np.floor(f); ledge = step * (np.floor(f) + np.clip((t - .45) / .55, 0, 1) ** 1.5); hard = np.clip(n2(X, Z, .018, 2, seed + 11) * 2.4 + .1, 0, 1) * .55 * k
    return np.maximum(Y + (ledge - Y) * hard, np.minimum(H, low * .6))
def palm(b, x, z, H=8., seed=1, y=0., lean=.035, far=False):
    """Date palm: ringed trunk with a slight bend, old boots under a crown of arching fronds."""
    g = np.random.default_rng(seed); t = np.linspace(0, 1, 15); a = g.uniform(0, 6.283); bend = lambda k: A(np.sin(a), 0, np.cos(a)) * lean * H * k ** 2
    th = np.linspace(0, 2 * np.pi, 11); P = []
    t = t ** 1.5
    for i, k in enumerate(t): r = (.21 - .07 * k + .30 * np.exp(-k * H / .45)) * (1.10 if i % 2 else .93); c = A(x, y + k * H, z) + bend(k); P.append(np.stack([c[0] + r * np.sin(th), np.full_like(th, c[1]), c[2] + r * np.cos(th)], 1))
    b.sheet('bark', P, smooth=25., dens=.35); top = A(x, y + H, z) + bend(1.); th2 = np.linspace(0, 2 * np.pi, 10 if far else 17); b.sheet('mound', [np.stack([x + R_ * (1 + .16 * np.sin(3 * th2 + seed) + .10 * np.sin(5 * th2)) * np.sin(th2), np.full_like(th2, y + h_), z + R_ * (1 + .16 * np.sin(3 * th2 + seed) + .10 * np.sin(5 * th2)) * np.cos(th2)], 1) for R_, h_ in ((1.5, -.10), (1.0, .05), (.62, .20), (.40, .34))], smooth=70., dens=.3)
    if not far:                                                          # a skirt of thick roots, and dead fronds hanging under the crown
        for i in range(16): q = i * .3927 + g.uniform(-.1, .1); d = A(np.sin(q), 0, np.cos(q)); L = g.uniform(.45, .8); beam(b, 'bark', A(x, y, z) + d * .30 + A(0, .46, 0), A(x, y, z) + d * L + A(0, .02, 0), g.uniform(.035, .06))
        V, F = [], []
        for i in range(14): q = i * 2.4 + g.uniform(-.2, .2); d = A(np.sin(q), 0, np.cos(q)); s = A(np.cos(q), 0, -np.sin(q)); L = g.uniform(.9, 1.7); n = len(V); a_ = top - A(0, .25, 0) + d * .14; V += [a_ - s * .02, a_ + s * .02, a_ + d * .30 - A(0, L * .5, 0) + s * .16, a_ + d * .30 - A(0, L * .5, 0) - s * .16, a_ + d * .22 - A(0, L, 0)]; F += [(n, n + 1, n + 2), (n, n + 2, n + 3), (n + 3, n + 2, n + 4)]
        V = np.array(V); F = np.array(F); b.add('deadfrond', V, F, V[F][..., :2], smooth=10., dens=.12)
    N_, J_ = (13, 7) if far else (30, 26)                                # seen from a hundred metres, a few broad leaves are enough
    for i in range(N_):
        q = i * 2.39996 + g.uniform(-.2, .2); up = 1.15 - 1.75 * (i / N_) + g.uniform(-.1, .1); L = g.uniform(2.3, 3.1) * (1 - .15 * (i / N_)); d = A(np.sin(q), 0, np.cos(q)); s = A(np.cos(q), 0, -np.sin(q)); k = np.linspace(0, 1, 9); rib = top + d * (L * k * np.cos(up * (1 - .4 * k)))[:, None] + A(0, 1, 0) * (L * (np.sin(up) * k - .62 * k ** 2.2))[:, None]
        V, F = [], []
        for j in range(J_):
            u = .10 + .88 * j / (J_ - 1); c = np.array([np.interp(u, k, rib[:, m]) for m in range(3)]); c2 = np.array([np.interp(min(1, u + .035), k, rib[:, m]) for m in range(3)]); f = c2 - c; f /= np.linalg.norm(f) + 1e-9; w = .52 * np.sin(np.pi * min(1, u * .92 + .10)) ** .7 + .05
            for sg in (-1, 1): n = len(V); tip = c + (s * sg * .86 + f * .62 - A(0, .34, 0)) * w; wd = 4.5 if far else 1.; V += [c - f * .022 * wd, c + f * .030 * wd, tip]; F.append((n, n + 1, n + 2) if sg > 0 else (n + 1, n, n + 2))
        V = np.array(V); F = np.array(F); b.add('frond', V, F, np.zeros((len(F), 3, 2)) + V[F][..., :2], smooth=10., dens=.12)
def tent(b, x, z, r=3., h=3.4, mat='tent', seed=1, turn=0., door_=True):
    """Round pavilion: low wall, scalloped eave, peaked roof with a gilt ball."""
    n = 16; t = np.linspace(0, 2 * np.pi, n * 2 + 1) + turn; sag = lambda k: 1 - .06 * np.sin(np.pi * k); wave = np.where(np.arange(len(t)) % 2, 1., .965)
    row = lambda R, y, w=1.: np.stack([x + R * w * np.sin(t), np.full_like(t, y) if np.isscalar(y) else y, z + R * w * np.cos(t)], 1); U = t * r
    k = np.linspace(0, 1, 7); roof = [row(r * 1.10 * (1 - q) + .03, h * .55 + (h - h * .55) * q ** .82, sag(q) * wave ** (1 - q)) for q in k]; L = k * r * 1.4; b.sheet(mat, roof, np.stack([np.stack([U * (1 - q * .9), np.full_like(U, l)], 1) for q, l in zip(k, L)]), smooth=50., dens=.6)
    b.sheet(mat + '2', [row(r * 1.10, h * .55 - .26 - .07 * (np.arange(len(t)) % 2), wave), row(r * 1.10, h * .55 + .0, wave)], np.stack([np.stack([U, U * 0], 1), np.stack([U, U * 0 + .3], 1)]), smooth=40., dens=.5)
    gap = 3 if door_ else 0; i0 = t[: len(t) - gap]; w = np.where(np.arange(len(i0)) % 2, 1.02, .97); b.sheet(mat, [np.stack([x + r * w * np.sin(i0), 0 * i0, z + r * w * np.cos(i0)], 1), np.stack([x + r * w * np.sin(i0), 0 * i0 + h * .57, z + r * w * np.cos(i0)], 1)], np.stack([np.stack([i0 * r, 0 * i0], 1), np.stack([i0 * r, 0 * i0 + h * .57], 1)]), smooth=40., dens=.6)
    b.lathe('dark', [(r * .97, .02), (.01, .02)], (x, 0, z), 16, dens=.05); b.lathe('gold', [(.02, 0), (.05, .06), (.13, .20), (.05, .34), (.02, .5), (.0, .62)], (x, h - .05, z), 10, dens=.2)
def banner(b, x, z, H=5.2, mat='silk', face='+z', w=.95, h=2.2, y=0.):
    b.lathe('shaft', [(.034, 0), (.028, H)], (x, y, z), 7, dens=.2); b.lathe('gold', [(.03, 0), (.075, .07), (.03, .16), (.085, .30), (.0, .52)], (x, y + H, z), 8, dens=.2); f = Frame((x, y, z), face); u = np.linspace(0, 1, 7); v = np.linspace(0, 1, 9)[:, None]; W = .10 * np.sin(v * 5 + u[None] * 4) * u[None]; Y = H - .1 - h * (1 - v) + .16 * u[None] * (v - 1); b.sheet(mat, f.at(.04 + w * u[None] * np.ones_like(v), Y, W), np.stack(np.broadcast_arrays(w * u[None], h * v), -1), smooth=70., dens=.6)
def want(b, *a):
    """Something from the chest of small things (kit.py), to be set down when the place is dressed."""
    b.__dict__.setdefault('wants', []).append(a)
def cart(b, x, z, turn=0., broken=False): want(b, 'cart_wreck' if broken else 'cart', x, z, np.degrees(turn), 1.)
def wall_line(b, x0, x1, z, H, face, seed, holes=(), mat='mudwall', broke=0., depth=.5):
    """Mud-brick house front with an uneven, slumped top."""
    g = np.random.default_rng(seed); n = max(3, int((x1 - x0) / .5)); X = np.linspace(x0, x1, n + 1); T = H + .10 * fbm(np.stack([X, X * 0 + seed, X * 0], 1), .9, 3, seed) - broke * np.clip(.5 + 1.4 * fbm(np.stack([X, X * 0 + seed * 3, X * 0], 1), .35, 3, seed + 5), 0, 1) * H * .7
    f = Frame(z, face); b.plate(mat, f, np.concatenate([[(x0, 0)], np.stack([X, T], 1), [(x1, 0)]]), holes, depth=depth, back=True, dens=1.1); return f, T

def poplar(b, x, z, H=11., seed=1, y=0., keep=.45, bed=False):
    """Tall narrow tree of the mountain streams: a pale trunk and an upright flame of leaves."""
    k = len(b.cards); cypress(b, x, z, H, H * .115, seed, y, H * .16, bed); P, N, U, S = b.cards[k]; n = len(P) // 6; m = np.repeat(np.random.default_rng(seed).random(n) < keep, 6); c = P.reshape(-1, 6, 3).mean(1).repeat(6, 0); P = c + (P - c) * keep ** -.5; b.cards[k] = (P[m], N[m], (U - U.reshape(-1, 6, 2).min(1).repeat(6, 0))[m] + (.75, 0), S[m])
def palace(b, x, z, y=0., s=1.):
    """The White Palace at Ctesiphon from the river side: the great arch between two walls of blind arcades. Seen from far off."""
    f = Frame((x, y, z), '+z'); W, H = 45. * s, 35. * s; vault = arch(25. * s, 13. * s, 16.5 * s, 30, 'parabola'); holes = [vault]
    for i, (y0, h, w, n) in enumerate(((1.5, 7.2, 4.4, 5), (10.6, 5.2, 3.0, 7), (17.6, 4.2, 2.4, 8), (23.6, 3.2, 2.0, 9), (28.6, 2.6, 1.8, 10))):
        for q in (-1, 1): c = np.linspace(15.6, 42.6, n) if y0 < 28 else np.linspace(14.6, 43., n); holes += [(arch(w * s, (h - w * .5) * s, w * .5 * s, 8, base=0., x=q * u * s) + [0, y0 * s]) for u in c]
    b.plate('white', f, np.array([(-W, 0), (-W, H * .97), (-W * .3, H), (W * .3, H), (W, H * .97), (W, 0)]), holes, depth=1.6 * s, back=False, dens=.10); b.plate('white', f, rect(-W, -12.4 * s, 0, H * .97), w=-1.6 * s, dens=.05); b.plate('white', f, rect(12.4 * s, W, 0, H * .97), w=-1.6 * s, dens=.05)
    v = np.asarray(vault); b.sheet('white', [f.at(v[:, 0], v[:, 1], -1.6 * s), f.at(v[:, 0], v[:, 1], -46. * s)], flip=True, smooth=50., dens=.06); b.plate('brick', f, v, w=-46. * s, dens=.05)
    for q in (-1, 1): b.box('white', tuple(sorted((x + q * W, x + q * (W + .1)))), (y, y + H * .97), (z - 46 * s, z), '-y', dens=.05)
    b.box('white', (x - W, x + W), (y + H * .955, y + H * .97), (z - 46 * s, z - 1.7 * s), dens=.04)
    for y0 in (9.4, 16.6, 22.6, 27.8, 33.2):
        for q in (-1, 1): a, c = sorted((q * 12.9 * s, q * W)); b.plate('white', f, rect(a, c, y0 * s, (y0 + .55) * s), depth=.5 * s, w=.5 * s, dens=.08)
def citywall(b, x0, x1, z, H, y=lambda x, z: 0., seed=1):
    """Mud-brick wall with round towers, a long way off."""
    X = np.arange(x0, x1 + 1, 16.); n = len(X); Y = np.array([y(q, z) for q in X]); k = -1 if z > 0 else 1; f = Frame((0, 0, z), '-z' if z > 0 else '+z')      # it faces the middle, wherever it stands
    for i in range(n - 1): b.plate('mudwall', f, np.array([(k * X[i], Y[i] - 2), (k * X[i], Y[i] + H), (k * X[i + 1], Y[i + 1] + H), (k * X[i + 1], Y[i + 1] - 2)])[::k], dens=.06); b.merlons('mudwall', f, *sorted((k * (X[i] + 2.4), k * (X[i + 1] - 2.4))), min(Y[i], Y[i + 1]) + H - .1, w=1.5, h=1.3, gap=.8, d=.6, steps=2)
    for a, q in zip(X, Y): b.lathe('mudwall', [(2.5, -2), (2.35, H + 1.6), (2.6, H + 1.7), (2.6, H + 2.7), (.0, H + 2.7)], (a, q, z), 12, dens=.08)
def fold(b, pts, H=.85, seed=1, y=lambda x, z: 0.):
    """Dry-stone wall of a sheepfold, fallen in places."""
    g = np.random.default_rng(seed)
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        L = np.hypot(x1 - x0, z1 - z0); n = int(L / .52)
        for i in range(n):
            t = (i + .5) / n; top = H * (.55 + .45 * np.sin(t * 9 + seed) ** 2)
            for k in range(max(1, int(top / .30))): x, z = x0 + (x1 - x0) * t + g.normal(0, .06), z0 + (z1 - z0) * t + g.normal(0, .06); b.box('rock', (x - g.uniform(.24, .33), x + g.uniform(.24, .33)), (y(x, z) + k * .29 - .06, y(x, z) + k * .29 + .25), (z - g.uniform(.18, .26), z + g.uniform(.18, .26)), turn=np.arctan2(-(z1 - z0), x1 - x0) + g.normal(0, .16), bevel=.05, dens=.25)
def chahartaq(b, x, z, y=0., s=1.):
    """Old fire-house on a knoll: four piers, four arches and what is left of the dome."""
    R = 3.6 * s; H = 5.0 * s
    for face, o in (('+z', (x, y, z + R)), ('-z', (x, y, z - R)), ('+x', (x + R, y, z)), ('-x', (x - R, y, z))): f = Frame(o, face); b.plate('patchy', f, rect(-R, R, -1.5, H), [arch(3.4 * s, 1.9 * s, 1.75 * s, 16, base=-1.4)], depth=1.15 * s, back=True, dens=.35)
    b.box('patchy', (x - R, x + R), (y + H - .02, y + H + .25 * s), (z - R, z + R), dens=.2); t = np.linspace(.12, 1.0, 9) * np.pi / 2; b.lathe('patchy', [(R * .86, 0), (R * .86, .5 * s)] + [(R * .84 * np.cos(q), .5 * s + R * .92 * np.sin(q)) for q in t[:6]] + [(R * .74 * np.cos(q), .5 * s + R * .84 * np.sin(q)) for q in t[5::-1]] + [(R * .72, 0)], (x, y + H + .2 * s, z), 26, dens=.3)
def crown(b, mat, f, X, H, depth, lo=0., holes=(), seed=1, dens=1.1, course=.10):
    """A wall broken off: here a brick gone, there a dozen, the core slumped and rounded by one winter's rain, higher in the middle than at its faces. X: edges of the columns, H: rough height of each; lo: nowhere lower than this."""
    g = np.random.default_rng(seed); X = np.asarray(X, float); c = (X[1:] + X[:-1]) / 2; H = np.broadcast_to(np.asarray(H, float), c.shape); lo = np.broadcast_to(np.asarray(lo, float), c.shape); E = [X[0]]
    while E[-1] < X[-1] - .30: E.append(E[-1] + g.choice([.12, .19, .26, .38], p=[.25, .35, .25, .15]))
    E = np.array(E) if E[-1] > X[-1] - .06 else np.append(E, X[-1]); E[-1] = X[-1]; n = len(E) - 1; m = (E[1:] + E[:-1]) / 2; at = np.clip(np.searchsorted(X, m) - 1, 0, len(c) - 1); base = np.interp(m, c, H) + .30 * fbm(np.stack([m, m * 0 + seed * 1.7, m * 0], 1), .9, 3, seed) + g.normal(0, .035, n); bite = np.clip(fbm(np.stack([m, m * 0 + seed * 4.1, m * 0], 1), .45, 2, seed + 3) * 3 - .5, 0, 1) * .55; base = base - bite; rows = []
    for k, (w, dip) in enumerate(((0., 1.), (-.22 * depth, .45), (-.5 * depth, 0.), (-.8 * depth, .4), (-depth, 1.))):
        y = base - dip * (.05 + .16 * np.clip(.5 + fbm(np.stack([m, m * 0 + k * 5.3, m * 0 + seed], 1), 1.6, 2, seed + k), 0, 1)) + (0 if k in (0, 4) else g.normal(0, .03, n)); y = np.maximum(np.floor(y / course) * course + g.uniform(-.015, .02, n), np.maximum(lo[at], .12)); tilt = g.normal(0, .014, n); U, V = [], []
        for i in range(n): r = min(.03, (E[i + 1] - E[i]) * .3); U += [E[i] + 1e-4, E[i] + r, E[i + 1] - r, E[i + 1] - 1e-4]; V += [y[i] - .028 + tilt[i], y[i] + tilt[i], y[i] - tilt[i], y[i] - .028 - tilt[i]]
        rows.append((w, np.array(U), np.maximum(V, .1)))
    for (w, U, V), fr, back in ((rows[0], f, False), (rows[-1], f, True)): b.plate(mat, f, np.array([(X[0], 0)] + list(zip(U, V)) + [(X[-1], 0)]), holes, depth=depth if back else 0., front=not back, back=back, rim='holes' if back else False, dens=dens, off=(seed * .7, 0))
    P = np.array([f.at(U, V, np.full(len(U), w)) for w, U, V in rows]); along = np.concatenate([[0], np.cumsum(np.hypot(np.diff(rows[2][1]), np.diff(rows[2][2])))]); b.sheet(mat, P[::-1], np.stack([np.stack([along, np.full(len(along), w)], 1) for w, *_ in rows])[::-1], flip=True, smooth=38., dens=dens * .8)
    for k, u in ((0, X[0]), (-1, X[-1])): Q = np.array([[f.at(u, 0., w) for w, *_ in rows], [f.at(u, V[k], w) for w, U, V in rows]]).reshape(2, len(rows), 3); b.sheet(mat, Q, np.array([[(w, 0) for w, *_ in rows], [(w, V[k]) for w, U, V in rows]]), flip=k == 0, smooth=20., dens=dens * .7)
def skirt(b, pts, w=.9, h=.24, mat='spoil', seed=1, side=1, y=0.):
    """Earth that has crept up the foot of a wall. pts: along the wall; side: 1 when the open ground lies to the left as you go."""
    p = np.array(pts, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); n = max(3, int(s[-1] / .55)); t = np.linspace(0, s[-1], n + 1); q = np.stack([np.interp(t, s, p[:, i]) for i in (0, 1)], 1); e = np.gradient(q, axis=0); e /= np.linalg.norm(e, axis=1, keepdims=True); o = np.stack([e[:, 1], -e[:, 0]], 1) * side; N = fbm(np.stack([t, t * 0 + seed * 3.1, t * 0], 1), .55, 3, seed); N2 = fbm(np.stack([t, t * 0 + seed * 7.7, t * 0], 1), .9, 3, seed + 1); fade = np.clip(np.minimum(t, s[-1] - t) / .6, .15, 1); R = []
    for k, z in ((1., -.02), (.72, .10), (.42, .38), (.16, .82), (-.04, 1.05)): ww = w * (1 + .7 * N) * k; hh = h * (1 + 1.1 * N2) * fade * z; R.append(np.stack([q[:, 0] + o[:, 0] * ww, y + hh + .02 * np.sin(t * 5 + k * 9) * (z > 0) * z, q[:, 1] + o[:, 1] * ww], 1))
    b.sheet(mat, R, np.stack([np.stack([r[:, 0], r[:, 2] + r[:, 1]], 1) for r in R]), flip=side > 0, smooth=70., dens=.9)

def dyke(b, pts, w=5., h=1.5, mat='mound', seed=1, y=lambda x, z: 0., gaps=()):
    """An old bank of thrown earth, gone soft with the years: spoil of a canal, edge of a field. gaps: (where along it, how wide) people have walked through."""
    p = np.array(pts, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); n = max(4, int(s[-1] / 1.5)); t = np.linspace(0, s[-1], n + 1); q = np.stack([np.interp(t, s, p[:, i]) for i in (0, 1)], 1); [q.__setitem__(slice(1, -1), (q[:-2] + q[1:-1] * 2 + q[2:]) / 4) for _ in range(4)]; e = np.gradient(q, axis=0); e /= np.linalg.norm(e, axis=1, keepdims=True); o = np.stack([e[:, 1], -e[:, 0]], 1); N = fbm(np.stack([t, t * 0 + seed * 3.1, t * 0], 1), .16, 4, seed); M_ = fbm(np.stack([t, t * 0 + seed * 9.1, t * 0], 1), .10, 4, seed + 2); fade = np.clip(np.minimum(t, s[-1] - t) / 5., 0, 1); fade = fade * fade * (3 - 2 * fade)
    for c, r in gaps: fade = fade * (1 - .86 * np.exp(-((t - c) / r) ** 4))
    R = []
    for i, k in enumerate(np.linspace(1, -1, 11)): d = k * w / 2 * (1 + .35 * M_ + .12 * np.sin(t * .7 + i)); x, z = q[:, 0] + o[:, 0] * d, q[:, 1] + o[:, 1] * d; prof = (1 - k * k) ** 1.3 if abs(k) < 1 else 0; R.append(np.stack([x, np.array([y(a, c) for a, c in zip(x, z)]) - .10 + (h * (1 + .7 * N) * fade + .10) * prof + .10 * prof * fbm(np.stack([x, x * 0, z], 1), .8, 3, seed + 5), z], 1))
    b.sheet(mat, R, np.stack([np.stack([r[:, 0], r[:, 2] + r[:, 1]], 1) for r in R]), smooth=70., dens=.35)
def tell(b, x, z, y=0., H=44., W=19., seed=1, mat='mudwall'):
    """The core of a tower the kings of Babylon built, two thousand years in the rain: courses of raw brick with reed laid between, scooped out below, on a hill of its own dust."""
    a = np.linspace(0, 2 * np.pi, 53); v = np.linspace(0, 1, 26); P = []
    for k in v:
        sq = 1 / (np.abs(np.sin(a)) ** 5 + np.abs(np.cos(a)) ** 5) ** .2; r = W * (.92 - .30 * k + .10 * np.sin(k * 9 + seed)) * sq; c = np.stack([np.sin(a) * 3, np.full(53, k * 5.), np.cos(a) * 3], 1); r = r * (1 + .30 * fbm(c * [1, .35, 1], .55, 4, seed) + .07 * fbm(c, 2.6, 3, seed + 3)); r = r * (1 - .10 * (np.round(k * 25) % 3 == 0)); top = H * (.80 + .34 * np.clip(.5 + 1.2 * fbm(np.stack([np.sin(a) * 1.4, a * 0 + 7., np.cos(a) * 1.4], 1), .8, 3, seed + 6), 0, 1)); P.append(np.stack([x + r * np.sin(a), y + 3 + top * k, z + r * np.cos(a)], 1))
    c = P[-1].mean(0); P += [c + (P[-1] - c) * .55 + A(0, 1.2, 0), c + (P[-1] - c) * .02 + A(0, .6, 0)]; P = np.array(P); P[:, -1] = P[:, 0]; b.sheet(mat, P, np.stack([np.stack([a * W, np.full(53, i * H / 25)], 1) for i in range(len(P))]), smooth=32., dens=.10)
    R = [np.stack([x + r * (1 + .16 * np.sin(3 * a + 1) + .09 * np.sin(7 * a)) * np.sin(a), np.full(53, y + h), z + r * (1 + .16 * np.sin(3 * a + 1) + .09 * np.sin(7 * a)) * np.cos(a)], 1) for r, h in ((W * 3.1, -3.), (W * 2.2, 1.5), (W * 1.5, 5.5), (W * 1.02, 10.5), (W * .7, 12.))]; b.sheet('mound', R, smooth=70., dens=.08)
def oldpier(b, x, z, w, H, ragged, seed, L=2.6, y0=-9.5):
    """A Roman pier after three centuries of floods: pointed against the stream, squared behind, the facing stripped at the top and the rubble core standing out of it. Returns its height in the middle."""
    P = [(-L - w * .55, 0), (-L, -w / 2), (L, -w / 2), (L, w / 2), (-L, w / 2), (-L - w * .55, 0)]; q, e = [], []                 # plan, walked so that outside lies to the right
    for (ax, az), (bx, bz) in zip(P[:-1], P[1:]): n = max(3, int(np.hypot(bx - ax, bz - az) / .42)); t = np.arange(n) / n; q += list(zip(ax + (bx - ax) * t, az + (bz - az) * t))
    q = np.array(q + [q[0]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); c = np.stack([q[:, 0], q[:, 0] * 0 + seed * 3.3, q[:, 1]], 1); T = H - ragged * np.clip(.42 + 1.2 * fbm(c, .34, 3, seed), 0, 1.1) - .10 * np.clip(fbm(c, 1.7, 2, seed + 1) + .4, 0, 1); T = np.round(T / .46) * .46 * .6 + T * .4; T[-1] = T[0]; R, U = [], []
    for v in np.linspace(0, 1, 13): h = v * T; k = 1 - .012 * h + .035 * (h < .9) ; wear = .035 * fbm(np.stack([q[:, 0], h, q[:, 1]], 1), .9, 3, seed + 2)[:, None]; wear[-1] = wear[0]; p = q * k[:, None] * (1 + wear); R.append(np.stack([x + p[:, 0], y0 + h, z + p[:, 1]], 1)); U.append(np.stack([s, h], 1))
    b.sheet('ashlar', R, np.array(U), flip=True, smooth=42., dens=.4); core = R[-1]; m = core.mean(0); R2 = [core]; g = np.random.default_rng(seed)
    for k, up in ((.86, .10), (.62, .42), (.34, .62), (.02, .55)): r = m + (core - m) * k; r[:, 1] = core[:, 1] * (k ** .6) + (y0 + T.max()) * (1 - k ** .6) - .35 * ragged * (1 - k) + up * .5 * (1 + 1.6 * fbm(np.stack([r[:, 0], r[:, 0] * 0 + seed, r[:, 2]], 1), 1.1, 3, seed + 4)); r[-1] = r[0]; R2.append(r)
    b.sheet('rubble', np.array(R2), np.array([np.stack([r[:, 0], r[:, 2]], 1) for r in R2]), flip=True, smooth=30., dens=.4); return float(R2[-1][:, 1].mean() - y0)
def pier(b, mat, X, Z, y0, H, ragged=1., seed=1, cell=.65, course=.46, dens=.3):
    """A block of masonry that has lost its top stone by stone. Returns its height in the middle."""
    nx, nz = max(2, round((X[1] - X[0]) / cell)), max(2, round((Z[1] - Z[0]) / cell)); xs, zs = np.linspace(*X, nx + 1), np.linspace(*Z, nz + 1); cx, cz = np.meshgrid((xs[1:] + xs[:-1]) / 2, (zs[1:] + zs[:-1]) / 2, indexing='ij'); g = np.random.default_rng(seed); Y = H - ragged * np.clip(.35 + 1.1 * n2(cx, cz, .30, 3, seed) + g.normal(0, .10, cx.shape), 0, 1.4); Y = np.maximum(np.round(Y / course) * course, course)
    def quad(P, uv): P = np.array(P, float); T = np.array([(0, 1, 2), (0, 2, 3)]); b.add(mat, P, T, np.array(uv, float)[T], smooth=20., dens=dens)
    for i in range(nx):
        for j in range(nz):
            y = y0 + Y[i, j]; a, c, d, e = xs[i], xs[i + 1], zs[j], zs[j + 1]; quad([(a, y, e), (c, y, e), (c, y, d), (a, y, d)], [(a, -e), (c, -e), (c, -d), (a, -d)])
            for di, dj, P in ((1, 0, ((c, e), (c, d))), (-1, 0, ((a, d), (a, e))), (0, 1, ((a, e), (c, e))), (0, -1, ((c, d), (a, d)))):
                I, J = i + di, j + dj; l = y0 + (Y[I, J] if 0 <= I < nx and 0 <= J < nz else 0.)
                if y > l + 1e-6: (p0, q0), (p1, q1) = P; u0, u1 = (p0 * abs(dj) - q0 * di + (0 if dj >= 0 else 0), p1 * abs(dj) - q1 * di); u0, u1 = (u0, u1) if u1 > u0 else (-u0, -u1); quad([(p0, l, q0), (p1, l, q1), (p1, y, q1), (p0, y, q0)], [(u0, l), (u1, l), (u1, y), (u0, y)])
    return float(Y[nx // 2, nz // 2])
def footing(b, x0, z0, x1, z1, seed=1, H=.34, y=0., mat='mudwall', depth=.6):
    """What is left of a field wall or a house: two or three courses, melted."""
    L = np.hypot(x1 - x0, z1 - z0); f = turned(A(x0, y, z0), float(np.arctan2(-(z1 - z0), x1 - x0))); ruin(b, f, 0, L, tuple(H * k for k in np.random.default_rng(seed).uniform(.45, 1.3, 5)), depth, mat, seed, .3, .3)

def shiz(b, x, z, y, a=58., c=43., H=7.2):
    """Adur Gushnasp, the king's own fire: an oval wall of dressed stone with round towers on a flat-topped hill, and inside it the great arch, the domed fire-house and its courts. Seen from the pastures below."""
    n = 34; t = np.linspace(0, 2 * np.pi, n + 1) + .046; P = np.stack([x + a * np.sin(t), z + c * np.cos(t)], 1); k = -1 if z > 0 else 1; y = np.vectorize(y)(P[:, 0], P[:, 1])
    for i in range(n):
        p, q = P[i], P[i + 1]; L = np.hypot(*(q - p)); d = (q - p) / L; o = np.array([d[1], -d[0]]); m = (p + q) / 2; o = o if o @ (m - (x, z)) > 0 else -o; gate = i in (0, n // 2)
        lo = min(y[i], y[i + 1]) - 3; hi = H * (1 - .16 * (np.sin(i * 2.7) > .75)); f = Frame((m[0], 0, m[1])); f.n = A(o[0], 0, o[1]); f.u = np.cross(f.v, f.n); b.plate('ashlar', f, rect(-L / 2 - .1, L / 2 + .1, lo, (y[i] + y[i + 1]) / 2 + hi), [arch(3.4, 3.4, 1.7, 14, base=0.) + [0, (y[i] + y[i + 1]) / 2]] if gate else [], depth=2.4, back=False, dens=.09); b.merlons('ashlar', f, -L / 2 + 2.3, L / 2 - 2.3, (y[i] + y[i + 1]) / 2 + hi - .1, w=1.3, h=1.4, gap=.7, d=.7, steps=3)
        r_ = 3.1 if gate or i in (1, n // 2 + 1) else 2.5; T = H + (2.4 if r_ > 3 else 1.2) - 2.6 * (np.sin(i * 5.1) > .86); b.lathe('ashlar', [(r_ * 1.08, -3.), (r_ * 1.02, 0), (r_ * .95, T), (r_ * 1.06, T + .3), (r_ * 1.06, T + 1.5), (r_ * .84, T + 1.5), (r_ * .82, T + .5), (.0, T + .5)], (p[0], y[i], p[1]), 18, smooth=40., dens=.1)
        for j in range(9): v = j * 2 * np.pi / 9 + i; X_, Z_ = p[0] + r_ * .95 * np.sin(v), p[1] + r_ * .95 * np.cos(v); H_ = (1.0 if (i * 7 + j * 3) % 11 else .3); b.box('ashlar', (X_ - .42, X_ + .42), (y[i] + T + 1.45, y[i] + T + 1.45 + H_), (Z_ - .22, Z_ + .22), '-y', turn=v, dens=.08); b.box('ashlar', (X_ - .20, X_ + .20), (y[i] + T + 1.4 + H_, y[i] + T + 1.85 + H_), (Z_ - .2, Z_ + .2), '-y', turn=v, dens=.08)
        for h_ in (.42, .72): v = np.arctan2(p[0] - x, p[1] - z); F_ = turned(A(p[0] + r_ * .99 * np.sin(v), y[i] + T * h_, p[1] + r_ * .99 * np.cos(v)), v); b.plate('dark', F_, rect(-.11, .11, 0, 1.0), w=.04, dens=.04)
    Y = float(np.median(y)) + 3.6
    # the hall: one arch as high as the wall is long, with its arcades either side
    f = Frame((x - 13, Y, z + k * 12), '+z' if k > 0 else '-z'); big = arch(11., 8.6, 6.4, 26, 'parabola'); holes = [big] + [arch(2.1, 3.0, 1.05, 10, base=b0, x=s * u) for s in (-1, 1) for b0, u in ((1., 8.1), (1., 11.2), (7.6, 8.1), (7.6, 11.2), (13.2, 8.1), (13.2, 11.2))]
    b.plate('patchy', f, np.array([(-13.4, -5), (-13.4, 18.4), (-6, 19.6), (5.2, 19.4), (8.8, 17.6), (13.4, 16.9), (13.4, -5)]), holes, depth=2.4, back=True, dens=.12); archivolt(b, f, big, 'rose', 1.1, .3); b.box('patchy', (x - 26, x), (Y, Y + 16.), sorted((z + k * 9.4, z - k * 12)), '-y', dens=.08)
    # the fire-house: a square block and a dome of brick, plastered once
    R = 9.; X, Z = x + 17, z + k * 2; q = np.linspace(0, 1, 9) * np.pi / 2
    for face, o in (('+z', (X, Y, Z + R)), ('-z', (X, Y, Z - R)), ('+x', (X + R, Y, Z)), ('-x', (X - R, Y, Z))): b.plate('patchy', Frame(o, face), rect(-R, R, -6, 12.5), [arch(6.4, 5.2, 3.6, 18, 'parabola')], depth=2.6, back=True, dens=.12)
    b.box('patchy', (X - R, X + R), (Y + 12.4, Y + 13.1), (Z - R, Z + R), dens=.1); b.lathe('patchy', [(R * .9, 0), (R * .9, 1.6)] + [(R * .88 * np.cos(v), 1.6 + R * 1.02 * np.sin(v)) for v in q], (X, Y + 13., Z), 30, smooth=50., dens=.1)
    for dx, dz, w, l, h in ((-36, 4, 12, 16, 6.), (36, -6, 11, 18, 5.4), (2, -22, 34, 8, 6.4), (-20, -20, 14, 10, 7.4)): b.box('mudwall', (x + dx - w / 2, x + dx + w / 2), (Y - 6, Y + h), sorted((z + k * (dz - l / 2), z + k * (dz + l / 2))), dens=.08)
SHIZ = (34., -150.); CONE = (-52., 158.)
def hamlet(b, g, spots, at, mat='mudwall'):
    """A village of raw brick going up a slope: flat roofs of mud on poplar poles, each the yard of the house above, low doors, a wall about every yard."""
    for i, (x, z, w, l, h, t) in enumerate(spots):
        c, n = np.cos(t), np.sin(t); on = lambda u, q: (x + u * c + q * n, z - u * n + q * c); y = min(at(*on(u, q)) for u in (-w / 2, w / 2) for q in (-l / 2, l / 2)); top = max(at(*on(u, q)) for u in (-w / 2, w / 2) for q in (-l / 2, l / 2)) + h
        b.box(mat, (x - w / 2, x + w / 2), (y - .6, top), (z - l / 2, z + l / 2), '-y', turn=t, dens=.12); b.box('spoil', (x - w / 2 - .22, x + w / 2 + .22), (top, top + .24), (z - l / 2 - .22, z + l / 2 + .22), '-y', turn=t, dens=.1)
        for e in (-1, 1): X, Z = on(e * (w / 2 - .1), 0); b.box(mat, (X - .16, X + .16), (top + .2, top + .62), (Z - l / 2, Z + l / 2), '-y', turn=t, dens=.08); X, Z = on(0, e * (l / 2 - .1)); b.box(mat, (X - w / 2, X + w / 2), (top + .2, top + .62), (Z - .16, Z + .16), '-y', turn=t, dens=.08)
        for e in (0, np.pi):
            s_ = 1 if e == 0 else -1; X, Z = on(0, s_ * l / 2); F = turned(A(X, top - h, Z), t + e); b.plate('dark', F, rect(-w * .22 - .5, -w * .22 + .5, -.3, 1.8), w=.04, dens=.05); [b.plate('dark', F, rect(u - .22, u + .22, h * .62, h * .62 + .5), w=.04, dens=.05) for u in (w * .08, w * .32)]
            for u in np.arange(-w / 2 + .5, w / 2 - .2, .75): p = on(u, s_ * l / 2); q = on(u, s_ * (l / 2 + .55)); beam(b, 'wood', (p[0], top - .16, p[1]), (q[0], top - .16, q[1]), .12)
        if i % 3 == 1: X, Z = on(w / 2 + 3, 0); fold(b, [on(w / 2, -l / 2), on(w / 2 + 6, -l / 2), on(w / 2 + 6, l / 2), on(w / 2, l / 2)], 1.6, i + 70, at)
def valley():
    """High pasture in Azerbaijan in late summer, the grass gone to gold: mountains all round, a stream with poplars, an old fire-house on a knoll, a camp at each end."""
    b = Build(); b.cards = []; g = np.random.default_rng(12)
    def wave(X, Z): d = np.maximum(np.maximum(np.abs(X), np.abs(Z)) - 57., 0.); side = np.clip((np.abs(X) - 57.) / 60., 0, 3); r = n2(X, Z, .017, 4, 9); return tor(X, Z, carve(X, Z, 3.2 * (1 - np.exp(-(d / 40.) ** 1.5)) * (.6 + 1.2 * np.clip(.5 + r, 0, 2)) + side ** 1.35 * (13 + 22 * np.clip(.5 + r, 0, 2)) + .7 * np.clip(d / 16, 0, 1) * n2(X, Z, .055, 4, 2) + 5.2 * np.exp(-(((X + 78) / 15) ** 2 + ((Z + 26) / 15) ** 2)), 4, 12., 8.))
    def tor(X, Z, Y):
        """Two hills of the place itself: the flat one the king's fire stands on, and the hollow cone across the valley from it."""
        e = np.hypot((X - SHIZ[0]) / 64., (Z - SHIZ[1]) / 49.) + .035 * n2(X, Z, .06, 3, 21); k = np.clip((1.42 - e) / .42, 0, 1); k = k * k * (3 - 2 * k); Y = Y + (np.maximum(Y, 17.) - Y) * k
        R = np.hypot(X - CONE[0], Z - CONE[1]) * (1 + .09 * n2(X, Z, .05, 3, 33)); cone = 47. * np.exp(-(R / 27.) ** 1.25) - 1.5 * n2(X, Z, .12, 3, 8); cone = np.where(R < 9, np.minimum(cone, 27. + R * .5), cone); return np.maximum(Y, np.where(R < 75, cone, -99.))
    at = lambda x, z: float(wave(np.array([x * 1.]), np.array([z * 1.]))[0]); ground(b, 'pasture', 230., 60., 40, wave, 36)
    chahartaq(b, -78, -26, at(-78, -26) - .2, 1.15); shiz(b, *SHIZ, at)
    for i, (x, z, r, h, m) in enumerate(((-8, 68, 4.4, 5.0, 'tentr'), (4, 72, 5.4, 6.0, 'tentr'), (16, 67, 3.6, 4.0, 'tent'), (-20, 70, 3.4, 3.8, 'tent'), (28, 73, 3.4, 4.0, 'tentr'), (-10, -70, 3.6, 3.8, 'tentb'), (2, -73, 4.6, 5.0, 'tentb'), (14, -69, 3.4, 3.6, 'tent'), (-24, -72, 3.4, 3.8, 'tent'), (27, -72, 3.2, 3.6, 'tentb'))): tent(b, x, z, r, h, m, i, .4 * i)
    for x in (-12, 0, 11): banner(b, x, 61., 6.2, 'silk', '-z', 1.3, 3.0); banner(b, x + 2, -61.5, 6.0, 'veil', '+z', 1.2, 2.4)
    for i in range(26): z = -62 + 5.1 * i + g.uniform(-1.6, 1.6); x = 66 + 3.5 * np.sin(z * .07) + g.uniform(-1.4, 1.4); poplar(b, x, z, g.uniform(8.5, 14), i + 1, at(x, z) - .1)
    for i in range(7): x, z = -64 - g.uniform(0, 8), 26 + 5 * i + g.uniform(-1, 1); poplar(b, x, z, g.uniform(8, 12), i + 40, at(x, z) - .1)
    fold(b, ((58, -40), (61, -52), (74, -50), (76, -38)), seed=2, y=at); fold(b, ((-58, 52), (-63, 60), (-74, 56)), seed=5, y=at)
    for i in range(46): t = g.uniform(0, 6.283); R = g.uniform(60, 105); x, z = R * np.sin(t), R * np.cos(t); boulder(b, x, z, g.uniform(.5, 2.6) * (1.5 if abs(x) > 80 else 1), i + 60) if at(x, z) < .6 else None
    for i, (x, z, r) in enumerate(((-61, -6, 1.7), (-64, -2, 1.1), (60, 14, 1.4), (62, 18, .8), (-59, 38, 1.2), (59, 42, 1.6))): boulder(b, x, z, r, i + 20)
    host(b, g, -40, -16, 59.5, -1, ('tentr', 'tent'), 2, at, mark=12); host(b, g, 18, 42, 59.5, -1, ('tentr', 'tent'), 2, at, mark=12); host(b, g, -40, -6, -60, 1, ('tentb', 'tent'), 2, at); host(b, g, 8, 40, -60, 1, ('tentb', 'tent'), 2, at); bushes(b, g, 60, 14, 56, dry=False); bushes(b, g, 70, 60, 110, at, False, (.4, 1.2)); fold(b, ((-46, -47), (-37, -51), (-33, -44)), .7, 9, at); fold(b, ((50, -20), (53, -8), (51, 6)), .75, 11, at); [boulder(b, x, z, r, i + 200, .45) for i, (x, z, r) in enumerate(((44, -46, 1.9), (47.5, -43.5, 1.1), (42.5, -49.5, .9), (-50, 20, 1.6), (-47.6, 23, .8), (51, 31, 1.3)))]
    hamlet(b, g, [(-96, -52, 9, 7, 3.2, .3), (-105, -58, 8, 7, 3.0, .2), (-88, -60, 7, 6, 2.9, .5), (-98, -68, 10, 7, 3.4, .1), (-110, -70, 8, 8, 3.0, .4), (-86, -72, 8, 6, 3.1, .3), (-104, -80, 9, 7, 3.3, .2), (-92, -84, 7, 7, 2.9, .6), (-117, -60, 7, 6, 3.0, .1), (92, 52, 9, 7, 3.2, -.4), (101, 60, 8, 7, 3.1, -.2), (88, 64, 7, 6, 2.9, -.5), (98, 72, 9, 7, 3.3, -.3), (110, 66, 8, 6, 3.0, -.1), (108, 80, 7, 7, 3.0, -.6)], at)
    for i, (x, z) in enumerate(((-83, -54), (-80, -58), (-90, -46), (-112, -50), (84, 54), (82, 60), (94, 44), (104, 50))): poplar(b, x, z, g.uniform(8, 13), i + 80, at(x, z) - .1)
    dyke(b, ((-61, -57), (-60.5, -30), (-62, -4), (-60, 24), (-61.5, 56)), 4., .9, 'mound', 13, at, ((26, 3.),)); dyke(b, ((61, -57), (60, -28), (61.5, 2), (60, 30), (61, 57)), 4., .9, 'mound', 17, at, ((60, 3.),))
    cart(b, 47, 50, .9); litter(b, g, 30, 28, 54); b.fires = [(x, .05, z, .6) for x, z in ((-14.5, 63), (9, 64), (-5, -65), (8, -66))]
    return b

def boat(b, x, z, turn=0., L=6.5, y=0., mast=False, seed=1):
    """River boat, tarred outside, drawn up on the bank: a deep plank hull with ribs and thwarts."""
    c, s = np.cos(turn), np.sin(turn); u = np.linspace(-1, 1, 15); q = np.linspace(-1, 1, 9); W = .95 * (1 - np.abs(u) ** 2.6) ** .8 + .015; H = .72 + .55 * np.abs(u) ** 2.4; K = .32 * np.abs(u) ** 3
    for k, (g_, flip) in enumerate(((1., False), (.93, True))):
        P = np.array([[(w * g_ * np.sign(j) * abs(j) ** .62, k0 * (1 if not k else 1) + (h - k0) * abs(j) ** 2.1 + .05 * k, a * L / 2 * (g_ ** .4)) for j in q] for a, w, h, k0 in zip(u, W, H, K)]); X, Y, Z = P[..., 0], P[..., 1], P[..., 2]; b.sheet('wood', np.stack([x + X * c + Z * s, y + Y, z - X * s + Z * c], -1), flip=flip, smooth=40., dens=.5)
    at = lambda a, w: (x + a * c + w * s, z - a * s + w * c)
    for w in (-.45, .05, .5): p = at(0, w * L / 2); hw = .9 * (1 - abs(w) ** 2.6) ** .8; b.box('wood', (p[0] - hw, p[0] + hw), (y + .46, y + .51), (p[1] - .13, p[1] + .13), turn=turn, bevel=.01, dens=.4)
    if mast: p = at(0, .4); b.lathe('wood', [(.07, 0), (.05, 4.6), (.0, 4.65)], (p[0], y + .1, p[1]), 8, dens=.3)
    for w in (-.8, .8): p = at(.3 * np.sign(w), w); b.box('wood', (p[0] - .03, p[0] + .03), (y + .62, y + .68), (p[1] - 1.5, p[1] + 1.5), turn=turn + .15 * w, dens=.3)
def reeds(b, x, z, r=1.4, n=26, H=2.3, seed=1, y=0.):
    """A stand of river cane."""
    g = np.random.default_rng(seed); V, F = [], []
    for i in range(n):
        a, d = g.uniform(0, 6.283), r * np.sqrt(g.random()); p = A(x + d * np.sin(a), y - .1, z + d * np.cos(a)); h = H * g.uniform(.65, 1.1); l = A(g.normal(0, .16), 1, g.normal(0, .16)); t = g.uniform(0, 3.14); w = A(np.cos(t), 0, np.sin(t)) * .022; k = len(V); V += [p - w, p + w, p + l * h]; F += [(k, k + 1, k + 2), (k + 1, k, k + 2)]
        for j in range(3): u = g.uniform(.3, .85); e = g.uniform(0, 6.283); o = p + l * h * u; q = o + A(np.sin(e) * .42, .30, np.cos(e) * .42) * g.uniform(.7, 1.2); s = A(np.cos(e), 0, -np.sin(e)) * .024; k = len(V); V += [o - s, o + s, q]; F += [(k, k + 1, k + 2), (k + 1, k, k + 2)]
    V = np.array(V); F = np.array(F); b.add('frond', V, F, np.zeros((len(F), 3, 2)) + V[F][..., :2], smooth=10., dens=.12)
def litter(b, g, n, R0, R1, at=lambda x, z: 0.):
    """What an army leaves lying about: broken shafts, pegs, sherds, dropped sacks. Low enough to walk over."""
    for i in range(n):
        t = g.uniform(0, 6.283); R = g.uniform(R0, R1); x, z = R * np.sin(t), R * np.cos(t); y = at(x, z); a = g.uniform(0, 3.14); k = g.integers(0, 6)
        if k < 2: L = g.uniform(.5, 1.3); b.box('shaft', (x - .013, x + .013), (y + .003, y + .027), (z - L / 2, z + L / 2), turn=a, dens=.4)
        elif k == 2: want(b, 'sack', x, z, np.degrees(a) * 2, .8, (84., 0.), .16)
        elif k == 3: want(b, 'rocks2', x, z, np.degrees(a) * 2, g.uniform(.35, .8))
        elif k == 4: want(b, 'sherds', x, z, np.degrees(a) * 2, g.uniform(.5, .8))
        else: b.box('shaft', (x - .2, x + .2), (y, y + .03), (z - .03, z + .03), turn=a, bevel=.01, dens=.4)

def shore():
    """Low bank of a great river: boats drawn up behind one army, date gardens behind the other, a walled town over the water."""
    b = Build(); b.cards = []; g = np.random.default_rng(21)
    def bank(X, Z): c = -61. + 3.4 * np.sin(X * .045) + 1.6 * np.sin(X * .13 + 1); d = np.clip((c - Z) / 7., 0, 1); s = np.maximum(np.maximum(np.abs(X), Z) - 58., 0.); return -2.6 * d * d * (3 - 2 * d) + (1 - d) * (4.5 * (1 - np.exp(-(s / 50.) ** 1.4)) * (.4 + np.clip(.5 + n2(X, Z, .018, 4, 5), 0, 2)) + .4 * np.clip(s / 18, 0, 1) * n2(X, Z, .06, 3, 6))
    at = lambda x, z: float(bank(np.array([x * 1.]), np.array([z * 1.]))[0])
    x = np.linspace(-57, 57, 58); X, Z = np.meshgrid(x, np.linspace(57, -57, 58)); b.sheet('silt', np.stack([X, np.minimum(bank(X, Z), 0), Z], -1), np.stack([X, -Z], -1), dens=1.7)
    xo = np.concatenate([np.linspace(-230, -57, 26), np.linspace(-57, 57, 30)[1:-1], np.linspace(57, 230, 26)])
    for zs, xs in ((np.linspace(230, 57, 22), xo), (np.linspace(-57, -74, 14), xo)): X, Z = np.meshgrid(xs, zs); b.sheet('silt', np.stack([X, bank(X, Z), Z], -1), np.stack([X, -Z], -1), smooth=60., dens=.35)
    for xs in (np.linspace(-230, -57, 26), np.linspace(57, 230, 26)): X, Z = np.meshgrid(xs, np.linspace(57, -57, 24)); b.sheet('silt', np.stack([X, bank(X, Z), Z], -1), np.stack([X, -Z], -1), smooth=60., dens=.35)
    X, Z = np.meshgrid(np.linspace(-260, 260, 30), np.linspace(-58, -236, 16)); b.sheet('water', np.stack([X, X * 0 - .62, Z], -1), np.stack([X, Z], -1), dens=.1)
    X, D = np.meshgrid(np.linspace(-260, 260, 60), np.linspace(0, 1, 8)); Z = -205 - D * 70 + 5 * np.sin(X * .03); b.sheet('silt', np.stack([X, -1.4 + 4.2 * np.clip(D * 3, 0, 1) ** .7 + 2 * D, Z], -1), np.stack([X, -Z], -1), smooth=60., dens=.1)
    citywall(b, -70, 122, -236, 13, lambda x, z: 2.6)
    for i, (x, y0, w, h) in enumerate(((-40, 9, 16, 12), (-6, 9, 26, 17), (34, 8, 14, 11), (66, 9, 20, 14), (96, 8, 12, 9))): b.box('white', (x - w / 2, x + w / 2), (y0, y0 + h), (-262, -246), dens=.05); b.lathe('white', [(w * .32, 0), (w * .30, w * .12)] + [(w * .30 * np.cos(q), w * .12 + w * .30 * np.sin(q)) for q in np.linspace(.15, np.pi / 2, 6)], (x, y0 + h, -254), 16, dens=.06) if i % 2 else None
    for i, (x, z, t, m) in enumerate(((-44, -60.5, .15, 0), (-36, -59.6, -.2, 1), (-27, -61.5, .1, 0), (-16, -61, .3, 0), (-6, -62.5, -.1, 1), (5, -61.2, .22, 0), (15, -59.5, -.3, 0), (27, -58.8, .05, 1), (38, -59.6, .2, 0), (49, -61.6, -.15, 0))): boat(b, x, z, t, g.uniform(5.6, 7.4), max(at(x, z), -.6) - .06, bool(m), i)
    for i, (x, z, t) in enumerate(((-22, -78, 1.2), (12, -86, 1.8), (41, -96, 1.4), (-52, -104, 1.7))): boat(b, x, z, t, 7., -.82, True, i)
    for i in range(30): x = g.uniform(-110, 110); z = -61.5 + 3.4 * np.sin(x * .045) + g.uniform(-2.5, .8); reeds(b, x, z, g.uniform(.9, 2.2), 22, g.uniform(1.7, 2.7), i, at(x, z)) if abs(x) > 52 or g.random() < .25 else None
    for i in range(20): x = g.uniform(-90, 90); z = g.uniform(64, 104); palm(b, x, z, g.uniform(7.5, 11.5), i + 2, at(x, z) - .1, far=z > 78)
    for i, (x, z, H) in enumerate(((-62, -20, 9), (-65, -15, 7.6), (-61, 24, 8.6), (63, 6, 9.4), (67, 11, 8), (61, 36, 7.8), (-68, 44, 10), (64, -38, 8.8))): palm(b, x, z, H, i + 60, at(x, z) - .1)
    for i, (x, z, r_, h, m) in enumerate(((-9, 66, 4.4, 5.0, 'tentr'), (3, 70, 5.4, 6.0, 'tentr'), (15, 66, 3.6, 4.0, 'tent'), (-22, 69, 3.4, 3.8, 'tent'), (27, 71, 3.4, 4.0, 'tentr'))): tent(b, x, z, r_, h, m, i, np.pi)
    for x in (-14, -3, 9): banner(b, x, 60.5, 6.2, 'silk', '-z', 1.3, 3.0); banner(b, x + 3, -56.5, 5.6, 'veil', '+z', 1.1, 2.2)
    for x0, z0, x1, z1, s in ((58, -30, 60, 30, 3), (-59, -40, -60, 10, 4)):                        # field walls along the date gardens
        n = int(abs(z1 - z0) / 6); [ruin(b, Frame((x0 + (x1 - x0) * k / n, 0, 0), '-x' if x0 > 0 else '+x'), *sorted((( z0 + (z1 - z0) * k / n), (z0 + (z1 - z0) * (k + 1) / n))), (1.0, 1.3, .7), .45, 'mudwall', s + k, .25, .3) for k in range(n)]
    litter(b, g, 40, 24, 52); cart(b, 46, 47, .7); cart(b, -40, -49, 2.0); b.fires = [(x, .05, z, .6) for x, z in ((-15, 62.5), (8, 63), (-20, -54), (22, -54.5))]; return b

def galley(b, x, z, turn=0., L=34., y=-.62, sail=True, seed=1):
    """Roman war galley at anchor: long low hull, one bank of oars, castle and mast amidships. Seen across water."""
    c, s = np.cos(turn), np.sin(turn); u = np.linspace(-1, 1, 23); q = np.linspace(-1, 1, 7); W = 2.5 * (1 - np.abs(u) ** 3.2) ** .7 + .04; H = 1.5 + 2.6 * np.abs(u) ** 5 + .5 * np.clip(u, 0, 1) ** 3
    P = np.array([[(w * np.sign(j) * abs(j) ** .6, -.5 + (h + .5) * abs(j) ** 1.8, a * L / 2) for j in q] for a, w, h in zip(u, W, H)]); X, Y, Z = P[..., 0], P[..., 1], P[..., 2]; b.sheet('wood', np.stack([x + X * c + Z * s, y + Y, z - X * s + Z * c], -1), smooth=40., dens=.12); at = lambda a, w: (x + a * c + w * s, z - a * s + w * c)
    b.sheet('wood', np.stack([x + X[:, [0, -1]] * .97 * c + Z[:, [0, -1]] * s, y + 0 * X[:, [0, -1]] + 1.25, z - X[:, [0, -1]] * .97 * s + Z[:, [0, -1]] * c], -1), dens=.08)
    for sg in (-1, 1):
        for i in range(17): a = at(sg * 2.3, (i - 8) * L * .044); e = at(sg * 7.2, (i - 8) * L * .044 - .9); d = A(e[0] - a[0], -1.5, e[1] - a[1]); n = A(-d[2], 0, d[0]); n = n / np.linalg.norm(n) * .06; o = A(a[0], y + 1.35, a[1]); V = np.array([o - n, o + n, o + d + n * 2.6, o + d - n * 2.6]); F = np.array([(0, 1, 2), (0, 2, 3), (2, 1, 0), (3, 2, 0)]); b.add('wood', V, F, np.zeros((4, 3, 2)), dens=.05)
    p = at(0, -L * .02); b.box('wood', (p[0] - 1.7, p[0] + 1.7), (y + 1.2, y + 3.6), (p[1] - 1.7, p[1] + 1.7), turn=turn, dens=.12); p = at(0, L * .10); b.lathe('wood', [(.22, 0), (.12, 13.), (.0, 13.1)], (p[0], y + 1, p[1]), 8, dens=.08)
    if sail:                                                             # a lateen sail, half furled
        k = np.linspace(0, 1, 9); a0 = np.array([at(0, L * .30)[0], y + 5., at(0, L * .30)[1]]); a1 = np.array([at(0, -L * .20)[0], y + 16., at(0, -L * .20)[1]]); yd = a0 + (a1 - a0) * k[:, None]; o = np.array([c, 0, -s]) * 1.2; rows = [yd + np.array([0, -1, 0]) * (v * 6.4 * np.sin(np.pi * np.clip(k * .92 + .06, 0, 1)) ** .7)[:, None] + o * np.sin(np.pi * v) * np.sin(np.pi * k)[:, None] for v in np.linspace(0, 1, 6)]; b.sheet('tent', rows, smooth=60., dens=.1)
def dome(b, x, y, z, r, mat='white', squash=.92, n=26, drum=0.):
    if drum: b.lathe(mat, [(r * 1.04, 0), (r * 1.04, drum)], (x, y, z), n, dens=.05)
    b.lathe(mat, [(r * np.cos(q), r * squash * np.sin(q)) for q in np.linspace(0, np.pi / 2, 9)], (x, y + drum, z), n, smooth=50., dens=.05); b.lathe('gold', [(.25, 0), (.18, 2.2), (.0, 2.3)], (x, y + drum + r * squash, z), 6, dens=.05)
def queen_city(b, z0=-330., s=.62):
    """Constantinople from the Asian shore in 626: the sea wall, the Hill with the Great Church, the Hippodrome, two columns, the aqueduct behind. Its order along the shore is right; its distances are drawn in."""
    g = np.random.default_rng(626); hill = lambda x, d: (30 * np.exp(-((x + 30) / 95.) ** 2) + 20 * np.exp(-((x - 105) / 70.) ** 2) + 24 * np.exp(-((x + 190) / 90.) ** 2)) * np.clip(d / 95., 0, 1) ** .75 * s * 1.5
    X, D = np.meshgrid(np.linspace(-330, 300, 80), np.linspace(-10, 190, 14)); Y = np.where(D < 0, -1.5, 1.2 + np.vectorize(hill)(X, np.clip(D, 0, None))); b.sheet('steppe2', np.stack([X, Y, z0 - D], -1), np.stack([X, D], -1), smooth=60., dens=.05)
    f = Frame((0, 0, z0), '+z'); xs = np.arange(-318, 270, 21.)              # the sea wall, with a square tower every bowshot
    for a, c in zip(xs, xs[1:]): b.plate('ashlar', f, rect(a, c, -2, 9.5), dens=.06); b.merlons('ashlar', f, a + 3.4, c - 3.4, 9.4, w=1.5, h=1.3, gap=1.1, d=.8, steps=1); b.box('ashlar', (a - 3.2, a + 3.2), (-2, 14.5), (z0 - 5, z0 + 3.2), '-y', dens=.06); b.merlons('ashlar', Frame((0, 0, z0 + 3.2), '+z'), a - 3.1, a + 3.1, 14.4, w=1.3, h=1.2, gap=.9, d=.7, steps=1)
    for i in range(620):                                                    # roofs, close together, climbing the hill
        x = g.uniform(-305, 262); d = 9 + 165 * g.random() ** 1.25
        if abs(x + 30) < 44 and 40 < d < 128 or -128 < x < -80 and 28 < d < 100: continue
        y = 1.0 + hill(x, d); w, l, h = g.uniform(6, 14), g.uniform(6, 11), g.uniform(4.5, 11) ; m = ('white', 'mudwall', 'brick')[int(g.choice(3, p=[.55, .2, .25]))]; b.box(m, (x - w / 2, x + w / 2), (y - 3, y + h), (z0 - d - l / 2, z0 - d + l / 2), '-y', dens=.05)
        if i % 4 == 0: b.plate('window', Frame((x, y, z0 - d + l / 2 + .08), '+z'), rect(-.5, .5, h * .55, h * .55 + 1.3), dens=.04)
        r = h + w * .22; F = Frame((x, y, z0 - d + l / 2), '+z'); b.plate(m, F, np.array([(-w / 2, h), (0, r), (w / 2, h)]), dens=.05); [b.sheet('tile', [[(x + q * w * .54, y + h - .2, z0 - d + l * .53), (x, y + r + .1, z0 - d + l * .53)], [(x + q * w * .54, y + h - .2, z0 - d - l * .53), (x, y + r + .1, z0 - d - l * .53)]], flip=q < 0, dens=.05) for q in (-1, 1)]
    k = 1.15; X0, Z0 = -30., z0 - 84.; y = 1 + hill(X0, 84)                   # the Great Church: a square of brick, four buttresses, half domes, the dome
    b.box('white', (X0 - 26 * k, X0 + 26 * k), (y - 6, y + 17 * k), (Z0 - 24 * k, Z0 + 24 * k), '-y', dens=.06); b.box('white', (X0 - 18 * k, X0 + 18 * k), (y + 17 * k, y + 27 * k), (Z0 - 17 * k, Z0 + 17 * k), '-y', dens=.06); b.box('white', (X0 - 14.5 * k, X0 + 14.5 * k), (y + 27 * k, y + 31 * k), (Z0 - 14.5 * k, Z0 + 14.5 * k), '-y', dens=.06)
    for q in (-1, 1):
        for w in (-1, 1): b.box('white', (X0 + q * 11 * k - 3.4 * k, X0 + q * 11 * k + 3.4 * k), (y, y + 29 * k), (Z0 + w * 19 * k - 4 * k, Z0 + w * 19 * k + 4 * k), '-y', dens=.06)
        dome(b, X0 + q * 14 * k, y + 17 * k, Z0, 13.5 * k, 'lead', .78); [dome(b, X0 + q * 22 * k, y + 13 * k, Z0 + w * 10 * k, 6.4 * k, 'lead', .8) for w in (-1, 1)]
    dome(b, X0, y + 31 * k, Z0, 15.2 * k, 'lead', .72, 40, 3.2 * k); F = Frame((X0, y, Z0 + 24 * k), '+z')
    for j, (h, n, w) in enumerate(((5, 9, 2.2), (12, 11, 1.8))): [b.plate('dark', F, arch(w * k, 3.0 * k, w * .5 * k, 6, base=0., x=c * k) + [0, h * k], w=.12, dens=.05) for c in np.linspace(-22, 22, n) if abs(abs(c) - 11) > 4.4]
    F = Frame((X0, y, Z0 + 17.05 * k), '+z'); [b.plate('dark', F, arch(1.5 * k, 2.6 * k, .75 * k, 6, base=0., x=c * k) + [0, 20.2 * k], w=.1, dens=.05) for c in np.linspace(-6.4, 6.4, 6)]
    for i in range(24): a = i / 24 * 2 * np.pi; r = 15.95 * k; b.box('dark', (X0 + r * np.sin(a) - .55 * k, X0 + r * np.sin(a) + .55 * k), (y + 31.5 * k, y + 33.7 * k), (Z0 + r * np.cos(a) - .5 * k, Z0 + r * np.cos(a) + .5 * k), dens=.04)
    y = 1 + hill(-104, 60); F = Frame((-104, y, z0 - 40), '+z')              # the Hippodrome’s curved end on its arches
    a = np.linspace(-np.pi * .62, np.pi * .62, 25); C = np.stack([-104 + 24 * np.sin(a), 0 * a, z0 - 66 + 24 * np.cos(a)], 1); b.sheet('brick', [C + [0, y - 8, 0], C + [0, y + 12, 0]], flip=True, dens=.05); [b.box('dark', (p[0] - .95, p[0] + .95), (y - 1, y + 7), (p[2] - .4, p[2] + .5), turn=float(q), dens=.04) for p, q in zip((C[:-1] + C[1:]) / 2 + [0, 0, .12], (a[:-1] + a[1:]) / 2)]
    for x, d, h, r, top in ((8, 78, 36, 2.1, 1), (52, 112, 34, 1.8, 0)):       # Justinian on his column, and Constantine’s
        y = 1 + hill(x, d); b.box('ashlar', (x - 3.6, x + 3.6), (y - 2, y + 5), (z0 - d - 3.6, z0 - d + 3.6), '-y', dens=.05); b.lathe('rose' if not top else 'ashlar', [(r, 5), (r * .86, h), (r * 1.5, h + 1.4), (r * 1.5, h + 2.2), (.0, h + 2.2)], (x, y, z0 - d), 14, dens=.05); b.lathe('gold', [(.9, 0), (1.1, 1.4), (.6, 3.1), (.55, 3.9), (.0, 4.3)], (x, y + h + 2.2, z0 - d), 8, dens=.05)
        if top: b.box('gold', (x - .7, x + 2.6), (y + h + 2.2, y + h + 4.4), (z0 - d - .6, z0 - d + .6), dens=.05)
    F = Frame((150, 1 + hill(150, 120) - 2, z0 - 150), '+z'); W = 100         # the aqueduct on the saddle between two hills
    b.plate('ashlar', F, rect(-W, W, 0, 30), [arch(7, 11, 3.5, 7, base=0., x=c) + [0, 2.] for c in np.arange(-W + 7, W, 11)] + [arch(6.4, 6, 3.2, 7, base=0., x=c) + [0, 17.] for c in np.arange(-W + 7, W, 11)], depth=3., dens=.04)
    for x, d, r in ((-150, 60, 6.5), (76, 60, 7.5), (120, 84, 8.), (196, 52, 6.), (-216, 80, 7.2), (-264, 40, 5.5)): y = 1 + hill(x, d); b.box('brick', (x - r * 1.5, x + r * 1.5), (y - 3, y + r * 1.5), (z0 - d - r * 1.4, z0 - d + r * 1.4), '-y', dens=.05); dome(b, x, y + r * 1.5, z0 - d, r, 'lead', .8, 18, 2.)
    for i in range(46): x = g.uniform(-300, 255); d = g.uniform(14, 150); H = g.uniform(8, 14); b.lathe('cone', [(.0, 0), (1.5, 1.2), (1.7, 3.), (1.0, H * .7), (.0, H)], (x, 1 + hill(x, d) - .5, z0 - d), 7, smooth=50., dens=.05)
def strait():
    """The beach at Chalcedon in the summer of 626, the Persian camp behind, and across the water the city that nobody has taken."""
    b = Build(); b.cards = []; g = np.random.default_rng(77)
    def bank(X, Z): c = -60. + 3.0 * np.sin(X * .038 + 2) + 1.4 * np.sin(X * .15 + 1); d = np.clip((c - Z) / 9., 0, 1); s = np.maximum(np.maximum(np.abs(X), Z) - 58., 0.); return -2.6 * d * d * (3 - 2 * d) + (1 - d) * (15. * (1 - np.exp(-(s / 60.) ** 1.5)) * (.4 + np.clip(.5 + n2(X, Z, .018, 4, 15), 0, 2)) + .6 * np.clip(s / 18, 0, 1) * n2(X, Z, .06, 3, 16))
    at = lambda x, z: float(bank(np.array([x * 1.]), np.array([z * 1.]))[0])
    x = np.linspace(-57, 57, 58); X, Z = np.meshgrid(x, np.linspace(57, -57, 58)); b.sheet('silt', np.stack([X, np.minimum(bank(X, Z), 0), Z], -1), np.stack([X, -Z], -1), dens=1.7); xo = np.concatenate([np.linspace(-230, -57, 26), np.linspace(-57, 57, 30)[1:-1], np.linspace(57, 230, 26)])
    for zs, xs, m in ((np.linspace(230, 57, 22), xo, 'scrub'), (np.linspace(-57, -74, 14), xo, 'silt')): X, Z = np.meshgrid(xs, zs); b.sheet(m, np.stack([X, bank(X, Z), Z], -1), np.stack([X, -Z], -1), smooth=60., dens=.35)
    for xs in (np.linspace(-230, -57, 26), np.linspace(57, 230, 26)): X, Z = np.meshgrid(xs, np.linspace(57, -57, 24)); b.sheet('scrub', np.stack([X, bank(X, Z), Z], -1), np.stack([X, -Z], -1), smooth=60., dens=.35)
    X, Z = np.meshgrid(np.linspace(-420, 400, 40), np.linspace(-58, -345, 24)); b.sheet('water', np.stack([X, X * 0 - .62, Z], -1), np.stack([X, Z], -1), dens=.08); queen_city(b)
    for i, (x, z, t, sl) in enumerate(((-46, -150, 1.25, 1), (6, -176, 1.75, 0), (58, -140, 1.42, 1), (112, -205, 1.6, 1), (-108, -215, 1.5, 0), (-6, -262, 1.55, 1))): galley(b, x, z, t, g.uniform(30, 37), sail=bool(sl), seed=i)
    for i, (x, z, t) in enumerate(((-39, -59.6, .2), (-30, -60.5, -.15), (-21, -59.2, .35), (-12, -60.6, .05), (-3, -59.8, -.25), (9, -60.8, .12), (18, -59.4, .3), (27, -60.4, -.1), (36, -59.0, .18), (47, -60.2, -.3))): boat(b, x, z, t, g.uniform(6.5, 9.), max(at(x, z), -.6) - .06, False, i)
    for i, (x, z, t) in enumerate(((-26, -82, .9), (20, -90, 2.3), (44, -104, .4))): boat(b, x, z, t, 8., -.80, False, 20 + i)
    for i, (x, z, r_, h, m) in enumerate(((-12, 66, 4.6, 5.2, 'tentr'), (1, 71, 5.8, 6.6, 'tentr'), (14, 66, 4.0, 4.4, 'tentb'), (-25, 70, 3.6, 4.0, 'tent'), (27, 71, 3.6, 4.2, 'tentr'), (-37, 74, 3.4, 3.8, 'tent'), (39, 75, 3.6, 4.0, 'tent'), (-6, 88, 4., 4.4, 'tent'), (20, 90, 4., 4.4, 'tentb'), (-24, 92, 4., 4.4, 'tentr'))): tent(b, x, z, r_, h, m, i, np.pi)
    for x in (-17, -6, 6, 18): banner(b, x, 60.5, 6.4, 'silk', '-z', 1.3, 3.2)
    def tree(x, z, H, r, k):                                               # cypress when tall, olive when round
        cypress(b, x, z, H, r, k, at(x, z) - .1, bed=False)
    for i in range(120):
        x, z = g.uniform(-150, 150), g.uniform(-40, 170)
        if max(abs(x), z) < 62 or (abs(x) < 44 and z < 98): continue
        tree(x, z, *((g.uniform(7, 12), g.uniform(.9, 1.3)) if g.random() < .35 else (g.uniform(3.2, 4.8), g.uniform(1.7, 2.4))), 300 + i)
    for i in range(26): t = g.uniform(0, 6.283); boulder(b, g.uniform(-56, 56), -57 + g.uniform(-3, 1.5), g.uniform(.12, .5), i + 5)
    litter(b, g, 46, 22, 52); cart(b, 44, 46, .7); cart(b, -42, 40, 2.0); cart(b, 24, -48, 1.1); b.fires = [(x, .05, z, .7) for x, z in ((-17, 62.5), (9, 63), (-34, -52), (30, -53), (2, -55))]; return b

def kyz(b, x, z, y=0., W=26., D=20., H=14., seed=1):
    """A corrugated house-castle of the Merv oasis: a sloping foot, and above it a wall of tall half-columns side by side, few windows, the top worn ragged."""
    g = np.random.default_rng(seed); r = 1.15; P = []; side = lambda a, c, n: [(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t) for t in np.arange(n * 6) / (n * 6)]; hw, hd = W / 2, D / 2; nx, nz_ = int(W / (2 * r)), int(D / (2 * r)); path = side((-hw, hd), (hw, hd), nx) + side((hw, hd), (hw, -hd), nz_) + side((hw, -hd), (-hw, -hd), nx) + side((-hw, -hd), (-hw, hd), nz_); path = np.array(path + path[:1]); N = np.concatenate([np.repeat([(0, 1)], nx * 6, 0), np.repeat([(1, 0)], nz_ * 6, 0), np.repeat([(0, -1)], nx * 6, 0), np.repeat([(-1, 0)], nz_ * 6, 0), [(0, 1)]]); q = np.abs(np.sin(np.arange(len(path)) / 6 * np.pi)) ** .7
    top = H * (1 - .16 * np.clip(.4 + 1.3 * fbm(np.stack([path[:, 0], path[:, 0] * 0 + seed, path[:, 1]], 1), .16, 3, seed), 0, 1)); top[-1] = top[0]
    for h, o, k in ((0., 2.6, 0), (.10, 2.1, 0), (.34, .55, 0), (.40, .30, 0), (.43, .35, .5), (.50, .10, 1), (.75, .02, 1), (.94, -.03, 1), (1., -.05, .8)): e = path + N * (o + q[:, None] * k * .95); P.append(np.stack([x + e[:, 0], y + h * top, z + e[:, 1]], 1))
    P.append(np.stack([x + path[:, 0] * .92, y + top * .97, z + path[:, 1] * .92], 1)); P.append(np.stack([x + path[:, 0] * .9, y + top * .5, z + path[:, 1] * .9], 1)); u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); b.sheet('mudwall', P, np.stack([np.stack([u, p[:, 1]], 1) for p in P]), smooth=50., dens=.22)
def mill():
    """A water-mill outside Merv by moonlight: a mud-brick mill-house, its feed tower and canal, millstones, sacks, one lamp."""
    b = Build(); b.cards = []; g = np.random.default_rng(31); ground(b, 'yardmud', 120., 13., 26, lambda X, Z: 2.2 * (1 - np.exp(-(np.maximum(np.maximum(np.abs(X), np.abs(Z)) - 16, 0) / 34.) ** 1.5)) * (.4 + np.clip(.5 + n2(X, Z, .03, 3, 4), 0, 2)))
    # mill-house: barrel-vaulted, one door, one lit window
    f = Frame((0, 0, -11.4), '+z'); d = arch(1.5, 1.75, .75, 14); w = arch(.55, .5, .28, 10, base=0) + [2.6, 1.5]; t = np.linspace(np.pi, 0, 19); gable = np.concatenate([[(-4.6, 0)], [(-4.6, 3.1)], np.stack([4.6 * np.cos(t), 3.1 + 2.7 * np.sin(t)], 1)[1:-1], [(4.6, 3.1)], [(4.6, 0)]]); b.plate('mudwall', f, gable, [d, w], depth=.7, back=True, dens=1.2); archivolt(b, f, d, 'rose', .26, .05); door(b, Frame((0, 0, -11.85), '+z'), 0, 1.5, 2.45)
    e = np.stack([4.6 * np.cos(t), 3.1 + 2.7 * np.sin(t)], 1); b.sheet('mudwall', [[(x, y, z) for x, y in e] for z in (-11.4, -22.)], smooth=50., flip=False, dens=.7); [b.box('mudwall', tuple(sorted((s * 4.6, s * 5.1))), (0, 3.2), (-22, -11.4), '-y', bevel=.05, dens=.7) for s in (-1, 1)]; b.plate('ember', Frame((0, 0, -12.05), '+z'), rect(2.2, 3.0, 1.45, 2.4), dens=.2)
    for s in (-1, 1): b.box('mudwall', tuple(sorted((s * 3.4, s * 4.7))), (0, .42), (-11.4, -10.9), '-y', bevel=.04, dens=.8)
    # feed tower and channel on arches from the west, tail-race under the yard wall
    b.lathe('ashlar', [(1.55, 0), (1.35, 3.9), (1.5, 4.0), (1.5, 4.3), (1.1, 4.3), (1.1, 3.6), (.0, 3.6)], (-7.6, 0, -15.6), 22, dens=.8); f = Frame((0, 0, -14.9), '+z'); b.plate('ashlar', f, np.array([(-46, -.3), (-46, 4.4), (-8.6, 4.2), (-8.6, -.3)]), [arch(2.6, 1.9, 1.3, 14, base=-.2, x=-12.2 - 4.2 * i) for i in range(8)], depth=1.5, back=True, dens=.5)
    b.sheet('water', [[(-46, 4.32, z), (-7.6, 4.1, z)] for z in (-15.15, -16.15)], dens=.2); b.sheet('water', [[(-6.5, 4.02, -15.2), (-6.3, .1, -15.0)], [(-6.5, 4.02, -14.6), (-6.3, .1, -14.4)]], dens=.2)
    X, Z = np.meshgrid(np.linspace(-26, -11.6, 14), np.linspace(-11.0, -13.6, 4)); b.sheet('water', np.stack([X, X * 0 + .06, Z], -1), np.stack([X, Z], -1), dens=.3); [b.box('ashlar', (-26, -11.4), (0, .34), (z - .22, z + .22), '-y', bevel=.04, dens=.5) for z in (-10.8, -13.8)]
    # yard walls, broken here and there
    ruin(b, Frame((-12.6, 0, 0), '+x'), -13.2, -3.0, (2.4, 2.5, 2.2, 1.2), .6, 'mudwall', 2, .3); ruin(b, Frame((-12.6, 0, 0), '+x'), .2, 13., (1.0, 2.0, 2.4, 2.3), .6, 'mudwall', 3, .3); ruin(b, Frame((12.6, 0, 0), '-x'), -13., 13.2, (2.4, 2.3, 1.4, .8, 1.9, 2.4), .6, 'mudwall', 4, .3)
    for s in (-1, 1): ruin(b, Frame((0, 0, 13.), '-z'), *sorted((s * 2.2, s * 12.8)), (2.4, 2.2, 1.7, 2.3)[::s], .6, 'mudwall', 6 + s, .3)
    # the gate: a brick arch somebody was proud of once, its crown fallen in on one side
    ga = arch(3.4, 1.95, 1.7, 22); fr = Frame((0, 0, 12.55), '-z'); gx = np.array([-2.75, -2.3, -1.7, -1.1, -.5, .1, .7, 1.3, 1.9, 2.4, 2.75]); crown(b, 'mudwall', fr, gx, (3.7, 4.3, 4.75, 4.9, 4.95, 4.7, 4.45, 4.1, 3.5, 2.9), .9, (2.2, 2.8, 3.5, 3.9, 3.95, 3.95, 3.85, 3.5, 2.8, 2.2), [ga], seed=41, dens=1.2)
    archivolt(b, fr, ga, 'rose', .30, .06); archivolt(b, Frame((0, 0, 13.45), '+z'), ga, 'rose', .30, .06); [b.box('ashlar', tuple(sorted((s * 1.62, s * 2.86))), (0, .5), (12.45, 13.55), '-y', bevel=.05, dens=.8) for s in (-1, 1)]
    skirt(b, [(-12.62, -13.1), (-12.6, -8), (-12.62, -3.0)], .7, .24, seed=2); skirt(b, [(-12.62, .2), (-12.62, 13.)], .75, .26, seed=3); skirt(b, [(12.62, 13.), (12.62, -13.)], .7, .24, seed=4); skirt(b, [(2.5, 13.02), (12.6, 13.02)], .7, .24, seed=5); skirt(b, [(-12.6, 13.02), (-2.5, 13.02)], .7, .22, seed=6)
    # millstones, sacks, jars
    for i, (x, z, k) in enumerate(((10.6, -8.6, 0), (10.9, -6.6, 1), (-10.6, 5.8, 0))):
        ro = np.array([(.10, 0), (.62, 0), (.64, .02), (.64, .16), (.60, .18), (.10, .15), (.10, 0)]); b.lathe('ashlar', ro, (x, 0, z), 24, dens=.7)
        if k == 0: b.lathe('ashlar', ro, (x + .08, .18, z - .05), 24, dens=.7)
    q = turned((11.75, .62, -4.4), -1.35); c = np.linspace(0, 2 * np.pi, 25)[:-1]; b.plate('ashlar', q, np.stack([.64 * np.cos(c), .64 * np.sin(c)], 1), [np.stack([.1 * np.cos(-c), .1 * np.sin(-c)], 1)[::2]], depth=.16, back=True, dens=.7)
    sack = np.array([(.0, 0), (.27, .01), (.33, .16), (.31, .42), (.20, .60), (.07, .68), (.11, .76), (.0, .77)])
    for i, (x, z, y, s) in enumerate(((5.6, -10.5, 0, 1), (6.3, -10.4, 0, 1.05), (7.0, -10.6, 0, .95), (5.95, -10.55, .58, .9), (8.4, -10.2, 0, 1), (-10.9, -8.3, 0, 1), (-10.6, -7.5, 0, .9))): b.lathe('tent', sack * s, (x, y, z), 14, smooth=45., dens=.6)
    for x, z, s in ((-6.2, -10.6, 1.), (-6.9, -10.9, .8), (10.9, 10.8, 1.1)): jar(b, x, z, s)
    cart(b, 9.2, 9.4, .5); cart(b, -9.6, 9.8, 2.2); brazier(b, 3.2, -9.9, 0, .8); [brazier(b, s * 3.7, 11.7, 0, .9) for s in (-1, 1)]
    for i, (x, z, H) in enumerate(((-15.5, -7, 9), (-17, 3, 11), (-15.6, 10, 9.5), (16, -11, 10), (17.5, 2, 11.5), (15.8, 11, 9), (-20, -24, 12), (12, -26, 11), (4, 22, 10), (-8, 24, 11.5))): poplar(b, x, z, H, i + 3, 0, .7)
    for i in range(9): x = g.uniform(-26, -13); reeds(b, x, -14.0 + g.normal(0, .2), .7, 16, 1.7, i + 90)
    citywall(b, -110, 60, 96, 12, lambda x, z: 1.2); kyz(b, 27, -54, 2.0, 27, 20, 15, 4); kyz(b, -52, -78, 2.2, 20, 16, 12, 9); [b.plate('window', Frame((27 + u, 0, -42.75), '+z'), arch(.7, y_ + 1.5, .35, 6, base=y_), dens=.1) for u, y_ in ((-4.6, 10.4), (2.3, 11.0))]; citywall(b, -150, -78, -120, 9, lambda x, z: 2.4); litter(b, g, 14, 7, 11.5)
    b.fires = [(3.2, .76, -9.9, .7), (2.6, 1.9, -11.2, .32), (-3.7, .84, 11.7, .7), (3.7, .84, 11.7, .7)]; return b

def plain():
    """Flat steppe on the edge of the Mesopotamian plain, a camp at each end. Early sun through dust."""
    b = Build(); b.cards = []; g = np.random.default_rng(3)
    def wave(X, Z): d = np.maximum(np.maximum(np.abs(X), np.abs(Z)) - 58., 0.); return 7.5 * (1 - np.exp(-(d / 60.) ** 1.4)) * (.35 + 1.0 * np.clip(.5 + n2(X, Z, .016, 4, 5), 0, 2)) + .5 * np.clip(d / 20, 0, 1) * n2(X, Z, .06, 3, 6)
    ground(b, 'steppe', 230., 60., 40, wave)
    for i, (x, z, r, h, m) in enumerate(((-9, 66, 4.6, 5.2, 'tentr'), (2, 71, 5.8, 6.4, 'tentr'), (13, 66, 3.8, 4.2, 'tent'), (-21, 69, 3.4, 3.8, 'tent'), (24, 71, 3.6, 4.2, 'tentr'), (-32, 74, 3.4, 3.8, 'tent'), (36, 73, 3.2, 3.6, 'tent'), (-12, -69, 3.6, 3.6, 'tent'), (-1, -72, 4.4, 4.8, 'tentb'), (11, -68, 3.4, 3.6, 'tent'), (22, -72, 3.4, 3.8, 'tentb'), (-24, -73, 3.4, 3.6, 'tent'), (-35, -69, 3.2, 3.4, 'tentb'), (34, -70, 3.2, 3.4, 'tent'))): tent(b, x, z, r, h, m, i, np.pi if z > 0 else 0.)
    for x in (-15, -5, 6, 18): banner(b, x, 60.5, 6.4, 'silk', '-z', 1.3, 3.0); banner(b, x + 1, -61., 6.0, 'veil', '+z', 1.2, 2.4)
    for i in range(34):                                                  # Roman stakes
        x = -34 + 2.05 * i; b.box('wood', (x - .06, x + .06), (0, 1.5), (-64.1, -63.98), '-y', turn=.3 * (i % 3), dens=.15)
    for i, (x, z, H) in enumerate(((-63, 22, 9), (-66, 25, 7.5), (-62, 28, 8.2), (-70, 20, 10), (64, -14, 9.4), (68, -18, 8), (63, -21, 7.2), (70, 30, 9), (66, 34, 8.4), (-68, -34, 9), (-72, -30, 7.6), (-60, 62, 8), (61, 58, 9))): palm(b, x, z, H, i + 3, float(wave(np.array([x * 1.]), np.array([z * 1.]))[0]))
    for i in range(16): t = g.uniform(0, 6.283); R = g.uniform(60, 90); x, z = R * np.sin(t), R * np.cos(t); boulder(b, x, z, g.uniform(.5, 1.8), i + 3)
    at = lambda x, z: float(wave(np.array([x * 1.]), np.array([z * 1.]))[0]); palace(b, 62, -178, 5.5); citywall(b, -150, 8, -186, 11, at); citywall(b, 118, 214, -190, 11, at)
    for i in range(30): x = g.uniform(-60, 180); z = g.uniform(-160, -128); palm(b, x, z, g.uniform(8, 12), i + 50, at(x, z) - .2, far=True)
    f = Frame((-76, 3, -8), '+x'); b.plate('mudwall', f, np.array([(-7, -4), (-7, 7.4), (-5.2, 8.8), (-3, 6.6), (-1, 9.4), (1.5, 8.6), (3.4, 5.2), (5.5, 6.4), (7, 3.0), (7, -4)]), [arch(2.6, 3.0, 1.5, 14)], depth=2.2, back=True, dens=.25)
    host(b, g, -44, -18, 59.5, -1, ('tentr', 'tent'), 2, at, mark=12); host(b, g, 22, 46, 59.5, -1, ('tentr', 'tent'), 2, at, mark=12); host(b, g, -44, -6, -60, 1, ('tentb', 'tent'), 2, at); host(b, g, 8, 44, -60, 1, ('tentb', 'tent'), 2, at); bushes(b, g, 80, 12, 56); bushes(b, g, 50, 60, 100, at, size=(.4, 1.0))
    litter(b, g, 46, 26, 54); [reeds(b, x_, z_, 1.6, 20, 1.9, i, at(x_, z_)) for i, (x_, z_) in enumerate(((-60, -8), (-61, 4), (60, 6), (62, 44), (-62, 46), (60, -44), (-59, -16), (-60.5, -2), (-58.6, 12), (59, -8), (61, 14), (58.6, -36)))]; tell(b, -92, -176, at(-92, -176) - 1, 46, 17, 4); dyke(b, ((-57, 56), (-56.5, 30), (-58, 4), (-56, -20), (-57.5, -52), (-50, -60)), 5.5, 1.7, 'steppe2', 3, at, ((38, 3.),)); dyke(b, ((57, 58), (58.5, 20), (56.5, -6), (58, -34), (55, -58)), 5., 1.4, 'steppe2', 8, at, ((50, 3.),)); dyke(b, ((-64, 50), (-62.5, 10), (-63.5, -44)), 5., 1.2, 'steppe2', 5, at); cart(b, 50, 47, .5); cart(b, -47, -50, 2.2); cart(b, 44, -30, 1.1); b.fires = [(x, .05, z, .6) for x, z in ((-15.5, 62.5), (8.5, 63), (-6.5, -64), (17, -65))]
    return b

def town():
    """A street in a mud-brick town on the frontier, the night it burned."""
    b = Build(); b.cards = []; g = np.random.default_rng(8); ground(b, 'street', 46., 22., 26); houses = []
    for s, face in ((-1, '+x'), (1, '-x')):
        z = -24.; k = 0
        while z < 23:
            w = g.uniform(5.2, 7.6); H = g.uniform(3.3, 4.6) + (2.6 if g.random() < .35 else 0); x = s * (9.6 + g.uniform(0, .5)); c = z + w / 2; lo, hi = (z - 0, z + w); u = (lambda q: -q) if s < 0 else (lambda q: q); a, d = sorted((u(lo), u(hi))); m = (a + d) / 2; burnt = g.random() < .5; holes = [arch(1.25, 1.9, .55, 10, x=m - 1.0)] + ([arch(.6, 1.9, .28, 8, base=1.35, x=m + 1.3)] if w > 5.6 else []) + ([arch(.6, 4.6, .28, 8, base=4.05, x=m + q) for q in (-1.2, 1.1)] if H > 5.4 and not burnt else [])
            sd = 31 + k * 2 + (s > 0)
            if burnt: n_ = int((d - a) / .33); Xe = np.linspace(a, d, n_ + 1); xm = (Xe[1:] + Xe[:-1]) / 2; T = H * (1 - .55 * np.clip(.5 + 1.5 * fbm(np.stack([xm, xm * 0 + sd * 3, xm * 0], 1), .33, 3, sd + 5), 0, 1)); lo_ = np.where(np.abs(xm - (m - 1.0)) < 1.0, 2.75, np.where(np.abs(xm - (m + 1.3)) < .6, 2.45, .5)); crown(b, 'mudwall', Frame((x, 0, 0), face), Xe, T, .62, lo_, holes, sd)
            else: wall_line(b, a, d, (x, 0, 0), H, face, sd, holes)
            None if burnt else b.box('dark', sorted((x + s * .55, x + s * .75)), (0, 3.), (z + .3, z + w - .3), '-y', dens=.05)
            if burnt: n_ = int((d - a) / .45); Xe = np.linspace(a, d, n_ + 1); xm = (Xe[1:] + Xe[:-1]) / 2; crown(b, 'soot', Frame((x + s * 6., 0, 0), face), Xe, H * .95 * (1 - .40 * np.clip(.5 + 1.5 * fbm(np.stack([xm, xm * 0 + sd * 5, xm * 0], 1), .3, 3, sd + 9), 0, 1)), .55, np.where(np.abs(xm - (m + .6)) < .7, 2.7, .4), [arch(.7, 1.0, .3, 8, base=1.2, x=m + .6)], sd + 40, .7); [b.box('soot', sorted((x + s * g.uniform(1., 4.6), x + s * g.uniform(1., 5.2))), (0, g.uniform(.12, .5)), tuple(sorted(g.uniform(z + .4, z + w - .4, 2))), '-y', turn=g.uniform(-.3, .3), bevel=.05, dens=.2) for _ in range(4)]
           
            for q in (0, 1):                                              # party walls: whole ones flat, burnt ones broken down towards the street
                zz = z + q * w
                if burnt: n_ = 11; Xe = np.linspace(.5, 6., n_ + 1); xm = (Xe[1:] + Xe[:-1]) / 2; e_ = (lambda v: v if s > 0 else -v[::-1]); hh = H * (.42 + .36 * xm / 6 + .16 * np.sin(xm * 2.1 + zz)); crown(b, 'soot', Frame((x, 0, zz + .24), '+z'), e_(Xe), hh if s > 0 else hh[::-1], .48, .5, (), int(200 + k * 4 + q * 2 + (s > 0)), .5)
                else: b.box('mudwall', sorted((x + s * .5, x + s * 6)), (0, H * .97), (zz - .24, zz + .24), '-y', dens=.3)
            if not burnt: b.box('mudwall', sorted((x + s * .1, x + s * 6)), (H - .5, H - .22), (z, z + w), '-y', dens=.3); [b.box('wood', sorted((x - s * .45, x + s * .3)), (H - .72, H - .56), (zz - .07, zz + .07), dens=.3) for zz in np.arange(z + .5, z + w - .2, .9)]; door(b, Frame((x + s * .32, 0, 0), face), m - 1.0, 1.25, 2.45)
            else:
                for q in range(4): zz = z + .8 + q * (w - 1.6) / 3; h0 = H * g.uniform(.5, .8); b.plate('char', Frame((0, 0, zz), '+z'), np.array([(x + s * .2, h0), (x + s * .2, h0 + .16), (x + s * 5, h0 * .2 + .16), (x + s * 5, h0 * .2)])[:: 1 if s > 0 else -1], depth=.16, back=True, dens=.2)
                houses.append((x + s * 1.9, H * .28, c, 1.5)); houses.append((x + s * 1.0, H * .62, c + g.uniform(-1.5, 1.5), .9))
            z += w; k += 1
    # north: the town shrine, still standing; south: the gate
    f = Frame((0, 0, -23.5)); top = 6.4; b.plate('plaster', f, rect(-10, 10, 0, top), [arch(3.6, 2.4, 2.0, 24)] + [arch(1.2, 2.2, .6, 12, base=.8, x=q) for q in (-5, 5)], .8, dens=1.); archivolt(b, f, arch(3.6, 2.4, 2.0, 24), 'rose', .36, .07); band(b, f, 'vine', -10, 10, 5.2, .62); cornice(b, f, -10, 10, 5.9, .2, .28); b.merlons('plaster', f, -10, 10, 6.2, 1., .9, .4, .42); b.plate('mudwall', Frame((0, 0, -27.5)), rect(-10, 10, 0, 6), dens=.3); altar(b, 0, -25.6, 1.0)
    f = Frame((0, 0, 24.), '-z'); b.plate('mudwall', f, rect(-10.5, 10.5, 0, 6.6), [arch(3.8, 2.9, 1.9, 24)], 1.4, dens=.8); b.merlons('mudwall', f, -10.5, 10.5, 6.6, 1.1, .9, .5, .5)
    # the gate's own dress: two towers, a painted frieze, blind niches in stepped frames, putlogs, one leaf of the door hanging and the other on its face in the road
    archivolt(b, f, arch(3.8, 2.9, 1.9, 24), 'rose', .42, .08); band(b, f, 'vine', -10.5, 10.5, 5.35, .62); cornice(b, f, -10.5, 10.5, 6.05, .20, .28)
    for q in (-1, 1):
        x0, x1 = sorted((q * 3.0, q * 5.4)); b.box('mudwall', (x0, x1), (0, 8.3), (22.4, 24.6), '-y', dens=.5); F = Frame((0, 0, 22.38), '-z'); lo, hi = sorted((-x0, -x1)); b.merlons('mudwall', F, lo, hi, 8.3, .8, .8, .4, .45); cornice(b, F, lo, hi, 7.6, .16, .24); band(b, F, 'rose', lo, hi, 4.6, .5); m = (lo + hi) / 2
        for w_, h0, h1, d_ in ((.78, 1.0, 3.9, .10), (.60, 1.0, 3.65, .06)): b.plate('plaster', F, rect(m - w_, m + w_, h0, h1), [arch(w_ * 1.3, h1 - .75, w_ * .65, 10, base=h0 + .2, x=m)], w=d_, depth=d_, back=True, dens=.6)
        b.plate('dark', F, arch(.62, 2.95, .31, 10, base=1.2, x=m), w=.015, dens=.1); b.plate('window', F, arch(.5, 6.9, .25, 8, base=5.7, x=m), w=.02, dens=.12)
        for k in range(3): u = q * (6.6 + k * 1.45); b.box('wood', (u - .08, u + .08), (4.55, 4.71), (23.45, 24.1), dens=.2); b.plate('dark', f, arch(.55, 2.6, .27, 8, base=1.35, x=-u), w=.02, dens=.1)
        banner(b, q * 8.05, 23.72, 2.9, 'tentr', '-z', 1.1, 2.6, 2.2)
    b.box('char', (-1.95, -1.80), (.05, 3.2), (22.2, 24.0), turn=.35, dens=.5); b.box('char', (.2, 1.9), (.02, .13), (18.9, 21.9), turn=.5, dens=.5); [b.box('iron', (.25, 1.85), (.13, .15), (19.4 + k, 19.5 + k), turn=.5, dens=.3) for k in (0, 1., 1.9)]
    # what people dropped as they ran
    litter(b, g, 46, 1.6, 9.); litter(b, g, 26, 9., 19.)
    for n_, x, z, t_, s_ in (('rug1', 4.9, 8.2, 24, 1.), ('mat2', -4.6, 3.0, 110, 1.), ('jar_broken', -6.4, -1.6, 0, 1.), ('jar_broken', 6.2, 7.0, 90, .9), ('sacks', 7.3, 8.9, 200, .9), ('rug1', -5.6, -9.4, 70, .9), ('jar_broken', 5.6, -6.2, 40, 1.), ('wheel', -7.8, 5.6, 0, 1.), ('mat1', 2.6, -13.5, 15, 1.)): want(b, n_, x, z, t_, s_)
    # over the roofs: the watch-tower alight, which can be seen from every part of the street, and the rest of the town going up behind
    tx, tz = 7.5, -43.; b.box('mudwall', (tx - 3.4, tx + 3.4), (0, 15.5), (tz - 3.4, tz + 3.4), '-y', dens=.22); [b.box('wood', (tx - 4.1, tx + 4.1), (y_, y_ + .3), (tz - 4.1, tz + 4.1), dens=.12) for y_ in (15.4, 18.3)]; [b.box('char', (tx + u * 3.8 - .16, tx + u * 3.8 + .16), (15.7, 18.4 + 1.9 * (abs(u) < .9)), (tz + w_ * 3.8 - .16, tz + w_ * 3.8 + .16), dens=.1) for u in (-1, -.34, .34, 1) for w_ in (-1, 1)]; [b.box('wood', (tx - 3.9, tx + 3.9), (15.8, 16.9), (tz + w_ * 3.75 - .05, tz + w_ * 3.75 + .05), dens=.12) for w_ in (-1, 1)]; [b.box('wood', (tx + w_ * 3.75 - .05, tx + w_ * 3.75 + .05), (15.8, 16.9), (tz - 3.9, tz + 3.9), dens=.12) for w_ in (-1, 1)]
    for F in (Frame((tx, 0, tz + 3.42), '+z'), Frame((tx - 3.42, 0, tz), '-x'), Frame((tx + 3.42, 0, tz), '+x')): [b.plate('window', F, arch(.8, y_ + 1., .4, 6, base=y_, x=u), dens=.1) for y_ in (6.4, 11.2) for u in (-1.5, 1.5)]
    h_ = np.random.default_rng(88)
    for i in range(34):
        x = h_.choice([-1, 1]) * h_.uniform(20, 40); z = h_.uniform(-44, 30); w, l, H = h_.uniform(5, 9), h_.uniform(5, 9), h_.uniform(4.2, 9.5)
        if i > 25: x, z = h_.uniform(-24, 24), h_.uniform(-46, -36); H = h_.uniform(6, 9)
        if abs(x - tx) < 9 and abs(z - tz) < 9: continue
        b.box('mudwall', (x - w / 2, x + w / 2), (0, H), (z - l / 2, z + l / 2), '-y', dens=.08)
        if i % 3 == 0: b.lathe('mudwall', [(min(w, l) * .42 * np.cos(q), H + min(w, l) * .40 * np.sin(q)) for q in np.linspace(0, 1.5, 7)], (x, 0, z), 14, smooth=60., dens=.08)
        else: b.box('soot', (x - w / 2 + .35, x + w / 2 - .35), (H - .02, H + .02), (z - l / 2 + .35, z + l / 2 - .35), dens=.04); b.merlons('mudwall', Frame((x, 0, z + l / 2), '+z'), -w / 2, w / 2, H, 1., .6, .5, .35, steps=2)
        if i % 4 == 1: b.plate('window', Frame((x - np.sign(x) * (w / 2 + .03), 0, z), '+x' if x < 0 else '-x'), arch(.9, H * .62 + .8, .45, 6, base=H * .62), dens=.08); b.plate('window', Frame((x, 0, z + l / 2 + .03), '+z'), arch(.9, H * .62 + .8, .45, 6, base=H * .62, x=w * .2), dens=.08)
    houses += [(tx, 17.2, tz, 2.4), (tx - 2.2, 16.2, tz + 2.6, 1.6), (-27., 7.6, -12., 2.0), (25., 7.0, 4., 1.8)]
    cart(b, -6.9, 9.5, .35); cart(b, 6.7, -11.5, 2.7)
    for x, z, s in ((-8.6, -4.2, .9), (-8.2, -5.0, .6), (8.5, 3.4, 1.), (8.8, 4.4, .7), (8.3, 12.6, .8), (-8.7, 16.2, 1.)): jar(b, x, z, s)
    for i in range(46): s = g.choice([-1, 1]); x = s * g.uniform(7.6, 9.2); z = g.uniform(-21, 21); r = g.uniform(.08, .24); b.box('mudwall', (x - r, x + r), (-.03, r * 1.1), (z - r * .8, z + r * .8), '-y', turn=g.uniform(0, 3), bevel=.02, dens=.4)
    for i in range(7): z = -18 + 6 * i; s = -1 if i % 2 else 1; b.box('char', (s * 8.2 - .9, s * 8.2 + .9), (.02, .2), (z - .1, z + .1), '-y', turn=g.uniform(-.7, .7), dens=.3)
    b.fires = [tuple(map(float, h)) for h in houses] + [(0., 1.55, -25.6, .8), (-6.9, .85, 9.5, 1.0)]; return b

def cliff(b, side, z0, z1, H, foot, seed, n=74, m=30):
    """A rock face: slanting beds, ledges and gullies."""
    z = np.linspace(z0, z1, n); v = np.linspace(0, 1, m); Z, V = np.meshgrid(z, v); Y = -.6 + H * V ** 1.15 * (.86 + .5 * n2(Z, Z * 0, .05, 3, seed)); base = foot + 1.1 * n2(Z, Z * 0 + 3, .09, 3, seed + 1)
    p = np.stack([Y * .8, Y + Z * .22, Z], -1).reshape(-1, 3); bed = Y + .24 * Z + 1.2 * n2(Z, Y, .12, 3, seed + 2); st = np.abs((bed / 2.3) % 1 - .5) * 2; out = base + Y * .22 + 1.5 * fbm(p, .16, 5, seed + 3).reshape(Y.shape) * np.clip(Y / 3, .15, 1) - .75 * np.clip(st - .3, 0, 1) * np.clip(Y / 2, 0, 1) - 1.6 * np.clip(n2(Z, Z * 0, .13, 3, seed + 4) - .15, 0, 1) * np.clip(Y / 4, 0, 1); X = side * out
    b.sheet('cliff', np.stack([X, Y, Z], -1), np.stack([Z, Y * 1.1], -1), flip=side > 0, smooth=34., dens=.8)
    # rubble slope and the hill above
    top = np.stack([X[-1], Y[-1], Z[-1]], 1); far = top + A(side * 34, 16, 0); b.sheet('cliff', [top, (top + far) / 2 + A(0, 3, 0), far], np.stack([np.stack([z, q * np.ones_like(z)], 1) for q in (0, 20, 40)]), flip=side > 0, smooth=60., dens=.12)
def passage():
    """A road through the Zagros, a wall of rock on either hand and a cut king looking down."""
    b = Build(); b.cards = []; g = np.random.default_rng(5)
    def wave(X, Z): e = np.maximum(np.abs(X) - 6.4, 0); return .55 * (1 - np.exp(-(e / 1.8) ** 2)) + .05 * n2(X, Z, .5, 3, 4) * np.clip(e, 0, 1) + .10 * np.maximum(np.abs(Z) - 27., 0) * np.sign(-Z) * .8
    X, Z = np.meshgrid(np.linspace(-13, 13, 27), np.linspace(90, -90, 80)); b.sheet('trail', np.stack([X, wave(X, Z), Z], -1), np.stack([X, Z], -1), dens=1.2)
    cliff(b, -1, 92, -92, 24., 8.4, 11, 96); cliff(b, 1, 92, -92, 20., 8.2, 23, 96)
    # a relief panel cut into the east wall: a ring of kingship and two wings
    f = Frame((7.35, 0, -7.), '-x'); b.plate('flags', f, rect(-3.2, 3.2, .8, 5.4), depth=2.4, dens=1.1); b.plate('wings', f, rect(-1.6, 1.6, 2.1, 5.0), w=.06, off=(1.6, -2.1), dens=1.); cornice(b, f, -3.3, 3.3, 5.4, .18, .26, 'flags', back=-1.); cornice(b, f, -3.3, 3.3, .62, .22, .2, 'flags', back=-1.)
    for i, (x, z, r) in enumerate(((-6.9, 6, 1.1), (-6.6, 12.4, .7), (6.8, 10.6, 1.2), (7.0, 17.0, 1.5), (-7.1, -13.4, 1.4), (6.9, -16.8, 1.0), (-7.0, -21.5, 1.6), (7.1, 23.2, 1.7), (-7.2, 21., 1.5), (6.6, -23.6, 1.3))): boulder(b, x, z, r, i + 2)
    for i in range(70): s = g.choice([-1, 1]); boulder(b, s * g.uniform(5.7, 7.2), g.uniform(-27, 27), g.uniform(.08, .30), i + 30, .25)
    for i, (x, z, H, k) in enumerate(((-7.6, 1.6, 4.6, .8), (7.9, 4.4, 5.4, .9), (-8.0, 16.5, 5., .85), (8., -11.6, 4.8, .8), (-8., -18, 5.5, .9))): cypress(b, x, z, H, k, i + 5)
    altar(b, -6.5, -3.6, .95); brazier(b, 6.3, -2.6, 0., 1.); brazier(b, 6.3, -11.4, 0., 1.); b.fires = [(-6.5, 1.5, -3.6, .8), (6.3, .92, -2.6, .7), (6.3, .92, -11.4, .7)]; return b

def bridge():
    """The weir-bridge the captured legions built for Shapur at Shushtar: a long deck on arched piers over a brown river."""
    b = Build(); b.cards = []; W = 3.9; L = 34.; f = Frame((0, 0, 0), '+y'); X, Z = np.meshgrid(np.linspace(-W, W, 9), np.linspace(L, -L, 60)); b.sheet('deck', np.stack([X, X * 0, Z], -1), np.stack([X, -Z], -1), dens=2.2)
    for s in (-1, 1):
        face = '+x' if s > 0 else '-x'; f = Frame((s * (W + .45), 0, 0), face); outer = [(-L, -9.5), (-L, .0), (L, .0), (L, -9.5)]; b.plate('ashlar', f, np.array(outer), [arch(6.2, -4.6, 2.6, 18, base=-9.4, x=-25.5 + 8.5 * i) for i in range(7)], depth=0, dens=.9)
        for i in range(8): z = -29.75 + 8.5 * i; b.lathe('ashlar', [(1.15, -9.5), (1.15, -3.0), (.9, -2.2), (.05, -1.3)], (s * (W + .4), 0, z), 10, a0=(-np.pi / 2 + (np.pi / 2 if s > 0 else -np.pi / 2)), a1=(np.pi / 2 + (np.pi / 2 if s > 0 else -np.pi / 2)), dens=.5)
        for z0, z1 in ([(-28, -17.2), (-15.6, -3.4), (-1.8, 11.6), (13.4, 28)] if s < 0 else [(-28, -10.8), (-9.2, 3.0), (4.6, 17.4), (19.0, 28)]):   # parapet with gaps where the years have had it; same numbers as src/sim/grounds.ts
            k = max(1, round((z1 - z0) / 2.1)); [b.box('ashlar', sorted((s * W, s * (W + .45))), (0, .72), (z0 + (z1 - z0) * i / k, z0 + (z1 - z0) * (i + 1) / k), '-y', bevel=.02, dens=1.1) for i in range(k)]
        for z in (-22.5, -6.5, 7.5, 22.5): b.box('ashlar', sorted((s * (W - .02), s * (W + .5))), (0, 1.25), (z - .4, z + .4), '-y', bevel=.03, dens=.9); (b.lathe('ashlar', [(.30, 1.25), (.34, 1.32), (.20, 1.5), (.0, 1.72)], (s * (W + .24), 0, z), 10, dens=.4) if abs(z) > 10 else (b.lathe('bronze', np.array([(.0, .0), (.16, .0), (.13, .06), (.09, .10), (.24, .20), (.33, .34), (.36, .37), (.355, .40), (.30, .39), (.20, .30), (.0, .27)]), (s * (W + .24), 1.25, z), 18, dens=.5), b.lathe('ember', np.array([(.0, .345), (.12, .345), (.24, .32), (.30, .33)])[::-1], (s * (W + .24), 1.25, z), 12, dens=.3)))
    for i in range(7): z = -25.5 + 8.5 * i; t = np.linspace(0, np.pi, 13); b.sheet('ashlar', [np.stack([np.full(13, x), -4.6 + 2.6 * np.sin(t), z + 3.1 * np.cos(t)], 1) for x in (-W - .45, W + .45)], flip=True, smooth=50., dens=.3); [b.sheet('ashlar', [[(x, -9.5, z + q * 3.1), (x, -4.6, z + q * 3.1)] for x in ((-W - .45, W + .45) if q < 0 else (W + .45, -W - .45))], dens=.2) for q in (-1, 1)]
    # gate towers at both ends
    for q, face in ((-1, '+z'), (1, '-z')):
        f = Frame((0, 0, q * 30.), face); b.plate('ashlar', f, rect(-6.2, 6.2, -9.5, 8.2), [arch(3.9, 3.0, 1.95, 22)], 3.2, back=True, dens=.9); archivolt(b, f, arch(3.9, 3.0, 1.95, 22), 'rose', .36, .08); band(b, f, 'vine', -6.2, 6.2, 5.9, .62); cornice(b, f, -6.3, 6.3, 7.6, .24, .3, 'ashlar'); b.merlons('ashlar', f, -6.2, 6.2, 8.2, 1.1, .95, .5, .5); [brazier(b, s * 3.1, q * 28.7) for s in (-1, 1)]; door(b, Frame((0, 0, q * 32.4), face), 0, 3.9, 4.9)
    # river, banks, palms
    x = np.linspace(-150, 150, 30); zz = np.linspace(70, -70, 24); X, Z = np.meshgrid(x, zz); b.sheet('water', np.stack([X, X * 0 - 7.2, Z], -1), np.stack([X, Z], -1), dens=.1); g = np.random.default_rng(6)
    for q in (-1, 1):
        X, D = np.meshgrid(np.linspace(-150, 150, 60), np.linspace(0, 1, 9)); Z = q * (33 + D * 110 + 3 * n2(X, X * 0, .04, 3, 2 + q)); Y = -9.5 + 9.4 * np.clip(D * 9, 0, 1) ** .7 + 2.5 * np.clip(D - .1, 0, 1) * (1 + n2(X, Z, .03, 3, 7)); b.sheet('steppe2', np.stack([X, Y, Z], -1), np.stack([X, -Z], -1), flip=q < 0, smooth=60., dens=.12)
        for i in range(15): px = g.uniform(8, 80) * g.choice([-1, 1]); pz = q * g.uniform(50, 80); palm(b, px, pz, g.uniform(7, 11), i + 20 * (q + 2), -.35); [bush(b, px + g.normal(0, 1.6), pz - q * g.uniform(0, 2.5), g.uniform(1.1, 2.0), g.uniform(1.2, 2.2), int(g.integers(1 << 30)), -.4, False, 60) for _ in range(3)]
        # the water's edge: cane in broken stands, the dark line that says where the river stops
        for i in range(44): px = g.choice([-1, 1]) * (9 + 100 * g.random() ** 1.3); reeds(b, px, q * (40.5 + g.normal(0, 1.2)), g.uniform(1.4, 3.2), 13, g.uniform(2.4, 4.0), int(g.integers(1 << 30)), -1.6)
    for i, (z, w, k) in enumerate(((-27, 5.6, 1.), (-13.5, 5.2, .72), (0, 5.4, .35), (14, 5.2, .55), (27, 5.6, .95))):   # an older bridge upstream, its arches gone but for the two at the ends
        x = -27 - 1.6 * np.sin(i); n = 12; t = np.linspace(0, 1, n); g3 = np.random.default_rng(i + 5); H = 9.8 * k + .5
        H = oldpier(b, x, z, w, H, .5 if k > .9 else 2.4, i + 2); [chunk(b, (x + g3.uniform(-2, 2), -9.3 + H, z + g3.uniform(-w / 2.4, w / 2.4)), g3.uniform(.25, .55), 700 + i * 20 + j) for j in range(5)]
    b.fires = [(s * 3.1, .92, q * 28.7, .7) for s in (-1, 1) for q in (-1, 1)] + [(s * (W + .24), 1.54, z, .62) for s in (-1, 1) for z in (-6.5, 7.5)]; return b

def garden():
    """A walled paradise: four beds, four channels, a raised pavilion. Noon, white blossom."""
    b = Build(); b.cards = []; g = np.random.default_rng(12); W = 17.; ground(b, 'lawn', 24., 16., 26)
    b.box('flags', (-12, 12), (-.1, .012), (-2.6, 2.6), '-y', dens=1.6); [b.box('flags', (-2.6, 2.6), (-.1, .012), sorted((q * 2.6, q * 14.5)), '-y', dens=1.6) for q in (-1, 1)]
    X, Z = np.meshgrid(np.linspace(-6.5, 6.5, 27), np.linspace(6.5, -6.5, 27)); b.sheet('court', np.stack([X, X * 0 + .018, Z], -1), np.stack([X, -Z], -1), dens=2.2)
    for q in (-1, 1):                                                    # channels run from the court to the walls
        for ax in (0, 1):
            lo, hi = sorted((q * 7.6, q * 14.2)); S = lambda a, bb, y0, y1, m, **k: b.box(m, a if ax else bb, (y0, y1), bb if ax else a, '-y', **k); S((-.75, -.55), (lo, hi), 0, .12, 'marble2', bevel=.02); S((.55, .75), (lo, hi), 0, .12, 'marble2', bevel=.02); P = np.array([[(-.55, .06, hi), (.55, .06, hi)], [(-.55, .06, lo), (.55, .06, lo)]]) if ax else np.array([[(lo, .06, .55), (hi, .06, .55)], [(lo, .06, -.55), (hi, .06, -.55)]]); b.sheet('water', P, dens=.3)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for i, (x, z, H, k) in enumerate(((8.8, 3.9, 6.5, .75), (12.8, 3.9, 7., .8), (3.9, 9.2, 6.5, .75), (3.9, 13., 7., .8))): cypress(b, sx * x, sz * z, H + g.uniform(-.4, .4), k, int(g.integers(99)))
            for x, z in ((8.6, 8.4), (12.2, 8.8), (8.6, 12.4), (12.6, 12.8)): bloom(b, sx * x, sz * z, g.uniform(3.2, 4.0), int(g.integers(999)))
    # clipped shrubs under the walls, roses and lilies along the edges of the beds
    q = np.random.default_rng(77)
    for sx in (-1, 1):
        for i in range(17):
            z = -15.4 + i * 1.92
            if abs(z) > 2.4: shrub(b, sx * (15.7 + q.uniform(-.25, .25)), z + q.uniform(-.3, .3), q.uniform(.65, .95), q.uniform(.8, 1.45), 200 + i + 40 * (sx > 0), flower=(1, None, 0)[i % 3])
        for i in range(7):
            x = sx * (4.0 + i * 1.85); shrub(b, x, 15.6 + q.uniform(-.2, .2), q.uniform(.6, .9), q.uniform(.7, 1.3), 300 + i + 40 * (sx > 0), flower=(None, 1, 0)[i % 3])
        for sz in (-1, 1):
            for i in range(9):
                u = 7.6 + i * .78
                shrub(b, sx * 3.05, sz * u, .28, q.uniform(.24, .40), 400 + i, rz=.42, flower=(1, 0, .55)[i % 3], n=26); shrub(b, sx * u, sz * 3.05, .42, q.uniform(.24, .40), 500 + i, rz=.28, flower=(0, 1, .55)[i % 3], n=26)
            for i in range(6): shrub(b, sx * (3.4 + i * .72), sz * 7.05, .40, q.uniform(.22, .36), 600 + i, rz=.26, flower=(.55, 0, 1)[i % 3], n=24); shrub(b, sx * 7.05, sz * (3.4 + i * .72), .26, q.uniform(.22, .36), 700 + i, rz=.40, flower=(1, .55, 0)[i % 3], n=24)
    # walls with blind arches
    for s, face in ((-1, '+x'), (1, '-x')): f = Frame((s * W, 0, 0), face); b.plate('plaster', f, rect(-W, W, 0, 4.6), [arch(2.2, 2.2, 1.1, 16, base=.5, x=-14 + 4 * i) for i in range(8)], .4, dens=.9); b.plate('mud', Frame((s * (W + .4), 0, 0), face), rect(-W, W, 0, 4.4), dens=.4); band(b, f, 'vine', -W, W, 3.75, .5); cornice(b, f, -W, W, 4.3, .18, .26); b.merlons('plaster', f, -W, W, 4.56, .95, .8, .38, .4)
    f = Frame((0, 0, W), '-z'); gate = arch(3., 2.3, 1.5, 22); b.plate('plaster', f, rect(-W, W, 0, 4.9), [gate], .5, dens=.9); archivolt(b, f, gate, 'rose', .36, .07); cornice(b, f, -W, W, 4.6, .18, .26); b.merlons('plaster', f, -W, W, 4.86, .95, .8, .38, .4); door(b, Frame((0, 0, W + .4), '-z'), 0, 3., 3.6)
    # north: the pavilion on its terrace
    b.box('flags', (-9, 9), (0, .9), (-W - 8, -W + 1.6), '-y,-z', bevel=.03); [b.box('flags', (-2.2, 2.2), (0, .9 - .18 * (i + 1)), (-W + 1.6, -W + 1.6 + .34 * (i + 1)), '-y,-z', bevel=.02) for i in range(4)]
    for x in (-8, -4.8, -1.7, 1.7, 4.8, 8): b.column('plaster', x, -W + .8, .9, 5.6, .30, n=20); b.column('plaster', x, -W - 6.6, .9, 5.6, .26, half=0.)
    b.box('plaster', (-9, 9), (5.6, 6.6), (-W - 7.4, -W + 1.3), dens=.8); f = Frame((0, 0, -W + 1.32)); band(b, f, 'palm', -9, 9, 5.8, .64); cornice(b, f, -9, 9, 6.5, .22, .3); b.merlons('plaster', f, -9, 9, 6.8, 1., .9, .4, .42); k = Frame((0, 0, -W - 7.)); b.plate('plaster', k, rect(-W, W, 0, 5.7), [arch(1.7, 2.3, .85, 14, base=.9, x=q) for q in (-3.2, 3.2)], .4, dens=.6); [b.plate('wings', k, rect(q - .55, q + .55, 2.8, 3.9), w=.04, off=(-(q - .55), -2.8)) for q in (-6.4, 0, 6.4)]
    for q in (-1, 1): curtain(b, Frame((0, .9, -W + .8)), q * 7.9, q * 5.0, 0, 4.4, 5, gather=.55); jar(b, q * 2.9, -W + 2.3, .8); brazier(b, q * 7.6, -W + 2.2, .0, .9)
    rug(b, -1.6, 1.6, -W - 5.5, -W + .2, .925); b.box('silk', (-1.4, 1.4), (.92, 1.18), (-W - 5.6, -W - 4.4), '-y', bevel=.05)
    b.fires = [(q * 7.6, .85, -W + 2.2, .65) for q in (-1, 1)]; return b
def bloom(b, x, z, H, seed):
    """Fruit tree in flower: forked trunk and clouds of small sprays."""
    g = np.random.default_rng(seed); tip = []; t = np.linspace(0, 2 * np.pi, 8)
    def limb(a, d, L, r, k):
        c = a + d * L; s = np.cross(d, A(.2, .3, .9)); s /= np.linalg.norm(s); u = np.cross(d, s); C = np.cos(t)[:, None] * s + np.sin(t)[:, None] * u; b.sheet('bark', [a + r * C, c + r * .66 * C], flip=True, smooth=60., dens=.2)
        if k == 0: tip.append(c); return
        for q in range(3 if k == 2 else 2): n = d + g.normal(0, .55, 3) + A(0, .22, 0); limb(c, n / np.linalg.norm(n), L * g.uniform(.62, .85), r * .64, k - 1)
    limb(A(x, 0, z), A(g.normal(0, .07), 1, g.normal(0, .07)), H * .36, .10, 3); P, N, U, S = [], [], [], []
    for c in tip:
        for i in range(15):
            o = c + g.normal(0, .30, 3); d = o - A(x, H * .55, z); d /= np.linalg.norm(d) + 1e-9; s = g.uniform(.30, .46); a = g.uniform(0, 6.283); u = A(np.cos(a), 0, -np.sin(a)); up = A(0, .8, 0) + d * .5 + g.normal(0, .3, 3); up /= np.linalg.norm(up); s *= 1.18; Q = [o - u * s * .36 - up * s * .62, o + u * s * .36 - up * s * .62, o + u * s * .36 + up * s * .62, o - u * s * .36 + up * s * .62]
            for ids, uv in (((0, 1, 2), ((.5, 0), (.75, 0), (.75, 1))), ((0, 2, 3), ((.5, 0), (.75, 1), (.5, 1)))): P += [Q[j] for j in ids]; N += [d] * 3; U += list(uv); S += [(np.clip(.62 + .5 * np.linalg.norm(o - c) + .25 * d[1] + g.uniform(-.06, .06), .45, 1.), 0, 0)] * 3
    b.cards.append((np.array(P), np.array(N), np.array(U, float), np.array(S, float)))

# --- what stands about on a battlefield ---
def shrub(b, x, z, rx, h, seed=1, rz=None, y=0., flower=None, n=None):
    """A clipped shrub of broad leaves, and if wanted flowers on it: 0 white, 1 deep red."""
    g = np.random.default_rng(seed); rz = rz or rx; n = n or int(26 + 150 * rx * rz ** .5 * h ** .5); P, N, U, S = [], [], [], []
    def card(c, d, s, u0, v):
        up = A(0, .9, 0) + d * .55 + g.normal(0, .22, 3); up /= np.linalg.norm(up); tw = np.arctan2(d[0], d[2]) + g.uniform(-.8, .8); u = A(np.cos(tw), 0, -np.sin(tw)); Q = [c - u * s * .5 - up * s * .45, c + u * s * .5 - up * s * .45, c + u * s * .5 + up * s * .6, c - u * s * .5 + up * s * .6]; e = u0 + .25
        P.extend([Q[0], Q[1], Q[2], Q[0], Q[2], Q[3]]); N.extend([d * .8 + A(0, .6, 0)] * 6); U.extend([(u0, 0), (e, 0), (e, 1), (u0, 0), (e, 1), (u0, 1)]); S.extend([v] * 6)
    for i in range(n):
        a = g.uniform(0, 6.283); e = np.arcsin(g.random()); d = A(np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)); k = g.uniform(.66, 1.); card(A(x, y, z) + A(d[0] * rx, d[1] * h * .86 + .06, d[2] * rz) * k, d, g.uniform(.20, .34), .75, (lambda v: (v, v, v))(np.clip(.42 + .30 * d[1] + 1.1 * (k - .66) + g.uniform(-.08, .08), .35, 1)))
    if flower is not None:
        for i in range(n // 3): a = g.uniform(0, 6.283); e = np.arcsin(g.random() ** .7); d = A(np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)); v = g.uniform(.85, 1.); card(A(x, y, z) + A(d[0] * rx, d[1] * h * .9 + .08, d[2] * rz) * 1.03, d, g.uniform(.13, .20), .5, (v, 0., v * flower))
    b.cards.append((np.array(P), np.array(N), np.array(U, float), np.array(S, float)))
def bush(b, x, z, r=.45, h=.5, seed=1, y=0., dry=True, n=150):
    """Camel-thorn and wormwood: a low tangle of grey sprays."""
    g = np.random.default_rng(seed); P, N, U, S = [], [], [], []
    for i in range(n):
        a = g.uniform(0, 6.283); q = np.sqrt(g.random()); d = A(np.sin(a), 0, np.cos(a)); c = A(x, y + h * (.10 + .75 * g.random() * (1 - .5 * q)), z) + d * r * q * .8; up = A(0, 1, 0) + d * (.35 + .8 * q) + g.normal(0, .12, 3); up /= np.linalg.norm(up); tw = g.uniform(0, 3.14); u = A(np.cos(tw), 0, -np.sin(tw)); s = g.uniform(.13, .27) * h; q_ = g.uniform(.40, .65); k = g.integers(0, 2)
        Q = [c - u * s * .5 * q_ - up * s * .45, c + u * s * .5 * q_ - up * s * .45, c + u * s * .5 * q_ + up * s * .7, c - u * s * .5 * q_ + up * s * .7]; P += [Q[0], Q[1], Q[2], Q[0], Q[2], Q[3]]; N += [A(0, .75, 0) + d * (.25 + .7 * q)] * 6; U += [(k / 4, 0), (k / 4 + .25, 0), (k / 4 + .25, 1), (k / 4, 0), (k / 4 + .25, 1), (k / 4, 1)]; v = g.uniform(.72, 1.); S += [(v, v, .2 * v if dry else v)] * 6
    b.cards.append((np.array(P), np.array(N), np.array(U), np.array(S)))
def bushes(b, g, n, R0, R1, at=lambda x, z: 0., dry=True, size=(.25, .55)):
    for i in range(n): t = g.uniform(0, 6.283); R = g.uniform(R0, R1); x, z = R * np.sin(t), R * np.cos(t); h = g.uniform(*size); bush(b, x, z, h * g.uniform(.8, 1.3), h, int(g.integers(1 << 30)), at(x, z) - .03, dry)
def host(b, g, x0, x1, z, face, coats=('tentb', 'tent'), rows=2, y=lambda x, z: 0., gap=.95, mark=0., spear=.7):
    """The men who are not in this fight yet: ranks standing to arms before their tents. Made to be seen from fifty metres and more."""
    q = 1 if face > 0 else -1; disc = np.linspace(0, 2 * np.pi, 9)[:-1]
    for r in range(rows):
        for x in np.arange(x0, x1, gap):
            if g.random() < .10: continue
            X, Z = x + g.normal(0, .10) + r * .4, z - q * r * 1.25 + g.normal(0, .12); Y = y(X, Z); s = g.uniform(.94, 1.05); m = 'h_' + coats[int(g.integers(len(coats)))]
            for w in (-.10, .10): b.box('h_char', (X + w - .06, X + w + .06), (Y, Y + .55 * s), (Z - .07, Z + .07), '-y,+y', dens=.03)
            b.lathe(m, [(.25 * s, .42 * s), (.17 * s, .92 * s), (.23 * s, 1.36 * s), (.08 * s, 1.50 * s)], (X, Y, Z), 6, smooth=50., dens=.04); b.lathe('h_clay', [(.075 * s, 1.48 * s), (.095 * s, 1.60 * s), (.09 * s, 1.68 * s)], (X, Y, Z), 6, smooth=60., dens=.03); b.lathe('h_iron', [(.112 * s, 1.63 * s), (.10 * s, 1.74 * s), (.0, 1.86 * s)], (X, Y, Z), 6, smooth=60., dens=.03)
            if g.random() < spear: b.box('h_shaft', (X + .27, X + .30), (Y + .02, Y + g.uniform(2.3, 2.7)), (Z + q * .1, Z + q * .13), dens=.03)
            f = Frame((X - .12 * q, Y + 1.02, Z + q * .28), '+z' if q > 0 else '-z'); b.plate('h_shield' if coats[0] == 'tentb' else 'h_wood', f, np.stack([.36 * np.cos(disc), .42 * np.sin(disc)], 1), depth=.03, back=True, dens=.05)
    if mark: [banner(b, x, z - q * 1.6, 4.8, 'silk' if coats[0] != 'tentb' else 'veil', '+z' if q > 0 else '-z', .9, 1.6, y(x, z)) for x in np.arange(x0 + mark / 2, x1, mark)]
def beam(b, mat, p, q, w=.16):
    """A straight timber from here to there."""
    p, q = A(*p), A(*q); d = q - p; L = np.linalg.norm(d); d /= L; s = np.cross(d, A(0, 1, 0) if abs(d[1]) < .9 else A(1, 0, 0)); s /= np.linalg.norm(s); u = np.cross(s, d); c = [(p if e == 0 else q) + s * w / 2 * i + u * w / 2 * j for e in (0, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; V = np.array(c); F = []
    for i in range(4): j = (i + 1) % 4; F += [(i, i + 4, j + 4), (i, j + 4, j)]
    F += [(0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6)]; F = np.array(F); b.add(mat, V, F, V[F][..., :2] * .5 + V[F][..., 2:] * .5, smooth=10., dens=.15)
def engine(b, x, z, t=0., s=1., y=0.):
    """A stone-thrower worked by a crew hauling on ropes: two trestles, an axle, a long arm with a sling."""
    c, n = np.cos(t), np.sin(t); P = lambda u, v, w: (x + (u * c + w * n) * s, y + v * s, z + (-u * n + w * c) * s)
    for u in (-.9, .9): beam(b, 'wood', P(u, 0, -1.5), P(u, 3.6, 0), .2 * s); beam(b, 'wood', P(u, 0, 1.5), P(u, 3.6, 0), .2 * s); beam(b, 'wood', P(u, .5, -1.3), P(u, .5, 1.3), .16 * s)
    beam(b, 'wood', P(-1.1, 3.6, 0), P(1.1, 3.6, 0), .2 * s); [beam(b, 'wood', P(-1.0, .25, w), P(1.0, .25, w), .18 * s) for w in (-1.4, 1.4)]; beam(b, 'wood', P(0, 2.7, 1.9), P(0, 5.9, -4.7), .16 * s); [beam(b, 'tent', P(k * .16, 2.7, 1.9), P(k * .5, .5, 2.5), .025 * s) for k in (-2, -1, 0, 1, 2)]; beam(b, 'tent', P(0, 5.9, -4.7), P(0, 4.2, -5.2), .03 * s)
    for i in range(7): boulder(b, *[P(1.9 + .3 * (i % 3), 0, -.4 + .3 * (i // 3))[k] for k in (0, 2)], .16 * s, i + 7)

def gable(b, x, y, z, w, l, h, turn=0., over=.5, th=.22, mat='tile'):
    """A pitched roof with eaves that stand out and have an underside. The ridge runs along z before turning."""
    c, n = np.cos(turn), np.sin(turn); P = lambda u, v, q: (x + u * c + q * n, y + v, z - u * n + q * c); e = w / 2 + over; r = l / 2 + over; dy = -h * over / (w / 2); L = np.hypot(e, h - dy)
    for s in (-1, 1):
        b.sheet(mat, [[P(s * e, dy + th, q), P(0, h + th, q)] for q in (r, -r)], np.array([[(r, 0), (r, L)], [(-r, 0), (-r, L)]]) + x * .37, flip=s < 0, dens=.06); b.sheet('wood', [[P(s * e, dy, q), P(0, h, q)] for q in (-r, r)], flip=s < 0, dens=.03); b.sheet('wood', [[P(s * e, dy + k, q) for q in (r, -r)] for k in (0, th)], flip=s > 0, dens=.03)
        b.sheet('wood', [[P(s * e, dy + k, s * r) for k in (0, th)], [P(0, h + k, s * r) for k in (0, th)]], flip=False, dens=.03); b.sheet('wood', [[P(-s * e, dy + k, s * r) for k in (0, th)], [P(0, h + k, s * r) for k in (0, th)]], flip=True, dens=.03)
def house(b, g, x, y, z, w, l, h, turn, mat):
    """A town house seen from outside the walls: a tiled roof, small high windows, sometimes a wing."""
    c, n = np.cos(turn), np.sin(turn); at = lambda u, q: (x + u * c + q * n, z - u * n + q * c); b.box(mat, (x - w / 2, x + w / 2), (min(y, 0), y + h), (z - l / 2, z + l / 2), '-y', turn=turn, dens=.05); hr = w * g.uniform(.20, .28); gable(b, x, y + h, z, w, l, hr, turn)
    for q in (-1, 1): F = turned(A(at(0, q * l / 2)[0], y + h, at(0, q * l / 2)[1]), turn + (0 if q > 0 else np.pi)); b.plate(mat, F, np.array([(-w / 2, 0), (w / 2, 0), (0, hr)]), dens=.04); [b.plate('dark', F, arch(.9, -h * .22, .45, 6, base=-h * .22 - 1.2, x=u), w=.05, dens=.04) for u in np.linspace(-w * .3, w * .3, max(2, int(w / 3)))]
    for q in (-1, 1): F = turned(A(at(q * w / 2, 0)[0], y + h, at(q * w / 2, 0)[1]), turn + q * np.pi / 2); [b.plate('dark', F, arch(.9, -h * .22, .45, 6, base=-h * .22 - 1.2, x=u), w=.05, dens=.04) for u in np.linspace(-l * .3, l * .3, max(2, int(l / 3)))]
    if g.random() < .4: q = g.choice([-1, 1]); X, Z = at(q * (w / 2 + 1.6), g.uniform(-1, 1)); b.box(mat, (X - 1.7, X + 1.7), (min(y, 0), y + h * .62), (Z - l * .32, Z + l * .32), '-y', turn=turn, dens=.05); b.sheet('tile', [[(X + (e_ * 2.1) * c + r_ * n, y + h * (.60 if e_ * q > 0 else .80), Z - (e_ * 2.1) * n + r_ * c) for e_ in ((-1, 1) if q < 0 else (-1, 1))] for r_ in (l * .36, -l * .36)], np.array([[(0, 0), (0, 4)], [(l * .7, 0), (l * .7, 4)]]), dens=.05)
def dara():
    """The frontier under the walls of Dara: grey hills, a fortress of dressed stone with a gate and great round towers, a ditch before it, stone-throwers hauling."""
    b = Build(); b.cards = []; g = np.random.default_rng(530)
    def wave(X, Z): d = np.maximum(np.maximum(np.abs(X), np.abs(Z)) - 58., 0.); r = n2(X, Z, .013, 3, 21); return carve(X, Z, 9. * (1 - np.exp(-(d / 55.) ** 1.6)) * (.25 + np.clip(.5 + r, 0, 2)) * (.35 + .65 * np.clip(np.abs(X) / 90, 0, 1)) + np.clip((np.abs(X) - 80) / 60, 0, 3) ** 1.3 * (8 + 16 * np.clip(.5 + r, 0, 2)) + .5 * np.clip(d / 20, 0, 1) * n2(X, Z, .06, 3, 6), 7) - 3.2 * np.exp(-((Z + 112) / 5.) ** 2) + 1.4 * np.exp(-((Z + 103) / 4.) ** 2)
    at = lambda x, z: float(wave(np.array([x * 1.]), np.array([z * 1.]))[0]); ground(b, 'stony', 230., 60., 40, wave, 36)
    # the wall: rounded towers, a lower outer wall, the south gate with its two square bastions; roofs and the granary behind
    Z0 = -128.; H = 17.; f = Frame((0, 0, Z0), '+z'); X = np.arange(-126, 127, 21.)
    for i in range(len(X) - 1):
        y = min(at(X[i], Z0), at(X[i + 1], Z0), at((X[i] + X[i + 1]) / 2, Z0)) - 2; mid = i == len(X) // 2 - 1 or None; slits = [np.array([(c - .28, y + 10.4), (c + .28, y + 10.4), (c + .28, y + 12.4), (c - .28, y + 12.4)]) for c in np.linspace(X[i] + 5, X[i + 1] - 5, 4)]
        b.plate('ashlar', f, rect(X[i], X[i + 1], y, y + 8.6), dens=.12); b.box('brick', (X[i], X[i + 1]), (y + 8.6, y + 9.3), (Z0 - .5, Z0 + .10), dens=.10); b.plate('newer', f, rect(X[i], X[i + 1], y + 9.3, y + H + 2), slits, depth=1.4, dens=.12); b.merlons('newer', f, X[i] + 3.2, X[i + 1] - 3.2, y + H + 1.9, w=1.5, h=1.5, gap=1.0, d=.8, steps=1); cornice(b, f, X[i], X[i + 1], y + H + 1.0, .3, .5, 'newer')
        gate = [] if not X[i] < 10.5 < X[i + 1] else [arch(4.6, 3.2, 2.3, 14, base=0., x=10.5) + [0, y + .9]]
        b.plate('ashlar', Frame((0, 0, Z0 + 11), '+z'), rect(X[i], X[i + 1], y - 1, y + 7.4), gate, depth=1.4 if gate else 0., dens=.10); b.merlons('ashlar', Frame((0, 0, Z0 + 11), '+z'), X[i] + .5, X[i + 1] - .5, y + 7.3, w=1.3, h=1.2, gap=.9, d=.7, steps=1); b.box('ashlar', (X[i], X[i + 1]), (y + 7.2, y + 7.4), (Z0 + 9.6, Z0 + 11), dens=.05)
    for i, x in enumerate(X):
        if i % 4 == 2:   # not all of them were round
            y = at(x, Z0) - 2; hh = H + 7.6; W_ = 4.5; zf = Z0 + 5.6; b.box('ashlar', (x - W_, x + W_), (y, y + 9.4), (Z0 - 2, zf), '-y', dens=.12); b.box('brick', (x - W_ - .06, x + W_ + .06), (y + 9.4, y + 10.3), (Z0 - 2, zf + .06), dens=.10); b.box('newer', (x - W_, x + W_), (y + 10.3, y + hh), (Z0 - 2, zf), '-y', dens=.12); b.box('brick', (x - W_ - .06, x + W_ + .06), (y + hh - 5.4, y + hh - 4.9), (Z0 - 2, zf + .06), dens=.10)
            F_ = Frame((x, y, zf), '+z'); cornice(b, F_, -W_, W_, hh - .5, .18, .3, 'newer'); b.merlons('newer', F_, -W_, W_, hh - .1, w=1.2, h=1.4, gap=.85, d=.7, steps=1)
            for q in (-2.4, 0, 2.4): b.plate('brick', F_, arch(1.9, hh - 1.2, .95, 14, base=hh - 4.7, x=q), w=.05, dens=.1); b.plate('dark', F_, arch(1.25, hh - 1.6, .62, 14, base=hh - 4.5, x=q), w=.09, dens=.05)
            for q in (-2., 2.): b.box('dark', (x + q - .18, x + q + .18), (y + 6, y + 7.7), (zf - .02, zf + .05), dens=.04)
            continue
        y = at(x, Z0) - 2; hh = H + 6.5 if i % 3 else H + 9.; b.lathe('ashlar', [(4.9, 0), (4.5, 5), (4.42, 9.4)], (x, y, Z0 + 1.2), 20, smooth=40., dens=.12); b.lathe('brick', [(4.42, 9.4), (4.52, 9.4), (4.52, 10.3), (4.38, 10.3)], (x, y, Z0 + 1.2), 20, smooth=40., dens=.10); b.lathe('newer', [(4.40, 10.3), (4.3, hh), (4.42, hh + .12), (4.42, hh + .5), (4.3, hh + .5), (4.3, hh + 1.), (.0, hh + 1.)], (x, y, Z0 + 1.2), 20, smooth=40., dens=.12)
        roofed = i % 2 == 0
        if roofed: b.lathe('tile', [(4.0, hh + 2.65), (5.15, hh + 2.5), (3.4, hh + 3.75), (1.6, hh + 4.9), (.0, hh + 5.7)], (x, y, Z0 + 1.2), 16, smooth=20., dens=.12); b.lathe('dark', [(4.0, hh + .9), (4.0, hh + 2.6)], (x, y, Z0 + 1.2), 16, smooth=40., dens=.04); b.lathe('gold', [(.16, hh + 5.6), (.07, hh + 6.0), (.2, hh + 6.3), (.0, hh + 6.5)], (x, y, Z0 + 1.2), 8, dens=.06)
        for k in range(9): a = np.pi * (k / 8 - .5) * 1.5; b.box('newer', (x + 4.4 * np.sin(a) - .55, x + 4.4 * np.sin(a) + .55), (y + hh + .9, y + hh + 2.3), (Z0 + 1.2 + 4.4 * np.cos(a) - .35, Z0 + 1.2 + 4.4 * np.cos(a) + .35), '-y', turn=float(a), dens=.06)
        for k in (-1, 0, 1):   # arched openings for the stone-throwers, brick round each; slits below them
            a = k * .62; q = [x + 4.40 * np.sin(a), 0, Z0 + 1.2 + 4.40 * np.cos(a)]; F_ = Frame((q[0], y + hh - 4.4, q[2] + .03), '+z'); c, s_ = np.cos(a), np.sin(a)
            b.box('dark', (q[0] - .2, q[0] + .2), (y + 6., y + 7.6), (q[2] - .02, q[2] + .10), turn=float(a), dens=.04); b.box('brick', (q[0] - .92, q[0] + .92), (y + hh - 4.6, y + hh - 1.35), (q[2] - .25, q[2] + .07), turn=float(a), dens=.08)
            b.box('dark', (q[0] - .62, q[0] + .62), (y + hh - 4.4, y + hh - 2.2), (q[2] - .2, q[2] + .11), turn=float(a), dens=.04); [b.box('dark', (q[0] - w, q[0] + w), (y + hh - 2.2 + h0, y + hh - 2.2 + h0 + .18), (q[2] - .2, q[2] + .11), turn=float(a), dens=.04) for w, h0 in ((.56, 0.), (.44, .18), (.26, .34))]
        if i % 3 == 1:   # the bishop's sign, painted on the new stone
            b.box('white', (x - 1.0, x + 1.0), (y + 11.0, y + 13.0), (Z0 + 5.5, Z0 + 5.72), dens=.10); b.box('gold', (x - .12, x + .12), (y + 11.2, y + 12.8), (Z0 + 5.6, Z0 + 5.76), dens=.06); b.box('gold', (x - .55, x + .55), (y + 12.15, y + 12.4), (Z0 + 5.6, Z0 + 5.76), dens=.06)
    # goat-hair cloth let down on poles from the battlements, to take the force out of stones and arrows; shields hung out beside it, scorched and mended places
    for i in range(len(X) - 1):
        if X[i] < 10.5 < X[i + 1]: continue
        y = min(at(X[i], Z0), at(X[i + 1], Z0), at((X[i] + X[i + 1]) / 2, Z0)) - 2; xs = X[i] + 5.4
        for q in range(int(g.integers(1, 4))):
            w = g.uniform(2.2, 3.6); x0 = xs + q * 3.7; dp = g.uniform(3.2, 6.); u = np.linspace(0, 1, 9); v = np.linspace(0, 1, 6); Uu, Vv = np.meshgrid(u, v); yy = y + H + 1.7 - Vv * dp - .25 * np.sin(Uu * np.pi) * (1 - Vv); zz = Z0 + .95 + .16 * np.sin(Uu * 19 + q) * Vv + .12 * np.sin(Uu * 7 + i)
            b.sheet('hair', np.stack([x0 + Uu * w, yy, zz], -1), np.stack([Uu * w, Vv * dp], -1), smooth=60., flip=True, dens=.14); beam(b, 'wood', (x0 - .3, y + H + 1.75, Z0 + .95), (x0 + w + .3, y + H + 1.7, Z0 + .95), .12); [beam(b, 'wood', (x0 + k * w, y + H + 1.2, Z0 - .4), (x0 + k * w, y + H + 1.8, Z0 + 1.05), .12) for k in (.08, .92)]
    gx = 10.5; y = at(gx, Z0) - 1.; F = Frame((gx, y, Z0 + 5.5), '+z'); b.plate('ashlar', F, rect(-8, 8, -1, 19), [arch(5.2, 5.4, 2.6, 24)], 2., dens=.12); b.merlons('ashlar', F, -8, 8, 18.9, w=1.5, h=1.5, gap=1., d=.8, steps=1); archivolt(b, F, arch(5.2, 5.4, 2.6, 24), 'vine', .8, .16); b.plate('wood', Frame((gx, y, Z0 + 3.8), '+z'), rect(-2.7, 2.7, 0, 8.2), dens=.12); [b.box('iron', (gx - 2.6, gx + 2.6), (y + q, y + q + .2), (Z0 + 3.82, Z0 + 3.94), dens=.05) for q in (1., 2.6, 4.2, 5.8)]
    for q in (-1, 1): b.box('ashlar', tuple(sorted((gx + q * 8, gx + q * 14))), (y - 1, y + 12), (Z0 - 1, Z0 + 8.5), '-y', dens=.10); b.box('brick', tuple(sorted((gx + q * 7.9, gx + q * 14.1))), (y + 12, y + 12.8), (Z0 - 1.1, Z0 + 8.6), '-y', dens=.08); b.box('newer', tuple(sorted((gx + q * 8, gx + q * 14))), (y + 12.8, y + 23), (Z0 - 1, Z0 + 8.5), '-y', dens=.10); b.merlons('ashlar', Frame((gx, y, Z0 + 8.5), '+z'), *sorted((q * 8, q * 14)), 22.9, w=1.4, h=1.4, gap=.9, d=.8, steps=1); b.plate('white', Frame((gx + q * 11, y + 14, Z0 + 8.56), '+z'), rect(-1.4, 1.4, 0, 2.8), dens=.12); b.plate('gold', Frame((gx + q * 11, y + 14, Z0 + 8.62), '+z'), np.array([(-.15, .3), (.15, .3), (.15, 1.4), (.9, 1.4), (.9, 1.7), (.15, 1.7), (.15, 2.5), (-.15, 2.5), (-.15, 1.7), (-.9, 1.7), (-.9, 1.4), (-.15, 1.4)]), dens=.05)
    # the town climbs behind it: houses at every angle with tiled roofs, two churches, the granary, trees in the courts
    hill = lambda x, d: 9 + d * .32 + 6 * np.exp(-((x + 40) / 50) ** 2)
    for i in range(64):
        x = g.uniform(-114, 114); d = g.uniform(8, 60)
        if (abs(x + 40) < 16 and d > 34) or (abs(x - 38) < 13 and d > 26): continue
        house(b, g, x, hill(x, d), Z0 - d, g.uniform(6, 12), g.uniform(5.5, 8), g.uniform(5, 10), g.choice([0., .12, -.15, np.pi / 2, np.pi / 2 + .1]), ('ashlar', 'mudwall', 'white', 'rubble')[int(g.integers(4))])
    for i in range(16): x, d = g.uniform(-110, 110), g.uniform(12, 50); cypress(b, x, Z0 - d, g.uniform(13, 18), g.uniform(1.3, 1.8), 700 + i, hill(x, d) - 1, bed=False)
    y = hill(-40, 46); b.box('ashlar', (-52, -28), (0, y + 12), (Z0 - 60, Z0 - 40), '-y', dens=.05); dome(b, -40, y + 12, Z0 - 50, 9, 'lead', .8, 24, 2.5); [b.box('dark', (-40 + q - .5, -40 + q + .5), (y + 6.5, y + 9.5), (Z0 - 40.1, Z0 - 39.94), dens=.05) for q in (-9, -5.4, -1.8, 1.8, 5.4, 9)]
    y = hill(38, 38)                                                     # the great church: a high nave with its own windows, lower aisles, a cross
    for w, h0, h1 in ((9., 0., 21.), (17., 0., 12.)): b.box('white' if w < 10 else 'ashlar', (38 - w / 2, 38 + w / 2), (h0, y + h1), (Z0 - 58, Z0 - (26 if w < 10 else 26.6)), '-y', dens=.05)
    gable(b, 38, y + 21, Z0 - 42, 9., 32., 2.6, 0.); [b.sheet('tile', [[(38 + q * 9.2, y + 11.9, z_), (38 + q * 4.5, y + 14.8, z_)] for z_ in (Z0 - 25.6, Z0 - 58)], np.array([[(0, 0), (0, 5.5)], [(32, 0), (32, 5.5)]]), flip=q < 0, dens=.05) for q in (-1, 1)]
    F = Frame((38, y, Z0 - 25.95), '+z'); b.plate('white', F, np.array([(-4.5, 20.9), (4.5, 20.9), (0, 23.7)]), dens=.05); [b.plate('dark', F, arch(1.5, h_, .75, 8, base=h_ - 3., x=q), w=.04, dens=.05) for q, h_ in ((-2.4, 17.), (0, 17.6), (2.4, 17.))]; [b.box('dark', (38 + s_ * 4.46, 38 + s_ * 4.56), (y + 16, y + 18.6), (Z0 - 29 - 3.4 * k, Z0 - 27.6 - 3.4 * k), dens=.05) for s_ in (-1, 1) for k in range(9)]; b.box('gold', (37.88, 38.12), (y + 23.6, y + 26.4), (Z0 - 26.4, Z0 - 26.2), dens=.04); b.box('gold', (37.1, 38.9), (y + 25.2, y + 25.5), (Z0 - 26.4, Z0 - 26.2), dens=.04)
    # besiegers' camp behind you, stone-throwers on both flanks, burnt orchard stumps, men waiting their turn
    for i, (x, z, r, h, m) in enumerate(((-10, 72, 4.6, 5.2, 'tentr'), (2, 78, 5.8, 6.6, 'tentr'), (15, 72, 3.8, 4.3, 'tent'), (-23, 74, 3.6, 4.0, 'tent'), (28, 77, 3.6, 4.2, 'tentr'), (-37, 78, 3.4, 3.8, 'tent'), (41, 74, 3.4, 3.8, 'tent'))): tent(b, x, z, r, h, m, i, np.pi)
    for x, z, t in ((-46, -42, .25), (-50, 8, .4), (47, -36, -.3), (51, 14, -.35)): engine(b, x * 1.24, z, t, 1.15, at(x * 1.24, z))
    host(b, g, -44, -8, 61, -1, ('tentr', 'tent'), 2, at, mark=12); host(b, g, 8, 40, 61, -1, ('tentr', 'tent'), 2, at, mark=11); host(b, g, -40, -4, -62, 1, ('tentb', 'tent'), 3, at, mark=12); host(b, g, 10, 42, -62, 1, ('tentb', 'tent'), 3, at, mark=11)
    for i in range(34): s = g.choice([-1, 1]); x, z = s * g.uniform(60, 92), g.uniform(-70, 60); y = at(x, z); H_ = g.uniform(.5, 2.6); b.lathe('char' if g.random() < .6 else 'bark', [(.18, -.2), (.12, H_ * .6), (.05, H_), (0, H_ + .05)], (x, y, z), 7, dens=.12); [beam(b, 'char', (x, y + H_ * .6, z), (x + g.normal(0, .5), y + H_ * .6 + g.uniform(.3, .9), z + g.normal(0, .5)), .06) for _ in range(2)]
    for i in range(26): t = g.uniform(0, 6.283); R = g.uniform(60, 110); x, z = R * np.sin(t), R * np.cos(t); boulder(b, x, z, g.uniform(.4, 1.9), i + 3) if at(x, z) < .8 else None
    bushes(b, g, 70, 14, 56); bushes(b, g, 60, 60, 100, at, size=(.4, 1.1)); litter(b, g, 56, 18, 54); cart(b, 48, 47, .5); cart(b, -48, 38, 2.2); cart(b, -34, -51, 1.1); dyke(b, ((-54, -56), (-30, -58), (-8, -56.5), (2, -57)), 4.4, 1.3, 'stony2', 3, at); dyke(b, ((14, -57), (30, -56), (54, -58)), 4.4, 1.2, 'stony2', 6, at); dyke(b, ((-58, 40), (-60, 10), (-57.5, -20), (-58.5, -48)), 5.5, 1.8, 'stony2', 9, at, ((40, 3.),)); dyke(b, ((58, 44), (59.5, 8), (57.5, -26), (59, -50)), 5., 1.5, 'stony2', 12, at, ((52, 3.),))
    b.fires = [(x, .05, z, .6) for x, z in ((-16, 65), (9, 66), (-34, 66), (34, 65))]; return b

def desert():
    """The edge of the sown at Qadisiyya: hard sand and thorn, a dyke of date palms and a canal on one side, a mud fort on the other, black tents."""
    b = Build(); b.cards = []; g = np.random.default_rng(636); C = lambda Z: 74. + 5 * np.sin(Z * .03) + 2 * np.sin(Z * .09)
    def wave(X, Z): d = np.maximum(np.maximum(np.abs(X), np.abs(Z)) - 58., 0.); west = np.clip((-X - 50) / 60, 0, 1); dune = np.abs(((X * .75 + Z * .5 + 9 * n2(X, Z, .02, 3, 8)) / 26.) % 1 - .5) * 2; k = np.exp(-((X - C(Z)) / 4.) ** 2); return (1 - np.exp(-(d / 45.) ** 1.6)) * (1.2 + 5.2 * dune ** 1.6 * (.3 + west)) * (1 - np.exp(-((X - C(Z)) / 16.) ** 2)) - 2.4 * k + 1.3 * np.exp(-((X - C(Z) + 9) / 4.) ** 2) * np.clip(d / 6, 0, 1) + .25 * np.clip(d / 20, 0, 1) * n2(X, Z, .09, 3, 6)
    at = lambda x, z: float(wave(np.array([x * 1.]), np.array([z * 1.]))[0]); ground(b, 'sand', 230., 60., 40, wave, 30)
    z = np.linspace(-215, 215, 60); b.sheet('water', np.stack([np.stack([C(z) + q, 0 * z - .75, z], 1) for q in (-6., 6.)], 0), np.stack([np.stack([z * 0 + q, z], 1) for q in (0, 12.)], 0), flip=True, dens=.12)
    for i in range(70): s = g.choice([-1, 1]); z_ = g.uniform(-190, 190); x = C(z_) + s * g.uniform(8, 26); palm(b, x, z_, g.uniform(7, 11.5), i + 5, at(x, z_) - .1, far=abs(z_) > 34 or x > 72)
    for i in range(18): z_ = -110 + 13 * i + g.uniform(-3, 3); reeds(b, C(z_) - 5.4, z_, 1.6, 18, 1.9, i, -.8)
    # the fort of Qudays: four mud towers and a wall that has been mended by people in a hurry
    fx, fz = -92., -34.; y = at(fx, fz) - 1.5; W = 17.
    for face, c in (('+x', (fx + W, y, fz)), ('+z', (fx, y, fz + W)), ('-x', (fx - W, y, fz)), ('-z', (fx, y, fz - W))): F = Frame(c, face); b.plate('mudwall', F, np.array([(-W, 0), (-W, 8.6), (-W * .3, 8.4), (-W * .1, 6.6), (W * .2, 7.2), (W * .3, 8.7), (W, 8.5), (W, 0)]), [arch(2.4, 3.0, 1.2, 14, x=5.)] if face == '+x' else [], depth=1.2, back=True, dens=.16); b.merlons('mudwall', F, -W + 2.6, -W * .34, 8.4, 1., .8, .5, .5); b.merlons('mudwall', F, W * .34, W - 2.6, 8.5, 1., .8, .5, .5)
    for q in (-1, 1):
        for w in (-1, 1): b.lathe('mudwall', [(3.3, 0), (2.9, 11), (3.1, 11.2), (3.1, 12.2), (2.6, 12.2), (0, 11.4)], (fx + q * W, y, fz + w * W), 14, smooth=40., dens=.14)
    b.box('mudwall', (fx - 6, fx + 5), (y, y + 11), (fz - 7, fz + 4), '-y', dens=.10); banner(b, fx - 1, fz - 1, 6., 'veil', '+x', 1.2, 2., y + 11)
    # black hair tents, long and low; camels' gear; on the other side the King's men in red and blue
    for i, (x, z_, L, D, t) in enumerate(((-32, -72, 11, 5, .1), (-14, -76, 13, 5.5, -.08), (5, -71, 10, 4.6, .12), (22, -77, 12, 5, -.1), (40, -72, 9, 4.4, .2), (-50, -78, 10, 4.6, 0), (14, -90, 11, 5, .1), (-22, -92, 11, 5, -.1))):
        y = at(x, z_); u = np.linspace(-1, 1, 13); v = np.linspace(-1, 1, 7); Uu, Vv = np.meshgrid(u, v); poles = .5 + .5 * np.cos(Uu * np.pi * 3); Yy = y + .75 + (1.0 + .55 * poles) * (1 - np.abs(Vv) ** 1.35) * (1 - .35 * Uu ** 4) - .12 * np.abs(np.sin(Vv * np.pi)); xx, zz = Uu * L / 2, Vv * D / 2; c, s = np.cos(t), np.sin(t); b.sheet('hair', np.stack([x + xx * c + zz * s, Yy, z_ - xx * s + zz * c], -1), np.stack([xx, zz], -1), smooth=60., dens=.35)
        for q in (-1, 1): b.sheet('hair', np.stack([np.stack([x + xx[0] * c + q * D / 2 * s, y + h * np.ones(13), z_ - xx[0] * s + q * D / 2 * c], 1) for h in ((0, .80) if q < 0 else (.35, .80))]), dens=.3)
        [b.lathe('shaft', [(.03, 0), (.03, 2.1)], (x + a * L / 2 * c, y, z_ - a * L / 2 * s), 6, dens=.1) for a in (-.66, 0, .66)]
    for i, (x, z_, r, h, m) in enumerate(((-9, 73, 4.6, 5.2, 'tentr'), (3, 79, 6.2, 7., 'tentr'), (16, 73, 3.8, 4.3, 'tentb'), (-23, 75, 3.6, 4.0, 'tent'), (29, 78, 3.6, 4.2, 'tentr'), (-37, 78, 3.4, 3.8, 'tentb'), (42, 76, 3.4, 3.8, 'tent'))): tent(b, x, z_, r, h, m, i, np.pi)
    host(b, g, -46, -6, 62, -1, ('tentr', 'tentb', 'tentr2'), 3, at, mark=10); host(b, g, 6, 46, 62, -1, ('tentr', 'tentb', 'tentr2'), 3, at, mark=10); host(b, g, -48, -8, -62, 1, ('tent', 'hair', 'tentb2'), 3, at, mark=20); host(b, g, 2, 44, -62, 1, ('tent', 'hair', 'tentb2'), 3, at, mark=21)
    for i in range(22): t = g.uniform(0, 6.283); R = g.uniform(60, 100); x, z_ = R * np.sin(t), R * np.cos(t); boulder(b, x, z_, g.uniform(.3, 1.2), i + 3) if at(x, z_) < .8 else None
    bushes(b, g, 110, 10, 56); bushes(b, g, 80, 60, 105, at, size=(.35, .9)); litter(b, g, 50, 18, 54); cart(b, 49, 47, .5); cart(b, -44, 45, 2.2); cart(b, 36, -50, 1.4); [boulder(b, x, z, r, i + 300, .5, 'cliff') for i, (x, z, r) in enumerate(((-46, -40, 2.3), (-49.5, -37, 1.4), (-43, -44, 1.0), (-52, -42, 1.8), (50, 24, 1.1)))]; dyke(b, ((58, 56), (56.5, 24), (58.5, -10), (56, -52)), 6., 1.7, 'sand2', 4, at, ((44, 3.), (84, 2.6)))
    b.fires = [(x, .05, z_, .6) for x, z_ in ((-16, 65), (10, 66), (-24, -67), (12, -67))]; return b
