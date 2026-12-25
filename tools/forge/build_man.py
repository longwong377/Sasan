"""Builds the body: public/assets/man.json and its pictures man_c, man_n, man_o, man_h."""
import sys, time
import numpy as np
from sdf import Clay
import man, face, mesh as M, rigging as R, skinpaint
from frame import UA, HD, TH, FT, S, W
from noise import step
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)

def half():
    X, Y, Z = face.grid(); c = Clay(X, Y, Z); man.flesh(c); return c
def low(c, tris):
    v, f = c.mesh(); say('high', len(f)); x, y, z = v.T; arm = (v - W) @ HD.R; keep = np.full(len(v), .07)
    front = step(1.530, 1.548, y) * step(-.030, -.060, z) * step(1.705, 1.690, y); keep = np.maximum(keep, .22 * step(1.50, 1.54, y) + .32 * front); keep = np.maximum(keep, .40 * step(.060, .015, arm[:, 1]) * (x > .45) + .06 * step(-.06, -.08, arm[:, 1]) * (x > .45))
    keep = np.maximum(keep, .97 * step(.0225, .0165, np.linalg.norm(v - face.EYE, axis=1))); keep = np.maximum(keep, .94 * np.exp(-(((v - [.012, 1.5785, -.088]) / [.022, .012, .022]) ** 2).sum(1) ** 1.5)); keep = np.maximum(keep, .84 * np.exp(-(((v - [.009, 1.612, -.102]) / [.015, .013, .020]) ** 2).sum(1) ** 1.5)); keep = np.maximum(keep, .58 * (x > .0755) * step(1.610, 1.616, y) * step(1.682, 1.677, y) * step(-.008, -.002, z) * step(.042, .036, z))
    keep = np.maximum(keep, .80 * np.exp(-(((v - [.006, 1.5970, -.100]) / [.014, .012, .020]) ** 2).sum(1) ** 1.5)); keep = np.maximum(keep, .80 * np.exp(-(((v - [.006, 1.5610, -.092]) / [.020, .011, .020]) ** 2).sum(1) ** 1.5))
    v, f = M.decimate(v, f, tris, keep); from shell import snap_mid; v, f = snap_mid(v, f, .002); say('low', len(f)); return v, f
def backs(p, n):
    """Which way the skin of a hand looks: over 0 toward the back of the finger or hand it belongs to."""
    o = n[:, 0].copy(); best = np.full(len(p), .0125)
    for q in man.FINGERS:
        j = man.finger(q)
        for a, b in zip(j[:-1], j[1:]): d = (b - a) / np.linalg.norm(b - a); t = np.clip((p - a) @ d, 0, np.linalg.norm(b - a)); r = np.linalg.norm(p - a - t[:, None] * d, axis=1); k = r < best; o = np.where(k, n @ np.array([-d[1], d[0], 0]), o); best = np.where(k, r, best)
    d = man.THUMB[3] - man.THUMB[1]; L = np.linalg.norm(d); d = d / L; t = np.clip((p - man.THUMB[1]) @ d, 0, L); r = np.linalg.norm(p - man.THUMB[1] - t[:, None] * d, axis=1); return np.where((r < .014) & (t > 0), n @ np.array([.45, 0, -.89]), o)
def label(v, f):
    c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); x, y, z = c.T
    ua = (c - S) @ UA.R; hd = (c - W) @ HD.R; nh = n @ HD.R; th = (c - TH(0, 0, 0)) @ TH.R; l = np.where(z < .002, 0, 1)                                            # trunk front, back
    head = (y - .35 * z > 1.515) & (x < .1); l = np.where(head, np.where((z < .022) & (y < 1.735), 2, 3), l)
    arm = ((x - .150) * .97 - (y - 1.335) * .243 > .012) & (np.hypot(ua[:, 0], ua[:, 2]) < .11); l = np.where(arm, np.where(ua[:, 2] < 0, 4, 5), l); hand = arm & (hd[:, 1] < .012); l = np.where(hand, np.where(backs(hd, nh) > 0, 6, 7), l)
    leg = (th[:, 1] < -.075) & (y < .86); l = np.where(leg, np.where(th[:, 2] < 0, 8, 9), l); ft = (y < .10) & leg; l = np.where(ft, np.where(n[:, 1] > -.5, 10, 11), l)
    side = np.interp(y, [1.603, 1.6075, 1.611, 1.618, 1.6245, 1.632, 1.645, 1.655], [.0125, .0168, .0186, .0186, .0165, .0150, .0128, .0100]); l = np.where((l == 2) & (x < side) & (y > 1.6055) & (y < 1.655) & (z < -.0885) & ~((y < 1.609) & (z > -.0965) & (x < .010)), 14, l)          # nose, cut along the crease of its wing
    l = np.where((l == 2) & (y < np.interp(z, [-.092, -.060, -.030, 0, .022], [1.530, 1.533, 1.543, 1.558, 1.576])), 15, l); l = np.where((l < 4) & (x > .0768) & (y > 1.611) & (y < 1.681) & (z > -.006) & (z < .040), 16, l)      # throat, ear
    m, _ = face.lips(x); up, dn = face.border(x); l = np.where((l == 2) & (y < m) & (y > m - dn - .0012) & (x < .0275) & (z < -.068), 17, l); l = np.where((l == 2) & (y >= m) & (y < m + up + .0006) & (x < .0275) & (z < -.068), 18, l)          # lips lie flat only by themselves
    d = c - face.EYE; r = np.linalg.norm(d, axis=1); l = np.where((r < face.BALL + .0016) & ((n * d).sum(1) < -.55 * r), 12, l); e = np.array([x / .0225, (y - 1.5790) / .0130, (z + .0660) / .0195]); q = np.sqrt((e ** 2).sum(0)); back = np.stack([x / .0225 ** 2, (y - 1.5790) / .0130 ** 2, (z + .0660) / .0195 ** 2], 1); back /= np.maximum(np.linalg.norm(back, axis=1, keepdims=True), 1e-9); return np.where((q < 1.12) & ((n * back).sum(1) < -.3), 13, l)
DENSE = {2: 6.0, 14: 6.0, 17: 6.0, 18: 6.0, 15: 2.6, 16: 3.6, 3: 2.0, 12: 1.0, 13: 1.0, 6: 3.9, 7: 3.6, 11: .6, 0: .8, 1: .7, 4: 1.2, 5: 1.2, 8: .55, 9: .55, 10: 1.0}      # texels per millimetre, more or less: a man is looked at in the face and at the hands
def flat(v, f, label, density, slim=(6,), margin=.004):
    """Lay the skin flat. Face and back of the hand by least stretch, which never folds an island over itself; the rest by angles."""
    import bpy, bmesh
    o = M._obj(v, f); me = o.data; me.uv_layers.new(name='uv'); M._select(o); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    for e in bm.edges: l = [label[x.index] for x in e.link_faces]; e.seam = bool(len(l) < 2 or l[0] != l[1])
    bm.to_mesh(me); bm.free(); got = []
    def read(): uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); return uv.reshape(-1, 3, 2)
    for way in ('ANGLE_BASED', 'MINIMUM_STRETCH'): bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method=way, margin=.002); bpy.ops.object.mode_set(mode='OBJECT'); got.append(read())
    uv = np.where(np.isin(label, slim)[:, None, None], got[1], got[0]); area = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1) / 2; d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; flat_ = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) / 2
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; E = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); own = np.tile(np.arange(len(f)), 3); k = np.lexsort((E[:, 1], E[:, 0])); E, own = E[k], own[k]; q = np.nonzero((E[1:] == E[:-1]).all(1))[0]; A, B = own[q], own[q + 1]; same = label[A] == label[B]; isle = connected_components(coo_matrix((np.ones(same.sum()), (A[same], B[same])), (len(f), len(f))), False)[1]
    size = np.sqrt(np.bincount(isle, area) / np.maximum(np.bincount(isle, flat_), 1e-12)); uv = (uv * (size[isle] * np.array([density.get(int(x), 1.) for x in label]))[:, None, None]).astype(np.float32); me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=margin, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT'); uv = read().astype(float); bpy.data.objects.remove(o); return uv
def solid(v, f, uv):
    m = M.Mesh(v, f, uv); m.n[m.v[:, 0] == 0, 0] = 0; m.n /= np.linalg.norm(m.n, axis=1, keepdims=True); m.tangents(); return m
def smoothed(v, f, l, keep=(12, 13)):
    """No lone triangles: a face goes with the two neighbours that agree."""
    e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); own = np.tile(np.arange(len(f)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, own = e[o], own[o]; q = np.nonzero((e[1:] == e[:-1]).all(1))[0]; A, B = own[q], own[q + 1]; nb = [[] for _ in f]
    for a, b in zip(A, B): nb[a].append(b); nb[b].append(a)
    for _ in range(6):
        l0 = l.copy()
        for i, n in enumerate(nb):
            if l0[i] in keep: continue
            k = [l0[j] for j in n if l0[j] not in keep]
            if len(k) >= 2:
                for a in set(k):
                    if a != l0[i] and k.count(a) >= 2: l[i] = a
    return l
def bake(m, size, surface, name='man'):
    """Four pictures: _c colour, _n relief of a young man and shade, _o relief of an old man and how dull the skin is, _h where hair grows."""
    r, c, p, n, t, w = M.texels(m, size, size); s = surface(p, n); say('looked at', len(p), 'texels'); b = np.cross(n, t) * w[:, None]; on = np.zeros((size, size), bool); on[r, c] = True; kb = {}
    def put(a, q, tail, srgb=False): i = np.zeros((size, size, 3), np.float32); i[r, c] = M.to_srgb(a) if srgb else a; kb[tail] = M.save_image(name + tail, M.dilate(i, on), q) // 1024
    slope = lambda h, k: np.stack([(h * t).sum(1) * .5 + .5, (h * b).sum(1) * .5 + .5, k], 1)
    put(s['color'], 88, '_c', True); put(slope(s['normal'], s['ao']), 90, '_n'); put(slope(s['old'], s['rough']), 88, '_o'); put(s['mask'], 84, '_h'); return kb
if __name__ == '__main__':
    size = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
    c = half(); say('sculpted'); v, f = low(c, 11500); l = smoothed(v, f, label(v, f)); uv = flat(v, f, l, DENSE); say('laid flat'); m = solid(v, f, uv)
    kb = bake(m, size, skinpaint.surface(c)); say('painted', kb, 'KB'); g = m.mirrored(); j, w = R.top4(R.dense(g.v)); p = M.Pack(); p.meta['bones'] = R.BONES; p.meta['bind'] = [[list(np.round(a, 5)), [list(np.round(r, 6)) for r in B]] for a, B in R.bind()]; p.meta['body'] = p.mesh(g, j, w); v, f, uv, names = face.inside(); e = M.Mesh(v, f, uv[f]); ids = np.array([R.ID[k] for k in names])[e.src]; J = np.zeros((len(e.v), 4), int); J[:, 0] = ids; K = np.zeros((len(e.v), 4), int); K[:, 0] = 255; p.meta['inside'] = p.mesh(e, J, K); say('file', p.save('man') // 1024, 'KB', len(g.v), 'points', len(g.f), 'triangles')
