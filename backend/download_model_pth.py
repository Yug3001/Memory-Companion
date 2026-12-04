"""
Download only the missing model.pth file for XTTS v2.
All other files already exist. This uses hf_hub_download with resume.
"""
import os, sys

CACHE_DIR = os.path.join(os.environ["LOCALAPPDATA"], "tts",
                         "tts_models--multilingual--multi-dataset--xtts_v2")

target = os.path.join(CACHE_DIR, "model.pth")
if os.path.exists(target):
    mb = os.path.getsize(target) / (1024*1024)
    print(f"model.pth already exists: {mb:.0f} MB")
    if mb > 1800:
        print("Complete! Nothing to do.")
        sys.exit(0)
    else:
        print("Incomplete — re-downloading...")
        os.remove(target)

print(f"Downloading model.pth (1.87 GB) to:\n  {CACHE_DIR}\n")
print("This RESUMES automatically if interrupted. Just re-run if needed.\n")

from huggingface_hub import hf_hub_download

downloaded = hf_hub_download(
    repo_id="coqui/XTTS-v2",
    filename="model.pth",
    local_dir=CACHE_DIR,
    local_dir_use_symlinks=False,
    resume_download=True,
)

size_mb = os.path.getsize(downloaded) / (1024*1024)
print(f"\nDone! model.pth = {size_mb:.0f} MB")

if size_mb > 1800:
    print("\nAll XTTS v2 model files complete. Voice cloning is ready!")
else:
    print("\nWARNING: file seems small, re-run this script.")
