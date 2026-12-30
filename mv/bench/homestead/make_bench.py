#!/usr/bin/env python3
"""Build the cloud test bench for CQ_Homestead (farming, gathering, crafting).

A tiny RPG Maker MV game made only of things we may copy freely:
- RPG Maker MV's open-source core scripts (github.com/rpgtkoolmv/corescript, MIT),
- data files written by this script,
- stand-in art drawn by this script (plain shapes, never pack, REFMAP or Aekashics art),
- our plugin, its sample config, and the OFL font IM Fell English (fetched from github.com/google/fonts).

Usage: python3 make_bench.py <corescript checkout> <out dir>
The bench is a test tool only. Nothing here ships in the game.
"""
import json, os, shutil, sys, random, urllib.request
from PIL import Image, ImageDraw

CORE, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
MV = os.path.dirname(os.path.dirname(HERE))
random.seed(11)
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


# ---------------------------------------------------------------- engine
if os.path.exists(OUT):
    shutil.rmtree(OUT)
os.makedirs(OUT)
for n in ["rpg_core", "rpg_managers", "rpg_objects", "rpg_scenes", "rpg_sprites", "rpg_windows"]:
    concat(n)
shutil.copytree(os.path.join(CORE, "js", "libs"), os.path.join(OUT, "js", "libs"))
shutil.copy(os.path.join(CORE, "js", "main.js"), os.path.join(OUT, "js", "main.js"))
shutil.copytree(os.path.join(CORE, "template", "fonts"), os.path.join(OUT, "fonts"))
html = open(os.path.join(CORE, "template", "index.html")).read().replace("<title></title>", "<title>CQ Homestead bench</title>")
open(os.path.join(OUT, "index.html"), "w").write(html)
open(os.path.join(OUT, "fonts", "gamefont.css"), "w").write(
    "@font-face { font-family: GameFont; src: local('DejaVu Serif'), local('Georgia'); }\n")
try:
    url = "https://raw.githubusercontent.com/google/fonts/main/ofl/imfellenglish/IMFeENrm28P.ttf"
    data = urllib.request.urlopen(url, timeout=20).read()
    open(os.path.join(OUT, "fonts", "IMFellEnglish-Regular.ttf"), "wb").write(data)
except Exception as e:  # the bench still runs on the fallback face
    print("font not fetched:", e)

# ---------------------------------------------------------------- data
def sound(name="", vol=90):
    return {"name": name, "pan": 0, "pitch": 100, "volume": vol}


actors = [None, {"id": 1, "battlerName": "", "characterIndex": 0, "characterName": "Bench_Crew", "classId": 1,
                 "equips": [0, 0, 0, 0, 0], "faceIndex": 0, "faceName": "", "traits": [], "initialLevel": 5,
                 "maxLevel": 99, "name": "Nero", "nickname": "", "note": "", "profile": ""}]
classes = [None, {"id": 1, "expParams": [30, 20, 30, 30], "learnings": [], "name": "Not a hero", "note": "",
                  "params": [[0] + [400 + 20 * i for i in range(99)]] + [[0] + [30 + i for i in range(99)]] * 7,
                  "traits": [{"code": 23, "dataId": 0, "value": 1}, {"code": 22, "dataId": 0, "value": 0.95},
                             {"code": 51, "dataId": 1, "value": 1}, {"code": 52, "dataId": 1, "value": 1}]}]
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
system = {
    "airship": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "boat": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "ship": {"bgm": sound(), "characterIndex": 0, "characterName": "", "startMapId": 0, "startX": 0, "startY": 0},
    "armorTypes": ["", "General"], "attackMotions": [{"type": 0, "weaponImageId": 0}] * 13,
    "battleBgm": sound(), "battleback1Name": "", "battleback2Name": "", "battlerHue": 0, "battlerName": "",
    "currencyUnit": "G", "defeatMe": sound(), "editMapId": 1, "elements": ["", "Physical"],
    "equipTypes": ["", "Weapon", "Shield", "Head", "Body", "Accessory"], "gameTitle": "CQ Homestead bench",
    "gameoverMe": sound(), "locale": "en_US", "magicSkills": [], "menuCommands": [True] * 6,
    "optDisplayTp": True, "optDrawTitle": True, "optExtraExp": False, "optFloorDeath": False,
    "optFollowers": False, "optSideView": False, "optSlipDeath": False, "optTransparent": False,
    "partyMembers": [1], "skillTypes": ["", "Skill"], "sounds": [sound()] * 24,
    "startMapId": 1, "startX": 9, "startY": 8, "switches": [""] * 21, "terms": terms,
    "testBattlers": [], "testTroopId": 1, "title1Name": "", "title2Name": "", "titleBgm": sound(),
    "variables": [""] * 21, "versionId": 1, "victoryMe": sound(), "weaponTypes": ["", "Fist"],
    "windowTone": [0, 0, 0, 0],
}

W, H = 27, 15
A5 = 1536
GRASS, GRASS2, PATH, SOIL, FLOOR = A5 + 0, A5 + 1, A5 + 2, A5 + 3, A5 + 4
B_FENCE, B_TREE = 1, 2
flags = [0] * 8192
flags[0] = 0x10
flags[B_FENCE] = 0x0f
flags[B_TREE] = 0x0f
tileset = {"id": 1, "flags": flags, "mode": 1, "name": "Bench", "note": "",
           "tilesetNames": ["", "", "", "", "Bench_A5", "Bench_B", "", "", ""]}
layer = [[0] * (W * H) for _ in range(6)]
for y in range(H):
    for x in range(W):
        t = GRASS2 if random.random() < 0.15 else GRASS
        if y == 8:
            t = PATH
        if 3 <= x <= 8 and 3 <= y <= 5:
            t = SOIL
        if 2 <= x <= 8 and 10 <= y <= 12:
            t = FLOOR
        layer[0][y * W + x] = t
        if x in (0, W - 1) or y in (0, H - 1):
            layer[2][y * W + x] = B_TREE
for x in range(2, 10):
    layer[2][2 * W + x] = B_FENCE
data = sum(layer, [])


def ev(i, name, x, y, note, list_=None, img=None):
    page = {"conditions": {"actorId": 1, "actorValid": False, "itemId": 1, "itemValid": False, "selfSwitchCh": "A",
                           "selfSwitchValid": False, "switch1Id": 1, "switch1Valid": False, "switch2Id": 1,
                           "switch2Valid": False, "variableId": 1, "variableValid": False, "variableValue": 0},
            "directionFix": False, "image": img or {"characterIndex": 0, "characterName": "", "direction": 2,
                                                     "pattern": 0, "tileId": 0},
            "list": list_ or [{"code": 0, "indent": 0, "parameters": []}], "moveFrequency": 3,
            "moveRoute": {"list": [{"code": 0, "parameters": []}], "repeat": True, "skippable": False, "wait": False},
            "moveSpeed": 3, "moveType": 0, "priorityType": 1, "stepAnime": False, "through": False, "trigger": 0,
            "walkAnime": True}
    return {"id": i, "name": name, "note": note, "pages": [page], "x": x, "y": y}


events = [None]
for i, x in enumerate([4, 5, 6, 7]):
    events.append(ev(len(events), "Plot %d" % (i + 1), x, 4, "<HS plot>"))
events.append(ev(len(events), "Berry bush", 12, 3, "<HS spot: berry_bush>"))
events.append(ev(len(events), "Tall grass", 14, 3, "<HS spot: tall_grass>"))
events.append(ev(len(events), "Glint rock", 16, 5, "<HS spot: glint_rock>"))
events.append(ev(len(events), "Old stump", 16, 10, "<HS spot: old_stump>"))
events.append(ev(len(events), "Kitchen", 3, 10, "<HS bench: kitchen>"))
events.append(ev(len(events), "Workshop", 5, 10, "<HS bench: workshop>"))
events.append(ev(len(events), "Bed", 8, 11, "", [
    {"code": 356, "indent": 0, "parameters": ["Homestead sleep"]},
    {"code": 0, "indent": 0, "parameters": []}],
    {"characterIndex": 2, "characterName": "!Bench_Homestead", "direction": 4, "pattern": 0, "tileId": 0}))
map1 = {"autoplayBgm": False, "autoplayBgs": False, "battleback1Name": "", "battleback2Name": "", "bgm": sound(),
        "bgs": sound(), "disableDashing": False, "displayName": "", "encounterList": [],
        "encounterStep": 30, "height": H, "note": "", "parallaxLoopX": False, "parallaxLoopY": False,
        "parallaxName": "", "parallaxShow": True, "parallaxSx": 0, "parallaxSy": 0, "scrollType": 0,
        "specifyBattleback": False, "tilesetId": 1, "width": W, "data": data, "events": events}

w("data/Actors.json", actors)
w("data/Classes.json", classes)
w("data/Skills.json", [None, {"id": 1, "animationId": 0, "damage": {"critical": False, "elementId": 0, "formula": "0",
                                "type": 0, "variance": 20}, "description": "", "effects": [], "hitType": 0,
                                "iconIndex": 0, "message1": "", "message2": "", "mpCost": 0, "name": "Attack",
                                "note": "", "occasion": 1, "repeats": 1, "requiredWtypeId1": 0,
                                "requiredWtypeId2": 0, "scope": 1, "speed": 0, "stypeId": 0, "successRate": 100,
                                "tpCost": 0, "tpGain": 0}])
w("data/Items.json", [None])
w("data/Weapons.json", [None])
w("data/Armors.json", [None])
w("data/Enemies.json", [None])
w("data/Troops.json", [None])
w("data/States.json", [None, {"id": 1, "autoRemovalTiming": 0, "chanceByDamage": 100, "iconIndex": 0,
                              "maxTurns": 1, "message1": "", "message2": "", "message3": "", "message4": "",
                              "minTurns": 1, "motion": 3, "name": "Knocked out", "note": "", "overlay": 0,
                              "priority": 100, "releaseByDamage": False, "removeAtBattleEnd": False,
                              "removeByDamage": False, "removeByRestriction": False, "removeByWalking": False,
                              "restriction": 4, "stepsToRemove": 100, "traits": []}])
w("data/Animations.json", [None])
w("data/Tilesets.json", [None, tileset])
w("data/CommonEvents.json", [None])
w("data/System.json", system)
w("data/MapInfos.json", [None, {"id": 1, "expanded": False, "name": "Behind the guild", "order": 1, "parentId": 0,
                                "scrollX": 0, "scrollY": 0}])
w("data/Map001.json", map1)
shutil.copy(os.path.join(MV, "data", "CQ_Homestead.sample.json"), os.path.join(OUT, "data", "CQ_Homestead.json"))

# ---------------------------------------------------------------- stand-in art (plain shapes, clearly stand-ins)
a5 = Image.new("RGBA", (8 * T, 16 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(a5)
def tile(ix, base, speck):
    x0, y0 = (ix % 8) * T, (ix // 8) * T
    d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], fill=base)
    r = random.Random(ix)
    for _ in range(18):
        sx, sy = x0 + r.randrange(T), y0 + r.randrange(T)
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=speck)
tile(0, (168, 196, 120), (150, 180, 104))
tile(1, (160, 190, 112), (184, 208, 134))
tile(2, (220, 200, 158), (196, 176, 136))
tile(3, (150, 112, 78), (126, 92, 62))
tile(4, (206, 178, 132), (186, 158, 114))
save(a5, "img/tilesets/Bench_A5.png")
b = Image.new("RGBA", (16 * T, 16 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(b)
d.rectangle([1 * T, 18, 1 * T + 47, 24], fill=(120, 90, 60)); d.rectangle([1 * T, 32, 1 * T + 47, 38], fill=(120, 90, 60))
d.rectangle([1 * T + 4, 10, 1 * T + 10, 46], fill=(100, 74, 50)); d.rectangle([1 * T + 38, 10, 1 * T + 44, 46], fill=(100, 74, 50))
d.rectangle([2 * T + 20, 30, 2 * T + 28, 47], fill=(110, 80, 50))
d.ellipse([2 * T + 4, 2, 2 * T + 44, 36], fill=(84, 136, 76), outline=(48, 84, 44), width=2)
save(b, "img/tilesets/Bench_B.png")

# !Bench_Homestead: char 0 = plot looks, char 1 = spots, char 2 = benches + bed
hs = Image.new("RGBA", (12 * T, 8 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(hs)
def cell(ci, row, pat):
    return (ci % 4) * 3 * T + pat * T, (ci // 4) * 4 * T + row * T
def soil(x, y):
    d.rounded_rectangle([x + 4, y + 10, x + 44, y + 44], 6, fill=(110, 76, 50), outline=(70, 46, 30), width=2)
    for k in range(3):
        d.line([x + 10, y + 18 + k * 9, x + 38, y + 18 + k * 9], fill=(88, 60, 40), width=2)
def sprout(x, y, h, col=(96, 160, 70)):
    d.line([x + 24, y + 40, x + 24, y + 40 - h], fill=col, width=3)
    d.ellipse([x + 14, y + 36 - h, x + 24, y + 42 - h], fill=col)
    d.ellipse([x + 24, y + 34 - h, x + 34, y + 40 - h], fill=col)
x, y = cell(0, 0, 0); soil(x, y)
x, y = cell(0, 0, 1); soil(x, y); [d.ellipse([x + 12 + k * 10, y + 24, x + 16 + k * 10, y + 28], fill=(230, 210, 160)) for k in range(3)]
x, y = cell(0, 0, 2); soil(x, y); sprout(x, y, 8)
x, y = cell(0, 1, 0); soil(x, y); sprout(x, y, 18)
x, y = cell(0, 1, 1); soil(x, y); d.ellipse([x + 14, y + 22, x + 34, y + 42], fill=(236, 232, 240), outline=(150, 90, 160), width=3); sprout(x, y, 22)
x, y = cell(0, 1, 2); soil(x, y); sprout(x, y, 12); [d.line([x + 8 + k * 8, y + 42, x + 12 + k * 8, y + 24], fill=(150, 150, 60), width=2) for k in range(5)]
for p, h in enumerate([14, 24, 30]):
    x, y = cell(0, 2, p); soil(x, y)
    d.line([x + 24, y + 42, x + 24, y + 42 - h], fill=(110, 140, 150), width=3)
    sprout(x, y, h, (120, 170, 170))
    if p == 2:
        for k in range(3):
            d.ellipse([x + 12 + k * 9, y + 14 + (k % 2) * 6, x + 20 + k * 9, y + 22 + (k % 2) * 6], fill=(220, 230, 255), outline=(90, 100, 160))
def bush(x, y, berries):
    d.ellipse([x + 4, y + 8, x + 44, y + 46], fill=(80, 140, 70), outline=(44, 90, 40), width=2)
    if berries:
        for (bx, by) in [(14, 20), (28, 16), (22, 30), (34, 30), (12, 34)]:
            d.ellipse([x + bx, y + by, x + bx + 6, y + by + 6], fill=(170, 40, 80))
x, y = cell(1, 0, 0); bush(x, y, True)
x, y = cell(1, 0, 1); bush(x, y, False)
for p, full in enumerate([True, False]):
    x, y = cell(1, 1, p)
    for k in range(7 if full else 3):
        d.line([x + 8 + k * 5, y + 46, x + 10 + k * 5 + (k % 3), y + (8 if full else 34)], fill=(120, 170, 80), width=3)
for p, glint in enumerate([True, False]):
    x, y = cell(1, 2, p)
    d.polygon([(x + 6, y + 44), (x + 12, y + 16), (x + 30, y + 8), (x + 44, y + 26), (x + 42, y + 44)], fill=(140, 136, 128), outline=(80, 76, 70))
    if glint:
        d.polygon([(x + 26, y + 18), (x + 29, y + 24), (x + 35, y + 25), (x + 29, y + 27), (x + 26, y + 33), (x + 23, y + 27), (x + 17, y + 25), (x + 23, y + 24)], fill=(255, 240, 170))
for p, fresh in enumerate([True, False]):
    x, y = cell(1, 3, p)
    d.ellipse([x + 6, y + 30, x + 42, y + 46], fill=(110, 80, 50))
    d.rectangle([x + 8, y + 14, x + 40, y + 38], fill=(130, 96, 62), outline=(80, 56, 36), width=2)
    d.ellipse([x + 8, y + 8, x + 40, y + 20], fill=(190, 150, 100) if fresh else (150, 120, 84), outline=(80, 56, 36), width=2)
    if fresh:
        d.ellipse([x + 30, y + 22, x + 38, y + 30], fill=(200, 200, 140))
x, y = cell(2, 0, 0)   # kitchen: a stove with a pot
d.rectangle([x + 4, y + 16, x + 44, y + 46], fill=(120, 100, 90), outline=(60, 50, 44), width=2)
d.ellipse([x + 14, y + 4, x + 34, y + 22], fill=(70, 70, 76), outline=(30, 30, 34), width=2)
d.rectangle([x + 18, y + 34, x + 30, y + 42], fill=(240, 150, 60))
x, y = cell(2, 0, 1)   # workshop bench
d.rectangle([x + 2, y + 18, x + 46, y + 28], fill=(160, 120, 76), outline=(90, 64, 40), width=2)
d.rectangle([x + 6, y + 28, x + 12, y + 46], fill=(120, 88, 56)); d.rectangle([x + 36, y + 28, x + 42, y + 46], fill=(120, 88, 56))
d.line([x + 14, y + 16, x + 26, y + 8], fill=(80, 80, 80), width=3)
x, y = cell(2, 1, 0)   # bed
d.rounded_rectangle([x + 4, y + 6, x + 44, y + 46], 6, fill=(200, 170, 130), outline=(110, 80, 50), width=2)
d.rectangle([x + 8, y + 22, x + 40, y + 42], fill=(120, 150, 190))
d.ellipse([x + 12, y + 8, x + 36, y + 20], fill=(250, 246, 236))
save(hs, "img/characters/!Bench_Homestead.png")

sheet = Image.new("RGBA", (12 * T, 8 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(sheet)
for row, facing in enumerate([2, 4, 6, 8]):
    for p in range(3):
        ox, oy = p * T, row * T
        bob = [0, -1, 0][p]
        d.ellipse([ox + 14, oy + 40, ox + 34, oy + 46], fill=(0, 0, 0, 60))
        d.rounded_rectangle([ox + 14, oy + 20 + bob, ox + 34, oy + 42], 6, fill=(70, 70, 90), outline=(30, 30, 30))
        d.ellipse([ox + 13, oy + 4 + bob, ox + 35, oy + 24 + bob], fill=(240, 220, 200), outline=(30, 30, 30))
        fx = {2: (24, 18), 4: (16, 14), 6: (32, 14), 8: (24, 8)}[facing]
        if facing != 8:
            d.rectangle([ox + fx[0] - 1, oy + fx[1] + bob, ox + fx[0] + 1, oy + fx[1] + 2 + bob], fill=(30, 30, 30))
save(sheet, "img/characters/Bench_Crew.png")

# Our icon sheet (stand-ins: simple shapes; the real sheet is made separately)
icons = Image.new("RGBA", (16 * 32, 2 * 32), (0, 0, 0, 0))
d = ImageDraw.Draw(icons)
INK = (58, 42, 28)
def ic(i):
    return (i % 16) * 32, (i // 16) * 32
specs = {1: ("seed", (230, 210, 160)), 2: ("seed", (200, 210, 250)), 3: ("ball", (236, 232, 240)), 4: ("ball", (190, 210, 250)),
         5: ("ball", (170, 40, 80)), 6: ("drop", (230, 170, 50)), 7: ("lines", (120, 170, 80)), 8: ("rock", (140, 136, 128)),
         9: ("gem", (250, 230, 150)), 10: ("plank", (170, 126, 80)), 11: ("pick", (120, 120, 128)), 12: ("jar", (200, 60, 90)),
         13: ("bowl", (230, 200, 120)), 14: ("bread", (60, 50, 44)), 15: ("coil", (190, 160, 100)), 16: ("fist", (150, 146, 138)),
         17: ("moon", (220, 230, 255)), 18: ("smoke", (90, 80, 76)), 19: ("bent", (130, 130, 136)), 20: ("card", (240, 228, 200))}
for i, (kind, col) in specs.items():
    x, y = ic(i)
    if kind == "seed":
        for k in range(3):
            d.ellipse([x + 6 + k * 7, y + 12 + (k % 2) * 5, x + 12 + k * 7, y + 20 + (k % 2) * 5], fill=col, outline=INK)
    elif kind == "ball":
        d.ellipse([x + 6, y + 8, x + 26, y + 28], fill=col, outline=INK, width=2); d.line([x + 16, y + 8, x + 18, y + 2], fill=(80, 140, 60), width=3)
    elif kind == "drop":
        d.polygon([(x + 16, y + 3), (x + 26, y + 20), (x + 16, y + 29), (x + 6, y + 20)], fill=col, outline=INK)
    elif kind == "lines":
        for k in range(4):
            d.line([x + 8 + k * 5, y + 29, x + 12 + k * 4, y + 3], fill=col, width=2)
    elif kind == "rock":
        d.polygon([(x + 4, y + 26), (x + 8, y + 10), (x + 20, y + 6), (x + 28, y + 16), (x + 26, y + 26)], fill=col, outline=INK)
    elif kind == "gem":
        d.polygon([(x + 16, y + 3), (x + 28, y + 13), (x + 16, y + 29), (x + 4, y + 13)], fill=col, outline=INK, width=2)
    elif kind == "plank":
        d.rectangle([x + 3, y + 11, x + 29, y + 21], fill=col, outline=INK, width=2)
    elif kind == "pick":
        d.line([x + 8, y + 28, x + 22, y + 8], fill=(140, 100, 60), width=4); d.arc([x + 6, y + 2, x + 30, y + 18], 200, 340, fill=col, width=4)
    elif kind == "jar":
        d.rounded_rectangle([x + 8, y + 9, x + 24, y + 29], 4, fill=col, outline=INK, width=2); d.rectangle([x + 9, y + 4, x + 23, y + 9], fill=(240, 230, 210), outline=INK)
    elif kind == "bowl":
        d.chord([x + 4, y + 6, x + 28, y + 30], 0, 180, fill=col, outline=INK, width=2)
    elif kind == "bread":
        d.rounded_rectangle([x + 5, y + 9, x + 27, y + 25], 6, fill=col, outline=(20, 16, 12), width=2)
    elif kind == "coil":
        for k in range(3):
            d.ellipse([x + 4 + k * 2, y + 6 + k * 3, x + 28 - k * 2, y + 26 - k * 3], outline=col, width=3)
    elif kind == "fist":
        d.rounded_rectangle([x + 6, y + 8, x + 26, y + 26], 6, fill=col, outline=INK, width=2)
    elif kind == "moon":
        d.ellipse([x + 6, y + 6, x + 26, y + 26], fill=col, outline=INK, width=2); d.ellipse([x + 12, y + 4, x + 30, y + 22], fill=(0, 0, 0, 0))
    elif kind == "smoke":
        d.rounded_rectangle([x + 6, y + 14, x + 26, y + 26], 4, fill=col); d.arc([x + 10, y + 2, x + 20, y + 14], 90, 270, fill=(150, 150, 150), width=2)
    elif kind == "bent":
        d.line([x + 6, y + 26, x + 14, y + 12, x + 26, y + 16], fill=col, width=4)
    elif kind == "card":
        d.rectangle([x + 7, y + 4, x + 25, y + 28], fill=col, outline=INK, width=2); d.line([x + 10, y + 12, x + 22, y + 12], fill=INK); d.line([x + 10, y + 18, x + 20, y + 18], fill=INK)
save(icons, "img/system/CQ_HomesteadIcons.png")

for n in ["Window", "IconSet", "Balloon", "Shadow1", "Shadow2", "Damage", "States", "Weapons1", "Weapons2",
          "Weapons3", "ButtonSet", "GameOver", "Loading"]:
    size = {"Window": (192, 192), "IconSet": (512, 512), "Balloon": (480, 720), "Damage": (320, 320),
            "ButtonSet": (480, 48), "GameOver": (816, 624), "Loading": (300, 60)}.get(n, (96, 64))
    save(Image.new("RGBA", size, (0, 0, 0, 0)), "img/system/%s.png" % n)
# The stock windowskin is left EMPTY on purpose: anything still drawn by it would show up as a bare box in screenshots.

os.makedirs(os.path.join(OUT, "js", "plugins"), exist_ok=True)
shutil.copy(os.path.join(MV, "plugins", "CQ_Homestead.js"), os.path.join(OUT, "js", "plugins", "CQ_Homestead.js"))
shutil.copy(os.path.join(HERE, "Bench_Boot.js"), os.path.join(OUT, "js", "plugins", "Bench_Boot.js"))
plugins = [
    {"name": "CQ_Homestead", "status": True, "description": "", "parameters": {
        "Config file": "CQ_Homestead.json", "Menu command": "Notebook", "Font": "IM Fell English",
        "Font file": "IMFellEnglish-Regular.ttf", "Icon sheet": "CQ_HomesteadIcons"}},
    {"name": "Bench_Boot", "status": True, "description": "", "parameters": {}},
]
open(os.path.join(OUT, "js", "plugins.js"), "w").write("var $plugins =\n" + json.dumps(plugins, indent=1) + ";\n")
print("bench ready:", OUT)
