"""Five more places, in metres: a battle plain, a burning town, a mountain pass, a great bridge and a walled garden."""
import numpy as np
from build import A, Build, Frame, arch, rect
from noise import fbm
from places import archivolt, altar, band, boulder, brazier, cornice, curtain, cypress, door, ground, jar, ring, rug, shield, spear, turned

def n2(X, Z, f, o, s): return fbm(np.stack([X, np.zeros_like(X), Z], -1).reshape(-1, 3), f, o, s).reshape(np.shape(X))
def palm(b, x, z, H=8., seed=1, y=0., lean=.10):
    """Date palm: ringed trunk with a slight bend, old boots under a crown of arching fronds."""
    g = np.random.default_rng(seed); t = np.linspace(0, 1, 15); a = g.uniform(0, 6.283); bend = lambda k: A(np.sin(a), 0, np.cos(a)) * lean * H * k ** 2
    th = np.linspace(0, 2 * np.pi, 11); P = []
    for i, k in enumerate(t): r = (.21 - .07 * k + (.10 * np.exp(-k * 14))) * (1.10 if i % 2 else .93); c = A(x, y + k * H, z) + bend(k); P.append(np.stack([c[0] + r * np.sin(th), np.full_like(th, c[1]), c[2] + r * np.cos(th)], 1))
    b.sheet('bark', P, smooth=25., dens=.35); top = A(x, y + H, z) + bend(1.)
    for i in range(30):
        q = i * 2.39996 + g.uniform(-.2, .2); up = 1.15 - 1.75 * (i / 30) + g.uniform(-.1, .1); L = g.uniform(2.3, 3.1) * (1 - .15 * (i / 30)); d = A(np.sin(q), 0, np.cos(q)); s = A(np.cos(q), 0, -np.sin(q)); k = np.linspace(0, 1, 9); rib = top + d * (L * k * np.cos(up * (1 - .4 * k)))[:, None] + A(0, 1, 0) * (L * (np.sin(up) * k - .62 * k ** 2.2))[:, None]
        V, F = [], []
        for j in range(26):
            u = .10 + .88 * j / 25; c = np.array([np.interp(u, k, rib[:, m]) for m in range(3)]); c2 = np.array([np.interp(min(1, u + .035), k, rib[:, m]) for m in range(3)]); f = c2 - c; f /= np.linalg.norm(f) + 1e-9; w = .52 * np.sin(np.pi * min(1, u * .92 + .10)) ** .7 + .05
            for sg in (-1, 1): n = len(V); tip = c + (s * sg * .86 + f * .62 - A(0, .34, 0)) * w; V += [c - f * .022, c + f * .030, tip]; F.append((n, n + 1, n + 2) if sg > 0 else (n + 1, n, n + 2))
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
def cart(b, x, z, turn=0., broken=False):
    c, s = np.cos(turn), np.sin(turn); at = lambda u, w: (x + u * c + w * s, z - u * s + w * c)
    for u in (-.55, 0, .55): p = at(u, 0); b.box('wood', (p[0] - .26, p[0] + .26), (.74, .80), (p[1] - 1.2, p[1] + 1.2), turn=turn, bevel=.01, dens=.5)
    for u in (-.86, .86):
        p = at(u, 0); b.box('wood', (p[0] - .03, p[0] + .03), (.80, 1.16), (p[1] - 1.2, p[1] + 1.2), turn=turn, bevel=.01, dens=.5)
        f = turned((*[at(u * 1.12, 0)[0]], .56, at(u * 1.12, 0)[1]), turn + (np.pi / 2 if u > 0 else -np.pi / 2)); t = np.linspace(0, 2 * np.pi, 25); b.plate('wood', f, np.stack([.56 * np.cos(t[:-1]), .56 * np.sin(t[:-1])], 1), [np.stack([.45 * np.cos(q), .45 * np.sin(q)], 1) for q in (t[:-1],)], depth=.07, back=True, dens=.5)
        for k in range(4): a = k * np.pi / 4; e = np.array([np.cos(a), np.sin(a)]); o = np.array([-e[1], e[0]]) * .03; b.plate('wood', f, np.array([e * .47 + o, e * .47 - o, -e * .47 - o, -e * .47 + o]), depth=.05, back=True, w=-.01, dens=.3)
def wall_line(b, x0, x1, z, H, face, seed, holes=(), mat='mudwall', broke=0., depth=.5):
    """Mud-brick house front with an uneven, slumped top."""
    g = np.random.default_rng(seed); n = max(3, int((x1 - x0) / .5)); X = np.linspace(x0, x1, n + 1); T = H + .10 * fbm(np.stack([X, X * 0 + seed, X * 0], 1), .9, 3, seed) - broke * np.clip(.5 + 1.4 * fbm(np.stack([X, X * 0 + seed * 3, X * 0], 1), .35, 3, seed + 5), 0, 1) * H * .7
    f = Frame(z, face); b.plate(mat, f, np.concatenate([[(x0, 0)], np.stack([X, T], 1), [(x1, 0)]]), holes, depth=depth, back=True, dens=1.1); return f, T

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
    f = Frame((-76, 3, -8), '+x'); b.plate('mudwall', f, np.array([(-7, -4), (-7, 7.4), (-5.2, 8.8), (-3, 6.6), (-1, 9.4), (1.5, 8.6), (3.4, 5.2), (5.5, 6.4), (7, 3.0), (7, -4)]), [arch(2.6, 3.0, 1.5, 14)], depth=2.2, back=True, dens=.25)
    cart(b, 50, 47, .5); cart(b, -47, -50, 2.2); b.fires = [(x, .05, z, .6) for x, z in ((-15.5, 62.5), (8.5, 63), (-6.5, -64), (17, -65))]
    return b

def town():
    """A street in a mud-brick town on the frontier, the night it burned."""
    b = Build(); b.cards = []; g = np.random.default_rng(8); ground(b, 'street', 46., 22., 26); houses = []
    for s, face in ((-1, '+x'), (1, '-x')):
        z = -24.; k = 0
        while z < 23:
            w = g.uniform(5.2, 7.6); H = g.uniform(3.3, 4.6) + (2.6 if g.random() < .35 else 0); x = s * (9.6 + g.uniform(0, .5)); c = z + w / 2; lo, hi = (z - 0, z + w); u = (lambda q: -q) if s < 0 else (lambda q: q); a, d = sorted((u(lo), u(hi))); m = (a + d) / 2; burnt = g.random() < .5; holes = [arch(1.25, 1.9, .55, 10, x=m - 1.0)] + ([arch(.6, 1.9, .28, 8, base=1.35, x=m + 1.3)] if w > 5.6 else []) + ([arch(.6, 4.6, .28, 8, base=4.05, x=m + q) for q in (-1.2, 1.1)] if H > 5.4 and not burnt else [])
            f, T = wall_line(b, a, d, (x, 0, 0), H, face, 31 + k * 2 + (s > 0), holes, broke=.55 if burnt else 0.); b.box('dark', sorted((x + s * .55, x + s * .75)), (0, 3.), (z + .3, z + w - .3), '-y', dens=.05)
            for q in (0, 1): zz = z + q * w; b.box('mudwall', sorted((x, x + s * 6)), (0, H * (.55 if burnt else .97)), (zz - .22, zz + .22), '-y', dens=.3)
            if not burnt: b.box('mudwall', sorted((x + s * .1, x + s * 6)), (H - .5, H - .22), (z, z + w), '-y', dens=.3); [b.box('wood', sorted((x - s * .45, x + s * .3)), (H - .72, H - .56), (zz - .07, zz + .07), dens=.3) for zz in np.arange(z + .5, z + w - .2, .9)]; door(b, Frame((x + s * .32, 0, 0), face), m - 1.0, 1.25, 2.45)
            else:
                for q in range(4): zz = z + .8 + q * (w - 1.6) / 3; h0 = H * g.uniform(.5, .8); b.plate('char', Frame((0, 0, zz), '+z'), np.array([(x + s * .2, h0), (x + s * .2, h0 + .16), (x + s * 5, h0 * .2 + .16), (x + s * 5, h0 * .2)])[:: 1 if s > 0 else -1], depth=.16, back=True, dens=.2)
                houses.append((x + s * 1.9, H * .28, c, 1.5)); houses.append((x + s * 1.0, H * .62, c + g.uniform(-1.5, 1.5), .9))
            z += w; k += 1
    # north: the town shrine, still standing; south: the gate
    f = Frame((0, 0, -23.5)); top = 6.4; b.plate('plaster', f, rect(-10, 10, 0, top), [arch(3.6, 2.4, 2.0, 24)] + [arch(1.2, 2.2, .6, 12, base=.8, x=q) for q in (-5, 5)], .8, dens=1.); archivolt(b, f, arch(3.6, 2.4, 2.0, 24), 'rose', .36, .07); band(b, f, 'vine', -10, 10, 5.2, .62); cornice(b, f, -10, 10, 5.9, .2, .28); b.merlons('plaster', f, -10, 10, 6.2, 1., .9, .4, .42); b.plate('mudwall', Frame((0, 0, -27.5)), rect(-10, 10, 0, 6), dens=.3); altar(b, 0, -25.6, 1.0)
    f = Frame((0, 0, 24.), '-z'); b.plate('mudwall', f, rect(-10.5, 10.5, 0, 6.6), [arch(3.8, 2.9, 1.9, 24)], 1.4, dens=.8); b.merlons('mudwall', f, -10.5, 10.5, 6.6, 1.1, .9, .5, .5)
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
        for z in (-22.5, -6.5, 7.5, 22.5): b.box('ashlar', sorted((s * (W - .02), s * (W + .5))), (0, 1.25), (z - .4, z + .4), '-y', bevel=.03, dens=.9); b.lathe('ashlar', [(.30, 1.25), (.34, 1.32), (.20, 1.5), (.0, 1.72)], (s * (W + .24), 0, z), 10, dens=.4)
    for i in range(7): z = -25.5 + 8.5 * i; t = np.linspace(0, np.pi, 13); b.sheet('ashlar', [np.stack([np.full(13, x), -4.6 + 2.6 * np.sin(t), z + 3.1 * np.cos(t)], 1) for x in (-W - .45, W + .45)], flip=True, smooth=50., dens=.3); [b.sheet('ashlar', [[(x, -9.5, z + q * 3.1), (x, -4.6, z + q * 3.1)] for x in ((-W - .45, W + .45) if q < 0 else (W + .45, -W - .45))], dens=.2) for q in (-1, 1)]
    # gate towers at both ends
    for q, face in ((-1, '+z'), (1, '-z')):
        f = Frame((0, 0, q * 30.), face); b.plate('ashlar', f, rect(-6.2, 6.2, -9.5, 8.2), [arch(3.9, 3.0, 1.95, 22)], 3.2, back=True, dens=.9); archivolt(b, f, arch(3.9, 3.0, 1.95, 22), 'rose', .36, .08); band(b, f, 'vine', -6.2, 6.2, 5.9, .62); cornice(b, f, -6.3, 6.3, 7.6, .24, .3, 'ashlar'); b.merlons('ashlar', f, -6.2, 6.2, 8.2, 1.1, .95, .5, .5); [brazier(b, s * 3.1, q * 28.7) for s in (-1, 1)]; door(b, Frame((0, 0, q * 32.4), face), 0, 3.9, 4.9)
    # river, banks, palms
    x = np.linspace(-150, 150, 30); zz = np.linspace(70, -70, 24); X, Z = np.meshgrid(x, zz); b.sheet('water', np.stack([X, X * 0 - 7.2, Z], -1), np.stack([X, Z], -1), dens=.1); g = np.random.default_rng(6)
    for q in (-1, 1):
        X, D = np.meshgrid(np.linspace(-150, 150, 60), np.linspace(0, 1, 9)); Z = q * (33 + D * 110 + 3 * n2(X, X * 0, .04, 3, 2 + q)); Y = -9.5 + 9.4 * np.clip(D * 9, 0, 1) ** .7 + 2.5 * np.clip(D - .1, 0, 1) * (1 + n2(X, Z, .03, 3, 7)); b.sheet('steppe2', np.stack([X, Y, Z], -1), np.stack([X, -Z], -1), flip=q < 0, smooth=60., dens=.12)
        for i in range(15): px = g.uniform(8, 80) * g.choice([-1, 1]); pz = q * g.uniform(40, 70); palm(b, px, pz, g.uniform(6, 10), i + 20 * (q + 2), -.4)
    b.fires = [(s * 3.1, .92, q * 28.7, .7) for s in (-1, 1) for q in (-1, 1)]; return b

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
        for i in range(9):
            o = c + g.normal(0, .34, 3); d = o - A(x, H * .55, z); d /= np.linalg.norm(d) + 1e-9; s = g.uniform(.34, .55); a = g.uniform(0, 6.283); u = A(np.cos(a), 0, -np.sin(a)); up = A(0, .8, 0) + d * .5 + g.normal(0, .3, 3); up /= np.linalg.norm(up); Q = [o - u * s * .5 - up * s * .5, o + u * s * .5 - up * s * .5, o + u * s * .5 + up * s * .5, o - u * s * .5 + up * s * .5]
            for ids, uv in (((0, 1, 2), ((0, 0), (.5, 0), (.5, 1))), ((0, 2, 3), ((0, 0), (.5, 1), (0, 1)))): P += [Q[j] for j in ids]; N += [d] * 3; U += list(uv); S += [(g.uniform(.7, 1.), 0, 0)] * 3
    b.cards.append((np.array(P), np.array(N), np.array(U, float), np.array(S, float)))
