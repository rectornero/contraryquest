#!/usr/bin/env python3
"""Cut a Nano Banana effect sheet (captured picture) into a game strip.

python3 fx_cut.py <raw.png> <out.png> <frames> [--bg green|magenta|black] [--down 2] [--colours 32]

- keys the flat background away (green or magenta; the darker cell boxes too),
- slices the picture into <frames> equal columns (Nano Banana spreads frames evenly),
- keeps the frames' positions relative to each other (a rising wisp keeps rising),
- shrinks by --down with a box filter, makes every pixel fully opaque or fully clear,
- cuts the colours to a small palette, and writes one horizontal strip of equal cells.
Prints the cell size as JSON for the plugin's table.
"""
import json, sys
import numpy as np
from PIL import Image

args = sys.argv[1:]
src, out, frames = args[0], args[1], int(args[2])
opt = {args[i][2:]: args[i + 1] for i in range(3, len(args) - 1, 2) if args[i].startswith('--')}
bg = opt.get('bg', 'green'); down = int(opt.get('down', 2)); ncol = int(opt.get('colours', 32))

im = np.asarray(Image.open(src).convert('RGB')).astype(int)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
if bg == 'green':
    key = (g > 120) & (g > r + 50) & (g > b + 50)
    soft = (g > r + 25) & (g > b + 25) & ~key           # green fringe: keep, but take the green out
elif bg == 'magenta':
    key = ((r > 150) & (b > 150) & (g < 70) & (abs(r - b) < 60)) | ((r > g + 90) & (b > g + 90) & (abs(r - b) < 45))
    soft = (r > g + 110) & (b > g + 110) & ~key
else:
    key = (r < 30) & (g < 30) & (b < 30)
    soft = np.zeros_like(key)
alpha = np.where(key, 0, 255)
rgb = im.copy()
if bg == 'green':
    rgb[..., 1] = np.where(soft, np.maximum(r, b), g)
elif bg == 'magenta':
    m = np.minimum(r, b)
    rgb[..., 0] = np.where(soft, np.minimum(r, g + 40), r)
    rgb[..., 2] = np.where(soft, np.minimum(b, g + 40), b)
H, W = alpha.shape
sw = W / frames
cells = []
for f in range(frames):
    x0, x1 = int(round(f * sw)), int(round((f + 1) * sw))
    cells.append((x0, x1))
# union box of content, in slice coordinates, over all frames
ys, xs_lo, xs_hi = [], [], []
for x0, x1 in cells:
    a = alpha[:, x0:x1]
    yy, xx = np.nonzero(a)
    if len(yy) == 0:
        continue
    ys += [yy.min(), yy.max()]
    xs_lo.append(xx.min()); xs_hi.append(xx.max())
y0, y1 = min(ys), max(ys) + 1
lx, hx = min(xs_lo), max(xs_hi) + 1
cw, ch = hx - lx, y1 - y0
# pad to a multiple of down
cw += (-cw) % down; ch += (-ch) % down
rgba = np.dstack([rgb, alpha]).astype(np.uint8)
strip = Image.new('RGBA', (cw * frames, ch), (0, 0, 0, 0))
for f, (x0, x1) in enumerate(cells):
    tile = Image.fromarray(rgba[y0:y0 + ch, x0 + lx:x0 + lx + cw])
    strip.paste(tile, (f * cw, 0))
# shrink: premultiplied box filter, then hard alpha
arr = np.asarray(strip).astype(float)
pm = arr.copy(); pm[..., :3] *= arr[..., 3:4] / 255.0
small = Image.fromarray(pm.astype(np.uint8), 'RGBA').resize((strip.width // down, strip.height // down), Image.BOX)
s = np.asarray(small).astype(float)
a = s[..., 3]
rgbs = np.where(a[..., None] > 0, s[..., :3] * 255.0 / np.maximum(a[..., None], 1), 0)
hard = a >= 110
rgbs = np.clip(rgbs, 0, 255).astype(np.uint8)
# palette: quantize only the kept pixels
kept = rgbs[hard]
if len(kept):
    pimg = Image.fromarray(kept.reshape(1, -1, 3)).quantize(colors=ncol, method=Image.MEDIANCUT, dither=Image.NONE)
    pal = np.array(pimg.getpalette()[:ncol * 3]).reshape(-1, 3)
    idx = np.asarray(pimg).reshape(-1)
    rgbs[hard] = pal[idx].astype(np.uint8)
res = np.dstack([rgbs, np.where(hard, 255, 0).astype(np.uint8)])
Image.fromarray(res, 'RGBA').save(out, optimize=True)
print(json.dumps({'out': out, 'frames': frames, 'cell': [int(cw // down), int(ch // down)]}))
