"""Wide painted headings, one for each ground, for the page before a fight. Usage: banners.py [name ...]"""
import sys
import numpy as np
from PIL import Image
import dreams as D
from dreams import INK, GOLD, PALE, LAPIS, TURQ, ROSE, LILAC, SAND, LEAF, WHITE, RED, ORANGE, GREY, BROWN, PLUM, STEEL, mul, rocks, field, flame, clouds
import plates as P
from plates import Sheet, arch, bricks, cypress, blossom, tiles, BR, B2, STONE, night
W, H = 6.4, 1.8
g = lambda s: np.random.default_rng(s)
def ogive(x, y, w, h):
    """A Persian arch: straight jambs, a haunch, and a point."""
    t = np.linspace(0, 1, 9); L = [(x - w, y), (x - w, y + h * .52)] + [(x - w + w * (.30 * np.sin(k * np.pi / 2) + .70 * k ** 2.1), y + h * (.52 + .48 * (np.sin(k * np.pi / 2) * .80 + .20 * k ** 2))) for k in t[1:]]; return L + [(2 * x - a, b) for a, b in L[::-1][1:]]
def pointed(p, x, y, w, h, fill, rim=GOLD, lw=.05):
    q = ogive(x, y, w + lw * .6, h + lw * .9); p.shape(q, rim, False, INK, .012); q = ogive(x, y, w, h); p.shape(q, fill, False, INK, .010); p.path(ogive(x, y, w * .86, h * .90), mul(fill, 1.8), .008, False)
def dado(p, x0, x1, y, h=.15, c=TURQ, c2=GOLD):
    """A band of glazed tiles along the foot of a wall."""
    p.inked([(x0, y), (x0, y + h), (x1, y + h), (x1, y)], c, .010, False); [(p.shape([(x, y + h * .15), (x + h * .32, y + h * .5), (x, y + h * .85), (x - h * .32, y + h * .5)], (c2, LAPIS)[i % 2], False), p.disc(x, y + h * .5, h * .09, WHITE)) for i, x in enumerate(np.arange(x0 + h * .5, x1 - h * .2, h * .82))]
def crags(p, m, seed, cols):
    """Rocks piled up from one side of the picture, coral fashion."""
    r = g(seed)
    for k in range(17):
        t = k / 16; b = (2.30 - 1.95 * t ** .8) * r.uniform(.55, 1.0) if k % 2 else 2.25 - 1.9 * t; x, y, w, h = b - .55, 1.75 - 1.85 * t, r.uniform(.42, .72), r.uniform(.40, .62); x = (2.3 - 2.3 * (1 - t) ** .9) - .25 - r.uniform(0, .9) * (1 - .3 * t)
        for q in range(3): f = 1 - .24 * q; p.inked([(m(x + w * f * np.cos(a) * (1 + .16 * np.sin(a * 7 + k + q))), y + h * f * np.sin(a) * (1 + .14 * np.sin(a * 9 + k)) - .05 * q) for a in np.linspace(np.pi, 0, 13)] + [(m(x + w * f), y - .7), (m(x - w * f), y - .7)], mul(cols[k % len(cols)], 1 + .28 * q), .010)
def aged(im, seed):
    """Pigment that pooled, gold that catches the light, and four hundred years of thumbs."""
    from tiles import nz
    w, h = im.size; a = (np.asarray(im, 'f4') / 255) ** 2.2; t = lambda q: np.tile(q, (2, 2))[:h, :w]; soft = t(nz(1024, 5, seed, 5)); fine = t(nz(1024, 110, seed + 3, 3)); lum = a.mean(2, keepdims=True); gold = np.clip(1 - np.abs(a / (lum + 1e-4) - np.array(GOLD) / np.mean(GOLD)).sum(2) * 1.6, 0, 1)[..., None] * (lum > .12)
    a = a * (1 + .22 * (soft - .5) + .20 * (fine - .5))[..., None]; a = a * (1 + gold * (.55 * np.clip(t(nz(1024, 18, seed + 9, 4)) - .45, 0, 1) * 2)[..., None]); rub = np.clip((t(nz(1024, 36, seed + 7, 4)) - .70) * 5, 0, 1)[..., None]; a = a * (1 - .4 * rub) + np.array([.62, .47, .30]) * .4 * rub; return Image.fromarray((a.clip(0, 1) ** (1 / 2.2) * 255).astype('u1'))
def dome(p, x, y, r, c, rib=GOLD):
    t = np.linspace(0, np.pi, 20); p.inked([(x + np.cos(a) * r, y + np.sin(a) * r * 1.12) for a in t], c, .015); [p.path([(x + r * k, y), (x + r * k * .55, y + r * .8), (x, y + r * 1.12)], rib, .010) for k in (-.7, -.35, 0, .35, .7)]; p.path([(x, y + r * 1.1), (x, y + r * 1.42)], GOLD, .024, False); p.disc(x, y + r * 1.42, .026, GOLD)
def crown(p, x0, x1, y, c, s=.10):
    """The stepped battlements every Persian wall wears."""
    for x in np.arange(x0 + s, x1 - s * .4, s * 2.1): p.inked([(x - s * .8, y), (x - s * .8, y + s * .55), (x - s * .42, y + s * .55), (x - s * .42, y + s * 1.1), (x, y + s * 1.6), (x + s * .42, y + s * 1.1), (x + s * .42, y + s * .55), (x + s * .8, y + s * .55), (x + s * .8, y)], c, .010, False)
def water(p, y, c=(.05, .13, .27), top=None, seed=1):
    p.box(0, D.W, 0, y, c); r = g(seed)
    for v in np.arange(.06, y, .085):
        for x in np.arange(-.1 + r.uniform(0, .2), D.W, .30): p.path([(x, v), (x + .07, v + .030), (x + .14, v), (x + .21, v + .026)], mul(c, 2.6), .008)
def tent(p, x, y, s, c, c2):
    p.inked([(x - s, y), (x - s * .82, y + s * .55), (x, y + s * 1.05), (x + s * .82, y + s * .55), (x + s, y)], c, .013, False); [p.path([(x + s * k, y), (x + s * k * .8, y + s * .55), (x, y + s * 1.05)], c2, .020, False) for k in (-.6, 0, .6)]; p.inked([(x - s * .2, y), (x, y + s * .55), (x + s * .2, y)], mul(c, .35), .010, False); p.path([(x, y + s), (x, y + s * 1.45)], BROWN, .018, False); p.shape([(x, y + s * 1.45), (x + s * .42, y + s * 1.33), (x, y + s * 1.2)], RED)
def rug(p, x0, x1, y0, y1, c, c2): p.inked([(x0, y0), (x0 + .12, y1), (x1 - .12, y1), (x1, y0)], c, .013, False); [p.rose(x, (y0 + y1) / 2, .07, c2) for x in np.arange(x0 + .3, x1 - .2, .32)]
def reeds(p, x0, x1, y, n, seed=2):
    r = g(seed)
    for _ in range(n): x, h, b = r.uniform(x0, x1), r.uniform(.28, .62), r.uniform(-.07, .10); p.path([(x, y - .1), (x + b * .4, y + h * .5), (x + b, y + h)], mul(LEAF, r.uniform(.9, 1.9)), .018); r.random() < .3 and p.path([(x + b, y + h * .92), (x + b * 1.1, y + h + .10)], BROWN, .038, False)
def palm(p, x, y, h):
    p.path([(x, y), (x + .04 * h, y + h * .5), (x, y + h * .78)], INK, .085 * h); p.path([(x, y), (x + .04 * h, y + h * .5), (x, y + h * .78)], BROWN, .06 * h)
    for a in np.linspace(-.35, 3.5, 11): e = (x + np.cos(a) * h * .42, y + h * .78 + np.sin(a) * h * .26 - (.10 * h if np.sin(a) < .4 else 0)); m = (x + np.cos(a) * h * .22, y + h * .80 + np.sin(a) * h * .24); p.path([(x, y + h * .78), m, e], INK, .050 * h); p.path([(x, y + h * .78), m, e], mul(LEAF, 1.5), .032 * h)
    [p.disc(x + d * h, y + h * .73, .026 * h, ORANGE) for d in (-.05, .0, .05)]
def house(p, x0, x1, y, h, c, door=True, dom=False):
    bricks(p, x0, x1, y, y + h, c, .09); p.path([(x0 - .03, y + h), (x1 + .03, y + h)], mul(c, .6), .045, False); m = (x0 + x1) / 2
    if dom: dome(p, m, y + h, (x1 - x0) * .34, mul(c, 1.15), mul(c, .7))
    if door: pointed(p, m, y, .11, .34, (.10, .05, .03), mul(c, 1.5), .022); [p.box(m + q - .035, m + q + .035, y + h * .62, y + h * .80, (.06, .03, .02)) for q in (-.24, .24) if x1 - x0 > .7]
def boat(p, x, y, s, c=BROWN, sail=None, oars=0):
    if sail: p.path([(x, y), (x, y + s * 1.5)], INK, .030, False); p.inked([(x - s * .55, y + s * .5), (x - s * .5, y + s * 1.4), (x + s * .5, y + s * 1.4), (x + s * .62, y + s * .5)], sail, .013); [p.path([(x - s * .5, y + s * v), (x + s * .55, y + s * v)], mul(sail, .6), .012) for v in (.8, 1.1)]
    p.inked([(x - s * 1.05, y + s * .34), (x - s * .7, y + s * .04), (x + s * .7, y + s * .04), (x + s * 1.05, y + s * .38), (x + s * .6, y + s * .22), (x - s * .6, y + s * .22)], c, .013); [p.path([(x + s * k, y + s * .15), (x + s * (k - .12), y - s * .12)], BROWN, .012, False) for k in np.linspace(-.6, .6, oars)]

def yard(p):
    clouds(p, WHITE, 5); cypress(p, .35, .55, 1.2); cypress(p, 6.05, .55, 1.2); blossom(p, 1.0, .5, 1.15, ROSE, 2); blossom(p, 5.45, .5, 1.1, WHITE, 5); bricks(p, 1.5, 4.9, .5, 1.36, B2); crown(p, 1.5, 4.9, 1.36, mul(B2, 1.15)); [pointed(p, x, .5, .20, .62, BROWN, mul(B2, 1.6), .03) for x in (1.9, 2.5, 3.9, 4.5)]; dado(p, 1.5, 4.9, .52); pointed(p, 3.2, .5, .42, 1.10, LAPIS, GOLD, .07); [p.rose(3.2 + x, 1.0 + y, .05, GOLD) for x, y in ((0, .25), (-.2, .05), (.2, .05), (0, -.2))]; tiles(p, .52, (.40, .30, .18), (.52, .39, .22), .30); [(p.path([(x, .22), (x, .55)], BROWN, .05, False), flame(p, x, .55, .32, .16, k)) for k, x in enumerate((1.35, 5.05))]
def garden(p):
    clouds(p, WHITE, 5); [cypress(p, x, .55, 1.15) for x in (.3, 1.5, 4.9, 6.1)]; [blossom(p, x, .5, 1.2, c, k) for k, (x, c) in enumerate(((.9, ROSE), (2.05, WHITE), (4.35, ROSE), (5.5, WHITE)))]; field(p, .62, (.16, .27, .08), 4, n=60); p.inked([(2.3, .10), (2.65, .46), (3.75, .46), (4.1, .10)], TURQ, .02, False); [p.path([(x, .2 + .06 * (k % 3)), (x + .16, .22 + .06 * (k % 3))], PALE, .010) for k, x in enumerate(np.arange(2.7, 3.7, .2))]; bricks(p, 2.75, 3.65, .55, 1.05, (.52, .16, .10)); [p.path([(x, .55), (x, 1.1)], GOLD, .045, False) for x in (2.75, 3.05, 3.35, 3.65)]; p.inked([(2.6, 1.08), (3.2, 1.55), (3.8, 1.08)], TURQ, .015); p.disc(3.2, 1.57, .04, GOLD)
def temple(p):
    rocks(p, .95, (WHITE, (.55, .58, .68), (.70, .72, .78), LILAC), .55, 3, 14); field(p, .66, (.62, .66, .74), 3, (WHITE, PALE), 0); bricks(p, 2.45, 3.95, .52, 1.12, BR); dado(p, 2.45, 3.95, .54, .10); crown(p, 2.45, 3.95, 1.12, mul(BR, 1.2)); dome(p, 3.2, 1.12, .40, mul(BR, 1.3)); pointed(p, 3.2, .52, .28, .56, (.14, .05, .02), GOLD, .035); flame(p, 3.2, .62, .36, .20, 2); [pointed(p, x, .52, .12, .40, (.10, .05, .03), mul(BR, 1.6), .02) for x in (2.68, 3.72)]; [cypress(p, x, .5, .85) for x in (.6, 1.2, 5.1, 5.8)]; r = g(4); [p.disc(r.uniform(0, W), r.uniform(.1, H), r.uniform(.008, .022), WHITE) for _ in range(190)]
def vault(p):
    p.box(0, W, 0, H, (.055, .035, .03)); bricks(p, 0, W, .5, H, (.30, .185, .10), .12); pointed(p, 3.2, .5, 1.15, 1.75, (.022, .035, .10), GOLD, .10); [p.disc(3.2 + x, y, .014, PALE) for x, y in ((-.5, 1.2), (.3, 1.45), (.6, 1.1), (-.2, 1.6), (.1, 1.15), (-.75, .95), (.8, .85))]; [pointed(p, x, .5, .26, .85, (.10, .02, .03), GOLD, .04) for x in (.45, 1.15, 5.25, 5.95)]; dado(p, 0, W, .5, .17); pointed(p, 3.2, .5, 1.15, 1.75, (.022, .035, .10), GOLD, .10); [p.disc(3.2 + x, y, .014, PALE) for x, y in ((-.5, 1.2), (.3, 1.45), (.6, 1.1), (-.2, 1.6), (.1, 1.15), (-.75, .95), (.8, .85))]; tiles(p, .5, (.30, .035, .04), (.42, .08, .06), .30); rug(p, 1.6, 4.8, .06, .40, LAPIS, GOLD); p.inked([(2.8, .5), (2.8, .74), (3.6, .74), (3.6, .5)], GOLD, .014, False); p.inked([(2.9, .74), (2.95, 1.18), (3.2, 1.28), (3.45, 1.18), (3.5, .74)], RED, .014); [p.rose(x, .62, .05, RED) for x in (2.95, 3.2, 3.45)]; [(p.path([(x, .25), (x, .72)], GOLD, .035, False), flame(p, x, .72, .28, .13, k)) for k, x in enumerate((1.75, 4.65))]
def plain(p):
    clouds(p, WHITE, 6); rocks(p, .92, (SAND, ROSE, LILAC, (.55, .40, .22)), .30, 6, 16); field(p, .80, (.52, .40, .19), 6, (ORANGE, ROSE, PALE), 44); [tent(p, x, .72, s, c, d) for x, s, c, d in ((.55, .30, ROSE, WHITE), (1.15, .24, TURQ, GOLD), (5.35, .24, SAND, RED), (5.9, .31, LAPIS, GOLD))]; [p.path([(x, .2 + .1 * k), (x + 1.2, .24 + .1 * k), (x + 2.2, .18 + .1 * k)], mul(SAND, .75), .010) for k, x in enumerate((.6, 2.2, 3.4, 1.4))]
def valley(p):
    clouds(p, WHITE, 5); rocks(p, .92, (LILAC, TURQ, ROSE, SAND), .62, 9, 13); field(p, .74, (.22, .32, .10), 9, n=64); p.path([(4.4, .95), (3.7, .72), (4.1, .46), (3.0, .26), (3.4, -.05)], INK, .30); p.path([(4.4, .95), (3.7, .72), (4.1, .46), (3.0, .26), (3.4, -.05)], TURQ, .26); [cypress(p, x, .5, h) for x, h in ((.4, 1.0), (.85, .8), (5.7, .95), (6.1, .75))]; blossom(p, 1.6, .5, .95, ROSE, 3)
def passage(p):
    clouds(p, WHITE, 4); [p.inked([(x - .95, .5), (x - .4, h * .7), (x, h), (x + .35, h * .68), (x + .95, .5)], c, .014) or p.inked([(x - .22, h * .82), (x, h), (x + .20, h * .80), (x + .08, h * .74), (x - .03, h * .82), (x - .12, h * .74)], WHITE, .009) for x, h, c in ((2.7, 1.62, (.30, .30, .46)), (3.9, 1.7, (.26, .28, .42)), (3.3, 1.35, (.36, .32, .48)))]; field(p, .62, (.40, .34, .22), 5, n=22)
    crags(p, lambda x: x, 31, (LILAC, ROSE, TURQ, SAND)); crags(p, lambda x: W - x, 34, (ROSE, SAND, LILAC, TURQ))
    [cypress(p, x, .34, .6) for x in (2.42, 4.05)]; p.path([(3.2, .60), (3.05, .40), (3.45, .20), (3.1, -.05)], SAND, .13)
def town(p):
    p.box(0, W, 0, H, (.36, .17, .10)); clouds(p, (.55, .30, .18), 5); [house(p, a, b, .5, h, c, True, d) for a, b, h, c, d in ((.0, .8, .78, B2, True), (.8, 1.5, .95, BR, False), (1.5, 2.35, .70, (.60, .46, .30), True), (4.05, 4.85, .74, (.58, .40, .24), False), (4.85, 5.6, .98, B2, True), (5.6, 6.4, .76, BR, False))]; bricks(p, 2.35, 4.05, .5, 1.22, mul(BR, .95)); crown(p, 2.35, 4.05, 1.22, BR); pointed(p, 3.2, .5, .34, .66, (.40, .13, .04), PALE, .045); tiles(p, .5, (.33, .23, .14), (.42, .30, .18), .32); [p.inked([(x, .98), (x + .55, .98), (x + .62, .80), (x - .07, .80)], c, .011, False) for x, c in ((1.62, RED), (4.2, TURQ))]; [flame(p, x, y, h, h * .5, k) for k, (x, y, h) in enumerate(((1.15, 1.42, .34), (5.2, 1.75, .3), (6.0, 1.22, .42)))]
def bridge(p):
    clouds(p, WHITE, 5); rocks(p, 1.0, (LILAC, ROSE, TURQ, SAND), .36, 12, 14); water(p, .72); bricks(p, 0, W, .62, .95, BR, .10); crown(p, 0, W, .95, mul(BR, 1.2), .07)
    for x in np.arange(.55, 6.3, 1.06): p.inked([(x - .36, -.1), (x - .36, .34), (x - .2, .56), (x, .66), (x + .2, .56), (x + .36, .34), (x + .36, -.1)], (.03, .08, .17), .014); p.inked([(x + .40, -.1), (x + .40, .40), (x + .53, .52), (x + .66, .40), (x + .66, -.1)], mul(BR, .85), .012, False)
    [p.path([(x + d, .16), (x + d + .1, .18)], PALE, .009) for x in np.arange(.4, 6.2, 1.06) for d in (0, .12)]; [cypress(p, x, .98, .62) for x in (.25, 6.15)]
def shore(p):
    clouds(p, WHITE, 5); rocks(p, 1.12, (SAND, LILAC, ROSE), .20, 15, 14); water(p, 1.02, (.06, .16, .27)); [boat(p, x, y, s, BROWN, c, 5) for x, y, s, c in ((1.5, .70, .34, WHITE), (3.3, .78, .26, ROSE), (5.0, .68, .36, WHITE))]; p.inked([(-.1, -.1), (-.1, .42), (1.2, .52), (2.6, .34), (4.0, .30), (5.4, .46), (6.5, .36), (6.5, -.1)], SAND, .016); reeds(p, 0, 1.3, .34, 34, 2); reeds(p, 5.2, 6.4, .30, 34, 3); [palm(p, x, .36, h) for x, h in ((2.1, .95), (4.4, .85))]
def strait(p):
    clouds(p, WHITE, 5); rocks(p, 1.0, (LILAC, TURQ, SAND), .22, 18, 12); water(p, .80, (.045, .13, .25)); bricks(p, 1.7, 6.4, .74, 1.20, STONE, .10); crown(p, 1.7, 6.4, 1.20, STONE, .07); [(bricks(p, x - .19, x + .19, .74, 1.42, mul(STONE, 1.12), .10), crown(p, x - .19, x + .19, 1.42, mul(STONE, 1.12), .06)) for x in (2.0, 3.0, 4.0, 6.05)]; bricks(p, 4.45, 5.5, 1.10, 1.36, (.56, .36, .26), .09); dome(p, 4.98, 1.36, .27, mul(GREY, 2.4)); [dome(p, x, 1.32, .13, mul(GREY, 2.2)) for x in (4.60, 5.36)]; p.path([(4.98, 1.62), (4.98, 1.77)], GOLD, .03, False); p.path([(4.93, 1.71), (5.03, 1.71)], GOLD, .026, False); [boat(p, x, y, s, BROWN, c, 7) for x, y, s, c in ((.75, .52, .42, RED), (2.5, .40, .36, WHITE))]; [boat(p, x, .16, .24, (.24, .14, .07), None, 3) for x in (3.7, 4.4, 5.1, 5.8)]
def mill(p):
    p.box(0, W, 0, H, night); r = g(5); [p.disc(r.uniform(0, W), r.uniform(.95, H), r.uniform(.005, .014), PALE) for _ in range(150)]; p.disc(5.3, 1.45, .14, PALE); p.disc(5.36, 1.48, .125, night); rocks(p, .85, (mul(LILAC, .45), mul(TURQ, .4), mul(ROSE, .35)), .30, 21, 14); field(p, .72, (.07, .10, .05), 7, (GREY, PLUM), 20); water(p, .34, (.025, .05, .11)); house(p, 2.5, 3.8, .42, .66, (.26, .17, .10), True); p.inked([(2.38, 1.06), (3.15, 1.46), (3.92, 1.06)], (.20, .13, .06), .014); p.box(3.40, 3.55, .74, .88, ORANGE)
    x, y, R = 4.15, .55, .40; [p.path([(x, y), (x + np.cos(a) * R, y + np.sin(a) * R)], (.35, .22, .11), .030, False) for a in np.arange(8) * np.pi / 4]; t = np.linspace(0, 2 * np.pi, 40); [p.path([(x + np.cos(a) * q, y + np.sin(a) * q) for a in t], c, lw) for q, c, lw in ((R, INK, .075), (R, (.35, .22, .11), .050), (R * .62, (.35, .22, .11), .024))]; [cypress(p, x, .5, h) for x, h in ((.6, .9), (1.2, .7), (5.9, .8))]
def dara(p):
    clouds(p, WHITE, 5); rocks(p, 1.0, (LILAC, SAND, ROSE, (.42, .44, .36)), .42, 27, 13); field(p, .74, (.40, .38, .22), 8, (ORANGE, ROSE, PALE), 40); bricks(p, .5, 5.9, .66, 1.14, STONE, .10); crown(p, .5, 5.9, 1.14, STONE, .07); [(bricks(p, x - .22, x + .22, .62, 1.38, mul(STONE, 1.12), .10), crown(p, x - .22, x + .22, 1.38, mul(STONE, 1.12), .07)) for x in (.5, 1.5, 4.9, 5.9)]
    bricks(p, 2.55, 3.85, .62, 1.50, mul(STONE, .95), .10); crown(p, 2.55, 3.85, 1.50, mul(STONE, 1.1), .08); pointed(p, 3.2, .60, .34, .62, (.12, .05, .02), GOLD, .04); [pointed(p, x, .86, .07, .22, (.08, .05, .04), PALE, .02) for x in (1.0, 2.0, 4.4, 5.4)]; p.path([(0, .44), (1.6, .50), (3.2, .46), (4.8, .50), (6.5, .44)], INK, .07); p.path([(0, .44), (1.6, .50), (3.2, .46), (4.8, .50), (6.5, .44)], (.20, .13, .08), .05)
def desert(p):
    clouds(p, WHITE, 6); rocks(p, .86, (SAND, (.70, .52, .30), ROSE), .16, 24, 14); field(p, .78, (.66, .50, .26), 11, (GREY, PLUM), 22); water(p, .22, (.06, .18, .26)); bricks(p, .35, 1.75, .60, 1.02, B2, .10); crown(p, .35, 1.75, 1.02, B2, .07); [(bricks(p, x - .14, x + .14, .60, 1.18, mul(B2, 1.1), .10), crown(p, x - .14, x + .14, 1.18, mul(B2, 1.1), .06)) for x in (.35, 1.75)]; pointed(p, 1.05, .60, .15, .30, (.10, .05, .02), GOLD, .03)
    [palm(p, x, y, h) for x, y, h in ((4.6, .56, .80), (5.05, .50, .95), (5.55, .54, .75), (6.0, .48, 1.0))]; [p.inked([(x - s, .52), (x - s * .5, .52 + s * .55), (x, .52 + s * .42), (x + s * .5, .52 + s * .55), (x + s, .52)], (.10, .07, .06), .012) for x, s in ((2.5, .34), (3.2, .40), (3.9, .30))]
def host(p):
    """Two armies seen from the side, on a clear ground, to be laid over any of the others: ours from the left."""
    r = g(8)
    for f, coats, shields in ((0, (ROSE, TURQ, (.45, .13, .09), LAPIS), (RED, GOLD)), (1, (SAND, STEEL, GREY, LEAF), (LAPIS, WHITE))):
        m = lambda x: W - x if f else x; s = -1 if f else 1
        for row in range(3):
            for i in range(8 - row):
                x, y = .20 + i * .262 + row * .13, .40 - row * .17; c = coats[int(r.integers(4))]; k = .42; h = lambda a, b: (m(x + a * k), y + b * k)
                p.path([h(.28, .1), h(.40, 1.95)], INK, .020, False); p.path([h(.28, .1), h(.40, 1.95)], BROWN, .012, False); p.shape([h(.35, 1.9), h(.44, 2.24), h(.46, 1.89)], WHITE)
                [p.path([h(a, .0), h(a * .8, .42)], INK, .036, False) for a in (-.12, .12)]; p.inked([h(-.25, .28), h(-.17, .92), h(.17, .92), h(.25, .28)], c, .010); p.path([h(-.23, .33), h(.23, .33)], GOLD, .016, False); p.path([h(-.18, .62), h(.18, .62)], INK, .014, False); [p.disc(*h(a, b), .010, mul(c, 2.2)) for a in (-.10, .06) for b in (.46, .76)]
                p.disc(*h(0, 1.08), .056, INK); p.disc(*h(.01, 1.08), .050, SAND); p.shape([h(-.09, 1.04), h(.0, .84), h(.13, 1.02), h(.06, .98)], (INK, BROWN)[i % 2]); p.disc(*h(.05, 1.11), .009, INK); p.inked([h(-.15, 1.12), h(-.12, 1.32), h(.0, 1.52), h(.12, 1.32), h(.15, 1.15)], (STEEL, GOLD, STEEL)[i % 3], .008); p.path([h(-.15, 1.14), h(.15, 1.16)], GOLD, .010, False)
                p.disc(*h(.15, .64), .078, INK); p.disc(*h(.15, .64), .069, shields[i % 2]); [p.disc(*h(.15 + .105 * np.cos(a), .64 + .105 * np.sin(a)), .007, WHITE) for a in np.arange(7) * .9]; p.disc(*h(.15, .64), .020, GOLD)
        for x, c in ((.75, RED if not f else LAPIS), (1.75, GOLD if not f else WHITE)): p.path([(m(x), .7), (m(x), 1.62)], INK, .030, False); p.path([(m(x), .7), (m(x), 1.62)], BROWN, .018, False); p.inked([(m(x), 1.60), (m(x + .22), 1.62), (m(x + .46), 1.55), (m(x + .30), 1.45), (m(x + .46), 1.33), (m(x + .2), 1.30), (m(x), 1.32)], c, .012); p.rose(m(x + .16), 1.46, .05, (GOLD, RED)[f])
ALL = dict(yard=((.40, .50, .56), yard), garden=((.62, .44, .14), garden), temple=((.36, .42, .52), temple), vault=((.05, .04, .04), vault), plain=((.60, .42, .15), plain), valley=((.42, .52, .55), valley), passage=((.50, .54, .60), passage), town=((.4, .2, .1), town), bridge=((.62, .44, .14), bridge), shore=((.58, .42, .18), shore), strait=((.60, .43, .17), strait), mill=(night, mill), dara=((.44, .50, .56), dara), desert=((.72, .50, .18), desert), host=((0, 0, 0), host))
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL:
        sky, f = ALL[n]; clear = n == 'host'; p = Sheet((1, 0, 1) if clear else sky, W, H); D.W, D.H = W, H; f(p); im = p.im.convert('RGB').resize((1280, 360), Image.LANCZOS) if not clear else p.im.convert('RGB'); im = im if clear else aged(im, len(n) * 7 + ord(n[0]))
        if clear: a = np.asarray(im, 'f4') / 255; key = (a[..., 0] > .8) & (a[..., 2] > .8) & (a[..., 1] < .35); im = Image.fromarray(np.dstack([np.asarray(im), (~key * 255).astype('u1')])).convert('RGBA')
        im = im.resize((1280, 360), Image.LANCZOS); im.save(f'../../public/assets/d_b_{n}.webp', quality=84); print(n, im.size)
