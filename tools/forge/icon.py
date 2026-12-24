"""The desktop icon: a pearl roundel, as on Sasanian silk, around the head of the Simurgh from the dream card.
Usage: python icon.py out_dir   writes icon.png, icon.ico, icon.icns"""
import sys, math, os
from PIL import Image, ImageDraw, ImageFilter
N = 2048; C = N / 2; HERE = os.path.dirname(os.path.abspath(__file__))
def disc(d, r, fill, x=C, y=C): d.ellipse([x - r, y - r, x + r, y + r], fill=fill)
im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
disc(d, 1010, (26, 12, 8)); disc(d, 985, (214, 160, 62)); disc(d, 962, (122, 24, 20))
for k in range(20):
    a = k / 20 * math.tau; x, y = C + 848 * math.cos(a), C + 848 * math.sin(a); disc(d, 104, (26, 12, 8), x, y); disc(d, 92, (247, 236, 208), x, y); disc(d, 40, (222, 200, 150), x + 8, y + 10)
disc(d, 735, (26, 12, 8)); disc(d, 715, (214, 160, 62)); disc(d, 690, (28, 58, 128))
b = Image.open(f'{HERE}/../../public/assets/d_simurgh.webp').convert('RGB'); w, h = b.size; s = 0.46 * w; cx, cy = w * .755, h * .205
face = b.crop((int(cx - s / 2), int(cy - s / 2), int(cx + s / 2), int(cy + s / 2))).resize((1370, 1370), Image.LANCZOS)
m = Image.new('L', (1370, 1370), 0); ImageDraw.Draw(m).ellipse([5, 5, 1365, 1365], fill=255); im.paste(face, (int(C - 685), int(C - 685)), m)
out = sys.argv[1]; big = im.resize((1024, 1024), Image.LANCZOS); big.save(f'{out}/icon.png'); big.save(f'{out}/icon.ico', sizes=[(k, k) for k in (16, 24, 32, 48, 64, 128, 256)]); big.save(f'{out}/icon.icns')
