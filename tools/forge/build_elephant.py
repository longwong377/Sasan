"""Builds the war elephant: e_body (skinned), e_tack (cloth, ropes, frontlet) and e_tower (the fighting box).
Usage: build_elephant.py [body] [tack] [tower]"""
import sys, time
import numpy as np
import elephant as El, mesh as M, rigging as R, hard
from shell import smin, smax, st_, snap_mid, Field
from noise import noise, fbm, ridge, cells, step, mix
from hard import GOLD, SILVER, IRON, BRONZE, bump, worn
from sdf import Clay
J, NAMES = El.J, [b['n'] for b in El.BONES]; ID = {n: i for i, n in enumerate(NAMES)}
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)
C = lambda *a: np.array(a, float); RED, BLUE, CREAM, TAN = C(.33, .022, .018), C(.030, .055, .16), C(.62, .50, .32), C(.12, .052, .022)
def seg(p, a, b): d = b - a; t = np.clip(((p - a) @ d) / max(d @ d, 1e-9), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1)
def right(p, legs=True):
    """How much each bone moves each point (for x >= 0)."""
    x, y, z = p.T; W = np.zeros((len(p), len(NAMES)))
    nk = step(-.85, -1.20, z) * step(1.35, 1.70, y); hd = step(-1.32, -1.62, z + .10 * (y - 2.2)) * step(1.40, 1.62, y + .6 * (z < -1.95)); rp = step(.25, 1.05, z); base = 1 - nk
    tl = step(1.44, 1.56, z) * step(2.35, 2.25, y); t2 = step(1.70, 1.35, y) * tl
    W[:, ID['trunk']] = base * (1 - rp); W[:, ID['rump']] = base * rp * (1 - tl); W[:, ID['tail1']] = base * rp * tl * (1 - t2); W[:, ID['tail2']] = base * rp * tl * t2
    W[:, ID['neck1']] = nk * (1 - hd); W[:, ID['head']] = nk * hd
    # the ear swings from its front edge
    ear = step(.44, .54, x) * step(-1.60, -1.46, z) * step(-.98, -1.06, z) * step(1.62, 1.72, y) * step(2.50, 2.42, y) * step(.0, .05, x - .50 + .10 * (z + 1.6)); W *= (1 - ear)[:, None]; W[:, ID['earR']] += ear
    # the trunk hangs from the face
    q = [J[f'T{i}'] for i in range(1, 6)]; tusk = (x > .15) & (z < -2.12) & (seg(p, C(.23, 1.85, -2.18), C(.27, 1.42, -2.62)) < .17) | (z < -2.55); tr = step(-2.0, -2.12, z) * step(2.06, 1.86, y) * ~tusk * (x < .30); tr = np.where((y < 1.66) & (z < -1.95) & ~tusk, 1, tr)
    ys = [2.02, 1.66, 1.30, .96, .63]; w = np.ones((len(p), 6)); 
    for i in range(5): w[:, i + 1] = w[:, i] * step(ys[i] + .13, ys[i] - .13, y)
    share = w[:, :5] - np.concatenate([w[:, 1:5], np.zeros((len(p), 1))], 1); share = np.concatenate([w[:, 1:2] * 0, np.maximum(w[:, 1:], 0) - np.concatenate([w[:, 2:], np.zeros((len(p), 1))], 1)], 1)[:, 1:]; share /= np.maximum(share.sum(1, keepdims=True), 1e-9)
    W *= (1 - tr)[:, None]
    for i in range(5): W[:, ID[f'T{i + 1}']] += tr * share[:, i]
    if legs:
        for s in 'FH':
            a, e, k, f = [J[f'{s}{i}R'] for i in (1, 2, 3, 4)]; inz = (z < -.35) & (z > -1.45) if s == 'F' else (z > .30) & (z < 1.45); near = np.minimum(seg(p, a, e), seg(p, e, k))
            lg = step(1.72, 1.12, y + .35 * np.abs(z - e[2])) * step(.02, .16, x) * step(.42, .30, near) * inz; lg = np.where((y < 1.0) & inz, 1, lg)
            u1 = step(e[1] + .20, e[1] - .20, y); u2 = step(k[1] + .13, k[1] - .13, y); u3 = step(f[1] + .05, f[1] - .06, y); w = np.stack([1 - u1, u1 * (1 - u2), u1 * u2 * (1 - u3), u1 * u2 * u3], 1); W *= (1 - lg)[:, None]
            for i in range(4): W[:, ID[f'{s}{i + 1}R']] += lg * w[:, i]
    return W
FLIP = np.array([ID[n[:-1] + ('L' if n[-1] == 'R' else 'R')] if n[-1] in 'RL' else ID[n] for n in NAMES])
def dense(p, legs=True): p = np.asarray(p, float); s = p[:, 0] < 0; q = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; W = right(q, legs); o = W.copy(); o[s] = W[s][:, FLIP]; return o / np.maximum(o.sum(1, keepdims=True), 1e-9)

def paint(clay, tusk):
    def f(p, n):
        q = p.copy()
        for _ in range(3): q = q - n * np.clip(clay.sample(q), -.012, .012)[:, None]
        h = clay.normal(q, .009); h = np.where((h * n).sum(1, keepdims=True) < .1, n, h); x, y, z = q.T; u = np.abs(x)
        ao = np.clip(1 - np.clip(sum((d - clay.sample(p + n * d)) / d * w for d, w in ((.02, .25), (.06, .35), (.18, .40))), 0, 1), 0, 1)
        iv = step(.012, -.004, tusk.sample(q)) * (z < -2.24); cap = iv * step(-2.78, -2.80, z)
        nail = np.zeros(len(q))
        for s in 'FH':
            fo = J[f'{s}4R']
            for i in range(5): t = -1.15 + i * .575; k = C(fo[0] + .205 * np.sin(t), .055, fo[2] - .03 - .215 * np.cos(t)); d = (np.stack([u, y, z], 1) - k) @ np.stack([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [np.sin(t), 0, -np.cos(t)]], 1); nail = np.maximum(nail, step(1.05, .85, np.sqrt((d[:, 0] / .042) ** 2 + (d[:, 1] / .050) ** 2)) * step(-.004, .004, d[:, 2]))
        # folds: long ones across the bend of each joint, a net of small ones everywhere
        def skin(s):
            a, b, _ = cells(s * [1, 1.35, 1], 34, 3); c, d, _ = cells(s * [1, 1.2, 1], 95, 5); return -.0024 * np.exp(-((b - a) / .13) ** 2) * step(-.3, .4, noise(s, 3.1, 11)) - .0010 * np.exp(-((d - c) / .13) ** 2) - .0060 * ridge(s, (4, 17, 5), 3, 8) ** 3 * step(.2, .7, noise(s, 2.2, 4) * .5 + .5) + .0008 * noise(s, 160, 6)
        soft = 1 - np.clip(iv + nail, 0, 1); hh = bump(q, h, lambda s: skin(s), .0022); h = h * (1 - soft[:, None]) + hh * soft[:, None]; h /= np.linalg.norm(h, axis=1, keepdims=True)
        cre = np.clip(-skin(q) / .0055, 0, 1); base = mix(C(.105, .088, .078), C(.155, .128, .108), np.clip(.5 + .6 * fbm(q, 3.0, 4, 1), 0, 1))
        dust = step(.1, .9, h[:, 1]) * .5 + step(1.0, .1, y) * .55; base = mix(base, C(.30, .225, .150), np.clip(dust * (.45 + .5 * fbm(q, 5, 3, 2)), 0, .6))
        pink = step(.10, .55, fbm(q, 13, 3, 7)) * np.maximum(step(-1.98, -2.12, z) * (y > .2) * .9, step(.46, .60, u) * (z < -1.0) * (z > -1.75) * (y > 1.6) * .75); base = mix(base, C(.42, .235, .185), np.clip(pink * .75, 0, 1))
        c = base * (1 - .42 * cre)[:, None]; c = mix(c, C(.62, .53, .38) * (1 + .12 * noise(q, (30, 6, 30), 9))[:, None], iv); c = mix(c, GOLD, cap); c = mix(c, C(.36, .29, .20), nail * .8)
        e = C(.338, 2.221, -2.02); eye = step(.0345, .0325, np.linalg.norm(np.stack([u, y, z], 1) - e, axis=1)) * (u > .345); c = mix(c, C(.05, .018, .006), eye); hair = (z > 1.55) & (y < 1.22); c = np.where(hair[:, None], C(.012, .010, .009), c)
        gland = np.exp(-((y - 2.16 + .5 * (z + 1.78)) / .012) ** 2) * step(-1.95, -1.88, z) * step(-1.62, -1.70, z) * (u > .3) * (y > 2.02); c = mix(c, C(.02, .014, .011), np.clip(gland * .8, 0, 1))      # the dark weeping of a bull in rut
        return dict(color=c * (.45 + .55 * ao)[:, None], normal=h, ao=ao)
    return f
def label(v, f):
    c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); x, y, z = c.T
    l = np.where(z < .1, 0, 1); hd = (z < -1.25) & (y > 1.45); l = np.where(hd, 2, l); tk = (z < -2.0) & (y < 1.75) & (x < .20); l = np.where(tk, np.where(n[:, 0] > .1, 3, 3), l); tus = (z < -2.22) & (x > .16) & (y < 1.80); l = np.where(tus, np.where(n[:, 1] > 0, 4, 5), l)
    ear = (x > .53) & (z > -1.70) & (z < -1.0) & (y > 1.6); l = np.where(ear, np.where(n[:, 0] > 0, 6, 7), l); leg = y < 1.15; l = np.where(leg & (z < -.2) & (z > -1.6), np.where(n[:, 0] > 0, 8, 9), l); l = np.where(leg & (z > .2) & (z < 1.45), np.where(n[:, 0] > 0, 10, 11), l); return np.where((z > 1.52) & (y < 2.1), 12, l)
def body(size=2048, tris=9000):
    c = El.solid(); tk = Clay(c.X, c.Y, c.Z, .05); El.tusks(tk); v, f = c.mesh(); say('high', len(f)); y, z = v[:, 1], v[:, 2]; keep = np.full(len(v), .16) + .40 * ((z < -1.5) & (y > 1.4)) + .20 * ((z < -2.0) & (y <= 1.4)); v, f = M.decimate(v, f, tris, keep); v, f = snap_mid(v, f, .008); l = label(v, f)
    uv = M.unwrap(v, f, l, {2: 1.5, 3: 1.3, 7: .6, 9: .8, 11: .8}); m = M.Mesh(v, f, uv); m.n[m.v[:, 0] == 0, 0] = 0; m.n /= np.maximum(np.linalg.norm(m.n, axis=1, keepdims=True), 1e-9); m.tangents()
    b = M.bake(m, size, paint(c, tk), 'e_body'); g = m.mirrored(); j, w = R.top4(dense(g.v)); p = M.Pack(); p.meta['bones'] = El.BONES; p.meta['mesh'] = p.mesh(g, j, w); b += p.save('e_body'); say('body', len(g.f), 'triangles', b // 1024, 'KB')

class Around:
    def __init__(s, st=.0135):
        s.st = st; s.X, s.Y, s.Z = np.arange(0, 1.0, st), np.arange(1.0, 2.98, st), np.arange(-2.50, 1.70, st); s.x, s.y, s.z = np.meshgrid(s.X, s.Y, s.Z, indexing='ij', sparse=True)
        def mk(*fs):
            c = Clay(s.X, s.Y, s.Z, .14)
            for g in fs: g(c)
            return c.d.astype(np.float32)
        from scipy.ndimage import gaussian_filter as G; s.body = mk(El.trunk, El.legs); s.hd = mk(El.head); s.soft = G(mk(El.trunk), 3.5, mode='nearest') - .002; s.hsoft = G(s.hd, 1.5, mode='nearest')
def band(d, s, w, t=.022): return smax(np.abs(d - t * .5) - t * .5, np.abs(s) - w, .006)
def rounds(U, V):
    V = V + .5 * (np.floor(U) % 2); fu, fv = U % 1 - .5, V % 1 - .5; r = np.hypot(fu, fv); an = np.arctan2(fv, fu); pearl = (np.abs(r - .39) < .036) & (np.cos(an * 18) > -.1); ring = np.abs(r - .39) < .055; star = r < .20 + .07 * np.cos(an * 8); core = r < .075; lobe = np.abs(fu) + np.abs(fv) > .86
    c = np.where(lobe[:, None], CREAM * .9, RED); c = np.where(ring[:, None], BLUE, c); c = np.where(pearl[:, None], CREAM, c); c = np.where(star[:, None], CREAM * [1, .8, .45], c); return np.where(core[:, None], RED, c)
def finish(c, me, ro, p, h, ao, amount=.8, tex=None): return dict(color=worn(c, p, ao, amount), metal=me, rough=np.clip(ro + .1 * (1 - ao), .1, 1), normal=bump(p, h, tex or (lambda s: .0012 * noise(s, 150, 7)), .0015))
def save(m, name): p = M.Pack(); p.meta['mesh'] = p.mesh(m, m.j, m.k); print(name, p.save(name) // 1024, 'KB', flush=True)
def lab(v, f): c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); o = np.where(n[:, 0] > .15, 0, np.where(n[:, 0] < -.15, 1, np.where(n[:, 1] > 0, 2, 3))); return o + 4 * (c[:, 2] < -1.3) + 8 * (c[:, 1] > 2.2)
def tack(size=1536):
    B = Around(); x, y, z = B.x, B.y, B.z; S = B.soft; D = {}; lo = 1.50 + .05 * np.cos(z * 7.5)
    D['cloth'] = smax(np.abs(S - .022) - .014, smax(smax(lo - y, z - 1.08, .03), -.98 - z, .03), .012)
    D['rope'] = np.minimum.reduce([smax(band(S - .034, z - zc, .030, .030), y - 2.75, .01) for zc in (-.52, .02, .56)] + [smax(band(S - .010, y - 1.72 - .10 * z, .024, .026), -z - .3 + 1.2 * (z > 0) * 0, .01) * 1.0 + 9 * (z < .9)])
    h = B.hsoft; D['front'] = smax(np.abs(h - .016) - .010, np.maximum(np.maximum(1.92 - y + 1.6 * np.maximum(x - .17, 0), y - 2.72), np.maximum(z + 1.72, x - .30)), .012)     # frontlet on the brow
    D['disc'] = np.maximum(np.sqrt(x * x + (y - 2.40) ** 2) - .115, np.abs(h - .034) - .018) + 9. * (z > -1.9); fr = lambda yc, xc: np.sqrt((x - xc) ** 2 + (y - yc) ** 2 + 0 * z); D['wool'] = np.minimum.reduce([np.sqrt((x - .02 - k) ** 2 + ((y - yc) / 1.6) ** 2 + (h - .04) ** 2) - .036 + 9. * (z > -1.7) for k, yc in ((0, 1.92), (.11, 2.03), (.20, 2.16), (.26, 2.30))])
    names = list(D); fs = [np.broadcast_to(D[k], S.shape).astype(np.float32) for k in names]; F = [Field(B, a) for a in fs]; d = np.stack(fs).min(0); d = np.maximum(d, -(np.minimum(B.body, B.hd) + .006))
    def pt(p, h, ao):
        w = np.argmin([f.sample(p) for f in F], 0); c = np.zeros((len(p), 3)); me = np.zeros(len(p)); ro = np.full(len(p), .85); X, Y, Z = p.T; k = lambda n: w == names.index(n)
        cl = rounds(Z / .36, (2.70 - Y + X * .35) / .36); edge = np.minimum(np.minimum(Y - (1.50 + .05 * np.cos(Z * 7.5)), 1.08 - Z), Z + .98); bd = edge < .115; dots = (np.abs(edge - .058) < .026) & (np.cos((Y + Z) * 62) > 0); cl = np.where(bd[:, None], np.where(dots[:, None], CREAM, BLUE), cl) * (1 + .12 * np.sin(Y * 1300) * np.sin(Z * 1300))[:, None]; c[k('cloth')] = cl[k('cloth')]
        c[k('rope')] = (C(.30, .20, .10) * (1 + .35 * np.sin((Y + Z + X) * 330))[:, None])[k('rope')]; s = (np.abs(np.sin(X * 50)) * np.abs(np.sin(Y * 50)) > .80); fc = np.where(s[:, None], GOLD, RED * .8); c[k('front')] = fc[k('front')]; me[k('front')] = s[k('front')]; ro[k('front')] = np.where(s, .3, .8)[k('front')]; c[k('disc')] = GOLD; me[k('disc')] = 1; ro[k('disc')] = .28; c[k('wool')] = (CREAM * (1 + .3 * noise(p, 200, 6))[:, None])[k('wool')]
        return finish(c, me, ro, p, h, ao)
    save(hard.build(B, d, None, 6500, 'e_tack', size, pt, label=lab, weights=lambda p: dense(p, False), parts=30, q=82), 'e_tack')
class TGrid:
    def __init__(s, st=.011): s.st = st; s.X, s.Y, s.Z = np.arange(0, .86, st), np.arange(2.46, 3.56, st), np.arange(-.86, .92, st); s.x, s.y, s.z = np.meshgrid(s.X, s.Y, s.Z, indexing='ij', sparse=True)
def tower(size=1536):
    """A timber box open at the top, planked, with shields hung on the rail."""
    B = TGrid(); x, y, z = B.x, B.y, B.z; bx = lambda c, r: np.maximum(np.maximum(np.abs(x - c[0]) - r[0], np.abs(y - c[1]) - r[1]), np.abs(z - c[2]) - r[2]); W, L, zc = .64, .72, .03; D = {}
    D['plank'] = np.minimum.reduce([bx((0, 2.70, zc), (W, .022, L)), bx((W, 2.95, zc), (.018, .26, L)), bx((0, 2.95, zc - L), (W, .26, .018)), bx((0, 2.90, zc + L), (W, .21, .018))])
    D['beam'] = np.minimum.reduce([bx((W, 2.98, zc - L), (.036, .38, .036)), bx((W, 2.98, zc + L), (.036, .38, .036)), bx((W, 3.24, zc), (.034, .030, L)), bx((0, 3.24, zc - L), (W, .030, .034)), bx((W * .62, 2.63, zc), (.045, .060, L + .10)), bx((W, 2.70, zc), (.034, .034, L)), bx((0, 2.70, zc - L), (W, .034, .034)), bx((0, 2.70, zc + L), (W, .034, .034)), bx((0, 3.12, zc + L), (W, .026, .030))])
    sh = lambda zz, r: (lambda q: np.maximum(q - r, np.abs(x - W - .045 - .05 * (1 - (q / r) ** 2)) - .012))(np.hypot(y - 3.03, z - zz)); D['shield'] = np.minimum(sh(zc - .34, .25), sh(zc + .34, .25)); D['boss'] = np.minimum(np.sqrt((x - W - .10) ** 2 + (y - 3.03) ** 2 + (z - zc + .34) ** 2) - .055, np.sqrt((x - W - .10) ** 2 + (y - 3.03) ** 2 + (z - zc - .34) ** 2) - .055)
    D['cap'] = np.minimum(np.sqrt((x - W) ** 2 + (y - 3.39) ** 2 + (z - zc + L) ** 2) - .050, np.sqrt((x - W) ** 2 + (y - 3.39) ** 2 + (z - zc - L) ** 2) - .050)
    shape_ = (len(B.X), len(B.Y), len(B.Z)); names = list(D); fs = [np.broadcast_to(D[k], shape_).astype(np.float32) for k in names]; F = [Field(B, a) for a in fs]; d = np.stack(fs).min(0)
    def pt(p, h, ao):
        w = np.argmin([f.sample(p) for f in F], 0); c = np.zeros((len(p), 3)); me = np.zeros(len(p)); ro = np.full(len(p), .8); X, Y, Z = p.T; k = lambda n: w == names.index(n); gr = fbm(p, (6, 90, 6), 3, 2); pl = Y / .105; gap = np.abs(pl % 1 - .5) > .46
        wd = C(.26, .140, .062) * (.85 + .35 * gr + .25 * (np.floor(pl) * .37 % 1))[:, None]; band_ = (np.abs(Y - 3.02) < .085); wd = np.where((band_ & (np.abs(X) < .60) & (np.abs(Z - zc) > L - .05))[:, None], rounds(X / .17, (Y - 2.935) / .17), wd); wd = np.where(gap[:, None], wd * .2, wd); c[k('plank')] = wd[k('plank')]
        c[k('beam')] = (C(.17, .028, .018) * (1 + .3 * gr)[:, None])[k('beam')]; ro[k('beam')] = .6; r = np.hypot(Y - 3.03, np.abs(Z - zc) - .34); a = np.arctan2(Y - 3.03, np.abs(Z - zc) - .34); s = np.where((np.cos(a * 6) > .2)[:, None] & (r < .19)[:, None], CREAM, BLUE); s = np.where((r > .215)[:, None], GOLD * .8, s); c[k('shield')] = s[k('shield')]; me[k('shield')] = (r > .215)[k('shield')]; ro[k('shield')] = .55
        for n in ('boss', 'cap'): c[k(n)] = GOLD if n == 'cap' else IRON; me[k(n)] = 1; ro[k(n)] = .32
        return finish(c, me, ro, p, h, ao, .9, lambda s: .0016 * fbm(s, (6, 90, 6), 3, 2))
    def tl(v, f): c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); return np.argmax(np.abs(n), 1) * 2 + (n[np.arange(len(n)), np.argmax(np.abs(n), 1)] > 0)
    save(hard.build(B, d, None, 5200, 'e_tower', size, pt, label=tl, weights=lambda p: np.eye(len(NAMES))[np.zeros(len(p), int)], parts=12, q=82), 'e_tower')
if __name__ == '__main__':
    for w in sys.argv[1:] or ['body', 'tack', 'tower']: {'body': body, 'tack': tack, 'tower': tower}[w](); say(w)
