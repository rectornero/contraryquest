#!/usr/bin/env python3
"""Our own footstep and bump sounds for CQ_FieldFeel (made from noise and sine waves, no samples,
no stock RPG Maker sounds). Three takes per floor so steps never sound like a loop.

Usage: python3 mv/tools/make_step_sounds.py      (writes mv/assets/se/CQFF_*.ogg and .m4a; needs ffmpeg)
"""
import os, subprocess, tempfile, wave
import numpy as np

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "se")
SR = 44100


def t(length):
    return np.arange(int(SR * length)) / SR


def env(x, attack, decay):
    return np.minimum(1, x / max(attack, 1e-4)) * np.exp(-x / decay)


def band(sig, lo, hi):
    """Crude band-pass in the frequency domain (fine for short one-shots)."""
    f = np.fft.rfft(sig)
    freqs = np.fft.rfftfreq(len(sig), 1 / SR)
    soft = np.clip((freqs - lo) / (lo * 0.5 + 1), 0, 1) * np.clip((hi - freqs) / (hi * 0.5 + 1), 0, 1)
    return np.fft.irfft(f * soft, len(sig))


def noise(rng, n):
    return rng.standard_normal(n)


def grass(rng):
    x = t(0.16)
    s = band(noise(rng, len(x)), 1800, 7000) * env(x, 0.006, 0.035)
    late = np.roll(band(noise(rng, len(x)), 2500, 8000) * env(x, 0.004, 0.02), int(SR * rng.uniform(0.03, 0.05)))
    return s + 0.6 * late


def dirt(rng):
    x = t(0.16)
    thump = np.sin(2 * np.pi * (95 + rng.uniform(-10, 10)) * x) * env(x, 0.003, 0.03)
    grit = band(noise(rng, len(x)), 300, 1600) * env(x, 0.004, 0.04)
    return 0.8 * thump + 0.7 * grit


def stone(rng):
    x = t(0.14)
    click = band(noise(rng, len(x)), 1500, 6000) * env(x, 0.001, 0.012)
    ring = np.sin(2 * np.pi * (1050 + rng.uniform(-80, 80)) * x) * env(x, 0.001, 0.025) * 0.25
    heel = np.sin(2 * np.pi * 160 * x) * env(x, 0.002, 0.018) * 0.5
    return click + ring + heel


def wood(rng):
    x = t(0.2)
    f0 = 185 + rng.uniform(-15, 15)
    knock = (np.sin(2 * np.pi * f0 * x) + 0.45 * np.sin(2 * np.pi * f0 * 2.3 * x)) * env(x, 0.002, 0.045)
    click = band(noise(rng, len(x)), 1200, 4000) * env(x, 0.001, 0.008) * 0.6
    return knock + click


def water(rng):
    x = t(0.24)
    n = noise(rng, len(x))
    lo = band(n, 500, 1600) * env(x, 0.004, 0.05)
    hi = band(n, 1800, 5000) * env(np.maximum(x - 0.03, 0), 0.01, 0.05) * (x > 0.03)
    f = 520 + 900 * x / x[-1]
    blip = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(np.maximum(x - 0.05, 0), 0.005, 0.03) * (x > 0.05) * 0.35
    return lo + 0.8 * hi + blip


def bump(rng):
    x = t(0.2)
    f = 120 - 50 * x / x[-1]
    thud = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(x, 0.004, 0.05)
    cloth = band(noise(rng, len(x)), 200, 900) * env(x, 0.005, 0.03) * 0.5
    return thud + cloth


def save(name, sig, peak=0.6):
    sig = sig / max(1e-9, np.max(np.abs(sig))) * peak
    fade = min(len(sig), int(SR * 0.01))
    sig[-fade:] *= np.linspace(1, 0, fade)
    pcm = (sig * 32767).astype("<i2")
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, name + ".wav")
        with wave.open(wav, "w") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
        for ext, codec in (("ogg", ["-c:a", "libvorbis", "-q:a", "4"]), ("m4a", ["-c:a", "aac", "-b:a", "96k"])):
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav] + codec + [os.path.join(OUT, name + "." + ext)], check=True)
    print(name)


os.makedirs(OUT, exist_ok=True)
for floor, fn, peak in (("grass", grass, 0.5), ("dirt", dirt, 0.6), ("stone", stone, 0.55), ("wood", wood, 0.6), ("water", water, 0.55)):
    for k in range(3):
        save("CQFF_step_%s_%d" % (floor, k + 1), fn(np.random.default_rng(100 * k + len(floor))), peak)
save("CQFF_bump", bump(np.random.default_rng(7)), 0.7)
