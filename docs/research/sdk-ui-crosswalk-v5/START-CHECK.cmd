@echo off
setlocal
if not exist "%~dp0IUM-V5.html" (
  echo Extract the entire ZIP to a new folder first.
  pause
  exit /b 1
)
start "" "%~dp0IUM-V5.html"
