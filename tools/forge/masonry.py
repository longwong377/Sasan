"""What people build with: brick, field stone, dressed stone, plaster, boards, polished floors. Usage: masonry.py [name ...]"""
import sys
import numpy as np
from matter import *

def box(x, y, hx, hy, r): qx, qy = np.abs(x) - hx + r, np.abs(y) - hy + r; return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def courses(n, mm, seed, heights, wide, wob, gap, slack=.0, round_=(8, 20), bond=None):
    """Rows of blocks. heights: list of row heights (scaled to fit); wide(r, row height) -> a block's width. wob: two wrapped fields that bend the joints. Returns distance to a block's edge (negative inside), numbers, how many, place within the block."""
    r = np.random.default_rng(seed); hs = np.array(heights, float); hs = hs / hs.sum() * mm; Y = np.concatenate([[0], np.cumsum(hs)]); y, x = (np.mgrid[0:n, 0:n] + .5) * mm / n; v = (y + wob[1]) % mm; j = np.clip(np.searchsorted(Y, v, side='right') - 1, 0, len(hs) - 1); d = np.full((n, n), 99., np.float32); num = np.zeros((n, n), np.int32); U = np.zeros((n, n), np.float32); V = U.copy(); k = 0
    for q in range(len(hs)):
        if bond: w = np.full(bond, mm / bond); o = (q % 2) * mm / bond / 2
        else:
            w = []; left = mm
            while left > 0:
                a = min(wide(r, hs[q]), left)
                if left - a < hs[q] * .5: a = left
                w.append(a); left -= a
            w = np.array(w); o = r.uniform(0, mm)
        X = np.concatenate([[0], np.cumsum(w)]); on = j == q; u = (x[on] + wob[0][on] + o) % mm; i = np.clip(np.searchsorted(X, u, side='right') - 1, 0, len(w) - 1); m = len(w); cut = r.uniform(0, slack, m); du = u - (X[i] + w[i] / 2) + (r.uniform(-1, 1, m) * slack * 12)[i]; dv = v[on] - (Y[q] + hs[q] / 2) + (r.uniform(-1, 1, m) * cut * hs[q] * .4)[i]; sl = (r.uniform(-1, 1, m) * slack * .4)[i]
        d[on] = box(du + dv * sl, dv + du * sl * .5, w[i] / 2 - gap - (cut * 10)[i], hs[q] / 2 * (1 - cut[i] * .4) - gap, r.uniform(*round_, m)[i]); num[on] = k + i; U[on] = du / w[i] * 2; V[on] = dv / hs[q] * 2; k += m
    return d, num, k, U, V

def lime(n, seed, base, k=1.):
    """Mortar and gypsum: sand grains in a pale paste."""
    g, e, i, m = cells(n, 260, 260, seed, 1., .25); grain = np.sqrt(np.maximum(1 - (g / (.22 + .34 * pick(i, m, seed + 1))) ** 2, 0)) * (pick(i, m, seed + 2) > .4); b = cloud(n, seed + 3, 18, 300, 1.5)
    return b * 1.6 * k + grain * 1.6 + cloud(n, seed + 4, 200, None, .7) * .35, mix(flat(n, base), flat(n, (.36, .29, .215)) * pick(i, m, seed + 5, .55, 1.25)[..., None], (grain > .25) * .42) * (1 + .09 * b + .07 * cloud(n, seed + 6, 4, 40))[..., None]
def drips(n, seed, k=1.): return st(.35, 1.9, cloud(n, seed, 12, 240, 1.4, 0, .07) + .55 * cloud(n, seed + 1, 3, 14)) * k

def brick(n=2048):
    """Baked brick, laid by hand: no two the same size or fired alike, corners knocked off, mortar worn back."""
    mm = 1920; w = (cloud(n, 1, 14, 220, 2.2) * 3.0, cloud(n, 2, 10, 220, 2.2) * 3.0); d, i, k, U, V = courses(n, mm, 3, [1] * 20, None, w, 9, .16, (5, 14), 6); f = cloud(n, 4, 90, None, .9); g = cloud(n, 5, 30, 400, 1.6); chip = st(.7, 1.6, cloud(n, 6, 34, 300, 1.8) + .5 * st(-22, 0, d)) * 20; d = d + chip + f * .5; on = st(1.6, -1.6, d)
    pits, e, j, q = cells(n, 190, 190, 7, 1., .4); pit = np.maximum(1 - (pits / (.50 * pick(j, q, 8))) ** 2, 0) * (pick(j, q, 9) > .74); straw, J, W, m = blades(np.zeros((n, n), np.float32), mm, 10, 5200, (8, 34), (1.4, 2.6), None, None, (0, 0), .3); dent = (J >= 0) * (on > .9); face = pick(i, k, 11, -2.6, 2.6) + U * pick(i, k, 12, -1.6, 1.6) + V * pick(i, k, 13, -1.2, 1.2) + g * .9 + f * .32 - pit * 2.8 - dent * .9 - 9 * (1 - st(0, -9, d)) ** 2
    lh, lc = lime(n, 20, (.545, .475, .375)); h = lerp(lh * 1.1 - 9 + 3.5 * cloud(n, 21, 5, 30), face, on)
    pal = np.array([(.46, .285, .165), (.52, .345, .205), (.39, .215, .125), (.565, .415, .27), (.31, .175, .115), (.47, .32, .215), (.40, .30, .20)], np.float32); r = np.random.default_rng(14); base = pal[r.choice(7, k, p=[.26, .22, .16, .11, .07, .10, .08])] * r.uniform(.84, 1.14, (k, 1)); c = base[i] * (1 + .10 * f + .11 * g)[..., None]; heart = st(.1, 1.5, cloud(n, 15, 8, 60) - .6 * U * U); c = mix(c, c * rgb(.70, .66, .66), heart * .6 * pick(i, k, 16)); c = mix(c, c * .5, pit * .8); c = mix(c, c * .82, dent * .7); salt = st(.5, 1.9, cloud(n, 17, 5, 120, 1.7)); c = mix(c, flat(n, (.60, .53, .43)), salt * .38 * st(-.5, 1, g)); c = mix(lc, c, on); ao = shade(h, mm)
    save('brick', h, mm, crisp(c, h, mm, .16) * (1 - .30 * drips(n, 18))[..., None] * (ao ** .8 * .55 + .45)[..., None], ao)
def lerp(a, b, t): return a * (1 - t) + b * t

def face_of(n, i, k, U, V, d, seed, strong=1.):
    """The dressed or broken face of a stone: a bulge, tool marks at each mason's own angle, spalls, cracks, weather pits."""
    y, x = np.mgrid[0:n, 0:n] / n; f = cloud(n, seed, 90, None, .9); g = cloud(n, seed + 1, 16, 260, 1.7); a = pick(i, k, seed + 2, .3, 1.3) * np.where(pick(i, k, seed + 3) > .5, 1, -1); ph = (x * np.cos(a) + y * np.sin(a)) * 95 + cloud(n, seed + 4, 14, 90, 2) * .5; tool = np.maximum(np.sin(ph * 6.283), -.2) * st(-.4, .9, cloud(n, seed + 5, 12, 70)) * pick(i, k, seed + 6); p, e, j, q = cells(n, 120, 120, seed + 7, 1., .4); pit = np.maximum(1 - (p / (.75 * pick(j, q, seed + 8) ** 2 + .02)) ** 2, 0) * (pick(j, q, seed + 9) > .60)
    cr = st(.045, .0, ridge(n, seed + 10, 3, 5)) * (pick(i, k, seed + 11) > .55); O = cells(n, 22, 22, seed + 12, 1., .35, None, True); spall = (pick(O[1 + 1], O[3], seed + 13) > .80) * st(0, .10, O[1]); return dict(h=g * 1.0 * strong + f * .24 + tool * 1.5 - pit * 3.0 - cr * 5 - spall * (3 + O[4][1] * 3), f=f, g=g, pit=pit, crack=cr, tool=tool, spall=spall)
LIMESTONE = np.array([(.455, .395, .310), (.505, .450, .365), (.400, .345, .272), (.475, .400, .300), (.43, .39, .325), (.53, .475, .385), (.375, .315, .245)], np.float32)
def weathered(n, c, F, seed, li=1.):
    c = c * (1 + .10 * F['f'] + .13 * F['g'])[..., None]; c = mix(c, c * .48, np.clip(F['pit'] * .8 + F['crack'] * .75, 0, 1)); c = mix(c, c * rgb(1.10, 1.07, 1.02), F['spall'] * .8); stain = st(.2, 1.7, cloud(n, seed, 4, 160, 1.8)); c = mix(c, c * rgb(.60, .55, .49), stain * .62); c = mix(c, c * rgb(1.14, .92, .68), st(.6, 1.8, cloud(n, seed + 1, 4, 90, 1.8)) * .5)
    s1 = st(1.75, 2.1, cloud(n, seed + 2, 40, 420, 1.3) + .9 * cloud(n, seed + 3, 4, 16)) * li; c = mix(c, flat(n, (.43, .435, .35)) * (1 + .15 * F['f'])[..., None], s1 * .62); s2 = st(1.95, 2.2, cloud(n, seed + 4, 60, 420, 1.3) + .8 * cloud(n, seed + 5, 4, 16)) * li; return mix(c, flat(n, (.43, .28, .085)), s2 * .5)

def flags(n=2048):
    """Dressed limestone: walls of forts, paving, bridge decks. Edges knocked round by centuries, joints full of grit."""
    mm = 3600; w = (cloud(n, 41, 6, 120, 2.4) * 5, cloud(n, 42, 6, 120, 2.4) * 5); d, i, k, U, V = courses(n, mm, 43, [.62, .50, .74, .56, .66, .52], lambda r, h: r.uniform(620, 1220), w, 7, .06, (12, 40)); F = face_of(n, i, k, U, V, d, 400, 1.25); chip = st(.5, 1.7, cloud(n, 44, 26, 260, 1.9) + .8 * st(-70, 0, d)) * 46 * st(-90, -5, d); d = d + chip * .8 + F['f'] * .5; on = st(3, -3, d); edge = (1 - st(0, -26, d)) ** 2
    h = lerp(-15 + cloud(n, 45, 60, 700, 1.3) * 2.4, pick(i, k, 46, -5, 5) + U * pick(i, k, 47, -3, 3) + V * pick(i, k, 48, -3, 3) + F['h'] * 1.35 - edge * 13, on); H, I, m, P = stones(h, mm, 49, [(24000, 2.4, 6), (3200, 6, 15)], st(.75, .1, on) * .95 + .025, (.4, .7), (.2, .5)); s = (I >= 0).astype(np.float32)
    r = np.random.default_rng(50); c = (LIMESTONE[r.integers(0, 7, k)] * r.uniform(.86, 1.12, (k, 1)))[i]; c = weathered(n, c, F, 420); grit = mix(flat(n, (.215, .165, .115)), flat(n, (.36, .29, .21)), st(-1, 1.4, cloud(n, 51, 30, 500, 1.3))); c = mix(grit, c, on); sc = (LIMESTONE[r.integers(0, 7, m + 1)] * r.uniform(.6, 1.1, (m + 1, 1)))[I]; c = mix(c, sc, s * .8); ao = shade(H, mm); save('flags', H, mm, crisp(c, H, mm, .20) * (ao ** .8 * .6 + .4)[..., None], ao)

def rubble(n=2048):
    """Field stones in rough courses, sunk in gypsum that was smeared over the joints and has since worn back."""
    mm = 2400; r = np.random.default_rng(21); w = (cloud(n, 22, 6, 120, 2.0) * 11, cloud(n, 23, 5, 120, 2.0) * 11); d, i, k, U, V = courses(n, mm, 24, r.uniform(.6, 1.6, 13), lambda r, h: np.clip(h * r.uniform(.7, 2.2), 90, 520), w, 5, .34, (22, 60)); F = face_of(n, i, k, U, V, d, 500, 1.5); O = cells(n, 34, 34, 25, 1., .25, None, True); fac = pick(O[2], O[3], 26, -7, 7) + O[4][0] * pick(O[2], O[3], 27, -11, 11) + O[4][1] * pick(O[2], O[3], 28, -11, 11)
    d = d + cloud(n, 29, 30, 300, 1.9) * 4 + st(.6, 1.6, cloud(n, 30, 24, 160)) * 18 * st(-60, 0, d); smear = st(.15, 1.3, cloud(n, 31, 3, 60, 1.9)); lap = d + smear * 34; on = st(3, -4, lap); dome = np.sqrt(1 - (1 - np.clip(-d / 52, 0, 1)) ** 2); lh, lc = lime(n, 520, (.50, .435, .345)); h = lerp(lh * 1.5 + smear * 12 + cloud(n, 32, 8, 60, 2) * 4, 2 + 30 * dome + pick(i, k, 33, -9, 12) + fac * dome + F['h'] * 1.0 * dome, on)
    pal = np.concatenate([LIMESTONE * .98, [(.36, .315, .26), (.42, .315, .22), (.30, .27, .24)]]).astype(np.float32); c = (pal[r.integers(0, 10, k)] * r.uniform(.78, 1.16, (k, 1)))[i] * (1 + .24 * (pick(O[2], O[3], 34) - .5))[..., None]; c = weathered(n, c, F, 540); wash = st(-.5, 1.5, cloud(n, 35, 10, 200, 1.6)); c = mix(c, lc * .92, wash * .30); c = mix(lc, c, on); ao = shade(h, mm)
    save('rubble', h, mm, crisp(c, h, mm, .20) * (1 - .28 * drips(n, 36))[..., None] * (ao ** .9 * .66 + .34)[..., None], ao)

def plaster(n=2048):
    """Gypsum plaster put on by hand: trowel sweeps, hair cracks, a second coat flaking off the first, rain and soot down it."""
    mm = 3200; y, x = np.mgrid[0:n, 0:n] / n; a, b, f = cloud(n, 1, 2, 16, 2.2), cloud(n, 2, 12, 200, 1.8), cloud(n, 3, 200, None, .7); O = cells(n, 9, 13, 4, 1., .5, None, True); ang = pick(O[2], O[3], 5, -.9, .9); arc = (O[4][0] * np.cos(ang) + O[4][1] * np.sin(ang)) + .35 * O[4][0] ** 2; sweep = cloud(n, 6, 60, 500, 1.2, 78, .10) * .30 + np.sin(arc * 34 + b * .8) * .28 * st(.6, .2, O[0])
    big = cells(n, 5, 6, 7, 1., .16, 9); small = cells(n, 15, 17, 8, 1., .13, 28); net = st(.2, 1.2, cloud(n, 9, 3, 16)); crack = np.maximum(st(.010, .002, big[1]) * st(-.6, .3, cloud(n, 10, 5, 30)), st(.016, .003, small[1]) * net * .7); g, e, i, k = cells(n, 210, 210, 11, 1., .3); pit = np.maximum(1 - (g / (.6 * pick(i, k, 12) + .03)) ** 2, 0) * (pick(i, k, 13) > .86)
    fl = cloud(n, 14, 3, 90, 2.5) + .5 * st(.10, .0, big[1]); gone = st(1.62, 1.66, fl); lip = st(1.35, 1.62, fl) * (1 - gone); under, uc = lime(n, 40, (.475, .385, .275), 1.2); chaff, J, W, m = blades(np.zeros((n, n), np.float32), mm, 41, 9000, (10, 45), (1.4, 2.8), None, None, (0, 0), .3); ch = (J >= 0).astype(np.float32); h = lerp(a * 4.5 + b * 1.5 + f * .28 + sweep * 1.5 - crack * 5 - pit * 2.6 + lip * 1.4, a * 4.5 - 6.5 + under * 1.1 + ch * .9, gone)
    c = mix(flat(n, (.655, .580, .465)), flat(n, (.535, .450, .335)), st(-1.2, 1.4, a * .5 + b * .8)); c = c * (1 + .035 * f + .055 * sweep)[..., None]; c = mix(c, c * rgb(.66, .58, .49), st(.3, 1.8, cloud(n, 15, 3, 140, 1.8)) * .55); c = c * (1 - .34 * drips(n, 16))[..., None]; c = mix(c, c * .40, np.clip(crack + pit * .7, 0, 1)); uc = mix(uc, flat(n, (.50, .41, .25)), ch * .6); c = mix(c, uc * .92, gone); c = mix(c, c * 1.10, lip * .7); ao = shade(h, mm); save('plaster', h, mm, crisp(c, h, mm, .10) * (ao ** .8 * .55 + .45)[..., None], ao)

def wood(n=1024):
    """Sawn boards gone grey and brown: grain that parts round knots, splits, square nails weeping rust."""
    mm = 1200; k = 6; y, x = (np.mgrid[0:n, 0:n] + .5) / n; j = np.floor(x * k + .010 * cloud(n, 50, 3, 20, 2.)).astype(int) % k; u = (x * k) % 1 - .5; r = np.random.default_rng(51); X = x * mm + pick(j, k, 52, 0, 900); dy = np.zeros((n, n)); knot = np.zeros((n, n)); ring = np.zeros((n, n))
    for q in range(k):
        for _ in range(r.integers(1, 3)): cx, cy, R = r.uniform(-.28, .28), r.random(), r.uniform(7, 17); ax = (u - cx) * mm / k; ay = ((y - cy + .5) % 1 - .5) * mm; z = np.hypot(ax, ay * .55); s = j == q; dy = dy + s * np.sign(ax) * R * 1.7 * np.exp(-(z / (R * 2.6)) ** 1.4); knot = np.maximum(knot, s * st(R * 1.05, R * .8, z)); ring = np.where(s & (z < R * 1.4), np.sin(z * 2.6), ring)
    t = (X - dy + cloud(n, 53, 2, 12, 2.4, 0, .4) * 7); late = np.abs(((t / 7.5 + .6 * cloud(n, 54, 3, 16, 2.2, 0, .12)) % 1) - .62); late = st(.30, .02, late); fib = cloud(n, 55, 90, None, .7, 0, .035); fib2 = cloud(n, 56, 30, 400, 1.2, 0, .05); split = st(1.9, 2.5, cloud(n, 57, 24, 240, 1.3, 0, .022) + .5 * cloud(n, 58, 3, 9)); split = split * (1 - knot); gap = st(.470, .490, np.abs(u) + .004 * cloud(n, 59, 10, 90)); late = lerp(late, st(-.3, .6, ring), knot)
    ny = [(.17, -.26), (.17, .27), (.78, -.25), (.78, .24)]; nail = np.zeros((n, n)); weep = np.zeros((n, n))
    for q in range(k):
        for a, b in ny: ax = (u - b - r.uniform(-.05, .05)) * mm / k; ay = ((y - a + r.uniform(-.01, .01) + .5) % 1 - .5) * mm; s = j == q; e = np.maximum(np.abs(ax), np.abs(ay)); nail = np.maximum(nail, s * st(5.4, 4.2, e)); weep = np.maximum(weep, s * st(9, 0, np.abs(ax)) * st(-6, 6, ay) * st(90, 10, ay) + s * st(14, 4, e) * .8)
    h = late * .9 + fib * .35 + fib2 * .3 - split * 5 - gap * 11 + pick(j, k, 60, -1.6, 1.6) - 3 * st(.42, .5, np.abs(u)) + nail * 1.6 + knot * .8; c = mix(flat(n, (.265, .180, .108)), flat(n, (.120, .076, .044)), np.clip(late * .8 + .12 * fib2, 0, 1)); c = c * pick(j, k, 61, .72, 1.25)[..., None] * (1 + .12 * fib + .07 * fib2)[..., None]; grey = st(-.6, 1.4, cloud(n, 62, 3, 60, 1.7)); c = mix(c, (c.mean(-1, keepdims=True) * rgb(1.30, 1.24, 1.14)), grey * .55); c = mix(c, c * .55, knot * .55); c = mix(c, flat(n, (.16, .070, .030)), weep * .55); c = mix(c, c * .22, np.clip(split + gap, 0, 1) * .9); c = mix(c, flat(n, (.085, .070, .060)), nail * .9); ao = shade(h, mm); save('wood', h, mm, c * (ao * .5 + .5)[..., None], ao)

def polish(n, seed, pale, ink, rust, turn=0.):
    """Veined stone: long torn veins, a cloud in the ground, fine crackle between."""
    a, b = cloud(n, seed, 2, 90, 2.4, turn, .55), cloud(n, seed + 1, 3, 120, 2.2, turn + 20, .6); v1 = np.exp(-np.abs(a + .25 * b) * 15); v2 = np.exp(-np.abs(b - .5 + .4 * a) * 26) * .7; v3 = np.exp(-np.abs(cloud(n, seed + 2, 7, 160, 1.9, turn, .6)) * 30) * .45; fog = st(-1.2, 1.6, cloud(n, seed + 3, 3, 200, 2.0)); c = mix(flat(n, pale), flat(n, np.array(pale) * .80), fog * .8); c = c * (1 + .035 * cloud(n, seed + 4, 160, None, .8))[..., None]; c = mix(c, flat(n, rust), np.exp(-np.abs(a + .25 * b) * 3.4) * .26); return mix(c, flat(n, ink), np.clip(np.maximum(np.maximum(v1, v2), v3), 0, 1) * .62)
def worn(n, seed):
    s, J, W, m = blades(np.zeros((n, n), np.float32), 1000., seed, 2600, (14, 190), (.5, .9), None, None, (0, 0), .12); return (J >= 0) * pick(np.maximum(J, 0), m + 1, seed + 1) * st(-.4, 1., cloud(n, seed + 2, 4, 30))
def marble(n=2048):
    """Cut floor of three stones: circles, squares and eight-petalled flowers, scratched by a thousand feet."""
    mm = 4800; y, x = (np.mgrid[0:n, 0:n] + .5) / n * 4.8; k = 4; w = 1.2; i, j = np.floor(x / w).astype(int), np.floor(y / w).astype(int); u, v = x - (i + .5) * w, y - (j + .5) * w; I = i % k + k * (j % k); dark = ((i + j) % 2 == 1); P = [polish(n, 700 + 10 * q, (.62, .565, .475), (.33, .27, .215), (.52, .39, .25), t) for q, t in enumerate((0, 90))]; pale = mix(P[0], P[1], (pick(I, 16, 71) > .5).astype(float)); green = polish(n, 730, (.052, .098, .074), (.30, .36, .30), (.075, .11, .06), 40); red = polish(n, 740, (.170, .045, .036), (.46, .30, .24), (.23, .08, .05), 70)
    rr = np.hypot(u, v); th = np.arctan2(v, u); b1 = np.abs(box(u, v, .47, .47, 0)) - .028; b2 = np.abs(rr - .30) - .016; pet = rr - .20 * np.abs(np.cos(4 * th)) - .03; q = np.minimum(np.minimum(b1, b2), pet); e = .0016; into = st(e, -e, q); ground = np.where(dark[..., None], green, pale * pick(I, 16, 72, .86, 1.08)[..., None]); other = np.where(dark[..., None], pale, red); c = mix(ground, other, into); joint = np.maximum(st(.0042, .0016, np.abs(q)) * .75, st(-.0045, -.0015, box(u, v, w / 2, w / 2, 0))); jag = st(1.2, 1.9, cloud(n, 73, 50, 500, 1.4)) * st(.016, .0, np.minimum(np.abs(q), np.abs(box(u, v, w / 2, w / 2, 0)))); scr = worn(n, 74); dirt = st(.1, 1.6, cloud(n, 75, 4, 200, 1.7)); h = -joint * 1.6 - jag * 3 - scr * .25 + cloud(n, 76, 3, 12, 2) * .8 + pick(I, 16, 77, -.5, .5); c = mix(c, flat(n, (.10, .078, .056)), np.clip(joint * .8 + jag * .6, 0, 1)); c = mix(c, c * rgb(.72, .64, .53), dirt * .42); c = mix(c, c * 1.25 + .02, scr * .4); save('marble', h, mm, c, np.clip(1 - joint * .5 - jag * .4 - dirt * .10, 0, 1))
def slab(n=2048):
    """Wall facing: tall veined slabs, sawn and opened like a book, between thin dark strips."""
    mm = 2400; y, x = (np.mgrid[0:n, 0:n] + .5) / n * 2.4; p = polish(n, 760, (.535, .455, .355), (.265, .165, .125), (.47, .27, .16), 62); half = p[:, :n // 2]; c = np.concatenate([half[:, ::-1], half], 1); u = np.abs(x - 1.2); e = np.minimum(np.minimum(x, 2.4 - x), np.minimum(y, 2.4 - y)); strip = np.maximum(st(.053, .050, e), st(.0195, .0175, u)); dk = polish(n, 780, (.105, .042, .036), (.34, .22, .18), (.14, .05, .04), 20); c = mix(c, dk, strip); gap = np.maximum(st(.0030, .0010, np.abs(e - .0515)), st(.0030, .0010, np.abs(u - .0185))); jag = st(1.3, 1.9, cloud(n, 781, 50, 500, 1.4)) * st(.014, 0, np.minimum(np.abs(e - .0515), np.abs(u - .0185))); grime = st(.2, 1.8, cloud(n, 782, 3, 160, 1.7)); h = -gap * 2 - jag * 3 + cloud(n, 783, 5, 30, 2) * .35 + strip * .8; c = mix(c, flat(n, (.09, .065, .05)), np.clip(gap * .8 + jag * .6, 0, 1)); c = c * (1 - .22 * drips(n, 784) - .16 * grime)[..., None]; save('slab', h, mm, c, np.clip(1 - gap * .5 - jag * .4, 0, 1))

ALL = ['brick', 'flags', 'rubble', 'plaster', 'wood', 'marble', 'slab']
if __name__ == '__main__':
    for k in sys.argv[1:] or ALL: globals()[k]()
