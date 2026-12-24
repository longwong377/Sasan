"""Every garment and piece of soft armour: how thick, how loose, where it ends."""
import numpy as np
from shell import *
from noise import ridge

def ang(B): return np.arctan2(B.x, -B.z + .01)
def ripple(B, seed, f): p = np.stack(np.broadcast_arrays(B.x, B.y, B.z), -1).reshape(-1, 3); return fbm(p, f, 2, seed).reshape(np.broadcast(B.x, B.y, B.z).shape).astype(np.float32)
def cone(B, top, bot, rt, rb, folds=0, k=9, seed=3, pw=1.0, c=.01):
    """A hanging skirt: an oval that widens downward, with folds that deepen toward the hem."""
    t = np.clip((top - B.y) / (top - bot), 0, 1.15) ** pw; rx, rz = rt[0] + (rb[0] - rt[0]) * t, rt[1] + (rb[1] - rt[1]) * t; a = np.arctan2(B.x, -(B.z - c)); w = ripple(B, seed, 5)
    pl = lambda q: 1 - 2 * np.abs(np.sin(q / 2)) ** .8     # pleats: broad rounded backs with narrow valleys between
    f = 1 + folds * t ** .8 * (pl(a * k + 2.2 * w + 1.2 * t) * .62 + np.cos(a * k * 1.9 + 1.7 + 3 * w) * .30 + pl(a * (k * 2 + 1) + 4 * w) * .16); r = np.sqrt((B.x / rx) ** 2 + ((B.z - c) / rz) ** 2); return ((r - f) * np.minimum(rx, rz)).astype(np.float32)

def folds(y, a, seed, freq=24, slant=1.2):
    """Irregular folds that wrap around a limb: y along it, a around it."""
    y, a = np.broadcast_arrays(y, a); s = np.sin(a + seed); p = lambda f, k: np.stack([(y * f + slant * s).ravel(), np.cos(a).ravel() * k, np.sin(a).ravel() * k], 1)
    n = ridge(p(freq, 1.1), 1, 1, seed) * .65 + noise(p(freq * 2.1, 1.7), 1, seed + 5) * .35; return n.reshape(y.shape).astype(np.float32)
wrist = lambda v, end: np.where(v[:, 0] > .30, -((v - S) @ UA.R)[:, 1] - end, -9)
collar = lambda v, y0, tilt=.35: v[:, 1] - y0 - tilt * (v[:, 2] - .02) - 3 * np.maximum(np.hypot(v[:, 0], v[:, 2] - .02) - .098, 0)
low = lambda v, y0: np.where(v[:, 0] > .33, -9, y0 + .006 * np.sin(np.arctan2(v[:, 0], -v[:, 2]) * 5 + 1) - v[:, 1])

def trousers(B):
    y = B.l[1]; a = np.arctan2(B.l[0], -B.l[2])
    loose = .009 + .026 * st_(.05, .22, y) * (1 - st_(.44, .54, y)) + .022 * st_(.46, .55, y) * (1 - st_(.60, .645, y)); amp = .0075 * st_(.06, .28, y) * (1 - .4 * st_(.62, .645, y))
    d = np.minimum(B.legsoft, B.soft + .012) - loose - folds(y, a, 11, 17, 1.6) * amp; d = np.maximum(d, B.y - 1.06)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum(-((v - H) @ TH.R)[:, 1] - .645, v[:, 1] - 1.03)

def tunic(B, hem=.50, flare=(.252, .232)):
    y = B.a[1]; w = ripple(B, 21, 7); a = np.arctan2(B.a[0], -B.a[2])
    sl = .010 + .007 * st_(.02, .20, y) * (1 - st_(.36, .50, y)) + .010 * st_(.38, .46, y) * (1 - st_(.485, .505, y)); amp = .0070 * st_(.06, .24, y) * (1 - .8 * st_(.485, .505, y))
    d = smin(B.soft - .013 - .004 * w, B.armsoft - sl - folds(y, a, 21, 21, 1.4) * amp, .035); sk = cone(B, 1.05, hem, (.152, .124), flare, .100, 9, 23, .85); d = smin(d, np.where(B.y < 1.07, sk, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .03)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .512), low(v, hem + .012), collar(v, 1.500)])

def smock(B, hem=.47):
    """The same coat cut loose, for men with nothing over it: it hides the chest beneath, blouses over the belt and hangs in folds."""
    y = B.a[1]; a = np.arctan2(B.a[0], -B.a[2]); w = ripple(B, 61, 6); c = .004
    sl = .013 + .013 * st_(.02, .20, y) * (1 - st_(.38, .50, y)) + .012 * st_(.38, .46, y) * (1 - st_(.485, .505, y)); amp = .0100 * st_(.05, .22, y) * (1 - .8 * st_(.485, .505, y)); sleeve = B.armsoft - sl - folds(y, a, 63, 19, 1.8) * amp
    h = [.98, 1.045, 1.066, 1.09, 1.13, 1.20, 1.30, 1.37, 1.42, 1.46]; Y = np.broadcast_to(B.y, B.soft.shape); rx, rz, zc = (np.interp(Y, h, v).astype(np.float32) for v in ([.172, .154, .152, .174, .190, .190, .187, .176, .150, .110], [.124, .106, .103, .129, .142, .142, .140, .128, .104, .080], [.006, .004, .003, .001, .002, .004, .002, .004, .012, .018]))
    t = np.arctan2(B.x, -(B.z - .004)); up = st_(1.07, 1.10, B.y) * (1 - st_(1.16, 1.40, B.y)); lean = t + 1.6 * (B.y - 1.07) * np.sign(B.x)
    # gathered at the belt, the pleats spreading and dying out toward the chest; two long pulls run from the armpits
    f = 1 + (.030 * np.cos(lean * 11 + 2.6 * w) + .020 * np.cos(lean * 19 + 1.3 + 3 * w)) * up + .018 * w; pull = np.exp(-((np.abs(B.x) - .150 + .55 * (1.36 - B.y)) / .016) ** 2) * st_(1.12, 1.20, B.y) * (1 - st_(1.30, 1.38, B.y))
    hull = ((np.sqrt((B.x / rx) ** 2 + ((B.z - zc) / rz) ** 2) - f) * np.minimum(rx, rz)).astype(np.float32) - .006 * pull; hull = np.where((Y > .97) & (Y < 1.46), hull, 1).astype(np.float32) + np.maximum(1.0 - Y, 0) * 1.5
    d = smin(smin(B.soft - .016 + .013 * np.exp(-((B.y - 1.062) / .022) ** 2), hull, .022), sleeve, .045); sk = cone(B, 1.05, hem, (.156, .128), (.262, .244), .120, 10, 67, .85); d = smin(d, np.where(B.y < 1.07, sk, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .022)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .512), low(v, hem + .012), collar(v, 1.500)])

def mail(B, sleeve=.33, hem=.655, off=.0175):
    y = B.a[1]; w = ripple(B, 31, 6); sl = off + .006 * st_(.05, .2, y); a = np.arctan2(B.a[0], -B.a[2])
    d = smin(B.soft - off - .003 * w, B.armsoft - sl - folds(y, a, 31, 18, 1.0) * .0045 * st_(.06, .2, y), .045); sk = cone(B, 1.05, hem, (.160, .131), (.214, .195), .075, 8, 33, .9); d = smin(d, np.where(B.y < 1.07, sk, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .03)
    # belted: drawn in at the waist
    d = d + .010 * np.exp(-((B.y - 1.065) / .018) ** 2)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, sleeve), low(v, hem + .012), collar(v, 1.505)])

def cuirass(B):
    """Laced lamellae around the chest and belly, hung from the shoulders."""
    d = B.soft - .0295; d = d + .007 * np.exp(-((B.y - 1.065) / .022) ** 2); fl = cone(B, 1.05, .80, (.170, .142), (.202, .185), 0, 1, 1, .9); d = smin(d, np.where(B.y < 1.07, fl, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .025)
    def clip(v):
        x, y, z = v.T; arm = .110 - np.hypot(x - .250, (y - 1.400) / 1.45); neck = y - (1.420 + .30 * np.maximum(z, -.03) + 2.2 * np.clip(x - .075, 0, .03)); return np.maximum.reduce([.812 - y, arm, neck, x - .235])
    return Field(B, d.astype(np.float32)), clip
def shoulders(B):
    """Lamellar flaps over the upper arm."""
    y = B.a[1]; a = np.arctan2(B.a[0], -B.a[2]); d = smin(B.armsoft - .026 - .006 * st_(.02, .16, y), B.soft - .033, .05)
    def clip(v):
        l = (v - S) @ UA.R; ay = -l[:, 1]; out = np.arctan2(np.abs(l[:, 2]), l[:, 0]); return np.maximum.reduce([ay - .185, -ay - .035, out - 1.95, .168 - v[:, 0]])
    return Field(B, d.astype(np.float32)), clip

def aventail(B):
    """Mail curtain: hangs from the helmet rim, over the face below the eyes, onto the shoulders."""
    h = np.minimum(B.head, B.trunk + .012); r = np.sqrt((B.x / 1.0) ** 2 + ((B.z - .004) / 1.10) ** 2); t = np.clip((1.655 - B.y) / .22, 0, 1); hang = (r - (.097 + .022 * t + .056 * t ** 2.6)); w = ripple(B, 41, 8); a = np.arctan2(B.x, -B.z)
    d = smin(h - .016, hang.astype(np.float32) - .0045 * t * np.cos(a * 9 + 2 * w), .03); d = np.maximum(d, B.y - 1.72)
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
    t = np.clip((z + .200) / .275, 0, 1); half = np.interp(t, [0, .06, .16, .30, .46, .66, .84, .95, 1], [.004, .017, .031, .0425, .0415, .0325, .0335, .025, .004]); mid = np.interp(t, [0, .3, .6, 1], [-.004, .008, .004, .0]); top = np.interp(t, [0, .10, .30, .45, .62, .80, 1], [.030, .040, .060, .078, .110, .125, .09])
    u = (q[0] - mid) / half; w = np.maximum(q[1] - .012, 0) / top; r = np.sqrt(np.abs(u) ** 2.4 + w ** 2.2 + 1e-6) - 1; over = np.maximum(-.202 - z, z - .078); foot = np.maximum(r * np.minimum(half, .032) * .9, over).astype(np.float32)
    from scipy.ndimage import gaussian_filter as G; foot = G(foot, 1.6, mode='nearest')
    crease = .0022 * np.sin(z * 150 + 2 * np.sin(q[0] * 60)) * st_(-.115, -.09, z) * st_(-.03, -.06, z) * st_(.02, .05, q[1])
    leg = B.legsoft - .0085 - .010 * st_(.60, .52, y) - folds(y, a, 51, 26, 1.0) * .0042 * st_(.66, .76, y); d = smin(leg, foot + crease, .028); d = np.maximum(d, .004 - B.y)
    edge = np.maximum(np.abs(u) * half - half, 0); sole = np.maximum(np.maximum((np.abs(u) - 1) * half - .0045, over - .004), np.abs(B.y - .007) - .007); heel = np.maximum(np.maximum((np.abs(u) - 1) * half - .002, .018 - z), np.maximum(z - .078, np.abs(B.y - .006) - .012)); d = np.minimum(np.minimum(d, sole), heel)
    return Field(B, d.astype(np.float32)), lambda v: v[:, 1] - .415 - .25 * (v[:, 2] < 0) * np.abs(v[:, 2])
def greaves(B):
    """Laminated shin guards over the boots."""
    d = B.legsoft - .024 - .004 * np.exp(-((B.l[1] - .47) / .02) ** 2)
    def clip(v): l = (v - H) @ TH.R; y = -l[:, 1]; a = np.arctan2(np.abs(l[:, 0] - .002), -l[:, 2]); return np.maximum.reduce([y - .775, .445 + .05 * np.clip(a, 0, 2) ** 2 * .35 - y, a - 1.95])
    return Field(B, d.astype(np.float32)), clip
def vambraces(B):
    """Laminated tubes over the forearms."""
    y = B.a[1]; d = B.armsoft - .0205 - .006 * st_(.44, .33, y)
    def clip(v): l = (v - S) @ UA.R; return np.maximum.reduce([-l[:, 1] - .520, l[:, 1] + .325 + .10 * np.maximum(-l[:, 2], 0), np.hypot(l[:, 0], l[:, 2]) - .13])
    return Field(B, d.astype(np.float32)), clip
def longcoat(B, under_=None):
    """Knee-length lamellar coat, split for riding."""
    d = B.soft - .0245; d = d + .008 * np.exp(-((B.y - 1.065) / .022) ** 2); fl = cone(B, 1.05, .46, (.168, .140), (.240, .220), .055, 7, 1, .85); d = smin(d, np.where(B.y < 1.07, fl, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .025); arm = B.armsoft - .022 - .006 * st_(.02, .16, B.a[1]); d = smin(d, arm, .04)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .215), low(v, .475), collar(v, 1.495)])
def quilted(B):
    """Padded coat for men who cannot afford iron."""
    d = B.soft - .021; d = d + .008 * np.exp(-((B.y - 1.065) / .022) ** 2); fl = cone(B, 1.05, .60, (.165, .135), (.224, .204), .045, 7, 1, .85); d = smin(d, np.where(B.y < 1.07, fl, 1).astype(np.float32) + np.maximum(B.y - 1.03, 0) * 1.5, .025); d = smin(d, B.armsoft - .019, .04)
    return Field(B, d.astype(np.float32)), lambda v: np.maximum.reduce([wrist(v, .235), low(v, .612), collar(v, 1.500)])
def neckmail(B):
    """Mail curtain with an open face."""
    F, _ = aventail(B)
    def clip(v): x, y, z = v.T; a = np.arctan2(np.abs(x), -z); return np.maximum.reduce([y - 1.690, 1.430 - .018 * np.abs(np.sin(a * 7)) - y, (1.02 - .55 * step(1.56, 1.48, y)) - a])
    return F, clip
