"""Set up monster-db/gametest (Claude's own backup copy of the game) for the rig and motion trial.
Changes only files inside gametest/. Run once after copying the game there.
    python tools/gametest_setup.py
"""
import json, os, re, shutil

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
g = os.path.join(root, "gametest")
data = lambda n: os.path.join(g, "data", n)
load = lambda n: json.load(open(data(n), encoding="utf-8"))
def save(n, obj):
    json.dump(obj, open(data(n), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

E = load("Enemies.json")
T = load("Troops.json")
# run again safely: drop what an earlier run added
while E and E[-1] and E[-1]["name"] == "Erasure (motion test)": E.pop()
while T and T[-1] and T[-1]["name"].startswith("TEST "): T.pop()

def tag(e, lines, strip):
    note = re.sub(strip, "", e["note"]).rstrip()
    e["note"] = (note + "\n" if note else "") + "\n".join(lines)

# 1) rigs: scale = picture height / rig height, so the rig stands as tall as the picture it replaces
def pic_height(name):
    # the picture the enemy really uses (side view game: img/sv_enemies), read from the PNG header only
    for d in ("sv_enemies", "enemies"):
        p = os.path.join(g, "img", d, name + ".png")
        if os.path.exists(p):
            return int.from_bytes(open(p, "rb").read(24)[20:24], "big")
    raise SystemExit("no picture for " + name)
RIGS = {32: "Ghost", 14: "LivingArmor", 15: "MythicalStag", 13: "Trangor"}
for eid, key in RIGS.items():
    pic_h = pic_height(E[eid]["battlerName"])
    ske = json.load(open(os.path.join(g, "dragonbones_assets", key + "_ske.json"), encoding="utf-8-sig"))
    a = ske["armature"][0]
    s = round(pic_h / a["aabb"]["height"], 2)
    names = [x["name"] for x in a["animation"]]
    lines = ["<DragonBone: %s>" % key, "<DragonBone ScaleX: %s>" % s, "<DragonBone ScaleY: %s>" % s, "<DragonBone Ani Wait: Idle>", "<DragonBone Ani Walk: Idle>"]
    if "Attack A" in names: lines.append("<DragonBone Ani Attack: Attack A>")
    if "Damage" in names: lines.append("<DragonBone Ani Damage: Damage>")
    tag(E[eid], lines, r"<DragonBone[^>]*>\s*")

# 2) code motion on stills: Slime and Bat, and a copy of Erasure that keeps the plain Ghost picture
tag(E[2], ["<CQ Idle: hop>", "<CQ Idle: jelly>"], r"<CQ (Idle|Hit):[^>]*>\s*")
tag(E[1], ["<CQ Idle: flutter>"], r"<CQ (Idle|Hit):[^>]*>\s*")
ghost = json.loads(json.dumps(E[32]))
ghost["id"] = len(E); ghost["name"] = "Erasure (motion test)"
ghost["note"] = re.sub(r"<DragonBone[^>]*>\s*", "", ghost["note"]).rstrip() + "\n<CQ Idle: float>\n<CQ Idle: flicker>"
E.append(ghost)
save("Enemies.json", E)

# 3) two test troops
def troop(name, ids):
    members = [{"enemyId": i, "x": 200 + 180 * k if len(ids) < 4 else 140 + 150 * k, "y": 380 + (k % 2) * 30, "hidden": False} for k, i in enumerate(ids)]
    t = {"id": len(T), "members": members, "name": name, "pages": [{"conditions": {"actorHp": 50, "actorId": 1, "actorValid": False, "enemyHp": 50, "enemyIndex": 0, "enemyValid": False, "switchId": 1, "switchValid": False, "turnA": 0, "turnB": 0, "turnEnding": False, "turnValid": False}, "list": [{"code": 0, "indent": 0, "parameters": []}], "span": 0}]}
    T.append(t)
    return t["id"]
rig_troop = troop("TEST rigs", [32, 14, 15, 13])
motion_troop = troop("TEST motion", [2, 1, ghost["id"]])
save("Troops.json", T)

# 4) the plugin, last in the list
shutil.copyfile(os.path.join(root, "mv", "CQ_MonsterMotion.js"), os.path.join(g, "js", "plugins", "CQ_MonsterMotion.js"))
pj = os.path.join(g, "js", "plugins.js")
src = open(pj, encoding="utf-8").read()
if "CQ_MonsterMotion" not in src:
    entry = '{"name":"CQ_MonsterMotion","status":true,"description":"v0.1 Code-driven idle motion for still monster pictures","parameters":{"Hit Flinch":"true","Desync":"true"}}'
    src = re.sub(r"\n\];\s*$", ",\n" + entry + "\n];\n", src)
    open(pj, "w", encoding="utf-8").write(src)
print(json.dumps({"rig troop": rig_troop, "motion troop": motion_troop, "ghost copy": ghost["id"]}))
