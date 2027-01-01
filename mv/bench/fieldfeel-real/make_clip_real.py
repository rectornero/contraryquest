#!/usr/bin/env python3
"""Turn the frame-by-frame capture of the real game (run_real.js clip) into a clip with its sound.

run_real.js steps the game one 1/60 s frame at a time and saves every 2nd frame (frames/00000.jpg ...),
so the pictures are at true speed. Real_Boot.js logs every sound effect and music change by game frame;
here they are mixed at (frame - G0) / 60 seconds. Music is turned down so the footsteps can be heard.

Usage: python3 make_clip_real.py <clip dir> <game dir> <out.mp4>
"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np

clip_dir, game_dir, out = sys.argv[1:4]
SR, OUT_FPS = 44100, 30
tl = json.load(open(os.path.join(clip_dir, "timeline.json")))
G0, G1 = tl["G0"], tl["G1"]
n_out = tl["shots"]

with tempfile.TemporaryDirectory() as tmp:
    # sound: effects by game frame, music from where it starts (turned down so the steps can be heard)
    dur = n_out / OUT_FPS
    track = np.zeros(int(SR * (dur + 2)), dtype=np.float32)
    cache = {}

    def decode(kind, name):
        key = kind + "/" + name
        if key not in cache:
            f = os.path.join(game_dir, "audio", kind, name + ".ogg")
            raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
                                 capture_output=True).stdout if os.path.exists(f) else b""
            cache[key] = np.frombuffer(raw, dtype=np.float32)
        return cache[key]

    for s in tl["se"]:
        if s["f"] < G0 or s["f"] > G1:
            continue
        src = decode("se", s["name"])
        if not len(src):
            continue
        rate = s.get("pitch", 100) / 100.0
        snd = np.interp(np.arange(0, len(src) - 1, rate), np.arange(len(src)), src) * (s.get("volume", 90) / 100.0)
        at = int((s["f"] - G0) / 60.0 * SR)
        end = min(len(track), at + len(snd))
        track[at:end] += snd[: end - at]
    music = np.zeros_like(track)
    bgms = [b for b in tl["bgm"] if b["name"]]
    for i, b in enumerate(bgms):
        start = max(0, int((b["f"] - G0) / 60.0 * SR))
        stop = int((bgms[i + 1]["f"] - G0) / 60.0 * SR) if i + 1 < len(bgms) else len(music)
        if stop <= 0:
            continue
        src = decode("bgm", b["name"])
        if not len(src):
            continue
        reps = int(np.ceil((stop - start) / len(src))) + 1
        seg = np.tile(src, reps)[: stop - start] * (b.get("volume", 90) / 100.0) * 0.28
        fade = min(len(seg), SR // 2)
        seg[:fade] *= np.linspace(0, 1, fade)
        music[start:stop] += seg
    track = np.clip(track * 1.5 + music, -1, 1)
    wav = os.path.join(tmp, "track.wav")
    with wave.open(wav, "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((track[: int(SR * dur)] * 32767).astype("<i2").tobytes())

    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(OUT_FPS), "-i", os.path.join(clip_dir, "frames", "%05d.jpg"),
                    "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "medium",
                    "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out], check=True)
print(out, round(dur, 1), "s,", sum(1 for x in tl["se"] if G0 <= x["f"] <= G1), "sounds")
