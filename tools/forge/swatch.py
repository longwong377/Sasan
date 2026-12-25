"""Looks at finished surfaces under a low sun: swatch.py out.png name ... (`name@k` enlarges k times)."""
import sys, numpy as np
from PIL import Image
A = '/'.join(__file__.split('/')[:-3]) + '/public/assets/' if __file__.startswith('/') else '../../public/assets/'
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def view(name, w=900):
    name, _, k = name.partition('@'); c = np.asarray(Image.open(f'{A}t_{name}_c.webp').convert('RGB')) / 255.; n = np.asarray(Image.open(f'{A}t_{name}_n.webp').convert('RGB')) / 255.
    if c.shape != n.shape: n = np.asarray(Image.fromarray((n * 255).astype('u1')).resize(c.shape[:2])) / 255.
    m = int(c.shape[0] / float(k or 1)); c, n = c[:m, :m], n[:m, :m]; x, y = n[..., 0] * 2 - 1, n[..., 1] * 2 - 1; z = np.sqrt(np.maximum(1 - x * x - y * y, .02)); L = np.array([-.62, .52, .58]); L /= np.linalg.norm(L); d = np.maximum(x * L[0] + y * L[1] + z * L[2], 0)
    v = lin(c) * (d[..., None] * np.array([2.6, 2.35, 1.95]) * (n[..., 2:] * .5 + .5) + n[..., 2:] * np.array([.42, .50, .62])); v = v / (1 + v * .35); v = np.clip(v, 0, 1); v = np.where(v < .0031, v * 12.92, 1.055 * v ** (1 / 2.4) - .055); return np.asarray(Image.fromarray((v * 255).astype('u1')).resize((w, w), Image.LANCZOS))
l = sys.argv[2:]; w = 900 if len(l) <= 4 else 620; k = 2 if len(l) <= 4 else 3; P = [view(a, w) for a in l]; P += [np.zeros_like(P[0])] * (-len(P) % k); Image.fromarray(np.concatenate([np.concatenate(P[i:i + k], 1) for i in range(0, len(P), k)], 0)).save(sys.argv[1])
