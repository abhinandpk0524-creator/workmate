# WorkMate - PowerShell Concurrent Launcher
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "Starting WorkMate Backend & Frontend concurrently..." -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

$root = $PSScriptRoot
if (-not $root) { $root = Get-Location }

# Start Backend in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; if (Test-Path 'my_env\Scripts\python.exe') { .\my_env\Scripts\python.exe manage.py runserver 127.0.0.1:8000 } else { python manage.py runserver 127.0.0.1:8000 }"

# Start Frontend in a new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Write-Host ""
Write-Host "Both servers launched in separate windows!" -ForegroundColor Green
Write-Host "  Backend API:  http://127.0.0.1:8000/" -ForegroundColor Yellow
Write-Host "  Frontend App: http://localhost:5173/" -ForegroundColor Yellow
Write-Host ""
