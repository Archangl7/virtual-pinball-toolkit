"""Top-down preview of a generated table, drawn from its staged game items (TableMaker/tables/<t>/.work/stage).

Usage: python preview.py <stage dir> <out.png> [--plan <ramp-test.vbs>] [--grid] [--blank] [--art <playfield image> | --outline] [--scale 0.8]
Walls are filled polygons (slingshot kick edges in red), flippers are drawn at rest, bumpers/rollovers/targets/kickers
as circles and boxes, labelled by name. With --grid a coordinate grid (every 50 units, labelled every 100) is drawn
under everything, so a sketch drawn on the image can be read back as table coordinates. With --plan the generated test shots are drawn as arrows (sweep shots in grey).
"""
import json, math, os, re, sys
from PIL import Image, ImageDraw

stage, out = sys.argv[1], sys.argv[2]
plan = sys.argv[sys.argv.index('--plan') + 1] if '--plan' in sys.argv else None
grid = '--grid' in sys.argv
# --blank: only the cabinet (outer rails, shooter lane, plunger, ball release), for drawing a new table on.
blank = '--blank' in sys.argv
CABINET = ('OuterRail', 'ShooterDivider', 'LowerStop', 'Plunger', 'BallRelease')
gd = json.load(open(os.path.join(stage, 'gamedata.json')))
S = float(sys.argv[sys.argv.index('--scale') + 1]) if '--scale' in sys.argv else 0.4
W, H = int(gd['right'] * S) + 20, int(gd['bottom'] * S) + 20
im = Image.new('RGB', (W, H), (208, 172, 123))
# --art <image>: the playfield image under everything, stretched to the table as VPX does; parts drawn as outlines only
art = sys.argv[sys.argv.index('--art') + 1] if '--art' in sys.argv else None
# --outline: the same line drawing on white, with names, as a template for an artist (no image under it)
outline = '--outline' in sys.argv
if outline: art = ''
if outline: im = Image.new('RGB', (W, H), (255, 255, 255))
# --art-h <units>: the image covers the table from the top down to this y only (art drawn for a shorter table)
elif art: im.paste(Image.open(art).convert('RGB').resize((int(gd['right'] * S), int(float(sys.argv[sys.argv.index('--art-h') + 1] if '--art-h' in sys.argv else gd['bottom']) * S)), Image.LANCZOS), (10, 10))
_gridlabels = []
if grid:
    _g = ImageDraw.Draw(im)
    for v in range(0, int(gd['right']) + 1, 50):
        _g.line([(10 + v * S, 10), (10 + v * S, 10 + gd['bottom'] * S)], fill=(150, 120, 80) if v % 100 == 0 else (185, 152, 105), width=1)
        if v % 100 == 0: _gridlabels.append((10 + v * S - 8, 0, str(v)))
    for v in range(0, int(gd['bottom']) + 1, 50):
        _g.line([(10, 10 + v * S), (10 + gd['right'] * S, 10 + v * S)], fill=(150, 120, 80) if v % 100 == 0 else (185, 152, 105), width=1)
        if v % 100 == 0: _gridlabels.append((12, 10 + v * S - 11, str(v)))
d = ImageDraw.Draw(im)
P = lambda x, y: (10 + x * S, 10 + y * S)
labels = []
for f in sorted(os.listdir(os.path.join(stage, 'gameitems'))):
    if not f.endswith('.json'):
        continue
    t = f.split('.')[0]
    o = json.load(open(os.path.join(stage, 'gameitems', f)))[t]
    n = o.get('name', '')
    if blank and not n.startswith(CABINET):
        continue
    if t == 'Ramp':
        pts = [P(p['x'], p['y']) for p in o['drag_points']]
        if not art: d.line(pts, fill=(150, 155, 165), width=max(2, int(o.get('width_bottom', 60) * S)), joint='curve')
        d.line(pts, fill=(0, 120, 200) if outline else (0, 230, 255) if art else (90, 95, 105), width=2)
        labels.append((*pts[len(pts) // 2], n))
        continue
    if t == 'Wall':
        pts = [P(p['x'], p['y']) for p in o['drag_points']]
        if art is not None: d.polygon(pts, outline=(40, 40, 40) if outline else (255, 230, 0), width=2 if outline else 1)
        else: d.polygon(pts, fill=(36, 49, 66) if o.get('top_material') != 'Sling Rubber' else (121, 59, 55))
        for i, p in enumerate(o['drag_points']):
            if p.get('is_slingshot'):
                d.line([pts[i], pts[(i + 1) % len(pts)]], fill=(255, 40, 40), width=3)
        if not n.startswith('OuterRail') and n not in ('LowerStop',):
            cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
            labels.append((cx, cy, n))
    elif t == 'Flipper':
        c, a, L = o['center'], math.radians(o['start_angle']), o['flipper_radius_max']
        tip = (c['x'] + math.sin(a) * L, c['y'] - math.cos(a) * L)
        d.line([P(c['x'], c['y']), P(*tip)], fill=(240, 240, 240), width=int(30 * S))
        a2 = math.radians(o['end_angle']); tip2 = (c['x'] + math.sin(a2) * L, c['y'] - math.cos(a2) * L)
        d.line([P(c['x'], c['y']), P(*tip2)], fill=(160, 160, 160), width=1)
        labels.append((*P(c['x'], c['y'] + 40), n))
    elif t in ('Bumper', 'Kicker', 'Trigger'):
        c, r = o['center'], o['radius']
        col = {'Bumper': (240, 240, 255), 'Kicker': (50, 49, 57), 'Trigger': (230, 200, 60)}[t]
        if outline: col = {'Bumper': (120, 0, 160), 'Kicker': (0, 0, 0), 'Trigger': (200, 120, 0)}[t]
        d.ellipse([P(c['x'] - r, c['y'] - r), P(c['x'] + r, c['y'] + r)], outline=col, width=3)
        labels.append((*P(c['x'], c['y']), n))
    elif t == 'HitTarget':
        p, s, a = o['position'], o['size'], math.radians(o['rot_z'])
        hw, hd = s['x'] / 2, s['y'] / 2
        corners = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
        pts = [P(p['x'] + x * math.cos(a) - y * math.sin(a), p['y'] + x * math.sin(a) + y * math.cos(a)) for x, y in corners]
        d.polygon(pts, outline=(200, 0, 0) if outline else (255, 255, 255), width=2) if art != None else d.polygon(pts, fill=(250, 250, 250))
        labels.append((*P(p['x'], p['y']), n))
if plan:
    txt = open(plan).read()
    for m in re.finditer(r'Array\("(hit|path)", "[^"]*", ([-\d.]+), ([-\d.]+), ([-\d.]+), ([-\d.]+)', txt):
        x, y, vx, vy = map(float, m.groups()[1:])
        d.line([P(x, y), P(x + vx * 8, y + vy * 8)], fill=(0, 150, 0), width=2)
        d.ellipse([P(x - 25, y - 25), P(x + 25, y + 25)], outline=(0, 150, 0))
    sw = txt.split('tmSweep = Array(')[1] if 'tmSweep = Array(' in txt else ''
    for m in re.finditer(r'Array\(([-\d.]+), ([-\d.]+), ([-\d.]+), ([-\d.]+)\)', sw):
        x, y, vx, vy = map(float, m.groups())
        d.line([P(x, y), P(x + vx * 6, y + vy * 6)], fill=(110, 110, 110), width=1)
        d.ellipse([P(x - 6, y - 6), P(x + 6, y + 6)], fill=(110, 110, 110))
for x, y, n in _gridlabels:
    d.text((x, y), n, fill=(90, 60, 20))
for x, y, n in (labels if outline or not art else []):
    d.text((x - 3 * len(n), y - 5), n, fill=(0, 0, 0))
im.save(out)
print(out)
