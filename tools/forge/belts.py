"""Belts with gold plaques and hanging straps, and the scabbard at the left hip. Usage: belts.py belt belt_war scabbard"""
import sys, time
import numpy as np
import mesh as M, rigging as R, wardrobe as Wd
from hard import Box, build
from shell import Body, Field, smin, smax, st_
from arms import tone, Clump, forge, slab, orb, rod, pearls, ell

def belt(name):
    b = Body(); F = [Wd.tunic(b)[0].d] if name == 'belt' else [Wd.tunic(b)[0].d, Wd.mail(b)[0].d, Wd.cuirass(b)[0].d - .002]; F = Field(b, np.minimum.reduce(F).astype(np.float32)); g = Box(.27, (.885, 1.115), (-.225, .245), .0021); P = np.stack([a.ravel() for a in np.meshgrid(g.X, g.Y, g.Z, indexing='ij')], 1); shape = (len(g.X), len(g.Y), len(g.Z)); y0 = 1.062
    def parts(p):
        f = F.sample(p); x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2] - .01; a = np.arctan2(x, -z); r = np.hypot(x, z); v = np.abs(y - y0); hide = np.maximum(np.maximum(f - .0062, -(f + .003)), v - .0165); gold = np.full(len(p), .3); gem = np.full(len(p), .3)
        for i, k in enumerate(np.linspace(.34, np.pi - .12, 8)):
            u = np.abs(a - k) * r; gold = np.minimum(gold, np.maximum(np.maximum(f - .0088, -f), np.maximum(np.hypot(np.maximum(u - .0045, 0), np.maximum(v - .0060, 0)) - .0062, 0 * u - 1))); gold = np.minimum(gold, np.sqrt(u * u + (y - y0) ** 2 + (f - .0090) ** 2) - .0040)
        gold = np.minimum(gold, np.maximum(np.maximum(f - .0105, -f), np.hypot(np.maximum(x - .013, 0), np.maximum(v - .0135, 0)) - .0068)); ring = np.sqrt((np.hypot(x, y - y0) - .0125) ** 2 + (f - .0105) ** 2) - .0024; gold = np.minimum(gold, ring); gem = np.sqrt((x / .0085) ** 2 + ((y - y0) / .0085) ** 2 + ((f - .0100) / .0050) ** 2) * .005 - .005
        for k, L in ((.52, .105), (.80, .135), (1.12, .110), (1.95, .100)):
            u = np.abs(a - k) * r; s = np.maximum(np.maximum(np.maximum(f - .0050, -(f + .002)), u - .0066), np.maximum(y - y0, y0 - L - y)); hide = np.minimum(hide, s); e = y - (y0 - L + .012); gold = np.minimum(gold, np.maximum(np.maximum(f - .0072, -f), np.hypot(np.maximum(u - .0035, 0), np.maximum(np.abs(e) - .0120, 0)) - .0050)); gold = np.minimum(gold, np.sqrt(u * u + (y - (y0 - L * .52)) ** 2 + (f - .0055) ** 2) - .0045)
        return dict(hide=hide, gold=gold, garnet=gem)
    D = parts(P); d = np.minimum.reduce(list(D.values())).reshape(shape); names = list(D)
    def paint(p, n, ao):
        D = parts(p); w = np.argmin(np.stack(list(D.values())), 0); o = dict(color=np.zeros_like(p), metal=np.zeros(len(p)), rough=np.zeros(len(p)), normal=n.copy())
        for i, k in enumerate(names):
            s = np.nonzero(w == i)[0]
            if len(s): c, m, r, h = tone(k if k != 'hide' else 'wood', p[s], n[s], ao[s]); o['color'][s] = c * (1 if k != 'hide' else .55); o['metal'][s] = m; o['rough'][s] = r; o['normal'][s] = h if k != 'hide' else n[s]
        return o
    m = build(g, d, lambda v: -.0012 - F.sample(v), 1700, 'g_' + name, (1024, 512), paint, label=lambda v, f: np.where(v[f].mean(1)[:, 2] < .01, 0, 1), weights=lambda v: R.skirt(v, .98, .78), parts=1); q = M.Pack(); q.meta['mesh'] = q.mesh(m, m.j, m.k); q.save('g_' + name)

def scabbard():
    def fn(x, y, z):
        t = np.clip(-y / .80, 0, 1); a, b = .0305 - .0060 * t, .0112 - .0028 * t; body = np.maximum(ell(x, z, a, b), np.maximum(y, -.800 - y)); g = lambda w0, w1, k=.0016: np.maximum(ell(x, z, a + k, b + k), np.maximum(y - w0, w1 - y)); gold = np.minimum(np.minimum(g(.006, -.046), g(-.735, -.806)), orb(x, y, z, (0, -.808, 0), (.0190, .0095, .0095))); gold = np.minimum(gold, np.minimum(np.maximum(np.hypot(np.abs(x) - a, z) - .0030, np.maximum(y, -.800 - y)), np.minimum(g(-.372, -.384, .0012), g(-.712, -.722, .0012)))); plume = g(-.040, -.375, .0006)
        for yc in (-.115, -.345):
            gold = np.minimum(gold, g(yc + .030, yc - .030, .0013)); lobe = np.maximum(np.minimum(np.hypot(x - .0290, y - yc - .008) - .0185, np.hypot((x - .0270) * 1.2, (y - yc + .018)) - .0130), np.abs(z) - .0032); hole = np.hypot(x - .0350, y - yc - .008) - .0060; gold = np.minimum(gold, smax(lobe, -hole, .001))
        P = [(k * .0062, yy, f * .0125) for yy in (-.0405, -.0010) for k in range(-3, 4) for f in (-1, 1)]; gold = np.minimum(gold, pearls(x, y, z, P, .0017)); gem = np.minimum(orb(x, y, np.abs(z), (0, -.0205, .0122), (.0070, .0070, .0032)), np.minimum(orb(x, y, np.abs(z), (0, -.115, .0118), (.0055, .0055, .0028)), orb(x, y, np.abs(z), (0, -.345, .0110), (.0055, .0055, .0028)))); return {'red skin': body, 'plume': plume, 'gold': gold, 'garnet': gem}
    c = Clump((-.034, .056), (-.822, .012), (-.018, .018), .0017, 1500, fn, 1.0); up = np.array([.07, .76, -.65]); up /= np.linalg.norm(up); out = np.array([-1., 0, 0]); out -= up * (out @ up); out /= np.linalg.norm(out); X = np.cross(up, out); Rm = np.stack([X, up, out], 1); forge('scabbard', [c], 1024, 256, file='g_scabbard', pose=(Rm, np.array([-.222, 1.005, -.055])), bone='skirt6')
if __name__ == '__main__':
    t = time.time()
    for n in sys.argv[1:]: (scabbard() if n == 'scabbard' else belt(n)); print(n, f'{time.time() - t:.1f}s', flush=True)
