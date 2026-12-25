"""Building surfaces: brick, plaster, rubble, earth, paving, wood, polished stone, snow, and carved stucco.
Each is a height map first; colour and shade follow from it. All wrap around. Usage: stone.py [name ...]"""
import sys
import numpy as np
from scipy.spatial import cKDTree
import mesh as M
from tiles import G, lerp, nz, save, st, tint

def grid(n, m): y, x = np.mgrid[0:n, 0:n] * (m / n); return x, y
def cells(n, m, k, seed, sx=1., jit=.8, w=0.):
    """Wrapped cell pattern: distance to nearest seed, second nearest, and the seed's number. sx stretches cells sideways."""
    r = np.random.default_rng(seed); a, b = int(round(k / sx)), k; gy, gx = np.mgrid[0:b, 0:a]; p = np.stack([(gx + .5 + .5 * (gy % 2) + (r.random(gx.shape) - .5) * jit) / a, (gy + .5 + (r.random(gy.shape) - .5) * jit * .8) / b], -1).reshape(-1, 2) % 1
    q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); num = np.tile(np.arange(len(p)), 9); t = cKDTree(q * [m / sx, m]); x, y = grid(n, m); w_ = w * m / k
    X = np.stack([(x + w_ * nz(n, k, seed + 1, 3)) / sx, y + w_ * nz(n, k, seed + 2, 3)], -1).reshape(-1, 2); d, i = t.query(X, 2, workers=-1); return d[:, 0].reshape(n, n), d[:, 1].reshape(n, n), num[i[:, 0]].reshape(n, n), len(p)
def box(x, y, hx, hy, r): qx, qy = np.abs(x) - hx + r, np.abs(y) - hy + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def pick(ids, count, seed, lo=0., hi=1.): return (np.random.default_rng(seed).random(count) * (hi - lo) + lo)[ids]
def mott(c, *a): return c * (1 + sum(k * f for k, f in a))[..., None]
sharp = lambda h, s=2: h - G(h, s, mode='wrap')

def brick(n=1024):
    m = 1.92; x, y = grid(n, m); rows, cols = 20, 6; rh, cw = m / rows, m / cols; e = .004 * nz(n, 40, 3) + .002 * nz(n, 150, 4, 2); j = np.floor((y + e) / rh).astype(int); u = x + e * 1.3 + (j % 2) * cw / 2; i = np.floor(u / cw).astype(int); ident = (j % rows) * cols + i % cols; k = rows * cols
    d = box(u - (i + .5) * cw, y + e - (j + .5) * rh, cw / 2 - .011 + pick(ident, k, 1, -.004, .002), rh / 2 - .011 + pick(ident, k, 2, -.003, .002), .008); chip = st(.35, .7, nz(n, 30, 6)) * .008; d = d + chip; on = st(.002, -.004, d)
    f = nz(n, 90, 8, 4); face = pick(ident, k, 3, -1.6, 1.6) + (u - (i + .5) * cw) * pick(ident, k, 4, -14, 14) + f * 1.6 + st(.45, .8, nz(n, 60, 9)) * -2.5; mort = -7 + nz(n, 60, 10) * 2.2 + nz(n, 200, 11, 2) * 1.2; h = mort * (1 - on) + face * on - st(-.012, .0, d) * on * 1.6
    c = np.array([(.50, .335, .20), (.56, .40, .25), (.44, .27, .155), (.60, .45, .30), (.40, .26, .17)])[np.random.default_rng(5).choice(5, k, p=[.35, .28, .15, .14, .08])[ident]]; c = mott(c, (.16, f), (.10, nz(n, 5, 12)), (.12, pick(ident, k, 6, -1, 1))); c = lerp(mott(tint((n, n), (.56, .49, .38)), (.18, nz(n, 120, 13))), c, on); save('brick', h, m * 1000, c * .92)
def plaster(n=1024):
    m = 3.2; x, y = grid(n, m); a, b, c0 = nz(n, 3, 1, 5), nz(n, 14, 2, 4), nz(n, 90, 3, 4); d1, d2, ident, k = cells(n, m, 5, 4, 1.1, .95, .5); crack = st(.006, .0005, d2 - d1) * st(.0, .3, nz(n, 4, 9)); trowel = nz(n, 7, 5, 2) * .5 + .5 * np.sin((x * 1.3 + y * 3.1 + a * .5) * 6.283 * 5 / m * 3.2) * st(.1, .5, nz(n, 5, 6)) * .4
    pit = st(.55, .8, nz(n, 70, 7, 3)); h = a * 5 + b * 2.2 + c0 * .55 + trowel * 1.2 - crack * 3 - pit * 1.4; stain = st(-.1, .6, nz(n, 4, 11, 5)); c = lerp(tint((n, n), (.63, .555, .44)), tint((n, n), (.50, .415, .30)), stain * .55 + pit * .3); c = mott(c, (.07, b), (.05, c0)) * (1 - .45 * crack)[..., None]; save('plaster', h, m * 1000, c)
def rubble(n=1024):
    """Field stones laid in rough courses, sunk in gypsum that was smeared over the joints and has since worn back."""
    m = 2.4; x, y = grid(n, m); r = np.random.default_rng(21); hs = r.uniform(.6, 1.5, 11); hs = hs / hs.sum() * m; Y = np.concatenate([[0], np.cumsum(hs)]); wob = .016 * nz(n, 5, 22, 3) + .007 * nz(n, 22, 23, 3); wobx = .018 * nz(n, 7, 24, 3) + .008 * nz(n, 26, 25, 3)
    v = (y + wob) % m; j = np.clip(np.searchsorted(Y, v, side='right') - 1, 0, 10); d = np.full((n, n), 1.); ident = np.zeros((n, n), int); k = 0
    for q in range(11):
        w = []; left = m
        while left > .10:
            a = hs[q] * r.uniform(.6, 2.0); a = min(a, .52)
            if left - a < .12: a = left
            w.append(a); left -= a
        w = np.array(w) / sum(w) * m; X0 = np.concatenate([[0], np.cumsum(w)]); on = j == q; u = (x + wobx + r.uniform(0, m)) % m; i = np.clip(np.searchsorted(X0, u, side='right') - 1, 0, len(w) - 1); cut = r.uniform(.0, .30, len(w)); hh = hs[q] * (1 - cut * .5)
        dx = u - (X0[i] + w[i] / 2); dy = v - (Y[q] + hs[q] / 2 + (r.random(len(w)) - .5)[i] * hs[q] * cut[i] * .5); sl = r.uniform(-.16, .16, len(w))[i]; e = box(dx + dy * sl, dy + dx * sl * .6, w[i] / 2 - .003, hh[i] / 2 - .002, np.minimum(w[i], hh[i]) * r.uniform(.14, .34, len(w))[i]); d = np.where(on, e, d); ident = np.where(on, k + i, ident); k += len(w)
    f = nz(n, 40, 22, 5); g = nz(n, 12, 23, 4); big = nz(n, 3, 28, 4); d2, d3, chip, kc = cells(n, m, 64, 41, 1.2, 1, .5); edge = nz(n, 26, 42, 5); d = d + f * .009 + edge * .011 + g * .004 + pick(chip, kc, 9, 0, .012); smear = st(.10, .55, big + .35 * nz(n, 14, 29, 3)); lap = d + smear * .034; on = st(.004, -.006, lap); dome = st(.0, -.045, d); tilt = pick(ident, k, 4, -1, 1) * np.sin(x * 11 + ident) + pick(ident, k, 5, -1, 1) * np.sin(y * 13 + ident)
    h = on * (6 + 13 * dome + pick(ident, k, 2, -4, 7) + g * 4 + f * 4 + tilt * 3 - 5 * st(.45, .8, nz(n, 30, 31))) + (1 - on) * (nz(n, 90, 24) * 2.2 + nz(n, 20, 25) * 3 + smear * 9)
    rock = np.abs(nz(n, 16, 43, 5)); rock2 = np.abs(nz(n, 44, 44, 5)); h = h - on * (9 * st(.16, .0, rock) * (pick(ident, k, 10) > .35) + 4 * st(.2, .0, rock2)) + on * pick(chip, kc, 11, -2.2, 2.2); peb = st(.017, .011, d2) * (pick(chip, kc, 12) > .62) * (1 - on); h = h + peb * 6
    c = np.array([(.40, .335, .25), (.44, .375, .285), (.33, .285, .225), (.42, .32, .225), (.47, .41, .32), (.36, .30, .22), (.37, .325, .265)])[np.random.default_rng(7).integers(0, 7, k)[ident]]; c = mott(c, (.34, f), (.26, g), (.13, pick(ident, k, 8, -1, 1)), (.10, pick(chip, kc, 13, -1, 1)), (-.30, st(.12, .0, rock))); c = c * (1 - .30 * st(.25, .7, nz(n, 9, 33, 4)))[..., None]; lime = mott(tint((n, n), (.50, .435, .34)), (.22, nz(n, 110, 26)), (.24, nz(n, 7, 27, 4)), (.25, smear - .6)); c = lerp(lime, c, np.maximum(on, peb * .7)); save('rubble', h, m * 1000, c * (1 - .30 * st(.014, .0, np.abs(lap - .006)) * (1 - .8 * smear))[..., None])
def earth(n=1024):
    m = 3.0; a, b, f = nz(n, 4, 31, 5), nz(n, 22, 32, 5), nz(n, 160, 33, 3); d1, d2, ident, k = cells(n, m, 46, 34, 1, 1); r = pick(ident, k, 1, -.02, .017); peb = np.sqrt(np.maximum(1 - (d1 / np.maximum(r, 1e-4)) ** 2, 0)) * (r > .004); s1, _, i2, k2 = cells(n, m, 120, 35, 1, 1); r2 = pick(i2, k2, 2, -.006, .007); grit = np.sqrt(np.maximum(1 - (s1 / np.maximum(r2, 1e-4)) ** 2, 0)) * (r2 > .002)
    h = a * 9 + b * 5 + f * 1.4 + peb * np.maximum(r, 0) * 620 + grit * np.maximum(r2, 0) * 500; c = lerp(tint((n, n), (.36, .262, .165)), tint((n, n), (.475, .365, .245)), st(-.4, .5, a + .5 * b)); c = mott(c, (.16, f), (.12, b)); st_c = np.array([(.42, .37, .31), (.30, .26, .22), (.50, .43, .34)])[np.random.default_rng(3).integers(0, 3, k)[ident]]; c = lerp(c, st_c, np.clip(peb * 2, 0, .85)); c = lerp(c, tint((n, n), (.44, .38, .30)), np.clip(grit * 1.5, 0, .5)); save('earth', h, m * 1000, c)
def steppe(n=1024):
    """Dry grass lying every way over pale earth."""
    from scipy.ndimage import gaussian_filter as G; m = 4.0; a, b, f = nz(n, 4, 131, 5), nz(n, 18, 132, 5), nz(n, 150, 133, 3); r = np.random.default_rng(17); H = np.zeros((n, n)); T = np.zeros((n, n))
    for i in range(16000):
        x, y = r.random(2) * n; t = r.normal(.9, 1.0); L = r.uniform(9, 30); k = np.arange(0, L, .6); c = r.normal(0, .02); X = (x + np.cos(t + c * k) * k).astype(int) % n; Y = (y + np.sin(t + c * k) * k).astype(int) % n; v = r.uniform(.35, 1); w = np.sin(np.pi * k / L) ** .5
        if a[int(y), int(x)] + .5 * b[int(y), int(x)] < -.35 * r.random(): continue
        H[Y, X] = np.maximum(H[Y, X], v * w); T[Y, X] = v
    H = G(H, .7, mode='wrap'); T = G(T, .7, mode='wrap'); on = np.clip(H * 2.2, 0, 1); h = a * 8 + b * 4 + f * 1.2 + H * 9; base = lerp(tint((n, n), (.34, .27, .17)), tint((n, n), (.44, .355, .235)), st(-.4, .5, a + .5 * b)); gr = lerp(tint((n, n), (.36, .315, .155)), tint((n, n), (.60, .515, .30)), np.clip(T * 1.4 - .2, 0, 1)); gr = lerp(gr, tint((n, n), (.30, .325, .15)), st(.1, .6, nz(n, 5, 135, 4)) * .6); save('steppe', h, m * 1000, lerp(mott(base, (.14, f)), gr, on))
def flags(n=1024):
    m = 3.6; x, y = grid(n, m); r = np.random.default_rng(41); e = .010 * nz(n, 9, 42, 3); H = np.array([.62, .50, .74, .56, .66, .52]); H = np.cumsum(H / H.sum() * m); j = np.searchsorted(H, np.clip(y, 0, m - 1e-6), side='right'); lo = np.concatenate([[0], H[:-1]])[j]; hi = H[j]; d = np.full((n, n), 9.); ident = np.zeros((n, n), int); num = 0
    for q in range(6):
        W = r.uniform(.7, 1.25, 4); W = np.cumsum(W / W.sum() * m); off = r.random() * m; u = (x + e + off) % m; i = np.searchsorted(W, np.clip(u, 0, m - 1e-6), side='right'); a = np.concatenate([[0], W[:-1]])[i]; b = W[i]; s = j == q; dd = box(u - (a + b) / 2, y + e * .7 - (lo + hi) / 2, (b - a) / 2 - .010, (hi - lo) / 2 - .010, .03); d = np.where(s, dd, d); ident = np.where(s, num + i, ident); num += 4
    f, g = nz(n, 60, 43, 5), nz(n, 10, 44, 4); on = st(.004, -.006, d + f * .004); h = on * (11 + pick(ident, num, 1, -2.4, 2.4) + g * 3.4 + f * 1.2 - 5 * np.exp(d / .028) - st(.5, .85, nz(n, 26, 45, 4)) * 2.6) + (1 - on) * nz(n, 80, 46) * 2; c = np.array([(.47, .415, .335), (.52, .465, .38), (.42, .365, .29), (.49, .42, .32)])[r.integers(0, 4, num)[ident]]; c = mott(c, (.12, f), (.14, g)); c = lerp(tint((n, n), (.30, .235, .16)), c, on); save('flags', h, m * 1000, c)
def wood(n=512):
    m = 1.2; x, y = grid(n, m); k = 6; w = m / k; i = np.floor(x / w).astype(int); u = x - (i + .5) * w; sh = pick(i, k, 1, 0, 1); g = np.zeros((n, n))
    for q in range(k): s = i == q; a = nz(n, 3, 50 + q, 5); lines = np.sin((x * 1.0 + a * .020) * 6.283 * (52 + 11 * q % 17)) ; g = np.where(s, lines * .5 + nz(n, 8, 60 + q, 5) * .8, g)
    d = np.abs(u) - w / 2 + .004; gap = st(-.003, .001, d); ny = np.array([.18, .78]); nail = np.zeros((n, n)); 
    for yy in ny: nail = np.maximum(nail, np.sqrt(np.maximum(1 - (np.hypot(u - .0, (y - yy * m)) / .013) ** 2, 0)))
    h = g * .8 - gap * 9 + nail * 5 + sh * 1.5; c = lerp(tint((n, n), (.17, .098, .050)), tint((n, n), (.29, .178, .098)), np.clip(.5 + .4 * g, 0, 1)); c = c * (1 + .25 * (sh - .5))[..., None] * (1 - .8 * gap)[..., None]; c = lerp(c, tint((n, n), (.12, .10, .085)), np.clip(nail * 3, 0, 1)); save('wood', h, m * 1000, c)
def marble(n=1024):
    m = 4.8; x, y = grid(n, m); k = 4; w = m / k; i, j = np.floor(x / w).astype(int), np.floor(y / w).astype(int); u, v = x - (i + .5) * w, y - (j + .5) * w; ident = i % k + k * (j % k); dark = (i + j) % 2; a = nz(n, 5, 71, 6); b = nz(n, 9, 72, 6); vein = np.exp(-np.abs(a + .4 * b + pick(ident, 16, 1, -.3, .3)) * 26) + .5 * np.exp(-np.abs(b - .15 + .3 * a) * 34)
    d = box(u, v, w / 2 - .003, w / 2 - .003, .004); rr = np.hypot(u, v); inlay = np.maximum(st(.006, .0, np.abs(box(u, v, .47, .47, .0)) - .028), st(.006, .0, np.abs(rr - .30) - .016)); pet = st(.006, 0, rr - .20 * np.abs(np.cos(4 * np.arctan2(v, u))) - .03); inlay = np.maximum(inlay, pet * .9); lightc, darkc = tint((n, n), (.60, .54, .45)), tint((n, n), (.13, .040, .034)); green = tint((n, n), (.060, .105, .080))
    base = np.where(dark[..., None] == 1, lerp(green, tint((n, n), (.33, .38, .32)), vein * .7), lerp(lightc, tint((n, n), (.36, .30, .25)), vein * .6)); base = lerp(base, np.where(dark[..., None] == 1, lightc, darkc), inlay); base = mott(base, (.10, b), (.05, nz(n, 80, 73))); gap = st(-.004, .001, d); scr = nz(n, 200, 74, 2); h = -gap * 3 + scr * .10 + nz(n, 6, 75) * .8; save('marble', h, m * 1000, base * (1 - .6 * gap)[..., None])
def slab(n=1024):
    """Wall facing: tall veined slabs, mirrored in pairs, between thin dark strips."""
    m = 2.4; x, y = grid(n, m); u = np.abs(x - m / 2); a, b = nz(n, 4, 101, 6), nz(n, 7, 102, 6); a = np.where(x < m / 2, a[:, ::-1], a); a = np.minimum(a, a[:, ::-1]) * .5 + .5 * a; f = np.sin((y * 2.2 + a * 1.5 + b * .7) * 6.283 / m * 2); vein = np.exp(-np.abs(f) * 7) + .6 * np.exp(-np.abs(a + .1) * 30); c = lerp(tint((n, n), (.50, .42, .33)), tint((n, n), (.30, .20, .155)), np.clip(vein, 0, 1) * .75); c = mott(c, (.14, b)); e = np.minimum(np.minimum(x, m - x), np.minimum(y, m - y)); strip = st(.055, .045, e) + st(.022, .014, np.abs(u)); gap = st(.006, .002, np.abs(e - .05)) + st(.006, .002, np.abs(np.abs(u) - .018)); c = lerp(c, mott(tint((n, n), (.095, .040, .034)), (.2, b)), np.clip(strip, 0, 1)); save('slab', nz(n, 9, 103) * .5 - np.clip(gap, 0, 1) * 2, m * 1000, c * (1 - .6 * np.clip(gap, 0, 1))[..., None])
def heaven(n=1024):
    """Night-blue ceiling with gilded stars in a lattice of pearls."""
    m = 2.2; x, y = grid(n, m); X, Y = x / m * 2 - 1, y / m * 2 - 1; f, g = nz(n, 8, 111, 5), nz(n, 50, 112, 4); c = mott(tint((n, n), (.020, .042, .115)), (.35, f), (.12, g)); gold = np.zeros((n, n))
    def star(cx, cy, R, k): dx, dy = (X - cx + 1) % 2 - 1, (Y - cy + 1) % 2 - 1; r, t = np.hypot(dx, dy), np.arctan2(dy, dx); q = (t * k / 6.28318) % 1; return r - R * (.42 + .58 * np.abs(q * 2 - 1) ** 1.3)
    for cx, cy, R, k in ((0, 0, .30, 8), (1, 1, .30, 8), (0, 1, .13, 6), (1, 0, .13, 6), (.5, .5, .06, 5), (-.5, .5, .06, 5), (.5, -.5, .06, 5), (-.5, -.5, .06, 5)): gold = np.maximum(gold, st(.012, -.012, star(cx, cy, R, k)))
    d = np.minimum(np.abs((X + Y + 3) % 2 - 1), np.abs((X - Y + 3) % 2 - 1)) / 1.4142; al = ((X - Y) * 9) % 1 - .5; al2 = ((X + Y) * 9) % 1 - .5; w = np.where(np.abs((X + Y + 3) % 2 - 1) < np.abs((X - Y + 3) % 2 - 1), al, al2); pearl = st(.032, .026, np.hypot(w / 9 * 1.4142 * .5 * 1.0, d)); c = lerp(c, tint((n, n), (.50, .42, .30)), pearl * .8); worn = st(.25, .8, nz(n, 20, 113, 5) + .4 * f); c = lerp(c, mott(tint((n, n), (.80, .52, .17)), (.2, g)), gold * (1 - .5 * worn)); c = lerp(c, tint((n, n), (.20, .17, .15)), worn * .22); save('heaven', gold * 2.2 + pearl * 1.4 + f * 1.4 + g * .4, m * 1000, c)
def snow(n=1024):
    m = 4.0; a, b, f = nz(n, 5, 81, 5), nz(n, 24, 82, 4), nz(n, 240, 83, 2); rip = np.sin((grid(n, m)[0] * 2 + grid(n, m)[1] + a * .9) * 6.283 / m * 9) * st(0, .6, nz(n, 3, 84)); h = a * 38 + b * 9 + f * 2.2 + rip * 4; c = lerp(tint((n, n), (.70, .755, .84)), tint((n, n), (.86, .885, .92)), st(-.5, .5, a + .4 * b)); save('snow', h, m * 1000, mott(c, (.03, f)))
def rock(n=1024):
    m = 6.0; a, b, f = nz(n, 4, 91, 6), nz(n, 11, 92, 6), nz(n, 60, 93, 4); x, y = grid(n, m); lay = np.sin((y + a * .55) * 6.283 / m * 14); h = np.abs(a) * -120 + b * 60 + f * 14 + lay * 16; c = lerp(tint((n, n), (.27, .235, .19)), tint((n, n), (.42, .37, .30)), st(-.5, .5, b + .5 * lay)); save('rock', h, m * 1000, mott(c, (.2, f)))

# ---- Stucco: only shape matters, so each keeps a normal map with its shade ----
def on(d, e): return np.clip(.5 - d / e, 0, 1)
def dome(d, w): t = np.clip(-d / w, 0, 1); return np.sqrt(1 - (1 - t) ** 2)           # rounded relief from a distance
RED, BLUE, OCHRE, CREAM, GREEN = (.30, .058, .036), (.040, .085, .155), (.52, .30, .075), (.62, .54, .42), (.10, .17, .085)
def relief(name, h, mm, ground=RED, raised=CREAM, accent=None):
    n = h.shape[0]; h = G(h, .8, mode='wrap'); worn = st(-.35, .55, nz(n, 5, 77, 5) + .5 * nz(n, 40, 78, 3)); up = st(1.0, 3.6, h); c = lerp(tint((n, n), ground), tint((n, n), raised), up)
    if accent is not None: c = lerp(c, tint((n, n), accent[1]), accent[0] * up)
    c = lerp(c, tint((n, n), CREAM), (.05 + .40 * worn) * (1 - .3 * up)); M.save_image('o_' + name + '_c', mott(c, (.08, nz(n, 60, 79))), 82, True)
    px = mm / n; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px); l = np.sqrt(gx ** 2 + gy ** 2 + 1); ao = np.clip(1 - sum(np.clip(G(h, s, mode='wrap') - h, 0, None) for s in (n / 90, n / 30)) / (np.ptp(h) + 1e-6) * 2.4, .12, 1)
    print('o_' + name, M.save_image('o_' + name + '_n', np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, ao], -1), 88) // 1024, 'KB')
def seg(X, Y, a, b, ra, rb): a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / max(d @ d, 1e-9), 0, 1); return np.hypot(X - a[0] - d[0] * t, Y - a[1] - d[1] * t) - ra - (rb - ra) * t
def spline(P, R, k=7):
    P, R = np.array(P, float), np.array(R, float); Q = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]]); o, q = [], []
    for i in range(len(P) - 1):
        a, b, c, d = Q[i:i + 4]; t = np.arange(k)[:, None] / k; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)); q.append(R[i] + (R[i + 1] - R[i]) * t[:, 0])
    return np.concatenate(o + [P[-1:]]), np.concatenate(q + [R[-1:]])
def curve(X, Y, P, R):
    if len(P) > 2: P, R = spline(P, R)
    return np.minimum.reduce([seg(X, Y, P[i], P[i + 1], R[i], R[i + 1]) for i in range(len(P) - 1)])
def pearls(x, y, y0, r, k, m): return np.hypot((x * k / m % 1 - .5) * m / k, y - y0) - r
def leaf(X, Y, c, ang, L, W):
    """Pointed leaf from c along ang."""
    u = (X - c[0]) * np.cos(ang) + (Y - c[1]) * np.sin(ang); v = -(X - c[0]) * np.sin(ang) + (Y - c[1]) * np.cos(ang); t = np.clip(u / L, 0, 1); return np.where((u > -.02 * L) & (u < 1.02 * L), np.abs(v) - W * np.sin(np.pi * t ** .8) ** .9, np.hypot(np.where(u < 0, u, u - L), v))
def rose(n=512):
    x, y = grid(n, 1.); x, y = x * 2 - 1, y * 2 - 1; r, t = np.hypot(x, y), np.arctan2(y, x); f = lambda k, a, b, o=0: r - (a + b * np.abs(np.cos(k / 2 * (t + o)))); h = dome(f(8, .46, .24), .20) * 12; h = np.maximum(h, dome(f(8, .26, .14, np.pi / 8), .12) * 16); h = np.maximum(h, dome(r - .13, .12) * 20); h -= on(np.abs(np.sin(4 * t)) * r - .012, .02) * (r > .14) * (r < .66) * 4
    k = 24; p = np.hypot(((t / (2 * np.pi) * k) % 1 - .5) * 2 * np.pi / k * .82, r - .82) - .068; h = np.maximum(h, dome(p, .068) * 11); ring = np.minimum(np.abs(r - .93), np.abs(r - .71)) - .014; h = np.maximum(h, on(ring, .02) * 8); c = np.hypot(np.abs(x) - 1, np.abs(y) - 1); h = np.maximum(h, dome(np.maximum(np.abs(np.arctan2(1 - np.abs(y), 1 - np.abs(x)) - .785) * c - .10 * np.sin(np.clip(c / .42, 0, 1) * np.pi), c - .42), .06) * 9 * (r > .97)); relief('rose', h, 420., BLUE, CREAM, (st(.72, .66, r) * st(.10, .16, r), RED))
def vine(n=512):
    """Running vine with palmettes and pomegranates between rows of pearls."""
    x, y = grid(n, 1.); X = x; Y = .5 - y; h = np.zeros((n, n)); amp = .16
    s = np.sin(X * 2 * np.pi) * amp; sl = np.cos(X * 2 * np.pi) * amp * 2 * np.pi; d = np.abs(Y - s) / np.sqrt(1 + sl ** 2) - .017; h = np.maximum(h, dome(d, .017) * 11)
    for q in (0, 1):
        cx = .25 + .5 * q; sg = -1 if q == 0 else 1
        for o in (-1, 0, 1):
            Z = X - o; a = np.linspace(0, 1, 9); P = [(cx + .20 * np.cos(np.pi * (1.0 - 1.25 * t)) * (1 - .35 * t), sg * (.02 + .16 * np.sin(np.pi * (.05 + .85 * t)) * -1 * (1 - .3 * t)) - sg * .02) for t in a]; h = np.maximum(h, dome(curve(Z, Y, P, [.014] * 9), .014) * 10)
            c = (cx, sg * -.02)
            if q: h = np.maximum(h, dome(np.minimum.reduce([leaf(Z, Y, (cx, .13), np.pi * (1.5 + k * .165), .22 - .025 * abs(k), .036) for k in (-2, -1, 0, 1, 2)]), .03) * 13)
            else:
                p = np.hypot(Z - cx, (Y + .02) * .94) - .082; h = np.maximum(h, dome(p, .082) * 16); h = np.maximum(h, dome(np.minimum.reduce([leaf(Z, Y, (cx, .055), np.pi * (.5 + k * .16), .075, .016) for k in (-1, 0, 1)]), .014) * 12); h -= on(np.abs(((Z - cx) * 38 + (Y + .02) * 0) % 1 - .5) - .06, .1) * (p < -.02) * 2.2
    for yy in (.415, -.415): h = np.maximum(h, dome(pearls(x, Y, yy, .040, 11, 1.), .040) * 11)
    h = np.maximum(h, on(np.abs(np.abs(Y) - .348) - .012, .012) * 8); h = np.maximum(h, on(.474 - np.abs(Y), .012) * 9); relief('vine', h, 620., RED, CREAM, (st(.09, .05, np.hypot(X - .25, Y + .02)), OCHRE))
def palm(n=512):
    """Standing palmettes, each on a pair of ribbons, under a rope moulding."""
    x, y = grid(n, 1.); Y = 1 - y; h = np.zeros((n, n))
    for o in (-1, 0, 1):
        X = x - .5 - o; h = np.maximum(h, dome(np.minimum.reduce([leaf(X, Y, (0, .30), np.pi * (.5 + k * .115), .50 - .035 * abs(k) ** 1.4, .048) for k in range(-4, 5)]), .04) * 14); h = np.maximum(h, dome(np.hypot(X, Y - .30) - .085, .085) * 18)
        for s in (-1, 1): P = [(s * .03, .24), (s * .16, .15), (s * .30, .17), (s * .37, .27), (s * .33, .36), (s * .25, .35), (s * .245, .285)]; h = np.maximum(h, dome(curve(X, Y, P, [.030, .030, .028, .025, .022, .02, .026]), .028) * 12)
    X = x - .0 - np.round(x); h = np.maximum(h, dome(np.minimum.reduce([leaf(x - q, Y, (0, .52), np.pi * (.5 + k * .13), .30 - .03 * abs(k), .030) for q in (0, 1) for k in (-1, 0, 1)]), .026) * 9)
    rope = np.abs(Y - .925) - .042; h = np.maximum(h, on(rope, .02) * (7 + 5 * np.abs(np.sin((x * 14 + (Y - .925) * 9) * np.pi)))); h = np.maximum(h, on(np.abs(Y - .055) - .040, .012) * 9); relief('palm', h, 640., BLUE, OCHRE, (st(.80, .86, Y), CREAM))
def wings(n=768):
    """Panel: spread wings on ribbons carrying a crescent and globe, in a pearl ring."""
    x, y = grid(n, 1.); X = np.abs(x * 2 - 1); Y = 1 - y * 2; S = x * 2 - 1; r, t = np.hypot(X, Y), np.arctan2(Y, S); h = np.zeros((n, n)); k = 36; p = np.hypot(((t / (2 * np.pi) * k) % 1 - .5) * 2 * np.pi / k * .80, r - .80) - .052; h = np.maximum(h, dome(p, .052) * 14); h = np.maximum(h, on(np.minimum(np.abs(r - .885), np.abs(r - .715)) - .016, .014) * 11)
    for i in range(7):                                                  # tall feathers, the inner ones longest, tips curling out
        P = [(.085 + .052 * i, -.215 + .012 * i), (.105 + .062 * i, -.02), (.110 + .068 * i, .19 - .016 * i), (.150 + .070 * i, .35 - .050 * i), (.225 + .062 * i, .40 - .062 * i), (.262 + .058 * i, .345 - .062 * i)]; f = curve(X, Y, P, [.026, .032, .034, .031, .024, .014]); h = np.maximum(h, dome(f, .030) * (17 - i * .8)); h -= on(np.abs(f + .030) - .003, .006) * (Y > .02) * 2.2
    for i in range(6): h = np.maximum(h, dome(np.hypot(X - .10 - .058 * i, (Y + .10 - .012 * i) * .8) - .036, .036) * 20); h = np.maximum(h, dome(np.hypot(X - .125 - .060 * i, (Y + .02 - .012 * i) * .8) - .034, .034) * 18.5)
    h = np.maximum(h, dome(curve(X, Y, [(0, -.235), (.22, -.225), (.44, -.16), (.54, -.07)], [.034, .032, .030, .024]), .03) * 20)
    cr = np.maximum(np.hypot(X, Y - .30) - .17, .145 - np.hypot(X, Y - .355)); h = np.maximum(h, dome(cr, .04) * 18); h = np.maximum(h, dome(np.hypot(X, Y - .37) - .085, .085) * 20); h = np.maximum(h, dome(seg(X, Y, (0, -.15), (0, .12), .040, .030), .035) * 16)
    rib = curve(X, Y, [(.04, -.27), (.13, -.36), (.28, -.37), (.40, -.45), (.38, -.57)], [.026, .032, .038, .046, .058]); h = np.maximum(h, dome(rib, .02) * 11 - on(np.abs(np.sin((X * 6 + Y * 9) * np.pi)) * .02 - .006, .01) * (rib < 0) * 3)
    c = np.hypot(X - 1, np.abs(Y) - 1); h = np.maximum(h, dome(np.minimum.reduce([leaf(X, np.abs(Y), (1.0, 1.0), np.pi * (1.25 + q * .09), .36 - .04 * abs(q), .040) for q in (-2, -1, 0, 1, 2)]), .035) * 11 * (r > .93)); h = np.maximum(h, on(.955 - np.maximum(X, np.abs(Y)), .012) * 13); relief('wings', h, 1200., RED, CREAM, (st(.70, .66, r) * st(-.24, -.2, Y), OCHRE))
def leaf_cards(n=1024):
    """Four pictures side by side: two sprays of cypress, a spray of blossom, a spray of broad leaves. Nothing touches the edge of its picture, so a card never shows that it is square."""
    from PIL import Image, ImageDraw
    import os
    g = np.random.default_rng(9); k = 2; im = Image.new('RGBA', (2 * n * k, n * k), (0, 0, 0, 0)); d = ImageDraw.Draw(im); H2 = n / 512; w4 = n * .5
    def room(q, x, y):                                                  # the ragged outline each spray is grown into
        u, v = (x - q * w4) / w4 * 2 - 1, y / n * 2 - 1; a = np.arctan2(v, u); return abs(u) ** 2.6 + abs(v) ** 2.6 < (.93 + .05 * np.sin(a * 5 + q * 2) + .05 * np.sin(a * 11 + q)) ** 2.6 or v > .85 and abs(u) < .25
    def col(c, sh): return tuple(int(255 * min(1, max(0, v * sh))) for v in c) + (255,)
    def twig(q, x, y, a, L, w, dep, lit):
        for i in range(14):
            t = i / 14; x2, y2 = x + np.cos(a) * L / 14, y - np.sin(a) * L / 14
            if not room(q, x2, y2): return
            sh = g.uniform(.72, 1.22) * lit * (.78 + .42 * t); r = w * (1 - .6 * t) * k; c = col((.25 + .05 * t, .36, .17 - .02 * t), sh); d.line([x * k, y * k, x2 * k, y2 * k], fill=c, width=max(2, int(r * 1.3)))
            for s in (-1, 1): b = a + s * .62; e = (x2 + np.cos(b) * r * 1.0 / k * 1.5, y2 - np.sin(b) * r / k * 1.5); d.line([x2 * k, y2 * k, e[0] * k, e[1] * k], fill=col((.29, .40, .18), sh * g.uniform(.8, 1.25)), width=max(2, int(r * .9)))
            if dep and 1 < i < 13 and g.random() < .9: twig(q, x2, y2, a + (1 if i % 2 else -1) * g.uniform(.35, .66), L * (.46 if dep > 1 else .36) * (1.15 - .75 * t), w * .78, dep - 1, lit)
            x, y = x2, y2; a += g.normal(0, .035)
    for q in range(2):
        for lay, lit in ((3, .55), (4, .85), (4, 1.12)):
            for i in range(lay): twig(q, w4 * (.5 + q) + g.uniform(-26, 26) * H2, n * .985, np.pi / 2 + g.uniform(-.42, .42) * (1.1 if lit < .7 else 1), n * g.uniform(.70, .95), 4.4 * H2, 2, lit)
    def petals(x, y, r, a, c, lean, sh=1.):
        for i in range(5):
            b = a + i * 1.2566; u = np.array([np.cos(b), np.sin(b) * lean]); w = np.array([-np.sin(b), np.cos(b) * lean]); s = g.uniform(.86, 1.08) * sh; q = [np.array([x, y]) + (u * l + w * m) * r for l, m in ((.08, 0), (.45, .34), (.85, .36), (1.0, .14), (.90, 0), (1.0, -.14), (.85, -.36), (.45, -.34))]
            d.polygon([tuple(v * k) for v in q], fill=col(c, s)); d.line([(x * k, y * k), tuple((np.array([x, y]) + u * r * .8) * k)], fill=col(c, s * .86), width=k * 2)
        d.ellipse([(x - r * .16) * k, (y - r * .16 * lean) * k, (x + r * .16) * k, (y + r * .16 * lean) * k], fill=(150, 52, 70, 255))
        for i in range(7): b = g.uniform(0, 6.28); e = (x + np.cos(b) * r * .34, y + np.sin(b) * r * .34 * lean); q = 1.5 * H2; d.ellipse([(e[0] - q) * k, (e[1] - q) * k, (e[0] + q) * k, (e[1] + q) * k], fill=(214, 170, 70, 255))
    def blade(o, b, L, w, sh, c=(.36, .45, .19)):                       # one leaf: two halves that catch the light differently, a rib, a little curl at the tip
        u = np.array([np.cos(b), -np.sin(b)]); v = np.array([-u[1], u[0]]); bend = g.normal(0, .10); P = lambda p, m: tuple((o + u * L * p + v * (w * m + L * bend * p * p)) * k); prof = ((0, 0), (.14, .52), (.32, .92), (.52, 1.), (.74, .72), (.90, .30), (1., 0)); a = sh * g.uniform(.9, 1.12)
        for s in (-1, 1): d.polygon([P(p, m * s) for p, m in prof] + [P(p, 0) for p, m in prof[::-1]], fill=col(c, a * (1.10 if s > 0 else .84)))
        d.line([P(p, 0) for p, m in prof], fill=col((.46, .52, .28), a * .95), width=max(2, int(1.1 * H2 * k))); [d.line([P(p, 0), P(p + .16, s * m * .8)], fill=col(c, a * .74), width=k) for p, m in ((.22, .8), (.42, .95), (.62, .8)) for s in (-1, 1)]
    def branch(q, leafy):
        x, y = w4 * (q + .5), n * .985; ends = []
        def go(x, y, a, L, w, dep):
            for i in range(10):
                x2, y2 = x + np.cos(a) * L / 10, y - np.sin(a) * L / 10
                if not room(q, x2, y2): return
                ends.append((x, y, x2, y2, a, dep, w * (1 - .06 * i))); x, y = x2, y2; a += g.normal(0, .10)
                if dep and i in (1, 2, 3, 4, 5, 6, 7, 8): go(x, y, a + (1 if i % 2 else -1) * g.uniform(.45, .95), L * g.uniform(.36, .54) * (1.2 - .07 * i), w * .6, dep - 1)
        for r in (-1.1, -.4, .35, 1.05): go(x + r * 10, y, np.pi / 2 - r * .34, n * .88, 3.4 * H2, 1)
        for lay, lit in ((0, .52), (1, .80), (2, 1.12)):
            for x0, y0, x2, y2, a, dep, w in ends: d.line([x0 * k, y0 * k, x2 * k, y2 * k], fill=col((.27, .19, .14), .6 + .25 * lay), width=max(2, int(w * k)))
            for j in g.permutation(len(ends)):
                _, _, x, y, a, dep, _ = ends[j]
                if leafy:
                    for s in (-1, 1):
                        if g.random() > .52 or y > n * .93: continue
                        L = g.uniform(17, 31) * H2; o = np.array([x + g.normal(0, 5) * H2, y + g.normal(0, 5) * H2]); b = a + s * g.uniform(.4, 1.25)
                        if room(q, o[0] + np.cos(b) * L, o[1] - np.sin(b) * L): blade(o, b, L, L * g.uniform(.20, .30), lit * g.uniform(.85, 1.15), (.40, .46, .17) if g.random() < .25 else (.33, .43, .19))
                elif (y < n * .82 or dep == 0) and g.random() < .55:
                    t = g.uniform(0, 1); r = g.uniform(10, 16) * H2; x1, y1 = x + g.normal(0, 13) * H2, y + g.normal(0, 13) * H2
                    if room(q, x1, y1): petals(x1, y1, r, g.uniform(0, 6), (.97 - .02 * t, .80 + .13 * t, .84 + .10 * t) if g.random() < .85 else (.93, .62, .70), g.uniform(.55, 1), .62 + .34 * lit)
    branch(2, False); branch(3, True)
    im = im.resize((2 * n, n), Image.LANCZOS); a = np.asarray(im).astype(float); m = a[..., 3] > 40; rgb_ = np.concatenate([M.dilate(a[:, q:q + n // 2, :3] / 255 * 1., m[:, q:q + n // 2], 200) for q in range(0, 2 * n, n // 2)], 1); out = np.concatenate([np.clip(rgb_, 0, 1) * 255, a[..., 3:]], -1).round().astype(np.uint8); Image.fromarray(out, 'RGBA').save(f'{M.OUT}/t_leaf.webp', quality=80, method=5, exact=True); print('leaf', os.path.getsize(f'{M.OUT}/t_leaf.webp') // 1024, 'KB', [round(m[:, q:q + n // 2].mean(), 2) for q in range(0, 2 * n, n // 2)])
def shield(n=512):
    x, y = grid(n, 1.); x, y = x * 2 - 1, 1 - y * 2; r, t = np.hypot(x, y), np.arctan2(y, x); f = nz(n, 7, 95, 5); c = tint((n, n), (.27, .040, .028)); k = 28; p = np.hypot(((t / 6.28318 * k) % 1 - .5) * 6.28318 / k * .84, r - .84) - .055; pet = r - (.30 + .22 * np.abs(np.cos(4 * t))); g = lambda q, w=.01: st(w, -w, q)
    for m_, col in ((g(np.abs(r - .84) - .10), (.045, .055, .12)), (g(p), (.58, .50, .36)), (g(np.abs(r - .73) - .014), (.52, .33, .09)), (g(np.abs(r - .95) - .014), (.52, .33, .09)), (g(pet), (.52, .33, .09)), (g(r - (.20 + .16 * np.abs(np.cos(4 * t + 1.5708)))), (.045, .055, .12))): c = lerp(c, tint((n, n), col), m_)
    wear = st(.25, .7, nz(n, 22, 96, 4) + .3 * f); c = lerp(mott(c, (.15, f)), tint((n, n), (.22, .15, .09)), wear * .8); h = nz(n, 30, 97) * .6 - wear * .5; save('shield', h, 840., c)
ALL = ['leaf_cards', 'shield', 'brick', 'plaster', 'rubble', 'earth', 'steppe', 'flags', 'wood', 'marble', 'slab', 'heaven', 'snow', 'rock', 'rose', 'vine', 'palm', 'wings']
if __name__ == '__main__':
    for f in (sys.argv[1:] or ALL): globals()[f]()
