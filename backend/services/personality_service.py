from groq import Groq
from config import settings
from sqlalchemy.orm import Session
import models
import json
from datetime import datetime

# Use the same model priority list as ai_service so they stay in sync
_MODEL_PRIORITY = [
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.6-27b",
    "gemma2-9b-it",
    "mixtral-8x7b-32768",
]
_working_model = None


def _get_client():
    if not settings.GROQ_API_KEY:
        return None
    return Groq(api_key=settings.GROQ_API_KEY)


def _call_groq(messages: list, max_tokens: int = 600, temperature: float = 0.3) -> str:
    global _working_model
    client = _get_client()
    if not client:
        return ""

    models_to_try = _MODEL_PRIORITY.copy()
    if _working_model and _working_model in models_to_try:
        models_to_try.insert(0, models_to_try.pop(models_to_try.index(_working_model)))

    last_error = None
    for model in models_to_try:
        try:
            response = client.chat.completions.create(
                model=model, messages=messages,
                max_tokens=max_tokens, temperature=temperature,
            )
            _working_model = model
            return response.choices[0].message.content or ""
        except Exception as e:
            err = str(e)
            if any(k in err for k in ("model_not_found", "model_decommissioned", "404", "400")):
                print(f"[personality] Model '{model}' unavailable, trying next…")
                last_error = e
                continue
            raise
    print(f"[personality] All models failed: {last_error}")
    return ""


EXTRACTION_PROMPT = """
You are analyzing personal writings, conversations, and stories from the life of {name} to build a personality profile.

Based on the following content, extract key personality traits:

Content to analyze:
{content}

Respond ONLY with a valid JSON object in this exact format (no markdown, no extra text):
{{
  "speaking_style": "2-3 sentences describing how they construct sentences, formal vs casual, distinctive patterns",
  "favorite_phrases": ["phrase1", "phrase2", "phrase3", "phrase4", "phrase5"],
  "humor_style": "1-2 sentences about their sense of humor",
  "values": ["value1", "value2", "value3", "value4", "value5"],
  "communication_habits": "2-3 sentences about how they typically communicate, show care, open/close conversations"
}}
"""


def parse_whatsapp_chat(content: str, person_name: str) -> str:
    """Extract messages from a specific person in WhatsApp export."""
    lines = content.split("\n")
    person_messages = []
    for line in lines:
        if f"{person_name}:" in line or f"] {person_name}:" in line:
            if ":" in line:
                parts = line.split(":", 2)
                if len(parts) >= 3:
                    person_messages.append(parts[2].strip())
                elif len(parts) == 2:
                    person_messages.append(parts[1].strip())
    return "\n".join(person_messages[:200])


def extract_personality(db: Session, legacy_profile_id: int):
    """Main function to extract/update personality from all processed memories."""
    client = _get_client()
    if not client:
        return

    profile = db.query(models.LegacyProfile).filter(
        models.LegacyProfile.id == legacy_profile_id
    ).first()
    if not profile:
        return

    memories = db.query(models.Memory).filter(
        models.Memory.legacy_profile_id == legacy_profile_id,
        models.Memory.processed == True,
        models.Memory.content != None,
    ).all()

    if not memories:
        return

    combined_content = "\n\n---\n\n".join([
        f"[{m.type.upper()}]\n{m.content[:1500]}"
        for m in memories if m.content
    ])[:8000]

    try:
        raw = _call_groq([{
            "role": "user",
            "content": EXTRACTION_PROMPT.format(
                name=profile.name,
                content=combined_content
            )
        }], max_tokens=600, temperature=0.3)

        raw = raw.replace("```json", "").replace("```", "").strip()
        data = json.loads(raw)

        def _clean_s(val):
            if not val:
                return ""
            return "".join(c for c in str(val) if 32 <= ord(c) <= 126 or c in "\n\r\t").strip()

        def _clean_l(val):
            if not isinstance(val, list):
                return []
            return [_clean_s(x) for x in val if _clean_s(x)]

        speaking_style = _clean_s(data.get("speaking_style")) or "Warm, gentle, and caring"
        favorite_phrases = _clean_l(data.get("favorite_phrases")) or ["Always here for you", "Take care"]
        humor_style = _clean_s(data.get("humor_style")) or "Gentle and warm"
        values = _clean_l(data.get("values")) or ["Family", "Love", "Kindness"]
        communication_habits = _clean_s(data.get("communication_habits")) or "Attentive and thoughtful"

        personality = db.query(models.PersonalityProfile).filter(
            models.PersonalityProfile.legacy_profile_id == legacy_profile_id
        ).first()

        if personality:
            personality.speaking_style = speaking_style
            personality.favorite_phrases = favorite_phrases
            personality.humor_style = humor_style
            personality.values = values
            personality.communication_habits = communication_habits
            personality.last_updated = datetime.utcnow()
        else:
            personality = models.PersonalityProfile(
                legacy_profile_id=legacy_profile_id,
                speaking_style=speaking_style,
                favorite_phrases=favorite_phrases,
                humor_style=humor_style,
                values=values,
                communication_habits=communication_habits,
            )
            db.add(personality)

        db.commit()
        print(f"[personality] Extracted profile for '{profile.name}'")
    except Exception as e:
        print(f"Personality extraction error: {e}")
