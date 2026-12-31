# Mesh health report for a visual part (per object in a collection), for feedback to whoever modelled it (Gemini).
# Usage: blender -b <file.blend> --python mesh_health.py -- <collection> <out.json>
# Per object: triangles, separate pieces, open (boundary) edges, non-manifold edges (3+ faces), zero-area faces,
# and how many faces point INTO the solid: the same test bake_visual_part.py uses (consistent winding per piece,
# then a vote on which side more rays escape to open air). Inward faces bake dark and VPX lights them wrong.
import bpy, bmesh, sys, json, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:]
coll_name, out_path = argv[0], argv[1]
coll = bpy.data.collections[coll_name]
dg = bpy.context.evaluated_depsgraph_get()

rnd = random.Random(7)
dirs = []
while len(dirs) < 24:
    d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
    if 0.05 < d.length <= 1: dirs.append(d.normalized())

# one tree of everything, so rays see the other parts too (a face against another part is not "open air")
all_bm = bmesh.new()
for o in coll.all_objects:
    if o.type != 'MESH': continue
    m = o.evaluated_get(dg).to_mesh(); m.transform(o.matrix_world); all_bm.from_mesh(m); o.evaluated_get(dg).to_mesh_clear()
tree = BVHTree.FromBMesh(all_bm)

def vpx(co):   # Blender -> VPX units
    return [round(co.x * 100), round(-co.y * 100), round(co.z * 100)]

report = {}
for o in coll.all_objects:
    if o.type != 'MESH': continue
    m = o.evaluated_get(dg).to_mesh(); m.transform(o.matrix_world)
    bm = bmesh.new(); bm.from_mesh(m); o.evaluated_get(dg).to_mesh_clear()
    bm.faces.ensure_lookup_table(); bm.normal_update()
    tris = sum(len(f.verts) - 2 for f in bm.faces)
    boundary = [e for e in bm.edges if len(e.link_faces) == 1]
    nonman = [e for e in bm.edges if len(e.link_faces) > 2]
    zero = [f for f in bm.faces if f.calc_area() < 1e-8]
    # as modelled: faces whose own normal points to the side with less open air
    inward = []
    for f in bm.faces:
        n = f.normal
        if n.length < 1e-9: continue
        c = f.calc_center_median(); out = inn = 0
        for d in dirs:
            side = 1 if d.dot(n) >= 0 else -1
            if tree.ray_cast(c + n * side * 1e-4, d)[0] is None:
                if side > 0: out += 1
                else: inn += 1
        if inn > out + 2: inward.append(f)
    # where they are: bounding boxes in VPX units of the inward faces, by rough region
    def box(fs):
        if not fs: return None
        cs = [f.calc_center_median() for f in fs]
        xs = [vpx(c) for c in cs]
        return {'x': [min(p[0] for p in xs), max(p[0] for p in xs)], 'y': [min(p[1] for p in xs), max(p[1] for p in xs)], 'z': [min(p[2] for p in xs), max(p[2] for p in xs)]}
    # open edges grouped into connected loops, each with its centre and z range (VPX units): an open bottom at z 0
    # is harmless (it sits on the playfield); holes anywhere else show in VR and break the bake
    loops = []; left = set(boundary)
    while left:
        e0 = left.pop(); grp = [e0]; stack = [e0]
        while stack:
            e = stack.pop()
            for v in e.verts:
                for g in v.link_edges:
                    if g in left: left.remove(g); grp.append(g); stack.append(g)
        cs = [vpx((e.verts[0].co + e.verts[1].co) / 2) for e in grp]
        loops.append({'edges': len(grp), 'centre': [round(sum(c[i] for c in cs) / len(cs)) for i in range(3)], 'z': [min(c[2] for c in cs), max(c[2] for c in cs)]})
    loops.sort(key=lambda l: -l['edges'])
    nm = [vpx((e.verts[0].co + e.verts[1].co) / 2) for e in nonman]
    pieces = 0; seen = set()
    for f0 in bm.faces:
        if f0.index in seen: continue
        pieces += 1; stack = [f0]; seen.add(f0.index)
        while stack:
            f = stack.pop()
            for e in f.edges:
                for g in e.link_faces:
                    if g.index not in seen: seen.add(g.index); stack.append(g)
    report[o.name] = {
        'material': o.active_material.name if o.active_material else None,
        'triangles': tris, 'pieces': pieces,
        'open_edges': len(boundary), 'nonmanifold_edges': len(nonman), 'zero_area_faces': len(zero),
        'faces': len(bm.faces), 'faces_pointing_inward': len(inward), 'inward_box_vpx': box(inward),
        'uv_maps': [u.name for u in o.data.uv_layers], 'open_loops': loops, 'nonmanifold_at_vpx': nm,
    }
    bm.free()

for k, v in report.items(): print('HEALTH', k, json.dumps(v))
json.dump(report, open(out_path, 'w'), indent=1)
print('HEALTH DONE', out_path)
