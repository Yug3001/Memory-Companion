"""
Download XTTS v2 model files directly from HuggingFace using snapshot_download.
This method:
  - Resumes automatically if connection drops
  - Downloads each file independently (no single giant zip)
  - Saves to the exact path Coqui TTS expects
"""
import os, sys
os.environ["KMP_DUPLICATE_LIB_OK"] = "TRUE"
os.environ["COQUI_TOS_AGREED"] = "1"

from huggingface_hub import snapshot_download

CACHE_DIR = os.path.join(os.environ["LOCALAPPDATA"], "tts",
                         "tts_models--multilingual--multi-dataset--xtts_v2")
os.makedirs(CACHE_DIR, exist_ok=True)

print(f"Downloading XTTS v2 → {CACHE_DIR}")
print("This downloads ~1.9 GB. Resumes automatically if interrupted.\n")

snapshot_download(
    repo_id="coqui/XTTS-v2",
    local_dir=CACHE_DIR,
    local_dir_use_symlinks=False,   # copy actual files, no symlinks
    resume_download=True,
    ignore_patterns=["*.gitattributes", "*.md", "*.txt", "LICENSE*"],
)

# Verify key files exist
key_files = ["model.pth", "config.json", "vocab.json", "speakers_xtts.pth"]
print("\nVerification:")
all_ok = True
for f in key_files:
    path = os.path.join(CACHE_DIR, f)
    if os.path.exists(path):
        mb = os.path.getsize(path) / (1024*1024)
        print(f"  ✓ {f}  ({mb:.1f} MB)")
    else:
        print(f"  ✗ {f}  MISSING")
        all_ok = False

if all_ok:
    print("\nAll model files present. XTTS v2 is ready!")
else:
    print("\nSome files missing — re-run this script.")
    sys.exit(1)
