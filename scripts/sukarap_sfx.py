"""Synthesize Sukarap Squad sound effects in code (no downloads, no licenses, no Content ID).

    python scripts/sukarap_sfx.py   -> public/sfx/sukarap/*.wav
"""
import os
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(7)
OUT = os.path.join("public", "sfx", "sukarap")


def save(name: str, x: np.ndarray) -> None:
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def engine(freq: np.ndarray) -> np.ndarray:
    """Two-stroke-ish engine: a pulse train at the firing rate, roughened and soft-clipped."""
    phase = np.cumsum(freq) / SR
    saw = 2 * (phase % 1) - 1
    pulse = np.sign(np.sin(2 * np.pi * phase)) * 0.5
    sub = np.sin(np.pi * phase)
    x = 0.6 * saw + 0.4 * pulse + 0.5 * sub + 0.15 * rng.standard_normal(len(freq))
    return np.tanh(2.5 * x)


def env(n: int, attack: float, release: float) -> np.ndarray:
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    e[:a] = np.linspace(0, 1, a)
    e[n - r :] = np.linspace(1, 0, r)
    return e


def secs(s: float) -> np.ndarray:
    return np.arange(int(s * SR)) / SR


# steady braaap with throttle blips
t = secs(2.6)
f = 62 + 18 * np.sin(2 * np.pi * 1.3 * t) + 25 * (np.sin(2 * np.pi * 0.45 * t) > 0.6)
save("engine", engine(f) * env(len(t), 0.08, 0.4))

# rev up to the limiter and drop
t = secs(1.8)
f = 50 + 190 * np.clip(t / 1.1, 0, 1) ** 1.6
f[t > 1.25] = 120
limiter = 1 - 0.6 * ((t > 0.95) & (t < 1.25) & (np.sin(2 * np.pi * 22 * t) > 0))
save("rev", engine(f) * limiter * env(len(t), 0.03, 0.4))

# sputter and stall
t = secs(2.0)
f = 90 * np.exp(-t * 0.9) + 25
gaps = (np.sin(2 * np.pi * (3 + 6 * t) * t) > -0.2 + 0.6 * t).astype(float)
save("stall", engine(f) * gaps * env(len(t), 0.02, 0.3))

# crash: low thump + clatter
t = secs(1.2)
thump = np.sin(2 * np.pi * (90 * np.exp(-t * 6)) * t) * np.exp(-t * 7)
noise = rng.standard_normal(len(t)) * np.exp(-t * 4.5)
clatter = sum(np.sin(2 * np.pi * fr * t) * np.exp(-(t - d).clip(0) * 18) * (t > d) for fr, d in [(1800, 0.12), (2600, 0.25), (1400, 0.4), (3100, 0.55)])
save("crash", 1.2 * thump + 0.7 * noise + 0.25 * clatter)

# whoosh: noise swell, crude low-pass by moving average
t = secs(0.7)
n = rng.standard_normal(len(t))
n = np.convolve(n, np.ones(30) / 30, mode="same")
save("whoosh", n * np.sin(np.pi * t / 0.7) ** 2)
# bark: two short "arf"s, a falling tone with a noisy, formant-ish edge
def arf(start: float, length: float = 0.16) -> np.ndarray:
    t = secs(length)
    f = 520 * np.exp(-t * 5) + 260
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.5 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    rough = rng.standard_normal(len(t)) * 0.35
    shape = np.sin(np.pi * t / length) ** 0.6
    return np.concatenate([np.zeros(int(start * SR)), np.tanh(2 * (tone + rough)) * shape])


a, b = arf(0.0), arf(0.28)
bark = np.zeros(max(len(a), len(b)) + int(0.2 * SR))
bark[: len(a)] += a
bark[: len(b)] += b
save("bark", bark)
print("wrote", sorted(os.listdir(OUT)))
