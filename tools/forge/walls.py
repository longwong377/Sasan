"""A town wall, twice: from below, with the gate that the ram is for, and from on top, where the ladders come up. The numbers that men stand on are the same as in src/sim/grounds.ts. No single town: dressed stone below and brick bands above, as at Dara and Theodosiopolis, and what is guessed is in docs/SOURCES.md."""
import numpy as np
from build import A, Build, Frame, arch, rect
from places import archivolt, boulder, brazier, chunk, cornice, cypress, ground
from lands import banner, beam, bushes, cart, dome, engine, host, house, n2, tent
WALL = 9.
def town(b, g, y, x0, x1, z0, z1, n, skip=lambda x, z: False):
    """Roofs of the people who live there, close together, with a church or a fire house standing over them."""
    k = 0
    while k < n:
        k += 1; x, z = g.uniform(x0, x1), g.uniform(z0, z1)
        if skip(x, z): continue
        house(b, g, x, y, z, g.uniform(6, 10), g.uniform(7, 12), g.uniform(4.5, 8.2), g.choice([0, np.pi / 2]) + g.normal(0, .08), ('plaster', 'mudwall', 'newer', 'white')[k % 4])
def runs(x0, x1, step=14.):
    """A long thing in lengths that fit the light picture."""
    n = max(1, int(np.ceil((x1 - x0) / step))); e = np.linspace(x0, x1, n + 1); return list(zip(e[:-1], e[1:]))
def ledge(b, f, x0, x1, y, dens=.5): [b.sweep('ashlar', [(p, y), (q, y)], [(0, 0), (.05, .08), (.1, .12), (.14, .22), (.3, .22), (.3, -.3)], f, smooth=25., dens=dens * (1 if max(abs(p), abs(q)) < 40 else .3)) for p, q in runs(x0, x1)]
def face(b, f, x0, x1, H, holes=(), dens=.5, y0=-.6):
    """Six courses of big stone, a band of brick, stone again, brick, and the breastwork."""
    lo = 3.1; [b.plate('ashlar', f, rect(p, q, y0, H), holes, dens=dens * (1 if max(abs(p), abs(q)) < 44 else .25)) for p, q in runs(x0, x1)]
    for y in (lo + 1.4, H - 1.1):
        if not any((h[:, 1].max() > y - .1) for h in holes): [b.plate('brick', f, rect(p, q, y, y + .48), w=.03, depth=.05, dens=dens * .7) for p, q in runs(x0, x1)]
    ledge(b, f, x0, x1, H - .30)
def rounded(b, x, y, z, r, H, dens=.4, roof=False):
    """A round tower with slits, brick bands and a crown of battlements."""
    b.lathe('ashlar', [(r * 1.08, -.6), (r * 1.02, 1.2), (r, H)], (x, y, z), 28, smooth=40., dens=dens); [b.lathe('brick', [(r + .01, v), (r + .05, v + .02), (r + .05, v + .46), (r + .01, v + .48)], (x, y, z), 28, smooth=40., dens=dens * .7) for v in (4.5, H - 1.6)]; b.lathe('ashlar', [(r, H - .3), (r + .24, H), (r + .24, H + .5), (r - .3, H + .5), (.0, H + .5)], (x, y, z), 28, smooth=30., dens=dens)
    for i in range(13): a = i * 2 * np.pi / 13; X, Z = x + (r - .02) * np.sin(a), z + (r - .02) * np.cos(a); b.box('ashlar', (X - .55, X + .55), (y + H + .45, y + H + 1.75), (Z - .28, Z + .28), '-y', turn=a, bevel=.03, dens=dens)
    for a in (-.8, 0., .8): X, Z = x + r * np.sin(a), z + r * np.cos(a); [b.box('dark', (X - .11, X + .11), (y + v, y + v + 1.2), (Z - .02, Z + .04), turn=a, dens=.2) for v in (6.0, H - 3.4)]
    if roof: b.lathe('tile', [(r * 1.18, H + 2.6), (r * .6, H + 4.4), (.0, H + 5.6)], (x, y, z), 24, smooth=30., dens=.2); [b.box('wood', (x + (r - .4) * np.sin(a) - .1, x + (r - .4) * np.sin(a) + .1), (y + H + .5, y + H + 2.8), (z + (r - .4) * np.cos(a) - .1, z + (r - .4) * np.cos(a) + .1), dens=.1) for a in np.arange(6) * 1.047]
def gate():
    """In front of the gate: a field that an army has been living on, the ditch filled in where the ram has to go, the wall straight ahead."""
    b = Build(); b.cards = []; g = np.random.default_rng(605)
    def wave(X, Z): d = np.maximum(np.maximum(np.abs(X), Z) - 58., 0.); return 6.5 * (1 - np.exp(-(d / 60.) ** 1.5)) * (.35 + np.clip(.5 + n2(X, Z, .013, 3, 11), 0, 2)) * (Z > -60)
    ground(b, 'stony', 210., 58., 44, wave, 32); Z = -31.; f = Frame((0, 0, Z)); H = WALL; hole = arch(4.7, 3.4, 2.35, 22)
    face(b, f, -3.4, 3.4, H + 2.4, [hole], .9); archivolt(b, f, hole, 'dressed', .5, .10); b.plate('ashlar', f, hole * 1., depth=5., front=False, rim=True, dens=.8); b.plate('wmarble', f, rect(-1.5, 1.5, 6.5, 7.5), w=.06, depth=.1, dens=.8); b.merlons('ashlar', f, -3.4, 3.4, H + 2.4, 1.1, 1.3, .7, .6, 1); b.box('ashlar', (-3.4, 3.4), (5.9, H + 2.4), (Z - 5., Z - .7), '-y', dens=.3)
    for s in (-1, 1):                                                       # the two that stand on either side of it
        q = sorted((s * 3.4, s * 8.6)); b.box('ashlar', q, (-.6, H + 4.5), (Z - 5, -28.2), '-y', bevel=.05, dens=.7); F = Frame((s * 6., 0, -28.2)); [b.box('brick', (q[0] - .04, q[1] + .04), (v, v + .48), (Z - 1, -28.16), dens=.5) for v in (4.5, H + 1.2)]; cornice(b, F, -2.6, 2.6, H + 4.2, .22, .3, 'ashlar'); b.merlons('ashlar', F, -2.6, 2.6, H + 4.5, 1.05, 1.3, .7, .6, 1); [b.box('dark', (s * 6. + u - .12, s * 6. + u + .12), (v, v + 1.3), (-28.22, -28.15), dens=.3) for u in (-1.2, 1.2) for v in (6.6, H + 2.2)]; banner(b, s * 6., -28.0, 11.6, 'veil', '+z', 1.3, 3.2)
        a, c = 8.6, 104.; xs = sorted((s * a, s * c)); face(b, f, xs[0], xs[1], H, (), .34); b.merlons('ashlar', f, xs[0], xs[1], H, 1.25, 1.35, .8, .6, 1); b.box('ashlar', xs, (H - .5, H), (Z - 3.6, Z - .05), dens=.15); b.plate('ashlar', Frame((0, 0, Z - 3.6), '-z'), rect(-xs[1], -xs[0], -.6, H), dens=.06)
        for i, x in enumerate((30., 58., 86.)): rounded(b, s * x, 0, Z - 1., 4.3, H + 3.4 + (i == 0) * 1.2, .45 if i == 0 else .2, i == 0)
        for x in np.arange(14, 100, 9.): b.box('dark', (s * x - .11, s * x + .11), (5.8, 7.1), (Z - .03, Z + .03), dens=.2)
        # scorched and struck: stones out of the face, black above where pots have burst
        for i in range(9): x = s * g.uniform(10, 50); y = g.uniform(1.2, 7.4); b.box('dark', (x - g.uniform(.18, .5), x + g.uniform(.18, .5)), (y, y + g.uniform(.2, .5)), (Z - .05, Z + .025), dens=.3)
        for x in np.arange(11, 54, 4.4): boulder(b, s * x + g.normal(0, 1), Z + g.uniform(.6, 1.8), g.uniform(.16, .5), int(g.integers(9999)))
    # a street behind, which is seen for the first time when the gate comes down
    b.box('plaza', (-6, 6), (-.02, .012), (-60, Z), '-y', dens=.5); town(b, g, 0., -90, 90, -110, -44, 95, lambda x, z: abs(x) < 11 and z > -66); [b.plate('plaster', Frame((s * 5.6, 0, -48.), '-x' if s > 0 else '+x'), rect(-11, 11, 0, 7.5), [arch(1.3, 2.0, .6, 8, x=u) for u in (-7, 0, 7)], depth=.5, dens=.3) for s in (-1, 1)]; dome(b, 26, 9., -78, 8., 'lead', .8, 26, 2.); b.box('brick', (17, 35), (0, 10.5), (-87, -69), '-y', dens=.08); dome(b, -40, 7., -70, 5., 'tile', .8, 20, 1.5); b.box('newer', (-46, -34), (0, 8), (-76, -64), '-y', dens=.08); [cypress(b, x, z, g.uniform(9, 14), 1.1, i) for i, (x, z) in enumerate(((12, -52), (-15, -56), (38, -60), (-28, -58), (50, -66)))]
    # the people outside it
    for i, x in enumerate(np.linspace(-66, 66, 15)): tent(b, x + g.normal(0, 1.6), 74 + g.normal(0, 4), g.uniform(2.6, 3.6), g.uniform(3., 3.9), ('tent', 'tentr', 'tentb')[i % 3], i + 2, g.uniform(-.4, .4))
    host(b, g, -50, -16, 60, -1, ('tentr', 'tent'), 2, lambda x, z: float(wave(np.array([x]), np.array([z]))[0]), mark=11.); host(b, g, 16, 50, 60, -1, ('tentr', 'tent'), 2, lambda x, z: float(wave(np.array([x]), np.array([z]))[0]), mark=11.); engine(b, -40, 58, np.pi, 1.2); engine(b, 41, 59, np.pi + .1, 1.2); bushes(b, g, 70, 59, 120, lambda x, z: float(wave(np.array([x]), np.array([z]))[0]) if z > -26 else -9.)
    return b
MERLON = [(-26, -12.1), (-9.9, -.1), (2.1, 11.9), (14.1, 26)]; KERB = [(-26, -18.6), (-15.4, -6.4), (-3.4, 5.2), (8.4, 18), (21, 26)]    # as in src/sim/grounds.ts
def rampart():
    """On top of the wall. To the right the breastwork and the whole camp below it, to the left the roofs of the town, a tower with a door at either end."""
    b = Build(); b.cards = []; g = np.random.default_rng(606); D = -WALL; L = 26.
    X, Z = np.meshgrid(np.linspace(-3.75, 3.75, 12), np.linspace(L + 6, -L - 6, 78)); b.sheet('flags', np.stack([X, X * 0, Z], -1), np.stack([X, -Z], -1), dens=2.)
    for s in (-1, 1):
        f = Frame((s * 3.75, 0, 0), '+x' if s > 0 else '-x'); [b.plate('ashlar', f, rect(p, q, D - .6, 0), dens=.4 if max(abs(p), abs(q)) < 30 else .05) for p, q in runs(-120, 120)]; [b.plate('brick', f, rect(p, q, v, v + .48), w=.03, depth=.05, dens=.3 if max(abs(p), abs(q)) < 30 else .05) for v in (D + 4.5, -1.1) for p, q in runs(-120, 120)]; ledge(b, f, -30, 30, -.30)
    for z0, z1 in MERLON:
        b.box('ashlar', (3.15, 3.75), (0, 1.05), (z0, z1), '-y', bevel=.03, dens=1.4); n = max(2, round((z1 - z0) / 2.05)); w = (z1 - z0) / n
        for i in range(n):
            c = z0 + w * (i + .5); h = g.uniform(1.75, 2.0) if g.random() < .8 else g.uniform(1.25, 1.5); b.box('ashlar', (3.17, 3.73), (1.05, h), (c - .62, c + .62), '-y', bevel=.045, dens=1.4)
        for q, z in ((1, z1), (-1, z0)):                                                   # broken ends, and what fell from them
            if abs(z) < 25: [chunk(b, (3.45 + g.normal(0, .13), g.uniform(.06, .3) + k * .27, z + q * g.uniform(.0, .28)), g.uniform(.13, .24), int(g.integers(9999)), 'ashlar') for k in range(4)]; [chunk(b, (g.uniform(2.2, 3.1), .05, z + q * g.uniform(-.8, .7)), g.uniform(.05, .12), int(g.integers(9999)), 'ashlar') for k in range(4)]
    for z0, z1 in KERB: k = max(1, round((z1 - z0) / 1.7)); [b.box('ashlar', (-3.75, -3.3), (0, .5), (z0 + (z1 - z0) * i / k, z0 + (z1 - z0) * (i + 1) / k), '-y', bevel=.03, dens=1.2) for i in range(k)]
    for z in (-17., -4.9, 6.8, 19.5):                                                      # stairs going down along the inside
        for i in range(24): b.box('ashlar', (-5.3, -3.75), (D, -.36 * (i + 1)), (z + 1.5 - .42 * (i + 1) - .0, z + 1.5 - .42 * i), '-y', dens=.35) if i < 24 else None
    for s in (-1, 1):                                                                      # a tower at either end
        F = Frame((0, 0, s * L), '-z' if s > 0 else '+z'); H = 6.2; door_ = arch(2.6, 2.0, 1.3, 16); b.plate('ashlar', F, rect(-5.6, 5.6, D - .6, H), [door_], depth=2.2, back=False, rim=True, dens=.9); archivolt(b, F, door_, 'dressed', .34, .07); b.plate('brick', F, rect(-5.6, 5.6, 4.6, 5.08), w=.03, depth=.05, dens=.7); cornice(b, F, -5.6, 5.6, H - .3, .22, .3, 'ashlar'); b.merlons('ashlar', F, -5.6, 5.6, H, 1.1, 1.3, .7, .6, 1); b.box('ashlar', (-5.6, 5.6), (D - .6, H), sorted((s * (L + 2.2), s * (L + 10.6))), '-y' + (',-z' if s > 0 else ',+z'), dens=.2); b.plate('dark', Frame((0, 0, s * (L + 2.15)), '-z' if s > 0 else '+z'), arch(2.6, 2.0, 1.3, 12), dens=.2); [b.plate('ashlar', Frame((q * 5.6, 0, s * (L + 5.3)), '+x' if q > 0 else '-x'), rect(-5.3, 5.3, D - .6, H), dens=.25) for q in (-1, 1)]
        for q in (-1, 1): b.box('ashlar', sorted((q * 5.58, q * 5.64)), (D - .6, H), sorted((s * L, s * (L + 2.25))), '-y', dens=.5)
        for q in (-3.6, 3.6): b.box('dark', (q - .12, q + .12), (2.4, 3.6), (s * L - .03, s * L + .03), dens=.3)
        b.box('wood', (-1.35, 1.35), (0, 3.3), sorted((s * (L + 1.9), s * (L + 2.05))), dens=.5); [b.box('iron', (-1.36, 1.36), (v, v + .12), sorted((s * (L + 1.84), s * (L + 1.9))), dens=.4) for v in (.6, 1.7, 2.7)]; [brazier(b, q * 2.35, s * (L - .75)) for q in (-1, 1)]
        for z in np.arange(L + 12, 118, 1.95): b.box('ashlar', (3.15, 3.75), (0, 1.8), (s * z - .6, s * z + .6), '-y', dens=.2)
        [b.box('ashlar', (3.15, 3.75), (0, 1.), (p, q), '-y', dens=.12) for p, q in runs(*sorted((s * (L + 10.6), s * 120)))]; X, Z = np.meshgrid([-3.75, 3.75], [s * (L + 10.6), s * 120]); b.sheet('flags', np.stack([X, X * 0, Z], -1), np.stack([X, -Z], -1), flip=s > 0, dens=.1); rounded(b, 3.2, D, s * 66., 4.3, WALL + 4.2, .2, True)
    # below on the right: the field, and everybody in it
    def wave(X, Z): d = np.maximum(np.hypot(X, Z) - 70., 0.); return D + np.where(X > 0, 1, .0) * 7. * (1 - np.exp(-(d / 70.) ** 1.6)) * (.4 + np.clip(.5 + n2(X, Z, .012, 3, 8), 0, 2))
    at = lambda x, z: float(wave(np.array([x * 1.]), np.array([z * 1.]))[0]); q = 70; t = np.concatenate([np.linspace(3.7, 60, 30), np.geomspace(66, 320, 20)]); X, Z = np.meshgrid(t, np.linspace(210, -210, q)); b.sheet('stony', np.stack([X, wave(X, Z), Z], -1), np.stack([X, -Z], -1), dens=.16); X, Z = np.meshgrid(-t[::-1], np.linspace(210, -210, 30)); b.sheet('sand2', np.stack([X, X * 0 + D, Z], -1), np.stack([X, -Z], -1), dens=.08)
    for i in range(34): x, z = g.uniform(52, 100), g.uniform(-80, 80); tent(b, x, z, g.uniform(2.5, 3.6), g.uniform(2.9, 3.9), ('tent', 'tentr', 'tent', 'tentb')[i % 4], i + 5, g.uniform(-3, 3))
    down = lambda x, z: at(x, z); [host(b, g, x, x + 15, z, 1 if z < 0 else -1, ('tentr', 'tent'), 4, down, .95, mk) for x, z, mk in ((17, -33, 8), (24, -13, 12), (18, 4, 9), (25, 24, 12), (17, 41, 8))]
    for z, s in ((-22, .1), (14, -.1), (34, .05)): engine(b, 40, z, -np.pi / 2 + s, 1.3, D)
    for i in range(26): x, z = 3.9 + abs(g.normal(0, 1.6)) + .3, g.uniform(-24, 24); b.lathe('spoil', [(1.5, D - .1), (.9, D + .35), (.0, D + .7)], (x, 0, z), 8, smooth=60., dens=.1) if i % 3 == 0 else chunk(b, (x, D + .1, z), g.uniform(.2, .5), i + 900, 'ashlar')
    town(b, g, D, -110, -13, -110, 110, 150); dome(b, -44, D + 9., 18, 8., 'lead', .8, 26, 2.); b.box('brick', (-53, -35), (D, D + 10.5), (9, 27), '-y', dens=.08); dome(b, -30, D + 7., -34, 5., 'tile', .8, 20, 1.5); b.box('newer', (-36, -24), (D, D + 8), (-40, -28), '-y', dens=.08); [cypress(b, x, z, g.uniform(8, 13), 1.1, i, D) for i, (x, z) in enumerate(((-12, 9), (-20, -8), (-26, 30), (-17, -26), (-33, 4), (-46, -12)))]
    b.fires = [(q * 2.35, .92, s * (L - .75), .7) for q in (-1, 1) for s in (-1, 1)]; return b
