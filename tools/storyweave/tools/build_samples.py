"""Embed proposals (Rolewrite scenes) into js/sw-samples.js, because a page opened from disk can't fetch files.
Usage: python3 tools/build_samples.py <folder> [<folder> ...]   (folders listed first come first in the app)
A scene's "#! group:" line names its group in the Proposals list; scenes without one get the folder's name."""
import json, pathlib, sys
out = pathlib.Path(__file__).resolve().parent.parent / "js" / "sw-samples.js"
scenes = []
for arg in sys.argv[1:]:
    src = pathlib.Path(arg)
    for p in sorted(src.glob("*.txt")):
        text = p.read_text(encoding="utf-8")
        group = next((l.split(":", 1)[1].strip() for l in text.splitlines() if l.startswith("#! group:")), src.parent.name)
        scenes.append({"file": p.name, "group": group, "text": text})
out.write_text("/* Artache StoryWeave · test proposals (Office drafts, never canon). Made by tools/build_samples.py. */\n"
               "(function (root) { const SW = root.SW = root.SW || {}; SW.samples = " + json.dumps(scenes, ensure_ascii=False, indent=0) + "; })(typeof window !== \"undefined\" ? window : globalThis);\n", encoding="utf-8")
print(len(scenes), "scenes ->", out)
