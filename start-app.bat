@echo off
setlocal
title AutoPilot QA
cd /d "%~dp0"

echo ============================================
echo   AutoPilot QA - starting up
echo ============================================

REM First-time setup: install deps + browser engine.
if not exist "node_modules" (
  echo Installing dependencies, please wait...
  call npm install
  echo Installing Chromium for Playwright...
  call npx playwright install chromium
)

REM Build a fresh production bundle so the app is always current.
echo Building app...
call npm run build
if errorlevel 1 (
  echo.
  echo Build failed. Press any key to close.
  pause >nul
  exit /b 1
)

REM Open the browser a few seconds after the server starts.
start "" cmd /c "timeout /t 5 >nul & start "" http://127.0.0.1:3000"

echo.
echo AutoPilot QA is running at http://127.0.0.1:3000
echo Keep this window open. Close it to stop the app.
echo.
call npm run start -- -H 127.0.0.1 -p 3000
