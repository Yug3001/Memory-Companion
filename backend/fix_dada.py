import sys
sys.stdout.reconfigure(encoding='utf-8')
from database import SessionLocal
import models

db = SessionLocal()

print("=" * 60)
print("STEP 1: Checking conversation history for My Dada")
print("=" * 60)
convs = db.query(models.Conversation).join(models.LegacyProfile).filter(
    models.LegacyProfile.id == 4
).all()

contaminated_msgs = 0
for c in convs:
    print(f"\nConversation {c.id}: {c.title}")
    msgs = db.query(models.Message).filter(models.Message.conversation_id == c.id).all()
    for m in msgs:
        content = m.content or ""
        has_non_ascii = any(ord(ch) > 127 for ch in content)
        snippet = content[:80]
        print(f"  msg {m.id} [{m.role}] non-ascii={has_non_ascii}: {repr(snippet)}")
        if has_non_ascii and m.role == "assistant":
            contaminated_msgs += 1
            # Clean the stored message — strip non-ASCII
            cleaned = "".join(c for c in content if ord(c) <= 126 or c in "\n\r\t")
            # Also strip orphan patterns like "تو ششہ ,"
            import re
            cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
            m.content = cleaned
            print(f"    -> CLEANED to: {repr(cleaned[:80])}")

print(f"\nTotal contaminated messages fixed: {contaminated_msgs}")

print("\n" + "=" * 60)
print("STEP 2: Verifying personality for My Dada")
print("=" * 60)
p = db.query(models.LegacyProfile).filter(models.LegacyProfile.id == 4).first()
if p and p.personality:
    has_bad = any(ord(c) > 127 for c in (p.personality.speaking_style or ""))
    print(f"Speaking style has non-ascii: {has_bad}")
    print(f"Favorite phrases: {p.personality.favorite_phrases}")
    if has_bad:
        p.personality.speaking_style = "Warm, wise, loving, and encouraging with gentle grandfatherly affection"
    # Remove any phrase that has non-ascii chars
    cleaned_phrases = [
        ph for ph in (p.personality.favorite_phrases or [])
        if not any(ord(c) > 127 for c in ph)
    ]
    if not cleaned_phrases:
        cleaned_phrases = [
            "God bless you, my child",
            "I am always here for you",
            "Keep your head high and stay strong",
            "You make me proud"
        ]
    p.personality.favorite_phrases = cleaned_phrases
    print(f"Cleaned phrases: {cleaned_phrases}")

print("\n" + "=" * 60)
print("STEP 3: Checking voice reference")
print("=" * 60)
import os
if p:
    vr = p.elevenlabs_voice_id
    print(f"Voice ref: {vr}")
    if vr and os.path.exists(vr):
        size = os.path.getsize(vr)
        print(f"File exists: YES, {size:,} bytes ({size/1024:.1f} KB)")
    else:
        print("File missing! Searching for valid voice memories...")
        mems = db.query(models.Memory).filter(
            models.Memory.legacy_profile_id == 4,
            models.Memory.type == "voice"
        ).all()
        for m in mems:
            if m.file_path and os.path.exists(m.file_path):
                sz = os.path.getsize(m.file_path)
                print(f"  Found: {m.file_path} ({sz:,} bytes)")
                if sz > 8192:
                    p.elevenlabs_voice_id = m.file_path
                    print(f"  -> Set as new voice reference!")
                    break

db.commit()
db.close()
print("\nAll fixes applied and committed to DB!")
