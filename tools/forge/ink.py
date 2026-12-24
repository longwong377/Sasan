"""Turns a photograph of the game's own figures into a painted miniature: flat colour, fine ink, a gold or patterned ground."""
import json, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from sklearn.cluster import MiniBatchKMeans
from skimage import color
from skimage.restoration import denoise_bilateral
SEED = 4
def load(base):
    c = np.asarray(Image.open(base + '_c.png').convert('RGB'), 'f4') / 255; n = np.asarray(Image.open(base + '_n.png').convert('RGB'), 'f4') / 255; bg = n[2, 2]; m = np.abs(n - bg).sum(-1) > .03; m &= np.abs(c - c[2, 2]).sum(-1) > .05; m = nd.binary_opening(m, iterations=1) | nd.binary_erosion(m); e = nd.binary_dilation(~m, iterations=4) & (c[..., 1] > np.maximum(c[..., 0], c[..., 2])); c[..., 1] = np.where(e, np.maximum(c[..., 0], c[..., 2]), c[..., 1]); return c, n, m
def lines(n, m, s=1.):
    """Ink where the surface turns away or one thing passes in front of another."""
    q = np.where(m[..., None], n, .5); e = sum(np.hypot(nd.gaussian_gradient_magnitude(q[..., k], .9 * s), 0) for k in range(3)); return np.clip((e - .055) * 8, 0, 1) * nd.binary_dilation(m, iterations=1)
def flat(c, m, k=12, sat=1.3, lift=1.05):
    """A few clean paints instead of light and shade."""
    a = np.clip(c * np.array([.90, .985, 1.17]), 0, 1) ** (1 / 1.12); g = nd.gaussian_filter(a.mean(-1) * m, 60) / np.maximum(nd.gaussian_filter(m.astype('f4'), 60), .05); a = np.clip(a * lift * (.46 / np.clip(g, .14, .8))[..., None] ** .55, 0, 1)
    a = denoise_bilateral(a, sigma_color=.09, sigma_spatial=3.2, channel_axis=-1); lab = color.rgb2lab(a); grey = np.exp(-(np.hypot(lab[..., 1], lab[..., 2]) / 13) ** 2)[..., None]; lab[..., 1:] *= 1 - .45 * grey; p = lab[m]; r = np.random.default_rng(SEED); w = np.array([.60, 1.5, 1.5]); km = MiniBatchKMeans(k, random_state=3, n_init=4, batch_size=4096).fit(p[r.integers(len(p), size=min(60000, len(p)))] * w)
    lb = np.zeros(m.shape, int); lb[m] = km.predict(p * w); s = [nd.gaussian_filter(((lb == i) & m).astype('f4'), 1.5) for i in range(k)]; lb = np.argmax(s, 0); pal = np.array([km.cluster_centers_[i] / w for i in range(k)]); pal[:, 1:] *= sat; pal[:, 0] = np.clip((pal[:, 0] - 50) * 1.12 + 56, 12, 94); return color.lab2rgb(pal[lb]), lb, a
def eyes(f, base):
    """White, iris and lid, where the model's own eyes are."""
    if not os.path.exists(base + '_e.json'): return f
    K = 4; im = Image.fromarray((f * 255).clip(0, 255).astype('u1')).resize((f.shape[1] * K, f.shape[0] * K), Image.BICUBIC); d = ImageDraw.Draw(im); T = lambda v: tuple(int(q * 255) for q in v)
    for e in json.load(open(base + '_e.json')):
        if e['front'] < .30: continue
        l, r, up = (np.array(e[k], float) * K for k in ('l', 'r', 'up')); w0 = np.linalg.norm(up) / .038 * .0135; w0 *= .80 if w0 / K > 9 else 1; mid = (l + r) / 2; ax = (r - l) / max(1e-6, np.linalg.norm(r - l)); u = up / max(1e-6, np.linalg.norm(up)); flat = min(1, np.linalg.norm(r - l) / (np.linalg.norm(up) / .038 * .063)); turn = np.sign(e['side'][0]) * 0
        for q in (l, r):
            if e['front'] < .62 and np.dot(q - mid, ax) * (1 if np.linalg.norm(q) else 1) and np.linalg.norm(r - l) < w0 * 2.2 and q is l: continue
            w = w0 * max(.45, flat); P = lambda a, b: tuple(q + ax * a * w + u * b * w0)
            if e['shut']: d.line([P(-1.1, .1), P(0, -.25), P(1.1, .1)], fill=T((.12, .06, .05)), width=max(2, int(w0 * .28)), joint='curve'); continue
            d.polygon([P(-1.15, -.02), P(-.5, .42), (P(.1, .52)), P(.7, .35), P(1.2, -.05), P(.5, -.36), P(-.4, -.38)], fill=T((.93, .89, .80))); c = np.array(P(.05, .06)); R = w0 * .42; d.ellipse([c[0] - R * max(.6, flat), c[1] - R, c[0] + R * max(.6, flat), c[1] + R], fill=T((.10, .055, .04)))
            d.line([P(-1.3, -.05), P(-.5, .48), P(.1, .60), P(.75, .42), P(1.35, -.12)], fill=T((.09, .045, .04)), width=max(2, int(w0 * .26)), joint='curve'); d.line([P(-1.3, 1.05), P(-.2, 1.42), P(1.25, 1.12)], fill=T((.13, .07, .05)), width=max(2, int(w0 * .42)), joint='curve')
    return np.asarray(im.resize((f.shape[1], f.shape[0]), Image.LANCZOS), 'f4') / 255
def paint(base, k=16, scale=1., detail=1., **o):
    c, n, m = load(base); f, lb, a = flat(c, m, k, **o); L = a.mean(-1); d = nd.gaussian_filter(L, 1.0) - nd.gaussian_filter(L, 4.0); raw = np.clip(c.mean(-1), 0, 1) ** .7; raw = np.where(m, raw, nd.gaussian_filter(raw * m, 6) / np.maximum(nd.gaussian_filter(m.astype('f4'), 6), .05)); d = np.where(np.abs(d) > .02, d, 0) + .85 * (nd.gaussian_filter(raw, .8) - nd.gaussian_filter(raw, 3.2)) / np.maximum(nd.gaussian_filter(raw, 12), .18) * .5; ink = np.clip((-d - .017) * 14, 0, 1) * detail * .72; hi = np.clip((d - .024) * 11, 0, 1) * detail * .5
    ink = np.maximum(ink * nd.binary_erosion(m, iterations=2), lines(n, m, scale)); rim = nd.binary_dilation(m, iterations=int(2 * scale)) & ~nd.binary_erosion(m, iterations=int(1 + scale)); ink = np.maximum(ink, nd.gaussian_filter(rim.astype('f4'), .7)); f = f * (1 - hi[..., None]) + np.array([.97, .90, .72]) * hi[..., None]
    f = f * (1 - ink[..., None]) + np.array([.085, .045, .04]) * ink[..., None]; al = np.clip(nd.gaussian_filter(nd.binary_dilation(m, iterations=int(2 * scale)).astype('f4'), .8), 0, 1); return eyes(f, base), al
def over(g, f, al, x=0, y=0):
    H, W = g.shape[:2]; h, w = al.shape; x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h); a = al[y0 - y:y1 - y, x0 - x:x1 - x, None]; g[y0:y1, x0:x1] = g[y0:y1, x0:x1] * (1 - a) + f[y0 - y:y1 - y, x0 - x:x1 - x] * a; return g
if __name__ == '__main__':
    import sys; f, al = paint(sys.argv[1]); g = np.ones((*al.shape, 3)) * np.array([.55, .13, .10]); Image.fromarray((over(g, f, al).clip(0, 1) * 255).astype('u1')).save(sys.argv[2])
