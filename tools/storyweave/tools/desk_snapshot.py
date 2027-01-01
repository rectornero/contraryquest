"""Turn a read of the Guild Master's Desk (db_query exports, one JSON object per line) into data/desk-snapshot.js
for the Weaver's Desk tab. Run by a Claude session when Nero asks to sync the desk:
    python3 tools/desk_snapshot.py decisions.txt requests.txt reviews.txt notices.txt
Only the fields the Desk tab shows are kept. Nothing here calls the network."""
import json, sys, datetime, pathlib

KEEP = {
    "decisions": ["subject", "topic", "office", "question", "context", "options", "recommended", "reason", "heldNote", "createdAt", "reserve"],
    "requests": ["title", "office", "why", "summary", "items", "createdAt", "priority"],
    "reviews": ["title", "office", "kind", "summary", "link", "createdAt"],
    "notices": ["title", "office", "gist", "brief", "body", "ask", "link", "createdAt", "audience"],
}

def read(path):
    out = []
    for line in open(path, encoding="utf-8"):
        i = line.find("{")
        if i < 0:
            continue
        try:
            d = json.loads(line[i:])
        except ValueError:
            continue
        out.append(d)
    return out

def main(paths):
    snap = {"at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "desk": "https://claude.ai/artifact/9FU3SYQHJCqDLxBSgBHQpY"}
    for p in paths:
        kind = pathlib.Path(p).stem.split("-")[0]
        if kind not in KEEP:
            continue
        rows = []
        for d in read(p):
            data = d.get("data") or {}
            if kind == "notices" and data.get("audience") == "claude":
                continue
            rows.append(dict({"id": d.get("id")}, **{k: data[k] for k in KEEP[kind] if k in data}))
        rows.sort(key=lambda r: r.get("createdAt") or "", reverse=True)
        snap[kind] = rows
    out = pathlib.Path(__file__).resolve().parent.parent / "data" / "desk-snapshot.js"
    out.write_text("/* The Guild Master's Desk as it was at " + snap["at"] + " (read by a Claude session; the live desk is " + snap["desk"] + "). */\nwindow.SW_DESK = " + json.dumps(snap, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print("wrote", out, {k: len(v) for k, v in snap.items() if isinstance(v, list)})

if __name__ == "__main__":
    main(sys.argv[1:])
