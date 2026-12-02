@echo off
cd /d "%~dp0backend"
echo ===================================================
echo Starting WorkMate Backend API Server...
echo ===================================================
echo.
if exist "my_env\Scripts\python.exe" (
    "my_env\Scripts\python.exe" manage.py migrate --noinput
    "my_env\Scripts\python.exe" manage.py runserver 127.0.0.1:8000
) else (
    python manage.py migrate --noinput
    python manage.py runserver 127.0.0.1:8000
)
pause
