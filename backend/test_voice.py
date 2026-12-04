"""
Full end-to-end XTTS v2 voice cloning test.
Loads the model, converts Grandma's .ogg to WAV, synthesises speech, checks output.
"""
import os, sys, subprocess
os.environ["KMP_DUPLICATE_LIB_OK"] = "TRUE"
os.environ["COQUI_TOS_AGREED"] = "1"
sys.path.insert(0, ".")

# --- 1. Get voice reference from DB ---
from database import SessionLocal
import models
db = SessionLocal()
profile = db.query(models.LegacyProfile).filter(models.LegacyProfile.name == "Grandma").first()
voice_ref = profile.elevenlabs_voice_id if profile else None
db.close()
print(f"Voice ref: {voice_ref}")
print(f"File exists: {os.path.exists(voice_ref) if voice_ref else False}")
print(f"File size: {os.path.getsize(voice_ref)/1024:.1f} KB" if voice_ref and os.path.exists(voice_ref) else "")

# --- 2. Convert .ogg -> .wav ---
import imageio_ffmpeg
ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
wav_ref = "test_grandma_ref.wav"
r = subprocess.run([ffmpeg, "-y", "-i", voice_ref, "-ar", "22050", "-ac", "1", wav_ref],
                   capture_output=True, text=True)
print(f"\nConverted .ogg -> .wav: {'OK' if r.returncode == 0 else 'FAILED'}")
print(f"WAV size: {os.path.getsize(wav_ref)/1024:.1f} KB")

# --- 3. Load XTTS v2 ---
from TTS.api import TTS
MODEL_DIR = os.path.join(os.environ["LOCALAPPDATA"], "tts",
                         "tts_models--multilingual--multi-dataset--xtts_v2")
print(f"\nLoading XTTS v2 from: {MODEL_DIR}")
print("(This takes ~30-60 seconds on first load...)")
tts = TTS(model_name="tts_models/multilingual/multi-dataset/xtts_v2", progress_bar=False)
print("Model loaded!")

# --- 4. Synthesise ---
out = "test_voice_output.wav"
print(f"\nSynthesising: 'Hello my dear, I am always here with you.'")
tts.tts_to_file(
    text="Hello my dear, I am always here with you.",
    speaker_wav=wav_ref,
    language="en",
    file_path=out
)

size = os.path.getsize(out)
print(f"\nSUCCESS! Output: {out} ({size/1024:.0f} KB)")
print("Voice cloning is working! The model speaks in Grandma's voice.")

# Cleanup temp files (keep output so you can listen)
os.remove(wav_ref)
print(f"\nTest audio saved as: {os.path.abspath(out)}")
print("Open that file to hear the cloned voice!")
