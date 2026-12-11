#!/usr/bin/env bash
# Headless end-to-end test on Linux (Ubuntu 24.04), no glasses needed.
# Needs: libwebkit2gtk-4.1-0 pulseaudio pulseaudio-utils espeak-ng ffmpeg xvfb, python3, node 20+,
# and `pip install pocketsphinx` (offline speech-to-text used only for this test).
# Flow: spoken question -> simulated glasses mic -> bridge -> speech-to-text -> model -> glasses display.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$HERE/.."
PY="${PY:-python3}"
SIM="$ROOT/bridge/node_modules/@evenrealities/sim-linux-x64/bin/evenhub-simulator"
OUT="$HERE/out"; mkdir -p "$OUT"

# 1. model server: real LM Studio on :1234 if running, otherwise the stand-in
if ! curl -sf localhost:1234/v1/models >/dev/null; then
  python3 "$HERE/standin_lmstudio.py" 1234 > "$OUT/standin.log" 2>&1 & sleep 1
fi
curl -sf localhost:1234/v1/models

# 2. bridge
(cd "$ROOT/bridge" && STT_CMD="$PY $ROOT/bridge/stt_pocketsphinx.py" node server.mjs > "$OUT/bridge.log" 2>&1 &) ; sleep 1

# 3. virtual display and microphone
export DISPLAY=:99; (Xvfb :99 -screen 0 1280x900x24 >/dev/null 2>&1 &) ; sleep 1
pulseaudio --start --exit-idle-time=-1 >/dev/null 2>&1 || true
rm -f /tmp/mic.fifo
pactl load-module module-pipe-source source_name=virtmic file=/tmp/mic.fifo format=s16le rate=16000 channels=1 >/dev/null
pactl set-default-source virtmic
python3 "$HERE/feeder.py" > "$OUT/feeder.log" 2>&1 &

# 4. simulator with automation API
"$SIM" http://127.0.0.1:8787/ --aid alsa:pulse --automation-port 9898 > "$OUT/sim.log" 2>&1 & sleep 8
curl -sf localhost:9898/api/ping; echo

# 5. tap, speak, tap
API=localhost:9898/api
curl -s -X POST $API/input -H 'Content-Type: application/json' -d '{"action":"click"}' >/dev/null; sleep 1
espeak-ng -v en-us -s 130 -w /tmp/q.wav "${QUESTION:-what is the weather today}"
ffmpeg -loglevel error -y -i /tmp/q.wav -ar 16000 -ac 1 -f s16le /tmp/feed_queue.tmp && mv /tmp/feed_queue.tmp /tmp/feed_queue.pcm
sleep 4
curl -s -X POST $API/input -H 'Content-Type: application/json' -d '{"action":"click"}' >/dev/null; sleep 5
curl -s $API/screenshot/glasses -o "$OUT/glasses.png"
curl -s $API/console | python3 -c "import json,sys; [print(e['message'][:200]) for e in json.load(sys.stdin)['entries'] if '[app]' in e['message']]"
echo "Glasses screenshot: $OUT/glasses.png"
