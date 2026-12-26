"""The things people own and leave about: each modelled once, in metres, standing on y = 0, and set down many times.
Every surface is one picture of the stack made by stuffs.py, with a tint: 'timber|.8,.7,.6'. Usage: kit.py writes p_kit.json."""
import sys
import numpy as np
from scipy.spatial import ConvexHull
from build import A, Build, finish, unit
from noise import fbm

LAYER = dict(timber=.6, planks=1.2, bark=.95, clay=.8, wicker=.36, mat=.48, cloth=.42, rope=.06, straw=.85, daub=.7, stone=.9, iron=.4, hide=.45, stripes=1.1, char=.36, earth=.8, wetness=.6, beaten=.4, blade=.3)      # name: metres to a picture
NAMES = list(LAYER); LAY = dict(path=1.9, ruts=2.1, churn=2.1, mud=1.8, litter=1.5, gravel=1.5, crumbs=1.5, ash=1.5, weeds=1.1, leaves=1.3, crust=1.5, slabs=2.0, ripple=1.9, pave=1.9); LNAMES = list(LAY)
THIN = {'blade'}                                                          # seen from both sides; so is anything whose tint ends in '|t'
MODELS = {}; FAR = False                                               # FAR: the plainer make of a thing that is never seen near
def model(f): MODELS[f.__name__] = f; return f
R_ = lambda s: np.random.default_rng(abs(int(s)))
def tint(m, *c): return m + '|' + ','.join(f'{v:.3f}' for v in c)
def shade_(m, k): return tint(m, k, k, k)

# ---------------------------------------------------------------- shapes
def frame(d):
    d = d / np.linalg.norm(d); s = np.cross(d, A(0, 1, 0) if abs(d[1]) < .95 else A(1, 0, 0)); s /= np.linalg.norm(s); return d, s, np.cross(s, d)
def bar(b, m, p, q, w, h=None, ch=.22, seg=1, wob=0., roll=0., seed=1, taper=1., cap=True):
    """Squared timber from p to q, its edges knocked off and its ends too."""
    h = h or w; p, q = A(*p), A(*q); L = np.linalg.norm(q - p); d, s, u = frame(q - p); s, u = s * np.cos(roll) + u * np.sin(roll), u * np.cos(roll) - s * np.sin(roll); c = ch * min(w, h); a, e = w / 2, h / 2
    O = A((a, -e), (a, e), (-a, e), (-a, -e)) if FAR else A((a - c, -e), (a, -e + c), (a, e - c), (a - c, e), (-a + c, e), (-a, e - c), (-a, -e + c), (-a + c, -e)); T = np.linspace(0, L, max(1, seg // 2) + 1) if FAR else np.concatenate([[0, min(c * .7, L * .2)], np.linspace(0, L, seg + 1)[1:-1], [L - min(c * .7, L * .2), L]]); g = R_(seed); W = g.normal(0, 1, (len(T), 2)) * wob; W[:2] = W[1]; W[-2:] = W[-1]
    P = []
    for i, t in enumerate(T): k = (1 - c / min(w, h) * 1.3 if cap and not FAR and i in (0, len(T) - 1) else 1.) * (1 + (taper - 1) * t / L); o = O * k + W[i]; P.append(p + d * t + o[:, :1] * s + o[:, 1:] * u)
    P = np.array(P); C = np.concatenate([P, P[:, :1]], 1); U = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([O, O[:1]]), axis=0), axis=1))]) + g.uniform(0, .5); V = T + g.uniform(0, .5); b.sheet(m, C, np.stack(np.broadcast_arrays(U[None], V[:, None]), -1), flip=True, smooth=50.)
    if cap:
        for k, f in ((0, 1), (len(T) - 1, 0)): F = np.array([(0, i, i + 1) for i in range(1, len(O) - 1)]); F = F[:, ::-1] if f else F; b.add(m, P[k], F, (O * .55 + .1)[F], smooth=20.)
def plank(b, m, p, q, w, t=.03, **k): bar(b, m, p, q, w, t, **{'ch': .18, **k})
def pole(b, m, P, r, n=7, cap=True, once=False, seed=1, close=False):
    """A round thing along a line: poles, ropes, branches, rims. once: the picture goes round exactly once."""
    P = np.asarray(P, float); K = len(P); r = np.broadcast_to(np.asarray(r, float), (K,))
    if FAR:
        n = max(3, n // 2 + 1)
        if K > 5: i = np.unique(np.concatenate([np.arange(0, K, 2), [K - 1]])); P, r, K = P[i], r[i], len(i)
    D = np.gradient(P, axis=0) if not close else np.roll(P, -1, 0) - np.roll(P, 1, 0); d, s, u = frame(D[0]); t = np.linspace(0, 2 * np.pi, n + 1); G_ = []
    for i in range(K): d = D[i] / np.linalg.norm(D[i]); s = s - d * (s @ d); s /= np.linalg.norm(s); u = np.cross(s, d); G_.append(P[i] + r[i] * (np.cos(t)[:, None] * s + np.sin(t)[:, None] * u))
    if close: G_.append(G_[0]); P = np.concatenate([P, P[:1]]); r = np.append(r, r[0])
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); span = LAYER[m.split('|')[0]]; U = t / 6.28318 * (span if once else max(6.283 * r.max(), .02)); g = R_(seed); b.sheet(m, G_, np.stack(np.broadcast_arrays(U[None] + g.uniform(0, .4), L[:, None] + g.uniform(0, .4)), -1), flip=True, smooth=80.)
    if cap and not close:
        for k, f in ((0, 1), (-1, 0)): Q = G_[k][:-1]; F = np.array([(0, i, i + 1) for i in range(1, n - 1)]); F = F[:, ::-1] if f else F; b.add(m, Q, F, (np.stack([np.cos(t[:-1]), np.sin(t[:-1])], 1) * r[k] + .1)[F], smooth=20.)
def rope(b, P, r=.011, m='rope', n=5, **k): pole(b, m, P, r, n, once=True, **{'cap': False, **k})
def sag(p, q, drop, n=8): t = np.linspace(0, 1, n)[:, None]; return A(*p) * (1 - t) + A(*q) * t - A(0, 1, 0) * drop * 4 * t * (1 - t)
def lashing(b, c, axis, r, turns=3, thick=.012):
    if FAR: return
    d, s, u = frame(A(*axis)); t = np.linspace(0, turns * 6.283, turns * 7 + 1); rope(b, A(*c) + r * (np.cos(t)[:, None] * s + np.sin(t)[:, None] * u) + d * ((t / t[-1] - .5) * turns * thick * 1.7)[:, None], thick * .6, n=4)
def spun(b, m, prof, n=16, c=(0, 0, 0), wob=0., seed=1, a0=0., a1=6.28318, smooth=55., bend=None, scale_u=None):
    """Turned on a wheel by somebody in a hurry."""
    n = max(6, n // 2) if FAR else n; p = np.asarray(prof, float); t = np.linspace(a0, a1, n + 1); g = R_(seed); ph = g.uniform(0, 6.28, 3); w = 1 + wob * (np.sin(t + ph[0]) + .5 * np.sin(2 * t + ph[1])) if wob else np.ones_like(t); P = np.stack([np.stack([r * w * np.sin(t), np.full_like(t, y), r * w * np.cos(t)], 1) for r, y in p]) + A(*c); P = P if bend is None else bend(P, t, p); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); span = LAYER[m.split('|')[0]]; k = max(1, round(6.283 * p[:, 0].max() / span)) * span / 6.28318
    b.sheet(m, P, np.stack(np.broadcast_arrays(t[None] * k, L[:, None]), -1), smooth=smooth)
def hull(b, m, P, smooth=28.):
    """The smallest solid round some points: stones, bricks, blocks."""
    P = np.asarray(P, float); H = ConvexHull(P); F = H.simplices.copy(); n = H.equations[:, :3]; x = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fl = (x * n).sum(1) < 0; F[fl] = F[fl][:, ::-1]; ax = np.argmax(np.abs(n) + A(.02, 0, .01), 1); Q = P[F]; uv = np.empty(F.shape + (2,)); o = P[0] * 3.7
    for a, (i, j) in enumerate(((2, 1), (0, 2), (0, 1))): s = ax == a; uv[s] = Q[s][..., [i, j]] + o[[i, j]]
    b.add(m, P, F, uv, smooth=smooth)
def block(b, m, c, size, turn=0., ch=.012, jit=0., seed=1, tip=(0., 0.), smooth=34.):
    """A squared piece, corners worn: a brick, a dressed stone. c: middle of its underside."""
    g = R_(seed); h = A(*size) / 2; P = []
    for i in (-1, 1):
        for j in (-1, 1):
            for k in (-1, 1):
                q = A(i, j, k) * h * (1 + g.uniform(-jit, jit, 3)); e = min(ch * g.uniform(.7, 1.8), h.min() * .8); P += [q - A(i, j, k) * e * w for w in ((A(0, 0, 0),) if FAR else (A(0, 1, 1), A(1, 0, 1), A(1, 1, 0)))]
    P = np.array(P); P[:, 1] += h[1]; hull(b, m, P @ rot(turn, *tip).T + A(*c), smooth)
def rot(a, p=0., q=0.): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]) @ np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]]) @ np.array([[np.cos(q), -np.sin(q), 0], [np.sin(q), np.cos(q), 0], [0, 0, 1]])
def rock(b, m, c, r, seed, flat=.7, n=20, sink=.25, smooth=26.):
    n = max(8, n // 2) if FAR else n; g = R_(seed); d = unit(g.normal(0, 1, (n, 3))) * g.uniform(.82, 1.08, (n, 1)); d = d * A(g.uniform(.8, 1.25), flat, g.uniform(.8, 1.15)) * r; lo = d[:, 1].min(); d[:, 1] = np.maximum(d[:, 1], lo + r * flat * sink); hull(b, m, d @ rot(g.uniform(0, 6.28)).T + A(*c) - A(0, lo + r * flat * sink + .01, 0), smooth)
def put(b, i0, R=np.eye(3), t=(0, 0, 0), k=1.):
    for i in range(i0, len(b.parts)): m, V, F, uv, s, d = b.parts[i]; b.parts[i] = (m, V @ np.asarray(R).T * k + A(*t), F, uv, s, d)
def sheet2(b, m, P, uv=None, smooth=70.):
    """Cloth: seen from both sides."""
    b.sheet(m + ('||t' if '|' not in m else '|t'), P, uv, smooth=smooth)
def blades_(b, n, r, h, w, seed, lean=.5, c=(.45, .55, .2), c2=(.75, .65, .35), at=(0, 0, 0)):
    """Grass and weeds, blade by blade."""
    g = R_(seed)
    for i in range(n):
        a, e = g.uniform(0, 6.283, 2); d = r * np.sqrt(g.random()); p = A(d * np.sin(a), -.02, d * np.cos(a)) + A(*at); H = h * g.uniform(.45, 1.); l = A(np.sin(e), 0, np.cos(e)) * H * lean * g.uniform(.3, 1.3); s = A(np.cos(e), 0, -np.sin(e)) * w * g.uniform(.7, 1.3) / 2; V = np.array([p - s, p + s, p + l * .35 + A(0, H * .62, 0) - s * .8, p + l * .35 + A(0, H * .62, 0) + s * .8, p + l + A(0, H * (1 - .3 * lean), 0)]); F = np.array([(0, 1, 3), (0, 3, 2), (2, 3, 4)]); q = g.random(); k = g.uniform(.7, 1.15); C = [(c[j] * (1 - q) + c2[j] * q) * k for j in range(3)]; uv = np.array([(0, 0), (w, 0), (0, H * .6), (w, H * .6), (w / 2, H)]); b.add(tint('blade', *C) if False else f'blade|{round(C[0], 1)},{round(C[1], 1)},{round(C[2], 1)}', V, F, uv[F], smooth=60.)

# ---------------------------------------------------------------- pots
JAR = [(.001, 0), (.10, 0), (.13, .02), (.25, .18), (.335, .40), (.35, .56), (.31, .74), (.22, .88), (.145, .95), (.135, 1.01), (.165, 1.05), (.185, 1.07), (.185, 1.10), (.165, 1.115), (.135, 1.10), (.115, 1.02), (.12, .93), (.001, .90)]
def handle(b, m, a, r0, y0, r1, y1, out, t=.018):
    d = A(np.sin(a), 0, np.cos(a)); q = np.linspace(0, 1, 7); pole(b, m, [d * (r0 * (1 - k) + r1 * k + out * np.sin(np.pi * k) ** .8) + A(0, y0 * (1 - k) + y1 * k + .02 * np.sin(np.pi * k), 0) for k in q], [t * 1.25, t, t, t, t, t, t * 1.3], 6, False)
@model
def jar():
    b = Build(); m = 'clay'; spun(b, m, JAR, 20, wob=.012, seed=3); [handle(b, m, a, .345, .62, .175, 1.0, .06, .02) for a in (0., 3.1416)]; pole(b, m, [(.352 * np.sin(t), .565 + .006 * np.sin(5 * t), .352 * np.cos(t)) for t in np.linspace(0, 6.283, 17)[:-1]], .012, 4, close=True); return b
@model
def jar2():
    """The long wine jar with a point for a foot, that cannot stand by itself."""
    b = Build(); spun(b, tint('clay', .92, .95, 1.), [(.001, 0), (.035, .01), (.05, .08), (.12, .25), (.185, .50), (.20, .75), (.175, .92), (.10, 1.02), (.075, 1.06), (.075, 1.13), (.105, 1.16), (.10, 1.185), (.075, 1.17), (.06, 1.10), (.001, 1.08)], 16, wob=.014, seed=5); [handle(b, tint('clay', .92, .95, 1.), a, .185, .86, .09, 1.10, .035, .013) for a in (.4, 3.54)]; return b
@model
def jug():
    b = Build(); m = tint('clay', 1.08, .95, .86); spun(b, m, np.array(JAR) * [.42, .42], 14, wob=.02, seed=7); handle(b, m, 0., .14, .25, .07, .43, .075, .012); return b
@model
def bowls():
    b = Build()
    for i, (r, y, c) in enumerate(((.19, 0, (1., .95, .9)), (.18, .045, (.85, .85, .9)), (.185, .09, (1.1, 1.0, .9)))): spun(b, tint('clay', *c), [(.001, y), (.07, y), (r * .8, y + .06), (r, y + .11), (r * .97, y + .118), (r * .75, y + .07), (.001, y + .025)], 14, wob=.02, seed=9 + i, c=(.012 * i, 0, -.01 * i))
    return b
@model
def jar_broken():
    """Its lower half still standing, the rest round it."""
    b = Build(); g = R_(11); e = np.interp(np.linspace(0, 6.283, 19), np.linspace(0, 6.283, 9), [.62, .42, .5, .30, .36, .55, .48, .66, .62]); bend = lambda P, t, p: P * np.stack([np.ones((len(p), len(t))), np.where(P[..., 1] > .19, .19 + (P[..., 1] - .19) * ((e - .19) / .37)[None], P[..., 1]) / np.maximum(P[..., 1], 1e-6), np.ones((len(p), len(t)))], -1)
    spun(b, 'clay', [(.001, 0), (.10, 0), (.13, .02), (.25, .18), (.335, .40), (.35, .56), (.325, .56), (.31, .40), (.225, .19), (.11, .04), (.001, .04)], 18, bend=bend, smooth=40.); sherds_(b, 16, .75, 12); return b
def sherds_(b, n, R, seed, m='clay'):
    g = R_(seed)
    for i in range(n):
        a, d = g.uniform(0, 6.283), R * g.uniform(.3, 1.) ** .7; r0 = .32; w, h = g.uniform(.10, .34), g.uniform(.06, .16); k = int(g.integers(4, 7)); q = np.linspace(0, 6.283, k + 1)[:-1] + g.uniform(-.3, .3, k); u, v = w * np.cos(q) * g.uniform(.7, 1.1, k), h * np.sin(q) * g.uniform(.7, 1.1, k); top = np.stack([u * r0, r0 * (np.cos(u) - 1) + .045, v], 1); up = g.random() < .35; T = top.copy(); B_ = top - A(0, .014, 0); V = np.concatenate([T, B_]); F = [(0, i_ + 1, i_) for i_ in range(1, k - 1)] + [(k, k + i_, k + i_ + 1) for i_ in range(1, k - 1)]
        for i_ in range(k): j = (i_ + 1) % k; F += [(i_, j, k + j), (i_, k + j, k + i_)]
        V = V * (1, -1, 1) + A(0, .05, 0) if up else V; F = np.array(F); F = F[:, ::-1] if up else F; V = V - A(0, V[:, 1].min(), 0); V = V @ rot(g.uniform(0, 6.28), g.uniform(-.08, .08), 0).T + A(d * np.sin(a), 0, d * np.cos(a)); b.add(m, V, F, V[F][..., [0, 2]] + a, smooth=20.)
@model
def sherds(): b = Build(); sherds_(b, 15, .8, 21); return b

# ---------------------------------------------------------------- baskets, sacks, cloth
def basket_(b, r, h, m='wicker', n=16, open_=True, seed=1):
    spun(b, m, [(.001, .004), (r * .78, .0), (r * .82, .02), (r * .98, h * .5), (r, h)], n, wob=.02, seed=seed); spun(b, tint('wicker', .5, .48, .45), [(r * .95, h), (r * .92, h * .5), (r * .74, h * .22), (.001, h * .20)], n, wob=.02, seed=seed)
    t = np.linspace(0, 6.283, n + 1)[:-1]; g = R_(seed); ph = g.uniform(0, 6.28, 3); w = 1 + .02 * (np.sin(t + ph[0]) + .5 * np.sin(2 * t + ph[1])); rope(b, np.stack([r * .985 * w * np.sin(t), np.full(n, h + .006), r * .985 * w * np.cos(t)], 1), .019, tint('rope', .82, .72, .60), 6, close=True)
def heap_(b, r, y, m, k, R, seed, flat=.9):
    """Round things filling a basket."""
    g = R_(seed)
    for i in range(k): a = i * 2.4; d = r * np.sqrt((i + .3) / k) * .92; s = R * g.uniform(.8, 1.15); spun(b, m[int(g.integers(len(m)))], [(.001, -s * flat), (s * .7, -s * flat * .7), (s, 0), (s * .7, s * flat * .7), (.001, s * flat)], 7, c=(d * np.sin(a), y + R * .3 + (1 - (d / r) ** 2) * r * .28 + g.uniform(-.01, .01), d * np.cos(a)), smooth=80.)
@model
def basket(): b = Build(); basket_(b, .27, .34, seed=4); heap_(b, .24, .27, [tint('hide', .50, .10, .06), tint('hide', .62, .16, .08), tint('hide', .55, .28, .10)], 24, .052, 4); return b      # pomegranates
@model
def basket2(): b = Build(); basket_(b, .31, .24, seed=6); heap_(b, .28, .17, [tint('hide', .62, .50, .34), tint('hide', .55, .40, .26), tint('hide', .74, .66, .5)], 26, .055, 6, .75); return b      # onions
@model
def basket3():
    """A tall one with ears, empty, and another fallen over beside it."""
    b = Build(); basket_(b, .23, .46, seed=8); [handle(b, tint('rope', .8, .7, .6), a, .225, .40, .225, .49, .06, .014) for a in (0, 3.1416)]; i = len(b.parts); basket_(b, .24, .28, seed=9); put(b, i, rot(1.9, 1.45, 0), (.62, .225, .12)); return b
@model
def hamper():
    b = Build(); i = len(b.parts); spun(b, 'wicker', [(.001, 0), (.30, 0), (.315, .03), (.32, .48)], 16, wob=.01, seed=2); spun(b, 'wicker', [(.335, .45), (.34, .54), (.25, .60), (.001, .615)], 16, wob=.01, seed=2); t = np.linspace(0, 6.283, 17)[:-1]; [rope(b, np.stack([.335 * np.sin(t), t * 0 + y, .335 * np.cos(t)], 1), .015, tint('rope', .75, .65, .55), 5, close=True) for y in (.45, .54)]; put(b, i, np.diag([1.35, 1., .85])); return b
def sack_(b, m, w=.29, h=.62, d=.21, slump=0., seed=1, tie=True, R=np.eye(3), t=(0, 0, 0)):
    """Filled, tied at the neck, sat down on its own weight."""
    g = R_(seed); n = 16; a = np.linspace(0, 6.283, n + 1); y = np.array([0, .03, .14, .36, .58, .76, .88, .95, 1.0, 1.08, 1.13]) if tie else np.array([0, .03, .14, .36, .58, .78, .92, .97]); k = np.array([.55, .86, 1.03, 1.06, .97, .80, .52, .26, .17, .30, .33]) if tie else np.array([.55, .86, 1.03, 1.06, 1.0, .93, .88, .86]); P = []
    for q, (Y, K) in enumerate(zip(y, k)):
        s, c = np.sin(a), np.cos(a); sq = (np.abs(s) ** 2.8 + np.abs(c) ** 2.8) ** (-1 / 2.8) if Y < .85 else 1.; fold = 1 + (.035 + .16 * np.clip(Y - .72, 0, .3)) * np.sin(a * 7 + seed) * (Y < 1.05) + .05 * np.sin(a * 3 + seed * 2 + Y * 4); P.append(np.stack([w * K * sq * s * fold, np.full_like(a, Y * h * (1 - slump * .25)), d * K * sq * c * fold], 1) + A(slump * .25 * Y ** 2, 0, slump * .12 * Y ** 2))
    P = np.array(P); P[:, -1] = P[:, 0]; L = np.arange(len(y)) * h / 9; i = len(b.parts); b.sheet(m, P, np.stack(np.broadcast_arrays(a[None] * .30 * w / .29, L[:, None]), -1), smooth=75.)
    if tie: c = P[8].mean(0); rope(b, c + np.stack([w * .20 * np.sin(a[:-1]), a[:-1] * 0, d * .22 * np.cos(a[:-1])], 1), .012, close=True, n=5)
    put(b, i, R, t)
@model
def sack(): b = Build(); sack_(b, 'cloth', seed=2, slump=.2); return b
@model
def sacks():
    b = Build(); sack_(b, 'cloth', seed=2, slump=.1); sack_(b, tint('cloth', .82, .78, .72), seed=5, slump=-.4, t=(.56, 0, .06), R=rot(.3)); sack_(b, tint('cloth', 1.05, .98, .85), .30, .66, .22, 0., 7, R=rot(.1) @ rot(0, 0, 1.45), t=(.62, .70, -.02)); return b
@model
def sack_open():
    b = Build(); m = tint('cloth', .95, .9, .82); sack_(b, m, .28, .52, .24, 0., 11, False); t = np.linspace(0, 6.283, 17); pole(b, m, np.stack([.245 * np.sin(t), np.full(17, .505) + .012 * np.sin(5 * t), .21 * np.cos(t)], 1)[:-1], .032, 6, close=True); spun(b, tint('straw', 1.25, 1.08, .75), [(.235, .47), (.15, .53), (.001, .565)], 12); return b
def cushion(b, m, c, w, h, d, turn=0., seed=1):
    u = np.linspace(-1, 1, 9); U, V = np.meshgrid(u, u[::2]); Y = np.clip((1 - np.abs(U) ** 3.2) * (1 - np.abs(V) ** 3.2), 0, 1) ** .55; i = len(b.parts)
    for s in (1, -1): b.sheet(m, np.stack([U * w / 2 * (1 - .06 * np.abs(V) ** 2), h / 2 + s * Y * h / 2, V * d / 2 * (1 - .06 * np.abs(U) ** 2)], -1), np.stack([U * w / 2, V * d / 2], -1), flip=s > 0, smooth=70.)
    put(b, i, rot(turn), c)
def ruck(U, V, seed, k=1.): return .010 + k * (.030 * np.exp(-((U * 3 + V * 1.1 - 1.6) / .30) ** 2) + .022 * np.exp(-((U * 2.6 - V * 1.7 + 1.7) / .26) ** 2)) + .004 * np.sin(U * 7 + seed) * np.sin(V * 9)
def rugflat(b, m, w, l, seed=1, curl=True, fringe=True, k=1.):
    """Lying as rugs do: a ruck or two, one corner turned back."""
    u, v = np.unique(np.concatenate([np.linspace(-1, 1, 13), np.linspace(.55, 1, 5)])), np.unique(np.concatenate([np.linspace(-1, 1, 19), np.linspace(.6, 1, 5)])); U, V = np.meshgrid(u, v); X, Z = U * w / 2, V * l / 2; Y = ruck(U, V, seed, k)
    if curl:                                                             # the corner rolls over a slanting line
        d = (U + V - 1.60) / 1.414 * min(w, l) / 2; r = .045; o = np.clip(d, 0, None); th = np.minimum(o / r, np.pi); back = np.maximum(o - np.pi * r, 0); al = r * np.sin(th) - back; up = r * (1 - np.cos(th)); e = np.array([1, 1]) / 1.414; X = X - e[0] * (o - al); Z = Z - e[1] * (o - al); Y = Y + up
    P = np.stack([X, Y, Z], -1); uv = np.stack([U * w / 2, V * l / 2], -1); sheet2(b, m, P, uv); 
    for s in (0, -1): E = P[s]; O_ = (P[s] - P[1 if s == 0 else -2]); O_ = O_ / np.linalg.norm(O_, axis=1, keepdims=True) * .07; sheet2(b, tint('straw', 1.3, 1.2, 1.0), np.array([E, E + O_ + A(0, -.006, 0)]), np.stack([np.stack([u * w / 2, u * 0], 1), np.stack([u * w / 2, u * 0 + .07], 1)])) if fringe else None
@model
def rug1(): b = Build(); rugflat(b, 'stripes', 1.5, 2.4, 3); return b
@model
def mat1(): b = Build(); rugflat(b, 'mat', 1.6, 2.6, 5, fringe=False, k=.6); return b
@model
def mat2(): b = Build(); rugflat(b, tint('mat', .80, .76, .70), 1.2, 1.8, 8, False, False, .9); return b
@model
def rolls():
    """Rolled mats and one rug, tied."""
    b = Build()
    for m, x, y, r, L in (('mat', 0, .13, .13, 1.6), ('mat', .27, .125, .125, 1.7), ('stripes', .13, .36, .14, 1.45)):
        q = np.linspace(0, 1, 60); a = q * 6.283 * 3.2; R = r * (.25 + .75 * q); P = np.array([np.stack([x + R * np.sin(a), y + R * np.cos(a), np.full(60, z)], 1) for z in (-L / 2, 0, L / 2)]); S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[0], axis=0), axis=1))]); k = 24; sheet2(b, m, P[:, k:], np.stack(np.broadcast_arrays(S[None, k:], A(0, L / 2, L)[:, None]), -1)); t = np.linspace(0, 6.283, 13); [rope(b, np.stack([x + (r + .006) * np.sin(t), y + (r + .006) * np.cos(t), 0 * t + z], 1), .009, n=4) for z in (-L * .3, L * .3)]
    return b

# ---------------------------------------------------------------- wood
@model
def logs():
    """A winter's wood, split and stacked against something."""
    b = Build(); g = R_(31); y = .08
    for r in range(7):
        for i in range(13 - r % 2):
            x = -.86 + i * .145 + (r % 2) * .07 + g.normal(0, .012); R = g.uniform(.055, .076); L = .46 * g.uniform(.88, 1.1); z = g.normal(0, .02); k = int(g.integers(5, 8)); a = np.sort(g.uniform(0, 6.283, k)) if g.random() < .5 else np.linspace(0, 6.283, k + 1)[:-1] + g.uniform(0, 1); O = np.stack([np.cos(a), np.sin(a)], 1) * R * g.uniform(.85, 1.1, (k, 1)); P = np.array([np.concatenate([x + O, ], 0)]) if False else None; C = np.stack([x + O[:, 0], y + r * .125 + O[:, 1]], 1); G_ = np.stack([np.concatenate([C, np.full((k, 1), z + s * L / 2)], 1) for s in (-1, 1)]); G2 = np.concatenate([G_, G_[:, :1]], 1); b.sheet(shade_('bark', g.uniform(.75, 1.15)), G2, smooth=50., flip=False); F = np.array([(0, q, q + 1) for q in range(1, k - 1)]); b.add(tint('timber', 1.35, 1.2, 1.), G_[1], F, (O + .3 + g.uniform(0, .3))[F], smooth=10.)
    [pole(b, 'bark', [(x, 0, .02), (x + .02, 1.05, -.01)], .032, 6) for x in (-.98, .99)]; return b
@model
def brush():
    """Two bundles of brushwood, corded."""
    b = Build(); g = R_(33)
    for c, tn in (((0, .15, 0), .1), ((.12, .13, .36), -.25)):
        i = len(b.parts)
        for q in range(30): a, d = g.uniform(0, 6.283), .13 * np.sqrt(g.random()); p = A(d * np.sin(a), d * np.cos(a), -.62 - g.uniform(0, .2)); e = A(d * 1.3 * np.sin(a), d * 1.3 * np.cos(a), .62 + g.uniform(0, .25)); pole(b, shade_('bark', g.uniform(.8, 1.5)), [p, (p + e) / 2 * (.8, .8, 1) + g.normal(0, .01, 3), e + g.normal(0, .03, 3)], [.009, .008, .003], 4, False)
        t = np.linspace(0, 6.283, 13); [rope(b, np.stack([.125 * np.sin(t), .125 * np.cos(t), 0 * t + z], 1), .010, n=4) for z in (-.28, .3)]; put(b, i, rot(tn), c)
    return b
@model
def ladder():
    """Leaning: its foot at z = 0.9, its head at z = 0, 3.3 m up."""
    b = Build(); g = R_(35); f, h = A(0, 0, .95), A(0, 3.35, 0)
    for s in (-1, 1): p = f + A(s * .25, 0, 0); q = h + A(s * .20, 0, 0); pole(b, tint('timber', .9, .85, .8), [p, (p + q) / 2 + A(s * .012, 0, .015), q], [.036, .034, .028], 7)
    for i in range(10): t = .07 + .093 * i; c = f + (h - f) * t; w = .25 - .05 * t + .055; pole(b, tint('timber', 1.1, 1., .9), [c - A(w, .01 * g.normal(), 0), c + A(w, .01 * g.normal(), 0)], .017, 6); [lashing(b, c + A(s * (.25 - .05 * t), 0, 0), h - f, .043, 2, .011) for s in (-1, 1)] if i % 2 == 0 else None
    return b
def spoke_wheel(b, c, r, a, m='timber', seed=1):
    """A wheel in the plane whose normal is x, turned by a about y, leaning allowed by the caller."""
    i = len(b.parts); t = np.linspace(0, 6.283, 25); W = .075; prof = [(r - .085, -W / 2), (r - .01, -W / 2), (r, -W / 2 + .01), (r, W / 2 - .01), (r - .01, W / 2), (r - .085, W / 2), (r - .085, -W / 2)]; P = np.array([np.stack([np.full_like(t, x), R * np.cos(t), R * np.sin(t)], 1) for R, x in prof]); b.sheet(m, P, np.stack(np.broadcast_arrays(np.linspace(0, .5, 7)[:, None], t[None] * r), -1), smooth=35.); g = R_(seed)
    pole(b, tint('timber', .8, .75, .7), [(-.13, 0, 0), (-.09, 0, 0), (0, 0, 0), (.09, 0, 0), (.14, 0, 0)], [.05, .075, .095, .075, .045], 10); [bar(b, m, (0, .07 * np.cos(q), .07 * np.sin(q)), (0, (r - .07) * np.cos(q), (r - .07) * np.sin(q)), .045, .035, seed=int(q * 9)) for q in np.arange(10) * .62832]; put(b, i, rot(a), c)
def cart_body(b, y=.78, seed=3):
    g = R_(seed)
    for i in range(6): x = -.55 + i * .22; plank(b, shade_('timber', g.uniform(.8, 1.15)), (x, y + g.normal(0, .003), -1.15 - g.uniform(0, .04)), (x, y, 1.15 + g.uniform(0, .05)), .205, .035, seed=i)
    [bar(b, tint('timber', .85, .8, .75), (-.68, y - .06, z), (.68, y - .06, z), .08, .09, seed=int(z * 9)) for z in (-.9, 0., .9)]; [bar(b, 'timber', (s * .60, y + .045, -1.2), (s * .50, y + .03, 2.75), .075, .085, seg=3, wob=.004, seed=4 + s) for s in (-1, 1)]
    for s in (-1, 1): [bar(b, tint('timber', .9, .85, .8), (s * .62, y, z), (s * .74, y + .52, z * 1.04), .045, .04, seed=int(z * 9)) for z in (-1.05, -.35, .35, 1.05)]; [plank(b, shade_('timber', g.uniform(.8, 1.1)), (s * (.665 + .055 * k), y + .16 + .17 * k, -1.17), (s * (.665 + .055 * k), y + .16 + .17 * k, 1.17), .03, .12, seed=9 + k) for k in range(3)] if s < 0 else [rope(b, sag((s * .70, y + .36, -1.09 + .72 * k), (s * .70, y + .36, -.37 + .72 * k), .05, 5), .011) for k in range(3)]
    bar(b, tint('timber', .7, .66, .62), (-.88, .56, 0), (.88, .56, 0), .09, .09, seed=8); [bar(b, 'timber', (s * .5, .58, 0), (s * .5, y - .02, 0), .08, .14, seed=7) for s in (-1, 1)]
@model
def cart():
    """Two spoked wheels, shafts down on the ground, straw and a sack still in it."""
    b = Build(); cart_body(b); spun(b, 'straw', [(.52, .80), (.50, .92), (.34, 1.04), (.001, 1.10)], 12, c=(0, 0, -.5), wob=.06); sack_(b, 'cloth', seed=6, R=rot(.6) @ rot(0, 0, 1.4), t=(.34, 1.02, .35)); put(b, 0, rot(0, .165, 0), (0, -.06, 0)); [spoke_wheel(b, (s * .84, .60, 0), .60, 0, seed=5 + s) for s in (-1, 1)]; return b
@model
def cart_wreck():
    """One wheel gone, the bed down on that side."""
    b = Build(); cart_body(b); put(b, 0, rot(0, .10, -.42), (.06, .10, 0)); spoke_wheel(b, (-.86, .60, 0), .60, .08); i = len(b.parts); spoke_wheel(b, (0, 0, 0), .60, 0, seed=8); put(b, i, rot(.4, 0, 1.50), (1.75, .065, -.6)); return b
@model
def wheel(): b = Build(); spoke_wheel(b, (0, 0, 0), .60, 0, seed=6); put(b, 0, rot(0, 0, .26), (.0, .585, 0)); return b      # leans toward -x: put a wall there
@model
def stakes():
    """A tethering rail: three posts, a worn pole, a halter tied to it."""
    b = Build(); g = R_(41)
    for i, x in enumerate((-1.6, 0, 1.6)): pole(b, 'bark', [(x, -.1, 0), (x + g.normal(0, .02), .55, g.normal(0, .02)), (x + g.normal(0, .03), 1.12, 0)], [.062, .055, .048], 8, seed=i); lashing(b, (x, .97, .02), (.9, .8, .2), .062, 3)
    pole(b, tint('timber', 1.1, 1.0, .9), [(-1.95, .98, .05), (-.7, .95, .055), (.6, .965, .055), (1.9, 1.0, .05)], [.038, .036, .036, .030], 7); t = np.linspace(0, 1, 9); lashing(b, (.75, .965, .055), (1, 0, 0), .040, 4); rope(b, [(.75, .93, .08), (.77, .6, .12), (.8, .25, .13), (.86, .03, .2), (1.02, .012, .38), (.9, .012, .55), (.7, .012, .45)], .010); return b
@model
def post():
    b = Build(); pole(b, tint('timber', .85, .8, .75), [(0, -.1, 0), (.01, .6, 0), (0, 1.25, .01), (0, 1.32, .01)], [.075, .068, .07, .045], 9); t = np.linspace(0, 6.283, 13)[:-1]; pole(b, 'iron', np.stack([.055 * np.sin(t), .92 + .055 * np.cos(t), 0 * t + .085], 1), .008, 5, close=True); rope(b, [(.0, .88, .09), (.03, .5, .13), (.05, .10, .16), (.12, .012, .30), (.34, .012, .38), (.42, .012, .18), (.25, .012, .10)], .011); return b
@model
def trough():
    """A log hollowed for beasts to drink from."""
    b = Build(); u = np.linspace(-1, 1, 7); a = np.linspace(-.15, np.pi + .15, 9); O = np.stack([.27 * np.cos(a + np.pi), .30 - .29 * np.sin(a) ** .8 * 1.0 if False else .31 + .30 * np.sin(a + np.pi)], 1); I_ = np.stack([.215 * np.cos(a + np.pi), .325 + .22 * np.sin(a + np.pi)], 1); L = 1.0
    out = np.array([np.stack([np.full(9, x * L), O[:, 1] * (1 + .02 * np.sin(x * 9)), O[:, 0] * (1 + .03 * np.sin(x * 5))], 1) for x in u]); b.sheet(tint('bark', 1.1, 1.05, 1.), out, smooth=60., flip=False); inn = np.array([np.stack([np.full(9, x * L * .90), I_[:, 1], I_[:, 0]], 1) for x in u]); b.sheet(tint('timber', .55, .5, .45), inn, smooth=60., flip=True)
    for s, k in ((-1, 0), (1, -1)): P = np.concatenate([out[k], inn[k][::-1]]); n = 9; F = np.array([q for j in range(n - 1) for q in ((j, j + 1, 2 * n - 2 - j), (j, 2 * n - 2 - j, 2 * n - 1 - j))]); F = F if s < 0 else F[:, ::-1]; b.add(tint('timber', .9, .8, .7), P, F, P[F][..., [2, 1]], smooth=15.); E = inn[k]; F = np.array([(0, j, j + 1) for j in range(1, 8)]); b.add(tint('timber', .5, .45, .4), E, F if s < 0 else F[:, ::-1], E[F][..., [2, 1]], smooth=15.)
    for z in (0, -1): b.sheet(tint('timber', .9, .8, .7), np.stack([out[:, z], inn[:, z]]), smooth=30., flip=z == 0)
    b.sheet('wetness', np.array([[(-.9, .255, -.205), (.9, .255, -.205)], [(-.9, .255, .205), (.9, .255, .205)]]), smooth=20., flip=True); [block(b, 'stone', (x, 0, 0), (.16, .07, .52), ch=.02, jit=.1, seed=int(x * 9 + 50)) for x in (-.62, .60)]; put(b, 4, t=(0, .05, 0)) if False else None; return b
@model
def bench():
    b = Build(); plank(b, 'timber', (-.85, .42, 0), (.85, .425, .01), .30, .05, seg=2, seed=2); [bar(b, tint('timber', .8, .75, .7), (x, 0, z * 1.5), (x * .94, .40, z), .055, .055, seed=int(x * 9 + z * 99)) for x in (-.66, .66) for z in (-.09, .09)]; return b
@model
def stool(): b = Build(); spun(b, tint('timber', 1., .92, .85), [(.001, .36), (.15, .355), (.165, .37), (.165, .40), (.15, .415), (.001, .41)], 12); [pole(b, tint('timber', .8, .75, .7), [(.18 * np.sin(a), 0, .18 * np.cos(a)), (.09 * np.sin(a), .37, .09 * np.cos(a))], [.018, .022], 6) for a in (0, 2.09, 4.19)]; return b
@model
def divan():
    """A low bed to sit on under an arcade: turned legs, a rug, cushions, a tray with a jug."""
    b = Build(); W, D = 2.1, 1.05; [pole(b, tint('timber', .75, .55, .45), [(x, 0, z), (x, .07, z), (x, .12, z), (x, .24, z), (x, .30, z), (x, .40, z)], [.045, .06, .035, .062, .04, .055], 9) for x in (-W / 2 + .06, W / 2 - .06) for z in (-D / 2 + .06, D / 2 - .06)]
    [bar(b, tint('timber', .8, .6, .5), (-W / 2, .36, z), (W / 2, .36, z), .06, .10, seed=3) for z in (-D / 2 + .04, D / 2 - .04)]; [bar(b, tint('timber', .8, .6, .5), (x, .36, -D / 2), (x, .36, D / 2), .06, .10, seed=4) for x in (-W / 2 + .04, W / 2 - .04)]; u, v = np.linspace(-1, 1, 17), np.linspace(-1, 1, 11); U, V = np.meshgrid(u, v); over = np.clip(np.abs(V) - .9, 0, 1) * 10; Y = .425 + .012 * np.sin(U * 5) * np.sin(V * 4 + 1) - .20 * np.clip((V - .82) / .18, 0, 1); Z = np.where(V > .82, .82 + (V - .82) * .35, V) * D / 2 * 1.06; sheet2(b, 'stripes', np.stack([U * W / 2 * .97, Y, Z], -1), np.stack([V * D / 2 + .1, U * W / 2], -1)); cushion(b, tint('cloth', .62, .16, .12), (-.72, .43, -.30), .55, .24, .36, .2); cushion(b, tint('stripes', 1, 1, 1), (.72, .43, -.28), .52, .22, .34, -.3); cushion(b, tint('cloth', .20, .24, .42), (-.25, .43, -.36), .46, .20, .30, .05)
    spun(b, tint('beaten', .62, .40, .17), [(.001, .455), (.20, .455), (.24, .475), (.245, .48), (.22, .47), (.001, .465)], 16, c=(.18, 0, .12)); i = len(b.parts); spun(b, tint('clay', .8, .9, 1.), np.array(JAR) * .24, 12); put(b, i, t=(.14, .465, .10)); return b
@model
def chest():
    b = Build(); W, H, D = 1.05, .52, .56
    for i in range(3): [plank(b, shade_('timber', .8 + .1 * i), (-W / 2, .10 + H * (i + .5) / 3, z), (W / 2, .10 + H * (i + .5) / 3, z), .03, H / 3 * .99, seed=i) for z in (-D / 2, D / 2)]
    for x in (-W / 2 + .02, W / 2 - .02): plank(b, tint('timber', .8, .75, .7), (x, .10 + H / 2, -D / 2), (x, .10 + H / 2, D / 2), .03, H * .98, seed=8)
    for i in range(4): plank(b, shade_('timber', .85 + .08 * (i % 3)), (-W / 2 - .03, .64 + .006 * (i in (1, 2)), -D / 2 + D * (i + .5) / 4), (W / 2 + .03, .64 + .006 * (i in (1, 2)), -D / 2 + D * (i + .5) / 4), D / 4 * 1.03, .04, seed=20 + i)
    for x in (-.36, .36): plank(b, 'iron', (x, .11, D / 2 + .018), (x, .665, D / 2 + .018), .05, .008); plank(b, 'iron', (x, .672, D / 2 + .02), (x, .672, -D / 2 - .02), .05, .008)
    block(b, 'iron', (0, .50, D / 2 + .022), (.10, .13, .02), ch=.006); [block(b, tint('timber', .7, .65, .6), (x, 0, z), (.10, .11, .10), ch=.012) for x in (-W / 2 + .06, W / 2 - .06) for z in (-D / 2 + .06, D / 2 - .06)]; return b
@model
def awning():
    """Striped wool on four poles, sagging, one corner let go. 3.6 by 2.8 m."""
    b = Build(); u, v = np.linspace(-1, 1, 17), np.linspace(-1, 1, 13); U, V = np.meshgrid(u, v); W, D = 1.8, 1.4; H = 2.45 + .18 * V * -1 + .10 * U; Y = H - .26 * (1 - U ** 2) * (1 - V ** 2) ** .7 - .11 * (1 - U ** 2) * V ** 4 - .09 * (1 - V ** 2) * U ** 4 + .018 * np.sin(U * 13 + V * 3) * (1 - V ** 2); Y = Y - .5 * np.exp(-(((U - 1) / .5) ** 2 + ((V - 1) / .5) ** 2)); sheet2(b, 'stripes', np.stack([U * W, Y, V * D], -1), np.stack([V * D, U * W], -1))
    for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)): h = float(2.45 - .18 * sz + .10 * sx) + .12 - (.32 if sx > 0 and sz > 0 else 0); top = A(sx * W * 1.01, h, sz * D * 1.01); pole(b, tint('timber', .95, .9, .85), [(sx * W * 1.03, -.05, sz * D * 1.04), (sx * W * 1.01, h * .5, sz * D * 1.02), top], [.036, .033, .026], 7); peg = A(sx * W * 1.55, .03, sz * D * 1.6); rope(b, sag(top - A(0, .08, 0), peg, .06, 6), .008, n=4); pole(b, 'timber', [peg - A(sx * .02, .05, 0), peg + A(sx * .04, .14, 0)], .016, 5)
    return b
@model
def leanto():
    """Reed matting on a frame against a wall at z = 0. 3 m long, 1.7 deep."""
    b = Build(); [pole(b, 'bark', [(x, -.05, 1.62), (x + .02, 1.0, 1.62), (x, 2.02, 1.60)], [.045, .04, .036], 7) for x in (-1.4, 0, 1.4)]; pole(b, 'bark', [(-1.6, 2.0, 1.60), (0, 1.97, 1.60), (1.62, 2.01, 1.60)], .034, 7); pole(b, 'bark', [(-1.55, 2.45, .06), (1.58, 2.47, .06)], .034, 7); [pole(b, tint('bark', 1.2, 1.1, 1.), [(x, 2.52, 0.), (x + .01, 2.05, 1.85)], .024, 6) for x in np.linspace(-1.45, 1.45, 6)]; [lashing(b, (x, 2.0, 1.6), (1, 0, 0), .05, 3) for x in (-1.4, 0, 1.4)]
    u, v = np.linspace(-1, 1, 15), np.linspace(0, 1, 9); U, V = np.meshgrid(u, v); Y = 2.56 - .50 * V + .035 * np.cos(U * 5 * np.pi) * V ** .5 - .12 * np.clip(V - .92, 0, 1) * 6 * (1 + .6 * np.sin(U * 6)); sheet2(b, 'mat', np.stack([U * 1.58, Y, -.02 + V * 1.95], -1), np.stack([U * 1.58, V * 2], -1)); return b
@model
def scaffold():
    """Poles lashed together and planks across them: somebody was mending this wall (at z = 0). 3.4 m long."""
    b = Build(); g = R_(51)
    for x in (-1.6, 0, 1.6):
        for z in (.25, 1.15): pole(b, 'bark', [(x + g.normal(0, .02), -.05, z), (x + g.normal(0, .03), 2.2, z), (x + g.normal(0, .05), 4.1 + g.uniform(-.3, .4), z)], [.052, .045, .034], 7, seed=int(g.integers(99)))
        [pole(b, 'bark', [(x + .06, y, .02), (x + .06, y, 1.42)], .036, 6) for y in (1.72, 3.32)]; [lashing(b, (x + .03, y, z), (.5, 1, .5), .075, 3, .013) for y in (1.72, 3.32) for z in (.25, 1.15)]
    [pole(b, 'bark', [(-1.9, y - .06, z), (1.9, y - .04, z)], .038, 6) for y in (1.72, 3.32) for z in (.20, 1.20)]; pole(b, 'bark', [(-1.75, .1, 1.21), (1.7, 1.65, 1.21)], .032, 6)
    for y, k in ((1.78, (0, 1, 2, 3)), (3.38, (0, 1, 3))): [plank(b, shade_('timber', g.uniform(.8, 1.2)), (-1.95 + g.uniform(-.1, .1), y, .33 + .24 * q), (1.95 + g.uniform(-.2, .1), y + g.uniform(-.01, .02), .33 + .24 * q), .22, .035, seg=2, seed=q) for q in k]
    basket_(b, .2, .2, n=12); put(b, len(b.parts) - 3, t=(.8, 3.40, .7)); return b
@model
def tools():
    """Leaning on a wall at z = 0: spade, pick, fork, a rake, a beam between."""
    b = Build()
    for x, h, k in ((-.45, 1.45, 0), (-.12, 1.30, 1), (.18, 1.55, 2), (.5, 1.5, 0)):
        f, t = A(x, .02, .42), A(x + .05, h, .04); d = (t - f) / np.linalg.norm(t - f); pole(b, tint('timber', 1.1, 1., .9), [f + d * .2, (f + t) / 2 + A(.01, 0, 0), t], [.018, .017, .016], 6)
        if k == 0: u = np.linspace(-1, 1, 5); P = np.array([[f + d * (.32 - .32 * v) + A(q * .10 * (1 - .25 * v ** 3), 0, 0) + A(0, 0, .02 * (1 - q * q)) for q in u] for v in np.linspace(0, 1, 5)]); sheet2(b, 'iron', P)
        elif k == 1: c = f + d * .10; pole(b, 'iron', [c + A(-.26, -.05, .03), c + A(-.12, .015, 0), c, c + A(.12, .015, 0), c + A(.24, -.04, .02)], [.004, .018, .026, .018, .006], 6)
        else: [pole(b, 'timber', [f + d * .28, f + d * .20 + A(q * .06, 0, 0), f + d * .0 + A(q * .085, 0, .03)], [.013, .011, .005], 5) for q in (-1, 0, 1)]
    return b
@model
def coil():
    b = Build(); g = R_(61); t = np.linspace(0, 6.283 * 6.5, 92); r = .23 + .035 * np.sin(t * .47) + .02 * np.sin(t * 1.31); rope(b, np.concatenate([np.stack([r * np.sin(t), .022 + .115 * (t / t[-1]) + .008 * np.sin(t * 3.1), r * np.cos(t)], 1), [(.42, .03, .1), (.62, .018, .02), (.75, .018, .22), (.60, .018, .40)]]), .019, n=5); return b
@model
def bucket():
    b = Build(); spun(b, 'planks', [(.001, .012), (.125, .01), (.135, 0), (.17, .30), (.158, .30), (.125, .06), (.001, .06)], 14); [pole(b, 'iron', np.stack([r * np.sin(t), t * 0 + y, r * np.cos(t)], 1), .007, 4, close=True) for t in [np.linspace(0, 6.283, 15)[:-1]] for r, y in ((.147, .06), (.167, .24))]; rope(b, [(-.165, .27, 0), (-.13, .42, .03), (0, .50, .05), (.13, .42, .03), (.165, .27, 0)], .009); return b

# ---------------------------------------------------------------- building stuff, broken things
BR = (.31, .085, .31)
def brickc(g): k = g.uniform(.78, 1.12); return tint('daub', 1.15 * k, .80 * k, .58 * k) if g.random() < .62 else tint('daub', 1.05 * k, .95 * k, .82 * k)
@model
def bricks():
    """Square bricks stacked for use, the top courses already taken from."""
    b = Build(); g = R_(71)
    for r in range(8):
        for i in range(4):
            for j in range(2):
                if r > 4 and g.random() < (r - 4) * .27: continue
                if 0 < i < 3 and r < 3 and j == 0 and False: continue
                block(b, brickc(g), (-.51 + i * .34 + g.normal(0, .008), r * .09, -.17 + j * .34 + g.normal(0, .008)), BR, g.normal(0, .035) + (r % 2) * 1.5708, .009, .02, int(g.integers(1 << 20)))
    return b
@model
def bricks_loose():
    b = Build(); g = R_(73); [block(b, brickc(g), (g.normal(0, .42), 0 if i < 9 else .085, g.normal(0, .34)), BR if g.random() < .6 else (.31, .085, .17), g.uniform(0, 3), .012, .05, int(g.integers(1 << 20)), (0, 0) if i < 9 else (.2, .1)) for i in range(12)]; return b
def heap(b, R, H, seed, make, n, spread=1.25, base='earth', oval=1.):
    """A fallen heap: earth and dust below, pieces lying at every angle on and round it."""
    g = R_(seed); a = np.linspace(0, 6.283, 19); q = np.array([1.12, .86, .62, .36, .12, .001]); prof = lambda r: H * np.clip(1 - r, 0, 1) ** 1.35; P = []
    for k in q: w = 1 + .13 * np.sin(2 * a + seed) + .09 * np.sin(3 * a + 2 * seed); P.append(np.stack([R * k * w * np.sin(a) * oval, prof(np.full_like(a, k)) * (1 + .15 * np.sin(4 * a + k * 9)) - .015, R * k * w * np.cos(a)], 1))
    b.sheet(base, P, np.stack([np.stack([p[:, 0], p[:, 2]], 1) for p in P]), smooth=70., flip=False)
    for i in range(n): t = g.uniform(0, 6.283); r = spread * np.sqrt(g.random()) if i > n // 5 else g.uniform(.9, spread); y = prof(np.array([r]))[0]; make(b, g, (R * r * np.sin(t) * oval, max(y - .03, 0), R * r * np.cos(t)), (g.normal(0, .5), g.normal(0, .5)) if y > .04 else (g.normal(0, .06), g.normal(0, .06)), i)
@model
def heap_brick(): b = Build(); heap(b, 1.15, .62, 3, lambda b, g, c, tip, i: block(b, brickc(g), c, (.31 * g.choice([1, .55]), .085, .31 * g.uniform(.4, 1)), g.uniform(0, 6), .014, .06, int(g.integers(1 << 20)), tip), 40, base=tint('earth', 1.15, .98, .84)); return b
@model
def heap_brick2(): b = Build(); heap(b, .8, .34, 5, lambda b, g, c, tip, i: block(b, brickc(g), c, (.31 * g.choice([1, .5]), .085, .31 * g.uniform(.35, 1)), g.uniform(0, 6), .014, .06, int(g.integers(1 << 20)), tip), 22, 1.5, base=tint('earth', 1.15, .98, .84), oval=1.5); return b
def lump(b, g, c, tip, i, m='stone', s=1.): k = g.uniform(.75, 1.1); e = s * (.42 if i % 9 == 0 else .25 if i % 3 == 0 else .15) * g.uniform(.8, 1.2); block(b, tint(m, k, k * .97, k * .92), c, (e * 1.3, e * .72, e), g.uniform(0, 6), e * .10, .16, int(g.integers(1 << 20)), tip)
@model
def heap_stone(): b = Build(); heap(b, 1.25, .60, 7, lump, 42); return b
@model
def heap_stone2(): b = Build(); heap(b, .85, .30, 9, lump, 24, 1.55, oval=1.6); return b
@model
def ashlars():
    """Dressed stones waiting to be used, or thrown down."""
    b = Build(); g = R_(81)
    for i, (x, y, z, w, d, t) in enumerate(((0, 0, 0, .82, .50, .05), (.92, 0, .06, .70, .48, -.08), (.42, .40, .02, .84, .48, .10), (-.72, 0, .62, .60, .46, .7), (1.45, 0, .85, .66, .44, 2.2))): block(b, tint('stone', *(A(1.05, 1., .93) * g.uniform(.85, 1.05))), (x, y, z), (w, .40, d), t, .022, .03, i + 3, (0, 0) if i < 4 else (.10, .06))
    return b
def fluted(b, m, r, L, n=20, ch=.02, seed=1): spun(b, m, [(.001, 0), (r - ch, 0), (r, ch), (r, L - ch), (r - ch, L), (.001, L)], n, wob=.006, seed=seed, smooth=30.)
@model
def drums():
    """A column that came down: two lengths of the shaft and its capital."""
    b = Build(); m = tint('stone', 1.12, 1.06, .98); fluted(b, m, .36, 1.35, seed=2); put(b, 0, rot(.35) @ rot(0, 0, 1.5708), (.75, .34, 0)); i = len(b.parts); fluted(b, m, .35, .9, seed=3); put(b, i, rot(-.5) @ rot(0, 0, 1.52), (1.95, .33, .55)); i = len(b.parts); spun(b, m, [(.001, 0), (.34, 0), (.37, .03), (.34, .06), (.36, .10), (.43, .24), (.56, .38), (.001, .38)], 20, smooth=40.); block(b, m, (0, .38, 0), (1.12, .16, 1.12), 0, .02, .01, 4); put(b, i, rot(.8, 1.25, .15), (-1.05, .52, .35)); heap_ = R_(3); [lump(b, heap_, (heap_.normal(.3, 1.), 0, heap_.normal(0, .6)), (0, 0), i + 1) for i in range(9)]; return b
@model
def stump_column():
    """The foot of one still standing, broken across."""
    b = Build(); m = tint('stone', 1.12, 1.06, .98); block(b, m, (0, 0, 0), (1.05, .22, 1.05), 0, .025, .01, 5); bend = lambda P, t, p: P + np.where(P[..., 1:2] > 1.0, 1., 0.) * A(0, 1, 0) * (.22 * np.sin(t + 1) + .10 * np.sin(3 * t))[None, :, None]; spun(b, m, [(.46, .22), (.48, .27), (.46, .33), (.38, .37), (.36, .40), (.355, 1.35), (.30, 1.38), (.001, 1.30)], 20, bend=bend, smooth=32.); return b
@model
def rocks():
    b = Build(); [rock(b, tint('stone', *(A(.92, .92, .92) * k)), c, r, s, f) for c, r, s, f, k in (((0, 0, 0), .42, 1, .75, .9), ((.55, 0, .22), .24, 2, .7, 1.), ((-.42, 0, .35), .18, 3, .7, .82), ((.25, 0, .52), .12, 4, .6, 1.05), ((.75, 0, -.15), .10, 5, .7, .9), ((-.2, 0, -.5), .13, 6, .7, 1.))]; return b
@model
def rocks2():
    b = Build(); g = R_(91); [rock(b, shade_('stone', g.uniform(.75, 1.05)), (g.normal(0, .55), 0, g.normal(0, .5)), g.uniform(.05, .17), 20 + i, g.uniform(.5, .9), 14) for i in range(13)]; return b
@model
def rockbig(): b = Build(); [rock(b, tint('stone', *(A(.95, .93, .90) * k)), c, r, s, f, 34, .2) for c, r, s, f, k in (((0, 0, 0), .95, 11, .78, .9), ((1.0, 0, .35), .55, 12, .8, 1.), ((-.7, 0, .7), .38, 13, .7, .82), ((.35, 0, .95), .24, 14, .7, 1.0), ((1.45, 0, -.25), .22, 15, .7, .9))]; return b
@model
def cairn(): b = Build(); g = R_(95); [rock(b, shade_('stone', g.uniform(.7, 1.05)), ((.55 - .5 * (i / 26)) * np.sin(i * 2.4) * (1 if i < 24 else 0), .035 * i, (.55 - .5 * (i / 26)) * np.cos(i * 2.4) * (1 if i < 24 else 0)), .27 - .006 * i, 40 + i, .6, 14, .1) for i in range(26)]; return b
@model
def beams():
    """Roof timbers brought down by fire."""
    b = Build(); g = R_(97); [bar(b, 'char', p, q, w, w * .9, .16, 4, .012, seed=i) for i, (p, q, w) in enumerate((((-1.4, .10, .1), (1.3, .12, -.25), .19), ((-.9, .28, -.6), (.9, .10, .75), .17), ((.2, .08, -1.1), (.55, .55, .9), .15), ((-1.1, .06, .8), (-.2, .07, 1.3), .12)))]; [block(b, 'char', (g.normal(0, .7), 0, g.normal(0, .6)), (g.uniform(.05, .16), .05, .06), g.uniform(0, 3), .01, .2, i) for i in range(14)]; return b

# ---------------------------------------------------------------- hearth, water, craft
@model
def oven():
    """A clay bread oven, half sunk, soot at its mouth."""
    b = Build(); spun(b, tint('daub', .95, .82, .70), [(.62, -.02), (.60, .10), (.50, .40), (.38, .70), (.30, .80), (.27, .815), (.245, .80), (.28, .66), (.36, .3)], 18, wob=.03, seed=3); spun(b, 'char', [(.36, .31), (.001, .28)], 12); g = R_(5); heap(b, .5, .12, 4, lambda b, g, c, tip, i: block(b, 'char', c, (g.uniform(.04, .12), .04, .05), g.uniform(0, 3), .008, .2, i, tip), 10, base=tint('earth', .55, .54, .54)); put(b, 2, t=(.85, 0, .25)); return b
@model
def quern(): b = Build(); m = tint('stone', .72, .72, .74); spun(b, m, [(.001, 0), (.27, 0), (.285, .02), (.285, .09), (.27, .105), (.001, .11)], 18, wob=.01); spun(b, m, [(.04, .20), (.05, .112), (.255, .112), (.265, .125), (.26, .20), (.24, .22), (.07, .225), (.04, .20)], 18, wob=.01, seed=2, c=(.01, 0, 0)); pole(b, 'timber', [(.20, .20, 0), (.205, .42, .01)], .016, 6); return b
@model
def millstones():
    b = Build(); m = tint('stone', .80, .79, .77); w = lambda c, R_m, s: (spun(b, m, [(.10, 0), (.60, 0), (.63, .025), (.63, .155), (.60, .18), (.13, .165), (.10, .14), (.10, 0)], 26, wob=.004, seed=s, smooth=32.), put(b, len(b.parts) - 1, R_m, c)); w((0, 0, 0), np.eye(3), 1); w((.06, .182, .03), rot(.4), 2); w((1.12, .60, -.18), rot(.35) @ rot(0, 0, 1.36), 3); return b
@model
def well():
    """A stone kerb worn by ropes, two forked posts, a windlass, the bucket on the edge."""
    b = Build(); g = R_(101)
    for r in range(3):
        for i in range(13): a = (i + .5 * (r % 2)) / 13 * 6.283; block(b, tint('stone', *(A(1., .96, .9) * g.uniform(.78, 1.05))), (.86 * np.sin(a), r * .235, .86 * np.cos(a)), (.40, .23, .30 + (.04 if r == 2 else 0)), a, .02, .05, int(g.integers(1 << 20)))
    spun(b, tint('stone', .4, .39, .36), [(.72, .70), (.72, -.3)], 16, smooth=60.); spun(b, 'wetness', [(.72, -.05), (.001, -.05)], 12)
    for s in (-1, 1): pole(b, 'bark', [(s * 1.08, -.1, 0), (s * 1.06, .9, .01), (s * 1.02, 1.72, 0)], [.075, .066, .058], 8); [pole(b, 'bark', [(s * 1.02, 1.68, 0), (s * 1.01, 1.88, q * .10)], [.045, .028], 6) for q in (-1, 1)]
    pole(b, tint('timber', 1., .92, .85), [(-1.25, 1.80, 0), (1.45, 1.80, 0)], .045, 8); t = np.linspace(0, 6.283 * 7, 57); rope(b, np.stack([-.16 + .32 * t / t[-1], 1.80 + .058 * np.cos(t), .058 * np.sin(t)], 1), .013, n=5); rope(b, [(.16, 1.80, .058), (.17, 1.3, .20), (.2, .98, .52), (.22, .82, .80)], .012); [pole(b, 'timber', [(1.42, 1.80, 0), (1.42, 1.80 + .30 * np.cos(a), .30 * np.sin(a))], .018, 6) for a in (.5, 2.07, 3.64, 5.21)]; i = len(b.parts); [b.parts.append(p) for p in bucket().parts]; put(b, i, rot(.4), (.24, .705, .88)); return b
@model
def waterskin():
    """A goatskin swinging from three poles."""
    b = Build(); [pole(b, 'bark', [(1.5 * .62 * np.sin(a), 0, 1.5 * .62 * np.cos(a)), (-.05 * np.sin(a), 1.75, -.05 * np.cos(a)), (-.14 * np.sin(a), 1.92, -.14 * np.cos(a))], [.030, .026, .02], 6) for a in (.3, 2.4, 4.5)]; lashing(b, (0, 1.72, 0), (0, 1, 0), .062, 4); m = tint('hide', .30, .19, .12); P = [(-.42, 1.18, 0), (-.36, 1.13, 0), (-.24, 1.0, 0), (0, .92, 0), (.24, .98, 0), (.38, 1.12, 0), (.46, 1.24, 0)]; pole(b, m, P, [.03, .08, .155, .185, .16, .08, .025], 10); [pole(b, m, [(x, .95, z * .10), (x * 1.1, .80, z * .20)], [.045, .015], 6) for x in (-.2, .2) for z in (-1, 1)]; [rope(b, [(x, 1.14, 0), (x * .5, 1.45, 0), (0, 1.70, 0)], .008) for x in (-.37, .39)]; return b
@model
def campfire():
    """Stones, burnt ends, a cauldron on three irons."""
    b = Build(); g = R_(111); [rock(b, shade_('stone', g.uniform(.5, .8)), (.46 * np.sin(a), 0, .46 * np.cos(a)), g.uniform(.10, .14), 60 + i, .8, 14) for i, a in enumerate(np.arange(10) * .628)]; [pole(b, 'char', [(.42 * np.sin(a), .05, .42 * np.cos(a)), (0.02 * np.sin(a), .12, .02 * np.cos(a))], [.045, .03], 6) for a in (.2, 1.4, 2.7, 4.0, 5.2)]; spun(b, tint('earth', .4, .39, .4), [(.42, .01), (.2, .05), (.001, .06)], 12); [pole(b, 'iron', [(.62 * np.sin(a), 0, .62 * np.cos(a)), (0, 1.30, 0)], .011, 5) for a in (.3, 2.4, 4.5)]; [pole(b, 'iron', [(0, 1.27, 0), (0, .72, 0)], .006, 4)]; spun(b, tint('beaten', .10, .085, .075), [(.001, .30), (.13, .32), (.22, .42), (.235, .54), (.21, .62), (.225, .65), (.20, .645), (.19, .60), (.001, .55)], 14); t = np.linspace(0, 3.1416, 9); pole(b, 'iron', np.stack([.215 * np.cos(t), .62 + .12 * np.sin(t), 0 * t], 1), .007, 4); return b
@model
def strawheap():
    """Chopped straw tipped out of a cart, slid down and trodden at the edge."""
    b = Build(); a = np.linspace(0, 6.283, 31); P = []
    for k, h in ((1.30, -.03), (1.16, .05), (1.0, .17), (.84, .40), (.66, .62), (.46, .80), (.24, .90), (.001, .93)): q = np.stack([k * np.sin(a), np.full(31, h), k * np.cos(a)], 1); w = fbm(q, 1.6, 4, 3); q[:, 0] *= 1 + .45 * w; q[:, 2] *= 1 + .45 * w; q[:, 1] += (.30 * fbm(q, 2.6, 4, 5)) * min(1, h * 4 + .1); q[-1] = q[0]; P.append(q)
    b.sheet(tint('straw', 1.05, 1., .92), P, smooth=70., flip=False); blades_(b, 170, 1.05, .30, .010, 114, 1.6, (1.5, 1.2, .7), (1.8, 1.5, .95), (0, .02, 0))
    g = R_(115)
    for i in range(190): t, r = g.uniform(0, 6.283), g.uniform(.05, 1.02); q = A(r * np.sin(t), .93 - .86 * r ** 1.5, r * np.cos(t)); e = unit(A(g.normal() + np.sin(t) * .7, g.normal(0, .35) + .10, g.normal() + np.cos(t) * .7)); L = g.uniform(.16, .42); s_ = unit(np.cross(e, A(0, 1, 0))) * .009; b.add(f'blade|{round(g.uniform(1.3, 1.9), 1)},{round(g.uniform(1.1, 1.5), 1)},.8', [q - e * L * .3 - s_, q - e * L * .3 + s_, q + e * L + s_, q + e * L - s_], [(0, 1, 2), (0, 2, 3)], np.array([(0, 0), (.01, 0), (.01, L), (0, L)])[np.array([(0, 1, 2), (0, 2, 3)])], smooth=60.)
    return b
@model
def loom():
    """A standing loom with a rug half made. 1.9 m wide, leaning on a wall at z = 0."""
    b = Build(); L = .28; [bar(b, tint('timber', .85, .72, .62), (s * .95, 0, L + .12), (s * .95, 2.15, .10), .09, .08, seed=3 + s) for s in (-1, 1)]; [pole(b, tint('timber', .8, .68, .58), [(-1.1, y, z), (1.1, y, z)], .05, 8) for y, z in ((.32, .37), (1.98, .14))]; zz = lambda y: .37 - (y - .32) / 1.66 * .23 + .055; sheet2(b, 'stripes', np.array([[(x, y, zz(y)) for x in np.linspace(-.8, .8, 5)] for y in (.34, .7, 1.08)]), np.array([[(x, y) for x in np.linspace(-.8, .8, 5)] for y in (.34, .7, 1.08)])); [b.add('cloth||t', [(x - .004, 1.08, zz(1.08)), (x + .004, 1.08, zz(1.08)), (x + .004, 1.98, zz(1.98)), (x - .004, 1.98, zz(1.98))], [(0, 1, 2), (0, 2, 3)], np.array([(0, 0), (.01, 0), (.01, .9), (0, .9)])[np.array([(0, 1, 2), (0, 2, 3)])]) for x in np.linspace(-.79, .79, 46)]; pole(b, tint('timber', 1.1, 1., .9), [(-.98, 1.30, zz(1.3) + .03), (.98, 1.31, zz(1.3) + .03)], .018, 6); heap_(b, .16, .02, [tint('cloth', .7, .10, .08), tint('cloth', .18, .2, .42), tint('cloth', 1.2, .8, .3)], 7, .055, 3); put(b, len(b.parts) - 7, t=(.5, .03, .75)); return b
@model
def washing():
    """A line between two posts, with somebody's cloth on it. 4.4 m."""
    b = Build(); [pole(b, 'bark', [(x, -.1, 0), (x + .02, 1.1, 0), (x * 1.01, 2.2, 0)], [.05, .044, .036], 7) for x in (-2.2, 2.2)]; Y = lambda x: 2.08 - .22 * (1 - (x / 2.2) ** 2); rope(b, [(x, Y(x), 0) for x in np.linspace(-2.2, 2.2, 13)], .009)
    for x0, x1, h, m, s in ((-1.75, -.65, 1.15, tint('cloth', 1.25, 1.2, 1.1), 1), (-.5, .45, .85, tint('cloth', .62, .20, .13), 2), (.62, 1.75, 1.25, 'stripes', 3)):
        u, v = np.linspace(0, 1, 13), np.linspace(-.16, 1, 9); U, V = np.meshgrid(u, v); X = x0 + (x1 - x0) * U; f = np.abs(V); Yy = Y(X) + .012 - h * f; Z = np.where(V < 0, -.012, .012) + .045 * f * np.sin(U * 15 + s) + .06 * f * np.sin(U * 5 + s * 2) + .05 * f; sheet2(b, m, np.stack([X, Yy, Z], -1), np.stack([V * h, X], -1) if m == 'stripes' else np.stack([X, V * h], -1))
    return b

# ---------------------------------------------------------------- war
@model
def armsrack():
    """Spears in a rack with their butts on a rail, shields hung on it. Leans on a wall at z = 0; 2.6 m."""
    b = Build(); g = R_(121); [bar(b, tint('timber', .8, .74, .68), (x, 0, z), (x, h, z * .7), .075, .075, seed=int(x * 7 + z * 50)) for x in (-1.25, 1.25) for z, h in ((.10, 1.62), (.52, .5))]; [bar(b, tint('timber', .85, .78, .7), (x, .26, .08), (x, .26, .54), .06, .06) for x in (-1.25, 1.25)]; [bar(b, 'timber', (-1.36, y, z), (1.36, y, z), .055, .07, seed=int(y * 9)) for y, z in ((1.50, .12), (.12, .46), (.42, .40))]
    for i in range(8):
        x = -1.08 + i * .30 + g.normal(0, .02); L = g.uniform(2.05, 2.35); p, q = A(x, .155, .46), A(x + g.normal(0, .03), 1.53, .175); d = (q - p) / np.linalg.norm(q - p); e = p + d * L; pole(b, tint('timber', 1.15, 1., .85), [p, (p + e) / 2, e], [.0145, .0145, .012], 6); s = np.cross(d, A(0, 0, 1)); s /= np.linalg.norm(s); u = np.cross(s, d); V = [e - d * .06 + r * (np.cos(a) * s + np.sin(a) * u) for r in (.016,) for a in np.arange(4) * 1.5708] + [e + d * .12 + s * .028, e + d * .12 + u * .007, e + d * .12 - s * .028, e + d * .12 - u * .007, e + d * .36]; V = np.array(V); F = np.array([f for k in range(4) for f in ((k, (k + 1) % 4, 4 + (k + 1) % 4), (k, 4 + (k + 1) % 4, 4 + k), (4 + k, 4 + (k + 1) % 4, 8))]); b.add(tint('beaten', .5, .5, .5), V, F, V[F][..., :2], smooth=20.)
    return b
def shield_(b, m, r=.42, boss=True, bite=0, seed=1):
    n = 24; t = np.linspace(0, 6.283, n + 1); g = R_(seed); k = np.ones(n + 1); 
    if bite: j = g.uniform(0, 6.28); k = 1 - .45 * np.clip(1 - np.abs((t - j + 3.14) % 6.283 - 3.14) / .5, 0, 1) - .05 * (np.sin(t * 9) > .6) * (np.abs((t - j + 3.14) % 6.283 - 3.14) < .9); k[-1] = k[0]
    row = lambda R, y: np.stack([R * k * np.sin(t), np.full_like(t, y), R * k * np.cos(t)], 1); P = np.array([row(.001, .055), row(r * .3, .050), row(r * .7, .032), row(r * .97, .006), row(r, .0), row(r * .97, -.010), row(r * .7, .015), row(.001, .040)]); b.sheet(m, P, np.stack([p[:, [0, 2]] + .3 for p in P]), smooth=45., flip=True); rim = row(r * 1.0, -.002)[:-1]; pole(b, tint('hide', .35, .22, .14), rim, .011, 5, close=True); spun(b, tint('beaten', .42, .40, .37), [(.105, .042), (.10, .055), (.075, .062), (.066, .10), (.035, .122), (.001, .126)], 12) if boss else None
SH = [tint('planks', .85, .22, .16), tint('planks', .30, .36, .62), tint('planks', .95, .72, .35), tint('hide', .45, .30, .20)]
@model
def shields():
    """Three let fall, one of them split."""
    b = Build(); shield_(b, SH[0], .43, bite=0, seed=2); put(b, 0, rot(.3, .05, .05), (0, .045, 0)); i = len(b.parts); shield_(b, SH[1], .41, bite=1, seed=4); put(b, i, rot(1.1, 3.05, .0), (.95, .055, .4)); i = len(b.parts); shield_(b, SH[2], .42, seed=5); put(b, i, rot(-.4, .30, .10), (.28, .15, .46)); return b
@model
def shield_wall(): b = Build(); shield_(b, SH[1], .43, seed=2); put(b, 0, rot(0, 1.24, 0), (0, .42, .16)); i = len(b.parts); shield_(b, SH[0], .43, seed=3); put(b, i, rot(.15, 1.16, 0), (.72, .42, .20)); return b      # leaning on a wall at z = 0
@model
def helm():
    """A helmet that rolled, and what was with it."""
    b = Build(); m = tint('beaten', .40, .37, .33); spun(b, m, [(.125, 0), (.122, .06), (.105, .14), (.065, .205), (.02, .24), (.001, .245)], 14, wob=.02); spun(b, tint('beaten', .05, .045, .04), [(.001, .22), (.06, .19), (.10, .13), (.117, .06), (.12, .0)], 14, wob=.02); t = np.linspace(0, 6.283, 15)[:-1]; pole(b, tint('beaten', .62, .42, .2), np.stack([.125 * np.sin(t), t * 0 + .008, .125 * np.cos(t)], 1), .010, 5, close=True); put(b, 0, rot(.7, 1.25, .2), (0, .125, 0)); pole(b, 'timber', [(.25, .02, -.3), (.5, .02, .35)], .014, 6); pole(b, 'timber', [(.45, .02, -.1), (.95, .05, -.25)], .014, 6); return b
@model
def gabion():
    """A basket as high as a man's chest, filled with earth: cover for the men at the engines."""
    b = Build(); spun(b, tint('wicker', .9, .85, .8), [(.50, -.03), (.53, .1), (.55, .6), (.53, 1.12)], 20, wob=.03, seed=3); t = np.linspace(0, 6.283, 21)[:-1]; [pole(b, 'bark', [(.545 * np.sin(a), .9, .545 * np.cos(a)), (.55 * np.sin(a), 1.25 + .06 * np.sin(a * 5), .55 * np.cos(a))], [.020, .014], 5) for a in np.arange(12) * .5236]; spun(b, 'earth', [(.52, 1.08), (.38, 1.15), (.001, 1.22)], 16, wob=.05); return b
@model
def mantlet():
    """A wicker screen on a frame, hides nailed over it, arrows in it."""
    b = Build(); u, v = np.linspace(-1, 1, 9), np.linspace(0, 1, 7); U, V = np.meshgrid(u, v); X, Y, Z = U * 1.0, .15 + V * 1.95, .28 * V + .16 * (1 - U ** 2); P = np.stack([X, Y, Z], -1); sheet2(b, 'wicker', P, np.stack([X, Y], -1)); sheet2(b, tint('hide', .42, .27, .17), P[2:, 1:6] + A(0, .04, .03) + .012 * np.sin(np.arange(5) * 2.1)[None, :, None], np.stack([X, Y], -1)[2:, 1:6]); [pole(b, 'bark', [(s * .8, .0, .1), (s * .8, 2.2, .42)], .04, 7) for s in (-1, 1)]; [pole(b, 'bark', [(s * .8, 1.6, .28), (s * .85, .02, -.95)], .036, 7) for s in (-1, 1)]; pole(b, 'bark', [(-1.05, .22, .06), (1.05, .22, .06)], .04, 7); g = R_(7)
    for i in range(9): c = A(g.uniform(-.8, .8), g.uniform(.6, 1.9), .42); d = unit(A(g.normal(0, .15), g.uniform(.1, .5), 1)); pole(b, tint('timber', 1.3, 1.15, .95), [c - d * .08, c + d * .52], .005, 4, False); [b.add('blade|1.6,1.5,1.4', [c + d * .50, c + d * .36, c + d * .38 + o, c + d * .52 + o], [(0, 1, 2), (0, 2, 3)], np.array([(0, 0), (.1, 0), (.1, .03), (0, .03)])[np.array([(0, 1, 2), (0, 2, 3)])]) for o in (A(0, .028, 0), A(.024, -.014, 0), A(-.024, -.014, 0))]
    return b
@model
def balls():
    """Stones cut round for the engines."""
    b = Build(); g = R_(131); L = [(x * .42 + (z % 2) * .0, 0, z * .42) for x in range(-1, 2) for z in range(-1, 2)] + [(x * .42 + .21, 1, z * .42 + .21) for x in (-1, 0) for z in (-1, 0)] + [(0, 2, 0), (1.0, 0, .75), (-.95, 0, .9)]
    for i, (x, k, z) in enumerate(L): r = .205 * g.uniform(.93, 1.02); q = np.linspace(-1.45, 1.45, 8); spun(b, tint('stone', *(A(1., .97, .92) * g.uniform(.75, 1.02))), [(r * np.cos(a), r + r * np.sin(a)) for a in q], 11, c=(x, k * .295, z), wob=.02, seed=i, smooth=60.)
    return b
@model
def saddles():
    """Two saddles on a trestle, their cloths under them."""
    b = Build(); pole(b, 'timber', [(-1.0, .92, 0), (1.0, .92, 0)], .05, 8); [pole(b, 'bark', [(x, 0, z * .42), (x * .95, .98, -z * .04)], .032, 6) for x in (-.9, .9) for z in (-1, 1)]
    for x, m in ((-.45, 'stripes'), (.42, tint('cloth', .5, .13, .10))): a = np.linspace(-1.9, 1.9, 13); u = np.linspace(-1, 1, 7); sheet2(b, m, np.array([[(x + q * .33, .93 + .10 * np.cos(np.clip(k, -1.57, 1.57)) - np.clip(abs(k) - 1.2, 0, 1) * .55, .13 * np.sin(np.clip(k, -1.57, 1.57)) + np.sign(k) * np.clip(abs(k) - 1.2, 0, 1) * .16) for q in u] for k in a]), np.array([[(k * .2, q * .33) for q in u] for k in a])); s = tint('hide', .34, .20, .12); b.sheet(s, np.array([[(x + q * .25, 1.055 + .13 * abs(q) ** 2.6 * (1.25 if q > 0 else 1) - .11 * abs(k) ** 1.6, k * .17) for q in u] for k in np.linspace(-1.5, 1.5, 9)]), smooth=70., flip=False); pole(b, s, [(x + .27, 1.03, -.16), (x + .28, 1.20, -.08), (x + .285, 1.24, 0), (x + .28, 1.20, .08), (x + .27, 1.03, .16)], .024, 6)
    return b
@model
def bones():
    """What the desert keeps of a camel."""
    b = Build(); m = tint('stone', 1.55, 1.48, 1.3); t = np.linspace(0, 1, 9)
    [spun(b, m, [(.001, -.05), (.05, -.04), (.055, 0), (.05, .04), (.001, .05)], 6, c=(-.9 + i * .125, .06 + .02 * np.sin(i), .06 * np.sin(i * .5)), smooth=60.) for i in range(15)]
    for i in range(7):
        for s in (-1, 1):
            if (i, s) in ((2, 1), (5, -1)): continue
            pole(b, m, [(-.55 + i * .15 + .05 * k, .05 + .46 * np.sin(k * 2.6) * (1 - .05 * abs(i - 3)), .06 * np.sin((4 + i) * .5) + s * (.05 + .30 * np.sin(k * 1.9))) for k in t], [.013] * 7 + [.009, .006], 5, False)
    hull(b, m, [(1.15, .02, .1), (1.2, .20, .02), (1.2, .20, .18), (1.62, .03, .02), (1.62, .03, .16), (1.62, .10, .09), (1.32, .22, .10), (1.05, .12, .1), (1.2, .02, .20), (1.2, .02, -.02)], 40.); pole(b, m, [(-1.2, .03, .4), (-.75, .035, .62)], [.035, .03], 7); pole(b, m, [(.3, .03, .7), (.72, .03, .55)], [.03, .034], 7); return b
@model
def oars():
    b = Build(); g = R_(141)
    for i in range(5): x = -.35 + i * .17; p, q = A(x, .04 + .03 * (i % 2), -1.7 + g.uniform(-.2, .2)), A(x + g.normal(0, .12), .05 + .035 * (i % 2), 1.35); pole(b, tint('timber', 1.05, .95, .85), [p, q], [.026, .024], 6); d = unit(q - p); plank(b, tint('timber', .9, .82, .74), q - d * .1, q + d * .75, .16, .025, seed=i, ch=.3)
    return b
@model
def net():
    """Fishing net dried on poles, floats along its head."""
    b = Build(); [pole(b, 'bark', [(x, -.1, 0), (x, 1.55, .02)], [.045, .036], 6) for x in (-1.7, 0, 1.7)]; Y = lambda x: 1.46 - .16 * np.abs(np.sin(x / 1.7 * np.pi)); xs = np.linspace(-1.7, 1.7, 19); rope(b, [(x, Y(x), .03) for x in xs], .010); dz = lambda x, k: .03 + .10 * k * np.sin(x * 4) + .16 * k; [rope(b, [(x + s * (.55 * k), Y(x + s * .55 * k) - 1.15 * k * (1 - .10 * np.sin(x * 3)), dz(x, k)) for k in np.linspace(0, 1, 5) if abs(x + s * .55 * k) <= 1.72], .0045, tint('rope', .55, .5, .45), 3) for x in np.linspace(-2.1, 2.1, 33) for s in (-1, 1) if len([1 for k in np.linspace(0, 1, 5) if abs(x + s * .55 * k) <= 1.72]) > 1 and False]
    for i, x in enumerate(np.linspace(-1.68, 1.68, 38)):
        for s in (-1, 1): Q = [(x + s * .5 * k, Y(np.clip(x + s * .5 * k, -1.7, 1.7)) - 1.15 * k, dz(x, k)) for k in np.linspace(0, 1, 5)]; Q = [q for q in Q if abs(q[0]) < 1.72]; (b.sheet(tint('blade', .8, .7, .55), np.array([[A(*q) - A(.0035, 0, 0), A(*q) + A(.0035, 0, 0)] for q in Q]), smooth=60.) if len(Q) > 1 else None)
    [spun(b, tint('timber', 1.2, .9, .6), [(.001, -.05), (.035, -.03), (.04, 0), (.035, .03), (.001, .05)], 7, c=(x, Y(x) + .0, .03)) for x in np.linspace(-1.5, 1.5, 9)]; return b
@model
def torch():
    """An iron basket on a pole, for the watch."""
    b = Build(); pole(b, 'bark', [(0, -.1, 0), (.01, 1.0, 0), (0, 2.0, 0)], [.042, .036, .032], 7); [pole(b, 'iron', [(.03 * np.sin(a), 1.95, .03 * np.cos(a)), (.12 * np.sin(a), 2.08, .12 * np.cos(a)), (.15 * np.sin(a), 2.34, .15 * np.cos(a))], .007, 4) for a in np.arange(6) * 1.047]; t = np.linspace(0, 6.283, 13)[:-1]; [pole(b, 'iron', np.stack([r * np.sin(t), t * 0 + y, r * np.cos(t)], 1), .008, 4, close=True) for r, y in ((.12, 2.08), (.15, 2.32))]; [pole(b, 'char', [(-.10 * np.sin(a), 2.12, -.10 * np.cos(a)), (.10 * np.sin(a), 2.33, .10 * np.cos(a))], .025, 5) for a in (.4, 1.6, 2.7)]; return b

# ---------------------------------------------------------------- the rich man's house
GILT, SILVER = tint('beaten', .78, .50, .19), tint('beaten', .72, .70, .66)
def ewer(b, at, k=1., m=None): i = len(b.parts); m = m or SILVER; spun(b, m, [(.001, 0), (.05, 0), (.045, .02), (.022, .045), (.03, .06), (.075, .11), (.085, .16), (.065, .215), (.028, .26), (.024, .31), (.036, .335), (.03, .335), (.001, .30)], 12); pole(b, m, [(0, .30, -.02), (0, .33, -.08), (0, .27, -.115), (0, .18, -.10), (0, .14, -.07)], .007, 5); pole(b, m, [(0, .32, .02), (0, .345, .06), (0, .335, .085)], [.016, .011, .008], 5); put(b, i, k=k, t=at)
def dish(b, at, r=.16, m=None): spun(b, m or SILVER, [(.001, .012), (r * .45, .0), (r * .5, .012), (r * .85, .022), (r, .040), (r * .98, .044), (r * .80, .030), (.001, .020)], 16, c=at)
@model
def table():
    """A low table on lion feet, laid: a tall ewer, a dish of pomegranates, cups, bread."""
    b = Build(); g = R_(301); W, D = 1.25, .70; [plank(b, tint('timber', .62, .42, .34), (-W / 2, .37, -D / 2 + D * (i + .5) / 3), (W / 2, .37, -D / 2 + D * (i + .5) / 3), D / 3 * .99, .035, seed=i) for i in range(3)]; bar(b, GILT, (-W / 2, .345, D / 2 + .005), (W / 2, .345, D / 2 + .005), .012, .05); bar(b, GILT, (-W / 2, .345, -D / 2 - .005), (W / 2, .345, -D / 2 - .005), .012, .05)
    [pole(b, tint('timber', .62, .42, .34), [(x * .97, .35, z * .95), (x * 1.0, .24, z), (x * .93, .12, z * .92), (x * 1.0, .03, z * 1.02), (x * 1.05, .0, z * 1.08)], [.045, .036, .024, .030, .036], 8) for x in (-W / 2 + .1, W / 2 - .1) for z in (-D / 2 + .09, D / 2 - .09)]
    y = .39; ewer(b, (-.42, y, -.12), 1.05); dish(b, (.02, y, .02), .20, GILT); [spun(b, tint('daub', 1.15, .32, .20), [(.001, -.042), (.030, -.030), (.042, .0), (.030, .030), (.008, .042), (.012, .054), (.001, .046)], 8, c=(.02 + .09 * np.sin(q) * (i > 0), y + .064 + .05 * (i == 0), .02 + .09 * np.cos(q) * (i > 0))) for i, q in enumerate(np.arange(6) * 1.257)]; [spun(b, SILVER, [(.001, 0), (.022, 0), (.026, .02), (.040, .045), (.044, .06), (.040, .06), (.001, .03)], 10, c=(x, y, z)) for x, z in ((-.18, .20), (.32, .18), (.40, -.10))]; [spun(b, tint('daub', 1.3, 1.0, .66), [(.001, 0), (.10, .0), (.115, .012), (.10, .026), (.001, .030)], 12, c=(.38 - .02 * i, y + .026 * i, -.20 + .02 * i), wob=.05, seed=i) for i in range(2)]; return b
@model
def lampstand():
    """Tall bronze stand with a shallow lamp, three feet like a beast's."""
    b = Build(); m = tint('beaten', .56, .36, .15); spun(b, m, [(.03, .16), (.055, .19), (.03, .23), (.02, .30), (.028, .52), (.045, .54), (.028, .56), (.018, .64), (.024, 1.02), (.045, 1.05), (.022, 1.08), (.03, 1.18), (.10, 1.24), (.17, 1.27), (.175, 1.29), (.10, 1.27), (.001, 1.26)], 12); [pole(b, m, [(.02 * np.sin(a), .18, .02 * np.cos(a)), (.10 * np.sin(a), .17, .10 * np.cos(a)), (.17 * np.sin(a), .07, .17 * np.cos(a)), (.20 * np.sin(a), .0, .20 * np.cos(a)), (.25 * np.sin(a), .006, .25 * np.cos(a))], [.022, .022, .016, .020, .012], 6) for a in np.arange(3) * 2.094]; [pole(b, m, [(.06 * np.sin(a), 1.285, .06 * np.cos(a)), (.17 * np.sin(a), 1.30, .17 * np.cos(a)), (.205 * np.sin(a), 1.315, .205 * np.cos(a))], [.03, .022, .012], 6) for a in np.arange(4) * 1.571]; return b
@model
def gifts():
    """Tribute nobody has put away: plate, ewers, a strongbox with its lid up, a fallen heap of coin."""
    b = Build(); g = R_(303); chest_ = MODELS['chest']().parts; b.parts += [p for p in chest_ if p[1][:, 1].min() < .60]; y = .02; W, D = 1.05, .56; i = len(b.parts); [plank(b, shade_('timber', .85), (-W / 2 - .03, .0, D * (k_ + .5) / 4), (W / 2 + .03, .0, D * (k_ + .5) / 4), D / 4 * 1.03, .04, seed=20 + k_) for k_ in range(4)]; put(b, i, rot(0, -1.95, 0), (0, .60, -D / 2 - .015)); spun(b, GILT, [(.001, .10), (.18, .07), (.30, .03), (.40, -.04)], 14, c=(-.05, .56, 0), wob=.12)
    [dish(b, (x, .60 + .03 * k_, z), .17, (SILVER, GILT)[k_ % 2]) for k_, (x, z) in enumerate(((.18, .02), (.22, -.03), (.15, .05)))]; ewer(b, (-.30, .60, -.02), 1.1, GILT); ewer(b, (.75, 0, .30), 1.3); i = len(b.parts); dish(b, (0, 0, 0), .26); put(b, i, rot(-.3, 1.25, 0), (.32, .25, .50)); ewer(b, (.98, 0, .02), .95, GILT)
    for k_ in range(28): a = g.uniform(0, 6.283); r = abs(g.normal(0, .20)); x, z = -.35 + r * np.sin(a), .62 + r * np.cos(a) * .7; h = max(0, .10 - r * .34); t = np.arange(7) * .898; c = A(x, h + .004, z); n = unit(A(g.normal(0, .5), 1, g.normal(0, .5))) if h > 0 else A(0, 1, 0); e = unit(np.cross(n, A(1, 0, .1))); f_ = np.cross(n, e); b.add((GILT, SILVER)[k_ % 5 == 0], c + .017 * (np.cos(t)[:, None] * e + np.sin(t)[:, None] * f_), [(0, q + 1, q) if (np.cross(e, f_) @ n) < 0 else (0, q, q + 1) for q in range(1, 6)], np.zeros((5, 3, 2)) + .1 * np.array([(0, 0), (.1, 0), (0, .1)]), smooth=20.)
    spun(b, GILT, [(.16, .0), (.12, .035), (.05, .075), (.001, .085)], 12, c=(-.35, .0, .62), wob=.15); return b
@model
def cushions():
    """Bolsters and flat cushions thrown down round a felt."""
    b = Build(); [cushion(b, tint(m, *c), (x, y, z), w, h, d, t) for m, c, x, y, z, w, h, d, t in (('stripes', (1, 1, 1), -.55, 0, -.35, .95, .30, .36, .1), ('cloth', (.60, .14, .10), .50, 0, -.40, .85, .28, .36, -.15), ('cloth', (.20, .24, .44), .05, .0, .20, .62, .16, .58, .4), ('cloth', (.86, .60, .22), .72, 0, .12, .55, .15, .52, -.3), ('stripes', (.7, .8, 1.1), -.62, .0, .25, .58, .16, .55, .2))]; return b
@model
def harp():
    """The upright harp carved at Taq-e Bostan, stood against a cushion."""
    b = Build(); m = tint('timber', .55, .34, .24); pole(b, m, [(0, .10, .30), (0, .30, .36), (0, .60, .36), (0, .90, .26), (0, 1.12, .10), (0, 1.22, -.06)], [.035, .055, .065, .060, .045, .02], 9); bar(b, m, (0, .16, .34), (0, .12, -.42), .04); pole(b, GILT, [(0, 1.22, -.06), (0, 1.28, -.10), (0, 1.27, -.15)], [.022, .026, .012], 6); [pole(b, tint('blade', 1.6, 1.5, 1.2), [(0, .15 + 0, -.38 + .055 * i), (0, 1.12 - .052 * i - .002 * i * i, .06 + .022 * i)], .0025, 3, cap=False) for i in range(12)]; put(b, 0, rot(0, -.10, .12), (0, .02, 0)); return b
@model
def planter():
    """A great jar with a rose in it."""
    b = Build(); g = R_(307); spun(b, tint('clay', .95, .9, .85), [(.001, 0), (.17, 0), (.18, .03), (.26, .18), (.31, .36), (.30, .46), (.27, .50), (.30, .54), (.31, .57), (.27, .565), (.25, .52), (.001, .50)], 18); pole(b, 'bark', [(0, .48, 0), (.02, .7, .01), (0, .95, 0)], [.022, .016, .010], 6, False)
    for i in range(10): a = i * 2.4; q = A(np.sin(a), 0, np.cos(a)); pole(b, 'bark', [(0, .68 + .02 * i, 0), q * .16 + A(0, .86 + .02 * i, 0), q * .30 + A(0, .95 + .015 * i, 0)], [.009, .007, .004], 4, False)
    for i in range(150): d = unit(g.normal(0, 1, 3)); c = A(0, 1.02, 0) + d * A(.38, .34, .38) * g.uniform(.65, 1.05); n = unit(d + g.normal(0, .5, 3) + A(0, .4, 0)); e = unit(np.cross(n, g.normal(0, 1, 3))); f_ = np.cross(n, e); w_ = g.uniform(.035, .06); red = i % 7 == 0; b.add('blade|1.5,.18,.16' if red else 'blade|.34,.48,.18' if i % 3 else 'blade|.46,.60,.24', [c - e * w_, c - e * w_ * .1 + f_ * w_ * .62, c + e * w_ * 1.1, c - e * w_ * .1 - f_ * w_ * .62], [(0, 1, 2), (0, 2, 3)], np.array([(0, 0), (.02, .02), (.05, 0), (.02, -.02)])[np.array([(0, 1, 2), (0, 2, 3)])] + .1, smooth=20.)
    return b

# ---------------------------------------------------------------- growing
@model
def tuft(): b = Build(); blades_(b, 22, .10, .30, .010, 201, .7, (.42, .55, .20), (.62, .66, .30)); return b
@model
def tuft2(): b = Build(); blades_(b, 22, .13, .42, .009, 203, .8, (1.0, .82, .42), (1.35, 1.15, .65)); return b
@model
def weed():
    """Mallow and goosefoot at the foot of a wall: small leaves on many stalks."""
    b = Build(); g = R_(205)
    for i in range(30):
        a = i * 2.4; r = .02 + .20 * np.sqrt(g.random()); h = g.uniform(.05, .26) * (1.15 - r * 2.2); c = A(r * np.sin(a), h, r * np.cos(a)); s = g.uniform(.016, .034); n = unit(A(.7 * np.sin(a) + g.normal(0, .3), 1, .7 * np.cos(a) + g.normal(0, .3))); e = unit(np.cross(n, A(np.cos(a), 0, -np.sin(a)))); f = np.cross(n, e); V = np.array([c - e * s * 1.2, c - e * s * .2 + f * s * .8, c + e * s * 1.4, c - e * s * .2 - f * s * .8]); F = np.array([(0, 1, 2), (0, 2, 3)]); F = F[:, ::-1] if np.cross(V[1] - V[0], V[2] - V[0]) @ n < 0 else F; k = round(g.uniform(.4, .8), 1); b.add(f'blade|{k},{round(k * 1.25, 1)},{round(k * .5, 1)}', V, F, V[F][..., [0, 2]], smooth=70.)
        if i % 3 == 0: w = A(np.cos(a), 0, -np.sin(a)) * .0025; b.add('blade|.6,.6,.3', [w * -1, w, c], [(0, 1, 2)], np.array([[(0, 0), (.01, 0), (.01, .2)]]))
    return b
@model
def roots():
    """The foot of a tree: roots that lift the ground, 1.6 m across."""
    b = Build(); g = R_(207)
    for i in range(8): a = i * .785 + g.normal(0, .16); L = g.uniform(.6, 1.15); t = np.linspace(0, 1, 6); sw = g.normal(0, .35); P = [A(np.sin(a + sw * k), 0, np.cos(a + sw * k)) * (.10 + L * k) + A(0, .24 * (1 - k) ** 2.2 - .035 * k + .012 * np.sin(k * 9 + i), 0) for k in t]; pole(b, 'bark', P, [.085, .072, .058, .044, .03, .012], 7, False, seed=i)
    return b

@model
def ram():
    """The shed that the ram hangs in: four wheels under a frame of squared timber, a steep roof of planks with raw hides nailed over it, and wet mud on the hides. It points toward -z; the beam is another model, for it swings."""
    b = Build(); g = R_(301); T = lambda k: tint('timber', .9 * k, .85 * k, .8 * k)
    for s in (-1, 1):
        bar(b, T(.8), (s * 1.0, .62, -2.45), (s * 1.0, .62, 2.45), .17, .20, seg=4, wob=.004, seed=3 + s); [bar(b, T(.95), (s * 1.0, .70, z), (s * .98, 2.05, z), .13, seed=int(z * 7)) for z in (-2.2, -.75, .75, 2.2)]; bar(b, T(.9), (s * 1.0, 2.08, -2.55), (s * 1.0, 2.08, 2.55), .13, seg=4, wob=.004, seed=6 + s)
        [bar(b, T(1.), (s * 1.42, 1.62, z), (0, 3.18, z), .10, seed=int(z * 5) + 30) for z in (-2.45, -1.25, 0., 1.25, 2.45)]; [bar(b, T(.8), (s * .98, .78, z), (s * .98, 1.95, z + 1.2 * s), .08, seed=int(z * 3) + 40) for z in (-.7, .5)]
        for i in range(8): v = (i + .5) / 8; x, y = s * (1.44 - 1.42 * v), 1.66 + 1.56 * v; plank(b, shade_('timber', g.uniform(.65, .95)), (x, y, -2.62 - g.uniform(0, .10)), (x, y, 2.62 + g.uniform(0, .10)), .245, .035, roll=-s * .832, seed=60 + i)
        for j in range(4):                                                    # hides, overlapping, hair side in
            u = np.linspace(-.74, .74, 6) + (-1.95 + 1.3 * j); v = np.linspace(-.13, 1.0, 7); U, V = np.meshgrid(u, v); w = .06 + .018 * np.sin(U * 7 + j) + .02 * np.sin(V * 9 + j * 2) + .012 * (j % 2); X = s * (1.44 - 1.42 * V + w * .74); Y = 1.66 + 1.56 * V + w * .68; edge = np.where(V < -.05, g.normal(0, .05, U.shape), 0); sheet2(b, tint('hide', *(A(.50, .33, .22) * g.uniform(.7, 1.15))), np.stack([X, Y + edge, U], -1), np.stack([U, V * 2], -1))
        [spoke_wheel(b, (s * 1.18, .40, z), .40, 0, seed=8 + int(z)) for z in (-1.55, 1.55)]
    for z in (-2.2, 0., 2.2): bar(b, T(.85), (-1.05, 2.12, z), (1.05, 2.12, z), .13, seed=int(z) + 70)
    for z in (-1.55, 1.55): bar(b, T(.6), (-1.3, .40, z), (1.3, .40, z), .10, seed=int(z) + 80)
    bar(b, T(.8), (0, 3.20, -2.62), (0, 3.20, 2.62), .12, seg=4, seed=90); [pole(b, tint('timber', 1.3, 1.15, .95), [A(x, y, z), A(x, y, z) + unit(A(g.normal(0, .3), .8, -g.uniform(.4, 1))) * .52], .005, 4, False) for x, y, z in ((.8, 2.4, -1.7), (-.5, 2.75, -2.1), (-1.0, 2.2, .4), (.4, 2.85, .9), (1.1, 2.05, -.6))]; return b
@model
def beam():
    """A whole ash tree on ropes, with a head of iron like a real ram's, because somebody thought that it would help."""
    b = Build(); pole(b, tint('bark', .8, .74, .68), [(0, 1.18, 2.9), (0, 1.2, 1.4), (0, 1.19, 0), (0, 1.2, -1.6), (0, 1.2, -3.1)], [.17, .185, .19, .20, .21], 12, seed=4); [spun(b, 'iron', [(.215, -.05), (.235, -.03), (.235, .03), (.215, .05)], 12, bend=lambda P, t, p, z=z: np.stack([P[..., 0], 1.2 + P[..., 2], z - P[..., 1]], -1)) for z in (-2.2, -2.75, -3.05)]
    spun(b, 'iron', [(.24, 0), (.235, .28), (.19, .50), (.13, .60), (.0, .63)], 14, bend=lambda P, t, p: np.stack([P[..., 0] * .9, 1.2 + P[..., 2], -3.05 - P[..., 1]], -1))
    for s in (-1, 1): a = np.linspace(0, 5.2, 16); r = .20 - .022 * a; pole(b, tint('iron', .85, .85, .85), np.stack([s * (.20 + .030 * a), 1.24 + r * np.sin(a + .6), -3.24 + r * np.cos(a + .6)], 1), .075 - .011 * a, 7)
    for z in (-1.7, 1.7): [rope(b, [(0, .99, z), (s * .20, 1.16, z), (s * .13, 1.6, z), (0, 2.1, z)], .022) for s in (-1, 1)]
    for z in (-.9, .2, 1.1, 2.2): bar(b, tint('timber', 1.1, 1., .9), (-.62, 1.2, z), (.62, 1.2, z), .055, seed=int(z * 7)); 
    return b
@model
def leaf():
    """Half of a town gate, hinged at x = 0 and reaching to x = 2.33: oak, iron straps, more nails than are needed. It has been struck before."""
    b = Build(); g = R_(303); n = 9; w = 2.33 / n; top = lambda x: 3.36 + 2.33 * np.sqrt(max(0., 1 - ((2.35 - x) / 2.35) ** 2))
    for i in range(n): x = (i + .5) * w; plank(b, shade_('timber', g.uniform(.55, .85)), (x, .04, 0), (x, top(x) - .03, 0), w - .008, .11, roll=np.pi / 2, seed=i)
    for y in (.45, 1.75, 3.05, 4.2): L = 2.28 if y < 3.4 else 2.28; x0 = 0 if y < 3.4 else .55; [bar(b, 'iron', (x0, y, s * .065), (L, y, s * .065), .13, .02, seed=int(y * 9)) for s in (-1, 1)]; [spun(b, 'iron', [(.045, 0), (.036, .018), (.0, .034)], 7, bend=lambda P, t, p, x=x, y=y: np.stack([x + P[..., 0], y + P[..., 2], .075 + P[..., 1]], -1)) for x in np.arange(x0 + .14, L, .26)]
    [bar(b, tint('timber', .5, .46, .42), (.1, y, -.12), (2.25, y, -.12), .2, .12, seed=int(y * 3)) for y in (.9, 2.5)]; return b
@model
def scaler():
    """A ladder for a wall nine metres high. Its foot is at nought, its head ten metres up and 3.3 toward -z."""
    b = Build(); g = R_(304); f, h = A(0, 0, 0), A(0, 9.95, -3.3)
    for s in (-1, 1): p = f + A(s * .29, 0, 0); q = h + A(s * .23, 0, 0); pole(b, tint('timber', .9, .85, .8), [p + (q - p) * t + A(s * .03 * np.sin(t * 9), 0, .10 * np.sin(np.pi * t)) for t in np.linspace(0, 1, 7)], np.linspace(.055, .038, 7), 7)
    for i in range(30): t = .025 + .0328 * i; c = f + (h - f) * t + A(0, 0, .10 * np.sin(np.pi * t)); w = .29 - .06 * t + .06; pole(b, tint('timber', 1.1, 1., .9), [c - A(w, .012 * g.normal(), 0), c + A(w, .012 * g.normal(), 0)], .021, 6); [lashing(b, c + A(s * (.29 - .06 * t), 0, 0), h - f, .055, 2, .013) for s in (-1, 1)] if i % 5 == 0 else None
    return b
def plain_(n):
    def f():
        global FAR
        FAR = True
        try: return MODELS[n]()
        finally: FAR = False
    return f
for n_ in ('cart', 'cart_wreck', 'well', 'sacks', 'sack', 'shields', 'logs', 'ladder', 'jar', 'jar2', 'beams', 'campfire', 'armsrack', 'balls', 'gabion', 'heap_stone', 'heap_stone2', 'rocks', 'rocks2', 'chest', 'saddles', 'wheel', 'stakes', 'bones', 'basket', 'coil', 'mantlet', 'drums', 'cairn'): MODELS[n_ + '~'] = plain_(n_)
def pack():
    """Writes every model to one file."""
    import mesh as M
    pk = M.Pack(); pk.meta = dict(layers=NAMES, lay=LNAMES, models={}); tot = 0
    for name, f in MODELS.items(): q = solid(f()); tot += len(q.f); pk.meta['models'][name] = store(pk, q); print(name, len(q.f), len(q.v), end=' | ', flush=True)
    print('\n', len(MODELS), 'models', tot, 'triangles', pk.save('p_kit') // 1024, 'KB')
def solid(b):
    """One mesh for the whole thing: place, bend of the light, place in the picture, and per point a tint and which picture. What is seen from both sides comes last."""
    import mesh as M
    mats, Mt, P, N, U, D, I = finish(b); info = [(m.split('|') + ['', ''])[:3] for m in mats]; lay = np.array([NAMES.index(i[0]) for i in info]); tn = np.array([[float(v) for v in i[1].split(',')] if i[1] else [1, 1, 1] for i in info]); thin = np.array([bool(i[2]) or i[0] in THIN for i in info]); sp = np.array([LAYER[i[0]] for i in info]); o = np.argsort(thin[Mt], kind='stable'); Mt, P, N, U = Mt[o], P[o], N[o], U[o]; cut = int((~thin[Mt]).sum()); U = U / sp[Mt][:, None, None]; col = np.round(np.concatenate([np.clip(tn[Mt], 0, 2) * 127, lay[Mt][:, None]], 1)); row = np.concatenate([P.reshape(-1, 3), N.reshape(-1, 3), U.reshape(-1, 2), np.repeat(col, 3, 0), np.repeat(thin[Mt], 3)[:, None]], 1); _, at, inv = np.unique(np.round(row, 4), axis=0, return_index=True, return_inverse=True); k = np.argsort(row[at][:, 12], kind='stable'); back = np.empty_like(k); back[k] = np.arange(len(k)); at = at[k]; inv = back[inv.ravel()]
    q = M.Mesh.__new__(M.Mesh); r = row[at]; q.v, q.n, q.uv, q.f = r[:, :3], r[:, 3:6], r[:, 6:8], inv.reshape(-1, 3); q.tangents(); q.col = r[:, 8:12].astype('u1'); q.cut = cut; q.vcut = int((r[:, 12] < .5).sum()); return q
def store(pk, q): return pk.mesh(q, col=pk.array(q.col), cut=int(q.cut), vcut=q.vcut)
if __name__ == '__main__': pack()
