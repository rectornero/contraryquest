"""Embed Claude's drafts into js/sw-drafts.js, because a page opened from disk can't fetch files.
data/claude-drafts/<episode>.txt   -> a whole episode in the Write format ("Load Claude's draft" in Write)
data/claude-drafts/rolewrite/*.txt -> Rolewrite takes ("#! scene:" ties a take to a scene; dashed cards in Write)
Usage: python3 tools/build_drafts.py"""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / "data" / "claude-drafts"
out = root / "js" / "sw-drafts.js"
KEYS = {"prologue": "P"}  # file name -> Write episode key
episodes = {}
for p in sorted(src.glob("*.txt")):
    text = p.read_text(encoding="utf-8")
    scenes = sum(1 for l in text.splitlines() if l.startswith("SCENE:"))
    episodes[KEYS.get(p.stem, p.stem)] = {"file": p.name, "scenes": scenes, "text": text}
takes = []
for p in sorted((src / "rolewrite").glob("*.txt")):
    text = p.read_text(encoding="utf-8")
    group = next((l.split(":", 1)[1].strip() for l in text.splitlines() if l.startswith("#! group:")), "Claude drafts")
    takes.append({"file": p.name, "group": group, "text": text})
out.write_text("/* RPG Weaver · Claude's drafts (never canon until Nero takes them). Made by tools/build_drafts.py from data/claude-drafts/. */\n"
               "(function (root) { const SW = root.SW = root.SW || {}; SW.drafts = " + json.dumps({"episodes": episodes, "takes": takes}, ensure_ascii=False, indent=0)
               + "; })(typeof window !== \"undefined\" ? window : globalThis);\n", encoding="utf-8")
print(len(episodes), "episodes,", len(takes), "takes ->", out)
