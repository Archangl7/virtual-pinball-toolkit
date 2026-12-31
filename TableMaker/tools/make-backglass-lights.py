"""Shaped, see-through backglass lights over a dimmed picture (displays.backglass.lights; first used on Gemstone, 2026-12-28).
  python -I make-backglass-lights.py <draw-spec.json> <out dir> [preview.jpg]
make-backglass-image.py cuts square pieces of one lit picture, so lights that touch cover each other. Here every light is its own picture
with a soft edge, so they can overlap and light in any mix. Coordinates are in a picture `size` wide (lights.size).
  light: { name, id, shapes: [[x, y, rx, ry] or a polygon [[x, y], ...]], color, glow (halo size), gain, only: colour filter, steps: how many brightnesses (B2SValue 1..n) }"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
cfg = json.load(open(sys.argv[1])); out = sys.argv[2]; bg = cfg['bg']; W, H = bg['w'], bg['h']; L = bg['lights']; k = W / L['size']
src = Image.open(bg['image']).convert('RGB').resize((W, H), Image.LANCZOS); art = np.asarray(src).astype(float)
r, g, b = art[..., 0], art[..., 1], art[..., 2]; ramp = lambda v, a, c: np.clip((v - a) / (c - a), 0, 1)
ONLY = {'fire': ramp(r, 120, 200) * ramp(r - b, 50, 120), 'spark': ramp(np.minimum(r, g), 120, 200) * ramp(r - b, 10, 50), 'purple': ramp(b - g, 15, 60) * ramp(r + b, 150, 260), 'green': ramp(g - r, 10, 50),
        'blue': ramp(b - r, 15, 60), 'red': ramp(r - g, 60, 120) * ramp(r, 130, 190), 'gold': ramp(r, 90, 160), 'bright': ramp(r + g + b, 200, 420)}
blur = lambda a, s: np.asarray(Image.fromarray((a * 255).clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(s))).astype(float) / 255
base = art * L.get('dim', .5)
if L.get('dim_title'):   # the name stays easier to read than the rest
    m = Image.new('L', (W, H)); ImageDraw.Draw(m).polygon([(x * k, y * k) for x, y in L['dim_title']['shape']], fill=255); m = blur(np.asarray(m) / 255., 10)[..., None]; base = base * (1 - m) + art * L['dim_title']['dim'] * m
Image.fromarray(base.clip(0, 255).astype('uint8')).save(os.path.join(out, 'bg-dark.png')); src.save(os.path.join(out, 'bg-lit.png'))
lamps = []; full = {}
for q in L['list']:
    # only the part of the picture the light and its halo can reach (a whole-picture blur per light took 20 s)
    pts = [(x * k, y * k) for s in q['shapes'] for x, y in (s if isinstance(s[0], list) else [(s[0] - s[2], s[1] - s[3]), (s[0] + s[2], s[1] + s[3])])]; mg = 4 * q.get('feather', 5) + 10 * q.get('glow', 14)
    X0, Y0 = max(0, int(min(x for x, _ in pts) - mg)), max(0, int(min(y for _, y in pts) - mg)); X1, Y1 = min(W, int(max(x for x, _ in pts) + mg)), min(H, int(max(y for _, y in pts) + mg)); part = (slice(Y0, Y1), slice(X0, X1)); art_ = art[part]
    m = Image.new('L', (W, H)); d = ImageDraw.Draw(m)
    for s in q['shapes']:
        if isinstance(s[0], list): d.polygon([(x * k, y * k) for x, y in s], fill=255)
        else: d.ellipse([(s[0] - s[2]) * k, (s[1] - s[3]) * k, (s[0] + s[2]) * k, (s[1] + s[3]) * k], fill=255)
    m = blur(np.asarray(m)[part] / 255., q.get('feather', 5))
    if q.get('only'): m = m * ONLY[q['only']][part]
    col = np.array([int(q['color'][j:j + 2], 16) for j in (1, 3, 5)], float); gl = q.get('glow', 14)
    halo = np.clip(blur(m, gl) * q.get('halo', 1.2) + blur(m, gl * 2.2) * .5, 0, 1); rest = halo * (1 - m)
    a = np.clip(m + rest * .75, 0, 1); hot = art_ * q.get('gain', 1.3) + col * .16
    pic = (hot * m[..., None] + (art_ * .75 + col * .55) * (rest * .75)[..., None]) / np.maximum(a, .001)[..., None]
    ys, xs = np.where(a > .012); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    n = q.get('steps', 1)
    for t in range(1, n + 1):
        f = 1 if t == n else .3 + .4 * (t - 1) / max(1, n - 2)
        im = np.dstack([pic, a * 255 * f])[y0:y1, x0:x1].clip(0, 255).astype('uint8'); fn = f"bgl-{q['name']}{t if n > 1 else ''}.png"; Image.fromarray(im, 'RGBA').save(os.path.join(out, fn))
        lamps.append(dict(name=q['name'] + (str(t) if n > 1 else ''), b2sid=q['id'], value=t if n > 1 else 0, initial=0, x=int(x0) + X0, y=int(y0) + Y0, w=int(x1 - x0), h=int(y1 - y0), image=fn))
    full[q['name']] = (part, pic, a)
json.dump(lamps, open(os.path.join(out, 'bg-lamps.json'), 'w'), indent=1); print(f'backglass lights: {len(L["list"])} lights, {len(lamps)} pictures')
if len(sys.argv) > 3:   # what some of the moments look like, on one sheet
    from PIL import ImageFont
    def show(names):
        c = base.astype(float).copy()
        for n in names: part, p, a = full[n]; c[part] = c[part] * (1 - a[..., None]) + p * a[..., None]
        return Image.fromarray(c.clip(0, 255).astype('uint8'))
    pv = L['preview']; w = 960; h = w * H // W; s = Image.new('RGB', (2 * w + 10, (len(pv) + 1) // 2 * (h + 44)), (18, 16, 15)); f = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 26)
    for i, (t, names) in enumerate(pv):
        x, y = (i % 2) * (w + 10), i // 2 * (h + 44); ImageDraw.Draw(s).text((x + 10, y + 7), t, font=f, fill=(255, 220, 140)); s.paste(show(names if names != 'all' else list(full)).resize((w, h), Image.LANCZOS), (x, y + 44))
    s.save(sys.argv[3], quality=90)
