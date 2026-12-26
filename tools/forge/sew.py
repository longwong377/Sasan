"""Clothes that are cut too long and too wide for the body, as clothes are, and then left to settle on it.

Every garment starts as a smooth shell. It is given more cloth than the shell has room for, held where it is sewn or
belted, and let go: threads that cannot shorten have to buckle, and the wrinkles that come out are the ones real cloth
makes. What is left afterwards is how far every spot moved in or out, and that goes back into the shell."""
import os
import numpy as np
from numba import njit, prange
from frame import UA, TH, S, H
from noise import fbm, noise, step
import shell as Sh

QUICK = float(os.environ.get('QUICK', 1))
def st_(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def nets(d, st, o):
    """One point in every cell the surface passes through, joined into even squares."""
    s = d < 0; c = np.zeros(tuple(n - 1 for n in d.shape), np.int32)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): c += s[i:s.shape[0] - 1 + i, j:s.shape[1] - 1 + j, k:s.shape[2] - 1 + k]
    I = np.argwhere((c > 0) & (c < 8)); num = np.zeros(len(I)); tot = np.zeros((len(I), 3))
    for ax in range(3):
        u, v = [q for q in range(3) if q != ax]
        for a in (0, 1):
            for b in (0, 1):
                p = I.copy(); p[:, u] += a; p[:, v] += b; q = p.copy(); q[:, ax] += 1; d0, d1 = d[tuple(p.T)], d[tuple(q.T)]; hit = (d0 < 0) != (d1 < 0); t = np.where(hit, d0 / np.where(hit, d0 - d1, 1), 0); w = p.astype(float); w[:, ax] += t; tot += w * hit[:, None]; num += hit
    P = tot / num[:, None] * st + o; no = np.full(c.shape, -1, np.int64); no[tuple(I.T)] = np.arange(len(I)); Q = []
    for ax in range(3):
        u, v = [q for q in range(3) if q != ax]; a = [slice(None)] * 3; b = [slice(None)] * 3; a[ax] = slice(0, -1); b[ax] = slice(1, None); e = np.argwhere(s[tuple(a)] != s[tuple(b)]); e = e[(e[:, u] > 0) & (e[:, v] > 0) & (e[:, u] < c.shape[u]) & (e[:, v] < c.shape[v])]
        def at(i, j): p = e.copy(); p[:, u] -= i; p[:, v] -= j; return no[tuple(p.T)]
        Q.append(np.stack([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], 1))
    return P, np.concatenate(Q)

@njit(cache=True, fastmath=True)
def look(g, o, st, x, y, z):
    """Distance and direction from a grid."""
    fx, fy, fz = (abs(x) - o[0]) / st, (y - o[1]) / st, (z - o[2]) / st; i, j, k = int(fx), int(fy), int(fz)
    if i < 0 or j < 0 or k < 0 or i >= g.shape[0] - 1 or j >= g.shape[1] - 1 or k >= g.shape[2] - 1: return .3, 0., 0., 0.
    a, b, c = fx - i, fy - j, fz - k; v = np.empty(8)
    for q in range(8): v[q] = g[i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)]
    d = 0.; gx = 0.; gy = 0.; gz = 0.
    for q in range(8):
        wx = a if q & 1 else 1 - a; wy = b if q >> 1 & 1 else 1 - b; wz = c if q >> 2 else 1 - c; d += v[q] * wx * wy * wz; gx += v[q] * (1 if q & 1 else -1) * wy * wz; gy += v[q] * wx * (1 if q >> 1 & 1 else -1) * wz; gz += v[q] * wx * wy * (1 if q >> 2 else -1)
    l = (gx * gx + gy * gy + gz * gz) ** .5 + 1e-9; return d, gx / l, gy / l, gz / l

@njit(cache=True, fastmath=True, parallel=True)
def settle(x, x0, con, rest, stiff, slack, g, hold, body, shell_, o, st, gap, room, sink, bed, edge, steps, its, dt, drag, rub):
    v = np.zeros_like(x); n = len(x); q = x.copy()
    for s in range(steps):
        for i in range(n):
            for a in range(3): v[i, a] = v[i, a] * drag + g[i, a] * dt; q[i, a] = x[i, a]; x[i, a] += v[i, a] * dt
        for it in range(its):
            for c in range(len(con)):
                i, j = con[c, 0], con[c, 1]; dx, dy, dz = x[j, 0] - x[i, 0], x[j, 1] - x[i, 1], x[j, 2] - x[i, 2]; l = (dx * dx + dy * dy + dz * dz) ** .5 + 1e-12; e = l - rest[c]
                k = stiff[c] * (1. if e > 0 else slack[c]); wi, wj = 1 - hold[i], 1 - hold[j]; w = wi + wj
                if w < 1e-6: continue
                f = k * e / l / w; x[i, 0] += dx * f * wi; x[i, 1] += dy * f * wi; x[i, 2] += dz * f * wi; x[j, 0] -= dx * f * wj; x[j, 1] -= dy * f * wj; x[j, 2] -= dz * f * wj
            if it % 3 == 2 or it == its - 1:
                for i in prange(n):
                    d, a, b, c = look(body, o, st, x[i, 0], x[i, 1], x[i, 2]); d -= gap[i]
                    if d < 0:
                        x[i, 0] -= a * d; x[i, 1] -= b * d; x[i, 2] -= c * d; m = rub if it == its - 1 else 0.
                        if m > 0:
                            tx, ty, tz = x[i, 0] - q[i, 0], x[i, 1] - q[i, 1], x[i, 2] - q[i, 2]; h = tx * a + ty * b + tz * c; x[i, 0] -= (tx - a * h) * m; x[i, 1] -= (ty - b * h) * m; x[i, 2] -= (tz - c * h) * m
                    d, a, b, c = look(shell_, o, st, x[i, 0], x[i, 1], x[i, 2]); m = bed[i] * d; x[i, 0] -= a * m; x[i, 1] -= b * m; x[i, 2] -= c * m; d -= m + room[i]
                    if d > 0: x[i, 0] -= a * d; x[i, 1] -= b * d; x[i, 2] -= c * d
                    d += room[i] + sink[i]
                    if d < 0: x[i, 0] -= a * d; x[i, 1] -= b * d; x[i, 2] -= c * d
                    if edge[i]: x[i, 0] = x0[i, 0]
                    if hold[i] > 0:
                        for a_ in range(3): x[i, a_] += (x0[i, a_] - x[i, a_]) * hold[i]
        for i in range(n):
            for a in range(3): v[i, a] = min(max((x[i, a] - q[i, a]) / dt, -1.5), 1.5)
    return x

"""How each is cut. arm, leg, trunk, skirt: how much longer and how much wider than the shell; bend: how stiff; push: how far out a fold may stand."""
CUT = {
    'gown': dict(arm=(1.18, 1.05), trunk=(1.08, 1.05), skirt=(1.00, 1.10), bend=.025, push=.014, sink=.012, gap=.0035, bed=.010),
    'smock': dict(arm=(1.18, 1.05), trunk=(1.10, 1.05), skirt=(1.00, 1.12), bend=.025, push=.014, sink=.012, gap=.0035, bed=.010),
    'tunic': dict(arm=(1.16, 1.05), trunk=(1.05, 1.03), skirt=(1.00, 1.10), bend=.025, push=.0045, sink=.006, gap=.003, sleeve=.012, bed=.012),
    'hem': dict(arm=(1.16, 1.05), trunk=(1.05, 1.03), skirt=(1.00, 1.10), bend=.025, push=.0045, sink=.006, gap=.003, sleeve=.012, bed=.012),
    'trousers': dict(leg=(1.115, 1.045), bend=.025, push=.013, sink=.010, gap=.003, bed=.010),
    'quilted': dict(arm=(1.11, 1.03), trunk=(1.07, 1.03), skirt=(1.00, 1.05), bend=.10, body=6, push=.012, sink=.010, gap=.008, bed=.006),
    'mail': dict(arm=(1.12, 1.05), trunk=(1.075, 1.04), skirt=(1.00, 1.08), bend=.035, push=.012, sink=.009, gap=.008, bed=.010),
    'boots': dict(leg=(1.16, 1.03), bend=.05, push=.009, sink=.006, gap=.004, bed=.012),
}
def fit(F, clip, B, name, seed=5):
    """The shell with its folds in it, as a new field: the great folds with threads a centimetre apart, then the small ones on top of them."""
    G = pass_(F, clip, B, name, seed, 2, 1.0); return pass_(G, clip, B, name, seed + 3, 1, K_FINE.get(name, .30))
K_FINE = {'quilted': .12, 'boots': .2, 'mail': .15}
def pass_(F, clip, B, name, seed, every, more):
    K = CUT[name]; o = np.array([B.X[0], B.Y[0], B.Z[0]]); st = B.st * every; from scipy.ndimage import gaussian_filter as Gs; P, Q = nets(Gs(F.d, .9)[::2, ::2, ::2] if every == 2 else F.d, st, o); c = clip(P); ok = c < .004; Q = Q[ok[Q].all(1)]; use = np.unique(Q); m = np.full(len(P), -1); m[use] = np.arange(len(use)); P, Q, c = P[use], m[Q], c[use]
    x, y, z = P.T; la = (P - S) @ UA.R; ua = -la[:, 1]; ll = (P - H) @ TH.R; ul = -ll[:, 1]; legs = name in ('trousers', 'boots')
    arm = np.zeros(len(P)) if legs else step(-.03, .05, (x - .150) * .97 - (y - 1.335) * .243) * (np.hypot(la[:, 0], la[:, 2]) < .15); down = np.array([0, -1., 0]); A = arm[:, None] * -UA.R[:, 1] + (1 - arm[:, None]) * down
    if legs: A = np.broadcast_to(-TH.R[:, 1], P.shape).copy()
    skirt = (1 - arm) * step(1.05, 1.02, y) * (not legs); N = F.normal(P)
    if legs: L_, C_ = (np.full(len(P), K['leg'][q]) for q in (0, 1))
    else: L_, C_ = (K['arm'][q] * arm + (1 - arm) * (K['trunk'][q] * (1 - skirt) + K['skirt'][q] * skirt) for q in (0, 1))
    if name == 'trousers': L_ = L_ + .035 * np.exp(-((ul - .43) / .08) ** 2) + .04 * np.exp(-((ul - .60) / .05) ** 2)
    elif name == 'boots': L_ = 1 + (L_ - 1) * st_(.60, .68, ul) * (1 - st_(.80, .86, ul)); C_ = 1 + (C_ - 1) * st_(.60, .68, ul) * (1 - st_(.80, .86, ul))
    else: L_ = 1 + (L_ - 1) * (1 - arm * .6 * (1 - st_(.04, .15, ua))); L_ = L_ + arm * (.04 * np.exp(-((ua - .30) / .07) ** 2) + .05 * np.exp(-((ua - .47) / .03) ** 2))
    calm = 1 - .75 * skirt * (every == 1); L_, C_ = 1 + (L_ - 1) * more * calm, 1 + (C_ - 1) * more * calm; e = np.unique(np.sort(np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]]), 1), axis=0); dg = np.concatenate([Q[:, [0, 2]], Q[:, [1, 3]]])
    # a stiff cloth remembers being flat across two threads
    from scipy.sparse import coo_matrix; g = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(P),) * 2).tocsr(); two = (g @ g).tocoo(); far = two.row < two.col; bn = np.stack([two.row[far], two.col[far]], 1); v = P[bn]; mid = np.linalg.norm(v[:, 1] - v[:, 0], axis=1); bn = bn[(mid > st * 1.75)]
    con = np.concatenate([e, dg, bn]).astype(np.int64); kind = np.r_[np.zeros(len(e)), np.ones(len(dg)), np.full(len(bn), 2)]; D = P[con[:, 1]] - P[con[:, 0]]; l = np.linalg.norm(D, axis=1); co = np.abs((D * A[con[:, 0]]).sum(1)) / np.maximum(l, 1e-9); r = l * np.sqrt((co * (L_[con[:, 0]] + L_[con[:, 1]]) / 2) ** 2 + (1 - np.minimum(co, 1) ** 2) * ((C_[con[:, 0]] + C_[con[:, 1]]) / 2) ** 2)
    bend = K['bend'] * (skirt + (1 - skirt) * K.get('body', 12.)); stiff = np.choose(kind.astype(int), [.9, .6, 0]); stiff = np.where(kind == 2, np.minimum(.9, (bend if every == 2 else bend * .25)[con[:, 0]]), stiff); slack = np.choose(kind.astype(int), [.9, .5, 1.]); rg = np.random.default_rng(seed); order = np.argsort(con[:, 0], kind='stable'); order = np.concatenate([order[a:a + 256] for a in rg.permutation(np.arange(0, len(order), 256))])   # neighbours together, so it runs quickly; the runs shuffled, so it leans no way
    # where it is held: hems of sleeves, collar, belt
    hold = np.clip(1 - (-c - .004) / .012, 0, 1) * .9
    if not legs: hold = np.maximum(hold * (1 - skirt), .95 * np.exp(-((y - 1.062) / .011) ** 2) * (1 - arm)); hold = np.maximum(hold, skirt * .003)
    elif name == 'trousers': hold = np.maximum(hold, step(.98, 1.02, y))
    else: hold = np.maximum(hold, 1 - st_(.58, .64, ul) * (1 - st_(.83, .87, ul)))
    # nothing here stops cloth from passing through itself: pulled down a limb it would all pile up at the cuff
    push = np.full(len(P), K['push']); push = (push * (1 - arm) + K.get('sleeve', K['push']) * arm) * (1 if every == 2 else .28); body = np.minimum(np.minimum(B.trunk, B.armsoft), B.legsoft).astype(np.float64); gv = down * 9.81 * .3 * (.03 + .97 * skirt)[:, None]; edge = x < st * 1.01
    w = fbm(P * [1, 1 - .85 * float(not legs) * 0, 1], 26 * (3 - every), 2, seed) * .0020 / (3 - every) * calm; 
    # the first hint of a fold runs round a limb, on the slant, and down a skirt
    lu, lc = (ul, np.arctan2(ll[:, 0], -ll[:, 2])) if legs else (ua, np.arctan2(la[:, 0], -la[:, 2])); ring = noise(np.stack([lu * 21 + 1.5 * np.sin(lc + 1.3), np.cos(lc) * 1.3, np.sin(lc) * 1.3], 1), 1, seed + 9) * .006 * (every == 2); w = w + ring * (1. if legs else arm); w = np.where(skirt > .5, fbm(P * [1, .12, 1], 22, 2, seed) * .003 * calm, w); X = P + N * w[:, None]
    room = push; bed = np.full(len(P), K.get('bed', .05)) * (1 - .9 * skirt * (every == 2)); sink = np.full(len(P), K.get('sink', .010) * (1 if every == 2 else .28)); gap = np.minimum(K['gap'], np.minimum.reduce([Sh.Field(B, body).sample(P)]) - .0005)
    X = settle(X.astype(np.float64), P.astype(np.float64), con[order], r[order], stiff[order], slack[order], gv, hold, body, F.d.astype(np.float64), o, B.st, gap, room, sink, bed, edge, int((200 if every == 2 else 90) * QUICK), 16 if every == 2 else 10, 1 / 90, .97, .5)
    # how far each thread stands from the shell where it lies now, not where it began
    e_ = .003; gr = np.stack([F.sample(X + np.eye(3)[i] * e_) - F.sample(X - np.eye(3)[i] * e_) for i in range(3)], 1) / (2 * e_); gl = np.clip(np.linalg.norm(gr, axis=1), .5, 2.); h = F.sample(X) / gl; foot = X - gr / gl[:, None] * h[:, None]; h = np.clip(h, -.014, K['push'] + .002); W1 = g.multiply(1 / np.maximum(np.asarray(g.sum(1)), 1)).tocsr(); h = .5 * h + .5 * (W1 @ h)
    from scipy.spatial import cKDTree as T; near = np.argwhere(np.abs(F.d) < .034); C = near * B.st + o; dist, idx = T(foot).query(C, k=7, workers=4); wt = 1 / (np.maximum(dist, 1e-4) ** 2 + (st * .55) ** 2) ** 1.5; H_ = (h[idx] * wt).sum(1) / wt.sum(1) * step(.05, .036, dist[:, 0]); d = F.d.copy(); d[tuple(near.T)] -= H_.astype(np.float32)
    print(f'   sewn {name} at {st * 1000:.0f} mm: {len(P)} threads, folds {np.percentile(h, 3) * 1000:.1f} to {np.percentile(h, 97) * 1000:.1f} mm, spread {h[skirt < .5].std() * 1000:.1f}', flush=True); return Sh.Field(B, d)
