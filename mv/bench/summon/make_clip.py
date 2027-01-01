#!/usr/bin/env python3
"""Turn the bench's recorded walk-through into an mp4 with its sounds.

Usage: python3 make_clip.py <clip dir from run.js clip> <game dir> <out.mp4>
The sounds come from the bench's own log (name, pitch, time), placed on the video's clock.
"""
import glob, json, os, subprocess, sys

clip, game, out = sys.argv[1], sys.argv[2], sys.argv[3]
video = sorted(glob.glob(os.path.join(clip, "*.webm")))[0]
log = json.load(open(os.path.join(clip, "sounds.json")))
t0, sounds = log["t0"], log["sounds"]
inputs, filters, labels = ["-i", video], [], []
for i, s in enumerate(sounds):
    f = os.path.join(game, "audio", "se", s["name"] + ".ogg")
    if not os.path.exists(f):
        continue
    inputs += ["-i", f]
    k = len(labels) + 1
    delay = max(0, int(s["t"] - t0))
    rate = max(0.5, min(1.5, (s.get("pitch") or 100) / 100.0))
    filters.append("[%d:a]asetrate=%d,aresample=44100,adelay=%d|%d,volume=0.7[a%d]" % (k, int(44100 * rate), delay, delay, k))
    labels.append("[a%d]" % k)
cmd = ["ffmpeg", "-y", "-loglevel", "error"] + inputs
if labels:
    filters.append("".join(labels) + "amix=inputs=%d:normalize=0,alimiter=limit=0.9[aout]" % len(labels))
    cmd += ["-filter_complex", ";".join(filters), "-map", "0:v", "-map", "[aout]", "-c:a", "aac", "-b:a", "128k"]
cmd += ["-vf", "scale=1920:1080:flags=neighbor", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "veryfast",
        "-movflags", "+faststart", "-shortest", out] if not labels else \
       ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "veryfast", "-movflags", "+faststart", out]
subprocess.run(cmd, check=True)
print("clip:", out)
