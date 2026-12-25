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
def paint(kind, W=2048, hdr=False):
    """With `hdr` the picture keeps its true brightness: the ring of light about the sun, its edge on the clouds, the face of the moon. The sun's own disc is left out, since the game lights and draws it itself. Baking uses the plain one."""
    TOP = 64. if hdr else 1.
    H = W // 2; d, a, e = dirs(W, H); s = np.array(LIGHT[kind][0], float); s /= np.linalg.norm(s); mu = (d * s).sum(-1); y = np.clip(d[..., 1], 0, 1); E = np.repeat(e[:, None], W, 1); C = lambda *c: np.array(c, float)
    plane = np.stack([d[..., 0] / (y + .16), np.zeros_like(y), d[..., 2] / (y + .16)], -1)
    if kind not in ('temple', 'town', 'mill'):
        warm = kind in ('yard', 'plain', 'bridge', 'shore', 'strait', 'desert'); top, low = (C(.115, .225, .46), C(.66, .56, .42)) if warm else (C(.17, .31, .56), C(.72, .70, .64)); sky = mix(low, top, 1 - np.exp(-y * (3.0 if warm else 3.6))); 
        if kind == 'strait': sky = mix(mix(C(.80, .40, .19), C(.50, .27, .24), 1 - np.exp(-y * 9)), C(.075, .095, .21), 1 - np.exp(-y * 2.7)); sky = mix(sky, sky * C(.72, .78, 1.02), np.clip((1 - mu) * .55, 0, 1))
        sky = sky + C(1., .62, .30)[None, None] * (np.exp(-(1 - mu) * 5) * .30 + np.exp(-(1 - mu) * 38) * .55)[..., None]
        w = fb(plane, .9, 3, 5)[..., None] * .7; q = (plane + w) * np.array([1., 1., 2.1]); n = fb(q, .62, 6, 11); n2 = fb(q + s * .32, .62, 5, 11); den = step(.02, .52, n) * step(.015, .20, y) * .85; lit = np.clip(.62 + (n - n2) * 1.5 + .28 * np.exp(-(1 - mu) * 3), 0, 1.25); cl = mix(C(.42, .37, .40), C(1.0, .82, .62) if warm else C(1.0, .94, .84), np.clip(lit, 0, 1)); cl = cl if kind != 'strait' else mix(C(.115, .095, .16), C(1.0, .44, .20), np.clip(lit * (.30 + .9 * np.exp(-(1 - mu) * 1.3)) + .25 * np.exp(-y * 5) - .08, 0, 1)); sky = mix(sky, cl, den * .82)
        if hdr: near = np.exp(-(1 - mu) * 7)[..., None]; sky = sky * (1 + 1.1 * near + 1.5 * (den * np.exp(-(1 - mu) * 14))[..., None]) + C(*LIGHT[kind][1]) * ((np.exp(-(1 - mu) * 240) * 3.2 + np.exp(-(1 - mu) * 2600) * 22) * (1 - .7 * den))[..., None]
        for i, (h, base, col, hz) in enumerate(((.105, .030, (.40, .36, .36), .62), (.075, .016, (.30, .25, .21), .40), (.034, .004, (.20, .155, .11), .18)) if kind != 'strait' else ((.05, .004, (.16, .115, .15), .45),)):
            r = base + h * np.clip(ridge(a, 3 + i), 0, 2) * HILLS[kind]; m = step(.0025, -.0015, E - r[None]); f = np.stack([np.cos(a)[None] * np.ones_like(E), E * 9, np.sin(a)[None] * np.ones_like(E)], -1); sh = 1 + .30 * fb(f, 6 + 3 * i, 5, 20 + i) * (1 - hz * .5); c = mix(np.broadcast_to(C(*col), d.shape) * sh[..., None], np.broadcast_to(low * .92, d.shape), np.full(E.shape, hz)); sky = mix(sky, c, m)
        low = low if kind != 'strait' else C(.34, .24, .22); sky = mix(sky, np.broadcast_to(low * C(.62, .56, .46), d.shape), step(.004, -.03, E)); return np.clip(sky, 0, TOP)
    sky = mix(C(.020, .032, .060), C(.0045, .0085, .022), 1 - np.exp(-y * 2.6)); g = np.random.default_rng(4); sky = sky + C(.30, .40, .62) * (np.exp(-(1 - mu) * 24) * .16 + np.exp(-(1 - mu) * 260) * .30)[..., None]
    band = np.exp(-((d * np.array([.35, .62, -.70])).sum(-1) / .22) ** 2); sky = sky + (C(.030, .034, .050) * (band * np.clip(.6 + 1.1 * fb(d, 5, 6, 8), 0, 2))[..., None])
    n = 5200; z = g.uniform(-.02, 1, n); t = g.uniform(0, 2 * np.pi, n); px = ((t / (2 * np.pi)) * W).astype(int) % W; py = np.clip(((.5 - np.arcsin(z) / np.pi) * H).astype(int), 0, H - 1); b = g.pareto(1.9, n) * .042 + .016; tone = mix(np.broadcast_to(C(1, .82, .62), (n, 3)), np.broadcast_to(C(.72, .84, 1.), (n, 3)), g.random(n)); star = np.zeros_like(sky); np.add.at(star, (py, px), np.minimum(b, 1.)[:, None] * tone); big = np.nonzero(b > .62)[0]
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): np.add.at(star, (np.clip(py[big] + dy, 0, H - 1), (px[big] + dx) % W), (np.minimum(b[big], 1) * .22)[:, None] * tone[big])
    if kind == 'town':                                                  # smoke lit from below
        w = fb(plane, .7, 4, 5)[..., None] * 1.1; n1 = fb((plane + w) * np.array([1., 1., 1.5]), .8, 6, 33); den = step(-.25, .40, n1 + .55 * (1 - y)) * .93; glow = np.exp(-y * 3.4); cl = mix(C(.016, .013, .014), C(.62, .19, .045), np.clip(glow * (.55 + .9 * n1) + .03, 0, 1)) * (1 + (1.4 * glow[..., None] if hdr else 0)); sky = mix(sky + star * step(.0, .2, y)[..., None], cl, den); return np.clip(mix(sky, np.broadcast_to(C(.10, .045, .022), d.shape), step(.01, -.03, E)), 0, TOP)
    q = plane * np.array([1., 1., 1.7]); n1 = fb(q + fb(plane, .8, 3, 5)[..., None] * .8, .5, 6, 31); den = step(.05, .55, n1) * step(.02, .25, y) * .8; cl = mix(C(.012, .017, .030), C(.17, .23, .36), np.clip(.10 + np.exp(-(1 - mu) * 5) * 1.1 + .25 * n1, 0, 1)); sky = mix(sky + star * step(.0, .1, y)[..., None], cl, den); disc = step(.99994, .99997, mu); face = 1 - .35 * step(-.1, .4, fb((d - s) * 60, 1.1, 4, 6)); sky = mix(sky, np.broadcast_to(C(1., .97, .90) * (9 if hdr else 1), d.shape) * face[..., None], disc)
    for i, (h, base, hz) in enumerate(((.20, .055, .55), (.13, .020, .25)) if kind != 'mill' else ((.05, .012, .55), (.03, .004, .25))):
        r = base + h * np.clip(ridge(a, 7 + i, 1.4), 0, 2) * .72; m = step(.002, -.001, E - r[None]); f = np.stack([np.cos(a)[None] * np.ones_like(E), E * 4, np.sin(a)[None] * np.ones_like(E)], -1); k = fb(f, 5 + 4 * i, 6, 40 + i); k2 = fb(f + np.array([.03, .05, .0]), 5 + 4 * i, 6, 40 + i); rock = step(.05, .30, k); lit = np.clip(.42 + (k - k2) * 5., .08, 1.3); c = mix(np.broadcast_to(C(.105, .145, .23), d.shape) * lit[..., None], np.broadcast_to(C(.013, .018, .030), d.shape), rock * .85); sky = mix(sky, mix(c, np.broadcast_to(C(.030, .044, .078), d.shape), np.full(E.shape, hz)), m)
    return np.clip(mix(sky, np.broadcast_to(C(.030, .042, .070), d.shape), step(.006, -.03, E)), 0, TOP)
# The weather over each place: haze in the air, share of the sky under heaped cloud, how big the heaps are, high ice cloud.
WEATHER = {'yard': (1.6, .38, 1.4, .35), 'plain': (2.6, .30, 1.7, .60), 'bridge': (2.0, .40, 1.5, .45), 'garden': (1.2, .42, 1.3, .30), 'valley': (.9, .47, 1.5, .25), 'shore': (2.0, .37, 1.6, .50), 'dara': (1.5, .45, 1.6, .35), 'desert': (3.0, .24, 1.6, .45), 'strait': (3.4, .36, 1.7, .62), 'passage': (1.0, .46, 1.3, .20), 'vault': (1.8, .34, 1.4, .30), 'temple': (.6, .43, 1.6, .30), 'mill': (.8, .40, 1.6, .30)}
def real(kind, W=4096, hour=''):
    """The sky as light, at its true range of brightness. The sun's own disc is left out: the game lights with it and draws it itself."""
    import heaven as Hv
    H = W // 2; d, a, e = dirs(W, H); s = np.array(LIGHT[kind][0], float); s /= np.linalg.norm(s); up = e > -.02; col = LIGHT[kind][1]
    if hour == 'dusk': s[1] = min(s[1], .19); s[[0, 2]] *= np.sqrt(1 - s[1] ** 2) / np.hypot(s[0], s[2]); col = (1., .52, .24)     # lower than the sun the place is lit by, for the colour of it
    if hour == 'night': col = (.50, .66, 1.)
    q = d[up]; mu = (q * s).sum(-1); haze, cover, size, ice = WEATHER[kind]; haze = haze + 1.2 if hour == 'dusk' else haze; lum = lambda c: c @ np.array([.21, .72, .07]); old = paint(kind, 512, hdr=False); do, ao, eo = dirs(512, 256); E = np.repeat(e[:, None], W, 1)
    night = kind in ('temple', 'mill') or hour == 'night'; late = kind == 'strait' or hour == 'dusk'; sky = Hv.air(q, s, haze) * np.array([1.02, .955, 1.0])
    # The strength is set so that the open sky gives as much light as the one the places were baked under.
    hi = eo > .25; w_ = np.cos(eo[hi])[:, None]; want = (lum(old[hi]) * w_).sum() / (w_.sum() * 512); have = (lum(sky[::8, ::8][e[up][::8] > .25]) * np.cos(e[up][::8][e[up][::8] > .25])[:, None]).sum() / (np.cos(e[up][::8][e[up][::8] > .25]).sum() * (W // 8)); k = want / have * (.46 if hour == 'dusk' else .05 if hour == 'night' else 1); sky = sky * k; dust = (.86, .47, .27) if late else ( (.70, .60, .47) if kind in ('yard', 'plain', 'bridge', 'shore', 'desert') else (.70, .68, .63)); sky = mix(sky, np.broadcast_to(np.array(dust) * (1.15 if not late else .8 if not hour else .55), sky.shape) * (1 + .8 * np.exp(-(1 - mu) * 5))[..., None], .72 * np.exp(-np.clip(q[..., 1], 0, 1) * 13)) if not night else sky * .25; low = sky[-max(4, W // 90):-max(1, W // 400)].mean(0)
    white = Hv.sunlight(s, haze); tint = np.array(col, float); white = (.45 * white / lum(white) + .55 * tint / lum(tint)) * (.12 if not night else .009) * (.75 if kind == 'strait' else .5 if late else 1.)
    if night: sky = sky + np.array([.004, .0075, .018]) * (1 - .4 * np.clip(q[..., 1], 0, 1))[..., None]; g = np.random.default_rng(4); n = 5200; z = g.uniform(0, 1, n); t = g.integers(0, W, n); r = np.clip(((.5 - np.arcsin(z) / np.pi) * H).astype(int), 0, up.sum() - 1); b = np.minimum(g.pareto(1.8, n) * .05 + .02, 3.); np.add.at(sky, (r, t), b[:, None] * mix(np.broadcast_to(np.array([1, .82, .62]), (n, 3)), np.broadcast_to(np.array([.72, .84, 1.]), (n, 3)), g.random(n)))
    glare = np.exp(-(1 - mu) * 2600) * 20 + np.exp(-(1 - mu) * 300) * 1.6; tone = np.array(col, float) * (1 if not night else .22); sky = sky + glare[..., None] * tone
    if night: disc = step(.99994, .99997, mu); face = 1 - .35 * step(-.1, .4, fb((q - s) * 60, 1.1, 4, 6)); sky = mix(sky, np.array([1., .97, .90]) * 7 * face[..., None], disc)
    v = Hv.veil(q, s, 5 + len(kind), ice); lit = white * (5. + 26 * np.exp(-(1 - mu) * 22) + 5 * np.exp(-(1 - mu) * 3))[..., None]; sky = mix(sky, sky * .45 + lit, v * .85)
    amb = sky[(e[up] > .5)].reshape(-1, 3).mean(0) * .62; L, T = Hv.clouds(q, s, white * 9.5, amb, sky, cover=cover, size=size, seed=11 + 7 * len(kind) + ord(kind[0])); sky = sky * T[..., None] + L
    full = np.zeros(d.shape); full[up] = sky; full[~up] = low
    for i, (h, base, col, hz) in enumerate(((.105, .030, (.33, .36, .42), .66), (.075, .016, (.27, .25, .24), .42), (.034, .004, (.17, .145, .115), .18)) if kind != 'strait' else ((.05, .004, (.12, .10, .15), .45),)):
        r = base + h * np.clip(ridge(a, 3 + i), 0, 2) * HILLS.get(kind, .8 if night else .5); m = step(.0012, -.0008, E - r[None]) * (E > -.06); rows = np.nonzero(m.max(1) > 0)[0]; R = slice(rows[0], rows[-1] + 1); f = np.stack([np.cos(a)[None] * np.ones_like(E[R]), E[R] * 3.2, np.sin(a)[None] * np.ones_like(E[R])], -1)
        k1 = fb(f, 5 + 4 * i, 7, 20 + i); k2 = fb(f + np.array([s[0] * .03, .03, s[2] * .03]), 5 + 4 * i, 7, 20 + i); sh = np.clip(.72 + (k1 - k2) * 4.5, .25, 1.6); c = mix(np.array(col) * (sh * (1. if not night else .05) * (1 if not late else .7 if not hour else .42))[..., None], np.broadcast_to(low[None] * .74, f.shape), np.full(E[R].shape, hz)); full[R] = mix(full[R], c, m[R])
    ground = low.mean(0) * np.array([.60, .52, .42]); return np.clip(mix(full, np.broadcast_to(ground, d.shape), step(.004, -.03, E)), 0, 64)
if __name__ == '__main__':
    # Kept as c / (1 + c), so that eight bits hold everything from starlight to the glare about the sun; assets.ts turns it back.
    HOURS = ['valley_dusk', 'dara_dusk', 'plain_dusk', 'bridge_dusk', 'passage_dusk', 'bridge_night', 'desert_night']
    for k in (sys.argv[1:] or list(LIGHT) + HOURS): I = paint(k, 4096, hdr=True) if k == 'town' else real(k.split('_')[0], int(__import__("os").environ.get("W", 4096)), (k + "_").split("_")[1]); g = np.random.default_rng(1).random(I.shape[:2])[..., None] - .5; print(k, round(float(I.max()), 1), M.save_image('sky_' + k, M.to_srgb(I / (1 + I)) + g / 255, 92) // 1024, 'KB', flush=True)     # a little grain hides the steps between shades
