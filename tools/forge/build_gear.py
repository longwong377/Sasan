"""Builds every wearable piece. Usage: build_gear.py part [part ...] ; each writes its own files."""
import sys, time
import numpy as np
import mesh as M, rigging as R, wardrobe as Wd, hard as Hd, shell as Sh
from shell import *
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)
swing = lambda top, bot: (lambda p: R.skirt(p, top, bot))
SOFT = {  # name: (maker, triangles for half, texture size, weights, repeating surface)
    'trousers': (Wd.trousers, 1300, 768, None), 'tunic': (Wd.tunic, 3000, 1024, swing(.98, .78)), 'smock': (Wd.smock, 3100, 1024, lambda p: R.loose(p, .98, .78)), 'mail': (Wd.mail, 2500, 1024, swing(.98, .78)), 'cuirass': (Wd.cuirass, 1600, 512, swing(.98, .74)), 'aventail': (Wd.aventail, 1100, 512, None), 'neckmail': (Wd.neckmail, 600, 512, None),
    'shoulders': (Wd.shoulders, 260, 256, None), 'boots': (Wd.boots, 900, 512, None), 'greaves': (Wd.greaves, 280, 256, None), 'vambraces': (Wd.vambraces, 320, 256, None), 'longcoat': (Wd.longcoat, 2800, 768, swing(.98, .78)), 'quilted': (Wd.quilted, 2400, 768, swing(.98, .78)), 'hem': (lambda B: Wd.tunic(B, .72, (.206, .187)), 2600, 768, swing(.98, .78))}
def soft(name, B):
    fn, tris, size, w = SOFT[name]; F, clip = fn(B)
    if name in ('mail', 'cuirass', 'shoulders', 'vambraces', 'longcoat', 'quilted', 'greaves', 'boots'):
        t = Wd.tunic(B)[0].d if name != 'boots' and name != 'greaves' else None; d = F.d
        if name in ('mail', 'longcoat', 'quilted', 'vambraces'): d = Wd.under(d, t, .006)
        if name == 'cuirass': d = Wd.under(d, Wd.mail(B)[0].d, .007)
        if name == 'shoulders': d = Wd.under(d, Wd.mail(B)[0].d, .009)
        F = Field(B, d.astype(np.float32))
    s = Shell(F, clip, tris, weights=w, **({'label': label_boot} if name == 'boots' else {})); k = s.bake(size, 'g_' + name, relief=Wd.creases(name) if name in ('smock', 'tunic', 'hem', 'trousers', 'boots', 'quilted', 'mail') else None); say(name, len(s.m.f), 'triangles', k // 1024, 'KB'); p = M.Pack(); p.meta['mesh'] = s.pack(p); p.save('g_' + name)
def solid(name, m): p = M.Pack(); p.meta['mesh'] = p.mesh(m, m.j, m.k); p.save('g_' + name); say(name, len(m.f))
def hardpiece(name):
    if name in ('hair', 'beard', 'turban'): import hair; return solid(name, hair.make(name))
    B = Hd.Box(.135, (1.50, 1.88), (-.155, .15), .0015)
    if name == 'helm_persian': D = Hd.Dome(); d, s = Hd.spangenhelm(B, D); solid(name, Hd.build(B, d, None, 2300, 'g_' + name, 1024, Hd.helmet_paint(B, s)))
    if name == 'helm_guard': D = Hd.Dome(h=.158, p=2.1, q=1.35); d, s = Hd.spangenhelm(B, D); solid(name, Hd.build(B, d, None, 2300, 'g_' + name, 1024, Hd.helmet_paint(B, s, Hd.GOLD * .96, Hd.SILVER)))
    if name == 'helm_roman': D = Hd.Dome(h=.136, p=2.2, q=1.7); d, s = Hd.spangenhelm(B, D); d = np.minimum(d, Hd.cheeks(B, D)[0]); solid(name, Hd.build(B, d, None, 2700, 'g_' + name, 1024, Hd.helmet_paint(B, s, Hd.IRON * 1.15, Hd.BRONZE * 1.2, False), parts=2))
    if name == 'helm_steppe': D = Hd.Dome(h=.176, p=1.55, q=1.35); d, l = Hd.lamellar_helm(B, D); L = Field(B, np.broadcast_to(l, d.shape).astype(np.float32)); solid(name, Hd.build(B, d, None, 2000, 'g_' + name, 1024, Hd.simple_paint(Hd.IRON * 1.1, 1, .36, zone=[(lambda p: step(.0006, -.0004, L.sample(p)), (.20, .035, .025), 0, .8), (lambda p: step(.012, .010, np.abs(p[:, 1] - D.y0 - .008)), Hd.BRONZE, 1, .4)])))
    if name == 'mask': d, c = Hd.mask(B); solid(name, Hd.build(B, d, c, 2200, 'g_' + name, 1024, Hd.simple_paint(Hd.SILVER * .92, 1, .30, detail=lambda q: .00005 * fbm(q, 500, 2, 5) + .00025 * fbm(q, 60, 2, 6), zone=[(lambda p: np.maximum(np.exp(-((p[:, 1] - 1.5895 + .25 * np.maximum(p[:, 0] - .02, 0)) / .009) ** 2) * (p[:, 0] < .055) * (p[:, 2] < -.07), np.exp(-((p[:, 1] - 1.678) / .008) ** 2)) * 1.0, Hd.GOLD, 1, .28)])))
if __name__ == '__main__':
    names = sys.argv[1:]; B = Body() if any(n in SOFT for n in names) else None
    for n in names: soft(n, B) if n in SOFT else hardpiece(n)
