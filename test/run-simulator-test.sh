#!/usr/bin/env bash
# End-to-end test on Linux with no glasses: a spoken question goes through the simulated
# glasses microphone, the app, the bridge, Whisper and the model, and the answer must
# appear on the simulated glasses display.
#
#   test/run-simulator-test.sh
#   QUESTION="how far is the moon" test/run-simulator-test.sh
#   SHOW_THINKING=1 LLM_MODEL=<a thinking model> test/run-simulator-test.sh    (also checks live thinking)
#   PLAIN=1 test/run-simulator-test.sh                                         (with a code from before, which is not sealed)
#   WINDOW_SHOT=/tmp/sim.png test/run-simulator-test.sh                        (also saves a picture of the simulator window)
#   AUDIO_FILE=mandarin.wav EXPECT=法国 test/run-simulator-test.sh              (a recording instead of the built-in English voice;
#                                                                               EXPECT must appear in what the glasses show)
#   WORK_IQ=1 WORK_IQ_VIA=program WORK_IQ_CMD="node test/fixtures/fake-workiq.mjs" LLM_MODEL=<a model that uses tools> \
#     AUDIO_FILE=meeting.wav EXPECT="(from Work IQ)" test/run-simulator-test.sh  (a work question, answered by a stand-in for
#                                                                               Microsoft's Work IQ program with made-up information)
#
# Uses LM Studio if its server is on port 1234, otherwise a stand-in that echoes the question.
# Needs: node 20.17+, python3, curl, ffmpeg, espeak-ng, xvfb, pulseaudio, pulseaudio-utils,
# libwebkit2gtk-4.1-0, and "npm install" done in bridge/.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$(cd "$HERE/.." && pwd)"
SIM="$ROOT/bridge/node_modules/@evenrealities/sim-linux-x64/bin/evenhub-simulator"
OUT="$HERE/out"; mkdir -p "$OUT"
WORK="$(mktemp -d)"
QUESTION="${QUESTION:-what is the capital of France}"
PORT=8799; SIM_PORT=9899; KEY="simulator-test-key-0123456789abcd"
API="http://127.0.0.1:$SIM_PORT/api"
PIDS=()
cleanup() { for p in "${PIDS[@]}"; do kill "$p" 2>/dev/null || true; done; [ -n "${PA_MODULE:-}" ] && pactl unload-module "$PA_MODULE" 2>/dev/null || true; rm -rf "$WORK"; }
trap cleanup EXIT
wait_for() { for _ in $(seq 1 "${2:-60}"); do if eval "$1" >/dev/null 2>&1; then return 0; fi; sleep 0.5; done; echo "FAIL: timed out waiting for: $1"; exit 1; }
tap() { curl -s -X POST "$API/input" -H 'Content-Type: application/json' -d "{\"action\":\"$1\"}" >/dev/null; }
console() { curl -s "$API/console" | python3 -c "import json,sys; [print(e['message']) for e in json.load(sys.stdin)['entries'] if '[app]' in e['message']]"; }
# does the app's log contain this? (grep options and pattern as arguments)
logged() { console > "$WORK/console.txt" 2>/dev/null || true; grep -q "$@" "$WORK/console.txt"; }

# 1. model server: LM Studio if it is running, otherwise the stand-in
if curl -sf -m 3 http://127.0.0.1:1234/v1/models >/dev/null; then echo "Model server: LM Studio on :1234"
else echo "Model server: stand-in (LM Studio is not running)"; python3 "$HERE/standin_lmstudio.py" 1234 > "$OUT/standin.log" 2>&1 & PIDS+=($!); wait_for "curl -sf http://127.0.0.1:1234/v1/models"; fi

# 2. bridge, with built-in speech-to-text (a bridge from a run just before may still be letting go of the port)
wait_for "! curl -s -m 1 -o /dev/null http://127.0.0.1:$PORT/" 40
mkdir -p "$WORK/data" "$ROOT/bridge/models"; ln -s "$ROOT/bridge/models" "$WORK/data/models"      # its own files, so that yours stay as they are; the speech model is shared
(cd "$ROOT/bridge" && DATA_DIR="$WORK/data" SETTINGS_FILE="$WORK/none.env" PORT=$PORT BRIDGE_TOKEN=$KEY LOG_TEXT=1 exec node server.mjs) > "$OUT/bridge.log" 2>&1 & PIDS+=($!)
wait_for "grep -q 'Privacy:' '$OUT/bridge.log'" 240
grep -E "Model server|Speech-to-text" "$OUT/bridge.log"

# 3. virtual display and virtual microphone
if [ -z "${DISPLAY:-}" ]; then export DISPLAY=:97; Xvfb :97 -screen 0 1280x900x24 >/dev/null 2>&1 & PIDS+=($!); sleep 1; fi
pulseaudio --start --exit-idle-time=-1 >/dev/null 2>&1 || true
PA_MODULE="$(pactl load-module module-pipe-source source_name=g2testmic file="$WORK/mic.fifo" format=s16le rate=16000 channels=1)"
pactl set-default-source g2testmic
wait_for "[ -p '$WORK/mic.fifo' ]" 10
python3 "$HERE/feeder.py" "$WORK/mic.fifo" "$WORK/queue.pcm" > "$OUT/feeder.log" 2>&1 & PIDS+=($!)

# 4. simulator, loading the app the way the phone would
CODE="/k/$KEY/"                                                      # PLAIN=1: a code from before, not sealed
if [ "${PLAIN:-}" != 1 ]; then CODE="$(cd "$ROOT/bridge" && node -e 'import("./sealed.mjs").then((m) => console.log(m.savedCode(...process.argv.slice(1))))' "$WORK/data/.bridge-seal" "$KEY")"; fi
[ -n "$CODE" ] || { echo "FAIL: there is no code for the phone"; exit 1; }
"$SIM" "http://127.0.0.1:$PORT$CODE" --aid alsa:pulse --no-glow --automation-port $SIM_PORT > "$OUT/sim.log" 2>&1 & PIDS+=($!)
wait_for "curl -sf $API/ping"
wait_for "logged 'ready'" 60
if logged 'not ready'; then echo "FAIL: the app reports:"; console; exit 1; fi
curl -s "$API/screenshot/glasses" -o "$OUT/1-ready.png"

# 5. tap, speak, tap
tap click; wait_for "logged 'listening'" 20
curl -s "$API/screenshot/glasses" -o "$OUT/2-listening.png"
if [ -n "${AUDIO_FILE:-}" ]; then cp "$AUDIO_FILE" "$WORK/q.wav"; else espeak-ng -v en-us -s 140 -w "$WORK/q.wav" "$QUESTION"; fi
ffmpeg -loglevel error -y -i "$WORK/q.wav" -ar 16000 -ac 1 -f s16le "$WORK/queue.tmp"
SPEECH_SECONDS="$(python3 -c "import os; print(round(os.path.getsize('$WORK/queue.tmp') / 32000 + 1.5, 1))")"
mv "$WORK/queue.tmp" "$WORK/queue.pcm"
wait_for "[ ! -e '$WORK/queue.pcm' ]" 20                       # the feeder picked the speech up
sleep "$SPEECH_SECONDS"
tap click
if [ "${SHOW_THINKING:-}" = 1 ]; then      # the model's thinking must appear on the glasses while it works
  thinking_shown() { logged -F 'display <- "Thinking...\n'; }
  wait_for thinking_shown 240; sleep 3
  curl -s "$API/screenshot/glasses" -o "$OUT/2b-thinking.png"
fi
wait_for "logged -E 'answered|error'" 240
curl -s "$API/screenshot/glasses" -o "$OUT/3-answer.png"
# optional: a picture of the whole simulator window (phone page and glasses display)
if [ -n "${WINDOW_SHOT:-}" ]; then sleep 1; import -display "$DISPLAY" -window root "$WINDOW_SHOT" || true; fi

# 6. a double tap on an answer goes back to the first screen, and one there leaves the app. Real glasses ask
#    to confirm and then close it. The simulator would go blank and deaf, so there the app says that it was
#    closed, and one more tap opens it again.
home() { [ "$(grep -cF 'Tap to talk.' "$WORK/console.txt")" -gt "$BEFORE" ]; }
logged ready; BEFORE="$(grep -cF 'Tap to talk.' "$WORK/console.txt" || true)"
tap double_click; wait_for "logged ready; home" 40; sleep 1
tap double_click; wait_for "logged -F 'display <- \"Closed with a double tap.'" 20; sleep 1
curl -s "$API/screenshot/glasses" -o "$OUT/4-after-double-tap.png"
tap click; wait_for "logged -F 'closed'" 20; sleep 2
curl -s "$API/screenshot/glasses" -o "$OUT/5-open-again.png"

echo "--- app log"; console
echo "--- bridge log"; grep -E "^\[" "$OUT/bridge.log" || true
console > "$WORK/console.txt"
if [ "${SHOW_THINKING:-}" = 1 ] && grep -F 'display <- ' "$WORK/console.txt" | tail -n 1 | grep -qF 'display <- "Thinking...'; then
  echo "FAIL: the thinking was still on the display at the end."; exit 1
fi
if [ -n "${EXPECT:-}" ] && ! grep -F 'display <- "Q: ' "$WORK/console.txt" | grep -qF "$EXPECT"; then
  echo "FAIL: \"$EXPECT\" did not appear on the glasses display."; exit 1
fi
if [ -z "${AUDIO_FILE:-}" ] && [ -z "${EXPECT:-}" ] && [ "$QUESTION" = "what is the capital of France" ] && ! grep -F 'display <- "Q: ' "$WORK/console.txt" | grep -qi "France"; then
  echo "NOTE: the built-in robotic voice was misheard (see the app log above). Speech-to-text is tuned for real voices:"
  echo "      to check what is heard, pass a real recording with AUDIO_FILE=... and the word to look for with EXPECT=..."
fi
if ! grep -F 'display <- ' "$WORK/console.txt" | tail -n 1 | grep -qF 'Tap to talk.'; then
  echo "FAIL: after a double tap and a tap, the glasses display did not come back."; exit 1
fi
if grep -q 'answered' "$WORK/console.txt" && grep -q 'display <- "Q: ' "$WORK/console.txt"; then
  echo "PASS: the spoken question was answered on the glasses display. Screenshots: $OUT/"
else
  echo "FAIL: no answer reached the glasses display. See $OUT/"; exit 1
fi
