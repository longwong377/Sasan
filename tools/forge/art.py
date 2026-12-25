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

def carpet(W=15., L=21., px=4096):
    """The Spring of Khosrow, imagined as weavers would have had to make it: a garden seen from above, knot by knot. One picture point is one knot, five millimetres across. Watercourses with fish and duck, forty-eight beds each planted differently, trees lying outward from the water, a border of pearl roundels between two guards."""
    k = px / L; w, h = px, int(round(px * W / L)); g = np.random.default_rng(12); im = Image.new('P', (w, h), 0); d = ImageDraw.Draw(im); q_ = lambda v: int(round(v * k))
    # the dyer's shelf. Madder, indigo, weld, walnut, undyed wool
    P = dict(red=(.250, .030, .026), wine=(.115, .016, .022), rose=(.44, .150, .115), blush=(.56, .32, .22), navy=(.016, .028, .075), blue=(.045, .110, .215), sky=(.150, .265, .330), pale=(.330, .420, .400), gold=(.450, .275, .070), straw=(.560, .400, .170), cream=(.560, .480, .340), white=(.660, .600, .480), green=(.045, .095, .040), leaf=(.120, .190, .060), sage=(.250, .290, .140), brown=(.105, .055, .030), black=(.020, .016, .016), orange=(.470, .165, .040)); N = list(P); C = {n: i for i, n in enumerate(N)}
    # shapes in metres, y down the picture; (x, y) turned by a quarter as often as asked, so that every planting can lie any way
    class Pen:
        def __init__(s, ox, oy, t=0, m=1): s.o = ox, oy; s.t = t; s.m = m
        def at(s, P_): P_ = np.asarray(P_, float).reshape(-1, 2) * [s.m, -1]; a = s.t * np.pi / 2; c, n = round(np.cos(a)), round(np.sin(a)); return [((s.o[0] + x * c - y * n) * k, (s.o[1] + x * n + y * c) * k) for x, y in P_]
        def poly(s, P_, c): d.polygon(s.at(P_), fill=C[c])
        def line(s, P_, c, t=.012): d.line(s.at(P_), fill=C[c], width=max(1, q_(t)))
        def dot(s, x, y, r, c, ry=None): (a, b), = s.at([(x, y)]); ry = ry or r; ra, rb = (r, ry) if s.t % 2 == 0 else (ry, r); d.ellipse([a - ra * k, b - rb * k, a + ra * k, b + rb * k], fill=C[c])
        def box(s, x0, x1, y0, y1, c): A_ = s.at([(x0, y0), (x1, y1)]); xs, ys = sorted((A_[0][0], A_[1][0])), sorted((A_[0][1], A_[1][1])); d.rectangle([xs[0], ys[0], xs[1] - 1, ys[1] - 1], fill=C[c])
        def sub(s, x, y, t=0, m=1): (a, b), = s.at([(x, y)]); return Pen(a / k, b / k, (s.t + t) % 4, m * s.m)
    def petals(p, x, y, r, n, c, c2, a0=0., fat=.42):
        for i in range(n): a = a0 + i * 6.283 / n; u = np.array([np.sin(a), np.cos(a)]); v = np.array([u[1], -u[0]]); p.poly([(x, y) + u * r * .18, (x, y) + u * r * .55 + v * r * fat * .8, (x, y) + u * r * .88 + v * r * fat * .45, (x, y) + u * r, (x, y) + u * r * .88 - v * r * fat * .45, (x, y) + u * r * .55 - v * r * fat * .8], c)
        p.dot(x, y, r * .26, c2)
    def rosette(p, x, y, r, c=('gold', 'navy', 'cream', 'red')):
        p.dot(x, y, r, c[0]); p.dot(x, y, r * .90, c[1]); n = max(8, int(r * 58)); [p.dot(x + np.sin(a) * r * .79, y + np.cos(a) * r * .79, r * 2.0 / n, c[2]) for a in np.arange(n) * 6.283 / n]; p.dot(x, y, r * .66, c[0]); p.dot(x, y, r * .60, c[3]); petals(p, x, y, r * .54, 8, 'cream', 'gold'); petals(p, x, y, r * .34, 8, 'blue', 'gold', .39)
    leaf = lambda p, x, y, a, l, c='leaf', w_=.34: p.poly([(x, y)] + [(x + np.sin(a) * l * t + np.cos(a) * l * w_ * v, y + np.cos(a) * l * t - np.sin(a) * l * w_ * v) for t, v in ((.35, .8), (.7, .6), (1., 0), (.7, -.6), (.35, -.8))], c)
    # ---- what grows. Each: (pen, width, height), its foot at the middle of the lower edge
    def cypress_(p, x, y, H):
        p.box(x - .014, x + .014, y, y + H * .16, 'brown'); w_ = H * .13; t = np.linspace(0, 1, 13); o = w_ * np.sin(np.pi * np.clip(t, 0, 1) ** .62) * (1 + .12 * (np.arange(13) % 2)); p.poly([(x - a, y + H * (.12 + .88 * b)) for a, b in zip(o, t)] + [(x + a, y + H * (.12 + .88 * b)) for a, b in zip(o[::-1], t[::-1])], 'green')
        for i in range(int(H / .055)): b = y + H * .20 + i * .055; s = w_ * np.sin(np.pi * np.clip((b - y) / H - .12, 0, 1) ** .62) * .72; [p.line([(x, b), (x + q * s, b + s * .55)], 'sage' if i % 2 else 'leaf', .007) for q in (-1, 1)]
    def tree_(p, x, y, H, fruit='red', bloom=False):
        trunk = [(x + .02 * np.sin(i * 1.3) * H, y + H * .62 * i / 6) for i in range(7)]; p.line(trunk, 'brown', H * .042); p.poly([(x - H * .06, y), (x + H * .06, y), (x + H * .018, y + H * .07), (x - H * .018, y + H * .07)], 'brown'); e = []
        for i in range(8): b = y + H * (.26 + .05 * i); s = 1 if i % 2 else -1; tip = (x + s * H * (.34 - .026 * i), b + H * (.10 + .035 * i)); mid = (x + s * H * .16, b + H * .015); p.line([(x, b), mid, tip], 'brown', H * .016); e += [mid, tip, ((mid[0] + tip[0]) / 2 + s * .01, (mid[1] + tip[1]) / 2 + H * .05)]
        e += [(x, y + H * .74), (x - H * .1, y + H * .80), (x + H * .1, y + H * .80), (x, y + H * .90)]; r = np.random.default_rng(int(x * 991 + y * 77) % 10000)
        for a, b in e: [leaf(p, a, b, r.uniform(0, 6.283), H * r.uniform(.055, .085), ('leaf', 'green', 'sage')[int(r.integers(3))]) for _ in range(7)]
        for a, b in e: [(petals(p, a + r.normal(0, H * .035), b + r.normal(0, H * .035), H * .036, 5, ('blush', 'white')[int(r.integers(2))], 'gold') if bloom else (p.dot(a + r.normal(0, H * .04), b + r.normal(0, H * .04), H * .024, fruit), None)) for _ in range(3 if bloom else 2)]
    def lily(p, x, y, H, c='rose', c2='gold'):
        p.line([(x, y), (x, y + H * .72)], 'sage', .009); [leaf(p, x, y + H * .1, s * a, H * l, 'leaf', .16) for s in (-1, 1) for a, l in ((.5, .52), (.95, .36))]; t = y + H * .66; p.poly([(x - H * .04, t), (x - H * .15, t + H * .26), (x - H * .055, t + H * .19), (x, t + H * .34), (x + H * .055, t + H * .19), (x + H * .15, t + H * .26), (x + H * .04, t)], c); p.line([(x, t + H * .04), (x, t + H * .24)], c2, .008)
    def rose_(p, x, y, H, c='red'):
        r = np.random.default_rng(int(x * 577 + y * 131) % 9999)
        for i in range(7): a = (i - 3) * .27; tip = (x + np.sin(a) * H * .8, y + np.cos(a) * H * (.80 - .05 * abs(i - 3))); mid = ((x * .55 + tip[0] * .45) + .01, y + H * .42); p.line([(x, y), mid, tip], 'sage', .007); [leaf(p, *(np.array(mid) * (1 - t) + np.array(tip) * t), a + s * .9, H * .13, 'leaf') for t in (.1, .5) for s in (-1, 1)]; petals(p, *tip, H * .105, 5, c, 'gold', r.uniform(0, 1), .55)
    def bird(p, x, y, s=.2, c='sky', c2='gold'):
        p.poly([(x - s * .9, y + s * .12), (x - s * .35, y - s * .16), (x + s * .25, y - s * .18), (x + s * .52, y + s * .10), (x + s * .50, y + s * .40), (x + s * .66, y + s * .50), (x + s * .84, y + s * .44), (x + s * .68, y + s * .62), (x + s * .46, y + s * .62), (x + s * .30, y + s * .30), (x - s * .2, y + s * .22)], c); p.poly([(x - s * .3, y + s * .12), (x + s * .15, y + s * .16), (x - s * .05, y - s * .10), (x - s * .75, y + s * .05)], c2); p.line([(x + s * .22, y + s * .30), (x + s * .46, y + s * .34)], 'cream', .012); p.dot(x + s * .56, y + s * .53, .006, 'black'); [p.line([(x + a * s, y - s * .16), (x + a * s + .01, y - s * .36), (x + a * s + .04, y - s * .36)], 'orange', .007) for a in (-.05, .12)]; p.poly([(x - s * .85, y + s * .16), (x - s * 1.5, y + s * .28), (x - s * 1.45, y - s * .02), (x - s * .8, y)], c2)
    fields = ['navy', 'red', 'wine', 'green', 'gold', 'blue', 'brown', 'red', 'navy']
    def sprinkle(p, w_, h_, n, pal=('rose', 'cream', 'gold', 'sky', 'orange')):
        """Small flowers and leaves wherever the ground still shows."""
        for _ in range(n):
            x, y = g.uniform(-w_ / 2 + .04, w_ / 2 - .04), g.uniform(.04, h_ - .04); (a, b), = p.at([(x, y)]); a, b = int(np.clip(a, 3, w - 4)), int(np.clip(b, 3, h - 4)); e = max(3, q_(.028)); bg = im.getpixel((a, b))
            if any(im.getpixel((int(np.clip(a + u * e, 0, w - 1)), int(np.clip(b + v * e, 0, h - 1)))) != bg for u, v in ((-1, 0), (1, 0), (0, 1), (0, -1), (1, 1), (-1, -1))): continue
            if g.random() < .55: petals(p, x, y, g.uniform(.022, .036), int(g.integers(4, 7)), pal[int(g.integers(len(pal)))], 'gold' if g.random() < .6 else 'cream', g.uniform(0, 1), .5)
            else: t = g.uniform(0, 6.283); leaf(p, x, y, t, .045, 'sage'); leaf(p, x, y, t + 1.1, .04, 'leaf')
    def bed(p, w_, h_, kind, bg):
        p.box(-w_ / 2, w_ / 2, 0, h_, bg)
        if kind == 0: n = max(2, int(w_ / .42)); [cypress_(p, -w_ / 2 + w_ * (i + .5) / n, .05, h_ * (.90 if i % 2 == 0 else .78)) for i in range(n)]; [lily(p, -w_ / 2 + w_ * i / n, .04, h_ * .34, ('rose', 'cream', 'orange')[i % 3]) for i in range(1, n)]
        elif kind == 1: tree_(p, 0, .04, min(h_ * .96, w_ * 1.16), 'orange' if bg != 'red' else 'gold'); [bird(p.sub(s * w_ * .33, h_ * .09, 0, s), 0, 0, .15, ('sky', 'cream')[s > 0]) for s in (-1, 1)]; [lily(p, s * w_ * .43, h_ * .02 + .3, h_ * .26, 'cream') for s in (-1, 1)]
        elif kind == 2:                                                  # staggered flowers in a net
            a = .30
            for i in range(-1, int(w_ / a) + 2):
                for j in range(-1, int(h_ / (a * .62)) + 1):
                    x, y = -w_ / 2 + (i + .5 * (j % 2)) * a, .02 + j * a * .62
                    if abs(x) < w_ / 2 - .09 and .0 < y < h_ - .23: lily(p, x, y, .20, ('rose', 'cream', 'sky', 'gold')[(i + 2 * j) % 4], 'red')
        elif kind == 3: n = max(2, int(w_ / .52)); [rose_(p, -w_ / 2 + w_ * (i + .5) / n, h_ * f, h_ * .44, ('red', 'cream', 'rose')[(i + (f > .3)) % 3] if bg != 'red' else ('cream', 'gold')[i % 2]) for i in range(n) for f in (.03, .51)]
        elif kind == 4:                                                  # a vine climbing in rings
            n = max(2, int(h_ / .36)); q = min(w_ * .30, .26)
            for col in np.linspace(-w_ / 2 + q * 1.25, w_ / 2 - q * 1.25, max(1, int(w_ / (q * 2.5)))):
                t = np.linspace(0, n * np.pi, n * 9); X = col + q * np.sin(t); Y = .05 + t / t[-1] * (h_ - .12); p.line(np.stack([X, Y], 1), 'sage', .014)
                for i in range(n): m_ = .05 + (i + .5) / n * (h_ - .12); s = 1 if i % 2 == 0 else -1; [p.dot(col - s * .02 + .032 * (u - v / 2), m_ + .04 - .030 * v, .016, 'rose' if bg != 'red' else 'navy') for v in range(4) for u in range(-(3 - v) // 2 + 1, (3 - v) // 2 + 2)]; [leaf(p, col + s * q, m_, s * a, .10, c, .5) for a, c in ((.7, 'leaf'), (1.6, 'sage'), (2.5, 'leaf'))]
        elif kind == 5: tree_(p, 0, .04, min(h_ * .97, w_ * 1.16), bloom=True); [cypress_(p, s * w_ * .40, .04, h_ * .60) for s in (-1, 1)]
        elif kind == 6: tree_(p, -w_ * .25, .04, min(h_ * .82, w_ * .62), 'red'); tree_(p, w_ * .25, .04, min(h_ * .82, w_ * .62), 'gold', True); [lily(p, s * w_ * .25, h_ * .62, h_ * .3, 'cream') for s in (-1, 1)]; bird(p.sub(0, h_ * .84), 0, 0, .13, 'cream', 'rose')
        elif kind == 7:                                                  # palmettes in ogees
            a = .44
            for i in range(-1, int(w_ / a) + 2):
                for j in range(-1, int(h_ / (a * .7)) + 2):
                    x, y = -w_ / 2 + (i + .5 * (j % 2)) * a, j * a * .7 + .06
                    if abs(x) > w_ / 2 - .13 or y > h_ - .27 or y < 0: continue
                    [leaf(p, x, y, s * a_, l, c, .22) for a_, l, c in ((1.3, .12, 'leaf'), (.85, .17, 'gold'), (.42, .21, 'rose'), (0, .23, 'cream')) for s in (-1, 1)]; p.dot(x, y + .01, .022, 'gold')
        sprinkle(p, w_, h_, int(w_ * h_ * 95))
    # ---- borders
    Z = Pen(0, 0); full = lambda o, c: d.rectangle([q_(o), q_(o), w - 1 - q_(o), h - 1 - q_(o)], fill=C[c])
    for o, c in ((0, 'brown'), (.05, 'gold'), (.075, 'cream'), (.30, 'gold'), (.325, 'red'), (1.50, 'gold'), (1.525, 'navy'), (1.74, 'gold'), (1.765, 'straw')): full(o, c)
    def run(o, step, f, trim=0.):
        """Along all four sides at depth o, evenly, turning the corner."""
        for side in range(4):
            LL = (L if side % 2 == 0 else W) - 2 * o - 2 * trim; n = max(1, round(LL / step)); a = LL / n
            for i in range(n): u = o + trim + (i + .5) * a; x, y = [(u, W - o), (o, u), (u, o), (L - o, u)][side]; f(Pen(x, y, [0, 1, 2, 3][side]), i, a)
    def wave(p, i, a): t = np.linspace(-.5, .5, 9); p.line(np.stack([t * a, .045 * np.sin(t * 6.283) * (1 if i % 2 else 1)], 1), 'green', .012); leaf(p, -a * .25, .0, .5, .085, 'leaf'); petals(p, a * .25, .035, .042, 5, 'red' if i % 2 else 'blue', 'gold')
    run(.187, .30, wave)
    def heart(p, i, a): c = ('rose', 'cream')[i % 2]; p.dot(-.03, .018, .036, c); p.dot(.03, .018, .036, c); p.poly([(-.066, .012), (.066, .012), (0, -.075)], c); p.line([(0, .02), (0, -.045)], 'red', .010)
    run(1.633, .185, heart)
    def main(p, i, a):
        r = .47
        if i % 2 == 0:
            p.dot(0, 0, r, 'gold'); p.dot(0, 0, r - .02, 'navy'); [p.dot(np.sin(q) * (r - .075), np.cos(q) * (r - .075), .038, 'cream') for q in np.arange(24) * .2618]; p.dot(0, 0, r - .135, 'gold'); p.dot(0, 0, r - .155, ('wine', 'blue', 'green')[i // 2 % 3])
            m = i // 2 % 4; u = p.sub(0, -.07, 0, 1 if i % 4 else -1)
            if m == 0: bird(u, -.0, .0, .24, 'gold', 'cream'); u.line([(.13, .13), (.25, .10)], 'white', .016)
            elif m == 1: petals(p, 0, 0, .27, 12, 'cream', 'gold'); petals(p, 0, 0, .17, 8, 'red', 'gold', .39)
            elif m == 2:                                                 # the winged horse
                u.poly([(-.20, .02), (-.17, .14), (.05, .14), (.12, .26), (.10, .30), (.16, .29), (.24, .19), (.21, .16), (.16, .19), (.13, .04), (.10, -.13), (.06, -.13), (.06, .0), (-.10, .0), (-.13, -.13), (-.17, -.13)], 'cream'); u.poly([(.02, .10), (-.18, .30), (-.10, .30), (-.16, .24), (.06, .16)], 'sky'); u.poly([(-.20, .12), (-.28, .0), (-.25, -.06), (-.18, .04)], 'straw'); u.line([(.07, .27), (.03, .15)], 'orange', .02)
            else: [leaf(p, 0, -.16, s * a_, l, c, .24) for a_, l, c in ((1.5, .22, 'leaf'), (1.1, .28, 'gold'), (.7, .34, 'cream'), (.32, .38, 'rose'), (0, .42, 'gold')) for s in (-1, 1)]; p.dot(0, -.15, .04, 'cream')
        else:
            for s in (-1, 1): [leaf(p, 0, 0, a_ if s > 0 else 3.1416 - a_, l, c, .20) for a_, l, c in ((.95, .24, 'leaf'), (-.95, .24, 'leaf'), (.55, .33, 'gold'), (-.55, .33, 'gold'), (.2, .42, 'cream'), (-.2, .42, 'cream'), (0, .46, 'rose'))]; petals(p, 0, s * .40, .06, 6, 'sky', 'gold')
            petals(p, 0, 0, .10, 8, 'cream', 'red')
    run(.912, 1.04, main, .62); [rosette(Z.sub(x, -y), 0, 0, .52) for x in (.912, L - .912) for y in (.912, W - .912)]; bgd = C['red']; p0 = Pen(L / 2, W - .335, 0)
    for side, (o, LL) in enumerate(((0, L), (1, W), (2, L), (3, W))): p = [Pen(L / 2, W - .335, 0), Pen(.335, W / 2, 1), Pen(L / 2, .335, 2), Pen(L - .335, W / 2, 3)][side]; sprinkle(p, LL - 1.2, 1.16, int(LL * 60), ('gold', 'cream', 'rose', 'sky'))
    # ---- the garden: water, gravel walks, beds
    a = 1.79; X0, X1, Y0, Y1 = a, L - a, a, W - a; cx, cy = L / 2, W / 2; ch = .52; walk = .20
    def water(x0, x1, y0, y1):
        lng = x1 - x0 > y1 - y0; Z.box(x0 - .10, x1 + .10, -y0 + .10, -y1 - .10, 'cream'); Z.box(x0, x1, -y0, -y1, 'blue'); m = (y0 + y1) / 2 if lng else (x0 + x1) / 2; hw = ((y1 - y0) if lng else (x1 - x0)) / 2; LL = (x1 - x0) if lng else (y1 - y0); p = Pen((x0 + x1) / 2, m, 0) if lng else Pen(m, (y0 + y1) / 2, 1)
        for i in range(int(LL / .115)): u = -LL / 2 + (i + .5) * .115; [p.poly([(u - .03, s * (hw + .05)), (u, s * (hw + .078)), (u + .03, s * (hw + .05)), (u, s * (hw + .022))], ('red', 'navy', 'green')[i % 3]) for s in (-1, 1)]
        for j in range(-4, 5): v = j * hw * .22; t = np.arange(-LL / 2 + .03, LL / 2 - .03, .045); z_ = np.stack([t, v + .018 * ((np.arange(len(t)) + j) % 2 * 2 - 1)], 1); p.line(z_, ('sky', 'navy', 'pale')[j % 3], .009)
        for i in range(int(LL / .62)):
            u = -LL / 2 + (i + .5) * .62 + g.normal(0, .06); v = (hw * .45) * (1 if i % 2 else -1); f = p.sub(u, v, 0, 1 if g.random() < .5 else -1)
            if i % 5 == 3: bird(f, 0, -.02, .16, 'white', 'gold')
            elif i % 5 == 1: petals(f, 0, 0, .085, 8, 'blush', 'gold'); [leaf(f, 0, 0, q, .12, 'leaf', .4) for q in (1.2, 1.9, 4.6)]
            else: c = ('gold', 'cream', 'orange')[i % 3]; f.poly([(-.12, 0), (-.05, .042), (.06, .036), (.11, .006), (.17, .055), (.155, 0), (.17, -.05), (.11, -.004), (.06, -.036), (-.05, -.042)], c); [f.line([(q, .03), (q + .018, 0), (q, -.03)], 'red', .006) for q in (-.03, .01, .05)]; f.dot(-.085, .008, .008, 'black')
    xs = [X0 + (X1 - X0) * q for q in (.205, .795)]; half_ = ch * .72
    d.rectangle([q_(X0), q_(Y0), q_(X1), q_(Y1)], fill=C['straw'])
    for _ in range(20000): x, y = g.uniform(X0, X1), g.uniform(Y0, Y1); Z.dot(x, -y, g.uniform(.004, .012), ('gold', 'cream', 'orange', 'brown', 'white')[int(g.integers(5))])       # gravel
    cols = [(X0, xs[0] - half_), (xs[0] + half_, cx - ch), (cx + ch, xs[1] - half_), (xs[1] + half_, X1)]; rows = [(Y0, cy - ch), (cy + ch, Y1)]; n_ = 0
    for ci, (x0, x1) in enumerate(cols):
        nx = max(1, round((x1 - x0) / 1.55))
        for ri, (y0, y1) in enumerate(rows):
            ny = 3
            for i in range(nx):
                for j in range(ny):
                    bw = (x1 - x0 - .12 * 2 - walk * (nx - 1) - .10) / nx; bh = (y1 - y0 - .12 * 2 - walk * (ny - 1) - .10) / ny; u0 = x0 + .17 + i * (bw + walk); v0 = y0 + .17 + j * (bh + walk)        # crowns away from the long water
                    d.rectangle([q_(u0 - .045), q_(v0 - .045), q_(u0 + bw + .045), q_(v0 + bh + .045)], fill=C['wine']); d.rectangle([q_(u0 - .022), q_(v0 - .022), q_(u0 + bw + .022), q_(v0 + bh + .022)], fill=C['cream']); kind = [1, 2, 5, 3, 0, 6, 7, 4][(n_ * 3 + j + ci) % 8]; p = Pen(u0 + bw / 2, v0 + bh, 0) if ri == 0 else Pen(u0 + bw / 2, v0, 2); bed(p, bw, bh, kind, fields[(n_ * 5 + j * 2 + ri * 3 + ci) % 9]); n_ += 1
    [water(x - half_ + .12, x + half_ - .12, Y0 + .12, Y1 - .12) for x in xs]; water(cx - ch + .12, cx + ch - .12, Y0 + .12, Y1 - .12); water(X0 + .12, X1 - .12, cy - ch + .12, cy + ch - .12)
    # where the waters meet: a stepped pool with a lamp-flower in it
    for x, r in ((cx, 1.28), (xs[0], .74), (xs[1], .74)):
        for q, c in ((1., 'wine'), (.965, 'gold'), (.92, 'cream'), (.86, 'blue')): R_ = r * q; Z.poly([(x + np.sin(t) * R_ / np.cos((t + .3927) % .7854 - .3927), -cy + np.cos(t) * R_ / np.cos((t + .3927) % .7854 - .3927)) for t in np.arange(8) * .7854 + .3927], c)
        [Z.line([(x + np.sin(t) * r * f, -cy + np.cos(t) * r * f) for t in np.linspace(0, 6.283, 60)], c, .010) for f, c in ((.80, 'sky'), (.74, 'navy'), (.68, 'sky'))]; rosette(Z, x, -cy, r * .60); [bird(Pen(x + np.sin(t) * r * .735, cy + np.cos(t) * r * .735, 0, 1 if np.sin(t) > 0 else -1), 0, -.03, .13, 'white', 'gold') for t in (.785, 2.356, 3.927, 5.498)] if r > 1 else None
    # ---- from drawing to wool
    I = np.asarray(im).astype(int); A = np.array([P[n] for n in N], np.float32)[I]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); r = np.random.default_rng(5)
    batch = np.stack([np.interp(np.arange(w), np.sort(r.choice(w, 70, False)), r.uniform(-1, 1, 70)) for _ in N])                # wool was dyed in small lots: each colour changes along the length
    step = np.stack([np.repeat(r.uniform(-1, 1, w // 36 + 1), 36)[:w] for _ in N]); A *= (1 + .09 * batch[I, x.astype(int)] + .07 * step[I, x.astype(int)])[..., None]; A *= (1 + r.normal(0, .06, (h, w)))[..., None].astype(np.float32)
    f = nz(1024, 5, 3, 5); f2 = nz(1024, 90, 4, 3); at = lambda F, s_: F[(y * s_).astype(int) % 1024, (x * s_).astype(int) % 1024]; cloud_ = at(f, 1024 / w); fine = at(f2, 1.)
    feet = np.exp(-((x / k - cx) / 1.5) ** 2) * .52 + np.exp(-((y / k - cy - 2.2) / 2.6) ** 2 - ((x / k - cx) / 4.) ** 2) * .16; worn = np.clip((feet * (1 + .55 * cloud_) + .10 * fine - .30) * 2.6, 0, 1); warp = np.where(y % 3 < 1, .62, 1.) * np.where((x + y // 3) % 2 < 1, .92, 1.)
    A = A * (1 - .30 * worn[..., None]) + worn[..., None] * .30 * (A.mean(-1, keepdims=True) * .6 + np.array([.10, .082, .058], np.float32)); bare = np.clip((worn - .80) * 5 + 1.1 * fine - .35, 0, 1) * (worn > .72); A = A * (1 - .72 * bare[..., None]) + np.array([.36, .29, .20], np.float32) * (warp * .72 * bare)[..., None]
    stain = np.clip(at(np.roll(f, 300, 0), 2048 / w) - .95, 0, 1); A *= (1 - .45 * stain)[..., None]; A *= (1 + .10 * cloud_)[..., None]; dust = np.clip(.45 + .4 * cloud_ - 1.2 * np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)) / k / 1.2, 0, 1); A = A * (1 - .25 * dust[..., None]) + dust[..., None] * .25 * np.array([.30, .235, .165], np.float32); grey = A.mean(-1, keepdims=True); A = np.clip(grey + (A - grey) * .80, 0, 1) * .88
    A = A * .86 + G(A, (.7, .7, 0)) * .14; print('carpet', M.save_image('t_carpet', A, 74, True) // 1024, 'KB')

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
