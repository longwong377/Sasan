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
    if f: f(d)
    return d if d.set or d.lay or d.own.parts else None

# ---------------------------------------------------------------- the places
def at_yard(d):
    """Somebody lives here: a kitchen corner, a store being filled, wood for the winter, horses at the rail, and the men who mend the west wall gone to eat."""
    P, M, T = d.put, d.mark, d.trail
    # an old mulberry, with a seat of brick round it
    x, z = 9.95, -5.0; tree(d, x, z, 7.6, 4.3, 5, r=.30, fork=.34, cards=1150); g = np.random.default_rng(4)
    for q in range(3):
        for i in range(17):
            if q == 2 and i in (4, 5): continue
            a = (i + .5 * (q % 2)) / 17 * 6.2832; K.block(d.own, K.brickc(g), (x + 1.02 * np.sin(a), .02 + q * .098, z + 1.02 * np.cos(a)), (.36, .09, .31 + .05 * (q == 2)), a + g.normal(0, .03), .012, .02, int(g.integers(1 << 20)))
    M('leaves', x - .3, z + .4, 3.8, 3.4); M('leaves', 7.6, -3.4, 2.6); P('jug', 8.95, -4.5, 40, y=.32); P('bowls', 9.1, -5.65, 0, .7, y=.32); P('basket', 8.4, -5.9, 0)
    # north-west: the kitchen
    P('oven', -9.9, -10.9, 60); P('logs', -11.35, -8.2, 90); P('quern', -9.2, -9.7, 20); P('basket', -8.7, -11.3, 0); P('jar', -8.0, -11.55, 40, .95); P('jar2', -7.45, -11.75, 10, 1, None, (-7, 6)); P('jug', -9.35, -10.2, 200); P('bowls', -8.95, -10.05, 0); P('basket3', -10.95, -9.6, 30); P('stool', -9.0, -9.05, 0); P('brush', -11.2, -6.4, 80); M('ash', -9.55, -10.1, 1.9); M('straw' if False else 'litter', -10.7, -7.8, 2.4, 3.2); M('litter', -9.0, -10.7, 2.2)
    # north-east: stores
    P('hamper', 9.2, -11.2, 5); P('sacks', 10.4, -10.9, -30); P('sack', 9.7, -10.1, 70); P('sack_open', 10.9, -9.7, 200); P('chest', 11.4, -8.3, -92); P('jar', 8.1, -11.5, 80, 1.05); P('jar', 7.35, -11.3, 160, .9, tint=.9); P('jar2', 6.85, -11.75, 0, 1.05, None, (-6, -5)); P('basket2', 8.9, -10.3, 0); P('rolls', 11.55, -6.6, 2); P('coil', 10.4, -8.9, 0); M('litter', 9.6, -10.3, 2.6, 3.4)
    # east walk: a divan, the weaver
    P('divan', 14.9, 2.4, -90, y=.045); P('loom', 15.9, -2.2, -90, y=.045); P('rug1', 14.0, 5.6, 8, y=.045); P('basket3', 14.8, -.6, 60, y=.045); P('jar', 15.6, 5.2, 0, .8, y=.045); P('shield_wall', 15.95, 7.3, -90, y=.045)
    # south-east: horses
    P('stakes', 9.6, 10.6, 178); P('trough', 11.4, 8.4, 92); P('bucket', 10.6, 7.3, 0); P('strawheap', 11.6, 6.0, 40, .75); P('saddles', 7.6, 11.5, 180); M('litter', 9.6, 9.6, 3.6, 3.0); M('litter', 11.0, 6.8, 2.8, 3.0); M('mud', 10.7, 8.5, 2.4, 2.8); M('churn', 9.4, 9.9, 3.2, 3.0, 90, .8); P('brush', 5.6, 12.0, 5)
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
