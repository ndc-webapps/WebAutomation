@echo off
setlocal
title AutoPilot QA (dev)
cd /d "%~dp0"

echo ============================================
echo   AutoPilot QA - dev mode (auto-reload)
echo ============================================

if not exist "node_modules" (
  echo Installing dependencies, please wait...
  call npm install
  echo Installing Chromium for Playwright...
  call npx playwright install chromium
)

REM Open the browser a few seconds after the dev server starts.
start "" cmd /c "timeout /t 5 >nul & start "" http://127.0.0.1:3000"

echo.
echo AutoPilot QA (dev) is running at http://127.0.0.1:3000
echo Edits reload automatically. Close this window to stop.
echo.
call npm run dev -- -H 127.0.0.1 -p 3000
