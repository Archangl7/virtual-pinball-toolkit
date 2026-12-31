"""The other way round from make-lut.py: changes pictures so that they look like themselves again after the table's colour grade, which VPX
applies to everything it draws, the VR room and backbox too.  python -I ungrade.py contrast brightness saturation file[=gain] ...   (in place)
gain: how bright the picture should end up, 1 = as it was. Transparency is kept. The roll-off of the brightest colours is not undone."""
import sys, numpy as np
from PIL import Image
c, b, s = map(float, sys.argv[1:4])
for arg in sys.argv[4:]:
    f, _, g = arg.partition('='); im = Image.open(f); fmt = im.format; al = im.getchannel('A') if im.mode in ('RGBA', 'LA') else None
    o = np.asarray(im.convert('RGB')).astype(float) * float(g or 1); w = np.array([.299, .587, .114]); Y = (o @ w)[..., None]
    y = ((Y / 255 - .5 - b) / c + .5) * 255; a = (y + (o - Y) / s).clip(0, 255).round().astype('uint8'); r = Image.fromarray(a)
    if al is not None: r.putalpha(al)
    r.save(f, fmt, **({'quality': 92} if fmt == 'JPEG' else {}))
print(len(sys.argv) - 4, 'pictures')
