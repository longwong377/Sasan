"""Builds the body: public/assets/man.json, man_c.webp, man_n.webp."""
import sys, time
import numpy as np
from sdf import Clay
import man, mesh as M, rigging as R, skinpaint
from frame import UA, HD, TH, FT, S, W
from noise import step
T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)

def half(features={}, quick=False):
    X, Y, Z = man.grid(); X = np.concatenate([[0], X[X > .0008]]); c = Clay(X, Y, Z); man.flesh(c, features); return c
def low(c, tris):
    v, f = c.mesh(); say('high', len(f)); x, y, z = v.T; arm = (v - W) @ HD.R; keep = np.full(len(v), .16)
    keep = np.maximum(keep, .30 * step(1.52, 1.56, y) + .62 * step(1.52, 1.55, y) * step(-.02, -.06, z) * step(1.70, 1.675, y)); keep = np.maximum(keep, .30 * step(.01, -.03, arm[:, 1]) * (x > .45)); keep = np.maximum(keep, .55 * np.exp(-((v - [.032, 1.655, -.083]) ** 2 / np.array([.017, .012, .02]) ** 2).sum(1)) + .35)if False else keep
    v, f = M.decimate(v, f, tris, keep); from shell import snap_mid; v, f = snap_mid(v, f, .004); say('low', len(f)); return v, f
def label(v, f):
    c = v[f].mean(1); n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); x, y, z = c.T
    ua = (c - S) @ UA.R; hd = (c - W) @ HD.R; nh = n @ HD.R; th = (c - TH(0, 0, 0)) @ TH.R; l = np.where(z < .002, 0, 1)                                            # trunk front, back
    head = (y - .35 * z > 1.515) & (x < .1); l = np.where(head, np.where((z < .022) & (y < 1.735), 2, 3), l)
    arm = ((x - .150) * .97 - (y - 1.335) * .243 > .012) & (np.hypot(ua[:, 0], ua[:, 2]) < .11); l = np.where(arm, np.where(ua[:, 2] < 0, 4, 5), l); hand = arm & (hd[:, 1] < .012); l = np.where(hand, np.where(nh[:, 0] > 0, 6, 7), l)
    leg = (th[:, 1] < -.075) & (y < .86); l = np.where(leg, np.where(th[:, 2] < 0, 8, 9), l); ft = (y < .10) & leg; return np.where(ft, np.where(n[:, 1] > -.5, 10, 11), l)
def solid(v, f, uv):
    m = M.Mesh(v, f, uv); m.n[m.v[:, 0] == 0, 0] = 0; m.n /= np.linalg.norm(m.n, axis=1, keepdims=True); m.tangents(); return m
if __name__ == '__main__':
    size = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
    c = half(); say('sculpted'); v, f = low(c, 9500); l = label(v, f); uv = M.unwrap(v, f, l, {2: 1.75, 3: .9, 6: 1.25, 7: 1.25, 11: .6, 8: .8, 9: .8, 10: .8}); say('laid flat'); m = solid(v, f, uv)
    b = M.bake(m, size, skinpaint.surface(c), 'man'); say('painted', b // 1024, 'KB'); g = m.mirrored(); j, w = R.top4(R.dense(g.v)); p = M.Pack(); p.meta['bones'] = R.BONES; p.meta['bind'] = [[list(np.round(a, 5)), [list(np.round(r, 6)) for r in B]] for a, B in R.bind()]; p.meta['body'] = p.mesh(g, j, w); say('file', p.save('man') // 1024, 'KB', len(g.v), 'points', len(g.f), 'triangles')
