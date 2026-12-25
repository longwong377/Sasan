"""Builds the horse: h_body (skinned), h_tack (saddle, cloth, straps, bridle) and h_bard (front armour).
Usage: build_horse.py [body] [tack] [bard]"""
import sys, time
import numpy as np
import horse as Hs, mesh as M, rigging as R, hard
from shell import smin, smax, st_, snap_mid, Field
from noise import noise, fbm, ridge, cells, step, mix
from hard import GOLD, SILVER, IRON, BRONZE, bump, worn
from sdf import Clay
J, NAMES = Hs.J, [b['n'] for b in Hs.BONES]; ID = {n: i for i, n in enumerate(NAMES)}
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)
C = lambda *a: np.array(a[0] if len(a) == 1 else a, float)

def seg(p, a, b): d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1)
def right(p, legs=True):
    n = len(p); W = np.zeros((n, len(NAMES))); x, y, z = p.T
    nk = step(-.34, -.62, z + .55 * (1.28 - y) * (y < 1.28)) * step(1.00, 1.30, y); nk2 = step(1.44, 1.74, y - .35 * (z + .78)) * nk
    hd = nk * step(-.05, .06, (Hs.H(0, 0)[1] - y) * .30 - (z + .965)) * step(1.35, 1.45, y - .0)
    rp = step(.02, .46, z); tl = step(.700, .775, z) * step(1.36, 1.30, y - .9 * (z - .70)) if False else step(.715, .775, z) * (y > .5); t2 = step(1.16, 1.02, y) * tl
    base = 1 - nk; W[:, ID['trunk']] = base * (1 - rp); W[:, ID['rump']] = base * rp * (1 - tl); W[:, ID['tail1']] = base * rp * tl * (1 - t2); W[:, ID['tail2']] = base * rp * tl * t2
    W[:, ID['neck1']] = nk * (1 - nk2) * (1 - hd); W[:, ID['neck2']] = nk * nk2 * (1 - hd); W[:, ID['head']] = nk * hd
    if legs:
        for s, a, b0, b1, ra in (('F', 'F1R', 1.20, .84, .16), ('H', 'H1R', 1.22, .84, .24)):
            q = [J[s + str(i) + 'R'] for i in (1, 2, 3, 4)]; end = q[3] + [0, -.2, -.05]; D = np.stack([seg(p, q[0], q[1]), seg(p, q[1], q[2]), seg(p, q[2], q[3]), seg(p, q[3], end)], 1)
            near = D.min(1); inz = (z < -.12) if s == 'F' else (z > -.02); lg = step(b0, b1, y + (.5 * np.abs(z - q[1][2]) if s == 'F' else .25 * np.abs(z - .35))) * step(.0, .05, x) * inz * step(ra + .10, ra, near); lg = np.where((y < .74) & inz & (tl < .5), 1, lg)
            # share along the limb
            e, k, f = q[1], q[2], q[3]; u1 = step(.07, -.07, y - e[1] - (0 if s == 'F' else -.3 * (z - e[2]))); u2 = step(.045, -.045, y - k[1]); u3 = step(.035, -.03, y - f[1] - .02)
            w = np.stack([1 - u1, u1 * (1 - u2), u1 * u2 * (1 - u3), u1 * u2 * u3], 1); W *= (1 - lg)[:, None]
            for i in range(4): W[:, ID[f'{s}{i + 1}R']] += lg * w[:, i]
    return W
FLIP = np.array([ID[n[:-1] + ('L' if n[-1] == 'R' else 'R')] if n[0] in 'FH' and n[1].isdigit() else ID[n] for n in NAMES])
def dense(p, legs=True): p = np.asarray(p, float); s = p[:, 0] < 0; q = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]; W = right(q, legs); o = W.copy(); o[s] = W[s][:, FLIP]; return o / np.maximum(o.sum(1, keepdims=True), 1e-9)

def paint(clay):
    """Red: light and dark of the coat. Green: where the points (mane, tail, legs, muzzle) are black. Blue: horn and wet things."""
    def f(p, n):
        q = p.copy()
        for _ in range(3): q = q - n * np.clip(clay.sample(q), -.006, .006)[:, None]
        h = clay.normal(q, .0045); h = np.where((h * n).sum(1, keepdims=True) < .1, n, h); x, y, z = q.T
        ao = np.clip(1 - np.clip(sum((d - clay.sample(p + n * d)) / d * w for d, w in ((.008, .25), (.03, .35), (.09, .40))), 0, 1), 0, 1) ** 1.1
        flow = q @ np.array([[1, .2, 0], [0, 1, .35], [0, -.35, 1.]]).T; hair = noise(flow, (420, 420, 60), 3) * .5 + noise(flow, (900, 900, 110), 5) * .5
        shade = .5 + .05 * fbm(q, 6, 3, 1) + .035 * hair + .10 * step(.85, 1.35, y) - .06 * step(1.0, .8, y) * (np.abs(z) < .5); shade = shade * (.55 + .45 * ao)
        top = (y > 1.44) & (z < -.36); u = np.abs(x); mane = 0 * x
        P0 = np.array([(1.965, -1.02), (1.990, -.93), (1.960, -.83), (1.885, -.72), (1.785, -.62), (1.680, -.53), (1.580, -.45), (1.525, -.38)]); d = np.min([np.where(True, np.hypot(y - (a[0] + (b[0] - a[0]) * t), z - (a[1] + (b[1] - a[1]) * t)), 9) for a, b in zip(P0[:-1], P0[1:]) for t in np.linspace(0, 1, 6)], 0)
        cen = np.array([1.45, -.55]); out = np.hypot(y - cen[0], z - cen[1]); mane = step(.105, .06, d) * step(.034, .020, u) * step(-.02, .012, (n[:, 1] * .6 + n[:, 2] * .8) * 0 + (np.interp(z, P0[::-1][:, 1][::-1] if False else P0[:, 1], P0[:, 0]) - y) * -1 + .02) * top
        mane = np.maximum(mane, step(1.985, 2.0, y) * step(-1.030, -1.045, z) * (u < .03)); tail = step(.745, .775, z) * (y > .55) * (y < 1.42)
        legs = step(.62, .42, y + .05 * fbm(q, 14, 2, 8)) * (tail < .5); muz = step(.40, .56, (Hs.H(0, 0)[1] - y) * np.cos(np.radians(37)) + (Hs.H(0, 0)[2] - z) * np.sin(np.radians(37))) * (y > 1.2) * (z < -1.1); ear = step(2.02, 2.08, y)
        pts = np.clip(np.maximum.reduce([mane, tail, legs * .96, muz * .9, ear * .7]), 0, 1); hoof = step(.092, .080, y - .02 * np.sin(z * 40)); e = Hs.P(.0755, .171, .002); eye = step(.0236, .0224, np.linalg.norm(np.stack([u, y, z], 1) - e, axis=1)) * (u > .078); nose = step(.016, .010, np.linalg.norm(np.stack([u, y, z], 1) - Hs.P(.045, .537, .010), axis=1))
        strand = ridge(q, (30, 30, 200) if False else (160, 14, 160), 2, 9) * (mane > .5) * .3 + ridge(q, (170, 12, 170), 2, 9) * (tail > .5) * .5; shade = shade * (1 + .4 * strand)
        shade = np.where(hoof > .5, .5 + .08 * noise(q, (20, 260, 20), 4), shade); blue = np.maximum(hoof * .5, np.maximum(eye, nose * .75))
        h = bump(q, h, lambda s: .0011 * (ridge(s, (150, 11, 150), 2, 9) * ((s[:, 2] > .76) | ((np.abs(s[:, 0]) < .03) & (s[:, 1] > 1.55) & (s[:, 2] < -.4))) + .10 * noise(s @ np.array([[1, .2, 0], [0, 1, .35], [0, -.35, 1.]]).T, (420, 420, 60), 3)), .0012)
        lin = lambda v: np.where(np.clip(v, 0, 1) <= .04045, np.clip(v, 0, 1) / 12.92, ((np.clip(v, 0, 1) + .055) / 1.055) ** 2.4)
        return dict(color=np.stack([lin(shade), lin(pts), lin(blue)], 1), normal=h, ao=ao)
    return f
def label(v, f):
    c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); x, y, z = c.T
    l = np.where((z < .1), 0, 1); neck = (z < -.42 - .5 * np.maximum(1.30 - y, 0)) & (y > 1.12); l = np.where(neck, 2, l); hd = neck & ((Hs.H(0, 0)[1] - y) * .30 - (z + .965) > 0) & (y > 1.35); l = np.where(hd, 3, l)
    leg = (y < .86); front = z < -.05; l = np.where(leg & front, np.where(n[:, 0] > 0, 4, 5), l); l = np.where(leg & ~front & (z < .775), np.where(n[:, 0] > 0, 6, 7), l); return np.where((z > .765) & (y > .55), 8, l)
def body(size=2048, tris=7600):
    c = Hs.solid(); v, f = c.mesh(); say('high', len(f)); y, z = v[:, 1], v[:, 2]; keep = np.full(len(v), .16) + .55 * ((z < -1.0) & (y > 1.40)) + .14 * (y < .75); v, f = M.decimate(v, f, tris, keep); v, f = snap_mid(v, f, .004); l = label(v, f)
    uv = M.unwrap(v, f, l, {3: 1.8, 2: 1.0, 4: 1.0, 5: .8, 6: 1.0, 7: .8}); m = M.Mesh(v, f, uv); m.n[m.v[:, 0] == 0, 0] = 0; m.n /= np.maximum(np.linalg.norm(m.n, axis=1, keepdims=True), 1e-9); m.tangents()
    b = M.bake(m, size, paint(c), 'h_body'); g = m.mirrored(); j, w = R.top4(dense(g.v)); p = M.Pack(); p.meta['bones'] = Hs.BONES; p.meta['mesh'] = p.mesh(g, j, w); b += p.save('h_body'); say('body', len(g.f), 'triangles', b // 1024, 'KB')
    # A light copy for the ranks.
    v, f = M.decimate(*c.mesh(), 900, keep * 0 + .2 if False else None); v, f = snap_mid(v, f, .006); l = np.where(v[f].mean(1)[:, 1] < .8, 1, 0); m = M.Mesh(v, f, M.unwrap(v, f, l)); g = m.mirrored(); j, w = R.top4(dense(g.v)); p = M.Pack(); q = np.concatenate([[1] * 0, []]); col = lowtint(g.v); d = p.mesh(g, j, w); d['col'] = p.array(np.round(col * 255).astype('u1')); p.meta['mesh'] = d; print('low', len(g.f), p.save('h_low') // 1024, 'KB')
def lowtint(v): x, y, z = np.abs(v).T[0], v[:, 1], v[:, 2]; pts = np.maximum.reduce([step(.60, .45, y) * (z < .74), step(.75, .78, z) * (y > .5), step(1.60, 1.50, y) * (z < -1.25), (x < .03) * step(1.6, 1.66, y - .9 * (z + .55) * -1) * 0]); return np.stack([pts, 0 * y, 0 * y], 1)

class Around:
    """The horse's own distance field on a plain half grid, for growing gear from it."""
    def __init__(s, st=.007):
        s.st = st; s.X, s.Y, s.Z = np.arange(0, .44, st), np.arange(.50, 2.14, st), np.arange(-1.62, .92, st); s.x, s.y, s.z = np.meshgrid(s.X, s.Y, s.Z, indexing='ij', sparse=True)
        mk = lambda *fs: (lambda c: ([g(c) for g in fs], c.d)[1])(Clay(s.X, s.Y, s.Z, .09)); s.body = mk(Hs.trunk, Hs.neck, lambda c: (Hs.fore(c), Hs.hind(c))); s.trunk = mk(Hs.trunk); s.head = mk(Hs.neck, Hs.head)
        from scipy.ndimage import gaussian_filter as G; s.soft = G(s.trunk, 4, mode='nearest') - .002; s.nsoft = G(mk(Hs.trunk, Hs.neck), 3, mode='nearest') - .002; s.hsoft = G(s.head, 1.6, mode='nearest')
def band(d, s, w, t=.011): """A strap: s = signed distance to its middle line along the skin."""; return smax(np.abs(d - t * .5) - t * .5, np.abs(s) - w, .004)
RED, BLUE, CREAM, TAN = C(.33, .022, .018), C(.030, .055, .16), C(.62, .50, .32), C(.12, .052, .022)

def tack(size=1536):
    B = Around(); x, y, z = B.x, B.y, B.z; S = B.soft; D = {}
    lo = .885 + .05 * st_(.18, .40, z); cloth = smax(np.abs(S - .009) - .007, smax(smax(lo - y, z - .44, .02), -.33 - z + .10 * st_(1.3, 1.0, y), .02), .008); D['cloth'] = cloth
    seat = smax(smax(np.abs(S - .032) - .020, 1.17 - y + .10 * st_(.05, .30, np.abs(z + .03)), .02), np.abs(z + .02) - .245, .02); D['saddle'] = seat
    ry = 1.52 + .02
    def horn(zc, tilt, h, w): q = z - zc - tilt * (y - 1.45); arch = np.sqrt((x / w) ** 2 + ((y - 1.40) / h) ** 2); return smax(smax((np.abs(arch - 1) - .085) * min(w, h) * .9, np.abs(q) - .026, .02), 1.36 - y, .02)
    D['wood'] = np.minimum(horn(-.235, -.30, .280, .160), horn(.200, .30, .270, .190)); D['boss'] = np.minimum(np.sqrt((x - .02) ** 2 + (y - 1.676) ** 2 + (z + .315) ** 2) - .030, np.sqrt((x - .10) ** 2 + (y - 1.60) ** 2 + (z + .287) ** 2) - .022)
    T = B.nsoft; D['strap'] = np.minimum.reduce([
        smax(band(T, (y - 1.235 + .22 * (z + .30) * (z > -.45)), .019), z + .25, .01),                      # breast collar
        smax(band(S, (y - 1.26 - .22 * (z - .36)), .017), .32 - z, .01),                                    # crupper round the haunch
        smax(band(S, (z - .40 - .55 * (1.45 - y)) * .86, .014), np.maximum(y - 1.47, 1.24 - y), .01),
        smax(band(S, z + .10, .026, .008), y - 1.0, .01)])                                                   # girth
    balls = [(.262, 1.215, .10 + .26), (.25, 1.13, .52)]
    G = np.full((1, 1, 1), 9.)
    def orb(c, r): return np.sqrt((x - c[0]) ** 2 + ((y - c[1]) / 1.1) ** 2 + (z - c[2]) ** 2) - r
    from scipy.interpolate import RegularGridInterpolator as I; g = I((B.X, B.Y, B.Z), B.nsoft, bounds_error=False, fill_value=.3)
    def out(yc, zc): xs = np.linspace(0, .43, 300); k = g(np.stack([xs, 0 * xs + yc, 0 * xs + zc], 1)); return float(xs[np.nonzero(k > 0)[0][0]])
    dots, wool = [], []
    for zc in (-.34, -.47, -.60): yc = 1.235 - .22 * (zc + .30) * (zc > -.45); o = out(yc, zc); dots.append(orb((o + .006, yc, zc), .024)); wool.append(np.minimum(orb((o + .020, yc - .115, zc), .031), np.sqrt((x - o - .012) ** 2 + (z - zc) ** 2) + np.maximum(np.abs(y - yc + .05) - .05, 0) - .007))
    for zc in (.42, .55, .66): yc = 1.26 + .22 * (zc - .36); o = out(yc, zc); dots.append(orb((o + .006, yc, zc), .024)); wool.append(np.minimum(orb((o + .024, yc - .15, zc), .044 if zc == .55 else .032), np.sqrt((x - o - .012) ** 2 + (z - zc) ** 2) + np.maximum(np.abs(y - yc + .07) - .07, 0) - .007))
    h = B.hsoft; a = np.radians(37); al = (Hs.H(0, 0)[1] - y) * np.cos(a) + (Hs.H(0, 0)[2] - z) * np.sin(a); up = (y - Hs.H(0, 0)[1]) * np.sin(a) - (z - Hs.H(0, 0)[2]) * np.cos(a); on = np.maximum(1.40 - y, z + .93); brid = np.minimum.reduce([band(h, al - .345 - .10 * up, .011), smax(band(h, al - .075 - .35 * up, .010), -up - .06, .006), smax(band(h, up + .030 - .10 * (al - .3), .010), np.maximum(al - .50, .03 - al), .006), smax(band(h, al - .02 + .55 * (up + .0), .012), al - .22, .006)]); D['bridle'] = smax(brid, on, .01)
    bit = Hs.P(.047, .500, -.066); D['iron'] = np.maximum(np.abs(np.sqrt((y - bit[1]) ** 2 + (z - bit[2]) ** 2) - .026) - .0060, np.abs(x - .054) - .006); o = Hs.P(.0, .075, .075); dots += [np.sqrt(x * x + (y - Hs.H(.09, .072)[1]) ** 2 + (z - Hs.H(.09, .072)[2]) ** 2) - .022]; D['gold'] = np.minimum.reduce([np.broadcast_to(k, S.shape) for k in dots]); print('tassels hang at', [(round(float(out(yc, zc)) + .012, 3), round(float(yc), 3), zc) for zc in (-.34, -.47, -.60, .42, .55, .66) for yc in [1.235 - .22 * (zc + .30) * (zc > -.45) if zc < 0 else 1.26 + .22 * (zc - .36)]], flush=True)  # the game hangs and swings them: src/game/trappings.ts
    names = list(D); all_ = np.stack([np.broadcast_to(D[k], S.shape).astype(np.float32) for k in names]); fs = [Field(B, a) for a in all_]; d = all_.min(0); d = np.maximum(d, -(B.body + .004) * 1.0); inner = Field(B, B.nsoft)
    def pt(p, h, ao):
        w = np.argmin([f.sample(p) for f in fs], 0); c = np.zeros((len(p), 3)); me = np.zeros(len(p)); ro = np.full(len(p), .8); X, Y, Z = p.T; hh = h.copy()
        def put(nm, col, m, r):
            i = w == names.index(nm); c[i] = (np.broadcast_to(col, (len(p), 3)))[i]; me[i] = np.broadcast_to(m, len(p))[i]; ro[i] = np.broadcast_to(r, len(p))[i]
        arc = np.cumsum(0 * X) + (1.50 - Y) + X * .55                                               # roughly the way down from the spine
        U, V = Z / .175, (1.52 - Y + X * .25) / .175; V = V + .5 * (np.floor(U) % 2); fu, fv = U % 1 - .5, V % 1 - .5; r = np.hypot(fu, fv); an = np.arctan2(fv, fu); pearl = (np.abs(r - .39) < .036) & (np.cos(an * 18) > -.1); ring = np.abs(r - .39) < .055; star = r < .20 + .07 * np.cos(an * 8); core = r < .075; lobe = (np.abs(fu) + np.abs(fv) > .86)
        edge = np.minimum(np.minimum(Y - (.885 + .05 * step(.18, .40, Z)), .44 - Z), Z + .33 - .10 * step(1.3, 1.0, Y)); cl = np.where(lobe[:, None], CREAM * .9, RED); cl = np.where(ring[:, None], BLUE, cl); cl = np.where(pearl[:, None], CREAM, cl); cl = np.where(star[:, None], CREAM * [1, .8, .45], cl); cl = np.where(core[:, None], RED, cl); bd = edge < .052; cl = np.where(bd[:, None], np.where((np.abs(edge - .026) < .012) & (np.cos((Y + Z) * 130) > 0), 1, 0)[:, None] * (CREAM - BLUE) + BLUE, cl); cl = cl * (1 + .14 * np.sin(Y * 2600) * np.sin(Z * 2600))[:, None]; put('cloth', cl, 0, .92)
        put('saddle', TAN * (1.1 + .25 * fbm(p, 40, 3, 2))[:, None], 0, .55); lac = np.where((np.abs(np.sin((X + Y) * 60)) > .86)[:, None], GOLD * .8, C(.16, .022, .016)); put('wood', lac, (np.abs(np.sin((X + Y) * 60)) > .86) * .9, .38); put('boss', GOLD, 1, .30); put('strap', TAN * .8 * (1 + .25 * fbm(p, 60, 3, 5))[:, None], 0, .6); put('bridle', C(.17, .022, .016) * (1 + .2 * fbm(p, 60, 3, 5))[:, None], 0, .55); put('iron', IRON, 1, .38); put('gold', GOLD, 1, .28)
        tex = lambda s: .0006 * noise(s, 300, 7) + .0009 * np.abs(np.sin(s[:, 1] * 240) * np.sin(s[:, 2] * 240)) * 0; hh = bump(p, h, tex)
        return dict(color=worn(c, p, ao, .8), metal=me, rough=np.clip(ro + .1 * (1 - ao), .1, 1), normal=hh)
    m = hard.build(B, d, None, 7000, 'h_tack', size, pt, label=lambda v, f: lab(v, f), weights=lambda p: dense(p, False), parts=60, q=84); save(m, 'h_tack')
def lab(v, f):
    c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); out = np.where(n[:, 0] > .15, 0, np.where(n[:, 0] < -.15, 1, np.where(n[:, 1] > 0, 2, 3))); return out + 4 * (c[:, 2] < -.42) + 8 * (c[:, 1] > 1.40) + 16 * (c[:, 2] > .1)
def save(m, name): p = M.Pack(); p.meta['mesh'] = p.mesh(m, m.j, m.k); print(name, p.save(name) // 1024, 'KB', flush=True)

def bard(size=1536):
    """Front armour: iron plates laced over felt, from behind the ears to the knees, and a plate for the face."""
    B = Around(.008); x, y, z = B.x, B.y, B.z; from scipy.ndimage import gaussian_filter as G
    base = G(np.minimum(B.nsoft, B.body + .01), 2.5, mode='nearest'); j = np.searchsorted(B.Y, 1.06); hang = base.copy(); 
    for k in range(j): hang[:, k, :] = np.minimum(base[:, k, :], base[:, j, :] - .10 * (B.Y[j] - B.Y[k]))
    f = np.abs(hang - .024) - .008; zb = -.36 + .16 * st_(1.35, .95, y) ; rear = z - zb; front = -(z + .985 + .36 * (y - 1.80) + .5 * st_(1.52, 1.34, y)); low = .62 + .03 * np.cos(z * 9) - y; coat = smax(smax(smax(f, rear, .01), front, .01), low, .01)
    a = np.radians(37); al = (Hs.H(0, 0)[1] - y) * np.cos(a) + (Hs.H(0, 0)[2] - z) * np.sin(a); up = (y - Hs.H(0, 0)[1]) * np.sin(a) - (z - Hs.H(0, 0)[2]) * np.cos(a); eye = Hs.P(.09, .171, .0); hole = .040 - np.sqrt((y - eye[1]) ** 2 + (z - eye[2]) ** 2); face = smax(smax(smax(np.abs(B.hsoft - .012) - .005, -.012 - up + .03 * st_(.2, .45, al), .008), np.maximum(al - .47, .045 - al), .012), hole, .008); face = np.maximum(face, 1.40 - y)
    d = np.minimum(coat, face); d = np.maximum(d, -(np.minimum(B.body, B.head) + .002)); Fc, Ff = Field(B, coat.astype(np.float32)), Field(B, face.astype(np.float32)); inner = Field(B, hang.astype(np.float32))
    W_, H_ = .036, .060
    def plates(p):
        """Rows of upright plates overlapping toward the front, each row lapping the one above."""
        th = p[:, 2] * 1.0 + np.where(p[:, 1] > 1.2, (p[:, 1] - 1.2) * .55, 0) ; s = np.arctan2(np.abs(p[:, 0]), -(p[:, 2] + .30) + .02); u = np.where(p[:, 2] < -.40, s * .30, .40 * .9 - (0) + (p[:, 2] + .40) + .30 * 0); u = np.hypot(p[:, 0], 0) * 1.2 + (p[:, 2]) * 1.05; r = np.floor(p[:, 1] / H_); fy = p[:, 1] / H_ - r; fx = (u / W_ + .5 * (r % 2)) % 1; return r, fx, fy
    def ht(p):
        r, fx, fy = plates(p); e = np.minimum(np.minimum(fx, 1 - fx) * W_, np.minimum(fy, 1 - fy) * H_); corner = np.hypot(np.maximum(np.abs(fx - .5) * W_ - (W_ / 2 - .010), 0), np.maximum(.010 - fy * H_, 0)); return .0032 * step(0, .0022, np.minimum(e, .010 - corner)) + .0022 * (1 - fy) + .0012 * np.exp(-((fx - .5) / .10) ** 2)
    def pt(p, h, ao):
        X, Y, Z = p.T; isf = Ff.sample(p) < Fc.sample(p); ins = (inner.sample(p) < .022) & ~isf; r, fx, fy = plates(p); q = bump(p, h, ht, .0012); h2 = np.where((isf | ins)[:, None], h, q); e = np.minimum(np.minimum(fx, 1 - fx) * W_, np.minimum(fy, 1 - fy) * H_); lace = (np.abs(np.abs(fx - .5) - .20) < .055) & (np.abs(fy - .80) < .10); tint = .82 + .30 * noise(np.stack([r, np.floor(fx * 0 + Z / W_), r * 0], 1) * 1.0, 3.7, 4); c = IRON[None] * tint[:, None]; c = np.where(lace[:, None], C(.24, .03, .02), c); me = np.where(lace, 0, 1.); ro = np.where(lace, .8, .40 + .14 * fbm(p, 50, 3, 3)); gap = e < .0016; c = np.where(gap[:, None], C(.05, .035, .03), c); me = np.where(gap, .2, me)
        trim = (np.minimum(Y - .62 - .03 * np.cos(Z * 9), (-.36 + .16 * step(1.35, .95, Y)) - Z) < .030) & ~isf; c = np.where(trim[:, None], RED * 1.1, c); me = np.where(trim, 0, me); ro = np.where(trim, .85, ro); h2 = np.where(trim[:, None], h, h2); c = np.where(ins[:, None], C(.20, .15, .09), c); me = np.where(ins, 0, me); ro = np.where(ins, .95, ro)
        al = (Hs.H(0, 0)[1] - Y) * np.cos(a) + (Hs.H(0, 0)[2] - Z) * np.sin(a); rim = (Ff.sample(p + h * 0) > -.0045) & isf; up = np.linalg.norm(np.stack([0 * X, Y, Z], 1) - eye * [0, 1, 1], axis=1); g = isf & ((np.abs(up - .050) < .009) | (np.abs(X) < .012) | (np.abs(al - .455) < .012)); c = np.where(isf[:, None], IRON * 1.15, c); me = np.where(isf, 1, me); ro = np.where(isf, .33, ro); c = np.where(g[:, None], GOLD, c); ro = np.where(g, .28, ro)
        return dict(color=worn(c, p, ao, .8), metal=me, rough=np.clip(ro + .15 * (1 - ao), .1, 1), normal=h2)
    m = hard.build(B, d, None, 5200, 'h_bard', size, pt, label=lambda v, f: lab(v, f), weights=lambda p: dense(p, False), parts=2, q=84); save(m, 'h_bard')
if __name__ == '__main__':
    for w in sys.argv[1:] or ['body', 'tack', 'bard']: {'body': body, 'tack': tack, 'bard': bard}[w](); say(w)
