#!/usr/bin/env python3
"""Cloud test bench for CQ_MapLook.

A tiny RPG Maker MV game made only of things we may copy freely:
RPG Maker MV's open-source core scripts (github.com/rpgtkoolmv/corescript, MIT), data written here,
and plain stand-in shapes drawn here (never pack, RTP or Aekashics art). Test tool only; nothing ships.

Usage: python3 make_bench.py <corescript checkout> <out dir>
"""
import json, os, shutil, sys, random
from PIL import Image, ImageDraw

CORE, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
MV = os.path.dirname(os.path.dirname(HERE))
random.seed(3)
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
html = open(os.path.join(CORE, "template", "index.html")).read().replace("<title></title>", "<title>CQ MapLook bench</title>")
open(os.path.join(OUT, "index.html"), "w").write(html)
open(os.path.join(OUT, "fonts", "gamefont.css"), "w").write(
    "@font-face { font-family: GameFont; src: local('DejaVu Sans'), local('Arial'); }\n")


def sound(name="", vol=90):
    return {"name": name, "pan": 0, "pitch": 100, "volume": vol}


# ---------------------------------------------------------------- data
cast = [(1, "Nero", 0), (2, "Aria", 1), (3, "Laura", 2)]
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
    "equipTypes": ["", "Weapon", "Shield", "Head", "Body", "Accessory"], "gameTitle": "CQ MapLook bench",
    "gameoverMe": sound(), "locale": "en_US", "magicSkills": [], "menuCommands": [True] * 6, "optDisplayTp": True,
    "optDrawTitle": True, "optExtraExp": False, "optFloorDeath": False, "optFollowers": True, "optSideView": False,
    "optSlipDeath": False, "optTransparent": False, "partyMembers": [1, 2, 3], "skillTypes": [""],
    "sounds": [sound()] * 24, "startMapId": 1, "startX": 12, "startY": 9, "switches": [""] * 21, "terms": terms,
    "testBattlers": [], "testTroopId": 0, "title1Name": "", "title2Name": "", "titleBgm": sound(),
    "variables": [""] * 21, "versionId": 1, "victoryMe": sound(), "weaponTypes": [""], "windowTone": [0, 0, 0, 0],
}

W, H = 27, 15
A5 = 1536
GRASS, DIRT, WALL, ROOF, DOOR = A5, A5 + 1, A5 + 2, A5 + 3, A5 + 4
flags = [0] * 8192
flags[0] = 0x10
for t in (WALL, ROOF, DOOR):
    flags[t] = 0x0f
flags[DOOR] = 0
tileset = {"id": 1, "flags": flags, "mode": 1, "name": "Bench", "note": "",
           "tilesetNames": ["", "", "", "", "Bench_A5", "", "", "", ""]}
layer = [[0] * (W * H) for _ in range(6)]
for y in range(H):
    for x in range(W):
        t = DIRT if 7 <= y <= 11 or 11 <= x <= 14 else GRASS
        if 3 <= x <= 9 and 1 <= y <= 5:
            t = ROOF if y <= 3 else WALL
            if y == 5 and x == 6:
                t = DOOR
        layer[0][y * W + x] = t
data = sum(layer, [])


def event(eid, x, y, name, idx, note="", comments=(), direction=2, move=0, balloon=0):
    lst = [{"code": 108, "indent": 0, "parameters": [c]} for c in comments]
    lst.append({"code": 0, "indent": 0, "parameters": []})
    return {"id": eid, "name": "EV%03d" % eid, "note": note, "x": x, "y": y, "pages": [{
        "conditions": {"actorId": 1, "actorValid": False, "itemId": 1, "itemValid": False, "selfSwitchCh": "A",
                       "selfSwitchValid": False, "switch1Id": 1, "switch1Valid": False, "switch2Id": 1,
                       "switch2Valid": False, "variableId": 1, "variableValid": False, "variableValue": 0},
        "directionFix": False, "image": {"characterIndex": idx, "characterName": name, "direction": direction,
                                         "pattern": 1, "tileId": 0},
        "list": lst, "moveFrequency": 3, "moveRoute": {"list": [{"code": 0, "parameters": []}], "repeat": True,
                                                       "skippable": False, "wait": False},
        "moveSpeed": 3, "moveType": move, "priorityType": 1, "stepAnime": False, "through": False, "trigger": 0,
        "walkAnime": True}]}


events = [None,
          event(1, 8, 8, "Bench_Folk", 3),
          event(2, 17, 8, "Bench_Folk", 4, direction=4),
          event(3, 19, 10, "Bench_Folk", 5),
          event(4, 5, 6, "", 0, note="<light: 80 #ffb45a -30>"),        # lantern by the door (no picture)
          event(5, 7, 6, "", 0, comments=["<light: 80 #ffb45a -30>"]),  # same, from a page comment
          event(6, 22, 9, "Bench_Folk", 6, note="<no shadow>"),
          event(7, 4, 10, "!Bench_Prop", 0)]
map1 = {"autoplayBgm": False, "autoplayBgs": False, "battleback1Name": "", "battleback2Name": "", "bgm": sound(),
        "bgs": sound(), "disableDashing": False, "displayName": "", "encounterList": [], "encounterStep": 30,
        "height": H, "note": "", "parallaxLoopX": False, "parallaxLoopY": False, "parallaxName": "",
        "parallaxShow": True, "parallaxSx": 0, "parallaxSy": 0, "scrollType": 0, "specifyBattleback": False,
        "tilesetId": 1, "width": W, "data": data, "events": events}

for name, obj in [("Actors", actors), ("Classes", classes), ("Skills", [None]), ("Items", [None]),
                  ("Weapons", [None]), ("Armors", [None]), ("Enemies", [None]), ("Troops", [None]),
                  ("States", [None]), ("Animations", [None]), ("Tilesets", [None, tileset]),
                  ("CommonEvents", [None]), ("System", system),
                  ("MapInfos", [None, {"id": 1, "expanded": False, "name": "Bench town", "order": 1, "parentId": 0,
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
tile(0, (132, 176, 92), (112, 156, 78))
tile(1, (196, 168, 122), (170, 144, 104))
tile(2, (150, 112, 80), (130, 96, 68), lambda x0, y0: [d.line([x0, y0 + k, x0 + T, y0 + k], fill=(110, 80, 56)) for k in (12, 24, 36)])
tile(3, (84, 124, 130), (70, 108, 114))
tile(4, (150, 112, 80), (130, 96, 68), lambda x0, y0: d.rectangle([x0 + 8, y0 - 0, x0 + 39, y0 + 47], fill=(96, 62, 36), outline=(60, 38, 22), width=2))
save(a5, "img/tilesets/Bench_A5.png")

PALETTE = [(70, 60, 80), (110, 160, 90), (200, 110, 80), (90, 120, 170), (160, 130, 90), (140, 90, 150),
           (120, 120, 120), (180, 160, 60)]
HAIR = [(120, 60, 60), (90, 170, 90), (220, 110, 70), (70, 60, 50), (200, 180, 120), (60, 40, 30),
        (230, 220, 200), (40, 40, 60)]


def chibi(dr, ox, oy, col, hair, facing, step):
    # a big-headed stand-in in a 48x48 cell: head rows 3-29, body 29-47 (like an RTP-template sprite)
    lx = [-2, 0, 2][step]
    dr.rectangle([ox + 17 + lx, oy + 40, ox + 21 + lx, oy + 46], fill=(50, 45, 45))      # legs
    dr.rectangle([ox + 27 - lx, oy + 40, ox + 31 - lx, oy + 46], fill=(50, 45, 45))
    dr.rectangle([ox + 14, oy + 29, ox + 34, oy + 41], fill=col, outline=(30, 25, 25))   # body
    dr.rectangle([ox + 14, oy + 36, ox + 34, oy + 37], fill=(90, 60, 30))                # belt
    dr.ellipse([ox + 9, oy + 4, ox + 39, oy + 30], fill=(244, 220, 196), outline=(30, 25, 25))  # head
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

prop = Image.new("RGBA", (12 * T, 8 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(prop)
for row in range(4):
    for p in range(3):
        d.rectangle([p * T + 12, row * T + 20, p * T + 36, row * T + 44], fill=(140, 100, 60), outline=(70, 50, 30), width=2)
save(prop, "img/characters/!Bench_Prop.png")

for n in ["Window", "IconSet", "Balloon", "Shadow1", "Shadow2", "Damage", "States", "ButtonSet", "GameOver", "Loading", "Weapons1", "Weapons2", "Weapons3"]:
    save(Image.new("RGBA", (192, 192) if n == "Window" else (96, 64), (0, 0, 0, 0)), "img/system/%s.png" % n)

# ---------------------------------------------------------------- plugins
os.makedirs(os.path.join(OUT, "js", "plugins"), exist_ok=True)
shutil.copy(os.path.join(MV, "plugins", "CQ_MapLook.js"), os.path.join(OUT, "js", "plugins", "CQ_MapLook.js"))
shutil.copy(os.path.join(HERE, "Bench_Boot.js"), os.path.join(OUT, "js", "plugins", "Bench_Boot.js"))
plugins = [
    {"name": "Bench_Boot", "status": True, "description": "", "parameters": {}},
    {"name": "CQ_MapLook", "status": True, "description": "", "parameters": {
        "Tall actors": json.dumps("Nero=11\nLaura=11"), "Light sheets": json.dumps("")}},
]
open(os.path.join(OUT, "js", "plugins.js"), "w").write("var $plugins =\n" + json.dumps(plugins, indent=1) + ";\n")
print("bench ready:", OUT)
