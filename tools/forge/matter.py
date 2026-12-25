"""Matter: the tools every surface is built with. A surface is piled up from real things (stones, blades, bricks, flakes of
old plaster), each with a shape, a height and a colour of its own; dirt then settles in the low places and wear takes the
high ones. Everything wraps round. Lengths are millimetres unless said otherwise."""
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter, map_coordinates
import mesh as M

G = lambda a, s: gaussian_filter(a.astype(np.float32), s, mode='wrap')
def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = np.asarray(t)[..., None] if np.ndim(t) == 2 else t; return a * (1 - t) + b * t
rgb = lambda *c: np.array(c, np.float32)
def flat(n, c): return np.broadcast_to(np.array(c, np.float32), (n, n, 3)).copy()
def pick(ids, k, seed, lo=0., hi=1.): return (np.random.default_rng(seed).random(k) * (hi - lo) + lo).astype(np.float32)[ids]

def cloud(n, seed, lo, hi=None, beta=1.6, along=0., ratio=1.):
    """Wrapped noise with about unit spread: features from 1/lo of the tile down to 1/hi, larger ones stronger as beta grows. `ratio` below 1 draws it out into streaks lying across the direction `along`."""
    hi = hi or n / 2; f = np.fft.fftfreq(n) * n; g = np.fft.rfftfreq(n) * n; a = np.radians(along); u, v = g[None] * np.cos(a) + f[:, None] * np.sin(a), -g[None] * np.sin(a) + f[:, None] * np.cos(a); k = np.hypot(u, v / ratio); r = np.random.default_rng(seed); w = np.where((k >= lo * .7) & (k <= hi * 1.4), 1, 0) * np.exp(-np.maximum(lo - k, 0) / (.2 * lo)) * np.maximum(k, 1) ** (-beta / 2 - .5)
    z = np.fft.irfft2(w * np.exp(2j * np.pi * r.random(w.shape)) * n * n, (n, n)); return ((z - z.mean()) / z.std()).astype(np.float32)
def ridge(n, seed, lo, octaves=5, gain=.55):
    """Creased noise: sharp valleys, broad backs, 0 in the crease to about 1."""
    h = 0; a = 1.; t = 0
    for i in range(octaves): h = h + a * np.minimum(np.abs(cloud(n, seed + i, lo * 2 ** i, lo * 2 ** i * 2.2, 1.)) / 1.4, 1); t += a; a *= gain
    return h / t
def warp(a, dx, dy): n = a.shape[0]; y, x = np.mgrid[0:n, 0:n].astype(np.float32); return map_coordinates(a, [y + dy, x + dx], order=1, mode='grid-wrap').astype(a.dtype)

@njit(fastmath=True, parallel=True)
def _cells(X, Y, px, py, a, b, n):
    """Nearest seed, second nearest, border distance and seed number; seeds sit one to a box of an a by b lattice over the unit square."""
    d1 = np.empty((n, n), np.float32); d2 = np.empty((n, n), np.float32); e = np.empty((n, n), np.float32); num = np.empty((n, n), np.int32); O = np.empty((2, n, n), np.float32)
    for i in prange(n):
        for j in range(n):
            x, y = X[i, j] % 1., Y[i, j] % 1.; gx, gy = int(x * a), int(y * b); m1 = m2 = 9.; k = 0; bx = by = 0.
            for q in range(-2, 3):
                for p in range(-2, 3):
                    c = ((gy + q) % b) * a + (gx + p) % a; ux = px[c] + (gx + p - (gx + p) % a) / a; uy = py[c] + (gy + q - (gy + q) % b) / b; d = ((ux - x) * a) ** 2 + ((uy - y) * b) ** 2
                    if d < m1: m2 = m1; m1 = d; k = c; bx, by = ux, uy
                    elif d < m2: m2 = d
            s = 9.
            for q in range(-2, 3):
                for p in range(-2, 3):
                    c = ((gy + q) % b) * a + (gx + p) % a
                    if c == k: continue
                    ux = (px[c] + (gx + p - (gx + p) % a) / a); uy = (py[c] + (gy + q - (gy + q) % b) / b); vx, vy = (ux - bx) * a, (uy - by) * b; l = np.sqrt(vx * vx + vy * vy)
                    if l > 1e-6: s = min(s, (((ux + bx) / 2 - x) * a * vx + ((uy + by) / 2 - y) * b * vy) / l)
            d1[i, j] = np.sqrt(m1); d2[i, j] = np.sqrt(m2); e[i, j] = s; num[i, j] = k; O[0, i, j] = (x - bx) * a; O[1, i, j] = (y - by) * b
    return d1, d2, e, num, O
def cells(n, a, b, seed, jit=.9, wob=0., wf=None, off=False):
    """Broken pieces, about a across and b down. Returns middle distance, border distance (both in cell widths), piece numbers, how many."""
    r = np.random.default_rng(seed); gy, gx = np.mgrid[0:b, 0:a]; px = ((gx + .5 + (r.random(gx.shape) - .5) * jit) / a).ravel(); py = ((gy + .5 + (r.random(gx.shape) - .5) * jit) / b).ravel(); y, x = np.mgrid[0:n, 0:n] / n
    if wob: wf = wf or max(a, b); x = x + cloud(n, seed + 1, wf * .8, wf * 7, 2.6) * wob / a; y = y + cloud(n, seed + 2, wf * .8, wf * 7, 2.6) * wob / b
    d1, _, e, num, O = _cells(x, y, px, py, a, b, n); return (d1, e, num, a * b, O) if off else (d1, e, num, a * b)

@njit(fastmath=True)
def _stones(H, I, base, px, P, K):
    n = H.shape[0]
    for s in range(P.shape[0]):
        cx, cy, r, tall, rot, asp, sink, sd = P[s]; np.random.seed(int(sd)); k = K if K > 0 else 7 + np.random.randint(0, 5); an = np.empty(k); di = np.empty(k); sw = np.random.random() * 6.28
        for i in range(k): an[i] = sw + 6.2832 * (i + .75 * (np.random.random() - .5)) / k; di[i] = r * (.70 + .30 * np.random.random())
        f = 3 + np.random.randint(0, 4); fx = np.empty(f); fy = np.empty(f); fc = np.empty(f)
        for i in range(f): t = np.random.random() * 6.28; g = .10 + .55 * np.random.random(); fx[i], fy[i] = np.cos(t) * g, np.sin(t) * g; fc[i] = tall * (.62 + .38 * np.random.random())
        c, si = np.cos(rot), np.sin(rot); R = int(r / px * max(1., asp)) + 2; X0, Y0 = int(cx / px), int(cy / px); b0 = base[Y0 % n, X0 % n]; soft = .10 * r + .6 * px; bev = .55 * r * min(1., tall * 1.3)
        for j in range(-R, R + 1):
            for i in range(-R, R + 1):
                x = (X0 + i) * px - cx; y = (Y0 + j) * px - cy; u = (c * x + si * y) / asp; v = -si * x + c * y; m = 0.
                for q in range(k): m += np.exp((u * np.cos(an[q]) + v * np.sin(an[q]) - di[q]) / soft)
                t = -soft * np.log(m)
                if t <= 0: continue
                w = min(t / bev, 1.); h = tall * r * np.sqrt(1 - (1 - w) ** 2)
                for q in range(f): h = min(h, r * (fc[q] + (u * fx[q] + v * fy[q]) / r))
                z = b0 + h - sink * r * tall; yy, xx = (Y0 + j) % n, (X0 + i) % n
                if z > H[yy, xx]: H[yy, xx] = z; I[yy, xx] = s
def stones(h, mm, seed, sizes, where=None, tall=(.45, .9), sink=(.1, .5), asp=(1., 1.6), keep=1., sides=0):
    """Scatters broken stones over the height map h. sizes: list of (how many, smallest radius, largest). Returns new heights and which stone lies where (-1: none), and how many."""
    n = h.shape[0]; r = np.random.default_rng(seed); P = []
    for k, a, b in sizes:
        x, y = r.random(k) * mm, r.random(k) * mm; R = a * (b / a) ** (r.random(k) ** 2.2)
        if where is not None: on = r.random(k) < where[(y / mm * n).astype(int) % n, (x / mm * n).astype(int) % n]; x, y, R = x[on], y[on], R[on]
        q = len(x); P.append(np.stack([x, y, R, r.uniform(*tall, q), r.random(q) * 6.28, r.uniform(*asp, q), r.uniform(*sink, q), r.integers(1, 1 << 30, q)], 1))
    P = np.concatenate(P); P = P[np.argsort(-P[:, 2])]; H = h.astype(np.float64).copy(); I = np.full((n, n), -1, np.int32); _stones(H, I, G(h, 1.5).astype(np.float64), mm / n, P, sides); return H.astype(np.float32), I, len(P), P

@njit(fastmath=True)
def _blades(H, I, W, base, px, P):
    n = H.shape[0]
    for s in range(P.shape[0]):
        x, y, L, w, a, bend, z0, rise = P[s]; m = int(L / px * 2.4) + 2; b0 = base[int(y / px) % n, int(x / px) % n]
        for k in range(m):
            t = k / (m - 1); q = a + bend * t; x += np.cos(q) * L / m; y += np.sin(q) * L / m; hw = max(w * .5 * (1 - .85 * t ** 1.6), .62 * px); z = b0 + z0 + rise * np.sin(3.14 * min(t * 1.15, 1.)); nx, ny = -np.sin(q), np.cos(q); R = int(hw / px) + 1
            X, Y = int(np.floor(x / px)), int(np.floor(y / px))
            for j in range(-R, R + 1):
                for i in range(-R, R + 1):
                    d = ((X + i + .5) * px - x) * nx + ((Y + j + .5) * px - y) * ny; e = abs(d) / hw
                    if e > 1.: continue
                    v = z + (1 - e * e) * w * .35; yy, xx = (Y + j) % n, (X + i) % n
                    if v > H[yy, xx]: H[yy, xx] = v; I[yy, xx] = s; W[yy, xx] = t
def blades(h, mm, seed, k, length, width, where=None, lie=None, rise=(1., 9.), bend=.5):
    """Lays k blades of dry grass or straw over h. Returns heights, blade numbers (-1: none), place along the blade, how many."""
    n = h.shape[0]; r = np.random.default_rng(seed); x, y = r.random(k) * mm, r.random(k) * mm
    if where is not None: on = r.random(k) < where[(y / mm * n).astype(int) % n, (x / mm * n).astype(int) % n]; x, y = x[on], y[on]
    k = len(x); a = r.random(k) * 6.28 if lie is None else lie[(y / mm * n).astype(int) % n, (x / mm * n).astype(int) % n] + r.normal(0, .7, k); P = np.stack([x, y, length[0] * (length[1] / length[0]) ** r.random(k), r.uniform(*width, k), a, r.normal(0, bend, k), r.random(k) * 3, r.uniform(*rise, k)], 1)
    H = h.astype(np.float64).copy(); I = np.full((n, n), -1, np.int32); W = np.zeros((n, n), np.float32); _blades(H, I, W, G(h, 3).astype(np.float64), mm / n, P); return H.astype(np.float32), I, W, k

@njit(fastmath=True, parallel=True)
def _horizon(h, px, steps, dirs):
    n = h.shape[0]; o = np.zeros((n, n), np.float32)
    for y in prange(n):
        for x in range(n):
            t = 0.
            for d in range(dirs):
                a = 6.2832 * d / dirs; c, s = np.cos(a), np.sin(a); m = 0.
                for r in steps: v = (h[int(y + s * r) % n, int(x + c * r) % n] - h[y, x]) / (r * px); m = max(m, v)
                t += 1 - m / np.sqrt(1 + m * m)
            o[y, x] = t / dirs
    return o
def shade(h, mm):
    """How much open sky each point sees, 0..1."""
    return _horizon(h.astype(np.float32), mm / h.shape[0], np.array([1.5, 3., 5., 9., 16., 28., 48.]), 12)

def crisp(c, h, mm, k=.35, s=2.2): d = h - G(h, s); return c * (1 + k * np.clip(d / (d.std() + 1e-6) * .5, -1, 1))[..., None]
def save(name, h, mm, color, ao=None, metal=None, rough=None, size=None, q=80, qn=80, deep=1.):
    """h in millimetres over a tile mm across. Writes colour, and slopes with open sky in blue."""
    from PIL import Image
    n = h.shape[0]; px = mm / n; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px) * deep; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px) * deep; l = np.sqrt(gx ** 2 + gy ** 2 + 1); ao = shade(h, mm) if ao is None else ao; N = np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, np.clip(ao, .08, 1)], -1); k = 0
    down = lambda a: a if not size or size == a.shape[0] else a.reshape(size, a.shape[0] // size, size, a.shape[0] // size, -1).mean((1, 3))
    k += M.save_image(f't_{name}_n', down(N), qn) + M.save_image(f't_{name}_c', down(color), q, True)
    if metal is not None: k += M.save_image(f't_{name}_m', down(np.stack([metal, rough, np.zeros_like(metal)], -1)), 84)
    print(name, k // 1024, 'KB', flush=True)
