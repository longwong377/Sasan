"""Hard things sculpted in clay: helmets, masks, belts, boots."""
import numpy as np
from sdf import Clay, rot
import man, mesh as M, rigging as R
from noise import noise, fbm, step, mix, ridge
from shell import snap_mid, trim, weld, largest, upright, Field, smin, smax, st_

def mx(*a):
    from functools import reduce; return reduce(np.maximum, a)
def mn(*a):
    from functools import reduce; return reduce(np.minimum, a)
GOLD, SILVER, IRON, BRONZE = (np.array(c) for c in ((.83, .56, .22), (.72, .70, .67), (.42, .41, .40), (.55, .36, .17)))
class Box:
    """A plain half grid (x >= 0)."""
    def __init__(s, X, Y, Z, st): s.st = st; s.X, s.Y, s.Z = np.arange(0, X, st), np.arange(*Y, st), np.arange(*Z, st); s.x, s.y, s.z = np.meshgrid(s.X, s.Y, s.Z, indexing='ij', sparse=True)
    def clay(s, *fns, pad=.05):
        c = Clay(s.X, s.Y, s.Z, pad)
        for f in fns: f(c)
        return c.d
    def seg(s, a, b, ra, rb=None):
        rb = ra if rb is None else rb; a, b = np.array(a), np.array(b); d = b - a; q = [s.x - a[0], s.y - a[1], s.z - a[2]]; t = np.clip(sum(v * e for v, e in zip(q, d)) / (d @ d), 0, 1); return np.sqrt(sum((v - e * t) ** 2 for v, e in zip(q, d))) - (ra + (rb - ra) * t)

class Dome:
    """Helmet bowl: r(y) times an oval."""
    def __init__(s, rx=.0985, rz=.1165, y0=1.672, h=.150, zc=.006, p=1.9, q=1.45): s.rx, s.rz, s.y0, s.h, s.zc, s.p, s.q = rx, rz, y0, h, zc, p, q
    def prof(s, y): t = np.clip((y - s.y0) / s.h, -.35, 1); return np.where(t > 0, (1 - np.abs(t) ** s.p) ** (1 / s.q), 1 - .12 * t * t)
    def d(s, x, y, z):
        r = np.sqrt((x / s.rx) ** 2 + ((z - s.zc) / s.rz) ** 2); f = (r - s.prof(y)) * (s.rx + s.rz) / 2; e = 1e-3; g = (s.prof(y + e) - s.prof(y - e)) / (2 * e) * (s.rx + s.rz) / 2; f = f / np.sqrt(1 + np.minimum(g * g, 30)); return np.maximum(f, (y - s.y0 - s.h) * .7)

def build(B, d, clip, tris, name, size, paint, label=None, weights='head', parts=1, thick=None, density=None, mirror=True, q=86, keep=None):
    F = Field(B, d.astype(np.float32)); v, f = F.surface()
    if clip is not None: v, f = trim(v, f, clip(v))
    v, f = largest(v, f, parts); v, f = M.decimate(v, f, tris, None if keep is None else keep(v)); v, f = snap_mid(v, f, B.st * 3.5)
    l = (label or (lambda v, f: np.where(v[f].mean(1)[:, 2] < .006, 0, 1)))(v, f); uv = M.unwrap(v, f, l, density); m = M.Mesh(v, f, uv, F.normal(v, B.st)); e = m.v[:, 0] == 0; m.n[e, 0] = 0; m.n /= np.maximum(np.linalg.norm(m.n, axis=1, keepdims=True), 1e-9); m.tangents()
    W, H = (size, size) if np.isscalar(size) else size; r, c, p, n, t, w = M.texels(m, W, H); p0 = p.copy(); p0[:, 0] = np.abs(p0[:, 0]); h = F.normal(p0, B.st * .8); h = np.where((h * n).sum(1, keepdims=True) < .1, n, h)
    ao = np.clip(1 - np.clip(sum((g - F.sample(p0 + n * g)) / g * k for g, k in ((.003, .35), (.008, .35), (.02, .3))), 0, 1), 0, 1); s = paint(p0, h, ao); h = s.get('normal', h); b = np.cross(n, t) * w[:, None]; K = np.zeros((H, W), bool); K[r, c] = True
    im = lambda x: M.dilate(np.stack([(lambda I: (I.__setitem__((r, c), x[:, i]), I)[1])(np.zeros((H, W), np.float32)) for i in range(3)], -1), K); z = np.zeros(len(r))
    M.save_image(name + '_c', im(M.to_srgb(s['color'])), q); M.save_image(name + '_n', im(np.stack([(h * t).sum(1) * .5 + .5, (h * b).sum(1) * .5 + .5, ao], 1)), 88); M.save_image(name + '_m', im(np.stack([s['metal'], s['rough'], z], 1)), 82)
    m = m.mirrored() if mirror else m
    if isinstance(weights, str): j = np.zeros((len(m.v), 4), np.uint8); j[:, 0] = R.ID[weights]; k = np.zeros((len(m.v), 4), np.uint8); k[:, 0] = 255
    else: j, k = R.top4(weights(m.v))
    m.j, m.k = j, k; print(name, len(m.f), 'triangles', flush=True); return m

def bump(p, n, fn, e=.0007):
    """Bend normals by a small height function (metres)."""
    t1 = np.cross(n, np.array([.31, .9, .22])); t1 /= np.maximum(np.linalg.norm(t1, axis=1, keepdims=True), 1e-9); t2 = np.cross(n, t1); g1 = (fn(p + t1 * e) - fn(p - t1 * e)) / (2 * e); g2 = (fn(p + t2 * e) - fn(p - t2 * e)) / (2 * e); h = n - t1 * g1[:, None] - t2 * g2[:, None]; return h / np.linalg.norm(h, axis=1, keepdims=True)
def worn(c, p, ao, amount=1.0, dark=(.05, .035, .025)):
    d = np.clip((1 - ao) * 1.1 - .12 + .35 * fbm(p, 60, 3, 3), 0, 1) * amount; return mix(c * (1 + .16 * fbm(p, 45, 3, 4) + .06 * fbm(p, 300, 2, 6))[:, None], np.array(dark), np.clip(d, 0, .92))
def feather(u, v, w=.0165, h=.018):
    """Height of a field of small feathers; u across, v up (metres)."""
    best = np.full(len(u), -1.)
    for k in (0, 1):
        j = np.floor(v / h) + k; x = u / w + .5 * (j % 2); fx = (x - np.floor(x) - .5) * w; fy = (j * h + h * .35 - v); d = np.hypot(fx, np.minimum(fy, 0) * 1.0) - w * .53; z = .0011 * (1 - np.exp(np.minimum(d, 0) / .0010)) - .012 * np.maximum(fy, 0) * 1 + .00035 * np.exp(-(fx / .0006) ** 2) + .00016 * np.cos((np.abs(fx) + fy * .7) * 4200); best = np.maximum(best, np.where(d < 0, z - .02 * np.maximum(fy, 0), -1))
    return np.where(best < -.5, 0, best)

def spangenhelm(B, D, style='persian'):
    x, y, z = B.x, B.y, B.z; f = D.d(x, y, z); zc = D.zc; ph = np.clip((y - D.y0) / D.h, 0, 1); front = st_(-.055, -.085, z)
    w = .0205 - .009 * ph + .024 * np.exp(-((y - D.y0 - .012) / .016) ** 2); arc = np.arctan2(x / D.rx, np.abs(z - zc) / D.rz) * (D.rx + D.rz) / 2 * np.maximum(D.prof(y), .15); arcs = np.arctan2(np.abs(z - zc) / D.rz, x / D.rx) * (D.rx + D.rz) / 2 * np.maximum(D.prof(y), .15)
    band = np.minimum(np.abs(arc) - w, np.abs(arcs) - w); top = np.sqrt(x * x + (z - zc) ** 2) - .030; edge = 1.668 + .0105 * np.exp(-((x - .034) / .017) ** 2) * front - .014 * (1 - front) * st_(-.06, .02, z); rim = np.where(y - edge < .021, -1, 1) * np.minimum(np.abs(y - edge - .021), .01)
    raised = np.minimum(np.minimum(band, rim), top); d = f - .0022 * st_(.0012, -.0012, raised) - .0016 * st_(.0010, -.0010, rim) - .0014 * st_(.001, -.001, top)
    # rivets along the bands and pearls around the rim
    th = np.arctan2(x / D.rx, -(z - zc) / D.rz); pearls = np.sqrt(((((th * 34 / np.pi) % 1) - .5) * np.pi / 34 * .107) ** 2 + (y - edge - .0125) ** 2 + (np.maximum(f, 0) * 0) ** 2) - .0036; d = np.minimum(d, np.maximum(f - .0062, pearls * .9))
    n = 7
    for i in range(n):
        yy = D.y0 + .034 + i * .0165
        for A in (arc, arcs): ww = .0205 - .009 * np.clip((yy - D.y0) / D.h, 0, 1) - .0048; d = np.minimum(d, np.maximum(f - .0052, np.sqrt((np.abs(A) - ww) ** 2 + ((y - yy) * 1.12) ** 2) - .0030))
    # brows, nose guard, finial
    brow = np.minimum(B.seg((.010, 1.6705, -.114), (.034, 1.6835, -.1045), .0042), B.seg((.034, 1.6835, -.1045), (.066, 1.6735, -.078), .0042, .0026)); d = smin(d, brow, .003)
    nose = mx(np.abs(x) - (.0085 + .012 * np.maximum(1.668 - y, 0)), np.abs(z + .1195 + (1.668 - y) * .10) - .0022, 1.6235 - y, y - 1.690); d = smin(d, nose, .003)
    d = smin(d, B.seg((0, D.y0 + D.h - .006, zc), (0, D.y0 + D.h + .012, zc), .0075, .0045), .006); d = np.minimum(d, np.sqrt(x * x + (y - D.y0 - D.h - .018) ** 2 + (z - zc) ** 2) - .0085)
    inner = D.d(x, y, z) + .0035; d = np.maximum(d, -inner); keepn = mx(np.abs(x) - .012, 1.6235 - y, z + .10); d = np.maximum(d, np.minimum(edge - y, keepn)); s = dict(band=raised, rim=rim, nose=nose, brow=brow, top=top)
    return d, s

def helmet_paint(B, S, plates=SILVER, bands=GOLD, pattern=True):
    F = {k: Field(B, np.broadcast_to(v, (len(B.X), len(B.Y), len(B.Z))).astype(np.float32)) for k, v in S.items()}
    def f(p, n, ao):
        g = np.minimum.reduce([F['band'].sample(p), F['rim'].sample(p), F['top'].sample(p), F['nose'].sample(p) - .001, F['brow'].sample(p) - .001]); gold = step(.0006, -.0006, g); a = np.arctan2(p[:, 0], -p[:, 2]); c = mix(np.repeat(plates[None], len(p), 0), np.repeat(bands[None], len(p), 0), gold); pt = (1 - gold) * (1 if pattern else 0)
        h = bump(p, n, lambda q: feather(np.arctan2(q[:, 0], -q[:, 2]) * .085 * np.clip(1.25 - (q[:, 1] - 1.68) / .17, .25, 1.2), q[:, 1]) * pt + .00004 * fbm(q, 900, 2, 5)); hv = feather(a * .085 * np.clip(1.25 - (p[:, 1] - 1.68) / .17, .25, 1.2), p[:, 1]); c = c * (1 - .5 * pt * step(.0007, .0001, hv))[:, None]
        scr = step(.88, .98, ridge(p, (70, 300, 70), 1, 8)); return dict(color=worn(c, p, ao), normal=h, metal=np.clip(1 - (1 - ao) * .4, 0, 1), rough=np.clip(.27 + .12 * fbm(p, 50, 3, 9) + .35 * (1 - ao) + .10 * scr + .05 * (1 - gold), .12, 1))
    return f

def simple_paint(color, metal=1.0, rough=.35, detail=None, dirt=1.0, zone=None):
    """zone: list of (function p -> 0..1, colour, metal, rough) painted over the base."""
    def f(p, n, ao):
        c = np.repeat(np.array(color, float)[None], len(p), 0); m = np.full(len(p), float(metal)); r = np.full(len(p), float(rough))
        for g, col, me, ro in (zone or []): w = np.clip(g(p), 0, 1); c = mix(c, np.array(col, float), w); m = m * (1 - w) + me * w; r = r * (1 - w) + ro * w
        h = bump(p, n, detail) if detail else n; return dict(color=worn(c, p, ao, dirt), normal=h, metal=m, rough=np.clip(r + .10 * fbm(p, 60, 3, 9) + .3 * (1 - ao), .1, 1))
    return f

def mask(B):
    """An iron face: the wearer's own features, hammered smooth, with slits for the eyes."""
    c = B.clay(man.head); from scipy.ndimage import gaussian_filter as G; x, y, z = B.x, B.y, B.z; d = G(c, 1.6 / (B.st * 1000) * 1.5) - .0125
    # stylised brows, moustache, beard locks
    d = smin(d, B.seg((.006, 1.671, -.1075), (.034, 1.684, -.101), .0052, .0045), .004); d = smin(d, B.seg((.034, 1.684, -.101), (.064, 1.672, -.075), .0045, .0022), .004)
    for i in range(3): d = smin(d, B.seg((.006, 1.5965 - i * .0035, -.1135), (.036, 1.5885 - i * .0045, -.099), .0042, .0036), .0025); d = smin(d, B.seg((.036, 1.5885 - i * .0045, -.099), (.050, 1.598 - i * .005, -.080), .0036, .0014), .0025)
    a = np.arctan2(x, -(z + .01)); d = d - .0022 * st_(1.565, 1.545, y) * np.cos(a * 26 + np.sin(y * 300) * .6) * st_(-.03, -.06, z)
    eye = np.sqrt(((x - .032) / .0165) ** 2 + ((y - 1.6545 + .06 * (x - .032)) / .0052) ** 2) - 1; d = np.maximum(d, -np.maximum(eye * .005, z + .06)); mouth = mx(np.abs(y - 1.5785) - .0016, x - .022, z + .07); d = np.maximum(d, -mouth); d = np.maximum(d, -(np.sqrt((x - .0065) ** 2 + (y - 1.6035) ** 2) - .0028))
    d = np.maximum(d, -(G(c, 1.6 / (B.st * 1000) * 1.5) - .0095)); return d, lambda v: mx(v[:, 1] - 1.690 - .1 * v[:, 2] * 0, 1.522 - v[:, 1] + .25 * v[:, 2] + .02, v[:, 2] - .002)

def cheeks(B, D):
    """Hinged cheek plates, open face."""
    x, y, z = B.x, B.y, B.z; h = B.clay(man.head); d = np.abs(h - .014) - .0014; zf = -.052 - .012 * np.sin((1.65 - y) * 38); return np.maximum(d, mx(y - 1.655, 1.558 - y + .8 * np.abs(z + .018), zf - z, z - .022)), None

def cap(D_, B, segs=0):
    pass
def lamellar_helm(B, D):
    """Tall steppe helmet of narrow laced plates, with a plume tube."""
    x, y, z = B.x, B.y, B.z; f = D.d(x, y, z); a = np.arctan2(x / D.rx, -(z - D.zc) / D.rz); n = 11; u = (a * n / np.pi) % 1; k = np.maximum(D.prof(y), .05); ph = np.clip((y - D.y0) / D.h, 0, 1)
    d = f - (.0010 + .0026 * u * st_(0, .1, u)) * st_(.97, .85, ph) - .002 * st_(.0012, -.0012, np.abs(y - D.y0 - .010) - .010) - .003 * st_(.001, -.001, np.sqrt(x * x + (z - D.zc) ** 2) - .022)
    lace = mx(np.abs(((y - D.y0) / .021) % 1 - .5) * .021 - .0022, (np.abs(u - .10) - .09) * k * D.rx * np.pi / n * 1.0); d = np.minimum(d, np.maximum(f - .0040, lace)); d = smin(d, B.seg((0, D.y0 + D.h - .008, D.zc), (0, D.y0 + D.h + .040, D.zc), .0065, .0050), .006); d = np.maximum(d, -(f + .0035)); d = np.maximum(d, D.y0 - .012 - .016 * st_(-.05, .03, z) - y); return d, lace
