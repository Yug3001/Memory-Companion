from sqlalchemy import Column, Integer, String, Float, Boolean, Text, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    profiles = relationship("LegacyProfile", back_populates="user", cascade="all, delete")
    journals = relationship("JournalEntry", back_populates="user", cascade="all, delete")
    goals = relationship("Goal", back_populates="user", cascade="all, delete")
    reminders = relationship("Reminder", back_populates="user", cascade="all, delete")
    moods = relationship("MoodEntry", back_populates="user", cascade="all, delete")
    conversations = relationship("Conversation", back_populates="user", cascade="all, delete")


class LegacyProfile(Base):
    __tablename__ = "legacy_profiles"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    name = Column(String(255), nullable=False)
    relation_type = Column(String(100), nullable=False)  # parent, grandparent, sibling, friend, spouse, other
    birth_date = Column(String(20), nullable=True)
    death_date = Column(String(20), nullable=True)
    about = Column(Text, nullable=True)
    avatar_url = Column(String(512), nullable=True)
    elevenlabs_voice_id = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="profiles")
    memories = relationship("Memory", back_populates="profile", cascade="all, delete")
    personality = relationship("PersonalityProfile", back_populates="profile", uselist=False, cascade="all, delete")
    conversations = relationship("Conversation", back_populates="profile", cascade="all, delete")
    special_dates = relationship("SpecialDate", back_populates="profile", cascade="all, delete")
    journals = relationship("JournalEntry", back_populates="profile", cascade="all, delete")


class PersonalityProfile(Base):
    __tablename__ = "personality_profiles"
    id = Column(Integer, primary_key=True, index=True)
    legacy_profile_id = Column(Integer, ForeignKey("legacy_profiles.id"), nullable=False, unique=True)
    speaking_style = Column(Text, nullable=True)
    favorite_phrases = Column(JSON, default=list)
    humor_style = Column(Text, nullable=True)
    values = Column(JSON, default=list)
    communication_habits = Column(Text, nullable=True)
    raw_summary = Column(Text, nullable=True)
    last_updated = Column(DateTime, default=datetime.utcnow)

    profile = relationship("LegacyProfile", back_populates="personality")


class Memory(Base):
    __tablename__ = "memories"
    id = Column(Integer, primary_key=True, index=True)
    legacy_profile_id = Column(Integer, ForeignKey("legacy_profiles.id"), nullable=False)
    type = Column(String(50), nullable=False)  # voice, text, chat, letter, image
    file_path = Column(String(512), nullable=True)
    original_filename = Column(String(255), nullable=True)
    content = Column(Text, nullable=True)  # extracted/transcribed text
    processed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    profile = relationship("LegacyProfile", back_populates="memories")


class Conversation(Base):
    __tablename__ = "conversations"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    legacy_profile_id = Column(Integer, ForeignKey("legacy_profiles.id"), nullable=False)
    title = Column(String(255), default="New Conversation")
    wisdom_mode = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="conversations")
    profile = relationship("LegacyProfile", back_populates="conversations")
    messages = relationship("Message", back_populates="conversation", cascade="all, delete")


class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False)
    role = Column(String(20), nullable=False)  # user / assistant
    content = Column(Text, nullable=False)
    audio_url = Column(String(512), nullable=True)
    sentiment_score = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    conversation = relationship("Conversation", back_populates="messages")


class JournalEntry(Base):
    __tablename__ = "journal_entries"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    legacy_profile_id = Column(Integer, ForeignKey("legacy_profiles.id"), nullable=True)
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    ai_insight = Column(Text, nullable=True)
    sentiment_score = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="journals")
    profile = relationship("LegacyProfile", back_populates="journals")


class Goal(Base):
    __tablename__ = "goals"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String(20), default="active")  # active, completed, abandoned
    source = Column(String(20), default="manual")  # chat, manual
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="goals")
    milestones = relationship("Milestone", back_populates="goal", cascade="all, delete")


class Milestone(Base):
    __tablename__ = "milestones"
    id = Column(Integer, primary_key=True, index=True)
    goal_id = Column(Integer, ForeignKey("goals.id"), nullable=False)
    title = Column(String(255), nullable=False)
    completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    goal = relationship("Goal", back_populates="milestones")


class Reminder(Base):
    __tablename__ = "reminders"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(String(512), nullable=False)
    due_date = Column(String(20), nullable=True)
    completed = Column(Boolean, default=False)
    source = Column(String(20), default="manual")  # chat, manual
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="reminders")


class SpecialDate(Base):
    __tablename__ = "special_dates"
    id = Column(Integer, primary_key=True, index=True)
    legacy_profile_id = Column(Integer, ForeignKey("legacy_profiles.id"), nullable=False)
    title = Column(String(255), nullable=False)
    date = Column(String(10), nullable=False)  # MM-DD format
    type = Column(String(20), default="other")  # birthday, anniversary, other
    ai_message = Column(Text, nullable=True)
    last_generated_year = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    profile = relationship("LegacyProfile", back_populates="special_dates")


class MoodEntry(Base):
    __tablename__ = "mood_entries"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    sentiment_score = Column(Float, nullable=False)  # -1.0 to 1.0
    note = Column(String(512), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="moods")
