"""RPG Weaver music scanner.

Walks the RPG Maker music root (read-only), parses Ogg Vorbis / MP4 / WAV headers
with the standard library only, dedupes identical audio across packs and writes
data/music-catalog.json (then run tools/music_build.py to make data/music-data.js).

No audio is copied anywhere: only names, numbers and tags are written.

Usage:  python -I music_scan.py [--root PATH] [--out DIR] [--with-se] [--quiet]
"""

import argparse
import concurrent.futures
import datetime
import hashlib
import json
import os
import re
import struct
import sys
import wave

DEFAULT_ROOT = r"C:\Users\danie\Desktop\Claude\RPGMaker"

# Top folder (under dlc/) -> (pack id, display name, pack kind)
PACK_IDS = {
    "BaseResource": ("rtp", "RPG Maker MV RTP", "rtp"),
    "BaseResource_Compressed": ("rtp", "RPG Maker MV RTP", "rtp"),
    "ExtraAssets": ("rtp-2000", "RPG Maker 2000 remixes", "rtp"),
    "Castle and Town": ("fsm-castle", "FSM Castle and Town", "dlc"),
    "DS Resource Pack": ("ds-pack", "RPG Maker DS Resource Pack", "dlc"),
    "FSM - Desert Town and Ruins Tiles": ("fsm-desert", "FSM Desert Town and Ruins", "dlc"),
    "FSM Autumn Woods and Rural Tiles": ("fsm-autumn", "FSM Autumn Woods and Rural", "dlc"),
    "FSM-Town_Of_Beginnings_Tiles": ("fsm-beginnings", "FSM Town of Beginnings", "dlc"),
    "FSM_Woods_and_Cave_Tiles": ("fsm-woods", "FSM Woods and Cave", "dlc"),
    "KadokawaPlugins_New": ("kadokawa-plugins", "Kadokawa plugin samples", "dlc"),
    "Magic_and_SFPack(for_v1.6)": ("magic-sf", "Magic and SF Pack", "dlc"),
    "parallax_Resource_Pack": ("parallax", "Parallax Resource Pack", "dlc"),
    "RPGMakerFES_RES": ("fes-pack", "RPG Maker FES Resource Pack", "dlc"),
}
GAME_PACK = ("game", "Contrary Quest audio folder", "project")
PACK_ORDER_KIND = {"rtp": 0, "dlc": 1, "other": 2, "project": 3}

AUDIO_EXT = {".ogg": 0, ".m4a": 1, ".mp4": 2, ".wav": 3}
FORMAT_DIR_RE = re.compile(r"^(master[-_ ]?)?(ogg|m4a|mp4|aac|wav)$", re.I)
KIND_DIRS = {"bgm": "bgm", "bgs": "bgs", "me": "me", "se": "se", "2000bgm": "bgm"}
FES_ME_MAX_SECONDS = 15.0
DUP_DURATION_TOL = 0.05
DUP_DURATION_TOL_MIXED = 0.25
# every Vorbis comment is kept in fileTags except loop tags and encoder noise
DROP_TAGS = {"loopstart", "looplength", "loopend", "encoder", "encoded_by", "encodedby",
             "metadata_block_picture", "coverart", "coverartmime"}
MAX_TAG_CHARS = 500


def slugify(text):
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "pack"


# --------------------------------------------------------------------------- Ogg

def _ogg_pages(data, start=0):
    """Yield (offset, header_type, granule, serial, segment_table, body_offset, page_end)."""
    pos = start
    n = len(data)
    while pos + 27 <= n:
        if data[pos:pos + 4] != b"OggS":
            nxt = data.find(b"OggS", pos + 1)
            if nxt < 0:
                return
            pos = nxt
            continue
        version, htype, granule, serial, _seq, _crc, nseg = struct.unpack_from("<BBqIIIB", data, pos + 4)
        if version != 0 or pos + 27 + nseg > n:
            pos += 4
            continue
        segs = data[pos + 27:pos + 27 + nseg]
        body = pos + 27 + nseg
        end = body + sum(segs)
        if end > n:
            return
        yield pos, htype, granule, serial, segs, body, end
        pos = end


def _ogg_header_packets(data, count=3):
    """Assemble the first `count` packets of the first logical stream (spanning pages)."""
    packets = []
    cur = bytearray()
    serial0 = None
    for _off, _ht, _gr, serial, segs, body, _end in _ogg_pages(data):
        if serial0 is None:
            serial0 = serial
        elif serial != serial0:
            continue
        p = body
        for lace in segs:
            cur += data[p:p + lace]
            p += lace
            if lace < 255:
                packets.append(bytes(cur))
                cur = bytearray()
                if len(packets) >= count:
                    return packets, serial0
    return packets, serial0


def _ogg_last_granule(data, serial):
    """Granule position of the last complete page of the stream (search backwards)."""
    n = len(data)
    pos = n
    while True:
        pos = data.rfind(b"OggS", 0, pos)
        if pos < 0:
            return None
        if pos + 27 <= n:
            version, _ht, granule, ser, _seq, _crc, nseg = struct.unpack_from("<BBqIIIB", data, pos + 4)
            if version == 0 and pos + 27 + nseg <= n:
                end = pos + 27 + nseg + sum(data[pos + 27:pos + 27 + nseg])
                if end <= n and (serial is None or ser == serial) and granule >= 0:
                    return granule
        # keep searching earlier


def _parse_comment_packet(pkt, offset):
    """Vorbis comment structure starting at `offset`. Returns (vendor, [(key, value)])."""
    p = offset
    vlen = struct.unpack_from("<I", pkt, p)[0]
    p += 4
    vendor = pkt[p:p + vlen].decode("utf-8", "replace")
    p += vlen
    count = struct.unpack_from("<I", pkt, p)[0]
    p += 4
    out = []
    for _ in range(count):
        if p + 4 > len(pkt):
            break
        clen = struct.unpack_from("<I", pkt, p)[0]
        p += 4
        raw = pkt[p:p + clen].decode("utf-8", "replace")
        p += clen
        if "=" in raw:
            k, v = raw.split("=", 1)
            out.append((k.strip(), v))
    return vendor, out


def parse_ogg(data):
    packets, serial = _ogg_header_packets(data, 2)
    if not packets:
        raise ValueError("no Ogg packets")
    ident = packets[0]
    info = {"codec": None, "sampleRate": None, "channels": None, "comments": [], "duration": None}
    granule = _ogg_last_granule(data, serial)
    if ident[:7] == b"\x01vorbis":
        _ver, ch, rate = struct.unpack_from("<IBI", ident, 7)
        info.update(codec="vorbis", sampleRate=rate, channels=ch)
        if len(packets) > 1 and packets[1][:7] == b"\x03vorbis":
            info["vendor"], info["comments"] = _parse_comment_packet(packets[1], 7)
        if granule is not None and rate:
            info["duration"] = granule / rate
        info["loopRate"] = rate
    elif ident[:8] == b"OpusHead":
        ch = ident[9]
        preskip = struct.unpack_from("<H", ident, 10)[0]
        rate = struct.unpack_from("<I", ident, 12)[0] or 48000
        info.update(codec="opus", sampleRate=rate, channels=ch)
        if len(packets) > 1 and packets[1][:8] == b"OpusTags":
            info["vendor"], info["comments"] = _parse_comment_packet(packets[1], 8)
        if granule is not None:
            info["duration"] = max(0, granule - preskip) / 48000.0
        info["loopRate"] = 48000
    else:
        raise ValueError("unknown Ogg codec")
    return info


# --------------------------------------------------------------------------- MP4

MP4_CONTAINERS = {b"moov", b"trak", b"mdia", b"minf", b"stbl", b"udta", b"edts", b"ilst"}


def _mp4_atoms(data, start, end):
    p = start
    while p + 8 <= end:
        size, typ = struct.unpack_from(">I4s", data, p)
        hdr = 8
        if size == 1:
            if p + 16 > end:
                return
            size = struct.unpack_from(">Q", data, p + 8)[0]
            hdr = 16
        elif size == 0:
            size = end - p
        if size < hdr or p + size > end:
            return
        yield typ, p + hdr, p + size
        p += size


def parse_mp4(data):
    info = {"codec": "aac", "sampleRate": None, "channels": None, "comments": [], "duration": None}
    mvhd = None
    tracks = []  # (handler, timescale, duration, rate, channels)

    def walk(start, end, trak):
        nonlocal mvhd
        for typ, b, e in _mp4_atoms(data, start, end):
            if typ == b"mvhd":
                ver = data[b]
                if ver == 1:
                    ts, dur = struct.unpack_from(">IQ", data, b + 20)
                else:
                    ts, dur = struct.unpack_from(">II", data, b + 12)
                mvhd = (ts, dur)
            elif typ == b"trak":
                t = {"handler": None, "ts": None, "dur": None, "rate": None, "ch": None}
                tracks.append(t)
                walk(b, e, t)
            elif typ == b"mdhd" and trak is not None:
                ver = data[b]
                if ver == 1:
                    ts, dur = struct.unpack_from(">IQ", data, b + 20)
                else:
                    ts, dur = struct.unpack_from(">II", data, b + 12)
                trak["ts"], trak["dur"] = ts, dur
            elif typ == b"hdlr" and trak is not None:
                trak["handler"] = data[b + 8:b + 12]
            elif typ == b"stsd" and trak is not None:
                # version/flags(4) count(4) then the first sample entry
                eb = b + 8
                if eb + 36 <= e:
                    ch, _ss = struct.unpack_from(">HH", data, eb + 8 + 16)
                    rate = struct.unpack_from(">I", data, eb + 8 + 24)[0] >> 16
                    trak["ch"], trak["rate"] = ch, rate
            elif typ == b"meta":
                walk(b + 4, e, trak)  # full box: skip version/flags
            elif typ in MP4_CONTAINERS:
                walk(b, e, trak)

    walk(0, len(data), None)
    snd = [t for t in tracks if t["handler"] == b"soun"] or tracks
    if snd and snd[0]["ts"]:
        t = snd[0]
        info["duration"] = t["dur"] / t["ts"]
        info["sampleRate"] = t["rate"] or t["ts"]
        info["channels"] = t["ch"]
    elif mvhd and mvhd[0]:
        info["duration"] = mvhd[1] / mvhd[0]
    if info["duration"] is None:
        raise ValueError("no mvhd/mdhd atom")
    return info


# --------------------------------------------------------------------------- WAV

def parse_wav(path):
    with wave.open(path, "rb") as w:
        rate = w.getframerate()
        return {"codec": "pcm", "sampleRate": rate, "channels": w.getnchannels(),
                "comments": [], "duration": w.getnframes() / rate if rate else None}


# --------------------------------------------------------------------------- worker

def _num(v):
    v = v.strip()
    if re.fullmatch(r"\d+", v):
        return int(v)
    m = re.fullmatch(r"(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)", v)
    if m:  # time stamp -> seconds as float (marked by type)
        return float(int(m.group(1) or 0) * 3600 + int(m.group(2)) * 60) + float(m.group(3))
    try:
        return int(float(v))
    except ValueError:
        return None


def analyse_file(path):
    """Runs in a worker process: hash + header parse of one file."""
    res = {"path": path, "error": None}
    try:
        ext = os.path.splitext(path)[1].lower()
        with open(path, "rb") as f:
            data = f.read()
        res["bytes"] = len(data)
        res["sha1"] = hashlib.sha1(data).hexdigest()
        if ext == ".ogg":
            info = parse_ogg(data)
        elif ext in (".m4a", ".mp4"):
            info = parse_mp4(data)
        elif ext == ".wav":
            info = parse_wav(path)
        else:
            raise ValueError("unsupported extension")
        tags = {}
        loopstart = looplen = loopend = None
        for k, v in info["comments"]:
            kl = k.lower()
            if kl == "loopstart":
                loopstart = _num(v)
            elif kl == "looplength":
                looplen = _num(v)
            elif kl == "loopend":
                loopend = _num(v)
            elif kl not in DROP_TAGS and v.strip():
                v = v.strip()[:MAX_TAG_CHARS]
                if kl in tags:
                    if v not in tags[kl].split("; "):
                        tags[kl] += "; " + v
                else:
                    tags[kl] = v
        loop = None
        rate = info.get("loopRate") or info.get("sampleRate")
        if loopstart is not None and rate:
            s = loopstart if isinstance(loopstart, float) else loopstart / rate
            if looplen is not None:
                ln = looplen if isinstance(looplen, float) else looplen / rate
            elif loopend is not None:
                en = loopend if isinstance(loopend, float) else loopend / rate
                ln = en - s
            else:
                ln = (info["duration"] - s) if info["duration"] else None
            if ln is not None and ln > 0:
                loop = {"start": round(s, 3), "length": round(ln, 3)}
                res["loopRaw"] = [loopstart, looplen if looplen is not None else loopend]
                dur = info["duration"]
                # Many RPG Maker files tag LOOPLENGTH as the whole file length, so the loop
                # runs past the end. Engines clamp the loop end to the file end; do the same
                # and keep the tagged length for reference.
                if dur and s + ln > dur + 0.01:
                    if s < dur:
                        loop = {"start": round(s, 3), "length": round(dur - s, 3), "taggedLength": round(ln, 3)}
                    else:
                        loop = None
                        res["loopBad"] = True
        res.update(codec=info["codec"], sampleRate=info["sampleRate"], channels=info["channels"],
                   duration=round(info["duration"], 3) if info["duration"] is not None else None,
                   loop=loop, fileTags=tags)
    except Exception as exc:  # report, never crash the scan
        res["error"] = "%s: %s" % (type(exc).__name__, exc)
    return res


# --------------------------------------------------------------------------- walking

def classify(rel_parts, top_pack):
    """Return (kind, rm2000, dedicated, special) for a file path split in parts (relative to root)."""
    dirs = [d.lower() for d in rel_parts[:-1]]
    rm2000 = "2000bgm" in dirs
    kind = None
    for d in reversed(dirs):
        if d in KIND_DIRS:
            kind = KIND_DIRS[d]
            break
    special = None
    if kind is None:
        if "bonus sound" in dirs:
            kind, special = "bgm", "fes-bonus"  # decided later from duration/loop
        elif any(d in ("jingle", "jingles", "me") for d in dirs):
            kind = "me"
        elif any(d in ("ambience", "ambient", "bgs") for d in dirs):
            kind = "bgs"
        elif any(d in ("sound", "sounds", "se", "sfx") for d in dirs):
            kind = "se"
        elif top_pack[2] == "other":
            kind = "bgm"
    # sample project copy: .../audio/<kind>/file inside a DLC that is not the RTP
    in_audio = False
    for i, d in enumerate(dirs[:-1]):
        if d == "audio" and dirs[i + 1] in KIND_DIRS:
            in_audio = True
    dedicated = not in_audio
    return kind, rm2000, dedicated, special


def pack_for(rel_parts):
    top = rel_parts[0]
    if top.lower() == "dlc" and len(rel_parts) > 2:
        name = rel_parts[1]
        if name in PACK_IDS:
            pid, disp, pk = PACK_IDS[name]
        else:
            pid, disp, pk = slugify(name), name, "dlc"
        return (pid, disp, pk), "dlc/" + name
    if top.lower() == "contraryquest":
        return GAME_PACK, "ContraryQuest/audio"
    if top.lower() == "music-other" and len(rel_parts) > 2:
        name = rel_parts[1]
        return ("other-" + slugify(name), name, "other"), "music-other/" + name
    return None, None


def occurrence_rank(occ):
    """Lower = better owner. (pack-level rank, in-pack tie breaks)."""
    pk = occ["packKind"]
    if pk == "other":
        r = 0
    elif pk == "dlc":
        r = 0 if occ["dedicated"] else 3
    elif occ["pack"] == "rtp-2000":
        r = 1
    elif pk == "rtp":
        r = 2
    else:  # game folder
        r = 9 if "contraryquest-enhanced" in occ["dirKey"].lower() else 8
    p = occ["dirKey"].lower()
    ja = 1 if re.search(r"(_ja\b|_ja_|japanese|/ja/)", p) else 0
    compressed = 1 if "compressed" in p else 0
    return (r, ja, compressed, 0 if occ["primaryExt"] == ".ogg" else 1, p)


def scan(root, with_se, log):
    root = os.path.abspath(root)
    occ_map = {}  # (container dir key, lowercase name) -> occurrence
    skipped = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames.sort()
        for fn in sorted(filenames):
            base, ext = os.path.splitext(fn)
            ext = ext.lower()
            if ext not in AUDIO_EXT:
                continue
            full = os.path.join(dirpath, fn)
            rel = os.path.relpath(full, root).replace(os.sep, "/")
            parts = rel.split("/")
            pack, folder = pack_for(parts)
            if pack is None:
                skipped.append((rel, "outside known sources"))
                continue
            if pack[0] == "game":
                low = [p.lower() for p in parts]
                if "audio" not in low:
                    skipped.append((rel, "game file outside audio/"))
                    continue
            kind, rm2000, dedicated, special = classify(parts, pack)
            if kind is None:
                skipped.append((rel, "unknown kind"))
                continue
            if kind == "se" and not with_se:
                continue
            dparts = parts[:-1]
            if dparts and FORMAT_DIR_RE.match(dparts[-1]):
                dparts = dparts[:-1]
            dir_key = "/".join(dparts)
            key = (dir_key.lower(), base.lower())
            occ = occ_map.get(key)
            if occ is None:
                occ = occ_map[key] = {"name": base, "dirKey": dir_key, "pack": pack[0], "packName": pack[1],
                                      "packKind": pack[2], "folder": folder, "kind": kind, "rm2000": rm2000,
                                      "dedicated": dedicated, "special": special, "files": {}}
            occ["files"].setdefault(ext, []).append(rel)
    occs = list(occ_map.values())
    for o in occs:
        o["fileList"] = []
        for ext in sorted(o["files"], key=lambda e: AUDIO_EXT[e]):
            o["fileList"] += sorted(o["files"][ext])
        if ".ogg" in o["files"]:
            o["primaryExt"] = ".ogg"
            # skip WAV when an ogg of the same name exists
            o["fileList"] = [f for f in o["fileList"] if not f.lower().endswith(".wav")]
        else:
            o["primaryExt"] = next(e for e in (".m4a", ".mp4", ".wav") if e in o["files"])
        o["primary"] = o["files"][o["primaryExt"]][0] if len(o["files"][o["primaryExt"]]) == 1 else \
            sorted(o["files"][o["primaryExt"]])[0]
        if o["primaryExt"] == ".ogg":
            o["name"] = os.path.splitext(os.path.basename(o["primary"]))[0]
    return root, occs, skipped


# --------------------------------------------------------------------------- dedupe

class DSU:
    def __init__(self, n):
        self.p = list(range(n))

    def find(self, a):
        while self.p[a] != a:
            self.p[a] = self.p[self.p[a]]
            a = self.p[a]
        return a

    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a != b:
            self.p[max(a, b)] = min(a, b)


def build_catalog(root, occs, results, log):
    oddities = []
    good = []
    for o in occs:
        r = results[o["primary"]]
        if r["error"]:
            oddities.append("unreadable: %s (%s)" % (o["primary"], r["error"]))
            continue
        o["info"] = r
        good.append(o)
    occs = good
    # FES bonus sound: decide bgm vs me
    for o in occs:
        if o["special"] == "fes-bonus":
            d = o["info"]["duration"] or 0
            o["kind"] = "me" if (d < FES_ME_MAX_SECONDS and not o["info"]["loop"]) else "bgm"
            prefix_kind = "me" if o["name"].lower().startswith("jingle") else "bgm"
            if prefix_kind != o["kind"]:
                oddities.append("FES bonus %s: file name says %s but duration %.1f s / loop %s says %s" % (
                    o["name"], prefix_kind, d, bool(o["info"]["loop"]), o["kind"]))
    n = len(occs)
    dsu = DSU(n)
    by_sha = {}
    by_name = {}
    for i, o in enumerate(occs):
        by_sha.setdefault(o["info"]["sha1"], []).append(i)
        by_name.setdefault(o["name"].lower(), []).append(i)
    for idx in by_sha.values():
        for j in idx[1:]:
            dsu.union(idx[0], j)
    for name, idx in by_name.items():
        for a in range(len(idx)):
            for b in range(a + 1, len(idx)):
                oa, ob = occs[idx[a]], occs[idx[b]]
                da, db = oa["info"]["duration"], ob["info"]["duration"]
                # AAC adds encoder priming/padding (m4a runs ~0.05-0.15 s longer than the ogg)
                tol = DUP_DURATION_TOL if oa["primaryExt"] == ob["primaryExt"] else DUP_DURATION_TOL_MIXED
                if da is not None and db is not None and abs(da - db) <= tol:
                    dsu.union(idx[a], idx[b])
    groups = {}
    for i in range(n):
        groups.setdefault(dsu.find(i), []).append(i)

    # same name, different audio
    for name, idx in sorted(by_name.items()):
        roots = sorted({dsu.find(i) for i in idx})
        if len(roots) > 1:
            desc = []
            for rt in roots:
                o = min((occs[i] for i in groups[rt]), key=occurrence_rank)
                packs = sorted({occs[i]["pack"] for i in groups[rt]})
                desc.append("%s %.2fs [%s]" % (o["pack"], o["info"]["duration"] or -1, ",".join(packs)))
            oddities.append("same name, different audio: %s -> %s" % (occs[idx[0]]["name"], " | ".join(desc)))

    tracks = []
    for rt, idx in groups.items():
        members = sorted((occs[i] for i in idx), key=occurrence_rank)
        owner = members[0]
        names = sorted({m["name"] for m in members})
        if len(names) > 1:
            oddities.append("identical audio, different names: %s" % ", ".join(names))
        kinds = sorted({m["kind"] for m in members})
        if len(kinds) > 1:
            oddities.append("identical audio, different kinds: %s %s" % (owner["name"], kinds))
        info = owner["info"]
        loop = info["loop"]
        if loop is None:  # a copy may carry loop tags the owner lacks
            for m in members[1:]:
                if m["info"]["loop"] and abs((m["info"]["duration"] or 0) - (info["duration"] or 0)) <= DUP_DURATION_TOL:
                    loop = m["info"]["loop"]
                    break
        also = sorted({m["pack"] for m in members} - {owner["pack"]})
        in_game = any(m["pack"] == "game" and "contraryquest-enhanced" not in m["dirKey"].lower()
                      for m in members)
        other_files = []
        for m in members[1:]:
            other_files.append(m["primary"])
        t = {
            "id": "%s/%s/%s" % (owner["pack"], owner["kind"], owner["name"].lower()),
            "name": owner["name"],
            "kind": owner["kind"],
            "pack": owner["pack"],
            "files": owner["fileList"],
            "duration": info["duration"],
            "sampleRate": info["sampleRate"],
            "channels": info["channels"],
            "loop": loop,
            "fileTags": info["fileTags"],
            "bytes": info["bytes"],
            "sha1": info["sha1"],
            "alsoIn": also,
            "inGame": in_game,
        }
        if owner["rm2000"]:
            t["rm2000"] = True
        aliases = [nm for nm in names if nm != owner["name"]]
        if aliases:
            t["aliases"] = aliases  # same audio shipped under other names (JA titles, copies)
        if other_files:
            t["otherFiles"] = sorted(other_files)
        if owner["primaryExt"] != ".ogg":
            oddities.append("no ogg: %s (%s)" % (owner["primary"], owner["primaryExt"]))
        t["_owner"] = owner
        t["_members"] = members
        tracks.append(t)

    clamped = sorted(t["id"] for t in tracks if t["loop"] and "taggedLength" in t["loop"])
    if clamped:
        oddities.append("loop tag runs past the file end, clamped (%d): %s" % (len(clamped), ", ".join(clamped)))
    for t in tracks:
        if t["_owner"]["info"].get("loopBad"):
            oddities.append("loop start past the file end, loop dropped: %s" % t["id"])

    # packs
    packs = {}
    for o in occs:
        p = packs.setdefault(o["pack"], {"id": o["pack"], "name": o["packName"], "kind": o["packKind"],
                                         "folders": set()})
        p["folders"].add(o["folder"])
    pack_ids = sorted(packs, key=lambda k: (PACK_ORDER_KIND.get(packs[k]["kind"], 9),
                                            0 if k == "rtp" else 1, k))
    pack_pos = {k: i for i, k in enumerate(pack_ids)}
    kind_pos = {"bgm": 0, "bgs": 1, "me": 2, "se": 3}
    tracks.sort(key=lambda t: (pack_pos[t["pack"]], kind_pos.get(t["kind"], 9), t["name"].lower(), t["sha1"]))

    # unique ids
    seen = {}
    for t in tracks:
        if t["id"] in seen:
            seen[t["id"]] += 1
            oddities.append("id clash, suffixed: %s" % t["id"])
            t["id"] = "%s~%d" % (t["id"], seen[t["id"]])
        else:
            seen[t["id"]] = 1

    pack_list = []
    for k in pack_ids:
        p = packs[k]
        folders = sorted(p["folders"], key=lambda f: (len(f), f))
        own = [t for t in tracks if t["pack"] == k]
        by_kind = {}
        for t in own:
            by_kind[t["kind"]] = by_kind.get(t["kind"], 0) + 1
        pack_list.append({
            "id": k, "name": p["name"], "kind": p["kind"], "folder": folders[0],
            "folders": folders, "tracks": len(own), "byKind": by_kind,
            "withLoop": sum(1 for t in own if t["loop"]),
            "alsoHolds": sum(1 for t in tracks if k in t["alsoIn"]),
        })
    return pack_list, tracks, oddities


def main(argv=None):
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser(description="Scan RPG Maker music into data/music-catalog.json")
    ap.add_argument("--root", default=DEFAULT_ROOT)
    ap.add_argument("--out", default=os.path.normpath(os.path.join(here, "..", "data")))
    ap.add_argument("--with-se", action="store_true", help="also include sound effects (se)")
    ap.add_argument("--workers", type=int, default=0)
    ap.add_argument("--quiet", action="store_true")
    args = ap.parse_args(argv)
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except (AttributeError, ValueError):
        pass

    def log(*a):
        if not args.quiet:
            print(*a)

    root, occs, skipped = scan(args.root, args.with_se, log)
    paths = sorted({o["primary"] for o in occs})
    log("Found %d music items (%d files to read) under %s" % (len(occs), len(paths), root))
    workers = args.workers or max(1, (os.cpu_count() or 2) - 1)
    results = {}
    full = [os.path.join(root, p.replace("/", os.sep)) for p in paths]
    with concurrent.futures.ProcessPoolExecutor(max_workers=workers) as ex:
        for rel, res in zip(paths, ex.map(analyse_file, full, chunksize=8)):
            results[rel] = res
    pack_list, tracks, oddities = build_catalog(root, occs, results, log)
    for rel, why in skipped:
        oddities.append("skipped %s (%s)" % (rel, why))

    out_tracks = [{k: v for k, v in t.items() if not k.startswith("_")} for t in tracks]
    catalog = {
        "version": 1,
        "generated": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "root": os.path.basename(root.rstrip("/" + os.sep)),
        "withSe": bool(args.with_se),
        "packs": pack_list,
        "tracks": out_tracks,
    }
    os.makedirs(args.out, exist_ok=True)
    jpath = os.path.join(args.out, "music-catalog.json")
    text = json.dumps(catalog, ensure_ascii=False, indent=1)
    with open(jpath, "w", encoding="utf-8", newline="\n") as f:
        f.write(text + "\n")
    # the page loads data/music-data.js, made by tools/music_build.py (catalogue + licences + analysis)

    # summary
    print()
    w = max([18] + [len(p["id"]) for p in pack_list])
    row = "%-" + str(w) + "s %6s %5s %5s %5s %5s %6s %8s"
    hdr = row % ("pack", "tracks", "bgm", "bgs", "me", "se", "loops", "alsoOnly")
    print(hdr)
    print("-" * len(hdr))
    for p in pack_list:
        bk = p["byKind"]
        print(row % (p["id"], p["tracks"], bk.get("bgm", 0), bk.get("bgs", 0), bk.get("me", 0), bk.get("se", 0),
                     p["withLoop"], p["alsoHolds"]))
    print("-" * len(hdr))
    tot = {k: sum(1 for t in tracks if t["kind"] == k) for k in ("bgm", "bgs", "me", "se")}
    print(row % ("TOTAL", len(tracks), tot["bgm"], tot["bgs"], tot["me"], tot["se"],
                 sum(1 for t in tracks if t["loop"]), ""))
    print("(alsoOnly = tracks this pack holds but that are listed under another pack, via alsoIn)")
    print("inGame: %d" % sum(1 for t in tracks if t["inGame"]))
    if oddities:
        print("\nNotes (%d):" % len(oddities))
        for o in oddities:
            print("  - " + o)
    print("\nWrote %s\nWrote %s" % (jpath, jspath))
    return 0


if __name__ == "__main__":
    sys.exit(main())
