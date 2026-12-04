# Python 3.11 + Coqui XTTS v2 Voice Cloning Setup

## Goal
Run the Memory Companion backend under a Python 3.11 virtual environment so that
Coqui TTS (`TTS>=0.22.0`) installs correctly, enabling true offline zero-shot
voice cloning with the user's uploaded voice recordings.

## Current situation
- Python 3.12.10 → default, **Coqui incompatible**
- Python 3.11.9 (Windows Store stub) → not usable for venv directly
- `requirements.txt` already lists `TTS>=0.22.0` — just needs the right Python
- Voice reference `uploads/6e993b06-...ogg` is already stored in the DB ✅
- `edge-tts` is the current fallback (works, but not the user's real voice)

## Proposed Changes

### Step 1 — Download real Python 3.11 installer
Download the official Python 3.11.9 Windows x86-64 installer from python.org
and install it silently alongside 3.12 (does not overwrite or break anything).

### Step 2 — Create a Python 3.11 virtual environment
```
C:\Python311\python.exe -m venv C:\Users\YUG\Desktop\memory-companion\backend\venv311
```

### Step 3 — Install all backend dependencies in venv311
Including `TTS>=0.22.0`, `faster-whisper`, `imageio-ffmpeg`, `edge-tts`, etc.
Also install `torch` (CPU) which XTTS v2 requires.

### Step 4 — Update voice_service.py
Restore Coqui XTTS v2 with:
- Speaker WAV converted from .ogg → .wav before passing to XTTS
- Singleton model load (heavy ~1.8 GB download on first run, then cached)
- edge-tts kept as fallback if Coqui fails

### Step 5 — Create backend startup scripts
`start_backend.bat` — activates venv311, runs uvicorn
`start_backend.ps1` — PowerShell version

### Step 6 — Update requirements.txt
Pin all versions that work with Python 3.11.

## Verification Plan
- Import TTS inside venv311 successfully
- Generate a test audio clip using the uploaded .ogg as speaker_wav
- Start backend with venv311, send a voice message, confirm audio response plays

## Open Questions
> [!NOTE]
> First TTS generation will take several minutes (downloads XTTS v2 model ~1.8 GB).
> Subsequent calls use the cached model and take ~30-60 seconds on CPU.
> The user should be patient on the first voice reply.
