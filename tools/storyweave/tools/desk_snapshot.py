"""Leave a copy of the Dex (and what is left on the old Guild Master's Desk) in data/desk-snapshot.js for the Weaver's
Desk tab. Run by a Claude session when Nero asks to sync the desk. Inputs are db_list / db_query exports (one JSON
object per line):
    python3 tools/desk_snapshot.py --dex dex-decisions.txt dex-reviews.txt
        keeps the open Dex decisions and the waiting Returns; the old desk part of the current snapshot stays as it is
    python3 tools/desk_snapshot.py --old decisions.txt requests.txt reviews.txt notices.txt
        refreshes the old Guild Master's Desk part (file names start with the collection name)
Only the fields the Desk tab shows are kept. Nothing here calls the network."""
import json, sys, datetime, pathlib, re

OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "desk-snapshot.js"
DEX = "https://claude.ai/artifact/BK7x5xMzXDW3hRE9GDGofi"
OLD = "https://claude.ai/artifact/9FU3SYQHJCqDLxBSgBHQpY"
KEEP_OLD = {
    "decisions": ["subject", "topic", "office", "question", "context", "options", "recommended", "reason", "heldNote", "createdAt", "reserve"],
    "requests": ["title", "office", "why", "summary", "items", "createdAt", "priority"],
    "reviews": ["title", "office", "kind", "summary", "link", "createdAt"],
    "notices": ["title", "office", "gist", "brief", "body", "ask", "link", "createdAt", "audience"],
}
KEEP_DEX = ["num", "topic", "office", "question", "context", "options", "recommended", "reason", "source", "batch", "link", "linkLabel", "createdAt"]
KEEP_RET = ["num", "kind", "title", "summary", "start", "ends", "minutes", "checks", "link", "source", "createdAt"]

def read(path):
    out = []
    for line in open(path, encoding="utf-8"):
        i = line.find("{")
        if i < 0:
            continue
        try:
            out.append(json.loads(line[i:]))
        except ValueError:
            pass
    return out

def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")

def current():
    if not OUT.exists():
        return {}
    t = OUT.read_text(encoding="utf-8")
    m = re.search(r"window\.SW_DESK = (\{.*\});\s*$", t, re.S)
    return json.loads(m.group(1)) if m else {}

def main(args):
    snap = current()
    if snap.get("decisions") is not None and "old" not in snap and snap.get("desk") == OLD:  # a snapshot from before 1 Jan: it is all old desk
        snap = {"old": snap}
    if args and args[0] == "--dex":
        dec = [d for d in read(args[1]) if (d.get("data") or {}).get("status") == "open"]
        snap["decisions"] = sorted([dict({"id": d["id"]}, **{k: d["data"][k] for k in KEEP_DEX if k in d["data"]}) for d in dec], key=lambda r: r.get("num", 0))
        ret = [d for d in read(args[2]) if (d.get("data") or {}).get("status", "waiting") == "waiting"] if len(args) > 2 else []
        snap["returns"] = sorted([dict({"id": d["id"]}, **{k: d["data"][k] for k in KEEP_RET if k in d["data"]}) for d in ret], key=lambda r: r.get("num", 0))
        snap["at"], snap["source"], snap["dex"] = now(), "dex", DEX
    elif args and args[0] == "--old":
        old = {"at": now(), "desk": OLD}
        for p in args[1:]:
            kind = pathlib.Path(p).stem.split("-")[0]
            if kind not in KEEP_OLD:
                continue
            rows = [dict({"id": d.get("id")}, **{k: (d.get("data") or {})[k] for k in KEEP_OLD[kind] if k in (d.get("data") or {})})
                    for d in read(p) if not (kind == "notices" and (d.get("data") or {}).get("audience") == "claude")]
            old[kind] = sorted(rows, key=lambda r: r.get("createdAt") or "", reverse=True)
        snap["old"] = old
    else:
        sys.exit(__doc__)
    OUT.write_text("/* The Dex · Contrary Quest as it was at " + str(snap.get("at")) + " (read by a Claude session; live: " + DEX + "),\n"
                   "   plus what is left on the old Guild Master's Desk (" + OLD + "). */\nwindow.SW_DESK = "
                   + json.dumps(snap, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print("wrote", OUT, {"decisions": len(snap.get("decisions", [])), "returns": len(snap.get("returns", [])),
                         "old": {k: len(v) for k, v in (snap.get("old") or {}).items() if isinstance(v, list)}})

if __name__ == "__main__":
    main(sys.argv[1:])
