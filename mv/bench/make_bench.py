#!/usr/bin/env python3
"""Build the cloud test bench for CQ_MapBattle.

A tiny RPG Maker MV game made only of things we may copy freely:
- RPG Maker MV's open-source core scripts (github.com/rpgtkoolmv/corescript, MIT),
- data files written by this script,
- stand-in art drawn by this script (plain shapes, never pack or Aekashics art),
- our plugin and our own effects/sounds from mv/assets.

Usage: python3 make_bench.py <corescript checkout> <out dir>
The bench is a test tool only. Nothing here ships in the game.
"""
import json, os, shutil, sys, random
from PIL import Image, ImageDraw

CORE, OUT = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
MV = os.path.dirname(HERE)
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
html = open(os.path.join(CORE, "template", "index.html")).read().replace("<title></title>", "<title>CQ MapBattle bench</title>")
open(os.path.join(OUT, "index.html"), "w").write(html)
# The template's font css points at mplus; give it a plain fallback so text still draws.
open(os.path.join(OUT, "fonts", "gamefont.css"), "w").write(
    "@font-face { font-family: GameFont; src: local('DejaVu Sans'), local('Arial'); }\n")

# ---------------------------------------------------------------- data
def sound(name="", vol=90):
    return {"name": name, "pan": 0, "pitch": 100, "volume": vol}


def curve(base, per, top=99):
    return [0] + [int(base + per * (lv - 1)) for lv in range(1, top + 1)]


actors = [None]
classes = [None]
cast = [
    # id, name, sheet index, face index, mhp, mmp, atk, def, mat, mdf, agi, luk
    (1, "Nero", 0, 0, 520, 60, 42, 30, 26, 24, 36, 20),
    (2, "Aria", 1, 1, 430, 80, 38, 24, 34, 30, 44, 30),
    (3, "Laura", 2, 2, 400, 120, 26, 22, 46, 36, 32, 26),
]
for (i, name, si, fi, *p) in cast:
    actors.append({
        "id": i, "battlerName": "", "characterIndex": si, "characterName": "Bench_Crew", "classId": i,
        "equips": [0, 0, 0, 0, 0], "faceIndex": fi, "faceName": "Bench_Faces", "traits": [],
        "initialLevel": 5, "maxLevel": 99, "name": name, "nickname": "", "note": "", "profile": "",
    })
    params = [curve(v, v * 0.08) for v in p]
    classes.append({
        "id": i, "expParams": [30, 20, 30, 30], "learnings": [], "name": name + " class", "note": "",
        "params": params,
        "traits": [{"code": 23, "dataId": 0, "value": 1}, {"code": 22, "dataId": 0, "value": 0.95},
                   {"code": 22, "dataId": 2, "value": 0.08}, {"code": 51, "dataId": 1, "value": 1}],
    })


def skill(i, name, formula, dtype=1, scope=1, effects=None, hit=1, tp_gain=8):
    return {"id": i, "animationId": 0, "damage": {"critical": True, "elementId": -1, "formula": formula,
            "type": dtype, "variance": 20}, "description": "", "effects": effects or [], "hitType": hit,
            "iconIndex": 0, "message1": "", "message2": "", "mpCost": 0, "name": name, "note": "",
            "occasion": 1, "repeats": 1, "requiredWtypeId1": 0, "requiredWtypeId2": 0, "scope": scope,
            "speed": 0, "stypeId": 0, "successRate": 100, "tpCost": 0, "tpGain": tp_gain}


skills = [None,
          skill(1, "Attack", "a.atk * 4 - b.def * 2", effects=[{"code": 21, "dataId": 0, "value1": 1, "value2": 0}]),
          skill(2, "Guard", "0", dtype=0, scope=11, effects=[{"code": 21, "dataId": 2, "value1": 1, "value2": 0}])]

states = [None,
          {"id": 1, "autoRemovalTiming": 0, "chanceByDamage": 100, "iconIndex": 1, "maxTurns": 1, "message1": "",
           "message2": "", "message3": "", "message4": "", "minTurns": 1, "motion": 3, "name": "Knocked out",
           "note": "", "overlay": 0, "priority": 100, "releaseByDamage": False, "removeAtBattleEnd": False,
           "removeByDamage": False, "removeByRestriction": False, "removeByWalking": False, "restriction": 4,
           "stepsToRemove": 100, "traits": [{"code": 23, "dataId": 9, "value": 0}]},
          {"id": 2, "autoRemovalTiming": 2, "chanceByDamage": 100, "iconIndex": 0, "maxTurns": 1, "message1": "",
           "message2": "", "message3": "", "message4": "", "minTurns": 1, "motion": 0, "name": "Guard",
           "note": "", "overlay": 0, "priority": 0, "releaseByDamage": False, "removeAtBattleEnd": True,
           "removeByDamage": False, "removeByRestriction": False, "removeByWalking": False, "restriction": 0,
           "stepsToRemove": 100, "traits": [{"code": 62, "dataId": 1, "value": 0}]}]

enemies = [None]
foes = [
    # id, name, image, mhp, atk, def, mat, mdf, agi, luk, exp, gold
    (1, "Moss Puff", "Bench_Puff", 560, 62, 18, 20, 18, 30, 10, 18, 12),
    (2, "Ruin Beetle", "Bench_Beetle", 720, 70, 30, 10, 14, 24, 10, 24, 16),
    (3, "Hollow Wisp", "Bench_Wisp", 460, 50, 14, 74, 30, 40, 10, 20, 14),
    (4, "Stone Warden", "Bench_Warden", 1900, 92, 40, 30, 30, 20, 10, 90, 60),
]
for (i, name, img, *p) in foes:
    enemies.append({
        "id": i, "actions": [{"conditionParam1": 0, "conditionParam2": 0, "conditionType": 0, "rating": 5, "skillId": 1}],
        "battlerHue": 0, "battlerName": img, "dropItems": [{"dataId": 1, "denominator": 1, "kind": 0}] * 3,
        "exp": p[7], "gold": p[8], "name": name, "note": "",
        "params": [p[0], 0, p[1], p[2], p[3], p[4], p[5], p[6]],
        "traits": [{"code": 22, "dataId": 0, "value": 0.95}, {"code": 22, "dataId": 1, "value": 0.05},
                   {"code": 31, "dataId": 1, "value": 0}],
    })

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
    "equipTypes": ["", "Weapon", "Shield", "Head", "Body", "Accessory"], "gameTitle": "CQ MapBattle bench",
    "gameoverMe": sound(), "locale": "en_US", "magicSkills": [], "menuCommands": [True] * 6,
    "optDisplayTp": True, "optDrawTitle": True, "optExtraExp": False, "optFloorDeath": False,
    "optFollowers": True, "optSideView": False, "optSlipDeath": False, "optTransparent": False,
    "partyMembers": [1, 2, 3], "skillTypes": ["", "Skill"], "sounds": [sound()] * 24,
    "startMapId": 1, "startX": 7, "startY": 10, "switches": [""] * 21, "terms": terms,
    "testBattlers": [], "testTroopId": 1, "title1Name": "", "title2Name": "", "titleBgm": sound(),
    "variables": [""] * 21, "versionId": 1, "victoryMe": sound(), "weaponTypes": ["", "Sword"],
    "windowTone": [0, 0, 0, 0],
}

W, H = 32, 20
A5 = 1536
GRASS, GRASS2, PATH, WATER = A5 + 0, A5 + 1, A5 + 2, A5 + 3
B_ROCK, B_TREE, B_BUSH = 1, 2, 3
flags = [0] * 8192
flags[0] = 0x10
for t in (B_ROCK, B_TREE):
    flags[t] = 0x0f
flags[B_BUSH] = 0x10
flags[WATER] = 0x0f
tileset = {"id": 1, "flags": flags, "mode": 1, "name": "Bench", "note": "",
           "tilesetNames": ["", "", "", "", "Bench_A5", "Bench_B", "", "", ""]}

layer = [[0] * (W * H) for _ in range(6)]
for y in range(H):
    for x in range(W):
        t = GRASS2 if random.random() < 0.18 else GRASS
        if y in (10, 11) and x < 20:
            t = PATH
        if 26 <= x and y < 7:
            t = WATER
        layer[0][y * W + x] = t
        if x in (0, W - 1) or y in (0, H - 1):
            layer[2][y * W + x] = B_TREE
rocks = [(11, 6), (12, 6), (17, 8), (9, 14), (18, 13), (19, 13), (22, 9), (23, 9), (14, 15), (24, 14), (5, 5), (6, 15)]
for (x, y) in rocks:
    layer[2][y * W + x] = B_ROCK
for (x, y) in [(13, 13), (16, 7), (21, 12), (8, 7), (25, 11)]:
    layer[2][y * W + x] = B_BUSH
data = sum(layer, [])
map1 = {"autoplayBgm": False, "autoplayBgs": False, "battleback1Name": "", "battleback2Name": "", "bgm": sound(),
        "bgs": sound(), "disableDashing": False, "displayName": "Bench field", "encounterList": [], "encounterStep": 30,
        "height": H, "note": "", "parallaxLoopX": False, "parallaxLoopY": False, "parallaxName": "",
        "parallaxShow": True, "parallaxSx": 0, "parallaxSy": 0, "scrollType": 0, "specifyBattleback": False,
        "tilesetId": 1, "width": W, "data": data, "events": [None]}

w("data/Actors.json", actors)
w("data/Classes.json", classes)
w("data/Skills.json", skills)
w("data/Items.json", [None, {"id": 1, "name": "Herb", "note": "", "animationId": 0, "consumable": True,
                             "damage": {"critical": False, "elementId": 0, "formula": "0", "type": 0, "variance": 20},
                             "description": "", "effects": [], "hitType": 0, "iconIndex": 0, "itypeId": 1,
                             "occasion": 0, "price": 10, "repeats": 1, "scope": 7, "speed": 0, "successRate": 100,
                             "tpGain": 0}])
w("data/Weapons.json", [None])
w("data/Armors.json", [None])
w("data/Enemies.json", enemies)
w("data/Troops.json", [None, {"id": 1, "members": [], "name": "none", "pages": []}])
w("data/States.json", states)
w("data/Animations.json", [None])
w("data/Tilesets.json", [None, tileset])
w("data/CommonEvents.json", [None])
w("data/System.json", system)
w("data/MapInfos.json", [None, {"id": 1, "expanded": False, "name": "Bench field", "order": 1, "parentId": 0,
                                "scrollX": 0, "scrollY": 0}])
w("data/Map001.json", map1)

# The plugin's own config: the bench uses the same file shape as the game copy.
cfg = json.load(open(os.path.join(MV, "data", "CQ_MapBattle.bench.json")))
w("data/CQ_MapBattle.json", cfg)

# ---------------------------------------------------------------- stand-in art
def save(img, path):
    full = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    img.save(full)


T = 48
a5 = Image.new("RGBA", (8 * T, 16 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(a5)
def tile(ix, base, speck):
    x0, y0 = (ix % 8) * T, (ix // 8) * T
    d.rectangle([x0, y0, x0 + T - 1, y0 + T - 1], fill=base)
    r = random.Random(ix)
    for _ in range(18):
        sx, sy = x0 + r.randrange(T), y0 + r.randrange(T)
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=speck)
tile(0, (142, 186, 104), (120, 166, 88))
tile(1, (134, 178, 98), (160, 200, 120))
tile(2, (214, 192, 146), (190, 168, 124))
tile(3, (96, 150, 196), (140, 190, 226))
save(a5, "img/tilesets/Bench_A5.png")

b = Image.new("RGBA", (16 * T, 16 * T), (0, 0, 0, 0))
d = ImageDraw.Draw(b)
d.ellipse([1 * T + 6, 12, 1 * T + 42, 44], fill=(128, 124, 118), outline=(70, 66, 60), width=2)  # rock
d.rectangle([2 * T + 20, 30, 2 * T + 28, 47], fill=(110, 80, 50))
d.ellipse([2 * T + 4, 2, 2 * T + 44, 36], fill=(70, 130, 70), outline=(40, 80, 40), width=2)  # tree
d.ellipse([3 * T + 8, 22, 3 * T + 40, 44], fill=(96, 156, 80), outline=(60, 110, 50), width=2)  # bush
save(b, "img/tilesets/Bench_B.png")

CREW = [(70, 70, 90), (170, 120, 200), (226, 186, 90), (90, 150, 200)]
def person(dr, ox, oy, col, facing, step):
    # a plain capsule figure, facing marked by a nose dot; obviously a stand-in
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

faces = Image.new("RGBA", (4 * 144, 2 * 144), (0, 0, 0, 0))
d = ImageDraw.Draw(faces)
for ci, col in enumerate(CREW):
    x0, y0 = (ci % 4) * 144, (ci // 4) * 144
    d.rectangle([x0, y0, x0 + 143, y0 + 143], fill=(250, 244, 230))
    d.ellipse([x0 + 30, y0 + 22, x0 + 114, y0 + 112], fill=(240, 220, 200), outline=(40, 30, 30), width=3)
    d.rectangle([x0 + 30, y0 + 112, x0 + 114, y0 + 143], fill=col)
    d.ellipse([x0 + 52, y0 + 58, x0 + 60, y0 + 66], fill=(40, 30, 30))
    d.ellipse([x0 + 84, y0 + 58, x0 + 92, y0 + 66], fill=(40, 30, 30))
save(faces, "img/faces/Bench_Faces.png")

# a stand-in cut-in picture per crew member (plain silhouette)
for ci, (name, col) in enumerate(zip(["Nero", "Aria", "Laura"], CREW)):
    im = Image.new("RGBA", (520, 700), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([150, 60, 370, 300], fill=(240, 220, 200), outline=(40, 30, 30), width=5)
    d.rounded_rectangle([90, 290, 430, 700], 60, fill=col, outline=(40, 30, 30), width=5)
    d.ellipse([205, 160, 225, 180], fill=(40, 30, 30))
    d.ellipse([295, 160, 315, 180], fill=(40, 30, 30))
    save(im, "img/pictures/Bench_Cutin_%s.png" % name)

def blob(path, size, body, eye, shape):
    im = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    W_, H_ = size
    if shape == "puff":
        for (cx, cy, r) in [(0.3, 0.6, 0.25), (0.7, 0.6, 0.25), (0.5, 0.45, 0.3), (0.5, 0.7, 0.28)]:
            d.ellipse([W_ * (cx - r), H_ * (cy - r), W_ * (cx + r), H_ * (cy + r)], fill=body)
    elif shape == "beetle":
        d.ellipse([W_ * 0.1, H_ * 0.3, W_ * 0.9, H_ * 0.95], fill=body, outline=(30, 30, 30), width=3)
        d.line([W_ * 0.5, H_ * 0.32, W_ * 0.5, H_ * 0.95], fill=(30, 30, 30), width=3)
    elif shape == "wisp":
        d.polygon([(W_ * 0.5, 0), (W_ * 0.85, H_ * 0.6), (W_ * 0.5, H_), (W_ * 0.15, H_ * 0.6)], fill=body)
    else:
        d.rounded_rectangle([W_ * 0.12, H_ * 0.08, W_ * 0.88, H_ * 0.98], 30, fill=body, outline=(40, 40, 40), width=4)
    d.ellipse([W_ * 0.36, H_ * 0.5, W_ * 0.44, H_ * 0.58], fill=eye)
    d.ellipse([W_ * 0.56, H_ * 0.5, W_ * 0.64, H_ * 0.58], fill=eye)
    save(im, path)

blob("img/enemies/Bench_Puff.png", (150, 130), (120, 170, 90), (30, 40, 30), "puff")
blob("img/enemies/Bench_Beetle.png", (180, 140), (150, 90, 60), (250, 230, 120), "beetle")
blob("img/enemies/Bench_Wisp.png", (120, 170), (150, 200, 240), (30, 40, 80), "wisp")
blob("img/enemies/Bench_Warden.png", (260, 300), (150, 145, 135), (255, 200, 80), "warden")

# system images MV loads at boot
for n in ["Window", "IconSet", "Balloon", "Shadow1", "Shadow2", "Damage", "States", "Weapons1", "Weapons2",
          "Weapons3", "ButtonSet", "GameOver", "Loading"]:
    size = {"Window": (192, 192), "IconSet": (512, 512), "Balloon": (480, 720), "Damage": (320, 320),
            "ButtonSet": (480, 48), "GameOver": (816, 624), "Loading": (300, 60)}.get(n, (96, 64))
    save(Image.new("RGBA", size, (0, 0, 0, 0)), "img/system/%s.png" % n)
win = Image.new("RGBA", (192, 192), (0, 0, 0, 0))
d = ImageDraw.Draw(win)
d.rectangle([0, 0, 95, 95], fill=(248, 242, 226, 255))
d.rectangle([96, 0, 191, 95], outline=(60, 50, 40, 255), width=4)
d.rectangle([96, 96, 191, 143], fill=(60, 50, 40, 180))
for i in range(32):
    d.rectangle([96 + (i % 8) * 12, 144 + (i // 8) * 12, 96 + (i % 8) * 12 + 11, 144 + (i // 8) * 12 + 11],
                fill=[(46, 36, 28), (180, 60, 50), (60, 120, 180), (80, 150, 70)][i % 4] if i else (46, 36, 28))
save(win, "img/system/Window.png")

# ---------------------------------------------------------------- plugin + our assets
os.makedirs(os.path.join(OUT, "js", "plugins"), exist_ok=True)
for f in ["CQ_MapBattle.js", "CQ_BattleFX.js"]:
    shutil.copy(os.path.join(MV, "plugins", f), os.path.join(OUT, "js", "plugins", f))
shutil.copy(os.path.join(HERE, "Bench_Boot.js"), os.path.join(OUT, "js", "plugins", "Bench_Boot.js"))
shutil.copytree(os.path.join(MV, "assets", "fx"), os.path.join(OUT, "img", "system"), dirs_exist_ok=True)
shutil.copytree(os.path.join(MV, "assets", "se"), os.path.join(OUT, "audio", "se"), dirs_exist_ok=True)
plugins = [
    {"name": "CQ_MapBattle", "status": True, "description": "", "parameters": {
        "Config file": "CQ_MapBattle.json", "Zoom": "1.5", "Calm effects": "false", "Title command": "Battle test"}},
    {"name": "CQ_BattleFX", "status": True, "description": "", "parameters": {"Impact frames": "true", "Faint guess": "true"}},
    {"name": "Bench_Boot", "status": True, "description": "", "parameters": {}},
]
open(os.path.join(OUT, "js", "plugins.js"), "w").write("var $plugins =\n" + json.dumps(plugins, indent=1) + ";\n")
print("bench ready:", OUT)
