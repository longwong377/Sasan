"""The lands of the story as a painted map: true coasts, rivers and ranges, drawn by hand the way a scribe would. Usage: atlas.py
Writes one picture for each part of the story (d_map0..3) and prints the frame of each, for src/game/lands.ts."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import splprep, splev
from scipy.ndimage import gaussian_filter, distance_transform_edt
import mesh as M
LON0, LON1, LAT0, LAT1 = 33.5, 68.5, 24.2, 43.4; K = 150; CO = .83; SS = 2          # pixels to a degree of latitude, before halving
W, H = int((LON1 - LON0) * CO * K) * SS, int((LAT1 - LAT0) * K) * SS
r = np.random.default_rng(3)
P = lambda q: [((a - LON0) * CO * K * SS, (LAT1 - b) * K * SS) for a, b in q]
def curve(q, n=400, s=0, close=False):
    q = np.array(q, float); q = np.vstack([q, q[:1]]) if close else q; t, _ = splprep(q.T, s=s, per=close, k=min(3, len(q) - 1)); u = np.linspace(0, 1, n); return np.array(splev(u, t)).T
def shaky(q, amp=.035, n=700, close=False, seed=1):
    c = curve(q, n, 0, close); g = np.random.default_rng(seed); d = np.stack([gaussian_filter(g.normal(size=n), k, mode='wrap' if close else 'reflect') * np.sqrt(k) for k in (2, 2, 7, 7)]); return c + amp * np.stack([d[0] + 1.6 * d[2], d[1] + 1.6 * d[3]], 1)
INK = (44, 26, 20); LAPIS = (44, 74, 104); DEEP = (26, 44, 76); PAPER = np.array([228, 206, 160.]); FOAM = (196, 208, 206)
SEAS = {
 'med': [(36.2, 36.75), (35.85, 35.9), (35.75, 35.0), (35.95, 34.6), (35.5, 33.8), (35.1, 33.0), (34.85, 32.4), (34.4, 31.5), (33.6, 31.1), (31, 31.4), (28, 31), (28, 36.4), (30.6, 36.8), (31.4, 36.7), (32.4, 36.05), (33.8, 36.2), (34.6, 36.75), (35.5, 36.6)],
 'black': [(29, 41.2), (31.4, 41.3), (33.2, 42.0), (35.0, 42.05), (36.1, 41.6), (37.2, 41.1), (38.4, 40.95), (39.7, 41.0), (41.3, 41.4), (41.7, 42.1), (41.4, 42.8), (40.3, 43.3), (38.9, 44.1), (37, 45.5), (29, 45.5)],
 'caspian': [(47.4, 43.2), (48.3, 42.0), (49.3, 41.0), (50.3, 40.45), (49.5, 40.1), (49.35, 39.2), (48.9, 38.4), (49.1, 37.65), (50.1, 37.4), (50.9, 36.85), (52.3, 36.68), (53.8, 36.9), (54.0, 37.4), (53.8, 38.9), (53.0, 39.7), (52.9, 40.6), (54.3, 41.2), (53.8, 42.0), (52.5, 41.9), (52.6, 42.8), (51.2, 43.2), (50.8, 44.6), (47.6, 45)],
 'gulf': [(48.0, 30.05), (48.9, 30.35), (49.6, 30.1), (50.4, 29.6), (50.9, 28.8), (51.5, 27.95), (52.6, 27.45), (54.2, 26.65), (55.4, 26.8), (56.2, 27.1), (56.95, 26.9), (57.3, 25.85), (59, 25.4), (61.6, 25.15), (64.5, 25.3), (66.6, 25.2), (68.2, 23.8), (69, 22), (58.5, 22), (58.6, 23.6), (57.2, 23.95), (56.5, 24.6), (56.35, 25.6), (56.3, 26.3), (55.6, 25.6), (54.5, 24.6), (53, 24.15), (51.6, 24.3), (51.5, 25.4), (51.2, 26.1), (50.85, 25.5), (50.7, 24.9), (50.15, 25.7), (50.0, 26.7), (49.0, 27.6), (48.5, 28.4), (47.95, 29.3)],
}
LAKES = [((43.0, 38.62), .55, .30), ((45.45, 37.65), .28, .55), ((44.95, 40.35), .16, .30), ((61.4, 31.1), .45, .22), ((53.6, 29.55), .30, .08)]
RIVERS = [
 ([(39.6, 39.75), (39.2, 39.0), (38.5, 38.4), (38.3, 37.6), (38.0, 36.9), (38.2, 36.2), (39.0, 35.9), (40.1, 35.35), (40.9, 34.5), (42.4, 34.2), (43.4, 33.55), (44.1, 33.0), (44.45, 32.3), (45.3, 31.5), (46.3, 31.05), (47.4, 31.0), (48.1, 30.3)], 7),
 ([(39.8, 38.35), (40.9, 37.9), (42.1, 37.35), (43.0, 36.5), (43.35, 35.5), (43.8, 34.6), (44.35, 33.7), (44.6, 33.1), (45.7, 32.65), (46.4, 32.0), (47.4, 31.0)], 7), ([(44.6, 36.9), (43.8, 36.2), (43.4, 35.9)], 4), ([(46.0, 35.6), (45.2, 34.5), (44.6, 33.3)], 4), ([(50.3, 32.1), (49.4, 32.2), (48.9, 32.05), (48.65, 31.4), (48.2, 30.6)], 5), ([(47.0, 34.2), (47.9, 33.2), (48.2, 32.3), (47.9, 31.5)], 4),
 ([(69, 37.3), (67.5, 37.2), (66.0, 37.5), (64.6, 38.3), (63.0, 39.4), (61.6, 40.8), (60.6, 42.0), (59.8, 43.6)], 8), ([(41.6, 39.95), (43.6, 40.05), (44.8, 39.5), (46.0, 38.9), (47.4, 39.4), (48.4, 39.95), (49.3, 39.4)], 5), ([(44.0, 41.4), (45.4, 41.3), (47, 40.5), (48.4, 39.95)], 5), ([(64.3, 34.6), (62.9, 35.6), (62.4, 36.8), (62.0, 38.1)], 4), ([(66.5, 34.3), (64.2, 34.35), (62.1, 34.4), (61.2, 35.6), (61.0, 37.2)], 4), ([(66.5, 33.2), (64.3, 31.5), (62.4, 30.4), (61.6, 31.0)], 5), ([(52.2, 32.5), (51.6, 32.6), (52.6, 32.2)], 3), ([(36.3, 34.2), (36.4, 35.3), (36.0, 36.2)], 3),
]
RANGES = [  # spine, width, how crowded, height of peaks
 ([(44.4, 37.3), (45.6, 36.0), (46.8, 34.9), (48.3, 33.7), (49.9, 32.6), (51.3, 31.2), (52.6, 29.9), (54.2, 28.8), (56.0, 28.1)], 1.35, 250, 1.0), ([(48.4, 38.3), (48.9, 37.2), (50.4, 36.4), (52.1, 36.0), (54.0, 36.3), (56.0, 37.2), (58.2, 37.5), (59.8, 36.9)], .55, 120, 1.15), ([(39.6, 43.6), (42.0, 43.0), (44.5, 42.6), (46.6, 41.9), (48.2, 41.2)], .6, 90, 1.35), ([(33.0, 37.2), (35.0, 37.5), (36.8, 38.0), (38.8, 38.5), (41.0, 38.6), (43.6, 38.1)], .75, 100, 1.0), ([(37, 40.4), (39.5, 40.3), (41.8, 40.6), (43.6, 40.9)], .7, 75, .9), ([(43.8, 39.6), (45.6, 39.4), (47, 38.6)], .8, 55, 1.05), ([(61.2, 34.9), (63.6, 34.9), (66, 34.9), (68.6, 35.4)], .9, 110, 1.25), ([(55.4, 31.4), (57.2, 30.0), (59, 28.9), (61, 28.3)], .55, 60, .85), ([(35.95, 33.2), (36.2, 34.2), (36.3, 35.0)], .14, 16, .7), ([(35.5, 30.4), (35.7, 31.7)], .15, 10, .6), ([(59.6, 34.0), (59.8, 32.6), (60.4, 31.8)], .4, 22, .7), ([(49.4, 34.6), (51, 33.6), (53, 32.6)], .5, 26, .6), ([(66.4, 31.8), (67.4, 29.2), (66.6, 27.0)], .7, 60, .85)]
CITIES = [('Constantinople', 0, 0, 0), ('Istakhr', 52.9, 29.95, 2), ('Shushtar', 48.85, 32.05, 1), ('Ctesiphon', 44.58, 33.1, 3), ('Nineveh', 43.15, 36.36, 1), ('Dara', 40.95, 37.2, 2), ('Ganzak', 46.25, 36.75, 1), ('Hamadan', 48.5, 34.8, 2), ('Rayy', 51.45, 35.6, 2), ('Nihavand', 48.4, 34.15, 0), ('Jalula', 45.2, 34.25, 0), ('Hira', 44.4, 31.9, 1), ('Merv', 62.2, 37.6, 3), ('Edessa', 38.8, 37.15, 2), ('Antioch', 36.2, 36.2, 2), ('Jerusalem', 35.25, 31.8, 2), ('Nishapur', 58.8, 36.2, 1), ('Kerman', 57.0, 30.3, 1), ('Gor', 52.55, 28.85, 1), ('Bactra', 66.9, 36.75, 2), ('Dvin', 44.6, 40.0, 1), ('Damascus', 36.3, 33.5, 2), ('Nisibis', 41.2, 37.05, 0), ('Isfahan', 51.65, 32.65, 1)]
# What each part of the story shows: the frame in degrees, and the road from its first step to its last.
VIEWS = [((41.4, 58.9, 28.5, 38.2), [(53.4, 29.6), (51.0, 30.6), (49.0, 32.1), (48.6, 34.3), (46.5, 36.7)]), ((33.9, 51.9, 31.4, 41.4), [(45.6, 32.3), (43.7, 34.6), (41.3, 36.8), (38.9, 37.5), (40.3, 39.3), (43.2, 36.3)]),
         ((41.2, 58.7, 28.5, 38.2), [(53.2, 30.0), (51.6, 32.8), (51.3, 35.4), (48.5, 34.8), (46.4, 34.2), (44.7, 33.1)]), ((42.4, 65.4, 27.2, 40.0), [(44.6, 32.0), (45.3, 34.2), (48.5, 34.4), (51.6, 35.5), (56.0, 36.4), (59.0, 36.1), (62.2, 37.6)])]
def nz(k, seed=0, oct_=4):
    g = np.random.default_rng(seed); o = np.zeros((H // SS // 2, W // SS // 2)); a = 1.
    for _ in range(oct_): n = gaussian_filter(g.normal(size=o.shape), k, mode='wrap'); o += a * n / n.std(); a *= .55; k = max(.6, k * .45)
    o /= o.std(); return np.asarray(Image.fromarray(o.astype('f4')).resize((W, H), Image.BICUBIC))
def tint(c, k): return tuple(int(max(0, min(255, v * k))) for v in c)
CRAG = [(150, 128, 168), (190, 128, 116), (112, 154, 150), (198, 166, 116), (160, 112, 96), (126, 138, 168)]
def peak(d, x, y, s, c, seed):
    """One crag: a body, a lit side, a shaded side, ledges in ink, snow if it is tall."""
    g = np.random.default_rng(seed); n = 9; R = [(x - s * 1.05, y)]; skew = g.uniform(-.18, .18)
    for i in range(1, n): t = i / n; h = (1 - abs(2 * t - 1) ** 1.35) * (1 + g.uniform(-.13, .13)); R.append((x + (2 * t - 1) * s * 1.0 + skew * h * s, y - h * s * 1.55))
    R.append((x + s * 1.05, y)); top = min(R, key=lambda q: q[1]); d.polygon(R, fill=c); i = R.index(top)
    d.polygon(R[i:] + [(x + s * .10, y)], fill=tint(c, .76)); d.polygon([top] + [R[j] for j in range(i - 1, max(-1, i - 4), -1)] + [(x - s * .28, y - s * .55), (x - s * .05, y - s * .9)], fill=tint(c, 1.18))
    for k in range(3): u = .28 + .2 * k; a = (x - s * (.75 - .55 * u) , y - s * 1.45 * u); d.line([a, (a[0] + s * .22, a[1] + s * .10), (a[0] + s * .42, a[1] - s * .02)], fill=tint(c, .52), width=max(1, int(s * .045)))
    if s > 30 * SS / 2 and g.random() < .8: j = [R[k] for k in range(max(1, i - 1), min(n, i + 2))]; b = top[1] + s * .42; d.polygon([(top[0] - s * .25, b), *j, (top[0] + s * .30, b * 1.0), (top[0] + s * .12, b - s * .10), (top[0], b + s * .10), (top[0] - s * .12, b - s * .08)], fill=(238, 232, 216))
    d.line(R, fill=INK, width=max(2, int(s * .055)), joint='curve')
def city(d, x, y, k):
    s = (13, 15, 19, 26)[k] * SS; wall = (214, 170, 116); dark = (150, 98, 62); L = dict(fill=INK, width=2 * SS)
    if k == 0: d.ellipse([x - s * .4, y - s * .4, x + s * .4, y + s * .4], fill=(150, 40, 30), outline=INK, width=2 * SS); return
    if k == 3:
        d.rectangle([x - s * 1.3, y - s * 1.35, x + s * 1.3, y], fill=wall, outline=INK, width=2 * SS); a = [(x + np.cos(t) * s * .48, y - s * .62 - np.sin(t) * s * .58) for t in np.linspace(0, np.pi, 15)]; d.polygon([(x + s * .48, y), *a, (x - s * .48, y)], fill=INK)
        for q in (-1, 1):
            for j in range(2):
                for v in range(3): u, w = x + q * s * (.72 + .34 * j), y - s * (.18 + .40 * v); d.polygon([(u - s * .09, w), (u - s * .09, w - s * .2), (u, w - s * .28), (u + s * .09, w - s * .2), (u + s * .09, w)], fill=dark)
        return
    for q in (-1, 1): d.rectangle([x + q * s * .8 - s * .24, y - s * 1.12, x + q * s * .8 + s * .24, y], fill=tint(wall, .93), outline=INK, width=2 * SS); [d.rectangle([x + q * s * .8 + s * j - s * .06, y - s * 1.24, x + q * s * .8 + s * j + s * .06, y - s * 1.10], fill=INK) for j in (-.17, 0, .17)]
    if k == 2: a = [(x + np.cos(t) * s * .42, y - s * .80 - np.sin(t) * s * .50) for t in np.linspace(0, np.pi, 15)]; d.polygon(a, fill=(72, 134, 134), outline=INK); d.line(a + a[:1], **L)
    d.rectangle([x - s * .62, y - s * .78, x + s * .62, y], fill=wall, outline=INK, width=2 * SS); d.polygon([(x - s * .2, y), (x - s * .2, y - s * .3), (x, y - s * .5), (x + s * .2, y - s * .3), (x + s * .2, y)], fill=INK)
def paint():
    sea = Image.new('L', (W, H), 0); d = ImageDraw.Draw(sea); coast = [shaky(q, .030, 1400, True, i) for i, q in enumerate(SEAS.values())]
    for c in coast: d.polygon(P(c), fill=255)
    for i, ((a, b), u, v) in enumerate(LAKES): c = shaky([(a + u * np.cos(t), b + v * np.sin(t)) for t in np.linspace(0, 6.283, 10)[:-1]], .018, 300, True, 20 + i); coast.append(c); d.polygon(P(c), fill=255)
    d.polygon(P(shaky([(32.3, 34.8), (33.0, 35.35), (34.5, 35.65), (33.9, 35.1), (33.0, 34.65)], .02, 200, True, 9)), fill=0); m = np.asarray(sea) > 127
    # Land: warm paper, greener by water and on the northern slopes, bare in the deserts.
    lat = LAT1 - np.arange(H) / K / SS; lon = LON0 + np.arange(W) / K / SS / CO; LO, LA = np.meshgrid(lon, lat); n1, n2, n3 = nz(60, 1), nz(18, 2), nz(4, 3, 3)
    wet = np.zeros((H // 8, W // 8)); im = Image.new('L', (W // 8, H // 8), 0); di = ImageDraw.Draw(im); [di.line([(a / 8, b / 8) for a, b in P(curve(q))], fill=255, width=int(w * 1.4)) for q, w in RIVERS]; wet = gaussian_filter(np.asarray(im, 'f4') / 255, 5) * 5
    wet = np.asarray(Image.fromarray(np.clip(wet, 0, 1)).resize((W, H), Image.BICUBIC)); north = np.clip((LA - 36.2 - .35 * np.sin(LO * .5)) / 2.5, 0, 1) * np.clip((56 - LO) / 6, 0, 1); green = np.clip(.75 * wet + .8 * north + .18 * n2 * north, 0, 1) * .75
    desert = np.exp(-((LO - 55.6) / 3.0) ** 2 - ((LA - 33.4) / 1.9) ** 2) + np.exp(-((LO - 42.6) / 4.2) ** 2 - ((LA - 30.0) / 2.6) ** 2) + np.exp(-((LO - 60) / 3.6) ** 2 - ((LA - 39.8) / 1.5) ** 2); desert = np.clip(desert, 0, 1) * (1 - wet)
    A = np.empty((H, W, 3), 'f4'); land = PAPER * (1 + .035 * n1 + .022 * n2 + .02 * n3)[..., None]; land = land * (1 - green[..., None]) + np.array([150, 160, 98.]) * (1 + .05 * n2 + .03 * n3)[..., None] * green[..., None]; land = land * (1 - .42 * desert[..., None]) + np.array([226, 178, 110.]) * .42 * desert[..., None] * (1 + .03 * n3)[..., None]
    deep = np.clip(distance_transform_edt(m[::4, ::4]) / 60, 0, 1); deep = np.asarray(Image.fromarray(deep.astype('f4')).resize((W, H), Image.BICUBIC)); water = np.array(LAPIS, 'f4') * (1 - deep)[..., None] * 1.35 + np.array(DEEP, 'f4') * deep[..., None]; water *= (1 + .06 * n2 + .05 * n3)[..., None]; A[:] = np.where(m[..., None], water, land)
    shore = np.clip(1 - distance_transform_edt(~m[::4, ::4]) / 14, 0, 1); shore = np.asarray(Image.fromarray(shore.astype('f4')).resize((W, H), Image.BICUBIC)); A = np.where(m[..., None], A, A * (1 - .30 * shore[..., None])); im = Image.fromarray(np.clip(A, 0, 255).astype('u1')); d = ImageDraw.Draw(im)
    # Waves: rows of small scallops, the way water is drawn in the old books.
    step = 26 * SS
    for j, y in enumerate(range(0, H, step // 2)):
        for x in range((j % 2) * step // 2, W, step):
            if y + 8 * SS < H and x + step < W and m[y, x] and m[min(H - 1, y + step // 2), min(W - 1, x + step // 2)] and m[max(0, y - step // 2), max(0, x - step // 2)] and m[y, min(W - 1, x + step // 2)]: d.arc([x - step * .5, y - step * .32, x + step * .5, y + step * .5], 200, 340, fill=tint(LAPIS, 1.75), width=SS + 1)
    for c in coast: q = P(c); d.line(q + q[:2], fill=INK, width=3 * SS, joint='curve')
    for i, (q, w) in enumerate(RIVERS):
        c = shaky(q, .022, 500, False, 40 + i); n = len(c); pp = P(c)
        for k, (col, e) in enumerate(((INK, 2.4), (LAPIS, 0), (tint(LAPIS, 1.8), -2.6))):
            for a in range(0, n - 1, 5): t = a / n; ww = (w * (.45 + .55 * t) + e) * SS * .72; (ww > .8) and d.line(pp[a:a + 7], fill=col, width=max(1, int(ww)), joint='curve')
    isle = lambda x, y: 0 <= int(x) < W and 0 <= int(y) < H and not m[int(y), int(x)]
    for _ in range(5200):      # sand
        x, y = r.uniform(0, W), r.uniform(0, H)
        if isle(x, y) and r.random() < desert[int(y), int(x)] * 1.1: s = r.uniform(5, 11) * SS; d.arc([x - s, y - s * .35, x + s, y + s * .6], 200, 330, fill=(176, 128, 74), width=SS)
    town = [(*P([(a, b)])[0], k) for n, a, b, k in CITIES if a]; roads = [P(curve(v[1], 90)) for v in VIEWS]; far = lambda x, y, D: all((x - a) ** 2 + ((y - b) * 1.2) ** 2 > (D * SS) ** 2 for a, b, _ in town)
    things = []
    for spine, wide, n, big in RANGES:
        c = curve(spine, 300); t = np.gradient(c, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
        for _ in range(int(n * 1.15)): i = int(r.integers(300)); o = r.normal(0, wide * .5); o = np.clip(o, -wide, wide); x, y = P([(c[i, 0] - t[i, 1] * o, c[i, 1] + t[i, 0] * o)])[0]; s = (34 - 15 * abs(o) / wide) * big * r.uniform(.72, 1.25) * SS * .8; isle(x, y) and isle(x, y - s) and far(x, y - s * .4, 46) and things.append((y, 'p', x, s, CRAG[int(r.integers(6))]))
    for _ in range(2600):
        x, y = r.uniform(0, W), r.uniform(0, H)
        if isle(x, y) and r.random() < green[int(y), int(x)] * .55 and far(x, y, 34): things.append((y, 't', x, r.uniform(9, 15) * SS, None))
    for _ in range(420):
        x, y = r.uniform(0, W), r.uniform(0, H); b = LAT1 - y / K / SS
        if isle(x, y) and b < 33.4 and wet[int(y), int(x)] > .22 and far(x, y, 34): things.append((y, 'd', x, r.uniform(11, 16) * SS, None))
    things += [(y, 'c', x, k, None) for x, y, k in town]; kept = []
    for q in sorted(things, key=lambda q: q[0]):
        if q[1] == 't' and any(k[1] == 'p' and abs(k[2] - q[2]) < k[3] * 1.1 and 0 <= k[0] - q[0] + 4 < k[3] * 2 for k in things if k[1] == 'p' and abs(k[0] - q[0]) < 90 * SS): continue
        kept.append(q)
    for i, (y, kind, x, s, c) in enumerate(kept):
        if kind == 'p': peak(d, x, y, s, c, i)
        elif kind == 't': g = r.choice([0, 1, 2]); col = [(74, 98, 52), (96, 116, 58), (58, 84, 58)][g]; d.line([(x, y), (x, y - s * .5)], fill=(96, 58, 34), width=2 * SS); d.polygon([(x - s * .32, y - s * .3), (x - s * .26, y - s * .9), (x, y - s * 1.7), (x + s * .26, y - s * .9), (x + s * .32, y - s * .3)], fill=col, outline=INK)
        elif kind == 'd': d.line([(x, y), (x + s * .1, y - s * .8), (x + s * .04, y - s * 1.35)], fill=(112, 70, 40), width=2 * SS); [d.line([(x + s * .04, y - s * 1.35), (x + s * (.04 + .36 * np.cos(a)), y - s * (1.35 + .30 * np.sin(a))), (x + s * (.04 + .62 * np.cos(a)), y - s * (1.30 + .16 * np.sin(a)))], fill=(70, 98, 48), width=2 * SS) for a in (.1, .9, 1.57, 2.2, 3.0)]
        else: city(d, x, y, s)
    im = im.resize((W // SS, H // SS), Image.LANCZOS); a = np.asarray(im, 'f4'); h, w = a.shape[:2]; f = np.asarray(Image.fromarray(nz(3, 7, 3)).resize((w, h), Image.BICUBIC)); g = np.asarray(Image.fromarray(nz(30, 8, 4)).resize((w, h), Image.BICUBIC)); a = a * (1 + .035 * f + .03 * g)[..., None]; rub = np.clip((f * .5 + g * .6) - 1.15, 0, 1)[..., None] * .5; a = a * (1 - rub) + PAPER * 1.04 * rub; return np.clip(a, 0, 255), m[::SS, ::SS]
if __name__ == '__main__':
    a, sea = paint(); im = Image.fromarray(a.astype('u1'))
    if len(sys.argv) > 1: im.save(sys.argv[1])
    out = []
    for i, ((x0, x1, y0, y1), way) in enumerate(VIEWS):
        px = lambda q: ((q[0] - LON0) * CO * K, (LAT1 - q[1]) * K); u0, v0 = px((x0, y1)); u1, v1 = px((x1, y0)); q = im.crop((int(u0), int(v0), int(u1), int(v1))); w = 1680; q = q.resize((w, int(w * q.height / q.width)), Image.LANCZOS); p = f'{M.OUT}/d_map{i}.webp'; q.save(p, quality=84, method=6); f = lambda c: [round((c[0] - x0) / (x1 - x0), 4), round((y1 - c[1]) / (y1 - y0), 4)]
        mk = sea[int(v0):int(v1), int(u0):int(u1)]; gy, gx = 24, 36; cell = [''.join('~' if mk[int((j + .5) / gy * mk.shape[0]), int((i + .5) / gx * mk.shape[1])] else '.' for i in range(gx)) for j in range(gy)]; c = curve(way, 60); out.append({'sea': cell, 'size': q.size, 'way': [f(c[k]) for k in np.linspace(0, 59, 13).astype(int)], 'towns': [[n, *f((A, B))] for n, A, B, k in CITIES if A and x0 + .4 < A < x1 - .4 and y0 + .3 < B < y1 - .3]}); print(p, q.size)
    import json; open('../../src/game/lands.json', 'w').write(json.dumps(out)); print(len(json.dumps(out)))
