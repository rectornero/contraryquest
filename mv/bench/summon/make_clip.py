#!/usr/bin/env python3
"""Turn a bench's recorded walk-through into an mp4 with its sounds.

Usage: python3 make_clip.py <clip dir from run.js / run_real.js clip> <game dir> <out.mp4>
The sounds come from the bench's own log (name, pitch, time), placed on the video's clock. When the log says how
many game frames ran (run_real.js does), a slow headless run is sped back up to the game's real 60 frames a second.
"""
import glob, json, os, subprocess, sys

clip, game, out = sys.argv[1], sys.argv[2], sys.argv[3]
video = sorted(glob.glob(os.path.join(clip, "*.webm")))[0]
L = json.load(open(os.path.join(clip, "sounds.json")))
k = 1.0
if "f1" in L:
    fps = (L["f1"] - L["f0"]) / ((L["t1"] - L["tStart"]) / 1000.0)
    k = min(1.0, fps / 60.0)
    print("game ran at %.1f fps: video x%.2f" % (fps, 1 / k))
inputs, filters, labels = ["-i", video], [], []
for s in L["sounds"]:
    f = os.path.join(game, "audio", "se", s["name"] + ".ogg")
    if not os.path.exists(f):
        continue
    inputs += ["-i", f]
    i = len(labels) + 1
    d = max(0, int((s["t"] - L["t0"]) * k))
    rate = max(0.5, min(1.5, (s.get("pitch") or 100) / 100.0))
    filters.append("[%d:a]asetrate=%d,aresample=44100,adelay=%d|%d,volume=0.7[a%d]" % (i, int(44100 * rate), d, d, i))
    labels.append("[a%d]" % i)
filters.insert(0, "[0:v]setpts=PTS*%.4f,scale=1920:1080:flags=neighbor,fps=30[v]" % k)
cmd = ["ffmpeg", "-y", "-loglevel", "error"] + inputs
if labels:
    filters.append("".join(labels) + "amix=inputs=%d:normalize=0,alimiter=limit=0.9[aout]" % len(labels))
    cmd += ["-filter_complex", ";".join(filters), "-map", "[v]", "-map", "[aout]", "-c:a", "aac", "-b:a", "128k"]
else:
    cmd += ["-filter_complex", filters[0], "-map", "[v]"]
cmd += ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "22", "-preset", "veryfast", "-movflags", "+faststart", "-shortest", out]
subprocess.run(cmd, check=True)
print(out)
