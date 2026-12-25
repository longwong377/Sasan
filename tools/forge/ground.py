"""Grounds and rock, piled up from real things. Usage: ground.py [earth steppe rock snow] """
import sys
import numpy as np
from matter import *

STONE = np.array([(.36, .32, .27), (.44, .40, .34), (.27, .245, .215), (.40, .315, .225), (.50, .455, .385), (.31, .235, .175), (.22, .205, .19), (.42, .36, .27)], np.float32)
def coat(I, k, seed, n, grain):
    """Every stone its own colour, its own lightness, a grain running through it."""
    r = np.random.default_rng(seed); c = STONE[r.integers(0, len(STONE), k + 1)] * r.uniform(.72, 1.22, (k + 1, 1)) * (1 + r.normal(0, .035, (k + 1, 3))); return c[I] * (1 + .13 * grain + .10 * cloud(n, seed + 5, 180, None, .8))[..., None]

def soil(n, mm, seed, dark, light, coarse=1.):
    a, b = cloud(n, seed, 2, 24, 2.2), cloud(n, seed + 1, 12, 160, 1.8); c = cloud(n, seed + 2, 120, None, .7); clod, e, i, k = cells(n, 70, 70, seed + 3, 1., .55); lump = np.maximum(1 - (clod / (.30 + .45 * pick(i, k, 4))) ** 2, 0) * (pick(i, k, 5) > .45); s1, _, i2, k2 = cells(n, 230, 230, seed + 7, 1., .3); crumb = np.sqrt(np.maximum(1 - (s1 / (.25 + .35 * pick(i2, k2, 6))) ** 2, 0)) * (pick(i2, k2, 8) > .35)
    h = a * 7 + b * 3.0 * coarse + c * .55 + lump * 5.5 * coarse * st(-1, .8, b + a) + crumb * 2.4; tone = st(-1.6, 1.6, a * .55 + b * .75 + lump * .8 - .3); col = mix(flat(n, dark), flat(n, light), tone) * (1 + .10 * c + .11 * (pick(i2, k2, 9) - .5) * (crumb > 0) + .07 * cloud(n, seed + 11, 30, 400, 1.))[..., None]; return h, col, a, b

def earth(n=2048):
    """Trodden yard earth: grit, gravel pressed in, bits of straw, cracked where water stood."""
    mm = 3000; h, c, a, b = soil(n, mm, 31, (.215, .148, .092), (.455, .345, .230)); wet = st(.3, 1.5, -a - .3 * b); _, e, i, k = cells(n, 26, 26, 60, .95, .30); mud = st(.25, .8, wet); crack = st(.040, .006, e) * mud * st(-.6, .5, cloud(n, 63, 9, 60)); h = h * (1 - .62 * mud) + mud * (pick(i, k, 3, -1.5, 1.5) + 2.2 * st(0, .3, e)) - crack * 9; c = mix(c, flat(n, (.375, .292, .205)) * (1 + .07 * b + .10 * (pick(i, k, 4) - .5))[..., None], mud * .85) * (1 - .62 * crack)[..., None]
    grav = st(-.8, 1.4, cloud(n, 70, 3, 40, 1.8) - 1.2 * mud); g = cloud(n, 71, 60, 900, 1.1); H, I, k, P = stones(h, mm, 72, [(42000, 2.2, 5), (9000, 5, 13), (1100, 13, 36)], .16 + .84 * grav, (.45, .85), (.25, .75)); on = (I >= 0).astype(np.float32); sc = coat(I, k, 73, n, g); up = np.clip(H - h, 0, None); dust = st(5, .3, up) * .55 + .08; c = mix(c, mix(sc, c * 1.10, dust), on); H = H + on * g * .35
    S, J, W, k = blades(H, mm, 74, 5200, (12, 70), (1.2, 2.6), st(-.6, 1.8, cloud(n, 75, 3, 30)), None, (0, 3)); s = (J >= 0).astype(np.float32); r = np.random.default_rng(76); sc = np.array([(.55, .44, .25), (.42, .32, .17), (.62, .53, .34)], np.float32)[r.integers(0, 3, k + 1)] * r.uniform(.7, 1.1, (k + 1, 1)); c = mix(c, sc[J].astype(np.float32), s * .85); H = S; ao = shade(H, mm); save('earth', H, mm, crisp(c, H, mm, .22) * (ao ** .8 * .55 + .45)[..., None], ao)

def steppe(n=2048):
    """Last year's grass lying every way over stony ground, this year's coming through."""
    mm = 4000; h, c, a, b = soil(n, mm, 131, (.150, .108, .070), (.360, .272, .180), 1.2); grav = st(.1, 1.6, cloud(n, 140, 3, 40, 1.8)); H, I, k, P = stones(h, mm, 141, [(26000, 3, 7), (6000, 7, 18), (620, 18, 55)], .14 + .86 * grav, (.45, .8), (.3, .7)); on = (I >= 0).astype(np.float32); c = mix(c, mix(coat(I, k, 142, n, cloud(n, 143, 60, 900, 1.1)), c, .14), on)
    thick = st(-1.1, .9, cloud(n, 144, 3, 60, 1.7) - .7 * grav); lie = cloud(n, 145, 2, 8, 2) * 1.6; r = np.random.default_rng(146)
    for seed, k, L, w, pal, lo, hi in ((150, 60000, (30, 110), (2.2, 4.6), ((.235, .175, .098), (.180, .130, .078), (.290, .225, .125)), .55, 1.), (151, 70000, (30, 130), (2., 4.4), ((.46, .375, .205), (.385, .315, .165), (.56, .475, .285), (.335, .285, .140)), .7, 1.15), (152, 26000, (30, 120), (2.4, 5.), ((.205, .235, .088), (.285, .295, .115), (.150, .185, .072)), .75, 1.2), (153, 15000, (30, 120), (1.8, 3.4), ((.64, .56, .37), (.56, .47, .27)), .85, 1.15)):
        grow = thick if seed != 152 else thick * st(-.5, 1.1, cloud(n, 147, 3, 26, 1.8)); H, J, W, k = blades(H, mm, seed, k, L, w, grow, lie, (2, 13)); s = (J >= 0).astype(np.float32); p = np.array(pal, np.float32); q = p[r.integers(0, len(p), k + 1)] * r.uniform(lo, hi, (k + 1, 1)); c = mix(c, (q[J] * (.80 + .36 * W[..., None])).astype(np.float32), s)
    ao = shade(H, mm); save('steppe', H, mm, c * (ao ** 1. * .62 + .38)[..., None], ao)

def rock(n=2048):
    """A weathered face: beds of hard and soft stone, broken along its joints, split and split again."""
    mm = 6000; y, x = np.mgrid[0:n, 0:n] / n; bend = cloud(n, 91, 2, 12, 2.4) * .030 + cloud(n, 92, 10, 120, 1.9) * .006; Y = (y + bend) * 17; bed = np.floor(Y).astype(int) % 17; f = Y % 1; hard = np.random.default_rng(93).uniform(-1, 1, 17)[bed]; ledge = st(0, .16, f) * st(1, .80, f)
    h = hard * 55 + ledge * 46 - 60 + cloud(n, 94, 2, 16, 2.2) * 60; c0 = 0
    for a, b, s, wob, tilt, off, gap in ((6, 10, 95, .22, 95, 50, 26), (15, 24, 98, .20, 52, 22, 9), (40, 58, 101, .18, 22, 8, 3), (105, 140, 104, .16, 8, 3, 1)):
        d, e, i, k, O = cells(n, a, b, s, .98, wob, a, True); h = h + pick(i, k, s, -off, off) + O[0] * pick(i, k, s + 1, -tilt, tilt) + O[1] * pick(i, k, s + 2, -tilt * .5, tilt * 1.3) - gap * st(.06, .0, e) * (pick(i, k, s + 6) > .35); c0 = c0 + (pick(i, k, s + 3) - .5) * (.30 if a > 7 else .22)
    fine = cloud(n, 110, 90, None, 1.0); h = h + fine * 2.2 + cloud(n, 111, 30, 400, 1.6) * 5; h = h - 10 * st(.05, .0, ridge(n, 112, 4, 3)) * st(0, 1, cloud(n, 120, 3, 20)); ao = shade(h, mm); w = h - G(h, 60); lo = h - G(h, 9)
    c = mix(flat(n, (.255, .215, .170)), flat(n, (.415, .355, .280)), st(-1.2, 1.2, hard + c0 * 1.4)); c = c * (1 + .55 * c0 + .09 * fine)[..., None]; iron = st(.4, 1.6, cloud(n, 113, 3, 60, 1.8, 90, .35)); c = mix(c, c * rgb(1.18, .80, .52), iron * .65); c = mix(c, flat(n, (.50, .435, .345)) * (1 + .1 * fine)[..., None], st(4, 22, lo) * .42)      # rust, and dust on every ledge
    run = st(.2, 1.7, cloud(n, 114, 10, 260, 1.4, 0, .10)) * st(-1, 1, cloud(n, 115, 3, 12)); c = c * (1 - .48 * run)[..., None]; spots = cloud(n, 116, 40, 420, 1.3) + .9 * cloud(n, 117, 4, 16) ; li = st(1.55, 1.95, spots) * st(.45, .8, ao); c = mix(c, flat(n, (.40, .405, .315)) * (1 + .16 * fine)[..., None], li * .65); li2 = st(1.7, 2.0, cloud(n, 118, 50, 420, 1.3) + .8 * cloud(n, 119, 4, 16)) * st(.5, .8, ao); c = mix(c, flat(n, (.40, .245, .070)), li2 * .6)
    save('rock', h, mm, crisp(c, h, mm, .25) * (ao ** .9 * .60 + .40)[..., None], ao)

def tracks(h, mm, seed, walks, deep=30):
    """Boots go through: heel and sole sunk with steep walls, the snow pushed up round the rim and kicked forward at the toe. Everything wraps round the tile."""
    n = len(h); r = np.random.default_rng(seed); px = n / mm; R = int(260 * px); g = np.mgrid[-R:R, -R:R].astype(np.float32) / px; low = np.zeros_like(h); up = np.zeros_like(h)
    for x, y, way, steps in walks:
        for k in range(steps):
            a = way + r.normal(0, .10); x += np.cos(way) * r.uniform(620, 760); y += np.sin(way) * r.uniform(620, 760); way += r.normal(0, .10); side = 1 if k % 2 else -1; cx, cy = x - np.sin(way) * side * 95, y + np.cos(way) * side * 95; u = g[1] * np.cos(a) + g[0] * np.sin(a); v = -g[1] * np.sin(a) + g[0] * np.cos(a); wob = 6 * np.sin(u * .035 + k) + 5 * np.sin(v * .06 + 2 * k)
            sole = np.hypot((u - 48) / 1.75, v + 4 * side) - 46; heel = np.hypot((u + 88) / 1.12, v) - 36; d = np.minimum(np.minimum(sole, heel), np.maximum(np.abs(v) - 30, np.abs(u + 20) - 80)) + wob * .8; dd = deep * r.uniform(.6, 1.15); hole = dd * st(7, -9, d) * (1 - .22 * st(-60, 110, u)); rim = dd * .34 * np.exp(-((d - 16) / 15) ** 2) * (1 + .9 * st(60, 170, u))
            iy, ix = (np.arange(-R, R) + int(cy * px)) % n, (np.arange(-R, R) + int(cx * px)) % n; q = np.ix_(iy, ix); low[q] = np.maximum(low[q], hole); up[q] = np.maximum(up[q], rim)
    return low, up * (low < 2)
def snow(n=2048):
    """Old snow: long drifts with one steep side, a crust the sun has made and the frost has cracked, the boots of everybody who came to the fire."""
    mm = 4000; a = cloud(n, 81, 1, 7, 2.6); y, x = np.mgrid[0:n, 0:n] / n; bend = .055 * cloud(n, 82, 2, 9, 2.6) + .010 * cloud(n, 79, 8, 40, 2.2); f = ((x + 3 * y) * 2 + bend * 6) % 1; f2 = ((2 * x + 7 * y) * 1 + bend * 9 + .3) % 1; carve = lambda f: st(0, .78, f) * st(1, .84, f); here = st(-.7, .9, cloud(n, 78, 2, 10, 2.2)); W = carve(f) * here * 26 + carve(f2) * 9 * (1 - here * .5)
    low, up = tracks(a, mm, 80, [(300, 900, .35, 6), (3300, 2500, 3.5, 6), (1500, 3300, -1.2, 6), (2600, 200, 1.9, 5), (900, 2100, 2.7, 4)]); d, e, i, k = cells(n, 17, 17, 77, .95, .35); slab = st(.1, 1.1, cloud(n, 76, 3, 14, 2.)) * st(4, 0, low); crust = G(slab * 6 * st(-.1, .1, cloud(n, 75, 7, 40, 2.)), 2.2)
    crumb = cloud(n, 83, 60, 700, 1.5); h = G(a * 24 + W, 3) + crust + up * (1 + .28 * crumb) + low * -1 * (1 - .05 * crumb) + crumb * .75 + cloud(n, 84, 420, None, .4) * .35; H, I, k2, P = stones(h, mm, 85, [(4200, 3, 9), (420, 9, 24)], np.clip(st(.4, 2.2, up / 5) + .06, 0, 1), (.4, .7), (.1, .5), (1, 1.5)); ao = shade(H, mm)
    c = mix(flat(n, (.70, .755, .84)), flat(n, (.875, .890, .915)), np.clip(st(-1.6, 1.4, a) * .5 + W / 60 + .22, 0, 1)); c = mix(c, flat(n, (.58, .655, .775)), st(4, 26, low) * .75) * (1 + .014 * crumb + .012 * cloud(n, 86, 200))[..., None]; c = c * (ao ** .8 * .42 + .58)[..., None]
    grit = st(1., 2.4, cloud(n, 88, 4, 40) + .8 * st(4, 20, low)); S, J, w, k = blades(H, mm, 87, 1500, (12, 80), (1.4, 2.8), grit, None, (1, 6)); on = (J >= 0).astype(np.float32); c = mix(c, flat(n, (.30, .235, .135)), on * .75); save('snow', S, mm, c, None)

ALL = ['earth', 'steppe', 'rock', 'snow']
if __name__ == '__main__':
    for k in sys.argv[1:] or ALL: globals()[k]()
