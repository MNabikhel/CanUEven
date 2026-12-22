#!/bin/bash
# Double-click this file to start CanUEven on a Mac.
# The first time, macOS may ask for permission: see "First start on a Mac" in README.md.
#
# Everything this downloads or saves stays inside this project folder.
# Each start first checks what is already here, and downloads only what is missing.
cd "$(dirname "$0")/bridge" || exit 1
printf '\033]0;CanUEven\007'

NODE_VERSION=v22.24.0
DEPS=4                                   # raised whenever the parts the app needs change
export npm_config_cache="$PWD/.local/npm-cache"
export npm_config_update_notifier=false

stop() { echo; read -r -p "$1 Press Return to close this window. " _; exit 1; }
node_ok() { node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>20||(a===20&&b>=17)?0:1)' >/dev/null 2>&1; }

# Node.js runs the app. Use the one on this Mac if it is new enough; otherwise keep a
# private copy inside this folder, so nothing has to be installed.
get_node() {
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64)  file="node-$NODE_VERSION-darwin-arm64.tar.gz"; sum=3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b ;;
    Darwin-x86_64) file="node-$NODE_VERSION-darwin-x64.tar.gz";   sum=c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741 ;;
    Linux-x86_64)  file="node-$NODE_VERSION-linux-x64.tar.gz";    sum=041b90ba23e6cdf953295aa9eb437e4eba1e161eb492d52b63c1860ae428a463 ;;
    *) return 1 ;;
  esac
  echo "  Node.js:     not on this computer, fetching a private copy into this folder (about 50 MB, one time)..."
  mkdir -p .local || return 1
  curl -fL --progress-bar -o ".local/$file" "https://nodejs.org/dist/$NODE_VERSION/$file" || return 1
  if command -v shasum >/dev/null 2>&1; then got=$(shasum -a 256 ".local/$file" | cut -d' ' -f1); else got=$(sha256sum ".local/$file" | cut -d' ' -f1); fi
  if [ "$got" != "$sum" ]; then
    echo "The download does not match Node.js's official checksum, so it was not used."
    rm -f ".local/$file"; return 1
  fi
  rm -rf .local/node; mkdir -p .local/node
  tar -xzf ".local/$file" -C .local/node --strip-components 1 || return 1
  rm -f ".local/$file"
  export PATH="$PWD/.local/node/bin:$PATH"
  echo
}

# Node.js is not always on the path of a double-clicked file
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if [ -s "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1; fi
if [ -x ".local/node/bin/node" ]; then export PATH="$PWD/.local/node/bin:$PATH"; fi
echo "Checking what is already on this computer..."
if node_ok; then
  echo "  Node.js:     already here ($(node --version)), nothing to download"
else
  get_node && node_ok || stop "Could not fetch Node.js. Check the internet connection and try again, or install the LTS version from https://nodejs.org."
fi

# The parts the app needs (node_modules). The marker is written only after a complete download.
if [ -f ".local/deps-$DEPS" ] && [ -f "node_modules/.package-lock.json" ]; then
  echo "  App parts:   already here, nothing to download"
else
  echo "  App parts:   not here yet, downloading them into this folder (one time, can take a few minutes)..."
  echo
  # The app's own window (Electron) is not among them. It is fetched only when the window is
  # switched on in Settings; where it is here already, it is kept.
  window_parts="--omit=dev"
  if [ -d node_modules/electron ]; then window_parts=""; fi
  npm install --no-audit --no-fund $window_parts || stop "The download did not finish. Check the internet connection and double-click this file again."
  rmdir "node_modules/@electron" "node_modules/@electron-internal" 2>/dev/null || true   # npm leaves these two folders behind, empty
  rm -rf .local/npm-cache
  mkdir -p .local && : > ".local/deps-$DEPS"
  echo
fi

# The last step is one block: the shell reads all of it before the app starts, so an update
# that replaces this file while the app is running cannot confuse it.
{ node app/launch.mjs || stop "The app stopped with a problem; the lines above say what."; exit 0; }
