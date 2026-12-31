"""A colour table for the finished picture (VPX "color grade" image): the stock one with a contrast / brightness / colour curve on top.
  python make-lut.py out.png contrast brightness saturation glow      e.g. ... Grade.png 1.28 -0.08 1.35 0.18
contrast, brightness and saturation work as in ffmpeg's eq filter; glow lifts bright, strongly coloured pixels (gems, lights) by that share.
It is applied to every pixel of the table, so try the same numbers on a screenshot first (Gemstone's middle look, user 2026-12-28)."""
import os, sys, numpy as np
from PIL import Image
def grade(a, c, b, s, g):   # a: float RGB 0..255
    y = (a @ np.array([.299, .587, .114]))[..., None]; o = ((y/255-.5)*c+.5+b)*255+(a-y)*s
    k = np.clip((a.max(-1)-170)/85, 0, 1)*np.clip((a.max(-1)-a.min(-1)-70)/90, 0, 1)
    o = np.clip(o*(1+g*k[..., None]), 0, None); m = o.max(-1, keepdims=True)
    # above 215 roll off instead of cutting, all three colours together: a cut made lit crystals one flat colour (2026-12-28)
    t = np.where(m > 215, 215+40*(1-np.exp(-(m-215)/40)), m); return np.clip(o*t/np.maximum(m, 1), 0, 255)
if __name__ == '__main__':
    src = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'base', 'images', 'ColorGradeLUT256x16_ConSat.png')
    a = np.asarray(Image.open(src).convert('RGB')).astype(float); assert a.shape[:2] == (16, 256)
    Image.fromarray(grade(a, *map(float, sys.argv[2:6])).round().astype('uint8')).save(sys.argv[1]); print(sys.argv[1])
