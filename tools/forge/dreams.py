"""Paintings for dreams, after the manner of the illustrated Books of Kings: flat colour, fine ink, gold skies, coral rocks. Usage: dreams.py [name...]"""
import sys
import numpy as np
from PIL import Image
import mesh as M
from art import Paper, T, horse
from tiles import nz
W, H = 2.8, 3.7
INK = (.018, .012, .012); GOLD = (.62, .39, .095); PALE = (.80, .60, .25); LAPIS = (.022, .050, .20); TURQ = (.075, .30, .31); ROSE = (.60, .22, .20); LILAC = (.33, .24, .40); SAND = (.66, .46, .25); LEAF = (.10, .20, .055); SKIN = (.66, .40, .24); WHITE = (.82, .78, .68); RED = (.42, .035, .022); ORANGE = (.70, .20, .025); GREY = (.32, .33, .36); BROWN = (.20, .085, .035); PLUM = (.17, .035, .10); STEEL = (.45, .47, .50)
g = np.random.default_rng(0); A = lambda *v: np.array(v, float); mul = lambda c, k: tuple(min(1, v * k) for v in c)
class Leaf_(Paper):
    def __init__(s, sky, k=360): super().__init__(W, H, k, sky)
    def inked(s, P, c, lw=.016, smooth=True): s.shape(P, c, smooth, INK, lw)
    def rose(s, x, y, r, c, k=5): [s.disc(x + np.cos(i * 6.283 / k) * r * .6, y + np.sin(i * 6.283 / k) * r * .6, r * .45, c) for i in range(k)]; s.disc(x, y, r * .32, GOLD)
def clouds(p, c=WHITE, n=3):
    for i in range(n):
        x, y = g.uniform(.3, W - .3), g.uniform(H - 1.0, H - .25); s = g.uniform(.6, 1)
        for q in range(6): a = q * .9; p.path([(x + q * .11 * s, y + np.sin(a) * .05), (x + q * .11 * s + .06, y + .09 * s + np.sin(a) * .05), (x + q * .11 * s + .13 * s, y + np.sin(a + .5) * .05)], c, .035)
        p.path([(x - .3 * s, y - .05), (x + .3, y - .03), (x + .95 * s, y - .06)], c, .03)
def rocks(p, y, cols, amp=.35, seed=1, n=7):
    """Coral-like crags, each edged in a paler tint."""
    r = np.random.default_rng(seed); X = np.linspace(-.2, W + .2, n)
    for i, x in enumerate(X):
        c = cols[i % len(cols)]; h = amp * r.uniform(.6, 1.3); w = (X[1] - X[0]) * 1.1
        for k in range(3): f = 1 - .24 * k; P = [(x - w * f, y - .5)] + [(x + w * f * np.cos(t) * (1 + .16 * np.sin(t * 7 + i + k)), y + h * f * np.sin(t) * (1 + .13 * np.sin(t * 9 + i)) - .06 * k) for t in np.linspace(np.pi, 0, 13)] + [(x + w * f, y - .5)]; p.inked(P, mul(c, 1 + .28 * k), .010)
def field(p, y, c, seed=2, flowers=(ROSE, WHITE, ORANGE), n=26):
    r = np.random.default_rng(seed); p.inked([(-.1, -.1), (-.1, y), (.7, y + .06), (1.5, y - .02), (2.2, y + .05), (W + .1, y), (W + .1, -.1)], c, .012)
    for _ in range(n):
        x, v = r.uniform(.05, W - .05), r.uniform(.04, y - .10)
        for a in (-.5, 0, .5): p.path([(x, v), (x + a * .07, v + .09)], mul(LEAF, .8), .012, False)
        if r.random() < .6: p.rose(x + .03, v + .11, .045, flowers[int(r.integers(len(flowers)))])
def flame(p, x, y, h, w, seed=0, cols=(RED, ORANGE, GOLD, (.95, .72, .25))):
    r = np.random.default_rng(seed)
    for k, c in enumerate(cols): f = 1 - .23 * k; b = r.uniform(-.2, .2); p.shape([(x - w * f * .4, y), (x - w * f * .52, y + h * f * .26), (x - w * f * .22, y + h * f * .52), (x + w * f * b * .5, y + h * f * .80), (x + w * f * (b + .1), y + h * f), (x + w * f * .12, y + h * f * .66), (x + w * f * .40, y + h * f * .46), (x + w * f * .50, y + h * f * .20), (x + w * f * .36, y)], c)
def halo(p, x, y, r):
    for i in range(26): a = i * 6.283 / 26; k = 1.42 if i % 2 else 1.18; p.shape([(x + np.cos(a - .13) * r, y + np.sin(a - .13) * r), (x + np.cos(a + .05) * r * k, y + np.sin(a + .05) * r * k), (x + np.cos(a + .13) * r, y + np.sin(a + .13) * r)], GOLD if i % 2 else PALE, False)
    p.disc(x, y, r, PALE); p.disc(x, y, r * .93, GOLD)
def head(p, x, y, r, beard=BROWN, hat='helm', shut=False, f=1, col=STEEL):
    p.path([(x - .02, y - r * .7), (x, y - r * 1.5)], SKIN, r * .75); p.inked([(x + np.cos(t) * r * (.86 if np.sin(t) < 0 else .9), y + np.sin(t) * r * (1.12 if np.sin(t) < 0 else 1)) for t in np.linspace(0, 6.283, 15)[:-1]], SKIN, .012)
    if beard: p.inked([(x - r * .84, y + r * .05), (x - r * .72, y - r * .72), (x + f * r * .1, y - r * 1.75), (x + r * .72, y - r * .72), (x + r * .84, y + r * .05), (x + r * .52, y - r * .38), (x, y - r * .36), (x - r * .52, y - r * .38)], beard, .010); p.path([(x - r * .36, y - r * .30), (x, y - r * .22), (x + r * .36, y - r * .30)], beard, r * .15)
    p.path([(x - r * .16, y - r * .52), (x + r * .02, y - r * .56), (x + r * .18, y - r * .52)], RED, r * .10)
    for q in (-1, 1):
        e = x + q * r * .38 + f * r * .06; p.path([(e - r * .26, y + r * .36), (e, y + r * .46), (e + r * .26, y + r * .34)], INK, r * .08)
        if shut: p.path([(e - r * .2, y + r * .16), (e, y + r * .08), (e + r * .2, y + r * .16)], INK, r * .07)
        else: p.shape([(e - r * .24, y + r * .14), (e, y + r * .26), (e + r * .24, y + r * .15), (e, y + r * .06)], WHITE); p.disc(e + f * r * .05, y + r * .15, r * .10, INK)
    p.path([(x + f * r * .06, y + r * .22), (x + f * r * .16, y - r * .12), (x + f * r * .04, y - r * .16)], BROWN, r * .05)
    if hat == 'helm': p.inked([(x - r * .98, y + r * .40), (x - r * .84, y + r * 1.05), (x - r * .2, y + r * 1.65), (x, y + r * 2.0), (x + r * .2, y + r * 1.65), (x + r * .84, y + r * 1.05), (x + r * .98, y + r * .40), (x, y + r * .56)], col, .012); p.path([(x - r * .95, y + r * .48), (x, y + r * .62), (x + r * .95, y + r * .48)], GOLD, r * .16); p.path([(x, y + r * 1.9), (x + .02, y + r * 2.5), (x - f * r * .5, y + r * 2.8)], RED, r * .16)
    elif hat == 'crown': p.inked([(x - r * .98, y + r * .45), (x - r * 1.05, y + r * 1.35), (x - r * .6, y + r * .98), (x - r * .4, y + r * 1.6), (x, y + r * 1.1), (x + r * .4, y + r * 1.6), (x + r * .6, y + r * .98), (x + r * 1.05, y + r * 1.35), (x + r * .98, y + r * .45), (x, y + r * .6)], GOLD, .012, False); p.disc(x, y + r * 1.75, r * .42, GOLD); [p.disc(x + q * r * .55, y + r * .72, r * .11, RED if q else LAPIS) for q in (-1, 0, 1)]; [p.path([(x - f * r * .9, y + r * (.6 - .2 * k)), (x - f * r * 1.7, y + r * (.75 - .3 * k)), (x - f * r * 2.5, y + r * (.35 - .3 * k))], ROSE, r * .17) for k in (0, 1)]
    elif hat == 'leopard': p.inked([(x - r * 1.05, y + r * .30), (x - r * 1.1, y + r * 1.1), (x - r * .85, y + r * 1.75), (x - r * .45, y + r * 1.35), (x + r * .45, y + r * 1.35), (x + r * .85, y + r * 1.75), (x + r * 1.1, y + r * 1.1), (x + r * 1.05, y + r * .30), (x, y + r * .62)], SAND, .012); [p.disc(x + a * r, y + b * r, r * .11, INK) for a, b in ((-.7, .8), (-.3, 1.05), (.3, 1.05), (.7, .8), (0, .82), (-.85, .5), (.85, .5))]; [p.shape([(x + q * r * .75, y + r * .42), (x + q * r * .62, y + r * .10), (x + q * r * .5, y + r * .48)], WHITE, False) for q in (-1, 1)]
    elif hat == 'hair': p.inked([(x - r * .95, y + r * .1), (x - r * 1.0, y + r * .9), (x, y + r * 1.25), (x + r * 1.0, y + r * .9), (x + r * .95, y + r * .1), (x + r * .7, y + r * .68), (x, y + r * .72), (x - r * .7, y + r * .68)], INK, .01); [p.path([(x + q * r * .92, y + r * .3), (x + q * r * 1.02, y - r * .4), (x + q * r * .8, y - r * 1.0)], INK, r * .16) for q in (-1, 1)]
def man(p, x, y, s, robe, trim=GOLD, legs=LAPIS, pat=None, right=None, left=None, coat=None, **k):
    """Standing figure s metres tall. right and left: elbow and hand, from the shoulders."""
    B = lambda *P: [(x + a * s, y + b * s) for a, b in P]
    for q in (-1, 1): p.path(B((q * .055, .38), (q * .075, .2), (q * .085, .05)), legs, .085 * s); p.inked(B((q * .03, .07), (q * .14, .07), (q * .20, .02), (q * .18, 0), (q * .03, 0)), BROWN, .010)
    arm = lambda P: (p.path(B(*P), INK, .088 * s), p.path(B(*P), robe if not coat else coat, .072 * s), p.disc(*B(P[-1])[0], .033 * s, SKIN))
    if left: arm([(.12, .72)] + left)
    p.inked(B((-.13, .75), (-.12, .55), (-.15, .42), (-.20, .20), (0, .17), (.20, .20), (.15, .42), (.12, .55), (.13, .75), (.05, .79), (-.05, .79)), robe, .013); p.path(B((-.19, .205), (0, .175), (.19, .205)), trim, .022 * s)
    if coat: p.inked(B((-.135, .76), (-.125, .5), (0, .47), (.125, .5), (.135, .76), (.05, .79), (-.05, .79)), coat, .012)
    r = np.random.default_rng(3)
    if pat:
        for a in np.linspace(-.12, .12, 5):
            for b in np.linspace(.25, .72, 8): p.disc(*B((a + .02 * (int(b * 16) % 2), b))[0], .013 * s, pat)
    p.path(B((0, .78), (0, .20)), trim, .016 * s); p.path(B((-.125, .52), (0, .50), (.125, .52)), INK, .040 * s); p.path(B((-.12, .52), (0, .50), (.12, .52)), trim, .026 * s)
    if right: arm([(-.12, .72)] + right)
    head(p, *B((0, .885))[0], .062 * s, **k)
def body(p, x, y, s, f, coat, spots=None, mane=INK, tail=INK, saddle=None):
    """A horse at the gallop without a rider."""
    q = lambda P: [(x + a * s * f, y + b * s) for a, b in P]; dark = mul(coat, .72)
    for P in ([(-.62, .62), (-.86, .50), (-1.12, .52)], [(.40, .60), (.78, .56), (1.06, .66)]): p.path(q(P), INK, .125 * s); p.path(q(P), dark, .10 * s); p.path(q(P[-1:] + [(P[-1][0] + .06 * np.sign(P[-1][0]), P[-1][1] - .03)]), INK, .11 * s)
    p.path(q([(-.78, .92), (-1.08, 1.02), (-1.30, .80), (-1.42, .86)]), tail, .13 * s)
    p.inked(q([(-.84, .86), (-.72, 1.02), (-.30, .96), (.14, 1.0), (.36, 1.14), (.52, 1.42), (.60, 1.62), (.68, 1.54), (.76, 1.50), (.98, 1.26), (1.0, 1.15), (.88, 1.12), (.74, 1.20), (.66, 1.02), (.60, .78), (.44, .58), (.05, .54), (-.40, .52), (-.76, .58)]), coat, .014)
    for P in ([(-.66, .66), (-.98, .40), (-1.28, .34)], [(.46, .66), (.92, .44), (1.22, .52)]): p.path(q(P), INK, .140 * s); p.path(q(P), coat, .115 * s); e = P[-1]; p.path(q([e, (e[0] + .07 * np.sign(e[0]), e[1] - .02)]), INK, .12 * s)
    for i in range(8): t = i / 7; a, b = .30 + .30 * t, 1.10 + .50 * t; p.path(q([(a, b), (a - .16, b + .02), (a - .22, b - .10)]), mane, .040 * s)
    p.disc(*q([(.76, 1.39)])[0], .032 * s, INK); p.path(q([(.98, 1.18), (.88, 1.20)]), INK, .015 * s); p.path(q([(.80, 1.18), (.74, 1.46)]), GOLD, .026 * s); p.path(q([(.92, 1.14), (.90, 1.34)]), GOLD, .022 * s)
    if spots: r = np.random.default_rng(6); [p.disc(*q([(r.uniform(-.74, .52), r.uniform(.62, .95))])[0], r.uniform(.022, .042) * s, spots) for _ in range(46)]; [p.disc(*q([(.42 + .16 * t, 1.0 + .40 * t)])[0], .026 * s, spots) for t in r.random(9)]
    if saddle: p.inked(q([(-.40, 1.0), (.10, 1.02), (.14, .66), (-.42, .62)]), saddle, .012); [p.disc(*q([(a, b)])[0], .028 * s, GOLD) for a in (-.32, -.14, .04) for b in (.72, .88)]
    return q
def beast(p, x, y, s, f, coat, mane=None, stripes=None, tusk=False):
    """Lion, tiger or boar in stride."""
    q = lambda P: [(x + a * s * f, y + b * s) for a, b in P]
    for P in ([(-.55, .42), (-.70, .20), (-.62, .03)], [(.38, .40), (.56, .22), (.70, .08)]): p.path(q(P), INK, .155 * s); p.path(q(P), mul(coat, .75), .13 * s)
    if not tusk: p.path(q([(-.70, .62), (-1.0, .74), (-1.02, 1.0), (-.86, 1.10)]), INK, .075 * s); p.path(q([(-.70, .62), (-1.0, .74), (-1.02, 1.0), (-.86, 1.10)]), coat, .052 * s); p.disc(*q([(-.86, 1.10)])[0], .065 * s, mane or INK)
    else: p.path(q([(-.76, .66), (-.92, .72), (-.88, .60), (-1.0, .56)]), INK, .035 * s)
    p.inked(q([(-.78, .62), (-.60, .76), (-.1, .72 + .10 * tusk), (.34, .80 + .14 * tusk), (.52, .70), (.54, .46), (.30, .34), (-.2, .36), (-.62, .34), (-.80, .46)]), coat, .014)
    for P in ([(-.62, .46), (-.52, .24), (-.66, .10), (-.56, .03)], [(.30, .46), (.40, .24), (.34, .04)]): p.path(q(P), INK, .165 * s); p.path(q(P), coat, .14 * s); e = P[-1]; p.path(q([e, (e[0] + .11, e[1])]), INK, .085 * s); p.path(q([e, (e[0] + .10, e[1])]), coat, .062 * s)
    if tusk:
        p.inked(q([(.34, .92), (.60, .84), (.80, .60), (1.02, .44), (1.0, .32), (.80, .32), (.56, .34), (.40, .50)]), coat, .014); [p.path(q([(t, .74 + .19 * np.sin((t + .6) * 1.7)), (t - .10, .92 + .19 * np.sin((t + .6) * 1.7))]), INK, .028 * s) for t in np.linspace(-.5, .5, 15)]; p.path(q([(.82, .36), (.94, .48), (.90, .60)]), WHITE, .045 * s); p.path(q([(.70, .36), (.78, .46), (.75, .55)]), WHITE, .035 * s); p.disc(*q([(.70, .62)])[0], .030 * s, RED); p.disc(*q([(1.0, .40)])[0], .022 * s, INK); p.inked(q([(.40, .84), (.36, 1.06), (.54, .90)]), mul(coat, .8), .012)
    else:
        if mane: [p.disc(*q([(.60 + np.cos(a) * .24, .82 + np.sin(a) * .26)])[0], .12 * s, mane) for a in np.linspace(0, 6.283, 15)]
        p.inked(q([(.44, .92), (.52, 1.04), (.74, 1.02), (.92, .84), (.94, .74), (.80, .66), (.58, .64), (.46, .74)]), coat, .013); [p.disc(*q([(a, 1.03)])[0], .055 * s, coat) for a in (.50, .68)]; p.disc(*q([(.74, .88)])[0], .030 * s, INK); p.disc(*q([(.93, .82)])[0], .030 * s, INK); p.path(q([(.92, .74), (.80, .74), (.72, .70)]), INK, .018 * s)
    if stripes: [p.path(q([(t, .74), (t - .04, .58), (t + .02, .44)]), stripes, .030 * s) for t in np.linspace(-.66, .40, 10)]; [p.path(q([(.56 + .07 * i, 1.02 - .02 * i), (.56 + .07 * i, .92)]), stripes, .022 * s) for i in range(4)]
    return q
def oxhead(p, x, y, s, col=GOLD):
    [p.path([(x + q * .16 * s, y + .20 * s), (x + q * .42 * s, y + .30 * s), (x + q * .40 * s, y + .62 * s), (x + q * .26 * s, y + .72 * s)], INK, .115 * s) for q in (-1, 1)]; [p.path([(x + q * .16 * s, y + .20 * s), (x + q * .42 * s, y + .30 * s), (x + q * .40 * s, y + .62 * s), (x + q * .26 * s, y + .72 * s)], PALE, .080 * s) for q in (-1, 1)]; [p.inked([(x + q * .2 * s, y + .14 * s), (x + q * .46 * s, y + .10 * s), (x + q * .40 * s, y - .02 * s), (x + q * .22 * s, y + .02 * s)], col, .012) for q in (-1, 1)]
    p.inked([(x - .22 * s, y + .26 * s), (x, y + .32 * s), (x + .22 * s, y + .26 * s), (x + .20 * s, y - .05 * s), (x + .13 * s, y - .34 * s), (x, y - .42 * s), (x - .13 * s, y - .34 * s), (x - .20 * s, y - .05 * s)], col, .014); [p.disc(x + q * .12 * s, y + .05 * s, .042 * s, INK) for q in (-1, 1)]; [p.disc(x + q * .055 * s, y - .30 * s, .026 * s, INK) for q in (-1, 1)]; p.shape([(x - .05 * s, y + .22 * s), (x, y + .10 * s), (x + .05 * s, y + .22 * s)], RED, False)
def serpent(p, P, w, c, f=1): p.path(P, INK, w * 1.35); p.path(P, c, w); [p.disc(a, b, w * .18, GOLD) for a, b in P[1:-1]]; x, y = P[-1]; p.inked([(x - w * .8, y - w * .2), (x - w * .4, y + w), (x + f * w * 1.6, y + w * .7), (x + f * w * 2.0, y), (x + f * w * .4, y - w * .7)], c, .010); p.disc(x + f * w * .6, y + w * .35, w * .20, RED); p.path([(x + f * w * 1.9, y + w * .2), (x + f * w * 2.9, y + w * .3)], RED, w * .16)

def rostam(): p = Leaf_(GOLD); clouds(p, WHITE, 2); rocks(p, 1.45, (LILAC, ROSE, TURQ), .5, 3); field(p, 1.15, mul(LEAF, 1.5), 4); p.path([(1.05, 1.2), (1.0, 2.2), (.86, 3.05)], BROWN, .13); [p.path([(.92, 2.7 + .1 * k), (.92 + a, 2.95 + .1 * k)], BROWN, .05) for k, a in enumerate((-.45, .5, -.3))]; [p.disc(.86 + np.cos(a) * r, 3.12 + np.sin(a) * r * .55, .14, mul(LEAF, .8 + .5 * (i % 3) / 2)) for i, (a, r) in enumerate((q * 2.4, .08 + .085 * q) for q in range(9))]; man(p, 1.55, .30, 2.25, RED, GOLD, LAPIS, None, right=[(-.24, .66), (-.20, .86)], left=[(.26, .58), (.20, .44)], coat=SAND, hat='leopard'); [p.path([(1.55 + a, 1.45 + b), (1.55 + a + .06, 1.52 + b)], INK, .025, False) for a, b in ((-.2, .1), (-.08, .35), (.1, .2), (.18, .42), (-.16, .5), (.02, .05), (.2, 0))]; oxhead(p, 2.12, 1.06, .42, STEEL); p.path([(2.02, 1.28), (2.12, .55)], INK, .05, False); return p
def rakhsh(): p = Leaf_((.55, .32, .16)); clouds(p, PALE, 3); rocks(p, 1.5, (TURQ, LILAC, SAND), .55, 5); field(p, 1.25, (.30, .36, .12), 6); beast(p, 1.25, .28, .95, 1, SAND, ORANGE); body(p, 1.38, 1.0, 1.02, -1, (.70, .38, .20), RED, (.35, .05, .03), (.35, .05, .03)); return p
def simurgh():
    p = Leaf_(LAPIS); clouds(p, GOLD, 3); rocks(p, .95, (ROSE, LILAC, TURQ, SAND), .7, 9); field(p, .55, (.16, .26, .08), 10)
    cols = (RED, ORANGE, GOLD, TURQ, GREEN2, ROSE, LILAC)
    for i in range(9): a = -.5 + i * .16; P = [(1.55, 2.15), (1.2 - .35 * np.sin(a), 1.6 - .1 * i * .3), (.75 - .5 * a, 1.05 + .12 * i), (.25 + .16 * i, .45 + .17 * i * (i % 2 + .6))]; p.path(P, INK, .115); p.path(P, cols[i % 7], .088); e = P[-1]; p.disc(*e, .10, INK); p.disc(*e, .085, GOLD); p.disc(*e, .05, cols[(i + 2) % 7])
    for f, o in ((1, .0), (-1, .0)):
        for k in range(8): t = k / 7; e = (1.62 + f * (.42 + .72 * np.sin(t * 1.5 + .2)), 3.34 - 1.12 * t * t - (.0 if f > 0 else .1)); P = [(1.60, 2.42 - .04 * k), (1.62 + f * (.30 + .25 * t), 2.74 - .28 * t), e]; p.path(P, INK, .125); p.path(P, cols[k % 7], .098)
    p.inked([(1.35, 2.1), (1.45, 2.55), (1.72, 2.72), (1.95, 2.45), (1.88, 2.12), (1.62, 1.95)], ORANGE, .014); [p.path([(1.48 + .1 * i, 2.16 + .1 * j), (1.53 + .1 * i, 2.12 + .1 * j), (1.58 + .1 * i, 2.16 + .1 * j)], RED, .018) for i in range(4) for j in range(4)]
    P = [(1.74, 2.55), (1.98, 2.86), (1.80, 3.10), (1.94, 3.30)]; p.path(P, INK, .19); p.path(P, TURQ, .155); p.inked([(1.82, 3.24), (1.86, 3.42), (2.02, 3.42), (2.10, 3.32), (2.34, 3.24), (2.24, 3.18), (2.06, 3.18), (1.92, 3.16)], ORANGE, .012); p.disc(2.02, 3.33, .03, INK); [p.path([(1.90, 3.40), (1.86 - .1 * k, 3.52 + .03 * k), (1.72 - .12 * k, 3.50)], cols[k], .035) for k in range(3)]; return p
GREEN2 = (.12, .30, .10)
def babr():
    p = Leaf_(TURQ); [p.rose(x, y, .06, GOLD, 6) for x in np.arange(.2, W, .4) for y in np.arange(.25 + (int(x * 5) % 2) * .2, H, .42)]; c = (.72, .40, .10)
    P = [(1.4, 3.0), (1.1, 3.02), (.75, 2.95), (.30, 2.35), (.26, 1.85), (.55, 1.80), (.82, 2.30), (.80, 1.5), (.55, .62), (1.0, .50), (1.4, .60), (1.8, .50), (2.25, .62), (2.0, 1.5), (1.98, 2.30), (2.25, 1.80), (2.54, 1.85), (2.50, 2.35), (2.05, 2.95), (1.7, 3.02)]; p.inked(P, c, .022)
    for q in (-1, 1):
        for i in range(11): y = .72 + i * .20; w = .52 - .012 * i + (.15 if i < 3 else 0); p.path([(1.4 + q * w, y + .06), (1.4 + q * w * .62, y), (1.4 + q * w * .30, y + .07)], INK, .050 * (1 - .02 * i))
        for i in range(4): t = i / 3; x, y = 1.4 + q * (.80 + .24 * t), 2.72 - .72 * t; p.path([(x - q * .12, y - .12), (x, y), (x + q * .12, y + .08)], INK, .042)
        [p.path([(1.4 + q * (1.0 + .05 * k), 1.86), (1.4 + q * (1.0 + .06 * k), 1.72)], WHITE, .035) for k in range(-1, 3)]
    p.inked([(1.05, 3.0), (1.08, 3.40), (1.22, 3.52), (1.4, 3.42), (1.58, 3.52), (1.72, 3.40), (1.75, 3.0), (1.4, 2.80)], c, .018); [p.disc(1.4 + q * .15, 3.20, .042, INK) for q in (-1, 1)]; [p.path([(1.4 + q * .07, 3.42), (1.4 + q * .05, 3.30)], INK, .03) for q in (-1, 0, 1)]; [p.shape([(1.4 + q * .16, 2.96), (1.4 + q * .11, 2.76), (1.4 + q * .06, 2.92)], WHITE, False) for q in (-1, 1)]; p.path([(1.4, 2.8), (1.4, .60)], RED, .03); [p.disc(1.4, y, .042, GOLD) for y in np.arange(.8, 2.8, .26)]; return p
def esfandiyar():
    p = Leaf_((.62, .40, .22)); clouds(p, WHITE, 2); rocks(p, 2.05, (LILAC, SAND, ROSE), .5, 12); field(p, 1.75, (.22, .30, .10), 13, n=34); man(p, 1.4, .62, 2.1, SKIN, SKIN, SKIN, None, right=[(-.16, .56), (-.05, .60)], left=[(.16, .56), (.05, .56)], hat='hair', shut=True) if False else None
    halo(p, 1.4, 2.42, .34); [p.path([(1.4 + q * .26, 2.0), (1.4 + q * .42, 1.62), (1.4 + q * .16, 1.52)], INK, .155) for q in (-1, 1)]; p.inked([(1.08, 2.0), (1.12, 1.3), (1.68, 1.3), (1.72, 2.0), (1.52, 2.10), (1.28, 2.10)], SKIN, .014); [p.path([(1.4 + q * .26, 2.0), (1.4 + q * .42, 1.62), (1.4 + q * .14, 1.50)], SKIN, .125) for q in (-1, 1)]; head(p, 1.4, 2.36, .155, BROWN, 'crown', True)
    p.inked([(.15, .55), (.35, 1.25), (1.0, 1.52), (1.8, 1.52), (2.45, 1.25), (2.65, .55), (1.9, .18), (.9, .18)], (.03, .10, .30), .02); [p.path([(.4 + .1 * (i % 2), .42 + i * .15), (.9, .48 + i * .15), (1.4, .42 + i * .15), (1.9, .48 + i * .15), (2.4 - .1 * (i % 2), .42 + i * .15)], (.16, .36, .52) if i % 2 else WHITE, .018) for i in range(7)]; [p.shape([(x - .1, y), (x, y + .05), (x + .1, y), (x + .16, y + .05), (x + .16, y - .05), (x + .1, y), (x, y - .05)], GOLD) for x, y in ((.8, .7), (2.0, .85), (1.5, .4))]; return p
def kaveh():
    p = Leaf_((.50, .20, .10)); clouds(p, PALE, 3); rocks(p, 1.05, (TURQ, SAND, LILAC), .35, 15); field(p, .85, (.32, .26, .12), 16); p.path([(1.95, .3), (1.95, 3.5)], INK, .075, False); p.path([(1.95, .3), (1.95, 3.5)], BROWN, .05, False); p.inked([(1.87, 3.32), (1.95, 3.66), (2.03, 3.32)], STEEL, .012, False)
    p.inked([(1.92, 3.2), (1.3, 3.15), (.55, 3.24), (.38, 2.6), (.52, 1.95), (1.2, 2.04), (1.92, 1.98)], (.30, .14, .06), .018); p.path([(1.84, 3.10), (.62, 3.12), (.50, 2.6), (.62, 2.06), (1.84, 2.08)], GOLD, .03); s = lambda R, r_, c: p.shape([(1.18 + np.sin(i * np.pi / 4) * (r_ if i % 2 else R), 2.60 + np.cos(i * np.pi / 4) * (r_ if i % 2 else R)) for i in range(8)], c, False); s(.44, .13, GOLD); s(.36, .10, RED); p.disc(1.18, 2.6, .12, GOLD); p.disc(1.18, 2.6, .07, LAPIS); [p.path([(1.9, 1.96 - .05 * k), (1.5 - .2 * k, 1.75 - .1 * k), (1.1 - .1 * k, 1.8 - .12 * k)], (RED, ORANGE, PLUM)[k], .06) for k in range(3)]
    p.inked([(.45, 1.05), (.35, .92), (.75, .84), (.75, .55), (.58, .32), (1.5, .32), (1.32, .55), (1.32, .84), (1.72, .95), (1.72, 1.10)], GREY, .016, False); p.path([(.75, 1.45), (1.45, 1.22)], INK, .085, False); p.path([(.75, 1.45), (1.45, 1.22)], (.45, .24, .10), .055, False); p.inked([(.52, 1.35), (.66, 1.72), (.92, 1.62), (.78, 1.25)], STEEL, .014, False); [p.path([(1.0 + .1 * k, 1.12), (.95 + .16 * k, 1.28 + .05 * (k % 2))], PALE, .02, False) for k in range(-2, 5)]; return p
def arash():
    p = Leaf_((.72, .48, .24)); p.disc(.45, 3.2, .26, PALE); clouds(p, WHITE, 3); rocks(p, .7, (LILAC, TURQ, ROSE), .5, 18); p.inked([(.1, -.1), (.55, .7), (.95, 1.05), (1.25, 1.32), (1.75, 1.30), (2.1, .95), (2.6, .5), (2.9, -.1)], (.30, .30, .42), .016); p.inked([(.85, .95), (1.25, 1.32), (1.75, 1.30), (2.08, .98), (1.8, 1.02), (1.6, .85), (1.3, 1.04), (1.1, .88)], WHITE, .010)
    man(p, 1.45, 1.28, 1.95, LAPIS, GOLD, RED, GOLD, right=[(-.24, .80), (-.04, .80)], left=[(.26, .78), (.42, .80)], hat='helm'); hx, hy = 1.45 + .42 * 1.95, 1.28 + .80 * 1.95; b = [(hx - .26, hy + .86), (hx - .02, hy + .52), (hx + .06, hy), (hx - .02, hy - .52), (hx - .26, hy - .86)]; p.path(b, INK, .065); p.path(b, RED, .042); p.path([b[0], (1.45 - .06 * 1.95, hy), b[-1]], WHITE, .012, False); p.path([(1.36, hy), (hx + .42, hy + .02)], BROWN, .024, False); p.shape([(hx + .38, hy + .06), (hx + .56, hy + .02), (hx + .38, hy - .03)], STEEL, False); return p
def siyavash():
    p = Leaf_(PLUM); [p.disc(x, y, .014, GOLD) for x, y in g.random((90, 2)) * (W, H)]; [flame(p, x, .0, h, .75, i) for i, (x, h) in enumerate(((.2, 3.0), (.8, 3.4), (1.5, 3.55), (2.1, 3.3), (2.65, 2.9)))]; q = body(p, 1.32, .70, 1.05, 1, (.06, .05, .07), None, (.25, .24, .28), (.25, .24, .28), RED)
    x, y = 1.18, 1.62; p.path([(x, y + .1), (x + .22, y - .22), (x + .18, y - .55)], INK, .20); p.path([(x, y + .1), (x + .22, y - .22), (x + .18, y - .55)], WHITE, .165); p.inked([(x - .24, y), (x + .16, y), (x + .22, y + .42), (x + .12, y + .68), (x - .16, y + .68), (x - .26, y + .4)], WHITE, .014); p.path([(x, y + .56), (x + .28, y + .34), (x + .52, y + .40)], INK, .125); p.path([(x, y + .56), (x + .28, y + .34), (x + .52, y + .40)], WHITE, .095); p.path([(x + .52, y + .40), (x + .90, y + .38)], GOLD, .02, False); halo(p, x, y + .98, .27); head(p, x, y + .92, .135, INK, 'helm', False, 1, GOLD); [flame(p, x_, -.05, h, .5, 20 + i, (ORANGE, GOLD, (.95, .72, .25))) for i, (x_, h) in enumerate(((.3, 1.0), (.95, .8), (1.7, .85), (2.4, 1.1)))]; return p
def bahram(): p = Leaf_((.70, .46, .16)); clouds(p, WHITE, 2); rocks(p, 1.9, (TURQ, ROSE, LILAC), .6, 21); field(p, 1.5, (.24, .30, .09), 22, n=32); [halo(p, 1.45, 1.55, .92)]; beast(p, 1.32, .62, 1.38, 1, (.15, .10, .09), tusk=True); return p
def tahmuras():
    p = Leaf_((.58, .30, .14)); clouds(p, PALE, 3); rocks(p, 1.0, (LILAC, SAND, TURQ), .4, 25); field(p, .68, (.34, .34, .12), 26); c = (.10, .16, .30); q = lambda P: [(1.35 + a, .55 + b) for a, b in P]
    for P in ([(-.65, .75), (-.95, .45), (-.80, .05)], [(.55, .80), (.85, .55), (1.12, .30)]): p.path(q(P), INK, .23); p.path(q(P), mul(c, .7), .195)
    p.path(q([(-.8, .9), (-1.15, 1.1), (-1.1, 1.5)]), INK, .09); p.path(q([(-.8, .9), (-1.15, 1.1), (-1.1, 1.5)]), RED, .06); p.inked(q([(-.88, .85), (-.6, 1.1), (0, 1.0), (.55, 1.12), (.80, .92), (.60, .62), (0, .60), (-.6, .55)]), c, .016)
    for P in ([(-.60, .75), (-.55, .40), (-.40, .02)], [(.50, .85), (.60, .45), (.52, .05)]): p.path(q(P), INK, .23); p.path(q(P), c, .195); e = P[-1]; [p.path(q([e, (e[0] + .12 + .05 * k, e[1] - .06 + .04 * k)]), PALE, .035) for k in range(3)]
    [p.disc(*q([(a, b)])[0], .035, GOLD) for a, b in g.uniform((-.7, .66), (.6, .98), (26, 2))]; p.inked(q([(.66, .92), (.62, 1.28), (.80, 1.46), (1.08, 1.40), (1.24, 1.14), (1.12, .90), (.86, .82)]), c, .016); [p.path(q([(a, 1.42), (a - .05, 1.66), (a + .10, 1.80)]), INK, .085) for a in (.76, .98)]; [p.path(q([(a, 1.42), (a - .05, 1.66), (a + .10, 1.80)]), PALE, .055) for a in (.76, .98)]; p.disc(*q([(1.02, 1.24)])[0], .070, WHITE); p.disc(*q([(1.04, 1.24)])[0], .034, RED); p.path(q([(1.18, 1.02), (.98, 1.0), (.86, 1.06)]), RED, .05); [p.shape(q([(a, 1.03), (a + .03, .92), (a + .06, 1.03)]), WHITE, False) for a in (.90, 1.0, 1.1)]
    x, y = 1.32, 1.60; p.path([(x + .02, y), (x + .24, y - .25), (x + .16, y - .60)], INK, .20); p.path([(x + .02, y), (x + .24, y - .25), (x + .16, y - .60)], LAPIS, .165); p.inked([(x - .24, y - .05), (x + .18, y - .05), (x + .22, y + .40), (x + .12, y + .66), (x - .16, y + .66), (x - .26, y + .4)], RED, .014); [p.disc(x + a, y + b, .022, GOLD) for a in (-.14, -.02, .1) for b in (.08, .24, .40, .55)]; p.path([(x, y + .54), (x + .34, y + .42), (x + .48, y + .30)], INK, .12); p.path([(x, y + .54), (x + .34, y + .42), (x + .48, y + .30)], RED, .09); p.path([(x + .48, y + .30), (2.30, 1.62)], GOLD, .025, False); halo(p, x, y + .96, .26); head(p, x, y + .90, .13, BROWN, 'crown'); return p
def fereydun(): p = Leaf_(LAPIS); [p.rose(x, y, .05, (.05, .11, .36), 6) for x in np.arange(.2, W, .35) for y in np.arange(.25 + (int(x * 6) % 2) * .18, H, .37)]; halo(p, 1.4, 2.55, .82); p.path([(1.4, .25), (1.4, 2.2)], INK, .17, False); p.path([(1.4, .25), (1.4, 2.2)], BROWN, .13, False); [p.path([(1.30, y), (1.50, y + .10)], GOLD, .035, False) for y in np.arange(.35, 2.0, .17)]; p.disc(1.4, .22, .12, GOLD); oxhead(p, 1.4, 2.40, 1.25, (.66, .44, .14)); [p.path([(1.4 + q * .07, .75), (1.4 + q * .45, .95), (1.4 + q * .75, .70), (1.4 + q * 1.05, .85)], RED, .06) for q in (-1, 1)]; return p
def jamshid():
    p = Leaf_((.30, .035, .05)); [p.rose(x, y, .05, (.46, .08, .08), 6) for x in np.arange(.2, W, .35) for y in np.arange(.25 + (int(x * 6) % 2) * .18, H, .37)]; cx, cy = 1.4, 2.55
    for k, c in enumerate((LILAC, ROSE, SAND, TURQ, (.10, .24, .40), LAPIS, (.012, .02, .07))): r = 1.02 - .125 * k; p.disc(cx, cy, r + .014, GOLD); p.disc(cx, cy, r, c); [p.disc(cx + np.cos(a + k) * (r - .06), cy + np.sin(a + k) * (r - .06), .018, WHITE) for a in np.linspace(0, 6.283, 9 + 3 * (6 - k))[:-1]]
    p.disc(cx, cy, .17, GOLD); [p.shape([(cx + np.cos(a - .15) * .15, cy + np.sin(a - .15) * .15), (cx + np.cos(a) * .25, cy + np.sin(a) * .25), (cx + np.cos(a + .15) * .15, cy + np.sin(a + .15) * .15)], PALE, False) for a in np.arange(12) * .5236]; p.inked([(.30, 1.92), (.42, 1.45), (.85, 1.08), (1.22, .96), (1.22, .62), (.88, .40), (.88, .28), (1.92, .28), (1.92, .40), (1.58, .62), (1.58, .96), (1.95, 1.08), (2.38, 1.45), (2.50, 1.92), (1.4, 1.74)], GOLD, .020); [p.disc(1.4 + a, 1.36 + .22 * a * a, .055, (RED, TURQ)[i % 2]) for i, a in enumerate(np.linspace(-.8, .8, 9))]; p.path([(.40, 1.78), (1.4, 1.60), (2.40, 1.78)], PALE, .035); return p
def sohrab(): p = Leaf_((.16, .36, .34)); clouds(p, WHITE, 3); rocks(p, 1.35, (ROSE, SAND, LILAC), .5, 31); field(p, 1.1, (.34, .38, .12), 32); beast(p, 1.0, .22, .78, -1, SAND, ORANGE); man(p, 1.62, .30, 2.15, (.62, .14, .04), GOLD, TURQ, GOLD, right=[(-.24, .60), (-.32, .42)], left=[(.27, .62), (.17, .52)], beard=None, hat='hair'); return p
def mihr():
    p = Leaf_((.045, .10, .30)); cx, cy = 1.4, 2.25; [p.shape([(cx + np.cos(a - .055) * .7, cy + np.sin(a - .055) * .7), (cx + np.cos(a + (.05 if i % 2 else 0)) * (1.75 if i % 2 else 1.35), cy + np.sin(a + (.05 if i % 2 else 0)) * (1.75 if i % 2 else 1.35)), (cx + np.cos(a + .055) * .7, cy + np.sin(a + .055) * .7)], GOLD if i % 2 else ORANGE, False) for i, a in enumerate(np.arange(40) * 6.283 / 40)]; p.disc(cx, cy, .80, INK); p.disc(cx, cy, .785, PALE); p.disc(cx, cy, .70, GOLD); r = .50
    for q in (-1, 1): e = cx + q * .24; p.path([(e - .17, cy + .20), (e, cy + .28), (e + .17, cy + .19)], BROWN, .035); p.shape([(e - .14, cy + .06), (e, cy + .13), (e + .14, cy + .06), (e, cy + .01)], WHITE); p.disc(e, cy + .07, .045, INK); p.disc(cx + q * .42, cy - .16, .09, ORANGE)
    p.path([(cx + .03, cy + .12), (cx + .08, cy - .10), (cx, cy - .13)], BROWN, .022); p.path([(cx - .13, cy - .32), (cx, cy - .36), (cx + .13, cy - .32)], RED, .05); rocks(p, 1.0, (LILAC, TURQ, ROSE, SAND), .55, 35); field(p, .75, (.16, .26, .08), 36); return p
def zahhak():
    p = Leaf_((.05, .022, .03)); [p.path([(x, 0), (x + .15 * np.sin(x * 9), 1.8), (x, H)], (.10, .018, .022), .07) for x in np.arange(.1, W, .28)]; p.inked([(.5, .15), (.5, 2.2), (.75, 2.5), (.8, 3.0), (1.4, 3.3), (2.0, 3.0), (2.05, 2.5), (2.3, 2.2), (2.3, .15)], (.34, .20, .05), .02); p.inked([(.72, .7), (.78, 2.1), (1.4, 2.5), (2.02, 2.1), (2.08, .7)], RED, .012)
    p.inked([(.82, 1.95), (.75, 1.2), (.45, .55), (.55, .30), (1.4, .22), (2.25, .30), (2.35, .55), (2.05, 1.2), (1.98, 1.95), (1.65, 2.14), (1.15, 2.14)], PLUM, .016); [p.disc(x, y, .035, GOLD) for x in np.arange(.75, 2.2, .22) for y in np.arange(.45, 2.0, .24) if abs(x - 1.4) < .45 + (2 - y) * .22]; p.path([(1.4, 2.1), (1.4, .28)], GOLD, .05); [p.path([(1.4 + q * .48, 1.86), (1.4 + q * .72, 1.25), (1.4 + q * .42, .98)], INK, .21) for q in (-1, 1)]; [p.path([(1.4 + q * .48, 1.86), (1.4 + q * .72, 1.25), (1.4 + q * .42, .98)], mul(PLUM, 1.5), .175) for q in (-1, 1)]; [p.disc(1.4 + q * .40, .97, .075, SKIN) for q in (-1, 1)]; head(p, 1.4, 2.44, .20, INK, 'crown'); G_ = (.045, .07, .05)
    serpent(p, [(1.92, 1.95), (2.35, 2.2), (2.05, 2.62), (2.45, 2.95), (2.15, 3.10)], .115, G_, -1); serpent(p, [(.88, 1.95), (.45, 2.2), (.75, 2.62), (.35, 2.95), (.65, 3.10)], .115, G_, 1); return p
STOPS = [.075 + i * .1417 for i in range(7)]      # where the stations stand along the scroll; run.ts and book.ts use the same spacing
def road():
    global W, H
    W, H = 14., 2.5; p = Leaf_.__new__(Leaf_); Paper.__init__(p, W, H, 200, GOLD); r = np.random.default_rng(4); X = [W * t for t in STOPS]
    clouds(p, WHITE, 13); rocks(p, 1.25, (LILAC, ROSE, TURQ, SAND), .62, 41, 26)
    for x, h, c in ((4.0, 2.25, (.30, .32, .46)), (5.0, 2.42, (.25, .27, .42)), (6.1, 2.20, (.32, .30, .45))): p.inked([(x - 1.2, .5), (x - .5, h * .72), (x - .06, h), (x + .4, h * .74), (x + 1.2, .5)], c, .012); p.inked([(x - .36, h * .80), (x - .06, h), (x + .29, h * .82), (x + .16, h * .76), (x, h * .83), (x - .16, h * .74)], WHITE, .009)
    p.inked([(-.1, -.1), (-.1, .85), (2, .92), (3.4, .80), (5, .98), (7, .92), (8.6, .80), (10.4, .84), (12, .80), (14.1, .84), (14.1, -.1)], (.24, .32, .10), .012); p.inked([(3.5, .82), (4.2, .96), (5, 1.0), (6.4, .99), (7.3, .90), (6.6, .70), (5.6, .62), (4.4, .66)], WHITE, .009)
    path = [(X[0] - .2, .50), (X[1], .36), (X[2], .62), (X[3], .56), (X[4], .34), (X[5], .40), (X[6], .40)]; p.path(path, INK, .135); p.path(path, PALE, .105)
    def arch(x, y, w, h, c=INK): p.shape([(x - w, y), (x - w, y + h * .5), (x - w * .72, y + h * .85), (x, y + h), (x + w * .72, y + h * .85), (x + w, y + h * .5), (x + w, y)], c, False)
    BR = (.52, .33, .17); B2 = (.62, .42, .23)
    x = X[0]; p.inked([(x - .62, .72), (x - .62, 1.34), (x + .62, 1.34), (x + .62, .72)], BR, .014, False); p.inked([(x - .30, .72), (x - .30, 1.60), (x + .30, 1.60), (x + .30, .72)], B2, .014, False); arch(x, .72, .20, .72); [arch(x + q * .46, .80, .07, .32) for q in (-1, 1)]; p.path([(x - .62, 1.34), (x + .62, 1.34)], TURQ, .03, False)
    for tx, ty in ((1.95, .80), (2.32, .95), (3.62, .74), (8.55, .66), (9.95, .72)): p.path([(tx, ty - .2), (tx, ty + .2)], BROWN, .045); p.inked([(tx - .13, ty), (tx - .10, ty + .42), (tx, ty + .78), (tx + .10, ty + .42), (tx + .13, ty)], mul(LEAF, .9), .010)
    x = X[1]; q = body(p, x - .1, .50, .38, 1, (.45, .20, .09), None, INK, INK, RED); x_, y_ = x - .17, .92; p.inked([(x_ - .10, y_ - .04), (x_ + .08, y_ - .04), (x_ + .07, y_ + .25), (x_ - .09, y_ + .25)], RED, .009); head(p, x_, y_ + .33, .062, BROWN, 'helm')
    x = X[2]; p.path([(x, .9), (x, 1.5)], BROWN, .045, False); p.inked([(x, 1.5), (x + .34, 1.45), (x + .52, 1.36), (x + .34, 1.24), (x, 1.25)], RED, .010); man(p, x - .22, .74, .62, LAPIS, GOLD, BROWN, None, left=[(.26, .58), (.36, .72)])
    x = X[3]; p.inked([(x - .46, .78), (x - .42, 1.40), (x + .42, 1.40), (x + .46, .78)], BR, .014, False); arch(x, .78, .25, .54); flame(p, x, .84, .40, .20, 3); p.inked([(x - .36, 1.40), (x - .30, 1.68), (x, 1.86), (x + .30, 1.68), (x + .36, 1.40)], B2, .014)
    x = X[4]; p.inked([(x - .62, .62), (x - .62, 1.24), (x + .62, 1.24), (x + .62, .62)], (.50, .24, .15), .014, False); [p.inked([(x + a - .15, .62), (x + a - .13, 1.56), (x + a + .13, 1.56), (x + a + .15, .62)], (.60, .32, .20), .014, False) for a in (-.6, .6)]; arch(x, .62, .15, .46); [p.shape([(x + a - .035, 1.56), (x + a - .035, 1.64), (x + a + .035, 1.64), (x + a + .035, 1.56)], INK, False) for a in (-.70, -.6, -.5, .5, .6, .70)]; [p.shape([(x + a - .035, 1.24), (x + a - .035, 1.31), (x + a + .035, 1.31), (x + a + .035, 1.24)], INK, False) for a in np.linspace(-.36, .36, 6)]
    x = X[5]; p.path([(x - 1.0, .16), (x - .3, .20), (x + .4, .12), (x + 1.9, .18)], LAPIS, .17); p.path([(x - 1.0, .18), (x - .3, .22), (x + .4, .14), (x + 1.9, .20)], TURQ, .03); p.inked([(x - .72, .64), (x - .72, 1.92), (x + .72, 1.92), (x + .72, .64)], B2, .014, False); arch(x, .64, .25, 1.12)
    for a in (-.60, -.38, .38, .60):
        for b in (.70, 1.10, 1.48): arch(x + a, b, .055, .28, BROWN)
    [p.path([(x - .72, b), (x - .27, b)], BROWN, .014, False) or p.path([(x + .27, b), (x + .72, b)], BROWN, .014, False) for b in (1.04, 1.43)]
    x = X[6]; halo(p, x, 1.42, .44); p.inked([(x - .36, .60), (x - .36, 1.02), (x - .27, 1.02), (x - .27, 1.62), (x, 1.80), (x + .27, 1.62), (x + .27, 1.02), (x + .36, 1.02), (x + .36, .60)], RED, .014, False); p.inked([(x - .22, .92), (x - .22, 1.55), (x, 1.68), (x + .22, 1.55), (x + .22, .92)], PLUM, .010, False); p.inked([(x - .16, 1.10), (x - .19, 1.32), (x - .09, 1.23), (x, 1.38), (x + .09, 1.23), (x + .19, 1.32), (x + .16, 1.10)], GOLD, .010, False)
    for _ in range(80):
        x, v = r.uniform(0, W), r.uniform(.03, .52)
        if 3.6 < x < 7.2 and v > .4: continue
        p.rose(x, v, .03, (ROSE, WHITE, ORANGE)[int(r.integers(3))])
    return p
def foe(sky, robe, weapon, coat=None, trim=GOLD, pat=None, seed=0, mask=False, **k):
    '''A portrait to the waist, weapon in hand.'''
    p = Leaf_(sky); [p.rose(x, y, .05, mul(sky, 1.5), 6) for x in np.arange(.2, W, .4) for y in np.arange(.2 + (int(x * 5) % 2) * .2, H, .42)]; x, y, s = 1.4, -1.05, 4.1; hx, hy = x - .30 * s, y + .66 * s
    def blade(): p.inked([(hx - .05, hy), (hx - .06, 3.35), (hx, 3.58), (hx + .06, 3.35), (hx + .05, hy)], STEEL, .014, False); p.path([(hx - .17, hy + .05), (hx + .17, hy + .05)], GOLD, .07, False); p.path([(hx, hy), (hx, hy - .26)], BROWN, .07, False); p.disc(hx, hy - .30, .06, GOLD)
    def haft(top): p.path([(hx, hy - .5), (hx, top)], INK, .095, False); p.path([(hx, hy - .5), (hx, top)], (.34, .17, .07), .065, False)
    if weapon == 'sword': blade()
    elif weapon == 'mace': haft(3.0); [p.inked([(hx + a - .06, 2.86), (hx + a * 1.5 - .05, 3.06), (hx + a - .05, 3.28), (hx + a + .05, 3.28), (hx + a * 1.5 + .05, 3.06), (hx + a + .06, 2.86)], c, .012) for a, c in ((-.10, STEEL), (.10, STEEL), (0, PALE))]
    elif weapon == 'axe': haft(3.35); p.inked([(hx + .03, 3.22), (hx + .24, 3.34), (hx + .48, 3.40), (hx + .54, 3.02), (hx + .44, 2.72), (hx + .22, 2.94), (hx + .03, 3.0)], STEEL, .014)
    elif weapon == 'spear': haft(3.2); p.inked([(hx, 3.62), (hx - .09, 3.30), (hx, 3.12), (hx + .09, 3.30)], STEEL, .012)
    elif weapon == 'ox': haft(2.85); oxhead(p, hx, 3.04, .70, STEEL)
    man(p, x, y, s, robe, trim, LAPIS, pat, right=[(-.25, .58), (-.30, .66)], left=[(.24, .56), (.14, .50)], coat=coat, **k)
    if coat:       # rows of scales or lamellae
        for j in range(7):
            v = y + (.50 + .036 * j) * s; w = (.105 + .003 * j) * s; [p.path([(a - .055, v + .05), (a, v - .02), (a + .055, v + .05)], mul(coat, .45), .012) for a in np.arange(x - w + (j % 2) * .055, x + w, .11)]
    if mask: f = y + .885 * s; p.inked([(x - .23, f + .10), (x - .22, f - .12), (x, f - .30), (x + .22, f - .12), (x + .23, f + .10), (x, f + .17)], (.72, .47, .13) if mask == 1 else GREY, .016); [p.path([(x + q * .17, f + .04), (x + q * .11, f + .065), (x + q * .05, f + .03)], INK, .04) for q in (-1, 1)]; p.path([(x, f + .08), (x, f - .07)], INK, .014); p.path([(x - .10, f - .12), (x, f - .10), (x + .10, f - .12)], INK, .04); p.path([(x - .08, f - .16), (x, f - .15), (x + .08, f - .16)], INK, .018)
    return p
RUST = (.40, .16, .06)
FOES = {
 'levy': lambda: foe((.30, .22, .10), SAND, 'sword', trim=BROWN, hat='hair', beard=BROWN), 'bully': lambda: foe((.12, .05, .05), (.28, .05, .05), 'axe', trim=INK, hat='hair', beard=INK), 'daylamite': lambda: foe((.05, .14, .12), (.07, .16, .07), 'spear', coat=GREY, trim=SAND, hat='hair', beard=RUST),
 'hephthalite': lambda: foe((.16, .09, .16), TURQ, 'sword', coat=(.42, .36, .26), trim=ORANGE, pat=GOLD, hat='helm', beard=INK, col=GREY), 'roman': lambda: foe((.20, .035, .03), WHITE, 'sword', coat=STEEL, trim=RED, hat='helm', beard=BROWN, col=PALE), 'karin': lambda: foe((.24, .16, .05), (.03, .14, .09), 'mace', coat=(.46, .28, .14), pat=GOLD, hat='helm', beard=INK),
 'mihran': lambda: foe((.24, .02, .03), (.03, .03, .05), 'sword', coat=(.10, .10, .13), pat=GOLD, hat='helm', beard=INK, col=(.18, .18, .22)), 'guard': lambda: foe(PLUM, LAPIS, 'mace', coat=GOLD, pat=PALE, hat='helm', mask=1, col=GOLD), 'captain': lambda: foe((.012, .02, .06), RED, 'sword', coat=GOLD, pat=PALE, hat='crown', mask=1), 'hazarmard': lambda: foe((.05, .02, .02), (.20, .02, .02), 'ox', coat=(.16, .14, .14), pat=GOLD, hat='helm', mask=2, col=(.16, .14, .14)),
}
ALL = ['rostam', 'rakhsh', 'simurgh', 'babr', 'esfandiyar', 'kaveh', 'arash', 'siyavash', 'bahram', 'tahmuras', 'fereydun', 'jamshid', 'sohrab', 'mihr', 'zahhak']
def finish(p, name, w=520):
    """Old paper: pigment that pooled and rubbed, gold that has flecked."""
    h = int(w * H / W); a = p.array(w, h); t = lambda q: np.tile(q, (1, 2))[:h, :w]; f = t(nz(1024, 6, len(name), 5)); k = t(nz(1024, 90, len(name) + 5, 3)); a = a * (1 + .16 * f + .13 * k)[..., None]; rub = np.clip((t(nz(1024, 40, 7 + len(name), 4)) - .42) * 5, 0, 1)[..., None]; a = a * (1 - .45 * rub) + np.array([.62, .47, .30]) * .45 * rub; return M.save_image('d_' + name, a, 84, True)
if __name__ == '__main__':
    n = 0
    for k in (sys.argv[1:] or ALL + ['road'] + ['f_' + q for q in FOES]): n += finish(FOES[k[2:]]() if k[:2] == 'f_' else globals()[k](), k, 1960 if k == 'road' else 300 if k[:2] == 'f_' else 520)
    print(n // 1024, 'KB')
