#!/usr/bin/env python3
"""Bakes art/scene/board.png: the hex battlefield at game geometry (see src/ui/theme.ts),
stone flags on the enemy half and meadow on the player's, from the Pixel Lab textures in tools/art/src."""
import math, os
from PIL import Image, ImageDraw, ImageEnhance
here = os.path.dirname(os.path.abspath(__file__))
HEX, X0, Y0, COLS, ROWS, PMIN = 38, 396, 112, 7, 8, 4
OX, OY, BW, BH = 356, 68, 510, 488          # board.png covers this rect of the 1280x720 scene

def tiled(path, box, scale, bright):
    t = Image.open(path).convert('RGB').crop(box)
    t = ImageEnhance.Color(ImageEnhance.Brightness(t).enhance(bright)).enhance(0.75)
    w, h = t.size
    m = Image.new('RGB', (w * 2, h * 2))           # mirror-tile so it repeats without seams
    m.paste(t, (0, 0)); m.paste(t.transpose(Image.FLIP_LEFT_RIGHT), (w, 0))
    m.paste(t.transpose(Image.FLIP_TOP_BOTTOM), (0, h)); m.paste(t.transpose(Image.ROTATE_180), (w, h))
    m = m.resize((m.width * scale, m.height * scale), Image.NEAREST)
    out = Image.new('RGB', (BW, BH))
    for y in range(0, BH, m.height):
        for x in range(0, BW, m.width): out.paste(m, (x, y))
    return out

stone = tiled(os.path.join(here, 'src/stone.png'), (48, 100, 208, 250), 2, 0.72)
grass = tiled(os.path.join(here, 'src/grass.png'), (60, 40, 220, 200), 2, 1.1)
out = Image.new('RGBA', (BW, BH), (0, 0, 0, 0))
S = 4                                               # supersample the hex masks for clean edges
for row in range(ROWS):
    for col in range(COLS):
        cx = X0 + HEX * math.sqrt(3) * (col + 0.5 * (row & 1)) - OX
        cy = Y0 + HEX * 1.5 * row - OY
        pts = lambda r: [((cx + r * math.cos(math.radians(60 * i - 30))) * S, (cy + r * math.sin(math.radians(60 * i - 30))) * S) for i in range(6)]
        rim = Image.new('L', (BW * S, BH * S), 0); ImageDraw.Draw(rim).polygon(pts(HEX - 1), fill=255)
        fill = Image.new('L', (BW * S, BH * S), 0); ImageDraw.Draw(fill).polygon(pts(HEX - 4), fill=255)
        box = (int(cx - HEX), int(cy - HEX), int(cx + HEX) + 1, int(cy + HEX) + 1)
        sb = tuple(v * S for v in box)
        rim = rim.crop(sb).resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS)
        fill = fill.crop(sb).resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS)
        player = row >= PMIN
        out.paste(Image.new('RGB', rim.size, (18, 30, 28) if player else (26, 22, 30)), box, rim)
        out.paste((grass if player else stone).crop(box), box, fill)
os.makedirs(os.path.join(here, '../../art/scene'), exist_ok=True)
out.save(os.path.join(here, '../../art/scene/board.png'), optimize=True)
print('board.png', out.size)
