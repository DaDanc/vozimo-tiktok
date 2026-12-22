"""Glazba i zvono za format „Dan u autoškoli“ – potpuno sintetizirano (CC0). python scripts/dan-zvuk.py  (treba numpy i ffmpeg)"""
import subprocess, wave
import numpy as np
SR = 44100
rng = np.random.default_rng(7)
def save(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1 if x.ndim == 1 else 2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32000).astype("<i2").tobytes())
def f(m): return 440 * 2 ** ((m - 69) / 12)
def pluck(m, dur=1.1, bright=0.5):
    n = int(SR * dur); t = np.arange(n) / SR; y = np.zeros(n)
    for k in range(1, 9):
        y += np.sin(2 * np.pi * f(m) * k * t * (1 + 0.0002 * k * k)) * bright ** (k - 1) * np.exp(-t * (3.2 + 1.7 * k))
    return y * np.minimum(1, t / 0.003)
def bass(m, dur):
    t = np.arange(int(SR * dur)) / SR
    return (np.sin(2 * np.pi * f(m) * t) + 0.25 * np.sin(4 * np.pi * f(m) * t)) * np.exp(-t * 3) * np.minimum(1, t / 0.006)
def kick():
    t = np.arange(int(SR * .22)) / SR
    return np.sin(2 * np.pi * (48 * t + 70 * (1 - np.exp(-t * 28)) / 28)) * np.exp(-t * 15)
def noise(d, k):
    t = np.arange(int(SR * d)) / SR; x = rng.standard_normal(t.size)
    return np.diff(x, prepend=0) * np.exp(-t * k)
BPM = 112; B = 60 / BPM; BARS = 28
L = np.zeros(int(SR * (BARS * 4 * B + 2))); R = L.copy()
def put(y, at, g, pan=0.0):
    i = int(at * SR); e = min(L.size, i + y.size)
    L[i:e] += y[: e - i] * g * (1 - pan) ; R[i:e] += y[: e - i] * g * (1 + pan)
CH = [(48, (60, 64, 67, 72)), (43, (59, 62, 67, 71)), (45, (60, 64, 69, 72)), (41, (60, 65, 69, 72))]
MEL = [[(0, 76), (1.5, 79), (2.5, 76)], [(0, 74), (1.5, 71), (3, 74)], [(0, 72), (1.5, 76), (2.5, 72)], [(0, 69), (1, 72), (2, 74), (3, 72)]]
for b in range(BARS):
    root, ch = CH[b % 4]; t0 = b * 4 * B
    for i, n in enumerate([0, 2, 1, 3, 2, 1, 3, 2]):
        put(pluck(ch[n]), t0 + (i * .5 + (0.04 if i % 2 else 0)) * B, 0.17, -0.25)
    put(bass(root, 1.0), t0, 0.3); put(bass(root + 7, .7), t0 + 2.5 * B, 0.2)
    if b >= 2:
        for q in range(4):
            if q % 2 == 0: put(kick(), t0 + q * B, 0.42)
            else: put(noise(.09, 45), t0 + q * B, 0.09)
        for q in range(8): put(noise(.04, 110), t0 + (q * .5 + (.04 if q % 2 else 0)) * B, 0.03 if q % 2 else 0.018, 0.3)
    if b % 8 >= 4 or b >= 20:
        for at, m in MEL[b % 4]: put(pluck(m + 12, 1.2, .3), t0 + at * B, 0.12, 0.3)
x = np.stack([L, R], 1); x = np.tanh(x * 1.1); x *= 0.85 / np.abs(x).max()
save("/tmp/dan.wav", x)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/dan.wav", "-b:a", "160k", "public/sfx/dan-muzika.mp3"], check=True)
t = np.arange(int(SR * .55)) / SR
z = sum(np.sign(np.sin(2 * np.pi * h * t)) * .12 + np.sin(2 * np.pi * h * t) * .4 for h in (1318, 1568)) * (np.sin(2 * np.pi * 11 * t) > -0.2) * np.minimum(1, (0.55 - t) / .05)
z = np.convolve(z, np.ones(9) / 9, "same"); save("public/sfx/dan-zvono.wav", z * .5)
