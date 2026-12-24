"""Small pictures of goods for the market: the photographs of tools/wares.cjs and wares3d.py cut to size, given ink and flat colour so they sit on a painted page."""
import sys, glob, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets')
W, H = 288, 208
def small(im, name):
    box = im.getchannel('A').point(lambda a: 255 * (a > 40)).getbbox(); im = im.crop(box)
    if name == 'vambraces': h = im.crop((0, 0, im.width // 3, im.height)); h = h.crop(h.getchannel('A').getbbox()); im = Image.new('RGBA', (h.width * 5 // 2, h.height)); im.paste(h, (0, 0)); im.paste(h.transpose(Image.FLIP_LEFT_RIGHT), (h.width * 3 // 2, 0))
    im = im.crop((0, 0, im.width, int(im.height * .5))) if name in ('spearman', 'bowman', 'daylamite', 'savar') else im; s = min((W - 24) / im.width, (H - 20) / im.height); k = 3; im = im.resize((max(1, round(im.width * s * k)), max(1, round(im.height * s * k))), Image.LANCZOS)
    big = Image.new('RGBA', (W * k, H * k)); big.alpha_composite(im, ((W * k - im.width) // 2, (H * k - im.height) // 2)); a = np.asarray(big).astype(float) / 255; c, al = a[..., :3], a[..., 3]
    q = np.stack([nd.median_filter(c[..., i], 7) for i in range(3)], -1); L = q @ [.3, .59, .11]; lv = np.clip(L * 1.35 + .06, 0, 1); lv = .55 * lv + .45 * np.round(lv * 4) / 4; q = np.clip(q / np.maximum(L, .02)[..., None] ** .85 * lv[..., None], 0, 1); m = q.mean(-1, keepdims=True); q = np.clip(m + (q - m) * 1.35, 0, 1)
    g = nd.gaussian_gradient_magnitude(nd.gaussian_filter(L, 1.2), 1.4); ink = np.clip((g - .035) * 14, 0, .85) * (al > .5); edge = nd.binary_dilation(al > .5, iterations=5) & ~nd.binary_erosion(al > .5, iterations=2); pen = np.array([.15, .09, .06])
    out = q * (1 - ink[..., None]) + pen * ink[..., None]; out[edge] = pen; A = np.maximum(al, edge); r = Image.fromarray((np.clip(np.dstack([out, A]), 0, 1) * 255).astype(np.uint8), 'RGBA').resize((W, H), Image.LANCZOS); r.save(f'{OUT}/d_g_{name}.webp', quality=84); return r
if __name__ == '__main__':
    done = [small(Image.open(p).convert('RGBA'), os.path.basename(p)[:-4]) for p in sorted(glob.glob(sys.argv[1] + '/*.png'))]
    s = Image.new('RGB', (W * 6, H * -(-len(done) // 6)), (251, 241, 216)); [s.paste(d, (i % 6 * W, i // 6 * H), d) for i, d in enumerate(done)]; s.save(sys.argv[1] + '/all.jpg')
