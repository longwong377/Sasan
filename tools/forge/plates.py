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
def letters(p): hills(p, 1.45, 3); bricks(p, -.1, .62, .9, 2.5, B2); arch(p, .25, .9, .22, 1.1); cypress(p, .85, 1.15, 1.3)
def letters_(p): [p.inked([(x, y), (x + .17, y + .05), (x + .19, y - .05), (x + .02, y - .10)], WHITE, .010, False) or p.disc(x + .10, y - .03, .025, RED) for x, y in ((.74, 1.52), (1.86, 1.5))]
def horse(p): hills(p, 1.35, 5, (.30, .34, .12)); [p.path([(0, y), (2.8, y)], BROWN, .05, False) for y in (.98, 1.2)]; [p.path([(x, .75), (x, 1.32)], BROWN, .07, False) for x in np.arange(.15, 2.8, .5)]
def barn(p):
    p.box(0, 2.8, 0, 3.4, (.075, .040, .025)); [p.path([(x, 1.0), (x, 3.4)], (.13, .068, .035), .12, False) for x in np.arange(.1, 2.9, .30)]; [p.path([(0, y), (2.8, y)], (.20, .10, .05), .11, False) for y in (2.05, 3.0)]; r = np.random.default_rng(1); p.box(0, 2.8, 0, 1.05, (.46, .30, .09))
    for _ in range(620): x, y, a = r.uniform(0, 2.8), r.uniform(.0, 1.12), r.uniform(-.5, .5); p.path([(x, y), (x + .13 * np.cos(a), y + .13 * np.sin(a))], ((.62, .43, .14), (.36, .22, .06), PALE)[int(r.integers(3))], .010, False)
    arch(p, .42, 1.02, .40, 1.75, night); p.disc(.52, 2.35, .10, PALE)
def well(p): hills(p, 1.35, 8, (.44, .33, .15), amp=.35); p.inked([(.55, .62), (.60, .95), (1.4, 1.02), (2.2, .95), (2.25, .62), (1.4, .52)], STONE, .014)
def well_(p): p.disc(1.22, .52, .52, INK, .185); p.disc(1.22, .53, .505, STONE, .17); p.disc(1.22, .55, .39, INK, .115); [p.path([(1.22 + np.cos(a) * .40, .54 + np.sin(a) * .125), (1.22 + np.cos(a) * .51, .52 + np.sin(a) * .17)], mul(STONE, .5), .008, False) for a in np.arange(18) * .349]; p.inked([(1.66, .40), (1.70, .68), (1.98, .68), (2.02, .40), (1.84, .36)], BROWN, .012); p.path([(1.70, .60), (1.98, .60)], GOLD, .025, False)
def minstrel(p): stars(p); rocks(p, 1.35, (mul(LILAC, .5), mul(TURQ, .45), mul(ROSE, .4)), .4, 4, 8); field(p, 1.25, (.085, .11, .055), 3)
def minstrel_(p):
    x, y = 1.55, 1.02; p.path([(x - .02, y), (x - .55, y + .30)], INK, .055, False); p.path([(x - .02, y), (x - .55, y + .30)], BROWN, .035, False); p.inked([(x - .10, y + .07), (x + .08, y + .11), (x + .26, y - .02), (x + .20, y - .20), (x, y - .20), (x - .12, y - .08)], (.45, .20, .06), .012); p.disc(x + .06, y - .05, .035, INK); [p.path([(x + .1, y - .1 + k * .015), (x - .55, y + .29 + k * .015)], PALE, .004, False) for k in (0, 1, 2)]
    p.disc(1.15, .28, .26, (.12, .06, .04), .08); [p.path([(1.15 - .2, .24 + k * .03), (1.15 + .2, .30 - k * .04)], BROWN, .06, False) for k in (0, 1)]; flame(p, 1.15, .26, .62, .40, 6)
def bishop(p): p.box(0, 2.8, 0, 3.4, night); stars(p, 40, 2.2); bricks(p, -.1, 1.55, .8, 2.9, BR); arch(p, .62, .8, .42, 1.55, (.50, .28, .06)); tiles(p, .82, (.26, .19, .13), (.33, .25, .17))
def bishop_(p): x, y = .98, 1.72; p.path([(x, y + .15), (x, y + .30)], GOLD, .014, False); p.inked([(x - .07, y), (x - .06, y + .13), (x, y + .18), (x + .06, y + .13), (x + .07, y)], GOLD, .010); flame(p, x, y + .02, .12, .07, 2); flame(p, 2.6, 2.2, .5, .26, 8); p.path([(2.6, 1.2), (2.6, 2.25)], BROWN, .05, False)
def physician(p): hall(p, (.055, .16, .15), 1.35); [p.inked([(.3 + .42 * i, 2.45), (.26 + .42 * i, 2.62), (.33 + .42 * i, 2.74), (.33 + .42 * i, 2.86), (.45 + .42 * i, 2.86), (.45 + .42 * i, 2.74), (.52 + .42 * i, 2.62), (.48 + .42 * i, 2.45)], (GOLD, LAPIS, ROSE, WHITE, RED, TURQ)[i], .012) for i in range(6)]; p.path([(.1, 2.42), (2.7, 2.42)], BROWN, .07, False)
def fallen(p): hills(p, 1.35, 6, (.42, .30, .16), cols=(PLUM, LILAC, mul(ROSE, .7), SAND)); [p.path([(x, .9 + .1 * i), (x + .22, 1.75 + .1 * i)], BROWN, .022, False) or p.inked([(x + .22, 1.75 + .1 * i), (x + .20, 1.9 + .1 * i), (x + .27, 1.95 + .1 * i), (x + .27, 1.75 + .1 * i)], STEEL, .008, False) for i, x in enumerate((.3, 1.2, 2.3))]; [p.path([(x - .13, y + .05), (x, y), (x + .13, y + .06)], INK, .026) for x, y in ((.6, 2.7), (.95, 2.85), (1.5, 2.6))]
def cook(p):
    hall(p, (.16, .03, .035), 1.05)
    for q in (-1, 1): x = 1.80; D.serpent(p, [(x + q * .10, 1.70), (x + q * .34, 1.95), (x + q * .20, 2.22), (x + q * .48, 2.42), (x + q * .40, 2.62)], .085, (.035, .12, .06), q)
def cook_(p): p.inked([(.95, .98), (.95, 1.06), (1.92, 1.06), (1.92, .98)], BROWN, .014, False); [p.path([(x, .3), (x, 1.0)], BROWN, .07, False) for x in (1.05, 1.82)]; p.inked([(1.10, 1.07), (1.18, 1.20), (1.70, 1.20), (1.78, 1.07)], GOLD, .012); [p.disc(1.25 + .09 * i, 1.24, .055, (RED, ORANGE, LEAF)[i % 3]) for i in range(5)]
def scribe(p): hall(p, (.26, .17, .07), 1.05, c2=(.42, .28, .11))
def scribe_(p): p.inked([(1.10, .66), (1.10, .76), (2.05, .76), (2.05, .66)], BROWN, .012, False); [p.path([(x, .3), (x, .68)], BROWN, .06, False) for x in (1.2, 1.95)]; p.inked([(1.2, .77), (1.18, .84), (1.86, .86), (1.9, .78)], WHITE, .010, False); [p.path([(1.27, .79 + k * .02), (1.8, .80 + k * .02)], INK, .006, False) for k in range(3)]; p.inked([(1.25, .76), (1.15, .5), (1.12, .22), (1.45, .20), (1.48, .5), (1.5, .76)], WHITE, .010, False); [p.path([(1.2, .7 - k * .055), (1.43, .7 - k * .055)], INK, .008, False) for k in range(8)]; p.disc(1.95, .82, .045, INK)
def smith(p): p.box(0, 2.8, 0, 3.4, (.075, .045, .035)); bricks(p, 1.75, 2.9, .7, 2.9, mul(BR, .55)); arch(p, 2.35, .85, .35, 1.1, (.30, .06, .01)); flame(p, 2.35, .9, .85, .5, 3); tiles(p, .8, (.16, .11, .08), (.21, .15, .10)); [p.path([(.2 + .24 * i, 3.1), (.2 + .24 * i, 2.35)], STEEL, .035, False) or p.path([(.13 + .24 * i, 2.52), (.27 + .24 * i, 2.52)], GOLD, .03, False) for i in range(5)]; p.path([(.05, 3.05), (1.45, 3.05)], BROWN, .06, False)
def smith_(p): x, y = 1.30, .30; p.inked([(x - .16, y), (x - .12, y + .36), (x + .12, y + .36), (x + .16, y)], BROWN, .013, False); p.inked([(x - .42, y + .62), (x - .20, y + .50), (x - .12, y + .36), (x + .14, y + .36), (x + .18, y + .50), (x + .30, y + .62)], GREY, .013, False); p.path([(x - .25, y + .65), (x + .24, y + .66)], ORANGE, .035, False); [p.path([(x + np.cos(a) * .08, y + .68 + np.sin(a) * .06), (x + np.cos(a) * .30, y + .68 + np.sin(a) * .26)], PALE, .009, False) for a in np.linspace(.3, 2.9, 9)]
def hillmen(p): clouds(p, WHITE, 3); [p.inked([(x - 1.2, .8), (x - .5, h * .74), (x, h), (x + .45, h * .72), (x + 1.2, .8)], c, .014) or p.inked([(x - .33, h * .84), (x, h), (x + .30, h * .83), (x + .14, h * .78), (x - .02, h * .85), (x - .17, h * .77)], WHITE, .010) for x, h, c in ((.5, 2.9, (.26, .28, .42)), (2.3, 3.0, (.30, .30, .46)), (1.4, 2.6, (.36, .32, .48)))]; field(p, 1.15, (.20, .29, .11), 4); [cypress(p, x, .95, .85) for x in (.12, 2.68)]
def grave(p): p.box(0, 2.8, 0, 3.4, (.06, .035, .03)); bricks(p, -.1, 2.9, .75, 3.4, (.13, .080, .055), .16); arch(p, 1.95, .7, .72, 2.1, (.035, .02, .02)); [p.path([(1.95 + np.cos(a) * .80, 1.75 + np.sin(a) * 1.13), (1.95 + np.cos(a) * .88, 1.75 + np.sin(a) * 1.22)], GOLD, .03, False) for a in np.linspace(.05, 3.09, 21)]; p.box(0, 2.8, 0, .72, (.20, .13, .08)); p.shape([(0, 3.4), (.7, 3.4), (1.35, .4), (-.0, .4)], (.36, .24, .11), False); [p.disc(x, y, .035, GOLD) or p.disc(x, y, .02, mul(GOLD, .4)) for x, y in ((1.3, .52), (1.42, .45), (2.45, .55), (2.55, .48), (2.35, .46))]
def naphtha(p): p.box(0, 2.8, 0, 3.4, (.13, .045, .03)); clouds(p, (.30, .12, .06), 3); rocks(p, 1.35, ((.12, .06, .07), (.18, .08, .07), (.10, .07, .09)), .45, 9, 8); field(p, 1.25, (.11, .075, .045), 3, (BROWN, GREY, PLUM)); p.inked([(.3, .95), (1.1, 1.1), (2.3, 1.05), (2.6, .92), (1.9, .84), (.8, .84)], (.008, .008, .012), .012); [flame(p, x, y, h, h * .45, i) for i, (x, y, h) in enumerate(((.25, 1.2, .6), (2.62, 1.2, .75), (1.4, 1.1, .4)))]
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
SKY = dict(barn=INK, bishop=night, minstrel=night, cook=PLUM, boy=(.66, .44, .20), fallen=(.55, .28, .14), hillmen=(.50, .58, .60), monk=(.70, .50, .20), east=(.72, .50, .18), envoy=PLUM)
FACE = dict(levy=(.30, .22, .10), bully=(.14, .06, .055), daylamite=(.05, .16, .13), archer=(.34, .17, .05), hephthalite=(.17, .10, .18), roman=(.045, .075, .19), karin=(.30, .20, .06), mihran=(.26, .025, .035), guard=(.10, .025, .075), captain=(.015, .028, .085), hazarmard=(.22, .10, .03), mubariz=(.36, .25, .11), arab=(.05, .15, .17), emperor=(.13, .03, .14))
def worn(im, seed):
    a = np.asarray(im, 'f4') / 255; h, w = a.shape[:2]; t = lambda q: np.asarray(Image.fromarray(np.tile(q, (2, 2))[:1024 * h // w + 1, :1024].astype('f4')).resize((w, h), Image.BICUBIC)); f, k, u = t(nz(1024, 5, seed, 5)), t(nz(1024, 90, seed + 5, 3)), t(nz(1024, 36, seed + 7, 4)); a = a * (1 + .05 * f + .055 * k)[..., None]; rub = np.clip((u - .62) * 5, 0, 1)[..., None] * .30; return np.clip(a * (1 - rub) + np.array([.86, .76, .58]) * rub, 0, 1)
def save(p, name, w): h = int(w * D.H / D.W); im = p.im.resize((w, h), Image.LANCZOS); q = Image.fromarray((worn(im, len(name) * 3 + ord(name[2])) * 255).astype('u1')); f = f'{M.OUT}/d_{name}.webp'; q.save(f, quality=84, method=6); print(name, q.size); return q
def make(src, name):
    k = name[2:]
    if name[:2] == 'f_':
        p = Sheet(FACE[k], 2.8, 3.696); c = mul(FACE[k], 1.75); D.W, D.H = 2.8, 3.696; cloth(p, FACE[k], c); p.put(*paint(f'{src}/{name}')); return save(p, name, 420)
    p = Sheet(SKY.get(k, GOLD)); G = globals(); G[k](p); f, al = paint(f'{src}/{name}'); p.put(f, al)
    if k == 'boy':
        f, al = paint(f'{src}/e_boy2'); h, w = al.shape; s = .56; sm = lambda a: np.asarray(Image.fromarray((a * 255).clip(0, 255).astype('u1')).resize((int(w * s), int(h * s)), Image.LANCZOS), 'f4') / 255; F = np.zeros_like(f); A = np.zeros_like(al); a2, f2 = sm(al), sm(f); y0, x0 = int(h * .885) - int(h * s * .885), int(w * .50 - w * s * .5); y1 = min(h, y0 + a2.shape[0]); F[y0:y1, x0:x0 + a2.shape[1]] = f2[:y1 - y0]; A[y0:y1, x0:x0 + a2.shape[1]] = a2[:y1 - y0]; p.put(F, A)
    if k + '_' in G: G[k + '_'](p)
    return save(p, name, 760)
if __name__ == '__main__':
    import glob, os; src = sys.argv[1]; names = sys.argv[2:] or sorted(os.path.basename(f)[:-6] for f in glob.glob(src + '/*_n.png'))
    for n in names: n != 'e_boy2' and make(src, n)
