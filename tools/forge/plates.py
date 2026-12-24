"""The pictures in the book: photographed figures inked by ink.py, set on grounds painted here. Usage: plates.py photo_dir [name ...]"""
import sys
import numpy as np
from PIL import Image, ImageDraw
import mesh as M
import dreams as D
from dreams import INK, GOLD, PALE, LAPIS, TURQ, ROSE, LILAC, SAND, LEAF, WHITE, RED, ORANGE, GREY, BROWN, PLUM, STEEL, mul, rocks, field, flame, clouds
from ink import over, paint
from art import Paper
from tiles import nz
BR, B2 = (.52, .33, .17), (.62, .42, .23); STONE = (.55, .47, .36)
class Sheet(D.Leaf_):
    def __init__(s, sky, w=2.8, h=3.304): D.W, D.H = w, h; Paper.__init__(s, w, h, 500, sky)
    def put(s, f, al): a = np.asarray(s.im, 'f4') / 255; h, w = a.shape[:2]; f = np.asarray(Image.fromarray((f * 255).clip(0, 255).astype('u1')).resize((w, h), Image.LANCZOS), 'f4') / 255; al = np.asarray(Image.fromarray((al * 255).astype('u1')).resize((w, h), Image.LANCZOS), 'f4') / 255; s.im = Image.fromarray((over(a, f, al).clip(0, 1) * 255).astype('u1')); s.d = ImageDraw.Draw(s.im)
def arch(p, x, y, w, h, c=INK, lw=.012): p.inked([(x - w, y), (x - w, y + h * .5), (x - w * .72, y + h * .85), (x, y + h), (x + w * .72, y + h * .85), (x + w, y + h * .5), (x + w, y)], c, lw, False)
def bricks(p, x0, x1, y0, y1, c, s=.11):
    p.inked([(x0, y0), (x0, y1), (x1, y1), (x1, y0)], c, .014, False); k = mul(c, .72)
    for j, y in enumerate(np.arange(y0 + s, y1, s)): p.path([(x0, y), (x1, y)], k, .006, False); [p.path([(x, y), (x, y - s)], k, .006, False) for x in np.arange(x0 + s * (1 + j % 2), x1, 2 * s)]
def cypress(p, x, y, h): p.path([(x, y), (x, y + h * .2)], BROWN, .05 * h, False); p.inked([(x - .13 * h, y + .2 * h), (x - .11 * h, y + .55 * h), (x, y + h), (x + .11 * h, y + .55 * h), (x + .13 * h, y + .2 * h)], mul(LEAF, .85), .012); [p.path([(x + q * .07 * h, y + t * h), (x + q * .015 * h, y + (t + .13) * h)], mul(LEAF, 1.6), .008) for q in (-1, 1) for t in (.25, .4, .55)]
def blossom(p, x, y, h, c=ROSE, seed=1):
    r = np.random.default_rng(seed); p.path([(x, y), (x + .04, y + h * .3), (x - .03, y + h * .55)], INK, .085, True); p.path([(x, y), (x + .04, y + h * .3), (x - .03, y + h * .55)], BROWN, .06, True)
    for a in np.linspace(.3, 2.85, 6): p.path([(x, y + h * .48), (x + np.cos(a) * h * .2, y + h * (.55 + .15 * np.sin(a))), (x + np.cos(a) * h * .38, y + h * (.56 + .38 * np.sin(a)))], BROWN, .028)
    for _ in range(46): a, d = r.uniform(.1, 3.05), r.uniform(.15, .42); p.disc(x + np.cos(a) * h * d, y + h * (.55 + d * np.sin(a)), .045, mul(LEAF, r.uniform(.9, 1.6))); p.rose(x + np.cos(a) * h * d * 1.03, y + h * (.56 + d * np.sin(a)), .06, (c, WHITE)[int(r.integers(2))])
def tiles(p, y, c1, c2, s=.28):
    p.box(0, D.W, 0, y, c1)
    for j in range(int(y / s) + 2):
        for i in range(int(D.W / s) + 2): x, v = (i + .5 * (j % 2)) * s, j * s * .6; v < y - .02 and p.shape([(x, v - s * .26), (x + s * .42, v), (x, v + s * .26), (x - s * .42, v)], c2, False)
    p.path([(0, y), (D.W, y)], INK, .016, False); p.path([(0, y + .035), (D.W, y + .035)], GOLD, .05, False)
def cloth(p, c, c2=GOLD, y0=0):
    for i, x in enumerate(np.arange(.14, D.W, .28)):
        for j, y in enumerate(np.arange(y0 + .12 + (i % 2) * .14, D.H, .28)): [p.disc(x + np.cos(a) * .062, y + np.sin(a) * .062, .013, c2) for a in np.arange(9) * .698]; p.disc(x, y, .030, c2)
def hall(p, wall, y=1.0, floor=((.40, .28, .16), (.52, .37, .20)), c2=None): p.box(0, D.W, 0, D.H, wall); cloth(p, wall, c2 or mul(wall, 1.7), y); tiles(p, y, *floor)
def hills(p, y=1.25, seed=3, ground=(.34, .36, .13), sky=True, amp=.42, cols=(LILAC, ROSE, TURQ, SAND)): sky and clouds(p, WHITE, 3); rocks(p, y, cols, amp, seed, 9); field(p, y - .05, ground, seed)
night = (.018, .028, .075)
def stars(p, n=70, y=1.6): r = np.random.default_rng(5); [p.disc(r.uniform(0, D.W), r.uniform(y, D.H), r.uniform(.006, .018), PALE) for _ in range(n)]; p.disc(2.25, 2.9, .17, PALE); p.disc(2.32, 2.94, .15, night)
def seat(p, x, y0, y1, w, c, c2):  # something under a man who sits
    p.inked([(x - w, y0), (x - w * .94, y1), (x + w * .94, y1), (x + w, y0)], c, .013); p.inked([(x - w * 1.12, y1 - .03), (x - w * 1.1, y1 + .06), (x + w * 1.1, y1 + .06), (x + w * 1.12, y1 - .03)], c2, .012)
def letters(p): hills(p, 1.45, 3); bricks(p, -.1, .62, .9, 2.5, B2); arch(p, .25, .9, .22, 1.1); cypress(p, .85, 1.15, 1.3)
def letters_(p): [p.inked([(x, y), (x + .17, y + .05), (x + .19, y - .05), (x + .02, y - .10)], WHITE, .010, False) or p.disc(x + .10, y - .03, .025, RED) for x, y in ((.74, 1.52), (1.86, 1.5))]
def horse(p): hills(p, 1.35, 5, (.30, .34, .12)); [p.path([(0, y), (2.8, y)], BROWN, .05, False) for y in (.98, 1.2)]; [p.path([(x, .75), (x, 1.32)], BROWN, .07, False) for x in np.arange(.15, 2.8, .5)]
def barn(p):
    p.box(0, 2.8, 0, 3.4, (.075, .040, .025)); [p.path([(x, 1.0), (x, 3.4)], (.13, .068, .035), .12, False) for x in np.arange(.1, 2.9, .30)]; [p.path([(0, y), (2.8, y)], (.20, .10, .05), .11, False) for y in (2.05, 3.0)]; r = np.random.default_rng(1); p.box(0, 2.8, 0, 1.05, (.46, .30, .09))
    for _ in range(620): x, y, a = r.uniform(0, 2.8), r.uniform(.0, 1.12), r.uniform(-.5, .5); p.path([(x, y), (x + .13 * np.cos(a), y + .13 * np.sin(a))], ((.62, .43, .14), (.36, .22, .06), PALE)[int(r.integers(3))], .010, False)
    arch(p, .42, 1.02, .40, 1.75, night); p.disc(.52, 2.35, .10, PALE)
def well(p): hills(p, 1.35, 8, (.44, .33, .15), amp=.35); p.inked([(.55, .62), (.60, .95), (1.4, 1.02), (2.2, .95), (2.25, .62), (1.4, .52)], STONE, .014)
def well_(p): p.disc(1.22, .52, .52, INK, .185); p.disc(1.22, .53, .505, STONE, .17); p.disc(1.22, .55, .39, INK, .115); [p.path([(1.22 + np.cos(a) * .40, .54 + np.sin(a) * .125), (1.22 + np.cos(a) * .51, .52 + np.sin(a) * .17)], mul(STONE, .5), .008, False) for a in np.arange(18) * .349]; p.inked([(1.66, .40), (1.70, .68), (1.98, .68), (2.02, .40), (1.84, .36)], BROWN, .012); p.path([(1.70, .60), (1.98, .60)], GOLD, .025, False)
def minstrel(p): stars(p); rocks(p, 1.35, (mul(LILAC, .5), mul(TURQ, .45), mul(ROSE, .4)), .4, 4, 8); field(p, 1.25, (.085, .11, .055), 3); seat(p, .52, .92, 1.26, .27, BROWN, B2); seat(p, 1.98, .95, 1.28, .27, BROWN, B2)
def minstrel_(p):
    x, y = 2.02, 1.40; p.path([(x - .02, y), (x - .55, y + .30)], INK, .055, False); p.path([(x - .02, y), (x - .55, y + .30)], BROWN, .035, False); p.inked([(x - .10, y + .07), (x + .08, y + .11), (x + .26, y - .02), (x + .20, y - .20), (x, y - .20), (x - .12, y - .08)], (.45, .20, .06), .012); p.disc(x + .06, y - .05, .035, INK); [p.path([(x + .1, y - .1 + k * .015), (x - .55, y + .29 + k * .015)], PALE, .004, False) for k in (0, 1, 2)]
    p.disc(1.15, .28, .26, (.12, .06, .04), .08); [p.path([(1.15 - .2, .24 + k * .03), (1.15 + .2, .30 - k * .04)], BROWN, .06, False) for k in (0, 1)]; flame(p, 1.15, .26, .62, .40, 6)
def bishop(p): p.box(0, 2.8, 0, 3.4, night); stars(p, 40, 2.2); bricks(p, -.1, 1.55, .8, 2.9, BR); arch(p, .62, .8, .42, 1.55, (.50, .28, .06)); tiles(p, .82, (.26, .19, .13), (.33, .25, .17))
def bishop_(p): x, y = .98, 1.72; p.path([(x, y + .15), (x, y + .30)], GOLD, .014, False); p.inked([(x - .07, y), (x - .06, y + .13), (x, y + .18), (x + .06, y + .13), (x + .07, y)], GOLD, .010); flame(p, x, y + .02, .12, .07, 2); flame(p, 2.6, 2.2, .5, .26, 8); p.path([(2.6, 1.2), (2.6, 2.25)], BROWN, .05, False)
def physician(p): hall(p, (.055, .16, .15), 1.35); [p.inked([(.3 + .42 * i, 2.45), (.26 + .42 * i, 2.62), (.33 + .42 * i, 2.74), (.33 + .42 * i, 2.86), (.45 + .42 * i, 2.86), (.45 + .42 * i, 2.74), (.52 + .42 * i, 2.62), (.48 + .42 * i, 2.45)], (GOLD, LAPIS, ROSE, WHITE, RED, TURQ)[i], .012) for i in range(6)]; p.path([(.1, 2.42), (2.7, 2.42)], BROWN, .07, False)
def fallen(p): hills(p, 1.35, 6, (.42, .30, .16), cols=(PLUM, LILAC, mul(ROSE, .7), SAND)); [p.path([(x, .9 + .1 * i), (x + .22, 1.75 + .1 * i)], BROWN, .022, False) or p.inked([(x + .22, 1.75 + .1 * i), (x + .20, 1.9 + .1 * i), (x + .27, 1.95 + .1 * i), (x + .27, 1.75 + .1 * i)], STEEL, .008, False) for i, x in enumerate((.3, 1.2, 2.3))]; [p.path([(x - .13, y + .05), (x, y), (x + .13, y + .06)], INK, .026) for x, y in ((.6, 2.7), (.95, 2.85), (1.5, 2.6))]
def cook(p):
    hall(p, (.16, .03, .035), 1.05)
    for q in (-1, 1): x = 1.96; D.serpent(p, [(x + q * .10, 2.10), (x + q * .36, 2.24), (x + q * .26, 2.50), (x + q * .52, 2.68), (x + q * .42, 2.92)], .085, (.035, .12, .06), q)
def cook_(p): p.inked([(.95, .98), (.95, 1.06), (1.92, 1.06), (1.92, .98)], BROWN, .014, False); [p.path([(x, .3), (x, 1.0)], BROWN, .07, False) for x in (1.05, 1.82)]; p.inked([(1.10, 1.07), (1.18, 1.20), (1.70, 1.20), (1.78, 1.07)], GOLD, .012); [p.disc(1.25 + .09 * i, 1.24, .055, (RED, ORANGE, LEAF)[i % 3]) for i in range(5)]
def scribe(p): hall(p, (.26, .17, .07), 1.05, c2=(.42, .28, .11)); seat(p, 2.02, .40, .98, .24, BROWN, RED)
def scribe_(p): p.inked([(1.10, .66), (1.10, .76), (2.05, .76), (2.05, .66)], BROWN, .012, False); [p.path([(x, .3), (x, .68)], BROWN, .06, False) for x in (1.2, 1.95)]; p.inked([(1.2, .77), (1.18, .84), (1.86, .86), (1.9, .78)], WHITE, .010, False); [p.path([(1.27, .79 + k * .02), (1.8, .80 + k * .02)], INK, .006, False) for k in range(3)]; p.inked([(1.25, .76), (1.15, .5), (1.12, .22), (1.45, .20), (1.48, .5), (1.5, .76)], WHITE, .010, False); [p.path([(1.2, .7 - k * .055), (1.43, .7 - k * .055)], INK, .008, False) for k in range(8)]; p.disc(1.95, .82, .045, INK)
def smith(p): p.box(0, 2.8, 0, 3.4, (.075, .045, .035)); bricks(p, 1.75, 2.9, .7, 2.9, mul(BR, .55)); arch(p, 2.35, .85, .35, 1.1, (.30, .06, .01)); flame(p, 2.35, .9, .85, .5, 3); tiles(p, .8, (.16, .11, .08), (.21, .15, .10)); [p.path([(.2 + .24 * i, 3.1), (.2 + .24 * i, 2.35)], STEEL, .035, False) or p.path([(.13 + .24 * i, 2.52), (.27 + .24 * i, 2.52)], GOLD, .03, False) for i in range(5)]; p.path([(.05, 3.05), (1.45, 3.05)], BROWN, .06, False)
def smith_(p): x, y = 1.30, .30; p.inked([(x - .16, y), (x - .12, y + .36), (x + .12, y + .36), (x + .16, y)], BROWN, .013, False); p.inked([(x - .42, y + .62), (x - .20, y + .50), (x - .12, y + .36), (x + .14, y + .36), (x + .18, y + .50), (x + .30, y + .62)], GREY, .013, False); p.path([(x - .25, y + .65), (x + .24, y + .66)], ORANGE, .035, False); [p.path([(x + np.cos(a) * .08, y + .68 + np.sin(a) * .06), (x + np.cos(a) * .30, y + .68 + np.sin(a) * .26)], PALE, .009, False) for a in np.linspace(.3, 2.9, 9)]
def hillmen(p): clouds(p, WHITE, 3); [p.inked([(x - 1.2, .8), (x - .5, h * .74), (x, h), (x + .45, h * .72), (x + 1.2, .8)], c, .014) or p.inked([(x - .33, h * .84), (x, h), (x + .30, h * .83), (x + .14, h * .78), (x - .02, h * .85), (x - .17, h * .77)], WHITE, .010) for x, h, c in ((.5, 2.9, (.26, .28, .42)), (2.3, 3.0, (.30, .30, .46)), (1.4, 2.6, (.36, .32, .48)))]; field(p, 1.15, (.20, .29, .11), 4); [cypress(p, x, .95, .85) for x in (.12, 2.68)]
def grave(p): p.box(0, 2.8, 0, 3.4, (.06, .035, .03)); bricks(p, -.1, 2.9, .75, 3.4, (.13, .080, .055), .16); arch(p, 1.95, .7, .72, 2.1, (.035, .02, .02)); [p.path([(1.95 + np.cos(a) * .80, 1.75 + np.sin(a) * 1.13), (1.95 + np.cos(a) * .88, 1.75 + np.sin(a) * 1.22)], GOLD, .03, False) for a in np.linspace(.05, 3.09, 21)]; p.box(0, 2.8, 0, .72, (.20, .13, .08)); p.shape([(0, 3.4), (.7, 3.4), (1.35, .4), (-.0, .4)], (.36, .24, .11), False); [p.disc(x, y, .035, GOLD) or p.disc(x, y, .02, mul(GOLD, .4)) for x, y in ((1.3, .52), (1.42, .45), (2.45, .55), (2.55, .48), (2.35, .46))]; seat(p, 1.92, .72, 1.00, .52, STONE, STONE); seat(p, 1.92, 1.06, 1.42, .30, STONE, RED)
def naphtha(p): p.box(0, 2.8, 0, 3.4, (.13, .045, .03)); clouds(p, (.30, .12, .06), 3); rocks(p, 1.35, ((.12, .06, .07), (.18, .08, .07), (.10, .07, .09)), .45, 9, 8); field(p, 1.25, (.11, .075, .045), 3, (BROWN, GREY, PLUM)); p.inked([(.3, .95), (1.1, 1.1), (2.3, 1.05), (2.6, .92), (1.9, .84), (.8, .84)], (.008, .008, .012), .012); [flame(p, x, y, h, h * .45, i) for i, (x, y, h) in enumerate(((.25, 1.2, .6), (2.62, 1.2, .75), (1.4, 1.1, .4)))]; seat(p, 2.14, .84, 1.14, .24, BROWN, BR)
def naphtha_(p): [p.inked([(x - .11, .20), (x - .15, .38), (x - .06, .55), (x - .06, .62), (x + .06, .62), (x + .06, .55), (x + .15, .38), (x + .11, .20)], c, .012) or p.path([(x - .07, .60), (x + .07, .60)], BROWN, .04, False) for x, c in ((1.15, BR), (1.46, B2), (1.30, ORANGE))]
def plague(p):
    p.box(0, 2.8, 0, 3.4, (.36, .30, .17)); [bricks(p, x0, x1, .85, h, c, .13) for x0, x1, h, c in ((-.1, .95, 2.75, BR), (.95, 1.85, 2.35, B2), (1.85, 2.9, 2.9, BR))]; [arch(p, x, .85, .24, 1.15, (.16, .07, .04)) for x in (.45, 1.4, 2.38)]; tiles(p, .88, (.42, .33, .20), (.47, .38, .24))
    for x in (.45, 1.4, 2.38): p.disc(x, 1.38, .075, RED); [p.path([(x + np.cos(a) * .05, 1.38 + np.sin(a) * .05), (x + np.cos(a) * .165, 1.40 + np.sin(a) * .165)], RED, .032, False) for a in (.55, 1.15, 1.55, 1.95, 2.75)]
def queen(p):
    hall(p, (.035, .06, .17), .95, ((.36, .05, .04), (.48, .10, .06))); x = 1.62; p.inked([(x - .62, .85), (x - .62, 1.05), (x + .62, 1.05), (x + .62, .85)], GOLD, .014, False); p.inked([(x - .48, 1.05), (x - .48, 1.22), (x + .48, 1.22), (x + .48, 1.05)], mul(GOLD, .7), .014, False); arch(p, x, 1.2, .56, 1.75, GOLD); arch(p, x, 1.2, .49, 1.62, PLUM)
    p.inked([(x - .30, 1.2), (x - .24, 1.70), (x - .11, 1.88), (x + .11, 1.88), (x + .24, 1.70), (x + .30, 1.2)], RED, .014); [p.disc(x + a, b, .028, GOLD) for a, b in ((-.12, 1.4), (.12, 1.4), (0, 1.53), (-.1, 1.68), (.1, 1.68))]; p.inked([(x - .15, 1.80), (x - .16, 2.06), (x, 2.20), (x + .16, 2.06), (x + .15, 1.80), (x, 1.74)], (.70, .50, .42), .012); D.head(p, x, 2.02, .105, None, 'crown')
    p.path([(x - .15, 2.06), (x - .20, 1.72)], INK, .045); p.path([(x + .15, 2.06), (x + .20, 1.72)], INK, .045)
    for q in (-1, 1): p.inked([(x + q * .56, 2.95), (x + q * .50, 2.2), (x + q * .60, 1.6), (x + q * .52, 1.2), (x + q * .80, 1.2), (x + q * .84, 2.95)], RED, .013); p.path([(x + q * .54, 1.75), (x + q * .84, 1.72)], GOLD, .05, False)
def queen_(p): p.inked([(1.02, .80), (.98, .90), (2.02, .90), (1.98, .80)], BROWN, .013, False); [p.path([(a, .25), (a, .8)], BROWN, .06, False) for a in (1.1, 1.9)]; [p.path([(1.10 + .3 * i, .93), (1.17 + .3 * i, 1.0), (1.25 + .3 * i, 1.0), (1.32 + .3 * i, .93)], (STONE, B2, STONE)[i], .035) for i in range(3)]
def boy(p): hills(p, 1.35, 12, (.30, .32, .13)); p.path([(-.1, .55), (1.0, .75), (1.7, 1.05), (2.9, 1.2)], SAND, .16); [p.path([(2.2 + .13 * i, 1.35), (2.2 + .13 * i, 1.60)], INK, .012, False) or p.disc(2.2 + .13 * i, 1.38, .035, (RED, INK, BROWN)[i]) for i in range(3)]; blossom(p, .28, .9, 1.55, ROSE, 5)
def envoy(p): hall(p, (.20, .03, .05), .95, ((.05, .09, .22), (.10, .17, .32))); [p.path([(x, .95), (x, 3.4)], GOLD, .14, False) or p.path([(x, .95), (x, 3.4)], (.70, .62, .46), .10, False) for x in (.22, 2.58)]
def mahout(p): hills(p, 1.2, 14, (.38, .34, .13)); bricks(p, 1.75, 2.9, .9, 1.75, B2); p.inked([(1.6, 1.7), (2.0, 2.25), (2.95, 2.25), (2.95, 1.7)], (.52, .36, .11), .014, False)
def monk(p): hills(p, 1.35, 15, (.44, .34, .16), amp=.55, cols=(SAND, ROSE, (.55, .36, .18), LILAC)); p.path([(-.1, .4), (.9, .62), (1.8, .95), (2.9, 1.15)], PALE, .15); D.halo(p, 1.74, 2.42, .26)
def home(p): hills(p, 1.3, 16, (.24, .33, .11)); bricks(p, .75, 2.05, .95, 2.35, B2); arch(p, 1.4, .95, .30, 1.0); [arch(p, x, 1.65, .09, .38, BROWN) for x in (.93, 1.87)]; p.path([(.75, 2.35), (2.05, 2.35)], TURQ, .07, False); blossom(p, .30, .9, 1.7, ROSE, 3); blossom(p, 2.52, .9, 1.6, WHITE, 4)
def stand(p):
    p.box(0, 2.8, 0, 3.4, night); stars(p, 90, 2.3); bricks(p, -.1, 1.5, .85, 2.7, BR); p.inked([(-.2, 2.65), (.7, 3.2), (1.65, 2.65)], BROWN, .014, False); arch(p, .95, .85, .34, 1.35, (.42, .20, .04)); p.box(0, 2.8, 0, .88, (.62, .62, .64)); p.path([(0, .88), (2.8, .88)], INK, .012, False); r = np.random.default_rng(2)
    X, Y = .28, 1.55; [p.path([(X, Y), (X + np.cos(a) * .52, Y + np.sin(a) * .52)], BROWN, .05, False) for a in np.arange(8) * .785]; [p.path([(X + np.cos(a) * R, Y + np.sin(a) * R), (X + np.cos(a + .4) * R, Y + np.sin(a + .4) * R)], (.28, .13, .05), .06, False) for a in np.arange(16) * .3927 for R in (.33, .52)]; [p.disc(r.uniform(0, 2.8), r.uniform(.2, 3.3), .012, WHITE) for _ in range(160)]
def terms(p): hills(p, 1.35, 17, (.24, .34, .11)); cypress(p, .2, .95, 1.75); cypress(p, 2.62, .95, 1.75); p.path([(1.4, .8), (1.4, 2.75)], BROWN, .045, False); p.inked([(1.4, 2.75), (1.95, 2.68), (1.88, 2.42), (2.02, 2.18), (1.4, 2.25)], WHITE, .012)
def east(p): clouds(p, WHITE, 2); [p.inked([(x - 1.1, .9), (x - .4, h * .76), (x, h), (x + .5, h * .72), (x + 1.2, .9)], c, .014) or p.inked([(x - .30, h * .86), (x, h), (x + .32, h * .83), (x + .12, h * .80), (x - .04, h * .87), (x - .15, h * .80)], WHITE, .010) for x, h, c in ((.3, 2.7, (.30, .26, .44)), (2.5, 3.05, (.22, .28, .42)), (1.45, 2.45, (.40, .32, .46)))]; rocks(p, 1.0, (LILAC, ROSE, SAND, TURQ), .3, 18, 9); field(p, .92, (.45, .35, .17), 9); D.halo(p, 1.45, 2.95, .20)
# ------------------------------------------------------------------ the dreams: older, stranger, more gold
def spots(f, al, c, n=130, seed=3, r=(5, 13)):
    im = Image.fromarray((f * 255).astype('u1')); d = ImageDraw.Draw(im); g = np.random.default_rng(seed); ys, xs = np.nonzero(al > .9); t = tuple(int(255 * v ** (1 / 2.2)) for v in c)
    for i in g.integers(0, len(ys), n): q = g.uniform(*r); d.ellipse([xs[i] - q, ys[i] - q * .85, xs[i] + q, ys[i] + q * .85], fill=t)
    o = np.asarray(im, 'f4') / 255; k = (al > .5)[..., None]; dark = f.mean(-1, keepdims=True) < .30; return np.where(k & ~dark, o, f)
def tiger(f, al):
    """Stripes wherever the cloth is orange: thick, broken, following a slow wave."""
    h, w = al.shape; y, x = np.mgrid[:h, :w] / 1000.; t = lambda q: np.asarray(Image.fromarray(q[:512, :512].astype('f4')).resize((w, h), Image.BICUBIC)); a, b = t(nz(512, 7, 3, 3)), t(nz(512, 26, 5, 3)); k = np.sin(y * 74 + a * 3.2 + np.sin(x * 11) * 1.3) + b * .55; hue = (f[..., 0] > f[..., 2] * 2.0) & (f[..., 0] - f[..., 1] > .16) & (f[..., 1] > f[..., 2] * 1.25) & (f[..., 0] > .55); import scipy.ndimage as nd; hue = nd.binary_opening(nd.binary_closing(hue, iterations=4), iterations=9); m = (np.clip((k - .62) * 6, 0, 1) * nd.gaussian_filter(hue.astype('f4'), 1.5))[..., None]; return f * (1 - m) + np.array([.13, .07, .06]) * m
CLAW = PALE
def lion(p, x, y, s, f=1, c=(.66, .40, .13), mane=(.42, .15, .035)):
    q = lambda P: [(x + a * s * f, y + b * s) for a, b in P]; dk = mul(c, .62)
    for P in ([(-.62, .62), (-.78, .34), (-.60, .16), (-.66, .02), (-.46, .0), (-.44, .16), (-.50, .34), (-.30, .52)], [(.42, .56), (.56, .30), (.72, .14), (.86, .10), (.86, .0), (.64, .01), (.42, .22), (.26, .46)]): p.inked(q(P), dk, .012)
    p.path(q([(-.70, .66), (-1.02, .62), (-1.12, .92), (-.92, 1.10)]), INK, .058 * s); p.path(q([(-.70, .66), (-1.02, .62), (-1.12, .92), (-.92, 1.10)]), c, .036 * s); p.inked(q([(-.96, 1.05), (-.98, 1.22), (-.80, 1.24), (-.82, 1.08)]), mane, .010)
    p.inked(q([(-.74, .70), (-.62, .86), (-.30, .82), (.08, .80), (.40, .96), (.62, .84), (.60, .55), (.36, .38), (.0, .42), (-.34, .36), (-.56, .34), (-.74, .48)]), c, .014)
    for P in ([(-.72, .60), (-.62, .30), (-.42, .20), (-.46, .03), (-.22, .0), (-.24, .20), (-.34, .34), (-.36, .60)], [(.26, .60), (.26, .34), (.18, .18), (.14, .03), (.38, .0), (.38, .20), (.46, .36), (.56, .62)]): p.inked(q(P), c, .012)
    for a, b in ((-.42, .03), (-.34, .03), (.18, .03), (.26, .03), (.70, .03), (.78, .04)): p.path(q([(a, b), (a + .02, b + .06)]), INK, .008)
    p.inked(q([(.16, .78), (.22, 1.10), (.42, 1.30), (.70, 1.34), (.90, 1.18), (.94, .92), (.86, .70), (.70, .52), (.48, .44), (.26, .54)]), mane, .014)
    for a in np.linspace(.2, 5.6, 17): p.path(q([(.58 + np.cos(a) * .24, .90 + np.sin(a) * .26), (.58 + np.cos(a + .2) * .34, .90 + np.sin(a + .2) * .38)]), mul(mane, 1.9), .018 * s)
    p.inked(q([(.50, 1.10), (.62, 1.18), (.78, 1.12), (.88, .98), (1.02, .88), (1.02, .76), (.88, .72), (.72, .68), (.54, .76), (.46, .92)]), mul(c, 1.25), .012); p.inked(q([(.50, 1.08), (.44, 1.18), (.54, 1.22), (.60, 1.13)]), c, .010)
    p.inked(q([(.94, .92), (1.03, .90), (1.02, .83), (.95, .84)]), INK, .004); p.path(q([(1.00, .82), (.92, .76), (.80, .78)]), INK, .016 * s); p.disc(*q([(.78, .98)])[0], .038 * s, WHITE); p.disc(*q([(.79, .98)])[0], .020 * s, INK); p.path(q([(.70, 1.04), (.78, 1.05), (.85, 1.00)]), INK, .018 * s); [p.path(q([(.93, .82 - k * .015), (.84, .84 - k * .035)]), INK, .005) for k in range(3)]
def boar(p, x, y, s, f=1, c=(.17, .115, .095)):
    q = lambda P: [(x + a * s * f, y + b * s) for a, b in P]; dk = mul(c, .6)
    for P in ([(-.66, .58), (-.92, .34), (-1.02, .10), (-1.16, .06), (-1.06, .0), (-.92, .02), (-.74, .24), (-.44, .44)], [(.30, .50), (.58, .28), (.78, .24), (.92, .16), (.88, .08), (.70, .13), (.46, .16), (.18, .38)]): p.inked(q(P), dk, .012)
    [p.path(q([(-.74 + .062 * i, .80 + .24 * np.sin(min(1, i / 15) * 1.75)), (-.84 + .062 * i, .98 + .28 * np.sin(min(1, i / 15) * 1.75))]), INK, .024 * s) for i in range(23)]
    p.inked(q([(-.82, .66), (-.72, .86), (-.40, 1.00), (.0, 1.10), (.36, 1.10), (.62, .98), (.82, .84), (1.04, .70), (1.24, .60), (1.28, .50), (1.20, .43), (.98, .46), (.76, .42), (.54, .36), (.24, .34), (-.10, .33), (-.44, .36), (-.70, .46)]), c, .015)
    for P in ([(-.74, .62), (-.70, .34), (-.60, .16), (-.72, .04), (-.54, .0), (-.44, .16), (-.46, .32), (-.34, .56)], [(.20, .56), (.22, .32), (.34, .16), (.28, .02), (.44, .0), (.50, .18), (.44, .34), (.52, .58)]): p.inked(q(P), c, .012)
    for a, b in ((-.5, .72), (-.36, .62), (-.2, .76), (-.05, .60), (.1, .78), (.24, .62), (.4, .80), (-.62, .60), (-.28, .88), (.02, .94), (.3, .95)): p.path(q([(a, b), (a - .10, b - .05)]), mul(c, 2.2), .012)
    p.inked(q([(.50, .98), (.44, 1.18), (.56, 1.22), (.66, .98)]), mul(c, 1.4), .011); p.disc(*q([(.84, .72)])[0], .034 * s, WHITE); p.disc(*q([(.85, .72)])[0], .019 * s, RED); p.path(q([(.76, .80), (.86, .80), (.93, .73)]), INK, .020 * s); p.inked(q([(1.20, .62), (1.30, .58), (1.29, .46), (1.21, .46)]), (.55, .25, .20), .009); p.disc(*q([(1.26, .54)])[0], .014 * s, INK); p.path(q([(1.18, .45), (1.02, .50), (.86, .48)]), INK, .015 * s); p.inked(q([(1.00, .48), (1.06, .60), (1.14, .70), (1.12, .58), (1.10, .48)]), WHITE, .008); p.inked(q([(.90, .47), (.93, .57), (1.00, .63), (.99, .54), (.98, .47)]), WHITE, .008)
    r = np.random.default_rng(6); [p.path(q([(a, b), (a - .055, b - .030)]), mul(c, k), .007) for a, b, k in ((r.uniform(-.70, .72), r.uniform(.42, .90), r.choice([1.8, .55])) for _ in range(260)) if b < .88 - .5 * max(0, a - .35) and b < .86 + .1 * a + .1]; [p.path(q([(a, .055), (a + .13, .050)]), INK, .034 * s) for a in (-.69, .30)]
    p.path(q([(-.80, .74), (-.96, .80), (-.94, .66), (-1.06, .64)]), INK, .030 * s)
def demon(p, x, y, s, f=1, c=(.075, .16, .33)):
    q = lambda P: [(x + a * s * f, y + b * s) for a, b in P]; dk = mul(c, .62)
    p.path(q([(-.70, .82), (-1.08, .74), (-1.16, 1.08), (-.92, 1.30)]), INK, .115 * s); p.path(q([(-.70, .82), (-1.08, .74), (-1.16, 1.08), (-.92, 1.30)]), RED, .085 * s); p.inked(q([(-.98, 1.26), (-1.00, 1.48), (-.78, 1.42), (-.80, 1.22)]), ORANGE, .010)
    for P in ([(-.60, .62), (-.86, .36), (-.80, .10), (-.96, .02), (-.70, -.02), (-.62, .12), (-.60, .34), (-.32, .50)], [(.36, .62), (.64, .44), (.84, .20), (1.02, .14), (.98, .02), (.74, .06), (.46, .26), (.22, .44)]): p.inked(q(P), dk, .013)
    p.inked(q([(-.80, .78), (-.62, .98), (-.26, .92), (.12, .90), (.46, 1.02), (.66, .90), (.62, .56), (.32, .38), (-.02, .42), (-.40, .36), (-.72, .50)]), c, .015)
    for P in ([(-.74, .68), (-.66, .36), (-.46, .20), (-.56, .04), (-.24, .0), (-.24, .22), (-.32, .38), (-.34, .64)], [(.18, .64), (.20, .36), (.12, .18), (.06, .03), (.40, .0), (.38, .22), (.46, .38), (.54, .66)]): p.inked(q(P), c, .013)
    [p.path(q([(a - .13, .15), (a + .13, .15)]), GOLD, .05 * s, False) for a in (-.38, .25)]; [p.path(q([(a, .02), (a + .05, -.05)]), CLAW, .024) for a in (-.52, -.42, -.32, .10, .20, .32, .92)]; g = np.random.default_rng(4); [p.disc(*q([(g.uniform(-.62, .46), g.uniform(.50, .84))])[0], g.uniform(.018, .042) * s, (GOLD, WHITE, mul(c, 1.9))[int(g.integers(3))]) for _ in range(34)]
    p.inked(q([(.42, .90), (.48, 1.20), (.66, 1.36), (.92, 1.36), (1.12, 1.20), (1.20, 1.00), (1.14, .80), (.94, .66), (.70, .64), (.50, .72)]), mul(c, 1.25), .015)
    for a in (.62, .90): p.inked(q([(a - .05, 1.32), (a - .13, 1.52), (a + .0, 1.72), (a + .16, 1.76), (a + .04, 1.62), (a + .02, 1.50), (a + .07, 1.34)]), PALE, .011); p.path(q([(a - .05, 1.46), (a + .02, 1.47)]), INK, .010); p.path(q([(a - .03, 1.56), (a + .05, 1.55)]), INK, .010)
    p.inked(q([(.44, 1.06), (.26, 1.16), (.30, .98), (.46, .92)]), c, .011); [p.disc(*q([(a, 1.13)])[0], r * s, k) for a in (.80, 1.03) for r, k in ((.088, INK), (.076, WHITE), (.050, ORANGE), (.026, INK))]; p.path(q([(.70, 1.24), (.82, 1.27), (.92, 1.20)]), INK, .030 * s); p.path(q([(.96, 1.21), (1.05, 1.26), (1.13, 1.20)]), INK, .030 * s)
    p.inked(q([(.66, .88), (.80, .94), (1.00, .95), (1.16, .92), (1.08, .78), (.92, .72), (.74, .76)]), (.30, .02, .02), .011); [p.shape(q([(a, .935), (a + .035, .84), (a + .07, .94)]), WHITE, False) for a in (.76, .86, .97, 1.07)]; [p.shape(q([(a, .755), (a + .03, .85), (a + .07, .755)]), WHITE, False) for a in (.82, .95)]
def bend(P, n=70): from art import spline; return spline(np.asarray(P, float), np.ones(len(P)), max(2, n // (len(P) - 1)))[0]
def ribbon(p, P, w, c, line=INK, lw=.011):
    """A tapering band along a curve; w is a function of 0 to 1."""
    P = bend(P); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; n = np.stack([-d[:, 1], d[:, 0]], 1); t = np.linspace(0, 1, len(P)); W = np.array([w(k) for k in t])[:, None]; Q = np.concatenate([P + n * W, (P - n * W)[::-1]]); p.shape(Q, c, False, line, lw); return P, d, n, W, t
def plume(p, P, w, c, eye=None):
    """A tail feather: a soft band of barbs either side of the shaft, and an eye at the end."""
    X, d, n, W, t = ribbon(p, P, lambda k: w * (.30 + .70 * np.sin(np.pi * min(1, k * .62 + .14)) ** .8), mul(c, .62)); r = np.random.default_rng(int(w * 1e4) + len(P))
    for i in range(1, len(X) - 1):
        for u in (0, .5):
            x = X[i] * (1 - u) + X[i + 1] * u
            for q in (-1, 1): e = x + n[i] * q * W[i, 0] * r.uniform(1.0, 1.28) + d[i] * w * .75; p.path([tuple(x), tuple(e)], mul(c, (1.0, 1.45, 1.9)[(i + (u > 0)) % 3]), .0085, False)
    p.path([tuple(v) for v in X[::3]], PALE, .010)
    if eye: e = X[-1]; [p.disc(e[0], e[1], w * k, col) for k, col in ((1.75, INK), (1.62, c), (1.25, GOLD), (.92, eye), (.45, INK))]; p.disc(e[0] - w * .2, e[1] + w * .2, w * .14, PALE)
def quill(p, x, y, a, L, w, c, tip=None):
    """A wing feather, narrow at the root and pointed."""
    ca, sa = np.cos(a), np.sin(a); q = lambda u, v: (x + ca * u * L - sa * v * w, y + sa * u * L + ca * v * w); O = [q(0, .25), q(.25, .72), (q(.6, 1.0)), q(.86, .72), q(1, .05), q(.90, -.45), q(.6, -.66), q(.25, -.5), q(0, -.25)]; p.shape(O, c, True, INK, .010)
    if tip: p.shape([q(.70, .92), q(.86, .68), q(.985, .05), q(.90, -.42), q(.70, -.58), q(.76, .1)], tip, True)
    for u in np.arange(.14, .92, .045): p.path([q(u, 0), q(min(.97, u + .07), .72 if u < .75 else .40)], mul(c, .62), .0055, False); p.path([q(u, 0), q(min(.97, u + .07), -.44 if u < .75 else -.26)], mul(c, .62), .0055, False)
    p.path([q(.0, 0), q(.95, .0)], PALE, .009, False)
def bird(p):
    """The Simurgh coming down through cloud, tail and all."""
    for P, w, c, e in (([(1.52, 1.72), (1.02, 1.62), (.62, 1.22), (.60, .82), (.24, .62)], .062, LEAF, RED), ([(1.55, 1.66), (1.14, 1.42), (.96, .98), (1.08, .60), (.70, .30)], .070, RED, TURQ), ([(1.60, 1.62), (1.40, 1.20), (1.50, .78), (1.34, .46), (1.42, .20)], .074, TURQ, RED), ([(1.66, 1.66), (1.74, 1.22), (2.04, .92), (1.96, .56), (2.18, .32)], .070, ORANGE, LAPIS), ([(1.70, 1.72), (2.06, 1.46), (2.42, 1.28), (2.40, .92), (2.60, .70)], .060, ROSE, LEAF), ([(1.50, 1.78), (.98, 1.88), (.52, 1.66), (.36, 1.34), (.12, 1.22)], .052, LILAC, GOLD)): plume(p, P, w, c, e)
    def wing(sx, sy, a0, a1, L, n, far):
        k = .72 if far else 1.; T = np.linspace(0, 1, n)
        for t in T: a = a0 + (a1 - a0) * t; quill(p, sx + np.cos(a1) * .30 * t, sy + np.sin(a1) * .30 * t, a, L * (.78 + .30 * np.sin(np.pi * (.25 + .6 * t))), .088, mul((RED, ORANGE, GOLD)[int(t * 2.99)], k), mul(PALE, k))
        for t in np.linspace(0, 1, n - 2): a = a0 + (a1 - a0) * t; quill(p, sx + np.cos(a1) * .26 * t, sy + np.sin(a1) * .26 * t, a, L * .62, .080, mul(TURQ, k), mul(GOLD, k))
        for t in np.linspace(0, 1, n - 3): a = a0 + (a1 - a0) * t; quill(p, sx + np.cos(a1) * .22 * t, sy + np.sin(a1) * .22 * t, a, L * .38, .074, mul(ROSE, k), mul(PALE, k))
    wing(1.72, 2.06, .12, 1.30, 1.28, 11, True)
    for x, y in ((1.50, 1.62), (1.72, 1.64)): p.path([(x, y + .12), (x - .06, y - .12), (x + .06, y - .26)], INK, .058); p.path([(x, y + .12), (x - .06, y - .12), (x + .06, y - .26)], GOLD, .036); [p.path([(x + .06, y - .26), (x + .06 + dx, y - .36)], INK, .026, False) for dx in (-.09, .0, .09)]
    B = [(1.86, 2.36), (1.66, 2.42), (1.44, 2.28), (1.32, 2.02), (1.34, 1.78), (1.48, 1.60), (1.68, 1.62), (1.84, 1.80), (1.94, 2.06)]; p.inked(B, (.62, .20, .035), .016)
    for j in range(8):
        for i in range(-4, 5):
            x, y = 1.63 + i * .072 + (j % 2) * .036, 1.68 + j * .082
            if ((x - 1.63) / .25) ** 2 + ((y - 2.0) / .33) ** 2 < 1: p.path([(x - .034, y + .034), (x, y - .016), (x + .034, y + .034)], (PALE, GOLD)[j % 2], .011)
    ribbon(p, [(1.72, 2.26), (1.98, 2.44), (2.02, 2.68), (1.90, 2.86), (1.98, 3.04), (2.14, 3.10)], lambda k: .150 - .072 * k, TURQ, INK, .015); X = bend([(1.72, 2.26), (1.98, 2.44), (2.02, 2.68), (1.90, 2.86), (1.98, 3.04), (2.14, 3.10)])
    for i in range(4, len(X) - 6, 5): d = X[i + 1] - X[i]; d = d / np.linalg.norm(d); m = np.array([-d[1], d[0]]); w = .12 - .055 * i / len(X); p.path([tuple(X[i] + m * w), tuple(X[i] - d * .035), tuple(X[i] - m * w)], (PALE, mul(TURQ, .5))[i % 2], .012)
    wing(1.52, 2.10, 3.02, 1.86, 1.42, 12, False)
    for P, c in (([(2.10, 3.16), (1.96, 3.34), (1.76, 3.38)], .5), ([(2.13, 3.18), (2.04, 3.42), (1.88, 3.54)], 1), ([(2.17, 3.19), (2.16, 3.44), (2.06, 3.62)], 0)): ribbon(p, P, lambda k: .012 + .030 * k * (1.6 - k), (RED, ORANGE, GOLD)[int(c * 2)], INK, .008)
    p.inked([(1.99, 3.02), (2.00, 3.16), (2.12, 3.24), (2.26, 3.20), (2.32, 3.09), (2.24, 2.99), (2.10, 2.95)], ORANGE, .013); p.inked([(2.27, 3.19), (2.42, 3.17), (2.54, 3.05), (2.55, 2.92), (2.47, 3.00), (2.38, 3.04), (2.28, 3.04)], GOLD, .011); p.path([(2.28, 3.09), (2.40, 3.09), (2.49, 3.04)], INK, .009); p.inked([(2.10, 2.96), (2.12, 2.84), (2.19, 2.80), (2.20, 2.92), (2.18, 2.98)], RED, .008)
    p.disc(2.18, 3.12, .036, WHITE); p.disc(2.19, 3.12, .021, INK); p.path([(2.08, 3.18), (2.17, 3.185), (2.25, 3.15)], INK, .015)
dsky = lambda c: Sheet(c, 2.8, 3.696)
def lrostam(p): clouds(p, WHITE, 3); rocks(p, 1.45, (LILAC, ROSE, TURQ, SAND), .5, 3, 9); field(p, 1.2, (.20, .32, .10), 4); blossom(p, .42, 1.0, 2.3, WHITE, 2)
def lrakhsh(p): clouds(p, PALE, 3); rocks(p, 1.75, (TURQ, LILAC, SAND, ROSE), .5, 5, 9); field(p, 1.6, (.28, .36, .12), 6)
def lrakhsh_(p): lion(p, 1.15, .22, .92)
def lbabr(p): cloth(p, (.10, .30, .30), GOLD)
def lbabr_(p): r = np.random.default_rng(2); [(p.path([(x, y), (x + .22 * np.cos(a), y + .22 * np.sin(a))], BROWN, .022, False), p.path([(x, y), (x - .05 * np.cos(a), y - .05 * np.sin(a))], STEEL, .036, False), p.path([(x + .16 * np.cos(a), y + .16 * np.sin(a)), (x + .22 * np.cos(a), y + .22 * np.sin(a))], RED, .045, False)) for x, y, a in ((.35, .38, .5), (.62, .22, 2.6), (2.3, .30, .9), (2.52, .52, 2.2), (.25, 1.2, .3), (2.45, 1.5, 2.8), (.40, 2.3, -.4), (2.42, 2.55, 3.6))]
def lesfandiyar(p): clouds(p, WHITE, 3); rocks(p, 2.1, (SAND, ROSE, LILAC, TURQ), .45, 11, 9); field(p, 1.95, (.22, .32, .11), 12); D.halo(p, 1.42, 2.70, .40)
def lesfandiyar_(p):
    p.inked([(.10, 1.30), (.55, 1.72), (1.4, 1.80), (2.25, 1.72), (2.72, 1.30), (2.62, .35), (1.4, .10), (.18, .35)], (.03, .10, .27), .018)
    for y in (1.55, 1.34, 1.12, .90, .70, .50, .32): x = np.linspace(.42, 2.42, 15); p.path([(a, y + .022 * np.sin(a * 11 + y * 9)) for a in x], (PALE, (.10, .26, .50))[int(y * 50) % 2], .014)
    for x, y, f in ((.8, 1.02, 1), (1.95, .80, -1), (1.35, .58, 1)): p.inked([(x - .13, y), (x, y + .06), (x + .12, y), (x, y - .05)], GOLD, .008); p.shape([(x - f * .11, y), (x - f * .20, y + .06), (x - f * .19, y - .05)], ORANGE, False); p.disc(x + f * .07, y + .01, .010, INK)
def lkaveh(p):
    clouds(p, PALE, 2); rocks(p, 1.30, (LILAC, SAND, TURQ, ROSE), .4, 14, 9); field(p, 1.1, (.32, .26, .12), 15); p.path([(.55, .60), (.55, 3.62)], INK, .085, False); p.path([(.55, .60), (.55, 3.62)], BROWN, .060, False); p.inked([(.49, 3.52), (.55, 3.69), (.61, 3.52)], STEEL, .010, False)
    p.inked([(.58, 3.42), (1.2, 3.50), (1.9, 3.36), (2.5, 3.46), (2.42, 2.98), (2.52, 2.50), (1.9, 2.42), (1.2, 2.54), (.58, 2.44)], (.30, .15, .06), .018); p.path([(.68, 3.33), (1.2, 3.40), (1.9, 3.26), (2.40, 3.35), (2.33, 2.98), (2.41, 2.60), (1.9, 2.52), (1.2, 2.64), (.68, 2.54), (.68, 3.33)], GOLD, .026)
    [p.shape([(1.5 + np.cos(a) * .36, 2.95 + np.sin(a) * .36), (1.5 + np.cos(a + .5) * .11, 2.95 + np.sin(a + .5) * .11), (1.5 + np.cos(a - .5) * .11, 2.95 + np.sin(a - .5) * .11)], (RED, GOLD)[i % 2], False) for i, a in enumerate(np.arange(8) * .785)]; p.disc(1.5, 2.95, .11, LAPIS); p.disc(1.5, 2.95, .05, PALE); [p.path([(.58, y), (.95, y - .10), (1.35, y - .02)], c, .05) for y, c in ((2.36, RED), (2.27, GOLD), (2.18, PLUM))]
def lkaveh_(p): x, y = .98, .55; p.inked([(x - .16, y), (x - .12, y + .36), (x + .12, y + .36), (x + .16, y)], BROWN, .013, False); p.inked([(x - .42, y + .62), (x - .20, y + .50), (x - .12, y + .36), (x + .14, y + .36), (x + .18, y + .50), (x + .30, y + .62)], GREY, .013, False); [p.path([(x + np.cos(a) * .08, y + .66 + np.sin(a) * .06), (x + np.cos(a) * .30, y + .66 + np.sin(a) * .26)], PALE, .010, False) for a in np.linspace(.3, 2.9, 9)]
def larash(p): clouds(p, WHITE, 3); p.disc(.45, 3.1, .22, PALE); rocks(p, .9, (TURQ, ROSE, LILAC, SAND), .35, 17, 9); p.inked([(-.3, -.1), (.35, .62), (.85, 1.02), (1.4, 1.08), (1.95, .98), (2.5, .55), (3.1, -.1)], (.30, .28, .46), .018); p.inked([(.62, .84), (.85, 1.02), (1.4, 1.08), (1.95, .98), (2.18, .80), (1.9, .74), (1.65, .86), (1.4, .70), (1.12, .86), (.88, .72)], WHITE, .012)
def lsiyavash(p): p.box(0, 2.8, 0, 3.7, PLUM); [p.disc(*q, .012, GOLD) for q in np.random.default_rng(3).uniform((0, 1.6), (2.8, 3.7), (60, 2))]; [flame(p, x, .5, h, .62, i) for i, (x, h) in enumerate(((.15, 2.6), (.72, 3.0), (1.35, 2.7), (1.98, 3.05), (2.62, 2.7)))]
def lsiyavash_(p): [flame(p, x, -.06, h, .46, i + 9) for i, (x, h) in enumerate(((.05, 1.15), (.48, .80), (.95, 1.0), (1.42, .72), (1.88, 1.02), (2.35, .80), (2.76, 1.15)))]
def ltahmuras(p): clouds(p, PALE, 3); rocks(p, 1.05, (LILAC, SAND, TURQ, ROSE), .4, 25, 9); field(p, .85, (.33, .34, .12), 26); demon(p, 1.42, .62, 1.12)
def lfereydun(p): cloth(p, LAPIS, (.12, .20, .42)); D.halo(p, 1.4, 2.2, .95); field(p, .55, (.13, .20, .30), 3, (GOLD, PALE))
def lsohrab(p): clouds(p, WHITE, 3); rocks(p, 1.45, (LILAC, ROSE, TURQ, SAND), .42, 29, 9); field(p, 1.25, (.30, .36, .12), 30)
def lsohrab_(p): lion(p, .95, .18, .74)
def lzahhak(p):
    [p.path([(x, 0), (x + .05, 3.7)], (.10, .012, .020), .045, False) for x in np.arange(.1, 2.9, .28)]; p.inked([(.55, .30), (.50, 2.2), (.85, 2.95), (1.4, 3.35), (1.95, 2.95), (2.30, 2.2), (2.25, .30)], GOLD, .018); p.inked([(.70, .34), (.66, 2.15), (.95, 2.80), (1.4, 3.14), (1.85, 2.80), (2.14, 2.15), (2.10, .34)], (.34, .03, .035), .013); [p.disc(1.4 + np.cos(a) * .80, 2.18 + np.sin(a) * 1.02, .035, WHITE) for a in np.linspace(.0, 3.14, 17)]; p.inked([(.50, .28), (.50, .62), (2.30, .62), (2.30, .28)], mul(GOLD, .7), .015, False)
    for q in (-1, 1): D.serpent(p, [(1.4 + q * .17, 1.98), (1.4 + q * .50, 2.12), (1.4 + q * .46, 2.50), (1.4 + q * .82, 2.74), (1.4 + q * .66, 3.06)], .13, (.035, .13, .065), -q)
def lbahram(p): clouds(p, WHITE, 2); rocks(p, 1.75, (TURQ, ROSE, LILAC, SAND), .5, 21, 9); field(p, 1.45, (.24, .31, .10), 22); D.halo(p, 1.35, 1.75, .98); boar(p, 1.28, .62, 1.12)
def lsimurgh(p): clouds(p, GOLD, 3); rocks(p, .72, (ROSE, LILAC, TURQ, SAND), .45, 9, 10); field(p, .34, (.16, .26, .08), 10); bird(p)
LSKY = dict(rostam=GOLD, rakhsh=(.62, .38, .19), babr=(.05, .17, .17), esfandiyar=(.62, .42, .22), kaveh=(.55, .26, .12), arash=(.66, .46, .24), siyavash=PLUM, tahmuras=(.60, .32, .15), fereydun=LAPIS, sohrab=(.24, .42, .42), zahhak=(.055, .010, .016), bahram=(.70, .48, .18), simurgh=LAPIS)
SKY = dict(barn=INK, bishop=night, minstrel=night, cook=PLUM, boy=(.66, .44, .20), fallen=(.55, .28, .14), hillmen=(.50, .58, .60), monk=(.70, .50, .20), east=(.72, .50, .18), envoy=PLUM)
FACE = dict(levy=(.30, .22, .10), bully=(.14, .06, .055), daylamite=(.05, .16, .13), archer=(.34, .17, .05), hephthalite=(.17, .10, .18), roman=(.045, .075, .19), karin=(.30, .20, .06), mihran=(.26, .025, .035), guard=(.10, .025, .075), captain=(.015, .028, .085), hazarmard=(.22, .10, .03), mubariz=(.36, .25, .11), arab=(.05, .15, .17), emperor=(.13, .03, .14), turk=(.06, .13, .20), tarkhan=(.24, .05, .10), forager=(.10, .12, .20), bucellarius=(.07, .05, .20), scholarios=(.22, .16, .03), rebel=(.03, .10, .16), lancer=(.20, .06, .03), chobin=(.02, .09, .05), mahoe=(.17, .10, .22), rider=(.24, .20, .13), amir=(.02, .035, .03))
def worn(im, seed):
    a = np.asarray(im, 'f4') / 255; h, w = a.shape[:2]; t = lambda q: np.asarray(Image.fromarray(np.tile(q, (2, 2))[:1024 * h // w + 1, :1024].astype('f4')).resize((w, h), Image.BICUBIC)); f, k, u = t(nz(1024, 5, seed, 5)), t(nz(1024, 90, seed + 5, 3)), t(nz(1024, 36, seed + 7, 4)); a = a * (1 + .05 * f + .055 * k)[..., None]; rub = np.clip((u - .62) * 5, 0, 1)[..., None] * .30; return np.clip(a * (1 - rub) + np.array([.86, .76, .58]) * rub, 0, 1)
def save(p, name, w): h = int(w * D.H / D.W); im = p.im.resize((w, h), Image.LANCZOS); q = Image.fromarray((worn(im, len(name) * 3 + ord(name[-1])) * 255).astype('u1')); f = f'{M.OUT}/d_{name}.webp'; q.save(f, quality=84, method=6); print(name, q.size); return q
def make(src, name):
    k = name[2:]; G = globals()
    if name[:2] == 'l_':
        p = dsky(LSKY[k]); G['l' + k](p); b = f'{src}/{name}'
        if k not in ('bahram', 'simurgh'): f, al = paint(b); f = tiger(f, al) if k in ('rostam', 'babr') else spots(f, al, (.45, .06, .03)) if k == 'rakhsh' else f; p.put(f, al)
        if 'l' + k + '_' in G: G['l' + k + '_'](p)
        return save(p, k, 520)
    if name[:2] == 'f_':
        p = Sheet(FACE[k.rstrip('2345')], 2.8, 3.696); base = FACE[k.rstrip('2345')]; c = mul(base, 1.75); D.W, D.H = 2.8, 3.696; cloth(p, base, c); p.put(*paint(f'{src}/{name}')); return save(p, name, 420)
    p = Sheet(SKY.get(k, GOLD)); G[k](p); f, al = paint(f'{src}/{name}'); p.put(f, al)
    if k == 'boy':
        f, al = paint(f'{src}/e_boy2'); h, w = al.shape; s = .56; sm = lambda a: np.asarray(Image.fromarray((a * 255).clip(0, 255).astype('u1')).resize((int(w * s), int(h * s)), Image.LANCZOS), 'f4') / 255; F = np.zeros_like(f); A = np.zeros_like(al); a2, f2 = sm(al), sm(f); y0, x0 = int(h * .885) - int(h * s * .885), int(w * .50 - w * s * .5); y1 = min(h, y0 + a2.shape[0]); F[y0:y1, x0:x0 + a2.shape[1]] = f2[:y1 - y0]; A[y0:y1, x0:x0 + a2.shape[1]] = a2[:y1 - y0]; p.put(F, A)
    if k + '_' in G: G[k + '_'](p)
    return save(p, name, 760)
if __name__ == '__main__':
    import glob, os; src = sys.argv[1]; names = sys.argv[2:] or sorted(os.path.basename(f)[:-6] for f in glob.glob(src + '/*_n.png')) + ['l_bahram', 'l_simurgh']
    for n in names: n != 'e_boy2' and make(src, n)
