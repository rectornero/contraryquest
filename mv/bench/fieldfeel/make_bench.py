#!/usr/bin/env python3
"""Cloud test bench for CQ_FieldFeel.

A tiny RPG Maker MV game made only of things we may copy freely: RPG Maker MV's open-source core scripts
(github.com/rpgtkoolmv/corescript, MIT), data written here, our own sounds (mv/tools/make_step_sounds.py) and plain
stand-in shapes drawn here (never pack, RTP or Aekashics art). Test tool only; nothing here ships.

Usage: python3 make_bench.py <corescript checkout> <out dir> [--drawn]
  --drawn  also writes stand-in "drawn sheets" for Nero to test the hand-drawn frame path (boxes, not art)
"""
import json, os, shutil, sys, random
from PIL import Image, ImageDraw

CORE, OUT = sys.argv[1], sys.argv[2]
DRAWN = "--drawn" in sys.argv
HERE = os.path.dirname(os.path.abspath(__file__))
MV = os.path.dirname(os.path.dirname(HERE))
random.seed(5)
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
html = open(os.path.join(CORE, "template", "index.html")).read().replace("<title></title>", "<title>CQ FieldFeel bench</title>")
open(os.path.join(OUT, "index.html"), "w").write(html)
open(os.path.join(OUT, "fonts", "gamefont.css"), "w").write(
    "@font-face { font-family: GameFont; src: local('DejaVu Serif'), local('DejaVu Sans'), local('Arial'); }\n")
os.makedirs(os.path.join(OUT, "audio", "se"))
for f in os.listdir(os.path.join(MV, "assets", "se")):
    if f.startswith("CQFF_"):
        shutil.copy(os.path.join(MV, "assets", "se", f), os.path.join(OUT, "audio", "se", f))


def sound(name="", vol=90):
    return {"name": name, "pan": 0, "pitch": 100, "volume": vol}


# ---------------------------------------------------------------- data
cast = [(1, "Nero", 0), (2, "Aria", 1), (3, "Laura", 2), (4, "Mara", 7)]
actors, classes = [None], [None]
for (i, name, si) in cast:
    actors.append({"id": i, "battlerName": "", "characterIndex": si, "characterName": "Bench_Folk", "classId": 1,
                   "equips": [0, 0, 0, 0, 0], "faceIndex": 0, "faceName": "", "traits": [], "initialLevel": 1,
                   "maxLevel": 99, "name": name, "nickname": "", "note": "", "profile": ""})
classes.append({"id": 1, "expParams": [30, 20, 30, 30], "learnings": [], "name": "Folk", "note": "",
                "params": [[0] + [100] * 99] * 8, "traits": []})
terms = {"basic": [""] * 10, "commands": [""] * 26, "params": [""] * 10, "messages": {}}
system = {
    "airship": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "boat": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "ship": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "armorTypes": [""], "attackMotions": [], "battleBgm": sound(), "battleback1Name": "", "battleback2Name": "",
    "battlerHue": 0, "battlerName": "", "currencyUnit": "G", "defeatMe": sound(), "editMapId": 1, "elements": [""],
    "equipTypes": ["", "Weapon", "Shield", "Head", "Body", "Accessory"], "gameTitle": "CQ FieldFeel bench",
    "gameoverMe": sound(), "locale": "en_US", "magicSkills": [], "menuCommands": [True] * 6, "optDisplayTp": True,
    "optDrawTitle": True, "optExtraExp": False, "optFloorDeath": False, "optFollowers": True, "optSideView": False,
    "optSlipDeath": False, "optTransparent": False, "partyMembers": [1, 2, 3, 4], "skillTypes": [""],
    "sounds": [sound()] * 24, "startMapId": 1, "startX": 4, "startY": 8, "switches": [""] * 21, "terms": terms,
    "testBattlers": [], "testTroopId": 0, "title1Name": "", "title2Name": "", "titleBgm": sound(),
    "variables": [""] * 21, "versionId": 1, "victoryMe": sound(), "weaponTypes": [""], "windowTone": [0, 0, 0, 0],
}

W, H = 50, 14
A5 = 1536
GRASS, DIRT, WALL, ROOF, DOOR, STONE, WOOD, PUDDLE = [A5 + i for i in range(8)]
flags = [0] * 8192
flags[0] = 0x10
for t in (WALL, ROOF):
    flags[t] = 0x0f
flags[WOOD] = 1 << 12          # terrain tag 1 (the tileset note says tag 1 is wood)
tileset = {"id": 1, "flags": flags, "mode": 1, "name": "Bench", "note": "<floor 1: wood>",
           "tilesetNames": ["", "", "", "", "Bench_A5", "", "", "", ""]}
layer = [[0] * (W * H) for _ in range(6)]
for y in range(H):
    for x in range(W):
        t = GRASS
        if 7 <= y <= 9:
            t = DIRT if x < 10 else GRASS if x < 17 else STONE if x < 25 else WOOD if x < 31 else PUDDLE if x < 35 else DIRT
        if 18 <= x <= 24 and 1 <= y <= 5:          # a house on the stone square, to bump into
            t = ROOF if y <= 3 else WALL
            if y == 5 and x == 21:
                t = DOOR
        layer[0][y * W + x] = t
data = sum(layer, [])


def event(eid, x, y, name, idx, note="", direction=2, move=0):
    return {"id": eid, "name": "EV%03d" % eid, "note": note, "x": x, "y": y, "pages": [{
        "conditions": {"actorId": 1, "actorValid": False, "itemId": 1, "itemValid": False, "selfSwitchCh": "A",
                       "selfSwitchValid": False, "switch1Id": 1, "switch1Valid": False, "switch2Id": 1,
                       "switch2Valid": False, "variableId": 1, "variableValid": False, "variableValue": 0},
        "directionFix": False, "image": {"characterIndex": idx, "characterName": name, "direction": direction,
                                         "pattern": 1, "tileId": 0},
        "list": [{"code": 0, "indent": 0, "parameters": []}], "moveFrequency": 3,
        "moveRoute": {"list": [{"code": 0, "parameters": []}], "repeat": True, "skippable": False, "wait": False},
        "moveSpeed": 3, "moveType": move, "priorityType": 1, "stepAnime": False, "through": False, "trigger": 0,
        "walkAnime": True}]}


events = [None, event(1, 13, 5, "Bench_Folk", 3), event(2, 27, 11, "Bench_Folk", 4, direction=8)]
map1 = {"autoplayBgm": False, "autoplayBgs": False, "battleback1Name": "", "battleback2Name": "", "bgm": sound(),
        "bgs": sound(), "disableDashing": False, "displayName": "", "encounterList": [], "encounterStep": 30,
        "height": H, "note": "", "parallaxLoopX": False, "parallaxLoopY": False, "parallaxName": "",
        "parallaxShow": True, "parallaxSx": 0, "parallaxSy": 0, "scrollType": 0, "specifyBattleback": False,
        "tilesetId": 1, "width": W, "data": data, "events": events}

for name, obj in [("Actors", actors), ("Classes", classes), ("Skills", [None]), ("Items", [None]),
                  ("Weapons", [None]), ("Armors", [None]), ("Enemies", [None]), ("Troops", [None]),
                  ("States", [None]), ("Animations", [None]), ("Tilesets", [None, tileset]),
                  ("CommonEvents", [None]), ("System", system),
                  ("MapInfos", [None, {"id": 1, "expanded": False, "name": "Bench lane", "order": 1, "parentId": 0,
                                       "scrollX": 0, "scrollY": 0}]), ("Map001", map1)]:
    w("data/%s.json" % name, obj)

# ---------------------------------------------------------------- stand-in art (plain shapes)
a5 = Image.new("RGBA", (8 * T, 16 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(a5)


def tile(ix, base, speck, extra=None):
    x0, y0 = (ix % 8) * T, (ix // 8) * T
    d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], fill=base)
    r = random.Random(ix)
    for _ in range(22):
        sx, sy = x0 + r.randrange(T), y0 + r.randrange(T)
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=speck)
    if extra:
        extra(x0, y0)


tile(0, (132, 176, 92), (112, 156, 78))                                         # grass
tile(1, (196, 168, 122), (170, 144, 104))                                       # dirt
tile(2, (150, 112, 80), (130, 96, 68), lambda x0, y0: [d.line([x0, y0 + k, x0 + T, y0 + k], fill=(110, 80, 56)) for k in (12, 24, 36)])
tile(3, (84, 124, 130), (70, 108, 114))                                         # roof
tile(4, (150, 112, 80), (130, 96, 68), lambda x0, y0: d.rectangle([x0 + 8, y0, x0 + 39, y0 + 47], fill=(96, 62, 36), outline=(60, 38, 22), width=2))
tile(5, (168, 166, 160), (140, 138, 132), lambda x0, y0: [d.line([x0, y0 + 23, x0 + T, y0 + 23], fill=(130, 128, 122)), d.line([x0 + 24, y0, x0 + 24, y0 + 23], fill=(130, 128, 122))])
tile(6, (176, 126, 78), (156, 108, 64), lambda x0, y0: [d.line([x0, y0 + k, x0 + T, y0 + k], fill=(120, 80, 46), width=2) for k in (0, 16, 32)])
tile(7, (108, 150, 196), (140, 180, 220))                                       # puddle
save(a5, "img/tilesets/Bench_A5.png")

PALETTE = [(70, 60, 80), (110, 160, 90), (200, 110, 80), (90, 120, 170), (160, 130, 90), (140, 90, 150),
           (120, 120, 120), (180, 160, 60)]
HAIR = [(120, 60, 60), (90, 170, 90), (220, 110, 70), (70, 60, 50), (200, 180, 120), (60, 40, 30),
        (230, 220, 200), (40, 40, 60)]


def chibi(dr, ox, oy, col, hair, facing, step):
    lx = [-2, 0, 2][step]
    dr.rectangle([ox + 17 + lx, oy + 40, ox + 21 + lx, oy + 46], fill=(50, 45, 45))
    dr.rectangle([ox + 27 - lx, oy + 40, ox + 31 - lx, oy + 46], fill=(50, 45, 45))
    dr.rectangle([ox + 14, oy + 29, ox + 34, oy + 41], fill=col, outline=(30, 25, 25))
    dr.rectangle([ox + 14, oy + 36, ox + 34, oy + 37], fill=(90, 60, 30))
    dr.ellipse([ox + 9, oy + 4, ox + 39, oy + 30], fill=(244, 220, 196), outline=(30, 25, 25))
    dr.chord([ox + 8, oy + 2, ox + 40, oy + 26], 180, 360, fill=hair, outline=(30, 25, 25))
    if facing == 8:
        dr.ellipse([ox + 9, oy + 3, ox + 39, oy + 29], fill=hair, outline=(30, 25, 25))
    else:
        ex = {2: (18, 30), 4: (13, 22), 6: (26, 35)}[facing]
        for e in ex:
            dr.rectangle([ox + e, oy + 18, ox + e + 2, oy + 21], fill=(30, 25, 25))


sheet = Image.new("RGBA", (12 * T, 8 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(sheet)
for ci in range(8):
    bx, by = (ci % 4) * 3 * T, (ci // 4) * 4 * T
    for row, facing in enumerate([2, 4, 6, 8]):
        for p in range(3):
            chibi(d, bx + p * T, by + row * T, PALETTE[ci], HAIR[ci], facing, p)
save(sheet, "img/characters/Bench_Folk.png")

drawn = ""
if DRAWN:
    # Stand-in "drawn sheets" (numbered boxes) only to prove the frame path works. Not art.
    idle = Image.new("RGBA", (4 * T, 3 * T), (0, 0, 0, 0))
    d = ImageDraw.Draw(idle)
    for row, col in enumerate([(230, 120, 90), (120, 170, 230), (150, 200, 120)]):
        for fr in range(4):
            x0, y0 = fr * T, row * T
            top = 8 + (fr * 6 if row == 2 else 0)
            d.rectangle([x0 + 12, y0 + top, x0 + 36, y0 + 46], fill=col, outline=(30, 25, 25), width=2)
            d.text((x0 + 20, y0 + top + 4), str(fr + 1), fill=(30, 25, 25))
    save(idle, "img/characters/Bench_Nero_idle.png")
    run = Image.new("RGBA", (3 * T, 4 * T), (0, 0, 0, 0))
    d = ImageDraw.Draw(run)
    for row in range(4):
        for p in range(3):
            d.polygon([(p * T + 10, row * T + 46), (p * T + 30, row * T + 8), (p * T + 40, row * T + 46)], fill=(240, 200, 60), outline=(30, 25, 25))
    save(run, "img/characters/Bench_Nero_run.png")
    drawn = "Nero=idle:Bench_Nero_idle,run:Bench_Nero_run"

for n in ["Window", "IconSet", "Balloon", "Shadow1", "Shadow2", "Damage", "States", "ButtonSet", "GameOver", "Loading", "Weapons1", "Weapons2", "Weapons3"]:
    save(Image.new("RGBA", (192, 192) if n == "Window" else (96, 64), (0, 0, 0, 0)), "img/system/%s.png" % n)

# ---------------------------------------------------------------- plugins
os.makedirs(os.path.join(OUT, "js", "plugins"), exist_ok=True)
shutil.copy(os.path.join(MV, "plugins", "CQ_FieldFeel.js"), os.path.join(OUT, "js", "plugins", "CQ_FieldFeel.js"))
shutil.copy(os.path.join(HERE, "Bench_Boot.js"), os.path.join(OUT, "js", "plugins", "Bench_Boot.js"))
plugins = [
    {"name": "Bench_Boot", "status": True, "description": "", "parameters": {}},
    {"name": "CQ_FieldFeel", "status": True, "description": "", "parameters": {
        "Walk styles": json.dumps("Nero=lazy\nAria=brisk"), "Drawn sheets": json.dumps(drawn)}},
]
open(os.path.join(OUT, "js", "plugins.js"), "w").write("var $plugins =\n" + json.dumps(plugins, indent=1) + ";\n")
print("bench ready:", OUT)
