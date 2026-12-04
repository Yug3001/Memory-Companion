from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from database import engine, Base
from config import settings
import models, os

# Create all tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Memory Companion API", version="1.0.0")


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Log full validation errors to the terminal for easier debugging."""
    print(f"\n422 Validation Error on {request.method} {request.url}")
    for error in exc.errors():
        print(f"  Field: {' -> '.join(str(x) for x in error['loc'])}")
        print(f"  Error: {error['msg']}")
        print(f"  Input: {error.get('input', 'N/A')}")
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()},
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded files (audio, images)
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Register routers
from routes.auth_routes import router as auth_router
from routes.profile_routes import router as profile_router
from routes.memory_routes import router as memory_router
from routes.chat_routes import router as chat_router
from routes.other_routes import (
    journal_router, goals_router, reminders_router, dates_router, mood_router
)

app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(memory_router)
app.include_router(chat_router)
app.include_router(journal_router)
app.include_router(goals_router)
app.include_router(reminders_router)
app.include_router(dates_router)
app.include_router(mood_router)


@app.get("/")
def root():
    return {"message": "Memory Companion API is running", "version": "1.0.0"}


@app.get("/api/dashboard")
def dashboard_summary(db=None):
    return {"status": "ok"}
