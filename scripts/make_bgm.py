"""Original background music, synthesised here: a soft chord pad + sparse bell notes + faint tape hiss.

No sample, loop or melody comes from anyone else, so there is nothing to claim (no Content ID, no attribution).
Every faceless video gets one under the voiceover at a near-inaudible level (data-volume ~0.06).

  .\\.venv\\Scripts\\python.exe scripts/make_bgm.py --duration 318 -o projects/<video>/assets/bgm.mp3 [--mood calm|mystery|bright] [--seed 7]

Deterministic: the same arguments give the same file.
"""
import argparse
import os
import subprocess
import sys
import tempfile
import wave

if sys.prefix == sys.base_prefix:
    sys.exit(r"Run with the shared venv: .\.venv\Scripts\python.exe scripts/make_bgm.py ...")

import numpy as np

SR = 44100
# chord progressions as semitones from A3 (220 Hz); each chord = (root, third, fifth)
MOODS = {
    "calm": [(0, 3, 7), (-4, 0, 3), (3, 7, 10), (-2, 2, 5)],      # Am  F  C  G
    "mystery": [(0, 3, 7), (-2, 1, 5), (-4, 0, 3), (-5, -1, 2)],  # Am  Gm  F  E
    "bright": [(3, 7, 10), (-2, 2, 5), (0, 3, 7), (-4, 0, 3)],    # C  G  Am  F
}
PENTA = [0, 3, 5, 7, 10, 12, 15]  # A minor pentatonic for the bells


def hz(semi):
    return 220.0 * 2 ** (semi / 12)


def pad_voice(f, n, t0):
    """A warm voice: two slightly detuned sines + a soft 2nd harmonic."""
    t = (np.arange(n) + t0) / SR
    v = np.sin(2 * np.pi * f * t) + 0.8 * np.sin(2 * np.pi * f * 1.003 * t + 1.3) + 0.18 * np.sin(2 * np.pi * 2 * f * t)
    return v.astype(np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--duration", type=float, required=True, help="seconds (video length)")
    ap.add_argument("-o", "--out", required=True)
    ap.add_argument("--mood", choices=MOODS, default="calm")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--chord", type=float, default=8.0, help="seconds per chord")
    ap.add_argument("--loop", action="store_true", help="seamless loop (Shorts): no fade in/out, tail crossfaded onto the head")
    a = ap.parse_args()

    rng = np.random.default_rng(a.seed)
    xf = int(2.5 * SR) if a.loop else 0  # loop: render 2.5 s extra, fold it back over the start
    n_total = int(a.duration * SR) + xf
    out = np.zeros(n_total, np.float32)
    seg = int(a.chord * SR)
    fade = int(2.5 * SR)
    prog = MOODS[a.mood]

    # pad: each chord overlaps the next by `fade`, raised-cosine in/out
    k = 0
    for start in range(0, n_total, seg):
        n = min(seg + fade, n_total - start)
        chord = prog[k % len(prog)]
        k += 1
        v = np.zeros(n, np.float32)
        for semi in chord:
            v += pad_voice(hz(semi), n, start)
        v += 0.7 * pad_voice(hz(chord[0] - 12), n, start)  # bass an octave down
        env = np.ones(n, np.float32)
        r = min(fade, n // 2)
        ramp = (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, r))).astype(np.float32)
        env[:r] = ramp
        env[n - r:] *= ramp[::-1]
        out[start:start + n] += v * env * 0.12

    # slow breathing (tremolo) so the pad never sits completely flat
    t = np.arange(n_total, dtype=np.float32) / SR
    out *= (0.85 + 0.15 * np.sin(2 * np.pi * t / 11.0)).astype(np.float32)

    # sparse bells: soft sine with exponential decay, one every 3-6 s
    tb = 1.5
    while tb < a.duration - 3:
        f = hz(rng.choice(PENTA) + 12)
        n = int(3.0 * SR)
        s = int(tb * SR)
        n = min(n, n_total - s)
        tt = np.arange(n, dtype=np.float32) / SR
        bell = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2.01 * f * tt)) * np.exp(-tt * 1.6)
        out[s:s + n] += 0.06 * bell.astype(np.float32)
        tb += float(rng.uniform(3.0, 6.0))

    # gentle low-pass (short Hann FIR, ~2.5 kHz) for a soft, papery tone, then faint hiss
    taps = np.hanning(17).astype(np.float32)
    y = np.convolve(out, taps / taps.sum(), mode="same").astype(np.float32)
    y += (rng.standard_normal(n_total).astype(np.float32) * 0.002)

    if a.loop:
        # the sound right after the end is the extra tail: crossfade it onto the head, so end -> start is continuous
        n = n_total - xf
        r = np.linspace(0, 1, xf, dtype=np.float32)
        head = y[:xf] * r + y[n:] * (1 - r)
        y = y[:n].copy()
        y[:xf] = head
    else:
        # fade in 3 s / out 4 s
        fi, fo = int(3 * SR), int(4 * SR)
        y[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
        y[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32)
    # normalise
    y /= max(1e-6, float(np.abs(y).max())) / 0.8

    pcm = (np.clip(y, -1, 1) * 32767).astype(np.int16)
    stereo = np.repeat(pcm[:, None], 2, axis=1)
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "bgm.wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(stereo.tobytes())
        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-af", "loudnorm=I=-20:TP=-2",
                        "-ar", "44100", "-b:a", "160k", a.out], check=True)
    print(f"{a.out}: {a.duration:.1f}s, mood={a.mood}, seed={a.seed}")


if __name__ == "__main__":
    main()
