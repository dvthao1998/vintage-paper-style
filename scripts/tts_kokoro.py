r"""Giọng đọc miễn phí, chạy trên máy: Kokoro-82M (Apache 2.0, dùng thương mại được, chạy CPU được). CHỈ TIẾNG ANH.

Đọc PHẦN 3 của projects/<slug>/storyboard.md -> projects/<slug>/assets/voiceover.mp3
  .\.venv\Scripts\python.exe scripts/tts_kokoro.py projects/<slug> [--voice am_michael] [--speed 1.0]

Giọng hay dùng: af_heart, af_bella (nữ Mỹ) · am_michael, am_fenrir (nam Mỹ) · bf_emma (nữ Anh) · bm_george (nam Anh).
Nghe thử các giọng: https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md
Lần đầu chạy tự tải model (~330 MB) về cache HuggingFace.
"""
import argparse
import subprocess
import sys
from pathlib import Path

if sys.prefix == sys.base_prefix:
    sys.exit(r"Chạy bằng venv: .\.venv\Scripts\python.exe scripts/tts_kokoro.py projects/<slug>")

import numpy as np
import soundfile as sf
from kokoro import KPipeline

ap = argparse.ArgumentParser()
ap.add_argument("project", type=Path)
ap.add_argument("--voice", default="am_michael")
ap.add_argument("--speed", type=float, default=1.0)
args = ap.parse_args()

sb = (args.project / "storyboard.md").read_text(encoding="utf-8")
text = sb.split("## PHẦN 3")[1].split("## PHẦN 4")[0].split("\n", 1)[1].split("_Số từ")[0].strip()
if not text:
    sys.exit("PHẦN 3 của storyboard.md đang trống")

pipe = KPipeline(lang_code=args.voice[0])  # a = Mỹ, b = Anh (chữ đầu tên giọng)
audio = np.concatenate([a for _, _, a in pipe(text, voice=args.voice, speed=args.speed, split_pattern=r"\n+")])
wav = args.project / "assets" / "voiceover.wav"
wav.parent.mkdir(parents=True, exist_ok=True)
sf.write(wav, audio, 24000)
mp3 = wav.with_suffix(".mp3")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-af", "loudnorm=I=-16:TP=-1.5", "-b:a", "192k", str(mp3)], check=True)
wav.unlink()
print(f"{mp3}  ({len(audio) / 24000:.1f} s)")
