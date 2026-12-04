import asyncio, os, sys
os.environ["KMP_DUPLICATE_LIB_OK"] = "TRUE"
os.environ["COQUI_TOS_AGREED"] = "1"
sys.path.insert(0, ".")

from services.voice_service import _ensure_wav_for_xtts, _get_tts

VOICE_REF  = r"uploads\a7721c28-474c-4897-9d37-70b17e010535.ogg"
TEXT       = "Wishing you a very Happy Birthday Mummy. Love you so much!"
OUTPUT     = "param_new.wav"

async def main():
    print(f"Reference: {VOICE_REF} ({os.path.getsize(VOICE_REF):,} bytes)")
    print(f"Text: {TEXT}")
    print("Preparing reference audio...")

    ref_wav = _ensure_wav_for_xtts(VOICE_REF)
    if not ref_wav:
        print("ERROR: Could not convert reference audio!")
        return
    print(f"Reference WAV: {ref_wav} ({os.path.getsize(ref_wav):,} bytes)")

    print("Loading XTTS v2 model...")
    tts = _get_tts()
    print("Model ready. Synthesising...")

    loop = asyncio.get_event_loop()
    await loop.run_in_executor(
        None,
        lambda: tts.tts_to_file(
            text=TEXT,
            speaker_wav=ref_wav,
            language="en",
            file_path=OUTPUT,
            temperature=0.68,
            repetition_penalty=5.0,
            sound_norm_refs=True,
        )
    )

    if os.path.exists(OUTPUT):
        sz = os.path.getsize(OUTPUT)
        duration_approx = sz / (22050 * 2)   # 16-bit mono WAV estimate
        print(f"\n{'='*50}")
        print(f"SUCCESS! param_new.wav generated!")
        print(f"  Size    : {sz:,} bytes ({sz/1024:.1f} KB)")
        print(f"  Duration: ~{duration_approx:.1f} seconds")
        print(f"  Path    : {os.path.abspath(OUTPUT)}")
        print(f"{'='*50}")
        print("Open param_new.wav to hear Param's cloned voice!")
    else:
        print("ERROR: Output file not created!")

    # Cleanup temp ref
    if ref_wav and ref_wav != VOICE_REF and os.path.exists(ref_wav):
        os.remove(ref_wav)

asyncio.run(main())
