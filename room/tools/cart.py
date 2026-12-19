# The book cart: a walnut library trolley. Four turned posts with ball finials, two moulded shelves, a
# row of turned spindles at each end, a brass gallery rail along both long sides, turned push bars and
# brass castors with dark tyres. Front (where the spines face) is -Y. Shelf tops at 0.20 and 0.56 m,
# 0.86 m long, to match buildCart() in src/main.js. Run: python3 room/tools/cart.py -- out.glb
import bpy, bmesh, math, sys
out = sys.argv[sys.argv.index('--') + 1]
TEX = '/home/claude/ph/walnut2/'   # Poly Haven walnut_veneer, diffuse deepened to a polished walnut
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def plain(name, col, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m
def walnut():
    m = bpy.data.materials.new('walnut'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    def img(n, cs):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TEX + n); t.image.colorspace_settings.name = cs; return t
    nt.links.new(img('Diffuse.jpg', 'sRGB').outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.42
    nn = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(img('nor_gl5.jpg', 'Non-Color').outputs['Color'], nn.inputs['Color']); nt.links.new(nn.outputs['Normal'], b.inputs['Normal'])
    return m
W, B, T = walnut(), plain('brass', (0.62, 0.42, 0.17), 1.0, 0.34), plain('tyre', (0.02, 0.018, 0.016), 0.0, 0.7)

def link(me, m):
    o = bpy.data.objects.new(me.name, me); sc.collection.objects.link(o); o.data.materials.append(m); return o
def box(sx, sy, sz, loc, m=W, bevel=0.004, segs=3, grain='x'):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = (v.co.x * sx, v.co.y * sy, v.co.z * sz)
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segs, profile=0.6, affect='EDGES')
    uv = bm.loops.layers.uv.new('UVMap'); r = (loc[0] * 3.1 + loc[1] * 1.7 + loc[2] * 2.3) % 1
    for f in bm.faces:
        n = f.normal
        for l in f.loops:
            c = l.vert.co
            a, b = (c.x, c.y) if abs(n.z) > 0.6 else (c.x, c.z) if abs(n.y) > 0.6 else (c.y, c.z)
            if grain == 'z' and abs(n.z) <= 0.6: a, b = b, a
            l[uv].uv = (b * 1.6 + r, a * 1.1 + r)      # the veneer's grain runs up its picture
        f.smooth = True
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free()
    for v in me.vertices: v.co.x += loc[0]; v.co.y += loc[1]; v.co.z += loc[2]
    me.set_sharp_from_angle(angle=math.radians(40)); return link(me, m)
def lathe(prof, loc=(0, 0, 0), m=W, segs=20, axis='z', sharp=38):
    bm = bmesh.new(); rings = []
    for r, z in prof:
        r = max(r, 0.0004); rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)])
    uv = bm.loops.layers.uv.new('UVMap')
    for a, (p, q) in enumerate(zip(rings, rings[1:])):
        for i in range(segs):
            f = bm.faces.new((p[i], p[(i + 1) % segs], q[(i + 1) % segs], q[i])); f.smooth = True
            for l, (u, z) in zip(f.loops, ((i, prof[a][1]), (i + 1, prof[a][1]), (i + 1, prof[a + 1][1]), (i, prof[a + 1][1]))): l[uv].uv = (u / segs * 0.35 + loc[0], z * 1.1 + loc[1])
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    me = bpy.data.meshes.new('lathe'); bm.to_mesh(me); bm.free()
    for v in me.vertices:
        x, y, z = v.co
        if axis == 'x': x, y, z = z, x, y
        elif axis == 'y': x, y, z = x, z, -y
        v.co = (x + loc[0], y + loc[1], z + loc[2])
    me.set_sharp_from_angle(angle=math.radians(sharp)); return link(me, m)

L, D = 0.86, 0.36
PX, PY = L / 2 - 0.022, D / 2 - 0.022
SH = (0.20, 0.56)                        # shelf tops
# ---- shelves: a board with a moulded apron under it
for z in SH:
    box(L - 0.012, D - 0.012, 0.022, (0, 0, z - 0.011), bevel=0.006)
    box(L - 0.05, D - 0.05, 0.026, (0, 0, z - 0.034), bevel=0.005)
# ---- posts: square where the shelves join, turned in between, a ball finial on top
def turned(z0, z1, r=0.0135):
    h = z1 - z0; f = lambda t: z0 + t * h
    return [(0.015, f(0)), (0.0175, f(.02)), (0.0175, f(.045)), (0.011, f(.07)), (0.0095, f(.11)), (0.0125, f(.2)), (r + .003, f(.34)), (r + .0035, f(.42)), (r, f(.55)), (0.0098, f(.78)), (0.009, f(.87)), (0.0125, f(.9)), (0.0165, f(.93)), (0.0165, f(.955)), (0.012, f(.975)), (0.015, f(1))]
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * PX, sy * PY
        for a, b in ((0.085, 0.262), (0.462, 0.622), (0.792, 0.872)): box(0.036, 0.036, b - a, (x, y, (a + b) / 2), bevel=0.004, grain='z')
        lathe(turned(0.262, 0.462), (x, y, 0)); lathe(turned(0.622, 0.792), (x, y, 0))
        lathe([(0.014, 0.872), (0.018, 0.876), (0.018, 0.881), (0.009, 0.887), (0.0085, 0.892), (0.014, 0.898), (0.0185, 0.907), (0.0195, 0.916), (0.0175, 0.926), (0.011, 0.934), (0.0, 0.937)], (x, y, 0))
        # brass castor: a ferrule, a stem, a forked horn and a wheel with a dark tyre
        lathe([(0.0, 0.066), (0.0195, 0.066), (0.0205, 0.07), (0.0205, 0.098), (0.0185, 0.102), (0.0, 0.102)], (x, y, 0), B)
        for s in (-1, 1): box(0.02, 0.0035, 0.046, (x + 0.005, y + s * 0.0125, 0.047), B, bevel=0.0012, segs=1)
        box(0.022, 0.029, 0.005, (x + 0.004, y, 0.068), B, bevel=0.0012, segs=1)
        lathe([(0.018, -0.0095), (0.0245, -0.0095), (0.0285, -0.006), (0.0285, 0.006), (0.0245, 0.0095), (0.018, 0.0095)], (x + 0.008, y, 0.0285), T, 28, 'y')
        lathe([(0.0, -0.0108), (0.019, -0.0102), (0.019, 0.0102), (0.0, 0.0108)], (x + 0.008, y, 0.0285), B, 24, 'y')
# ---- the ends: turned spindles up from each shelf to a rail, and a turned push bar above
def spindle(z0, z1):
    h = z1 - z0; f = lambda t: z0 + t * h
    return [(0.0055, f(0)), (0.0062, f(.12)), (0.0046, f(.17)), (0.0052, f(.25)), (0.0088, f(.48)), (0.0088, f(.54)), (0.0052, f(.76)), (0.0046, f(.83)), (0.0062, f(.88)), (0.0055, f(1))]
for sx in (-1, 1):
    x = sx * PX
    for z0, z1 in ((SH[0], 0.478), (SH[1], 0.808)):
        box(0.02, 2 * PY - 0.03, 0.026, (x, 0, z1 + 0.013), bevel=0.005, grain='x')
        for k in range(5): lathe(spindle(z0 - 0.002, z1 + 0.004), (x, (k - 2) * 0.05, 0), segs=12)
    for sy in (-1, 1): box(0.052, 0.016, 0.024, (x + sx * 0.04, sy * (PY - 0.03), 0.846), B, bevel=0.004)
    p = [(0.0, -PY + 0.006), (0.011, -PY + 0.008), (0.013, -PY + 0.016), (0.0105, -PY + 0.03), (0.0115, -0.07), (0.0145, 0.0), (0.0115, 0.07), (0.0105, PY - 0.03), (0.013, PY - 0.016), (0.011, PY - 0.008), (0.0, PY - 0.006)]
    lathe(p, (x + sx * 0.062, 0, 0.846), W, 20, 'y')
# ---- brass gallery rails along both long sides of each shelf, on little turned stanchions
for z in SH:
    for sy in (-1, 1):
        y = sy * (D / 2 - 0.014)
        for h, r in ((0.052, 0.0042), (0.03, 0.0026)): lathe([(r, -PX + 0.016), (r, PX - 0.016)], (0, y, z + h), B, 10, 'x')
        for k in (-1, 0, 1): lathe([(0.0085, 0), (0.0085, 0.003), (0.004, 0.007), (0.0036, 0.046), (0.0062, 0.049), (0.0066, 0.054), (0.005, 0.059), (0.0, 0.0615)], (k * 0.26, y, z), B, 12)
# ---- join by material and export
for m in (W, B, T):
    bpy.ops.object.select_all(action='DESELECT'); os_ = [o for o in sc.objects if o.data.materials[0] == m]
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]; bpy.ops.object.join(); os_[0].name = 'cart_' + m.name
print('tris', sum(len(p.vertices) - 2 for o in sc.objects for p in o.data.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_image_format='AUTO', export_apply=True)
