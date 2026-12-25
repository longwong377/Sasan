"""What stands and lies about in each place: things from kit.py set down by hand, worn paths and litter on the ground, and one thing of its own.
x to the east, z to the south (toward the viewer), metres; turns in degrees, 0 facing south (+z), 90 facing east. Nothing solid stands where men fight."""
import numpy as np
import kit as K
from build import A, Build, unit
from noise import fbm
R3 = K.rot
class Dress:
    def __init__(s, id, b): s.id = id; s.b = b; s.set = []; s.lay = []; s.own = Build(); s.g = np.random.default_rng(sum(map(ord, id)))
    def put(s, name, x, z, turn=0., size=1., y=None, tip=(0., 0.), tint=1.):
        """y None: on the ground, whatever its height there. tip: leaned forward, leaned sideways, in degrees."""
        s.set.append((name, float(x), None if y is None else float(y), float(z), float(turn), float(size), tip, np.broadcast_to(np.asarray(tint, float), 3)))
    def many(s, names, pts, size=(.85, 1.15), k=.12, **kw):
        for i, p in enumerate(pts): t = p[2] if len(p) > 2 else s.g.uniform(0, 360); s.put(names[i % len(names)] if isinstance(names, (list, tuple)) else names, p[0], p[1], t, s.g.uniform(*size), tint=s.g.uniform(1 - k, 1 + k), **kw)
    def scatter(s, names, n, area, keep=lambda x, z: True, **kw):
        """n things anywhere in x0, x1, z0, z1 where keep says so."""
        out = []
        while len(out) < n: x, z = s.g.uniform(*area[:2]), s.g.uniform(*area[2:]); out += [(x, z)] if keep(x, z) else []
        s.many([names] if isinstance(names, str) else list(s.g.permutation(np.resize(names, n))), out, **kw)
    def foot(s, x0, z0, x1, z1, every=.8, names=('tuft2', 'tuft', 'weed', 'tuft2'), out=.12, **kw):
        """Weeds along the foot of a wall."""
        L = np.hypot(x1 - x0, z1 - z0); n = max(1, int(L / every))
        for i in range(n):
            if s.g.random() < .3: continue
            t = (i + s.g.uniform(0, 1)) / n; s.put(names[int(s.g.integers(len(names)))], x0 + (x1 - x0) * t + s.g.normal(0, out), z0 + (z1 - z0) * t + s.g.normal(0, out), s.g.uniform(0, 360), s.g.uniform(.6, 1.25), tint=s.g.uniform(.8, 1.15), **kw)
    def mark(s, layer, x, z, w, l=None, turn=None, k=1., tint=1., y=None): s.lay.append(('mark', layer, [(float(x), float(z))], float(w), float(l or w), s.g.uniform(0, 360) if turn is None else float(turn), k, tint, y))
    def spread(s, layer, n, area, w=(1.2, 2.4), k=(.6, 1.), keep=lambda x, z: True, tint=1.):
        i = 0
        while i < n:
            x, z = s.g.uniform(*area[:2]), s.g.uniform(*area[2:])
            if keep(x, z): s.mark(layer, x, z, s.g.uniform(*w), None, None, s.g.uniform(*k), tint); i += 1
    def trail(s, layer, pts, w, k=1., tint=1., ends=True): s.lay.append(('trail', layer, [(float(x), float(z)) for x, z in pts], float(w), ends, 0., k, tint, None))

# ---------------------------------------------------------------- from the list to arrays
_cache = {}
def model(n):
    if n not in _cache: _cache[n] = K.solid(K.MODELS[n]())
    return _cache[n]
def matrix(t, tip): return R3(np.radians(t)) @ R3(0, np.radians(tip[0]), np.radians(tip[1]))
def place(d, drop):
    """Every thing where it stands. Returns joined points, normals, triangles, colour of each point, which triangles are thin, and rows for the game."""
    V, N, F, C, Z, rows, names, at = [], [], [], [], [], [], sorted({e[0] for e in d.set}), 0; base = (np.array([1., 1., 1.]) if False else mean_layers())
    def add(q, R, t, k, tint):
        nonlocal at
        V.append(q.v @ R.T * k + t); N.append(q.n @ R.T); F.append(q.f + at); C.append(np.clip(base[q.col[:, 3]] * q.col[:, :3] / 127. * tint, .004, .85)); at += len(q.v); Z.append(np.arange(len(q.f)) >= q.cut)
    if d.own.parts: q = d.whole = K.solid(d.own); add(q, np.eye(3), 0., 1., 1.)
    for n, x, y, z, turn, k, tip, tint in d.set: R = matrix(turn, tip); y = drop(x, z) if y is None else y; add(model(n), R, A(x, y, z), k, tint); rows.append([names.index(n), x, y, z, *(R[:, 0] * k), *(R[:, 1] * k), *(R[:, 2] * k), *tint])
    if not V: return None
    return np.concatenate(V), unit(np.concatenate(N)), np.concatenate(F), np.concatenate(C), names, np.array(rows, float).reshape(-1, 16), np.concatenate(Z)
def mean_layers():
    from PIL import Image
    import mesh as M
    a = np.asarray(Image.open(f'{M.OUT}/o_kit_c.webp').convert('RGB').resize((8, 8 * len(K.NAMES)), Image.BOX)).astype(float) / 255; return (a ** 2.2).reshape(len(K.NAMES), -1, 3).mean(1)
def floor(d, drop):
    """The marks on the ground as one thin mesh following it. Returns points, normals, tangents, uv, layer and strength, triangles."""
    P, T, U, L, F, C, at = [], [], [], [], [], [], 0
    def grid(X, Z, uv, layer, al, tint, lift, yy=None):
        nonlocal at
        r, c = X.shape; Y = np.array([[drop(x, z) if yy is None else yy for x, z in zip(a, b)] for a, b in zip(X, Z)]) + lift; p = np.stack([X, Y, Z], -1); t = np.gradient(p, axis=1); t = unit(t); P.append(p.reshape(-1, 3)); T.append(t.reshape(-1, 3)); U.append(uv.reshape(-1, 2)); L.append(np.stack([np.full(r * c, K.LNAMES.index(layer)), np.clip(al, 0, 1).ravel() * 255, np.full(r * c, np.clip(tint * 127, 0, 255))], 1)); i = np.arange(r * c).reshape(r, c) + at; a, b, e, g = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); F.append(np.concatenate([np.stack([a, b, e], 1), np.stack([a, e, g], 1)])); at += r * c
    for q, (kind, layer, pts, w, l, turn, k, tint, yy) in enumerate(d.lay):
        lift = .006 + .0009 * (q % 9); span = K.LAY[layer]
        if kind == 'mark':
            n, m = max(1, int(np.ceil(w / 1.1))) + 1, max(1, int(np.ceil(l / 1.1))) + 1; u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m)); a = np.radians(turn); x, z = (u - .5) * w, (v - .5) * l; grid(pts[0][0] + x * np.cos(a) + z * np.sin(a), pts[0][1] - x * np.sin(a) + z * np.cos(a), np.stack([u, 1 - v], -1), layer, np.full(u.shape, k), tint, lift, yy)
        else:
            p = np.array(pts); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); n = max(3, int(s[-1] / 1.0)); t = np.linspace(0, s[-1], n + 1); h = np.stack([np.interp(t, s, p[:, i]) for i in (0, 1)], 1)
            for _ in range(3): h[1:-1] = (h[:-2] + h[1:-1] * 2 + h[2:]) / 4
            e = np.gradient(h, axis=0); e /= np.linalg.norm(e, axis=1, keepdims=True); side = np.stack([-e[:, 1], e[:, 0]], 1); c = max(2, int(w / 1.0) + 1); u = np.linspace(0, 1, c); X = h[:, None, 0] + (u - .5)[None] * w * side[:, None, 0]; Z = h[:, None, 1] + (u - .5)[None] * w * side[:, None, 1]; al = np.full((n + 1, c), k, float); wob = .85 + .15 * np.sin(t * .7 + q)[:, None]; al = al * wob
            if l: al[0] = al[-1] = 0
            grid(X[:, ::-1], Z[:, ::-1], np.stack(np.broadcast_arrays(u[::-1][None], t[:, None] / (span * w / span)), -1), layer, al, tint, lift)
    if not P: return None
    P, T, F = np.concatenate(P), np.concatenate(T), np.concatenate(F); n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fl = n[:, 1] < 0; F[fl] = F[fl][:, ::-1]; N = np.zeros_like(P); n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(N, F[:, i], n) for i in range(3)]; return P, unit(N), T, np.concatenate(U), np.concatenate(L), F
def limb(b, P, r, n=8, m='bark', seed=1): K.pole(b, m, P, r, n, False, seed=seed)
def tree(d, x, z, H=8., spread=3.6, seed=1, y=0., r=.30, fork=.30, leaf=(1.0, 1.0), cards=900, dry=False, own=None):
    """A broad old tree: a trunk with its roots spread out over the ground, limbs that fork three times, and leaves in clouds at their ends."""
    b = d.own if own is None else own; g = np.random.default_rng(seed); tips = []; base = A(x, y, z); lean = A(g.normal(0, .05), 1, g.normal(0, .05))
    t = np.linspace(0, 1, 7); fk = H * fork; a = np.linspace(0, 6.283, 15); ph = g.uniform(0, 6.28); P = [np.stack([(r * (1 + .9 * (1 - k) ** 6) * (1 + (.10 + .22 * (1 - k) ** 5) * np.sin(5 * a + ph) + .05 * np.sin(3 * a + 1))) * np.sin(a), np.full(15, 0.), (r * (1 + .9 * (1 - k) ** 6) * (1 + (.10 + .22 * (1 - k) ** 5) * np.sin(5 * a + ph) + .05 * np.sin(3 * a + 1))) * np.cos(a)], 1) * (1 - .18 * k) + base + lean * (fk * k) + A(np.sin(k * 3 + ph), 0, np.cos(k * 2.3 + ph)) * .06 * k - A(0, .12 * (k == 0), 0) for k in t]; U = np.stack(np.broadcast_arrays((a * r * 1.2)[None], (t * fk)[:, None]), -1); b.sheet('bark', P, U, smooth=70., flip=False)
    for i in range(7): q = ph + i * .898 + g.normal(0, .14); L = g.uniform(.7, 1.5) * (r / .3); s = g.normal(0, .4); e = np.linspace(0, 1, 6); limb(b, [base + A(np.sin(q + s * k), 0, np.cos(q + s * k)) * (r * 1.0 + L * k) + A(0, r * .55 * (1 - k) ** 2 - .05 * k + .015 * np.sin(k * 8 + i), 0) for k in e], r * np.array([.42, .34, .27, .20, .13, .05]), 6, seed=i)
    top = P[-1].mean(0)
    def grow(p, dr, L, rr, k):
        q = np.linspace(0, 1, 4); bow = g.normal(0, .13, 3); c = [p + dr * L * e + bow * L * e * (1 - e) - A(0, .05, 0) * L * e * e * (k < 2) for e in q]; limb(b, c, rr * (1 - .42 * q), 8 if k > 1 else 5 if k else 4, seed=int(g.integers(99)))
        if k <= 1: tips.extend([c[2], c[3]])
        if k == 0: return
        for i in range(3 if k > 1 else 2 + int(g.random() < .5)): n = dr * .75 + g.normal(0, .50, 3) + A(0, .16, 0); grow(c[3] if i else c[3], n / np.linalg.norm(n), L * g.uniform(.58, .82), rr * .58, k - 1)
    m = 4
    for i in range(m): q = ph + i * 6.283 / m + g.normal(0, .25); up = g.uniform(.55, 1.15); dr = A(np.sin(q), up, np.cos(q)); dr /= np.linalg.norm(dr); grow(top - A(0, .1 * i, 0), dr, spread * .52 * g.uniform(.85, 1.15), r * .62, 3 if cards > 500 else 2)
    T = np.array(tips); mid = T.mean(0); n = cards; o = T[g.integers(0, len(T), n)] + g.normal(0, .26 * (spread / 3.6), (n, 3)); dv = unit((o - mid) * A(1, 1.3, 1)); R = np.linalg.norm((o - mid) / np.maximum(np.abs(T - mid).max(0), .1), axis=1); s = g.uniform(.42, .72, n) * leaf[1]; tw = g.uniform(0, 6.283, n); uu = np.stack([np.cos(tw), 0 * tw, -np.sin(tw)], 1); up = unit(dv * .7 + A(0, .45, 0) + g.normal(0, .45, (n, 3))); C = [o - uu * (s * .5)[:, None] - up * (s * .5)[:, None], o + uu * (s * .5)[:, None] - up * (s * .5)[:, None], o + uu * (s * .5)[:, None] + up * (s * .5)[:, None], o - uu * (s * .5)[:, None] + up * (s * .5)[:, None]]; ids = [0, 1, 2, 0, 2, 3]; uv = A((.75, 0), (1., 0), (1., 1), (.75, 0), (1., 1), (.75, 1)); v = np.clip(.40 + .38 * R + .16 * dv[:, 1] + g.uniform(-.08, .08, n), .32, 1.) * leaf[0]; hue = np.stack([v, v, v * (.2 if dry else 1.)], 1)
    d.b.cards.append((np.stack([C[i] for i in ids], 1).reshape(-1, 3), np.repeat(unit(dv * .8 + A(0, .5, 0)), 6, 0), np.tile(uv, (n, 1)), np.repeat(hue, 6, 0)))
def dress(id, b):
    d = Dress(id, b); f = globals().get('at_' + id)
    for w in getattr(b, 'wants', []): n, x, z, t, k = w[:5]; d.put(n, x, z, t, k, None, w[5] if len(w) > 5 else (0., 0.))
    if f: f(d)
    return d if d.set or d.lay or d.own.parts else None

# ---------------------------------------------------------------- the places
def at_yard(d):
    """Somebody lives here: a kitchen corner, a store being filled, wood for the winter, horses at the rail, and the men who mend the west wall gone to eat."""
    P, M, T = d.put, d.mark, d.trail
    # an old mulberry, with a seat of brick round it
    x, z = 9.95, 2.6; tree(d, x, z, 7.6, 4.3, 5, r=.30, fork=.34, cards=1150); g = np.random.default_rng(4)
    for q in range(3):
        for i in range(17):
            if q == 2 and i in (4, 5): continue
            a = (i + .5 * (q % 2)) / 17 * 6.2832; K.block(d.own, K.brickc(g), (x + 1.02 * np.sin(a), .02 + q * .098, z + 1.02 * np.cos(a)), (.36, .09, .31 + .05 * (q == 2)), a + g.normal(0, .03), .012, .02, int(g.integers(1 << 20)))
    M('leaves', x - .3, z + .4, 3.8, 3.4); M('leaves', 7.4, 3.6, 2.6); P('jug', 8.95, 3.1, 40, y=.32); P('bowls', 9.1, 1.95, 0, .7, y=.32); P('basket', 9.6, 4.2, 0)
    # north-west: the kitchen
    P('oven', -9.9, -10.9, 60); P('logs', -11.35, -8.2, 90); P('quern', -9.2, -9.7, 20); P('basket', -8.7, -11.3, 0); P('jar', -8.0, -11.55, 40, .95); P('jar2', -7.45, -11.75, 10, 1, None, (-7, 6)); P('jug', -9.35, -10.2, 200); P('bowls', -8.95, -10.05, 0); P('basket3', -10.95, -9.6, 30); P('stool', -9.0, -9.05, 0); P('brush', -11.2, -6.4, 80); M('ash', -9.55, -10.1, 1.9); M('straw' if False else 'litter', -10.7, -7.8, 2.4, 3.2); M('litter', -9.0, -10.7, 2.2)
    # north-east: stores
    P('hamper', 9.2, -11.2, 5); P('sacks', 10.4, -10.9, -30); P('sack', 9.7, -10.1, 70); P('sack_open', 10.9, -9.7, 200); P('chest', 11.4, -8.3, -92); P('jar', 8.1, -11.5, 80, 1.05); P('jar', 7.35, -11.3, 160, .9, tint=.9); P('jar2', 6.85, -11.75, 0, 1.05, None, (-6, -5)); P('basket2', 8.9, -10.3, 0); P('rolls', 11.55, -6.6, 2); P('coil', 10.4, -8.9, 0); M('litter', 9.6, -10.3, 2.6, 3.4)
    # east walk: a divan, the weaver
    P('divan', 14.9, 2.4, -90, y=.045); P('loom', 15.9, -2.2, -90, y=.045); P('rug1', 14.0, 5.6, 8, y=.045); P('basket3', 14.8, -.6, 60, y=.045); P('jar', 15.6, 5.2, 0, .8, y=.045); P('shield_wall', 15.95, 7.3, -90, y=.045)
    # south-east: horses
    P('stakes', 9.0, 10.9, 178); P('trough', 11.4, 8.4, 92); P('bucket', 10.6, 7.5, 0); P('strawheap', 11.7, 6.4, 40, .75); P('saddles', 7.6, 11.5, 180); M('litter', 9.6, 9.6, 3.6, 3.0); M('litter', 11.0, 6.8, 2.8, 3.0); M('mud', 10.7, 8.5, 2.4, 2.8); M('churn', 9.4, 9.9, 3.2, 3.0, 90, .8); P('brush', 5.6, 12.0, 5)
    # south-west: builders
    P('scaffold', -12.0, 6.6, 90); P('bricks', -9.9, 9.6, 12); P('bricks', -8.7, 10.9, 74, .95, tint=.93); P('bricks_loose', -10.2, 8.2, 40); P('heap_brick2', -11.2, 10.9, 20, .9); P('ladder', -12.15, 3.4, 90); P('tools', -7.0, 12.35, 180); P('bucket', -10.6, 7.2, 0); P('basket3', -10.8, 5.2, 0); P('coil', -10.4, 4.5, 60); P('mat1', -13.6, 1.5, 5, y=.05); P('sack', -9.6, 11.6, 30); P('beams', -6.0, 11.2, 60, .001) if False else None; M('crumbs', -10.4, 8.0, 2.8, 3.2); M('crumbs', -9.0, 10.0, 2.6); M('crumbs', -11.0, 3.0, 2.2); M('wetness' if False else 'mud', -9.4, 7.0, 1.8, 1.6, None, .8)
    # the wheel that waits for a cart
    P('wheel', -12.2, -3.4, 0, y=.045); P('jar_broken', -10.7, .4, 30); P('mat2', -14.4, -3.0, 95, y=.05); P('jar', -15.6, -5.9, 0, 1., y=.045); P('jar', -15.5, -7.0, 50, .85, y=.045); P('basket', -14.8, -6.4, 0, y=.045)
    P('washing', -8.6, 3.2, 90, .001) if False else None
    # a brick walk from the gate to the hall, and what feet have done beside it
    T('pave', [(0, 12.2), (0, 6), (0, 0), (0, -6), (0, -11.6)], 2.6, 1.); T('path', [(.4, 13), (1.4, 8), (.9, 3), (1.3, -3), (.6, -12.4)], 3.4, .9); T('path', [(-11, -9), (-7.5, -6.5), (-3, -4), (0, -2)], 2.0, 1.); T('path', [(11, 7.5), (7, 5.5), (3, 2.5), (0, 0)], 2.2, 1.); T('path', [(-10.8, 6), (-6, 3.6), (-1.5, 1)], 1.9, .9); T('path', [(10.6, -9.6), (6.5, -6.5), (1.5, -3.5)], 1.9, .9); T('ruts', [(2.4, 12.6), (2.6, 9.2), (4.4, 7.6), (8.5, 8.2)], 2.0, 1.)
    d.spread('gravel', 9, (-9, 9, -9, 9), (1.8, 3.0), (.8, 1.), lambda x, z: abs(x) > 1.5); d.spread('leaves', 8, (-11, 11, -11, 11), (1.4, 2.6), (.8, 1.), lambda x, z: abs(x) > 5 or abs(z) > 6); M('litter', 3.4, -5.2, 2.2, k=.9); M('litter', -4.4, 1.2, 1.9, k=.9); M('litter', 5.6, 4.6, 2.4, k=.9); M('crust', 5.2, -.8, 2.4, k=.9); M('crust', -5.6, -6.2, 2.2, k=.9); M('weeds', -11.4, 1.0, 1.6); M('weeds', 11.5, -2.2, 1.4); M('weeds', 7.0, -11.8, 1.6); M('weeds', -6.3, 11.9, 1.8); M('weeds', -3.4, 7.6, 1.7); M('weeds', 4.3, -8.6, 1.6); M('mud', -6.6, 4.8, 1.7, 1.4)
    for a in ((-10.9, -10.9, -10.9, 10.9), (10.9, -10.9, 10.9, 10.9), (-10.9, -10.9, -3.6, -10.9), (3.6, -10.9, 10.9, -10.9), (-10.9, 10.9, -2, 10.9), (2, 10.9, 10.9, 10.9)): d.foot(*a, every=1.3)
    d.foot(-13, 12.42, -2.2, 12.42, 1.4); d.foot(2.2, 12.42, 13, 12.42, 1.4)

# ---- open country: what grows there, what wheels and feet have done to it, what has been dropped
def scrub(d, n=36, each=(3, 8), r=(9, 55), size=(.9, 2.1), names=('tuft2', 'tuft', 'tuft2', 'weed'), tint=1., keep=lambda x, z: True, spread=1.1):
    """Dry grass grows in company: n islands of it, the largest plants in the middle."""
    g = d.g; i = 0
    while i < n:
        x, z = g.uniform(-r[1], r[1], 2)
        if max(abs(x), abs(z)) < r[0] or not keep(x, z): continue
        i += 1; k = int(g.integers(*each)); far = max(abs(x), abs(z)) > 34
        for j in range(k): q = g.normal(0, spread, 2) * (1.5 if far else 1); e = np.exp(-(q @ q) / 3.); d.put(names[int(g.integers(len(names)))], x + q[0], z + q[1], g.uniform(0, 360), (size[0] + (size[1] - size[0]) * e * g.uniform(.6, 1.1)) * (1.35 if far else 1), tint=np.asarray(tint) * g.uniform(.75, 1.2))
def tracks(d, ways, w=3.2, k=1., tint=1.): [d.trail('ruts', p, w, k, tint) for p in ways]
def war(d, n, r=(13, 52), names=('shields', 'helm', 'sherds', 'jar_broken', 'waterskin2', 'coil', 'bones')):
    """Things dropped by men who had no time to pick them up."""
    names = [q for q in names if q in K.MODELS]
    for i in range(n):
        t = d.g.uniform(0, 6.283); R = d.g.uniform(*r); d.put(names[i % len(names)], R * np.sin(t), R * np.cos(t), d.g.uniform(0, 360), d.g.uniform(.9, 1.1))
def camp(d, x, z, turn=0., far=False, kit=('campfire', 'logs', 'sacks', 'saddles', 'armsrack', 'jar', 'jar2', 'basket', 'chest', 'rug1', 'waterskin')):
    """A handful of soldiers' things round a fire; turn: which way its open side looks."""
    a = np.radians(turn); at = lambda u, v: (x + u * np.cos(a) + v * np.sin(a), z - u * np.sin(a) + v * np.cos(a)); o = dict(campfire=(0, 0, 0), logs=(-2.3, -1.2, 60), sacks=(2.4, -1.5, -20), saddles=(-1.2, -2.6, 8), armsrack=(3.6, -3.0, -14), jar=(1.5, -2.1, 0), jar2=(1.0, -2.4, 40), basket=(-1.7, 1.0, 0), chest=(4.5, -1.2, -50), rug1=(.2, 1.9, 82), waterskin=(-3.6, -2.4, 30))
    for k in kit: u, v, t = o[k]; d.put(k, *at(u + d.g.normal(0, .15), v + d.g.normal(0, .15)), turn + t + d.g.normal(0, 6), d.g.uniform(.94, 1.06), tint=d.g.uniform(.88, 1.08))
    d.mark('ash', *at(0, .1), 2.6); d.mark('litter', *at(-1.2, -1.4), 3.4, 2.8); d.mark('path', *at(.4, 1.2), 5., 4.4, k=.8)

def at_plain(d):
    """A plain that has been farmed for four thousand years and fought over for most of them: old canal banks, cart roads, foundations."""
    P, M, T = d.put, d.mark, d.trail
    tracks(d, [[(-57, -36), (-34, -24), (-12, -17), (12, -19), (34, -27), (57, -33)], [(-57, -34.6), (-30, -20), (-8, -9), (3, 6), (9, 26), (8, 57)], [(57, 6), (36, 9), (16, 15), (5, 27), (1, 57)]], 3.4)
    T('path', [(-3, 58), (-4, 30), (-1.4, 10), (1.6, -8), (-1, -30), (0, -58)], 3.6, .9); T('path', [(-56, 14), (-30, 9), (-8, 3), (12, -2), (30, -8), (56, -8)], 2.6, .8)
    for q in range(10): M('churn', -40 + q * 9 + d.g.normal(0, 2), (-27 if q % 2 else 27) + d.g.normal(0, 3), d.g.uniform(5, 8), d.g.uniform(4, 6), None, .85)
    M('churn', 2, -3, 6, 5, 20, .7); M('churn', -5, 6, 5, 4, 70, .6)
    d.spread('gravel', 16, (-50, 50, -50, 50), (3, 6)); d.spread('crust', 16, (-52, 52, -52, 52), (3.5, 7), (.7, 1.)); d.spread('mud', 7, (-40, 40, -40, 40), (2.5, 4.5), (.8, 1.)); d.spread('weeds', 26, (-52, 52, -52, 52), (2.4, 4.6), (.8, 1.), lambda x, z: max(abs(x), abs(z)) > 8); d.spread('litter', 8, (-24, 24, -30, 30), (1.8, 3.))
    scrub(d, 52, (3, 8), (8, 56), (.9, 2.2), tint=(1.05, 1., .86)); war(d, 12); d.scatter(['rocks2', 'rocks'], 12, (-50, 50, -50, 50), lambda x, z: max(abs(x), abs(z)) > 11, size=(.4, .9))
    # at the enemy's end, and along the banks
    P('gabion', -11.5, -56.5, 0); P('gabion', -10.1, -56.8, 40, .95); P('gabion', -8.7, -56.4, 80, 1.05); P('mantlet', 12, -57, 172); P('mantlet', 15, -56.5, 186); P('heap_stone2', -6.2, -57, 20, .8); camp(d, -26, -57.5, 10, kit=('campfire', 'logs', 'sacks', 'armsrack', 'jar', 'jar2', 'basket')); camp(d, 27, -58, -12, kit=('campfire', 'saddles', 'chest', 'jar', 'sacks'))
    P('cart_wreck', -49, -22, 62); P('wheel', -46.4, -20.2, 30, 1., None, (0, 0)); P('well', 47, -20, 0); P('trough', 45, -18.4, 20); P('jar', 48.7, -18.8, 0); P('bucket', 46.2, -21.6, 0); P('post', 44, -21.6, 0); M('mud', 45.4, -19, 4.6)
    P('cairn', -51, 12, 0, 1.3); P('beams', 51, 30, 40); P('heap_stone', -52, -44, 30); P('stump_column', -50.5, -40, 0); P('drums', -47.5, -45.5, 65)
    camp(d, -12, 57, 178, kit=('campfire', 'sacks', 'logs', 'armsrack', 'jar', 'rug1')); camp(d, 14, 57, 184, kit=('campfire', 'saddles', 'chest', 'jar2', 'basket', 'logs'))

def at_valley(d):
    """High pasture: shepherds' ground. Stones that ice left, a fold, hay, the stream's wet edge."""
    P, M, T = d.put, d.mark, d.trail
    T('path', [(2, 58), (4, 32), (-1, 12), (-4, -8), (3, -30), (1, -58)], 2.8, 1.); T('path', [(-4, -8), (-22, -14), (-42, -20), (-60, -24), (-70, -25)], 2.0, 1.); T('path', [(-1, 12), (18, 16), (38, 14), (58, 18)], 1.8, .9); tracks(d, [[(-57, 40), (-30, 33), (0, 30), (30, 34), (57, 46)]], 3.2, .9)
    d.spread('gravel', 12, (-50, 50, -50, 50), (2.5, 5)); d.spread('mud', 8, (20, 56, -50, 50), (2.5, 5)); d.spread('weeds', 40, (-54, 54, -54, 54), (2.4, 5)); d.spread('churn', 8, (-40, 40, -34, 34), (4, 7), (.7, .95))
    scrub(d, 50, (4, 9), (7, 56), (1.1, 2.4), ('weed', 'tuft', 'weed', 'tuft2'), (.80, 1.12, .62)); war(d, 8, (16, 50))
    d.scatter(['rocks', 'rocks2', 'rocks'], 22, (-52, 52, -52, 52), lambda x, z: max(abs(x), abs(z)) > 12, size=(.6, 1.3)); d.many(['rockbig', 'rocks', 'rockbig'], [(-44, -30), (-42, -33), (43, -30), (46, -33), (-49, 4), (48, 40), (-38, 47), (34, -49)], (.9, 1.7))
    for x, z, k in ((40, -44, 1.5), (-40, -48, 1.3), (-42.5, -46, 1.1), (46, 47, 1.4)): P('strawheap', x, z, x * 7, k * 1.25, tint=(.85, .88, .62))
    P('cairn', -30, -48, 0, 1.4); P('trough', 52, -14, 85); P('trough', 52.4, -11.6, 95); M('churn', 51, -13, 6); P('post', 50.6, -16.5, 0); P('stakes', -36.5, -42, 12, 1.); P('logs', -34, -46.4, 80); P('ladder', 41.6, -43.6, 200, .8)
    camp(d, -24, -57, 6, kit=('campfire', 'logs', 'sacks', 'armsrack', 'jar2', 'basket')); camp(d, 24, -57.5, -10, kit=('campfire', 'saddles', 'chest', 'jar')); camp(d, -13, 56, 172, kit=('campfire', 'saddles', 'sacks', 'logs', 'jar', 'rug1')); camp(d, 13, 56.5, 190, kit=('campfire', 'armsrack', 'chest', 'basket'))
    tree(d, -46, -33, 10.5, 5.6, 21, 0., .46, .28, (1., 1.15), 1100, own=d.own); M('leaves', -45, -32, 7, 6)

def at_desert(d):
    """Hard sand and thorn at the edge of the sown. A well, the ways to it, and what the thirst has left beside them."""
    P, M, T = d.put, d.mark, d.trail
    T('path', [(-57, 20), (-28, 12), (0, 4), (22, -10), (42, -22), (46, -32)], 2.6, 1.); T('path', [(2, 57), (-3, 28), (0, 4), (4, -28), (0, -57)], 3.2, .9); tracks(d, [[(-57, -14), (-32, -20), (-6, -22), (24, -18), (57, -24)], [(57, 30), (30, 24), (4, 26), (-26, 34), (-57, 32)]], 3.2, .9)
    d.spread('ripple', 26, (-52, 52, -52, 52), (4, 8), (.7, 1.)); d.spread('crust', 22, (-50, 50, -50, 50), (3.5, 7), (.75, 1.)); d.spread('gravel', 22, (-50, 50, -50, 50), (3, 6)); d.spread('churn', 8, (-40, 40, -34, 34), (4, 7), (.7, .95)); d.spread('weeds', 12, (-52, 52, -52, 52), (2.4, 4), (.6, .9), tint=(1.2, 1.05, .8))
    scrub(d, 46, (2, 6), (8, 56), (.9, 1.9), ('tuft2', 'tuft', 'tuft2'), (1.25, 1.10, .80)); war(d, 12, (14, 52), ('shields', 'bones', 'sherds', 'helm', 'coil', 'jar_broken')); d.scatter(['rocks2', 'rocks'], 18, (-52, 52, -52, 52), lambda x, z: max(abs(x), abs(z)) > 10, size=(.4, 1.), tint=(1.2, 1.04, .84)); d.scatter('bones', 4, (-46, 46, -46, 46), lambda x, z: max(abs(x), abs(z)) > 13)
    # the well
    P('well', 46, -34, 20); P('trough', 43.6, -33, 60); P('trough', 44.2, -36.2, 130); P('waterskin', 48.6, -35.4, 0); P('jar', 47.8, -32, 0); P('jar2', 48.4, -32.5, 50); P('jar_broken', 44.6, -31, 0); P('coil', 45.2, -32.2, 0); M('mud', 45, -34.4, 6); M('churn', 44, -33, 9, 8, 0, .8)
    P('cart_wreck', -44, -26, 110); P('saddles', -46, 30, 80); P('sacks', -47.6, 32, 20); P('rugs' if 'rugs' in K.MODELS else 'rug1', -44.6, 32.4, 70); P('waterskin', -48.4, 28.6, 10); P('campfire', -44.4, 29.4, 0); P('cairn', 28, -47, 0, 1.2); P('cairn', -51, -8, 0, 1.5)
    camp(d, -20, -58, 0, kit=('campfire', 'saddles', 'waterskin', 'rug1', 'jar2', 'sacks')); camp(d, 18, -58.5, 0, kit=('campfire', 'saddles', 'waterskin', 'basket', 'jar')); camp(d, -13, 58, 180, kit=('campfire', 'armsrack', 'sacks', 'chest', 'jar')); camp(d, 15, 58, 180, kit=('campfire', 'saddles', 'logs', 'jar2', 'basket'))

def at_dara(d):
    """Before the walls: ground dug, dragged over and shot at for months."""
    P, M, T = d.put, d.mark, d.trail
    tracks(d, [[(8, 58), (6, 30), (-2, 10), (2, -12), (8, -36), (10.5, -58), (10.5, -100)], [(-57, -30), (-34, -22), (-10, -20), (16, -24), (57, -22)], [(-57, 18), (-30, 20), (0, 24), (30, 18), (57, 24)]], 3.6)
    T('path', [(-20, 57), (-16, 26), (-6, 4), (-12, -26), (-22, -57)], 3.2, 1.); T('slabs', [(10.5, -100), (10.5, -116)], 4.6, 1.) if False else None
    d.spread('gravel', 34, (-52, 52, -52, 52), (3, 7)); d.spread('churn', 20, (-46, 46, -46, 46), (5, 9), (.7, 1.)); d.spread('mud', 10, (-40, 40, -44, 44), (2.6, 5)); d.spread('crumbs', 12, (-50, 50, -54, -20), (2.4, 4.6)); d.spread('ash', 7, (-46, 46, -46, 46), (2.2, 4)); d.spread('weeds', 14, (-52, 52, -52, 52), (2.4, 4), (.6, 1.), lambda x, z: max(abs(x), abs(z)) > 9)
    scrub(d, 34, (2, 7), (9, 56), (.8, 1.9), tint=(1., .96, .84)); war(d, 22, (11, 52), ('shields', 'helm', 'shields', 'sherds', 'coil', 'jar_broken', 'helm', 'bones')); d.scatter(['rocks', 'rocks2', 'rocks2'], 26, (-52, 52, -52, 52), lambda x, z: max(abs(x), abs(z)) > 9, size=(.4, 1.1)); d.scatter('beams', 5, (-50, 50, -50, 40), lambda x, z: max(abs(x), abs(z)) > 26, size=(.8, 1.05), tint=.8)
    # siege works at the edge of the ground, and the shot that has already come over
    for x0, z0, n, s in ((-40, -56.8, 6, 1), (20, -56.4, 5, 1), (-55.5, -8, 1, 1), (55, -8, 1, 1)):
        for i in range(n): P('gabion', x0 + 1.34 * i, z0 + d.g.normal(0, .12), d.g.uniform(0, 360), d.g.uniform(.95, 1.1), tip=(d.g.normal(0, 2.5), d.g.normal(0, 2.5)))
    P('mantlet', -28, -56, 172); P('mantlet', -24.6, -55.6, 190); P('mantlet', 30, -55.6, 184); P('ladder', -33.4, -55.2, 100, 1.15, .12, (-72, 0)); P('ladder', 36, -55, 80, 1.1, .1, (-72, 0)); P('balls', -50, -36, 0); P('balls', 51, -30, 60); P('balls', -53, 12, 100); P('balls', 54, 18, 20); P('beams', 47, -46, 20); P('beams', -46, -48, 130); P('ashlars', 30, -47, 50); P('ashlars', -20, -49, 200)
    P('heap_stone', 38, -50, 0, 1.2); P('heap_stone2', -8, -53.6, 90, 1.2); P('heap_stone2', 50, 30, 10); P('logs', -52, 34, 90); P('coil', 49, -27, 0); P('tools', 24.6, -55.6, 0); P('basket2', 26, -54.8, 0); P('basket3', -42, -55.4, 0)
    camp(d, -15, 57, 176, kit=('campfire', 'armsrack', 'sacks', 'logs', 'jar', 'jar2')); camp(d, 16, 57.5, 186, kit=('campfire', 'saddles', 'chest', 'basket', 'jar'))

def at_town(d):
    """A street people were pulled out of. What they carried and dropped, what the fire has let fall."""
    P, M, T = d.put, d.mark, d.trail
    T('slabs', [(.5, 23), (.3, 10), (-.2, -4), (.2, -22)], 1.25, 1.); tracks(d, [[(1.6, 23.5), (2.2, 10), (1.3, -6), (1.8, -22.6)]], 2.8); T('path', [(-4.6, 23), (-5.4, 8), (-4.8, -8), (-3, -22)], 2.6, 1.); T('path', [(5.8, 22), (5.2, 6), (5.6, -8), (3.6, -22)], 2.4, .9)
    side = lambda x, z: abs(x) > 4.4
    for z in np.arange(-21, 22, 2.6): [M(('crumbs', 'ash', 'crumbs', 'litter')[int(d.g.integers(4))], s * d.g.uniform(6.6, 8.6), z + d.g.normal(0, .6), d.g.uniform(2.2, 3.6)) for s in (-1, 1)]
    d.spread('ash', 9, (-6, 6, -20, 20), (1.8, 3.4), (.8, 1.)); d.spread('crumbs', 7, (-6, 6, -20, 20), (1.4, 2.6)); d.spread('mud', 6, (-5, 5, -20, 20), (1.6, 3.)); d.spread('litter', 9, (-6, 6, -20, 20), (1.6, 2.8)); d.spread('gravel', 6, (-6, 6, -20, 20), (2., 3.2))
    # fallen from the burning walls (kept outside the 7.4 m the fight has)
    for i, (x, z, t) in enumerate(((-9.0, -13.6, 20), (8.9, -6.2, 100), (-8.9, 5.6, 200), (9.0, 9.6, 10), (-9.0, 19.6, 60), (8.9, -18.6, 150), (9.0, 18.4, 80))): P(('heap_brick', 'heap_brick2')[i % 2], x, z, t, d.g.uniform(.72, .9), tint=(.86, .78, .70))
    for x, z, t, k in ((-8.5, -10.6, 30, .72), (8.6, .8, 110, .7), (-8.6, 13.4, 70, .72), (8.7, 14.8, 10, .66)): P('beams', x, z, t, k, tint=.55)
    P('awning', -8.6, 1.4, 92, .82); P('basket', -8.3, .5, 0); P('basket2', -8.4, 2.2, 0); P('sacks', -8.9, 3.0, 80, .9); P('hamper', -8.9, -.4, 88, .9); P('bowls', -7.75, 1.4, 0); P('mat2', -7.9, 1.3, 88)
    P('chest', 8.4, 6.6, -96, .9, tip=(0, 0)); P('jar_broken', 7.9, 5.2, 0); P('rolls', 8.3, 7.7, 40); P('jug', 7.7, 6.4, 0, 1., .05, (84, 0)); P('basket3', 7.9, -3.0, 100); P('stool', 8.2, -2.2, 0, 1., .12, (88, 0)); P('loom', 9.1, -9.0, -90, .82); P('bench', -8.7, -7.6, 92); P('jar2', -8.9, -6.6, 0, 1., None, (-5, 3)); P('ladder', 9.35, 12.0, -90, .95); P('ladder', -9.3, -2.6, 90, 1.); P('bucket', -8.0, -2.4, 0, 1., .14, (86, 0)); P('trough', 8.7, -14.6, 88, .8)
    P('helm', -3.2, 4.6, 30); P('shields', 4.6, -4.4, 100, .95); P('sherds', 3.2, 7.8, 0); P('sherds', -4.4, -7.0, 90); P('bricks_loose', 5.4, 2.2, 0, .8, tint=(.86, .78, .70)); P('bricks_loose', -5.8, -14.4, 60, .8, tint=(.86, .78, .70)); P('bricks_loose', -5.6, 7.0, 130, .7, tint=(.86, .78, .70)); P('coil', 4.8, 12.6, 0); P('sack', -4.8, 15.6, 40, .9, .16, (84, 0)); P('basket3', 5.2, 16.8, 200); P('mat1', -5.2, 11.4, 70, .85) if False else None
    P('well', 7.9, 21.0, 30, .8) if False else None; d.foot(-9.2, -22, -9.2, 22, 2.4); d.foot(9.2, -22, 9.2, 22, 2.4)

def at_bridge(d):
    """The deck: seven hundred years of carts. Toll-keeper's things at the ends, grass in the joints, what the wind has blown against the parapet."""
    P, M, T = d.put, d.mark, d.trail
    tracks(d, [[(.5, 27.6), (.2, 10), (-.3, -8), (.3, -27.6)]], 2.5, .9); T('path', [(-2.2, 28), (-1.7, 8), (-2.3, -10), (-1.6, -28)], 1.9, .75)
    for z in np.arange(-26.5, 27, 2.1): s = -1 if d.g.random() < .5 else 1; M(('litter', 'gravel', 'leaves', 'litter', 'crumbs')[int(d.g.integers(5))], s * d.g.uniform(2.7, 3.3), z, d.g.uniform(1.1, 1.8), None, None, .95)
    for z in (-19, -5.4, 6.2, 15.6, 23): M('mud', d.g.uniform(-2, 2), z, d.g.uniform(1.4, 2.4), None, None, .95)
    for s in (-1, 1):
        for z in np.arange(-27.4, 27.6, .8):
            if d.g.random() < .52: P(('tuft2', 'tuft', 'weed')[int(d.g.integers(3))], s * d.g.uniform(3.62, 3.84), z + d.g.normal(0, .2), d.g.uniform(0, 360), d.g.uniform(.5, 1.05), tint=(1.05, 1., .8))
    P('rocks2', -3.3, -16.4, 0, .45); P('rocks2', 3.4, 3.9, 60, .5); P('ashlars', -3.0, 12.5, 90, .42); P('sherds', 2.9, -13.6, 0, .8); P('coil', -3.2, 3.4, 0, .8); P('basket3', 3.2, 12.4, 80, .8)
    P('mat2', 3.0, 25.6, 84, .9); P('bench', 3.35, 23.4, 90, .8); P('jar', -3.1, 26.4, 0, .9); P('jar2', -3.35, 25.7, 60); P('sacks', -3.2, 24.4, 96, .85); P('basket', 3.3, 26.6, 0); P('stool', -2.7, 23.4, 30)
    P('sacks', 3.2, -25.6, -90, .9); P('hamper', 3.3, -24.0, 90, .85); P('jar', -3.2, -25.9, 0, .95); P('jar2', -3.3, -25.1, 0); P('chest', -3.35, -23.6, 90, .8); P('oars', 3.5, -20.8, 4, .8); P('shield_wall', -3.7, -20.6, 90, .9)

def at_mill(d):
    """A yard where grain comes in and flour goes out, and the rain has made soup of the rest."""
    P, M, T = d.put, d.mark, d.trail
    T('pave', [(0, -11.2), (0, -8.4)], 3.2, 1.); tracks(d, [[(0, 18), (.4, 12), (-.6, 5), (1.4, -2), (3.0, -8.4)], [(.4, 12), (3.2, 7), (7.8, 8.6)]], 2.9); T('path', [(-9.5, 4), (-5, 1), (-1.4, -4), (0, -9)], 2.1, 1.); T('path', [(10.6, -6), (6, -5), (1.8, -7.4)], 1.9, 1.)
    M('mud', 2.4, 2.8, 3.8, 3.2); M('mud', -4.6, 5.4, 3.4, 4.); M('mud', -2.6, -3.4, 2.8); M('mud', 6.0, -2.4, 3.2); d.spread('mud', 5, (-9, 9, -8, 9), (1.8, 3.)); d.spread('churn', 6, (-9, 9, -8, 10), (3, 4.6)); d.spread('gravel', 7, (-10, 10, -9, 11), (2, 3.4)); d.spread('litter', 8, (-10, 10, -10, 11), (1.6, 3.)); d.spread('leaves', 7, (-12, 12, -9, 12), (1.8, 3.))
    P('millstones', -10.6, 3.6, 40); P('sacks', 7.6, -10.4, 4); P('sacks', 8.9, -9.7, -40, .95); P('sack_open', 5.0, -10.2, 0); P('basket', 4.3, -10.4, 0); P('basket2', 7.0, -9.4, 0); P('quern', -4.0, -10.4, 0); P('bench', -2.6, -10.7, 0); P('jar', -5.2, -10.7, 0); P('jar2', -4.7, -10.9, 40)
    P('logs', 11.8, -1.4, 90); P('logs', 11.7, 1.0, 92); P('brush', 11.0, 2.8, 20); P('leanto', 12.2, 5.6, -90); P('strawheap', 11.1, 5.7, 0, .8); P('trough', 9.6, 5.0, 84); P('tools', 12.2, 3.6, -90); P('post', 9.4, 6.8, 0); P('basket3', 10.4, 7.6, 0); P('strawheap', -10.9, -1.6, 0, .9); P('wheel', -12.1, 1.2, 0); P('beams', -10.6, 7.4, 80, .9); P('ladder', -4.7, -10.95, 0, 1.); P('coil', -9.8, -8.8, 0); P('barrow' if 'barrow' in K.MODELS else 'basket3', -9.4, -6.4, 40); P('cart_wreck', -10.3, 10.6, 120) if False else None
    P('heap_brick2', 11.3, 11.9, 0, .8); P('heap_brick', -12.0, -1.2, 90, .7); P('bucket', 3.9, -9.6, 0); P('shields', -7.6, 9.8, 0, .9); P('helm', 6.6, 9.4, 0)
    for a in ((-11.9, -10, -11.9, 12), (11.9, -10, 11.9, 12), (-12, 12.3, -2.6, 12.3), (2.6, 12.3, 12, 12.3), (-10, -11, -4.8, -11)): d.foot(*a, every=.9)
    d.foot(-9.4, 8.6, 9.4, 9.4, 1.6)
