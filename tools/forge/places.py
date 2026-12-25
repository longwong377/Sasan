"""The three places, in metres. The fight happens around the origin; nothing solid stands within 10 m of it."""
import numpy as np
from build import A, Build, Frame, arch, rect
from noise import fbm

def ring(n, r, y=0., a0=0.): t = np.linspace(0, 2 * np.pi, n, endpoint=False) + a0; return np.stack([r * np.sin(t), np.full(n, y), r * np.cos(t)], 1)
def ground(b, mat, R, inner=13., n=26, wave=None, out=16, dens=.35):
    """Floor: fine squares where the fight is, and a skirt beyond that shares its edges, so that no crack opens on a slope."""
    x = np.linspace(-inner, inner, n + 1); X, Z = np.meshgrid(x, -x); Y = np.zeros_like(X) if wave is None else wave(X, Z); b.sheet(mat, np.stack([X, Y, Z], -1), np.stack([X, -Z], -1), dens=1.7)
    far = inner + (R - inner) * np.linspace(0, 1, out + 1) ** 1.35; mid = x if n <= 40 else x[::2]; L = np.concatenate([-far[::-1], mid[1:-1], far])
    for xs, zs in ((L, far[::-1]), (L, -far), (-far[::-1], mid[::-1]), (far, mid[::-1])): X, Z = np.meshgrid(xs, zs); Y = np.zeros_like(X) if wave is None else wave(X, Z); b.sheet(mat, np.stack([X, Y, Z], -1), np.stack([X, -Z], -1), smooth=60., dens=dens)
def cornice(b, fr, x0, x1, y, out=.16, h=.22, mat='plaster', back=0.): b.sweep(mat, [(x0, y), (x1, y)], [(0, back), (0, out * .35), (h * .35, out * .5), (h * .5, out), (h, out), (h, -.5)], fr, smooth=25.)
def band(b, fr, mat, x0, x1, y, h, w=.05):
    """Carved strip standing a little proud of the wall."""
    b.plate(mat, fr, rect(x0, x1, y, y + h), w=w, off=(0, -y)); b.plate('plaster', fr, rect(x0, x1, y, y + h), depth=w, w=w, front=False)
def archivolt(b, fr, path, mat='rose', h=.42, w=.07, gap=.03):
    p = np.asarray(path); b.sweep(mat, p, [(gap, w), (gap + h, w)], fr, smooth=50.); b.sweep('plaster', p, [(gap, 0), (gap, w)], fr, smooth=50.); b.sweep('plaster', p, [(gap + h, w), (gap + h, w + .04), (gap + h + .07, w + .04), (gap + h + .07, 0)], fr, smooth=30.)
def jar(b, x, z, s=1., mat='clay', turn=0.): b.__dict__.setdefault('wants', []).append(('jar' if s > .75 else 'jar2', x, z, (x * 97 + z * 41) % 360, s if s > .75 else s * 1.05))
def brazier(b, x, z, y=0., s=1.):
    """Bronze fire bowl on three lion-footed legs."""
    b.lathe('bronze', np.array([(.0, .80), (.10, .80), (.26, .88), (.33, 1.0), (.36, 1.02), (.355, 1.05), (.30, 1.04), (.20, .95), (.0, .92)]) * s, (x, y, z), 18, dens=.5)
    for a in (0, 2.094, 4.189):
        q = np.array([(.10, .84), (.17, .55), (.15, .25), (.24, .0)]) * s; d = A(np.sin(a), 0, np.cos(a)); u = A(np.cos(a), 0, -np.sin(a)); P = [x_ * d + A(x, y + h, z) for x_, h in q]
        for f, g in ((u * .018, d * .018), (d * .018, -u * .018), (-u * .018, -d * .018), (-d * .018, u * .018)): b.sheet('bronze', [[p + f - g for p in P], [p + f + g for p in P]], flip=True, dens=.4)
    b.lathe('ember', np.array([(.0, .985), (.12, .985), (.24, .96), (.30, .97)])[::-1] * s, (x, y, z), 12, dens=.3)
def door(b, fr, x, w, h, mat='wood', deep=.0, seam=True):
    """Two plank leaves with iron straps, in a frame."""
    for q in (-1, 1): b.plate(mat, fr, rect(x + min(0, q * w / 2) + .01, x + max(0, q * w / 2) - .01, 0, h), depth=.08, w=deep, off=(q * .37, 0))
    if seam: b.plate(mat, fr, rect(x - .05, x + .05, 0, h), w=deep - .05, dens=.2)      # a rebate, so that no daylight stands in the crack
    for y in (.45, h * .5, h - .5): b.plate('iron', fr, rect(x - w / 2 + .05, x + w / 2 - .05, y, y + .09), depth=.02, w=deep + .02)
    for q in (-1, 1): ring_ = [(x + q * .16 + .07 * np.cos(t), 1.15 + .07 * np.sin(t)) for t in np.linspace(0, 6.283, 13)]; b.sweep('iron', ring_, [(-.012, .02), (0, .035), (.012, .02)], fr); 
def spear(b, p, d, L, up=A(0, 1, 0), r=.014, head=True):
    """Shaft from p along d, with a leaf blade."""
    d = d / np.linalg.norm(d); s = np.cross(d, A(.3, .2, .9)); s /= np.linalg.norm(s); t = np.cross(d, s); a = np.linspace(0, 2 * np.pi, 7); C = np.cos(a)[:, None] * s + np.sin(a)[:, None] * t; b.sheet('shaft', [p + r * C, p + d * L + r * .8 * C], flip=True, dens=.4)
    if head: q = p + d * L; b.sheet('iron', [q + .016 * C, q + d * .08 + .018 * C, q + d * .16 + C * [.032], q + d * .34 + C * .001], flip=True, smooth=20., dens=.4)
def shield(b, p, n, r=.42, mat='shield'):
    """Round shield leaning with its face along n."""
    n = n / np.linalg.norm(n); u = np.cross(A(0, 1, 0), n); u /= np.linalg.norm(u); v = np.cross(n, u); a = np.linspace(0, 2 * np.pi, 25); C = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; P = [p + n * h + C * q for q, h in ((r, 0), (r, .015), (r * .96, .03), (r * .6, .085), (r * .22, .12), (r * .21, .135), (r * .16, .17), (0.001, .185))]
    b.sheet(mat, P[:5], np.stack([np.stack([np.cos(a), np.sin(a)], 1) * q for q in (1, 1, .96, .6, .22)]) * .5 + .5, dens=.7); b.sheet('bronze', P[4:], dens=.5); b.sheet('shaft', [p + C * 0.001, p + C * r], dens=.4)
def rug(b, x0, x1, z0, z1, y, mat='rug', fringe=True): b.plate(mat, Frame((0, y, 0), '+y'), rect(x0, x1, -z1, -z0), depth=.02, off=(-x0, z1), dens=1.2)
def cypress(b, x, z, H=8., r=.85, seed=1, y0=0., bole=1., bed=True):
    """Flame-shaped evergreen: dark core and hundreds of leaf sprays."""
    g = np.random.default_rng(seed); b.lathe('bark', [(.46 * H / 8, -.12), (.27 * H / 8, .06), (.17 * H / 8, .30), (.125 * H / 8, .7), (.11 * H / 8, bole + .5), (.03, H * .6)], (x, y0, z), 9, smooth=60., dens=.3); a_ = np.linspace(0, 6.283, 15); bed and b.sheet('mound', [np.stack([x + R_ * H / 8 * (1 + .15 * np.sin(3 * a_ + seed) + .08 * np.sin(5 * a_)) * np.sin(a_), np.full(15, y0 + h_), z + R_ * H / 8 * (1 + .15 * np.sin(3 * a_ + seed) + .08 * np.sin(5 * a_)) * np.cos(a_)], 1) for R_, h_ in ((1.5, -.10), (1.0, .03), (.6, .12), (.32, .20))], smooth=70., dens=.3); [b.sheet('bark', [[A(x, y0, z) + (A(np.sin(q), 0, np.cos(q)) * (.12 + L * k) + A(0, .22 * (1 - k) ** 2 + .05 - .10 * k, 0) + A(np.cos(q), 0, -np.sin(q)) * e_ * .07 * (1.1 - k) + A(0, .06 * (1.1 - k) * (e_ == 0), 0)) * H / 8 for e_ in (1, 0, -1)] for k in np.linspace(0, 1, 5)], smooth=70., flip=True, dens=.2) for q, L in ((g.uniform(0, 1) + i * 1.05, g.uniform(.5, .95)) for i in range(6))]; prof = lambda t: r * np.sin(np.pi * np.clip(t, 0, 1) ** .62) ** .85 * (1 - .25 * t) + .02
    n = int(H * 105); t = (np.arange(n) + g.random(n)) / n; a = np.arange(n) * 2.39996 + g.random(n) * .5; R = prof(t) * (1 - .42 * g.random(n) ** 1.6); y = .45 + y0 + (bole - 1.) + t * (H - .5 - (bole - 1.)); d = np.stack([np.sin(a), np.zeros(n), np.cos(a)], 1); P, N, U = [], [], []
    for i in range(n):
        o = d[i] * R[i] + A(x, y[i], z); s = g.uniform(.26, .46) * (1 - .30 * t[i]); up = A(0, 1, 0) * .94 + d[i] * .30 + g.normal(0, .08, 3); up /= np.linalg.norm(up); tw = a[i] + g.uniform(-.7, .7); u = A(np.cos(tw), 0, -np.sin(tw)); Q = [o - u * s * .45 - up * s * .5, o + u * s * .45 - up * s * .5, o + u * s * .45 + up * s * .8, o - u * s * .45 + up * s * .8]; k = g.integers(0, 2); P += [Q[0], Q[1], Q[2], Q[0], Q[2], Q[3]]; N += [d[i] * .8 + A(0, .45, 0)] * 6; U += [(k / 4, 0), (k / 4 + .25, 0), (k / 4 + .25, 1), (k / 4, 0), (k / 4 + .25, 1), (k / 4, 1)]
    b.cards.append((np.array(P), np.array(N), np.array(U), np.repeat(np.clip(.34 + .66 * (R / prof(t) - .58) / .40 + g.uniform(-.10, .06, n), .3, 1), 6)))

def yard():
    """A noble family's court: great open hall to the north, columned walks either side, the gate to the south. Late sun."""
    b = Build(); b.cards = []; W = 12.5; ground(b, 'ground', 16.4)
    # stone path around the edge
    for s in (-1, 1): b.box('flags', (-W, W), (-.1, .045), sorted((s * (W - 1.5), s * W)), '-y', bevel=.02); b.box('flags', sorted((s * (W - 1.5), s * W)), (-.1, .045), (-W + 1.5, W - 1.5), '-y', bevel=.02)
    # ---- north: the iwan
    f = Frame((0, 0, -W)); top = 9.4; big = arch(6.4, 3.5, 3.9, 34); low = [arch(1.55, 2.35, .78, 14, base=.55, x=s * (4.95 + 2.75 * i)) for s in (-1, 1) for i in range(3)]; high = [arch(.86, 6.1, .43, 10, base=5.05, x=s * (4.42 + 1.38 * i)) for s in (-1, 1) for i in range(6)]
    b.plate('plaster', f, rect(-13.4, 13.4, 0, top), [big] + low + high, .42, dens=1.3); g = Frame((0, 0, -W - .42))
    for s in (-1, 1): b.plate('plaster', g, rect(*sorted((s * 3.2, s * 13.4)), 0, top), dens=.8)
    archivolt(b, f, big, 'rose', .42, .08); archivolt(b, f, arch(6.4 + 1.12, 3.5, 3.9 + .56, 34), 'vine', .62, .05, .0)
    for s in (-1, 1):
        band(b, f, 'vine', *sorted((s * 4.02, s * 13.4)), 4.02, .62); 
        for i in range(4): b.column('plaster', s * (3.92 + .0 + 2.75 * i) if i else s * 3.95, -W, .045, 4.0, .23, half=0.)
        for i in range(3): b.plate('wings', g, rect(s * (4.95 + 2.75 * i) - .55, s * (4.95 + 2.75 * i) + .55, 1.25, 2.35), w=.04, off=(-(s * (4.95 + 2.75 * i) - .55), -1.25))
        for i in range(7): b.column('plaster', s * (3.73 + 1.38 * i), -W, 4.75, 7.0, .115, half=0., base=.2) if i else None
    band(b, f, 'palm', -13.4, 13.4, 8.15, .64); cornice(b, f, -13.4, 13.4, 8.82, .22, .3); cornice(b, f, -13.4, -4.6, 4.66, .12, .14); cornice(b, f, 4.6, 13.4, 4.66, .12, .14); b.merlons('plaster', f, -13.4, 13.4, 9.12, 1.05, 1.0, .40, .42)
    # inside the hall: vault, floor, back wall
    z0, z1 = -W - .42, -W - 7.6; c = big[::-1]; P = np.stack([np.stack([c[:, 0], c[:, 1], np.full(len(c), z)], 1) for z in np.linspace(z0, z1, 6)]); b.sheet('plaster', P, smooth=50., dens=.8, flip=False); k = Frame((0, 0, z1)); dr = arch(1.7, 2.1, .85, 16, base=.45); b.plate('plaster', k, rect(-3.2, 3.2, 0, 7.4), [dr], .5, dens=.8); archivolt(b, k, dr, 'rose', .28, .05); d2 = Frame((0, .45, z1 - .4)); door(b, d2, 0, 1.7, 2.95, seam=False)
    for s in (-1, 1): b.plate('wings', k, rect(s * 2.15 - .6, s * 2.15 + .6, 2.0, 3.2), w=.05, off=(-(s * 2.15 - .6), -2.0)); 
    band(b, k, 'vine', -3.2, 3.2, 3.95, .62, .04)
    for i in range(3): b.box('flags', (-3.2, 3.2), (0, .15 * (i + 1)), (z1, -W + .75 - .32 * i), '-y,-z', bevel=.015)
    rug(b, -1.5, 1.5, -18.6, -13.6, .462); b.box('wood', (-1.1, 1.1), (.45, .80), (-19.4, -18.5), '-y', bevel=.02); b.box('silk', (-1.12, 1.12), (.80, .92), (-19.42, -18.48), '-y', bevel=.04)
    for s in (-1, 1): b.lathe('silk', [(.001, 0), (.14, .0), (.17, .05), (.17, .75), (.14, .80), (.001, .80)], (s * .55 - .0, 0, 0), 12); v = b.parts[-1]; q = v[1].copy(); v[1][:, 0], v[1][:, 1], v[1][:, 2] = s * .25 + (q[:, 1]) * s, .98 + (q[:, 0] - s * .55) * .9, -19.15 + q[:, 2]; b.parts[-1] = (v[0], v[1], v[2][:, ::-1] if s < 0 else v[2], v[3][:, ::-1] if s < 0 else v[3], v[4], v[5]); brazier(b, s * 2.45, -13.6, .45)
    # ---- east and west: columned walks
    for s, face in ((-1, '+x'), (1, '-x')):
        f = Frame((s * W, 0, 0), face); bays = [arch(3.35, 0, 1.45, 20, base=0, x=-9.2 + 4.6 * i) + [0, 2.75] for i in range(5)]; b.plate('plaster', f, np.concatenate([[(-W - .5, 5.6), (W + .5, 5.6), (W + .5, 2.75)], *[a[::-1] for a in bays[::-1]], [(-W - .5, 2.75)]]), depth=.62, back=True)
        for a in bays: archivolt(b, f, a[1:-1], 'rose', .30, .05, .02)
        for i in range(6): z = -11.5 + 4.6 * i; b.column('plaster', s * (W + .31), z, .045, 2.75, .40, n=20) if 0 < i < 5 else b.box('plaster', sorted((s * (W - .02), s * (W + .64))), (0, 2.75), (z - .62, z + .62), '-y')
        band(b, f, 'vine', -W, W, 4.5, .62); cornice(b, f, -W, W, 5.2, .18, .26); b.merlons('plaster', f, -W, W, 5.46, .95, .85, .38, .4)
        g = Frame((s * (W + 3.6), 0, 0), face); doors = [arch(1.3, 1.95, .65, 12, x=-4.6), arch(1.3, 1.95, .65, 12, x=4.6)]; b.plate('mud', g, rect(-W - 4, W + 4, 0, 4.4), doors, .3, dens=.6)
        for q in (-4.6, 4.6): door(b, Frame((s * (W + 3.85), 0, 0), face), q, 1.3, 2.6, seam=False)
        b.plate('flags', Frame((0, .045, 0), '+y'), rect(*sorted((s * W, s * (W + 3.6))), -W - .5, W + .5), dens=.6); X = sorted((s * (W + .6), s * (W + 3.6))); b.sheet('wood', np.array([[(X[0], 4.4, -W), (X[1], 4.4, -W)], [(X[0], 4.4, W), (X[1], 4.4, W)]]), dens=.3)
        for i in range(17): z = -12 + 1.5 * i; b.box('wood', X, (4.18, 4.40), (z - .09, z + .09), '+y,-x,+x', dens=.3)
    # ---- south: the gate
    f = Frame((0, 0, W), '-z'); gate = arch(3.4, 2.5, 1.7, 24); side = [arch(1.3, 2.1, .65, 12, base=.6, x=s * (4.6 + 3.3 * i)) for s in (-1, 1) for i in range(3)]; b.plate('plaster', f, rect(-13.4, 13.4, 0, 6.2), [gate] + side, .55); b.plate('mud', Frame((0, 0, W + .5), '-z'), rect(-13.4, 13.4, 0, 6.2), dens=.6); door(b, Frame((0, 0, W + .4), '-z'), 0, 3.4, 4.2, seam=False)
    archivolt(b, f, gate, 'rose', .42, .08); band(b, f, 'palm', -13.4, 13.4, 5.0, .64); cornice(b, f, -13.4, 13.4, 5.66, .2, .28); b.merlons('plaster', f, -13.4, 13.4, 5.94, 1.05, .95, .4, .42)
    for s in (-1, 1): b.column('plaster', s * 2.75, W, .045, 4.98, .26, half=np.pi); b.plate('wings', f, rect(s * 6.25 - .6, s * 6.25 + .6, 3.3, 4.5), w=.04, off=(-(s * 6.25 - .6), -3.3)); brazier(b, s * 3.4, W - .9, .045)
    # ---- things people left here
    for x, z, s in ((-11.6, -11.4, 1.15), (-10.75, -11.7, .85), (-11.75, -10.5, .7), (11.7, 11.6, 1.1), (10.9, 11.8, .8), (11.6, 10.7, .6)): jar(b, x, z, s)
    x = 11.45                                                           # rack with spears and shields
    for z in (-3.4, -.6): b.box('wood', (x - .06, x + .06), (0, 1.5), (z - .06, z + .06), '-y', bevel=.01, dens=.6); b.box('wood', (x - .35, x + .35), (.045, .12), (z - .05, z + .05), bevel=.01, dens=.6)
    for y in (.45, 1.35): b.box('wood', (x - .045, x + .045), (y, y + .08), (-3.6, -.4), bevel=.01, dens=.6)
    for i in range(7): spear(b, A(x - .28, .05, -3.2 + i * .4), A(.10, 1, .02 * (i % 3 - 1)), 2.05 + .07 * (i % 2))
    for i, z in enumerate((-4.6, .55, 1.5)): shield(b, A(x + .25, .47, z), A(-1, .30, .1 * (i - 1)))
    b.box('wood', (-11.5, -11.0), (.36, .44), (2.2, 4.8), bevel=.015); [b.box('wood', (-11.45, -11.05), (0, .36), (z, z + .1), '-y,+y') for z in (2.45, 4.45)]
    b.lathe('wood', [(.12, 0), (.115, 1.7), (.0, 1.72)], (-10.9, 0, 8.6), 10); b.box('wood', (-11.35, -10.45), (1.25, 1.34), (8.55, 8.65), bevel=.01)
    for i, (x, z, H, q) in enumerate(((-17.6, -9.5, 11, 1.1), (-18.4, -2.0, 9.5, .95), (18.2, -6.5, 11.5, 1.15), (17.8, 3.5, 10, 1.), (18.6, 9.5, 9, .95), (-7.5, 16.5, 10.5, 1.), (8.6, 16.9, 9.6, .95))): cypress(b, x, z, H, q, i)
    b.fires = [(s * 2.45, 1.46, -13.6, .85) for s in (-1, 1)] + [(s * 3.4, 1.06, W - .9, .85) for s in (-1, 1)]
    return b

# ------------------------------------------------------------------ the fire temple
def turned(o, a): f = Frame(o); f.n = A(np.sin(a), 0, np.cos(a)); f.u = np.cross(f.v, f.n); return f
def drift(b, fr, u0, u1, w0, w1, y, h=.17, over=.05, seed=1):
    """A soft loaf of snow lying along a ledge."""
    U, V = np.meshgrid(np.linspace(-1, 1, max(4, int((u1 - u0) / .22)) + 1), np.linspace(1, -1, max(4, int((w1 - w0) / .13)) + 1)); u = (u0 + u1) / 2 + U * ((u1 - u0) / 2 + over); w = (w0 + w1) / 2 + V * ((w1 - w0) / 2 + over); n = fbm(np.stack([u, w, np.full_like(u, seed * 3.3 + y)], -1).reshape(-1, 3), 1.7, 3, seed).reshape(u.shape)
    b.sheet('snow', fr.at(u, y - .035 + h * np.clip((1 - np.abs(U) ** 8) * (1 - np.abs(V) ** 4), 0, 1) ** .5 * (.9 + .7 * n), w), np.stack([u, -w], -1), smooth=80., dens=.6)
def chunk(b, P, r, seed, mat='rubble'):
    """One squared stone, broken loose: a box with its corners knocked about."""
    g = np.random.default_rng(seed); e = r * g.uniform(.65, 1.15, 3) * A(1.25, .72, .95); c = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * e * g.uniform(.72, 1.08, (8, 3)); t, p, q = g.uniform(0, 6.28), g.normal(0, .22), g.normal(0, .22); R = np.array([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [-np.sin(t), 0, np.cos(t)]]) @ np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]]) @ np.array([[np.cos(q), -np.sin(q), 0], [np.sin(q), np.cos(q), 0], [0, 0, 1]]); c = c @ R.T; c = c - A(0, c[:, 1].min() + r * .16, 0) + np.asarray(P, float); o = g.uniform(0, 2.4, 2)
    for a in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        Q = c[list(a)]; n = np.cross(Q[1] - Q[0], Q[3] - Q[0]); Q = Q if n @ (Q.mean(0) - c.mean(0)) > 0 else Q[::-1]; u, v = np.linalg.norm(Q[1] - Q[0]), np.linalg.norm(Q[3] - Q[0]); b.sheet(mat, np.array([[Q[0], Q[1]], [Q[3], Q[2]]]), np.array([[(0, 0), (u, 0)], [(0, v), (u, v)]]) * .5 + o, smooth=20., dens=.4)
def ruin(b, fr, x0, x1, h, depth=.85, mat='rubble', seed=1, rough=.5, dens=.9):
    """A wall broken off at the top, stone by stone. h: height at each of a few evenly spaced places."""
    g = np.random.default_rng(seed); W = []; stony = mat in ('rubble', 'patchy')
    if not stony: from lands import crown; X = np.linspace(x0, x1, max(2, int((x1 - x0) / .4)) + 1); M_ = (X[1:] + X[:-1]) / 2; crown(b, mat, fr, X, np.interp(M_, np.linspace(x0, x1, len(h)), h) * (1 + rough * .35 * np.sin(M_ * 1.7 + seed)), depth, .2, (), seed, dens); return
    while sum(W) < x1 - x0: W.append(g.choice([.24, .36, .5, .8, 1.25], p=[.22, .28, .24, .16, .10]))
    X = x0 + np.concatenate([[0], np.cumsum(W)]) / sum(W) * (x1 - x0); n = len(W); M_ = (X[:-1] + X[1:]) / 2; H = np.interp(M_, np.linspace(x0, x1, len(h)), h) + g.uniform(-rough, rough, n) * .42 + .22 * rough * np.sin(M_ * 1.7 + seed); H = np.maximum(np.round(H / .17) * .17 + g.uniform(-.03, .03, n), .19); P = [(x0, 0)]
    for i in range(n): s = g.uniform(-.05, .05); P += [(X[i] + (.04 * g.random() if i else 0), H[i] + s), (X[i + 1] - (.04 * g.random() + .004 if i < n - 1 else 0), H[i] - s)]
    b.plate(mat, fr, np.array(P + [(x1, 0)]), depth=depth, back=True, dens=dens, off=(seed * .7, 0)); i = 0
    while i < n:
        j = i
        while j + 1 < n and abs(H[j + 1] - H[i]) < .1: j += 1
        if g.random() < .93 and stony: drift(b, fr, X[i], X[j + 1], -depth, 0, H[i], g.uniform(.10, .22), .03, seed * 40 + i)
        i = j + 1
    if not stony: return
    for i in range(n):                                                  # loose stones along the break, and what has fallen from it
        if g.random() < .45: chunk(b, fr.at(g.uniform(X[i], X[i + 1]), H[i], g.uniform(-depth + .15, -.12)), g.uniform(.09, .17), seed * 100 + i)
        for k in range(g.poisson(max(0, (3.4 - H[i])) * W[i] * .9)): chunk(b, fr.at(g.uniform(X[i], X[i + 1]), 0, .10 + abs(g.normal(0, .55))), g.uniform(.07, .20), seed * 1000 + i * 20 + k)
def boulder(b, x, z, r, seed=1, sink=.3, mat='rock'):
    t, q = np.meshgrid(np.linspace(0, 2 * np.pi, 17), np.linspace(.03, 2.6, 11)); d = np.stack([np.sin(q) * np.sin(t), np.cos(q), np.sin(q) * np.cos(t)], -1); D = d.copy(); D[:, -1] = D[:, 0]; k = 1 + .42 * fbm(D.reshape(-1, 3), 1.15, 4, seed).reshape(q.shape); k = k - .10 * np.round(3 * np.abs(D[..., 0] + .4 * D[..., 2])) / 3; P = D * k[..., None] * A(1, .78, .9) * r; P = P[::-1] + A(x, r * (.78 - sink), z); b.sheet(mat, P, np.stack([t[::-1] * r, -q[::-1] * r], -1), smooth=38., dens=.6)
def altar(b, x, z, s=1., y=0., mat='flags', bowl=True, sash='silk'):
    """Stepped stone fire altar, as on the coins, with a ribbon tied round its waist."""
    B = lambda w, a, c, m=mat, bv=.014: b.box(m, (x - w * s, x + w * s), (y + a * s, y + c * s), (z - w * s, z + w * s), '-y', bevel=bv * s, dens=.9)
    for w, a, c in ((.62, 0, .14), (.51, .14, .27), (.40, .27, .39), (.235, .39, 1.0), (.33, 1.0, 1.09), (.44, 1.09, 1.20), (.55, 1.20, 1.34)): B(w, a, c)
    B(.243, .70, .79, sash, .004); f = Frame((x, y, z + .25 * s))
    for q in (-1, 1): b.plate(sash, f, np.array([(q * .02, .74), (q * .10, .74), (q * .19, .44), (q * .12, .42)][::q]) * s, w=.012, dens=.4)
    if bowl: b.lathe('bronze', np.array([(.0, 1.34), (.16, 1.34), (.20, 1.38), (.36, 1.50), (.40, 1.53), (.39, 1.56), (.33, 1.55), (.0, 1.46)]) * s, (x, y, z), 18, dens=.5); b.lathe('ember', np.array([(.0, 1.60), (.14, 1.59), (.27, 1.55), (.33, 1.53)])[::-1] * s, (x, y, z), 12, dens=.3)
def swell(X, Z):
    """Banks of snow around a level court."""
    d = np.maximum(np.maximum(np.abs(X) - 12.6, Z - 13.), 0); d = np.maximum(d, np.maximum(np.maximum(-24. - Z, 0), 0)); p = np.stack([X, np.zeros_like(X), Z], -1).reshape(-1, 3); return (3.4 * (1 - np.exp(-(d / 7.) ** 1.5)) * (1 + .8 * fbm(p, .09, 4, 5).reshape(X.shape)) + .10 * np.clip(d, 0, 1) * fbm(p, .8, 3, 6).reshape(X.shape))

def temple():
    """A domed pavilion of four arches over a great fire, high in the mountains, its walls long since broken. Moonlight and snow."""
    b = Build(); b.cards = []; ground(b, 'ground', 40., 13., 26, swell); c, h, th = -16., 4.8, 1.5; top = 7.0; a = arch(4.4, 2.55, 2.55, 24)
    # platform and steps
    for w, y0, y1 in ((h + .95, -.1, .17), (h + .62, .17, .34)): b.box('flags', (-w, w), (y0, y1), (c - w, c + w), '-y', bevel=.02)
    y = .34
    for face, o in (('+z', (0, y, c + h)), ('-z', (0, y, c - h)), ('+x', (h, y, c)), ('-x', (-h, y, c))):
        f = Frame(o, face); b.plate('patchy', f, rect(-h, h, 0, top), [a], th, rim='holes', dens=1.2); g = Frame(np.array(o) - f.n * th, face); g2 = Frame(np.array(o) - f.n * th, {'+z': '-z', '-z': '+z', '+x': '-x', '-x': '+x'}[face]); b.plate('patchy', g2, rect(-h + th, h - th, 0, 6.92), [a], dens=.9); archivolt(b, f, a, 'rose', .34, .06); cornice(b, f, -h, h, top - .34, .14, .26, 'patchy')
        for q in (-1, 1): b.column('patchy', *(lambda p: (p[0], p[2]))(f.at(q * (h - .52), 0, 0)), y, 5.5, .24, 'palmcap', half={'+z': 0, '-z': np.pi, '+x': np.pi / 2, '-x': -np.pi / 2}[face])
        band(b, f, 'vine', -h + .1, h - .1, 5.55, .62)
    b.plate('patchy', Frame((0, y + top, c), '+y'), rect(-h, h, -h, h), dens=.7)
    # corner trumpets inside, the Persian way to set a round dome on a square room
    q = h - th; s = q * (1 - np.tan(np.pi / 8)); w = s * np.sqrt(2); r = w / 2; sp = y + 5.1
    for i in range(4):
        an = np.pi / 4 + i * np.pi / 2; d = A(np.sin(an), 0, np.cos(an)); u = A(np.cos(an), 0, -np.sin(an)); corner = A(np.sign(d[0]) * q, sp, c + np.sign(d[2]) * q); mid = A(0, sp, c) + d * (q * np.sqrt(2) - r); t = np.linspace(0, np.pi, 15); arc = mid + np.cos(t)[:, None] * u * r + np.sin(t)[:, None] * A(0, 1, 0) * r; b.sheet('patchy', [corner + (arc - corner) * k for k in (.02, .35, .7, 1.)], smooth=60., flip=True, dens=.7)
        f = turned(mid, an + np.pi); b.plate('patchy', f, np.concatenate([[(-r, r + .45), (r, r + .45)], np.stack([np.cos(t) * r, np.sin(t) * r], 1)]), dens=.7)
    ry = sp + r + .42; oct_ = lambda R, yy, n=48: np.stack([(lambda t: R / np.cos((t + np.pi / 8) % (np.pi / 4) - np.pi / 8) * np.sin(t))(np.linspace(0, 2 * np.pi, n + 1)), np.full(n + 1, yy), c + (lambda t: R / np.cos((t + np.pi / 8) % (np.pi / 4) - np.pi / 8) * np.cos(t))(np.linspace(0, 2 * np.pi, n + 1))], 1); t = np.linspace(0, 2 * np.pi, 49); circ = lambda R, yy: np.stack([R * np.sin(t), np.full(49, yy), c + R * np.cos(t)], 1); e = np.linspace(0, np.pi / 2, 10)
    b.sheet('patchy', [oct_(q, ry), circ(q - .06, ry + .4)] + [circ(np.maximum((q - .06) * np.cos(k), .001), ry + .4 + 3.35 * np.sin(k)) for k in e[1:]], flip=True, smooth=50., dens=.7)
    # outside: drum and dome
    b.lathe('patchy', [(h - .35, y + top - .02), (h - .38, y + top + .75), (h - .26, y + top + .80), (h - .26, y + top + .98), (h - .52, y + top + 1.0)] + [((h - .52) * np.cos(k), y + top + 1.0 + 4.25 * np.sin(k)) for k in np.linspace(0, np.pi / 2, 14)[1:-1]] + [(.001, y + top + 5.25)], (0, 0, c), 40, smooth=45., dens=1.); b.lathe('bronze', np.array([(.16, 0), (.10, .10), (.20, .28), (.10, .46), (.04, .62), (.05, .95), (.0, 1.0)]), (0, y + top + 5.2, c), 10, dens=.3)
    for k in range(4): drift(b, Frame((0, 0, c), ('+z', '+x', '-z', '-x')[k]), -h + .1, h - .1, h - .52, h - .02, y + top, .2, .02, 60 + k)
    altar(b, 0, c, 1.45, y); b.box('rug', (-1.35, 1.35), (y, y + .02), (c + 1.5, c + 3.3), '-y', dens=.6); [brazier(b, sx * 1.95, c + 2.6, y, .9) for sx in (-1, 1)]
    for sx in (-1, 1): b.plate('wings', Frame((0, y, c + h)), rect(sx * 3.5 - .55, sx * 3.5 + .55, 2.6, 3.7), w=.05, off=(-(sx * 3.5 - .55), -2.6)); jar(b, sx * 3.9, c + h + .55, .6)
    # the broken enclosure
    W, E, S = Frame((-13., 0, 0), '+x'), Frame((13., 0, 0), '-x'), Frame((0, 0, 13.4), '-z')
    ruin(b, W, -13.2, -4.2, (3.6, 3.3, 2.2, 1.0), mat='patchy', seed=2); ruin(b, W, -2.2, 6.5, (.7, 1.7, 2.6, 2.5), mat='patchy', seed=3); ruin(b, W, 8.6, 14., (2.8, 3.9, 4.1), mat='patchy', seed=4); ruin(b, E, -14., -6.6, (4.1, 3.6, 2.0), mat='patchy', seed=5); ruin(b, E, -5.6, 3.4, (1.3, .8, 1.5, 2.8), mat='patchy', seed=6); ruin(b, E, 5., 13.2, (3.0, 2.0, 3.1, 3.5), mat='patchy', seed=7)
    for sx in (-1, 1): ruin(b, S, *sorted((sx * 2.1, sx * 3.9)), (4.6, 4.3) if sx < 0 else (3.2, 3.6), 1.2, mat='patchy', seed=8 + sx, dens=1.); ruin(b, S, *sorted((sx * 3.9, sx * 13.2)), (3.0, 2.3, 1.2, 2.8)[::sx], .8, mat='patchy', seed=12 + sx)
    ruin(b, Frame((-9.6, 0, -13.4)), -3.4, 2.2, (3.8, 2.6, 1.2), .8, mat='patchy', seed=20); ruin(b, Frame((9.6, 0, -13.4)), -2.2, 3.4, (.9, 2.2, 3.4), .8, mat='patchy', seed=21)
    for x, z in ((-9.4, -11.9), (9.4, -11.9), (-7.6, 12.2), (7.6, 12.2)): altar(b, x, z, 1.05, mat='flags')
    g = np.random.default_rng(3)
    for i, (x, z, r) in enumerate(((-11.6, 5.0, .55), (-12.2, 7.4, .8), (12., -4.6, .7), (11.7, 4.2, .5), (-11.9, -2.9, .45), (5.2, 12.9, .5), (-16.5, 2, 1.8), (17.5, -8, 2.3), (-18, -12, 2.6), (16.5, 9, 1.7), (-15, 15, 1.9), (3, 18.5, 1.6), (-9, 19, 2.2), (12, 18.6, 1.7), (-12, -23, 2.4), (11, -24, 2.8), (21, 1, 2.6), (-22, -3, 3.))): boulder(b, x, z, r, i + 2)
    for i in range(26): t = g.uniform(0, 6.283); R = g.uniform(10.6, 12.2); boulder(b, R * np.sin(t), R * np.cos(t) if R * np.cos(t) > -10 else 11.5, g.uniform(.10, .24), i + 40)
    for i, (x, z, H, k) in enumerate(((-17.5, -7.5, 7.5, 1.3), (-19.5, 7, 8.5, 1.5), (18.6, -14, 9, 1.5), (19.5, 5.5, 7, 1.3), (-6.5, 21, 7.5, 1.3), (9, 22.5, 8.5, 1.4), (-14.5, -20.5, 8, 1.4))): cypress(b, x, z, H, k, i + 9)
    b.fires = [(0, y + 2.22, c, 1.9), *[(sx * 1.95, y + .92, c + 2.6, .7) for sx in (-1, 1)], *[(x, 1.62, z, .95) for x, z in ((-9.4, -11.9), (9.4, -11.9), (-7.6, 12.2), (7.6, 12.2))]]; return b

# ------------------------------------------------------------------ the great vault
def curtain(b, fr, x0, x1, y0, y1, folds, mat='veil', amp=.09, gather=0., n=8):
    """Hanging cloth in deep folds. gather: how far the foot is pulled toward x0."""
    u = np.linspace(0, 1, folds * n + 1); v = np.linspace(0, 1, 9)[:, None]; pull = 1 - gather * np.sin(np.clip(1.35 * (1 - v), 0, 1) * np.pi / 2) ** 2; X = x0 + (x1 - x0) * u[None] * pull; w = amp * np.sin(u * folds * 2 * np.pi)[None] * (1.25 - .5 * v) + .03 * np.sin(u * folds * 6.7 + 1)[None]; Y = np.broadcast_to(y0 + (y1 - y0) * v, X.shape); U = np.broadcast_to(u[None] * abs(x1 - x0) * 1.7, X.shape); b.sheet(mat, fr.at(X, Y, w), np.stack([U, Y], -1), flip=x1 < x0, smooth=70., dens=.8)
def spring(b, W=10.5, D=7.5):
    """The great carpet, laid by forty men and never quite flat: rucks at the corner where the door draught lifts it, one corner kicked over, a rolled edge."""
    seg = lambda x, z, a, c: np.hypot(x - (a[0] + np.clip(((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / ((c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2), 0, 1) * (c[0] - a[0])), z - (a[1] + np.clip(((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / ((c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2), 0, 1) * (c[1] - a[1])))
    rucks = (((8.0, -7.7), (10.7, -5.4), .095, .17), ((9.0, -7.8), (10.8, -6.3), .065, .14), ((7.7, -6.5), (9.6, -4.8), .04, .18), ((-4.8, 7.8), (-3.6, 6.1), .06, .15), ((-3.9, 7.8), (-3.2, 6.7), .04, .13), ((9.3, 4.0), (10.8, 4.5), .065, .15), ((9.7, 3.2), (10.8, 3.5), .04, .13), ((-10.8, -3.0), (-9.4, -2.6), .06, .15))
    def rise(X, Z): Y = np.zeros_like(X); [Y.__iadd__(h * np.exp(-(seg(X, Z, a, c) / w) ** 2)) for a, c, h, w in rucks]; return Y
    patch = [(7.0, 10.5, -7.5, -4.0, .062), (-5.4, -2.6, 5.4, 7.5, .07), (8.8, 10.5, 2.4, 5.2, .07), (-10.5, -8.8, -3.8, -2.0, .08), (-10.5, -8.9, 5.9, 7.5, .075)]; xs = sorted({-W, W, *[q for p in patch for q in p[:2]], -6.8, 0., 3.5}); zs = sorted({-D, D, *[q for p in patch for q in p[2:4]], 0.})
    def lay(X, Z, Y, flip=False): b.sheet('carpet', np.stack([X, Y, Z], -1), np.stack([X + W, D - Z], -1), flip=flip, smooth=60., dens=2.2)
    for x0, x1 in zip(xs, xs[1:]):
        for z0, z1 in zip(zs, zs[1:]):
            if any(p[0] <= x0 and x1 <= p[1] and p[2] <= z0 and z1 <= p[3] for p in patch): continue
            X, Z = np.meshgrid((x0, x1), (z1, z0)); lay(X, Z, X * 0)
    for i, (x0, x1, z0, z1, e) in enumerate(patch):
        X, Z = np.meshgrid(np.linspace(x0, x1, int((x1 - x0) / e) + 1), np.linspace(z1, z0, int((z1 - z0) / e) + 1))
        if i < 4:                                                        # the ruck dies away before the edge of its patch, unless that is the edge of the carpet
            f = np.ones_like(X)
            for v, a, inner in ((X, x0, x0 > -W), (-X, -x1, x1 < W), (Z, z0, z0 > -D), (-Z, -z1, z1 < D)): f = f * (np.clip((v - a) / .45, 0, 1) if inner else 1)
            lay(X, Z, rise(X, Z) * f)
        else:                                                            # turned over along a slanting line; the back shows the pattern too, as knotted work does
            d = np.clip(((-X - 9.55) + (Z - 6.62)) / 1.414, 0, None); r = .055; th = np.minimum(d / r, np.pi); back = np.maximum(d - np.pi * r, 0); al = r * np.sin(th) - back; up = r * (1 - np.cos(th)) + .012 * (back > 0); k = 1 / 1.414; X2, Z2 = X + (d - al) * k, Z - (d - al) * k; P = np.stack([X2, up, Z2], -1); uv = np.stack([X + W, D - Z], -1); b.sheet('carpet', P, uv, smooth=70., dens=2.); b.sheet('carpetback', P - A(0, .004, 0), uv, flip=True, smooth=70., dens=2.)
    for q, (o, face, L) in enumerate((((0, 0, D), '+z', W), ((0, 0, -D), '-z', W), ((W, 0, 0), '+x', D), ((-W, 0, 0), '-x', D))): b.plate('selvage', Frame(o, face), rect(-L, L, -.014, .0), dens=.2)
def lamp(b, x, z, y, top):
    """Gold bowl on a long chain."""
    b.lathe('gold', np.array([(.0, -.30), (.05, -.27), (.09, -.20), (.24, -.10), (.30, .02), (.29, .05), (.24, .03), (.0, -.05)]), (x, y, z), 16, dens=.5); [b.box('gold', (x + sx * .2 - .008, x + sx * .2 + .008), (y, y + .75), (z - .008, z + .008), dens=.2) for sx in (-1, 1)]; b.box('gold', (x - .21, x + .21), (y + .74, y + .77), (z - .012, z + .012), dens=.2); b.box('gold', (x - .016, x + .016), (y + .77, top), (z - .016, z + .016), dens=.1)
def vault():
    """The throne hall of Ctesiphon at its true size: 25.5 m across, 35 m high, 44 m deep, open to the south."""
    b = Build(); b.cards = []; H, zf, zb = 12.75, 14., -30.; up = 9.; curve = arch(2 * H, up, 26., 44); f0 = Frame((0, -.014, 0), '+y'); half = lambda y: H * np.sqrt(max(0, 1 - (max(y - up, 0) / 26.) ** 2))
    b.plate('floor', f0, rect(-H, H, -zf, -zb), [rect(-10.5, 10.5, -7.5, 7.5)], dens=1.5); spring(b)
    # ---- side walls
    for s, face in ((-1, '+x'), (1, '-x')):
        f = Frame((s * H, 0, 0), face); U = lambda z: -z if s < 0 else z; lo, hi = sorted((U(zf), U(zb))); dz = (-24.6, -11., 11.4); doors = [arch(2.3, 2.5, 1.0, 18, x=U(z)) for z in dz]; b.plate('slab', f, np.concatenate([[(lo, 4.35), (hi, 4.35), (hi, 0)], *[d[::-1] for d in sorted(doors, key=lambda d: -d[0, 0])], [(lo, 0)]]), depth=.9, dens=1.1)
        for d, z in zip(doors, dz): archivolt(b, f, d, 'rose', .30, .06); curtain(b, Frame((s * (H + .55), 0, 0), face), U(z) - 1.25, U(z) + 1.25, 0, 3.6, 9, amp=.07)
        for i in range(12): z = zf - .35 - i * 3.78; z = z if min(abs(z - k) for k in dz) > 1.7 else None; b.column('marble', s * H, z, 0, 4.35, .26, half=np.pi / 2 * -s) if z is not None else None
        b.box('plaster', sorted((s * (H + 1.), s * (H + 1.3))), (-.6, up + .6), (zb - 7, zf), dens=.1); b.box('plaster', sorted((s * H, s * (H + 1.1))), (up - .04, up + .3), (zb - .5, zf), dens=.1)
        band(b, f, 'vine', lo, hi, 4.35, .62, .06); cornice(b, f, lo, hi, 4.97, .16, .20, 'gilt')
        if s < 0: b.plate('mosaic', f, rect(-6.5, 6.5, 5.2, 8.8), w=.03, off=(6.5, -5.2), dens=1.4); b.sweep('gilt', [(-6.6, 5.17), (-6.6, 8.83), (6.6, 8.83), (6.6, 5.17), (-6.6, 5.17)], [(0, 0), (0, .09), (.10, .09), (.10, 0)], f, smooth=20.)
        holes = [arch(1.35, 7.1, .68, 12, base=5.5, x=u) for u in np.arange(lo + 1.4, hi - 1, 2.12) if s > 0 or abs(u) > 7.6]; b.plate('plaster', f, rect(lo, hi, 4.9, up), holes, .5, dens=.9); b.plate('blue', Frame((s * (H + .5), 0, 0), face), rect(lo, hi, 4.9, up), dens=.5)
        for a_ in holes: u = a_[:, 0].mean(); archivolt(b, f, a_[1:-1], 'rose', .20, .04, .02); [b.column('gilt', *((lambda p: (p[0], p[2]))(f.at(u + q * 1.06, 0, 0))), 5.2, 7.75, .10, half=np.pi / 2 * -s, base=.15) for q in ((-1, 1) if a_ is holes[0] else (1,))]
        band(b, f, 'palm', lo, hi, 8.2, .64, .08) if s > 0 else [band(b, f, 'palm', *p, 8.2, .64, .08) for p in ((lo, -6.75), (6.75, hi))]; cornice(b, f, lo, hi, 8.86, .42, .5, 'gilt')
    # ---- the vault itself, ribbed with gilded stucco
    c = curve[1:-1][::-1]; Z = np.linspace(zf, zb, 21); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]); b.sheet('heaven', np.stack([np.stack([c[:, 0], c[:, 1], np.full(len(c), z)], 1) for z in Z]), np.stack(np.broadcast_arrays(L[None], -Z[:, None]), -1), smooth=60., dens=.42)
    k = c * [1 - .10 / H, 1 - .10 / 35]
    for z in np.linspace(zf - .35, zb + .35, 7): b.sheet('palm', np.stack([np.stack([k[:, 0], k[:, 1], np.full(len(c), z + q)], 1) for q in (.32, -.32)]), np.stack(np.broadcast_arrays(L[None], A(0, .64)[:, None]), -1), smooth=60., dens=.45); [b.sheet('gilt', np.stack([np.stack([m[:, 0], m[:, 1], np.full(len(c), z + q * .32)], 1) for m in ((c, k) if q > 0 else (k, c))]), smooth=60., dens=.3) for q in (1, -1)]
    # ---- the end wall: tiers of blind arches and the throne's own arch
    f = Frame((0, 0, zb)); big = arch(7.6, 5.4, 3.9, 30); hs = [arch(1.5, 2.6, .75, 14, base=.0, x=sx * 8.6) for sx in (-1, 1)]; tiers = []; y = 10.6
    while y < 29: n = int((half(y + 3.0) - .8) / 1.9); tiers += [arch(1.15, y + 1.9, .6, 10, base=y, x=1.9 * i) for i in range(-n, n + 1)]; y += 4.1
    out = np.concatenate([[(-H, 0)], curve[1:-1], [(H, 0)]]); b.plate('plaster', f, out, [big, *hs, *tiers], .55, dens=.8); b.plate('blue', Frame((0, 0, zb - .55)), out, [big], dens=.35); archivolt(b, f, big, 'rose', .42, .08); archivolt(b, f, arch(8.72, 5.4, 4.46, 30), 'vine', .62, .06, .0)
    for a_ in tiers: archivolt(b, f, a_[1:-1], 'rose', .17, .04, .02)
    y = 10.6
    while y < 29: n = half(y + 3.3) - .3; band(b, f, 'palm' if int(y) % 2 else 'vine', -n, n, y + 2.75, .62, .06); n = half(y - .35) - .2; cornice(b, f, -n, n, y - .32, .16, .22, 'gilt'); y += 4.1
    for sx in (-1, 1): curtain(b, Frame((0, 0, zb - .35)), sx * 8.6 - .8, sx * 8.6 + .8, 0, 3.4, 6); band(b, f, 'vine', *sorted((sx * 5.5, sx * H)), 4.35, .62); [b.column('marble', sx * x, zb, 0, 4.35, .26, half=0.) for x in (5.9, 7.2, 10., 11.6)]; b.plate('wings', f, rect(sx * 8.6 - 1.1, sx * 8.6 + 1.1, 5.6, 7.8), w=.05, off=(0, 0), dens=.9)
    # ---- the throne
    z1 = zb - 5.6; q = big[::-1]; b.sheet('heaven', np.stack([np.stack([q[:, 0], q[:, 1], np.full(len(q), z)], 1) for z in (zb - .5, zb - 3, z1)]), smooth=50., dens=.8); k = Frame((0, 0, z1)); b.plate('slab', k, rect(-3.8, 3.8, 0, 9.3), dens=.8); b.plate('derafsh', k, rect(-1.7, 1.7, 3.9, 7.3), w=.06, off=(1.7, -3.9), dens=1.1); [b.box('gold', (-1.8, 1.8), (y_, y_ + .07), (z1 + .05, z1 + .12)) for y_ in (3.83, 7.30)]
    for i in range(6): w = 5.9 - .36 * i; b.box('marble', (-min(w, 9), min(w, 9)), (.17 * i, .17 * (i + 1)), (z1 if i > 1 else zb, zb + 3.4 - .42 * i), '-y,-z', bevel=.012, dens=.9)
    y = 1.02; rug(b, -1.3, 1.3, zb - 4.4, zb + 1.2, y + .012); zt = zb - 3.7
    for sx in (-1, 1): curtain(b, Frame((0, 0, zb - .12)), sx * 3.8, sx * 2.0, y - .75, 7.2, 9, amp=.12, gather=.42); b.box('gold', (sx * 1.12 - .09, sx * 1.12 + .09), (y, y + 1.05), (zt - .55, zt + .62), bevel=.02); b.box('gold', (sx * 1.12 - .12, sx * 1.12 + .12), (y + 1.05, y + 1.15), (zt - .55, zt + .70), bevel=.02); b.lathe('gold', [(.0, 0), (.09, .02), (.13, .13), (.09, .24), (.0, .27)], (sx * 1.12, y + 1.15, zt + .60), 12); brazier(b, sx * 3.0, zb + .5, y - .02, 1.1)
    b.box('gold', (-1.03, 1.03), (y, y + .52), (zt - .5, zt + .55), '-y', bevel=.02); b.box('silk', (-1.0, 1.0), (y + .52, y + .68), (zt - .48, zt + .54), '-y', bevel=.05); b.plate('gold', Frame((0, y, zt - .42)), np.concatenate([[(-1.05, .5)], arch(2.1, 1.7, .75, 16)[1:-1], [(1.05, .5)]]), depth=.10); b.plate('silk', Frame((0, y, zt - .40)), np.concatenate([[(-.85, .7)], arch(1.7, 1.55, .6, 14)[1:-1], [(.85, .7)]]), dens=.7); b.lathe('gold', [(.0, 0), (.12, .03), (.17, .17), (.12, .31), (.0, .34)], (0, y + 2.42, zt - .47), 14)
    cy = 3.75; n = 28; t = np.linspace(0, 2 * np.pi, n * 2 + 1); C = lambda r, h: np.stack([r * np.sin(t), np.full(len(t), cy) + h, zt + .1 + r * np.cos(t)], 1); teeth = .30 + .26 * (np.arange(len(t)) // 7 % 2); b.sheet('gold', [C(.33, 0), C(.36, .02), C(.36, .10), C(.34, .12), C(.37, teeth)], smooth=30.); b.sheet('gold', [C(.35, teeth), C(.32, .1), C(.31, 0)], smooth=30.); b.lathe('gold', [(.0, .30), (.05, .32), (.05, .42), (.18, .50), (.24, .66), (.18, .82), (.0, .90)], (0, cy, zt + .1), 16); b.box('gold', (-.014, .014), (cy + .9, 9.2), (zt + .086, zt + .114), dens=.2)
    lamps = [(sx * 7.2, z, 5.4) for sx in (-1, 1) for z in (8.5, -.5, -9.5, -18.5)]
    for x, z, y_ in lamps: lamp(b, x, z, y_, up + 26 * np.sqrt(1 - (x / H) ** 2) - .1)
    # ---- outside: terrace, garden wall
    b.plate('flags', Frame((0, -.03, 0), '+y'), rect(-46, 46, -58, -zf), dens=.16); g = Frame((0, 0, 58), '-z'); gate = arch(5, 3.6, 2.4, 20); b.plate('plaster', g, np.concatenate([[(-46, 7.4), (46, 7.4), (46, 0)], gate[::-1], [(-46, 0)]]), depth=1., dens=.18); b.merlons('plaster', g, -46, 46, 7.4, 1.5, 1.4, .7, .6); band(b, g, 'vine', -46, -3.4, 5.6, .62); band(b, g, 'vine', 3.4, 46, 5.6, .62)
    for s in (-1, 1): b.box('plaster', sorted((s * H, s * (H + 7))), (0, 38), (zf - 1.6, zf + .3), '-y', dens=.15); archivolt(b, Frame((0, 0, zf + .3)), curve, 'palm', .64, .05) if s > 0 else None; altar(b, s * 9.4, zf + 3.2, 1.5, mat='marble')
    for i, (x, z, h, r) in enumerate(((-9, 27, 11, 1.2), (-9.5, 35, 12, 1.25), (-10, 44, 11, 1.2), (9, 27, 12, 1.25), (9.5, 35, 11, 1.2), (10, 44, 12, 1.2), (-19, 31, 12, 1.3), (19, 32, 11, 1.3), (-17, 48, 12, 1.3), (17, 49, 12, 1.3))): cypress(b, x, z, h, r, i + 30)
    b.fires = [(x, y_ + .02, z, .42) for x, z, y_ in lamps] + [(sx * 3.0, y + 1.13, zb + .5, .95) for sx in (-1, 1)] + [(sx * 9.4, 2.32, zf + 3.2, 1.2) for sx in (-1, 1)]; return b
