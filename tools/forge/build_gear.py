"""Builds every wearable piece. Usage: build_gear.py part [part ...] ; each writes its own files."""
import sys, time, os, hashlib
import numpy as np
import mesh as M, rigging as R, wardrobe as Wd, hard as Hd, shell as Sh, sew
from shell import *
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)
swing = lambda top, bot: (lambda p: R.skirt(p, top, bot))
SOFT = {  'gown': (Wd.gown, 5200, 1024, lambda p: R.loose(p, 1.02, .82)), 'veil': (Wd.veil, 2400, 768, R.shroud),  # name: (maker, triangles for half, texture size, weights, repeating surface)
    'trousers': (Wd.trousers, 2200, 768, None), 'tunic': (Wd.tunic, 4200, 1024, swing(.98, .78)), 'smock': (Wd.smock, 4800, 1024, lambda p: R.loose(p, .98, .78)), 'mail': (Wd.mail, 3800, 1024, swing(.98, .78)), 'cuirass': (Wd.cuirass, 1600, 512, swing(.98, .74)), 'aventail': (Wd.aventail, 1100, 512, None), 'neckmail': (Wd.neckmail, 600, 512, None),
    'shoulders': (Wd.shoulders, 260, 256, None), 'boots': (Wd.boots, 1500, 512, None), 'greaves': (Wd.greaves, 280, 256, None), 'vambraces': (Wd.vambraces, 320, 256, None), 'longcoat': (Wd.longcoat, 2800, 768, swing(.98, .78)), 'quilted': (Wd.quilted, 3800, 1024, swing(.98, .78)), 'hem': (lambda B: Wd.tunic(B, .72, (.206, .187)), 3600, 768, swing(.98, .78))}
_here = os.path.dirname(os.path.abspath(__file__)); _key = hashlib.sha1(b''.join(open(f'{_here}/{f}.py', 'rb').read() for f in ('sew', 'wardrobe', 'man', 'shell'))).hexdigest()[:10]; KEEP = os.environ.get('SEWN', '/tmp/sasan_sewn')
PLEAT = {'gown': .8, 'smock': 1., 'tunic': .9, 'hem': .9, 'quilted': .30, 'mail': .28}   # how deep the belt gathers each into pleats
def pleats(B, d, k):
    """Below the belt cloth hangs in long folds: many and small where the belt gathers it, fewer and deeper as they run down and open. No two alike."""
    a = np.arctan2(np.broadcast_to(B.x, d.shape), -np.broadcast_to(B.z, d.shape) + .008).astype(np.float32); u = np.clip((1.035 - np.broadcast_to(B.y, d.shape)) / .52, 0, 1.1).astype(np.float32)
    w = a + .11 * np.sin(a * 2.3 + 1.1) + .07 * np.sin(a * 5.1 + .4) + .035 * np.sin(u * 5 + a * 3)                              # uneven spacing, slightly wandering
    big = (.5 + .5 * np.sin(w * 11)) ** 1.7 * (.60 + .40 * np.sin(a * 3.7 + 2.)); mid = (.5 + .5 * np.sin(w * 22 + 1.9)) ** 2 * (.55 + .45 * np.sin(a * 6.1 + 5.)); fine = (.5 + .5 * np.sin(w * 47)) ** 2
    s = lambda q0, q1: np.clip((u - q0) / (q1 - q0), 0, 1) ** 2 * (3 - 2 * np.clip((u - q0) / (q1 - q0), 0, 1)); h = .0230 * big * s(.06, .75) + .0105 * mid * s(.02, .28) * (1 - .5 * s(.45, 1.)) + .0040 * fine * s(0, .05) * (1 - s(.12, .42)); return (d - k * (h - .42 * h.max() * s(.1, .9) * .5) * (u > 0)).astype(np.float32)
def shell_of(name, B):
    F, clip = settled(name, B); return (Field(B, pleats(B, F.d, PLEAT[name])) if name in PLEAT else F), clip
def settled(name, B):
    """A garment as a field, folds and all. What has been left to settle once is kept."""
    F, clip = SOFT[name][0](B)
    if name not in sew.CUT: return F, clip
    p = f'{KEEP}/{name}_{_key}.npy'; os.makedirs(KEEP, exist_ok=True)
    if os.path.exists(p): return Field(B, np.load(p)), clip
    was, Wd.HAND = Wd.HAND, 0.; F, clip = SOFT[name][0](B); Wd.HAND = was; F = sew.fit(F, clip, B, name)
    if name == 'trousers': F = Field(B, np.maximum(Wd.under(F.d, np.maximum(settled('boots', B)[0].d, .20 - B.y), .0055, .008), B.y - 1.06).astype(np.float32))   # tucked into the boots
    np.save(p, F.d); return F, clip
def sole(B):
    """A turned leather sole that stands out under the boot, and a low heel of two lifts."""
    x, z = B.x - Wd.FT.joint[0], B.z; t = np.clip((z + .206) / .281, 0, 1); half = np.interp(t, [0, .06, .16, .30, .46, .66, .84, .95, 1], [.011, .0255, .0365, .0435, .0415, .0345, .0350, .0275, .006]) + .0055; mid = np.interp(t, [0, .3, .6, 1], [-.004, .008, .004, .0]); u = np.abs(x - mid) - half; e = np.maximum(-.212 - z, z - .083)
    return np.minimum(np.maximum(np.maximum(u, e), np.abs(B.y - .009) - .0075), np.maximum(np.maximum(u + .003, np.maximum(.020 - z, e)), np.abs(B.y - .004) - .012))
def cobbled(p):
    """What a shoemaker adds to a boot, as height: a strap over the instep and one under the knee, a stitched welt above the sole, a seam up the side. The same lines are coloured in materials.ts."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; lay = lambda d, w, soft=.0014: 1 - step(w - soft, w + soft, np.abs(d))
    ankle = y - (.104 - .27 * z); knee = y - .372; up = step(.105, .125, y)
    h = .0030 * np.maximum(lay(ankle, .0085), lay(knee, .0080)); h -= .0009 * np.maximum(lay(np.abs(ankle) - .0062, .0009, .0006), lay(np.abs(knee) - .0058, .0009, .0006)); h += .0022 * lay(y - .0195, .0040, .0012); h -= .0014 * lay(z - .014, .0012, .0008) * up * (1 - np.maximum(lay(ankle, .0085), lay(knee, .0080))); h += .0008 * lay(np.abs(z - .014) - .0045, .0022) * up
    return h
def soft(name, B):
    fn, tris, size, w = SOFT[name]; F, clip = shell_of(name, B)
    if name == 'boots': F = Field(B, np.minimum(F.d, sole(B)).astype(np.float32))
    if name in ('mail', 'cuirass', 'shoulders', 'vambraces', 'longcoat', 'quilted', 'greaves'):
        t = shell_of('tunic', B)[0].d if name != 'boots' and name != 'greaves' else None; d = F.d
        if name in ('mail', 'longcoat', 'quilted', 'vambraces'): d = Wd.under(d, t, .006)
        if name == 'cuirass': d = Wd.under(d, shell_of('mail', B)[0].d, .007)
        if name == 'shoulders': d = Wd.under(d, shell_of('mail', B)[0].d, .009)
        F = Field(B, d.astype(np.float32))
    s = Shell(F, clip, tris, weights=w, **({'label': label_boot} if name == 'boots' else {})); k = s.bake(size, 'g_' + name, relief=(lambda f: lambda p: f(p) * .28 + (cobbled(p) if name == 'boots' else 0))(Wd.creases(name)) if name in ('gown', 'veil', 'smock', 'tunic', 'hem', 'trousers', 'boots', 'quilted', 'mail') else None); say(name, len(s.m.f), 'triangles', k // 1024, 'KB'); p = M.Pack(); p.meta['mesh'] = s.pack(p); p.save('g_' + name)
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
