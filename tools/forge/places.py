"""The three places, in metres. The fight happens around the origin; nothing solid stands within 10 m of it."""
import numpy as np
from build import A, Build, Frame, arch, rect

def ring(n, r, y=0., a0=0.): t = np.linspace(0, 2 * np.pi, n, endpoint=False) + a0; return np.stack([r * np.sin(t), np.full(n, y), r * np.cos(t)], 1)
def ground(b, mat, R, inner=13., n=26, wave=None):
    """Floor: fine squares where the fight is, a coarse skirt beyond."""
    x = np.linspace(-inner, inner, n + 1); X, Z = np.meshgrid(x, -x); Y = np.zeros_like(X) if wave is None else wave(X, Z); b.sheet(mat, np.stack([X, Y, Z], -1), np.stack([X, -Z], -1), dens=1.7)
    for sx, sz in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        q = np.array([[-R, inner], [R, inner], [R, R], [-R, R]]) if sx == 0 else np.array([[-inner, inner], [inner, inner], [inner, R], [-inner, R]]); q = q * [1, 1] if sx == 0 else q
        g = np.linspace(0, 1, 13); P = np.array([[(q[0] * (1 - s) + q[1] * s) * (1 - t) + (q[3] * (1 - s) + q[2] * s) * t for s in g] for t in np.linspace(0, 1, 7)]); a, c = P[..., 0], P[..., 1]; X, Z = (a * (sz or 1), c * sz) if sx == 0 else (c * sx, -a * sx); X, Z = (X, Z); Y = np.full_like(X, -.0) if wave is None else wave(X, Z)
        G = np.stack([X, Y, Z], -1); b.sheet(mat, G, np.stack([X, -Z], -1), flip=np.cross(G[0, 1] - G[0, 0], G[1, 0] - G[0, 0])[1] < 0, dens=.35)
def cornice(b, fr, x0, x1, y, out=.16, h=.22, mat='plaster', back=0.): b.sweep(mat, [(x0, y), (x1, y)], [(0, back), (0, out * .35), (h * .35, out * .5), (h * .5, out), (h, out), (h, -.5)], fr, smooth=25.)
def band(b, fr, mat, x0, x1, y, h, w=.05):
    """Carved strip standing a little proud of the wall."""
    b.plate(mat, fr, rect(x0, x1, y, y + h), w=w, off=(0, -y)); b.plate('plaster', fr, rect(x0, x1, y, y + h), depth=w, w=w, front=False)
def archivolt(b, fr, path, mat='rose', h=.42, w=.07, gap=.03):
    p = np.asarray(path); b.sweep(mat, p, [(gap, w), (gap + h, w)], fr, smooth=50.); b.sweep('plaster', p, [(gap, 0), (gap, w)], fr, smooth=50.); b.sweep('plaster', p, [(gap + h, w), (gap + h, w + .04), (gap + h + .07, w + .04), (gap + h + .07, 0)], fr, smooth=30.)
def jar(b, x, z, s=1., mat='clay', turn=0.): b.lathe(mat, np.array([(.0, 0), (.15, 0), (.17, .03), (.30, .25), (.36, .48), (.33, .70), (.22, .86), (.135, .93), (.13, 1.0), (.17, 1.04), (.165, 1.07), (.12, 1.06), (.11, .98), (.0, .96)]) * s, (x, 0, z), 18, dens=.6)
def brazier(b, x, z, y=0., s=1.):
    """Bronze fire bowl on three lion-footed legs."""
    b.lathe('bronze', np.array([(.0, .80), (.10, .80), (.26, .88), (.33, 1.0), (.36, 1.02), (.355, 1.05), (.30, 1.04), (.20, .95), (.0, .92)]) * s, (x, y, z), 18, dens=.5)
    for a in (0, 2.094, 4.189):
        q = np.array([(.10, .84), (.17, .55), (.15, .25), (.24, .0)]) * s; d = A(np.sin(a), 0, np.cos(a)); u = A(np.cos(a), 0, -np.sin(a)); P = [x_ * d + A(x, y + h, z) for x_, h in q]
        for f, g in ((u * .018, d * .018), (d * .018, -u * .018), (-u * .018, -d * .018), (-d * .018, u * .018)): b.sheet('bronze', [[p + f - g for p in P], [p + f + g for p in P]], flip=True, dens=.4)
    b.lathe('ember', np.array([(.0, .985), (.12, .985), (.24, .96), (.30, .97)])[::-1] * s, (x, y, z), 12, dens=.3)
def door(b, fr, x, w, h, mat='wood', deep=.0):
    """Two plank leaves with iron straps, in a frame."""
    for q in (-1, 1): b.plate(mat, fr, rect(x + min(0, q * w / 2) + .01, x + max(0, q * w / 2) - .01, 0, h), depth=.08, w=deep, off=(q * .37, 0))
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
def cypress(b, x, z, H=8., r=.85, seed=1):
    """Flame-shaped evergreen: dark core and hundreds of leaf sprays."""
    g = np.random.default_rng(seed); b.lathe('bark', [(.14, 0), (.11, .5), (.10, 1.0)], (x, 0, z), 8, dens=.3); prof = lambda t: r * np.sin(np.pi * np.clip(t, 0, 1) ** .62) ** .85 * (1 - .25 * t) + .02
    n = int(H * 62); t = (np.arange(n) + g.random(n)) / n; a = np.arange(n) * 2.39996 + g.random(n) * .5; R = prof(t) * g.uniform(.62, .98, n); y = .45 + t * (H - .5); d = np.stack([np.sin(a), np.zeros(n), np.cos(a)], 1); P, N, U = [], [], []
    for i in range(n):
        o = d[i] * R[i] + A(x, y[i], z); s = g.uniform(.34, .60) * (1 - .35 * t[i]); up = A(0, 1, 0) * .94 + d[i] * .30 + g.normal(0, .08, 3); up /= np.linalg.norm(up); tw = a[i] + g.uniform(-.7, .7); u = A(np.cos(tw), 0, -np.sin(tw)); Q = [o - u * s * .45 - up * s * .5, o + u * s * .45 - up * s * .5, o + u * s * .45 + up * s * .8, o - u * s * .45 + up * s * .8]; k = g.integers(0, 2); P += [Q[0], Q[1], Q[2], Q[0], Q[2], Q[3]]; N += [d[i] * .8 + A(0, .45, 0)] * 6; U += [(k / 2, 0), (k / 2 + .5, 0), (k / 2 + .5, 1), (k / 2, 0), (k / 2 + .5, 1), (k / 2, 1)]
    b.cards.append((np.array(P), np.array(N), np.array(U), np.repeat(np.clip(R / prof(t), .3, 1), 6)))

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
    z0, z1 = -W - .42, -W - 7.6; c = big[::-1]; P = np.stack([np.stack([c[:, 0], c[:, 1], np.full(len(c), z)], 1) for z in np.linspace(z0, z1, 6)]); b.sheet('plaster', P, smooth=50., dens=.8, flip=False); k = Frame((0, 0, z1)); dr = arch(1.7, 2.1, .85, 16, base=.45); b.plate('plaster', k, rect(-3.2, 3.2, 0, 7.4), [dr], .5, dens=.8); archivolt(b, k, dr, 'rose', .28, .05); d2 = Frame((0, .45, z1 - .4)); door(b, d2, 0, 1.7, 2.95)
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
        for q in (-4.6, 4.6): door(b, Frame((s * (W + 3.85), 0, 0), face), q, 1.3, 2.6)
        b.plate('flags', Frame((0, .045, 0), '+y'), rect(*sorted((s * W, s * (W + 3.6))), -W - .5, W + .5), dens=.6); X = sorted((s * (W + .6), s * (W + 3.6))); b.sheet('wood', np.array([[(X[0], 4.4, -W), (X[1], 4.4, -W)], [(X[0], 4.4, W), (X[1], 4.4, W)]]), dens=.3)
        for i in range(17): z = -12 + 1.5 * i; b.box('wood', X, (4.18, 4.40), (z - .09, z + .09), '+y,-x,+x', dens=.3)
    # ---- south: the gate
    f = Frame((0, 0, W), '-z'); gate = arch(3.4, 2.5, 1.7, 24); side = [arch(1.3, 2.1, .65, 12, base=.6, x=s * (4.6 + 3.3 * i)) for s in (-1, 1) for i in range(3)]; b.plate('plaster', f, rect(-13.4, 13.4, 0, 6.2), [gate] + side, .55); b.plate('mud', Frame((0, 0, W + .5), '-z'), rect(-13.4, 13.4, 0, 6.2), dens=.6); door(b, Frame((0, 0, W + .4), '-z'), 0, 3.4, 4.2)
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
    for x, z, H, q in ((-9.9, -13.6 + 2.4, 0, 0),): pass
    for i, (x, z, H, q) in enumerate(((-17.6, -9.5, 11, 1.1), (-18.4, -2.0, 9.5, .95), (18.2, -6.5, 11.5, 1.15), (17.8, 3.5, 10, 1.), (18.6, 9.5, 9, .95), (-7.5, 16.5, 10.5, 1.), (8.6, 16.9, 9.6, .95))): cypress(b, x, z, H, q, i)
    b.fires = [(s * 2.45, 1.46, -13.6, .85) for s in (-1, 1)] + [(s * 3.4, 1.06, W - .9, .85) for s in (-1, 1)]
    return b
