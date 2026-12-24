"""Hair and beards: soft masses sculpted in clay, combed by noise that follows the way hair grows."""
import numpy as np
import hard as H, man
from hard import Box, build, bump, smin, st_, mix
from noise import noise, fbm, ridge, step

def strands(flow, freq=(520, 26)):
    """Height of combed hair. flow(p) -> (across, along) in metres."""
    def h(p):
        u, v = flow(p); w = np.stack([u * freq[0] / 100, v * freq[1] / 100 * 0 + v * freq[1], np.zeros_like(u)], 1); a = ridge(np.stack([u * freq[0], v * freq[1], 0 * u], 1), 1, 2, 5); b = ridge(np.stack([u * freq[0] * .27, v * freq[1] * .8, 0 * u], 1), 1, 1, 9); return .0007 * a + .0011 * b
    return h
def paint(flow, dark=(.012, .008, .006), light=(.060, .036, .024)):
    s = strands(flow)
    def f(p, n, ao):
        k = s(p); t = np.clip(k / .0018, 0, 1); c = mix(np.repeat(np.array(dark)[None], len(p), 0), np.array(light), t * .8) * (1 + .25 * fbm(p, 40, 2, 3))[:, None] * (.35 + .65 * ao)[:, None]
        return dict(color=np.clip(c, 0, 1), normal=bump(p, n, s, .0005), metal=np.zeros(len(p)), rough=np.clip(.80 - .20 * t, .3, 1))
    return f

def waves(q, k=34, seed=3): return np.sin(q[1] * k * 6.283 / 2 + 2.2 * np.sin(q[0] * 40) + 1.3 * np.sin(q[2] * 33 + seed))
def hair():
    """Thick hair to the nape, combed back from the brow and curling at the ends."""
    B = Box(.150, (1.455, 1.815), (-.115, .165), .0018); x, y, z = B.x, B.y, B.z; h = B.clay(man.head, man.neck, pad=.09)
    a = np.arctan2(x, -(z - .005)); line = 1.722 - .030 * st_(.55, 1.05, a) - .085 * st_(1.05, 1.45, a) - .070 * st_(1.5, 2.1, a) - .055 * st_(2.0, 2.7, a)    # the hairline falls from brow to nape
    grow = st_(-.004, .030, y - line); low = st_(1.66, 1.52, y); back = st_(1.2, 1.9, a)
    lock = np.cos(a * 15 + 2.4 * np.sin(y * 42)) * .0042 + .0026 * np.sin(y * 105 + 3 * np.sin(a * 7)); thick = (.0085 + .0085 * st_(1.70, 1.76, y) + .024 * low * back + .010 * back) * grow + lock * grow - .006 * (1 - grow)
    d = h - thick; curl = np.sqrt((x - .078) ** 2 + ((y - 1.565) / 1.25) ** 2 + (z - .058) ** 2) - .040 - 1.6 * lock; tail = np.sqrt((x / 1.5) ** 2 + ((y - 1.555) / 1.35) ** 2 + (z - .092) ** 2) - .044 - 1.6 * lock; d = smin(smin(d, curl, .020), tail, .022)
    ear = np.sqrt(((x - .082) / .020) ** 2 + ((y - 1.644) / .038) ** 2 + ((z - .010) / .030) ** 2) - 1; d = np.maximum(d, -ear * .02); d = np.maximum(d, 1.512 + .010 * np.sin(a * 9) - y)
    flow = lambda p: (np.arctan2(p[:, 0], -(p[:, 2] - .005)) * .095 + .006 * np.sin(p[:, 1] * 42), p[:, 1] + .3 * p[:, 2])
    skin = H.Field(B, np.asarray(h, np.float32)); return B, d.astype(np.float32), flow, lambda v: np.minimum(line_clip(v, -.006), .0075 - skin.sample(v))
def line_clip(v, off):
    a = np.arctan2(np.abs(v[:, 0]), -(v[:, 2] - .005)); s = lambda a0, b0, t: (lambda k: k * k * (3 - 2 * k))(np.clip((t - a0) / (b0 - a0), 0, 1)); l = 1.722 - .030 * s(.55, 1.05, a) - .085 * s(1.05, 1.45, a) - .070 * s(1.5, 2.1, a) - .055 * s(2.0, 2.7, a); return l + off - v[:, 1]
def beard(length=.030, point=.35):
    """Full beard and moustache, combed and trimmed to a blunt point."""
    B = Box(.085, (1.465, 1.632), (-.140, .020), .0014); x, y, z = B.x, B.y, B.z; h = B.clay(man.head, pad=.07); a = np.arctan2(x, -(z + .010))
    cheek = 1.6005 + .010 * st_(.55, 1.2, a) + .028 * st_(1.0, 1.55, a); grow = st_(.006, -.010, y - cheek) * st_(1.72, 1.55, a); lip = np.exp(-(((x) / .024) ** 2 + ((y - 1.5785) / .0105) ** 2) ** 1.5) * st_(-.07, -.085, z); grow = grow * (1 - .98 * lip); chin = st_(1.585, 1.545, y)
    lock = np.cos(a * 27 + 1.6 * np.sin(y * 95)) * .0016 + .0012 * np.sin(y * 210 + 3 * np.sin(a * 11)); d = h - (.0052 + .010 * chin * (1 - .45 * st_(.5, 1.4, a)) + 1.2 * lock) * grow + .004 * (1 - grow)
    drop = np.sqrt((x / (1 + 1.1 * np.clip((y - 1.505) / .05, 0, 1))) ** 2 + ((y - 1.532) / 1.55) ** 2 + (z + .083) ** 2) - length + .006 - 1.5 * lock; d = smin(d, drop, .016)
    tache = np.minimum(B.seg((.003, 1.5945, -.1085), (.020, 1.5905, -.1010), .0062, .0058), B.seg((.020, 1.5905, -.1010), (.036, 1.5760, -.0850), .0058, .0030)) - .7 * lock; d = smin(d, tache, .004); d = np.maximum(d, -(np.sqrt((x / 2.1) ** 2 + ((y - 1.5775) / .75) ** 2 + ((z + .094) / 2) ** 2) - .0085))
    flow = lambda p: (np.arctan2(p[:, 0], -(p[:, 2] + .010)) * .075 + .004 * np.sin(p[:, 1] * 95), p[:, 1])
    def clip(v): a = np.arctan2(np.abs(v[:, 0]), -(v[:, 2] + .010)); s = lambda a0, b0, t: (lambda k: k * k * (3 - 2 * k))(np.clip((t - a0) / (b0 - a0), 0, 1)); return np.maximum(v[:, 1] - (1.6005 + .010 * s(.55, 1.2, a) + .028 * s(1.0, 1.55, a)) - .003, a - 1.70)
    return B, d.astype(np.float32), flow, clip
def turban():
    """A long cloth wound about the head: overlapping turns on a slant, a low crown, and one end let fall behind."""
    B = Box(.170, (1.44, 1.865), (-.165, .175), .0018); x, y, z = B.x, B.y, B.z; h = B.clay(man.head, pad=.08); a = np.arctan2(x, -(z - .008)); tilt = .16 * (z - .008); t = y - 1.735 + tilt
    r = np.sqrt((x / .97) ** 2 + ((z - .010) / 1.10) ** 2); s = t / .034 + a / 6.283 * 2 + .10 * np.sin(a * 2 + 1); k = s - np.floor(s); lap = np.abs(np.sin(np.pi * k)) ** .55; body = .1000 + .0125 * lap + .0045 * np.sin(a * 3 + 1.7)
    ring = np.maximum(np.sqrt((np.maximum(r - body + .020, 0)) ** 2 + (np.maximum(np.abs(t) - .030, 0) * 1.0) ** 2) - .020, -9); s2 = (x * .8 + z * .6) / .022 + .3 * np.sin(z * 40); crown = np.sqrt((x / .094) ** 2 + ((z - .008) / .108) ** 2 + ((y - 1.745) / .083) ** 2) * .09 - .09 - .0032 * np.abs(np.sin(np.pi * s2)); d = smin(ring, crown, .008)
    tail = B.seg((.0, 1.70, .118), (.0, 1.585, .118), .026, .032); fold = .004 * np.abs(np.sin((x - .02) * 210)); tail = np.maximum(tail - fold, np.abs(z - .120 - .25 * (1.70 - y) * .12) - .0075 - fold * .5); d = np.minimum(d, np.maximum(tail, 1.555 + .006 * np.sin(x * 160) - y))
    d = np.maximum(d, -(h + .0005)); return B, d.astype(np.float32), lambda p: (p[:, 0], p[:, 1]), None
def cloth(p, n, ao):
    w = lambda q: .00022 * (np.sin(q[:, 1] * 5200) * np.sin(q[:, 0] * 5200)) + .0006 * fbm(q, 60, 2, 3); c = np.array((.62, .56, .45))[None] * (.80 + .28 * fbm(p, 22, 2, 4))[:, None] * (.30 + .70 * ao)[:, None]
    return dict(color=np.clip(c, 0, 1), normal=bump(p, n, w, .0005), metal=np.zeros(len(p)), rough=np.full(len(p), .92))
def make(name):
    if name == 'turban': B, d, flow, clip = turban(); return build(B, d, clip, 1900, 'g_turban', 512, cloth, weights='head')
    fn, tris, size = {'hair': (hair, 1500, 512), 'beard': (beard, 900, 512)}[name]; B, d, flow, clip = fn(); return build(B, d, clip, tris, 'g_' + name, size, paint(flow), label=lambda v, f: np.where(v[f].mean(1)[:, 2] < (.012 if name == 'hair' else -1), 0, 1), weights='head')
