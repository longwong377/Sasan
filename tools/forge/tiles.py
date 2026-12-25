"""Repeating surfaces: mail, lamellae, scales, laminated bands, silk, linen, leather, hair.
Each is a height map first; colour, metal and roughness follow from it. All wrap around."""
import sys
import numpy as np
from scipy.ndimage import gaussian_filter as G
import mesh as M

def nz(n, cells, seed, octaves=4):
    """Smooth noise that wraps, n pixels wide."""
    r = np.random.default_rng(seed); o = np.zeros((n, n)); a = 1; t = 0
    for i in range(octaves):
        c = cells * 2 ** i
        if c > n: break
        g = r.random((c, c)) * 2 - 1; x = np.arange(n) / n * c; i0 = np.floor(x).astype(int); f = x - i0; f = f * f * (3 - 2 * f); A = g[i0 % c][:, i0 % c]; B = g[i0 % c][:, (i0 + 1) % c]; C = g[(i0 + 1) % c][:, i0 % c]; D = g[(i0 + 1) % c][:, (i0 + 1) % c]
        o += a * ((A * (1 - f) + B * f).T * (1 - f) + (C * (1 - f) + D * f).T * f).T; t += a; a *= .5
    return o / t
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def save(name, h, mm, color, metal=None, rough=None, ao=None, q=84):
    """h: height in mm; mm: size of the tile in mm."""
    n = h.shape[0]; px = mm / n; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px); l = np.sqrt(gx ** 2 + gy ** 2 + 1)
    if ao is None: ao = np.clip(1 - sum(np.clip(G(h, s, mode='wrap') - h, 0, None) for s in (n / 128, n / 40)) / (h.max() - h.min() + 1e-6) * 2.2, .12, 1)
    k = M.save_image(f't_{name}_n', np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, ao], -1), 88) + M.save_image(f't_{name}_c', color, q, True)
    if metal is not None: k += M.save_image(f't_{name}_m', np.stack([metal, rough, np.zeros_like(metal)], -1), 80)
    print(name, k // 1024, 'KB')
rgb = lambda *c: np.array(c, float)
def tint(shape, c): return np.broadcast_to(np.array(c, float), shape + (3,)).copy()
def lerp(a, b, t): return a * (1 - t[..., None]) + b * t[..., None]

def mail(n=1024, cols=10, rows=24):
    """Four in one: every ring goes through two above and two below. Rows lean by turns up and down, so that each pair of rings passes over once and under once. Round wire a millimetre thick, every other row riveted."""
    mm = 96.; q = 2; N = n * q; px = mm / N; sx, sy = mm / cols, mm / rows; R0, r = sx * .425, sx * .072; h = np.full((N, N), -4.); lum = np.zeros((N, N)); g = np.random.default_rng(12); w = int((R0 + r) * 1.15 / px) + 2
    for j in range(rows):
        for i in range(cols):
            cx, cy = (i + .5 * (j % 2) + .25 + g.normal(0, .018)) * sx, (j + .5 + g.normal(0, .03)) * sy; a, b = int(round(cy / px)), int(round(cx / px)); iy, ix = np.arange(a - w, a + w + 1), np.arange(b - w, b + w + 1); dy, dx = np.meshgrid(iy * px - cy, ix * px - cx, indexing='ij')
            e = 1 + g.normal(0, .03); rr = np.hypot(dx * e, dy / e); t = r * r - (rr - R0) ** 2; lean = (.40 if j % 2 else -.40) * (1 + g.normal(0, .08)); z = np.sqrt(np.maximum(t, 0)) + dy * lean + dx * g.normal(0, .05); ok = t > 0
            if j % 2:                                              # the lap is hammered flat, with the head of the rivet standing on it
                k = g.normal(1.57, .30); lx, ly = R0 * np.cos(k), R0 * np.sin(k); d = np.hypot(dx - lx, dy - ly); lap = (np.hypot((dx - lx) * -np.sin(k) + (dy - ly) * np.cos(k), 0) < r * 3) & (np.abs(rr - R0) < r * 1.35); z = np.where(lap, dy * lean + r * .8, z); ok |= lap; hd = d < r * .85; z = np.where(hd, dy * lean + r * .8 + np.sqrt(np.maximum((r * .85) ** 2 - d * d, 0)), z)
            Y, X = np.ix_(iy % N, ix % N); old = h[Y, X]; up = ok & (z > old); h[Y, X] = np.where(up, z, old); lum[Y, X] = np.where(up, g.uniform(.72, 1.18), lum[Y, X])
    gap = h < -3.5; base = np.where(gap, -1.9, h); f = lambda a: a.reshape(n, q, n, q).mean((1, 3)); h, gap, lum = f(base), f(gap * 1.), f(np.where(gap, 1, lum)); top = st(-.9, 1.5, h); w = nz(n, 6, 1); rust = st(.2, .6, nz(n, 5, 2)) * (1 - top)
    c = lerp(tint((n, n), (.22, .215, .21)), tint((n, n), (.60, .60, .60)), top) * (lum * (1 + .12 * w))[..., None]; c = lerp(c, tint((n, n), (.15, .085, .05)), rust * .35); c = lerp(c, tint((n, n), (.030, .027, .025)), gap)
    save('mail', G(h, .5, mode='wrap'), mm, c, .95 - .75 * gap, np.clip(.40 - .12 * top + .12 * rust + .05 * w + .5 * gap, .16, 1), np.clip(.40 + .60 * top, .2, 1) * (1 - gap) + .16 * gap)

def lamellar(n=1024, cols=8, rows=4):
    mm = 208.; px = mm / n; y, x = np.mgrid[0:n, 0:n] * px; W, H = mm / cols, mm / rows; h = np.full((n, n), -9.); lace = np.zeros((n, n)); idv = np.zeros((n, n)); r0 = np.random.default_rng(4); v = r0.random((rows, cols))
    for j in range(rows):                                       # rows stack like a wall: each lies over the one above it
        for i in range(cols):
            cx = (i + .5 + .5 * (j % 2) * 0) * W; dx = x - cx; dx -= np.round(dx / mm) * mm; dy = y - (j + .5) * H; dy -= np.round(dy / mm) * mm; w2 = W * .56; h2 = H * .64
            ex = np.abs(dx) - w2 + 5; ey = -dy - h2 + 11 + 3; q = np.hypot(np.maximum(ex, 0), np.maximum(np.abs(dy + 0) - h2 + 5, 0)); top = np.where(-dy > h2 - w2, np.hypot(dx, -dy - (h2 - w2)) - w2, np.maximum(np.abs(dx) - w2, dy - h2)); m = top < 0
            z = 1.5 * (1 - np.exp(np.minimum(top, 0) / 1.1)) + .052 * dx + .085 * (-dy) + .9 * (1 - (dx / w2) ** 2) + (v[j, i] - .5) * .35; b = m & (z > h); h = np.where(b, z, h); idv = np.where(b, v[j, i], idv); lace = np.where(b, 0, lace)
            for hx, hy in ((-4.4, 15.5), (4.4, 15.5), (0, 23.5)):
                t = np.maximum(np.abs(dx - hx) - 1.2, np.abs(-dy - (h2 - hy)) - 3.6); l = (t < 0) & m; h = np.where(l, h + 1.0 * np.sqrt(np.clip(1 - ((dx - hx) / 1.3) ** 2, 0, 1)), h); lace = np.where(l, 1, lace)
            u = -dy - (h2 - 31.5) + .7 * np.sin(dx * 2 * np.pi / (W / 2)); l = (np.abs(u) < 1.15) & m; h = np.where(l, h + .9 * np.sqrt(np.clip(1 - (u / 1.2) ** 2, 0, 1)), h); lace = np.where(l, 1, lace)
    w = nz(n, 5, 5); sc = st(.55, .85, nz(n, 40, 6, 2)) * .5; edge = np.clip(h - G(h, 5, mode='wrap'), 0, 1); c = tint((n, n), (.50, .49, .47)) * (.80 + .35 * idv + .15 * w)[..., None]; c = lerp(c, tint((n, n), (.78, .76, .72)), np.clip(edge * 1.1, 0, 1) * .7); c = lerp(c, tint((n, n), (.20, .10, .05)), st(.25, .7, nz(n, 7, 7)) * .30); c = lerp(c, tint((n, n), (.23, .030, .022)) * (1 + .5 * nz(n, 128, 8, 2))[..., None], lace)
    save('lamellar', G(h, .7, mode='wrap'), mm, c, 1 - lace, np.where(lace > 0, .82, np.clip(.34 + .10 * w + .12 * sc - .12 * edge, .16, 1)))

def scale(n=768, cols=8, rows=8):
    """Feather-like overlapping scales, the favourite Sasanian surface for hilts and helmets."""
    mm = 80.; px = mm / n; y, x = np.mgrid[0:n, 0:n] * px; W, H = mm / cols, mm / rows; h = np.full((n, n), -9.)
    for j in range(rows):
        for i in range(cols):
            cx = (i + .5 * (j % 2)) * W + W / 4; dx = x - cx; dx -= np.round(dx / mm) * mm; dy = y - (j + .5) * H; dy -= np.round(dy / mm) * mm; w2 = W * .53; h2 = H * 1.02; f = np.where(dy > h2 - w2 * 1.15, np.hypot(dx, (dy - (h2 - w2 * 1.15)) / 1.15) - w2, np.maximum(np.abs(dx) - w2, -dy - h2)); m = f < 0
            rib = .28 * np.exp(-(dx / .42) ** 2) + .10 * np.cos((np.abs(dx) * 1.0 + dy * .8) * 4.2) * st(.4, 1.2, np.abs(dx)); z = .55 * (1 - np.exp(np.minimum(f, 0) / .38)) + .10 * dy + rib * st(0, 1.2, -f) + .16 * np.exp(-((f + .55) / .22) ** 2); h = np.where(m & (z > h), z, h)
    w = nz(n, 6, 9); e = np.clip((h - G(h, 6, mode='wrap')) * 1.6, 0, 1); c = tint((n, n), (.72, .70, .66)) * (.62 + .5 * e + .12 * w)[..., None]; save('scale', G(h, .6, mode='wrap'), mm, c, np.ones((n, n)), np.clip(.36 - .10 * e + .08 * w, .15, 1))

def bands(n=768, rows=5):
    """Laminated limb guards: broad curved strips, riveted."""
    mm = 150.; px = mm / n; y, x = np.mgrid[0:n, 0:n] * px; H = mm / rows; j = np.floor(y / H); f = (y / H) % 1; h = 2.4 * f + .9 * np.sin(np.pi * f) - 1.6 * st(.955, .995, f) + .5 * np.exp(-((f - .90) / .025) ** 2); riv = np.hypot((x + (j % 2) * mm / 12) % (mm / 6) - mm / 12, (f - .17) * H); h = h + 1.3 * np.sqrt(np.clip(1 - (riv / 2.6) ** 2, 0, 1)); w = nz(n, 6, 12); dent = nz(n, 9, 13, 2) * .35
    e = np.exp(-((f - .90) / .03) ** 2); c = tint((n, n), (.52, .51, .49)) * (.86 + .22 * w)[..., None]; c = lerp(c, tint((n, n), (.76, .54, .22)), np.clip((riv < 2.7) * 1. + st(.86, .885, f) * (1 - st(.93, .955, f)), 0, 1)); c = lerp(c, tint((n, n), (.17, .085, .045)), st(.3, .75, nz(n, 7, 14)) * .35 * (1 - e)); save('bands', G(h + dent, 1.0, mode='wrap'), mm, c, np.ones((n, n)), np.clip(.33 + .13 * w + .10 * nz(n, 60, 15, 2), .16, 1))

def linen(n=512):
    mm = 24.; k = 32; y, x = np.mgrid[0:n, 0:n] / n; u, v = x * k, y * k; over = (np.floor(u) + np.floor(v)) % 2; a = np.sqrt(np.clip(1 - ((u % 1) * 2 - 1) ** 2, 0, 1)); b = np.sqrt(np.clip(1 - ((v % 1) * 2 - 1) ** 2, 0, 1)); h = np.where(over > 0, a * (.75 + .25 * np.sin(np.pi * (v % 1))), b * (.75 + .25 * np.sin(np.pi * (u % 1)))) * .30; h += .05 * nz(n, 64, 20, 3); c = tint((n, n), (.80, .79, .77)) * (.72 + .42 * h / h.max() + .10 * nz(n, 8, 21))[..., None]; save('linen', h, mm, c)

def leather(n=512):
    from noise import cells
    mm = 60.; y, x = np.mgrid[0:n, 0:n] / n; r = np.random.default_rng(3); P = r.random((900, 2)); from scipy.spatial import cKDTree as K; d, i = K(P, boxsize=1).query(np.stack([y.ravel(), x.ravel()], 1), 2); e = (d[:, 1] - d[:, 0]).reshape(n, n) * mm; h = .22 * st(0, .8, e) + .16 * nz(n, 10, 24); cr = st(.80, .97, 1 - np.abs(nz(n, 7, 25, 2))) * .20; h -= cr; w = nz(n, 5, 26); c = tint((n, n), (.60, .57, .54)) * (.72 + .30 * w + .55 * h)[..., None]; save('leather', h, mm, c, np.zeros((n, n)), np.clip(.56 + .15 * w + cr, .3, 1))

def quilt(n=512):
    mm = 160.; y, x = np.mgrid[0:n, 0:n] / n; f = (x * 5) % 1; h = 7 * np.abs(np.sin(np.pi * f)) ** .55 + .8 * nz(n, 8, 30) * np.abs(np.sin(np.pi * f)); s = np.exp(-((f - 0) / .03) ** 2) + np.exp(-((f - 1) / .03) ** 2); h -= s * (.5 + .5 * np.sign(np.sin(y * 2 * np.pi * 32))); c = tint((n, n), (.74, .72, .68)) * (.80 + .15 * nz(n, 6, 31) + .15 * nz(n, 64, 32, 2))[..., None]; save('quilt', h, mm, c)

def hair(n=512):
    r = np.random.default_rng(6); base = np.zeros((n, n)); y = np.arange(n) / n * 2 * np.pi
    for k in range(420):
        x0 = r.random() * n; w = r.uniform(1.2, 4.5); am = r.uniform(2, 12); p = r.random() * 7; g = r.uniform(.3, 1); xc = x0 + am * np.sin(y * r.integers(1, 4) + p) + 2 * np.sin(3 * y + p * 2); d = np.arange(n)[None] - xc[:, None]; d -= np.round(d / n) * n; base = np.maximum(base, g * np.clip(1 - (d / w) ** 2, 0, 1) ** .5)
    c = tint((n, n), (.50, .47, .45)) * (.25 + .95 * base)[..., None]; save('hair', base * 1.6, 60., c, np.zeros((n, n)), np.clip(.62 - .22 * base, 0, 1))
def roundel(n=1024):
    """Silk pattern: pearl roundels holding the senmurv of Sasanian art, a hound's head and paws, an eagle's wing, a peacock's tail. Red: main thread, green: second thread."""
    from scipy.ndimage import distance_transform_edt as edt
    from PIL import Image, ImageDraw
    y, x = np.mgrid[0:n, 0:n] / n * 2 - 1; y = -y; x, y = x * 1.04, y * 1.04; r = np.hypot(x, y); e = .0045; on = lambda d: np.clip(.5 - d / e, 0, 1)
    def spline(P, k=14, closed=False):
        P = np.array(P, float); Q = np.vstack([P[-1:], P, P[:2]]) if closed else np.vstack([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]]); t = np.linspace(0, 1, k, endpoint=False)[:, None]; o = []
        for a, b, c, d in zip(Q[:-3], Q[1:-2], Q[2:-1], Q[3:]): o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        return np.vstack(o + ([] if closed else [P[-1:]]))
    def shape(P, sharp=()):
        """Signed distance to a closed outline; points named in `sharp` stay corners."""
        L = len(P); runs = []; c = sorted(sharp)
        if c:
            for a, b in zip(c, c[1:] + [c[0] + L]): runs.append(spline([P[q % L] for q in range(a, b + 1)])[:-1])
            q = np.vstack(runs)
        else: q = spline(P, closed=True)
        k = 2; im = Image.new('L', (n * k, n * k)); ImageDraw.Draw(im).polygon([((X / 1.04 + 1) * n * k / 2, (1 - Y / 1.04) * n * k / 2) for X, Y in q], fill=255); m = np.asarray(im.resize((n, n), Image.BOX), float) / 255 > .5; u = 2.08 / n; return (edt(~m) - edt(m)) * u
    def limb(P, R, k=8):
        P = spline(P, k); R = np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(R)), R); d = np.full(x.shape, 9.)
        for a, b, ra, rb in zip(P[:-1], P[1:], R[:-1], R[1:]):
            v = b - a; t = np.clip(((x - a[0]) * v[0] + (y - a[1]) * v[1]) / (v @ v + 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - a[0] - v[0] * t, y - a[1] - v[1] * t) - ra - (rb - ra) * t)
        return d
    dot = lambda a, b, q: np.hypot(x - a, y - b) - q; ringed = lambda a, b, q, w: np.abs(np.hypot(x - a, y - b) - q) - w
    main = np.zeros((n, n)); solid = np.full((n, n), 9.)
    def lay(d, cut=None, gap=.017):
        nonlocal main, solid; main = main * (1 - on(d - gap)); f = on(d)
        if cut is not None: f = f * (1 - on(cut))
        main = np.maximum(main, f); solid = np.minimum(solid, d)
    # The tail, a peacock's: a paddle of feathers, each with its eye.
    T = [(.20, -.20), (.38, -.30), (.535, -.17), (.555, .06), (.46, .27), (.30, .40)]; tail = limb(T, [.06, .10, .125, .130, .105, .035]); c = spline(T, 10); cut = np.full((n, n), 9.)
    for q, s_ in ((15, .046), (25, .054), (34, .050), (42, .038)): a, b = c[q]; cut = np.minimum(cut, np.minimum(ringed(a, b, s_, .0075), dot(a, b, s_ * .42)))
    edge = np.abs(tail + .022) - .0045; cut = np.minimum(cut, edge); lay(tail, cut)
    # Far foreleg, then the body with its head, then the near foreleg.
    paw = lambda a, b: np.minimum.reduce([limb([(a + .02, b), (a - .055, b + .018)], [.026, .012]), limb([(a + .02, b - .01), (a - .060, b - .016)], [.026, .012]), limb([(a + .02, b - .02), (a - .046, b - .046)], [.024, .011])])
    lay(np.minimum(limb([(-.02, -.14), (-.12, -.33), (-.24, -.43), (-.36, -.42)], [.085, .056, .036, .032]), paw(-.37, -.425)))
    B = [(-.555, .330), (-.545, .375), (-.47, .395), (-.385, .435), (-.325, .475), (-.275, .640), (-.215, .480), (-.150, .380), (-.075, .230), (.03, .10), (.17, .00), (.29, -.12), (.27, -.27), (.13, -.31), (-.03, -.27), (-.19, -.20), (-.31, -.08), (-.345, .06), (-.31, .175), (-.345, .225), (-.44, .185), (-.520, .200), (-.525, .235), (-.42, .285)]
    body = shape(B, sharp=(0, 5, 21, 23)); mane = np.minimum.reduce([np.abs(np.hypot(x + .52 - .02 * k, y - .28) - (.235 + .042 * k)) - .0045 + 9 * ((y > .36) | (y < .02)) for k in range(3)]); flank = np.minimum.reduce([np.abs(limb([(.10, .02), (.17, -.12), (.12, -.25)], [.0, .0]) - .012 - .034 * k) - .0045 + 9 * (x < .05 + .02 * k) for k in range(2)])
    eye = np.minimum(np.maximum(dot(-.375, .372, .026), -dot(-.375, .372, .011)), limb([(-.44, .392), (-.385, .412), (-.33, .392)], [.004, .006, .004])); lay(body, np.minimum.reduce([mane, eye, flank, dot(-.525, .352, .009), limb([(-.265, .50), (-.272, .585)], [.012, .004])]))
    for k in range(3): lay(limb([(-.395 + .038 * k, .195 - .012 * k), (-.415 + .04 * k, .135 - .012 * k)], [.013, .004]), gap=.008) # the beard
    lay(np.minimum(limb([(-.20, -.02), (-.33, -.17), (-.44, -.235), (-.545, -.175)], [.095, .060, .038, .032]), paw(-.550, -.165)), np.abs(dot(-.215, -.035, .066)) - .0045)
    # The wing: five long feathers curling forward, a band of pearls, and the scroll at the shoulder.
    for i in range(6)[::-1]:
        a = i / 5; f = limb([(.02 + .16 * a, .07 - .06 * a), (.10 + .20 * a, .27 - .10 * a), (.10 + .27 * a, .47 - .15 * a), (.015 + .30 * a, .60 - .17 * a), (-.055 + .30 * a, .565 - .16 * a)], [.030, .037, .036, .029, .010]); quill = limb([(.03 + .16 * a, .10 - .06 * a), (.10 + .20 * a, .27 - .10 * a), (.10 + .27 * a, .46 - .15 * a)], [.0045, .005, .002]); lay(f, quill, .012)
    band = limb([(-.045, .135), (.06, .085), (.20, -.005)], [.040, .046, .036]); lay(band, np.minimum.reduce([dot(-.045 + .049 * k, .135 - .0215 * k - .0018 * k * k, .0155) for k in range(6)]), .014)
    sc = dot(.03, -.055, .115); th = np.arctan2(y + .055, x - .03); rr = np.hypot(x - .03, y + .055); spiral = np.abs(((rr / .040 - th / (2 * np.pi)) % 1) - .5) * .040 - .0055; lay(sc, np.maximum(spiral, rr - .098), .016)
    th = np.arctan2(x, y); k = 24; a = (th * k / (2 * np.pi)) % 1 - .5; pr = np.hypot(a * 2 * np.pi / k * .838, r - .838); pearl = np.maximum(pr - .069, -(np.abs(pr - .050) - .004)); ring = np.minimum.reduce([np.abs(r - .957) - .014, np.abs(r - .720) - .014]); main = main * (r < .72)
    main = np.maximum(main, on(pearl)); cx, cy = 1.04 - np.abs(x), 1.04 - np.abs(y); q = np.hypot(cx, cy); qa = np.arctan2(cy, cx); petal = q - .20 - .10 * np.abs(np.cos(2 * qa)); star = np.minimum.reduce([np.maximum(petal, .100 - q), np.maximum(q - .078, .058 - q), q - .034]); star = np.maximum(star, -(np.abs(q - .175) - .006)); main = np.maximum(main, on(star)) * (r < 1.44)
    disc = np.maximum(r - .706, -(solid - .024)); small = np.abs(((x * 9 + y * 9) % 1) - .5) + np.abs(((x * 9 - y * 9) % 1) - .5) - .10; second = np.maximum.reduce([on(ring), on(np.abs(petal - .040) - .010), on(disc) * (1 - on(small / 9) * .75)]); second = np.clip(second - main, 0, 1)
    weft = .90 + .10 * np.sin(np.arange(n) * np.pi / 2)[:, None]; M.save_image('t_roundel', np.stack([main * weft, second * weft, np.zeros_like(main)], -1), 84); print('roundel')
if __name__ == '__main__':
    for f in (sys.argv[1:] or ['mail', 'lamellar', 'scale', 'bands', 'linen', 'leather', 'quilt', 'hair']): globals()[f]()
