@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0MultiSeatHost.exe" (
  echo Doc Clinic desktop host is missing from this folder.
  exit /b 1
)
start "Doc Clinic" "%~dp0MultiSeatHost.exe"
