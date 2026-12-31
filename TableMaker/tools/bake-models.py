"""Bakes light and shadow into the textures of a table's models. No AI needed while it runs: one command, the graphics card does the work.
  TableMaker/tools/bake.ps1 -Bake tables/<table>/bake.json -Test     small and rough, to look at first
  TableMaker/tools/bake.ps1 -Bake tables/<table>/bake.json           full quality
bake.json (paths from TableMaker/, like layout.json):
  layout    the table's layout.json: every model in it stands in the scene and casts shadows (not the ones that move or drop)
  out       folder for the results: <model>.png and bake.json's receipt, marks.json
  models    [{ name, paint, match }]: paint = the plain colours without any shading; match = a texture whose brightness you like (the bake is set to it)
  size, samples        [4096, 256]: a texture keeps its paint's size, up to this; -Test uses a quarter of it and 16 samples
  sun       { from: [x, y, z] in table directions, strength [2.5], soft [25 degrees] }; sky [1.0]
Keeps every mesh and its UVs. The builder (lib/bake.cjs) uses the results and stops if a mesh has changed since."""
import bpy, sys, os, json, math, time, hashlib
import numpy as np
from mathutils import Vector, Euler, Matrix
a = sys.argv[sys.argv.index('--')+1:]; test = '--test' in a; TM = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
P = lambda p: os.path.normpath(p if os.path.isabs(p) else os.path.join(TM, p))
C = json.load(open(P(a[0]))); L = json.load(open(P(C['layout']))); size = C.get('size', 4096); samples = 16 if test else C.get('samples', 256); out = P(C['out'])+('-test' if test else ''); os.makedirs(out, exist_ok=True)
t0 = time.time(); K = .01; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; dev = None
for t in ('OPTIX', 'CUDA'):
    try: pr.compute_device_type = t; pr.get_devices()
    except Exception: continue
    if any(d.type == t for d in pr.devices):
        for d in pr.devices: d.use = d.type == t
        dev = t; break
if not dev: raise SystemExit('BAKE no NVIDIA graphics card found: this would take hours on the processor')
sc.cycles.device = 'GPU'; sc.cycles.samples = samples; sc.cycles.max_bounces = 6; print('BAKE on', dev, 'largest', size//(4 if test else 1), 'samples', samples, flush=True)
def mat(name, img=None, color=(.5, .5, .5)):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; b.inputs['Base Color'].default_value = (*color, 1)
    if img: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img, check_existing=True); m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m
def add(q, tex):
    d = json.load(open(P(q['file']))); v, n, f = np.array(d['v'], float), np.array(d['n'], float), np.array(d['f'], int)
    fn = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]]); turn = (fn*n[f].sum(1)).sum(1) > 0          # y is mirrored below, so a face that agrees with its normals has to be turned
    f = np.where(turn[:, None], f[:, ::-1], f)
    if any(k in q for k in ('x', 'y', 'z')):
        R = np.array(Euler([math.radians(q.get(k, 0)) for k in ('rot_x', 'rot_y', 'rot_z')]).to_matrix())*q.get('scale', 1); v = v@R.T+np.array([q.get('x', 0), q.get('y', 0), q.get('z', 0)])
    me = bpy.data.meshes.new(q['name']); me.from_pydata((v*[K, -K, K]).tolist(), [], f.tolist())
    if d.get('t'): uv = np.array(d['t'], float)[np.array([l.vertex_index for l in me.loops])]; me.uv_layers.new().data.foreach_set('uv', uv.ravel())
    me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); me.update(); o = bpy.data.objects.new(q['name'], me); sc.collection.objects.link(o); me.materials.append(mat(q['name'], tex)); return o, d
want = {m['name']: m for m in C['models']}; got = {}; skip = lambda q: q.get('moves') or q.get('follow_drop') or q.get('drops')
for q in L['models']:
    if q['name'] in want: got[q['name']] = add(q, P(want[q['name']]['paint']))
    elif not skip(q) and os.path.exists(P(q['file'])): add(q, P(q['texture']) if q.get('texture') and os.path.exists(P(q['texture'])) else None)
if set(want)-set(got): raise SystemExit(f'BAKE not in the layout: {sorted(set(want)-set(got))}')
W, H = L['table']['width'], L['table']['height']; pf = (L.get('art') or {}).get('playfield_image') or {}; me = bpy.data.meshes.new('Playfield'); me.from_pydata([(0, 0, 0), (W*K, 0, 0), (W*K, -H*K, 0), (0, -H*K, 0)], [], [(3, 2, 1, 0)]); o = bpy.data.objects.new('Playfield', me); sc.collection.objects.link(o)
img = pf.get('path') and P(pf['path'])
if img and os.path.exists(img):
    im = bpy.data.images.load(img); qd = np.array(pf.get('quad') or [[0, 0], [im.size[0], 0], list(im.size), [0, im.size[1]]], float)/im.size[:]; u = me.uv_layers.new(); [setattr(u.data[l.index], 'uv', (qd[l.vertex_index][0], 1-qd[l.vertex_index][1])) for l in me.loops]
me.materials.append(mat('Playfield', img if img and os.path.exists(img) else None, (.25, .17, .1)))
s = C.get('sun', {}); d = Vector(s.get('from', [-.42, -.5, .76])); d.y *= -1; sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sun.data.energy = s.get('strength', 2.5); sun.data.angle = math.radians(s.get('soft', 25)); sun.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(sun)
w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.95, .97, 1, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = C.get('sky', 1.0)
sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = sc.render.bake.use_pass_color = True; sc.render.bake.margin = max(2, size//512); sc.render.bake.margin_type = 'EXTEND'
srgb = lambda x: np.where(x <= .0031308, x*12.92, 1.055*np.maximum(x, 0)**(1/2.4)-.055); lin = lambda x: np.where(x <= .04045, x/12.92, ((x+.055)/1.055)**2.4)
def read(p): im = bpy.data.images.load(p); z = np.empty(im.size[0]*im.size[1]*4, np.float32); im.pixels.foreach_get(z); return z.reshape(im.size[1], im.size[0], 4)[..., :3].astype(float)
marks = {}
for name, (o, d) in got.items():
    t1 = time.time(); src = bpy.data.images.load(P(want[name]['paint']), check_existing=True); big = max(src.size); bw, bh = [max(16, round(min(size, big)/(4 if test else 1)*k/big)) for k in src.size]
    im = bpy.data.images.new(name, bw, bh, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); nt = o.data.materials[0].node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = im
    for x in nt.nodes: x.select = False
    n.select = True; nt.nodes.active = n
    for x in bpy.context.view_layer.objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='DIFFUSE')
    z = np.empty(bw*bh*4, np.float32); im.pixels.foreach_get(z); z = z.reshape(bh, bw, 4); rgb = z[..., :3].astype(float); lum = rgb.mean(-1); hit = lum > 1e-4
    if hit.mean() < .02: raise SystemExit(f'BAKE {name} came out black: check that its faces point outwards')
    if want[name].get('match'): m = lin(read(P(want[name]['match']))).mean(-1); m = m[m > lin(np.array(.04))]; rgb *= np.percentile(m, 60)/np.percentile(lum[lum > lin(np.array(.04))*lum.max()], 60)
    # never baked (outside the shape, or buried in another part): the plain paint, a little dark. Black there bleeds into thin parts at a distance
    pc = np.empty(src.size[0]*src.size[1]*4, np.float32); src.pixels.foreach_get(pc); pc = pc.reshape(src.size[1], src.size[0], 4)[(np.arange(bh)*src.size[1]//bh)][:, (np.arange(bw)*src.size[0]//bw), :3]; pc = lin(pc.astype(float))
    ok = hit & (pc.mean(-1) > 1e-4); rgb = np.where(hit[..., None], rgb, pc*.7*np.median(rgb[ok].mean(-1)/pc[ok].mean(-1)))
    res = bpy.data.images.new(name+'_out', bw, bh, alpha=False); res.colorspace_settings.name = 'Non-Color'; px = np.ones((bh, bw, 4), np.float32); px[..., :3] = srgb(rgb).clip(0, 1); res.pixels.foreach_set(px.ravel()); f = os.path.join(out, name+'.png'); res.filepath_raw = f; res.file_format = 'PNG'; res.save()
    marks[name] = dict(texture=os.path.relpath(f, TM).replace('\\', '/'), mesh=hashlib.sha256(open(P(next(q for q in L['models'] if q['name'] == name)['file']), 'rb').read().replace(b'\r\n', b'\n')).hexdigest()[:16]); print(f'BAKE {name} {bw}x{bh} {time.time()-t1:.0f} s', flush=True)
json.dump(dict(test=test, samples=samples, models=marks), open(os.path.join(out, 'marks.json'), 'w'), indent=1); print(f'BAKE done in {time.time()-t0:.0f} s -> {out}')
