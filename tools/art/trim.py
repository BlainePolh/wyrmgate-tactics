#!/usr/bin/env python3
"""Crops every sprite and item icon to its visible pixels (run after generate.mjs)."""
import sys, glob, os
from PIL import Image
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
for f in sorted(glob.glob(os.path.join(root, 'art/sprites/*.png')) + glob.glob(os.path.join(root, 'art/items/*.png'))):
    im = Image.open(f).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 24 else 0)
    box = a.getbbox()
    if box and box != (0, 0, im.width, im.height):
        im.crop(box).save(f, optimize=True)
