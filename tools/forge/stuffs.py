"""What small things are made of, and what lies on the ground: two stacks of square pictures. Usage: stuffs.py [kit|lay] [name ...]
kit: closed surfaces for the props, 512 to a side, one above the other (o_kit_c, o_kit_n). lay: litter, ruts and patches with holes in them (o_lay_c with alpha, o_lay_n)."""
import os, sys
import numpy as np
from PIL import Image
from matter import *
RAW = os.path.join(os.environ.get('RAW', '/tmp'), 'stuffs'); os.makedirs(RAW, exist_ok=True)
N = 1024
grid = lambda n: ((np.mgrid[0:n, 0:n] + .5) / n)[::-1]                    # x, y in 0..1
def smear(c, k, seed, lo=3, hi=120): return c * (1 + k * cloud(N, seed, lo, hi, 1.7))[..., None]

# ---------------------------------------------------------------- closed surfaces: height in mm, tile in mm, linear colour
def timber():
    """A hewn beam: grain, long checks, the scallops of an adze."""
    mm = 600.; fib, fib2 = cloud(N, 1, 90, None, .7, 0, .03), cloud(N, 2, 30, 380, 1.2, 0, .05); late = np.abs(((grid(N)[0] * 15 + .55 * cloud(N, 3, 3, 16, 2.2, 0, .10)) % 1) - .5) * 2; check = st(1.7, 2.5, cloud(N, 4, 14, 220, 1.3, 0, .022)); d, e, i, k = cells(N, 7, 11, 5, 1., .4); adze = np.minimum(d, .8) ** 2
    h = adze * 3.6 + late * .8 + fib * .4 + fib2 * .5 - check * 7; c = mix(flat(N, (.30, .205, .125)), flat(N, (.155, .100, .060)), np.clip(late * .7 + .12 * fib2, 0, 1)); c = mix(c, flat(N, (.30, .265, .22)), st(-.4, 1.6, cloud(N, 6, 3, 60, 1.8, 0, .3)) * .65); return h, mm, c * (1 + .10 * fib)[..., None] * (1 - .8 * check)[..., None]
def planks():
    a = lambda s: np.asarray(Image.open(f'{M.OUT}/t_wood_{s}.webp').convert('RGB').resize((512, 512), Image.LANCZOS)); return None, a('c'), a('n')
def bark():
    """Long plates parted by furrows."""
    mm = 420.; x, y = grid(N); wob = cloud(N, 11, 2, 14, 2.2); X = x * 9 + .42 * wob + .10 * cloud(N, 12, 10, 60, 1.6); q = np.abs((X % 1) - .5) * 2; brk = st(1.05, 1.5, cloud(N, 13, 6, 40, 1.6, 90, .25)); furrow = np.maximum(st(.62, .98, q + .14 * cloud(N, 14, 8, 120, 1.7, 0, .3)), brk * .8); r = ridge(N, 15, 7, 4); f = cloud(N, 16, 50, None, .8, 0, .15); h = (1 - furrow) * 11 + r * 4 + f * .8
    c = mix(flat(N, (.235, .180, .125)), flat(N, (.135, .098, .066)), st(-1, 1, cloud(N, 17, 5, 60, 1.8, 0, .3))); c = mix(c, flat(N, (.30, .27, .22)), st(.3, 1.5, cloud(N, 18, 5, 120)) * .6); return h, mm, c * (1 - .72 * furrow)[..., None] * (1 + .14 * f)[..., None]
def clay():
    """Thrown pottery: rings from the fingers, sand, salt that has sweated out, soot."""
    mm = 800.; x, y = grid(N); ring_ = np.sin(y * 6.2832 * 34 + .9 * cloud(N, 21, 2, 9, 2.6)) * .55 + np.sin(y * 6.2832 * 81 + 2 * cloud(N, 22, 2, 6, 2.6)) * .25; g, e, i, k = cells(N, 230, 230, 23, 1., .3); pit = np.maximum(1 - (g / .5) ** 2, 0) * (pick(i, k, 24) > .86); f = cloud(N, 25, 120, None, .8); chip = st(2.0, 2.2, cloud(N, 26, 14, 220, 1.8)); salt = st(.6, 1.9, cloud(N, 27, 3, 200, 1.8)); soot = st(.9, 2.2, cloud(N, 28, 2, 30, 2.2))
    h = ring_ + f * .12 - pit * .9 - chip * 1.6; c = mix(flat(N, (.435, .265, .160)), flat(N, (.375, .205, .115)), st(-1, 1.2, cloud(N, 29, 2, 40, 2.2))); c = c * (1 + .05 * f + .05 * ring_)[..., None]; c = mix(c, flat(N, (.56, .475, .365)), salt * .62); c = mix(c, flat(N, (.52, .33, .21)), chip * .8); return h, mm, mix(c, c * .42, soot * .7) * (1 - .4 * pit)[..., None]
def wicker():
    """Withies woven round stakes, in front of one and behind the next."""
    mm = 360.; a, b = 12, 36; x, y = grid(N); x = x + .0016 * cloud(N, 31, 3, 20, 2.2); y = y + .0022 * cloud(N, 32, 3, 24, 2.2); r = np.floor(y * b).astype(int) % b; v = (y * b) % 1 - .5; u = x * a; s = np.cos(np.pi * (u + r)); w = np.sqrt(np.maximum(1 - (np.abs(v) / .50) ** 2.4, 0)); front = 3.2 * s + 4.0 * w; stake = 4.2 * np.sqrt(np.maximum(1 - ((((u + .5) % 1) - .5) / .30) ** 2, 0)) - .3; h = np.maximum(front, stake); on = front >= stake; seg = (np.floor((u + r) / 2).astype(int) % 6 + 6 * r); tone = np.random.default_rng(33).uniform(.62, 1.25, 6 * b)[seg % (6 * b)]
    f = cloud(N, 34, 110, None, .8, 90, .12); c = np.where(on[..., None], flat(N, (.335, .235, .125)) * tone[..., None], flat(N, (.20, .135, .075))); c = c * (1 + .10 * f)[..., None]; c = mix(c, c * rgb(.55, .50, .46), st(.4, 1.8, cloud(N, 35, 2, 40)) * .7); return h, mm, c * st(-4, 3.5, h)[..., None] ** .8
def mat():
    """Split reed plaited over two and under two, as the marsh people do it."""
    mm = 480.; k = 32; x, y = grid(N); x = x + .0012 * cloud(N, 41, 3, 20, 2.4); y = y + .0012 * cloud(N, 42, 3, 20, 2.4); i, j = np.floor(x * k).astype(int), np.floor(y * k).astype(int); u, v = x * k - i, y * k - j; over = ((i + j) % 4) < 2; r = np.random.default_rng(43); ti, tj = r.uniform(.66, 1.22, k)[i % k], r.uniform(.66, 1.22, k)[j % k]
    p = lambda q: np.sqrt(np.maximum(1 - (np.abs(q - .5) / .52) ** 4, 0)); a = ((i + j) % 4 + u) / 2; bb = ((i + j) % 4 - 2 + v) / 2; h = np.where(over, 2.6 * p(v) * (.55 + .45 * np.sin(np.pi * np.clip(a, 0, 1))), 2.6 * p(u) * (.55 + .45 * np.sin(np.pi * np.clip(bb, 0, 1)))); fa, fb = cloud(N, 44, 60, None, .8, 90, .05), cloud(N, 45, 60, None, .8, 0, .05); f = np.where(over, fa, fb)
    c = flat(N, (.44, .345, .185)) * np.where(over, tj, ti)[..., None] * (1 + .10 * f)[..., None]; c = mix(c, c * rgb(.58, .56, .54), st(.2, 1.8, cloud(N, 46, 2, 60)) * .75); return h + f * .15, mm, c * (.45 + .55 * st(.2, 1.8, h))[..., None]
def cloth():
    """Goat-hair and hemp sacking, seen near."""
    mm = 420.; k = 128; x, y = grid(N); x = x + .0010 * cloud(N, 51, 4, 40, 2.); y = y + .0010 * cloud(N, 52, 4, 40, 2.); i, j = np.floor(x * k).astype(int), np.floor(y * k).astype(int); u, v = x * k - i, y * k - j; o = (i + j) % 2 == 0; r = np.random.default_rng(53); wa, we = r.uniform(.72, 1.18, k)[j % k], r.uniform(.72, 1.18, k)[i % k]; b = lambda q: np.sqrt(np.maximum(1 - (np.abs(q - .5) / .5) ** 2, 0)); h = np.where(o, b(v) * (.6 + .4 * np.sin(np.pi * u)) * wa, b(u) * (.6 + .4 * np.sin(np.pi * v)) * we); f = cloud(N, 54, 160, None, .6); fold = cloud(N, 55, 2, 12, 2.6)
    c = flat(N, (.43, .36, .26)) * np.where(o, wa, we)[..., None] * (1 + .10 * f)[..., None]; c = mix(c, c * rgb(.62, .55, .48), st(.3, 1.9, cloud(N, 56, 2, 60, 2.)) * .7); return h * 1.7 + fold * 1.4 + f * .2, mm, c * (.55 + .45 * st(0, .8, h))[..., None]
def rope():
    """Three strands laid together, hairs standing out. Across: once round. Along: 60 mm."""
    mm = 60.; x, y = grid(N); p = (x * 3 + y * 2) % 1; b = np.sqrt(np.maximum(1 - (np.abs(p - .5) / .52) ** 2.2, 0)); th = np.sin((x * 3 * 5 - y * 2 * 9) * 6.2832); f = cloud(N, 61, 40, None, .8, -34, .12); h = b * 5.5 + th * .35 * b + f * .3; c = flat(N, (.40, .315, .19)) * (1 + .13 * f + .10 * th)[..., None]; return h, mm, c * (.28 + .72 * b)[..., None]
def straw():
    mm = 520.; h, I, W, k = blades(np.zeros((N, N), np.float32), mm, 71, 5200, (40, 190), (2.0, 4.2), None, None, (1, 26), .35); r = np.random.default_rng(72); pal = np.array([(.52, .40, .205), (.60, .49, .275), (.42, .31, .155), (.36, .29, .17), (.50, .44, .28)], np.float32); c = np.where((I >= 0)[..., None], (pal[r.integers(0, 5, k)] * r.uniform(.62, 1.15, (k, 1)))[np.maximum(I, 0)], flat(N, (.10, .075, .045))); lo = G(h, 14); return h, mm, c * st(-9, 5, h - lo)[..., None] * (1 + .06 * cloud(N, 73, 120, None, .8))[..., None]
def daub():
    """Mud mixed with chaff, dried and cracked."""
    mm = 700.; O = cells(N, 7, 7, 81, 1., .35, 12); crack = st(.030, .004, O[1]) * st(-.7, .3, cloud(N, 82, 3, 20)); b, f = cloud(N, 83, 5, 160, 1.9), cloud(N, 84, 140, None, .8); s, J, W, m = blades(np.zeros((N, N), np.float32), mm, 85, 5200, (8, 38), (1.2, 2.4), None, None, (0, 1.5), .3); on = J >= 0; h = b * 2.3 + f * .4 - crack * 8 + s * .8; c = mix(flat(N, (.42, .31, .205)), flat(N, (.315, .225, .145)), st(-1, 1.2, b)); c = np.where((on & (pick(np.maximum(J, 0), m + 1, 86) > .35))[..., None], flat(N, (.53, .43, .27)) * pick(np.maximum(J, 0), m + 1, 87, .6, 1.1)[..., None], c); return h, mm, c * (1 + .07 * f)[..., None] * (1 - .65 * crack)[..., None]
def stone():
    """A broken block of limestone: spalls, pits, lichen."""
    mm = 900.; O = cells(N, 9, 9, 91, 1., .4, None, True); t = pick(O[2], O[3], 92, 0, 6.28); lean_ = (O[4][0] * np.cos(t) + O[4][1] * np.sin(t)) * pick(O[2], O[3], 93, 4, 18); g, b, f = cloud(N, 94, 12, 220, 1.7), cloud(N, 95, 3, 60, 2.1), cloud(N, 96, 120, None, .8); cr = st(.05, 0, ridge(N, 97, 2, 5)) * st(0, 1, cloud(N, 98, 2, 9)); d, e, i, k = cells(N, 120, 120, 99, 1., .4); pit = np.maximum(1 - (d / .5) ** 2, 0) * (pick(i, k, 100) > .72)
    h = lean_ + b * 4 + g * 2.0 + f * .5 - cr * 9 - pit * 2.6; c = mix(flat(N, (.47, .41, .325)), flat(N, (.375, .32, .25)), st(-1.2, 1.2, b)); c = c * (1 + .09 * g + .09 * f)[..., None]; c = mix(c, c * .42, np.clip(cr * .9 + pit * .5, 0, 1)); li = st(1.55, 1.8, cloud(N, 101, 30, 380, 1.4) + .8 * cloud(N, 102, 4, 14)); return h, mm, mix(c, flat(N, (.40, .385, .27)), li * .6)
def iron():
    mm = 400.; d, e, i, k = cells(N, 13, 13, 111, 1., .2); b, f, g = cloud(N, 112, 4, 200, 1.7), cloud(N, 113, 130, None, .7), cloud(N, 114, 22, 300, 1.4); rust = st(-.35, .75, b); h = np.minimum(d, .7) ** 2 * 2.2 - rust * (.5 + .4 * g) + f * .14; c = mix(flat(N, (.23, .21, .19)), flat(N, (.17, .078, .036)), rust); return h, mm, c * (1 + .20 * g * rust + .12 * f)[..., None]
def hide():
    a = lambda s: np.asarray(Image.open(f'{M.OUT}/t_leather_{s}.webp').convert('RGB').resize((512, 512), Image.LANCZOS)); return None, a('c'), a('n')
def stripes():
    """A woven rug of the tents: broad bands, narrow bands, steps and hooks picked out in the weft."""
    mm = 1100.; x, y = grid(N); k = 256; wob = .0012 * cloud(N, 121, 3, 30, 2.2); Y = (y + wob) % 1; q = np.floor(Y * k).astype(int) % k; u = np.floor((x * k)).astype(int) % k; RED, IND, OCH, CRE, BRO = (.235, .032, .022), (.030, .048, .105), (.44, .265, .070), (.52, .43, .29), (.075, .045, .030); C = np.zeros((k, k, 3), np.float32)
    def bar(a, b, c): C[a:b] = c
    def figure(a, F, c, rep):
        F = np.array([[ch == '#' for ch in r] for r in F]); h_, w_ = F.shape
        for r_ in range(h_):
            for s_ in range(k):
                if F[r_, (s_ // 2) % w_] and (s_ // 2 // w_) % rep == 0: C[a + r_ * 2:a + r_ * 2 + 2, s_] = c
    bar(0, 256, RED); at = 0
    for a, b, c in ((0, 8, IND), (8, 12, CRE), (12, 16, BRO), (52, 56, OCH), (56, 60, BRO), (60, 92, IND), (92, 96, BRO), (96, 100, OCH), (128, 132, CRE), (132, 164, BRO), (164, 168, CRE), (196, 200, OCH), (200, 228, OCH), (228, 232, BRO), (250, 256, BRO)): bar(a, b, c)
    figure(22, ['....#....#......', '...###..###.....', '..#####.###.....', '.#######.#......', '..#####.........', '...###..........', '....#...........', '...#.#..........', '....#...........', '.....#..........', '....#...........', '...###..........'], CRE, 1); figure(66, ['##......##......', '.##....##.......', '..##..##........', '...####.........', '...####.........', '..##..##........', '.##....##.......', '##......##......', '........##......', '........##......'], OCH, 1); figure(104, ['#...#...', '##.##...', '.###....', '..#.....', '.###....', '##.##...', '#...#...', '........', '........', '........'], CRE, 1); figure(138, ['......####......', '.....#....#.....', '....#..##..#....', '...#..#..#..#...', '...#..#..#..#...', '....#..##..#....', '.....#....#.....', '......####......', '................', '................'], RED, 1); figure(206, ['#.......', '##......', '###.....', '####....', '###.....', '##......', '#.......', '........'], IND, 1)
    c = C[q, u]; rib = np.abs(np.sin(y * np.pi * k)); warp_ = np.sin(x * 6.2832 * 128); f = cloud(N, 122, 90, None, .7); row = np.random.default_rng(123).uniform(.74, 1.16, k)[q]; fade = st(-.6, 1.6, cloud(N, 124, 2, 14, 2.)); c = c * row[..., None] * (1 + .09 * f + .05 * warp_)[..., None]; c = mix(c, c * .72 + rgb(.09, .075, .055), fade * .5); return rib * 1.1 + warp_ * .35 * rib + f * .2 + cloud(N, 125, 2, 9, 2.6) * 1.6, mm, c * (.72 + .28 * rib)[..., None]
def char():
    """Burnt wood: it cracks into small squares, ash on their shoulders."""
    mm = 360.; d, e, i, k = cells(N, 9, 15, 131, .7, .25); cr = st(.13, .0, e); f = cloud(N, 132, 70, None, .8, 0, .2); h = st(0, .3, e) * 11 + f * .5 + pick(i, k, 133, -2.5, 2.5); ash = st(.4, 1.6, cloud(N, 134, 5, 200, 1.6)) * st(.10, .3, e); c = flat(N, (.022, .019, .018)) * (1 + .3 * f)[..., None].clip(.3); c = mix(c, flat(N, (.21, .195, .18)), ash * .42); return h, mm, c * (1 - .7 * cr)[..., None]
def earth():
    mm = 800.; b, f = cloud(N, 141, 4, 120, 1.9), cloud(N, 142, 130, None, .7); h0 = b * 5 + cloud(N, 143, 40, 400, 1.3) * 1.5; H, I, m, P = stones(h0, mm, 144, [(9000, 1.6, 5), (1300, 5, 12), (150, 12, 28)], None, (.45, .8), (.1, .5)); s = I >= 0; r = np.random.default_rng(145); c = mix(flat(N, (.275, .200, .130)), flat(N, (.200, .140, .088)), st(-1, 1.3, b)); sc = (np.array([(.40, .34, .26), (.34, .26, .18), (.29, .25, .20)], np.float32)[r.integers(0, 3, m)] * r.uniform(.7, 1.15, (m, 1)))[np.maximum(I, 0)]; c = np.where(s[..., None], sc, c); return H, mm, c * (1 + .08 * f)[..., None]
def wetness():
    f = cloud(N, 151, 2, 12, 2.6); return f * .35, 600., flat(N, (.020, .021, .017)) * (1 + .12 * f)[..., None]
def beaten():
    """Hammered metal, its own colour given by the thing."""
    mm = 400.; d, e, i, k = cells(N, 22, 22, 161, .9, .15); f, g = cloud(N, 162, 130, None, .7), cloud(N, 163, 4, 160, 1.7); dull = st(.2, 1.6, g); return np.minimum(d, .75) ** 2 * 1.5 + f * .05, mm, flat(N, (.74, .74, .74)) * (1 + .05 * f - .45 * dull)[..., None]
def blade():
    f = cloud(N, 171, 50, None, .8, 0, .05); x, y = grid(N); v = np.abs(((x * 9) % 1) - .5) * 2; return st(.7, 1, v) * 1.2 + f * .25, 300., flat(N, (.42, .42, .42)) * (1 + .13 * f - .12 * st(.7, 1, v))[..., None]
KIT = ['timber', 'planks', 'bark', 'clay', 'wicker', 'mat', 'cloth', 'rope', 'straw', 'daub', 'stone', 'iron', 'hide', 'stripes', 'char', 'earth', 'wetness', 'beaten', 'blade']      # the same order as LAYER in kit.py

# ---------------------------------------------------------------- what lies on the ground: height, tile in mm, colour, how solid (0..1)
def blob(seed, rag=.55, inner=.35):
    """A patch with a torn edge that dies out before the picture ends."""
    x, y = grid(N); r = np.hypot(x - .5, y - .5) * 2; return st(0, inner, .93 - r + rag * .30 * cloud(N, seed, 2, 60, 2.)) * st(1., .93, r)
def lane(seed, w=.80, soft_=.28, rag=.25):
    """A strip that runs on along the picture and dies out at its sides."""
    x, y = grid(N); u = np.abs(x - .5) * 2; return st(0, soft_, w - u + rag * .30 * cloud(N, seed, 2, 50, 2.)) * st(1., .94, u)
def soil(seed, dry, damp, k):
    b, f, g = cloud(N, seed, 3, 90, 1.9), cloud(N, seed + 1, 130, None, .7), cloud(N, seed + 2, 24, 300, 1.4); return b * 3 + g * 1.2 + f * .4, mix(flat(N, dry), flat(N, damp), np.clip(k + .22 * b, 0, 1)) * (1 + .07 * f + .06 * g)[..., None]
def prints(h, mm, seed, k, R, where=None, deep=9., along=None):
    """Feet and hooves pressed into soft ground: a hollow with a raised lip."""
    r = np.random.default_rng(seed); px = mm / N; H = h.copy()
    for _ in range(k):
        x, y = r.random(2) * mm
        if where is not None and r.random() > where[int(y / px) % N, int(x / px) % N]: continue
        a = r.random() * 6.28 if along is None else along + r.normal(0, .35); s = R * r.uniform(.75, 1.2); m = int(s * 1.9 / px) + 2; j, i = np.mgrid[-m:m + 1, -m:m + 1]; u, v = (i * np.cos(a) + j * np.sin(a)) * px / s, (-i * np.sin(a) + j * np.cos(a)) * px / s; d = np.hypot(u * 1.25, v * (.85 if v is None else .92)); toe = (np.abs(u) < .13) & (v > -.15) & (d < .85); dz = np.where(d < 1, -deep * st(1.05, .72, d) * (1 - .55 * toe), deep * .42 * np.exp(-((d - 1.12) / .16) ** 2)); Y, X = (int(y / px) + j) % N, (int(x / px) + i) % N; q = r.uniform(.45, 1.); H[Y, X] = np.minimum(H[Y, X], h[Y, X] + dz * q) if deep > 14 else H[Y, X] * (1 - st(1.5, 1.0, d) * .6) + (h[Y, X] + dz * q) * st(1.5, 1.0, d) * .6
    return H
def bits(h, mm, seed, sizes, pal, where, tall=(.4, .8), sides=0, asp=(1., 1.6), sink=(.0, .35)):
    H, I, k, P = stones(h, mm, seed, sizes, where, tall, sink, asp, 1., sides); on = I >= 0; r = np.random.default_rng(seed + 1); pal = np.array(pal, np.float32); return H, on, (pal[r.integers(0, len(pal), k)] * r.uniform(.70, 1.18, (k, 1)))[np.maximum(I, 0)]
PEB = [(.42, .36, .28), (.34, .27, .20), (.29, .26, .22), (.47, .42, .34)]
def path():
    """Ground beaten hard and pale by feet, loose stones kicked to its sides."""
    mm = 1900.; h, c = soil(201, (.385, .300, .205), (.300, .225, .150), .35); a = lane(204, .74, .55, .30); x, y = grid(N); u = np.abs(x - .5) * 2; h = h * (1 - .7 * a); h = prints(h, mm, 205, 60, 62, a, 3.0, 1.57); w = np.exp(-((u - .66) / .13) ** 2) * .75 + .04; H, on, sc = bits(h, mm, 206, [(1500, 4, 10), (200, 10, 24)], PEB, w); c = mix(c, sc, on * 1.); return H, mm, c, np.maximum(a * .78, on * st(.99, .9, u) * .95)
def ruts():
    """Two wheels and the beasts between them, after rain and before the sun has mended it."""
    mm = 2100.; h, c = soil(211, (.33, .245, .16), (.20, .138, .088), .30); x, y = grid(N); X = x + .010 * cloud(N, 214, 1, 5, 2.6); tr = lambda q: np.abs(X - q); rut = np.maximum(st(.052, .020, tr(.25)), st(.052, .020, tr(.75))); lip = np.exp(-((np.minimum(tr(.25), tr(.75)) - .064) / .016) ** 2); a = lane(215, .86, .32, .30); h = h * (1 - .6 * rut) - rut * 34 + lip * (15 + 6 * cloud(N, 216, 6, 60)); h = prints(h, mm, 217, 95, 58, np.exp(-((x - .5) / .12) ** 2), 11., 1.57); c = mix(c, c * rgb(.50, .47, .44), rut * .85); c = mix(c, c * 1.22, lip * .5); H, on, sc = bits(h, mm, 218, [(420, 4, 13)], PEB, (1 - rut) * .8); return H, mm, mix(c, sc, on * 1.), a * np.clip(.42 + rut + lip * .8, 0, 1)
def churn():
    """A lane that horsemen have been over: hoof on hoof, clods, grass torn out."""
    mm = 2100.; h, c = soil(221, (.31, .225, .145), (.185, .128, .082), .45); a = lane(224, .80, .45, .40); h = prints(h, mm, 225, 620, 60, None, 12., 1.57); H, on, sc = bits(h, mm, 226, [(900, 7, 20), (160, 20, 40)], [(.27, .19, .12), (.22, .15, .095), (.33, .25, .165)], a * .7, (.45, .8)); d = h - G(h, 16); c = c * (1 + .40 * np.clip(d / 9, -1, 1))[..., None]; return H, mm, mix(c, sc, on * 1.), a * .88
def mud():
    """A trodden wet place, standing water in the lowest of it."""
    mm = 1800.; h, c = soil(231, (.180, .125, .078), (.105, .071, .045), .5); a = blob(234); low = st(.1, 1.2, cloud(N, 237, 2, 12, 2.4)); h = h * 1.6 - low * 14; h = prints(h, mm, 235, 190, 72, a, 17.); H, on, sc = bits(h, mm, 236, [(420, 4, 12)], PEB, a * .5); d = h - G(h, 22); c = c * (1 + .40 * np.clip(d / 9, -1, 1))[..., None]; pool = st(-9., -13., G(h, 5) + 1.5 * cloud(N, 238, 3, 20, 2.)); c = mix(c, flat(N, (.052, .044, .036)), pool); H = H * (1 - pool) + pool * -14; return H, mm, mix(c, sc, on * (1 - pool)), a * .92
def litter():
    """Straw let fall, thick in the middle."""
    mm = 1500.; a = blob(241, .7, .8); h, c0 = soil(242, (.30, .225, .14), (.22, .16, .10), .4); H, I, W, k = blades(h * .5, mm, 243, 6400, (50, 210), (2.6, 5.2), np.clip(a ** 1.3 * 1.2, 0, 1), None, (2, 26), .35); r = np.random.default_rng(244); pal = np.array([(.56, .435, .225), (.63, .51, .29), (.45, .335, .17), (.38, .30, .18), (.52, .46, .30)], np.float32); on = I >= 0; c = np.where(on[..., None], (pal[r.integers(0, 5, k)] * r.uniform(.70, 1.15, (k, 1)))[np.maximum(I, 0)], c0); sh = st(.05, .5, G(on.astype(np.float32), 5)); return H, mm, c, np.maximum(on * 1., sh * .45 * a)
def gravel():
    mm = 1500.; a = blob(251, .8, .7); h, c0 = soil(252, (.33, .25, .165), (.25, .18, .115), .35); H, on, sc = bits(h * .5, mm, 253, [(5200, 4, 10), (900, 10, 24), (90, 24, 46)], PEB + [(.40, .24, .15)], a, (.45, .85)); return H, mm, mix(c0, sc, on * 1.), np.maximum(on * st(0, .1, a), a * .45)
def crumbs():
    """What falls off a wall: broken brick, flakes of plaster, the dust of both."""
    mm = 1500.; a = blob(261, .8, .8); h, c0 = soil(262, (.43, .345, .25), (.36, .28, .195), .35); H, on, sc = bits(h * .5, mm, 263, [(2600, 4, 11), (520, 11, 28), (90, 28, 62)], [(.42, .25, .15), (.36, .21, .13), (.55, .48, .38), (.48, .33, .22), (.60, .53, .42)], a, (.30, .62), 4, (1., 1.9)); return H, mm, mix(c0, sc, on * 1.), np.maximum(on * st(0, .08, a), a * .55)
def ash():
    mm = 1500.; a = blob(271, .6, .6); h, c0 = soil(272, (.225, .210, .195), (.050, .044, .040), .5); pale = st(-.2, 1.3, cloud(N, 274, 4, 60, 1.9)); c0 = mix(mix(c0, flat(N, (.05, .042, .037)), st(.2, .75, 1 - a) * .7), flat(N, (.33, .31, .29)), pale * .55 * a); H, on, sc = bits(h * .6, mm, 273, [(2600, 2, 7), (260, 7, 20), (26, 20, 34)], [(.030, .027, .026), (.045, .040, .037), (.10, .092, .085)], a * .8, (.35, .6), 5, (1., 2.2)); return H, mm, mix(c0, sc, on * 1.), np.maximum(on * st(0, .1, a) * .9, a * .84)
def weeds():
    """Low creeping green: knots of leaves flat to the ground."""
    mm = 1100.; a = blob(281, .9, .9); r = np.random.default_rng(282); h, c0 = soil(283, (.24, .19, .11), (.17, .14, .075), .4); H = h * .4; T = np.zeros((N, N, 3), np.float32); on = np.zeros((N, N), bool); knots = np.clip(a * st(-.3, 1.1, cloud(N, 286, 5, 24, 1.8)) * 1.6, 0, 1)
    for q, (n_, L, w_, pal) in enumerate(((9000, (30, 110), (1.6, 3.4), [(.150, .165, .055), (.190, .195, .075), (.115, .135, .045), (.30, .265, .115), (.36, .30, .15)]), (2600, (9, 20), (5., 8.5), [(.105, .125, .036), (.145, .160, .052), (.082, .100, .032)]))):
        H, I, W, k = blades(H, mm, 284 + q, n_, L, w_, knots, None, (3, 22), .5); pal = np.array(pal, np.float32); m = I >= 0; T[m] = ((pal[r.integers(0, len(pal), k)] * r.uniform(.6, 1.2, (k, 1)))[np.maximum(I, 0)] * (.50 + .6 * W)[..., None])[m]; on |= m
    sh = st(.05, .5, G(on.astype(np.float32), 5)); return H, mm, np.where(on[..., None], T, c0 * .8), np.maximum(on * 1., sh * .5)
def leaves():
    """Willow and poplar, brown and curled, in drifts."""
    mm = 1300.; a = blob(291, .9, .9); h, c0 = soil(292, (.25, .19, .125), (.19, .14, .09), .4); r = np.random.default_rng(294); H = h * .4; T = np.zeros((N, N, 3), np.float32); on = np.zeros((N, N), bool); w = np.clip(a * st(-.6, 1., cloud(N, 295, 4, 20, 2.)) * 1.3, 0, 1)
    for q in range(2):
        H, I, W, k = blades(H, mm, 293 + q * 7, 2600, (22, 46), (4., 8.), w, None, (1, 16), .16); pal = np.array([(.27, .150, .050), (.22, .105, .036), (.34, .235, .075), (.17, .125, .050), (.12, .080, .042)], np.float32); m = I >= 0; T[m] = ((pal[r.integers(0, 5, k)] * r.uniform(.6, 1.15, (k, 1)))[np.maximum(I, 0)])[m]; on |= m
    return H, mm, np.where(on[..., None], T, c0), np.maximum(on * 1., .30 * st(.05, .5, G(on.astype(np.float32), 5)))
def crust():
    """Clay that was a puddle: plates with their rims curled."""
    mm = 1500.; a = blob(301, .8, .5); d, e, i, k = cells(N, 9, 9, 302, 1., .10, 9); d2, e2, i2, k2 = cells(N, 25, 25, 307, 1., .10, 25); f = cloud(N, 303, 90, None, .8); wide = st(.045, .012, e); fine = st(.05, .0, e2) * .45; cr = np.maximum(wide, fine); rim = np.exp(-((e - .10) / .06) ** 2); h = rim * 7 - wide * 20 - fine * 7 + f * .5 + pick(i, k, 304, -2., 2.); c = flat(N, (.365, .295, .212)) * pick(i, k, 305, .84, 1.10)[..., None] * (1 + .06 * f + .10 * rim)[..., None]; c = mix(c, c * .22, cr); keep = np.clip(a * 1.2 - .5 * pick(i, k, 306) * (a < .7), 0, 1); return h, mm, c, np.maximum(keep * .92, 0)
def slabs():
    """Old paving, most of it under the dirt again."""
    mm = 2000.; a = blob(311, .9, .45); w = (cloud(N, 312, 5, 60, 2.2) * 9, cloud(N, 313, 5, 60, 2.2) * 9); d, e, i, k = cells(N, 5, 5, 314, .55, .05, 14); O = st(.035, .075, e); g, f, b = cloud(N, 315, 12, 220, 1.7), cloud(N, 316, 120, None, .8), cloud(N, 317, 2, 30, 2.1); crack = st(.022, .004, cells(N, 9, 9, 318, 1., .4)[1]) * (pick(i, k, 319) > .6); h1 = pick(i, k, 320, -4, 6) + g * 1.3 + f * .4 - crack * 6 - st(.14, .06, e) * 5; h0, c0 = soil(321, (.31, .235, .155), (.24, .175, .11), .4); cover = st(-.1, .9, b + .8 * (1 - a) - pick(i, k, 322, 0, 1.1)); on = O * (1 - cover); h = h0 * .6 * (1 - on) + (h1 + 9) * on; c = flat(N, (.42, .365, .285)) * pick(i, k, 323, .80, 1.14)[..., None] * (1 + .10 * g + .08 * f)[..., None]; c = mix(c, c * .4, crack * .8); H, s, sc = bits(h, mm, 324, [(900, 3, 9)], PEB, (1 - on) * a); c = mix(mix(c0, c, on), sc, s * 1.); return H, mm, c, np.maximum(on * st(.02, .2, a), a * .5)
def ripple():
    """Sand the wind has combed."""
    mm = 1900.; a = blob(331, .5, .9); x, y = grid(N); p = y * 15 + .55 * cloud(N, 332, 2, 9, 2.4) + .10 * cloud(N, 333, 6, 40); t = p % 1; h = np.where(t < .68, t / .68, (1 - t) / .32) * 13 * a + cloud(N, 334, 150, None, .6) * .3; c = flat(N, (.545, .435, .285)) * (1 + .05 * cloud(N, 335, 90, None, .7))[..., None]; c = mix(c, c * .80, st(.68, .9, t) * a); return h, mm, c, a * .85
def pave():
    """A walk of square burnt bricks, laid flat, worn in the middle and lost at its edges."""
    mm = 1900.; n = 6; x, y = grid(N); hx, hy = x * n + .010 * cloud(N, 321, 4, 40, 2.), y * n + .010 * cloud(N, 322, 4, 40, 2.); c0 = np.floor(hy).astype(int) % n; hx2 = hx + .5 * (c0 % 2); a0 = np.floor(hx2).astype(int); r = np.random.default_rng(323); K = r.random((n, n + 1)); T = r.normal(0, 1, (n, n + 1, 2)); v = K[c0, np.clip(a0, 0, n)]; tl = T[c0, np.clip(a0, 0, n)]; fx, fy = hx2 - a0, hy - np.floor(hy); e = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); f, g_, chip = cloud(N, 324, 90, None, .8), cloud(N, 325, 20, 200, 1.6), st(1.1, 1.6, cloud(N, 326, 10, 90, 1.9))
    u = np.abs(x - .5) * 2; there = st(-.02, .03, (.98 - u) + .22 * cloud(N, 327, 3, 30, 2.) * st(.3, .9, u) - .22 * (v > .80) * st(.35, .75, u) - 1.2 * ((v > .10) & (v < .135))); face = st(.025, .055, e + .010 * g_ - chip * .05); wear = np.exp(-(u / .55) ** 2); h, soil_ = soil(328, (.285, .215, .145), (.215, .155, .100), .4); H = h * .5 + there * face * (11 + 5 * v - 4 * wear + ((fx - .5) * tl[..., 0] + (fy - .5) * tl[..., 1]) * 5 + f * .45 + g_ * .8 - chip * 3)
    pal = np.array([(.36, .205, .130), (.40, .255, .165), (.31, .165, .105), (.42, .315, .215), (.34, .225, .155)], np.float32); b = pal[(v * 977).astype(int) % 5] * (.82 + .34 * ((v * 131) % 1))[..., None] * (1 + .07 * f + .06 * g_)[..., None]; b = mix(b, flat(N, (.385, .300, .205)), np.clip(.30 + .25 * cloud(N, 329, 3, 60, 2.), 0, .75)); on = there * face; al = st(1., .90, u) * np.maximum(st(.0, .5, there), .75 * st(1.0, .75, u + .15 * g_)); return H, mm, mix(soil_ * .85, b, on), al
LAY = ['path', 'ruts', 'churn', 'mud', 'litter', 'gravel', 'crumbs', 'ash', 'weeds', 'leaves', 'crust', 'slabs', 'ripple', 'pave']      # the same order as LAY in kit.py

def half(a): return a.reshape(512, 2, 512, 2, -1).mean((1, 3))
def slopes(h, mm, deep=1.):
    px = mm / h.shape[0]; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px) * deep; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px) * deep; l = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.stack([-gx / l * .5 + .5, gy / l * .5 + .5], -1)
def u8(a): return np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)
def kit(names):
    for k in names or KIT:
        r = globals()[k]()
        if r[0] is None: c, n = r[1], r[2]
        else: h, mm, col = r; ao = shade(h, mm); col = crisp(col, h, mm, .18) * (ao ** .8 * .5 + .5)[..., None]; c = u8(M.to_srgb(half(col))); n = u8(half(np.concatenate([slopes(h, mm), np.clip(ao, .08, 1)[..., None]], -1)))
        np.savez(f'{RAW}/kit_{k}.npz', c=c, n=n); print(k, c.mean((0, 1)).round(), flush=True)
    A = [np.load(f'{RAW}/kit_{k}.npz') for k in KIT]
    for s, q in (('c', 82), ('n', 84)): Image.fromarray(np.concatenate([a[s] for a in A])).save(f'{M.OUT}/o_kit_{s}.webp', quality=q, method=5); print(s, os.path.getsize(f'{M.OUT}/o_kit_{s}.webp') // 1024, 'KB')

def lay(names):
    """The place in the picture where there is nothing travels as the third number of the second picture."""
    for k in names or LAY:
        h, mm, col, al = globals()[k](); ao = shade(h, mm); col = crisp(col, h, mm, .22) * (ao ** .9 * .6 + .4)[..., None]; al = np.clip(al, 0, 1); q = half(np.concatenate([col * al[..., None], al[..., None]], -1)); full = np.concatenate([G(q[..., i], 14)[..., None] for i in range(4)], -1); w = st(.02, .2, q[..., 3:]); c = u8(M.to_srgb(q[..., :3] / np.maximum(q[..., 3:], 1e-3) * w + full[..., :3] / np.maximum(full[..., 3:], 1e-4) * (1 - w))); n = u8(np.concatenate([half(slopes(h, mm)), q[..., 3:]], -1))
        np.savez(f'{RAW}/lay_{k}.npz', c=c, n=n); print(k, c.mean((0, 1)).round(), flush=True)
    A = [np.load(f'{RAW}/lay_{k}.npz') for k in LAY]
    for s, q in (('c', 82), ('n', 84)): Image.fromarray(np.concatenate([a[s] for a in A])).save(f'{M.OUT}/o_lay_{s}.webp', quality=q, method=5); print(s, os.path.getsize(f'{M.OUT}/o_lay_{s}.webp') // 1024, 'KB')

# ---------------------------------------------------------------- two whole surfaces of their own: fine walls, and roofs
def ashlar(n=1024):
    """Squared limestone laid tight, as the emperor's masons did it: even courses, drafted edges, faces still showing the point."""
    import masonry as Y
    mm = 3600.; w = (cloud(n, 41, 4, 60, 2.4) * 3, cloud(n, 42, 4, 60, 2.4) * 3); d, i, k, U, V = Y.courses(n, mm, 143, [.52, .46, .55, .48, .52, .44, .50, .53], lambda r, h: r.uniform(560, 1150), w, 4, .015, (6, 16)); F = Y.face_of(n, i, k, U, V, d, 640, .8); chip = st(.9, 1.9, cloud(n, 144, 26, 240, 1.9) + .8 * st(-60, 0, d)) * 40 * st(-80, -5, d); d = d + chip + F['f'] * .5; on = st(3, -3, d); draft = st(-62, -48, d)
    h = Y.lerp(-9 + cloud(n, 145, 60, 400, 1.3) * 1.5, pick(i, k, 146, -3.5, 3.5) + F['h'] * (1.5 - 1.1 * draft) - draft * 3.2 - 7 * (1 - st(0, -16, d)) ** 2, on); r = np.random.default_rng(150); c = (Y.LIMESTONE[r.integers(0, 7, k)] * r.uniform(.90, 1.10, (k, 1)) * 1.08)[i]; c = Y.weathered(n, c, F, 660, .5); c = mix(Y.lime(n, 151, (.42, .37, .29))[1], c, on); c = c * (1 - .34 * Y.drips(n, 152))[..., None]; return h, mm, c
def tegula(n=1024):
    """Roof: flat tiles with their joints under half-round ones, each lapping the one below; some slipped, some mended, lichen."""
    mm = 2200.; x, y = grid(n); x = x + .0012 * cloud(n, 161, 3, 30, 2.); a, b = 5, 6; j = np.floor(y * b).astype(int) % b; u = x * a; i = np.floor(u).astype(int) % a; g = np.random.default_rng(162); sh = g.uniform(-.05, .05, (2, b, a)); f, g_ = cloud(n, 163, 90, None, .9), cloud(n, 164, 10, 160, 1.7); q = np.abs((u + .5) % 1 - .5); ic = np.floor(u + .5).astype(int) % a; cover = q < .175; vf = (y * b + sh[0][j, i]) % 1; vc = (y * b + .45 + sh[1][j, ic]) % 1; jc = np.floor(y * b + .45 + sh[1][j, ic]).astype(int) % b
    h = np.where(cover, 30 + 52 * np.sqrt(np.maximum(1 - (q / .18) ** 2, 0)) + 13 * (1 - vc), 15 * (1 - vf) + 5 * (np.abs(((u) % 1) - .5) > .30)) + f * .5 + g_ * 1.2; tone = np.where(cover, g.uniform(.72, 1.18, (b, a))[jc, ic], g.uniform(.72, 1.15, (b, a))[j, i]); hue = np.where(cover, g.random((b, a))[jc, ic], g.random((b, a))[j, i]); c = mix(flat(n, (.40, .175, .095)), flat(n, (.43, .27, .165)), hue) * tone[..., None] * (1 + .08 * f + .10 * g_)[..., None]
    c = mix(c, flat(n, (.17, .125, .095)), st(.1, 1.8, cloud(n, 165, 3, 90, 1.9)) * .65); c = mix(c, flat(n, (.36, .35, .25)), st(1.3, 1.8, cloud(n, 166, 30, 300, 1.4) + .7 * cloud(n, 167, 3, 12)) * .6); return h, mm, c
def wide(names):
    for k in names or ('ashlar', 'tegula'): h, mm, col = globals()[k](); ao = shade(h, mm); col = crisp(col, h, mm, .18) * (ao ** .8 * .55 + .45)[..., None]; print(k, M.save_image(f'o_{k}_c', col, 80, True) // 1024, M.save_image(f'o_{k}_n', np.concatenate([slopes(h, mm), np.clip(ao, .08, 1)[..., None]], -1), 80) // 1024, 'KB', flush=True)

if __name__ == '__main__': a = sys.argv[1:] or ['kit']; globals()[a[0]](a[1:])
