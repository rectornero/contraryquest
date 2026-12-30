#!/usr/bin/env python3
"""Build the cloud test bench for CQ_Night (ConQuest's night on MV).

A tiny RPG Maker MV game made only of things we may copy freely:
- RPG Maker MV's open-source core scripts (github.com/rpgtkoolmv/corescript, MIT),
- data files written by this script,
- stand-in art drawn by this script (plain shapes, never pack or Aekashics art),
- our plugin and our own effects/sounds from mv/assets.

Usage: python3 make_bench.py <corescript checkout> <out dir>
The bench is a test tool only. Nothing here ships in the game.
"""
import json, os, shutil, subprocess, sys, random
from PIL import Image, ImageDraw

CORE, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
NIGHT = os.path.dirname(HERE)
random.seed(7)


def w(path, obj):
    full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w") as f:
        json.dump(obj, f)


def concat(name):
    order = json.load(open(os.path.join(CORE, name + ".json")))
    src = "\n".join(open(os.path.join(CORE, p)).read() for p in order)
    os.makedirs(os.path.join(OUT, "js"), exist_ok=True)
    open(os.path.join(OUT, "js", name + ".js"), "w").write(src)


# ---------------------------------------------------------------- engine
if os.path.exists(OUT):
    shutil.rmtree(OUT)
os.makedirs(OUT)
for n in ["rpg_core", "rpg_managers", "rpg_objects", "rpg_scenes", "rpg_sprites", "rpg_windows"]:
    concat(n)
shutil.copytree(os.path.join(CORE, "js", "libs"), os.path.join(OUT, "js", "libs"))
shutil.copy(os.path.join(CORE, "js", "main.js"), os.path.join(OUT, "js", "main.js"))
shutil.copytree(os.path.join(CORE, "template", "fonts"), os.path.join(OUT, "fonts"))
html = open(os.path.join(CORE, "template", "index.html")).read().replace("<title></title>", "<title>CQ Night bench</title>")
open(os.path.join(OUT, "index.html"), "w").write(html)
# The template's font css points at mplus; give it a plain fallback so text still draws.
open(os.path.join(OUT, "fonts", "gamefont.css"), "w").write(
    "@font-face { font-family: GameFont; src: local('DejaVu Sans'), local('Arial'); }\n")

# ---------------------------------------------------------------- data
def sound(name="", vol=90):
    return {"name": name, "pan": 0, "pitch": 100, "volume": vol}


def curve(base, per, top=99):
    return [0] + [int(base + per * (lv - 1)) for lv in range(1, top + 1)]



CANAL = json.loads(subprocess.check_output(["node", "-e",
    "var c=require(process.argv[1]);process.stdout.write(JSON.stringify({W:c.W,H:c.H,grid:c.grid(),lamps:c.lamps,start:c.start}))",
    os.path.join(NIGHT, "tests", "canal_map.js")]))

actors = [None]
classes = [None]
CAST = ["Nero", "Aria", "Laura", "Charlotte", "Wilhelm", "Mara", "Zephir"]
for i, name in enumerate(CAST, 1):
    actors.append({
        "id": i, "battlerName": "", "characterIndex": i - 1, "characterName": "Bench_Crew", "classId": 1,
        "equips": [0, 0, 0, 0, 0], "faceIndex": 0, "faceName": "", "traits": [],
        "initialLevel": 1, "maxLevel": 99, "name": name, "nickname": "", "note": "", "profile": "",
    })
classes.append({"id": 1, "expParams": [30, 20, 30, 30], "learnings": [], "name": "Crew", "note": "",
                "params": [[0] + [100] * 99 for _ in range(8)], "traits": []})
terms = {
    "basic": ["Level", "Lv", "HP", "HP", "MP", "MP", "TP", "TP", "EXP", "EXP"],
    "commands": ["Fight", "Escape", "Attack", "Guard", "Item", "Skill", "Equip", "Status", "Formation", "Save",
                 "Game End", "Options", "Weapon", "Armor", "Key Item", "Equip", "Optimize", "Clear", "New Game",
                 "Continue", None, "To Title", "Cancel", None, "Buy", "Sell"],
    "params": ["Max HP", "Max MP", "Attack", "Defense", "M.Attack", "M.Defense", "Agility", "Luck", "Hit", "Evasion"],
    "messages": {k: "" for k in ["actionFailure", "actorDamage", "actorDrain", "actorGain", "actorLoss",
                                  "actorNoDamage", "actorNoHit", "actorRecovery", "alwaysDash", "bgmVolume",
                                  "bgsVolume", "buffAdd", "buffRemove", "commandRemember", "counterAttack",
                                  "criticalToActor", "criticalToEnemy", "debuffAdd", "defeat", "emerge",
                                  "enemyDamage", "enemyDrain", "enemyGain", "enemyLoss", "enemyNoDamage",
                                  "enemyNoHit", "enemyRecovery", "escapeFailure", "escapeStart", "evasion",
                                  "expNext", "expTotal", "file", "levelUp", "loadMessage", "magicEvasion",
                                  "magicReflection", "meVolume", "obtainExp", "obtainGold", "obtainItem",
                                  "obtainSkill", "partyName", "possession", "preemptive", "saveMessage",
                                  "seVolume", "substitute", "surprise", "useItem", "victory"]},
}
terms["messages"]["levelUp"] = "%1 reached %2 %3!"
system = {
    "airship": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "boat": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "ship": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "armorTypes": ["", "General"], "attackMotions": [{"type": 0, "weaponImageId": 0}] * 13,
    "battleBgm": sound(), "battleback1Name": "", "battleback2Name": "", "battlerHue": 0, "battlerName": "",
    "currencyUnit": "G", "defeatMe": sound(), "editMapId": 1, "elements": ["", "Physical"],
    "equipTypes": ["", "Weapon", "Shield", "Head", "Body", "Accessory"], "gameTitle": "CQ Night bench",
    "gameoverMe": sound(), "locale": "en_US", "magicSkills": [], "menuCommands": [True] * 6,
    "optDisplayTp": True, "optDrawTitle": True, "optExtraExp": False, "optFloorDeath": False,
    "optFollowers": True, "optSideView": False, "optSlipDeath": False, "optTransparent": False,
    "partyMembers": [1, 2], "skillTypes": ["", "Skill"], "sounds": [sound()] * 24,
    "startMapId": 1, "startX": CANAL["start"][0], "startY": CANAL["start"][1], "switches": [""] * 21, "terms": terms,
    "testBattlers": [], "testTroopId": 1, "title1Name": "", "title2Name": "", "titleBgm": sound(),
    "variables": [""] * 21, "versionId": 1, "victoryMe": sound(), "weaponTypes": ["", "Sword"],
    "windowTone": [0, 0, 0, 0],
}


# ---------------------------------------------------------------- the canal map (stand-in for Enetia)
W, H = CANAL["W"], CANAL["H"]
A5 = 1536
STREET, STREET2, BRIDGE, WATER, ROOF = A5 + 0, A5 + 1, A5 + 2, A5 + 3, A5 + 4
B_LAMP = 1
flags = [0] * 8192
flags[0] = 0x10
flags[B_LAMP] = 0x10                       # a lamp post: drawn over the street, no effect on passage
flags[WATER] = 0x0f                        # walkers can't, boats can (0x200 clear): the night reads it as water
flags[ROOF] = 0x0f | 0x200 | 0x400         # houses: nothing passes
tileset = {"id": 1, "flags": flags, "mode": 1, "name": "Bench canal", "note": "",
           "tilesetNames": ["", "", "", "", "Bench_A5", "Bench_B", "", "", ""]}
layer = [[0] * (W * H) for _ in range(6)]
for y, row in enumerate(CANAL["grid"]):
    for x, c in enumerate(row):
        t = {"#": ROOF, "~": WATER}.get(c, STREET2 if (x + y) % 7 == 0 else STREET)
        if c == "." and any(CANAL["grid"][yy][xx] == "~" for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1))
                            if 0 <= yy < H and 0 <= xx < W):
            t = BRIDGE if (CANAL["grid"][y - 1][x] == "~" and CANAL["grid"][y + 1][x] == "~") or \
                          (CANAL["grid"][y][x - 1] == "~" and CANAL["grid"][y][x + 1] == "~") else t
        layer[0][y * W + x] = t
events = [None]
for i, (x, y) in enumerate(CANAL["lamps"], 1):
    layer[2][y * W + x] = B_LAMP
    events.append({"id": i, "name": "Lamp", "note": "<night lamp>", "x": x, "y": y, "pages": [{
        "conditions": {"actorId": 1, "actorValid": False, "itemId": 1, "itemValid": False, "selfSwitchCh": "A",
                       "selfSwitchValid": False, "switch1Id": 1, "switch1Valid": False, "switch2Id": 1,
                       "switch2Valid": False, "variableId": 1, "variableValid": False, "variableValue": 0},
        "directionFix": False, "image": {"characterIndex": 0, "characterName": "", "direction": 2, "pattern": 1,
                                         "tileId": 0}, "list": [{"code": 0, "indent": 0, "parameters": []}],
        "moveFrequency": 3, "moveRoute": {"list": [{"code": 0, "parameters": []}], "repeat": True, "skippable": False,
                                          "wait": False}, "moveSpeed": 3, "moveType": 0, "priorityType": 0,
        "stepAnime": False, "through": False, "trigger": 0, "walkAnime": True}]})
data = sum(layer, [])
map1 = {"autoplayBgm": False, "autoplayBgs": False, "battleback1Name": "", "battleback2Name": "", "bgm": sound(),
        "bgs": sound(), "disableDashing": False, "displayName": "Canal quarter (stand-in)", "encounterList": [],
        "encounterStep": 30, "height": H, "note": "", "parallaxLoopX": False, "parallaxLoopY": False,
        "parallaxName": "", "parallaxShow": True, "parallaxSx": 0, "parallaxSy": 0, "scrollType": 0,
        "specifyBattleback": False, "tilesetId": 1, "width": W, "data": data, "events": events}

w("data/Actors.json", actors)
w("data/Classes.json", classes)
for name in ["Skills", "Items", "Weapons", "Armors", "Enemies", "States", "Animations", "CommonEvents"]:
    w("data/%s.json" % name, [None])
w("data/Troops.json", [None, {"id": 1, "members": [], "name": "none", "pages": []}])
w("data/Tilesets.json", [None, tileset])
w("data/System.json", system)
w("data/MapInfos.json", [None, {"id": 1, "expanded": False, "name": "Canal quarter", "order": 1, "parentId": 0,
                                "scrollX": 0, "scrollY": 0}])
w("data/Map001.json", map1)
w("data/CQ_Night.json", json.load(open(os.path.join(NIGHT, "data", "CQ_Night.bench.json"))))

# ---------------------------------------------------------------- stand-in art (plain shapes, obviously not final)
def save(img, path):
    full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    img.save(full)

T = 48
a5 = Image.new("RGBA", (8 * T, 16 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(a5)
def tile(ix, base, speck, line=None):
    x0, y0 = (ix % 8) * T, (ix // 8) * T
    d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], fill=base)
    r = random.Random(ix)
    for _ in range(14):
        sx, sy = x0 + r.randrange(T), y0 + r.randrange(T)
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=speck)
    if line:
        d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], outline=line)
tile(0, (196, 184, 160), (176, 164, 140), (182, 170, 146))   # cobbles
tile(1, (188, 176, 152), (168, 156, 132), (176, 164, 140))
tile(2, (150, 110, 78), (126, 92, 64), (120, 86, 58))        # bridge planks
tile(3, (70, 120, 160), (110, 160, 200))                     # canal
tile(4, (150, 84, 70), (130, 70, 58), (110, 60, 50))         # roofs
save(a5, "img/tilesets/Bench_A5.png")
b = Image.new("RGBA", (16 * T, 16 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(b)
d.rectangle([1 * T + 22, 14, 1 * T + 26, 46], fill=(60, 56, 50))
d.ellipse([1 * T + 14, 2, 1 * T + 34, 22], fill=(255, 214, 120), outline=(90, 70, 40), width=2)  # lamp post
save(b, "img/tilesets/Bench_B.png")

CREW = [(70, 70, 90), (230, 170, 210), (110, 230, 190), (240, 140, 70), (210, 140, 110), (240, 210, 100), (120, 210, 240)]
def person(dr, ox, oy, col, facing, step):
    bob = [0, -1, 0][step]
    dr.ellipse([ox + 14, oy + 40, ox + 34, oy + 46], fill=(0, 0, 0, 60))
    dr.rounded_rectangle([ox + 14, oy + 20 + bob, ox + 34, oy + 42], 6, fill=col, outline=(30, 30, 30))
    dr.ellipse([ox + 13, oy + 4 + bob, ox + 35, oy + 24 + bob], fill=(240, 220, 200), outline=(30, 30, 30))
    fx = {2: (24, 18), 4: (16, 14), 6: (32, 14), 8: (24, 8)}[facing]
    if facing != 8:
        dr.rectangle([ox + fx[0] - 1, oy + fx[1] + bob, ox + fx[0] + 1, oy + fx[1] + 2 + bob], fill=(30, 30, 30))
    lx = [-3, 0, 3][step]
    dr.rectangle([ox + 17 + lx, oy + 42, ox + 21 + lx, oy + 46], fill=(40, 40, 40))
    dr.rectangle([ox + 27 - lx, oy + 42, ox + 31 - lx, oy + 46], fill=(40, 40, 40))
sheet = Image.new("RGBA", (12 * T, 8 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(sheet)
for ci, col in enumerate(CREW):
    bx, by = (ci % 4) * 3 * T, (ci // 4) * 4 * T
    for row, facing in enumerate([2, 4, 6, 8]):
        for p in range(3):
            person(d, bx + p * T, by + row * T, col, facing, p)
save(sheet, "img/characters/Bench_Crew.png")

def shape(name, size, body, kind):
    im = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    W_, H_ = size
    o = (40, 34, 30)
    if kind == "round":
        d.ellipse([2, H_ * 0.2, W_ - 3, H_ - 3], fill=body, outline=o, width=3)
    elif kind == "wing":
        d.polygon([(W_ * 0.5, H_ * 0.5), (2, H_ * 0.15), (W_ * 0.2, H_ * 0.85)], fill=body, outline=o)
        d.polygon([(W_ * 0.5, H_ * 0.5), (W_ - 3, H_ * 0.15), (W_ * 0.8, H_ * 0.85)], fill=body, outline=o)
        d.ellipse([W_ * 0.4, H_ * 0.35, W_ * 0.6, H_ * 0.75], fill=o)
    elif kind == "long":
        d.rounded_rectangle([2, H_ * 0.45, W_ - 3, H_ - 3], 20, fill=body, outline=o, width=3)
    elif kind == "shell":
        d.pieslice([2, H_ * 0.15, W_ - 3, H_ * 1.6], 180, 360, fill=body, outline=o, width=3)
    elif kind == "kite":
        d.polygon([(W_ * 0.5, 2), (W_ - 3, H_ * 0.45), (W_ * 0.5, H_ - 3), (2, H_ * 0.45)], fill=body, outline=o)
    elif kind == "tall":
        d.rounded_rectangle([W_ * 0.1, 2, W_ * 0.9, H_ - 3], 26, fill=body, outline=o, width=4)
    elif kind == "wave":
        for i, (cx, cy, r) in enumerate([(0.5, 0.55, 0.45), (0.3, 0.35, 0.25), (0.7, 0.3, 0.25), (0.5, 0.2, 0.2)]):
            d.ellipse([W_ * (cx - r), H_ * (cy - r), W_ * (cx + r), H_ * (cy + r)], fill=body, outline=o, width=3)
    d.ellipse([W_ * 0.36, H_ * 0.55, W_ * 0.44, H_ * 0.63], fill=(20, 20, 20))
    d.ellipse([W_ * 0.56, H_ * 0.55, W_ * 0.64, H_ * 0.63], fill=(20, 20, 20))
    save(im, "img/enemies/%s.png" % name)
shape("Bench_Mite", (60, 60), (110, 200, 190), "round")
shape("Bench_Moth", (80, 64), (235, 235, 245), "wing")
shape("Bench_Eel", (100, 60), (80, 120, 220), "long")
shape("Bench_Crab", (90, 70), (220, 160, 80), "shell")
shape("Bench_Kite", (80, 90), (245, 230, 180), "kite")
shape("Bench_Toad", (90, 80), (130, 180, 100), "round")
shape("Bench_Gulper", (100, 90), (80, 140, 100), "round")
shape("Bench_Elite", (100, 140), (120, 110, 150), "tall")
shape("Bench_Undertow", (220, 220), (110, 190, 250), "wave")
# system images MV loads at boot
for n in ["Window", "IconSet", "Balloon", "Shadow1", "Shadow2", "Damage", "States", "Weapons1", "Weapons2",
          "Weapons3", "ButtonSet", "GameOver", "Loading"]:
    size = {"Window": (192, 192), "IconSet": (512, 512), "Balloon": (480, 720), "Damage": (320, 320),
            "ButtonSet": (480, 48), "GameOver": (816, 624), "Loading": (300, 60)}.get(n, (96, 64))
    save(Image.new("RGBA", size, (0, 0, 0, 0)), "img/system/%s.png" % n)
win = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
d = ImageDraw.Draw(win)
d.rectangle([0, 0, 95, 95], fill=(34, 30, 40, 235))
d.rectangle([96, 0, 191, 95], outline=(60, 50, 40, 255), width=4)
d.rectangle([96, 96, 191, 143], fill=(60, 50, 40, 180))
for i in range(32):
    d.rectangle([96 + (i % 8) * 12, 144 + (i // 8) * 12, 96 + (i % 8) * 12 + 11, 144 + (i // 8) * 12 + 11],
                fill={0: (250, 246, 236), 16: (170, 205, 255), 17: (255, 220, 120), 24: (150, 230, 170)}.get(i, [(46, 36, 28), (180, 60, 50), (60, 120, 180), (80, 150, 70)][i % 4]))
save(win, "img/system/Window.png")


# ---------------------------------------------------------------- ConQuest's look: stickers, icons, fonts (mv/night/assets)
ASSETS = os.path.join(NIGHT, "assets")
shutil.copytree(os.path.join(ASSETS, "img", "cqnight"), os.path.join(OUT, "img", "cqnight"))
shutil.copytree(os.path.join(ASSETS, "fonts", "cqnight"), os.path.join(OUT, "fonts", "cqnight"))

# ---------------------------------------------------------------- plugins
os.makedirs(os.path.join(OUT, "js", "plugins"), exist_ok=True)
for f in ["CQ_NightData.js", "CQ_Night.js", "CQ_NightUI.js"]:
    shutil.copy(os.path.join(NIGHT, "plugins", f), os.path.join(OUT, "js", "plugins", f))
shutil.copy(os.path.join(HERE, "Bench_Boot.js"), os.path.join(OUT, "js", "plugins", "Bench_Boot.js"))
plugins = [
    {"name": "CQ_NightData", "status": True, "description": "", "parameters": {}},
    {"name": "CQ_Night", "status": True, "description": "", "parameters": {"Config file": "CQ_Night.json", "Title command": "Night test"}},
    {"name": "CQ_NightUI", "status": True, "description": "", "parameters": {}},
    {"name": "Bench_Boot", "status": True, "description": "", "parameters": {}},
]
open(os.path.join(OUT, "js", "plugins.js"), "w").write("var $plugins =\n" + json.dumps(plugins, indent=1) + ";\n")
print("bench ready:", OUT)
