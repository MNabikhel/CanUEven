@echo off
rem Double-click this file to start CanUEven on Windows.
rem Everything this downloads or saves stays inside this project folder.
rem Each start first checks what is already here, and downloads only what is missing.
setlocal
rem Names used further down. This PC may have variables of its own with the same names.
set "OLD="
set "NEW="
set "PROBLEM="
set "SEEN="
set "STUCK="
title CanUEven
cd /d "%~dp0bridge" 2>nul
if not exist "app\launch.mjs" goto alone

set "NODE_VERSION=v22.24.0"
rem DEPS is raised whenever the parts the app needs change
set "DEPS=6"
set "npm_config_cache=%CD%\.local\npm-cache"
set "npm_config_update_notifier=false"

rem Node.js runs the app, and npm, which comes with it, fetches the app's parts. Use the ones on
rem this PC if they are new enough; otherwise keep a private copy inside this folder, so nothing
rem has to be installed. npm.cmd is one of the last files unpacked, so with it the copy is whole.
if exist ".local\node" set "OLD=1"
if exist ".local\node\npm.cmd" set "PATH=%CD%\.local\node;%PATH%"
echo Checking what is already on this PC...
set "NODE_OK=1"
call node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>20||(a===20&&b>=17)?0:1)" >nul 2>nul
if errorlevel 1 set "NODE_OK=0"
if not errorlevel 0 set "NODE_OK=0"
where npm >nul 2>nul
if errorlevel 1 set "NODE_OK=0"
if "%NODE_OK%"=="1" echo   Node.js:     already here, nothing to download
if "%NODE_OK%"=="1" goto parts

set "HERE=%CD%"
if not "%HERE:;=%"=="%HERE%" goto semicolon
set "NODE_DIR=node-%NODE_VERSION%-win-x64"
set "NODE_SUM=4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "NODE_DIR=node-%NODE_VERSION%-win-arm64"
if /i "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "NODE_SUM=05f458a6f16a9f035b1ee8e007416892b081fc3e3ce89f8f60feba99a8efae61"
set "MISSING=not on this PC"
call node --version >nul 2>nul && set "SEEN=1"
if defined SEEN set "MISSING=the one on this PC is too old or incomplete"
echo   Node.js:     %MISSING%, fetching a private copy into this folder, about 35 MB, one time...
rem It is put together in a folder of its own, NEW, with the first number that is free. It gets its
rem name only when it is whole, so a start that breaks off does no harm. One that does not work goes
rem away first, so that at the end only a second start can have put one there: that one is whole,
rem may be in use by now, and stays.
rem .local is there first: while it is not, "mkdir" of a folder inside it can say yes to two starts at once.
mkdir ".local" 2>nul
for /l %%i in (1,1,99) do if not defined NEW mkdir ".local\node-new-%%i" 2>nul && set "NEW=.local\node-new-%%i"
set "CODE=23"
rem then nothing new is put there: the private copy that did not run is all there is
if not defined NEW if defined OLD set "STUCK=1"
if not defined NEW goto not_fetched
if defined OLD move ".local\node" "%NEW%\old" >nul 2>nul || if exist ".local\node" set "STUCK=1"
rem a download that stands still for two minutes ends, with code 28
call curl -fL --progress-bar --connect-timeout 20 --speed-limit 1000 --speed-time 120 -o "%NEW%\node.zip" "https://nodejs.org/dist/%NODE_VERSION%/%NODE_DIR%.zip"
set "CODE=%errorlevel%"
if not "%CODE%"=="0" goto not_fetched
call certutil -hashfile "%NEW%\node.zip" SHA256 | findstr /i /c:"%NODE_SUM%" >nul
if errorlevel 1 goto not_official
echo   Node.js:     unpacking, this can take a minute...
call tar -xf "%NEW%\node.zip" -C "%NEW%" 2>nul
if errorlevel 1 goto not_unpacked
rem Windows does not move a folder while a virus scanner still reads the new files in it, so this
rem is tried ten times.
for /l %%i in (1,1,10) do if not exist ".local\node" move "%NEW%\%NODE_DIR%" ".local\node" >nul 2>nul || ping -n 2 127.0.0.1 >nul
:there
rem of two starts, the later move can land inside the folder of the earlier one
if exist ".local\node\%NODE_DIR%" rmdir /s /q ".local\node\%NODE_DIR%" 2>nul
if defined NEW rmdir /s /q "%NEW%" 2>nul
echo.
if exist ".local\node\npm.cmd" set "PATH=%CD%\.local\node;%PATH%"
call node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>20||(a===20&&b>=17)?0:1)" >nul 2>nul
if errorlevel 1 goto not_running
if not errorlevel 0 goto not_running

:parts
rem The parts the app needs (node_modules). It says itself what is missing or went wrong.
call node app\fetch-parts.mjs start %DEPS%
if errorlevel 1 goto stop
if not errorlevel 0 goto stop

rem The last step is one block: it is read in full before the app starts, so an update
rem that replaces this file while the app is running cannot confuse it. A crash of Node.js
rem itself ends with a code below 0, which "errorlevel 1" does not see.
(
  call node app\launch.mjs
  if errorlevel 1 set "PROBLEM=1"
  if not errorlevel 0 set "PROBLEM=1"
  if defined PROBLEM echo.
  if defined PROBLEM echo The app stopped with a problem; the lines above say what.
  if defined PROBLEM pause
  exit /b
)

:alone
echo This file was started without the rest of CanUEven.
echo If you opened the ZIP: close this window, right-click the ZIP, choose Extract All, and start the file in the new folder.
echo If you moved this file: put it back in the CanUEven folder. For the desktop, make a shortcut to it instead of a copy.
echo If the folder is on a network drive: copy it to this PC, into your own user folder.
goto stop

:semicolon
echo The name of the CanUEven folder, or of a folder around it, has a ; in it.
echo Rename that folder without it, then double-click this file again.
goto stop

rem Why the download of Node.js failed, from curl's code
:not_fetched
rem Here and below: if a second start has put a whole Node.js in place meanwhile, that one is used.
if not defined STUCK if exist ".local\node\npm.cmd" goto there
echo.
set "TEXT=Could not fetch Node.js. Check the internet connection and try again, or install the LTS version from https://nodejs.org. (code %CODE%)"
if "%CODE%"=="5" set "TEXT=This computer is set to use a proxy that could not be found. On a company computer, ask IT."
if "%CODE%"=="6" set "TEXT=This computer could not find the internet. Connect to Wi-Fi, then double-click this file again. If websites open in your browser, this network uses a proxy that CanUEven does not know: on a company computer, ask IT."
for %%c in (7 18 28 56) do if "%CODE%"=="%%c" set "TEXT=nodejs.org could not be reached, or the download was cut off. Try again. On a company computer, ask IT whether nodejs.org is allowed."
if "%CODE%"=="22" set "TEXT=The download was refused. On a company computer, ask IT whether nodejs.org is allowed."
if "%CODE%"=="23" set "TEXT=The file could not be saved. The disk may be full, or CanUEven may not save in this folder. Free about 1 GB, or move the CanUEven folder into your own user folder, then start it there."
for %%c in (35 60 77) do if "%CODE%"=="%%c" set "TEXT=A security check on this network stands in between, so the download was not used. On a company computer, ask IT whether nodejs.org is allowed."
echo %TEXT%
for %%c in (5 6 7 18 22 28 35 56 60 77) do if "%CODE%"=="%%c" goto for_it
goto stop

:not_official
if not defined STUCK if exist ".local\node\npm.cmd" goto there
echo The download does not match Node.js's official checksum, so it was not used.
echo Try again. On a company computer, ask IT whether nodejs.org is allowed.
rem Under each reason that can be the network's: IT is asked once. The same line stands in
rem app\fetch-parts.mjs. It is not inside a block, because it has brackets in it.
:for_it
echo.
echo For IT, everything the first start needs, in one request: nodejs.org (only if the computer has no Node.js), registry.npmjs.org (the app parts), huggingface.co and *.hf.co (the speech model; the servers its files come from change, so far us.aws.cdn.hf.co and us.gcp.cdn.hf.co).
goto stop

:not_unpacked
if not defined STUCK if exist ".local\node\npm.cmd" goto there
echo Node.js could not be unpacked. The disk may be full: free about 1 GB, then double-click this file again.
goto stop

:not_running
echo Node.js was fetched, but it does not run on this PC. On a company computer, ask IT,
echo and name the file bridge\.local\node\node.exe in the CanUEven folder.
echo Otherwise install the LTS version from https://nodejs.org, then double-click this file again.

:stop
if defined NEW rmdir /s /q "%NEW%" 2>nul
echo.
pause
exit /b 1
