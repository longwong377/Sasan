"""From clay to game mesh: fewer triangles, flat texture layout, baked detail, compact files."""
import base64, gzip, json, os
import bpy, bmesh, numpy as np
from numba import njit, prange
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/assets')

def _obj(v, f, name='m'):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', np.asarray(v, np.float32).ravel())
    f = np.asarray(f, np.int32); k = f.shape[1]; me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(f), k, np.int32))
    me.update(calc_edges=True); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def _arrays(me):
    me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v)
    f = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', f); return v.reshape(-1, 3).astype(float), f.reshape(-1, 3)
def _select(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

def decimate(v, f, target, keep=None):
    """Collapse down to about `target` triangles. `keep` (0..1 per vertex): higher keeps more detail."""
    o = _obj(v, f); _select(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / len(f)
    if keep is not None:
        g = o.vertex_groups.new(name='k'); q = np.round(np.clip(1 - keep, .01, 1), 2)
        for w in np.unique(q): g.add(np.nonzero(q == w)[0].tolist(), float(w), 'REPLACE')
        m.vertex_group = 'k'; m.vertex_group_factor = 8.0
    d = bpy.context.evaluated_depsgraph_get(); r = _arrays(o.evaluated_get(d).to_mesh()); bpy.data.objects.remove(o); return r

def unwrap(v, f, label, density=None, margin=.004):
    """Lay the surface flat, cutting where `label` (one per face) changes. density: {label: texel scale}."""
    o = _obj(v, f); me = o.data; me.uv_layers.new(name='uv'); _select(o)
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    for e in bm.edges:
        l = [label[x.index] for x in e.link_faces]; e.seam = bool(len(l) < 2 or l[0] != l[1])
    bm.to_mesh(me); bm.free()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT') if False else None
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.002); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
    if density:
        for k, s in density.items():
            i = np.nonzero(np.asarray(label) == k)[0]; uv[i] *= s
        me.uv_layers[0].data.foreach_set('uv', uv.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=margin, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); bpy.data.objects.remove(o); return uv.reshape(-1, 3, 2).astype(float)

def normals(v, f):
    n = np.zeros_like(v); a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

class Mesh:
    """Vertices split along texture seams, with normals and tangents. `src` maps back to the unsplit vertex."""
    def __init__(s, v, f, uv, n=None):
        n = normals(v, f) if n is None else n
        key = np.concatenate([f.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 65535).astype(np.int64)], 1)
        u, i, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        s.src = u[:, 0]; s.v = v[s.src]; s.n = n[s.src]; s.uv = uv.reshape(-1, 2)[i]; s.f = inv.reshape(-1, 3); s.tangents()
    def tangents(s):
        a, b, c = s.f.T; e1, e2 = s.v[b] - s.v[a], s.v[c] - s.v[a]; d1, d2 = s.uv[b] - s.uv[a], s.uv[c] - s.uv[a]
        det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)[:, None]
        t = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det; bt = (e2 * d1[:, :1] - e1 * d2[:, :1]) / det
        area = np.linalg.norm(np.cross(e1, e2), axis=1, keepdims=True); t = t / np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-12) * area; bt = bt / np.maximum(np.linalg.norm(bt, axis=1, keepdims=True), 1e-12) * area
        T, B = np.zeros_like(s.v), np.zeros_like(s.v)
        for i in range(3): np.add.at(T, s.f[:, i], t); np.add.at(B, s.f[:, i], bt)
        T = T - s.n * (T * s.n).sum(1, keepdims=True); l = np.linalg.norm(T, axis=1, keepdims=True); T = np.where(l > 1e-9, T / np.maximum(l, 1e-9), np.array([1., 0, 0]))
        s.t = T; s.w = np.where((np.cross(s.n, T) * B).sum(1) < 0, -1., 1.)
    def mirrored(s):
        """Add the other half (x -> -x), sharing the same texture area."""
        m = Mesh.__new__(Mesh); F = np.array([-1., 1, 1]); k = len(s.v)
        m.v = np.concatenate([s.v, s.v * F]); m.n = np.concatenate([s.n, s.n * F]); m.t = np.concatenate([s.t, s.t * F]); m.w = np.concatenate([s.w, -s.w]); m.uv = np.concatenate([s.uv, s.uv]); m.f = np.concatenate([s.f, s.f[:, ::-1] + k]); m.src = np.concatenate([s.src, s.src + s.src.max() + 1]); return m

@njit(cache=True)
def _raster(uv, f, W, H, tri, bary):
    for t in range(len(f)):
        ax, ay = uv[f[t, 0]] * np.array([W, H]) - .5; bx, by = uv[f[t, 1]] * np.array([W, H]) - .5; cx, cy = uv[f[t, 2]] * np.array([W, H]) - .5
        det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(det) < 1e-12: continue
        x0, x1 = max(0, int(np.floor(min(ax, bx, cx) - 1))), min(W - 1, int(np.ceil(max(ax, bx, cx) + 1))); y0, y1 = max(0, int(np.floor(min(ay, by, cy) - 1))), min(H - 1, int(np.ceil(max(ay, by, cy) + 1)))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                b = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det; c = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / det; a = 1 - b - c; m = min(a, b, c)
                if m >= -1e-6 or (m > -.6 * max(1.0, 1.0 / max(abs(det) ** .5, 1.0)) and tri[y, x] < 0 and m > -.35): tri[y, x] = t; bary[y, x, 0] = a; bary[y, x, 1] = b; bary[y, x, 2] = c

def texels(m, W, H):
    """Which surface point each texel shows: (rows, cols, position, normal, tangent, sign)."""
    tri = np.full((H, W), -1, np.int32); bary = np.zeros((H, W, 3)); uv = m.uv.copy(); uv[:, 1] = 1 - uv[:, 1]; _raster(uv, m.f.astype(np.int64), W, H, tri, bary)
    r, c = np.nonzero(tri >= 0); f = m.f[tri[r, c]]; b = np.clip(bary[r, c], 0, 1); b /= b.sum(1, keepdims=True)
    g = lambda a: (a[f] * b[..., None]).sum(1)
    n = g(m.n); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); t = g(m.t); t -= n * (t * n).sum(1, keepdims=True); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    return r, c, g(m.v), n, t, m.w[f[:, 0]]

def dilate(img, mask, n=8):
    """Bleed colours outward so seams never show the background."""
    img = img.astype(np.float32); mask = mask & np.isfinite(img).all(-1); img[~mask] = 0
    for _ in range(n):
        s = np.zeros_like(img); k = np.zeros(mask.shape, np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            M = np.roll(mask, (dy, dx), (0, 1)); s += np.roll(img, (dy, dx), (0, 1)) * M[..., None]; k += M
        new = ~mask & (k > 0); img[new] = s[new] / k[new][:, None]; mask |= new
    img[~mask] = img[mask].mean(0) if mask.any() else 0; return img

def to_srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def save_image(name, img, q=86, srgb=False):
    a = np.round(np.clip(to_srgb(img) if srgb else img, 0, 1) * 255).astype(np.uint8); os.makedirs(OUT, exist_ok=True); p = f'{OUT}/{name}.webp'; Image.fromarray(a).save(p, quality=q, method=5, exact=True); return os.path.getsize(p)

def bake(m, size, surface, name, qc=84, qn=88, mask=False):
    """surface(p, n) -> dict(color (linear), normal (world), ao, [rough]) for points on the low mesh.
    Writes <name>_c.webp (colour) and <name>_n.webp (normal x, y; blue = ambient light)."""
    W, H = (size, size) if np.isscalar(size) else size
    r, c, p, n, t, w = texels(m, W, H); s = surface(p, n); b = np.cross(n, t) * w[:, None]; h = s['normal']
    nm = np.stack([(h * t).sum(1), (h * b).sum(1)], 1); M = np.zeros((H, W), bool); M[r, c] = True
    col = np.zeros((H, W, 3), np.float32); col[r, c] = to_srgb(s['color']); col = dilate(col, M)
    nn = np.full((H, W, 3), .5, np.float32); nn[r, c, :2] = nm * .5 + .5; nn[r, c, 2] = s.get('ao', np.ones(len(r))); nn = dilate(nn, M)
    more = 0
    if 'mask' in s: hh = np.zeros((H, W, 3), np.float32); hh[r, c] = s['mask']; more = save_image(name + '_h', dilate(hh, M), 80)
    return save_image(name + '_c', col, qc) + save_image(name + '_n', nn, qn) + more

# ---- Files ---------------------------------------------------------------------------------------
def q16(a, lo, hi): return np.round((a - lo) / np.maximum(hi - lo, 1e-9) * 65535).astype('<u2')
class Pack:
    """One .json file: a small header, then every array squeezed together."""
    def __init__(s): s.meta, s.data, s.at = {}, [], 0
    def array(s, a):
        a = np.ascontiguousarray(a); t = {'u1': 'u8', 'i1': 'i8', 'u2': 'u16', 'i2': 'i16', 'u4': 'u32', 'f4': 'f32'}[a.dtype.str[1:]]
        pad = (-s.at) % 4; s.data.append(b'\0' * pad); s.at += pad; r = [t, s.at, int(a.size)]; s.data.append(a.tobytes()); s.at += a.nbytes; return r
    def mesh(s, m, joints=None, weights=None, **extra):
        lo, hi = m.v.min(0), m.v.max(0); d = dict(lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), count=len(m.v), tris=len(m.f))
        d['pos'] = s.array(q16(m.v, lo, hi)); d['nrm'] = s.array(np.round(np.concatenate([m.n, np.zeros((len(m.v), 1))], 1) * 127).astype('i1')); d['tan'] = s.array(np.round(np.concatenate([m.t, m.w[:, None]], 1) * 127).astype('i1'))
        ul, uh = np.minimum(m.uv.min(0), 0), np.maximum(m.uv.max(0), 1); d['uvlo'] = ul.tolist(); d['uvhi'] = uh.tolist(); d['uv'] = s.array(q16(m.uv, ul, uh))
        d['idx'] = s.array(m.f.astype('<u2' if len(m.v) < 65536 else '<u4').ravel())
        if joints is not None: d['joints'] = s.array(joints.astype('u1')); d['weights'] = s.array(weights.astype('u1'))
        d.update(extra); return d
    def save(s, name):
        raw = b''.join(s.data); z = gzip.compress(raw, 9, mtime=0); os.makedirs(OUT, exist_ok=True); p = f'{OUT}/{name}.json'
        json.dump({'meta': s.meta, 'size': len(raw), 'data': base64.b64encode(z).decode()}, open(p, 'w'), separators=(',', ':')); return os.path.getsize(p)
