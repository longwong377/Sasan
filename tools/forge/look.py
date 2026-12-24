"""Quick pictures of meshes with Cycles, for checking work by eye."""
import math, sys
import bpy, numpy as np
from mathutils import Vector, Matrix

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

# The game is Y up; Blender is Z up. Everything goes in through here.
def b(p):
    p = np.asarray(p, float); return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)

def material(name, color, rough=0.5, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes.get('Principled BSDF')
    n.inputs['Base Color'].default_value = (*color, 1); n.inputs['Roughness'].default_value = rough; n.inputs['Metallic'].default_value = metal
    if kw.get('sss'): n.inputs['Subsurface Weight'].default_value = kw['sss']; n.inputs['Subsurface Radius'].default_value = (0.012, 0.004, 0.002); n.inputs['Subsurface Scale'].default_value = 1.0
    return m

def mesh(name, verts, faces, mat=None, smooth=True, colors=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(x) for x in b(verts)], [], [tuple(int(i) for i in f) for f in faces]); me.update()
    if smooth: me.shade_smooth()
    if colors is not None:
        a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([colors, np.ones((len(colors), 1))], 1).ravel())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o

def vertex_material(name, rough=0.55, metal=0.0, sss=0.0):
    m = material(name, (1, 1, 1), rough, metal, sss=sss); t = m.node_tree
    c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'col'; t.links.new(c.outputs['Color'], t.nodes['Principled BSDF'].inputs['Base Color'])
    return m

def stage(sun=3.0, sky=0.7, sun_dir=(-0.6, -0.9, 0.9), ground=True):
    s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.7, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = sky
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = sun; l.angle = 0.03; l.color = (1, 0.93, 0.82); o = bpy.data.objects.new('sun', l); s.collection.objects.link(o)
    o.rotation_euler = Vector(sun_dir).to_track_quat('Z', 'Y').to_euler()
    if ground:
        g = mesh('ground', np.array([[-8, 0, -8], [8, 0, -8], [8, 0, 8], [-8, 0, 8.]]), [[3, 2, 1, 0]], material('ground', (0.35, 0.34, 0.33), 0.95))

def shoot(path, eye, target, w=900, h=900, lens=50, samples=24, exposure=0.0):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100; s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = exposure
    c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('c', c); s.collection.objects.link(o)
    e, t = Vector(b(np.array(eye))), Vector(b(np.array(target))); o.location = e; o.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler(); s.camera = o
    s.render.image_settings.file_format = 'PNG'; s.render.filepath = path
    bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
