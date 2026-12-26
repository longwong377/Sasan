"""More of what there was to see: the inside of the Great Church at its true size, the round town of Gor from its middle, and the cave with the stone giant above Bishapur. What is known of each, and what is guessed, is in docs/SOURCES.md."""
import os
import numpy as np
from build import A, Build, Frame, arch, rect
from noise import fbm
from places import altar, archivolt, band, brazier, cornice, curtain, cypress, ground, lamp
from lands import banner, boulder, bushes, cart, carve, dome, house, litter, n2, palace, poplar, tent, turned
from wonders import loop
HERE = os.path.dirname(os.path.abspath(__file__)); PI = np.pi
def pillar(b, mat, x, z, y0, y1, r, n=16):
    """A shaft of coloured stone between a white base and a white basket of a capital, bored through like lace."""
    b.lathe('wmarble', [(r * 1.5, y0), (r * 1.5, y0 + .16), (r * 1.3, y0 + .22), (r * 1.34, y0 + .36), (r * 1.06, y0 + .44)], (x, 0, z), n, smooth=30., dens=.9); h = r * 2.6; b.lathe(mat, [(r, y0 + .44), (r * .98, (y0 + y1) / 2), (r * .9, y1 - h - .12)], (x, 0, z), n, smooth=60., dens=.5); b.lathe('gold', [(r * .9, y1 - h - .14), (r * 1.04, y1 - h - .1), (r * .92, y1 - h - .02)], (x, 0, z), n, dens=.3)
    k = max(1, round(2 * PI * r / .62)); b.lathe('vine', [(r * .92, y1 - h), (r * 1.1, y1 - h * .62), (r * 1.5, y1 - h * .24), (r * 1.62, y1 - .1)], (x, 0, z), n, tile=k * .62 / (2 * PI), smooth=50., dens=.8); b.box('wmarble', (x - r * 1.66, x + r * 1.66), (y1 - .11, y1), (z - r * 1.66, z + r * 1.66), dens=.8)
def pane(b, F, a): """The bars of a window."""; x, y = a[:, 0], a[:, 1]; b.plate('wmarble', F, rect(x.mean() - .06, x.mean() + .06, y.min(), y.max()), w=-.5, dens=.2); [b.plate('wmarble', F, rect(x.min(), x.max(), v - .05, v + .05), w=-.5, dens=.2) for v in np.arange(y.min() + 1.1, y.max(), 1.1)]
def arcade(b, mat, F, x0, x1, y0, y1, arches, **k):
    """A wall standing on arches: its lower edge goes up and over each of them."""
    lo = [q[1:-1] for q in sorted(arches, key=lambda q: q[:, 0].min())]; b.plate(mat, F, np.concatenate([[(x0, y0), (x0, y1), (x1, y1), (x1, y0)]] + [q[::-1] for q in lo[::-1]]), **k)
def church():
    """Holy Wisdom from within: a square of a hundred feet and more, four arches, and a dome that stands on forty windows. The first dome fell; this is the second."""
    b = Build(); b.cards = []; R = 15.6; sp = 24.; top = sp + R; T = 19.6; b.plate('floorw', Frame((0, 0, 0), '+y'), rect(-31, 31, -38, 36), dens=1.0)
    for z in (-13., -4.5, 6., 14.5): b.plate('verde', Frame((0, .012, 0), '+y'), rect(-15, 15, -z - .35, -z + .35), dens=.6)          # the rivers, bands of green in the white
    # ---- the four piers, faced with marble cut open like books
    for s in (-1, 1):
        for q in (-1, 1):
            x0, x1 = sorted((s * R, s * 21.6)); z0, z1 = sorted((q * R, q * 20.6)); b.box('wmarble', (x0, x1), (0, sp), (z0, z1), '-y,+y', dens=.5)
            for y, m, h in ((11.2, 'rose', .5), (21.4, 'vine', .62)): b.box('gold', (x0 - .1, x1 + .1), (y + h, y + h + .16), (z0 - .1, z1 + .1), dens=.2); b.box(m, (x0 - .04, x1 + .04), (y, y + h), (z0 - .04, z1 + .04), '-y,+y', dens=.6)
            for y0, y1 in ((1.2, 5.2), (6.2, 10.4), (13., 20.4)):            # panels of dark red and green stone, set in white
                b.plate('porph' if y0 == 6.2 else 'verde', Frame((s * R, 0, 0), '-x' if s > 0 else '+x'), rect(*sorted((q * (R + .8) * (1 if s > 0 else -1), q * 19.9 * (1 if s > 0 else -1))), y0, y1), w=.02, dens=.4)
    # ---- north and south: two storeys of arches on columns, and a wall of windows under the great arch
    for s in (-1, 1):
        F = Frame((s * R, 0, 0), '-x' if s > 0 else '+x'); a5 = [arch(4.9, 8.6, 2.45, 16, x=u) for u in np.linspace(-12.2, 12.2, 5)]; arcade(b, 'vine', F, -R, R, 8.6, 12.2, a5, depth=1.1, back=True, dens=.55)
        for a in a5: archivolt(b, F, a[1:-1], 'gold', .12, .06)
        for u in np.linspace(-9.15, 9.15, 4): pillar(b, 'verde', s * (R + .55), u, 0, 8.62, .56, 18)
        cornice(b, F, -R, R, 12.1, .3, .4, 'wmarble'); b.box('wmarble', sorted((s * (R - .02), s * 31)), (12.2, 12.6), (-20.6, 20.6), dens=.25)
        a7 = [arch(3.5, 18.2, 1.75, 14, base=12.6, x=u) for u in np.linspace(-13.2, 13.2, 7)]; arcade(b, 'vine', F, -R, R, 18.2, sp - .6, a7, depth=.9, back=True, dens=.5)
        for a in a7: archivolt(b, F, a[1:-1], 'gold', .10, .05)
        for u in np.linspace(-11., 11., 6): pillar(b, 'verde' if abs(u) > 3 else 'porph', s * (R + .45), u, 12.6, 18.22, .40, 14)
        for i in range(8): u0, u1 = -R + i * R / 4, -R + (i + 1) * R / 4; b.plate('wmarble', F, rect(u0 + .1, u1 - .1, 12.7, 13.6), depth=.16, back=True, dens=.4)          # the parapet
        cornice(b, F, -R, R, sp - .6, .4, .6, 'gold'); W = [arch(1.7, 26.9, .85, 10, base=24.9, x=u) for u in np.linspace(-12.6, 12.6, 7)] + [arch(1.9, 32.6, .95, 10, base=30., x=u) for u in np.linspace(-8, 8, 5)]; t = np.linspace(PI, 0, 41); half = np.stack([(R + .5) * np.cos(t), sp - .1 + (R + .6) * np.sin(t)], 1)
        b.plate('tessera', F, half, W, depth=.8, back=True, w=-.5, dens=.4); F2 = Frame((s * (R + .5), 0, 0), '-x' if s > 0 else '+x'); [(archivolt(b, F2, a[1:-1], 'rose', .26, .05, .02), pane(b, F2, a)) for a in W]; band(b, F2, 'palm', -11.6, 11.6, 28.5, .64, .05)
        # behind: the aisle below and the gallery above, with windows to the sky
        G = Frame((s * 30.4, 0, 0), '-x' if s > 0 else '+x'); w2 = [arch(2.4, y0 + 3.2, 1.2, 10, base=y0, x=u) for u in np.linspace(-26, 26, 9) for y0 in (3.4, 14.6)]; b.plate('wmarble', G, rect(-36, 36, 0, 22.), w2, depth=.9, dens=.22); [pane(b, G, a) for a in w2]; b.box('tessera', sorted((s * (R + .9), s * 31.2)), (21.6, 22.4), (-20.6, 20.6), '+y', dens=.12); b.box('tessera', sorted((s * (R + 1.2), s * 31.2)), (11.6, 12.2), (-20.6, 20.6), '+y', dens=.2)
        for z in (-8, 8): [pillar(b, 'wmarble', s * x, z, 0, 11.6, .5, 10) for x in (20.6, 26.)]
        [b.box('wmarble', sorted((s * 21.4, s * 31)), (0, 22), sorted((q * 20.4, q * 21.6)), '-y', dens=.14) for q in (-1, 1)]
    # ---- the arches, the four curved corners, and the dome
    t = np.linspace(PI, 0, 41); arc = np.stack([R * np.cos(t), sp + R * np.sin(t)], 1)
    for q in (-1, 1):
        F = Frame((0, 0, q * R), '-z' if q > 0 else '+z'); L = np.linspace(0, PI * R, 41); b.sheet('tessera', np.stack([F.at(arc[:, 0], arc[:, 1], -w) for w in (-.1, 2.4, 4.95)])[:, ::-1], smooth=60., dens=.4, flip=False); archivolt(b, Frame((0, 0, q * (R - .02)), '-z' if q > 0 else '+z'), arc * [.985, 1] + [0, -.0], 'rose', .55, .05); archivolt(b, F, (arc - [0, sp]) * 1.05 + [0, sp], 'palm', .64, .03)
    for s in (-1, 1): F = Frame((s * R, 0, 0), '-x' if s > 0 else '+x'); archivolt(b, F, arc * [.985, 1], 'rose', .55, .04); b.sheet('tessera', np.stack([F.at(arc[:, 0], arc[:, 1], -w) for w in (-.1, .6)])[:, ::-1], smooth=60., dens=.4)
    S = R * np.sqrt(2); az = np.linspace(0, 2 * PI, 97); lim = R / np.maximum(np.abs(np.cos(az)), np.abs(np.sin(az))); rows = []
    for u in np.linspace(0, 1, 13): ro = lim + (R - lim) * u; rows.append(np.stack([ro * np.sin(az), sp + np.sqrt(np.maximum(S * S - ro * ro, 0)), ro * np.cos(az)], 1))
    b.sheet('tessera', rows, flip=True, smooth=60., dens=.45); b.lathe('vine', [(R - .02, top - .1), (R - .3, top + .1), (R - .3, top + .7)], n=80, smooth=50., flip=True, dens=.45); b.lathe('gold', [(R - .3, top + .7), (R - .55, top + .8), (R - .55, top + .95), (R + .6, top + .95)], n=80, smooth=30., flip=True, dens=.2)
    y0, y1 = top + .95, top + 4.4; d0 = PI / 40
    for i in range(40):                                                     # between the ribs, forty windows; it is these that people said it hung from
        a = i * 2 * d0; F = turned(A(0, 0, 0), a + PI); F.o = A((R + .2) * np.sin(a), 0, (R + .2) * np.cos(a)); w = (R + .2) * np.tan(d0) + .03; h = arch(1.36, y0 + 2.2, .68, 8, base=y0 + .1); b.plate('tessera', F, rect(-w, w, y0, y1), [h], depth=.7, dens=.4); pane(b, F, h)
    th = np.linspace(.02, PI / 2, 15); H = 11.2; b.lathe('tessera', [(R + .2, y1)] + [((R + .2) * np.cos(q), y1 + H * np.sin(q)) for q in th[:-1]] + [(.02, y1 + H)], n=80, smooth=60., flip=True, dens=.45)
    for i in range(40): a = i * 2 * d0 + d0; k = np.linspace(0, 1.36, 9); r = (R + .1) * np.cos(k); y = y1 - .4 + H * np.sin(k); w = .30 * np.cos(k) + .03; c = np.stack([r * np.sin(a), y, r * np.cos(a)], 1); e = A(np.cos(a), 0, -np.sin(a)); b.sheet('rose', np.stack([c - e * w[:, None], c + e * w[:, None]]), np.stack([np.stack([np.linspace(0, 16, 9), np.zeros(9)], 1), np.stack([np.linspace(0, 16, 9), w * 2], 1)]), smooth=60., dens=.4)
    for a in (0, PI / 2, PI, 1.5 * PI): k = np.linspace(.42, PI / 2, 9); r = (R - .06) * np.cos(k); y = y1 - .16 + H * np.sin(k); c = np.stack([r * np.sin(a), y, r * np.cos(a)], 1); e = A(np.cos(a), 0, -np.sin(a)); w = np.linspace(1.25, .72, 9); b.sheet('gold', np.stack([c - e * w[:, None], c + e * w[:, None]]), smooth=60., dens=.3)        # the great cross
    # ---- east and west: the half domes, and below them the wall bent round, opened again and again
    for q in (-1, 1):
        cz = q * 20.4; a0, a1 = (PI / 2, 1.5 * PI) if q < 0 else (-PI / 2, PI / 2); n = 9; da = PI / n; rr = R; wins = 3
        b.box('wmarble', (-R - .3, R + .3), (sp - .5, sp - .1), sorted((q * 20.0, q * 20.5)), dens=.1) if False else None
        for i in range(n):
            a = a0 + (i + .5) * da; F = turned(A(0, 0, 0), a + PI); F.o = A(rr * np.sin(a), 0, cz + rr * np.cos(a)); w = rr * np.tan(da / 2) + .02; mid = abs(i - 4) < 1.5; hs = []
            if mid and q > 0: hs = [arch(2.7 if i == 4 else 2.2, 4.6 if i == 4 else 3.6, .01, 2, base=0.)] + [arch(3.2, 16.8, 1.6, 12, base=13.4)]
            elif mid: hs = [arch(1.9, 8.2, .95, 10, base=4.4), arch(1.9, 16.2, .95, 10, base=12.6)]
            else: hs = [arch(3.9, 8.2, 1.95, 14, base=0.), arch(3.6, 17.4, 1.8, 12, base=12.8)]
            hs.append(arch(1.9, 21.9, .95, 8, base=20.4)) if mid else None; b.plate('wmarble', F, rect(-w, w, 0, sp - .5), hs, depth=1.1, back=True, dens=.45)
            for k, h in enumerate(hs): archivolt(b, F, h[1:-1], 'rose' if not mid else 'gold', .24, .05); (mid and not (q > 0 and k == 0)) and pane(b, F, h)
            band(b, F, 'vine', -w, w, 10.9, .62, .06); b.plate('gold', F, rect(-w, w, 11.52, 11.72), w=.12, dens=.2); b.plate('gold', F, rect(-w, w, sp - .5, sp - .2), w=.2, dens=.2); (b.plate('porph', F, rect(-w + .25, w - .25, 1.1, 3.9), w=.02, dens=.4) if mid and q < 0 else None)
            e = (a0 + i * da); 0 < i < n and [pillar(b, m, (rr - .15) * np.sin(e), cz + (rr - .15) * np.cos(e), y, y_, r, 14) for m, y, y_, r in (('porph', 0, 8.3, .46), ('verde', 12.6, 17.5, .36))]
            if q > 0 and mid: Q = Frame(F.at(0, 0, -.8)); Q.n, Q.u, Q.v = F.n, F.u, F.v; b.plate('bronzed', Q, rect(-1.35, 1.35, 0, 4.6), dens=.5)
        z = np.linspace(q * R, cz, 4); [b.sheet('wmarble', np.stack([np.stack([np.full(4, s * R), np.full(4, y), z], 1) for y in (0, sp - .2)]), flip=(s * q > 0), dens=.3) for s in ()]
        ph = np.linspace(0, PI / 2, 12); az_ = np.linspace(a0, a1, 37); P = np.stack([np.stack([(rr + .06) * np.cos(p) * np.sin(az_), np.full(37, sp + (R + .06) * np.sin(p)), cz + (rr + .06) * np.cos(p) * np.cos(az_)], 1) for p in ph]); b.sheet('tessera', P, flip=True, smooth=60., dens=.4)
        for i in range(1, 9): a = a0 + i * PI / 9; k = np.linspace(.02, 1.4, 8); c = np.stack([(rr - .1) * np.cos(k) * np.sin(a), sp + (R - .1) * np.sin(k), cz + (rr - .1) * np.cos(k) * np.cos(a)], 1); e = A(np.cos(a), 0, -np.sin(a)); w = .3 * np.cos(k) + .04; b.sheet('palm', np.stack([c - e * w[:, None], c + e * w[:, None]]), np.stack([np.stack([np.linspace(0, 20, 8), np.zeros(8)], 1), np.stack([np.linspace(0, 20, 8), w * 2], 1)]), smooth=60., dens=.3)
        b.lathe('dark', [(rr + 9, -.02), (rr + 9, 12.2), (rr + 1, 12.3)], (0, 0, cz), 24, a0, a1, flip=True, dens=.03) if q > 0 else b.lathe('sky_', [(.01, 0), (.02, .1)], (0, -9, 0), 3, dens=.01) if False else None
    # ---- what the priests use: a screen of silver, the table under its canopy, the reading place in the middle of the floor
    zc = -20.6; [pillar(b, 'silver', x, zc, .3, 4.9, .2, 12) for x in np.linspace(-10.5, 10.5, 12)]; b.box('silver', (-11., 11.), (4.9, 5.5), (zc - .22, zc + .22), dens=.5); b.box('wmarble', (-12.4, 12.4), (0, .32), (-37, zc + .9), '-y', bevel=.03, dens=.5)
    for i, x in enumerate(np.linspace(-9.55, 9.55, 11)): i != 5 and b.plate('silver', Frame((x, 0, zc + .08)), rect(-.72, .72, .32, 1.4), depth=.16, back=True, dens=.5)
    [b.box('wmarble', (-2.6 + .4 * i, 2.6 - .4 * i), (.32 + .18 * i, .5 + .18 * i), (-29.6 + .4 * i, -25.4 - .4 * i), '-y', dens=.6) for i in range(2)]; b.box('gold', (-1.25, 1.25), (.86, 1.9), (-28.2, -26.8), '-y', bevel=.04, dens=.8); [pillar(b, 'silver', s * 1.9, z, .5, 4.4, .16, 10) for s in (-1, 1) for z in (-29.2, -25.8)]; b.lathe('silver', [(2.9, 4.4), (2.7, 4.7), (1.5, 6.2), (.5, 7.4), (.2, 7.9), (.36, 8.1), (.0, 8.3)], (0, 0, -27.5), 8, smooth=10., dens=.4); curtain(b, Frame((0, 0, -25.7)), -1.8, -1.1, .6, 4.3, 5); curtain(b, Frame((0, 0, -25.7)), 1.1, 1.8, .6, 4.3, 5)
    b.lathe('wmarble', [(2.5, 0), (2.5, .3), (2.2, .34), (2.2, .7), (1.95, .74), (1.95, 1.1), (1.7, 1.12)], (0, 0, -7.), 24, smooth=20., dens=.7); [pillar(b, 'porph', 1.45 * np.sin(k), -7. + 1.45 * np.cos(k), 1.1, 3.2, .13, 8) for k in np.arange(8) * PI / 4]; b.lathe('wmarble', [(.02, 3.2), (1.75, 3.2), (1.9, 3.35), (1.9, 3.5), (1.75, 3.52), (1.75, 4.4), (1.6, 4.4), (1.6, 3.6)], (0, 0, -7.), 24, smooth=20., dens=.7); b.lathe('silver', [(1.78, 3.6), (1.80, 3.7), (1.80, 4.2), (1.78, 4.3)], (0, 0, -7.), 24, dens=.4)
    # ---- rings of lamps, let down on chains from so high up that one does not see where they start
    b.fires = []
    for k, (r, y, n) in enumerate(((9.5, 4.6, 16), (5., 6.2, 10))):
        for i in range(n): a = (i + .5 * k) * 2 * PI / n; x, z = r * np.sin(a), r * np.cos(a); b.lathe('gold', [(.0, y - .24), (.08, y - .2), (.2, y - .08), (.24, y), (.18, y), (.0, y - .06)], (x, 0, z), 10, dens=.4); b.box('gold', (x - .012, x + .012), (y, top + .6), (z - .012, z + .012), dens=.05); i % 2 == 0 and b.fires.append((x, y + .12, z, .34))
        tt = np.linspace(0, 2 * PI, 49); b.sheet('gold', np.stack([np.stack([rr_ * np.sin(tt), np.full(49, y + 1.1 + dy), rr_ * np.cos(tt)], 1) for rr_, dy in ((r + .06, 0), (r + .06, .12), (r - .06, .12), (r - .06, 0), (r + .06, 0))]), smooth=20., dens=.2)
    for s in (-1, 1): b.lathe('bronze', [(.5, 0), (.16, .2), (.1, 2.4), (.5, 2.7), (.6, 3.), (.5, 3.), (.0, 2.8)], (s * 6.8, 0, -18.4), 14, dens=.5); b.fires.append((s * 6.8, 3.15, -18.4, .8))
    # ---- outside, only for the light: a pale town beyond the glass
    b.box('white', (-90, 90), (-3, -.5), (-90, 90), '-y', dens=.02); return b

def gor():
    """The town that Ardashir drew with a pair of compasses: twenty streets out from one point, and at that point a tower with a stair going round it, up to a fire. The real wall is two kilometres across; here it is drawn in."""
    b = Build(); b.cards = []; g = np.random.default_rng(224); far = lambda X, Z: np.maximum(np.hypot(X, Z) - 205., 0.); wave = lambda X, Z: carve(X, Z, 62. * (1 - np.exp(-(far(X, Z) / 110.) ** 1.7)) * (.25 + np.clip(.5 + n2(X, Z, .008, 3, 5), 0, 2)), 7); at = lambda x, z: float(wave(np.array([x * 1.]), np.array([z * 1.]))[0]); ground(b, 'plaza', 60., 48., 34, None, 6, .4); tt = np.linspace(0, 2 * PI, 73); b.sheet('steppe2', np.stack([np.stack([r * np.sin(tt), wave(r * np.sin(tt), r * np.cos(tt)) - .03 - .25 * (r < 80), r * np.cos(tt)], 1) for r in np.concatenate([np.linspace(56, 205, 12), np.linspace(220, 480, 22)])]), smooth=60., flip=True, dens=.25)
    # ---- the tower: a square spiral, each turn standing in from the last
    cx, cz = 0., -26.; N = 17; hf = 10.2 - .43 * np.arange(N + 1); y = 1.72 * np.arange(N + 1) + .1; C = np.array([(1, 1), (1, -1), (-1, -1), (-1, 1)]); P = lambda k, i=0.: A(cx, 0, cz) + A(C[k % 4][0] * (hf[k] - i), 0, C[k % 4][1] * (hf[k] - i)); up = lambda p, h: p + A(0, h, 0)
    for k in range(N):
        p, q = P(k), P(k + 1); lo = (y[k - 4] - .4, y[k - 3] - .4) if k >= 4 else (-.3, -.3); d = (q - p) / np.linalg.norm(q - p); o = np.cross(d, A(0, 1, 0)); o = o if o @ ((p + q) / 2 - A(cx, 0, cz)) > 0 else -o; u = np.linspace(0, 1, 9); L = np.linalg.norm(q - p); top_ = y[k] + (y[k + 1] - y[k]) * u; base = lo[0] + (lo[1] - lo[0]) * u; ln = p + (q - p) * u[:, None]
        rows = [up(ln * 1., 0) + np.stack([0 * u, base + (top_ + .95 - base) * f, 0 * u], 1) for f in (0, .34, .67, 1)]; b.sheet('ashlar', np.stack(rows), np.stack([np.stack([u * L, r[:, 1]], 1) for r in rows]), dens=.7, flip=bool(np.cross(q - p, A(0, 1, 0)) @ o < 0)); inn = lambda w: ln - o * w
        lift = lambda w, h: inn(w) + np.stack([0 * u, top_ + h, 0 * u], 1); b.sheet('ashlar', np.stack([lift(0, .95), lift(.42, .95)]), dens=.5, flip=bool(np.cross(q - p, -o)[1] < 0)); b.sheet('ashlar', np.stack([lift(.42, .95), lift(.42, 0)]), dens=.5, flip=bool(np.cross(q - p, A(0, 1, 0)) @ o < 0)); b.sheet('flags', np.stack([lift(.42, 0), lift(2.4, 0)]), dens=.5, flip=bool(np.cross(q - p, -o)[1] < 0))
        for v in np.linspace(.12, .88, max(3, int(L / 2.9))): m = p + (q - p) * v + o * .02; a_ = np.arctan2(o[0], o[2]); yy = lo[0] + (lo[1] - lo[0]) * v; tt_ = y[k] + (y[k + 1] - y[k]) * v; hh = tt_ - yy; hh > 3.4 and archivolt(b, turned(m, a_), arch(1.5, yy + hh * .7, .75, 10, base=yy + .5), 'plaster', .2, .12)
    b.box('ashlar', (cx + hf[0] - .55, cx + hf[0] + .03), (0, 1.25), (cz + hf[0] - .2, cz + hf[0] + .3), '-y', dens=.5); h = hf[N] - .3; yt = y[N]; b.box('ashlar', (cx - h - 1.8, cx + h + 1.8), (yt - 3., yt), (cz - h - 1.8, cz + h + 1.8), dens=.3)
    for fc, o in (('+z', (cx, yt, cz + 2.4)), ('-z', (cx, yt, cz - 2.4)), ('+x', (cx + 2.4, yt, cz)), ('-x', (cx - 2.4, yt, cz))): F = Frame(o, fc); b.plate('plaster', F, rect(-2.4, 2.4, 0, 4.), [arch(2.3, 1.9, 1.15, 12)], depth=.7, back=True, rim='holes', dens=.4); cornice(b, F, -2.4, 2.4, 3.8, .25, .3, 'plaster')
    dome(b, cx, yt + 4., cz, 2.3, 'white', 1.); altar(b, cx, cz, 1.3, yt); b.fires = [(cx, yt + 2.1, cz, 1.6)]; a = arch(2.2, 2.8, 1.1, 12); F = Frame((cx - 4., 0, cz + hf[0] - .1)); F.o = P(3) * .5 + P(4) * .5 if False else F.o
    # ---- the king's domed hall of good square stone, on its steps, with a porch to each of the four winds
    X_, Z_ = 27., -20.; [b.box('dressed', (X_ - 12 + i, X_ + 12 - i), (.32 * i, .32 * (i + 1)), (Z_ - 12 + i, Z_ + 12 - i), '-y', dens=.5) for i in range(3)]; Y = .96
    for fc, o in (('+z', (X_, Y, Z_ + 7)), ('-z', (X_, Y, Z_ - 7)), ('+x', (X_ + 7, Y, Z_)), ('-x', (X_ - 7, Y, Z_))):
        F = Frame(o, fc); ar = arch(5., 3.8, 2.5, 18); b.plate('dressed', F, rect(-7, 7, 0, 8.6), [ar], depth=2., back=True, rim='holes', dens=.5); archivolt(b, F, ar, 'rose', .5, .1); band(b, F, 'palm', -7, 7, 7.4, .64, .06); cornice(b, F, -7, 7, 8.4, .35, .45, 'plaster'); [b.plate('blue', F, arch(1., 4., .5, 8, base=1.4, x=s * 4.7), w=.01, dens=.3) or archivolt(b, F, arch(1., 4., .5, 8, base=1.4, x=s * 4.7), 'vine', .3, .08) for s in (-1, 1)]
    b.box('dressed', (X_ - 7, X_ + 7), (Y + 8.6, Y + 9.), (Z_ - 7, Z_ + 7), dens=.2); dome(b, X_, Y + 9., Z_, 6.2, 'white', 1.02, 32, 1.1); altar(b, X_, Z_, 1.8, Y); b.fires.append((X_, Y + 3., Z_, 1.4))
    # ---- a round basin, cypresses, the streets going out like spokes, and the wall
    b.lathe('dressed', [(6.2, 0), (6.2, .55), (5.7, .6), (5.6, .2), (.02, .2)], (-26, 0, 2), 40, smooth=20., dens=.6); b.lathe('pool', [(5.62, .46), (.01, .46)], (-26, 0, 2), 40, dens=.2); b.lathe('dressed', [(.6, .2), (.5, 1.1), (1.1, 1.3), (1.15, 1.42), (.0, 1.3)], (-26, 0, 2), 16, smooth=25., dens=.4)
    for i in range(12): a = i * PI / 6 + .26; cypress(b, -26 + 8.2 * np.sin(a), 2 + 8.2 * np.cos(a), 6.5 + g.uniform(0, 2), .85, i + 3)
    for ring_, (r, ln, wd, hh) in enumerate(((54, 9, 11, 6.6), (69, 10, 12, 7), (86, 12, 13, 6.4), (104, 12, 14, 6.), (124, 13, 16, 6.), (146, 14, 17, 5.6))):
        n = int(2 * PI * r / (wd + 2.6)); m = 20
        for i in range(n):
            a = (i + .5) * 2 * PI / n; s = a / (2 * PI) * m; gap = abs(s - round(s)) * 2 * PI / m * r
            if gap < wd * .5 + 2.2 and ring_ < 6: continue
            house(b, g, r * np.sin(a), at(r * np.sin(a), r * np.cos(a)), r * np.cos(a), wd * g.uniform(.8, .96), ln * g.uniform(.8, 1.05), hh * g.uniform(.75, 1.3), a, ('mudwall', 'white', 'plaster', 'mudwall')[g.integers(4)])
    loop(b, 0, 0, 176., 176., 10., at, 44, (0, 11, 22, 33), dens=.05); palace(b, 40., -330., 14., .5)
    for i in range(26): a = g.uniform(0, 6.283); r = g.uniform(186, 260); poplar(b, r * np.sin(a), r * np.cos(a), g.uniform(8, 13), i, at(r * np.sin(a), r * np.cos(a)))
    for s in (-1, 1): banner(b, X_ + s * 9.5, Z_ + 13.2, 7.5, 'silk', '+z', 1.3, 3.6); brazier(b, cx + s * 12.6, cz + 12.8, 0, 1.4); b.fires.append((cx + s * 12.6, 1.7, cz + 12.8, .9))
    cart(b, 36, 24, .6); tent(b, 38, 34, 3.0, 3.6, 'tentr', 3, PI); tent(b, 30, 38, 2.8, 3.4, 'tentb', 5, PI); litter(b, g, 18, 24, 46); return b

def giant(b, x, y, z, k):
    """Shapur in one piece with the roof of the cave: one of the game's own people, seen in depth from before and behind, cast solid, and given the King's crown and hair."""
    from scipy.ndimage import gaussian_filter as G_; from skimage.measure import marching_cubes; import mesh as M
    q = np.load(f'{HERE}/data/colossus.npz'); f, r = q['f'] / 1000., q['b'] / 1000.; m = (f > 0) & (r > 0); px = .008; i = np.nonzero(m.any(1))[0]; j = np.nonzero(m.any(0))[0]; f, r, m = [v[i[0] - 2:i[-1] + 3, j[0] - 3:j[-1] + 4] for v in (f, r, m)]; h, w = m.shape; Z = np.arange(-.52, .521, px); fr = np.where(m, 6. - f, -.6); bk = np.where(m, r - 6., .6); fr, bk = G_(fr, .7), G_(bk, .7)
    V = np.minimum(fr[..., None] - Z, Z - bk[..., None]); Y_ = (h - 3 - np.arange(h)) * px; X_ = (np.arange(w) - w / 2) * px; yy, xx, zz = np.meshgrid(Y_, X_, Z, indexing='ij'); H = Y_.max(); hc = np.nonzero(m[int(.16 / px)])[0].mean(); hx = (hc - w / 2) * px; zc = (fr[int(.18 / px), int(hc)] + bk[int(.18 / px), int(hc)]) / 2
    pad = int(.62 / px); V = np.concatenate([np.full((pad, *V.shape[1:]), -.5), V]); yy = np.concatenate([yy[:1] + (np.arange(pad, 0, -1) * px)[:, None, None], yy]); xx = np.concatenate([np.repeat(xx[:1], pad, 0), xx]); zz = np.concatenate([np.repeat(zz[:1], pad, 0), zz])
    ball = lambda x0, y0, z0, r0, sy=1.: r0 - np.sqrt((xx - x0) ** 2 + ((yy - y0) / sy) ** 2 + (zz - z0) ** 2); hy = H - .17; V = np.where(yy > H - .10, -.5, V)                     # off with the helmet
    rad = np.hypot(xx - hx, zz - zc); ang = np.arctan2(xx - hx, zz - zc); crown_ = np.minimum(.142 + .03 * np.clip((yy - hy) / .2, 0, 1) - rad, np.minimum(yy - (hy + .02), (hy + .15) - yy)); teeth = np.minimum(np.minimum(.172 - rad, rad - .115), np.minimum(yy - (hy + .1), np.minimum(hy + .26 - yy, .055 + .05 * np.clip((hy + .2 - yy) / .1, -1, 1) - np.abs(((ang + PI / 4) % (PI / 2)) - PI / 4) * .15)))
    V = np.maximum.reduce([V, crown_, teeth, ball(hx, hy + .33, zc, .15), ball(hx, hy + .14, zc, .10)])
    for s in (-1, 1):                                                       # the great bunches of curls
        for u, v_, w_, r0 in ((.17, -.02, -.02, .10), (.21, -.09, -.03, .095), (.15, -.12, -.05, .10), (.20, .05, -.03, .07)): V = np.maximum(V, ball(hx + s * u, hy + v_, zc + w_, r0) + .006 * np.sin(yy * 260 + xx * 90) * np.sin(xx * 230 + zz * 110))
    vv, ff, _, _ = marching_cubes(np.where(np.isfinite(V), V, -1), 0); P = np.stack([-(X_[0] + vv[:, 1] * px), Y_[0] + (pad - vv[:, 0]) * px, Z[0] + vv[:, 2] * px], 1); P = P + .012 * fbm(P, 3.2, 4, 9)[:, None] * [1, .2, 1]; P, ff = M.decimate(P, ff.copy(), 26000); c = P[ff].mean(1); n = np.cross(P[ff[:, 1]] - P[ff[:, 0]], P[ff[:, 2]] - P[ff[:, 0]]); ff = ff[:, ::-1] if (n * (c - P.mean(0)))[:, [0, 2]].sum() < 0 else ff; P = P * k + [x, y, z]; b.add('giant', P, ff, np.stack([P[:, 0] + P[:, 2], P[:, 1]], 1)[ff], 55., 2.2); return (H + .5) * k
def cave():
    """High up in the gorge of Bishapur: a mouth in the cliff, steps down, and in the half dark a man four times as tall as a man, left standing when they cut the rest of the pillar away."""
    b = Build(); b.cards = []; g = np.random.default_rng(260)
    def floor_(X, Z): return .10 * n2(X, Z, .35, 3, 4) * np.clip((np.hypot(X, Z + 13) - 5) / 4, 0, 1) - .0
    def out(X, Z): d = np.maximum(Z - 25., 0); return floor_(X, Z) - np.minimum(d * .95, 74) + 3 * np.clip(d / 20, 0, 1) * n2(X, Z, .06, 3, 8) + np.maximum(Z - 170, 0) * .62 * (.6 + .7 * np.clip(.5 + n2(X, Z, .012, 3, 5), 0, 1.6))
    X, Z = np.meshgrid(np.linspace(-26, 26, 52), np.linspace(27, -44, 70)); b.sheet('cavern', np.stack([X, floor_(X, Z), Z], -1), np.stack([X, -Z], -1), smooth=60., dens=1.1); X, Z = np.meshgrid(np.concatenate([np.linspace(-330, -26, 24)[:-1], np.linspace(-26, 26, 20), np.linspace(26, 330, 24)[1:]]), np.concatenate([np.linspace(420, 60, 26), np.linspace(56, 25, 16)])); b.sheet('scrub', np.stack([X, out(X, Z), Z], -1), np.stack([X, -Z], -1), smooth=60., dens=.25)
    # ---- the room: a rough barrel of rock, wide at the mouth, narrowing to a black throat behind him
    a = np.linspace(0, PI, 44); zz = np.concatenate([np.linspace(17, -34, 46), [-38, -42, -44]]); Q = []
    for z in zz: s = np.clip((z + 34) / 51, 0, 1); w = 6.5 + 7.5 * np.sin(np.clip(s, 0, 1) * PI * .72 + .15) if z > -34 else max(6.5 + 7.5 * np.sin(.15) - (-34 - z) * .7, 1.); h = 6. + 6.2 * np.sin(np.clip(s, .0, 1) * PI * .74) if z > -34 else max(6. - (-34 - z) * .5, 1.); Q.append(np.stack([w * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .72, -.35 + (h + .35) * np.sin(a) ** .82, np.full(44, z)], 1))
    Q = np.array(Q); N_ = Q - np.array([[0, 3.5, z] for z in zz])[:, None]; N_[..., 2] = 0; N_ /= np.linalg.norm(N_, axis=-1, keepdims=True); r = Q.reshape(-1, 3); k = (1.5 * fbm(r, .16, 5, 3) + .5 * fbm(r, .7, 3, 5)).reshape(Q.shape[:2]) * np.clip(Q[..., 1] / 1.5, .15, 1); bed = np.abs(((Q[..., 1] + .25 * Q[..., 0]) / 2.3) % 1 - .5); Q = Q + N_ * (k + .8 * bed)[..., None]; b.sheet('cliff', Q, flip=False, smooth=42., dens=1.0); lip = Q[0]
    for i in range(26):                                                     # teeth hanging from the roof, and the stumps under them
        x_, z_ = g.uniform(-7.5, 7.5), g.uniform(-30, 6)
        if np.hypot(x_, z_ + 13) < 5: continue
        j = np.argmin(np.abs(zz - z_)); c = np.argmin(np.abs(Q[j][:, 0] - x_) + 100 * (Q[j][:, 1] < 3)); yy = Q[j][c][1]; L = g.uniform(.6, 2.6); b.lathe('sinter', [(.02, -L), (.07, -L * .6), (.16, -L * .2), (.34, .4)], (x_, yy, z_), 8, smooth=60., dens=.6); g.random() < .5 and b.lathe('sinter', [(.42, -.1), (.28, .2), (.2, L * .3), (.03, L * .45)], (x_, 0, z_), 8, smooth=60., dens=.6)
    b.box('cliff', (-3, 3), (-1, 3), (-44.4, -43.8), dens=.3)
    # ---- the cliff that it opens in
    t = np.linspace(0, PI, 44); e = lip[:, :2]; rows = [np.concatenate([e, np.full((44, 1), 17.)], 1)]
    for s, d in ((1.06, 18.2), (1.35, 19.4), (2.2, 18.), (3.6, 15.), (6., 13.), (9., 6.), (14., -10.)): p = e * [s, s] + [0, 0]; p[:, 1] = np.where(p[:, 1] < .5, -1., p[:, 1]); zz_ = d + 2.6 * n2(p[:, 0], p[:, 1], .09, 4, 12) * min(s - 1, 1); rows.append(np.stack([p[:, 0], p[:, 1], zz_], 1))
    b.sheet('cliff', np.array(rows), flip=True, smooth=44., dens=.5)
    # ---- him
    b.box('hewn', (-2.6, 2.6), (-.3, .55), (-15.4, -10.6), '-y', bevel=.12, dens=1.); [b.box('hewn', (-3.4 - .5 * i, 3.4 + .5 * i), (-.3, .40 - .16 * i), (-15.8 - .4 * i, -10. + .5 * i), '-y', bevel=.05, dens=.8) for i in range(2)]; H = giant(b, 0, .5, -13., 3.9); j = np.argmin(np.abs(zz + 13)); roof = Q[j][22][1]; b.lathe('cliff', [(.02, 0), (.42, .02), (.46, .7), (.8, max((roof - H) * .5, .9)), (1.9, max(roof - H, 1.4) + 1.2)], (0, H - .5, -13.), 16, smooth=60., dens=.8)
    # ---- what people leave
    for i in range(3): b.box('hewn', (-4.6 + .3 * i, 4.6 - .3 * i), (-.1, .0 + .0), (17 + .5 * i, 17.5 + .5 * i), '-y', dens=.5) if False else None
    [altar(b, s * 4.6, -8.6, 1.35) for s in (-1, 1)]; [brazier(b, s * 7.4, z, 0, 1.3) for s in (-1, 1) for z in (-1, -20)]; b.fires = [(s * 4.6, 2.1, -8.6, 1.) for s in (-1, 1)] + [(s * 7.4, 1.5, z, .8) for s in (-1, 1) for z in (-1, -20)]
    for i in range(34): s = g.choice([-1, 1]); z_ = g.uniform(-30, 22); boulder(b, s * g.uniform(9.6, 12.4), z_, g.uniform(.3, 1.1), i + 4, .35, 'cliff')
    for s in (-1, 1): banner(b, s * 6.6, 17.2, 6., 'silk', '+z', 1.2, 3.2)
    for i in range(40): x_, z_ = g.uniform(-150, 150), g.uniform(60, 190); poplar(b, x_, z_, g.uniform(8, 14), i, float(out(np.array([x_]), np.array([z_]))[0]))
    return b
