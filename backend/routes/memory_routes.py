from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.orm import Session
from database import get_db
import models, schemas, auth
from services.voice_service import determine_memory_type, extract_text_from_file, clone_voice
from services.personality_service import extract_personality
from config import settings
import os, uuid, aiofiles

router = APIRouter(prefix="/api/memories", tags=["memories"])


async def process_memory_background(memory_id: int, db_factory):
    """Background task: extract text and update personality."""
    db = db_factory()
    try:
        memory = db.query(models.Memory).filter(models.Memory.id == memory_id).first()
        if not memory:
            return

        # Extract text content
        if memory.file_path and memory.type != "image":
            content = extract_text_from_file(
                memory.file_path, memory.type, memory.original_filename or ""
            )
            memory.content = content[:10000] if content else None

        memory.processed = True
        db.commit()

        # Re-extract personality from all memories
        extract_personality(db, memory.legacy_profile_id)
    finally:
        db.close()


@router.post("/{profile_id}/upload", response_model=schemas.MemoryOut)
async def upload_memory(
    profile_id: int,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    profile = db.query(models.LegacyProfile).filter(
        models.LegacyProfile.id == profile_id,
        models.LegacyProfile.user_id == current_user.id
    ).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    # Save file
    ext = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "bin"
    filename = f"{uuid.uuid4()}.{ext}"
    file_path = os.path.join(settings.UPLOAD_DIR, filename)

    async with aiofiles.open(file_path, "wb") as f:
        content = await file.read()
        await f.write(content)

    memory_type = determine_memory_type(file.filename)

    memory = models.Memory(
        legacy_profile_id=profile_id,
        type=memory_type,
        file_path=file_path,
        original_filename=file.filename,
        processed=False,
    )
    db.add(memory)
    db.commit()
    db.refresh(memory)

    # ── Auto-set voice reference immediately when a voice file is uploaded ────
    # This means no separate "Clone Voice" button click is needed.
    if memory_type == "voice":
        # Gather ALL voice memories for this profile (including the new one)
        all_voice = db.query(models.Memory).filter(
            models.Memory.legacy_profile_id == profile_id,
            models.Memory.type == "voice",
        ).all()
        audio_paths = [m.file_path for m in all_voice if m.file_path and os.path.exists(m.file_path)]
        best_ref = await clone_voice(audio_paths, profile.name)
        if best_ref:
            profile.elevenlabs_voice_id = best_ref
            db.commit()
            print(f"[memory] Voice reference auto-set for '{profile.name}': {best_ref}")

    from database import SessionLocal
    background_tasks.add_task(process_memory_background, memory.id, SessionLocal)

    return memory


@router.post("/{profile_id}/text", response_model=schemas.MemoryOut)
async def add_text_memory(
    profile_id: int,
    background_tasks: BackgroundTasks,
    data: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Add a plain text memory (story, letter typed manually)."""
    profile = db.query(models.LegacyProfile).filter(
        models.LegacyProfile.id == profile_id,
        models.LegacyProfile.user_id == current_user.id
    ).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    memory = models.Memory(
        legacy_profile_id=profile_id,
        type=data.get("type", "text"),
        content=data.get("content", "")[:10000],
        original_filename="manual_entry.txt",
        processed=True,
    )
    db.add(memory)
    db.commit()
    db.refresh(memory)

    from database import SessionLocal
    background_tasks.add_task(extract_personality, db, profile_id)

    return memory


@router.get("/{profile_id}", response_model=list[schemas.MemoryOut])
def list_memories(
    profile_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    profile = db.query(models.LegacyProfile).filter(
        models.LegacyProfile.id == profile_id,
        models.LegacyProfile.user_id == current_user.id
    ).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return db.query(models.Memory).filter(
        models.Memory.legacy_profile_id == profile_id
    ).order_by(models.Memory.created_at.desc()).all()


@router.delete("/{profile_id}/{memory_id}")
def delete_memory(
    profile_id: int,
    memory_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    memory = db.query(models.Memory).filter(models.Memory.id == memory_id).first()
    if not memory or memory.legacy_profile_id != profile_id:
        raise HTTPException(status_code=404, detail="Memory not found")
    if memory.file_path and os.path.exists(memory.file_path):
        os.remove(memory.file_path)
    db.delete(memory)
    db.commit()
    return {"message": "Memory deleted"}


@router.post("/{profile_id}/clone-voice")
async def clone_profile_voice(
    profile_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Select the best uploaded voice recording as the reference for Coqui XTTS v2 cloning."""
    profile = db.query(models.LegacyProfile).filter(
        models.LegacyProfile.id == profile_id,
        models.LegacyProfile.user_id == current_user.id
    ).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    audio_memories = db.query(models.Memory).filter(
        models.Memory.legacy_profile_id == profile_id,
        models.Memory.type == "voice"
    ).all()

    if len(audio_memories) < 1:
        raise HTTPException(status_code=400, detail="Upload at least one voice recording first")

    audio_paths = [m.file_path for m in audio_memories if m.file_path]
    voice_ref_path = await clone_voice(audio_paths, profile.name)

    if voice_ref_path:
        # Store the local file path in the same column (no schema change needed)
        profile.elevenlabs_voice_id = voice_ref_path
        db.commit()
        return {"message": "Voice reference saved successfully", "voice_id": voice_ref_path}
    else:
        raise HTTPException(status_code=500, detail="Could not locate a valid reference audio file.")
