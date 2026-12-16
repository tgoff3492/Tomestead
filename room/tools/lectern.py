# A carved walnut lectern for the magic tome: a cross-foot base on bun feet, a turned baluster column
# with a brass collar, a moulded capital and a sloping book desk with a front ledge and side gallery.
# Front (the reader's side) is -Y; the desk slopes down toward it at 0.32 rad, its top 0.92 m up at the
# centre, to carry the tome exactly where the room already draws it. Exported as glTF (Y up, front +Z).
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix
out = sys.argv[sys.argv.index('--') + 1]
TEX = '/home/claude/ph/walnut2/'   # Poly Haven walnut_veneer, diffuse deepened to a dark polished walnut
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def mat_walnut():
    m = bpy.data.materials.new('walnut'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    def img(name, cs):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(TEX + name); n.image.colorspace_settings.name = cs; return n
    d = img('Diffuse.jpg', 'sRGB'); r = img('Rough.jpg', 'Non-Color'); nm = img('nor_gl.jpg', 'Non-Color')
    nt.links.new(d.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(r.outputs['Color'], b.inputs['Roughness'])
    nn = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(nm.outputs['Color'], nn.inputs['Color']); nt.links.new(nn.outputs['Normal'], b.inputs['Normal'])
    return m
def mat_brass():
    m = bpy.data.materials.new('brass'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.78, 0.56, 0.26, 1); b.inputs['Metallic'].default_value = 1.0; b.inputs['Roughness'].default_value = 0.32
    return m
W, B = mat_walnut(), mat_brass()
parts = []
def finish(o, m, bevel=0.004, segs=2, uv=True):
    o.data.materials.append(m)
    if bevel:
        md = o.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = segs; md.limit_method = 'ANGLE'
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    if uv:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.cube_project(cube_size=0.5); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    o.select_set(False); parts.append(o); return o
def box(name, sx, sy, sz, loc, m=W, rot=None, bevel=0.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name
    o.scale = (sx, sy, sz)
    if rot: o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return finish(o, m, bevel)
def lathe(name, prof, m=W, segs=40):
    # prof: [(radius, z), ...] from bottom to top
    bm = bmesh.new()
    rings = []
    for (r, z) in prof:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)]
        rings.append(ring)
    for a, c in zip(rings, rings[1:]):
        for i in range(segs):
            bm.faces.new((a[i], a[(i + 1) % segs], c[(i + 1) % segs], c[i]))
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    o.data.materials.append(m)
    # cylinder-style UVs: around × up, so the grain runs up the column
    import bmesh as bm2
    b = bm2.new(); b.from_mesh(me); uvl = b.loops.layers.uv.new('UVMap')
    for f in b.faces:
        for l in f.loops:
            v = l.vert.co; l[uvl].uv = ((math.atan2(v.y, v.x) / (2 * math.pi) + 0.5) * 0.6, v.z * 1.4)
    b.to_mesh(me); b.free()
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.shade_smooth(); o.select_set(False); parts.append(o); return o

# ---- the base: two crossed, shaped feet on bun feet
for k, ang in enumerate((math.radians(45), math.radians(-45))):
    bm = bmesh.new()
    L, H0, H1, T = 0.31, 0.07, 0.035, 0.055       # half length, height at the middle and at the toe, thickness
    pts = [(-L, 0.0), (L, 0.0), (L, H1), (L - 0.05, H1 + 0.012), (0.09, H0 - 0.004), (0, H0), (-0.09, H0 - 0.004), (-L + 0.05, H1 + 0.012), (-L, H1)]
    vf = [bm.verts.new((x, -T / 2, z)) for x, z in pts]; vb = [bm.verts.new((x, T / 2, z)) for x, z in pts]
    bm.faces.new(vf); bm.faces.new(list(reversed(vb)))
    n = len(pts)
    for i in range(n): bm.faces.new((vf[i], vb[i], vb[(i + 1) % n], vf[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('foot'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('foot%d' % k, me); sc.collection.objects.link(o)
    o.location.z = 0.022; o.rotation_euler.z = ang
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.select_set(False)
    finish(o, W, bevel=0.006, segs=3)
    for s in (-1, 1):
        x, y = s * 0.27 * math.cos(ang), s * 0.27 * math.sin(ang)
        bun = lathe('bun', [(0.0, 0.0), (0.022, 0.0), (0.03, 0.008), (0.032, 0.014), (0.026, 0.022), (0.0, 0.022)], segs=24)
        bun.location = (x, y, 0)
# ---- plinth block where the feet cross
box('plinth', 0.15, 0.15, 0.06, (0, 0, 0.108), bevel=0.008)
box('plinth_top', 0.12, 0.12, 0.02, (0, 0, 0.148), bevel=0.006)
# ---- the turned baluster column
prof = [(0.05, 0.158), (0.05, 0.17), (0.042, 0.178), (0.038, 0.19), (0.046, 0.205), (0.06, 0.24), (0.068, 0.29), (0.066, 0.33),
        (0.055, 0.37), (0.04, 0.42), (0.03, 0.48), (0.026, 0.56), (0.027, 0.62), (0.031, 0.64), (0.038, 0.655), (0.031, 0.67),
        (0.027, 0.69), (0.028, 0.73), (0.035, 0.75), (0.044, 0.765), (0.046, 0.775), (0.0, 0.776)]
lathe('column', prof, segs=40)
lathe('collar', [(0.0, 0.634), (0.034, 0.634), (0.041, 0.642), (0.041, 0.668), (0.034, 0.676), (0.0, 0.676)], m=B, segs=40)
# ---- the capital: a moulded block, then a square neck under the desk
box('cap1', 0.13, 0.13, 0.02, (0, 0, 0.785), bevel=0.006)
box('cap2', 0.11, 0.11, 0.03, (0, 0, 0.81), bevel=0.005)
# ---- the desk: an apron box, tilted, with the board on it, a ledge at the front and a gallery each side
tilt = 0.32
R = Matrix.Rotation(tilt, 4, 'X')
top_c = Vector((0, 0, 0.92))                 # the board's top surface at the centre
def desk_part(name, sx, sy, sz, local, m=W, bevel=0.004):
    # local: the part's centre in the desk's own frame (z up from the board's top surface)
    p = top_c + (R @ Vector(local))
    return box(name, sx, sy, sz, tuple(p), m=m, rot=(tilt, 0, 0), bevel=bevel)
desk_part('board', 0.56, 0.42, 0.024, (0, 0, -0.012), bevel=0.006)
desk_part('apron', 0.44, 0.30, 0.07, (0, 0.02, -0.06), bevel=0.006)
# the apron's moulding: a slightly bigger, thin band under the board
desk_part('apron_band', 0.47, 0.33, 0.012, (0, 0.02, -0.029), bevel=0.004)
desk_part('ledge', 0.56, 0.028, 0.045, (0, -0.205, 0.012), bevel=0.005)
for s in (-1, 1):
    desk_part('gallery', 0.02, 0.36, 0.03, (s * 0.27, 0.02, 0.01), bevel=0.004)
    desk_part('ledge_cap', 0.032, 0.036, 0.012, (s * 0.27, -0.205, 0.04), m=B, bevel=0.003)
# a brass book-rest strip along the ledge
desk_part('rest', 0.48, 0.008, 0.01, (0, -0.19, 0.036), m=B, bevel=0.002)
# the support: from the capital up into the apron
box('neck', 0.09, 0.09, 0.06, (0, 0, 0.84), bevel=0.004)

# join by material, origin at the floor centre, then export
bpy.ops.object.select_all(action='DESELECT')
groups = [[o for o in parts if o.data.materials[0] == m] for m in (W, B)]
for objs in groups:
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); bpy.ops.object.select_all(action='DESELECT')
for o in sc.objects: o.data.name = o.name
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_image_format='JPEG')
print('ok', [(o.name, len(o.data.polygons)) for o in sc.objects])
