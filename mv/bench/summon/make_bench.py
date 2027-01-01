#!/usr/bin/env python3
"""Cloud test bench for CQ_Summon: a small stand-in temple.

Made only of things we may copy freely: RPG Maker MV's open-source core scripts (github.com/rpgtkoolmv/corescript,
MIT), data written here, our own sounds (mv/tools/make_summon_sounds.py) and plain stand-in shapes drawn here
(never pack, RTP or Aekashics art). The crystal cluster, the people and the beasts are placeholders: in the game
the cluster is a map prop from the REFMAP tiles or hand drawing, monsters are Aekashics ones with map sprites.
Test tool only; nothing here ships.

Usage: python3 make_bench.py <corescript checkout> <out dir>
"""
import json, os, shutil, sys, random
from PIL import Image, ImageDraw

CORE, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
MV = os.path.dirname(os.path.dirname(HERE))
random.seed(7)
T = 48


def w(path, obj):
    full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w") as f:
        json.dump(obj, f)


def save(img, path):
    full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    img.save(full)


def concat(name):
    order = json.load(open(os.path.join(CORE, name + ".json")))
    src = "\n".join(open(os.path.join(CORE, p)).read() for p in order)
    os.makedirs(os.path.join(OUT, "js"), exist_ok=True)
    open(os.path.join(OUT, "js", name + ".js"), "w").write(src)


if os.path.exists(OUT):
    shutil.rmtree(OUT)
os.makedirs(OUT)
for n in ["rpg_core", "rpg_managers", "rpg_objects", "rpg_scenes", "rpg_sprites", "rpg_windows"]:
    concat(n)
shutil.copytree(os.path.join(CORE, "js", "libs"), os.path.join(OUT, "js", "libs"))
shutil.copy(os.path.join(CORE, "js", "main.js"), os.path.join(OUT, "js", "main.js"))
shutil.copytree(os.path.join(CORE, "template", "fonts"), os.path.join(OUT, "fonts"))
html = open(os.path.join(CORE, "template", "index.html")).read().replace("<title></title>", "<title>CQ Summon bench</title>")
open(os.path.join(OUT, "index.html"), "w").write(html)
open(os.path.join(OUT, "fonts", "gamefont.css"), "w").write(
    "@font-face { font-family: GameFont; src: local('DejaVu Serif'), local('DejaVu Sans'), local('Arial'); }\n")
os.makedirs(os.path.join(OUT, "audio", "se"))
for f in os.listdir(os.path.join(MV, "assets", "se")):
    if f.startswith("CQSM_"):
        shutil.copy(os.path.join(MV, "assets", "se", f), os.path.join(OUT, "audio", "se", f))


def sound(name="", vol=90):
    return {"name": name, "pan": 0, "pitch": 100, "volume": vol}


# ---------------------------------------------------------------- data
cast = [(1, "Nero", 0), (2, "Aria", 1), (3, "Laura", 2), (4, "Mara", 3)]
actors = [None]
for (i, name, si) in cast:
    actors.append({"id": i, "battlerName": "", "characterIndex": si, "characterName": "Bench_Folk", "classId": 1,
                   "equips": [0, 0, 0, 0, 0], "faceIndex": 0, "faceName": "", "traits": [], "initialLevel": 1,
                   "maxLevel": 99, "name": name, "nickname": "", "note": "", "profile": ""})
classes = [None] + [{"id": i, "expParams": [30, 20, 30, 30], "learnings": [], "name": "Folk" if i == 1 else "Stand-in Class %d" % i,
                     "note": "", "params": [[0] + [100] * 99] * 8, "traits": []} for i in range(1, 8)]
items = [None] + [{"id": i, "animationId": 0, "consumable": True, "damage": {"critical": False, "elementId": 0, "formula": "0", "type": 0, "variance": 20},
                   "description": "", "effects": [], "hitType": 0, "iconIndex": i, "itypeId": 1, "name": n, "note": "",
                   "occasion": 0, "price": 0, "repeats": 1, "scope": 0, "speed": 0, "successRate": 100, "tpGain": 0}
                  for i, n in [(1, "Stand-in trinket: ring"), (2, "Stand-in trinket: pouch"), (3, "Stand-in trinket: key")]]
terms = {"basic": [""] * 10, "commands": [""] * 26, "params": [""] * 10, "messages": {}}
system = {
    "airship": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "boat": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "ship": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "armorTypes": [""], "attackMotions": [], "battleBgm": sound(), "battleback1Name": "", "battleback2Name": "",
    "battlerHue": 0, "battlerName": "", "currencyUnit": "G", "defeatMe": sound(), "editMapId": 1, "elements": [""],
    "equipTypes": ["", "Weapon", "Shield", "Head", "Body", "Accessory"], "gameTitle": "CQ Summon bench",
    "gameoverMe": sound(), "locale": "en_US", "magicSkills": [], "menuCommands": [True] * 6, "optDisplayTp": True,
    "optDrawTitle": True, "optExtraExp": False, "optFloorDeath": False, "optFollowers": True, "optSideView": False,
    "optSlipDeath": False, "optTransparent": False, "partyMembers": [1, 2, 3, 4], "skillTypes": [""],
    "sounds": [sound()] * 24, "startMapId": 1, "startX": 8, "startY": 12, "switches": [""] * 21, "terms": terms,
    "testBattlers": [], "testTroopId": 0, "title1Name": "", "title2Name": "", "titleBgm": sound(),
    "variables": [""] * 21, "versionId": 1, "victoryMe": sound(), "weaponTypes": [""], "windowTone": [0, 0, 0, 0],
}

W, H = 17, 15
A5 = 1536
FLOOR, FLOOR2, WALL, TOPWALL, DAIS, CARPET, PILLAR = [A5 + i for i in range(7)]
flags = [0] * 8192
flags[0] = 0x10
for t in (WALL, TOPWALL, PILLAR):
    flags[t] = 0x0f
tileset = {"id": 1, "flags": flags, "mode": 1, "name": "Bench temple", "note": "",
           "tilesetNames": ["", "", "", "", "Bench_A5", "", "", "", ""]}
layer = [[0] * (W * H) for _ in range(6)]
PORTALS = [(6, 7), (10, 7), (4, 8), (12, 8), (7, 9), (9, 9), (3, 10), (13, 10), (6, 11), (10, 11)]
for y in range(H):
    for x in range(W):
        t = FLOOR if (x + y) % 2 else FLOOR2
        if y <= 1:
            t = TOPWALL
        elif x == 0 or x == W - 1 or y == H - 1:
            t = WALL
        elif 6 <= x <= 10 and 2 <= y <= 4:
            t = DAIS
        elif x == 8 and y >= 5:
            t = CARPET
        if (x, y) in [(2, 3), (14, 3), (2, 12), (14, 12)]:
            t = PILLAR
        layer[0][y * W + x] = t
for (x, y) in PORTALS:
    layer[5][y * W + x] = 30
for x in range(7, 10):
    layer[5][5 * W + x] = 31          # the step in front of the crystals
data = sum(layer, [])


def page(name, idx, lst, trigger=0, priority=1, direction=2, step=False):
    return {"conditions": {"actorId": 1, "actorValid": False, "itemId": 1, "itemValid": False, "selfSwitchCh": "A",
                           "selfSwitchValid": False, "switch1Id": 1, "switch1Valid": False, "switch2Id": 1,
                           "switch2Valid": False, "variableId": 1, "variableValid": False, "variableValue": 0},
            "directionFix": True, "image": {"characterIndex": idx, "characterName": name, "direction": direction,
                                            "pattern": 1, "tileId": 0},
            "list": lst + [{"code": 0, "indent": 0, "parameters": []}], "moveFrequency": 3,
            "moveRoute": {"list": [{"code": 0, "parameters": []}], "repeat": True, "skippable": False, "wait": False},
            "moveSpeed": 3, "moveType": 0, "priorityType": priority, "stepAnime": step, "through": False,
            "trigger": trigger, "walkAnime": False}


crystal = {"id": 1, "name": "Crystal cluster", "note": "<summon crystal>", "x": 8, "y": 4,
           "pages": [page("!$Bench_Crystal", 0, [{"code": 356, "indent": 0, "parameters": ["CQSummon offer"]}], step=True)]}
map1 = {"autoplayBgm": False, "autoplayBgs": False, "battleback1Name": "", "battleback2Name": "", "bgm": sound(),
        "bgs": sound(), "disableDashing": False, "displayName": "", "encounterList": [], "encounterStep": 30,
        "height": H, "note": "", "parallaxLoopX": False, "parallaxLoopY": False, "parallaxName": "",
        "parallaxShow": True, "parallaxSx": 0, "parallaxSy": 0, "scrollType": 0, "specifyBattleback": False,
        "tilesetId": 1, "width": W, "data": data, "events": [None, crystal]}

for name, obj in [("Actors", actors), ("Classes", classes), ("Skills", [None]), ("Items", items),
                  ("Weapons", [None]), ("Armors", [None]), ("Enemies", [None]), ("Troops", [None]),
                  ("States", [None]), ("Animations", [None]), ("Tilesets", [None, tileset]),
                  ("CommonEvents", [None]), ("System", system),
                  ("MapInfos", [None, {"id": 1, "expanded": False, "name": "Bench temple", "order": 1, "parentId": 0,
                                       "scrollX": 0, "scrollY": 0}]), ("Map001", map1)]:
    w("data/%s.json" % name, obj)

# ---------------------------------------------------------------- stand-in art (plain shapes)
a5 = Image.new("RGBA", (8 * T, 16 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(a5)


def tile(ix, base, speck, extra=None):
    x0, y0 = (ix % 8) * T, (ix // 8) * T
    d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], fill=base)
    r = random.Random(ix)
    for _ in range(18):
        sx, sy = x0 + r.randrange(T), y0 + r.randrange(T)
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=speck)
    if extra:
        extra(x0, y0)


tile(0, (112, 104, 120), (96, 88, 104), lambda x0, y0: d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], outline=(88, 80, 96)))
tile(1, (120, 112, 128), (104, 96, 112), lambda x0, y0: d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], outline=(88, 80, 96)))
tile(2, (70, 62, 78), (58, 50, 66))
tile(3, (84, 74, 96), (70, 62, 80), lambda x0, y0: [d.line([x0, y0 + k, x0 + T, y0 + k], fill=(60, 52, 70)) for k in (16, 32)])
tile(4, (150, 140, 160), (134, 124, 144), lambda x0, y0: d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], outline=(120, 110, 130)))
tile(5, (120, 64, 70), (104, 54, 60), lambda x0, y0: [d.line([x0 + 4, y0, x0 + 4, y0 + T], fill=(200, 170, 90)), d.line([x0 + 43, y0, x0 + 43, y0 + T], fill=(200, 170, 90))])
tile(6, (70, 62, 78), (58, 50, 66), lambda x0, y0: d.ellipse([x0 + 8, y0 + 8, x0 + 40, y0 + 40], fill=(150, 140, 160), outline=(50, 44, 56), width=2))
save(a5, "img/tilesets/Bench_A5.png")

PALETTE = [(70, 60, 80), (110, 160, 90), (200, 110, 80), (90, 120, 170), (160, 130, 90), (140, 90, 150), (120, 120, 120), (180, 160, 60)]
HAIR = [(120, 60, 60), (90, 170, 90), (220, 110, 70), (70, 60, 50), (200, 180, 120), (60, 40, 30), (230, 220, 200), (40, 40, 60)]


def chibi(dr, ox, oy, col, hair, facing, step):
    lx = [-2, 0, 2][step]
    dr.rectangle([ox + 17 + lx, oy + 40, ox + 21 + lx, oy + 46], fill=(50, 45, 45))
    dr.rectangle([ox + 27 - lx, oy + 40, ox + 31 - lx, oy + 46], fill=(50, 45, 45))
    dr.rectangle([ox + 14, oy + 29, ox + 34, oy + 41], fill=col, outline=(30, 25, 25))
    dr.ellipse([ox + 9, oy + 4, ox + 39, oy + 30], fill=(244, 220, 196), outline=(30, 25, 25))
    dr.chord([ox + 8, oy + 2, ox + 40, oy + 26], 180, 360, fill=hair, outline=(30, 25, 25))
    if facing == 8:
        dr.ellipse([ox + 9, oy + 3, ox + 39, oy + 29], fill=hair, outline=(30, 25, 25))
    else:
        for e in {2: (18, 30), 4: (13, 22), 6: (26, 35)}[facing]:
            dr.rectangle([ox + e, oy + 18, ox + e + 2, oy + 21], fill=(30, 25, 25))


def beast(dr, ox, oy, col, kind, facing, step):
    b = [0, 2, 0][step]
    if kind == 0:     # round blob
        dr.ellipse([ox + 8, oy + 16 + b, ox + 40, oy + 46], fill=col, outline=(30, 25, 25), width=2)
    elif kind == 1:   # tall sprout
        dr.polygon([(ox + 24, oy + 6 + b), (ox + 40, oy + 46), (ox + 8, oy + 46)], fill=col, outline=(30, 25, 25))
    else:             # wide shell
        dr.chord([ox + 4, oy + 18 + b, ox + 44, oy + 58], 180, 360, fill=col, outline=(30, 25, 25), width=2)
        dr.rectangle([ox + 6, oy + 38, ox + 42, oy + 44], fill=col, outline=(30, 25, 25))
    if facing != 8:
        for e in {2: (18, 28), 4: (12, 20), 6: (28, 36)}[facing]:
            dr.rectangle([ox + e, oy + 30 + b, ox + e + 3, oy + 34 + b], fill=(30, 25, 25))


sheet = Image.new("RGBA", (12 * T, 8 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(sheet)
for ci in range(8):
    bx, by = (ci % 4) * 3 * T, (ci // 4) * 4 * T
    for row, facing in enumerate([2, 4, 6, 8]):
        for p in range(3):
            chibi(d, bx + p * T, by + row * T, PALETTE[ci], HAIR[ci], facing, p)
save(sheet, "img/characters/Bench_Folk.png")

sheet = Image.new("RGBA", (12 * T, 8 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(sheet)
for ci, (col, kind) in enumerate([((120, 190, 140), 0), ((220, 170, 90), 1), ((150, 130, 200), 2)]):
    bx, by = (ci % 4) * 3 * T, (ci // 4) * 4 * T
    for row, facing in enumerate([2, 4, 6, 8]):
        for p in range(3):
            beast(d, bx + p * T, by + row * T, col, kind, facing, p)
save(sheet, "img/characters/Bench_Beasts.png")

# stand-in crystal cluster prop: one tall 48x96 cell, same in every frame (a box of shapes, not art)
cr = Image.new("RGBA", (3 * T, 4 * 2 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(cr)
for row in range(4):
    for p in range(3):
        ox, oy = p * T, row * 2 * T
        d.rectangle([ox + 8, oy + 80, ox + 40, oy + 95], fill=(90, 82, 100), outline=(40, 34, 46), width=2)      # altar
        for (cx, top, wd, col) in [(24, 18, 9, (170, 220, 250)), (14, 40, 6, (140, 190, 235)), (34, 36, 7, (150, 205, 245))]:
            d.polygon([(ox + cx, oy + top), (ox + cx + wd, oy + 62), (ox + cx, oy + 78), (ox + cx - wd, oy + 62)], fill=col, outline=(40, 60, 90))
save(cr, "img/characters/!$Bench_Crystal.png")

icons = Image.new("RGBA", (16 * 32, 2 * 32), (0, 0, 0, 0))
d = ImageDraw.Draw(icons)
d.ellipse([32 + 7, 7, 32 + 25, 25], outline=(230, 190, 70), width=4)                                     # 1 ring
d.rounded_rectangle([64 + 6, 10, 64 + 26, 28], 5, fill=(170, 120, 70), outline=(60, 40, 20), width=2)    # 2 pouch
d.rectangle([96 + 6, 13, 96 + 16, 19], fill=(210, 200, 120)); d.rectangle([96 + 16, 15, 96 + 27, 17], fill=(210, 200, 120))  # 3 key
save(icons, "img/system/IconSet.png")
for n in ["Window", "Balloon", "Shadow1", "Shadow2", "Damage", "States", "ButtonSet", "GameOver", "Loading", "Weapons1", "Weapons2", "Weapons3"]:
    save(Image.new("RGBA", (192, 192) if n == "Window" else (96, 64), (0, 0, 0, 0)), "img/system/%s.png" % n)

# ---------------------------------------------------------------- plugins
os.makedirs(os.path.join(OUT, "js", "plugins"), exist_ok=True)
shutil.copy(os.path.join(MV, "plugins", "CQ_Summon.js"), os.path.join(OUT, "js", "plugins", "CQ_Summon.js"))
shutil.copy(os.path.join(HERE, "Bench_Boot.js"), os.path.join(OUT, "js", "plugins", "Bench_Boot.js"))
plugins = [
    {"name": "Bench_Boot", "status": True, "description": "", "parameters": {}},
    {"name": "CQ_Summon", "status": True, "description": "", "parameters": {
        "Teraspark variable": "0", "Price per portal": "1", "Most portals at once": "10", "Odds 3/4/5": "75,22,3",
        "6 star chance": "10000", "5 star pity": "90", "6 star pity": "10000", "Portal region": "30", "Altar region": "31", "Door sheet": "",
        "Trinkets": "1,2,3",
        "Monsters": json.dumps("Stand-in beast: blob=Bench_Beasts:0\nStand-in beast: sprout=Bench_Beasts:1\nStand-in beast: shell=Bench_Beasts:2"),
        "Hero classes": json.dumps("Aria=2,3\nLaura=4\nMara=5,6\nNero=7"),
        "Axioms": json.dumps(""), "Font": "GameFont",
        "Sounds": "CQSM_offer,CQSM_hum,CQSM_beam,CQSM_open,CQSM_rare"}},
]
open(os.path.join(OUT, "js", "plugins.js"), "w").write("var $plugins =\n" + json.dumps(plugins, indent=1) + ";\n")
print("bench ready:", OUT)
