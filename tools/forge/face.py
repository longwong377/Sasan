"""The head: skull masses, features, lids that close over real eyeballs, and a mouth with an inside.

`head(c)` is the closed outside, which helmets and hair are fitted to. `head(c, True)` also opens eyes and mouth.
"""
import numpy as np
from numba import njit, prange
from sdf import Clay, axis, rot

EYE = np.array([.0320, 1.6545, -.0697]); BALL = .0122          # middle and radius of the eyeball
MOUTH = 1.5785                                                 # height of the line between the lips
def grid(step=.0044):
    """Fine clay for face and hands, coarse elsewhere. Half a body: x from 0."""
    X = axis(0, .74, step, [(0, .092), (.50, .70)], .0011); Y = axis(-.012, 1.79, step, [(1.546, 1.69), (.80, 1.0)], .0011); Z = axis(-.225, .16, step, [(-.122, -.058), (-.045, .040)], .0011); return X, Y, Z

def region(c, lo, hi, fn, mode=0, k=.002):
    """Blend in any shape given as a distance function of (|x|, y, z)."""
    s = c._span(np.array(lo, float), np.array(hi, float)); sl = (slice(*s[0:2]), slice(*s[2:4]), slice(*s[4:6])); x, y, z = np.meshgrid(c.X[sl[0]], c.Y[sl[1]], c.Z[sl[2]], indexing='ij', sparse=True); v = fn(np.abs(x), y, z); d = c.d[sl]
    if mode == 0: h = np.maximum(k - np.abs(d - v), 0) / k; r = np.minimum(d, v) - h * h * k * .25
    else: h = np.maximum(k - np.abs(d + v), 0) / k; r = np.maximum(d, -v) + h * h * k * .25
    c.d[sl] = r.astype(np.float32)

@njit(parallel=True, fastmath=True, cache=True)
def _stroke(d, X, Y, Z, i0, i1, j0, j1, k0, k1, P, W, A, kind, side):
    n = len(P) - 1
    for i in prange(i0, i1):
        for j in range(j0, j1):
            for l in range(k0, k1):
                if d[i, j, l] > .02 or d[i, j, l] < -.02: continue
                px, py, pz = X[i], Y[j], Z[l]; best = 1e9; w = 0.; a = 0.; ux = uy = uz = 0.
                for s in range(n):
                    bx, by, bz = P[s + 1, 0] - P[s, 0], P[s + 1, 1] - P[s, 1], P[s + 1, 2] - P[s, 2]; qx, qy, qz = px - P[s, 0], py - P[s, 1], pz - P[s, 2]; L = bx * bx + by * by + bz * bz
                    t = (qx * bx + qy * by + qz * bz) / L if L > 1e-14 else 0.0; t = 0.0 if t < 0 else 1.0 if t > 1 else t
                    qx -= bx * t; qy -= by * t; qz -= bz * t; r2 = qx * qx + qy * qy + qz * qz
                    if r2 < best: best = r2; w = W[s] + (W[s + 1] - W[s]) * t; a = A[s] + (A[s + 1] - A[s]) * t; ux, uy, uz = qx, qy, qz
                r = np.sqrt(best) / w
                if r > 3.2: continue
                k = np.exp(-r * r) if kind != 1 else np.exp(-1.6 * r) * (1 - r / 3.2)
                if kind == 2: k *= .5 + .5 * np.tanh(2.6 * (ux * side[0] + uy * side[1] + uz * side[2]) / w)
                d[i, j, l] -= a * k
def stroke(c, pts, wide, high, kind=0, side=(0, 1, 0), n=7):
    """A sculptor's tool drawn along a curve: raises (or, below 0, presses in) the skin by `high`, over a width `wide`. kind 0 soft, 1 pinched to a sharp line, 2 only on one side of the line."""
    pts = np.asarray(pts, float); k = len(pts); W = np.broadcast_to(np.asarray(wide, float), (k,)); A = np.broadcast_to(np.asarray(high, float), (k,)); q = np.concatenate([pts, W[:, None], A[:, None]], 1); e = np.concatenate([[2 * q[0] - q[1]], q, [2 * q[-1] - q[-2]]]) if k > 1 else np.repeat(q, 4, 0); o = []
    for i in range(max(k - 1, 1)):
        a, b, g, d = e[i:i + 4]
        for t in np.linspace(0, 1, n, endpoint=False): o.append(.5 * (2 * b + (g - a) * t + (2 * a - 5 * b + 4 * g - d) * t * t + (3 * b - a - 3 * g + d) * t ** 3))
    o.append(q[-1]); o = np.array(o); P, W, A = o[:, :3], np.maximum(o[:, 3], 1e-4), o[:, 4]; m = W.max() * 3.2
    at = lambda q: c.sample(np.stack([np.abs(q[:, 0]) if c.X[0] >= -.01 else q[:, 0], q[:, 1], q[:, 2]], 1)); h = .0016
    for _ in range(3): g = np.stack([at(P + np.eye(3)[i] * h) - at(P - np.eye(3)[i] * h) for i in range(3)], 1); P = P - g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9) * np.clip(at(P), -.004, .004)[:, None]     # the tool rides on the skin
    sd = np.asarray(side, float); sd = sd / np.linalg.norm(sd)
    for g in (1, -1) if c.X[0] < -.01 else (1,):
        F = np.array([g, 1., 1.]); Q = P * F; sp = c._span(Q.min(0) - m, Q.max(0) + m)
        if g == 1 and c.X[0] >= -.01: sp[0] = 0 if Q[:, 0].min() - m <= c.X[0] else sp[0]
        if sp[0] < sp[1] and sp[2] < sp[3] and sp[4] < sp[5]: _stroke(c.d, c.X, c.Y, c.Z, *sp, Q, W, A, kind, sd * F)

def lids(x):
    """Height of the upper and lower lid edge above the middle of the eye, with the eyes open."""
    t = np.clip((x - .0178) / (.0468 - .0178), 0, 1); up = .0053 * np.sin(np.pi * t ** 1.04) ** .66; lo = -.0052 * np.sin(np.pi * t ** 1.18) ** .78; slant = -.0014 + .0034 * t; return up + slant, lo + slant
def lips(x):
    """Height of the mouth line, and half the gap between the lips as modelled (parted)."""
    t = np.clip(x / .0262, 0, 1); return MOUTH + .0008 * np.cos(np.pi * 2.1 * t) - .0010 * t ** 2 - .0003, .0013 * np.sqrt(np.maximum(1 - t ** 2.2, 0))
def border(x):
    """Edge of the red of the lips, above and below the mouth line."""
    return np.interp(x, [0, .0035, .0065, .012, .019, .0255], [.0070, .0084, .0088, .0070, .0042, .0004]), np.interp(x, [0, .008, .016, .022, .0258], [.0118, .0115, .0086, .0046, .0004])

NOSE_Y = [1.598, 1.606, 1.612, 1.618, 1.625, 1.633, 1.642, 1.650, 1.658, 1.665, 1.672, 1.682]
def bridge(x, y, z):
    """The nose above its tip: ridge line, the slope of its walls, and how it runs out into the cheeks, as a height over the face."""
    top = np.interp(y, NOSE_Y, [-.0960, -.1015, -.1090, -.1125, -.1115, -.1078, -.1038, -.0998, -.0948, -.0915, -.0915, -.0925]); low = np.interp(y, NOSE_Y, [-.0900, -.0890, -.0885, -.0875, -.0860, -.0835, -.0805, -.0785, -.0770, -.0790, -.0840, -.0900]); w = np.interp(y, NOSE_Y, [.0090, .0100, .0104, .0104, .0102, .0100, .0098, .0092, .0082, .0082, .0100, .0140])
    t = np.abs(x) / w; s = 1 - np.exp(-t ** 2.5 * .95); h = top + (low - top) * s + 2.2 * np.maximum(np.abs(x) - 1.25 * w, 0) + 60 * np.maximum(np.abs(x) - 1.25 * w, 0) ** 2; g = (top - low) / w * 1.05 * np.minimum(t, 1.2); return np.maximum((h - z) / np.sqrt(1 + (g * np.exp(-(t - .8) ** 2 * 3)) ** 2), np.maximum(1.603 - y, y - 1.678))

def nostril(x, y, z):
    """The hole in a nose: below 0 inside it."""
    Y = y - 1.6085; Z = z + .1015; X = x - .0080 + .20 * Z + .30 * Y; return np.sqrt((X / .0035) ** 2 + (Y / .0085) ** 2 + ((Z - .20 * Y) / .0060) ** 2) * .004 - .004

def head(c, inner=False):
    b = c.ball; l = c.line; cut = c.carve; cl = c.carve_line; s = lambda *a, **k: stroke(c, *a, **k)
    # skull: brow, crown, back, sides of the forehead
    b((0, 1.690, .014), (.0755, .078, .0945), .01); b((0, 1.695, -.030), (.0640, .050, .0540), .022); b((0, 1.672, .052), (.062, .060, .056), .02)
    b((0, 1.612, -.036), (.048, .058, .048), .02); b((0, 1.640, .010), (.0655, .052, .060), .03)
    cut((.0845, 1.6860, -.0470), (.0150, .030, .032), .024)                                                    # temple
    # jaw: angle, body, chin
    l([(.0585, 1.622, .010), (.0545, 1.588, .003), (.0420, 1.5620, -.034), (.0250, 1.5480, -.064), (.010, 1.5440, -.0775)], [.0110, .0118, .0106, .0104, .0112], .013)
    b((.0085, 1.5480, -.0825), (.0130, .0125, .0125), .010); b((0, 1.560, -.060), (.030, .022, .024), .016, both=False)
    b((.0465, 1.598, -.014), (.0135, .032, .024), .016)                                                       # chewing muscle
    # cheek: bone from the ear forward, the soft part beside the nose and mouth
    l([(.0670, 1.640, .006), (.0625, 1.6400, -.024), (.0530, 1.6365, -.0480), (.0400, 1.6290, -.0655)], [.0060, .0074, .0096, .0092], .018)
    b((.0320, 1.6070, -.0660), (.0180, .0235, .0150), .018); b((.0430, 1.6050, -.0430), (.0090, .0230, .0220), .020); b((.0270, 1.5840, -.0690), (.0120, .0150, .0130), .012)
    # brow: two arches that rise from the nose and run out over the outer corner of the eye
    l([(.0565, 1.6640, -.0540), (.0500, 1.6712, -.0670), (.0360, 1.6742, -.0808), (.0205, 1.6722, -.0874), (.0070, 1.6695, -.0870)], [.0060, .0070, .0080, .0084, .0076], .013)
    cut((.0315, 1.6550, -.0970), (.0185, .0115, .0150), .009); cut((.0175, 1.6570, -.0925), (.0060, .0100, .0080), .008)
    # muzzle under nose and lips
    b((0, 1.5880, -.0770), (.0290, .0240, .0200), .014, both=False)
    # nose
    region(c, (0, 1.598, -.135), (.040, 1.690, -.055), bridge, 0, .0060)
    b((.0032, 1.6165, -.1100), (.0058, .0060, .0070), .006); b((0, 1.6095, -.1050), (.0032, .0042, .0100), .0040, both=False)
    l([(.0080, 1.6190, -.1045), (.0122, 1.6170, -.0995), (.0143, 1.6118, -.0950), (.0130, 1.6072, -.0938)], [.0036, .0042, .0044, .0034], .0040)
    s([(.0088, 1.6262, -.1085), (.0150, 1.6245, -.1000), (.0192, 1.6175, -.0940), (.0196, 1.6095, -.0905), (.0170, 1.6040, -.0905)], [.0020, .0022, .0024, .0024, .0022], [-.0004, -.0013, -.0019, -.0019, -.0010], 1)
    s([(.0052, 1.6215, -.1170), (.0068, 1.6150, -.1150), (.0070, 1.6105, -.1105)], .0024, [-.0003, -.0006, -.0006]); s([(0, 1.6200, -.1190), (0, 1.6130, -.1180)], .0018, -.0002)
    # lips
    l([(.0262, 1.5783, -.0805), (.0170, 1.5815, -.0905), (.0080, 1.5845, -.0962), (.0040, 1.5850, -.0975), (0, 1.5836, -.0978)], [.0014, .0030, .0041, .0045, .0043], .0036)
    l([(.0258, 1.5774, -.0805), (.0165, 1.5738, -.0895), (.0080, 1.5712, -.0952), (.0030, 1.5712, -.0958), (0, 1.5716, -.0954)], [.0016, .0041, .0059, .0058, .0056], .0036)
    s([(.0050, 1.6040, -.0985), (.0056, 1.5985, -.1000), (.0060, 1.5930, -.1010), (.0056, 1.5890, -.1015)], [.0026, .0028, .0028, .0024], [0, .0005, .0007, .0002]); s([(0, 1.6040, -.1000), (0, 1.5985, -.1005), (0, 1.5930, -.1015), (0, 1.5880, -.1018)], [.0026, .0032, .0036, .0030], [0, -.0006, -.0009, -.0002])
    s([(.0245, 1.5806, -.0845), (.0170, 1.5845, -.0930), (.0085, 1.5872, -.0995), (.0052, 1.5872, -.1012), (.0020, 1.5852, -.1020), (0, 1.5846, -.1020)], .0013, [.0001, .0004, .0006, .0006, .0004, .0004])     # the pale rim of the lip
    s([(.0190, 1.5660, -.0895), (.0090, 1.5615, -.0935), (0, 1.5605, -.0940)], [.0045, .0060, .0062], [-.0014, -.0024, -.0022]); s([(.0285, 1.5782, -.0795)], .0040, -.0020); s([(.0270, 1.5775, -.0815), (.0300, 1.5745, -.0790), (.0315, 1.5700, -.0770)], .0018, [-.0009, -.0006, -.0002], 1); s([(.0350, 1.5790, -.0740)], .0085, .0005)
    s([(0, 1.5490, -.0960), (0, 1.5400, -.0930)], .0035, -.0006); s([(.0190, 1.5530, -.0850)], .0080, -.0006)
    # the fold from nose to mouth: the cheek lies over it
    N = [(.0205, 1.6130, -.0905), (.0262, 1.6030, -.0885), (.0318, 1.5915, -.0830), (.0350, 1.5800, -.0770)]
    s(N, [.0080, .0095, .0095, .0080], [.0010, .0016, .0011, .0002], 2, (1, .7, 0)); s(N[:3], [.0024, .0032, .0040], [-.0008, -.0007, -.0002], 0)
    s([(.0430, 1.6100, -.0660), (.0510, 1.5990, -.0480), (.0550, 1.5890, -.0300)], .0130, [-.0014, -.0021, -.0010]); s([(.0400, 1.6280, -.0745), (.0530, 1.6365, -.0560), (.0640, 1.6410, -.0300)], .0085, [.0008, .0026, .0014])
    b((.0100, 1.5790, -.0560), (.016, .014, .020), .010)
    # eyelids: a skin over the ball
    b(EYE + [0, 0, .0008], .0144, .0075); region(c, (0, 1.630, -.110), (.065, 1.680, -.050), lambda x, y, z: np.sqrt((x - EYE[0]) ** 2 + (y - EYE[1]) ** 2 + (z - EYE[2]) ** 2) - .0141, 0, .0030); b((.0168, 1.6528, -.0780), (.0042, .0034, .0036), .004)
    F = [(.0172, 1.6560, -.0800), (.0225, 1.6622, -.0835), (.0310, 1.6652, -.0838), (.0400, 1.6644, -.0790), (.0482, 1.6596, -.0690)]
    s(F, [.0040, .0052, .0058, .0060, .0050], [.0002, .0012, .0019, .0016, .0004], 2, (0, 1, -.2)); s(F, .0010, [-.0005, -.0010, -.0011, -.0010, -.0004], 1)
    G = [(.0190, 1.6470, -.0810), (.0255, 1.6400, -.0820), (.0345, 1.6370, -.0795), (.0425, 1.6400, -.0725)]
    s(G, [.0036, .0040, .0044, .0036], [-.0010, -.0006, -.0003, 0]); s([(.0230, 1.6460, -.0840), (.0320, 1.6432, -.0835), (.0420, 1.6462, -.0755)], .0034, [.0002, .0004, .0003])
    s([(.0475, 1.6545, -.0690), (.0520, 1.6530, -.0640)], .0022, [-.0006, -.0002])
    # ear: shell, rim, inner fold, hollow, flap, lobe
    R = rot(y=-24, x=-8); b((.0775, 1.6465, .0180), (.0060, .0290, .0180), .006, R); l([(.0800, 1.6660, .0130), (.0828, 1.6640, .0225), (.0828, 1.6500, .0250), (.0800, 1.6370, .0205)], [.0052, .0056, .0056, .0048], .004)      # no daylight between rim and skull
    l([(.0752, 1.6440, .0010), (.0766, 1.6580, -.0005), (.0815, 1.6722, .0070), (.0862, 1.6758, .0190), (.0888, 1.6670, .0305), (.0874, 1.6500, .0325), (.0824, 1.6320, .0230)], [.0020, .0026, .0031, .0033, .0033, .0030, .0028], .0030)
    b((.0785, 1.6215, .0120), (.0038, .0090, .0072), .005, R); cut((.0862, 1.6440, .0100), (.0056, .0112, .0072), .003, R); cut((.0885, 1.6610, .0140), (.0040, .0075, .0065), .003, R)
    s([(.0850, 1.6610, .0060), (.0880, 1.6690, .0170), (.0895, 1.6600, .0258), (.0880, 1.6440, .0268), (.0850, 1.6330, .0205)], .0019, [-.0010, -.0018, -.0018, -.0014, -.0006]); s([(.0868, 1.6690, .0125), (.0880, 1.6590, .0185), (.0878, 1.6480, .0212), (.0860, 1.6380, .0190), (.0835, 1.6320, .0135)], .0019, [.0006, .0022, .0026, .0022, .0012]); s([(.0880, 1.6590, .0185), (.0862, 1.6625, .0105), (.0838, 1.6625, .0055)], .0016, [.0014, .0014, .0004]); s([(.0862, 1.6560, .0110), (.0862, 1.6480, .0125), (.0850, 1.6410, .0095)], .0030, [-.0012, -.0022, -.0016]); b((.0778, 1.6440, -.0002), (.0036, .0062, .0038), .0022); s([(.0825, 1.6320, .0105)], .0022, .0014); s([(.0835, 1.6365, .0065)], .0015, -.0016)
    if not inner: return c
    # socket, opening between the lids, nostril, mouth
    region(c, (.010, 1.630, -.090), (.055, 1.680, -.045), lambda x, y, z: np.sqrt((x - EYE[0]) ** 2 + (y - EYE[1]) ** 2 + (z - EYE[2]) ** 2) - (BALL + .0003), 1, .0004)
    def almond(x, y, z): u, w = lids(x); h = y - EYE[1]; m = (u + w) / 2; e = np.maximum(np.abs(x - .0323) - .0150, 0); return np.maximum(np.abs(h - m) - (u - w) / 2 + 1.2 * e, z + .0705)
    region(c, (.012, 1.640, -.110), (.052, 1.670, -.060), almond, 1, .0009)
    region(c, (0, 1.595, -.115), (.018, 1.616, -.085), nostril, 1, .0010)
    def slit(x, y, z): m, g = lips(x); return np.maximum(np.abs(y - m) - g + 1.5 * np.maximum(x - .0262, 0), z + .072)
    region(c, (0, 1.560, -.115), (.035, 1.595, -.060), slit, 1, .0030)
    region(c, (0, 1.550, -.095), (.032, 1.605, -.030), lambda x, y, z: (np.sqrt((x / .0225) ** 2 + ((y - 1.5790) / .0130) ** 2 + ((z + .0660) / .0195) ** 2) - 1) * .013, 1, .001)
    return c

# ---- How the face moves: which bone carries which skin ---------------------------------------------
JAW = np.array([0, 1.634, -.004])
BONES = {'jaw': JAW, 'lipU': np.array([0, 1.586, -.0965]), 'frown': np.array([0, 1.673, -.088])}
PAIRS = {'corn': np.array([.0262, 1.5782, -.0820]), 'brow': np.array([.0330, 1.6780, -.0770]), 'cheek': np.array([.0360, 1.6170, -.0690]), 'lid': EYE, 'low': EYE, 'eye': EYE}
def _s(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def _g(p, c, r): return np.exp(-(((p - c) / np.asarray(r)) ** 2).sum(1))
def carried(p):
    """Share of every face bone for points with x >= 0: name -> 0..1. What is left stays with the skull."""
    x, y, z = p.T; ax = np.abs(x); m, _ = lips(ax); out = np.maximum(ax - .0262, 0); wide = .0004 + 1.0 * out + .05 * np.maximum(z + .080, 0) * (ax > .0262)
    jaw = _s(wide, -wide, y - m + .55 * out) * _s(.010, -.028, z - .35 * (1.60 - y)) * _s(1.500, 1.532, y - .30 * z * (z > -.06) - .018 * (z <= -.06))
    o = {'jaw': jaw}; above = _s(-.0002, .0004, y - m); o['lipU'] = _g(p, BONES['lipU'], (.0165, .0095, .020)) * above * .95
    o['cornR'] = np.minimum(_g(p, PAIRS['corn'], (.0125, .0115, .018)) * 1.05, .9); o['cheekR'] = _g(p, PAIRS['cheek'], (.0185, .0165, .024)) * .85; o['browR'] = _g(p, PAIRS['brow'], (.0230, .0105, .024)) * .95; o['frown'] = _g(p, BONES['frown'], (.0120, .0120, .018)) * .9
    d = np.linalg.norm(p - EYE, axis=1); u, w = lids(ax); h = y - EYE[1]; mid = (u + w) / 2; side = _s(.0168, .0205, ax) * _s(.0485, .0445, ax) * _s(.0205, .0158, d)
    o['lidR'] = np.where(h > mid, _s(.0150, .0075, h), 0) * side; o['lowR'] = np.where(h <= mid, _s(-.0135, -.0060, h), 0) * side
    for k in ('browR', 'cheekR'): o[k] = o[k] * (1 - o['lidR']) * (1 - o['lowR'])
    # corner and upper lip take their share from the jaw
    o['jaw'] = o['jaw'] * (1 - .55 * o['cornR'] * _s(.016, .024, ax)); t = sum(o.values()); k = np.where(t > 1, 1 / np.maximum(t, 1e-9), 1); return {n: v * k for n, v in o.items()}

# ---- Eyeballs, teeth, tongue: a small mesh of their own ----------------------------------------------
def inside():
    """(points, triangles, picture coordinates, bone names) for both sides. The picture is drawn by the game: 0..1 the ball seen from in front, 2.. gums and teeth, 4.. tongue."""
    V, F, U, J = [], [], [], []; n = 0
    def add(v, f, u, j): nonlocal n; V.append(v); F.append(np.asarray(f) + n); U.append(u); J.extend([j] * len(v)); n += len(v)
    for s, S in ((1, 'R'), (-1, 'L')):
        a = np.concatenate([[0], np.linspace(.14, 1.0, 7), [1.25, 1.55, 2.0]]); k = 20; v, u = [], []
        for t in a:
            for i in range(k): p = i / k * 2 * np.pi; r = BALL * (1 + .055 * max(0, 1 - (t / .52) ** 2)); d = np.array([np.sin(t) * np.cos(p), np.sin(t) * np.sin(p), -np.cos(t)]); v.append(EYE * [s, 1, 1] + d * r); u.append(d[:2] * .5 + .5)
        f = []
        for q in range(len(a) - 1):
            for i in range(k): A, B, C, D = q * k + i, q * k + (i + 1) % k, (q + 1) * k + i, (q + 1) * k + (i + 1) % k; f += [[A, D, C], [A, B, D]] if q else [[A, D, C]]
        add(np.array(v), f, np.array(u), 'eye' + S)
    def arch(y0, y1, up, bone):   # a curved row of teeth, crowns slightly bowed out, gum behind
        k = 40; v, u, f = [], [], []
        for i in range(k + 1):
            a = (i / k * 2 - 1) * 1.35; x, z = .0205 * np.sin(a), -.0660 - .0215 * np.cos(a) + .006; o = np.array([np.sin(a), 0, -np.cos(a)]); tooth = abs(((i / k) * 12) % 1 - .5) * 2; bow = .0009 * (1 - tooth ** 4)
            for q, (t, r) in enumerate(((-.7, -.0010), (0, .0002), (.25, bow + .0006), (.85, bow + .0004), (1, -.0006))): v.append(np.array([x, y0 + (y1 - y0) * t, z]) + o * r); u.append([2 + i / k, (t + .7) / 1.7])
        for i in range(k):
            for q in range(4): A, B, C, D = i * 5 + q, i * 5 + q + 1, (i + 1) * 5 + q, (i + 1) * 5 + q + 1; f += [[A, B, D], [A, D, C]] if up else [[A, D, B], [A, C, D]]
        add(np.array(v), f, np.array(u), bone)
    arch(1.5895, 1.5796, True, 'head'); arch(1.5690, 1.5772, False, 'jaw')
    k = 8; v, u, f = [], [], []
    for i in range(k + 1):
        t = i / k
        for j in range(7): a = j / 6 * 2 - 1; w = .0135 * np.sqrt(max(1 - max(0, (t - .35) / .68) ** 3, .02)); v.append([a * w, 1.5725 + .0040 * (1 - a * a) - .0035 * t * t - .0012 * np.exp(-(a / .15) ** 2), -.045 - .036 * t]); u.append([4 + j / 6, t])
    for i in range(k):
        for j in range(6): A, B, C, D = i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j, (i + 1) * 7 + j + 1; f += [[A, B, D], [A, D, C]]
    add(np.array(v), f, np.array(u), 'jaw'); return np.concatenate(V), np.concatenate(F), np.concatenate(U), J
