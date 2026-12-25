"""Soldiers for the crowd: a whole man with everything he wears melted into one light mesh, coloured point by point.
Usage: crowd.py [kind ...]; reads kinds.json (from tools/kinds.ts) and the finished pieces in public/assets."""
import base64, gzip, json, os, sys
import numpy as np
import mesh as M
from PIL import Image
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
HERE = os.path.dirname(os.path.abspath(__file__)); IRON = ('mail', 'lamellar', 'scale', 'bands'); WEAVE = ('mail', 'lamellar', 'bands', 'quilt', 'linen', 'leather')  # the order of the layers in crowd.ts
SPAN = dict(mail=96, lamellar=208, scale=80, bands=150, linen=24, leather=60, quilt=160)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); hexa = lambda h: lin(np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.)
def pack(name):
    d = json.load(open(f'{M.OUT}/{name}.json')); raw = gzip.decompress(base64.b64decode(d['data'])); T = dict(u8='u1', i8='i1', u16='<u2', i16='<i2', u32='<u4', f32='<f4'); return d['meta'], lambda r: np.frombuffer(raw, T[r[0]], r[2], r[1])
_p = {}; WORN = set()
def piece(name, key='mesh'):
    if name in _p: return _p[name]
    m, g = pack(name); m = m[key]; s = lambda k, lo, hi, n: np.array(lo) + g(m[k]).reshape(-1, n) / 65535. * (np.array(hi) - np.array(lo)); v = s('pos', m['lo'], m['hi'], 3); n = g(m['nrm']).reshape(-1, 4)[:, :3] / 127.
    r = dict(v=v, n=n, uv=s('uv', m['uvlo'], m['uvhi'], 2), tile=s('tile', m['tlo'], m['thi'], 2) if 'tile' in m else None, f=g(m['idx']).reshape(-1, 3).astype(int), j=g(m['joints']).reshape(-1, 4) if 'joints' in m else None, w=g(m['weights']).reshape(-1, 4) / 255. if 'weights' in m else None); _p[name] = r; return r
def pic(name, uv, blur=4):
    # A picture's rows run down from the top; the layout of a body counts up from the bottom.
    f = f'{M.OUT}/{name}.webp'
    if not os.path.exists(f): return None
    im = Image.open(f).convert('RGB'); im = im.resize((im.width // blur, im.height // blur), Image.BOX); a = np.asarray(im) / 255.; H, W = a.shape[:2]; return a[np.clip(((1 - uv[:, 1]) * H).astype(int), 0, H - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1)]
def mean(name): return (np.asarray(Image.open(f'{M.OUT}/{name}.webp').convert('RGB').resize((32, 32), Image.BOX)) / 255.).reshape(-1, 3).mean(0)
def lip(v):
    """Where the moustache sits, running down past the corners of the mouth."""
    x = np.abs(v[:, 0]); y = v[:, 1] + .30 * np.clip(x - .012, 0, 1); return np.clip((.040 - x) / .008, 0, 1) * np.clip(1 - np.abs(y - 1.5865) / .0125, 0, 1) ** .5 * (v[:, 2] < -.07)
def bare(v):
    """No hair on the lips."""
    return 1 - (v[:, 2] < -.06) * np.clip(1.6 - 1.6 * np.hypot(v[:, 0] / .031, (v[:, 1] - 1.567) / .0125) ** 2, 0, 1)
def thick(uv):
    """How thickly hair grows at each point: the strands of the hair picture run together."""
    h = np.clip(pic('man_h', uv, 32) * np.array([3.2, 2.4, 2.4]), 0, 1); return h * h * (3 - 2 * h)
def look(name, p, o, tint):
    """Colour, metal and roughness at every point of a piece."""
    ao = pic(name + '_n', p['uv']); ao = np.ones(len(p['v'])) if ao is None else ao[:, 2]
    if o:
        c = lin(mean(f"t_{o['tile']}_c")) * hexa(o.get('tint', 0xffffff)); 
        if o.get('pattern'): t = mean(o['pattern']); a, b, d = hexa(o['tint']), hexa(o['tint2']), hexa(o['tint3']); c = lin(mean(f"t_{o['tile']}_c")) * ((a * (1 - t[0]) + b * t[0]) * (1 - t[1]) + d * t[1])
        iron = o['tile'] in IRON; mr = mean(f"t_{o['tile']}_m") if iron else (0, o.get('rough', .85)); C = np.repeat(c[None], len(ao), 0); me = np.full(len(ao), mr[0]); ro = np.full(len(ao), mr[1] * (o.get('rough', 1) if iron else 1))
    else:
        C = lin(pic(name + '_c', p['uv'], 8)) * hexa(tint); mm = pic(name + '_m', p['uv'], 8); me, ro = (mm[:, 0], mm[:, 1]) if mm is not None else (np.zeros(len(ao)), np.full(len(ao), .6))
    if name == 'man':  # brows, lashes and what grows on chin and skull
        hm = thick(p['uv']); hm[:, 1] = np.maximum(hm[:, 1] * bare(p['v']), lip(p['v']) * (.97 if 'beard' in WORN else 2.6)); grown = np.maximum.reduce([hm[:, 0] * .92, hm[:, 1] * (.97 if 'beard' in WORN else .3), hm[:, 2] * (.95 if 'hair' in WORN else .5)]); C = C * (1 - grown)[:, None] + hexa(0x2e2017) * grown[:, None]
    return C * (.45 + .55 * ao)[:, None], me, ro
def shed(p, over):
    """Drop what the outer layers hide."""
    if not over: return p['f']
    v = np.concatenate([q['v'] for q in over]); o = np.cumsum([0] + [len(q['v']) for q in over]); f = np.concatenate([q['f'] + k for q, k in zip(over, o)]); T = BVHTree.FromPolygons(v.tolist(), f.tolist()); hid = np.zeros(len(p['v']), bool)
    for i, (a, n) in enumerate(zip(p['v'], p['n'])):
        h = T.ray_cast(Vector(a - n * .004), Vector(n), .014 if a[1] > 1.47 and abs(a[0]) < .15 else .05); hid[i] = h[0] is not None and Vector(n).dot(h[1]) > -.2
    return p['f'][~hid[p['f']].all(1)]
def leaves(p):
    """Which island of the skin picture each point belongs to."""
    n = len(p['v']); e = np.concatenate([p['f'][:, :2], p['f'][:, 1:]]); return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]
def onpaint(p, v, f):
    """Give a thinned painted thing its picture back: every triangle stays on one island, so front and back never smear together."""
    isl = leaves(p); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12; big = .08; T = cKDTree(np.concatenate([p['v'], p['n'] * big], 1))
    pick = np.stack([isl[T.query(np.concatenate([v[f].mean(1) * .7 + v[f[:, k]] * .3, fn * big], 1))[1]] for k in range(3)], 1); own = np.array([np.bincount(r).argmax() for r in pick]); trees = {i: np.flatnonzero(isl == i) for i in np.unique(own)}; kd = {i: cKDTree(p['v'][q]) for i, q in trees.items()}
    seen, V, near, F = {}, [], [], []
    for t, i in zip(f, own):
        r = []
        for q in t:
            if (q, i) not in seen: seen[q, i] = len(V); V.append(v[q]); near.append(trees[i][kd[i].query(v[q])[1]])
            r.append(seen[q, i])
        F.append(r)
    return np.array(V), np.array(F), np.array(near)
def thin(p, f, n, lean=.012):
    used, g = np.unique(f, return_inverse=True); v = p['v'][used]; k = np.round(v, 5); _, a, b = np.unique(k, axis=0, return_index=True, return_inverse=True); F = b.ravel()[g.ravel()].reshape(-1, 3); F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; F = F[np.unique(np.sort(F, 1), axis=0, return_index=True)[1]]; v2, f2 = M.decimate(v[a], F, max(12, n)) if len(F) > n else (v[a], F)
    q = f2[(f2[:, 0] != f2[:, 1]) & (f2[:, 1] != f2[:, 2]) & (f2[:, 0] != f2[:, 2])]; fn = np.cross(v2[q[:, 1]] - v2[q[:, 0]], v2[q[:, 2]] - v2[q[:, 0]]); vn = np.zeros_like(v2); [np.add.at(vn, q[:, k], fn) for k in range(3)]; vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12  # the outside takes its look from the outside, not from a lining a hair's breadth away
    _, near = cKDTree(np.concatenate([p['v'][used], p['n'][used] * lean], 1)).query(np.concatenate([v2, vn * lean], 1)); return v2, q, used[near]
SHARE = dict(man=.24, trousers=.09, boots=.09, tunic=.15, quilted=.14, mail=.14, cuirass=.12, shoulders=.06, vambraces=.05, greaves=.05, longcoat=.18, aventail=.06, neckmail=.06, helm=.09, hair=.06, beard=.04, turban=.08, mask=.06, belt=.03, belt_war=.05, scabbard=.03)
HEAD = 1500
CAP = dict(sword=130, spathion=130, spear=110, mace=130, axe=130, lance=90, bow=120, shield=190, scutum=190, dagger=60)
def whiskers(p, v, near, rng):
    """A beard and brows that stand off the face, grown out of the skin where the hair map says so: long at the chin, short on the cheek, in locks."""
    hm = thick(p['uv'])[near]; g = hm[:, 1] * bare(p['v'][near]) if 'beard' in WORN else np.zeros(len(v)); n = p['n'][near]; low = np.clip((1.605 - v[:, 1]) / .07, 0, 1) * np.clip((-.02 - v[:, 2]) / .05, 0, 1); lock = .72 + .56 * np.abs(np.sin(v[:, 0] * 210 + np.sin(v[:, 1] * 60) * 1.5))
    d = n * (g * (.007 + .013 * low) * lock + (lip(v) * .0065 if 'beard' in WORN else 0))[:, None]; d[:, 1] -= g * low * .016 * lock; d += p['n'][near] * (np.clip(hm[:, 0], 0, 1) * .0018)[:, None]; return v + d, g * lock
def make(k, bones, tris):
    WORN.clear(); WORN.update(q['id'] for q in k['pieces'])
    ps = [dict(piece('man', 'body'), id='man', name='man', o=None, tint=k['skin'])] + [dict(piece('g_' + q['id']), id=q['id'], name='g_' + q['id'], o=q.get('look'), tint=q.get('tint', 0xffffff)) for q in k['pieces']]
    over = [np.abs(q['v'][:, 0]).max() for q in ps if q['id'] in ('mail', 'quilted')]; cuff = min(over) - .02 if over else 9; knee = .34 if any(q['id'] == 'greaves' for q in ps) else .50  # as far as the coat above reaches; past it the sleeve lies free
    for p in ps:  # what is worn underneath draws in
        t = .028 if p['id'] == 'trousers' else .012 if p['id'] == 'tunic' and any(q['id'] in ('mail', 'quilted') for q in ps) else 0
        if t: p['v'] = p['v'] - p['n'] * t * np.clip((p['v'][:, 1:2] - knee) / .12, 0, 1) * np.clip((cuff - np.abs(p['v'][:, :1])) / .05, 0, 1)
    ids = [p['id'] for p in ps]; share = [SHARE.get(i.split('_')[0] if i.startswith('helm') else i, .05) for i in ids]; tot = sum(share); V, F, N, C, X, J, W, UV, K = [], [], [], [], [], [], [], [], []; at = 0
    fing = {i: bones.index('hand' + b[-1]) for i, b in enumerate(bones) if b[:-2] in ('index', 'middle', 'ring', 'little', 'thumb')}; remap = np.arange(len(bones)); remap[list(fing)] = list(fing.values()); few = bones.index('jaw'); remap[few:] = bones.index('head')  # faces stay still in a crowd; the bones after the last of the body are the two hands' weapons
    def add(v, f, n, c, me, ro, j, w, uv=None, kind=0): nonlocal at; K.append(np.full(len(v), kind)); UV.append(np.full((len(v), 2), -1.) if uv is None else uv); V.append(v); F.append(f + at); N.append(n); C.append(c); X.append(np.stack([me, ro], 1)); J.append(j); W.append(w); at += len(v)
    for i, p in enumerate(ps):
        f = shed(p, [q for q in ps[i + 1:] if q['id'] not in ('belt', 'belt_war', 'scabbard', 'hair', 'beard')]) if tris > 1000 or p['id'] in ('man', 'tunic', 'trousers', 'mail') else p['f']
        if tris < 1000 and p['id'] in ('belt', 'belt_war', 'scabbard', 'neckmail'): continue
        if p['id'].startswith('helm'):  # the lining of a helmet is never seen, and thinned down it comes through the plates
            m = p['v'][f].mean(1) - [0, 1.66, 0]; f = f[~(((p['n'][f].mean(1) * m).sum(1) < 0) & (m[:, 1] > .05) & (np.hypot(m[:, 0], m[:, 2]) > .03))]
        if not len(f): continue
        if tris > 1000 and p['id'] == 'beard': continue
        c, me, ro = look(p['name'], p, p['o'], p['tint'])
        if tris > 1000 and p['id'] == 'man':  # the head is what one looks at: it keeps its own share, whatever else he wears
            q = p['v'][f].mean(1); up = (q[:, 1] > 1.455) & (np.abs(q[:, 0]) < .15); jo = remap[p['j']].astype(int)
            for part, n in ((f[up], HEAD), (f[~up], int(tris * share[i] / tot))):
                if not len(part): continue
                v, g, near = thin(p, part, n, .002); cc = c[near].copy(); r2 = ro[near].copy()
                if n == HEAD: v, hair = whiskers(p, v, near, None); cc *= (1 + .55 * (hair - .8) * (hair > .3))[:, None]; r2 = np.where(hair > .4, .72, r2)
                add(v, g, p['n'][near], cc, me[near], r2, jo[near], p['w'][near])
            continue
        v, f, near = thin(p, f, max(int(tris * share[i] / tot), 0 if tris < 1000 else 2700 if p['id'] == 'helm_persian' else 1500 if p['id'].startswith('helm') else 750 if p['id'] in ('hair', 'turban', 'mask') else 0)); o = p['o']; kind = WEAVE.index('lamellar' if o['tile'] == 'scale' else o['tile']) + 1 if o and p['tile'] is not None and tris > 1000 else 0
        if kind: v, f, near = onpaint(p, v, f)
        j = remap[p['j'][near]].astype(int); add(v, f, p['n'][near], c[near], me[near], ro[near], j, p['w'][near], p['tile'][near] * [1, -1] * 1000 / SPAN[o['tile']] / o.get('scale', 1) if kind else None, kind)
    if tris > 1000:  # eyes, set in open lids
        import face; r, u = face.BALL if np.isscalar(face.BALL) else .0118, np.linspace(0, 2 * np.pi, 9)[:-1]
        for s in (-1, 1):
            e = np.array(face.EYE) * [s, 1, 1]; v = [e + [0, 0, -r * 1.02]]; n = [[0, 0, -1]]; c = [hexa(0x120804)]
            for q, col in ((.30, 0x1a0c06), (.44, 0x3a1c0c), (.50, 0xb8aa9c), (1.0, 0xc8bcae)):
                for a in u: d = np.array([np.cos(a) * q, np.sin(a) * q, -np.sqrt(max(0, 1 - q * q))]); v.append(e + d * r); n.append(d); c.append(hexa(col))
            f = [[0, 1 + (i + 1) % 8, 1 + i] for i in range(8)] + [t for b in range(3) for i in range(8) for t in ([1 + b * 8 + i, 1 + b * 8 + (i + 1) % 8, 1 + (b + 1) * 8 + i], [1 + b * 8 + (i + 1) % 8, 1 + (b + 1) * 8 + (i + 1) % 8, 1 + (b + 1) * 8 + i])]; m = len(v); j = np.zeros((m, 4), int); j[:, 0] = bones.index('head'); w = np.zeros((m, 4)); w[:, 0] = 1; add(np.array(v), np.array(f), np.array(n), np.array(c), np.zeros(m), np.full(m, .15), j, w)
    for b, wid in enumerate([k['weapon'], k.get('shield')]):
        if not wid: continue
        p = piece('w_' + wid); c, me, ro = look('w_' + wid, p, None, 0xffffff); v, f, near = thin(p, p['f'], CAP[wid] if tris > 1000 else CAP[wid] // 3)
        if b: v, f, near = onpaint(p, v, f)
        n = len(v); j = np.zeros((n, 4), int); j[:, 0] = few + b; w = np.zeros((n, 4)); w[:, 0] = 1; add(v, f, p['n'][near], c[near], me[near], ro[near], j, w, p['uv'][near] if b else None)
    return [np.concatenate(a) for a in (V, F, N, C, X, J, W, UV, K)]
def store(P, a):
    v, f, n, c, x, j, w, uv, k = a; t = k > 0; uv = uv.copy(); span = 1.;
    if t.any(): uv[t] -= np.floor(uv[t].min(0)); span = float(np.ceil(uv[t].max())); uv[t] = uv[t] / span * 2 - 1
    lo, hi = v.min(0), v.max(0); w = np.round(w * 255).astype(int); w[:, 0] += 255 - w.sum(1); s = lambda q: np.round(np.clip(M.to_srgb(q), 0, 1) * 255).astype('u1')
    return dict(span=span, lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), count=len(v), tris=len(f), pos=P.array(M.q16(v, lo, hi)), nrm=P.array(np.round(np.concatenate([n * 127, k[:, None]], 1)).astype('i1')), col=P.array(s(c)), mat=P.array(np.round(np.clip(x, 0, 1) * 255).astype('u1')), idx=P.array(f.astype('<u2').ravel()), uv=P.array(np.round((uv + 1) / 2 * 65535).astype('<u2')), joints=P.array(j.astype('u1')), weights=P.array(w.astype('u1')))
if __name__ == '__main__':
    bones = pack('man')[0]['bones']; want = sys.argv[1:]
    for k in json.load(open(f'{HERE}/kinds.json')):
        if want and k['id'] not in want: continue
        P = M.Pack(); sh = k.get('shield'); P.meta['shield'] = sh and (f"{sh}_{k['board']}" if k.get('board') and os.path.exists(f"{M.OUT}/w_{sh}_{k['board']}_c.webp") else sh); P.meta['lods'] = [store(P, make(k, bones, t)) for t in (3600, 620)]; print(k['id'], [l['tris'] for l in P.meta['lods']], P.save('c_' + k['id']) // 1024, 'KB', flush=True)
