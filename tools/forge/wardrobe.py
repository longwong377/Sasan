"""Every garment and piece of soft armour: how thick, how loose, where it ends."""
import numpy as np
from shell import *
from noise import ridge
# How much of the folding is drawn by hand: none of it for clothes that are left to settle on the body (see sew.py).
HAND = 1.0

def ang(B): return np.arctan2(B.x, -B.z + .01)
def ripple(B, seed, f): p = np.stack(np.broadcast_arrays(B.x, B.y, B.z), -1).reshape(-1, 3); return fbm(p, f, 2, seed).reshape(np.broadcast(B.x, B.y, B.z).shape).astype(np.float32)
def cone(B, top, bot, rt, rb, folds=0, k=9, seed=3, pw=1.0, c=.01):
    """A hanging skirt: an oval that widens downward, with folds that deepen toward the hem."""
    t = np.clip((top - B.y) / (top - bot), 0, 1.15) ** pw; rx, rz = rt[0] + (rb[0] - rt[0]) * t, rt[1] + (rb[1] - rt[1]) * t; a = np.arctan2(B.x, -(B.z - c)); w = ripple(B, seed, 5)
    pl = lambda q: 1 - 2 * np.abs(np.sin(q / 2)) ** .8     # broad rounded backs with narrow valleys between
    # Cloth gathers where it is sewn in: deep at the sides and behind, almost flat in front. No two folds are alike in width or depth.
    g = a + .20 * np.sin(a * 2.3 + seed) + .11 * np.sin(a * 5.1 + 2 * seed) + .09 * w * t; deep = .34 + .66 * np.exp(-((a - 1.75) / .55) ** 2) + .50 * np.exp(-((a - 3.0) / .35) ** 2); each = .62 + .38 * np.sin(a * 3.7 + seed * 1.7) + .25 * w
    f = 1 + (.45 + .55 * HAND) * folds * deep * each * t ** .8 * (pl(g * k + 1.4 * w + .8 * t) * .70 + pl(g * (k * 1.7) + 1.9 + 2 * w) * .22 * t) + .010 * w * t; r = np.sqrt((B.x / rx) ** 2 + ((B.z - c) / rz) ** 2); return ((r - f) * np.minimum(rx, rz)).astype(np.float32)

def over(B, sk, gap=.012):
    """Let a skirt fall over the hips and thighs instead of cutting through them."""
    from scipy.ndimage import gaussian_filter as G
    if not hasattr(B, 'thighs'): B.thighs = G(np.maximum(B.legsoft, B.y - .97), (3, 9, 5), mode='nearest').astype(np.float32)
    return smin(sk, B.thighs - gap, .02)

def folds(y, a, seed, freq=24, slant=1.2):
    """Irregular folds that wrap around a limb: y along it, a around it."""
    y, a = np.broadcast_arrays(y, a); s = np.sin(a + seed); p = lambda f, k: np.stack([(y * f + slant * s).ravel(), np.cos(a).ravel() * k, np.sin(a).ravel() * k], 1)
    n = ridge(p(freq, 1.1), 1, 1, seed) * .65 + noise(p(freq * 2.1, 1.7), 1, seed + 5) * .35; return n.reshape(y.shape).astype(np.float32) * HAND
wrist = lambda v, end: np.where(v[:, 0] > .30, -((v - S) @ UA.R)[:, 1] - end, -9)
collar = lambda v, y0, tilt=.35: v[:, 1] - y0 - tilt * (v[:, 2] - .02) - 3 * np.maximum(np.hypot(v[:, 0], v[:, 2] - .02) - .098, 0)
low = lambda v, y0, dip=0: np.where(v[:, 0] > .33, -9, y0 - dip * np.exp(-((np.arctan2(v[:, 0], -v[:, 2]) - 1.65) / .42) ** 2) + .005 * np.sin(np.arctan2(v[:, 0], -v[:, 2]) * 5 + 1) - v[:, 1])

def trousers(B):
    y = B.l[1]; a = np.arctan2(B.l[0], -B.l[2])
    loose = .007 + .014 * st_(.24, .40, y) * (1 - st_(.47, .58, y)) + .012 * st_(.50, .59, y) * (1 - st_(.60, .645, y)); amp = .0070 * st_(.06, .28, y) * (1 - .4 * st_(.62, .645, y))
    d = np.minimum(B.legsoft, B.soft + .012) - loose - folds(y, a, 11, 17, 1.6) * amp; d = under(d, np.maximum(boots(B)[0].d, .20 - B.y), .0055, .008); d = np.maximum(d, B.y - 1.06)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum(-((v - H) @ TH.R)[:, 1] - .645, v[:, 1] - 1.03)

def tunic(B, hem=.50, flare=(.228, .208)):
    y = B.a[1]; w = ripple(B, 21, 7); a = np.arctan2(B.a[0], -B.a[2])
    sl = .0065 + .0035 * st_(.05, .20, y) * (1 - st_(.36, .50, y)) + .0045 * st_(.36, .46, y) * (1 - st_(.485, .505, y)); amp = .0058 * st_(.08, .24, y) * (1 - .8 * st_(.485, .505, y))
    d = smin(B.soft - .012 - .004 * w, B.armsoft - sl - folds(y, a, 21, 21, 1.4) * amp, .020); sk = cone(B, 1.05, hem, (.152, .124), flare, .150, 8, 23, .85); sk = over(B, sk); d = smin(d, np.where(B.y < 1.07, sk, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .03)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .512), low(v, hem + .012, .05), collar(v, 1.500)])

def gown(B):
    """A woman's long robe: the loose coat, caught high under the breast by a cord and let fall to the ankle."""
    y = B.a[1]; a = np.arctan2(B.a[0], -B.a[2]); w = ripple(B, 91, 6); Y = np.broadcast_to(B.y, B.soft.shape); wide = .012 * st_(.10, .50, y)
    sleeve = B.armsoft - .0095 - wide - folds(y, a, 93, 17, 1.8) * .009 * st_(.08, .24, y)
    h = [.98, 1.05, 1.12, 1.17, 1.24, 1.30, 1.37, 1.42, 1.46]; rx, rz, zc = (np.interp(Y, h, v).astype(np.float32) for v in ([.182, .168, .160, .158, .168, .172, .164, .142, .104], [.136, .124, .118, .118, .136, .138, .126, .102, .078], [.006, .004, .002, .000, -.006, -.006, .000, .010, .018]))
    t = np.arctan2(B.x, -(B.z - .004)); up = st_(1.18, 1.21, B.y) * (1 - st_(1.26, 1.42, B.y)); dn = (1 - st_(1.12, 1.16, B.y)); f = 1 + (.026 * np.cos(t * 12 + 2.6 * w) + .016 * np.cos(t * 21 + 1.3 + 3 * w)) * np.maximum(up, dn) + .018 * w
    hull = ((np.sqrt((B.x / rx) ** 2 + ((B.z - zc) / rz) ** 2) - f) * np.minimum(rx, rz)).astype(np.float32); hull = np.where((Y > .97) & (Y < 1.46), hull, 1).astype(np.float32) + np.maximum(1.0 - Y, 0) * 1.5
    d = smin(smin(B.soft - .015, hull, .022), sleeve, .022); sk = cone(B, 1.12, .07, (.160, .126), (.300, .285), .150, 9, 97, .80); sk = over(B, sk, .024); d = smin(d, np.where(B.y < 1.09, sk, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .022)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .520), np.where(v[:, 0] > .40, -9, .088 + .006 * np.sin(np.arctan2(v[:, 0], -v[:, 2]) * 5) - v[:, 1]), collar(v, 1.505)])
def G3(d, s): from scipy.ndimage import gaussian_filter as G; return G(d, s, mode='nearest').astype(np.float32)
def veil(B):
    """A head-cloth drawn round the face and thrown over the shoulders."""
    y = B.a[1]; w = ripple(B, 47, 7); a = np.arctan2(B.x, -B.z); t = np.clip((1.63 - B.y) / .30, 0, 1.15); r = np.sqrt(B.x ** 2 + ((B.z - .008) / 1.10) ** 2)
    skull = G3(B.head, 3.) - .0150 - .004 * w - .016 * st_(.03, .11, B.z) * (1 - st_(1.74, 1.82, B.y)); crown_ = np.sqrt(np.clip(1 - (np.maximum(B.y - 1.655, 0) / .135) ** 2, 0, 1)); hang = np.where((B.y < 1.785) & (B.y > 1.05), r - (.097 * crown_ + .032 * t + .112 * t ** 1.7), 1).astype(np.float32) - .008 * t * (np.cos(a * 7 + 2.2 * w) + .5 * np.cos(a * 15 + 4 * w))
    d = smin(skull, hang, .035); d = smin(d, G3(np.minimum(B.soft, B.armsoft + .004), 7.) - .040 - .005 * np.cos(a * 11 + 3 * w) * st_(1.44, 1.30, B.y), .03); d = smin(d, B.armsoft - .030 - .006 * np.cos(a * 9 + 24 * B.y), .06)
    def clip(v):
        x, y, z = v.T; ax = np.arctan2(np.abs(x), -z); face_ = np.maximum(1.545 + .055 * step(.3, .9, ax) - y, y - (1.722 - .085 * (ax / .95) ** 2)); hole = np.maximum(face_, (ax - .90) * .1); hem = 1.13 + .20 * step(1.9, .2, ax) - y + .012 * np.sin(ax * 9); arm = -(((v - S) @ UA.R)[:, 1]) - .255 + .02 * np.sin(z * 40); return np.maximum.reduce([-hole, np.where(x > .26, -9, hem), np.where(x > .19, arm, -9)])
    return Field(B, d.astype(np.float32)), clip
def smock(B, hem=.47):
    """The same coat cut loose, for men with nothing over it: it hides the chest beneath, blouses over the belt and hangs in folds."""
    y = B.a[1]; a = np.arctan2(B.a[0], -B.a[2]); w = ripple(B, 61, 6); c = .004
    sl = .0075 + .0060 * st_(.06, .22, y) * (1 - st_(.38, .50, y)) + .0050 * st_(.36, .46, y) * (1 - st_(.485, .505, y)); amp = .0078 * st_(.08, .24, y) * (1 - .8 * st_(.485, .505, y)); sleeve = B.armsoft - sl - folds(y, a, 63, 19, 1.8) * amp
    h = [.98, 1.045, 1.066, 1.09, 1.13, 1.20, 1.30, 1.37, 1.42, 1.46]; Y = np.broadcast_to(B.y, B.soft.shape); rx, rz, zc = (np.interp(Y, h, v).astype(np.float32) for v in ([.172, .157, .156, .168, .177, .180, .180, .170, .146, .106], [.124, .110, .107, .124, .133, .136, .136, .126, .102, .078], [.006, .004, .003, .001, .002, .004, .002, .004, .012, .018]))
    t = np.arctan2(B.x, -(B.z - .004)); up = st_(1.07, 1.10, B.y) * (1 - st_(1.16, 1.40, B.y)); lean = t + 1.6 * (B.y - 1.07) * np.sign(B.x)
    # gathered at the belt, the pleats spreading and dying out toward the chest; two long pulls run from the armpits
    f = 1 + (.030 * np.cos(lean * 11 + 2.6 * w) + .020 * np.cos(lean * 19 + 1.3 + 3 * w)) * up + .018 * w; pull = np.exp(-((np.abs(B.x) - .150 + .55 * (1.36 - B.y)) / .016) ** 2) * st_(1.12, 1.20, B.y) * (1 - st_(1.30, 1.38, B.y))
    hull = ((np.sqrt((B.x / rx) ** 2 + ((B.z - zc) / rz) ** 2) - f) * np.minimum(rx, rz)).astype(np.float32) - .006 * pull; hull = np.where((Y > .97) & (Y < 1.46), hull, 1).astype(np.float32) + np.maximum(1.0 - Y, 0) * 1.5
    d = smin(smin(B.soft - .016 + .013 * np.exp(-((B.y - 1.062) / .022) ** 2), hull, .022), sleeve, .022); sk = cone(B, 1.05, hem, (.158, .130), (.236, .216), .175, 8, 67, .85); sk = over(B, sk, .023); d = smin(d, np.where(B.y < 1.07, sk, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .022)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .512), low(v, hem + .012, .055), collar(v, 1.500)])

def drape(B, grow, pleat, seed, sag=.0):
    """What a heavy coat does when it hangs from the shoulders and is caught by a belt: straight down off the chest and the shoulder blades, a bag of it over the belt."""
    h = [.98, 1.045, 1.063, 1.080, 1.105, 1.14, 1.20, 1.30, 1.37, 1.42, 1.46]; Y = np.broadcast_to(B.y, B.soft.shape); w = ripple(B, seed, 6)
    rx, rz, zc = (np.interp(Y, h, v).astype(np.float32) for v in ([.172, .159, .157, .172, .186, .188, .186, .185, .175, .150, .108], [.124, .112, .109, .126, .141, .144, .142, .140, .130, .105, .080], [.006, .004, .003, .002, -.002, -.001, .003, .002, .004, .012, .018]))
    t = np.arctan2(B.x, -(B.z - .004)); up = st_(1.066, 1.095, B.y) * (1 - st_(1.13, 1.36, B.y)); lean = t + 1.3 * (B.y - 1.07) * np.sign(B.x); win = st_(.02, .34, np.abs(np.sin(t))); bag = sag * np.exp(-((B.y - 1.092 - .010 * np.cos(t * 3)) / .020) ** 2) * (1 + .45 * np.cos(t * 5) + .8 * w)
    f = 1 + (pleat * np.cos(lean * 8 + 2.8 * w) + .6 * pleat * np.cos(lean * 15 + 1.3 + 3 * w)) * up * win + .020 * w + bag; pull = np.exp(-((np.abs(B.x) - .155 + .55 * (1.37 - B.y)) / .017) ** 2) * st_(1.12, 1.20, B.y) * (1 - st_(1.31, 1.39, B.y))
    hull = ((np.sqrt((B.x / (rx + grow)) ** 2 + ((B.z - zc) / (rz + grow)) ** 2) - f) * np.minimum(rx, rz)).astype(np.float32) - .005 * pull; return np.where((Y > .97) & (Y < 1.46), hull, 1).astype(np.float32) + np.maximum(1.0 - Y, 0) * 1.5

def mail(B, sleeve=.345, hem=.640, off=.0145):
    y = B.a[1]; w = ripple(B, 31, 6); a = np.arctan2(B.a[0], -B.a[2])
    # sleeves cut wide, heavy at the end, with folds that ring the arm
    sl = off - .002 + .013 * st_(.10, .31, y); d = smin(smin(B.soft - off - .003 * w, drape(B, .004, .030, 31, .055), .022), B.armsoft - sl - folds(y, a, 31, 15, 1.4) * .0085 * st_(.05, .18, y), .026)
    sk = cone(B, 1.05, hem, (.164, .135), (.226, .206), .165, 6, 33, .86); sk = over(B, sk, .022); d = smin(d, np.where(B.y < 1.07, sk, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .024)
    d = d + .008 * np.exp(-((B.y - 1.063) / .013) ** 2)  # the belt bites
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, sleeve), low(v, hem + .012, .02), collar(v, 1.505)])

def cuirass(B):
    """Laced lamellae around the chest and belly, hung from the shoulders."""
    d = smin(B.soft - .0265, drape(B, .013, 0, 1), .03); d = d + .007 * np.exp(-((B.y - 1.065) / .022) ** 2); fl = cone(B, 1.05, .80, (.178, .150), (.210, .190), 0, 1, 1, .9); fl = over(B, fl, .027); d = smin(d, np.where(B.y < 1.07, fl, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .025)
    def clip(v):
        x, y, z = v.T; arm = .110 - np.hypot(x - .250, (y - 1.400) / 1.45); neck = y - (1.420 + .30 * np.maximum(z, -.03) + 2.2 * np.clip(x - .075, 0, .03)); return np.maximum.reduce([.812 - y, arm, neck, x - .235])
    return Field(B, d.astype(np.float32)), clip
def shoulders(B):
    """Lamellar flaps over the upper arm."""
    y = B.a[1]; a = np.arctan2(B.a[0], -B.a[2]); d = smin(B.armsoft - .0195 - .005 * st_(.04, .18, y), B.soft - .030, .024)
    def clip(v):
        l = (v - S) @ UA.R; ay = -l[:, 1]; out = np.arctan2(np.abs(l[:, 2]), l[:, 0]); return np.maximum.reduce([ay - .185, -ay - .035, out - 1.95, .168 - v[:, 0]])
    return Field(B, d.astype(np.float32)), clip

def aventail(B):
    """Mail curtain: hangs from the helmet rim, over the face below the eyes, onto the shoulders."""
    h = np.minimum(B.head, B.trunk + .012); r = np.sqrt((B.x / 1.0) ** 2 + ((B.z - .004) / 1.10) ** 2); t = np.clip((1.655 - B.y) / .22, 0, 1); hang = (r - (.097 + .022 * t + .056 * t ** 2.6)); w = ripple(B, 41, 8); a = np.arctan2(B.x, -B.z)
    d = smin(h - .016, hang.astype(np.float32) - .0095 * t ** .8 * (np.cos(a * 8 + 2.4 * w) + .35 * np.cos(a * 17 + 5 * w)), .03); d = np.maximum(d, B.y - 1.72)
    def clip(v):
        x, y, z = v.T; a = np.arctan2(np.abs(x), -z); top = 1.690 - .046 * step(1.05, .72, a) ; hem = 1.425 + .035 * np.cos(a * 2) * 0 - .018 * np.abs(np.sin(a * 7)); return np.maximum(y - top, hem - y)
    return Field(B, d.astype(np.float32)), clip

def under(d, below, gap, k=.004):
    """Keep an outer layer outside the one beneath it, wherever both exist."""
    return smin(d, below - gap, k)

def boots(B):
    """Soft riding boots to below the knee, on a proper last: one smooth foot, a thin sole, a low heel."""
    y = B.l[1]; q = [B.x - FT.joint[0], B.y, B.z]; z = q[2]; a = np.arctan2(B.l[0], -B.l[2])
    # outline of the sole: heel, waist, ball, a slightly turned-in point
    t = np.clip((z + .206) / .281, 0, 1); half = np.interp(t, [0, .06, .16, .30, .46, .66, .84, .95, 1], [.011, .0255, .0365, .0435, .0415, .0345, .0350, .0275, .006]); mid = np.interp(t, [0, .3, .6, 1], [-.004, .008, .004, .0]); top = np.interp(t, [0, .10, .30, .45, .62, .80, 1], [.027, .040, .052, .067, .104, .128, .095])
    u = (q[0] - mid) / half; w = np.maximum(q[1] - .012, 0) / top; r = np.sqrt(np.abs(u) ** 2.4 + w ** 2.2 + 1e-6) - 1; over = np.maximum(-.208 - z, z - .078); foot = np.maximum(r * np.minimum(half, .032) * .9, over).astype(np.float32)
    from scipy.ndimage import gaussian_filter as G; foot = G(foot, 1.6, mode='nearest')
    crease = .0034 * np.sin(z * 175 + 2 * np.sin(q[0] * 60)) * st_(-.135, -.115, z) * st_(-.045, -.07, z) * st_(.02, .05, q[1])
    leg = B.legsoft - .0060 - .0075 * st_(.10, .15, B.y) * st_(.31, .22, B.y) - .0042 * np.sin(B.y * 118 + 1.6 * np.sin(a) + .8) * st_(.105, .135, B.y) * st_(.25, .20, B.y) - .0055 * st_(.62, .52, y) - folds(y, a, 51, 30, 1.0) * .0060 * st_(.62, .74, y) * (1 - st_(.80, .86, y)); d = smin(leg, foot + crease, .028); d = np.maximum(d, .004 - B.y)
    edge = np.maximum(np.abs(u) * half - half, 0); sole = np.maximum(np.maximum((np.abs(u) - 1) * half - .0045, over - .004), np.abs(B.y - .007) - .007); heel = np.maximum(np.maximum((np.abs(u) - 1) * half - .002, .018 - z), np.maximum(z - .078, np.abs(B.y - .006) - .012)); d = np.minimum(np.minimum(d, sole), heel)
    return Field(B, d.astype(np.float32)), lambda v: v[:, 1] - .415 - .25 * (v[:, 2] < 0) * np.abs(v[:, 2])
def greaves(B):
    """Laminated shin guards over the boots."""
    d = B.legsoft - .0195 - .004 * np.exp(-((B.l[1] - .47) / .02) ** 2)
    def clip(v): l = (v - H) @ TH.R; y = -l[:, 1]; a = np.arctan2(np.abs(l[:, 0] - .002), -l[:, 2]); return np.maximum.reduce([y - .775, .445 + .05 * np.clip(a, 0, 2) ** 2 * .35 - y, a - 1.95])
    return Field(B, d.astype(np.float32)), clip
def vambraces(B):
    """Laminated tubes over the forearms."""
    y = B.a[1]; d = B.armsoft - .0205 - .006 * st_(.44, .33, y)
    def clip(v): l = (v - S) @ UA.R; return np.maximum.reduce([-l[:, 1] - .520, l[:, 1] + .325 + .10 * np.maximum(-l[:, 2], 0), np.hypot(l[:, 0], l[:, 2]) - .13])
    return Field(B, d.astype(np.float32)), clip
def longcoat(B, under_=None):
    """Knee-length lamellar coat, split for riding."""
    d = smin(B.soft - .0245, drape(B, .008, .006, 5, .02), .03); d = d + .008 * np.exp(-((B.y - 1.065) / .022) ** 2); fl = cone(B, 1.05, .46, (.168, .140), (.228, .208), .085, 6, 1, .88); fl = over(B, fl, .026); d = smin(d, np.where(B.y < 1.07, fl, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .025); arm = B.armsoft - .0175 - .004 * st_(.02, .16, B.a[1]); d = smin(d, arm, .022)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .215), low(v, .475), collar(v, 1.495)])
def quilted(B):
    """Padded coat for men who cannot afford iron."""
    d = smin(B.soft - .019, drape(B, .005, .014, 7, .04), .026); d = d + .008 * np.exp(-((B.y - 1.065) / .022) ** 2); fl = cone(B, 1.05, .60, (.165, .135), (.214, .194), .065, 6, 1, .88); fl = over(B, fl, .022); d = smin(d, np.where(B.y < 1.07, fl, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .025); d = smin(d, B.armsoft - .0150, .022)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .235), low(v, .612), collar(v, 1.500)])
def neckmail(B):
    """Mail curtain with an open face."""
    F, _ = aventail(B)
    def clip(v): x, y, z = v.T; a = np.arctan2(np.abs(x), -z); return np.maximum.reduce([y - 1.690, 1.430 - .018 * np.abs(np.sin(a * 7)) - y, (1.02 - .55 * step(1.56, 1.48, y)) - a])
    return F, clip

def creases(kind):
    """Height of the small wrinkles, finer than the clay can hold: pulls from the armpit and the belt, rings at elbow, wrist, knee and ankle."""
    def f(p):
        x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; q = np.stack([x, y, z], 1); out = np.zeros(len(p))
        def ring(u, a, freq, slant, seed): c = np.stack([u * freq + slant * np.sin(a + seed), np.cos(a) * .9, np.sin(a) * .9], 1); n = ridge(c, 1, 2, seed); return np.maximum(n, 0) ** 1.6
        soft = 1.0 if kind in ('gown', 'smock', 'tunic', 'hem', 'trousers') else .5
        if kind == 'veil': return .0016 * np.maximum(ridge(np.stack([(x + .5 * y) * 14, y * 5, z * 14], 1), 1, 2, 51), 0)
        if kind in ('trousers', 'boots'):
            l = (q - H) @ TH.R; u = -l[:, 1]; a = np.arctan2(l[:, 0], -l[:, 2])
            if kind == 'boots': k = st_(.62, .74, u) * (1 - st_(.86, .92, u)); return .0020 * k * ring(u, a, 46, 1.2, 5) + .0007 * ring(u, a, 28, 2.0, 9)
            k = .35 + .9 * np.exp(-((u - .43) / .07) ** 2) + .9 * np.exp(-((u - .60) / .05) ** 2); return .0026 * k * ring(u, a, 24, 1.6, 7) + .0009 * ring(u, a, 52, 2.4, 3)
        l = (q - S) @ UA.R; u = -l[:, 1]; a = np.arctan2(l[:, 0], -l[:, 2]); arm = step(.205, .250, x) * (y > .85)
        k = .30 + 1.0 * np.exp(-((u - .30) / .055) ** 2) + .8 * np.exp(-((u - .475) / .035) ** 2) + .5 * np.exp(-((u - .06) / .06) ** 2); out += arm * soft * (.0026 * k * ring(u, a, 25, 1.5, 21) + .0008 * ring(u, a, 60, 2.6, 23))
        b = np.arctan2(x, -z + .01); wide = np.stack([np.cos(b + .9 * (y - 1.07)) * 5.2, np.sin(b + .9 * (y - 1.07)) * 5.2, y * 1.6], 1); up = np.exp(-np.maximum(y - 1.075, 0) / .085) * (y > 1.065); pit = np.exp(-((x - .150 + .60 * (1.37 - y)) / .030) ** 2) * step(1.08, 1.2, y) * step(1.42, 1.34, y)
        out += (1 - arm) * soft * (.0024 * up * np.maximum(ridge(wide, 2.2, 2, 31), 0) ** 1.4 + .0018 * pit * np.maximum(ridge(np.stack([(x + .8 * y) * 30, (y - .6 * x) * 5, z * 6], 1), 1, 2, 33), 0) + .0006 * ridge(q, (11, 7, 11), 2, 35))
        dn = step(1.05, .92, y) * step(.9, 1.1, 1 + (kind != 'quilted') * 1.); wob = b + .16 * noise(np.stack([b * 1.7, y * 3, 0 * y], 1), 1, 37); fall = np.stack([np.cos(wob) * 6.5, np.sin(wob) * 6.5, y * .9], 1); out += (1 - arm) * soft * dn * (.0032 * np.maximum(ridge(fall, 1.6, 2, 39), 0) ** 1.5 + .0010 * ring(y, b, 9, 2.0, 41)); return out
    return f
