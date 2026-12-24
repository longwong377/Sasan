"""Value noise in 3D, for painting."""
import numpy as np
from numba import njit, prange

@njit(fastmath=True, cache=True)
def _h(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 1440662683 + s * 974634777) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0

@njit(parallel=True, fastmath=True, cache=True)
def _noise(p, f, s, out):
    for a in prange(len(p)):
        x, y, z = p[a, 0] * f[0], p[a, 1] * f[1], p[a, 2] * f[2]
        i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); x -= i; y -= j; z -= k
        u, v, w = x * x * x * (x * (x * 6 - 15) + 10), y * y * y * (y * (y * 6 - 15) + 10), z * z * z * (z * (z * 6 - 15) + 10)
        r = 0.0
        for di in range(2):
            for dj in range(2):
                for dk in range(2):
                    r += _h(i + di, j + dj, k + dk, s) * (u if di else 1 - u) * (v if dj else 1 - v) * (w if dk else 1 - w)
        out[a] = r * 2 - 1

def noise(p, freq, seed=0):
    p = np.ascontiguousarray(p, dtype=np.float64); f = np.broadcast_to(np.asarray(freq, float), (3,)).copy(); o = np.empty(len(p)); _noise(p, f, seed, o); return o
def fbm(p, freq, octaves=4, seed=0, gain=.5):
    f = np.broadcast_to(np.asarray(freq, float), (3,)); o = 0; a = 1; t = 0
    for i in range(octaves): o = o + a * noise(p, f * 2 ** i, seed + i * 17); t += a; a *= gain
    return o / t
def ridge(p, freq, octaves=3, seed=0):
    f = np.broadcast_to(np.asarray(freq, float), (3,)); o = 0; a = 1; t = 0
    for i in range(octaves): o = o + a * (1 - 2 * np.abs(noise(p, f * 2 ** i, seed + i * 17))); t += a; a *= .5
    return o / t

@njit(parallel=True, fastmath=True, cache=True)
def _cells(p, f, s, d1, d2, idc):
    for a in prange(len(p)):
        x, y, z = p[a, 0] * f, p[a, 1] * f, p[a, 2] * f; i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); b1 = 1e9; b2 = 1e9; c = 0.0
        for di in range(-1, 2):
            for dj in range(-1, 2):
                for dk in range(-1, 2):
                    I, Jx, K = i + di, j + dj, k + dk
                    d = (I + _h(I, Jx, K, s) - x) ** 2 + (Jx + _h(I, Jx, K, s + 1) - y) ** 2 + (K + _h(I, Jx, K, s + 2) - z) ** 2
                    if d < b1: b2 = b1; b1 = d; c = _h(I, Jx, K, s + 3)
                    elif d < b2: b2 = d
        d1[a] = np.sqrt(b1); d2[a] = np.sqrt(b2); idc[a] = c
def cells(p, freq, seed=0):
    """Distance to nearest and second-nearest random point, and that point's random value."""
    p = np.ascontiguousarray(p, dtype=np.float64); a, b, c = np.empty(len(p)), np.empty(len(p)), np.empty(len(p)); _cells(p, float(freq), seed, a, b, c); return a, b, c
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = np.asarray(t); return np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None] if np.ndim(a) and np.shape(a)[-1:] == (3,) else a * (1 - t) + b * t
