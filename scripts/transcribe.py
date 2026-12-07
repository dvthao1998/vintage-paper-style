r"""Transcribe a voiceover with faster-whisper -> transcript.json (segment + word timestamps for GSAP / Rough.js sync).

Run with the shared venv:
  .\.venv\Scripts\python.exe scripts/transcribe.py projects/<video>/assets/voiceover.mp3
  -> projects/<video>/assets/transcript.json
Options: --lang vi (default: auto-detect) · --model large-v3-turbo|small|... · --device cpu (default)|cuda

Output:
  { "language": "vi", "duration": 42.1,
    "segments": [ { "id": 0, "start": 0.0, "end": 3.2, "text": "...",
                    "words": [ { "word": "Một", "start": 0.0, "end": 0.24, "prob": 0.98 }, ... ] } ] }
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

if sys.prefix == sys.base_prefix:
    sys.exit(r"Run with the shared venv: .\.venv\Scripts\python.exe scripts/transcribe.py ...")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("audio", type=Path, help="e.g. projects/<video>/assets/voiceover.mp3")
    ap.add_argument("-o", "--out", type=Path, help="default: transcript.json next to the audio")
    ap.add_argument("--lang", default=None, help="language code, e.g. vi (default: auto-detect)")
    ap.add_argument("--model", default="large-v3-turbo", help="faster-whisper model (global HF cache; first run downloads it)")
    # CUDA needs cuBLAS 12 + cuDNN 9 on PATH (installed globally in %LOCALAPPDATA%\cuda12, see CLAUDE.md)
    ap.add_argument("--device", default="cpu", choices=["auto", "cpu", "cuda"], help="cpu (default, works everywhere) / cuda (needs CUDA 12 + cuDNN 9) / auto")
    args = ap.parse_args()
    if not args.audio.is_file():
        sys.exit(f"audio not found: {args.audio}")

    # Terminals opened before the PATH change don't see the CUDA folders yet: register them directly.
    cuda = Path(os.environ.get("LOCALAPPDATA", "")) / "cuda12" / "nvidia"
    for sub in ("cublas", "cudnn", "cuda_nvrtc"):
        if (cuda / sub / "bin").is_dir():
            os.add_dll_directory(str(cuda / sub / "bin"))
            os.environ["PATH"] = f"{cuda / sub / 'bin'};{os.environ['PATH']}"

    import ctranslate2
    import numpy as np
    from faster_whisper import WhisperModel  # late import so --help is instant

    # Decode with the global ffmpeg (PyAV 19 breaks faster-whisper 1.2.1's own decoder): 16 kHz mono float32.
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(args.audio), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    audio = np.frombuffer(pcm, np.float32)

    device = args.device if args.device != "auto" else ("cuda" if ctranslate2.get_cuda_device_count() else "cpu")
    model = WhisperModel(args.model, device=device, compute_type="int8" if device == "cpu" else "float16")
    print(f"model {args.model} on {device}")
    segments, info = model.transcribe(audio, language=args.lang, word_timestamps=True, vad_filter=True)

    r = lambda x: round(x, 3)
    out = {"language": info.language, "duration": r(info.duration), "segments": []}
    for s in segments:  # generator: transcription happens while iterating
        out["segments"].append({
            "id": s.id, "start": r(s.start), "end": r(s.end), "text": s.text.strip(),
            "words": [{"word": w.word.strip(), "start": r(w.start), "end": r(w.end), "prob": r(w.probability)}
                      for w in (s.words or [])],
        })
        print(f"[{s.start:7.2f} -> {s.end:7.2f}] {s.text.strip()}")

    dest = args.out or args.audio.with_name("transcript.json")
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"-> {dest}")


if __name__ == "__main__":
    main()
