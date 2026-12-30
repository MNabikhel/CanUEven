#!/bin/bash
# Double-click this file to start CanUEven on a Mac. On Linux, linux-start.sh runs it.
# The first time, macOS may ask for permission: see "First start on a Mac" in docs/guide.md.
#
# Everything this downloads or saves stays inside this project folder.
# Each start first checks what is already here, and downloads only what is missing.
NODE_VERSION=v22.24.0
DEPS=6                                   # raised whenever the parts the app needs change

again="double-click this file again"
if [ "$(uname -s)" = Linux ]; then again="start this file again"; fi
stop() { echo; if [ -n "$1" ]; then echo "$1"; fi; read -r -p "Press Return to close this window. " _; exit 1; }

cd "$(dirname "$0")/bridge" 2>/dev/null && [ -f package.json ] || stop "This file was started without the rest of CanUEven.
If you opened the ZIP: unpack all of it, and start the file in the new folder.
If you moved or copied this file: put it back in the CanUEven folder and start it there."
printf '\033]0;CanUEven\007'
export npm_config_cache="$PWD/.local/npm-cache"
export npm_config_update_notifier=false

# Node.js runs the app, and npm, which comes with it, fetches the app's parts. On a Mac with
# Apple's chip it has to be made for that chip: spoken questions do not work with one for Intel.
apple_chip() { [ "$(uname -s)" = Darwin ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ]; }
node_ok() {
  command -v npm >/dev/null 2>&1 || return 1
  if apple_chip && [ "$(node -p process.arch 2>/dev/null)" != arm64 ]; then return 1; fi
  node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>20||(a===20&&b>=17)?0:1)' >/dev/null 2>&1
}

# Downloads $2 to the file $1. One that stands still for two minutes ends (curl's code 28).
# Without curl, wget does it, up to ten times, going on where it stopped; its codes are turned into curl's.
download() {
  if command -v curl >/dev/null 2>&1; then curl -fL --progress-bar --connect-timeout 20 --speed-limit 1000 --speed-time 120 -o "$1" "$2"; return; fi
  command -v wget >/dev/null 2>&1 || return 127
  wget -T 120 -t 10 -O "$1" "$2"
  case $? in 0) return 0 ;; 3) return 23 ;; 4) return 7 ;; 5) return 60 ;; 8) return 22 ;; *) return 1 ;; esac
}

# Why the download of Node.js failed, from curl's code
why() {
  case $1 in
    5) echo "This computer is set to use a proxy that could not be found. On a company computer, ask IT." ;;
    6) echo "This computer could not find the internet. Connect to Wi-Fi, then $again. If websites open in your browser, this network uses a proxy that CanUEven does not know: on a company computer, ask IT." ;;
    7|18|28|56) echo "nodejs.org could not be reached, or the download was cut off. Try again. On a company computer, ask IT whether nodejs.org is allowed." ;;
    22) echo "The download was refused. On a company computer, ask IT whether nodejs.org is allowed." ;;
    23) echo "The file could not be saved. The disk may be full, or CanUEven may not save in this folder. Free about 1 GB, or move the CanUEven folder into your own user folder, then start it there." ;;
    35|60|77) echo "A security check on this network stands in between, so the download was not used. On a company computer, ask IT whether nodejs.org is allowed." ;;
    127) echo "This computer has neither curl nor wget to download with. Install one of them, then $again." ;;
    *) echo "Could not fetch Node.js. Check the internet connection and try again, or install the LTS version from https://nodejs.org. (code $1)" ;;
  esac
}

# Under each reason that can be the network's: IT is asked once. The same line stands in app/fetch-parts.mjs.
for_it="

For IT, everything the first start needs, in one request: nodejs.org (only if the computer has no Node.js), registry.npmjs.org (the app parts), huggingface.co and *.hf.co (the speech model; the servers its files come from change, so far us.aws.cdn.hf.co and us.gcp.cdn.hf.co)."

# Fetches and unpacks Node.js into $new/node. When that does not work, $trouble says why.
fetch_node() {
  download "$new/$file" "https://nodejs.org/dist/$NODE_VERSION/$file"; code=$?
  if [ $code != 0 ]; then
    trouble=$(why $code)
    case $code in 5|6|7|18|22|28|35|56|60|77) trouble="$trouble$for_it" ;; esac
    return 1
  fi
  if command -v shasum >/dev/null 2>&1; then got=$(shasum -a 256 "$new/$file" | cut -d' ' -f1); else got=$(sha256sum "$new/$file" | cut -d' ' -f1); fi
  if [ "$got" != "$sum" ]; then trouble="The download does not match Node.js's official checksum, so it was not used. Try again. On a company computer, ask IT whether nodejs.org is allowed.$for_it"; return 1; fi
  echo "  Node.js:     unpacking, this can take a minute..."
  tar -xzf "$new/$file" -C "$new/node" --strip-components 1 2>/dev/null || { trouble="Node.js could not be unpacked. The disk may be full: free about 1 GB, then $again."; return 1; }
}

# A private copy of Node.js inside this folder, so nothing has to be installed. It is put
# together in a folder of its own ($new) and gets its name only when it is whole, so a start that
# breaks off does no harm. One that does not work goes away first, so that at the end only a
# second start can have put one there: that one is whole, may be in use by now, and stays.
get_node() {
  case "$PWD" in *:*) stop "The name of the CanUEven folder, or of a folder around it, has a \"/\" or a \":\" in it. Rename that folder without it, then $again." ;; esac
  machine=$(uname -m); if apple_chip; then machine=arm64; fi
  case "$(uname -s)-$machine" in
    Darwin-arm64)  file="node-$NODE_VERSION-darwin-arm64.tar.gz"; sum=3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b ;;
    Darwin-x86_64) file="node-$NODE_VERSION-darwin-x64.tar.gz";   sum=c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741 ;;
    Linux-x86_64)  file="node-$NODE_VERSION-linux-x64.tar.gz";    sum=041b90ba23e6cdf953295aa9eb437e4eba1e161eb492d52b63c1860ae428a463 ;;
    Linux-aarch64) file="node-$NODE_VERSION-linux-arm64.tar.gz";  sum=c43161714546e5d65752727747aa2cec49248b03429bc26d406a8c1b097cee85 ;;
    *) stop "CanUEven has no copy of Node.js for this kind of computer. Install the LTS version from https://nodejs.org, then $again." ;;
  esac
  missing="not on this computer"; if node --version >/dev/null 2>&1; then missing="the one on this computer does not fit (too old, incomplete or made for another processor)"; fi
  echo "  Node.js:     $missing, fetching a private copy into this folder (about 50 MB, one time)..."
  new=".local/node-new-$$"
  trap 'rm -rf "$new"' EXIT
  mkdir -p "$new/node" 2>/dev/null || stop "$(why 23)"
  stuck=""
  if [ -n "$old" ]; then mv .local/node "$new/old" 2>/dev/null || { [ -d .local/node ] && stuck=1; }; fi
  if fetch_node; then
    # a second start can put its copy there between the look and the move: then that one is used
    [ -d .local/node ] || mv "$new/node" .local/node 2>/dev/null || [ -x .local/node/bin/node ] || stop "$(why 23)"
    if [ -d .local/node/node ]; then rm -rf .local/node/node; fi          # ours, moved into theirs
  else
    # whatever went wrong here: if a second start has put a whole Node.js there meanwhile, that one is used
    [ -z "$stuck" ] && [ -x .local/node/bin/node ] || stop "$trouble"
  fi
  rm -rf "$new"
  export PATH="$PWD/.local/node/bin:$PATH"
  echo
}

# Use the Node.js on this computer if it is new enough. It is not always on the path of a
# double-clicked file.
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if [ -s "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1; fi
old=""; if [ -d .local/node ]; then old=1; fi
if [ -x ".local/node/bin/node" ]; then export PATH="$PWD/.local/node/bin:$PATH"; fi
echo "Checking what is already on this computer..."
if node_ok; then
  echo "  Node.js:     already here ($(node --version)), nothing to download"
else
  get_node
  node_ok || stop "Node.js was fetched, but it does not run on this computer. On a company computer, ask IT, and name the file bridge/.local/node/bin/node in the CanUEven folder. Otherwise install the LTS version from https://nodejs.org, then $again."
fi

# The parts the app needs (node_modules). It says itself what is missing or went wrong.
node app/fetch-parts.mjs start "$DEPS" || stop ""

# The last step is one block: the shell reads all of it before the app starts, so an update
# that replaces this file while the app is running cannot confuse it.
{ node app/launch.mjs || stop "The app stopped with a problem; the lines above say what."; exit 0; }
