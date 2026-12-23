"""Transcription powered by faster-whisper (CUDA fp16 on Colab T4, int8 on CPU) with language lock."""
from __future__ import annotations

import os
from pathlib import Path
from typing import Callable, Optional

from ..models import TranscriptSegment, WordTiming
from .probe import detect_capabilities

_MODEL_CACHE: dict[tuple[str, str, str], object] = {}


def _ensure_cuda_libs_on_path() -> None:
    """Register pip-installed nvidia cublas/cudnn shared library paths if present."""
    paths: list[str] = []
    for mod_name in ("nvidia.cublas.lib", "nvidia.cudnn.lib"):
        try:
            mod = __import__(mod_name, fromlist=["__file__"])
            if mod.__file__:
                paths.append(str(Path(mod.__file__).parent))
        except Exception:
            pass
    if paths:
        cur = os.environ.get("LD_LIBRARY_PATH", "")
        extra = ":".join(p for p in paths if p not in cur)
        if extra:
            os.environ["LD_LIBRARY_PATH"] = f"{extra}:{cur}" if cur else extra


def transcribe_media(
    media_path: str | Path,
    language: str = "en",
    model_size: str = "large-v3-turbo",
    device: str = "auto",
    progress_cb: Optional[Callable[[str, float], None]] = None,
) -> tuple[list[TranscriptSegment], str]:
    """Transcribe audio/video into word-timestamped segments.

    Returns (segments, detected_language).
    Locks language to user choice unless `language == "auto"`.
    """
    _ensure_cuda_libs_on_path()
    from faster_whisper import WhisperModel  # type: ignore

    caps = detect_capabilities()
    if device == "auto":
        use_cuda = bool(caps.get("cuda_whisper"))
        dev = "cuda" if use_cuda else "cpu"
    else:
        dev = device
    compute = "float16" if dev == "cuda" else "int8"

    # Friendly default model sizing on CPU vs GPU
    effective_model = model_size
    if dev == "cpu" and model_size in ("large-v3-turbo", "large-v3", "distil-large-v3"):
        effective_model = "small"

    key = (effective_model, dev, compute)
    if key not in _MODEL_CACHE:
        if progress_cb:
            progress_cb(f"Loading Whisper {effective_model} on {dev} ({compute})…", 0.05)
        _MODEL_CACHE[key] = WhisperModel(effective_model, device=dev, compute_type=compute)
    model = _MODEL_CACHE[key]

    lang_arg = None if (not language or language == "auto") else language
    beam = 5 if dev == "cuda" else 1
    if progress_cb:
        progress_cb(f"Transcribing ({effective_model} · {dev} · lang={lang_arg or 'auto'})…", 0.1)

    seg_iter, info = model.transcribe(  # type: ignore[attr-defined]
        str(media_path),
        language=lang_arg,
        word_timestamps=True,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 400, "speech_pad_ms": 180},
        beam_size=beam,
    )
    total_dur = max(1.0, float(getattr(info, "duration", 1.0) or 1.0))
    detected_lang = str(getattr(info, "language", lang_arg or "en") or "en")

    segments: list[TranscriptSegment] = []
    for idx, sg in enumerate(seg_iter):
        words = [
            WordTiming(
                w=str(w.word).strip(),
                s=round(float(w.start), 3),
                e=round(max(float(w.end), float(w.start) + 0.02), 3),
                prob=round(float(getattr(w, "probability", 1.0) or 1.0), 3),
            )
            for w in (getattr(sg, "words", None) or [])
            if str(w.word).strip()
        ]
        txt = str(sg.text).strip()
        if not txt:
            continue
        segments.append(
            TranscriptSegment(
                id=idx,
                s=round(float(sg.start), 3),
                e=round(max(float(sg.end), float(sg.start) + 0.05), 3),
                text=txt,
                words=words,
            )
        )
        if progress_cb:
            progress_cb(f"Transcribed {sg.end:.0f}s / {total_dur:.0f}s", min(0.99, 0.1 + 0.89 * (float(sg.end) / total_dur)))
    return segments, detected_lang
