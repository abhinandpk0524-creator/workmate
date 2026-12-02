@echo off
cd /d "%~dp0"
echo =======================================================
echo Seeding Kochi Demo Workers, Customer & Sample Bookings
echo =======================================================
my_env\Scripts\python.exe manage.py seed_demo_data
echo.
pause
