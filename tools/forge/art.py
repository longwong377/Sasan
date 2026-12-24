"""Pictures made for the great hall: the garden carpet and the mosaic of the siege of Antioch. Drawn large, then woven or set in stone. Usage: art.py [carpet|mosaic]"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G
from scipy.spatial import cKDTree
import mesh as M
from stone import spline
from tiles import nz

T = lambda *c: tuple(int(round(255 * v)) for v in M.to_srgb(np.array(c, float)))
class Paper:
    """Drawing in metres, y up, with smooth outlines."""
    def __init__(s, w, h, ppm, bg): s.w, s.h, s.k = w, h, ppm; s.im = Image.new('RGB', (int(w * ppm), int(h * ppm)), T(*bg)); s.d = ImageDraw.Draw(s.im)
    def xy(s, P): return [(x * s.k, (s.h - y) * s.k) for x, y in np.asarray(P)]
    def shape(s, P, c, smooth=True, line=None, lw=.02):
        P = np.asarray(P, float); P = spline(np.concatenate([P, P[:1]]), np.ones(len(P) + 1), 6)[0] if smooth else P; q = s.xy(P); s.d.polygon(q, fill=T(*c))
        if line: s.d.line(q + q[:1], fill=T(*line), width=max(1, int(lw * s.k)), joint='curve')
    def path(s, P, c, w, smooth=True): P = spline(P, np.ones(len(P)), 6)[0] if smooth and len(P) > 2 else np.asarray(P, float); q = s.xy(P); s.d.line(q, fill=T(*c), width=max(1, int(w * s.k)), joint='curve'); [s.d.ellipse([x - w * s.k / 2, y - w * s.k / 2, x + w * s.k / 2, y + w * s.k / 2], fill=T(*c)) for x, y in (q[0], q[-1])]
    def disc(s, x, y, r, c, ry=None): ry = ry or r; s.d.ellipse([(x - r) * s.k, (s.h - y - ry) * s.k, (x + r) * s.k, (s.h - y + ry) * s.k], fill=T(*c))
    def box(s, x0, x1, y0, y1, c): s.d.rectangle([x0 * s.k, (s.h - y1) * s.k, x1 * s.k, (s.h - y0) * s.k], fill=T(*c))
    def array(s, w, h): return (np.asarray(s.im.resize((w, h), Image.LANCZOS)) / 255.) ** 2.2
RED, DEEP, BLUE, SKY, GOLD, CREAM, GREEN, LEAF, ROSE, BLACK, WHITE = (.27, .024, .020), (.12, .010, .014), (.020, .040, .115), (.075, .20, .30), (.55, .34, .085), (.60, .50, .34), (.050, .115, .045), (.14, .24, .070), (.55, .17, .15), (.012, .010, .012), (.72, .68, .60)

def carpet(W=15., L=21., px=2048):
    """The Spring of Khosrow, imagined: a formal garden with streams, paths, trees in blossom and beds of flowers inside a border of pearls."""
    g = np.random.default_rng(12); p = Paper(L, W, 260, DEEP); cx, cy = L / 2, W / 2
    def flower(x, y, r, c, k=6, c2=GOLD): a = g.random() * 6; [p.disc(x + np.cos(a + i * 6.283 / k) * r * .62, y + np.sin(a + i * 6.283 / k) * r * .62, r * .46, c) for i in range(k)]; p.disc(x, y, r * .36, c2)
    def rosette(x, y, r): p.disc(x, y, r, GOLD); p.disc(x, y, r * .93, BLUE); [p.disc(x + np.cos(a) * r * .80, y + np.sin(a) * r * .80, r * .085, CREAM) for a in np.arange(24) * 6.283 / 24]; p.disc(x, y, r * .67, GOLD); p.disc(x, y, r * .62, RED); [p.shape([(x + np.cos(a) * r * .12, y + np.sin(a) * r * .12), (x + np.cos(a + .30) * r * .36, y + np.sin(a + .30) * r * .36), (x + np.cos(a) * r * .58, y + np.sin(a) * r * .58), (x + np.cos(a - .30) * r * .36, y + np.sin(a - .30) * r * .36)], CREAM) for a in np.arange(8) * 6.283 / 8]; p.disc(x, y, r * .16, GOLD)
    def tree(x, y, h, s=1, kind=0):
        p.path([(x, y), (x + .02 * s, y + h * .45), (x, y + h * .8)], (.16, .075, .035), h * .045)
        if kind == 0: p.shape([(x, y + h * 1.05), (x + h * .13, y + h * .72), (x + h * .17, y + h * .38), (x + h * .08, y + h * .16), (x - h * .08, y + h * .16), (x - h * .17, y + h * .38), (x - h * .13, y + h * .72)], GREEN); [p.path([(x, y + h * (.2 + .13 * i)), (x + q * h * .11 * (1 - .09 * i), y + h * (.30 + .13 * i))], LEAF, h * .016) for i in range(6) for q in (-1, 1)]
        else:
            for i in range(9): a = np.pi * (.08 + .84 * i / 8); q = [(x, y + h * .42), (x + np.cos(a) * h * .20, y + h * (.52 + .20 * np.sin(a))), (x + np.cos(a) * h * .40, y + h * (.56 + .42 * np.sin(a)))]; p.path(q, (.16, .075, .035), h * .018); [flower(q[2][0] + g.normal(0, h * .035), q[2][1] + g.normal(0, h * .035), h * .062, (ROSE, CREAM, (.62, .36, .30))[int(g.integers(3))], 5) for _ in range(2)]; [p.disc(q[1][0] + g.normal(0, h * .05), q[1][1] + g.normal(0, h * .05), h * .032, LEAF) for _ in range(3)]
    # borders
    p.box(0, L, 0, W, GOLD); p.box(.10, L - .10, .10, W - .10, RED); b = 1.55
    for side, n, f in ((0, int(L / .74), lambda t: (t * L, b * .56)), (1, int(L / .74), lambda t: (t * L, W - b * .56)), (2, int(W / .74), lambda t: (b * .56, t * W)), (3, int(W / .74), lambda t: (L - b * .56, t * W))):
        for i in range(n):
            x, y = f((i + .5) / n); d = (0, 1) if side < 2 else (1, 0)
            if min(x, L - x) < 1.2 and min(y, W - y) < 1.2: continue
            if i % 2: rosette(x, y, .34)
            else: p.disc(x, y, .33, BLUE); [p.shape([(x + np.cos(a) * .05, y + np.sin(a) * .05), (x + np.cos(a + .22) * .19, y + np.sin(a + .22) * .19), (x + np.cos(a) * .31, y + np.sin(a) * .31), (x + np.cos(a - .22) * .19, y + np.sin(a - .22) * .19)], (GOLD, CREAM)[q % 2]) for q, a in enumerate(np.arange(8) * 6.283 / 8)]
    for x, y in ((.84, .84), (L - .84, .84), (.84, W - .84), (L - .84, W - .84)): rosette(x, y, .60)
    for q, (o, r, c) in enumerate(((.20, .034, CREAM), (b, .040, CREAM))):
        P = [(x, y) for y in (o, W - o) for x in np.arange(o, L - o + .01, .135)] + [(x, y) for x in (o, L - o) for y in np.arange(o, W - o + .01, .135)]; p.box(o - .07, L - o + .07, o - .07, o + .07, BLUE); p.box(o - .07, L - o + .07, W - o - .07, W - o + .07, BLUE); p.box(o - .07, o + .07, o, W - o, BLUE); p.box(L - o - .07, L - o + .07, o, W - o, BLUE); [p.disc(x, y, r, c) for x, y in P]
    # the garden: gold paths, a cross of water, beds
    a = b + .10; p.box(a, L - a, a, W - a, (.42, .25, .070)); ch = .62
    beds = [(x0, x1, y0, y1) for (x0, x1) in ((a + .22, cx - ch - 3.42), (cx - ch - 3.02, cx - ch - .30), (cx + ch + .30, cx + ch + 3.02), (cx + ch + 3.42, L - a - .22)) for (y0, y1) in ((a + .22, cy - ch - .30), (cy + ch + .30, W - a - .22))]
    for i, (x0, x1, y0, y1) in enumerate(beds):
        col = ((.026, .046, .105), (.17, .022, .022), (.085, .020, .045), (.075, .095, .030))[i % 4]; p.box(x0 - .06, x1 + .06, y0 - .06, y1 + .06, CREAM); p.box(x0, x1, y0, y1, col); w, h = x1 - x0, y1 - y0; up = y0 > cy; tree(x0 + w / 2, y0 + .28, h * .78, 1, i // 2 % 2)
        for _ in range(int(w * h * 7)):
            x, y = g.uniform(x0 + .16, x1 - .16), g.uniform(y0 + .16, y1 - .16)
            if abs(x - x0 - w / 2) < h * .26 and y > y0 + .3 and y < y0 + h * .97 and abs(x - x0 - w / 2) < h * .05 + (y - y0) * .4: continue
            r = g.uniform(.055, .105); [p.disc(x + np.cos(q) * r * 1.4, y + np.sin(q) * r * 1.4, r * .42, LEAF) for q in g.random(2) * 6.28]; flower(x, y, r, (ROSE, CREAM, GOLD, (.45, .06, .05), SKY)[int(g.integers(5))], int(g.integers(5, 8)))
        for q in (0, 1): X, Y = (x0 + .42 if q else x1 - .42), y0 + .36; s = 1 if q else -1; p.shape([(X - .20 * s, Y), (X - .05 * s, Y + .13), (X + .16 * s, Y + .10), (X + .23 * s, Y + .24), (X + .33 * s, Y + .20), (X + .22 * s, Y + .04), (X + .10 * s, Y - .07), (X - .10 * s, Y - .08)], CREAM); p.path([(X, Y - .05), (X, Y - .16)], CREAM, .025); p.path([(X - .2 * s, Y), (X - .36 * s, Y + .02), (X - .42 * s, Y - .08)], (SKY, GOLD)[q], .07)        # a bird
    for (x0, x1, y0, y1) in ((a, L - a, cy - ch, cy + ch), (cx - ch, cx + ch, a, W - a)):
        p.box(x0, x1, y0, y1, CREAM); p.box(x0 + .05, x1 - .05, y0 + .07, y1 - .07, SKY); lng = x1 - x0 > y1 - y0
        for k in range(-3, 4):
            t = np.linspace(0, 1, 90); q = k * .145 + .034 * np.sin(t * (x1 - x0 + y1 - y0) * 7.5 + k * 1.3); P = np.stack([x0 + .06 + t * (x1 - x0 - .12), cy + q], 1) if lng else np.stack([cx + q, y0 + .06 + t * (y1 - y0 - .12)], 1); p.path(P, (.22, .42, .50) if k % 2 else (.035, .11, .20), .030, False)
        for i in range(9): t = (i + .5) / 9; x, y = (x0 + t * (x1 - x0), cy + (.25 if i % 2 else -.25)) if lng else (cx + (.25 if i % 2 else -.25), y0 + t * (y1 - y0)); s = 1 if i % 3 else -1; p.shape([(x - .15, y), (x, y + .055), (x + .13, y), (x + .21, y + .06), (x + .21, y - .06), (x + .13, y), (x, y - .055)], WHITE if i % 2 else GOLD)
    rosette(cx, cy, 1.55); p.disc(cx, cy, .50, GOLD); rosette(cx, cy, .46)
    A = p.array(px, int(round(px * W / L))); n = A.shape; f = nz(1024, 5, 3, 5); f2 = nz(1024, 90, 4, 3); y, x = np.mgrid[0:n[0], 0:n[1]]; q = f[y * 1024 // n[1] % 1024, x * 1024 // n[1]]; r = f2[y % 1024, x % 1024]; A = A * (1 + .16 * q + .16 * r)[..., None]; A = A * .88 + G(A, (1, 1, 0)) * .12; m = A.mean((0, 1)); A = (A - m) * .62 + m * .82; print('carpet', M.save_image('t_carpet', A, 86, True) // 1024, 'KB')

def horse(p, x, y, s, f, coat, cloth, rider, crown=False, lance=True, mail=True):
    """A horseman in profile. f: 1 faces right. s: height of the horse at the shoulder, metres."""
    q = lambda P: [(x + a * s * f, y + b * s) for a, b in P]; dark = tuple(v * .45 for v in coat); L = dict(line=BLACK, lw=.02)
    for P in ([(-.62, .62), (-.74, .40), (-.88, .22), (-1.02, .04)], [(.40, .60), (.62, .42), (.60, .22), (.80, .16)]): p.path(q(P), dark, .11 * s)                      # far legs
    p.path(q([(-.80, .92), (-1.02, .86), (-1.10, .60), (-1.02, .42)]), dark, .10 * s)                                                                       # tail
    p.shape(q([(-.84, .86), (-.72, 1.02), (-.30, .98), (.14, 1.0), (.36, 1.10), (.55, 1.38), (.62, 1.56), (.70, 1.54), (.74, 1.46), (.98, 1.28), (1.02, 1.18), (.90, 1.14), (.74, 1.20), (.64, 1.02), (.60, .78), (.44, .58), (.05, .54), (-.40, .52), (-.76, .58)]), coat, **L)
    for P in ([(-.66, .66), (-.52, .42), (-.70, .24), (-.62, .03)], [(.46, .66), (.78, .56), (.82, .34), (.98, .30)]): p.path(q(P), coat, .125 * s)
    p.path(q([(.34, 1.10), (.50, 1.40), (.60, 1.56)]), dark, .09 * s); p.disc(*q([(.76, 1.38)])[0], .028 * s, BLACK)
    p.shape(q([(-.70, .98), (-.20, .97), (.30, 1.04), (.40, .72), (.10, .50), (-.45, .50), (-.74, .62)]), cloth, **L); [p.disc(*q([(a, b)])[0], .035 * s, GOLD) for a in np.linspace(-.6, .28, 6) for b in (.64, .82)]
    p.path(q([(-.05, 1.0), (.18, .82), (.10, .52), (.24, .46)]), rider, .15 * s); p.shape(q([(-.24, 1.02), (.14, 1.02), (.18, 1.36), (.12, 1.62), (-.14, 1.62), (-.24, 1.36)]), rider, **L)
    if mail: [p.disc(*q([(a + .03 * (j % 2), b)])[0], .020 * s, WHITE) for j, b in enumerate(np.linspace(1.1, 1.56, 7)) for a in np.linspace(-.17, .08, 5)]
    p.path(q([(-.02, 1.52), (.24, 1.38), (.40, 1.42)]), rider, .11 * s); p.disc(*q([(-.01, 1.76)])[0], .115 * s, (.50, .29, .18)); p.shape(q([(.04, 1.70), (.12, 1.62), (-.02, 1.60), (-.10, 1.66)]), BLACK)
    if crown: p.box(*sorted((x - .15 * s, x + .13 * s)), y + 1.83 * s, y + 1.92 * s, GOLD); [p.shape(q([(a - .045, 1.92), (a, 2.03), (a + .045, 1.92)]), GOLD, False) for a in (-.11, -.01, .09)]; p.disc(*q([(-.01, 2.13)])[0], .095 * s, GOLD); p.path(q([(-.14, 1.86), (-.40, 1.92), (-.62, 1.80), (-.78, 1.88)]), ROSE, .05 * s); p.path(q([(-.14, 1.84), (-.38, 1.78), (-.60, 1.68)]), ROSE, .05 * s)
    else: p.shape(q([(-.13, 1.80), (-.09, 1.94), (-.01, 2.04), (.08, 1.94), (.12, 1.80)]), (.42, .41, .40), **L); p.path(q([(-.12, 1.80), (-.14, 1.62), (-.08, 1.58)]), (.24, .23, .22), .06 * s)
    if lance: p.path(q([(-.70, 1.24), (1.70, 1.60)]), (.30, .16, .06), .035 * s, False); p.shape(q([(1.66, 1.555), (1.92, 1.635), (1.66, 1.635)]), WHITE, False)
def mosaic(W=13., H=3.6, px=2048):
    """Khosrow before Antioch, after the ninth-century poem that describes it: the king in green on a pale horse, ranks under the banner, the walls holding."""
    p = Paper(W, H, 240, (.52, .345, .095)); g = np.random.default_rng(8); p.box(0, W, 0, .62, (.16, .19, .065)); p.box(0, W, .60, .64, BLACK); [p.path([(x, .10 + .4 * g.random()), (x + .05, .24 + .4 * g.random())], LEAF, .03, False) for x in np.arange(.2, W, .17)]
    for x, w, h in ((.45, .95, 2.75), (2.45, .95, 2.55), (4.15, .85, 2.35)):                    # towers
        p.box(x, x + w, .5, h, CREAM); p.box(x - .06, x + w + .06, h, h + .10, (.34, .26, .17)); [p.box(x - .04 + i * (w + .08) / 5, x - .04 + (i + .55) * (w + .08) / 5, h + .10, h + .32, CREAM) for i in range(5)]; [p.box(x + .05 + (.12 if j % 2 else 0) + i * .24, x + .07 + (.12 if j % 2 else 0) + i * .24, .6 + j * .16, .74 + j * .16, (.40, .31, .21)) for j in range(int((h - .7) / .16)) for i in range(4)]; p.box(x + w / 2 - .10, x + w / 2 + .10, h - .72, h - .34, BLACK); p.disc(x + w / 2, h - .34, .10, BLACK)
    for x0, x1 in ((1.40, 2.45), (3.40, 4.15)): p.box(x0, x1, .5, 1.85, (.47, .39, .26)); p.box(x0, x1, 1.85, 1.93, (.34, .26, .17)); [p.box(x0 + .04 + i * .26, x0 + .19 + i * .26, 1.93, 2.10, (.47, .39, .26)) for i in range(int((x1 - x0) / .26))]; [p.path([(x0, .7 + j * .19), (x1, .7 + j * .19)], (.36, .28, .18), .018, False) for j in range(6)]
    p.disc(1.92, 1.18, .30, BLACK); p.box(1.62, 2.22, .6, 1.18, BLACK); [p.path([(1.62 + i * .15, .6), (1.62 + i * .15, 1.40)], (.25, .13, .05), .10, False) for i in range(1, 4)]
    for x, y in ((1.60, 1.95), (2.10, 1.95), (3.55, 1.95), (3.92, 1.95), (.92, 2.85), (2.92, 2.66), (4.58, 2.46)):                       # defenders with round shields
        p.box(x - .10, x + .10, y, y + .32, (.10, .08, .22)); p.disc(x, y + .42, .085, (.50, .29, .18)); p.shape([(x - .10, y + .45), (x, y + .60), (x + .10, y + .45)], (.42, .41, .40)); p.disc(x + .10, y + .16, .14, RED); p.disc(x + .10, y + .16, .05, GOLD); p.path([(x + .16, y), (x + .22, y + .72)], (.30, .16, .06), .025, False)
    for a, b, c, d in ((4.9, 2.95, 6.1, 2.55), (5.2, 3.10, 6.5, 2.70), (3.1, 3.05, 5.6, 3.28), (2.3, 3.30, 4.6, 3.38)): p.path([(a, b), (c, d)], (.20, .10, .04), .016, False)              # arrows
    horse(p, 11.9, .62, .98, -1, (.20, .11, .06), BLUE, (.10, .12, .26)); horse(p, 9.95, .70, .98, -1, (.09, .06, .05), RED, (.25, .05, .04)); p.path([(8.75, .7), (8.75, 3.42)], (.30, .16, .06), .04, False); p.shape([(8.75, 3.40), (9.45, 3.34), (10.15, 3.42), (10.10, 3.02), (9.4, 2.94), (8.75, 3.0)], RED); p.disc(9.4, 3.18, .13, GOLD); p.disc(9.4, 3.18, .07, DEEP)
    horse(p, 7.55, .62, 1.12, -1, (.55, .42, .22), DEEP, (.055, .15, .065), True, True, False)
    for x in (5.55, 5.02): p.box(x - .11, x + .11, .95, 1.40, (RED if x > 5.3 else BLUE)); p.path([(x - .06, .95), (x - .10, .62)], (.10, .08, .06), .10, False); p.path([(x + .06, .95), (x + .14, .62)], (.10, .08, .06), .10, False); p.disc(x, 1.53, .10, (.50, .29, .18)); p.shape([(x - .11, 1.56), (x, 1.76), (x + .11, 1.56)], (.42, .41, .40)); p.path([(x - .02, 1.32), (x - .32, 1.40)], (.50, .29, .18), .06, False); p.path([(x - .28, 1.74), (x - .42, 1.40), (x - .28, 1.06)], (.25, .13, .05), .035)
    A = p.array(px, int(px * H / W)); h, w = A.shape[:2]; r = np.random.default_rng(3); s = 7.2; gy, gx = np.mgrid[0:int(h / s) + 1, 0:int(w / s) + 1]; q = np.stack([(gx + .5 + r.uniform(-.2, .2, gx.shape)) * s, (gy + .5 + r.uniform(-.2, .2, gx.shape)) * s], -1).reshape(-1, 2); t = cKDTree(q); y, x = np.mgrid[0:h, 0:w]; d, i = t.query(np.stack([x, y], -1).reshape(-1, 2), 2, workers=-1); src = A[np.clip(q[:, 1].astype(int), 0, h - 1), np.clip(q[:, 0].astype(int), 0, w - 1)] * r.uniform(.72, 1.22, (len(q), 1)); joint = np.clip((d[:, 1] - d[:, 0]) / 1.5, 0, 1).reshape(h, w, 1); O = src[i[:, 0]].reshape(h, w, 3) * joint + np.array([.16, .13, .10]) * (1 - joint); print('mosaic', M.save_image('t_mosaic', O, 82, True) // 1024, 'KB')
def derafsh(px=768):
    """The royal banner as the poets give it: a smith's leather apron grown into cloth of purple, gold and jewels round a star."""
    p = Paper(3.4, 3.4, 420, (.55, .34, .085)); c = 1.7; P = (.105, .012, .075); p.box(.10, 3.3, .10, 3.3, P); [(p.disc(x, y, .055, CREAM), p.disc(x + .017, y + .02, .018, WHITE)) for t in np.arange(.20, 3.21, .150) for x, y in ((t, .20), (t, 3.20), (.20, t), (3.20, t))]; p.box(.33, 3.07, .33, 3.07, GOLD); p.box(.37, 3.03, .37, 3.03, RED); p.box(.47, 2.93, .47, 2.93, GOLD); p.box(.50, 2.90, .50, 2.90, P)
    star = lambda R, r, k, a0, col: p.shape([(c + np.sin(a0 + i * np.pi / k) * (r if i % 2 else R), c + np.cos(a0 + i * np.pi / k) * (r if i % 2 else R)) for i in range(2 * k)], col, False)
    for a in range(4): t = a * np.pi / 2 + np.pi / 4; X = lambda u, v: (c + np.sin(t) * u + np.cos(t) * v, c + np.cos(t) * u - np.sin(t) * v); p.shape([X(.25, 0), X(.75, .30), X(1.50, 0), X(.75, -.30)], GOLD); p.shape([X(.36, 0), X(.76, .21), X(1.34, 0), X(.76, -.21)], (.03, .07, .20)); [p.disc(*X(u, 0), r, q) for u, r, q in ((.62, .06, RED), (.82, .08, CREAM), (1.02, .05, RED))]
    star(1.12, .30, 4, 0, GOLD); star(.98, .25, 4, 0, (.30, .022, .035)); star(.72, .19, 4, 0, GOLD); p.disc(c, c, .36, GOLD); p.disc(c, c, .31, (.03, .07, .20)); [p.disc(c + np.cos(a) * .24, c + np.sin(a) * .24, .042, CREAM) for a in np.arange(14) * 6.283 / 14]; p.disc(c, c, .15, GOLD); p.disc(c, c, .11, (.35, .02, .03)); p.disc(c - .03, c + .03, .03, ROSE)
    A = p.array(px, px); f = nz(px, 9, 31, 5); w = nz(px, 160, 32, 2); print('derafsh', M.save_image('t_derafsh', A * (1 + .22 * f + .16 * w)[..., None] * .9, 86, True) // 1024, 'KB')
if __name__ == '__main__':
    for f in (sys.argv[1:] or ['carpet', 'mosaic', 'derafsh']): globals()[f]()
