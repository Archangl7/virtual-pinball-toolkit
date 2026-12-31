# Export the meshes of one Blender collection as TableMaker model JSON (VPX units), one file per material.
# Blender units are the blockout's: VPX = (x * 100, -y * 100, z * 100). Flat-shaded triangles (normals per face).
# Usage: blender -b <file.blend> --python export_vpx_mesh.py -- <collection> <outdir> <prefix>
#   writes <outdir>/<prefix>_<Material>.json  { "v": [[x,y,z]...], "n": [[nx,ny,nz]...], "f": [[a,b,c]...] }
# TableMaker places each with a "models" entry (lib/build.cjs), as a non-collidable static primitive.
import bpy, sys, os, json
col, out, prefix = sys.argv[sys.argv.index('--') + 1:]
dg = bpy.context.evaluated_depsgraph_get()
parts = {}
for o in bpy.data.collections[col].all_objects:
    if o.type != 'MESH' or o.hide_render: continue
    me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles()
    mw = o.matrix_world; rot = mw.to_3x3().inverted().transposed()
    for t in me.loop_triangles:
        mat = o.material_slots[t.material_index].material.name if o.material_slots and o.material_slots[t.material_index].material else 'Default'
        p = parts.setdefault(mat, {'v': [], 'n': [], 'f': []})
        n = (rot @ t.normal).normalized()
        i = len(p['v'])
        for vi in t.vertices:
            c = mw @ me.vertices[vi].co
            p['v'].append([round(c.x * 100, 2), round(-c.y * 100, 2), round(c.z * 100, 2)])
            p['n'].append([round(n.x, 4), round(-n.y, 4), round(n.z, 4)])
        # Blender y -> VPX -y mirrors the handedness, so swap the winding back
        p['f'].append([i, i + 2, i + 1])
    o.evaluated_get(dg).to_mesh_clear()
os.makedirs(out, exist_ok=True)
for m, p in parts.items():
    fn = os.path.join(out, f'{prefix}_{m}.json'); json.dump(p, open(fn, 'w'), separators=(',', ':'))
    print(f'EXPORT {fn} {len(p["f"])} triangles')
