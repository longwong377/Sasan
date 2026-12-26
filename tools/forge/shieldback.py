# The inside of a shield is not painted: bare boards, with the grip left as it was baked. Run once on the baked pictures.
import glob, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur
BACK = {'shield': ((162, 109), (141, 97), [(150, 57, 172, 168)]), 'scutum': ((121.5, 115), (116, 108), [(100, 84, 152, 148)])}
for f in sys.argv[1:] or sorted(glob.glob('public/assets/w_s[hc][iu][et]*_c.webp')):
    n = 'scutum' if 'scutum' in f else 'shield'
    im = Image.open(f); a = np.asarray(im.convert('RGB')).astype(float) / 255; h, w = a.shape[:2]; k = w / 480; (cx, cy), (rx, ry), grips = BACK[n]
    y, x = np.mgrid[0:h, 0:w] / k; sat = a.max(2) - a.min(2); iron = blur(((sat < 0.07) & (a.mean(2) > 0.42)).astype(float), 1.1 * k); inside = np.clip((1 - np.hypot((x - cx) / (rx * 1.09), (y - cy) / (ry * 1.09))) * 60, 0, 1) * np.where(np.hypot((x - cx) / (rx * 0.94), (y - cy) / (ry * 0.94)) < 1, 1, np.clip(1.4 - 2 * iron, 0, 1)); r = np.random.default_rng(7)
    grain = blur(r.normal(size=(h, w)), (22 * k, 0.8)); grain /= grain.std(); board = (x - cx) / 30 + 40; gap = np.abs(board - np.round(board)) * 30; tone = r.uniform(0.86, 1.1, 90)[np.floor(board + 0.5).astype(int) % 90]
    dirt = blur(r.normal(size=(h, w)), 9 * k); dirt /= dirt.std(); wood = np.array([0.43, 0.32, 0.21])[None, None] * (tone * (1 + 0.075 * grain + 0.06 * dirt) * (1 - 0.6 * np.exp(-(gap / 0.7) ** 2)))[..., None]
    lum = a @ [0.3, 0.59, 0.11]; keep = np.zeros((h, w))
    for x0, y0, x1, y1 in grips: keep = np.maximum(keep, ((x > x0) & (x < x1) & (y > y0) & (y < y1) & (lum < 0.40) & (a[..., 0] < 0.52) & (a[..., 0] - a[..., 2] > 0.08) & (a[..., 1] > 0.52 * a[..., 0])).astype(float))
    m = (inside * (1 - blur(keep, 0.6 * k)))[..., None]; Image.fromarray((np.clip(a * (1 - m) + wood * m, 0, 1) * 255).astype('uint8')).save(f, quality=90, method=6); print(f, w, h)
