"""Zip the monster-db code for the hand-off (no catalog output, no generated dev page, no pack art).
    python tools/package.py
"""
import os, shutil, zipfile

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# the StoryWeave copy of the motion math must be the plugin file itself
shutil.copyfile(os.path.join(root, "mv", "CQ_MonsterMotion.js"), os.path.join(root, "..", "storyweave", "js", "mod-monsters-motion.js"))
skip_dirs = {"catalog", "dist", "__pycache__", "gametest", "captures"}
skip_files = {os.path.join("dev", "index.html"), os.path.join("tools", "_inspect.py")}
os.makedirs(os.path.join(root, "dist"), exist_ok=True)
out = os.path.join(root, "dist", "monster-db-2026-12-31.zip")
n = 0
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in skip_dirs]
        for f in files:
            p = os.path.join(d, f)
            rel = os.path.relpath(p, root)
            if rel in skip_files or f.lower().endswith((".png", ".jpg", ".psd")):
                continue
            z.write(p, "monster-db/" + rel.replace("\\", "/"))
            n += 1
print(out, n, "files")
