@echo off
rem Double-click this file to start the G2 bridge on Windows.
rem It starts LM Studio's server if needed, starts the bridge, and opens the start page.
setlocal
title G2 bridge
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

call node start.mjs
echo.
echo The bridge has stopped. You can close this window.
pause
