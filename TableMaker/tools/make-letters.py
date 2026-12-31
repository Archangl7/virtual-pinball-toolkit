"""Draws the letter textures in base/letters (A-Z, 0-9, and symbol_star): a white face with a bold black letter, used on drop targets.
Usage: python make-letters.py <out dir>. Run once; the PNGs are committed. Uses a Windows system font (Arial Black)."""
import os, sys
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]
font = ImageFont.truetype(r'C:\Windows\Fonts\ariblk.ttf', 200)
for ch in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789':
    im = Image.new('RGB', (256, 256), (245, 245, 240))
    d = ImageDraw.Draw(im)
    l, t, r, b = d.textbbox((0, 0), ch, font=font)
    d.text(((256 - (r - l)) / 2 - l, (256 - (b - t)) / 2 - t), ch, fill=(15, 15, 15), font=font)
    im.save(os.path.join(out, f'letter_{ch}.png'))
# symbol_star: a red five-pointed star on the same white face.
import math
im = Image.new('RGB', (256, 256), (245, 245, 240))
pts = [(128 + (110 if i % 2 == 0 else 45) * math.sin(i * math.pi / 5), 132 - (110 if i % 2 == 0 else 45) * math.cos(i * math.pi / 5)) for i in range(10)]
ImageDraw.Draw(im).polygon(pts, fill=(200, 30, 35), outline=(120, 10, 15))
im.save(os.path.join(out, 'symbol_star.png'))
print('A-Z, 0-9 and symbol_star ->', out)
