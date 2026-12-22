@echo off
rem Double-click this file to start CanUEven on Windows.
rem Everything this downloads or saves stays inside this project folder.
rem Each start first checks what is already here, and downloads only what is missing.
setlocal
title CanUEven
cd /d "%~dp0bridge"

set "NODE_VERSION=v22.24.0"
rem DEPS is raised whenever the parts the app needs change
set "DEPS=4"
set "npm_config_cache=%CD%\.local\npm-cache"
set "npm_config_update_notifier=false"

rem Node.js runs the app. Use the one on this PC if it is new enough; otherwise keep a
rem private copy inside this folder, so nothing has to be installed.
if exist ".local\node\node.exe" set "PATH=%CD%\.local\node;%PATH%"
set "NODE_OK=1"
call node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>20||(a===20&&b>=17)?0:1)" >nul 2>nul
if errorlevel 1 set "NODE_OK=0"

set "NODE_DIR=node-%NODE_VERSION%-win-x64"
set "NODE_SUM=4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "NODE_DIR=node-%NODE_VERSION%-win-arm64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "NODE_SUM=05f458a6f16a9f035b1ee8e007416892b081fc3e3ce89f8f60feba99a8efae61"

echo Checking what is already on this PC...
if "%NODE_OK%"=="1" echo   Node.js:     already here, nothing to download
if "%NODE_OK%"=="0" (
  echo   Node.js:     not on this PC, fetching a private copy into this folder, about 35 MB, one time...
  if not exist ".local" mkdir ".local"
  call curl -fL --progress-bar -o ".local\%NODE_DIR%.zip" "https://nodejs.org/dist/%NODE_VERSION%/%NODE_DIR%.zip"
)
if "%NODE_OK%"=="0" if exist ".local\%NODE_DIR%.zip" (
  call certutil -hashfile ".local\%NODE_DIR%.zip" SHA256 | findstr /i /c:"%NODE_SUM%" >nul
  if errorlevel 1 (
    echo The download does not match Node.js's official checksum, so it was not used.
    del ".local\%NODE_DIR%.zip"
  )
)
if "%NODE_OK%"=="0" if exist ".local\%NODE_DIR%.zip" (
  if exist ".local\node" rmdir /s /q ".local\node"
  call tar -xf ".local\%NODE_DIR%.zip" -C ".local"
  ren ".local\%NODE_DIR%" node
  del ".local\%NODE_DIR%.zip"
  echo.
)
if exist ".local\node\node.exe" set "PATH=%CD%\.local\node;%PATH%"

rem Check the version again: a fetch that failed can leave a Node.js here that is too old.
call node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>20||(a===20&&b>=17)?0:1)" >nul 2>nul
if errorlevel 1 (
  echo Could not fetch Node.js. Check the internet connection and try again,
  echo or install the LTS version from https://nodejs.org.
  echo.
  pause
  exit /b 1
)

rem The parts the app needs (node_modules). The marker is written only after a complete download.
rem The app's own window (Electron) is not among them. It is fetched only when the window is
rem switched on in Settings; where it is here already, it is kept.
set "WINDOW_PARTS=--omit=dev"
if exist "node_modules\electron" set "WINDOW_PARTS="
set "PARTS_OK=1"
if not exist ".local\deps-%DEPS%" set "PARTS_OK=0"
if not exist "node_modules\.package-lock.json" set "PARTS_OK=0"
if "%PARTS_OK%"=="1" echo   App parts:   already here, nothing to download
if "%PARTS_OK%"=="0" (
  echo   App parts:   not here yet, downloading them into this folder, one time, can take a few minutes...
  echo.
  call npm install --no-audit --no-fund %WINDOW_PARTS%
  if errorlevel 1 (
    echo.
    echo The download did not finish. Check the internet connection and double-click this file again.
    echo.
    pause
    exit /b 1
  )
  rem npm leaves these two folders behind, empty. rmdir without /s only removes an empty folder.
  if "%WINDOW_PARTS%"=="--omit=dev" rmdir "node_modules\@electron" "node_modules\@electron-internal" 2>nul
  if exist ".local\npm-cache" rmdir /s /q ".local\npm-cache"
  if not exist ".local" mkdir ".local"
  echo done> ".local\deps-%DEPS%"
  echo.
)

rem The last step is one block: it is read in full before the app starts, so an update
rem that replaces this file while the app is running cannot confuse it.
(
  call node app\launch.mjs
  if errorlevel 1 (
    echo.
    echo The app stopped with a problem; the lines above say what.
    pause
  )
  exit /b
)
