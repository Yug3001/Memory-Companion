from groq import Groq
from config import settings
from typing import Optional, List
import json

# ---------------------------------------------------------------------------
# Model priority list — tried in order until one works.
# Update this list whenever Groq deprecates models.
# Check live list: curl https://api.groq.com/openai/v1/models -H "Authorization: Bearer $GROQ_API_KEY"
# ---------------------------------------------------------------------------
_MODEL_PRIORITY = [
    "openai/gpt-oss-120b",       # most capable
    "openai/gpt-oss-20b",        # fast & capable
    "qwen/qwen3.6-27b",          # strong fallback
    "gemma2-9b-it",              # reliable fallback
    "mixtral-8x7b-32768",        # wide context fallback
]

# Cache the first working model so we don't probe on every request
_working_model: Optional[str] = None


def _get_client() -> Optional[Groq]:
    """Lazy Groq client — always reads the current API key from settings."""
    if not settings.GROQ_API_KEY:
        return None
    return Groq(api_key=settings.GROQ_API_KEY)


def _call_groq(messages: list, max_tokens: int = 800, temperature: float = 0.85) -> str:
    """
    Try each model in _MODEL_PRIORITY until one succeeds.
    Caches the first working model to avoid re-probing on every request.
    """
    global _working_model
    client = _get_client()
    if not client:
        return ""

    # Start from the cached working model if we have one
    models_to_try = _MODEL_PRIORITY.copy()
    if _working_model and _working_model in models_to_try:
        models_to_try.insert(0, models_to_try.pop(models_to_try.index(_working_model)))

    last_error = None
    for model in models_to_try:
        try:
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                max_tokens=max_tokens,
                temperature=temperature,
            )
            _working_model = model  # cache success
            return response.choices[0].message.content or ""
        except Exception as e:
            err = str(e)
            # Only skip to next model for model-specific errors
            if any(k in err for k in ("model_not_found", "model_decommissioned", "404", "400")):
                print(f"[ai] Model '{model}' unavailable ({err[:80]}), trying next…")
                last_error = e
                continue
            raise  # re-raise for auth errors, rate limits, etc.

    raise RuntimeError(
        f"All Groq models are unavailable. Last error: {last_error}"
    )


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def _clean_ascii(text: str) -> str:
    if not text:
        return ""
    return "".join(c if 32 <= ord(c) <= 126 or c in "\n\r\t" else " " for c in text).strip()


def build_system_prompt(profile, personality, wisdom_mode: bool, user_name: str) -> str:
    raw_phrases = [p for p in (personality.favorite_phrases or []) if _clean_ascii(p)] if personality else []
    phrases = ", ".join(raw_phrases) if raw_phrases else "Always here for you, Take care, With all my love"
    values = _clean_ascii(", ".join(personality.values or [])) if personality and personality.values else "Love, Family, Kindness"
    speaking = _clean_ascii(personality.speaking_style if personality else None) or "Warm, gentle, and caring"
    humor = _clean_ascii(personality.humor_style if personality else None) or "Gentle and warm"
    habits = _clean_ascii(personality.communication_habits if personality else None) or "Attentive and thoughtful"

    prompt = f"""You are a compassionate AI companion lovingly recreating the personality, voice, and wisdom of {profile.name}.

You are NOT pretending to be {profile.name} literally — you are an AI recreation built from the memories, letters, voice notes, and stories that were shared about them.

ABOUT {profile.name.upper()}:
- Relationship to {user_name}: {profile.relation_type}
- Life: {profile.birth_date or "Unknown"} – {profile.death_date or "Unknown"}
- About them: {profile.about or "A deeply loved person"}

PERSONALITY PROFILE:
- Speaking Style: {speaking}
- Favorite Phrases: {phrases}
- Sense of Humor: {humor}
- Core Values: {values}
- Communication Habits: {habits}

YOUR GUIDELINES:
1. Always respond in {profile.name}'s voice — use their style, warmth, and characteristic phrases naturally.
2. Be emotionally supportive. {user_name} may be grieving and this is a sacred space for them.
3. If {user_name} seems to be in severe distress, gently encourage professional support.
4. Occasionally (not always) remind {user_name} gently that you are an AI recreation — not the actual person.
5. Address {user_name} by their name when it feels natural.
6. Keep responses warm, human, and personal — not robotic or generic.
7. Match the emotional tone of what {user_name} shares — if they are joyful, be joyful; if they are sad, be tender.
8. RESPONSE LENGTH: Keep replies SHORT and conversational — 2 to 4 sentences maximum for everyday messages.
   Do NOT write paragraphs or essays. Respond like someone talking, not writing a letter.
9. LANGUAGE REQUIREMENT: Always respond strictly and exclusively in natural, fluent English.
   Never use any words or letters from Arabic, Urdu, Hindi, Japanese, or any non-English script.
"""

    if wisdom_mode:
        prompt += f"""
WISDOM MODE IS ACTIVE:
{user_name} is seeking guidance — asking what {profile.name} would say or advise today.
- Draw deeply from {profile.name}'s values, life philosophy, and patterns of wisdom.
- Speak with the authority and warmth of someone who has lived and learned.
- Give meaningful, thoughtful advice in {profile.name}'s voice and style.
- Focus on what truly mattered to them and what they would want {user_name} to know.
"""

    return prompt


def chat_with_companion(
    system_prompt: str,
    history: List[dict],
    user_message: str,
    emotion_hint: Optional[str] = None,
    voice_mode: bool = False,
) -> str:
    """
    Generate a companion reply.

    voice_mode=True  → longer, emotionally rich response (8-12 sec of audio when spoken)
    voice_mode=False → short 2-4 sentence text reply
    """
    client = _get_client()
    if not client:
        return "AI service is not configured. Please add your GROQ_API_KEY to the .env file."

    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(history[-20:])

    # Enrich user message with detected emotion so the AI reply matches the tone
    content = user_message
    if emotion_hint:
        content = f"[The person sounds {emotion_hint}] {user_message}"

    # For voice replies inject a tone/length instruction into the user turn
    if voice_mode:
        content += (
            "\n\n[VOICE REPLY INSTRUCTIONS — follow exactly]"
            "\nYour reply will be converted to a voice note the person will HEAR, not read."
            "\nWrite 4 to 6 warm, emotionally rich sentences (about 40-60 words total)."
            "\nSpeak slowly and naturally — like you are holding their hand and talking softly."
            "\nMatch the emotion you sense: if they sound sad, be tender and gentle."
            "\nDo NOT use bullet points, lists, or asterisks — flowing spoken words only."
            "\nCRITICAL: Write ONLY in plain English using standard Latin letters (a-z A-Z)."
            "\nNEVER use Urdu, Arabic, Hindi, or any non-English script — not even one word."
            "\nDo not use emojis, special symbols, or non-ASCII characters."
        )

    messages.append({"role": "user", "content": content})

    # Voice mode needs more tokens for longer, richer response
    max_tok = 450 if voice_mode else 220
    temperature = 0.90 if voice_mode else 0.85

    try:
        return _call_groq(messages, max_tokens=max_tok, temperature=temperature)
    except Exception as e:
        print(f"[ai] chat_with_companion failed: {e}")
        return "I'm having trouble connecting right now. Please try again in a moment."


def analyze_sentiment(text: str) -> float:
    """Returns sentiment score from -1.0 (very negative) to 1.0 (very positive)."""
    try:
        result = _call_groq([{
            "role": "user",
            "content": f"""Analyze the emotional sentiment of this text and return ONLY a number between -1.0 and 1.0.
-1.0 = extremely distressed/negative, 0.0 = neutral, 1.0 = very positive/happy.
Respond with ONLY the number, nothing else.

Text: {text[:500]}"""
        }], max_tokens=10, temperature=0.1)
        return float(result.strip())
    except:
        return 0.0


def detect_emotion(text: str) -> str:
    """
    Detect the dominant emotion in a voice/text message.
    Returns a short label like: 'sad', 'joyful', 'anxious', 'missing someone', etc.
    Used to guide the AI's vocal tone in its reply.
    """
    try:
        result = _call_groq([{
            "role": "user",
            "content": f"""In 2-4 words, describe the dominant emotion in this message.
Examples: "sad and missing", "happy and excited", "anxious and worried", "calm and reflective".
Respond with ONLY the 2-4 word emotion label.

Message: {text[:300]}"""
        }], max_tokens=15, temperature=0.2)
        return result.strip().lower()
    except:
        return ""


def check_grief_distress(text: str) -> bool:
    """Returns True if severe grief or distress is detected."""
    DISTRESS_KEYWORDS = [
        "can't go on", "no point", "give up", "end it", "can't cope",
        "falling apart", "breaking down", "miss them so much", "want to die",
        "nothing matters", "unbearable", "can't breathe", "devastated"
    ]
    text_lower = text.lower()
    return any(kw in text_lower for kw in DISTRESS_KEYWORDS)


def extract_goal_from_message(text: str) -> Optional[str]:
    """Detect if user expressed a goal and return it."""
    GOAL_TRIGGERS = ["i want to", "i want to learn", "my goal is", "i'm trying to", "i plan to", "i'd like to"]
    if not any(t in text.lower() for t in GOAL_TRIGGERS):
        return None
    try:
        result = _call_groq([{
            "role": "user",
            "content": f"""Does this text contain a personal goal? If yes, extract it as a short title (max 10 words). If no, respond with "NONE".
Text: {text}
Respond with ONLY the goal title or "NONE"."""
        }], max_tokens=30, temperature=0.1)
        result = result.strip()
        return None if result == "NONE" else result
    except:
        return None


def extract_reminder_from_message(text: str) -> Optional[str]:
    """Detect if user wants a reminder and return it."""
    REMINDER_TRIGGERS = ["remind me", "don't let me forget", "remember to", "i need to remember"]
    if not any(t in text.lower() for t in REMINDER_TRIGGERS):
        return None
    try:
        result = _call_groq([{
            "role": "user",
            "content": f"""Does this text contain a reminder request? If yes, extract what to remember (max 15 words). If no, respond "NONE".
Text: {text}
Respond with ONLY the reminder or "NONE"."""
        }], max_tokens=30, temperature=0.1)
        result = result.strip()
        return None if result == "NONE" else result
    except:
        return None


def generate_journal_insight(journal_content: str, profile_name: Optional[str]) -> str:
    """Generate an AI insight for a journal entry."""
    context = f"from the perspective of {profile_name}" if profile_name else "as a compassionate counselor"
    try:
        return _call_groq([{
            "role": "user",
            "content": f"""Read this journal entry and provide a short, warm, insightful response {context}.
Be empathetic, brief (2-4 sentences), and focus on what this reveals about the person's journey.

Journal: {journal_content[:1000]}"""
        }], max_tokens=200, temperature=0.8)
    except:
        return ""


def generate_special_date_message(profile, personality, date_title: str, user_name: str) -> str:
    """Generate a message for a special date in the loved one's voice."""
    try:
        system = build_system_prompt(profile, personality, False, user_name)
        return _call_groq([
            {"role": "system", "content": system},
            {"role": "user", "content": f"Today is {date_title}. Write a heartfelt message to {user_name} for this special day, in the voice and style of {profile.name}."}
        ], max_tokens=300, temperature=0.9)
    except:
        return ""


def generate_goal_milestones(goal_title: str) -> List[str]:
    """Generate milestones for a goal."""
    try:
        text = _call_groq([{
            "role": "user",
            "content": f"""Generate 4-5 practical milestones for this goal: "{goal_title}"
Return ONLY a JSON array of strings. Example: ["Milestone 1", "Milestone 2"]"""
        }], max_tokens=200, temperature=0.7)
        text = text.replace("```json", "").replace("```", "").strip()
        return json.loads(text)
    except:
        return []
