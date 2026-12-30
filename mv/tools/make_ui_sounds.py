#!/usr/bin/env python3
"""Our own small UI sounds for CQ_MapBattle (soft wooden/bell blips, no stock RPG Maker sounds).
Writes mv/assets/se/CQMB_ui_*.wav; convert with ffmpeg to .ogg and .m4a."""
import math, os, struct, wave, random
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "se")
SR = 44100

def tone(parts, length):
    n = int(SR * length)
    buf = [0.0] * n
    for (f0, f1, start, dur, vol, kind) in parts:
        s0 = int(start * SR)
        for i in range(int(dur * SR)):
            t = i / SR
            k = i / (dur * SR)
            f = f0 + (f1 - f0) * k
            env = min(1, t / 0.004) * math.exp(-t * (18 if kind == "tick" else 9))
            ph = 2 * math.pi * f * t
            v = math.sin(ph) + (0.35 * math.sin(2 * ph) if kind == "bell" else 0.2 * math.sin(3 * ph))
            if s0 + i < n:
                buf[s0 + i] += v * env * vol
    return buf

def save(name, buf):
    peak = max(1e-9, max(abs(x) for x in buf))
    path = os.path.join(OUT, name + ".wav")
    with wave.open(path, "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(x / peak * 0.7 * 32767)) for x in buf))
    print(path)

save("CQMB_ui_move", tone([(1320, 1250, 0, 0.06, 1, "tick")], 0.08))
save("CQMB_ui_ok", tone([(880, 880, 0, 0.12, 1, "bell"), (1320, 1320, 0.05, 0.16, 0.8, "bell")], 0.24))
save("CQMB_ui_back", tone([(990, 740, 0, 0.12, 1, "tick")], 0.14))
save("CQMB_ui_no", tone([(220, 200, 0, 0.09, 1, "tick"), (210, 190, 0.1, 0.09, 1, "tick")], 0.22))
