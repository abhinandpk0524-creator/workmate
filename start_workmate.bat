@echo off
title WorkMate - Starting Backend & Frontend
echo ========================================================
echo Starting WorkMate Full-Stack Application...
echo ========================================================
echo.

echo [1/2] Launching Backend API Server (Django)...
start "WorkMate Backend (Port 8000)" cmd /k "cd /d %~dp0backend && if exist my_env\Scripts\python.exe (my_env\Scripts\python.exe manage.py migrate --noinput && my_env\Scripts\python.exe manage.py runserver 127.0.0.1:8000) else (python manage.py migrate --noinput && python manage.py runserver 127.0.0.1:8000)"

echo [2/2] Launching Frontend Development Server (Vite)...
start "WorkMate Frontend (Port 5173)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ========================================================
echo Both servers started successfully in separate windows!
echo - Backend API:  http://127.0.0.1:8000/
echo - Frontend App: http://localhost:5173/
echo ========================================================
echo.
pause
