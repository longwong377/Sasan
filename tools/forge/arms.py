"""Weapons. Blades and shafts are drawn out along their length; hilts and heads are sculpted.
Origin at the hand, +Y to the tip, +/-X the edges. Usage: arms.py name [name ...]"""
import sys, time
import numpy as np
import mesh as M
from shell import smin, smax, st_, largest
from noise import noise, fbm, ridge, step, mix
from hard import GOLD, SILVER, IRON, BRONZE, bump, feather
STEEL = np.array([.56, .555, .545]); GARNET = np.array([.30, .008, .012]); WOOD = np.array([.085, .040, .018]); HIDE = np.array([.060, .028, .014])

class Grid:
    """A full grid (both sides), for one sculpted piece."""
    def __init__(s, X, Y, Z, st): s.st = st; s.X, s.Y, s.Z = (np.arange(a, b + st, st) for a, b in (X, Y, Z)); s.x, s.y, s.z = np.meshgrid(s.X, s.Y, s.Z, indexing='ij', sparse=True)
class Clump:
    """Sculpted piece made of named materials. fn(x, y, z) -> {material: distance}."""
    def __init__(s, X, Y, Z, st, tris, fn, density=2.0, parts=1, label=None, smart=False):
        s.fn, s.density = fn, density; g = Grid(X, Y, Z, st); D = fn(g.x, g.y, g.z); s.names = list(D); d = np.minimum.reduce([np.broadcast_to(v, (len(g.X), len(g.Y), len(g.Z))) for v in D.values()]); from skimage.measure import marching_cubes
        v, f, _, _ = marching_cubes(d.astype(np.float32), 0); v = v * st + [g.X[0], g.Y[0], g.Z[0]]; v, f = largest(v, f.copy(), parts); v, f = M.decimate(v, f, tris); s.v, s.f, s.st = v, f, st
        l = (label or (lambda v, f: np.where(v[f].mean(1)[:, 2] < 0, 0, 1)))(v, f); s.uv = smart_uv(v, f) if smart else M.unwrap(v, f, l); s.n = s.normal(v)
    def d(s, p): D = s.fn(p[:, 0], p[:, 1], p[:, 2]); return np.minimum.reduce([np.broadcast_to(v, len(p)) for v in D.values()])
    def normal(s, p, h=None): h = h or s.st * .7; g = np.stack([s.d(p + np.eye(3)[i] * h) - s.d(p - np.eye(3)[i] * h) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    def which(s, p): D = s.fn(p[:, 0], p[:, 1], p[:, 2]); return np.argmin(np.stack([np.broadcast_to(v, len(p)) for v in D.values()]), 0)
    def ao(s, p, n): return np.clip(1 - np.clip(sum((g - s.d(p + n * g)) / g * k for g, k in ((.0025, .35), (.007, .35), (.016, .3))), 0, 1), 0, 1)

def smart_uv(v, f, angle=62):
    import bpy; o = M._obj(v, f); me = o.data; me.uv_layers.new(name='uv'); M._select(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(angle), island_margin=.002); bpy.ops.object.mode_set(mode='OBJECT'); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); bpy.data.objects.remove(o); return uv.reshape(-1, 3, 2).astype(float)

class Blade:
    """Two faces drawn out along the length. half(y), thick(y): half width and half thickness."""
    names = ['blade']; density = 1.0
    def __init__(s, y0, y1, half, thick, rows=16, fuller=(0, 0, 0), across=1.9, x0=0.0, tip=.75):
        s.half, s.thick, s.full, s.x0 = half, thick, fuller, x0; t = np.linspace(0, 1, rows + 1); ys = y0 + (y1 - y0) * (1 - (1 - t) ** 1.35); X = np.array([-1, -.72, -.30, 0, .30, .72, 1]); V, F, U = [], [], []
        for side in (1, -1):
            k = len(V) and sum(map(len, V)); g = np.stack(np.broadcast_arrays(X[None] * half(ys)[:, None] + x0, ys[:, None], 0.0 * X[None]), -1).reshape(-1, 3); g[:, 2] = side * s.z(g[:, 0], g[:, 1]); V.append(g); n = len(X)
            for r in range(rows):
                for c in range(n - 1):
                    a, b, d, e = (k + r * n + c, k + r * n + c + 1, k + (r + 1) * n + c, k + (r + 1) * n + c + 1); F += [(a, b, e), (a, e, d)] if side > 0 else [(a, e, b), (a, d, e)]
        s.v = np.concatenate(V); s.f = np.array(F); s.st = .001; uv = np.stack([s.v[:, 1], (s.v[:, 0] - x0) * across], 1); s.uv = uv[s.f]; s.metric = True; s.side = np.sign(np.repeat([1, -1], len(V[0]))); s.n = s.normal(np.c_[s.v[:, :2], s.side * np.maximum(np.abs(s.v[:, 2]), 1e-5)])
    def z(s, x, y):
        w = np.maximum(s.half(y), 1e-5); u = np.clip(np.abs(x - s.x0) / w, 0, 1); b = s.thick(y) * (1 - u ** 1.9) ** .82; fw, fd, fe = s.full; return b - (fd * st_(fw, fw * .45, np.abs(x - s.x0)) * st_(fe, fe - .06, y) if fd else 0)
    def normal(s, p, h=.0004):
        q = p.copy(); w = s.half(q[:, 1]); q[:, 0] = s.x0 + np.clip(q[:, 0] - s.x0, -w * .985, w * .985); dx = (s.z(q[:, 0] + h, q[:, 1]) - s.z(q[:, 0] - h, q[:, 1])) / (2 * h); dy = (s.z(q[:, 0], q[:, 1] + h) - s.z(q[:, 0], q[:, 1] - h)) / (2 * h); side = np.where(p[:, 2] >= 0, 1., -1.); n = np.stack([-np.clip(dx, -1.1, 1.1), -np.clip(dy, -.6, .6), side], 1); return n / np.linalg.norm(n, axis=1, keepdims=True)
    def which(s, p): return np.zeros(len(p), int)
    def ao(s, p, n): return np.ones(len(p))
class Tube:
    """A shaft: r(y) around the axis, sides around."""
    def __init__(s, y0, y1, r, mat, rows=6, sides=9, density=1.0, detail=None):
        s.names = [mat]; s.density = density; s.r = r; ys = np.linspace(y0, y1, rows + 1); a = np.linspace(0, 2 * np.pi, sides + 1); s.v = np.stack(np.broadcast_arrays(np.sin(a)[None] * r(ys)[:, None], ys[:, None], np.cos(a)[None] * r(ys)[:, None]), -1).reshape(-1, 3); n = sides + 1; F = []
        for i in range(rows):
            for j in range(sides): p, q = i * n + j, (i + 1) * n + j; F += [(p, p + 1, q + 1), (p, q + 1, q)]
        s.f = np.array(F); uv = np.stack([s.v[:, 1], np.tile(a, rows + 1) * float(np.mean(r(ys)))], 1); s.uv = uv[s.f]; s.metric = True; s.st = .001; s.n = s.normal(s.v); s.detail = detail
    def normal(s, p, h=.0008): a = np.arctan2(p[:, 0], p[:, 2]); g = (s.r(p[:, 1] + h) - s.r(p[:, 1] - h)) / (2 * h); n = np.stack([np.sin(a), -g, np.cos(a)], 1); return n / np.linalg.norm(n, axis=1, keepdims=True)
    def which(s, p): return np.zeros(len(p), int)
    def ao(s, p, n): return np.ones(len(p))

def charts(f, uv):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    k = np.unique(np.concatenate([f.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 1e6).astype(np.int64)], 1), axis=0, return_inverse=True)[1].reshape(-1, 3); g = coo_matrix((np.ones(len(k) * 2), (np.r_[k[:, 0], k[:, 1]], np.r_[k[:, 1], k[:, 2]])), shape=(k.max() + 1,) * 2); return cc(g, directed=False)[1][k[:, 0]]
def layout(parts, W, H, pad=3):
    """Pack every texture island into a W x H picture; returns one uv per face corner of all parts."""
    I = []
    for a, p in enumerate(parts):
        c = charts(p.f, p.uv)
        for l in np.unique(c):
            i = np.nonzero(c == l)[0]; q = p.uv[i].reshape(-1, 2).copy(); t = p.uv[i]
            if not getattr(p, 'metric', False):
                A2 = np.abs((t[:, 1, 0] - t[:, 0, 0]) * (t[:, 2, 1] - t[:, 0, 1]) - (t[:, 2, 0] - t[:, 0, 0]) * (t[:, 1, 1] - t[:, 0, 1])).sum(); v = p.v[p.f[i]]; A3 = np.linalg.norm(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]), axis=1).sum(); q *= np.sqrt(A3 / max(A2, 1e-12)); best = None
                for g in np.radians(np.arange(0, 90, 3)): r = q @ np.array([[np.cos(g), -np.sin(g)], [np.sin(g), np.cos(g)]]); e = np.ptp(r, axis=0); s = e[0] * e[1] + 1e-4 * e[1]; best = (s, r) if best is None or s < best[0] else best
                q = best[1]; q = q if np.ptp(q[:, 0]) >= np.ptp(q[:, 1]) else q[:, ::-1] * [1, -1]
            q = (q - q.min(0)) * p.density; I.append((a, i, q, np.ptp(q, axis=0)))
    order = sorted(range(len(I)), key=lambda k: -max(I[k][3][0] * .6, I[k][3][1])); lo, hi = 50., 20000.
    def fit(s):
        free = [(0, 0, W, H)]; at = {}
        for k in order:                                     # best corner among all free rectangles
            w, h = np.ceil(I[k][3] * s) + 2 * pad; ok = [(min(fw - w, fh - h), y, x) for x, y, fw, fh in free if fw >= w and fh >= h]
            if not ok: return None
            _, y, x = min(ok); at[k] = (x + pad, y + pad); new = []
            for a, b, c, d in free:
                if x >= a + c or x + w <= a or y >= b + d or y + h <= b: new.append((a, b, c, d)); continue
                if x > a: new.append((a, b, x - a, d))
                if x + w < a + c: new.append((x + w, b, a + c - x - w, d))
                if y > b: new.append((a, b, c, y - b))
                if y + h < b + d: new.append((a, y + h, c, b + d - y - h))
            new = list(set(new)); free = [r for r in new if not any(q != r and q[0] <= r[0] and q[1] <= r[1] and q[0] + q[2] >= r[0] + r[2] and q[1] + q[3] >= r[1] + r[3] for q in new)]
        return at
    for _ in range(26): m = (lo + hi) / 2; lo, hi = (m, hi) if fit(m) else (lo, m)
    at = fit(lo); out = [np.zeros_like(p.uv) for p in parts]
    for k, (a, i, q, _) in enumerate(I): out[a][i] = ((q * lo + at[k]) / [W, H]).reshape(-1, 3, 2)
    print(f'  {lo / 1000:.2f} pixels per mm'); return out

def tone(name, p, n, ao, B=None):
    """Colour, metal, roughness and fine relief for each material."""
    o = np.ones(len(p)); g = fbm(p, 60, 3, 3); fine = fbm(p, 420, 2, 6); C = lambda c: np.repeat(np.array(c, float)[None], len(p), 0); dark = np.clip((1 - ao) * 1.15 - .10 + .30 * g, 0, 1); dirt = np.array([.035, .024, .016])
    if name == 'blade':
        u = np.clip(np.abs(p[:, 0] - B.x0) / np.maximum(B.half(p[:, 1]), 1e-5), 0, 1); s = fbm(p * [1, .05, 1], 2600, 2, 4); water = fbm(p + .004 * fbm(p, 60, 2, 8)[:, None], (150, 26, 1), 4, 11); edge = st_(.74, .80, u); pit = step(.55, .8, fbm(p, 150, 3, 12)); c = C(STEEL) * (1 + .10 * water * (1 - edge) + .05 * s)[:, None]; c = mix(c, C((.78, .77, .75)), edge * .55); c = mix(c, C((.22, .15, .10)), pit * .30 * (1 - edge))
        return c, o, np.clip(.25 + .06 * s + .05 * water + .16 * pit - .05 * edge, .12, 1), bump(p, n, lambda q: .000035 * fbm(q * [1, .06, 1], 2200, 1, 4) + .00004 * fbm(q, 170, 2, 9))
    if name in ('gold', 'plume', 'bronze', 'silver'):
        base = {'gold': GOLD, 'plume': GOLD, 'bronze': BRONZE * 1.15, 'silver': SILVER}[name]; f = (lambda q: feather(np.arctan2(q[:, 0], q[:, 2]) * .0140, q[:, 1], .0062, .0066) * .62) if name == 'plume' else None; h = bump(p, n, f, .00035) if f else bump(p, n, lambda q: .00006 * fbm(q, 240, 2, 7)); hv = np.clip(f(p) / .0007, 0, 1) if f else o; c = C(base) * (1 + .10 * g)[:, None] * (.42 + .58 * hv)[:, None]; return mix(c, C(dirt), dark * .85), np.clip(1 - dark * .5, 0, 1), np.clip(.27 + .08 * fine + .28 * dark + .1 * (1 - hv), .14, 1), h
    if name == 'iron': k = fbm(p, 95, 3, 21); c = C(IRON * .92) * (1 + .16 * k)[:, None]; c = mix(c, C((.13, .06, .03)), step(.25, .7, fbm(p, 70, 4, 22)) * .45); hi = np.clip(1.15 - ao, 0, .3); return mix(c, C(dirt), dark * .8), np.clip(1 - dark * .4, 0, 1), np.clip(.42 + .12 * k + .25 * dark - hi, .2, 1), bump(p, n, lambda q: .00035 * fbm(q, 85, 2, 5) + .00006 * fbm(q, 420, 2, 6))
    if name == 'boards':                                    # painted hide over wood; the paint is worn through at the edge
        c, wear = B.design(p); f = fbm(p * [1, .25, 1], 160, 3, 40); w = np.clip(step(.35, .8, fbm(p, 34, 4, 41) + .25 * f + wear), 0, 1); base = C((.115, .062, .030)) * (1.2 + .5 * f)[:, None]; c = mix(c * (1 + .14 * g)[:, None], base, w * .85); cut = np.exp(-(ridge(p * [1, .5, 1], 21, 2, 44) / .035) ** 2) * .5
        return mix(c, C(dirt), np.clip(dark * .45 + .25 * cut, 0, 1)), o * 0, np.clip(.62 + .15 * w + .1 * g, 0, 1), bump(p, n, lambda q: .00022 * fbm(q * [1, .25, 1], 160, 3, 40) + .00012 * fbm(q, 700, 1, 42))
    if name == 'garnet': return C(GARNET) * (1 + .25 * g)[:, None], o * 0, o * .06, n
    if name == 'eye': return C((.02, .012, .01)), o * 0, o * .1, n
    if name == 'wood': r = ridge(p * [1, .07, 1], 330, 3, 31); a = fbm(p * [1, .12, 1], 90, 3, 32); c = C(WOOD) * (1.25 + .55 * a + .35 * r)[:, None]; return mix(c, C(dirt), dark * .6), o * 0, np.clip(.52 - .10 * r + .15 * dark, .3, 1), bump(p, n, lambda q: .00010 * ridge(q * [1, .07, 1], 330, 2, 31))
    if name == 'horn': k = fbm(p * [1, .10, 1], 120, 3, 51); c = mix(C((.030, .020, .014)), C((.17, .085, .032)), step(-.3, .6, k)); lace = (np.abs(np.sin(p[:, 1] * 150)) > .93) & (np.abs(p[:, 2]) < .012); c = np.where(lace[:, None], C((.42, .24, .055)), c); return mix(c, C(dirt), dark * .4), o * 0, np.clip(.24 + .12 * k, .12, 1), n
    if name == 'feather': k = np.sin(p[:, 1] * 2400 + p[:, 0] * 900) * .5 + .5; return C((.36, .31, .24)) * (.65 + .5 * k)[:, None] * np.where(np.abs(p[:, 1] + .335) < .010, .25, 1)[:, None], o * 0, o * .9, n
    if name == 'bone': c = C((.62, .52, .38)) * (1 + .12 * fbm(p * [1, .1, 1], 200, 3, 33))[:, None]; return mix(c, C((.16, .09, .045)), np.clip(dark * 1.3, 0, 1)), o * 0, np.clip(.36 + .2 * dark, .2, 1), n
    if name == 'red skin':                                  # goat skin dyed with madder, polished by a thigh, stamped with small lozenges
        u, v = np.arctan2(p[:, 0], p[:, 2] * 2.4) * .026, p[:, 1]; a, b = u / .0105 + v / .0150, u / .0105 - v / .0150; net = np.minimum(np.abs(a - np.round(a)), np.abs(b - np.round(b))); dot = np.hypot(a - np.floor(a) - .5, b - np.floor(b) - .5); line = np.exp(-(net / .055) ** 2); c = C((.165, .020, .014)) * (1 + .22 * g + .10 * fine)[:, None]; rub = step(.30, .85, fbm(p, 38, 3, 71) + .35 * ao - .2); c = mix(c, C((.30, .075, .040)), rub * .5); c = c * (1 - .55 * line)[:, None]; pip = (dot < .13).astype(float); c = mix(c, C(GOLD), pip * .8)
        return mix(c, C(dirt), np.clip(dark * .5, 0, 1)), pip * .7, np.clip(.46 + .10 * g - .12 * rub, .25, 1), bump(p, n, lambda q: .00010 * fbm(q, 420, 2, 34) - .00025 * np.exp(-(np.minimum(np.abs((t := np.arctan2(q[:, 0], q[:, 2] * 2.4) * .026 / .0105 + q[:, 1] / .0150) - np.round(t)), np.abs((w := np.arctan2(q[:, 0], q[:, 2] * 2.4) * .026 / .0105 - q[:, 1] / .0150) - np.round(w))) / .055) ** 2), .0004)
    if name == 'hide':
        w = lambda q: (lambda t: .0011 * np.abs(np.sin(np.pi * t)) ** .5)((q[:, 1] / .0115 + np.arctan2(q[:, 0], q[:, 2]) / (2 * np.pi))); v = w(p) / .0011; c = C(HIDE) * (.55 + .75 * v + .25 * g)[:, None]; return c, o * 0, np.clip(.62 - .12 * v + .1 * fine, .3, 1), bump(p, n, lambda q: w(q) + .00012 * fbm(q, 300, 2, 34), .0005)
    raise KeyError(name)

def forge(name, parts, W=1024, H=384, file=None, pose=None, bone=None, paint=False):
    file = file or 'w_' + name
    uv = layout(parts, W, H); k = 0; V, F, N, own = [], [], [], []
    for a, p in enumerate(parts): V.append(p.v); F.append(p.f + k); N.append(p.n); own.append(np.full(len(p.f), a)); k += len(p.v)
    m = M.Mesh(np.concatenate(V), np.concatenate(F), np.concatenate(uv), np.concatenate(N)); own = np.concatenate(own)
    tri = np.full((H, W), -1, np.int32); bary = np.zeros((H, W, 3)); u = m.uv.copy(); u[:, 1] = 1 - u[:, 1]; M._raster(u, m.f.astype(np.int64), W, H, tri, bary); r, c = np.nonzero(tri >= 0); T = tri[r, c]; b = np.clip(bary[r, c], 0, 1); b /= b.sum(1, keepdims=True); g = lambda a: (a[m.f[T]] * b[..., None]).sum(1); P, Nn, Tt = g(m.v), g(m.n), g(m.t); w = m.w[m.f[T][:, 0]]
    Nn /= np.linalg.norm(Nn, axis=1, keepdims=True); Tt -= Nn * (Tt * Nn).sum(1, keepdims=True); Tt /= np.maximum(np.linalg.norm(Tt, axis=1, keepdims=True), 1e-9); Bb = np.cross(Nn, Tt) * w[:, None]; col = np.zeros((len(r), 3)); met = np.zeros(len(r)); ro = np.zeros(len(r)); hh = Nn.copy(); aa = np.ones(len(r))
    for a, p in enumerate(parts):
        i = np.nonzero(own[T] == a)[0]; h = p.normal(P[i]); h = np.where((h * Nn[i]).sum(1, keepdims=True) < .1, Nn[i], h); ao = p.ao(P[i], h); aa[i] = ao; z = p.which(P[i])
        for j, nm in enumerate(p.names):
            s = np.nonzero(z == j)[0]
            if len(s): col[i[s]], met[i[s]], ro[i[s]], hh[i[s]] = tone(nm, P[i[s]], h[s], ao[s], p)
    K = np.zeros((H, W), bool); K[r, c] = True
    def im(x): I = np.zeros((H, W, 3), np.float32); I[r, c] = x; return M.dilate(I, K)
    if paint: print(file, M.save_image(file + '_c', im(M.to_srgb(col)), 84), 'KB'); return
    kb = M.save_image(file + '_c', im(M.to_srgb(col)), 84) + M.save_image(file + '_n', im(np.stack([(hh * Tt).sum(1) * .5 + .5, (hh * Bb).sum(1) * .5 + .5, aa], 1)), 86) + M.save_image(file + '_m', im(np.stack([met, np.clip(ro, 0, 1), 0 * ro], 1)), 80); q = M.Pack(); J = K_ = None
    if pose: Rm, o = pose; m.v = m.v @ Rm.T + o; m.n = m.n @ Rm.T; m.t = m.t @ Rm.T
    if bone: import rigging; J = np.zeros((len(m.v), 4), np.uint8); J[:, 0] = rigging.ID[bone]; K_ = np.zeros((len(m.v), 4), np.uint8); K_[:, 0] = 255
    q.meta['mesh'] = q.mesh(m, J, K_); kb += q.save(file); print(f'{name}: {len(m.f)} triangles, {kb // 1024} KB', flush=True)

# ---- Shapes --------------------------------------------------------------------------------------------
def ell(x, z, a, b): return (np.sqrt((x / a) ** 2 + (z / b) ** 2 + 1e-12) - 1) * np.minimum(a, b)
def slab(x, y, z, a, b, c, r): q = [np.abs(x) - a + r, np.abs(y) - b + r, np.abs(z) - c + r]; return np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r
def orb(x, y, z, c, r): q = [(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]]; k = np.sqrt(sum(v * v for v in q)); return (k - 1) * min(r)
def rod(x, y, z, a, b, ra, rb, flat=(1, 1, 1)):
    a, b = np.array(a, float), np.array(b, float); d = b - a; q = [x - a[0], y - a[1], z - a[2]]; t = np.clip(sum(v * e for v, e in zip(q, d)) / (d @ d), 0, 1); return np.sqrt(sum(((v - e * t) / k) ** 2 for v, e, k in zip(q, d, flat))) - (ra + (rb - ra) * t)
def path(x, y, z, P, R, k=.004):
    from sdf import spline; Q, r = spline(P, R, 5); d = rod(x, y, z, Q[0], Q[1], r[0], r[1])
    for i in range(1, len(Q) - 1): d = np.minimum(d, rod(x, y, z, Q[i], Q[i + 1], r[i], r[i + 1]))
    return d
def pearls(x, y, z, P, r): return np.minimum.reduce([np.sqrt((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) - r for a, b, c in P])
lerp = lambda ys, vs: (lambda y: np.interp(y, ys, vs))
def point(w, y0, y1, p=1.7, q=1.35): return lambda y: w(y) * np.maximum(1 - np.clip((y - y0) / (y1 - y0), 0, 1) ** p, 0) ** (1 / q) + 1e-5

def persian_hilt(s=1.0, pommel=True):
    def fn(x, y, z):
        x, y, z = x / s, y / s, z / s; both = np.abs(z); a = .0148 + .0020 * st_(-.03, -.085, y) + .0016 * np.cos((y + .010) * 95) * (x > 0) * st_(.075, .03, y); b = .0118 + .0012 * st_(-.03, -.085, y); grip = np.maximum(ell(x, z, a, b), np.maximum(y - .080, -.090 - y))
        cap = smin(orb(x, y, z, (0, -.0985, 0), (.0225, .0165, .0158)), slab(x, y + .0865, z, .0195, .0026, .0150, .002), .002); ring = np.minimum(np.sqrt(np.maximum(ell(x, z, .0165, .0132), 0) ** 2 * 0 + ell(x, z, .0160, .0128) ** 2 + (y - .0705) ** 2) - .0022, np.sqrt(ell(x, z, .0168, .0135) ** 2 + (y + .0815) ** 2) - .0020)
        gy = y - .0850 - .0060 * (np.abs(x) / .052) ** 2; guard = slab(x, gy, z, .0520, .0085, .0125, .005); guard = smin(guard, orb(np.abs(x), y, z, (.0490, .0915, 0), (.0085, .0100, .0118)), .003); guard = smax(guard, -(np.maximum(np.abs(gy) - .0045, .0108 - both) - .0002), .0008); P = [(k * .0062, .0850 + .006 * (abs(k) * .0062 / .052) ** 2 + e * .0062, f * .0118) for k in range(-7, 8) for e in (-1, 1) for f in (-1, 1)]; guard = np.minimum(guard, pearls(x, y, z, P, .0016))
        gem = np.minimum(orb(x, y, both, (0, .0850, .0112), (.0062, .0038, .0034)), np.minimum(orb(np.abs(x), y, both, (.024, .0862, .0112), (.0040, .0032, .0028)), orb(x, y, both, (0, -.0985, .0148), (.0060, .0060, .0030)))); seat = np.sqrt((np.sqrt(x ** 2 + (y + .0985) ** 2) - .0072) ** 2 + (both - .0148) ** 2) - .0013; return {'plume': grip * s, 'gold': np.minimum(np.minimum(np.minimum(cap, ring), guard), seat) * s, 'garnet': gem * s}
    return Clump((-.066 * s, .066 * s), (-.120 * s, .108 * s), (-.021 * s, .021 * s), .0009 * s, 1500, fn, 2.3)
def sword():
    w = lerp([.08, .5, .80, .92], [.0235, .0215, .0185, .0170]); forge('sword', [Blade(.088, .922, point(w, .835, .922), lerp([.08, .6, .92], [.0036, .0029, .0018]), 18, (.0070, .0009, .70)), persian_hilt()])
def dagger():
    w = lerp([.05, .20, .30], [.0165, .0150, .0120]); forge('dagger', [Blade(.066, .302, point(w, .19, .302, 1.5), lerp([.05, .3], [.0034, .0020]), 10, (.0045, .0007, .19)), persian_hilt(.78)], 512, 256)
def spathion():
    def fn(x, y, z):
        rib = .0010 * np.maximum(0, np.cos(y * 2 * np.pi / .0265)) ** 6; a = .0142 + .0022 * np.cos(y * 26) ** 2 + rib; grip = np.maximum(ell(x, z, a, a * .82), np.maximum(y - .078, -.086 - y)); guard = smin(slab(x, y - .0850 - .004 * (np.abs(x) / .05) ** 2, z, .0500, .0080, .0140, .0045), slab(x, y - .098, z, .0290, .0130, .0085, .003), .004); guard = np.minimum(guard, np.minimum(slab(x, y - .0770, z, .0195, .0028, .0150, .002), slab(x, y - .1105, z, .0300, .0018, .0095, .0015)))
        pom = smin(orb(x, y, z, (0, -.1010, 0), (.0265, .0145, .0170)), slab(x, y + .0875, z, .0215, .0038, .0150, .002), .003); pom = smin(pom, orb(x, y, z, (0, -.1165, 0), (.0060, .0050, .0060)), .002); line = np.abs(np.abs(x) - .034) - .0014; guard = np.maximum(guard, -(np.maximum(line, .0128 - np.abs(z)))); return {'bone': grip, 'bronze': np.minimum(guard, pom)}
    w = lerp([.08, .5, .75, .84], [.0255, .0235, .0205, .0185]); forge('spathion', [Blade(.095, .842, point(w, .745, .842), lerp([.08, .6, .84], [.0038, .0030, .0019]), 17, (.0095, .0010, .66)), Clump((-.066, .066), (-.130, .122), (-.021, .021), .0009, 1100, fn, 2.2)])
def haft(y0, y1, r=.0125, grip=(-.12, .10), rows=8): g = lambda y: r + .0014 * st_(grip[0] - .004, grip[0] + .002, y) * st_(grip[1] + .004, grip[1] - .002, y); return [Tube(y0, grip[0], lambda y: r + 0 * y, 'wood', 2), Tube(grip[0], grip[1], g, 'hide', 5, 10, 1.7), Tube(grip[1], y1, lambda y: r + 0 * y, 'wood', rows)]
def butt(y, r=.0165, m='iron'): return Clump((-.024, .024), (y - .022, y + .022), (-.024, .024), .0011, 130, lambda x, Y, z: {m: smin(orb(x, Y, z, (0, y, 0), (r, .014, r)), np.maximum(np.sqrt(x * x + z * z + 1e-12) - .0148, np.abs(Y - y - .010) - .008), .003)}, 1.2)
def mace():
    def fn(x, y, z):
        r = np.sqrt(x * x + z * z + 1e-12); a = np.arctan2(x, z); t = (y - .745) / .058; R = .0215 + .0060 * np.cos(t * 1.3); fin = np.abs(np.cos(a * 4)) ** 1.5; prof = np.interp(np.clip(t, -1, 1), [-1, -.62, -.1, .35, .75, 1], [.000, .0105, .0200, .0205, .0110, .000]); body = np.maximum((r - R - prof * fin) * .62, np.abs(y - .745) - .056); col = np.minimum(np.maximum(r - .0185, np.abs(y - .682) - .010), np.sqrt((r - .0180) ** 2 + (y - .6735) ** 2) - .0038); knob = smin(orb(x, y, z, (0, .806, 0), (.0135, .0130, .0135)), np.maximum(r - .0190, np.abs(y - .797) - .0045), .003); return {'iron': smin(body, knob, .003), 'bronze': np.minimum(col, np.sqrt((r - .0215) ** 2 + (y - .692) ** 2) - .0030)}
    forge('mace', [*haft(-.128, .690), butt(-.132), Clump((-.050, .050), (.660, .824), (-.050, .050), .0011, 1500, fn, 1.6, label=lambda v, f: np.where(np.abs(v[f].mean(1)[:, 0]) > np.abs(v[f].mean(1)[:, 2]), 0, 1) * 2 + (np.where(np.abs(v[f].mean(1)[:, 0]) > np.abs(v[f].mean(1)[:, 2]), v[f].mean(1)[:, 0], v[f].mean(1)[:, 2]) > 0))], 1024, 512)
def oxmace():
    """The ox-headed mace of the old stories."""
    def fn(x, y, z):
        s = np.abs(z); n = smin(rod(x, y, z, (0, .655, 0), (.004, .752, 0), .0215, .0290), orb(x, y, z, (.012, .772, 0), (.0400, .0350, .0330)), .012); muz = rod(x, y, z, (.026, .764, 0), (.0740, .7440, 0), .0255, .0185, (1, 1, .92)); d = smin(n, muz, .012); d = smin(d, orb(x, y, z, (.0800, .7430, 0), (.0125, .0150, .0190)), .006); brow = rod(x, y, s, (.030, .7930, .012), (.0400, .7900, .0290), .0060, .0045); d = smin(d, brow, .005); d = smin(d, rod(x, y, s, (.030, .7665, .0240), (.060, .7520, .0170), .0070, .0050), .008)
        d = smax(d, -orb(x, y, s, (.0905, .7480, .0085), (.0060, .0045, .0040)), .002); d = smax(d, -(rod(x, y, s, (.0920, .7360, .000), (.0600, .7340, .0230), .0014, .0012)), .002); d = smax(d, -rod(x, y, s, (.0300, .7860, .030), (.0440, .7850, .031), .0030, .0020), .003); a = np.arctan2(y - .752, x) ; curl = .0016 * np.cos(y * 520 + x * 300) * st_(.045, .010, x) * st_(.775, .800, y) * st_(.022, .010, s); d = d - curl - .0010 * np.cos(np.arctan2(z, x) * 9 + y * 190) * st_(.735, .700, y)
        ear = rod(x, y, s, (.004, .7790, .0300), (-.0060, .7760, .0600), .0085, .0030, (1.25, 1, .8)); ear = smax(ear, -rod(x, y, s, (.0100, .7790, .0340), (.0020, .7765, .0540), .0045, .0015), .002); d = smin(d, ear, .004); horn = path(x, y, s, [(.004, .795, .0220), (.004, .8080, .0480), (.010, .8380, .0600), (.022, .8640, .0500)], [.0098, .0088, .0062, .0018]); ring = np.sqrt((np.sqrt((x - .001) ** 2 + z ** 2) - .0225) ** 2 + (y - .6680) ** 2) - .0036
        P = [(np.sin(t) * .0245 + .001, .6780, np.cos(t) * .0245) for t in np.linspace(0, 2 * np.pi, 20, endpoint=False)]; return {'bronze': d, 'gold': np.minimum(np.minimum(ring, pearls(x, y, z, P, .0030)), np.sqrt((x - .053) ** 2 + (y - .7915) ** 2 * 1.0 + z ** 2) - .0062), 'iron': horn, 'garnet': orb(x, y, s, (.0385, .7800, .0262), (.0058, .0052, .0052))}
    forge('oxmace', [*haft(-.128, .672, .0130), butt(-.132, .0175, 'gold'), Clump((-.045, .098), (.648, .872), (-.068, .068), .0013, 3000, fn, 1.7, smart=True)], 1024, 512)
def axe():
    def fn(x, y, z):
        Y = y - .66; r = np.sqrt((x + .002) ** 2 / 1.15 + z * z + 1e-12); eye = np.maximum(r - .0185, np.abs(Y) - .0260 - .010 * np.exp(-(x / .01) ** 2)); t = np.clip((x - .014) / .100, 0, 1.2); up = .0150 + .0480 * t ** 2.3; lo = -.0160 - .0640 * t ** 1.8; rim = np.sqrt((x - .030) ** 2 + (Y + .006) ** 2) - .0905; shape = np.maximum(np.maximum(np.maximum(Y - up, lo - Y) * .85, rim), .008 - x); half = np.maximum(.0098 * (1 - np.clip((x - .010) / .112, 0, 1)) ** .85, 0) + .0011 - .0006 * st_(-.012, .0, rim); blade = np.maximum(shape, np.abs(z) - half); hole = np.sqrt((x - .055) ** 2 + (Y + .004) ** 2) - .0055; blade = smax(blade, -hole, .001); poll = slab(x + .034, Y, z, .0190, .0125, .0110, .003); poll = smin(poll, slab(x + .050, Y, z, .0055, .0155, .0140, .003), .002); d = smin(smin(eye, blade, .006), poll, .005); ring = np.minimum(np.sqrt((r - .0178) ** 2 + (Y - .0285) ** 2), np.sqrt((r - .0178) ** 2 + (Y + .0285) ** 2)) - .0032; L = np.maximum(np.abs(np.abs(rim + .020) - .0018) - .0008, np.abs(z) - half - .0004); L = np.maximum(L, shape + .004); return {'iron': d, 'bronze': np.minimum(ring, L)}
    forge('axe', [*haft(-.140, .690, .0135), butt(-.146), Clump((-.062, .126), (.570, .745), (-.024, .024), .00095, 1500, fn, 1.5, smart=True)], 1024, 512)
def spear():
    """A short heavy javelin: stab with it, or throw it."""
    def fn(x, y, z): r = np.sqrt(x * x + z * z + 1e-12); s = np.maximum(r - np.interp(np.clip(y, .60, .72), [.60, .72], [.0150, .0078]), np.maximum(.598 - y, y - .73)); return {'iron': s, 'bronze': np.minimum(np.sqrt((r - .0148) ** 2 + (y - .604) ** 2), np.sqrt((r - .0128) ** 2 + (y - .640) ** 2)) - .0028}
    w = lambda y: .0040 + .0165 * np.maximum(np.sin(np.clip((y - .705) / .175, 0, 1) ** .62 * np.pi), 0) ** .9; forge('spear', [Tube(-.62, -.10, lambda y: .0115 + 0 * y, 'wood', 5), Tube(-.10, .11, lambda y: .0127 + 0 * y, 'hide', 5, 10, 1.6), Tube(.11, .61, lambda y: .0115 + 0 * y, 'wood', 5), butt(-.625, .0130), Blade(.708, .886, lambda y: np.where(y > .884, 1e-5, w(y)), lerp([.70, .88], [.0062, .0022]), 14, (0, 0, 0), 1.5), Clump((-.019, .019), (.594, .735), (-.019, .019), .0011, 260, fn, 1.4)], 1024, 256)
def lance():
    """The horseman's long lance: ash shaft, long socketed iron point, bronze shoe."""
    def fn(x, y, z): r = np.sqrt(x * x + z * z + 1e-12); s = np.maximum(r - np.interp(np.clip(y, 1.955, 2.10), [1.955, 2.10], [.0185, .0085]), np.maximum(1.95 - y, y - 2.11)); return {'iron': s, 'bronze': np.minimum(np.sqrt((r - .0180) ** 2 + (y - 1.96) ** 2), np.sqrt((r - .0155) ** 2 + (y - 2.005) ** 2)) - .0032}
    w = lambda y: .0050 + .0170 * np.maximum(np.sin(np.clip((y - 2.085) / .19, 0, 1) ** .55 * np.pi), 0) ** .9; t = lambda y: .0135 + .0030 * np.clip((1.9 - np.abs(y)) / 1.9, 0, 1)
    forge('lance', [Tube(-1.10, -.16, t, 'wood', 10), Tube(-.16, .62, lambda y: t(y) + .0014, 'hide', 9, 10, 1.4), Tube(.62, 1.96, t, 'wood', 13), butt(-1.105, .0155, 'bronze'), Blade(2.085, 2.25, lambda y: np.where(y > 2.248, 1e-5, w(y)), lerp([2.08, 2.24], [.0070, .0022]), 14, (0, 0, 0), 1.5), Clump((-.022, .022), (1.945, 2.115), (-.022, .022), .0012, 300, fn, 1.4)], 1024, 256)
RED, CREAM, BLUE, OCHRE, INK = (np.array(c, float) for c in ((.33, .028, .020), (.62, .52, .36), (.030, .075, .16), (.46, .23, .045), (.022, .017, .016)))
def persian_face(R):
    def f(p):
        r = np.hypot(p[:, 0], p[:, 1]) / R; a = np.arctan2(p[:, 0], p[:, 1]); c = np.repeat(RED[None], len(p), 0); put = lambda c, m, k: mix(c, np.repeat(k[None], len(p), 0), np.clip(m, 0, 1))
        band = step(.70, .715, r) * step(.905, .89, r); c = put(c, band, BLUE); t = (a / (2 * np.pi) * 28) % 1 - .5; d = np.hypot(t * 2 * np.pi * .802 / 28, r - .802); c = put(c, step(.074, .066, d), CREAM); c = put(c, step(.030, .024, d), RED)
        c = put(c, step(.010, .005, np.abs(r - .705)) + step(.010, .005, np.abs(r - .90)), OCHRE); q = np.abs(np.cos(a * 4)); leaf = step(.62, .60, r / (.36 + .64 * q ** .55)) ; c = put(c, leaf * step(.20, .22, r), CREAM); inner = step(.52, .50, r / (.30 + .70 * q ** .8)); c = put(c, inner * step(.20, .22, r), OCHRE); vein = step(.10, .05, np.abs(np.sin(a * 4)) * r) * step(.24, .27, r) * step(.50, .47, r); c = put(c, vein * .9, RED)
        return c, step(.90, 1.0, r) * .3 - .12
    return f
def roman_face(R):
    def f(p):
        r = np.hypot(p[:, 0], p[:, 1]) / R; a = np.arctan2(p[:, 0], p[:, 1]); c = np.repeat(CREAM[None], len(p), 0); put = lambda c, m, k: mix(c, np.repeat(k[None], len(p), 0), np.clip(m, 0, 1))
        c = put(c, step(.80, .815, r), RED); c = put(c, step(.012, .006, np.abs(r - .80)), INK); ray = ((a / (2 * np.pi) * 8 + .5) % 1 - .5) * 2; w = .55 * np.clip((r - .22) / .56, 0, 1); c = put(c, step(.02, .0, np.abs(ray) - w * (1 - np.clip((r - .22) / .56, 0, 1)) * 2.0) * step(.24, .26, r) * step(.79, .77, r), BLUE); c = put(c, step(.33, .315, r), RED); c = put(c, step(.012, .006, np.abs(r - .325)), INK)
        return c, step(.90, 1.0, r) * .3 - .10
    return f
YELLOW, GREEN, BLACK, GOLDP, HIDEC, WHITEC, VIOLET = (np.array(c, float) for c in ((.60, .34, .05), (.045, .14, .06), (.028, .026, .030), (.62, .40, .10), (.24, .125, .058), (.70, .64, .52), (.085, .018, .060)))
def painted(fn, ground, wear=-.12):
    """fn(x, y, r, a, put) draws on a disc of radius 1; a runs from the top, clockwise."""
    def face(R):
        def f(p):
            x, y = p[:, 0] / R, p[:, 1] / R; r, a = np.hypot(x, y), np.arctan2(x, y); c = [np.repeat(ground[None], len(p), 0)]
            def put(k, m): c[0] = mix(c[0], np.repeat(k[None], len(p), 0), np.clip(m, 0, 1))
            fn(x, y, r, a, put); return c[0], step(.90, 1.0, r) * .3 + wear
        return f
    return face
wedge = lambda v, w, s=.012: step(w + s, w - s, np.abs(v)); ringed = lambda r, a, b, s=.008: step(a - s, a + s, r) * step(b + s, b - s, r)
def hills(x, y, r, a, put):
    """The hillmen paint theirs in every colour they can get: bands of teeth, turning."""
    for lo, hi, n, k1, k2, tw in ((.80, .95, 26, RED, YELLOW, 0), (.60, .80, 18, GREEN, WHITEC, .2), (.40, .60, 14, YELLOW, RED, .1), (.20, .40, 10, WHITEC, BLUE, .3)):
        u = ((a / (2 * np.pi) + tw / n) * n) % 1; t = np.clip((r - lo) / (hi - lo), 0, 1); band = ringed(r, lo, hi); put(k1, band); put(k2, band * step(-.05, .05, (1 - np.abs(2 * u - 1)) - t))
        put(BLACK, wedge(r - lo, .006, .005))
def rebel(x, y, r, a, put):
    """A black field with a silver moon and a ring of stars: one great house against the king."""
    put(WHITEC, ringed(r, .885, .915)); m = step(.56, .545, r) * step(.435, .45, np.hypot(x, y - .20)); put(WHITEC, m)
    n = 12; k = (np.floor(a / (2 * np.pi) * n) + .5) / n * 2 * np.pi; X, Y = x - np.sin(k) * .74, y - np.cos(k) * .74; q = np.arctan2(X, Y) + k; d = np.hypot(X, Y); put(YELLOW, step(.004, -.004, d - .030 - .038 * np.abs(np.cos(q * 2.5)) ** 3))
    X, Y = x, y - .42; put(YELLOW, step(.004, -.004, np.hypot(X, Y) - .045 - .055 * np.abs(np.cos(np.arctan2(X, Y) * 3)) ** 3))
def wings(x, y, r, a, put):
    """The king's own: a pair of wings holding up the moon, gold on violet, in a string of pearls."""
    put(GOLDP, ringed(r, .80, .815) + ringed(r, .93, .945)); n = 34; u = ((a / (2 * np.pi) * n) % 1 - .5) * 2 * np.pi / n * .872; put(WHITEC, step(.040, .034, np.hypot(u, r - .872)))
    X = np.abs(x); th = np.arctan2(y + .36, X + .02); R = np.hypot(X, y + .36); span = .74 - .16 * np.clip(th - .5, -1, 1) ** 2 - .16 * np.clip(.55 - th, 0, 1); wing = step(.30, .32, R) * step(1.52, 1.46, th) * step(.02, .08, th); k = 9; f = th / 1.5 * k; tip = .035 * np.abs(np.sin(np.pi * f)); on = wing * step(.006, -.006, R - span - tip) * step(.76, .745, r)
    put(GOLDP, on); put(VIOLET * .5, on * wedge((f % 1) - .5 + .5 * np.sign(.5 - f % 1), .07, .05) * step(.46, .50, R)); put(RED, on * ringed(R, .44, .475)); put(VIOLET * .5, on * step(.30, .7, np.sin(R * 95) * np.cos(np.pi * f)) * step(.44, .42, R) * .8)
    put(WHITEC, step(.150, .138, np.hypot(x, y - .44)) * step(.118, .130, np.hypot(x, y - .50))); put(GOLDP, step(.066, .056, np.hypot(x, y - .50)))
def desert(x, y, r, a, put):
    """Bare hide, stretched and stitched: rows of thread, and a few lines pressed in with a hot iron."""
    blot = np.sin(x * 7 + 2 * np.sin(y * 5)) * np.sin(y * 6 + 1.3 * np.sin(x * 4 + 1)); put(HIDEC * .62, step(.2, .9, blot) * .8); put(WHITEC * .8, step(.55, .95, np.sin(x * 4.3 - 1) * np.sin(y * 3.7 + 2)) * .35)
    for q in (.52, .55, .84): put(BLACK, wedge(r - q, .006, .005) * .8)
    for q in (.70, .92): put(WHITEC * .8, wedge(r - q, .010, .005) * step(-.1, .2, np.sin(a * (70 if q > .8 else 54))))
    s = ((a / (2 * np.pi) * 4) % 1 - .5) * 2 * np.pi / 4 * r; put(BLACK, wedge(s, .008, .005) * ringed(r, .55, .84) * .8)
def chirho(x, y, r, a, put):
    """The first two letters of a name, as the Emperor's guard carry it at Ravenna."""
    put(GOLDP, ringed(r, .86, .95)); n = 16; u = ((a / (2 * np.pi) * n) % 1 - .5) * 2 * np.pi / n * .905; put(BLUE, step(.040, .034, np.abs(u) + np.abs(r - .905))); put(WHITEC, ringed(r, .845, .86))
    w = .050 + .03 * r; bar = wedge(x, .058) * step(.80, .785, np.abs(y)); X = (x + y) * .7071; Y = (x - y) * .7071; bars = np.maximum(bar, np.maximum(wedge(X, .052) * step(.76, .745, np.abs(Y)), wedge(Y, .052) * step(.76, .745, np.abs(X)))); d = np.hypot((x - .10) * 1.05, y - .56); loop = np.maximum(ringed(d, .115, .205), 0) * step(-.01, .02, x); put(GOLDP, np.maximum(bars, loop) * step(.24, .26, r)); put(WHITEC, ringed(r, .235, .27))
def designs():
    for n, base, R, dome, boss, fn, g in (('hills', 'shield', .29, .030, .066, hills, RED), ('rebel', 'shield', .29, .030, .066, rebel, BLACK), ('wings', 'shield', .29, .030, .066, wings, VIOLET), ('desert', 'shield', .29, .030, .066, desert, HIDEC), ('chirho', 'scutum', .40, .045, .078, chirho, RED)): board(base, R, dome, painted(fn, g), boss, f'w_{base}_{n}')
def board(name, R, dome, face, boss=.066, only=None):
    """A round shield: painted hide over boards, metal rim and boss, a bar to hold behind it. The face looks along -z."""
    def fn(x, y, z):
        r = np.sqrt(x * x + y * y + 1e-12); mid = -.052 + dome * (r / R) ** 2; plate = np.maximum(np.abs(z - mid) - .0050, r - R); a = np.arctan2(x, y); rim = np.sqrt((r - R) ** 2 + (z - mid) ** 2) - .0078; k = R * .955
        n = 18; t = (np.floor(a / (2 * np.pi) * n) + .5) / n * 2 * np.pi; rivet = np.sqrt((x - np.sin(t) * k) ** 2 + (y - np.cos(t) * k) ** 2 + ((z - mid + .006) * 1.4) ** 2) - .0058
        dome_ = np.maximum(np.abs(np.sqrt(x * x + y * y + (z + .036) ** 2 * 1.5) - boss * .92) - .0030, z + .048); fl = np.maximum(np.abs(z + .0585 - dome * (r / R) ** 2) - .0022, r - boss * 1.38); fl = np.maximum(fl, boss * .8 - r); tip = np.sqrt(x * x + y * y + ((z + .1065) / 1.3) ** 2) - .0105
        bar = np.maximum(np.sqrt((x / 1.0) ** 2 + (z * 1.25) ** 2) - .0125 - .002 * np.cos(y * 60), np.abs(y) - .058); foot = np.minimum(slab(x, np.abs(y) - .064, z + .018, .016, .012, .030, .004), slab(x, np.abs(y) - .10, z + .040, .020, .040, .004, .002))
        return {'boards': plate, 'iron': np.minimum(rim, np.minimum(rivet, fl)), 'gold': np.minimum(dome_, tip), 'hide': bar, 'wood': foot}
    c = Clump((-R - .012, R + .012), (-R - .012, R + .012), (-.125, .020), .0024, 2600, fn, 1.0, label=lambda v, f: np.where(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])[:, 2] < 0, 0, 1)); c.design = face(R); forge(name, [c], 1024, 1024, only, paint=bool(only))
def shield(): board('shield', .29, .030, persian_face)
def scutum(): board('scutum', .40, .045, roman_face, .078)
def bow():
    """Horn, wood and sinew: thick round the grip, wide flat limbs that sweep back, stiff bone ends that turn forward."""
    P = [(0, 0, 0), (-.012, .085, 0), (-.060, .20, 0), (-.105, .33, 0), (-.118, .43, 0), (-.092, .53, 0), (-.060, .600, 0)]; R = [.0150, .0145, .0160, .0140, .0095, .0080, .0070]
    def fn(x, y, z):
        Y = np.abs(y); w = np.interp(Y, [0, .07, .16, .32, .42, .60], [1.0, 1.0, .60, .60, 1.0, 1.05]); d = path(x, Y, z * w, P, R); wrap = np.maximum(d - .0016, np.abs(y) - .052); ends = np.maximum(d - .0008, .425 - Y); nock = np.sqrt((x + .066) ** 2 + (Y - .588) ** 2) - .0042; ends = np.maximum(ends, -nock)
        bind = np.minimum(np.abs(Y - .425), np.abs(Y - .115)) - .010; bind = np.maximum(d - .0018, bind); return {'horn': np.maximum(d, np.minimum(.052 - Y, 1)) if False else np.maximum(d, Y - .425), 'hide': wrap, 'bone': ends, 'gold': bind}
    forge('bow', [Clump((-.150, .040), (-.630, .630), (-.042, .042), .0021, 2200, fn, 1.2, label=lambda v, f: (np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])[:, 2] < 0).astype(int) + 2 * (v[f].mean(1)[:, 1] < 0))], 1024, 512)
def arrow():
    def head(x, y, z): r = np.sqrt((x * 1.0) ** 2 + (z * 1.9) ** 2 + 1e-12); s = np.interp(np.clip(y, .372, .425), [.372, .384, .392, .425], [.0046, .0052, .0082, .0004]); return {'iron': np.maximum(r - s, np.maximum(.372 - y, y - .425))}
    def fl(x, y, z):
        r = np.sqrt(x * x + z * z + 1e-12); a = np.arctan2(x, z); k = np.abs(((a / (2 * np.pi) * 3) % 1) - .5) / 3 * 2 * np.pi * r; h = np.interp(np.clip(y, -.40, -.27), [-.40, -.385, -.33, -.27], [.004, .0145, .0135, .0035]); return {'feather': np.maximum(np.maximum(k - .0011, r - h), np.maximum(-.40 - y, y + .27))}
    forge('arrow', [Tube(-.42, .375, lambda y: .0041 + 0 * y, 'wood', 3, 5), Clump((-.012, .012), (.366, .430), (-.008, .008), .0009, 60, head, 1.0), Clump((-.018, .018), (-.404, -.266), (-.018, .018), .0010, 150, fl, 1.0, parts=3)], 512, 128)
if __name__ == '__main__':
    t = time.time()
    for n in sys.argv[1:] or ['sword', 'spathion', 'mace', 'oxmace', 'axe', 'spear', 'dagger', 'shield', 'scutum', 'bow', 'arrow']: globals()[n](); print(f'{time.time() - t:.1f}s', flush=True)
