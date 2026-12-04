from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
import models, schemas, auth
from services.ai_service import (
    generate_journal_insight, analyze_sentiment,
    generate_goal_milestones, generate_special_date_message
)
from datetime import datetime

# ── Journal ───────────────────────────────────────────────────────────────────
journal_router = APIRouter(prefix="/api/journal", tags=["journal"])

@journal_router.get("/", response_model=list[schemas.JournalOut])
def list_journals(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return db.query(models.JournalEntry).filter(
        models.JournalEntry.user_id == current_user.id
    ).order_by(models.JournalEntry.created_at.desc()).all()

@journal_router.post("/", response_model=schemas.JournalOut)
def create_journal(
    data: schemas.JournalCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    profile_name = None
    if data.legacy_profile_id:
        p = db.query(models.LegacyProfile).filter(models.LegacyProfile.id == data.legacy_profile_id).first()
        if p:
            profile_name = p.name

    insight = generate_journal_insight(data.content, profile_name)
    sentiment = analyze_sentiment(data.content)

    entry = models.JournalEntry(
        user_id=current_user.id,
        legacy_profile_id=data.legacy_profile_id,
        title=data.title,
        content=data.content,
        ai_insight=insight,
        sentiment_score=sentiment,
    )
    db.add(entry)

    mood = models.MoodEntry(user_id=current_user.id, sentiment_score=sentiment)
    db.add(mood)
    db.commit()
    db.refresh(entry)
    return entry

@journal_router.delete("/{entry_id}")
def delete_journal(
    entry_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    entry = db.query(models.JournalEntry).filter(
        models.JournalEntry.id == entry_id,
        models.JournalEntry.user_id == current_user.id
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    db.delete(entry)
    db.commit()
    return {"message": "Deleted"}


# ── Goals ─────────────────────────────────────────────────────────────────────
goals_router = APIRouter(prefix="/api/goals", tags=["goals"])

@goals_router.get("/", response_model=list[schemas.GoalOut])
def list_goals(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return db.query(models.Goal).filter(
        models.Goal.user_id == current_user.id
    ).order_by(models.Goal.created_at.desc()).all()

@goals_router.post("/", response_model=schemas.GoalOut)
def create_goal(
    data: schemas.GoalCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    goal = models.Goal(
        user_id=current_user.id,
        title=data.title,
        description=data.description,
        source="manual",
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)

    # Generate milestones
    milestone_titles = data.milestones or generate_goal_milestones(data.title)
    for title in milestone_titles:
        ms = models.Milestone(goal_id=goal.id, title=title)
        db.add(ms)
    db.commit()
    db.refresh(goal)
    return goal

@goals_router.put("/{goal_id}/status")
def update_goal_status(
    goal_id: int,
    data: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    goal = db.query(models.Goal).filter(
        models.Goal.id == goal_id,
        models.Goal.user_id == current_user.id
    ).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    goal.status = data.get("status", goal.status)
    db.commit()
    return {"status": goal.status}

@goals_router.put("/{goal_id}/milestones/{ms_id}/toggle")
def toggle_milestone(
    goal_id: int,
    ms_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    ms = db.query(models.Milestone).filter(models.Milestone.id == ms_id).first()
    if not ms or ms.goal_id != goal_id:
        raise HTTPException(status_code=404, detail="Milestone not found")
    ms.completed = not ms.completed
    db.commit()
    return {"completed": ms.completed}

@goals_router.delete("/{goal_id}")
def delete_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    goal = db.query(models.Goal).filter(
        models.Goal.id == goal_id,
        models.Goal.user_id == current_user.id
    ).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    db.delete(goal)
    db.commit()
    return {"message": "Deleted"}


# ── Reminders ─────────────────────────────────────────────────────────────────
reminders_router = APIRouter(prefix="/api/reminders", tags=["reminders"])

@reminders_router.get("/", response_model=list[schemas.ReminderOut])
def list_reminders(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return db.query(models.Reminder).filter(
        models.Reminder.user_id == current_user.id,
        models.Reminder.completed == False
    ).order_by(models.Reminder.created_at.desc()).all()

@reminders_router.post("/", response_model=schemas.ReminderOut)
def create_reminder(
    data: schemas.ReminderCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    reminder = models.Reminder(
        user_id=current_user.id,
        content=data.content,
        due_date=data.due_date,
    )
    db.add(reminder)
    db.commit()
    db.refresh(reminder)
    return reminder

@reminders_router.put("/{reminder_id}/complete")
def complete_reminder(
    reminder_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    r = db.query(models.Reminder).filter(
        models.Reminder.id == reminder_id,
        models.Reminder.user_id == current_user.id
    ).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reminder not found")
    r.completed = True
    db.commit()
    return {"completed": True}

@reminders_router.delete("/{reminder_id}")
def delete_reminder(
    reminder_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    r = db.query(models.Reminder).filter(
        models.Reminder.id == reminder_id,
        models.Reminder.user_id == current_user.id
    ).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reminder not found")
    db.delete(r)
    db.commit()
    return {"message": "Deleted"}


# ── Special Dates ─────────────────────────────────────────────────────────────
dates_router = APIRouter(prefix="/api/dates", tags=["special_dates"])

@dates_router.get("/{profile_id}", response_model=list[schemas.DateOut])
def list_dates(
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
    return db.query(models.SpecialDate).filter(
        models.SpecialDate.legacy_profile_id == profile_id
    ).all()

@dates_router.post("/{profile_id}", response_model=schemas.DateOut)
def create_date(
    profile_id: int,
    data: schemas.DateCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    profile = db.query(models.LegacyProfile).filter(
        models.LegacyProfile.id == profile_id,
        models.LegacyProfile.user_id == current_user.id
    ).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    sd = models.SpecialDate(legacy_profile_id=profile_id, **data.dict())
    db.add(sd)
    db.commit()
    db.refresh(sd)
    return sd

@dates_router.post("/{profile_id}/{date_id}/generate-message")
def generate_date_message(
    profile_id: int,
    date_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    sd = db.query(models.SpecialDate).filter(models.SpecialDate.id == date_id).first()
    if not sd:
        raise HTTPException(status_code=404, detail="Date not found")
    profile = db.query(models.LegacyProfile).filter(
        models.LegacyProfile.id == profile_id,
        models.LegacyProfile.user_id == current_user.id
    ).first()
    message = generate_special_date_message(
        profile, profile.personality, sd.title, current_user.name
    )
    sd.ai_message = message
    sd.last_generated_year = datetime.utcnow().year
    db.commit()
    return {"message": message}

@dates_router.delete("/{profile_id}/{date_id}")
def delete_date(
    profile_id: int,
    date_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    sd = db.query(models.SpecialDate).filter(models.SpecialDate.id == date_id).first()
    if not sd:
        raise HTTPException(status_code=404, detail="Date not found")
    db.delete(sd)
    db.commit()
    return {"message": "Deleted"}


# ── Mood ──────────────────────────────────────────────────────────────────────
mood_router = APIRouter(prefix="/api/mood", tags=["mood"])

@mood_router.get("/", response_model=list[schemas.MoodOut])
def get_mood_history(
    limit: int = 30,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user)
):
    return db.query(models.MoodEntry).filter(
        models.MoodEntry.user_id == current_user.id
    ).order_by(models.MoodEntry.created_at.desc()).limit(limit).all()
