"""Looks at clay before it becomes a model: python clay_view.py out.png [angle,...]"""
import sys, bpy, numpy as np, math
import man, face, mesh as M
from sdf import Clay
def scene(v, f, eyes=True, col=(.55, .33, .22), size=520, angles=(0, 35, 90), out='o', at=(0, 1.645, -.01), dist=.62, spp=24, lens=85):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = False; s.render.resolution_x = size; s.render.resolution_y = int(size * 1.2); s.view_settings.view_transform = 'AgX'
    Q = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1); o = M._obj(Q(v), f); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; m = bpy.data.materials.new('s'); m.use_nodes = True; B = m.node_tree.nodes['Principled BSDF']; B.inputs['Base Color'].default_value = (*col, 1); B.inputs['Roughness'].default_value = .5; o.data.materials.append(m)
    if eyes:
        for q in (1, -1): bpy.ops.mesh.primitive_uv_sphere_add(radius=face.BALL, location=(face.EYE[0] * q, -face.EYE[2], face.EYE[1])); e = bpy.context.object; bpy.ops.object.shade_smooth(); k = bpy.data.materials.new('e'); k.use_nodes = True; k.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.6, .57, .52, 1); k.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .1; e.data.materials.append(k)
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .38, .45, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
    L = bpy.data.lights.new('k', 'AREA'); L.energy = 14; L.size = .5; lo = bpy.data.objects.new('k', L); lo.location = (-.8, 1.0, 2.5); s.collection.objects.link(lo); from mathutils import Vector; lo.rotation_euler = (Vector((0, 0, 1.64)) - lo.location).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.cameras.new('c'); c.lens = lens; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co; T = Vector((at[0], -at[2], at[1]))
    for i, a in enumerate(angles):
        r = math.radians(a); co.location = T + Vector((-math.sin(r) * dist, math.cos(r) * dist, .01)); co.rotation_euler = (T - co.location).to_track_quat('-Z', 'Y').to_euler(); s.render.filepath = f'{out}_{i}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    X, Y, Z = face.grid(); k = Y > 1.42; c = Clay(X, Y[k], Z); man.neck(c); face.head(c, True); print(c.d.shape); v, f = c.mesh(); keep = v[f][:, :, 0].max(1) > .0005; F = f; v2 = np.concatenate([v, v * [-1, 1, 1]]); f2 = np.concatenate([f, f[:, ::-1] + len(v)])
    A = [float(a) for a in (sys.argv[2] if len(sys.argv) > 2 else '0,35,90').split(',')]; scene(v2, f2[:, ::-1], out=sys.argv[1], angles=A)
