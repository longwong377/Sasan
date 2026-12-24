"""What is inside the man, as small 3D maps, and what covers him. Writes public/assets/anatomy.json.

Four regions: trunk, head (with neck), arm, leg. Limbs are stored once, for the right side.
Each cell holds four numbers: depth under the skin, distance to bone, distance to the nearest
organ or vessel, and which one it is. The fight and the picture both read these maps.
"""
import sys, time
import numpy as np
from scipy.ndimage import distance_transform_edt as edt, map_coordinates
from scipy.spatial import cKDTree
import man, mesh as M, rigging as R
from sdf import Clay
from frame import S, H, UA, TH, parts, D
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)
Q = .25e-3  # metres per step of a stored distance
REG = {  # name: (origin, rotation, low corner, high corner, cell)
    'trunk': (np.zeros(3), np.eye(3), (-.2125, .79, -.155), (.2125, 1.565, .180), .005),
    'head': (np.zeros(3), np.eye(3), (-.1, 1.42, -.132), (.1, 1.785, .124), .004),
    'arm': (S, UA.R, (-.076, -.765, -.080), (.076, .060, .080), .004),
    'leg': (H, TH.R, (-.115, -.930, -.210), (.115, .090, .150), .005)}

def fields(X, Y, Z):
    mk = lambda f: (lambda c: (f(c), c.d)[1])(Clay(X, Y, Z, .06))
    skin, bone = mk(man.flesh), mk(man.bones); org = np.full_like(skin, .3); idx = np.zeros(skin.shape, np.uint8)
    for n, f in man.organs().items():
        d = mk(f); b = d < org - (.0015 if n != 'artery' else -.0015); org = np.where(b, d, org); idx[b] = man.ORGAN_ID[n]
    return skin, bone, org, idx

def encode(skin, bone, org, idx, cell):
    ins = skin < 0; deep = edt(ins, sampling=cell); depth = np.where(skin > -.007, -skin, np.maximum(deep, .007)); near = skin < .010; e = lambda d: np.where(near, np.clip(np.round(128 + d / Q), 1, 255), 255).astype(np.uint8)
    return np.stack([np.where(ins, np.clip(np.round(depth / Q), 1, 255), 0).astype(np.uint8), e(bone), e(org), np.where(near & (org < .02), idx, 0).astype(np.uint8)], -1)

def region(name):
    o, Rm, lo, hi, c = REG[name]; ax = [np.arange(l + c / 2, h, c) for l, h in zip(lo, hi)]
    if np.allclose(Rm, np.eye(3)): f = fields(*[a + p for a, p in zip(ax, o)])
    else:
        P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3) @ Rm.T + o; a, b = P.min(0) - .012, P.max(0) + .012; st = .0035; G = [np.arange(a[i], b[i] + st, st) for i in range(3)]; g = fields(*G); q = [(P[:, i] - G[i][0]) / st for i in range(3)]; sh = [len(k) for k in ax]
        f = [map_coordinates(v, q, order=1 if k < 3 else 0, mode='nearest').reshape(sh) for k, v in enumerate(g)]
    v = encode(*f, c); say(name, v.shape[:3], f'{v[..., 0].astype(bool).sum() * c ** 3 * 1000:.1f} litres'); return v, dict(lo=list(np.round(lo, 5)), cell=c, n=list(v.shape[:3]))

def hulls():
    """A simple convex outline of every part, for the physics."""
    import json, base64, gzip
    d = json.load(open(f'{M.OUT}/man.json')); raw = gzip.decompress(base64.b64decode(d['data'])); m = d['meta']['body']; T = {'u8': 'u1', 'u16': '<u2'}; g = lambda r: np.frombuffer(raw, T[r[0]], r[2], r[1])
    v = g(m['pos']).reshape(-1, 3) / 65535 * (np.array(m['hi']) - m['lo']) + m['lo']; j, w = g(m['joints']).reshape(-1, 4), g(m['weights']).reshape(-1, 4); full = np.zeros((len(v), len(R.BONES))); np.put_along_axis(full, j.astype(int), w / 255., 1); own = {p: [p] for p in R.PARTS}
    own['pelvis'] += ['waist']; own['chest'] += ['waist']; own['head'] += []; F = {}
    for s in 'RL': own['foreArm' + s] += ['twist' + s]; own['upperArm' + s] += ['shoulder' + s, 'elbow' + s]; own['thigh' + s] += ['hip' + s, 'knee' + s]; own['shin' + s] += ['knee' + s]; F['hand' + s] = ['hand' + s] + [b for b in R.BONES if b[-1] == s and b[:-2] in ('index', 'middle', 'ring', 'little', 'thumb')]
    k = 30; i = np.arange(k) + .5; ph = np.arccos(1 - 2 * i / k); th = np.pi * (1 + 5 ** .5) * i; dirs = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); P = parts(); P.update({'handR': P['foreArmR'], 'handL': P['foreArmL']}); out = {}
    for p, bs in {**own, **F}.items():
        W = full[:, [R.ID[b] for b in bs]].sum(1); q = v[W > .55]; q = (q - P[p][0]) @ P[p][1]; ix = np.unique((q @ dirs.T).argmax(0)); out[p] = [[round(float(x), 4) for x in a] for a in q[ix]]
    return out

def piece_hulls(names, k=20):
    """The same outlines for armour, so blades meet the iron and not the skin beneath it."""
    import json, base64, gzip
    i = np.arange(k) + .5; ph = np.arccos(1 - 2 * i / k); th = np.pi * (1 + 5 ** .5) * i; dirs = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], 1); P = parts(); own = {p: [p] for p in R.PARTS}; own['pelvis'] += ['waist']; own['chest'] += ['waist']; own['head'] += ['neck']; out = {}
    for s in 'RL': own['foreArm' + s] += ['twist' + s]; own['upperArm' + s] += ['shoulder' + s, 'elbow' + s]; own['thigh' + s] += ['hip' + s, 'knee' + s]; own['shin' + s] += ['knee' + s]
    for name in names:
        d = json.load(open(f'{M.OUT}/g_{name}.json')); raw = gzip.decompress(base64.b64decode(d['data'])); m = d['meta']['mesh']; T = {'u8': 'u1', 'u16': '<u2'}; g = lambda r: np.frombuffer(raw, T[r[0]], r[2], r[1])
        v = g(m['pos']).reshape(-1, 3) / 65535 * (np.array(m['hi']) - m['lo']) + m['lo']; j, w = g(m['joints']).reshape(-1, 4), g(m['weights']).reshape(-1, 4); full = np.zeros((len(v), len(R.BONES))); np.put_along_axis(full, j.astype(int), w / 255., 1); out[name] = {}
        for p, bs in own.items():
            q = v[full[:, [R.ID[b] for b in bs]].sum(1) > .6]
            if len(q) < 12: continue
            q = (q - P[p][0]) @ P[p][1]; ix = np.unique((q @ dirs.T).argmax(0)); out[name][p] = [[round(float(x), 3) for x in a] for a in q[ix]]
    return out

def cover(pieces, cell=.01):
    """Which cells each piece of armour passes through."""
    import json, base64, gzip
    out = {}
    for name in pieces:
        d = json.load(open(f'{M.OUT}/g_{name}.json')); raw = gzip.decompress(base64.b64decode(d['data'])); m = d['meta']['mesh']; T = {'u2': '<u2', 'u16': '<u2', 'u32': '<u4'}; g = lambda r: np.frombuffer(raw, T[r[0]], r[2], r[1]); v = g(m['pos']).reshape(-1, 3) / 65535 * (np.array(m['hi']) - m['lo']) + m['lo']; f = g(m['idx']).reshape(-1, 3)
        # scatter points over every triangle
        a, b, c = v[f].transpose(1, 0, 2); ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2; r = np.random.default_rng(1); n = np.maximum(1, np.ceil(ar / 1.6e-5)).astype(int); t = np.repeat(np.arange(len(f)), n); u, w = r.random((2, len(t))); s = u + w > 1; u[s], w[s] = 1 - u[s], 1 - w[s]; P = a[t] + (b[t] - a[t]) * u[:, None] + (c[t] - a[t]) * w[:, None]; o = {}
        for k, (og, Rm, lo, hi, _) in REG.items():
            lo2, hi2 = np.array(lo) - .06, np.array(hi) + .06; sh = np.ceil((hi2 - lo2) / cell).astype(int); q = (P[P[:, 0] > -.02] if k in ('arm', 'leg') else P) - og; i = np.floor((q @ Rm - lo2) / cell).astype(int); i = i[((i >= 0) & (i < sh)).all(1)]
            if not len(i): continue
            G = np.zeros(sh, bool); G[i[:, 0], i[:, 1], i[:, 2]] = True; o[k] = G
        out[name] = o
    return out
if __name__ == '__main__':
    p = M.Pack(); p.meta['regions'] = {}
    for n in REG:
        v, m = region(n); m['data'] = [p.array(v[..., k].transpose(2, 1, 0).ravel()) for k in range(4)]; m['origin'] = [round(float(x), 6) for x in REG[n][0]]; m['rot'] = [[round(float(x), 7) for x in r] for r in REG[n][1]]; p.meta['regions'][n] = m
    p.meta['parts'] = {k: dict(at=[round(float(x), 6) for x in c], rot=[[round(float(x), 7) for x in r] for r in Rm]) for k, (c, Rm) in parts().items()}; p.meta['organs'] = man.ORGAN_ID; p.meta['unit'] = Q; p.meta['hulls'] = hulls(); p.meta['shells'] = piece_hulls(['mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail', 'neckmail', 'longcoat', 'quilted', 'helm_persian', 'helm_roman', 'helm_steppe', 'helm_guard', 'mask']); say('hulls', {k: len(v) for k, v in p.meta['hulls'].items()})
    C = cover(['trousers', 'boots', 'tunic', 'mail', 'cuirass', 'shoulders', 'vambraces', 'greaves', 'aventail', 'neckmail', 'longcoat', 'quilted', 'helm_persian', 'helm_roman', 'helm_steppe', 'helm_guard', 'mask']); p.meta['cover'] = {}
    for n, o in C.items(): p.meta['cover'][n] = {k: dict(lo=[round(x - .06, 5) for x in REG[k][2]], cell=.01, n=list(g.shape), bits=p.array(np.packbits(g.transpose(2, 1, 0).ravel(), bitorder='little'))) for k, g in o.items()}
    say('file', p.save('anatomy') // 1024, 'KB')
