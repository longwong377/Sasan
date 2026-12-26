"""Carvings on living rock: the kings of Naqsh-e Rustam and Taq-e Bostan. Each figure is one of the game's own people or horses, pressed flat (data/poses.npz, taken with tools/poses.cjs), with crown, ring and ribbons drawn on.
Two panels of 7.2 by 3.6 metres share one square picture. Usage: reliefs.py [name ...]"""
import os, sys
import numpy as np
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as edt, map_coordinates
import mesh as M
from noise import fbm
HERE = os.path.dirname(os.path.abspath(__file__)); N, W, H = 1024, 7.2, 3.6; PX = N / W; R_ = N // 2
_P = None
def poses():
    global _P
    if _P is None: q = np.load(f'{HERE}/data/poses.npz'); _P = {k: q[k].astype(np.float32) for k in q.files}
    return _P
SPAN = dict(cata=(1.8, 1.45), charge=(2.2, 1.5), charge2=(2.2, 1.5), rider=(1.8, 1.45), king=(1., 1.1), front=(1., 1.1), give=(1., 1.1), kneel=(1., 1.1), fold=(1., 1.1))
class Panel:
    """A drawing board x 0..7.2, y 0..3.6 up; heights in centimetres out of the rock."""
    def __init__(s, seed=1): s.h = np.zeros((R_, N), np.float32); y, x = np.mgrid[0:R_, 0:N]; s.X = (x + .5) / PX; s.Y = (R_ - y - .5) / PX; s.top = np.zeros_like(s.h); s.ink = np.zeros((R_, N, 3), np.float32); s.wet = np.zeros((R_, N), np.float32)
    def lay(s, m, z, over=0., tint=None):
        z = np.where(m, z + over, 0.); up = z > s.h; s.h = np.where(up, z, s.h)
        if tint is not None: k = (up & m).astype(np.float32); s.ink = s.ink * (1 - k[..., None]) + np.array(tint, np.float32) * k[..., None]; s.wet = np.where(up & m, 1., s.wet)
    def put(s, pose, x, y=.16, k=1., flip=False, amp=13., turn=0., over=0., tint=None):
        """A pose standing with its feet at x, y; k: how many times life size."""
        d = poses()[pose]; h, w = d.shape; hw, hh = SPAN[pose]; c, n = np.cos(turn), np.sin(turn); u, v = (s.X - x) / k, (s.Y - y) / k; u, v = u * c + v * n, -u * n + v * c; u = -u if flip else u
        px, py = (u / hw + 1) * w / 2 - .5, h - 1 - (v + .05) / (2 * hh) * h; r = lambda a, o=1: map_coordinates(a, [py, px], order=o, mode='constant', cval=0.); m = r((d > 0).astype(np.float32)) > .5; good = d > 0
        lo, hi = np.percentile(d[good], [2, 98]); z = np.where(good, np.clip((hi - d) / (hi - lo + .12), 0, 1.15), 0.); w_ = np.maximum(G(good.astype(np.float32), 9), 1e-3); fine = np.where(good, z - G(z, 9) / w_, 0.); body = np.where(good, z, 0.)
        e = edt(m) / PX; round_ = 1 - np.exp(-e / .05); a = r(body); f = r(fine); s.lay(m, amp * (.34 * round_ + .50 * a * round_ + 1.9 * np.clip(f, -.10, .12)), over, tint); j = np.nonzero(m.any(1))[0]; q = np.nonzero(m[j[0] + int(.10 * k * PX)])[0] if len(j) else [0]; s.head = (float(np.mean(q)) / PX, (R_ - j[0]) / PX - .10 * k) if len(j) else (0, 0); return s
    def ball(s, x, y, r, z=14., tint=None, squash=1.): d = np.hypot(s.X - x, (s.Y - y) / squash) / r; s.lay(d < 1, z + 40 * r * np.sqrt(np.clip(1 - d * d, 0, 1)), 0., tint); return s
    def ring(s, x, y, r, w=.045, z=16., tint=None): d = np.abs(np.hypot(s.X - x, s.Y - y) - r) / w; s.lay(d < 1, z + 5 * np.sqrt(np.clip(1 - d * d, 0, 1)), 0., tint); return s
    def rod(s, a, b, w=.03, z=17., tint=None): a, b = np.array(a, float), np.array(b, float); v = b - a; t = np.clip(((s.X - a[0]) * v[0] + (s.Y - a[1]) * v[1]) / (v @ v), 0, 1); d = np.hypot(s.X - a[0] - v[0] * t, s.Y - a[1] - v[1] * t) / w; s.lay(d < 1, z + 3 * np.sqrt(np.clip(1 - d * d, 0, 1)), 0., tint); return s
    def ribbon(s, x, y, L=.7, side=-1, z=8., tint=None, w=.075):
        """Pleated streamers behind a king's head, blowing."""
        for q, a in ((0, .12), (1, -.10)):
            t = np.clip((s.X - x) * side / L, 0, 1); mid = y + (a + .05 * q) * t * L * 1.6 + .07 * np.sin(t * 7 + q * 2) * t; ww = w * (.35 + 1.1 * t); d = np.abs(s.Y - mid) / ww; m = (d < 1) & ((s.X - x) * side > 0) & ((s.X - x) * side < L); s.lay(m, z + 2.4 * np.abs(np.sin((s.X - x) * 38 + (s.Y - mid) * 9)) + 1.5 * (1 - d), 0., tint)
        return s
    def crown(s, x, y, k=1., side=-1, z=15., tint=None):
        """The great ball of hair in silk over a crown with steps, and the ribbons."""
        s.ribbon(x + side * .10 * k, y - .10 * k, .62 * k, side, z - 6, tint); q = np.abs(s.X - x) / k; st_ = .12 + .05 * (np.floor((s.X - x) / k / .055) % 2); m = (q < .15) & (s.Y - y > -.05 * k) & (s.Y - y < st_ * k); s.lay(m, z + 1.5 + 2 * (((s.Y - y) / k * 30) % 1 > .5), 0., tint); s.ball(x, y + .30 * k, .185 * k, z - 4, tint); return s
    def crowned(s, k=1., side=-1, z=15., tint=None): return s.crown(*s.head, k, side, z, tint)
    def skirt(s, x, y, w, h, z=9., tint=None): u = (s.X - x) / (w * (1 - .35 * np.clip((s.Y - y) / h, 0, 1))); m = (np.abs(u) < 1) & (s.Y > y) & (s.Y < y + h); s.lay(m, z + 2.2 * np.sin(u * 17 + 2 * (s.Y - y)) + 3 * np.sqrt(np.clip(1 - u * u, 0, 1)), 0., tint); return s
    def reeds(s, x0, x1, y0, h, seed=1, z=2.5):
        g = np.random.default_rng(seed)
        for x in np.arange(x0, x1, .10): l = g.uniform(-.10, .10); H_ = h * g.uniform(.6, 1.1); s.rod((x, y0), (x + l, y0 + H_), .011, z); s.ball(x + l, y0 + H_, .028, z, None, 2.2)
        return s
    def altar(s, x, y, k=1., z=10.): [s.lay((np.abs(s.X - x) < w * k) & (s.Y > y + a * k) & (s.Y < y + b * k), np.full_like(s.h, z + c)) for w, a, b, c in ((.30, 0, .10, 2), (.24, .10, .18, 1), (.15, .18, .72, 0), (.24, .72, .80, 1), (.30, .80, .92, 2))]; [s.rod((x + q * .07 * k, y + .92 * k), (x + q * .10 * k, y + (1.32 - .1 * abs(q)) * k), .045 * k, z - 2) for q in (-2, -1, 0, 1, 2)]; return s
SKIN, RED, BLUE, GOLD, WHITE, DARK = (.62, .42, .30), (.46, .10, .07), (.10, .19, .36), (.74, .52, .18), (.80, .75, .66), (.10, .08, .07)
def triumph():
    p = Panel(); p.put('front', 6.62, .16, 1.22, amp=9); p.put('front', 5.92, .16, 1.25, amp=11); p.put('kneel', 4.55, .16, 1.42, True, 13, over=2.); p.put('give', 5.18, .18, 1.28, True, 10); p.put('rider', 2.35, .16, 1.14, amp=17).crowned(.95); return p
def investiture():
    p = Panel(); [p.put('king', x, y, 1.05, f, 6, turn=t) for x, y, f, t in ((2.75, .30, False, 1.5), (4.45, .30, True, -1.5))]; p.put('fold', .42, .30, 1.12, amp=7); p.put('rider', 2.0, .34, 1.08, amp=16).crowned(.88); p.put('rider', 5.2, .34, 1.08, True, 16).crowned(.88, 1); p.ring(3.60, 2.30, .20); p.ribbon(3.60, 2.10, .45, -1, 12); return p
def joust():
    p = Panel(); p.put('king', 4.1, .25, 1.0, amp=6, turn=1.5); p.put('charge2', 5.6, .10, 1.18, True, 11, turn=-.42); p.put('charge', 2.35, .20, 1.16, amp=18).crowned(.9); p.rod((1.35, 1.66), (5.25, 1.80), .032, 18); p.rod((6.7, 2.4), (5.0, 3.2), .028, 9); p.rod((.42, .2), (.42, 3.3), .03, 5); p.ribbon(.42, 3.15, .55, 1, 5); return p
def ring_of_kings():
    p = Panel(); p.put('fold', .62, .16, 1.34, amp=9); p.put('fold', 1.42, .16, 1.38, amp=11); p.put('front', 2.75, .16, 1.40, amp=17).crowned(.95); p.skirt(4.62, .16, .50, 1.22, 9); p.put('give', 4.62, .16, 1.42, True, 15).crowned(.9, 1); p.ring(3.70, 1.98, .20); p.ribbon(3.70, 1.80, .5, 1, 9); p.put('front', 5.95, .16, 1.34, amp=10); p.put('fold', 6.72, .16, 1.3, True, 8); return p
def shabdiz():
    p = Panel(); p.put('cata', 3.55, .10, 1.13, amp=24, tint=(.24, .22, .22)).crowned(.92, -1, 19, GOLD); p.rod((1.0, 1.70), (6.6, 1.98), .036, 27, GOLD); d = np.hypot(p.X - 3.18, p.Y - 1.56) / .30; p.lay(d < 1, 21 + 7 * np.sqrt(np.clip(1 - d * d, 0, 1)) + 1.5 * (np.abs(d - .8) < .06), 0., RED); return p
def bestowal():
    p = Panel(); p.put('give', 1.45, .08, 1.34, amp=17, tint=WHITE).crowned(.72, -1, 14, GOLD); p.skirt(1.45, .06, .46, 1.18, 9, BLUE); p.put('front', 3.60, .20, 1.42, amp=23, tint=RED).crowned(.95, -1, 20, GOLD); p.ribbon(p.head[0], p.head[1] - .1, .6, 1, 12, GOLD); p.put('give', 5.75, .08, 1.38, True, 17, tint=BLUE).crowned(.72, 1, 14, GOLD); p.ring(4.72, 1.98, .19, .04, 18, GOLD); p.ribbon(4.72, 1.8, .45, 1, 12, GOLD); p.ring(2.42, 1.95, .15, .035, 16, GOLD); return p
def throne():
    """The upper field of an old king's tomb, eleven hundred years before: two rows of peoples hold up his platform; he prays to the fire."""
    p = Panel(); [p.lay((p.Y > y) & (p.Y < y + .11) & (np.abs(p.X - 3.6) < 3.3), np.full_like(p.h, 9.) + 2 * ((p.X * 9) % 1 > .5)) for y in (.02, 1.02, 2.02)]
    for r, y in ((0, .13), (1, 1.13)): [p.put('fold' if i % 2 else 'king', .55 + i * .47, y, .47, amp=9) for i in range(14)]
    p.put('king', 2.35, 2.13, .72, amp=12); p.altar(4.55, 2.13, .82); p.ring(3.6, 3.1, .15, .035, 7); [p.rod((3.6 + s * .16, 3.1 + dy), (3.6 + s * (.85 - 2 * abs(dy)), 3.13 + 1.3 * dy), .035, 5) for s in (-1, 1) for dy in (-.06, 0, .06)]; p.ball(5.6, 3.15, .14, 5); return p
def hunt():
    """The King hunting in his fenced park, small and crowded, as if a silk had been turned to stone."""
    p = Panel(); g = np.random.default_rng(9); p.reeds(.1, 7.1, .05, .42, 3, 2.); p.reeds(.1, 7.1, 3.02, .36, 4, 2.)
    for r in range(4): y = .34 + r * .70; [p.put('charge2' if (i + r) % 2 else 'charge', .50 + i * .78 + .36 * (r % 2) + g.uniform(-.05, .05), y + g.uniform(-.03, .03), .30, r % 2 == 1, 8.5) for i in range(9)]
    p.h[((p.X - 3.6) / 1.15) ** 2 + ((p.Y - 1.75) / .92) ** 2 < 1] = 0; p.put('rider', 3.55, 1.02, .60, amp=13).crowned(.5, -1, 9); [p.lay(np.abs(p.X - q) < .035, np.full_like(p.h, 4.)) for q in (.05, 7.15)]; return p
def two_kings():
    """Shapur the Second and Shapur the Third, side by side, hands on their sword hilts."""
    p = Panel(); [p.put('front', x, .14, 1.62, amp=17).crowned(1.05, sd) for x, sd in ((2.5, -1), (4.7, 1))]; [(p.rod((x, 1.50), (x, .28), .042, 21), p.rod((x - .13, 1.50), (x + .13, 1.50), .035, 23), p.ball(x, 1.66, .06, 20)) for x in (2.5, 4.7)]; return p
def standing():
    """A king is given his ring over a Roman who has fallen; behind him one with a crown of rays, on a lotus."""
    p = Panel(); p.put('fold', 3.55, .30, 1.0, amp=6, turn=1.5); p.put('front', 3.55, .52, 1.32, amp=16).crowned(.9); p.put('give', 5.35, .52, 1.34, True, 14).crowned(.85, 1); p.ring(4.50, 2.12, .19); p.ribbon(4.5, 1.95, .45, 1, 9); p.put('give', 1.55, .52, 1.32, amp=14); hx, hy = p.head
    for i in range(13): t = np.pi * (i / 12); p.rod((hx + .24 * np.cos(t), hy + .02 + .24 * np.sin(t)), (hx + .56 * np.cos(t), hy + .02 + .56 * np.sin(t)), .03, 6)
    for i in range(9): p.ball(1.55 + (i - 4) * .13, .42 + .012 * (i - 4) ** 2 * -1, .11, 6)
    return p
SHEETS = dict(rock5=(two_kings, standing, 0), rock1=(triumph, investiture, 0), rock2=(joust, ring_of_kings, 0), rock3=(bestowal, shabdiz, 1), rock4=(throne, hunt, 0))
def save(name):
    top, low, painted = SHEETS[name]; A_, B_ = top(), low(); h = np.concatenate([A_.h, B_.h]); ink = np.concatenate([A_.ink, B_.ink]); wet = np.concatenate([A_.wet, B_.wet]); y, x = np.mgrid[0:N, 0:N] / PX; p3 = np.stack([x, y, 0 * x], -1).reshape(-1, 3); f = lambda fr, o, s: fbm(p3, fr, o, s).reshape(N, N).astype(np.float32)
    g0 = h <= 0; pick = f(9., 3, 5); h = G(h, 1.1) + np.where(g0, .55 * pick, .22 * pick) + .35 * f(26., 3, 6) - 1.6 * np.clip(f(2.6, 4, 7) - .24, 0, 1) * 4; base = G(h, 7); np.savez_compressed(f'{HERE}/data/{name}.npz', h=base[::4, ::4].astype(np.float16)) if True else 0
    r = h - base * .75; gx, gy = np.gradient(r, 100 / PX, axis=1), np.gradient(r, 100 / PX, axis=0); l = np.sqrt(gx ** 2 + gy ** 2 + 1); ao = np.clip(1 - sum(np.clip(G(h, s) - h, 0, None) for s in (5, 14, 34)) / 16., .16, 1)
    stone = np.array((.60, .52, .41)) * (1 + .16 * f(1.1, 4, 8) + .10 * f(18., 3, 9))[..., None]; run = np.clip(fbm(np.stack([x * 2.4, y * .22, 0 * x], -1).reshape(-1, 3), 1., 4, 11).reshape(N, N) * 1.8, 0, 1); stone = stone * (1 - .22 * run[..., None]) * np.where(ao[..., None] < .6, np.array((.82, .76, .70)), 1.)
    if painted: k = (wet * np.clip(.62 + 1.5 * f(3., 4, 12), .15, .92))[..., None]; stone = stone * (1 - k) + ink * (.75 + .5 * ao[..., None]) * k                     # the paint is a guess: traces of colour are known from other Sasanian carving
    stone = stone * np.array((.90, .84, .76)) * (.42 + .58 * ao ** 1.4)[..., None]
    M.save_image(f'o_{name}_c', np.clip(stone, 0, 1), 84, True); print(name, M.save_image(f'o_{name}_n', np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, ao], -1), 88) // 1024, 'KB', round(float(h.max()), 1), 'cm')
if __name__ == '__main__': [save(k) for k in (sys.argv[1:] or SHEETS)]
