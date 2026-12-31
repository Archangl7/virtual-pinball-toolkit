"""Supplied backglass art for a generated table (displays.backglass.image). Writes bg-dark.png, bg-lit.png and
bg-lamps.json over the drawn ones. Usage: python -I make-backglass-image.py <draw-spec.json> <out dir>
- The art is fitted to the panel height and centred; side bands left over are a blurred, darkened copy.
- dark = the art as supplied. lit = the art with each glow brightened and haloed, fading to nothing at the edge of the
  glow, so a B2S bulb that shows the lit crop over the dark one has no visible seam.
- Lamps: Title 46 (title rect), Medallion 47 (first glow), and one chase lamp per glow from chase.first, so the attract
  chase twinkles the gems in turn. Glow and title coordinates are in the source image's pixels."""
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops

cfg = json.load(open(sys.argv[1])); out = sys.argv[2]
bg = cfg['bg']; W, H = bg['w'], bg['h']
src = Image.open(bg['image']).convert('RGB')
if bg.get('crop'):
    x, y, w, h = bg['crop']; src = src.crop((x, y, x + w, y + h))
k = H / src.height; sw = round(src.width * k); ox = (W - sw) // 2
side = src.resize((W, H)).filter(ImageFilter.GaussianBlur(40))
dark = ImageEnhance.Brightness(side).enhance(0.35)
dark.paste(src.resize((sw, H), Image.LANCZOS), (ox, 0))
T = lambda x, y: (ox + x * k, y * k)

bright = ImageEnhance.Brightness(ImageEnhance.Color(dark).enhance(1.25)).enhance(1.55)
lit = dark.copy(); lamps = []
glows = bg.get('glows') or []
for i, g in enumerate(glows):
    cx, cy = T(g['x'], g['y']); r = g['r'] * k
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse([cx - r * 0.6, cy - r * 0.6, cx + r * 0.6, cy + r * 0.6], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(r * 0.25))
    lit = Image.composite(bright, lit, m)
    halo = Image.new('RGB', (W, H), (0, 0, 0)); col = tuple(int(g.get('color', '#ffd890')[j:j + 2], 16) for j in (1, 3, 5))
    ImageDraw.Draw(halo).ellipse([cx - r * 0.45, cy - r * 0.45, cx + r * 0.45, cy + r * 0.45], fill=tuple(int(c * 0.55) for c in col))
    lit = ImageChops.add(lit, halo.filter(ImageFilter.GaussianBlur(r * 0.22)))
    lid = 47 if i == 0 else cfg['chase']['first'] + i - 1
    lamps.append({'name': g.get('name', f'Glow{i}'), 'b2sid': lid, 'value': 0, 'initial': 0, 'x': int(cx - r), 'y': int(cy - r), 'w': int(2 * r), 'h': int(2 * r)})
t = bg.get('title')
if t:
    x0, y0 = T(t[0], t[1]); x1, y1 = T(t[0] + t[2], t[1] + t[3])
    tb = ImageEnhance.Brightness(dark.crop((int(x0), int(y0), int(x1), int(y1)))).enhance(1.35)
    m = Image.new('L', tb.size, 0); ImageDraw.Draw(m).rounded_rectangle([20, 20, tb.width - 20, tb.height - 20], radius=60, fill=255)
    lit.paste(tb, (int(x0), int(y0)), m.filter(ImageFilter.GaussianBlur(18)))
    lamps.insert(0, {'name': 'Title', 'b2sid': 46, 'value': 0, 'initial': 1, 'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0)})
for l in lamps:  # a lamp reaching past the art makes make-directb2s fail with GDI's "Out of memory" (2026-12-22)
    x0, y0, x1, y1 = max(0, l['x']), max(0, l['y']), min(W, l['x'] + l['w']), min(H, l['y'] + l['h'])
    l.update(x=x0, y=y0, w=x1 - x0, h=y1 - y0)
dark.save(os.path.join(out, 'bg-dark.png')); lit.save(os.path.join(out, 'bg-lit.png'))
json.dump(lamps, open(os.path.join(out, 'bg-lamps.json'), 'w'), indent=1)
print(f'backglass image: {len(lamps)} lamps')
