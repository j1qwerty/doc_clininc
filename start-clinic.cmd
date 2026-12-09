@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.16 or newer before starting Doc Clinic.
  pause
  exit /b 1
)
echo Starting the clinic server and Windows workstation helper. Keep this window open.
node deployment/launch.mjs
pause
