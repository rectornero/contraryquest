#!/usr/bin/env python3
"""Real-files bench for CQ_Summon: the stand-in bench, re-dressed with the game's own files.

Reads a copy of the Contrary Quest project (the PC project or files staged from it) and builds a local test game:
the chapel map (Map046 by default, events cleared), its REFMAP tiles, the PFC party, REFMAP door sheets, the FES
crystals as the cluster and, for now, RTP monsters as test monsters. Nothing it copies may go into this repository
(pack art can't be redistributed): the output lives wherever you point it, outside the repo.

Usage: python3 make_real_bench.py <stand-in bench game dir> <project dir> <out dir> [MapNNN.json] [crystal x y]
  stand-in bench game dir: the output of make_bench.py (core scripts, our sounds, Bench_Boot)
Then: node run_real.js <out dir> <shots dir> check|clip   and   python3 make_clip.py <clip dir> <out dir> <mp4>
"""
import json, os, shutil, sys

BASE, PROJ, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
MAP = sys.argv[4] if len(sys.argv) > 4 else "Map046.json"
CX, CY = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (12, 16)
HERE = os.path.dirname(os.path.abspath(__file__))
MV = os.path.dirname(os.path.dirname(HERE))
if os.path.abspath(OUT).startswith(os.path.dirname(MV)):
    sys.exit("Put the real-files bench outside the repository: it holds pack art.")
if os.path.exists(OUT): shutil.rmtree(OUT)
shutil.copytree(BASE, OUT)
D = lambda n: json.load(open(os.path.join(PROJ, "data", n), encoding="utf-8"))
def w(n, o): json.dump(o, open(os.path.join(OUT, "data", n), "w"))
def cp(rel):
    src = os.path.join(PROJ, rel)
    if os.path.exists(src):
        os.makedirs(os.path.dirname(os.path.join(OUT, rel)), exist_ok=True); shutil.copy(src, os.path.join(OUT, rel)); return True
    print("missing", rel); return False

actors, tilesets, m = D("Actors.json"), D("Tilesets.json"), D(MAP)
PARTY = [1, 5, 6, 7]                     # Nero, Aria, Laura, Charlotte
for a in actors:
    if a: a["equips"] = [0] * len(a["equips"])
w("Actors.json", actors); w("Classes.json", D("Classes.json")); w("Items.json", D("Items.json")); w("Tilesets.json", tilesets)
for name in tilesets[m["tilesetId"]]["tilesetNames"]:
    if name: cp("img/tilesets/%s.png" % name)
sheets = {actors[i]["characterName"] for i in PARTY} | {"!fsm_Door12", "!fsm_Door11", "!Crystal", "Monster"}
for s in sheets: cp("img/characters/%s.png" % s)
for f in ["img/system/IconSet.png", "img/system/Shadow1.png", "audio/se/Door1.ogg"]: cp(f)

W, H = m["width"], m["height"]
def page(img, idx, d, cmds):
    return {"conditions": {"actorId": 1, "actorValid": False, "itemId": 1, "itemValid": False, "selfSwitchCh": "A", "selfSwitchValid": False,
            "switch1Id": 1, "switch1Valid": False, "switch2Id": 1, "switch2Valid": False, "variableId": 1, "variableValid": False, "variableValue": 0},
            "directionFix": True, "image": {"characterIndex": idx, "characterName": img, "direction": d, "pattern": 1, "tileId": 0},
            "list": cmds + [{"code": 0, "indent": 0, "parameters": []}], "moveFrequency": 3,
            "moveRoute": {"list": [{"code": 0, "parameters": []}], "repeat": True, "skippable": False, "wait": False},
            "moveSpeed": 3, "moveType": 0, "priorityType": 1, "stepAnime": False, "through": False, "trigger": 0, "walkAnime": False}
offer = [{"code": 356, "indent": 0, "parameters": ["CQSummon offer"]}]
# the cluster: a rainbow crystal in front, two blue ones behind it (FES crystal sheet, character 3: row 2 rainbow, row 0 blue)
m["events"] = [None,
    {"id": 1, "name": "Crystal cluster", "note": "<summon crystal>", "x": CX, "y": CY, "pages": [page("!Crystal", 3, 6, offer)]},
    {"id": 2, "name": "Crystal", "note": "", "x": CX - 1, "y": CY - 1, "pages": [page("!Crystal", 3, 2, offer)]},
    {"id": 3, "name": "Crystal", "note": "", "x": CX + 1, "y": CY - 1, "pages": [page("!Crystal", 3, 2, offer)]}]
data = m["data"]
for i in range(W * H): data[5 * W * H + i] = 0
for x in (CX - 1, CX, CX + 1): data[5 * W * H + (CY + 1) * W + x] = 31     # the offering step
w("Map001.json", m)
sysd = json.load(open(os.path.join(BASE, "data", "System.json")))
sysd["partyMembers"] = PARTY; sysd["startMapId"] = 1; sysd["startX"], sysd["startY"] = CX, CY + 4
w("System.json", sysd)
shutil.copy(os.path.join(MV, "plugins", "CQ_Summon.js"), os.path.join(OUT, "js", "plugins", "CQ_Summon.js"))
pj = open(os.path.join(OUT, "js", "plugins.js")).read()
pl = json.loads(pj[pj.index("["):pj.rindex("]") + 1])
for p in pl:
    if p["name"] == "CQ_Summon":
        p["parameters"].update({"Trinkets": "16,26,36,15,39", "Hero classes": json.dumps("Aria=3\nLaura=4\nCharlotte=9\nNero=2"),
            "Monsters": json.dumps("Slime (RTP test)=Monster:1\nGoblin (RTP test)=Monster:2"),
            "Door sheet": "!fsm_Door12", "Door index": "4", "Door pattern": "1", "Door arc": "6.5,4", "Door sound": "Door1"})
open(os.path.join(OUT, "js", "plugins.js"), "w").write("var $plugins =\n" + json.dumps(pl, indent=1) + ";\n")
print("real-files bench ready:", OUT, "map", MAP, W, "x", H, "crystals at", CX, CY)
