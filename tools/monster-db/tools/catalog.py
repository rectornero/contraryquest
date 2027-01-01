"""Monster art catalog for Contrary Quest.

Reads ONLY file names, byte sizes, PNG header dimensions (the 24-byte IHDR, no pixels), and the text of
DragonBones skeleton/atlas JSON files. It never decodes, shows or uploads a picture.

Usage (stdlib only, nothing to install):
    python catalog.py <ContraryQuest project folder> <dlc folder> <output folder>

Writes:
    catalog.json        every monster, grouped, with its files, rig and game use
    catalog.csv         one row per monster, for a spreadsheet
    summary.md          counts and the rigged list
"""
import csv, json, os, re, struct, sys
from collections import defaultdict

# ---------- tiny readers ----------

def png_size(path):
    try:
        with open(path, "rb") as f:
            head = f.read(24)
        if head[:8] != b"\x89PNG\r\n\x1a\n" or head[12:16] != b"IHDR":
            return None
        w, h = struct.unpack(">II", head[16:24])
        return w, h
    except OSError:
        return None


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def tokens(s):
    s = re.sub(r"\(.*?\)", " ", s)
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    s = re.sub(r"([A-Za-z])(\d)", r"\1 \2", s)
    return [t for t in re.split(r"[^A-Za-z0-9]+", s.lower()) if t]


# Aekashics names: "<Family words> <Variant>" e.g. "Ancient Owl A", "Golem Wood (Batch)", "Boss Light Titan Alfadriel"
VARIANT = re.compile(r"^(?P<base>.*?)\s+(?P<v>[A-Z]|\d{1,2})$")


def split_variant(name):
    m = VARIANT.match(name)
    if m:
        return m.group("base").strip(), m.group("v")
    return name, ""


def family_of(name):
    base, _ = split_variant(name)
    base = re.sub(r"^Boss\s+", "", base)
    return base


# ---------- DragonBones ----------

def read_dragonbones(folder):
    rigs = {}
    if not os.path.isdir(folder):
        return rigs
    for fn in os.listdir(folder):
        if not fn.endswith("_ske.json"):
            continue
        key = fn[: -len("_ske.json")]
        ske_p = os.path.join(folder, fn)
        tex_p = os.path.join(folder, key + "_tex.json")
        png_p = os.path.join(folder, key + "_tex.png")
        rig = {"key": key, "kind": "DragonBones", "ske": "dragonbones_assets/" + fn,
               "texJson": "dragonbones_assets/" + key + "_tex.json" if os.path.exists(tex_p) else None,
               "texPng": "dragonbones_assets/" + key + "_tex.png" if os.path.exists(png_p) else None,
               "bytes": os.path.getsize(ske_p)}
        try:
            with open(ske_p, encoding="utf-8-sig") as f:
                ske = json.load(f)
            rig["version"] = ske.get("version")
            rig["frameRate"] = ske.get("frameRate")
            arms = ske.get("armature") or []
            rig["armatures"] = []
            for a in arms:
                anims = a.get("animation") or []
                box = a.get("aabb") or {}
                rig["armatures"].append({
                    "name": a.get("name"),
                    "aabb": [round(box.get("width", 0)), round(box.get("height", 0))] if box.get("height") else None,
                    "bones": len(a.get("bone") or []),
                    "slots": len(a.get("slot") or []),
                    "meshes": sum(1 for s in (a.get("skin") or []) for sl in (s.get("slot") or [])
                                  for d in (sl.get("display") or []) if d.get("type") == "mesh"),
                    "animations": [{"name": an.get("name"), "frames": an.get("duration")} for an in anims],
                })
        except Exception as e:  # keep going, note the problem
            rig["error"] = str(e)[:120]
        if os.path.exists(tex_p):
            try:
                with open(tex_p, encoding="utf-8-sig") as f:
                    tex = json.load(f)
                rig["parts"] = len(tex.get("SubTexture") or [])
                rig["atlas"] = [tex.get("width"), tex.get("height")]
            except Exception:
                pass
        if os.path.exists(png_p):
            rig["atlasPng"] = png_size(png_p)
        rigs[key] = rig
    return rigs


# ---------- scan a folder of PNGs ----------

def scan_pngs(folder, rel_prefix):
    out = []
    if not os.path.isdir(folder):
        return out
    for root, _, files in os.walk(folder):
        for fn in sorted(files):
            if not fn.lower().endswith(".png"):
                continue
            p = os.path.join(root, fn)
            rel = rel_prefix + os.path.relpath(p, folder).replace("\\", "/")
            size = png_size(p)
            out.append({"path": rel, "name": fn[:-4], "bytes": os.path.getsize(p),
                        "w": size[0] if size else None, "h": size[1] if size else None})
    return out


def batch_grid(w, h):
    """Guess the frame grid of an Aekashics '(Batch)' sheet from its size alone.
    MV SV sheets are 9 columns x 6 rows (3 frames per motion, 18 motions)."""
    if not w or not h:
        return None
    for cols, rows, label in ((9, 6, "MV sideview 9x6 (18 motions x 3 frames)"),
                              (3, 4, "3x4"), (4, 4, "4x4"), (3, 1, "3 frames"), (4, 1, "4 frames"),
                              (6, 1, "6 frames"), (8, 1, "8 frames")):
        if w % cols == 0 and h % rows == 0:
            fw, fh = w // cols, h // rows
            if 0.33 < fw / fh < 3:
                return {"cols": cols, "rows": rows, "frameW": fw, "frameH": fh, "guess": label}
    return {"guess": "unknown", "cols": None, "rows": None}


# ---------- game data ----------

def read_game_use(project):
    use = defaultdict(list)
    db_use = defaultdict(list)
    p = os.path.join(project, "data", "Enemies.json")
    try:
        with open(p, encoding="utf-8-sig") as f:
            enemies = json.load(f)
    except Exception:
        return use, db_use
    for e in enemies:
        if not e:
            continue
        name = e.get("battlerName") or ""
        label = "#%d %s" % (e["id"], e.get("name", ""))
        if name:
            use[name].append(label)
        note = e.get("note") or ""
        for m in re.finditer(r"<DragonBone(?: Battler)?:\s*([^>]+)>", note, re.I):
            db_use[m.group(1).strip()].append(label)
        for m in re.finditer(r"<Sideview Battler:\s*([^>]+)>", note, re.I):
            use[m.group(1).strip()].append(label + " (sideview)")
    return use, db_use


# ---------- match rigs to pictures ----------

def abbrev_score(rn, nt):
    """Can the short key rn ('lkansellus', 'mknightgoldnharl', 'mechasnake') be spelled from the name's words in
    order, each word giving its start (or, for 4+ letters, its end)? Returns 0..1 (1 = whole words only)."""
    from functools import lru_cache

    @lru_cache(maxsize=None)
    def best(i, j):
        if i == len(rn):
            return 0.0
        if j == len(nt):
            return None
        out = None
        skip = best(i, j + 1)
        if skip is not None:
            out = skip - 0.04
        t = nt[j]
        for L in range(min(len(t), len(rn) - i), 0, -1):
            if rn[i:i + L] == t[:L]:
                rest = best(i + L, j + 1)
                if rest is not None:
                    gain = (L if L == len(t) else L * 0.55) / len(rn)
                    out = max(out if out is not None else -9, rest + gain)
        for L in range(min(len(t), len(rn) - i), 3, -1):
            if rn[i:i + L] == t[-L:]:
                rest = best(i + L, j + 1)
                if rest is not None:
                    out = max(out if out is not None else -9, rest + L * 0.8 / len(rn))
        return out

    s = best(0, 0)
    return max(0.0, s) if s is not None else 0.0


def aspect_close(rig, pic):
    """1 when the rig's box and the picture have the same shape, lower when they differ."""
    try:
        a = rig["armatures"][0]["aabb"]
        ra = a[0] / a[1]
        pa = pic["w"] / pic["h"]
        return min(ra, pa) / max(ra, pa)
    except Exception:
        return None


def word_freq(names):
    f = defaultdict(int)
    for n in names:
        for t in set(tokens(n)):
            f[t] += 1
    return f


def match_rig(rig_key, names, pics=None, rig=None, freq=None):
    """Best picture for a DragonBones key such as 'AntQueen' or 'LKAnsellus'. Returns (name, score)."""
    rt = tokens(rig_key)
    rn = norm(rig_key)
    best, best_score = None, 0.0
    for n in names:
        clean = re.sub(r"\(.*?\)", "", n)
        nt = tokens(clean)
        nn = norm(clean)
        nt_noboss = [t for t in nt if t != "boss"]
        score = 0.0
        if nn == rn or norm(" ".join(nt_noboss)) == rn:
            score = 1.0
        elif nn.endswith(rn) and len(rn) >= 4:
            score = 0.93
        elif rt and all(t in nt for t in rt):
            score = 0.88 - 0.015 * (len(nt_noboss) - len(rt))
        else:
            a = abbrev_score(rn, tuple(nt_noboss))
            if a >= 0.5:
                score = 0.45 + 0.4 * a
            elif rn in nn and len(rn) >= 5:
                score = 0.6
            elif freq:
                # the rarest word of the key names the monster ('orchid' in MantisOrchid, 'zhu' in GreatBirdZhu)
                key_tok = min(rt, key=lambda t: (freq.get(t, 0) or 999, -len(t))) if rt else ""
                if (len(key_tok) >= 3 and key_tok in nt and freq.get(key_tok, 0) <= 3
                        and sum(t in nt for t in rt) * 2 >= len(rt)):
                    score = 0.58
        if score and pics is not None and rig is not None and n in pics:
            ac = aspect_close(rig, pics[n])
            if ac is not None:
                score += 0.06 * (ac - 0.7)
        if score > best_score:
            best, best_score = n, score
    return best, round(best_score, 3)


# ---------- main ----------

def main(project, dlc, out):
    os.makedirs(out, exist_ok=True)
    img = os.path.join(project, "img")
    enemies = scan_pngs(os.path.join(img, "enemies"), "img/enemies/")
    sv = scan_pngs(os.path.join(img, "sv_enemies"), "img/sv_enemies/")
    faces = scan_pngs(os.path.join(img, "faces"), "img/faces/")
    pictures = scan_pngs(os.path.join(img, "pictures"), "img/pictures/")
    rigs = read_dragonbones(os.path.join(project, "dragonbones_assets"))
    use, db_use = read_game_use(project)

    monsters = {}

    def get(name):
        if name not in monsters:
            base, v = split_variant(name)
            monsters[name] = {"name": name, "family": family_of(name), "variant": v,
                              "boss": name.lower().startswith("boss") or "boss" in name.lower().split(),
                              "source": "project", "pack": "Aekashics (project)",
                              "front": None, "sv": None, "batch": None, "rig": None,
                              "faces": [], "portraits": [], "usedBy": []}
        return monsters[name]

    for e in enemies:
        mb = re.match(r"^(.*?)\s*\(batch\)\s*$", e["name"], re.I)
        if mb:
            m = get(mb.group(1).strip())
            m["batchFront"] = e
        else:
            get(e["name"])["front"] = e
    for m in monsters.values():
        if not m["front"] and m.get("batchFront"):
            m["front"] = m.pop("batchFront")
    for s in sv:
        n = s["name"]
        mb = re.match(r"^(.*?)\s*\(batch\)\s*$", n, re.I)
        if mb:
            m = get(mb.group(1).strip())
            front = m["front"] or m["sv"]
            same = bool(front and front["w"] == s["w"] and front["h"] == s["h"])
            m["batch"] = dict(s, sameSizeAsFront=same)
        else:
            get(n)["sv"] = s

    # RTP / generic actor-style enemies in the project
    for m in monsters.values():
        if re.match(r"^(Actor\d|SF_|People|Evil|Monster\d?)", m["name"]):
            m["pack"] = "RTP / actor battler"
        m["usedBy"] = use.get(m["name"], [])

    # faces and portraits that belong to monsters (busts of the cast are excluded)
    def is_cast(n):
        return (n.startswith("Bust_") or n.startswith("BG_") or re.match(r"^(Actor\d|People\d|\d\d_)", n)
                or n in ("Evil", "Monster", "Nature", "FacesetSet"))

    names = list(monsters.keys())
    loose_faces, loose_portraits = [], []
    for f in faces:
        if is_cast(f["name"]):
            continue
        clean = re.sub(r"(?i)face ?set|faceset|resize|portrait|crop|bust pic|picture", " ", f["name"])
        best, sc = match_rig(clean.strip() or f["name"], names)
        if best and sc >= 0.7:
            monsters[best]["faces"].append(dict(f, match=sc))
        else:
            loose_faces.append(f)
    for f in pictures:
        if is_cast(f["name"]):
            continue
        clean = re.sub(r"(?i)face ?set|faceset|resize|portrait|crop|bust pic|picture|bust", " ", f["name"])
        best, sc = match_rig(clean.strip() or f["name"], names)
        if best and sc >= 0.7:
            monsters[best]["portraits"].append(dict(f, match=sc))
        else:
            loose_portraits.append(f)

    # rigs: a monster may have more than one (forms); a rig goes to its best picture
    unmatched_rigs = []
    pics = {n: (m["front"] or m["sv"] or m["batch"]) for n, m in monsters.items() if (m["front"] or m["sv"] or m["batch"])}
    for m in monsters.values():
        m["rigs"] = []
    freq = word_freq(names)
    for key, rig in sorted(rigs.items()):
        best, sc = match_rig(key, names, pics, rig, freq)
        rig["usedBy"] = db_use.get(key, [])
        rig["match"] = sc
        rig["confidence"] = "sure" if sc >= 0.85 else "likely" if sc >= 0.65 else "guess" if sc >= 0.55 else "none"
        if best and sc >= 0.55:
            monsters[best]["rigs"].append(rig)
        else:
            unmatched_rigs.append(dict(rig, nearest=best))
    for m in monsters.values():
        m["rigs"].sort(key=lambda r: -r["match"])
        m["rig"] = m["rigs"][0] if m["rigs"] else None
    # a rig with no picture still is a monster you can use
    for r in unmatched_rigs:
        m = get("[rig] " + r["key"])
        m.update(family=r["key"], pack="Aekashics DragonBones (rig only)", rig=r, rigs=[r],
                 note="No picture with a matching name; the rig carries its own art")
        for pool, slot in ((loose_faces, "faces"), (loose_portraits, "portraits")):
            for f in list(pool):
                clean = re.sub(r"(?i)face ?set|resize|portrait|crop|bust pic|picture|bust", " ", f["name"])
                _, sc = match_rig(r["key"], [clean])
                if sc >= 0.6:
                    m[slot].append(dict(f, match=sc))
                    pool.remove(f)

    # dlc packs
    dlc_sets = [
        ("BaseResource/img/enemies", "RPG Maker MV RTP (BaseResource)"),
        ("RPGMakerFES_RES/enemies", "RPG Maker FES resources"),
        ("DS Resource Pack/Battlers", "DS Resource Pack"),
        ("Popular Fantasy Character Pack/enemies", "Popular Fantasy Character Pack"),
        ("RPG Maker Freebies/RPG Maker MV Free Resources/Graphics/enemies", "RPG Maker MV Free Resources"),
        ("Magic_and_SFPack(for_v1.6)/Sample_Project/img/enemies", "Magic and SF Pack sample"),
        ("parallax_Resource_Pack/sample_project/img/enemies", "Parallax Resource Pack sample"),
        ("KadokawaPlugins_New/samples/Gacha Sample/img/enemies", "Kadokawa Gacha sample"),
    ]
    for rel, pack in dlc_sets:
        for f in scan_pngs(os.path.join(dlc, rel), "dlc:" + rel + "/"):
            key = "[dlc] " + pack + " / " + f["name"]
            m = get(key)
            fam = re.sub(r"_\d+$", "", f["name"]) if pack.startswith("RPG Maker FES") else f["name"]
            m.update(name=f["name"], family=fam, variant="", source="dlc", pack=pack, front=f, key=key)
    # layered sources (split parts) in the dlc
    layered = []
    for root, _, files in os.walk(dlc):
        for fn in files:
            if fn.lower().endswith(".psd"):
                p = os.path.join(root, fn)
                layered.append({"path": "dlc:" + os.path.relpath(p, dlc).replace("\\", "/"),
                                "bytes": os.path.getsize(p), "kind": "PSD layers"})

    for k, m in monsters.items():
        m["key"] = m.get("key") or k
        m.setdefault("rigs", [])
        m["rigged"] = bool(m["rig"])
        m["animTier"] = "rig" if m["rigged"] else "still"

    allm = sorted(monsters.values(), key=lambda m: (m["source"] != "project", m["pack"], m["family"].lower(), m["variant"]))
    data = {"generated": "by tools/catalog.py from file names, sizes and PNG headers only",
            "counts": {}, "monsters": allm, "loose": {"faces": loose_faces, "portraits": loose_portraits},
            "layered": layered}
    c = data["counts"]
    proj = [m for m in allm if m["source"] == "project"]
    c["project monsters"] = len(proj)
    c["with front picture"] = sum(1 for m in proj if m["front"])
    c["with sideview picture"] = sum(1 for m in proj if m["sv"])
    c["with a (Batch) picture"] = sum(1 for m in proj if m["batch"])
    c["(Batch) same size as front"] = sum(1 for m in proj if m["batch"] and m["batch"].get("sameSizeAsFront"))
    c["DragonBones rigs"] = len(rigs)
    c["rigged monsters"] = sum(1 for m in proj if m["rigged"])
    c["rig matches sure/likely/guess"] = [sum(1 for r in rigs.values() if r.get("confidence") == k) for k in ("sure", "likely", "guess")]
    c["rigs without a picture match"] = len(unmatched_rigs)
    c["monster faces"] = sum(len(m["faces"]) for m in proj)
    c["monster portraits"] = sum(len(m["portraits"]) for m in proj)
    c["used in Enemies.json"] = sum(1 for m in proj if m["usedBy"])
    c["dlc monsters"] = sum(1 for m in allm if m["source"] == "dlc")
    c["families"] = len({m["family"] for m in proj})

    with open(os.path.join(out, "catalog.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    # a script copy so the module can load it from file:// without fetch
    with open(os.path.join(out, "monster-catalog.js"), "w", encoding="utf-8") as f:
        f.write("/* made by tools/catalog.py: names, sizes and PNG sizes only, no pictures */\n")
        f.write("(globalThis.SW = globalThis.SW || {}).monsterCatalog = ")
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")

    with open(os.path.join(out, "catalog.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["name", "family", "variant", "pack", "boss", "anim", "front", "front size", "sideview",
                    "batch picture", "rig match", "rig", "rig bones", "rig parts", "rig animations", "faces", "portraits", "used by"])
        for m in allm:
            r = m["rig"] or {}
            a = (r.get("armatures") or [{}])[0] if r else {}
            w.writerow([m["name"], m["family"], m["variant"], m["pack"], m["boss"], m["animTier"],
                        (m["front"] or {}).get("path", ""),
                        "%sx%s" % ((m["front"] or {}).get("w", ""), (m["front"] or {}).get("h", "")) if m["front"] else "",
                        (m["sv"] or {}).get("path", ""), (m["batch"] or {}).get("path", ""),
                        (r.get("confidence", "") if r else ""),
                        r.get("key", ""), a.get("bones", ""), r.get("parts", ""),
                        " ".join(x["name"] for x in a.get("animations", [])) if a else "",
                        len(m["faces"]), len(m["portraits"]), "; ".join(m["usedBy"])])
    print(json.dumps(c, indent=1))


if __name__ == "__main__":
    main(*sys.argv[1:4])
