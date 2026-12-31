# OBJ (Blender units = VPX units, Z up, as card 001 asks) -> TableMaker mesh JSON {v,n,f,t}: VPX y = -Blender y,
# winding swapped for that mirror, flat per-triangle normals, UVs per corner (same as bake_visual_part.py).
import sys, json, math
src, dst = sys.argv[1], sys.argv[2]
V, VT, out = [], [], {'v': [], 'n': [], 'f': [], 't': []}
for l in open(src):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append(tuple(map(float, p[1:4])))
    elif p[0] == 'vt': VT.append(tuple(map(float, p[1:3])))
    elif p[0] == 'f':
        c = [x.split('/') for x in p[1:]]
        for k in range(1, len(c) - 1):
            tri = [c[0], c[k], c[k + 1]]
            P = [V[int(x[0]) - 1] for x in tri]
            a = [P[1][j] - P[0][j] for j in range(3)]; b = [P[2][j] - P[0][j] for j in range(3)]
            n = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; L = math.sqrt(sum(x*x for x in n)) or 1
            i = len(out['v'])
            for x, q in zip(tri, P):
                out['v'].append([round(q[0], 3), round(-q[1], 3), round(q[2], 3)])
                out['n'].append([round(n[0]/L, 4), round(-n[1]/L, 4), round(n[2]/L, 4)])
                uv = VT[int(x[1]) - 1] if len(x) > 1 and x[1] else (0, 0)
                out['t'].append([round(uv[0], 5), round(uv[1], 5)])
            out['f'].append([i, i + 2, i + 1])
json.dump(out, open(dst, 'w'), separators=(',', ':'))
print('mesh', dst, len(out['f']), 'triangles')
