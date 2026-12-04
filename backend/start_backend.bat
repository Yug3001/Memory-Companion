@echo off
title Memory Companion - Backend (Python 3.11 + Coqui XTTS v2)
cd /d "%~dp0"

SET COQUI_TOS_AGREED=1
SET KMP_DUPLICATE_LIB_OK=TRUE

IF NOT EXIST "venv311\Scripts\python.exe" (
    echo [ERROR] venv311 not found. Run setup_venv311.bat first.
    pause & exit /b 1
)

echo Starting backend on http://localhost:8000 ...
echo Press Ctrl+C to stop.
echo.
venv311\Scripts\uvicorn.exe main:app --reload --host 0.0.0.0 --port 8000
pause
