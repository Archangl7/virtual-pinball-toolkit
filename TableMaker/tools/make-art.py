"""Draws a generated table's playfield and plastics images (TableMaker lib/art.cjs writes the spec).
Usage: python -I make-art.py <art-spec.json> <out dir>
  tm_playfield.png  background gradient and rays, insert shapes (dim glass with a light rim) and their labels, rings
                    under the bumpers, a lane band, the title.
  tm_plastics.png   the same size as the playfield (VPX maps wall tops in table coordinates): coloured plastic over
                    the slingshots, and the apron with the title and a rules card. Transparent elsewhere.
Fonts: Windows Arial Black / Arial (C:\\Windows\\Fonts)."""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

spec = json.load(open(sys.argv[1]))
out = sys.argv[2]
S = spec['scale']
W, H = int(spec['width'] * S), int(spec['height'] * S)
pal = spec['palette']


def rgb(h, a=255):
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)


def mix(c1, c2, t):
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)) + (255,)


def P(x, y):
    return (x * S, y * S)


def font(size, bold=True):
    f = r'C:\Windows\Fonts\ariblk.ttf' if bold else r'C:\Windows\Fonts\arialbd.ttf'
    return ImageFont.truetype(f, max(6, int(size * S)))


def text_c(d, xy, s, f, fill, stroke=0, stroke_fill=None):
    l, t, r, b = d.textbbox((0, 0), s, font=f, stroke_width=stroke)
    d.text((xy[0] - (r - l) / 2 - l, xy[1] - (b - t) / 2 - t), s, font=f, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)


# ---------------- playfield ----------------
top, bot = rgb(pal['top']), rgb(pal['bottom'])
pf = Image.new('RGBA', (W, H))
d = ImageDraw.Draw(pf)
for y in range(H):
    d.line([(0, y), (W, y)], fill=mix(top, bot, y / H))

# sunburst rays from the multiplier row
ray = Image.new('RGBA', (W, H), (0, 0, 0, 0))
rd = ImageDraw.Draw(ray)
ox, oy = P(spec['cx'], spec['fy'] - 270)
for k in range(24):
    a0, a1 = (k * 15) * math.pi / 180, (k * 15 + 7) * math.pi / 180
    R = 3000 * S
    rd.polygon([(ox, oy), (ox + R * math.cos(a0), oy + R * math.sin(a0)), (ox + R * math.cos(a1), oy + R * math.sin(a1))], fill=rgb(pal['rays'], 22))
pf = Image.alpha_composite(pf, ray)
d = ImageDraw.Draw(pf)

# lane band behind the top lanes
if spec['lanes']:
    xs = [l['x'] for l in spec['lanes']]; ys = [l['y'] for l in spec['lanes']]
    band = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(band)
    bd.rounded_rectangle([P(min(xs) - 60, min(ys) - 80), P(max(xs) + 60, max(ys) + 110)], radius=int(30 * S), fill=rgb(pal['accent'], 28), outline=rgb(pal['accent'], 120), width=int(3 * S))
    pf = Image.alpha_composite(pf, band)
    d = ImageDraw.Draw(pf)

# rings under the bumpers
for b in spec['bumpers']:
    x, y, r = b['x'], b['y'], b['r']
    d.ellipse([P(x - r, y - r), P(x + r, y + r)], outline=rgb(pal['accent'], 200), width=int(4 * S))
    d.ellipse([P(x - r + 10, y - r + 10), P(x + r - 10, y + r - 10)], outline=rgb(pal['rays'], 120), width=int(2 * S))

# title in the open area above the multiplier row
tsize = 30
while tsize > 12 and d.textbbox((0, 0), spec['title'].upper(), font=font(tsize))[2] > 330 * S:
    tsize -= 1
text_c(d, P(spec['cx'], spec['fy'] - 345), spec['title'].upper(), font(tsize), rgb(pal['accent'], 230), stroke=int(2 * S), stroke_fill=(0, 0, 0, 255))

# inserts: dim coloured glass, light rim, labels
glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
for m in spec['lamps']:
    x, y, r = m['x'], m['y'], m['r']
    c = rgb(m['color'])
    dimc = tuple(int(v * 0.45) for v in c[:3]) + (255,)
    if m['shape'] == 'arrow':
        dx, dy = m['dir']; nx, ny = -dy, dx
        pts = [P(x + dx * r * 1.3, y + dy * r * 1.3), P(x - dx * r * 0.8 + nx * r, y - dy * r * 0.8 + ny * r), P(x - dx * r * 0.8 - nx * r, y - dy * r * 0.8 - ny * r)]
        gd.polygon(pts, fill=c[:3] + (90,))
        d.polygon(pts, fill=dimc, outline=(235, 235, 235, 255), width=max(1, int(1.5 * S)))
    else:
        gd.ellipse([P(x - r - 6, y - r - 6), P(x + r + 6, y + r + 6)], fill=c[:3] + (90,))
        d.ellipse([P(x - r, y - r), P(x + r, y + r)], fill=dimc, outline=(235, 235, 235, 255), width=max(1, int(1.5 * S)))
    if m['label']:
        if len(m['label']) <= 3:
            text_c(d, P(x, y), m['label'], font(r * 0.9), (255, 255, 255, 235))
        else:
            text_c(d, P(x, y + r + 16), m['label'], font(13), (255, 255, 255, 235), stroke=int(1 * S), stroke_fill=(0, 0, 0, 255))
glow = glow.filter(ImageFilter.GaussianBlur(6 * S))
pf = Image.alpha_composite(glow, pf) if False else Image.alpha_composite(pf, glow)
bg = spec.get('background')
if bg:
    # supplied art (art.playfield_image): warp the source quad TL, TR, BR, BL onto the whole playfield; no generated
    # decoration, so the art shows exactly where the parts sit
    import numpy as np
    src = Image.open(bg['path']).convert('RGB')
    q = bg.get('quad') or [[0, 0], [src.width, 0], [src.width, src.height], [0, src.height]]
    dst = [(0, 0), (W, 0), (W, H), (0, H)]
    A, B = [], []
    for (x, y), (u, v) in zip(dst, q):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    co = np.linalg.solve(np.array(A, float), np.array(B, float))
    pf = src.transform((W, H), Image.PERSPECTIVE, tuple(co), Image.BICUBIC).convert('RGBA')
pf.convert('RGB').save(os.path.join(out, 'tm_playfield.png'), optimize=True)
if bg and bg.get('lit'):   # the same art with every insert on (art.playfield_image.lit): shown piece by piece by the lights
    Image.open(bg['lit']).convert('RGB').transform((W, H), Image.PERSPECTIVE, tuple(co), Image.BICUBIC).save(os.path.join(out, 'tm_playfield_lit.png'), optimize=True)

# ---------------- plastics ----------------
pl = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(pl)
cols = [rgb(c) for c in pal['plastic']]
for i, poly in enumerate(spec['slings'] + spec['plastics']):
    c = cols[i % len(cols)]
    pts = [P(x, y) for x, y in poly]
    d.polygon(pts, fill=c[:3] + (200,))
    # stripes across the plastic
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    st = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(st)
    for k in range(int(min(xs)) - 400, int(max(xs)) + 400, int(14 * S)):
        sd.line([(k, min(ys)), (k + (max(ys) - min(ys)), max(ys))], fill=(255, 255, 255, 60), width=int(4 * S))
    pl.paste(st, (0, 0), Image.composite(st, Image.new('RGBA', (W, H), (0, 0, 0, 0)), mask).split()[3])
    d = ImageDraw.Draw(pl)
    d.line(pts + [pts[0]], fill=(255, 255, 255, 255), width=int(3 * S), joint='curve')

# apron: plate, title, rules card
x0, y0, x1, y1 = spec['apron']
d.rectangle([P(x0, y0), P(x1, y1)], fill=rgb(pal['apron']))
d.rectangle([P(x0 + 6, y0 + 6), P(x1 - 6, y1 - 6)], outline=rgb(pal['accent']), width=int(3 * S))
mid = (x0 + x1) / 2
text_c(d, P(mid, y0 + 34), spec['title'].upper(), font(24), rgb(pal['accent']))
card = [x0 + 40, y0 + 62, x1 - 40, y1 - 14]
d.rounded_rectangle([P(card[0], card[1]), P(card[2], card[3])], radius=int(8 * S), fill=(240, 236, 225, 255))
lh = (card[3] - card[1] - 10) / max(1, len(spec['rules']))
for i, line in enumerate(spec['rules']):
    text_c(d, P(mid, card[1] + 8 + lh * (i + 0.5)), line, font(min(13, lh * 0.6), bold=False), (20, 20, 30, 255))
if spec.get('plastic_art'):   # painted plastics: a sharper picture (3 pixels a unit), the paintings laid at their places
    k = 3; pl = pl.resize((round(spec['width'] * k), round(spec['height'] * k)), Image.LANCZOS)
    for p in spec['plastic_art']:
        x0, y0, x1, y1 = [round(v * k) for v in p['box']]
        a = Image.open(p['path']).convert('RGBA').resize((x1 - x0, y1 - y0), Image.LANCZOS)
        pl.paste(a.convert('RGB'), (x0, y0), a.split()[3].point(lambda v: 255 if v > 100 else 0))
pl.save(os.path.join(out, 'tm_plastics.png'), optimize=True)
print('art ->', out)

# tm_disc.png (only when the layout has discs): a spinning disc's top, eight slices in two plastic colours and a
# metal hub, so the spin shows.
if spec.get('disc'):
    N = 256
    dk = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dk)
    c1, c2 = pal['plastic'][0], pal['plastic'][1]
    for i in range(8):
        dd.pieslice([2, 2, N - 3, N - 3], i * 45, i * 45 + 45, fill=rgb(c1 if i % 2 else c2), outline=rgb('#202020'))
    dd.ellipse([2, 2, N - 3, N - 3], outline=rgb('#e0e0e0'), width=6)
    dd.ellipse([N / 2 - 26, N / 2 - 26, N / 2 + 26, N / 2 + 26], fill=rgb('#c8c8d0'), outline=rgb('#606068'), width=4)
    dk.save(os.path.join(out, 'tm_disc.png'), optimize=True)
