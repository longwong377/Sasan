"""What people wear: woven wool and linen, hide, quilting; and three fine skins laid over everything: creases for cloth,
wear for iron, pores for men. Usage: cloth.py [name ...]"""
import sys
import numpy as np
from matter import *
import mesh as M

def weave(n, k, seed, slub=.30):
    """Plain weave of hand-spun yarn, k threads each way: every thread its own thickness, thick and thin along its length, twisted."""
    y, x = (np.mgrid[0:n, 0:n] + .5) / n * k; r = np.random.default_rng(seed); x = x + cloud(n, seed + 1, 3, 40, 2.) * .22; y = y + cloud(n, seed + 2, 3, 40, 2.) * .22; out = []
    for a, b, s, lie in ((x, y, 10, 90), (y, x, 20, 0)):
        i = np.floor(a).astype(int); q = i % k; j = np.floor(b).astype(int); w = r.uniform(.40, .54, k)[q] * (1 + slub * cloud(n, seed + s, 3, 60, 1.4, lie, .25 if lie == 0 else .25)); c = (r.random(k) - .5)[q] * .16; d = (a - i - .5 - c) / np.clip(w, .22, .62); body = np.sqrt(np.clip(1 - d * d, 0, 1)); up = np.cos(np.pi * (b - .5)) * np.where((q + 0) % 2 == 0, 1, -1) * (1 if s == 10 else -1); twist = np.sin((d * 1.5 + b * 2.1) * 6.283) * .5 + .5; out.append((body * .62 + up * .30 + twist * body * .07, body, r.normal(0, 1, k)[q], twist))
    (h1, b1, v1, t1), (h2, b2, v2, t2) = out; on = h1 > h2; h = np.where(on, h1, h2); body = np.where(on, b1, b2); return h, body, np.where(on, v1, v2), np.where(on, t1, t2)
def linen(n=1024):
    mm = 96; h, body, v, tw = weave(n, 88, 1); fz, J, W, m = blades(h * .5, mm, 3, 2600, (2.5, 11), (.10, .16), None, None, (.05, .25), 1.2); fuzz = (J >= 0).astype(np.float32); hh = h * .52 + fuzz * .10; tone = .60 + .30 * body * np.clip(h + .15, 0, 1) + .055 * v + .06 * tw + .05 * cloud(n, 4, 6, 90, 1.4); c = flat(n, (.86, .85, .83)) * tone[..., None]; c = mix(c, c * 1.18 + .02, fuzz * .5); save('linen', hh, mm, c, np.clip(.30 + .75 * body * np.clip(h + .35, 0, 1), .15, 1))
def quilt(n=1024):
    """Two cloths stitched in rows over wool: every channel puckered where the thread pulls it in."""
    mm = 160; y, x = (np.mgrid[0:n, 0:n] + .5) / n; f = (x * 5 + .010 * cloud(n, 10, 3, 30, 2)) % 1; d = np.minimum(f, 1 - f); puff = np.sin(np.pi * np.clip(f, 0, 1)) ** .62; st_ = (y * 26) % 1; pull = np.exp(-(d / .085) ** 2); pk = cloud(n, 11, 14, 90, 1.7, 90, .30); pk2 = cloud(n, 12, 5, 40, 2.0); h = 6.4 * puff + puff * pk2 * .55 + pk * 1.0 * (.20 + pull * 1.2) - 2.2 * np.exp(-(d / .028) ** 2) * (st_ < .62) + 1.0 * np.exp(-(d / .020) ** 2) * (st_ > .66); w, body, v, tw = weave(n, 130, 13); h = h + w * .28; ao = shade(h, mm); c = flat(n, (.80, .775, .73)) * (.66 + .28 * body + .05 * v + .05 * pk2)[..., None]; c = mix(c, c * .62, np.exp(-(d / .05) ** 2) * .7); c = mix(c, flat(n, (.62, .56, .46)), np.exp(-(d / .018) ** 2) * (st_ > .66) * .8); save('quilt', h, mm, c, ao)
def leather(n=1024):
    mm = 90; _, e, i, k = cells(n, 74, 74, 20, 1., .22); _, e2, i2, k2 = cells(n, 190, 190, 23, 1., .2); fold = ridge(n, 26, 3, 4); cr = st(.10, .0, fold) * st(-.6, .8, cloud(n, 30, 3, 14)); w = cloud(n, 31, 3, 60, 1.8); f = cloud(n, 32, 200, None, .6); h = .30 * st(0, .22, e) + .10 * st(0, .3, e2) + pick(i, k, 33, -.05, .05) - cr * .75 + w * .10 + f * .02; scr = blades(np.zeros((n, n), np.float32), mm, 34, 260, (5, 40), (.12, .25), None, None, (0, 0), .15)[1] >= 0; ao = np.clip(.45 + .5 * st(0, .25, e) - .4 * cr, .15, 1); wear = np.clip(st(.2, 1.6, w) * .7 + scr * .5, 0, 1); c = flat(n, (.60, .565, .53)) * (.72 + .20 * st(0, .3, e) + .12 * w + .03 * f)[..., None]; c = mix(c, c * .42, cr * .8); c = mix(c, c * 1.45 + .03, wear * .5); save('leather', h, mm, c, ao, np.zeros((n, n)), np.clip(.50 + .10 * w + .25 * cr - .10 * wear + .1 * st(.2, 0, e), .25, 1))

def over(name, h, mm, b, q=82):
    n = h.shape[0]; px = mm / n; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px); l = np.sqrt(gx ** 2 + gy ** 2 + 1); print(name, M.save_image('t_' + name, np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, np.clip(b, 0, 1)], -1), q) // 1024, 'KB', flush=True)
def crease(n=1024):
    """How worn cloth lies: soft broken folds, sharp at the back and wide in the valley. Blue: bleached on the ridges, dark and greasy in the folds, old stains."""
    mm = 620; a = 0
    for q, (lo, k, ang) in enumerate(((3, 9., 70), (6, 5., 20), (11, 2.6, 100), (22, 1.1, 50))): z = cloud(n, 40 + q, lo, lo * 6, 2.6, ang, .55); a = a + k * (1 - np.minimum(np.abs(z) / 1.1, 1) ** .8) * st(-1, .8, cloud(n, 50 + q, 2, 9, 2))
    h = G(a, 1.6) + cloud(n, 60, 40, 300, 1.8) * .22; hi = h - G(h, 14); hi = hi / hi.std(); stain = cloud(n, 61, 2, 120, 2.0); ring = np.exp(-(np.abs(stain - .9) / .06) ** 2) * .5; b = .50 + .14 * np.clip(hi, -1.6, 1.8) + .085 * cloud(n, 62, 3, 60, 1.6) - .20 * st(.9, 1.3, stain) - .10 * ring + .04 * cloud(n, 63, 90, None, .8); over('crease', h, mm, b)
def steel(n=1024):
    """What years do to iron: hammer marks, dents, a thousand scratches, pits where rust has bitten. Blue: bright where rubbed, dark where it is eaten."""
    mm = 240; d, e, i, k = cells(n, 17, 17, 70, 1.); ham = np.maximum(1 - (d / .62) ** 2, 0) * pick(i, k, 71, .3, 1); eat = st(.75, 1.7, cloud(n, 72, 4, 200, 1.7)); p, _, j, m = cells(n, 200, 200, 73, 1., .3); pit = np.maximum(1 - (p / (.85 * pick(j, m, 74) + .02)) ** 2, 0) * (pick(j, m, 75) > .55) * (eat * .95 + .05); H, J, W, q = blades(np.zeros((n, n), np.float32), mm, 76, 2600, (4, 60), (.20, .40), None, None, (0, 0), .06); scr = (J >= 0) * pick(np.maximum(J, 0), q + 1, 77); H2, J2, W2, q2 = blades(np.zeros((n, n), np.float32), mm, 78, 70, (5, 26), (.28, .6), None, None, (0, 0), .05); cut = (J2 >= 0).astype(np.float32); h = -ham * .55 - pit * .50 - scr * .07 - cut * .40 + cloud(n, 79, 4, 40, 2.) * .22 + cloud(n, 80, 200, None, .6) * .010; b = .56 + .20 * scr + .30 * cut - .42 * eat * (.7 + .3 * cloud(n, 81, 60, 500, 1.)) - .25 * pit + .07 * cloud(n, 82, 3, 90, 1.6) - .05 * ham; over('steel', h, mm, b)
def pores(n=1024):
    """Skin close to: pores, the fine net of lines between them, patches of blood and sallow. Blue: how much blood shows."""
    mm = 46; p, _, i, k = cells(n, 62, 62, 90, 1., .15); pore = np.maximum(1 - (p / (.10 + .22 * pick(i, k, 91))) ** 2, 0) * pick(i, k, 92); _, e, _, _ = cells(n, 100, 100, 93, 1., .2); _, e2, _, _ = cells(n, 44, 44, 96, 1., .25); net = st(.13, 0, e) * .6 + st(.09, 0, e2) * .7; h = -pore * .085 - net * .030 + cloud(n, 97, 12, 90, 1.8) * .020; b = .5 + .17 * cloud(n, 98, 3, 90, 1.7) + .06 * cloud(n, 99, 60, 300, 1.) - .16 * pore - .05 * net; over('pores', h, mm, b)

def cloak(n=512):
    """How a riding cloak lies: long soft pleats that spread from the neck, a stitched and slightly drawn hem."""
    v, u = (np.mgrid[0:n, 0:n] + .5) / n; a = (u - .5) * 2; w = cloud(n, 41, 2, 14, 2.4, 0, .4); p = 1.7 * w
    f = lambda k, s: 1 - 2 * np.abs(np.sin(np.pi * (u * k + s + p * .12))) ** .8
    H = (f(11, .2) * .6 + f(23, .7) * .28 + f(5, .1) * .5) * (1 - st(.55, 1.05, v) * .45) * st(0, .10, v) * 5.0 + cloud(n, 42, 6, 60, 2.2, 90, .3) * 1.6
    W = 1500.; L = 860.; e = np.minimum(np.minimum(u, 1 - u) * W, (1 - v) * L); H += 1.6 * np.exp(-((e - 9) / 5) ** 2) - 1.2 * np.exp(-((e - 17) / 2.2) ** 2) + .5 * np.exp(-((e - 40) / 3) ** 2); H += .8 * np.sin(np.where(np.minimum(u, 1 - u) * W < (1 - v) * L, v * L, u * W) * 2 * np.pi / 11) * np.exp(-((e - 17) / 7) ** 2)
    gx = np.gradient(H, axis=1) / (W / n); gy = np.gradient(H, axis=0) / (L / n); deep = np.clip((G(H, 9) - H) / 9, 0, 1); put('g_cloak_n', gx, gy, 1 - .75 * deep)
def ribbon(n=256):
    """Silk set in fine cross pleats."""
    v, u = (np.mgrid[0:n, 0:n] + .5) / n; w = cloud(n, 51, 2, 20, 2.0); t = v * 34 + .5 * w + .5 * np.cos((u - .5) * 5); H = (np.abs(np.sin(np.pi * t)) ** .7) * 2.1; e = np.minimum(u, 1 - u) * 80; H += 1.0 * np.exp(-((e - 3) / 1.6) ** 2)
    gx = np.gradient(H, axis=1) / (80 / n); gy = np.gradient(H, axis=0) / (620 / n); put('g_ribbon_n', gx, gy, .45 + .55 * np.clip(H / 2.1, 0, 1))
def put(name, gx, gy, ao):
    l = np.sqrt(gx ** 2 + gy ** 2 + 1); print(name, M.save_image(name, np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, np.clip(ao, .05, 1)], -1), 88) // 1024, 'KB', flush=True)

ALL = ['linen', 'quilt', 'leather', 'crease', 'steel', 'pores', 'cloak', 'ribbon']
if __name__ == '__main__':
    for k in sys.argv[1:] or ALL: globals()[k]()
