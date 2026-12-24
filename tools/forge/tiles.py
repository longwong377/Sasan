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

def mail(n=768, cols=8, rows=16):
    mm = 96.; px = mm / n; y, x = np.mgrid[0:n, 0:n] * px; sx, sy = mm / cols, mm / rows; R, r = sx * .475, sx * .115; h = np.full((n, n), -3.)
    for j in range(-1, rows + 1):
        for i in range(-1, cols + 1):
            cx, cy = (i + .5 * (j % 2)) * sx + sx / 4, (j + .5) * sy; dx = x - cx; dx -= np.round(dx / mm) * mm; dy = y - cy; dy -= np.round(dy / mm) * mm; d = np.hypot(dx, dy) - R; t = r * r - d * d; ok = (t > 0) & (np.hypot(dx, dy) < R + r)
            tilt = (.34 if j % 2 else -.34); z = np.sqrt(np.maximum(t, 0)) + dy * tilt + .22 * dx * (1 if j % 2 else -1); h = np.where(ok, np.maximum(h, z), h)
    gap = h < -2.9; h = np.where(gap, -2.2, h); w = nz(n, 6, 1); wear = st(.3, 1.2, h); c = lerp(tint((n, n), (.17, .16, .155)), tint((n, n), (.56, .55, .54)), wear) * (1 + .22 * w)[..., None]; rust = st(.15, .6, nz(n, 5, 2)) * (1 - wear); c = lerp(c, tint((n, n), (.16, .075, .035)), rust * .55); c[gap] = (.052, .044, .038)
    ao = np.where(gap, .30, np.clip(.46 + (h + 1) * .42, .15, 1)); save('mail', G(h, .6, mode='wrap'), mm, c, np.where(gap, .3, .95), np.where(gap, .95, np.clip(.50 - .16 * wear + .18 * rust + .06 * w, .2, 1)), ao)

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
def roundel(n=512):
    """Silk pattern: pearl roundels holding the winged dog-bird of Sasanian art. Red: main thread, green: second thread."""
    y, x = np.mgrid[0:n, 0:n] / n * 2 - 1; y = -y; x, y = x * 1.04, y * 1.04; r = np.hypot(x, y); e = .008; on = lambda d: np.clip(.5 - d / e, 0, 1)
    def seg(a, b, ra, rb, X=x, Y=y): a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(X - a[0] - d[0] * t, Y - a[1] - d[1] * t) - ra - (rb - ra) * t
    def line(P, R): return np.minimum.reduce([seg(P[i], P[i + 1], R[i], R[i + 1]) for i in range(len(P) - 1)])
    th = np.arctan2(x, y); k = 20; a = (th * k / (2 * np.pi)) % 1 - .5; pearl = np.hypot(a * 2 * np.pi / k * .835, r - .835) - .072; ring = np.minimum(np.abs(r - .955) - .016, np.abs(r - .715) - .016)
    body = np.minimum.reduce([line([(-.18, .27), (-.12, .02), (.08, -.14)], [.095, .165, .135]), seg((-.27, .315), (-.33, .30), .105, .095), seg((-.36, .29), (-.535, .245), .055, .036), seg((-.34, .235), (-.49, .165), .034, .020), line([(-.19, .37), (-.15, .47), (-.21, .55)], [.040, .030, .012])])
    legs = np.minimum(line([(-.12, -.10), (-.30, -.24), (-.46, -.19)], [.075, .042, .046]), line([(.04, -.22), (-.08, -.40), (-.27, -.44)], [.080, .044, .048])); wing = np.minimum.reduce([line([(-.02, .03), (.05, .25 + .02 * i), (.02 + .085 * i, .52 - .05 * i), (-.05 + .095 * i, .575 - .055 * i)], [.050, .040, .034, .016]) for i in range(5)]); tail = line([(.12, -.16), (.30, -.26), (.46, -.15), (.50, .06), (.40, .20)], [.075, .110, .125, .110, .045])
    beast = np.minimum.reduce([body, legs, wing, tail]); cut = np.minimum.reduce([np.hypot(x + .315, y - .335) - .020, np.abs(np.hypot(x - .02, y - .02) - .115) - .012 + 1e3 * (x < -.02), np.abs(np.hypot(x - .47, y + .02) - .070) - .016, np.hypot(x - .47, y + .02) - .030, np.abs(line([(-.24, .16), (-.02, .10)], [.0, .0])) - .012])
    main = np.maximum(on(np.maximum(beast, -cut)), on(pearl)) * (r < .97); cx, cy = 1.04 - np.abs(x), 1.04 - np.abs(y); q = np.hypot(cx, cy); qa = np.arctan2(cy, cx); petal = q - .20 - .10 * np.abs(np.cos(2 * qa)); star = np.minimum(np.maximum(petal, .085 - q), q - .045); main = np.maximum(main, on(star)); second = np.maximum(on(ring), on(np.abs(petal - .045) - .012)); second = np.maximum(second, on(np.maximum(r - .70, -(np.minimum(beast, r * 0 + 1) - .035))) * 1.0); second = np.clip(second - main, 0, 1)
    weft = .90 + .10 * np.sin(np.arange(n) * np.pi / 2)[:, None]; M.save_image('t_roundel', np.stack([main * weft, second * weft, np.zeros_like(main)], -1), 82); print('roundel')
if __name__ == '__main__':
    for f in (sys.argv[1:] or ['mail', 'lamellar', 'scale', 'bands', 'linen', 'leather', 'quilt', 'hair']): globals()[f]()
