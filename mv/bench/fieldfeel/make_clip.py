#!/usr/bin/env python3
"""Turn the bench recording into a clip with its sound: mixes the logged sound effects (sounds.json from
`node run.js ... clip`) onto the silent browser video and scales it 2x with hard pixels.

Usage: python3 make_clip.py <clip dir> <game dir> <out.mp4> [skip seconds]
"""
import glob, json, os, subprocess, sys, tempfile, wave
import numpy as np

clip_dir, game_dir, out = sys.argv[1:4]
skip = float(sys.argv[4]) if len(sys.argv) > 4 else 1.2
SR = 44100
video = glob.glob(os.path.join(clip_dir, "*.webm"))[0]
log = json.load(open(os.path.join(clip_dir, "sounds.json")))
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video],
                           capture_output=True, text=True).stdout.strip())


def decode(name):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", os.path.join(game_dir, "audio", "se", name + ".ogg"),
                          "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


cache, track = {}, np.zeros(int(SR * (dur + 1)), dtype=np.float32)
for s in log["se"]:
    if s["name"] not in cache:
        cache[s["name"]] = decode(s["name"])
    src = cache[s["name"]]
    rate = s.get("pitch", 100) / 100.0
    snd = np.interp(np.arange(0, len(src) - 1, rate), np.arange(len(src)), src) * (s.get("volume", 90) / 100.0)
    at = int((s["t"] - log["t0"]) / 1000.0 * SR)
    end = min(len(track), at + len(snd))
    if 0 <= at < len(track):
        track[at:end] += snd[: end - at]
track = np.clip(track * 1.6, -1, 1)
with tempfile.TemporaryDirectory() as tmp:
    wav = os.path.join(tmp, "track.wav")
    with wave.open(wav, "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((track * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(skip), "-i", video, "-ss", str(skip), "-i", wav,
                    "-vf", "scale=1920:1080:flags=neighbor,fps=30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
                    "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", out], check=True)
print(out, round(dur - skip, 1), "s,", len(log["se"]), "sounds")
