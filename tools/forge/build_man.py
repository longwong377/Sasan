"""Builds the body: public/assets/man.json, man_c.webp, man_n.webp."""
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
    v, f = c.mesh(); say('high', len(f)); x, y, z = v.T; arm = (v - W) @ HD.R; keep = np.full(len(v), .10)
    front = step(1.530, 1.548, y) * step(-.030, -.060, z) * step(1.705, 1.690, y); keep = np.maximum(keep, .28 * step(1.52, 1.56, y) + .30 * front); keep = np.maximum(keep, .30 * step(.01, -.03, arm[:, 1]) * (x > .45))
    keep = np.maximum(keep, .92 * step(.0205, .0165, np.linalg.norm(v - face.EYE, axis=1))); keep = np.maximum(keep, .90 * np.exp(-(((v - [.012, 1.5785, -.088]) / [.022, .012, .022]) ** 2).sum(1) ** 1.5)); keep = np.maximum(keep, .72 * np.exp(-(((v - [.008, 1.611, -.104]) / [.013, .012, .018]) ** 2).sum(1))); keep = np.maximum(keep, .50 * (x > .072) * step(1.61, 1.62, y) * step(1.685, 1.68, y))
    v, f = M.decimate(v, f, tris, keep); from shell import snap_mid; v, f = snap_mid(v, f, .002); say('low', len(f)); return v, f
def label(v, f):
    c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); x, y, z = c.T
    ua = (c - S) @ UA.R; hd = (c - W) @ HD.R; nh = n @ HD.R; th = (c - TH(0, 0, 0)) @ TH.R; l = np.where(z < .002, 0, 1)                                            # trunk front, back
    head = (y - .35 * z > 1.515) & (x < .1); l = np.where(head, np.where((z < .022) & (y < 1.735), 2, 3), l)
    arm = ((x - .150) * .97 - (y - 1.335) * .243 > .012) & (np.hypot(ua[:, 0], ua[:, 2]) < .11); l = np.where(arm, np.where(ua[:, 2] < 0, 4, 5), l); hand = arm & (hd[:, 1] < .012); l = np.where(hand, np.where(nh[:, 0] > 0, 6, 7), l)
    leg = (th[:, 1] < -.075) & (y < .86); l = np.where(leg, np.where(th[:, 2] < 0, 8, 9), l); ft = (y < .10) & leg; l = np.where(ft, np.where(n[:, 1] > -.5, 10, 11), l)
    l = np.where((l == 2) & (x < .0165 + .10 * np.maximum(1.645 - y, 0) * (y > 1.62)) & (y > 1.6045) & (y < 1.652) & (z < -.0895), 14, l); l = np.where((l == 2) & (x < .029) & (y < 1.5895) & (y > 1.5665) & (z < -.066), 15, l)
    d = c - face.EYE; r = np.linalg.norm(d, axis=1); l = np.where((r < face.BALL + .0016) & ((n * d).sum(1) < -.55 * r), 12, l); e = np.array([x / .0225, (y - 1.5790) / .0130, (z + .0660) / .0195]); q = np.sqrt((e ** 2).sum(0)); back = np.stack([x / .0225 ** 2, (y - 1.5790) / .0130 ** 2, (z + .0660) / .0195 ** 2], 1); back /= np.maximum(np.linalg.norm(back, axis=1, keepdims=True), 1e-9); return np.where((q < 1.12) & ((n * back).sum(1) < -.3), 13, l)
def solid(v, f, uv):
    m = M.Mesh(v, f, uv); m.n[m.v[:, 0] == 0, 0] = 0; m.n /= np.linalg.norm(m.n, axis=1, keepdims=True); m.tangents(); return m
if __name__ == '__main__':
    size = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
    c = half(); say('sculpted'); v, f = low(c, 10500); l = label(v, f); uv = M.unwrap(v, f, l, {2: 2.7, 14: 2.7, 15: 2.9, 3: 1.0, 12: .4, 13: .5, 6: 1.25, 7: 1.25, 11: .5, 0: .8, 1: .7, 4: .9, 5: .9, 8: .6, 9: .6, 10: .5}); say('laid flat'); m = solid(v, f, uv)
    b = M.bake(m, size, skinpaint.surface(c), 'man'); say('painted', b // 1024, 'KB'); g = m.mirrored(); j, w = R.top4(R.dense(g.v)); p = M.Pack(); p.meta['bones'] = R.BONES; p.meta['bind'] = [[list(np.round(a, 5)), [list(np.round(r, 6)) for r in B]] for a, B in R.bind()]; p.meta['body'] = p.mesh(g, j, w); v, f, uv, names = face.inside(); e = M.Mesh(v, f, uv[f]); ids = np.array([R.ID[k] for k in names])[e.src]; J = np.zeros((len(e.v), 4), int); J[:, 0] = ids; K = np.zeros((len(e.v), 4), int); K[:, 0] = 255; p.meta['inside'] = p.mesh(e, J, K); say('file', p.save('man') // 1024, 'KB', len(g.v), 'points', len(g.f), 'triangles')
