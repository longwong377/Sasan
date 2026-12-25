"""Real skies, worked out rather than painted: sunlight scattered by air and haze, and clouds with depth that the
sun lights through. Used by sky.py for the pictures the game sees by. Lengths are in kilometres."""
import numpy as np
from numba import njit, prange

@njit(fastmath=True, inline='always')
def _hash(i, j, k, s):
    h = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; h = ((h ^ (h >> 16)) * 2246822519) & 0xffffffff; return ((h ^ (h >> 15)) & 0xffffff) / 16777215.
@njit(fastmath=True)
def _n(x, y, z, s):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); u, v, w = x - i, y - j, z - k; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10)
    a = _hash(i, j, k, s) * (1 - u) + _hash(i + 1, j, k, s) * u; b = _hash(i, j + 1, k, s) * (1 - u) + _hash(i + 1, j + 1, k, s) * u; c = _hash(i, j, k + 1, s) * (1 - u) + _hash(i + 1, j, k + 1, s) * u; d = _hash(i, j + 1, k + 1, s) * (1 - u) + _hash(i + 1, j + 1, k + 1, s) * u
    return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w
@njit(fastmath=True)
def _f(x, y, z, s, o):
    r = 0.; a = 1.; t = 0.
    for i in range(o): r += a * _n(x, y, z, s + i * 13); t += a; a *= .5; x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 3.1
    return r / t
@njit(fastmath=True)
def _billow(x, y, z, s, o):
    r = 0.; a = 1.; t = 0.
    for i in range(o): r += a * abs(2 * _n(x, y, z, s + i * 13) - 1); t += a; a *= .52; x = x * 2.1 + 1.7; y = y * 2.1 + 9.2; z = z * 2.1 + 3.1
    return r / t
@njit(fastmath=True, inline='always')
def _ss(a, b, x):
    t = min(1., max(0., (x - a) / (b - a))); return t * t * (3 - 2 * t)
@njit(fastmath=True)
def _dens(x, y, z, q, fine):
    # q: base, top, cover, size of the clouds, seed, stretch
    h = (y - q[0]) / (q[1] - q[0])
    if h <= 0 or h >= 1: return 0.
    w = _f(x * 1.1, y * 1.7, z * 1.1, int(q[4]) + 40, 3); x += (w - .5) * .75; z += (_f(x * 1.1 + 9., y * 1.7, z * 1.1, int(q[4]) + 60, 3) - .5) * .75     # no cloud stands up straight
    c = _f(x / q[3], 0., z / (q[3] * q[5]), int(q[4]), 3); c = _ss(1 - q[2] - .10, 1 - q[2] + .22, c)
    if c <= .01: return 0.
    body = c * _ss(0., .10, h) * (1 - _ss(.25 + .3 * c, .45 + .6 * c, h)); b = _billow(x / .55, y / .42, z / .55, int(q[4]) + 90, 6 if fine else 3); return max(0., body - .10 - b * 1.05) * 1.5
@njit(parallel=True, fastmath=True)
def _clouds(D, S, q, sun, amb, low, out):
    nx = D.shape[0]; g1, g2 = .72, -.18
    for i in prange(nx):
        dx, dy, dz = D[i]; out[i, 0] = out[i, 1] = out[i, 2] = 0.; out[i, 3] = 1.
        if dy < .012: continue
        a, b = q[0] / dy, min(q[1] / dy, q[0] / dy + 9.); mu = dx * S[0] + dy * S[1] + dz * S[2]
        ph = .7 * (1 - g1 * g1) / (1 + g1 * g1 - 2 * g1 * mu) ** 1.5 + .3 * (1 - g2 * g2) / (1 + g2 * g2 - 2 * g2 * mu) ** 1.5; ph2 = .55 + .45 * (.7 * (1 - .13) / (1.13 - .72 * mu) ** 1.5)
        n = 72; dt = (b - a) / n; T = 1.; L0 = L1 = L2 = 0.; j = _hash(i, 7, 3, 5); far = 0.; W = 0.
        for k in range(n):
            t = a + (k + j) * dt; x, y, z = dx * t, dy * t, dz * t; e = _dens(x, y, z, q, True)
            if e <= 0: continue
            od = 0.; st = .05; u = .03
            for m in range(6): od += _dens(x + S[0] * u, y + S[1] * u, z + S[2] * u, q, m < 2) * st; u += st; st *= 1.55
            ex = e * 26.; tr = np.exp(-ex * dt); h = (y - q[0]) / (q[1] - q[0]); sd = np.exp(-od * 26.); ms = np.exp(-od * 26. * .22); pw = 1 - .55 * np.exp(-e * 9.)
            I = (sd * ph * .62 + ms * ph2 * .50) * pw; A = .35 + .75 * h; w = T * (1 - tr); L0 += w * (sun[0] * I + amb[0] * A); L1 += w * (sun[1] * I + amb[1] * A); L2 += w * (sun[2] * I + amb[2] * A); far += w * t; W += w; T *= tr
            if T < .01: break
        if W > 0:
            v = np.exp(-(far / W) / q[6]); out[i, 0] = L0 * v + low[i, 0] * W * (1 - v); out[i, 1] = L1 * v + low[i, 1] * W * (1 - v); out[i, 2] = L2 * v + low[i, 2] * W * (1 - v)
        out[i, 3] = T
@njit(parallel=True, fastmath=True)
def _air(D, S, haze, out):
    """Light scattered once by air and haze over a round earth, with an even share for what is scattered again."""
    R, H = 6371., 6451.; br = (5.8e-3, 13.5e-3, 33.1e-3); bm = 4.0e-3 * haze; oz = (.65e-3, 1.88e-3, .085e-3)
    for i in prange(D.shape[0]):
        dx, dy, dz = D[i]; dy = max(dy, .0015); y0 = R + .1; b = y0 * dy; tm = -b + np.sqrt(b * b + H * H - y0 * y0); mu = dx * S[0] + dy * S[1] + dz * S[2]; pr = .0597 * (1 + mu * mu); g = .78; pm = .1194 * (1 - g * g) * (1 + mu * mu) / ((2 + g * g) * (1 + g * g - 2 * g * mu) ** 1.5)
        o = [0., 0., 0.]; odr = odm = odo = 0.; n = 40; last = 0.
        for k in range(n):
            u = (k + .5) / n; t = tm * u * u; dt = tm * ((k + 1.) ** 2 - k * k) / (n * n); x, y, z = dx * t, y0 + dy * t, dz * t; r = np.sqrt(x * x + y * y + z * z); h = r - R; er = np.exp(-h / 8.) * dt; em = np.exp(-h / 1.3) * dt; eo = max(0., 1 - abs(h - 25) / 15) * dt; odr += er * .5; odm += em * .5; odo += eo * .5
            c = (x * S[0] + y * S[1] + z * S[2]); q = c * c + H * H - r * r; ts = -c + np.sqrt(max(q, 0.)); sr = sm = so = 0.
            for m in range(12): v = ts * ((m + .5) / 12) ** 2; dv = ts * ((m + 1.) ** 2 - m * m) / 144.; xx, yy, zz = x + S[0] * v, y + S[1] * v, z + S[2] * v; hh = max(0., np.sqrt(xx * xx + yy * yy + zz * zz) - R); sr += np.exp(-hh / 8.) * dv; sm += np.exp(-hh / 1.3) * dv; so += max(0., 1 - abs(hh - 25) / 15) * dv
            for w in range(3):
                a = np.exp(-(br[w] * (odr + sr) + 1.1 * bm * (odm + sm) + oz[w] * (odo + so))); a2 = np.exp(-(br[w] * (odr + sr) + 1.1 * bm * (odm + sm)) * .45 - oz[w] * (odo + so)); o[w] += a * (br[w] * er * pr + bm * em * pm) + a2 * (br[w] * er + bm * em) * .030
            odr += er * .5; odm += em * .5; odo += eo * .5
        out[i, 0], out[i, 1], out[i, 2] = o[0], o[1], o[2]
def sunlight(s, haze):
    """Colour of the sun after its way through the air."""
    y = max(s[1], .03); m = 1 / (y + .15 * (np.degrees(np.arcsin(y)) + 3.885) ** -1.253); return np.exp(-m * (8. * np.array([5.8e-3, 13.5e-3, 33.1e-3]) + 1.3 * 1.1 * 4.0e-3 * haze + 15. * np.array([.65e-3, 1.88e-3, .085e-3])))

def air(d, s, haze):
    h, w = d.shape[:2]; f = max(1, w // 1024); e = d[::f, ::f]; q = np.ascontiguousarray(e.reshape(-1, 3)); o = np.empty_like(q); _air(q, np.asarray(s, float), float(haze), o); o = o.reshape(e.shape)
    if f == 1: return o
    from scipy.ndimage import map_coordinates; Y, X = np.mgrid[0:h, 0:w]; o = np.concatenate([o[:, -2:], o, o[:, :2]], 1); return np.stack([map_coordinates(np.sqrt(o[..., c]), [Y / f, X / f + 2], order=1, mode='nearest') ** 2 for c in range(3)], -1)
def clouds(d, s, sun, amb, back, base=1.5, top=2.75, cover=.42, size=2.6, seed=3, stretch=1.3, clear=26.):
    """Light of the clouds, and how much of the sky behind shows through them."""
    q = np.ascontiguousarray(d.reshape(-1, 3)); o = np.empty((len(q), 4)); _clouds(q, np.asarray(s, float), np.array([base, top, cover, size, seed, stretch, clear], float), np.asarray(sun, float), np.asarray(amb, float), np.ascontiguousarray(back.reshape(-1, 3)), o); o = o.reshape(d.shape[:2] + (4,)); return o[..., :3], o[..., 3]
def veil(d, s, seed, amount):
    """Ice cloud, high and thin, combed out by the wind."""
    y = np.maximum(d[..., 1], .02); X = np.stack([d[..., 0] / y * 7., d[..., 2] / y * 7.], -1); return _veil(np.ascontiguousarray(X.reshape(-1, 2)), int(seed), float(amount)).reshape(d.shape[:2]) * np.clip((y - .03) / .12, 0, 1)
@njit(parallel=True, fastmath=True)
def _veil(X, s, a):
    o = np.empty(len(X))
    for i in prange(len(X)):
        x, z = X[i]; u, v = x * .92 + z * .39, z * .92 - x * .39; u += 2.2 * _f(x / 9, 1., z / 9, s, 3); v += 2.4 * _f(x / 7, 5., z / 7, s + 5, 3); big = _ss(1 - a - .1, 1 - a + .35, _f(u / 16, 2., v / 9, s + 11, 4)); o[i] = big * _ss(.30, .82, _f(u / 7.5, 3., v / 1.5, s + 17, 6)) * .8
    return o
