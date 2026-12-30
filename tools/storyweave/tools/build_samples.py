"""Embed the test proposals (Rolewrite scenes) into js/sw-samples.js, because a page opened from disk can't fetch files.
Usage: python3 tools/build_samples.py <folder with *.txt scenes>"""
import json, pathlib, sys
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(__file__).resolve().parent.parent / "js" / "sw-samples.js"
scenes = [{"file": p.name, "text": p.read_text(encoding="utf-8")} for p in sorted(src.glob("*.txt"))]
out.write_text("/* Artache StoryWeave · test proposals: the 21 Dec Rolewrite drafts (Office drafts, not canon). Made by tools/build_samples.py. */\n"
               "(function (root) { const SW = root.SW = root.SW || {}; SW.samples = " + json.dumps(scenes, ensure_ascii=False, indent=0) + "; })(typeof window !== \"undefined\" ? window : globalThis);\n", encoding="utf-8")
print(len(scenes), "scenes ->", out)
