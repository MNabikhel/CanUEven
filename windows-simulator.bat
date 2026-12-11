@echo off
rem Double-click this file to try the app without glasses, in Even's simulator, on Windows.
rem Start the bridge first (windows-start.bat) and leave its window open.
setlocal
title G2 simulator
cd /d "%~dp0bridge"

call node --version >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed on this PC.
  echo Install the LTS version from https://nodejs.org and then double-click this file again.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\@evenrealities\even_hub_sdk\dist\index.js" (
  echo First start: downloading the parts the bridge needs.
  echo This happens once and can take a few minutes.
  echo.
  call npm install --omit=dev --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo The download did not finish. Check the internet connection and double-click this file again.
    echo.
    pause
    exit /b 1
  )
  echo.
)

call node tools.mjs sim
echo.
pause
