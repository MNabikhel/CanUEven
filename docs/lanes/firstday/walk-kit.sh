#!/bin/bash
# A ready copy for each of the ten people of the second walk. Run from the repository:
#   bash docs/lanes/firstday/walk-kit.sh <ref> <empty folder>
# Makes <folder>/base (the download of <ref> with its parts, once) and, for each person, a copy of it that
# shares the parts. Start one with:  <folder>/up.sh <name> <port> [stand-in model port]
set -e
ref=${1:?a branch or commit} to=$(mkdir -p "$2" && cd "$2" && pwd)
mkdir -p "$to/base"; git archive "$ref" | tar -x -C "$to/base"
(cd "$to/base/bridge" && npm ci --no-audit --no-fund > "$to/npm.log" 2>&1)
# the speech model, once, from this checkout where it is there (77 MB for each person otherwise)
if [ -d bridge/models ]; then cp -a bridge/models "$to/base/bridge/"; fi
for who in teacher sales student company mac linux chinese sight cloud back; do
  cp -al "$to/base" "$to/$who"                 # hard links: little room, and nobody may change a part in place
  mkdir -p "$to/$who/home"
done
cat > "$to/up.sh" <<UP
#!/bin/bash
# up.sh <name> <port> [model port]: that person's CanUEven, with an empty home; no browser, no real LM Studio
cd "$to/\$1/bridge" && exec env -u OPENAI_API_KEY -u ANTHROPIC_API_KEY HOME="$to/\$1/home" PORT="\$2" OPEN_BROWSER=0 \\
  START_LM_STUDIO=0 LLM_URL="http://127.0.0.1:\${3:-9}/v1" node start.mjs
UP
chmod +x "$to/up.sh"
echo "Ready in $to"
