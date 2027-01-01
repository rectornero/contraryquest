#!/usr/bin/env python3
"""Turn the cloud bench into a test copy that uses the game's real data and art.

Nero (1 Jan 2027) wants tests with our real assets, not stand-in shapes. This script takes a bench built by
make_bench.py (MIT core scripts, our plugins, our effects and sounds) and lays the real game's files over it:
database, one map (its events stripped), its tileset, the crew's map sprites and faces, the foes' battler pictures
and the game's fonts. Only CQ_MapBattle, CQ_BattleFX and Bench_Boot run (none of the game's other plugins).

Usage:
  python3 make_realbench.py <bench dir> <real project copy> [--standin-foes]

<real project copy> is a folder with the real project's layout (data/, img/, fonts/) holding at least the files
listed below, copied from the PC read-only. Nothing here goes into git or into the game.

--standin-foes swaps every foe picture for a plain box of the same size. Threads never open Aekashics pictures,
so frames are checked with boxes, and the real pictures are only ever written into the clip.
"""
import json, os, shutil, sys
from PIL import Image, ImageDraw

BENCH, REAL = sys.argv[1], sys.argv[2]
STANDIN = "--standin-foes" in sys.argv
MAP_ID = 18                      # Route 1 (Fourleaves Woods tileset), where the game's own foes roam
PARTY = [1, 5, 6]                # Nero, Aria, Laura
FOES = [                         # real enemy ids, spots on Route 1's open meadow
    {"enemy": 7, "x": 12, "y": 33, "group": "a"},   # Moss Slime
    {"enemy": 6, "x": 13, "y": 36, "group": "a"},   # Grumblecap
    {"enemy": 5, "x": 11, "y": 38, "group": "a"},   # Snatchkin
    {"enemy": 8, "x": 15, "y": 34, "group": "a"},   # Tuskback
    {"enemy": 9, "x": 15, "y": 38, "group": "a"},   # Old Croak the Toll Toad
    {"enemy": 13, "x": 17, "y": 36, "group": "a"},  # Trangor (boss)
]
START = [7, 36, 6]


def rp(*p):
    return os.path.join(REAL, *p)


def bp(*p):
    return os.path.join(BENCH, *p)


def copy(rel):
    os.makedirs(os.path.dirname(bp(rel)), exist_ok=True)
    shutil.copy(rp(rel), bp(rel))


# database: the real one, whole
for f in ["Actors", "Animations", "Armors", "Classes", "CommonEvents", "Enemies", "Items", "MapInfos", "Skills",
          "States", "Tilesets", "Troops", "Weapons"]:
    copy("data/%s.json" % f)

system = json.load(open(rp("data/System.json")))
system["partyMembers"] = PARTY
system["startMapId"], system["startX"], system["startY"] = MAP_ID, START[0], START[1]
system["titleBgm"] = system["battleBgm"] = {"name": "", "pan": 0, "pitch": 100, "volume": 0}
for v in ["boat", "ship", "airship"]:           # vehicles and system sounds are not copied
    system[v]["characterName"] = ""
    system[v]["bgm"]["name"] = ""
for snd in system["sounds"]:
    snd["name"] = ""
json.dump(system, open(bp("data/System.json"), "w"))

# the map, without its events (its own foes, NPCs, gathering spots need the game's other plugins)
m = json.load(open(rp("data/Map%03d.json" % MAP_ID)))
m["events"] = [None]
m["autoplayBgm"] = m["autoplayBgs"] = False
json.dump(m, open(bp("data/Map%03d.json" % MAP_ID), "w"))
tileset = json.load(open(rp("data/Tilesets.json")))[m["tilesetId"]]
for n in tileset["tilesetNames"]:
    if n:
        copy("img/tilesets/%s.png" % n)

actors = json.load(open(rp("data/Actors.json")))
for a in PARTY:
    copy("img/characters/%s.png" % actors[a]["characterName"])
    copy("img/faces/%s.png" % actors[a]["faceName"])

enemies = json.load(open(rp("data/Enemies.json")))
for f in FOES:
    rel = "img/enemies/%s.png" % enemies[f["enemy"]]["battlerName"]
    os.makedirs(os.path.dirname(bp(rel)), exist_ok=True)
    if STANDIN:
        with Image.open(rp(rel)) as im:          # the size only; the picture itself is never looked at
            size = im.size
        box = Image.new("RGBA", size, (0, 0, 0, 0))
        d = ImageDraw.Draw(box)
        d.rounded_rectangle([size[0] * 0.1, size[1] * 0.1, size[0] * 0.9, size[1] * 0.98], 16,
                            fill=(150, 140, 160, 255), outline=(40, 30, 50, 255), width=4)
        box.save(bp(rel))
    else:
        shutil.copy(rp(rel), bp(rel))

# fonts: the game's own (IM Fell for text, Caveat for titles), loaded by the plugin's font parameters
for n in ["IMFellEnglish-Regular.ttf", "Caveat.ttf"]:
    copy("fonts/%s" % n)

# the plugin's config, with the real ids
cfg = json.load(open(bp("data/CQ_MapBattle.json")))
bench_actors = cfg.get("actors", {})
cfg["actors"] = {str(PARTY[0]): bench_actors.get("1", {}), str(PARTY[1]): bench_actors.get("2", {}),
                 str(PARTY[2]): bench_actors.get("3", {})}
for k in cfg["actors"]:
    cfg["actors"][k] = dict(cfg["actors"][k])
    cfg["actors"][k].pop("cutin", None)        # no cut-in pictures yet: the plugin uses the face
cfg["enemies"] = {str(f["enemy"]): {"move": 3, "range": 1, "fx": "hit", "size": 1.6} for f in FOES}
cfg["enemies"]["13"].update({"boss": True, "size": 2.6})
cfg["enemies"]["9"].update({"size": 2.0})
cfg["testMap"] = {"mapId": MAP_ID, "start": START, "party": PARTY, "foes": FOES}
json.dump(cfg, open(bp("data/CQ_MapBattle.json"), "w"), indent=1)

# plugin parameters: the game's fonts
src = open(bp("js/plugins.js")).read()
plugins = json.loads(src[src.index("["):src.rindex("]") + 1])
for p in plugins:
    if p["name"] == "CQ_MapBattle":
        p["parameters"].update({"Font face": "IM Fell English", "Font file": "IMFellEnglish-Regular.ttf",
                                "Title font face": "Caveat", "Title font file": "Caveat.ttf"})
open(bp("js/plugins.js"), "w").write("var $plugins =\n" + json.dumps(plugins, indent=1) + ";\n")
print("real-asset bench ready:", BENCH, "(stand-in foes)" if STANDIN else "(real foe pictures)")
