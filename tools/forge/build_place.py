"""Turns a place into game files: one mesh per surface, a baked picture of soft light, and one of where the sun and the fires reach.
Usage: build_place.py yard|temple|vault [size of the light picture] [samples]"""
import os, sys, time
import bpy, numpy as np
from numba import njit, prange
import build as B, dress as W, kit as K, mesh as M, lands, places, sky, walls, wonders, wonders2
from noise import fbm
RAW = os.environ.get('RAW', '/tmp'); T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:5.1f}s', *a, flush=True)
# Every surface: picture, metres it spans, tint, roughness, metal. `over`: what shows where the plaster has fallen.
STUCCO = (1, .97, .90)
MATS = {
    'plaster': dict(c='t_plaster', span=3.2, rough=.93, over='t_brick', overspan=1.92), 'mud': dict(c='t_plaster', span=3.2, rough=.95, tint=(.80, .60, .40)), 'brick': dict(c='t_brick', span=1.92, rough=.93), 'rubble': dict(c='t_rubble', span=2.4, rough=.95), 'patchy': dict(c='t_plaster', span=3.2, rough=.94, over='t_rubble', overspan=2.4, bare=.34),
    'flags': dict(c='t_flags', span=3.6, rough=.88), 'wood': dict(c='t_wood', span=1.2, rough=.78), 'marble': dict(c='t_marble', span=4.8, rough=.22, gloss=1), 'snow': dict(c='t_snow', span=4., rough=.75), 'rock': dict(c='t_rock', span=6., rough=.95), 'ground': dict(c='t_earth', span=3., rough=.96, floor=1),
    'rose': dict(c='o_rose', span=.42, rough=.86), 'vine': dict(c='o_vine', span=.62, rough=.86), 'palm': dict(c='o_palm', span=.64, rough=.86), 'palmcap': dict(c='o_palm', span=.52, rough=.86), 'wings': dict(c='o_wings', span=1.1, rough=.86), 'shield': dict(c='t_shield', span=1., rough=.62),
    'rug': dict(pattern=1, span=.62, tints=((.20, .022, .016), (.50, .30, .10), (.030, .045, .11)), rough=.95), 'silk': dict(pattern=1, span=.24, tints=((.035, .055, .15), (.55, .36, .10), (.30, .035, .025)), rough=.6), 'veil': dict(pattern=1, span=.9, tints=((.16, .012, .020), (.56, .36, .10), (.05, .04, .10)), rough=.7, thin=1),
    'slab': dict(c='t_slab', span=2.4, rough=.25, gloss=1), 'heaven': dict(c='t_heaven', span=2.2, rough=.7), 'floor': dict(c='t_marble', span=4.8, rough=.2, gloss=1, floor=1), 'carpet': dict(c='t_carpet', size=[21, 15], rough=.94, floor=1, weave=1), 'mosaic': dict(c='t_mosaic', size=[13, 3.6], rough=.35), 'derafsh': dict(c='t_derafsh', size=[3.4, 3.4], rough=.7, weave=1), 'gilt': dict(flat=(.62, .40, .13), rough=.42, metal=.85), 'blue': dict(flat=(.028, .055, .13), rough=.85),
    'steppe': dict(c='t_steppe', span=4., rough=.97, floor=1), 'steppe2': dict(c='t_steppe', span=4., rough=.97), 'street': dict(c='t_earth', span=3., rough=.94, tint=(.74, .66, .58), floor=1), 'trail': dict(c='t_earth', span=3., rough=.96, tint=(.88, .86, .84), floor=1), 'lawn': dict(c='t_steppe', span=4., rough=.95, tint=(.50, .80, .36), floor=1), 'court': dict(c='t_flags', span=3.6, rough=.8, tint=(1.05, 1.05, 1.05), floor=1), 'deck': dict(c='t_flags', span=3.6, rough=.9, tint=(.92, .88, .80), floor=1),
    'stony': dict(c='t_steppe', span=4., rough=.97, tint=(.90, .92, .88), floor=1), 'sand': dict(c='t_steppe', span=4., rough=.97, tint=(1.30, 1.16, .92), floor=1), 'hair': dict(flat=(.040, .030, .024), rough=.95, thin=1), 'soot': dict(c='t_plaster', span=3.2, rough=.97, tint=(.17, .125, .10)),
    'silt': dict(c='t_steppe', span=4., rough=.94, tint=(.86, .80, .74), floor=1), 'yardmud': dict(c='t_earth', span=3., rough=.92, tint=(.86, .76, .64), floor=1), 'white': dict(c='t_plaster', span=6.4, rough=.95, tint=(1.12, 1.02, .88)), 'pasture': dict(c='t_steppe', span=4., rough=.96, tint=(.86, .78, .54), floor=1),
    'mudwall': dict(c='t_plaster', span=3.2, rough=.96, tint=(.78, .59, .41), over='t_brick', overspan=1.92, bare=.16), 'ashlar': dict(c='t_flags', span=3.6, rough=.92, tint=(.95, .86, .72)), 'cliff': dict(c='t_rock', span=9., rough=.96, tint=(1.05, .98, .88)), 'marble2': dict(c='t_marble', span=4.8, rough=.35), 'char': dict(flat=(.018, .015, .013), rough=.95), 'frond': dict(flat=(.095, .125, .035), rough=.75, thin=1),
    'tent': dict(flat=(.52, .45, .33), rough=.95, thin=1), 'tentr': dict(flat=(.30, .040, .028), rough=.9, thin=1), 'tentb': dict(flat=(.050, .085, .17), rough=.9, thin=1), 'tent2': dict(flat=(.30, .045, .03), rough=.9, thin=1), 'tentr2': dict(flat=(.58, .40, .13), rough=.8, thin=1), 'tentb2': dict(flat=(.55, .49, .36), rough=.9, thin=1), 'water': dict(flat=(.055, .058, .040), rough=.08, gloss=1, water=1),
    'tile': dict(c='o_tegula', span=2.2, rough=.9), 'lead': dict(flat=(.27, .30, .32), rough=.6), 'scrub': dict(c='t_steppe', span=4., rough=.96, tint=(.60, .68, .42)), 'window': dict(flat=(.05, .03, .01), rough=1., glow=(1., .50, .16)), 'cone': dict(flat=(.035, .055, .022), rough=.95),
    'stony2': dict(c='t_steppe', span=4., rough=.97, tint=(.88, .86, .79)), 'sand2': dict(c='t_steppe', span=4., rough=.97, tint=(1.24, 1.09, .85)), 'carpetback': dict(c='t_carpet', size=[21, 15], rough=.96, weave=1), 'selvage': dict(flat=(.12, .035, .028), rough=.95), 'spoil': dict(c='t_earth', span=3., rough=.96, tint=(.80, .72, .62)), 'mound': dict(c='t_earth', span=2.6, rough=.96, tint=(.80, .72, .60)), 'deadfrond': dict(flat=(.17, .115, .055), rough=.9, thin=1), 'dressed': dict(c='o_ashlar', span=3.6, rough=.92), 'newer': dict(c='o_ashlar', span=2.5, rough=.92, tint=(1.10, 1.06, .98)),
    'gold': dict(flat=(.83, .56, .20), rough=.28, metal=1.), 'bronze': dict(flat=(.40, .235, .095), rough=.42, metal=1.), 'iron': dict(flat=(.16, .15, .14), rough=.55, metal=.9), 'clay': dict(flat=(.40, .22, .125), rough=.9), 'shaft': dict(flat=(.21, .125, .065), rough=.75), 'bark': dict(flat=(.13, .09, .06), rough=.95), 'ember': dict(flat=(.06, .02, .01), rough=1., glow=(1., .25, .04)), 'dark': dict(flat=(.01, .008, .007), rough=1.),
}
# Small things a long way off share one patch of open daylight instead of each having a place in the light picture.
MATS.update({'h_' + k: dict(MATS[k], thin=1) for k in ('tent', 'tentr', 'tentb', 'tentr2', 'tentb2', 'hair', 'char', 'clay', 'iron', 'shaft', 'shield', 'wood')})
WONDERS = ('ctesiphon', 'tombs', 'grotto', 'lake', 'polis'); MORE = ('church', 'gor', 'cave');  WALLS = ('gate', 'rampart')
MATS.update({f'rock{i}': dict(c=f'o_rock{i}', span=7.2, rough=.9) for i in (1, 2, 3, 4, 5)}, kaba=dict(c='o_ashlar', span=3.6, rough=.82, tint=(1.16, 1.12, 1.04)), basalt=dict(flat=(.030, .030, .032), rough=.7), pool=dict(flat=(.016, .046, .042), rough=.06, gloss=1, water=1), lakewater=dict(flat=(.010, .075, .092), rough=.06, gloss=1, water=1), sinter=dict(c='t_plaster', span=3.2, rough=.9, tint=(1.05, .98, .86)), plaza=dict(c='t_flags', span=3.6, rough=.62, tint=(1.18, 1.14, 1.08), floor=1), brickw=dict(c='t_brick', span=1.92, rough=.92, tint=(1.10, .98, .90)), lattice=dict(flat=(.035, .038, .040), rough=.35), bronzed=dict(flat=(.115, .115, .070), rough=.55, metal=.7), wmarble=dict(c='t_wmarble', span=2.4, rough=.34), hewn=dict(c='t_hewn', span=4., rough=.93), giant=dict(c='t_plaster', span=5., tint=(.86, .80, .70), rough=.9), cavern=dict(c='t_rock', span=5., tint=(.70, .60, .48), rough=.95), tessera=dict(flat=(.66, .43, .115), rough=.40, metal=.62), verde=dict(flat=(.050, .105, .075), rough=.2, gloss=1), porph=dict(flat=(.135, .030, .036), rough=.2, gloss=1), silver=dict(flat=(.72, .70, .66), rough=.3, metal=1.), floorw=dict(c='t_wmarble', span=2.4, rough=.16, gloss=1, floor=1))
def mean(m):
    """Average colour of a surface, for bounced light."""
    d = MATS[m]
    if 'flat' in d: return np.array(d['flat'])
    if 'pattern' in d: t = np.array(d['tints']); return t[0] * .55 + t[1] * .25 + t[2] * .2
    from PIL import Image
    a = np.asarray(Image.open(f"{M.OUT}/{d['c']}{'' if 'size' in d else '_c'}.webp").convert('RGB').resize((64, 64))) / 255.; return (a ** 2.2).mean((0, 1)) * np.array(d.get('tint', (1, 1, 1)))

def shelves(P, D, I, margin):
    """The quick way, for walls broken brick by brick: every patch that faces one way becomes a rectangle, and the rectangles stand on shelves, tallest first."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); lab = np.abs(n).argmax(1); lab = lab * 2 + (n[np.arange(len(n)), lab] < 0); key = I * 6 + lab[:, None]; _, q = np.unique(key, return_inverse=True); q = q.reshape(-1, 3); m = q.max() + 1; C = connected_components(coo_matrix((np.ones(len(q) * 2), (np.r_[q[:, 0], q[:, 1]], np.r_[q[:, 1], q[:, 2]])), (m, m)), False)[1][q[:, 0]]; C = np.unique(C, return_inverse=True)[1]; k = C.max() + 1
    N = np.zeros((k, 3)); np.add.at(N, C, n); bad = np.linalg.norm(N, axis=1) < 1e-12; N[bad] = (0, 1, 0); N = B.unit(N); up = np.where(np.abs(N[:, 1:2]) < .9, B.A(0, 1., 0), B.A(0, 0, 1.)); b = B.unit(up - N * (up * N).sum(1)[:, None]); t = np.cross(b, N); den = np.zeros(k); np.maximum.at(den, C, D); uv = np.stack([(P * t[C][:, None]).sum(-1), (P * b[C][:, None]).sum(-1)], -1) * np.sqrt(den)[C][:, None, None]
    def box(w): lo, hi = np.full((k, 2), 1e9), np.full((k, 2), -1e9); [(np.minimum.at(lo, C, w[:, i]), np.maximum.at(hi, C, w[:, i])) for i in range(3)]; return lo, hi - lo
    best, turn = None, np.zeros(k)
    for a in np.arange(0, 90, 7.5): r = np.radians(a); w = np.stack([uv[..., 0] * np.cos(r) - uv[..., 1] * np.sin(r), uv[..., 0] * np.sin(r) + uv[..., 1] * np.cos(r)], -1); d = box(w)[1].prod(1) * (1 if a == 0 else 1.05); best = d if best is None else best; j = d < best; turn[j] = r; best = np.minimum(best, d)
    c, s_ = np.cos(turn)[C][:, None], np.sin(turn)[C][:, None]; uv = np.stack([uv[..., 0] * c - uv[..., 1] * s_, uv[..., 0] * s_ + uv[..., 1] * c], -1); lo, d = box(uv); uv = uv - lo[C][:, None]; lie = d[:, 1] > d[:, 0]; uv = np.where(lie[C][:, None, None], np.stack([d[C, 1][:, None] - uv[..., 1], uv[..., 0]], -1), uv); d = np.where(lie[:, None], d[:, ::-1], d); o = np.argsort(-d[:, 1])
    def fit(s):
        at = np.zeros((k, 2)); x = y = row = 0.
        for i in o:
            w, h = d[i] * s + margin
            if x + w > 1: x = 0.; y += row; row = 0.
            if w > 1 or y + h > 1: return None
            row = max(row, h); at[i] = x, y; x += w
        return at
    lo_, hi_ = 0., 1. / np.sqrt(max(d.prod(1).sum(), 1e-9))
    for _ in range(18): mid = (lo_ + hi_) / 2; lo_, hi_ = (mid, hi_) if fit(mid) is not None else (lo_, mid)
    print('patches', k, flush=True); return uv * lo_ + (fit(lo_) + margin / 2)[C][:, None]
def layout(P, D, I, margin, crumbs=False):
    """Flat layout for the light picture, bigger where it matters."""
    if crumbs: return shelves(P, D, I, margin)
    n = I.max() + 1; V = np.zeros((n, 3)); V[I.ravel()] = P.reshape(-1, 3); o = M._obj(V, I); me = o.data; me.uv_layers.new(name='lm'); M._select(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(50), island_margin=.0, area_weight=0., correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.empty(len(I) * 6, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2) * np.sqrt(D)[:, None, None] * 1.; me.uv_layers[0].data.foreach_set('uv', uv.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=margin, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT'); uv = np.empty(len(I) * 6, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); bpy.data.objects.remove(o); return uv.reshape(-1, 3, 2).astype(float)

flip = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)      # our y-up to Blender's z-up
class Light:
    """Renders light arriving at every point of the surface, with Blender's path tracer."""
    def __init__(s, id, mats, Mt, P, N, uv, size, cards=(), things=None):
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        sc = s.sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 5; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; s.size = size
        F = np.arange(len(P) * 3).reshape(-1, 3); o = s.o = M._obj(flip(P).reshape(-1, 3), F); me = o.data; me.uv_layers.new(name='lm'); me.uv_layers[0].data.foreach_set('uv', uv.astype(np.float32).ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set(flip(N).reshape(-1, 3).tolist()); s.im = bpy.data.images.new('lm', size, size, float_buffer=True)
        for i, m in enumerate(mats):
            a = bpy.data.materials.new(m); a.use_nodes = True; t = a.node_tree; t.nodes.clear(); d = t.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*mean(m), 1); u = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(d.outputs[0], u.inputs[0]); q = t.nodes.new('ShaderNodeTexImage'); q.image = s.im; t.nodes.active = q; me.materials.append(a)
        me.polygons.foreach_set('material_index', Mt.astype(np.int32)); me.update()
        for C in cards:                                                  # leaves shade the ground but take no part in the picture
            k = M._obj(flip(C[0]), np.arange(len(C[0])).reshape(-1, 3)); a = bpy.data.materials.new('leaf'); a.use_nodes = True; k.data.materials.append(a); n = a.node_tree.nodes['Principled BSDF']; n.inputs['Base Color'].default_value = (.045, .075, .025, 1); n.inputs['Alpha'].default_value = .55
        if things is not None:                                           # what stands about shades the ground and gives its colour to it
            s.things = k = M._obj(flip(things[0]), things[2]); c = k.data.color_attributes.new('hue', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([things[3], np.ones((len(things[3]), 1))], 1).astype(np.float32).ravel()); a = bpy.data.materials.new('things'); a.use_nodes = True; t = a.node_tree; t.nodes.clear(); d = t.nodes.new('ShaderNodeBsdfDiffuse'); u = t.nodes.new('ShaderNodeOutputMaterial'); q = t.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'hue'; t.links.new(q.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], u.inputs[0]); k.data.materials.append(a)
        W = 1024; I = sky.paint(id, W)[::-1]; e = bpy.data.images.new('sky', W, W // 2, float_buffer=True); e.colorspace_settings.name = 'Linear Rec.709' if 'Linear Rec.709' in [c.name for c in e.colorspace_settings.bl_rna.properties['name'].enum_items] else 'Non-Color'; e.pixels.foreach_set(np.concatenate([I, np.ones(I.shape[:2] + (1,))], -1).astype(np.float32).ravel()); w = sc.world = bpy.data.worlds.new('w'); w.use_nodes = True; t = w.node_tree; q = t.nodes.new('ShaderNodeTexEnvironment'); q.image = e; t.links.new(q.outputs[0], t.nodes['Background'].inputs[0]); s.bg = t.nodes['Background'].inputs[1]
        d, c, p = sky.LIGHT[id]; l = bpy.data.lights.new('sun', 'SUN'); l.energy = p; l.color = c; l.angle = .012; s.sun = bpy.data.objects.new('sun', l); sc.collection.objects.link(s.sun); from mathutils import Vector; s.sun.rotation_mode = 'QUATERNION'; s.sun.rotation_quaternion = Vector(flip(np.array(d, float))).to_track_quat('Z', 'Y'); s.fires = []
    def fire(s, p, r=.45): l = bpy.data.lights.new('f', 'POINT'); l.energy = 100.; l.shadow_soft_size = r; o = bpy.data.objects.new('f', l); o.location = flip(np.array(p, float)); s.sc.collection.objects.link(o); s.fires.append(o)
    def take(s, sky_, sun, fires, passes, spp):
        s.bg.default_value = 1. if sky_ else 0.; s.sun.hide_render = not sun
        for f in s.fires: f.hide_render = not fires
        s.sc.cycles.samples = spp; M._select(s.o); bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, margin=0, use_clear=True); a = np.empty(s.size * s.size * 4, np.float32); s.im.pixels.foreach_get(a); return a.reshape(s.size, s.size, 4)[::-1, :, :3].copy()
    def points(s, things, spp, fires):
        """The light on small things, point by point: taken a little in from every corner and just off the surface, then shared by the triangles that meet there. Returns soft, sun, fire."""
        V, N, F = things[:3]; Z = things[6]; out = s._points(V, N, F, spp, fires)
        if Z.any():                                                      # cloth and leaves have two sides: the brighter one counts
            other = s._points(V, -N, F[Z][:, ::-1], spp, fires); w = np.unique(F[Z]); [np.maximum.at(a, w, b[w]) for a, b in zip(out, other)]
        return out
    def _points(s, V, N, F, spp, fires):
        T, Q = V[F], N[F]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9); T = T * .84 + T.mean(1, keepdims=True) * .16 + fn[:, None] * .002; o = M._obj(flip(T).reshape(-1, 3), np.arange(len(F) * 3).reshape(-1, 3)); me = o.data; c = me.color_attributes.new('lit', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set(flip(B.unit(Q * .8 + fn[:, None] * .2)).reshape(-1, 3).tolist()); a = bpy.data.materials.new('white'); a.use_nodes = True; t = a.node_tree; t.nodes.clear(); d = t.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); u = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(d.outputs[0], u.inputs[0]); me.materials.append(a); [setattr(o, 'visible_' + k, False) for k in ('diffuse', 'glossy', 'shadow', 'transmission', 'volume_scatter')]; out = []; w = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1).repeat(3) + 1e-9; sw = np.bincount(F.ravel(), w, len(V))
        def take(sky_, sun, fire, passes, n):
            s.bg.default_value = 1. if sky_ else 0.; s.sun.hide_render = not sun
            for f in s.fires: f.hide_render = not fire
            s.sc.cycles.samples = n; M._select(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, target='VERTEX_COLORS', use_clear=True); x = np.empty(len(F) * 12, np.float32); me.color_attributes['lit'].data.foreach_get('color', x); x = x.reshape(-1, 4)[:, :3].astype(float); return np.stack([np.bincount(F.ravel(), w * x[:, i], len(V)) / np.maximum(sw, 1e-9) for i in range(3)], 1)
        soft = take(True, False, False, {'DIRECT', 'INDIRECT'}, spp) + take(False, True, False, {'INDIRECT'}, spp); sun = take(False, True, False, {'DIRECT'}, 8); burn = take(False, False, True, {'DIRECT', 'INDIRECT'}, spp) if s.fires and fires else np.zeros_like(soft); bpy.data.objects.remove(o); return soft, sun, burn

@njit(parallel=True, fastmath=True, cache=True)
def _smooth(img, pos, nrm, ok, step_, sig, out):
    H, W, C = img.shape
    for y in prange(H):
        for x in range(W):
            if not ok[y, x]: continue
            acc = np.zeros(C); tw = 0.0
            for dy in range(-2, 3):
                for dx in range(-2, 3):
                    j, i = y + dy * step_, x + dx * step_
                    if j < 0 or i < 0 or j >= H or i >= W or not ok[j, i]: continue
                    d = 0.0; nn = 0.0
                    for q in range(3): d += (pos[j, i, q] - pos[y, x, q]) ** 2; nn += nrm[j, i, q] * nrm[y, x, q]
                    if nn < .5: continue
                    w = np.exp(-d / (sig * sig)) * nn ** 8 * np.exp(-(dy * dy + dx * dx) / 4.0)
                    for q in range(C): acc[q] += w * img[j, i, q]
                    tw += w
            for q in range(C): out[y, x, q] = acc[q] / tw
def smooth(img, pos, nrm, ok, texel, rounds):
    img = img.astype(np.float64)
    for r in range(rounds): o = img.copy(); _smooth(img, pos, nrm, ok, 2 ** r, texel * 2 ** r * 2.6, o); img = o
    return img

DAYLIT = ('gor', *WONDERS, *WALLS, 'yard', 'plain', 'passage', 'bridge', 'garden', 'valley', 'shore', 'dara', 'desert')
def shine(id, mats, Mt, P, N, uv, size, b, spp, L):
        soft = L.take(True, False, False, {'DIRECT', 'INDIRECT'}, spp); say('sky light'); soft += L.take(False, True, False, {'INDIRECT'}, spp); say('bounced sun'); sun = L.take(False, True, False, {'DIRECT'}, max(4, spp // 6)); say('sun'); burn = L.take(False, False, True, {'DIRECT', 'INDIRECT'}, spp) if L.fires and id not in DAYLIT else np.zeros_like(soft); say('fires'); np.savez(f'{RAW}/bake_{id}_{size}.npz', soft=soft, sun=sun, burn=burn); return soft, sun, burn

CRUMBS = ('town', 'mill')                                              # walls broken brick by brick: thousands of little faces, which must be packed the quick way
def go(id, size=1024, spp=32):
    if id == 'temple': MATS['ground'] = dict(c='t_snow', span=4., rough=.8, floor=1)
    b = getattr(places if id in ('yard', 'temple', 'vault') else wonders if id in WONDERS else wonders2 if id in MORE else walls if id in WALLS else lands, id)(); b.cards = getattr(b, 'cards', []); dr = W.dress(id, b); mats, Mt, P, N, U, D, I = B.finish(b); say(id, len(P), 'triangles in', len(mats), 'surfaces'); lf = np.isin(Mt, [i for i, m in enumerate(mats) if m in ('frond', 'deadfrond') or m.startswith('h_')]); uv = np.empty(P.shape[:2] + (2,)); q = I[~lf]; u_, q = np.unique(q, return_inverse=True); uv[~lf] = layout(P[~lf], D[~lf], q.reshape(-1, 3), 3. / size, id in CRUMBS) * .99 + .01; uv[lf] = np.array([(.001, .001), (.007, .001), (.004, .007)])      # palm leaves share one patch of light
    say('laid out'); from mathutils.bvhtree import BVHTree; fl = np.isin(Mt, [i for i, m in enumerate(mats) if MATS[m].get('floor') or m in ('flags', 'rock', 'steppe2', 'scrub', 'cliff', 'mound', 'spoil', 'stony2', 'sand2')]) & (N[:, :, 1].mean(1) > .3); fi = np.nonzero(fl)[0]; tree = BVHTree.FromPolygons(P[fl].reshape(-1, 3).tolist(), np.arange(fl.sum() * 3).reshape(-1, 3).tolist())
    def hit(x, z): q = tree.ray_cast((x, 90., z), (0, -1, 0)); return q[0][1] if q[0] is not None else 0.
    things = W.place(dr, hit) if dr else None; marks = W.floor(dr, hit) if dr else None; say('dressed with', len(dr.set) if dr else 0, 'things', len(things[2]) if things else 0, 'triangles,', len(marks[5]) if marks else 0, 'on the ground'); L = Light(id, mats, Mt, P, N, uv, size, getattr(b, 'cards', ()), things); [L.fire(f[:3]) for f in getattr(b, 'fires', [])]
    # corner data -> shared vertices, per surface
    pk = M.Pack(); pk.meta = dict(place=id, mats={}, fires=[list(map(float, f)) for f in getattr(b, 'fires', [])], light=dict(zip(('from', 'tint', 'power'), sky.LIGHT[id]))); whole = []
    for i, m in enumerate(mats):
        s = Mt == i; row = np.concatenate([P[s].reshape(-1, 3), N[s].reshape(-1, 3), U[s].reshape(-1, 2), uv[s].reshape(-1, 2)], 1); _, at, inv = np.unique(np.round(row, 5), axis=0, return_index=True, return_inverse=True); q = M.Mesh.__new__(M.Mesh); r = row[at]; q.v, q.n, q.uv, q.f = r[:, :3], r[:, 3:6], r[:, 6:8], inv.reshape(-1, 3); q.tangents(); tile = q.uv; q.uv = r[:, 8:10]; lo, hi = tile.min(0), tile.max(0)
        pk.meta['mats'][m] = dict({k: v for k, v in MATS[m].items()}, mesh=pk.mesh(q, tile=pk.array(M.q16(tile, lo, hi)), tlo=lo.round(5).tolist(), thi=hi.round(5).tolist())); whole.append(q)
    if getattr(b, 'cards', None):
        c = [np.concatenate([(x[k] if k < 3 or x[k].ndim == 2 else np.repeat(x[k][:, None], 3, 1)) for x in b.cards]) for k in range(4)]; q = M.Mesh.__new__(M.Mesh); q.v, q.n, q.uv = c[0], B.unit(c[1]), c[2]; q.f = np.arange(len(q.v)).reshape(-1, 3); q.t = np.tile(B.A(1, 0, 0), (len(q.v), 1)); q.w = np.ones(len(q.v)); pk.meta['leaf'] = pk.mesh(q, col=pk.array(np.round((c[3] if c[3].ndim == 2 else np.repeat(c[3][:, None], 3, 1)).clip(0, 1) * 255).astype('u1')))
    # light
    raw = f'{RAW}/bake_{id}_{size}.npz'
    if '--again' in sys.argv and os.path.exists(raw): z = np.load(raw); soft, sun, burn = z['soft'], z['sun'], z['burn']; say('light from last time')
    else: soft, sun, burn = shine(id, mats, Mt, P, N, uv, size, b, spp, L)
    lit = L.points(things, max(24, spp), id not in DAYLIT) if things else None; say('light on the things')
    q = M.Mesh.__new__(M.Mesh); k = np.cumsum([0] + [len(w.v) for w in whole[:-1]]); q.v, q.n, q.uv, q.t, q.w = [np.concatenate([getattr(w, a) for w in whole]) for a in ('v', 'n', 'uv', 't', 'w')]; q.f = np.concatenate([w.f + o for w, o in zip(whole, k)]); r, c, p, n, _, _ = M.texels(q, size, size); ok = np.zeros((size, size), bool); ok[r, c] = True; pos, nrm = np.zeros((size, size, 3)), np.zeros((size, size, 3)); pos[r, c], nrm[r, c] = p, n
    e1 = np.linalg.norm(q.v[q.f[:, 1]] - q.v[q.f[:, 0]], axis=1).sum() / max(1e-9, (np.linalg.norm(q.uv[q.f[:, 1]] - q.uv[q.f[:, 0]], axis=1) * size).sum()); say(f'{e1 * 100:.1f} cm per texel, {ok.mean() * 100:.0f}% used')
    d = np.array(sky.LIGHT[id][0], float); d /= np.linalg.norm(d); cs = (nrm * d).sum(-1); full = np.clip(cs, .02, 1) * sky.LIGHT[id][2] / np.pi * np.mean(sky.LIGHT[id][1]); mask = np.clip(sun.mean(-1) / full, 0, 1) * (cs > .02)
    soft = smooth(soft, pos, nrm, ok, e1, 4); burn = smooth(burn, pos, nrm, ok, e1, 4); mask = smooth(mask[..., None], pos, nrm, ok, e1 * .6, 1)[..., 0]; 
    if lf.any(): fl = ok & (nrm[..., 1] > .9) & (mask > .8); k = max(8, int(size * .008) + 1); day = np.median(soft[fl], 0) if fl.any() else np.median(soft[ok], 0); soft[-k:, :k] = day * .72; mask[-k:, :k] = 1. if fl.any() else 0.; burn[-k:, :k] = 0.; ok[-k:, :k] = True
    top = float(np.percentile(soft[ok], 99.7)); ftop = float(np.percentile(burn[ok].mean(-1), 99.5)) or 1.
    # second picture: sun, firelight, and where plaster has weathered
    if dr:
        E = np.array(sky.LIGHT[id][1]).mean() * sky.LIGHT[id][2] / np.pi; g = pk.meta['kit'] = {}; enc = lambda a: np.round(np.sqrt(np.clip(a, 0, 1)) * 255)
        if things:
            sn = np.clip(lit[1].mean(1) / (np.clip(things[1] @ d, .12, 1) * E), 0, 1); g['names'] = things[4]; g['at'] = pk.array(things[5].astype('<f4')); g['lit'] = pk.array(np.concatenate([enc(lit[0] / top), np.round(sn * 255)[:, None], enc(lit[2].mean(1) / ftop)[:, None]], 1).astype('u1'))
            if dr.own.parts: g['own'] = K.store(pk, dr.whole)
        if marks:
            S = np.zeros((len(marks[0]), 5)); look = lambda I, u, v: I[np.clip(((1 - v) * size).astype(int), 0, size - 1), np.clip((u * size).astype(int), 0, size - 1)]; sd, bd, md = [M.dilate(x_ if x_.ndim == 3 else x_[..., None].repeat(3, 2), ok, 8) for x_ in (soft, burn, mask)]
            for i, pt in enumerate(marks[0]):
                q = tree.ray_cast((pt[0], 90., pt[2]), (0, -1, 0))
                if q[0] is None: S[i, 3] = 255; continue
                k_ = fi[q[2]]; T_ = P[k_][:, [0, 2]]; e = np.linalg.lstsq(np.concatenate([T_.T, np.ones((1, 3))]), np.array([pt[0], pt[2], 1.]), rcond=None)[0]; w = np.clip(e, 0, 1); w /= w.sum(); u, v = w @ uv[k_]; u, v = np.array([u]), np.array([v]); S[i, :3] = enc(look(sd, u, v)[0] / top); S[i, 3] = np.clip(look(md, u, v)[0, 0], 0, 1) * 255; S[i, 4] = enc(look(bd, u, v)[0].mean() / ftop)
            g['marks'] = dict(pos=pk.array(marks[0].astype('<f4')), nrm=pk.array(np.round(np.concatenate([marks[1], np.zeros((len(marks[1]), 1))], 1) * 127).astype('i1')), tan=pk.array(np.round(np.concatenate([marks[2], np.ones((len(marks[2]), 1))], 1) * 127).astype('i1')), uv=pk.array(marks[3].astype('<f4')), lay=pk.array(np.round(marks[4]).astype('u1')), lit=pk.array(np.round(S).astype('u1')), idx=pk.array(marks[5].astype('<u4').ravel()), count=len(marks[0]))
    pk.meta['lm'] = dict(top=top, fire=ftop); A_ = M.dilate(np.clip(soft / top, 0, 1), ok, 8); old = np.zeros((size, size)); old[r, c] = .5 + .95 * fbm(p, .62, 5, 3); X = M.dilate(np.stack([mask, np.sqrt(np.clip(burn.mean(-1) / ftop, 0, 1)), np.clip(old, 0, 1)], -1), ok, 8); a = M.save_image(f'p_{id}_l', A_, 92, True) + M.save_image(f'p_{id}_x', X, 88); say('pictures', a // 1024, 'KB', 'mesh', pk.save('p_' + id) // 1024, 'KB', 'top', round(top, 3), round(ftop, 3))
if __name__ == '__main__': go(sys.argv[1], *[int(a) for a in sys.argv[2:] if a.isdigit()])
