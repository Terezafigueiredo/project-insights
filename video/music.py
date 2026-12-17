"""Trilha instrumental original, sintetizada do zero com NumPy (sem amostras de terceiros).

Por ser gerada por este script, não depende de licença de terceiros e pode ser publicada.
Estrutura (100 bpm): pad suave → arpejo (6 s) → baixo (13 s) → batida leve (21–50 s) → final (57–60 s).
Uso: python video/music.py   ->  video/build/trilha.wav
"""
import wave
from pathlib import Path

import numpy as np

SR, DUR, BPM = 48000, 60.0, 100
BEAT = 60 / BPM
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(7)
out = np.zeros((N, 2))

midi = lambda m: 440 * 2 ** ((m - 69) / 12)
# Am9 · Fmaj9 · C(add9) · G6/sus — uma progressão por compasso (4 tempos)
CHORDS = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [48, 55, 60, 62, 64], [55, 59, 62, 64, 69]]
BAR = 4 * BEAT


def env(n, a, r):
    e = np.ones(n)
    ai, ri = int(a * SR), int(r * SR)
    e[:ai] = np.linspace(0, 1, ai)
    e[-ri:] *= np.linspace(1, 0, ri)
    return e


def add(sig, start, gain=1.0, pan=0.0):
    i = int(start * SR)
    if i >= N:
        return
    sig = sig[: N - i]
    out[i:i + len(sig), 0] += sig * gain * (1 - pan) / 2 ** .5
    out[i:i + len(sig), 1] += sig * gain * (1 + pan) / 2 ** .5


def smooth(x, k):
    return np.convolve(x, np.ones(k) / k, mode="same")


# pad: harmônicos suaves e leve desafinação, crossfade entre acordes
bar_count = int(DUR / BAR) + 1
for b in range(bar_count):
    chord, start = CHORDS[b % 4], b * BAR
    n = int((BAR + 1.2) * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for m in chord:
        for det in (-0.0015, 0.0015):
            f = midi(m) * (1 + det)
            sig += sum(np.sin(2 * np.pi * f * h * tt + h) / h ** 1.6 for h in (1, 2, 3))
    sig = smooth(sig, 24) * env(n, 0.9, 1.2)
    add(sig, start, 0.035, pan=(-.2 if b % 2 else .2))

# arpejo em colcheias, com eco
for k in range(int((57 - 6) / (BEAT / 2))):
    st = 6 + k * BEAT / 2
    chord = CHORDS[int(st / BAR) % 4]
    m = chord[[0, 2, 4, 3, 1, 3, 2, 4][k % 8]] + 12
    n = int(0.6 * SR)
    tt = np.arange(n) / SR
    tone = (np.sin(2 * np.pi * midi(m) * tt) + 0.3 * np.sin(4 * np.pi * midi(m) * tt)) * np.exp(-tt * 9)
    g = 0.05 * min(1, (st - 6) / 4)
    add(tone, st, g, pan=.35 if k % 2 else -.35)
    add(tone, st + BEAT * .75, g * .35, pan=-.35 if k % 2 else .35)

# baixo
for b in range(int(13 / BAR), int(57 / BAR) + 1):
    for beat in (0, 2):
        st = b * BAR + beat * BEAT
        if st < 13 or st > 57:
            continue
        n = int(BEAT * 1.8 * SR)
        tt = np.arange(n) / SR
        f = midi(CHORDS[b % 4][0] - 24)
        add(np.sin(2 * np.pi * f * tt) * env(n, 0.02, 0.4), st, 0.11)

# batida leve (kick + hi-hat suave)
for k in range(int((50 - 21) / BEAT)):
    st = 21 + k * BEAT
    n = int(0.35 * SR)
    tt = np.arange(n) / SR
    kick = np.sin(2 * np.pi * (45 * tt + 50 * (1 - np.exp(-tt * 30)) / 30)) * np.exp(-tt * 11)
    add(kick, st, 0.17)
    hat = np.diff(rng.standard_normal(int(0.06 * SR) + 1)) * np.exp(-np.arange(int(0.06 * SR)) / SR * 70)
    add(hat, st + BEAT / 2, 0.012, pan=.25)

# subida antes da revelação do dashboard
n = int(1.8 * SR)
riser = smooth(rng.standard_normal(n), 6) * np.linspace(0, 1, n) ** 2.5
add(riser, 19.2, 0.05)

# acorde final
n = int(3.2 * SR)
tt = np.arange(n) / SR
final = sum(np.sin(2 * np.pi * midi(m) * tt) for m in (57, 64, 67, 71, 76)) * np.exp(-tt * 0.9)
add(final, 57.0, 0.05)

fade = np.ones(N)
fade[: int(.4 * SR)] = np.linspace(0, 1, int(.4 * SR))
fade[-int(2.5 * SR):] = np.linspace(1, 0, int(2.5 * SR)) ** 1.5
out *= fade[:, None]
out /= np.abs(out).max() / 0.85

dest = Path(__file__).resolve().parent / "build" / "trilha.wav"
dest.parent.mkdir(exist_ok=True)
with wave.open(str(dest), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((out * 32767).astype("<i2").tobytes())
print("Trilha:", dest)
