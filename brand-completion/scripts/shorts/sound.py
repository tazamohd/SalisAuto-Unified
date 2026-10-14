"""Original music bed and sound effects for the shorts, synthesised in code
(no samples, no licence). Deterministic: the same seed gives the same audio.

    python3 scripts/shorts/sound.py <out_dir>
"""
import sys, wave
from pathlib import Path
import numpy as np

SR = 44100
rng = np.random.default_rng(7)

def write(path, x):
    x = np.clip(x, -1, 1); x = x if x.ndim == 2 else np.stack([x, x], 1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())

def env(n, a, r):
    e = np.ones(n); ai = int(a * SR); ri = int(r * SR)
    if ai: e[:ai] = np.linspace(0, 1, ai)
    if ri: e[-ri:] *= np.linspace(1, 0, ri) ** 2
    return e

def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR); y = np.zeros_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return y

def hz(m): return 440 * 2 ** ((m - 69) / 12)

def music(seconds, bpm=96):
    n = int(seconds * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    beat = 60 / bpm; bar = beat * 4
    chords = [[50, 57, 60, 64, 65], [46, 53, 57, 60, 62], [41, 48, 53, 57, 60], [48, 55, 59, 62, 64]]  # Dm9 Bbmaj9 F Cmaj9-ish
    # pad: detuned saws through a gentle low-pass, slow swell per bar
    for b in range(int(seconds / bar) + 1):
        s0 = int(b * bar * SR); s1 = min(n, int((b + 1) * bar * SR) + int(0.4 * SR))
        if s0 >= n: break
        tt = np.arange(s1 - s0) / SR; seg = np.zeros(s1 - s0)
        for m in chords[b % 4]:
            for det in (-0.08, 0.08):
                f = hz(m) * 2 ** (det / 12); seg += 2 * ((tt * f) % 1) - 1
        seg = lowpass(seg / 10, 900) * env(len(seg), 0.6, 0.5) * 0.22
        out[s0:s1, 0] += seg; out[s0:s1, 1] += np.roll(seg, 180)
    # soft kick on 1 and 3, shaker on eighths, pluck arp on sixteenths of bars 2+
    k = int(0.35 * SR); kt = np.arange(k) / SR
    kick = np.sin(2 * np.pi * (48 * kt + 60 * (1 - np.exp(-kt * 30)) / 30)) * np.exp(-kt * 9) * 0.55
    sh = int(0.06 * SR); shaker = lowpass(rng.standard_normal(sh), 7000) - lowpass(rng.standard_normal(sh), 2500)
    shaker *= np.exp(-np.arange(sh) / SR * 60) * 0.05
    p = int(0.25 * SR); pt = np.arange(p) / SR
    for i in range(int(seconds / (beat / 2))):
        s = int(i * beat / 2 * SR)
        if i % 4 == 0 and s + k < n: out[s:s + k] += kick[:, None]
        if s + sh < n: out[s:s + sh, i % 2] += shaker * (1.0 if i % 2 else 0.6)
        if i >= 16 and s + p < n:  # arp from bar 2
            m = chords[(i // 8) % 4][[0, 2, 4, 3][i % 4]] + 12
            pl = np.sin(2 * np.pi * hz(m) * pt) * np.exp(-pt * 14) * 0.06
            out[s:s + p, (i // 2) % 2] += pl
    fade = env(n, 0.8, 1.5); out *= fade[:, None]
    return out / max(1e-9, np.abs(out).max()) * 0.5

def whoosh(d=0.55):
    n = int(d * SR); x = rng.standard_normal(n); y = np.zeros(n); s = 0.0
    for i in range(n):
        c = 300 + 5000 * np.sin(np.pi * i / n) ** 2; a = np.exp(-2 * np.pi * c / SR); s = (1 - a) * x[i] + a * s; y[i] = s
    y *= np.sin(np.pi * np.arange(n) / n) ** 2 * 0.5
    return np.stack([y * np.linspace(1.2, 0.6, n), y * np.linspace(0.6, 1.2, n)], 1)

def tick(f=1800, d=0.08):
    n = int(d * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 60) * 0.35

def chime():
    n = int(1.6 * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for m, dl in ((74, 0), (78, 0.09), (81, 0.18), (86, 0.27)):
        s = int(dl * SR); tt = t[: n - s]
        y[s:] += (np.sin(2 * np.pi * hz(m) * tt) + 0.3 * np.sin(4 * np.pi * hz(m) * tt)) * np.exp(-tt * 3.2) * 0.12
    return y

def rise(d=1.0):
    n = int(d * SR); t = np.arange(n) / SR
    y = lowpass(rng.standard_normal(n), 4000) * (t / d) ** 2 * 0.25
    return y * env(n, 0, 0.05)

if __name__ == "__main__":
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    write(out / "music_40s.wav", music(40))
    write(out / "sfx_whoosh.wav", whoosh()); write(out / "sfx_tick.wav", tick())
    write(out / "sfx_chime.wav", chime()); write(out / "sfx_rise.wav", rise())
    print("sound written to", out)
