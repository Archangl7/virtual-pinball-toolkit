# Bake a visual part's whole look (colour, light, shadow, bounce, emission) into ONE texture for VPX, and export the
# part as one TableMaker model mesh with UVs. VPX lights a static primitive flatly, so the shading has to be baked.
#
#   blender -b <file.blend> --python bake_visual_part.py -- <collection> <out_dir> <Prefix> [size=4096] [samples=128]
#
# Writes <out_dir>/<Prefix>_baked.png, <out_dir>/<Prefix>_baked.json (TableMaker mesh: v, n, f, t in VPX units) and
# <out_dir>/<Prefix>_bake-check.png (a Cycles render of the baked result, emission-only, for a quick look).
# Place it with L.models: { name, file: <Prefix>_baked.json, material: <a plain white-ish material>, texture: <png> }.
#
# What it does: copies the collection's meshes, joins them, unwraps one UV map (Smart UV Project), gives the rock
# material some colour variation and bump, hides the rest of the scene behind a neutral ground, lights it like a
# playfield under GI (warm sun from the player's side above, a soft area light, dim world), and bakes COMBINED on the
# GPU (OptiX, then CUDA, else CPU). Gem Cavern 2 cave, 2026-12-20.
import bpy, sys, os, math, json
args = sys.argv[sys.argv.index('--') + 1:]
col_name, out_dir, prefix = args[:3]
size = int(args[3]) if len(args) > 3 else 4096
samples = int(args[4]) if len(args) > 4 else 128
os.makedirs(out_dir, exist_ok=True)
sc = bpy.context.scene

# GPU (the portable Blender defaults to the CPU)
dev = 'CPU'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = t; prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == t]
            if gpus:
                for d in prefs.devices: d.use = d.type == t
                dev = t; break
        except Exception: pass
except Exception: pass
sc.render.engine = 'CYCLES'
sc.cycles.device = 'GPU' if dev != 'CPU' else 'CPU'
sc.cycles.samples = samples
print('BAKE device', dev)

col = bpy.data.collections[col_name]
src = [o for o in col.all_objects if o.type == 'MESH']
# hide the rest of the scene's meshes; keep its lights (the blockout's lighting already shows the front well)
for o in sc.objects:
    if o.type != 'LIGHT': o.hide_render = True
print('BAKE scene lights', [o.name for o in sc.objects if o.type == 'LIGHT'])

# one joined copy
work = bpy.data.collections.new('BakeWork'); sc.collection.children.link(work)
copies = []
for o in src:
    c = o.copy(); c.data = o.data.copy(); work.objects.link(c); c.hide_render = False; c.hide_viewport = False; copies.append(c)
with bpy.context.temp_override(active_object=copies[0], object=copies[0], selected_objects=copies, selected_editable_objects=copies):
    bpy.ops.object.join()
obj = copies[0]; obj.name = prefix + '_Baked'
me = obj.data
# faces out: after the EXACT booleans the rock's shell is not closed and its front faced inward: it baked dark while
# the tunnel insides were lit (VPX would light it from the wrong side too). recalc_face_normals and an odd/even ray
# test both fail on an open shell (the parity test flipped faces at random: a black-and-white checker). What works:
# per face, cast rays over both hemispheres and point the face to the side where more rays escape to open air.
import bmesh, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm)
rnd = random.Random(7)
dirs = []
while len(dirs) < 24:
    d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
    if 0.05 < d.length <= 1: dirs.append(d.normalized())
# Face by face, neighbours disagree and Smart UV splits the shell into hundreds of islands (a checker in the bake),
# so first make the winding consistent across each connected piece, then vote per piece (area-weighted).
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.faces.ensure_lookup_table(); bm.normal_update()
seen = set(); flipped = 0; pieces = 0
for f0 in bm.faces:
    if f0.index in seen: continue
    piece = []; stack = [f0]; seen.add(f0.index)
    while stack:
        f = stack.pop(); piece.append(f)
        for e in f.edges:
            for g in e.link_faces:
                if g.index not in seen: seen.add(g.index); stack.append(g)
    vote = 0.0
    for f in piece:
        n = f.normal
        if n.length < 1e-9: continue
        c = f.calc_center_median(); a_ = f.calc_area()
        for d in dirs:
            side = 1 if d.dot(n) >= 0 else -1
            if tree.ray_cast(c + n * side * 1e-4, d)[0] is None: vote += side * a_
    pieces += 1
    if vote < 0:
        for f in piece: f.normal_flip()
        flipped += len(piece)
print('BAKE pieces', pieces)
bm.to_mesh(me); bm.free(); me.update()
print('BAKE faces flipped to point out:', flipped, 'of', len(me.polygons))
# custom split normals (kept from the parts) do not follow a flip: the shading normal then fights the face, and the
# flipped faces bake black (a checker of dark faces). Clear them; smooth shading by angle replaces them.
print('BAKE custom normals before clear:', me.has_custom_normals)
if me.has_custom_normals:
    for o in bpy.context.view_layer.objects: o.select_set(False)
    bpy.context.view_layer.objects.active = obj; obj.select_set(True)
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
for m in list(obj.modifiers):
    if m.type == 'NODES' and 'Smooth' in m.name: obj.modifiers.remove(m)
for pl in me.polygons: pl.use_smooth = False
while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
if not me.uv_layers: me.uv_layers.new(name='UVMap')
# headless: a temp_override is not enough for the UV operator (it left every UV at a handful of points); make the
# object the view layer's active, selected object instead
for o in bpy.context.view_layer.objects: o.select_set(False)
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.006, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
uvs = {tuple(round(c, 4) for c in d.uv) for d in me.uv_layers.active.data}
print('BAKE uv points', len(uvs))
if len(uvs) < max(50, len(me.polygons) // 4): raise SystemExit('UV unwrap failed: too few distinct UV points')   # a failed unwrap leaves ~100; a dense clean mesh shares points (18,698 for 22,245 faces)

# rock: gentle colour variation (object-space noise, a 1:100 model so scale is high); no bump (a procedural bump
# baked as hard black and white blocks on the shell)
rock = bpy.data.materials.get('CaveRock')
if rock and rock.use_nodes:
    nt = rock.node_tree; bsdf = nt.nodes.get('Principled BSDF')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    noise = nt.nodes.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 25.0; noise.inputs['Detail'].default_value = 4.0
    nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.35; ramp.color_ramp.elements[1].position = 0.65
    ramp.color_ramp.elements[0].color = (0.13, 0.10, 0.08, 1); ramp.color_ramp.elements[1].color = (0.32, 0.27, 0.22, 1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])

# neutral ground and lights
bpy.ops.mesh.primitive_plane_add(size=1, location=(4.76, -5.0, -0.001)); g = bpy.context.active_object
g.scale = (10, 10, 1); gm = bpy.data.materials.new('BakeGround'); gm.use_nodes = True
gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.09, 0.07, 0.06, 1); g.data.materials.append(gm)
own_lights = [o for o in sc.objects if o.type == 'LIGHT']
w = sc.world
# even sky light on top of the file's lights: every face gets soft, occluded light (creases and tunnel mouths go dark
# on their own), which reads better in VPX than one hard key light (a sun alone left the front face dark)
w = w or bpy.data.worlds.new('BakeWorld'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.85, 0.82, 0.78, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
# tunnel interiors (CaveDark): bake pure black, so an opening reads as deep darkness. Lit dark grey, a closed 95-deep
# tunnel showed its back wall and the ramp ends, and the cave looked shallow (user, 2026-12-20; round 3's open
# tunnel backs had hidden this)
for m in bpy.data.materials:
    if m.name.startswith('CaveDark') and m.use_nodes:
        b = m.node_tree.nodes.get('Principled BSDF')
        if b:
            b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 1.0
            if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = 0.0
            print('BAKE black tunnels:', m.name)
# glowing materials: turned well down for the bake, so they keep their colour but don't tint every surface near them
for m in bpy.data.materials:
    b = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes else None
    if b and 'Emission Strength' in b.inputs and b.inputs['Emission Strength'].default_value > 0.3: b.inputs['Emission Strength'].default_value = 0.3
if not own_lights:   # no lights in the file: add a warm key from the player's side
    sun = bpy.data.objects.new('BakeSun', bpy.data.lights.new('BakeSun', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 3.2; sun.data.color = (1.0, 0.92, 0.80); sun.rotation_euler = (math.radians(-42), 0, math.radians(12))
    own_lights = [sun]

# bake target
img = bpy.data.images.new(prefix + '_baked', size, size, alpha=False)
for slot in obj.material_slots:
    m = slot.material
    if not m: continue
    m.use_nodes = True
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img
    for x in m.node_tree.nodes: x.select = False
    n.select = True; m.node_tree.nodes.active = n
# the bake margin must stay inside the gap between UV islands (island_margin 0.006 of the texture), or a neighbour's
# colour bleeds in (a 1024 test with margin 8 smeared gem cyan over the rock)
sc.render.bake.margin = max(1, int(size * 0.006 / 2) - 1)
sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = True
# adding the ground plane made it the active, selected object: put the part back (else the plane is baked)
for o in bpy.context.view_layer.objects: o.select_set(False)
bpy.context.view_layer.objects.active = obj; obj.select_set(True)
bpy.ops.object.bake(type='COMBINED')
png = os.path.join(out_dir, prefix + '_baked.png')
img.filepath_raw = png; img.file_format = 'PNG'; img.save()
print('BAKE image', png)

# export: one mesh, VPX units, per-triangle (flat) normals, UVs per corner
me.calc_loop_triangles(); uv = me.uv_layers.active.data
out = {'v': [], 'n': [], 'f': [], 't': []}
for t in me.loop_triangles:
    n = t.normal; i = len(out['v'])
    for vi, li in zip(t.vertices, t.loops):
        c = me.vertices[vi].co
        out['v'].append([round(c.x * 100, 2), round(-c.y * 100, 2), round(c.z * 100, 2)])
        out['n'].append([round(n.x, 4), round(-n.y, 4), round(n.z, 4)])
        out['t'].append([round(uv[li].uv[0], 5), round(uv[li].uv[1], 5)])
    out['f'].append([i, i + 2, i + 1])   # Blender y -> VPX -y mirrors the handedness
fn = os.path.join(out_dir, prefix + '_baked.json'); json.dump(out, open(fn, 'w'), separators=(',', ':'))
print('BAKE mesh', fn, len(out['f']), 'triangles')

# check render: the baked texture alone (emission) on the joined mesh, seen from the player's side
for slot in obj.material_slots:
    m = slot.material
    if not m: continue
    nt = m.node_tree; tex = nt.nodes.active
    em = nt.nodes.new('ShaderNodeEmission'); outn = nt.nodes.get('Material Output')
    nt.links.new(tex.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs['Emission'], outn.inputs['Surface'])
for l in own_lights: l.hide_render = True
if w and w.use_nodes and 'Background' in w.node_tree.nodes: w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0
cam = bpy.data.objects.new('BakeCam', bpy.data.cameras.new('BakeCam')); sc.collection.objects.link(cam)
cam.location = (4.26, -8.6, 3.6); cam.rotation_euler = (math.radians(62), 0, 0); cam.data.lens = 32
sc.camera = cam; sc.cycles.samples = 16; sc.render.resolution_x, sc.render.resolution_y = 1600, 1000
sc.render.filepath = os.path.join(out_dir, prefix + '_bake-check.png'); bpy.ops.render.render(write_still=True)
print('BAKE DONE')
