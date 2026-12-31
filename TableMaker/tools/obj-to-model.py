"""An OBJ (Codex's assets: 1 unit = 1 VPX unit, Z up, table y = -OBJ y) -> the builder's model JSON {v, n, f, t}.
Each distinct v/vt/vn corner becomes one vertex. Usage (repo root):
  python -I TableMaker/tools/obj-to-model.py assets/cave-cliff/cave-cliff.obj TableMaker/tables/gemcavern2/models/CaveCliff.json [--keep-y]
--keep-y: the OBJ already uses table y (no mirror)."""
import json, sys
src, dst = sys.argv[1], sys.argv[2]; flip = '--keep-y' not in sys.argv
P, TX, NM, V, N, T, F, seen = [], [], [], [], [], [], [], {}
for line in open(src, encoding='utf-8'):
    k, *a = line.split() or ['']
    if k == 'v': x, y, z = map(float, a[:3]); P.append((x, -y if flip else y, z))
    elif k == 'vt': TX.append((float(a[0]), float(a[1])))
    elif k == 'vn': x, y, z = map(float, a[:3]); NM.append((x, -y if flip else y, z))
    elif k == 'f':
        ids = []
        for c in a:
            p = (c.split('/') + ['', ''])[:3]; key = tuple(p)
            if key not in seen:
                seen[key] = len(V); i = int(p[0]) - 1; V.append([round(c, 3) for c in P[i]])
                T.append([round(c, 5) for c in TX[int(p[1]) - 1]] if p[1] else [0, 0]); N.append([round(c, 4) for c in NM[int(p[2]) - 1]] if p[2] else [0, 0, 1])
            ids.append(seen[key])
        for j in range(1, len(ids) - 1): F.append([ids[0], ids[j + 1], ids[j]] if flip else [ids[0], ids[j], ids[j + 1]])  # a mirror turns the winding round
json.dump(dict(v=V, n=N, f=F, t=T), open(dst, 'w')); print(dst, len(V), 'verts', len(F), 'faces')
