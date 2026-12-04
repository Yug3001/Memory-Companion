from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.orm import Session
from database import get_db
import models, schemas, auth
from services.ai_service import (
    build_system_prompt, chat_with_companion, analyze_sentiment,
    check_grief_distress, extract_goal_from_message, extract_reminder_from_message,
    detect_emotion,
)
from services.voice_service import transcribe_audio, text_to_speech
from config import settings
import os, uuid, aiofiles
from datetime import datetime

router = APIRouter(prefix="/api/chat", tags=["chat"])


def _ascii_only(text: str) -> str:
    """Strip non-ASCII characters to keep AI history free of foreign-script contamination."""
    if not text:
        return ""
    import re
    cleaned = "".join(c for c in text if ord(c) <= 126 or c in "\n\r\t")
    cleaned = re.sub(r" {2,}", " ", cleaned).strip()
    return cleaned


def get_conversation_history(conversation_id: int, db: Session) -> list:
    messages = db.query(models.Message).filter(
        models.Message.conversation_id == conversation_id
    ).order_by(models.Message.created_at.asc()).all()
    return [
        {"role": m.role, "content": _ascii_only(m.content or "")}
        for m in messages[-20:]
    ]


# ── Conversations ──────────────────────────────────────────────────────────────

@router.get("/conversations", response_model=list[schemas.ConversationOut])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    return db.query(models.Conversation).filter(
        models.Conversation.user_id == current_user.id
    ).order_by(models.Conversation.created_at.desc()).all()


@router.post("/conversations", response_model=schemas.ConversationOut)
def create_conversation(
    data: schemas.ConversationCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    profile = db.query(models.LegacyProfile).filter(
        models.LegacyProfile.id == data.legacy_profile_id,
        models.LegacyProfile.user_id == current_user.id
    ).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    conv = models.Conversation(
        user_id=current_user.id,
        legacy_profile_id=data.legacy_profile_id,
        title=data.title or f"Conversation with {profile.name}",
        wisdom_mode=data.wisdom_mode or False,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


@router.get("/conversations/{conv_id}/messages", response_model=list[schemas.MessageOut])
def get_messages(
    conv_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    conv = db.query(models.Conversation).filter(
        models.Conversation.id == conv_id,
        models.Conversation.user_id == current_user.id
    ).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return db.query(models.Message).filter(
        models.Message.conversation_id == conv_id
    ).order_by(models.Message.created_at.asc()).all()


# ── Text message ───────────────────────────────────────────────────────────────

@router.post("/conversations/{conv_id}/message", response_model=schemas.ChatResponse)
async def send_message(
    conv_id: int,
    data: schemas.MessageCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    conv = db.query(models.Conversation).filter(
        models.Conversation.id == conv_id,
        models.Conversation.user_id == current_user.id
    ).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    profile = conv.profile
    personality = profile.personality

    # Save user message
    user_msg = models.Message(
        conversation_id=conv_id,
        role="user",
        content=data.content,
    )
    db.add(user_msg)
    db.commit()

    # Build AI response (short text version)
    system_prompt = build_system_prompt(profile, personality, conv.wisdom_mode, current_user.name)
    history = get_conversation_history(conv_id, db)
    ai_text = chat_with_companion(system_prompt, history[:-1], data.content)

    sentiment = analyze_sentiment(data.content)
    ai_msg = models.Message(
        conversation_id=conv_id,
        role="assistant",
        content=ai_text,
        sentiment_score=sentiment,
    )

    # ── Voice response — only if a voice reference has been cloned ────────────
    audio_url = None
    voice_ref = profile.elevenlabs_voice_id

    if voice_ref and os.path.exists(voice_ref):
        # Re-generate a richer, longer AI reply specifically for the voice note
        ai_voice_text = chat_with_companion(
            system_prompt, history[:-1], data.content, voice_mode=True
        )
        print(f"[chat] Voice text ({len(ai_voice_text)} chars): {ai_voice_text[:80]}...")
        stem = str(uuid.uuid4())
        audio_path = os.path.join(settings.UPLOAD_DIR, f"{stem}.mp3")
        success = await text_to_speech(ai_voice_text, voice_ref, audio_path, emotion_hint="")
        if success:
            actual = audio_path if os.path.exists(audio_path) else audio_path.replace(".mp3", ".wav")
            audio_url = f"/uploads/{os.path.basename(actual)}"
            ai_msg.audio_url = audio_url
    elif not voice_ref:
        ai_msg.audio_url = None


    db.add(ai_msg)

    mood = models.MoodEntry(user_id=current_user.id, sentiment_score=sentiment)
    db.add(mood)
    db.commit()
    db.refresh(ai_msg)

    grief_alert = check_grief_distress(data.content)
    extracted_goal = extract_goal_from_message(data.content)
    extracted_reminder = extract_reminder_from_message(data.content)

    if extracted_goal:
        db.add(models.Goal(user_id=current_user.id, title=extracted_goal, source="chat"))
        db.commit()

    if extracted_reminder:
        db.add(models.Reminder(user_id=current_user.id, content=extracted_reminder, source="chat"))
        db.commit()

    # Build response — include voice_not_configured flag so frontend can warn
    response_data = schemas.ChatResponse(
        message=ai_msg,
        grief_alert=grief_alert,
        extracted_goal=extracted_goal,
        extracted_reminder=extracted_reminder,
    )

    # Attach voice warning if applicable
    if not voice_ref:
        response_data.__dict__["voice_warning"] = (
            f"⚠️ No voice note has been uploaded for {profile.name}. "
            f"Go to their Memories page and upload a voice recording to enable voice responses."
        )

    return response_data


# ── Voice message ──────────────────────────────────────────────────────────────

@router.post("/conversations/{conv_id}/voice-message", response_model=schemas.ChatResponse)
async def send_voice_message(
    conv_id: int,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    """
    Accept voice input → transcribe → detect emotion → generate AI reply
    in the cloned voice (if voice reference exists), otherwise return text only
    with a clear warning.
    """
    conv = db.query(models.Conversation).filter(
        models.Conversation.id == conv_id,
        models.Conversation.user_id == current_user.id
    ).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")

    # ── 1. Save incoming audio ────────────────────────────────────────────────
    allowed_exts = {"ogg", "webm", "mp3", "wav", "m4a", "aac", "flac", "opus"}
    ext = "webm"
    if file.filename and "." in file.filename:
        raw_ext = file.filename.rsplit(".", 1)[-1].lower()
        if raw_ext in allowed_exts:
            ext = raw_ext

    voice_filename = f"{uuid.uuid4()}.{ext}"
    audio_path = os.path.join(settings.UPLOAD_DIR, voice_filename)
    async with aiofiles.open(audio_path, "wb") as f:
        content_bytes = await file.read()
        await f.write(content_bytes)

    # ── 2. Transcribe ─────────────────────────────────────────────────────────
    transcribed = transcribe_audio(audio_path)

    if not transcribed or not transcribed.strip():
        raise HTTPException(
            status_code=400,
            detail="Could not understand the voice message. Please speak clearly and try again."
        )

    # ── 3. Detect emotion from what the user said (for tone-matched reply) ───
    emotion_hint = detect_emotion(transcribed)
    print(f"[chat] Detected emotion: '{emotion_hint}' from: '{transcribed[:80]}'")

    # ── 4. Save user message (with persistent audio URL) ──────────────────────
    profile = conv.profile
    personality = profile.personality
    system_prompt = build_system_prompt(profile, personality, conv.wisdom_mode, current_user.name)
    history = get_conversation_history(conv_id, db)

    user_audio_url = f"/uploads/{voice_filename}"
    user_msg = models.Message(
        conversation_id=conv_id,
        role="user",
        content=transcribed,
        audio_url=user_audio_url,
    )
    db.add(user_msg)
    db.commit()
    db.refresh(user_msg)

    # ── 5. Generate AI reply — emotion-aware ──────────────────────────────────
    # Short text reply stored in the chat bubble
    ai_text = chat_with_companion(
        system_prompt, history, transcribed,
        emotion_hint=emotion_hint,
    )
    # Longer, richer version generated for the actual voice note audio
    ai_voice_text = chat_with_companion(
        system_prompt, history, transcribed,
        emotion_hint=emotion_hint,
        voice_mode=True,
    )
    sentiment = analyze_sentiment(transcribed)

    ai_msg = models.Message(
        conversation_id=conv_id,
        role="assistant",
        content=ai_text,
        sentiment_score=sentiment,
    )

    # ── 6. Generate voice response — only if voice reference exists ───────────
    voice_ref = profile.elevenlabs_voice_id
    voice_warning = None
    audio_url = None

    if not voice_ref:
        # No voice memory uploaded — set clear warning for the frontend
        voice_warning = (
            f"⚠️ No voice recording has been uploaded for {profile.name}. "
            f"Please go to their Memories page and upload a voice note to enable "
            f"voice responses in chat."
        )
        print(f"[chat] Voice warning: no voice reference for profile {profile.id}")

    elif not os.path.exists(voice_ref):
        # Reference file was deleted or moved
        voice_warning = (
            f"⚠️ The voice reference for {profile.name} could not be found on disk. "
            f"Please re-upload their voice recording in the Memories page."
        )
        print(f"[chat] Voice reference missing on disk: {voice_ref}")

    else:
        # Voice reference exists — synthesise in the cloned voice using the longer emotional text
        stem = str(uuid.uuid4())
        ai_audio_path = os.path.join(settings.UPLOAD_DIR, f"{stem}.mp3")
        print(f"[chat] Voice text ({len(ai_voice_text)} chars): {ai_voice_text[:80]}...")
        success = await text_to_speech(
            ai_voice_text, voice_ref, ai_audio_path,
            emotion_hint=emotion_hint,
        )
        if success:
            actual = ai_audio_path if os.path.exists(ai_audio_path) else ai_audio_path.replace(".mp3", ".wav")
            audio_url = f"/uploads/{os.path.basename(actual)}"
            ai_msg.audio_url = audio_url
            print(f"[chat] Voice response: {audio_url}")
        else:
            voice_warning = (
                "⚠️ Voice synthesis failed. The text reply is still available above."
            )

    db.add(ai_msg)
    mood = models.MoodEntry(user_id=current_user.id, sentiment_score=sentiment)
    db.add(mood)
    db.commit()
    db.refresh(ai_msg)

    grief_alert = check_grief_distress(transcribed)

    return {
        "message": ai_msg,
        "user_message": user_msg,
        "grief_alert": grief_alert,
        "transcription": transcribed,
        "voice_warning": voice_warning,
    }


# ── Wisdom mode ────────────────────────────────────────────────────────────────

@router.put("/conversations/{conv_id}/wisdom-mode")
def toggle_wisdom_mode(
    conv_id: int,
    data: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    conv = db.query(models.Conversation).filter(
        models.Conversation.id == conv_id,
        models.Conversation.user_id == current_user.id
    ).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    conv.wisdom_mode = data.get("wisdom_mode", False)
    db.commit()
    return {"wisdom_mode": conv.wisdom_mode}


# ── Delete conversation ────────────────────────────────────────────────────────

@router.delete("/conversations/{conv_id}")
def delete_conversation(
    conv_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    conv = db.query(models.Conversation).filter(
        models.Conversation.id == conv_id,
        models.Conversation.user_id == current_user.id
    ).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    db.delete(conv)
    db.commit()
    return {"message": "Conversation deleted"}
