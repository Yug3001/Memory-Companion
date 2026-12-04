from pydantic import BaseModel, EmailStr, field_validator, model_validator
from typing import Optional, List
from datetime import datetime


# ── Auth ──────────────────────────────────────────────────────────────────────
class UserRegister(BaseModel):
    email: EmailStr
    name: str
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    email: str
    name: str
    created_at: datetime
    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut


# ── Legacy Profile ─────────────────────────────────────────────────────────────
class ProfileCreate(BaseModel):
    name: str
    relation_type: str
    birth_date: Optional[str] = None
    death_date: Optional[str] = None
    about: Optional[str] = None

    @model_validator(mode='before')
    @classmethod
    def normalise_keys(cls, values):
        """Accept 'relationship' as an alias for 'relation_type' from the frontend."""
        if isinstance(values, dict):
            if 'relation_type' not in values and 'relationship' in values:
                values['relation_type'] = values.pop('relationship')
        return values

    @field_validator('birth_date', 'death_date', 'about', mode='before')
    @classmethod
    def empty_str_to_none(cls, v):
        """Convert empty strings from HTML forms to None so the DB stores NULL."""
        if isinstance(v, str) and v.strip() == '':
            return None
        return v

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    relation_type: Optional[str] = None
    birth_date: Optional[str] = None
    death_date: Optional[str] = None
    about: Optional[str] = None

    @model_validator(mode='before')
    @classmethod
    def normalise_keys(cls, values):
        """Accept 'relationship' as an alias for 'relation_type' from the frontend."""
        if isinstance(values, dict):
            if 'relation_type' not in values and 'relationship' in values:
                values['relation_type'] = values.pop('relationship')
        return values

    @field_validator('name', 'relation_type', 'birth_date', 'death_date', 'about', mode='before')
    @classmethod
    def empty_str_to_none(cls, v):
        """Convert empty strings from HTML forms to None so the DB stores NULL."""
        if isinstance(v, str) and v.strip() == '':
            return None
        return v

class PersonalityOut(BaseModel):
    speaking_style: Optional[str]
    favorite_phrases: Optional[List[str]]
    humor_style: Optional[str]
    values: Optional[List[str]]
    communication_habits: Optional[str]
    last_updated: Optional[datetime]
    class Config:
        from_attributes = True

class ProfileOut(BaseModel):
    id: int
    name: str
    relation_type: str
    birth_date: Optional[str]
    death_date: Optional[str]
    about: Optional[str]
    avatar_url: Optional[str]
    elevenlabs_voice_id: Optional[str]
    created_at: datetime
    personality: Optional[PersonalityOut]
    class Config:
        from_attributes = True


# ── Memory ────────────────────────────────────────────────────────────────────
class MemoryOut(BaseModel):
    id: int
    type: str
    original_filename: Optional[str]
    content: Optional[str]
    processed: bool
    created_at: datetime
    class Config:
        from_attributes = True


# ── Conversation & Messages ────────────────────────────────────────────────────
class ConversationCreate(BaseModel):
    legacy_profile_id: int
    title: Optional[str] = "New Conversation"
    wisdom_mode: Optional[bool] = False

class ConversationOut(BaseModel):
    id: int
    legacy_profile_id: int
    title: str
    wisdom_mode: bool
    created_at: datetime
    class Config:
        from_attributes = True

class MessageCreate(BaseModel):
    content: str

class MessageOut(BaseModel):
    id: int
    role: str
    content: str
    audio_url: Optional[str]
    sentiment_score: Optional[float]
    created_at: datetime
    class Config:
        from_attributes = True

class ChatResponse(BaseModel):
    message: MessageOut
    user_message: Optional[MessageOut] = None
    grief_alert: bool = False
    extracted_goal: Optional[str] = None
    extracted_reminder: Optional[str] = None


# ── Journal ───────────────────────────────────────────────────────────────────
class JournalCreate(BaseModel):
    title: str
    content: str
    legacy_profile_id: Optional[int] = None

class JournalOut(BaseModel):
    id: int
    title: str
    content: str
    ai_insight: Optional[str]
    sentiment_score: Optional[float]
    legacy_profile_id: Optional[int]
    created_at: datetime
    class Config:
        from_attributes = True


# ── Goals ─────────────────────────────────────────────────────────────────────
class MilestoneCreate(BaseModel):
    title: str

class MilestoneOut(BaseModel):
    id: int
    title: str
    completed: bool
    created_at: datetime
    class Config:
        from_attributes = True

class GoalCreate(BaseModel):
    title: str
    description: Optional[str] = None
    milestones: Optional[List[str]] = []

class GoalOut(BaseModel):
    id: int
    title: str
    description: Optional[str]
    status: str
    source: str
    created_at: datetime
    milestones: List[MilestoneOut] = []
    class Config:
        from_attributes = True


# ── Reminders ─────────────────────────────────────────────────────────────────
class ReminderCreate(BaseModel):
    content: str
    due_date: Optional[str] = None

class ReminderOut(BaseModel):
    id: int
    content: str
    due_date: Optional[str]
    completed: bool
    source: str
    created_at: datetime
    class Config:
        from_attributes = True


# ── Special Dates ─────────────────────────────────────────────────────────────
class DateCreate(BaseModel):
    title: str
    date: str  # MM-DD
    type: Optional[str] = "other"

class DateOut(BaseModel):
    id: int
    title: str
    date: str
    type: str
    ai_message: Optional[str]
    legacy_profile_id: int
    created_at: datetime
    class Config:
        from_attributes = True


# ── Mood ──────────────────────────────────────────────────────────────────────
class MoodOut(BaseModel):
    id: int
    sentiment_score: float
    note: Optional[str]
    created_at: datetime
    class Config:
        from_attributes = True
