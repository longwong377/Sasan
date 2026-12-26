"""Soldiers for the crowd: a whole man with everything he wears melted into one light mesh, coloured point by point.
Usage: crowd.py [kind ...]; reads kinds.json (from tools/kinds.ts) and the finished pieces in public/assets."""
import re, base64, gzip, json, os, sys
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
        hm = thick(p['uv']); hm[:, 1] = 0 * hm[:, 1] if 'woman' in WORN else np.maximum(hm[:, 1] * bare(p['v']), lip(p['v']) * (.97 if 'beard' in WORN else 2.6)); grown = np.maximum.reduce([hm[:, 0] * .92, hm[:, 1] * (.97 if 'beard' in WORN else .3), hm[:, 2] * (.95 if 'hair' in WORN else .5)]); C = C * (1 - grown)[:, None] + hexa(0x2e2017) * grown[:, None]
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
SHARE = dict(man=.24, trousers=.09, boots=.09, tunic=.15, gown=.30, veil=.12, quilted=.14, mail=.14, cuirass=.12, shoulders=.06, vambraces=.05, greaves=.05, longcoat=.18, aventail=.06, neckmail=.06, helm=.09, hair=.06, beard=.04, turban=.08, mask=.06, belt=.03, belt_war=.05, scabbard=.03)
HEAD = 1500
CAP = dict(sword=130, spathion=130, spear=110, mace=130, axe=130, lance=90, bow=120, shield=190, scutum=190, dagger=60)
def whiskers(p, v, near, rng):
    """A beard and brows that stand off the face, grown out of the skin where the hair map says so: long at the chin, short on the cheek, in locks."""
    hm = thick(p['uv'])[near]; g = hm[:, 1] * bare(p['v'][near]) if 'beard' in WORN else np.zeros(len(v)); n = p['n'][near]; low = np.clip((1.605 - v[:, 1]) / .07, 0, 1) * np.clip((-.02 - v[:, 2]) / .05, 0, 1); lock = .72 + .56 * np.abs(np.sin(v[:, 0] * 210 + np.sin(v[:, 1] * 60) * 1.5))
    d = n * (g * (.007 + .013 * low) * lock + (lip(v) * .0065 if 'beard' in WORN else 0))[:, None]; d[:, 1] -= g * low * .016 * lock; d += p['n'][near] * (np.clip(hm[:, 0], 0, 1) * .0018)[:, None]; return v + d, g * lock
def make(k, bones, tris):
    WORN.clear(); WORN.update(q['id'] for q in k['pieces']); k.get('woman') and WORN.add('woman')
    ps = [dict(piece('man', 'body'), id='man', name='man', o=None, tint=k['skin'])] + [dict(piece('g_' + (q.get('cut') or q['id'])), id=q.get('cut') or q['id'], name='g_' + (q.get('cut') or q['id']), o=q.get('look'), tint=q.get('tint', 0xffffff)) for q in k['pieces']]
    over = [np.abs(q['v'][:, 0]).max() for q in ps if q['id'] in ('mail', 'quilted')]; cuff = min(over) - .02 if over else 9; knee = .34 if any(q['id'] == 'greaves' for q in ps) else .50  # as far as the coat above reaches; past it the sleeve lies free
    for p in ps:  # what is worn underneath draws in
        t = .040 if p['id'] == 'trousers' else .012 if p['id'] == 'tunic' and any(q['id'] in ('mail', 'quilted') for q in ps) else 0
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
# ---- men seen from a few steps away: they wear the same painted skin, folds and iron as the fighters themselves (see crowd.ts)
CLOSE = dict(man=900, gown=2200, veil=1100, smock=1700, tunic=1100, quilted=1500, mail=1400, longcoat=1700, trousers=800, boots=800, cuirass=900, shoulders=320, vambraces=340, greaves=320, aventail=520, neckmail=320, turban=1100, mask=1000, belt=700, belt_war=760, scabbard=260, helm_persian=1300, helm_guard=1200, helm_roman=1300, helm_steppe=1000); FACE = 2600; HAND = 520
ARMS = dict(sword=260, spathion=260, spear=200, mace=300, axe=300, lance=160, bow=260, shield=1100, scutum=1100, dagger=120)
OVER = ('mail', 'quilted', 'longcoat', 'cuirass'); FOLK = dict(arab='arab', turk='steppe', hun='steppe', khazar='steppe', hillspear='hills', daylamite='hills', roman='roman', romansword='roman', bucellarius='roman')
MANES = dict(iran=['locks', 'crop', 'locks'], roman=['crop'] * 3, steppe=['plait', 'knot', 'plait'], arab=['locks', 'crop', 'locks'], hills=['locks', 'crop', 'locks']); BEARDS = dict(iran=['full', 'trim', 'tache'], roman=['trim', 'full', 'trim'], steppe=['long', 'tache', 'trim'], arab=['full', 'trim', 'full'], hills=['full', 'trim', 'full'])
def quat(axis, a): x = np.zeros(4); x[axis] = np.sin(a / 2); x[3] = np.cos(a / 2); return x
def rot(q):
    x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def closed(p, bones, bind, grip):
    """The hands of the model lie open. In the ranks they never move, so they are closed here for good: the same bends as Skeleton.arm in figure.ts."""
    at = {b: np.array(c) for b, (c, _) in zip(bones, bind)}; R = {b: np.array(r) for b, (_, r) in zip(bones, bind)}; T = {}
    for s, S, g in ((1, 'R', grip[0]), (-1, 'L', grip[1])):
        H = R['hand' + S]
        for names, bends, over in [([f + '0', f + '1', f + '2'], [-.12 + 1.06 * g, -.30 + 1.86 * g, -.22 + 1.32 * g], None) for f in ('index', 'middle', 'ring', 'little')] + [(['thumb0', 'thumb1'], [.05 + .42 * g, .50 * g], [-.42 * g, -.95 * g])]:
            p0, q, was = at['hand' + S], H.copy(), at['hand' + S]
            for i, b in enumerate(names):
                a = at[b + S]; p0 = p0 + q @ H.T @ (a - was); was = a; q = q @ rot(quat(2, -s * bends[i]))
                if over: q = q @ rot(quat(0, over[i]))
                T[bones.index(b + S)] = (p0, q @ R[b + S].T, a)
    return bend(p, T)
def bend(p, T):
    v, n = p['v'].copy(), p['n'].copy(); j, w = p['j'].astype(int), p['w']; mine = np.isin(j, list(T)).any(1); V, N = np.zeros_like(v), np.zeros_like(n)
    for k in range(4):
        for b in np.unique(j[mine, k]):
            q = mine & (j[:, k] == b); x, y = v[q], n[q]
            if b in T: p0, M_, a = T[b]; x = (x - a) @ M_.T + p0; y = y @ M_.T
            V[q] += x * w[q, k:k + 1]; N[q] += y * w[q, k:k + 1]
    v[mine] = V[mine] / w[mine].sum(1, keepdims=True); n[mine] = N[mine] / (np.linalg.norm(N[mine], axis=1, keepdims=True) + 1e-9); return dict(p, v=v, n=n)
MIENS = (dict(frown=.95, squint=.7, brow=-.35, up=-.35, cheek=.3, shut=.10), dict(frown=.45, squint=.35, brow=.1, up=-.2, shut=.16, pain=.35), dict(frown=.7, squint=1., brow=-.2, up=-.1, cheek=.5, shut=.06, wide=.3, sneer=.35))
def mien(p, bones, bind, m):
    """The look each of them keeps: the same movements as pose() in faces.ts."""
    g = lambda k: m.get(k, 0.); at = {b: np.array(c) for b, (c, _) in zip(bones, bind)}; T = {}
    def put(b, x, y, z, rx=0, rz=0): T[bones.index(b)] = (at[b] + [x, y, z], rot(quat(0, rx)) @ rot(quat(2, rz)), at[b])
    put('jaw', 0, 0, 0, .034); put('lipU', 0, .0040 * g('sneer'), -.0006 * g('sneer')); put('frown', 0, -.0046 * g('frown') + .0020 * g('pain'), -.0024 * g('frown'))
    for s, S in ((1, 'R'), (-1, 'L')):
        put('corn' + S, s * .0052 * g('wide'), .0054 * g('up'), .0040 * g('wide')); put('cheek' + S, s * .001 * g('cheek'), .0042 * g('cheek'), -.0018 * g('cheek')); put('brow' + S, -s * .0026 * g('frown'), .0060 * g('brow') - .0046 * g('frown') * (1 - g('pain')), -.0014 * g('frown'), 0, -s * .27 * (g('pain') - .6 * g('frown') * (1 - g('pain'))))
        put('lid' + S, 0, 0, .0002, -.80 * g('shut') - .20 * g('squint') * (1 - g('shut'))); put('low' + S, 0, 0, .0002, .12 * g('shut') + .20 * g('squint'))
    return bend(p, T)
def repaint(p, v, f):
    """Like onpaint, but every point takes its place in the picture from between the old points, not from the nearest."""
    isl = leaves(p); V, F, near = onpaint(p, v, f); uv = p['uv'][near].copy(); tl = p['tile'][near].copy() if p['tile'] is not None else None; own = isl[near]; of = isl[p['f'][:, 0]]
    for i in np.unique(own):
        q = np.flatnonzero(own == i); t = p['f'][of == i]; 
        if len(t) < 2: continue
        ids, g = np.unique(t, return_inverse=True); g = g.reshape(-1, 3); T = BVHTree.FromPolygons(p['v'][ids].tolist(), g.tolist())
        for k in q:
            c, _, h, _ = T.find_nearest(Vector(V[k]))
            if h is None: continue
            a, b, d = p['v'][t[h]]; e0, e1, e2 = b - a, d - a, np.array(c) - a; d00, d01, d11, d20, d21 = e0 @ e0, e0 @ e1, e1 @ e1, e2 @ e0, e2 @ e1; D = d00 * d11 - d01 * d01
            if D < 1e-16: continue
            y = (d11 * d20 - d01 * d21) / D; z = (d00 * d21 - d01 * d20) / D; l = np.clip([1 - y - z, y, z], 0, 1); l /= l.sum(); uv[k] = l @ p['uv'][t[h]]
            if tl is not None: tl[k] = l @ p['tile'][t[h]]
    return unsmear(p, isl, V, F, near, uv, tl)
def unsmear(p, isl, V, F, near, uv, tl):
    """Where a piece goes round and meets itself, a triangle must take all three corners from its own side of the join, or the picture is drawn out across it."""
    F = F.copy(); iron = p.get('id', '').startswith('helm'); of = isl[p['f'][:, 0]]; O = p['f']; e = np.linalg.norm(p['v'][O[:, 0]] - p['v'][O[:, 1]], axis=1); dens = np.median(np.linalg.norm(p['uv'][O[:, 0]] - p['uv'][O[:, 1]], axis=1)[e > 1e-6] / e[e > 1e-6])
    def hit(T, t, x):
        c, _, h, _ = T.find_nearest(Vector(x)); a, b, d = p['v'][t[h]]; e0, e1, e2 = b - a, d - a, np.array(c) - a; d00, d01, d11, d20, d21 = e0 @ e0, e0 @ e1, e1 @ e1, e2 @ e0, e2 @ e1; D = d00 * d11 - d01 * d01
        if D < 1e-16: return np.array([1., 0, 0]), t[h]
        y = (d11 * d20 - d01 * d21) / D; z = (d00 * d21 - d01 * d20) / D; l = np.clip([1 - y - z, y, z], 0, 1); return l / l.sum(), t[h]
    new = [[], [], [], []]; n0 = len(V); fixed = 0; more = []; side = isl[near[F[:, 0]]]
    trees = {}; tree = lambda t: BVHTree.FromPolygons(p['v'][t.ravel()].tolist(), np.arange(t.size).reshape(-1, 3).tolist())
    for i in np.unique(isl): t = O[of == i]; trees[i] = (tree(t), t, p['uv'][t].mean(1), np.cross(p['v'][t[:, 1]] - p['v'][t[:, 0]], p['v'][t[:, 2]] - p['v'][t[:, 0]]))
    def whose(x, n, i):
        """On which island a small triangle lies: the nearest that faces the same way."""
        best, d0 = i, (trees[i][0].find_nearest(Vector(x))[3] or 0) - .0004
        for q, (T, t, _, fn) in trees.items():
            _, _, h, d = T.find_nearest(Vector(x), .02)
            if h is not None and d < d0 and fn[h] @ n > .5 * np.linalg.norm(fn[h]) * np.linalg.norm(n): best, d0 = q, d
        return best
    alone = np.array([trees[isl[near[k]]][0].find_nearest(Vector(V[k]))[3] or 0 for k in range(len(V))]); any_ = tree(O); alone = alone - np.array([any_.find_nearest(Vector(x))[3] or 0 for x in V]) > .0015
    for i in np.unique(isl[near]):
        fs = np.flatnonzero(side == i); P3, U3 = V[F[fs]], uv[F[fs]]; long = np.max([np.linalg.norm(U3[:, a] - U3[:, b], axis=1) - np.maximum(.03, 3.5 * dens * np.linalg.norm(P3[:, a] - P3[:, b], axis=1)) for a, b in ((0, 1), (1, 2), (2, 0))], axis=0); bad = fs[(long > 0) | (iron & alone[F[fs]].any(1))]
        if not len(bad): continue
        kds = {}
        for k in bad:
            todo = [(V[F[k]].copy(), 0)]; done = []; fixed += 1
            while todo:
                X, deep = todo.pop(); I = whose(X.mean(0), np.cross(X[1] - X[0], X[2] - X[0]), i) if iron else i; T, t, mid, _ = trees[I]; l, h = hit(T, t, X.mean(0)); u = l @ p['uv'][h]; r = max(.02, 2.5 * dens * np.linalg.norm(X - X.mean(0), axis=1).max()); t2 = t[np.linalg.norm(mid - u, axis=1) < r]
                if not len(t2): t2 = h[None]
                T2 = tree(t2); at_ = [hit(T2, t2, x) for x in X]; miss = max(np.linalg.norm(l @ p['v'][h] - x) for (l, h), x in zip(at_, X))
                if iron and miss > .0025 and deep < 2 and len(F) > 900: a, b, c = X; d, e, g = (a + b) / 2, (b + c) / 2, (c + a) / 2; todo += [(np.array(q), deep + 1) for q in ((a, d, g), (d, b, e), (g, e, c), (d, e, g))]; continue
                done.append((X, at_, I))
            for m, (X, at_, I) in enumerate(done):
                if I not in kds: q = np.flatnonzero(isl == I); kds[I] = (q, cKDTree(p['v'][q]))
                tri = []; pts, kd = kds[I]
                for x, (l, h) in zip(X, at_): new[0].append(x); new[1].append(pts[kd.query(x)[1]]); new[2].append(l @ p['uv'][h]); new[3].append(l @ p['tile'][h] if tl is not None else [0, 0]); tri.append(n0 + len(new[0]) - 1)
                if m: more.append(tri)
                else: F[k] = tri
    if new[0]: V = np.concatenate([V, new[0]]); near = np.concatenate([near, np.array(new[1], near.dtype)]); uv = np.concatenate([uv, new[2]]); tl = np.concatenate([tl, new[3]]) if tl is not None else None
    if more: F = np.concatenate([F, np.array(more)])
    if fixed: print('   ', p.get('id', 'arms'), 'joins mended:', fixed, flush=True)
    return V, F, near, uv, tl
def rich(k, bones, bind, close):
    """One mesh and a list of what it is made of; nothing is coloured here."""
    WORN.clear(); WORN.update(q['id'] for q in k['pieces']); k.get('woman') and WORN.add('woman'); base, _, way = k['id'].partition('_'); way = int(way or 0); folk = next((FOLK[q] for q in FOLK if base.startswith(q)), 'iran'); bare_ = not any(q['id'] in OVER for q in k['pieces'])
    body = closed(mien(piece('man', 'body'), bones, bind, MIENS[way % 3]), bones, bind, (1., 1. if k.get('shield') or k['weapon'] in ('lance', 'bow') else .35)); ps = [dict(body, id='man', name='man', o=None, tint=k['skin'])]
    for q in k['pieces']:
        if q['id'] in ('hair', 'beard'): continue
        i = q.get('cut') or ('smock' if q['id'] == 'tunic' and bare_ else q['id']); ps.append(dict(piece('g_' + i), id=i, name='g_' + i, o=q.get('look'), tint=q.get('tint', 0xffffff)))
    over = [np.abs(q['v'][:, 0]).max() for q in ps if q['id'] in ('mail', 'quilted')]; cuff = min(over) - .02 if over else 9; knee = .34 if any(q['id'] == 'greaves' for q in ps) else .50
    rides = re.match('savar|rebelrider|bucellarius|arabrider|turk|nakharar|hunlancer|khazar$|khazar_', k['id']) is not None
    for p in ps:
        t = (.012 if rides else .040) if p['id'] == 'trousers' else .012 if p['id'] == 'tunic' and over else 0
        if t: p['v'] = p['v'] - p['n'] * t * np.clip((p['v'][:, 1:2] - knee) / .12, 0, 1) * np.clip((cuff - np.abs(p['v'][:, :1])) / .05, 0, 1)
        if p['id'] in ('gown', 'smock', 'tunic', 'mail', 'quilted', 'longcoat', 'hem'):   # a skirt in the ranks is not simulated: it stands off a little, so that a bent knee stays under it
            lowly = np.clip((.98 - p['v'][:, 1:2]) / .28, 0, 1) * np.clip((.30 - np.abs(p['v'][:, :1])) / .05, 0, 1); p['v'] = p['v'] + p['n'] * np.array([1, 0, 1.]) * .036 * lowly
        if p['id'] == 'boots': p['v'] = p['v'] - p['n'] * .017 * np.clip((p['v'][:, 1:2] - .335) / .05, 0, 1)
    fing = {i: bones.index('hand' + b[-1]) for i, b in enumerate(bones) if b[:-2] in ('index', 'middle', 'ring', 'little', 'thumb')}; remap = np.arange(len(bones)); remap[list(fing)] = list(fing.values()); few = bones.index('jaw'); remap[few:] = bones.index('head')
    A = [[] for _ in range(8)]; parts = []; at = 0
    def add(part, v, f, n, uv, tl, j, w):
        nonlocal at; m = len(v); o = np.argsort(-w, 1)[:, :2]; w2 = np.take_along_axis(w, o, 1); j2 = np.take_along_axis(j, o, 1); [a.append(x) for a, x in zip(A, (v, f + at, n, uv, np.zeros((m, 2)) if tl is None else tl, j2, w2[:, 0] / np.maximum(w2.sum(1), 1e-6), np.full(m, len(parts))))]; parts.append(part); at += m
    for i, p in enumerate(ps):
        o = p['o']; f = shed(p, [q for q in ps[i + 1:] if q['id'] not in ('belt', 'belt_war', 'scabbard') and not (rides and p['id'] == 'trousers' and q['id'] not in ('boots', 'greaves'))])   # seated, the thigh comes out from under the coat
        if p['id'].startswith('helm'): m = p['v'][f].mean(1) - [0, 1.66, 0]; f = f[~(((p['n'][f].mean(1) * m).sum(1) < 0) & (m[:, 1] > .05) & (np.hypot(m[:, 0], m[:, 2]) > .03))]
        if not len(f): continue
        if p['id'] == 'man':
            q = p['v'][f].mean(1); up = (q[:, 1] > 1.455) & (np.abs(q[:, 0]) < .15); jn = p['j'][f[:, 0]]; hr, hl = (np.array([remap[a] == bones.index('hand' + S) for a in range(len(bones))])[jn[:, 0].astype(int)] for S in 'RL'); rest = ~(up | hr | hl)
            cuts = [(f[up], FACE if close else 800), (f[hr], HAND if close else 150), (f[hl], HAND if close else 150), (f[rest], int((900 if close else 260) * max(.12, rest.sum() / len(p['f']) * 1.6)))]; part = dict(code=0, tint=hexa(k['skin']).round(4).tolist())
        else:
            n = CLOSE[p['id']] * (.35 + .65 * len(f) / len(p['f'])); cuts = [(f, int(n if close else n * .34))]
            if o: c = lin(mean(f"t_{o['tile']}_c")); g = lambda h: (c * hexa(h)).round(4).tolist(); iron = o['tile'] in IRON; mr = mean(f"t_{o['tile']}_m") if iron else (0, 0); part = dict(code=3 if iron else 2, layer=p['name'], weave=WEAVE.index('lamellar' if o['tile'] == 'scale' else o['tile']) + 1, per=1000 / SPAN[o['tile']] / o.get('scale', 1), tint=g(o.get('tint', 0xffffff)), rough=round(float(mr[1] * o.get('rough', 1) if iron else o.get('rough', .85)), 3), metal=round(float(mr[0]), 3), dirt=o.get('dirt', .5), **({'pattern': o['pattern'], 'span': o.get('patternScale', .24), 'tint2': g(o['tint2']), 'tint3': g(o['tint3'])} if o.get('pattern') else {}), **({'trim': g(o['trim'])} if o.get('trim') is not None and p['id'] in ('smock', 'tunic', 'quilted', 'longcoat') else {}))
            else: part = dict(code=1, layer=p['name'], tint=hexa(p['tint']).round(4).tolist())
        for part_f, n in cuts:
            if not len(part_f): continue
            v, g, near = thin(p, part_f, n, .002 if p['id'] == 'man' else .012); v, g, near, uv, tl = repaint(dict(p, f=part_f), v, g); add(part, v, g, p['n'][near], uv, tl, remap[p['j'][near]].astype(int), p['w'][near])
    import face; r, u = face.BALL if np.isscalar(face.BALL) else .0118, np.linspace(0, 2 * np.pi, 11 if close else 7)[:-1]; e_ = len(u)
    for s in (-1, 1):
        e = np.array(face.EYE) * [s, 1, 1]; v = [e + [0, 0, -r]]; n = [[0, 0, -1]]; uv = [[0, 0]]
        for q in (.5, 1.): [(v.append(e + (d := np.array([np.cos(a) * q, np.sin(a) * q, -np.sqrt(max(0, 1 - q * q))])) * r), n.append(d), uv.append([np.cos(a) * q, np.sin(a) * q])) for a in u]
        f = [[0, 1 + (i + 1) % e_, 1 + i] for i in range(e_)] + [t for i in range(e_) for t in ([1 + i, 1 + (i + 1) % e_, 1 + e_ + i], [1 + (i + 1) % e_, 1 + e_ + (i + 1) % e_, 1 + e_ + i])]; m = len(v); j = np.zeros((m, 4), int); j[:, 0] = bones.index('head'); w = np.zeros((m, 4)); w[:, 0] = 1; add(dict(code=5), np.array(v), np.array(f), np.array(n), np.array(uv) * .5 + .5, None, j, w)
    lids = any(q.startswith('helm') or q == 'turban' for q in WORN); shut = WORN & {'aventail', 'neckmail', 'mask'}; hair = [('g_' + MANES[folk][way % 3], 'mane')] if 'hair' in WORN else [('g_nape', 'nape')] if lids and not shut else []
    if 'beard' in WORN: hair.append(('g_' + BEARDS[folk][way % 3], 'beard'))
    for b, wid in enumerate([k['weapon'], k.get('shield')]):
        if not wid: continue
        if close: parts.append(dict(code=6 if b else 1, layer='w_' + wid, held=few + b)); continue  # up close, the game gives him the very thing the fighters carry
        p = piece('w_' + wid); v, f, near = thin(p, p['f'], ARMS[wid] if b else ARMS[wid] // 2); v, f, near, uv, _ = repaint(p, v, f); n = len(v); j = np.zeros((n, 4), int); j[:, 0] = few + b; w = np.zeros((n, 4)); w[:, 0] = 1; add(dict(code=6 if b else 1, layer='w_' + wid), v, f, p['n'][near], uv, None, j, w)
    return [np.concatenate(a) for a in A], parts, hair
def mount():
    """The horse of the ranks, from close by."""
    A = [[] for _ in range(8)]; parts = []; at = 0
    for name, n, code in (('h_body', 5600, 7), ('h_tack', 4600, 1)):
        p = piece(name); v, f, near = thin(p, p['f'], n, .002 if code == 7 else .012); v, f, near, uv, _ = repaint(p, v, f); j, w = p['j'][near].astype(int), p['w'][near]; m = len(v); o = np.argsort(-w, 1)[:, :2]; w = np.take_along_axis(w, o, 1); j = np.take_along_axis(j, o, 1)
        [a.append(x) for a, x in zip(A, (v, f + at, p['n'][near], uv, np.zeros((m, 2)), j, w[:, 0] / np.maximum(w.sum(1), 1e-6), np.full(m, len(parts))))]; parts.append(dict(code=code, layer=name)); at += m
    return [np.concatenate(a) for a in A], parts, [('h_mane', 'mane'), ('h_tail', 'nape')]
def keep(P, a, parts, hair):
    v, f, n, uv, tl, j, w, of = a; lo, hi = v.min(0), v.max(0); ul, uh, tlo, thi = uv.min(0), uv.max(0), tl.min(0), tl.max(0); r = lambda q: q.round(5).tolist()
    n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9); return dict(parts=parts, hair=hair,  # the hair itself is laid on by the game, from the fighters' own
         lo=r(lo), hi=r(hi), uvlo=r(ul), uvhi=r(uh), tlo=r(tlo), thi=r(thi), count=len(v), tris=len(f), pos=P.array(M.q16(v, lo, hi)), nrm=P.array(np.round(np.concatenate([n * 127, of[:, None]], 1)).astype('i1')), uv=P.array(M.q16(uv, ul, uh + 1e-9)), tile=P.array(M.q16(tl, tlo, thi + 1e-9)), joints=P.array(j.astype('u1')), weights=P.array(np.round(w * 255).astype('u1')), idx=P.array(f.astype('<u2').ravel()))
if __name__ == '__main__':
    bones, bind = pack('man')[0]['bones'], pack('man')[0]['bind']; want = sys.argv[1:]
    if not want or 'horse' in want: P = M.Pack(); P.meta['lods'] = [keep(P, *mount())]; print('horse', P.meta['lods'][0]['tris'], P.save('c_horse') // 1024, 'KB', flush=True)
    for k in json.load(open(f'{HERE}/kinds.json')):
        if want and k['id'] not in want: continue
        P = M.Pack(); sh = k.get('shield'); P.meta['shield'] = sh and (f"{sh}_{k['board']}" if k.get('board') and os.path.exists(f"{M.OUT}/w_{sh}_{k['board']}_c.webp") else sh); P.meta['lods'] = [keep(P, *rich(k, bones, bind, c)) for c in (True, False)] + [store(P, make(k, bones, 620))]; print(k['id'], [l['tris'] for l in P.meta['lods']], P.save('c_' + k['id']) // 1024, 'KB', flush=True)
