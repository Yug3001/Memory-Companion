import os
import asyncio
import subprocess
from typing import Optional

# ---------------------------------------------------------------------------
# Fix: Windows OpenMP duplicate DLL crash (faster-whisper + PyTorch both
# ship libiomp5md.dll). Must be set BEFORE any library is imported.
# ---------------------------------------------------------------------------
os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")
# Suppress Coqui TTS interactive license prompt (non-commercial CPML agreed)
os.environ.setdefault("COQUI_TOS_AGREED", "1")

# ---------------------------------------------------------------------------
# Inject imageio-ffmpeg binary into PATH at module load so subprocess calls
# to "ffmpeg" work anywhere in the app.
# ---------------------------------------------------------------------------
def _inject_ffmpeg() -> str:
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
        d = os.path.dirname(exe)
        if d not in os.environ.get("PATH", ""):
            os.environ["PATH"] = d + os.pathsep + os.environ.get("PATH", "")
        print(f"[voice] ffmpeg: {exe}")
        return exe
    except Exception as e:
        print(f"[voice] imageio_ffmpeg not available: {e} — using system ffmpeg")
        return "ffmpeg"

FFMPEG_BIN = _inject_ffmpeg()

# ---------------------------------------------------------------------------
# Detect which TTS engine is available at import time.
# Coqui XTTS v2 requires Python ≤ 3.11; edge-tts works on any version.
# ---------------------------------------------------------------------------
_COQUI_AVAILABLE = False
try:
    from TTS.api import TTS as _CoquiTTS   # noqa: F401 — just checking import
    _COQUI_AVAILABLE = True
    print("[voice] Coqui TTS available [OK]")
except ImportError:
    print("[voice] Coqui TTS not available — will use edge-tts as fallback")

# ---------------------------------------------------------------------------
# Singletons — lazy-loaded and cached for the process lifetime
# ---------------------------------------------------------------------------
_tts_instance = None      # Coqui XTTS v2 model
_whisper_model = None     # faster-whisper base model


def _get_tts():
    """
    Load Coqui XTTS v2 from the local cache directory.
    Model must be downloaded first via: venv311\Scripts\python download_model_pth.py
    """
    global _tts_instance
    if _tts_instance is None:
        if not _COQUI_AVAILABLE:
            raise ImportError("Coqui TTS not installed. Run: venv311\\Scripts\\pip install TTS")

        MODEL_DIR = os.path.join(
            os.environ.get("LOCALAPPDATA", ""),
            "tts", "tts_models--multilingual--multi-dataset--xtts_v2"
        )
        MODEL_PTH = os.path.join(MODEL_DIR, "model.pth")
        CONFIG    = os.path.join(MODEL_DIR, "config.json")

        if not os.path.exists(MODEL_PTH):
            raise FileNotFoundError(
                f"XTTS v2 model.pth not found at:\n  {MODEL_PTH}\n"
                f"Run this command first:\n"
                f"  venv311\\Scripts\\python download_model_pth.py"
            )

        model_size_mb = os.path.getsize(MODEL_PTH) / (1024*1024)
        if model_size_mb < 1700:
            raise ValueError(
                f"model.pth is incomplete ({model_size_mb:.0f} MB, need ~1870 MB).\n"
                f"Re-run: venv311\\Scripts\\python download_model_pth.py"
            )

        from TTS.api import TTS
        print(f"[voice] Loading XTTS v2 from local cache ({model_size_mb:.0f} MB)...")
        _tts_instance = TTS(
            model_name="tts_models/multilingual/multi-dataset/xtts_v2",
            progress_bar=False,
        )
        print("[voice] XTTS v2 ready.")
    return _tts_instance


def _get_whisper():
    """Lazy-load faster-whisper (base, CPU, int8) — cached after first load."""
    global _whisper_model
    if _whisper_model is None:
        from faster_whisper import WhisperModel
        _whisper_model = WhisperModel("base", device="cpu", compute_type="int8")
        print("[voice] Whisper model loaded [OK]")
    return _whisper_model


# ---------------------------------------------------------------------------
# Audio conversion helpers
# ---------------------------------------------------------------------------
def _convert_to_wav(src: str, sample_rate: int = 16000) -> Optional[str]:
    """Convert any audio file to mono WAV at the given sample rate via ffmpeg."""
    dst = src.rsplit(".", 1)[0] + "_conv.wav"
    try:
        r = subprocess.run(
            [FFMPEG_BIN, "-y", "-i", src, "-ar", str(sample_rate), "-ac", "1", dst],
            capture_output=True, text=True, timeout=60,
        )
        if r.returncode == 0 and os.path.exists(dst):
            return dst
        print(f"[voice] ffmpeg conversion failed ({src}): {r.stderr[:200]}")
        return None
    except Exception as e:
        print(f"[voice] ffmpeg error: {e}")
        return None


def _ensure_wav_for_xtts(voice_path: str) -> Optional[str]:
    """
    XTTS v2 speaker_wav works best with a clean 22050 Hz mono WAV with no dead air.
    Converts and applies loudness normalization so XTTS extracts the most accurate
    speaker embedding possible for exact voice cloning.
    """
    ext = os.path.splitext(voice_path)[1].lower()
    dst = voice_path.rsplit(".", 1)[0] + "_xtts_ref.wav"
    try:
        cmd = [
            FFMPEG_BIN, "-y", "-i", voice_path,
            "-af", "silenceremove=start_periods=1:start_duration=0.05:start_threshold=-42dB:detection=peak,loudnorm=I=-16:TP=-1.5:LRA=11",
            "-ar", "22050", "-ac", "1", dst
        ]
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        if r.returncode == 0 and os.path.exists(dst) and os.path.getsize(dst) > 1024:
            print(f"[voice] Prepared enhanced XTTS voice reference -> {dst} ({os.path.getsize(dst):,} bytes)")
            return dst
    except Exception as e:
        print(f"[voice] Enhanced conversion filter failed ({e}), using fallback")

    # Fallback standard conversion
    wav_path = _convert_to_wav(voice_path, sample_rate=22050)
    if wav_path:
        print(f"[voice] Converted reference {ext} -> WAV for XTTS")
    return wav_path


# ---------------------------------------------------------------------------
# Transcription (faster-whisper)
# ---------------------------------------------------------------------------
def transcribe_audio(file_path: str, force_english: bool = True) -> str:
    """
    Transcribe audio file to text.
    force_english=True  → locks Whisper to English (use for chat voice messages).
    force_english=False → auto-detects language (use for memory/personality extraction).
    """
    wav_path = None
    transcribe_path = file_path
    try:
        ext = os.path.splitext(file_path)[1].lower()
        if ext in (".webm", ".ogg", ".opus", ".m4a", ".mp4", ".aac"):
            wav_path = _convert_to_wav(file_path, sample_rate=16000)
            if wav_path:
                transcribe_path = wav_path

        model = _get_whisper()
        kwargs = {"beam_size": 5, "vad_filter": True}
        if force_english:
            kwargs["language"] = "en"
        segments, info = model.transcribe(transcribe_path, **kwargs)
        text = " ".join(seg.text for seg in segments).strip()
        lang = getattr(info, "language", "unknown")
        print(f"[voice] Transcribed ({lang}): '{text[:120]}'")
        return text
    except Exception as e:
        print(f"[voice] Transcription error: {e}")
        return ""
    finally:
        if wav_path and os.path.exists(wav_path):
            os.remove(wav_path)


# ---------------------------------------------------------------------------
# Voice reference selection
# ---------------------------------------------------------------------------
async def clone_voice(audio_file_paths: list, voice_name: str) -> Optional[str]:
    """
    Pick the best uploaded voice recording to use as the XTTS v2 speaker reference.
    Prefers the newest file when sizes are similar (within 20%).
    """
    valid = []
    for p in audio_file_paths:
        if not p or not os.path.exists(p):
            continue
        try:
            size = os.path.getsize(p)
            mtime = os.path.getmtime(p)
            if size > 8192:   # skip near-empty files (< ~0.5 sec)
                valid.append((size, mtime, p))
                print(f"[voice] Candidate voice: {p} ({size:,} bytes, mtime={mtime:.0f})")
        except Exception:
            continue

    if not valid:
        print(f"[voice] clone_voice: no valid files for '{voice_name}'")
        return None

    # Sort by size descending; if two files are within 20% of size, prefer the newer one
    valid.sort(key=lambda x: x[0], reverse=True)
    largest_size = valid[0][0]
    # Among candidates within 80% of the largest, pick most recently uploaded
    close_candidates = [(sz, mt, p) for sz, mt, p in valid if sz >= largest_size * 0.80]
    close_candidates.sort(key=lambda x: x[1], reverse=True)  # newest first
    best = close_candidates[0][2]
    print(f"[voice] Best reference for '{voice_name}': {best} ({close_candidates[0][0]:,} bytes)")
    return best


# ---------------------------------------------------------------------------
# Text-to-Speech — Coqui XTTS v2 primary, edge-tts fallback
# ---------------------------------------------------------------------------

# edge-tts voice selection by emotion (used as fallback only)
_EDGE_VOICE_MAP = {
    "sad":        "en-GB-SoniaNeural",
    "missing":    "en-GB-SoniaNeural",
    "grief":      "en-GB-SoniaNeural",
    "happy":      "en-IN-NeerjaNeural",
    "joyful":     "en-IN-NeerjaNeural",
    "loving":     "en-IN-NeerjaNeural",
    "anxious":    "en-GB-LibbyNeural",
    "worried":    "en-GB-LibbyNeural",
    "calm":       "en-GB-SoniaNeural",
    "reflective": "en-GB-SoniaNeural",
}
_EDGE_DEFAULT = "en-IN-NeerjaNeural"

def _edge_voice(emotion_hint: str) -> str:
    h = emotion_hint.lower()
    for kw, v in _EDGE_VOICE_MAP.items():
        if kw in h:
            return v
    return _EDGE_DEFAULT


def _sanitize_for_tts(text: str) -> str:
    """
    Strip non-ASCII / non-Latin characters before passing text to XTTS.
    Prevents garbled output when the AI accidentally mixes in foreign script.
    Also removes emojis, orphan punctuation, and normalises whitespace.
    """
    import re
    # Keep only printable ASCII (32-126)
    cleaned = "".join(c if 32 <= ord(c) <= 126 else " " for c in text)
    # Remove orphan punctuation and stray symbols
    cleaned = re.sub(r"(?<=\s)[,\.;:!?](?=\s|$)", " ", cleaned)
    cleaned = re.sub(r"\b[A-Za-z]\s*,\s*", "", cleaned)
    # Collapse multiple spaces
    cleaned = re.sub(r" {2,}", " ", cleaned).strip()
    if cleaned != text:
        dropped = len(text) - len(cleaned)
        print(f"[voice] sanitize_for_tts: cleaned text (removed {dropped} chars) -> '{cleaned[:80]}'")
    return cleaned


async def _tts_via_coqui(text: str, speaker_wav: str, output_path: str) -> bool:
    """Run Coqui XTTS v2 synthesis in a thread (it's synchronous)."""
    ref_wav = None
    try:
        # Sanitize text — strip any non-English chars that confuse XTTS
        text = _sanitize_for_tts(text)
        if not text:
            print("[voice] XTTS: text is empty after sanitisation — skipping")
            return False

        # Convert reference to WAV if it's .ogg / .webm / etc.
        ref_wav = _ensure_wav_for_xtts(speaker_wav)
        if not ref_wav:
            print("[voice] XTTS: could not convert speaker reference to WAV")
            return False

        tts = _get_tts()
        loop = asyncio.get_event_loop()

        # Ensure output is .wav (XTTS writes WAV natively)
        wav_out = output_path if output_path.endswith(".wav") else output_path.replace(".mp3", ".wav")

        await loop.run_in_executor(
            None,
            lambda: tts.tts_to_file(
                text=text.strip(),
                speaker_wav=ref_wav,
                language="en",
                file_path=wav_out,
                temperature=0.68,
                repetition_penalty=5.0,
                sound_norm_refs=True,
            ),
        )

        ok = os.path.exists(wav_out) and os.path.getsize(wav_out) > 0
        if ok:
            print(f"[voice] XTTS v2 [OK] -> {wav_out} ({os.path.getsize(wav_out):,} bytes)")
        return ok

    except Exception as e:
        print(f"[voice] XTTS error ({type(e).__name__}): {e}")
        return False
    finally:
        # Remove temp WAV if we created one (not the original file)
        if ref_wav and ref_wav != speaker_wav and os.path.exists(ref_wav):
            os.remove(ref_wav)


async def _tts_via_edge(text: str, output_path: str, emotion_hint: str = "") -> bool:
    """Fallback: Microsoft Edge TTS neural voice."""
    try:
        import edge_tts
        voice = _edge_voice(emotion_hint)
        print(f"[voice] edge-tts fallback: voice='{voice}'")
        mp3_out = output_path.replace(".wav", ".mp3") if output_path.endswith(".wav") else output_path
        comm = edge_tts.Communicate(text=text.strip(), voice=voice)
        await comm.save(mp3_out)
        ok = os.path.exists(mp3_out) and os.path.getsize(mp3_out) > 0
        if ok:
            print(f"[voice] edge-tts [OK] -> {mp3_out} ({os.path.getsize(mp3_out):,} bytes)")
        return ok
    except Exception as e:
        print(f"[voice] edge-tts error: {e}")
        return False


async def text_to_speech(
    text: str,
    voice_id: str,
    output_path: str,
    emotion_hint: str = "",
) -> bool:
    """
    Generate a voice reply.

    Priority:
      1. Coqui XTTS v2 — true zero-shot voice cloning from voice_id reference
      2. edge-tts        — neural voice fallback if Coqui unavailable / fails

    voice_id    : Local path to the speaker reference file (stored in DB).
                  If absent, TTS is skipped and a warning is shown.
    output_path : Where to write the output audio file.
    emotion_hint: Short label (e.g. "sad and missing") to choose the best
                  edge-tts voice if falling back.
    """
    # Gate: require a voice reference
    if not voice_id:
        print("[voice] TTS skipped: no voice reference stored in profile.")
        return False
    if not os.path.exists(voice_id):
        print(f"[voice] TTS skipped: reference file missing: {voice_id}")
        return False
    if not text or not text.strip():
        print("[voice] TTS skipped: empty text.")
        return False

    print(f"[voice] TTS request: Coqui={'yes' if _COQUI_AVAILABLE else 'no'} | text='{text[:60]}'")

    # ── Try Coqui XTTS v2 first ───────────────────────────────────────────────
    if _COQUI_AVAILABLE:
        # XTTS writes WAV; ensure output path is .wav
        wav_path = output_path.replace(".mp3", ".wav") if output_path.endswith(".mp3") else output_path
        success = await _tts_via_coqui(text, voice_id, wav_path)
        if success:
            return True
        print("[voice] XTTS failed — falling back to edge-tts")

    # ── Fallback: edge-tts (does not clone voice but still sounds natural) ────
    mp3_path = output_path.replace(".wav", ".mp3") if output_path.endswith(".wav") else output_path
    return await _tts_via_edge(text, mp3_path, emotion_hint)


# ---------------------------------------------------------------------------
# File helpers
# ---------------------------------------------------------------------------
def extract_text_from_file(file_path: str, file_type: str, original_filename: str) -> str:
    try:
        if file_type == "text":
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()
        elif file_type == "pdf":
            try:
                import PyPDF2
                texts = []
                with open(file_path, "rb") as f:
                    reader = PyPDF2.PdfReader(f)
                    for page in reader.pages:
                        texts.append(page.extract_text() or "")
                return "\n".join(texts)
            except Exception:
                return ""
        elif file_type in ("voice", "audio"):
            # Auto-detect language for memory files — person may speak Gujarati, Hindi, etc.
            return transcribe_audio(file_path, force_english=False)
        elif file_type == "chat":
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()
        return ""
    except Exception as e:
        print(f"[voice] File extraction error: {e}")
        return ""


def determine_memory_type(filename: str) -> str:
    ext = filename.lower().rsplit(".", 1)[-1]
    if ext in ("mp3", "wav", "m4a", "ogg", "aac", "flac", "webm", "mp4", "opus"):
        return "voice"
    elif ext == "txt" and ("whatsapp" in filename.lower() or "chat" in filename.lower()):
        return "chat"
    elif ext == "txt":
        return "text"
    elif ext == "pdf":
        return "pdf"
    elif ext in ("jpg", "jpeg", "png", "gif", "webp"):
        return "image"
    return "text"
