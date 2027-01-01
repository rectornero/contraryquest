#!/usr/bin/env python3
"""Our own sounds for CQ_Summon (sine waves and noise, no samples, no stock RPG Maker sounds, no brass).

  CQSM_offer  soft rising glass chime as the Terasparks leave the party
  CQSM_hum    the crystals humming while the sparks dance
  CQSM_beam   a bright swell as the beam drops into the floor
  CQSM_open   a small bell pop when a portal opens (the plugin changes its pitch by tier)
  CQSM_rare   a wider shimmer for 5 and 6 star portals

Usage: python3 mv/tools/make_summon_sounds.py      (writes mv/assets/se/CQSM_*.ogg and .m4a; needs ffmpeg)
"""
import os, subprocess, tempfile, wave
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "se")
SR = 44100
rng = np.random.default_rng(11)


def t(length):
    return np.arange(int(SR * length)) / SR


def env(x, attack, decay):
    return np.minimum(1, x / max(attack, 1e-4)) * np.exp(-x / decay)


def bell(x, f, decay, amp=1.0):
    # a soft glassy partial set (no brass: odd, slightly stretched partials, quick upper decay)
    s = np.sin(2 * np.pi * f * x) + 0.35 * np.sin(2 * np.pi * f * 2.76 * x) * np.exp(-x / (decay * 0.4)) \
        + 0.15 * np.sin(2 * np.pi * f * 5.4 * x) * np.exp(-x / (decay * 0.2))
    return amp * s * env(x, 0.004, decay)


def place(buf, sig, at):
    i = int(SR * at)
    buf[i:i + len(sig)] += sig[:max(0, len(buf) - i)]


def offer():
    x = t(1.3); out = np.zeros(len(x))
    for k, f in enumerate([659.3, 784.0, 987.8, 1318.5]):
        place(out, bell(t(1.0), f, 0.35, 0.5), k * 0.09)
    return out


def hum():
    x = t(2.0)
    f = 220 * (1 + 0.15 * x / 2)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)
    s += 0.25 * np.sin(2 * np.pi * np.cumsum(f * 2.01) / SR)
    trem = 0.8 + 0.2 * np.sin(2 * np.pi * 6 * x)
    return 0.35 * s * trem * np.minimum(1, x / 0.5) * np.minimum(1, (2.0 - x) / 0.6)


def beam():
    x = t(1.4)
    n = rng.standard_normal(len(x))
    f = np.fft.rfft(n); fr = np.fft.rfftfreq(len(n), 1 / SR)
    air = np.fft.irfft(f * np.exp(-((fr - 3000) / 2500) ** 2), len(n))
    air = air / (np.abs(air).max() + 1e-9) * np.minimum(1, x / 0.25) * np.exp(-np.maximum(0, x - 0.25) / 0.35)
    tone = 0
    for f0 in [523.3, 659.3, 784.0, 1046.5]:
        tone = tone + bell(x, f0, 0.6, 0.25)
    return 0.55 * air + tone


def pop():
    x = t(0.7)
    return bell(x, 880, 0.22, 0.8) + 0.3 * bell(x, 1760, 0.08)


def rare():
    x = t(2.2); out = np.zeros(len(x))
    for k, f in enumerate([523.3, 659.3, 784.0, 1046.5, 1318.5, 1568.0, 2093.0]):
        place(out, bell(t(1.6), f, 0.7, 0.35), k * 0.07)
    return out


def write(name, sig):
    sig = sig / (np.abs(sig).max() + 1e-9) * 0.8
    fade = min(len(sig), int(SR * 0.02))
    sig[-fade:] *= np.linspace(1, 0, fade)
    pcm = (sig * 32767).astype(np.int16)
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, name + ".wav")
        with wave.open(w, "wb") as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-c:a", "libvorbis", "-q:a", "5",
                        os.path.join(OUT, name + ".ogg")], check=True)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", w, "-c:a", "aac", "-b:a", "128k",
                        os.path.join(OUT, name + ".m4a")], check=True)


if __name__ == "__main__":
    for name, fn in [("CQSM_offer", offer), ("CQSM_hum", hum), ("CQSM_beam", beam), ("CQSM_open", pop), ("CQSM_rare", rare)]:
        write(name, fn())
    print("wrote", sorted(f for f in os.listdir(OUT) if f.startswith("CQSM_")))
