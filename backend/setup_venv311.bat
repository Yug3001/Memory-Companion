@echo off
REM ─────────────────────────────────────────────────────────────────────────────
REM  Memory Companion — One-time Python 3.11 environment setup
REM  Run this ONCE. After that use start_backend.bat to launch.
REM ─────────────────────────────────────────────────────────────────────────────
SET SCRIPT_DIR=%~dp0
SET VENV=%SCRIPT_DIR%venv311
SET PY311=C:\Python311\python.exe

IF NOT EXIST "%PY311%" (
    echo.
    echo [ERROR] Python 3.11 not found at C:\Python311\python.exe
    echo         Please install Python 3.11 first.
    echo         Download: https://www.python.org/ftp/python/3.11.9/python-3.11.9-amd64.exe
    echo         Install with option: "Add Python 3.11 to PATH" UNCHECKED,
    echo         and custom install path set to C:\Python311
    echo.
    pause
    exit /b 1
)

echo [1/4] Creating Python 3.11 virtual environment...
"%PY311%" -m venv "%VENV%"

echo [2/4] Upgrading pip...
"%VENV%\Scripts\python.exe" -m pip install --upgrade pip --quiet

echo [3/4] Installing PyTorch CPU (large download, please wait)...
"%VENV%\Scripts\pip.exe" install torch torchaudio --index-url https://download.pytorch.org/whl/cpu

echo [4/4] Installing all backend dependencies (including Coqui TTS)...
"%VENV%\Scripts\pip.exe" install -r "%SCRIPT_DIR%requirements.txt"

echo.
echo ============================================================
echo  Setup complete! Verifying TTS installation...
echo ============================================================
"%VENV%\Scripts\python.exe" -c "from TTS.api import TTS; print('[OK] Coqui TTS imported successfully')"

echo.
echo  All done. Run start_backend.bat to start the server.
echo.
pause
