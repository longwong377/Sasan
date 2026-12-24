"""Painted skies: colour for every direction, as a wide panorama. Also lights the baking. Usage: sky.py [yard|temple|vault]"""
import sys
import numpy as np
from noise import fbm, step
import mesh as M

LIGHT = {  # direction of the sun or moon, its colour, its strength
    'yard': ((-9, 6.6, 6), (1.0, .72, .42), 5.2), 'temple': ((-9, 5.4, -7.5), (.50, .66, 1.0), .85), 'vault': ((9, 8.6, 12), (1.0, .82, .58), 6.0),
    'plain': ((-10, 4.4, -3), (1.0, .77, .52), 4.9), 'town': ((6, 9, -4), (.45, .60, 1.0), .45), 'passage': ((3.4, 9, 4.6), (1.0, .86, .66), 5.4), 'bridge': ((9, 4.6, 6), (1.0, .72, .42), 5.2), 'garden': ((6, 10, 5), (1.0, .93, .80), 6.0), 'valley': ((-8, 7.6, 5), (1.0, .90, .74), 5.8), 'shore': ((10, 5.2, -4), (1.0, .82, .60), 5.0), 'dara': ((-8, 5.2, 6), (1.0, .84, .62), 5.4), 'desert': ((5, 8.2, -6), (1.0, .90, .72), 6.2), 'strait': ((-9, 2.3, -7.4), (1.0, .56, .27), 3.9), 'mill': ((-7, 6.4, -6), (.50, .66, 1.0), .85)}
HILLS = {'dara': 1.15, 'desert': .10, 'yard': .85, 'vault': .35, 'plain': .30, 'passage': 1.5, 'bridge': .28, 'garden': .75, 'valley': 1.75, 'shore': .16, 'strait': .10, 'mill': .4}
def dirs(W, H):
    u = (np.arange(W) + .5) / W; v = 1 - (np.arange(H) + .5) / H; a = (u - .5) * 2 * np.pi; e = (v - .5) * np.pi; ca = np.cos(e)[:, None]; return np.stack([np.cos(a)[None] * ca, np.repeat(np.sin(e)[:, None], W, 1), np.sin(a)[None] * ca], -1), a, e
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
def fb(d, f, o, s): return fbm(d.reshape(-1, 3), f, o, s).reshape(d.shape[:-1])
def ridge(a, seed, rough=1.):
    """Skyline height for each compass angle; joins up all the way round."""
    c = np.stack([np.cos(a), np.sin(a), np.full_like(a, seed * 3.7)], -1); n = lambda f, o=4: fbm(c, f, o, seed); return .55 + .9 * n(1.6) + .55 * (.5 - np.abs(n(3.7, 5))) + .22 * rough * n(11, 4) + .10 * rough * n(37, 3)
def paint(kind, W=2048):
    H = W // 2; d, a, e = dirs(W, H); s = np.array(LIGHT[kind][0], float); s /= np.linalg.norm(s); mu = (d * s).sum(-1); y = np.clip(d[..., 1], 0, 1); E = np.repeat(e[:, None], W, 1); C = lambda *c: np.array(c, float)
    plane = np.stack([d[..., 0] / (y + .16), np.zeros_like(y), d[..., 2] / (y + .16)], -1)
    if kind not in ('temple', 'town', 'mill'):
        warm = kind in ('yard', 'plain', 'bridge', 'shore', 'strait', 'desert'); top, low = (C(.115, .225, .46), C(.66, .56, .42)) if warm else (C(.17, .31, .56), C(.72, .70, .64)); sky = mix(low, top, 1 - np.exp(-y * (3.0 if warm else 3.6))); 
        if kind == 'strait': sky = mix(mix(C(.80, .40, .19), C(.50, .27, .24), 1 - np.exp(-y * 9)), C(.075, .095, .21), 1 - np.exp(-y * 2.7)); sky = mix(sky, sky * C(.72, .78, 1.02), np.clip((1 - mu) * .55, 0, 1))
        sky = sky + C(1., .62, .30)[None, None] * (np.exp(-(1 - mu) * 5) * .30 + np.exp(-(1 - mu) * 38) * .55)[..., None]
        w = fb(plane, .9, 3, 5)[..., None] * .7; q = (plane + w) * np.array([1., 1., 2.1]); n = fb(q, .62, 6, 11); n2 = fb(q + s * .32, .62, 5, 11); den = step(.02, .52, n) * step(.015, .20, y) * .85; lit = np.clip(.62 + (n - n2) * 1.5 + .28 * np.exp(-(1 - mu) * 3), 0, 1.25); cl = mix(C(.42, .37, .40), C(1.0, .82, .62) if warm else C(1.0, .94, .84), np.clip(lit, 0, 1)); cl = cl if kind != 'strait' else mix(C(.115, .095, .16), C(1.0, .44, .20), np.clip(lit * (.30 + .9 * np.exp(-(1 - mu) * 1.3)) + .25 * np.exp(-y * 5) - .08, 0, 1)); sky = mix(sky, cl, den * .82)
        for i, (h, base, col, hz) in enumerate(((.105, .030, (.40, .36, .36), .62), (.075, .016, (.30, .25, .21), .40), (.034, .004, (.20, .155, .11), .18)) if kind != 'strait' else ((.05, .004, (.16, .115, .15), .45),)):
            r = base + h * np.clip(ridge(a, 3 + i), 0, 2) * HILLS[kind]; m = step(.0025, -.0015, E - r[None]); f = np.stack([np.cos(a)[None] * np.ones_like(E), E * 9, np.sin(a)[None] * np.ones_like(E)], -1); sh = 1 + .30 * fb(f, 6 + 3 * i, 5, 20 + i) * (1 - hz * .5); c = mix(np.broadcast_to(C(*col), d.shape) * sh[..., None], np.broadcast_to(low * .92, d.shape), np.full(E.shape, hz)); sky = mix(sky, c, m)
        low = low if kind != 'strait' else C(.34, .24, .22); sky = mix(sky, np.broadcast_to(low * C(.62, .56, .46), d.shape), step(.004, -.03, E)); return np.clip(sky, 0, 1)
    sky = mix(C(.020, .032, .060), C(.0045, .0085, .022), 1 - np.exp(-y * 2.6)); g = np.random.default_rng(4); sky = sky + C(.30, .40, .62) * (np.exp(-(1 - mu) * 24) * .16 + np.exp(-(1 - mu) * 260) * .30)[..., None]
    band = np.exp(-((d * np.array([.35, .62, -.70])).sum(-1) / .22) ** 2); sky = sky + (C(.030, .034, .050) * (band * np.clip(.6 + 1.1 * fb(d, 5, 6, 8), 0, 2))[..., None])
    n = 5200; z = g.uniform(-.02, 1, n); t = g.uniform(0, 2 * np.pi, n); px = ((t / (2 * np.pi)) * W).astype(int) % W; py = np.clip(((.5 - np.arcsin(z) / np.pi) * H).astype(int), 0, H - 1); b = g.pareto(1.9, n) * .042 + .016; tone = mix(np.broadcast_to(C(1, .82, .62), (n, 3)), np.broadcast_to(C(.72, .84, 1.), (n, 3)), g.random(n)); star = np.zeros_like(sky); np.add.at(star, (py, px), np.minimum(b, 1.)[:, None] * tone); big = np.nonzero(b > .62)[0]
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): np.add.at(star, (np.clip(py[big] + dy, 0, H - 1), (px[big] + dx) % W), (np.minimum(b[big], 1) * .22)[:, None] * tone[big])
    if kind == 'town':                                                  # smoke lit from below
        w = fb(plane, .7, 4, 5)[..., None] * 1.1; n1 = fb((plane + w) * np.array([1., 1., 1.5]), .8, 6, 33); den = step(-.25, .40, n1 + .55 * (1 - y)) * .93; glow = np.exp(-y * 3.4); cl = mix(C(.016, .013, .014), C(.62, .19, .045), np.clip(glow * (.55 + .9 * n1) + .03, 0, 1)); sky = mix(sky + star * step(.0, .2, y)[..., None], cl, den); return np.clip(mix(sky, np.broadcast_to(C(.10, .045, .022), d.shape), step(.01, -.03, E)), 0, 1)
    q = plane * np.array([1., 1., 1.7]); n1 = fb(q + fb(plane, .8, 3, 5)[..., None] * .8, .5, 6, 31); den = step(.05, .55, n1) * step(.02, .25, y) * .8; cl = mix(C(.012, .017, .030), C(.17, .23, .36), np.clip(.10 + np.exp(-(1 - mu) * 5) * 1.1 + .25 * n1, 0, 1)); sky = mix(sky + star * step(.0, .1, y)[..., None], cl, den); disc = step(.99994, .99997, mu); face = 1 - .35 * step(-.1, .4, fb((d - s) * 60, 1.1, 4, 6)); sky = mix(sky, np.broadcast_to(C(1., .97, .90), d.shape) * face[..., None], disc)
    for i, (h, base, hz) in enumerate(((.20, .055, .55), (.13, .020, .25)) if kind != 'mill' else ((.05, .012, .55), (.03, .004, .25))):
        r = base + h * np.clip(ridge(a, 7 + i, 1.4), 0, 2) * .72; m = step(.002, -.001, E - r[None]); f = np.stack([np.cos(a)[None] * np.ones_like(E), E * 4, np.sin(a)[None] * np.ones_like(E)], -1); k = fb(f, 5 + 4 * i, 6, 40 + i); k2 = fb(f + np.array([.03, .05, .0]), 5 + 4 * i, 6, 40 + i); rock = step(.05, .30, k); lit = np.clip(.42 + (k - k2) * 5., .08, 1.3); c = mix(np.broadcast_to(C(.105, .145, .23), d.shape) * lit[..., None], np.broadcast_to(C(.013, .018, .030), d.shape), rock * .85); sky = mix(sky, mix(c, np.broadcast_to(C(.030, .044, .078), d.shape), np.full(E.shape, hz)), m)
    return np.clip(mix(sky, np.broadcast_to(C(.030, .042, .070), d.shape), step(.006, -.03, E)), 0, 1)
if __name__ == '__main__':
    for k in (sys.argv[1:] or list(LIGHT)): I = paint(k); g = np.random.default_rng(1).random(I.shape[:2])[..., None] - .5; print(k, M.save_image('sky_' + k, M.to_srgb(I) + g / 255, 95) // 1024, 'KB')     # a little grain hides the steps between shades
