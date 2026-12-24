"""Linen and fire pots, built and photographed, for the market. Usage: wares3d.py out_dir"""
import bpy, sys, math, random
OUT = sys.argv[1]; random.seed(4)
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 64; s.cycles.use_denoising = False; s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = 864, 624
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .85, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .4; s.view_settings.view_transform = 'Standard'
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 1.9; l.angle = .12; o = bpy.data.objects.new('sun', l); o.rotation_euler = (math.radians(48), math.radians(-28), math.radians(-20)); s.collection.objects.link(o)
    c = bpy.data.cameras.new('c'); c.lens = 62; c.shift_y = .07; o = bpy.data.objects.new('c', c); o.location = (0, -5.2, 2.9); o.rotation_euler = (math.radians(62.5), 0, 0); s.collection.objects.link(o); s.camera = o; return s
def paint(name, a, b, scale, bump, rough=.95):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, k = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; p.inputs['Roughness'].default_value = rough
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*a, 1); r.color_ramp.elements[1].color = (*b, 1); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7; k.new(t.outputs['Fac'], r.inputs[0]); k.new(r.outputs[0], p.inputs['Base Color'])
    u = n.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; k.new(t.outputs['Fac'], u.inputs['Height']); k.new(u.outputs[0], p.inputs['Normal']); return m
def mesh(name, v, f, mat, smooth=True):
    d = bpy.data.meshes.new(name); d.from_pydata(v, [], f); d.materials.append(mat); o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o)
    for q in d.polygons: q.use_smooth = smooth
    return o
def ribbon(path, width, mat, thick=.018):
    """A strip of cloth along a path in the x/z plane, `width` deep in y, frayed a little at both edges."""
    v, f, n = [], [], 12
    for i, (x, z) in enumerate(path):
        for j in range(n + 1): t = j / n - .5; e = .012 * math.sin(i * .9 + j) + (.02 * math.sin(i * 1.7) if j in (0, n) else 0); v.append((x, t * width + e * (abs(t) > .4), z + .006 * math.sin(j * 2.1 + i * .35)))
    for i in range(len(path) - 1):
        for j in range(n): a = i * (n + 1) + j; f.append((a, a + 1, a + n + 2, a + n + 1))
    o = mesh('cloth', v, f, mat); m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = thick; return o
def coil(turns, r0, gap, tail):
    p = [((r0 + gap * a / (2 * math.pi)) * math.cos(a), (r0 + gap * a / (2 * math.pi)) * math.sin(a)) for a in [k * .16 for k in range(int(turns * 2 * math.pi / .16))]]; R = r0 + gap * turns
    a0 = math.atan2(p[-1][1], p[-1][0]); a = a0
    while (a - a0) < ((-math.pi / 2 - a0) % (2 * math.pi)): a += .12; p.append((R * math.cos(a), R * math.sin(a)))
    x = p[-1][0]; p += [(x + tail * k / 26, -R + .05 * math.sin(k * .42) ** 2 * (k / 26)) for k in range(1, 27)]; return p, R
def linen():
    s = fresh(); m = paint('linen', (.50, .42, .29), (.70, .62, .47), 38, .25); c = paint('cord', (.30, .10, .06), (.42, .15, .08), 60, .3)
    for (x, y, z, turn, turns, tail) in ((-.55, .1, 0, .75, 9, .9), (.62, .35, 0, -.6, 8, .5), (.02, .42, .78, .2, 7, 0)):
        p, R = coil(turns, .05, .043, tail); o = ribbon(p if tail else p[:-26], .78, m); o.location = (x, y, z + R); o.rotation_euler = (0, 0, turn)
        if not tail:
            for q in (-.16, .16): bpy.ops.mesh.primitive_torus_add(major_radius=R + .02, minor_radius=.022, rotation=(math.pi / 2, 0, 0)); t = bpy.context.object; t.data.materials.append(c); t.parent = o; t.location = (0, q, 0)
    s.render.filepath = OUT + '/linen.png'; bpy.ops.render.render(write_still=True)
def pots():
    s = fresh(); m = paint('clay', (.34, .13, .06), (.50, .22, .11), 9, .12, .8); c = paint('cloth', (.55, .47, .34), (.72, .64, .5), 30, .3)
    prof = [(0, 0), (.20, 0), (.24, .03), (.36, .16), (.44, .34), (.46, .5), (.41, .66), (.29, .78), (.17, .84), (.14, .90), (.15, .95), (.19, .99), (.18, 1.01), (.13, .98), (.10, .93), (0, .93)]
    for x, y, r in ((-.52, 0, .1), (.52, .12, 1.2), (0, .85, 2)):
        n, v, f = 48, [], []
        for i, (a, z) in enumerate(prof):
            for j in range(n): t = 2 * math.pi * j / n; w = 1 + .012 * math.sin(3 * t + r) + (.012 if i % 2 and 3 < i < 9 else 0); v.append((a * w * math.cos(t), a * w * math.sin(t), z))
        for i in range(len(prof) - 1):
            for j in range(n): f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        o = mesh('pot', v, f, m); g = o.modifiers.new('s', 'SUBSURF'); g.render_levels = 2; o.location = (x, y, 0); o.rotation_euler = (0, 0, r)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.15, location=(x, y, 1.02), segments=24, ring_count=12); q = bpy.context.object; q.scale = (1, 1, .75); q.data.materials.append(c)
        w = [((k / 20) * .30 * math.sin(k * .3 + r) * .5, 1.05 + .26 * k / 20) for k in range(21)]; b = ribbon(w, .07, c); b.location = (x, y, 0); b.rotation_euler = (0, 0, r)
    s.render.filepath = OUT + '/pots.png'; bpy.ops.render.render(write_still=True)
linen(); pots()
