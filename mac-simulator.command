#!/bin/bash
# Double-click this file to try the app without glasses, in Even's simulator, on a Mac.
# Start the bridge first (mac-start.command) and leave its window open.
# The first time, macOS may ask for permission: see "First start on a Mac" in README.md.
cd "$(dirname "$0")/bridge" || exit 1
printf '\033]0;G2 simulator\007'

# Node.js is not always on the path of a double-clicked file
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if [ -s "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1; fi

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed on this Mac."
  echo "Install the LTS version from https://nodejs.org and then double-click this file again."
  echo
  read -r -p "Press Return to close this window. " _
  exit 1
fi

if [ ! -f "node_modules/@evenrealities/even_hub_sdk/dist/index.js" ]; then
  echo "First start: downloading the parts the bridge needs."
  echo "This happens once and can take a few minutes."
  echo
  if ! npm install --omit=dev --no-audit --no-fund; then
    echo
    echo "The download did not finish. Check the internet connection and double-click this file again."
    read -r -p "Press Return to close this window. " _
    exit 1
  fi
  echo
fi

node tools.mjs sim
echo
read -r -p "Done. Press Return to close this window. " _
