"""Make img/system/CQ_Window.png: a parchment-and-ink window skin in RPG Maker MV's
192x192 layout, drawn by code (UI only, no character art). Run: python3 make_windowskin.py OUT.png"""
import sys, random
from PIL import Image, ImageDraw, ImageFilter

S = 192
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
rnd = random.Random(7)

PAPER = (241, 230, 204)
PAPER_DARK = (226, 210, 173)
EDGE = (201, 178, 133)
INK = (58, 42, 28)
GOLD = (184, 134, 43)
GOLD_L = (224, 184, 90)
GOLD_D = (138, 98, 24)

# 1. background (0,0)-(96,96), stretched: vertical parchment gradient
for y in range(96):
    t = y / 95
    c = tuple(int(PAPER[i] * (1 - t) + PAPER_DARK[i] * t) for i in range(3))
    d.line([(0, y), (95, y)], fill=c + (255,))

# 2. pattern (0,96)-(96,192), tiled over the background: faint paper fibres
pat = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
pd = ImageDraw.Draw(pat)
for _ in range(260):
    x, y = rnd.randrange(96), rnd.randrange(96)
    l = rnd.randint(2, 6)
    a = rnd.randint(10, 26)
    pd.line([(x, y), ((x + l) % 96, y + rnd.choice([-1, 0, 1]))], fill=INK + (a,))
img.paste(pat, (0, 96))

# 3. frame (96,0)-(192,96): ink outline, gold inner line, corner studs (24 px corners)
fr = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
fd = ImageDraw.Draw(fr)
fd.rounded_rectangle([1, 1, 94, 94], radius=9, outline=INK + (255,), width=3)
fd.rounded_rectangle([5, 5, 90, 90], radius=6, outline=GOLD + (255,), width=1)
for cx, cy in [(9, 9), (86, 9), (9, 86), (86, 86)]:
    fd.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=GOLD_L + (255,), outline=GOLD_D + (255,))
img.paste(fr, (96, 0), fr)

# arrows inside the frame area (MV reads them from the frame's centre)
ad = ImageDraw.Draw(img)
ad.polygon([(132 + 4, 24 + 10), (132 + 12, 24 + 2), (132 + 20, 24 + 10)], fill=GOLD_D + (255,))   # up (132,24,24,12)
ad.polygon([(132 + 4, 60 + 2), (132 + 12, 60 + 10), (132 + 20, 60 + 2)], fill=GOLD_D + (255,))   # down (132,60,24,12)

# 4. cursor (96,96)-(144,144): gold rounded highlight, MV stretches its 4 px edges
cur = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
cd = ImageDraw.Draw(cur)
cd.rounded_rectangle([0, 0, 47, 47], radius=5, fill=GOLD_L + (70,), outline=GOLD + (230,), width=2)
img.paste(cur, (96, 96), cur)

# 5. pause sign (144,96)-(192,144): four 24x24 frames of a small bouncing diamond
for i in range(4):
    ox, oy = 144 + (i % 2) * 24, 96 + (i // 2) * 24
    dy = [0, 1, 2, 1][i]
    ad.polygon([(ox + 12, oy + 6 + dy), (ox + 18, oy + 12 + dy), (ox + 12, oy + 18 + dy), (ox + 6, oy + 12 + dy)],
               fill=GOLD + (255,), outline=GOLD_D + (255,))

# 6. text colours (96,144)-(192,192): 32 swatches, 12x12, 8 per row.
# Window_Base uses: 0 normal, 16 system, 17 crisis, 18 death, 19 gauge back,
# 20/21 HP gauge, 22/23 MP gauge, 24 power up, 25 power down, 28/29 TP gauge,
# 23 MP cost, 29 TP cost. Ink tones because windows are paper now.
COLS = [
    INK, (74, 95, 154), (168, 67, 47), (79, 138, 60), (63, 111, 106), (107, 63, 122), (138, 98, 24), (110, 90, 68),
    (156, 135, 106), (52, 74, 130), (140, 50, 35), (60, 112, 45), (48, 92, 88), (86, 48, 100), (115, 80, 18), (40, 30, 20),
    GOLD_D, (176, 102, 30), (150, 40, 30), (214, 196, 155), (168, 67, 47), (205, 110, 70), (63, 111, 106), (94, 147, 140),
    (79, 138, 60), (168, 67, 47), (74, 95, 154), (107, 63, 122), (138, 98, 24), (215, 167, 60), (63, 111, 106), (110, 90, 68),
]
for n, c in enumerate(COLS):
    x, y = 96 + (n % 8) * 12, 144 + (n // 8) * 12
    d.rectangle([x, y, x + 11, y + 11], fill=c + (255,))

img.save(sys.argv[1] if len(sys.argv) > 1 else "CQ_Window.png")
print("ok")
