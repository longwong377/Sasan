"""The head: skull masses, features, lids that close over real eyeballs, and a mouth with an inside.

`head(c)` is the closed outside, which helmets and hair are fitted to. `head(c, True)` also opens eyes and mouth.
"""
import numpy as np
from sdf import Clay, axis, rot

EYE = np.array([.0320, 1.6545, -.0697]); BALL = .0122          # middle and radius of the eyeball
MOUTH = 1.5785                                                 # height of the line between the lips
def grid(step=.0044, face=.00125):
    """Fine clay for face and hands, coarse elsewhere. Half a body: x from 0."""
    X = axis(0, .74, step, [(0, .088), (.50, .70)], .0013); Y = axis(-.012, 1.79, step, [(1.548, 1.69), (.80, 1.0)], .0014); Z = axis(-.225, .16, step, [(-.122, -.058), (-.040, .040)], .0014); return X, Y, Z

def region(c, lo, hi, fn, mode=0, k=.002):
    """Blend in any shape given as a distance function of (|x|, y, z)."""
    s = c._span(np.array(lo, float), np.array(hi, float)); sl = (slice(*s[0:2]), slice(*s[2:4]), slice(*s[4:6])); x, y, z = np.meshgrid(c.X[sl[0]], c.Y[sl[1]], c.Z[sl[2]], indexing='ij', sparse=True); v = fn(np.abs(x), y, z); d = c.d[sl]
    if mode == 0: h = np.maximum(k - np.abs(d - v), 0) / k; r = np.minimum(d, v) - h * h * k * .25
    else: h = np.maximum(k - np.abs(d + v), 0) / k; r = np.maximum(d, -v) + h * h * k * .25
    c.d[sl] = r.astype(np.float32)

def lids(x):
    """Height of the upper and lower lid edge above the middle of the eye, with the eyes open."""
    t = np.clip((x - .0178) / (.0468 - .0178), 0, 1); up = .0050 * np.sin(np.pi * t ** .80) ** .72; lo = -.0042 * np.sin(np.pi * t ** 1.22) ** .80; slant = -.0011 + .0022 * t; return up + slant, lo + slant
def lips(x):
    """Height of the mouth line, and half the gap between the lips as modelled (parted)."""
    t = np.clip(x / .0262, 0, 1); return MOUTH + .0009 * np.cos(np.pi * 2.1 * t) - .0008 * t ** 2 - .0003, .0016 * np.sqrt(np.maximum(1 - t ** 2.2, 0))

def head(c, inner=False):
    b = c.ball; l = c.line; cut = c.carve; cl = c.carve_line
    # skull: brow, crown, back, sides of the forehead
    b((0, 1.690, .014), (.0755, .078, .0945), .01); b((0, 1.695, -.030), (.0640, .050, .0540), .022); b((0, 1.672, .052), (.062, .060, .056), .02)
    b((0, 1.612, -.036), (.050, .058, .048), .02); b((0, 1.640, .010), (.0655, .052, .060), .03)
    cut((.0835, 1.6900, -.0440), (.0150, .032, .034), .022)                                                    # temple
    # jaw: angle, body, chin
    l([(.0600, 1.622, .010), (.0585, 1.586, .002), (.0470, 1.560, -.034), (.0285, 1.5465, -.066), (.010, 1.5435, -.0785)], [.0110, .0125, .0115, .0110, .0115], .015)
    b((.0095, 1.5475, -.0830), (.0130, .0125, .0120), .009); b((0, 1.560, -.060), (.032, .022, .024), .016, both=False)
    b((.0480, 1.598, -.018), (.0145, .034, .028), .018)                                                       # chewing muscle
    # cheek: bone from the ear forward, the flat plane below it, the soft part beside the mouth
    l([(.0670, 1.640, .006), (.0620, 1.6395, -.026), (.0515, 1.6340, -.0520), (.0375, 1.6245, -.0680)], [.0060, .0078, .0108, .0098], .020)
    b((.0330, 1.6040, -.0670), (.0175, .0220, .0140), .018); b((.0470, 1.6060, -.0390), (.0090, .0250, .0210), .022); b((.0270, 1.5840, -.0700), (.0110, .0140, .0120), .012); 
    # brow ridge, heavier toward the nose
    l([(.0580, 1.6690, -.0525), (.0440, 1.6765, -.0735), (.0230, 1.6740, -.0878), (.0080, 1.6695, -.0895)], [.0060, .0076, .0084, .0070], .010)
    cut((.0325, 1.6555, -.0958), (.0200, .0125, .0158), .012); cut((.0170, 1.6590, -.0935), (.0060, .0110, .0080), .008)
    # nose: high bridge, slight hook, rounded tip, wings with a crease behind them
    l([(0, 1.6720, -.0850), (0, 1.6560, -.0935), (0, 1.6400, -.1040), (0, 1.6260, -.1105)], [.0068, .0062, .0068, .0070], .009, both=False)
    l([(.0050, 1.6580, -.0850), (.0088, 1.6400, -.0900), (.0110, 1.6240, -.0940)], [.0068, .0085, .0084], .010)
    b((.0018, 1.6160, -.1128), (.0056, .0058, .0062), .007); b((0, 1.6085, -.1055), (.0034, .0040, .0090), .004, both=False)
    l([(.0090, 1.6190, -.1040), (.0138, 1.6150, -.0990), (.0145, 1.6095, -.0950), (.0110, 1.6065, -.0955)], [.0044, .0046, .0043, .0034], .0045)
    cl([(.0108, 1.6245, -.1035), (.0180, 1.6185, -.0955), (.0185, 1.6090, -.0905)], [.0009, .0013, .0011], .0040)
    # muzzle and lips
    b((0, 1.5880, -.0770), (.0290, .0240, .0195), .014, both=False); l([(.0062, 1.6030, -.0955), (.0058, 1.5905, -.0965)], [.0026, .0028], .006); cl([(0, 1.6020, -.1025), (0, 1.5910, -.1022)], [.0008, .0014], .006, both=False)
    l([(.0265, 1.5782, -.0800), (.0170, 1.5812, -.0905), (.0080, 1.5838, -.0958), (.0040, 1.5842, -.0972), (0, 1.5828, -.0972)], [.0016, .0030, .0038, .0040, .0038], .0036)
    l([(.0260, 1.5776, -.0800), (.0160, 1.5742, -.0895), (.0070, 1.5722, -.0945), (0, 1.5724, -.0950)], [.0018, .0040, .0052, .0052], .0040)
    cl([(.0205, 1.5870, -.0935), (.0085, 1.5905, -.1010)], [.0008, .0008], .0030)
    cl([(.0190, 1.5650, -.0890), (.0080, 1.5605, -.0930), (0, 1.5600, -.0935)], [.0026, .0036, .0036], .008); cl([(.0275, 1.5790, -.0830), (.0310, 1.5745, -.0790)], [.0010, .0008], .006)
    cl([(.0195, 1.6125, -.0935), (.0275, 1.6000, -.0890), (.0330, 1.5850, -.0815), (.0345, 1.5740, -.0765)], [.0005, .0008, .0005, .0003], .013)          # fold from nose to mouth
    b((.0100, 1.5790, -.0560), (.016, .014, .020), .010)
    # eyelids: a skin over the ball, a crease above, the bag below, the inner corner
    b(EYE + [0, 0, .0006], .0146, .0085); region(c, (0, 1.630, -.110), (.065, 1.680, -.050), lambda x, y, z: np.sqrt((x - EYE[0]) ** 2 + (y - EYE[1]) ** 2 + (z - EYE[2]) ** 2) - .0140, 0, .0030)
    cl([(.0165, 1.6600, -.0850), (.0225, 1.6655, -.0870), (.0320, 1.6680, -.0862), (.0420, 1.6652, -.0800), (.0500, 1.6590, -.0710)], [.0006, .0011, .0013, .0012, .0008], .0040)
    l([(.0190, 1.6680, -.0870), (.0320, 1.6718, -.0868), (.0470, 1.6680, -.0755)], [.0030, .0036, .0032], .006)
    cl([(.0190, 1.6460, -.0845), (.0290, 1.6405, -.0835), (.0420, 1.6430, -.0760)], [.0004, .0006, .0004], .0060); b((.0165, 1.6530, -.0800), (.0040, .0036, .0040), .004)
    # ear: shell, rim, inner fold, hollow, flap, lobe
    R = rot(y=-22, x=-8); b((.0775, 1.6460, .0180), (.0066, .0300, .0185), .006, R)
    l([(.0745, 1.6430, .0010), (.0770, 1.6580, -.0010), (.0815, 1.6735, .0070), (.0858, 1.6760, .0190), (.0880, 1.6660, .0305), (.0868, 1.6480, .0320), (.0820, 1.6300, .0230)], [.0026, .0030, .0034, .0036, .0036, .0034, .0034], .0036)
    b((.0780, 1.6205, .0110), (.0040, .0095, .0080), .005, R); l([(.0845, 1.6640, .0190), (.0862, 1.6520, .0225), (.0830, 1.6360, .0170), (.0790, 1.6290, .0070)], [.0022, .0026, .0026, .0020], .0030)
    cut((.0860, 1.6420, .0090), (.0050, .0115, .0066), .003, R); cl([(.0820, 1.6640, .0060), (.0870, 1.6695, .0180), (.0888, 1.6570, .0265), (.0870, 1.6400, .0245)], .0012, .0024); b((.0755, 1.6430, -.0010), (.0034, .0058, .0040), .003)
    if not inner: return c
    # socket, opening between the lids, nostril, mouth
    region(c, (.010, 1.630, -.090), (.055, 1.680, -.045), lambda x, y, z: np.sqrt((x - EYE[0]) ** 2 + (y - EYE[1]) ** 2 + (z - EYE[2]) ** 2) - (BALL + .0003), 1, .0004)
    def almond(x, y, z): u, w = lids(x); h = y - EYE[1]; m = (u + w) / 2; e = np.maximum(np.abs(x - .0323) - .0150, 0); return np.maximum(np.abs(h - m) - (u - w) / 2 + 1.2 * e, z + .0705)
    region(c, (.012, 1.640, -.110), (.052, 1.670, -.060), almond, 1, .0012)
    region(c, (0, 1.595, -.112), (.016, 1.614, -.085), lambda x, y, z: np.sqrt(((x - .0068) / .0036) ** 2 + ((y - 1.6050 - .22 * (z + .100)) / .0064) ** 2 + ((z + .1015) / .0058) ** 2) * .004 - .004, 1, .0016)
    def slit(x, y, z): m, g = lips(x); return np.maximum(np.abs(y - m) - g + 1.5 * np.maximum(x - .0262, 0), z + .072)
    region(c, (0, 1.560, -.115), (.035, 1.595, -.060), slit, 1, .0026)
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
